/**
 * BUG-245 / T1007 (U-104: B, D588 / D590): the helper role of a Worker tab the Control Tower panel dispatched
 * ("▶ 執行" / "補結", `terminal:panel-dispatch`). The single place of the decision; local and headless share it.
 *
 *   - dispatch: the workspace has exactly one running tab that declared `--set-role tower` → the Worker is bound to
 *     it (`customEnv.BAT_TOWER_TERMINAL_ID` = that tab → the usual worker capability: `bat-notify`, `--ask`, the
 *     tower's `--close-worker`, its `scope=mine`); none or several → a restricted Worker (no `BAT_TOWER_TERMINAL_ID`,
 *     PtyManager `helperRole: 'restricted'` → the restricted capability, electron/remote/helper-capability.ts).
 *   - a saved panel Worker tab whose PTY is gone and is created again (BAT reopened, ⏻ after the shell ended;
 *     Q-3: A, D590): bound again when the tower it saved still runs, is still a declared tower and is in the same
 *     workspace; otherwise restricted. 🔴 Never a tower capability.
 *   - BUG-246 / T1010 (U-107: A, D593): a saved helper-dispatched Worker tab (`--notify-id` dispatch; the T0537
 *     ownership `towerTerminalId` + `workorder` saved with the tab) whose PTY is created again — the same rule
 *     (`pty:create`'s `helperWorker`). A PTY that still runs keeps its env (`pty:restart`, T0576), and the
 *     Terminal Server recovery rebuilds with the env it had (T0704): neither comes here.
 *   - D594: the decision is made when the PTY is created — after a Recovery hold (T0578 / T1006) is released,
 *     not when the request arrives.
 *
 * 🔴 Only main decides: the dispatch IPC refuses a helper; `pty:create`'s `panelWorker` comes from BAT's own saved
 * tab (a window — `pty:create` is not a helper channel), and it can only bind to a running declared tower or
 * restrict. `BAT_TOWER_TERMINAL_ID` from any other source (workspace env vars) is replaced or dropped here.
 * 🔴 No `electron` import (headless-electron-free guard).
 */

import { normalizeCtMode, type CtMode } from './ct-mode'

export type PanelWorkerRole =
  | { role: 'worker'; towerTerminalId: string }
  | { role: 'restricted'; reason: 'no-tower' | 'several-towers' | 'tower-gone' | 'not-bound' }

/** What the decision reads from the host's PtyManager. */
export interface PanelWorkerRoleContext {
  /** Running PTYs of the workspace that declared `--set-role tower` (`PtyManager.listDeclaredTowers`). */
  listDeclaredTowers?(workspaceId: string): string[]
  /** BUG-258 / T1039: the mode a Tower PTY declared with `--set-role tower --mode` (`PtyManager.getTowerMode`). */
  getTowerMode?(terminalId: string): CtMode | undefined
  /**
   * BUG-266 / T1078: running PTY `terminalId` is a declared tower whose workspace main does not know yet
   * (`PtyManager.isDeclaredTowerWithoutWorkspace`: reattached after BAT reopened, its tab's own `pty:create` not sent).
   */
  isDeclaredTowerWithoutWorkspace?(terminalId: string): boolean
  /** BUG-266 / T1078: the workspace BAT saved for tab `terminalId` (Electron: the window registry; headless: none). */
  savedWorkspaceOf?(terminalId: string): string | undefined
}

/** Terminal ids that may be named (same whitelist as other external ids). */
const TERMINAL_ID_PATTERN = /^[a-zA-Z0-9._-]+$/

/** The dispatch decision: exactly one declared tower in the workspace → bound to it, otherwise restricted. */
export function decidePanelWorkerRole(ctx: PanelWorkerRoleContext, workspaceId: string | undefined, selfId?: string): PanelWorkerRole {
  const towers = workspaceId ? (ctx.listDeclaredTowers?.(workspaceId) ?? []).filter(id => id !== selfId) : []
  if (towers.length === 1) return { role: 'worker', towerTerminalId: towers[0] }
  return { role: 'restricted', reason: towers.length === 0 ? 'no-tower' : 'several-towers' }
}

