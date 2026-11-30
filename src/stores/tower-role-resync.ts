/**
 * T1025 / BUG-254: the renderer asks main for every Tower declaration once it is ready.
 *
 * Main keeps the Towers (`--set-role tower`, and since T0949 the ones it restores when a Terminal
 * Server / PTY holder is reattached); the renderer learns them only from `terminal:role-changed`
 * events and keeps them in memory (workspace-store titles, tower-contract-store). T0949 resends them
 * on `did-finish-load`, but that comes before React has registered its listeners (measured on the
 * PTY holder reattach after an upgrade: sent at +261 ms from whenReady, App's first effect 23 ms
 * later), so a Tower restored before the window existed never reached the screen.
 *
 * Once this window has loaded its workspaces (its role listeners were registered on mount, before
 * that), it calls `pty.resendTowerRoles()`: main sends it the same `terminal:role-changed` events
 * again and the existing listeners apply them (idempotent; nothing is applied here). Local IPC only.
 * A main without the call (never: same build) or a failed call is logged and otherwise ignored.
 */

export interface TowerRoleResyncApi {
  resendTowerRoles?: () => Promise<number>
}

export async function resyncTowerRoles(api: TowerRoleResyncApi | undefined, logMessage: (message: string) => void): Promise<number | null> {
  const log = (message: string) => {
    try { logMessage(message) } catch { /* no logger (tests, closing window) */ }
  }
  if (!api || typeof api.resendTowerRoles !== 'function') {
    log('[tower-role] resync skipped: main has no resend call')
    return null
  }
  try {
    const sent = await api.resendTowerRoles()
    if (typeof sent === 'number' && sent > 0) log(`[tower-role] resync: main sent ${sent} Tower declaration(s)`)
    return typeof sent === 'number' ? sent : null
  } catch (error) {
    log(`[tower-role] resync failed: ${error instanceof Error ? error.message : String(error)}`)
    return null
  }
}
