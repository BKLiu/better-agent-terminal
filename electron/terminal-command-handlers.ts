import { resolvePersistedShellPathWithDiagnostics, type PersistedShellSettings } from './shell-path-resolver'
import { detectShellFamily, isWindowsPowerShell, quoteArgForShell, type ShellFamily } from '../src/utils/shell-quote'
import {
  resolveEffectiveAgentArgs,
  resolveEffectiveDefaultAgent,
  type AgentLaunchSource,
  type WorkspaceAgentLaunchFields,
} from '../src/lib/agent-launch-settings'
import { isRetiredAgentPreset, migrateAgentPresetId } from '../src/lib/retired-agent-presets'
import { agentRegistry } from './agent-runtime/agent-registry'
import { needsClaudeNameSupport, withBatMcpArgs, type BatMcpLaunchRequest, type BatMcpLaunchResult } from './bat-mcp-launch'
import type { ClaudeNameSupport } from './claude-version-check'
import { claudeSessionName } from '../src/lib/claude-session-name'
import { claudeResumeArgs, type ClaudeResumeArgsDecision } from '../src/lib/claude-resume-args'
import { codexResumeArgs, type CodexResumeArgsDecision } from '../src/lib/codex-resume-args'
import { codexModelLaunchArg, codexModelLogLine } from '../src/lib/codex-model-args'
import { agyResumeArgs, type AgyResumeArgsDecision } from '../src/lib/agy-resume-args'
import { buildAgyPromptCommand, type AgyPromptCommand, type AgyTrustDecision } from '../src/lib/agy-dispatch-command'
import { buildCodexPromptCommand, type CodexPromptCommand, type CodexTrustDecision } from '../src/lib/codex-dispatch-trust'
import { createdExternallyPreviewPreset } from '../src/lib/terminal-screen-preview'
import {
  passThroughDispatchWorkspace,
  type DispatchCwdCheck,
  type DispatchWorkspaceRequest,
  type DispatchWorkspaceResolution,
} from './dispatch-workspace'
import { normalizeWorkorderId } from './close-worker'
import { applyPanelWorkerCtMode, applyPanelWorkerRole, decidePanelWorkerRole, describePanelWorkerRole, panelWorkerCtMode } from './panel-worker-role'
import type { CtMode } from './ct-mode'
import type { HandlerHelperIdentity } from './remote/handler-registry'
import type { CodexSkillNameDecision } from './ct-install-detect'
import type { ControlTowerPromptRequest, ControlTowerPromptResult } from '../src/types/ct-dispatch-prompt'
import type { PanelDispatchRequest, PanelDispatchResult } from '../src/types/panel-dispatch'
import {
  CT_WORKTREE_ENV_KEYS,
  CtWorktreeService,
  WORKTREE_FAILED,
  ctWorktreeEnv,
  normalizeIsolationMode,
  type CtWorktreeRecord,
} from './ct-worktree'

// 🔴 No `electron` import here: PLAN-036 T0431 registers these handlers on
// headless bat-server too (electron/handlers/terminal.ts).

interface HandlerContext {
  windowId: string | null
  connectionId?: string | null
  /** BUG-152 / T0599: present when a helper (capability connection) invoked the handler. */
  helper?: HandlerHelperIdentity
}

type Handler = (ctx: HandlerContext, ...args: unknown[]) => Promise<unknown> | unknown

interface TerminalWindow {
  webContents: {
    send(channel: string, payload: unknown): void
  }
}

interface TerminalPtyManager {
  isAlive(id: string): boolean
  create(options: {
    id: string
    cwd: string
    type: 'terminal'
    shell?: string
    customEnv?: Record<string, string>
    workspaceId?: string
    /** T0535 (PLAN-041): the work order of a dispatched Worker (`--close-worker` looks it up). */
    workorder?: string
    /** T0583: the worktree of a `--isolation worktree` Worker (`--close-worker --worktree`). */
    worktree?: CtWorktreeRecord
    /**
     * BUG-155 / T0639: the agent create-agent-command launched (`terminal:whoami` `agent`,
     * `claudeCliUpdateGuardEnv`). Never from a create-with-command payload (raw command mode).
     */
    agentPreset?: string
    /** BUG-245 / T1007: a restricted panel Worker (`terminal:panel-dispatch` only). */
    helperRole?: 'restricted'
  }): boolean
  /**
   * BUG-263 / T1068: PTY `id` was just created for a helper / panel dispatch — Electron keeps its launch
   * (preset + CT dispatch flags) for after BAT reopens (electron/worker-launch-persistence.ts).
   */
  markDispatchedWorker?(id: string): boolean
  /** BUG-245 / T1007: the workspace's running declared towers (`terminal:panel-dispatch` binds to the only one). */
  listDeclaredTowers?(workspaceId: string): string[]
  /** BUG-258 / T1039: the mode a declared Tower gave with `--set-role --mode` (the bound panel Worker's `CT_MODE`). */
  getTowerMode?(id: string): CtMode | undefined
  write(id: string, data: string): void
  /** BUG-151 / T0598: input for `id` waits until `writeDispatchCommand` wrote the command. */
  holdInputForDispatch?(id: string): void
  writeDispatchCommand?(id: string, command: string): void
  /** BUG-149 / T0593: the shell `create` starts without `shell` (`PtyManager.getDefaultShell`). */
  getDefaultShell?(): string
  /** BUG-146 / T0580: Electron holds creates while the Recovery prompt is unanswered (headless never does). */
  isCreateHeld?(): boolean
  whenCreatesReleased?(id?: string, opts?: { timeoutMs?: number; channel?: string }): Promise<boolean>
}

interface TerminalCommandOptions {
  id: string
  cwd: string
  command: string
  shell?: string
  customEnv?: Record<string, string>
  workspaceId?: string
  /** T0523: answer `TerminalCreatedReport` instead of `true` (bat-terminal.mjs sends it). */
  reportLanding?: boolean
  /** T0535: set by create-agent-command (skill mode) — recorded on the PTY for `--close-worker`. */
  workorder?: string
  /**
   * T0553: set by create-agent-command — the agent it launched and that agent's registry name,
   * sent with `terminal:created-externally` for the tab title only. Not recorded on the PTY from
   * here (a create-with-command caller may send it); BUG-155 / T0639 passes the preset separately.
   */
  agent?: string
  agentName?: string
}

interface TerminalAgentCommandOptions {
  id: string
  cwd: string
  agent?: string
  prompt?: string
  skill?: string
  workorder?: string
  shell?: string
  customEnv?: Record<string, string>
  workspaceId?: string
  reportLanding?: boolean
  /** PLAN-047 W1 / T0583: `'worktree'` (`--isolation worktree`, skill mode only). */
  isolation?: string
}

/**
 * T0523: what a created terminal answers when the caller asked for `reportLanding` (instead
 * of `true`). bat-terminal.mjs prints it; older helpers treat any non-`false`,
 * non-`{ ok: false }` result as success, so they keep working against this.
 */
export interface TerminalCreatedReport {
  ok: true
  terminalId: string
  workspace: {
    /** Absent: the active workspace of the window (the renderer decides). */
    id?: string
    name?: string
    source: DispatchWorkspaceResolution['source']
    requestedId?: string
    mismatch: boolean
    /** BUG-132: present when the cwd is not under the landing workspace's folderPath. */
    cwdCheck?: DispatchCwdReport
  }
  /** create-agent-command only. */
  agent?: {
    requested: string
    id: string
    source: BuiltAgentCommand['agentSource']
  }
  /** T0583: `--isolation worktree` — the Worker's worktree (bat-terminal.mjs prints it). */
  worktree?: {
    path: string
    branch: string
    base: string
    mainCheckout: string
    reused: boolean
  }
}

/**
 * T0583: `--isolation worktree` failed — not a git repository, the location is taken, git failed…
 * Nothing was created (helper exit 7). `error` is one English line, without the capability token.
 */
export interface WorktreeFailedResult {
  ok: false
  code: typeof WORKTREE_FAILED
  error: string
}

/** BUG-132: what the helper prints when the cwd is not under the landing workspace's folderPath. */
export interface DispatchCwdReport {
  status: 'outside' | 'other-workspace'
  cwd: string
  /** The landing workspace's folderPath. */
  folderPath: string
  cwdWorkspace?: { id: string; name?: string }
}

/**
 * BUG-132: yolo dispatch refused — the cwd belongs to another workspace than the one the
 * terminal would land in (the Tower shell's `BAT_*` can come from another tab).
 */
export const DISPATCH_CWD_OTHER_WORKSPACE = 'DISPATCH_CWD_OTHER_WORKSPACE' as const
/** T0527: `--agent <id>` is not an agent registry id (nor a shorthand of one). */
export const AGENT_UNKNOWN = 'AGENT_UNKNOWN' as const
/**
 * BUG-146 / T0580: the Recovery prompt was not answered within `HELPER_CREATE_HOLD_WAIT_MS` —
 * not created (nor later); dispatch again once the prompt is answered.
 */
export const RECOVERY_PENDING = 'RECOVERY_PENDING' as const
/**
 * T0580: how long a helper dispatch waits for the Recovery answer. Below bat-terminal.mjs's
 * 3 s invoke timeout, so the helper gets an answer: a dispatch still waiting past its timeout
 * would create the Worker after the helper reported failure (and the Tower may dispatch again).
 */
export const HELPER_CREATE_HOLD_WAIT_MS = 2_000

export interface DispatchRefusal {
  ok: false
  code: typeof DISPATCH_CWD_OTHER_WORKSPACE | typeof AGENT_UNKNOWN | typeof RECOVERY_PENDING
  /** English, human-readable; bat-terminal.mjs prints it. */
  error: string
  cwd?: string
  landingWorkspace?: { id: string; name?: string }
  cwdWorkspace?: { id: string; name?: string }
  agentId?: string
  knownAgents?: string[]
}

/** T0433: `terminal:create-agent-command` refused — the agent cannot run on this host. */
export const AGENT_UNAVAILABLE = 'AGENT_UNAVAILABLE' as const
/** T0433: refused for now — the host is still checking whether the agent can run; retry shortly. */
export const AGENT_CHECK_PENDING = 'AGENT_CHECK_PENDING' as const

/**
 * T0433: what `terminal:create-agent-command` answers instead of creating a terminal that
 * would only print `command not found` (headless: an agent the server bundle does not ship
 * and the remote tools detection does not find). `error` is the English, human-readable text
 * bat-terminal.mjs prints.
 */
export interface AgentUnavailableResult {
  ok: false
  code: typeof AGENT_UNAVAILABLE | typeof AGENT_CHECK_PENDING
  agentId: string
  /** Tool id of the remote tools detection (`codex`), when the decision came from it. */
  tool?: string
  /** Its detection status (`missing` / `not-on-path` / `interop-only`). */
  status?: string
  error: string
}

