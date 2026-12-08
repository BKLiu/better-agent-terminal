/**
 * T1053 (T1051〈五〉〈六〉, D704; CT HANDOVER D697): Tower auto new conversation. A declared contract-2
 * Claude Tower asks BAT (`bat-terminal.mjs --new-conversation [--now] [--countdown <seconds>]`) to swap
 * its own tab to a fresh conversation: CT decides whether to, BAT does how.
 *
 * Phases (one job per tab):
 *   `waiting-turn`    the calling turn still runs (`isAgentTurnActive`, heard through `onBlockedChange`)
 *   `waiting-idle`    the user has not typed in the tab for `idleMinutes` (`--now` skips it)
 *   `countdown`       `countdownSeconds` (settings, or `--countdown` = source `tower`); the window shows it
 *   guard             before `/clear`, again: the setting is on, the tab is eligible, no turn, not `blocked`,
 *                     no open menu, no draft, a window can send the Enter, the PTY wrote nothing for 5 s —
 *                     any one failing **cancels** (nothing is cleared), except when only the last one fails:
 *   `waiting-quiet`   BUG-265 / T1072: the output check alone failed (e.g. the tab's redraw after switching
 *                     back to it) → wait for 5 s of quiet, at most `TOWER_NEW_CONV_QUIET_WAIT_MAX_MS`, then
 *                     the whole guard again; still output → cancelled (`output-active`). Cancels like the
 *                     countdown; any other check failing meanwhile cancels at once
 *   `clearing`        Worker notifications are held from here (`NotifyHoldController.setSwapHold`); `/clear`
 *                     is typed; waits for `SessionStart` with a new session id. 30 s without → `clear-timeout`
 *                     (the hold is released; nothing more is sent — no late automatic launch)
 *   `waiting-draft`   the input box has the user's draft (or a prompt / menu / turn): wait, hold kept
 *   `starting`        `/control-tower` is typed (nothing appended) and its Enter sent; waits for claude's
 *                     `user-prompt-submit`
 *   `waiting-declare` claude took it; the hold stays until the **same PTY**'s next `--set-role tower`
 *                     (Q-5; `PtyManager.getTowerDeclarationCount`), which ends the swap and starts the cooldown
 * Before `/clear` the user's input in the tab, the window's cancel button, a new turn, a session change, the
 * PTY ending / being rebuilt and the Terminal Server recovery cancel. After `/clear` a failure keeps the hold
 * (`failed` + `notifyHeld`); a `waiting-declare` over 120 s or such a `failed` is "stalled": one status event
 * says so and「立即送出」in「📨 待送」ends the hold (`NotifyHoldController.sendNow`). No automatic send (D228).
 *
 * 🔴 No `electron` import (Electron main and headless bat-server share it). Fixed lines only — never a
 * caller's text or another tab's id. Logs (`[tower-new-conv]`) carry ids, phases, reasons and seconds only.
 * 🔴 The cooldown and the controller's own waits use the monotonic clock; the idle and output-quiet checks
 * compare with PtyManager's wall-clock times. Status events carry `remainingMs`, never a host time.
 */
import { towerContractStatus } from '../src/lib/tower-contract'
import { TOWER_LAUNCH_PROMPT } from '../src/lib/tower-launch-prompt'
import type { HooksStatus } from '../src/lib/hooks-status'
import {
  TOWER_NEW_CONV_CLEAR_TIMEOUT_MS,
  TOWER_NEW_CONV_COOLDOWN_MS,
  TOWER_NEW_CONV_DECLARE_STALL_MS,
  TOWER_NEW_CONV_DRAFT_QUIET_MS,
  TOWER_NEW_CONV_OUTPUT_QUIET_MS,
  TOWER_NEW_CONV_POST_CLEAR_DELAY_MS,
  TOWER_NEW_CONV_QUIET_WAIT_MAX_MS,
  TOWER_NEW_CONV_START_CONFIRM_TIMEOUT_MS,
  TOWER_NEW_CONV_STATUS_CHANNEL,
  validateTowerNewConvCountdownSeconds,
  type TowerAutoNewConversationConfig,
  type TowerNewConversationCancelReason,
  type TowerNewConversationCountdownSource,
  type TowerNewConversationEndReason,
  type TowerNewConversationErrorCode,
  type TowerNewConversationFailReason,
  type TowerNewConversationNotEligibleReason,
  type TowerNewConversationPhase,
  type TowerNewConversationRequestResult,
  type TowerNewConversationStatusEvent,
} from '../src/types/tower-new-conversation'
import type { NotifyHoldSystemLineResult } from './notify-hold'
import type { BlockedState } from './terminal-blocked-state'
import type { HandlerContext } from './remote/handler-registry'

export const TOWER_CLEAR_COMMAND = '/clear'
export const TOWER_START_COMMAND = TOWER_LAUNCH_PROMPT

/** What the controller reads from PtyManager (the class satisfies it). */
export interface TowerNewConvPtyManager {
  isAlive(id: string): boolean
  getTerminalRole(id: string): 'tower' | undefined
  getTowerContract(id: string): number | undefined
  getAgentPreset(id: string): string | undefined
  getHooksStatus(id: string): HooksStatus | null
  isAgentTurnActive(id: string): boolean
  getClaudeSessionId(id: string): string | null
  /** Wall clock (ms epoch). */
  getLastUserInputAt(id: string): number | null
  /** Wall clock (ms epoch). */
  getLastOutputAt(id: string): number | null
  /** Wall clock (ms epoch); absent / null = unknown. */
  getCreatedAt?(id: string): number | null
  getBlockedState(id: string): BlockedState | null
  hasOpenQuestionMenu?(id: string): boolean
  /** `--set-role tower` calls this PTY received (Q-5). */
  getTowerDeclarationCount(id: string): number
}

