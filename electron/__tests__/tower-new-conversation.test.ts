// @vitest-environment node
/**
 * T1053 (T1051〈五〉〈六〉): the Tower auto new conversation controller, driven with the real
 * NotifyHoldController (the swap hold) and a fake PtyManager:
 *   - phases: waiting-turn → waiting-idle (`--now` skips) → countdown → guard → clearing → waiting-draft →
 *     starting → waiting-declare → released by the same PTY's next `--set-role tower` (+ cooldown)
 *   - `13 ALREADY_SCHEDULED` for any ongoing swap (the countdown is not reset); `clear-timeout` and a
 *     `failed` whose hold is gone are not ongoing
 *   - every guard failing before `/clear` cancels (nothing typed); every cancel source before `/clear`
 *   - the stall exit (120 s in `waiting-declare`, or `failed` with the hold):「立即送出」ends the hold
 *   - no late launch command after `clear-timeout`; status events carry `remainingMs`, never a host time
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('tower-new-conversation must not import electron')
})

import { NotifyHoldController, type NotifyHoldKeypress, type NotifyHoldPtyManager } from '../notify-hold'
import {
  registerTowerNewConversationHandlers,
  TOWER_CLEAR_COMMAND,
  TOWER_START_COMMAND,
  TowerNewConversationController,
  towerNewConvEligibility,
  type TowerNewConvPtyManager,
} from '../tower-new-conversation'
import type { HandlerContext } from '../remote/handler-registry'
import type { BlockedDetection, BlockedState } from '../terminal-blocked-state'
import type { HooksStatus } from '../../src/lib/hooks-status'
import {
  normalizeTowerAutoNewConversationConfig,
  TOWER_NEW_CONV_CLEAR_TIMEOUT_MS,
  TOWER_NEW_CONV_COOLDOWN_MS,
  TOWER_NEW_CONV_DECLARE_STALL_MS,
  TOWER_NEW_CONV_OUTPUT_QUIET_MS,
  TOWER_NEW_CONV_QUIET_WAIT_MAX_MS,
  TOWER_NEW_CONV_START_CONFIRM_TIMEOUT_MS,
  TOWER_NEW_CONV_STATUS_CHANNEL,
  type TowerAutoNewConversationConfig,
  type TowerNewConversationStatusEvent,
} from '../../src/types/tower-new-conversation'

const T = 'tower'
const WORKER: HandlerContext = { windowId: null, connectionId: 'conn-w', helper: { terminalId: 'worker-1', role: 'worker', towerId: T } }
const enter = (): NotifyHoldKeypress => ({ targetId: T, key: 'Enter', code: 'Enter', keyCode: 13, source: 'T0001', reason: 'submit' })

class FakePm implements TowerNewConvPtyManager, NotifyHoldPtyManager {
  alive = new Set<string>([T, 'other'])
  role = new Map<string, 'tower'>([[T, 'tower'], ['other', 'tower']])
  contract = new Map<string, number>([[T, 2], ['other', 2]])
  preset = new Map<string, string>([[T, 'claude-code']])
  hooks: HooksStatus | null = { state: 'ok', origin: 'injected', set: 2 }
  turn = new Set<string>()
  session = new Map<string, string>([[T, 'aaaaaaaa-old']])
  lastInput: number | null = null
  lastOutput: number | null = null
  created: number | null = null
  blocked = new Map<string, BlockedState>()
  menu = new Set<string>()
  declarations = new Map<string, number>([[T, 1]])
  writes: string[] = []
  failWrites = false
  isAlive(id: string) { return this.alive.has(id) }
  getTerminalRole(id: string) { return this.role.get(id) }
  getTowerContract(id: string) { return this.contract.get(id) }
  getAgentPreset(id: string) { return this.preset.get(id) }
  getHooksStatus() { return this.hooks }
  isAgentTurnActive(id: string) { return this.turn.has(id) }
  getClaudeSessionId(id: string) { return this.session.get(id) ?? null }
  getLastUserInputAt() { return this.lastInput }
  getLastOutputAt() { return this.lastOutput }
  getCreatedAt() { return this.created }
  getBlockedState(id: string) { return this.blocked.get(id) ?? null }
  getBlockedDetection(): BlockedDetection { return 'hook' }
  hasOpenQuestionMenu(id: string) { return this.menu.has(id) }
  getTowerDeclarationCount(id: string) { return this.declarations.get(id) ?? 0 }
  writeWithResult(id: string, data: string) {
    if (this.failWrites) return { ok: false, reason: 'test' }
    if (id === T) this.writes.push(data)
    return { ok: true }
  }
}

function setup(opts: { config?: Partial<TowerAutoNewConversationConfig>; canDeliver?: () => boolean } = {}) {
  const pm = new FakePm()
  const config: TowerAutoNewConversationConfig = { enabled: true, contextThresholdPct: 25, idleMinutes: 30, countdownSeconds: 60, ...opts.config }
  const lines: string[] = []
  const events: TowerNewConversationStatusEvent[] = []
  const keypresses: NotifyHoldKeypress[] = []
  let windowAnswers = true
  let hold: NotifyHoldController | null = null
  hold = new NotifyHoldController({
    getPtyManager: () => pm,
    // the window answers a keypress with its `{ auto: true }` `\r` (renderer dispatchEnter → pty:write)
    emitKeypress: (payload) => {
      keypresses.push(payload)
      if (windowAnswers) {
        pm.writeWithResult(payload.targetId, '\r')
        hold?.afterSubmitWrite(payload.targetId, '\r')
      }
      return true
    },
    logger: { log: (m) => { lines.push(m) } },
    now: () => Date.now(),
  })
  const swap = new TowerNewConversationController({
    getPtyManager: () => pm,
    getNotifyHold: () => hold,
    readConfig: () => config,
    emit: (channel, payload) => {
      expect(channel).toBe(TOWER_NEW_CONV_STATUS_CHANNEL)
      events.push(payload)
    },
    ...(opts.canDeliver ? { canDeliver: opts.canDeliver } : {}),
    logger: { log: (m) => { lines.push(m) } },
    now: () => Date.now(),
  })
  /** The user types into the Tower tab (what pty.ts does: draft state first, then the swap). */
  const userTypes = (data: string) => {
    hold!.onUserInput(T, data)
    swap.onUserInput(T)
    if (!hold!.holdUserWrite(T, data)) pm.writeWithResult(T, data)
  }
  /** A Worker's `bat-notify --submit` (text + Enter). */
  const workerNotifies = (text = 'T0001 完成') => {
    const w = hold!.interceptWrite(WORKER, T, text)
    const k = hold!.interceptKeypress(WORKER, enter())
    return { w, k }
  }
  const endTurn = () => { pm.turn.delete(T); swap.onBlockedChange(T); hold!.onBlockedChange(T) }
  const newSession = (id = 'bbbbbbbb-new') => { pm.session.set(T, id); swap.onClaudeSessionChange(T) }
  const declare = (id = T) => { pm.declarations.set(id, (pm.declarations.get(id) ?? 0) + 1); swap.onTowerRoleChange(id) }
  const last = () => events[events.length - 1]
  return { pm, config, hold, swap, lines, events, keypresses, userTypes, workerNotifies, endTurn, newSession, declare, last, setWindowAnswers: (v: boolean) => { windowAnswers = v } }
}

