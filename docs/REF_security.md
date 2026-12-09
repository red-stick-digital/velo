# REF: Security and credentials

Where credentials are kept, how they are protected, and what guards the user against hostile mail. Read in the code on `main` at `ec47a7a` on 2026-12-09. This REF records facts; a change to any of it is top-tier work (`AGENTS.md`, Model tiers). Upstream's reporting policy is `SECURITY.md`.

## Credentials at rest

- `src/utils/crypto.ts`: AES-GCM with a 256-bit key and a 12-byte IV from `crypto.getRandomValues`, through the Web Crypto API. A stored value is `iv:ciphertext` in base64. `isEncrypted()` tells an encrypted value from plaintext, so values saved before encryption still load.
- The key is generated on first launch and written as base64 to the file `velo.key` in the app data folder (`BaseDirectory.AppData`, through `tauri-plugin-fs`). It is not in the macOS Keychain or any OS store. On macOS it is the same folder as `velo.db`, `~/Library/Application Support/com.velomail.app/` (seen on disk 2026-12-09; `docs/REF_database.md`, Connection). Windows and Linux: unverified.
- Encrypted in `accounts` (`src/services/db/accounts.ts`): `access_token`, `refresh_token`, `imap_password`, `oauth_client_secret`. When decryption fails, the raw value is used and a warning is logged.
- Encrypted in `settings` through `setSecureSetting()` (`src/services/db/settings.ts`): `google_client_secret`, `claude_api_key`, `openai_api_key`, `gemini_api_key`, `copilot_api_key`. `google_client_id` is stored plain.
- Draft PR 1 adds `smtp_password`, encrypted the same way.

## OAuth

- Google (Gmail): `src/services/gmail/auth.ts`. Microsoft and Yahoo (IMAP and SMTP): `src/services/oauth/`. All use PKCE (S256); Google also sends a random 32-byte `state`.
- The redirect is a loopback server in Rust (`start_oauth_server`, `src-tauri/src/oauth.rs`) bound to `127.0.0.1`, trying the requested port and the next three. Google's flow asks for port 17248.
- Code exchange and refresh run in Rust (`oauth_exchange_token`, `oauth_refresh_token`, with `reqwest`), sending the client secret only when one is set.

## Network limits

- Content security policy: the `csp` string in `src-tauri/tauri.conf.json`. On 2026-12-09 `connect-src` allowed Google APIs and OAuth, Anthropic, OpenAI, Gemini, Gravatar, Microsoft login and Graph, Yahoo login, GitHub Models (`models.github.ai`), and Ollama and LM Studio on `localhost` and `127.0.0.1` ports 11434 and 1234. `img-src` allows `self`, `data:`, Gravatar and `googleusercontent.com`. `script-src` is `self` only.
- `tauri-plugin-http` is allowed to fetch any `http://` or `https://` URL (`src-tauri/capabilities/default.json`). Requests made through it are not limited by the CSP. On 2026-12-09 it is imported by `src/services/ai/providers/ollamaProvider.ts` and `src/services/unsubscribe/unsubscribeManager.ts`.
- IMAP and SMTP connect from Rust, outside the webview and the CSP.
- `fs` access is scoped to `$APPDATA` and below.
- `accept_invalid_certs` on an account turns off certificate and hostname checks for its IMAP and SMTP connections.

## Rendering mail

- `sanitizeHtml()` in `src/utils/sanitize.ts` runs DOMPurify, forbids `script`, `style`, `iframe`, `object`, `embed` and `form`, rejects unknown protocols, and allows a fixed attribute list.
- `src/components/email/EmailRenderer.tsx` renders the result in an iframe with `sandbox="allow-same-origin"` only, so scripts cannot run in it.
- Remote images are stripped by moving `src` to `data-blocked-src` (`src/utils/imageBlocker.ts`) until the user allows them; per-sender allows are kept in `image_allowlist`.

## Phishing and authentication

- `src/utils/phishingDetector.ts` scores links with 10 named heuristics: IP Address URL, Homograph/Punycode Domain, Suspicious TLD, Display vs URL Mismatch, Excessive Subdomains, URL Shortener, Suspicious Path Keywords, Dangerous URI Scheme, URL Obfuscation, Brand Impersonation. Sensitivity is `low`, `default` or `high`. Results are cached in `link_scan_results`; trusted senders go in `phishing_allowlist`. `src/services/phishing/phishingScanner.ts` runs it.
- SPF, DKIM and DMARC verdicts come from the `Authentication-Results` header (`src/services/gmail/authParser.ts`) and show as a badge and warning banner.

## Build-time

- macOS entitlements (`src-tauri/Entitlements.plist`): `allow-jit`, `allow-unsigned-executable-memory`, `allow-dyld-environment-variables`.
- Update signing: `docs/REF_build_and_release.md`.