/** What the controller uses of `NotifyHoldController` (the class satisfies it). */
export interface TowerNewConvNotifyHold {
  setSwapHold(id: string, active: boolean, opts?: { releasable?: boolean }): void
  hasDraft(id: string): boolean
  sendSystemLine(id: string, text: string, opts?: { reason?: string }): Promise<NotifyHoldSystemLineResult>
  onSwapHoldReleased(listener: ((id: string) => void) | null): void
}

export interface TowerNewConversationDeps {
  getPtyManager(): TowerNewConvPtyManager | null
  getNotifyHold(): TowerNewConvNotifyHold | null
  /** The settings, read fresh (each request, and again before `/clear`). */
  readConfig(): TowerAutoNewConversationConfig
  /** `terminal:new-conversation-status` to the windows / remote clients. */
  emit(channel: string, payload: TowerNewConversationStatusEvent): unknown
  /** A window / client is there to send the Enter. Absent = always. */
  canDeliver?(): boolean
  logger: { log(message: string): void }
  mirrorToBatScripts?(event: string, payload: Record<string, unknown>): void
  /** Tests. Wall clock (compared with PtyManager's times). Default `Date.now`. */
  now?(): number
  /** Tests. The controller's own clock. Default `now` when given (tests), else `performance.now()`. */
  monotonicNow?(): number
  /** Tests. Default `setTimeout` (unref'd) / `clearTimeout`. */
  setTimer?(fn: () => void, ms: number): unknown
  clearTimer?(handle: unknown): void
}

interface SwapJob {
  terminalId: string
  now: boolean
  idleMs: number
  countdownSeconds: number
  countdownSource: TowerNewConversationCountdownSource
  phase: TowerNewConversationPhase
  /** Session id when requested (a change before `/clear` cancels). */
  initialSessionId: string | null
  /** Session id right before `/clear` (a new one confirms it). */
  sessionIdBeforeClear: string | null
  /** `getTowerDeclarationCount` when `/clear` / the launch command was sent (a higher one ends the swap). */
  declarationsAtClear: number
  declarationsAtStart: number | null
  /** `countdown`: when it ends (monotonic). */
  countdownEndsAt: number | null
  /** `waiting-quiet`: when it started / gives up (monotonic). */
  quietWaitStartedAt: number | null
  quietWaitEndsAt: number | null
  failReason?: TowerNewConversationFailReason
  /** `swapHold` is on for the tab. */
  notifyHeld: boolean
  stalled: boolean
  /** The launch command went out (or is going out); its `user-prompt-submit` is awaited. */
  awaitingStartSubmit: boolean
  startSubmitSeen: boolean
  /** A `sendSystemLine` of this job is running. */
  sending: boolean
  /** The user's last input after `/clear` (monotonic). */
  lastInputAt: number | null
  timer: unknown
}

const PRE_CLEAR: ReadonlySet<TowerNewConversationPhase> = new Set(['waiting-turn', 'waiting-idle', 'countdown', 'waiting-quiet'])

function isPreClear(job: SwapJob): boolean {
  return PRE_CLEAR.has(job.phase)
}

/** `13 ALREADY_SCHEDULED`: any swap not yet over — except `clear-timeout` and a `failed` whose hold is gone. */
function isOngoing(job: SwapJob): boolean {
  if (job.phase === 'clear-timeout') return false
  if (job.phase === 'failed' && !job.notifyHeld) return false
  return true
}

/**
 * Whether tab `id` may swap: a declared contract-2 Tower (`not-contract-tower`), claude (`not-claude`: a
 * codex / agy preset, hooks `n/a`, the agy plugin's report), BAT hooks `ok` (`hooks-not-ok`). null = eligible.
 */
export function towerNewConvEligibility(pm: TowerNewConvPtyManager, id: string): TowerNewConversationNotEligibleReason | null {
  if (towerContractStatus(pm.getTerminalRole(id) ?? null, pm.getTowerContract(id) ?? null) !== 'match') return 'not-contract-tower'
  const preset = pm.getAgentPreset(id)
  if (preset === 'codex-cli' || preset === 'antigravity-cli') return 'not-claude'
  const hooks = pm.getHooksStatus(id)
  if (hooks?.state === 'n/a') return 'not-claude'
  if (hooks?.state === 'ok' && hooks.agent === 'antigravity') return 'not-claude'
  if (hooks?.state === 'none' && hooks.reason === 'agy-plugin-missing') return 'not-claude'
  if (!hooks || hooks.state !== 'ok') return 'hooks-not-ok'
  return null
}

export class TowerNewConversationController {
  private readonly jobs = new Map<string, SwapJob>()
  /** Per tab, when its last swap finished (monotonic). */
  private readonly lastCompletedAt = new Map<string, number>()
  private disposed = false
  private readonly now: () => number
  private readonly monotonicNow: () => number

  constructor(private readonly deps: TowerNewConversationDeps) {
    this.now = deps.now ?? (() => Date.now())
    this.monotonicNow = deps.monotonicNow ?? deps.now ?? (() => performance.now())
    //「立即送出」ended a stuck hold → this swap is over
    deps.getNotifyHold()?.onSwapHoldReleased(id => this.onSwapHoldReleased(id))
  }

