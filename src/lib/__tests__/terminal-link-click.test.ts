/**
 * T1055: a left click on a link whose row is redrawn between press and release opens it once.
 *
 * A real xterm 5.5.0 instance opened in jsdom, wired the way TerminalPanel wires it (OSC 8
 * `linkHandler`, WebLinksAddon, the `file:///` provider, one activation gate, the T1030 Shift + click
 * and this module). jsdom has no layout, so the test gives xterm's mouse service a fixed 10 × 20 px
 * cell and `.xterm-screen` the matching box (same as terminal-tracking-links.test.ts). The "redraw"
 * rewrites the link's row and waits for xterm to render it: the Linkifier then drops the hovered link
 * object and hovers a new one, exactly as with a program that redraws the row.
 * Run this file when upgrading xterm: the control tests pin the Linkifier behaviour the module covers.
 */
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { Terminal, type ILink } from '@xterm/xterm'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { createOsc8LinkHandler, findFileLinks } from '../terminal-file-links'
import { attachTrackingLinkClicks, createLinkActivationGate } from '../terminal-tracking-links'
import { createRedrawnLinkClicks } from '../terminal-link-click'

beforeAll(() => {
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }),
    })
  }
})

const CW = 10
const CH = 20
const COLS = 80
const ROWS = 10
const ESC = '\x1b'
const BEL = '\x07'
const TRACKING_ON = `${ESC}[?1000h${ESC}[?1002h${ESC}[?1003h${ESC}[?1006h`

const WEB_URL = 'https://example.com/t1055?q=1'
const FILE_URL = 'file:///C:/Users/demo/t1055/report.md'
const OSC8_TARGET = 'https://example.com/t1055-osc8'
const OSC8_FILE_TARGET = 'file:///C:/Users/demo/project/README.md'
const BAD_TARGET = 'javascript:alert(1055)'
const ROW_WEB = 2
const ROW_FILE = 3
const ROW_OSC8 = 4
const ROW_BAD = 5
const ROW_OSC8_FILE = 6
const ROW_TEXT = 8
const LINK_COL = 6

const at = (row: number, text: string) => `${ESC}[${row};1H${text}${ESC}[K`
const osc8 = (target: string, text: string, underline = false) =>
  `${ESC}]8;id=t1055;${target}${BEL}${underline ? `${ESC}[4m` : ''}${text}${ESC}[m${ESC}]8;;${BEL}`
const ROW_TEXTS: Record<number, (hovered: boolean) => string> = {
  [ROW_WEB]: h => `web: ${h ? `${ESC}[4m` : ''}${WEB_URL}${ESC}[m  end`,
  [ROW_FILE]: h => `fil: ${h ? `${ESC}[4m` : ''}${FILE_URL}${ESC}[m  end`,
  [ROW_OSC8]: h => `osc: ${osc8(OSC8_TARGET, 'README', h)}  end`,
  [ROW_BAD]: h => `bad: ${osc8(BAD_TARGET, 'click-me', h)}  end`,
  [ROW_OSC8_FILE]: h => `fsc: ${osc8(OSC8_FILE_TARGET, 'docs', h)}  end`,
}
const SCREEN = `${ESC}[?1049h${ESC}[2J${ESC}[H`
  + at(1, 'T1055')
  + Object.entries(ROW_TEXTS).map(([row, text]) => at(Number(row), text(false))).join('')
  + at(ROW_TEXT, 'T1055SEL alpha beta gamma')

interface Setup {
  terminal: Terminal
  screen: HTMLElement
  opened: string[]
  data: string[]
  logs: string[]
}

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const fn of cleanups.splice(0)) fn()
  document.body.innerHTML = ''
})

const write = (terminal: Terminal, data: string) => new Promise<void>(resolve => terminal.write(data, resolve))
const nextRender = (terminal: Terminal) => new Promise<void>(resolve => {
  const sub = terminal.onRender(() => { sub.dispose(); resolve() })
})
/** Writes `data` and waits for xterm to render it (the render after the write was parsed). */
async function writeAndRender(terminal: Terminal, data: string) {
  await write(terminal, data)
  await nextRender(terminal)
}
/** Rewrites a link row (with or without the program's hover underline) and waits for xterm to render it. */
const redraw = (terminal: Terminal, row: number, hovered = true) => writeAndRender(terminal, at(row, ROW_TEXTS[row](hovered)))