export interface BuiltAgentCommand {
  command: string
  agentId: string
  prompt: string
  prefixNormalized: boolean
  /**
   * T0523: where the agent came from — `explicit` (`--agent <id>`), `workspace` (the
   * workspace's defaultAgent), `settings` (settings.defaultAgent) or `builtin` (claude-code).
   */
  agentSource?: 'explicit' | 'workspace' | 'settings' | 'builtin'
  /**
   * T0529: where the appended custom args came from — `workspace` (the landing workspace's
   * agentCustomArgs override), `settings` (settings.agentCustomArgs) or `builtin` (none).
   */
  argsSource?: AgentLaunchSource
  /** T0710: the Codex CT skill name and why (`$ct-exec` / `$ct:ct-exec`); codex CT prompts only. */
  codexSkillName?: CodexSkillNameDecision
  /** PLAN-055 B1 / T0766: the `--resume` decision of a resume build (`AgentPromptCommandOptions.resume`); T0767: codex's `resume`. */
  resume?: ClaudeResumeArgsDecision | CodexResumeArgsDecision | AgyResumeArgsDecision
  /**
   * PLAN-071 P3 / T0992 (H-6): an agy prompt build — the trust decision of `command` (built for
   * `AgentPromptCommandOptions.cwd`) and the same command for another spawn cwd (a worktree
   * dispatch's prepared cwd, H-7). Absent for every other agent.
   */
  agyTrust?: AgyTrustDecision
  agyCommandForCwd?: (cwd: string | null | undefined) => AgyPromptCommand
  /**
   * BUG-257 / T1038: a codex prompt build (not a resume) — the trust decision of `command` (built for
   * `AgentPromptCommandOptions.cwd`) and the same command for another spawn cwd (a worktree dispatch's
   * prepared cwd). Absent for every other agent.
   */
  codexTrust?: CodexTrustDecision
  codexCommandForCwd?: (cwd: string | null | undefined) => CodexPromptCommand
}

/**
 * PLAN-047 W1 / T0583: an `--isolation worktree` dispatch. `commandForCwd` (T0992, H-7) / `codexCommandForCwd`
 * (BUG-257 / T1038): the agy / codex command built again for the prepared worktree cwd (both trust the exact cwd).
 */
interface DispatchIsolation {
  workorder: string
  commandForCwd?: (cwd: string | undefined) => AgyPromptCommand
  codexCommandForCwd?: (cwd: string | undefined) => CodexPromptCommand
}

/** T0710: resolves the Codex CT skill name on this host (`createCodexSkillNameResolver`, electron/ct-install-detect.ts). */
export type CodexSkillNameResolver = (skill: string, customEnv?: Record<string, string>) => Promise<CodexSkillNameDecision>

/** T0710: the panel's one-click dispatch asks the host for its CT prompt (src/utils/control-tower-launch.ts). */
export const CONTROL_TOWER_PROMPT_CHANNEL = 'terminal:control-tower-prompt'

/**
 * BUG-245 / T1007 (U-105: B, U-104: B): the panel's one-click dispatch ("▶ 執行" / "補結") — the host builds the
 * command with the helper dispatch's builder (`createAgentPromptCommandBuilder`: BAT hooks / MCP / `--name=`,
 * codex skill name, agy trust) and decides the Worker's helper role (`decidePanelWorkerRole`). Proxied (a remote
 * window's bat-server answers; an older one has no handler → the renderer uses `terminal:create-with-command` as
 * before). 🔴 Not a helper channel (not in `HELPER_CHANNEL_ROLES`), and the handler refuses `ctx.helper`.
 */
export const PANEL_DISPATCH_CHANNEL = 'terminal:panel-dispatch'

/** BUG-245 / T1007: the agents the panel dispatches (`resolveControlTowerAgentRuntime().argsPresetId`). */
export const PANEL_DISPATCH_AGENTS: readonly string[] = ['claude-cli', 'codex-cli', 'antigravity-cli']

export type { PanelDispatchRequest, PanelDispatchResult }

/** BUG-245 / T1007: the request, validated; or why not. */
export function parsePanelDispatchRequest(raw: unknown): { ok: true; request: PanelDispatchRequest } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'payload' }
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || !/^[a-zA-Z0-9._-]+$/.test(r.id)) return { ok: false, error: 'id' }
  if (typeof r.cwd !== 'string' || !r.cwd) return { ok: false, error: 'cwd' }
  if (r.skill !== 'ct-exec' && r.skill !== 'ct-done') return { ok: false, error: 'skill' }
  const workorder = typeof r.workorder === 'string' ? r.workorder.trim() : ''
  if (!WORKORDER_ID_PATTERN.test(workorder)) return { ok: false, error: 'workorder' }
  if (typeof r.agent !== 'string' || !PANEL_DISPATCH_AGENTS.includes(r.agent)) return { ok: false, error: 'agent' }
  if (r.agentArgs !== undefined && typeof r.agentArgs !== 'string') return { ok: false, error: 'agentArgs' }
  if (r.customEnv !== undefined && !isStringRecord(r.customEnv)) return { ok: false, error: 'customEnv' }
  if (r.workspaceId !== undefined && typeof r.workspaceId !== 'string') return { ok: false, error: 'workspaceId' }
  if (r.workspaceName !== undefined && typeof r.workspaceName !== 'string') return { ok: false, error: 'workspaceName' }
  return {
    ok: true,
    request: {
      id: r.id,
      cwd: r.cwd,
      skill: r.skill,
      workorder,
      agent: r.agent,
      agentArgs: typeof r.agentArgs === 'string' ? r.agentArgs : '',
      ...(r.customEnv ? { customEnv: r.customEnv as Record<string, string> } : {}),
      ...(typeof r.workspaceId === 'string' && r.workspaceId ? { workspaceId: r.workspaceId } : {}),
      ...(typeof r.workspaceName === 'string' && r.workspaceName.trim() ? { workspaceName: r.workspaceName.trim().slice(0, 200) } : {}),
    },
  }
}

export interface TerminalCommandHandlerDeps {
  registerHandler(channel: string, handler: Handler): void
  /**
   * create-agent-command → create-with-command hop. Absent (T0431, shared module):
   * the create-with-command handler registered here is called directly with the same ctx.
   */
  invokeHandler?(channel: string, args: unknown[], windowId?: string | null): Promise<unknown>
  getPtyManager(): TerminalPtyManager | null
  /**
   * T0431: event sink for `terminal:created-externally` (Electron: windows + broadcastHub;
   * headless: broadcastHub). Absent: sent to `getAllWindows()` only (pre-T0431 behaviour).
   */
  emit?(channel: string, payload: unknown): unknown
  getAllWindows?(): TerminalWindow[]
  /** T0431 (headless): why a client-supplied `shell` is unacceptable, or null when fine. */
  rejectShell?(shell: unknown): string | null
  readPersistedSettingsSync(): PersistedShellSettings | null
  buildAgentPromptCommand(opts: AgentPromptCommandOptions): Promise<BuiltAgentCommand | null>
  /**
   * T0433 (headless): why the resolved agent cannot run on this host, or null when it can
   * (or cannot be judged). Absent (Electron): every agent is launched as before.
   */
  checkAgentAvailable?(agentId: string): Promise<AgentUnavailableResult | null>
  /**
   * T0523 / BUG-129: the workspace a helper-dispatched terminal (no invoking window) lands
   * in — Electron: the `--notify-id` Tower terminal's workspace from the window registry.
   * Absent (headless: the client's workspaces are not on the server): `--workspace` as given;
   * the client renderer then prefers the Tower terminal's workspace (`towerTerminalId` in
   * `terminal:created-externally`).
   */
  resolveDispatchWorkspace?(request: DispatchWorkspaceRequest): Promise<DispatchWorkspaceResolution>
  /** T0527: agent registry lookup for `--agent`. Default: `agentRegistry`. */
  isKnownAgent?(agentId: string): boolean
  /** T0527: ids listed when `--agent` is unknown. Default: `agentRegistry` definitions. */
  listAgentIds?(): string[]
  pickWhitelistedEnv(env?: Record<string, string>): Record<string, string | undefined>
  mirrorToBatScripts(event: string, payload: Record<string, unknown>): void
  logger: {
    log(...args: unknown[]): void
    warn(...args: unknown[]): void
  }
  platform?: NodeJS.Platform
  env?: NodeJS.ProcessEnv
  existsSync?: (path: string) => boolean
  setTimeout?: (callback: () => void, ms: number) => unknown
  /** T0583: prepares the worktree of a `--isolation worktree` dispatch. Default: `CtWorktreeService` with plain `git`. */
  ctWorktree?: Pick<CtWorktreeService, 'prepare'>
  /** T0710: the Codex CT skill name of `terminal:control-tower-prompt`. Absent ⇒ `$<skill>` (fallback-unsupported). */
  codexSkillName?: CodexSkillNameResolver
}

function shellBasename(shellPath: string | undefined): string {
  if (!shellPath) return 'pty-default'
  const normalized = shellPath.replace(/\\/g, '/')
  return normalized.split('/').pop() || shellPath
}

function resolveTerminalShell(
  explicitShell: string | undefined,
  settings: PersistedShellSettings | null,
  deps: TerminalCommandHandlerDeps
) {
  if (explicitShell) {
    return {
      shell: explicitShell,
      basename: shellBasename(explicitShell),
      persistedShell: settings?.shell || 'unset',
      source: 'explicit',
      fallback: false,
      fallbackReason: undefined,
    }
  }

  const resolved = resolvePersistedShellPathWithDiagnostics(settings, {
    platform: deps.platform ?? process.platform,
    env: deps.env ?? process.env,
    existsSync: deps.existsSync,
  })

  return {
    shell: resolved.shellPath,
    basename: shellBasename(resolved.shellPath),
    persistedShell: resolved.persistedShell,
    source: resolved.shellPath ? 'persisted' : 'pty-default',
    fallback: resolved.fallback,
    fallbackReason: resolved.fallbackReason,
  }
}

/**
 * BUG-151 / T0598: the shell a dispatch spawns and quotes its command for, resolved once —
 * `create-agent-command` passes it to `createWithCommand`, which spawns exactly `spawn`.
 *
 * BUG-149 / T0593: without a persisted shell (settings.json lacking `shell`, or `custom` with an
 * empty path) the PTY starts `PtyManager.getDefaultShell()` — pwsh on Windows — so quote for that
 * same shell (it used to fall to `pty-default` → posix, which pwsh splits).
 */
interface DispatchShell {
  resolution: ReturnType<typeof resolveTerminalShell>
  /** Passed to `PtyManager.create`; undefined only when no default shell is known either. */
  spawn: string | undefined
  /** What the command is quoted for (`detectShellFamily`). */
  quoting: string
  from: string
}

