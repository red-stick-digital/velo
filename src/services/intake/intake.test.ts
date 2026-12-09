import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { ParsedMessage } from "../gmail/messageParser";

const mockFilters = vi.fn();
const mockArchive = vi.fn();
const mockNotify = vi.fn();
const mockShouldNotify = vi.fn();
const mockMuted = vi.fn();
const mockSetting = vi.fn();
const mockCategorize = vi.fn();
const mockManual = vi.fn();
const mockSetCategory = vi.fn();
const mockBundleRule = vi.fn();
const mockHold = vi.fn();
const mockSmartLabels = vi.fn();
const mockAiCategorize = vi.fn();

vi.mock("../db/settings", () => ({ getSetting: (...a: unknown[]) => mockSetting(...a) }));
vi.mock("../db/threads", () => ({
  getMutedThreadIds: (...a: unknown[]) => mockMuted(...a),
  getThreadLabelIds: vi.fn().mockResolvedValue(["INBOX"]),
}));
vi.mock("../db/notificationVips", () => ({ getVipSenders: vi.fn().mockResolvedValue(new Set()) }));
vi.mock("../filters/filterEngine", () => ({
  applyFiltersToMessages: (...a: unknown[]) => mockFilters(...a),
}));
vi.mock("../emailActions", () => ({ archiveThread: (...a: unknown[]) => mockArchive(...a) }));
vi.mock("../notifications/notificationManager", () => ({
  queueNewEmailNotification: (...a: unknown[]) => mockNotify(...a),
  shouldNotifyForMessage: (...a: unknown[]) => mockShouldNotify(...a),
}));
vi.mock("@/services/db/threadCategories", () => ({
  getThreadCategoryWithManual: (...a: unknown[]) => mockManual(...a),
  setThreadCategory: (...a: unknown[]) => mockSetCategory(...a),
  getThreadCategory: vi.fn().mockResolvedValue(null),
}));
vi.mock("../db/threadCategories", () => ({
  getThreadCategory: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/services/categorization/ruleEngine", () => ({
  categorizeByRules: (...a: unknown[]) => mockCategorize(...a),
}));
vi.mock("@/services/db/bundleRules", () => ({
  getBundleRule: (...a: unknown[]) => mockBundleRule(...a),
  holdThread: (...a: unknown[]) => mockHold(...a),
  getNextDeliveryTime: vi.fn().mockReturnValue(123),
}));
vi.mock("@/services/smartLabels/smartLabelManager", () => ({
  applySmartLabelsToMessages: (...a: unknown[]) => mockSmartLabels(...a),
}));
vi.mock("@/services/ai/categorizationManager", () => ({
  categorizeNewThreads: (...a: unknown[]) => mockAiCategorize(...a),
}));

import { runIntake, isIncoming } from "./intake";

function msg(overrides: Partial<ParsedMessage>): ParsedMessage {
  return {
    id: "m1",
    threadId: "t1",
    fromAddress: "sender@example.com",
    fromName: "Sender",
    toAddresses: "me@example.com",
    ccAddresses: null,
    bccAddresses: null,
    replyTo: null,
    subject: "Hello",
    snippet: "",
    date: 1,
    isRead: false,
    isStarred: false,
    bodyHtml: null,
    bodyText: "body",
    rawSize: 1,
    internalDate: 1,
    labelIds: ["INBOX", "UNREAD"],
    hasAttachments: false,
    attachments: [],
    listUnsubscribe: null,
    listUnsubscribePost: null,
    authResults: null,
    ...overrides,
  };
}

const gmailMsg = msg({ id: "gmail-msg-1", threadId: "gmail-thread-1" });
const imapMsg = msg({
  id: "imap-acc-INBOX-7",
  threadId: "imap-thread-abc",
  labelIds: ["INBOX"],
});

beforeEach(() => {
  vi.clearAllMocks();
  mockFilters.mockResolvedValue(new Map());
  mockArchive.mockResolvedValue({ success: true });
  mockShouldNotify.mockReturnValue(true);
  mockMuted.mockResolvedValue(new Set());
  mockSetting.mockResolvedValue(null);
  mockCategorize.mockReturnValue("Primary");
  mockManual.mockResolvedValue(null);
  mockBundleRule.mockResolvedValue(null);
});

