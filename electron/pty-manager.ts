import * as fs from 'fs'
import * as net from 'net'
import * as path from 'path'
import { spawn, ChildProcess } from 'child_process'
import { PTY_LIMIT_REACHED, type CreatePtyOptions, type PtyCreateResult, type PtyReplayBuffer } from '../src/types'
import { broadcastHub } from './remote/broadcast-hub'
import { logger } from './logger'
import { openHelloConnection, type HelloFailure, type HelloOk, type ServerRequest, type ServerResponse } from './terminal-server/protocol'
import { readPidFile } from './terminal-server/pid-manager'
import { readRegistry, clearRegistry } from './terminal-server/pty-registry'
import { isValidPid, killProcessTree, releaseExitedPty, type KillTreeResult } from './terminal-server/process-tree'
import { getRuntimeSettingsSnapshot } from './claude-runtime-router'
import { claudeUpdateGuardEnv } from './claude-resolver'
import { resolvePtyLocaleEnv } from './pty-locale-env'
import { isTerminalAutoReply, normalizeWorkorderId, type CloseWorkerPtyManager } from './close-worker'
import type { CtMode } from './ct-mode'
import type { TowerDeclaration } from './terminal-role'
import type { CtWorktreeRecord } from './ct-worktree'
import { workerLaunchCtEnv, workerLaunchPreset, type WorkerLaunch, type WorkerLaunchCtEnv, type WorkerLaunchRestoreResult } from './worker-launch-persistence'
import { LaunchSuspectWatcher, TerminalBlockedTracker, type BlockedDetection, type BlockedState, type HookOrigin, type HookReportEvent, type HookReportResult } from './terminal-blocked-state'
import { agyOscEnv, CodexStateScanner, hasAgyProgramStatus, lastProgramStatus, PROGRAM_STATUS_PROBE_REPLY, type AgyOscRecord } from '../src/lib/codex-terminal-state'
import { AgyTurnMessageGate, decodeAgyTurnMessage } from '../src/lib/agy-turn-message'
import { towerContractStatus } from '../src/lib/tower-contract'
import { agentKindOfPreset, type AgentKind } from '../src/lib/agent-kind'
import { launchCommandEndsWithPrompt } from '../src/lib/launch-command'
import { TOWER_LAUNCH_PROMPT } from '../src/lib/tower-launch-prompt'
import type { InterruptedAgentSource } from './interrupted-agents'
import { describePtyFdGuardSkip, guardPtySpawnFds, type PtyFdGuardDeps, type PtyFdGuardOutcome } from './pty-spawn-fd-guard'
import { holderKeyOfDir } from './pty-holder'
import { claudeSessionEnvDropLine, isClaudeSessionIdentityEnvKey } from './claude-session-env'
import {
  claudeHooksRecords,
  computeHooksStatus,
  HOOKS_STATUS_CHANNEL,
  hooksStatusKey,
  type ClaudeHooksRecords,
  type HooksAgentKind,
  type HooksStatus,
} from './claude-hooks-status'

// Try to import @lydell/node-pty, fall back to child_process if not available
let pty: typeof import('@lydell/node-pty') | null = null
let ptyAvailable = false
try {
  pty = require('@lydell/node-pty')
  // Test if native module works by checking if spawn function exists and module is properly built
  if (pty && typeof pty.spawn === 'function') {
    ptyAvailable = true
    logger.log('node-pty loaded successfully (using @lydell/node-pty)')
  } else {
    logger.warn('node-pty loaded but spawn function not available')
  }
} catch (e) {
  logger.warn('@lydell/node-pty not available, falling back to child_process:', e)
}

interface PtyInstance {
  process: any // IPty or ChildProcess, or null when Terminal Server manages the PTY
  type: 'terminal'  // Unified to 'terminal' - agent types handled by agentPreset
  cwd: string
  usePty: boolean
  shell?: string       // Stored for heartbeat recovery rebuild (T0112)
  shellArgs?: string[] // Stored for heartbeat recovery rebuild (T0112)
  /**
   * BUG-101 (T0394): pty:create was sent to the Terminal Server and its pty:created has not
   * arrived yet. The server answers pty:created before any exit of the PTY it spawns, so a
   * pty:exit for this id seen while this is set belongs to the process it replaced.
   */
  awaitingCreated?: boolean
  /**
   * T0448 (T0445 #4): the `customEnv` this process was spawned with. `restart` re-uses it: a
   * restarted worker keeps `BAT_TOWER_TERMINAL_ID`, so headless re-issues it a worker capability
   * for the same tower instead of promoting it to tower. T0525 (BUG-131): recorded on every
   * spawn path (Terminal Server too) and re-used by Electron's restart and the Terminal Server
   * recovery rebuild as well — workspace / global env vars and `CT_MODE` / `CT_INTERACTIVE`
   * survive them.
   */
  customEnv?: Record<string, string>
  /**
   * T0523 / BUG-129: the workspace this PTY was created for (its `BAT_WORKSPACE_ID`). `restart`
   * passes it on; before T0523 a restarted PTY got `BAT_WORKSPACE_ID=''`.
   */
  workspaceId?: string
  /** T0525 (BUG-131): the `agentPreset` it was created with (decides `claudeCliUpdateGuardEnv`). */
  agentPreset?: string
  /**
   * PLAN-041 / T0535: the work order a Tower dispatched this Worker for (`terminal:create-agent-command`
   * `workorder`, normalized). With `customEnv.BAT_TOWER_TERMINAL_ID` it is what `--close-worker`
   * looks up. Kept by `restart` and the Terminal Server recovery. Not known to a PTY registered
   * from the Terminal Server's list (T0108) or re-created by a restored tab after BAT reopens —
   * main then takes it from the saved tab (T0537, `electron/worker-ownership.ts`).
   */
  workorder?: string
  /**
   * PLAN-047 W1 / T0583: the worktree a `--isolation worktree` dispatch created for this Worker
   * (electron/ct-worktree.ts) — `--close-worker --worktree remove|archive` cleans it after the tab
   * closes. Kept by `restart` and the Terminal Server recovery, like `workorder`; after BAT reopens
   * main takes it from the saved tab (T0537 path).
   */
  worktree?: CtWorktreeRecord
  /**
   * BUG-245 / T1007: a panel-dispatched Worker without a Tower (`terminal:panel-dispatch`, main decides) —
   * its helper capability is the restricted worker one (`helperEnv` `restricted`). Kept by `restart` and
   * the Terminal Server recovery, like `workorder`; never from a helper request.
   */
  helperRole?: 'restricted'
  /**
   * T0565 / D148: the role a program in this tab declared (`bat-terminal.mjs --set-role tower`,
   * `terminal:set-role`) and the CT mode it declared with it (`--mode`; undefined = never given).
   * Kept by `restart` and the Terminal Server recovery; gone with the instance when the PTY ends.
   * Not known to a PTY registered from the Terminal Server's list (T0108) until CT declares again.
   */
  role?: 'tower'
  towerMode?: CtMode
  /**
   * PLAN-068 W0 / T0903: the BAT ↔ CT contract the Tower declared with that `--set-role`
   * (`--bat-contract <n>`, src/lib/tower-contract.ts). Same life as `role`: kept by `restart` and the
   * Terminal Server recovery, gone with the PTY; every `--set-role` overwrites it, one without
   * `--bat-contract` clears it (undefined = not declared). Not saved.
   */
  towerContract?: number
  /**
   * BUG-259 / T1067: registered from the Terminal Server's list (T0108, BAT reopened with the PTY still
   * running) — this process did not create it, so it knows none of its launch fields until a restored tab
   * sends `pty:create` again (`created: false`). The query handlers then read the agent preset / work order
   * from BAT's own saved data (`isReattached`). A ⏻ restart (`create`) and a recovery rebuild (a new
   * shell) drop it.
   */
  reattached?: true
  /**
   * BUG-263 / T1068: `createWithCommand` created this PTY for a helper or panel dispatch
   * (`markDispatchedWorker`; never from a `pty:create` payload). Electron keeps such a PTY's launch
   * (`getWorkerLaunch`: preset + CT dispatch flags + pid) in `worker-launches.json`
   * (electron/worker-launch-persistence.ts) and puts it back after BAT reopens (`restoreWorkerLaunch`).
   * Kept by `restart` and the Terminal Server recovery, like `workorder`.
   */
  dispatchedWorker?: true
  /**
   * BUG-263 / T1068: the CT dispatch flags (`CT_MODE` / `CT_INTERACTIVE`) put back from BAT's own record of
   * this process (`restoreWorkerLaunch`) onto a reattached Worker whose env this process does not know.
   * `isYoloTerminal` reads it before `customEnv`: the running process was spawned with these, a later
   * idempotent re-create's `customEnv` (workspace env vars) never reached it. `restart` and the recovery
   * rebuild spawn the new shell with them, as they did before BAT reopened (T0525).
   */
  launchCtEnv?: WorkerLaunchCtEnv
  /**
   * T0949 / BUG-230: the PTY process's pid — Terminal Server `pty:created` / `pty:list`, or the
   * direct process's. Undefined until known (a rebuild awaits its `pty:created`).
   */
  pid?: number
  /**
   * T0949: the pid of the process that made the last `--set-role` (`noteTowerDeclaration`), and that
   * call's `--agent` hint. Main saves a Tower's declaration only while this pid still runs here
   * (`getTowerDeclaration`) and puts it back after BAT reopens only onto that same process
   * (electron/terminal-role.ts `TowerRolePersistence`); a ⏻ restart / recovery rebuild runs another pid.
   */
  towerDeclaredPid?: number
  towerAgent?: string
  /**
   * T1053: how many `--set-role tower` this PTY instance received (`noteTowerDeclaration`, called by
   * `terminal:set-role` only) — the Tower auto new conversation releases its hold on a new one (Q-5).
   */
  towerDeclarations?: number
  /** T1053: ms epoch (wall clock) this PTY instance was registered — the idle anchor when nobody typed in it. */
  createdAt?: number
}

/**
 * PLAN-047 M1 / T0582: what the helper query channels (`terminal:whoami` / `list` / `get-state`,
 * electron/terminal-query-handlers.ts) read about a running PTY. A copy; never the env.
 */
export interface PtyTerminalInfo {
  id: string
  cwd: string
  workspaceId?: string
  /** `customEnv.BAT_TOWER_TERMINAL_ID`: the Tower that dispatched it. */
  towerTerminalId?: string
  workorder?: string
  agentPreset?: string
  /** BUG-245 / T1007: a restricted panel Worker (`PtyInstance.helperRole`). */
  helperRole?: 'restricted'
  role?: 'tower'
  towerMode?: CtMode
  /** PLAN-068 W0 / T0903: the contract a Tower declared (`--bat-contract`; absent = none). */
  towerContract?: number
  yolo: boolean
}

/**
 * T0582: a PTY that ended recently (exit / kill), so `terminal:get-state` can answer `exited` and
 * `terminal:read-output` can still read its last output. At most `EXITED_PTY_RECORD_MAX`, for
 * `EXITED_PTY_RECORD_TTL_MS`; a running PTY with the same id (restart, re-create) wins.
 */
export interface ExitedPtyRecord extends Omit<PtyTerminalInfo, 'yolo' | 'role' | 'towerMode' | 'towerContract'> {
  exitedAt: number
  /** Unknown for a kill until the process's own exit arrives (it may never). */
  exitCode?: number
  lastOutputAt: number | null
  /** The last `EXITED_PTY_TAIL_MAX_CHARS` of its replay buffer (`total` as it was). */
  tail: PtyReplayBuffer
  /**
   * PLAN-047 Q3 / T0589: `PtyInstance.worktree` of an isolated Worker, so `worktree:terminal-status`
   * still answers after its tab closed (electron/worktree-status-handlers.ts).
   */
  worktree?: CtWorktreeRecord
  /** T0600: when its claude ran `SessionStart` (ms epoch); absent = not reported before it ended. */
  agentStartedAt?: number
  /** T0642: the session id its claude's last `SessionStart` sent; absent = none known when it ended. */
  claudeSessionId?: string
  /** PLAN-071 P2 / T0988: the conversation id its agy's last `SessionStart` (BAT agy plugin) sent. */
  agySessionId?: string
}

/** T0582: exited PTYs remembered (oldest dropped first). */
export const EXITED_PTY_RECORD_MAX = 32
/** T0582: how long an exited PTY is remembered. */
export const EXITED_PTY_RECORD_TTL_MS = 10 * 60_000
/** T0582: raw output kept per exited PTY (UTF-16 code units). */
export const EXITED_PTY_TAIL_MAX_CHARS = 32 * 1024

/** T0535: `CreatePtyOptions` + the work order of a helper-dispatched Worker (main-side only); T0583: + its worktree. */
export type PtyManagerCreateOptions = CreatePtyOptions & {
  workorder?: string
  worktree?: CtWorktreeRecord
  /** BUG-245 / T1007: main-side only (`terminal:panel-dispatch`, `pty:create` of a saved panel Worker tab). */
  helperRole?: 'restricted'
}

/** T0525 (BUG-131): what a PTY's env is built from; recorded on the instance for rebuilds. */
interface PtyEnvSpec {
  customEnv: Record<string, string>
  workspaceId?: string
  agentPreset?: string
  /** BUG-245 / T1007: a restricted panel Worker — no `BAT_TOWER_TERMINAL_ID` at all (CT reads it as the role). */
  helperRole?: 'restricted'
}

/**
 * T0704 (BUG-171): what the Terminal Server watchdog (heartbeat + recovery) reads and does to
 * processes. Tests replace parts of it; the defaults are the product behaviour.
 */
export interface ServerWatchdogDeps {
  /** Monotonic ms — never the wall clock, which an NTP correction moves (BUG-171). */
  now: () => number
  /** `process.kill(pid, 0)`: the process exists (EPERM counts as alive). */
  isProcessAlive: (pid: number) => boolean
  /** T0540 `killProcessTree` (Windows `taskkill /F /T`; elsewhere `not-windows`). */
  killTree: (pid: number) => Promise<KillTreeResult>
  /** `process.kill(pid, signal)`; throws when the process is gone. */
  kill: (pid: number, signal: NodeJS.Signals) => void
  platform: NodeJS.Platform
}

export const defaultServerWatchdogDeps: ServerWatchdogDeps = {
  now: () => performance.now(),
  isProcessAlive: (pid) => {
    try {
      process.kill(pid, 0)
      return true
    } catch (e) {
      return (e as NodeJS.ErrnoException)?.code === 'EPERM'
    }
  },
  killTree: (pid) => killProcessTree(pid),
  kill: (pid, signal) => { process.kill(pid, signal) },
  platform: process.platform,
}

/**
 * T0704 (BUG-171): end the PTY processes a dead / replaced Terminal Server left (T0113 registry
 * cleanup; Electron startup and the recovery). T0540 order: the tree first, while the shell still
 * links it (a shell killed first leaves its children as orphans, BUG-171 had 12 such bash). A
 * tree taskkill ended → no further signal (the pid may already be reused); otherwise SIGTERM.
 * Never rejects.
 */
export async function killOrphanPtyProcesses(
  pids: number[],
  deps: Pick<ServerWatchdogDeps, 'killTree' | 'kill'> = defaultServerWatchdogDeps,
): Promise<void> {
  await Promise.all(pids.filter(isValidPid).map(async (pid) => {
    let tree: KillTreeResult = 'failed'
    try { tree = await deps.killTree(pid) } catch { /* treated as failed */ }
    if (tree === 'killed') return
    try { deps.kill(pid, 'SIGTERM') } catch { /* already dead */ }
  }))
}

/** T0704: why `handleServerDeath` ran (logged). */
export type ServerDeathReason = 'heartbeat' | 'ipc-exit' | 'tcp-close' | 'unspecified'

/** T0857: `PtyManager.connectToServer`; `protocol` 0 = a server before T0857 (no hello). */
export type ServerConnectResult =
  | { ok: true; protocol: number; hello: HelloOk | null }
  | { ok: false; reason: HelloFailure }

/**
 * Host dependencies (PLAN-036 T0389). PtyManager does not import `electron`:
 * Electron main builds these with `createElectronPtyDeps()` (main.ts), the
 * headless bat-server with its own emit / dataDir.
 */