function resolveDispatchShell(
  explicitShell: string | undefined,
  settings: PersistedShellSettings | null,
  deps: TerminalCommandHandlerDeps,
  ptyManager: TerminalPtyManager | null,
): DispatchShell {
  const resolution = resolveTerminalShell(explicitShell, settings, deps)
  if (resolution.shell) return { resolution, spawn: resolution.shell, quoting: resolution.shell, from: resolution.source }
  const defaultShell = ptyManager?.getDefaultShell?.()
  if (defaultShell) return { resolution, spawn: defaultShell, quoting: defaultShell, from: `pty-default:${shellBasename(defaultShell)}` }
  return { resolution, spawn: undefined, quoting: resolution.basename, from: resolution.source }
}

/** T0523: `undefined` → `(active)` etc. for one-line logs. */
function describeWorkspace(resolution: DispatchWorkspaceResolution): string {
  if (!resolution.workspaceId) return '(active)'
  return resolution.workspaceName ? `${resolution.workspaceId} (${resolution.workspaceName})` : resolution.workspaceId
}

function describeNamed(ws: { id: string; name?: string }): string {
  return ws.name ? `${ws.id} (${ws.name})` : ws.id
}

function quotedNamed(ws: { id: string; name?: string }): string {
  return ws.name ? `"${ws.name}" (${ws.id})` : ws.id
}

function isKnownRegistryAgent(agentId: string): boolean {
  return agentRegistry.getDefinition(agentId) !== undefined
}

/**
 * T0527 (T0526): `--agent codex` / `--agent claude` → the registry id `codex-cli` /
 * `claude-cli`. Maps only to an id `isKnownAgent` accepts: the id itself, its lower-case
 * form, or `<id>-cli`. Anything else comes back unchanged (and stays unknown), so a
 * registry-agent check of the result (headless helper capability, T0450) still refuses it.
 * T0718 / D123: a retired preset id (`claude-code-v2`) maps to its replacement (`claude-code`),
 * so `--agent claude-code-v2` still launches the same Claude CLI Worker as before.
 */
export function normalizeAgentAlias(agent: string, isKnownAgent: (agentId: string) => boolean = isKnownRegistryAgent): string {
  if (isRetiredAgentPreset(agent)) {
    const replacement = migrateAgentPresetId(agent)
    if (isKnownAgent(replacement)) return replacement
  }
  if (isKnownAgent(agent)) return agent
  const lower = agent.trim().toLowerCase()
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(lower)) return agent
  if (isKnownAgent(lower)) return lower
  if (isKnownAgent(`${lower}-cli`)) return `${lower}-cli`
  const alias = AGENT_COMMAND_ALIASES[lower]
  if (alias && isKnownAgent(alias)) return alias
  return agent
}

/**
 * T0986: shorthands that are not `<id>` / `<id>-cli` — a CLI's command name (`agy` = Antigravity CLI;
 * `antigravity` already resolves through the `-cli` rule above).
 */
const AGENT_COMMAND_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  agy: 'antigravity-cli',
})

/** T0527: the `customEnv.CT_MODE` the helper injects for `--mode yolo`. */
function isYoloDispatch(customEnv?: Record<string, string>): boolean {
  return customEnv?.CT_MODE === 'yolo'
}

/** BUG-132: the report part of a cwd check, only when it warns. */
function cwdReport(check: DispatchCwdCheck | undefined): DispatchCwdReport | undefined {
  if (!check || (check.status !== 'outside' && check.status !== 'other-workspace') || !check.cwd || !check.folderPath) return undefined
  return {
    status: check.status,
    cwd: check.cwd,
    folderPath: check.folderPath,
    ...(check.cwdWorkspace ? { cwdWorkspace: { id: check.cwdWorkspace.id, ...(check.cwdWorkspace.name ? { name: check.cwdWorkspace.name } : {}) } } : {}),
  }
}

/** T0553: an agent's name in the registry (custom CLIs included), for the tab title. */
function agentDisplayName(agentId: string): string | undefined {
  try {
    return agentRegistry.getDefinition(agentId)?.name || undefined
  } catch {
    return undefined
  }
}

