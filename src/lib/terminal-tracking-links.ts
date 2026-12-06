/**
 * BUG-255 / T1030: Shift + click opens a terminal link while the program tracks the mouse.
 *
 * xterm 5.5.0's Linkifier only knows a link while the pointer hovers it: it asks the link providers
 * when the pointer reaches another cell and again when the rows under the link are re-rendered. A
 * re-render that leaves the row blank for a frame (a TUI that redraws its screen: agy full screen
 * redraws on the mouse move reports DECSET 1003 sends, or on its own) drops the link, and it is not
 * asked for again until the pointer moves to another cell. So in agy full screen the pointer never
 * became a hand and no click opened anything (T1028). The same happens without mouse tracking when a
 * program redraws that way; that case is left as it is (T1030 scope: tracking only). A link row
 * redrawn between press and release with the link still there afterwards (a hover underline) is
 * `terminal-link-click.ts` (T1055), for every left click; both share one activation gate.
 *
 * While mouse tracking is on (`isMouseTrackingOn`), a left click with Shift held — xterm does not
 * report it to the program on Windows / Linux (`SelectionService.shouldForceSelection`) — asks the
 * same link providers for the link under the released cell at that moment and activates it, so the
 * link opens through the path it always had (OSC 8 `linkHandler`, WebLinksAddon, the `file:///`
 * provider; T0713 scheme rules). Shift held over a link also shows the pointer cursor and calls the
 * link's own `hover` (the OSC 8 target tooltip).
 *
 * Only observes: no listener here prevents, stops or changes an event, so every mouse report xterm
 * writes to the PTY is unchanged (T0568), a click without Shift still goes to the program, and the
 * Shift + drag selection (T0571) and the Shift + right-click menu (T0568) work as before. Without
 * mouse tracking nothing here runs.
 *
 * The link providers are read from xterm internals (`_core._linkProviderService.linkProviders`,
 * xterm 5.5.0); when that shape is not there the feature is off and one line is logged. Run
 * `src/lib/__tests__/terminal-tracking-links.test.ts` (real xterm) when upgrading xterm.
 */
import type { IBufferRange, ILink, ILinkProvider } from '@xterm/xterm'
import { isMouseTrackingOn } from './terminal-context-menu'
import { uriScheme } from './terminal-file-links'

/** 1-based column, 1-based buffer line (the coordinates `provideLinks` and link ranges use). */
export interface LinkCell {
  x: number
  y: number
}

/** The link providers of an xterm instance, in Linkifier order (OSC 8 first); undefined when unreadable. */
export function terminalLinkProviders(terminal: unknown): readonly ILinkProvider[] | undefined {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const list = (terminal as any)?._core?._linkProviderService?.linkProviders
  if (!Array.isArray(list)) return undefined
  return list.every(p => p && typeof p.provideLinks === 'function') ? list as ILinkProvider[] : undefined
}

/**
 * The cell under a point, from the `.xterm-screen` box: xterm sizes that element to exactly
 * `cols` × `rows` cells. Undefined outside it or when it has no size.
 */
export function cellAtPoint(
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  cols: number,
  rows: number,
  viewportY: number,
  clientX: number,
  clientY: number,
): LinkCell | undefined {
  if (!(rect.width > 0 && rect.height > 0 && cols > 0 && rows > 0)) return undefined
  const px = clientX - rect.left
  const py = clientY - rect.top
  if (!(px >= 0 && py >= 0 && px < rect.width && py < rect.height)) return undefined
  const x = Math.min(cols, Math.floor(px / (rect.width / cols)) + 1)
  const row = Math.min(rows, Math.floor(py / (rect.height / rows)) + 1)
  return { x, y: row + viewportY }
}

/** Same test as xterm's `Linkifier._linkAtPosition` (end inclusive). */
export function rangeContains(range: IBufferRange, cell: LinkCell, cols: number): boolean {
  const lower = range.start.y * cols + range.start.x
  const upper = range.end.y * cols + range.end.x
  const current = cell.y * cols + cell.x
  return lower <= current && current <= upper
}

