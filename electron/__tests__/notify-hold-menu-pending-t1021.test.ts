// @vitest-environment node
/**
 * T1021 / BUG-250 (T1021 Q-1：A): CT wrote `menu_open` (U-116, 09:06:36), its turn ran two more tool batches, and
 * the AskUserQuestion menu opened 19 s later (the `ask-user-question` hook at 09:06:55.947). The inbox answer
 * `U-116：A` came 566 ms before that hook: no prompt, no menu record, no draft → written at once, and claude
 * took it as a queued message (`user-prompt-submit` 09:06:55.745) above the menu.
 *
 * Now a contract-2 Tower's answer is held while its menu is about to open (`menuPending`): its `U-n` in
 * `menu.ids`, `opened_at` within NOTIFY_HOLD_MENU_OPENED_BEFORE_MS before now (`menuEscDecision` with now),
 * no menu record yet, the Tower's turn running. It goes on when
 *   - the menu opens → the T0968 Esc, the redraw, then the line
 *   - the turn ends without a menu → as before (quiet, then the line)
 *   - `opened_at` gets older than NOTIFY_HOLD_MENU_OPENED_BEFORE_MS → as before
 *   - 「立即送出」
 * Unchanged: no `menu` (CT ≤ 6.3.x) / `menu: null` / another U-n / an A-n / no turn → sent at once;
 * Worker notifications are not held by it; the hint (`menuEscPreview`) shows it as `via: 'menu'`.
 */
import * as fs from 'fs'
import { createRequire } from 'module'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('notify-hold / pty-manager must not import electron')
})
vi.mock('../remote/remote-logger', () => ({
  mirrorToBatScripts: () => {},
  pickWhitelistedEnv: () => ({}),
}))

import { logger } from '../logger'
import {
  NOTIFY_HOLD_ENTER_DELAY_MS,
  NOTIFY_HOLD_MENU_OPENED_BEFORE_MS,
  NOTIFY_HOLD_QUIET_MS,
  NotifyHoldController,
  type NotifyHoldKeypress,
  type NotifyHoldPtyManager,
} from '../notify-hold'
import type { PtyManager as PtyManagerType } from '../pty-manager'
import type { HandlerContext } from '../remote/handler-registry'
import type { BlockedDetection, BlockedState } from '../terminal-blocked-state'
import type { InboxMenuInfo } from '../../src/lib/tower-inbox'

const ESC = '\x1b'
const WORKER: HandlerContext = { windowId: null, connectionId: 'conn-w', helper: { terminalId: 'worker-1', role: 'worker', towerId: 'tower' } }
/** The reported times (+08:00): `menu_open` written, the answer, the menu's hook. */
const OPENED_AT = '2026-11-30T09:06:36+08:00'
const WRITTEN = Date.parse(OPENED_AT)
const ANSWERED = Date.parse('2026-11-30T09:06:55.381+08:00')
const HOOKED = Date.parse('2026-11-30T09:06:55.947+08:00')
const MENU: InboxMenuInfo = { ids: ['U-116'], openedAt: OPENED_AT }
const ANSWER = 'U-116：A'

class FakeManager implements NotifyHoldPtyManager {
  alive = new Set<string>(['tower'])
  blocked = new Map<string, BlockedState>()
  menus = new Map<string, number>()
  turn = new Set<string>(['tower'])
  role = new Map<string, string>([['tower', 'tower']])
  contract = new Map<string, number>([['tower', 2]])
  writes: Array<[string, string]> = []
  isAlive(id: string): boolean { return this.alive.has(id) }
  getBlockedState(id: string): BlockedState | null { return this.blocked.get(id) ?? null }
  getBlockedDetection(): BlockedDetection { return 'hook' }
  writeWithResult(id: string, data: string) {
    this.writes.push([id, data])
    return { ok: true }
  }
  getTerminalRole(id: string): string | undefined { return this.role.get(id) }
  getTowerContract(id: string): number | undefined { return this.role.get(id) === 'tower' ? this.contract.get(id) : undefined }
  hasOpenQuestionMenu(id: string): boolean { return this.menus.has(id) }
  getQuestionMenuOpenedAt(id: string): number | null { return this.menus.get(id) ?? null }
  closeQuestionMenu(id: string): boolean {
    const had = this.menus.delete(id)
    if (this.blocked.get(id)?.reason === 'question') {
      this.blocked.delete(id)
      return true
    }
    return had
  }
  getLastOutputAt(): number | null { return null }
  isAgentTurnActive(id: string): boolean { return this.turn.has(id) }
}

