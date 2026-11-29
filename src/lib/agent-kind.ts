/**
 * PLAN-071 P2 / T0988 (BAT ↔ CT contract H-1, T0987; U-94: A): the runtime of a tab and its session id,
 * runtime-neutral — `agentKind` / `agentSessionId` of `terminal:whoami` / `list` / `get-state`
 * (electron/terminal-query-handlers.ts).
 *
 *   agent preset                         → agentKind
 *   `claude-cli*` / `claude-code*`       → `claude`
 *   `codex-cli` / `codex-agent*`         → `codex`
 *   `antigravity-cli`                    → `antigravity`
 *   anything else / none                 → null
 *
 * `agentSessionId`: claude = its `SessionStart` hook's `session_id` (the same value as `claudeSessionId`);
 * antigravity = the `conversationId` of the BAT agy plugin's `SessionStart` (plugins/bat-agy/); codex = null
 * (BAT has no codex hook); a null kind = null. 🔴 null never means "no session" (as `claudeSessionId`), and
 * `claudeSessionId` never holds an agy value.
 *
 * 🔴 The field names and values are a contract with CT 6.5.0 (T0987〈介面契約〉): do not rename them.
 * Shared by main / headless / renderer: no electron / DOM import.
 */

export type AgentKind = 'claude' | 'codex' | 'antigravity'

export const AGENT_KINDS: readonly AgentKind[] = ['claude', 'codex', 'antigravity']

/** T0986: the Antigravity CLI preset. */
export const ANTIGRAVITY_PRESET = 'antigravity-cli'

/** The runtime of a PTY's agent preset (table above), or null. */
export function agentKindOfPreset(preset: string | null | undefined): AgentKind | null {
  if (typeof preset !== 'string' || !preset) return null
  if (preset.startsWith('claude-cli') || preset.startsWith('claude-code')) return 'claude'
  if (preset === 'codex-cli' || preset.startsWith('codex-agent')) return 'codex'
  if (preset === ANTIGRAVITY_PRESET) return 'antigravity'
  return null
}

/** `agentSessionId` of a tab of `kind` from what BAT knows of it (claude's / agy's session id). */
export function agentSessionIdOf(kind: AgentKind | null, claudeSessionId: string | null, agySessionId: string | null): string | null {
  if (kind === 'claude') return claudeSessionId
  if (kind === 'antigravity') return agySessionId
  return null
}
