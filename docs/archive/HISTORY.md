# History

Finished work, newest first: date, what changed, the pull request, and the task file. An entry is added when Marshall accepts the result (`AGENTS.md`, When Marshall has accepted the result). Searched when needed, not read before a task.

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
