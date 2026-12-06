/**
 * T1060 (T1059 W1, D708): Settings "Codex default model" (`AppSettings.codexDefaultModel`) on the command line of
 * a codex-cli tab and a codex dispatch.
 *
 *   tab:      codex [elevated -c] <BAT MCP -c | --no-daemon> -m <model> <custom args>
 *   dispatch: codex <BAT MCP -c> -m <model> -c check_for_update_on_startup=false [-c projects trust] <custom args> <prompt>
 *
 * 🔴 Empty setting → nothing added: every command stays byte for byte what it was (codex uses its own
 * `config.toml`). Also nothing added when
 *   - the value is not a model id (`normalizeCodexModelSetting`: `/^[A-Za-z0-9][A-Za-z0-9._:-]*$/`, ≤ 128 chars;
 *     never lower-cased, no allow-list — `gpt-oss:20b`-style local tags pass, `/` does not),
 *   - it is a resume (`codex resume`: the resumed session keeps its own model, D708 decision 3),
 *   - the custom args already choose the model (`userArgsSetCodexModel`): `-m` / `--model` (`--model=x`, `-mx`),
 *     `-c` / `--config` setting `model=` (not `model_reasoning_effort=` / `model_provider=`), `-p` / `--profile`
 *     (a profile may carry its own model), `--oss` (the local provider's default model).
 *
 * `-m <model>`, not `-c model=…`: no TOML quoting, so Windows PowerShell 5.1 cannot strip anything (BUG-256). The value
 * goes through `quoteArgForShell` (an id that passes the check needs no quotes in pwsh / bash / cmd).
 *
 * Single implementation, called once in `withBatMcpLaunchArgs` (src/lib/bat-mcp-launch.ts, renderer tabs) and once
 * in `createAgentPromptCommandBuilder` (electron/terminal-command-handlers.ts, helper / panel dispatch). No electron /
 * DOM import (main, headless and renderer share it).
 *
 * T1061 (T1059 W2, D708): the Codex panel (Codex Agent SDK) takes the same setting for a **new** session.
 *   - `BAT_DEFAULT_CODEX_MODEL` is BAT's own fallback (`gpt-5.5`), the only `'gpt-5.5'` default literal:
 *     `DEFAULT_CODEX_MODEL` in electron/codex-agent-manager.ts is this constant (the main-process fallback stays).
 *   - `codexPanelModel` is the panel's model, both the UI's first value and the `startSession` model:
 *     the tab's saved `model` → the setting (new session only) → `BAT_DEFAULT_CODEX_MODEL`. A resumed session
 *     (`resumeSession`) never takes the setting (D708 decision 3). 🔴 Empty setting → `gpt-5.5`, as before T1061.
 *   - `codexPanelStartEffort`: a new session whose model does not support the starting effort is corrected once
 *     (`codexEffortForModel`, T0373) when the model list arrives, saved effort or not (T1061 Q-1 A: `addTerminal`
 *     always stores `effortLevel: 'high'`, so "no saved effort" never holds; same as `autoCorrectCodexEffort` on a
 *     model switch). Only an unsupported effort changes; a resume is never touched.
 *   - No Codex-only effort setting (D708 decision 5 A).
 */
import { quoteArgForShell, type ShellFamily } from '../utils/shell-quote'
import { CODEX_EFFORT_LEVELS, type CodexEffortLevel } from '../types'

/** The characters a model id may hold; the first one alphanumeric. */
export const CODEX_MODEL_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/

/** Longest model id taken. */
export const CODEX_MODEL_ID_MAX_LENGTH = 128

/** What the setting holds: nothing, a usable model id, or something that is not one. */
export type CodexModelSetting =
  | { kind: 'empty' }
  | { kind: 'valid'; model: string }
  | { kind: 'invalid' }

/** Reads the setting: trimmed; empty → `empty`; a model id → `valid` (as written); anything else → `invalid`. */
export function normalizeCodexModelSetting(value: unknown): CodexModelSetting {
  if (value === undefined || value === null) return { kind: 'empty' }
  if (typeof value !== 'string') return { kind: 'invalid' }
  const model = value.trim()
  if (!model) return { kind: 'empty' }
  if (model.length > CODEX_MODEL_ID_MAX_LENGTH || !CODEX_MODEL_ID_PATTERN.test(model)) return { kind: 'invalid' }
  return { kind: 'valid', model }
}