  /** `terminal:new-conversation` (the handler passes the caller's own id, `ctx.helper.terminalId`). */
  request(terminalId: string, opts: { now?: boolean; countdownSeconds?: number } = {}): TowerNewConversationRequestResult {
    const now = opts.now === true
    const refuse = (code: TowerNewConversationErrorCode, detail: string, reason?: TowerNewConversationNotEligibleReason): TowerNewConversationRequestResult => {
      this.deps.logger.log(`[tower-new-conv] refused terminal=${terminalId} now=${now} code=${code}${reason ? ` reason=${reason}` : ''}`)
      this.mirror('refused', { terminalId, now, code, ...(reason ? { reason } : {}) })
      return { ok: false, code, ...(reason ? { reason } : {}), detail }
    }
    if (this.disposed || typeof terminalId !== 'string' || !terminalId) return refuse('INVALID_ARGS', 'invalid terminal id')
    let override: number | undefined
    if (opts.countdownSeconds !== undefined) {
      const check = validateTowerNewConvCountdownSeconds(opts.countdownSeconds)
      if (!check.ok) return refuse('INVALID_ARGS', check.detail)
      override = check.value
    }
    const pm = this.deps.getPtyManager()
    if (!pm || !pm.isAlive(terminalId)) return refuse('NOT_FOUND', 'this terminal is not running in BAT')
    const existing = this.jobs.get(terminalId)
    if (existing && isOngoing(existing)) {
      return refuse('ALREADY_SCHEDULED', `a new conversation is already scheduled for this tab (${existing.phase})`)
    }
    const config = this.deps.readConfig()
    if (!config.enabled) {
      return refuse('DISABLED', 'Tower auto new conversation is off (Settings -> Advanced)')
    }
    const ineligible = towerNewConvEligibility(pm, terminalId)
    if (ineligible) return refuse('NOT_ELIGIBLE', notEligibleDetail(ineligible), ineligible)
    if (!now) {
      const last = this.lastCompletedAt.get(terminalId)
      if (last !== undefined && this.monotonicNow() - last < TOWER_NEW_CONV_COOLDOWN_MS) {
        return refuse('NOT_ELIGIBLE', notEligibleDetail('cooldown'), 'cooldown')
      }
    }
    if (this.deps.canDeliver && !this.deps.canDeliver()) return refuse('NOT_ELIGIBLE', notEligibleDetail('no-window'), 'no-window')

    if (existing) this.endJob(existing, 'replaced', { emit: false })
    const countdownSeconds = override ?? config.countdownSeconds
    const countdownSource: TowerNewConversationCountdownSource = override !== undefined ? 'tower' : 'settings'
    const job: SwapJob = {
      terminalId,
      now,
      idleMs: config.idleMinutes * 60_000,
      countdownSeconds,
      countdownSource,
      phase: 'waiting-turn',
      initialSessionId: pm.getClaudeSessionId(terminalId),
      sessionIdBeforeClear: null,
      declarationsAtClear: 0,
      declarationsAtStart: null,
      countdownEndsAt: null,
      quietWaitStartedAt: null,
      quietWaitEndsAt: null,
      notifyHeld: false,
      stalled: false,
      awaitingStartSubmit: false,
      startSubmitSeen: false,
      sending: false,
      lastInputAt: null,
      timer: null,
    }
    this.jobs.set(terminalId, job)
    this.deps.logger.log(`[tower-new-conv] scheduled terminal=${terminalId} now=${now} idleMin=${config.idleMinutes} countdownSec=${countdownSeconds} source=${countdownSource}`)
    this.mirror('scheduled', { terminalId, now, idleMinutes: config.idleMinutes, countdownSeconds, countdownSource })
    if (pm.isAgentTurnActive(terminalId)) this.setPhase(job, 'waiting-turn')
    else this.advanceAfterTurn(job)
    const phase = job.phase === 'waiting-idle' || job.phase === 'countdown' ? job.phase : 'waiting-turn'
    return { ok: true, terminalId, now, phase, countdownSeconds, countdownSource }
  }

  /** `terminal:new-conversation-list`: every tab's swap (a window that opens mid-swap). */
  list(): TowerNewConversationStatusEvent[] {
    return [...this.jobs.values()].map(job => this.statusOf(job))
  }

  /**
   * `terminal:new-conversation-cancel` (the window's button): cancels a swap before `/clear`, or dismisses
   * a `clear-timeout` / a `failed` whose hold is gone. true = something changed. A held swap is ended by
   *「立即送出」only (when stalled).
   */
  cancel(terminalId: string): boolean {
    const job = this.jobs.get(terminalId)
    if (!job) return false
    if (isPreClear(job)) {
      this.endJob(job, 'user-cancel')
      return true
    }
    if (!isOngoing(job)) {
      this.endJob(job, 'dismissed')
      return true
    }
    return false
  }

  /** Tests / diagnostics. */
  getPhase(terminalId: string): TowerNewConversationPhase | null {
    return this.jobs.get(terminalId)?.phase ?? null
  }

  // ── host events ──

