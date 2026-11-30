/**
 * BUG-255 / T1030: Shift + click opens a terminal link while the program tracks the mouse.
 *
 * A real xterm 5.5.0 instance opened in jsdom, wired the way TerminalPanel wires it (OSC 8
 * `linkHandler`, WebLinksAddon, the `file:///` provider, one activation gate). jsdom has no layout,
 * so the test gives xterm's mouse service a fixed 10 × 20 px cell (`getCoords` /
 * `getMouseReportCoords`) and `.xterm-screen` the matching box: xterm then reports clicks to the
 * "program" (`onData`), selects with Shift + drag and hovers links like in the app.
 * Run this file when upgrading xterm: it pins the internals the module reads.
 */
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { Terminal } from '@xterm/xterm'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { createOsc8LinkHandler, findFileLinks } from '../terminal-file-links'
import {
  attachTrackingLinkClicks,
  cellAtPoint,
  createLinkActivationGate,
  linkAt,
  rangeContains,
  terminalLinkProviders,
  type TrackingLinkClicks,
  type TrackingLinkTerminal,
} from '../terminal-tracking-links'

beforeAll(() => {
  // jsdom has no matchMedia; xterm's DPR listener asks for it on open()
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

const WEB_URL = 'https://example.com/t1030?q=1'
const FILE_URL = 'file:///C:/Users/demo/t1030/report.md'
const OSC8_TARGET = 'https://example.com/t1030-osc8'
const OSC8_FILE_TARGET = 'file:///C:/Users/demo/project/README.md'
const BAD_TARGET = 'javascript:alert(1030)'
// Rows (1-based) and the column (1-based) where each link starts
const ROW_WEB = 2
const ROW_FILE = 3
const ROW_OSC8 = 4
const ROW_BAD = 5
const ROW_OSC8_FILE = 6
const ROW_TEXT = 8
const LINK_COL = 6

const at = (row: number, text: string) => `${ESC}[${row};1H${text}`
const osc8 = (target: string, text: string) => `${ESC}]8;;${target}${BEL}${text}${ESC}]8;;${BEL}`
const SCREEN = `${ESC}[?1049h${ESC}[2J${ESC}[H`
  + at(1, 'T1030')
  + at(ROW_WEB, `web: ${WEB_URL}  end`)
  + at(ROW_FILE, `fil: ${FILE_URL}  end`)
  + at(ROW_OSC8, `osc: ${osc8(OSC8_TARGET, 'README')}  end`)
  + at(ROW_BAD, `bad: ${osc8(BAD_TARGET, 'click-me')}  end`)
  + at(ROW_OSC8_FILE, `fsc: ${osc8(OSC8_FILE_TARGET, 'docs')}  end`)
  + at(ROW_TEXT, 'T1030SEL alpha beta gamma')

interface Setup {
  terminal: Terminal
  screen: HTMLElement
  opened: string[]
  data: string[]
  logs: string[]
  hovers: string[]
  hides: number
  links: TrackingLinkClicks
}

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const fn of cleanups.splice(0)) fn()
  document.body.innerHTML = ''
})

const write = (terminal: Terminal, data: string) => new Promise<void>(resolve => terminal.write(data, resolve))

async function setup({ tracking = true, attach = true } = {}): Promise<Setup> {
  const opened: string[] = []
  const data: string[] = []
  const logs: string[] = []
  const hovers: string[] = []
  const claim = createLinkActivationGate()
  const state = { hides: 0 }
  const linkHandler = createOsc8LinkHandler({
    openExternal: uri => { opened.push(uri) },
    log: message => { logs.push(message) },
    showHover: (_event, target) => { hovers.push(target) },
    hideHover: () => { state.hides++ },
    claim,
  })
  const terminal = new Terminal({ cols: COLS, rows: ROWS, allowProposedApi: true, linkHandler })
  const container = document.createElement('div')
  document.body.appendChild(container)
  terminal.loadAddon(new WebLinksAddon((event, uri) => { if (claim(event)) opened.push(uri) }))
  terminal.open(container)
  terminal.registerLinkProvider({
    provideLinks(y, callback) {
      const links = findFileLinks(terminal.buffer.active, y).map(({ text, range }) => ({
        text,
        range,
        activate(event: MouseEvent) { if (claim(event)) opened.push(text) },
      }))
      callback(links.length > 0 ? links : undefined)
    },
  })
  // jsdom has no layout: a fixed cell for xterm's mouse service and the screen box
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
  const links = attach
    ? attachTrackingLinkClicks(terminal, { log: message => { logs.push(message) } })
    : { dispose() {} }
  cleanups.push(() => { links.dispose(); terminal.dispose() })
  return {
    terminal, screen, opened, data, logs, hovers, links,
    get hides() { return state.hides },
  } as Setup
}