export interface PtyManagerDeps {
  /** Deliver PTY events (`pty:output` / `pty:exit` / `terminal-server:status`) to subscribers. */
  emit: (channel: string, ...args: unknown[]) => void
  /** Data directory holding the Terminal Server PTY registry (Electron = userData). */
  dataDir: string
  /**
   * T0140: absolute path to the helper scripts (bat-terminal.mjs, bat-notify.mjs),
   * injected into PTY env as `BAT_HELPER_DIR`. Empty / undefined = not injected
   * (headless: not set — `helperEnv` supplies `BAT_HELPER_DIR` together with the PTY's
   * capability, T0433).
   * T0481 (BUG-119): with it, `dataDir` is injected as `BAT_USER_DATA` too — the helpers find
   * `server-cert.json` / `Logs` there instead of guessing the directory from the app name
   * (a `--runtime=N` instance has no `BAT_RUNTIME` in its PTYs). Same name and value the
   * Terminal Server's PTYs already inherit from its process env (main.ts fork).
   */
  helperDir?: string
  /**
   * T0390: drop inherited `process.env` keys before the PTY env is built (true = drop).
   * Headless passes a BAT_* filter so a bat-server started from inside a BAT terminal
   * does not leak that session's `BAT_HELPER_DIR` / `BAT_REMOTE_TOKEN` / `BAT_TOWER_TERMINAL_ID`
   * into remote shells. Undefined = inherit everything (pre-T0390 behaviour).
   * BUG-239 / T0995: Electron passes `isClaudeSessionIdentityEnvKey` (electron/claude-session-env.ts), headless
   * `isHeadlessScrubbedEnvKey` (BAT_* + the same list).
   */
  dropInheritedEnv?: (key: string) => boolean
  /**
   * T0404: most PTYs this manager runs at once; `pty:create` for a new id beyond it throws
   * `PtyLimitError` (running PTYs are untouched). Headless only. Undefined / 0 = unlimited
   * (Electron: local PTY lifetime is owned by the windows).
   */
  maxInstances?: number
  /**
   * T0432: called with the id of a PTY that is gone — killed (`kill` / `killAll` / restart's
   * kill), exited on its own, or (T0433) failed to spawn. A stale exit of a replaced process is not reported. May be
   * called twice for one PTY (kill, then its exit); listeners must be idempotent. Headless
   * revokes the PTY's helper capability here (Electron too since T0575). Undefined = no hook.
   */
  onPtyExit?: (id: string) => void
  /**
   * PLAN-068 W9 / T0910: the hooks launch decisions `getHooksStatus` reads (electron/claude-hooks-status.ts).
   * Undefined = this process's `claudeHooksRecords` (what `createBatMcpLaunchArgs` writes); tests pass their own.
   */
  hooksRecords?: ClaudeHooksRecords
  /**
   * PLAN-048 / T0607: the Terminal Server died and its PTYs are being rebuilt under the same ids
   * (no `onPtyExit` for them) — Electron cancels every pending tower question here. A throwing
   * listener is logged and ignored. Undefined = no hook.
   */
  onServerRecovery?: () => void
  /**
   * T0609 (BUG-153): PTY `id`'s `blocked` changed (a hook report, the user's input, the PTY
   * ending, the Terminal Server recovery) — the renderer push (electron/terminal-attention.ts).
   * T0694: also when its agent's turn started / ended (`isAgentTurnActive`).
   * Called synchronously; a throwing listener is logged and ignored. Undefined = no hook.
   */
  onBlockedChange?: (id: string) => void
  /**
   * T0433: extra env for the helpers (`bat-terminal.mjs` / `bat-notify.mjs`) inside PTY `id`,
   * spread last so neither `customEnv` nor the inherited env can override it. Called once
   * per PTY actually spawned — never for an idempotent re-create of a running id, whose
   * env (and helper capability) must stay valid. Both hosts issue the PTY's capability here
   * (`BAT_REMOTE_PORT` / `BAT_REMOTE_TOKEN`; Electron since T0575, `buildLocalHelperEnv`); the
   * server token never goes through it. Inherited `BAT_REMOTE_*` it does not supply are dropped
   * from the PTY env (a BAT started inside a BAT tab, T0575). Undefined = nothing extra.
   */
  helperEnv?: (id: string, customEnv: Record<string, string>, opts?: { restricted?: boolean }) => Record<string, string>
  /**
   * PLAN-044 / T0566: every chunk of live PTY output (direct and Terminal Server), as it is
   * queued for the `pty:output` broadcast — not the T0108 replay of a reconnected Terminal
   * Server. The usage-limit scheduler reads the screen from it. A throwing listener is logged
   * and ignored. Undefined = no hook.
   */
  onPtyOutput?: (id: string, data: string) => void
  /**
   * T0964 / BUG-235: an applied claude `user-prompt-submit` hook report of running PTY `id` (claude took
   * its input box) — NotifyHoldController `onPromptSubmitted`. A throwing listener is logged and ignored.
   */
  onUserPromptSubmit?: (id: string) => void
  /**
   * PLAN-047 / T0576: the PTYs that survived on the Terminal Server — called with the T0108
   * replay list (`pty:list` after a reconnect; ids registered from it are running) and with `[]`
   * when the Terminal Server died (T0112 recovery: no earlier PTY survives; the rebuilt ones are
   * new spawns). Electron settles its restored helper capabilities here. A throwing listener is
   * logged and ignored. Undefined = no hook.
   */
  onSurvivingPtys?: (ids: string[]) => void
  /**
   * T0949 / BUG-230: a Tower PTY's declaration or pid changed (`setTerminalRole`,
   * `noteTowerDeclaration`, `restoreTowerDeclaration`, a new `pty:created` pid). Electron persists
   * the declarations here (electron/terminal-role.ts `TowerRolePersistence`). A throwing listener is
   * logged and ignored. Undefined = no hook (headless).
   */
  onTowerRoleChange?: (id: string) => void
  /**
   * BUG-263 / T1068: a dispatched Worker PTY's launch record changed (`markDispatchedWorker`, a new
   * `pty:created` pid). Electron persists the launches here (electron/worker-launch-persistence.ts).
   * A throwing listener is logged and ignored. Undefined = no hook (headless).
   */
  onWorkerLaunchChange?: (id: string) => void
  /**
   * PLAN-050 / T0642: a `session-start` report changed running PTY `id`'s claude session id
   * (`getClaudeSessionId`). Not called when the PTY ends (`onPtyExit`) or for the Terminal Server
   * recovery (`onServerRecovery`), which drop it. Electron persists the session ids here. A
   * throwing listener is logged and ignored. Undefined = no hook.
   */
  onClaudeSessionChange?: (id: string) => void
  /**
   * PLAN-055 B1 / T0766: the Terminal Server died — what each PTY about to be rebuilt as a plain
   * shell still knew (`collectInterruptedAgentSources`), taken before the recovery clears its
   * `agentStarted` / claude session id. Electron lists the interrupted agent tabs from it
   * (electron/interrupted-agents.ts). Called once per recovery, also with `[]`. A throwing listener
   * is logged and ignored. Undefined = no hook.
   */
  onAgentsInterrupted?: (sources: InterruptedAgentSource[]) => void
  /** T0704: replaces parts of `defaultServerWatchdogDeps` (tests). Undefined = the defaults. */
  serverWatchdog?: Partial<ServerWatchdogDeps>
  /**
   * BUG-205 / T0806: platform / file check for the Linux fd guard of direct spawns
   * (electron/pty-spawn-fd-guard.ts; tests). Undefined = `process.platform` + `fs.existsSync`.
   */
  fdGuard?: PtyFdGuardDeps
  /**
   * PLAN-061 / T0811: the platform of the host running the PTYs (this process: the Terminal Server
   * is forked on the same host, headless runs its own PtyManager), for the OSC 7501 probe reply —
   * `win32` (system ConPTY drops OSC replies, T0789) writes none (tests). Undefined = `process.platform`.
   */
  hostPlatform?: NodeJS.Platform
  /**
   * PLAN-071 P2 / T0988 (H-5): whether the agy an `antigravity-cli` tab launches writes OSC 7501
   * (`createAgyOscVersionCheck`, electron/agy-osc-version.ts: `agy --version` >= 1.4.0). True → the tab is
   * `blockedDetection: osc` from its launch (`agentStarted: false` until its first sequence). Asked once
   * per `create` of such a tab. Undefined = never (the tab stays `none` until a sequence is seen).
   */
  agyWritesOsc?: (baseCommand: string) => Promise<boolean>
  /**
   * PLAN-071 P4 / T0993 (U-87: A): the turn's last assistant message of a contract-2 agy Tower tab — its OSC
   * `state=done` `msg`, decoded (src/lib/agy-turn-message.ts), one per turn — for the Tower turn cards
   * (`TowerCardStore.offerAgyTurnMessage`). 🔴 Never called for any other tab (their `msg` is never read).
   * A throwing listener is logged and ignored. Undefined = the `msg` is never read.
   */
  onAgyTurnMessage?: (id: string, text: string) => void
}

/** T0404: `pty:create` refused because the manager already runs `maxInstances` PTYs. */
export class PtyLimitError extends Error {
  readonly code = PTY_LIMIT_REACHED
  constructor(readonly limit: number) {
    super(`PTY limit reached: this server already runs ${limit} terminals (max ${limit}). Close a terminal and try again.`)
    this.name = 'PtyLimitError'
  }
}

/** Minimal window surface `createWindowBroadcastEmit` needs (structurally matches BrowserWindow). */
export interface PtyEventWindow {
  isDestroyed(): boolean
  webContents: { send(channel: string, ...args: unknown[]): void }
}

/**
 * Electron emit: send to every live window, then mirror to remote clients via
 * broadcastHub (the pre-T0389 `PtyManager.broadcast` behaviour).
 */
export function createWindowBroadcastEmit(getWindows: () => PtyEventWindow[]): PtyManagerDeps['emit'] {
  return (channel, ...args) => {
    for (const win of getWindows()) {
      if (!win.isDestroyed()) {
        try {
          win.webContents.send(channel, ...args)
        } catch {
          // Render frame may be disposed during window reload/close
        }
      }
    }
    broadcastHub.broadcast(channel, ...args)
  }
}

/**
 * T0403: raw replay buffer cap per PTY, in UTF-16 code units (JS string length). Trimming
 * runs once the buffer passes cap + slack, so a busy terminal does not re-copy 256K on
 * every 16ms flush.
 */
export const REPLAY_BUFFER_MAX_CHARS = 256 * 1024
const REPLAY_BUFFER_TRIM_SLACK = 64 * 1024

/**
 * T0403: keep at most `max` trailing chars of `buf`, starting the kept part where a replay
 * into a fresh terminal is safe: right after a `\n`, else at an ESC (start of a sequence,
 * never its middle), else at the plain cut point moved off a surrogate-pair half.
 */
export function trimReplayBuffer(buf: string, max: number): string {
  if (buf.length <= max) return buf
  const cut = buf.length - max
  const nl = buf.indexOf('\n', cut)
  if (nl !== -1) return buf.slice(nl + 1)
  const esc = buf.indexOf('\x1b', cut)
  if (esc !== -1) return buf.slice(esc)
  const code = buf.charCodeAt(cut)
  return buf.slice(code >= 0xdc00 && code <= 0xdfff ? cut + 1 : cut)
}

// BUG-084 / T0372: a claude-cli terminal running the embedded binary also gets DISABLE_UPDATES
// (see claudeUpdateGuardEnv), so a manual `claude update` cannot rename the binary inside
// app.asar.unpacked. Decided from the persisted runtime mode — the same snapshot
// `claude:get-cli-path` resolves from right before the renderer creates this PTY. System mode,
// including its async fallback-to-embedded case, and plain terminals are left updatable;
// DISABLE_AUTOUPDATER still covers the background updater everywhere.
function claudeCliUpdateGuardEnv(agentPreset?: string): Record<string, string> {
  if (agentPreset !== 'claude-cli' && agentPreset !== 'claude-cli-worktree') return {}
  return claudeUpdateGuardEnv(getRuntimeSettingsSnapshot().mode === 'embedded' ? 'embedded' : 'system')
}

export class PtyManager implements CloseWorkerPtyManager {
  private instances: Map<string, PtyInstance> = new Map()
  private readonly deps: PtyManagerDeps
  /**
   * T0983 (PLAN-066 F4 option D, D522), Windows hosts only: ids whose Terminal Server PTY exited by itself. The server
   * keeps that PTY's conhost until the tab is closed; `kill(id)` then still sends `pty:kill` (a server before T0983
   * ignores a kill for an id it no longer has, without replying). Cleared by that kill, a new `pty:create` of the id
   * (the server releases it there) and a recovery (the old server and its conhosts are gone).
   */
  private readonly serverExitedIds = new Set<string>()
  /** T0983: the same for direct mode, with the node-pty object itself (released here, `releaseExitedPty`). */
  private readonly exitedDirectPtys = new Map<string, unknown>()

  // PTY output batching: accumulate data over 16ms windows to reduce IPC overhead
  private outputBuffers: Map<string, string> = new Map()
  private outputFlushTimer: ReturnType<typeof setTimeout> | null = null
  private static readonly BATCH_INTERVAL_MS = 16

  // Output ring buffer for supervisor queries (last N lines per terminal)
  private static readonly RING_BUFFER_LINES = 50
  private outputRingBuffers: Map<string, string[]> = new Map()

  // T0403: raw output tail per PTY for `pty:get-buffer` replay (VT sequences intact, unlike
  // the line ring buffer above). Appended in the same tick as the pty:output broadcast.
  private replayBuffers: Map<string, PtyReplayBuffer> = new Map()

  // T0535 (PLAN-041): when each PTY last produced output / got input typed in a local window.
  // `--close-worker` refuses a busy Worker and cancels a delayed close on either.
  private lastOutputAt: Map<string, number> = new Map()
  private lastUserInputAt: Map<string, number> = new Map()
  // BUG-151 / T0598: input that reached a dispatched PTY before its launch command (in order)
  private dispatchInputHolds: Map<string, string[]> = new Map()
  // BUG-231 / T0951: the holds above that a renderer's launch command ends (`holdInputForLaunch`) —
  // their safety timer and held bytes (the input itself is in `dispatchInputHolds`)
  private launchInputHolds: Map<string, { timer: ReturnType<typeof setTimeout>; bytes: number }> = new Map()
  // T0978 / D516: the launch-prompt turn of each PTY (`isLaunchPromptTurn`). `pending` = the launch command
  // written into this process ended with a prompt argument and no `user-prompt-submit` came yet;
  // `current` = the latest `user-prompt-submit` was that first one. Ends with the process (`recordExit`),
  // a Terminal Server recovery rebuild (a new shell, no launch command) or the second submit.
  private launchPromptTurns: Map<string, 'pending' | 'current'> = new Map()
  // T0582: recently ended PTYs (insertion order = oldest first), for the helper query channels
  private exitedPtys: Map<string, ExitedPtyRecord> = new Map()
  // PLAN-047 M1b-1 / T0590: `blocked` (claude hooks) and each terminal's `blockedDetection`
  // T0609: `deps` is assigned by the constructor before any report can arrive
  // T0642: + the claude session id of a `session-start` (`onClaudeSessionChange`)
  // T0694: + the agent's turn; its quiet fallback reads the PTY's last output time
  private blockedTracker = new TerminalBlockedTracker(
    logger,
    undefined,
    id => this.deps.onBlockedChange?.(id),
    id => this.deps.onClaudeSessionChange?.(id),
    { lastOutputAt: id => this.lastOutputAt.get(id) ?? null },
  )
  // T0600 option B: `[agent-command] launch-suspect` (log only)
  private launchSuspect = new LaunchSuspectWatcher(logger)
  // T0621: codex's OSC 7501 in the live output (read only) → `blockedTracker.observeCodexState`
  private codexStates = new CodexStateScanner()
  /** T0993 (U-87): one turn card per agy turn of a contract-2 agy Tower tab (a hash per tab, never the text). */
  private readonly agyTurnMessages = new AgyTurnMessageGate()
  // PLAN-068 W9 / T0910: `--set-role --bat-contract` waiting for a PTY's first hook report, and the
  // `hooksStatus` last sent per declared-contract Tower (`terminal:hooks-status` on a change only)
  private hookReportWaiters: Map<string, Set<() => void>> = new Map()
  private lastHooksStatusKey: Map<string, string> = new Map()

  // Terminal Server proxy (PLAN-008 Phase 2b / T0107)
  private serverProcess: ChildProcess | null = null

  // TCP reconnect channel (T0108)
  private tcpSocket: net.Socket | null = null
  // T0857: the pid `server:hello-ok` reported (TCP mode liveness falls back to it without a pid file)
  private tcpServerPid: number | null = null

  // Heartbeat watchdog (T0112)
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  // T0704 (BUG-171): `watchdog.now()` (monotonic) of the last pong, and how many ticks in a row found it late
  private lastPongAt = 0
  private missedPongs = 0
  private isRecovering = false
  // T0150 (BUG-035): set by main.ts before graceful shutdown so the watchdog
  // does not mistake the intentional TCP close / IPC exit for a crash and
  // re-fork an orphan Terminal Server.
  private isShuttingDown = false
  private static readonly HEARTBEAT_INTERVAL_MS = 10_000  // 10 seconds
  private static readonly HEARTBEAT_TIMEOUT_MS = 3_000    // a tick more than interval + 3 s after the last pong is late
  // T0704: late ticks in a row (~30 s) before the liveness check; with the server process and its IPC
  // both alive it is still only logged (`[heartbeat] late pong`), never a recovery
  private static readonly HEARTBEAT_MAX_MISSES = 3
  private readonly watchdog: ServerWatchdogDeps
  /** BUG-205 / T0806 */
  private readonly fdGuard: PtyFdGuardDeps
  // T0704: bumped when a recovery starts; a listener attached to an earlier server drops its messages
  private serverGeneration = 0
  private droppedStaleMessages = 0
  // T0704: the listeners on the fork IPC server, so a recovery can detach them
  private serverListeners: { server: ChildProcess; onMessage: (msg: ServerResponse) => void; onExit: () => void } | null = null

  /** Callback provided by main.ts to re-fork a new Terminal Server process. */
  onRequestNewServer: (() => Promise<ChildProcess | null>) | null = null

  // BUG-146 / T0578: while the Recovery prompt is unanswered, `pty:create` waits here instead of
  // spawning a direct shell for an id that may be running on the surviving Terminal Server.
  private createHold: { waiters: Array<() => void>; heldIds: string[]; releaseTimer: ReturnType<typeof setTimeout> | null } | null = null
  /** How long a recover waits for the Terminal Server's PTY list before releasing anyway. */
  static readonly CREATE_HOLD_LIST_TIMEOUT_MS = 5_000
  /**
   * BUG-231 / T0951: a renderer launch hold (`holdInputForLaunch`) ends with the launch command,
   * else — the renderer never sends it (reload, a failure between create and the write) — after
   * this long, or once the held input grows past `LAUNCH_INPUT_HOLD_MAX_BYTES`: then the input is
   * written as it is (never dropped). The renderer's own path is create → build the command (an
   * IPC, up to a 5 s version check) → 500 ms, so 15 s leaves room.
   */
  static readonly LAUNCH_INPUT_HOLD_TIMEOUT_MS = 15_000
  static readonly LAUNCH_INPUT_HOLD_MAX_BYTES = 64 * 1024

  constructor(deps: PtyManagerDeps) {
    this.deps = deps
    this.watchdog = { ...defaultServerWatchdogDeps, ...deps.serverWatchdog }
    this.fdGuard = deps.fdGuard ?? { platform: process.platform, fileExists: (p) => fs.existsSync(p) }
  }

  /**
   * `process.env` minus the keys the host asked to drop (T0390). BUG-239 / T0995: both hosts drop the inherited
   * Claude session identity (Electron `isClaudeSessionIdentityEnvKey`, headless `isHeadlessScrubbedEnvKey`);
   * the dropped names of that list are logged when they change (names and count, never a value).
   */
  private inheritedEnv(): NodeJS.ProcessEnv {
    const drop = this.deps.dropInheritedEnv
    if (!drop) return process.env
    const env: NodeJS.ProcessEnv = {}
    const droppedIdentity: string[] = []
    for (const [key, value] of Object.entries(process.env)) {
      if (!drop(key)) env[key] = value
      else if (isClaudeSessionIdentityEnvKey(key)) droppedIdentity.push(key)
    }
    const line = claudeSessionEnvDropLine('PTY env', droppedIdentity)
    const signature = line ?? ''
    if (signature !== this.loggedIdentityDrop) {
      this.loggedIdentityDrop = signature
      if (line) logger.log(line)
    }
    return env
  }

  /** BUG-239 / T0995: the last `[pty-env]` line logged by `inheritedEnv` ('' = none). */
  private loggedIdentityDrop = ''