export function registerTerminalCommandHandlers(deps: TerminalCommandHandlerDeps): void {
  const delay = deps.setTimeout ?? setTimeout
  const ctWorktree = deps.ctWorktree ?? new CtWorktreeService()

  /** T0583: a refused `--isolation worktree` dispatch (logged; nothing created). */
  const worktreeFailed = (channel: string, id: string, error: string, fields: Record<string, unknown> = {}): WorktreeFailedResult => {
    deps.logger.warn(`[ct-worktree] ${channel} id=${id} → ${WORKTREE_FAILED}: ${error}`)
    deps.mirrorToBatScripts('ipc-result', { channel, terminalId: id, result: false, reason: WORKTREE_FAILED, isolation: 'worktree', error, ...fields })
    return { ok: false, code: WORKTREE_FAILED, error }
  }

  /**
   * T0523 / BUG-129: the workspace of a terminal a helper creates (no invoking window). A
   * terminal a window creates keeps the `workspaceId` the window sent — the window adds the
   * tab itself and never sees `terminal:created-externally`.
   */
  const resolveWorkspace = async (ctx: HandlerContext, opts: { cwd?: string; workspaceId?: string; customEnv?: Record<string, string> }): Promise<DispatchWorkspaceResolution> => {
    const request: DispatchWorkspaceRequest = {
      towerTerminalId: opts.customEnv?.BAT_TOWER_TERMINAL_ID,
      requestedWorkspaceId: opts.workspaceId,
      ...(typeof opts.cwd === 'string' ? { cwd: opts.cwd } : {}),
    }
    if (ctx.windowId || !deps.resolveDispatchWorkspace) return passThroughDispatchWorkspace(request)
    try {
      const resolution = await deps.resolveDispatchWorkspace(request)
      if (resolution.mismatch) {
        deps.logger.warn(`[T0523] dispatch workspace mismatch: tower=${resolution.towerTerminalId} belongs to workspace=${describeWorkspace(resolution)}, --workspace=${resolution.requestedWorkspaceId} → using the tower's workspace`)
      }
      return resolution
    } catch (error) {
      deps.logger.warn('[T0523] dispatch workspace resolution failed, using --workspace as given:', error)
      return passThroughDispatchWorkspace(request)
    }
  }

  /**
   * BUG-132: act on the cwd check main attached to the landing (helper dispatches only).
   * cwd under another workspace → refused in yolo (the Tower's `BAT_*` may come from another
   * tab and the Worker would report to the wrong Tower), warned otherwise; cwd under no
   * workspace → warned (cross-project dispatch). Returns the refusal, or null to go on.
   */
  const applyCwdCheck = (channel: string, opts: { id: string; customEnv?: Record<string, string> }, landing: DispatchWorkspaceResolution): DispatchRefusal | null => {
    const check = landing.cwdCheck
    if (!check) return null
    const yolo = isYoloDispatch(opts.customEnv)
    const refuse = check.status === 'other-workspace' && yolo
    const action = refuse ? 'refuse' : check.status === 'outside' || check.status === 'other-workspace' ? 'warn' : 'proceed'
    deps.mirrorToBatScripts('dispatch-cwd-check', {
      channel,
      terminalId: opts.id,
      status: check.status,
      reason: check.reason,
      cwd: check.cwd,
      workspaceId: landing.workspaceId,
      workspaceName: landing.workspaceName,
      workspaceSource: landing.source,
      folderPath: check.folderPath,
      cwdWorkspaceId: check.cwdWorkspace?.id,
      cwdWorkspaceName: check.cwdWorkspace?.name,
      mode: opts.customEnv?.CT_MODE,
      action,
    })
    if (action === 'proceed') return null
    const cwdOwner = check.cwdWorkspace ? describeNamed(check.cwdWorkspace) : 'none'
    deps.logger.warn(`[BUG-132] dispatch cwd outside the landing workspace: cwd=${check.cwd} landing=${describeWorkspace(landing)} folderPath=${check.folderPath} workspaceSource=${landing.source} cwdWorkspace=${cwdOwner} mode=${opts.customEnv?.CT_MODE ?? 'n/a'} → ${refuse ? 'refused (yolo)' : 'created with a warning'}`)
    if (!refuse || !check.cwdWorkspace || !landing.workspaceId) return null
    deps.mirrorToBatScripts('ipc-result', { channel, terminalId: opts.id, result: false, reason: DISPATCH_CWD_OTHER_WORKSPACE })
    const landingWorkspace = { id: landing.workspaceId, ...(landing.workspaceName ? { name: landing.workspaceName } : {}) }
    const cwdWorkspace = { id: check.cwdWorkspace.id, ...(check.cwdWorkspace.name ? { name: check.cwdWorkspace.name } : {}) }
    const via = landing.source === 'tower-terminal'
      ? `the workspace of the --notify-id terminal ${landing.towerTerminalId}`
      : 'the --workspace workspace'
    return {
      ok: false,
      code: DISPATCH_CWD_OTHER_WORKSPACE,
      error: `cwd ${check.cwd} belongs to workspace ${quotedNamed(cwdWorkspace)}, but this dispatch would land in workspace ${quotedNamed(landingWorkspace)} (${via}). `
        + "The Tower shell's BAT_TERMINAL_ID / BAT_WORKSPACE_ID may come from another tab (an environment the agent CLI saved), "
        + 'so the Worker would report to that tab. Not created in yolo mode: check which workspace this Tower runs in, '
        + 'then dispatch again with the right --notify-id / --workspace (or without --mode yolo to create it with a warning).',
      cwd: check.cwd,
      landingWorkspace,
      cwdWorkspace,
    }
  }

  /** T0527: an explicit `--agent` the registry does not know (after shorthand normalization). */
  const unknownAgent = (opts: { id: string; agent?: string }): { agent?: string; refusal: DispatchRefusal | null } => {
    if (typeof opts.agent !== 'string' || opts.agent === '' || opts.agent === 'default') return { agent: opts.agent, refusal: null }
    const isKnown = deps.isKnownAgent ?? isKnownRegistryAgent
    const agent = normalizeAgentAlias(opts.agent, isKnown)
    if (agent !== opts.agent) deps.logger.log(`[agent-command] agent shorthand ${opts.agent} → ${agent}`)
    if (isKnown(agent)) return { agent, refusal: null }
    const knownAgents = (deps.listAgentIds?.() ?? agentRegistry.getAllDefinitions().map(def => def.id)).filter(id => id !== 'none')
    deps.logger.warn(`[agent-command] unknown agent=${opts.agent}`)
    deps.mirrorToBatScripts('ipc-result', {
      channel: 'terminal:create-agent-command',
      terminalId: opts.id,
      result: false,
      reason: AGENT_UNKNOWN,
      agentId: opts.agent,
    })
    return {
      agent,
      refusal: {
        ok: false,
        code: AGENT_UNKNOWN,
        agentId: opts.agent,
        knownAgents,
        error: `Unknown agent id '${opts.agent}'. Known agent ids: ${knownAgents.join(', ')} (or 'default' for the workspace / Settings default agent).`,
      },
    }
  }

  /**
   * `isolation` comes from create-agent-command only (T0583: never from the create-with-command
   * payload, so a caller of that channel cannot name a worktree for BAT to record or clean).
   * So does `agentPreset` (BUG-155 / T0639): raw command mode records no agent on the PTY — except the
   * panel's agy dispatch from a window (BUG-242 / T1003, `panelDispatchAgentPreset`; never a helper).
   */
  /** PLAN-071 P3 / T0992 (H-6): the trust decision of an agy dispatch (a path, never a token). */
  const logAgyTrust = (id: string, trust: AgyTrustDecision, cwd: string | undefined) => {
    deps.logger.log(`[agent-command] agy trust id=${id} trusted=${trust}${trust === 'cwd' && cwd ? ` cwd=${cwd}` : ''}`)
    deps.mirrorToBatScripts('agy-trust', { channel: 'terminal:create-agent-command', terminalId: id, trusted: trust })
  }
  /** BUG-257 / T1038: the trust decision of a codex dispatch (a path, never a token). */
  const logCodexTrust = (id: string, trust: CodexTrustDecision, cwd: string | undefined) => {
    deps.logger.log(`[agent-command] codex trust id=${id} trusted=${trust}${trust === 'cwd' && cwd ? ` cwd=${cwd}` : ''}`)
    deps.mirrorToBatScripts('codex-trust', { channel: 'terminal:create-agent-command', terminalId: id, trusted: trust })
  }

  /**
   * `commandForCwd` (PLAN-071 P3 / T0992, H-7): an isolated agy dispatch — its command is built again
   * for the prepared worktree cwd (agy trusts the exact cwd only), and the trust decision logged.
   */
  const createWithCommand = async (_ctx: HandlerContext, opts: TerminalCommandOptions, resolved?: DispatchWorkspaceResolution, isolation?: DispatchIsolation, dispatchShell?: DispatchShell, agentPreset?: string, helperRole?: 'restricted', panelDispatch?: boolean) => {
    const ptyManager = deps.getPtyManager()
    let reusedExisting = ptyManager ? ptyManager.isAlive(opts.id) : false
    const customEnv = deps.pickWhitelistedEnv(opts.customEnv)
    // T0539: the dispatching Tower (`--notify-id`, sent as the Worker's BAT_TOWER_TERMINAL_ID;
    // headless checks it is the caller's own terminal). Diagnostics only. Before T0539 this read
    // `customEnv.BAT_TERMINAL_ID`, which bat-terminal.mjs never sends — always empty.
    const sourceTerminalId = opts.customEnv?.BAT_TOWER_TERMINAL_ID
    const landing = resolved ?? await resolveWorkspace(_ctx, opts)
    const workspaceId = landing.workspaceId ?? opts.customEnv?.BAT_WORKSPACE_ID
    const invokerWindowId = _ctx.windowId ?? null

    deps.logger.log(`[remote][terminal] ipc-invoke channel=terminal:create-with-command id=${opts.id} reused=${reusedExisting} source=${sourceTerminalId ?? 'n/a'} windowId=${invokerWindowId ?? 'n/a'}`)
    deps.mirrorToBatScripts('ipc-invoke', {
      channel: 'terminal:create-with-command',
      terminalId: opts.id,
      reusedExisting,
      customEnv,
      sourceTerminalId,
      workspaceId,
      windowId: invokerWindowId,
      hasCommand: Boolean(opts.command),
    })

    // BUG-132: create-agent-command already checked the landing it passes in.
    const cwdRefusal = resolved ? null : applyCwdCheck('terminal:create-with-command', opts, landing)
    if (cwdRefusal) return cwdRefusal

    if (!ptyManager) {
      deps.logger.log('[remote][terminal] ipc-result channel=terminal:create-with-command result=false reason=no-pty-manager')
      deps.mirrorToBatScripts('ipc-result', {
        channel: 'terminal:create-with-command',
        terminalId: opts.id,
        result: false,
        reason: 'no-pty-manager',
      })
      return false
    }

    const shellRejection = deps.rejectShell?.(opts.shell) ?? null
    if (shellRejection) {
      deps.logger.warn(`[remote][terminal] ipc-result channel=terminal:create-with-command result=false reason=invalid-shell (${shellRejection})`)
      deps.mirrorToBatScripts('ipc-result', {
        channel: 'terminal:create-with-command',
        terminalId: opts.id,
        result: false,
        reason: 'invalid-shell',
      })
      return false
    }

    // BUG-146 / T0580: the Recovery prompt is unanswered — PtyManager is connected to no Terminal
    // Server yet, so a create now would spawn a direct shell whose input later goes to the server.
    if (ptyManager.isCreateHeld?.() && ptyManager.whenCreatesReleased) {
      const released = await ptyManager.whenCreatesReleased(opts.id, { timeoutMs: HELPER_CREATE_HOLD_WAIT_MS, channel: 'terminal:create-with-command' })
      if (!released) {
        deps.logger.warn(`[BUG-146] terminal:create-with-command id=${opts.id} not created: the Recovery prompt is still unanswered after ${HELPER_CREATE_HOLD_WAIT_MS} ms`)
        deps.mirrorToBatScripts('ipc-result', {
          channel: 'terminal:create-with-command',
          terminalId: opts.id,
          result: false,
          reason: RECOVERY_PENDING,
        })
        return {
          ok: false,
          code: RECOVERY_PENDING,
          error: 'BAT is waiting for the answer to its Terminal Server recovery prompt (BAT was reopened while its Terminal Server kept the terminals running). '
            + 'Not created: answer the prompt in the BAT window, then dispatch again.',
        } satisfies DispatchRefusal
      }
      // after a recover the surviving ids are registered; after a fresh start none are
      reusedExisting = ptyManager.isAlive(opts.id)
      deps.logger.log(`[BUG-146] terminal:create-with-command id=${opts.id} released: reused=${reusedExisting}`)
    }

    // PLAN-047 W1 / T0583: `--isolation worktree` — the Worker runs in its own worktree (created or
    // reused here, after the Recovery hold and before the PTY); BAT adds CT_HOME / CT_WORKTREE*.
    let cwd = opts.cwd
    let command = opts.command
    let customEnvForPty = opts.customEnv
    let worktree: { record: CtWorktreeRecord; reused: boolean } | null = null
    if (isolation) {
      const prepared = await ctWorktree.prepare({ cwd: opts.cwd, workorder: isolation.workorder })
      if (!prepared.ok) return worktreeFailed('terminal:create-agent-command', opts.id, prepared.error, { cwd: opts.cwd, workorder: isolation.workorder })
      worktree = { record: prepared.record, reused: prepared.reused }
      cwd = prepared.cwd
      const callerEnv = Object.fromEntries(Object.entries(opts.customEnv ?? {}).filter(([key]) => !CT_WORKTREE_ENV_KEYS.includes(key)))
      customEnvForPty = { ...callerEnv, ...ctWorktreeEnv(prepared.record) }
      deps.logger.log(`[ct-worktree] id=${opts.id} workorder=${prepared.record.workorder} → ${prepared.reused ? 'reused' : prepared.createdBranch ? 'created' : 'created on the existing branch'} ${prepared.record.path} branch=${prepared.record.branch} base=${prepared.record.base} cwd=${cwd}`)
      deps.mirrorToBatScripts('ct-worktree', {
        channel: 'terminal:create-agent-command',
        terminalId: opts.id,
        isolation: 'worktree',
        worktree: prepared.record.path,
        branch: prepared.record.branch,
        base: prepared.record.base,
        mainCheckout: prepared.record.mainCheckout,
        reused: prepared.reused,
        createdBranch: prepared.createdBranch,
        cwd,
      })
      if (isolation.commandForCwd) {
        // T0992 (H-7): agy trusts the exact spawn cwd — the worktree's, known only now
        const agy = isolation.commandForCwd(cwd)
        command = agy.command
        logAgyTrust(opts.id, agy.trust, cwd)
      } else if (isolation.codexCommandForCwd) {
        // BUG-257 / T1038: codex is trusted for the exact spawn cwd too — the worktree's, known only now
        const codex = isolation.codexCommandForCwd(cwd)
        command = codex.command
        logCodexTrust(opts.id, codex.trust, cwd)
      }
    }

    // BUG-151 / T0598: create-agent-command quoted its command for `dispatchShell` — spawn that one
    const shell = dispatchShell ?? resolveDispatchShell(opts.shell, deps.readPersistedSettingsSync(), deps, ptyManager)
    const shellResolution = shell.resolution
    const fallbackReason = shellResolution.fallbackReason ? ` reason=${shellResolution.fallbackReason}` : ''
    deps.logger.log(`[remote][terminal] shell-resolution channel=terminal:create-with-command id=${opts.id} basename=${shellResolution.basename} persistedShell=${shellResolution.persistedShell} source=${shellResolution.source} fallback=${shellResolution.fallback ? 'yes' : 'no'}${fallbackReason} spawn=${shellBasename(shell.spawn)}`)
    deps.mirrorToBatScripts('shell-resolution', {
      channel: 'terminal:create-with-command',
      terminalId: opts.id,
      basename: shellResolution.basename,
      persistedShell: shellResolution.persistedShell,
      source: shellResolution.source,
      fallback: shellResolution.fallback,
      fallbackReason: shellResolution.fallbackReason,
      spawn: shellBasename(shell.spawn),
    })

    const created = ptyManager.create({
      id: opts.id,
      cwd,
      type: 'terminal',
      shell: shell.spawn,
      customEnv: customEnvForPty,
      workspaceId: landing.workspaceId,
      ...(opts.workorder ? { workorder: opts.workorder } : {}),
      ...(worktree ? { worktree: worktree.record } : {}),
      // BUG-155 / T0639: the preset a BAT tab of the same agent is created with
      ...(agentPreset ? { agentPreset } : {}),
      // BUG-245 / T1007: a restricted panel Worker (`terminal:panel-dispatch` only)
      ...(helperRole ? { helperRole } : {}),
    })
    // BUG-263 / T1068: a Worker BAT dispatched — a helper's (`--mode` → `CT_MODE`) or the panel's (`CT_MODE` =
    // the bound Tower's declared mode). Not a window's create-with-command (its env is the request's), not a
    // reused running id. Electron keeps the launch for after BAT reopens; headless keeps nothing.
    if (created && !reusedExisting && (_ctx.helper || panelDispatch)) ptyManager.markDispatchedWorker?.(opts.id)
    if (created && command) {
      // BUG-151 / T0598: the new tab may have the keyboard focus already (a helper's does not
      // since BUG-152 / T0599) — what is typed into it before the command follows the command
      // instead of being prefixed to it
      ptyManager.holdInputForDispatch?.(opts.id)
      delay(() => {
        if (ptyManager.writeDispatchCommand) ptyManager.writeDispatchCommand(opts.id, command + '\r')
        else ptyManager.write(opts.id, command + '\r')
      }, 500)
    }
    if (created && !_ctx.windowId) {
      // T0537 (PLAN-041): the work order the PTY recorded, so the tab saves it with its tower.
      const workorder = opts.workorder ? normalizeWorkorderId(opts.workorder) : null
      const previewPreset = createdExternallyPreviewPreset(agentPreset)
      const payload = {
        id: opts.id,
        cwd,
        command,
        // T0553: the tab title shows the agent (`<agent> · Worker · <workorder>`)
        ...(typeof opts.agent === 'string' && opts.agent ? { agent: opts.agent } : {}),
        ...(typeof opts.agentName === 'string' && opts.agentName ? { agentName: opts.agentName } : {}),
        workspaceId: landing.workspaceId,
        // T0523: the renderer lands the tab next to the Tower terminal when it holds it
        // (headless has no registry to resolve this on the server).
        ...(landing.towerTerminalId ? { towerTerminalId: landing.towerTerminalId } : {}),
        ...(workorder ? { workorder } : {}),
        // T0583: saved with the tab, for `--close-worker --worktree` after BAT reopens
        ...(worktree ? { ctWorktree: worktree.record } : {}),
        // T0523: the registry has this workspace (a window of this BAT holds it), so a window
        // without it skips the event instead of adding the tab to its active workspace.
        ...(landing.known ? { workspaceResolved: true } : {}),
        // BUG-152 / T0599 (D154): a helper dispatched it (capability connection) — the renderer
        // adds the tab without taking the focus from the tab the user is typing in.
        ...(_ctx.helper ? { dispatchedByHelper: true } : {}),
        // T1017 (BUG-247 follow-up): the agy preset recorded on the PTY, so the tab's thumbnail reads
        // its xterm screen (renderer `previewAgentPreset`, never saved); other presets: not sent
        ...(previewPreset ? { ptyAgentPreset: previewPreset } : {}),
      }
      if (deps.emit) {
        deps.emit('terminal:created-externally', payload)
      } else {
        for (const win of deps.getAllWindows?.() ?? []) {
          try {
            win.webContents.send('terminal:created-externally', payload)
          } catch {
            // Window may be closing while remote terminal creation completes.
          }
        }
      }
    }

    const outcomeEvent = reusedExisting ? 'terminal-reused' : 'terminal-created'
    deps.logger.log(`[remote][terminal] ${outcomeEvent} id=${opts.id} result=${created} workspaceId=${workspaceId ?? 'n/a'} workspaceSource=${landing.source} requestedWorkspaceId=${landing.requestedWorkspaceId ?? 'n/a'}`)
    deps.mirrorToBatScripts(outcomeEvent, {
      channel: 'terminal:create-with-command',
      terminalId: opts.id,
      reusedExisting,
      result: created,
      customEnv,
      sourceTerminalId,
      workspaceId,
      workspaceName: landing.workspaceName,
      workspaceSource: landing.source,
      requestedWorkspaceId: landing.requestedWorkspaceId,
      workspaceMismatch: landing.mismatch,
      windowId: invokerWindowId,
    })
    if (created && opts.reportLanding) {
      const cwdCheck = cwdReport(landing.cwdCheck)
      const report: TerminalCreatedReport = {
        ok: true,
        terminalId: opts.id,
        workspace: {
          ...(landing.workspaceId ? { id: landing.workspaceId } : {}),
          ...(landing.workspaceName ? { name: landing.workspaceName } : {}),
          source: landing.source,
          ...(landing.requestedWorkspaceId ? { requestedId: landing.requestedWorkspaceId } : {}),
          mismatch: landing.mismatch,
          ...(cwdCheck ? { cwdCheck } : {}),
        },
        ...(worktree ? {
          worktree: {
            path: worktree.record.path,
            branch: worktree.record.branch,
            base: worktree.record.base,
            mainCheckout: worktree.record.mainCheckout,
            reused: worktree.reused,
          },
        } : {}),
      }
      return report
    }
    return created
  }
  deps.registerHandler('terminal:create-with-command', (ctx, opts) => {
    // T0583: worktree isolation is a skill-mode dispatch (`create-agent-command`) only
    const isolation = opts && typeof opts === 'object' ? (opts as { isolation?: unknown }).isolation : undefined
    if (isolation !== undefined && isolation !== null) {
      return worktreeFailed('terminal:create-with-command', String((opts as { id?: unknown }).id ?? 'n/a'), '--isolation worktree needs --skill and --workorder (raw command mode is not isolated)')
    }
    // BUG-242 / T1003: the panel's one-click agy dispatch records its preset (never a helper's payload)
    const panelPreset = panelDispatchAgentPreset(ctx, opts)
    if (panelPreset.requested) {
      deps.logger.log(`[agent-command] panel dispatch id=${String((opts as { id?: unknown }).id ?? 'n/a')} agentPreset=${panelPreset.agentPreset ?? `ignored (${panelPreset.ignored})`}`)
    }
    return createWithCommand(ctx, opts as TerminalCommandOptions, undefined, undefined, undefined, panelPreset.agentPreset)
  })

  deps.registerHandler('terminal:create-agent-command', async (_ctx, rawOpts) => {
    const opts = rawOpts as TerminalAgentCommandOptions
    const hasPrompt = typeof opts?.prompt === 'string' && opts.prompt.length > 0
    const hasSkillPayload = typeof opts?.skill === 'string' && typeof opts?.workorder === 'string'
    if (!hasPrompt && !hasSkillPayload) {
      deps.logger.warn('[agent-command] missing prompt or skill/workorder for terminal:create-agent-command')
      return false
    }
    if (hasPrompt && hasSkillPayload) {
      deps.logger.warn('[agent-command] received both prompt and skill/workorder for terminal:create-agent-command')
      return false
    }
    // PLAN-047 W1 / T0583: `--isolation worktree` (skill mode only; absent = not isolated, D152)
    let isolation: DispatchIsolation | undefined
    if (opts.isolation !== undefined && opts.isolation !== null) {
      if (normalizeIsolationMode(opts.isolation) !== 'worktree') {
        return worktreeFailed('terminal:create-agent-command', opts.id, `unsupported isolation '${String(opts.isolation)}' (expected: worktree)`)
      }
      const workorder = hasSkillPayload ? normalizeWorkorderId(opts.workorder) : null
      if (!workorder) {
        return worktreeFailed('terminal:create-agent-command', opts.id, '--isolation worktree needs --skill and --workorder')
      }
      isolation = { workorder }
    }

    // T0527: `--agent codex` → codex-cli; an id the registry does not know is refused with the
    // known ids (it used to fail later as a bare `false`).
    const agentCheck = unknownAgent(opts)
    if (agentCheck.refusal) return agentCheck.refusal

    const dispatchShell = resolveDispatchShell(opts.shell, deps.readPersistedSettingsSync(), deps, deps.getPtyManager())
    const shellFamily = detectShellFamily(dispatchShell.quoting)
    deps.logger.log(`[agent-command] id=${opts.id} shell family=${shellFamily} from=${dispatchShell.from}`)
    // T0523 / BUG-129: `--agent default` follows the workspace the terminal lands in.
    const landing = await resolveWorkspace(_ctx, opts)
    const cwdRefusal = applyCwdCheck('terminal:create-agent-command', opts, landing)
    if (cwdRefusal) return cwdRefusal

    const resolved = await deps.buildAgentPromptCommand({
      agent: agentCheck.agent,
      prompt: opts.prompt,
      skill: opts.skill,
      workorder: opts.workorder,
      workspaceId: landing.workspaceId,
      ...(landing.workspaceName ? { workspaceName: landing.workspaceName } : {}), // T0641
      shellFamily,
      ...(isWindowsPowerShell(dispatchShell.quoting) ? { windowsPowerShell: true } : {}), // BUG-256 / T1037: agy trust arg
      terminalId: opts.id, // T0590
      ...(opts.customEnv ? { customEnv: opts.customEnv } : {}), // T0710: the tab's CODEX_HOME
      ...(typeof opts.cwd === 'string' ? { cwd: opts.cwd } : {}), // T0992: agy's trust arg
    })
    if (!resolved) return false

    const unavailable = await deps.checkAgentAvailable?.(resolved.agentId) ?? null
    if (unavailable) {
      deps.logger.warn(`[agent-command] refused agent=${resolved.agentId} code=${unavailable.code} tool=${unavailable.tool ?? 'n/a'} status=${unavailable.status ?? 'n/a'}`)
      deps.mirrorToBatScripts('ipc-result', {
        channel: 'terminal:create-agent-command',
        terminalId: opts.id,
        result: false,
        reason: unavailable.code,
        agentId: resolved.agentId,
        tool: unavailable.tool,
        status: unavailable.status,
      })
      return unavailable
    }

    if (resolved.codexSkillName) {
      // T0710: which Codex skill name the prompt uses and why (never the config.toml content)
      deps.logger.log(`[agent-command] codex skill id=${opts.id} name=$${resolved.codexSkillName.name} reason=${resolved.codexSkillName.reason}`)
      deps.mirrorToBatScripts('codex-skill-name', {
        channel: 'terminal:create-agent-command',
        terminalId: opts.id,
        name: resolved.codexSkillName.name,
        reason: resolved.codexSkillName.reason,
      })
    }

    if (resolved.prefixNormalized) {
      deps.logger.log(`[agent-command] prefix-normalized agent=${resolved.agentId} prompt=${resolved.prompt}`)
      deps.mirrorToBatScripts('prefix-normalized', {
        channel: 'terminal:create-agent-command',
        terminalId: opts.id,
        agentId: resolved.agentId,
        prompt: resolved.prompt,
      })
    }

    deps.logger.log(`[agent-command] resolved agent=${opts.agent || 'default'} to ${resolved.agentId} source=${resolved.agentSource ?? 'n/a'} workspace=${describeWorkspace(landing)} workspaceSource=${landing.source} argsSource=${resolved.argsSource ?? 'n/a'}`)
    const agentName = agentDisplayName(resolved.agentId)
    const commandOptions: TerminalCommandOptions = {
      id: opts.id,
      cwd: opts.cwd,
      command: resolved.command,
      shell: opts.shell,
      customEnv: opts.customEnv,
      workspaceId: landing.workspaceId,
      ...(opts.reportLanding ? { reportLanding: true } : {}),
      // T0535 (PLAN-041): the Worker's work order, for `--close-worker` (skill mode only)
      ...(hasSkillPayload ? { workorder: opts.workorder } : {}),
      // T0553: for the tab title
      agent: resolved.agentId,
      ...(agentName ? { agentName } : {}),
    }
    // T0583: an isolated dispatch never goes through the create-with-command channel (its payload
    // cannot carry the worktree, see createWithCommand). T0598: nor the resolved shell — through
    // invokeHandler createWithCommand resolves it again from the same settings. BUG-155 / T0639:
    // nor the agent preset (neither host passes invokeHandler).
    // PLAN-071 P3 / T0992 (H-7): an isolated agy dispatch builds its trust arg after the worktree is
    // prepared (its final cwd); otherwise the command above already trusts the request's cwd.
    if (resolved.agyCommandForCwd && isolation) {
      isolation = { ...isolation, commandForCwd: resolved.agyCommandForCwd }
    } else if (resolved.agyTrust) {
      logAgyTrust(opts.id, resolved.agyTrust, opts.cwd)
    }
    // BUG-257 / T1038: an isolated codex dispatch trusts the prepared worktree cwd (as agy above)
    if (resolved.codexCommandForCwd && isolation) {
      isolation = { ...isolation, codexCommandForCwd: resolved.codexCommandForCwd }
    } else if (resolved.codexTrust) {
      logCodexTrust(opts.id, resolved.codexTrust, opts.cwd)
    }
    const result = deps.invokeHandler && !isolation
      ? await deps.invokeHandler('terminal:create-with-command', [commandOptions], _ctx.windowId)
      : await createWithCommand(_ctx, commandOptions, landing, isolation, dispatchShell, resolved.agentId)
    if (result && typeof result === 'object' && (result as { ok?: unknown }).ok === true) {
      const report = result as TerminalCreatedReport
      // Through invokeHandler the second resolution saw the already-resolved id: keep the first.
      report.workspace = {
        ...report.workspace,
        source: landing.source,
        ...(landing.requestedWorkspaceId ? { requestedId: landing.requestedWorkspaceId } : {}),
        mismatch: landing.mismatch,
      }
      report.agent = { requested: opts.agent || 'default', id: resolved.agentId, source: resolved.agentSource }
      return report
    }
    return result
  })

  // BUG-245 / T1007: the panel's one-click dispatch, built by the host like a helper dispatch (see PANEL_DISPATCH_CHANNEL)
  deps.registerHandler(PANEL_DISPATCH_CHANNEL, async (ctx, rawRequest): Promise<PanelDispatchResult | DispatchRefusal | WorktreeFailedResult | { ok: false; code: 'FORBIDDEN' | 'INVALID_ARGS'; error: string } | boolean> => {
    if (ctx.helper) {
      deps.logger.warn(`[panel-dispatch] refused: helper terminal=${ctx.helper.terminalId} (not a helper channel)`)
      return { ok: false, code: 'FORBIDDEN', error: `${PANEL_DISPATCH_CHANNEL} is not a helper channel` }
    }
    const parsed = parsePanelDispatchRequest(rawRequest)
    if (!parsed.ok) {
      deps.logger.warn(`[panel-dispatch] refused: invalid ${parsed.error}`)
      return { ok: false, code: 'INVALID_ARGS', error: `invalid ${parsed.error}` }
    }
    const request = parsed.request
    const ptyManager = deps.getPtyManager()
    // U-104: B — exactly one declared Tower in the workspace → bound to it; otherwise a restricted Worker
    const role = decidePanelWorkerRole(ptyManager ?? {}, request.workspaceId, request.id)
    const roleApplied = applyPanelWorkerRole(request.customEnv, role)
    // BUG-258 / T1039 (U-123: D): CT_MODE = the bound Tower's declared mode; restricted / none declared → none
    const ctMode = panelWorkerCtMode(ptyManager ?? {}, role)
    const applied = { ...roleApplied, customEnv: applyPanelWorkerCtMode(roleApplied.customEnv, ctMode) }
    const dispatchShell = resolveDispatchShell(undefined, deps.readPersistedSettingsSync(), deps, ptyManager)
    const shellFamily = detectShellFamily(dispatchShell.quoting)
    const resolved = await deps.buildAgentPromptCommand({
      agent: request.agent,
      agentArgs: request.agentArgs, // the panel's effective args (same as before T1007), not re-resolved here
      skill: request.skill,
      workorder: request.workorder,
      ...(request.workspaceId ? { workspaceId: request.workspaceId } : {}),
      ...(request.workspaceName ? { workspaceName: request.workspaceName } : {}),
      shellFamily,
      ...(isWindowsPowerShell(dispatchShell.quoting) ? { windowsPowerShell: true } : {}), // BUG-256 / T1037: agy trust arg
      terminalId: request.id,
      customEnv: applied.customEnv,
      cwd: request.cwd,
    })
    if (!resolved) return false
    if (resolved.codexSkillName) {
      deps.logger.log(`[agent-command] codex skill id=${request.id} name=$${resolved.codexSkillName.name} reason=${resolved.codexSkillName.reason}`)
    }
    if (resolved.agyTrust) logAgyTrust(request.id, resolved.agyTrust, request.cwd)
    if (resolved.codexTrust) logCodexTrust(request.id, resolved.codexTrust, request.cwd) // BUG-257 / T1038
    deps.logger.log(`[panel-dispatch] id=${request.id} skill=${request.skill} workorder=${request.workorder} agent=${resolved.agentId} shell family=${shellFamily} from=${dispatchShell.from} role=${describePanelWorkerRole(role)} mode=${ctMode ?? 'none'}`)
    deps.mirrorToBatScripts('panel-dispatch', {
      channel: PANEL_DISPATCH_CHANNEL,
      terminalId: request.id,
      workorder: request.workorder,
      agentId: resolved.agentId,
      role: role.role,
      ...(role.role === 'worker' ? { towerTerminalId: role.towerTerminalId } : { reason: role.reason }),
      mode: ctMode ?? 'none',
    })
    const agentName = agentDisplayName(resolved.agentId)
    const result = await createWithCommand(ctx, {
      id: request.id,
      cwd: request.cwd,
      command: resolved.command,
      customEnv: applied.customEnv,
      ...(request.workspaceId ? { workspaceId: request.workspaceId } : {}),
      workorder: request.workorder, // T0535: `--close-worker`, the tower's `scope=mine` row
      agent: resolved.agentId,
      ...(agentName ? { agentName } : {}),
    }, undefined, undefined, dispatchShell, resolved.agentId, applied.helperRole, true)
    if (result !== true) return result as DispatchRefusal | WorktreeFailedResult | boolean
    return {
      ok: true,
      terminalId: request.id,
      agentId: resolved.agentId,
      ...(agentName ? { agentName } : {}),
      workorder: normalizeWorkorderId(request.workorder) ?? request.workorder,
      role: role.role,
      ...(role.role === 'worker' ? { towerTerminalId: role.towerTerminalId } : {}),
    }
  })

  // T0710: the panel's one-click dispatch (src/utils/control-tower-launch.ts) — the CT prompt for
  // this host, quoted for the shell `terminal:create-with-command` starts without a `shell`
  // (`$ct:ct-exec` is a variable in PowerShell and inside bash double quotes). Proxied: a remote
  // window's bat-server decides from its own files; an older one has no handler (panel → `$<skill>`).
  deps.registerHandler(CONTROL_TOWER_PROMPT_CHANNEL, async (_ctx, rawRequest): Promise<ControlTowerPromptResult> => {
    const request = (rawRequest && typeof rawRequest === 'object' ? rawRequest : {}) as Partial<ControlTowerPromptRequest>
    const agentId = toTerminalDrivenAgentId(typeof request.agent === 'string' ? request.agent : '')
    const skill = typeof request.skill === 'string' ? request.skill : ''
    const workorder = typeof request.workorder === 'string' ? request.workorder.trim() : ''
    if (!CT_SKILL_PATTERN.test(skill) || !WORKORDER_ID_PATTERN.test(workorder)) {
      return { ok: false, error: `invalid skill '${skill}' or work order '${workorder}'` }
    }
    const customEnv = isStringRecord(request.customEnv) ? request.customEnv : undefined
    const codexSkillName = isCodexAgentId(agentId)
      ? await decideCodexSkillName(deps.codexSkillName, skill, customEnv, deps.logger)
      : undefined
    const prompt = buildControlTowerSkillPrompt(agentId, skill, workorder, codexSkillName?.name)!
    const dispatchShell = resolveDispatchShell(undefined, deps.readPersistedSettingsSync(), deps, deps.getPtyManager())
    const shellFamily = detectShellFamily(dispatchShell.quoting)
    if (codexSkillName) {
      deps.logger.log(`[agent-command] panel codex skill name=$${codexSkillName.name} reason=${codexSkillName.reason} shell family=${shellFamily} from=${dispatchShell.from}`)
    }
    return {
      ok: true,
      prompt,
      quotedPrompt: quoteArgForShell(prompt, shellFamily),
      shellFamily,
      ...(isWindowsPowerShell(dispatchShell.quoting) ? { windowsPowerShell: true as const } : {}), // BUG-256 / T1037
      ...(codexSkillName ? { skillName: codexSkillName } : {}),
    }
  })
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
    && Object.values(value as Record<string, unknown>).every(v => typeof v === 'string')
}

