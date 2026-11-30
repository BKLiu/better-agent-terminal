/**
 * BUG-253 / T1026: a real xterm 5.5.0 instance opened in jsdom. The browser's clamped DOM scroll is
 * replayed the way xterm's `Viewport._handleScroll` takes it — `scrollLines(diff, true,
 * ScrollSource.VIEWPORT)` (sets `isUserScrolling`, fires no public `onScroll`) and then the DOM `scroll`
 * event of `.xterm-viewport` (xterm's own handler returns early in jsdom: no `offsetParent`).
 * Run this file when upgrading xterm: the control tests pin the xterm behaviour the fix relies on.
 */
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { Terminal } from '@xterm/xterm'
import {
  attachTerminalStickToBottom,
  CLEAR_GUARD_MS,
  FIT_GUARD_MS,
  isEraseScrollback,
  isScrolledUp,
  RESIZE_GUARD_MS,
  USER_INTENT_GRACE_MS,
  type TerminalStickToBottom,
} from '../terminal-stick-to-bottom'

beforeAll(() => {
  // jsdom has no matchMedia; xterm's DPR listener asks for it on open()
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }),
    })
  }
})

const opened: Terminal[] = []
const attached: TerminalStickToBottom[] = []
afterEach(() => {
  for (const stick of attached.splice(0)) stick.dispose()
  for (const terminal of opened.splice(0)) terminal.dispose()
  document.body.innerHTML = ''
})

/** A controllable clock and timer queue (xterm's own write timers stay real). */
function fakeClock() {
  let now = 0
  let timers: { at: number; fn: () => void }[] = []
  return {
    now: () => now,
    setTimer: (fn: () => void, ms: number) => {
      const timer = { at: now + ms, fn }
      timers.push(timer)
      return timer
    },
    clearTimer: (handle: unknown) => { timers = timers.filter(t => t !== handle) },
    advance(ms: number) {
      const until = now + ms
      for (;;) {
        const due = timers.filter(t => t.at <= until).sort((a, b) => a.at - b.at)[0]
        if (!due) break
        timers = timers.filter(t => t !== due)
        now = due.at
        due.fn()
      }
      now = until
    },
  }
}

const written = (terminal: Terminal, data: string) => new Promise<void>(resolve => terminal.write(data, resolve))
const settled = () => new Promise<void>(resolve => setTimeout(resolve, 0))
const lines = (from: number, count: number) => Array.from({ length: count }, (_, i) => `line ${from + i}`).join('\r\n') + '\r\n'

interface Core { scrollLines(disp: number, suppress?: boolean, source?: number): void; _bufferService: { isUserScrolling: boolean } }
const core = (terminal: Terminal) => (terminal as unknown as { _core: Core })._core
const VIEWPORT = 1 // ScrollSource.VIEWPORT (xterm 5.5 `common/Types.d.ts`)
const viewportEl = (terminal: Terminal) => terminal.element!.querySelector('.xterm-viewport') as HTMLElement

/** The browser clamped scrollTop to `row`: what xterm 5.5 makes of that DOM scroll, then the event itself. */
function domScrollTo(terminal: Terminal, row: number): void {
  core(terminal).scrollLines(row - terminal.buffer.active.viewportY, true, VIEWPORT)
  viewportEl(terminal).dispatchEvent(new Event('scroll'))
}

const pos = (terminal: Terminal) => ({ viewportY: terminal.buffer.active.viewportY, baseY: terminal.buffer.active.baseY })

async function openTerminal(fill = 300): Promise<Terminal> {
  const host = document.createElement('div')
  document.body.append(host)
  const terminal = new Terminal({ cols: 80, rows: 24, scrollback: 10000, allowProposedApi: true })
  opened.push(terminal)
  terminal.open(host)
  if (fill > 0) await written(terminal, lines(0, fill))
  return terminal
}

async function setup(opts: { fill?: number; trusted?: boolean } = {}) {
  const terminal = await openTerminal(opts.fill ?? 300)
  // jsdom lays nothing out: the viewport's clientHeight is set by the test (viewportHeight.value)
  const viewportHeight = { value: 481 }
  Object.defineProperty(viewportEl(terminal), 'clientHeight', { configurable: true, get: () => viewportHeight.value })
  const clock = fakeClock()
  const changes: boolean[] = []
  const logs: string[] = []
  const stick = attachTerminalStickToBottom(terminal, {
    now: clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    onScrolledUpChange: v => changes.push(v),
    log: m => logs.push(m),
    // jsdom's dispatched events are never trusted; `trusted: false` keeps the default check
    ...(opts.trusted === false ? {} : { isUserEvent: () => true }),
  })
  attached.push(stick)
  return { terminal, clock, stick, changes, logs, viewportHeight }
}

