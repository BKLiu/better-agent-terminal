/**
 * T1057 (src/lib/worker-alerts.ts): main reads a custom alert sound for the renderer
 * (`worker-alert:read-sound`, a local `ipcMain.handle` — never proxied to a remote host, never a helper
 * channel). The renderer names a path, but main reads only a path it already trusts:
 *   - a `customSoundPath` in this BAT's own settings.json (`workerAlerts.<kind>.customSoundPath`), or
 *   - one the picker (`worker-alert:select-sound`) returned, kept in `<userData>/worker-alert-sounds.json`
 *     (`PickedWorkerAlertSounds`, newest `WORKER_ALERT_PICKED_MAX`): "preview" works before the settings
 *     save lands, and a remote window's settings live on the remote host.
 * Then: absolute, equal to a trusted path after `path.resolve` (exact string, no case folding), an
 * extension in `WORKER_ALERT_SOUND_EXTENSIONS`, `isFile()`, at most `WORKER_ALERT_SOUND_MAX_BYTES` —
 * checked on the `stat` before the read and on the bytes after it. Errors are answers, never throws.
 * 🔴 No `electron` import; the picked-list file path is a getter (no userData at import time).
 * Logs carry reason codes only (no path, no file content).
 */
import * as path from 'path'
import { normalizeWorkerAlertSettings, WORKER_ALERT_SOUND_EXTENSIONS } from '../src/lib/worker-alerts'

export const WORKER_ALERT_SOUND_MAX_BYTES = 5 * 1024 * 1024
/** Most picked paths kept in `<userData>/worker-alert-sounds.json` (newest last). */
export const WORKER_ALERT_PICKED_MAX = 20
export const WORKER_ALERT_PICKED_FILE = 'worker-alert-sounds.json'

const MIME_BY_EXT: Record<string, string> = {
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
}

export type WorkerAlertSoundRefusal = 'not-allowed' | 'bad-extension' | 'not-found' | 'too-large' | 'read-failed'

export type WorkerAlertSoundResult =
  | { ok: true; mime: string; data: Uint8Array; mtimeMs: number }
  | { ok: false; reason: WorkerAlertSoundRefusal }

export interface WorkerAlertSoundDeps {
  /** This BAT's settings.json (null = unreadable). */
  readSettings(): Record<string, unknown> | null
  /** Paths the picker returned (`PickedWorkerAlertSounds.list()`). */
  pickedPaths: ReadonlySet<string>
  stat(p: string): Promise<{ size: number; mtimeMs: number; isFile(): boolean }>
  readFile(p: string): Promise<Uint8Array>
}

/**
 * Paths the sound picker returned, kept in a local file so a remote window (whose settings.json is the
 * remote host's) still plays its local sound after a restart. Paths only. Lazy: an unreadable file =
 * empty, a failed write is logged (the path stays trusted in this session).
 */
export class PickedWorkerAlertSounds {
  private paths: string[] | null = null

  constructor(
    private readonly filePath: () => string,
    private readonly io: { read(p: string): string; write(p: string, data: string): void; log(msg: string): void },
  ) {}

  list(): ReadonlySet<string> {
    return new Set(this.load())
  }

  add(p: string): void {
    const paths = this.load().filter(x => x !== p)
    paths.push(p)
    this.paths = paths.slice(-WORKER_ALERT_PICKED_MAX)
    try {
      this.io.write(this.filePath(), JSON.stringify({ paths: this.paths }))
    } catch (e) {
      this.io.log(`[worker-alert] picked sounds not saved: ${e instanceof Error && 'code' in e ? String((e as NodeJS.ErrnoException).code) : 'error'}`)
    }
  }

  private load(): string[] {
    if (this.paths) return this.paths
    try {
      const parsed = JSON.parse(this.io.read(this.filePath())) as { paths?: unknown }
      this.paths = Array.isArray(parsed.paths)
        ? parsed.paths.filter((x): x is string => typeof x === 'string' && path.isAbsolute(x)).slice(-WORKER_ALERT_PICKED_MAX)
        : []
    } catch {
      this.paths = []
    }
    return this.paths
  }
}

export function workerAlertSoundExtension(p: string): string | null {
  const ext = path.extname(p).slice(1).toLowerCase()
  return WORKER_ALERT_SOUND_EXTENSIONS.includes(ext) ? ext : null
}

function samePath(a: string, b: string): boolean {
  return path.isAbsolute(a) && path.resolve(a) === path.resolve(b)
}

export function isTrustedWorkerAlertSoundPath(p: string, deps: Pick<WorkerAlertSoundDeps, 'readSettings' | 'pickedPaths'>): boolean {
  if (!path.isAbsolute(p)) return false
  for (const picked of deps.pickedPaths) if (samePath(picked, p)) return true
  let settings: Record<string, unknown> | null = null
  try {
    settings = deps.readSettings()
  } catch {
    settings = null
  }
  const alerts = normalizeWorkerAlertSettings(settings?.workerAlerts)
  return [alerts.question, alerts.complete, alerts.towerReply].some(c => !!c.customSoundPath && samePath(c.customSoundPath, p))
}

export async function readWorkerAlertSound(p: unknown, deps: WorkerAlertSoundDeps): Promise<WorkerAlertSoundResult> {
  if (typeof p !== 'string' || p.length > 4096 || !isTrustedWorkerAlertSoundPath(p, deps)) return { ok: false, reason: 'not-allowed' }
  const ext = workerAlertSoundExtension(p)
  if (!ext) return { ok: false, reason: 'bad-extension' }
  const resolved = path.resolve(p)
  let stat: Awaited<ReturnType<WorkerAlertSoundDeps['stat']>>
  try {
    stat = await deps.stat(resolved)
  } catch {
    return { ok: false, reason: 'not-found' }
  }
  if (!stat.isFile()) return { ok: false, reason: 'not-found' }
  if (stat.size > WORKER_ALERT_SOUND_MAX_BYTES) return { ok: false, reason: 'too-large' }
  try {
    const data = await deps.readFile(resolved)
    if (data.byteLength > WORKER_ALERT_SOUND_MAX_BYTES) return { ok: false, reason: 'too-large' }
    return { ok: true, mime: MIME_BY_EXT[ext], data, mtimeMs: stat.mtimeMs }
  } catch {
    return { ok: false, reason: 'read-failed' }
  }
}