/** T0710: never throws; no resolver on this host / a failing one → `$<skill>` (rule ③). */
async function decideCodexSkillName(
  resolver: CodexSkillNameResolver | undefined,
  skill: string,
  customEnv: Record<string, string> | undefined,
  logger: { warn(...args: unknown[]): void },
): Promise<CodexSkillNameDecision> {
  if (!resolver) return { name: skill, reason: 'fallback-unsupported' }
  try {
    return await resolver(skill, customEnv)
  } catch (error) {
    logger.warn(`[agent-command] codex skill name of ${skill} failed: ${error instanceof Error ? error.message : String(error)}`)
    return { name: skill, reason: 'fallback-error' }
  }
}

// ── Agent launch command (moved from electron/main.ts in T0431, logic unchanged) ──

export interface AgentPromptCommandOptions {
  agent?: string
  prompt?: string
  skill?: string
  workorder?: string
  workspaceId?: string
  shellFamily?: ShellFamily
  /** BUG-256 / T1037: the dispatch shell is Windows PowerShell 5.1 (only the agy trust arg uses it). */
  windowsPowerShell?: boolean
  /** T0590: the terminal being created (its `blockedDetection` is recorded by `batMcpLaunchArgs`). */
  terminalId?: string
  /**
   * T0641: the landing workspace's name (alias first, T0523 resolution) for the claude session
   * name; absent (headless, active workspace) → `BAT`.
   */
  workspaceName?: string
  /** T0710: the env the tab is created with (helper `customEnv`); its `CODEX_HOME` wins over the host's. */
  customEnv?: Record<string, string>
  /**
   * PLAN-055 B1 / T0766: resume the claude of an interrupted Worker (electron/interrupted-agents.ts)
   * instead of sending a prompt — the same command (BAT MCP, hooks, `--name=`, custom args) plus
   * `claudeResumeArgs` (`--resume=<id>`, or `--resume` for claude's picker, nothing when the custom
   * args choose the session) right after BAT's args, and no prompt (D211 P-2). `sessionName` = the
   * name the tab was launched with (claudeSessionNameRecords); absent → computed as for a dispatch.
   * PLAN-055 B2 / T0767: codex-cli too — the same command (BAT MCP `-c`, the dispatch's update-check
   * `-c`, custom args) plus `codexResumeArgs` (the `resume` subcommand: codex's picker, filtered by
   * the cwd; nothing when the custom args already resume / fork); `sessionId` is ignored (BAT has
   * none for codex, never `--last`). Other agents: null.
   */
  resume?: { sessionId: string | null; sessionName?: string }
  /**
   * PLAN-071 P3 / T0992 (H-6): the cwd the PTY is spawned in (the request's `cwd`), for agy's trust
   * arg. Other agents ignore it.
   */
  cwd?: string
  /**
   * BUG-245 / T1007: the custom args to use as they are (the panel's effective args, `terminal:panel-dispatch`) —
   * the workspace / Settings lookup is skipped. Absent (helper dispatch) → resolved here as before.
   */
  agentArgs?: string
}

