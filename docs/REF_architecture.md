# REF: Architecture

How Velo is put together: the three layers, the windows, the Tauri commands, startup, routing, stores, and events. Read in the code on `main` at `ec47a7a` on 2026-12-09. Data, mail, security, AI, release and mobile each have their own REF (`AGENTS.md`, Read before you start).

## Layers

1. **Rust backend** (`src-tauri/src/`): plugins, system tray, window handling, the OAuth loopback server and token calls, and the IMAP and SMTP clients, all exposed to the frontend as Tauri commands.
2. **Service layer** (`src/services/`): all business logic, as plain async functions in one folder per area. `GmailClient` (`src/services/gmail/client.ts`) and the `EmailProvider` classes are the classes.
3. **UI layer** (`src/components/`, `src/stores/`): React 19 components and nine Zustand stores. Components call services; services update stores.

The frontend reaches the database through `tauri-plugin-sql` from TypeScript, not through Rust commands (`docs/REF_database.md`).

## Tauri plugins

Registered in `run()` in `src-tauri/src/lib.rs`, in this order: `single-instance` (first, as its comment requires; forwards launch arguments as the `single-instance-args` event), `autostart` (launches with `--hidden`), `deep-link`, `global-shortcut`, `sql`, `notification`, `opener`, `dialog`, `fs`, `http`, `updater`, `process`, `os`. `log` is added in `setup()`, at Debug in debug builds and Info in release. Each plugin's permissions are in `src-tauri/capabilities/default.json`.

## Tauri commands

The full list is the `tauri::generate_handler!` call in `src-tauri/src/lib.rs`. On 2026-12-09 it held 25:

| Group | Commands | Where |
|---|---|---|
| OAuth | `start_oauth_server`, `oauth_exchange_token`, `oauth_refresh_token` | `oauth.rs` |
| App | `set_tray_tooltip`, `close_splashscreen`, `open_devtools` | `lib.rs` |
| IMAP (17) | `imap_test_connection`, `imap_list_folders`, `imap_fetch_messages`, `imap_fetch_new_uids`, `imap_search_all_uids`, `imap_fetch_message_body`, `imap_fetch_raw_message`, `imap_set_flags`, `imap_move_messages`, `imap_delete_messages`, `imap_get_folder_status`, `imap_fetch_attachment`, `imap_append_message`, `imap_search_folder`, `imap_sync_folder`, `imap_raw_fetch_diagnostic`, `imap_delta_check` | `commands.rs`, `imap/client.rs` |
| SMTP (2) | `smtp_send_email`, `smtp_test_connection` | `commands.rs`, `smtp/client.rs` |

`src-tauri/src/db.rs` sets up the SQLite pool in Rust: `setup()` in `lib.rs` calls `db::install_single_connection_pool()` first, before the log plugin and before the frontend opens the database (`docs/REF_database.md`, Connection).

## Windows

| Window | Label | Made by | Size |
|---|---|---|---|
| Main | `main` | `tauri.conf.json` | 1200 x 800, minimum 800 x 600, starts hidden (`visible: false`) |
| Splash | `splashscreen` | `tauri.conf.json`, `splashscreen.html` | 400 x 300, no decorations, centered, always on top, not in the taskbar |
| Thread pop-out | `thread-{threadId}` | `src/components/email/ThreadView.tsx` (also `ContextMenuPortal.tsx`) | 800 x 700 |
| Composer pop-out | `compose-{timestamp}` | `src/components/composer/Composer.tsx` | 700 x 650 |

`src/main.tsx` reads the URL: `?thread=...&account=...` renders `ThreadWindow`, `?compose=...` renders `ComposerWindow`, anything else renders the router. `default.json` grants permissions to `main`, `splashscreen`, `thread-*` and `compose-*`.

On macOS the main window uses `titleBarStyle: "Overlay"`; on Windows and Linux `setup()` removes decorations for the custom title bar. Closing `main` hides it instead of quitting. The tray menu (Show Velo, Check for Mail, Quit) is built with Tauri's tray on macOS and Windows and with `tray-item` (KSNI) on Linux, where `set_tray_tooltip` does nothing. On Windows, `run()` sets the AppUserModelID `com.velomail.app` for notifications.

