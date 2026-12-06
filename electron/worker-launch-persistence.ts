/**
 * BUG-263 / T1068: what main launched a dispatched Worker PTY with — its agent preset and the CT dispatch
 * flags (`CT_MODE` / `CT_INTERACTIVE`) — kept in `<userData>/worker-launches.json` and put back onto the
 * same process when BAT reopens and the Terminal Server (or the PTY holder) kept it running.
 *
 * Why: a PTY registered from the Terminal Server's list (T0108) knows none of its launch fields. A Worker tab
 * is saved without `agentPreset` on purpose (a tab with one types its agent's launch command when restored)
 * and `CT_MODE` is not saved at all, so before T1068 a reattached Worker lost its yolo decision
 * (`PtyManager.isYoloTerminal`: `whoami` `yolo`, the usage-limit auto continue) and its preset
 * (`isAgyTerminal`: agy OSC 7501 / plugin reports, the recovery rebuild's env, a codex Worker's `agent`).
 *
 * 🔴 Where the values come from: only main writes the store, only from the PtyInstance of a PTY that
 * `createWithCommand` created for a helper dispatch (`--mode` → `customEnv.CT_MODE`) or a panel dispatch
 * (`CT_MODE` = the bound Tower's declared mode, BUG-258 / T1039) — `PtyManager.markDispatchedWorker`. Never
 * a renderer tab, a `pty:create` payload, a helper's query or the workspace env vars. The renderer never sees
 * these values, so a restored tab can never type a launch command because of them.
 * 🔴 How it is checked when BAT reopens (`decideWorkerLaunchRestore`): only onto the same process — the PTY
 * is on the Terminal Server's list, PtyManager registered it from that list (`isReattached`), and its pid there
 * is the pid stored (a ⏻ restart, the T0704 recovery or a new PTY under the id has another pid). Each value is
 * put back only where the PTY has none (`PtyManager.restoreWorkerLaunch`). Every entry is validated (ids,
 * preset id grammar, `CT_MODE` one of yolo / ask / off / on, `CT_INTERACTIVE` 0 / 1).
 *
 * The T0949 `TowerRolePersistence` pattern: `load` (whenReady, before the Terminal Server reconnects) reads
 * the previous process's entries as pending; `settle` (the Terminal Server's PTY list, or no surviving
 * server) puts back the ones that pass and drops the rest; `persist` (a dispatch, a PTY's pid, a PTY exit,
 * the recovery) writes the running dispatched Workers' launches plus the still-pending ones. Nothing is
 * written before `load`, nor when the content did not change. Never throws. Logs `[worker-launch] …` with a
 * terminal id's first 8 characters, the preset and the mode only. No token is ever in it.
 * Headless does not persist (bat-server has no Terminal Server to reattach).
 *
 * 🔴 No `electron` import (unit-tested without Electron).
 */
import * as fs from 'fs'
import * as path from 'path'
import { normalizeCtMode, type CtMode } from './ct-mode'

export const WORKER_LAUNCH_STORE_FILE = 'worker-launches.json'
/** Store format version (`{ version, workers: PersistedWorkerLaunch[] }`). */
export const WORKER_LAUNCH_STORE_VERSION = 1

/** The CT dispatch flags kept (the values `isYoloTerminal` and a CT Worker read). */
export interface WorkerLaunchCtEnv {
  CT_MODE: CtMode
  CT_INTERACTIVE?: '0' | '1'
}

/** What main launched a dispatched Worker PTY with (`PtyManager.getWorkerLaunch`). */
export interface WorkerLaunch {
  /** The PTY's pid (Terminal Server `pty:created` / `pty:list`). */
  pid: number
  agentPreset?: string
  ctMode?: CtMode
  ctInteractive?: '0' | '1'
}

/** One stored launch. Never a token, never output — ids, a pid, a preset id and the two CT flags only. */
export interface PersistedWorkerLaunch extends WorkerLaunch {
  terminalId: string
}

export type WorkerLaunchStoreRead =
  | { status: 'missing'; workers: [] }
  | { status: 'ok'; workers: PersistedWorkerLaunch[]; skipped: number }
  | { status: 'corrupt'; workers: []; error: string }

const TERMINAL_ID_PATTERN = /^[a-zA-Z0-9._-]+$/
/** An agent preset id (the T1067 saved-tab grammar); `none` is no preset. */
export const WORKER_LAUNCH_PRESET_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/

/** A preset id kept / put back, or null. */
export function workerLaunchPreset(raw: unknown): string | undefined {
  return typeof raw === 'string' && WORKER_LAUNCH_PRESET_PATTERN.test(raw) && raw !== 'none' ? raw : undefined
}

/**
 * The CT dispatch flags of an env, exactly as `isYoloTerminal` compares them (`CT_MODE` must already be one
 * of the four lowercase modes; `CT_INTERACTIVE` `0` / `1`). No valid `CT_MODE` → null (the interactive flag
 * alone is not kept).
 */
