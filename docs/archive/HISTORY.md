# History

Finished work, newest first: date, what changed, the pull request, and the task file. An entry is added when Marshall accepts the result (`AGENTS.md`, When Marshall has accepted the result). Searched when needed, not read before a task.

## 2026-12-09: Four known bugs fixed

- What changed: `Bcc:` headers are removed before SMTP send, with Bcc recipients kept in the envelope (upstream #297); IMAP accounts can have a separate SMTP password, stored encrypted in `accounts.smtp_password` (migration 24, upstream #252); the raw-TCP IMAP fallback escapes quotes and backslashes in the login, password and folder name (upstream #256); the database runs on one SQLite connection in WAL mode set up in `src-tauri/src/db.rs` (upstream #240).
- Proven in the desktop app on macOS against the local test server: Bcc stripping, the separate SMTP password (a send succeeded with the IMAP password deliberately wrong), and a login with a password holding a double quote and a backslash through the raw-TCP fallback. Runs without this change held the database write lock and stalled every write; runs with it did not.
- Pull request: #1, merged on Marshall's word on 2026-12-09 (merge commit `13dbde1`).
- Task file: none.

## 2026-12-09: Working rules and reference docs for the fork

- What changed: `AGENTS.md` (working rules; `CLAUDE.md` now only imports it), `docs/STARTER.md`, `docs/GUARDRAILS.md`, `docs/BACKLOG.md`, this file, and seven REF files (`docs/REF_*.md`); upstream's overview docs (`docs/architecture.md`, `docs/development.md`, `CONTRIBUTING.md`, `README.md`) corrected against the code; the `document-feature` skill pointed at the REF files.
- Pull request: #2, merged by Marshall's go-ahead on 2026-12-09 (merge commit `6ea742c`).
- Task file: none.
