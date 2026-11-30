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
 * BUG-256 / T1037: when the dispatch shell is Windows PowerShell 5.1 (`windowsPowerShell`, decided by the
 * caller from the shell `resolveDispatchShell` resolved, `isWindowsPowerShell`), the JSON is written for
 * 5.1's native argument passing (`agyTrustSettingsArgForWindowsPowerShell`); every other shell
 * (pwsh 7, cmd, POSIX) gets the T0992 command unchanged.
 *
 * Not added: `--name` (agy has none), BAT MCP args (agy's MCP is the plugin, P2), and in yolo
 * mode `--dangerously-skip-permissions` (U-92: A — permission flags come only from the custom args).
 *
 * The single implementation, shared by the helper dispatch (`createAgentPromptCommandBuilder`,
 * electron/terminal-command-handlers.ts) and the panel's one-click dispatch
 * (`resolveControlTowerWorkOrderCommand`, src/utils/control-tower-launch.ts). No electron / DOM import.
 */
import { escapeQuotesForWindowsPowerShellNativeArg, quoteArgForShell, type ShellFamily } from '../utils/shell-quote'

/** Why BAT did / did not add its trust arg (the `[agent-command] agy trust … trusted=<decision>` log). */
export type AgyTrustDecision = 'cwd' | 'skipped(user-settings-arg)' | 'skipped(no-cwd)'

/** The trust JSON for `cwd`: one item, `\` → `/` (agy treats them the same, T0987; one escape level less). */
export function agyTrustSettingsJson(cwd: string): string {
  return JSON.stringify({ trustedWorkspaces: [cwd.replace(/\\/g, '/')] })
}

/** Whitespace (only inside strings in `JSON.stringify` output), plus U+0085 (NEL), which .NET also counts. */
const JSON_WHITESPACE = /[\s\x85]/g

/**
 * BUG-256 / T1037: the trust JSON as Windows PowerShell 5.1 must see it to hand agy the exact JSON.
 * 5.1 passes a native argument as it is (no `"` escaping; T1037 measured 5.1.28000:
 * `'{"trustedWorkspaces":["D:/x"]}'` arrives as `{trustedWorkspaces:[D:/x]}`), and wraps it in `"`
 * only when it sees whitespace outside what it counts as quotes — an escaped `\"` counts, so a path
 * with a space would split into two arguments. So:
 *   1. each whitespace character inside the JSON strings → a JSON backslash-u escape (`\u` + 4 hex
 *      digits; same JSON value, no whitespace left, so 5.1 adds no quotes)
 *   2. each `"` → `\"` (Windows command-line rules, `escapeQuotesForWindowsPowerShellNativeArg`)
 * The result is then single-quoted for the shell (`quoteArgForShell(…, 'pwsh')`). 🔴 Never for pwsh 7.3+:
 * it escapes `"` itself and the backslashes would reach agy.
 */
export function agyTrustSettingsArgForWindowsPowerShell(cwd: string): string {
  const json = agyTrustSettingsJson(cwd)
    .replace(JSON_WHITESPACE, (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'))
  return escapeQuotesForWindowsPowerShellNativeArg(json)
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

/**
 * BAT's trust arg for a dispatch spawned in `cwd`. `windowsPowerShell` (BUG-256 / T1037): the shell is
 * Windows PowerShell 5.1 — honoured only for the `pwsh` family; absent / false → the T0992 arg.
 */
export function agyTrustArg(
  cwd: string | null | undefined,
  extraArgs: string | null | undefined,
  shellFamily: ShellFamily,
  windowsPowerShell?: boolean,
): AgyTrustArg {
  if (userArgsSetAgySettings(extraArgs)) return { arg: null, decision: 'skipped(user-settings-arg)' }
  if (typeof cwd !== 'string' || !cwd.trim()) return { arg: null, decision: 'skipped(no-cwd)' }
  const value = windowsPowerShell === true && shellFamily === 'pwsh'
    ? agyTrustSettingsArgForWindowsPowerShell(cwd)
    : agyTrustSettingsJson(cwd)
  return { arg: `--settings ${quoteArgForShell(value, shellFamily)}`, decision: 'cwd' }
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
  /**
   * BUG-256 / T1037: the dispatch shell is Windows PowerShell 5.1 (`isWindowsPowerShell` of the shell
   * `resolveDispatchShell` resolved). Only changes the trust arg, only for the `pwsh` family.
   */
  windowsPowerShell?: boolean
}

export interface AgyPromptCommand {
  command: string
  trust: AgyTrustDecision
}

/** `agy [--settings <JSON>] [<custom args>] -i <prompt>` (H-6 order). */
export function buildAgyPromptCommand(input: AgyPromptCommandInput): AgyPromptCommand {
  const trust = agyTrustArg(input.cwd, input.extraArgs, input.shellFamily, input.windowsPowerShell)
  const parts = [input.baseCommand.trim()]
  if (trust.arg) parts.push(trust.arg)
  const args = (input.extraArgs ?? '').trim()
  if (args) parts.push(args)
  parts.push('-i', quoteArgForShell(input.prompt, input.shellFamily))
  return { command: parts.join(' '), trust: trust.decision }
}