export function workerLaunchCtEnv(env: Record<string, string> | undefined): WorkerLaunchCtEnv | null {
  const mode = env?.CT_MODE
  if (typeof mode !== 'string' || normalizeCtMode(mode) !== mode) return null
  const interactive = env?.CT_INTERACTIVE
  return { CT_MODE: mode as CtMode, ...(interactive === '0' || interactive === '1' ? { CT_INTERACTIVE: interactive } : {}) }
}

function validWorkerLaunch(raw: unknown): PersistedWorkerLaunch | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const { terminalId, pid, agentPreset, ctMode, ctInteractive } = raw as Record<string, unknown>
  if (typeof terminalId !== 'string' || !TERMINAL_ID_PATTERN.test(terminalId)) return null
  if (typeof pid !== 'number' || !Number.isSafeInteger(pid) || pid <= 0) return null
  const out: PersistedWorkerLaunch = { terminalId, pid }
  if (agentPreset !== undefined) {
    const preset = workerLaunchPreset(agentPreset)
    if (!preset) return null
    out.agentPreset = preset
  }
  if (ctMode !== undefined) {
    if (typeof ctMode !== 'string' || normalizeCtMode(ctMode) !== ctMode) return null
    out.ctMode = ctMode as CtMode
  }
  if (ctInteractive !== undefined) {
    if (ctInteractive !== '0' && ctInteractive !== '1') return null
    if (!out.ctMode) return null
    out.ctInteractive = ctInteractive
  }
  if (!out.agentPreset && !out.ctMode) return null
  return out
}

