// @vitest-environment node
/**
 * BUG-263 / T1068: a Worker BAT dispatched (helper `terminal:create-agent-command` / `create-with-command`, the
 * panel's `terminal:panel-dispatch`) keeps its agent preset and CT dispatch flags after BAT reopens with the
 * Terminal Server still running:
 *
 *   - main records them itself (`PtyManager.markDispatchedWorker` → `getWorkerLaunch`, with the PTY's pid) in
 *     `worker-launches.json` (`WorkerLaunchPersistence`); never a window's create, a renderer tab or a request
 *   - the next main process puts them back only onto the same process (on the Terminal Server's list, registered
 *     from it, same pid), each only where the PTY has none — so `isYoloTerminal` / `whoami` `yolo` / the usage-limit
 *     scheduler, the queries' `agent` / `agentKind` (a codex Worker too), agy OSC 7501 / plugin reports and the
 *     recovery rebuild's env work as before BAT reopened
 *   - 🔴 unchanged: an old userData without the store (T1067 query fallback), a PTY this process created, ⏻ restart,
 *     non-Worker tabs, `--close-worker` ownership (`withSavedWorkerOwnership`), `pty:create` payloads (never trusted)
 *
 * Two real PtyManagers (process A dispatches, process B reattaches) against a fake Terminal Server and the fake
 * node-pty seeding of the other suites; both persist into the same temp userData.
 */
import type { ChildProcess } from 'child_process'
import { EventEmitter } from 'events'
import * as fs from 'fs'
import { createRequire } from 'module'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('terminal-command-handlers / pty-manager / worker-launch-persistence must not import electron')
})
vi.mock('../remote/remote-logger', () => ({
  mirrorToBatScripts: () => {},
  pickWhitelistedEnv: () => ({}),
}))
vi.mock('../claude-runtime-router', async (importOriginal) => {
  const original = await importOriginal<typeof import('../claude-runtime-router')>()
  return { ...original, getRuntimeSettingsSnapshot: () => ({ ...original.getRuntimeSettingsSnapshot(), mode: 'embedded' as const }) }
})

import { logger } from '../logger'
import type { PtyManager as PtyManagerType } from '../pty-manager'
import type { HandlerContext } from '../remote/handler-registry'
import { registerTerminalQueryHandlers, type SavedTabInfo, type TerminalQueryHandlers } from '../terminal-query-handlers'
import { PANEL_DISPATCH_CHANNEL, createAgentPromptCommandBuilder, registerTerminalCommandHandlers } from '../terminal-command-handlers'
import { savedWorkerOwnership, withSavedWorkerOwnership } from '../worker-ownership'
import {
  WORKER_LAUNCH_STORE_FILE,
  WorkerLaunchPersistence,
  decideWorkerLaunchRestore,
  readWorkerLaunchStore,
  writeWorkerLaunchStore,
} from '../worker-launch-persistence'

class FakePty {
  onData = vi.fn()
  onExit = vi.fn()
  kill = vi.fn()
  write = vi.fn()
  resize = vi.fn()
  pid = 0
}

class FakeServer extends EventEmitter {
  connected = true
  sent: Array<{ type: string; id?: string; env?: Record<string, string> }> = []
  send = (msg: { type: string; id?: string; env?: Record<string, string> }) => { this.sent.push(msg); return true }
  reply(msg: unknown): void { this.emit('message', msg) }
  created(id: string, pid: number): void { this.reply({ type: 'pty:created', id, pid }) }
}

const ptySpawn = vi.fn((_shell: string, _args: string[], _opts: unknown) => new FakePty())
const CWD = os.tmpdir()
const TAB = { cwd: CWD, type: 'terminal' as const, shell: '/bin/sh' }
const WS = 'ws-1'
const osc = (payload: string) => `\x1b]7501;${payload}\x07`
let PtyManager: typeof PtyManagerType

beforeAll(async () => {
  const req = createRequire(path.resolve(__dirname, '..', 'pty-manager.ts'))
  const resolved = req.resolve('@lydell/node-pty')
  req.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { spawn: ptySpawn } } as unknown as NodeJS.Module
  ;({ PtyManager } = await import('../pty-manager'))
})

