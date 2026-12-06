// @vitest-environment node
/**
 * T1053 (T1051〈六〉): `bat-terminal.mjs --new-conversation [--now] [--countdown <seconds>]`.
 *
 * Against a mock RemoteServer (as bat-terminal-set-role.test.ts) that keeps broadcasting, so the reply is
 * matched by frame id (BUG-114):
 *   - exit 0 + the contract's last stdout line `  new-conversation: scheduled (countdown <s>s, source <…>)`
 *   - 13 ALREADY_SCHEDULED / 11 DISABLED / 12 NOT_ELIGIBLE <reason> / 3 NOT_FOUND / 1 the rest,
 *     `new-conversation: <CODE>` last on stderr
 *   - the payloads the helper really sends pass `authorizeHelperInvoke` for a tower capability (T1051:
 *     PR #25's `--countdown` was refused there) and the real handler; a worker / restricted one is refused
 *   - usage errors send nothing
 * The helper's NDJSON log goes to a temp dir (BAT_HELPER_LOG_DIR / BAT_USER_DATA), never the real one.
 */
import { createHash, X509Certificate } from 'node:crypto'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import tls from 'node:tls'
import selfsigned from 'selfsigned'
import { afterAll, describe, expect, it } from 'vitest'
import { authorizeHelperInvoke, type HelperCapability } from '../remote/helper-capability'
import type { HandlerContext } from '../remote/handler-registry'
import { registerTowerNewConversationHandlers } from '../tower-new-conversation'

const repoRoot = resolve(__dirname, '..', '..')
const helper = join(repoRoot, 'scripts', 'bat-terminal.mjs')
const tempDirs: string[] = []

afterAll(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true })
})

function wsFrame(payload: unknown): Buffer {
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  if (body.length < 126) return Buffer.concat([Buffer.from([0x81, body.length]), body])
  const header = Buffer.alloc(4)
  header[0] = 0x81
  header[1] = 126
  header.writeUInt16BE(body.length, 2)
  return Buffer.concat([header, body])
}

function parseClientFrame(buffer: Buffer): { opcode: number; message: string; rest: Buffer } | null {
  if (buffer.length < 2) return null
  const opcode = buffer[0] & 0x0f
  let length = buffer[1] & 0x7f
  let offset = 2
  if (length === 126) {
    if (buffer.length < 4) return null
    length = buffer.readUInt16BE(2)
    offset = 4
  } else if (length === 127) {
    if (buffer.length < 10) return null
    length = Number(buffer.readBigUInt64BE(2))
    offset = 10
  }
  if (buffer.length < offset + 4 + length) return null
  const mask = buffer.subarray(offset, offset + 4)
  offset += 4
  const payload = Buffer.alloc(length)
  for (let i = 0; i < length; i++) payload[i] = buffer[offset + i] ^ mask[i & 3]
  return { opcode, message: payload.toString('utf8'), rest: buffer.subarray(offset + length) }
}

interface Invoke { id: string; channel: string; args: unknown[] }
interface MockRemote {
  port: number
  env: Record<string, string>
  dir: string
  invokes: Invoke[]
  close(): Promise<void>
}

