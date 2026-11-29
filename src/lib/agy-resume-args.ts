/**
 * PLAN-071 P2 / T0988: the resume argument BAT adds when it resumes an Antigravity CLI (`agy`) tab the
 * Terminal Server recovery (or an upgrade) interrupted (electron/interrupted-agents.ts), next to
 * `claudeResumeArgs` / `codexResumeArgs`.
 *
 *   - conversation id known (a UUID: the BAT agy plugin's `SessionStart` `conversationId`) →
 *     `--conversation=<id>` (`session`)
 *   - not known (no plugin, a tab opened before the plugin was installed) → `-c` (`continue`: agy's most
 *     recent conversation of this workspace, T0985 §3)
 *   - the custom args already pick a conversation (`--conversation` / `-r` / `--resume` / `-c` /
 *     `--continue`) → nothing added (`none`, reason `user-args`): theirs decide
 *
 * 🔴 Always the `=` form (agy prints `agy --conversation=<id>` itself when it ends, T0985 T2). No session
 * id is guessed from agy's own files (`~/.gemini/antigravity-cli/conversations`), nothing resumes on its own
 * and no prompt is added (T0766 / T0767, D211).
 *
 * Shared by Electron main and the renderer: no electron / DOM import.
 */

/** A conversation id as accepted (the claude session id grammar, `CLAUDE_SESSION_ID_PATTERN`). */
export const AGY_CONVERSATION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type AgyResumeMode = 'session' | 'continue' | 'none'

export interface AgyResumeArgsDecision {
  mode: AgyResumeMode
  /** What goes after BAT's args, before the custom args; null for `none`. */
  arg: string | null
  /** Why `none`. */
  reason?: 'user-args'
}

/** Whether the user's own agy args already pick a conversation. */
export function userArgsSetAgyResume(extraArgs: string | undefined | null): boolean {
  return /(^|\s)(--(conversation|resume|continue)(\s|=|$)|-[rc](\s|=|$))/.test(extraArgs ?? '')
}

/** The resume argument for a conversation id (null = unknown) and the tab's custom args. */
export function agyResumeArgs(conversationId: string | null | undefined, extraArgs: string | undefined | null): AgyResumeArgsDecision {
  if (userArgsSetAgyResume(extraArgs)) return { mode: 'none', arg: null, reason: 'user-args' }
  if (conversationId && AGY_CONVERSATION_ID_PATTERN.test(conversationId)) return { mode: 'session', arg: `--conversation=${conversationId}` }
  return { mode: 'continue', arg: '-c' }
}
