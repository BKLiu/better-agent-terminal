// @vitest-environment node
/**
 * PLAN-072 #1 / T1046: the `session-end` record (electron/session-end-record.ts) — write / read / take (read once,
 * deleted), the once-per-process recorder (guard, exceptions swallowed, counts-only log), the `reasons`
 * mapping, the (b′) boot-time judgement with its grace, and source guards on the main.ts wiring.
 */
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('session-end-record must not import electron')
})

import {
  SESSION_END_RECORD_FILE,
  SHUTDOWN_BOOT_GRACE_MS,
  SessionEndRecorder,
  bootTimeFromUptime,
  buildSessionEndRecord,
  detectShutdownInterruption,
  normalizeSessionEndReasons,
  readServerStartedAt,
  readSessionEndRecord,
  takeSessionEndRecord,
  writeSessionEndRecord,
  type SessionEndRecord,
} from '../session-end-record'

const S1 = '11111111-2222-4333-8444-555555555555'
const CWD = 'C:/work/secret-project'

let dir: string
let file: string
let lines: string[]
const logger = { log: (m: string) => { lines.push(m) } }

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1046-'))
  file = path.join(dir, SESSION_END_RECORD_FILE)
  lines = []
})

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true })
})

function sample(): SessionEndRecord {
  return buildSessionEndRecord({
    version: '0.8.2-pre.3',
    at: 1_700_000_000_000,
    reasons: ['shutdown'],
    ptys: [{ id: 't-1', cwd: CWD }, { id: 't-2' }],
    claudeSessions: [{ terminalId: 't-1', name: 'BAT · Tower', sessionId: S1 }],
  })
}

describe('normalizeSessionEndReasons (Electron `WindowSessionEndEvent.reasons`)', () => {
  it('keeps the four known reasons, once each, in order', () => {
    expect(normalizeSessionEndReasons(['shutdown'])).toEqual(['shutdown'])
    expect(normalizeSessionEndReasons(['logoff'])).toEqual(['logoff'])
    expect(normalizeSessionEndReasons(['close-app', 'critical', 'close-app'])).toEqual(['close-app', 'critical'])
  })

  it('drops anything else', () => {
    expect(normalizeSessionEndReasons(undefined)).toEqual([])
    expect(normalizeSessionEndReasons('shutdown')).toEqual([])
    expect(normalizeSessionEndReasons(['reboot', 1, null, 'shutdown'])).toEqual(['shutdown'])
  })
})

describe('write / read / take', () => {
  it('round-trips the record', () => {
    expect(writeSessionEndRecord(file, sample())).toBe(true)
    const read = readSessionEndRecord(file)
    expect(read).toEqual({ status: 'ok', record: sample() })
    // no temp file left behind
    expect(fs.readdirSync(dir)).toEqual([SESSION_END_RECORD_FILE])
  })

  it('take: read once, then deleted; logs counts and reasons only (no cwd, no session id)', () => {
    writeSessionEndRecord(file, sample())
    const record = takeSessionEndRecord(file, logger)
    expect(record?.ptys.map(p => p.id)).toEqual(['t-1', 't-2'])
    expect(fs.existsSync(file)).toBe(false)
    expect(takeSessionEndRecord(file, logger)).toBeNull()
    expect(lines).toEqual(['[session-end] record found: version=0.8.2-pre.3 reasons=shutdown ptys=2 claude-sessions=1'])
    expect(lines.join('\n')).not.toContain(CWD)
    expect(lines.join('\n')).not.toContain(S1.slice(0, 8))
  })

  it('missing → null, nothing logged', () => {
    expect(takeSessionEndRecord(file, logger)).toBeNull()
    expect(lines).toEqual([])
  })

  it('invalid (not JSON, other schema, bad version, no ptys) → null, deleted, one line', () => {
    for (const text of ['{', JSON.stringify({ schema: 2, version: '1.0.0', ptys: [] }), JSON.stringify({ schema: 1, version: 'a b', ptys: [] }), JSON.stringify({ schema: 1, version: '1.0.0' })]) {
      lines = []
      fs.writeFileSync(file, text)
      expect(takeSessionEndRecord(file, logger)).toBeNull()
      expect(fs.existsSync(file)).toBe(false)
      expect(lines).toEqual([`[session-end] ${SESSION_END_RECORD_FILE} unreadable — ignored`])
    }
  })

  it('cleans ids, cwd and sessions like the installer quit record', () => {
    const record = buildSessionEndRecord({
      version: 'bad version',
      at: Number.NaN,
      reasons: ['shutdown', 'x'],
      ptys: [{ id: 'ok-1' }, { id: '../../etc' }, { id: 'ok-1' }, 'junk'],
      claudeSessions: [{ terminalId: 'ok-1', name: null, sessionId: 'not-a-uuid' }, { terminalId: 'ok-2', name: 'n', sessionId: S1 }],
    })
    expect(record.version).toBe('unknown')
    expect(record.at).toBe(0)
    expect(record.reasons).toEqual(['shutdown'])
    expect(record.ptys).toEqual([{ id: 'ok-1' }])
    expect(record.claudeSessions).toEqual([{ terminalId: 'ok-2', name: 'n', sessionId: S1 }])
  })

  it('write failure → false, never throws', () => {
    expect(writeSessionEndRecord(path.join(dir, 'missing-dir', SESSION_END_RECORD_FILE), sample())).toBe(false)
  })
})