/**
 * The link at `cell`: the first provider (in order) whose links contain it, as the Linkifier picks
 * it. Only replies given synchronously count (all of BAT's providers and xterm's OSC 8 provider
 * reply synchronously). Links not returned are disposed.
 */
export function linkAt(providers: readonly ILinkProvider[], cell: LinkCell, cols: number): ILink | undefined {
  let found: ILink | undefined
  const unused: ILink[] = []
  for (const provider of providers) {
    let reply: ILink[] | undefined
    provider.provideLinks(cell.y, links => { reply = links })
    for (const link of reply ?? []) {
      if (!found && rangeContains(link.range, cell, cols)) found = link
      else unused.push(link)
    }
  }
  for (const link of unused) link.dispose?.()
  return found
}

/**
 * One activation per mouse event (call it to claim the event); `seen` only asks whether an event was
 * claimed already (T1055: the redrawn-link click asks it before activating, so it stays quiet when
 * the Linkifier or the Shift + click under tracking already opened the link).
 */
export type LinkActivationGate = ((event: Event | undefined) => boolean) & {
  seen(event: Event | undefined): boolean
}

/**
 * One activation per mouse event: the Linkifier activates the link it hovers on mouseup too (it
 * still does whenever the hover survived, e.g. a program that does not redraw), with the same event.
 * Every activation path asks this first; only the first one for an event opens.
 */
export function createLinkActivationGate(): LinkActivationGate {
  const seen = new WeakSet<Event>()
  const claim = (event: Event | undefined) => {
    if (!event) return true
    if (seen.has(event)) return false
    seen.add(event)
    return true
  }
  return Object.assign(claim, { seen: (event: Event | undefined) => !!event && seen.has(event) })
}

/** The part of xterm's `Terminal` this uses. */
export interface TrackingLinkTerminal {
  readonly cols: number
  readonly rows: number
  readonly element: HTMLElement | undefined
  readonly modes: { readonly mouseTrackingMode: string }
  readonly buffer: { readonly active: { readonly viewportY: number } }
  /** xterm's `onRender`; absent = the hover is only looked up on pointer moves and Shift. */
  readonly onRender?: (listener: () => void) => { dispose(): void }
}

export interface TrackingLinkDeps {
  log: (message: string) => void
  /** Defaults to `terminalLinkProviders(terminal)`. */
  providers?: () => readonly ILinkProvider[] | undefined
}

export interface TrackingLinkClicks {
  dispose(): void
}

type PointerEventLike = Pick<MouseEvent, 'clientX' | 'clientY'>

