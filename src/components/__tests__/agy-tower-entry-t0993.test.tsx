/**
 * PLAN-071 P4 / T0993 (D558, BAT ↔ CT contract H-3): the renderer side of agy as a CT Tower.
 *
 *   - thumbnail bar "+" menu: 「終端 ▸」→「以塔台開啟 Claude」〔推薦〕→「以塔台開啟 Antigravity」(no tag) → the rest,
 *     in the registry and the legacy menu alike; disabled with Antigravity CLI's reason when the registry lists it
 *     unavailable; calls onAddAgyCliAsTower (not onAddAgent); absent without the callback (the T0989 / T0990 /
 *     T0644 orders are unchanged then)
 *   - three locales have the label and the hint
 *   - WorkspaceView wiring (source guard): `launchRole: 'tower'` only for antigravity-cli, the Tower title,
 *     `withAgyTowerLaunchPrompt` on exactly the new-tab / ⏻ / restore launches (not the default-agent tab)
 *   - Inbox header (H-3): an agy Tower's plugin-outdated shows the agy plugin hint, not claude's
 */
import { act } from 'react'
import * as fs from 'fs'
import * as path from 'path'
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { ThumbnailBar } from '../ThumbnailBar'
import { InboxHooksHint } from '../inbox/InboxHooksHint'
import { applyHooksStatus, resetHooksStatusStore } from '../../stores/hooks-status-store'
import type { AgentDefinition } from '../../types/agent-runtime'

function def(id: string, name: string): AgentDefinition {
  return {
    id, name, icon: '•', color: '#888', providerId: id, providerMode: 'terminal-driven',
    supportsWorktree: false, supportsStructuredEvents: false, supportsImages: false, supportsResume: false,
    supportsModelSelection: false, supportsApprovalFlow: false, supportsSandbox: false, supportsYolo: false,
  }
}

const DEFS = [def('claude-code', 'Claude Agent'), def('claude-cli', 'Claude CLI'), def('codex-cli', 'Codex CLI'), def('antigravity-cli', 'Antigravity CLI')]
const TERMINAL = en.terminal.terminalLabel
const CLAUDE_TOWER = en.terminal.openClaudeAsTower
const AGY_TOWER = en.terminal.openAgyAsTower

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  await i18n.changeLanguage('en')
})

afterEach(async () => {
  cleanup()
  act(() => { resetHooksStatusStore() })
  await i18n.changeLanguage('en')
})

afterAll(() => {
  vi.unstubAllGlobals()
})

function openAddMenu(props: Partial<Parameters<typeof ThumbnailBar>[0]>, addTitle: string = en.terminal.addTerminalOrAgent) {
  render(
    <ThumbnailBar terminals={[]} focusedTerminalId={null} onFocus={() => {}} onAddTerminal={() => {}} showAddButton={true} {...props} />,
  )
  fireEvent.click(screen.getByTitle(addTitle))
}

const menuItems = () => Array.from(document.querySelectorAll('.thumbnail-add-menu-item'))
  .filter(el => !el.parentElement?.closest('.thumbnail-add-menu-item')) as HTMLElement[]

const itemName = (el: HTMLElement) => {
  const clone = el.cloneNode(true) as HTMLElement
  clone.querySelectorAll('.thumbnail-add-menu-suggested, .thumbnail-add-menu-unavailable, .thumbnail-submenu-arrow, .thumbnail-add-menu-icon')
    .forEach(n => n.remove())
  return (clone.textContent ?? '').trim()
}