const managers: PtyManagerType[] = []
const queries: TerminalQueryHandlers[] = []
const dirs: string[] = []
let savedEnv: Record<string, string | undefined> = {}

beforeEach(() => {
  vi.spyOn(logger, 'log').mockImplementation(() => {})
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  ptySpawn.mockClear()
  // this suite may run inside a BAT Worker tab: no inherited CT mode / tower
  savedEnv = { BAT_TOWER_TERMINAL_ID: process.env.BAT_TOWER_TERMINAL_ID, CT_MODE: process.env.CT_MODE, CT_INTERACTIVE: process.env.CT_INTERACTIVE }
  delete process.env.BAT_TOWER_TERMINAL_ID
  delete process.env.CT_MODE
  delete process.env.CT_INTERACTIVE
})

afterEach(() => {
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  for (const q of queries.splice(0)) q.dispose()
  for (const manager of managers.splice(0)) manager.dispose()
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
  vi.restoreAllMocks()
})

const silent = { log: () => {}, warn: () => {} }

function userData(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't1068-'))
  dirs.push(dir)
  return dir
}

const batMcpLaunchArgs = (request: { agentId: string; sessionName?: string }) => {
  if (request.agentId === 'claude-cli') return { injected: true as const, kind: 'claude' as const, args: `'--name=${request.sessionName}'`, mcp: true, hooks: true }
  if (request.agentId === 'codex-cli') return { injected: true as const, kind: 'codex' as const, args: `-c 'mcp_servers.bat.command=node'`, mcp: true, hooks: false }
  return { injected: false as const, reason: 'not a claude / codex tab' }
}

/**
 * One BAT main process on `dir` (userData): a PtyManager connected to a fake Terminal Server, wired to a
 * `WorkerLaunchPersistence` the way main.ts wires it (load at start; settle on the PTY list / no server; persist on
 * a launch change, a PTY exit, the recovery), with the command and query handlers.
 */
