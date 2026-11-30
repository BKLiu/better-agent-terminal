/**
 * BUG-253 / T1026 (D639, U-119: A): a normal-buffer terminal tab that sat at the bottom stays there
 * across a resize and a `CSI 3J`, and tells TerminalPanel when it is scrolled up (the "scroll to
 * bottom" button).
 *
 * Why (T1024): xterm 5.5 turns every DOM `scroll` of `.xterm-viewport` it did not cause into a user
 * scroll (`Viewport._handleScroll` → `isUserScrolling = true`), after which output no longer follows.
 * Two browser-made scrolls hit that path:
 *  1. the container grows before the (debounced) fit: the browser clamps scrollTop → ~5 rows up
 *     (every normal-buffer tab, e.g. pwsh after maximizing);
 *  2. `CSI 3J` shrinks the scroll area to one screen: the clamp to 0 arrives asynchronously, often after
 *     the program (agy 1.5.20 on every resize) has reprinted the whole conversation → stuck at the top.
 * Those scrolls do not fire xterm's public `onScroll` (VIEWPORT source, `suppressScrollEvent`), so the
 * DOM `scroll` of `.xterm-viewport` is watched as well.
 *
 * Rules:
 *  - "stuck to the bottom" changes only on a real user scroll: a wheel, a key, a pointer held down on
 *    the terminal (scrollbar drag, selection), a touch — trusted events only (`isTrusted`), so BAT's
 *    synthetic Enter (dispatchEnter) does not count. 🔴 A user who scrolled up is never pulled down.
 *  - A ResizeObserver notification, an xterm resize, a `CSI 3J`, and a DOM scroll that comes with a new
 *    `.xterm-viewport` height (the clamp can arrive before the observer callback) start a guard: while it lasts,
 *    scrolls the user did not make leave the state as it was, and a tab that was at the bottom is
 *    scrolled back with `terminal.scrollToBottom()` (after the fit, after each parsed write, after the
 *    late DOM scroll, and once when the guard ends).
 *  - Outside a guard a scroll the user did not make is taken as xterm reports it (as before T1026).
 *  - 🔴 Only the normal buffer: in the alternate buffer (claude fullscreen, codex) nothing is done and
 *    the button never shows. 🔴 Never writes the PTY; the `CSI 3J` handler only reads (returns false).
 *
 * TerminalPanel only wires it (attachTerminalStickToBottom, noteResizeObserved, scrollToBottom). Tested
 * with a real xterm 5.5 instance (`__tests__/terminal-stick-to-bottom.test.ts`): run it when upgrading
 * xterm. Details: docs/agent-guide/terminal-stick-to-bottom.md.
 */

/**
 * Guard after the last ResizeObserver notification. TerminalPanel fits 200 ms after the last one
 * (debounce), the PTY resize then reaches the program, and T1024 measured agy's `CSI 2J`＋`3J` about
 * 150–200 ms after the fit and the late clamped DOM scroll ~400 ms after the notification. 1.5 s leaves
 * room for a busy renderer or a remote PTY.
 */
export const RESIZE_GUARD_MS = 1500
/** Guard after an xterm resize from any path (fit after activation, settings, the redraw button). */
export const FIT_GUARD_MS = 1000
/**
 * Guard after each `CSI 3J`. The browser's clamp of scrollTop to 0 comes as an asynchronous DOM
 * scroll after the batch is parsed (T1024: ~20 ms after agy's reprint); 1 s is a wide margin.
 */
export const CLEAR_GUARD_MS = 1000
/**
 * How long after a wheel / key / pointer release a scroll counts as the user's: xterm 5.5 scrolls on
 * the next DOM `scroll` event (a frame later for the wheel), Shift+PageUp / PageDown at once.
 */
export const USER_INTENT_GRACE_MS = 300

export interface Disposable { dispose(): void }

