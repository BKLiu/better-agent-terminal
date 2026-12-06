/**
 * T1057: Worker / Tower alerts — a sound and / or a system notification when
 *   ① `question`   a Worker needs someone: it asks its Tower (`?`: blockedReason `tower`, pending
 *                  questions, or the old CT `T#### 提問` notify) or waits in its own tab for the user's
 *                  answer (hook `question` / `elicitation`, codex `input`) — never a permission prompt;
 *   ② `complete`   a work order is done: ask Tower (B.1) — the Worker's report arrives; yolo Tower
 *                  (B.2) — the Tower's next turn that started after the report has ended (it handled /
 *                  verified the report);
 *   ③ `towerReply` a Tower tab ends a turn — not the turn end that fires B.2 (deduplicated).
 * Settings → Notifications → Worker alerts; each kind is off by default (no sound, no notification),
 * so nothing a user can see or hear changes until they turn one on.
 *
 * Yolo is decided HERE (renderer), from the Tower's declared mode in `terminal:role-changed`
 * (`--set-role tower --mode yolo`, the mode main records and resends, T0565 / T1025) — the same mode a
 * panel-dispatched Worker gets as `CT_MODE` (T1039). No declaration → B.1. 🔴 `terminal:notify` /
 * `terminal:notified` are not changed (T0716 guard in terminal-handlers.test.ts).
 * Order = the order this window received the events (T0694); 🔴 never compare main's / a remote
 * host's clock. The renderer's own monotonic clock only times the 2 s coalesce window
 * (`WORKER_ALERT_COALESCE_MS`, same kind = one alert) and the 30 min B.2 arm
 * (`WORKER_ALERT_ARM_TTL_MS`; a Tower without turn signals never ends a turn).
 * Only the window holding the tab alerts (`WorkerAlertController`, `owns` = ownsTerminalForCloseRequest),
 * so a detached window and its main window never both do.
 * 🔴 Alerts carry tab ids and work order ids only — never a report message or question text (D155).
 *
 * Pure: no DOM / electron import. App.tsx feeds it; src/lib/alert-sound.ts plays / notifies;
 * electron/worker-alert-sound.ts reads a custom sound file. Docs: docs/agent-guide/worker-alerts.md.
 */
import { isHookReason, workerNotifyKind, type TerminalAttentionEvent } from './terminal-attention'

export type WorkerAlertKind = 'question' | 'complete' | 'towerReply'
export const WORKER_ALERT_KINDS: readonly WorkerAlertKind[] = ['question', 'complete', 'towerReply']

export type WorkerAlertSound = 'off' | 'chime' | 'ding' | 'custom'
export const WORKER_ALERT_SOUNDS: readonly WorkerAlertSound[] = ['off', 'chime', 'ding', 'custom']

/** Custom sound files: the extensions the picker offers and main reads (electron/worker-alert-sound.ts). */
export const WORKER_ALERT_SOUND_EXTENSIONS: readonly string[] = ['wav', 'mp3', 'ogg', 'm4a']

export interface WorkerAlertConfig {
  sound: WorkerAlertSound
  /** Absolute path of the `custom` sound file (on the machine the user sits at). */
  customSoundPath?: string
  /** 0–100. */
  volume: number
  systemNotification: boolean
}

export interface WorkerAlertSettings {
  question: WorkerAlertConfig
  complete: WorkerAlertConfig
  towerReply: WorkerAlertConfig
  /** Alert while a BAT window has focus too (default: only while none has). */
  alsoWhenFocused: boolean
}

export const DEFAULT_WORKER_ALERT_VOLUME = 70
/** Same kind within this window → one alert (several Workers reporting at once). */
export const WORKER_ALERT_COALESCE_MS = 2000
/** B.2: a report arms its yolo Tower this long; after it the arm is dropped without an alert. */
export const WORKER_ALERT_ARM_TTL_MS = 30 * 60 * 1000

