# History

Finished work, newest first: date, what changed, the pull request, and the task file. An entry is added when Marshall accepts the result (`AGENTS.md`, When Marshall has accepted the result). Searched when needed, not read before a task.

## 2026-12-12: An IMAP reply keeps its conversation's subject and count

- What changed: delta sync threads only the new messages, so a reply that arrived after its original got the right thread id, but `storeThreadsAndMessages()` in `src/services/imap/imapSync.ts` rewrote the thread row from the reply alone: its subject, a count of 1, and its labels only. `summarizeThread()` now builds the row from the stored messages plus the new ones, and new labels are added to the stored ones (Marshall, 2026-12-12). So delta sync no longer removes labels, for example INBOX from mail another app archived on the server. The backlog's earlier claim, that such a reply starts its own conversation, came from a test that most likely put angle brackets on one side only.
- Proven in the desktop app: on the local test server, after a restart to load the change, a reply left the conversation with the root's subject and a count of 4, matching its 4 messages. Marshall has not checked it in the app himself.
- Pull request: #13, merged on Marshall's word on 2026-12-12 (merge commit `24bccfe`).
- Task file: `docs/archive/DEBUG_imap_reply_threading.md`.

## 2026-12-12: IMAP mail actions reach the server; delete and move remove only the chosen mail

- What changed: toolbar, menu, shortcut, quick step and notification actions passed no message ids, so on IMAP they did nothing on the server and reported success. `withThreadMessageIds()` in `src/services/emailActions.ts` now fills them from the local database (archive takes only INBOX messages). Delete forever and the copy fallback of a move ran a plain `EXPUNGE`, which also removed mail another app had marked `\Deleted` (proven on the test server); `flag_deleted_and_expunge()` in `src-tauri/src/imap/client.rs` now runs `UID EXPUNGE` on the chosen UIDs only, or on a server without UIDPLUS only marks them (Marshall, 2026-12-11 and 2026-12-12).
- Proven in the desktop app: on the local test server, Marshall's star, mark read, trash and delete forever reached the server, and archive reached it and failed for want of an Archive folder. The safe delete was proven on the test server through the real Rust function; the move fallback only against a scripted server. Move to folder and archive without an Archive folder still fail (`docs/BACKLOG.md`).
- Pull request: #12, merged on Marshall's word on 2026-12-12 (merge commit `bc901b9`).
- Task file: `docs/archive/DEBUG_imap_archive_no_folder.md`.

## 2026-12-12: IMAP fetch items parenthesized

- What changed: `UID FETCH` with several items needs them in parentheses (RFC 3501). Velo sent them bare, the local test server returned nothing, and every fetch fell back to the slower raw-TCP path. `FETCH_ITEMS_FULL` and `FETCH_ITEMS_BODY` in `src-tauri/src/imap/client.rs` now carry the parentheses; the fallback stays for other servers.
- Proven in the desktop app: on the local test server, `main` logged `0 ok` and then the fallback; the branch logged `1 ok, 0 errors from uid_fetch` with no fallback.
- Pull request: #11, merged on Marshall's word on 2026-12-12 (merge commit `db07c74`).
- Task file: `docs/archive/DEBUG_greenmail_uid_fetch.md`.

## 2026-12-12: All-day event test fixed for every time zone

- What changed: the all-day event test in `src/services/calendar/icalHelper.test.ts` fed UTC midnight, while the app hands all-day dates to `generateVEvent()` as local midnight, so it failed west of UTC. The test now builds its input at local midnight; no app code changed (Marshall, 2026-12-10). The trap is in `docs/STARTER.md`, section 9.
- Proven: the test file passed in five time zones from Pacific/Honolulu to Pacific/Kiritimati. Nothing to prove in the desktop app.
- Pull request: #10, merged on Marshall's word on 2026-12-12 (merge commit `735a3c1`).
- Task file: `docs/archive/DEBUG_allday_event_timezone.md`.

## 2026-12-10: Auto-updater turned off