interface Mods { shift?: boolean; alt?: boolean }
const point = (row: number, col: number) => ({ clientX: (col - 0.5) * CW, clientY: (row - 0.5) * CH })
function mouse(target: HTMLElement, type: string, row: number, col: number, mods: Mods = {}, init: MouseEventInit = {}): MouseEvent {
  const event = new MouseEvent(type, {
    bubbles: true, cancelable: true, detail: 1, button: 0,
    buttons: type === 'mouseup' || type === 'mousemove' ? 0 : 1,
    shiftKey: !!mods.shift, altKey: !!mods.alt, ...point(row, col), ...init,
  })
  target.dispatchEvent(event)
  return event
}
function click(s: Setup, row: number, col: number, mods: Mods = {}) {
  mouse(s.screen, 'mousemove', row, col, mods)
  mouse(s.screen, 'mousedown', row, col, mods)
  mouse(s.screen, 'mouseup', row, col, mods)
}
const pressReports = (data: string[]) => data.filter(d => /^\x1b\[<\d+;\d+;\d+[Mm]$/.test(d) && !/^\x1b\[<(3[2-9]|[4-9]\d)/.test(d))
const shiftClickLogs = (logs: string[]) => logs.filter(l => l.includes('shift-click under mouse tracking'))

describe('xterm internals the module reads (run when upgrading xterm)', () => {
  test('link providers: OSC 8 first, then the ones registered in order', async () => {
    const s = await setup({ attach: false })
    const providers = terminalLinkProviders(s.terminal)
    expect(providers).toBeDefined()
    expect(providers!.length).toBe(3)
    expect(linkAt(providers!, { x: LINK_COL, y: ROW_OSC8 }, COLS)?.text).toBe(OSC8_TARGET)
    expect(linkAt(providers!, { x: LINK_COL, y: ROW_WEB }, COLS)?.text).toBe(WEB_URL)
    expect(linkAt(providers!, { x: LINK_COL, y: ROW_FILE }, COLS)?.text).toBe(FILE_URL)
    expect(linkAt(providers!, { x: 2, y: ROW_WEB }, COLS)).toBeUndefined()
    expect(s.terminal.modes.mouseTrackingMode).toBe('any')
  })

  test('an object without the shape reads as unavailable', () => {
    expect(terminalLinkProviders(undefined)).toBeUndefined()
    expect(terminalLinkProviders({})).toBeUndefined()
    expect(terminalLinkProviders({ _core: { _linkProviderService: { linkProviders: [{}] } } })).toBeUndefined()
  })
})

describe('mouse tracking on: Shift + click opens the link (BUG-255)', () => {
  test('https (WebLinksAddon): opened once, no press / release report to the program', async () => {
    const s = await setup()
    click(s, ROW_WEB, LINK_COL + 3, { shift: true })
    expect(s.opened).toEqual([WEB_URL])
    expect(pressReports(s.data)).toEqual([])
    expect(shiftClickLogs(s.logs)).toEqual([`[terminal-links] shift-click under mouse tracking scheme=https: length=${WEB_URL.length}`])
  })

  test('file:/// (BAT provider) and an OSC 8 file: link', async () => {
    const s = await setup()
    click(s, ROW_FILE, LINK_COL + 5, { shift: true })
    click(s, ROW_OSC8_FILE, LINK_COL + 1, { shift: true })
    expect(s.opened).toEqual([FILE_URL, OSC8_FILE_TARGET])
  })

  test('OSC 8 https opens its target; javascript: is refused (scheme and length logged only)', async () => {
    const s = await setup()
    click(s, ROW_OSC8, LINK_COL + 1, { shift: true })
    click(s, ROW_BAD, LINK_COL + 1, { shift: true })
    expect(s.opened).toEqual([OSC8_TARGET])
    expect(s.logs.filter(l => l.includes('refused'))).toEqual([`[terminal-links] refused OSC 8 link scheme=javascript: length=${BAD_TARGET.length}`])
    expect(s.logs.join('\n')).not.toContain(BAD_TARGET)
  })

  test('the row is blank at the release (a redraw in progress): the link seen at the press opens', async () => {
    const s = await setup()
    mouse(s.screen, 'mousemove', ROW_WEB, LINK_COL, { shift: true })
    mouse(s.screen, 'mousedown', ROW_WEB, LINK_COL, { shift: true })
    await write(s.terminal, `${ESC}[${ROW_WEB};1H${ESC}[2K`)
    mouse(s.screen, 'mouseup', ROW_WEB, LINK_COL, { shift: true })
    expect(s.opened).toEqual([WEB_URL])
  })

  test('the row is blank at the press and drawn again at the release: opens', async () => {
    const s = await setup()
    await write(s.terminal, `${ESC}[${ROW_WEB};1H${ESC}[2K`)
    mouse(s.screen, 'mousedown', ROW_WEB, LINK_COL, { shift: true })
    await write(s.terminal, at(ROW_WEB, `web: ${WEB_URL}  end`))
    mouse(s.screen, 'mouseup', ROW_WEB, LINK_COL, { shift: true })
    expect(s.opened).toEqual([WEB_URL])
  })

  test('outside a link, Shift + click opens nothing', async () => {
    const s = await setup()
    click(s, ROW_WEB, 2, { shift: true })
    click(s, ROW_TEXT, 3, { shift: true })
    expect(s.opened).toEqual([])
    expect(shiftClickLogs(s.logs)).toEqual([])
  })
})

describe('unchanged behaviour', () => {
  test('click without Shift: press and release are reported to the program; the module does not activate', async () => {
    const s = await setup()
    click(s, ROW_WEB, LINK_COL + 3)
    const reports = pressReports(s.data)
    expect(reports).toEqual([`${ESC}[<0;${LINK_COL + 3};${ROW_WEB}M`, `${ESC}[<0;${LINK_COL + 3};${ROW_WEB}m`])
    expect(shiftClickLogs(s.logs)).toEqual([])
    // xterm's own Linkifier still activates a link it hovers, as before T1030 (once)
    expect(s.opened.length).toBeLessThanOrEqual(1)
  })

  test('Alt + click (not the Shift bypass on Windows / Linux) is reported and not activated by the module', async () => {
    const s = await setup()
    click(s, ROW_WEB, LINK_COL + 3, { alt: true })
    expect(pressReports(s.data)).toEqual([`${ESC}[<8;${LINK_COL + 3};${ROW_WEB}M`, `${ESC}[<8;${LINK_COL + 3};${ROW_WEB}m`])
    expect(shiftClickLogs(s.logs)).toEqual([])
  })

  // Ends past the link: xterm's own Linkifier opens a link when press and release are both on it,
  // a drag included (as before T1030, with or without tracking), so that case is not the module's.
  test('Shift + drag that starts on a link selects and opens nothing (T0571)', async () => {
    const s = await setup()
    const end = LINK_COL + WEB_URL.length + 2
    mouse(s.screen, 'mousemove', ROW_WEB, LINK_COL, { shift: true })
    mouse(s.screen, 'mousedown', ROW_WEB, LINK_COL, { shift: true })
    mouse(s.screen, 'mousemove', ROW_WEB, end, { shift: true }, { buttons: 1 })
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, buttons: 1, shiftKey: true, ...point(ROW_WEB, end) }))
    mouse(s.screen, 'mouseup', ROW_WEB, end, { shift: true })
    expect(s.opened).toEqual([])
    expect(shiftClickLogs(s.logs)).toEqual([])
    expect(s.terminal.hasSelection()).toBe(true)
    expect(s.terminal.getSelection()).toContain('https://')
    expect(pressReports(s.data)).toEqual([])
  })

  test('mouse tracking off: the module does nothing (the link opens through xterm as before)', async () => {
    const s = await setup({ tracking: false })
    expect(s.terminal.modes.mouseTrackingMode).toBe('none')
    click(s, ROW_WEB, LINK_COL + 3, { shift: true })
    click(s, ROW_FILE, LINK_COL + 3)
    expect(shiftClickLogs(s.logs)).toEqual([])
    expect(s.opened).toEqual([WEB_URL, FILE_URL])
    expect(s.screen.style.cursor).toBe('')
  })

  test('without the module the same Shift + click opens once too (the gate keeps the module from adding a second open)', async () => {
    const s = await setup()
    click(s, ROW_WEB, LINK_COL + 3, { shift: true })
    click(s, ROW_OSC8, LINK_COL + 1, { shift: true })
    expect(s.opened).toEqual([WEB_URL, OSC8_TARGET])
  })
})

