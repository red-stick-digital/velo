# REF: Database

The local SQLite database: connection, migrations, tables, and the helpers every query uses. Read in the code on `main` at `ec47a7a` on 2026-12-09.

## Connection

- `tauri-plugin-sql` with the `sqlite` feature, preloaded as `sqlite:velo.db` (`plugins.sql.preload` in `src-tauri/tauri.conf.json`, an array).
- Where the file lives on disk: on macOS, `~/Library/Application Support/com.velomail.app/velo.db`, seen on disk with a dev build (`npm run tauri dev`) on 2026-12-09. Windows and Linux: unverified. Every branch run with `npm run tauri dev` shares this one file. An installed build with the same app id most likely uses it too (unverified).
- `src-tauri/src/db.rs` replaces the plugin's preloaded pool at startup with a pool of exactly one connection, in WAL mode, with a 30 s busy timeout and foreign keys on. With the plugin's default pool of several connections, a `BEGIN` and its `COMMIT` could land on different ones, and SQLite answered "database is locked" (upstream #240). On 2026-12-09, before this change, a dev run held the write lock from about 25 s after launch and every later write waited 5 s.
- `getDb()` in `src/services/db/connection.ts` caches one `Database` handle from `Database.get("sqlite:velo.db")`, the pool the Rust side opened. `Database.load()` would open a new default pool over it. Every query goes through it, from TypeScript in the webview.
- `withTransaction(fn)` in the same file queues transactions one behind another with a promise chain, then runs `BEGIN TRANSACTION`, `fn`, `COMMIT`, with `ROLLBACK` on error. Reads outside it are not queued.
- Other helpers there: `buildDynamicUpdate()`, `selectFirstBy()`, `existsBy()`, `boolToInt()` (SQLite stores booleans as 0 and 1).
- Parameters are `$1`, `$2`, and so on.

## Migrations

- One array, `MIGRATIONS`, in `src/services/db/migrations.ts`: versions 1 to 24 on 2026-12-09, each with a `version`, `description` and `sql`.
- `runMigrations()` runs first at startup (`src/App.tsx`). It creates `_migrations (version, description, applied_at)`, skips versions already recorded, and runs each new one inside `BEGIN` and `COMMIT`, recording it in `_migrations`.
- `splitStatements()` splits a migration on semicolons but keeps a `BEGIN ... END` block (a trigger body) whole. Its tests are `src/services/db/migrations.test.ts`.
- An `ALTER TABLE ... ADD COLUMN` that fails with "duplicate column" is logged and skipped, so a half-applied migration can run again.
- Two repairs run inside `runMigrations()`: migration 18 is re-run if it is recorded but the `tasks` table is missing; and after the loop, a one-time IMAP attachment resync guarded by a settings flag.
- There are no down migrations. A shipped migration is never edited; a change is a new version (`docs/STARTER.md`, section 2).

## Tables

36 names are created by the migrations: `_migrations`, `accounts`, `ai_cache`, `attachments`, `bundle_rules`, `bundled_threads`, `calendar_events`, `calendars`, `contacts`, `filter_rules`, `folder_sync_state`, `follow_up_reminders`, `image_allowlist`, `labels`, `link_scan_results`, `local_drafts`, `messages`, `messages_fts` (virtual), `notification_vips`, `pending_operations`, `phishing_allowlist`, `quick_steps`, `scheduled_emails`, `send_as_aliases`, `settings`, `signatures`, `smart_folders`, `smart_label_rules`, `task_tags`, `tasks`, `templates`, `thread_categories`, `thread_labels`, `threads`, `unsubscribe_actions`, `writing_style_profiles`. Columns: read the `CREATE TABLE` and `ALTER TABLE` statements in `migrations.ts`; this REF does not restate them.

Notes that change how code is written:

- **`accounts`** holds every account. `provider` is `gmail_api`, `imap` or `caldav` (`AccountProvider` in `src/services/email/types.ts`). IMAP and SMTP host, port and security, `auth_method`, `imap_username`, `oauth_provider`, `oauth_client_id`, `accept_invalid_certs` (migration 23), `smtp_password` (migration 24, used for SMTP when set) and the credential columns are here. Credential columns are encrypted (`docs/REF_security.md`).
- **`messages_fts`** is an FTS5 table with the `trigram` tokenizer over subject, sender name and address, body text and snippet (migration 2), kept in step by triggers.
- **`settings`** is a key and value store. Migration 1 seeds defaults such as `sync_period_days` = `365`. Secret values go through `setSecureSetting()` and `getSecureSetting()` in `src/services/db/settings.ts`.
- **`pending_operations`** is the offline queue (`docs/REF_email_providers.md`, Offline queue).
- **`folder_sync_state`** keeps each IMAP folder's UIDVALIDITY and last UID.

## Code layout

One file per table or group under `src/services/db/`, most with a test next to it. New query code goes there or in the service that owns the area. Three files outside services still call `getDb()` directly on 2026-12-09: `src/components/layout/EmailList.tsx`, `src/components/composer/Composer.tsx` and `src/stores/smartFolderStore.ts`.