  /** The user typed in tab `id` (`pty:write`, user input that is not a terminal reply). */
  onUserInput(id: string): void {
    const job = this.jobs.get(id)
    if (!job || this.disposed) return
    if (isPreClear(job)) {
      this.endJob(job, 'user-input')
      return
    }
    if (job.phase === 'clearing' || job.phase === 'starting' || job.phase === 'waiting-draft' || job.phase === 'waiting-declare') {
      job.lastInputAt = this.monotonicNow()
      if (job.phase === 'waiting-draft') this.recheckDraft(job)
    }
  }

  /** claude's `user-prompt-submit` for tab `id` (after `NotifyHoldController.onPromptSubmitted`). */
  onUserPromptSubmit(id: string): void {
    const job = this.jobs.get(id)
    if (!job || this.disposed) return
    if (isPreClear(job)) {
      this.endJob(job, 'new-turn') // a Worker notification, a background task, the user
      return
    }
    if (job.awaitingStartSubmit) {
      job.startSubmitSeen = true
      this.deps.logger.log(`[tower-new-conv] launch command taken terminal=${id}`)
      if (!job.sending) this.enterWaitingDeclare(job)
      return
    }
    if (job.phase === 'waiting-draft') this.recheckDraft(job)
  }

  /** PTY `id`'s `blocked` or turn changed. */
  onBlockedChange(id: string): void {
    const job = this.jobs.get(id)
    if (!job || this.disposed) return
    const pm = this.deps.getPtyManager()
    if (!pm || !pm.isAlive(id)) return
    const active = pm.isAgentTurnActive(id)
    if (job.phase === 'waiting-turn') {
      if (!active) this.advanceAfterTurn(job)
      return
    }
    if (job.phase === 'waiting-idle' || job.phase === 'countdown') {
      if (active) this.endJob(job, 'new-turn')
      return
    }
    if (job.phase === 'waiting-quiet') {
      if (active) this.endJob(job, 'new-turn')
      else this.checkQuiet(job) // a prompt / menu meanwhile cancels at once
      return
    }
    if (job.phase === 'waiting-draft') this.recheckDraft(job)
  }

  /** claude's `SessionStart` reported a (new) session id for tab `id`. */
  onClaudeSessionChange(id: string): void {
    const job = this.jobs.get(id)
    if (!job || this.disposed) return
    const session = this.deps.getPtyManager()?.getClaudeSessionId(id) ?? null
    if (isPreClear(job)) {
      if (session !== job.initialSessionId) this.endJob(job, 'session-changed')
      return
    }
    if (job.phase === 'clearing' && session !== null && session !== job.sessionIdBeforeClear) {
      this.deps.logger.log(`[tower-new-conv] clear confirmed terminal=${id} session=${session.slice(0, 8)}`)
      this.mirror('clear-confirmed', { terminalId: id })
      this.afterClear(job)
    }
  }

  /**
   * Tab `id`'s Tower role / declaration changed (`PtyManagerDeps.onTowerRoleChange`). Only a new
   * `--set-role tower` of the same PTY (its declaration count went up) after `/clear` ends the swap.
   */
  onTowerRoleChange(id: string): void {
    const job = this.jobs.get(id)
    if (!job || this.disposed || isPreClear(job) || !job.notifyHeld) return
    const pm = this.deps.getPtyManager()
    if (!pm || !pm.isAlive(id) || pm.getTerminalRole(id) !== 'tower') return
    const baseline = job.declarationsAtStart ?? job.declarationsAtClear
    if (pm.getTowerDeclarationCount(id) <= baseline) return
    this.deps.logger.log(`[tower-new-conv] tower declared terminal=${id} phase=${job.phase}`)
    this.complete(job)
  }

  /** PTY `id` ended (exit / kill / ⏻ restart's kill). */
  onPtyExit(id: string): void {
    const job = this.jobs.get(id)
    if (job) this.endJob(job, 'pty-exit')
    this.lastCompletedAt.delete(id)
  }

  /** The Terminal Server died; the rebuilt shells run no claude. */
  onServerRecovery(): void {
    for (const job of [...this.jobs.values()]) this.endJob(job, 'server-recovery')
    this.lastCompletedAt.clear()
  }

  /**「立即送出」ended tab `id`'s stuck hold (NotifyHoldController already let it go). */
  onSwapHoldReleased(id: string): void {
    const job = this.jobs.get(id)
    if (!job) return
    job.notifyHeld = false
    this.endJob(job, 'released-by-user')
  }

  dispose(): void {
    this.disposed = true
    for (const job of this.jobs.values()) {
      this.clearJobTimer(job)
      this.releaseHold(job)
    }
    this.jobs.clear()
    this.lastCompletedAt.clear()
    this.deps.getNotifyHold()?.onSwapHoldReleased(null)
  }

  // ── transitions ──

  private advanceAfterTurn(job: SwapJob): void {
    if (job.now) {
      this.enterCountdown(job)
      return
    }
    const pm = this.deps.getPtyManager()
    const anchor = pm?.getLastUserInputAt(job.terminalId) ?? pm?.getCreatedAt?.(job.terminalId) ?? null
    const remaining = anchor === null ? job.idleMs : job.idleMs - (this.now() - anchor)
    if (remaining <= 0) {
      this.enterCountdown(job)
      return
    }
    this.setPhase(job, 'waiting-idle')
    this.deps.logger.log(`[tower-new-conv] waiting-idle terminal=${job.terminalId} sec=${Math.ceil(remaining / 1000)}`)
    this.armTimer(job, remaining, () => {
      if (this.jobs.get(job.terminalId) === job && job.phase === 'waiting-idle') this.enterCountdown(job)
    })
  }

