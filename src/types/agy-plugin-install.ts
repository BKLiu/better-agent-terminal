/**
 * T1015 (U-112: B, D609): the one-click install of the BAT agy plugin (`plugins/bat-agy/`, shipped with the
 * desktop installer) — the IPC channel and its answer, shared by main (electron/agy-plugin-install.ts),
 * preload and the renderer (src/components/inbox/InboxHooksHint.tsx). No electron / DOM import.
 *
 * 🔴 Local main process only (`ipcMain.handle`): not a helper channel (never in `HELPER_CHANNEL_ROLES`),
 * not proxied (never in `PROXIED_CHANNELS`). Runs only when the user presses the button.
 */

export const AGY_PLUGIN_INSTALL_CHANNEL = 'agy-plugin:install'

/**
 * Why an install did not happen / failed:
 * - `busy`: another install is running (one at a time)
 * - `forbidden`: a helper connection asked (never allowed)
 * - `remote-window`: the asking window is bound to a remote profile (its agy runs on that host)
 * - `plugin-missing`: the bundled `plugins/bat-agy` is not there (a broken install)
 * - `agy-not-found`: no `agy` (Windows `agy.exe`) on PATH
 * - `timeout`: `agy plugin install` ran longer than 60 s
 * - `exit`: it exited with a non-zero code (`exitCode`)
 * - `spawn-failed`: it could not be started
 */
export type AgyPluginInstallFailure =
  | 'busy'
  | 'forbidden'
  | 'remote-window'
  | 'plugin-missing'
  | 'agy-not-found'
  | 'timeout'
  | 'exit'
  | 'spawn-failed'

export const AGY_PLUGIN_INSTALL_FAILURES: readonly AgyPluginInstallFailure[] = [
  'busy', 'forbidden', 'remote-window', 'plugin-missing', 'agy-not-found', 'timeout', 'exit', 'spawn-failed',
]

/**
 * `detail` (failure only): one line of agy's own message (its last non-empty stderr / stdout line, control
 * characters removed, secrets masked, ≤ 200 characters) — shown to the user, 🔴 never logged.
 */
export type AgyPluginInstallResult =
  | { ok: true; pluginVersion: string | null }
  | { ok: false; reason: AgyPluginInstallFailure; exitCode?: number | null; detail?: string; pluginVersion?: string | null }