function normalizeConfig(raw: unknown): WorkerAlertConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const sound = WORKER_ALERT_SOUNDS.includes(r.sound as WorkerAlertSound) ? r.sound as WorkerAlertSound : 'off'
  const path = typeof r.customSoundPath === 'string' && r.customSoundPath.trim() !== '' ? r.customSoundPath : undefined
  const volume = typeof r.volume === 'number' && Number.isFinite(r.volume)
    ? Math.min(100, Math.max(0, Math.round(r.volume)))
    : DEFAULT_WORKER_ALERT_VOLUME
  return {
    sound,
    ...(path ? { customSoundPath: path } : {}),
    volume,
    systemNotification: r.systemNotification === true,
  }
}

/** The only reader of `settings.workerAlerts` (renderer and main). Absent / malformed → off. */
export function normalizeWorkerAlertSettings(raw: unknown): WorkerAlertSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    question: normalizeConfig(r.question),
    complete: normalizeConfig(r.complete),
    towerReply: normalizeConfig(r.towerReply),
    alsoWhenFocused: r.alsoWhenFocused === true,
  }
}

export function hasWorkerAlertSound(config: WorkerAlertConfig): boolean {
  if (config.sound === 'off') return false
  return config.sound !== 'custom' || !!config.customSoundPath
}

/** Whether the alert would do anything (`custom` without a file plays nothing). */
export function isWorkerAlertConfigActive(config: WorkerAlertConfig): boolean {
  return config.systemNotification || hasWorkerAlertSound(config)
}

export interface WorkerAlert {
  kind: WorkerAlertKind
  /** `complete` only: B.1 (`ask`) or B.2 (`yolo`). */
  mode?: 'ask' | 'yolo'
  /** The tab the alert is about: the Worker (question / B.1) or the Tower (B.2 / towerReply). */
  tabId: string
  towerId: string
  /** The work order(s) the alert is about, when known. */
  workorders: string[]
}

/** The tab fields the tracker reads. */
export interface WorkerAlertTab {
  id: string
  towerTerminalId?: string
  workorder?: string
  /** The caller knows this tab is a Tower (opened as one, or some tab's `towerTerminalId`). */
  tower?: boolean
}

/** The `terminal:notified` fields read (unchanged payload: `{ targetId, message, source, questionId? }`). */
export interface WorkerAlertNotifyInfo {
  targetId: string
  message?: unknown
  source?: unknown
  questionId?: unknown
}

/** The `terminal:role-changed` fields read (`TerminalRoleChangeInfo`). */
export interface WorkerAlertRoleInfo {
  id: string
  role?: unknown
  mode?: unknown
}

/** A Worker waits for its Tower or for the user's answer — not a permission prompt. */
export function isWorkerWaitingAttention(event: TerminalAttentionEvent | null | undefined): boolean {
  if (!event) return false
  if (event.blockedReason === 'tower' || event.pendingQuestions > 0) return true
  return isHookReason(event.blockedReason) && event.blockedReason !== 'permission'
}

interface Arm {
  armedAt: number
  turnStarted: boolean
  workorders: string[]
}

function monotonicNow(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now()
}

export interface WorkerAlertTrackerOptions {
  /** The renderer's own clock (default `performance.now`); only times coalescing and the arm. */
  now?: () => number
}

export class WorkerAlertTracker {
  private readonly now: () => number
  /** Tab id → its last attention this tracker saw. */
  private readonly attention = new Map<string, TerminalAttentionEvent>()
  /** B.2: Tower id → waiting for its next turn to start and end. */
  private readonly arms = new Map<string, Arm>()
  private readonly lastFired = new Map<WorkerAlertKind, number>()
  /** Tabs known as Towers from events (`terminal:role-changed`, Worker notify targets). */
  private readonly towers = new Set<string>()
  /** Tower id → its declared CT mode (`terminal:role-changed` `mode`). */
  private readonly towerModes = new Map<string, string>()

  constructor(opts: WorkerAlertTrackerOptions = {}) {
    this.now = opts.now ?? monotonicNow
  }