/** A user wheel (xterm scrolls on the DOM scroll a frame later). */
function userWheelTo(terminal: Terminal, row: number): void {
  terminal.element!.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true }))
  domScrollTo(terminal, row)
}

describe('xterm 5.5 behaviour the fix relies on (controls, no stick-to-bottom)', () => {
  test('a DOM scroll xterm did not cause counts as the user scrolling up: output stops following', async () => {
    const terminal = await openTerminal()
    const onScroll = vi.fn()
    terminal.onScroll(onScroll)
    domScrollTo(terminal, 0)
    expect(onScroll).not.toHaveBeenCalled() // VIEWPORT-source scrolls fire no public onScroll
    expect(core(terminal)._bufferService.isUserScrolling).toBe(true)
    await written(terminal, lines(300, 100))
    expect(pos(terminal).viewportY).toBe(0)
    expect(pos(terminal).baseY).toBeGreaterThan(300)
  })

  test('`CSI 2J 3J H` + a reprint longer than a screen, then the late clamp to 0: left at the top (BUG-253)', async () => {
    const terminal = await openTerminal()
    await written(terminal, '\x1b[2J\x1b[3J\x1b[H' + lines(0, 200))
    expect(pos(terminal).viewportY).toBe(pos(terminal).baseY) // followed while the reprint came in
    domScrollTo(terminal, 0)
    await written(terminal, lines(200, 5))
    expect(pos(terminal).viewportY).toBe(0)
  })

  test('terminal.scrollToBottom() resets isUserScrolling (output follows again)', async () => {
    const terminal = await openTerminal()
    domScrollTo(terminal, 0)
    terminal.scrollToBottom()
    expect(core(terminal)._bufferService.isUserScrolling).toBe(false)
    await written(terminal, lines(300, 10))
    expect(pos(terminal).viewportY).toBe(pos(terminal).baseY)
  })
})

describe('path 1: the container grows before the fit (every normal-buffer tab)', () => {
  test('the clamped DOM scroll inside the resize guard is undone; the fit keeps it at the bottom', async () => {
    const { terminal, stick, logs } = await setup()
    const { baseY } = pos(terminal)
    stick.noteResizeObserved()
    domScrollTo(terminal, baseY - 5) // pwsh after maximizing: 5 rows up
    expect(pos(terminal)).toEqual({ viewportY: baseY, baseY })
    expect(stick.stuck).toBe(true)
    terminal.resize(80, 30) // the debounced fit
    await settled()
    expect(pos(terminal).viewportY).toBe(pos(terminal).baseY)
    await written(terminal, lines(300, 50))
    expect(pos(terminal).viewportY).toBe(pos(terminal).baseY)
    expect(logs[0]).toMatch(/^\[stick-to-bottom\] back to the bottom: scroll /)
  })

  test('the clamp arrives before the ResizeObserver callback (new viewport height): it starts the guard itself', async () => {
    const { terminal, stick, viewportHeight } = await setup()
    const { baseY } = pos(terminal)
    expect(stick.guarding).toBe(false)
    viewportHeight.value = 608 // laid out bigger, the observer has not run yet (T1026 probe: 7 ms vs 23 ms)
    domScrollTo(terminal, baseY - 7)
    expect(stick.guarding).toBe(true)
    expect(stick.stuck).toBe(true)
    expect(pos(terminal)).toEqual({ viewportY: baseY, baseY })
    stick.noteResizeObserved() // the observer, a frame later
    terminal.resize(80, 30)
    await settled()
    expect(pos(terminal).viewportY).toBe(pos(terminal).baseY)
  })

  test('same viewport height, outside a guard: the DOM scroll does not start one', async () => {
    const { terminal, stick } = await setup()
    domScrollTo(terminal, pos(terminal).baseY - 3)
    expect(stick.guarding).toBe(false)
  })

  test('a scroll xterm itself reports inside the guard is corrected after the call stack', async () => {
    const { terminal, stick } = await setup()
    stick.noteResizeObserved()
    terminal.scrollLines(-3)
    await settled()
    expect(pos(terminal).viewportY).toBe(pos(terminal).baseY)
  })

  test('the guard ends with one more check, then lasts no longer', async () => {
    const { terminal, stick, clock } = await setup()
    stick.noteResizeObserved()
    expect(stick.guarding).toBe(true)
    // something left it up without an event the module sees: the end-of-guard check
    core(terminal).scrollLines(-4, true, VIEWPORT)
    clock.advance(RESIZE_GUARD_MS)
    expect(pos(terminal).viewportY).toBe(pos(terminal).baseY)
    expect(stick.guarding).toBe(false)
  })

  test('every notification extends the guard; an xterm resize alone starts one too', async () => {
    const { stick, clock } = await setup()
    stick.noteResizeObserved()
    clock.advance(RESIZE_GUARD_MS - 100)
    stick.noteResizeObserved()
    clock.advance(RESIZE_GUARD_MS - 100)
    expect(stick.guarding).toBe(true)
    clock.advance(200)
    expect(stick.guarding).toBe(false)
    stick.noteTerminalResized()
    expect(stick.guarding).toBe(true)
    clock.advance(FIT_GUARD_MS)
    expect(stick.guarding).toBe(false)
  })

  test('outside a guard a scroll the user did not make is taken as xterm reports it (as before)', async () => {
    const { terminal, stick } = await setup()
    domScrollTo(terminal, pos(terminal).baseY - 5)
    expect(stick.stuck).toBe(false)
    expect(pos(terminal).viewportY).toBe(pos(terminal).baseY - 5)
  })
})

