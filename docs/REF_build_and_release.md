# REF: Build and release

How Velo is versioned, built, signed, and shipped, and what that means for this fork. Read in `.github/workflows/`, `release-please-config.json` and `src-tauri/tauri.conf.json` on `main` at `ec47a7a` on 2026-12-09. Nothing here has been run on this fork.

## Versioning

- release-please (`.github/workflows/release-please.yml`) runs on every push to `main`. It reads Conventional Commit messages, opens or updates a release pull request, and creates a tag and GitHub release when that pull request merges.
- `release-please-config.json`: release type `node`, `bump-minor-pre-major` and `bump-patch-for-minor-pre-major` on, and the version also written to `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` (the `x-release-please-version` comment), `com.velomail.app.metainfo.xml` and `velo.spec`. The current version is in `.release-please-manifest.json` (`0.4.21`).
- The changelog is `CHANGELOG.md`, written by release-please.

## Workflows

| Workflow | Runs on | Does |
|---|---|---|
| `release-please.yml` | push to `main` | release-please; when a release is created, calls the three below |
| `release.yml` | called, `workflow_dispatch`, or a release created | `npm ci` and `npm run test` on Node 20, then Tauri builds on `ubuntu-22.04` and `windows-latest`, and a universal macOS build (`--target universal-apple-darwin`), signed and notarized only when the `APPLE_CERTIFICATE` secret is set, otherwise unsigned |
| `packaging.yml` | called | a Flatpak bundle from `com.velomail.app.yml`, uploaded to the release |
| `update-homebrew.yml` | called or `workflow_dispatch` | writes `Casks/velo.rb` into `avihaymenahem/homebrew-velo` with the `HOMEBREW_TAP_TOKEN` secret |

There is no workflow on pull requests: no CI check runs the tests, type check, or Rust build before a merge. On 2026-12-09 GitHub's API listed 0 workflows and 0 runs for this repo, so the workflows are most likely not enabled; the Actions settings themselves cannot be read from a cloud session. Marshall chose to leave Actions off and change nothing in the workflows (2026-12-09, as recorded in the project's notes).

Secrets the workflows read: `GITHUB_TOKEN`, `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID`, `HOMEBREW_TAP_TOKEN`. Which are set on this fork is unverified.

Linux build libraries, as `release.yml` installs them: `libwebkit2gtk-4.1-dev`, `librsvg2-dev`, `patchelf`, `libssl-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`.

## Auto-update

- `tauri-plugin-updater`, configured in `plugins.updater` of `src-tauri/tauri.conf.json`: one endpoint, `https://github.com/avihaymenahem/velo/releases/latest/download/latest.json`, and upstream's minisign public key in `pubkey`.
- `src/services/updateManager.ts` checks at startup and every four hours, and installing an update downloads it, installs it, and relaunches the app (`relaunch` from `tauri-plugin-process`).
- So a build of this fork, unchanged, would look for upstream's releases and accept upstream's signed builds. Before a fork build goes to anyone, the endpoint and public key must point at this fork with a key pair Marshall holds (`docs/BACKLOG.md`).

**Pending in draft PR 4**: updates off by default. `UPDATES_ENABLED = false` in `updateManager.ts` (no background or manual check; `installUpdate` throws), `plugins.updater.endpoints` set to `[]` with upstream's public key left unused, and Settings, About, Updates says updates are turned off in this build. The plugin stays registered in `lib.rs`. To turn updates back on: a new key pair, this fork's public key and `latest.json` URL in `tauri.conf.json`, then `UPDATES_ENABLED = true`. This section is rewritten when PR 4 merges.

## What a fork release would do today

If Actions is enabled, the first `feat:` or `fix:` commit merged into `main` makes release-please open a release pull request on this fork. Merging that pull request would tag the fork, build, and then try to push a cask to upstream's Homebrew tap, which fails without that token. While Actions stays off (above), none of this runs. Turning Actions on is a decision for Marshall, and these workflows need changing first.

## Local builds

`npm run tauri build` builds for the machine it runs on (`docs/STARTER.md`, section 5). Bundle targets are `all`; icons and the macOS minimum version (`10.13`) are in `tauri.conf.json`.