/** What the module reads of a buffer (xterm's `IBuffer`). */
export interface StickToBottomBuffer {
  readonly type: string
  readonly viewportY: number
  readonly baseY: number
}

/** The part of an xterm `Terminal` the module uses. */
export interface StickToBottomTerminal {
  readonly element?: HTMLElement
  readonly buffer: {
    readonly active: StickToBottomBuffer
    onBufferChange(listener: () => void): Disposable
  }
  readonly parser: {
    registerCsiHandler(id: { final: string }, callback: (params: (number | number[])[]) => boolean): Disposable
  }
  scrollToBottom(): void
  onScroll(listener: () => void): Disposable
  onWriteParsed(listener: () => void): Disposable
  onResize(listener: () => void): Disposable
}

export interface StickToBottomOptions {
  /** Called when "normal buffer and scrolled up" changes (the button). */
  onScrolledUpChange?: (scrolledUp: boolean) => void
  log?: (message: string) => void
  now?: () => number
  setTimer?: (fn: () => void, ms: number) => unknown
  clearTimer?: (handle: unknown) => void
  /** Runs a correction after the current xterm call stack (scrollLines → onScroll). */
  defer?: (fn: () => void) => void
  /** Which DOM events are the user's (default: `isTrusted`). */
  isUserEvent?: (event: Event) => boolean
  /**
   * The viewport element's current height (`.xterm-viewport` `clientHeight`). A DOM scroll that comes
   * with a different height than last seen is the browser's clamp after a layout change: it starts the
   * resize guard itself, because that scroll event may arrive before the ResizeObserver callback
   * (measured in T1026's isolated instance: 7 ms after a maximize, the observer at 23 ms).
   */
  viewportHeight?: () => number
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/** Normal buffer and the viewport above the bottom. Anything unreadable → false. */
export function isScrolledUp(buffer: StickToBottomBuffer | undefined): boolean {
  if (!buffer || buffer.type !== 'normal') return false
  return isNumber(buffer.viewportY) && isNumber(buffer.baseY) && buffer.viewportY < buffer.baseY
}

/** `CSI 3 J` (ED 3, erase the scrollback). `params` as xterm's CSI handler gets them. */
export function isEraseScrollback(params: readonly (number | number[])[]): boolean {
  return params.length > 0 && params[0] === 3
}

export class TerminalStickToBottom {
  private stuckToBottom = true
  private userUntil = 0
  private pointerDown = false
  private guardUntil = 0
  private guardTimer: unknown = null
  private correctionPending = false
  private loggedThisGuard = false
  private lastScrolledUp = false
  private lastViewportHeight: number | undefined
  private disposed = false
  private readonly owned: Disposable[] = []
  private readonly now: () => number
  private readonly setTimer: (fn: () => void, ms: number) => unknown
  private readonly clearTimer: (handle: unknown) => void
  private readonly defer: (fn: () => void) => void

  constructor(private readonly terminal: StickToBottomTerminal, private readonly options: StickToBottomOptions = {}) {
    this.now = options.now ?? (() => performance.now())
    this.setTimer = options.setTimer ?? ((fn, ms) => setTimeout(fn, ms))
    this.clearTimer = options.clearTimer ?? (handle => clearTimeout(handle as ReturnType<typeof setTimeout>))
    this.defer = options.defer ?? (fn => queueMicrotask(fn))
    this.lastScrolledUp = isScrolledUp(this.buffer())
    this.lastViewportHeight = this.readViewportHeight()
  }

  /** Whether the tab follows output at the bottom (the user's last choice). */
  get stuck(): boolean { return this.stuckToBottom }
  /** Normal buffer and scrolled up: the button shows. */
  get scrolledUp(): boolean { return isScrolledUp(this.buffer()) }
  /** A guard (resize / `CSI 3J`) is running. */
  get guarding(): boolean { return this.now() < this.guardUntil }