describe('path 2: `CSI 3J` + a reprint of the whole conversation (agy on every resize)', () => {
  test('at the bottom after the reprint and after the late clamp to 0', async () => {
    const { terminal, stick, changes, clock } = await setup()
    stick.noteResizeObserved()
    clock.advance(RESIZE_GUARD_MS) // the clear can come after the resize guard: it has its own
    expect(stick.guarding).toBe(false)
    await written(terminal, '\x1b[2J\x1b[3J\x1b[H' + lines(0, 200))
    expect(stick.guarding).toBe(true)
    expect(pos(terminal).viewportY).toBe(pos(terminal).baseY)
    domScrollTo(terminal, 0) // the asynchronous clamp, after the reprint
    expect(pos(terminal).viewportY).toBe(pos(terminal).baseY)
    await written(terminal, lines(200, 20))
    expect(pos(terminal).viewportY).toBe(pos(terminal).baseY)
    clock.advance(CLEAR_GUARD_MS)
    expect(stick.guarding).toBe(false)
    expect(changes.at(-1) ?? false).toBe(false)
  })

  test('six reprints in a row (maximize, restore, narrower, wider, lower, taller) all end at the bottom', async () => {
    const { terminal, stick, clock } = await setup()
    const sizes: [number, number][] = [[120, 40], [80, 24], [60, 24], [100, 24], [100, 16], [100, 32]]
    for (const [cols, rows] of sizes) {
      stick.noteResizeObserved()
      clock.advance(200)
      terminal.resize(cols, rows)
      await settled()
      await written(terminal, '\x1b[2J\x1b[3J\x1b[H' + lines(0, 200))
      domScrollTo(terminal, 0)
      await written(terminal, '> ')
      expect(pos(terminal).viewportY).toBe(pos(terminal).baseY)
      expect(pos(terminal).baseY).toBeGreaterThan(0)
      clock.advance(RESIZE_GUARD_MS)
    }
  })

  test('the handler only reads: xterm still erases the scrollback', async () => {
    const { terminal } = await setup()
    await written(terminal, '\x1b[3J')
    expect(terminal.buffer.active.length).toBe(terminal.rows)
    expect(pos(terminal)).toEqual({ viewportY: 0, baseY: 0 })
  })

  test('`CSI 2J` alone (no 3) and `CSI ? 3 J` do not start a guard', async () => {
    const { terminal, stick } = await setup()
    await written(terminal, '\x1b[2J\x1b[?3J\x1b[J\x1b[1J')
    expect(stick.guarding).toBe(false)
  })
})

