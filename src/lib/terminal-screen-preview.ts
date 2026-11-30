/**
 * T1013 (BUG-247, D607): the thumbnail preview of an Antigravity CLI (agy) tab is read from the tab's
 * own xterm screen instead of being rebuilt from the PTY output.
 *
 * agy redraws the same rows of its main screen in place (`CSI row;1 H` + text + `\r\n`, 2–4 frames per
 * 150 ms flush in T1013's recording). `outputPreview` only appends: every frame's rows became new preview
 * lines, so the preview held two or three copies of the status lines and spinner lines that were no longer
 * on screen; a flush starting while the cursor sat on another row glued two rows together. Fixing that
 * from the output alone needs a row → line map kept across flushes (a terminal model). The tab's xterm
 * already is that model, so for agy tabs only the preview is its last PREVIEW_LINES non-blank visible rows.
 *
 * Every other tab keeps `outputPreview` unchanged (src/lib/thumbnail-preview.ts). No `electron` / DOM
 * import; read-only: nothing here writes to an xterm, to a PTY, or touches the output path.
 */
import { PREVIEW_LINES, capPreviewLine, stripAnsi } from './thumbnail-preview'

/** The preset whose tabs show their screen (agy, PLAN-071). Only this one. */
export const SCREEN_PREVIEW_PRESET = 'antigravity-cli'

/** The part of an xterm `Terminal` this module reads (a real `Terminal` satisfies it). */
export interface ScreenPreviewTerminal {
  readonly rows: number
  readonly buffer: {
    readonly active: {
      readonly viewportY: number
      getLine(y: number): { translateToString(trimRight?: boolean): string } | undefined
    }
  }
  /** xterm >= 5.3: fires after written data has been parsed. */
  onWriteParsed?(listener: () => void): { dispose(): void }
}

/** True only for the agy preset; every other tab (and a tab without a preset) uses `outputPreview`. */
export function usesScreenPreview(agentPreset: string | undefined | null): boolean {
  return agentPreset === SCREEN_PREVIEW_PRESET
}

/**
 * T1017: the preset `usesScreenPreview` is asked about for a tab — the tab's own `agentPreset`, else
 * `previewAgentPreset`: the preset main recorded on the PTY of a helper-created tab (a Tower's
 * `bat-terminal.mjs --agent agy` Worker), which has no `agentPreset` in the store (T0698 Q-1). That field
 * is never saved and read nowhere else (restore, ⏻ restart, launch commands, titles keep ignoring it).
 */
export function screenPreviewPresetOf(terminal: { agentPreset?: string; previewAgentPreset?: string } | undefined): string | undefined {
  return terminal?.agentPreset || terminal?.previewAgentPreset
}

/**
 * T1017: what main adds to `terminal:created-externally` as `ptyAgentPreset` for the PTY's recorded
 * preset (`createWithCommand`'s `agentPreset`): the agy preset only, so every other tab's event payload
 * stays as before.
 */
export function createdExternallyPreviewPreset(agentPreset: string | undefined): string | undefined {
  return usesScreenPreview(agentPreset) ? agentPreset : undefined
}

/**
 * The last PREVIEW_LINES non-blank rows of the visible screen (the viewport's `rows` rows, top to
 * bottom), each capped like an output preview line. The characters `stripAnsi` filters out of every
 * preview (Powerline / Nerd Font icons, braille, box drawing) are filtered here too, so a separator row of
 * `─` counts as blank, the same as in `outputPreview`.
 */
export function screenPreview(term: ScreenPreviewTerminal): string {
  const buffer = term.buffer.active
  const rows: string[] = []
  for (let y = 0; y < term.rows; y++) {
    const text = stripAnsi(buffer.getLine(buffer.viewportY + y)?.translateToString(true) ?? '').trimEnd()
    if (text.trim() !== '') rows.push(text)
  }
  return rows.slice(-PREVIEW_LINES).map(capPreviewLine).join('\n')
}

const screens = new Map<string, ScreenPreviewTerminal>()
/** One pending "re-read after the next parse" per tab (see refreshScreenPreview). */
const pendingParse = new Map<string, { dispose(): void }>()

function dropPendingParse(id: string): void {
  pendingParse.get(id)?.dispose()
  pendingParse.delete(id)
}

/**
 * Called by TerminalPanel for its xterm (every tab; only agy tabs are read). Returns the unregister
 * function, which TerminalPanel calls before disposing the terminal. A newer registration for the same id
 * replaces the older one, and the older one's unregister then does nothing.
 */
export function registerTerminalScreen(id: string, term: ScreenPreviewTerminal): () => void {
  dropPendingParse(id)
  screens.set(id, term)
  return () => {
    if (screens.get(id) !== term) return
    dropPendingParse(id)
    screens.delete(id)
  }
}

export function getTerminalScreen(id: string): ScreenPreviewTerminal | undefined {
  return screens.get(id)
}

/**
 * The 150 ms preview flush of an agy tab (TerminalThumbnail): reads the screen now and hands it to
 * `update`. xterm parses written data on a later task (`setTimeout`), so output that arrived just before
 * the flush may not be on the screen yet; the screen is read once more after xterm's next parse
 * (`onWriteParsed`, a one-shot listener: at most one per tab, no timer, no polling).
 * Returns false (nothing done) when the tab is not agy or its xterm is not mounted: the caller then uses
 * `outputPreview` as before.
 */
export function refreshScreenPreview(id: string, agentPreset: string | undefined | null, update: (preview: string) => void): boolean {
  if (!usesScreenPreview(agentPreset)) return false
  const term = screens.get(id)
  if (!term) return false
  update(screenPreview(term))
  if (term.onWriteParsed && !pendingParse.has(id)) {
    const listener = term.onWriteParsed(() => {
      dropPendingParse(id)
      if (screens.get(id) === term) update(screenPreview(term))
    })
    pendingParse.set(id, listener)
  }
  return true
}
