/**
 * BUG-246 / T1010: a helper-dispatched Worker tab (the T0537 ownership `towerTerminalId` + `workorder`, saved with
 * the tab by `addExternalTerminal`) sends `helperWorker` with the `pty:create` of a new PTY, also after save → load;
 * a panel Worker tab still sends `panelWorker` (T1007) only; other tabs and older saves send nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../pty-replay', () => ({ requestPtyReplay: vi.fn() }))

import { panelWorkerCreateFields } from '../panel-worker'
import { workspaceStore } from '../../stores/workspace-store'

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

describe('panelWorkerCreateFields: helper-dispatched Worker tabs (BUG-246)', () => {
  it('a helper Worker tab sends helperWorker (its saved Tower), also after save → load; other tabs nothing', async () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const tower = workspaceStore.addTerminal(ws.id)
    const worker = workspaceStore.addExternalTerminal({ id: 'helper-w', cwd: '/tmp/ws', workspaceId: ws.id, towerTerminalId: tower.id, workorder: 'T1010', dispatchedByHelper: true })
    workspaceStore.addExternalTerminal({ id: 'ext-plain', cwd: '/tmp/ws', workspaceId: ws.id, towerTerminalId: tower.id })
    expect(worker).not.toBeNull()
    const find = (id: string) => workspaceStore.getState().terminals.find(t => t.id === id)
    expect(panelWorkerCreateFields(find('helper-w'))).toEqual({ helperWorker: { towerTerminalId: tower.id } })
    expect(panelWorkerCreateFields(find('ext-plain'))).toEqual({}) // not a Worker (no work order): unchanged
    expect(panelWorkerCreateFields(find(tower.id))).toEqual({})
    expect(panelWorkerCreateFields(undefined)).toEqual({})

    await workspaceStore.save()
    const saved = saves[saves.length - 1].terminals
    expect(saved.find(t => t.id === 'helper-w')).toMatchObject({ towerTerminalId: tower.id, workorder: 'T1010' })
    loadData = JSON.stringify({
      workspaces: workspaceStore.getState().workspaces,
      activeWorkspaceId: ws.id,
      terminals: [
        ...saved,
        // a save from before T0537 (no ownership) and one with only a work order
        { id: 'old', workspaceId: ws.id, type: 'terminal', title: 'x' },
        { id: 'only-wo', workspaceId: ws.id, type: 'terminal', title: 'y', workorder: 'T0001' },
      ],
    })
    workspaceStore.getState().terminals.slice().forEach(t => workspaceStore.removeTerminal(t.id))
    await workspaceStore.load()
    expect(panelWorkerCreateFields(find('helper-w'))).toEqual({ helperWorker: { towerTerminalId: tower.id } })
    expect(panelWorkerCreateFields(find('old'))).toEqual({})
    expect(panelWorkerCreateFields(find('only-wo'))).toEqual({})
    expect(panelWorkerCreateFields(find(tower.id))).toEqual({})
  })

  it('a panel Worker tab sends panelWorker only (T1007 unchanged), never helperWorker', () => {
    expect(panelWorkerCreateFields({ panelWorker: 'worker', towerTerminalId: 't1', workorder: 'T1' })).toEqual({ panelWorker: { towerTerminalId: 't1' } })
    expect(panelWorkerCreateFields({ panelWorker: 'restricted', workorder: 'T1' })).toEqual({ panelWorker: {} })
  })
})
