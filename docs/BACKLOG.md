# Backlog

Open work, most important first. One line each; details go in a task file when the work starts. Upstream issue numbers are in `avihaymenahem/velo` and are as the project's notes or the named pull request give them; they were not re-read for this file.

## In review

- Draft PR 3, branch `claude/project-thread-10wq9f`: one intake funnel for new mail, so filters and notifications also run from IMAP sync. Tested in the app on 2026-12-09 with draft PR 7 merged in locally: a filter's Archive applied to a matching IMAP message and not to a control; notifications not checked in the app (the dev build cannot be allowed notifications). Result in a comment on the PR.
- Draft PR 7, branch `fix/imap-uid-search`: new IMAP mail is searched by UID (`UID SEARCH UID n:*`), not by sequence number. Against the local test server no new mail arrived after the first sync without it. Proven in the app on 2026-12-09.

## Bugs

- SMTP over SSL/TLS with "Accept self-signed certificates" never connects: the `"tls"` branch of `build_transport()` in `src-tauri/src/smtp/client.rs` sets `Tls::Required` (STARTTLS) where implicit TLS needs `Tls::Wrapper`. On `main` since upstream commit `a5f7cec` (#148). Found testing PR 1 on 2026-12-09. Fix planned on its own branch, after PR 1 testing (Marshall, 2026-12-09).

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