/** `reply`: the invoke-result fields of the invoke; null = never answer. */
async function startMockRemote(reply: Record<string, unknown> | null, replyDelayMs = 20): Promise<MockRemote> {
  const pems = await selfsigned.generate([{ name: 'commonName', value: '127.0.0.1' }], {
    keySize: 2048, algorithm: 'sha256',
    extensions: [{ name: 'subjectAltName', altNames: [{ type: 7, ip: '127.0.0.1' }] }],
  })
  const dir = join(tmpdir(), `bat-new-conv-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`)
  mkdirSync(dir, { recursive: true })
  tempDirs.push(dir)
  const certPath = join(dir, 'server-cert.json')
  writeFileSync(certPath, JSON.stringify({ fingerprint: new X509Certificate(pems.cert).fingerprint256 }), 'utf8')
  const invokes: Invoke[] = []

  const server = tls.createServer({ key: pems.private, cert: pems.cert }, (socket) => {
    let buffer: Buffer = Buffer.alloc(0)
    let upgraded = false
    let n = 0
    let ticker: ReturnType<typeof setInterval> | null = null
    const stop = () => { if (ticker) clearInterval(ticker) }
    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk])
      if (!upgraded) {
        const end = buffer.indexOf('\r\n\r\n')
        if (end === -1) return
        const key = /^Sec-WebSocket-Key:\s*(.+)$/im.exec(buffer.subarray(0, end).toString('utf8'))?.[1]?.trim()
        if (!key) { socket.destroy(); return }
        const accept = createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')
        socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
        buffer = buffer.subarray(end + 4)
        upgraded = true
      }
      for (;;) {
        const frame = parseClientFrame(buffer)
        if (!frame) return
        buffer = frame.rest
        if (frame.opcode === 0x08) { stop(); socket.end(); return }
        const msg = JSON.parse(frame.message) as { type: string; id: string; channel?: string; args?: unknown[] }
        if (msg.type === 'auth') {
          socket.write(wsFrame({ type: 'auth-result', id: msg.id, result: { platform: 'test' } }))
          // broadcasts to every full-token client (BUG-114): the reply must be matched by id
          ticker = setInterval(() => {
            if (socket.destroyed) return stop()
            socket.write(wsFrame({ type: 'event', id: '0', channel: 'pty:output', args: ['other', `out ${n++}\r\n`] }))
          }, 2)
        } else if (msg.type === 'invoke') {
          invokes.push({ id: msg.id, channel: msg.channel ?? '', args: msg.args ?? [] })
          if (reply === null) continue
          setTimeout(() => { if (!socket.destroyed) socket.write(wsFrame({ type: 'invoke-result', id: msg.id, ...reply })) }, replyDelayMs)
        }
      }
    })
    socket.on('error', stop)
    socket.on('close', stop)
  })
  await new Promise<void>((res, rej) => { server.once('error', rej); server.listen(0, '127.0.0.1', () => res()) })
  const port = (server.address() as { port: number }).port
  return {
    port,
    dir,
    invokes,
    env: {
      BAT_REMOTE_PORT: String(port),
      BAT_REMOTE_TOKEN: 'test-token',
      BAT_SERVER_CERT_PATH: certPath,
      BAT_HELPER_LOG_DIR: join(dir, 'Logs'),
      BAT_USER_DATA: dir,
    },
    close: () => new Promise<void>((res) => server.close(() => res())),
  }
}

interface Run { code: number | null; stdout: string; stderr: string }

function run(args: string[], env: Record<string, string>): Promise<Run> {
  return new Promise((res) => {
    const childEnv: NodeJS.ProcessEnv = {}
    for (const [k, v] of Object.entries(process.env)) if (!k.startsWith('BAT_') && !k.startsWith('CT_')) childEnv[k] = v
    const child = spawn(process.execPath, [helper, ...args], { cwd: repoRoot, env: { ...childEnv, ...env }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (c: Buffer) => { stdout += c.toString('utf8') })
    child.stderr.on('data', (c: Buffer) => { stderr += c.toString('utf8') })
    child.on('close', (code) => res({ code, stdout, stderr }))
  })
}

function helperEvents(dir: string, event: string): Array<Record<string, unknown>> {
  const file = join(dir, 'Logs', 'bat-scripts.log')
  if (!existsSync(file)) return []
  return readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l) as Record<string, unknown>)
    .filter(e => e.script === 'bat-terminal' && e.event === event)
}

const TOWER_ID = 'a'.repeat(32)
const TOWER_CAP: HelperCapability = { terminalId: TOWER_ID, role: 'tower' }
const SCHEDULED = (countdownSeconds: number, countdownSource: 'settings' | 'tower', phase = 'waiting-turn') =>
  ({ result: { ok: true, terminalId: TOWER_ID, now: true, phase, countdownSeconds, countdownSource } })

