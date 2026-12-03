/**
 * PLAN-072 #1 / T1046 (D685): what BAT knows when Windows ends the session (shutdown, restart, log off), and
 * whether the computer restarted since the previous Terminal Server started.
 *
 * T1043 measured it (Electron 45, Windows): Windows ends the PTY holder and the shells without telling them
 * (the holder is `DETACHED_PROCESS` with no window, so it gets no console control event and no
 * `WM_QUERYENDSESSION`); BAT's main process never runs `before-quit` / `will-quit` (Electron ends the process
 * right after the last `session-end` handler returns, so nothing asynchronous runs). On the next start (same
 * version) only the orphan cleanup ran and the claude session ids were lost.
 *
 * (a) `SessionEndRecorder`: main hooks `session-end` on every window (`browser-window-created`, win32 only);
 * Electron sends one `WM_ENDSESSION` to all windows, so the recorder writes once per process (guard). It writes
 * synchronously (temp file + rename, owner-only) `<userData>/session-end-record.json`: version, time, `reasons`,
 * the PTYs (id / cwd) and their claude sessions — the same snapshot as `InstallerQuitController.collect`.
 * 🔴 Only `session-end` writes, never `query-session-end` (it may be followed by `WM_ENDSESSION(FALSE)`: a
 * cancelled shutdown would leave a wrong record). Never `preventDefault`, no flush-save (asynchronous work does
 * not run there), every exception is swallowed: nothing may hold up the shutdown.
 *
 * The next start reads it once and deletes it (`takeSessionEndRecord`, whenReady before the Terminal Server
 * starts); electron/upgrade-interruption.ts uses it only when that start ran the orphan cleanup — a Terminal
 * Server that survived (Restart Manager closed only BAT, `close-app`) means the shells were not ended, so the
 * record is dropped with one log line.
 *
 * (b′) `detectShutdownInterruption`: without a record (a power cut, a blue screen, a held power button), the
 * orphan cleanup compares the boot time (`bootTimeFromUptime`, from `os.uptime()`) with the old pid file's
 * mtime (`readServerStartedAt`: the Terminal Server writes it once at start; read before the cleanup deletes
 * it). Booted later than that, plus `SHUTDOWN_BOOT_GRACE_MS` → the computer restarted since the previous
 * Terminal Server started. Fast startup (hybrid shutdown: the kernel hibernates, uptime keeps counting) is
 * not seen this way; (a) covers it when the shutdown was orderly.
 *
 * 🔴 No `electron` import; no path at import time (main passes the userData path). Never throws. Logs
 * `[session-end] …` with counts, `reasons` and the result only — no cwd, no session id, no token.
 */
import * as fs from 'fs'
import * as path from 'path'
import { buildInstallerQuitRecord } from './installer-quit-request'
import type { OrphanPtyEntry, PendingClaudeSession } from './upgrade-interruption'

export const SESSION_END_RECORD_FILE = 'session-end-record.json'
const SESSION_END_RECORD_SCHEMA = 1
const VERSION_PATTERN = /^[0-9A-Za-z.+-]{1,64}$/

/**
 * (b′) Booted at least this much later than the previous Terminal Server started → a restart. The boot time
 * is derived from the wall clock (`Date.now() - os.uptime()`), which a time sync after boot can move by
 * seconds; 30 s keeps a server started right after boot (BAT in the startup folder) from looking older than
 * the boot. A real restart is far beyond it (the server ran before the shutdown, plus shutdown and boot).
 */
export const SHUTDOWN_BOOT_GRACE_MS = 30_000

/** The `reasons` Electron reports on win32 (`WindowSessionEndEvent.reasons`); anything else is dropped. */
export type SessionEndReason = 'shutdown' | 'close-app' | 'critical' | 'logoff'
const SESSION_END_REASONS: readonly SessionEndReason[] = ['shutdown', 'close-app', 'critical', 'logoff']

export interface SessionEndLogger {
  log(message: string): void
}

/** What the previous BAT knew when Windows ended the session. */
export interface SessionEndRecord {
  schema: 1
  /** The version that was running. */
  version: string
  /** When `session-end` arrived (ms epoch). */
  at: number
  reasons: SessionEndReason[]
  ptys: OrphanPtyEntry[]
  claudeSessions: PendingClaudeSession[]
}

