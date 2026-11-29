/**
 * PLAN-071 P3 / T0992 (contract H-6 / H-7 / H-9 (c), T0987): the command a CT Worker dispatch
 * launches for an agy (`antigravity-cli`) tab —
 *
 *   agy --settings '{"trustedWorkspaces":["<spawn cwd>"]}' <custom args> -i '/ct-exec T####'
 *
 *   1. the base command (`agy`, the preset's `defaultCommand`)
 *   2. BAT's trust arg: `--settings <JSON>`, the JSON always `{"trustedWorkspaces":["<spawn cwd>"]}`
 *      with one item = the cwd the PTY is spawned in (worktree dispatch: the prepared worktree
 *      cwd, H-7), `/`-separated, `JSON.stringify` then `quoteArgForShell` for the dispatch shell.
 *      Command line only — nothing is written to any file (U-86: A).
 *   3. the effective custom args of `antigravity-cli` (workspace / Settings)
 *   4. `-i <prompt>` (agy takes no positional prompt: an unknown argument is exit 2)
 *
 * 🔴 When the custom args already have a `--settings` token (`--settings` or `--settings=…`), BAT
 * adds no trust arg (U-91: A): agy keeps only the last `--settings`, replacing the whole object
 * (T0987), so the two cannot both apply. The Worker then sees agy's trust dialog (`blocked` /
 * `permission`).
 *
 * Not added: `--name` (agy has none), BAT MCP args (agy's MCP is the plugin, P2), and in yolo
 * mode `--dangerously-skip-permissions` (U-92: A — permission flags come only from the custom args).
 *
 * The single implementation, shared by the helper dispatch (`createAgentPromptCommandBuilder`,
 * electron/terminal-command-handlers.ts) and the panel's one-click dispatch
 * (`resolveControlTowerWorkOrderCommand`, src/utils/control-tower-launch.ts). No electron / DOM import.
 */
import { quoteArgForShell, type ShellFamily } from '../utils/shell-quote'

/** Why BAT did / did not add its trust arg (the `[agent-command] agy trust … trusted=<decision>` log). */
export type AgyTrustDecision = 'cwd' | 'skipped(user-settings-arg)' | 'skipped(no-cwd)'

/** The trust JSON for `cwd`: one item, `\` → `/` (agy treats them the same, T0987; one escape level less). */
export function agyTrustSettingsJson(cwd: string): string {
  return JSON.stringify({ trustedWorkspaces: [cwd.replace(/\\/g, '/')] })
}

/** A `--settings` / `--settings=…` token in the custom args (an optional leading quote is allowed). */
const USER_SETTINGS_TOKEN = /(?:^|\s)["']?--settings(?=$|[\s="'])/

/** Whether the user's own custom args set `--settings` (then BAT adds no trust arg, U-91: A). */
export function userArgsSetAgySettings(extraArgs: string | null | undefined): boolean {
  return USER_SETTINGS_TOKEN.test(extraArgs ?? '')
}

export interface AgyTrustArg {
  /** `--settings <quoted JSON>`, or null when BAT adds none. */
  arg: string | null
  decision: AgyTrustDecision
}

/** BAT's trust arg for a dispatch spawned in `cwd`. */
export function agyTrustArg(cwd: string | null | undefined, extraArgs: string | null | undefined, shellFamily: ShellFamily): AgyTrustArg {
  if (userArgsSetAgySettings(extraArgs)) return { arg: null, decision: 'skipped(user-settings-arg)' }
  if (typeof cwd !== 'string' || !cwd.trim()) return { arg: null, decision: 'skipped(no-cwd)' }
  return { arg: `--settings ${quoteArgForShell(agyTrustSettingsJson(cwd), shellFamily)}`, decision: 'cwd' }
}

export interface AgyPromptCommandInput {
  /** `agy` (or the registry's launch command for `antigravity-cli`). */
  baseCommand: string
  /** The cwd the PTY is spawned in (worktree dispatch: the prepared cwd). */
  cwd: string | null | undefined
  /** The effective custom args of `antigravity-cli`. */
  extraArgs: string | null | undefined
  /** `/ct-exec T####` / `/ct-done T####` (or a raw helper `--prompt`). */
  prompt: string
  shellFamily: ShellFamily
}

export interface AgyPromptCommand {
  command: string
  trust: AgyTrustDecision
}

/** `agy [--settings <JSON>] [<custom args>] -i <prompt>` (H-6 order). */
export function buildAgyPromptCommand(input: AgyPromptCommandInput): AgyPromptCommand {
  const trust = agyTrustArg(input.cwd, input.extraArgs, input.shellFamily)
  const parts = [input.baseCommand.trim()]
  if (trust.arg) parts.push(trust.arg)
  const args = (input.extraArgs ?? '').trim()
  if (args) parts.push(args)
  parts.push('-i', quoteArgForShell(input.prompt, input.shellFamily))
  return { command: parts.join(' '), trust: trust.decision }
}