  /**
   * T0140: `BAT_HELPER_DIR` env entry, omitted when the host has no helper dir.
   * T0481: plus `BAT_USER_DATA` (the helpers' data dir) under the same condition, so headless
   * — no `helperDir`; its helper paths come from `helperEnv` — is unchanged.
   */
  private localHelperEnv(): { BAT_HELPER_DIR?: string; BAT_USER_DATA?: string } {
    if (!this.deps.helperDir) return {}
    return {
      BAT_HELPER_DIR: this.deps.helperDir,
      ...(this.deps.dataDir ? { BAT_USER_DATA: this.deps.dataDir } : {}),
    }
  }

  /** T0433: `deps.helperEnv` for a PTY about to be spawned; a throwing host yields none. */
  private helperEnvFor(id: string, customEnv: Record<string, string>, helperRole?: 'restricted'): Record<string, string> {
    if (!this.deps.helperEnv) return {}
    try {
      // BUG-245 / T1007: the third argument only for a restricted Worker (other PTYs: the call is unchanged)
      return helperRole === 'restricted' ? this.deps.helperEnv(id, customEnv, { restricted: true }) : this.deps.helperEnv(id, customEnv)
    } catch (e) {
      logger.warn(`[PtyManager] helperEnv failed id=${id}:`, e)
      return {}
    }
  }

  /** BUG-102 (T0398): UTF-8 locale entries, spread after `customEnv`. */
  private localeEnv(customEnv: Record<string, string>): Record<string, string> {
    return resolvePtyLocaleEnv({ platform: process.platform, inheritedEnv: this.inheritedEnv(), customEnv })
  }

  /**
   * T0525 (BUG-131): the env of PTY `id` — one builder for the first `pty:create` (all three
   * spawn paths), `restart` and the Terminal Server recovery rebuild, so none of them drops part
   * of it again. Helper values (`localHelperEnv`, `helperEnv` — `BAT_REMOTE_*`, the PTY's
   * capability) are read at call time, never copied from the previous process.
   * `noFlicker: false` = the child_process fallback, which has never set CLAUDE_CODE_NO_FLICKER.
   */
  private buildPtyEnv(
    id: string,
    spec: PtyEnvSpec,
    helperEnv: Record<string, string>,
    { noFlicker = true }: { noFlicker?: boolean } = {},
  ): Record<string, string> {
    const { customEnv, workspaceId, agentPreset } = spec
    const env: Record<string, string> = {
      ...this.inheritedEnv() as Record<string, string>,
      // PLAN-071 P2 / T0988 (H-5): an agy tab on Windows writes OSC 7501 only with this (ConPTY drops the
      // probe's answer); before customEnv so the user's own value wins
      ...agyOscEnv(agentPreset, this.deps.hostPlatform ?? process.platform),
      ...customEnv,  // Merge custom environment variables
      // UTF-8 encoding (BUG-102 / T0398: per-platform locale; customEnv LANG / LC_* win)
      ...this.localeEnv(customEnv),
      PYTHONIOENCODING: 'utf-8',
      PYTHONUTF8: '1',
      // Terminal capabilities - let apps know we are a real PTY
      TERM: 'xterm-256color',
      COLORTERM: 'truecolor',
      TERM_PROGRAM: 'better-agent-terminal',
      TERM_PROGRAM_VERSION: '1.0',
      // BAT session identification (for Control Tower auto-session detection)
      BAT_SESSION: '1',
      // BUG-059: prevent embedded claude self-rename + global npm install which orphans app.asar.unpacked binary
      DISABLE_AUTOUPDATER: '1',
      // T0372: embedded claude-cli preset only (DISABLE_UPDATES=1)
      ...claudeCliUpdateGuardEnv(agentPreset),
      // T0133: Each PTY knows its own terminal ID (for Worker→Tower auto-notify)
      BAT_TERMINAL_ID: id,
      // T0176: Each PTY knows its own workspace ID (for Worker cwd routing)
      BAT_WORKSPACE_ID: workspaceId ?? '',
      // T0140: Absolute path to helper scripts (bat-terminal.mjs, bat-notify.mjs).
      // Dev: <project-root>/scripts, packaged: <install-root>/resources/scripts.
      // T0481: + BAT_USER_DATA, overriding the one the Terminal Server inherited (stale once
      // a long-lived server outlives a userData move).
      ...this.localHelperEnv(),
      // Force color output
      FORCE_COLOR: '3',
      // Suppress ED2-induced viewport flicker in Claude Code streaming
      // (xterm.js issue #5801: ED2 inside DEC 2026 sync blocks resets viewportY)
      ...(noFlicker ? { CLAUDE_CODE_NO_FLICKER: '1' } : {}),
      // Ensure not detected as CI environment
      CI: '',
      // T0129 / T0433: RemoteServer connection info so PTY children (the helpers) can connect back
      // via WebSocket — the host's helper env with the PTY's own capability (T0575: Electron too,
      // no longer the server token), last so nothing overrides it
      ...helperEnv,
    }
    // T0575 (T0574 gap 4): no inherited BAT_REMOTE_*. A BAT started inside another BAT's tab
    // would hand the outer session's credentials on when its own RemoteServer is not listening.
    // The host's helper env and an explicit customEnv value are kept.
    for (const key of ['BAT_REMOTE_PORT', 'BAT_REMOTE_TOKEN']) {
      if (!(key in helperEnv) && !(key in customEnv)) delete env[key]
    }
    // BUG-245 / T1007: a restricted Worker reports to no Tower — not even one inherited from the env BAT started with
    if (spec.helperRole === 'restricted') delete env.BAT_TOWER_TERMINAL_ID
    return env
  }

  /** Inject Terminal Server IPC reference; enables proxy mode for all future PTY operations. */
  setServerProcess(server: ChildProcess): void {
    this.serverProcess = server
    const generation = this.serverGeneration
    const onMessage = (msg: ServerResponse) => this.handleServerMessage(msg, generation)
    // T0112: Fast-path death detection via IPC exit event
    const onExit = () => {
      // T0704: the exit of a server a recovery replaced (it ends that server itself)
      if (generation !== this.serverGeneration) return
      if (this.isShuttingDown) {
        // T0150 (BUG-035): intentional shutdown, skip re-fork
        logger.log('[PtyManager] Terminal Server IPC exit during shutdown — skip re-fork')
        return
      }
      if (!this.isRecovering) {
        logger.log('[PtyManager] Terminal Server IPC process exited — triggering recovery')
        this.handleServerDeath('ipc-exit')
      }
    }
    server.on('message', onMessage)
    server.once('exit', onExit)
    this.serverListeners = { server, onMessage, onExit }
    this.startHeartbeat()
    logger.log('[PtyManager] Terminal Server connected via IPC — proxy mode active')
  }

  /** True when the fork IPC channel to the Terminal Server is still open. */
  isIpcConnected(): boolean {
    return this.serverProcess !== null && this.serverProcess.connected
  }

  /**
   * Connect to an already-running Terminal Server via TCP (T0108 reconnect path).
   * T0857 (PLAN-065 W1): the connection starts with `server:hello` + the server's token
   * (`token`, from bat-pty-server.token; null = none, e.g. a server before v1). A server before v1
   * answers only the ping → protocol 0, used as before. The result says why it failed:
   * `unauthenticated` / `incompatible` (main.ts takes the Recovery fresh-start path),
   * `timeout` (no answer within HELLO_TIMEOUT_MS = 3 s, the connect timeout before T0857),
   * `closed` (gone / refused). On success the heartbeat runs on the TCP channel too.
   */
  public async connectToServer(port: number, token: string | null = null): Promise<ServerConnectResult> {
    // T0111: Close existing TCP socket before opening a new one to avoid
    // duplicate message delivery (Terminal Server broadcasts to ALL clients).
    if (this.tcpSocket && !this.tcpSocket.destroyed) {
      this.tcpSocket.destroy()
      this.tcpSocket = null
    }

    const conn = await openHelloConnection(port, token, { keepOpen: true })
    if (!conn.result.ok || !conn.socket) {
      const reason = conn.result.ok ? 'closed' : conn.result.reason
      logger.warn(`[PtyManager] Terminal Server on port ${port}: hello failed (${reason})`)
      return { ok: false, reason }
    }
    const { protocol, hello } = conn.result
    const socket = conn.socket
    this.tcpSocket = socket
    this.tcpServerPid = hello && isValidPid(hello.pid) ? hello.pid : null

    socket.on('error', () => {
      socket.destroy()
    })

    socket.on('close', () => {
      if (this.tcpSocket === socket) {
        this.tcpSocket = null
        this.tcpServerPid = null
        logger.log('[PtyManager] TCP connection to Terminal Server closed')
        if (this.isShuttingDown) {
          // T0150 (BUG-035): intentional shutdown via sendShutdownToServer,
          // do not mistake for a crash and re-fork an orphan server.
          logger.log('[PtyManager] TCP close during shutdown — skip re-fork')
          return
        }
        // T0112: Fast-path death detection via TCP close (more immediate than heartbeat)
        if (!this.isRecovering) {
          this.handleServerDeath('tcp-close')
        }
      }
    })

    this.setupTcpListener(conn.held, conn.tail)
    // 🔴 the log carries the protocol and what the server said about itself, never the token
    // T0859: a server started from a PTY holder also names its holder (the key = the directory name, no path)
    const about = hello
      ? `protocol ${protocol}, BAT ${hello.batVersion || 'unknown'}, runtime ${hello.runtime?.name ?? 'unknown'} ${hello.runtime?.version ?? ''}`.trimEnd() +
        (hello.holderDir ? `, holder ${holderKeyOfDir(hello.holderDir)}` : '') + `, pid ${hello.pid}`
      : `protocol ${protocol} (no hello: a server before T0857)`
    logger.log(`[PtyManager] TCP connected to Terminal Server on port ${port} (${about})`)
    // T0857: TCP mode has its own liveness check (serverLiveness), so it gets the heartbeat as well
    this.startHeartbeat()
    return { ok: true, protocol, hello }
  }

  /**
   * Set up JSON-line framing on the TCP socket and route messages through handleServerMessage.
   * T0857: first the messages that came during the hello (in order), then the rest of the stream.
   */
  private setupTcpListener(held: ServerResponse[] = [], tail = ''): void {
    if (!this.tcpSocket) return
    const generation = this.serverGeneration
    for (const msg of held) this.handleServerMessage(msg, generation)
    let lineBuffer = tail
    this.tcpSocket.on('data', (chunk: Buffer) => {
      lineBuffer += chunk.toString()
      const lines = lineBuffer.split('\n')
      lineBuffer = lines.pop()!
      for (const line of lines) {
        if (line.trim()) {
          try {
            this.handleServerMessage(JSON.parse(line) as ServerResponse, generation)
          } catch {
            logger.error('[PtyManager] TCP: failed to parse server message')
          }
        }
      }
    })
  }

  /** True when there is an active connection to the Terminal Server (IPC or TCP). */
  private get useServer(): boolean {
    return (this.serverProcess !== null && this.serverProcess.connected) ||
           (this.tcpSocket !== null && !this.tcpSocket.destroyed)
  }

  /**
   * Send a request to the Terminal Server via whichever channel is available.
   * Prefers IPC (fork) over TCP when both are connected.
   */
  public sendToServer(msg: ServerRequest): void {
    if (this.serverProcess?.connected) {
      this.serverProcess.send(msg)
    } else if (this.tcpSocket && !this.tcpSocket.destroyed) {
      this.tcpSocket.write(JSON.stringify(msg) + '\n')
    } else {
      logger.warn('[PtyManager] sendToServer: no active server connection')
    }
  }

  /**
   * Route responses from the Terminal Server into the broadcast pipeline.
   * T0704 (BUG-171): `generation` = `serverGeneration` when the listener was attached. A message
   * from a server a recovery replaced is dropped: its `pty:exit` (the old PTY it was told to end)
   * would otherwise end the rebuilt PTY with the same id, and its `pty:data` reach that tab.
   */
  private handleServerMessage(msg: ServerResponse, generation: number): void {
    if (generation !== this.serverGeneration) {
      this.droppedStaleMessages++
      const n = this.droppedStaleMessages
      // every one of the first 10, then every 100th (a listener that survived the detach would be noisy)
      if (n <= 10 || n % 100 === 0) {
        const id = 'id' in msg ? ` id=${msg.id}` : ''
        logger.warn(`[PtyManager] dropped message from a replaced Terminal Server: type=${msg.type}${id} generation=${generation} current=${this.serverGeneration} (dropped so far: ${n})`)
      }
      return
    }
    switch (msg.type) {
      case 'pty:data':
        this.handlePtyData(msg.id, msg.data); break
      case 'pty:exit':
        this.handlePtyExit(msg.id, msg.exitCode); break
      case 'pty:created':
        this.handlePtyCreated(msg.id, msg.pid, msg.fdGuard); break
      case 'pty:list':
        this.handleReplayList(msg.ptys); break
      case 'pty:buffer':
        this.handleReplayBuffer(msg.id, msg.lines); break
      case 'server:pong':
        this.handlePong(); break  // T0112: heartbeat ACK
      case 'error':
        logger.error('[PtyManager] server error:', msg); break
    }
  }

  /**
   * Called when a pty:list response arrives during buffer replay (T0108).
   * Registers active PTY instances and requests their ring buffers.
   */
  private handleReplayList(ptys: Array<{ id: string; pid: number; cwd: string }>): void {
    logger.log(`[PtyManager] replay: ${ptys.length} active PTY(s) found on reconnect`)
    for (const { id, pid, cwd } of ptys) {
      // Register the instance so write/resize/kill work after reconnect
      // T0949: + its pid (a Tower's saved declaration goes back only onto the process that made it)
      if (!this.instances.has(id)) {
        // BUG-259 / T1067: + `reattached` (its launch fields come from the saved tab at query time)
        this.instances.set(id, { process: null, type: 'terminal', cwd, usePty: true, reattached: true, ...(isValidPid(pid) ? { pid } : {}) })
      }
      // Request the ring buffer for this PTY
      this.sendToServer({ type: 'pty:getBuffer', id })
    }
    this.notifySurvivingPtys(ptys.map(p => p.id))
    // BUG-146: the surviving ids are registered — a held create of one of them is now idempotent
    this.releaseCreates('Terminal Server PTY list')
  }

  /** T0576: `deps.onSurvivingPtys`; a throwing listener must not break the replay / recovery. */
  private notifySurvivingPtys(ids: string[]): void {
    if (!this.deps.onSurvivingPtys) return
    try {
      this.deps.onSurvivingPtys(ids)
    } catch (e) {
      logger.warn('[PtyManager] onSurvivingPtys listener failed:', e)
    }
  }

  /**
   * Called when a pty:buffer response arrives during buffer replay (T0108).
   * Broadcasts the buffered output to the renderer so xterm.js renders it.
   */
  private handleReplayBuffer(id: string, lines: string[]): void {
    if (lines.length > 0) {
      // Re-join lines with \n to reconstruct the original output stream
      const data = lines.join('\n')
      // T0403: a fresh main process (BAT reopened) has seen none of this PTY's output yet;
      // seed its replay buffer so a later pty:get-buffer (e.g. View→Reload) still has it.
      // A buffer that already holds output is left alone — it would duplicate the history.
      if (!this.replayBuffers.get(id)?.total) this.appendToReplayBuffer(id, data)
      this.broadcast('pty:output', id, data)
      logger.log(`[PtyManager] replayed buffer for PTY ${id}: ${lines.length} lines`)
      // T0621 (C-7): the replay skips `enqueuePtyOutput` — restore a codex tab from its last
      // OSC 7501 (`agentStarted` = now; nothing found = as before)
      // T0988: + agy's `blocked` reason (`lastProgramStatus`)
      const codexState = this.instances.has(id) ? lastProgramStatus(data) : null
      if (codexState) {
        logger.log(`[PtyManager] replay: PTY ${id} last codex state=${codexState.state}${codexState.blockedReason && codexState.blockedReason !== 'input' ? ` reason=${codexState.blockedReason}` : ''}`)
        this.blockedTracker.observeCodexState(id, codexState.state, codexState.blockedReason)
      }
      // T0993 (H-4 (e)): an agy tab's records before BAT reopened count for `agent-menu` (no turn card)
      if (this.instances.has(id) && this.isAgyTerminal(id) && hasAgyProgramStatus(data)) this.blockedTracker.noteAgyOsc(id)
    }
  }

  private handlePtyData(id: string, data: string): void {
    // Reuse the same output batching + ring buffer path as direct PTY mode
    this.enqueuePtyOutput(id, data)
  }

  private handlePtyCreated(id: string, pid: number, fdGuard?: PtyFdGuardOutcome): void {
    const instance = this.instances.get(id)
    if (instance) instance.awaitingCreated = false
    // T0949: the pid a Tower declaration is tied to (a rebuilt / restarted Tower's changes here)
    if (instance && isValidPid(pid) && instance.pid !== pid) {
      instance.pid = pid
      if (instance.role) this.notifyTowerRoleChange(id)
      if (instance.dispatchedWorker) this.notifyWorkerLaunchChange(id) // BUG-263 / T1068
    }
    // T0806 / BUG-205: only a Linux server reports `fdGuard`; other platforms log what they logged before
    logger.log(`[PtyManager] server spawned PTY ${id} (pid ${pid})${fdGuard ? ` fd-guard=${fdGuard}` : ''}`)
    if (fdGuard === 'no-bash') logger.log(describePtyFdGuardSkip('the shell', `Terminal Server PTY ${id}`))
  }

  /**
   * Exit reported by the Terminal Server. BUG-101 (T0394): the server already drops the late
   * exit of a restarted PTY; this covers the window where the old PTY exits between the server
   * handling pty:kill and pty:create — that exit then arrives here after restart() registered
   * the new instance, and must neither delete it nor reach the renderer.
   */
  private handlePtyExit(id: string, exitCode: number): void {
    if (this.instances.get(id)?.awaitingCreated) {
      logger.log(`[PtyManager] stale exit ignored id=${id} (server has not confirmed the new PTY yet)`)
      return
    }
    // T0983: exited while still ours (not after a kill) → the server keeps its conhost until the tab closes
    if (this.instances.has(id) && this.isWindowsPtyHost()) this.serverExitedIds.add(id)
    this.recordExit(id, exitCode)
    this.instances.delete(id)
    this.replayBuffers.delete(id)
    this.clearActivity(id)
    this.notifyPtyExit(id)
    this.broadcast('pty:exit', id, exitCode)
  }