function setup(pm: NotifyHoldPtyManager & Partial<FakeManager> = new FakeManager()) {
  const lines: string[] = []
  const keypresses: NotifyHoldKeypress[] = []
  const controller = new NotifyHoldController({
    getPtyManager: () => pm,
    emitKeypress: (payload) => { keypresses.push(payload); return true },
    logger: { log: (m) => { lines.push(m) } },
    now: () => Date.now(), // the fake timers' clock
  })
  const fake = pm as FakeManager
  /** claude's AskUserQuestion menu: the `ask-user-question` hook. */
  const menu = () => {
    fake.blocked.set('tower', { reason: 'question', since: Date.now(), event: 'ask-user-question' })
    fake.menus.set('tower', Date.now())
    controller.onBlockedChange('tower')
  }
  const endTurn = () => {
    fake.turn.delete('tower')
    controller.onBlockedChange('tower')
  }
  const escs = () => fake.writes.filter(([, d]) => d === ESC).length
  const texts = () => fake.writes.filter(([, d]) => d !== ESC).map(([, d]) => d)
  const settle = () => vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 10)
  return { pm: fake, controller, lines, keypresses, menu, endTurn, escs, texts, settle }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(ANSWERED)
})
afterEach(() => { vi.useRealTimers() })

describe('BUG-250: the answer comes before the menu opens', () => {
  it('the reported timeline: held (sent at once before the fix), the menu opens, one Esc, the redraw, then the line', async () => {
    const s = setup()
    expect(s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })).toMatchObject({ ok: true, held: true })
    expect(s.texts()).toEqual([])
    expect(s.controller.list('tower')[0]).toMatchObject({ reason: 'question' })
    expect(s.lines.some(l => l.includes('menu pending terminal=tower'))).toBe(true)
    await vi.advanceTimersByTimeAsync(HOOKED - ANSWERED)
    s.menu()
    expect(s.escs()).toBe(1)
    expect(s.lines.some(l => l.includes('menu pending ended terminal=tower') && l.includes('(the menu opened)'))).toBe(true)
    s.controller.onPtyOutput('tower', 'redraw') // claude closed the menu
    await s.settle()
    expect(s.texts()).toEqual([ANSWER])
    expect(s.escs()).toBe(1)
    expect(s.keypresses).toEqual([expect.objectContaining({ source: 'answer', userInput: true })])
  })

  it('the menu opens and the user answers it in the tab (the turn goes on): the line goes once the menu closed, not held again', async () => {
    const s = setup()
    expect(s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })).toMatchObject({ held: true })
    s.controller.onMousePress('tower') // the user clicks into the menu: no Esc for the next 2 s
    s.menu()
    expect(s.escs()).toBe(0)
    s.pm.blocked.delete('tower') // the PostToolUse hook: the menu closed; claude's turn goes on
    s.pm.menus.delete('tower')
    s.controller.onBlockedChange('tower')
    await s.settle()
    expect(s.texts()).toEqual([ANSWER])
    expect(s.escs()).toBe(0)
  })

  it('the turn ends without a menu: sent as before after the quiet wait, no Esc', async () => {
    const s = setup()
    expect(s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })).toMatchObject({ held: true })
    await vi.advanceTimersByTimeAsync(30_000)
    expect(s.texts()).toEqual([])
    s.endTurn()
    expect(s.lines.some(l => l.includes('menu pending ended') && l.includes('(the turn ended)'))).toBe(true)
    await s.settle()
    expect(s.texts()).toEqual([ANSWER])
    expect(s.escs()).toBe(0)
  })

  it('no menu NOTIFY_HOLD_MENU_OPENED_BEFORE_MS after opened_at: sent as before', async () => {
    const s = setup()
    expect(s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })).toMatchObject({ held: true })
    await vi.advanceTimersByTimeAsync(WRITTEN + NOTIFY_HOLD_MENU_OPENED_BEFORE_MS - ANSWERED - 1_000)
    expect(s.texts()).toEqual([])
    await vi.advanceTimersByTimeAsync(1_000 + 10)
    expect(s.lines.some(l => l.includes('menu pending ended') && l.includes('(menu_open too old)'))).toBe(true)
    await s.settle()
    expect(s.texts()).toEqual([ANSWER])
    expect(s.escs()).toBe(0)
  })

  it('「立即送出」releases it', async () => {
    const s = setup()
    const r = s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })
    expect(r).toMatchObject({ held: true })
    expect(s.controller.sendNow('tower')).toBe(1)
    await s.settle()
    expect(s.texts()).toEqual([ANSWER])
    expect(s.lines.some(l => l.includes('menu pending ended') && l.includes('(send-now)'))).toBe(true)
  })

  it('the same line again while it waits: not queued twice', () => {
    const s = setup()
    const first = s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })
    const again = s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })
    expect(again).toMatchObject({ ok: true, held: true, holdId: (first as { holdId: string }).holdId })
    expect(s.controller.count('tower')).toBe(1)
  })

  it('cancelled from the list: nothing is sent, the limit timer goes', async () => {
    const s = setup()
    s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })
    expect(s.controller.cancel('tower')).toBe(1)
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_MENU_OPENED_BEFORE_MS)
    expect(s.texts()).toEqual([])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('logs ids only — never the answer text', () => {
    const s = setup()
    s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })
    expect(s.lines.join('\n')).not.toContain('U-116：A')
  })
})