describe('hover with Shift held', () => {
  test('pointer cursor and the OSC 8 target tooltip; cleared without Shift and on leaving', async () => {
    const s = await setup()
    mouse(s.screen, 'mousemove', ROW_OSC8, LINK_COL + 1, { shift: true })
    expect(s.screen.style.cursor).toBe('pointer')
    expect(s.hovers).toContain(OSC8_TARGET)
    const hidesBefore = s.hides
    mouse(s.screen, 'mousemove', ROW_OSC8, LINK_COL + 2)
    expect(s.screen.style.cursor).toBe('')
    expect(s.hides).toBeGreaterThan(hidesBefore)
    mouse(s.screen, 'mousemove', ROW_WEB, LINK_COL, { shift: true })
    expect(s.screen.style.cursor).toBe('pointer')
    s.terminal.element!.dispatchEvent(new MouseEvent('mouseleave'))
    expect(s.screen.style.cursor).toBe('')
  })

  test('Shift pressed and released while the pointer rests on a link', async () => {
    const s = await setup()
    mouse(s.screen, 'mousemove', ROW_WEB, LINK_COL)
    expect(s.screen.style.cursor).toBe('')
    const textarea = s.terminal.element!.querySelector('textarea')!
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true, bubbles: true }))
    expect(s.screen.style.cursor).toBe('pointer')
    textarea.dispatchEvent(new KeyboardEvent('keyup', { key: 'Shift', bubbles: true }))
    expect(s.screen.style.cursor).toBe('')
  })
})

