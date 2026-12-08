/**
 * T1053 (T1051〈五〉〈六〉, D704): Tower auto new conversation — the shared pure types, constants and
 * settings helpers of `bat-terminal.mjs --new-conversation [--now] [--countdown <seconds>]`.
 * Used by the host controller (electron/tower-new-conversation.ts), `terminal:whoami`
 * (electron/terminal-query-handlers.ts) and, later, the renderer (the countdown banner of the B work order).
 *
 * 🔴 The helper's exit codes / last stdout line and `bat_whoami`'s `towerAutoNewConversation` are a contract
 * with CT (T1051〈六〉): do not rename a code, a reason or a key, nor change a range.
 * 🔴 No `electron` or DOM import.
 */

// ── Settings (Settings → Advanced; `AppSettings` in src/types/index.ts) ──

/**
 * `contextThresholdPct` (D699): the used percentage of the **effective auto-compact window** (100%), the
 * same base as the status line's `used_percentage` (not the model's `context_window_size`). BAT only
 * stores it and hands it to the Tower (`bat_whoami`); it never compares or triggers anything.
 */
export const TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_DEFAULT = 25
export const TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MIN = 5
export const TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MAX = 95

/** Minutes the user must not have typed in the Tower tab before the countdown (skipped by `--now`). */
export const TOWER_NEW_CONV_IDLE_MINUTES_DEFAULT = 30
export const TOWER_NEW_CONV_IDLE_MINUTES_MIN = 1
export const TOWER_NEW_CONV_IDLE_MINUTES_MAX = 240

/** Seconds of the visible, cancelable countdown before `/clear` (`--countdown` overrides it once). */
export const TOWER_NEW_CONV_COUNTDOWN_SECONDS_DEFAULT = 60
export const TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN = 5
export const TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX = 600

// ── Timing (the controller; monotonic clock unless noted) ──

/** Before `/clear`: the tab wrote no output this long (PtyManager `getLastOutputAt`, wall clock). */
export const TOWER_NEW_CONV_OUTPUT_QUIET_MS = 5_000
/**
 * BUG-265 / T1072 (U-155：A): the countdown ended while only the output check failed (e.g. switching back to
 * the tab: its resize makes claude redraw the screen) → `waiting-quiet` waits this long at most for
 * `TOWER_NEW_CONV_OUTPUT_QUIET_MS` of quiet, then the whole guard runs again; still not quiet → cancelled
 * (`output-active`). 30 s: a redraw ends within a second or two (+5 s of quiet), while a tab that keeps
 * writing for 30 s is doing real work and should not be cleared under it.
 */
export const TOWER_NEW_CONV_QUIET_WAIT_MAX_MS = 30_000
/**
 * The window shows why a swap was cancelled at the `/clear` guard (`TOWER_NEW_CONV_GUARD_CANCEL_REASONS`)
 * this long in the tab's banner (the user may type `/clear` by hand). Renderer only (its own timer).
 */
export const TOWER_NEW_CONV_CANCEL_NOTICE_MS = 30_000
/** After `/clear`: claude's `SessionStart` must report a new session id within this long (else `clear-timeout`). */
export const TOWER_NEW_CONV_CLEAR_TIMEOUT_MS = 30_000
/** After the new session id: settle this long before typing the launch command. */
export const TOWER_NEW_CONV_POST_CLEAR_DELAY_MS = 500
/** `waiting-draft`: the user's input box must be empty and untouched this long before the launch command. */
export const TOWER_NEW_CONV_DRAFT_QUIET_MS = 1_000
/** After the launch command's Enter: claude's `user-prompt-submit` must come within this long (else `failed`). */
export const TOWER_NEW_CONV_START_CONFIRM_TIMEOUT_MS = 30_000
/** `waiting-declare` this long without the new Tower's `--set-role tower` → stalled (「立即送出」may end the hold). */
export const TOWER_NEW_CONV_DECLARE_STALL_MS = 120_000
/** A finished swap blocks the next request of the same tab this long (`NOT_ELIGIBLE cooldown`; `--now` skips it). */
export const TOWER_NEW_CONV_COOLDOWN_MS = 30 * 60_000

// ── Channels ──

