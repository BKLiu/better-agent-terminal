/**
 * T1057 Worker / Tower alerts (src/lib/worker-alerts.ts):
 *   - settings: absent / malformed → every kind off; volume clamped
 *   - ① question: a Worker tab entering "waits for its Tower / the user's answer" (not permission), once;
 *     the old CT `T#### 提問` notify; the structured `--ask` notify is left to the attention change
 *   - ② complete: B.1 a report to a Tower that did not declare yolo; B.2 a report to a Tower whose
 *     `terminal:role-changed` mode is yolo fires when the Tower's next turn (started after it) ends —
 *     not the turn already running, not after the 30 min arm
 *   - ③ towerReply: a Tower's turn end, except the one that fires B.2
 *   - the same kind within 2 s is one alert
 *   - WorkerAlertController: only the window holding the tab runs it; a kind that is off → no run, no log
 */
import { describe, expect, test, vi } from 'vitest'
import {
  WORKER_ALERT_ARM_TTL_MS,
  WORKER_ALERT_COALESCE_MS,
  WorkerAlertController,
  WorkerAlertTracker,
  hasWorkerAlertSound,
  isWorkerAlertConfigActive,
  isWorkerWaitingAttention,
  normalizeWorkerAlertSettings,
  type WorkerAlert,
  type WorkerAlertTerminal,
} from '../worker-alerts'
import type { TerminalAttentionEvent } from '../terminal-attention'
import { findReportingWorkers } from '../../stores/workspace-store'

const W1 = { id: 'w1', towerTerminalId: 'tower', workorder: 'T0001' }
const W2 = { id: 'w2', towerTerminalId: 'tower', workorder: 'T0002' }
const TOWER = { id: 'tower' }
const YOLO = { id: 'tower', role: 'tower', mode: 'yolo' }

const kinds = (r: { alerts: { kind: string }[] }) => r.alerts.map(a => a.kind)
const att = (id: string, over: Partial<TerminalAttentionEvent> = {}): TerminalAttentionEvent => ({ id, pendingQuestions: 0, ...over })

function tracker() {
  let now = 1_000_000
  const t = new WorkerAlertTracker({ now: () => now })
  return { t, advance: (ms: number) => { now += ms } }
}

describe('normalizeWorkerAlertSettings', () => {
  test('absent or malformed → all off, default volume', () => {
    for (const raw of [undefined, null, 42, 'x', {}, { question: 'x', complete: [] }]) {
      expect(normalizeWorkerAlertSettings(raw)).toEqual({
        question: { sound: 'off', volume: 70, systemNotification: false },
        complete: { sound: 'off', volume: 70, systemNotification: false },
        towerReply: { sound: 'off', volume: 70, systemNotification: false },
        alsoWhenFocused: false,
      })
    }
  })

  test('keeps valid values, clamps volume, drops an unknown sound / empty path', () => {
    const s = normalizeWorkerAlertSettings({
      question: { sound: 'custom', customSoundPath: 'C:\\a.wav', volume: 150, systemNotification: true },
      complete: { sound: 'beep', customSoundPath: '  ', volume: -3 },
      towerReply: { sound: 'ding', volume: 55.4 },
      alsoWhenFocused: true,
    })
    expect(s.question).toEqual({ sound: 'custom', customSoundPath: 'C:\\a.wav', volume: 100, systemNotification: true })
    expect(s.complete).toEqual({ sound: 'off', volume: 0, systemNotification: false })
    expect(s.towerReply).toEqual({ sound: 'ding', volume: 55, systemNotification: false })
    expect(s.alsoWhenFocused).toBe(true)
  })

  test('custom without a file plays nothing; notification alone is active', () => {
    expect(hasWorkerAlertSound({ sound: 'custom', volume: 50, systemNotification: false })).toBe(false)
    expect(isWorkerAlertConfigActive({ sound: 'custom', volume: 50, systemNotification: false })).toBe(false)
    expect(isWorkerAlertConfigActive({ sound: 'off', volume: 50, systemNotification: true })).toBe(true)
    expect(hasWorkerAlertSound({ sound: 'chime', volume: 50, systemNotification: false })).toBe(true)
  })
})

