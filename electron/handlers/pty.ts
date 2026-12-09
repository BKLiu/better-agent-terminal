/**
 * PLAN-036 P0-C (T0390): `pty:*` + `settings:get-shell-path`, registered by
 * both Electron main and headless bat-server (see ./types.ts).
 *
 * The two hosts differ only in what they pass in:
 *   - Electron: the app-wide PtyManager (Terminal Server proxy or direct), shell
 *     from the local renderer is trusted as before.
 *   - headless: its own PtyManager (broadcastHub emit, no helper dir, BAT_* env
 *     scrubbed), and `validateShell` on — the shell path arrives from a remote
 *     client, so it must be an absolute path to an existing file (T0386 §5).
 *
 * 🔴 No `electron` import here (headless-electron-free guard).
 */
import * as fs from 'fs'
import * as path from 'path'
import type { CreatePtyOptions, PtyCreateResult } from '../../src/types'
import { isTerminalAutoReply } from '../close-worker'
import { logger } from '../logger'
import type { NotifyHoldController } from '../notify-hold'
import { hasMouseButtonPress } from '../terminal-blocked-state'
import { describePanelWorkerRole, rebuiltWorkerCreateOptions, takeSavedWorkerFields, type SavedWorkerKind } from '../panel-worker-role'
import { PtyLimitError, type PtyManager } from '../pty-manager'
import { resolveShellPath } from '../shell-path-resolver'
import type { HandlerContext, HandlerRegistrar } from './types'

export interface PtyHandlerDeps {
  /** Null while the host has not built its PtyManager yet (Electron: before app ready). */
  getPtyManager(): PtyManager | null
  /** Reject client-supplied shells that are not an absolute path to an existing file. */
  validateShell?: boolean
  /**
   * PLAN-041: whether a `pty:write` is the user's input (cancels a pending `--close-worker` of
   * that tab). Default (Electron, T0535): a local window, i.e. no remote connection. Headless
   * (T0536): a client connection — not a helper's.
   */
  isUserInput?: (ctx: HandlerContext) => boolean
  /**
   * PLAN-044 / T0566: called after a `pty:write` counted as the user's input (the same rule that
   * feeds `noteUserInput`) — the usage-limit scheduler cancels a pending automatic continue.
   */
  onUserInput?: (id: string) => void
  /**
   * T0788 / BUG-196: a helper's `pty:write` into a tab that waits for the user (a permission prompt,
   * AskUserQuestion, a codex approval) is held until the tab is answered (electron/notify-hold.ts);
   * the user's input restarts its quiet wait. Absent: written at once (before T0788).
   */
  notifyHold?: Pick<NotifyHoldController, 'interceptWrite' | 'onUserInput'>
    & Partial<Pick<NotifyHoldController, 'holdUserWrite' | 'afterSubmitWrite' | 'setReading' | 'isPromptShown' | 'onMousePress'>>
  /**
   * BUG-266 / T1078: the workspace BAT saved for tab `terminalId` (Electron: the window registry's saved tabs). A
   * saved Worker tab's rebuild reads it only for its saved tower while that tower runs declared and main does not
   * know its workspace (reattached). Absent (headless: no reattach) → as before T1078.
   */
  savedWorkspaceOf?: (terminalId: string) => string | undefined
}

/**
 * PLAN-068 W2 / T0904: who reports `terminal:reading-state` — one value per window / client, so two
 * windows on one tab do not overwrite each other (electron/notify-hold.ts `setReading`).
 */
export function readingReporterOf(ctx: HandlerContext): string {
  if (ctx.connectionId) return `conn:${ctx.connectionId}`
  return ctx.windowId ? `win:${ctx.windowId}` : 'local'
}

/**
 * Why `shell` is unacceptable, or null when it is fine. Empty / undefined is fine:
 * PtyManager then picks the host default shell.
 */
export function shellPathRejection(
  shell: unknown,
  statSync: (p: string) => { isFile(): boolean } = fs.statSync,
): string | null {
  if (shell === undefined || shell === null || shell === '') return null
  if (typeof shell !== 'string') return 'shell must be a string'
  if (!path.isAbsolute(shell)) return 'shell must be an absolute path'
  try {
    if (!statSync(shell).isFile()) return 'shell is not a file'
  } catch {
    return 'shell does not exist'
  }
  return null
}