  /** `terminal:role-changed`: `id` declared itself a Tower, with its recorded mode (if any). */
  onRoleChanged(info: WorkerAlertRoleInfo): void {
    if (info.role !== 'tower' || typeof info.id !== 'string') return
    this.towers.add(info.id)
    if (typeof info.mode === 'string' && info.mode !== '') this.towerModes.set(info.id, info.mode)
    else this.towerModes.delete(info.id)
  }

  /** Whether Tower `id` declared yolo (B.2); anything else (none, ask, off, on) = B.1. */
  isYoloTower(id: string): boolean {
    return this.towerModes.get(id) === 'yolo'
  }

  /** A `terminal:attention-changed` for `event.id`; `tab` = that tab in this window (if any). */
  onAttention(event: TerminalAttentionEvent, tab: WorkerAlertTab | undefined): { alerts: WorkerAlert[]; expired: string[] } {
    const expired = this.pruneArms()
    const prev = this.attention.get(event.id) ?? null
    this.attention.set(event.id, event)
    const alerts: WorkerAlert[] = []

    if (tab?.towerTerminalId && !isWorkerWaitingAttention(prev) && isWorkerWaitingAttention(event)) {
      this.push(alerts, { kind: 'question', tabId: tab.id, towerId: tab.towerTerminalId, workorders: tab.workorder ? [tab.workorder] : [] })
    }

    const wasBusy = prev?.busy === true
    const busy = event.busy === true
    const turnEnded = wasBusy && !busy
    let verified = false
    const arm = this.arms.get(event.id)
    if (arm) {
      if (!wasBusy && busy) arm.turnStarted = true
      else if (turnEnded && arm.turnStarted) {
        this.arms.delete(event.id)
        verified = true
        this.push(alerts, { kind: 'complete', mode: 'yolo', tabId: event.id, towerId: event.id, workorders: arm.workorders })
      }
    }
    if (turnEnded && !verified && tab && (tab.tower === true || this.towers.has(event.id))) {
      this.push(alerts, { kind: 'towerReply', tabId: event.id, towerId: event.id, workorders: [] })
    }
    return { alerts, expired }
  }

  /** The tab's PTY ended: forget it; a Tower that ends while armed never fires. */
  onExit(id: string): void {
    this.attention.delete(id)
    this.arms.delete(id)
    this.towers.delete(id)
    this.towerModes.delete(id)
  }

  /**
   * A `terminal:notified`. `workers` = this window's Worker tabs it comes from (`findReportingWorkers`);
   * none → not a Worker notify of a tab this window knows, nothing happens.
   */
  onNotify(info: WorkerAlertNotifyInfo, workers: readonly WorkerAlertTab[]): { alerts: WorkerAlert[]; armed: boolean } {
    this.pruneArms()
    if (workers.length === 0) return { alerts: [], armed: false }
    this.towers.add(info.targetId)
    const kind = workerNotifyKind(info)
    const workorders = [...new Set(workers.map(w => w.workorder).filter((w): w is string => !!w))]
    const alerts: WorkerAlert[] = []
    // `ask` (structured question): the attention change that follows is the alert
    if (kind === 'ask') return { alerts, armed: false }
    if (kind === 'question') {
      this.push(alerts, { kind: 'question', tabId: workers[0].id, towerId: info.targetId, workorders })
      return { alerts, armed: false }
    }
    if (this.isYoloTower(info.targetId)) {
      const arm = this.arms.get(info.targetId)
      if (arm) arm.workorders = [...new Set([...arm.workorders, ...workorders])]
      else this.arms.set(info.targetId, { armedAt: this.now(), turnStarted: false, workorders })
      return { alerts, armed: true }
    }
    this.push(alerts, { kind: 'complete', mode: 'ask', tabId: workers[0].id, towerId: info.targetId, workorders })
    return { alerts, armed: false }
  }

  private push(alerts: WorkerAlert[], alert: WorkerAlert): void {
    const now = this.now()
    const last = this.lastFired.get(alert.kind)
    if (last !== undefined && now - last < WORKER_ALERT_COALESCE_MS) return
    this.lastFired.set(alert.kind, now)
    alerts.push(alert)
  }

