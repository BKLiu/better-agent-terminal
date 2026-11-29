/**
 * PLAN-071 P4 / T0993: agy as a CT Tower (BAT ↔ CT contract H-2 / H-3 / H-4 (c)(d)(e), T0987; U-87: A; D558).
 *
 *   - H-4 (c): agy's OSC `kind=question` opens the menu record (`openedAt` = receipt, kept when sent again),
 *     the next other OSC state closes it; codex / claude OSC never open one
 *   - H-4 (d): a contract-2 agy Tower's answer → one Esc (T0965 / T0968 unchanged), the answer after agy's OSC
 *     moved on; `menu_open` decides as for claude; the model opening the menu again → held, no second Esc
 *   - H-4 (e): `agentMenuReady` / the `--set-role --bat-contract` answer `agentMenu: 'ok'` only for an agy tab
 *     that wrote agy's OSC; never claude / codex / without `--bat-contract`
 *   - U-87: a contract-2 agy Tower's OSC `done` msg → one turn card per turn (masked, memory only);
 *     🔴 codex / claude / an agy Worker / a non-contract-2 agy tab: never decoded, kept or logged
 *   - D558: `towerLaunchPrompt({ agent: 'antigravity' })` / `agyTowerLaunchCommand`; H-2 title; H-3 hint key
 */
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { createRequire } from 'module'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('pty-manager / terminal-blocked-state must not import electron')
})
vi.mock('../remote/remote-logger', () => ({
  mirrorToBatScripts: () => {},
  pickWhitelistedEnv: () => ({}),
}))

import { logger } from '../logger'
import type { PtyManager as PtyManagerType } from '../pty-manager'
import { TerminalBlockedTracker, type BlockedDetection, type BlockedState } from '../terminal-blocked-state'
import { NotifyHoldController, type NotifyHoldPtyManager } from '../notify-hold'
import { TowerCardStore } from '../tower-cards'
import type { SetTerminalRoleDeps } from '../terminal-role'
import { AgyTurnMessageGate, decodeAgyTurnMessage } from '../../src/lib/agy-turn-message'
import { hasAgyProgramStatus, scanProgramStatus } from '../../src/lib/codex-terminal-state'
import { agyTowerLaunchCommand, towerLaunchCommandPrefix, towerLaunchPrompt, TOWER_LAUNCH_PROMPT } from '../../src/lib/tower-launch-prompt'
import { towerTerminalTitle } from '../../src/lib/tower-terminal-title'
import { hooksStatusHint } from '../../src/lib/hooks-status'
import { isAgyLaunchCommand } from '../../src/lib/agy-install-hint'

const osc = (payload: string) => `\x1b]7501;${payload}\x07`
const b64 = (text: string) => Buffer.from(text, 'utf8').toString('base64')
const SID = '0f3c2a9e-6b1d-4c8e-9a7f-1d2e3f4a5b6c'

class FakePty {
  onData = vi.fn()
  onExit = vi.fn()
  kill = vi.fn()
  write = vi.fn()
  resize = vi.fn()
  pid = 0
}

const ptySpawn = vi.fn((_shell: string, _args: string[], _opts: unknown) => new FakePty())
const CWD = os.tmpdir()
let PtyManager: typeof PtyManagerType
let setTerminalRole: typeof import('../terminal-role').setTerminalRole

beforeAll(async () => {
  const req = createRequire(path.resolve(__dirname, '..', 'pty-manager.ts'))
  const resolved = req.resolve('@lydell/node-pty')
  req.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { spawn: ptySpawn } } as unknown as NodeJS.Module
  ;({ PtyManager } = await import('../pty-manager'))
  ;({ setTerminalRole } = await import('../terminal-role'))
})

const tmpDirs: string[] = []
const managers: PtyManagerType[] = []
const logs: string[] = []

beforeEach(() => {
  logs.length = 0
  vi.spyOn(logger, 'log').mockImplementation((...args: unknown[]) => { logs.push(args.map(String).join(' ')) })
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  ptySpawn.mockClear()
})