/** Helper only (`HELPER_CHANNEL_ROLES`: tower): `bat-terminal.mjs --new-conversation`. */
export const TOWER_NEW_CONV_REQUEST_CHANNEL = 'terminal:new-conversation'
/** Windows (proxied; never a helper channel): the swaps in progress on the host. */
export const TOWER_NEW_CONV_LIST_CHANNEL = 'terminal:new-conversation-list'
/** Windows (proxied; never a helper channel): the countdown's cancel button / dismissing a finished state. */
export const TOWER_NEW_CONV_CANCEL_CHANNEL = 'terminal:new-conversation-cancel'
/** Host → windows (proxied event): a tab's swap state changed (`TowerNewConversationStatusEvent`). */
export const TOWER_NEW_CONV_STATUS_CHANNEL = 'terminal:new-conversation-status'

// ── State ──

export type TowerNewConversationPhase =
  /** The calling turn still runs. */
  | 'waiting-turn'
  /** Waiting until the user has not typed in the tab for `idleMinutes` (`--now` skips it). */
  | 'waiting-idle'
  /** The visible countdown (`remainingMs`). */
  | 'countdown'
  /**
   * BUG-265 / T1072: the countdown ended but the tab wrote output < `TOWER_NEW_CONV_OUTPUT_QUIET_MS` ago (and
   * every other check passed): waiting for quiet, at most `TOWER_NEW_CONV_QUIET_WAIT_MAX_MS` (`remainingMs` =
   * ms left until giving up). Cancels like the countdown (typing, the button, a new turn, …).
   */
  | 'waiting-quiet'
  /** `/clear` sent; waiting for the new session id. Worker notifications are held from here on. */
  | 'clearing'
  /** The input box has the user's draft (or a prompt / menu / turn): the launch command waits. */
  | 'waiting-draft'
  /** Typing / sent the launch command (`/control-tower`), waiting for claude to take it. */
  | 'starting'
  /** claude took the launch command; waiting for the new Tower's `--set-role tower` (Q-5). */
  | 'waiting-declare'
  /** No new session id within `TOWER_NEW_CONV_CLEAR_TIMEOUT_MS`: the hold is released, nothing more is sent. */
  | 'clear-timeout'
  /** Something failed (`failReason`); `notifyHeld` = the hold stays until `--set-role tower` /「立即送出」. */
  | 'failed'

/**
 * `clear-failed`: `/clear` could not be written, or was typed but its Enter could not be sent (the hold is released).
 * `start-failed`: the launch command could not be sent, or claude did not take it in time (the hold stays).
 * `no-window`: no window to send the launch command's Enter (the hold stays).
 */
export type TowerNewConversationFailReason = 'clear-failed' | 'start-failed' | 'no-window'

/** Why a scheduled swap ended before `/clear` (logged; the status event's `endReason`). */
export type TowerNewConversationCancelReason =
  | 'user-input'
  | 'user-cancel'
  | 'new-turn'
  | 'session-changed'
  | 'pty-exit'
  | 'server-recovery'
  | 'settings-disabled'
  | 'not-eligible'
  | 'turn-active'
  | 'prompt'
  | 'menu'
  | 'draft'
  | 'output-active'
  | 'no-window'

/**
 * BUG-265 / T1072: the reasons the `/clear` guard (or a `/clear` refused before any text reached the PTY)
 * ends a swap with — the countdown ran out but `/clear` could not go. The window holding the tab says why
 * (banner + system notification) so the user can type `/clear` by hand. The user's own typing / cancel
 * button / turning the setting off, a new turn, a session change, the PTY ending and the recovery are not in it.
 */
export const TOWER_NEW_CONV_GUARD_CANCEL_REASONS: ReadonlySet<TowerNewConversationCancelReason> = new Set<TowerNewConversationCancelReason>([
  'not-eligible',
  'turn-active',
  'prompt',
  'menu',
  'draft',
  'output-active',
  'no-window',
])

/** Why a swap is gone from the list (`phase: null`). */
export type TowerNewConversationEndReason =
  | TowerNewConversationCancelReason
  | 'completed'
  | 'released-by-user'
  | 'dismissed'
  | 'replaced'

export type TowerNewConversationCountdownSource = 'settings' | 'tower'

/**
 * `terminal:new-conversation-status` payload / one entry of `terminal:new-conversation-list`. Only ids,
 * enums, numbers and flags — never text. `phase: null` = the tab has no swap any more (`endReason` says why).
 * 🔴 `remainingMs` is measured on the host when the event is sent: the window counts it down with its own
 * monotonic clock (never compares a host time with its own).
 */