async function setup({ tracking = false, rescue = true, shiftClicks = true } = {}): Promise<Setup> {
  const opened: string[] = []
  const data: string[] = []
  const logs: string[] = []
  const claim = createLinkActivationGate()
  const redrawn = createRedrawnLinkClicks({ log: m => { logs.push(m) }, claimed: e => claim.seen(e) })
  const follow = <T,>(wrap: (x: T) => T, x: T) => (rescue ? wrap(x) : x)
  const linkHandler = follow(h => redrawn.followLinkHandler(h), createOsc8LinkHandler({
    openExternal: uri => { opened.push(uri) },
    log: m => { logs.push(m) },
    showHover: () => {},
    hideHover: () => {},
    claim,
  }))
  const terminal = new Terminal({ cols: COLS, rows: ROWS, allowProposedApi: true, linkHandler })
  const container = document.createElement('div')
  document.body.appendChild(container)
  const openWeb = (event: MouseEvent, uri: string) => { if (claim(event)) opened.push(uri) }
  terminal.loadAddon(new WebLinksAddon(openWeb, rescue ? redrawn.webLinksOptions(openWeb) : {}))
  terminal.open(container)
  terminal.registerLinkProvider({
    provideLinks(y, callback) {
      const links = findFileLinks(terminal.buffer.active, y).map(({ text, range }) => follow<ILink>(l => redrawn.followLink(l), {
        text,
        range,
        activate(event: MouseEvent) { if (claim(event)) opened.push(text) },
      }))
      callback(links.length > 0 ? links : undefined)
    },
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mouse = (terminal as any)._core._mouseService
  const cellOf = (ev: { clientX: number; clientY: number }): [number, number] => [
    Math.min(COLS, Math.max(1, Math.floor(ev.clientX / CW) + 1)),
    Math.min(ROWS, Math.max(1, Math.floor(ev.clientY / CH) + 1)),
  ]
  mouse.getCoords = (ev: { clientX: number; clientY: number }) => cellOf(ev)
  mouse.getMouseReportCoords = (ev: MouseEvent) => {
    const [col, row] = cellOf(ev)
    return { col: col - 1, row: row - 1, x: ev.clientX, y: ev.clientY }
  }
  const screen = terminal.element!.querySelector<HTMLElement>('.xterm-screen')!
  screen.getBoundingClientRect = () => ({ left: 0, top: 0, width: COLS * CW, height: ROWS * CH, right: COLS * CW, bottom: ROWS * CH, x: 0, y: 0, toJSON() {} })
  terminal.onData(d => { data.push(d) })
  await write(terminal, SCREEN + (tracking ? TRACKING_ON : ''))
  const tracked = shiftClicks ? attachTrackingLinkClicks(terminal, { log: m => { logs.push(m) } }) : { dispose() {} }
  const listener = rescue ? redrawn.attach(terminal) : { dispose() {} }
  cleanups.push(() => { listener.dispose(); tracked.dispose(); terminal.dispose() })
  return { terminal, screen, opened, data, logs }
}

interface Mods { shift?: boolean }
const point = (row: number, col: number) => ({ clientX: (col - 0.5) * CW, clientY: (row - 0.5) * CH })
function mouse(target: HTMLElement, type: string, row: number, col: number, mods: Mods = {}, init: MouseEventInit = {}): MouseEvent {
  const event = new MouseEvent(type, {
    bubbles: true, cancelable: true, detail: 1, button: 0,
    buttons: type === 'mouseup' || type === 'mousemove' ? 0 : 1,
    shiftKey: !!mods.shift, ...point(row, col), ...init,
  })
  target.dispatchEvent(event)
  return event
}
/** Hover, press, the program redraws the row, release — the Claude Code hover-underline case. */
async function clickWithRedraw(s: Setup, row: number, col: number, mods: Mods = {}, init: { up?: MouseEventInit; upCol?: number; upRow?: number } = {}) {
  mouse(s.screen, 'mousemove', row, col, mods)
  mouse(s.screen, 'mousedown', row, col, mods)
  await redraw(s.terminal, row)
  mouse(s.screen, 'mouseup', init.upRow ?? row, init.upCol ?? col, mods, init.up)
}
const redrawLogs = (logs: string[]) => logs.filter(l => l.includes('click after link redraw'))

describe('the Linkifier behaviour this covers (control, run when upgrading xterm)', () => {
  test('without the module, a redraw between press and release loses the click; without the redraw it opens', async () => {
    const s = await setup({ rescue: false })
    await clickWithRedraw(s, ROW_WEB, LINK_COL + 3)
    await clickWithRedraw(s, ROW_OSC8, LINK_COL + 1)
    await clickWithRedraw(s, ROW_FILE, LINK_COL + 3)
    expect(s.opened).toEqual([])
    mouse(s.screen, 'mousemove', ROW_FILE, LINK_COL + 4)
    mouse(s.screen, 'mousedown', ROW_FILE, LINK_COL + 4)
    mouse(s.screen, 'mouseup', ROW_FILE, LINK_COL + 4)
    expect(s.opened).toEqual([FILE_URL])
  })
})

describe('row redrawn between press and release: the click opens once (T1055)', () => {
  test.each([
    ['https (WebLinksAddon)', ROW_WEB, LINK_COL + 3, WEB_URL],
    ['file:/// (BAT provider)', ROW_FILE, LINK_COL + 3, FILE_URL],
    ['OSC 8 https', ROW_OSC8, LINK_COL + 1, OSC8_TARGET],
    ['OSC 8 file:', ROW_OSC8_FILE, LINK_COL + 1, OSC8_FILE_TARGET],
  ])('%s', async (_name, row, col, target) => {
    const s = await setup()
    await clickWithRedraw(s, row, col)
    expect(s.opened).toEqual([target])
    expect(redrawLogs(s.logs)).toEqual([`[terminal-links] click after link redraw scheme=${new URL(target).protocol} length=${target.length}`])
    expect(s.logs.join('\n')).not.toContain(target)
  })

  test('mouse tracking on, no Shift (Claude Code): opens once, press and release still reported to the program', async () => {
    const s = await setup({ tracking: true })
    await clickWithRedraw(s, ROW_OSC8, LINK_COL + 1)
    expect(s.opened).toEqual([OSC8_TARGET])
    const reports = s.data.filter(d => /^\x1b\[<0;\d+;\d+[Mm]$/.test(d))
    expect(reports).toEqual([`${ESC}[<0;${LINK_COL + 1};${ROW_OSC8}M`, `${ESC}[<0;${LINK_COL + 1};${ROW_OSC8}m`])
  })

  test('OSC 8 javascript: still refused by the handler (scheme and length logged only)', async () => {
    const s = await setup()
    await clickWithRedraw(s, ROW_BAD, LINK_COL + 1)
    expect(s.opened).toEqual([])
    expect(s.logs.filter(l => l.includes('refused'))).toEqual([`[terminal-links] refused OSC 8 link scheme=javascript: length=${BAD_TARGET.length}`])
    expect(s.logs.join('\n')).not.toContain(BAD_TARGET)
  })

  test('several redraws (underline on, off, on) while the button is down: still once', async () => {
    const s = await setup()
    mouse(s.screen, 'mousemove', ROW_WEB, LINK_COL + 3)
    mouse(s.screen, 'mousedown', ROW_WEB, LINK_COL + 3)
    await redraw(s.terminal, ROW_WEB, true)
    await redraw(s.terminal, ROW_WEB, false)
    await redraw(s.terminal, ROW_WEB, true)
    mouse(s.screen, 'mouseup', ROW_WEB, LINK_COL + 3)
    expect(s.opened).toEqual([WEB_URL])
  })
})

describe('conditions (aligned with T1030): any failing → nothing opens', () => {
  test('released on another cell of the same link', async () => {
    const s = await setup()
    await clickWithRedraw(s, ROW_WEB, LINK_COL + 3, {}, { upCol: LINK_COL + 4 })
    expect(s.opened).toEqual([])
    expect(redrawLogs(s.logs)).toEqual([])
  })

  test('released on another row / outside the link', async () => {
    const s = await setup()
    await clickWithRedraw(s, ROW_WEB, LINK_COL + 3, {}, { upRow: ROW_TEXT, upCol: 3 })
    expect(s.opened).toEqual([])
  })

  test('the second click of a double-click (detail 2)', async () => {
    const s = await setup()
    mouse(s.screen, 'mousemove', ROW_WEB, LINK_COL + 3)
    mouse(s.screen, 'mousedown', ROW_WEB, LINK_COL + 3, {}, { detail: 2 })
    await redraw(s.terminal, ROW_WEB)
    mouse(s.screen, 'mouseup', ROW_WEB, LINK_COL + 3, {}, { detail: 2 })
    expect(s.opened).toEqual([])
  })

  test('right and middle buttons', async () => {
    const s = await setup()
    for (const button of [1, 2]) {
      await clickWithRedraw(s, ROW_WEB, LINK_COL + 3, {}, { up: { button } })
    }
    expect(s.opened).toEqual([])
  })

  test('a drag that selects text and comes back to the pressed cell', async () => {
    const s = await setup()
    const col = LINK_COL + 3
    mouse(s.screen, 'mousemove', ROW_WEB, col)
    mouse(s.screen, 'mousedown', ROW_WEB, col)
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, buttons: 1, ...point(ROW_WEB, col + 8) }))
    await redraw(s.terminal, ROW_WEB)
    // a selection starting one cell to the left, as a drag can leave after the pointer returns
    s.terminal.select(col - 2, ROW_WEB - 1, 10)
    mouse(s.screen, 'mouseup', ROW_WEB, col)
    expect(s.terminal.hasSelection()).toBe(true)
    expect(s.opened).toEqual([])
  })

  test('pressed outside any link, the link appears under the pointer before the release', async () => {
    const s = await setup()
    await write(s.terminal, at(ROW_WEB, ''))
    mouse(s.screen, 'mousemove', ROW_WEB, LINK_COL + 3)
    mouse(s.screen, 'mousedown', ROW_WEB, LINK_COL + 3)
    await redraw(s.terminal, ROW_WEB)
    mouse(s.screen, 'mouseup', ROW_WEB, LINK_COL + 3)
    expect(s.opened).toEqual([])
  })

  test('the row now shows a link with another target at the same cell', async () => {
    const s = await setup()
    mouse(s.screen, 'mousemove', ROW_WEB, LINK_COL + 3)
    mouse(s.screen, 'mousedown', ROW_WEB, LINK_COL + 3)
    await writeAndRender(s.terminal, at(ROW_WEB, `web: https://example.com/other-target  end`))
    mouse(s.screen, 'mouseup', ROW_WEB, LINK_COL + 3)
    expect(s.opened).toEqual([])
  })

  test('the row is blank at the release (no link hovered then)', async () => {
    const s = await setup()
    mouse(s.screen, 'mousemove', ROW_WEB, LINK_COL + 3)
    mouse(s.screen, 'mousedown', ROW_WEB, LINK_COL + 3)
    await writeAndRender(s.terminal, at(ROW_WEB, ''))
    mouse(s.screen, 'mouseup', ROW_WEB, LINK_COL + 3)
    expect(s.opened).toEqual([])
  })
})