  private pruneArms(): string[] {
    const now = this.now()
    const expired: string[] = []
    for (const [id, arm] of this.arms) {
      if (now - arm.armedAt >= WORKER_ALERT_ARM_TTL_MS) {
        this.arms.delete(id)
        expired.push(id)
      }
    }
    return expired
  }
}

/** The tab fields the controller reads from the workspace store. */
export interface WorkerAlertTerminal {
  id: string
  workspaceId: string
  title?: string
  towerTerminalId?: string
  workorder?: string
  launchRole?: string
}

export interface WorkerAlertControllerDeps {
  /** This window's tabs now (`workspaceStore.getState().terminals`). */
  terminals(): readonly WorkerAlertTerminal[]
  /**
   * The Worker tab ids a notify from `source` to Tower `targetId` comes from
   * (`findReportingWorkers`, src/stores/workspace-store.ts — the same tabs T0538 marks).
   */
  reportingWorkers(terminals: readonly WorkerAlertTerminal[], targetId: string, source: string | undefined): string[]
  /** Whether this window holds the tab (`ownsTerminalForCloseRequest`). */
  owns(terminal: WorkerAlertTerminal | undefined): boolean
  /** The effective settings now (`settingsStore.getWorkerAlerts()`). */
  settings(): WorkerAlertSettings
  /** Play / notify one alert (src/lib/alert-sound.ts `runWorkerAlert`); `towerTitle` = the Tower tab's title. */
  run(alert: WorkerAlert, towerTitle: string | undefined): void
  log(message: string): void
  tracker?: WorkerAlertTracker
}

/**
 * One per window (App.tsx): feeds the tracker with every event (so turning a kind on later sees the
 * state), and acts only for a kind that is on and a tab this window holds. A kind that is off → no
 * `run`, no log line (zero effect).
 */
export class WorkerAlertController {
  readonly tracker: WorkerAlertTracker

  constructor(private readonly deps: WorkerAlertControllerDeps) {
    this.tracker = deps.tracker ?? new WorkerAlertTracker()
  }

  onNotify(info: WorkerAlertNotifyInfo): void {
    const terminals = this.deps.terminals()
    const ids = this.deps.reportingWorkers(terminals, info.targetId, typeof info.source === 'string' ? info.source : undefined)
    const workers = terminals.filter(tm => ids.includes(tm.id))
    const { alerts, armed } = this.tracker.onNotify(info, workers)
    if (armed && this.active('complete')) {
      this.deps.log(`[worker-alert] armed yolo tower=${info.targetId} workorder=${typeof info.source === 'string' ? info.source : '-'}`)
    }
    this.dispatch(alerts, terminals)
  }

  onAttention(event: TerminalAttentionEvent): void {
    const terminals = this.deps.terminals()
    const found = terminals.find(tm => tm.id === event.id)
    // a Tower: opened as one ("以塔台開啟 Claude"), or some tab's tower (role-changed / notify: the tracker)
    const tab = found && { ...found, tower: found.launchRole === 'tower' || terminals.some(tm => tm.towerTerminalId === found.id) }
    const { alerts, expired } = this.tracker.onAttention(event, tab)
    if (this.active('complete')) for (const id of expired) this.deps.log(`[worker-alert] yolo arm expired tower=${id} (no turn ended)`)
    this.dispatch(alerts, terminals)
  }

  onRoleChanged(info: WorkerAlertRoleInfo): void {
    this.tracker.onRoleChanged(info)
  }

  onExit(id: string): void {
    this.tracker.onExit(id)
  }

  private active(kind: WorkerAlertKind): boolean {
    return isWorkerAlertConfigActive(this.deps.settings()[kind])
  }

  private dispatch(alerts: readonly WorkerAlert[], terminals: readonly WorkerAlertTerminal[]): void {
    for (const alert of alerts) {
      if (!this.active(alert.kind)) continue
      if (!this.deps.owns(terminals.find(tm => tm.id === alert.tabId))) continue
      this.deps.run(alert, terminals.find(tm => tm.id === alert.towerId)?.title)
    }
  }
}
