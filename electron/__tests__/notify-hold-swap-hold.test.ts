// @vitest-environment node
/**
 * T1053: what NotifyHoldController adds for the Tower auto new conversation (notify-hold.test.ts and the
 * other notify-hold suites stay as they were):
 *   - `setSwapHold`: every helper notification and inbox answer of the tab is held (`new-conversation`),
 *     after a prompt reason in `holdReason` and `headHold` alike; an item whose text already went out
 *     still gets its Enter; off → the queue goes on in order
 *   -「立即送出」passes it only when the controller marked it stuck (`releasable`), and tells the controller
 *   - `sendSystemLine`: refused with a prompt / the menu / a draft / not a contract-2 Tower; the user's keys
 *     meanwhile wait in its atomic window and are written right after its Enter
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('notify-hold must not import electron')
})

import { NOTIFY_HOLD_ENTER_DELAY_MS, NOTIFY_HOLD_QUIET_MS, NotifyHoldController, type NotifyHoldKeypress, type NotifyHoldPtyManager } from '../notify-hold'
import type { HandlerContext } from '../remote/handler-registry'
import type { BlockedDetection, BlockedState } from '../terminal-blocked-state'

const T = 'tower'
const WORKER: HandlerContext = { windowId: null, connectionId: 'conn-w', helper: { terminalId: 'worker-1', role: 'worker', towerId: T } }
const WORKER_B: HandlerContext = { windowId: null, connectionId: 'conn-b', helper: { terminalId: 'worker-2', role: 'worker', towerId: T } }
const enter = (source: string, target = T): NotifyHoldKeypress => ({ targetId: target, key: 'Enter', code: 'Enter', keyCode: 13, source, reason: 'submit' })
const PERMISSION = { reason: 'permission', source: 'hook', since: 0 } as unknown as BlockedState

class FakePm implements NotifyHoldPtyManager {
  alive = new Set<string>([T, 'plain'])
  blocked = new Map<string, BlockedState>()
  role = new Map<string, string>([[T, 'tower']])
  contract = new Map<string, number>([[T, 2]])
  menu = new Set<string>()
  order: string[] = []
  isAlive(id: string) { return this.alive.has(id) }
  getBlockedState(id: string) { return this.blocked.get(id) ?? null }
  getBlockedDetection(): BlockedDetection { return 'hook' }
  getTerminalRole(id: string) { return this.role.get(id) }
  getTowerContract(id: string) { return this.contract.get(id) }
  hasOpenQuestionMenu(id: string) { return this.menu.has(id) }
  writeWithResult(id: string, data: string) {
    this.order.push(`${id}:${JSON.stringify(data)}`)
    return { ok: true }
  }
}

function setup() {
  const pm = new FakePm()
  const lines: string[] = []
  const keypresses: NotifyHoldKeypress[] = []
  let hold: NotifyHoldController | null = null
  hold = new NotifyHoldController({
    getPtyManager: () => pm,
    emitKeypress: (payload) => {
      keypresses.push(payload)
      pm.order.push(`${payload.targetId}:enter(${payload.source})`)
      // the window's `{ auto: true }` `\r` closes the atomic window
      hold?.afterSubmitWrite(payload.targetId, '\r')
      return true
    },
    logger: { log: (m) => { lines.push(m) } },
    now: () => Date.now(),
  })
  const notify = (ctx = WORKER, text = 'T0001 完成', target = T) => ({
    w: hold!.interceptWrite(ctx, target, text),
    k: hold!.interceptKeypress(ctx, enter(String(ctx.helper?.terminalId), target)),
  })
  const reasonOf = () => hold!.list(T)[0]?.reason
  return { pm, hold: hold!, lines, keypresses, notify, reasonOf }
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe('swap hold', () => {
  it('holds helper notifications and inbox answers (new-conversation); off → in order (FIFO)', async () => {
    const s = setup()
    s.hold.setSwapHold(T, true)
    expect(s.hold.isSwapHeld(T)).toBe(true)
    expect(s.notify(WORKER, 'A 完成')).toEqual({ w: { ok: true, held: true }, k: { ok: true, held: true } })
    expect(s.notify(WORKER_B, 'B 完成')).toEqual({ w: { ok: true, held: true }, k: { ok: true, held: true } })
    expect(s.hold.enqueueAnswer(T, 'U-1：A')).toMatchObject({ ok: true, held: true })
    expect(s.reasonOf()).toBe('new-conversation')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(s.pm.order).toEqual([])
    s.hold.setSwapHold(T, false)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS + 3 * 2 * NOTIFY_HOLD_ENTER_DELAY_MS + 100)
    expect(s.pm.order).toEqual([
      'tower:"A 完成"', 'tower:enter(worker-1)',
      'tower:"B 完成"', 'tower:enter(worker-2)',
      'tower:"U-1：A"', 'tower:enter(answer)',
    ])
  })

  it('a prompt reason comes first (holdReason and headHold alike); after the prompt: new-conversation', () => {
    const s = setup()
    s.hold.setSwapHold(T, true)
    s.pm.blocked.set(T, PERMISSION)
    s.notify()
    expect(s.lines.join('\n')).toContain('reason=permission')
    expect(s.reasonOf()).toBe('permission')
    s.pm.blocked.delete(T)
    s.hold.onBlockedChange(T)
    expect(s.reasonOf()).toBe('new-conversation')
  })

  it('an item whose text already went out still gets its Enter when the swap begins', async () => {
    const s = setup()
    s.hold.onUserInput(T, 'abc') // a draft holds the notification
    s.notify()
    expect(s.reasonOf()).toBe('draft')
    s.hold.onUserInput(T, '\x03') // Ctrl+C: the draft is gone
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS)
    expect(s.pm.order).toEqual(['tower:"T0001 完成"'])
    s.pm.blocked.set(T, PERMISSION) // a prompt shows before its Enter
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_ENTER_DELAY_MS)
    s.hold.setSwapHold(T, true)
    s.pm.blocked.delete(T)
    s.hold.onBlockedChange(T)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS)
    expect(s.pm.order).toEqual(['tower:"T0001 完成"', 'tower:enter(worker-1)'])
  })

  it('another tab is not affected', async () => {
    const s = setup()
    s.hold.setSwapHold(T, true)
    expect(s.hold.interceptWrite(WORKER, 'plain', 'x')).toBeNull()
  })

  it('「立即送出」: not past a running swap; past a stuck one (`releasable`), once, telling the controller', async () => {
    const s = setup()
    const released: string[] = []
    s.hold.onSwapHoldReleased(id => { released.push(id) })
    s.hold.setSwapHold(T, true)
    s.notify()
    expect(s.hold.sendNow(T)).toBe(1)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(s.pm.order).toEqual([])
    expect(released).toEqual([])
    s.hold.setSwapHold(T, true, { releasable: true })
    expect(s.lines.join('\n')).toContain('[notify-hold] swap-hold stalled terminal=tower')
    expect(s.hold.sendNow(T)).toBe(1)
    expect(released).toEqual([T])
    expect(s.hold.isSwapHeld(T)).toBe(false)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(s.pm.order).toEqual(['tower:"T0001 完成"', 'tower:enter(worker-1)'])
    s.hold.setSwapHold(T, false) // the controller's own release afterwards: nothing
    expect(released).toEqual([T])
    expect(s.lines.join('\n')).not.toContain('T0001 完成')
  })

  it('the PTY ending / dispose forget it', () => {
    const s = setup()
    s.hold.setSwapHold(T, true)
    s.hold.onPtyExit(T)
    expect(s.hold.isSwapHeld(T)).toBe(false)
    s.hold.setSwapHold(T, true)
    s.hold.dispose()
    expect(s.hold.isSwapHeld(T)).toBe(false)
  })
})

describe('sendSystemLine', () => {
  it('types the line, then its Enter as a held notification\'s (no userInput); not held by the swap', async () => {
    const s = setup()
    s.hold.setSwapHold(T, true)
    const sent = s.hold.sendSystemLine(T, '/clear', { reason: 'new-conversation-clear' })
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_ENTER_DELAY_MS)
    await expect(sent).resolves.toEqual({ ok: true })
    expect(s.pm.order).toEqual(['tower:"/clear"', 'tower:enter(new-conversation)'])
    expect(s.keypresses[0]).toEqual({ targetId: T, key: 'Enter', code: 'Enter', keyCode: 13, source: 'new-conversation', reason: 'new-conversation-clear' })
  })

  it('the user\'s keys while it is typed wait and follow its Enter', async () => {
    const s = setup()
    const sent = s.hold.sendSystemLine(T, '/control-tower')
    expect(s.hold.holdUserWrite(T, 'x')).toBe(true)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_ENTER_DELAY_MS)
    await sent
    expect(s.pm.order).toEqual(['tower:"/control-tower"', 'tower:enter(new-conversation)', 'tower:"x"'])
  })

  it('refused (nothing typed): a prompt, the menu, a draft, not a contract-2 Tower, a bad line, no PTY', async () => {
    const s = setup()
    s.pm.blocked.set(T, PERMISSION)
    await expect(s.hold.sendSystemLine(T, '/clear')).resolves.toEqual({ ok: false, reason: 'prompt', textWritten: false })
    s.pm.blocked.delete(T)
    s.pm.menu.add(T)
    await expect(s.hold.sendSystemLine(T, '/clear')).resolves.toEqual({ ok: false, reason: 'prompt', textWritten: false })
    s.pm.menu.delete(T)
    s.hold.onUserInput(T, 'draft')
    await expect(s.hold.sendSystemLine(T, '/clear')).resolves.toEqual({ ok: false, reason: 'draft', textWritten: false })
    await expect(s.hold.sendSystemLine('plain', '/clear')).resolves.toEqual({ ok: false, reason: 'not-contract-tower', textWritten: false })
    await expect(s.hold.sendSystemLine(T, '/clear\r')).resolves.toEqual({ ok: false, reason: 'invalid', textWritten: false })
    await expect(s.hold.sendSystemLine('gone', '/clear')).resolves.toEqual({ ok: false, reason: 'pty-not-found', textWritten: false })
    expect(s.pm.order).toEqual([])
  })

  it('a prompt between the line and its Enter: no Enter (the line was typed)', async () => {
    const s = setup()
    const sent = s.hold.sendSystemLine(T, '/clear')
    s.pm.blocked.set(T, PERMISSION)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_ENTER_DELAY_MS)
    await expect(sent).resolves.toEqual({ ok: false, reason: 'prompt', textWritten: true })
    expect(s.keypresses).toEqual([])
  })
})
