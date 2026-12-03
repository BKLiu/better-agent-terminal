/**
 * PLAN-055 B1 / T0766 (D211): the agent tabs a Terminal Server recovery interrupted.
 *
 * The recovery (`PtyManager.handleServerDeath`, T0112 / T0704) rebuilds every PTY as a plain shell
 * under the same id — the claude / codex that ran in it is gone, and `blockedTracker.clearAll` drops
 * its `agentStarted` / claude session id. Just before that `clearAll`, PtyManager collects what it
 * still knows of each tab (`collectInterruptedAgentSources`) and hands it to
 * `PtyManagerDeps.onAgentsInterrupted`; Electron main builds the snapshot here
 * (`buildInterruptedAgentSnapshot`), keeps it in `interruptedAgents` and tells its windows
 * (`terminal-server:agents-interrupted`). The renderer lists the tabs (InterruptedAgentsDialog, a ⏸
 * mark on the thumbnail) and resumes a claude / codex tab on request:
 *   - a tab the user opened (`launchedBy: 'tab'`): the renderer's `startClaudeCliPty` with
 *     `--resume=<id>`, or (T0767) for a codex-cli tab ⏻'s path plus codex's `resume` picker
 *     (src/components/WorkspaceView.tsx)
 *   - a helper-dispatched Worker (`launchedBy: 'dispatch'`, the renderer has no `agentPreset`):
 *     `terminal:resume-interrupted-agent` → `resumeInterruptedDispatchAgent` (the dispatch's
 *     `createAgentPromptCommandBuilder` with `resume`, written into the rebuilt shell)
 *
 * Which tabs count (an approximation, T0765 ①): an `agentPreset` other than `none`, or a
 * `session-start` / OSC 7501 seen (`startedAt`), or a claude session id. A tab whose claude the user
 * had already left is listed too (BAT has no `SessionEnd` hook, D211 P-7). Plain shells are not.
 *
 * An entry leaves the list when the tab is resumed, dismissed (略過), closed / restarted (its PTY
 * ends, `onPtyExit`) or its claude reports a new `session-start`. Nothing resumes on its own (D211
 * P-1); the list lives until BAT quits (P-5: `claude-sessions.json` keeps a copy of the session ids
 * for the running process only, never restored on reopen); Towers are not notified (P-3).
 *
 * 🔴 No `electron` import. Session ids are logged by their first 8 characters only; no token here.
 * PLAN-055 B2 / T0767 (D211 P-4 a): a codex tab resumes with `codex resume` — codex's own picker,
 * filtered by the cwd (src/lib/codex-resume-args.ts); BAT has no codex session id, never `--last`.
 * PLAN-071 P2 / T0988: an Antigravity CLI tab (`antigravity-cli`) resumes with `agy --conversation=<id>`
 * (the BAT agy plugin's conversation id, `agySessionId`) or, unknown, `agy -c` (src/lib/agy-resume-args.ts),
 * through main's `terminal:resume-interrupted-agent` (the dispatch builder, written into the rebuilt shell).
 */
import { claudeResumeArgs, type ClaudeResumeMode } from '../src/lib/claude-resume-args'
import { codexResumeArgs } from '../src/lib/codex-resume-args'
import { agyResumeArgs, type AgyResumeMode } from '../src/lib/agy-resume-args'
import { CLAUDE_SESSION_ID_PATTERN, sessionIdForLog, type BlockedDetection } from './terminal-blocked-state'

/** What PtyManager knows of one rebuilt PTY right before the recovery clears its tracker state. */
export interface InterruptedAgentSource {
  terminalId: string
  cwd: string
  /** The shell the rebuilt PTY runs (`PtyInstance.shell`; undefined = the default shell). */
  shell?: string
  workspaceId?: string
  agentPreset?: string
  workorder?: string
  /** `customEnv.BAT_TOWER_TERMINAL_ID`. */
  towerTerminalId?: string
  role?: 'tower'
  /** `getStartedAt`: the claude `session-start` / codex OSC 7501 (ms), or null. */
  startedAt: number | null
  /** The claude session id its last `session-start` sent, or null. */
  sessionId: string | null
  /** PLAN-071 P2 / T0988: an agy tab's conversation id (the BAT agy plugin's `session-start`), or null. */
  agySessionId?: string | null
  blockedDetection: BlockedDetection
}

export type InterruptedAgentLaunch = 'tab' | 'dispatch'

