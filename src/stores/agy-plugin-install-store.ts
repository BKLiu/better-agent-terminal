/**
 * T1019 / BUG-248: the result of the BAT agy plugin's one-click install (T1015), per tab, so it stays on screen
 * until it no longer applies — not only while the Inbox hooks hint (src/components/inbox/InboxHooksHint.tsx)
 * stays mounted. Before T1019 it lived in the component's state: the hint is not mounted while the Inbox shows
 *「讀取中」, a gate or a workspace without a Tower (switching workspaces and back is enough), and the Inbox in the
 * main area is unmounted when its tab is left — the result was then gone with no trace and「安裝」was back; and the
 * line rendered nothing once the hooks status no longer showed a hint.
 *
 * An entry is dropped when (and only when):
 * - `exit`: the tab's PTY ended (`pty:exit`; ✕ closes it the same way)
 * - `hooks-status`: main sent this tab's hooks status again after the install finished — it does so for a
 *   declared Tower after a ⏻ restart and the Terminal Server recovery (a new PTY), and at the plugin's first
 *   report (src/stores/hooks-status-store.ts header); then the line follows the new status
 * - `dismissed`: the user closed the line (✕), or pressed the button again (a new entry replaces it)
 * An event while the install still runs does not drop it: a PTY started before the plugin was in place still
 * needs a ⏻, so the result that follows is still right.
 *
 * 🔴 In memory only (never persisted, never sent anywhere). Logs: the first 8 characters of the tab id and codes,
 * never agy's output or the detail line. Nothing here runs an install or touches a PTY.
 */
import { useSyncExternalStore } from 'react'
import type { AgyPluginInstallResult } from '../types/agy-plugin-install'

export type AgyPluginInstallEntry =
  | { phase: 'running' }
  | { phase: 'done'; result: AgyPluginInstallResult }

export type AgyPluginInstallClearCause = 'exit' | 'hooks-status' | 'dismissed'

type Listener = () => void

const entries = new Map<string, AgyPluginInstallEntry>()
const listeners = new Set<Listener>()
let subscribed = false

function notify(): void {
  for (const listener of listeners) listener()
}

function log(message: string): void {
  try {
    window.electronAPI?.debug?.log?.(message)
  } catch {
    // logging must not change what is shown
  }
}

const shortId = (id: string) => id.slice(0, 8)

/** The press started an install for tab `id` (replaces any earlier result of that tab). */
export function startAgyPluginInstall(id: string): void {
  entries.set(id, { phase: 'running' })
  notify()
}

/** The install of tab `id` finished: keep `result` (shown until it no longer applies). */
export function finishAgyPluginInstall(id: string, result: AgyPluginInstallResult): void {
  entries.set(id, { phase: 'done', result })
  log(`[agy-plugin] install result kept terminal=${shortId(id)} result=${result.ok ? 'ok' : result.reason}`)
  notify()
}

/** Drops the result of tab `id` (see the header for when). A running install is kept unless the user dismissed it. */
export function clearAgyPluginInstall(id: string, cause: AgyPluginInstallClearCause): void {
  const entry = entries.get(id)
  if (!entry) return
  if (entry.phase === 'running' && cause !== 'dismissed') return
  entries.delete(id)
  log(`[agy-plugin] install result cleared terminal=${shortId(id)} cause=${cause}`)
  notify()
}

export function getAgyPluginInstall(id: string): AgyPluginInstallEntry | null {
  return entries.get(id) ?? null
}

/** Subscribes to main's events once (no-op without the preload API, e.g. some tests). */
export function ensureAgyPluginInstallSubscription(): void {
  if (subscribed) return
  const pty = typeof window !== 'undefined' ? window.electronAPI?.pty : undefined
  if (!pty?.onExit && !pty?.onHooksStatus) return
  subscribed = true
  pty.onExit?.((id: string) => { clearAgyPluginInstall(id, 'exit') })
  pty.onHooksStatus?.((info: { id?: unknown }) => {
    if (typeof info?.id === 'string' && info.id) clearAgyPluginInstall(info.id, 'hooks-status')
  })
}

function subscribe(listener: Listener): () => void {
  ensureAgyPluginInstallSubscription()
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useAgyPluginInstall(id: string | null | undefined): AgyPluginInstallEntry | null {
  return useSyncExternalStore(subscribe, () => (id ? getAgyPluginInstall(id) : null), () => null)
}

/** Tests only. */
export function resetAgyPluginInstallStore(): void {
  entries.clear()
  subscribed = false
  notify()
}