describe('SessionEndRecorder', () => {
  function recorder(over: Partial<ConstructorParameters<typeof SessionEndRecorder>[0]> = {}) {
    const writes: SessionEndRecord[] = []
    const r = new SessionEndRecorder({
      version: '0.8.2-pre.3',
      collect: () => ({ ptys: [{ id: 't-1', cwd: CWD }], claudeSessions: [{ terminalId: 't-1', name: null, sessionId: S1 }] }),
      writeRecord: (record) => { writes.push(record); return true },
      logger,
      now: () => 42,
      ...over,
    })
    return { r, writes }
  }

  it('the first session-end writes; every later one (other windows) does nothing', () => {
    const { r, writes } = recorder()
    r.record(['shutdown'])
    r.record(['shutdown'])
    r.record(['logoff'])
    expect(writes).toHaveLength(1)
    expect(writes[0]).toMatchObject({ schema: 1, version: '0.8.2-pre.3', at: 42, reasons: ['shutdown'], ptys: [{ id: 't-1', cwd: CWD }] })
    expect(r.handled).toBe(true)
    expect(lines).toEqual(['[session-end] reasons=shutdown ptys=1 claude-sessions=1 result=written'])
    expect(lines.join('\n')).not.toContain(CWD)
    expect(lines.join('\n')).not.toContain(S1.slice(0, 8))
  })

  it('reasons map to the record (logoff / close-app / unknown)', () => {
    const { r, writes } = recorder()
    r.record(['logoff', 'close-app'])
    expect(writes[0].reasons).toEqual(['logoff', 'close-app'])
    const { r: r2, writes: w2 } = recorder()
    r2.record(undefined)
    expect(w2[0].reasons).toEqual([])
  })

  it('collect throws → still writes an empty record; never throws', () => {
    const { r, writes } = recorder({ collect: () => { throw new Error('boom') } })
    expect(() => r.record(['shutdown'])).not.toThrow()
    expect(writes[0].ptys).toEqual([])
    expect(lines[0]).toContain('result=written')
  })

  it('writeRecord false / throws, logger throws → swallowed, still once', () => {
    const { r } = recorder({ writeRecord: () => false })
    r.record(['shutdown'])
    expect(lines[0]).toContain('result=write-failed')
    const throwing = new SessionEndRecorder({
      version: '1', collect: () => ({ ptys: [], claudeSessions: [] }),
      writeRecord: () => { throw new Error('disk') },
      logger: { log: () => { throw new Error('log') } },
    })
    expect(() => throwing.record(['shutdown'])).not.toThrow()
    expect(throwing.handled).toBe(true)
    expect(() => throwing.record(['shutdown'])).not.toThrow()
  })

  it('a real file: written synchronously, readable by take', () => {
    const r = new SessionEndRecorder({
      version: '0.8.2-pre.3',
      collect: () => ({ ptys: [{ id: 't-9' }], claudeSessions: [] }),
      writeRecord: record => writeSessionEndRecord(file, record),
      logger,
    })
    r.record(['shutdown'])
    expect(takeSessionEndRecord(file, logger)?.ptys).toEqual([{ id: 't-9' }])
  })
})