  /** A wheel / key / touch move of the user's. */
  noteUserIntent(): void {
    this.userUntil = Math.max(this.userUntil, this.now() + USER_INTENT_GRACE_MS)
  }

  /** A pointer pressed on the terminal (scrollbar drag, selection): every scroll until release is the user's. */
  notePointerDown(): void { this.pointerDown = true }

  notePointerUp(): void {
    if (!this.pointerDown) return
    this.pointerDown = false
    this.noteUserIntent()
  }

  /** TerminalPanel's ResizeObserver saw the container change (before the debounced fit). */
  noteResizeObserved(): void {
    this.lastViewportHeight = this.readViewportHeight()
    this.startGuard(RESIZE_GUARD_MS)
  }

  /** xterm resized (any fit path). */
  noteTerminalResized(): void {
    this.lastViewportHeight = this.readViewportHeight()
    this.startGuard(FIT_GUARD_MS)
    this.scheduleCorrection()
    this.report()
  }

  /** A `CSI 3J` is about to be handled by xterm (the state before it is kept). */
  noteEraseScrollback(): void {
    if (this.buffer()?.type !== 'normal') return
    this.startGuard(CLEAR_GUARD_MS)
  }

  /** A write batch was parsed. */
  noteWriteParsed(): void {
    if (this.guarding) this.correct('write')
    this.report()
  }

  /** The viewport moved: xterm's `onScroll` (inside scrollLines) or the DOM scroll of `.xterm-viewport`. */
  noteScroll(source: 'xterm' | 'dom'): void {
    if (source === 'dom') {
      const height = this.readViewportHeight()
      if (height !== undefined && height !== this.lastViewportHeight) {
        this.lastViewportHeight = height
        this.startGuard(RESIZE_GUARD_MS) // the layout changed: a clamp, before the ResizeObserver callback
      }
    }
    this.report()
    const buffer = this.buffer()
    if (!buffer || buffer.type !== 'normal') return
    const atBottom = !isScrolledUp(buffer)
    if (this.userActive()) {
      this.stuckToBottom = atBottom
      return
    }
    if (this.guarding) {
      if (!atBottom && this.stuckToBottom) {
        if (source === 'dom') this.correct('scroll')
        else this.scheduleCorrection()
      }
      return
    }
    this.stuckToBottom = atBottom
  }

  noteBufferChange(): void { this.report() }

  /** The button: back to the bottom, following output again. */
  scrollToBottom(): void {
    this.stuckToBottom = true
    this.terminal.scrollToBottom()
    this.report()
  }

  /** Disposed together with this instance (the listeners attachTerminalStickToBottom adds). */
  own(disposable: Disposable): void {
    if (disposable && typeof disposable.dispose === 'function') this.owned.push(disposable)
  }

  dispose(): void {
    this.disposed = true
    if (this.guardTimer !== null) this.clearTimer(this.guardTimer)
    this.guardTimer = null
    for (const d of this.owned.splice(0)) d.dispose()
  }

  private buffer(): StickToBottomBuffer | undefined {
    try {
      return this.terminal.buffer?.active
    } catch {
      return undefined
    }
  }

  private readViewportHeight(): number | undefined {
    try {
      const height = this.options.viewportHeight?.()
      return isNumber(height) ? height : undefined
    } catch {
      return undefined
    }
  }

  private userActive(): boolean {
    return this.pointerDown || this.now() < this.userUntil
  }

  private startGuard(ms: number): void {
    if (this.disposed) return
    const now = this.now()
    if (now >= this.guardUntil) this.loggedThisGuard = false
    const until = now + ms
    if (until <= this.guardUntil) return
    this.guardUntil = until
    if (this.guardTimer !== null) this.clearTimer(this.guardTimer)
    this.guardTimer = this.setTimer(() => this.endGuard(), ms)
  }

