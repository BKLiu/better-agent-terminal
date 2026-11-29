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
 *
 * 🔴 Only main decides: the dispatch IPC refuses a helper; `pty:create`'s `panelWorker` comes from BAT's own saved
 * tab (a window — `pty:create` is not a helper channel), and it can only bind to a running declared tower or
 * restrict. `BAT_TOWER_TERMINAL_ID` from any other source (workspace env vars) is replaced or dropped here.
 * 🔴 No `electron` import (headless-electron-free guard).
 */

export type PanelWorkerRole =
  | { role: 'worker'; towerTerminalId: string }
  | { role: 'restricted'; reason: 'no-tower' | 'several-towers' | 'tower-gone' | 'not-bound' }

/** What the decision reads from the host's PtyManager. */
export interface PanelWorkerRoleContext {
  /** Running PTYs of the workspace that declared `--set-role tower` (`PtyManager.listDeclaredTowers`). */
  listDeclaredTowers?(workspaceId: string): string[]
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
  return towers.includes(savedTowerTerminalId)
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
 * `pty:create`'s `panelWorker` field (a saved panel Worker tab, src/lib/panel-worker.ts): `{ towerTerminalId? }`.
 * Anything else → null (not a panel Worker tab: the create is unchanged).
 */
export function parsePanelWorkerField(raw: unknown): { towerTerminalId?: string } | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const tower = (raw as { towerTerminalId?: unknown }).towerTerminalId
  return typeof tower === 'string' && tower ? { towerTerminalId: tower } : {}
}