/** Reads the store. Missing → `missing`; unreadable / another version / no `workers` array → `corrupt`; invalid entries skipped. */
export function readWorkerLaunchStore(filePath: string): WorkerLaunchStoreRead {
  let text: string
  try {
    text = fs.readFileSync(filePath, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') return { status: 'missing', workers: [] }
    return { status: 'corrupt', workers: [], error: error instanceof Error ? error.message : String(error) }
  }
  try {
    const parsed = JSON.parse(text) as { version?: unknown; workers?: unknown }
    if (!parsed || typeof parsed !== 'object' || parsed.version !== WORKER_LAUNCH_STORE_VERSION || !Array.isArray(parsed.workers)) {
      return { status: 'corrupt', workers: [], error: 'unexpected format' }
    }
    const workers: PersistedWorkerLaunch[] = []
    for (const raw of parsed.workers as unknown[]) {
      const worker = validWorkerLaunch(raw)
      if (worker && !workers.some(w => w.terminalId === worker.terminalId)) workers.push(worker)
    }
    return { status: 'ok', workers, skipped: parsed.workers.length - workers.length }
  } catch (error) {
    return { status: 'corrupt', workers: [], error: error instanceof Error ? error.message : String(error) }
  }
}

function bodyOfWorkers(workers: readonly PersistedWorkerLaunch[]): string {
  return JSON.stringify({ version: WORKER_LAUNCH_STORE_VERSION, workers }, null, 2) + '\n'
}

/** Writes the store atomically (temp file + rename, POSIX 0600). Throws on failure. */
export function writeWorkerLaunchStore(filePath: string, workers: readonly PersistedWorkerLaunch[]): void {
  const tmp = path.join(path.dirname(filePath), `.${path.basename(filePath)}.${process.pid}.tmp`)
  fs.writeFileSync(tmp, bodyOfWorkers(workers), { encoding: 'utf8', mode: 0o600 })
  try {
    fs.renameSync(tmp, filePath)
  } catch (error) {
    try { fs.rmSync(tmp, { force: true }) } catch { /* best-effort */ }
    throw error
  }
}

export type WorkerLaunchRestoreDecision =
  | { restore: true }
  | { restore: false; reason: 'not-running' | 'not-reattached' | 'pid-unknown' | 'pid-mismatch' }

/**
 * Whether a stored launch goes back onto running PTY `id`: it runs, PtyManager registered it from the
 * Terminal Server's list (not created / restarted / rebuilt by this process), and its pid is the stored one.
 */
export function decideWorkerLaunchRestore(
  stored: Pick<PersistedWorkerLaunch, 'pid'>,
  current: { alive: boolean; reattached: boolean; pid?: number },
): WorkerLaunchRestoreDecision {
  if (!current.alive) return { restore: false, reason: 'not-running' }
  if (!current.reattached) return { restore: false, reason: 'not-reattached' }
  if (current.pid === undefined) return { restore: false, reason: 'pid-unknown' }
  if (current.pid !== stored.pid) return { restore: false, reason: 'pid-mismatch' }
  return { restore: true }
}

/** What was put back (`PtyManager.restoreWorkerLaunch`); false = no such PTY / not reattached. */
export type WorkerLaunchRestoreResult = false | { agentPreset: boolean; ctMode: boolean }

/** What `WorkerLaunchPersistence` reads from / puts back into PtyManager (the class satisfies it). */
export interface WorkerLaunchPtySource {
  listTerminalIds(): string[]
  /** The launch of running dispatched Worker PTY `id` with a known pid (else null). */
  getWorkerLaunch(id: string): WorkerLaunch | null
  getPid(id: string): number | undefined
  isReattached(id: string): boolean
  /** Puts a stored launch back onto reattached PTY `id` (each value only where it has none). */
  restoreWorkerLaunch(id: string, launch: Omit<WorkerLaunch, 'pid'>): WorkerLaunchRestoreResult
}

export interface WorkerLaunchPersistenceOptions {
  /** null until the PtyManager exists. */
  getPtyManager(): WorkerLaunchPtySource | null
  log: { log(message: string): void; warn(message: string): void }
}

/** Log form of a terminal id (first 8 characters). */
function shortId(id: string): string {
  return id.slice(0, 8)
}

/** Electron's dispatched Worker launch store (see the file comment). */
export class WorkerLaunchPersistence {
  private filePath: string | null = null
  private pending = new Map<string, PersistedWorkerLaunch>()
  private lastWritten: string | null = null

  constructor(private readonly opts: WorkerLaunchPersistenceOptions) {}

  load(filePath: string): WorkerLaunchStoreRead['status'] {
    if (this.filePath) return 'ok'
    const name = path.basename(filePath)
    const stored = readWorkerLaunchStore(filePath)
    if (stored.status === 'corrupt') {
      this.opts.log.warn(`[worker-launch] ${name} unreadable (${stored.error}) — nothing restored`)
    } else if (stored.status === 'ok') {
      for (const worker of stored.workers) this.pending.set(worker.terminalId, worker)
      if (stored.workers.length > 0 || stored.skipped > 0) {
        this.opts.log.log(`[worker-launch] loaded ${stored.workers.length} entr${stored.workers.length === 1 ? 'y' : 'ies'} from ${name}${stored.skipped > 0 ? ` (${stored.skipped} invalid skipped)` : ''} — pending the Terminal Server's PTY list`)
      }
    }
    this.filePath = filePath
    if (stored.status === 'corrupt' || (stored.status === 'ok' && stored.skipped > 0)) this.persist()
    else this.lastWritten = stored.status === 'ok' ? bodyOfWorkers(this.entries()) : bodyOfWorkers([])
    return stored.status
  }

  hasPending(): boolean {
    return this.pending.size > 0
  }

  /** The Terminal Server's PTY list (`isAlive`), or no surviving server (`() => false`): put back / drop. */
  settle(isAlive: (terminalId: string) => boolean, reason: string): void {
    if (this.pending.size === 0) return
    const pm = this.opts.getPtyManager()
    for (const stored of this.pending.values()) {
      const id = stored.terminalId
      const alive = !!pm && isAlive(id)
      let decision: WorkerLaunchRestoreDecision
      try {
        decision = decideWorkerLaunchRestore(stored, {
          alive,
          reattached: alive ? pm!.isReattached(id) : false,
          pid: alive ? pm!.getPid(id) : undefined,
        })
      } catch {
        decision = { restore: false, reason: 'not-running' }
      }
      if (!decision.restore) {
        this.opts.log.log(`[worker-launch] not restored: terminal=${shortId(id)} (${decision.reason}; ${reason})`)
        continue
      }
      const { terminalId: _id, pid: _pid, ...launch } = stored
      let result: WorkerLaunchRestoreResult = false
      try {
        result = pm!.restoreWorkerLaunch(id, launch)
      } catch (error) {
        this.opts.log.warn(`[worker-launch] restore of terminal=${shortId(id)} failed: ${error instanceof Error ? error.message : String(error)}`)
      }
      if (!result) {
        this.opts.log.log(`[worker-launch] not restored: terminal=${shortId(id)} (not-reattached; ${reason})`)
        continue
      }
      const preset = stored.agentPreset ? `${stored.agentPreset}${result.agentPreset ? '' : ' (kept the PTY\'s)'}` : 'none'
      const mode = stored.ctMode ? `${stored.ctMode}${result.ctMode ? '' : ' (kept the PTY\'s)'}` : 'none'
      this.opts.log.log(`[worker-launch] restored: terminal=${shortId(id)} preset=${preset} mode=${mode} (${reason})`)
    }
    this.pending.clear()
    this.persist()
  }

  /** The entries to store: running dispatched Workers' launches (current values win), then the pending ones. */
  entries(): PersistedWorkerLaunch[] {
    const out = new Map<string, PersistedWorkerLaunch>()
    const pm = this.opts.getPtyManager()
    for (const id of pm?.listTerminalIds() ?? []) {
      let launch: WorkerLaunch | null = null
      try { launch = pm!.getWorkerLaunch(id) } catch { /* not stored */ }
      if (!launch) continue
      const entry = validWorkerLaunch({ terminalId: id, ...launch })
      if (entry) out.set(id, entry)
    }
    for (const worker of this.pending.values()) {
      if (!out.has(worker.terminalId)) out.set(worker.terminalId, { ...worker })
    }
    return [...out.values()]
  }

  persist(): void {
    if (!this.filePath) return
    try {
      const workers = this.entries()
      const body = bodyOfWorkers(workers)
      if (body === this.lastWritten) return
      writeWorkerLaunchStore(this.filePath, workers)
      this.lastWritten = body
    } catch (error) {
      this.opts.log.warn(`[worker-launch] could not write ${path.basename(this.filePath)}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
}