describe('only observes', () => {
  function fakeTerminal(mode: string, link: { text: string; activate: (e: MouseEvent) => void }) {
    const element = document.createElement('div')
    const screen = document.createElement('div')
    screen.className = 'xterm-screen'
    element.appendChild(screen)
    document.body.appendChild(element)
    screen.getBoundingClientRect = () => ({ left: 0, top: 0, width: COLS * CW, height: ROWS * CH, right: 0, bottom: 0, x: 0, y: 0, toJSON() {} })
    const terminal: TrackingLinkTerminal = { cols: COLS, rows: ROWS, element, modes: { mouseTrackingMode: mode }, buffer: { active: { viewportY: 0 } } }
    const providers = [{
      provideLinks(_y: number, cb: (links: { text: string; range: { start: { x: number; y: number }; end: { x: number; y: number } }; activate: (e: MouseEvent, t: string) => void }[] | undefined) => void) {
        cb([{ text: link.text, range: { start: { x: 1, y: 1 }, end: { x: 40, y: 1 } }, activate: link.activate }])
      },
    }]
    return { terminal, screen, providers }
  }

  test('no listener prevents, stops or changes a mouse or key event', () => {
    const activate = vi.fn()
    const { terminal, screen, providers } = fakeTerminal('any', { text: WEB_URL, activate })
    const links = attachTrackingLinkClicks(terminal, { log: () => {}, providers: () => providers })
    cleanups.push(() => links.dispose())
    const reached: string[] = []
    screen.addEventListener('mousedown', e => reached.push(e.type))
    screen.addEventListener('mouseup', e => reached.push(e.type))
    screen.addEventListener('mousemove', e => reached.push(e.type))
    const spies: ReturnType<typeof vi.spyOn>[] = [
      vi.spyOn(Event.prototype, 'preventDefault'),
      vi.spyOn(Event.prototype, 'stopPropagation'),
      vi.spyOn(Event.prototype, 'stopImmediatePropagation'),
    ]
    try {
      for (const shift of [false, true]) {
        mouse(screen, 'mousemove', 1, 3, { shift })
        mouse(screen, 'mousedown', 1, 3, { shift })
        mouse(screen, 'mouseup', 1, 3, { shift })
      }
      screen.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }))
      for (const spy of spies) expect(spy).not.toHaveBeenCalled()
    } finally {
      for (const spy of spies) spy.mockRestore()
    }
    expect(reached).toEqual(['mousemove', 'mousedown', 'mouseup', 'mousemove', 'mousedown', 'mouseup'])
    expect(activate).toHaveBeenCalledTimes(1)
  })

  test('x10 / vt200 / drag tracking count as tracking; none does not', () => {
    for (const mode of ['x10', 'vt200', 'drag', 'any', 'none']) {
      const activate = vi.fn()
      const { terminal, screen, providers } = fakeTerminal(mode, { text: WEB_URL, activate })
      const links = attachTrackingLinkClicks(terminal, { log: () => {}, providers: () => providers })
      mouse(screen, 'mousedown', 1, 3, { shift: true })
      mouse(screen, 'mouseup', 1, 3, { shift: true })
      links.dispose()
      expect(activate, mode).toHaveBeenCalledTimes(mode === 'none' ? 0 : 1)
    }
  })

  test('unreadable providers: one log line, nothing activated, no throw', () => {
    const activate = vi.fn()
    const { terminal, screen } = fakeTerminal('any', { text: WEB_URL, activate })
    const logs: string[] = []
    const links = attachTrackingLinkClicks(terminal, { log: m => { logs.push(m) }, providers: () => undefined })
    cleanups.push(() => links.dispose())
    for (let i = 0; i < 2; i++) {
      mouse(screen, 'mousedown', 1, 3, { shift: true })
      mouse(screen, 'mouseup', 1, 3, { shift: true })
    }
    expect(activate).not.toHaveBeenCalled()
    expect(logs).toEqual(['[terminal-links] shift-click links off: xterm link providers not readable'])
  })

  test('a second click of a double-click (detail 2) does not activate again', () => {
    const activate = vi.fn()
    const { terminal, screen, providers } = fakeTerminal('any', { text: WEB_URL, activate })
    const links = attachTrackingLinkClicks(terminal, { log: () => {}, providers: () => providers })
    cleanups.push(() => links.dispose())
    mouse(screen, 'mousedown', 1, 3, { shift: true })
    mouse(screen, 'mouseup', 1, 3, { shift: true })
    mouse(screen, 'mousedown', 1, 3, { shift: true }, { detail: 2 })
    mouse(screen, 'mouseup', 1, 3, { shift: true }, { detail: 2 })
    expect(activate).toHaveBeenCalledTimes(1)
  })
})