  private enterCountdown(job: SwapJob): void {
    const ms = job.countdownSeconds * 1000
    job.countdownEndsAt = this.monotonicNow() + ms
    this.deps.logger.log(`[tower-new-conv] countdown terminal=${job.terminalId} sec=${job.countdownSeconds} source=${job.countdownSource}`)
    this.setPhase(job, 'countdown')
    this.armTimer(job, ms, () => {
      if (this.jobs.get(job.terminalId) === job && job.phase === 'countdown') void this.beginClear(job)
    })
  }

  /**
   * The guard before `/clear` (any failing check cancels — only output that is not quiet yet waits in
   * `waiting-quiet`, BUG-265), then `/clear`.
   */
  private async beginClear(job: SwapJob): Promise<void> {
    const id = job.terminalId
    if (this.disposed || this.jobs.get(id) !== job) return
    const cancel = this.guardBeforeClear(id)
    if (cancel === 'output-active' && job.phase === 'countdown') {
      this.enterWaitingQuiet(job)
      return
    }
    if (cancel) {
      this.endJob(job, cancel)
      return
    }
    const pm = this.deps.getPtyManager()!
    const nh = this.deps.getNotifyHold()!
    job.countdownEndsAt = null
    job.quietWaitEndsAt = null
    job.sessionIdBeforeClear = pm.getClaudeSessionId(id)
    job.declarationsAtClear = pm.getTowerDeclarationCount(id)
    this.acquireHold(job)
    this.setPhase(job, 'clearing')
    this.deps.logger.log(`[tower-new-conv] sending /clear terminal=${id}`)
    this.mirror('sending-clear', { terminalId: id })
    job.sending = true
    const result = await nh.sendSystemLine(id, TOWER_CLEAR_COMMAND, { reason: 'new-conversation-clear' })
    job.sending = false
    if (this.disposed || this.jobs.get(id) !== job) return
    if (!result.ok) {
      this.deps.logger.log(`[tower-new-conv] /clear not sent terminal=${id} reason=${result.reason} textWritten=${result.textWritten}`)
      if (result.reason === 'pty-not-found') {
        this.endJob(job, 'pty-exit')
        return
      }
      if (!result.textWritten && (result.reason === 'draft' || result.reason === 'prompt' || result.reason === 'not-contract-tower')) {
        // nothing reached the PTY (a prompt / draft came between the guard and the write): as the guard
        this.endJob(job, result.reason === 'not-contract-tower' ? 'not-eligible' : result.reason)
        return
      }
      this.releaseHold(job)
      this.fail(job, 'clear-failed')
      return
    }
    const after = pm.getClaudeSessionId(id)
    if (after !== null && after !== job.sessionIdBeforeClear) {
      this.deps.logger.log(`[tower-new-conv] clear confirmed terminal=${id} session=${after.slice(0, 8)}`)
      this.afterClear(job)
      return
    }
    this.armTimer(job, TOWER_NEW_CONV_CLEAR_TIMEOUT_MS, () => {
      if (this.jobs.get(id) !== job || job.phase !== 'clearing') return
      this.deps.logger.log(`[tower-new-conv] clear-timeout terminal=${id} sec=${TOWER_NEW_CONV_CLEAR_TIMEOUT_MS / 1000} (hold released; the launch command is not sent)`)
      this.mirror('clear-timeout', { terminalId: id })
      this.releaseHold(job)
      this.setPhase(job, 'clear-timeout')
    })
  }

  /** null = `/clear` may go; otherwise why the swap is cancelled. */
  private guardBeforeClear(id: string): TowerNewConversationCancelReason | null {
    if (!this.deps.readConfig().enabled) return 'settings-disabled'
    const pm = this.deps.getPtyManager()
    const nh = this.deps.getNotifyHold()
    if (!pm || !nh || !pm.isAlive(id)) return 'pty-exit'
    if (towerNewConvEligibility(pm, id)) return 'not-eligible'
    if (pm.isAgentTurnActive(id)) return 'turn-active'
    if (pm.getBlockedState(id) !== null) return 'prompt'
    if (pm.hasOpenQuestionMenu?.(id) === true) return 'menu'
    if (nh.hasDraft(id)) return 'draft'
    if (this.deps.canDeliver && !this.deps.canDeliver()) return 'no-window'
    // last: the only check `waiting-quiet` waits on (BUG-265), so every other one has passed when it fails
    if (this.msUntilOutputQuiet(pm, id) > 0) return 'output-active'
    return null
  }

  /** ms until tab `id` has written nothing for `TOWER_NEW_CONV_OUTPUT_QUIET_MS` (0 = quiet now). Wall clock. */
  private msUntilOutputQuiet(pm: TowerNewConvPtyManager, id: string): number {
    const lastOutput = pm.getLastOutputAt(id)
    if (lastOutput === null) return 0
    const since = this.now() - lastOutput
    return since < TOWER_NEW_CONV_OUTPUT_QUIET_MS ? TOWER_NEW_CONV_OUTPUT_QUIET_MS - since : 0
  }