/** Settings fields `buildAgentPromptCommand` reads. */
export interface AgentCommandSettings {
  defaultAgent?: string
  agentCustomArgs?: Record<string, string>
  /** T1060: Settings "Codex default model" (`codexModelLaunchArg`, src/lib/codex-model-args.ts); read as is from settings.json. */
  codexDefaultModel?: unknown
}

/**
 * Host-specific inputs of `buildAgentPromptCommand`.
 *   - Electron: `<userData>/settings.json`, the workspace's `defaultAgent` / `agentCustomArgs`
 *     from the window registry (T0529), and the Windows elevation probe (T0377).
 *   - headless: `<dataDir>/settings.json`, no workspace settings (the client's
 *     window registry is not on the server), no elevation.
 */
export interface AgentPromptCommandDeps {
  readSettings(): AgentCommandSettings | null
  /**
   * T0529: the landing workspace's agent fields (`defaultAgent`, `agentCustomArgs`), or null
   * (no workspace id / not found). Replaces T0523's `resolveWorkspaceDefaultAgent`.
   */
  resolveWorkspaceAgentSettings(workspaceId?: string): Promise<WorkspaceAgentLaunchFields | null>
  /** Resolves once `agentRegistry.setElevated` has been applied (codex-cli launch args). */
  ensureElevationApplied(): Promise<void>
  /** Default: `agentRegistry.buildLaunchCommand(agentId, undefined, extraArgs)`. */
  buildLaunchCommand?(agentId: string, extraArgs: string): string | null
  /** Default: `resolveClaudeBaseCommand` (claude runtime router). */
  resolveClaudeBaseCommand?(shellFamily?: ShellFamily): Promise<string>
  /**
   * PLAN-047 M1 / T0584: the `bat` MCP server args for claude / codex (electron/bat-mcp-launch.ts),
   * put right after the base command. Absent ⇒ never injected.
   */
  batMcpLaunchArgs?(request: BatMcpLaunchRequest): BatMcpLaunchResult
  /**
   * PLAN-047 M1b-2 / T0621 (C-5): whether the codex `baseCommand` launches writes OSC 7501
   * (`codex --version` >= 0.163.0, `createCodexOscVersionCheck`, electron/codex-osc-version.ts).
   * Absent ⇒ never (the dispatched codex stays `none` until a sequence is seen).
   */
  codexWritesOsc?(baseCommand: string): Promise<boolean>
  /**
   * PLAN-071 P2 / T0988 (H-5): whether the agy `baseCommand` launches writes OSC 7501 (`agy --version` >=
   * 1.4.0, `createAgyOscVersionCheck`, electron/agy-osc-version.ts). Absent ⇒ never.
   */
  agyWritesOsc?(baseCommand: string): Promise<boolean>
  /**
   * T0641 (C-3): whether the claude this host launches knows `--name` (`createClaudeNameSupportCheck`,
   * electron/claude-version-check.ts). Absent ⇒ `version-unknown` (no session name).
   */
  claudeNameSupport?(): Promise<ClaudeNameSupport>
  /** T0621: records `osc` as the dispatched terminal's `blockedDetection` (`PtyManager.setBlockedDetection`). */
  recordBlockedDetection?(terminalId: string, detection: 'osc'): void
  /**
   * T0710: the Codex CT skill name on this host (`$ct-exec` / `$ct:ct-exec`,
   * `createCodexSkillNameResolver`). Absent ⇒ `$<skill>` as before T0710.
   */
  codexSkillName?: CodexSkillNameResolver
  logger: {
    warn(...args: unknown[]): void
    /** T1060: the `[agent-command] codex model …` decision line (absent → not logged). */
    log?(...args: unknown[]): void
  }
}