function batProcess(dir: string, opts: { saved?: Map<string, SavedTabInfo>; hostPlatform?: NodeJS.Platform } = {}) {
  let persistence: WorkerLaunchPersistence | null = null
  const manager: PtyManagerType = new PtyManager({
    emit: vi.fn(),
    dataDir: dir,
    hostPlatform: opts.hostPlatform ?? 'linux',
    onWorkerLaunchChange: () => persistence?.persist(),
    onPtyExit: () => persistence?.persist(),
    onServerRecovery: () => persistence?.persist(),
    onSurvivingPtys: ids => { const alive = new Set(ids); persistence?.settle(id => alive.has(id), 'Terminal Server PTY list') },
  })
  managers.push(manager)
  persistence = new WorkerLaunchPersistence({ getPtyManager: () => manager, log: silent })
  persistence.load(path.join(dir, WORKER_LAUNCH_STORE_FILE))
  const server = new FakeServer()
  manager.setServerProcess(server as unknown as ChildProcess)
  const handlers = new Map<string, (ctx: HandlerContext, ...args: unknown[]) => unknown>()
  const register = (channel: string, fn: (ctx: HandlerContext, ...args: unknown[]) => unknown) => { handlers.set(channel, fn) }
  registerTerminalCommandHandlers({
    registerHandler: register,
    getPtyManager: () => manager,
    getAllWindows: () => [],
    readPersistedSettingsSync: () => null,
    buildAgentPromptCommand: createAgentPromptCommandBuilder({
      readSettings: () => ({}),
      resolveWorkspaceAgentSettings: async () => null,
      ensureElevationApplied: async () => {},
      buildLaunchCommand: (agentId) => agentId === 'codex-cli' ? 'codex' : agentId === 'antigravity-cli' ? 'agy' : null,
      resolveClaudeBaseCommand: async () => 'claude',
      batMcpLaunchArgs,
      codexSkillName: async (skill) => ({ name: skill, reason: 'manual' }),
      logger: { warn: () => {} },
    }),
    resolveDispatchWorkspace: async (request) => ({ workspaceId: WS, workspaceName: 'Repo', source: 'tower-terminal', mismatch: false, known: true, ...(request.towerTerminalId ? { towerTerminalId: request.towerTerminalId } : {}) }),
    isKnownAgent: agentId => ['claude-cli', 'codex-cli', 'antigravity-cli'].includes(agentId),
    pickWhitelistedEnv: env => ({ ...(env ?? {}) }),
    mirrorToBatScripts: () => undefined,
    logger: { log: () => undefined, warn: () => undefined },
    platform: 'linux',
    setTimeout: (cb: () => void) => { cb(); return 0 },
  })
  queries.push(registerTerminalQueryHandlers({
    registerHandler: register,
    getPtyManager: () => manager,
    isWorkerOf: () => true,
    ...(opts.saved ? { savedTabs: () => opts.saved! } : {}),
    logger: { log: () => {} },
  }))
  vi.spyOn(manager, 'writeDispatchCommand').mockImplementation(() => {})
  const call = (channel: string, ctx: HandlerContext, ...args: unknown[]) => handlers.get(channel)!(ctx, ...args) as Promise<unknown> | Record<string, unknown>
  const towerCtx = (terminalId: string): HandlerContext => ({ windowId: null, connectionId: `c-${terminalId}`, helper: { terminalId, role: 'tower' } })
  const workerCtx = (terminalId: string, towerId = 'tw'): HandlerContext => ({ windowId: null, connectionId: `c-${terminalId}`, helper: { terminalId, role: 'worker', towerId } })
  const win: HandlerContext = { windowId: 'win-1' }
  const helperDispatch = async (id: string, agent: string, pid: number, mode?: string) => {
    const result = await call('terminal:create-agent-command', towerCtx('tw'), {
      id, cwd: CWD, skill: 'ct-exec', workorder: 'T0611', agent,
      customEnv: { BAT_TOWER_TERMINAL_ID: 'tw', ...(mode ? { CT_MODE: mode, CT_INTERACTIVE: '0' } : {}) }, workspaceId: WS,
    })
    server.created(id, pid)
    return result
  }
  const reattach = (ptys: Array<[string, number]>) => server.reply({ type: 'pty:list', ptys: ptys.map(([id, pid]) => ({ id, pid, cwd: CWD })) })
  const storePath = path.join(dir, WORKER_LAUNCH_STORE_FILE)
  return { manager, server, persistence, call, towerCtx, workerCtx, win, helperDispatch, reattach, storePath }
}

/** Process A: a yolo Tower that dispatched a claude (yolo), a codex (ask) and an agy (yolo) Worker, and a panel Worker. */
async function dispatchedBat(dir: string) {
  const a = batProcess(dir)
  a.manager.create({ id: 'tw', ...TAB, workspaceId: WS, agentPreset: 'claude-cli' })
  a.server.created('tw', 100)
  a.manager.setTerminalRole('tw', 'tower', 'yolo')
  expect(await a.helperDispatch('wk', 'claude-cli', 201, 'yolo')).toBe(true)
  expect(await a.helperDispatch('cx', 'codex-cli', 202, 'ask')).toBe(true)
  expect(await a.helperDispatch('ag', 'antigravity-cli', 203, 'yolo')).toBe(true)
  // the panel's Worker: bound to the only declared Tower, CT_MODE = its declared mode (BUG-258 / T1039)
  expect(await a.call(PANEL_DISPATCH_CHANNEL, a.win, {
    id: 'pw', cwd: CWD, skill: 'ct-exec', workorder: 'T0612', agent: 'codex-cli', agentArgs: '',
    customEnv: { CT_MODE: 'off' }, workspaceId: WS, workspaceName: 'Repo',
  })).toMatchObject({ ok: true, role: 'worker', towerTerminalId: 'tw' })
  a.server.created('pw', 204)
  return a
}