/** Known reasons only, each once, in Electron's order. */
export function normalizeSessionEndReasons(raw: unknown): SessionEndReason[] {
  if (!Array.isArray(raw)) return []
  const out: SessionEndReason[] = []
  for (const reason of raw) {
    if (typeof reason === 'string' && (SESSION_END_REASONS as readonly string[]).includes(reason) && !out.includes(reason as SessionEndReason)) {
      out.push(reason as SessionEndReason)
    }
  }
  return out
}

/** The record as written and as read back (ids, cwd and sessions cleaned like the installer quit record's). */
export function buildSessionEndRecord(input: {
  version: string
  at: number
  reasons: unknown
  ptys: readonly unknown[]
  claudeSessions: readonly unknown[]
}): SessionEndRecord {
  // the installer quit record's cleaning (id / cwd / session id patterns, size limits): one implementation
  const cleaned = buildInstallerQuitRecord({ version: input.version, source: 'running-app', ptys: input.ptys, claudeSessions: input.claudeSessions })
  return {
    schema: SESSION_END_RECORD_SCHEMA,
    version: VERSION_PATTERN.test(input.version) ? input.version : 'unknown',
    at: Number.isFinite(input.at) && input.at > 0 ? Math.floor(input.at) : 0,
    reasons: normalizeSessionEndReasons(input.reasons),
    ptys: cleaned.ptys,
    claudeSessions: cleaned.claudeSessions,
  }
}

/** Writes the record (temp file + rename, owner-only), synchronously. Returns false on failure; never throws. */
export function writeSessionEndRecord(filePath: string, record: SessionEndRecord): boolean {
  const tmp = path.join(path.dirname(filePath), `.${path.basename(filePath)}.${process.pid}.tmp`)
  try {
    fs.writeFileSync(tmp, JSON.stringify(record, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 })
    fs.renameSync(tmp, filePath)
    return true
  } catch {
    try { fs.rmSync(tmp, { force: true }) } catch { /* best-effort */ }
    return false
  }
}

export type SessionEndRecordRead =
  | { status: 'missing' }
  | { status: 'invalid' }
  | { status: 'ok'; record: SessionEndRecord }

/** Reads the record; never throws. Anything but schema 1 with a valid version and a `ptys` array is `invalid`. */
export function readSessionEndRecord(filePath: string): SessionEndRecordRead {
  let text: string
  try {
    text = fs.readFileSync(filePath, 'utf8')
  } catch (error) {
    return (error as NodeJS.ErrnoException)?.code === 'ENOENT' ? { status: 'missing' } : { status: 'invalid' }
  }
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object' || parsed.schema !== SESSION_END_RECORD_SCHEMA) return { status: 'invalid' }
    if (typeof parsed.version !== 'string' || !VERSION_PATTERN.test(parsed.version)) return { status: 'invalid' }
    if (!Array.isArray(parsed.ptys)) return { status: 'invalid' }
    return {
      status: 'ok',
      record: buildSessionEndRecord({
        version: parsed.version,
        at: typeof parsed.at === 'number' ? parsed.at : 0,
        reasons: parsed.reasons,
        ptys: parsed.ptys,
        claudeSessions: Array.isArray(parsed.claudeSessions) ? parsed.claudeSessions : [],
      }),
    }
  } catch {
    return { status: 'invalid' }
  }
}

/**
 * The next start (whenReady, before the Terminal Server starts): reads the record and deletes it, so it is
 * used once whatever the check decides. Returns null when there is none / it is invalid.
 */
export function takeSessionEndRecord(filePath: string, logger: SessionEndLogger): SessionEndRecord | null {
  const read = readSessionEndRecord(filePath)
  if (read.status === 'missing') return null
  try {
    fs.rmSync(filePath, { force: true })
  } catch {
    logger.log(`[session-end] could not remove ${path.basename(filePath)}`)
  }
  if (read.status === 'invalid') {
    logger.log(`[session-end] ${path.basename(filePath)} unreadable — ignored`)
    return null
  }
  const { record } = read
  logger.log(`[session-end] record found: version=${record.version} reasons=${record.reasons.join(',') || 'none'} ptys=${record.ptys.length} claude-sessions=${record.claudeSessions.length}`)
  return record
}

