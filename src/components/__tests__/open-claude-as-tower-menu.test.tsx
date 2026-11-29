/**
 * PLAN-050 / T0644: the add menu's "Open Claude as Tower" entry.
 *   - second in the menu, right after "Terminal ▸" (T0990 / D550; T0989 had it first, before that it was right after
 *     Claude CLI); calls onAddClaudeCliAsTower (not onAddAgent)
 *   - disabled with the reason when Claude CLI is unavailable; still second when Claude CLI is not listed
 *   - absent without the callback; the legacy (no definitions) menu lists it second too
 *   - three locales have the label and the hint
 */
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { ThumbnailBar } from '../ThumbnailBar'
import type { AgentDefinition } from '../../types/agent-runtime'

function def(id: string, name: string): AgentDefinition {
  return {
    id, name, icon: '•', color: '#888', providerId: id, providerMode: 'terminal-driven',
    supportsWorktree: false, supportsStructuredEvents: false, supportsImages: false, supportsResume: false,
    supportsModelSelection: false, supportsApprovalFlow: false, supportsSandbox: false, supportsYolo: false,
  }
}

const DEFS = [def('claude-code', 'Claude Agent'), def('claude-cli', 'Claude CLI'), def('codex-cli', 'Codex CLI')]
const LABEL = en.terminal.openClaudeAsTower
const TERMINAL = en.terminal.terminalLabel

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  await i18n.changeLanguage('en')
})

afterAll(() => {
  vi.unstubAllGlobals()
})

function openAddMenu(props: Partial<Parameters<typeof ThumbnailBar>[0]>) {
  render(
    <ThumbnailBar
      terminals={[]}
      focusedTerminalId={null}
      onFocus={() => {}}
      onAddTerminal={() => {}}
      showAddButton={true}
      {...props}
    />,
  )
  fireEvent.click(screen.getByTitle(en.terminal.addTerminalOrAgent))
}

/** The menu's items in order, each as the first of `labels` its text contains (others dropped). */
const itemOrder = (labels: string[]) => Array.from(document.querySelectorAll('.thumbnail-add-menu-item'))
  .map(el => labels.find(label => (el.textContent ?? '').includes(label)))
  .filter((label): label is string => !!label)

describe('ThumbnailBar "Open Claude as Tower" (T0644)', () => {
  test('second, after the terminal (T0990); starts the tower tab, not a registry agent', () => {
    const onAddAgent = vi.fn()
    const onAddClaudeCliAsTower = vi.fn()
    openAddMenu({ onAddAgent, agentDefinitions: DEFS, onAddClaudeCliAsTower })
    expect(itemOrder([TERMINAL, LABEL, 'Claude Agent', 'Claude CLI', 'Codex CLI'])).toEqual([TERMINAL, LABEL, 'Claude Agent', 'Claude CLI', 'Codex CLI'])
    const item = screen.getByText(LABEL).closest('.thumbnail-add-menu-item') as HTMLElement
    expect(item).toHaveAttribute('title', en.terminal.openClaudeAsTowerHint)
    fireEvent.click(item)
    expect(onAddClaudeCliAsTower).toHaveBeenCalledTimes(1)
    expect(onAddAgent).not.toHaveBeenCalled()
    expect(screen.queryByText(LABEL)).toBeNull() // the menu closed
  })

  test('Claude CLI unavailable → disabled with the same reason', () => {
    const onAddClaudeCliAsTower = vi.fn()
    openAddMenu({ onAddAgent: vi.fn(), agentDefinitions: DEFS, onAddClaudeCliAsTower, unavailableAgents: { 'claude-cli': 'nope' } })
    const item = screen.getByText(LABEL).closest('.thumbnail-add-menu-item') as HTMLElement
    expect(item).toHaveClass('disabled')
    expect(item).toHaveAttribute('aria-disabled', 'true')
    expect(item).toHaveTextContent('nope')
    fireEvent.click(item)
    expect(onAddClaudeCliAsTower).not.toHaveBeenCalled()
  })

  test('Claude CLI not listed → still second (T0990; was at the end of the agents before T0989)', () => {
    openAddMenu({ onAddAgent: vi.fn(), agentDefinitions: [def('codex-cli', 'Codex CLI')], onAddClaudeCliAsTower: vi.fn() })
    expect(itemOrder([TERMINAL, LABEL, 'Codex CLI'])).toEqual([TERMINAL, LABEL, 'Codex CLI'])
  })

  test('without the callback there is no entry', () => {
    openAddMenu({ onAddAgent: vi.fn(), agentDefinitions: DEFS })
    expect(screen.queryByText(LABEL)).toBeNull()
  })

  test('legacy menu (no definitions): second (T0990; was after Claude CLI before T0989)', () => {
    const onAddClaudeCliAsTower = vi.fn()
    openAddMenu({ onAddClaudeCli: vi.fn(), onAddClaudeCliAsTower })
    fireEvent.click(screen.getByText(LABEL))
    expect(onAddClaudeCliAsTower).toHaveBeenCalledTimes(1)
  })

  test('three locales have the label and the hint', () => {
    for (const loc of [en, zhTW, zhCN]) {
      expect(loc.terminal.openClaudeAsTower).toBeTruthy()
      expect(loc.terminal.openClaudeAsTowerHint).toContain('Tower')
    }
    expect(zhTW.terminal.openClaudeAsTower).toBe('以塔台開啟 Claude')
  })
})
