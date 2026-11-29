/**
 * BUG-245 / T1007: the renderer side of a Worker tab the Control Tower panel dispatched ("▶ 執行" / "補結").
 *   - `applyPanelDispatchOutcome`: after `terminal:panel-dispatch` created the tab — its title
 *     (`<agent> · Worker · T####`, `setAutoTitle`: a later user rename wins) and the role main chose
 *     (`setPanelWorker`: `panelWorker`, `workorder`, bound → `towerTerminalId`). The fallback path (an older
 *     bat-server) records nothing, as before T1007.
 *   - `panelWorkerCreateFields`: what a new PTY of such a tab sends with `pty:create` (BAT reopened, ⏻ after the
 *     shell ended) — main decides the role again (electron/panel-worker-role.ts, Q-3: A). BUG-246 / T1010: a
 *     helper-dispatched Worker tab too (`helperWorker`). Other tabs: nothing.
 */
import type { TerminalInstance } from '../types'
import type { PanelDispatchOutcome } from '../types/panel-dispatch'
import { workspaceStore } from '../stores/workspace-store'
import { panelWorkerTerminalTitle } from './external-terminal-title'

export type { PanelDispatchOutcome }

export function applyPanelDispatchOutcome(terminalId: string, outcome: PanelDispatchOutcome): void {
  if (outcome.via !== 'host' || !('result' in outcome)) return
  const { result } = outcome
  workspaceStore.setAutoTitle(terminalId, panelWorkerTerminalTitle({ agent: result.agentId, agentName: result.agentName, workorder: result.workorder }))
  workspaceStore.setPanelWorker(terminalId, {
    role: result.role,
    workorder: result.workorder,
    ...(result.towerTerminalId ? { towerTerminalId: result.towerTerminalId } : {}),
  })
}

/**
 * `pty:create` fields of a saved Worker tab (`{}` for every other tab):
 *   - a panel Worker tab → `panelWorker` (T1007);
 *   - BUG-246 / T1010: a helper-dispatched Worker tab (the T0537 ownership `towerTerminalId` + `workorder`) →
 *     `helperWorker` — main binds it again to that tower while it runs declared, else restricts it.
 */
export function panelWorkerCreateFields(terminal: Pick<TerminalInstance, 'panelWorker' | 'towerTerminalId' | 'workorder'> | undefined): { panelWorker?: { towerTerminalId?: string }; helperWorker?: { towerTerminalId: string } } {
  if (!terminal) return {}
  if (terminal.panelWorker) {
    return { panelWorker: terminal.panelWorker === 'worker' && terminal.towerTerminalId ? { towerTerminalId: terminal.towerTerminalId } : {} }
  }
  if (terminal.towerTerminalId && terminal.workorder) return { helperWorker: { towerTerminalId: terminal.towerTerminalId } }
  return {}
}
