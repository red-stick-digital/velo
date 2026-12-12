# STARTER: Velo fork

Project facts for anyone starting a task. The working rules, the task-file skeleton, and the table of which doc to read are in `AGENTS.md`. This file changes only when a fact below changes. Every fact here was read in the code on `main` at commit `ec47a7a` on 2026-12-09, unless it is marked `unverified` or names another source.

## 1. What this is

- **App**: Velo, a desktop email client for macOS, Windows and Linux. Gmail through the Gmail API; other providers through IMAP and SMTP; Google Calendar and CalDAV; optional AI features. Everything is stored in a local SQLite database on the user's machine; there is no Velo server.
- **This repo**: `red-stick-digital/velo`, public, copied from `avihaymenahem/velo` (Apache-2.0). It was a GitHub fork until 2026-12-09, when it left the fork network; GitHub no longer lists it as a fork (`fork: false`, no parent). In these docs "the fork" means this repo, and "upstream" means `avihaymenahem/velo`. Version `0.4.21` in `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`. Upstream's last commit on `main` is `ec47a7a`, dated 2026-03-14.
- **Owner and approver**: Marshall.
- **Goal**: fix known bugs, add features and upgrades, and later ship an iOS app (`docs/BACKLOG.md`).
- **Status**: the working docs (`AGENTS.md`, this file and the REF files) were merged on 2026-12-09 (PR #2, `docs/archive/HISTORY.md`); the first code change, PR #1 (four bug fixes), was merged the same day. Open work is in `docs/BACKLOG.md`.

## 2. Rules that bind every task

The stack's standing rules are in `docs/GUARDRAILS.md`. These are this project's own.

| Rule | Enforced by |
|---|---|
| This repo is public. No secret, credential, client ID, real mailbox content, or detail from Marshall's other projects goes in code, tests, docs, commits, or pull requests (`AGENTS.md` rule 12) | review only |
| Every email change a user makes (archive, trash, delete, star, read, spam, move, labels, send, drafts) goes through the wrappers in `src/services/emailActions.ts`, which update the UI and the local database first and queue the operation when offline. Components never call a provider for these | review only |
| Sync and send go through the `EmailProvider` interface (`src/services/email/types.ts`), got from `getEmailProvider()` in `src/services/email/providerFactory.ts`. No component calls the Gmail client or an IMAP command directly | review only |
| A stored credential (OAuth tokens, IMAP password, OAuth client secret, AI API key) is encrypted with `encryptValue()` from `src/utils/crypto.ts`, or stored with `setSecureSetting()` in `src/services/db/settings.ts` | review only |
| The schema changes only by a new entry at the end of the list in `src/services/db/migrations.ts`. A migration that has shipped in a release is never edited | review only; `src/services/db/migrations.test.ts` covers the statement splitter, not this rule |
| A new Tauri plugin or permission is added to `src-tauri/capabilities/default.json`, and a new outbound host to the `csp` in `src-tauri/tauri.conf.json`, in the same change, each named in the pull request | review only |

## 3. Scope

- **In**: bug fixes, features and upgrades to the desktop app on macOS first, and an iOS app (`docs/REF_mobile_readiness.md`).
- **Out, unless Marshall changes it**: Android; a hosted server or sync service; the marketing site in `landing/`; publishing builds under upstream's name or signing identity.

## 4. Stack

Exact versions live in `package.json`, `package-lock.json`, `src-tauri/Cargo.toml` and `src-tauri/Cargo.lock`, and nowhere else. This section keeps what changes how code is written.

- **Desktop shell**: Tauri v2 (`tauri = "2.10.0"` in `Cargo.toml`), Rust edition 2021, `rust-version = "1.77.2"`. The library crate is `app_lib` with crate types `staticlib`, `cdylib`, `rlib`.
- **Frontend**: React 19, TypeScript in strict mode with `noUnusedLocals`, `noUnusedParameters` and `noUncheckedIndexedAccess` (`tsconfig.json`), Vite 7, TanStack Router, Zustand 5, TipTap 3, Tailwind CSS 4, `lucide-react` icons. Path alias `@/*` is `src/*`.
- **Data**: SQLite through `tauri-plugin-sql`, database `sqlite:velo.db`, FTS5 search (`docs/REF_database.md`).
- **Mail**: Gmail REST API from TypeScript; IMAP (`async-imap`, `mail-parser`) and SMTP (`lettre`) in Rust behind Tauri commands (`docs/REF_email_providers.md`).
- **AI**: Anthropic, OpenAI, Gemini, GitHub Models (named `copilot` in code) and Ollama, called from the webview (`docs/REF_ai.md`).
- **Tests**: Vitest 4 with jsdom and Testing Library, `globals: true`, setup in `src/test/setup.ts`, tests next to their source. Rust unit tests exist in `src-tauri/src/smtp/client.rs` only.
- **No lint step**: the app has no ESLint config at the root (`landing/` has its own).
- **Styling**: semantic color tokens and glass classes in `src/styles/globals.css`; 8 accent themes in `src/constants/themes.ts`. Dark mode is the `dark` class on `<html>`.

## 5. Commands and the done gate

```bash
npm ci                      # install exactly what package-lock.json records
npm run tauri dev           # the desktop app, with Vite on port 1420 (tauri.conf.json devUrl)
npm run dev                 # Vite only, no Tauri (Tauri calls fail in a plain browser)
npm run build               # tsc, then vite build
npm run test                # vitest run, every test once
npx vitest run <file>       # one test file
npx tsc --noEmit            # type check only
npm run tauri build         # the packaged app for this machine
cd src-tauri && cargo test  # Rust unit tests (needs the Tauri system libraries)
```

The done gate, run from the repo root: `npx tsc --noEmit`, `npm run test`, `npm run build`, and, for any change under `src-tauri/`, `cd src-tauri && cargo test` and `cargo clippy`. All must pass with nothing skipped. On `main` on 2026-12-09, in a cloud container on Node 22.23.5: `npx tsc --noEmit` clean, `npm run test` 133 files and 1,560 tests passed. `npm run build`, `cargo test` and `cargo clippy` were not run then. There is no single `gate` script and no CI check on pull requests (`docs/REF_build_and_release.md`).

## 6. Repos, upstream, and secrets

- **Repos**: this repo, `red-stick-digital/velo` (public, default branch `main`, no branch protection on 2026-12-09, not linked to upstream on GitHub), and upstream, `avihaymenahem/velo`. Pull requests are assigned to Marshall's GitHub login, `marshall-naquin-rsd`.
- **Upstream sync**: no regular merge from upstream. When Marshall asks, a session reads upstream's new commits and brings in only the ones he picks, each as its own pull request (Marshall, 2026-12-09). No upstream commit has been brought in since the copy.
- **Secrets**: none are in this repo. Users enter their own Google OAuth client ID and secret, AI API keys and IMAP passwords in the app, which stores them in its local database (`docs/REF_security.md`). CI secrets for signing and releasing are named in `.github/workflows/release.yml`; whether any is set on this fork is unverified.
- **Test data**: unit tests mock Tauri and the database (`src/test/mocks/`). No test touches a real mailbox.

## 7. Where things live

Not a file tree; `git ls-files` prints that.

| Area | Owned by | Notes |
|---|---|---|
| Working rules | `AGENTS.md` | `CLAUDE.md` imports it |
| Open work | `docs/BACKLOG.md` | |
| Finished work | `docs/archive/HISTORY.md` | |
| Stack lessons | `docs/GUARDRAILS.md` | |
| Architecture facts | `docs/REF_*.md` | One per area; `AGENTS.md`, Read before you start, gives which |
| Public overview docs | `docs/architecture.md`, `docs/development.md`, `docs/keyboard-shortcuts.md`, `README.md`, `CONTRIBUTING.md`, `SECURITY.md` | First written upstream; the first five corrected against the code 2026-12-09. A REF wins where they disagree |
| Rust backend | `src-tauri/src/` | `lib.rs` (plugins, tray, windows, command list), `commands.rs` (IMAP and SMTP commands), `oauth.rs`, `imap/`, `smtp/` |
| Tauri config, permissions | `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json` | |
| Entry and windows | `src/main.tsx`, `src/App.tsx`, `src/ThreadWindow.tsx`, `src/ComposerWindow.tsx` | |
| Routes | `src/router/` | |
| Stores | `src/stores/` | 9 Zustand stores |
| Business logic | `src/services/` | One folder per area |
| Database access | `src/services/db/` | One file per table group; `connection.ts`, `migrations.ts` |
| Components | `src/components/` | 13 folders by area, plus `ui/illustrations/` |
| Shared helpers | `src/utils/` | `crypto.ts`, `sanitize.ts`, `phishingDetector.ts`, `emailBuilder.ts` and others |
| Constants | `src/constants/` | Keyboard shortcuts, help content, themes |
| Help page content | `src/constants/helpContent.ts` | `.claude/skills/document-feature/` adds a card per feature |
| Claude Code skills | `.claude/skills/` | `commit`, `document-feature`, and three upstream style guides |
| CI and release | `.github/workflows/`, `release-please-config.json` | `docs/REF_build_and_release.md` |
| Linux packaging | `com.velomail.app.yml` (Flatpak), `velo.spec` (RPM), `com.velomail.app.desktop`, `com.velomail.app.metainfo.xml` | |
| Marketing site | `landing/` | Out of scope |

## 8. Recipes

### Add a migration

1. Append a new object to the array in `src/services/db/migrations.ts` with the next `version` number and a `description`. Never change an earlier entry.
2. Write any trigger with its `BEGIN ... END` intact; `splitStatements()` keeps it as one statement.
3. Add the matching read and write code in the table's file under `src/services/db/`, and its test.
4. Update `docs/REF_database.md` in the same change.

### Add a Tauri command

1. Write the command in Rust (`src-tauri/src/commands.rs` for IMAP and SMTP, or its own module) and add it to `tauri::generate_handler!` in `src-tauri/src/lib.rs`.
2. Wrap it in TypeScript (IMAP: `src/services/imap/tauriCommands.ts`).
3. Update the command list in `docs/REF_architecture.md`.

### Add a keyboard shortcut or help card

1. Shortcuts: `src/constants/shortcuts.ts` and `docs/keyboard-shortcuts.md`.
2. Help cards: run the `document-feature` skill.

### Test mail against a local server

No real mailbox is needed to test IMAP and SMTP in the app. GreenMail (`greenmail/standalone`, v2.1.17 on 2026-12-09) runs a throwaway mail server in Docker:

1. Start it, listening on this machine only, with invented users on `example.com` (write your own throwaway passwords in place of `<pw>`):
   ```bash
   docker run -d --name velo-testmail \
     -p 127.0.0.1:3025:3025 -p 127.0.0.1:3143:3143 -p 127.0.0.1:3465:3465 -p 127.0.0.1:3993:3993 \
     -e GREENMAIL_OPTS='-Dgreenmail.setup.test.all -Dgreenmail.hostname=0.0.0.0 -Dgreenmail.tls.keystore.file=/home/greenmail/greenmail.p12 -Dgreenmail.tls.keystore.password=changeit -Dgreenmail.users.login=email -Dgreenmail.users=alice:<pw>@example.com,bob:<pw>@example.com' \
     greenmail/standalone:latest
   ```
   This replaces the image's own `GREENMAIL_OPTS` (`docker image inspect` shows it): the keystore options are the image's defaults, and leaving out its `-Dgreenmail.auth.disabled` makes a wrong password fail. `greenmail.users.login=email` makes the full address the login.
2. In Velo, add an IMAP / SMTP account: server `127.0.0.1`; IMAP port 3993, SSL/TLS, "Accept self-signed certificates" ticked; SMTP port 3025, STARTTLS, or port 3465, SSL/TLS.
3. Read what arrived, with every header, from the command line: `curl -k --user '<address>:<pw>' 'imaps://127.0.0.1:3993/INBOX;UID=<n>'`. Send from a test user with `curl --ssl-reqd -k --url smtp://127.0.0.1:3025 --user '<address>:<pw>' --mail-from <address> --mail-rcpt <address> -T <file>`.
4. `docker rm -f velo-testmail` removes the server and its mail. The account stays in the dev database (`docs/REF_database.md`, Connection) until it is removed in Settings, Accounts.

## 9. Traps on this project

- **Updates are off by default**: `UPDATES_ENABLED = false` in `src/services/updateManager.ts` and an empty `plugins.updater.endpoints` in `tauri.conf.json`, so a fork build never checks for updates. `pubkey` is still upstream's key: turning updates on without a new key pair and this fork's own `latest.json` would let a build accept upstream's releases (`docs/REF_build_and_release.md`, Auto-update).
- **Upstream's CLAUDE.md was stale**: on 2026-12-09 it listed 11 IMAP commands (there are 17), 19 migrations (there are 23), 37 tables (36 names, counting `_migrations` and `messages_fts`), and no CalDAV, Microsoft or Yahoo OAuth. Trust the REF files and the code, not old counts.
- **`cargo test` may not build in a cloud container**: on 2026-12-09 `pkg-config` found no `webkit2gtk-4.1` there, which Tauri needs on Linux. Rust changes are proven on the Mac, or the container first installs the Linux libraries `.github/workflows/release.yml` lists (`docs/REF_build_and_release.md`, Workflows; not yet tried in a container).
- **A cloud container runs Node 22**: `node --version` printed `v22.23.5` on 2026-12-09. Vite 7 needs Node 20.19+ or 22.12+ (its `engines` field); upstream's release workflow uses Node 20; no `.nvmrc` pins a version.
- **The Tauri SQL preload must be an array**: `plugins.sql.preload` in `tauri.conf.json` is `["sqlite:velo.db"]`, never an object.
- **Single instance comes first**: `tauri_plugin_single_instance` must be the first plugin registered in `lib.rs`; the code says so.
- **Close hides the main window**: closing `main` hides it to the tray (`on_window_event` in `lib.rs`); Quit is in the tray menu.
- **IMAP message IDs are not RFC Message-IDs**: Velo's id is `imap-{accountId}-{folder}-{uid}` (`src/services/imap/imapSync.ts`).
- **A UI security label differs from the stored value**: the IMAP form shows "SSL/TLS", "STARTTLS", "None", and its option values are `ssl`, `starttls`, `none` (`src/components/accounts/AddImapAccount.tsx`).
- **An all-day date is local midnight**: `generateVEvent()` and `parseVEvent()` in `src/services/calendar/icalHelper.ts` both treat a `VALUE=DATE` value as local midnight, and the app hands all-day events to them that way. A test that feeds UTC midnight fails west of UTC; switching `formatDateOnly()` to UTC getters would put edited all-day CalDAV events a day early east of UTC (`docs/archive/DEBUG_allday_event_timezone.md`, 2026-12-10).
- **The test mail server keeps mail in memory only**: when `velo-testmail` stops (it stopped by itself between 2026-12-11 and 2026-12-12), `docker start` brings it back with every mailbox empty and UIDs from 1 again. The dev database still holds the old mail, and new mail can take an old mail's local id and stick to its conversation (`docs/BACKLOG.md`). Check `docker ps -a` before a test.
- **Restart the dev app after changing sync code**: on 2026-12-12 a change to `imapSync.ts` hot-reloaded, yet the next sync still ran the old code; it ran the new code only after `npm run tauri dev` was restarted (`docs/archive/DEBUG_imap_reply_threading.md`).
- **Windows WebView2 logs a `Chrome_WidgetWin_0` error on close**: upstream calls it harmless (unverified here).

## 10. Now and next

Open work is `docs/BACKLOG.md`. Finished work is `docs/archive/HISTORY.md`.