/**
 * BUG-262 / T1045: the log line of a saved Worker tab's `pty:create` (BUG-245 / BUG-246), written after the create.
 * Only a PTY that was spawned (`created: true`) got the decided role — that line is the one before T1045. A PTY
 * still running (`created: false`, idempotent re-create) keeps its env and role, so the line says so and names
 * the decision only as not applied. `result` null = the create threw. Ids and the reason only.
 */
export function rebuiltWorkerCreateLogLine(
  id: string,
  kind: SavedWorkerKind,
  role: string,
  result: PtyCreateResult | null,
): string {
  const head = `[panel-dispatch] pty:create id=${id} saved ${kind} Worker`
  if (result?.ok && result.created) return `${head} → ${role}`
  if (result?.ok) return `${head} → created=false (unchanged: PTY still running; not applied: ${role})`
  const why = result?.code ? `code=${result.code}` : result ? 'ok=false' : 'error'
  return `${head} → not created (${why}; not applied: ${role})`
}

export function registerPtyHandlers(register: HandlerRegistrar, deps: PtyHandlerDeps): void {
  const rejectShell = (channel: string, shell: unknown): boolean => {
    if (!deps.validateShell) return false
    const reason = shellPathRejection(shell)
    if (!reason) return false
    logger.warn(`[pty] ${channel} rejected: ${reason} (${JSON.stringify(shell)})`)
    return true
  }

  // T0403: `{ ok, created }` — `created: false` tells the renderer the PTY was already running
  // (reload / reconnect), so it replays `pty:get-buffer` and does not retype an agent command.
  // Clients older than T0403 only test truthiness; `normalizePtyCreateResult` (renderer)
  // reads a bare boolean from an older server as "created".
  // T0424: over the PTY cap (PtyLimitError) → `{ ok: false, created: false, code, limit }`.
  // A thrown error crosses the remote WebSocket and Electron IPC as its message string only,
  // so the renderer could not tell "limit reached" apart without English string matching.
  // BUG-231 / T0951: `holdInputUntilLaunch` (a renderer that types an agent's launch command next)
  // → the input for a shell spawned here waits for `pty:launch-command` (PtyManager.holdInputForLaunch),
  // started in this tick, before any later `pty:write`. The flag is not passed on to PtyManager.
  register('pty:create', (_ctx, options: unknown): PtyCreateResult | Promise<PtyCreateResult> => {
    const raw = options as CreatePtyOptions
    if (rejectShell('pty:create', raw?.shell)) return { ok: false, created: false }
    const manager = deps.getPtyManager()
    if (!manager) return { ok: false, created: false }
    const holdInputUntilLaunch = !!raw && typeof raw === 'object' && raw.holdInputUntilLaunch === true
    let opts = raw
    if (raw && typeof raw === 'object' && 'holdInputUntilLaunch' in raw) {
      const { holdInputUntilLaunch: _flag, ...rest } = raw
      opts = rest
    }
    // BUG-245 / T1007 (Q-3: A): a saved panel Worker tab (`panelWorker`) gets its role from main — bound again to
    // the tower it saved while that tower runs declared in the workspace, else restricted (never a tower token).
    // BUG-246 / T1010: a saved helper-dispatched Worker tab (`helperWorker`) too, by the same rule.
    // `helperRole` is never taken from the payload (only this decision and `terminal:panel-dispatch` set it).
    let saved: ReturnType<typeof takeSavedWorkerFields>['saved'] = null
    if (opts && typeof opts === 'object') {
      const taken = takeSavedWorkerFields(opts)
      opts = taken.options as CreatePtyOptions
      saved = taken.saved
    }
    const create = (): PtyCreateResult => {
      // D594: decided now — after a Recovery hold is released, against the towers declared at this moment
      // BUG-262 / T1045: logged after the create, with what happened (a PTY still running keeps its env and role)
      let decided: { kind: SavedWorkerKind; role: string } | null = null
      if (saved) {
        // BUG-266 / T1078: + the reattached tower's saved workspace (main's own data, never the request)
        const rebuilt = rebuiltWorkerCreateOptions({
          listDeclaredTowers: ws => manager.listDeclaredTowers?.(ws) ?? [],
          isDeclaredTowerWithoutWorkspace: id => manager.isDeclaredTowerWithoutWorkspace?.(id) === true,
          ...(deps.savedWorkspaceOf ? { savedWorkspaceOf: deps.savedWorkspaceOf } : {}),
        }, opts, saved)
        opts = rebuilt.options
        decided = { kind: saved.kind, role: describePanelWorkerRole(rebuilt.role) }
        saved = null
      }
      let result: PtyCreateResult
      try {
        result = manager.createWithResult(opts)
        if (holdInputUntilLaunch && result.ok && result.created) manager.holdInputForLaunch(opts.id)
      } catch (err) {
        if (!(err instanceof PtyLimitError)) {
          if (decided) logger.log(rebuiltWorkerCreateLogLine(opts.id, decided.kind, decided.role, null))
          throw err
        }
        result = { ok: false, created: false, code: err.code, limit: err.limit }
      }
      if (decided) logger.log(rebuiltWorkerCreateLogLine(opts.id, decided.kind, decided.role, result))
      return result
    }
    // BUG-146 / T0578: Electron holds creates while the Recovery prompt is unanswered (headless never does)
    if (manager.isCreateHeld?.()) return manager.whenCreatesReleased(opts?.id).then(create)
    return create()
  })
  // T0215 (BUG-050 階段 1):改用 writeWithResult 回 `{ok, reason}`,讓 bat-notify 可據以 exit 1
  // T0535 (PLAN-041): a write from a local window (Electron IPC, no remote connection) is the
  // user's input — it cancels a pending `--close-worker` of that tab. Helper writes arrive over
  // RemoteServer (connectionId set) and do not count.
  // T0551 (BUG-140): nor does a write made only of the terminal's own replies (xterm's focus
  // in / out reports when a tab or workspace is switched, DSR / DA answers …) — same rule for
  // the local window and a headless client. The write itself goes to the PTY either way.
  // T0566 (PLAN-044): `{ auto: true }` marks BAT's own automatic write (the usage-limit continue
  // text and its Enter) — never the user's input, so it cancels neither a `--close-worker` delay
  // nor the usage-limit wait. A server before T0566 ignores the extra argument.
  // PLAN-068 W2 / T0904: `{ submit: true }` marks the Enter of an inbox answer — the user's input
  // (unlike `auto`), and like `auto` it is the Enter a notification's atomic window waits for.
  register('pty:write', (ctx, id: string, data: string, opts?: unknown) => {
    const manager = deps.getPtyManager()
    if (!manager) return { ok: false, reason: 'manager-not-ready' }
    const auto = !!opts && typeof opts === 'object' && (opts as { auto?: unknown }).auto === true
    const submit = !!opts && typeof opts === 'object' && (opts as { submit?: unknown }).submit === true
    // T0788 / BUG-196: a helper's write into a tab that waits for the user is held, not written
    // (`{ ok: true, held: true }`; bat-notify only checks `ok === false`, so its exit code is unchanged).
    // T0904: a contract-2 Tower's helper write is written by the controller (its result is returned).
    const held = deps.notifyHold?.interceptWrite(ctx, id, data)
    if (held) return held
    const fromUser = !auto && (deps.isUserInput ? deps.isUserInput(ctx) : !ctx.connectionId)
    if (fromUser && !isTerminalAutoReply(data)) {
      // T0940 (BUG-227) 案 A: was a hook / osc prompt shown when this key came? Asked before
      // `noteUserInput`, which clears the hook reason.
      const duringPrompt = deps.notifyHold?.isPromptShown?.(id) ?? false
      manager.noteUserInput(id, data) // T0965: a lone Esc / Ctrl+C closes the AskUserQuestion menu record
      deps.notifyHold?.onUserInput(id, data, { duringPrompt })
      // T1053: after the draft state took this input (the Tower auto new conversation reads it)
      deps.onUserInput?.(id)
    } else if (fromUser && hasMouseButtonPress(data)) {
      // T0757 / BUG-188 (D209): a click answers a prompt like a key does — clears the hook `blocked`
      // only; still not user input for `--close-worker` / the usage-limit wait (T0551 unchanged)
      manager.noteMousePress(id)
      deps.notifyHold?.onMousePress?.(id) // T0940: a click may have answered claude's survey
    }
    // T0904: between a notification's text and its Enter the user's input waits (written after it)
    if (!ctx.helper && deps.notifyHold?.holdUserWrite?.(id, data, { submit: auto || submit })) return { ok: true }
    const result = manager.writeWithResult(id, data)
    if (auto || submit) deps.notifyHold?.afterSubmitWrite?.(id, data)
    return result
  })
  // PLAN-068 W2 / T0904 (T0902 §5): the window of a contract-2 Tower tab says whether the user reads
  // it (`{ terminalId, reading }`, a boolean only); a helper never may (not in HELPER_CHANNEL_ROLES).
  register('terminal:reading-state', (ctx, args: unknown) => {
    if (ctx.helper) return { ok: false, reason: 'forbidden' }
    const terminalId = (args as { terminalId?: unknown } | null)?.terminalId
    const reading = (args as { reading?: unknown } | null)?.reading
    if (typeof terminalId !== 'string' || !terminalId || typeof reading !== 'boolean') return { ok: false, reason: 'invalid-args' }
    if (!deps.notifyHold?.setReading) return { ok: false, reason: 'unsupported' }
    deps.notifyHold.setReading(terminalId, readingReporterOf(ctx), reading)
    return { ok: true }
  })
  register('pty:resize', (_ctx, id: string, cols: number, rows: number) => {
    logger.log(`[resize] pty:resize id=${id} cols=${cols} rows=${rows}`)
    return deps.getPtyManager()?.resize(id, cols, rows)
  })
  register('pty:kill', (_ctx, id: string) => deps.getPtyManager()?.kill(id))
  // BUG-231 / T0951: 4th argument `{ holdInputUntilLaunch: true }` — as `pty:create` (an older client
  // sends three arguments; an older server ignores the fourth)
  register('pty:restart', (_ctx, id: string, cwd: string, shellPath?: string, restartOpts?: unknown) => {
    // Validate before restart() kills the running shell.
    if (rejectShell('pty:restart', shellPath)) return false
    const manager = deps.getPtyManager()
    const holdInput = !!restartOpts && typeof restartOpts === 'object'
      && (restartOpts as { holdInputUntilLaunch?: unknown }).holdInputUntilLaunch === true
    const restart = (): boolean | undefined => {
      const restarted = manager?.restart(id, cwd, shellPath)
      if (holdInput && restarted === true) manager?.holdInputForLaunch(id)
      return restarted
    }
    // BUG-146 / T0580: restart creates the new shell too — wait for the Recovery answer like
    // `pty:create` (after a recover the surviving id is registered, so it restarts on the server)
    if (manager?.isCreateHeld?.()) return manager.whenCreatesReleased(id, { channel: 'pty:restart' }).then(restart)
    return restart()
  })
  // BUG-231 / T0951: the launch command the renderer typed into a shell `pty:create` / `pty:restart`
  // held the input of — `command` (a string, with its `\r`) is written, then the held input; `null`
  // = no command after all, the held input is written as it is. Without a hold: a plain write.
  // Renderer only: not a helper channel (not in HELPER_CHANNEL_ROLES), and refused to a helper here.
  register('pty:launch-command', (ctx, id: unknown, command: unknown) => {
    if (ctx.helper) return { ok: false, reason: 'forbidden' }
    if (typeof id !== 'string' || !id || (command !== null && typeof command !== 'string')) return { ok: false, reason: 'invalid-args' }
    const manager = deps.getPtyManager()
    if (!manager) return { ok: false, reason: 'manager-not-ready' }
    if (command === null) manager.releaseLaunchHold(id, 'no-command')
    else manager.writeLaunchCommand(id, command)
    return { ok: true }
  })
  register('pty:get-cwd', (_ctx, id: string) => deps.getPtyManager()?.getCwd(id))
  // T0403: replay buffer, answered to the caller only (an invoke result, never a broadcast).
  register('pty:get-buffer', (_ctx, id: string) => deps.getPtyManager()?.getReplayBuffer(id) ?? null)

  const shellPathCache = new Map<string, string>()
  register('settings:get-shell-path', (_ctx, shellType: string) => {
    const cached = shellPathCache.get(shellType)
    if (cached) return cached

    const result = resolveShellPath(shellType, {
      platform: process.platform,
      env: process.env,
      existsSync: fs.existsSync,
    })
    shellPathCache.set(shellType, result)
    return result
  })
}
