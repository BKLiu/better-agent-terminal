// @vitest-environment node
/**
 * T1057: electron/worker-alert-sound.ts — main reads a custom alert sound only from a path it trusts
 * (this BAT's settings.json `workerAlerts.*.customSoundPath`, or a path the picker returned), after
 * `path.resolve` (exact), with an extension allowlist and a 5 MB cap checked before and after the read;
 * failures are answers, never throws. Also: `terminal:notify` is untouched (the renderer decides yolo).
 */
import * as fs from 'fs'
import * as path from 'path'
import { describe, expect, it } from 'vitest'
import {
  PickedWorkerAlertSounds,
  isTrustedWorkerAlertSoundPath,
  readWorkerAlertSound,
  WORKER_ALERT_PICKED_MAX,
  WORKER_ALERT_SOUND_MAX_BYTES,
  type WorkerAlertSoundDeps,
} from '../worker-alert-sound'

const DIR = path.resolve('/sounds')
const SAVED = path.join(DIR, 'done.mp3')
const PICKED = path.join(DIR, 'ask.WAV')

function deps(over: Partial<WorkerAlertSoundDeps> = {}, files: Record<string, number> = { [SAVED]: 10, [PICKED]: 20 }): WorkerAlertSoundDeps & { read: string[] } {
  const read: string[] = []
  return {
    readSettings: () => ({ workerAlerts: { complete: { sound: 'custom', customSoundPath: SAVED } } }),
    pickedPaths: new Set([PICKED]),
    stat: async p => {
      if (!(p in files)) throw new Error('ENOENT')
      return { size: files[p], mtimeMs: 5, isFile: () => true }
    },
    readFile: async p => { read.push(p); return new Uint8Array(files[p]) },
    read,
    ...over,
  }
}

describe('PickedWorkerAlertSounds', () => {
  function store(initial?: string) {
    const files = new Map<string, string>(initial === undefined ? [] : [['f', initial]])
    const logs: string[] = []
    const s = new PickedWorkerAlertSounds(() => 'f', {
      read: p => { const d = files.get(p); if (d === undefined) throw new Error('ENOENT'); return d },
      write: (p, d) => { files.set(p, d) },
      log: m => { logs.push(m) },
    })
    return { s, files, logs }
  }

  it('starts empty without a file or with a broken one; keeps absolute string paths only', () => {
    expect([...store().s.list()]).toEqual([])
    expect([...store('{oops').s.list()]).toEqual([])
    expect([...store(JSON.stringify({ paths: [SAVED, 3, 'relative.wav', PICKED] })).s.list()]).toEqual([SAVED, PICKED])
  })

  it('adds (moving a repeat to the end), keeps the newest WORKER_ALERT_PICKED_MAX, and saves', () => {
    const { s, files } = store(JSON.stringify({ paths: [SAVED, PICKED] }))
    s.add(SAVED)
    expect([...s.list()]).toEqual([PICKED, SAVED])
    for (let i = 0; i < WORKER_ALERT_PICKED_MAX; i++) s.add(path.join(DIR, `p${i}.wav`))
    expect(s.list().size).toBe(WORKER_ALERT_PICKED_MAX)
    expect(s.list().has(SAVED)).toBe(false)
    expect(JSON.parse(files.get('f')!).paths.at(-1)).toBe(path.join(DIR, `p${WORKER_ALERT_PICKED_MAX - 1}.wav`))
  })

  it('a failed save is logged without the path; the path stays trusted in this session', () => {
    const logs: string[] = []
    const err = Object.assign(new Error(`EPERM: ${SAVED}`), { code: 'EPERM' })
    const s = new PickedWorkerAlertSounds(() => 'f', { read: () => { throw new Error('x') }, write: () => { throw err }, log: m => { logs.push(m) } })
    s.add(SAVED)
    expect(s.list().has(SAVED)).toBe(true)
    expect(logs).toEqual(['[worker-alert] picked sounds not saved: EPERM'])
  })

  it('the file path is a getter: nothing is read before the first use', () => {
    let asked = 0
    const s = new PickedWorkerAlertSounds(() => { asked += 1; return 'f' }, { read: () => '{}', write: () => {}, log: () => {} })
    expect(asked).toBe(0)
    s.list()
    expect(asked).toBe(1)
  })
})

