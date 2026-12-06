/**
 * T1064 (T1051〈三〉〈五〉 B, T1053): renderer side of the Tower auto new conversation
 * (electron/tower-new-conversation.ts). The host sends `terminal:new-conversation-status` on every phase
 * change; a window pulls `terminal:new-conversation-list` once when the store is first used (a window that
 * opens mid-swap). Both are proxied: a remote profile window's calls go to its bat-server and its events come
 * from there (an older bat-server has no handler: nothing is shown).
 *
 * 🔴 The countdown never compares a host time with this window's: an event's `remainingMs` is counted down
 * from when this window received it, with this window's monotonic clock (`performance.now()`, T1051〈三〉).
 * 🔴 In memory only; only ids, enums, numbers and flags (the event has no text).
 * 🔴 Alerts (failed / stalled / clear-timeout → a system notification) fire once per transition of a live
 * event — never for the pulled list — and only the window holding the tab shows one
 * (`deliverTowerNewConversationAlert`, `ownsTerminalForCloseRequest`, like T0535 / T0566).
 */
import { useSyncExternalStore } from 'react'
import { TOWER_NEW_CONV_DECLARE_STALL_MS } from '../types/tower-new-conversation'
import type {
  TowerNewConversationFailReason,
  TowerNewConversationPhase,
  TowerNewConversationStatusEvent,
} from '../types/tower-new-conversation'
import type { TerminalInstance } from '../types'
import { ownsTerminalForCloseRequest } from './workspace-store'

/** One tab's swap as this window knows it. */
export interface TowerNewConversationEntry {
  status: TowerNewConversationStatusEvent & { phase: TowerNewConversationPhase }
  /** This window's monotonic time when `status` arrived (the countdown's base). */
  receivedAt: number
}

/**
 * What a system notification tells the user: `stalled` = `waiting-declare` without the new Tower's
 * `--set-role tower`; `failed` = the swap failed (`held` = Worker notifications still held); `clear-timeout`
 * = no new session after `/clear` (the hold is released).
 */
export interface TowerNewConversationAlert {
  terminalId: string
  kind: 'stalled' | 'failed' | 'clear-timeout'
  held: boolean
  failReason?: TowerNewConversationFailReason
}

type Listener = () => void
type AlertListener = (alert: TowerNewConversationAlert) => void

const entries = new Map<string, TowerNewConversationEntry>()
const listeners = new Set<Listener>()
const alertListeners = new Set<AlertListener>()
/** Tabs a live event arrived for since wiring: the pulled list (maybe older) does not overwrite them. */
const liveSeen = new Set<string>()
let wired = false
let unwire: (() => void) | null = null
let version = 0
let clock: () => number = () => performance.now()

const PHASES: ReadonlySet<string> = new Set<TowerNewConversationPhase>([
  'waiting-turn', 'waiting-idle', 'countdown', 'clearing', 'waiting-draft', 'starting', 'waiting-declare', 'clear-timeout', 'failed',
])

/** Phases before the countdown: shown only on the thumbnail (🔄), not as a banner. */
export const TOWER_NEW_CONV_QUIET_PHASES: ReadonlySet<TowerNewConversationPhase> = new Set(['waiting-turn', 'waiting-idle'])

function notify(): void {
  version++
  for (const listener of listeners) listener()
}

/** Tests: a fake monotonic clock. */
export function setTowerNewConversationClock(fn: (() => number) | null): void {
  clock = fn ?? (() => performance.now())
}

/** Tests. */
export function resetTowerNewConversationStore(): void {
  entries.clear()
  liveSeen.clear()
  alertListeners.clear()
  unwire?.()
  unwire = null
  wired = false
  notify()
}