  /**
   * T0390: exit of a directly spawned process. When the id already belongs to a newer
   * process (restart = kill + create with the same id), the late exit of the old one must
   * neither delete the new entry nor tell the renderer that the new terminal exited.
   */
  private handleDirectExit(id: string, proc: unknown, exitCode: number): void {
    const current = this.instances.get(id)
    if (current && current.process !== proc) {
      logger.log(`[PtyManager] stale exit ignored id=${id} (replaced by a newer process)`)
      return
    }
    // T0983 (F4 option D): a node-pty shell that exited by itself keeps its pseudo console until the tab closes
    if (current && current.process === proc && current.usePty && this.isWindowsPtyHost()) this.exitedDirectPtys.set(id, proc)
    this.recordExit(id, exitCode)
    this.instances.delete(id)
    this.replayBuffers.delete(id)
    this.clearActivity(id)
    this.notifyPtyExit(id)
    this.broadcast('pty:exit', id, exitCode)
  }

  /**
   * T0582: remember PTY `id` as ended — call before its instance / replay buffer / activity go.
   * No instance (the process's own exit after a kill): only fills in the exit code.
   */
  private recordExit(id: string, exitCode?: number): void {
    this.dispatchInputHolds.delete(id) // T0598: nothing left to write after
    this.endLaunchHold(id) // T0951: same rule as T0598 — held input of an ended PTY has nowhere to go
    this.launchPromptTurns.delete(id) // T0978: the next process of this id counts again from its own launch command
    const instance = this.instances.get(id)
    const now = Date.now()
    this.pruneExitedPtys(now)
    if (!instance) {
      const record = this.exitedPtys.get(id)
      if (record && record.exitCode === undefined && exitCode !== undefined) record.exitCode = exitCode
      return
    }
    const buf = this.replayBuffers.get(id)
    const data = buf ? buf.data.slice(-EXITED_PTY_TAIL_MAX_CHARS) : ''
    const startedAt = this.blockedTracker.getStartedAt(id) // T0600
    const claudeSessionId = this.blockedTracker.getSessionId(id) // T0642
    const agySessionId = this.blockedTracker.getAgySessionId(id) // T0988
    const record: ExitedPtyRecord = {
      id,
      cwd: instance.cwd,
      ...(instance.workspaceId ? { workspaceId: instance.workspaceId } : {}),
      ...(instance.customEnv?.BAT_TOWER_TERMINAL_ID ? { towerTerminalId: instance.customEnv.BAT_TOWER_TERMINAL_ID } : {}),
      ...(instance.workorder ? { workorder: instance.workorder } : {}),
      ...(instance.agentPreset ? { agentPreset: instance.agentPreset } : {}),
      exitedAt: now,
      ...(exitCode !== undefined ? { exitCode } : {}),
      lastOutputAt: this.lastOutputAt.get(id) ?? null,
      tail: { data, total: buf?.total ?? 0 },
      ...(instance.worktree ? { worktree: { ...instance.worktree } } : {}),
      ...(startedAt !== null ? { agentStartedAt: startedAt } : {}),
      ...(claudeSessionId !== null ? { claudeSessionId } : {}),
      ...(agySessionId !== null ? { agySessionId } : {}),
    }
    this.exitedPtys.delete(id)
    this.exitedPtys.set(id, record)
    while (this.exitedPtys.size > EXITED_PTY_RECORD_MAX) {
      const oldest = this.exitedPtys.keys().next().value
      if (oldest === undefined) break
      this.exitedPtys.delete(oldest)
    }
  }

  private pruneExitedPtys(now: number): void {
    for (const [id, record] of this.exitedPtys) {
      if (now - record.exitedAt < EXITED_PTY_RECORD_TTL_MS) break
      this.exitedPtys.delete(id)
    }
  }

  /** T0535: forget a gone PTY's output / input times. */
  private clearActivity(id: string): void {
    this.lastOutputAt.delete(id)
    this.lastUserInputAt.delete(id)
    this.blockedTracker.clear(id, 'the PTY ended') // T0590: exit / kill (restart kills first)
    this.blockedTracker.clearStarted(id) // T0600
    this.launchSuspect.clear(id)
    this.codexStates.clear(id) // T0621
    this.agyTurnMessages.clear(id) // T0993
    // T0910: the hook reports are gone with the process (a ⏻ restart's Tower sends its new status)
    this.wakeHookReportWaiters(id)
    this.refreshHooksStatus(id)
  }

  /** T0432: `deps.onPtyExit`; a throwing listener must not break exit / kill handling. */
  private notifyPtyExit(id: string): void {
    if (!this.deps.onPtyExit) return
    try {
      this.deps.onPtyExit(id)
    } catch (e) {
      logger.warn(`[PtyManager] onPtyExit listener failed id=${id}:`, e)
    }
  }

  private broadcast(channel: string, ...args: unknown[]) {
    this.deps.emit(channel, ...args)
  }

  /** Enqueue PTY output and flush in batched intervals */
  private enqueuePtyOutput(id: string, data: string) {
    this.lastOutputAt.set(id, Date.now())
    this.launchSuspect.output(id, data) // T0600 option B
    // T0621: read only — the data goes to the renderer unchanged. T0811: + claude's, and its probe
    // T0988: + agy's (`app=antigravity`), whose `blocked` carries a reason
    // T0993: an agy tab's records (the `agent-menu` line, the turn card); 🔴 the `done` message is read
    // only for a contract-2 agy Tower tab (`agyTowerTurnCards`), never for any other tab
    const agyTab = this.isAgyTerminal(id)
    const agyRecords: AgyOscRecord[] = []
    const scan = this.codexStates.scan(id, data, agyTab
      ? { onAgy: record => { agyRecords.push(record) }, agyDoneMessages: this.agyTowerTurnCards(id) }
      : undefined)
    let nextAgy = 0
    scan.events.forEach((event, index) => {
      if (this.instances.has(id)) this.blockedTracker.observeCodexState(id, event.state, event.blockedReason)
      for (; nextAgy < agyRecords.length && agyRecords[nextAgy].index === index; nextAgy++) this.handleAgyRecord(id, event.state, agyRecords[nextAgy])
    })
    if (scan.probes > 0) this.replyToProgramStatusProbes(id, scan.probes)
    if (this.deps.onPtyOutput) {
      try {
        this.deps.onPtyOutput(id, data)
      } catch (e) {
        logger.warn(`[PtyManager] onPtyOutput listener failed id=${id}:`, e)
      }
    }
    const prev = this.outputBuffers.get(id) || ''
    this.outputBuffers.set(id, prev + data)
    if (!this.outputFlushTimer) {
      this.outputFlushTimer = setTimeout(() => {
        this.flushPtyOutputs()
      }, PtyManager.BATCH_INTERVAL_MS)
    }
  }

  /**
   * PLAN-061 / T0811 (D229): claude asks `ESC ] 7501 ; ?` once per process and sends its OSC 7501
   * states only when the terminal answers within 2 s and before its DA1 answer (T0789 ①). The
   * answer is written here, as the output arrives — before the renderer's xterm sees the probe
   * (and answers DA1), with no window or client needed — one fixed `PROGRAM_STATUS_PROBE_REPLY`
   * per probe. Not from the replay (`handleReplayBuffer` does not come here), not into a
   * `child_process` fallback, not on a win32 host (system ConPTY drops it). `write` is BAT's own
   * write: not user input (`lastUserInputAt`, ⚠️, `--close-worker`, the usage-limit wait untouched),
   * not held by `holdInputForDispatch`.
   */
  private replyToProgramStatusProbes(id: string, probes: number): void {
    const instance = this.instances.get(id)
    if (!instance?.usePty) return
    if ((this.deps.hostPlatform ?? process.platform) === 'win32') {
      logger.log(`[program-status] terminal=${id} probe seen, no reply (win32 ConPTY drops OSC replies)`)
      return
    }
    this.write(id, PROGRAM_STATUS_PROBE_REPLY.repeat(probes))
    logger.log(`[program-status] terminal=${id} probe → reply${probes > 1 ? ` x${probes}` : ''}`)
  }

  private flushPtyOutputs() {
    this.outputFlushTimer = null
    for (const [id, data] of this.outputBuffers) {
      this.broadcast('pty:output', id, data)
      this.appendToRingBuffer(id, data)
      // T0403: after the broadcast, same tick — pty:get-buffer can never return output that
      // has not been broadcast yet. A late flush for an id that already exited is dropped.
      if (this.instances.has(id)) this.appendToReplayBuffer(id, data)
    }
    this.outputBuffers.clear()
  }

  /** T0403: append raw output to the PTY's replay buffer, trimming past the cap. */
  private appendToReplayBuffer(id: string, data: string) {
    const prev = this.replayBuffers.get(id)
    let buf = (prev?.data ?? '') + data
    if (buf.length > REPLAY_BUFFER_MAX_CHARS + REPLAY_BUFFER_TRIM_SLACK) {
      buf = trimReplayBuffer(buf, REPLAY_BUFFER_MAX_CHARS)
    }
    this.replayBuffers.set(id, { data: buf, total: (prev?.total ?? 0) + data.length })
  }

  /**
   * T0403: `pty:get-buffer` — the PTY's recent raw output for replay into a terminal view
   * that missed it (renderer reload, BAT reopened). Null when the id has no running PTY.
   * Returned to the caller only; never broadcast.
   */
  getReplayBuffer(id: string): PtyReplayBuffer | null {
    if (!this.instances.has(id)) return null
    const buf = this.replayBuffers.get(id)
    return buf ? { data: buf.data, total: buf.total } : { data: '', total: 0 }
  }

  /** Append raw data to the ring buffer (last N lines) for supervisor queries */
  private appendToRingBuffer(id: string, data: string) {
    let lines = this.outputRingBuffers.get(id) || []
    const newLines = data.split('\n')
    // Merge last existing line with first new chunk (they may be partial)
    if (lines.length > 0 && newLines.length > 0) {
      lines[lines.length - 1] += newLines.shift()!
    }
    lines = lines.concat(newLines)
    // Keep only last N lines
    if (lines.length > PtyManager.RING_BUFFER_LINES) {
      lines = lines.slice(-PtyManager.RING_BUFFER_LINES)
    }
    this.outputRingBuffers.set(id, lines)
  }

  /** Get last N lines of output for a terminal (supervisor query) */
  getLastOutput(id: string, lineCount: number = 30): string[] {
    const lines = this.outputRingBuffers.get(id) || []
    return lines.slice(-lineCount)
  }

  /** Write data to a specific terminal's PTY (cross-terminal send) */
  writeToTerminal(id: string, data: string): boolean {
    const instance = this.instances.get(id)
    if (!instance) return false
    if (this.useServer) {
      this.sendToServer({ type: 'pty:write', id, data })
      return true
    }
    if (instance.usePty) {
      instance.process.write(data)
    } else {
      instance.process.stdin?.write(data)
    }
    return true
  }

  /** Check if a PTY instance is alive */
  isAlive(id: string): boolean {
    return this.instances.has(id)
  }

  /**
   * T0535 (PLAN-041): running Worker PTYs recorded with `workorder` (normalized), dispatched by
   * `towerId` (`customEnv.BAT_TOWER_TERMINAL_ID`); `towerId` null = whoever dispatched them.
   */
  findWorkerTerminals(towerId: string | null, workorder: string): string[] {
    const wanted = normalizeWorkorderId(workorder)
    if (!wanted) return []
    const ids: string[] = []
    for (const [id, inst] of this.instances) {
      if (inst.workorder !== wanted) continue
      if (towerId !== null && inst.customEnv?.BAT_TOWER_TERMINAL_ID !== towerId) continue
      ids.push(id)
    }
    return ids
  }

  /** T0537: the work order recorded on PTY `id` by this process (undefined = none recorded). */
  getWorkorder(id: string): string | undefined {
    return this.instances.get(id)?.workorder
  }

  /** T0583: the worktree recorded on PTY `id` by this process (undefined = not an isolated Worker). */
  getWorktree(id: string): CtWorktreeRecord | undefined {
    return this.instances.get(id)?.worktree
  }

  /** T0562: the `agentPreset` PTY `id` was created with (undefined = none recorded). */
  getAgentPreset(id: string): string | undefined {
    return this.instances.get(id)?.agentPreset
  }

  /**
   * BUG-259 / T1067: running PTY `id` was registered from the Terminal Server's list (T0108: BAT reopened,
   * the PTY kept running) and has not been ⏻ restarted or rebuilt since. Read-only.
   */
  isReattached(id: string): boolean {
    return this.instances.get(id)?.reattached === true
  }

  /**
   * BUG-263 / T1068: PTY `id` was just created by `createWithCommand` for a helper or panel dispatch (main
   * calls it; no request can). Its launch is then persisted (`onWorkerLaunchChange`). false = no such PTY.
   */
  markDispatchedWorker(id: string): boolean {
    const instance = this.instances.get(id)
    if (!instance) return false
    instance.dispatchedWorker = true
    this.notifyWorkerLaunchChange(id)
    return true
  }

  /**
   * BUG-263 / T1068: what running dispatched Worker PTY `id` was launched with — its preset and CT dispatch
   * flags (the restored ones first, else its `customEnv`'s) — with its pid; null when it is not a dispatched
   * Worker, its pid is not known yet, or there is nothing to keep.
   */
  getWorkerLaunch(id: string): WorkerLaunch | null {
    const instance = this.instances.get(id)
    if (!instance?.dispatchedWorker || instance.pid === undefined) return null
    const agentPreset = workerLaunchPreset(instance.agentPreset)
    const ct = instance.launchCtEnv ?? workerLaunchCtEnv(instance.customEnv)
    if (!agentPreset && !ct) return null
    return {
      pid: instance.pid,
      ...(agentPreset ? { agentPreset } : {}),
      ...(ct ? { ctMode: ct.CT_MODE } : {}),
      ...(ct?.CT_INTERACTIVE ? { ctInteractive: ct.CT_INTERACTIVE } : {}),
    }
  }

  /**
   * BUG-263 / T1068: puts BAT's own record of a dispatched Worker back onto reattached PTY `id`
   * (electron/worker-launch-persistence.ts decided it is the same process). Only empty fields are filled:
   * the preset when the PTY recorded none, the CT dispatch flags when neither a restored set nor its
   * `customEnv` has `CT_MODE`. false = no such PTY, or not one registered from the Terminal Server's list.
   */
  restoreWorkerLaunch(id: string, launch: Omit<WorkerLaunch, 'pid'>): WorkerLaunchRestoreResult {
    const instance = this.instances.get(id)
    if (!instance?.reattached) return false
    const preset = workerLaunchPreset(launch.agentPreset)
    const restoredPreset = !!preset && !instance.agentPreset
    if (restoredPreset) instance.agentPreset = preset
    const ct = launch.ctMode
      ? workerLaunchCtEnv({ CT_MODE: launch.ctMode, ...(launch.ctInteractive ? { CT_INTERACTIVE: launch.ctInteractive } : {}) })
      : null
    const restoredMode = !!ct && !instance.launchCtEnv && instance.customEnv?.CT_MODE === undefined
    if (restoredMode) instance.launchCtEnv = ct!
    instance.dispatchedWorker = true
    return { agentPreset: restoredPreset, ctMode: restoredMode }
  }

  /** BUG-263 / T1068: `deps.onWorkerLaunchChange`; a throwing listener must not break the caller. */
  private notifyWorkerLaunchChange(id: string): void {
    if (!this.deps.onWorkerLaunchChange) return
    try {
      this.deps.onWorkerLaunchChange(id)
    } catch (e) {
      logger.warn('[PtyManager] onWorkerLaunchChange listener failed:', e)
    }
  }

  /**
   * BUG-263 / T1068: the env a new shell of PTY `instance` is spawned with (⏻ restart, recovery rebuild) — its
   * `customEnv` with the CT dispatch flags restored onto it (`launchCtEnv`), as before BAT reopened. No restored
   * flags → `customEnv` as is (the same object; undefined stays undefined).
   */
  private respawnCustomEnv(instance: PtyInstance): Record<string, string> | undefined {
    if (!instance.launchCtEnv) return instance.customEnv
    const env: Record<string, string> = { ...(instance.customEnv ?? {}) }
    delete env.CT_MODE
    delete env.CT_INTERACTIVE
    return { ...env, ...instance.launchCtEnv }
  }

  /**
   * T0565 / D148: record the role PTY `id` declared (`terminal:set-role`). `mode` undefined keeps
   * the recorded mode (CT passes it every time, so there is no "clear"). false = no such PTY.
   * PLAN-068 W0 / T0903: `towerContract` is the `--bat-contract` of this call — unlike `mode` it is
   * always overwritten: undefined clears it (a `--set-role` without `--bat-contract` = not declared).
   */
  setTerminalRole(id: string, role: 'tower', mode?: CtMode, towerContract?: number): boolean {
    const instance = this.instances.get(id)
    if (!instance) return false
    instance.role = role
    if (mode) instance.towerMode = mode
    if (towerContract !== undefined) instance.towerContract = towerContract
    else delete instance.towerContract
    this.refreshHooksStatus(id) // T0910
    this.notifyTowerRoleChange(id) // T0949
    return true
  }

  /**
   * T0949 / BUG-230: the `--set-role` just recorded was made by the process now running in PTY `id`
   * (its pid ties the declaration to it) with this `--agent` hint (undefined = none; every call
   * overwrites). Called by `terminal:set-role` only — a ⏻ restart re-applies the role without it.
   */
  noteTowerDeclaration(id: string, agent?: string): void {
    const instance = this.instances.get(id)
    if (!instance || instance.role !== 'tower') return
    if (instance.pid !== undefined) instance.towerDeclaredPid = instance.pid
    else delete instance.towerDeclaredPid
    if (agent) instance.towerAgent = agent
    else delete instance.towerAgent
    instance.towerDeclarations = (instance.towerDeclarations ?? 0) + 1 // T1053
    this.notifyTowerRoleChange(id)
  }

  /**
   * T1053: how many `--set-role tower` PTY `id` received (0 = none / no such PTY). Only `terminal:set-role`
   * counts (`noteTowerDeclaration`) — not a restore, a ⏻ restart's re-applied role or a new pid.
   */
  getTowerDeclarationCount(id: string): number {
    return this.instances.get(id)?.towerDeclarations ?? 0
  }

  /** T1053: when PTY `id` was registered in this process (ms epoch), or null. */
  getCreatedAt(id: string): number | null {
    return this.instances.get(id)?.createdAt ?? null
  }

