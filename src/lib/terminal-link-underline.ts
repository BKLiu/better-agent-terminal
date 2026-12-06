/**
 * OSC 8 link underline style (T1056, Settings → Appearance → "Link underline").
 *
 * xterm 5.5 draws every OSC 8 link with a dashed underline in the text's own color: `ExtendedAttrs`
 * returns `UnderlineStyle.DASHED` whenever the cell has a `urlId`, and xterm has no option for it.
 * Claude Code prints many links, so the dashes run under most file names. This setting lets the user
 * pick another style (dotted / dashed / solid / none) and a color between the terminal background and
 * foreground (`strength` %).
 *
 * Rules (CLAUDE.md "終端連結"):
 *   - 🔴 `default` (the default, D705 / U-134) = xterm as is: no patch is installed, and switching back
 *     to `default` restores xterm's own getters. A user who never touches the setting sees no change.
 *   - Only a cell with a `urlId` and no underline style of its own changes. Any other cell — an
 *     `ESC[4m` underline (link or not), a cell without a link — goes through xterm's original getters,
 *     so it is drawn exactly as before. An underline color the program set itself (`SGR 58`) is kept.
 *   - Hovering still shows xterm's solid hover underline (drawn separately by the renderer), the pointer
 *     and BAT's tooltip (terminal-file-links.ts). Nothing here touches PTY output, `onData`, link
 *     detection or activation.
 *   - The getters live on xterm's shared `ExtendedAttrs` prototype, so the style applies to every
 *     terminal in this renderer (the setting is global anyway); each terminal refreshes its own rows.
 *   - The canvas renderer reads the packed `ext` value into its own `ExtendedAttrs` (no `urlId` there),
 *     the DOM renderer reads `underlineStyle` / `underlineColor`; all three getters are replaced.
 *   - 🔴 Reads xterm internals (`_core._inputHandler._curAttrData.extended` and its prototype's
 *     accessors). If they are not there, nothing is patched, one debug line is logged per terminal, and
 *     xterm keeps its dashed underline. Run src/lib/__tests__/terminal-link-underline.test.ts (real
 *     xterm) when upgrading xterm.
 */
import type { Terminal } from '@xterm/xterm'
import type { LinkUnderlineStyle, TerminalLinkUnderlineSettings } from '../types'

export type { LinkUnderlineStyle, TerminalLinkUnderlineSettings }

/** In the order the Settings select lists them; `default` first (the default). */
export const LINK_UNDERLINE_STYLES: readonly LinkUnderlineStyle[] = ['default', 'dotted', 'dashed', 'solid', 'none']

export const LINK_UNDERLINE_STRENGTH_MIN = 10
export const LINK_UNDERLINE_STRENGTH_MAX = 100
export const LINK_UNDERLINE_STRENGTH_STEP = 5
/** 🔴 `default` = xterm's own underline (D705). `strength` is only the slider's starting point. */
export const DEFAULT_LINK_UNDERLINE: TerminalLinkUnderlineSettings = { style: 'default', strength: 35 }

/** The only reader of `settings.terminalLinkUnderline`; absent / malformed → the default. */
export function normalizeLinkUnderlineSettings(raw: unknown): TerminalLinkUnderlineSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const style = LINK_UNDERLINE_STYLES.includes(r.style as LinkUnderlineStyle)
    ? r.style as LinkUnderlineStyle
    : DEFAULT_LINK_UNDERLINE.style
  const strength = typeof r.strength === 'number' && Number.isFinite(r.strength)
    ? Math.min(LINK_UNDERLINE_STRENGTH_MAX, Math.max(LINK_UNDERLINE_STRENGTH_MIN, Math.round(r.strength)))
    : DEFAULT_LINK_UNDERLINE.strength
  return { style, strength }
}

function parseHex(color: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())
  if (!m) return null
  const hex = m[1].length === 3 ? m[1].split('').map(c => c + c).join('') : m[1]
  return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
}

/** `strength` % of the way from `background` to `foreground`, as 0xRRGGBB; null if either is not `#rgb` / `#rrggbb`. */
export function blendTerminalColor(background: string, foreground: string, strength: number): number | null {
  const bg = parseHex(background)
  const fg = parseHex(foreground)
  if (!bg || !fg) return null
  const [r, g, b] = bg.map((v, i) => Math.round(v + (fg[i] - v) * strength / 100))
  return (r << 16) | (g << 8) | b
}

/** CSS color of the same blend (Settings preview); the foreground when the colors are not hex. */
export function linkUnderlineCssColor(background: string, foreground: string, strength: number): string {
  const rgb = blendTerminalColor(background, foreground, strength)
  return rgb === null ? foreground : `#${rgb.toString(16).padStart(6, '0')}`
}

/** CSS `text-decoration` of the Settings preview; `default` mimics xterm (dashed, text color). */
export function linkUnderlineCssDecoration(settings: TerminalLinkUnderlineSettings, colors: { background: string; foreground: string }): { line: string; style: string; color: string } {
  if (settings.style === 'default') return { line: 'underline', style: 'dashed', color: colors.foreground }
  if (settings.style === 'none') return { line: 'none', style: 'solid', color: colors.foreground }
  return { line: 'underline', style: settings.style, color: linkUnderlineCssColor(colors.background, colors.foreground, settings.strength) }
}

// xterm's packed extended attributes (common/buffer/Constants.ts ExtFlags / Attributes)
const STYLE_SHIFT = 26
const STYLE_MASK = 0x1C000000
const COLOR_MASK = 0x3FFFFFF // CM_MASK | RGB_MASK: the underline color with its color-mode bits
const COLOR_MODE_MASK = 0x3000000
const CM_RGB = 0x3000000
/** xterm `UnderlineStyle` values. */
const XTERM_STYLE: Record<Exclude<LinkUnderlineStyle, 'default'>, number> = { none: 0, solid: 1, dotted: 4, dashed: 5 }
const PATCHED_KEYS = ['underlineStyle', 'underlineColor', 'ext'] as const