/** The alert a status change is worth (pure). Only a change into the state counts (once per transition). */
export function towerNewConversationAlertOf(
  prev: TowerNewConversationStatusEvent | null,
  next: TowerNewConversationStatusEvent,
): TowerNewConversationAlert | null {
  if (next.phase === null) return null
  const held = next.notifyHeld === true
  if (next.stalled === true && prev?.stalled !== true) {
    return next.phase === 'failed'
      ? { terminalId: next.terminalId, kind: 'failed', held, ...(next.failReason ? { failReason: next.failReason } : {}) }
      : { terminalId: next.terminalId, kind: 'stalled', held }
  }
  if (next.phase === 'failed' && prev?.phase !== 'failed') {
    return { terminalId: next.terminalId, kind: 'failed', held, ...(next.failReason ? { failReason: next.failReason } : {}) }
  }
  if (next.phase === 'clear-timeout' && prev?.phase !== 'clear-timeout') {
    return { terminalId: next.terminalId, kind: 'clear-timeout', held }
  }
  return null
}

function isStatusEvent(info: unknown): info is TowerNewConversationStatusEvent {
  if (!info || typeof info !== 'object') return false
  const e = info as Partial<TowerNewConversationStatusEvent>
  return typeof e.terminalId === 'string' && e.terminalId !== '' && (e.phase === null || (typeof e.phase === 'string' && PHASES.has(e.phase)))
}

/**
 * Applies the host's event (`initial` = one entry of the pulled list: no alert, and a tab a live event
 * already arrived for is left alone). Returns the alert it raised (also sent to the alert listeners).
 */
export function applyTowerNewConversationStatus(info: TowerNewConversationStatusEvent, opts: { initial?: boolean } = {}): TowerNewConversationAlert | null {
  if (!isStatusEvent(info)) return null
  const id = info.terminalId
  if (opts.initial) {
    if (liveSeen.has(id) || info.phase === null) return null
  } else {
    liveSeen.add(id)
  }
  const prev = entries.get(id)?.status ?? null
  if (info.phase === null) {
    if (!entries.delete(id)) return null
    notify()
    return null
  }
  entries.set(id, { status: { ...info, phase: info.phase }, receivedAt: clock() })
  notify()
  if (opts.initial) return null
  const alert = towerNewConversationAlertOf(prev, info)
  if (alert) {
    for (const listener of [...alertListeners]) {
      try { listener(alert) } catch { /* a listener's failure does not stop the others */ }
    }
  }
  return alert
}

export function getTowerNewConversation(id: string): TowerNewConversationEntry | null {
  return entries.get(id) ?? null
}

/** ms left of a countdown at `now` (this window's monotonic clock); null when not counting down. */
export function towerNewConversationRemainingMs(entry: TowerNewConversationEntry | null, now: number = clock()): number | null {
  if (!entry || entry.status.phase !== 'countdown' || typeof entry.status.remainingMs !== 'number') return null
  return Math.max(0, entry.status.remainingMs - Math.max(0, now - entry.receivedAt))
}

/** Whole seconds shown for `remainingMs` (rounded up: 0.2 s left still shows 1). */
export function towerNewConversationSeconds(remainingMs: number): number {
  return Math.max(0, Math.ceil(remainingMs / 1000))
}

/** Whether the swap needs the user (thumbnail 🔄! / warning banner). */
export function towerNewConversationNeedsUser(entry: TowerNewConversationEntry | null): boolean {
  if (!entry) return false
  return entry.status.stalled === true || entry.status.phase === 'failed' || entry.status.phase === 'clear-timeout'
}

/** Current monotonic time of the store's clock (components tick with it). */
export function towerNewConversationNow(): number {
  return clock()
}

function wire(): void {
  if (wired) return
  const pty = typeof window !== 'undefined' ? window.electronAPI?.pty : undefined
  if (!pty?.onNewConversationStatus) return
  wired = true
  const off = pty.onNewConversationStatus(info => { applyTowerNewConversationStatus(info) })
  unwire = typeof off === 'function' ? off : null
  pty.newConversationList?.()
    .then(list => { for (const entry of Array.isArray(list) ? list : []) applyTowerNewConversationStatus(entry, { initial: true }) })
    .catch(() => { /* an older host: no swaps */ })
}