  /**
   * T0949: the declaration of Tower PTY `id` while the process that made it still runs there (its
   * pid = the PTY's now); null otherwise (not a Tower, pid unknown, ⏻ restarted, rebuilt).
   */
  getTowerDeclaration(id: string): TowerDeclaration | null {
    const instance = this.instances.get(id)
    if (!instance || instance.role !== 'tower') return null
    if (instance.towerDeclaredPid === undefined || instance.pid !== instance.towerDeclaredPid) return null
    return {
      pid: instance.towerDeclaredPid,
      role: instance.role,
      ...(instance.towerMode ? { mode: instance.towerMode } : {}),
      ...(instance.towerContract !== undefined ? { towerContract: instance.towerContract } : {}),
      ...(instance.agentPreset ? { ptyAgent: instance.agentPreset } : {}),
      ...(instance.towerAgent ? { agent: instance.towerAgent } : {}),
    }
  }

  /**
   * T0949: puts a saved declaration back onto running PTY `id` (electron/terminal-role.ts
   * `TowerRolePersistence.settle` decides, `decideTowerRoleRestore`). The same recorder as a
   * `--set-role` (`setTerminalRole`), so `isYoloTerminal` and the hooks status follow. false = no PTY.
   */
  restoreTowerDeclaration(id: string, declaration: TowerDeclaration): boolean {
    const instance = this.instances.get(id)
    if (!instance) return false
    this.setTerminalRole(id, declaration.role, declaration.mode, declaration.towerContract)
    instance.towerDeclaredPid = declaration.pid
    if (declaration.agent) instance.towerAgent = declaration.agent
    else delete instance.towerAgent
    this.notifyTowerRoleChange(id)
    return true
  }

  /** T0949: the pid of running PTY `id` (undefined = not known). */
  getPid(id: string): number | undefined {
    return this.instances.get(id)?.pid
  }

  /** T0949: the `--agent` hint of Tower PTY `id`'s declaration (undefined = none). */
  getTowerAgent(id: string): string | undefined {
    const instance = this.instances.get(id)
    return instance?.role === 'tower' ? instance.towerAgent : undefined
  }

  /** T0949: `deps.onTowerRoleChange`; a throwing listener must not break the caller. */
  private notifyTowerRoleChange(id: string): void {
    if (!this.deps.onTowerRoleChange) return
    try {
      this.deps.onTowerRoleChange(id)
    } catch (e) {
      logger.warn('[PtyManager] onTowerRoleChange listener failed:', e)
    }
  }

  /** T0565: the role PTY `id` declared (undefined = none). */
  getTerminalRole(id: string): 'tower' | undefined {
    return this.instances.get(id)?.role
  }

  /** T0565: the CT mode a Tower PTY declared (undefined = not a Tower, or no `--mode` given). */
  getTowerMode(id: string): CtMode | undefined {
    const instance = this.instances.get(id)
    return instance?.role === 'tower' ? instance.towerMode : undefined
  }

  /**
   * PLAN-068 W0 / T0903: the BAT ↔ CT contract a Tower PTY declared (`--set-role --bat-contract`);
   * undefined = not a Tower, or it declared none. The one getter W1 / W2 / W3 ask
   * (`towerContractStatus`, src/lib/tower-contract.ts, decides what the value means).
   */
  getTowerContract(id: string): number | undefined {
    const instance = this.instances.get(id)
    return instance?.role === 'tower' ? instance.towerContract : undefined
  }

  /**
   * T0565 / D148: whether PTY `id` runs Control Tower in yolo mode. The one place PLAN-044
   * (T0566) asks; Electron and headless alike. T0566 (Tower ruling on T0565): a Tower's declared
   * mode wins — a Tower that declared `--mode` is yolo only when it declared `yolo`, whatever
   * `CT_MODE` its env carries; otherwise a Worker dispatched with `--mode yolo`
   * (`customEnv.CT_MODE`). BUG-263 / T1068: a reattached Worker's mode restored from BAT's own record
   * (`launchCtEnv`) comes first — that is the env its process runs with.
   */
  isYoloTerminal(id: string): boolean {
    const instance = this.instances.get(id)
    if (!instance) return false
    if (instance.role === 'tower' && instance.towerMode) return instance.towerMode === 'yolo'
    if (instance.launchCtEnv) return instance.launchCtEnv.CT_MODE === 'yolo'
    return instance.customEnv?.CT_MODE === 'yolo'
  }

  /** T0535: the Tower terminal that dispatched PTY `id` (`customEnv.BAT_TOWER_TERMINAL_ID`). */
  getTowerTerminalId(id: string): string | undefined {
    return this.instances.get(id)?.customEnv?.BAT_TOWER_TERMINAL_ID || undefined
  }

  /** T0582: running PTY ids. */
  listTerminalIds(): string[] {
    return [...this.instances.keys()]
  }

  /**
   * BUG-245 / T1007: the running PTYs of workspace `workspaceId` that declared `--set-role tower`
   * (`terminal:panel-dispatch` binds its Worker to the only one).
   */
  listDeclaredTowers(workspaceId: string): string[] {
    if (!workspaceId) return []
    const ids: string[] = []
    for (const [id, instance] of this.instances) {
      if (instance.role === 'tower' && instance.workspaceId === workspaceId) ids.push(id)
    }
    return ids
  }

  /**
   * BUG-266 / T1078: running PTY `id` declared `--set-role tower` (or had it restored, T0949) but main does not know
   * its workspace — a PTY registered from the Terminal Server's list (T0108) before its tab sent `pty:create` again
   * (T0523). A saved Worker tab's rebuild then compares the workspace BAT saved for the tower's tab.
   */
  isDeclaredTowerWithoutWorkspace(id: string): boolean {
    const instance = this.instances.get(id)
    return !!instance && instance.role === 'tower' && !instance.workspaceId
  }

  /** T0582: what the helper query channels read about running PTY `id` (null = not running). */
  getTerminalInfo(id: string): PtyTerminalInfo | null {
    const instance = this.instances.get(id)
    if (!instance) return null
    const towerTerminalId = instance.customEnv?.BAT_TOWER_TERMINAL_ID || undefined
    return {
      id,
      cwd: instance.cwd,
      ...(instance.workspaceId ? { workspaceId: instance.workspaceId } : {}),
      ...(towerTerminalId ? { towerTerminalId } : {}),
      ...(instance.workorder ? { workorder: instance.workorder } : {}),
      ...(instance.agentPreset ? { agentPreset: instance.agentPreset } : {}),
      ...(instance.helperRole ? { helperRole: instance.helperRole } : {}), // BUG-245 / T1007
      ...(instance.role ? { role: instance.role } : {}),
      ...(instance.role === 'tower' && instance.towerMode ? { towerMode: instance.towerMode } : {}),
      ...(instance.role === 'tower' && instance.towerContract !== undefined ? { towerContract: instance.towerContract } : {}),
      yolo: this.isYoloTerminal(id),
    }
  }

  /**
   * T0582: the record of PTY `id` if it ended within `EXITED_PTY_RECORD_TTL_MS` (and is one of the
   * last `EXITED_PTY_RECORD_MAX`); null when it runs again or is not remembered. A copy.
   */
  getExitedPty(id: string): ExitedPtyRecord | null {
    if (this.instances.has(id)) return null
    this.pruneExitedPtys(Date.now())
    const record = this.exitedPtys.get(id)
    return record ? { ...record, tail: { ...record.tail }, ...(record.worktree ? { worktree: { ...record.worktree } } : {}) } : null
  }

  /** T0582: ids of the remembered exited PTYs that do not run again (oldest first). */
  listExitedPtyIds(): string[] {
    this.pruneExitedPtys(Date.now())
    return [...this.exitedPtys.keys()].filter(id => !this.instances.has(id))
  }

  /** T0535: when PTY `id` last produced output (ms epoch); null = none seen by this process. */
  getLastOutputAt(id: string): number | null {
    return this.lastOutputAt.get(id) ?? null
  }

  /** T0535: when input was last typed into PTY `id` from a local window (`noteUserInput`). */
  getLastUserInputAt(id: string): number | null {
    return this.lastUserInputAt.get(id) ?? null
  }

  /**
   * T0535: the user typed into PTY `id` (`pty:write` from a local window, or a headless client).
   * Helper writes (RemoteServer) and, since T0551, writes made only of the terminal's own
   * replies (`isTerminalAutoReply`, electron/close-worker.ts) are not passed here.
   * T0965 / BUG-236: `data` (the write) lets a lone Esc / a Ctrl+C close the AskUserQuestion menu record.
   */
  noteUserInput(id: string, data?: string): void {
    if (!this.instances.has(id)) return
    this.lastUserInputAt.set(id, Date.now())
    this.blockedTracker.clearForUserInput(id, data) // T0590; T0621: not codex's `input`
  }

  /**
   * T0965 / BUG-236: whether running PTY `id`'s AskUserQuestion menu may still be open (also after the
   * user's input / a mouse press cleared `question`; electron/terminal-blocked-state.ts).
   */
  hasOpenQuestionMenu(id: string): boolean {
    return this.instances.has(id) && this.blockedTracker.hasOpenQuestionMenu(id)
  }

  /** T0968: ms epoch PTY `id`'s AskUserQuestion menu record began (`TerminalBlockedTracker`), or null. */
  getQuestionMenuOpenedAt(id: string): number | null {
    return this.instances.has(id) ? this.blockedTracker.questionMenuOpenedAt(id) : null
  }

  /** T0965 / BUG-236: BAT's own Esc closed PTY `id`'s AskUserQuestion menu (NotifyHoldController). */
  closeQuestionMenu(id: string, cause: string): boolean {
    return this.instances.has(id) && this.blockedTracker.closeQuestionMenu(id, cause)
  }

  /**
   * T0757 / BUG-188 (D209): the user pressed the left mouse button in PTY `id` (a local window's /
   * headless client's `pty:write` made only of terminal auto-replies that holds a press,
   * `hasMouseButtonPress`). Clears a hook `blocked` reason as typing does; it is still not user input
   * (`lastUserInputAt` unchanged: `--close-worker` and the usage-limit wait ignore the mouse, T0551).
   */
  noteMousePress(id: string): void {
    if (!this.instances.has(id)) return
    this.blockedTracker.clearForMousePress(id)
  }

  // ── PLAN-047 M1b-1 / T0590: `blocked` (electron/terminal-blocked-state.ts) ──

  /**
   * A claude hook of running PTY `id` (`terminal:report-hook`); null = not running. T0642: + the
   * session id of a `session-start` (validated by the handler). T0657: + the hook's `agent_id` of a
   * `permission-request` / `post-tool-batch` (validated by the handler). T0790: + `at`, when the
   * hook's process started (validated by the handler; a late clearing report clears nothing).
   */
  reportHookEvent(id: string, event: HookReportEvent, toolName?: string, sessionId?: string, agentId?: string, at?: bigint): { result: HookReportResult; state: BlockedState | null } | null {
    if (!this.instances.has(id)) return null
    const outcome = this.blockedTracker.report(id, event, toolName, sessionId, agentId, at)
    if (event === 'user-prompt-submit') {
      // T0978: the first submit after a launch command with a prompt is that prompt's turn; any later one is not
      if (this.launchPromptTurns.get(id) === 'pending') this.launchPromptTurns.set(id, 'current')
      else this.launchPromptTurns.delete(id)
    }
    if (event === 'user-prompt-submit' && this.deps.onUserPromptSubmit) {
      try {
        this.deps.onUserPromptSubmit(id) // T0964
      } catch (e) {
        logger.warn(`[PtyManager] onUserPromptSubmit listener failed id=${id}:`, e)
      }
    }
    return outcome
  }

  /**
   * T0978 / D516: the latest `user-prompt-submit` of running PTY `id` was its launch-prompt turn — the
   * first one after `writeLaunchCommand` wrote a command ending with the tower tab's prompt
   * (`launchCommandEndsWithPrompt`, `TOWER_LAUNCH_PROMPT`). Read by NotifyHoldController
   * `onPromptSubmitted` while that hook is reported. Not a running PTY, no such launch command (a plain
   * `claude`, a resume, a helper dispatch, a PTY reattached after BAT reopened, a recovery rebuild) or a
   * later submit: false.
   */
  isLaunchPromptTurn(id: string): boolean {
    return this.instances.has(id) && this.launchPromptTurns.get(id) === 'current'
  }

  /**
   * PLAN-068 W3 / T0905 (T0902 §7.4): whether a hook report of running PTY `id` from `origin` is applied
   * (false = a `plugin` report after an `injected` one; `TerminalBlockedTracker.acceptHookOrigin`).
   * A PTY that does not run here: false (the handler answers NOT_FOUND first).
   */
  acceptHookOrigin(id: string, origin?: HookOrigin, set?: number): boolean {
    if (!this.instances.has(id)) return false
    const accepted = this.blockedTracker.acceptHookOrigin(id, origin, set)
    if (accepted) {
      this.wakeHookReportWaiters(id) // T0910
      this.refreshHooksStatus(id)
    }
    return accepted
  }

  /** T0905: the latest hook set version running PTY `id` reported, or null. */
  getHookSet(id: string): number | null {
    return this.instances.has(id) ? this.blockedTracker.getHookSet(id) : null
  }

  // ── PLAN-068 W9 / T0910: `hooksStatus` (electron/claude-hooks-status.ts) ──

  private hooksRecordStore(): ClaudeHooksRecords {
    return this.deps.hooksRecords ?? claudeHooksRecords
  }

  /**
   * T0910 (T0902 §3.1′ / §7.2): whether running PTY `id`'s claude reports BAT's hooks (`ok` + origin /
   * set), why not (`none` + code), `n/a` for codex; null = not running, or neither a declared Tower nor
   * a tab BAT knows runs an agent. From the launch decision, the hook reports, the agent preset and the
   * `--set-role --agent` hint.
   */
  getHooksStatus(id: string): HooksStatus | null {
    const instance = this.instances.get(id)
    if (!instance) return null
    const records = this.hooksRecordStore()
    const launch = records.getLaunch(id)
    const hint = records.getHint(id)
    return computeHooksStatus({
      ...(launch ? { launch } : {}),
      ...(instance.agentPreset ? { agentPreset: instance.agentPreset } : {}),
      ...(hint ? { hint } : {}),
      tower: instance.role === 'tower',
      reports: this.blockedTracker.getHookOriginInfo(id),
    })
  }

  /** T0910: the agent `--set-role --agent` named for PTY `id` (null = none / not claude or codex). */
  noteTowerAgentHint(id: string, kind: HooksAgentKind | null): void {
    this.hooksRecordStore().setHint(id, kind)
  }

  /**
   * T0910 (§7.2): resolves true as soon as running PTY `id` has a hook report applied, false after
   * `timeoutMs` or when the PTY ends. Already reported → true at once.
   */
  waitForHookReport(id: string, timeoutMs: number): Promise<boolean> {
    if (!this.instances.has(id)) return Promise.resolve(false)
    if (this.blockedTracker.getHookOriginInfo(id)) return Promise.resolve(true)
    return new Promise(resolve => {
      let waiters = this.hookReportWaiters.get(id)
      if (!waiters) {
        waiters = new Set()
        this.hookReportWaiters.set(id, waiters)
      }
      const set = waiters
      const done = () => {
        clearTimeout(timer)
        set.delete(done)
        if (set.size === 0 && this.hookReportWaiters.get(id) === set) this.hookReportWaiters.delete(id)
        resolve(this.instances.has(id) && this.blockedTracker.getHookOriginInfo(id) !== null)
      }
      const timer = setTimeout(done, Math.max(0, timeoutMs))
      set.add(done)
    })
  }

  private wakeHookReportWaiters(id: string): void {
    const waiters = this.hookReportWaiters.get(id)
    if (!waiters) return
    for (const done of [...waiters]) done()
  }

  /**
   * T0910: sends `terminal:hooks-status { id, hooksStatus }` when a Tower that declared a contract
   * (`--bat-contract`) gets another `hooksStatus` than the last one sent. Metadata only. Other PTYs:
   * nothing is sent (the last value is forgotten).
   */
  private refreshHooksStatus(id: string): void {
    const instance = this.instances.get(id)
    if (!instance || instance.role !== 'tower' || instance.towerContract === undefined) {
      this.lastHooksStatusKey.delete(id)
      return
    }
    let status: HooksStatus | null
    try {
      status = this.getHooksStatus(id)
    } catch (e) {
      logger.warn(`[hooks] status of ${id} failed:`, e)
      return
    }
    const key = hooksStatusKey(status)
    if (this.lastHooksStatusKey.get(id) === key) return
    this.lastHooksStatusKey.set(id, key)
    logger.log(`[hooks] terminal=${id} status=${key}`)
    this.broadcast(HOOKS_STATUS_CHANNEL, { id, hooksStatus: status })
  }

  /** What running PTY `id` is blocked on, or null (not blocked / not running). */
  getBlockedState(id: string): BlockedState | null {
    return this.instances.has(id) ? this.blockedTracker.get(id) : null
  }

  /**
   * T0694 (D180): whether the agent of running PTY `id` is in a turn (claude `UserPromptSubmit` →
   * `Stop`, codex OSC 7501 `working` → `idle` / `clear`, or no output for `AGENT_TURN_QUIET_END_MS`);
   * false when not running. The attention push (`busy`, electron/terminal-attention.ts) reads it.
   */
  isAgentTurnActive(id: string): boolean {
    return this.instances.has(id) && this.blockedTracker.isTurnActive(id)
  }

  /**
   * Whether terminal `id` was launched with BAT's claude hooks (`buildBatMcpLaunchArgs`). Kept per
   * id — before the PTY exists (claude-cli tabs decide first), across `restart` / the Terminal
   * Server recovery and after it exits; a later decision for the id replaces it.
   * T0621: `osc` = a codex tab (the dispatch's version check, or the first OSC 7501 seen).
   */
  setBlockedDetection(id: string, mode: BlockedDetection): void {
    this.blockedTracker.setDetection(id, mode)
  }

  getBlockedDetection(id: string): BlockedDetection {
    return this.blockedTracker.getDetection(id)
  }

  /**
   * T0600 (D154): when the claude of running PTY `id` ran its `SessionStart` hook (ms epoch), or
   * null (not reported yet / not running). T0621: or its codex sent the first OSC 7501. An exited PTY's time is `ExitedPtyRecord.agentStartedAt`.
   */
  getAgentStartedAt(id: string): number | null {
    return this.instances.has(id) ? this.blockedTracker.getStartedAt(id) : null
  }

  /**
   * PLAN-050 / T0642 (D167): the session id the claude of running PTY `id` sent with its last
   * `SessionStart` hook, or null (not reported / not running). An exited PTY's is
   * `ExitedPtyRecord.claudeSessionId`.
   */
  getClaudeSessionId(id: string): string | null {
    return this.instances.has(id) ? this.blockedTracker.getSessionId(id) : null
  }

