# DEBUG: IMAP archive shows archived while the server keeps the mail
## Ask
Archiving on an IMAP account whose server has no Archive folder: Velo showed the mail archived on the local test server, and the server move most likely failed. Unverified; prove it on the server before fixing anything. This touches moving mail on the server, so treat it as top tier.
## Status
done (cause 1, the delete fix and the move fix); cause 2 is in `docs/BACKLOG.md` and waits for the combined archive design
## Model
Top tier, rows "is a bug with no known cause" and Marshall's instruction (moving mail on the server); this session runs on Opus 5.5.
## Scope
In: proving what the server holds after an archive, and why; then cause 1, UI actions that send no message ids (`src/services/emailActions.ts`); then delete forever and the move fallback removing other mail (`delete_messages()` and `move_messages()`, added by Marshall 2026-12-11 and 2026-12-12).
Out: cause 2, the missing Archive folder (waits for a design, `docs/BACKLOG.md`); Gmail behaviour; mail already out of step.
## Plan
- [x] Symptom: on 2026-12-09 Velo showed alice's mail archived; server state not checked.
- [x] Read the archive path: UI, `emailActions.ts`, `ImapSmtpProvider.archive()`, Rust `move_messages()`.
- [x] Check alice's mailbox on GreenMail by hand, and her local state in the dev database.
- [x] Replay Velo's move commands to a missing `Archive` by hand.
- [x] Prove the UI archive path in the app (Marshall archives one thread, then check the server).
- [x] Decisions (Marshall, 2026-12-10): see Progress.
- [x] Cause 1: look up the message ids in `emailActions.ts`; tests; done gate; prove in the app; draft pull request.
- [x] Delete forever: `UID EXPUNGE` in `delete_messages()`; tests; done gate; prove on GreenMail.
- [x] Move fallback: the same rule in `move_messages()`; tests; done gate.
- [ ] Cause 2: waits for the combined or separate archive design.
## Acceptance
- [x] `npx vitest run src/services/emailActions.test.ts` passes, with tests for actions given no message ids.
- [x] Done gate (`docs/STARTER.md` section 5), except the all-day test that PR #10 fixes. Includes `cargo test` and `cargo clippy` since the delete fix.
- [x] Delete forever leaves another mail marked `\Deleted` in the same folder alone, on GreenMail.
- [x] Docs match the code: `docs/REF_email_providers.md`, Offline queue and the delete forever line above it; `docs/BACKLOG.md`.
- [x] What only the desktop app can prove: a toolbar star and a toolbar archive on alice reach the server.
## Stop point
Report the findings before any code change (done); then stop at the draft pull request for cause 1.
## Reference notes
<!-- one line per doc section used: file, heading, what it requires -->
- `docs/STARTER.md`, 2 Rules: every email change goes through `src/services/emailActions.ts`, which updates the UI and local database first, then the provider.
- `docs/REF_email_providers.md`, Offline queue: an error `classifyError()` marks retryable is queued in `pending_operations`; others are not.
- `docs/REF_email_providers.md`, IMAP and SMTP: Velo's IMAP message id is `imap-{accountId}-{folder}-{uid}`.
## Progress
- File created. Docs read: `AGENTS.md`; `docs/STARTER.md`; `docs/BACKLOG.md`; `docs/REF_email_providers.md`; `docs/REF_architecture.md`; `docs/REF_database.md`; `docs/GUARDRAILS.md` (all, this session).
- Branch `debug/imap-archive-no-folder` made from `main` at `3bf6df5`.
- Read `ImapSmtpProvider.archive()` (`src/services/email/imapSmtpProvider.ts` line 268): target is `findSpecialFolder(accountId, "\\Archive")`, else the literal `"Archive"`; it moves only the UIDs it gets from `groupByFolder(messageIds)`. `trash()` (`"Trash"`) and `spam()` (`"Junk"`) follow the same pattern.
- Read `move_messages()` (`src-tauri/src/imap/client.rs` line 453): `UID MOVE`, and on any failure `UID COPY` then `+FLAGS (\Deleted)` and `EXPUNGE`; returns the COPY error if COPY fails. `imap_move_messages` (`commands.rs` line 148) does not log.
- Read `executeEmailAction()` (`src/services/emailActions.ts` line 303): local UI and database change first; on a provider error that `classifyError()` (`src/utils/networkErrors.ts`) does not match as network, auth, quota or 5xx, it calls `revertOptimisticUpdate()`, which undoes only read and star ("The next sync will fix it" for archive, trash, spam, move). The local database change is never undone.
- GreenMail, alice, by hand: `LIST "" "*"` gives only `INBOX`. INBOX holds UIDs 1 to 7, none flagged `\Deleted`.
- Dev database, alice: UIDs 4 ("PR3 intake match 2"), 6 and 7 (my bug 4 test mails from bob) have no `INBOX` label, so Velo shows them archived. `pending_operations` is empty. Her one filter, "Bob Filter", is `{"from":"bob@example.com"}` with `{"archive":true}`. So the filter archived these three locally (`filterEngine.ts` line 160 calls `archiveThread()` with the message ids), and the server still has all three in INBOX. UID 4 has stayed archived locally since 2026-12-10 03:47 across later syncs, so sync does not repair it.
- Replayed by hand as alice: `CAPABILITY` lists `MOVE` and `UIDPLUS`. `UID MOVE 7 Archive` gave `NO [TRYCREATE] UID failed. No such folder : Archive`; `UID COPY 7 Archive` gave the same. UID 7 stayed in INBOX with no flags. Proven for the filter path: the server move fails, the error is not retryable (nothing queued), and Velo keeps the mail archived locally.
- Second cause, from reading the code: the toolbar, context menu, keyboard shortcuts, quick steps and notification actions call `archiveThread(accountId, threadId, [])` with no message ids (`ActionBar.tsx` line 70, `ContextMenuPortal.tsx` line 300, `useKeyboardShortcuts.ts` lines 306 to 444, `quickSteps/executor.ts` line 23, `notificationManager.ts` line 89). `groupByFolder([])` is empty, so `ImapSmtpProvider.archive()` makes no server call and returns success. 44 calls across 9 files pass `[]` to an `emailActions.ts` wrapper (archive, trash, read, star, move and others); `markRead`, `star`, `trash`, `spam`, `permanentDelete` and `moveToFolder` in the IMAP provider all use `groupByFolder()` too. Not yet proven in the app.
- `docker logs -t velo-testmail`: GreenMail logs a `FolderException: No such folder : Archive` stack trace for each failed command. Pairs (MOVE, then COPY) at 2026-12-10 03:47:57, 20:20:46 and 20:24:20 UTC match the filter archiving UIDs 4, 6 and 7 (the sync log times for those UIDs). The pair at 20:32:15 is my hand replay. No `Archive` error at all on 2026-12-09, the day the toolbar archive was seen in the app: consistent with the toolbar path making no server call (the exact time of that archive is not recorded).
- The same log has `No such folder : Drafts` (2026-12-09 19:37, three times) and `No such folder : Sent` (19:37 and 23:00). SUGGESTION: saving drafts and appending sent mail on a server without those folders likely fail the same way (not checked).
- Started `npm run tauri dev` on this branch (code as `main`). Marshall archived "PR3 filter control" (alice, UID 3) with the toolbar Archive button at about 20:36 UTC; Velo took it out of the inbox.
- Checked at 20:37:10 UTC: GreenMail's log has no new error after my 20:32 hand replay; alice's server INBOX still has 7 messages and `UID FETCH 3 (UID FLAGS)` gives `FLAGS () UID 3`; the dev database shows the thread with only `UNREAD` (no `INBOX`); `pending_operations` count is 0. Proven: the toolbar archive made no server call at all, reported success, and left Velo and the server out of step.
- Conclusion: two causes. (1) UI actions pass `[]` as message ids, so the IMAP provider does nothing on the server for archive (proven) and, by the same code, for trash, read, star, spam, move and permanent delete (read, not run). (2) With ids (the filter path), a move to a folder the server lacks fails with `NO [TRYCREATE]`, is treated as permanent, and the local archive is never undone (proven).
- Note for the fix: fixing (1) makes trash and permanent delete reach the server for the first time on IMAP, which is "deleting mail" (always top tier; never provisional).
- Stopped the dev app.
- NEEDS DECISION: how to fix each cause, and how to split them into pull requests. Put to Marshall as options.
- Decisions (Marshall, 2026-12-10, from the options): two pull requests, cause 1 first. Cause 1 is fixed in `emailActions.ts`. With no ids given, read, star, trash, spam, move and permanent delete act on every message of the thread; archive acts only on its INBOX messages. Cause 2: the user should be able to choose separate archives or one combined archive in Velo; Marshall wants combined (one inbox, one trash, one archive, one set of folders and tags). That is a feature, so it goes in `docs/BACKLOG.md` under the mail funnel and the second pull request waits for its design.
- Edited `src/services/emailActions.ts`: `withThreadMessageIds()` fills an empty `messageIds` from `getMessagesForThread()`. `executeEmailAction()` calls it before any local change; `executeQueuedAction()` calls it too. The Gmail provider ignores message ids, so Gmail is unchanged.
- Added 8 tests to `src/services/emailActions.test.ts`: `Tests 28 passed (28)`.
- Done gate: `npx tsc --noEmit` clean; `npx vitest run` twice, `1 failed | 1589 passed (1590)`, the failure being the all-day test (PR #10); `npm run build` `built in 3.15s`. `cargo test` and `cargo clippy` not run: no Rust change.
- In the app on this branch Marshall starred "restore check" (UID 1) and archived "PR3 filter match" (UID 2) from the toolbar. Server: `FETCH 1 (FLAGS (\Flagged) UID 1)`, so the star arrived. GreenMail logged a new `No such folder : Archive` pair at 2026-12-11 14:35:11 UTC, so the archive now reaches the server and fails on cause 2; UID 2 is still in INBOX there and archived in Velo. Trash, spam, move, read and permanent delete were not run against a server.
- Read: nothing calls `updateMessageImapFolder()`, so after a successful move Velo's message id still names the old folder and UID. A later action on that thread (trash, then delete forever) finds nothing on the server. SUGGESTION: fix before relying on delete forever for IMAP mail.
- SUGGESTION: `trash()` and `spam()` fall back to `Trash` and `Junk` the same way, so they most likely fail like archive on a server without those folders (not run).
- Read: `delete_messages()` (`src-tauri/src/imap/client.rs` line 502) marks the UIDs `\Deleted`, then runs a plain `EXPUNGE`, which removes every message in that folder already marked `\Deleted`, including ones another mail app marked. Permanent delete from the UI now reaches this code. SUGGESTION: use `UID EXPUNGE` where the server has UIDPLUS.
- Pushed and opened draft PR #12 on GitHub (red-stick-digital/velo), assigned to and review requested from `marshall-naquin-rsd`. Stop point reached for cause 1.
- Server test of the other actions (Marshall clicking, 2026-12-11), on carol's GreenMail mailbox with `Trash` and `Projects` folders made by hand and throwaway mail from bob. Read: UID 4 got `\Seen`. Trash: "PR12 trash" left INBOX and is in `Trash`. Move to Projects: failed, `No such folder : folder-Projects`. Delete forever from Trash: `Trash` is empty. "PR12 control" was not touched. Spam was not run.
- Correction: after a sync, Velo stores the trashed copy (`imap-<account>-Trash-1`) in the same thread, so delete forever does find it. The earlier note that it finds nothing holds only before that sync.
- DATA LOSS, proven: before the delete forever test I marked another INBOX mail, "PR12 flagged elsewhere" (UID 6), `\Deleted` by hand, as another mail app would. After the delete forever of "PR12 trash", UID 6 was gone from the server. The thread still held its old INBOX id, so `delete_messages()` also ran on INBOX, and its plain `EXPUNGE` removed UID 6.
- Move bug, separate cause: `MoveToFolderDialog.tsx` line 106 passes the label id (`folder-Projects`) as the folder path; the label's `imap_folder_path` is `Projects`. `applyLocalDbUpdate()` also has no `moveToFolder` case, so a move changes nothing in the local database. Not fixed here; in `docs/BACKLOG.md`.
- Startup hang seen again: the first `npm run tauri dev` of this test stayed on the splash screen for about 3 minutes (400 x 300 window on screen, main window hidden) and synced nothing; a restart worked. In `docs/BACKLOG.md`.
- Stopped the dev app.
- Decisions (Marshall, 2026-12-11, from the options): the delete fix goes in this pull request, PR #12. On a server without UIDPLUS, Velo marks the chosen mail `\Deleted` and does not expunge.
- Edited `delete_messages()` (`src-tauri/src/imap/client.rs`): after the `\Deleted` mark it asks `CAPABILITY`; with `UIDPLUS` it runs `UID EXPUNGE` on the given UIDs, without it logs a warning and stops. Fixed the comment on `imapDeleteMessages()` in `tauriCommands.ts`.
- Added `delete_messages_tests` (2 tests) against a scripted local server: with UIDPLUS the commands end in `UID EXPUNGE 4,7`; without it nothing follows `CAPABILITY`.
- Done gate: `cargo test` `21 passed; 0 failed`; `cargo clippy` only the 3 old warnings; `npx tsc --noEmit` clean; `npx vitest run` `1 failed | 1589 passed (1590)`, the all-day test (PR #10); `npm run build` `built in 3.44s`.
- Proven on GreenMail with the real `delete_messages()`, called from a temporary Rust test that was then removed: in a throwaway folder in carol's mailbox with UIDs 1, 2 and 3, UID 1 was marked `\Deleted` by hand and UID 2 was deleted. After: UID 1 still there with `\Deleted`, UID 2 gone, UID 3 untouched. Folder removed. Not repeated by clicking in the app.
- Limit: no server without UIDPLUS was tried, only the scripted one. Such mail stays on the server, so a full resync would most likely bring it back into Velo (not run).
- `move_messages()` still runs a plain `EXPUNGE` after its copy fallback. NEEDS DECISION; in `docs/BACKLOG.md`.
- Paused at Marshall's word (2026-12-11), resumed 2026-12-12. State: commit `35f87eb` pushed, draft PR #12 updated; PRs #10, #11, #12 open as drafts, none reviewed; `main` still at `3bf6df5`. Open: the `move_messages()` decision above, and which bug comes next (bug 2, reply threading, not started).
- Decision (Marshall, 2026-12-12, from the options): fix the move fallback in this pull request with the same rule.
- Edited `src-tauri/src/imap/client.rs`: the mark and the safe expunge moved into one private helper, `flag_deleted_and_expunge()`; `delete_messages()` and the copy fallback of `move_messages()` both call it. No plain `EXPUNGE` is left in the file.
- Tests renamed to `expunge_tests`, 4 tests; the scripted server now refuses `UID MOVE`. First run: the 2 move tests failed because I expected `UID COPY 4,7 "Archive"` and the library sends `UID COPY 4,7 Archive`; corrected the expectation to what is sent.
- Read `uid_copy()` in `async-imap` 0.10.4: it does not quote the folder name, while `uid_mv()` does. SUGGESTION: a copy to a folder with a space in its name most likely fails (not run); in `docs/BACKLOG.md`.
- Done gate: `cargo test` `23 passed; 0 failed`; `cargo clippy` only the 3 old warnings; `npx tsc --noEmit` clean; `npx vitest run` `1 failed | 1589 passed (1590)`, the all-day test (PR #10); `npm run build` `built in 4.17s`.
- Not run on GreenMail: it supports `MOVE`, so the copy fallback never runs there. Proven only against the scripted server.
- Merged on Marshall's word on 2026-12-12 as PR #12 (merge commit `bc901b9`), after `main` was merged into the branch and the done gate rerun. Moved to `docs/archive/`.
