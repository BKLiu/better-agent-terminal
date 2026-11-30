/**
 * BUG-257 / T1038 (U-124: A, D666): the trust override a CT Worker dispatch gives codex for the cwd its PTY
 * is spawned in, so the Worker does not stop at codex's first-run "Trust this folder?" screen. Codex writes
 * nothing on that screen (no OSC 7501, no other OSC: T0619, T1038), so BAT could only see it as "not started"
 * (`--wait-started` exit 8).
 *
 *   codex <BAT MCP -c> -c check_for_update_on_startup=false -c 'projects={'<spawn cwd>'={trust_level='trusted'}}' <custom args> <prompt>
 *
 * Same decision as agy's H-6 (`src/lib/agy-dispatch-command.ts`): one item = the exact spawn cwd (a worktree
 * dispatch: the prepared worktree cwd), command line only — nothing is written to the user's codex config.
 *
 * 🔴 An inline table (`projects={…}`), never the dotted key `projects.<path>.trust_level`: codex splits an
 * override key on every `.`, so a path with a dot (BAT's `.bat-worktrees`) breaks the dotted form (T1038).
 * The override replaces codex's whole `projects` table for that one session (the spawn cwd is the only path
 * it looks up there at start).
 * 🔴 TOML literal strings (`'…'`), like BAT MCP's `-c` (`tomlString`, electron/bat-mcp-launch.ts): no `"` in the
 * argument, so PowerShell 5.1 cannot strip them on the way to codex. A path holding `'` (or a control
 * character) falls back to a basic string.
 * 🔴 A Windows drive / UNC path is passed with `\`: codex 0.172.0 does not match `C:/…` to the trusted
 * `C:\…` (T1038 measured; the case does not matter).
 *
 * Not added: when the custom args already set `projects` (`userArgsSetCodexProjects`), with no cwd, for a
 * resume (`codex resume`), or for a manual codex tab (renderer launch). No yolo / sandbox / approval flag.
 *
 * The single implementation, used by `createAgentPromptCommandBuilder` (electron/terminal-command-handlers.ts:
 * the helper dispatch and the panel's one-click dispatch). No electron / DOM import.
 */
import { quoteArgForShell, type ShellFamily } from '../utils/shell-quote'

/** Why BAT did / did not add its trust override (the `[agent-command] codex trust … trusted=<decision>` log). */
export type CodexTrustDecision = 'cwd' | 'skipped(user-projects-arg)' | 'skipped(no-cwd)'

/** A Windows drive (`C:\`, `C:/`) or UNC (`\\`, `//`) path. */
const WINDOWS_PATH = /^(?:[A-Za-z]:[\\/]|[\\/]{2}[^\\/])/

/** The path codex compares: a Windows path with `\` (codex does not match `/` there), anything else unchanged. */
export function codexTrustPath(cwd: string): string {
  return WINDOWS_PATH.test(cwd) ? cwd.replace(/\//g, '\\') : cwd
}

/** A TOML string: literal (`'…'`) unless the value holds `'` or a control character (= `tomlString`, electron/bat-mcp-launch.ts). */
export function codexTomlString(value: string): string {
  // eslint-disable-next-line no-control-regex
  if (!/['\u0000-\u001f\u007f]/.test(value)) return `'${value}'`
  // eslint-disable-next-line no-control-regex
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\u0000-\u001f\u007f]/g, ch => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`)}"`
}

/** The `-c` value (before shell quoting): `projects={'<cwd>'={trust_level='trusted'}}`. */
export function codexTrustOverride(cwd: string): string {
  return `projects={${codexTomlString(codexTrustPath(cwd))}={trust_level='trusted'}}`
}

/** A `projects` key in the custom args (`-c projects.…`, `-c 'projects={…}'`, `--config=projects…`). */
const USER_PROJECTS_KEY = /(?:^|[\s"'=])projects\s*[.=]/

/** Whether the user's own custom args set codex's `projects` (then BAT adds no trust override). */
export function userArgsSetCodexProjects(extraArgs: string | null | undefined): boolean {
  return USER_PROJECTS_KEY.test(extraArgs ?? '')
}

export interface CodexTrustArg {
  /** `-c <quoted override>`, or null when BAT adds none. */
  arg: string | null
  decision: CodexTrustDecision
}

/** BAT's trust override for a codex dispatch spawned in `cwd`. */
export function codexTrustArg(cwd: string | null | undefined, extraArgs: string | null | undefined, shellFamily: ShellFamily): CodexTrustArg {
  if (userArgsSetCodexProjects(extraArgs)) return { arg: null, decision: 'skipped(user-projects-arg)' }
  if (typeof cwd !== 'string' || !cwd.trim()) return { arg: null, decision: 'skipped(no-cwd)' }
  return { arg: `-c ${quoteArgForShell(codexTrustOverride(cwd.trim()), shellFamily)}`, decision: 'cwd' }
}

export interface CodexPromptCommand {
  command: string
  trust: CodexTrustDecision
}

/**
 * The codex dispatch command for `cwd`: `<launch> [-c <trust>] [<custom args>] <quoted prompt>`.
 * `launch` = the codex command with BAT's args (MCP `-c`, `check_for_update_on_startup`), before the custom args.
 */
export function buildCodexPromptCommand(input: {
  launch: string
  cwd: string | null | undefined
  extraArgs: string | null | undefined
  prompt: string
  shellFamily: ShellFamily
}): CodexPromptCommand {
  const trust = codexTrustArg(input.cwd, input.extraArgs, input.shellFamily)
  const parts = [input.launch.trim()]
  if (trust.arg) parts.push(trust.arg)
  const args = (input.extraArgs ?? '').trim()
  if (args) parts.push(args)
  parts.push(quoteArgForShell(input.prompt, input.shellFamily))
  return { command: parts.join(' '), trust: trust.decision }
}