  /** BUG-265 / T1072: the countdown ended and only the output check failed → wait for quiet (bounded). */
  private enterWaitingQuiet(job: SwapJob): void {
    const pm = this.deps.getPtyManager()
    const start = this.monotonicNow()
    job.countdownEndsAt = null
    job.quietWaitStartedAt = start
    job.quietWaitEndsAt = start + TOWER_NEW_CONV_QUIET_WAIT_MAX_MS
    const untilQuiet = pm ? Math.round(this.msUntilOutputQuiet(pm, job.terminalId)) : 0
    this.deps.logger.log(`[tower-new-conv] waiting-quiet terminal=${job.terminalId} maxMs=${TOWER_NEW_CONV_QUIET_WAIT_MAX_MS} untilQuietMs=${untilQuiet}`)
    this.mirror('waiting-quiet', { terminalId: job.terminalId, maxMs: TOWER_NEW_CONV_QUIET_WAIT_MAX_MS })
    this.setPhase(job, 'waiting-quiet')
    this.checkQuiet(job)
  }

  /**
   * `waiting-quiet`: the whole guard again — passes → `/clear`; another check fails → cancelled at once; the
   * output is still not quiet → wait until it could be (at most until the limit, then `output-active`).
   */
  private checkQuiet(job: SwapJob): void {
    const id = job.terminalId
    if (this.disposed || this.jobs.get(id) !== job || job.phase !== 'waiting-quiet') return
    const now = this.monotonicNow()
    const waitedMs = Math.round(now - (job.quietWaitStartedAt ?? now))
    const ended = (result: 'quiet' | 'cancelled' | 'timeout', reason?: TowerNewConversationCancelReason) => {
      this.deps.logger.log(`[tower-new-conv] waiting-quiet ended terminal=${id} result=${result}${reason ? ` reason=${reason}` : ''} waitedMs=${waitedMs}`)
      this.mirror('waiting-quiet-ended', { terminalId: id, result, ...(reason ? { reason } : {}), waitedMs })
    }
    const cancel = this.guardBeforeClear(id)
    if (cancel === null) {
      ended('quiet')
      void this.beginClear(job)
      return
    }
    if (cancel !== 'output-active') {
      ended('cancelled', cancel)
      this.endJob(job, cancel)
      return
    }
    const left = (job.quietWaitEndsAt ?? now) - now
    if (left <= 0) {
      ended('timeout', 'output-active')
      this.endJob(job, 'output-active')
      return
    }
    const pm = this.deps.getPtyManager()
    const untilQuiet = pm ? this.msUntilOutputQuiet(pm, id) : 0
    this.armTimer(job, Math.min(Math.max(1, Math.ceil(untilQuiet)), Math.ceil(left)), () => this.checkQuiet(job))
  }

  /** `/clear` confirmed: settle, then the launch command. */
  private afterClear(job: SwapJob): void {
    this.clearJobTimer(job)
    this.setPhase(job, 'starting')
    this.armTimer(job, TOWER_NEW_CONV_POST_CLEAR_DELAY_MS, () => {
      if (this.jobs.get(job.terminalId) === job && job.phase === 'starting' && !job.awaitingStartSubmit) void this.sendStart(job)
    })
  }

  private async sendStart(job: SwapJob): Promise<void> {
    const id = job.terminalId
    if (this.disposed || this.jobs.get(id) !== job) return
    const pm = this.deps.getPtyManager()
    const nh = this.deps.getNotifyHold()
    if (!pm || !nh || !pm.isAlive(id)) {
      this.endJob(job, 'pty-exit')
      return
    }
    if (this.needsDraftWait(pm, nh, job)) {
      this.enterWaitingDraft(job)
      return
    }
    if (this.deps.canDeliver && !this.deps.canDeliver()) {
      this.fail(job, 'no-window')
      return
    }
    this.setPhase(job, 'starting')
    job.awaitingStartSubmit = true
    job.startSubmitSeen = false
    job.declarationsAtStart = pm.getTowerDeclarationCount(id)
    this.deps.logger.log(`[tower-new-conv] sending launch command terminal=${id}`)
    this.mirror('sending-start', { terminalId: id })
    job.sending = true
    const result = await nh.sendSystemLine(id, TOWER_START_COMMAND, { reason: 'new-conversation-start' })
    job.sending = false
    if (this.disposed || this.jobs.get(id) !== job) return
    if (!result.ok) {
      job.awaitingStartSubmit = false
      this.deps.logger.log(`[tower-new-conv] launch command not sent terminal=${id} reason=${result.reason} textWritten=${result.textWritten}`)
      if (result.reason === 'pty-not-found') {
        this.endJob(job, 'pty-exit')
        return
      }
      if (!result.textWritten && (result.reason === 'draft' || result.reason === 'prompt')) {
        job.declarationsAtStart = null
        this.enterWaitingDraft(job)
        return
      }
      this.fail(job, result.reason === 'no-receiver' ? 'no-window' : 'start-failed')
      return
    }
    if (job.startSubmitSeen) {
      this.enterWaitingDeclare(job)
      return
    }
    this.armTimer(job, TOWER_NEW_CONV_START_CONFIRM_TIMEOUT_MS, () => {
      if (this.jobs.get(id) !== job || !job.awaitingStartSubmit || job.phase !== 'starting') return
      job.awaitingStartSubmit = false
      this.deps.logger.log(`[tower-new-conv] launch command not taken terminal=${id} sec=${TOWER_NEW_CONV_START_CONFIRM_TIMEOUT_MS / 1000}`)
      this.fail(job, 'start-failed')
    })
  }

