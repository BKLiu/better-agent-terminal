/**
 * T1056: OSC 8 link underline style, checked against a real xterm 5.5.0 instance.
 *
 * 🔴 Run this file when upgrading xterm: the module replaces getters on xterm's internal
 * `ExtendedAttrs` prototype (reached through `_core._inputHandler._curAttrData.extended`).
 *
 *  - `default` (the default) installs nothing and never reads xterm internals
 *  - each style / strength on a link without an underline of its own
 *  - `ESC[4m` (link or not), `SGR 58` colors and plain cells read exactly as before
 *  - the canvas renderer's path (packed `ext` copied into its own ExtendedAttrs)
 *  - switching back to `default` restores xterm's own getters
 *  - internals missing → nothing patched, one log line per terminal
 */
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { Terminal } from '@xterm/xterm'
import {
  applyLinkUnderline,
  blendTerminalColor,
  DEFAULT_LINK_UNDERLINE,
  isLinkUnderlinePatchInstalled,
  LINK_UNDERLINE_STYLES,
  linkUnderlineCssColor,
  linkUnderlineCssDecoration,
  linkUnderlineKey,
  normalizeLinkUnderlineSettings,
} from '../terminal-link-underline'

const COLORS = { background: '#000000', foreground: '#ffffff' }
const CM_RGB = 0x3000000
const CM_P256 = 0x2000000
// xterm UnderlineStyle
const NONE = 0, SINGLE = 1, CURLY = 3, DOTTED = 4, DASHED = 5

interface Ext { underlineStyle: number; underlineColor: number; ext: number; urlId: number }
interface CellLike { extended: Ext; isUnderline(): number; getUnderlineStyle(): number }

const LINK = (text: string, uri = 'https://example.com/a') => `\x1b]8;;${uri}\x07${text}\x1b]8;;\x07`

async function realXterm(text: string): Promise<Terminal> {
  const terminal = new Terminal({ allowProposedApi: true, cols: 80, rows: 5 })
  await new Promise<void>(resolve => terminal.write(text, resolve))
  return terminal
}

/** xterm's internal CellData of (x, y), 0-based. */
function cell(terminal: Terminal, x: number, y = 0): CellLike {
  // xterm's public getCell returns its CellData itself
  return terminal.buffer.active.getLine(y)!.getCell(x)! as unknown as CellLike
}

function extProto(terminal: Terminal): object {
  const ext = (terminal as unknown as { _core: { _inputHandler: { _curAttrData: { extended: object } } } })._core._inputHandler._curAttrData.extended
  return Object.getPrototypeOf(ext) as object
}

function snapshot(c: CellLike) {
  return { style: c.extended.underlineStyle, color: c.extended.underlineColor, ext: c.extended.ext, isUnderline: c.isUnderline(), getUnderlineStyle: c.getUnderlineStyle() }
}

// one line: plain link | ESC[4m link | ESC[4m plain | ESC[4:3m plain | link with SGR 58 color | plain
const LINE = LINK('aa')
  + ' ' + '\x1b[4m' + LINK('bb') + '\x1b[24m'
  + ' ' + '\x1b[4mcc\x1b[24m'
  + ' ' + '\x1b[4:3mdd\x1b[24m'
  + ' ' + '\x1b[58;5;196m' + LINK('ee') + '\x1b[59m'
  + ' ff'
const AT = { link: 0, linkU: 3, plainU: 6, curlyU: 9, link58: 12, plain: 15 }

beforeAll(() => {
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }),
    })
  }
})

afterEach(async () => {
  // always leave xterm's own getters in place for the next test file
  applyLinkUnderline(await realXterm(''), DEFAULT_LINK_UNDERLINE, COLORS)
})

