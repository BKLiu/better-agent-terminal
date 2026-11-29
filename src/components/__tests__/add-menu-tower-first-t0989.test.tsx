/**
 * T0989 / D547, order corrected by T0990 / D550: the thumbnail bar "+" menu order and tag.
 *   - "Terminal ▸" first (T0990; T0989 had it second)
 *   - "Open Claude as Tower" second, tagged「推薦」(terminal.addMenuRecommended) — the only tagged item
 *   - the other items keep their relative order (registry and legacy menus alike)
 *   - no other item shows the「建議」(profiles.addMenuSuggested) tag, even with `suggested: true` definitions
 *   - without onAddClaudeCliAsTower the first item is "Terminal"
 *   - the tower item disabled (Claude CLI unavailable) shows the reason, not the tag
 */
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { ThumbnailBar } from '../ThumbnailBar'
import type { AgentDefinition } from '../../types/agent-runtime'

function def(id: string, name: string, suggested = false): AgentDefinition {
  return {
    id, name, icon: '•', color: '#888', providerId: id, providerMode: 'terminal-driven',
    supportsWorktree: false, supportsStructuredEvents: false, supportsImages: false, supportsResume: false,
    supportsModelSelection: false, supportsApprovalFlow: false, supportsSandbox: false, supportsYolo: false,
    suggested,
  }
}

const DEFS = [
  def('claude-code', 'Claude Agent', true),
  def('claude-cli', 'Claude CLI', true),
  def('codex-cli', 'Codex CLI', true),
  def('antigravity-cli', 'Antigravity CLI'),
]
const TOWER = en.terminal.openClaudeAsTower
const TERMINAL = en.terminal.terminalLabel

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  await i18n.changeLanguage('en')
})

afterAll(async () => {
  vi.unstubAllGlobals()
  await i18n.changeLanguage('en')
})

function openAddMenu(props: Partial<Parameters<typeof ThumbnailBar>[0]>, addTitle: string = en.terminal.addTerminalOrAgent) {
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
  fireEvent.click(screen.getByTitle(addTitle))
}

/** Top-level menu items (not the shell submenu), in order. */
const menuItems = () => Array.from(document.querySelectorAll('.thumbnail-add-menu-item'))
  .filter(el => !el.parentElement?.closest('.thumbnail-add-menu-item')) as HTMLElement[]

/** The text of an item without its tag / reason. */
const itemName = (el: HTMLElement) => {
  const clone = el.cloneNode(true) as HTMLElement
  clone.querySelectorAll('.thumbnail-add-menu-suggested, .thumbnail-add-menu-unavailable, .thumbnail-submenu-arrow, .thumbnail-add-menu-icon')
    .forEach(n => n.remove())
  return (clone.textContent ?? '').trim()
}

const tags = () => Array.from(document.querySelectorAll('.thumbnail-add-menu-suggested'))

describe('ThumbnailBar "+" menu: terminal first, tower second, only it tagged (T0989 / T0990)', () => {
  test('registry menu: terminal → tower〔recommended〕→ the agents in registry order', () => {
    openAddMenu({ onAddAgent: vi.fn(), agentDefinitions: DEFS, onAddClaudeCliAsTower: vi.fn() })
    expect(menuItems().map(itemName)).toEqual([TERMINAL, TOWER, 'Claude Agent', 'Claude CLI', 'Codex CLI', 'Antigravity CLI'])
    const tower = menuItems()[1]
    expect(tower.querySelector('.thumbnail-add-menu-suggested')).toHaveTextContent(en.terminal.addMenuRecommended)
    expect(tags()).toHaveLength(1)
    expect(document.body.textContent).not.toContain(en.profiles.addMenuSuggested)
  })

  test('legacy menu (no definitions): terminal → tower〔recommended〕→ the Claude items in their order', () => {
    openAddMenu({
      onAddClaudeAgent: vi.fn(), onAddClaudeWorktree: vi.fn(), onAddClaudeCli: vi.fn(), onAddClaudeCliWorktree: vi.fn(),
      onAddClaudeCliAsTower: vi.fn(),
    })
    expect(menuItems().map(itemName)).toEqual([TERMINAL, TOWER, 'Claude Agent', 'Claude Agent (Worktree)', 'Claude CLI', 'Claude CLI (Worktree)'])
    expect(tags()).toHaveLength(1)
    expect(menuItems()[1].querySelector('.thumbnail-add-menu-suggested')).toHaveTextContent(en.terminal.addMenuRecommended)
  })

  test('without onAddClaudeCliAsTower the first item is the terminal and nothing is tagged', () => {
    openAddMenu({ onAddAgent: vi.fn(), agentDefinitions: DEFS })
    expect(menuItems().map(itemName)).toEqual([TERMINAL, 'Claude Agent', 'Claude CLI', 'Codex CLI', 'Antigravity CLI'])
    expect(tags()).toHaveLength(0)
  })

  test('legacy menu without the tower callback: terminal first, nothing tagged', () => {
    openAddMenu({ onAddClaudeAgent: vi.fn(), onAddClaudeCli: vi.fn() })
    expect(menuItems().map(itemName)).toEqual([TERMINAL, 'Claude Agent', 'Claude CLI'])
    expect(tags()).toHaveLength(0)
  })

  test('Claude CLI unavailable: the tower item is still second, disabled with the reason and no tag', () => {
    openAddMenu({ onAddAgent: vi.fn(), agentDefinitions: DEFS, onAddClaudeCliAsTower: vi.fn(), unavailableAgents: { 'claude-cli': 'nope' } })
    const tower = menuItems()[1]
    expect(itemName(tower)).toBe(TOWER)
    expect(tower).toHaveClass('disabled')
    expect(tower).toHaveTextContent('nope')
    expect(tags()).toHaveLength(0)
  })

  test('Claude CLI not in the registry: an unrelated reason for it does not disable the tower item', () => {
    openAddMenu({ onAddAgent: vi.fn(), agentDefinitions: [def('codex-cli', 'Codex CLI')], onAddClaudeCliAsTower: vi.fn(), unavailableAgents: { 'claude-cli': 'nope' } })
    const tower = menuItems()[1]
    expect(itemName(tower)).toBe(TOWER)
    expect(tower).not.toHaveClass('disabled')
    expect(tags()).toHaveLength(1)
  })

  test('the terminal item still opens a terminal (first place, T0990)', () => {
    const onAddTerminal = vi.fn()
    openAddMenu({ onAddTerminal, onAddAgent: vi.fn(), agentDefinitions: DEFS, onAddClaudeCliAsTower: vi.fn() })
    fireEvent.click(menuItems()[0])
    expect(onAddTerminal).toHaveBeenCalledTimes(1)
  })

  test('zh-TW shows 推薦', async () => {
    await i18n.changeLanguage('zh-TW')
    openAddMenu({ onAddAgent: vi.fn(), agentDefinitions: DEFS, onAddClaudeCliAsTower: vi.fn() }, zhTW.terminal.addTerminalOrAgent)
    expect(tags().map(el => el.textContent)).toEqual(['推薦'])
    expect(document.body.textContent).not.toContain(zhTW.profiles.addMenuSuggested)
    await i18n.changeLanguage('en')
  })

  test('three locales have the tag', () => {
    expect(en.terminal.addMenuRecommended).toBe('recommended')
    expect(zhTW.terminal.addMenuRecommended).toBe('推薦')
    expect(zhCN.terminal.addMenuRecommended).toBe('推荐')
    // AddProfileMenu still uses the「建議」tag (out of scope, T0989)
    expect(zhTW.profiles.addMenuSuggested).toBe('建議')
  })
})
