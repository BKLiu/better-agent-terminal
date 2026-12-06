/**
 * T1055: a left click on a terminal link whose row is redrawn between the press and the release.
 *
 * xterm 5.5.0's Linkifier opens a link on mouseup only when the link object it hovers then is the
 * object it hovered at mousedown (`_mouseDownLink === _currentLink`). A re-render of the link's row
 * makes it drop that object (`leave`) and ask the link providers again, which gives a new object for
 * the same link (`hover`). A program that redraws the row while the button is down (Claude Code
 * underlines a link when the pointer enters it; with more PTY latency, e.g. the Windows PTY holder,
 * that redraw lands after the press) therefore turns the click into nothing.
 *
 * This module follows the link under the pointer through the public `hover` / `leave` callbacks of
 * the three link kinds (OSC 8 `linkHandler`, WebLinksAddon options, the `file:///` provider's links).
 * On the release it calls the hovered link's own activate once, and only when all of these hold
 * (the conditions of the Shift + click under mouse tracking, T1030):
 *
 * - left button at the press and at the release, and `detail ≤ 1` (not the second click of a double-click);
 * - press and release on the same cell (`.xterm-screen` box, as `cellAtPoint`);
 * - no selection made between them (a drag selection);
 * - a link was hovered at the press and a link with the same target is hovered at the release;
 * - no activation path claimed the release yet (`LinkActivationGate.seen`): the Linkifier itself, the
 *   T1030 Shift + click, or a refused OSC 8 scheme. The activate it calls claims the gate again, so a
 *   link is never opened twice for one event.
 *
 * Opening goes through the link's own activate, so the T0713 rules apply unchanged (OSC 8 opens only
 * http / https / file, no confirmation). Only observes: no listener prevents, stops or changes an
 * event, nothing is written to the PTY, the mouse reports xterm sends are unchanged (T0568 / T0672 /
 * T0698). It reads no xterm internals. The log carries the scheme and length only. Run
 * `src/lib/__tests__/terminal-link-click.test.ts` (real xterm) when upgrading xterm.
 */
import type { IDisposable, ILink, ILinkHandler } from '@xterm/xterm'
import type { ILinkProviderOptions } from '@xterm/addon-web-links'
import { uriScheme } from './terminal-file-links'
import { cellAtPoint, type LinkCell } from './terminal-tracking-links'

type Open = (event: MouseEvent) => void

interface HoveredLink {
  target: string
  open: Open
}

/** The part of xterm's `Terminal` this uses. */
export interface LinkClickTerminal {
  readonly cols: number
  readonly rows: number
  readonly element: HTMLElement | undefined
  readonly buffer: { readonly active: { readonly viewportY: number } }
  hasSelection(): boolean
  getSelection(): string
}

export interface RedrawnLinkClickDeps {
  log: (message: string) => void
  /** True when an activation path already claimed this event (`LinkActivationGate.seen`). */
  claimed: (event: MouseEvent) => boolean
}

export interface RedrawnLinkClicks {
  /** The OSC 8 `linkHandler`, followed. */
  followLinkHandler(handler: ILinkHandler): ILinkHandler
  /** A link from a link provider, followed (a copy; its own activate is unchanged). */
  followLink(link: ILink): ILink
  /** WebLinksAddon options that follow its links; `open` is the handler given to the addon. */
  webLinksOptions(open: (event: MouseEvent, uri: string) => void): ILinkProviderOptions
  /** Listens on `terminal.element` (after `open()`). */
  attach(terminal: LinkClickTerminal): IDisposable
}

interface Press {
  cell: LinkCell
  link: HoveredLink
  selection: string
}

export function createRedrawnLinkClicks(deps: RedrawnLinkClickDeps): RedrawnLinkClicks {
  let hovered: HoveredLink | undefined

  const hover = (target: string, open: Open) => { hovered = { target, open } }
  const leave = (target: string) => { if (hovered?.target === target) hovered = undefined }

  return {
    followLinkHandler(handler) {
      return {
        allowNonHttpProtocols: handler.allowNonHttpProtocols,
        activate: (event, text, range) => handler.activate(event, text, range),
        hover(event, text, range) {
          hover(text, e => handler.activate(e, text, range))
          handler.hover?.(event, text, range)
        },
        leave(event, text, range) {
          leave(text)
          handler.leave?.(event, text, range)
        },
      }
    },

    followLink(link) {
      const { activate, hover: linkHover, leave: linkLeave } = link
      return {
        ...link,
        hover(event, text) {
          hover(text, e => activate.call(link, e, text))
          linkHover?.call(link, event, text)
        },
        leave(event, text) {
          leave(text)
          linkLeave?.call(link, event, text)
        },
      }
    },

    webLinksOptions(open) {
      return {
        hover(_event, uri) { hover(uri, e => open(e, uri)) },
        leave(_event, uri) { leave(uri) },
      }
    },

    attach(terminal) {
      const element = terminal.element
      if (!element) return { dispose() {} }
      let press: Press | null = null

      const cellOf = (event: MouseEvent): LinkCell | undefined => {
        const box = element.querySelector<HTMLElement>('.xterm-screen')?.getBoundingClientRect()
        return box ? cellAtPoint(box, terminal.cols, terminal.rows, terminal.buffer.active.viewportY, event.clientX, event.clientY) : undefined
      }
      const selectionNow = () => (terminal.hasSelection() ? terminal.getSelection() : '')
      // Same as the Linkifier: events on an embedder hover widget (the OSC 8 tooltip) are not the terminal's.
      const onHoverWidget = (event: MouseEvent) => {
        const target = event.target as Element | null
        return typeof target?.closest === 'function' && !!target.closest('.xterm-hover')
      }

      // Capture phase: before xterm's own mousedown listeners (selection, mouse reports, Linkifier).
      const onMouseDown = (event: MouseEvent) => {
        press = null
        if (event.button !== 0 || event.detail > 1 || !hovered || onHoverWidget(event)) return
        const cell = cellOf(event)
        if (cell) press = { cell, link: hovered, selection: selectionNow() }
      }
      // Bubble phase on `.xterm`: after the Linkifier's mouseup on `.xterm-screen`.
      const onMouseUp = (event: MouseEvent) => {
        const pressed = press
        press = null
        if (!pressed || event.button !== 0 || event.detail > 1 || onHoverWidget(event)) return
        const cell = cellOf(event)
        if (!cell || cell.x !== pressed.cell.x || cell.y !== pressed.cell.y) return
        const selection = selectionNow()
        if (selection && selection !== pressed.selection) return
        const now = hovered
        if (!now || now.target !== pressed.link.target) return
        if (deps.claimed(event)) return
        deps.log(`[terminal-links] click after link redraw scheme=${uriScheme(now.target) ?? '(unparseable)'} length=${now.target.length}`)
        now.open(event)
      }

      const capture = { capture: true }
      element.addEventListener('mousedown', onMouseDown, capture)
      element.addEventListener('mouseup', onMouseUp)
      return {
        dispose() {
          press = null
          element.removeEventListener('mousedown', onMouseDown, capture)
          element.removeEventListener('mouseup', onMouseUp)
        },
      }
    },
  }
}