/**
 * Q-3 (A): a saved panel Worker tab created again. `savedTowerTerminalId` = the tower the tab saved (absent: it
 * was restricted). Bound again only to that same tower, while it is one of the workspace's running declared towers.
 * BUG-266 / T1078 (Q-1: A): a tower BAT reattached after it reopened has no workspace in main until its own tab sends
 * `pty:create` again (a claude tab sends it after its Workers, a workspace not shown yet never does) — while it runs,
 * is declared (restored) and its workspace is still unknown, the workspace BAT saved for its tab stands in. Never a
 * request value; a known workspace is never overridden; a tower that is gone or not declared → restricted as before.
 */
export function decideRebuiltPanelWorkerRole(
  ctx: PanelWorkerRoleContext,
  workspaceId: string | undefined,
  savedTowerTerminalId: string | undefined,
  selfId?: string,
): PanelWorkerRole {
  if (!savedTowerTerminalId || !TERMINAL_ID_PATTERN.test(savedTowerTerminalId) || savedTowerTerminalId === selfId) {
    return { role: 'restricted', reason: 'not-bound' }
  }
  const towers = workspaceId ? ctx.listDeclaredTowers?.(workspaceId) ?? [] : []
  if (towers.includes(savedTowerTerminalId)) return { role: 'worker', towerTerminalId: savedTowerTerminalId }
  const reattachedTowerHere = !!workspaceId
    && ctx.isDeclaredTowerWithoutWorkspace?.(savedTowerTerminalId) === true
    && ctx.savedWorkspaceOf?.(savedTowerTerminalId) === workspaceId
  return reattachedTowerHere
    ? { role: 'worker', towerTerminalId: savedTowerTerminalId }
    : { role: 'restricted', reason: 'tower-gone' }
}

/**
 * The env and PtyManager field of the role: `BAT_TOWER_TERMINAL_ID` = the tower (bound), or removed (restricted,
 * with `helperRole: 'restricted'`). Every other key as given. A copy.
 */
export function applyPanelWorkerRole(
  customEnv: Record<string, string> | undefined,
  role: PanelWorkerRole,
): { customEnv: Record<string, string>; helperRole?: 'restricted' } {
  const env: Record<string, string> = { ...(customEnv ?? {}) }
  delete env.BAT_TOWER_TERMINAL_ID
  if (role.role === 'worker') return { customEnv: { ...env, BAT_TOWER_TERMINAL_ID: role.towerTerminalId } }
  return { customEnv: env, helperRole: 'restricted' }
}

/** One log fragment (ids and the reason only). */
export function describePanelWorkerRole(role: PanelWorkerRole): string {
  return role.role === 'worker' ? `worker tower=${role.towerTerminalId}` : `restricted (${role.reason})`
}

/**
 * BUG-258 / T1039 (U-123: D, D662): the CT mode of a panel-dispatched Worker. A helper dispatch gets `CT_MODE` from
 * the Tower's `--mode` (scripts/bat-terminal.mjs → `customEnv.CT_MODE`); the panel has no such flag, so the Worker
 * takes the mode its bound Tower declared with `--set-role tower --mode` (`PtyManager.getTowerMode`, T0562 / T0565).
 * Restricted, or the Tower declared no mode → null (no `CT_MODE`, as before T1039).
 * 🔴 Main decides: never read from the request.
 */
export function panelWorkerCtMode(ctx: PanelWorkerRoleContext, role: PanelWorkerRole): CtMode | null {
  if (role.role !== 'worker') return null
  return normalizeCtMode(ctx.getTowerMode?.(role.towerTerminalId))
}