interface ActiveStyle {
  /** xterm underline style for links; null = xterm's own getters (`default`). */
  style: number | null
  /** 0xRRGGBB; null = the text color (colors not hex). */
  rgb: number | null
}

/** Shared by every patched prototype (one renderer = one xterm module = one prototype in practice). */
const active: ActiveStyle = { style: null, rgb: null }

interface ExtendedAttrsLike {
  _ext: number
  _urlId: number
}

/** prototype → xterm's own descriptors, for restoring on `default`. */
const installed = new Map<object, Record<(typeof PATCHED_KEYS)[number], PropertyDescriptor>>()
/** Terminals already logged as "internals not found" (one line each). */
const loggedMissing = new WeakSet<object>()

function extendedAttrsPrototype(terminal: Terminal): object | null {
  const extended = (terminal as unknown as { _core?: { _inputHandler?: { _curAttrData?: { extended?: unknown } } } })
    ._core?._inputHandler?._curAttrData?.extended
  if (!extended || typeof extended !== 'object') return null
  const proto = Object.getPrototypeOf(extended) as object | null
  return proto && proto !== Object.prototype ? proto : null
}

function install(proto: object): boolean {
  if (installed.has(proto)) return true
  const originals = {} as Record<(typeof PATCHED_KEYS)[number], PropertyDescriptor>
  for (const key of PATCHED_KEYS) {
    const desc = Object.getOwnPropertyDescriptor(proto, key)
    if (!desc?.get || !desc.set || !desc.configurable) return false
    originals[key] = desc
  }
  const origStyle = originals.underlineStyle.get!
  const origColor = originals.underlineColor.get!
  const origExt = originals.ext.get!
  // a link the program did not underline itself
  const restyled = (a: ExtendedAttrsLike): boolean =>
    active.style !== null && !!a._urlId && ((a._ext & STYLE_MASK) >>> STYLE_SHIFT) === 0
  // the program's own underline color wins; otherwise the blend (or the text color)
  const linkColor = (a: ExtendedAttrsLike): number =>
    (a._ext & COLOR_MODE_MASK) !== 0 || active.rgb === null ? a._ext & COLOR_MASK : CM_RGB | active.rgb

  Object.defineProperty(proto, 'underlineStyle', {
    configurable: true,
    enumerable: originals.underlineStyle.enumerable,
    get(this: ExtendedAttrsLike) {
      return restyled(this) ? active.style : origStyle.call(this)
    },
    set: originals.underlineStyle.set,
  })
  Object.defineProperty(proto, 'underlineColor', {
    configurable: true,
    enumerable: originals.underlineColor.enumerable,
    get(this: ExtendedAttrsLike) {
      return restyled(this) && active.style ? linkColor(this) : origColor.call(this)
    },
    set: originals.underlineColor.set,
  })
  Object.defineProperty(proto, 'ext', {
    configurable: true,
    enumerable: originals.ext.enumerable,
    get(this: ExtendedAttrsLike) {
      if (!restyled(this)) return origExt.call(this)
      const style = active.style as number
      let value = (this._ext & ~STYLE_MASK) | (style << STYLE_SHIFT)
      if (style) value = (value & ~COLOR_MASK) | linkColor(this)
      return value
    },
    set: originals.ext.set,
  })
  installed.set(proto, originals)
  return true
}

function uninstallAll(): void {
  for (const [proto, originals] of installed) {
    for (const key of PATCHED_KEYS) Object.defineProperty(proto, key, originals[key])
  }
  installed.clear()
}

export type LinkUnderlineApplyResult =
  /** `default`: no patch in place (xterm's own getters). */
  | 'default'
  /** The style is in effect for this terminal. */
  | 'applied'
  /** xterm internals not found: nothing patched, xterm's dashed underline stays. */
  | 'unavailable'

/**
 * Makes `settings` the link underline of `terminal` (and, through the shared prototype, of every
 * terminal in this renderer). Idempotent; the caller refreshes its rows when the result or the
 * settings changed. `default` never reads xterm internals.
 */
export function applyLinkUnderline(
  terminal: Terminal,
  settings: TerminalLinkUnderlineSettings,
  colors: { background: string; foreground: string },
  log: (message: string) => void = () => {},
): LinkUnderlineApplyResult {
  if (settings.style === 'default') {
    active.style = null
    active.rgb = null
    uninstallAll()
    return 'default'
  }
  const proto = extendedAttrsPrototype(terminal)
  if (!proto || !install(proto)) {
    if (!loggedMissing.has(terminal)) {
      loggedMissing.add(terminal)
      log(`[terminal-links] link underline style not applied: xterm ${proto ? 'ExtendedAttrs accessors' : 'internals'} not found`)
    }
    return 'unavailable'
  }
  active.style = XTERM_STYLE[settings.style]
  active.rgb = blendTerminalColor(colors.background, colors.foreground, settings.strength)
  return 'applied'
}

/** Key of everything that changes how links are drawn; a terminal refreshes when it changes. */
export function linkUnderlineKey(settings: TerminalLinkUnderlineSettings, colors: { background: string; foreground: string }): string {
  return settings.style === 'default' ? 'default' : `${settings.style}|${settings.strength}|${colors.background}|${colors.foreground}`
}

/** Test-only: whether a patch is currently installed on any prototype. */
export function isLinkUnderlinePatchInstalled(): boolean {
  return installed.size > 0
}
