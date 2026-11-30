import type { AgentPresetId } from '../types/agent-presets'
import type { ControlTowerPromptRequest, ControlTowerPromptResult } from '../types/ct-dispatch-prompt'
import type { ShellFamily } from './shell-quote'
import { buildAgyPromptCommand } from '../lib/agy-dispatch-command'
import type { PanelDispatchAnswer, PanelDispatchOutcome, PanelDispatchRequest } from '../types/panel-dispatch'

export type ControlTowerWorkOrderAction = 'exec' | 'done'

export interface ControlTowerAgentRuntime {
  /** PLAN-071 P3 / T0992 (H-9 (c)): `agy` for a workspace whose default agent is `antigravity-cli`. */
  command: 'claude' | 'codex' | 'agy'
  prefix: '/' | '$'
  argsPresetId: AgentPresetId
}

const CLAUDE_PRESETS = new Set<AgentPresetId>([
  'claude-code',
  'claude-code-worktree',
  'claude-cli',
  'claude-cli-worktree',
])

const CODEX_PRESETS = new Set<AgentPresetId>([
  'codex-agent',
  'codex-agent-worktree',
  'codex-cli',
])

export function resolveControlTowerAgentRuntime(agentPreset?: string): ControlTowerAgentRuntime {
  if (agentPreset && CODEX_PRESETS.has(agentPreset as AgentPresetId)) {
    return {
      command: 'codex',
      prefix: '$',
      argsPresetId: 'codex-cli',
    }
  }

  // PLAN-071 P3 / T0992 (H-9 (c)): the claude / codex checks above and below are unchanged (T0710)
  if (agentPreset === 'antigravity-cli') {
    return {
      command: 'agy',
      prefix: '/',
      argsPresetId: 'antigravity-cli',
    }
  }

  if (agentPreset && CLAUDE_PRESETS.has(agentPreset as AgentPresetId)) {
    return {
      command: 'claude',
      prefix: '/',
      argsPresetId: 'claude-cli',
    }
  }

  return {
    command: 'claude',
    prefix: '/',
    argsPresetId: 'claude-cli',
  }
}

/**
 * T0360/BUG-082: 本函式**刻意不做 ID 驗證**。
 *
 * 上游 `workOrderId` 一律來自 `filenameToId()`（`src/types/control-tower.ts`），
 * 已受該處的 `WORKORDER_ID_PATTERN` 文法約束；此處再加一道會改變回傳型別
 * （`string` → `string | null`），波及 App.tsx / WorkspaceView.tsx 四個呼叫點，
 * 屬純 regression 風險而無新防護。
 *
 * 若日後改為接受使用者自由輸入的 ID，請改為 import
 * `WORKORDER_ID_PATTERN`（已 export）而非再抄一份 regex —— 四處分歧正是 BUG-082 的根因。
 */
export function buildControlTowerWorkOrderCommand(
  runtime: ControlTowerAgentRuntime,
  action: ControlTowerWorkOrderAction,
  workOrderId: string,
  customArgs = '',
  /** T0710: the prompt argument the host quoted (`terminal:control-tower-prompt`); absent = the pre-T0710 form. */
  quotedPrompt?: string
): string {
  const args = customArgs.trim()
  const suffix = args ? ` ${args}` : ''
  const prompt = quotedPrompt ?? `"${runtime.prefix}ct-${action} ${workOrderId.trim()}"`
  return `${runtime.command} ${prompt}${suffix}`
}

/**
 * BUG-240 / T0995: the env of a panel one-click dispatch tab (ct-exec / ct-done, every agent):
 * `MSYS_NO_PATHCONV=1` under the tab's own env, exactly as the helper dispatch gives its Worker tabs
 * (`scripts/bat-terminal.mjs`, BUG-075 / T0341). Without it a Windows Git Bash (MSYS) default shell rewrites
 * the `/ct-exec T####` argument of claude / agy into `C:/Program Files/Git/ct-exec T####` (T0995 measured it
 * in an isolated BAT). The tab's own value (workspace / global env vars) wins. Other shells ignore the
 * variable; no other tab and no other command gets it.
 */
export function controlTowerDispatchEnv(customEnv: Record<string, string> = {}): Record<string, string> {
  return { MSYS_NO_PATHCONV: '1', ...customEnv }
}

/** BUG-242 / T1003: the only agent preset a panel dispatch tab is created with (the main process accepts no other). */
export const PANEL_DISPATCH_AGY_PRESET = 'antigravity-cli'

/**
 * BUG-242 / T1003: the agent fields of a panel one-click dispatch tab (ct-exec / ct-done), spread into the
 * `pty.createWithCommand` payload at all four call sites (App.tsx / WorkspaceView.tsx). agy →
 * `{ agentPreset: 'antigravity-cli' }`, so the main process records the tab as an agy tab exactly as a
 * helper dispatch does (`agentKind` / `agentSessionId`, Windows `AGY_CLI_OSC7501=on`, `osc` from the launch
 * for agy >= 1.4.0, BAT agy plugin reports accepted). claude / codex → `{}` (unchanged: their panel command
 * has no BAT hooks / MCP args, and a `claude-cli` preset would add the embedded-only `DISABLE_UPDATES`).
 */
