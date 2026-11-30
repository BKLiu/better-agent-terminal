/**
 * T1013 (BUG-247, D607): through TerminalThumbnail's 150 ms flush, an agy tab (`agentPreset:
 * 'antigravity-cli'`) with a mounted xterm shows its screen; a claude tab with the same output and a
 * mounted xterm, and an agy tab without one, keep outputPreview.
 */
import { act } from 'react'
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Terminal } from '@xterm/xterm'
import i18n from '../../i18n'
import { TerminalThumbnail, clearPreviewCache } from '../TerminalThumbnail'
import { outputPreview } from '../../lib/thumbnail-preview'
import { registerTerminalScreen } from '../../lib/terminal-screen-preview'
import { workspaceStore } from '../../stores/workspace-store'
import type { TerminalInstance } from '../../types'

type OutputListener = (id: string, data: string) => void
let onOutput: OutputListener = () => {}

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  await i18n.changeLanguage('en')
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    pty: { onOutput: vi.fn((cb: OutputListener) => { onOutput = cb; return () => {} }) },
    claude: { onMessage: vi.fn(() => () => {}), onStream: vi.fn(() => () => {}) },
    agent: { getDefinition: vi.fn(async () => null) },
  }
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

afterAll(() => {
  vi.unstubAllGlobals()
})

const tab = (id: string, agentPreset?: string): TerminalInstance => ({
  id, workspaceId: 'ws', type: 'terminal', title: `Tab ${id}`, cwd: '/tmp/ws', scrollbackBuffer: [], ...(agentPreset ? { agentPreset } : {}),
})

const previewOf = (id: string) =>
  ((screen.getByText(`Tab ${id}`).closest('.thumbnail') as HTMLElement).querySelector('.thumbnail-preview') as HTMLElement).textContent ?? ''

/** The same in-place redraw three times (agy-like: back to row 2, rewrite the status rows). */
const REDRAW = ['top line\r\n', 1, 2, 3].map(i => typeof i === 'string' ? i : `\x1b[2;1H> prompt ${i}\x1b[K\r\n status ${i}\x1b[K\x1b[2;3H`)

test('agy tab shows the screen; claude tab and an agy tab without xterm keep outputPreview', () => {
  vi.useFakeTimers()
  const tabs = [tab('agy', 'antigravity-cli'), tab('claude', 'claude-cli'), tab('agy-unmounted', 'antigravity-cli')]
  vi.spyOn(workspaceStore, 'getState').mockReturnValue({ ...workspaceStore.getState(), terminals: tabs })
  const xterms = ['agy', 'claude'].map(id => {
    const t = new Terminal({ cols: 40, rows: 6, allowProposedApi: true })
    return { id, t, off: registerTerminalScreen(id, t) }
  })
  for (const t of tabs) {
    clearPreviewCache(t.id)
    render(<TerminalThumbnail terminal={t} isActive={false} onClick={vi.fn()} />)
  }
  for (const chunk of REDRAW) {
    for (const x of xterms) x.t.write(chunk) // TerminalPanel's own write path
    for (const t of tabs) onOutput(t.id, chunk)
  }
  act(() => { vi.advanceTimersByTime(150) })

  const raw = REDRAW.join('')
  expect(previewOf('agy')).toBe('top line\n> prompt 3\n status 3')
  expect(previewOf('claude')).toBe(outputPreview(raw))
  expect(previewOf('agy-unmounted')).toBe(outputPreview(raw))
  expect(outputPreview(raw)).toContain('status 1') // the in-place redraws pile up there (BUG-247)
  for (const x of xterms) { x.off(); x.t.dispose() }
})

test('T1017: a helper-dispatched agy Worker (previewAgentPreset) shows the screen; helper codex Worker and a shell keep outputPreview', () => {
  vi.useFakeTimers()
  const tabs: TerminalInstance[] = [
    { ...tab('h-agy'), towerTerminalId: 'tower-1', workorder: 'T1017', previewAgentPreset: 'antigravity-cli' },
    { ...tab('h-codex'), towerTerminalId: 'tower-1', workorder: 'T1018' },
    tab('h-shell'),
  ]
  vi.spyOn(workspaceStore, 'getState').mockReturnValue({ ...workspaceStore.getState(), terminals: tabs })
  const xterms = tabs.map(({ id }) => {
    const t = new Terminal({ cols: 40, rows: 6, allowProposedApi: true })
    return { id, t, off: registerTerminalScreen(id, t) }
  })
  for (const t of tabs) {
    clearPreviewCache(t.id)
    render(<TerminalThumbnail terminal={t} isActive={false} onClick={vi.fn()} />)
  }
  for (const chunk of REDRAW) {
    for (const x of xterms) x.t.write(chunk)
    for (const t of tabs) onOutput(t.id, chunk)
  }
  act(() => { vi.advanceTimersByTime(150) })

  const raw = REDRAW.join('')
  expect(previewOf('h-agy')).toBe('top line\n> prompt 3\n status 3')
  expect(previewOf('h-codex')).toBe(outputPreview(raw))
  expect(previewOf('h-shell')).toBe(outputPreview(raw))
  for (const x of xterms) { x.off(); x.t.dispose() }
})
