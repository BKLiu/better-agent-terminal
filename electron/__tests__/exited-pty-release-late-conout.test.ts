// @vitest-environment node
/**
 * T1020 (BUG-249): `releaseExitedPty` keeps a PTY released before its conout relay's READY from connecting its conout
 * socket afterwards.
 *
 * node-pty 1.1.0 connects `_agent._outSocket` when the relay fires READY. Released first, the socket is by then
 * `readable = false` (`_close()`), has a `data` listener (`_$onProcessExit`) and is destroyed (`_cleanUpProcess`); a late
 * READY's `connect()` un-destroys it as ended (Node's `_undestroy`: `ended = readable === false`) and ConPTY's first
 * frame is pushed after EOF — `ERR_STREAM_PUSH_AFTER_EOF`, which node-pty rethrows (an uncaught exception in the
 * Terminal Server / the headless server / Electron's main process; the unit suite saw it from the headless tests).
 *
 * Units on fake shapes, then the same order on real sockets over a real local pipe (named pipe on Windows, Unix
 * socket elsewhere): without the release the order reproduces the error every time; with it nothing connects. Both
 * relays: the Terminal Server's shared conout (`installSharedConout` on a stand-in package, fake Worker) and node-pty's
 * own `ConoutConnection` with its real Worker (direct mode).
 */
import * as fs from 'fs'
import * as net from 'net'
import * as os from 'os'
import * as path from 'path'
import { EventEmitter } from 'events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { releaseExitedPty } from '../terminal-server/process-tree'
import {
  SHARED_CONOUT_FLUSH_DATA_INTERVAL_MS,
  SHARED_CONOUT_NODE_PTY_VERSION,
  SHARED_CONOUT_WORKER_FILE,
  installSharedConout,
  type SharedConoutWorker,
} from '../terminal-server/shared-conout'

afterEach(() => {
  vi.restoreAllMocks()
})

class FakeRelay {
  private readonly listeners: Array<() => void> = []
  disposed = false
  constructor(private readonly pipeName: string) {}
  onReady(listener: () => void): void { this.listeners.push(listener) }
  fireReady(): void { for (const l of this.listeners) l() }
  connectSocket(socket: net.Socket): void { socket.connect(this.pipeName) }
  dispose(): void { this.disposed = true }
}

/** node-pty 1.1.0's Windows terminal shape; `connectsOnReady` wires READY → `connectSocket` the way WindowsPtyAgent does. */
function fakePty(outSocket: unknown, relay: object) {
  const agent: Record<string, unknown> = {
    _ptyNative: { kill: vi.fn() },
    _pty: 7,
    inSocket: { destroyed: false, destroy: vi.fn() },
    _conoutSocketWorker: relay,
    _outSocket: outSocket,
  }
  const proc = {
    pid: 0,
    kill: vi.fn(),
    _close: vi.fn(() => { if (outSocket && typeof outSocket === 'object') (outSocket as { readable: boolean }).readable = false }),
    _agent: agent,
  }
  return { proc, agent }
}

