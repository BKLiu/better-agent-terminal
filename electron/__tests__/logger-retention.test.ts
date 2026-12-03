// @vitest-environment node
/**
 * BUG-261 / T1045: the debug log retention. Before T1045 `init` kept only the newest 10 `debug-*.log` files, and a
 * second instance (or the installer's quit-request process) opened one of those 10 with a 4-line log — a few
 * upgrades a day left the weekly log review (PLAN-067) days short. Now:
 *   - every log written in the last 14 days is kept, plus at least the newest 10 normal-startup logs;
 *   - a process that is not a normal startup renames its log `debug-<stamp>.<role>.log` (main.ts, right after the
 *     single-instance lock check) — those get no minimum and go first under the hard caps;
 *   - hard caps (100 MiB total, 200 files) delete auxiliary logs first, then the oldest; never the current file;
 *   - the manual "Cleanup old logs" (`cleanupOldLogs(10)`) is unchanged.
 * Temp directories only (never the real Logs folder).
 */
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type LoggerModule = typeof import('../logger')

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 11, 3, 9, 0, 0)

let userData: string
let logsDir: string
let mod: LoggerModule

beforeEach(async () => {
  vi.resetModules()
  userData = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1045-logger-'))
  logsDir = path.join(userData, 'Logs')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'info').mockImplementation(() => {})
  mod = await import('../logger')
})

afterEach(() => {
  vi.restoreAllMocks()
  fs.rmSync(userData, { recursive: true, force: true })
})

type Entry = { fullPath: string; mtimeMs: number; size: number; auxiliary: boolean }
const entry = (name: string, ageDays: number, opts: { size?: number; auxiliary?: boolean } = {}): Entry =>
  ({ fullPath: name, mtimeMs: NOW - ageDays * DAY, size: opts.size ?? 1000, auxiliary: opts.auxiliary ?? false })
/** oldest first, like listManagedLogs */
const sorted = (entries: Entry[]) => [...entries].sort((a, b) => a.mtimeMs - b.mtimeMs)
const names = (entries: Entry[]) => entries.map(e => e.fullPath)

describe('selectLogsToDelete (pure)', () => {
  it('BUG-261 case: a week of logs with many upgrades (more than 10 files) → nothing deleted', () => {
    const logs: Entry[] = []
    for (let day = 0; day < 9; day++) {
      logs.push(entry(`n-${day}`, day + 0.5))
      logs.push(entry(`n-${day}-b`, day + 0.4))
      logs.push(entry(`aux-${day}`, day + 0.45, { size: 300, auxiliary: true }))
    }
    expect(logs.length).toBe(27)
    expect(mod.selectLogsToDelete(sorted(logs), { now: NOW, currentPath: 'n-0-b' })).toEqual([])
  })

  it('older than 14 days: the newest 10 normal logs stay whatever their age; older normal logs go', () => {
    const logs = sorted(Array.from({ length: 13 }, (_, i) => entry(`old-${i}`, 20 + i)))
    const deleted = mod.selectLogsToDelete(logs, { now: NOW, currentPath: null })
    expect(names(deleted).sort()).toEqual(['old-10', 'old-11', 'old-12'])
  })

  it('auxiliary logs do not count toward the 10 and get no minimum (they never push a normal log out)', () => {
    const logs = sorted([
      ...Array.from({ length: 10 }, (_, i) => entry(`normal-${i}`, 30 + i)),
      ...Array.from({ length: 5 }, (_, i) => entry(`aux-${i}`, 20 + i, { auxiliary: true })),
      entry('aux-recent', 2, { auxiliary: true }),
    ])
    const deleted = mod.selectLogsToDelete(logs, { now: NOW, currentPath: null })
    expect(names(deleted).sort()).toEqual(['aux-0', 'aux-1', 'aux-2', 'aux-3', 'aux-4'])
  })

  it('the total-size cap deletes auxiliary logs first, then the oldest normal ones; never the current file', () => {
    const MiB = 1024 * 1024
    const logs = sorted([
      entry('current', 9, { size: 30 * MiB }),
      entry('n-a', 5, { size: 40 * MiB }),
      entry('n-b', 3, { size: 40 * MiB }),
      entry('n-c', 1, { size: 20 * MiB }),
      entry('aux', 0.5, { size: 1 * MiB, auxiliary: true }),
    ])
    const deleted = mod.selectLogsToDelete(logs, { now: NOW, currentPath: 'current' })
    // 131 MiB → aux (130) → n-a (90): the current file (oldest here) is skipped
    expect(names(deleted)).toEqual(['n-a', 'aux'])
  })

  it('the file-count cap (a crash loop) keeps the newest, auxiliary first to go', () => {
    const logs = sorted([
      ...Array.from({ length: 6 }, (_, i) => entry(`n-${i}`, 1 + i * 0.1)),
      ...Array.from({ length: 3 }, (_, i) => entry(`aux-${i}`, 0.5 + i * 0.1, { auxiliary: true })),
    ])
    const deleted = mod.selectLogsToDelete(logs, { now: NOW, currentPath: null, rules: { maxFiles: 5 } })
    // 9 files → 5: the three auxiliary logs, then the oldest normal one (returned oldest first)
    expect(names(deleted)).toEqual(['n-5', 'aux-2', 'aux-1', 'aux-0'])
  })

  it('the current file is kept even when old and not among the newest 10', () => {
    const logs = sorted([entry('current', 60), ...Array.from({ length: 10 }, (_, i) => entry(`n-${i}`, 20 + i))])
    expect(mod.selectLogsToDelete(logs, { now: NOW, currentPath: 'current' })).toEqual([])
  })

  it('defaults: 14 days, at least 10, 100 MiB, 200 files', () => {
    expect(mod.LOG_RETENTION).toEqual({ days: 14, minStartupLogs: 10, maxTotalBytes: 100 * 1024 * 1024, maxFiles: 200 })
  })
})

