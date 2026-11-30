// @vitest-environment node
/**
 * T1022 / BUG-250 (agy): the same gap as T1021, on a contract-2 Antigravity CLI Tower — measured in the user's
 * `0.8.1-pre.9` log (2026-11-30, +08:00):
 *
 *   07:39:03.019  agy OSC `state=working` (`[turn] → started (osc working)`)
 *   07:39:44      CT writes `menu_open { ids: [U-28], opened_at: 07:39:44 }` (+ `awaiting_user` U-28)
 *   07:41:32.117  the Inbox answer `U-28：…` → `sent … reason=none` (agy took it as typed input while working)
 *   07:41:50      the Tower runs `--close-worker`, commits `_tower-state.md` (07:42:23) — still the same turn
 *   07:42:39.220  agy OSC `state=blocked:kind=question` (`ask_question`): the menu, 175 s after `opened_at`
 *   07:42:49.139  the user answers again from the Inbox → `held` → `menu esc` → 72 ms later OSC `working`
 *                 (`A1: User Skipped`) → `menu esc answered` → the line ~1 s later (T0965 / T0968 / T0993)
 *
 * T1021's `menuPending` covers agy without an agy branch: agy's turn is its OSC `working` → `idle`
 * (`isAgentTurnActive`), its menu is the OSC `kind=question` record (`hasOpenQuestionMenu`), BAT's Esc closes
 * it through agy's own next OSC state. These tests drive the real PtyManager + TerminalBlockedTracker with
 * agy's OSC 7501 sequences (`app=antigravity`, each sent twice as agy does) on an `antigravity-cli` tab and fail
 * on the commit before T1021 (the first answer is written at once).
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
} from '../notify-hold'
import type { PtyManager as PtyManagerType } from '../pty-manager'
import { AGENT_TURN_QUIET_END_MS } from '../terminal-blocked-state'
import type { InboxMenuInfo } from '../../src/lib/tower-inbox'

const ESC = '\x1b'
const osc = (payload: string) => `\x1b]7501;${payload}\x07`
/** agy writes every OSC 7501 record twice (T0993). */
const agy = (payload: string) => osc(`${payload}:app=antigravity`).repeat(2)

/** The reported times (+08:00). */
const TURN = Date.parse('2026-11-30T07:39:03.019+08:00')
const OPENED_AT = '2026-11-30T07:39:44+08:00'
const ANSWERED = Date.parse('2026-11-30T07:41:32.117+08:00')
const MENU_SHOWN = Date.parse('2026-11-30T07:42:39.220+08:00')
const MENU: InboxMenuInfo = { ids: ['U-28'], openedAt: OPENED_AT }
const ANSWER = 'U-28：A'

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

let dataDir: string
const managers: PtyManagerType[] = []

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(TURN)
  vi.spyOn(logger, 'log').mockImplementation(() => {})
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  ptySpawn.mockClear()
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 't1022-agy-'))
})

afterEach(() => {
  for (const manager of managers.splice(0)) manager.dispose()
  fs.rmSync(dataDir, { recursive: true, force: true })
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/** A contract-2 agy Tower tab (real PtyManager), its turn started by agy's OSC `working` at TURN. */
function setup() {
  let hold: NotifyHoldController | null = null
  const lines: string[] = []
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
    logger: { log: m => { lines.push(m) } },
    now: () => Date.now(),
  })
  const controller = hold
  expect(manager.create({ id: 'tower', cwd: os.tmpdir(), type: 'terminal', shell: '/bin/sh', agentPreset: 'antigravity-cli' })).toBe(true)
  const fake = ptySpawn.mock.results.at(-1)!.value as FakePty
  const onData = fake.onData.mock.calls[0][0] as (data: string) => void
  manager.setTerminalRole('tower', 'tower', 'yolo', 2)
  onData(agy('state=idle'))
  onData(agy('state=working'))
  const written = () => fake.write.mock.calls.map(c => c[0] as string)
  const escs = () => written().filter(d => d === ESC).length
  const answers = () => written().filter(d => d === ANSWER).length
  /** agy at work until `until` (ms epoch): its spinner redraws every 5 s (the turn's quiet fallback never fires). */
  const workUntil = async (until: number) => {
    while (Date.now() + 5_000 < until) {
      await vi.advanceTimersByTimeAsync(5_000)
      onData('\r⠋ Working… ')
    }
    await vi.advanceTimersByTimeAsync(Math.max(0, until - Date.now()))
  }
  /** The Esc's own 3 s wait for an answer must not pass before agy reacts: step until it is written. */
  const untilEsc = async () => {
    for (let i = 0; i < 100 && escs() === 0; i++) await vi.advanceTimersByTimeAsync(100)
  }
  const settle = () => vi.advanceTimersByTimeAsync(NOTIFY_HOLD_QUIET_MS + NOTIFY_HOLD_ENTER_DELAY_MS + 10)
  return { manager, controller, onData, lines, keypresses, written, escs, answers, workUntil, untilEsc, settle }
}