/** T0621 (C-6, D158): the codex override every helper-dispatched codex Worker gets. */
export const CODEX_DISPATCH_NO_UPDATE_CHECK = 'check_for_update_on_startup=false'

/** T0621 (C-6): the user's own args already set `check_for_update_on_startup` (then BAT adds nothing). */
export function userArgsSetCodexUpdateCheck(extraArgs: string | undefined): boolean {
  return /check_for_update_on_startup/.test(extraArgs ?? '')
}

/** BUG-242 / T1003: the presets a `terminal:create-with-command` payload may record (the panel's agy dispatch). */
export const PANEL_DISPATCH_AGENT_PRESETS: readonly string[] = ['antigravity-cli']

/**
 * BUG-242 / T1003: the agent preset `terminal:create-with-command` records on the new PTY from its payload —
 * the panel's one-click agy dispatch (`controlTowerDispatchAgent`, src/utils/control-tower-launch.ts) sends
 * `agentPreset: 'antigravity-cli'`, so the tab is an agy tab as a helper agy dispatch is (`agentKindOfPreset`,
 * `agyOscEnv`, `noteAgyLaunch`, BAT agy plugin reports). 🔴 A helper (capability connection) never records one
 * from this payload (raw command mode records no agent, BUG-155 / T0639), and only
 * `PANEL_DISPATCH_AGENT_PRESETS` are taken (a `claude-cli` preset would add `DISABLE_UPDATES`). Single place
 * of the decision.
 */
export function panelDispatchAgentPreset(
  ctx: { helper?: unknown },
  opts: unknown,
): { requested: boolean; agentPreset?: string; ignored?: 'helper' | 'not-allowed' } {
  const raw = opts && typeof opts === 'object' ? (opts as { agentPreset?: unknown }).agentPreset : undefined
  if (raw === undefined || raw === null || raw === '') return { requested: false }
  if (ctx.helper) return { requested: true, ignored: 'helper' }
  if (typeof raw !== 'string' || !PANEL_DISPATCH_AGENT_PRESETS.includes(raw)) return { requested: true, ignored: 'not-allowed' }
  return { requested: true, agentPreset: raw }
}

export function toTerminalDrivenAgentId(agentId: string): string {
  if (agentId === 'claude-code-worktree') return 'claude-cli-worktree'
  if (agentId === 'claude-code') return 'claude-cli'
  if (agentId === 'codex-agent' || agentId === 'codex-agent-worktree') return 'codex-cli'
  return agentId
}

function isCodexAgentId(agentId: string): boolean {
  return agentId === 'codex-cli' || agentId === 'codex-agent' || agentId === 'codex-agent-worktree'
}

// T0360/BUG-082: Work order ID grammar — optional 2-4 char uppercase prefix
// (cross-project / delegate work orders such as CP-T0113, CT-T001) + T + digits.
// ⚠️ Sibling copies that must stay in sync (no shared module path across the
// helper / main / renderer boundary):
//   - scripts/bat-terminal.mjs           WORKORDER_ID_PATTERN
//   - src/types/control-tower.ts         WORKORDER_ID_PREFIX
//   - src/utils/control-tower-launch.ts  buildControlTowerWorkOrderCommand()
const WORKORDER_ID_PATTERN = /^(?:[A-Z]{2,4}-)?T\d+$/

/** The CT skills `--skill` takes (scripts/bat-terminal.mjs keeps the same list). */
const CT_SKILL_PATTERN = /^(ct-exec|ct-done)$/

/** T0710: a raw `/ct-<skill> …` or `/ct:ct-<skill> …` prompt; group 1 = the skill. */
const CT_SLASH_PROMPT_PATTERN = /^\/(?:ct:)?(ct-[a-z0-9-]+)(?=\s|$)/

/** T0710: `codexSkillName` = the name `$<name>` a Codex agent on this host needs (default `<skill>`). */
export function buildControlTowerSkillPrompt(agentId: string, skill: string, workorder: string, codexSkillName?: string): string | null {
  if (!CT_SKILL_PATTERN.test(skill) || !WORKORDER_ID_PATTERN.test(workorder)) return null
  return isCodexAgentId(agentId) ? `$${codexSkillName ?? skill} ${workorder}` : `/${skill} ${workorder}`
}

/**
 * Codex: a `/ct-…` (T0710: or `/ct:ct-…`) prompt becomes `$…`; with `codexSkillName` the skill
 * token is that name (`$ct-exec` / `$ct:ct-exec`), the rest of the prompt unchanged.
 */
export function normalizeControlTowerPromptForAgent(agentId: string, prompt: string, codexSkillName?: string): { prompt: string; normalized: boolean } {
  if (!isCodexAgentId(agentId) || !(prompt.startsWith('/ct-') || prompt.startsWith('/ct:ct-'))) {
    return { prompt, normalized: false }
  }

  const match = codexSkillName ? prompt.match(CT_SLASH_PROMPT_PATTERN) : null
  return {
    prompt: match ? `$${codexSkillName}${prompt.slice(match[0].length)}` : `$${prompt.slice(1)}`,
    normalized: true,
  }
}