describe('"Open Antigravity as Tower" in the "+" menu (T0993 / D558)', () => {
  test('registry menu: terminal → Claude Tower〔recommended〕→ Antigravity Tower (no tag) → the agents', () => {
    openAddMenu({ onAddAgent: vi.fn(), agentDefinitions: DEFS, onAddClaudeCliAsTower: vi.fn(), onAddAgyCliAsTower: vi.fn() })
    expect(menuItems().map(itemName)).toEqual([TERMINAL, CLAUDE_TOWER, AGY_TOWER, 'Claude Agent', 'Claude CLI', 'Codex CLI', 'Antigravity CLI'])
    expect(menuItems()[2].querySelector('.thumbnail-add-menu-suggested')).toBeNull()
    expect(document.querySelectorAll('.thumbnail-add-menu-suggested')).toHaveLength(1)
    expect(menuItems()[2]).toHaveAttribute('title', en.terminal.openAgyAsTowerHint)
  })

  test('legacy menu (no definitions): third, right after the Claude Tower item', () => {
    openAddMenu({ onAddClaudeAgent: vi.fn(), onAddClaudeCli: vi.fn(), onAddClaudeCliAsTower: vi.fn(), onAddAgyCliAsTower: vi.fn() })
    expect(menuItems().map(itemName)).toEqual([TERMINAL, CLAUDE_TOWER, AGY_TOWER, 'Claude Agent', 'Claude CLI'])
  })

  test('clicking it calls onAddAgyCliAsTower once, not onAddAgent', () => {
    const onAddAgent = vi.fn()
    const onAddAgyCliAsTower = vi.fn()
    openAddMenu({ onAddAgent, agentDefinitions: DEFS, onAddClaudeCliAsTower: vi.fn(), onAddAgyCliAsTower })
    fireEvent.click(menuItems()[2])
    expect(onAddAgyCliAsTower).toHaveBeenCalledTimes(1)
    expect(onAddAgent).not.toHaveBeenCalled()
  })

  test('Antigravity CLI unavailable: disabled with the reason, still third; the Claude Tower item unaffected', () => {
    const onAddAgyCliAsTower = vi.fn()
    openAddMenu({ onAddAgent: vi.fn(), agentDefinitions: DEFS, onAddClaudeCliAsTower: vi.fn(), onAddAgyCliAsTower, unavailableAgents: { 'antigravity-cli': 'not here' } })
    const item = menuItems()[2]
    expect(itemName(item)).toBe(AGY_TOWER)
    expect(item).toHaveClass('disabled')
    expect(item).toHaveTextContent('not here')
    fireEvent.click(item)
    expect(onAddAgyCliAsTower).not.toHaveBeenCalled()
    expect(menuItems()[1]).not.toHaveClass('disabled')
  })

  test('Antigravity CLI not in the registry: an unrelated reason does not disable it (the Claude Tower rule)', () => {
    openAddMenu({ onAddAgent: vi.fn(), agentDefinitions: [def('claude-cli', 'Claude CLI')], onAddClaudeCliAsTower: vi.fn(), onAddAgyCliAsTower: vi.fn(), unavailableAgents: { 'antigravity-cli': 'nope' } })
    expect(menuItems()[2]).not.toHaveClass('disabled')
  })

  test('without the Claude Tower callback it follows the terminal; without its own callback it is absent', () => {
    openAddMenu({ onAddAgent: vi.fn(), agentDefinitions: DEFS, onAddAgyCliAsTower: vi.fn() })
    expect(menuItems().map(itemName).slice(0, 2)).toEqual([TERMINAL, AGY_TOWER])
    cleanup()
    openAddMenu({ onAddAgent: vi.fn(), agentDefinitions: DEFS, onAddClaudeCliAsTower: vi.fn() })
    expect(menuItems().map(itemName)).not.toContain(AGY_TOWER)
  })

  test('zh-TW label; three locales have the label and the hint', async () => {
    await i18n.changeLanguage('zh-TW')
    openAddMenu({ onAddAgent: vi.fn(), agentDefinitions: DEFS, onAddClaudeCliAsTower: vi.fn(), onAddAgyCliAsTower: vi.fn() }, zhTW.terminal.addTerminalOrAgent)
    expect(itemName(menuItems()[2])).toBe('以塔台開啟 Antigravity')
    expect(en.terminal.openAgyAsTower).toBe('Open Antigravity as Tower')
    expect(zhCN.terminal.openAgyAsTower).toBe('以塔台打开 Antigravity')
    for (const locale of [en, zhTW, zhCN]) expect(locale.terminal.openAgyAsTowerHint).toContain('/control-tower')
  })
})

describe('WorkspaceView wiring (source guard, T0993)', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '..', 'WorkspaceView.tsx'), 'utf8')

  test('the agy Tower entry: antigravity-cli only, launchRole tower, the Tower title, passed to the bar', () => {
    expect(source).toContain(`handleAddAgent('antigravity-cli', { launchRole: 'tower' })`)
    expect(source).toContain(`options?.launchRole === 'tower' && definitionId === 'antigravity-cli'`)
    expect(source).toContain('towerTerminalTitle({ agentPreset: preset })')
    expect(source).toContain('onAddAgyCliAsTower={handleAddAgyCliAsTower}')
  })

  test('the launch prompt goes through withAgyTowerLaunchPrompt on the new / ⏻ / restored launches only', () => {
    const calls = source.match(/sendLaunchCommand\([^\n]*withAgyTowerLaunchPrompt\(/g) ?? []
    expect(calls).toHaveLength(6) // restore ×3 (registry / preset fallbacks), new ×2, ⏻ ×1
    // the default-agent tab of a new workspace is never a tower tab
    expect(source).toContain(`sendLaunchCommand(agentTerminal.id, defAppendArgs(cmd) + '\\r')`)
    // the decision itself is the lib's (no inline `-i` / prompt literal in code)
    expect(source).not.toMatch(/['"`]-i['"`]/)
    expect(source).not.toMatch(/AGY_PROMPT_FLAG|TOWER_LAUNCH_PROMPT/)
  })
})

describe('Inbox header hint of an agy Tower (H-3, T0988 / T0993)', () => {
  test('plugin-outdated → the agy plugin sentence (not claude\'s update hint)', () => {
    ;(window as unknown as { electronAPI: unknown }).electronAPI = {
      pty: { onHooksStatus: vi.fn(() => () => {}), onExit: vi.fn(() => () => {}) },
      terminal: { hooksStatus: vi.fn(async () => null) },
      shell: { openExternal: vi.fn() },
    }
    act(() => { applyHooksStatus({ id: 'tw', hooksStatus: { state: 'ok', origin: 'plugin', set: 1, reason: 'plugin-outdated', agent: 'antigravity' } }) })
    render(<InboxHooksHint terminalId="tw" />)
    expect(document.body).toHaveTextContent(en.hooksStatus.reason['agy-plugin-outdated'])
    expect(document.body).not.toHaveTextContent(en.hooksStatus.reason['plugin-outdated'])
  })
})