describe('worker-launches.json: written by main for dispatched Workers only', () => {
  it('helper and panel dispatches are recorded with pid, preset and CT flags; a window create / a renderer tab are not', async () => {
    const dir = userData()
    const a = await dispatchedBat(dir)
    // a window's create-with-command (its env is the request's) and a renderer tab: never recorded
    expect(await a.call('terminal:create-with-command', a.win, { id: 'raw', cwd: CWD, command: 'echo', customEnv: { CT_MODE: 'yolo' }, workspaceId: WS })).toBe(true)
    a.server.created('raw', 205)
    a.manager.create({ id: 'plain', ...TAB, agentPreset: 'claude-cli', customEnv: { CT_MODE: 'yolo' } })
    a.server.created('plain', 206)
    const stored = readWorkerLaunchStore(a.storePath)
    expect(stored.status).toBe('ok')
    expect(stored.status === 'ok' && stored.workers).toEqual([
      { terminalId: 'wk', pid: 201, agentPreset: 'claude-cli', ctMode: 'yolo', ctInteractive: '0' },
      { terminalId: 'cx', pid: 202, agentPreset: 'codex-cli', ctMode: 'ask', ctInteractive: '0' },
      { terminalId: 'ag', pid: 203, agentPreset: 'antigravity-cli', ctMode: 'yolo', ctInteractive: '0' },
      { terminalId: 'pw', pid: 204, agentPreset: 'codex-cli', ctMode: 'yolo', ctInteractive: '0' },
    ])
    // no token, no env, no output in the file
    const text = fs.readFileSync(a.storePath, 'utf8')
    expect(text).not.toMatch(/BAT_TOWER_TERMINAL_ID|BAT_REMOTE|token/i)
  })

  it('a PTY exit drops its entry; a ⏻ restart is recorded again with the new pid', async () => {
    const a = await dispatchedBat(userData())
    a.server.reply({ type: 'pty:exit', id: 'cx', exitCode: 0 })
    expect(a.manager.restart('wk', CWD)).toBe(true)
    a.server.created('wk', 301)
    const stored = readWorkerLaunchStore(a.storePath)
    expect(stored.status === 'ok' && stored.workers.map(w => [w.terminalId, w.pid]).sort()).toEqual([['ag', 203], ['pw', 204], ['wk', 301]])
  })
})

