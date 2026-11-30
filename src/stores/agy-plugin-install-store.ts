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
 * - `new-pty`: the tab runs another process — a ⏻ restart or a new PTY of the same id (`onPtySpawned`,
 *   src/lib/pty-replay.ts: the points that call `requestPtySizeSync`; a ⏻ sends no `pty:exit`)
 * - `recovery`: the Terminal Server recovery rebuilt every PTY (`terminal-server:status` `recovering`)
 * - `dismissed`: the user closed the line (✕), or pressed the button again (a new entry replaces it)
 * An event while the install still runs does not drop it: a PTY started before the plugin was in place still
 * needs a ⏻, so the result that follows is still right.
 * T1036 (BUG-248): 🔴 a hooks status change of the same PTY never drops it. agy (1.5.20, T1035 R-3) loads a
 * freshly installed plugin's hooks into the running session, so the status turns `ok` before any ⏻ — while
 * BAT MCP still needs one. Until T1036 `terminal:hooks-status` dropped the line then (`cause=hooks-status`);
 * now the line stays and says that the hooks run but MCP needs the ⏻ (src/lib/agy-plugin-install.ts).
 *
 * 🔴 In memory only (never persisted, never sent anywhere). Logs: the first 8 characters of the tab id and codes,
 * never agy's output or the detail line. Nothing here runs an install or touches a PTY.
 */
import { useSyncExternalStore } from 'react'
import type { AgyPluginInstallResult } from '../types/agy-plugin-install'
import { onPtySpawned } from '../lib/pty-replay'

export type AgyPluginInstallEntry =
  | { phase: 'running' }
  | { phase: 'done'; result: AgyPluginInstallResult }

export type AgyPluginInstallClearCause = 'exit' | 'new-pty' | 'recovery' | 'dismissed'

type Listener = () => void

const entries = new Map<string, AgyPluginInstallEntry>()
const listeners = new Set<Listener>()
let subscribed = false
let unsubscribers: Array<() => void> = []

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

/** Drops every finished result (the Terminal Server recovery replaced all PTYs). */
function clearAllAgyPluginInstalls(cause: AgyPluginInstallClearCause): void {
  for (const id of [...entries.keys()]) clearAgyPluginInstall(id, cause)
}

/**
 * Subscribes once: `pty:exit`, the renderer's new-PTY point (`onPtySpawned`) and the Terminal Server status.
 * 🔴 Not `terminal:hooks-status` (T1036). Without the preload API (some tests) only `onPtySpawned`.
 */
export function ensureAgyPluginInstallSubscription(): void {
  if (subscribed) return
  subscribed = true
  unsubscribers.push(onPtySpawned(id => { clearAgyPluginInstall(id, 'new-pty') }))
  const api = typeof window !== 'undefined' ? window.electronAPI : undefined
  const offExit = api?.pty?.onExit?.((id: string) => { clearAgyPluginInstall(id, 'exit') })
  if (typeof offExit === 'function') unsubscribers.push(offExit)
  const offStatus = api?.terminalServer?.onStatusChange?.((status: string) => {
    if (status === 'recovering') clearAllAgyPluginInstalls('recovery')
  })
  if (typeof offStatus === 'function') unsubscribers.push(offStatus)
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
  for (const off of unsubscribers) off()
  unsubscribers = []
  subscribed = false
  notify()
}