/** Builds the `buildAgentPromptCommand` that `terminal:create-agent-command` uses on this host. */
export function createAgentPromptCommandBuilder(deps: AgentPromptCommandDeps): (opts: AgentPromptCommandOptions) => Promise<BuiltAgentCommand | null> {
  const buildLaunchCommand = deps.buildLaunchCommand
    ?? ((agentId: string, extraArgs: string) => agentRegistry.buildLaunchCommand(agentId, undefined, extraArgs))
  const resolveClaudeBase = deps.resolveClaudeBaseCommand
    ?? (async (shellFamily?: ShellFamily) => {
      const { resolveClaudeBaseCommand } = await import('./resolve-claude-base-command')
      return resolveClaudeBaseCommand(shellFamily)
    })

  return async (opts) => {
    const settings = deps.readSettings()
    // T0529 / D142: the landing workspace supplies both the default agent (D140 order:
    // workspace → Settings → claude-code) and the custom args — for `--agent <id>` as well.
    const workspace = await deps.resolveWorkspaceAgentSettings(opts.workspaceId)
    const explicitAgent = opts.agent && opts.agent !== 'default' ? opts.agent : null
    const defaultAgent = resolveEffectiveDefaultAgent(workspace, settings)
    const requestedAgent = explicitAgent ?? defaultAgent.agent
    const agentSource: BuiltAgentCommand['agentSource'] = explicitAgent ? 'explicit' : defaultAgent.source
    const agentId = toTerminalDrivenAgentId(requestedAgent)
    const effectiveArgs: { args: string; source?: AgentLaunchSource } = typeof opts.agentArgs === 'string'
      ? { args: opts.agentArgs.trim() } // T1007: the panel's effective args
      : resolveEffectiveAgentArgs(workspace, settings, [agentId, requestedAgent])
    const extraArgs = effectiveArgs.args

    await deps.ensureElevationApplied()
    let baseCommand = buildLaunchCommand(agentId, extraArgs)

    // Claude CLI launch is normally routed through the integrated runtime helper
    // in renderer-created terminals (WorkspaceView.startClaudeCliPty → claude:get-cli-path).
    // BAT remote terminals and bat-terminal.mjs auto-session build the command here, so we
    // invoke the same runtime resolver to honour claudeRuntime.customPath / fallbackToEmbedded.
    // Without this, a system-mode install with `claude` not on the BAT-spawned shell's PATH
    // dies with "claude: command not found" (downstream 花見紅茶 BUG-005 / T0050-T0054).
    if (!baseCommand && (agentId === 'claude-cli' || agentId === 'claude-cli-worktree')) {
      baseCommand = await resolveClaudeBase(opts.shellFamily)
    }

    if (!baseCommand) {
      deps.logger.warn(`[agent-command] cannot build launch command for agent=${requestedAgent} resolved=${agentId}`)
      return null
    }

    // T0710: a Codex CT skill is `$<skill>` or `$ct:<skill>` depending on how CT is installed here
    let codexSkillName: CodexSkillNameDecision | undefined
    const codexName = async (skill: string): Promise<string> => {
      codexSkillName = await decideCodexSkillName(deps.codexSkillName, skill, opts.customEnv, deps.logger)
      return codexSkillName.name
    }
    const isCodex = isCodexAgentId(agentId)
    // T0766: a resume build — no prompt; claude-cli, or (T0767) codex-cli, or (T0988) antigravity-cli
    if (opts.resume && agentId !== 'claude-cli' && agentId !== 'claude-cli-worktree' && agentId !== 'codex-cli' && agentId !== 'antigravity-cli') {
      deps.logger.warn(`[agent-command] resume is claude-cli / codex-cli / antigravity-cli only (agent=${requestedAgent} resolved=${agentId})`)
      return null
    }
    const skillMode = Boolean(opts.skill && opts.workorder)
    const requestedPrompt = opts.resume ? '' : skillMode
      ? buildControlTowerSkillPrompt(agentId, opts.skill!, opts.workorder!,
        isCodex && CT_SKILL_PATTERN.test(opts.skill!) && WORKORDER_ID_PATTERN.test(opts.workorder!) ? await codexName(opts.skill!) : undefined)
      : opts.prompt
    if (!requestedPrompt && !opts.resume) {
      deps.logger.warn(`[agent-command] invalid prompt payload for agent=${requestedAgent} resolved=${agentId} skill=${opts.skill ?? 'n/a'} workorder=${opts.workorder ?? 'n/a'}`)
      return null
    }
    const prompt = requestedPrompt ?? ''

    const slashSkill = isCodex && !skillMode ? prompt.match(CT_SLASH_PROMPT_PATTERN)?.[1] : undefined
    const normalized = normalizeControlTowerPromptForAgent(agentId, prompt, slashSkill ? await codexName(slashSkill) : undefined)
    // T0641 (R1): a claude Worker is `<ws> · Worker · <T####>` (a prompt dispatch: `<ws> · <short id>`)
    // T0766: a resume keeps the name the tab was launched with
    const sessionName = opts.resume?.sessionName
      ? opts.resume.sessionName
      : (opts.skill || opts.resume) && opts.workorder
      ? claudeSessionName({ role: 'worker', workspaceName: opts.workspaceName, workorder: opts.workorder })
      : opts.terminalId ? claudeSessionName({ role: 'tab', workspaceName: opts.workspaceName, terminalId: opts.terminalId }) : null
    const mcpRequest: BatMcpLaunchRequest = {
      agentId,
      shellFamily: opts.shellFamily ?? 'posix',
      extraArgs,
      ...(opts.terminalId ? { terminalId: opts.terminalId } : {}),
      ...(sessionName ? { sessionName } : {}),
    }
    if (deps.batMcpLaunchArgs && deps.claudeNameSupport && needsClaudeNameSupport(mcpRequest)) {
      try {
        mcpRequest.claudeNameSupport = await deps.claudeNameSupport()
      } catch (error) {
        deps.logger.warn(`[agent-command] claude version check failed: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
    // T0584: before the custom args (codex `-c` precedes a `resume` subcommand there)
    // T0590: + the claude `blocked` hooks; the decision becomes the terminal's `blockedDetection`
    // T0641: + the claude session name (`--name=`)
    const mcp = deps.batMcpLaunchArgs?.(mcpRequest)
    const launchBase = baseCommand
    if (mcp) baseCommand = withBatMcpArgs(baseCommand, mcp)
    if (agentId === 'codex-cli') {
      // T1060: Settings "Codex default model" → `-m <model>` after BAT's MCP args, before the dispatch `-c`
      // (nothing when empty / invalid, on a resume, or when the custom args choose the model)
      const model = codexModelLaunchArg(settings?.codexDefaultModel, extraArgs, opts.shellFamily ?? 'posix', { resume: Boolean(opts.resume) })
      if (model.arg) baseCommand = `${baseCommand} ${model.arg}`
      deps.logger.log?.(codexModelLogLine('dispatch', model))
      // T0621 (C-6): no update prompt in front of a Worker; same place as the MCP `-c` (before
      // the custom args, which may hold a `resume` subcommand). Dispatch only.
      if (!userArgsSetCodexUpdateCheck(extraArgs)) {
        baseCommand = `${baseCommand} -c ${quoteArgForShell(CODEX_DISPATCH_NO_UPDATE_CHECK, opts.shellFamily ?? 'posix')}`
      }
      // T0621 (C-5): a codex that writes OSC 7501 is `osc` from the launch (after the MCP decision
      // above recorded `none`), so `agentStarted` reads false until its first sequence
      if (opts.terminalId && deps.codexWritesOsc && deps.recordBlockedDetection && await deps.codexWritesOsc(launchBase)) {
        try {
          deps.recordBlockedDetection(opts.terminalId, 'osc')
        } catch (error) {
          deps.logger.warn(`[agent-command] recording blockedDetection osc of ${opts.terminalId} failed: ${error instanceof Error ? error.message : String(error)}`)
        }
      }
    }
    if (agentId === 'antigravity-cli' && opts.terminalId && deps.agyWritesOsc && deps.recordBlockedDetection && await deps.agyWritesOsc(launchBase)) {
      // PLAN-071 P2 / T0988 (H-5): an agy that writes OSC 7501 (`agy --version` >= 1.4.0) is `osc` from the
      // launch, so `agentStarted` reads false until its first `app=antigravity` sequence
      try {
        deps.recordBlockedDetection(opts.terminalId, 'osc')
      } catch (error) {
        deps.logger.warn(`[agent-command] recording blockedDetection osc of ${opts.terminalId} failed: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
    // T0766: `--resume=<id>` after BAT's args, before the custom args (`=` form; no `--fork-session`)
    // T0767: codex → the `resume` subcommand (codex's picker, filtered by the cwd), same place; never `--last`
    // T0988: agy → `--conversation=<id>` / `-c`, same place (agy has no BAT args before it in P2)
    const resume = !opts.resume ? undefined
      : agentId === 'codex-cli' ? codexResumeArgs(extraArgs)
      : agentId === 'antigravity-cli' ? agyResumeArgs(opts.resume.sessionId, extraArgs)
      : claudeResumeArgs(opts.resume.sessionId, extraArgs)
    if (resume?.arg) baseCommand = `${baseCommand} ${resume.arg}`
    const commandWithArgs = extraArgs.trim() ? `${baseCommand} ${extraArgs.trim()}` : baseCommand
    if (resume) {
      return {
        command: commandWithArgs,
        agentId,
        prompt: '',
        prefixNormalized: false,
        agentSource,
        argsSource: effectiveArgs.source,
        resume,
      }
    }
    if (agentId === 'antigravity-cli') {
      // PLAN-071 P3 / T0992 (H-6): `agy [--settings <trust JSON>] [<custom args>] -i <prompt>` — agy takes
      // no positional prompt (exit 2). The trust arg needs the cwd the PTY is spawned in: a worktree
      // dispatch builds it again after `ctWorktree.prepare` with `agyCommandForCwd` (H-7).
      const shellFamily = opts.shellFamily ?? 'posix'
      const agyCommandForCwd = (cwd: string | null | undefined): AgyPromptCommand =>
        buildAgyPromptCommand({ baseCommand, cwd, extraArgs, prompt: normalized.prompt, shellFamily, windowsPowerShell: opts.windowsPowerShell })
      const built = agyCommandForCwd(opts.cwd)
      return {
        command: built.command,
        agentId,
        prompt: normalized.prompt,
        prefixNormalized: normalized.normalized,
        agentSource,
        argsSource: effectiveArgs.source,
        agyTrust: built.trust,
        agyCommandForCwd,
      }
    }
    if (agentId === 'codex-cli') {
      // BUG-257 / T1038 (D666): `-c projects={'<spawn cwd>'={trust_level='trusted'}}` after BAT's `-c`, before the
      // custom args — codex shows "Trust this folder?" (and writes no OSC 7501) otherwise. A worktree dispatch
      // builds it again after `ctWorktree.prepare` with `codexCommandForCwd` (as agy's H-7).
      const shellFamily = opts.shellFamily ?? 'posix'
      const codexCommandForCwd = (cwd: string | null | undefined): CodexPromptCommand =>
        buildCodexPromptCommand({ launch: baseCommand, cwd, extraArgs, prompt: normalized.prompt, shellFamily })
      const built = codexCommandForCwd(opts.cwd)
      return {
        command: built.command,
        agentId,
        prompt: normalized.prompt,
        prefixNormalized: normalized.normalized,
        agentSource,
        argsSource: effectiveArgs.source,
        ...(codexSkillName ? { codexSkillName } : {}),
        codexTrust: built.trust,
        codexCommandForCwd,
      }
    }
    return {
      command: `${commandWithArgs} ${quoteArgForShell(normalized.prompt, opts.shellFamily ?? 'posix')}`,
      agentId,
      prompt: normalized.prompt,
      prefixNormalized: normalized.normalized,
      agentSource,
      argsSource: effectiveArgs.source,
      ...(codexSkillName ? { codexSkillName } : {}),
    }
  }
}