describe('① question', () => {
  test('waiting = tower / pending questions / hook question, elicitation, input — not permission, not busy', () => {
    expect(isWorkerWaitingAttention(att('w', { blockedReason: 'tower' }))).toBe(true)
    expect(isWorkerWaitingAttention(att('w', { pendingQuestions: 1 }))).toBe(true)
    for (const r of ['question', 'elicitation', 'input'] as const) expect(isWorkerWaitingAttention(att('w', { blockedReason: r }))).toBe(true)
    expect(isWorkerWaitingAttention(att('w', { blockedReason: 'permission' }))).toBe(false)
    expect(isWorkerWaitingAttention(att('w', { busy: true }))).toBe(false)
    expect(isWorkerWaitingAttention(null)).toBe(false)
  })

  test('fires on entering, not while staying, again after it ended', () => {
    const { t, advance } = tracker()
    expect(t.onAttention(att('w1', { blockedReason: 'question' }), W1).alerts).toEqual([
      { kind: 'question', tabId: 'w1', towerId: 'tower', workorders: ['T0001'] },
    ])
    advance(WORKER_ALERT_COALESCE_MS)
    expect(t.onAttention(att('w1', { blockedReason: 'tower', pendingQuestions: 1 }), W1).alerts).toEqual([])
    expect(t.onAttention(att('w1'), W1).alerts).toEqual([])
    expect(t.onAttention(att('w1', { pendingQuestions: 1 }), W1).alerts).toHaveLength(1)
  })

  test('permission → question fires; a tab that is not a Worker never does', () => {
    const { t } = tracker()
    expect(t.onAttention(att('w1', { blockedReason: 'permission' }), W1).alerts).toEqual([])
    expect(t.onAttention(att('w1', { blockedReason: 'question' }), W1).alerts).toHaveLength(1)
    expect(t.onAttention(att('x', { blockedReason: 'question' }), { id: 'x' }).alerts).toEqual([])
    expect(t.onAttention(att('y', { blockedReason: 'question' }), undefined).alerts).toEqual([])
  })

  test('old CT `T#### 提問` notify fires; structured `--ask` notify leaves it to the attention change', () => {
    const { t, advance } = tracker()
    expect(t.onNotify({ targetId: 'tower', message: 'T0001 提問', source: 'T0001' }, [W1]).alerts).toEqual([
      { kind: 'question', tabId: 'w1', towerId: 'tower', workorders: ['T0001'] },
    ])
    advance(WORKER_ALERT_COALESCE_MS)
    expect(t.onNotify({ targetId: 'tower', message: 'T0001 提問', source: 'T0001', questionId: 'q-1-2' }, [W1]).alerts).toEqual([])
  })
})

