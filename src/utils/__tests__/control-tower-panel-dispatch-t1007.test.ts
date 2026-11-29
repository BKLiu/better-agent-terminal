/**
 * BUG-245 / T1007 (U-105: B, U-104: B): the renderer side of the panel's one-click dispatch.
 *   - `dispatchControlTowerWorkOrder`: the host's `terminal:panel-dispatch` gets the panel's agent
 *     (`runtime.argsPresetId`), its effective custom args, the tab env with `MSYS_NO_PATHCONV` (BUG-240), the
 *     skill of the action and the workspace name; an older host (`No handler for channel`) → the pre-T1007 path
 *     (T0710 command, BUG-240 env, BUG-242 agy preset); any other failure / a refusal → nothing else is created.
 *   - `applyPanelDispatchOutcome`: the tab title `<agent> · Worker · T####` (BAT's, `autoTitle`) and the role
 *     main chose; the fallback records nothing.
 *   - `panelWorkerCreateFields` + save → load: a panel Worker tab sends `panelWorker` with its new PTY; other
 *     tabs and older saves send nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const replay = vi.hoisted(() => ({ requestPtyReplay: vi.fn() }))
vi.mock('../../lib/pty-replay', () => replay)

import { dispatchControlTowerWorkOrder, resolveControlTowerAgentRuntime, type ControlTowerDispatchHost } from '../control-tower-launch'
import { applyPanelDispatchOutcome, panelWorkerCreateFields } from '../../lib/panel-worker'
import { workspaceStore } from '../../stores/workspace-store'
import type { PanelDispatchAnswer, PanelDispatchRequest } from '../../types/panel-dispatch'

const saves: Array<{ terminals: Array<Record<string, unknown>> }> = []
let loadData: string | null = null

beforeEach(() => {
  saves.length = 0
  loadData = null
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    pty: { kill: vi.fn() },
    claude: { stopSession: vi.fn() },
    workspace: {
      save: vi.fn(async (data: string) => { saves.push(JSON.parse(data)); return true }),
      load: vi.fn(async () => loadData),
      adoptDetached: vi.fn(async () => null),
    },
  }
  workspaceStore.getState().workspaces.slice().forEach(w => workspaceStore.removeWorkspace(w.id))
  workspaceStore.getState().terminals.slice().forEach(t => workspaceStore.removeTerminal(t.id))
})

afterEach(() => {
  workspaceStore.stopAutoSave()
})

const input = (agent: string, action: 'exec' | 'done' = 'exec') => ({
  terminalId: 'tab-1',
  runtime: resolveControlTowerAgentRuntime(agent),
  action,
  workOrderId: 'T1007',
  ctArgs: '--model opus',
  customEnv: { FOO: 'bar' },
  cwd: '/work/repo',
  workspaceId: 'ws-1',
  workspaceName: 'Repo',
})

function host(answer: PanelDispatchAnswer | Error): ControlTowerDispatchHost & { requests: PanelDispatchRequest[]; created: unknown[] } {
  const requests: PanelDispatchRequest[] = []
  const created: unknown[] = []
  return {
    requests,
    created,
    panelDispatch: async (request) => {
      requests.push(request)
      if (answer instanceof Error) throw answer
      return answer
    },
    createWithCommand: async (opts) => { created.push(opts); return true },
    log: () => {},
  }
}

const OK = { ok: true as const, terminalId: 'tab-1', agentId: 'claude-cli', workorder: 'T1007', role: 'worker' as const, towerTerminalId: 'tower-1' }

describe('dispatchControlTowerWorkOrder', () => {
  it.each([
    ['claude-code', 'claude-cli'],
    ['codex-agent', 'codex-cli'],
    ['antigravity-cli', 'antigravity-cli'],
    ['gemini-cli', 'claude-cli'], // the panel runtime's own mapping (unchanged)
  ])('workspace agent %s → the host gets %s, the panel args and env', async (preset, agent) => {
    const h = host(OK)
    expect(await dispatchControlTowerWorkOrder(input(preset), h)).toEqual({ via: 'host', result: OK })
    expect(h.requests).toEqual([{
      id: 'tab-1', cwd: '/work/repo', skill: 'ct-exec', workorder: 'T1007', agent, agentArgs: '--model opus',
      customEnv: { MSYS_NO_PATHCONV: '1', FOO: 'bar' }, workspaceId: 'ws-1', workspaceName: 'Repo',
    }])
    expect(h.created).toEqual([])
  })

  it('ct-done sends skill ct-done', async () => {
    const h = host(OK)
    await dispatchControlTowerWorkOrder(input('claude-code', 'done'), h)
    expect(h.requests[0].skill).toBe('ct-done')
  })

  it('an older host (no handler) → the pre-T1007 create-with-command path', async () => {
    const noHandler = new Error("Error invoking remote method 'terminal:panel-dispatch': Error: No handler for channel: terminal:panel-dispatch")
    const claude = host(noHandler)
    expect(await dispatchControlTowerWorkOrder(input('claude-code'), claude)).toEqual({ via: 'fallback' })
    expect(claude.created).toEqual([{ id: 'tab-1', cwd: '/work/repo', command: 'claude "/ct-exec T1007" --model opus', customEnv: { MSYS_NO_PATHCONV: '1', FOO: 'bar' }, workspaceId: 'ws-1' }])
    const agy = host(noHandler)
    await dispatchControlTowerWorkOrder(input('antigravity-cli'), agy)
    expect(agy.created[0]).toMatchObject({ agentPreset: 'antigravity-cli', customEnv: { MSYS_NO_PATHCONV: '1', FOO: 'bar' } })
    expect((agy.created[0] as { command: string }).command).toContain("-i '/ct-exec T1007'")
  })

  it('a host without the panelDispatch API (an older preload) → fallback too', async () => {
    const h = host(OK)
    delete (h as Partial<ControlTowerDispatchHost>).panelDispatch
    expect(await dispatchControlTowerWorkOrder(input('claude-code'), h)).toEqual({ via: 'fallback' })
    expect(h.created).toHaveLength(1)
  })

  it('a refusal or another failure creates nothing else', async () => {
    const refused = host({ ok: false, code: 'RECOVERY_PENDING', error: 'answer the prompt' })
    expect(await dispatchControlTowerWorkOrder(input('claude-code'), refused)).toEqual({ via: 'host', refused: 'RECOVERY_PENDING: answer the prompt' })
    const failed = host(new Error('not connected'))
    expect(await dispatchControlTowerWorkOrder(input('claude-code'), failed)).toEqual({ via: 'host', refused: 'not connected' })
    expect([...refused.created, ...failed.created]).toEqual([])
  })
})

describe('applyPanelDispatchOutcome / panelWorkerCreateFields', () => {
  it('titles the tab <agent> · Worker · T#### (BAT title) and records the role; save → load keeps it', async () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const bound = workspaceStore.addTerminal(ws.id)
    const restricted = workspaceStore.addTerminal(ws.id)
    const old = workspaceStore.addTerminal(ws.id)
    applyPanelDispatchOutcome(bound.id, { via: 'host', result: { ...OK, terminalId: bound.id } })
    applyPanelDispatchOutcome(restricted.id, { via: 'host', result: { ok: true, terminalId: restricted.id, agentId: 'codex-cli', workorder: 'T1007', role: 'restricted' } })
    applyPanelDispatchOutcome(old.id, { via: 'fallback' })
    const find = (id: string) => workspaceStore.getState().terminals.find(t => t.id === id)
    expect(find(bound.id)).toMatchObject({ title: 'Claude CLI · Worker · T1007', autoTitle: 'Claude CLI · Worker · T1007', panelWorker: 'worker', towerTerminalId: 'tower-1', workorder: 'T1007' })
    expect(find(restricted.id)).toMatchObject({ title: 'Codex CLI · Worker · T1007', panelWorker: 'restricted', workorder: 'T1007' })
    expect(find(restricted.id)).not.toHaveProperty('towerTerminalId')
    expect(find(old.id)).not.toHaveProperty('panelWorker')
    expect(panelWorkerCreateFields(find(bound.id))).toEqual({ panelWorker: { towerTerminalId: 'tower-1' } })
    expect(panelWorkerCreateFields(find(restricted.id))).toEqual({ panelWorker: {} })
    expect(panelWorkerCreateFields(find(old.id))).toEqual({})

    await workspaceStore.save()
    const saved = saves[saves.length - 1].terminals
    loadData = JSON.stringify({
      workspaces: workspaceStore.getState().workspaces,
      activeWorkspaceId: ws.id,
      terminals: [...saved, { id: 'odd', workspaceId: ws.id, type: 'terminal', title: 'x', panelWorker: 'tower' }],
    })
    workspaceStore.getState().terminals.slice().forEach(t => workspaceStore.removeTerminal(t.id))
    await workspaceStore.load()
    expect(find(bound.id)).toMatchObject({ panelWorker: 'worker', towerTerminalId: 'tower-1' })
    expect(find(restricted.id)).toMatchObject({ panelWorker: 'restricted' })
    expect(find(old.id)).not.toHaveProperty('panelWorker')
    expect(find('odd')).not.toHaveProperty('panelWorker') // an unknown value is not taken
  })
})
