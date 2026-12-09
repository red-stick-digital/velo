import type { FilterCriteria, FilterActions } from "../db/filters";
import { getEnabledFiltersForAccount } from "../db/filters";
import type { ParsedMessage } from "../gmail/messageParser";
import { addThreadLabel, archiveThread, trashThread, markThreadRead, starThread } from "../emailActions";

/**
 * Check if a parsed message matches the given filter criteria.
 * All set criteria must match (AND logic). Matching is case-insensitive substring.
 */
export function messageMatchesFilter(
  message: ParsedMessage,
  criteria: FilterCriteria,
): boolean {
  if (criteria.from) {
    const fromStr = `${message.fromName ?? ""} ${message.fromAddress ?? ""}`.toLowerCase();
    if (!fromStr.includes(criteria.from.toLowerCase())) return false;
  }

  if (criteria.to) {
    const toStr = (message.toAddresses ?? "").toLowerCase();
    if (!toStr.includes(criteria.to.toLowerCase())) return false;
  }

  if (criteria.subject) {
    const subjectStr = (message.subject ?? "").toLowerCase();
    if (!subjectStr.includes(criteria.subject.toLowerCase())) return false;
  }

  if (criteria.body) {
    const bodyStr = `${message.bodyText ?? ""} ${message.bodyHtml ?? ""}`.toLowerCase();
    if (!bodyStr.includes(criteria.body.toLowerCase())) return false;
  }

  if (criteria.hasAttachment) {
    if (!message.hasAttachments) return false;
  }

  return true;
}

export interface FilterResult {
  addLabelIds: string[];
  removeLabelIds: string[];
  markRead: boolean;
  star: boolean;
  archive: boolean;
  trash: boolean;
}

/**
 * Compute the aggregate label/flag changes from a set of filter actions.
 */
export function computeFilterActions(actions: FilterActions): FilterResult {
  const addLabelIds: string[] = [];
  const removeLabelIds: string[] = [];

  if (actions.applyLabel) {
    addLabelIds.push(actions.applyLabel);
  }

  if (actions.archive) {
    removeLabelIds.push("INBOX");
  }

  if (actions.trash) {
    addLabelIds.push("TRASH");
    removeLabelIds.push("INBOX");
  }

  if (actions.star) {
    addLabelIds.push("STARRED");
  }

  return {
    addLabelIds,
    removeLabelIds,
    markRead: actions.markRead ?? false,
    star: actions.star ?? false,
    archive: actions.archive ?? false,
    trash: actions.trash ?? false,
  };
}

/** Labels the filter engine carries out as actions, not as label changes. */
const ACTION_LABEL_IDS = new Set(["INBOX", "TRASH", "STARRED"]);

/**
 * Apply all enabled filters to a set of new messages for the given account.
 * Every change goes through the emailActions wrappers, with the matched
 * messages' ids, so it works the same for Gmail and IMAP accounts.
 * Returns the merged result per thread for each thread a filter matched.
 */
export async function applyFiltersToMessages(
  accountId: string,
  messages: ParsedMessage[],
): Promise<Map<string, FilterResult>> {
  const threadActions = new Map<string, FilterResult>();
  const filters = await getEnabledFiltersForAccount(accountId);
  if (filters.length === 0) return threadActions;

  // Pre-parse filter JSON once (not per-message) to avoid O(M×F) parse operations
  const parsedFilters = filters.flatMap((filter) => {
    try {
      return [{
        criteria: JSON.parse(filter.criteria_json) as FilterCriteria,
        actions: JSON.parse(filter.actions_json) as FilterActions,
      }];
    } catch {
      return [];
    }
  });
  if (parsedFilters.length === 0) return threadActions;

  // Group actions and matched message ids by threadId
  const threadMessageIds = new Map<string, string[]>();

  for (const msg of messages) {
    for (const { criteria, actions } of parsedFilters) {
      if (messageMatchesFilter(msg, criteria)) {
        const result = computeFilterActions(actions);
        const existing = threadActions.get(msg.threadId);
        if (existing) {
          // Merge results
          existing.addLabelIds.push(...result.addLabelIds);
          existing.removeLabelIds.push(...result.removeLabelIds);
          existing.markRead = existing.markRead || result.markRead;
          existing.star = existing.star || result.star;
          existing.archive = existing.archive || result.archive;
          existing.trash = existing.trash || result.trash;
        } else {
          threadActions.set(msg.threadId, result);
        }
        const ids = threadMessageIds.get(msg.threadId) ?? [];
        if (!ids.includes(msg.id)) ids.push(msg.id);
        threadMessageIds.set(msg.threadId, ids);
      }
    }
  }

  // Apply combined actions per thread in parallel
  await Promise.allSettled(
    [...threadActions].map(async ([threadId, result]) => {
      const messageIds = threadMessageIds.get(threadId) ?? [];
      const addLabels = [...new Set(result.addLabelIds)].filter((l) => !ACTION_LABEL_IDS.has(l));

      try {
        for (const labelId of addLabels) {
          await addThreadLabel(accountId, threadId, labelId);
        }
        if (result.markRead) {
          await markThreadRead(accountId, threadId, messageIds, true);
        }
        if (result.star) {
          await starThread(accountId, threadId, messageIds, true);
        }
        // Trash wins over archive; both take the thread out of the inbox
        if (result.trash) {
          await trashThread(accountId, threadId, messageIds);
        } else if (result.archive) {
          await archiveThread(accountId, threadId, messageIds);
        }
      } catch (err) {
        console.error(`Failed to apply filter actions to thread ${threadId}:`, err);
      }
    }),
  );

  return threadActions;
}