type Setup = ReturnType<typeof setup>

/** `--now --countdown 5` from inside the Tower's turn, through to `/clear` typed and its Enter sent. */
async function toClearing(s: Setup): Promise<void> {
  s.pm.turn.add(T)
  expect(s.swap.request(T, { now: true, countdownSeconds: 5 })).toMatchObject({ ok: true, phase: 'waiting-turn', countdownSeconds: 5, countdownSource: 'tower' })
  s.endTurn()
  expect(s.swap.getPhase(T)).toBe('countdown')
  await vi.advanceTimersByTimeAsync(5_000)
  expect(s.swap.getPhase(T)).toBe('clearing')
  await vi.advanceTimersByTimeAsync(300) // the Enter after NOTIFY_HOLD_ENTER_DELAY_MS
  expect(s.pm.writes).toEqual([TOWER_CLEAR_COMMAND, '\r'])
}

/** …then the new session, the launch command typed and taken (`user-prompt-submit`). */
async function toWaitingDeclare(s: Setup): Promise<void> {
  await toClearing(s)
  s.newSession()
  await vi.advanceTimersByTimeAsync(500 + 300)
  expect(s.pm.writes).toEqual([TOWER_CLEAR_COMMAND, '\r', TOWER_START_COMMAND, '\r'])
  s.swap.onUserPromptSubmit(T)
  expect(s.swap.getPhase(T)).toBe('waiting-declare')
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe('settings and eligibility', () => {
  it('normalizes the settings: off by default, out-of-range / non-integer values → defaults (never clamped)', () => {
    expect(normalizeTowerAutoNewConversationConfig(null)).toEqual({ enabled: false, contextThresholdPct: 25, idleMinutes: 30, countdownSeconds: 60 })
    expect(normalizeTowerAutoNewConversationConfig({
      towerAutoNewConversation: true,
      towerAutoNewConversationContextThresholdPct: 95,
      towerAutoNewConversationIdleMinutes: 1,
      towerAutoNewConversationCountdownSeconds: 600,
    })).toEqual({ enabled: true, contextThresholdPct: 95, idleMinutes: 1, countdownSeconds: 600 })
    expect(normalizeTowerAutoNewConversationConfig({
      towerAutoNewConversation: 'true',
      towerAutoNewConversationContextThresholdPct: 96,
      towerAutoNewConversationIdleMinutes: 0,
      towerAutoNewConversationCountdownSeconds: 4.5,
    })).toEqual({ enabled: false, contextThresholdPct: 25, idleMinutes: 30, countdownSeconds: 60 })
  })

  it('eligibility: contract-2 Tower, claude, hooks ok', () => {
    const pm = new FakePm()
    expect(towerNewConvEligibility(pm, T)).toBeNull()
    pm.contract.set(T, 1)
    expect(towerNewConvEligibility(pm, T)).toBe('not-contract-tower')
    pm.contract.set(T, 2)
    pm.preset.set(T, 'codex-cli')
    expect(towerNewConvEligibility(pm, T)).toBe('not-claude')
    pm.preset.set(T, 'antigravity-cli')
    expect(towerNewConvEligibility(pm, T)).toBe('not-claude')
    pm.preset.delete(T)
    pm.hooks = { state: 'n/a', reason: 'codex' }
    expect(towerNewConvEligibility(pm, T)).toBe('not-claude')
    pm.hooks = { state: 'ok', origin: 'plugin', set: 1, agent: 'antigravity' }
    expect(towerNewConvEligibility(pm, T)).toBe('not-claude')
    pm.hooks = { state: 'none', reason: 'settings-off' }
    expect(towerNewConvEligibility(pm, T)).toBe('hooks-not-ok')
    pm.hooks = null
    expect(towerNewConvEligibility(pm, T)).toBe('hooks-not-ok')
  })

  it('request refusals: DISABLED / NOT_FOUND / NOT_ELIGIBLE <reason> / INVALID_ARGS; nothing scheduled', () => {
    const off = setup({ config: { enabled: false } })
    expect(off.swap.request(T)).toMatchObject({ ok: false, code: 'DISABLED' })
    const s = setup()
    expect(s.swap.request('gone')).toMatchObject({ ok: false, code: 'NOT_FOUND' })
    s.pm.hooks = { state: 'none', reason: 'no-report' }
    expect(s.swap.request(T)).toMatchObject({ ok: false, code: 'NOT_ELIGIBLE', reason: 'hooks-not-ok' })
    s.pm.hooks = { state: 'ok', origin: 'injected', set: 2 }
    s.pm.contract.delete(T)
    expect(s.swap.request(T)).toMatchObject({ ok: false, code: 'NOT_ELIGIBLE', reason: 'not-contract-tower' })
    s.pm.contract.set(T, 2)
    expect(s.swap.request(T, { countdownSeconds: 4 })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(s.swap.request(T, { countdownSeconds: 601 })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    const noWindow = setup({ canDeliver: () => false })
    expect(noWindow.swap.request(T)).toMatchObject({ ok: false, code: 'NOT_ELIGIBLE', reason: 'no-window' })
    expect(s.swap.getPhase(T)).toBeNull()
    expect(noWindow.swap.getPhase(T)).toBeNull()
    expect(s.events).toEqual([])
  })
})

describe('the whole swap', () => {
  it('turn → countdown → /clear → new session → /control-tower → user-prompt-submit → held until the same PTY declares', async () => {
    const s = setup()
    await toClearing(s)
    // Worker notifications are held from `/clear` on (reason new-conversation), not typed
    expect(s.workerNotifies()).toEqual({ w: { ok: true, held: true }, k: { ok: true, held: true } })
    expect(s.hold.list(T)[0]).toMatchObject({ reason: 'new-conversation' })
    s.newSession()
    expect(s.swap.getPhase(T)).toBe('starting')
    await vi.advanceTimersByTimeAsync(800)
    expect(s.pm.writes).toEqual([TOWER_CLEAR_COMMAND, '\r', TOWER_START_COMMAND, '\r'])
    // the Enters are BAT's (not the user's input): the keypress payloads carry no `userInput`
    expect(s.keypresses.map(k => k.userInput)).toEqual([undefined, undefined])
    s.swap.onUserPromptSubmit(T)
    expect(s.swap.getPhase(T)).toBe('waiting-declare')
    // SessionStart / a pid change (no new declaration) / another tab's declaration do not release it
    s.newSession('cccccccc-again')
    s.swap.onTowerRoleChange(T)
    s.declare('other')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(s.swap.getPhase(T)).toBe('waiting-declare')
    expect(s.hold.count(T)).toBe(1)
    expect(s.pm.writes).not.toContain('T0001 完成')
    // the new Tower's `--set-role tower` → the hold ends and the notification goes in order
    s.declare()
    expect(s.swap.getPhase(T)).toBeNull()
    expect(s.last()).toEqual({ terminalId: T, phase: null, endReason: 'completed' })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(s.pm.writes.slice(4)).toEqual(['T0001 完成', '\r'])
    expect(s.hold.count(T)).toBe(0)
    // cooldown (monotonic): without --now → NOT_ELIGIBLE cooldown; --now skips it
    expect(s.swap.request(T)).toMatchObject({ ok: false, code: 'NOT_ELIGIBLE', reason: 'cooldown' })
    expect(s.swap.request(T, { now: true })).toMatchObject({ ok: true })
    expect(s.lines.join('\n')).not.toContain('T0001 完成')
  })

  it('the countdown status carries remainingMs / countdownSeconds / source (never a host time)', () => {
    const s = setup({ config: { countdownSeconds: 20 } })
    expect(s.swap.request(T, { now: true })).toEqual({ ok: true, terminalId: T, now: true, phase: 'countdown', countdownSeconds: 20, countdownSource: 'settings' })
    expect(s.last()).toEqual({ terminalId: T, phase: 'countdown', remainingMs: 20_000, countdownSeconds: 20, countdownSource: 'settings', now: true })
    vi.advanceTimersByTime(7_000)
    expect(s.swap.list()).toEqual([{ terminalId: T, phase: 'countdown', remainingMs: 13_000, countdownSeconds: 20, countdownSource: 'settings', now: true }])
    expect(JSON.stringify(s.events)).not.toMatch(/deadline|At"/)
  })

  it('without --now: waits until the user has not typed for idleMinutes (anchor: last input, else when the PTY was created)', () => {
    const s = setup({ config: { idleMinutes: 2 } })
    s.pm.lastInput = Date.now() - 30_000
    expect(s.swap.request(T)).toMatchObject({ ok: true, phase: 'waiting-idle', countdownSource: 'settings' })
    vi.advanceTimersByTime(89_000)
    expect(s.swap.getPhase(T)).toBe('waiting-idle')
    vi.advanceTimersByTime(1_000)
    expect(s.swap.getPhase(T)).toBe('countdown')
    const idle = setup({ config: { idleMinutes: 1 } })
    idle.pm.created = Date.now() - 120_000
    expect(idle.swap.request(T)).toMatchObject({ ok: true, phase: 'countdown' })
  })
})

describe('13 ALREADY_SCHEDULED', () => {
  it('any swap not over (waiting / countdown / after /clear) → 13, the countdown is not reset', async () => {
    const s = setup()
    expect(s.swap.request(T, { now: true, countdownSeconds: 30 })).toMatchObject({ ok: true, phase: 'countdown' })
    vi.advanceTimersByTime(10_000)
    expect(s.swap.request(T, { now: true, countdownSeconds: 30 })).toMatchObject({ ok: false, code: 'ALREADY_SCHEDULED' })
    expect(s.swap.list()[0]).toMatchObject({ remainingMs: 20_000 })
    vi.advanceTimersByTime(20_000)
    expect(s.swap.getPhase(T)).toBe('clearing')
    expect(s.swap.request(T, { now: true })).toMatchObject({ ok: false, code: 'ALREADY_SCHEDULED' })
  })

  it('13 wins over DISABLED (the setting turned off while one is scheduled)', () => {
    const s = setup()
    s.swap.request(T, { now: true })
    s.config.enabled = false
    expect(s.swap.request(T, { now: true })).toMatchObject({ ok: false, code: 'ALREADY_SCHEDULED' })
  })

  it('clear-timeout: the hold is released, nothing more is typed (even on a late session change), a new request is accepted', async () => {
    const s = setup()
    await toClearing(s)
    s.workerNotifies()
    await vi.advanceTimersByTimeAsync(TOWER_NEW_CONV_CLEAR_TIMEOUT_MS)
    expect(s.swap.getPhase(T)).toBe('clear-timeout')
    expect(s.last()).toEqual({ terminalId: T, phase: 'clear-timeout', now: true })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(s.pm.writes.slice(2)).toEqual(['T0001 完成', '\r']) // released: the queue went on
    s.newSession()
    await vi.advanceTimersByTimeAsync(5_000)
    expect(s.pm.writes).not.toContain(TOWER_START_COMMAND)
    expect(s.swap.request(T, { now: true })).toMatchObject({ ok: true })
  })

  it('failed with the hold → 13; failed whose hold is gone (clear-failed) → a new request is accepted', async () => {
    const held = setup()
    let windows = true
    const s = setup({ canDeliver: () => windows })
    await toClearing(s)
    windows = false // no window for the launch command's Enter
    s.newSession()
    await vi.advanceTimersByTimeAsync(800)
    expect(s.swap.getPhase(T)).toBe('failed')
    expect(s.last()).toEqual({ terminalId: T, phase: 'failed', now: true, failReason: 'no-window', notifyHeld: true, stalled: true })
    windows = true
    expect(s.swap.request(T, { now: true })).toMatchObject({ ok: false, code: 'ALREADY_SCHEDULED' })
    // the user started the Tower by hand: its declaration ends the swap
    s.declare()
    expect(s.last()).toEqual({ terminalId: T, phase: null, endReason: 'completed' })

    // `/clear` typed but its Enter had no receiver → failed (clear-failed), hold released
    const noReceiver = new NotifyHoldController({ getPtyManager: () => held.pm, emitKeypress: () => false, logger: { log: () => {} }, now: () => Date.now() })
    const swap = new TowerNewConversationController({
      getPtyManager: () => held.pm,
      getNotifyHold: () => noReceiver,
      readConfig: () => held.config,
      emit: (_c, p) => { held.events.push(p) },
      logger: { log: () => {} },
      now: () => Date.now(),
    })
    swap.request(T, { now: true, countdownSeconds: 5 })
    await vi.advanceTimersByTimeAsync(5_300)
    expect(swap.getPhase(T)).toBe('failed')
    expect(held.events[held.events.length - 1]).toEqual({ terminalId: T, phase: 'failed', now: true, failReason: 'clear-failed' })
    expect(noReceiver.isSwapHeld(T)).toBe(false)
    expect(swap.request(T, { now: true })).toMatchObject({ ok: true })
  })
})

describe('/clear could not be written', () => {
  it('write-failed → failed (clear-failed), the hold released, a new request accepted', async () => {
    const s = setup()
    s.swap.request(T, { now: true, countdownSeconds: 5 })
    s.pm.failWrites = true
    await vi.advanceTimersByTimeAsync(5_000)
    expect(s.last()).toEqual({ terminalId: T, phase: 'failed', now: true, failReason: 'clear-failed' })
    expect(s.hold.isSwapHeld(T)).toBe(false)
    s.pm.failWrites = false
    expect(s.swap.request(T, { now: true })).toMatchObject({ ok: true })
  })
})

describe('cancel before /clear', () => {
  const sources: Array<[string, (s: Setup) => void, string]> = [
    ['the user types in the tab', s => s.userTypes('x'), 'user-input'],
    ['the window cancel button', s => { expect(s.swap.cancel(T)).toBe(true) }, 'user-cancel'],
    ['a new turn (user-prompt-submit: a Worker notification, the user)', s => s.swap.onUserPromptSubmit(T), 'new-turn'],
    ['a new turn (turn active)', s => { s.pm.turn.add(T); s.swap.onBlockedChange(T) }, 'new-turn'],
    ['another session', s => s.newSession(), 'session-changed'],
    ['the PTY ended', s => { s.pm.alive.delete(T); s.swap.onPtyExit(T) }, 'pty-exit'],
    ['the Terminal Server recovery', s => s.swap.onServerRecovery(), 'server-recovery'],
  ]
  it.each(sources)('%s → cancelled, nothing typed', async (_name, act, reason) => {
    const s = setup()
    s.swap.request(T, { now: true, countdownSeconds: 10 })
    vi.advanceTimersByTime(3_000)
    act(s)
    expect(s.swap.getPhase(T)).toBeNull()
    expect(s.last()).toEqual({ terminalId: T, phase: null, endReason: reason })
    await vi.advanceTimersByTimeAsync(20_000)
    expect(s.pm.writes.filter(w => w === TOWER_CLEAR_COMMAND)).toEqual([])
    expect(s.hold.isSwapHeld(T)).toBe(false)
  })

  it('a mouse press / a terminal auto reply are not the user typing (pty.ts never calls onUserInput for them) — the swap goes on', () => {
    const s = setup()
    s.swap.request(T, { now: true, countdownSeconds: 10 })
    s.hold.onMousePress(T)
    expect(s.swap.getPhase(T)).toBe('countdown')
  })
})

describe('the guard before /clear: any check failing cancels (nothing is cleared)', () => {
  const guards: Array<[string, (s: Setup) => void, string]> = [
    ['the setting was turned off', s => { s.config.enabled = false }, 'settings-disabled'],
    ['no longer a contract-2 Tower', s => { s.pm.contract.set(T, 1) }, 'not-eligible'],
    ['a turn runs', s => { s.pm.turn.add(T) }, 'turn-active'],
    ['the Tower waits on a prompt (blocked)', s => { s.pm.blocked.set(T, { reason: 'permission', source: 'hook', since: Date.now() } as unknown as BlockedState) }, 'prompt'],
    ['the AskUserQuestion menu is open', s => { s.pm.menu.add(T) }, 'menu'],
    ['the input box has a draft', s => { s.hold.onUserInput(T, 'half typed') }, 'draft'],
    // BUG-265 / T1072: the PTY writing output < 5 s ago no longer cancels at once (waiting-quiet, below)
  ]
  it.each(guards)('%s', async (_name, arrange, reason) => {
    const s = setup()
    s.swap.request(T, { now: true, countdownSeconds: 10 })
    arrange(s)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(s.last()).toEqual({ terminalId: T, phase: null, endReason: reason })
    await vi.advanceTimersByTimeAsync(1_000)
    expect(s.pm.writes).not.toContain(TOWER_CLEAR_COMMAND)
    expect(s.hold.isSwapHeld(T)).toBe(false)
  })

  it('no window to send the Enter', async () => {
    let windows = true
    const s = setup({ canDeliver: () => windows })
    s.swap.request(T, { now: true, countdownSeconds: 10 })
    windows = false
    await vi.advanceTimersByTimeAsync(10_000)
    expect(s.last()).toEqual({ terminalId: T, phase: null, endReason: 'no-window' })
    expect(s.pm.writes).toEqual([])
  })
})

/**
 * BUG-265 / T1072 (U-155：A): the countdown ends while the tab still writes output (e.g. switching back to
 * it: the resize makes claude redraw) → `waiting-quiet` until 5 s of quiet (at most 30 s), the whole guard
 * again, then `/clear`; still writing → cancelled `output-active`.
 */
describe('waiting-quiet: output at the end of the countdown waits for quiet (BUG-265)', () => {
  /** `--now --countdown 10`; the tab redraws 1 s before the countdown ends. */
  async function toWaitingQuiet(s: Setup): Promise<void> {
    expect(s.swap.request(T, { now: true, countdownSeconds: 10 })).toMatchObject({ ok: true, phase: 'countdown' })
    await vi.advanceTimersByTimeAsync(9_000)
    s.pm.lastOutput = Date.now()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(s.swap.getPhase(T)).toBe('waiting-quiet')
    expect(s.pm.writes).toEqual([])
  }

  it('a redraw just before the end: waits until 5 s of quiet, then /clear (no hold before /clear)', async () => {
    const s = setup()
    await toWaitingQuiet(s)
    expect(TOWER_NEW_CONV_QUIET_WAIT_MAX_MS).toBe(30_000)
    expect(s.last()).toEqual({ terminalId: T, phase: 'waiting-quiet', remainingMs: TOWER_NEW_CONV_QUIET_WAIT_MAX_MS, now: true })
    expect(s.hold.isSwapHeld(T)).toBe(false)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(s.swap.list()).toEqual([{ terminalId: T, phase: 'waiting-quiet', remainingMs: TOWER_NEW_CONV_QUIET_WAIT_MAX_MS - 2_000, now: true }])
    await vi.advanceTimersByTimeAsync(TOWER_NEW_CONV_OUTPUT_QUIET_MS - 1 - 1_000 - 2_000)
    expect(s.swap.getPhase(T)).toBe('waiting-quiet')
    expect(s.pm.writes).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(s.swap.getPhase(T)).toBe('clearing')
    expect(s.hold.isSwapHeld(T)).toBe(true)
    await vi.advanceTimersByTimeAsync(300)
    expect(s.pm.writes).toEqual([TOWER_CLEAR_COMMAND, '\r'])
    expect(s.lines.join('\n')).toContain('[tower-new-conv] waiting-quiet ended terminal=tower result=quiet waitedMs=4000')
  })

  it('output that goes on for a while, then stops within the limit: /clear after the quiet', async () => {
    const s = setup()
    await toWaitingQuiet(s)
    for (let i = 0; i < 10; i++) {
      await vi.advanceTimersByTimeAsync(2_000)
      s.pm.lastOutput = Date.now()
    }
    expect(s.swap.getPhase(T)).toBe('waiting-quiet')
    await vi.advanceTimersByTimeAsync(TOWER_NEW_CONV_OUTPUT_QUIET_MS)
    expect(s.swap.getPhase(T)).toBe('clearing')
  })

  it('still writing at the limit → cancelled (output-active), nothing typed, no hold', async () => {
    const s = setup()
    await toWaitingQuiet(s)
    for (let i = 0; i < 20; i++) {
      await vi.advanceTimersByTimeAsync(2_000)
      if (s.swap.getPhase(T) === 'waiting-quiet') s.pm.lastOutput = Date.now()
    }
    expect(s.swap.getPhase(T)).toBeNull()
    expect(s.last()).toEqual({ terminalId: T, phase: null, endReason: 'output-active' })
    await vi.advanceTimersByTimeAsync(10_000)
    expect(s.pm.writes).toEqual([])
    expect(s.hold.isSwapHeld(T)).toBe(false)
    const text = s.lines.join('\n')
    expect(text).toContain(`[tower-new-conv] waiting-quiet terminal=tower maxMs=${TOWER_NEW_CONV_QUIET_WAIT_MAX_MS} untilQuietMs=4000`)
    expect(text).toContain(`[tower-new-conv] waiting-quiet ended terminal=tower result=timeout reason=output-active waitedMs=${TOWER_NEW_CONV_QUIET_WAIT_MAX_MS}`)
    expect(text).toContain('[tower-new-conv] ended terminal=tower phase=waiting-quiet reason=output-active')
    // a new request is accepted (not ongoing any more)
    expect(s.swap.request(T, { now: true })).toMatchObject({ ok: true })
  })

  it('13 ALREADY_SCHEDULED while waiting (the wait is not reset)', async () => {
    const s = setup()
    await toWaitingQuiet(s)
    expect(s.swap.request(T, { now: true })).toMatchObject({ ok: false, code: 'ALREADY_SCHEDULED' })
    expect(s.swap.getPhase(T)).toBe('waiting-quiet')
  })

  const cancels: Array<[string, (s: Setup) => void, string]> = [
    ['the user types in the tab', s => s.userTypes('x'), 'user-input'],
    ['the window cancel button', s => { expect(s.swap.cancel(T)).toBe(true) }, 'user-cancel'],
    ['a new turn (user-prompt-submit)', s => s.swap.onUserPromptSubmit(T), 'new-turn'],
    ['a new turn (turn active)', s => { s.pm.turn.add(T); s.swap.onBlockedChange(T) }, 'new-turn'],
    ['another session', s => s.newSession(), 'session-changed'],
    ['the PTY ended', s => { s.pm.alive.delete(T); s.swap.onPtyExit(T) }, 'pty-exit'],
    ['the Terminal Server recovery', s => s.swap.onServerRecovery(), 'server-recovery'],
    ['a prompt opens (blocked)', s => { s.pm.blocked.set(T, { reason: 'permission', source: 'hook', since: Date.now() } as unknown as BlockedState); s.swap.onBlockedChange(T) }, 'prompt'],
    ['the AskUserQuestion menu opens', s => { s.pm.menu.add(T); s.swap.onBlockedChange(T) }, 'menu'],
  ]
  it.each(cancels)('while waiting: %s → cancelled at once, nothing typed', async (_name, act, reason) => {
    const s = setup()
    await toWaitingQuiet(s)
    act(s)
    expect(s.swap.getPhase(T)).toBeNull()
    expect(s.last()).toEqual({ terminalId: T, phase: null, endReason: reason })
    await vi.advanceTimersByTimeAsync(40_000)
    expect(s.pm.writes.filter(w => w === TOWER_CLEAR_COMMAND)).toEqual([])
    expect(s.hold.isSwapHeld(T)).toBe(false)
  })

  const recheck: Array<[string, (s: Setup) => void, string]> = [
    ['a draft appears', s => { s.hold.onUserInput(T, 'half typed') }, 'draft'],
    ['the setting is turned off', s => { s.config.enabled = false }, 'settings-disabled'],
    ['no longer a contract-2 Tower', s => { s.pm.contract.set(T, 1) }, 'not-eligible'],
  ]
  it.each(recheck)('the whole guard runs again before /clear: %s → cancelled (not /clear)', async (_name, arrange, reason) => {
    const s = setup()
    await toWaitingQuiet(s)
    arrange(s)
    await vi.advanceTimersByTimeAsync(TOWER_NEW_CONV_OUTPUT_QUIET_MS)
    expect(s.last()).toEqual({ terminalId: T, phase: null, endReason: reason })
    expect(s.pm.writes).toEqual([])
    expect(s.lines.join('\n')).toContain(`waiting-quiet ended terminal=tower result=cancelled reason=${reason}`)
  })

  it('no window by the time it is quiet → cancelled (no-window)', async () => {
    let windows = true
    const s = setup({ canDeliver: () => windows })
    await toWaitingQuiet(s)
    windows = false
    await vi.advanceTimersByTimeAsync(TOWER_NEW_CONV_OUTPUT_QUIET_MS)
    expect(s.last()).toEqual({ terminalId: T, phase: null, endReason: 'no-window' })
    expect(s.pm.writes).toEqual([])
  })

  const others: Array<[string, (s: Setup) => void, string]> = [
    ['a prompt', s => { s.pm.blocked.set(T, { reason: 'permission', source: 'hook', since: Date.now() } as unknown as BlockedState) }, 'prompt'],
    ['the menu', s => { s.pm.menu.add(T) }, 'menu'],
    ['a draft', s => { s.hold.onUserInput(T, 'half typed') }, 'draft'],
    ['a turn', s => { s.pm.turn.add(T) }, 'turn-active'],
  ]
  it.each(others)('output + another failing check at the end of the countdown (%s) → cancelled at once, no waiting', async (_name, arrange, reason) => {
    const s = setup()
    s.swap.request(T, { now: true, countdownSeconds: 10 })
    arrange(s)
    await vi.advanceTimersByTimeAsync(9_000)
    s.pm.lastOutput = Date.now()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(s.events.some(e => e.phase === 'waiting-quiet')).toBe(false)
    expect(s.last()).toEqual({ terminalId: T, phase: null, endReason: reason })
  })

  it('output + no window at the end of the countdown → no-window at once', async () => {
    let windows = true
    const s = setup({ canDeliver: () => windows })
    expect(s.swap.request(T, { now: true, countdownSeconds: 10 })).toMatchObject({ ok: true })
    windows = false
    await vi.advanceTimersByTimeAsync(9_000)
    s.pm.lastOutput = Date.now()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(s.last()).toEqual({ terminalId: T, phase: null, endReason: 'no-window' })
  })
})

describe('after /clear', () => {
  it('a draft typed meanwhile: waiting-draft holds the launch command (and the notifications) until it is gone + 1 s', async () => {
    const s = setup()
    await toClearing(s)
    s.newSession()
    s.userTypes('hello')
    await vi.advanceTimersByTimeAsync(800)
    expect(s.swap.getPhase(T)).toBe('waiting-draft')
    expect(s.pm.writes).not.toContain(TOWER_START_COMMAND)
    expect(s.hold.isSwapHeld(T)).toBe(true)
    s.userTypes('\x03') // Ctrl+C clears the input box
    await vi.advanceTimersByTimeAsync(500)
    expect(s.pm.writes).not.toContain(TOWER_START_COMMAND)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(s.pm.writes.slice(-2)).toEqual([TOWER_START_COMMAND, '\r'])
    expect(s.swap.getPhase(T)).toBe('starting')
  })

  it('the user typing after /clear does not cancel (the hold stays); only a declaration releases it', async () => {
    const s = setup()
    await toWaitingDeclare(s)
    s.userTypes('x')
    expect(s.swap.getPhase(T)).toBe('waiting-declare')
    expect(s.hold.isSwapHeld(T)).toBe(true)
  })

  it('the launch command not taken in 30 s → failed (start-failed), hold kept and stalled', async () => {
    const s = setup()
    await toClearing(s)
    s.newSession()
    await vi.advanceTimersByTimeAsync(800 + TOWER_NEW_CONV_START_CONFIRM_TIMEOUT_MS)
    expect(s.last()).toEqual({ terminalId: T, phase: 'failed', now: true, failReason: 'start-failed', notifyHeld: true, stalled: true })
    expect(s.hold.isSwapHeld(T)).toBe(true)
  })

  it('the PTY ends / the recovery: the swap and its hold go', async () => {
    const s = setup()
    await toWaitingDeclare(s)
    s.swap.onServerRecovery()
    expect(s.hold.isSwapHeld(T)).toBe(false)
    expect(s.last()).toEqual({ terminalId: T, phase: null, endReason: 'server-recovery' })
  })
})

describe('the stall exit (D228: no automatic send)', () => {
  it('before stalling「立即送出」does not pass the hold; after 120 s in waiting-declare it ends it (the queue goes on)', async () => {
    const s = setup()
    await toWaitingDeclare(s)
    s.workerNotifies()
    const holdId = s.hold.list(T)[0].items[0].holdId
    expect(s.hold.sendNow(T, holdId)).toBe(1)
    await vi.advanceTimersByTimeAsync(3_000)
    expect(s.pm.writes).not.toContain('T0001 完成')
    expect(s.swap.getPhase(T)).toBe('waiting-declare')

    await vi.advanceTimersByTimeAsync(TOWER_NEW_CONV_DECLARE_STALL_MS)
    expect(s.last()).toEqual({ terminalId: T, phase: 'waiting-declare', now: true, notifyHeld: true, stalled: true })
    expect(s.events.filter(e => e.stalled)).toHaveLength(1) // told once
    // no automatic send however long it waits
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(s.pm.writes).not.toContain('T0001 完成')

    expect(s.hold.sendNow(T, holdId)).toBe(1)
    expect(s.swap.getPhase(T)).toBeNull()
    expect(s.last()).toEqual({ terminalId: T, phase: null, endReason: 'released-by-user' })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(s.pm.writes.slice(-2)).toEqual(['T0001 完成', '\r'])
    // released by the user: no cooldown was started (the Tower never declared)
    expect(s.swap.request(T)).toMatchObject({ ok: true })
  })

  it('the cancel button does not end a held swap (only「立即送出」when stalled)', async () => {
    const s = setup()
    await toWaitingDeclare(s)
    expect(s.swap.cancel(T)).toBe(false)
    expect(s.hold.isSwapHeld(T)).toBe(true)
  })
})

describe('cooldown clock', () => {
  it('30 min after a completed swap a request without --now is accepted again', async () => {
    const s = setup()
    await toWaitingDeclare(s)
    s.declare()
    expect(s.swap.request(T)).toMatchObject({ ok: false, reason: 'cooldown' })
    vi.advanceTimersByTime(TOWER_NEW_CONV_COOLDOWN_MS)
    expect(s.swap.request(T)).toMatchObject({ ok: true })
  })
})

describe('handlers', () => {
  function registered() {
    const handlers = new Map<string, (ctx: HandlerContext, ...args: unknown[]) => unknown>()
    const s = setup()
    const lines: string[] = []
    registerTowerNewConversationHandlers({
      registerHandler: (channel, handler) => { handlers.set(channel, handler) },
      getController: () => s.swap,
      logger: { log: (m) => { lines.push(m) } },
    })
    const call = (channel: string, ctx: HandlerContext, ...args: unknown[]) => handlers.get(channel)!(ctx, ...args)
    return { s, handlers, call, lines }
  }
  const TOWER_CTX: HandlerContext = { windowId: null, connectionId: 'c', helper: { terminalId: T, role: 'tower' } }
  const WINDOW: HandlerContext = { windowId: 'w1' }

  it('registers exactly the three channels', () => {
    expect([...registered().handlers.keys()].sort()).toEqual(['terminal:new-conversation', 'terminal:new-conversation-cancel', 'terminal:new-conversation-list'])
  })

  it('terminal:new-conversation: the caller\'s own tab only; a window / worker / restricted → FORBIDDEN; payload narrowed', () => {
    const { call, s } = registered()
    expect(call('terminal:new-conversation', WINDOW, {})).toMatchObject({ ok: false, code: 'FORBIDDEN' })
    expect(call('terminal:new-conversation', WORKER, {})).toMatchObject({ ok: false, code: 'FORBIDDEN' })
    expect(call('terminal:new-conversation', { windowId: null, helper: { terminalId: T, role: 'restricted' } }, {})).toMatchObject({ ok: false, code: 'FORBIDDEN' })
    expect(call('terminal:new-conversation', TOWER_CTX, { terminalId: 'other' })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(call('terminal:new-conversation', TOWER_CTX, { now: 'yes' })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(call('terminal:new-conversation', TOWER_CTX, { countdownSeconds: 4 })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(call('terminal:new-conversation', TOWER_CTX, ['x'])).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(s.swap.getPhase(T)).toBeNull()
    expect(call('terminal:new-conversation', TOWER_CTX, { now: true, countdownSeconds: 15 })).toMatchObject({ ok: true, terminalId: T, countdownSeconds: 15, countdownSource: 'tower' })
    expect(call('terminal:new-conversation', TOWER_CTX)).toMatchObject({ ok: false, code: 'ALREADY_SCHEDULED' })
  })

  it('-list / -cancel: windows only (a helper gets [] / false)', () => {
    const { call } = registered()
    call('terminal:new-conversation', TOWER_CTX, { now: true })
    expect(call('terminal:new-conversation-list', TOWER_CTX)).toEqual([])
    expect(call('terminal:new-conversation-list', WINDOW)).toHaveLength(1)
    expect(call('terminal:new-conversation-cancel', TOWER_CTX, T)).toBe(false)
    expect(call('terminal:new-conversation-cancel', WINDOW, 42)).toBe(false)
    expect(call('terminal:new-conversation-cancel', WINDOW, T)).toBe(true)
    expect(call('terminal:new-conversation-list', WINDOW)).toEqual([])
  })
})

describe('logs', () => {
  it('[tower-new-conv] / [notify-hold] swap-hold lines carry ids, phases, reasons and seconds only', async () => {
    const s = setup()
    await toWaitingDeclare(s)
    s.workerNotifies('T0001 完成 秘密內容')
    s.declare()
    const text = s.lines.join('\n')
    expect(text).toContain('[tower-new-conv] scheduled terminal=tower')
    expect(text).toContain('[notify-hold] swap-hold on terminal=tower')
    expect(text).toContain('[notify-hold] swap-hold off terminal=tower')
    expect(text).not.toContain('秘密內容')
    expect(text).not.toContain('aaaaaaaa-old')
  })
})