/** One interrupted agent tab (the payload of `terminal-server:agents-interrupted`). */
export interface InterruptedAgent {
  terminalId: string
  workspaceId?: string
  /** The terminal-driven agent id (`claude-cli`, `claude-cli-worktree`, `codex-cli`, …) or `unknown`. */
  agent: string
  claudeSessionId: string | null
  /** PLAN-071 P2 / T0988: an agy tab's conversation id (`--conversation=<id>` on resume); absent = unknown. */
  agySessionId?: string
  /** The `--name=` it was launched with (claudeSessionNameRecords), or null. */
  claudeSessionName: string | null
  workorder?: string
  towerTerminalId?: string
  role?: 'tower'
  launchedBy: InterruptedAgentLaunch
  cwd: string
  shell?: string
  /** When the recovery interrupted it (ms epoch). */
  at: number
  /**
   * PLAN-063 / T0821: `upgrade` = ended by an upgrade (the first start after it found the PTY in the
   * orphan cleanup, electron/upgrade-interruption.ts); absent = a Terminal Server recovery (T0766).
   * PLAN-072 #1 / T1046: `shutdown` = ended when Windows ended the session (shutdown / restart / log off; the
   * next start's orphan cleanup with a `session-end` record or a later boot, electron/session-end-record.ts).
   */
  cause?: 'upgrade' | 'shutdown'
}

/** `agentPreset` names an agent (anything but a plain shell). */
export function isAgentPreset(preset: string | undefined): boolean {
  return !!preset && preset !== 'none'
}

/** A claude-cli tab (B1 resumes it with `--resume`). */
export function isClaudeCliAgent(agent: string): boolean {
  return agent === 'claude-cli' || agent === 'claude-cli-worktree'
}

/** A codex-cli tab (T0767 resumes it with codex's `resume` picker). */
export function isCodexCliAgent(agent: string): boolean {
  return agent === 'codex-cli'
}

/** PLAN-071 P2 / T0988: an Antigravity CLI tab (resumed with `--conversation=<id>` / `-c`, `agyResumeArgs`). */
export function isAgyCliAgent(agent: string): boolean {
  return agent === 'antigravity-cli'
}

/** The agents BAT can resume: claude-cli (B1), codex-cli (B2), antigravity-cli (T0988). `unknown` / others: listed only. */
export function isResumableInterruptedAgent(agent: string): boolean {
  return isClaudeCliAgent(agent) || isCodexCliAgent(agent) || isAgyCliAgent(agent)
}

function agentOf(source: InterruptedAgentSource): string {
  if (isAgentPreset(source.agentPreset)) return source.agentPreset!
  if (source.agySessionId) return 'antigravity-cli' // T0988: the BAT agy plugin reported
  if (source.sessionId) return 'claude-cli'
  if (source.blockedDetection === 'osc') return 'codex-cli'
  return 'unknown'
}

/** Whether a rebuilt PTY was (probably) running an agent (see the file header). */
export function wasRunningAgent(source: InterruptedAgentSource): boolean {
  return isAgentPreset(source.agentPreset) || source.startedAt !== null || source.sessionId !== null || !!source.agySessionId
}

export interface InterruptedAgentSnapshotOptions {
  /** The `--name=` recorded for the terminal (claudeSessionNameRecords), or null. */
  nameOf(terminalId: string): string | null
  now: number
  /** T0821: `upgrade` marks every entry (`InterruptedAgent.cause`); T1046: `shutdown` likewise; absent = a recovery. */
  cause?: 'upgrade' | 'shutdown'
}

/** The interrupted agent tabs among the rebuilt PTYs; plain shells are left out. */
export function buildInterruptedAgentSnapshot(sources: readonly InterruptedAgentSource[], opts: InterruptedAgentSnapshotOptions): InterruptedAgent[] {
  const out: InterruptedAgent[] = []
  for (const source of sources) {
    if (!wasRunningAgent(source)) continue
    const agent = agentOf(source)
    const valid = (id: string | null | undefined): string | null => id && CLAUDE_SESSION_ID_PATTERN.test(id) ? id : null
    // T0988: an agy tab's id is never a claude session id (after an upgrade, the saved session of an agy
    // tab is its conversation id: claude-sessions.json `kind: 'antigravity'`, read back without the kind)
    const agyId = isAgyCliAgent(agent) ? valid(source.agySessionId) ?? valid(source.sessionId) : null
    const sessionId = isAgyCliAgent(agent) ? null : valid(source.sessionId)
    out.push({
      terminalId: source.terminalId,
      ...(source.workspaceId ? { workspaceId: source.workspaceId } : {}),
      agent,
      claudeSessionId: sessionId,
      ...(agyId ? { agySessionId: agyId } : {}),
      claudeSessionName: opts.nameOf(source.terminalId),
      ...(source.workorder ? { workorder: source.workorder } : {}),
      ...(source.towerTerminalId ? { towerTerminalId: source.towerTerminalId } : {}),
      ...(source.role ? { role: source.role } : {}),
      launchedBy: source.workorder || source.towerTerminalId ? 'dispatch' : 'tab',
      cwd: source.cwd,
      ...(source.shell ? { shell: source.shell } : {}),
      at: opts.now,
      ...(opts.cause ? { cause: opts.cause } : {}),
    })
  }
  return out
}