describe('BUG-250 (agy): the answer comes before agy opens its ask_question menu', () => {
  it('the reported timeline: held for 67 s of the turn (sent at once before T1021), the OSC question, one Esc, `A1: User Skipped`, then the line', async () => {
    const s = setup()
    expect(s.manager.isAgentTurnActive('tower')).toBe(true)
    await s.workUntil(ANSWERED)
    expect(s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })).toMatchObject({ ok: true, held: true })
    expect(s.answers()).toBe(0)
    expect(s.controller.list('tower')[0]).toMatchObject({ reason: 'question' })
    expect(s.lines.some(l => l.includes('menu pending terminal=tower'))).toBe(true)
    // the hint while the menu is about to open (T0971 line, T1021 `via: 'menu'`)
    expect(s.controller.menuEscPreview('tower', MENU)).toEqual({ ids: ['U-28'], via: 'menu', decision: 'esc' })

    await s.workUntil(MENU_SHOWN) // the Tower closes a Worker and commits: the same agy turn
    expect(s.manager.isAgentTurnActive('tower')).toBe(true)
    expect(s.answers()).toBe(0)
    expect(s.escs()).toBe(0)

    s.onData(agy('state=blocked:kind=question')) // ask_question
    expect(s.manager.hasOpenQuestionMenu('tower')).toBe(true)
    expect(s.lines.some(l => l.includes('menu pending ended terminal=tower') && l.includes('(the menu opened)'))).toBe(true)
    await s.untilEsc()
    expect(s.escs()).toBe(1)
    expect(s.answers()).toBe(0)

    s.onData('A1: User Skipped\r\n' + agy('state=working')) // agy closes the menu, its turn goes on
    expect(s.manager.hasOpenQuestionMenu('tower')).toBe(false)
    await s.settle()
    expect(s.answers()).toBe(1)
    expect(s.escs()).toBe(1)
    expect(s.keypresses).toEqual([expect.objectContaining({ source: 'answer', userInput: true })])
    expect(s.lines.some(l => l.includes('menu esc answered terminal=tower'))).toBe(true)
    expect(s.lines.join('\n')).not.toContain(ANSWER)
  })

  it('an agy permission prompt in the gap: held for it, no Esc to it; afterwards still held until the menu', async () => {
    const s = setup()
    await s.workUntil(ANSWERED)
    expect(s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })).toMatchObject({ held: true })
    await s.workUntil(ANSWERED + 10_000)
    s.onData(agy('state=blocked:kind=permission')) // agy asks to run a tool
    await vi.advanceTimersByTimeAsync(10_000)
    expect(s.escs()).toBe(0)
    expect(s.answers()).toBe(0)
    s.onData(agy('state=working')) // the user approved it in the tab
    await s.workUntil(MENU_SHOWN)
    expect(s.answers()).toBe(0)
    expect(s.escs()).toBe(0)
    s.onData(agy('state=blocked:kind=question'))
    await s.untilEsc()
    expect(s.escs()).toBe(1)
    s.onData('A1: User Skipped\r\n' + agy('state=working'))
    await s.settle()
    expect(s.answers()).toBe(1)
  })

  it('the menu opens and the user answers it in the agy tab: the line goes once agy moved on, not held again, no Esc', async () => {
    const s = setup()
    await s.workUntil(ANSWERED)
    expect(s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })).toMatchObject({ held: true })
    await s.workUntil(MENU_SHOWN)
    s.controller.onMousePress('tower') // the user clicks into the menu: no Esc for the next 2 s
    s.onData(agy('state=blocked:kind=question'))
    expect(s.escs()).toBe(0)
    s.onData(agy('state=working')) // the user picked an option; agy's turn goes on
    await s.settle()
    expect(s.answers()).toBe(1)
    expect(s.escs()).toBe(0)
  })

  it('agy ends the turn without a menu (OSC idle): sent as before after the quiet wait, no Esc', async () => {
    const s = setup()
    await s.workUntil(ANSWERED)
    expect(s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })).toMatchObject({ held: true })
    await s.workUntil(ANSWERED + 30_000)
    expect(s.answers()).toBe(0)
    s.onData(agy('state=idle'))
    expect(s.manager.isAgentTurnActive('tower')).toBe(false)
    expect(s.lines.some(l => l.includes('menu pending ended') && l.includes('(the turn ended)'))).toBe(true)
    await s.settle()
    expect(s.answers()).toBe(1)
    expect(s.escs()).toBe(0)
  })

  it('no menu NOTIFY_HOLD_MENU_OPENED_BEFORE_MS after opened_at: sent as before (agy wrote menu_open long before)', async () => {
    const s = setup()
    await s.workUntil(ANSWERED)
    expect(s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })).toMatchObject({ held: true })
    const limit = Date.parse(OPENED_AT) + NOTIFY_HOLD_MENU_OPENED_BEFORE_MS
    await s.workUntil(limit - 1_000)
    expect(s.answers()).toBe(0)
    await vi.advanceTimersByTimeAsync(1_000 + 10)
    expect(s.lines.some(l => l.includes('menu pending ended') && l.includes('(menu_open too old)'))).toBe(true)
    await s.settle()
    expect(s.answers()).toBe(1)
    expect(s.escs()).toBe(0)
  })

  it('an answer once opened_at is already older than the limit: written at once (unchanged)', async () => {
    const s = setup()
    await s.workUntil(Date.parse(OPENED_AT) + NOTIFY_HOLD_MENU_OPENED_BEFORE_MS + 5_000)
    expect(s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })).toMatchObject({ ok: true })
    expect(s.answers()).toBe(1)
  })

  it('agy silent for AGENT_TURN_QUIET_END_MS (known limit): the quiet fallback ends the turn, the line goes as before', async () => {
    const s = setup()
    await s.workUntil(ANSWERED)
    expect(s.controller.enqueueAnswer('tower', ANSWER, { menu: MENU })).toMatchObject({ held: true })
    await vi.advanceTimersByTimeAsync(AGENT_TURN_QUIET_END_MS + 10)
    expect(s.manager.isAgentTurnActive('tower')).toBe(false)
    await s.settle()
    expect(s.answers()).toBe(1)
  })
})