  private endGuard(): void {
    this.guardTimer = null
    if (this.disposed) return
    const left = this.guardUntil - this.now()
    if (left > 0) {
      this.guardTimer = this.setTimer(() => this.endGuard(), left)
      return
    }
    this.correct('settle')
    this.report()
  }

  private scheduleCorrection(): void {
    if (this.correctionPending) return
    this.correctionPending = true
    this.defer(() => {
      this.correctionPending = false
      if (this.disposed) return
      this.correct('deferred')
      this.report()
    })
  }

  /** At the bottom again when the tab was stuck there and the user is not scrolling. */
  private correct(cause: string): void {
    if (this.disposed || !this.stuckToBottom || this.userActive()) return
    const buffer = this.buffer()
    if (!isScrolledUp(buffer)) return
    const from = buffer as StickToBottomBuffer
    if (!this.loggedThisGuard) {
      this.loggedThisGuard = true
      this.options.log?.(`[stick-to-bottom] back to the bottom: ${cause} viewportY=${from.viewportY} baseY=${from.baseY}`)
    }
    this.terminal.scrollToBottom()
  }

  private report(): void {
    const scrolledUp = isScrolledUp(this.buffer())
    if (scrolledUp === this.lastScrolledUp) return
    this.lastScrolledUp = scrolledUp
    this.options.onScrolledUpChange?.(scrolledUp)
  }
}

/**
 * Wires a TerminalStickToBottom to an opened xterm: its events, the DOM scroll of `.xterm-viewport`,
 * and the user's wheel / keys / pointer on the terminal element (capture, trusted events only).
 */
export function attachTerminalStickToBottom(
  terminal: StickToBottomTerminal,
  options: StickToBottomOptions = {},
): TerminalStickToBottom {
  const element = terminal.element
  const viewport = element?.querySelector?.('.xterm-viewport') as HTMLElement | null | undefined
  const stick = new TerminalStickToBottom(terminal, {
    ...(viewport ? { viewportHeight: () => viewport.clientHeight } : {}),
    ...options,
  })
  const isUserEvent = options.isUserEvent ?? ((event: Event) => event.isTrusted)
  const listen = (target: EventTarget | null | undefined, type: string, fn: (event: Event) => void, opts: AddEventListenerOptions) => {
    if (!target?.addEventListener) return
    target.addEventListener(type, fn, opts)
    stick.own({ dispose: () => target.removeEventListener(type, fn, opts) })
  }
  const track = (d: Disposable | undefined) => { if (d) stick.own(d) }

  track(terminal.onScroll(() => stick.noteScroll('xterm')))
  track(terminal.onWriteParsed(() => stick.noteWriteParsed()))
  track(terminal.onResize(() => stick.noteTerminalResized()))
  track(terminal.buffer.onBufferChange(() => stick.noteBufferChange()))
  track(terminal.parser.registerCsiHandler({ final: 'J' }, (params) => {
    if (isEraseScrollback(params)) stick.noteEraseScrollback()
    return false // xterm still erases: only read
  }))

  // Added after xterm's own listener (open() registers it first): the buffer has moved by now.
  listen(viewport, 'scroll', () => stick.noteScroll('dom'), { passive: true })
  const intent = (event: Event) => { if (isUserEvent(event)) stick.noteUserIntent() }
  const press = (event: Event) => { if (isUserEvent(event)) stick.notePointerDown() }
  const release = () => stick.notePointerUp()
  listen(element, 'wheel', intent, { capture: true, passive: true })
  listen(element, 'keydown', intent, { capture: true })
  listen(element, 'touchmove', intent, { capture: true, passive: true })
  listen(element, 'mousedown', press, { capture: true })
  listen(element, 'touchstart', press, { capture: true, passive: true })
  const doc = element?.ownerDocument
  listen(doc, 'mouseup', release, { capture: true })
  listen(doc, 'touchend', release, { capture: true })
  listen(doc, 'touchcancel', release, { capture: true })
  listen(doc?.defaultView, 'blur', release, {})
  return stick
}
