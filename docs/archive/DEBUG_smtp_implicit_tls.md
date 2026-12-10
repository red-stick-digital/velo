# DEBUG: SMTP implicit TLS with self-signed certificates
## Ask
SMTP TLS bug fix (approved, top tier, send path). In src-tauri/src/smtp/client.rs, the "tls" arm of build_transport() sets Tls::Required (STARTTLS) at line 47 when accept_invalid_certs is on. Implicit TLS needs Tls::Wrapper (lettre 0.11.19). The bug has been on main since upstream commit a5f7cec (#148).
- Fix only that arm, on a new branch from main, and add a test.
- Run the done gate: npx tsc --noEmit, npm run test, npm run build, and in src-tauri: cargo test and cargo clippy.
- Prove it in the app with SMTP on 3465 SSL/TLS against GreenMail.
- Open a draft PR.
- Update docs/BACKLOG.md (Bugs), docs/REF_email_providers.md, and STARTER.md section 8 step 2 in the same change.

Also (Marshall, 2026-12-09): record in docs/BACKLOG.md, in this same change, that PR 1's quoted IMAP password was proven in the app.
## Status
done
## Model
Top tier: "touches the send path" (AGENTS.md, Model tiers). Session runs on Opus 5.5.
## Scope
In: the `"tls"` arm of `build_transport()` in `src-tauri/src/smtp/client.rs`, a test in the same file, `docs/BACKLOG.md`, `docs/REF_email_providers.md`, `docs/STARTER.md` section 8 step 2.
Out: the `"starttls"` and plain arms, IMAP, the TypeScript send path, PR 1's branch.
## Plan
- [x] Symptom: SMTP with security SSL/TLS and "Accept self-signed certificates" never connects; lettre's `Tls::Required` starts plaintext and waits for STARTTLS.
- [x] Add a test that fails on the current code: a local TCP listener checks that the first byte the client sends on the `"tls"` arm is a TLS handshake record (0x16), with the option on and off.
- [x] Change `Tls::Required` to `Tls::Wrapper` in the `"tls"` arm only. The test passes.
- [x] Done gate (one pre-existing, unrelated failure; see Progress).
- [x] In the app on this branch: a new account (carol) with SMTP 127.0.0.1, port 3465, SSL/TLS, self-signed accepted; send a message; read it from the recipient's mailbox.
- [x] Docs, then a draft pull request (PR 6).
## Acceptance
- [x] `cargo test` in `src-tauri`: the new test fails before the fix and passes after
- [x] Done gate (`docs/STARTER.md`, section 5): green except one `npm run test` failure that predates this branch and fails on `main` too (Progress); merged with it by Marshall's word
- [x] Docs match the code: `docs/BACKLOG.md` Bugs and In review, `docs/REF_email_providers.md` IMAP and SMTP, `docs/STARTER.md` section 8 step 2
- [x] What only the desktop app can prove: a send over SMTP port 3465 SSL/TLS with "Accept self-signed certificates" ticked reaches the recipient
## Stop point
Draft pull request open on GitHub, assigned to Marshall. No merge.
## Reference notes
- AGENTS.md, Model tiers: the send path is always top tier.
- docs/STARTER.md, 5. Commands and the done gate: tsc, test, build, cargo test, cargo clippy.
- docs/STARTER.md, Test mail against a local server: GreenMail ports, SMTPS on 3465.
- docs/REF_email_providers.md, IMAP and SMTP: records the bug in `build_transport()`.
- docs/GUARDRAILS.md, 4. Sending email: stub sending in tests, `example.com` addresses.
- docs/GUARDRAILS.md, 7. Testing and release: never mark a bug fixed without reproducing the fix end to end.
## Progress
- File created. Docs read: AGENTS.md; docs/STARTER.md sections 2, 5, 8 (Test mail against a local server), 9; docs/BACKLOG.md; docs/REF_email_providers.md, IMAP and SMTP; docs/GUARDRAILS.md sections 1, 4, 7, 9.
- Branch `fix/smtp-implicit-tls` cut from `main` at 7751967.
- lettre 0.11.19 (`src-tauri/Cargo.lock`): `Tls::Required` is "Begin with a plaintext connection and require `STARTTLS`"; `Tls::Wrapper` is "a connection wrapped in TLS from the start"; `relay()` itself sets `Tls::Wrapper` (`async_transport.rs`). So the `"tls"` arm is right with the option off and wrong with it on.
- Added `first_byte_sent_on_tls_arm()` and two tests to `src-tauri/src/smtp/client.rs`: a local listener that never greets reads the client's first byte. Before the fix, `cargo test smtp::client::tests::test_tls_arm`: `test_tls_arm_uses_implicit_tls_by_default ... ok`, `test_tls_arm_uses_implicit_tls_with_invalid_certs_accepted ... FAILED` (`left: None, right: Some(22)`). Bug reproduced: with the option on, the client waits for a plaintext greeting.
- Fix: `Tls::Required` to `Tls::Wrapper` in the `"tls"` arm only.
- `cargo test`: `test result: ok. 8 passed; 0 failed` (lib), both new tests ok.
- `cargo clippy`: finished, 3 warnings, all in `src/imap/client.rs` (lines 1578, 1704, 1815), a file this branch does not touch. None in `smtp/client.rs`.
- `npx tsc --noEmit`: exit 0. `npm run build`: exit 0, `built in 3.06s`.
- `npm run test`: `Test Files 1 failed | 132 passed (133)`, `Tests 1 failed | 1559 passed (1560)`. The failure is `src/services/calendar/icalHelper.test.ts`, "generates an all-day event with VALUE=DATE format": expected `DTSTART;VALUE=DATE:20251225`, got `20251224`. This machine's zone is America/Chicago. With `TZ=UTC` the file passes (30 of 30). `formatDateOnly()` in `src/services/calendar/icalHelper.ts` uses local-time getters on a UTC midnight. This branch changes no file under `src/`. Pre-existing on `main`, not fixed here (rule 2).
- SUGGESTION: decide whether `formatDateOnly()` or the test is wrong for all-day events west of UTC, as its own fix.
- `npm run build` and `cargo test` rewrite the `velo` version in `src-tauri/Cargo.lock` (0.4.18 to 0.4.21); restored with `git checkout -- src-tauri/Cargo.lock` before commit (Marshall approved, 2026-12-09).
- No screen edits an existing account's SMTP settings (only `src/components/accounts/AddImapAccount.tsx` has them), so the in-app proof adds a new account (carol) with SMTP 3465 SSL/TLS; that form runs `smtp_test_connection` with the same `build_transport()`.
- In the app on this branch (Marshall, 2026-12-09): carol added; `accounts` row reads `127.0.0.1|3465|ssl|1` (host, SMTP port, security, accept_invalid_certs). Marshall sent a message from carol to bob in Velo. Bob's INBOX over IMAP: `5 | carol@example.com | bob@example.com | Test Email | Wed, 09 Dec 2026 23:00:47 GMT`, `Received: from 172.17.0.1 (HELO [127.0.0.1]); Wed Dec 09 23:00:53 UTC 2026`. Fix proven end to end.
- Seen in GreenMail's log during the same run, not acted on: `UidCommand| Error processing command: Expected end-of-line, found more character(s): F`. Unverified hypothesis: `fetch_messages()` in `src-tauri/src/imap/client.rs` sends `UID FLAGS INTERNALDATE BODY.PEEK[]` without parentheses, GreenMail rejects it, and that is why the raw-TCP fallback runs against GreenMail.
- SUGGESTION: check that hypothesis as its own debug; RFC 3501 wants several fetch items in parentheses.
- Docs: `docs/BACKLOG.md` (In review, PR 1 quoted password proven; Bugs, SMTP line), `docs/REF_email_providers.md` (IMAP and SMTP, `accept_invalid_certs` bullet), `docs/STARTER.md` (section 8, step 2).
- Draft PR 6 opened on red-stick-digital/velo, assigned to and review requested from marshall-naquin-rsd. Stop point reached.
- PR 1 merged into `main` (13dbde1, Marshall's word, 2026-12-09); PR 6 then showed CONFLICTING. Merged `main` into this branch; the only conflict was the test module of `src-tauri/src/smtp/client.rs`, resolved by keeping PR 1's Bcc tests and this branch's TLS tests. `cargo test`: `17 passed; 0 failed` (smtp: 12 passed). `cargo clippy`: the same 3 warnings in `src/imap/client.rs`. `npx tsc --noEmit` exit 0; `npm run build` exit 0; `npm run test`: `1 failed | 1563 passed (1564)`, the same `icalHelper.test.ts` failure as before.
- PR 6 merged by Marshall's word on 2026-12-09 (merge commit `5a19206`). Task file moved to `docs/archive/`.