describe('releaseExitedPty: conout socket not connected yet (fake shapes)', () => {
  it('not connected → this relay’s connectSocket becomes a no-op; the class and other relays are untouched', () => {
    const relay = new FakeRelay('unused')
    const other = new FakeRelay('unused')
    const socket = { connecting: false, _handle: null, readable: true, connect: vi.fn() }
    const { proc } = fakePty(socket, relay)
    expect(releaseExitedPty(proc, 'win32')).toBe('released')
    relay.connectSocket(socket as unknown as net.Socket)
    expect(socket.connect).not.toHaveBeenCalled()
    expect(Object.prototype.hasOwnProperty.call(relay, 'connectSocket')).toBe(true)
    expect(Object.prototype.hasOwnProperty.call(other, 'connectSocket')).toBe(false)
    expect(FakeRelay.prototype.connectSocket).toBeTypeOf('function')
    other.connectSocket(socket as unknown as net.Socket)
    expect(socket.connect).toHaveBeenCalledTimes(1)
    expect(relay.disposed).toBe(true)
    expect(proc.kill).not.toHaveBeenCalled() // BUG-238: still never node-pty's kill()
  })

  it('connected or connecting → nothing changes', () => {
    for (const socket of [{ connecting: false, _handle: {} }, { connecting: true, _handle: null }, { connecting: true, _handle: {} }]) {
      const relay = new FakeRelay('unused')
      const original = relay.connectSocket
      const { proc } = fakePty(socket, relay)
      expect(releaseExitedPty(proc, 'win32')).toBe('released')
      expect(relay.connectSocket).toBe(original)
      expect(Object.prototype.hasOwnProperty.call(relay, 'connectSocket')).toBe(false)
    }
  })

  it('another shape → released as before, nothing overridden, `released:late-connect-unguarded` (callers log it)', () => {
    const shapes: Array<[unknown, object]> = [
      [undefined, new FakeRelay('unused')], // no _outSocket
      [{ _handle: null }, new FakeRelay('unused')], // `connecting` not a boolean
      [{ connecting: false, _handle: null }, { dispose: vi.fn() }], // no connectSocket
    ]
    for (const [socket, relay] of shapes) {
      const { proc, agent } = fakePty(socket, relay)
      expect(releaseExitedPty(proc, 'win32')).toBe('released:late-connect-unguarded')
      expect((agent._ptyNative as { kill: ReturnType<typeof vi.fn> }).kill).toHaveBeenCalledWith(7)
      expect(Object.prototype.hasOwnProperty.call(relay, 'connectSocket')).toBe(false)
    }
  })

  it('a getter that throws → the rest is still released, `failed:late-connect`', () => {
    const socket = Object.defineProperty({ _handle: null }, 'connecting', { get: () => { throw new Error('x') } })
    const relay = new FakeRelay('unused')
    const { proc, agent } = fakePty(socket, relay)
    expect(releaseExitedPty(proc, 'win32')).toBe('failed:late-connect')
    expect((agent._ptyNative as { kill: ReturnType<typeof vi.fn> }).kill).toHaveBeenCalledTimes(1)
    expect(relay.disposed).toBe(true)
  })

  it('not win32 → skipped before anything is read (unchanged)', () => {
    const proc = new Proxy({}, { get: () => { throw new Error('must not be read') } })
    expect(releaseExitedPty(proc, 'linux')).toBe('skipped:not-win32')
  })
})

// ── real sockets ────────────────────────────────────────────────────────────

const pipeName = (label: string) => (process.platform === 'win32'
  ? `\\\\.\\pipe\\t1020-${label}-${process.pid}-${Date.now()}`
  : path.join(os.tmpdir(), `t1020-${label}-${process.pid}-${Date.now()}.sock`))

/** The relay's side: writes ConPTY's "first frame" to whoever connects. */
async function startRelayServer(label: string) {
  const name = pipeName(label)
  const peers: net.Socket[] = []
  const server = net.createServer(peer => {
    peers.push(peer)
    peer.on('error', () => {})
    peer.write('\x1b[?25l first frame\r\n')
  })
  await new Promise<void>(resolve => server.listen(name, resolve))
  return {
    name,
    peers,
    close: () => new Promise<void>(resolve => {
      for (const p of peers) p.destroy()
      server.close(() => resolve())
      if (process.platform !== 'win32') fs.rmSync(name, { force: true })
    }),
  }
}

/** A conout socket wired like node-pty 1.1.0's WindowsPtyAgent (READY → `this._conoutSocketWorker.connectSocket`). */
function nodePtyLikeConout(relayName: string) {
  const relay = new FakeRelay(relayName)
  const outSocket = new net.Socket()
  outSocket.setEncoding('utf8')
  const errors: string[] = []
  const data: string[] = []
  outSocket.on('error', (err: NodeJS.ErrnoException) => { errors.push(err.code ?? err.message) }) // node-pty rethrows these
  const { proc, agent } = fakePty(outSocket, relay)
  relay.onReady(() => (agent._conoutSocketWorker as FakeRelay).connectSocket(agent._outSocket as net.Socket))
  /** node-pty `_$onProcessExit`: a data listener on the (still unconnected) socket. */
  const processExit = () => { outSocket.on('data', (d: string) => { data.push(d) }) }
  return { relay, outSocket, proc, errors, data, processExit }
}