/** Listens on `terminal.element` (after `open()`); see the file comment. */
export function attachTrackingLinkClicks(terminal: TrackingLinkTerminal, deps: TrackingLinkDeps): TrackingLinkClicks {
  const element = terminal.element
  if (!element) return { dispose() {} }
  const providersOf = deps.providers ?? (() => terminalLinkProviders(terminal))
  let unavailableLogged = false
  let press: { cell: LinkCell; link: ILink | undefined } | null = null
  let hovered: { link: ILink; cell: LinkCell; event: MouseEvent } | null = null
  let lastPointer: MouseEvent | null = null
  let shiftHeld = false

  const tracking = () => isMouseTrackingOn(terminal.modes.mouseTrackingMode)
  const screen = () => element.querySelector<HTMLElement>('.xterm-screen')
  const cellOf = (point: PointerEventLike): LinkCell | undefined => {
    const box = screen()?.getBoundingClientRect()
    return box ? cellAtPoint(box, terminal.cols, terminal.rows, terminal.buffer.active.viewportY, point.clientX, point.clientY) : undefined
  }
  const lookup = (cell: LinkCell): ILink | undefined => {
    const providers = providersOf()
    if (!providers) {
      if (!unavailableLogged) {
        unavailableLogged = true
        deps.log('[terminal-links] shift-click links off: xterm link providers not readable')
      }
      return undefined
    }
    return linkAt(providers, cell, terminal.cols)
  }
  const sameLink = (a: ILink, b: ILink) => a.text === b.text
    && a.range.start.x === b.range.start.x && a.range.start.y === b.range.start.y
    && a.range.end.x === b.range.end.x && a.range.end.y === b.range.end.y

  const clearHover = () => {
    if (!hovered) return
    const { link, event } = hovered
    hovered = null
    const el = screen()
    if (el) el.style.cursor = ''
    link.leave?.(event, link.text)
    link.dispose?.()
  }
  const updateHover = (event: MouseEvent, shift: boolean) => {
    if (!shift || !tracking() || (event.buttons ?? 0) !== 0) return clearHover()
    const cell = cellOf(event)
    if (!cell) return clearHover()
    if (hovered && rangeContains(hovered.link.range, cell, terminal.cols)) {
      hovered.cell = cell
      return
    }
    const link = lookup(cell)
    if (hovered && link && sameLink(hovered.link, link)) {
      hovered.cell = cell
      link.dispose?.()
      return
    }
    clearHover()
    if (!link) return
    hovered = { link, cell, event }
    const el = screen()
    if (el) el.style.cursor = 'pointer'
    link.hover?.(event, link.text)
  }

  const dropPress = () => {
    press?.link?.dispose?.()
    press = null
  }
  const onMouseDown = (e: MouseEvent) => {
    dropPress()
    const cell = e.button === 0 && e.shiftKey && tracking() ? cellOf(e) : undefined
    // Looked up at the press too: a redraw may leave the row blank at the release.
    if (cell) press = { cell, link: lookup(cell) }
  }
  const onMouseUp = (e: MouseEvent) => {
    const pressed = press
    press = null
    const releaseLink = (): ILink | undefined => {
      if (!pressed || e.button !== 0 || e.detail > 1 || !tracking()) return undefined
      const cell = cellOf(e)
      if (!cell || cell.x !== pressed.cell.x || cell.y !== pressed.cell.y) return undefined
      // The row as it is now, else as it was at the press, else the link shown under the pointer.
      const now = lookup(cell)
      if (now) return now
      if (pressed.link && rangeContains(pressed.link.range, cell, terminal.cols)) {
        const link = pressed.link
        pressed.link = undefined
        return link
      }
      return hovered && rangeContains(hovered.link.range, cell, terminal.cols) ? hovered.link : undefined
    }
    const link = releaseLink()
    pressed?.link?.dispose?.()
    if (!link) return
    deps.log(`[terminal-links] shift-click under mouse tracking scheme=${uriScheme(link.text) ?? '(unparseable)'} length=${link.text.length}`)
    try {
      link.activate(e, link.text)
    } finally {
      if (link !== hovered?.link) link.dispose?.()
    }
  }
  const onMouseMove = (e: MouseEvent) => {
    lastPointer = e
    shiftHeld = e.shiftKey
    updateHover(e, e.shiftKey)
  }
  const onMouseLeave = () => {
    lastPointer = null
    shiftHeld = false
    dropPress()
    clearHover()
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Shift') return
    shiftHeld = e.type === 'keydown'
    if (lastPointer) updateHover(lastPointer, shiftHeld)
  }
  // A lookup that met a blank row (a redraw in progress) is tried again once the screen is drawn.
  const renderSubscription = terminal.onRender?.(() => {
    if (lastPointer && shiftHeld && !hovered && tracking()) updateHover(lastPointer, true)
  })

  const capture = { capture: true }
  const passiveCapture = { capture: true, passive: true }
  element.addEventListener('mousedown', onMouseDown, capture)
  element.addEventListener('mouseup', onMouseUp, capture)
  element.addEventListener('mousemove', onMouseMove, passiveCapture)
  element.addEventListener('mouseleave', onMouseLeave)
  element.addEventListener('keydown', onKey, capture)
  element.addEventListener('keyup', onKey, capture)
  return {
    dispose() {
      renderSubscription?.dispose()
      dropPress()
      clearHover()
      element.removeEventListener('mousedown', onMouseDown, capture)
      element.removeEventListener('mouseup', onMouseUp, capture)
      element.removeEventListener('mousemove', onMouseMove, passiveCapture)
      element.removeEventListener('mouseleave', onMouseLeave)
      element.removeEventListener('keydown', onKey, capture)
      element.removeEventListener('keyup', onKey, capture)
    },
  }
}
