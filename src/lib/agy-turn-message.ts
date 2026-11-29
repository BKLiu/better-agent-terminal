/**
 * PLAN-071 P4 / T0993 (U-87: A, D536): the turn card of a contract-2 agy Tower tab. agy's OSC 7501
 * `state=done:app=antigravity:msg=<base64>` carries the turn's last assistant message (T0985 T3 / T7 / T10;
 * a long one is cut by agy to its first part — shown as it is). The Tower turn cards (electron/tower-cards.ts)
 * get it the way they get claude's `Stop` hook `last_assistant_message`.
 *
 * 🔴 Only PtyManager calls this, and only for a tab whose agent kind is `antigravity` and whose Tower state is
 * `match` (`towerContractStatus`): every other tab's `msg` — codex, claude, an agy Worker or a non-contract-2
 * agy tab, any `blocked` — is never read (src/lib/codex-terminal-state.ts `agyDoneMessages`), decoded, kept or
 * logged.
 *
 * Duplicates (`AgyTurnMessageGate`): agy sends every sequence twice, and after a turn each key typed into its
 * input box sends `done` → `idle` again with the same message (T0985 T5). One card per turn: a `done` counts
 * when a `working` came since the last card, or its message differs from that card's (a hash of it, never the
 * text, is kept per tab; cleared when the PTY ends).
 *
 * Pure: no electron / DOM / Node import (`atob` and `TextDecoder` are globals in Node and the browser).
 */

/** A base64 `msg` longer than this is not decoded (the OSC payload itself is at most 4096, T0811). */
export const AGY_TURN_MESSAGE_MAX_BASE64 = 8192

const BASE64_RE = /^[A-Za-z0-9+/_-]*={0,2}$/

/**
 * The text of agy's base64 `msg` (UTF-8; `-` / `_` accepted for `+` / `/`), or null when it is not base64 /
 * too long / empty / not UTF-8.
 */
export function decodeAgyTurnMessage(raw: string): string | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > AGY_TURN_MESSAGE_MAX_BASE64 || !BASE64_RE.test(raw)) return null
  const standard = raw.replace(/-/g, '+').replace(/_/g, '/')
  const padded = standard.length % 4 === 0 ? standard : standard + '='.repeat(4 - (standard.length % 4))
  if (padded.length % 4 !== 0 || /=[^=]/.test(padded)) return null
  let binary: string
  try {
    binary = atob(padded)
  } catch {
    return null
  }
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
  return text.trim() === '' ? null : text
}

/** FNV-1a (32-bit) of `text` — the per-tab duplicate key (the text itself is never kept here). */
function hashText(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return `${text.length}:${h.toString(16)}`
}

/** One card per agy turn (file comment). */
export class AgyTurnMessageGate {
  private readonly tabs = new Map<string, { workingSince: boolean; lastKey?: string }>()

  /** An agy record of PTY `id` (any state): `working` starts a turn. */
  noteState(id: string, state: string): void {
    if (state !== 'working') return
    const tab = this.tabs.get(id)
    if (tab) tab.workingSince = true
    else this.tabs.set(id, { workingSince: true })
  }

  /** Whether the `done` message `text` of PTY `id` makes a card (and remembers it when it does). */
  accept(id: string, text: string): boolean {
    const key = hashText(text)
    const tab = this.tabs.get(id)
    if (tab && !tab.workingSince && tab.lastKey === key) return false
    this.tabs.set(id, { workingSince: false, lastKey: key })
    return true
  }

  /** The PTY ended / restarted. */
  clear(id: string): void {
    this.tabs.delete(id)
  }

  dispose(): void {
    this.tabs.clear()
  }
}