describe('bat-terminal --new-conversation (T1053, T1051〈六〉)', () => {
  it('scheduled → exit 0, the contract line last on stdout; the request carries no id and no text', async () => {
    const remote = await startMockRemote(SCHEDULED(60, 'settings'))
    try {
      const r = await run(['--new-conversation'], { ...remote.env, BAT_TERMINAL_ID: TOWER_ID })
      expect(r.code, r.stderr).toBe(0)
      expect(r.stderr).toBe('')
      const lines = r.stdout.trim().split(/\r?\n/)
      expect(lines.at(-1)).toBe('  new-conversation: scheduled (countdown 60s, source settings)')
      expect(lines).toEqual([`✓ New conversation scheduled: ${TOWER_ID}`, '  phase: waiting-turn', '  new-conversation: scheduled (countdown 60s, source settings)'])
      expect(remote.invokes).toEqual([{ id: expect.any(String), channel: 'terminal:new-conversation', args: [{}] }])
      expect(helperEvents(remote.dir, 'new-conversation').at(-1)).toMatchObject({ now: false, result: 'OK', countdownSeconds: 60, source: 'settings' })
      expect(helperEvents(remote.dir, 'exit').at(-1)).toMatchObject({ code: 0, reason: 'new-conversation-scheduled' })
    } finally {
      await remote.close()
    }
  }, 20000)

  it('--now --countdown 15 → { now: true, countdownSeconds: 15 }, source tower', async () => {
    const remote = await startMockRemote(SCHEDULED(15, 'tower'))
    try {
      const r = await run(['--new-conversation', '--now', '--countdown', '15'], { ...remote.env, BAT_TERMINAL_ID: TOWER_ID })
      expect(r.code, r.stderr).toBe(0)
      expect(r.stdout.trim().split(/\r?\n/).at(-1)).toBe('  new-conversation: scheduled (countdown 15s, source tower)')
      expect(remote.invokes[0].args).toEqual([{ now: true, countdownSeconds: 15 }])
    } finally {
      await remote.close()
    }
  }, 20000)

  it('integration: every payload the helper really sends passes authorizeHelperInvoke (tower) and the real handler', async () => {
    const handlers = new Map<string, (ctx: HandlerContext, ...args: unknown[]) => unknown>()
    const requests: unknown[] = []
    registerTowerNewConversationHandlers({
      registerHandler: (channel, handler) => { handlers.set(channel, handler) },
      getController: () => ({
        request: (id, opts) => { requests.push({ id, ...opts }); return { ok: true, terminalId: id, now: opts?.now === true, phase: 'countdown', countdownSeconds: opts?.countdownSeconds ?? 60, countdownSource: opts?.countdownSeconds ? 'tower' : 'settings' } },
        list: () => [],
        cancel: () => false,
      }),
      logger: { log: () => {} },
    })
    const variants = [['--new-conversation'], ['--new-conversation', '--now'], ['--new-conversation', '--countdown', '5'], ['--new-conversation', '--now', '--countdown', '600']]
    for (const args of variants) {
      const remote = await startMockRemote(SCHEDULED(60, 'settings'))
      try {
        const r = await run(args, { ...remote.env, BAT_TERMINAL_ID: TOWER_ID })
        expect(r.code, `${args.join(' ')}: ${r.stderr}`).toBe(0)
        const sent = remote.invokes[0]
        expect(authorizeHelperInvoke(TOWER_CAP, sent.channel, sent.args)).toEqual({ ok: true })
        expect(authorizeHelperInvoke({ terminalId: 'w', role: 'worker', towerId: TOWER_ID }, sent.channel, sent.args)).toEqual({ ok: false, reason: 'role-not-allowed' })
        expect(authorizeHelperInvoke({ terminalId: 'r', role: 'restricted' }, sent.channel, sent.args)).toEqual({ ok: false, reason: 'role-not-allowed' })
        const ctx: HandlerContext = { windowId: null, connectionId: 'c', helper: { terminalId: TOWER_ID, role: 'tower' } }
        expect(handlers.get(sent.channel)!(ctx, ...sent.args)).toMatchObject({ ok: true })
      } finally {
        await remote.close()
      }
    }
    expect(requests).toEqual([
      { id: TOWER_ID, now: false },
      { id: TOWER_ID, now: true },
      { id: TOWER_ID, now: false, countdownSeconds: 5 },
      { id: TOWER_ID, now: true, countdownSeconds: 600 },
    ])
  }, 60000)

  const refusals: Array<[string, Record<string, unknown>, number, string]> = [
    ['ALREADY_SCHEDULED', { code: 'ALREADY_SCHEDULED' }, 13, 'new-conversation: ALREADY_SCHEDULED'],
    ['DISABLED', { code: 'DISABLED' }, 11, 'new-conversation: DISABLED'],
    ['NOT_ELIGIBLE not-contract-tower', { code: 'NOT_ELIGIBLE', reason: 'not-contract-tower' }, 12, 'new-conversation: NOT_ELIGIBLE not-contract-tower'],
    ['NOT_ELIGIBLE not-claude', { code: 'NOT_ELIGIBLE', reason: 'not-claude' }, 12, 'new-conversation: NOT_ELIGIBLE not-claude'],
    ['NOT_ELIGIBLE hooks-not-ok', { code: 'NOT_ELIGIBLE', reason: 'hooks-not-ok' }, 12, 'new-conversation: NOT_ELIGIBLE hooks-not-ok'],
    ['NOT_ELIGIBLE cooldown', { code: 'NOT_ELIGIBLE', reason: 'cooldown' }, 12, 'new-conversation: NOT_ELIGIBLE cooldown'],
    ['NOT_ELIGIBLE no-window', { code: 'NOT_ELIGIBLE', reason: 'no-window' }, 12, 'new-conversation: NOT_ELIGIBLE no-window'],
    ['NOT_FOUND', { code: 'NOT_FOUND' }, 3, 'new-conversation: NOT_FOUND'],
    ['INVALID_ARGS', { code: 'INVALID_ARGS' }, 1, 'new-conversation: INVALID_ARGS'],
    ['FORBIDDEN (handler)', { code: 'FORBIDDEN' }, 1, 'new-conversation: FORBIDDEN'],
  ]
  for (const [name, result, exit, line] of refusals) {
    it(`${name} → exit ${exit}, "${line}" last on stderr, nothing on stdout`, async () => {
      const remote = await startMockRemote({ result: { ok: false, detail: 'why', ...result } })
      try {
        const r = await run(['--new-conversation', '--now'], { ...remote.env, BAT_TERMINAL_ID: TOWER_ID })
        expect(r.code, r.stderr).toBe(exit)
        expect(r.stderr.trim().split(/\r?\n/).at(-1)).toBe(line)
        expect(r.stdout).toBe('')
        expect(helperEvents(remote.dir, 'exit').at(-1)).toMatchObject({ code: exit })
      } finally {
        await remote.close()
      }
    }, 20000)
  }

  it('a Worker / restricted tab (capability refused) → exit 1 Forbidden; an older BAT → exit 1 UNSUPPORTED', async () => {
    const forbidden = await startMockRemote({ error: 'Forbidden: role-not-allowed' })
    try {
      const r = await run(['--new-conversation'], { ...forbidden.env, BAT_TERMINAL_ID: TOWER_ID })
      expect(r.code).toBe(1)
      expect(r.stderr).toContain('Forbidden: role-not-allowed')
      expect(r.stderr.trim().split(/\r?\n/).at(-1)).toBe('new-conversation: FORBIDDEN')
    } finally {
      await forbidden.close()
    }
    for (const error of ['Forbidden: channel-not-allowed', 'No handler for channel: terminal:new-conversation']) {
      const old = await startMockRemote({ error })
      try {
        const r = await run(['--new-conversation'], { ...old.env, BAT_TERMINAL_ID: TOWER_ID })
        expect(r.code).toBe(1)
        expect(r.stderr.trim().split(/\r?\n/).at(-1)).toBe('new-conversation: UNSUPPORTED')
      } finally {
        await old.close()
      }
    }
  }, 30000)

  it('no reply → exit 1 TIMEOUT; outside BAT → exit 1 NOT_IN_BAT', async () => {
    const remote = await startMockRemote(null)
    try {
      const r = await run(['--new-conversation'], { ...remote.env, BAT_TERMINAL_ID: TOWER_ID })
      expect(r.code).toBe(1)
      expect(r.stderr).toContain('new-conversation: TIMEOUT')
    } finally {
      await remote.close()
    }
    const outsideDir = join(tmpdir(), `bat-new-conv-outside-${process.pid}-${Date.now()}`)
    tempDirs.push(outsideDir)
    const outside = await run(['--new-conversation'], { BAT_HELPER_LOG_DIR: join(outsideDir, 'Logs'), BAT_USER_DATA: outsideDir })
    expect(outside.code).toBe(1)
    expect(outside.stderr).toContain('new-conversation: NOT_IN_BAT')
  }, 30000)

  const usage: Array<[string[], string]> = [
    [['--now'], '--now is only valid with --new-conversation'],
    [['--countdown', '10'], '--countdown is only valid with --new-conversation'],
    [['--new-conversation', '--countdown', '4'], "Invalid --countdown value: '4'"],
    [['--new-conversation', '--countdown', '601'], "Invalid --countdown value: '601'"],
    [['--new-conversation', '--countdown', '1.5'], "Invalid --countdown value: '1.5'"],
    [['--new-conversation', '--countdown'], '--countdown requires a number of seconds'],
    [['--new-conversation', '--notify-id', TOWER_ID], 'cannot be combined with --notify-id'],
    [['--new-conversation', '--set-role', 'tower'], 'cannot be combined with --set-role'],
    [['--new-conversation', '--prompt', 'hi'], 'cannot be combined with --prompt'],
    [['--new-conversation', 'claude'], 'cannot be combined with <command>'],
  ]
  for (const [args, message] of usage) {
    it(`usage: ${args.join(' ')} → exit 1 USAGE, nothing sent`, async () => {
      const remote = await startMockRemote(SCHEDULED(60, 'settings'))
      try {
        const r = await run(args, { ...remote.env, BAT_TERMINAL_ID: TOWER_ID })
        expect(r.code).toBe(1)
        expect(r.stderr).toContain(message)
        expect(r.stderr).toContain('new-conversation: USAGE')
        expect(remote.invokes).toEqual([])
      } finally {
        await remote.close()
      }
    }, 20000)
  }

  it('--help lists the mode and its exit codes', async () => {
    const logDir = join(tmpdir(), `bat-new-conv-help-${process.pid}-${Date.now()}`)
    tempDirs.push(logDir)
    const r = await run(['--help'], { BAT_HELPER_LOG_DIR: join(logDir, 'Logs'), BAT_USER_DATA: logDir })
    expect(r.code).toBe(0)
    expect(r.stdout).toContain('bat-terminal.mjs --new-conversation [--now] [--countdown <seconds>]')
    expect(r.stdout).toContain('13 ALREADY_SCHEDULED')
    expect(r.stdout).toContain('12 NOT_ELIGIBLE <reason>')
  }, 20000)
})
