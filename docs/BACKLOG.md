# Backlog

Open work, most important first. One line each; details go in a task file when the work starts. Upstream issue numbers are in `avihaymenahem/velo` and are as the project's notes or the named pull request give them; they were not re-read for this file.

## In review

- UI actions on IMAP mail (archive, trash, read, star, spam, move, delete) never reached the server, and delete forever could remove other mail. Fix: `docs/DEBUG_imap_archive_no_folder.md`, branch `debug/imap-archive-no-folder`.

## Bugs

- The all-day event test in `src/services/calendar/icalHelper.test.ts` fails west of UTC (`docs/STARTER.md`, section 9). Not yet decided whether the code or the test is wrong.
- An IMAP reply stored after its original starts its own conversation: on 2026-12-09 `buildThreads()` gave a root and a reply with matching In-Reply-To and References two different thread ids (`docs/UPGRADE_mail_funnel.md`, item 9 test). `updateThreads()` exists and is unused.
- A move on IMAP can remove other mail: when `UID MOVE` fails, `move_messages()` in `src-tauri/src/imap/client.rs` copies, marks `\Deleted`, then runs a plain `EXPUNGE`, which removes every mail in the folder already marked `\Deleted`, including by another mail app. Read in the code, not run. `delete_messages()` had the same flaw, fixed in `docs/DEBUG_imap_archive_no_folder.md`.
- Move to folder on IMAP fails: `MoveToFolderDialog.tsx` sends the label id (`folder-Projects`) instead of the folder path (`Projects`), and the local database is not updated for a move (2026-12-11, same task file).
- The app sometimes stays on the splash screen at startup and never syncs; a restart clears it. Seen twice with `npm run tauri dev` on 2026-12-10 and 2026-12-11. Cause not known.
- Archiving on an IMAP account whose server has no Archive folder: the move fails with `NO [TRYCREATE]`, and Velo keeps the mail archived locally while the server keeps it in INBOX (proven 2026-12-10, `docs/DEBUG_imap_archive_no_folder.md`). Waits for the combined archive design below.
- The local test server (GreenMail) seems to reject the `UID FETCH` that `async-imap` sends, so the raw-TCP fallback ran on every fetch in testing on 2026-12-09. Unverified; the cause may be the unparenthesized fetch items, and it may be a GreenMail quirk rather than a Velo bug.

## Before any fork build goes to anyone

- The auto-updater is off since PR #4, until the fork has its own releases. To turn it back on: a new signing key pair held by Marshall, its public key and this fork's `latest.json` in `src-tauri/tauri.conf.json`, then `UPDATES_ENABLED = true` in `src/services/updateManager.ts` (`docs/REF_build_and_release.md`, Auto-update). NEEDS DECISION on when.
- Release workflows: Actions stays off and the workflows are unchanged (Marshall, 2026-12-09). Before Actions is turned on, release-please, the build, Flatpak, and the Homebrew job that writes to upstream's tap need changing (`docs/REF_build_and_release.md`, What a fork release would do today).
- A pull request check that runs the type check, the tests and the build, since none runs today. NEEDS DECISION.

## Candidate tracks

Order not yet set by Marshall.

- Mail funnel, phases 2 to 5 (app-side tags, rules rewrite, one inbox across accounts, one-way sync after intake): `docs/UPGRADE_mail_funnel.md`. Phase 1 is on `main` (PR #3). Notifications from IMAP sync were not checked in the app (the dev build cannot be allowed notifications).
- Combined or separate archives, part of the mail funnel's one inbox across accounts: a setting in Velo to keep each account's archive separate or combine them. Marshall wants combined: one inbox, one trash, one archive, one set of folders and tags (2026-12-10). The design must say what happens on a server with no Archive folder.
- iOS app: start from `docs/REF_mobile_readiness.md`, Open facts.
- AI upgrades: current model lists, and OpenRouter or a custom base URL (upstream #265, #209).
- Outlook and Microsoft 365 work accounts (upstream #257). Today's Microsoft OAuth uses the `consumers` tenant only (`docs/REF_email_providers.md`).

## Docs

- Upstream's docs were corrected against the code on 2026-12-09 (Marshall, 2026-12-09). `docs/keyboard-shortcuts.md`, `README.md` beyond its Node line, and `SECURITY.md` were not checked line by line.

## Suggestions from the doc review (2026-12-09)

- The encryption key file `velo.key` sits in app data in plain base64, not in the macOS Keychain (`docs/REF_security.md`).
- `tauri-plugin-http` may fetch any URL, outside the content security policy (`docs/REF_security.md`).
- Three UI files call `getDb()` directly (`docs/REF_database.md`, Code layout).
