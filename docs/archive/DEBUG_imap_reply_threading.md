# DEBUG: IMAP reply stored after its original starts its own conversation
## Ask
Bug 2 from `docs/BACKLOG.md`, Bugs: "An IMAP reply stored after its original starts its own conversation: on 2026-12-09 `buildThreads()` gave a root and a reply with matching In-Reply-To and References two different thread ids (`docs/UPGRADE_mail_funnel.md`, item 9 test). `updateThreads()` exists and is unused." One bug per pull request, own branch, draft pull request (Marshall, 2026-12-10). Marshall chose it next on 2026-12-12; investigate first and report before changing code.
## Status
done
## Model
Top tier, row "is a bug with no known cause" (and a fix may rewrite stored thread rows); this session runs on Opus 5.5.
## Scope
In: how IMAP delta sync assigns a thread to a new message whose original is already stored; `src/services/threading/threadBuilder.ts`, `src/services/imap/imapSync.ts`, `src/services/db/threads.ts`.
Out: Gmail threading (Gmail gives the thread id); the mail funnel phases; mail already stored in a wrong thread unless Marshall asks.
## Plan
- [x] Symptom: the item 9 test of 2026-12-09 (temporary, not kept) gave different thread ids for a root alone and a reply alone. Its input format was not recorded.
- [x] Check the header format the app really passes to `buildThreads()` (Rust `mail-parser` output).
- [x] Rerun the item 9 test with that format.
- [x] Reproduce end to end on GreenMail: a root, a sync, then a reply, a sync; check the dev database.
- [x] Report the cause and fix options to Marshall before any code change.
- [x] Fix: build the thread row from stored and new messages; tests; done gate; prove in the app; draft pull request.
## Acceptance
- [x] A test that fails before the fix and passes after, with the header format the app uses.
- [x] Done gate (`docs/STARTER.md` section 5), except the all-day test that PR #10 fixes. No Rust change.
- [x] Docs match the code: `docs/REF_email_providers.md`, IMAP and SMTP (threading line); `docs/BACKLOG.md`.
- [x] What only the desktop app can prove: a reply that arrives after its original shows in the same conversation, with the right subject and count (run by this session on GreenMail; Marshall to look).
## Stop point
Report the cause and the fix options before changing code.
## Reference notes
<!-- one line per doc section used: file, heading, what it requires -->
- `docs/REF_email_providers.md`, IMAP and SMTP: threads are built with the JWZ algorithm in `threadBuilder.ts` from Message-ID, References and In-Reply-To, with subject merging.
- `docs/UPGRADE_mail_funnel.md`, item 9 and Progress: IMAP delta sync threads only the new messages; `updateThreads()` has no caller outside tests.
- `docs/STARTER.md`, section 5: the done gate.
## Progress
- File created. Docs read: `AGENTS.md`; `docs/STARTER.md`; `docs/BACKLOG.md`, Bugs; `docs/REF_email_providers.md`, IMAP and SMTP; `docs/UPGRADE_mail_funnel.md`, item 9 and its Progress lines; `docs/REF_database.md` (earlier this session).
- Branch `debug/imap-reply-threading` made from `main` at `3bf6df5`.
- Read `buildThreads()` (`threadBuilder.ts` line 183): the thread id is `generateThreadId(root.messageId)`, where the root may be a placeholder for a referenced Message-ID that is not in the batch. `parseReferences()` strips angle brackets. So a reply alone and its original alone should get the same id when the original's Message-ID is the first id in the reply's References, if both use the same form (with or without brackets). The item 9 result contradicts this; its input format is the first thing to check.
- Read `imapDeltaSync()` (`imapSync.ts` line 828): it calls `buildThreads()` on the new messages only, then `storeThreadsAndMessages()`. Read `upsertThread()` (`src/services/db/threads.ts` line 88): on conflict it overwrites subject, snippet, `last_message_at` and `message_count` with values from the new messages only, and `setThreadLabels()` replaces the thread's labels. So even when the id matches, the stored thread row would most likely be wrong (count 1, labels of the reply only). Hypothesis, not run.
- Dev database (read only, GreenMail accounts alice, carol and dave only): no stored message's References names another stored message. No reply exists yet to check.
- Temporary Rust test (removed): `parse_message()` gives Message-ID, In-Reply-To and References without angle brackets, for example `message_id=Some("root-1@example.com")`, `references=Some("root-1@example.com reply-1@example.com")`.
- Temporary vitest run of `buildThreads()` with that format (removed): root alone, first reply alone and second reply alone all gave `imap-thread-1f134880`, the same as all together. A root written with brackets (`<root-1@example.com>`) gave `imap-thread-4ce6d41a`. So the item 9 result does not hold for the format the app uses; most likely that test wrote one side with brackets (its input was not kept). A reply to a reply that carries only In-Reply-To, no References, gave `imap-thread-3cbf3388`, a thread of its own.
- Next: end to end on GreenMail, to see what the stored thread row looks like when a reply joins an existing thread id.
- GreenMail container `velo-testmail` was stopped (exited 2026-12-11 15:59 UTC, not by this session). Started it again with `docker start`; it keeps no mail across restarts, so every mailbox came back empty and UIDs restarted at 1.
- Started `npm run tauri dev` on this branch (code as `main`). Sent test mail through GreenMail SMTP from a script (`bug2-*@example.com` Message-IDs).
- Side finding, from the restart: new mail got UIDs that old local rows already used (`imap-<account>-INBOX-1` and so on). `upsertMessage()` (`src/services/db/messages.ts`) does not update `thread_id` on conflict, so the new mail stayed attached to the old mail's thread ("BCC Test", "PR12 move"). Happens only when a server reuses UIDs (a UIDVALIDITY change); Velo's message id has no UIDVALIDITY in it. SUGGESTION: separate bug, for `docs/BACKLOG.md`.
- To get clear of those rows: three filler mails took UIDs 3 to 5, then a fresh root, "Bug2 second root" (UID 6), synced at 10:39:38 UTC into `imap-thread-c92ce6d1`, count 1.
- Then a reply from bob with In-Reply-To and References set to that root (UID 7), synced at 10:40:37 UTC. Result: the reply's `thread_id` is `imap-thread-c92ce6d1`, the same as the root's. Proven: the reply does join its conversation; the backlog line is wrong.
- But the thread row was overwritten from the reply alone: subject `Re: Bug2 second root`, `message_count` 1 while the thread holds 2 messages; `last_message_at` and the labels (`INBOX,UNREAD`) come from the reply too. `ThreadCard.tsx` line 168 shows the count only when it is above 1, so the list shows no count. This is the real bug: `storeThreadsAndMessages()` (`imapSync.ts`) writes the thread row from the new messages only, through `upsertThread()` and `setThreadLabels()` (both replace).
- Not run end to end, from the unit check above: a reply that carries only In-Reply-To, naming a message that is not the root, gets a thread of its own.
- SUGGESTION: `docs/UPGRADE_mail_funnel.md` item 9 states the wrong conclusion; it is another task file, so it is left alone here.
- The dev app is left running for Marshall to look at carol's inbox.
- Stop point reached: report and fix options to Marshall.
- Decisions (Marshall, 2026-12-12, from the options): rebuild the thread row from all stored mail, subject from the first, date and preview from the last, read and starred from all, and add new labels to the stored ones rather than replacing them. The reused-UID problem goes to the backlog for its own pull request. Leave the dev app running.
- Edited `src/services/imap/imapSync.ts`: new exported `summarizeThread()`; `storeThreadsAndMessages()` reads each thread's stored messages, labels and `has_attachments` before its transactions (`getMessagesForThread()`, `getThreadLabelIds()`, `getThreadById()`), then writes the row and labels from `summarizeThread()`. Only delta sync calls this function; initial sync is unchanged.
- Added 4 tests to `src/services/imap/imapSync.test.ts` (3 for `summarizeThread()`, 1 for `imapDeltaSync()` with a stored root and a new reply): `Tests 46 passed (46)`. Run against the old `imapSync.ts`, the delta sync test fails: `expected "vi.fn()" to be called with arguments: [ 'acc-1', 'imap-thread-cc8be742' ]`. That id is the one the 2026-12-09 item 9 test gave for the reply, which fits the bracket explanation: `createMockImapMessage()` writes Message-IDs with brackets, the Rust parser does not.
- Done gate: `npx tsc --noEmit` clean; `npx vitest run` `1 failed | 1585 passed (1586)`, the all-day test (PR #10); `npm run build` `built in 3.78s`. No Rust change, so cargo not run.
- In the app: a reply sent at 10:46:52 UTC was stored while the running app still held the old sync code after a hot reload (row still `Re: Bug2 second root`, count 1, with 3 messages). Restarted the dev app. A third reply sent at 10:48:32 UTC: the row is now `Bug2 second root`, count 4, with 4 messages in the thread. Proven.
- Consequence to review: labels are now added, never removed, by delta sync. A mail another app archived on the server keeps its INBOX label in Velo through delta sync. This matches the mail funnel's one-way plan (phase 5), but it is a change.
- Pushed and opened draft PR #13 on GitHub (red-stick-digital/velo), assigned to and review requested from `marshall-naquin-rsd`. Stop point reached.
- Merged on Marshall's word on 2026-12-12 as PR #13 (merge commit `24bccfe`), after `main` was merged into the branch and the done gate rerun. Moved to `docs/archive/`.