export function controlTowerDispatchAgent(runtime: ControlTowerAgentRuntime): { agentPreset?: typeof PANEL_DISPATCH_AGY_PRESET } {
  return runtime.command === 'agy' ? { agentPreset: PANEL_DISPATCH_AGY_PRESET } : {}
}

export interface ControlTowerCommandHost {
  resolvePrompt?(request: ControlTowerPromptRequest): Promise<ControlTowerPromptResult>
  log?(...args: unknown[]): void
}

function defaultControlTowerCommandHost(): ControlTowerCommandHost {
  const api = typeof window !== 'undefined' ? window.electronAPI : undefined
  return {
    resolvePrompt: api?.ctDispatch?.resolvePrompt,
    log: api?.debug?.log,
  }
}

/**
 * T0710: the panel's one-click dispatch command. Claude: unchanged (`claude "/ct-exec T####"`).
 * Codex: the host that runs the tab decides `$ct-exec` / `$ct:ct-exec` (CT installed by zip or as
 * the `ct` plugin, electron/ct-install-detect.ts) and quotes it for the shell
 * `terminal:create-with-command` starts — `$ct:ct-exec` must stay literal in pwsh / bash. When the
 * host cannot answer (a bat-server before T0710: `No handler`), the pre-T0710 command (`$ct-<action>`).
 * `customEnv` = the env the tab is created with (its `CODEX_HOME` counts).
 */
export async function resolveControlTowerWorkOrderCommand(
  runtime: ControlTowerAgentRuntime,
  action: ControlTowerWorkOrderAction,
  workOrderId: string,
  customArgs = '',
  customEnv?: Record<string, string>,
  host: ControlTowerCommandHost = defaultControlTowerCommandHost(),
  /** PLAN-071 P3 / T0992: the cwd the tab is created in (agy trusts it, `buildAgyPromptCommand`). */
  cwd?: string,
): Promise<string> {
  if (runtime.command === 'agy') return resolveAgyWorkOrderCommand(action, workOrderId, customArgs, customEnv, host, cwd)
  if (runtime.command !== 'codex' || !host.resolvePrompt) {
    return buildControlTowerWorkOrderCommand(runtime, action, workOrderId, customArgs)
  }
  try {
    const result = await host.resolvePrompt({
      agent: runtime.argsPresetId,
      skill: `ct-${action}`,
      workorder: workOrderId.trim(),
      ...(customEnv ? { customEnv } : {}),
    })
    if (result?.ok) {
      host.log?.(`[ct-launch] codex skill name=$${result.skillName?.name ?? `ct-${action}`} reason=${result.skillName?.reason ?? 'n/a'} shell=${result.shellFamily}`)
      return buildControlTowerWorkOrderCommand(runtime, action, workOrderId, customArgs, result.quotedPrompt)
    }
    host.log?.(`[ct-launch] host refused the CT prompt (${result?.error ?? 'no result'}); using $ct-${action}`)
  } catch (error) {
    host.log?.(`[ct-launch] host cannot decide the Codex skill name (${error instanceof Error ? error.message : String(error)}); using $ct-${action}`)
  }
  return buildControlTowerWorkOrderCommand(runtime, action, workOrderId, customArgs)
}

/**
 * PLAN-071 P3 / T0992 (H-9 (c)): the panel's one-click dispatch in a workspace whose default agent is
 * agy — `agy [--settings <trust JSON>] [<custom args>] -i '/ct-exec T####'` (the H-6 order and rules of
 * the helper dispatch, `buildAgyPromptCommand`), trusting the cwd the tab is created in. The host that
 * runs the tab answers the prompt and its shell family (`terminal:control-tower-prompt`); a host that
 * cannot (no handler, refused) → single-quoted (`posix`), which pwsh reads the same way.
 */
async function resolveAgyWorkOrderCommand(
  action: ControlTowerWorkOrderAction,
  workOrderId: string,
  customArgs: string,
  customEnv: Record<string, string> | undefined,
  host: ControlTowerCommandHost,
  cwd: string | undefined,
): Promise<string> {
  let prompt = `/ct-${action} ${workOrderId.trim()}`
  let shellFamily: ShellFamily = 'posix'
  let windowsPowerShell = false // BUG-256 / T1037: the host says its shell is Windows PowerShell 5.1
  if (host.resolvePrompt) {
    try {
      const result = await host.resolvePrompt({
        agent: 'antigravity-cli',
        skill: `ct-${action}`,
        workorder: workOrderId.trim(),
        ...(customEnv ? { customEnv } : {}),
      })
      if (result?.ok) {
        prompt = result.prompt
        shellFamily = result.shellFamily
        windowsPowerShell = result.windowsPowerShell === true
      } else {
        host.log?.(`[ct-launch] host refused the CT prompt (${result?.error ?? 'no result'}); agy quoted as posix`)
      }
    } catch (error) {
      host.log?.(`[ct-launch] host cannot answer the CT prompt (${error instanceof Error ? error.message : String(error)}); agy quoted as posix`)
    }
  }
  const built = buildAgyPromptCommand({ baseCommand: 'agy', cwd, extraArgs: customArgs, prompt, shellFamily, windowsPowerShell })
  host.log?.(`[ct-launch] agy trust trusted=${built.trust} shell=${shellFamily}`)
  return built.command
}

