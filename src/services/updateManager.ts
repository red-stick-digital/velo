import { createBackgroundChecker } from "./backgroundCheckers";
import type { BackgroundChecker } from "./backgroundCheckers";

interface UpdateInfo {
  version: string;
  body: string | null;
}

type UpdateCallback = (update: UpdateInfo) => void;

/**
 * Auto-update is turned off in this fork.
 *
 * Upstream's build checks upstream's release feed and trusts upstream's
 * signing key, so a build of this fork would offer to replace itself with
 * upstream's release. Until this fork publishes its own releases, nothing
 * here checks for, downloads, or installs an update, and
 * `plugins.updater.endpoints` in `src-tauri/tauri.conf.json` is empty.
 *
 * To turn it back on: generate a signing key pair for this fork, put its
 * public key in `plugins.updater.pubkey` and this fork's `latest.json` URL in
 * `plugins.updater.endpoints`, then set this to `true`.
 */
export const UPDATES_ENABLED = false;

let updatesEnabled = UPDATES_ENABLED;

let checker: BackgroundChecker | null = null;
let availableUpdate: { info: UpdateInfo; raw: unknown } | null = null;
let callback: UpdateCallback | null = null;

async function performCheck(): Promise<void> {
  if (!updatesEnabled) return;
  const { check } = await import("@tauri-apps/plugin-updater");
  const update = await check();
  if (update) {
    availableUpdate = {
      info: { version: update.version, body: update.body ?? null },
      raw: update,
    };
    callback?.(availableUpdate.info);
  }
}

const FOUR_HOURS = 4 * 60 * 60 * 1000;

export function startUpdateChecker(): void {
  if (!updatesEnabled || checker) return;
  checker = createBackgroundChecker("update-checker", performCheck, FOUR_HOURS);
  checker.start();
}

export function stopUpdateChecker(): void {
  checker?.stop();
  checker = null;
}

export async function checkForUpdateNow(): Promise<UpdateInfo | null> {
  await performCheck();
  return availableUpdate?.info ?? null;
}

export async function installUpdate(): Promise<void> {
  if (!updatesEnabled) throw new Error("Updates are turned off in this build");
  if (!availableUpdate) throw new Error("No update available");
  const update = availableUpdate.raw as {
    downloadAndInstall: () => Promise<void>;
  };
  await update.downloadAndInstall();
  const { relaunch } = await import("@tauri-apps/plugin-process");
  await relaunch();
}

export function getAvailableUpdate(): UpdateInfo | null {
  return availableUpdate?.info ?? null;
}

export function setUpdateCallback(cb: UpdateCallback | null): void {
  callback = cb;
}

/** Reset module state for testing */
export function _resetForTesting(): void {
  checker?.stop();
  checker = null;
  availableUpdate = null;
  callback = null;
  updatesEnabled = UPDATES_ENABLED;
}

/** Turn the updater on or off in tests, so both paths stay covered */
export function _setUpdatesEnabledForTesting(enabled: boolean): void {
  updatesEnabled = enabled;
}