describe('(b′) boot time vs the previous Terminal Server start', () => {
  it('bootTimeFromUptime', () => {
    expect(bootTimeFromUptime(1_000_000, 100)).toBe(900_000)
    expect(bootTimeFromUptime(1_000_000, Number.NaN)).toBeNull()
    expect(bootTimeFromUptime(1_000_000, -1)).toBeNull()
    expect(bootTimeFromUptime(0, 1)).toBeNull()
  })

  it('boundary: exactly the grace → not a restart; one ms more → a restart', () => {
    const server = 1_000_000
    expect(detectShutdownInterruption({ bootTimeMs: server + SHUTDOWN_BOOT_GRACE_MS, serverStartedAtMs: server })).toBe(false)
    expect(detectShutdownInterruption({ bootTimeMs: server + SHUTDOWN_BOOT_GRACE_MS + 1, serverStartedAtMs: server })).toBe(true)
  })

  it('a server started after this boot (BAT in the startup folder, clock skew within the grace) → no restart', () => {
    expect(detectShutdownInterruption({ bootTimeMs: 1_000_000, serverStartedAtMs: 1_020_000 })).toBe(false)
    expect(detectShutdownInterruption({ bootTimeMs: 1_020_000, serverStartedAtMs: 1_000_000 })).toBe(false)
  })

  it('a server from yesterday → a restart', () => {
    expect(detectShutdownInterruption({ bootTimeMs: 86_400_000 * 2, serverStartedAtMs: 86_400_000 })).toBe(true)
  })

  it('unknown values → false; custom grace', () => {
    expect(detectShutdownInterruption({ bootTimeMs: null, serverStartedAtMs: 1 })).toBe(false)
    expect(detectShutdownInterruption({ bootTimeMs: 10_000_000, serverStartedAtMs: null })).toBe(false)
    expect(detectShutdownInterruption({ bootTimeMs: 10_000_000, serverStartedAtMs: 0 })).toBe(false)
    expect(detectShutdownInterruption({ bootTimeMs: 2_000, serverStartedAtMs: 1_000, graceMs: 0 })).toBe(true)
    expect(detectShutdownInterruption({ bootTimeMs: 2_000, serverStartedAtMs: 1_000, graceMs: 5_000 })).toBe(false)
  })

  it('readServerStartedAt: the pid file mtime, read only; missing → null', () => {
    const pid = path.join(dir, 'bat-pty-server.pid')
    expect(readServerStartedAt(pid)).toBeNull()
    fs.writeFileSync(pid, '1234')
    const when = new Date('2026-12-02T08:49:00Z')
    fs.utimesSync(pid, when, when)
    expect(readServerStartedAt(pid)).toBe(when.getTime())
    expect(fs.readFileSync(pid, 'utf8')).toBe('1234')
  })
})

describe('source guards', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'main.ts'), 'utf8')
  const mod = fs.readFileSync(path.join(__dirname, '..', 'session-end-record.ts'), 'utf8')

  it('module: no electron, no userData path at import time', () => {
    expect(mod).not.toMatch(/getPath\(/)
    expect(mod).not.toMatch(/from 'electron'/)
  })

  it('main.ts: win32 only, every window, session-end only (never query-session-end, never preventDefault)', () => {
    const at = main.indexOf("win.on('session-end', (event) => sessionEndRecorder.record(event.reasons))")
    expect(at).toBeGreaterThan(0)
    const block = main.slice(main.lastIndexOf("if (process.platform === 'win32') {", at), at)
    expect(block).toContain("app.on('browser-window-created', (_event, win) => {")
    expect(main).not.toContain("'query-session-end'")
    // the handler is that one call (no preventDefault, nothing asynchronous)
    const handlerLine = main.slice(at, main.indexOf('\n', at))
    expect(handlerLine).not.toMatch(/preventDefault|await|then\(/)
    expect(main.slice(at, main.indexOf('\n', at) + 20)).toMatch(/\n\s*\}\)/)
  })

  it('main.ts: the record is taken after the installer quit record and before the Terminal Server starts', () => {
    const begin = main.indexOf('upgradeInterruptionCheck.begin()')
    const installer = main.indexOf('upgradeInterruptionCheck.noteInstallerQuit(takeInstallerQuitRecord(', begin)
    const take = main.indexOf('upgradeInterruptionCheck.noteSessionEnd(takeSessionEndRecord(', begin)
    const start = main.indexOf('await startTerminalServer()', begin)
    expect(take).toBeGreaterThan(installer)
    expect(start).toBeGreaterThan(take)
  })

  it('main.ts: the boot evidence is taken in the orphan cleanup, after the note and before the pid file is removed', () => {
    const start = main.indexOf('// Orphan cleanup: PID file exists but process is already dead')
    const block = main.slice(start, main.indexOf('if (isServerRunning(userDataPath)) {', start))
    const note = block.indexOf('upgradeInterruptionCheck?.noteOrphanCleanup(registry?.ptys ?? [], claudeSessionPersistence.entries())')
    const boot = block.indexOf("upgradeInterruptionCheck?.noteOrphanBootEvidence(readServerStartedAt(path.join(userDataPath, 'bat-pty-server.pid')), bootTimeFromUptime(Date.now(), os.uptime()))")
    const kill = block.indexOf('await killOrphanPtyProcesses(')
    const removePid = block.indexOf('removePidFile(userDataPath)')
    expect(note).toBeGreaterThan(0)
    expect(boot).toBeGreaterThan(note)
    expect(kill).toBeGreaterThan(boot)
    expect(removePid).toBeGreaterThan(boot)
    // win32 only
    expect(block.slice(note, boot)).toContain("if (process.platform === 'win32') {")
  })

  it('main.ts: the recorder collects like the installer quit (running PTYs and their claude sessions)', () => {
    const at = main.indexOf('const sessionEndRecorder = new SessionEndRecorder({')
    const block = main.slice(at, main.indexOf('})\n', main.indexOf('logger,', at)))
    expect(block).toContain('ptyManager?.listTerminalIds()')
    expect(block).toContain('claudeSessionPersistence.entries().filter(session => running.has(session.terminalId))')
    expect(block).toContain('writeSessionEndRecord(path.join(app.getPath(\'userData\'), SESSION_END_RECORD_FILE), record)')
  })
})