describe('helpers', () => {
  test('cellAtPoint: 1-based cell, viewport offset, outside / no size → undefined', () => {
    const rect = { left: 100, top: 50, width: COLS * CW, height: ROWS * CH }
    expect(cellAtPoint(rect, COLS, ROWS, 0, 100, 50)).toEqual({ x: 1, y: 1 })
    expect(cellAtPoint(rect, COLS, ROWS, 0, 100 + 15, 50 + 45)).toEqual({ x: 2, y: 3 })
    expect(cellAtPoint(rect, COLS, ROWS, 30, 100 + 15, 50 + 45)).toEqual({ x: 2, y: 33 })
    expect(cellAtPoint(rect, COLS, ROWS, 0, 100 + COLS * CW - 1, 50 + ROWS * CH - 1)).toEqual({ x: COLS, y: ROWS })
    expect(cellAtPoint(rect, COLS, ROWS, 0, 99, 60)).toBeUndefined()
    expect(cellAtPoint(rect, COLS, ROWS, 0, 100 + COLS * CW, 60)).toBeUndefined()
    expect(cellAtPoint({ left: 0, top: 0, width: 0, height: 0 }, COLS, ROWS, 0, 0, 0)).toBeUndefined()
  })

  test('rangeContains: end inclusive, across wrapped rows', () => {
    const range = { start: { x: 70, y: 3 }, end: { x: 5, y: 4 } }
    expect(rangeContains(range, { x: 70, y: 3 }, COLS)).toBe(true)
    expect(rangeContains(range, { x: 80, y: 3 }, COLS)).toBe(true)
    expect(rangeContains(range, { x: 5, y: 4 }, COLS)).toBe(true)
    expect(rangeContains(range, { x: 6, y: 4 }, COLS)).toBe(false)
    expect(rangeContains(range, { x: 69, y: 3 }, COLS)).toBe(false)
  })

  test('createLinkActivationGate: the first claim of an event wins; no event always passes', () => {
    const claim = createLinkActivationGate()
    const a = new MouseEvent('mouseup')
    const b = new MouseEvent('mouseup')
    expect(claim(a)).toBe(true)
    expect(claim(a)).toBe(false)
    expect(claim(b)).toBe(true)
    expect(claim(undefined)).toBe(true)
    expect(claim(undefined)).toBe(true)
  })
})