export interface SessionEndRecorderDeps {
  version: string
  /** The running PTYs and their claude sessions (main: the same snapshot as the installer quit's `collect`). */
  collect(): { ptys: readonly unknown[]; claudeSessions: readonly unknown[] }
  /** `writeSessionEndRecord` to `<userData>/session-end-record.json`. */
  writeRecord(record: SessionEndRecord): boolean
  logger: SessionEndLogger
  /** Tests only (default `Date.now`). */
  now?(): number
}

/**
 * One process's `session-end` handler (win32). The first call writes the record; later calls (Electron sends
 * the event to every window) do nothing. Never throws, never blocks beyond the synchronous write.
 */
export class SessionEndRecorder {
  private written = false

  constructor(private readonly deps: SessionEndRecorderDeps) {}

  /** True once a call has run (whatever its result). */
  get handled(): boolean {
    return this.written
  }

  /** `reasons` = `WindowSessionEndEvent.reasons`. */
  record(reasons: unknown): void {
    if (this.written) return
    this.written = true
    let result = 'failed'
    let ptyCount = 0
    let sessionCount = 0
    let normalized: SessionEndReason[] = []
    try {
      normalized = normalizeSessionEndReasons(reasons)
      let snapshot: { ptys: readonly unknown[]; claudeSessions: readonly unknown[] }
      try {
        snapshot = this.deps.collect()
      } catch {
        snapshot = { ptys: [], claudeSessions: [] }
      }
      const record = buildSessionEndRecord({
        version: this.deps.version,
        at: this.deps.now ? this.deps.now() : Date.now(),
        reasons: normalized,
        ptys: Array.isArray(snapshot?.ptys) ? snapshot.ptys : [],
        claudeSessions: Array.isArray(snapshot?.claudeSessions) ? snapshot.claudeSessions : [],
      })
      ptyCount = record.ptys.length
      sessionCount = record.claudeSessions.length
      result = this.deps.writeRecord(record) ? 'written' : 'write-failed'
    } catch {
      result = 'failed'
    }
    try {
      this.deps.logger.log(`[session-end] reasons=${normalized.join(',') || 'none'} ptys=${ptyCount} claude-sessions=${sessionCount} result=${result}`)
    } catch { /* never in the way of the shutdown */ }
  }
}

/** (b′) The boot time (ms epoch) from `os.uptime()` seconds; null when either value is unusable. */
export function bootTimeFromUptime(nowMs: number, uptimeSeconds: number): number | null {
  if (!Number.isFinite(nowMs) || !Number.isFinite(uptimeSeconds) || uptimeSeconds < 0 || nowMs <= 0) return null
  return nowMs - uptimeSeconds * 1000
}

/** (b′) When the previous Terminal Server started: the pid file's mtime (read only), or null. Never throws. */
export function readServerStartedAt(pidFilePath: string): number | null {
  try {
    const mtime = fs.statSync(pidFilePath).mtimeMs
    return Number.isFinite(mtime) && mtime > 0 ? mtime : null
  } catch {
    return null
  }
}

/**
 * (b′) The computer restarted since the previous Terminal Server started: the boot is later than the pid
 * file's mtime by more than the grace. Unknown values → false (no notice without evidence).
 */
export function detectShutdownInterruption(input: { bootTimeMs: number | null; serverStartedAtMs: number | null; graceMs?: number }): boolean {
  const { bootTimeMs, serverStartedAtMs } = input
  if (typeof bootTimeMs !== 'number' || !Number.isFinite(bootTimeMs)) return false
  if (typeof serverStartedAtMs !== 'number' || !Number.isFinite(serverStartedAtMs) || serverStartedAtMs <= 0) return false
  const grace = typeof input.graceMs === 'number' && Number.isFinite(input.graceMs) && input.graceMs >= 0 ? input.graceMs : SHUTDOWN_BOOT_GRACE_MS
  return bootTimeMs > serverStartedAtMs + grace
}