- What changed: a fork build pointed its updater at upstream's releases with upstream's public key, so it would have offered to replace itself with upstream's build. `UPDATES_ENABLED = false` in `src/services/updateManager.ts` stops every check and install, `plugins.updater.endpoints` in `src-tauri/tauri.conf.json` is empty, and Settings, About, Updates says updates are turned off. Tests cover both the off and the on path.
- Proven in the desktop app: Settings, About, Updates showed that updates are turned off, with no button, and no update-checker lines appeared in the log.
- Pull request: #4, merged on Marshall's word on 2026-12-10.
- Task file: none.

## 2026-12-10: One intake funnel for new mail (phase 1)

- What changed: the steps for new mail (mute, filters, category with auto-archive and held delivery, smart labels, notify, AI categorization) moved out of Gmail sync into `runIntake()` in `src/services/intake/intake.ts`, which IMAP delta sync now also calls, so filters and notifications run on IMAP accounts. Notify runs last and skips mail a filter or category took out of the inbox. Filters act through `emailActions.ts` with the matched message ids. Phases 2 to 5 are planned in the same task file, not built.
- Proven in the desktop app: on the local test server, a filter's Archive applied to a matching IMAP message and not to a control. Notifications were not checked in the app, since the dev build cannot be allowed notifications; the unit tests cover them.
- Pull request: #3, merged on Marshall's word on 2026-12-10.
- Task file: `docs/UPGRADE_mail_funnel.md` (still open for phases 2 to 5).

## 2026-12-09: SMTP over SSL/TLS with self-signed certificates

- What changed: with "Accept self-signed certificates" on, the SSL/TLS branch of `build_transport()` in `src-tauri/src/smtp/client.rs` used `Tls::Required`, which in `lettre` means a plaintext start and then STARTTLS, so it never connected. It now uses `Tls::Wrapper`. Two tests check that the first byte sent is a TLS handshake record. On `main` since upstream `a5f7cec` (#148).
- Proven in the desktop app: a send over port 3465, SSL/TLS, reached the recipient on the local test server.
- Pull request: #6, merged on Marshall's word on 2026-12-09 (merge commit `5a19206`).
- Task file: `docs/archive/DEBUG_smtp_implicit_tls.md`.

## 2026-12-09: New IMAP mail searched by UID

- What changed: `delta_check_folders()` and `fetch_new_uids()` in `src-tauri/src/imap/client.rs` sent `UID SEARCH n:*`, a sequence-number range; they now send `UID SEARCH UID n:*`, built once by `uids_after_query()`. The local test server answered the old form with `BAD`, so no new mail arrived after the first sync. Upstream introduced it in `0a62b73`.
- Proven in the desktop app: two waiting messages arrived within a minute.
- Pull request: #7, merged on Marshall's word on 2026-12-09 (merge commit `4da6bf7`).
- Task file: none.

## 2026-12-09: Four known bugs fixed

- What changed: `Bcc:` headers are removed before SMTP send, with Bcc recipients kept in the envelope (upstream #297); IMAP accounts can have a separate SMTP password, stored encrypted in `accounts.smtp_password` (migration 24, upstream #252); the raw-TCP IMAP fallback escapes quotes and backslashes in the login, password and folder name (upstream #256); the database runs on one SQLite connection in WAL mode set up in `src-tauri/src/db.rs` (upstream #240).
- Proven in the desktop app on macOS against the local test server: Bcc stripping, the separate SMTP password (a send succeeded with the IMAP password deliberately wrong), and a login with a password holding a double quote and a backslash through the raw-TCP fallback. Runs without this change held the database write lock and stalled every write; runs with it did not.
- Pull request: #1, merged on Marshall's word on 2026-12-09 (merge commit `13dbde1`).
- Task file: none.

## 2026-12-09: Working rules and reference docs for the fork

- What changed: `AGENTS.md` (working rules; `CLAUDE.md` now only imports it), `docs/STARTER.md`, `docs/GUARDRAILS.md`, `docs/BACKLOG.md`, this file, and seven REF files (`docs/REF_*.md`); upstream's overview docs (`docs/architecture.md`, `docs/development.md`, `CONTRIBUTING.md`, `README.md`) corrected against the code; the `document-feature` skill pointed at the REF files.
- Pull request: #2, merged by Marshall's go-ahead on 2026-12-09 (merge commit `6ea742c`).
- Task file: none.