/** `-m` / `--model` (also `--model=x`, `-mx`). */
const USER_MODEL_FLAG = /(?:^|\s)(?:--model(?=[\s=]|$)|-m)/
/** A `model` key set in a `-c` / `--config` value (`-c model=x`, `-c 'model="x"'`, `--config=model=x`). */
const USER_MODEL_KEY = /(?:^|[\s"'=])model\s*=/
/** `-p` / `--profile` (also `--profile=x`, `-px`). */
const USER_PROFILE_FLAG = /(?:^|\s)(?:--profile(?=[\s=]|$)|-p)/
/** `--oss`. */
const USER_OSS_FLAG = /(?:^|\s)--oss(?=[\s=]|$)/

/** Why the custom args leave the model alone, or null when they do not choose one. */
export function userArgsCodexModelReason(extraArgs: string | null | undefined): 'user-model-arg' | 'user-profile-arg' | 'user-oss-arg' | null {
  const args = extraArgs ?? ''
  if (USER_MODEL_FLAG.test(args) || USER_MODEL_KEY.test(args)) return 'user-model-arg'
  if (USER_PROFILE_FLAG.test(args)) return 'user-profile-arg'
  if (USER_OSS_FLAG.test(args)) return 'user-oss-arg'
  return null
}

/** Whether the user's own custom args choose codex's model (then BAT adds no `-m`). */
export function userArgsSetCodexModel(extraArgs: string | null | undefined): boolean {
  return userArgsCodexModelReason(extraArgs) !== null
}

/** Why BAT did / did not add `-m` (the `[agent-command] codex model … decision=<decision>` log). */
export type CodexModelDecision =
  | 'setting'
  | 'none'
  | 'skipped(invalid)'
  | 'skipped(resume)'
  | 'skipped(user-model-arg)'
  | 'skipped(user-profile-arg)'
  | 'skipped(user-oss-arg)'

export interface CodexModelLaunchArg {
  /** `-m <quoted model>`, or null when BAT adds none. */
  arg: string | null
  decision: CodexModelDecision
  /** The model id of `arg` (a model id is not a secret; logged as is). */
  model?: string
}

/** BAT's `-m` for a codex launch with these custom args. */
export function codexModelLaunchArg(
  setting: unknown,
  extraArgs: string | null | undefined,
  shellFamily: ShellFamily,
  opts?: { resume?: boolean },
): CodexModelLaunchArg {
  const normalized = normalizeCodexModelSetting(setting)
  if (normalized.kind === 'empty') return { arg: null, decision: 'none' }
  if (normalized.kind === 'invalid') return { arg: null, decision: 'skipped(invalid)' }
  if (opts?.resume) return { arg: null, decision: 'skipped(resume)', model: normalized.model }
  const userReason = userArgsCodexModelReason(extraArgs)
  if (userReason) return { arg: null, decision: `skipped(${userReason})`, model: normalized.model }
  return { arg: `-m ${quoteArgForShell(normalized.model, shellFamily)}`, decision: 'setting', model: normalized.model }
}

/** The log line of a decision (no custom args, no token). */
export function codexModelLogLine(where: string, result: CodexModelLaunchArg): string {
  return `[agent-command] codex model ${where} decision=${result.decision}${result.model ? ` model=${result.model}` : ''}`
}

/** BAT's fallback Codex model (Codex panel, main-process `DEFAULT_CODEX_MODEL`): used when nothing else chooses one. */
export const BAT_DEFAULT_CODEX_MODEL = 'gpt-5.5'

/**
 * The Codex panel's model (T1061): the UI's first value and the model `startSession` gets.
 *   saved `model` of the tab → the setting (`normalizeCodexModelSetting`, new session only) → `BAT_DEFAULT_CODEX_MODEL`.
 * `resume: true` (the tab has a saved SDK session) → the setting is never used.
 */
export function codexPanelModel(savedModel: string | null | undefined, setting: unknown, opts?: { resume?: boolean }): string {
  if (typeof savedModel === 'string' && savedModel) return savedModel
  if (!opts?.resume) {
    const normalized = normalizeCodexModelSetting(setting)
    if (normalized.kind === 'valid') return normalized.model
  }
  return BAT_DEFAULT_CODEX_MODEL
}

/** What `codexEffortForModel` reads of a model list entry. */
export interface CodexEffortModel {
  efforts?: readonly string[]
  defaultEffort?: string
}

/**
 * T0373: effort to switch to when `current` is not supported by `model`; undefined = keep it (also when the
 * model lists no efforts). Prefers the model's defaultEffort, else the supported level closest to `medium`
 * (on a tie the lower one).
 */
export function codexEffortForModel(model: CodexEffortModel | undefined, current: string): string | undefined {
  const supported = (model?.efforts ?? []).filter(e => CODEX_EFFORT_LEVELS.includes(e as CodexEffortLevel))
  if (supported.length === 0 || supported.includes(current)) return undefined
  const fallback = model?.defaultEffort
  if (fallback && CODEX_EFFORT_LEVELS.includes(fallback as CodexEffortLevel)) return fallback
  const rank = (e: string) => CODEX_EFFORT_LEVELS.indexOf(e as CodexEffortLevel)
  const medium = rank('medium')
  return supported.reduce((best, e) => {
    const d = Math.abs(rank(e) - medium)
    const bestD = Math.abs(rank(best) - medium)
    return d < bestD || (d === bestD && rank(e) < rank(best)) ? e : best
  })
}

/**
 * T1061: the one effort correction of a new Codex panel session, made when the model list arrives.
 * undefined (no change) for a resume, or when the model supports `effort` (or lists none); otherwise
 * `codexEffortForModel`'s choice. A saved effort does not matter (T1061 Q-1 A): the tab always has one.
 */
export function codexPanelStartEffort(input: {
  resume: boolean
  model: CodexEffortModel | undefined
  effort: string
}): string | undefined {
  if (input.resume) return undefined
  return codexEffortForModel(input.model, input.effort)
}
