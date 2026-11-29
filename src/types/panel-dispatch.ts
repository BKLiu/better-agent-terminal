// BUG-245 / T1007: what `terminal:panel-dispatch` takes and answers — the Control Tower panel's one-click
// dispatch ("▶ 執行" / "補結") built by the host that runs the tab (electron/terminal-command-handlers.ts).
// Shared by the renderer (src/utils/control-tower-launch.ts), preload and main. No electron / DOM import.

export interface PanelDispatchRequest {
  id: string
  cwd: string
  skill: 'ct-exec' | 'ct-done'
  workorder: string
  /** `claude-cli` / `codex-cli` / `antigravity-cli` — the panel's runtime for the workspace's effective agent. */
  agent: string
  /** The workspace's effective custom args of that agent (`getEffectiveAgentArgs`), '' = none. */
  agentArgs: string
  /** The tab env (global + workspace env vars, `controlTowerDispatchEnv`). */
  customEnv?: Record<string, string>
  workspaceId?: string
  /** `alias || name` of the workspace (claude session name `<ws> · Worker · T####`). */
  workspaceName?: string
}

/** The tab was created. */
export interface PanelDispatchResult {
  ok: true
  terminalId: string
  agentId: string
  /** The agent's registry name (the tab title `<name> · Worker · T####`). */
  agentName?: string
  workorder: string
  /** Main's decision: bound to the workspace's only declared Tower, or a restricted Worker (no Tower). */
  role: 'worker' | 'restricted'
  /** `role: 'worker'`: the Tower the Worker is bound to. */
  towerTerminalId?: string
}

/** What the renderer's `dispatchControlTowerWorkOrder` answers (src/utils/control-tower-launch.ts). */
export type PanelDispatchOutcome =
  | { via: 'host'; result: PanelDispatchResult }
  | { via: 'host'; refused: string }
  | { via: 'fallback' }

/** Refused (`FORBIDDEN`: a helper; `INVALID_ARGS`; a dispatch refusal such as `RECOVERY_PENDING`), or `false`. */
export type PanelDispatchAnswer = PanelDispatchResult | { ok: false; code: string; error: string } | boolean