const settle = (ms = 300) => new Promise<void>(resolve => setTimeout(resolve, ms))

describe('releaseExitedPty: a late READY on real sockets', () => {
  it('control (the race itself): released before READY, a late connect pushes after EOF', async () => {
    const srv = await startRelayServer('control')
    try {
      const c = nodePtyLikeConout(srv.name)
      c.processExit()
      await new Promise<void>(resolve => setImmediate(resolve))
      c.outSocket.readable = false // `_close()` — without the T1020 step
      c.outSocket.destroy() // `_cleanUpProcess`, 1 s after the exit
      c.relay.fireReady() // the Worker's READY arrives late
      await settle()
      expect(c.errors).toContain('ERR_STREAM_PUSH_AFTER_EOF')
    } finally {
      await srv.close()
    }
  })

  it('released before READY: the late READY connects nothing, no error, the relay sees no client', async () => {
    const srv = await startRelayServer('late')
    try {
      const c = nodePtyLikeConout(srv.name)
      c.processExit()
      await new Promise<void>(resolve => setImmediate(resolve))
      expect(releaseExitedPty(c.proc, 'win32')).toBe('released')
      c.outSocket.destroy()
      c.relay.fireReady()
      await settle()
      expect(c.errors).toEqual([])
      expect(c.data).toEqual([])
      expect(srv.peers).toHaveLength(0)
      expect(c.relay.disposed).toBe(true)
    } finally {
      await srv.close()
    }
  })

  it('READY before the release: connected and reading as before, released without an error', async () => {
    const srv = await startRelayServer('early')
    try {
      const c = nodePtyLikeConout(srv.name)
      const frames: string[] = []
      c.outSocket.on('data', (d: string) => { frames.push(d) }) // node-pty's Terminal reads from the first frame on
      c.relay.fireReady()
      await vi.waitFor(() => expect(frames.join('')).toContain('first frame'))
      expect(srv.peers).toHaveLength(1)
      c.processExit()
      expect(releaseExitedPty(c.proc, 'win32')).toBe('released')
      expect(Object.prototype.hasOwnProperty.call(c.relay, 'connectSocket')).toBe(false)
      c.outSocket.destroy()
      await settle()
      expect(c.errors).toEqual([])
    } finally {
      await srv.close()
    }
  })
})

// ── both relays: the Terminal Server's shared conout (T0887) and node-pty's own Worker (direct mode) ──────────────

const REPO = path.resolve(__dirname, '..', '..')
const REAL_NODE_PTY_DIR = path.join(REPO, 'node_modules', '@lydell', 'node-pty')

class FakeSharedWorker extends EventEmitter implements SharedConoutWorker {
  readonly posted: Array<{ type?: string; id?: number }> = []
  postMessage(message: unknown): void { this.posted.push(message as { type?: string; id?: number }) }
  terminate(): Promise<number> { queueMicrotask(() => this.emit('exit', 1)); return Promise.resolve(1) }
}

/** A stand-in node-pty package with the stock class shape, then `installSharedConout` on it (fake Worker). */
function sharedConoutClass() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1020-'))
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: '@lydell/node-pty', version: SHARED_CONOUT_NODE_PTY_VERSION }))
  fs.writeFileSync(path.join(dir, 'windowsPtyAgent.js'), '"use strict";\n        this._conoutSocketWorker = new windowsConoutConnection_1.ConoutConnection(term.conout);\n')
  fs.writeFileSync(path.join(dir, 'windowsConoutConnection.js'), [
    '"use strict";',
    'function ConoutConnection(name) { this.name = name }',
    'Object.defineProperty(ConoutConnection.prototype, "onReady", { get: function () { return function () {} } })',
    'ConoutConnection.prototype.dispose = function () {}',
    'ConoutConnection.prototype.connectSocket = function () {}',
    'exports.ConoutConnection = ConoutConnection',
    '',
  ].join('\n'))
  const worker = new FakeSharedWorker()
  const result = installSharedConout(dir, {
    platform: 'win32',
    workerScript: path.join(REPO, 'electron', 'terminal-server', SHARED_CONOUT_WORKER_FILE),
    createWorker: () => worker,
    log: () => {},
  })
  expect(result).toBe('installed')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Conn = require(path.join(dir, 'windowsConoutConnection.js')).ConoutConnection
  return { dir, worker, Conn }
}

