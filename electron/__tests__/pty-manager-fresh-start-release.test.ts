// @vitest-environment node
/**
 * BUG-244 / T1006: the Recovery "fresh start" after View→Reload. PtyManager is still connected to the Terminal
 * Server the fresh start ends with `server:shutdown`; before T1006 its IPC `exit` counted as a crash, so
 * `handleServerDeath` re-forked a server (A) and rebuilt the PTYs on it while main.ts forked another (B): the tabs
 * wrote to B, their shells ran on A.
 *
 * `releaseServerForFreshStart` cuts the server off like a recovery (generation, heartbeat, listeners, IPC / TCP)
 * without a re-fork or a rebuild; its PTYs end inside the manager (no `pty:exit` to the renderer, whose creates are
 * held), so the creates that come next spawn on the new server. A real crash of that new server still recovers.
 *
 * The Terminal Server is a fake fork IPC channel (EventEmitter + send spy), as in
 * pty-manager-heartbeat-recovery.test.ts; process calls go through `serverWatchdog` mocks.
 */
import { EventEmitter } from 'events'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import type { ChildProcess } from 'child_process'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'

vi.mock('electron', () => {
  throw new Error('pty-manager must not import electron (PLAN-036 T0389)')
})

import { PtyManager, type PtyManagerDeps, type ServerWatchdogDeps } from '../pty-manager'
import { registerPtyHandlers } from '../handlers/pty'
import type { SharedHandler } from '../handlers/types'
import { logger } from '../logger'
import type { ServerRequest, ServerResponse } from '../terminal-server/protocol'
import type { PtyCreateResult } from '../../src/types'

const CWD = os.tmpdir()
const INTERVAL = 10_000

class FakeServer extends EventEmitter {
  connected = true
  exitCode: number | null = null
  signalCode: string | null = null
  sent: ServerRequest[] = []
  disconnect = vi.fn(() => { this.connected = false })
  constructor(readonly pid: number) { super() }
  send = (msg: ServerRequest) => {
    this.sent.push(msg)
    if (msg.type === 'server:ping') this.reply({ type: 'server:pong' })
    return true
  }
  reply(msg: ServerResponse) { this.emit('message', msg) }
  creates() { return this.sent.filter(m => m.type === 'pty:create') }
  pings() { return this.sent.filter(m => m.type === 'server:ping').length }
}

class FakeSocket extends EventEmitter {
  destroyed = false
  written: string[] = []
  write(line: string) { this.written.push(line); return true }
  destroy() {
    if (this.destroyed) return
    this.destroyed = true
    setImmediate(() => this.emit('close'))
  }
}

let dataDir: string
let alive: Set<number>
let emit: Mock<PtyManagerDeps['emit']>
let onPtyExit: Mock<NonNullable<PtyManagerDeps['onPtyExit']>>
let onServerRecovery: Mock<NonNullable<PtyManagerDeps['onServerRecovery']>>
let onSurvivingPtys: Mock<NonNullable<PtyManagerDeps['onSurvivingPtys']>>
let manager: PtyManager
let refork: Mock<() => Promise<ChildProcess | null>>
let reforked: FakeServer
let create: (opts: unknown) => PtyCreateResult | Promise<PtyCreateResult>
let log: ReturnType<typeof vi.spyOn>

const opts = (id: string) => ({ id, cwd: CWD, type: 'terminal', shell: 'test-shell' })
const flush = () => new Promise<void>(r => setImmediate(r))

function statuses(): unknown[] {
  return emit.mock.calls.filter(([channel]) => channel === 'terminal-server:status').map(([, s]) => s)
}
function exitEvents() {
  return emit.mock.calls.filter(([channel]) => channel === 'pty:exit')
}
function logged(text: string): boolean {
  return log.mock.calls.some((args: unknown[]) => args.some(a => typeof a === 'string' && a.includes(text)))
}

function connect(server: FakeServer): void {
  manager.setServerProcess(server as unknown as ChildProcess)
  alive.add(server.pid)
}

