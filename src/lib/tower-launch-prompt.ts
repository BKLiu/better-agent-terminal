/**
 * T0944 / D421: a tab opened by "Open Claude as Tower" (`launchRole: 'tower'`, T0644) starts claude
 * with `/control-tower` as its prompt — a launch argument, never typed into claude afterwards.
 *
 *   - added (`tower`): every launch of a NEW claude session of a tower tab — the new tab, ⏻ restart,
 *     and a tab BAT restores whose PTY is gone (all three go through `startClaudeCliPty` without `resume`)
 *   - not added:
 *       `not-tower` — any other tab (plain Claude CLI, worktree, …): its command is unchanged
 *       `resume`    — the one-click resume of an interrupted tab (T0766: a resume carries no prompt)
 *       `user-args` — the custom args already resume / continue / pick a session
 *                     (`userArgsSetClaudeResume`, the same detection `claudeResumeArgs` uses)
 *   A restored tab whose PTY still runs gets no launch command at all (T0403, `createPtyThenLaunch`).
 *
 * Position and quoting follow the helper dispatch (`createAgentPromptCommandBuilder`,
 * electron/terminal-command-handlers.ts): the prompt is the last argument, after the custom args,
 * through `quoteArgForShell`. The string is fixed (the claude skill name, also with the CT plugin, T0710).
 *
 * T0946 / BUG-228: in a Windows Git Bash (MSYS) tab the shell rewrites `/control-tower` into
 * `C:/Program Files/Git/control-tower` when it runs claude.exe; `towerLaunchCommandPrefix` gives the
 * assignment that goes in front of the launch command so the prompt arrives unchanged
 * (`msysArgConvExclusionPrefix`, src/utils/shell-quote.ts). pwsh / cmd / macOS / Linux / WSL: none.
 *
 * PLAN-071 P4 / T0993 (D558): "Open Antigravity as Tower" — an `antigravity-cli` tab with the same
 * `launchRole: 'tower'`. agy takes no positional prompt (exit 2): `agent: 'antigravity'` gives
 * `-i "/control-tower"` (the quoted prompt after `-i`, last, after the custom args), and the custom args that
 * already pick a conversation are agy's (`userArgsSetAgyResume`: `--conversation` / `-r` / `--resume` / `-c` /
 * `--continue`). The rest — when it is added, the Git Bash prefix — is the claude rule. `agyTowerLaunchCommand`
 * applies it to an agy tab's launch command (src/components/WorkspaceView.tsx: new tab, ⏻ restart, a
 * restored tab whose PTY is gone). Without `agent` (claude) every result is byte-for-byte as before.
 *
 * Pure: no electron / DOM import. `startClaudeCliPty` (src/components/WorkspaceView.tsx) only wires it.
 */
import { msysArgConvExclusionPrefix, quoteArgForShell, type ShellFamily } from '../utils/shell-quote'
import { userArgsSetClaudeResume } from './claude-resume-args'
import { userArgsSetAgyResume } from './agy-resume-args'

/** The prompt a tower tab's new claude session starts with. */
export const TOWER_LAUNCH_PROMPT = '/control-tower'

export type TowerLaunchPromptReason = 'tower' | 'not-tower' | 'resume' | 'user-args'

export interface TowerLaunchPromptDecision {
  /** The quoted argument that goes last on the claude command line; null = nothing added. */
  arg: string | null
  reason: TowerLaunchPromptReason
}

export interface TowerLaunchPromptInput {
  /** The tab's `TerminalInstance.launchRole`. */
  launchRole: 'tower' | undefined | null
  /** This launch resumes a session (`startClaudeCliPty`'s `resume`). */
  resume: boolean
  /** The tab's effective custom args (`getEffectiveAgentArgs`). */
  customArgs: string | undefined | null
  shellFamily: ShellFamily
  /** T0993: the tab's agent — `antigravity` for an `antigravity-cli` tab; absent = claude. */
  agent?: 'claude' | 'antigravity'
}

/** T0993: agy's flag for the first message (it takes no positional prompt). */
export const AGY_PROMPT_FLAG = '-i'

/** Whether this claude (T0993: or agy) launch gets `/control-tower`, and the argument to append. */
export function towerLaunchPrompt(input: TowerLaunchPromptInput): TowerLaunchPromptDecision {
  if (input.launchRole !== 'tower') return { arg: null, reason: 'not-tower' }
  if (input.resume) return { arg: null, reason: 'resume' }
  const agy = input.agent === 'antigravity'
  if (agy ? userArgsSetAgyResume(input.customArgs) : userArgsSetClaudeResume(input.customArgs)) return { arg: null, reason: 'user-args' }
  const quoted = quoteArgForShell(TOWER_LAUNCH_PROMPT, input.shellFamily)
  return { arg: agy ? `${AGY_PROMPT_FLAG} ${quoted}` : quoted, reason: 'tower' }
}

/**
 * T0946 / BUG-228: what goes in front of a tower tab's launch command so a Git Bash (MSYS) shell
 * passes `/control-tower` to claude unchanged; null when no prompt was added or the tab's shell
 * (`shellPath`, the path the PTY is spawned with) is not an MSYS shell — the command is then
 * byte-for-byte as before.
 */
export function towerLaunchCommandPrefix(decision: TowerLaunchPromptDecision, shellPath: string | null | undefined): string | null {
  if (!decision.arg) return null
  return msysArgConvExclusionPrefix(TOWER_LAUNCH_PROMPT, shellPath)
}

/**
 * PLAN-071 P4 / T0993: an `antigravity-cli` tab's launch command (`command`: agy with BAT's args and the custom
 * args, as built today) with a tower tab's `-i "/control-tower"` appended and, in a Git Bash (MSYS) tab, the
 * assignment in front. `decision.arg` null (not a tower tab, resume, the custom args pick a conversation) →
 * `command` unchanged.
 */
export function agyTowerLaunchCommand(command: string, decision: TowerLaunchPromptDecision, shellPath: string | null | undefined): string {
  if (!decision.arg) return command
  const prefix = towerLaunchCommandPrefix(decision, shellPath)
  return [prefix, command, decision.arg].filter((part): part is string => !!part).join(' ')
}