describe('readWorkerAlertSound', () => {
  it('reads a path saved in settings (any kind) or picked, with its mime type', async () => {
    const saved = await readWorkerAlertSound(SAVED, deps())
    expect(saved).toMatchObject({ ok: true, mime: 'audio/mpeg', mtimeMs: 5 })
    expect(saved.ok && saved.data.byteLength).toBe(10)
    expect(await readWorkerAlertSound(PICKED, deps())).toMatchObject({ ok: true, mime: 'audio/wav' })
    const reply = deps({ readSettings: () => ({ workerAlerts: { towerReply: { sound: 'custom', customSoundPath: SAVED } } }) })
    expect(await readWorkerAlertSound(SAVED, reply)).toMatchObject({ ok: true })
  })

  it('refuses any other path, a relative or traversing path, a non-string, unreadable settings', async () => {
    const d = deps()
    for (const p of [path.join(DIR, 'other.mp3'), 'done.mp3', path.join(DIR, '..', 'done.mp3'), 42, undefined, null, 'x'.repeat(5000)]) {
      expect(await readWorkerAlertSound(p, d)).toEqual({ ok: false, reason: 'not-allowed' })
    }
    expect(await readWorkerAlertSound(SAVED, deps({ readSettings: () => null }))).toEqual({ ok: false, reason: 'not-allowed' })
    expect(await readWorkerAlertSound(SAVED, deps({ readSettings: () => { throw new Error('bad json') } }))).toEqual({ ok: false, reason: 'not-allowed' })
    expect(d.read).toEqual([])
  })

  it('a trusted path written differently but resolving to the same file is allowed; case is not folded', () => {
    const d = deps()
    expect(isTrustedWorkerAlertSoundPath(path.join(DIR, 'x', '..', 'done.mp3'), d)).toBe(true)
    expect(isTrustedWorkerAlertSoundPath(path.join(DIR, 'DONE.mp3'), d)).toBe(false)
  })

  it('refuses a trusted path with another extension (no read)', async () => {
    const exe = path.join(DIR, 'x.exe')
    const d = deps({ pickedPaths: new Set([exe]) })
    expect(await readWorkerAlertSound(exe, d)).toEqual({ ok: false, reason: 'bad-extension' })
    expect(d.read).toEqual([])
  })

  it('missing, not a file, too large (before or after the read), unreadable → an answer, not a throw', async () => {
    expect(await readWorkerAlertSound(SAVED, deps({}, {}))).toEqual({ ok: false, reason: 'not-found' })
    expect(await readWorkerAlertSound(SAVED, deps({ stat: async () => ({ size: 1, mtimeMs: 1, isFile: () => false }) }))).toEqual({ ok: false, reason: 'not-found' })
    const big = deps({}, { [SAVED]: WORKER_ALERT_SOUND_MAX_BYTES + 1 })
    expect(await readWorkerAlertSound(SAVED, big)).toEqual({ ok: false, reason: 'too-large' })
    expect(big.read).toEqual([])
    const grew = deps({ readFile: async () => new Uint8Array(WORKER_ALERT_SOUND_MAX_BYTES + 1) })
    expect(await readWorkerAlertSound(SAVED, grew)).toEqual({ ok: false, reason: 'too-large' })
    expect(await readWorkerAlertSound(SAVED, deps({}, { [SAVED]: WORKER_ALERT_SOUND_MAX_BYTES }))).toMatchObject({ ok: true })
    expect(await readWorkerAlertSound(SAVED, deps({ readFile: async () => { throw new Error('EACCES') } }))).toEqual({ ok: false, reason: 'read-failed' })
  })
})

describe('source guards', () => {
  const ELECTRON_DIR = path.resolve(__dirname, '..')
  it('no electron import, no userData at import time', () => {
    const source = fs.readFileSync(path.join(ELECTRON_DIR, 'worker-alert-sound.ts'), 'utf8')
    expect(source).not.toMatch(/from ['"]electron['"]/)
    expect(source).not.toMatch(/getPath\(/)
  })

  it('terminal:notify is untouched: the notified payload has no yolo field (the renderer decides yolo)', () => {
    const source = fs.readFileSync(path.join(ELECTRON_DIR, 'handlers', 'terminal.ts'), 'utf8')
    expect(source).not.toMatch(/towerYolo|workerAlert|worker-alert/)
  })
})
