# Architecture

Velo follows a **three-layer architecture** with clear separation of concerns.

```
+--------------------------+
|     React 19 + Zustand   |   UI Layer
|  Components + 9 Stores   |   (TypeScript)
+--------------------------+
|     Service Layer         |   Business Logic
|  Email Provider / Gmail / |   (TypeScript)
|  IMAP / DB / AI / Sync /  |
|  Calendar / Bundles /     |
|  Filters / Notifications  |
+--------------------------+
|     Tauri v2 + Rust       |   Native Layer
|  System Tray / OAuth /    |   (Rust)
|  SQLite / Notifications / |
|  Deep Links / Autostart   |
+--------------------------+
```

## Tech Stack

| Layer | Technology |
| **Framework** | [Tauri v2](https://v2.tauri.app/) |
| **Frontend** | React 19, TypeScript, Zustand 5, TanStack Router |
| **Styling** | Tailwind CSS v4 |
| **Editor** | TipTap v3 |
| **Backend** | Rust |
| **Database** | SQLite (via tauri-plugin-sql) |
| **Search** | FTS5 with trigram tokenizer |
| **AI** | Anthropic Claude, OpenAI, Google Gemini, GitHub Models, and local Ollama-compatible servers |
| **Icons** | Lucide React |
| **Drag & Drop** | @dnd-kit |
| **Testing** | Vitest + Testing Library |

Detailed, code-checked facts for each area are in the `docs/REF_*.md` files; this page is the overview.

## Data Flow

1. **Sync**: background sync every 60s. Gmail accounts use the Gmail History API (delta sync, with a full sync when the history id has expired). IMAP accounts use UIDVALIDITY and last-UID tracking per folder.
2. **Storage**: messages, threads, labels, contacts, calendar events, tasks, and AI results are stored in local SQLite (34 app tables, plus `_migrations` and the `messages_fts` search index).
3. **State**: nine Zustand stores hold UI state, rebuilt from SQLite on startup.
4. **Rendering**: email HTML is sanitized with DOMPurify and rendered in a sandboxed iframe. Remote images are blocked by default.
5. **Background services**: interval checkers run while the app is open: sync (60s), snooze (60s), scheduled send (60s), follow-up reminders (60s), newsletter bundles (60s), offline queue (30s), attachment pre-cache (15min), and update check (4h).
6. **Security**: phishing link detection scores links with 10 heuristic rules. SPF, DKIM and DMARC results are parsed and shown as badges.

## Project Structure

```
velo/
├── src/
│   ├── main.tsx, App.tsx     # Entry; main window, thread pop-out, composer pop-out
│   ├── components/           # React components (13 groups, 99 non-test files)
│   │   ├── layout/  email/  composer/  search/  settings/  accounts/
│   │   ├── calendar/  attachments/  tasks/  help/  labels/  dnd/
│   │   └── ui/               # Shared UI, with illustrations/
│   ├── services/             # Business logic layer
│   │   ├── db/               # SQLite queries (33 non-test files), migrations, FTS5
│   │   ├── email/            # EmailProvider abstraction, providerFactory,
│   │   │                     # gmailProvider, imapSmtpProvider
│   │   ├── gmail/            # GmailClient, auth, tokenManager, sync, syncManager
│   │   ├── imap/             # IMAP sync, folder mapper, auto-discovery,
│   │   │                     # config builder, Tauri command wrappers
│   │   ├── oauth/            # Microsoft and Yahoo OAuth for IMAP/SMTP
│   │   ├── threading/        # JWZ threading for IMAP conversations
│   │   ├── ai/               # AI service, 5 providers, categorization, Ask Inbox,
│   │   │                     # writing style, auto-drafts, task extraction
│   │   ├── calendar/         # Google Calendar and CalDAV providers
│   │   ├── google/           # Google Calendar API
│   │   ├── phishing/         # Phishing scanner
│   │   ├── smartLabels/      # AI auto-labeling
│   │   ├── composer/  search/  filters/  categorization/  snooze/
│   │   ├── followup/  bundles/  notifications/  contacts/  attachments/
│   │   ├── unsubscribe/  quickSteps/  queue/  tasks/
│   │   ├── emailActions.ts   # Offline-aware email actions
│   │   ├── backgroundCheckers.ts, updateManager.ts, badgeManager.ts,
│   │   └── deepLinkHandler.ts, globalShortcut.ts
│   ├── stores/               # Zustand stores (9)
│   ├── router/               # TanStack Router, hash history
│   ├── hooks/                # useKeyboardShortcuts, useClickOutside,
│   │                         # useContextMenu, useRouteNavigation
│   ├── utils/                # crypto, sanitize, imageBlocker, emailBuilder,
│   │                         # phishingDetector, mailtoParser, and others
│   ├── constants/            # Keyboard shortcuts, color themes, help content
│   └── styles/               # Tailwind CSS v4 globals
├── src-tauri/
│   ├── src/                  # lib.rs, commands.rs, oauth.rs, imap/, smtp/
│   ├── capabilities/         # Tauri v2 permissions
│   └── icons/                # App icons
├── docs/                     # Documentation, including the REF_*.md files
├── AGENTS.md                 # Working rules for AI coding agents
├── CLAUDE.md                 # Imports AGENTS.md
└── README.md
```

## Rust Backend

The Rust layer (`src-tauri/src/`) handles system integration and the mail protocols:

- **System tray**: Show Velo, Check for Mail, Quit (Tauri tray on macOS and Windows, KSNI on Linux)
- **OAuth**: loopback server on `127.0.0.1` (port 17248 for Google, trying the next three if taken), plus token exchange and refresh
- **IMAP client** (`imap/`): `async-imap` + `mail-parser`, over TLS, STARTTLS or plain, with password or XOAUTH2
- **SMTP client** (`smtp/`): `lettre`, over TLS, STARTTLS or plain
- **Splash screen**, **single instance** (forwards deep-link arguments), **minimize to tray** on close
- **Custom titlebar**: overlay on macOS, no decorations on Windows and Linux
- **Windows AUMID** set for notification identity

**Tauri commands (25):** 3 OAuth (`start_oauth_server`, `oauth_exchange_token`, `oauth_refresh_token`), 3 app (`close_splashscreen`, `set_tray_tooltip`, `open_devtools`), 17 IMAP, and 2 SMTP (`smtp_send_email`, `smtp_test_connection`). The full list is in `src-tauri/src/lib.rs` and `docs/REF_architecture.md`.

**Plugins (14):** single-instance, autostart, deep-link, global-shortcut, sql, notification, opener, dialog, fs, http, updater, process, os, log

**Rust dependencies (IMAP/SMTP):** `async-imap`, `tokio-native-tls`, `mail-parser`, `lettre`

## Service Layer

All business logic lives in `src/services/` as plain async functions; `GmailClient` and the provider classes are the classes. Sync and send go through the `EmailProvider` abstraction: `providerFactory.ts` returns the Gmail API or IMAP/SMTP provider for each account.

| Service | Description |
|---------|-------------|
| `db/` | SQLite queries, migrations, FTS5 search |
| `email/` | EmailProvider abstraction, provider factory, Gmail and IMAP providers |
| `gmail/` | Gmail client, OAuth, token management, sync engine |
| `imap/` | IMAP sync, folder-to-label mapping, auto-discovery, Tauri command wrappers |
| `oauth/` | Microsoft and Yahoo OAuth for IMAP/SMTP accounts |
| `threading/` | JWZ threading for IMAP message grouping |
| `ai/` | AI service with 5 providers (Claude, OpenAI, Gemini, GitHub Models, Ollama), categorization, Ask Inbox, writing style, auto-drafts, task extraction |
| `calendar/` | Calendar providers: Google Calendar and CalDAV |
| `google/` | Google Calendar API |
| `composer/` | Draft auto-save (3s debounce) |
| `search/` | Gmail-style query parser, SQL builder |
| `filters/` | Filter engine (AND logic), applied to new Gmail messages during sync |
| `categorization/` | Rule-based categorization before AI fallback |
| `snooze/` | Snooze and scheduled send background checkers |
| `followup/` | Follow-up reminder checker |
| `bundles/` | Newsletter bundling with delivery schedules |
| `notifications/` | OS notifications with VIP filtering |
| `contacts/` | Gravatar integration |
| `attachments/` | Local attachment caching, pre-cache of recent attachments |
| `unsubscribe/` | One-click unsubscribe (RFC 8058) |
| `phishing/` | Phishing link scanner |
| `quickSteps/` | Custom action chains (17 action types) |
| `queue/` | Offline queue processor with exponential backoff |
| `tasks/` | Task recurrence manager |
| `smartLabels/` | AI auto-labeling with two-phase matching (criteria, then AI) |

**Root-level services:** `emailActions.ts` (offline-aware email actions), `backgroundCheckers.ts` (interval checker factory), `updateManager.ts` (app updates), `badgeManager.ts` (taskbar badge), `deepLinkHandler.ts` (`mailto:`), `globalShortcut.ts` (system-wide compose)

## UI Layer

Nine Zustand stores manage UI state:

| Store | Purpose |
|-------|---------|
| `uiStore` | Theme, sidebar, sidebar nav config, reading pane, density, font scale, selections, online status, pending ops count |
| `accountStore` | Account list, active account |
| `threadStore` | Thread list, selected thread, loading state |
| `composerStore` | Compose state, recipients, body, attachments |
| `labelStore` | Label list, label operations |
| `contextMenuStore` | Right-click context menu state |
| `shortcutStore` | Custom keyboard shortcut bindings |
| `smartFolderStore` | Saved searches with dynamic query tokens |
| `taskStore` | Task list, filters, grouping, thread tasks, incomplete count |

## Database

SQLite via the Tauri SQL plugin. 23 migrations; 34 app tables plus `_migrations` and the `messages_fts` index. The table list and notes are in `docs/REF_database.md`; columns are in `src/services/db/migrations.ts`.

## Startup Sequence

1. Run database migrations
2. Restore persisted settings (theme, sidebar, density, font scale, reading pane, and others)
3. Load custom keyboard shortcuts
4. Initialize email providers for all accounts, and fetch send-as aliases for Gmail accounts
5. Start background sync (60s interval)
6. Start background checkers (snooze, scheduled send, follow-up, bundles, queue processor, attachment pre-cache)
7. Initialize OS notifications
8. Register the global compose shortcut
9. Initialize the deep link handler (`mailto:`)
10. Update the taskbar badge count
11. Start the update checker
12. Close the splash screen and show the main window

Online and offline listeners and the backfill of uncategorized threads are set up in separate effects in `src/App.tsx`.

## Packaging & Distribution

Velo supports standard Linux distribution formats via automated and local build processes:

- **RPM & COPR**: Native RPM generation is integrated via Tauri's bundler (`tauri build -b rpm`), making it trivial to build and test RPMs locally or publish SRPMs to Fedora COPR.
- **Flatpak**: A Flatpak manifest (`com.velomail.app.yml`) defines the sandbox environment, leveraging the GNOME 46 runtime and Rust/Node.js SDK extensions. Local builds are streamlined via an npm script (`npm run flatpak`) which uses `flatpak-builder` while excluding host-specific artifacts to ensure reproducible sandboxed builds.