function writeLog(name: string, ageMs: number, text = 'x\n'): string {
  fs.mkdirSync(logsDir, { recursive: true })
  const full = path.join(logsDir, name)
  fs.writeFileSync(full, text)
  const at = new Date(Date.now() - ageMs)
  fs.utimesSync(full, at, at)
  return full
}

const listLogs = () => fs.readdirSync(logsDir).filter(n => n.startsWith('debug-') && n.endsWith('.log')).sort()

describe('logger.init applies the retention', () => {
  it('BUG-261 case: 13 logs from the last 9 days (3 of them auxiliary) all stay; the 20-day-old one beyond the 10 goes', () => {
    for (let i = 0; i < 10; i++) writeLog(`debug-202611${String(20 + i).padStart(2, '0')}-080000.log`, (i * 0.9 + 0.2) * DAY)
    for (let i = 0; i < 3; i++) writeLog(`debug-202612${String(i + 1).padStart(2, '0')}-070000.second-instance.log`, (i + 0.3) * DAY)
    writeLog('debug-20261113-080000.log', 20 * DAY)
    writeLog('debug-20261112-080000.installer-quit.log', 21 * DAY)
    mod.logger.init(userData)
    const after = listLogs()
    expect(after).toHaveLength(10 + 3 + 1) // + this startup's own file
    expect(after).not.toContain('debug-20261113-080000.log')
    expect(after).not.toContain('debug-20261112-080000.installer-quit.log')
  })

  it('the manual cleanup (Settings → "Cleanup old logs") is unchanged: the newest 10 by count', () => {
    for (let i = 0; i < 14; i++) writeLog(`debug-202612${String(i + 1).padStart(2, '0')}-080000.log`, (i + 1) * 0.2 * DAY)
    mod.logger.init(userData)
    expect(listLogs()).toHaveLength(15)
    expect(mod.logger.cleanupOldLogs(10)).toBe(5)
    expect(listLogs()).toHaveLength(10)
    expect(listLogs()).toContain(path.basename(mod.logger.getInfo().currentLogFilePath!))
  })
})

describe('logger.markAuxiliaryInstance', () => {
  it('renames the open log debug-<stamp>.<role>.log and keeps writing there', () => {
    const { logger } = mod
    logger.init(userData)
    const before = logger.getInfo().currentLogFilePath!
    logger.markAuxiliaryInstance('second-instance')
    const after = logger.getInfo().currentLogFilePath!
    expect(after).toBe(before.replace(/\.log$/, '.second-instance.log'))
    expect(fs.existsSync(before)).toBe(false)
    logger.log('[startup] second instance: handed off to the running BAT, skipping startup')
    const text = fs.readFileSync(after, 'utf-8')
    expect(text).toContain('[startup] Debug logging started')
    expect(text).toContain('handed off to the running BAT')
    expect(mod.isAuxiliaryLogName(path.basename(after))).toBe(true)
    expect(listLogs()).toEqual([path.basename(after)])
  })

  it('installer-quit; idempotent (a second call keeps the first role)', () => {
    const { logger } = mod
    logger.init(userData)
    logger.markAuxiliaryInstance('installer-quit')
    logger.markAuxiliaryInstance('second-instance')
    expect(path.basename(logger.getInfo().currentLogFilePath!)).toMatch(/^debug-\d{8}-\d{6}\.installer-quit\.log$/)
  })

  it('logging disabled at startup: a file opened later carries the role', () => {
    const { logger } = mod
    logger.init(userData, { loggingEnabled: false })
    logger.markAuxiliaryInstance('second-instance')
    expect(logger.getInfo().currentLogFilePath).toBeNull()
    logger.setConfig({ loggingEnabled: true })
    expect(path.basename(logger.getInfo().currentLogFilePath!)).toMatch(/\.second-instance\.log$/)
  })

  it('main.ts marks the log right after the lock check: request processes installer-quit, other lockless ones second-instance', () => {
    const main = fs.readFileSync(path.join(__dirname, '..', 'main.ts'), 'utf-8')
    const mark = main.indexOf("logger.markAuxiliaryInstance(installerQuitRequestProcess ? 'installer-quit' : 'second-instance')")
    expect(mark).toBeGreaterThan(0)
    expect(main.lastIndexOf('if (!gotTheLock || installerQuitRequestProcess)', mark)).toBeGreaterThan(main.indexOf('const installerQuitRequestProcess ='))
    expect(main.indexOf('const gotTheLock = app.requestSingleInstanceLock()')).toBeLessThan(mark)
    expect(main.match(/logger\.markAuxiliaryInstance\(/g)).toHaveLength(1)
  })

  it('a normal startup is unchanged: debug-<stamp>.log, not auxiliary', () => {
    mod.logger.init(userData)
    const name = path.basename(mod.logger.getInfo().currentLogFilePath!)
    expect(name).toMatch(/^debug-\d{8}-\d{6}\.log$/)
    expect(mod.isAuxiliaryLogName(name)).toBe(false)
    expect(mod.isAuxiliaryLogName('debug-20261203-080000-1.log')).toBe(false)
    expect(mod.isAuxiliaryLogName('debug-legacy-20261203-080000.log')).toBe(false)
    expect(mod.isAuxiliaryLogName('debug-20261203-080000.second-instance-1.log')).toBe(true)
    expect(mod.isAuxiliaryLogName('debug-20261203-080000-1.installer-quit.log')).toBe(true)
  })
})
