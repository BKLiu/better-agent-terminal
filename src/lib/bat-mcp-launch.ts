/**
 * PLAN-047 M1 / T0584: renderer side of the `bat` MCP injection. The host that runs the tab
 * (`agent:bat-mcp-launch-args`, proxied for a remote window, electron/bat-mcp-launch.ts) decides
 * and builds the args; they go right after the base command, before the custom args.
 * Only claude-cli / claude-cli-worktree / codex-cli ask. Any failure (a server older than T0584
 * has no handler) leaves the command as it was.
 * T0590: the args include claude's `blocked` hooks; `terminalId` lets the host record the tab's
 * `blockedDetection` (a server before T0590 ignores the extra argument).
 * T0641: `sessionName` (claude only, `claudeSessionName`) → `--name=`, decided by the host (a server
 * before T0641 ignores it).
 * T0651: a codex tab the host gives no MCP args may get `--no-daemon` instead (same string, same place).
 * T1060: a codex-cli tab gets Settings "Codex default model" as `-m <model>` after the BAT MCP args
 * (`codexModelLaunchArg`, src/lib/codex-model-args.ts) — also when the MCP args are unavailable (the
 * model is this window's setting, not the host's). Empty setting → nothing; `opts.resume` (codex
 * `resume`, `resumeCodexCliTab`) → nothing.
 */
import { detectShellFamily } from '../utils/shell-quote'
import { settingsStore } from '../stores/settings-store'
import { codexModelLaunchArg, codexModelLogLine } from './codex-model-args'

const BAT_MCP_AGENTS: ReadonlySet<string> = new Set(['claude-cli', 'claude-cli-worktree', 'codex-cli'])

/** T1060: `command` + `-m <model>` for a codex-cli tab when Settings "Codex default model" applies. */
function withCodexDefaultModel(command: string, shell: string | undefined, extraArgs: string | undefined, resume: boolean): string {
  try {
    const model = codexModelLaunchArg(settingsStore.getSettings().codexDefaultModel, extraArgs, detectShellFamily(shell ?? ''), { resume })
    window.electronAPI?.debug?.log(codexModelLogLine('tab', model))
    return model.arg ? `${command} ${model.arg}` : command
  } catch {
    return command
  }
}

/** `baseCommand` + the `bat` MCP args for `agentId` (or `baseCommand` unchanged). */
export async function withBatMcpLaunchArgs(
  baseCommand: string,
  agentId: string | undefined,
  shell: string | undefined,
  extraArgs: string | undefined,
  terminalId?: string,
  sessionName?: string,
  opts?: { resume?: boolean },
): Promise<string> {
  if (!agentId || !BAT_MCP_AGENTS.has(agentId)) return baseCommand
  let command = baseCommand
  try {
    const args = await window.electronAPI.agent?.batMcpLaunchArgs?.(agentId, detectShellFamily(shell ?? ''), extraArgs, terminalId, ...(sessionName ? [sessionName] : []))
    if (typeof args === 'string' && args) command = `${baseCommand} ${args}`
  } catch (err) {
    window.electronAPI?.debug?.log(`[bat-mcp] agent=${agentId}: launch args unavailable (${err instanceof Error ? err.message : String(err)})`)
  }
  return agentId === 'codex-cli' ? withCodexDefaultModel(command, shell, extraArgs, Boolean(opts?.resume)) : command
}
