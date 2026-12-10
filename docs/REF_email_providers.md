# REF: Email providers, sync, and sending

How Velo talks to mail servers. Read in the code on `main` at `ec47a7a` on 2026-12-09.

## The provider interface

- `EmailProvider` in `src/services/email/types.ts`: folders (list, create, delete, rename), initial and delta sync, fetch a message or its raw source, archive, trash, permanent delete, flags, labels, move, send, drafts, `testConnection()`, `getProfile()`.
- `getEmailProvider(accountId)` in `src/services/email/providerFactory.ts` returns an `ImapSmtpProvider` when `account.provider` is `imap`, and otherwise a `GmailApiProvider`. Providers are cached per account; `removeProvider()`, `invalidateProviderConfig()` and `clearAllProviders()` reset the cache.
- `caldav` is a third `AccountProvider` value, for calendar-only accounts (`src/services/calendar/providerFactory.ts`); it never reaches the email factory's IMAP branch.
- New mail from either provider goes through one funnel, `runIntake()` in `src/services/intake/intake.ts`, called once per cycle by Gmail `deltaSync()` and by `imapDeltaSync()`. It takes only incoming messages (unread and in INBOX, `isIncoming()`) and runs, in order: mute (archive the thread), filters (`applyFiltersToMessages()` in `src/services/filters/filterEngine.ts`, which acts through `emailActions.ts`), category with auto-archive and held delivery, smart labels, notify, then AI categorization. Notify skips a thread that a filter archived, trashed or marked read, or that was auto-archived or held. Gmail `initialSync()` only categorizes, through `categorizeThread()`. On `main` since PR #3.

## Gmail (`src/services/gmail/`, `src/services/email/gmailProvider.ts`)

- OAuth with PKCE and a random `state`, through a loopback server on `127.0.0.1`, port 17248 (`OAUTH_CALLBACK_PORT` in `auth.ts`); the Rust server tries that port and the next three (`oauth.rs`). The user supplies the Google client ID (`google_client_id` setting) and an optional client secret (`google_client_secret`, encrypted).
- Scopes (`SCOPES` in `auth.ts`): `gmail.readonly`, `gmail.modify`, `gmail.send`, `gmail.labels`, `userinfo.email`, `userinfo.profile`.
- `GmailClient` (`client.ts`) refreshes the token when it has under 5 minutes left and retries once on 401; `tokenManager.ts` keeps one client per account.
- `initialSync()` (`sync.ts`) fetches threads from the last `sync_period_days` days (default 365). `deltaSync()` reads the Gmail History API from the stored history id; when Gmail reports the id expired, it throws `HISTORY_EXPIRED` and `syncManager.ts` runs a full initial sync instead.
- Send: `buildRawEmail()` (`src/utils/emailBuilder.ts`) builds the MIME message, base64url-encoded, and `sendMessage()` posts it to `/messages/send`.
- Send-as aliases come from the Gmail settings API at startup (`sendAs.ts`); `FromSelector` shows them in the composer.
- SPF, DKIM and DMARC results are parsed from `Authentication-Results` (`authParser.ts`) and stored in `messages.auth_results`.

## IMAP and SMTP (`src/services/imap/`, `src/services/email/imapSmtpProvider.ts`, `src-tauri/src/imap/`, `src-tauri/src/smtp/`)