describe('normalizeLinkUnderlineSettings', () => {
  test('absent / malformed → default (xterm as is)', () => {
    expect(DEFAULT_LINK_UNDERLINE.style).toBe('default')
    expect(normalizeLinkUnderlineSettings(undefined)).toEqual(DEFAULT_LINK_UNDERLINE)
    expect(normalizeLinkUnderlineSettings('dotted')).toEqual(DEFAULT_LINK_UNDERLINE)
    expect(normalizeLinkUnderlineSettings({ style: 'wavy', strength: 'x' })).toEqual(DEFAULT_LINK_UNDERLINE)
  })

  test('strength is rounded and clamped to 10–100', () => {
    expect(normalizeLinkUnderlineSettings({ style: 'dotted', strength: 0 })).toEqual({ style: 'dotted', strength: 10 })
    expect(normalizeLinkUnderlineSettings({ style: 'solid', strength: 250 })).toEqual({ style: 'solid', strength: 100 })
    expect(normalizeLinkUnderlineSettings({ style: 'none', strength: 42.6 })).toEqual({ style: 'none', strength: 43 })
    expect(normalizeLinkUnderlineSettings({ style: 'dashed', strength: Number.NaN }).strength).toBe(35)
  })

  test('Settings lists default first', () => {
    expect(LINK_UNDERLINE_STYLES).toEqual(['default', 'dotted', 'dashed', 'solid', 'none'])
  })
})

describe('colors', () => {
  test('blend between background and foreground', () => {
    expect(blendTerminalColor('#000000', '#ffffff', 50)).toBe(0x808080)
    expect(blendTerminalColor('#102030', '#102030', 70)).toBe(0x102030)
    expect(blendTerminalColor('#000', '#fff', 100)).toBe(0xffffff)
    expect(blendTerminalColor('rgb(0,0,0)', '#fff', 50)).toBeNull()
    expect(linkUnderlineCssColor('#000000', '#ffffff', 10)).toBe('#1a1a1a')
    expect(linkUnderlineCssColor('black', '#ffffff', 10)).toBe('#ffffff')
  })

  test('Settings preview: default mimics xterm, none has no line', () => {
    expect(linkUnderlineCssDecoration({ style: 'default', strength: 35 }, COLORS)).toEqual({ line: 'underline', style: 'dashed', color: '#ffffff' })
    expect(linkUnderlineCssDecoration({ style: 'none', strength: 35 }, COLORS).line).toBe('none')
    expect(linkUnderlineCssDecoration({ style: 'dotted', strength: 50 }, COLORS)).toEqual({ line: 'underline', style: 'dotted', color: '#808080' })
  })

  test('key: default ignores strength and colors', () => {
    expect(linkUnderlineKey({ style: 'default', strength: 10 }, COLORS)).toBe(linkUnderlineKey({ style: 'default', strength: 90 }, { background: '#111111', foreground: '#222222' }))
    expect(linkUnderlineKey({ style: 'dotted', strength: 10 }, COLORS)).not.toBe(linkUnderlineKey({ style: 'dotted', strength: 20 }, COLORS))
  })
})

describe('default: xterm as is', () => {
  test('installs nothing and leaves every cell as xterm draws it', async () => {
    const terminal = await realXterm(LINE)
    const proto = extProto(terminal)
    const before = Object.fromEntries(['underlineStyle', 'underlineColor', 'ext'].map(k => [k, Object.getOwnPropertyDescriptor(proto, k)!.get]))
    const cells = Object.values(AT).map(x => snapshot(cell(terminal, x)))
    expect(applyLinkUnderline(terminal, DEFAULT_LINK_UNDERLINE, COLORS)).toBe('default')
    expect(isLinkUnderlinePatchInstalled()).toBe(false)
    for (const k of Object.keys(before)) expect(Object.getOwnPropertyDescriptor(proto, k)!.get).toBe(before[k])
    expect(Object.values(AT).map(x => snapshot(cell(terminal, x)))).toEqual(cells)
    // xterm 5.5's own link underline: dashed, text color
    expect(cell(terminal, AT.link).extended.underlineStyle).toBe(DASHED)
  })

  test('never reads xterm internals', () => {
    const terminal = { get _core(): never { throw new Error('internals read') } } as unknown as Terminal
    expect(applyLinkUnderline(terminal, { style: 'default', strength: 80 }, COLORS)).toBe('default')
  })
})