describe('a user who scrolled up is never pulled down', () => {
  test('wheel up, then a resize, a clamp and a `CSI 3J` reprint: stays where xterm leaves it', async () => {
    const { terminal, stick, clock } = await setup()
    userWheelTo(terminal, 100)
    expect(stick.stuck).toBe(false)
    clock.advance(USER_INTENT_GRACE_MS)
    const scrollToBottom = vi.spyOn(terminal, 'scrollToBottom')
    stick.noteResizeObserved()
    domScrollTo(terminal, 95)
    terminal.resize(80, 30)
    await settled()
    await written(terminal, '\x1b[2J\x1b[3J\x1b[H' + lines(0, 200))
    domScrollTo(terminal, 0)
    clock.advance(RESIZE_GUARD_MS)
    expect(scrollToBottom).not.toHaveBeenCalled()
    expect(stick.stuck).toBe(false)
    expect(stick.scrolledUp).toBe(true)
  })

  test('the user scrolling during a guard wins (wheel, key, pointer held down)', async () => {
    const { terminal, stick, clock } = await setup()
    stick.noteResizeObserved()
    userWheelTo(terminal, 200)
    expect(pos(terminal).viewportY).toBe(200)
    expect(stick.stuck).toBe(false)

    userWheelTo(terminal, pos(terminal).baseY) // back down by hand
    expect(stick.stuck).toBe(true)

    clock.advance(USER_INTENT_GRACE_MS)
    terminal.element!.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', shiftKey: true, bubbles: true }))
    terminal.scrollPages(-1) // what xterm does for Shift+PageUp
    await settled()
    expect(stick.stuck).toBe(false)
    expect(stick.scrolledUp).toBe(true)

    clock.advance(USER_INTENT_GRACE_MS)
    terminal.element!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })) // scrollbar drag
    clock.advance(5000) // held long after the grace
    domScrollTo(terminal, 10)
    expect(stick.stuck).toBe(false)
    expect(pos(terminal).viewportY).toBe(10)
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    clock.advance(USER_INTENT_GRACE_MS)
  })

  test('only trusted events are the user: a synthetic wheel / key (BAT\'s dispatchEnter) does not count', async () => {
    const { terminal, stick } = await setup({ trusted: false })
    stick.noteResizeObserved()
    terminal.element!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    terminal.element!.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true }))
    domScrollTo(terminal, 0)
    expect(stick.stuck).toBe(true)
    expect(pos(terminal).viewportY).toBe(pos(terminal).baseY)
  })
})

describe('alternate buffer (claude fullscreen, codex): nothing is done', () => {
  test('no scroll, no guard, never scrolled up', async () => {
    const { terminal, stick, changes, clock } = await setup()
    await written(terminal, '\x1b[?1049h')
    expect(terminal.buffer.active.type).toBe('alternate')
    const scrollToBottom = vi.spyOn(terminal, 'scrollToBottom')
    stick.noteResizeObserved()
    terminal.resize(100, 30)
    await written(terminal, '\x1b[2J\x1b[3J\x1b[H' + lines(0, 10))
    clock.advance(RESIZE_GUARD_MS)
    await settled()
    expect(scrollToBottom).not.toHaveBeenCalled()
    expect(stick.scrolledUp).toBe(false)
    expect(changes).toEqual([])
  })
})

describe('the button condition: normal buffer and viewportY < baseY', () => {
  test('shows when scrolled up, hides at the bottom, in the alternate buffer and after scrollToBottom()', async () => {
    const { terminal, stick, changes, clock } = await setup()
    expect(stick.scrolledUp).toBe(false)
    userWheelTo(terminal, 50)
    expect(changes).toEqual([true])
    clock.advance(USER_INTENT_GRACE_MS)

    await written(terminal, '\x1b[?1049h')
    expect(changes).toEqual([true, false])
    await written(terminal, '\x1b[?1049l')
    expect(changes).toEqual([true, false, true])

    stick.scrollToBottom()
    expect(changes).toEqual([true, false, true, false])
    expect(stick.stuck).toBe(true)
    await written(terminal, lines(300, 10))
    expect(pos(terminal).viewportY).toBe(pos(terminal).baseY)
  })

  test('isScrolledUp / isEraseScrollback', () => {
    expect(isScrolledUp({ type: 'normal', viewportY: 1, baseY: 2 })).toBe(true)
    expect(isScrolledUp({ type: 'normal', viewportY: 2, baseY: 2 })).toBe(false)
    expect(isScrolledUp({ type: 'alternate', viewportY: 0, baseY: 0 })).toBe(false)
    expect(isScrolledUp({ type: 'normal', viewportY: Number.NaN, baseY: 2 })).toBe(false)
    expect(isScrolledUp(undefined)).toBe(false)
    expect(isEraseScrollback([3])).toBe(true)
    for (const params of [[], [0], [1], [2], [[3]]] as (number | number[])[][]) expect(isEraseScrollback(params)).toBe(false)
  })
})

describe('dispose', () => {
  test('removes every listener and the CSI handler', async () => {
    const { terminal, stick } = await setup()
    stick.dispose()
    await written(terminal, '\x1b[3J')
    expect(stick.guarding).toBe(false)
    domScrollTo(terminal, 0)
    expect(pos(terminal).viewportY).toBe(0)
  })
})
