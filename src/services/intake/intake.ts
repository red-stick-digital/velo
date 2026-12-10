/**
 * The intake funnel: one path every newly arrived message takes, whichever
 * provider delivered it. Providers fetch and store; then they hand the new
 * messages to runIntake(), which runs the same steps in the same order:
 *
 *   1. Mute      a new message in a muted thread is archived and stops here
 *   2. Filters   the user's rules (filterEngine)
 *   3. Category  rule-based category, then category auto-archive or held delivery
 *   4. Smart labels (AI, non-blocking)
 *   5. Notify    last, only for threads still in the inbox
 *   6. AI categorization for the account (non-blocking)
 *
 * Every change to mail goes through the emailActions wrappers with the new
 * messages' ids, so it is optimistic, local first, queued when offline, and
 * carried out by the account's provider.
 */
import type { ParsedMessage } from "../gmail/messageParser";
import { getSetting } from "../db/settings";
import { getMutedThreadIds, getThreadLabelIds } from "../db/threads";
import { getVipSenders } from "../db/notificationVips";
import { applyFiltersToMessages } from "../filters/filterEngine";
import { archiveThread } from "../emailActions";
import { shouldNotifyForMessage, queueNewEmailNotification } from "../notifications/notificationManager";

/** A message is incoming when it arrived unread in the inbox. */
export function isIncoming(message: ParsedMessage): boolean {
  return message.labelIds.includes("INBOX") && !message.isRead;
}

export async function loadAutoArchiveCategories(): Promise<Set<string>> {
  const raw = await getSetting("auto_archive_categories");
  if (!raw) return new Set();
  return new Set(raw.split(",").map((s) => s.trim()).filter(Boolean));
}

export interface CategorizeResult {
  /** The category set, or null when the thread was categorized by hand. */
  category: string | null;
  /** The thread was archived because its category is auto-archived. */
  archived: boolean;
  /** The thread is held for a delivery schedule. */
  held: boolean;
}

/**
 * Set a thread's rule-based category, then auto-archive it or hold it for
 * delivery when the user's settings say so. Skips threads categorized by hand.
 */
export async function categorizeThread(
  accountId: string,
  threadId: string,
  labelIds: string[],
  lastMessage: Pick<ParsedMessage, "fromAddress" | "listUnsubscribe">,
  messageIds: string[],
  autoArchiveCategories: Set<string>,
): Promise<CategorizeResult> {
  const { getThreadCategoryWithManual, setThreadCategory } = await import("@/services/db/threadCategories");
  const existing = await getThreadCategoryWithManual(accountId, threadId);
  if (existing?.isManual) return { category: null, archived: false, held: false };

  const { categorizeByRules } = await import("@/services/categorization/ruleEngine");
  const category = categorizeByRules({
    labelIds,
    fromAddress: lastMessage.fromAddress,
    listUnsubscribe: lastMessage.listUnsubscribe,
  });
  await setThreadCategory(accountId, threadId, category, false);

  let archived = false;
  let held = false;

  if (autoArchiveCategories.has(category) && category !== "Primary") {
    try {
      const result = await archiveThread(accountId, threadId, messageIds);
      archived = result.success;
    } catch (err) {
      console.error(`Failed to auto-archive thread ${threadId}:`, err);
    }
  }

  // Hold thread if a delivery schedule is active for this category
  if (category !== "Primary") {
    try {
      const { getBundleRule, holdThread, getNextDeliveryTime } = await import("@/services/db/bundleRules");
      const rule = await getBundleRule(accountId, category);
      if (rule?.delivery_enabled && rule.delivery_schedule) {
        const schedule = JSON.parse(rule.delivery_schedule);
        const heldUntil = getNextDeliveryTime(schedule);
        await holdThread(accountId, threadId, category, heldUntil);
        held = true;
      }
    } catch (err) {
      console.error(`Failed to check bundle rule for thread ${threadId}:`, err);
    }
  }

  return { category, archived, held };
}

/**
 * Run every newly stored message through the funnel. Messages that are not
 * incoming (read, or outside the inbox) are ignored, so a provider can pass
 * everything its sync stored.
 */
