# UPGRADE: One funnel for incoming mail

## Ask

From Marshall, 2026-12-09 (the part of his message this task covers):

> We will need to rewrite filters to filter any incoming mail.
>
> My idea is basically to imagine a funnel...all mail coming into the app goes through this funnel and every email can have the same actions done to it after it gets in the program. The only thing we keep from the platform that go it to the app is the reply-to address.

This file is the design and the phased plan. Nothing is built until Marshall approves the Plan.

## Status

in progress (phase 1 merged into `main` in PR #3 on 2026-12-10 on Marshall's word; phases 2 to 5 not started)

## Model

Top tier. Row: "is the plan for an upgrade" (the build phases also delete mail through the trash action and add migrations, both top tier). This session runs on Opus 5.5.

## Scope

In: what happens to a message after a provider has fetched it and stored it locally: mute, filters, categories, smart labels, held delivery, notifications; the filter rules, their criteria and actions; app-side tags; which address a reply is sent from.
Out: how Gmail and IMAP fetch mail (the History API, UIDVALIDITY, folder sync); the send path itself (`buildRawEmail()`, SMTP, Gmail send); the auto-updater and release jobs (another thread); draft PR 1's code.

## Plan

### What exists today (read in the code on `main` at `ec47a7a`; see Progress for each source)

1. Every rule table is per account: `filter_rules`, `smart_label_rules`, `bundle_rules`, `notification_vips`, `labels` all have `account_id NOT NULL` (`migrations.ts`). The email list reads one account at a time (`getThreadsForAccount(activeAccountId, ...)` in `EmailList.tsx`). There is no cross-account inbox; `inboxViewMode` "unified" means categories on or off, not accounts.
2. Gmail delta sync (`deltaSync()` in `src/services/gmail/sync.ts`) runs, in this order, for new unread inbox messages: rule categorization, category auto-archive and held delivery (inside `processAndStoreThread()`), mute auto-archive, desktop notification, filters (`applyFiltersToMessages()`), smart labels, then AI categorization for the account.
3. IMAP delta sync (`imapDeltaSync()` in `src/services/imap/imapSync.ts`) stores messages and returns them. None of the steps in item 2 run for IMAP: no filters, no rule or AI categorization, no category auto-archive or held delivery, no mute, no smart labels, no notifications. The only one that reaches IMAP is `backfillUncategorizedThreads()` at startup (`App.tsx`).
4. Filters notify before they act: on Gmail a message that a filter archives or trashes has already raised a notification.
5. Category auto-archive and mute auto-archive call `client.modifyThread()` on the Gmail client directly, not the `emailActions.ts` wrappers that `docs/STARTER.md` section 2 requires.
6. Filter actions are `applyLabel`, `archive`, `trash`, `star`, `markRead` (`FilterActions` in `src/services/db/filters.ts`). Archive and trash are written as label changes (remove `INBOX`, add `TRASH`). On IMAP `addLabel` and `removeLabel` are no-ops with a warning (`imapSmtpProvider.ts`), so these actions would change only the local database there.
7. Labels added locally do not survive IMAP sync: `setThreadLabels()` deletes every row in `thread_labels` for the thread and reinserts the provider's set (`src/services/db/threads.ts`).
8. Reply recipients already honor the Reply-To header: `reply_to ?? from_address` (`ThreadView.tsx`, `ContextMenuPortal.tsx`). The sending account is the active account, with an optional send-as alias (`Composer.tsx`, `state.fromEmail ?? activeAccount.email`).
9. Tested 2026-12-09 (see Progress): IMAP delta sync threads only the new messages (`buildThreads()`; the incremental `updateThreads()` in `threadBuilder.ts` is used only by tests). The first guess, that a reply overwrites the older thread, was wrong: a reply whose only parent is already stored gets a thread id of its own, so it starts a separate conversation in Velo. The intake funnel does not depend on this (it acts on the new messages' own ids), but it is a bug.

### Proposed design

One intake function, `runIntake(accountId, newMessages)`, in a new `src/services/intake/` area. Both Gmail and IMAP delta sync call it once with the messages that are new since the last sync, after they are stored. It owns every step that today lives inside Gmail sync, in one fixed order:

1. Mute: a new message in a muted thread is archived and goes no further.
2. Rules (today's filters, rewritten): match criteria, collect actions.
3. Category: rule-based now, AI after the cycle (as today).
4. Smart labels (AI).
5. Category auto-archive and held delivery.
6. Notify last, only for what is still in the inbox and not silenced by a rule.

Every action goes through `emailActions.ts`, so it is optimistic, written locally, and queued when offline, the same for both providers. The provider then decides how to carry it out on the server: unread, read, draft, archive, and trash stay in step with Gmail or IMAP (D6); folder moves, labels, and tags never reach the server; star is Velo-only (D6a); spam is reported to the server (D6c). Tags follow D5: they live in Velo only, many per message, and are never written to the provider.

After intake, the only thing the source account decides is how the message is answered (decision D3). Everything else is the same for every message.

### Phases (each a separate draft PR; each waits for the one before)

- [x] Phase 1, top tier: the intake function. Move the steps in item 2 out of Gmail sync into `src/services/intake/`, call it from both Gmail and IMAP delta sync, put notify last, route the Gmail-direct calls through `emailActions.ts`, and test the item 9 hypothesis. No migration and no UI change; filters, categories, smart labels, mute and notifications start working on IMAP accounts. Kept small so it can merge on its own.
- [ ] Phase 2, top tier (migration): app-side tags, like an image library's tags. One global tag list (not per account, per D1), any number of tags on each email, at the level D7 picks. Stored in new tables of their own, so provider sync never touches them (item 7). Tag from the list, the reading pane, rules, and quick steps; filter and search by tag (`tag:` in `searchParser.ts`). Provider labels and folders stay as read-only facts of where the mail came from. Migration number after draft PR 1's migration 24.
- [ ] Phase 3, top tier (migration and UI): rules rewritten per D1. New criteria (receiving address or account, Cc, Reply-To, list header) and actions (move to folder, mute, set category, skip notification), all in one vocabulary shared with quick steps where they already overlap (`src/services/quickSteps/types.ts`, not yet read). A "run on existing mail" button.
- [ ] Phase 4, top tier (UI and send path), confirmed by D4: one inbox across accounts, with replies sent from the receiving address per D3.

- [ ] Phase 5, top tier (sync): one-way after intake per D6b. Delta sync still brings in new mail, but stops overwriting Velo's read, archive, trash, star, and folder state for mail already in Velo (today Gmail `deltaSync()` re-reads `labelsAdded` and `labelsRemoved`, and IMAP re-stores threads). Exact rules for each provider written before this phase starts.

### Decisions for Marshall

- [x] D1, decided by Marshall 2026-12-09: one rule set for all accounts, with "received by" (address or account) as an optional criterion.
- [x] ~~D2: labels mirror to the server~~ and ~~D2a: on IMAP a label moves the message~~. Superseded 2026-12-09 by Marshall's message: tags work like Eagle, many per email (his example: Tax, Finance, Bills, RSD), and after mail comes in it is disconnected from the service it came through. An IMAP message sits in one folder, so many tags cannot be folder moves.
- [x] D3, decided by Marshall 2026-12-09: "when we click reply, it replies via the same address it was sent to." A reply is sent from the address that received the message, through that account; the sender's Reply-To header still decides who it goes to.
- [x] D2b: withdrawn; answered by the tag model above.
- [x] D5, decided by Marshall 2026-12-09: tags live only in Velo, never written to Gmail or IMAP.
- [x] D6, decided by Marshall 2026-12-09: "keep Unread, Read, Draft, Archive and Trash in step but ignore folder moves, tags, labels, etc." Those five stay in step with the server; folder moves, labels, and tags are Velo-only.
- [x] D6a, decided by Marshall 2026-12-09: star is Velo-only; never sent to or read from the server.
- [x] D6b, decided by Marshall 2026-12-09: "We are going to build our own companion app to go with this desktop app, so that won't matter." After intake, sync is one way, Velo to server; changes made in other apps or webmail are not read back. A future companion app syncs with Velo, not through the provider, and nothing here may block that.
- [x] D6c, decided by Marshall 2026-12-09: marking spam reports it to the server (Gmail spam, IMAP spam folder).
- [x] D7, decided by Marshall 2026-12-09: tags go on the whole conversation (thread).
- [x] D4, decided by Marshall 2026-12-09: yes, one inbox across all accounts, as phase 4 after the funnel works.

## Acceptance

- [ ] Phase 1: `npx vitest run src/services/intake` shows a test where one IMAP message and one Gmail message pass through the same steps in the same order, and a test that a filter which archives a message raises no notification.
- [ ] Each phase: the done gate in `docs/STARTER.md` section 5 is green (`npx tsc --noEmit`, `npm run test`, `npm run build`).
- [ ] Docs match the code: `docs/REF_email_providers.md` (Gmail, IMAP and SMTP sections: filters line, sync steps) and `docs/REF_database.md` (Tables) change with the phase that changes them.
- [ ] What only the desktop app can prove: Marshall adds a filter on an IMAP account, sends himself a matching message, and sees the action applied with no notification for an archived match.

## Stop point

Stop after the design and plan are written and the decision cards are posted. Build Phase 1 only after Marshall approves the Plan.

## Reference notes

- `AGENTS.md` (draft PR 2), Rules 3, 4, 7, 14; Task files: skeleton, decisions as tappable options, top tier for deleting mail and migrations.
- `docs/STARTER.md` (draft PR 2), section 2: email changes only through `emailActions.ts`; sync through `EmailProvider`; migrations appended only.
- `docs/REF_email_providers.md` (draft PR 2), Gmail: filters run on Gmail delta sync only; IMAP and SMTP: labels are no-ops on IMAP; Offline queue.
- `docs/REF_database.md` (draft PR 2), Migrations: 23 on `main`; Pending in draft PR 1: single WAL connection.
- `docs/GUARDRAILS.md` (draft PR 2), section 1: one implementation per real consumer (Gmail and IMAP are two); section 2 Schema: additive migrations, backfill derived columns.
- `docs/BACKLOG.md` (draft PR 2), Suggestions: filters not called from IMAP sync.

## Progress

- File created. Docs read: `AGENTS.md` (all); `docs/STARTER.md` (all); `docs/REF_email_providers.md` (all); `docs/REF_database.md` (Connection, Migrations, Tables); `docs/GUARDRAILS.md` (1, 2); `docs/BACKLOG.md` (all). All from the draft PR 2 branch, since that PR is not merged.
- Opened `src/services/filters/filterEngine.ts`: criteria `from`, `to`, `subject`, `body`, `hasAttachment`, AND logic; actions through `addThreadLabel`, `removeThreadLabel`, `markThreadRead`, `starThread`. Only caller outside tests: `src/services/gmail/sync.ts` line 407; `smartLabelService.ts` reuses `messageMatchesFilter`.
- Opened `src/services/gmail/sync.ts` (`processAndStoreThread`, `deltaSync`): order of steps as in Plan item 2; notification loop at lines 385 to 401 runs before filters at line 407; `client.modifyThread` called directly for auto-archive and mute.
- Grep for `categorizeNewThreads`, `queueNewEmailNotification`, `applySmartLabelsToMessages`, `getMutedThreadIds`, `holdThread(` outside tests: every call is in `src/services/gmail/sync.ts`. None in `imapSync.ts` or `syncManager.ts`.
- Opened `src/services/gmail/syncManager.ts` `syncImapAccount`: calls `imapDeltaSync` or `imapInitialSync`, nothing after.
- Opened `src/services/email/imapSmtpProvider.ts`: `addLabel` and `removeLabel` only `console.warn`.
- Opened `src/services/db/threads.ts` `setThreadLabels`: DELETE then INSERT for the thread.
- Opened `src/services/emailActions.ts` `addLabel` case: local `INSERT OR IGNORE INTO thread_labels`.
- Read `CREATE TABLE` for `labels`, `threads`, `thread_labels`, `messages`, `filter_rules`, `notification_vips`, `bundle_rules`, `smart_folders`, `quick_steps`, `smart_label_rules` in `migrations.ts`: all per account; `smart_folders.account_id` may be NULL.
- Grep `reply_to` in components: `ThreadView.tsx` lines 136 and 149, `ContextMenuPortal.tsx` lines 248, 263, 626, 638 use `reply_to ?? from_address`.
- Grep `threadBuilder` exports: `buildThreads` used by `imapSync.ts`; `updateThreads` has no caller outside its tests. Item 9 stays a hypothesis.
- Draft PR 1 (`fix/known-bugs`) touches `migrations.ts` (adds 24), `connection.ts`, `accounts.ts`, Rust IMAP and SMTP clients; it does not touch sync, filters, or `emailActions.ts`. Phase 1 has no migration and does not conflict; phases 2 and 3 number their migrations after 24.
- SUGGESTION: `src/services/quickSteps/` was not read; phase 3 reads it before defining the shared action list.
- Marshall chose D1: one rule set for all accounts. Phase 3 replaces per-account `filter_rules` with a global set; needs a migration (rebuild, since `account_id` is NOT NULL).
- Marshall chose D2: mirror labels to the server. Grep `uid_copy` in `src-tauri/src/imap/client.rs`: used only as the fallback inside the move at line 461. Asked D2a (copy or move on IMAP).
- Marshall chose D4: shared inbox across accounts, as phase 4.
- Marshall chose D2a: move on IMAP. Phase 2 reuses `moveToFolder()`; no copy command needed.
- Marshall answered D3 in words: replies go out via the address the message was sent to. Asked D2b (remove label on IMAP) and Plan approval.
- Marshall (2026-12-09), answering D2b: tags like Eagle, many per email, mail disconnected from its source after intake. This conflicts with D2 and D2a; both marked superseded. Phase 2 rewritten as app-side tags in their own tables. Asked D5 to D7.
- Marshall chose D5: tags Velo-only.
- Marshall chose D7: tags per conversation. D6 answered Other; waiting on his words.
- Marshall answered D6 in words. `emailActions.ts` today also sends `starThread`, `spamThread`, `moveThread`, `addThreadLabel`, `removeThreadLabel` to the provider (REF_email_providers.md, Offline queue); moves and labels become Velo-only. Asked D6a, D6b, D6c.
- Marshall chose D6a: star Velo-only.
- Marshall chose D6c: spam reported to the server. D6b still open.
- Marshall answered D6b in words: companion app planned, so one-way sync after intake. Added Phase 5. All design decisions answered; asked Plan approval for phase 1.
- Marshall approved phase 1 (card, 2026-12-09). Built on this branch, so PR 3 carries the plan and phase 1 together.
- Added `src/services/intake/intake.ts`: `runIntake()` (mute, filters, category with auto-archive and held delivery, smart labels, notify, AI categorization), `categorizeThread()`, `isIncoming()` (unread and in INBOX), `loadAutoArchiveCategories()` (moved from `gmail/sync.ts`).
- `src/services/gmail/sync.ts`: delta sync collects new unread inbox messages and calls `runIntake()` once after the cycle; `processAndStoreThread()` categorizes only on initial sync, through `categorizeThread()`; the direct `client.modifyThread()` calls for auto-archive and mute are gone (now `archiveThread()` in `emailActions.ts`).
- `src/services/imap/imapSync.ts`: `imapDeltaSync()` calls `runIntake()` with the stored messages before it returns.
- `src/services/filters/filterEngine.ts`: `applyFiltersToMessages()` now calls `archiveThread`, `trashThread`, `markThreadRead`, `starThread` with the matched messages' ids (IMAP needs them; on 2026-12-09 it passed `[]` and used label changes that are no-ops on IMAP), and returns the merged result per thread. `FilterResult` gains `archive` and `trash`.
- Behavior changes, all on purpose: (1) filters, categories, auto-archive, held delivery, mute, smart labels and notifications now run on IMAP accounts; (2) notify runs last and skips a thread that a filter archived, trashed, or marked read, or that was auto-archived or held; (3) a new message in a muted thread is archived and skips filters (before, filters still ran); (4) Gmail delta sync re-categorizes only threads with new incoming mail, not every thread whose labels changed; (5) AI categorization after a sync runs only when new mail came in.
- `src/services/gmail/sync.test.ts`: mocks gained `getThreadLabelIds` and a `Map` result for `applyFiltersToMessages`; its three notification tests are unchanged and pass.
- New tests: `src/services/intake/intake.test.ts` (10), `src/services/filters/filterEngine.apply.test.ts` (4).
- Item 9 test (temporary, not committed): `buildThreads()` on a root alone gave `imap-thread-12a4c41c`; on a reply alone with In-Reply-To and References set to the root gave `imap-thread-cc8be742`. Different ids, so the reply starts its own conversation. SUGGESTION: fix in its own PR (upstream could take it), by threading new IMAP messages against stored ones (`updateThreads()` exists, unused).
- `npx tsc --noEmit`: clean. `npm run build`: built. `npm run test`: first full run on this branch showed 3 failed tests in 1 file, not captured (no file name kept); 10 full runs since on this branch, 1,574 of 1,574 passed each time; 3 runs on `main` passed 1,560 of 1,560. Not reproduced; flagged.
- Docs: `docs/REF_email_providers.md` lives on draft PR 2's branch, not here. When both merge, its Gmail line "Filters ... are not called from the IMAP sync" must change to: filters and the other intake steps run for both providers through `src/services/intake/intake.ts`.
- What only the desktop app can prove: on an IMAP account, make a filter (From contains a test address, action Archive), send a message from that address, and check it leaves the inbox on the server with no notification; then send one that matches no filter and check a notification appears.
- 2026-12-10: merged `main` (PRs #1, #6, #7, #8) into this branch, no conflicts. Done gate: `npx tsc --noEmit` exit 0; `npx vitest run` 1,577 of 1,578 passed, the one failure is the all-day event test in `src/services/calendar/icalHelper.test.ts` that fails west of UTC on `main` too (`docs/STARTER.md`, section 9); `npm run build` exit 0; `cargo test` 19 passed; `cargo clippy` the same 3 old warnings in `src-tauri/src/imap/client.rs`.
- Docs: `docs/REF_email_providers.md` now states the funnel in The provider interface, and its old Gmail line "not called from the IMAP sync" is gone; `docs/development.md` test count 1,578; `docs/BACKLOG.md` and `docs/archive/HISTORY.md` updated. Marshall asked to merge PR 3 on 2026-12-10.