describe('② complete', () => {
  test('B.1: a report to a Tower that did not declare yolo fires at once; no Worker tab here → nothing', () => {
    const { t } = tracker()
    expect(t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' }, []).alerts).toEqual([])
    expect(t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' }, [W1])).toEqual({
      alerts: [{ kind: 'complete', mode: 'ask', tabId: 'w1', towerId: 'tower', workorders: ['T0001'] }],
      armed: false,
    })
  })

  test('yolo comes from the Tower declaration (role-changed mode); ask / no mode / another role = B.1', () => {
    const { t } = tracker()
    expect(t.isYoloTower('tower')).toBe(false)
    t.onRoleChanged({ id: 'tower', role: 'tower', mode: 'ask' })
    expect(t.isYoloTower('tower')).toBe(false)
    t.onRoleChanged(YOLO)
    expect(t.isYoloTower('tower')).toBe(true)
    // a later declaration without mode (older main / not recorded) → B.1
    t.onRoleChanged({ id: 'tower', role: 'tower' })
    expect(t.isYoloTower('tower')).toBe(false)
    t.onRoleChanged({ id: 'tower', role: 'worker', mode: 'yolo' })
    expect(t.isYoloTower('tower')).toBe(false)
    t.onRoleChanged(YOLO)
    t.onExit('tower')
    expect(t.isYoloTower('tower')).toBe(false)
  })

  test('B.2: fires when the yolo Tower turn that started after the report ends', () => {
    const { t } = tracker()
    t.onRoleChanged(YOLO)
    expect(t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' }, [W1])).toEqual({ alerts: [], armed: true })
    expect(t.onAttention(att('tower', { busy: true }), TOWER).alerts).toEqual([])
    expect(t.onAttention(att('tower'), TOWER).alerts).toEqual([
      { kind: 'complete', mode: 'yolo', tabId: 'tower', towerId: 'tower', workorders: ['T0001'] },
    ])
    // disarmed: the next turn end is a towerReply (③), not another completion
    t.onAttention(att('tower', { busy: true }), TOWER)
    expect(kinds(t.onAttention(att('tower'), TOWER))).toEqual(['towerReply'])
  })

  test('B.2: the turn already running when the report came does not count', () => {
    const { t } = tracker()
    t.onRoleChanged(YOLO)
    t.onAttention(att('tower', { busy: true }), TOWER)
    t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' }, [W1])
    expect(kinds(t.onAttention(att('tower'), TOWER))).toEqual(['towerReply'])
    t.onAttention(att('tower', { busy: true }), TOWER)
    expect(t.onAttention(att('tower'), TOWER).alerts.map(a => a.mode)).toEqual(['yolo'])
  })

  test('B.2: reports before the turn are one alert with every work order', () => {
    const { t } = tracker()
    t.onRoleChanged(YOLO)
    t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' }, [W1])
    t.onNotify({ targetId: 'tower', message: 'T0002 完成', source: 'T0002' }, [W2])
    t.onAttention(att('tower', { busy: true }), TOWER)
    expect(t.onAttention(att('tower'), TOWER).alerts).toEqual([
      { kind: 'complete', mode: 'yolo', tabId: 'tower', towerId: 'tower', workorders: ['T0001', 'T0002'] },
    ])
  })

  test('B.2: the arm expires after 30 minutes; the Tower exiting drops it', () => {
    const { t, advance } = tracker()
    expect(WORKER_ALERT_ARM_TTL_MS).toBe(30 * 60 * 1000)
    t.onRoleChanged(YOLO)
    t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' }, [W1])
    advance(WORKER_ALERT_ARM_TTL_MS - 1)
    expect(t.onAttention(att('tower', { blockedReason: 'permission' }), TOWER).expired).toEqual([])
    advance(1)
    const started = t.onAttention(att('tower', { busy: true }), TOWER)
    expect(started.expired).toEqual(['tower'])
    expect(kinds(t.onAttention(att('tower'), TOWER))).toEqual(['towerReply'])

    t.onRoleChanged(YOLO)
    t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' }, [W1])
    t.onExit('tower')
    t.onAttention(att('tower', { busy: true }), TOWER)
    expect(t.onAttention(att('tower'), TOWER).alerts).toEqual([])
  })

  test('the same kind within 2 s is one alert; other kinds are not held back', () => {
    const { t, advance } = tracker()
    expect(WORKER_ALERT_COALESCE_MS).toBe(2000)
    expect(t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' }, [W1]).alerts).toHaveLength(1)
    advance(WORKER_ALERT_COALESCE_MS - 1)
    expect(t.onNotify({ targetId: 'tower', message: 'T0002 完成', source: 'T0002' }, [W2]).alerts).toHaveLength(0)
    expect(t.onAttention(att('w1', { blockedReason: 'question' }), W1).alerts).toHaveLength(1)
    advance(1)
    expect(t.onNotify({ targetId: 'tower', message: 'T0002 完成', source: 'T0002' }, [W2]).alerts).toHaveLength(1)
  })
})

describe('③ towerReply', () => {
  const TOWER_TAB = { id: 'tower', tower: true }
  const REPLY = { kind: 'towerReply', tabId: 'tower', towerId: 'tower', workorders: [] }

  test('a Tower tab fires when a turn ends, not when it starts; a non-Tower tab never does', () => {
    const { t, advance } = tracker()
    expect(t.onAttention(att('tower', { busy: true }), TOWER_TAB).alerts).toEqual([])
    expect(t.onAttention(att('tower'), TOWER_TAB).alerts).toEqual([REPLY])
    expect(t.onAttention(att('tower', { blockedReason: 'permission' }), TOWER_TAB).alerts).toEqual([])
    advance(WORKER_ALERT_COALESCE_MS)
    t.onAttention(att('tower', { busy: true }), TOWER_TAB)
    expect(t.onAttention(att('tower'), TOWER_TAB).alerts).toEqual([REPLY])

    t.onAttention(att('shell', { busy: true }), { id: 'shell' })
    expect(t.onAttention(att('shell'), { id: 'shell' }).alerts).toEqual([])
    t.onAttention(att('w1', { busy: true }), W1)
    expect(t.onAttention(att('w1'), W1).alerts).toEqual([])
    t.onAttention(att('tower', { busy: true }), undefined)
    expect(t.onAttention(att('tower'), undefined).alerts).toEqual([])
  })

  test('a tab becomes a Tower by role-changed or by being a Worker notify target; exit forgets it', () => {
    const { t, advance } = tracker()
    t.onRoleChanged({ id: 'tower', role: 'tower' })
    t.onAttention(att('tower', { busy: true }), TOWER)
    expect(t.onAttention(att('tower'), TOWER).alerts).toEqual([REPLY])
    t.onExit('tower')
    advance(WORKER_ALERT_COALESCE_MS)
    t.onAttention(att('tower', { busy: true }), TOWER)
    expect(t.onAttention(att('tower'), TOWER).alerts).toEqual([])
    advance(WORKER_ALERT_COALESCE_MS)
    t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' }, [W1])
    advance(WORKER_ALERT_COALESCE_MS)
    t.onAttention(att('tower', { busy: true }), TOWER)
    expect(t.onAttention(att('tower'), TOWER).alerts).toEqual([REPLY])
  })

  test('the turn end that fires B.2 is not also a towerReply; the next one is', () => {
    const { t, advance } = tracker()
    t.onRoleChanged(YOLO)
    t.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' }, [W1])
    t.onAttention(att('tower', { busy: true }), TOWER_TAB)
    expect(kinds(t.onAttention(att('tower'), TOWER_TAB))).toEqual(['complete'])
    advance(WORKER_ALERT_COALESCE_MS)
    t.onAttention(att('tower', { busy: true }), TOWER_TAB)
    expect(t.onAttention(att('tower'), TOWER_TAB).alerts).toEqual([REPLY])
  })
})

describe('WorkerAlertController', () => {
  const TABS: WorkerAlertTerminal[] = [
    { id: 'tower', workspaceId: 'ws-a', title: 'Claude CLI · Tower', launchRole: 'tower' },
    { id: 'w1', workspaceId: 'ws-a', title: 'w1', towerTerminalId: 'tower', workorder: 'T0001' },
    { id: 'tower-b', workspaceId: 'ws-b', title: 'B · Tower' },
    { id: 'w9', workspaceId: 'ws-b', title: 'w9', towerTerminalId: 'tower-b', workorder: 'T0009' },
  ]
  const ON = normalizeWorkerAlertSettings({
    question: { sound: 'chime' },
    complete: { sound: 'ding', systemNotification: true },
    towerReply: { systemNotification: true },
  })

  /** A window holding `held` workspaces. */
  function windowOf(held: string[], settings = ON) {
    const runs: Array<{ alert: WorkerAlert; towerTitle: string | undefined }> = []
    const logs: string[] = []
    const run = vi.fn((alert: WorkerAlert, towerTitle: string | undefined) => { runs.push({ alert, towerTitle }) })
    const c = new WorkerAlertController({
      terminals: () => TABS,
      reportingWorkers: (terminals, targetId, source) => findReportingWorkers(terminals, targetId, source),
      owns: tm => !!tm && held.includes(tm.workspaceId),
      settings: () => settings,
      run,
      log: m => { logs.push(m) },
    })
    return { c, runs, logs, run }
  }

  test('only the window holding the tab runs the alert (main + detached never both)', () => {
    const main = windowOf(['ws-a'])
    const detached = windowOf(['ws-b'])
    for (const w of [main, detached]) {
      w.c.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' })
      w.c.onNotify({ targetId: 'tower-b', message: 'T0009 提問', source: 'T0009' })
    }
    expect(main.runs).toEqual([{ alert: { kind: 'complete', mode: 'ask', tabId: 'w1', towerId: 'tower', workorders: ['T0001'] }, towerTitle: 'Claude CLI · Tower' }])
    expect(detached.runs).toEqual([{ alert: { kind: 'question', tabId: 'w9', towerId: 'tower-b', workorders: ['T0009'] }, towerTitle: 'B · Tower' }])
  })

  test('yolo from role-changed: report arms (logged with ids only), the Tower turn end runs B.2', () => {
    const w = windowOf(['ws-a'])
    w.c.onRoleChanged({ id: 'tower', role: 'tower', mode: 'yolo' })
    w.c.onNotify({ targetId: 'tower', message: 'T0001 完成 secret-text', source: 'T0001' })
    expect(w.run).not.toHaveBeenCalled()
    expect(w.logs).toEqual(['[worker-alert] armed yolo tower=tower workorder=T0001'])
    w.c.onAttention(att('tower', { busy: true }))
    w.c.onAttention(att('tower'))
    expect(w.runs.map(r => r.alert)).toEqual([{ kind: 'complete', mode: 'yolo', tabId: 'tower', towerId: 'tower', workorders: ['T0001'] }])
    expect(w.logs.join('\n')).not.toContain('secret-text')
  })

  test('a launchRole tower tab or a tab with Workers counts as a Tower for ③', () => {
    const w = windowOf(['ws-a', 'ws-b'])
    w.c.onAttention(att('tower', { busy: true }))
    w.c.onAttention(att('tower'))
    w.c.onAttention(att('tower-b', { busy: true }))
    w.c.onAttention(att('tower-b'))
    expect(w.runs.map(r => [r.alert.kind, r.alert.tabId])).toEqual([['towerReply', 'tower']])
  })

  test('every kind off (default) → no run and no log, whatever happens', () => {
    const w = windowOf(['ws-a', 'ws-b'], normalizeWorkerAlertSettings(undefined))
    w.c.onRoleChanged({ id: 'tower', role: 'tower', mode: 'yolo' })
    w.c.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' })
    w.c.onNotify({ targetId: 'tower-b', message: 'T0009 提問', source: 'T0009' })
    w.c.onAttention(att('w1', { blockedReason: 'question' }))
    w.c.onAttention(att('tower', { busy: true }))
    w.c.onAttention(att('tower'))
    w.c.onExit('tower')
    expect(w.run).not.toHaveBeenCalled()
    expect(w.logs).toEqual([])
  })

  test('only the kinds that are on run', () => {
    const w = windowOf(['ws-a'], normalizeWorkerAlertSettings({ towerReply: { sound: 'ding' } }))
    w.c.onNotify({ targetId: 'tower', message: 'T0001 完成', source: 'T0001' })
    w.c.onAttention(att('w1', { blockedReason: 'question' }))
    w.c.onAttention(att('tower', { busy: true }))
    w.c.onAttention(att('tower'))
    expect(w.runs.map(r => r.alert.kind)).toEqual(['towerReply'])
  })
})
