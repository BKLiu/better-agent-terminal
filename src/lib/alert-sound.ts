/**
 * T1057 (src/lib/worker-alerts.ts): plays a Worker / Tower alert's sound and shows its system
 * notification, in the window that holds the tab (WorkerAlertController decides which window).
 *   - built-in sounds are synthesized with WebAudio (no bundled audio assets)
 *   - a custom file is read by main (`workerAlert.readSound`, local IPC, trusted paths only) and played
 *     from a Blob URL — no `file://` (a dev-server origin cannot load it)
 *   - a BAT window has focus and `alsoWhenFocused` is off → nothing at all
 * Failures are logged, never thrown. 🔴 Logs carry kinds / tab ids / work order ids only, never a
 * report message or question text (D155 / T0607).
 */
import {
  hasWorkerAlertSound,
  isWorkerAlertConfigActive,
  type WorkerAlert,
  type WorkerAlertConfig,
  type WorkerAlertSettings,
} from './worker-alerts'

type Log = (msg: string) => void

function defaultLog(msg: string): void {
  window.electronAPI?.debug?.log?.(msg)
}

/** Notes of the built-in sounds: [frequency Hz, start s, duration s]. */
export const BUILTIN_ALERT_NOTES: Record<'chime' | 'ding', ReadonlyArray<readonly [number, number, number]>> = {
  chime: [[880, 0, 0.18], [1318.5, 0.14, 0.32]],
  ding: [[1046.5, 0, 0.45]],
}

let audioContext: AudioContext | null = null

function playBuiltin(sound: 'chime' | 'ding', volume: number): void {
  const Ctor = (globalThis as unknown as { AudioContext?: typeof AudioContext }).AudioContext
  if (!Ctor) throw new Error('AudioContext not supported')
  audioContext ??= new Ctor()
  const ctx = audioContext
  void ctx.resume?.()
  const gainMax = Math.max(0.0001, (volume / 100) * 0.4)
  for (const [freq, start, duration] of BUILTIN_ALERT_NOTES[sound]) {
    const t0 = ctx.currentTime + start
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(gainMax, t0 + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t0)
    osc.stop(t0 + duration + 0.02)
  }
}

/** Custom sound path → Blob URL (read once per path; a newly picked file is forgotten first). */
const customUrls = new Map<string, string>()

export function forgetCustomSound(path: string | undefined): void {
  if (!path) return
  const url = customUrls.get(path)
  if (url) URL.revokeObjectURL(url)
  customUrls.delete(path)
}

async function playCustom(path: string, volume: number, log: Log): Promise<void> {
  let url = customUrls.get(path)
  if (!url) {
    const result = await window.electronAPI.workerAlert.readSound(path)
    if (!result.ok) {
      log(`[worker-alert] custom sound not played: ${result.reason}`)
      return
    }
    url = URL.createObjectURL(new Blob([result.data as Uint8Array<ArrayBuffer>], { type: result.mime }))
    customUrls.set(path, url)
  }
  const audio = new Audio(url)
  audio.volume = Math.min(1, Math.max(0, volume / 100))
  await audio.play()
}

/** Plays `config`'s sound (also the Settings preview). */
export async function playWorkerAlertSound(config: WorkerAlertConfig, log: Log = defaultLog): Promise<void> {
  if (!hasWorkerAlertSound(config)) return
  try {
    if (config.sound === 'custom') await playCustom(config.customSoundPath!, config.volume, log)
    else if (config.sound === 'chime' || config.sound === 'ding') playBuiltin(config.sound, config.volume)
  } catch (e) {
    log(`[worker-alert] sound failed: ${e instanceof Error ? e.message : String(e)}`)
  }
}

export interface WorkerAlertRunDeps {
  hasFocusedWindow(): Promise<boolean>
  notify(title: string, body: string): Promise<unknown>
  play(config: WorkerAlertConfig): Promise<void>
  log: Log
}

const defaultRunDeps = (): WorkerAlertRunDeps => ({
  hasFocusedWindow: () => window.electronAPI.workerAlert.hasFocusedWindow(),
  notify: (title, body) => window.electronAPI.workerAlert.notify(title, body),
  play: config => playWorkerAlertSound(config),
  log: defaultLog,
})

/**
 * Runs one alert by its settings. `text` = the notification's title / body, built by the caller from
 * work order ids and the Tower tab's title — no message content.
 */
export async function runWorkerAlert(
  alert: WorkerAlert,
  settings: WorkerAlertSettings,
  text: { title: string; body: string },
  deps: WorkerAlertRunDeps = defaultRunDeps(),
): Promise<'off' | 'focused' | 'done'> {
  const config = settings[alert.kind]
  if (!isWorkerAlertConfigActive(config)) return 'off'
  const what = `kind=${alert.kind}${alert.mode ? ` mode=${alert.mode}` : ''} tab=${alert.tabId} tower=${alert.towerId} workorders=${alert.workorders.join(',') || '-'}`
  let focused = false
  try {
    focused = await deps.hasFocusedWindow()
  } catch { /* unknown → treat as background */ }
  if (focused && !settings.alsoWhenFocused) {
    deps.log(`[worker-alert] ${what} skipped=focused`)
    return 'focused'
  }
  const sound = hasWorkerAlertSound(config) ? config.sound : 'off'
  deps.log(`[worker-alert] ${what} sound=${sound} notify=${config.systemNotification}`)
  if (config.systemNotification) {
    try {
      await deps.notify(text.title, text.body)
    } catch (e) {
      deps.log(`[worker-alert] notify failed: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  if (sound !== 'off') await deps.play(config)
  return 'done'
}
