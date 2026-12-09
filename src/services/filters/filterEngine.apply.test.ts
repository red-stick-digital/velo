import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ParsedMessage } from "../gmail/messageParser";

const mockGetFilters = vi.fn();
const mockArchive = vi.fn();
const mockTrash = vi.fn();
const mockRead = vi.fn();
const mockStar = vi.fn();
const mockAddLabel = vi.fn();

vi.mock("../db/filters", () => ({
  getEnabledFiltersForAccount: (...a: unknown[]) => mockGetFilters(...a),
}));
vi.mock("../emailActions", () => ({
  archiveThread: (...a: unknown[]) => mockArchive(...a),
  trashThread: (...a: unknown[]) => mockTrash(...a),
  markThreadRead: (...a: unknown[]) => mockRead(...a),
  starThread: (...a: unknown[]) => mockStar(...a),
  addThreadLabel: (...a: unknown[]) => mockAddLabel(...a),
}));

import { applyFiltersToMessages } from "./filterEngine";

const imapMsg = {
  id: "imap-acc-INBOX-7",
  threadId: "imap-thread-abc",
  fromAddress: "bills@example.com",
  fromName: "Bills",
  toAddresses: "me@example.com",
  subject: "Your bill",
  bodyText: "",
  bodyHtml: null,
  hasAttachments: false,
  labelIds: ["INBOX"],
} as unknown as ParsedMessage;

function filter(actions: object) {
  return {
    id: "f1",
    criteria_json: JSON.stringify({ from: "bills@" }),
    actions_json: JSON.stringify(actions),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("applyFiltersToMessages", () => {
  it("archives through emailActions with the matched message ids", async () => {
    mockGetFilters.mockResolvedValue([filter({ archive: true, markRead: true, star: true })]);
    const results = await applyFiltersToMessages("acc", [imapMsg]);
    expect(mockArchive).toHaveBeenCalledWith("acc", "imap-thread-abc", ["imap-acc-INBOX-7"]);
    expect(mockRead).toHaveBeenCalledWith("acc", "imap-thread-abc", ["imap-acc-INBOX-7"], true);
    expect(mockStar).toHaveBeenCalledWith("acc", "imap-thread-abc", ["imap-acc-INBOX-7"], true);
    expect(mockAddLabel).not.toHaveBeenCalled();
    expect(results.get("imap-thread-abc")?.archive).toBe(true);
  });

  it("trashes instead of archiving when both are set", async () => {
    mockGetFilters.mockResolvedValue([filter({ archive: true }), filter({ trash: true })]);
    await applyFiltersToMessages("acc", [imapMsg]);
    expect(mockTrash).toHaveBeenCalledWith("acc", "imap-thread-abc", ["imap-acc-INBOX-7"]);
    expect(mockArchive).not.toHaveBeenCalled();
  });

  it("applies a label without touching INBOX, TRASH or STARRED as labels", async () => {
    mockGetFilters.mockResolvedValue([filter({ applyLabel: "Label_1" })]);
    await applyFiltersToMessages("acc", [imapMsg]);
    expect(mockAddLabel).toHaveBeenCalledTimes(1);
    expect(mockAddLabel).toHaveBeenCalledWith("acc", "imap-thread-abc", "Label_1");
  });

  it("returns an empty map when nothing matches", async () => {
    mockGetFilters.mockResolvedValue([{ ...filter({ archive: true }), criteria_json: JSON.stringify({ from: "nobody" }) }]);
    const results = await applyFiltersToMessages("acc", [imapMsg]);
    expect(results.size).toBe(0);
    expect(mockArchive).not.toHaveBeenCalled();
  });
});