/** BUG-245 / T1007: one panel dispatch ("▶ 執行" / "補結") — what the four call sites hand over. */
export interface ControlTowerDispatchInput {
  terminalId: string
  runtime: ControlTowerAgentRuntime
  action: ControlTowerWorkOrderAction
  workOrderId: string
  /** The workspace's effective custom args of `runtime.argsPresetId` (`getEffectiveAgentArgs`). */
  ctArgs: string
  /** Global + workspace env vars (without `MSYS_NO_PATHCONV`: `controlTowerDispatchEnv` adds it). */
  customEnv: Record<string, string>
  cwd: string
  workspaceId: string
  /** `alias || name` of the workspace (the claude session name). */
  workspaceName?: string
}

export interface ControlTowerDispatchHost extends ControlTowerCommandHost {
  panelDispatch?(request: PanelDispatchRequest): Promise<PanelDispatchAnswer>
  createWithCommand(opts: { id: string; cwd: string; command: string; customEnv?: Record<string, string>; workspaceId?: string; agentPreset?: string }): Promise<boolean>
}

function defaultControlTowerDispatchHost(): ControlTowerDispatchHost {
  const api = window.electronAPI
  return {
    ...defaultControlTowerCommandHost(),
    panelDispatch: api.pty.panelDispatch,
    createWithCommand: opts => api.pty.createWithCommand(opts),
  }
}

/** An older host (bat-server before T1007) has no `terminal:panel-dispatch`. */
function isMissingHandler(error: unknown): boolean {
  return /No handler for channel/.test(error instanceof Error ? error.message : String(error))
}

/**
 * BUG-245 / T1007 (U-105: B, U-104: B): the panel's one-click dispatch. The host that runs the tab builds the
 * command like a helper dispatch (BAT hooks / MCP / session name / agentKind, `terminal:panel-dispatch`) and
 * decides the Worker's helper role; the agent and its custom args are the panel's (`runtime`, `ctArgs`), the env
 * is `controlTowerDispatchEnv(customEnv)` (BUG-240). A host without the handler → the path before T1007
 * (`resolveControlTowerWorkOrderCommand` + `terminal:create-with-command` + `controlTowerDispatchAgent`, T1003).
 * The caller applies the outcome (`applyPanelDispatchOutcome`, src/lib/panel-worker.ts).
 */
export async function dispatchControlTowerWorkOrder(
  input: ControlTowerDispatchInput,
  host: ControlTowerDispatchHost = defaultControlTowerDispatchHost(),
): Promise<PanelDispatchOutcome> {
  const customEnv = controlTowerDispatchEnv(input.customEnv) // BUG-240 / T0995: MSYS_NO_PATHCONV=1
  if (host.panelDispatch) {
    try {
      const answer = await host.panelDispatch({
        id: input.terminalId,
        cwd: input.cwd,
        skill: `ct-${input.action}`,
        workorder: input.workOrderId.trim(),
        agent: input.runtime.argsPresetId,
        agentArgs: input.ctArgs,
        customEnv,
        workspaceId: input.workspaceId,
        ...(input.workspaceName ? { workspaceName: input.workspaceName } : {}),
      })
      if (answer && typeof answer === 'object' && answer.ok === true) {
        host.log?.(`[ct-launch] panel dispatch id=${input.terminalId} agent=${answer.agentId} role=${answer.role}${answer.towerTerminalId ? ` tower=${answer.towerTerminalId}` : ''}`)
        return { via: 'host', result: answer }
      }
      const refused = answer && typeof answer === 'object' ? `${answer.code}: ${answer.error}` : String(answer)
      host.log?.(`[ct-launch] panel dispatch id=${input.terminalId} refused by the host (${refused})`)
      return { via: 'host', refused }
    } catch (error) {
      if (!isMissingHandler(error)) {
        const message = error instanceof Error ? error.message : String(error)
        host.log?.(`[ct-launch] panel dispatch id=${input.terminalId} failed (${message})`)
        return { via: 'host', refused: message }
      }
      host.log?.(`[ct-launch] host has no terminal:panel-dispatch; using terminal:create-with-command`)
    }
  }
  // T0710: Codex `$ct-<action>` / `$ct:ct-<action>` decided and quoted by the host that runs the tab
  const command = await resolveControlTowerWorkOrderCommand(input.runtime, input.action, input.workOrderId, input.ctArgs, input.customEnv, host, input.cwd)
  await host.createWithCommand({
    id: input.terminalId,
    cwd: input.cwd,
    command,
    customEnv,
    workspaceId: input.workspaceId, // T0176: BAT_WORKSPACE_ID env injection
    ...controlTowerDispatchAgent(input.runtime), // BUG-242 / T1003: an agy tab is an agy tab
  })
  return { via: 'fallback' }
}
