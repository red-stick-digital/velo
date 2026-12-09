# REF: Mobile readiness (iOS)

What in today's code helps or blocks an iOS build. Read in the code on `main` at `ec47a7a` on 2026-12-09. No iOS work has started; how the iOS app will be built is `NEEDS DECISION` (`docs/BACKLOG.md`). Each line says whether it was read in the code or is unverified.

## Already in place (read in the code)

- `run()` in `src-tauri/src/lib.rs` carries `#[cfg_attr(mobile, tauri::mobile_entry_point)]`.
- The library crate `app_lib` builds as `staticlib`, `cdylib` and `rlib` (`src-tauri/Cargo.toml`). `src-tauri/src/main.rs` only calls `app_lib::run()`.
- `plugins.deep-link` in `tauri.conf.json` already has a `mobile` key (an empty list) beside `desktop`.
- Mail access is behind the `EmailProvider` interface and Rust commands, not tied to a window (`docs/REF_email_providers.md`).

## Missing (read in the code)

- No iOS project: there is no `src-tauri/gen/apple/` folder, and `tauri.conf.json` has no iOS section. `bundle.targets` is `all`.
- Every plugin in `Cargo.toml` is a plain dependency, and every `.plugin(...)` call in `lib.rs` runs on every target. Only the tray code and Windows and Linux branches use `cfg`, and the tray is gated with `cfg(not(target_os = "linux"))`, which is true on iOS.
- `tauri` is built with the `tray-icon` feature.
- Pop-out windows (`thread-*`, `compose-*`) are made with `WebviewWindow` (`docs/REF_architecture.md`, Windows).
- Background work (sync every 60 s, the queue, update checks) runs on `setInterval` timers in the webview (`docs/REF_architecture.md`, Background work).
- Google OAuth redirects to a loopback server on `127.0.0.1:17248` run by Rust (`docs/REF_security.md`, OAuth).
- The updater points at upstream's desktop releases; draft PR 4 turns it off (`docs/REF_build_and_release.md`, Auto-update).

## Open facts (unverified)

- Which of the 14 plugins run on iOS. Tauri's own setup steps for `global-shortcut` wrap the plugin in `#[cfg(desktop)]` (v2.tauri.app/plugin/global-shortcut, read 2026-12-09). The support table on v2.tauri.app/plugin did not show its platform marks when read, so `single-instance`, `autostart`, `updater` and the rest are unverified. Check each plugin's page before gating.
- Whether a loopback OAuth redirect works on iOS, or the app needs a custom URL scheme or `ASWebAuthenticationSession`.
- Whether iOS lets the app keep an IMAP connection or a 60 s timer alive in the background.
- Whether `async-imap` with `tokio-native-tls` and `lettre` build and connect on iOS.
- Whether `tauri-plugin-sql` and the `velo.key` file in app data behave the same in the iOS sandbox, and whether keys belong in the iOS Keychain instead.
- What the desktop UI needs to work on a phone screen (touch targets, one pane at a time, no hover menus).

Each of these is answered in the task that needs it, and the answer replaces its line here.