describe('BUG-250: unchanged cases (sent at once)', () => {
  const sentAtOnce = (opts: { menu?: InboxMenuInfo }, text = ANSWER, tune?: (pm: FakeManager) => void) => {
    const pm = new FakeManager()
    tune?.(pm)
    const s = setup(pm)
    expect(s.controller.enqueueAnswer('tower', text, opts)).toMatchObject({ ok: true, held: false })
    expect(s.texts()).toEqual([text])
    expect(s.lines.some(l => l.includes('menu pending'))).toBe(false)
  }
  it('no menu information (CT ≤ 6.3.x, an older window)', () => sentAtOnce({}))
  it('menu: null (CT declares `menu`, no menu_open)', () => sentAtOnce({ menu: null }))
  it('another U-n / an A-n', () => {
    sentAtOnce({ menu: MENU }, 'U-3：A')
    sentAtOnce({ menu: MENU }, 'A-1：完成')
  })
  it('the Tower is not in a turn (it answered and stopped before opening a menu)', () => sentAtOnce({ menu: MENU }, ANSWER, pm => pm.turn.clear()))
  it('menu_open older than NOTIFY_HOLD_MENU_OPENED_BEFORE_MS (left from an earlier menu)', () => {
    vi.setSystemTime(WRITTEN + NOTIFY_HOLD_MENU_OPENED_BEFORE_MS + 1)
    sentAtOnce({ menu: MENU })
  })
  it('not a contract-2 Tower: refused as before', () => {
    const pm = new FakeManager()
    pm.contract.set('tower', 1)
    const s = setup(pm)
    expect(s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })).toEqual({ ok: false, reason: 'not-contract-tower' })
  })
  it('a host without isAgentTurnActive: as before', () => {
    const pm = new FakeManager()
    const legacy = Object.assign(Object.create(Object.getPrototypeOf(pm)), pm) as FakeManager
    ;(legacy as { isAgentTurnActive?: unknown }).isAgentTurnActive = undefined
    const s = setup(legacy)
    expect(s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })).toMatchObject({ ok: true, held: false })
  })
  it('a Worker notification in the gap: not held by it (T0788 / T0904 rules as before)', () => {
    const s = setup()
    expect(s.controller.interceptWrite(WORKER, 'tower', 'T0001 完成')).toEqual({ ok: true }) // written at once (atomic)
    expect(s.texts()).toEqual(['T0001 完成'])
  })
})

describe('BUG-250: the hint (menuEscPreview)', () => {
  it('menu about to open: the U-n with via menu / esc; not in a turn or another menu_open: none', () => {
    const s = setup()
    expect(s.controller.menuEscPreview('tower', MENU)).toEqual({ ids: ['U-116'], via: 'menu', decision: 'esc' })
    s.pm.turn.clear()
    expect(s.controller.menuEscPreview('tower', MENU)).toEqual({ ids: [], via: null, decision: 'no-menu' })
    s.pm.turn.add('tower')
    vi.setSystemTime(WRITTEN + NOTIFY_HOLD_MENU_OPENED_BEFORE_MS + 1)
    expect(s.controller.menuEscPreview('tower', MENU)).toEqual({ ids: [], via: null, decision: 'no-menu' })
  })
  it('a permission prompt shows: no hint (no Esc to a permission dialog)', () => {
    const s = setup()
    s.pm.blocked.set('tower', { reason: 'permission', since: Date.now(), event: 'permission-request' })
    expect(s.controller.menuEscPreview('tower', MENU)).toEqual({ ids: [], via: null, decision: 'no-menu' })
  })
})

// ── the reported sequence with the real PtyManager + TerminalBlockedTracker ──

class FakePty {
  onData = vi.fn()
  onExit = vi.fn()
  kill = vi.fn()
  write = vi.fn()
  resize = vi.fn()
  pid = 0
}
const ptySpawn = vi.fn((_shell: string, _args: string[], _opts: unknown) => new FakePty())
let PtyManager: typeof PtyManagerType

