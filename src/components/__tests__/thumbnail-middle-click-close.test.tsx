/**
 * T1054: middle-click on a tab in the thumbnail bar closes it through the same path as ✕
 * (WorkspaceView `handleCloseTerminal`, so the confirm rules are unchanged).
 *   - middle button on the tab (or anything inside it) → onCloseTerminal(id); mousedown default
 *     cancelled so Windows does not enter autoscroll
 *   - left click still focuses, right click still opens the menu, neither closes
 *   - no callback → the middle button is left alone (no preventDefault, no close)
 *   - a middle-click on an item of the tab's context menu (a portal; React bubbles its events
 *     through the component tree) does not close the tab
 *   - source guard: WorkspaceView wires the bar to handleCloseTerminal, whose confirm rule is unchanged
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import { ThumbnailBar } from '../ThumbnailBar'
import type { TerminalInstance } from '../../types'

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  await i18n.changeLanguage('en')
})

afterAll(() => {
  vi.unstubAllGlobals()
})

beforeEach(() => {
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    pty: { onOutput: vi.fn(() => () => {}) },
    claude: { onMessage: vi.fn(() => () => {}), onStream: vi.fn(() => () => {}) },
    agent: { getDefinition: vi.fn(async () => null) },
  }
})

const term = (id: string, title: string): TerminalInstance => ({
  id, workspaceId: 'ws', type: 'terminal', title, cwd: '/tmp/ws', scrollbackBuffer: [],
})

function renderBar(withClose = true) {
  const onCloseTerminal = vi.fn()
  const onFocus = vi.fn()
  render(
    <ThumbnailBar
      terminals={[term('t1', 'Shell 1'), term('t2', 'Shell 2')]}
      focusedTerminalId="t1"
      onFocus={onFocus}
      showAddButton={true}
      onSetSupervisor={vi.fn()}
      onCloseTerminal={withClose ? onCloseTerminal : undefined}
    />,
  )
  return { onCloseTerminal, onFocus }
}

const thumbnailOf = (title: string) => screen.getByText(title).closest('.thumbnail') as HTMLElement
const auxClick = (el: Element, button: number) =>
  fireEvent(el, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button }))

describe('thumbnail middle-click close (T1054)', () => {
  test('middle-click closes that tab only, without focusing it', () => {
    const { onCloseTerminal, onFocus } = renderBar()
    const tab = thumbnailOf('Shell 2')
    expect(fireEvent.mouseDown(tab, { button: 1 })).toBe(false) // default prevented → no autoscroll
    expect(auxClick(tab, 1)).toBe(false)
    expect(onCloseTerminal).toHaveBeenCalledTimes(1)
    expect(onCloseTerminal).toHaveBeenCalledWith('t2')
    expect(onFocus).not.toHaveBeenCalled()
  })

  test('middle-click on an element inside the tab (its title) closes the tab', () => {
    const { onCloseTerminal } = renderBar()
    const title = screen.getByText('Shell 1')
    expect(fireEvent.mouseDown(title, { button: 1 })).toBe(false)
    auxClick(title, 1)
    expect(onCloseTerminal).toHaveBeenCalledWith('t1')
  })

  test('left and right clicks do not close', () => {
    const { onCloseTerminal, onFocus } = renderBar()
    const tab = thumbnailOf('Shell 1')
    expect(fireEvent.mouseDown(tab, { button: 0 })).toBe(true)
    fireEvent.click(tab)
    expect(fireEvent.mouseDown(tab, { button: 2 })).toBe(true)
    auxClick(tab, 2)
    fireEvent.contextMenu(tab)
    expect(onFocus).toHaveBeenCalledWith('t1')
    expect(document.body.querySelector('.context-menu')).not.toBeNull()
    expect(onCloseTerminal).not.toHaveBeenCalled()
  })

  test('without onCloseTerminal the middle button is left alone', () => {
    renderBar(false)
    const tab = thumbnailOf('Shell 1')
    expect(fireEvent.mouseDown(tab, { button: 1 })).toBe(true)
    expect(auxClick(tab, 1)).toBe(true)
  })

  test('middle-click on an item of the tab context menu (portal) does not close the tab', () => {
    const { onCloseTerminal } = renderBar()
    fireEvent.contextMenu(thumbnailOf('Shell 1'))
    const item = screen.getByText(/Set as Supervisor/)
    expect(thumbnailOf('Shell 1').contains(item)).toBe(false) // rendered into document.body
    expect(fireEvent.mouseDown(item, { button: 1 })).toBe(true)
    auxClick(item, 1)
    expect(onCloseTerminal).not.toHaveBeenCalled()
  })
})

describe('middle-click close source guard (T1054)', () => {
  const source = readFileSync(resolve(__dirname, '..', 'WorkspaceView.tsx'), 'utf8')

  test('WorkspaceView closes middle-clicked tabs through handleCloseTerminal (same confirm as ✕)', () => {
    expect(source).toContain('onCloseTerminal={handleCloseTerminal}')
    const handler = source.slice(source.indexOf('const handleCloseTerminal = useCallback'), source.indexOf('const handleConfirmClose'))
    expect(handler).toContain('const shouldWarn = isAgentTerminal || !!terminal?.isAltBuffer || !!terminal?.hasPendingAction')
    expect(handler).toContain('setShowCloseConfirm(id)')
    expect(handler).toContain('workspaceStore.closeTerminalNow(id)')
  })
})