/** Why an entry left the list (logged). */
export type InterruptedAgentRemoval = 'resumed' | 'dismissed' | 'pty-ended' | 'session-start'

export interface InterruptedAgentsLogger {
  log(message: string): void
}

/** One line per entry: id, agent, launch, session prefix — never a full session id. */
export function describeInterruptedAgent(agent: InterruptedAgent): string {
  const session = agent.claudeSessionId ?? agent.agySessionId ?? null // T0988
  return `terminal=${agent.terminalId} agent=${agent.agent} launchedBy=${agent.launchedBy}${agent.workorder ? ` workorder=${agent.workorder}` : ''} session=${session ? sessionIdForLog(session) : 'unknown'}`
}

/**
 * The interrupted tabs of this process (Electron main; memory only, plus the session id copy in
 * `claude-sessions.json`, see ClaudeSessionPersistence). Listeners run after every change.
 */
export class InterruptedAgentsStore {
  private readonly entries = new Map<string, InterruptedAgent>()
  private readonly listeners = new Set<(reason: 'recovery' | 'update') => void>()

  constructor(private readonly logger?: InterruptedAgentsLogger) {}

  /**
   * A recovery's snapshot. An id already listed (a second recovery before the user acted) keeps the
   * session id it had when the new snapshot has none — the tracker was cleared by the first one.
   * T0821: `source: 'upgrade'` (the first start after an upgrade) logs so and emits `update`: the
   * renderer opens the dialog from the upgrade notice, not on its own. T1046: `source: 'shutdown'` (the first
   * start after Windows ended the session) likewise.
   */
  record(snapshot: readonly InterruptedAgent[], source: 'recovery' | 'upgrade' | 'shutdown' = 'recovery'): void {
    for (const agent of snapshot) {
      const previous = this.entries.get(agent.terminalId)
      let merged: InterruptedAgent = previous && !agent.claudeSessionId && previous.claudeSessionId
        ? { ...agent, claudeSessionId: previous.claudeSessionId, claudeSessionName: agent.claudeSessionName ?? previous.claudeSessionName }
        : agent
      // T0988: likewise an agy tab's conversation id
      if (previous?.agySessionId && !merged.agySessionId) merged = { ...merged, agySessionId: previous.agySessionId }
      this.entries.delete(agent.terminalId)
      this.entries.set(agent.terminalId, merged)
      this.logger?.log(`[interrupted-agents] interrupted: ${describeInterruptedAgent(merged)}`)
    }
    this.logger?.log(`[interrupted-agents] ${source === 'upgrade' || source === 'shutdown' ? source : 'recovery'} interrupted ${snapshot.length} agent tab(s); listed ${this.entries.size}`)
    this.emit(source === 'upgrade' || source === 'shutdown' ? 'update' : 'recovery')
  }

  list(): InterruptedAgent[] {
    return [...this.entries.values()].map(agent => ({ ...agent }))
  }

  get(terminalId: string): InterruptedAgent | null {
    const agent = this.entries.get(terminalId)
    return agent ? { ...agent } : null
  }

  has(terminalId: string): boolean {
    return this.entries.has(terminalId)
  }

  /**
   * True when it was listed. T0821: an upgrade entry ignores `session-start` — its restored
   * claude-cli tab launches a new claude on its own (WorkspaceView), whose `session-start` is not a
   * resume; the resume paths end the PTY first (`pty-ended`) or remove it (`resumed` / `dismissed`).
   * T1046: a `shutdown` entry likewise (its tab was restored the same way).
   */
  remove(terminalId: string, cause: InterruptedAgentRemoval): boolean {
    const entryCause = this.entries.get(terminalId)?.cause
    if (cause === 'session-start' && (entryCause === 'upgrade' || entryCause === 'shutdown')) return false
    if (!this.entries.delete(terminalId)) return false
    this.logger?.log(`[interrupted-agents] removed: terminal=${terminalId} (${cause})`)
    this.emit('update')
    return true
  }

  /** The listed claude session ids (for `claude-sessions.json`). */
  interruptedSessions(): Array<{ terminalId: string; sessionId: string; at: number }> {
    const out: Array<{ terminalId: string; sessionId: string; at: number }> = []
    for (const agent of this.entries.values()) {
      if (agent.claudeSessionId) out.push({ terminalId: agent.terminalId, sessionId: agent.claudeSessionId, at: agent.at })
    }
    return out
  }

