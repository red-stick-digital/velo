# Backlog

Open work, most important first. One line each; details go in a task file when the work starts. Upstream issue numbers are in `avihaymenahem/velo` and are as the project's notes or the named pull request give them; they were not re-read for this file.

## In review

- Draft PR 1, branch `fix/known-bugs`: Bcc stripped before SMTP send (#297), a separate encrypted SMTP password (#252), quotes escaped in IMAP passwords (#256), and one SQLite connection in WAL mode (#240). Tests pass in the PR; not yet run in the desktop app. When it merges, update `docs/REF_database.md`, `docs/REF_email_providers.md` and `docs/REF_architecture.md`, sections marked "Pending in draft PR 1".
- This docs set (`AGENTS.md`, `docs/STARTER.md`, `docs/GUARDRAILS.md`, the REF files): Marshall's acceptance, and each line marked PROVISIONAL.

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

- Upstream's `docs/architecture.md`, `docs/development.md` and `CONTRIBUTING.md` carry counts and versions the REF files have since corrected (for example Node 18 in `CONTRIBUTING.md`, Node 20 in CI). SUGGESTION: leave them for upstream merges, or correct them; Marshall's call.
- How and when to merge upstream changes into the fork (`docs/STARTER.md`, section 6). NEEDS DECISION.

## Suggestions from the doc review (2026-12-09)

- Filters run on new Gmail messages but are not called from IMAP sync (`docs/REF_email_providers.md`).
- The encryption key file `velo.key` sits in app data in plain base64, not in the macOS Keychain (`docs/REF_security.md`).
- `tauri-plugin-http` may fetch any URL, outside the content security policy (`docs/REF_security.md`).
- Three UI files call `getDb()` directly (`docs/REF_database.md`, Code layout).