describe('one open per click', () => {
  test('no redraw: xterm opens it itself and the module stays quiet', async () => {
    const s = await setup()
    for (const [row, col] of [[ROW_WEB, LINK_COL + 3], [ROW_FILE, LINK_COL + 3], [ROW_OSC8, LINK_COL + 1]] as const) {
      mouse(s.screen, 'mousemove', row, col)
      mouse(s.screen, 'mousedown', row, col)
      mouse(s.screen, 'mouseup', row, col)
    }
    expect(s.opened).toEqual([WEB_URL, FILE_URL, OSC8_TARGET])
    expect(redrawLogs(s.logs)).toEqual([])
  })

  test('mouse tracking + Shift + click with a redraw (T1030 path): opened once', async () => {
    const s = await setup({ tracking: true })
    await clickWithRedraw(s, ROW_WEB, LINK_COL + 3, { shift: true })
    await clickWithRedraw(s, ROW_OSC8, LINK_COL + 1, { shift: true })
    expect(s.opened).toEqual([WEB_URL, OSC8_TARGET])
    expect(s.logs.filter(l => l.includes('shift-click under mouse tracking'))).toHaveLength(2)
    expect(redrawLogs(s.logs)).toEqual([])
  })

  test('mouse tracking + Shift + click without a redraw: opened once', async () => {
    const s = await setup({ tracking: true })
    mouse(s.screen, 'mousemove', ROW_WEB, LINK_COL + 3, { shift: true })
    mouse(s.screen, 'mousedown', ROW_WEB, LINK_COL + 3, { shift: true })
    mouse(s.screen, 'mouseup', ROW_WEB, LINK_COL + 3, { shift: true })
    expect(s.opened).toEqual([WEB_URL])
  })

  test('a later click after a rescued one is judged on its own', async () => {
    const s = await setup()
    await clickWithRedraw(s, ROW_WEB, LINK_COL + 3)
    await clickWithRedraw(s, ROW_WEB, LINK_COL + 3, {}, { upCol: LINK_COL + 5 })
    await clickWithRedraw(s, ROW_WEB, LINK_COL + 3)
    expect(s.opened).toEqual([WEB_URL, WEB_URL])
  })
})