/**
 * BUG-258 / T1039: the panel Worker's env with the CT dispatch flags main decided. `CT_MODE` / `CT_INTERACTIVE` from
 * the request (global / workspace env vars) are dropped; `mode` → `CT_MODE=<mode>`, and for `yolo` also
 * `CT_INTERACTIVE=0` (a yolo Tower always dispatches with `--no-interactive`; ask / on / off: the Tower decides
 * `--interactive` per research work order, which the panel cannot know → unset, the Worker follows the work order
 * metadata). Every other key as given. A copy. Only the panel dispatch calls it: a saved Worker tab created again
 * (`rebuiltWorkerCreateOptions`) keeps the env it is given.
 */
export function applyPanelWorkerCtMode(customEnv: Record<string, string> | undefined, mode: CtMode | null): Record<string, string> {
  const env: Record<string, string> = { ...(customEnv ?? {}) }
  delete env.CT_MODE
  delete env.CT_INTERACTIVE
  if (!mode) return env
  return { ...env, CT_MODE: mode, ...(mode === 'yolo' ? { CT_INTERACTIVE: '0' } : {}) }
}

/**
 * `pty:create`'s `panelWorker` field (a saved panel Worker tab, src/lib/panel-worker.ts): `{ towerTerminalId? }`.
 * Anything else → null (not a panel Worker tab: the create is unchanged).
 * BUG-246 / T1010: also `helperWorker` (a saved helper-dispatched Worker tab), same shape.
 */
export function parsePanelWorkerField(raw: unknown): { towerTerminalId?: string } | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const tower = (raw as { towerTerminalId?: unknown }).towerTerminalId
  return typeof tower === 'string' && tower ? { towerTerminalId: tower } : {}
}

/** Which saved Worker tab a `pty:create` is (the log tag only; both kinds follow the same rule). */
export type SavedWorkerKind = 'panel' | 'helper'

/**
 * BUG-246 / T1010: the saved-Worker part of a `pty:create` payload, taken out of it. `panelWorker` (T1007) and
 * `helperWorker` (T1010, the T0537 ownership of a helper-dispatched Worker tab) are the same request — "this saved
 * Worker tab, bound to that tower when it was saved"; `panelWorker` wins when both are sent. `helperRole` is never
 * taken from a payload. `options` is the payload without the three keys (a copy only when one was there).
 */
export function takeSavedWorkerFields<T extends object>(payload: T): {
  options: Omit<T, 'panelWorker' | 'helperWorker' | 'helperRole'>
  saved: { kind: SavedWorkerKind; towerTerminalId?: string } | null
} {
  if (!('panelWorker' in payload) && !('helperWorker' in payload) && !('helperRole' in payload)) {
    return { options: payload, saved: null }
  }
  const { panelWorker, helperWorker, helperRole: _role, ...options } = payload as T & { panelWorker?: unknown; helperWorker?: unknown; helperRole?: unknown }
  const panel = parsePanelWorkerField(panelWorker)
  if (panel) return { options, saved: { kind: 'panel', ...panel } }
  const helper = parsePanelWorkerField(helperWorker)
  return { options, saved: helper ? { kind: 'helper', ...helper } : null }
}

/**
 * BUG-246 / T1010 (D594): the env / PtyManager field of a saved Worker tab's new PTY — `decideRebuiltPanelWorkerRole`
 * then `applyPanelWorkerRole`. 🔴 Called when the PTY is about to be created (after a Recovery hold is released),
 * so the towers it reads are the ones running then (after View → Reload → "fresh start" the old declarations are gone).
 */
export function rebuiltWorkerCreateOptions<T extends { id: string; workspaceId?: string; customEnv?: Record<string, string> }>(
  ctx: PanelWorkerRoleContext,
  options: T,
  saved: { towerTerminalId?: string },
): { options: T & { helperRole?: 'restricted' }; role: PanelWorkerRole } {
  const role = decideRebuiltPanelWorkerRole(ctx, options.workspaceId, saved.towerTerminalId, options.id)
  const applied = applyPanelWorkerRole(options.customEnv, role)
  return { options: { ...options, customEnv: applied.customEnv, ...(applied.helperRole ? { helperRole: applied.helperRole } : {}) }, role }
}