function startTab(server: FakeServer, id: string, pid: number): void {
  expect(manager.create({ id, cwd: CWD, type: 'terminal', shell: 'test-shell' })).toBe(true)
  server.reply({ type: 'pty:created', id, pid })
}

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 't1006-pty-'))
  alive = new Set()
  const watchdog: Partial<ServerWatchdogDeps> = {
    isProcessAlive: (pid) => alive.has(pid),
    killTree: vi.fn(async (pid: number) => { alive.delete(pid); return 'killed' as const }),
    kill: vi.fn((pid: number) => { alive.delete(pid) }),
    platform: 'win32',
  }
  log = vi.spyOn(logger, 'log').mockImplementation(() => {})
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  emit = vi.fn<PtyManagerDeps['emit']>()
  onPtyExit = vi.fn()
  onServerRecovery = vi.fn()
  onSurvivingPtys = vi.fn()
  manager = new PtyManager({ emit, dataDir, serverWatchdog: watchdog, onPtyExit, onServerRecovery, onSurvivingPtys })
  reforked = new FakeServer(9000)
  refork = vi.fn(async () => { alive.add(reforked.pid); return reforked as unknown as ChildProcess })
  manager.onRequestNewServer = refork
  const handlers = new Map<string, SharedHandler>()
  registerPtyHandlers((channel, handler) => { handlers.set(channel, handler) }, { getPtyManager: () => manager })
  create = (o) => handlers.get('pty:create')!({ windowId: 'w1' } as never, o) as PtyCreateResult | Promise<PtyCreateResult>
})

afterEach(() => {
  vi.useRealTimers()
  manager.beginShutdown()
  manager.dispose()
  vi.restoreAllMocks()
  fs.rmSync(dataDir, { recursive: true, force: true })
})