  /**
   * T0642: puts back the session id saved for running PTY `id` before BAT closed (Electron, after the
   * Terminal Server's PTY list). Ignored when the PTY does not run, already has one, or it is not a
   * UUID. True when it was set.
   */
  restoreClaudeSessionId(id: string, sessionId: string): boolean {
    if (!this.instances.has(id)) return false
    return this.blockedTracker.restoreSessionId(id, sessionId)
  }

  // ── PLAN-071 P2 / T0988: agy tabs (BAT ↔ CT contract H-1 / H-3 / H-5) ──

  /**
   * T0988 (H-5): an `antigravity-cli` tab is created — when its agy writes OSC 7501 (`deps.agyWritesOsc`,
   * `agy --version` >= 1.4.0) it is `blockedDetection: osc` from now on (`agentStarted: false` until the
   * first sequence). A sequence seen first already made it `osc`; a `hook` id is never changed. Not known →
   * left as it is (`none`: `agentStarted: null`, `--wait-started` → `unknown`).
   */
  private noteAgyLaunch(id: string, agentPreset: string | undefined): void {
    if (agentKindOfPreset(agentPreset) !== 'antigravity' || !this.deps.agyWritesOsc) return
    if (this.blockedTracker.getDetection(id) === 'osc') return
    let check: Promise<boolean>
    try {
      check = this.deps.agyWritesOsc('agy')
    } catch (e) {
      logger.warn(`[PtyManager] agy version check failed id=${id}:`, e)
      return
    }
    void check.then(writes => {
      if (!writes || this.blockedTracker.getDetection(id) !== 'none') return
      this.blockedTracker.setDetection(id, 'osc')
      logger.log(`[agent-start] terminal=${id} blockedDetection=osc (agy >= 1.4.0)`)
    }, e => logger.warn(`[PtyManager] agy version check failed id=${id}:`, e))
  }

  // ── PLAN-071 P4 / T0993: agy as a CT Tower (H-4 (c)(e), U-87) ──

  /**
   * T0993 (U-87: A): whether running PTY `id`'s OSC `done` message makes a Tower turn card — an agy tab (agent
   * kind `antigravity`) whose Tower state is `match` (declared with `--bat-contract 2`), with a listener.
   */
  private agyTowerTurnCards(id: string): boolean {
    return !!this.deps.onAgyTurnMessage && this.instances.has(id) && this.isAgyTerminal(id)
      && towerContractStatus(this.getTerminalRole(id), this.getTowerContract(id)) === 'match'
  }

  /** T0993: one `app=antigravity` record of running PTY `id` (its event's `state`), in output order. */
  private handleAgyRecord(id: string, state: string, record: AgyOscRecord): void {
    if (!this.instances.has(id)) return
    this.blockedTracker.noteAgyOsc(id)
    this.agyTurnMessages.noteState(id, state)
    if (record.doneMessage === undefined || !this.agyTowerTurnCards(id)) return
    const text = decodeAgyTurnMessage(record.doneMessage)
    if (text === null) {
      logger.log(`[agy-turn] terminal=${id} done message not decoded (length=${record.doneMessage.length})`)
      return
    }
    if (!this.agyTurnMessages.accept(id, text)) return // sent again (T0985 T5): one card per turn
    try {
      this.deps.onAgyTurnMessage?.(id, text)
    } catch (e) {
      logger.warn(`[PtyManager] onAgyTurnMessage listener failed id=${id}:`, e)
    }
  }

  /**
   * T0993 (H-4 (e)): the `  agent-menu: ok` line of `--set-role … --bat-contract` — running PTY `id` is an agy
   * tab (agent kind `antigravity`) that wrote an `app=antigravity` OSC 7501 record. claude / codex: never.
   */
  agentMenuReady(id: string): boolean {
    return this.instances.has(id) && this.isAgyTerminal(id) && this.blockedTracker.hasAgyOsc(id)
  }

  /** T0988: PTY `id` runs the Antigravity CLI preset (`antigravity-cli`). */
  isAgyTerminal(id: string): boolean {
    return agentKindOfPreset(this.instances.get(id)?.agentPreset) === 'antigravity'
  }

  /** T0988 (H-1): the runtime of running PTY `id` by its agent preset (`agentKindOfPreset`), or null. */
  getAgentKind(id: string): AgentKind | null {
    return agentKindOfPreset(this.instances.get(id)?.agentPreset)
  }

  /**
   * T0988 (H-1): the conversation id the BAT agy plugin's `SessionStart` of running PTY `id` sent (or the
   * one restored after BAT reopened), or null. 🔴 Never part of `getClaudeSessionId`.
   */
  getAgySessionId(id: string): string | null {
    return this.instances.has(id) ? this.blockedTracker.getAgySessionId(id) : null
  }

  /** T0988: puts back the agy session id saved for running PTY `id` (as `restoreClaudeSessionId`). */
  restoreAgySessionId(id: string, sessionId: string): boolean {
    if (!this.instances.has(id)) return false
    return this.blockedTracker.restoreAgySessionId(id, sessionId)
  }

  /**
   * T0988: a BAT agy plugin report of running PTY `id` (`terminal:report-hook`, `origin: 'agy-plugin'`);
   * null = not running, or not an agy tab (a report from an agy started inside another tab is not that
   * tab's). A new turn (`PreInvocation` after a `Stop`) is handed to `onUserPromptSubmit` like claude's
   * `UserPromptSubmit` (T0964: agy took the input box). `at` is the hook's process start (unused: agy runs
   * its hooks one after the other, so they arrive in order).
   */
  reportAgyHookEvent(id: string, event: 'session-start' | 'user-prompt-submit' | 'stop', sessionId?: string, set?: number, _at?: bigint): { result: 'unchanged' | 'started' } | null {
    if (!this.instances.has(id) || !this.isAgyTerminal(id)) return null
    const outcome = this.blockedTracker.reportAgyHook(id, event, sessionId, set)
    this.wakeHookReportWaiters(id) // T0910: `--set-role --bat-contract` waits for the first report
    this.refreshHooksStatus(id)
    if (outcome.newTurn && this.deps.onUserPromptSubmit) {
      try {
        this.deps.onUserPromptSubmit(id) // T0964
      } catch (e) {
        logger.warn(`[PtyManager] onUserPromptSubmit listener failed id=${id}:`, e)
      }
    }
    return { result: outcome.result }
  }

  /**
   * PLAN-055 B1 / T0766: per PTY the Terminal Server recovery is about to rebuild (no own process —
   * a PTY spawned directly during the recovery is not rebuilt), what the interrupted-agents list
   * needs: launch fields of the instance plus the tracker's `agentStarted` / claude session id /
   * detection. 🔴 Read before `blockedTracker.clearAll` (handleServerDeath).
   */
  collectInterruptedAgentSources(): InterruptedAgentSource[] {
    const out: InterruptedAgentSource[] = []
    for (const [id, inst] of this.instances) {
      if (inst.process) continue
      const towerTerminalId = inst.customEnv?.BAT_TOWER_TERMINAL_ID || undefined
      out.push({
        terminalId: id,
        cwd: inst.cwd,
        ...(inst.shell ? { shell: inst.shell } : {}),
        ...(inst.workspaceId ? { workspaceId: inst.workspaceId } : {}),
        ...(inst.agentPreset ? { agentPreset: inst.agentPreset } : {}),
        ...(inst.workorder ? { workorder: inst.workorder } : {}),
        ...(towerTerminalId ? { towerTerminalId } : {}),
        ...(inst.role ? { role: inst.role } : {}),
        startedAt: this.blockedTracker.getStartedAt(id),
        sessionId: this.blockedTracker.getSessionId(id),
        agySessionId: this.blockedTracker.getAgySessionId(id), // T0988
        blockedDetection: this.blockedTracker.getDetection(id),
      })
    }
    return out
  }

  /** T0450: running PTYs and the `maxInstances` cap (0 = unlimited) — the helper creation quota. */
  getCapacity(): { count: number; max: number } {
    const max = this.deps.maxInstances
    return { count: this.instances.size, max: max && max > 0 ? max : 0 }
  }

  /**
   * The shell `create` starts when it gets no `shell`. Public for BUG-149 / T0593: helper
   * dispatch quotes for this same shell when Settings has no persisted `shell`.
   */
  getDefaultShell(): string {
    if (process.platform === 'win32') {
      // Prefer PowerShell 7 (pwsh) over Windows PowerShell
      const fs = require('fs')
      const pwshPaths = [
        'C:\\Program Files\\PowerShell\\7\\pwsh.exe',
        'C:\\Program Files (x86)\\PowerShell\\7\\pwsh.exe',
        process.env.LOCALAPPDATA + '\\Microsoft\\WindowsApps\\pwsh.exe'
      ]
      for (const p of pwshPaths) {
        if (fs.existsSync(p)) {
          return p
        }
      }
      return 'powershell.exe'
    } else if (process.platform === 'darwin') {
      return process.env.SHELL || '/bin/zsh'
    } else {
      // Linux - detect available shell
      const fs = require('fs')
      if (process.env.SHELL) {
        return process.env.SHELL
      } else if (fs.existsSync('/bin/bash')) {
        return '/bin/bash'
      } else {
        return '/bin/sh'
      }
    }
  }

  /**
   * T0403: `pty:create` with whether a process was actually spawned. `created: false` = the
   * id was already running (idempotent re-create, T0111 / T0390) and was left untouched.
   * Throws `PtyLimitError` over the cap; the `pty:create` handler turns it into result
   * fields (T0424).
   */
  createWithResult(options: PtyManagerCreateOptions): PtyCreateResult {
    const existed = this.instances.has(options.id)
    const ok = this.create(options)
    return { ok, created: ok && !existed }
  }

  /**
   * BUG-146 / T0578: hold `pty:create` (the `pty:create` handler waits on `whenCreatesReleased`)
   * until the Recovery prompt is answered. Before the answer PtyManager is connected to no
   * Terminal Server, so a create would spawn a direct shell for an id that may still run on the
   * surviving server — a second, hidden shell whose output joins the tab's.
   */
  holdCreates(reason: string): void {
    if (this.createHold) return
    this.createHold = { waiters: [], heldIds: [], releaseTimer: null }
    logger.log(`[BUG-146] pty:create held (${reason})`)
  }

  isCreateHeld(): boolean {
    return this.createHold !== null
  }

  /**
   * Resolves true when the hold ends (right away without one); `id` is only logged. Waiters
   * resume in the order they came.
   * T0580: `timeoutMs` → resolves false once it passes with the hold still on, and the waiter
   * leaves the hold (a helper dispatch gives up before its own invoke timeout). `channel` names
   * the caller in the log line.
   */
  whenCreatesReleased(id?: string, opts: { timeoutMs?: number; channel?: string } = {}): Promise<boolean> {
    const hold = this.createHold
    if (!hold) return Promise.resolve(true)
    const { timeoutMs, channel = 'pty:create' } = opts
    if (id) {
      hold.heldIds.push(id)
      logger.log(`[BUG-146] ${channel} id=${id} held until the Recovery prompt is answered${timeoutMs !== undefined ? ` (at most ${timeoutMs} ms)` : ''}`)
    }
    return new Promise(resolve => {
      let timer: ReturnType<typeof setTimeout> | null = null
      const waiter = () => {
        if (timer) clearTimeout(timer)
        resolve(true)
      }
      hold.waiters.push(waiter)
      if (timeoutMs === undefined) return
      timer = setTimeout(() => {
        const at = hold.waiters.indexOf(waiter)
        if (at !== -1) hold.waiters.splice(at, 1)
        const heldAt = id ? hold.heldIds.indexOf(id) : -1
        if (heldAt !== -1) hold.heldIds.splice(heldAt, 1)
        resolve(false)
      }, timeoutMs)
    })
  }

  /** Ends the hold: the waiting creates run now, against whatever connection there is. No-op without a hold. */
  releaseCreates(reason: string): void {
    const hold = this.createHold
    if (!hold) return
    this.createHold = null
    if (hold.releaseTimer) clearTimeout(hold.releaseTimer)
    logger.log(`[BUG-146] pty:create released (${reason}): ${hold.heldIds.length} held create(s)${hold.heldIds.length ? ` [${hold.heldIds.join(', ')}]` : ''}`)
    for (const resolve of hold.waiters) resolve()
  }

  /**
   * After "recover" connected and asked for `pty:list`: the hold ends when the list arrives
   * (`handleReplayList` registers the surviving ids first, so their held creates answer
   * `created: false`), or after `timeoutMs` if it never does.
   */
  releaseCreatesOnReplayList(timeoutMs: number = PtyManager.CREATE_HOLD_LIST_TIMEOUT_MS): void {
    const hold = this.createHold
    if (!hold || hold.releaseTimer) return
    hold.releaseTimer = setTimeout(() => {
      logger.warn(`[BUG-146] no Terminal Server PTY list within ${timeoutMs} ms — releasing the held creates`)
      this.releaseCreates('PTY list timeout')
    }, timeoutMs)
  }

  create(options: PtyManagerCreateOptions): boolean {
    const { id, cwd, type, shell: shellOverride, customEnv = {}, workspaceId, agentPreset } = options
    // BUG-245 / T1007: a restricted panel Worker (main-side only, like workorder)
    const helperRole = options.helperRole === 'restricted' ? 'restricted' as const : undefined
    // T0535: recorded only when it is a valid work order id (same grammar as --workorder)
    const workorder = normalizeWorkorderId(options.workorder) ?? undefined
    // T0583: the worktree of an isolated Worker (main-side only, like workorder)
    const worktree = options.worktree
    // T0404: a re-sent create for a running id stays idempotent below; only new ids count.
    const limit = this.deps.maxInstances
    if (limit && limit > 0 && !this.instances.has(id) && this.instances.size >= limit) {
      logger.warn(`[PtyManager] pty:create REFUSED id=${id} — PTY limit reached (${this.instances.size}/${limit})`)
      throw new PtyLimitError(limit)
    }
    const envSpec: PtyEnvSpec = { customEnv, workspaceId, agentPreset, ...(helperRole ? { helperRole } : {}) }
    this.noteAgyLaunch(id, agentPreset) // T0988 (H-5)

    const shell = shellOverride || this.getDefaultShell()
    let args: string[] = []

    // For PowerShell (pwsh or powershell), bypass execution policy to allow unsigned scripts
    if (shell.includes('powershell') || shell.includes('pwsh')) {
      args = ['-ExecutionPolicy', 'Bypass', '-NoLogo']
    } else if (process.platform === 'win32' && shell.includes('bash')) {
      // Git Bash on Windows — use login interactive shell
      args = ['--login', '-i']
    } else if (process.platform === 'darwin' || process.platform === 'linux') {
      // Use login interactive shell to source profile files (.zshrc, .bashrc, .profile, etc.)
      // This ensures PATH and other environment variables are properly set
      // -l = login shell, -i = interactive shell
      args = ['-l', '-i']
    }

    // Proxy to Terminal Server if IPC connection is live
    if (this.useServer) {
      // T0111: Skip if PTY already exists on server (idempotent — handles View→Reload).
      // initTerminals re-sends pty:create with the same IDs after renderer reload;
      // sending to server would overwrite the running PTY and clear its ring buffer.
      if (this.instances.has(id)) {
        logger.log(`[PtyManager] pty:create SKIP (idempotent) id=${id} — already registered`)
        // T0523: a PTY re-registered from the server's list (T0108) does not know its workspace.
        // T0525: nor its customEnv / agentPreset — kept from the same re-create for a later
        // restart / recovery. The running PTY itself is left untouched.
        const existing = this.instances.get(id)
        if (existing && !existing.workspaceId && workspaceId) existing.workspaceId = workspaceId
        if (existing && !existing.customEnv && options.customEnv) existing.customEnv = { ...options.customEnv }
        if (existing && !existing.agentPreset && agentPreset) existing.agentPreset = agentPreset
        if (existing && !existing.workorder && workorder) existing.workorder = workorder
        if (existing && !existing.worktree && worktree) existing.worktree = worktree
        if (existing && !existing.helperRole && helperRole) existing.helperRole = helperRole
        return true
      }
      // T0983: a server that kept this id's self-exited PTY releases it before the spawn
      this.serverExitedIds.delete(id)
      this.sendToServer({
        type: 'pty:create',
        id,
        shell,
        args,
        cwd,
        cols: 120,
        rows: 30,
        env: this.buildPtyEnv(id, envSpec, this.helperEnvFor(id, customEnv, helperRole)),
      })
      // T0112: Store shell/args so handleServerDeath() can rebuild after crash.
      // T0525: + what the env was built from, so the rebuild can build it again.
      this.instances.set(id, { process: null, type, cwd, usePty: true, shell, shellArgs: args, awaitingCreated: true, customEnv, workspaceId, agentPreset, workorder, worktree, createdAt: Date.now(), ...(helperRole ? { helperRole } : {}) })
      logger.log(`[PtyManager] pty:create ${id} → Terminal Server`)
      return true
    }

    // T0390: direct mode is idempotent too. A renderer reload / remote reconnect re-sends
    // pty:create with the same id; spawning again would orphan the running shell (its output
    // keeps arriving under the same id) and the old exit would later delete the new entry.
    if (this.instances.has(id)) {
      logger.log(`[PtyManager] pty:create SKIP (idempotent, direct) id=${id} — already running`)
      return true
    }

    // BUG-146: `pty:create`, `pty:restart` and the helper dispatch (T0580) wait for the hold; a
    // caller that does not would still spawn directly, as before T0578
    if (this.createHold) logger.warn(`[BUG-146] pty:create id=${id} spawns directly while creates are held (synchronous caller)`)

    // T0983 (F4 option D): ⏻ / restore of a tab whose shell exited by itself → release that pseudo console first
    this.releaseExitedDirect(id, 'create')

    // Fallback: direct PTY spawn (node-pty or child_process)
    let usedPty = false
    // T0433: once per spawned PTY (the child_process fallback reuses it)
    const helperEnv = this.helperEnvFor(id, customEnv, helperRole)

    if (ptyAvailable && pty) {
      try {
        // Set UTF-8 and terminal environment variables, merge custom env (T0525: buildPtyEnv)
        const envWithUtf8 = this.buildPtyEnv(id, envSpec, helperEnv)

        // BUG-038: strip ELECTRON_RUN_AS_NODE so `npm run dev` / `npx electron .` inside BAT
        // terminals don't inherit Node-only mode from the Claude SDK fallback (claude-agent-manager.ts:511,1233).
        delete (envWithUtf8 as Record<string, string | undefined>).ELECTRON_RUN_AS_NODE

        // BUG-205 / T0806: Linux → through the fd guard (pid / argv / env unchanged); elsewhere unchanged
        const guard = guardPtySpawnFds({ file: shell, args, env: envWithUtf8 as Record<string, string> }, this.fdGuard)
        this.logFdGuard(guard, shell, id, 'node-pty')
        const ptyProcess = pty.spawn(guard.command.file, guard.command.args, {
          name: 'xterm-256color',
          cols: 120,
          rows: 30,
          cwd,
          env: guard.command.env
        })

        ptyProcess.onData((data: string) => {
          this.enqueuePtyOutput(id, data)
        })

        ptyProcess.onExit(({ exitCode }: { exitCode: number }) => {
          this.handleDirectExit(id, ptyProcess, exitCode)
        })

        this.instances.set(id, { process: ptyProcess, type, cwd, usePty: true, customEnv, workspaceId, agentPreset, workorder, worktree, createdAt: Date.now(), ...(helperRole ? { helperRole } : {}), ...(isValidPid(ptyProcess.pid) ? { pid: ptyProcess.pid } : {}) })
        usedPty = true
        logger.log('Created terminal using node-pty')
      } catch (e) {
        logger.warn('node-pty spawn failed, falling back to child_process:', e)
        ptyAvailable = false // Don't try again
      }
    }

    if (!usedPty) {
      try {
        // Fallback to child_process with proper stdio
        // For PowerShell, add -NoExit and UTF-8 command
        let shellArgs = [...args]
        if (shell.includes('powershell') || shell.includes('pwsh')) {
          shellArgs.push(
            '-NoExit',
            '-Command',
            '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; [Console]::InputEncoding = [System.Text.Encoding]::UTF8; $OutputEncoding = [System.Text.Encoding]::UTF8'
          )
        }

        // Set UTF-8 and terminal environment variables, merge custom env (child_process fallback)
        const envWithUtf8 = this.buildPtyEnv(id, envSpec, helperEnv, { noFlicker: false })

        // BUG-038: strip ELECTRON_RUN_AS_NODE (same rationale as node-pty branch above).
        delete (envWithUtf8 as Record<string, string | undefined>).ELECTRON_RUN_AS_NODE

        // BUG-205 / T0806: same fd guard as the node-pty branch
        const guard = guardPtySpawnFds({ file: shell, args: shellArgs, env: envWithUtf8 as NodeJS.ProcessEnv }, this.fdGuard)
        this.logFdGuard(guard, shell, id, 'child_process')
        const childProcess = spawn(guard.command.file, guard.command.args, {
          cwd,
          env: guard.command.env,
          stdio: ['pipe', 'pipe', 'pipe'],
          shell: false,
          windowsHide: true
        })

        childProcess.stdout?.on('data', (data: Buffer) => {
          this.enqueuePtyOutput(id, data.toString())
        })

        childProcess.stderr?.on('data', (data: Buffer) => {
          this.enqueuePtyOutput(id, data.toString())
        })

        childProcess.on('exit', (exitCode: number | null) => {
          this.handleDirectExit(id, childProcess, exitCode ?? 0)
        })

        childProcess.on('error', (error) => {
          logger.error('Child process error:', error)
          this.broadcast('pty:output', id, `\r\n[Error: ${error.message}]\r\n`)
        })

        // Send initial message
        this.broadcast('pty:output', id, `[Terminal - child_process mode]\r\n`)

        this.instances.set(id, { process: childProcess, type, cwd, usePty: false, customEnv, workspaceId, agentPreset, workorder, worktree, createdAt: Date.now(), ...(helperRole ? { helperRole } : {}), ...(isValidPid(childProcess.pid) ? { pid: childProcess.pid } : {}) })
        logger.log('Created terminal using child_process fallback')
      } catch (error) {
        logger.error('Failed to create terminal:', error)
        // T0433: nothing was spawned — revoke what `helperEnv` issued for it
        this.notifyPtyExit(id)
        return false
      }
    }

    return true
  }

