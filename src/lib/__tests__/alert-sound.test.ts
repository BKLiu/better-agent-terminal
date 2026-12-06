/**
 * T1057: src/lib/alert-sound.ts `runWorkerAlert` — what one alert does by its settings: nothing when
 * off (not even the focus check), nothing while BAT is focused unless `alsoWhenFocused`, else the
 * system notification and / or the sound; logs carry ids only; failures never throw.
 */
import { describe, expect, test, vi } from 'vitest'
import { BUILTIN_ALERT_NOTES, playWorkerAlertSound, runWorkerAlert, type WorkerAlertRunDeps } from '../alert-sound'
import { normalizeWorkerAlertSettings, type WorkerAlert } from '../worker-alerts'

const ALERT: WorkerAlert = { kind: 'complete', mode: 'yolo', tabId: 'tower', towerId: 'tower', workorders: ['T0001'] }
const TEXT = { title: 'T0001', body: 'Tower' }

function deps(focused: boolean): WorkerAlertRunDeps & { logs: string[] } {
  const logs: string[] = []
  return {
    hasFocusedWindow: vi.fn(async () => focused),
    notify: vi.fn(async () => true),
    play: vi.fn(async () => {}),
    log: msg => { logs.push(msg) },
    logs,
  }
}

describe('runWorkerAlert', () => {
  test('off → nothing, not even the focus check', async () => {
    const d = deps(false)
    expect(await runWorkerAlert(ALERT, normalizeWorkerAlertSettings({}), TEXT, d)).toBe('off')
    expect(d.hasFocusedWindow).not.toHaveBeenCalled()
    expect(d.notify).not.toHaveBeenCalled()
    expect(d.play).not.toHaveBeenCalled()
    expect(d.logs).toEqual([])
  })

  test('background → notification + sound of that kind only', async () => {
    const d = deps(false)
    const settings = normalizeWorkerAlertSettings({ complete: { sound: 'ding', systemNotification: true }, question: { sound: 'chime' } })
    expect(await runWorkerAlert(ALERT, settings, TEXT, d)).toBe('done')
    expect(d.notify).toHaveBeenCalledWith('T0001', 'Tower')
    expect(d.play).toHaveBeenCalledWith(settings.complete)
    expect(d.logs).toEqual(['[worker-alert] kind=complete mode=yolo tab=tower tower=tower workorders=T0001 sound=ding notify=true'])
  })

  test('focused → skipped unless alsoWhenFocused', async () => {
    const d = deps(true)
    expect(await runWorkerAlert(ALERT, normalizeWorkerAlertSettings({ complete: { sound: 'ding' } }), TEXT, d)).toBe('focused')
    expect(d.play).not.toHaveBeenCalled()
    expect(await runWorkerAlert(ALERT, normalizeWorkerAlertSettings({ complete: { sound: 'ding' }, alsoWhenFocused: true }), TEXT, d)).toBe('done')
    expect(d.play).toHaveBeenCalledTimes(1)
    expect(d.notify).not.toHaveBeenCalled()
  })

  test('a failing notify or focus check still plays and does not throw', async () => {
    const d = deps(false)
    d.notify = vi.fn(async () => { throw new Error('boom') })
    d.hasFocusedWindow = vi.fn(async () => { throw new Error('gone') })
    expect(await runWorkerAlert(ALERT, normalizeWorkerAlertSettings({ complete: { sound: 'chime', systemNotification: true } }), TEXT, d)).toBe('done')
    expect(d.play).toHaveBeenCalledTimes(1)
    expect(d.logs.at(-1)).toBe('[worker-alert] notify failed: boom')
  })
})

describe('playWorkerAlertSound', () => {
  test('built-in sounds are notes, not files', () => {
    expect(BUILTIN_ALERT_NOTES.chime.length).toBeGreaterThan(0)
    expect(BUILTIN_ALERT_NOTES.ding.length).toBeGreaterThan(0)
  })

  test('no AudioContext (jsdom) → logged, not thrown; off / custom without file → nothing', async () => {
    const logs: string[] = []
    await playWorkerAlertSound({ sound: 'chime', volume: 50, systemNotification: false }, m => { logs.push(m) })
    expect(logs).toEqual(['[worker-alert] sound failed: AudioContext not supported'])
    await playWorkerAlertSound({ sound: 'off', volume: 50, systemNotification: false }, m => { logs.push(m) })
    await playWorkerAlertSound({ sound: 'custom', volume: 50, systemNotification: false }, m => { logs.push(m) })
    expect(logs).toHaveLength(1)
  })

  test('custom: a refused read is logged with its reason only', async () => {
    const readSound = vi.fn(async () => ({ ok: false as const, reason: 'not-allowed' }))
    ;(window as unknown as { electronAPI: unknown }).electronAPI = { workerAlert: { readSound } }
    const logs: string[] = []
    await playWorkerAlertSound({ sound: 'custom', customSoundPath: 'C:/x/secret-name.wav', volume: 50, systemNotification: false }, m => { logs.push(m) })
    expect(readSound).toHaveBeenCalledWith('C:/x/secret-name.wav')
    expect(logs).toEqual(['[worker-alert] custom sound not played: not-allowed'])
  })
})
