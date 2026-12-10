# Backlog

Open work, most important first. One line each; details go in a task file when the work starts. Upstream issue numbers are in `avihaymenahem/velo` and are as the project's notes or the named pull request give them; they were not re-read for this file.

## In review

- Draft PR 1, branch `fix/known-bugs`: Bcc stripped before SMTP send (#297), a separate encrypted SMTP password (#252), quotes escaped in IMAP passwords (#256), and one SQLite connection in WAL mode (#240). Tests pass in the PR. Run in the desktop app on macOS on 2026-12-09 against a local test server (`docs/STARTER.md`, section 8, Test mail against a local server): Bcc stripping proven (neither the To nor the Bcc recipient's copy has a `Bcc:` header) and the separate SMTP password proven (saved encrypted, and a send succeeded while the IMAP password was deliberately wrong). Quoted IMAP passwords also proven in the app on 2026-12-09: the quoting only runs on the raw-TCP fallback, which ran by itself on a new account's first sync against the test server, logged in with a password holding a double quote and a backslash, and fetched the message; outside the app, `main`'s unescaped LOGIN line for that password got `BAD` from the server and PR 1's got `OK`. The single-connection pool rests on its unit tests (`cargo test`: 15 passed). When it merges, update `docs/REF_database.md`, `docs/REF_email_providers.md` and `docs/REF_architecture.md`, sections marked "Pending in draft PR 1".

## Bugs

- SMTP over SSL/TLS with "Accept self-signed certificates" never connects: the `"tls"` branch of `build_transport()` in `src-tauri/src/smtp/client.rs` sets `Tls::Required` (STARTTLS) where implicit TLS needs `Tls::Wrapper`. On `main` since upstream commit `a5f7cec` (#148). Found testing PR 1 on 2026-12-09. Fixed on branch `fix/smtp-implicit-tls` (`docs/DEBUG_smtp_implicit_tls.md`), in review: a test reproduces it, and a send over port 3465 with SSL/TLS reached the recipient in the app on 2026-12-09.

## Before any fork build goes to anyone

- Draft PR 4 turns the auto-updater off until the fork has its own releases. Later, to turn it back on: a new signing key pair held by Marshall, its public key and this fork's `latest.json` in `src-tauri/tauri.conf.json`, then `UPDATES_ENABLED = true` in `src/services/updateManager.ts` (`docs/REF_build_and_release.md`, Auto-update). NEEDS DECISION on when.
- Release workflows: Actions stays off and the workflows are unchanged (Marshall, 2026-12-09). Before Actions is turned on, release-please, the build, Flatpak, and the Homebrew job that writes to upstream's tap need changing (`docs/REF_build_and_release.md`, What a fork release would do today).
- A pull request check that runs the type check, the tests and the build, since none runs today. NEEDS DECISION.

## Candidate tracks

Order not yet set by Marshall.

- iOS app: start from `docs/REF_mobile_readiness.md`, Open facts.
- AI upgrades: current model lists, and OpenRouter or a custom base URL (upstream #265, #209).
- Outlook and Microsoft 365 work accounts (upstream #257). Today's Microsoft OAuth uses the `consumers` tenant only (`docs/REF_email_providers.md`).

## Docs

- Upstream's docs were corrected against the code on 2026-12-09 (Marshall, 2026-12-09). `docs/keyboard-shortcuts.md`, `README.md` beyond its Node line, and `SECURITY.md` were not checked line by line.

## Suggestions from the doc review (2026-12-09)

- Filters run on new Gmail messages but are not called from IMAP sync (`docs/REF_email_providers.md`).
- The encryption key file `velo.key` sits in app data in plain base64, not in the macOS Keychain (`docs/REF_security.md`).
- `tauri-plugin-http` may fetch any URL, outside the content security policy (`docs/REF_security.md`).
- Three UI files call `getDb()` directly (`docs/REF_database.md`, Code layout).