  private needsDraftWait(pm: TowerNewConvPtyManager, nh: TowerNewConvNotifyHold, job: SwapJob): boolean {
    const id = job.terminalId
    if (nh.hasDraft(id)) return true
    if (pm.getBlockedState(id) !== null || pm.hasOpenQuestionMenu?.(id) === true) return true
    if (pm.isAgentTurnActive(id)) return true
    return job.lastInputAt !== null && this.monotonicNow() - job.lastInputAt < TOWER_NEW_CONV_DRAFT_QUIET_MS
  }

  private enterWaitingDraft(job: SwapJob): void {
    if (job.phase !== 'waiting-draft') {
      this.deps.logger.log(`[tower-new-conv] waiting-draft terminal=${job.terminalId}`)
      this.setPhase(job, 'waiting-draft')
    }
    this.recheckDraft(job)
  }

  /** `waiting-draft`: once nothing waits any more, the launch command after the quiet wait. */
  private recheckDraft(job: SwapJob): void {
    if (job.phase !== 'waiting-draft' || this.disposed) return
    this.clearJobTimer(job)
    const pm = this.deps.getPtyManager()
    const nh = this.deps.getNotifyHold()
    if (!pm || !nh || !pm.isAlive(job.terminalId)) return
    const id = job.terminalId
    if (nh.hasDraft(id) || pm.getBlockedState(id) !== null || pm.hasOpenQuestionMenu?.(id) === true || pm.isAgentTurnActive(id)) return
    const since = job.lastInputAt === null ? TOWER_NEW_CONV_DRAFT_QUIET_MS : this.monotonicNow() - job.lastInputAt
    this.armTimer(job, Math.max(0, TOWER_NEW_CONV_DRAFT_QUIET_MS - since), () => {
      if (this.jobs.get(id) === job && job.phase === 'waiting-draft') void this.sendStart(job)
    })
  }

  private enterWaitingDeclare(job: SwapJob): void {
    job.awaitingStartSubmit = false
    this.clearJobTimer(job)
    this.setPhase(job, 'waiting-declare')
    this.armTimer(job, TOWER_NEW_CONV_DECLARE_STALL_MS, () => {
      if (this.jobs.get(job.terminalId) !== job || job.phase !== 'waiting-declare') return
      this.deps.logger.log(`[tower-new-conv] stalled terminal=${job.terminalId} phase=waiting-declare sec=${TOWER_NEW_CONV_DECLARE_STALL_MS / 1000}`)
      this.stall(job)
    })
  }

  /** After `/clear`: the hold stays (stalled at once: 「立即送出」may end it). */
  private fail(job: SwapJob, reason: TowerNewConversationFailReason): void {
    this.clearJobTimer(job)
    job.failReason = reason
    job.awaitingStartSubmit = false
    this.deps.logger.log(`[tower-new-conv] failed terminal=${job.terminalId} reason=${reason} held=${job.notifyHeld}`)
    this.mirror('failed', { terminalId: job.terminalId, reason, notifyHeld: job.notifyHeld })
    if (job.notifyHeld) {
      job.phase = 'failed'
      this.stall(job)
    } else {
      this.setPhase(job, 'failed')
    }
  }

  private stall(job: SwapJob): void {
    job.stalled = true
    this.deps.getNotifyHold()?.setSwapHold(job.terminalId, true, { releasable: true })
    this.mirror('stalled', { terminalId: job.terminalId, phase: job.phase })
    this.emitStatus(job)
  }

  private complete(job: SwapJob): void {
    this.lastCompletedAt.set(job.terminalId, this.monotonicNow())
    this.endJob(job, 'completed')
  }

  private endJob(job: SwapJob, reason: TowerNewConversationEndReason, opts: { emit?: boolean } = {}): void {
    const id = job.terminalId
    this.clearJobTimer(job)
    this.releaseHold(job)
    if (this.jobs.get(id) === job) this.jobs.delete(id)
    this.deps.logger.log(`[tower-new-conv] ended terminal=${id} phase=${job.phase} reason=${reason}`)
    this.mirror('ended', { terminalId: id, phase: job.phase, reason })
    if (opts.emit !== false) this.emit({ terminalId: id, phase: null, endReason: reason })
  }

  private acquireHold(job: SwapJob): void {
    if (job.notifyHeld) return
    job.notifyHeld = true
    this.deps.getNotifyHold()?.setSwapHold(job.terminalId, true)
  }

  private releaseHold(job: SwapJob): void {
    if (!job.notifyHeld) return
    job.notifyHeld = false
    job.stalled = false
    this.deps.getNotifyHold()?.setSwapHold(job.terminalId, false)
  }

  private setPhase(job: SwapJob, phase: TowerNewConversationPhase): void {
    job.phase = phase
    this.emitStatus(job)
  }

  private statusOf(job: SwapJob): TowerNewConversationStatusEvent {
    const countdown = job.phase === 'countdown' && job.countdownEndsAt !== null
    const quiet = job.phase === 'waiting-quiet' && job.quietWaitEndsAt !== null
    return {
      terminalId: job.terminalId,
      phase: job.phase,
      ...(countdown ? {
        remainingMs: Math.max(0, Math.round(job.countdownEndsAt! - this.monotonicNow())),
        countdownSeconds: job.countdownSeconds,
        countdownSource: job.countdownSource,
      } : {}),
      ...(quiet ? { remainingMs: Math.max(0, Math.round(job.quietWaitEndsAt! - this.monotonicNow())) } : {}),
      now: job.now,
      ...(job.phase === 'failed' && job.failReason ? { failReason: job.failReason } : {}),
      ...(job.notifyHeld ? { notifyHeld: true as const } : {}),
      ...(job.stalled ? { stalled: true as const } : {}),
    }
  }