function subscribe(listener: Listener): () => void {
  wire()
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useTowerNewConversation(id: string): TowerNewConversationEntry | null {
  return useSyncExternalStore(subscribe, () => getTowerNewConversation(id), () => null)
}

/** Re-renders on any tab's change. */
export function useTowerNewConversationVersion(): number {
  return useSyncExternalStore(subscribe, () => version, () => 0)
}

/** Alerts of live events (App.tsx shows the system notification in the window holding the tab). */
export function subscribeTowerNewConversationAlerts(listener: AlertListener): () => void {
  wire()
  alertListeners.add(listener)
  return () => { alertListeners.delete(listener) }
}

/** The countdown's cancel button, or dismissing a `clear-timeout` / a `failed` whose hold is gone. */
export async function cancelTowerNewConversation(id: string): Promise<boolean> {
  const pty = window.electronAPI?.pty
  if (!pty?.newConversationCancel) return false
  try {
    const ok = await pty.newConversationCancel(id)
    window.electronAPI.debug?.log(`[tower-new-conv] cancel requested terminal=${id} changed=${ok === true}`)
    return ok === true
  } catch (e) {
    window.electronAPI.debug?.log(`[tower-new-conv] cancel failed terminal=${id}: ${e instanceof Error ? e.message : String(e)}`)
    return false
  }
}

type Translate = (key: string, options?: Record<string, unknown>) => string

/** Locale key of a fail reason (`towerNewConversation.failReason*`). */
export function towerNewConversationFailReasonKey(reason: TowerNewConversationFailReason | undefined): string {
  if (reason === 'clear-failed') return 'towerNewConversation.failReasonClear'
  if (reason === 'start-failed') return 'towerNewConversation.failReasonStart'
  if (reason === 'no-window') return 'towerNewConversation.failReasonNoWindow'
  return 'towerNewConversation.failReasonUnknown'
}

/** The system notification's title and body (`title` = the tab's title). */
export function towerNewConversationAlertText(t: Translate, alert: TowerNewConversationAlert, title: string): { title: string; body: string } {
  if (alert.kind === 'stalled') {
    return { title: t('towerNewConversation.alertStalledTitle'), body: t('towerNewConversation.alertStalledBody', { title, minutes: TOWER_NEW_CONV_DECLARE_STALL_MS / 60_000 }) }
  }
  if (alert.kind === 'clear-timeout') {
    return { title: t('towerNewConversation.alertClearTimeoutTitle'), body: t('towerNewConversation.alertClearTimeoutBody', { title }) }
  }
  const reason = t(towerNewConversationFailReasonKey(alert.failReason))
  return {
    title: t('towerNewConversation.alertFailedTitle'),
    body: t(alert.held ? 'towerNewConversation.alertFailedHeldBody' : 'towerNewConversation.alertFailedBody', { title, reason }),
  }
}

/**
 * Shows `alert` as a system notification — only in the window holding the tab (a detached window and its
 * main window never both). Returns whether it was shown.
 */
export function deliverTowerNewConversationAlert(
  alert: TowerNewConversationAlert,
  ctx: {
    terminals: readonly Pick<TerminalInstance, 'id' | 'workspaceId' | 'title'>[]
    detachedWorkspaceId: string | null
    detachedIds: ReadonlySet<string>
    t: Translate
    show: (title: string, body: string) => void
    log?: (message: string) => void
  },
): boolean {
  const terminal = ctx.terminals.find(tm => tm.id === alert.terminalId)
  if (!terminal || !ownsTerminalForCloseRequest(terminal, ctx.detachedWorkspaceId, ctx.detachedIds)) return false
  const text = towerNewConversationAlertText(ctx.t, alert, terminal.title || alert.terminalId.slice(0, 8))
  ctx.log?.(`[tower-new-conv] alert shown terminal=${alert.terminalId} kind=${alert.kind} held=${alert.held}${alert.failReason ? ` reason=${alert.failReason}` : ''}`)
  try {
    ctx.show(text.title, text.body)
  } catch (e) {
    ctx.log?.(`[tower-new-conv] alert notification failed terminal=${alert.terminalId}: ${e instanceof Error ? e.message : String(e)}`)
    return false
  }
  return true
}