## Startup

The effect in `src/App.tsx`, in order: `runMigrations()`; restore the saved display settings from the `settings` table; `loadKeyMap()` for custom shortcuts; `getAllAccounts()`, then `initializeClients()` and `fetchSendAsAliases()` for each Gmail account; `startBackgroundSync()`; the background checkers (snooze, scheduled send, follow-up, bundles, the offline queue, attachment pre-cache); `initNotifications()`; `initGlobalShortcut()`; `initDeepLinkHandler()` (`mailto:`); `updateBadgeCount()`; then `startUpdateChecker()`. The splash closes through `close_splashscreen`, unless the app was started with `--hidden`, where `setup()` closes it.

## Background work

| Job | Interval | Where |
|---|---|---|
| Mail sync, every account | 60 s | `src/services/gmail/syncManager.ts` (`SYNC_INTERVAL_MS`) |
| Snooze, scheduled send, follow-up, bundles | 60 s (the default of `createBackgroundChecker`) | `src/services/snooze/`, `followup/`, `bundles/` |
| Offline queue | 30 s | `src/services/queue/queueProcessor.ts` |
| Attachment pre-cache | 15 min | `src/services/attachments/preCacheManager.ts` |
| Update check | 4 h | `src/services/updateManager.ts` |

All of them run in the webview, so they stop when the app quits.

## Routing

TanStack Router with hash history (`src/router/index.ts`), routes in `src/router/routeTree.tsx`: `/`, `mail/$label`, `label/$labelId`, `smart-folder/$folderId` (each with a child `thread/$threadId`), `settings`, `settings/$tab`, `attachments`, `tasks`, `calendar`, `help`, `help/$topic`. Settings, Help, Calendar, Tasks and the attachment library are lazy-loaded.

## Stores

Nine Zustand stores in `src/stores/`: `accountStore`, `composerStore`, `contextMenuStore`, `labelStore`, `shortcutStore`, `smartFolderStore`, `taskStore`, `threadStore`, `uiStore`. Tests set state with `useStore.setState()` and read it with `.getState()`.

## Events

Window events dispatched in the webview: `velo-sync-done`, `velo-calendar-sync-done`, `velo-toggle-command-palette`, `velo-toggle-shortcuts-help`, `velo-toggle-ask-inbox`, `velo-move-to-folder`, `velo-inline-reply`, `velo-extract-task`, `velo-view-raw-message`. Tauri events from Rust: `tray-check-mail` and `single-instance-args`.

## Keyboard shortcuts

Defined in `src/constants/shortcuts.ts`, handled by `src/hooks/useKeyboardShortcuts.ts`, customizable through `shortcutStore` (saved in `settings`). The user-facing table is `docs/keyboard-shortcuts.md`.

## Components

13 folders in `src/components/`: `accounts`, `attachments`, `calendar`, `composer`, `dnd`, `email`, `help`, `labels`, `layout`, `search`, `settings`, `tasks`, `ui` (with `ui/illustrations/`). The composer uses TipTap 3. Drag and drop of threads onto sidebar labels uses `@dnd-kit` (`dnd/`).

## Feature notes

Facts about single features that change how code around them is written.

- **Vite**: dev server on port 1420 with `strictPort`; HMR on 1421 when `TAURI_DEV_HOST` is set; two pages in the build, `index.html` and `splashscreen.html` (`vite.config.ts`).
- **Snooze** swaps the `INBOX` label for `SNOOZED`, and puts `INBOX` back when the time comes (`src/services/snooze/snoozeManager.ts`).
- **Draft auto-save** waits 3 s after the last change (`DEBOUNCE_MS` in `src/services/composer/draftAutoSave.ts`).
- **Mute** sets `threads.is_muted` (`src/services/db/threads.ts`).
- **Smart folders** are saved searches that may hold the tokens `__TODAY__`, `__LAST_7_DAYS__` and `__LAST_30_DAYS__`; search operators are parsed in `src/services/search/`.
- **Quick steps** chain 17 action types (`QuickStepActionType` in `src/services/quickSteps/types.ts`), run by `executor.ts`.
- **Help page**: 14 categories in `HELP_CATEGORIES` (`src/constants/helpContent.ts`), shown at `help/$topic`.