  private emitStatus(job: SwapJob): void {
    this.emit(this.statusOf(job))
  }

  private emit(event: TowerNewConversationStatusEvent): void {
    try {
      this.deps.emit(TOWER_NEW_CONV_STATUS_CHANNEL, event)
    } catch { /* a window may be closing */ }
  }

  private mirror(action: string, payload: Record<string, unknown>): void {
    try {
      this.deps.mirrorToBatScripts?.('tower-new-conversation', { action, ...payload })
    } catch { /* logging only */ }
  }

  private armTimer(job: SwapJob, ms: number, fn: () => void): void {
    this.clearJobTimer(job)
    const handle = this.setTimer(() => {
      if (job.timer === handle) job.timer = null
      fn()
    }, Math.max(0, ms))
    job.timer = handle
  }

  private clearJobTimer(job: SwapJob): void {
    if (job.timer === null || job.timer === undefined) return
    this.clearTimer(job.timer)
    job.timer = null
  }

  private setTimer(fn: () => void, ms: number): unknown {
    if (this.deps.setTimer) return this.deps.setTimer(fn, ms)
    const handle = setTimeout(fn, ms)
    ;(handle as { unref?: () => void }).unref?.()
    return handle
  }

  private clearTimer(handle: unknown): void {
    if (this.deps.clearTimer) this.deps.clearTimer(handle)
    else clearTimeout(handle as ReturnType<typeof setTimeout>)
  }
}

function notEligibleDetail(reason: TowerNewConversationNotEligibleReason): string {
  switch (reason) {
    case 'not-contract-tower': return 'this tab is not a declared contract-2 Tower (--set-role tower --bat-contract 2)'
    case 'not-claude': return 'only a Claude Tower tab is supported (not Codex / Antigravity CLI)'
    case 'hooks-not-ok': return 'the BAT hooks of this tab are not ok (see bat_whoami hooksStatus)'
    case 'cooldown': return 'this tab got a new conversation less than 30 minutes ago (--now skips the wait)'
    case 'no-window': return 'no BAT window is connected to send the Enter'
  }
}

// ── Handlers (Electron main and headless bat-server share this) ──

type RegisterHandler = (channel: string, handler: (ctx: HandlerContext, ...args: unknown[]) => unknown) => void

/**
 * `terminal:new-conversation` (helper, tower capability: the caller's own tab, `ctx.helper.terminalId`;
 * `{ now?: boolean, countdownSeconds?: 5–600 }`, nothing else), `terminal:new-conversation-list` and
 * `-cancel` (windows, proxied; a helper is refused — they are not in `HELPER_CHANNEL_ROLES` either).
 */
export function registerTowerNewConversationHandlers(opts: {
  registerHandler: RegisterHandler
  getController: () => Pick<TowerNewConversationController, 'request' | 'list' | 'cancel'> | null
  logger: { log(message: string): void }
}): void {
  // Literal channel names: scanned by proxied-channels-binding.test.ts (BUG-095 guard)
  opts.registerHandler('terminal:new-conversation', (ctx: HandlerContext, raw?: unknown): TowerNewConversationRequestResult => {
    const callerId = ctx?.helper?.terminalId
    if (!callerId || ctx.helper?.role !== 'tower') {
      opts.logger.log('[tower-new-conv] terminal:new-conversation refused: not a tower helper')
      return { ok: false, code: 'FORBIDDEN', detail: 'only a Tower tab may ask for its own new conversation' }
    }
    const args = raw === undefined || raw === null ? {} : typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : null
    if (!args) return { ok: false, code: 'INVALID_ARGS', detail: 'invalid request payload' }
    for (const key of Object.keys(args)) {
      if (key !== 'now' && key !== 'countdownSeconds') return { ok: false, code: 'INVALID_ARGS', detail: `unknown option: ${key}` }
    }
    if (args.now !== undefined && typeof args.now !== 'boolean') return { ok: false, code: 'INVALID_ARGS', detail: 'now must be a boolean' }
    let countdownSeconds: number | undefined
    if (args.countdownSeconds !== undefined) {
      const check = validateTowerNewConvCountdownSeconds(args.countdownSeconds)
      if (!check.ok) return { ok: false, code: 'INVALID_ARGS', detail: check.detail }
      countdownSeconds = check.value
    }
    const controller = opts.getController()
    if (!controller) return { ok: false, code: 'NOT_FOUND', detail: 'BAT is not ready' }
    return controller.request(callerId, { now: args.now === true, ...(countdownSeconds !== undefined ? { countdownSeconds } : {}) })
  })

  opts.registerHandler('terminal:new-conversation-list', (ctx: HandlerContext): TowerNewConversationStatusEvent[] => {
    if (ctx?.helper) {
      opts.logger.log(`[tower-new-conv] terminal:new-conversation-list refused: helper terminal=${ctx.helper.terminalId}`)
      return []
    }
    return opts.getController()?.list() ?? []
  })

  opts.registerHandler('terminal:new-conversation-cancel', (ctx: HandlerContext, terminalId?: unknown): boolean => {
    if (ctx?.helper) {
      opts.logger.log(`[tower-new-conv] terminal:new-conversation-cancel refused: helper terminal=${ctx.helper.terminalId}`)
      return false
    }
    if (typeof terminalId !== 'string' || !terminalId) return false
    return opts.getController()?.cancel(terminalId) ?? false
  })
}
