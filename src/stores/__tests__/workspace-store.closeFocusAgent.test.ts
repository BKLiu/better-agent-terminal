/**
 * T1058 (U-135: B, D705; the idea of external PR #29): closing the focused tab hands the focus to the
 * first agent tab (claude / codex / agy, CLI or panel — `agentKindOfPreset`) of the same workspace,
 * else to its first tab as before (BUG-134 / T0531). Only when the closed tab was the focus; never
 * another workspace. `closeTerminalNow` (✕, `--close-worker`, batch close) goes through `removeTerminal`
 * and gets the same rule.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../lib/pty-replay', () => ({ requestPtyReplay: vi.fn() }))

import { workspaceStore } from '../workspace-store'

beforeEach(() => {
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    settings: { save: vi.fn(async () => true) },
    pty: { kill: vi.fn() },
    claude: { stopSession: vi.fn(), disposeSession: vi.fn(async () => true), cleanupWorktree: vi.fn() },
    worktree: { remove: vi.fn() },
    workspace: {
      save: vi.fn(async () => true),
      load: vi.fn(async () => null),
      onReload: () => () => {},
      onReattached: () => () => {},
    },
  }
  workspaceStore.getState().workspaces.slice().forEach(w => workspaceStore.removeWorkspace(w.id))
  workspaceStore.getState().terminals.slice().forEach(t => workspaceStore.removeTerminal(t.id))
})

afterEach(() => {
  workspaceStore.stopAutoSave()
})

const focused = () => workspaceStore.getState().focusedTerminalId

describe('removeTerminal: the focus prefers an agent tab of the same workspace (T1058)', () => {
  it('shell, shell, agent — closing the focused shell focuses the agent, not the first shell', () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const shell1 = workspaceStore.addTerminal(ws.id)
    const shell2 = workspaceStore.addTerminal(ws.id)
    const agent = workspaceStore.addTerminal(ws.id, 'claude-cli')
    workspaceStore.setActiveWorkspace(ws.id)
    workspaceStore.setFocusedTerminal(shell1.id)

    workspaceStore.removeTerminal(shell1.id)

    expect(focused()).toBe(agent.id)
    expect(workspaceStore.getWorkspaceTerminals(ws.id).map(t => t.id)).toEqual([shell2.id, agent.id])
  })

  it('without an agent tab falls back to the first tab of the workspace as before', () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const shell1 = workspaceStore.addTerminal(ws.id)
    const shell2 = workspaceStore.addTerminal(ws.id)
    const shell3 = workspaceStore.addTerminal(ws.id, 'none')
    workspaceStore.setActiveWorkspace(ws.id)
    workspaceStore.setFocusedTerminal(shell3.id)

    workspaceStore.removeTerminal(shell3.id)

    expect(focused()).toBe(shell1.id)
    expect(workspaceStore.getWorkspaceTerminals(ws.id).map(t => t.id)).toEqual([shell1.id, shell2.id])
  })

  it('closing a tab that is not the focus leaves the focus where it is', () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const shell1 = workspaceStore.addTerminal(ws.id)
    const shell2 = workspaceStore.addTerminal(ws.id)
    workspaceStore.addTerminal(ws.id, 'codex-cli')
    workspaceStore.setActiveWorkspace(ws.id)
    workspaceStore.setFocusedTerminal(shell1.id)

    workspaceStore.removeTerminal(shell2.id)

    expect(focused()).toBe(shell1.id)
  })

  it('never takes an agent tab of another workspace', () => {
    const other = workspaceStore.addWorkspace('other', '/tmp/other')
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    workspaceStore.addTerminal(other.id, 'claude-cli')
    const shell1 = workspaceStore.addTerminal(ws.id)
    const shell2 = workspaceStore.addTerminal(ws.id)
    workspaceStore.setActiveWorkspace(ws.id)
    workspaceStore.setFocusedTerminal(shell1.id)

    workspaceStore.removeTerminal(shell1.id)

    expect(focused()).toBe(shell2.id)
  })

  it('takes the first agent tab in tab order when there are several', () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const shell = workspaceStore.addTerminal(ws.id)
    const agent1 = workspaceStore.addTerminal(ws.id, 'codex-cli')
    workspaceStore.addTerminal(ws.id, 'claude-cli')
    workspaceStore.setActiveWorkspace(ws.id)
    workspaceStore.setFocusedTerminal(shell.id)

    workspaceStore.removeTerminal(shell.id)

    expect(focused()).toBe(agent1.id)
  })

  it.each([
    ['claude-cli'], ['claude-cli-worktree'], ['claude-code'], ['claude-code-worktree'],
    ['codex-cli'], ['codex-agent'], ['codex-agent-worktree'], ['antigravity-cli'],
  ])('counts %s (claude / codex / agy, CLI or panel) as an agent tab', (preset) => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const shell1 = workspaceStore.addTerminal(ws.id)
    workspaceStore.addTerminal(ws.id)
    const agent = workspaceStore.addTerminal(ws.id, preset)
    workspaceStore.setActiveWorkspace(ws.id)
    workspaceStore.setFocusedTerminal(shell1.id)

    workspaceStore.removeTerminal(shell1.id)

    expect(focused()).toBe(agent.id)
  })

  it.each([['none'], ['gemini-cli'], ['copilot-cli']])('does not count %s as an agent tab (not claude / codex / agy)', (preset) => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const shell1 = workspaceStore.addTerminal(ws.id)
    const shell2 = workspaceStore.addTerminal(ws.id)
    workspaceStore.addTerminal(ws.id, preset)
    workspaceStore.setActiveWorkspace(ws.id)
    workspaceStore.setFocusedTerminal(shell1.id)

    workspaceStore.removeTerminal(shell1.id)

    expect(focused()).toBe(shell2.id)
  })
})

describe('closeTerminalNow applies the same rule (T1058, U-135: B)', () => {
  it('Worker recycle (`--close-worker`): closing the focused Worker focuses the agent tab, not the first shell', () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const shell = workspaceStore.addTerminal(ws.id)
    const tower = workspaceStore.addTerminal(ws.id, 'claude-cli', { launchRole: 'tower' })
    workspaceStore.setActiveWorkspace(ws.id)
    const worker = workspaceStore.addExternalTerminal({
      id: 'worker-1', cwd: '/tmp/ws', workspaceId: ws.id, towerTerminalId: tower.id, workorder: 'T1058', dispatchedByHelper: true,
    })
    workspaceStore.setFocusedTerminal(worker!.id)

    workspaceStore.closeTerminalNow(worker!.id, { cleanWorktree: false })

    expect(focused()).toBe(tower.id)
    expect(workspaceStore.getWorkspaceTerminals(ws.id).map(t => t.id)).toEqual([shell.id, tower.id])
  })

  it('closing a tab that is not the focus through closeTerminalNow leaves the focus', () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const shell = workspaceStore.addTerminal(ws.id)
    const tower = workspaceStore.addTerminal(ws.id, 'claude-cli')
    workspaceStore.setActiveWorkspace(ws.id)
    const worker = workspaceStore.addExternalTerminal({
      id: 'worker-2', cwd: '/tmp/ws', workspaceId: ws.id, towerTerminalId: tower.id, workorder: 'T1058', dispatchedByHelper: true,
    })
    workspaceStore.setFocusedTerminal(shell.id)

    workspaceStore.closeTerminalNow(worker!.id)

    expect(focused()).toBe(shell.id)
  })
})