describe('BAT reopened, Terminal Server kept the Workers: preset and yolo back in main (BUG-263)', () => {
  it('helper claude / codex / agy Workers and the panel Worker: isYoloTerminal, whoami yolo / agent, list agentKind', async () => {
    const dir = userData()
    await dispatchedBat(dir)
    const b = batProcess(dir)
    b.reattach([['tw', 100], ['wk', 201], ['cx', 202], ['ag', 203], ['pw', 204]])
    expect(b.manager.isYoloTerminal('wk')).toBe(true)
    expect(b.manager.isYoloTerminal('cx')).toBe(false) // dispatched with --mode ask
    expect(b.manager.isYoloTerminal('ag')).toBe(true)
    expect(b.manager.isYoloTerminal('pw')).toBe(true) // the Tower's declared mode at dispatch
    expect(b.manager.getAgentPreset('wk')).toBe('claude-cli')
    expect(b.manager.getAgentPreset('cx')).toBe('codex-cli')
    expect(b.manager.isAgyTerminal('ag')).toBe(true)
    expect(b.call('terminal:whoami', b.workerCtx('wk'), {})).toMatchObject({ terminalId: 'wk', yolo: true, agent: 'claude-cli', agentKind: 'claude' })
    expect(b.call('terminal:whoami', b.workerCtx('cx'), {})).toMatchObject({ terminalId: 'cx', yolo: false, agent: 'codex-cli', agentKind: 'codex' })
    expect(b.call('terminal:get-state', b.workerCtx('pw'), { terminalId: 'pw' })).toMatchObject({ agentKind: 'codex' })
    // 🔴 the rest of the PTY stays as the list made it: no customEnv, no work order (ownership unchanged)
    expect(b.manager.getTowerTerminalId('wk')).toBeUndefined()
    expect(b.manager.getWorkorder('wk')).toBeUndefined()
    expect(b.manager.isReattached('wk')).toBe(true)
    // the Tower is not a dispatched Worker: nothing put back on it here (T0949 restores its own declaration)
    expect(b.manager.getAgentPreset('tw')).toBeUndefined()
    // the store keeps the restored launches (same pids) for the next reopen
    const stored = readWorkerLaunchStore(b.storePath)
    expect(stored.status === 'ok' && stored.workers.map(w => w.terminalId)).toEqual(['wk', 'cx', 'ag', 'pw'])
  })

  it('an agy Worker: OSC 7501 app=antigravity and the agy plugin reports are handled again', async () => {
    const dir = userData()
    await dispatchedBat(dir)
    const b = batProcess(dir)
    b.reattach([['ag', 203]])
    b.server.reply({ type: 'pty:data', id: 'ag', data: osc('state=blocked:kind=permission:app=antigravity') })
    await vi.waitFor(() => expect(b.manager.getBlockedState('ag')).toMatchObject({ reason: 'permission', source: 'osc' }))
    expect(b.manager.reportAgyHookEvent('ag', 'user-prompt-submit')).not.toBeNull()
  })

  it('the recovery rebuild spawns the new shell with the preset part and the CT flags it had before BAT reopened', async () => {
    const dir = userData()
    await dispatchedBat(dir)
    const b = batProcess(dir, { hostPlatform: 'win32' })
    b.reattach([['wk', 201], ['ag', 203]])
    const next = new FakeServer()
    b.manager.onRequestNewServer = async () => next as unknown as ChildProcess
    b.server.connected = false
    await (b.manager as unknown as { handleServerDeath(): Promise<void> }).handleServerDeath()
    const envOf = (id: string) => next.sent.find(m => m.type === 'pty:create' && m.id === id)!.env!
    expect(envOf('wk')).toMatchObject({ CT_MODE: 'yolo', CT_INTERACTIVE: '0', DISABLE_AUTOUPDATER: '1' })
    expect(envOf('ag')).toMatchObject({ CT_MODE: 'yolo', AGY_CLI_OSC7501: 'on' })
    expect(b.manager.isYoloTerminal('wk')).toBe(true) // as a rebuilt Worker was before T1068 (its customEnv)
  })

  it('a ⏻ restart of a restored Worker keeps preset and CT_MODE in its env, and stays recorded', async () => {
    const dir = userData()
    await dispatchedBat(dir)
    const b = batProcess(dir)
    b.reattach([['wk', 201]])
    expect(b.manager.restart('wk', CWD)).toBe(true)
    const create = b.server.sent.filter(m => m.type === 'pty:create' && m.id === 'wk').pop()!
    expect(create.env).toMatchObject({ CT_MODE: 'yolo', CT_INTERACTIVE: '0' })
    expect(b.manager.isReattached('wk')).toBe(false)
    expect(b.manager.isYoloTerminal('wk')).toBe(true)
    expect(b.manager.getAgentPreset('wk')).toBe('claude-cli')
    b.server.created('wk', 401)
    expect(b.manager.getWorkerLaunch('wk')).toEqual({ pid: 401, agentPreset: 'claude-cli', ctMode: 'yolo', ctInteractive: '0' })
  })

  it('🔴 only the same process: another pid on the list (a ⏻ restart / new shell while BAT was closed) → nothing put back', async () => {
    const dir = userData()
    await dispatchedBat(dir)
    const b = batProcess(dir)
    b.reattach([['wk', 999]])
    expect(b.manager.isYoloTerminal('wk')).toBe(false)
    expect(b.manager.getAgentPreset('wk')).toBeUndefined()
    // and the entry is gone from the store (settled)
    const stored = readWorkerLaunchStore(b.storePath)
    expect(stored.status === 'ok' && stored.workers).toEqual([])
  })

  it('🔴 no surviving Terminal Server (fresh start) → every entry dropped', async () => {
    const dir = userData()
    await dispatchedBat(dir)
    const b = batProcess(dir)
    b.persistence.settle(() => false, 'no surviving Terminal Server')
    const stored = readWorkerLaunchStore(b.storePath)
    expect(stored.status === 'ok' && stored.workers).toEqual([])
  })

  it('🔴 only empty fields: a value the PTY has (re-create before settle) is kept; a later re-create changes nothing', async () => {
    const dir = userData()
    await dispatchedBat(dir)
    const b = batProcess(dir)
    // registered from the list, re-created by its tab before the settle (no hold in this path)
    b.server.reply({ type: 'pty:list', ptys: [] })
    ;(b.manager as unknown as { instances: Map<string, unknown> }).instances.set('wk', { process: null, type: 'terminal', cwd: CWD, usePty: true, reattached: true, pid: 201 })
    expect(b.manager.createWithResult({ id: 'wk', ...TAB, agentPreset: 'codex-cli', customEnv: { CT_MODE: 'ask' } })).toEqual({ ok: true, created: false })
    expect(b.manager.restoreWorkerLaunch('wk', { agentPreset: 'claude-cli', ctMode: 'yolo' })).toEqual({ agentPreset: false, ctMode: false })
    expect(b.manager.getAgentPreset('wk')).toBe('codex-cli')
    expect(b.manager.isYoloTerminal('wk')).toBe(false)
    // restored first, then a re-create whose env (workspace env vars) says otherwise: the process's own mode wins
    const c = batProcess(userData())
    c.reattach([['x', 7]])
    expect(c.manager.restoreWorkerLaunch('x', { agentPreset: 'claude-cli', ctMode: 'yolo' })).toEqual({ agentPreset: true, ctMode: true })
    expect(c.manager.createWithResult({ id: 'x', ...TAB, agentPreset: 'codex-cli', customEnv: { CT_MODE: 'ask' } })).toEqual({ ok: true, created: false })
    expect(c.manager.getAgentPreset('x')).toBe('claude-cli')
    expect(c.manager.isYoloTerminal('x')).toBe(true)
  })

  it('🔴 never onto a PTY this process created, and never from a pty:create payload', () => {
    const b = batProcess(userData())
    expect(b.manager.createWithResult({ id: 'n', ...TAB })).toEqual({ ok: true, created: true })
    expect(b.manager.restoreWorkerLaunch('n', { agentPreset: 'codex-cli', ctMode: 'yolo' })).toBe(false)
    expect(b.manager.isYoloTerminal('n')).toBe(false)
    // a payload naming the internal fields is not trusted
    const payload = { id: 'p', ...TAB, dispatchedWorker: true, launchCtEnv: { CT_MODE: 'yolo' } } as unknown as Parameters<PtyManagerType['createWithResult']>[0]
    expect(b.manager.createWithResult(payload)).toEqual({ ok: true, created: true })
    b.server.created('p', 77)
    expect(b.manager.getWorkerLaunch('p')).toBeNull()
    expect(b.manager.isYoloTerminal('p')).toBe(false)
    b.reattach([['q', 78]])
    expect(b.manager.createWithResult({ id: 'q', ...TAB, dispatchedWorker: true, launchCtEnv: { CT_MODE: 'yolo' } } as unknown as Parameters<PtyManagerType['createWithResult']>[0])).toEqual({ ok: true, created: false })
    expect(b.manager.getWorkerLaunch('q')).toBeNull()
    expect(b.manager.isYoloTerminal('q')).toBe(false)
  })

  it('🔴 old userData without the store: T1067 behaviour (query fallback from the saved tab, no yolo)', () => {
    const saved = new Map<string, SavedTabInfo>([['wk', { towerTerminalId: 'tw', workorder: 'T0611', agentPreset: 'claude-cli' }]])
    const b = batProcess(userData(), { saved })
    b.reattach([['wk', 201]])
    expect(b.manager.isYoloTerminal('wk')).toBe(false)
    expect(b.manager.getAgentPreset('wk')).toBeUndefined()
    expect(b.call('terminal:whoami', b.workerCtx('wk'), {})).toMatchObject({ agent: 'claude-cli', workorder: 'T0611', yolo: false })
  })

  it('🔴 --close-worker ownership after the restore: still from the saved tab, same answer as before', async () => {
    const dir = userData()
    await dispatchedBat(dir)
    const b = batProcess(dir)
    b.reattach([['tw', 100], ['wk', 201]])
    const registry = [{ terminals: [{ id: 'wk', towerTerminalId: 'tw', workorder: 'T0611' }] }]
    const view = withSavedWorkerOwnership(b.manager, () => savedWorkerOwnership(registry))
    expect(view.findWorkerTerminals('tw', 'T0611')).toEqual(['wk'])
    expect(view.findWorkerTerminals('other', 'T0611')).toEqual([])
    expect(view.getTowerTerminalId('wk')).toBe('tw')
  })
})