  /** BUG-205 / T0806: one debug line per Linux direct spawn; nothing on other platforms. No env values. */
  private logFdGuard(guard: ReturnType<typeof guardPtySpawnFds>, shell: string, id: string, via: string): void {
    if (guard.wrapped) logger.log(`[pty-fd-guard] ${via} ${id}: ${guard.wrapper} closes inherited fds >= 3, then execs ${shell}`)
    else if (guard.reason === 'no-bash') logger.log(describePtyFdGuardSkip(shell, `${via} ${id}`))
  }

  write(id: string, data: string): void {
    if (this.useServer && this.instances.has(id)) {
      this.sendToServer({ type: 'pty:write', id, data })
      return
    }
    const instance = this.instances.get(id)
    // T0704: a Terminal Server PTY while no server is connected (during a recovery) has no process
    if (instance?.process) {
      if (instance.usePty) {
        instance.process.write(data)
      } else {
        // For child_process, write to stdin only (shell handles echo)
        const cp = instance.process as ChildProcess
        cp.stdin?.write(data)
      }
    }
  }

  /**
   * BUG-151 / T0598: a helper dispatch writes its launch command into PTY `id` a moment after
   * creating it, while the new tab already has the keyboard focus (BUG-135 / T0532). Until
   * `writeDispatchCommand`, input for `id` (`writeWithResult`: `pty:write`) waits: written first,
   * a stray keystroke became part of the command line (`, 'C:\…\claude.exe' …` →
   * `bash: ,: command not found`). The terminal's own replies (`isTerminalAutoReply`) are not held.
   */
  holdInputForDispatch(id: string): void {
    if (this.instances.has(id)) this.dispatchInputHolds.set(id, [])
  }

  /** BUG-151 / T0598: writes the dispatch command, then the input held since `holdInputForDispatch`. */
  writeDispatchCommand(id: string, command: string): void {
    const held = this.dispatchInputHolds.get(id) ?? []
    this.dispatchInputHolds.delete(id)
    this.write(id, command)
    if (this.instances.has(id)) this.launchSuspect.watch(id) // T0600 option B: a "command not found" right after it
    this.writeHeldInput(id, held, 'input before the dispatch command')
  }

  /** BUG-151 / T0598 + BUG-231 / T0951: held input, in order, after whatever ended its hold. */
  private writeHeldInput(id: string, held: readonly string[], what: string): void {
    if (held.length === 0) return
    const bytes = held.reduce((n, data) => n + Buffer.byteLength(data), 0)
    logger.log(`[agent-command] id=${id} ${what}: ${held.length} write(s), ${bytes} bytes → sent after it`)
    for (const data of held) this.write(id, data)
  }

  /**
   * BUG-231 / T0951: the renderer types an agent's launch command into a new shell ~500 ms after
   * `pty:create` / `pty:restart` (⏻, a new / restored agent tab, a resumed claude / codex tab), and
   * the tab already has the keyboard focus — the BUG-151 situation without a helper. The same hold
   * as `holdInputForDispatch` (same map, `writeWithResult` decides), started by the `pty:create` /
   * `pty:restart` handler in the tick that spawned the shell; ended by `writeLaunchCommand` (the
   * command, then the input) or `releaseLaunchHold` (no command: the input as it is), else by
   * `LAUNCH_INPUT_HOLD_TIMEOUT_MS` / `LAUNCH_INPUT_HOLD_MAX_BYTES` (the input as it is: never dropped)
   * or the PTY ending (dropped, as T0598). Not watched by `launchSuspect` (helper dispatch only, T0600).
   */
  holdInputForLaunch(id: string): void {
    if (!this.instances.has(id)) return
    if (!this.dispatchInputHolds.has(id)) this.dispatchInputHolds.set(id, [])
    const previous = this.launchInputHolds.get(id)
    if (previous) clearTimeout(previous.timer)
    const timer = setTimeout(() => this.releaseLaunchHold(id, 'timeout'), PtyManager.LAUNCH_INPUT_HOLD_TIMEOUT_MS)
    timer.unref?.()
    this.launchInputHolds.set(id, { timer, bytes: previous?.bytes ?? 0 })
  }

  /**
   * BUG-231 / T0951: the renderer's launch command, then the input held since `holdInputForLaunch`.
   * BUG-234 / T0963: the hold ends here even when nothing was typed meanwhile (an empty list) — left
   * in `dispatchInputHolds`, every later key of the tab was held with no timer to end it.
   */
  writeLaunchCommand(id: string, command: string): void {
    let held: string[] = []
    if (this.endLaunchHold(id)) {
      held = this.dispatchInputHolds.get(id) ?? []
      this.dispatchInputHolds.delete(id)
    }
    // T0978 / D516: a command ending with the tower tab's prompt starts a launch-prompt turn (`isLaunchPromptTurn`)
    if (this.instances.has(id) && launchCommandEndsWithPrompt(command, TOWER_LAUNCH_PROMPT)) {
      this.launchPromptTurns.set(id, 'pending')
      logger.log(`[agent-command] id=${id} launch command ends with the launch prompt (launch-prompt turn pending)`)
    } else {
      this.launchPromptTurns.delete(id)
    }
    this.write(id, command)
    this.writeHeldInput(id, held, 'input before the launch command')
  }

  /**
   * BUG-231 / T0951: a launch hold ends without a command (`no-command`: the renderer decided not
   * to type one; `timeout` / `limit`, see `LAUNCH_INPUT_HOLD_*`) — the held input is written as it is.
   * Not a launch hold (a helper dispatch's, or none): nothing happens.
   */
  releaseLaunchHold(id: string, reason: 'no-command' | 'timeout' | 'limit'): void {
    if (!this.endLaunchHold(id)) return
    const held = this.dispatchInputHolds.get(id) ?? []
    this.dispatchInputHolds.delete(id)
    if (reason !== 'no-command') logger.log(`[agent-command] id=${id} launch hold ended (${reason}) before the launch command`)
    this.writeHeldInput(id, held, `input held for the launch command (${reason})`)
  }

  /** T0951: drops the launch hold's timer and record; true when `id` had one. */
  private endLaunchHold(id: string): boolean {
    const hold = this.launchInputHolds.get(id)
    if (!hold) return false
    clearTimeout(hold.timer)
    this.launchInputHolds.delete(id)
    return true
  }

  /**
   * T0215 (BUG-050 階段 1) — pty:write 顯性化錯誤回傳路徑。
   * 與舊 `write()` 併存:舊 write 供內部 caller(fire-and-forget、void return),
   * 本方法供 RemoteServer invoke 鏈回傳 `{ ok, reason }`,讓 bat-notify 可據以 exit 1。
   *
   * 覆蓋 T0214 silent drop 條件 #1/#3/#4/#5/#8/#9。useServer 分支樂觀回 ok(reason=queued),
   * refork race(條件 #2/#6/#7)留給 PLAN-024 階段 2 的 correlation id 方案。
   */
  writeWithResult(id: string, data: string): { ok: boolean; reason?: string } {
    // Manager-level check
    if (!this.instances.has(id)) {
      return { ok: false, reason: 'pty-not-found' }
    }

    // BUG-151 / T0598: the dispatch command of this PTY is not written yet — the input follows it
    const held = this.dispatchInputHolds.get(id)
    if (held && !isTerminalAutoReply(data)) {
      held.push(data)
      // BUG-231 / T0951: a launch hold has a cap — past it the input is written as it is (in order)
      const launchHold = this.launchInputHolds.get(id)
      if (launchHold) {
        launchHold.bytes += Buffer.byteLength(data)
        if (launchHold.bytes > PtyManager.LAUNCH_INPUT_HOLD_MAX_BYTES) this.releaseLaunchHold(id, 'limit')
      }
      return { ok: true, reason: 'held-until-dispatch' }
    }

    // useServer 分支:fire-and-forget,樂觀回 ok。
    // 本分支無法真正保證 terminal-server 寫入成功(refork race),為階段 2 技術債。
    if (this.useServer) {
      this.sendToServer({ type: 'pty:write', id, data })
      return { ok: true, reason: 'queued' }
    }

    const instance = this.instances.get(id)!
    if (instance.usePty) {
      try {
        instance.process.write(data)
        return { ok: true }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e)
        return { ok: false, reason: `pty-write-threw:${msg}` }
      }
    }