export async function runIntake(accountId: string, messages: ParsedMessage[]): Promise<void> {
  const incoming = messages.filter(isIncoming);
  if (incoming.length === 0) return;

  // Load settings once for the whole batch
  const autoArchiveCategories = await loadAutoArchiveCategories();
  const mutedThreadIds = await getMutedThreadIds(accountId);
  const smartNotifications = (await getSetting("smart_notifications")) !== "false";
  const notifyCategories = new Set(
    ((await getSetting("notify_categories")) ?? "Primary").split(",").map((s) => s.trim()).filter(Boolean),
  );
  const vipSenders = smartNotifications ? await getVipSenders(accountId) : new Set<string>();

  // Group by thread, oldest first within each thread
  const byThread = new Map<string, ParsedMessage[]>();
  for (const msg of incoming) {
    const list = byThread.get(msg.threadId) ?? [];
    list.push(msg);
    byThread.set(msg.threadId, list);
  }
  for (const list of byThread.values()) list.sort((a, b) => a.date - b.date);

  // 1. Mute
  const active = new Map<string, ParsedMessage[]>();
  for (const [threadId, list] of byThread) {
    if (mutedThreadIds.has(threadId)) {
      try {
        await archiveThread(accountId, threadId, list.map((m) => m.id));
      } catch (err) {
        console.error(`Failed to auto-archive muted thread ${threadId}:`, err);
      }
    } else {
      active.set(threadId, list);
    }
  }
  if (active.size === 0) return;
  const activeMessages = [...active.values()].flat();

  // 2. Filters
  let filterResults = new Map<string, { archive: boolean; trash: boolean; markRead: boolean }>();
  try {
    filterResults = await applyFiltersToMessages(accountId, activeMessages);
  } catch (err) {
    console.error(`Failed to apply filters for account ${accountId}:`, err);
  }

  const leftInbox = new Set<string>();
  const silenced = new Set<string>();
  for (const [threadId, result] of filterResults) {
    if (result.archive || result.trash) leftInbox.add(threadId);
    if (result.markRead) silenced.add(threadId);
  }

  // 3. Category, auto-archive, held delivery
  const categories = new Map<string, string | null>();
  for (const [threadId, list] of active) {
    if (leftInbox.has(threadId)) continue;
    try {
      const labelIds = await getThreadLabelIds(accountId, threadId);
      const last = list[list.length - 1]!;
      const result = await categorizeThread(
        accountId,
        threadId,
        labelIds,
        last,
        list.map((m) => m.id),
        autoArchiveCategories,
      );
      if (result.category) categories.set(threadId, result.category);
      if (result.archived || result.held) leftInbox.add(threadId);
    } catch (err) {
      console.error(`Failed to categorize thread ${threadId}:`, err);
    }
  }

  // 4. Smart labels (non-blocking)
  import("@/services/smartLabels/smartLabelManager")
    .then(({ applySmartLabelsToMessages }) => applySmartLabelsToMessages(accountId, activeMessages))
    .catch((err) => console.error("Smart label error:", err));

  // 5. Notify last
  for (const [threadId, list] of active) {
    if (leftInbox.has(threadId) || silenced.has(threadId)) continue;
    let category = categories.get(threadId) ?? null;
    if (!categories.has(threadId)) {
      const { getThreadCategory } = await import("../db/threadCategories");
      category = await getThreadCategory(accountId, threadId);
    }
    for (const msg of list) {
      const fromAddr = msg.fromAddress ?? undefined;
      if (shouldNotifyForMessage(smartNotifications, notifyCategories, vipSenders, category, fromAddr)) {
        queueNewEmailNotification(
          msg.fromName ?? msg.fromAddress ?? "Unknown",
          msg.subject ?? "",
          threadId,
          accountId,
          fromAddr,
        );
      }
    }
  }

  // 6. AI categorization (non-blocking)
  import("@/services/ai/categorizationManager")
    .then(({ categorizeNewThreads }) => categorizeNewThreads(accountId))
    .catch((err) => console.error("Categorization error:", err));
}
