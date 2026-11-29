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

/** The i18n key + values of the line shown after an install. */
export function agyPluginInstallMessage(result: AgyPluginInstallResult): { key: string; values: Record<string, string> } {
  if (result.ok) return { key: 'hooksStatus.agyInstall.done', values: {} }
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
