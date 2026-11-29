/**
 * BUG-239 / T0995 (U-95: A, D545): the env of the Claude Code session that started BAT is not handed on.
 *
 * When BAT runs under a claude process (`npm run dev` in claude's shell tool, BAT opened from a claude tab),
 * its env carries that session's identity: the session id, the "I am inside claude" markers, the cross-session
 * messaging socket and its token. Every tab, Terminal Server and Claude panel spawn inherited it, so a program in
 * a tab could read (or send as) the parent session, and a claude started there thought it was nested.
 *
 * The list is the identity claude sets for its own children (`Hlt` in the claude 2.1.331 binary: `CLAUDECODE`,
 * `CLAUDE_CODE_SESSION_ID`, `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_CODE_SESSION_ATTENDED`, `CLAUDE_PID`,
 * `CLAUDE_EFFORT` (the turn's effort, "exposed to hook commands and Bash"), `CLAUDE_CODE_CHILD_NOTES_DIR`), the
 * process markers `CLAUDE_CODE_ENTRYPOINT` / `CLAUDE_CODE_EXECPATH`, the messaging pair
 * `CLAUDE_CODE_MESSAGING_SOCKET` / `CLAUDE_CODE_MESSAGING_TOKEN`, and `CLAUDE_PLUGIN_DATA` (set by claude only for
 * a plugin's hooks / MCP servers / monitors: the data folder of the plugin that ran the command).
 * 🔴 User settings stay (`CLAUDE_CODE_OAUTH_TOKEN`, `CLAUDE_CODE_GIT_BASH_PATH`, `CLAUDE_CODE_USE_*`,
 * `CLAUDE_CONFIG_DIR`, `CLAUDE_CODE_PLUGIN_CACHE_DIR`, …): only the names below are dropped, never a prefix.
 * BAT's own `CLAUDE_CODE_NO_FLICKER` is set after the inherited env and is unaffected.
 *
 * Only inherited values are dropped: a tab's own env (workspace / global env vars, helper env) is laid on top
 * afterwards and still wins. One list for the main process (`PtyManager.buildPtyEnv` via `dropInheritedEnv`,
 * the Terminal Server fork / PTY holder spawn env, the Claude panel `sdkSpawnEnv`), the Terminal Server
 * (`buildServerPtyEnv`) and headless (`isHeadlessScrubbedEnvKey`). No electron import. Logs: names and count only.
 */

export const CLAUDE_SESSION_IDENTITY_ENV_KEYS = [
  'CLAUDECODE',
  'CLAUDE_CODE_SESSION_ID',
  'CLAUDE_CODE_ENTRYPOINT',
  'CLAUDE_CODE_EXECPATH',
  'CLAUDE_CODE_CHILD_SESSION',
  'CLAUDE_CODE_CHILD_NOTES_DIR',
  'CLAUDE_CODE_SESSION_ATTENDED',
  'CLAUDE_CODE_MESSAGING_SOCKET',
  'CLAUDE_CODE_MESSAGING_TOKEN',
  'CLAUDE_PID',
  'CLAUDE_EFFORT',
  'CLAUDE_PLUGIN_DATA',
] as const

const IDENTITY_KEYS: ReadonlySet<string> = new Set(CLAUDE_SESSION_IDENTITY_ENV_KEYS)

/** True for a name of the list; case-insensitive (Windows env names are). */
export function isClaudeSessionIdentityEnvKey(key: string): boolean {
  return IDENTITY_KEYS.has(key.toUpperCase())
}

/** `env` without the list (a new object; `env` is not changed) and the names that were dropped, in env order. */
export function withoutClaudeSessionIdentityEnv<V>(env: Record<string, V>): { env: Record<string, V>; dropped: string[] } {
  const kept: Record<string, V> = {}
  const dropped: string[] = []
  for (const [key, value] of Object.entries(env)) {
    if (isClaudeSessionIdentityEnvKey(key)) dropped.push(key)
    else kept[key] = value
  }
  return { env: kept, dropped }
}

/** One log line for `dropped` names (names and count, never a value); null when nothing was dropped. */
export function claudeSessionEnvDropLine(where: string, dropped: readonly string[]): string | null {
  if (dropped.length === 0) return null
  return `[pty-env] ${where}: left out ${dropped.length} inherited Claude session variable(s) (BUG-239): ${[...dropped].sort().join(', ')}`
}