describe('styles on a link without an underline of its own', () => {
  test.each([
    ['dotted', DOTTED],
    ['dashed', DASHED],
    ['solid', SINGLE],
  ] as const)('%s: style %i, color blended at the strength', async (style, xtermStyle) => {
    const terminal = await realXterm(LINE)
    expect(applyLinkUnderline(terminal, { style, strength: 50 }, COLORS)).toBe('applied')
    const c = cell(terminal, AT.link)
    expect(c.extended.underlineStyle).toBe(xtermStyle)
    expect(c.extended.underlineColor).toBe(CM_RGB | 0x808080)
    expect(c.isUnderline()).toBe(1)
    // packed value (canvas renderer): style bits and RGB color
    expect((c.extended.ext >>> 26) & 7).toBe(xtermStyle)
    expect(c.extended.ext & 0x3FFFFFF).toBe(CM_RGB | 0x808080)
  })

  test('none: no underline at all', async () => {
    const terminal = await realXterm(LINE)
    applyLinkUnderline(terminal, { style: 'none', strength: 50 }, COLORS)
    const c = cell(terminal, AT.link)
    expect(c.extended.underlineStyle).toBe(NONE)
    expect(c.isUnderline()).toBe(0)
    expect((c.extended.ext >>> 26) & 7).toBe(NONE)
  })

  test('strength and colors change live (shared state)', async () => {
    const terminal = await realXterm(LINE)
    applyLinkUnderline(terminal, { style: 'dotted', strength: 10 }, COLORS)
    expect(cell(terminal, AT.link).extended.underlineColor).toBe(CM_RGB | 0x1a1a1a)
    applyLinkUnderline(terminal, { style: 'dotted', strength: 100 }, { background: '#000000', foreground: '#abcdef' })
    expect(cell(terminal, AT.link).extended.underlineColor).toBe(CM_RGB | 0xabcdef)
  })

  test('colors that are not hex → the text color (xterm default color mode)', async () => {
    const terminal = await realXterm(LINE)
    applyLinkUnderline(terminal, { style: 'dotted', strength: 50 }, { background: 'black', foreground: 'white' })
    const c = cell(terminal, AT.link)
    expect(c.extended.underlineStyle).toBe(DOTTED)
    expect(c.extended.underlineColor & CM_RGB).toBe(0)
  })

  test('the canvas renderer path: packed ext copied into a fresh ExtendedAttrs (no urlId)', async () => {
    const terminal = await realXterm(LINE)
    applyLinkUnderline(terminal, { style: 'solid', strength: 50 }, COLORS)
    const Ctor = (cell(terminal, AT.link).extended as unknown as { constructor: new () => Ext }).constructor
    const work = new Ctor()
    work.ext = cell(terminal, AT.link).extended.ext
    expect(work.urlId).toBe(0)
    expect(work.underlineStyle).toBe(SINGLE)
    expect(work.underlineColor).toBe(CM_RGB | 0x808080)
  })
})

describe('everything else reads exactly as before', () => {
  test.each(['dotted', 'dashed', 'solid', 'none'] as const)('%s: ESC[4m (link or not), curly, SGR 58 color and plain cells unchanged', async (style) => {
    const terminal = await realXterm(LINE)
    const before = {
      linkU: snapshot(cell(terminal, AT.linkU)),
      plainU: snapshot(cell(terminal, AT.plainU)),
      curlyU: snapshot(cell(terminal, AT.curlyU)),
      plain: snapshot(cell(terminal, AT.plain)),
    }
    expect(before.plainU.style).toBe(SINGLE)
    expect(before.curlyU.style).toBe(CURLY)
    applyLinkUnderline(terminal, { style, strength: 50 }, COLORS)
    expect(snapshot(cell(terminal, AT.linkU))).toEqual(before.linkU)
    expect(snapshot(cell(terminal, AT.plainU))).toEqual(before.plainU)
    expect(snapshot(cell(terminal, AT.curlyU))).toEqual(before.curlyU)
    expect(snapshot(cell(terminal, AT.plain))).toEqual(before.plain)
  })

  test('a link with its own underline color (SGR 58) keeps it', async () => {
    const terminal = await realXterm(LINE)
    applyLinkUnderline(terminal, { style: 'dotted', strength: 50 }, COLORS)
    const c = cell(terminal, AT.link58)
    expect(c.extended.underlineStyle).toBe(DOTTED)
    expect(c.extended.underlineColor).toBe(CM_P256 | 196)
  })

  test('text written while patched is stored as xterm stores it (setters untouched)', async () => {
    const terminal = await realXterm('')
    applyLinkUnderline(terminal, { style: 'none', strength: 50 }, COLORS)
    await new Promise<void>(resolve => terminal.write(LINE, resolve))
    applyLinkUnderline(terminal, DEFAULT_LINK_UNDERLINE, COLORS)
    const reference = await realXterm(LINE)
    for (const x of Object.values(AT)) expect(snapshot(cell(terminal, x))).toEqual(snapshot(cell(reference, x)))
  })
})