describe('store and decision', () => {
  it('invalid entries are skipped (preset grammar, exact CT_MODE, CT_INTERACTIVE needs a mode, pid, id)', () => {
    const dir = userData()
    const file = path.join(dir, WORKER_LAUNCH_STORE_FILE)
    fs.writeFileSync(file, JSON.stringify({
      version: 1,
      workers: [
        { terminalId: 'ok', pid: 5, agentPreset: 'codex-cli', ctMode: 'yolo', ctInteractive: '0' },
        { terminalId: 'up', pid: 5, ctMode: 'YOLO' },
        { terminalId: 'ws', pid: 5, ctMode: ' yolo' },
        { terminalId: 'ia', pid: 5, agentPreset: 'claude-cli', ctInteractive: '1' },
        { terminalId: 'pr', pid: 5, agentPreset: 'Claude CLI' },
        { terminalId: 'no', pid: 5, agentPreset: 'none' },
        { terminalId: 'zero', pid: 0, ctMode: 'ask' },
        { terminalId: 'bad id', pid: 5, ctMode: 'ask' },
        { terminalId: 'empty', pid: 5 },
        { terminalId: 'ok', pid: 6, ctMode: 'ask' },
      ],
    }))
    const read = readWorkerLaunchStore(file)
    expect(read).toEqual({ status: 'ok', workers: [{ terminalId: 'ok', pid: 5, agentPreset: 'codex-cli', ctMode: 'yolo', ctInteractive: '0' }], skipped: 9 })
    fs.writeFileSync(file, '{')
    expect(readWorkerLaunchStore(file).status).toBe('corrupt')
    expect(readWorkerLaunchStore(path.join(dir, 'missing.json')).status).toBe('missing')
    writeWorkerLaunchStore(file, [{ terminalId: 'a', pid: 1, ctMode: 'off' }])
    expect(readWorkerLaunchStore(file)).toEqual({ status: 'ok', workers: [{ terminalId: 'a', pid: 1, ctMode: 'off' }], skipped: 0 })
  })

  it('decideWorkerLaunchRestore', () => {
    expect(decideWorkerLaunchRestore({ pid: 5 }, { alive: false, reattached: true, pid: 5 })).toEqual({ restore: false, reason: 'not-running' })
    expect(decideWorkerLaunchRestore({ pid: 5 }, { alive: true, reattached: false, pid: 5 })).toEqual({ restore: false, reason: 'not-reattached' })
    expect(decideWorkerLaunchRestore({ pid: 5 }, { alive: true, reattached: true })).toEqual({ restore: false, reason: 'pid-unknown' })
    expect(decideWorkerLaunchRestore({ pid: 5 }, { alive: true, reattached: true, pid: 6 })).toEqual({ restore: false, reason: 'pid-mismatch' })
    expect(decideWorkerLaunchRestore({ pid: 5 }, { alive: true, reattached: true, pid: 5 })).toEqual({ restore: true })
  })

  it('source guard: only createWithCommand marks a dispatched Worker (helper ctx or the panel); main wires the store', () => {
    const src = (file: string) => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8')
    const handlers = src('terminal-command-handlers.ts')
    expect(handlers.match(/markDispatchedWorker\?\.\(/g)).toHaveLength(1)
    expect(handlers).toMatch(/if \(created && !reusedExisting && \(_ctx\.helper \|\| panelDispatch\)\) ptyManager\.markDispatchedWorker\?\.\(opts\.id\)/)
    const main = src('main.ts')
    expect(main).toMatch(/workerLaunchPersistence\.settle\(id => alive\.has\(id\), 'Terminal Server PTY list'\)/)
    expect(main).toMatch(/workerLaunchPersistence\.settle\(\(\) => false, 'no surviving Terminal Server'\)/)
    // the renderer / handlers never see the record: no other module calls the restore
    expect(src('handlers/pty.ts')).not.toMatch(/restoreWorkerLaunch|markDispatchedWorker|launchCtEnv/)
  })
})
