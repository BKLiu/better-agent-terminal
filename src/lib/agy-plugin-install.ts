/**
 * T1015 (U-112: B, D609): renderer side of the BAT agy plugin's one-click install — when the Inbox hooks hint
 * shows「安裝」/「更新」, and the line shown after a press. main runs `agy plugin install`
 * (electron/agy-plugin-install.ts, local `ipcMain.handle` `agy-plugin:install`).
 *
 * 🔴 The button appears only for: a local window (not bound to a remote profile: that tab's agy runs on the
 * remote host, not supported) × an `antigravity-cli` tab × `hooks: none (agy-plugin-missing)` (install) or
 * `ok (plugin, …, plugin-outdated)` of the agy plugin (update). claude's hint has no button (unchanged).
 * Pressing it is the only trigger: nothing here runs on its own.
 */
import type { AgyPluginInstallResult } from '../types/agy-plugin-install'
import type { HooksStatus } from './hooks-status'
import { towerLaunchPrompt } from './tower-launch-prompt'

export type AgyPluginInstallAction = 'install' | 'update'

/** Which button (if any) the hint of `status` on a tab with `agentPreset` shows in a window. */
export function agyPluginInstallAction(
  status: HooksStatus | null,
  agentPreset: string | null | undefined,
  localWindow: boolean,
): AgyPluginInstallAction | null {
  if (!localWindow || agentPreset !== 'antigravity-cli' || !status) return null
  if (status.state === 'none' && status.reason === 'agy-plugin-missing') return 'install'
  if (status.state === 'ok' && status.agent === 'antigravity' && status.reason === 'plugin-outdated') return 'update'
  return null
}

/**
 * T1019 / BUG-248: what a successful install's line tells the user to do next —
 * - `tab`: not a declared Tower → ⏻ this tab or open a new agy tab (T1015's text)
 * - `tower-auto`: a declared Tower whose ⏻ starts a new agy session with `-i /control-tower` (a tab opened by
 *   「以塔台開啟 Antigravity」, `launchRole: 'tower'`, custom args that pick no conversation: `towerLaunchPrompt`)
 * - `tower-manual`: any other declared Tower → after ⏻, run `/control-tower` again yourself
 */
export type AgyPluginInstallDoneVariant = 'tab' | 'tower-auto' | 'tower-manual'

export function agyPluginInstallDoneVariant(input: {
  /** The tab is a declared Tower (`--set-role tower`). */
  tower: boolean
  /** The tab's `TerminalInstance.launchRole`. */
  launchRole: 'tower' | undefined | null
  /** The tab's effective `antigravity-cli` custom args (what ⏻ launches with). */
  customArgs: string | undefined | null
}): AgyPluginInstallDoneVariant {
  if (!input.tower) return 'tab'
  // the shell family only changes the quoting of the prompt, not whether ⏻ adds it
  const decision = towerLaunchPrompt({ launchRole: input.launchRole, resume: false, customArgs: input.customArgs, shellFamily: 'posix', agent: 'antigravity' })
  return decision.reason === 'tower' ? 'tower-auto' : 'tower-manual'
}

const DONE_KEYS: Record<AgyPluginInstallDoneVariant, string> = {
  tab: 'hooksStatus.agyInstall.done',
  'tower-auto': 'hooksStatus.agyInstall.doneTowerAuto',
  'tower-manual': 'hooksStatus.agyInstall.doneTowerManual',
}

/** T1036: the same three, once the running agy already loaded the plugin's hooks (BAT MCP still needs ⏻). */
const DONE_HOOKS_LIVE_KEYS: Record<AgyPluginInstallDoneVariant, string> = {
  tab: 'hooksStatus.agyInstall.doneHooksLive',
  'tower-auto': 'hooksStatus.agyInstall.doneTowerAutoHooksLive',
  'tower-manual': 'hooksStatus.agyInstall.doneTowerManualHooksLive',
}

/**
 * T1036 (BUG-248): whether the tab's hooks status shows the installed agy plugin's hooks running — `ok` from the
 * agy plugin, not `plugin-outdated` (after an update the old hooks still run until agy loads the new ones). agy
 * loads a newly installed plugin's hooks into the running session (T1035 R-3), BAT MCP only at the next start.
 * Only picks the text of the line; it never decides whether the line is shown.
 */
export function agyPluginHooksLive(status: HooksStatus | null): boolean {
  return !!status && status.state === 'ok' && status.agent === 'antigravity' && status.reason !== 'plugin-outdated'
}

/**
 * The i18n key + values of the line shown after an install (T1019: a success's text by `variant`, default `tab`;
 * T1036: `hooksLive` = `agyPluginHooksLive` of the tab's status → the text says hooks run, BAT MCP needs ⏻).
 */
export function agyPluginInstallMessage(
  result: AgyPluginInstallResult,
  variant: AgyPluginInstallDoneVariant = 'tab',
  hooksLive = false,
): { key: string; values: Record<string, string> } {
  if (result.ok) return { key: (hooksLive ? DONE_HOOKS_LIVE_KEYS : DONE_KEYS)[variant], values: {} }
  const reason = `hooksStatus.agyInstall.reason.${result.reason}`
  if (result.reason === 'exit') {
    return { key: 'hooksStatus.agyInstall.failedExit', values: { code: String(result.exitCode ?? '?'), detail: result.detail ?? '' } }
  }
  return { key: 'hooksStatus.agyInstall.failed', values: { reasonKey: reason, detail: result.detail ?? '' } }
}

type ProfileLookup = {
  getWindowProfile(): Promise<string | null>
  listLocal(): Promise<{ profiles: ReadonlyArray<{ id: string; type?: string }> }>
}

let localWindowCache: boolean | null = null

/**
 * Whether this window is a local one: not bound to a remote profile (a detached window reports its parent's
 * binding, T0446). A profile id not in the local list → false. Any failure → false, not cached. The binding
 * does not change while the window is open, so a found answer is cached.
 */
export async function isLocalBatWindow(api?: ProfileLookup): Promise<boolean> {
  if (localWindowCache !== null) return localWindowCache
  try {
    const electronApi = typeof window !== 'undefined' ? (window.electronAPI as Partial<Window['electronAPI']> | undefined) : undefined
    const lookup: ProfileLookup | undefined = api ?? (electronApi?.app?.getWindowProfile && electronApi.profile?.listLocal
      ? { getWindowProfile: () => window.electronAPI.app.getWindowProfile(), listLocal: () => window.electronAPI.profile.listLocal() }
      : undefined)
    if (!lookup) return false
    const profileId = await lookup.getWindowProfile()
    if (!profileId) return (localWindowCache = true)
    const { profiles } = await lookup.listLocal()
    const profile = profiles.find(p => p.id === profileId)
    return (localWindowCache = !!profile && profile.type !== 'remote')
  } catch {
    return false
  }
}

/** Test-only: forget the cached answer. */
export function resetLocalBatWindowCache(): void {
  localWindowCache = null
}