describe('switching back to default', () => {
  test('restores xterm’s own getters', async () => {
    const terminal = await realXterm(LINE)
    const proto = extProto(terminal)
    const original = Object.getOwnPropertyDescriptor(proto, 'underlineStyle')!.get
    applyLinkUnderline(terminal, { style: 'dotted', strength: 50 }, COLORS)
    expect(isLinkUnderlinePatchInstalled()).toBe(true)
    expect(Object.getOwnPropertyDescriptor(proto, 'underlineStyle')!.get).not.toBe(original)
    expect(applyLinkUnderline(terminal, { style: 'default', strength: 50 }, COLORS)).toBe('default')
    expect(isLinkUnderlinePatchInstalled()).toBe(false)
    expect(Object.getOwnPropertyDescriptor(proto, 'underlineStyle')!.get).toBe(original)
    expect(cell(terminal, AT.link).extended.underlineStyle).toBe(DASHED)
  })

  test('applies to every terminal of the renderer (shared prototype)', async () => {
    const a = await realXterm(LINE)
    const b = await realXterm(LINE)
    expect(extProto(a)).toBe(extProto(b))
    applyLinkUnderline(a, { style: 'none', strength: 50 }, COLORS)
    expect(cell(b, AT.link).extended.underlineStyle).toBe(NONE)
  })
})

describe('xterm internals not found', () => {
  test('nothing patched, one log line per terminal', () => {
    const log = vi.fn()
    const terminal = {} as unknown as Terminal
    expect(applyLinkUnderline(terminal, { style: 'dotted', strength: 50 }, COLORS, log)).toBe('unavailable')
    expect(applyLinkUnderline(terminal, { style: 'solid', strength: 50 }, COLORS, log)).toBe('unavailable')
    expect(isLinkUnderlinePatchInstalled()).toBe(false)
    expect(log).toHaveBeenCalledTimes(1)
    expect(log.mock.calls[0][0]).toContain('link underline style not applied')
  })

  test('accessors missing on the prototype → skipped', () => {
    const log = vi.fn()
    class Fake { underlineStyle = 0 }
    const terminal = { _core: { _inputHandler: { _curAttrData: { extended: new Fake() } } } } as unknown as Terminal
    expect(applyLinkUnderline(terminal, { style: 'dotted', strength: 50 }, COLORS, log)).toBe('unavailable')
    expect(isLinkUnderlinePatchInstalled()).toBe(false)
    expect(log.mock.calls[0][0]).toContain('ExtendedAttrs accessors')
  })
})

describe('DOM renderer (opened in jsdom)', () => {
  test('a refreshed row carries the chosen underline class and color', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const terminal = new Terminal({ allowProposedApi: true, cols: 80, rows: 5 })
    terminal.open(container)
    await new Promise<void>(resolve => terminal.write(LINE, resolve))
    const linkSpan = async (): Promise<HTMLElement | undefined> => {
      terminal.refresh(0, terminal.rows - 1)
      await new Promise(resolve => setTimeout(resolve, 50))
      return [...container.querySelectorAll<HTMLElement>('.xterm-rows span')].find(s => s.textContent === 'aa')
    }
    const xtermDefault = await linkSpan()
    expect(xtermDefault?.className).toContain('xterm-underline-5')
    applyLinkUnderline(terminal, { style: 'dotted', strength: 50 }, COLORS)
    const dotted = await linkSpan()
    expect(dotted?.className).toContain('xterm-underline-4')
    expect(dotted?.style.textDecorationColor).toBe('rgb(128, 128, 128)')
    applyLinkUnderline(terminal, { style: 'none', strength: 50 }, COLORS)
    expect((await linkSpan())?.className ?? '').not.toContain('xterm-underline')
    terminal.dispose()
    container.remove()
  })
})