/** node-pty's WindowsPtyAgent wiring around a given relay object (READY → `this._conoutSocketWorker.connectSocket`). */
function agentAround(relay: { onReady: (l: () => void) => unknown }) {
  const outSocket = new net.Socket()
  outSocket.setEncoding('utf8')
  const errors: string[] = []
  outSocket.on('error', (err: NodeJS.ErrnoException) => { errors.push(err.code ?? err.message) })
  const { proc, agent } = fakePty(outSocket, relay)
  relay.onReady(() => (agent._conoutSocketWorker as { connectSocket: (s: net.Socket) => void }).connectSocket(agent._outSocket as net.Socket))
  outSocket.on('data', () => {}) // `_$onProcessExit` (the shell already exited)
  return { outSocket, proc, errors }
}

describe('releaseExitedPty: both conout relays', () => {
  it('Terminal Server shared conout: released before its `ready`, nothing connects; without the release it pushes after EOF', async () => {
    const srv = await startRelayServer('shared')
    const { dir, worker, Conn } = sharedConoutClass()
    // the shared relay connects to `<pipe>-worker`; serve the first frame there
    const workerPipe = `${srv.name}-worker`
    const relayPeers: net.Socket[] = []
    const relaySrv = net.createServer(p => { relayPeers.push(p); p.on('error', () => {}); p.write('first frame\r\n') })
    await new Promise<void>(resolve => relaySrv.listen(workerPipe, resolve))
    try {
      const openIds = () => worker.posted.filter(m => m.type === 'open').map(m => m.id as number)

      const fixed = agentAround(new Conn(srv.name))
      await new Promise<void>(resolve => setImmediate(resolve))
      expect(releaseExitedPty(fixed.proc, 'win32')).toBe('released')
      fixed.outSocket.destroy()
      worker.emit('message', { type: 'ready', id: openIds()[0] })
      await settle()
      expect(fixed.errors).toEqual([])
      expect(relayPeers).toHaveLength(0)

      const control = agentAround(new Conn(srv.name))
      await new Promise<void>(resolve => setImmediate(resolve))
      control.outSocket.readable = false // `_close()` without the T1020 step
      control.outSocket.destroy()
      worker.emit('message', { type: 'ready', id: openIds()[1] })
      await settle()
      expect(control.errors).toContain('ERR_STREAM_PUSH_AFTER_EOF')
    } finally {
      for (const p of relayPeers) p.destroy()
      await new Promise<void>(resolve => relaySrv.close(() => resolve()))
      if (process.platform !== 'win32') fs.rmSync(workerPipe, { force: true })
      await srv.close()
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  it('direct mode, node-pty’s own conout Worker: released right after construction, its READY connects nothing', async () => {
    const srv = await startRelayServer('direct') // plays conhost's conout pipe; node-pty's Worker connects to it
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { ConoutConnection } = require(path.join(REAL_NODE_PTY_DIR, 'windowsConoutConnection.js'))
      const relay = new ConoutConnection(srv.name)
      let ready = false
      relay.onReady(() => { ready = true })
      const c = agentAround(relay)
      expect(releaseExitedPty(c.proc, 'win32')).toBe('released') // before the Worker could report READY
      await vi.waitFor(() => expect(ready).toBe(true), { timeout: 10_000, interval: 20 })
      await settle()
      expect(c.errors).toEqual([])
      expect(c.outSocket.connecting).toBe(false)
      expect((c.outSocket as unknown as { _handle: unknown })._handle).toBeNull()
      expect(srv.peers).toHaveLength(1) // the Worker itself did connect to the conout pipe
      await new Promise<void>(resolve => setTimeout(resolve, SHARED_CONOUT_FLUSH_DATA_INTERVAL_MS + 300)) // dispose's drain, then the Worker ends
    } finally {
      await srv.close()
    }
  }, 20_000)
})