  onChange(listener: (reason: 'recovery' | 'update') => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private emit(reason: 'recovery' | 'update'): void {
    for (const listener of this.listeners) {
      try { listener(reason) } catch { /* a listener must not break the store */ }
    }
  }
}

// ── `terminal:resume-interrupted-agent` (main.ts `ipcMain.handle`: renderer only, never a helper /
// RemoteServer channel — interrupted-agents.test.ts guards it) ──

export type ResumeInterruptedAgentResult =
  | { ok: true; mode: ClaudeResumeMode | AgyResumeMode; reason?: 'user-args' }
  | { ok: false; code: 'NOT_FOUND' | 'NOT_RUNNING' | 'NOT_RESUMABLE' | 'BUILD_FAILED'; message?: string }

/** What `resumeInterruptedDispatchAgent` builds the command with (the dispatch builder's subset). */
export interface ResumeCommandRequest {
  agent: string
  workspaceId?: string
  workorder?: string
  terminalId: string
  shell?: string
  resume: { sessionId: string | null; sessionName?: string }
}

export interface ResumeCommandBuilt {
  command: string
  resume?: { mode: ClaudeResumeMode | AgyResumeMode; reason?: 'user-args' }
}

export interface ResumeDispatchDeps {
  store: InterruptedAgentsStore
  isRunning(terminalId: string): boolean
  /** `createAgentPromptCommandBuilder` with `resume` (main.ts wires the dispatch's own builder). */
  buildCommand(request: ResumeCommandRequest): Promise<ResumeCommandBuilt | null>
  /** `PtyManager.writeDispatchCommand` (or `write`), with the trailing `\r`. */
  writeCommand(terminalId: string, command: string): void
  logger: InterruptedAgentsLogger
}

/**
 * Resumes an interrupted claude / codex tab in its rebuilt shell: the dispatch's command builder with
 * `--resume=<id>` (or `--resume`) for claude, codex's `resume` picker for codex (T0767), and no
 * prompt (D211 P-2), written into the shell (idle, new, already in the tab's cwd: no kill needed).
 * The entry leaves the list. The renderer sends here the tabs it cannot launch itself — a
 * helper-dispatched Worker (no renderer `agentPreset`), a claude / codex typed into a shell; a
 * claude-cli / codex-cli tab the user opened goes through its own workspace's launch path instead.
 */
export async function resumeInterruptedDispatchAgent(deps: ResumeDispatchDeps, terminalId: unknown): Promise<ResumeInterruptedAgentResult> {
  if (typeof terminalId !== 'string' || !terminalId) return { ok: false, code: 'NOT_FOUND', message: 'terminalId required' }
  const agent = deps.store.get(terminalId)
  if (!agent) return { ok: false, code: 'NOT_FOUND' }
  if (!isResumableInterruptedAgent(agent.agent)) return { ok: false, code: 'NOT_RESUMABLE', message: `agent ${agent.agent}` }
  if (!deps.isRunning(terminalId)) return { ok: false, code: 'NOT_RUNNING' }
  const built = await deps.buildCommand({
    agent: agent.agent,
    ...(agent.workspaceId ? { workspaceId: agent.workspaceId } : {}),
    ...(agent.workorder ? { workorder: agent.workorder } : {}),
    terminalId,
    ...(agent.shell ? { shell: agent.shell } : {}),
    // T0988: an agy tab resumes its own conversation id (never a claude one)
    resume: isAgyCliAgent(agent.agent)
      ? { sessionId: agent.agySessionId ?? null }
      : { sessionId: agent.claudeSessionId, ...(agent.claudeSessionName ? { sessionName: agent.claudeSessionName } : {}) },
  })
  if (!built) {
    deps.logger.log(`[interrupted-agents] resume failed: terminal=${terminalId} (no command)`)
    return { ok: false, code: 'BUILD_FAILED' }
  }
  const decision = built.resume ?? (isCodexCliAgent(agent.agent) ? codexResumeArgs('')
    : isAgyCliAgent(agent.agent) ? agyResumeArgs(agent.agySessionId, '')
    : claudeResumeArgs(agent.claudeSessionId, ''))
  deps.writeCommand(terminalId, built.command + '\r')
  deps.store.remove(terminalId, 'resumed')
  deps.logger.log(`[interrupted-agents] resumed dispatch: ${describeInterruptedAgent(agent)} mode=${decision.mode}${decision.reason ? ` reason=${decision.reason}` : ''}`)
  return { ok: true, mode: decision.mode, ...(decision.reason ? { reason: decision.reason } : {}) }
}