afterEach(() => {
  for (const manager of managers.splice(0)) manager.dispose()
  for (const dir of tmpDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
  vi.restoreAllMocks()
})

function setup(opts: { onAgyTurnMessage?: boolean } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0993-'))
  tmpDirs.push(dir)
  const fakes = new Map<string, FakePty>()
  const messages: Array<[string, string]> = []
  const manager = new PtyManager({
    emit: vi.fn(),
    dataDir: dir,
    ...(opts.onAgyTurnMessage === false ? {} : { onAgyTurnMessage: (id: string, text: string) => { messages.push([id, text]) } }),
  })
  managers.push(manager)
  const create = (id: string, agentPreset?: string) => {
    const before = ptySpawn.mock.results.length
    expect(manager.create({ id, cwd: CWD, type: 'terminal', shell: '/bin/sh', workspaceId: 'ws', ...(agentPreset ? { agentPreset } : {}) })).toBe(true)
    fakes.set(id, ptySpawn.mock.results[before].value as FakePty)
  }
  const output = (id: string, data: string) => {
    const onData = fakes.get(id)!.onData.mock.calls[0][0] as (d: string) => void
    onData(data)
  }
  const exit = (id: string) => {
    const onExit = fakes.get(id)!.onExit.mock.calls[0][0] as (e: { exitCode: number }) => void
    onExit({ exitCode: 0 })
  }
  const tower = (id: string, contract?: number) => { manager.setTerminalRole(id, 'tower', 'yolo', contract) }
  return { manager, create, output, exit, tower, messages }
}

function roleDeps(manager: PtyManagerType): SetTerminalRoleDeps {
  return {
    getPtyManager: () => manager,
    emit: () => 1,
    logger: { log: vi.fn() },
    isKnownAgent: () => false,
    agentName: () => undefined,
    mirrorToBatScripts: vi.fn(),
  }
}

describe('H-4 (c): the menu record of agy\'s OSC question (TerminalBlockedTracker)', () => {
  it('kind=question opens it at receipt, the same sequence again keeps it, the next other OSC state closes it', () => {
    let now = 1_000
    const t = new TerminalBlockedTracker(undefined, () => now)
    t.observeCodexState('a', 'blocked', 'question')
    expect(t.hasOpenQuestionMenu('a')).toBe(true)
    expect(t.questionMenuOpenedAt('a')).toBe(1_000)
    now = 2_000
    t.observeCodexState('a', 'blocked', 'question') // agy sends every sequence twice
    expect(t.questionMenuOpenedAt('a')).toBe(1_000)
    t.observeCodexState('a', 'working')
    expect(t.hasOpenQuestionMenu('a')).toBe(false)
    for (const next of [['idle'], ['clear'], ['blocked', 'permission'], ['blocked', 'input']] as const) {
      t.observeCodexState('a', 'blocked', 'question')
      expect(t.hasOpenQuestionMenu('a')).toBe(true)
      t.observeCodexState('a', next[0], next[1])
      expect(t.hasOpenQuestionMenu('a')).toBe(false)
    }
  })

  it('BAT\'s own Esc closes the record but not the OSC `question` (agy\'s OSC clears it); a PTY end drops it', () => {
    const t = new TerminalBlockedTracker()
    t.observeCodexState('a', 'blocked', 'question')
    expect(t.closeQuestionMenu('a', 'BAT Esc')).toBe(true)
    expect(t.hasOpenQuestionMenu('a')).toBe(false)
    expect(t.get('a')).toMatchObject({ reason: 'question', source: 'osc' })
    t.observeCodexState('a', 'blocked', 'question')
    t.clearStarted('a')
    expect(t.hasOpenQuestionMenu('a')).toBe(false)
  })

  it('🔴 codex / claude OSC (`input`) never open a menu record; a hook tab ignores OSC', () => {
    const t = new TerminalBlockedTracker()
    t.observeCodexState('x', 'blocked', 'input')
    expect(t.hasOpenQuestionMenu('x')).toBe(false)
    t.setDetection('h', 'hook')
    t.report('h', 'ask-user-question')
    expect(t.hasOpenQuestionMenu('h')).toBe(true)
    expect(t.observeCodexState('h', 'working')).toBe('ignored')
    expect(t.hasOpenQuestionMenu('h')).toBe(true) // a claude hook menu is ended by its hooks only
  })
})

describe('H-4 (d): the menu Esc for a contract-2 agy Tower (NotifyHoldController, unchanged rules)', () => {
  class FakeManager implements NotifyHoldPtyManager {
    tracker = new TerminalBlockedTracker()
    writes: string[] = []
    contract: number | undefined = 2
    isAlive(): boolean { return true }
    getBlockedState(id: string): BlockedState | null { return this.tracker.get(id) }
    getBlockedDetection(): BlockedDetection { return 'osc' }
    writeWithResult(_id: string, data: string) { this.writes.push(data); return { ok: true } }
    getTerminalRole(): string | undefined { return 'tower' }
    getTowerContract(): number | undefined { return this.contract }
    hasOpenQuestionMenu(id: string): boolean { return this.tracker.hasOpenQuestionMenu(id) }
    getQuestionMenuOpenedAt(id: string): number | null { return this.tracker.questionMenuOpenedAt(id) }
    closeQuestionMenu(id: string, cause: string): boolean { return this.tracker.closeQuestionMenu(id, cause) }
    getLastOutputAt(): number | null { return null }
  }

  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  function harness(contract: number | undefined = 2) {
    const pm = new FakeManager()
    pm.contract = contract
    const controller = new NotifyHoldController({ getPtyManager: () => pm, emitKeypress: () => true, logger: { log: () => {} }, now: () => Date.now() })
    const agy = (state: 'working' | 'idle' | 'blocked', reason?: 'question' | 'permission') => {
      pm.tracker.observeCodexState('tower', state, reason)
      controller.onBlockedChange('tower')
    }
    // the Esc's own 3 s wait for an answer (NOTIFY_HOLD_MENU_ESC_MAX_MS) must not pass before the output
    const untilWritten = async () => {
      for (let i = 0; i < 100 && pm.writes.length === 0; i++) await vi.advanceTimersByTimeAsync(100)
    }
    return { pm, controller, agy, untilWritten }
  }

  it('one Esc; agy answers (output) and goes on (`working`): the answer is sent; never a second Esc', async () => {
    const { pm, controller, agy, untilWritten } = harness()
    agy('blocked', 'question')
    expect(controller.enqueueAnswer('tower', 'U-1：A')).toMatchObject({ ok: true, held: true })
    await untilWritten()
    expect(pm.writes).toEqual(['\x1b'])
    controller.onPtyOutput('tower', 'menu closed')
    expect(pm.tracker.hasOpenQuestionMenu('tower')).toBe(false)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(pm.writes).toEqual(['\x1b'])
    agy('working') // `A1: User Skipped` — the turn goes on
    await vi.advanceTimersByTimeAsync(10_000)
    expect(pm.writes).toContain('U-1：A')
    expect(pm.writes.filter(w => w === '\x1b')).toHaveLength(1)
    controller.dispose()
  })

  it('Esc with no effect (no output): held, no second Esc; the model opening the menu again: still held', async () => {
    const { pm, controller, agy } = harness()
    agy('blocked', 'question')
    controller.enqueueAnswer('tower', 'U-1：A')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(pm.writes).toEqual(['\x1b'])
    agy('working')
    agy('blocked', 'question') // the model opened another menu
    await vi.advanceTimersByTimeAsync(30_000)
    expect(pm.writes).toEqual(['\x1b'])
    agy('idle')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(pm.writes).toContain('U-1：A')
    controller.dispose()
  })

  it('T0968 `menu_open`: an answer to another menu waits (no Esc); one to this menu (opened_at near the record) gets it', async () => {
    const { pm, controller, agy } = harness()
    agy('blocked', 'question')
    const openedAt = new Date(pm.tracker.questionMenuOpenedAt('tower')!).toISOString()
    controller.enqueueAnswer('tower', 'U-2：B', { menu: { ids: ['U-1'], openedAt } as never })
    await vi.advanceTimersByTimeAsync(10_000)
    expect(pm.writes).toEqual([])
    expect(controller.menuEscPreview('tower', { ids: ['U-1'], openedAt } as never)).toMatchObject({ via: 'question', ids: ['U-1'] })
    controller.dispose()
    const second = harness()
    second.agy('blocked', 'question')
    const at = new Date(second.pm.tracker.questionMenuOpenedAt('tower')!).toISOString()
    second.controller.enqueueAnswer('tower', 'U-1：A', { menu: { ids: ['U-1'], openedAt: at } as never })
    await vi.advanceTimersByTimeAsync(10_000)
    expect(second.pm.writes).toEqual(['\x1b'])
    second.controller.dispose()
  })

  it('🔴 not a contract-2 Tower / a permission prompt: no Esc', async () => {
    const old = harness(1)
    old.agy('blocked', 'question')
    old.controller.enqueueAnswer('tower', 'U-1：A')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(old.pm.writes.filter(w => w === '\x1b')).toHaveLength(0)
    old.controller.dispose()
    const perm = harness()
    perm.agy('blocked', 'permission')
    perm.controller.enqueueAnswer('tower', 'U-1：A')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(perm.pm.writes).toEqual([])
    perm.controller.dispose()
  })
})

describe('H-4 (e): agentMenuReady and the --set-role answer', () => {
  it('an agy tab: false before its first agy OSC, true after (live); claude / codex / a shell tab never', () => {
    const h = setup()
    h.create('a', 'antigravity-cli')
    h.create('c', 'claude-cli')
    h.create('x', 'codex-cli')
    h.create('s')
    expect(h.manager.agentMenuReady('a')).toBe(false)
    h.output('a', osc('state=idle:app=antigravity'))
    expect(h.manager.agentMenuReady('a')).toBe(true)
    h.output('c', osc('state=idle:app=claude-code'))
    h.output('x', osc('state=idle:app=codex'))
    h.output('s', osc('state=idle:app=antigravity')) // agy typed in a shell: no agy preset (CT: no line)
    expect(h.manager.agentMenuReady('c')).toBe(false)
    expect(h.manager.agentMenuReady('x')).toBe(false)
    expect(h.manager.agentMenuReady('s')).toBe(false)
    // an agy tab that saw only codex's sequence: not agy's OSC
    h.create('b', 'antigravity-cli')
    h.output('b', osc('state=idle:app=codex'))
    expect(h.manager.agentMenuReady('b')).toBe(false)
    h.exit('a')
    expect(h.manager.agentMenuReady('a')).toBe(false)
  })

  it('answer: `agentMenu: \'ok\'` with --bat-contract for a ready agy tab; absent without it / for claude', async () => {
    const h = setup()
    h.create('a', 'antigravity-cli')
    h.output('a', osc('state=idle:app=antigravity'))
    h.manager.reportAgyHookEvent('a', 'session-start', SID, 1) // a plugin report: no 2 s wait
    const withContract = await setTerminalRole({ terminalId: 'a', role: 'tower', mode: 'yolo', batContract: 2, agent: 'antigravity' }, roleDeps(h.manager))
    expect(withContract).toMatchObject({ ok: true, towerContract: 2, batContract: 2, hooksStatus: { state: 'ok', origin: 'plugin' }, agentMenu: 'ok' })
    const without = await setTerminalRole({ terminalId: 'a', role: 'tower', mode: 'yolo' }, roleDeps(h.manager))
    expect(without).not.toHaveProperty('agentMenu')
    expect(without).not.toHaveProperty('hooksStatus')
    h.create('c', 'claude-cli')
    h.manager.acceptHookOrigin('c', undefined, 2)
    h.output('c', osc('state=idle:app=antigravity'))
    const claude = await setTerminalRole({ terminalId: 'c', role: 'tower', batContract: 2 }, roleDeps(h.manager))
    expect(claude).toMatchObject({ ok: true, towerContract: 2 })
    expect(claude).not.toHaveProperty('agentMenu')
  })

  it('an agy tab without agy OSC yet: no agentMenu (after the hooks wait)', async () => {
    const h = setup()
    h.create('a', 'antigravity-cli')
    h.manager.reportAgyHookEvent('a', 'session-start', SID, 1)
    const r = await setTerminalRole({ terminalId: 'a', role: 'tower', batContract: 2 }, roleDeps(h.manager))
    expect(r).toMatchObject({ ok: true, towerContract: 2 })
    expect(r).not.toHaveProperty('agentMenu')
  })

  it('hasAgyProgramStatus (the replay): only an `app=antigravity` record', () => {
    expect(hasAgyProgramStatus(`x${osc('state=working:app=antigravity')}y`)).toBe(true)
    expect(hasAgyProgramStatus(osc('state=working:app=codex') + osc('state=idle:app=claude-code') + osc('state=idle'))).toBe(false)
    expect(hasAgyProgramStatus('plain')).toBe(false)
  })
})

describe('U-87: the turn card of a contract-2 agy Tower (OSC done msg)', () => {
  const TEXT = '完成：T0993 已收單。\nNext: U-1'

  it('one card per turn: done sent twice, done → idle while typing; a new turn (working) makes another', () => {
    const h = setup()
    h.create('a', 'antigravity-cli')
    h.tower('a', 2)
    const done = osc(`state=done:app=antigravity:msg=${b64(TEXT)}`)
    h.output('a', osc('state=working:app=antigravity') + osc('state=working:app=antigravity'))
    h.output('a', done + done)
    expect(h.messages).toEqual([['a', TEXT]])
    h.output('a', done + osc('state=idle:app=antigravity') + done + osc('state=idle:app=antigravity'))
    expect(h.messages).toHaveLength(1)
    h.output('a', osc('state=working:app=antigravity') + done)
    expect(h.messages).toEqual([['a', TEXT], ['a', TEXT]])
    // another message without a working in between is a new card too
    h.output('a', osc(`state=done:app=antigravity:msg=${b64('second')}`))
    expect(h.messages.at(-1)).toEqual(['a', 'second'])
    // split across chunks
    const split = osc('state=working:app=antigravity') + osc(`state=done:app=antigravity:msg=${b64('third')}`)
    h.output('a', split.slice(0, 30))
    h.output('a', split.slice(30))
    expect(h.messages.at(-1)).toEqual(['a', 'third'])
    expect(logs.join('\n')).not.toContain(TEXT)
  })

  it('🔴 never read for codex / claude / an agy Worker / a non-contract-2 agy tab / agy blocked', () => {
    const h = setup()
    const msg = `msg=${b64(TEXT)}`
    h.create('x', 'codex-cli')
    h.tower('x', 2)
    h.output('x', osc('state=working:app=codex') + osc(`state=done:app=codex:${msg}`))
    h.create('c', 'claude-cli')
    h.tower('c', 2)
    h.output('c', osc('state=working:app=claude-code') + osc(`state=done:app=claude-code:${msg}`))
    h.create('w', 'antigravity-cli') // a Worker (no role)
    h.output('w', osc('state=working:app=antigravity') + osc(`state=done:app=antigravity:${msg}`))
    h.create('o', 'antigravity-cli') // a Tower of contract 1
    h.tower('o', 1)
    h.output('o', osc('state=working:app=antigravity') + osc(`state=done:app=antigravity:${msg}`))
    h.create('n', 'antigravity-cli') // a Tower without --bat-contract
    h.tower('n')
    h.output('n', osc(`state=done:app=antigravity:${msg}`))
    h.create('a', 'antigravity-cli')
    h.tower('a', 2)
    h.output('a', osc(`state=blocked:kind=question:app=antigravity:${msg}`))
    expect(h.messages).toEqual([])
    expect(logs.filter(line => line.includes('[agy-turn]'))).toEqual([])
    expect(logs.join('\n')).not.toContain(TEXT)
    expect(logs.join('\n')).not.toContain(b64(TEXT))
  })

  it('without a listener the msg is not read; an undecodable msg logs its length only', () => {
    const none = setup({ onAgyTurnMessage: false })
    none.create('a', 'antigravity-cli')
    none.tower('a', 2)
    none.output('a', osc('state=done:app=antigravity:msg=!!!notbase64'))
    expect(logs.filter(line => line.includes('[agy-turn]'))).toEqual([])
    const h = setup()
    h.create('a', 'antigravity-cli')
    h.tower('a', 2)
    h.output('a', osc('state=done:app=antigravity:msg=!!!notbase64'))
    expect(h.messages).toEqual([])
    expect(logs.filter(line => line.includes('[agy-turn]'))).toEqual([`[agy-turn] terminal=a done message not decoded (length=${'!!!notbase64'.length})`])
  })

  it('the PTY ending forgets the turn (a restarted agy\'s same message is a card again)', () => {
    const h = setup()
    h.create('a', 'antigravity-cli')
    h.tower('a', 2)
    const done = osc(`state=done:app=antigravity:msg=${b64('same')}`)
    h.output('a', done)
    h.exit('a')
    h.create('a', 'antigravity-cli')
    h.tower('a', 2)
    h.output('a', done)
    expect(h.messages).toEqual([['a', 'same'], ['a', 'same']])
  })

  it('scanProgramStatus hands the done msg only when asked; the events are unchanged', () => {
    const text = osc(`state=done:app=antigravity:msg=${b64('x')}`) + osc(`state=done:app=codex:msg=${b64('y')}`)
    const plain = scanProgramStatus(text)
    const records: unknown[] = []
    const asked = scanProgramStatus(text, { onAgy: r => { records.push(r) }, agyDoneMessages: true })
    expect(asked.events).toEqual(plain.events)
    expect(records).toEqual([{ index: 0, doneMessage: b64('x') }])
    const notAsked: unknown[] = []
    scanProgramStatus(text, { onAgy: r => { notAsked.push(r) } })
    expect(notAsked).toEqual([{ index: 0 }])
  })

  it('TowerCardStore.offerAgyTurnMessage: contract-2 Tower only, masked, source osc; others dropped silently', () => {
    const lines: string[] = []
    const roles = new Map<string, [string | undefined, number | undefined]>([['a', ['tower', 2]], ['o', ['tower', 1]], ['w', [undefined, undefined]]])
    const store = new TowerCardStore({
      getTerminalRole: id => roles.get(id)?.[0],
      getTowerContract: id => roles.get(id)?.[1],
      getAgySessionId: () => SID,
      knownSecrets: () => ['sekret-token-value'],
      logger: { log: (...args: unknown[]) => { lines.push(args.map(String).join(' ')) } },
    })
    expect(store.offerAgyTurnMessage('a', 'done with sekret-token-value')).toBe('added')
    const entry = store.list(['a'])[0]
    expect(JSON.stringify(entry)).not.toContain('sekret-token-value')
    expect(JSON.stringify(entry)).toContain('"source":"osc"')
    expect(store.offerAgyTurnMessage('a', 'done with sekret-token-value')).toBe('duplicate')
    expect(store.offerAgyTurnMessage('o', 'x')).toBe('not-tower')
    expect(store.offerAgyTurnMessage('w', 'x')).toBe('not-tower')
    expect(lines.filter(line => line.includes('terminal=o') || line.includes('terminal=w'))).toEqual([])
    expect(lines.join('\n')).not.toContain('done with')
  })
})

describe('decodeAgyTurnMessage / AgyTurnMessageGate', () => {
  it('UTF-8 base64 (standard / url-safe / unpadded); not base64, empty, not UTF-8, too long → null', () => {
    expect(decodeAgyTurnMessage(b64('塔台 ✓ done'))).toBe('塔台 ✓ done')
    expect(decodeAgyTurnMessage(b64('??>>').replace(/\+/g, '-').replace(/\//g, '_'))).toBe('??>>')
    expect(decodeAgyTurnMessage(b64('ab').replace(/=+$/, ''))).toBe('ab')
    for (const bad of ['', '!!!', 'a=b', b64('   '), Buffer.from([0xff, 0xfe]).toString('base64'), 'A'.repeat(8193)]) {
      expect(decodeAgyTurnMessage(bad)).toBeNull()
    }
  })

  it('the gate: first done; same again without working → no; working → yes; another text → yes', () => {
    const g = new AgyTurnMessageGate()
    expect(g.accept('a', 'x')).toBe(true)
    expect(g.accept('a', 'x')).toBe(false)
    g.noteState('a', 'idle')
    expect(g.accept('a', 'x')).toBe(false)
    g.noteState('a', 'working')
    expect(g.accept('a', 'x')).toBe(true)
    expect(g.accept('a', 'y')).toBe(true)
    g.clear('a')
    expect(g.accept('a', 'y')).toBe(true)
  })
})

describe('D558: the launch prompt of an agy Tower tab; H-2 title; H-3 hint', () => {
  const base = { launchRole: 'tower' as const, resume: false, customArgs: '' }

  it('agy: `-i "<prompt>"` per shell; resume / agy\'s conversation flags / not a tower → nothing', () => {
    // quoteArgForShell leaves `/control-tower` bare in every shell (no character needs quoting) — same as claude's
    for (const shellFamily of ['pwsh', 'posix', 'cmd'] as const) {
      expect(towerLaunchPrompt({ ...base, shellFamily, agent: 'antigravity' })).toEqual({ arg: `-i ${TOWER_LAUNCH_PROMPT}`, reason: 'tower' })
    }
    expect(towerLaunchPrompt({ ...base, resume: true, shellFamily: 'posix', agent: 'antigravity' })).toEqual({ arg: null, reason: 'resume' })
    for (const args of ['--conversation=x', '--conversation x', '-r', '--resume', '-c', '--continue', '--mode plan -c']) {
      expect(towerLaunchPrompt({ ...base, customArgs: args, shellFamily: 'posix', agent: 'antigravity' })).toEqual({ arg: null, reason: 'user-args' })
    }
    // claude's resume flags are claude's: `--mode plan` is not a conversation flag for agy
    expect(towerLaunchPrompt({ ...base, customArgs: '--mode plan', shellFamily: 'posix', agent: 'antigravity' }).arg).not.toBeNull()
    expect(towerLaunchPrompt({ ...base, launchRole: undefined, shellFamily: 'posix', agent: 'antigravity' })).toEqual({ arg: null, reason: 'not-tower' })
  })

  it('🔴 claude (no agent) is byte-for-byte as before', () => {
    expect(towerLaunchPrompt({ ...base, shellFamily: 'posix' })).toEqual({ arg: TOWER_LAUNCH_PROMPT, reason: 'tower' })
    expect(towerLaunchPrompt({ ...base, shellFamily: 'posix', agent: 'claude' })).toEqual({ arg: TOWER_LAUNCH_PROMPT, reason: 'tower' })
    expect(towerLaunchPrompt({ ...base, customArgs: '-c', shellFamily: 'posix' })).toEqual({ arg: null, reason: 'user-args' })
  })

  it('agyTowerLaunchCommand: appended last; Git Bash prefix in front; nothing → unchanged', () => {
    const decision = towerLaunchPrompt({ ...base, shellFamily: 'posix', agent: 'antigravity' })
    expect(agyTowerLaunchCommand('agy --mode plan', decision, '/bin/bash')).toBe(`agy --mode plan -i ${TOWER_LAUNCH_PROMPT}`)
    const gitBash = 'C:\\Program Files\\Git\\bin\\bash.exe'
    const prefix = towerLaunchCommandPrefix(decision, gitBash)
    expect(prefix).toMatch(/^MSYS2_ARG_CONV_EXCL=/)
    const command = agyTowerLaunchCommand('agy', decision, gitBash)
    expect(command).toBe(`${prefix} agy -i ${TOWER_LAUNCH_PROMPT}`)
    expect(isAgyLaunchCommand(`${command}\r`)).toBe(true) // the install hint still watches it
    expect(agyTowerLaunchCommand('agy -c', { arg: null, reason: 'user-args' }, gitBash)).toBe('agy -c')
  })

  it('H-2: an agy tab\'s Tower title; H-3: the agy plugin-outdated hint key (claude\'s unchanged)', () => {
    expect(towerTerminalTitle({ agentPreset: 'antigravity-cli' })).toBe('Antigravity CLI · Tower')
    expect(towerTerminalTitle({ ptyAgent: 'antigravity-cli' })).toBe('Antigravity CLI · Tower')
    expect(towerTerminalTitle({ agentPreset: 'claude-cli' })).toBe('Claude CLI · Tower')
    expect(hooksStatusHint({ state: 'ok', origin: 'plugin', set: 1, reason: 'plugin-outdated', agent: 'antigravity' })?.key).toBe('hooksStatus.reason.agy-plugin-outdated')
    expect(hooksStatusHint({ state: 'ok', origin: 'plugin', set: 1, reason: 'plugin-outdated' })?.key).toBe('hooksStatus.reason.plugin-outdated')
  })
})