- Every server call is a Rust Tauri command (`docs/REF_architecture.md`, Tauri commands), wrapped in TypeScript by `src/services/imap/tauriCommands.ts`. Rust uses `async-imap` with `tokio-native-tls`, `mail-parser`, and `lettre` for SMTP.
- `imapConfigBuilder.ts` turns an account row into IMAP and SMTP configs. `auth_method` is `password` or `oauth2`; OAuth accounts get a fresh token from `src/services/oauth/oauthTokenManager.ts`. The login name is `imap_username` when set, otherwise the email address. SMTP uses `smtp_password` when set, otherwise `imap_password` (`buildSmtpConfig()`).
- `accept_invalid_certs` (migration 23) turns off certificate and hostname checks in both clients, for local mail bridges. In `build_transport()` (`src-tauri/src/smtp/client.rs`) each SMTP branch keeps its own `lettre` mode with the relaxed TLS settings: SSL/TLS (`"tls"`) uses `Tls::Wrapper`, a TLS handshake from the first byte; STARTTLS uses `Tls::Required`, a plaintext start and then STARTTLS. Until 2026-12-09 the SSL/TLS branch used `Tls::Required` too, so SMTP over SSL/TLS with this option on never connected; the tests `test_tls_arm_uses_implicit_tls_*` in that file now guard it.
- When `async-imap` returns no messages for a folder that has some, `imap_fetch_messages` retries over a raw TCP connection (`raw_fetch_messages()` in `src-tauri/src/imap/client.rs`) that sends its own `LOGIN` and `SELECT`; `imap_quote()` escapes backslashes and double quotes in the login, password and folder name there. Against the local test server this fallback runs on every first sync (seen 2026-12-09).
- `autoDiscovery.ts` holds server settings for 10 provider groups, matched by domain: Outlook and Hotmail, Yahoo, iCloud, AOL, Zoho, FastMail, Proton (host `127.0.0.1`, for Proton Mail Bridge), GMX, Mail.ru, and Mailo. For any other domain `guessServerSettings()` proposes `imap.{domain}` on 993 with SSL and `smtp.{domain}` on 587 with STARTTLS.
- OAuth for IMAP and SMTP (`src/services/oauth/providers.ts`): Microsoft, on the `consumers` tenant (personal Microsoft accounts) with the IMAP and SMTP scopes, and Yahoo. Both use PKCE.
- `folderMapper.ts` maps folders to Gmail-style labels by special-use flags and well-known names. IMAP has no labels; `addLabel` on an IMAP account logs a warning and the caller should move instead.
- Velo's id for an IMAP message is `imap-{accountId}-{folder}-{uid}` (`imapSync.ts`), not the RFC Message-ID.
- `imapInitialSync()` fetches in batches of 50 messages and threads in batches of 100 (`BATCH_SIZE`, `THREAD_BATCH_SIZE` in `imapSync.ts`), writing inside `withTransaction`. `imapDeltaSync()` uses each folder's UIDVALIDITY and last UID from `folder_sync_state`; a changed UIDVALIDITY means that folder's cached UIDs are invalid. New UIDs come from `UID SEARCH UID {last_uid+1}:*`, built once by `uids_after_query()` in `src-tauri/src/imap/client.rs` for both `delta_check_folders()` and `fetch_new_uids()`. Before 2026-12-09 the search had no `UID` key, so it was a sequence-number range: GreenMail answered `BAD`, and Velo never saw new mail after the first sync.
- Threads are built with the JWZ algorithm in `src/services/threading/threadBuilder.ts` from Message-ID, References and In-Reply-To, with subject merging.
- Send: the same `buildRawEmail()` output goes to `smtp_send_email`; then the message is saved to the local database and appended to the server's Sent folder (found by the `\Sent` special-use flag, else `Sent`). The raw message carries a `Bcc:` header when there are Bcc recipients (`emailBuilder.ts`); `send_raw_email()` in `src-tauri/src/smtp/client.rs` takes the envelope from the headers first, then removes every `Bcc:` header, folded lines included (`strip_bcc_header()`), before sending.

## Offline queue

- `src/services/emailActions.ts` is the one way the UI changes mail: `archiveThread`, `trashThread`, `permanentDeleteThread`, `markThreadRead`, `starThread`, `spamThread`, `moveThread`, `addThreadLabel`, `removeThreadLabel`, `sendEmail`, `createDraft`, `updateDraft`, `deleteDraft`. Each updates the store and local database first, then calls the provider. When the app is offline (`uiStore.isOnline`), or the call fails with an error `classifyError()` marks retryable (`src/utils/networkErrors.ts`), the operation is queued in `pending_operations`.
- `src/services/queue/queueProcessor.ts` runs every 30 s and on reconnect. Retries back off by 60, 300, 900, then 3600 seconds (`BACKOFF_SCHEDULE` in `src/services/db/pendingOperations.ts`) up to the row's `max_retries`, then the operation is marked failed.
- IMAP delta sync reads pending operations for a message before overwriting it (`getPendingOpsForResource` in `imapSync.ts`).