    // 非 usePty(child_process)分支
    const cp = instance.process as ChildProcess
    if (!cp?.stdin) {
      return { ok: false, reason: 'stdin-missing' }
    }
    cp.stdin.write(data)
    return { ok: true }
  }

  resize(id: string, cols: number, rows: number): void {
    if (this.useServer && this.instances.has(id)) {
      this.sendToServer({ type: 'pty:resize', id, cols, rows })
      return
    }
    const instance = this.instances.get(id)
    if (instance?.process && instance.usePty) {
      instance.process.resize(cols, rows)
    }
  }

  kill(id: string): boolean {
    if (this.useServer && this.instances.has(id)) {
      this.sendToServer({ type: 'pty:kill', id })
      this.recordExit(id)
      this.instances.delete(id)
      this.replayBuffers.delete(id)
      this.clearActivity(id)
      this.notifyPtyExit(id)
      return true
    }
    const instance = this.instances.get(id)
    if (instance && !instance.process) {
      // T0704: a Terminal Server PTY closed while no server is connected (during a recovery): the
      // recovery ends the old process; dropping the entry keeps the rebuild from respawning it
      logger.log(`[PtyManager] kill id=${id} while no Terminal Server is connected — removed, not rebuilt`)
      this.recordExit(id)
      this.instances.delete(id)
      this.replayBuffers.delete(id)
      this.clearActivity(id)
      this.notifyPtyExit(id)
      return true
    }
    if (instance) {
      const pid: number | undefined = instance.process.pid
      // T0983 (BUG-238): a Windows node-pty PTY ends tree first (T0540 order), then its pseudo console is released
      // without node-pty's kill() (which called process.kill on the shell pid 5 s after taskkill ended it).
      const releaseAfterTree = instance.usePty && this.isWindowsPtyHost()
      if (!releaseAfterTree) {
        if (instance.usePty) {
          instance.process.kill()
        } else {
          (instance.process as ChildProcess).kill()
        }
      }
      // On Windows, kill() only terminates the direct shell process.
      // Use taskkill /T to forcefully terminate the entire process tree.
      if (process.platform === 'win32' && pid) {
        try {
          const { execFileSync } = require('child_process')
          execFileSync('taskkill', ['/F', '/T', '/PID', String(pid)], { stdio: 'ignore', timeout: 3000, windowsHide: true })
        } catch { /* process may already be gone */ }
      }
      if (releaseAfterTree) this.releaseDirectPty(id, instance.process, 'kill')
      this.recordExit(id)
      this.instances.delete(id)
      this.replayBuffers.delete(id)
      this.clearActivity(id)
      this.notifyPtyExit(id)
      return true
    }
    // T0983 (F4 option D): ✕ on a tab whose shell exited by itself — nothing is running, so still `false`
    if (this.useServer && this.serverExitedIds.delete(id)) {
      this.sendToServer({ type: 'pty:kill', id })
      logger.log(`[PtyManager] pty:kill id=${id} (exited by itself) → Terminal Server releases its console`)
    }
    this.releaseExitedDirect(id, 'kill')
    return false
  }

  /** T0983: the host of this manager's PTYs is Windows (ConPTY), `deps.hostPlatform` in tests. */
  private isWindowsPtyHost(): boolean {
    return (this.deps.hostPlatform ?? process.platform) === 'win32'
  }

  /** T0983: release the self-exited direct-mode PTY of `id`, if there is one. */
  private releaseExitedDirect(id: string, cause: 'kill' | 'create'): void {
    const proc = this.exitedDirectPtys.get(id)
    if (proc === undefined) return
    this.exitedDirectPtys.delete(id)
    this.releaseDirectPty(id, proc, `exited-${cause}`)
  }

  /**
   * T0983: `releaseExitedPty` for a direct-mode node-pty object (ClosePseudoConsole, conin — T0979 ② —, its own conout
   * Worker). Not node-pty 1.1.0's shape → node-pty's `kill()`, the pre-T0983 behaviour, logged.
   */
  private releaseDirectPty(id: string, proc: unknown, cause: string): void {
    const result = releaseExitedPty(proc, 'win32')
    if (result === 'released') return
    logger.log(`[PtyManager] release direct PTY id=${id} cause=${cause}: ${result}`)
    if (result === 'skipped:shape' && cause === 'kill') {
      try { (proc as { kill?: () => void })?.kill?.() } catch { /* already dead */ }
    }
  }

  /** T0404: kill every PTY this manager runs; returns how many were killed. */
  killAll(): number {
    let killed = 0
    for (const id of [...this.instances.keys()]) {
      if (this.kill(id)) killed++
    }
    return killed
  }

  /**
   * Kill + create with the same id. The new process gets the old one's `customEnv`, workspace
   * (T0523, `BAT_WORKSPACE_ID`) and `agentPreset`; `create` builds the rest of the env anew
   * (`buildPtyEnv`), so helper values are the current ones.
   * T0448 (T0445 #4): headless — the restarted helper capability keeps the same role and tower
   * binding (the kill revokes the old token; `helperEnv` issues the new one).
   * T0525 (BUG-131): Electron too — before it the env was rebuilt without `customEnv`, losing
   * workspace / global env vars and a Worker's `BAT_TOWER_TERMINAL_ID` / `CT_MODE` / `CT_INTERACTIVE`.
   * T0535: + its `workorder`, so `--close-worker` still finds a restarted Worker.
   * T0565: + the declared role / Tower mode, so a restarted yolo Tower stays one.
   * T0903: + the declared BAT ↔ CT contract (`towerContract`).
   */
  restart(id: string, cwd: string, shell?: string): boolean {
    const instance = this.instances.get(id)
    if (instance) {
      const type = instance.type
      // BUG-263 / T1068: + the CT dispatch flags restored onto a reattached Worker (none → as before)
      const respawnEnv = this.respawnCustomEnv(instance)
      const customEnv = respawnEnv ? { ...respawnEnv } : undefined
      const { workspaceId, agentPreset, workorder, worktree, helperRole, role, towerMode, towerContract, towerAgent, dispatchedWorker } = instance
      this.kill(id)
      const ok = this.create({
        id, cwd, type, shell,
        ...(customEnv ? { customEnv } : {}),
        ...(workspaceId ? { workspaceId } : {}),
        ...(agentPreset ? { agentPreset } : {}),
        ...(workorder ? { workorder } : {}),
        ...(worktree ? { worktree } : {}),
        ...(helperRole ? { helperRole } : {}), // BUG-245 / T1007
      })
      // BUG-263 / T1068: still the dispatched Worker (its new pid is recorded with `pty:created`)
      if (ok && dispatchedWorker) this.markDispatchedWorker(id)
      if (ok && role) {
        this.setTerminalRole(id, role, towerMode, towerContract)
        // T0949: the display hint stays with the role; the new process made no declaration (not saved)
        const restarted = this.instances.get(id)
        if (restarted && towerAgent) restarted.towerAgent = towerAgent
      }
      return ok
    }
    return false
  }

  getCwd(id: string): string | null {
    const instance = this.instances.get(id)
    if (instance) {
      return instance.cwd
    }
    return null
  }

  /**
   * Start sending periodic ping messages to the Terminal Server (T0112).
   * T0704 (BUG-171): the time since the last pong is monotonic (`watchdog.now`) — with the wall
   * clock an NTP correction of +3 s made one 10 s gap 13032 ms and recovered a live server. A tick
   * that finds the pong late counts a miss; `HEARTBEAT_MAX_MISSES` in a row → liveness check, and
   * only a server whose process or IPC is gone is recovered. A server process that exits recovers
   * at once through its IPC `exit` (`setServerProcess`), not through here.
   * T0857: also runs on a TCP connection (`connectToServer`); there the process is the one of the
   * pid file and the channel is the TCP socket (`serverLiveness`), the rule is the same.
   */
  private startHeartbeat(): void {
    this.stopHeartbeat()
    this.lastPongAt = this.watchdog.now()
    this.missedPongs = 0
    this.heartbeatTimer = setInterval(() => {
      // T0150 (BUG-035): defense-in-depth — beginShutdown() already clears the
      // timer, but if a tick races with shutdown, swallow it here too.
      if (this.isShuttingDown) return
      const elapsed = Math.round(this.watchdog.now() - this.lastPongAt)
      if (elapsed > PtyManager.HEARTBEAT_INTERVAL_MS + PtyManager.HEARTBEAT_TIMEOUT_MS) {
        this.missedPongs++
        if (this.missedPongs >= PtyManager.HEARTBEAT_MAX_MISSES) {
          const { channel, processAlive, channelConnected } = this.serverLiveness()
          const label = channel === 'tcp' ? 'tcp' : 'ipc'
          if (!processAlive || !channelConnected) {
            logger.error(`[heartbeat] no pong for ${elapsed}ms (${this.missedPongs} late ticks), server process=${processAlive ? 'alive' : 'gone'} ${label}=${channelConnected ? 'connected' : 'closed'} — server dead`)
            if (!this.isRecovering) {
              this.handleServerDeath('heartbeat')
            }
            return
          }
          // logged at the threshold, then every HEARTBEAT_MAX_MISSES ticks
          if (this.missedPongs % PtyManager.HEARTBEAT_MAX_MISSES === 0) {
            logger.warn(`[heartbeat] late pong: none for ${elapsed}ms (${this.missedPongs} late ticks), server process and ${channel === 'tcp' ? 'TCP connection' : 'IPC'} alive — no recovery`)
          }
        }
      }
      this.sendToServer({ type: 'server:ping' })
    }, PtyManager.HEARTBEAT_INTERVAL_MS)
  }

  /** T0704: a pong; one that ends a run of late ticks is logged. */
  private handlePong(): void {
    const missed = this.missedPongs
    this.lastPongAt = this.watchdog.now()
    this.missedPongs = 0
    if (missed > 0) logger.log(`[heartbeat] late pong arrived after ${missed} late tick(s)`)
  }

  /**
   * T0704: is the fork IPC Terminal Server still there — its process (`exitCode` / `signalCode`
   * unset and `process.kill(pid, 0)` succeeds) and its IPC channel (`connected`).
   * T0857 (T0856 Q3): TCP mode (BAT reopened, `serverProcess` null) — before T0857 this said
   * "gone / closed" for a live server. The process is the pid file's (`bat-pty-server.pid`, read
   * now; the hello-ok pid when there is none) under `process.kill(pid, 0)`, the channel the socket.
   */
  private serverLiveness(): { channel: 'ipc' | 'tcp' | 'none'; processAlive: boolean; channelConnected: boolean } {
    const server = this.serverProcess
    if (server) {
      return { channel: 'ipc', processAlive: this.isServerProcessRunning(server), channelConnected: server.connected === true }
    }
    const socket = this.tcpSocket
    if (socket) {
      const pid = this.tcpServerPidNow()
      return {
        channel: 'tcp',
        processAlive: pid !== null && pid !== process.pid && this.watchdog.isProcessAlive(pid),
        channelConnected: !socket.destroyed,
      }
    }
    return { channel: 'none', processAlive: false, channelConnected: false }
  }

  /** T0857: the TCP-connected server's pid — the pid file first, then what its hello-ok said. */
  private tcpServerPidNow(): number | null {
    let fromFile: number | null = null
    try { fromFile = this.deps.dataDir ? readPidFile(this.deps.dataDir) : null } catch { fromFile = null }
    if (isValidPid(fromFile)) return fromFile
    return isValidPid(this.tcpServerPid) ? this.tcpServerPid : null
  }

  private isServerProcessRunning(server: ChildProcess): boolean {
    if (server.exitCode != null || server.signalCode != null) return false
    return isValidPid(server.pid) && this.watchdog.isProcessAlive(server.pid)
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
  }

  /**
   * T0150 (BUG-035): mark PtyManager as intentionally shutting down so the
   * heartbeat watchdog skips re-fork on the upcoming TCP close / IPC exit.
   *
   * Called by main.ts `stopTerminalServerGracefully()` BEFORE any kill action.
   * Idempotent. The flag is never reset because the process is about to exit.
   */
  beginShutdown(): void {
    if (this.isShuttingDown) return
    this.isShuttingDown = true
    // Also stop the heartbeat timer so the next tick cannot race with shutdown.
    this.stopHeartbeat()
    logger.log('[PtyManager] beginShutdown() — watchdog disarmed')
  }

  /**
   * Attempt to recover from Terminal Server death: re-fork + rebuild all PTYs (T0112).
   * T0704 (BUG-171): the old server is cut off and ended before the re-fork — its listeners
   * detached, IPC disconnected, messages of its generation dropped, its process tree killed if it
   * still runs. Left alive it reported the exits of the PTYs killed below under the rebuilt ids
   * (`$` + `[Process exited with code 1]`) and removed their rows from the shared registry.
   */
  private async handleServerDeath(reason: ServerDeathReason = 'unspecified'): Promise<void> {
    // T0150 (BUG-035): defense-in-depth guard at the recovery entry. All four
    // call sites already check isShuttingDown, but if a future caller forgets,
    // this prevents the orphan re-fork regression from coming back.
    if (this.isShuttingDown) {
      logger.log('[PtyManager] handleServerDeath called during shutdown — skip re-fork')
      return
    }
    if (this.isRecovering) return
    this.isRecovering = true
    try {
      logger.error(`[PtyManager] Terminal Server died — attempting recovery... (reason=${reason})`)
      // T0704: from here on nothing the old server sends is handled (BUG-244 / T1006: shared with the fresh start)
      const oldServer = this.cutOffServer()

      // Notify renderer: server is recovering
      this.broadcast('terminal-server:status', 'recovering')

      // T0576: none of the server's PTYs survives; the rebuild below spawns new ones
      this.notifySurvivingPtys([])
      // T0766 (PLAN-055 B1): which agent tabs this interrupts — 🔴 before clearAll drops their
      // `agentStarted` / claude session id
      try {
        this.deps.onAgentsInterrupted?.(this.collectInterruptedAgentSources())
      } catch (e) {
        logger.warn('[PtyManager] onAgentsInterrupted listener failed:', e)
      }
      // T0590: the rebuilt shells run no claude yet (T0600: nor `agentStarted`; T0621: nor codex)
      this.blockedTracker.clearAll('Terminal Server recovery')
      this.codexStates.dispose()
      this.agyTurnMessages.dispose() // T0993
      // T0910: no hook report survives; a declared Tower's status changes (and nobody waits on a dead one)
      for (const id of [...this.instances.keys()]) {
        this.wakeHookReportWaiters(id)
        this.refreshHooksStatus(id)
      }
      // T0607: the rebuilt shells run none of the agents that asked
      try {
        this.deps.onServerRecovery?.()
      } catch (e) {
        logger.warn('[PtyManager] onServerRecovery listener failed:', e)
      }

      // T0113: Kill orphan PTY processes from registry before re-forking
      // T0704: the old server first (it would report their exits / rewrite the registry), then
      // every PTY tree the registry lists, tree before shell (T0540 order); all done before the
      // re-fork, whose server writes a new registry into the same file
      try {
        const userDataPath = this.deps.dataDir
        const registry = readRegistry(userDataPath)
        await this.endReplacedServer(oldServer, registry?.serverPid)
        if (registry?.ptys.length) {
          await killOrphanPtyProcesses(registry.ptys.map(entry => entry.pid), this.watchdog)
          logger.log(`[PtyManager] Killed ${registry.ptys.length} orphan PTY(s) from registry`)
        }
        clearRegistry(userDataPath)
      } catch (e) {
        logger.warn('[PtyManager] Failed to clean orphan PTYs from registry:', e)
      }

      // Request main.ts to re-fork a new server
      const newServer = this.onRequestNewServer ? await this.onRequestNewServer() : null
      if (!newServer) {
        logger.error('[PtyManager] re-fork failed or no callback — Terminal Server unavailable')
        this.broadcast('terminal-server:status', 'failed')
        return
      }

      // setServerProcess also starts a new heartbeat
      this.setServerProcess(newServer)

      // Rebuild all PTYs that were running before the crash.
      // T0525 (BUG-131): with the same env a first pty:create builds (before it: none, so the
      // PTY got the new server's inherited env — BAT_* missing or stale, customEnv gone).
      // Helper values are the current ones; customEnv / workspace / preset are the recorded ones.
      const oldInstances = new Map(this.instances)
      this.instances.clear()
      for (const [id, inst] of oldInstances) {
        // T0704: a PTY spawned directly while no server was connected (a create during the
        // recovery) keeps its own process; rebuilding it on the server would orphan that shell
        if (inst.process) {
          logger.log(`[PtyManager] recovery: PTY ${id} runs directly (created during the recovery) — not rebuilt`)
          this.instances.set(id, inst)
          continue
        }
        const shell = inst.shell || this.getDefaultShell()
        const args = inst.shellArgs || []
        // BUG-263 / T1068: + the CT dispatch flags restored onto a reattached Worker (none → as before)
        const customEnv = this.respawnCustomEnv(inst) ?? {}
        const env = this.buildPtyEnv(
          id,
          { customEnv, workspaceId: inst.workspaceId, agentPreset: inst.agentPreset, ...(inst.helperRole ? { helperRole: inst.helperRole } : {}) },
          this.helperEnvFor(id, customEnv, inst.helperRole),
        )
        this.sendToServer({
          type: 'pty:create',
          id,
          shell,
          args,
          cwd: inst.cwd,
          cols: 120,
          rows: 30,
          env,
        })
        // T0949: the rebuilt shell is another process — its pid comes with its `pty:created`
        // BUG-259 / T1067: a new shell — no longer the reattached PTY (its saved launch fields no longer apply)
        this.instances.set(id, { ...inst, process: null, pid: undefined, reattached: undefined })
        this.launchPromptTurns.delete(id) // T0978: a new shell with no launch command — no launch-prompt turn
        if (inst.role) this.notifyTowerRoleChange(id)
      }

      // Notify renderer: recovery complete
      this.broadcast('terminal-server:status', 'recovered')
      logger.log('[PtyManager] Terminal Server recovery complete')
    } finally {
      this.isRecovering = false
    }
  }

  /**
   * T0704: the connection part of a recovery, in this order — heartbeat stopped, `serverGeneration`
   * bumped (a listener of the old server drops its messages), the old server's self-exited ids
   * forgotten (T0983), fork IPC detached, TCP socket destroyed. Returns the fork IPC server (null
   * in TCP mode). BUG-244 / T1006: also the first step of `releaseServerForFreshStart`.
   */
  private cutOffServer(): ChildProcess | null {
    this.stopHeartbeat()
    this.serverGeneration++
    // T0983: the self-exited PTYs the old server kept end with it
    this.serverExitedIds.clear()
    const oldServer = this.serverProcess
    this.detachServer()
    this.serverProcess = null
    // the socket's `close` listener checks `this.tcpSocket === socket` (asynchronous, after this), so no tcp-close recovery
    if (this.tcpSocket && !this.tcpSocket.destroyed) {
      this.tcpSocket.destroy()
      this.tcpSocket = null
    }
    this.tcpServerPid = null
    return oldServer
  }

  /**
   * BUG-244 / T1006: the Recovery "fresh start" is about to end the Terminal Server this manager is connected to
   * (fork IPC, or TCP after a reconnect) with `server:shutdown` — View→Reload kept the connection. Its IPC `exit` /
   * TCP `close` then must not count as a crash: before T1006 `handleServerDeath` re-forked a server and rebuilt the
   * PTYs on it while main.ts forked another one, so the tabs wrote to a server without their shells.
   * Cut off like a recovery (`cutOffServer`) — no re-fork, no rebuild. Each PTY of that server ends here as an
   * exit does inside the manager (exit record, capability, held notifications…, `onPtyExit`) without `pty:exit`
   * to the renderer, whose creates are held until the new server runs (main.ts); a PTY spawned directly keeps its
   * process. 🔴 Called only by the fresh start (main.ts): a real crash never goes through here, so it still recovers.
   * Returns the pid of the server that was connected (to wait for its exit), or null when none was.
   */
  releaseServerForFreshStart(): { channel: 'ipc' | 'tcp'; pid: number | null } | null {
    const channel = this.serverProcess ? 'ipc' : this.tcpSocket ? 'tcp' : null
    if (!channel) return null
    const pid = channel === 'ipc'
      ? (isValidPid(this.serverProcess?.pid) ? this.serverProcess!.pid! : null)
      : this.tcpServerPidNow()
    this.cutOffServer()
    this.notifySurvivingPtys([]) // T0576: none of its PTYs survives
    try {
      this.deps.onServerRecovery?.() // T0607: the agents that asked are gone
    } catch (e) {
      logger.warn('[PtyManager] onServerRecovery listener failed:', e)
    }
    const ended: string[] = []
    for (const [id, inst] of [...this.instances]) {
      if (inst.process) continue // spawned directly (no server at the time): not on that server
      this.recordExit(id)
      this.instances.delete(id)
      this.replayBuffers.delete(id)
      this.clearActivity(id)
      this.notifyPtyExit(id)
      ended.push(id)
    }
    logger.log(`[PtyManager] fresh start: released the Terminal Server (${channel}, pid ${pid ?? 'unknown'}) — its exit is not a crash; ${ended.length} PTY(s) end with it${ended.length ? ` [${ended.join(', ')}]` : ''}`)
    return { channel, pid }
  }

  /**
   * T0704: cut the fork IPC server off — our `message` / `exit` listeners removed, the IPC
   * channel closed (the server then cannot send to us at all). Other listeners (main.ts) stay.
   */
  private detachServer(): void {
    const attached = this.serverListeners
    this.serverListeners = null
    if (!attached) return
    const { server, onMessage, onExit } = attached
    server.removeListener('message', onMessage)
    server.removeListener('exit', onExit)
    try {
      if (server.connected && typeof server.disconnect === 'function') server.disconnect()
    } catch (e) {
      logger.warn('[PtyManager] recovery: disconnecting the old Terminal Server failed:', e)
    }
  }

  /**
   * T0704: end the Terminal Server a recovery replaces, when it still runs, with its process tree
   * (Windows: T0540 `killProcessTree`; its PTYs' conhosts and shells go with it). Never a graceful
   * stop: its SIGTERM handler / `server:shutdown` remove the pid / port / registry files, which by
   * then belong to the re-forked server. Fork IPC: the ChildProcess says whether it still runs (its
   * pid cannot be reused before that). TCP (BAT reopened, no ChildProcess): the registry's
   * `serverPid`, if that process exists.
   */
  private async endReplacedServer(server: ChildProcess | null, registryServerPid: number | undefined): Promise<void> {
    let pid: number | null = null
    if (server) {
      if (this.isServerProcessRunning(server)) pid = server.pid!
    } else if (isValidPid(registryServerPid) && registryServerPid !== process.pid && this.watchdog.isProcessAlive(registryServerPid)) {
      pid = registryServerPid
    }
    if (pid === null) {
      logger.log('[PtyManager] recovery: old Terminal Server process already gone')
      return
    }
    let tree: KillTreeResult = 'not-windows'
    if (this.watchdog.platform === 'win32') {
      try { tree = await this.watchdog.killTree(pid) } catch { tree = 'failed' }
    }
    let signal = 'none'
    if (tree !== 'killed') {
      try {
        this.watchdog.kill(pid, 'SIGKILL')
        signal = 'SIGKILL'
      } catch {
        signal = 'failed (already gone?)'
      }
    }
    logger.log(`[PtyManager] recovery: ended the old Terminal Server pid=${pid} (tree=${tree}, signal=${signal})`)
  }

  dispose(): void {
    this.stopHeartbeat()  // T0112: stop heartbeat before cleanup
    for (const id of [...this.launchInputHolds.keys()]) this.endLaunchHold(id) // T0951: no timer outlives the manager
    if (this.useServer) {
      // Don't kill server PTYs — Terminal Server survives BAT restarts (T0108 reconnection).
      // Only clean up any direct (non-proxy) fallback instances that have a live process.
      for (const [, inst] of this.instances) {
        if (inst.process) {
          try {
            if (inst.usePty) inst.process.kill()
            else (inst.process as ChildProcess).kill()
          } catch { /* already gone */ }
        }
      }
      // T0149 (BUG-034 bonus): destroy the TCP socket so the event loop can exit.
      // A refed TCP socket keeps main's event loop alive, which on Windows leaves
      // the crashpad-handler and main process lingering after quit.
      try {
        if (this.tcpSocket && !this.tcpSocket.destroyed) {
          this.tcpSocket.destroy()
        }
      } catch { /* best-effort */ }
      this.tcpSocket = null
      this.tcpServerPid = null
      this.serverProcess = null
      this.instances.clear()
      this.replayBuffers.clear()
      this.lastOutputAt.clear()
      this.lastUserInputAt.clear()
      this.blockedTracker.dispose()
      this.launchSuspect.dispose()
      this.codexStates.dispose()
      this.agyTurnMessages.dispose() // T0993
      return
    }
    for (const [id] of this.instances) {
      this.kill(id)
    }
  }
}