describe('releaseServerForFreshStart (BUG-244 / T1006)', () => {
  it('not connected (BAT reopened, the prompt before any connect): null, nothing changes', () => {
    expect(manager.releaseServerForFreshStart()).toBeNull()
    expect(onServerRecovery).not.toHaveBeenCalled()
    expect(onSurvivingPtys).not.toHaveBeenCalled()
    expect(statuses()).toEqual([])
  })

  it('fork IPC: the old server’s exit is not a crash — no re-fork, no rebuild, no recovery status', async () => {
    const old = new FakeServer(4000)
    connect(old)
    startTab(old, 'a', 101)
    startTab(old, 'b', 102)

    expect(manager.releaseServerForFreshStart()).toEqual({ channel: 'ipc', pid: 4000 })
    expect(old.disconnect).toHaveBeenCalledTimes(1)
    expect(old.listenerCount('message')).toBe(0)
    expect(old.listenerCount('exit')).toBe(0)
    expect(manager.isIpcConnected()).toBe(false)

    // the shutdown ends the server and its PTYs: exits / data / its own exit change nothing
    old.reply({ type: 'pty:exit', id: 'a', exitCode: 1 })
    old.reply({ type: 'pty:data', id: 'b', data: 'late output' })
    alive.delete(old.pid)
    old.exitCode = 0
    old.emit('exit', 0, null)
    await flush()

    expect(refork).not.toHaveBeenCalled()
    expect(statuses()).toEqual([])
    expect(exitEvents()).toEqual([]) // the renderer's creates are held; no pty:exit to it
    expect(reforked.creates()).toEqual([])
    // each PTY of that server ended inside the manager (capability, held notifications, questions…)
    expect(onPtyExit.mock.calls.map(([id]) => id).sort()).toEqual(['a', 'b'])
    expect(onServerRecovery).toHaveBeenCalledTimes(1)
    expect(onSurvivingPtys).toHaveBeenCalledWith([])
    expect(manager.getCwd('a')).toBeNull()
    expect(logged('fresh start: released the Terminal Server (ipc, pid 4000)')).toBe(true)
  })

  it('the held creates of the reloaded tabs spawn on the new server (created: true), not "already registered"', async () => {
    const old = new FakeServer(4000)
    connect(old)
    startTab(old, 'a', 101)
    manager.holdCreates('reload: probing the Terminal Server for live PTYs')
    const pending = create(opts('a'))

    manager.releaseServerForFreshStart()
    const fresh = new FakeServer(5000)
    connect(fresh) // main.ts startTerminalServer → setServerProcess
    manager.releaseCreates('fresh start')
    await expect(pending).resolves.toEqual({ ok: true, created: true })
    expect(fresh.creates().map(m => m.id)).toEqual(['a'])
    expect(old.creates().map(m => m.id)).toEqual(['a']) // only the first spawn

    fresh.reply({ type: 'pty:created', id: 'a', pid: 201 })
    manager.write('a', 'echo hi\r')
    expect(fresh.sent.at(-1)).toEqual({ type: 'pty:write', id: 'a', data: 'echo hi\r' })
    expect(old.sent.some(m => m.type === 'pty:write')).toBe(false)
  })

  it('a real crash of the new server afterwards still recovers at once (generation moved on, listener attached)', async () => {
    const old = new FakeServer(4000)
    connect(old)
    startTab(old, 'a', 101)
    manager.releaseServerForFreshStart()
    const fresh = new FakeServer(5000)
    connect(fresh)
    startTab(fresh, 'a', 201)

    old.emit('exit', 0, null) // a late exit of the released server: still nothing
    await flush()
    expect(refork).not.toHaveBeenCalled()

    alive.delete(fresh.pid)
    fresh.exitCode = 1
    fresh.emit('exit', 1, null)
    expect(statuses()).toEqual(['recovering'])
    await vi.waitUntil(() => statuses().includes('recovered'))
    expect(refork).toHaveBeenCalledTimes(1)
    expect(reforked.creates().map(m => m.id)).toEqual(['a'])
    // messages of the released server stay dropped after the recovery too
    old.reply({ type: 'pty:exit', id: 'a', exitCode: 1 })
    expect(exitEvents()).toEqual([])
  })

  it('the heartbeat stops with the release and runs again on the new server', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
    const old = new FakeServer(4000)
    connect(old)
    vi.advanceTimersByTime(INTERVAL)
    expect(old.pings()).toBe(1)
    manager.releaseServerForFreshStart()
    vi.advanceTimersByTime(3 * INTERVAL)
    expect(old.pings()).toBe(1)
    const fresh = new FakeServer(5000)
    connect(fresh)
    vi.advanceTimersByTime(INTERVAL)
    expect(fresh.pings()).toBe(1)
    expect(refork).not.toHaveBeenCalled()
  })

  it('a PTY spawned directly (no server at the time) keeps its own process', () => {
    const old = new FakeServer(4000)
    connect(old)
    startTab(old, 'a', 101)
    const internals = manager as unknown as { instances: Map<string, { process: unknown; cwd: string }> }
    const direct = { kill: vi.fn() }
    internals.instances.set('direct', { process: direct, cwd: CWD } as never)
    manager.releaseServerForFreshStart()
    expect(internals.instances.has('direct')).toBe(true)
    expect(internals.instances.has('a')).toBe(false)
    expect(direct.kill).not.toHaveBeenCalled()
    expect(onPtyExit.mock.calls.map(([id]) => id)).toEqual(['a'])
  })

  it('TCP (reconnected after a BAT restart): the socket close is not a crash either; pid = the pid file / hello', async () => {
    const internals = manager as unknown as { tcpSocket: FakeSocket | null; tcpServerPid: number | null }
    const socket = new FakeSocket()
    internals.tcpSocket = socket
    internals.tcpServerPid = 4300
    // the same `close` listener connectToServer attaches (only a socket that is still current recovers)
    socket.on('close', () => {
      if (internals.tcpSocket === socket) void (manager as unknown as { handleServerDeath(r: string): Promise<void> }).handleServerDeath('tcp-close')
    })
    expect(manager.releaseServerForFreshStart()).toEqual({ channel: 'tcp', pid: 4300 })
    expect(socket.destroyed).toBe(true)
    await flush()
    expect(refork).not.toHaveBeenCalled()
    expect(statuses()).toEqual([])
    expect(internals.tcpSocket).toBeNull()
  })

  it('without the release (the bug), the same exit re-forks — the crash path itself is unchanged', async () => {
    const old = new FakeServer(4000)
    connect(old)
    startTab(old, 'a', 101)
    alive.delete(old.pid)
    old.exitCode = 0
    old.emit('exit', 0, null)
    await vi.waitUntil(() => statuses().includes('recovered'))
    expect(refork).toHaveBeenCalledTimes(1)
    expect(reforked.creates().map(m => m.id)).toEqual(['a'])
  })
})