export interface TowerNewConversationStatusEvent {
  terminalId: string
  phase: TowerNewConversationPhase | null
  /** `countdown`: ms left when this event was sent; `waiting-quiet`: ms left until it gives up. */
  remainingMs?: number
  /** `countdown`: its total length and where it came from (`--countdown` = `tower`). */
  countdownSeconds?: number
  countdownSource?: TowerNewConversationCountdownSource
  /** The request had `--now`. */
  now?: boolean
  failReason?: TowerNewConversationFailReason
  /** Worker notifications for the tab are held (`swapHold`). */
  notifyHeld?: true
  /**
   * The hold stays but the swap is stuck (`waiting-declare` over `TOWER_NEW_CONV_DECLARE_STALL_MS`, or
   * `failed` with the hold): sent once when it becomes true — the window tells the user (banner / system
   * notification), and「立即送出」in「📨 待送」ends the hold.
   */
  stalled?: true
  /** `phase: null`: why the swap ended. */
  endReason?: TowerNewConversationEndReason
}

// ── Request (`terminal:new-conversation`) ──

/** `NOT_ELIGIBLE <reason>` (exit 12). */
export type TowerNewConversationNotEligibleReason = 'not-contract-tower' | 'not-claude' | 'hooks-not-ok' | 'cooldown' | 'no-window'

export type TowerNewConversationErrorCode = 'ALREADY_SCHEDULED' | 'DISABLED' | 'NOT_ELIGIBLE' | 'NOT_FOUND' | 'INVALID_ARGS' | 'FORBIDDEN'

export type TowerNewConversationRequestResult =
  | {
      ok: true
      terminalId: string
      now: boolean
      phase: 'waiting-turn' | 'waiting-idle' | 'countdown'
      countdownSeconds: number
      countdownSource: TowerNewConversationCountdownSource
    }
  | {
      ok: false
      code: TowerNewConversationErrorCode
      /** `NOT_ELIGIBLE` only. */
      reason?: TowerNewConversationNotEligibleReason
      /** English, for the helper's stderr; never content. */
      detail?: string
    }

/** The helper's exit code per result code (T1051〈六〉); anything else exits 1. */
export const TOWER_NEW_CONV_EXIT_CODES: Readonly<Record<string, number>> = {
  ALREADY_SCHEDULED: 13,
  DISABLED: 11,
  NOT_ELIGIBLE: 12,
  NOT_FOUND: 3,
}

// ── Settings reading ──

export interface TowerAutoNewConversationSettingsFields {
  towerAutoNewConversation?: unknown
  towerAutoNewConversationContextThresholdPct?: unknown
  towerAutoNewConversationIdleMinutes?: unknown
  towerAutoNewConversationCountdownSeconds?: unknown
}

/** The effective settings (also `bat_whoami`'s `towerAutoNewConversation` of a declared Tower). */
export interface TowerAutoNewConversationConfig {
  enabled: boolean
  contextThresholdPct: number
  idleMinutes: number
  countdownSeconds: number
}

/** True only for an integer within `[min, max]` (never clamps). */
export function isTowerNewConvInt(raw: unknown, min: number, max: number): raw is number {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= min && raw <= max
}

/** `--countdown` / `countdownSeconds`: an integer 5–600, or refused (never clamped). */
export function validateTowerNewConvCountdownSeconds(raw: unknown): { ok: true; value: number } | { ok: false; detail: string } {
  if (isTowerNewConvInt(raw, TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN, TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX)) return { ok: true, value: raw }
  return { ok: false, detail: `countdownSeconds must be an integer between ${TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN} and ${TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX}` }
}

function intOr(raw: unknown, min: number, max: number, fallback: number): number {
  return isTowerNewConvInt(raw, min, max) ? raw : fallback
}

/**
 * The one reader of the settings (main `readPersistedSettingsSync()`, headless `host.getSettings()`):
 * off unless `towerAutoNewConversation === true`; a value out of range or not an integer → its default.
 */
export function normalizeTowerAutoNewConversationConfig(raw: TowerAutoNewConversationSettingsFields | null | undefined): TowerAutoNewConversationConfig {
  return {
    enabled: raw?.towerAutoNewConversation === true,
    contextThresholdPct: intOr(raw?.towerAutoNewConversationContextThresholdPct, TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MIN, TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MAX, TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_DEFAULT),
    idleMinutes: intOr(raw?.towerAutoNewConversationIdleMinutes, TOWER_NEW_CONV_IDLE_MINUTES_MIN, TOWER_NEW_CONV_IDLE_MINUTES_MAX, TOWER_NEW_CONV_IDLE_MINUTES_DEFAULT),
    countdownSeconds: intOr(raw?.towerAutoNewConversationCountdownSeconds, TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN, TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX, TOWER_NEW_CONV_COUNTDOWN_SECONDS_DEFAULT),
  }
}