describe('only observes', () => {
  test('no listener of the module prevents, stops or changes an event; nothing written to the PTY', async () => {
    const s = await setup({ shiftClicks: false })
    const spies = [
      vi.spyOn(Event.prototype, 'preventDefault'),
      vi.spyOn(Event.prototype, 'stopPropagation'),
      vi.spyOn(Event.prototype, 'stopImmediatePropagation'),
    ]
    const calls = () => spies.map(spy => spy.mock.calls.length)
    try {
      // xterm itself calls preventDefault on mousedown (focus handling); compare with the module removed
      mouse(s.screen, 'mousemove', ROW_WEB, LINK_COL + 3)
      const before = calls()
      mouse(s.screen, 'mousedown', ROW_WEB, LINK_COL + 3)
      await redraw(s.terminal, ROW_WEB)
      mouse(s.screen, 'mouseup', ROW_WEB, LINK_COL + 3)
      const withModule = calls().map((n, i) => n - before[i])
      const plain = await setup({ rescue: false, shiftClicks: false })
      mouse(plain.screen, 'mousemove', ROW_WEB, LINK_COL + 3)
      const before2 = calls()
      mouse(plain.screen, 'mousedown', ROW_WEB, LINK_COL + 3)
      await redraw(plain.terminal, ROW_WEB)
      mouse(plain.screen, 'mouseup', ROW_WEB, LINK_COL + 3)
      expect(withModule).toEqual(calls().map((n, i) => n - before2[i]))
    } finally {
      for (const spy of spies) spy.mockRestore()
    }
    expect(s.opened).toEqual([WEB_URL])
    expect(s.data).toEqual([])
  })

  test('followLink keeps the link fields and its own activate; followLinkHandler keeps allowNonHttpProtocols', () => {
    const claim = createLinkActivationGate()
    const redrawn = createRedrawnLinkClicks({ log: () => {}, claimed: e => claim.seen(e) })
    const activate = vi.fn()
    const range = { start: { x: 1, y: 1 }, end: { x: 5, y: 1 } }
    const link = redrawn.followLink({ text: FILE_URL, range, activate, decorations: { underline: true, pointerCursor: true } })
    expect(link.text).toBe(FILE_URL)
    expect(link.range).toBe(range)
    expect(link.decorations).toEqual({ underline: true, pointerCursor: true })
    const e = new MouseEvent('mouseup')
    link.activate(e, FILE_URL)
    expect(activate).toHaveBeenCalledWith(e, FILE_URL)
    const handler = redrawn.followLinkHandler({ allowNonHttpProtocols: true, activate: vi.fn() })
    expect(handler.allowNonHttpProtocols).toBe(true)
  })

  test('no terminal element: attach is a no-op', () => {
    const redrawn = createRedrawnLinkClicks({ log: () => {}, claimed: () => false })
    const listener = redrawn.attach({ cols: 1, rows: 1, element: undefined, buffer: { active: { viewportY: 0 } }, hasSelection: () => false, getSelection: () => '' })
    expect(() => listener.dispose()).not.toThrow()
  })
})

describe('createLinkActivationGate.seen', () => {
  test('asks without claiming', () => {
    const claim = createLinkActivationGate()
    const a = new MouseEvent('mouseup')
    expect(claim.seen(a)).toBe(false)
    expect(claim.seen(a)).toBe(false)
    expect(claim(a)).toBe(true)
    expect(claim.seen(a)).toBe(true)
    expect(claim.seen(undefined)).toBe(false)
  })
})