beforeAll(async () => {
  const req = createRequire(path.resolve(__dirname, '..', 'pty-manager.ts'))
  const resolved = req.resolve('@lydell/node-pty')
  req.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { spawn: ptySpawn } } as unknown as NodeJS.Module
  ;({ PtyManager } = await import('../pty-manager'))
})

describe('BUG-250 end to end: real PtyManager', () => {
  let dataDir: string
  const managers: PtyManagerType[] = []

  beforeEach(() => {
    vi.spyOn(logger, 'log').mockImplementation(() => {})
    vi.spyOn(logger, 'warn').mockImplementation(() => {})
    vi.spyOn(logger, 'error').mockImplementation(() => {})
    ptySpawn.mockClear()
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 't1021-menu-'))
  })

  afterEach(() => {
    for (const manager of managers.splice(0)) manager.dispose()
    fs.rmSync(dataDir, { recursive: true, force: true })
    vi.restoreAllMocks()
  })

  it('turn running, menu_open written, the answer, 566 ms later the hook: held, Esc, the redraw, then the line', async () => {
    let hold: NotifyHoldController | null = null
    const keypresses: NotifyHoldKeypress[] = []
    const manager = new PtyManager({
      emit: vi.fn(),
      dataDir,
      helperEnv: () => ({}),
      onBlockedChange: id => hold?.onBlockedChange(id),
      onPtyOutput: (id, data) => hold?.onPtyOutput(id, data),
      onPtyExit: id => hold?.onPtyExit(id),
    })
    managers.push(manager)
    hold = new NotifyHoldController({
      getPtyManager: () => manager,
      emitKeypress: payload => { keypresses.push(payload); return true },
      logger,
      now: () => Date.now(),
    })
    expect(manager.create({ id: 'tower', cwd: os.tmpdir(), type: 'terminal', shell: '/bin/sh' })).toBe(true)
    const fake = ptySpawn.mock.results.at(-1)!.value as FakePty
    const onData = fake.onData.mock.calls[0][0] as (data: string) => void
    manager.setBlockedDetection('tower', 'hook')
    manager.setTerminalRole('tower', 'tower', undefined, 2)
    const written = () => fake.write.mock.calls.map(c => c[0] as string)

    manager.reportHookEvent('tower', 'user-prompt-submit') // the Tower's turn
    expect(manager.isAgentTurnActive('tower')).toBe(true)
    expect(hold.enqueueAnswer('tower', ANSWER, { menu: MENU })).toMatchObject({ ok: true, held: true })
    expect(written()).not.toContain(ANSWER)
    await vi.advanceTimersByTimeAsync(HOOKED - ANSWERED)
    manager.reportHookEvent('tower', 'ask-user-question')
    manager.reportHookEvent('tower', 'permission-request', 'AskUserQuestion')
    await vi.advanceTimersByTimeAsync(10)
    expect(written().filter(d => d === ESC)).toHaveLength(1)
    onData('\x1b[2J interrupted') // claude closed the menu
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 10)
    expect(written().filter(d => d === ANSWER)).toHaveLength(1)
    expect(keypresses).toEqual([expect.objectContaining({ source: 'answer', userInput: true })])
  })

  it('turn running, menu_open written, the turn stops without a menu: the line after the quiet wait', async () => {
    let hold: NotifyHoldController | null = null
    const manager = new PtyManager({
      emit: vi.fn(),
      dataDir,
      helperEnv: () => ({}),
      onBlockedChange: id => hold?.onBlockedChange(id),
      onPtyOutput: (id, data) => hold?.onPtyOutput(id, data),
      onPtyExit: id => hold?.onPtyExit(id),
    })
    managers.push(manager)
    hold = new NotifyHoldController({ getPtyManager: () => manager, emitKeypress: () => true, logger, now: () => Date.now() })
    expect(manager.create({ id: 'tower', cwd: os.tmpdir(), type: 'terminal', shell: '/bin/sh' })).toBe(true)
    const fake = ptySpawn.mock.results.at(-1)!.value as FakePty
    manager.setBlockedDetection('tower', 'hook')
    manager.setTerminalRole('tower', 'tower', undefined, 2)
    const written = () => fake.write.mock.calls.map(c => c[0] as string)
    manager.reportHookEvent('tower', 'user-prompt-submit')
    expect(hold.enqueueAnswer('tower', ANSWER, { menu: MENU })).toMatchObject({ held: true })
    await vi.advanceTimersByTimeAsync(5_000)
    manager.reportHookEvent('tower', 'stop')
    await vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 10)
    expect(written().filter(d => d === ANSWER)).toHaveLength(1)
    expect(written()).not.toContain(ESC)
  })
})