afterEach(async () => {
  // Let the non-blocking smart-label and AI imports finish inside the test
  await vi.dynamicImportSettled();
});

describe("isIncoming", () => {
  it("is true only for unread inbox messages", () => {
    expect(isIncoming(msg({}))).toBe(true);
    expect(isIncoming(msg({ isRead: true }))).toBe(false);
    expect(isIncoming(msg({ labelIds: ["SENT"] }))).toBe(false);
  });
});

describe("runIntake", () => {
  it("runs a Gmail message and an IMAP message through the same steps", async () => {
    await runIntake("acc", [gmailMsg]);
    await runIntake("acc", [imapMsg]);

    expect(mockFilters).toHaveBeenNthCalledWith(1, "acc", [gmailMsg]);
    expect(mockFilters).toHaveBeenNthCalledWith(2, "acc", [imapMsg]);
    expect(mockSetCategory).toHaveBeenCalledWith("acc", "gmail-thread-1", "Primary", false);
    expect(mockSetCategory).toHaveBeenCalledWith("acc", "imap-thread-abc", "Primary", false);
    expect(mockNotify).toHaveBeenCalledWith("Sender", "Hello", "gmail-thread-1", "acc", "sender@example.com");
    expect(mockNotify).toHaveBeenCalledWith("Sender", "Hello", "imap-thread-abc", "acc", "sender@example.com");
  });

  it("filters before it notifies", async () => {
    const order: string[] = [];
    mockFilters.mockImplementation(async () => { order.push("filters"); return new Map(); });
    mockNotify.mockImplementation(() => { order.push("notify"); });
    await runIntake("acc", [imapMsg]);
    expect(order).toEqual(["filters", "notify"]);
  });

  it("raises no notification when a filter archives the message", async () => {
    mockFilters.mockResolvedValue(new Map([["imap-thread-abc", { archive: true, trash: false, markRead: false }]]));
    await runIntake("acc", [imapMsg]);
    expect(mockNotify).not.toHaveBeenCalled();
    expect(mockSetCategory).not.toHaveBeenCalled();
  });

  it("raises no notification when a filter trashes or marks read", async () => {
    mockFilters.mockResolvedValue(new Map([
      ["gmail-thread-1", { archive: false, trash: true, markRead: false }],
      ["imap-thread-abc", { archive: false, trash: false, markRead: true }],
    ]));
    await runIntake("acc", [gmailMsg, imapMsg]);
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it("archives a muted thread with its message ids and does nothing else", async () => {
    mockMuted.mockResolvedValue(new Set(["imap-thread-abc"]));
    await runIntake("acc", [imapMsg]);
    expect(mockArchive).toHaveBeenCalledWith("acc", "imap-thread-abc", ["imap-acc-INBOX-7"]);
    expect(mockFilters).not.toHaveBeenCalled();
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it("auto-archives an auto-archived category through emailActions and does not notify", async () => {
    mockSetting.mockImplementation(async (key: string) => (key === "auto_archive_categories" ? "Promotions" : null));
    mockCategorize.mockReturnValue("Promotions");
    await runIntake("acc", [imapMsg]);
    expect(mockArchive).toHaveBeenCalledWith("acc", "imap-thread-abc", ["imap-acc-INBOX-7"]);
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it("holds a thread for a delivery schedule and does not notify", async () => {
    mockCategorize.mockReturnValue("Newsletters");
    mockBundleRule.mockResolvedValue({ delivery_enabled: 1, delivery_schedule: "{}" });
    await runIntake("acc", [imapMsg]);
    expect(mockHold).toHaveBeenCalledWith("acc", "imap-thread-abc", "Newsletters", 123);
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it("keeps a category set by hand", async () => {
    mockManual.mockResolvedValue({ category: "Social", isManual: true });
    await runIntake("acc", [imapMsg]);
    expect(mockSetCategory).not.toHaveBeenCalled();
  });

  it("ignores read and non-inbox messages", async () => {
    await runIntake("acc", [msg({ isRead: true }), msg({ id: "s", labelIds: ["SENT"] })]);
    expect(mockFilters).not.toHaveBeenCalled();
    expect(mockNotify).not.toHaveBeenCalled();
  });
});
