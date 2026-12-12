# DEBUG: GreenMail rejects the UID FETCH that async-imap sends
## Ask
The local test server (GreenMail) seems to reject the UID FETCH that async-imap sends, so the raw-TCP fallback in src-tauri/src/imap/ ran on every fetch. Unverified; first find out whether it is a Velo bug or a GreenMail quirk, and report before changing code.
## Status
done
## Model
Top tier, row "is a bug with no known cause" (when started); this session runs on Opus 5.5. The cause is now known and the fix stays in the Rust layer, so the fix itself fits the middle tier ("fixes a bug that reproduces on demand").
## Scope
In: the fetch item lists passed to `uid_fetch()` in `src-tauri/src/imap/client.rs`, a Rust unit test for them, and `docs/REF_email_providers.md` (IMAP and SMTP).
Out: the raw-TCP fallback itself, the TypeScript sync code, GreenMail's setup.
## Plan
- [x] Symptom: the backlog says the raw-TCP fallback ran on every fetch against GreenMail (2026-12-09).
- [x] Find the exact command Velo sends and what async-imap does with it.
- [x] Send that command, and the parenthesized form, to GreenMail by hand.
- [x] Read what RFC 3501 and RFC 9051 allow.
- [x] Decision: parenthesize the lists, keep the raw fallback (Marshall, 2026-12-10).
- [x] Fix, unit test, done gate, prove in the app against GreenMail, draft pull request.
## Acceptance
- [x] `cargo test` in `src-tauri` passes, with a test that the multi-item fetch lists are parenthesized.
- [x] Done gate (`docs/STARTER.md` section 5) green, `cargo clippy` with no new warning.
- [x] Docs match the code: `docs/REF_email_providers.md`, IMAP and SMTP, the fallback line.
- [x] What only the desktop app can prove: against GreenMail, a delta sync logs no "Falling back to raw TCP fetch". (The body fetch cannot be reached from the app: nothing calls `fetchMessage()`.)
## Stop point
Report the finding before any code change (done); after the chosen fix, stop at the draft pull request.
## Reference notes
<!-- one line per doc section used: file, heading, what it requires -->
- `docs/REF_email_providers.md`, IMAP and SMTP: the raw TCP fallback runs when async-imap returns no messages; against the local test server it ran on every first sync.
- `docs/STARTER.md`, 8 Test mail against a local server: GreenMail on 127.0.0.1, IMAPS 3993.
- `docs/GUARDRAILS.md`, 9 Tauri, Rust and the webview: a command never panics on bad network input and returns a typed error.
## Progress
- File created. Docs read: `AGENTS.md`; `docs/STARTER.md`; `docs/BACKLOG.md`; `docs/REF_email_providers.md`; `docs/REF_architecture.md`; `docs/GUARDRAILS.md` (all, this session).
- Branch `debug/greenmail-uid-fetch` made from `main` at `3bf6df5`.
- Read `src-tauri/src/imap/client.rs`. `uid_fetch()` calls and their item lists: `fetch_messages()` line 260 `UID FLAGS INTERNALDATE BODY.PEEK[]`; `fetch_message_body()` line 339 `UID FLAGS BODY.PEEK[]`; `sync_folder()` line 872 `UID FLAGS INTERNALDATE BODY.PEEK[]`; `fetch_attachment()` line 592 and `fetch_raw_message()` line 665 `BODY.PEEK[]` (one item). The raw fallback `raw_fetch_messages()` line 1025 sends `(UID FLAGS INTERNALDATE BODY.PEEK[])`, parenthesized.
- `src-tauri/Cargo.lock`: async-imap 0.10.4. Its `Session::uid_fetch()` (`client.rs` line 477 in the crate) sends `UID FETCH {uid_set} {query}` with the query as given. Its own doc comment on `fetch()` says the query is "space-separated in parentheses if `>1`".
- `src-tauri/src/commands.rs` lines 45 to 53: `imap_fetch_messages` falls back to `raw_fetch_messages()` only on `ASYNC_IMAP_EMPTY`, which `fetch_messages()` returns when it got no items and the folder is not empty. `fetch_message_body()` and `sync_folder()` have no fallback.
- Sent to velo-testmail by hand as alice (`openssl s_client`, script `/private/tmp/claude-501/s/893337193015/scratchpad/imap_probe.sh`, password read from `docker inspect` and never printed). After `SELECT INBOX` (5 EXISTS): `UID FETCH 1:* UID FLAGS INTERNALDATE` gave `BAD Expected end-of-line, found more character(s): F ...`; `UID FETCH 1:* (UID FLAGS INTERNALDATE)` gave 5 FETCH lines and `OK FETCH completed`; `UID FETCH 1:* FLAGS` (one item) gave `OK`.
- Sent Velo's exact strings: `UID FETCH 1 UID FLAGS INTERNALDATE BODY.PEEK[]` and `UID FETCH 1 UID FLAGS BODY.PEEK[]` both gave the same `BAD`. The parenthesized form with the same items gave `OK FETCH completed`.
- RFC 3501 section 9: `fetch = "FETCH" SP sequence-set SP ("ALL" / "FULL" / "FAST" / fetch-att / "(" fetch-att *(SP fetch-att) ")")`; section 6.4.5: "The data items to be fetched can be either a single atom or a parenthesized list." RFC 9051 section 9 has the same `fetch` rule. (Quoted from rfc-editor.org by a fetch agent this session.)
- Conclusion: a Velo bug, not a GreenMail quirk. Velo passes more than one fetch item without parentheses, which both IMAP RFCs and async-imap's docs rule out; GreenMail is strict and answers `BAD`. Servers that accepted it were lenient (not tested here).
- Effects: `fetch_messages()` gets a `BAD`, returns `ASYNC_IMAP_EMPTY`, and every sync fetch opens a second, raw connection. `fetch_message_body()` (used by `ImapSmtpProvider.fetchMessage()`, `src/services/email/imapSmtpProvider.ts` line 228) has no fallback, so on a strict server it most likely fails (unverified in the app). `sync_folder()` would return no messages; no TypeScript code calls `imapSyncFolder()` today (grep of `src`, outside tests).
- NEEDS DECISION: the fix. Put to Marshall as options.
- Decision (Marshall, 2026-12-10, from the options): parenthesize the item lists in named constants with a unit test; keep the raw-TCP fallback.
- Edited `src-tauri/src/imap/client.rs`: added `FETCH_ITEMS_FULL` = `(UID FLAGS INTERNALDATE BODY.PEEK[])` and `FETCH_ITEMS_BODY` = `(UID FLAGS BODY.PEEK[])` after the timeout constants, with a comment citing RFC 3501; used them in `fetch_messages()`, `fetch_message_body()`, `sync_folder()` and the raw fallback's `UID FETCH` (same list, one home). Added `mod fetch_items_tests` (two tests).
- Edited `docs/REF_email_providers.md`, IMAP and SMTP: the fallback line now records the cause and the constants.
- `cargo test`: `test result: ok. 21 passed; 0 failed` (19 before, plus the 2 new). `cargo clippy`: 3 warnings, the same 3 old ones in `client.rs` (too many arguments, `map_or`, `match` to `?`), at shifted line numbers.
- `npx tsc --noEmit` clean. `npm run build` passes. `npx vitest run`, first run: `4 failed | 1578 passed (1582)` in 2 files; I did not capture which tests. Four reruns: `1 failed | 1581 passed (1582)`, the failure being the all-day test (bug 1, fixed on its own branch, PR #10). No TypeScript changed on this branch, so the 3 extra failures in the first run look flaky (unverified which). SUGGESTION: find the flaky tests.
- Started `npm run tauri dev` (log `/private/tmp/claude-501/s/893337193015/scratchpad/tauri_dev_bug4.log`). Sent a new mail from bob to alice through GreenMail SMTP (subject "bug4 fetch check").
- After 6 minutes the app had written nothing new to `~/Library/Logs/com.velomail.app/Velo.log` or stdout, had no connection to port 3993, and alice's `folder_sync_state` still showed `last_uid` 5 from the earlier session. The webview is connected to Vite on 1420. Sync is not running in this dev run; cause not known (the app window may be hidden; unverified). Asked Marshall to look at the app.
- Marshall: the app was stopped on the splash screen. Stopped it. Ran `npm run tauri dev` on `main` (`3bf6df5`): it started and synced; log `20:20:46` `IMAP FETCH INBOX: 0 ok, 0 errors from uid_fetch`, then `Falling back to raw TCP fetch`, `RAW IMAP FETCH INBOX: parsed 1 raw messages` (UID 6, the first test mail). This is the bug, seen on `main`.
- Ran `npm run tauri dev` on this branch again: it started normally, so the splash hang in the first run did not come back (cause not known). Sent a second mail from bob to alice ("bug4 fetch check 2"). Log `20:24:20`: `IMAP SELECT INBOX: exists=7 ... fetching UIDs: 7`, `IMAP FETCH INBOX: 1 ok, 0 errors from uid_fetch`, no fallback line. The dev database holds `imap-<account>-INBOX-7`, subject "bug4 fetch check 2".
- Correction: `grep -rn 'fetchMessage\b' src` (outside tests) finds only the interface and the two providers; no app code calls `fetchMessage()`, so `fetch_message_body()` is not reached from the app today. The earlier line saying it "most likely fails" in use was wrong about reach; the command itself would have got `BAD`. `docs/REF_email_providers.md` says so.
- SUGGESTION: the first branch run hung on the splash screen once; it did not repeat on `main` or on the second branch run.
- Pushed and opened draft PR #11 on GitHub (red-stick-digital/velo), assigned to and review requested from `marshall-naquin-rsd`. Stop point reached.
- Merged on Marshall's word on 2026-12-12 as PR #11 (merge commit `db07c74`), after `main` was merged into the branch and the done gate rerun. Moved to `docs/archive/`.
