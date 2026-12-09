// BUG-119 / T0480: must stay the first import — it fixes userData (setName + runtime +
// migration + setPath) before any other module body runs. See app-paths-bootstrap.ts.
import { migrationReport, resolvedUserData, runtimeId } from './app-paths-bootstrap'
import { app, BrowserWindow, ipcMain, dialog, shell, Menu, Tray, powerMonitor, clipboard, ClipboardItem, nativeImage, crashReporter, Notification } from 'electron'
import path from 'path'
import { pathToFileURL } from 'url'
import * as fs from 'fs/promises'
import * as fsSync from 'fs'
import { spawnSync, fork, spawn, execFile as execFileCb } from 'child_process'
import { installChildProcessFdGuard, runWithoutCrashpadClient } from './child-process-fd-guard'
import { defaultAppImageKeepaliveDeps, findAppImageKeepaliveFd, planTerminalServerFork } from './appimage-keepalive'
import { holderSpawnSpec, ptyHolderLogLine, resolvePtyHolder, terminalServerForkOptions } from './pty-holder'
import { createWinStdioInheritGuard, winStdioInheritAddonCandidates } from './win-stdio-inherit'
import { DetachedTerminalOwners, saveDetachedWorkspaceTerminals, saveWindowWorkspaces, WindowRegistry, workspaceTerminals, type WorkspaceSavePayload } from './window-registry'
import { createRendererFlusher, DETACHED_CLOSE_FLUSH_TIMEOUT_MS, DetachedTeardowns, flushBeforeClose, QUIT_FLUSH_TIMEOUT_MS, type CloseGuard } from './renderer-flush'
import { openSettingsInWindow, pickSettingsWindow, type OpenSettingsInParentResult } from './detached-open-settings'
import { createAgentPromptCommandBuilder, normalizeAgentAlias } from './terminal-command-handlers'
import { createBatMcpLaunchArgs, registerBatMcpHandlers, type BatMcpHost } from './bat-mcp-launch'
import { createCodexNoDaemonSupportCheck, createCodexOscVersionCheck } from './codex-osc-version'
import { createAgyOscVersionCheck } from './agy-osc-version'
import { bundledAgyPluginDir, createAgyPluginInstaller, handleAgyPluginInstall } from './agy-plugin-install'
import { AGY_PLUGIN_INSTALL_CHANNEL } from '../src/types/agy-plugin-install'
import { createCodexSkillNameResolver } from './ct-install-detect'
import { createClaudeNameSupportCheck } from './claude-version-check'
import { CLAUDE_SESSION_STORE_FILE, ClaudeSessionPersistence, claudeSessionNameRecords, readClaudeSessionStore } from './claude-session-name-record'
import { ROLE_CHANGED_CHANNEL, TOWER_ROLE_STORE_FILE, TowerRolePersistence, sendTowerRoleChanges } from './terminal-role'
import { WORKER_LAUNCH_STORE_FILE, WorkerLaunchPersistence } from './worker-launch-persistence'
import { InterruptedAgentsStore, buildInterruptedAgentSnapshot, resumeInterruptedDispatchAgent } from './interrupted-agents'
import { LAST_RUN_VERSION_FILE, UpgradeInterruptionCheck, decideHolderReattach, shouldReplaceIdleServer } from './upgrade-interruption'
import { SESSION_END_RECORD_FILE, SessionEndRecorder, bootTimeFromUptime, readServerStartedAt, takeSessionEndRecord, writeSessionEndRecord } from './session-end-record'
import * as os from 'os'
import { INSTALLER_QUIT_RECORD_FILE, InstallerQuitController, defaultEndAgentProcessesDeps, endInstallDirAgentProcesses, isInstallerQuitRequest, isKeptHolderHello, isUninstallQuitRequest, ptyRootsOf, queryKeptHolder, runInstallerQuitWithoutApp, takeInstallerQuitRecord, writeInstallerQuitRecord, type InstallerQuitHolderRecord, type PtyRoot } from './installer-quit-request'
import { detectShellFamily } from '../src/utils/shell-quote'
import { checkDispatchCwd, findWorkspaceAgentSettings, resolveDispatchWorkspaceFromEntries, type DispatchWorkspaceRequest, type DispatchWorkspaceResolution } from './dispatch-workspace'
import { createTerminalWindowEmit, registerTerminalHandlers } from './handlers/terminal'
import { capabilityOrSavedTabOwnership, WorkerCloseScheduler } from './close-worker'
import { registerTerminalQueryHandlers, savedTabsFromRegistry, workspaceNameFromRegistry, type TerminalQueryHandlers } from './terminal-query-handlers'
import { registerWorktreeStatusHandler } from './worktree-status-handlers'
import { registerReportHookHandler } from './terminal-blocked-state'
import { registerTowerQuestionHandlers, type TowerQuestionHandlers } from './tower-questions'
import { registerAttentionSnapshotHandler, TerminalAttentionNotifier } from './terminal-attention'
import { registerTowerCardHandlers, TowerCardStore } from './tower-cards'
import { mirrorToBatScripts } from './remote/remote-logger'
import { rotateBatScriptsLog } from './bat-scripts-log-rotation'
import { CtWorktreeService } from './ct-worktree'
import { UsageLimitContinueScheduler } from './usage-limit-continue'
import { NOTIFY_HOLD_CHANGED_CHANNEL, NOTIFY_HOLD_REMINDER_CHANNEL, NotifyHoldController, registerNotifyHoldHandlers, registerTowerInboxAnswerHandler, registerTowerInboxMenuHintHandler } from './notify-hold'
import { registerTowerNewConversationHandlers, TowerNewConversationController } from './tower-new-conversation'
import { normalizeTowerAutoNewConversationConfig } from '../src/types/tower-new-conversation'
import { normalizeUsageLimitConfig } from '../src/lib/usage-limit'
import { bringWindowToFront, planDeletedProfileWindows } from '../src/lib/profile-window-front'
import { DETACHED_WAITING_MAX_ID, sanitizeDetachedWaitingReport } from '../src/lib/terminal-attention'
import { trayWindowLabels } from '../src/lib/tray-window-labels'
import { WizardOperationRegistry } from '../src/components/setup-wizard/wizard-operation-registry'
import { savedWorkerOwnership, withSavedWorkerOwnership } from './worker-ownership'
import { registerPtyHandlers } from './handlers/pty'
import { registerClaudeHandlers } from './handlers/claude'
import { registerGitHandlers } from './handlers/git'
import { registerFsHandlers } from './handlers/fs'
import { registerCtConfigHandlers } from './handlers/ct-config'
import { registerUploadHandlers } from './handlers/uploads'
import { UploadStaging } from './upload-staging'
import { UPLOAD_CLIENT_PROGRESS_CHANNEL, UploadClient, UploadNotConnectedError, type UploadClientRoute } from './upload-client'
import { detectRemoteToolsForProfile, registerRemoteToolsHandlers, runRemoteToolsDetect } from './handlers/remote-tools'
import { createRemoteToolInstallIpc, PendingRemoteToolInstalls } from '../src/lib/remote-tools/install-request'
import type { WorkspaceAgentLaunchFields } from '../src/lib/agent-launch-settings'

import { endEarlyCrashCapture, handOffEarlyCrashCapture } from './early-crash-log'

// The macOS PATH fix for GUI-launched apps lives in early-path-fix.ts and runs from
// app-paths-bootstrap (T0485): code written here runs after every imported module body.

// Hide the console window on Windows.
// electron.exe is a console-subsystem app, so Windows allocates a visible
// console window. We call ShowWindow(GetConsoleWindow(), SW_HIDE) via
// PowerShell P/Invoke to hide it. This only affects dev mode — the packaged
// app uses the GUI subsystem and has no console.
if (process.platform === 'win32') {
  try {
    spawnSync('powershell', [
      '-NoProfile', '-NonInteractive', '-Command',
      "Add-Type -N W -M '[DllImport(\"user32.dll\")]public static extern bool ShowWindow(IntPtr h,int s);[DllImport(\"kernel32.dll\")]public static extern IntPtr GetConsoleWindow();' -Pa;[W]::ShowWindow([W]::GetConsoleWindow(),0)"
    ], { windowsHide: true, timeout: 5000, stdio: 'ignore' })
  } catch { /* ignore — console stays visible */ }
}

import { PtyManager, createWindowBroadcastEmit, killOrphanPtyProcesses, type PtyManagerDeps } from './pty-manager'
import { configureRuntimeRouter, getRuntimeSettingsSnapshot, resolveClaudeRuntime } from './claude-runtime-router'
import { ClaudeAgentManager, createElectronClaudeEmit, createElectronNotifier, type ClaudeAgentManagerDeps } from './claude-agent-manager'
import { PickedWorkerAlertSounds, readWorkerAlertSound, workerAlertSoundExtension, WORKER_ALERT_PICKED_FILE } from './worker-alert-sound'
import { WORKER_ALERT_SOUND_EXTENSIONS } from '../src/lib/worker-alerts'
import { CodexAgentManager } from './codex-agent-manager'
import { checkForUpdates, parseUpdateSettings, StartupUpdateCheck, type UpdateCheckOutcome, type UpdateCheckResult, type UpdateSettings } from './update-checker'
import { appMenuHideItems } from './app-menu-hide'
import { CLIPBOARD_IMAGE_EARLY_REFUSE_BYTES, clipboardImageToDataUrl, hasClipboardImage, readClipboardPng, readSelectedAttachments, type ReadClipboardPngOptions } from './image-attachments'
import { readClipboardFilePaths } from './clipboard-file-paths'
import { snippetDb, CreateSnippetInput } from './snippet-db'
import { ProfileManager, type ProfileEntry, type ProfileSnapshot } from './profile-manager'
import { registerHandler, invokeHandler } from './remote/handler-registry'
import { broadcastHub } from './remote/broadcast-hub'
import { PROXIED_CHANNELS } from './remote/protocol'
import { ALWAYS_LOCAL_CHANNELS } from './remote/headless-channel-status'
import { createPtyUploadDisposer, isHeadlessScrubbedEnvKey } from './remote/headless-entry'
import { claudeSessionEnvDropLine, isClaudeSessionIdentityEnvKey, withoutClaudeSessionIdentityEnv } from './claude-session-env'
import { RemoteServer } from './remote/remote-server'
import {
  buildLocalHelperEnv,
  HELPER_CAPABILITY_STORE_FILE,
  HelperCapabilityRegistry,
  LOCAL_HELPER_CHANNEL_ROLES,
  restoreHelperCapabilitiesFromStore,
  writeHelperCapabilityStore,
} from './remote/helper-capability'
import { RemoteClient, collectWorkspaceRoots, shouldSyncWorkspaceRoots } from './remote/remote-client'
import { clientPathTranslatorForProfile, IdentityTranslator, resolveClientPaths, type PathTranslator } from './remote/path-translator'
import { describeSameTargetWarning, detachedSenderRouteIdentity, formatRemoteNotConnectedError, planProfileConnectionSnapshots, planProfileProxiedInvokeRoute, planProfileStatusPushes, REMOTE_CLIENT_STATUS_CHANGED_CHANNEL, REMOTE_INVOKE_REFUSED_CHANNEL, REMOTE_PROFILE_CONNECTIONS_CHANGED_CHANNEL, REMOTE_NOT_CONNECTED, resolveDetachedProfileBinding, senderBindingProfileId, shouldDropProfileConnectionOnUpdate, type DetachedWindowRecord, type SenderProfileBinding } from './remote/remote-connect-plan'
import { collectProfileWindows, DISCONNECT_ALL_TIMEOUT_MS, IDLE_GRACE_MS, RemoteConnectionRegistry, settleWithin } from './remote/remote-connection-registry'
import {
  classifyConnectFailure,
  classifyInvokeFailure,
  describeRemoteProfileFailure,
  type RemoteProfileFailure,
} from './remote/remote-profile-error'
import { getConnectionInfo } from './remote/tunnel-manager'
import { closeAllSshWizardTunnels, registerSshSetupHandlers } from './remote/ssh-setup-handlers'
import { logger, type LogLevel } from './logger'
import { createGpuStatusLog, decideSkiaGraphite, formatSkiaGraphiteDecision, GPU_BASELINE_FALLBACK_MS, summarizeGpuInfo } from './gpu-status-log'
import { takeLinuxSandboxStart } from './linux-sandbox-fallback'
import { describeMigrationReport } from './userdata-migration'
import { isServerRunning, readPidFile, readPortFile, readTokenFile, removePidFile, removePortFile, removeTokenFile } from './terminal-server/pid-manager'
import { createLineParser, openHelloConnection, shutdownLines, type HelloFailure, type HelloOk, type ServerResponse } from './terminal-server/protocol'
import { readRegistry, clearRegistry } from './terminal-server/pty-registry'
import { agentRegistry } from './agent-runtime/agent-registry'
import { getWindowsElevation } from './windows-elevation'
import { installNavigationGuards } from './navigation-guard'
import { buildExecutableConfirmDialog, EXECUTABLE_CONFIRM_OPEN_INDEX, handleOpenExternal, handleOpenPath } from './open-external-guard'
import type { CustomCliDefinition } from './agent-runtime/types'
import { registerVoiceHandlers } from './voice-handler'
import { startVoiceAvailabilityCheck } from './voice-availability'
import { registerLinuxFontCheckHandlers, startLinuxFontCheck } from './linux-font-check'
import {
  logDrift as ctDriftLog,
  readRecentDrift as ctDriftReadRecent,
  type DriftEntry as CtDriftEntry,
} from './ct-drift-telemetry'
import type { ParseWarning as CtParseWarning } from '../src/utils/ct-frontmatter'
import * as dockerDetect from './docker-detect'
import * as dockerLifecycle from './docker-lifecycle'
import * as dockerBundleVolume from './docker-bundle-volume'
import * as dockerValidate from './docker-validate'
import * as wslDetect from './wsl-detect'
import { detectWslFacts, summarizeWslFacts } from './wsl-facts'
import { WslEnvApplier } from './wsl-env-apply'
import * as wslSystemd from './wsl-systemd'
import { WslKeepAlive, keepAliveProfileDistros } from './wsl-keepalive'
import { createWslFolderDefaultResolver, wslDistroForFolderDialog } from './wsl-workspace-folder'
import { fetchTlsFingerprint, type FetchFingerprintResult } from './tls-fingerprint'
import {
  isPathAllowed,
  rebuildWorkspaceAllowlist,
} from './path-guard'
import * as net from 'net'

// Startup timing — capture module load time before anything else
const _processStart = Number(process.env._BAT_T0 || Date.now())
console.log(`[startup] main.ts module loaded: +${Date.now() - _processStart}ms from process start`)

// Global error handlers — prevent silent crashes in main process.
// Before this point, app-paths-bootstrap's early capture (early-crash-log.ts, T0485)
// writes crashes to the disk log; it stops its monitor here so nothing is logged twice.
process.on('uncaughtException', (error: NodeJS.ErrnoException) => {
  // EPIPE errors are expected when writing to pipes of killed subprocesses (e.g. Claude agent)
  // They are harmless and should not pollute logs.
  if (error.code === 'EPIPE') return
  logger.error(`[CRASH] uncaughtException: ${error.stack || error.message}`)
})
process.on('unhandledRejection', (reason) => {
  logger.error(`[CRASH] unhandledRejection: ${reason instanceof Error ? reason.stack || reason.message : String(reason)}`)
})
handOffEarlyCrashCapture()

// BUG-206 / BUG-207 / T0807: Linux only — every child_process child of this process keeps only its
// stdio fds (no Chromium descriptors; no pty master when PtyManager runs in direct mode). Installed
// before anything below spawns. T0816: the Terminal Server fork is guarded too (forkTerminalServer).
installChildProcessFdGuard({ log: line => logger.log(line) })

// GPU disk cache: set dedicated path to avoid "Unable to move the cache" errors on Windows.
// These errors block GPU compositing and can add seconds to first paint.
app.commandLine.appendSwitch('gpu-disk-cache-dir', path.join(app.getPath('temp'), 'bat-gpu-cache'))
// Disable GPU shader disk cache (another source of "Unable to create cache" errors)
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')

// Disable Service Workers — we don't use them, and a corrupted SW database
// causes Chromium to block the renderer for 4+ seconds on Windows during I/O recovery.
app.commandLine.appendSwitch('disable-features', 'ServiceWorker')

// T0669 / BUG-164: macOS — Skia Graphite's CHECK (kOutOfOrderRecording) kills the GPU process in
// Electron 41; use Ganesh instead. Its own switch: a second `disable-features` would replace the
// one above. `BAT_SKIA_GRAPHITE=1` keeps Graphite; Windows / Linux get no switch.
const skiaGraphite = decideSkiaGraphite(process.platform, process.env)
if (skiaGraphite.disable) app.commandLine.appendSwitch('disable-skia-graphite')
logger.log(formatSkiaGraphiteDecision(skiaGraphite, process.platform))

// BUG-202 / T0799: the Linux AppImage launcher (scripts/appimage-sandbox-launcher.cjs) may have added
// --no-sandbox before Electron started; log which case this is and drop its marker from process.env.
const linuxSandboxStart = takeLinuxSandboxStart(process.platform, process.env, app.commandLine.hasSwitch('no-sandbox'))
if (linuxSandboxStart?.state === 'auto-disabled') logger.warn(linuxSandboxStart.line)
else if (linuxSandboxStart) logger.info(linuxSandboxStart.line)

// App name, --runtime=N / BAT_RUNTIME=N and the userData directory are resolved in
// app-paths-bootstrap (first import). Each runtime gets its own userData and single-instance lock.
if (runtimeId) {
  console.log(`[runtime] BAT_RUNTIME=${runtimeId}, userData=${resolvedUserData}`)
} else {
  console.log(`[runtime] default instance, userData=${resolvedUserData}`)
}

// PLAN-036 T0389: claude-runtime-router no longer imports electron — wire the
// settings directory (userData) and embedded install layout from the host.
configureRuntimeRouter({
  getDataDir: () => app.getPath('userData'),
  getEmbeddedLayout: () => app.isPackaged
    ? { kind: 'electron-packaged', resourcesPath: process.resourcesPath }
    : { kind: 'node-modules' },
})

// Set AppUserModelId for Windows taskbar pinning (must be before app.whenReady)
if (process.platform === 'win32') {
  const appModelId = runtimeId
    ? `org.tonyq.better-agent-terminal.runtime-${runtimeId}`
    : 'org.tonyq.better-agent-terminal'
  app.setAppUserModelId(appModelId)

  // Fix Start Menu shortcut AppUserModelId for Windows notifications (issue #77).
  // NSIS installer may not embed the AppUserModelId into the .lnk, causing Windows
  // to silently drop all toast notifications. Patch it at startup if needed.
  if (!runtimeId) {
    try {
      const shortcutPath = path.join(
        app.getPath('appData'),
        'Microsoft', 'Windows', 'Start Menu', 'Programs', 'BetterAgentTerminal.lnk'
      )
      if (fsSync.existsSync(shortcutPath)) {
        const shortcut = shell.readShortcutLink(shortcutPath)
        if (shortcut.appUserModelId !== appModelId) {
          shell.writeShortcutLink(shortcutPath, 'update', { target: shortcut.target, appUserModelId: appModelId })
        }
      }
    } catch { /* non-critical — notification may not work but app still runs */ }
  }
}

// Single instance lock — if a second instance is launched, focus existing and open new window
// Each --runtime=N has its own lock (via separate userData path)
const gotTheLock = app.requestSingleInstanceLock()
if (!gotTheLock) {
  // Another instance with the same runtime is already running
  // (T0823: an installer's `--installer-quit-request` reaches it as `second-instance` argv)
  // BUG-210 / T0825: this alone does not stop whenReady — its callback returns at once for this instance.
  app.quit()
}

/**
 * PLAN-063 子項 3 / T0823: started by the NSIS installer with `--installer-quit-request` while no BAT
 * window process holds the lock — at most a Terminal Server the user kept runs. This process records
 * that server's PTYs, asks it to shut down (TCP `server:shutdown`), and exits; it never opens a window
 * (whenReady returns at once, see `installerQuitWithoutApp`). electron/installer-quit-request.ts.
 */
const installerQuitRequestProcess = isInstallerQuitRequest(process.argv) || isUninstallQuitRequest(process.argv)
// BUG-261 / T1045: neither is a normal startup. Its debug log (opened by app-paths-bootstrap before the lock was
// known, T0485) is renamed `debug-<stamp>.<role>.log`, so the startup retention does not count it among the normal
// startups' logs (electron/logger.ts LOG_RETENTION). Only the file name changes; what it logs is unchanged.
if (!gotTheLock || installerQuitRequestProcess) logger.markAuxiliaryInstance(installerQuitRequestProcess ? 'installer-quit' : 'second-instance')
// T0823 measured: a second instance's app.quit() (above) still lets whenReady run; once the running BAT has
// quit (released the lock and stopped its Terminal Server) that startup would take the record and fork a new
// server. So every request process returns from whenReady, with or without the lock.
const installerQuitWithoutApp = gotTheLock && installerQuitRequestProcess
if (installerQuitWithoutApp) {
  const userDataPath = app.getPath('userData')
  void runInstallerQuitWithoutApp({
    version: app.getVersion(),
    serverRunning: () => isServerRunning(userDataPath),
    registryPtys: () => readRegistry(userDataPath)?.ptys ?? [],
    storedClaudeSessions: () => {
      const stored = readClaudeSessionStore(path.join(userDataPath, CLAUDE_SESSION_STORE_FILE))
      return stored.status === 'ok' ? stored.sessions : []
    },
    writeRecord: record => writeInstallerQuitRecord(path.join(userDataPath, INSTALLER_QUIT_RECORD_FILE), record),
    sendShutdown: async () => {
      const port = readPortFile(userDataPath)
      if (!port) return false
      // T0857: with the token of bat-pty-server.token (a v1 server refuses a shutdown without it)
      await sendShutdownToServer(port, readTokenFile(userDataPath))
      return true
    },
    waitForServerExit: timeoutMs => waitForTerminalServerExit(userDataPath, timeoutMs),
    logger,
    // T0860: upgrade → keep a PTY holder (24 h idle, end the tabs' agents under the install dir); uninstall → stop it
    ...installerQuitHolderDepsWithoutApp(userDataPath),
  }).finally(() => app.exit(0))
}

/**
 * PLAN-065 W4 / T0860: the request process's holder steps (electron/installer-quit-request.ts). Windows only
 * (the holder exists only there); `--uninstall-quit-request` = a real uninstall → stop, force if needed.
 */
function installerQuitHolderDepsWithoutApp(userDataPath: string) {
  const kind = isUninstallQuitRequest(process.argv) ? 'uninstall' as const : 'upgrade' as const
  if (process.platform !== 'win32') return { kind }
  const installDir = path.dirname(process.execPath)
  return {
    kind,
    writeHolderRecord: (record: InstallerQuitHolderRecord) => writeInstallerQuitRecord(path.join(userDataPath, INSTALLER_QUIT_RECORD_FILE), record),
    keptHolder: async () => {
      const found = await queryKeptHolder({ port: readPortFile(userDataPath), token: readTokenFile(userDataPath), installDir })
      return found.holder ? { pid: found.pid, extension: found.extension } : null
    },
    endAgentProcesses: (roots: readonly PtyRoot[]) => endInstallDirAgentProcesses(roots, installDir, defaultEndAgentProcessesDeps(logger)),
    forceStopServer: () => forceStopTerminalServer(userDataPath),
  }
}

/**
 * T0860, a real uninstall whose Terminal Server did not stop on `server:shutdown`: its PTY trees first (T0540
 * order, `killOrphanPtyProcesses`), then the server pid from the pid file (`taskkill /F /T`), then its files.
 */
async function forceStopTerminalServer(userDataPath: string): Promise<boolean> {
  const registry = readRegistry(userDataPath)
  if (registry?.ptys.length) await killOrphanPtyProcesses(registry.ptys.map(entry => entry.pid))
  const pid = readPidFile(userDataPath)
  if (pid !== null && isServerRunning(userDataPath)) {
    await new Promise<void>((resolve) => {
      try {
        execFileCb('taskkill', ['/F', '/T', '/PID', String(pid)], { timeout: 5000, windowsHide: true }, () => resolve())
      } catch {
        resolve()
      }
    })
  }
  const gone = await waitForTerminalServerExit(userDataPath, 2000)
  if (gone) {
    clearRegistry(userDataPath)
    removePidFile(userDataPath)
    removePortFile(userDataPath)
    removeTokenFile(userDataPath)
  }
  return gone
}

const windowMap = new Map<string, BrowserWindow>() // windowId → BrowserWindow

// Terminal Server (PLAN-008 Phase 2) — independent process managing PTYs
// Started once at app launch; intentionally outlives the BAT main process.
// IPC reference is kept so PtyManager can proxy PTY operations to the server.
let _terminalServerStarted = false
let _terminalServerProcess: import('child_process').ChildProcess | null = null
// T0110: Stores pending recovery state when BAT restarts and finds live PTYs
// BUG-244 / T1006: + the pid of that server (pid file when the prompt was set up), the one a fresh start waits for
let pendingRecovery: { port: number; ptyCount: number; serverPid: number | null } | null = null
// PLAN-063 / T0821: the first start after an upgrade (version changed + orphan PTYs) — created in whenReady
let upgradeInterruptionCheck: UpgradeInterruptionCheck | null = null
// PLAN-065 W4 / T0860: the current Terminal Server runs from the PTY holder — forkTerminalServer started it
// from there, or a hello said so (`isKeptHolderHello`). The installer's quit keeps only such a server.
let terminalServerFromHolder = false
// PLAN-065 W5 / T0861 (D4): startTerminalServer reconnected to the kept holder without the Recovery prompt
let terminalServerReattachedAtStartup = false

/** T0860: what a hello (probe / reconnect) said about the server: a kept PTY holder or not. */
function noteTerminalServerHello(hello: HelloOk | null | undefined): void {
  terminalServerFromHolder = process.platform === 'win32' && isKeptHolderHello(hello, path.dirname(process.execPath))
}

/** T0857: `probeServerPtyCount`; `protocol` 0 = a server before T0857 (no hello). */
// T0861: `listed` = the server answered `pty:list` (false: no answer within 3 s, so the count 0 is a guess)
type ServerProbe = { ok: true; protocol: number; ptyCount: number; listed: boolean; hello?: HelloOk | null } | { ok: false; reason: HelloFailure }

/**
 * Probe a running Terminal Server to count how many PTY processes are alive.
 * Opens a temporary TCP connection, sends pty:list, and returns the count.
 * T0857: the connection says hello first (`token` from bat-pty-server.token). A failed hello
 * is returned as such — `unauthenticated` / `incompatible` / `timeout` (3 s, HELLO_TIMEOUT_MS) /
 * `closed` — instead of a count of 0. After the hello, no `pty:list` within 3 s = 0 PTYs (as before).
 */
async function probeServerPtyCount(port: number, token: string | null): Promise<ServerProbe> {
  const conn = await openHelloConnection(port, token, { keepOpen: true })
  if (!conn.result.ok || !conn.socket) return { ok: false, reason: conn.result.ok ? 'closed' : conn.result.reason }
  const { protocol, hello } = conn.result
  const socket = conn.socket
  return new Promise((resolve) => {
    let resolved = false

    const done = (count: number, listed = false) => {
      if (resolved) return
      resolved = true
      clearTimeout(timer)
      socket.destroy()
      resolve({ ok: true, protocol, ptyCount: count, listed, hello })
    }

    const timer = setTimeout(() => done(0), 3000)

    const take = (msg: unknown) => {
      const m = msg as Partial<Extract<ServerResponse, { type: 'pty:list' }>> | null
      if (m?.type === 'pty:list' && Array.isArray(m.ptys)) done(m.ptys.length, true)
    }
    for (const msg of conn.held) take(msg)
    const parse = createLineParser(take)
    if (conn.tail) parse(conn.tail)
    socket.on('data', parse)
    socket.on('error', () => done(0))
    socket.on('close', () => done(0))
    socket.write(JSON.stringify({ type: 'pty:list' }) + '\n')
  })
}

/**
 * Send a server:shutdown command to a running Terminal Server via TCP.
 * Used when the user chooses "fresh start" in the recovery prompt.
 * T0857: hello (with `token`) + shutdown in one write. A server before T0857 ignores the hello;
 * a v1 server needs it, and accepts the shutdown even when there is no common protocol.
 */
async function sendShutdownToServer(port: number, token: string | null): Promise<void> {
  return new Promise((resolve) => {
    const socket = new net.Socket()
    socket.setTimeout(2000)
    socket.connect(port, '127.0.0.1', () => {
      socket.write(shutdownLines(token))
      socket.setTimeout(500)
    })
    socket.on('close', resolve)
    socket.on('error', resolve)
    socket.on('timeout', () => { socket.destroy(); resolve() })
  })
}

/**
 * T0857: a hello result that means the server runs but this BAT cannot use it — the token was
 * refused, there is no common protocol, or it does not answer. `closed` (gone) is not one of them.
 */
function endsUnusableServer(reason: HelloFailure): boolean {
  return reason === 'unauthenticated' || reason === 'incompatible' || reason === 'timeout'
}

/**
 * T0857: the Recovery fresh-start steps for a server found unusable (startTerminalServer /
 * `terminal-server:recover`): TCP shutdown, then wait for it to exit (the files are removed by the caller).
 */
async function shutdownTerminalServerAndWait(port: number, userDataPath: string, token: string | null, what: 'unusable' | 'replaced' = 'unusable'): Promise<boolean> {
  try { await sendShutdownToServer(port, token) } catch { /* server may already be dead */ }
  if (!(await waitForTerminalServerExit(userDataPath, FRESH_START_SERVER_EXIT_TIMEOUT_MS))) {
    logger.warn(`[terminal-server] ${what} server still running after ${FRESH_START_SERVER_EXIT_TIMEOUT_MS} ms — starting the new one anyway`)
    return false
  }
  return true
}

/**
 * T0861 (D5 / D6): ends a running Terminal Server — `server:shutdown` (its PTY trees end with it, T0540) and wait;
 * on Windows a server still running after that is ended the T0860 way (`forceStopTerminalServer`: the registry's
 * PTY trees first, then the server). Elsewhere it is left running, as before T0861. True once it is gone.
 */
async function endTerminalServer(port: number, userDataPath: string, token: string | null, what: 'unusable' | 'replaced' = 'unusable'): Promise<boolean> {
  if (await shutdownTerminalServerAndWait(port, userDataPath, token, what)) return true
  if (process.platform !== 'win32') return false
  const gone = await forceStopTerminalServer(userDataPath)
  logger.warn(`[terminal-server] ${what} server ended with its PTY trees (taskkill): ${gone ? 'gone' : 'still running'}`)
  return gone
}

/**
 * T0857 / T0861 (D5): a Terminal Server this BAT cannot use (hello refused, no common protocol, no answer) is
 * ended (`endTerminalServer`). Its registry (read before the shutdown removes it) goes to the upgrade check as
 * ended PTYs (`noteIncompatibleServer`: the PLAN-063 notice and the agent tabs' one-click resume); ignored once
 * the check finished (a Recovery prompt answered later).
 */
async function endUnusableTerminalServer(port: number, userDataPath: string, token: string | null): Promise<void> {
  const registry = readRegistry(userDataPath)
  const sessions = claudeSessionPersistence.entries()
  const gone = await endTerminalServer(port, userDataPath, token)
  if (!gone) return
  try {
    upgradeInterruptionCheck?.noteIncompatibleServer(registry?.ptys ?? [], sessions)
  } catch { /* never in the way of the fresh start */ }
}

/**
 * T0110 Recovery "keep", shared by `terminal-server:recover` and T0861's reattach to the kept PTY holder (D4):
 * connect (hello with the token), `pty:list`, and release the held creates once the list registered the surviving
 * ids (BUG-146: their creates answer `created: false`). False = not connected (the server died, or it runs but
 * cannot be used and was ended): the caller starts a new server, then releases the held creates.
 */
async function reconnectKeptTerminalServer(port: number, userDataPath: string, label: string): Promise<boolean> {
  if (!ptyManager) return false
  const token = readTokenFile(userDataPath)
  const connected = await ptyManager.connectToServer(port, token)
  if (connected.ok) {
    noteTerminalServerHello(connected.hello) // T0860
    logger.log(`[terminal-server] ${label} — connected to port ${port}`)
    ptyManager.sendToServer({ type: 'pty:list' })
    // BUG-146: the held creates run once the list registered the surviving ids (created: false)
    ptyManager.releaseCreatesOnReplayList()
    return true
  }
  if (endsUnusableServer(connected.reason)) {
    // T0857: the server runs but cannot be used (token refused, no common protocol, no answer)
    logger.warn(`[terminal-server] ${label} failed (hello ${connected.reason}) — ending the old server, falling back to new server`)
    await endUnusableTerminalServer(port, userDataPath, token)
  } else {
    // Server died while prompt was showing — fall back to new server
    logger.warn(`[terminal-server] ${label} failed (server died) — falling back to new server`)
  }
  return false
}

/** T0578: covers the old server's `endPty` taskkills (3 s each, run in parallel) on a fresh start. */
const FRESH_START_SERVER_EXIT_TIMEOUT_MS = 5_000

/**
 * T0578: resolves true once the Terminal Server of `userDataPath` is gone (its pid file removed by
 * its own shutdown, or the process dead), false after `timeoutMs`.
 */
async function waitForTerminalServerExit(userDataPath: string, timeoutMs: number): Promise<boolean> {
  const start = Date.now()
  while (isServerRunning(userDataPath)) {
    if (Date.now() - start >= timeoutMs) return false
    await new Promise<void>(r => setTimeout(r, 50))
  }
  return true
}

/** BUG-244 / T1006: true while process `pid` exists (`EPERM` = exists, not ours to signal). */
function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (err) {
    return (err as NodeJS.ErrnoException)?.code === 'EPERM'
  }
}

/**
 * BUG-244 / T1006: the fresh start waits for the server it ended — process `pid` — instead of "whatever server
 * the pid file names" (before T1006 that was a server forked meanwhile, whose files it then removed). A server
 * removes its pid / port / registry files before it exits (T0578). No pid known → the pid-file wait as before.
 */
async function waitForServerPidExit(pid: number | null, userDataPath: string, timeoutMs: number): Promise<boolean> {
  if (pid === null || pid === process.pid) return waitForTerminalServerExit(userDataPath, timeoutMs)
  const start = Date.now()
  while (isProcessAlive(pid)) {
    if (Date.now() - start >= timeoutMs) return false
    await new Promise<void>(r => setTimeout(r, 50))
  }
  return true
}

/**
 * T0575 (T0574 gap 4): the env the Terminal Server inherits — `process.env` without
 * `BAT_REMOTE_*`. The server spreads its own env under every PTY's, so a BAT started inside
 * another BAT's tab would otherwise hand that outer session's credentials to its tabs.
 * BUG-239 / T0995: nor the Claude session identity of a claude that started BAT (electron/claude-session-env.ts);
 * the same env goes to the PTY holder spawn (holderSpawnSpec). Logged once per start: names and count only.
 */
function terminalServerInheritedEnv(): NodeJS.ProcessEnv {
  const { BAT_REMOTE_PORT: _port, BAT_REMOTE_TOKEN: _token, ...env } = process.env
  const { env: kept, dropped } = withoutClaudeSessionIdentityEnv(env)
  const line = claudeSessionEnvDropLine('Terminal Server start env', dropped)
  if (line) logger.log(line)
  return kept
}

/**
 * BUG-213 / T0866 (D291), win32 only: the Terminal Server start (both branches of forkTerminalServer) runs with the
 * handles BAT inherited from its caller made non-inheritable, restored right after (electron/win-stdio-inherit.ts;
 * the addon is looked up on the first start; macOS / Linux: start() as is). Fail open: no addon → start as before.
 */
const terminalServerStdioGuard = createWinStdioInheritGuard({
  platform: process.platform,
  candidates: () => winStdioInheritAddonCandidates({ isPackaged: app.isPackaged, resourcesPath: process.resourcesPath, appPath: app.getAppPath() }),
  log: (line) => logger.log(line),
})

/**
 * The one Terminal Server fork (startTerminalServer, and T0704's reforkTerminalServer).
 * T0816 (PLAN-062 option A3, BUG-209), Linux only: the fork goes through the child_process fd guard
 * without the crashpad client env (runWithoutCrashpadClient), so the server keeps fd 0–3 (IPC) and, from
 * an AppImage, the keepalive pipe at fd 4: no Chromium descriptor, no crashpad fd, so the crashpad
 * handler (which holds this process's stdout / stderr) ends with the main process. Windows / macOS:
 * same stdio and env as before (planTerminalServerFork: no /proc read, no log; the guard is not
 * installed there, so runWithoutCrashpadClient changes nothing).
 * PLAN-065 W3 / T0859: a Windows NSIS install whose PTY holder (outside the install directory) passes
 * every check starts the server from it instead (electron/pty-holder.ts: execPath = holder exe, cwd =
 * holder directory, no ELECTRON_RUN_AS_NODE, so `spawn` with the same stdio incl. `ipc`); the decision
 * is one `[pty-holder]` line. 🔴 Every other case — macOS / Linux, dev, zip, holder missing or not
 * matching — reaches the fork below with the same arguments as before (terminalServerForkOptions).
 */
async function forkTerminalServer(serverScript: string, userDataPath: string): Promise<import('child_process').ChildProcess> {
  // Read Terminal Server config from settings.json (T0109)
  const tsSettings = readPersistedSettingsSync()
  const scrollBufferLines = tsSettings?.terminalServerScrollBufferLines ?? 1000
  const idleTimeoutMinutes = tsSettings?.terminalServerIdleTimeoutMinutes ?? 30

  const plan = planTerminalServerFork(process.platform, () => findAppImageKeepaliveFd(defaultAppImageKeepaliveDeps()))
  if (plan.log) logger.log(plan.log)
  const env: NodeJS.ProcessEnv = {
    ...terminalServerInheritedEnv(),
    BAT_USER_DATA: userDataPath,
    BAT_SCROLL_BUFFER_LINES: String(scrollBufferLines),
    BAT_IDLE_TIMEOUT_MS: String(idleTimeoutMinutes * 60000),
    // T0857: reported in `server:hello-ok`; not in any PTY's env (TERMINAL_SERVER_OWN_ENV_KEYS)
    BAT_TERMINAL_SERVER_BAT_VERSION: app.getVersion(),
  }
  // T0859: win32 packaged only (resolvePtyHolder returns before any file access otherwise, and nothing is logged)
  if (process.platform === 'win32' && app.isPackaged) {
    const holder = await resolvePtyHolder({
      platform: process.platform,
      isPackaged: app.isPackaged,
      execPath: process.execPath,
      resourcesPath: process.resourcesPath,
      arch: process.arch,
      env: process.env,
    })
    logger.log(ptyHolderLogLine(holder))
    terminalServerFromHolder = holder.use // T0860: the installer's quit keeps only a holder-run server
    if (holder.use) {
      const spec = holderSpawnSpec(holder.holder, plan.stdio, env)
      return terminalServerStdioGuard.run(() => spawn(spec.command, spec.args, spec.options))
    }
  }
  terminalServerFromHolder = false // T0860
  return terminalServerStdioGuard.run(() => runWithoutCrashpadClient(() => fork(serverScript, [], terminalServerForkOptions(plan.stdio, env))))
}

/**
 * Fork the Terminal Server as a detached child process.
 * The server manages PTY instances independently and survives BAT restarts.
 * It shuts itself down after 30 minutes of idle (no parent connection).
 *
 * NOTE (packaging): dist-electron/terminal-server.js must NOT be inside the
 * ASAR archive for fork() to work in the packaged app. Add it to asarUnpack
 * in electron-builder config before releasing.
 */
async function startTerminalServer(): Promise<void> {
  if (_terminalServerStarted) return
  _terminalServerStarted = true

  const userDataPath = app.getPath('userData')

  // Orphan cleanup: PID file exists but process is already dead — clean up stale files
  const orphanPid = readPidFile(userDataPath)
  if (orphanPid !== null && !isServerRunning(userDataPath)) {
    logger.log(`[terminal-server] orphan PID ${orphanPid} detected — cleaning up stale files`)
    try { process.kill(orphanPid, 'SIGTERM') } catch { /* process already gone */ }

    // T0113: Kill orphan PTY processes tracked in registry
    // T0704 (BUG-171): tree before shell (T0540 order) — SIGTERM first left the shell's children behind
    const registry = readRegistry(userDataPath)
    // T0821: only remembers the ended PTYs (+ the previous process's claude sessions, settled below)
    try {
      upgradeInterruptionCheck?.noteOrphanCleanup(registry?.ptys ?? [], claudeSessionPersistence.entries())
    } catch { /* never in the way of the cleanup */ }
    // PLAN-072 #1 / T1046 (b′): when the previous Terminal Server started (the old pid file's mtime, read only,
    // before it is removed below) and when this boot began — a restart in between = Windows ended the shells
    if (process.platform === 'win32') {
      try {
        upgradeInterruptionCheck?.noteOrphanBootEvidence(readServerStartedAt(path.join(userDataPath, 'bat-pty-server.pid')), bootTimeFromUptime(Date.now(), os.uptime()))
      } catch { /* never in the way of the cleanup */ }
    }
    if (registry?.ptys.length) {
      await killOrphanPtyProcesses(registry.ptys.map(entry => entry.pid))
      logger.log(`[terminal-server] Cleaned ${registry.ptys.length} orphan PTY process(es) from registry`)
    }
    clearRegistry(userDataPath)

    removePidFile(userDataPath)
    removePortFile(userDataPath)
    removeTokenFile(userDataPath)
  }

  if (isServerRunning(userDataPath)) {
    const port = readPortFile(userDataPath)
    if (port) {
      // T0110: Probe PTY count first — if there are live terminals, defer to user
      // T0857: the probe says hello first; a server we cannot use takes the fresh-start path
      const token = readTokenFile(userDataPath)
      const probe = await probeServerPtyCount(port, token)
      if (probe.ok) noteTerminalServerHello(probe.hello) // T0860
      const unusable = !probe.ok && endsUnusableServer(probe.reason)
      if (unusable) {
        logger.warn(`[terminal-server] existing server on port ${port}: hello ${probe.ok ? '' : probe.reason} — ending it (Recovery fresh-start path)`)
        // T0861 (D5): its PTYs end with it — the PLAN-063 notice names them (upgrade check)
        await endUnusableTerminalServer(port, userDataPath, token)
      }
      const ptyCount = probe.ok ? probe.ptyCount : 0
      if (ptyCount > 0) {
        // PLAN-065 W5 / T0861 (D4): the PTY holder the previous BAT's installer quit kept → reconnect without the
        // Recovery prompt, the same code as its "keep" (creates held until the PTY list registered the live ids)
        const reattach = decideHolderReattach({
          keptHolder: upgradeInterruptionCheck?.keptHolder() ?? null,
          pidFilePid: readPidFile(userDataPath),
          hello: probe.ok ? probe.hello ?? null : null,
          ptyCount,
        })
        if (reattach.auto) {
          logger.log(`[terminal-server] ${ptyCount} live PTYs on the PTY holder the installer kept — reconnecting without the Recovery prompt`)
          ptyManager?.holdCreates('PTY holder reattach')
          if (await reconnectKeptTerminalServer(port, userDataPath, 'PTY holder reattach')) {
            terminalServerReattachedAtStartup = true
            upgradeInterruptionCheck?.noteHolderReattached(ptyCount, probe.ok ? probe.hello?.batVersion ?? '' : '')
            return
          }
          // Not connected: the Recovery "keep" failure path — a new server, then the held creates go to it
          removePidFile(userDataPath)
          removePortFile(userDataPath)
          removeTokenFile(userDataPath)
          _terminalServerStarted = false
          try {
            await startTerminalServer() // the server is gone or ended: forks a new one
          } finally {
            ptyManager?.releaseCreates('PTY holder reattach failed: new Terminal Server')
          }
          return
        }
        if (reattach.reason !== 'no-record') {
          logger.log(`[terminal-server] the installer kept a PTY holder, but ${reattach.reason} — showing the Recovery prompt`)
        }
        pendingRecovery = { port, ptyCount, serverPid: readPidFile(userDataPath) }
        logger.log(`[terminal-server] ${ptyCount} live PTYs detected — deferring to user recovery decision`)
        // BUG-146 / T0578: no direct shell for the restored tabs before the answer
        ptyManager?.holdCreates('Recovery prompt pending')
        return  // Recovery prompt will handle reconnect or fresh-start
      }
      // Server alive but no PTYs — T0108: try silent reconnect
      // T0861 (D6): unless it listed 0 PTYs and runs another BAT version — then this version's replaces it
      const serverVersion = probe.ok ? probe.hello?.batVersion : undefined
      const replace = probe.ok && shouldReplaceIdleServer({ listed: probe.listed, ptyCount: probe.ptyCount, serverVersion, currentVersion: app.getVersion() })
      if (unusable) {
        // T0857: ended above — fall through to the stale-server cleanup and fork a fresh one
      } else if (replace) {
        logger.log(`[terminal-server] existing server on port ${port} has no PTYs and runs v${serverVersion} (this is v${app.getVersion()}) — replacing it`)
        await endTerminalServer(port, userDataPath, token, 'replaced')
        // fall through to the stale-server cleanup and fork this version's
      } else if (ptyManager) {
        const connected = await ptyManager.connectToServer(port, token)
        if (connected.ok) {
          noteTerminalServerHello(connected.hello) // T0860
          logger.log(`[terminal-server] reconnected to existing server on port ${port}`)
          // Request PTY list — handleReplayList will fetch and replay buffers
          ptyManager.sendToServer({ type: 'pty:list' })
          return
        }
        logger.warn('[terminal-server] PID alive but TCP connect failed — stale server, restarting')
      } else {
        logger.log('[terminal-server] existing server detected but ptyManager not ready — skipping fork')
        return
      }
    } else {
      logger.warn('[terminal-server] existing server has no port file — skipping reconnect, restarting')
    }
    // Stale server: clean up files and fall through to fork a fresh one
    removePidFile(userDataPath)
    removePortFile(userDataPath)
    removeTokenFile(userDataPath)
  }

  // T0576: no Terminal Server survived (or the user chose a fresh start) — no earlier PTY runs
  settleRestoredHelperCapabilities(() => false, 'no surviving Terminal Server')
  claudeSessionPersistence.settle(() => false, 'no surviving Terminal Server') // T0642
  towerRolePersistence.settle(() => false, 'no surviving Terminal Server') // T0949
  workerLaunchPersistence.settle(() => false, 'no surviving Terminal Server') // BUG-263 / T1068

  const serverScript = path.join(__dirname, 'terminal-server.js')

  if (!fsSync.existsSync(serverScript)) {
    logger.warn(`[terminal-server] server script not found: ${serverScript} — skipping (expected in prod build)`)
    return
  }

  try {
    const child = await forkTerminalServer(serverScript, userDataPath)

    child.on('error', (err) => {
      logger.error(`[terminal-server] fork error: ${err}`)
    })

    logger.log(`[terminal-server] started with pid ${child.pid}`)

    // Keep IPC reference so PtyManager can proxy PTY operations
    _terminalServerProcess = child

    // Connect PtyManager IPC immediately (ptyManager is guaranteed created before this call)
    if (ptyManager) {
      ptyManager.setServerProcess(child)
    }

    // Allow BAT main process to exit while server keeps running
    child.unref()
  } catch (err) {
    logger.error(`[terminal-server] failed to fork: ${err}`)
  }
}

/**
 * Re-fork a Terminal Server after a crash (T0112 heartbeat recovery).
 * Resets the startup guard so startTerminalServer() can run again, then
 * forks a fresh server and returns its ChildProcess.
 * T0704 (BUG-171): PtyManager has already cut off and ended the old server (and its PTY trees)
 * when it calls this, so the pid / port files removed here and the registry the new server
 * writes are no longer touched by it.
 */
async function reforkTerminalServer(): Promise<import('child_process').ChildProcess | null> {
  logger.log('[terminal-server] re-forking after the Terminal Server was found dead...')
  _terminalServerStarted = false
  _terminalServerProcess = null

  const userDataPath = app.getPath('userData')
  removePidFile(userDataPath)
  removePortFile(userDataPath)
  removeTokenFile(userDataPath)

  const serverScript = path.join(__dirname, 'terminal-server.js')
  if (!fsSync.existsSync(serverScript)) {
    logger.error('[terminal-server] re-fork: server script not found — cannot recover')
    return null
  }

  try {
    const child = await forkTerminalServer(serverScript, userDataPath)

    child.on('error', (err) => {
      logger.error(`[terminal-server] re-fork error: ${err}`)
    })

    _terminalServerStarted = true
    _terminalServerProcess = child
    logger.log(`[terminal-server] re-forked with pid ${child.pid}`)
    child.unref()
    return child
  } catch (err) {
    logger.error(`[terminal-server] re-fork failed: ${err}`)
    return null
  }
}

let ptyManager: PtyManager | null = null
// PLAN-041 / T0535: `terminal:close-worker` delay timers (registerProxiedHandlers builds it).
let workerCloseScheduler: WorkerCloseScheduler | null = null
// PLAN-047 M1 / T0582: terminal:whoami / list / get-state / read-output / wait (registerProxiedHandlers).
let terminalQueryHandlers: TerminalQueryHandlers | null = null
let towerQuestionHandlers: TowerQuestionHandlers | null = null
// T0609 (BUG-153): `terminal:attention-changed` (a tab waits for the user / its Tower's answer)
let terminalAttention: TerminalAttentionNotifier | null = null
// PLAN-068 W3 / T0905: the Tower turn cards (registerProxiedHandlers builds it; memory only)
let towerCards: TowerCardStore | null = null
// PLAN-047 W1 / T0583: `--isolation worktree` dispatch + `--close-worker --worktree` cleanup (plain git).
const ctWorktreeService = new CtWorktreeService()
// PLAN-044 / T0566: usage-limit detection + automatic continue (registerProxiedHandlers builds it).
let usageLimitScheduler: UsageLimitContinueScheduler | null = null
// T0788 / BUG-196: helper notifications held while a tab waits for the user (registerProxiedHandlers builds it).
let notifyHold: NotifyHoldController | null = null
// T1053: Tower auto new conversation (`bat-terminal.mjs --new-conversation`; electron/tower-new-conversation.ts)
let towerNewConversation: TowerNewConversationController | null = null
let claudeManager: ClaudeAgentManager | null = null
let codexManager: CodexAgentManager | null = null
const sessionManagerMap = new Map<string, 'claude' | 'codex'>()
// T0863 / BUG-212 (D287): the newest known update (startup or Help check) — the menu's "Update Available" item.
let updateCheckResult: UpdateCheckResult | null = null
// T0863: checked once per BAT start by main; windows claim the result (update:claim-startup-result).
const startupUpdateCheck = new StartupUpdateCheck()
let manualUpdateCheck: Promise<UpdateCheckOutcome> | null = null

/** T0863: `checkForUpdates` / `includePrereleaseUpdates`, read from settings.json each time (missing → on). */
function readUpdateSettings(): UpdateSettings {
  try {
    return parseUpdateSettings(fsSync.readFileSync(path.join(app.getPath('userData'), 'settings.json'), 'utf-8'))
  } catch {
    return parseUpdateSettings(null)
  }
}

/** T0863: one line per check — versions and the result only, never a release body. */
function logUpdateOutcome(kind: 'startup' | 'manual', outcome: UpdateCheckOutcome, includePrerelease: boolean): void {
  const pre = `includePrerelease=${includePrerelease}`
  if (outcome.status === 'error') logger.warn(`[update-check] ${kind}: failed current=${outcome.currentVersion} ${pre} reason=${outcome.reason}`)
  else logger.log(`[update-check] ${kind}: ${outcome.status} current=${outcome.result.currentVersion} latest=${outcome.result.latestRelease?.tagName ?? 'none'} ${pre}`)
}

function noteUpdateOutcome(outcome: UpdateCheckOutcome): void {
  if (outcome.status !== 'update') return
  updateCheckResult = outcome.result
  buildMenu()
}

/**
 * T0863: Help › Check for Updates… — ignores `checkForUpdates`; the result goes to the window that asked
 * (`update:manual-result`). A click while a check runs reuses it.
 */
function runManualUpdateCheck(target: BrowserWindow | null): void {
  if (!manualUpdateCheck) {
    const { includePrereleaseUpdates } = readUpdateSettings()
    manualUpdateCheck = checkForUpdates({ currentVersion: app.getVersion(), includePrerelease: includePrereleaseUpdates })
      .then(outcome => {
        logUpdateOutcome('manual', outcome, includePrereleaseUpdates)
        noteUpdateOutcome(outcome)
        return outcome
      })
      .finally(() => { manualUpdateCheck = null })
  }
  void manualUpdateCheck.then(outcome => {
    if (target && !target.isDestroyed()) target.webContents.send('update:manual-result', outcome)
  })
}
const profileManager = new ProfileManager()
// T0384 (BUG-092, D128): one long-lived `wsl.exe` per WSL profile distro so
// WSL does not idle-stop it (and bat-server with it) while BAT runs.
const wslKeepAlive = new WslKeepAlive()
// T0830 (PLAN-043): abortable setup-wizard IPC calls (`operationId` -> AbortSignal).
const wizardOperations = new WizardOperationRegistry()
// T0840: setup wizard WSL environment fixes (lazy: nothing runs at import time).
const wslEnvApplier = new WslEnvApplier({ log: (message) => logger.log(`[wizard] ${message}`) })
// PLAN-047 / T0575 (D149): each local PTY's helpers authenticate with a capability of their own
// (`batcap.`, issued in `createElectronPtyDeps().helperEnv`, revoked when the PTY is gone) instead
// of the server token, which keeps authenticating the remote / QR / mobile clients.
// T0576: the records (digest + binding, never a token) are kept in
// `<userData>/helper-capabilities.json`, so a tab the Terminal Server kept alive while BAT was
// closed still authenticates after BAT reopens (`loadLocalHelperCapabilities` /
// `settleRestoredHelperCapabilities`).
const localHelperCapabilities = new HelperCapabilityRegistry({ onChange: () => persistLocalHelperCapabilities() })
// T0576: set by `loadLocalHelperCapabilities` at whenReady (userData is never read at import time)
let helperCapabilityStorePath: string | null = null

/** T0576: writes the live capability records; a failure is logged and retried on the next change. */
function persistLocalHelperCapabilities(): void {
  if (!helperCapabilityStorePath) return
  try {
    writeHelperCapabilityStore(helperCapabilityStorePath, localHelperCapabilities.records())
  } catch (error) {
    logger.warn(`[helper-cap] could not write ${HELPER_CAPABILITY_STORE_FILE}:`, error)
  }
}

/**
 * T0576: loads the previous BAT process's capability records as pending (before any PTY is
 * created or the Terminal Server reconnects). A damaged store is logged and replaced by an empty
 * one — the tabs it covered then need a reopen, as before T0576.
 */
function loadLocalHelperCapabilities(): void {
  if (helperCapabilityStorePath) return
  const filePath = path.join(app.getPath('userData'), HELPER_CAPABILITY_STORE_FILE)
  restoreHelperCapabilitiesFromStore({ registry: localHelperCapabilities, filePath, log: logger })
  // after the restore: its own rewrites are done, later changes are persisted from here on
  helperCapabilityStorePath = filePath
}

// PLAN-050 / T0642 (C-8): the claude session name / id of each running PTY, kept in
// `<userData>/claude-sessions.json` (no token) and put back for a tab the Terminal Server kept alive
// while BAT was closed — loaded and settled next to the T0576 capabilities.
// PLAN-055 B1 / T0766 (D211): the agent tabs a Terminal Server recovery interrupted (memory only,
// until BAT quits; their claude session ids also go into claude-sessions.json while listed)
const interruptedAgents = new InterruptedAgentsStore(logger)

const claudeSessionPersistence = new ClaudeSessionPersistence({
  records: claudeSessionNameRecords,
  getPtyManager: () => ptyManager,
  log: logger,
  getInterrupted: () => interruptedAgents.interruptedSessions(), // T0766
})

// T0949 / BUG-230: each running Tower's last `--set-role` (role / mode / contract, + the pid of the
// process that made it) in `<userData>/tower-roles.json` (no token), put back onto that same process when
// BAT reopens and the Terminal Server kept it — loaded and settled next to the T0642 claude sessions.
const towerRolePersistence = new TowerRolePersistence({
  getPtyManager: () => ptyManager,
  emit: createTerminalWindowEmit(() => BrowserWindow.getAllWindows(), (channel, payload) => broadcastHub.broadcast(channel, payload)),
  log: logger,
})

// BUG-263 / T1068: what main launched each dispatched Worker PTY with (preset + CT dispatch flags + pid) in
// `<userData>/worker-launches.json` (no token), put back onto that same process when BAT reopens and the
// Terminal Server kept it — loaded and settled next to the T0949 Tower declarations.
const workerLaunchPersistence = new WorkerLaunchPersistence({
  getPtyManager: () => ptyManager,
  log: logger,
})

// T0766: every change of the list → claude-sessions.json + this BAT's windows (each window keeps the
// ids of its own tabs; not broadcastHub: the recovery is of this machine's Terminal Server)
interruptedAgents.onChange((reason) => {
  claudeSessionPersistence.persist()
  const payload = { reason, agents: interruptedAgents.list() }
  for (const win of getAllWindows()) {
    if (win.isDestroyed()) continue
    try {
      win.webContents.send('terminal-server:agents-interrupted', payload)
    } catch { /* render frame disposed during reload / close */ }
  }
})

/**
 * PLAN-063 / T0821: decides once whether an upgrade ended this machine's terminals
 * (electron/upgrade-interruption.ts) and lists their agent tabs in `interruptedAgents` — before the
 * first window exists, so the windows pull the list and the notice. Never throws.
 */
async function finishUpgradeInterruptionCheck(): Promise<void> {
  const check = upgradeInterruptionCheck
  if (!check) return
  try {
    const windows = await windowRegistry.readAll()
    let snapshot: ReturnType<typeof buildInterruptedAgentSnapshot> = []
    // T1046: `kind` = `upgrade` (T0821) or `shutdown` (Windows ended the session)
    let cause: 'upgrade' | 'shutdown' = 'upgrade'
    const sources = check.finish(windows, (list, nameOf, kind) => {
      cause = kind
      snapshot = buildInterruptedAgentSnapshot(list, {
        nameOf,
        now: Date.now(),
        cause: kind,
      })
      return snapshot.length
    })
    if (sources && snapshot.length > 0) interruptedAgents.record(snapshot, cause)
  } catch (err) {
    logger.log(`[upgrade-interruption] check failed: ${err instanceof Error ? err.message : String(err)}`)
  }
}

/** T0642: loads the previous BAT process's claude sessions as pending (whenReady, before any PTY). */
function loadClaudeSessions(): void {
  claudeSessionPersistence.load(path.join(app.getPath('userData'), CLAUDE_SESSION_STORE_FILE))
}

/** T0949: loads the previous BAT process's Tower declarations as pending (whenReady, before any PTY). */
function loadTowerRoles(): void {
  towerRolePersistence.load(path.join(app.getPath('userData'), TOWER_ROLE_STORE_FILE))
}

/** BUG-263 / T1068: loads the previous BAT process's dispatched Worker launches as pending (whenReady, before any PTY). */
function loadWorkerLaunches(): void {
  workerLaunchPersistence.load(path.join(app.getPath('userData'), WORKER_LAUNCH_STORE_FILE))
}

/**
 * T0576: keeps the restored capabilities of PTYs that survived (on the Terminal Server's replay
 * list) and drops the rest; `isAlive` () => false when no Terminal Server survived.
 */
function settleRestoredHelperCapabilities(isAlive: (id: string) => boolean, reason: string): void {
  if (!localHelperCapabilities.hasPendingRestored()) return
  const { kept, dropped } = localHelperCapabilities.settleRestored(isAlive)
  for (const id of kept) logger.log(`[helper-cap] kept restored: terminal=${id} (${reason})`)
  for (const id of dropped) logger.log(`[helper-cap] dropped restored: terminal=${id} (${reason})`)
}

const remoteServer = new RemoteServer({
  helperCapabilities: localHelperCapabilities,
  helperChannelRoles: LOCAL_HELPER_CHANNEL_ROLES,
  isTerminalAlive: id => ptyManager?.isAlive(id) ?? false,
  // Same meaning as headless: a registry agent, after the `codex` → `codex-cli` shorthand (T0527)
  isKnownAgent: agent => agentRegistry.getDefinition(normalizeAgentAlias(agent)) !== undefined,
  getPtyCapacity: () => ptyManager?.getCapacity() ?? null,
})
// T0463 (PLAN-039): one RemoteClient per remote profile — replaces the single
// module-level slot, so opening a second remote profile no longer pushes the
// first one out. Keyed by the bound profile id:
// - each profile's connect / pin change / disconnect is serialised on its own
//   mutex (PLAN-018 T0184, T0430, T0442); different profiles run in parallel
// - a client sends remote events only to its own profile's windows
//   (`getWindowsForProfile(profileId)`) — local-profile windows never see them
// - the entry records what its client was asked to connect to (pre-tunnel
//   host/port, token, observed fingerprint; T0419 reuse) — connectionInfo can't
//   serve: an SSH tunnel rewrites host/port to 127.0.0.1:<localPort>
// Every teardown goes through `client.disconnect()` (T0465 tunnel port claims).
const remoteConnections = new RemoteConnectionRegistry<RemoteClient, ProfileEntry>({
  createClient: (profileId, profile) => bindRemoteClient(new RemoteClient(() => getWindowsForProfile(profileId), profile), profileId),
  countLiveWindows: (profileId) => getWindowsForProfile(profileId).length,
  onReleased: (profileId, reason) => {
    logger.log(`[remote] released the connection of profile ${profileId} (${reason}: no window left)`)
    pushRemoteClientStatus(profileId)
  },
})
const detachedWindows = new Map<string, BrowserWindow>() // workspaceId → BrowserWindow
// T0446 (BUG-112): workspaceId → the detached window's parent and the profile binding it inherits.
const detachedWindowRecords = new Map<string, DetachedWindowRecord>()
// T0491: parent windowId → detached workspaces whose terminal list the detached window owns.
const detachedTerminalOwners = new DetachedTerminalOwners()
// T0508: a detached window's flush-before-close guard, and the workspaces whose detached window
// is still going away (closing, or closed but its parent not yet told 'workspace:reattached').
const detachedCloseGuards = new WeakMap<BrowserWindow, CloseGuard>()
const detachedTeardowns = new DetachedTeardowns()
// T0504 / T0508: one flush per renderer at a time (the quit flush joins a detached close flush).
const flushRenderer = createRendererFlusher(ipcMain)
let isAppQuitting = false // Distinguishes Cmd+Q (preserve) from Cmd+W (remove window)
// T0508: set when the quit path starts flushing every renderer (after the quit dialog was
// confirmed). Until then — the dialog may still be cancelled — a detached window closing
// flushes itself; `isAppQuitting` is already true while the dialog is open.
let quitFlushStarted = false
let tray: Tray | null = null

interface PersistedSettings {
  minimizeToTray?: boolean
  enableDevTools?: boolean
  loggingEnabled?: boolean
  logLevel?: LogLevel
  terminalServerScrollBufferLines?: number
  terminalServerIdleTimeoutMinutes?: number
  language?: string
  remotePort?: number
  defaultAgent?: string
  agentCustomArgs?: Record<string, string>
  shell?: string
  customShellPath?: string
  githubCliPath?: string
  // PLAN-044 / T0566 (src/lib/usage-limit.ts normalizeUsageLimitConfig)
  usageLimitAutoContinue?: boolean
  usageLimitContinueText?: string
  usageLimitContinueDelayMinutes?: number
  // T1053 (src/types/tower-new-conversation.ts normalizeTowerAutoNewConversationConfig)
  towerAutoNewConversation?: boolean
  towerAutoNewConversationContextThresholdPct?: number
  towerAutoNewConversationIdleMinutes?: number
  towerAutoNewConversationCountdownSeconds?: number
}

const REMOTE_PORT_MIN = 1024
const REMOTE_PORT_MAX = 65535
const REMOTE_PORT_DEFAULT = 9876

/**
 * Resolve effective RemoteServer port at startup.
 * Priority: BAT_REMOTE_PORT env > settings.remotePort > default 9876.
 * Invalid values silently fall back to the next priority.
 */
function readRemotePortSync(): number {
  const envRaw = process.env.BAT_REMOTE_PORT
  if (envRaw) {
    const envPort = Number(envRaw)
    if (Number.isInteger(envPort) && envPort >= REMOTE_PORT_MIN && envPort <= REMOTE_PORT_MAX) {
      return envPort
    }
    logger.warn(`[settings] BAT_REMOTE_PORT="${envRaw}" out of range, ignoring`)
  }
  const persisted = readPersistedSettingsSync()?.remotePort
  if (persisted !== undefined) {
    if (Number.isInteger(persisted) && persisted >= REMOTE_PORT_MIN && persisted <= REMOTE_PORT_MAX) {
      return persisted
    }
    logger.warn(`[settings] settings.remotePort=${persisted} out of range, ignoring`)
  }
  return REMOTE_PORT_DEFAULT
}

function normalizeLogLevel(level: unknown): LogLevel {
  if (level === 'error' || level === 'warn' || level === 'info' || level === 'log' || level === 'debug') {
    return level
  }
  return 'debug'
}

function readPersistedSettingsSync(): PersistedSettings | null {
  try {
    const configPath = path.join(app.getPath('userData'), 'settings.json')
    const data = fsSync.readFileSync(configPath, 'utf-8')
    const parsed = JSON.parse(data) as PersistedSettings
    return parsed
  } catch {
    return null
  }
}

function readLoggingConfigSync(): { loggingEnabled: boolean; logLevel: LogLevel } {
  const parsed = readPersistedSettingsSync()
  return {
    loggingEnabled: parsed?.loggingEnabled !== false,
    logLevel: normalizeLogLevel(parsed?.logLevel),
  }
}

// T0529: the workspace's `defaultAgent` / `agentCustomArgs` as the renderer last saved them
// (every setter saves at once). Values are validated by `src/lib/agent-launch-settings.ts`.
async function resolveWorkspaceAgentSettings(workspaceId?: string): Promise<WorkspaceAgentLaunchFields | null> {
  if (!workspaceId) return null
  try {
    return findWorkspaceAgentSettings(await windowRegistry.readAll(), workspaceId)
  } catch (error) {
    logger.warn('[agent-command] failed to resolve workspace agent settings:', error)
  }
  return null
}

// T0523 / BUG-129: a helper-dispatched terminal lands in the workspace its `--notify-id` Tower
// terminal belongs to (persisted window registry), not whatever `--workspace` the Tower shell sent.
// BUG-132: plus where the dispatch cwd sits relative to the landing workspace's folderPath.
async function resolveDispatchWorkspace(request: DispatchWorkspaceRequest): Promise<DispatchWorkspaceResolution> {
  const entries = await windowRegistry.readAll()
  const resolution = resolveDispatchWorkspaceFromEntries(entries, request)
  resolution.cwdCheck = await checkDispatchCwd(entries, resolution, request.cwd, { realpath: realpathWithin })
  return resolution
}

// BUG-132: symlinks resolved for the cwd check; a slow network / cloud-drive path gives up
// after DISPATCH_REALPATH_TIMEOUT_MS and is compared as given (the helper waits 3 s in all).
const DISPATCH_REALPATH_TIMEOUT_MS = 300
function realpathWithin(target: string): Promise<string | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), DISPATCH_REALPATH_TIMEOUT_MS)
    fs.realpath(target).then(
      (real) => { clearTimeout(timer); resolve(real) },
      () => { clearTimeout(timer); resolve(null) },
    )
  })
}

// T0377 / BUG-085: detect BAT's own Windows elevation once and feed it to the (sync)
// agent registry, which then adds `-c features.daemon_auto_start=false` to codex-cli
// launch commands. Every launch-command entry point awaits this so an early build
// (restored terminals, Tower dispatch right after startup) never races the detection.
let elevationApplied: Promise<void> | null = null
function ensureElevationApplied(): Promise<void> {
  if (!elevationApplied) {
    elevationApplied = getWindowsElevation().then((elevated) => {
      agentRegistry.setElevated(elevated)
      logger.log(`[startup] windows elevation=${elevated}${elevated ? ' (codex-cli launches with daemon auto-start disabled)' : ''}`)
    })
  }
  return elevationApplied
}

// T0431: built in electron/terminal-command-handlers.ts (shared with headless); Electron supplies
// userData settings, the window-registry workspace agent settings and the elevation probe.
// T0641 (C-3): does the claude a claude-cli launch now runs know `--name` (system runtime >= 2.1.76)
const claudeNameSupport = createClaudeNameSupportCheck({
  resolveRuntime: () => resolveClaudeRuntime(getRuntimeSettingsSnapshot()),
  logger,
})

// T0710: `$ct-exec` / `$ct:ct-exec` for a Codex CT skill, from how CT is installed on this machine
// (electron/ct-install-detect.ts); helper dispatch and the panel's `terminal:control-tower-prompt`
// (lazy home: nothing reads app paths at import time)
const codexSkillName = createCodexSkillNameResolver({ get homeDir() { return app.getPath('home') }, env: process.env })

/** PLAN-071 P2 / T0988 (H-5): one `agy --version` probe (path + mtime cache) for tabs and dispatches. */
const agyOscVersionCheck = createAgyOscVersionCheck({ logger })

const buildAgentPromptCommand = createAgentPromptCommandBuilder({
  readSettings: readPersistedSettingsSync,
  resolveWorkspaceAgentSettings,
  ensureElevationApplied,
  batMcpLaunchArgs: request => createBatMcpLaunchArgs(batMcpHost, 'dispatch')(request), // T0584
  claudeNameSupport, // T0641
  // T0621 (C-5): a dispatched codex >= 0.163.0 is `blockedDetection: osc` from its launch
  codexWritesOsc: createCodexOscVersionCheck({ logger }),
  agyWritesOsc: agyOscVersionCheck, // T0988 (H-5): the same for a dispatched agy >= 1.4.0
  recordBlockedDetection: (terminalId, detection) => ptyManager?.setBlockedDetection(terminalId, detection),
  codexSkillName, // T0710
  logger,
})

/**
 * T1015: `agy plugin install` of the bundled BAT agy plugin (packaged `<resources>/plugins/bat-agy`, dev
 * `<project-root>/plugins/bat-agy`), on the user's press only; one at a time (electron/agy-plugin-install.ts).
 */
const agyPluginInstaller = createAgyPluginInstaller({
  pluginDir: () => bundledAgyPluginDir({ isPackaged: app.isPackaged, resourcesPath: process.resourcesPath, appRoot: path.join(__dirname, '..') }),
  logger,
})

/**
 * T1015: true only for a window not bound to a remote profile (a detached window answers with its parent's
 * binding, T0446). Unresolved binding / profile that cannot be looked up / any error → false (fail closed).
 */
async function senderIsLocalWindow(wc: Electron.WebContents): Promise<boolean> {
  try {
    const binding = await getSenderProfileBinding(wc)
    if (binding.kind === 'unresolved') return false
    if (!binding.profileId) return true
    const profile = await profileManager.getProfile(binding.profileId).catch(() => null)
    return profile !== null && profile.type !== 'remote'
  } catch {
    return false
  }
}

/** `BAT_HELPER_DIR` of local PTYs: dev `<project-root>/scripts`, packaged `<install-root>/resources/scripts`. */
function localHelperDir(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'scripts')
    : path.join(__dirname, '..', 'scripts')
}

// PLAN-047 M1 / T0584: the `bat` MCP server of claude / codex tabs — the config file in userData
// (lazy: never app.getPath at import time), local `node`, only while RemoteServer listens.
const batMcpHost: BatMcpHost = {
  dataDir: () => app.getPath('userData'),
  helperDir: localHelperDir,
  nodeCommand: () => 'node',
  endpointReady: () => Boolean(remoteServer.isRunning && remoteServer.port),
  readSettings: () => readPersistedSettingsSync() as Record<string, unknown> | null,
  // T0590: the launch decision (claude `blocked` hooks or not) = the tab's `blockedDetection`
  recordBlockedDetection: (terminalId, detection) => ptyManager?.setBlockedDetection(terminalId, detection),
  // T0641: the claude session name (`--name`), independent of the BAT MCP switch
  claudeNameSupport,
  recordClaudeSessionName: (terminalId, record) => {
    claudeSessionNameRecords.set(terminalId, record)
    claudeSessionPersistence.persist() // T0642
  },
  // T0651: `--no-daemon` for a codex tab without the MCP args (`codex --version` >= 0.156.0)
  codexNoDaemonSupport: createCodexNoDaemonSupportCheck({ logger }),
  logger,
}

/** Read minimizeToTray from persisted settings file (sync, for use in close handler) */
function isMinimizeToTrayEnabled(): boolean {
  return readPersistedSettingsSync()?.minimizeToTray === true
}

/** Read enableDevTools from persisted settings file (sync, for menu building) */
function isDevToolsEnabled(): boolean {
  const persisted = readPersistedSettingsSync()
  // Dev mode: enabled by default, but can be explicitly disabled via settings
  if (VITE_DEV_SERVER_URL) return persisted?.enableDevTools !== false
  // Production: disabled by default, must be explicitly enabled via settings
  return persisted?.enableDevTools === true
}

function getCrashesDir(): string {
  return path.join(app.getPath('userData'), 'Crashes')
}

function openFolder(folderPath: string, label: string): void {
  if (!folderPath) {
    logger.error(`[menu] missing path for ${label}`)
    return
  }
  shell.openPath(folderPath).then((result) => {
    if (result) logger.error(`[menu] failed to open ${label}: ${result}`)
  }).catch((error) => {
    logger.error(`[menu] failed to open ${label}:`, error)
  })
}

/** Build (or rebuild) the system tray context menu with per-window entries. */
function rebuildTrayMenu() {
  if (!tray) return
  const entries: Electron.MenuItemConstructorOptions[] = []

  // "Show All Windows"
  entries.push({
    label: 'Show All Windows',
    click: () => {
      for (const win of windowMap.values()) {
        if (!win.isDestroyed()) { win.show(); win.focus() }
      }
    }
  })

  // Per-window entries
  if (windowMap.size > 0) {
    entries.push({ type: 'separator' })
    const liveWindows = [...windowMap].filter(([, win]) => !win.isDestroyed())
    // T0752 (D205): same title twice (two profiles with the same name) → ` (2)`, ` (3)`, … in menu order
    const labels = trayWindowLabels(liveWindows.map(([wId, win]) => ({ id: wId, title: win.getTitle() })))
    liveWindows.forEach(([wId, win], index) => {
      const label = labels[index]
      entries.push({
        label,
        submenu: [
          {
            label: 'Show',
            click: () => { if (!win.isDestroyed()) { win.show(); win.focus() } }
          },
          {
            label: 'Remove from profile',
            click: () => {
              windowRegistry.getEntry(wId).then(async (entry) => {
                if (!entry?.profileId) {
                  await windowRegistry.removeEntry(wId)
                  if (!win.isDestroyed()) win.destroy()
                  rebuildTrayMenu()
                  return
                }
                const profileId = entry.profileId!
                await windowRegistry.removeEntry(wId)
                await profileManager.save(profileId).catch(() => { /* ignore */ })
                const remaining = (await windowRegistry.readAll()).filter(e =>
                  e.profileId === profileId && windowMap.has(e.id) && e.id !== wId
                )
                if (remaining.length === 0) {
                  await profileManager.deactivateProfile(profileId)
                }
                if (!win.isDestroyed()) win.destroy()
                rebuildTrayMenu()
              }).catch(() => { /* ignore */ })
            }
          }
        ]
      })
    })
  }

  entries.push({ type: 'separator' })
  entries.push({
    label: 'Quit',
    click: () => {
      app.quit()
    }
  })

  tray.setContextMenu(Menu.buildFromTemplate(entries))
}

/**
 * Open http(s) links in the system browser, never inside Electron; any other
 * scheme (file: → ShellExecute would run a .bat / .exe) is dropped (T0457).
 * Every window that loads the preload needs this — an external page loaded
 * there would see window.electronAPI (T0458).
 */
function guardWindowNavigation(win: BrowserWindow) {
  installNavigationGuards(win, {
    appUrl: VITE_DEV_SERVER_URL || pathToFileURL(path.join(__dirname, '../dist/index.html')).href,
    openExternal: (url) => { shell.openExternal(url) },
    warn: (message) => logger.warn(message),
  })
}

/** Attach a will-resize throttle to a BrowserWindow to reduce DWM pressure on Windows. */
function setupResizeThrottle(win: BrowserWindow, label: string) {
  let lastResizeTime = 0
  let throttledCount = 0
  win.on('will-resize', (event, newBounds) => {
    const now = Date.now()
    const elapsed = now - lastResizeTime
    if (elapsed < 100) {
      event.preventDefault()
      throttledCount++
    } else {
      if (throttledCount > 0) {
        logger.log(`[resize] ${label} will-resize: ${throttledCount} events throttled since last ALLOWED`)
        throttledCount = 0
      }
      lastResizeTime = now
      logger.log(`[resize] ${label} will-resize ALLOWED ${newBounds.width}x${newBounds.height}`)
    }
  })
}

function getAllWindows(): BrowserWindow[] {
  const wins: BrowserWindow[] = []
  for (const win of windowMap.values()) {
    if (!win.isDestroyed()) wins.push(win)
  }
  for (const win of detachedWindows.values()) {
    if (!win.isDestroyed()) wins.push(win)
  }
  return wins
}

/**
 * PLAN-036 T0389: Electron host deps for PtyManager — the pre-DI behaviour:
 * events go to every window + broadcastHub, the Terminal Server registry lives
 * in userData, and `BAT_HELPER_DIR` is dev `<project-root>/scripts` or packaged
 * `<install-root>/resources/scripts` (T0140, aligned with T0139 extraResources).
 */
function createElectronPtyDeps(): PtyManagerDeps {
  return {
    emit: createWindowBroadcastEmit(getAllWindows),
    agyWritesOsc: agyOscVersionCheck, // T0988 (H-5): an agy tab >= 1.4.0 is `osc` from its launch
    dataDir: app.getPath('userData'),
    helperDir: localHelperDir(),
    dropInheritedEnv: isClaudeSessionIdentityEnvKey, // BUG-239 / T0995: not the session that started BAT
    // PLAN-044 / T0566: the usage-limit scheduler reads each tab's screen from the live output.
    onPtyOutput: (id, data) => {
      usageLimitScheduler?.onOutput(id, data)
      notifyHold?.onPtyOutput(id, data) // T0940: claude's single-key survey (read only)
    },
    onUserPromptSubmit: (id) => {
      notifyHold?.onPromptSubmitted(id) // T0964 / BUG-235: claude took the input box
      towerNewConversation?.onUserPromptSubmit(id) // T1053
    },
    // PLAN-071 P4 / T0993 (U-87): a contract-2 agy Tower's turn message (its OSC `done` msg) → a turn card
    onAgyTurnMessage: (id, text) => { towerCards?.offerAgyTurnMessage(id, text) },
    // T0576: the T0108 replay list (or [] when the server died) settles the restored capabilities
    onSurvivingPtys: (ids) => {
      const alive = new Set(ids)
      settleRestoredHelperCapabilities(id => alive.has(id), 'Terminal Server PTY list')
      claudeSessionPersistence.settle(id => alive.has(id), 'Terminal Server PTY list') // T0642
      // T0949: a Tower's declaration goes back onto the same process (pid on the list) + role-changed
      towerRolePersistence.settle(id => alive.has(id), 'Terminal Server PTY list')
      // BUG-263 / T1068: a dispatched Worker's preset / CT mode go back onto the same process (pid on the list)
      workerLaunchPersistence.settle(id => alive.has(id), 'Terminal Server PTY list')
    },
    // T0575: the PTY's capability goes with it (kill / exit / failed spawn; may come twice)
    onPtyExit: (id) => {
      if (localHelperCapabilities.revokeTerminal(id) > 0) logger.log(`[helper-cap] revoked: terminal=${id}`)
      usageLimitScheduler?.onExit(id)
      towerNewConversation?.onPtyExit(id) // T1053 (before the held notifications are dropped)
      notifyHold?.onPtyExit(id) // T0788: the notifications held for it are dropped
      towerQuestionHandlers?.terminalEnded(id) // T0607: questions it asked / was asked → cancelled
      interruptedAgents.remove(id, 'pty-ended') // T0766: closed / restarted / resumed tab
      claudeSessionPersistence.persist() // T0642: its claude session is no longer stored
      towerRolePersistence.persist() // T0949: nor its Tower declaration
      workerLaunchPersistence.persist() // BUG-263 / T1068: nor its Worker launch
      ptyUploadDisposer.onPtyExit(id) // T0835: its staged uploads (after the restart grace)
      towerCards?.terminalEnded(id) // T0905: its turn cards (exit / kill, so ⏻ restart too)
    },
    // PLAN-055 B1 / T0766: the tabs the recovery interrupts — taken before it clears their session ids
    onAgentsInterrupted: (sources) => {
      const snapshot = buildInterruptedAgentSnapshot(sources, {
        nameOf: id => claudeSessionNameRecords.get(id)?.name ?? null,
        now: Date.now(),
      })
      if (snapshot.length === 0) {
        logger.log(`[interrupted-agents] recovery interrupted no agent tab (${sources.length} PTY(s) rebuilt as shells)`)
        return
      }
      interruptedAgents.record(snapshot)
    },
    // T0607: the Terminal Server recovery cancels every pending tower question
    // T0642: and drops every claude session id (the rebuilt PTYs run no claude)
    // T0766: except those of the interrupted tabs (`getInterrupted`), kept for `--resume`
    onServerRecovery: () => {
      towerQuestionHandlers?.serverRecovered()
      claudeSessionPersistence.persist()
      towerRolePersistence.persist() // T0949: the rebuilt shells are other processes
      workerLaunchPersistence.persist() // BUG-263 / T1068: same (their new pids come with `pty:created`)
      towerNewConversation?.onServerRecovery() // T1053: every swap ends
      notifyHold?.onServerRecovery() // T0788: every held notification is dropped
      towerCards?.serverRecovered() // T0905: every PTY tab's turn cards
    },
    // T0642: a SessionStart hook sent a (new) session id
    // T0766: a listed interrupted tab whose claude started again (resumed) leaves the list
    // T0949 / BUG-230: a Tower's declaration / pid changed → tower-roles.json
    // T1053: a new `--set-role tower` ends a Tower's conversation swap (Q-5)
    onTowerRoleChange: (id) => {
      towerRolePersistence.persist()
      towerNewConversation?.onTowerRoleChange(id) // T1053
    },
    // BUG-263 / T1068: a dispatched Worker PTY was created / got its pid → worker-launches.json
    onWorkerLaunchChange: () => {
      workerLaunchPersistence.persist()
    },
    onClaudeSessionChange: (id) => {
      interruptedAgents.remove(id, 'session-start')
      claudeSessionPersistence.persist()
      towerNewConversation?.onClaudeSessionChange(id) // T1053
    },
    // T0609: a hook `blocked` entered / cleared → the windows' Worker badges
    // T0788: a held notification is sent once the tab no longer waits for the user
    onBlockedChange: (id) => {
      terminalAttention?.refresh(id)
      notifyHold?.onBlockedChange(id)
      towerNewConversation?.onBlockedChange(id) // T1053
    },
    // T0129 / T0575: BAT_REMOTE_PORT + the PTY's own capability as BAT_REMOTE_TOKEN (tower, or a
    // worker of its customEnv.BAT_TOWER_TERMINAL_ID) — no longer the server token
    helperEnv: (id, customEnv, envOpts) => buildLocalHelperEnv({
      id,
      customEnv,
      capabilities: localHelperCapabilities,
      endpoint: remoteServer.isRunning && remoteServer.port ? { port: remoteServer.port } : null,
      log: message => logger.log(message),
      ...(envOpts?.restricted ? { restricted: true } : {}), // BUG-245 / T1007: a restricted panel Worker
    }),
  }
}

/**
 * PLAN-036 T0400: Electron host deps for ClaudeAgentManager — the pre-DI
 * behaviour: events go to every window + broadcastHub, completion notifications
 * use Electron `Notification` (click focuses a window), and settings are read
 * fresh from `userData/settings.json` on every notification.
 */
function createElectronClaudeDeps(): ClaudeAgentManagerDeps {
  return {
    emit: createElectronClaudeEmit(getAllWindows),
    notifier: createElectronNotifier(Notification, getAllWindows),
    getSettings: () => {
      try {
        const parsed: unknown = JSON.parse(fsSync.readFileSync(path.join(app.getPath('userData'), 'settings.json'), 'utf-8'))
        return parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : {}
      } catch {
        return {} // settings file doesn't exist or is invalid
      }
    },
  }
}

/** Sync filter: windows whose registry entry's profileId matches `profileId`.
 *  Used to scope remote event broadcasts to the correct profile's windows. */
function getWindowsForProfile(profileId: string | null): BrowserWindow[] {
  // T0464: shared with the lifecycle tests — a window hidden to the tray stays in
  // windowMap and counts as live (the remote registry's countLiveWindows).
  return collectProfileWindows({
    profileId,
    registryEntries: windowRegistry.getCachedEntries(),
    windows: windowMap,
    // T0446 (BUG-112): a detached window belongs to its parent's profile (keyed by workspaceId, not a registry id).
    detachedWindows,
    detachedProfileId: (workspaceId) => senderBindingProfileId(resolveDetachedBindingSync(workspaceId)),
  })
}

/** Reverse lookup: find windowId from a WebContents (for IPC sender context) */
function getWindowIdByWebContents(wc: Electron.WebContents): string | null {
  for (const [id, win] of windowMap) {
    if (!win.isDestroyed() && win.webContents === wc) return id
  }
  return null
}

/** T0491: a live detached window still shows `workspaceId`. */
function isWorkspaceDetached(workspaceId: string): boolean {
  const win = detachedWindows.get(workspaceId)
  return !!win && !win.isDestroyed()
}

/** T0508: what a detach of `workspaceId` has to wait for (its previous window still going away), or null. */
function detachedTeardownPending(workspaceId: string): Promise<void> | null {
  const win = detachedWindows.get(workspaceId)
  return detachedTeardowns.pending(workspaceId, win && detachedCloseGuards.get(win))
}

/** T0446 (BUG-112): workspaceId of the detached window owning `wc`, null for any other sender. */
function getDetachedWorkspaceIdByWebContents(wc: Electron.WebContents): string | null {
  for (const [workspaceId, win] of detachedWindows) {
    if (!win.isDestroyed() && win.webContents === wc) return workspaceId
  }
  return null
}

function isLiveRegistryWindow(windowId: string | null): windowId is string {
  const win = windowId ? windowMap.get(windowId) : undefined
  return !!win && !win.isDestroyed()
}

/** T0446: a detached window's binding from the cached registry (sync, for event fan-out). */
function resolveDetachedBindingSync(workspaceId: string): SenderProfileBinding {
  const record = detachedWindowRecords.get(workspaceId)
  const parentId = record?.parentWindowId ?? null
  const parentEntry = isLiveRegistryWindow(parentId) ? windowRegistry.getCachedEntries().find(e => e.id === parentId) : undefined
  return resolveDetachedProfileBinding(record, parentEntry ? parentEntry.profileId ?? null : undefined)
}

/** T0446: a detached window's binding — its parent's, or the one recorded at detach time once the parent is gone. */
async function resolveDetachedBinding(workspaceId: string): Promise<SenderProfileBinding> {
  const record = detachedWindowRecords.get(workspaceId)
  const parentId = record?.parentWindowId ?? null
  let parentProfileId: string | null | undefined
  if (isLiveRegistryWindow(parentId)) {
    try {
      const parentEntry = await windowRegistry.getEntry(parentId)
      parentProfileId = parentEntry ? parentEntry.profileId ?? null : undefined
    } catch (err) {
      logger.warn(`[detached] parent ${parentId} entry unreadable for ${workspaceId}:`, err)
    }
  }
  return resolveDetachedProfileBinding(record, parentProfileId)
}

/**
 * T0446 (BUG-112): profile binding of an IPC sender — a registry window's own entry,
 * a detached workspace window's parent's (fail-closed `unresolved` when unknown).
 * Other senders have none. Handlers still get `getWindowIdByWebContents` (null for
 * a detached window); this only decides which profile the sender acts for.
 */
async function getSenderProfileBinding(wc: Electron.WebContents): Promise<SenderProfileBinding> {
  const windowId = getWindowIdByWebContents(wc)
  if (windowId) return { kind: 'bound', profileId: (await windowRegistry.getEntry(windowId))?.profileId ?? null }
  const workspaceId = getDetachedWorkspaceIdByWebContents(wc)
  if (workspaceId !== null) return resolveDetachedBinding(workspaceId)
  return { kind: 'bound', profileId: null }
}

const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
const GITHUB_REPO_URL = 'https://github.com/gowerlin/better-agent-terminal'

function buildMenu() {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'File',
      submenu: [
        {
          label: '📂 Open Application Data Folder',
          click: () => openFolder(app.getPath('userData'), 'app data folder'),
        },
        {
          label: '📋 Open Logs Folder',
          click: () => openFolder(logger.getLogsDir(), 'logs folder'),
        },
        {
          label: '💥 Open Crash Reports Folder',
          click: () => openFolder(getCrashesDir(), 'crash reports folder'),
        },
        ...appMenuHideItems(process.platform),
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        ...(isDevToolsEnabled() ? [{ role: 'toggleDevTools' as const }] : []),
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'GitHub Repository',
          click: () => shell.openExternal(GITHUB_REPO_URL)
        },
        {
          label: 'Report Issue',
          click: () => shell.openExternal(`${GITHUB_REPO_URL}/issues`)
        },
        {
          label: 'Releases',
          click: () => shell.openExternal(`${GITHUB_REPO_URL}/releases`)
        },
        { type: 'separator' },
        {
          // T0863 (D287): the menu is English, like the other items
          label: 'Check for Updates…',
          click: (_item, win) => runManualUpdateCheck((win instanceof BrowserWindow ? win : null) ?? BrowserWindow.getFocusedWindow() ?? [...windowMap.values()][0] ?? null)
        },
        { type: 'separator' },
        {
          label: 'About',
          click: () => {
            const focusedWin = BrowserWindow.getFocusedWindow() || [...windowMap.values()][0]
            if (focusedWin) {
              let upstreamVersion = 'unknown'
              let upstreamAuthor = 'TonyQ'
              let upstreamRepo = 'https://github.com/tony1223/better-agent-terminal'
              try {
                const versionJsonPath = path.join(app.getAppPath(), 'version.json')
                const versionData = JSON.parse(fsSync.readFileSync(versionJsonPath, 'utf-8'))
                upstreamVersion = versionData.upstream?.version ?? upstreamVersion
                upstreamAuthor = versionData.upstream?.author ?? upstreamAuthor
                upstreamRepo = versionData.upstream?.repo ?? upstreamRepo
              } catch {}
              dialog.showMessageBox(focusedWin, {
                type: 'info',
                title: 'About Better Agent Terminal',
                message: 'Better Agent Terminal',
                detail: `Version: ${app.getVersion()}

Author: Gower
Fork from: ${upstreamAuthor} — ${upstreamRepo}
Upstream version: ${upstreamVersion}

A terminal aggregator with multi-workspace support and Claude Agent integration.`
              })
            }
          }
        }
      ]
    }
  ]

  // Add Update menu item if update is available (T0863: opens that release's page, not /releases)
  if (updateCheckResult?.hasUpdate && updateCheckResult.latestRelease) {
    const release = updateCheckResult.latestRelease
    template.push({
      label: '🎉 Update Available!',
      submenu: [
        {
          label: `View ${release.tagName} on GitHub`,
          click: () => shell.openExternal(release.htmlUrl)
        }
      ]
    })
  }

  const menu = Menu.buildFromTemplate(template)
  Menu.setApplicationMenu(menu)
}

function createWindow(windowId: string, bounds?: { x: number; y: number; width: number; height: number }) {
  const win = new BrowserWindow({
    width: bounds?.width || 1400,
    height: bounds?.height || 900,
    x: bounds?.x,
    y: bounds?.y,
    minWidth: 800,
    minHeight: 600,
    show: true,
    backgroundColor: '#1a1a1a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    },
    frame: true,
    titleBarStyle: 'default',
    title: 'Better Agent Terminal',
    icon: nativeImage.createFromPath(path.join(__dirname, process.platform === 'win32' ? '../assets/icon.ico' : '../assets/icon.png'))
  })

  windowMap.set(windowId, win)

  if (process.platform === 'darwin') {
    const dockIcon = nativeImage.createFromPath(path.join(__dirname, '../assets/icon.png'))
    app.dock?.setIcon(dockIcon)
  }

  // Create managers once (shared across all windows)
  // Note: ptyManager is created in app.whenReady before startTerminalServer (T0108).
  // The guard below handles edge-case window creation before ready (should not occur normally).
  if (!ptyManager) {
    ptyManager = new PtyManager(createElectronPtyDeps())
  }
  if (!claudeManager) {
    claudeManager = new ClaudeAgentManager(createElectronClaudeDeps())
    // PLAN-068 W3 / T0905: a panel Tower's turn → a card (the store keeps it only for a panel Tower)
    claudeManager.setTurnResultListener((sessionId, text) => { towerCards?.offerPanelMessage(sessionId, text) })
  }
  if (!codexManager) codexManager = new CodexAgentManager(getAllWindows)

  const urlParam = `?windowId=${encodeURIComponent(windowId)}`
  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL + urlParam)
    if (windowMap.size === 1) win.webContents.openDevTools({ mode: 'detach' })
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'), { search: urlParam })
  }

  guardWindowNavigation(win)

  setupResizeThrottle(win, `window-${windowId.slice(0, 12)}`)

  // Save window bounds on move/resize (debounced)
  let boundsTimer: ReturnType<typeof setTimeout> | null = null
  const saveBounds = () => {
    if (boundsTimer) clearTimeout(boundsTimer)
    boundsTimer = setTimeout(() => {
      if (win.isDestroyed()) return
      const b = win.getBounds()
      windowRegistry.getEntry(windowId).then(entry => {
        if (entry) {
          entry.bounds = b
          entry.lastActiveAt = Date.now()
          windowRegistry.saveEntry(entry)
        }
      })
    }, 1000)
  }
  win.on('moved', saveBounds)
  win.on('resized', saveBounds)

  win.on('close', (e) => {
    if (isAppQuitting) {
      // App quitting (Cmd+Q): save handled by before-quit, just let it close
      return
    }

    e.preventDefault()
    windowRegistry.getEntry(windowId).then(async (entry) => {
      if (!entry?.profileId) {
        // No profile — just close and remove entry
        await windowRegistry.removeEntry(windowId)
        win.destroy()
        rebuildTrayMenu()
        return
      }

      // Count how many windows this profile currently has open
      const allEntries = await windowRegistry.readAll()
      const profileWindowCount = allEntries.filter(e =>
        e.profileId === entry.profileId && windowMap.has(e.id)
      ).length

      const minimizeToTray = isMinimizeToTrayEnabled()

      if (profileWindowCount <= 1) {
        if (minimizeToTray) {
          // Last window — minimize to tray instead of closing
          win.hide()
          return
        }
        // Last window in profile — preserve snapshot but mark profile inactive
        await profileManager.deactivateProfile(entry.profileId!)
        win.destroy()
        rebuildTrayMenu()
        return
      }

      // No workspaces — silently remove from profile without asking
      if (!entry.workspaces || entry.workspaces.length === 0) {
        const profileId = entry.profileId!
        await windowRegistry.removeEntry(windowId)
        await profileManager.save(profileId).catch(() => { /* ignore */ })
        const remaining = (await windowRegistry.readAll()).filter(e =>
          e.profileId === profileId && windowMap.has(e.id) && e.id !== windowId
        )
        if (remaining.length === 0) {
          await profileManager.deactivateProfile(profileId)
        }
        win.destroy()
        rebuildTrayMenu()
        return
      }

      // Multiple windows — ask user (even when minimizeToTray is enabled)
      const buttons = minimizeToTray
        ? ['Remove from profile', 'Minimize to tray', 'Cancel']
        : ['Remove from profile', 'Close only', 'Cancel']
      const detail = minimizeToTray
        ? 'Remove from profile: this window won\'t be restored next time.\nMinimize to tray: hide this window but keep it in the profile.'
        : 'Remove from profile: this window won\'t be restored next time.\nClose only: preserve it in the profile for next launch.'

      const { response } = await dialog.showMessageBox(win, {
        type: 'question',
        buttons,
        defaultId: 1,
        cancelId: 2,
        title: 'Close Window',
        message: 'How do you want to close this window?',
        detail,
      })

      if (response === 2) return // Cancel

      if (response === 0) {
        // Remove from profile: delete entry, then save remaining windows
        const profileId = entry.profileId!
        await windowRegistry.removeEntry(windowId)
        await profileManager.save(profileId).catch(() => { /* ignore */ })
        // If that was the last open window for this profile, deactivate it
        const remaining = (await windowRegistry.readAll()).filter(e =>
          e.profileId === profileId && windowMap.has(e.id) && e.id !== windowId
        )
        if (remaining.length === 0) {
          await profileManager.deactivateProfile(profileId)
        }
        win.destroy()
        rebuildTrayMenu()
        return
      }

      // response === 1: Close only / Minimize to tray
      if (entry.profileId) {
        await profileManager.save(entry.profileId).catch(() => { /* ignore */ })
      }
      if (minimizeToTray) {
        win.hide()
      } else {
        win.destroy()
        rebuildTrayMenu()
      }
    }).catch(() => { /* ignore */ })
  })

  win.on('closed', () => {
    windowMap.delete(windowId)
    noteRemoteWindowClosed()
    rebuildTrayMenu()
    // Close detached windows that were opened from this window
    // (for now close all detached — same as before)
    if (windowMap.size === 0) {
      // T0504: a live detached window stays registered until its own 'closed' (after its flush-save).
      for (const [workspaceId, dw] of [...detachedWindows]) {
        if (!dw.isDestroyed()) {
          dw.close()
        } else {
          detachedWindows.delete(workspaceId)
          detachedWindowRecords.delete(workspaceId)
        }
      }
    }
  })

  // Rebuild tray menu after window title is available
  win.webContents.on('page-title-updated', () => rebuildTrayMenu())

  return win
}

/**
 * T0384: hold exactly the distros of the persisted WSL profiles (no-op off Windows).
 * T0830: profiles with `wslKeepAlive: false` are left out (`keepAliveProfileDistros`).
 */
async function syncWslKeepAlive(reason: string): Promise<void> {
  if (process.platform !== 'win32') return
  try {
    const { profiles } = await profileManager.list()
    const distros = keepAliveProfileDistros(profiles)
    wslKeepAlive.sync(distros)
    logger.log(`[wsl-keepalive] sync (${reason}): ${distros.length ? distros.join(', ') : 'none'}`)
  } catch (err) {
    logger.error(`[wsl-keepalive] sync (${reason}) failed: ${err}`)
  }
}

/**
 * Resolves once the SSH subprocesses it started tearing down (wizard tunnels, every
 * remote profile's client and tunnel) exited, at most DISCONNECT_ALL_TIMEOUT_MS
 * (T0464); the synchronous teardown below runs meanwhile. Never rejects.
 */
async function cleanupAllProcesses(): Promise<void> {
  try { wslKeepAlive.stopAll() } catch { /* ignore */ }
  // T0387: never leave an SSH wizard verification tunnel (`ssh -L`) behind.
  const wizardTunnelsClosed = Promise.resolve().then(() => closeAllSshWizardTunnels())
  // T0463 / T0464: every profile's client (and its SSH tunnel), all at once.
  const remoteClientsClosed = remoteConnections.disconnectAll(DISCONNECT_ALL_TIMEOUT_MS)
  try { remoteServer.stop() } catch { /* ignore */ }
  try { claudeManager?.killAll() } catch { /* ignore */ }
  try { claudeManager?.dispose() } catch { /* ignore */ }
  try { codexManager?.killAll() } catch { /* ignore */ }
  try { codexManager?.dispose() } catch { /* ignore */ }
  try { workerCloseScheduler?.dispose() } catch { /* ignore */ }
  try { terminalQueryHandlers?.dispose() } catch { /* ignore */ }
  try { towerQuestionHandlers?.dispose() } catch { /* ignore */ }
  try { terminalAttention?.dispose() } catch { /* ignore */ }
  try { usageLimitScheduler?.dispose() } catch { /* ignore */ }
  try { towerNewConversation?.dispose() } catch { /* ignore */ }
  try { notifyHold?.dispose() } catch { /* ignore */ }
  try { ptyManager?.dispose() } catch { /* ignore */ }
  claudeManager = null
  codexManager = null
  sessionManagerMap.clear()
  ptyManager = null
  const t0 = Date.now()
  const settled = await settleWithin([wizardTunnelsClosed, remoteClientsClosed], DISCONNECT_ALL_TIMEOUT_MS)
  logger.log(`[quit] ssh subprocesses ${settled ? 'exited' : `still running after ${DISCONNECT_ALL_TIMEOUT_MS}ms — not waiting longer`} (${Date.now() - t0}ms)`)
}

// Handle launch arguments (kept for backward compat but no longer spawns processes)
const profileArg = process.argv.find(a => a.startsWith('--profile='))
const launchProfileId = profileArg ? profileArg.split('=')[1] || null : null

const windowRegistry = new WindowRegistry()
profileManager.setWindowRegistry(windowRegistry)

// PLAN-018 T0183 — path sandbox: rebuild the workspace allowlist from every
// registered window entry. Called at startup and on every workspace:save.
async function syncPathGuardFromRegistry(): Promise<void> {
  try {
    const entries = await windowRegistry.readAll()
    const paths: string[] = []
    for (const entry of entries) {
      const workspaces = (entry.workspaces as Array<{ folderPath?: string }> | undefined) || []
      for (const ws of workspaces) {
        if (ws?.folderPath) paths.push(ws.folderPath)
      }
    }
    rebuildWorkspaceAllowlist(paths)
  } catch (err) {
    logger.warn('[path-guard] syncFromRegistry failed:', err)
  }
}

// PLAN-036 T0406 — headless fs sandbox: a remote-profile connection hands its
// server the workspace roots of every window bound to that profile (client form;
// RemoteClient.invoke converts them with the profile's PathTranslator). Pushed
// after every auth (RemoteClient) and after workspace:save / workspace:load of a
// bound window. Local windows never push.
function bindRemoteClient(client: RemoteClient, profileId: string): RemoteClient {
  client.setWorkspaceRootsProvider(async () => collectWorkspaceRoots(await windowRegistry.readAll(), profileId))
  // T0443: status is computed from the profile's registry entry, so a ping from a
  // candidate that is not (or no longer) the entry's client is harmless.
  client.setStatusChangeListener(() => pushRemoteClientStatus(profileId))
  return client
}

/**
 * T0463 (PLAN-039): a window closed. A profile left without any live window
 * (getWindowsForProfile: registry and detached windows; a window hidden to the
 * tray still counts) has its connection released by the registry after the idle
 * grace, counted again at expiry. The closed window's registry entry may already
 * be gone, so every profile with a connection is checked.
 */
function noteRemoteWindowClosed(): void {
  for (const [profileId, result] of remoteConnections.noteAnyWindowClosed()) {
    if (result === 'scheduled' && remoteConnections.pendingRelease(profileId) === 'idle') logger.log(`[remote] profile ${profileId} has no window left — releasing its connection in ${IDLE_GRACE_MS / 1000}s unless a window returns`)
  }
}

/** T0464 (T0459 Q3): two profiles on one server are allowed, but logged. */
function warnSameTargetProfiles(profileId: string | null, outcome: { target: { host: string; port: number }; sameTargetProfileIds: string[] }): void {
  const warning = describeSameTargetWarning(profileId ?? '(unbound)', outcome.target, outcome.sameTargetProfileIds)
  if (warning) logger.warn(warning)
}

/** T0463: the profile's own client while it is connected (null otherwise). */
function liveRemoteClient(profileId: string | null | undefined): RemoteClient | null {
  if (!profileId || !remoteConnections.isProfileLive(profileId)) return null
  return remoteConnections.get(profileId)?.client ?? null
}

// T0443: last status pushed per profile — identical pings (a client's own
// disconnect() plus the entry change around it) are sent once.
const lastPushedRemoteStatus = new Map<string, string>()

/** T0443: push `remote:client-status-changed` to the windows bound to each profile. */
function pushRemoteClientStatus(...profileIds: Array<string | null | undefined>): void {
  const pushes = planProfileStatusPushes(profileIds, (profileId) => remoteConnections.connectionState(profileId), lastPushedRemoteStatus)
  for (const status of pushes) {
    logger.log(`[remote-status] profile ${status.profileId} → ${status.state}${status.reason ? ` (${status.reason})` : ''}`)
    for (const win of getWindowsForProfile(status.profileId)) {
      win.webContents.send(REMOTE_CLIENT_STATUS_CHANGED_CHANNEL, status)
    }
  }
  // T0513 (BUG-123): an open Profile dialog (any window) re-reads `remote:profile-connection-states`.
  if (pushes.length > 0) {
    for (const win of getAllWindows()) {
      if (!win.isDestroyed()) win.webContents.send(REMOTE_PROFILE_CONNECTIONS_CHANGED_CHANNEL)
    }
  }
}

/** T0513 (BUG-123): this machine's connection + live windows per profile, for the Profile dialog's status light. */
function getProfileConnectionSnapshots() {
  const profileIds = [
    ...remoteConnections.profileIds(),
    ...windowRegistry.getCachedEntries().map(e => e.profileId),
  ]
  return planProfileConnectionSnapshots(
    profileIds,
    (profileId) => remoteConnections.has(profileId),
    (profileId) => remoteConnections.connectionState(profileId),
    (profileId) => getWindowsForProfile(profileId).length,
  )
}

function syncRemoteWorkspaceRoots(windowProfileId: string | null | undefined): void {
  const entry = windowProfileId ? remoteConnections.get(windowProfileId) : undefined
  const client = entry?.client
  if (!entry || !client || !shouldSyncWorkspaceRoots(windowProfileId, entry.profileId, client.isConnected)) return
  void client.syncWorkspaceRoots()
}

type SnapshotLoadResult =
  | { kind: 'ok'; snapshot: ProfileSnapshot | null }
  | ({ kind: 'remote-unreachable' } & RemoteProfileFailure)

async function loadProfileSnapshotDetailed(profileId: string): Promise<SnapshotLoadResult> {
  const profileEntry = await profileManager.getProfile(profileId)
  if (profileEntry?.type === 'remote' && profileEntry.remoteHost && profileEntry.remoteToken) {
    if (!profileEntry.remoteFingerprint) {
      logger.warn(`[profile] remote profile ${profileId} is missing remoteFingerprint — refusing to connect (legacy plaintext setup, please re-pair)`)
      return {
        kind: 'remote-unreachable',
        reason: 'trust',
        host: profileEntry.remoteHost,
        port: profileEntry.remotePort || 9876,
        label: profileEntry.name || profileId,
        error: 'Profile has no pinned server fingerprint (legacy setup)',
      }
    }

    const host = profileEntry.remoteHost
    const port = profileEntry.remotePort || 9876
    const label = profileEntry.name || profileId
    const token = profileEntry.remoteToken
    // T0463 (PLAN-039): the profile's own registry entry. A live client for the same
    // target + pin is reused (no second handshake); otherwise a candidate connects
    // pinned and only replaces the entry's client on success (T0430 / T0442) — a
    // failed candidate is disconnected so its SSH tunnel / reconnect timer go too.
    // Other profiles' connections are never touched.
    const outcome = await remoteConnections.connect({
      profileId,
      profile: profileEntry,
      request: { host, port, token },
      run: (client, expectedFingerprint) => client.connect(host, port, token, undefined, expectedFingerprint),
    }).catch((err: unknown) => ({ kind: 'threw' as const, err }))
    pushRemoteClientStatus(profileId)
    switch (outcome.kind) {
      case 'threw': {
        const message = outcome.err instanceof Error ? outcome.err.message : String(outcome.err)
        logger.error(`[profile] remote profile ${profileId} connect threw:`, message)
        return { kind: 'remote-unreachable', reason: 'unreachable', host, port, label, error: message }
      }
      case 'reject':
        logger.warn(`[profile] remote connect refused for profile ${profileId} (${host}:${port}) [${outcome.errorCode}]: ${outcome.error}`)
        return { kind: 'remote-unreachable', reason: 'trust', host, port, label, error: outcome.error }
      case 'limit':
        logger.warn(`[profile] remote connect refused for profile ${profileId} (${host}:${port}): ${outcome.cap} remote profiles already connected`)
        return { kind: 'remote-unreachable', reason: 'limit', host, port, label, limit: outcome.cap, error: `Too many remote profiles connected at once (limit ${outcome.cap})` }
      case 'aborted':
        return { kind: 'remote-unreachable', reason: 'unreachable', host, port, label, error: 'Connection was torn down while connecting' }
      case 'failed': {
        const result = outcome.result
        const reason = classifyConnectFailure(result)
        logger.error(`[profile] remote connect failed for profile ${profileId} (${host}:${port}) [${reason}/${result.errorCode ?? 'unknown'}]: ${result.error ?? 'unknown'}`)
        return { kind: 'remote-unreachable', reason, host, port, label, error: result.error }
      }
      case 'reuse':
        logger.log(`[profile] remote profile ${profileId} → reusing its verified client (${host}:${port})`)
        break
      case 'connected':
        warnSameTargetProfiles(profileId, outcome)
        break
    }
    const client = outcome.client
    const targetProfileId = profileEntry.remoteProfileId || 'default'
    try {
      const snapshot = await client.invoke('profile:load-snapshot', [targetProfileId]) as ProfileSnapshot | null
      logger.log(`[profile] remote profile ${profileId} → got ${snapshot?.windows?.length ?? 0} window(s) from remote (target: ${targetProfileId})`)
      return { kind: 'ok', snapshot }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      const reason = classifyInvokeFailure(err)
      logger.error(`[profile] remote profile ${profileId} snapshot fetch failed [${reason}]: ${message}`)
      return { kind: 'remote-unreachable', reason, host, port, label, error: message }
    }
  }

  return { kind: 'ok', snapshot: await profileManager.loadSnapshot(profileId) }
}

function showRemoteProfileFailureDialog(failure: RemoteProfileFailure): void {
  // T0464 / T0491: every reason follows the UI language (main has no i18next).
  const { title, message, detail, ok } = describeRemoteProfileFailure(failure, { lang: readPersistedSettingsSync()?.language, idleGraceMs: IDLE_GRACE_MS })
  dialog.showMessageBox({
    type: 'warning',
    title,
    message,
    detail,
    buttons: [ok],
  }).catch(() => { /* ignore */ })
}

async function pickFallbackProfileId(excludeProfileId: string): Promise<string | null> {
  const { profiles } = await profileManager.list()
  const local = profiles.filter(p => p.type !== 'remote' && p.id !== excludeProfileId)
  if (local.length > 0) {
    return (local.find(p => p.id === 'default') || local[0]).id
  }
  const other = profiles.find(p => p.id !== excludeProfileId)
  return other?.id || null
}

app.whenReady().then(async () => {
  // BUG-210 / T0825 (D268): only the instance holding the single-instance lock starts up. A second instance
  // hands its argv to the running BAT (`second-instance`) and does nothing else, but its `app.quit()` at the
  // lock check (before ready) does not stop this callback: Electron still emits `ready` (T0823 e2e-measured).
  // Without the return it built the tray, ran `UpgradeInterruptionCheck.begin()` and `startTerminalServer()`
  // until it exited — and once the running BAT had quit, that forked a new Terminal Server.
  // T0823: the installer's request process returns too, with or without the lock — no window, no record read,
  // no Terminal Server fork (holding the lock it only stops a kept server, see `installerQuitWithoutApp`).
  if (!gotTheLock || installerQuitRequestProcess) {
    if (!gotTheLock) logger.log('[startup] second instance: handed off to the running BAT, skipping startup')
    return
  }
  const t0 = Date.now()
  // Already initialized by app-paths-bootstrap (T0485) — this only re-applies the settings.
  logger.init(app.getPath('userData'), readLoggingConfigSync())
  // The bundle has loaded: stop mirroring console.error into the disk log.
  endEarlyCrashCapture()
  for (const line of describeMigrationReport(migrationReport)) {
    const text = `[userdata-migration] ${line.message}`
    if (line.level === 'error') logger.error(text)
    else if (line.level === 'warn') logger.warn(text)
    else logger.log(text)
  }
  logger.log(`[startup] ═══════════════════════════════════════`)
  logger.log(`[startup] app.whenReady fired at +${t0 - _t0}ms from IPC reg, +${t0 - _processStart}ms from process`)
  // T0732 / BUG-179 (D198): rotate <userData>/Logs/bat-scripts.log once per startup. Here because
  // the logs dir is known (logger.init ran in app-paths-bootstrap) and nothing in this process has
  // written the file yet: its writers are the RemoteServer handlers (mirrorToBatScripts; the server
  // starts later in this callback) and helpers inside PTYs (no window exists yet). Never throws.
  const batScriptsLogDir = logger.getLogsDir()
  if (batScriptsLogDir) rotateBatScriptsLog(batScriptsLogDir, { log: message => logger.log(message) })
  app.setPath('crashDumps', getCrashesDir())
  crashReporter.start({
    submitURL: '',
    uploadToServer: false,
    compress: false,
  })
  logger.log(`[startup] crashDumps path: ${app.getPath('crashDumps')}`)
  // BUG-119: setPath('crashDumps') clears Chromium's path cache — userData must still be
  // the directory app-paths-bootstrap chose.
  if (app.getPath('userData') !== resolvedUserData) {
    logger.error(`[userdata-migration] userData drifted: getPath('userData')=${app.getPath('userData')} expected=${resolvedUserData}`)
  }

  // T0533 / BUG-136: record the GPU feature status (baseline, at each GPU crash, and whenever
  // it changes) so a log shows whether Chromium fell back to software rendering. Logging only.
  // The baseline waits for the first gpu-info-update: before it, getGPUFeatureStatus() returns
  // a placeholder with every feature disabled_software / disabled_off.
  const gpuStatusLog = createGpuStatusLog({
    getFeatureStatus: () => app.getGPUFeatureStatus(),
    log: message => logger.log(message),
    warn: message => logger.warn(message),
  })
  app.on('gpu-info-update', () => gpuStatusLog.onGpuInfoUpdate())
  setTimeout(() => gpuStatusLog.logBaselineIfMissing(), GPU_BASELINE_FALLBACK_MS).unref()
  void app.getGPUInfo('basic').then(
    info => logger.log(`[gpu] info: ${summarizeGpuInfo(info)}`),
    err => logger.warn(`[gpu] getGPUInfo('basic') failed: ${err instanceof Error ? err.message : String(err)}`),
  )

  app.on('render-process-gone', (_event, _webContents, details) => {
    logger.error(`[CRASH] render-process-gone reason=${details.reason} exitCode=${details.exitCode}`)
  })

  app.on('child-process-gone', (_event, details) => {
    logger.error(`[CRASH] child-process-gone type=${details.type} reason=${details.reason} exitCode=${details.exitCode}`)
    const gpuCrash = gpuStatusLog.onChildProcessGone(details)
    // T0669 / BUG-164: every window (detached ones too) redraws its visible terminal once the
    // GPU process is back — xterm's canvas layers and glyph atlas come back blank.
    if (details.type === 'GPU') {
      for (const win of getAllWindows()) win.webContents.send('system:gpu-process-gone', { crash: gpuCrash })
    }
  })

  // Register voice handlers only after app is ready because it installs
  // permission handling on session.defaultSession.
  registerVoiceHandlers(getAllWindows)
  // T0802 / D247: whisper availability, once, in a child process, a few seconds after ready (not at startup)
  startVoiceAvailabilityCheck()
  // PLAN-064 / T0827: Linux only — fc-list for Chinese / emoji fonts, once, a few seconds after ready
  // (off Linux the handlers answer unknown(not-linux) and nothing is scheduled)
  registerLinuxFontCheckHandlers(getAllWindows)
  startLinuxFontCheck()
  // T1015 (U-112: B): the BAT agy plugin's one-click install — 🔴 local ipcMain.handle only (not a helper channel,
  // not proxied), runs only when the user presses the Inbox hint's button, refused for a remote-profile window
  ipcMain.handle(AGY_PLUGIN_INSTALL_CHANNEL, async (event) =>
    handleAgyPluginInstall({ senderIsLocal: await senderIsLocalWindow(event.sender) }, agyPluginInstaller, logger))
  // PLAN-038 U1 / T0832: staged uploads under <userData>/uploads — TTL sweep now and every hour
  uploadStaging.startSweeper()

  // Create system tray icon
  try {
    const trayIconName = process.platform === 'win32' ? 'icon.ico' : 'icon.png'
    // In dev: assets/ is relative to electron/ output dir
    // In packaged app: assets/ is at app root (included in files[])
    const devPath = path.join(__dirname, '..', 'assets', trayIconName)
    const packagedPath = path.join(app.getAppPath(), 'assets', trayIconName)
    const iconFile = fsSync.existsSync(devPath) ? devPath : packagedPath
    const trayIcon = nativeImage.createFromPath(iconFile).resize({ width: 16, height: 16 })
    tray = new Tray(trayIcon)
    tray.setToolTip('Better Agent Terminal')
    rebuildTrayMenu()
    tray.on('double-click', () => {
      const wins = BrowserWindow.getAllWindows()
      if (wins.length > 0) {
        wins.forEach(w => { w.show(); w.focus() })
      }
    })
    logger.log('[startup] system tray created')
  } catch (err) {
    logger.error('[startup] failed to create system tray:', err)
  }

  // T0576: the previous process's capability records, before any PTY / Terminal Server reconnect
  loadLocalHelperCapabilities()
  loadClaudeSessions() // T0642: same moment, same reason
  loadTowerRoles() // T0949: same moment, same reason
  loadWorkerLaunches() // BUG-263 / T1068: same moment, same reason

  // T0949 / BUG-230: a window that finished loading (startup, View→Reload) gets `terminal:role-changed`
  // of every Tower main knows — a reattach can restore them before any window exists (PTY holder
  // reattach at startup), and the renderer keeps Towers in memory only
  app.on('browser-window-created', (_event, win) => {
    win.webContents.on('did-finish-load', () => {
      const changes = towerRolePersistence.roleChanges()
      if (changes.length === 0) return
      for (const change of changes) {
        try {
          win.webContents.send(ROLE_CHANGED_CHANNEL, change)
        } catch { /* window closing */ }
      }
      logger.log(`[tower-role] window loaded: sent ${changes.length} Tower declaration(s)`)
    })
  })
  // PLAN-072 #1 / T1046 (D685): Windows ends the session → one synchronous record per process (Electron sends
  // `session-end` to every window, the recorder writes once). Only `session-end`, never `query-session-end`;
  // no `preventDefault`, no flush-save (nothing asynchronous runs before the process ends).
  if (process.platform === 'win32') {
    app.on('browser-window-created', (_event, win) => {
      win.on('session-end', (event) => sessionEndRecorder.record(event.reasons))
    })
  }
  // T1025 / BUG-254: `did-finish-load` comes before React registers the renderer's listeners
  // (measured on the PTY holder reattach: sent at +261 ms from whenReady, App's first effect 23 ms
  // later), so those events are lost. The window asks again once it is ready (workspaces loaded).
  ipcMain.handle('terminal:resend-tower-roles', (event) => { // = RESEND_TOWER_ROLES_CHANNEL (literal: BUG-095 guard)
    const sender = event.sender
    const sent = sendTowerRoleChanges(towerRolePersistence.roleChanges(), (channel, change) => sender.send(channel, change))
    if (sent > 0) logger.log(`[tower-role] window ready: sent ${sent} Tower declaration(s)`)
    return sent
  })

  // Initialize PtyManager before starting Terminal Server so TCP reconnect can use it (T0108)
  if (!ptyManager) {
    ptyManager = new PtyManager(createElectronPtyDeps())
    // T0112: Provide re-fork callback so PtyManager can restart the server after a crash
    ptyManager.onRequestNewServer = reforkTerminalServer
  }

  // T0377: kick off elevation detection early (non-blocking; launch-command builders await it)
  void ensureElevationApplied()

  // PLAN-063 / T0821: the previous run's version, read before this run writes its own
  upgradeInterruptionCheck = new UpgradeInterruptionCheck({
    filePath: path.join(app.getPath('userData'), LAST_RUN_VERSION_FILE),
    currentVersion: app.getVersion(),
    logger,
  })
  upgradeInterruptionCheck.begin()
  // T0823: the installer asked the previous BAT to quit normally → what it ended (read once, deleted)
  upgradeInterruptionCheck.noteInstallerQuit(takeInstallerQuitRecord(path.join(app.getPath('userData'), INSTALLER_QUIT_RECORD_FILE), logger))
  // PLAN-072 #1 / T1046: Windows ended the previous BAT's session → what it recorded (read once, deleted)
  upgradeInterruptionCheck.noteSessionEnd(takeSessionEndRecord(path.join(app.getPath('userData'), SESSION_END_RECORD_FILE), logger))

  // Start Terminal Server (PLAN-008 Phase 2) as independent background process
  await startTerminalServer()

  // T0821: an upgrade ended the terminals → the notice (pull, once) and its agent tabs (T0766 list)
  await finishUpgradeInterruptionCheck()

  // Load user-defined custom CLIs from disk
  try {
    const dataPath = path.join(app.getPath('userData'), 'custom-clis.json')
    const data = await fs.readFile(dataPath, 'utf-8')
    const clis = JSON.parse(data) as CustomCliDefinition[]
    for (const cli of clis) {
      agentRegistry.registerCustomCli(cli)
    }
    logger.log(`[startup] loaded ${clis.length} custom CLIs`)
  } catch {
    // No custom CLIs file yet — normal on first run
  }

  // Ensure profile system is initialized (migrates from workspaces.json on first run)
  const migratedEntries = await windowRegistry.ensureInitialized()

  // If migration just happened (first run after upgrade), save migrated data as profile snapshot
  // BEFORE clearing windows.json, so workspaces aren't lost
  if (migratedEntries.length > 0) {
    const profileIds = [...new Set(migratedEntries.filter(e => e.profileId).map(e => e.profileId!))]
    for (const pid of profileIds) {
      const saved = await profileManager.save(pid).catch(() => false)
      logger.log(`[startup] saved migration snapshot for profile ${pid}: ${saved}`)
    }
  }

  // Collect window IDs to create
  const windowsToCreate: { id: string; bounds?: { x: number; y: number; width: number; height: number } }[] = []

  // Clear windows.json — it's purely runtime state, snapshots are the source of truth
  await windowRegistry.clear()

  // Helper: apply a snapshot's windows into the registry
  const applySnapshot = async (profileId: string, snapshot: ProfileSnapshot): Promise<number> => {
    if (!snapshot || snapshot.windows.length === 0) return 0
    for (const winSnap of snapshot.windows) {
      const entry = await windowRegistry.createEntry({ profileId })
      entry.workspaces = winSnap.workspaces
      entry.activeWorkspaceId = winSnap.activeWorkspaceId
      entry.activeGroup = winSnap.activeGroup
      entry.terminals = winSnap.terminals
      entry.activeTerminalId = winSnap.activeTerminalId
      entry.bounds = winSnap.bounds
      await windowRegistry.saveEntry(entry)
      windowsToCreate.push({ id: entry.id, bounds: winSnap.bounds })
    }
    return snapshot.windows.length
  }

  // Helper: restore windows for a profile at startup
  const restoreFromSnapshot = async (profileId: string): Promise<{ count: number; unreachable?: RemoteProfileFailure }> => {
    const result = await loadProfileSnapshotDetailed(profileId)
    if (result.kind === 'remote-unreachable') {
      return { count: 0, unreachable: { reason: result.reason, host: result.host, port: result.port, label: result.label, error: result.error, limit: result.limit } }
    }
    if (!result.snapshot) return { count: 0 }
    return { count: await applySnapshot(profileId, result.snapshot) }
  }

  // Track remote-unreachable failures so we can show a dialog once windows exist
  const unreachableFailures: RemoteProfileFailure[] = []

  if (launchProfileId) {
    // --profile= launch: restore that profile's windows
    const { count, unreachable } = await restoreFromSnapshot(launchProfileId)
    if (unreachable) unreachableFailures.push(unreachable)
    if (count === 0 && !unreachable) {
      // No snapshot — create empty window
      const entry = await windowRegistry.createEntry({ profileId: launchProfileId })
      windowsToCreate.push({ id: entry.id })
    }
    if (!unreachable) await profileManager.activateProfile(launchProfileId)
    logger.log(`[startup] profile launch ${launchProfileId} → ${windowsToCreate.length} window(s)`)

    // Remote unreachable and no other windows — fall back to any available profile
    if (unreachable && windowsToCreate.length === 0) {
      const fallbackId = await pickFallbackProfileId(launchProfileId)
      if (fallbackId) {
        logger.log(`[startup] remote launch profile unreachable, falling back to ${fallbackId}`)
        const { count: fbCount, unreachable: fbUnreachable } = await restoreFromSnapshot(fallbackId)
        if (fbUnreachable) unreachableFailures.push(fbUnreachable)
        await profileManager.activateProfile(fallbackId)
        if (fbCount === 0) {
          const entry = await windowRegistry.createEntry({ profileId: fallbackId })
          windowsToCreate.push({ id: entry.id })
        }
      } else {
        const entry = await windowRegistry.createEntry({ profileId: launchProfileId })
        windowsToCreate.push({ id: entry.id })
      }
    }
  } else {
    // Normal launch: restore windows for all active profiles
    let activeProfileIds = await profileManager.getActiveProfileIds()
    logger.log(`[startup] active profiles: ${activeProfileIds.join(', ') || '(none)'}`)

    // If no active profiles, fallback to default or first local profile
    if (activeProfileIds.length === 0) {
      const { profiles } = await profileManager.list()
      const fallback = profiles.find(p => p.id === 'default') || profiles.find(p => p.type === 'local') || profiles[0]
      const fallbackId = fallback?.id || 'default'
      activeProfileIds = [fallbackId]
      await profileManager.activateProfile(fallbackId)
      logger.log(`[startup] no active profiles, falling back to ${fallbackId}`)
    }

    for (const pid of activeProfileIds) {
      const { count, unreachable } = await restoreFromSnapshot(pid)
      if (unreachable) unreachableFailures.push(unreachable)
      logger.log(`[startup] restored ${count} window(s) from profile ${pid}${unreachable ? ' (remote unreachable)' : ''}`)
    }

    // If no windows (all snapshots empty or remote unreachable), create one empty window
    if (windowsToCreate.length === 0) {
      // Prefer a local fallback when the only active profiles were remote-unreachable
      let fallbackPid = activeProfileIds[0]
      if (unreachableFailures.length > 0) {
        const localFallback = await pickFallbackProfileId(fallbackPid)
        if (localFallback) {
          fallbackPid = localFallback
          await profileManager.activateProfile(localFallback)
          const { count } = await restoreFromSnapshot(localFallback)
          if (count > 0) {
            logger.log(`[startup] fell back to local profile ${localFallback} → ${count} window(s)`)
          }
        }
      }
      if (windowsToCreate.length === 0) {
        const entry = await windowRegistry.createEntry({ profileId: fallbackPid })
        windowsToCreate.push({ id: entry.id })
        logger.log(`[startup] created empty window for profile ${fallbackPid}`)
      }
    }
  }

  // PLAN-018 T0183 — seed path-guard before any renderer loads so FileTree /
  // workspace-open flows can read folderPath immediately.
  await syncPathGuardFromRegistry()
  logger.log(`[startup] path-guard seeded with ${(await windowRegistry.readAll()).reduce((n, e) => n + ((e.workspaces as any[])?.length || 0), 0)} workspace(s)`)

  const t1 = Date.now()
  buildMenu()
  logger.log(`[startup] buildMenu: ${Date.now() - t1}ms`)
  remoteServer.configDir = app.getPath('userData')

  // T0129: Auto-start RemoteServer so PTY terminals get BAT_REMOTE_PORT/TOKEN env vars
  // T0218 (PLAN-021): Resolve port from env > settings.json > default.
  const startupPort = readRemotePortSync()
  try {
    await remoteServer.start(startupPort)
    logger.log(`[startup] RemoteServer auto-started on port ${remoteServer.port}`)
  } catch (err) {
    logger.warn(
      `[startup] RemoteServer auto-start failed on port ${startupPort} (non-blocking):`,
      err
    )
  }

  // T0129: PTY env gets the RemoteServer port + a per-PTY capability from
  // createElectronPtyDeps().helperEnv (T0575), read when each PTY is spawned.

  // Create all windows in this process
  for (const w of windowsToCreate) {
    const t2 = Date.now()
    const win = createWindow(w.id, w.bounds)
    logger.log(`[startup] createWindow ${w.id}: ${Date.now() - t2}ms`)
    // Startup instrumentation on first window only
    if (windowMap.size === 1) {
      let loadedOnce = false // BUG-244 / T1006: a load after the first finished one is a reload
      let reloadHold = false
      win.webContents.on('did-start-loading', () => {
        logger.log(`[startup] did-start-loading: +${Date.now() - t0}ms from whenReady`)
        // BUG-244 / T1006: View→Reload — the reloaded page re-sends `pty:create` for its tabs, and without a hold they
        // answer `created: false` from the old server's PTYs, so a "fresh start" left the tabs without a shell. T1006
        // measured them ~110 ms after the re-probe below (6 / 6); a slower probe (its hello may take up to 3 s) puts
        // them before it, so hold from the start of the load, like the prompt at startup (T0578): "keep" releases
        // them on the PTY list, "fresh start" on the new server (new shells). Only when the re-probe will run.
        if (loadedOnce && !pendingRecovery && ptyManager && !ptyManager.isCreateHeld()) {
          const userDataPath = app.getPath('userData')
          if (readPortFile(userDataPath) !== null && isServerRunning(userDataPath)) {
            ptyManager.holdCreates('reload: probing the Terminal Server for live PTYs')
            reloadHold = true
          }
        }
      })
      // BUG-244 / T1006: a reload that never finishes does not keep the creates held
      win.webContents.on('did-fail-load', () => {
        if (reloadHold && !pendingRecovery) {
          reloadHold = false
          ptyManager?.releaseCreates('reload failed to load')
        }
      })
      win.webContents.on('dom-ready', () => {
        logger.log(`[startup] dom-ready: +${Date.now() - t0}ms from whenReady`)
      })
      let firstLoad = true // T0861
      win.webContents.on('did-finish-load', async () => {
        logger.log(`[startup] did-finish-load: +${Date.now() - t0}ms from whenReady`)
        // T0861 (D4): the first load after the automatic reattach to the kept PTY holder — its PTYs are already
        // attached, so no re-probe (it would offer the Recovery prompt for them). Later loads (View→Reload) as before.
        const reattachedLoad = firstLoad && terminalServerReattachedAtStartup
        firstLoad = false
        loadedOnce = true
        // T0110/T0111: Notify renderer if there are live PTYs to recover.
        // pendingRecovery is set by startTerminalServer() on initial startup.
        // On View→Reload the main process stays alive but pendingRecovery is null,
        // so we re-probe the server to catch PTYs created before the reload.
        if (!pendingRecovery && !reattachedLoad) {
          const userDataPath = app.getPath('userData')
          const port = readPortFile(userDataPath)
          if (port !== null && isServerRunning(userDataPath)) {
            const probe = await probeServerPtyCount(port, readTokenFile(userDataPath))
            const ptyCount = probe.ok ? probe.ptyCount : 0
            if (ptyCount > 0) {
              pendingRecovery = { port, ptyCount, serverPid: readPidFile(userDataPath) }
              logger.log(`[terminal-server] reload detected ${ptyCount} live PTYs — offering recovery`)
              // BUG-244 / T1006: no-op when did-start-loading already held them
              ptyManager?.holdCreates('Recovery prompt pending')
            }
          }
        }
        if (reloadHold) {
          reloadHold = false
          // BUG-244 / T1006: no live PTYs (or the probe failed) — the reload's creates run now, as before T1006
          if (!pendingRecovery) ptyManager?.releaseCreates('reload: no Recovery prompt')
        }
        if (pendingRecovery) {
          win.webContents.send('terminal-server:recovery-available', { ptyCount: pendingRecovery.ptyCount })
        }
      })
      const ipcSub = () => {
        logger.log(`[startup] first-renderer-ipc: +${Date.now() - t0}ms from whenReady`)
        win.webContents.removeListener('ipc-message', ipcSub)
      }
      win.webContents.on('ipc-message', ipcSub)
    }
  }

  // Show any remote-unreachable notifications after windows are created
  for (const fail of unreachableFailures) {
    showRemoteProfileFailureDialog(fail)
  }

  // Second instance launched — open a new window in existing process
  app.on('second-instance', async (_event, argv) => {
    // T0823: the installer's quit request — handled by the listener registered at load, no new window
    if (isInstallerQuitRequest(argv)) return
    if (isUninstallQuitRequest(argv)) return // T0860: the uninstaller's request, same listener
    // Check if launched with --profile=
    const profileArg2 = argv.find(a => a.startsWith('--profile='))
    const profileId2 = profileArg2 ? profileArg2.split('=')[1] || null : null

    if (profileId2) {
      // Open profile (focus if already open, otherwise restore from snapshot)
      const entries = await windowRegistry.readAll()
      const existing = entries.filter(e => e.profileId === profileId2)
      const openWin = existing.find(e => {
        const w = windowMap.get(e.id)
        return w && !w.isDestroyed()
      })
      if (openWin) {
        // T0750 (BUG-183): a window hidden by minimize-to-tray needs show(), not only focus()
        const brought = bringWindowToFront(windowMap.get(openWin.id)!)
        logger.log(`[profile-window] second-instance --profile=${profileId2}: existing window ${openWin.id} ${brought}`)
      } else {
        await profileManager.activateProfile(profileId2)
        const result = await loadProfileSnapshotDetailed(profileId2)
        if (result.kind === 'remote-unreachable') {
          showRemoteProfileFailureDialog(result)
          await profileManager.deactivateProfile(profileId2).catch(() => { /* ignore */ })
          return
        }
        const snapshot = result.snapshot
        if (snapshot && snapshot.windows.length > 0) {
          for (const winSnap of snapshot.windows) {
            const entry = await windowRegistry.createEntry({ profileId: profileId2 })
            entry.workspaces = winSnap.workspaces
            entry.activeWorkspaceId = winSnap.activeWorkspaceId
            entry.activeGroup = winSnap.activeGroup
            entry.terminals = winSnap.terminals
            entry.activeTerminalId = winSnap.activeTerminalId
            entry.bounds = winSnap.bounds
            await windowRegistry.saveEntry(entry)
            createWindow(entry.id, winSnap.bounds)
          }
        } else {
          const entry = await windowRegistry.createEntry({ profileId: profileId2 })
          createWindow(entry.id)
        }
      }
    } else {
      // No profile arg — open new window inheriting first active profile
      const activeIds = await profileManager.getActiveProfileIds()
      const pid = activeIds[0] || 'default'
      const entry = await windowRegistry.createEntry({ profileId: pid })
      createWindow(entry.id)
    }
  })
  // T0823: windows exist — an installer quit request from now on (or one kept during startup) runs
  installerQuit.markReady()

  // T0384: start keep-alive holders at startup (not lazily on first connect) so
  // the distro — and bat-server via linger — is already up when the user connects.
  void syncWslKeepAlive('startup')

  // Listen for system resume from sleep/hibernate
  powerMonitor.on('resume', () => {
    logger.log('System resumed from sleep')
    for (const win of getAllWindows()) {
      win.webContents.send('system:resume')
    }
  })

  // T0863 / BUG-212 (D287): check for updates once, 2 s after startup (if enabled in settings); no
  // periodic check, nothing downloaded or installed. Windows claim the result (update:claim-startup-result).
  setTimeout(() => {
    const { checkForUpdates: enabled, includePrereleaseUpdates } = readUpdateSettings()
    if (!enabled) {
      logger.log('[update-check] startup: off (checkForUpdates: false)')
      startupUpdateCheck.skip()
      return
    }
    void startupUpdateCheck.run(() => checkForUpdates({ currentVersion: app.getVersion(), includePrerelease: includePrereleaseUpdates }))
      .then(outcome => {
        if (!outcome) return
        logUpdateOutcome('startup', outcome, includePrereleaseUpdates)
        noteUpdateOutcome(outcome)
      })
  }, 2000)
})

// Cleanup runs once: before-quit covers cmd+Q / File→Quit paths,
// window-all-closed covers the user closing the last window.
// Runs once; every caller gets the same promise (T0464: quit awaits it).
let _cleanupPromise: Promise<void> | null = null
function runCleanupOnce(): Promise<void> {
  if (!_cleanupPromise) _cleanupPromise = cleanupAllProcesses().catch(() => undefined)
  return _cleanupPromise
}

// PLAN-012 / T0144: Quit confirmation dialog state.
// Prevents recursion when user confirms quit and app.quit() re-triggers before-quit.
let _quitConfirmed = false

// PLAN-072 #1 / T1046: what this BAT writes when Windows ends the session (electron/session-end-record.ts) —
// the same snapshot as the installer quit's `collect` below; never throws.
const sessionEndRecorder = new SessionEndRecorder({
  version: app.getVersion(),
  collect: () => {
    const ids = ptyManager?.listTerminalIds() ?? []
    const running = new Set(ids)
    return {
      ptys: ids.map(id => ({ id, cwd: ptyManager?.getCwd(id) ?? undefined })),
      claudeSessions: claudeSessionPersistence.entries().filter(session => running.has(session.terminalId)),
    }
  },
  writeRecord: record => writeSessionEndRecord(path.join(app.getPath('userData'), SESSION_END_RECORD_FILE), record),
  logger,
})

// PLAN-063 子項 3 / T0823: the NSIS installer asked this BAT to quit (`--installer-quit-request` of a
// second instance). before-quit then skips the confirmation dialog and stops the Terminal Server.
let installerQuitRequested = false
// T0860: the request kept the PTY holder — before-quit does not stop the Terminal Server
let installerQuitKeepsServer = false
const installerQuit = new InstallerQuitController({
  version: app.getVersion(),
  isQuitting: () => isAppQuitting,
  collect: () => {
    const ids = ptyManager?.listTerminalIds() ?? []
    const running = new Set(ids)
    return {
      ptys: ids.map(id => ({ id, cwd: ptyManager?.getCwd(id) ?? undefined })),
      claudeSessions: claudeSessionPersistence.entries().filter(session => running.has(session.terminalId)),
    }
  },
  writeRecord: record => writeInstallerQuitRecord(path.join(app.getPath('userData'), INSTALLER_QUIT_RECORD_FILE), record),
  quit: () => {
    installerQuitRequested = true
    app.quit()
  },
  logger,
  // PLAN-065 W4 / T0860: an upgrade keeps a Terminal Server that runs from the PTY holder (Windows only)
  serverFromHolder: () => terminalServerFromHolder,
  writeHolderRecord: record => writeInstallerQuitRecord(path.join(app.getPath('userData'), INSTALLER_QUIT_RECORD_FILE), record),
  keptHolder: async () => {
    const userDataPath = app.getPath('userData')
    const found = await queryKeptHolder({ port: readPortFile(userDataPath), token: readTokenFile(userDataPath), installDir: path.dirname(process.execPath) })
    if (!found.holder) logger.log(`[installer-quit] the Terminal Server is not a kept PTY holder (${found.reason}) — stopping it as before`)
    return found.holder ? { pid: found.pid, extension: found.extension } : null
  },
  ptyRoots: () => ptyRootsOf(readRegistry(app.getPath('userData'))?.ptys ?? []),
  endAgentProcesses: roots => endInstallDirAgentProcesses(roots, path.dirname(process.execPath), defaultEndAgentProcessesDeps(logger)),
  quitKeepingServer: () => {
    installerQuitRequested = true
    installerQuitKeepsServer = true
    app.quit()
  },
})
// Registered at load (not in whenReady) so a request during startup is kept until `markReady`;
// the whenReady `second-instance` handler ignores the request's argv.
app.on('second-instance', (_event, argv) => {
  if (isInstallerQuitRequest(argv)) installerQuit.request()
  else if (isUninstallQuitRequest(argv)) installerQuit.request('uninstall') // T0860: a real uninstall stops the server
})

/**
 * PLAN-012 / T0144: Quit dialog i18n strings (hardcoded in main for now).
 *
 * TODO(i18n-main): Electron main process has no i18next instance (i18next lives in
 * renderer only). Keeping strings inline here until a shared main-side i18n helper
 * is introduced. Keep these in sync with src/locales/{en,zh-TW,zh-CN}.json `quit.dialog.*`.
 */
function getQuitDialogStrings(lang: string | undefined) {
  const code = (lang || '').toLowerCase()
  if (code.startsWith('zh-tw') || code === 'zh' || code.startsWith('zh-hant')) {
    return {
      message: '離開 Better Agent Terminal？',
      checkbox: '結束 Terminal Server',
      ok: '離開',
      cancel: '取消',
    }
  }
  if (code.startsWith('zh-cn') || code.startsWith('zh-hans')) {
    return {
      message: '退出 Better Agent Terminal？',
      checkbox: '同时结束 Terminal Server（版本更新前建议勾选）',
      ok: '退出',
      cancel: '取消',
    }
  }
  return {
    message: 'Quit Better Agent Terminal?',
    checkbox: 'Also stop Terminal Server (recommended before version upgrade)',
    ok: 'Quit',
    cancel: 'Cancel',
  }
}

/**
 * PLAN-012 / T0149 (BUG-034 fix): Stop the Terminal Server gracefully.
 *
 * Strategy — tries A → B → C → D in order, stops at first success:
 *   A) Fork path: if _terminalServerProcess is a live child, SIGTERM + wait for exit
 *   B) TCP shutdown: read portfile, send `server:shutdown` (covers BAT reconnect path
 *      where _terminalServerProcess is null because server was already running)
 *   C) Wait for pidfile removal — server's shutdown hook calls removePidFile()
 *   D) Force-kill fallback: read pidfile → SIGKILL (Unix) or taskkill /F /T (Windows)
 *
 * Why Step C matters: TCP shutdown is async; the server needs ~100-500ms to run
 * its graceful shutdown hook. Polling pidfile is the signal that shutdown completed.
 *
 * Root cause of previous implementation (T0144): only handled fork path (A). BAT's
 * reconnect path left _terminalServerProcess=null, so the function early-returned
 * and SIGTERM was never fired. See T0148 research for full investigation.
 *
 * Resolves once the server has stopped or every path has been exhausted. Does not throw.
 */
async function stopTerminalServerGracefully(): Promise<void> {
  // T0150 (BUG-035): disarm PtyManager heartbeat watchdog BEFORE any kill action.
  // Otherwise the watchdog mistakes the intentional TCP close / IPC exit for a
  // crash and re-forks an orphan Terminal Server, which then refs the event
  // loop and prevents main from exiting cleanly.
  try {
    ptyManager?.beginShutdown()
  } catch (err) {
    logger.error(`[quit] failed to disarm PtyManager watchdog: ${err}`)
  }

  const TIMEOUT_MS = 1500
  const userDataPath = app.getPath('userData')
  const pidPath = path.join(userDataPath, 'bat-pty-server.pid')

  const waitForPidFileRemoval = async (timeoutMs: number): Promise<boolean> => {
    const start = Date.now()
    while (Date.now() - start < timeoutMs) {
      try {
        await fs.access(pidPath)
        // File still exists — keep polling
      } catch {
        return true // ENOENT = removed
      }
      await new Promise<void>((r) => setTimeout(r, 50))
    }
    return false
  }

  // Step A: Fork path (original behavior — preserved for dev serve)
  const child = _terminalServerProcess
  const stepA = process.platform === 'win32' ? 'IPC server:shutdown' : 'SIGTERM'
  if (child && child.connected) {
    const sigtermStopped = await new Promise<boolean>((resolve) => {
      let resolved = false
      const finish = (ok: boolean) => {
        if (resolved) return
        resolved = true
        resolve(ok)
      }

      try { child.once('exit', () => finish(true)) } catch { /* listener failure non-fatal */ }

      try {
        if (process.platform === 'win32') {
          // T0540: on Windows kill('SIGTERM') is TerminateProcess — the server's shutdown
          // (taskkill /T of every PTY tree, pid/port file cleanup) never ran. Ask it over IPC.
          child.send({ type: 'server:shutdown' })
        } else {
          child.kill('SIGTERM')
        }
      } catch (err) {
        logger.warn(`[quit] ${stepA} to terminal server failed: ${err}`)
      }

      setTimeout(() => finish(false), TIMEOUT_MS)
    })

    if (sigtermStopped) {
      logger.log(`[quit] terminal server stopped (via ${stepA})`)
      return
    }
    logger.warn(`[quit] ${stepA} did not exit within timeout, falling back to TCP shutdown`)
  }

  // Step B: TCP shutdown (reconnect path + Step A timeout fallback)
  try {
    const port = readPortFile(userDataPath)
    if (port) {
      await sendShutdownToServer(port, readTokenFile(userDataPath))

      // Step C: Wait for pidfile removal (signals graceful shutdown completion)
      const gone = await waitForPidFileRemoval(TIMEOUT_MS)
      if (gone) {
        logger.log('[quit] terminal server stopped (via TCP shutdown)')
        return
      }
      logger.warn('[quit] TCP shutdown sent but pidfile still present, falling back to force kill')
    }
  } catch (err) {
    logger.warn(`[quit] TCP shutdown failed: ${err}`)
  }

  // Step D: Force-kill fallback
  try {
    const pid = readPidFile(userDataPath)
    if (pid) {
      if (process.platform === 'win32') {
        const { execFile } = await import('child_process')
        const ok = await new Promise<boolean>((resolve) => {
          execFile(
            'taskkill',
            ['/F', '/T', '/PID', String(pid)],
            { timeout: 3000, windowsHide: true },
            (err) => resolve(!err)
          )
        })
        if (ok) {
          logger.log('[quit] terminal server stopped (via taskkill /F /T)')
          return
        }
        logger.error(`[quit] taskkill for PID ${pid} failed`)
      } else {
        try {
          process.kill(pid, 'SIGKILL')
          logger.log('[quit] terminal server stopped (via SIGKILL)')
          return
        } catch (err) {
          logger.error(`[quit] SIGKILL for PID ${pid} failed: ${err}`)
        }
      }
    }
  } catch (err) {
    logger.error(`[quit] force kill failed: ${err}`)
  }

  logger.error('[quit] terminal server stop failed — no handle / port / pid available')
}

app.on('before-quit', async (e) => {
  // PLAN-012 / T0144: Second pass after confirmation — skip all prompts/cleanup
  // so the real shutdown can proceed (the heavy lifting already ran on the first pass).
  if (_quitConfirmed) return

  if (!isAppQuitting) {
    e.preventDefault()
    isAppQuitting = true

    // PLAN-012 / T0144: Ask the user whether to quit and whether to also stop
    // the Terminal Server. Defaults: button=Quit, checkbox=unchecked (server
    // stays alive in the background, matching pre-T0144 behavior).
    let shouldStopServer = false
    if (installerQuitRequested) {
      // T0823: the installer is waiting to replace the files — no dialog, the Terminal Server stops too
      // (its exe is in the install directory; kept, it would be force-ended and its shells with it)
      shouldStopServer = true
      if (installerQuitKeepsServer) {
        // T0860: the server runs from the PTY holder outside the install directory — kept (24 h idle)
        shouldStopServer = false
        logger.log('[installer-quit] quit without confirmation (stopTerminalServer=false, PTY holder kept)')
      } else {
        logger.log('[installer-quit] quit without confirmation (stopTerminalServer=true)')
      }
    } else try {
      const lang = readPersistedSettingsSync()?.language
      const s = getQuitDialogStrings(lang)
      const parent = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
      const result = parent
        ? await dialog.showMessageBox(parent, {
            type: 'question',
            buttons: [s.cancel, s.ok],
            defaultId: 1,
            cancelId: 0,
            title: 'Better Agent Terminal',
            message: s.message,
            checkboxLabel: s.checkbox,
            checkboxChecked: false,
          })
        : await dialog.showMessageBox({
            type: 'question',
            buttons: [s.cancel, s.ok],
            defaultId: 1,
            cancelId: 0,
            title: 'Better Agent Terminal',
            message: s.message,
            checkboxLabel: s.checkbox,
            checkboxChecked: false,
          })

      if (result.response !== 1) {
        // User clicked Cancel (or closed the dialog) — abort the quit.
        isAppQuitting = false
        logger.log('[quit] user cancelled quit dialog')
        return
      }
      shouldStopServer = result.checkboxChecked === true
      logger.log(`[quit] user confirmed quit (stopTerminalServer=${shouldStopServer})`)
    } catch (err) {
      // If the dialog itself blows up, fall back to the previous behavior:
      // proceed with quit, leave the server alive.
      logger.error(`[quit] confirmation dialog failed, proceeding with quit: ${err}`)
    }

    // Notify all renderer windows to flush their latest state (workspace + layout)
    quitFlushStarted = true
    try {
      const savePromises: Promise<string>[] = []
      // T0491: detached windows save their workspace's terminals into the parent's entry too.
      for (const win of [...windowMap.values(), ...detachedWindows.values()]) {
        if (!win.isDestroyed() && win.webContents) {
          // T0504: each renderer's own ack (one window's ack used to release every wait), 2s max each.
          // T0508: a detached window still flushing before its close is joined, not asked twice.
          savePromises.push(flushRenderer(win.webContents, QUIT_FLUSH_TIMEOUT_MS))
        }
      }
      const results = await Promise.all(savePromises)
      const notDone = results.filter(r => r !== 'done').length
      logger.log(`[quit] flushed ${savePromises.length} renderer(s)${notDone ? ` (${notDone} timed out / gone)` : ''}`)
    } catch (err) {
      logger.error(`[quit] failed to flush renderers: ${err}`)
    }

    // Save all open windows' profiles before quitting
    try {
      const allEntries = await windowRegistry.readAll()
      const profileIds = [...new Set(allEntries.filter(e => e.profileId).map(e => e.profileId!))]
      await Promise.all(profileIds.map(pid => profileManager.save(pid).catch(() => { /* ignore */ })))
      logger.log(`[quit] saved ${profileIds.length} profile snapshot(s)`)
    } catch (err) {
      logger.error(`[quit] failed to save profiles: ${err}`)
    }

    // PLAN-012 / T0144: Optionally stop the Terminal Server before quitting.
    // Runs *after* renderer flushes so PTYs can persist their state first.
    if (shouldStopServer) {
      try {
        // T0149 (BUG-034): stopTerminalServerGracefully now logs internally
        // with the actual method used (SIGTERM / TCP shutdown / taskkill / SIGKILL)
        // or an error if every path failed — removed the unconditional success log
        // here because it fired even on early-returns and masked the real outcome.
        await stopTerminalServerGracefully()
      } catch (err) {
        logger.error(`[quit] stopTerminalServerGracefully failed: ${err}`)
      }
    }

    // T0464: wait (at most DISCONNECT_ALL_TIMEOUT_MS) for remote clients and their
    // ssh subprocesses to exit before the real quit.
    await runCleanupOnce()
    _quitConfirmed = true
    app.quit()
  }
})

// T0384: belt-and-braces for quit paths that skip runCleanupOnce — never leave
// an orphaned `wsl.exe` holder keeping a distro alive after BAT exits.
app.on('will-quit', () => {
  try { wslKeepAlive.stopAll() } catch { /* ignore */ }
  void closeAllSshWizardTunnels().catch(() => undefined)
})

app.on('window-all-closed', () => {
  // If minimizeToTray is active and windows are just hidden, don't quit
  if (isMinimizeToTrayEnabled() && !isAppQuitting) return

  const cleanup = runCleanupOnce()
  app.quit()
  // Force exit — child processes (PTY shells, Claude CLI) may keep the event loop alive.
  // T0464: the countdown starts once the ssh subprocesses exited (cleanup waits at
  // most DISCONNECT_ALL_TIMEOUT_MS), so the force exit never cuts that wait short.
  if (process.platform !== 'darwin') {
    void cleanup.finally(() => setTimeout(() => process.exit(0), 2000))
  }
})

app.on('activate', async () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    const entry = await windowRegistry.createEntry()
    createWindow(entry.id)
  }
})

// ── Proxied handler registration (callable by both IPC and remote server) ──

/**
 * PLAN-038 U1 / T0832: files client windows stage on this host (`upload:*`, electron/upload-staging.ts).
 * userData is read on first use, never at import (CLAUDE.md Logging rule ②); swept from app.whenReady.
 * T0835: a terminal tab's PTY id is a session key too (`uploadStaging.disposeSession(ptyId)`).
 */
const uploadStaging = new UploadStaging({ getDataDir: () => app.getPath('userData') })
/** T0835 (T0832 契約 C-8 ②): a tab's uploads go when its PTY really ends — not on a ⏻ restart. */
const ptyUploadDisposer = createPtyUploadDisposer({
  getStaging: () => uploadStaging,
  isPtyAlive: id => ptyManager?.isAlive(id) ?? false,
})

/**
 * PLAN-038 U2 / T0833: a remote window uploads its attachments to the host it is bound to
 * (electron/upload-client.ts; `upload-client:*` local IPC in registerLocalHandlers). The window's
 * route mirrors bindProxiedHandlersToIpc: its own profile's live connection, or refused — never
 * this machine. Senders are kept here only to answer the route / push progress.
 */
const uploadSenders = new Map<number, Electron.WebContents>()

async function resolveUploadRoute(senderId: number): Promise<UploadClientRoute> {
  const sender = uploadSenders.get(senderId)
  if (!sender || sender.isDestroyed()) return { kind: 'refuse', profileId: '', reason: 'window-closed' }
  const windowId = getWindowIdByWebContents(sender)
  let senderIsRemote = false
  let senderProfileId: string | null = null
  if (windowId) {
    const entry = await windowRegistry.getEntry(windowId)
    if (entry?.profileId) {
      senderProfileId = entry.profileId
      const profile = await profileManager.getProfile(entry.profileId)
      senderIsRemote = profile?.type === 'remote'
    }
  } else {
    // A detached workspace window uploads as its parent window's profile (fail-closed, T0446).
    const detachedWorkspaceId = getDetachedWorkspaceIdByWebContents(sender)
    if (detachedWorkspaceId !== null) {
      const binding = await resolveDetachedBinding(detachedWorkspaceId)
      const boundProfileId = senderBindingProfileId(binding)
      const profile = boundProfileId ? await profileManager.getProfile(boundProfileId).catch(() => null) : null
      ;({ senderIsRemote, senderProfileId } = detachedSenderRouteIdentity(binding, profile ? profile.type : null))
    }
  }
  const conn = senderProfileId ? remoteConnections.connectionState(senderProfileId) : null
  const route = planProfileProxiedInvokeRoute({ senderIsRemote, senderProfileId, conn })
  if (route.kind === 'local') return { kind: 'local' }
  if (route.kind === 'remote' && senderProfileId && liveRemoteClient(senderProfileId)) return { kind: 'remote', profileId: senderProfileId }
  return { kind: 'refuse', profileId: route.kind === 'refuse' ? route.profileId : senderProfileId ?? '', reason: route.kind === 'refuse' ? route.reason : 'no-client' }
}

const uploadClient = new UploadClient({
  resolveRoute: resolveUploadRoute,
  invoke: (profileId, channel, args, timeoutMs) => {
    const client = liveRemoteClient(profileId)
    if (!client) return Promise.reject(new UploadNotConnectedError(`profile ${profileId} has no live connection`))
    return client.invoke(channel, args, timeoutMs)
  },
  // T0895: upload-client passes `refuseAboveBytes` (CLIPBOARD_UPLOAD_EARLY_REFUSE_BYTES) — a huge
  // clipboard image is refused before it is copied out (→ TOO_LARGE).
  readClipboardPng: options => readClipboardPng(clipboard, options),
  emitProgress: (senderId, event) => {
    const sender = uploadSenders.get(senderId)
    if (sender && !sender.isDestroyed()) sender.send(UPLOAD_CLIENT_PROGRESS_CHANNEL, event)
  },
})

/** Remembers the sender for routing / progress; its transfers are cancelled when it goes away. */
function trackUploadSender(sender: Electron.WebContents): number {
  const id = sender.id
  if (!uploadSenders.has(id)) {
    uploadSenders.set(id, sender)
    sender.once('destroyed', () => {
      uploadSenders.delete(id)
      void uploadClient.disposeSender(id)
    })
  }
  return id
}

function registerProxiedHandlers() {
  const MESSAGE_ARCHIVE_DIR = path.join(app.getPath('userData'), 'message-archives')

  // PLAN-044 / T0566: usage-limit auto continue. Events go to this BAT's own windows only — not
  // to broadcastHub: a remote client of this BAT showing the same tab must not send it twice.
  usageLimitScheduler = new UsageLimitContinueScheduler({
    getPtyManager: () => ptyManager,
    readConfig: () => normalizeUsageLimitConfig(readPersistedSettingsSync()),
    emit: createTerminalWindowEmit(() => BrowserWindow.getAllWindows(), () => {}),
    logger,
  })

  // terminal:create-with-command / create-agent-command / notify / keypress — shared with
  // headless bat-server (PLAN-036 T0431, electron/handlers/terminal.ts). Events go to every
  // window + broadcastHub (remote clients of this BAT).
  const terminalEmit = createTerminalWindowEmit(() => BrowserWindow.getAllWindows(), (channel, payload) => broadcastHub.broadcast(channel, payload))

  // T0788 / BUG-196: a helper's text + Enter into a tab that waits for the user is held, then sent
  // (the Enter as the same `terminal:keypress` event). "N held" goes to every window + broadcastHub
  // (PLAN-068 W5 / T0908: `terminal:notify-hold-*` are proxied; a remote window's tabs: its bat-server).
  notifyHold = new NotifyHoldController({
    getPtyManager: () => ptyManager,
    emitKeypress: (payload) => {
      terminalEmit('terminal:keypress', payload)
      return true
    },
    emitChanged: (event) => { terminalEmit(NOTIFY_HOLD_CHANGED_CHANNEL, event) },
    // PLAN-068 W2 / T0904: a notification waited 5 min for the user's draft — the window holding the
    // tab shows a system notification (src/components/TerminalPanel.tsx)
    emitReminder: (event) => { terminalEmit(NOTIFY_HOLD_REMINDER_CHANNEL, event) },
    logger,
    mirrorToBatScripts,
  })
  // T1053: Tower auto new conversation — `/clear` → `/control-tower` in a contract-2 Claude Tower tab, Worker
  // notifications held (`setSwapHold`) until its new `--set-role tower`. Same controller as headless; the
  // settings are read fresh per request and before `/clear`. `emitKeypress` above is unchanged: a window to
  // send the Enter is checked by `canDeliver` (this BAT's windows or a remote client of it).
  towerNewConversation = new TowerNewConversationController({
    getPtyManager: () => ptyManager,
    getNotifyHold: () => notifyHold,
    readConfig: () => normalizeTowerAutoNewConversationConfig(readPersistedSettingsSync()),
    emit: (channel, payload) => terminalEmit(channel, payload),
    canDeliver: () => BrowserWindow.getAllWindows().some(win => !win.isDestroyed()) || remoteServer.countBroadcastReceivers(undefined) > 0,
    logger,
    mirrorToBatScripts,
  })
  registerTowerNewConversationHandlers({ registerHandler, getController: () => towerNewConversation, logger })
  // PLAN-068 W5 / T0908: the windows' "📨 待送" list / cancel /「立即送出」and the Inbox answers —
  // same handlers as headless, proxied (a remote window's call goes to its bat-server). Never helper channels.
  registerNotifyHoldHandlers({ registerHandler, getNotifyHold: () => notifyHold, logger })
  registerTowerInboxAnswerHandler({ registerHandler, getNotifyHold: () => notifyHold, logger })
  // T0971 / BUG-237: the Inbox hint line asks the host whether an answer would close the menu (read only)
  registerTowerInboxMenuHintHandler({ registerHandler, getNotifyHold: () => notifyHold, logger })

  // PTY + settings:get-shell-path — shared with headless bat-server (PLAN-036 T0390)
  registerPtyHandlers(registerHandler, {
    getPtyManager: () => ptyManager,
    onUserInput: (id) => {
      usageLimitScheduler?.onUserInput(id)
      towerNewConversation?.onUserInput(id) // T1053: cancels a swap before `/clear`
    },
    notifyHold,
    savedWorkspaceOf: id => savedTabsFromRegistry(windowRegistry.getCachedEntries()).get(id)?.workspaceId, // BUG-266 / T1078
  })
  // PLAN-041 / T0535: terminal:close-worker — `terminal:close-requested` goes to every window
  // (detached ones too); the one holding the tab closes it like ✕.
  // T0537: a Worker this process recorded nothing for (BAT reopened) is found by its saved tab.
  workerCloseScheduler = new WorkerCloseScheduler({
    getPtyManager: () => ptyManager
      ? withSavedWorkerOwnership(ptyManager, () => savedWorkerOwnership(windowRegistry.getCachedEntries()), logger)
      : null,
    emit: terminalEmit,
    logger,
    // T0575 (as headless T0536): the candidate must hold a worker capability of the asking tower —
    // or own its ownership to the saved tab (T0537: PTY re-created after BAT reopened).
    // T0576: a worker capability (restored for a PTY that survived the reopen) wins over the saved tab.
    isOwnedBy: capabilityOrSavedTabOwnership(
      (terminalId, towerId) => localHelperCapabilities.isWorkerOf(terminalId, towerId),
      terminalId => ptyManager?.getWorkorder(terminalId) !== undefined,
      terminalId => localHelperCapabilities.hasWorkerCapability(terminalId),
    ),
    // T0583: `--worktree remove|archive` once the isolated Worker's tab is gone
    cleanupWorktree: (record, mode) => ctWorktreeService.cleanup(record, mode),
  })
  registerTerminalHandlers(registerHandler, {
    getPtyManager: () => ptyManager,
    emit: terminalEmit,
    readSettings: readPersistedSettingsSync,
    buildAgentPromptCommand,
    resolveDispatchWorkspace,
    existsSync: fsSync.existsSync,
    workerCloser: workerCloseScheduler,
    ctWorktree: ctWorktreeService,
    codexSkillName, // T0710: terminal:control-tower-prompt
    notifyHold, // T0788
  })

  // PLAN-048 / T0607 (D155 / D156): a Worker asks its Tower (same module as headless). Questions
  // and answers stay in this process's memory, masked on receipt; ended by PTY exit / recovery above.
  const towerQuestions = registerTowerQuestionHandlers({
    registerHandler,
    getPtyManager: () => ptyManager,
    isWorkerOf: (terminalId, towerId) => localHelperCapabilities.isWorkerOf(terminalId, towerId),
    knownSecrets: () => [remoteServer.currentToken],
    logger,
    mirrorToBatScripts,
    onChange: (workerId) => terminalAttention?.refresh(workerId), // T0609
  })
  towerQuestionHandlers = towerQuestions
  // T0609 (BUG-153): a tab waits for the user (hook `blocked`) / its Tower's answer → every window
  // + broadcastHub (remote clients of this BAT) mark the Worker badge. State fields only (D155).
  terminalAttention = new TerminalAttentionNotifier({
    getBlockedState: id => ptyManager?.getBlockedState(id) ?? null,
    isTurnActive: id => ptyManager?.isAgentTurnActive(id) ?? false, // T0694
    getQuestionSummary: id => towerQuestions.summaryFor(id),
    emit: terminalEmit,
    logger,
  })
  // T0749 (BUG-182): `terminal:attention-snapshot` — same handler as headless (a remote profile
  // window asks its server after reconnecting; a local window's call lands here, nothing asks yet)
  registerAttentionSnapshotHandler({
    registerHandler,
    getNotifier: () => terminalAttention,
    isAlive: id => ptyManager?.isAlive(id) ?? false,
    logger,
  })
  // PLAN-068 W3 / T0905 (D328 R1′): the Tower turn cards — kept only for a contract-2 Tower tab,
  // masked, memory only; `tower-cards:*` for the windows (never a helper channel). Same module as headless.
  towerCards = new TowerCardStore({
    getTerminalRole: id => ptyManager?.getTerminalRole(id),
    getTowerContract: id => ptyManager?.getTowerContract(id),
    isAlive: id => ptyManager?.isAlive(id) ?? false,
    getSessionId: id => ptyManager?.getClaudeSessionId(id) ?? null,
    getAgySessionId: id => ptyManager?.getAgySessionId(id) ?? null, // T0993
    knownSecrets: () => [remoteServer.currentToken],
    emit: terminalEmit,
    logger,
  })
  registerTowerCardHandlers({ registerHandler, getStore: () => towerCards, logger })
  // PLAN-047 M1 / T0582: read-only helper queries (same module as headless). The caller is its
  // capability (`localHelperCapabilities`); titles and the workspace of a PTY the Terminal Server
  // kept come from the saved tabs; the server token is masked out of read-output literally.
  // T0607: `blocked` / `tower` and `pendingQuestions` from the tower-question store.
  terminalQueryHandlers = registerTerminalQueryHandlers({
    registerHandler,
    getPtyManager: () => ptyManager,
    isWorkerOf: (terminalId, towerId) => localHelperCapabilities.isWorkerOf(terminalId, towerId),
    savedTabs: () => savedTabsFromRegistry(windowRegistry.getCachedEntries()),
    knownSecrets: () => [remoteServer.currentToken],
    getQuestionSummary: terminalId => towerQuestions.summaryFor(terminalId),
    getClaudeSessionName: terminalId => claudeSessionNameRecords.get(terminalId)?.name ?? null, // T0642
    getWorkspaceName: workspaceId => workspaceNameFromRegistry(windowRegistry.getCachedEntries(), workspaceId), // T0643
    getTowerAutoNewConversationConfig: () => normalizeTowerAutoNewConversationConfig(readPersistedSettingsSync()), // T1053
    logger,
    mirrorToBatScripts,
  })
  // PLAN-047 W1-2 / T0585: read-only worktree status of an isolated Worker (same module as headless).
  // Workers are found and owned as `--close-worker` finds them (saved tabs after BAT reopens).
  registerWorktreeStatusHandler({
    registerHandler,
    getWorkerView: () => ptyManager
      ? withSavedWorkerOwnership(ptyManager, () => savedWorkerOwnership(windowRegistry.getCachedEntries()))
      : null,
    isWorkerOf: (terminalId, towerId) => localHelperCapabilities.isWorkerOf(terminalId, towerId),
    isOwnedBy: capabilityOrSavedTabOwnership(
      (terminalId, towerId) => localHelperCapabilities.isWorkerOf(terminalId, towerId),
      terminalId => ptyManager?.getWorkorder(terminalId) !== undefined,
      terminalId => localHelperCapabilities.hasWorkerCapability(terminalId),
    ),
    status: record => ctWorktreeService.status(record),
    // PLAN-047 Q3 / T0589: after the Worker tab closed — its exited record, then the asking
    // Tower's own repository (git, by the T0583 location rules)
    getExitedView: () => ptyManager,
    getTerminalCwd: terminalId => ptyManager?.getTerminalInfo(terminalId)?.cwd,
    statusFromGit: opts => ctWorktreeService.statusFromGit(opts),
    logger,
    mirrorToBatScripts,
  })

  // PLAN-047 M1b-1 / T0590: `terminal:report-hook` — a claude hook of a tab (scripts/bat-hook.mjs)
  // reports `blocked` / its clearing for the caller's own terminal (same module as headless).
  registerReportHookHandler({
    registerHandler,
    getPtyManager: () => ptyManager,
    logger,
    mirrorToBatScripts,
    onStop: (terminalId, report) => { towerCards?.offerHookStop(terminalId, report) }, // T0905
  })

  // PLAN-047 M1 / T0584: `agent:bat-mcp-launch-args` (proxied: a remote window asks its server)
  registerBatMcpHandlers(registerHandler, batMcpHost)

  // Workspace persistence — save/load from window registry entry
  registerHandler('workspace:save', async (ctx, data: string) => {
    if (!ctx.windowId) return false
    const windowId = ctx.windowId
    const parsed = JSON.parse(data) as WorkspaceSavePayload
    // T0491: a workspace detached from this window keeps the terminals its detached window saved.
    const entry = await saveWindowWorkspaces(windowRegistry, windowId, parsed, () => detachedTerminalOwners.owned(windowId))
    if (!entry) return false
    // PLAN-018 T0183 — refresh path-guard allowlist after every save, so
    // add/remove/rename workspace propagates to the sandbox immediately.
    await syncPathGuardFromRegistry()
    // T0406 — a remote-profile window: hand its server the new roots.
    syncRemoteWorkspaceRoots(entry.profileId)
    // Also persist to profile snapshot so force-quit doesn't lose state
    if (entry.profileId) {
      profileManager.save(entry.profileId).catch(() => { /* ignore */ })
    }
    broadcastHub.broadcast('workspace:reload', data)
    return true
  })
  registerHandler('workspace:load', async (ctx) => {
    if (!ctx.windowId) return null
    const windowId = ctx.windowId
    // T0491: a full load is in sync with the entry, so a reattached workspace's terminals go back to this window.
    const entry = await windowRegistry.withEntry(windowId, (e) => {
      if (e) detachedTerminalOwners.releaseUnless(windowId, isWorkspaceDetached)
      return e
    })
    if (!entry) return null
    // T0406 — a remote window's workspaces reach the registry (applySnapshot) only
    // after the connect-time push, so push again once the window loads them.
    syncRemoteWorkspaceRoots(entry.profileId)
    return JSON.stringify({
      workspaces: entry.workspaces,
      activeWorkspaceId: entry.activeWorkspaceId,
      activeGroup: entry.activeGroup,
      terminals: entry.terminals,
      activeTerminalId: entry.activeTerminalId,
      layout: entry.layout,
    })
  })

  // Settings persistence
  registerHandler('settings:save', async (_ctx, data: string) => {
    const configPath = path.join(app.getPath('userData'), 'settings.json')
    await fs.writeFile(configPath, data, 'utf-8')
    try {
      const parsed = JSON.parse(data) as PersistedSettings
      logger.setConfig({
        loggingEnabled: parsed.loggingEnabled !== false,
        logLevel: normalizeLogLevel(parsed.logLevel),
      })
    } catch (error) {
      logger.error('[settings] Failed to parse settings payload for logging config:', error)
    }
    // Rebuild menu to reflect devtools toggle change
    buildMenu()
    // PLAN-044 / T0566: the usage-limit switch / text / delay take effect at once
    usageLimitScheduler?.refreshConfig()
    return true
  })
  registerHandler('settings:load', async (_ctx) => {
    const configPath = path.join(app.getPath('userData'), 'settings.json')
    try { return await fs.readFile(configPath, 'utf-8') } catch { return null }
  })
  registerHandler('settings:get-logging-info', async () => {
    return {
      ...logger.getInfo(),
      crashesDir: getCrashesDir(),
    }
  })
  registerHandler('settings:cleanup-logs', async () => {
    return { deletedCount: logger.cleanupOldLogs(10) }
  })

  // claude:* — shared with headless bat-server (PLAN-036 T0401, electron/handlers/claude.ts)
  registerClaudeHandlers(registerHandler, {
    emit: createElectronClaudeEmit(getAllWindows),
    homeDir: app.getPath('home'),
    getClaudeManager: () => claudeManager,
    getCodexManager: () => codexManager,
    sessionKinds: sessionManagerMap,
    messageArchiveDir: MESSAGE_ARCHIVE_DIR,
    // T0832: a closed panel's staged uploads go with it
    onSessionDisposed: sessionId => {
      void uploadStaging.disposeSession(sessionId)
      towerCards?.terminalEnded(sessionId, 'panel session disposed') // T0905: a panel Tower's cards
    },
  })

  // upload:* — shared with headless bat-server (PLAN-038 U1 / T0832, electron/handlers/uploads.ts).
  // Local window: <userData>/uploads; a remote client of this BAT stages here the same way.
  registerUploadHandlers(registerHandler, { getStaging: () => uploadStaging })

  // remote-tools:* — shared with headless bat-server (PLAN-037 T0411, electron/handlers/remote-tools.ts).
  // Local window on macOS / Linux: this machine's toolchain; Windows: host-platform.
  registerRemoteToolsHandlers(registerHandler, { isScrubbedEnvKey: isHeadlessScrubbedEnvKey })

  // ct:read-config-sources — shared with headless bat-server (T0701, electron/handlers/ct-config.ts).
  // Local window: this user's CT config layers (`CLAUDE_CONFIG_DIR` or ~/.claude, BUG-264); remote window: the bat-server's.
  // PLAN-073 W1 / T1070: + ct:update-config; the project layer only inside this host's workspaces (window-registry path-guard).
  registerCtConfigHandlers(registerHandler, { homeDir: app.getPath('home'), pathGuard: { isPathAllowed } })

  // worktree:* / git:* / git-scaffold:* / github:* — shared with headless bat-server
  // (PLAN-036 T0405, electron/handlers/git.ts). Local: plain `git` on PATH, githubCliPath from userData.
  registerGitHandlers(registerHandler, {
    getGithubCliPath: () => readPersistedSettingsSync()?.githubCliPath,
  })

  // fs:* / image:read-as-data-url / workspace:sync-roots — shared with headless bat-server
  // (PLAN-036 T0406, electron/handlers/fs.ts). Local: the window-registry path-guard
  // (rebuilt on startup and every workspace:save); fs:changed goes to every window +
  // remote clients, as before. No workspaceRoots: synced roots never widen this host's sandbox.
  registerFsHandlers(registerHandler, {
    emit: (channel, ...args) => {
      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.isDestroyed()) {
          try { win.webContents.send(channel, ...args) } catch { /* window closing */ }
        }
      }
      broadcastHub.broadcast(channel, ...args)
    },
    pathGuard: { isPathAllowed },
  })

  // Snippets
  registerHandler('snippet:getAll', (_ctx) => snippetDb.getAll())
  registerHandler('snippet:getById', (_ctx, id: number) => snippetDb.getById(id))
  registerHandler('snippet:create', (_ctx, input: CreateSnippetInput) => snippetDb.create(input))
  registerHandler('snippet:update', (_ctx, id: number, updates: Partial<CreateSnippetInput>) => snippetDb.update(id, updates))
  registerHandler('snippet:delete', (_ctx, id: number) => snippetDb.delete(id))
  registerHandler('snippet:toggleFavorite', (_ctx, id: number) => snippetDb.toggleFavorite(id))
  registerHandler('snippet:search', (_ctx, query: string) => snippetDb.search(query))
  registerHandler('snippet:getCategories', (_ctx) => snippetDb.getCategories())
  registerHandler('snippet:getFavorites', (_ctx) => snippetDb.getFavorites())
  registerHandler('snippet:getByWorkspace', (_ctx, workspaceId?: string) => snippetDb.getByWorkspace(workspaceId))

  // T0437 (BUG-105): attachment paths → the window's host form (ALWAYS_LOCAL; a detached
  // window is routed in bindProxiedHandlersToIpc, its windowId is null here).
  registerHandler('remote:resolve-client-paths', async (ctx, paths: unknown, purpose: unknown) => {
    const profileId = ctx.windowId ? (await windowRegistry.getEntry(ctx.windowId))?.profileId ?? null : null
    return resolveClientPaths(await clientPathTranslatorForBinding({ kind: 'bound', profileId }, 'local'), paths, purpose)
  })

  // Profile (subset exposed to remote clients)
  registerHandler('profile:list', (_ctx) => profileManager.list())
  // Local-only profile list (never proxied to remote). Used by the renderer
  // to resolve the window's own identity when connected to a remote host,
  // since the proxied profile:list returns the REMOTE host's profiles and
  // the client's local aliases won't be found there.
  ipcMain.handle('profile:list-local', () => profileManager.list())
  registerHandler('profile:load', (_ctx, profileId: string) => profileManager.load(profileId))
  registerHandler('profile:load-snapshot', (_ctx, profileId: string) => profileManager.loadSnapshot(profileId))
  registerHandler('profile:get-active-ids', (_ctx) => profileManager.getActiveProfileIds())
  registerHandler('profile:activate', (_ctx, profileId: string) => profileManager.activateProfile(profileId))
  registerHandler('profile:deactivate', (_ctx, profileId: string) => profileManager.deactivateProfile(profileId))
}

// ── Bind all proxied handlers to ipcMain ──

// Channels that MUST run locally even when connected to a remote host.
// These handlers depend on ctx.windowId which the remote protocol doesn't
// forward; proxying them would return null and break the UI.
// The snapshot data for workspaces is already replicated into the local
// windowRegistry via applySnapshot() at startup, so reading locally works.
// The set lives in remote/headless-channel-status.ts (ALWAYS_LOCAL_CHANNELS),
// shared with the headless parity ledger (T0390).

const DETACHED_WORKSPACE_CHANNELS = new Set(['workspace:load', 'workspace:save'])

/**
 * T0453 (BUG-113): workspace:load / workspace:save from a detached workspace window,
 * which has no registry entry of its own. Load returns the parent window's entry.
 * T0491: save is no longer a no-op, but it never stores the detached window's copy of the
 * entry: only the terminal list of its own workspace is merged into the parent's entry
 * (`saveDetachedWorkspaceTerminals`); every other field stays the parent's. Once the
 * parent's entry is gone (window removed from the profile) load returns null → "Workspace
 * not found" and save returns false.
 */
function invokeDetachedWorkspacePersistence(channel: string, workspaceId: string, args: unknown[]): Promise<unknown> {
  if (channel === 'workspace:save') return saveDetachedWorkspace(workspaceId, args[0])
  return loadDetachedWorkspace(workspaceId)
}

/** T0491: the detached window's terminals of `workspaceId` → its parent's entry. Queued synchronously (see `whenIdle`). */
async function saveDetachedWorkspace(workspaceId: string, data: unknown): Promise<boolean> {
  const parentWindowId = detachedWindowRecords.get(workspaceId)?.parentWindowId ?? null
  if (!parentWindowId || typeof data !== 'string') return false
  const entry = await saveDetachedWorkspaceTerminals(windowRegistry, parentWindowId, workspaceId, JSON.parse(data) as WorkspaceSavePayload)
  if (!entry) {
    logger.warn(`[detached] ${workspaceId}: parent window ${parentWindowId} has no registry entry, workspace:save dropped`)
    return false
  }
  if (entry.profileId) profileManager.save(entry.profileId).catch(() => { /* ignore */ })
  return true
}

async function loadDetachedWorkspace(workspaceId: string): Promise<unknown> {
  const parentWindowId = detachedWindowRecords.get(workspaceId)?.parentWindowId ?? null
  if (!parentWindowId) {
    logger.warn(`[detached] ${workspaceId}: no parent window recorded, workspace:load → null`)
    return null
  }
  const data = await invokeHandler('workspace:load', [], parentWindowId)
  if (data === null) logger.warn(`[detached] ${workspaceId}: parent window ${parentWindowId} has no registry entry, workspace:load → null`)
  return data
}

/**
 * T0437 (BUG-105): the translator deciding which client paths a sender's host can read.
 * Unbound / local profile → Identity. A remote profile → the live connection's translator
 * when the slot serves it, otherwise one built from the profile (null = reject all).
 * `missingProfile`: a registry window whose profile is gone routes locally ('local'); a
 * detached window in that state is refused ('refuse'), so it resolves nothing.
 */
async function clientPathTranslatorForBinding(
  binding: SenderProfileBinding,
  missingProfile: 'local' | 'refuse',
): Promise<PathTranslator | null> {
  if (binding.kind === 'unresolved') return null
  if (!binding.profileId) return new IdentityTranslator()
  const profile = await profileManager.getProfile(binding.profileId).catch(() => null)
  if (!profile) return missingProfile === 'local' ? new IdentityTranslator() : null
  if (profile.type !== 'remote') return new IdentityTranslator()
  const live = remoteConnections.get(profile.id)?.client?.pathTranslator ?? null
  return clientPathTranslatorForProfile(profile, live)
}

/** T0437: `remote:resolve-client-paths` from a detached workspace window — its parent's profile. */
async function resolveDetachedClientPaths(workspaceId: string, args: unknown[]): Promise<unknown> {
  const translator = await clientPathTranslatorForBinding(await resolveDetachedBinding(workspaceId), 'refuse')
  return resolveClientPaths(translator, args[0], args[1])
}

function bindProxiedHandlersToIpc() {
  for (const channel of PROXIED_CHANNELS) {
    ipcMain.handle(channel, async (event, ...args: unknown[]) => {
      const windowId = getWindowIdByWebContents(event.sender)

      // T0453 (BUG-113): a detached workspace window reads its parent's workspaces; T0491: it
      // writes back only its own workspace's terminal list.
      if (!windowId && DETACHED_WORKSPACE_CHANNELS.has(channel)) {
        const detachedWorkspaceId = getDetachedWorkspaceIdByWebContents(event.sender)
        if (detachedWorkspaceId !== null) return invokeDetachedWorkspacePersistence(channel, detachedWorkspaceId, args)
      }

      // T0437: a detached workspace window resolves attachment paths as its parent's profile.
      if (!windowId && channel === 'remote:resolve-client-paths') {
        const detachedWorkspaceId = getDetachedWorkspaceIdByWebContents(event.sender)
        if (detachedWorkspaceId !== null) return resolveDetachedClientPaths(detachedWorkspaceId, args)
      }

      // ALWAYS_LOCAL channels never proxy.
      if (ALWAYS_LOCAL_CHANNELS.has(channel)) {
        return invokeHandler(channel, args, windowId)
      }

      // Route per sender window's profile type. A remote profile window
      // proxies to the remote server; a local profile window stays local
      // even if another window has an active remote connection.
      let senderIsRemote = false
      let senderProfileId: string | null = null
      if (windowId) {
        const entry = await windowRegistry.getEntry(windowId)
        if (entry?.profileId) {
          senderProfileId = entry.profileId
          const profile = await profileManager.getProfile(entry.profileId)
          senderIsRemote = profile?.type === 'remote'
        }
      } else {
        // T0446 (BUG-112): a detached workspace window routes as its parent window's
        // profile (fail-closed when that cannot be resolved). Its handlers still get
        // windowId null, so a local detached window behaves exactly as before.
        const detachedWorkspaceId = getDetachedWorkspaceIdByWebContents(event.sender)
        if (detachedWorkspaceId !== null) {
          const binding = await resolveDetachedBinding(detachedWorkspaceId)
          const boundProfileId = senderBindingProfileId(binding)
          const profile = boundProfileId ? await profileManager.getProfile(boundProfileId).catch(() => null) : null
          ;({ senderIsRemote, senderProfileId } = detachedSenderRouteIdentity(binding, profile ? profile.type : null))
        }
      }

      // T0443 (BUG-110): a remote-profile window that is not served by its own live
      // connection (no client, reconnecting, gave up) is refused, never run on this
      // machine; each refusal is also pushed to the window (the renderer shows one
      // notice per outage). T0463: only the sender profile's own registry entry
      // counts — another profile's connection never serves (or blocks) it.
      const conn = senderProfileId ? remoteConnections.connectionState(senderProfileId) : null
      const route = planProfileProxiedInvokeRoute({ senderIsRemote, senderProfileId, conn })
      if (route.kind === 'local') return invokeHandler(channel, args, windowId)
      const senderClient = route.kind === 'remote' ? liveRemoteClient(senderProfileId) : null
      if (senderClient) return senderClient.invoke(channel, args)
      const profileId = route.kind === 'refuse' ? route.profileId : senderProfileId ?? ''
      const reason = route.kind === 'refuse' ? route.reason : 'no-client'
      if (!event.sender.isDestroyed()) {
        event.sender.send(REMOTE_INVOKE_REFUSED_CHANNEL, { errorCode: REMOTE_NOT_CONNECTED, profileId, reason, channel })
      }
      throw Object.assign(new Error(formatRemoteNotConnectedError(channel, profileId, reason)), { code: REMOTE_NOT_CONNECTED, profileId, reason })
    })
  }
}

// ── Renderer debug log (fire-and-forget, no blocking) ──
ipcMain.on('debug:log', (_event, ...args: unknown[]) => {
  logger.log('[RENDERER]', ...args)
})

ipcMain.on('log:renderer-write', (_event, level: unknown, args: unknown[]) => {
  const payload = Array.isArray(args) ? args : [args]
  logger.writeRenderer(level, payload)
})

// ── Local-only IPC handlers (not proxied) ──

// T0393 (PLAN-036 P0-E): a WSL profile window's folder dialog opens in the
// distro user's home (`\\wsl.localhost\<distro>\home\<user>`). Same routing
// condition as bindProxiedHandlersToIpc: only while the window is actually
// served by its remote connection. Anything else → null (original default).
const resolveWslFolderDefault = createWslFolderDefaultResolver({
  log: (message) => logger.warn(message),
})

async function wslFolderDefaultForSender(sender: Electron.WebContents): Promise<string | null> {
  if (process.platform !== 'win32') return null
  try {
    // T0446: a detached workspace window uses its parent window's binding.
    const profileId = senderBindingProfileId(await getSenderProfileBinding(sender))
    if (!profileId || !liveRemoteClient(profileId)) return null
    const distro = wslDistroForFolderDialog(await profileManager.getProfile(profileId))
    if (!distro) return null
    const defaultPath = await resolveWslFolderDefault(distro)
    logger.log(`[wsl-folder] select-folder default for ${distro}: ${defaultPath ?? '(fallback to home)'}`)
    return defaultPath
  } catch (err) {
    logger.warn('[wsl-folder] select-folder default failed:', err)
    return null
  }
}

function registerLocalHandlers() {
  ipcMain.handle('dialog:select-folder', async (event) => {
    const parentWin = BrowserWindow.fromWebContents(event.sender)
    const wslDefaultPath = await wslFolderDefaultForSender(event.sender)
    const result = await dialog.showOpenDialog(parentWin!, {
      defaultPath: wslDefaultPath ?? app.getPath('home'),
      properties: ['openDirectory', 'createDirectory', 'multiSelections'],
    })
    return result.canceled ? null : result.filePaths
  })

  ipcMain.handle('dialog:select-images', async (event) => {
    const parentWin = BrowserWindow.fromWebContents(event.sender)
    const result = await dialog.showOpenDialog(parentWin!, {
      defaultPath: app.getPath('home'),
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] }],
      properties: ['openFile', 'multiSelections'],
    })
    return result.canceled ? [] : result.filePaths
  })

  ipcMain.handle('dialog:select-files', async (event) => {
    const parentWin = BrowserWindow.fromWebContents(event.sender)
    const result = await dialog.showOpenDialog(parentWin!, {
      defaultPath: app.getPath('home'),
      properties: ['openFile', 'multiSelections'],
    })
    return result.canceled ? [] : result.filePaths
  })

  // T0436 / BUG-108: Claude / Codex panel attachments. Images are read here, on the
  // client, from the paths this dialog returned — the renderer passes no path. Local-only
  // on purpose (not PROXIED_CHANNELS / registerHandler): see electron/image-attachments.ts.
  ipcMain.handle('dialog:select-attachments', async (event) => {
    const parentWin = BrowserWindow.fromWebContents(event.sender)
    const result = await dialog.showOpenDialog(parentWin!, {
      defaultPath: app.getPath('home'),
      properties: ['openFile', 'multiSelections'],
    })
    const selection = await readSelectedAttachments(result.canceled ? [] : result.filePaths)
    // T0833: the only paths `upload-client:prepare` accepts as `path` sources for this window.
    if (selection.files.length > 0) uploadClient.noteSelectedPaths(trackUploadSender(event.sender), selection.files)
    return selection
  })

  // PLAN-038 U2 / T0833: client upload driver (electron/upload-client.ts). Local only on purpose
  // (not PROXIED_CHANNELS): main routes each call to the window's own profile connection.
  ipcMain.handle('upload-client:prepare', (event, sessionKey: unknown, sources: unknown) =>
    uploadClient.prepare(trackUploadSender(event.sender), sessionKey, sources))
  ipcMain.handle('upload-client:begin', (event, transferId: unknown) =>
    uploadClient.begin(trackUploadSender(event.sender), transferId))
  ipcMain.handle('upload-client:chunk', (event, transferId: unknown, offset: unknown, data: unknown) =>
    uploadClient.chunk(trackUploadSender(event.sender), transferId, offset, data))
  ipcMain.handle('upload-client:finish', (event, transferId: unknown) =>
    uploadClient.finish(trackUploadSender(event.sender), transferId))
  ipcMain.handle('upload-client:run', (event, transferId: unknown) =>
    uploadClient.run(trackUploadSender(event.sender), transferId))
  ipcMain.handle('upload-client:abort', (event, id: unknown) =>
    uploadClient.abort(trackUploadSender(event.sender), id))

  // T1057 (src/lib/worker-alerts.ts): Worker / Tower alerts. 🔴 Local only (ipcMain.handle, not
  // registerHandler / PROXIED_CHANNELS / HELPER_CHANNEL_ROLES): the sound file and the notification
  // belong to the machine the user sits at, also in a remote window. Text = work order ids + tab title.
  const pickedWorkerAlertSounds = new PickedWorkerAlertSounds(
    () => path.join(app.getPath('userData'), WORKER_ALERT_PICKED_FILE),
    { read: p => fsSync.readFileSync(p, 'utf-8'), write: (p, data) => fsSync.writeFileSync(p, data, 'utf-8'), log: msg => logger.log(msg) },
  )
  ipcMain.handle('worker-alert:select-sound', async (event) => {
    const parentWin = BrowserWindow.fromWebContents(event.sender)
    const options: Electron.OpenDialogOptions = {
      defaultPath: app.getPath('home'),
      properties: ['openFile'],
      filters: [{ name: 'Audio', extensions: [...WORKER_ALERT_SOUND_EXTENSIONS] }],
    }
    const result = parentWin ? await dialog.showOpenDialog(parentWin, options) : await dialog.showOpenDialog(options)
    const picked = result.canceled ? undefined : result.filePaths[0]
    if (!picked || !path.isAbsolute(picked) || !workerAlertSoundExtension(picked)) return null
    pickedWorkerAlertSounds.add(picked)
    return picked
  })
  ipcMain.handle('worker-alert:read-sound', async (_event, soundPath: unknown) => {
    const result = await readWorkerAlertSound(soundPath, {
      readSettings: () => readPersistedSettingsSync() as Record<string, unknown> | null,
      pickedPaths: pickedWorkerAlertSounds.list(),
      stat: p => fs.stat(p),
      readFile: p => fs.readFile(p),
    })
    if (!result.ok) logger.log(`[worker-alert] read-sound refused: ${result.reason}`)
    return result
  })
  ipcMain.handle('worker-alert:notify', (event, opts: { title?: unknown; body?: unknown }) => {
    const title = typeof opts?.title === 'string' ? opts.title.slice(0, 200) : ''
    const body = typeof opts?.body === 'string' ? opts.body.slice(0, 300) : ''
    if (!title) return false
    const win = BrowserWindow.fromWebContents(event.sender)
    // silent: the renderer plays the alert's own sound (or none); a click focuses the asking window
    createElectronNotifier(Notification, () => (win ? [win, ...getAllWindows()] : getAllWindows()))
      .notify({ title, body, silent: true })
    return true
  })
  ipcMain.handle('worker-alert:has-focused-window', () => getAllWindows().some(w => !w.isDestroyed() && w.isFocused()))

  ipcMain.handle('dialog:confirm', async (event, message: string, title?: string) => {
    const parentWin = BrowserWindow.fromWebContents(event.sender)
    const result = await dialog.showMessageBox(parentWin!, {
      type: 'warning',
      buttons: ['OK', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      title: title || 'Confirm',
      message,
    })
    return result.response === 0
  })

  // T0460 / BUG-105: file: URLs open with openPath; an executable asks first (main-side
  // dialog, Cancel is the default). T0461: other URLs reach shell.openExternal only for
  // http / https / mailto, and shell:open-path asks before an executable too.
  const statForOpen = (filePath: string) => {
    try {
      const st = fsSync.statSync(filePath)
      return { isFile: st.isFile(), mode: st.mode }
    } catch {
      return null
    }
  }
  const confirmExecutableFor = (sender: Electron.WebContents) => async (filePath: string) => {
    const options = buildExecutableConfirmDialog(filePath, process.platform, readPersistedSettingsSync()?.language)
    const parentWin = BrowserWindow.fromWebContents(sender)
    const result = parentWin ? await dialog.showMessageBox(parentWin, options) : await dialog.showMessageBox(options)
    return result.response === EXECUTABLE_CONFIRM_OPEN_INDEX
  }
  ipcMain.handle('shell:open-external', async (event, url: string) => handleOpenExternal(url, {
    platform: process.platform,
    openPath: (filePath) => shell.openPath(filePath),
    openExternal: (target) => shell.openExternal(target),
    exists: (filePath) => fsSync.existsSync(filePath),
    stat: statForOpen,
    confirmExecutable: confirmExecutableFor(event.sender),
    notifyNotFound: (filePath) => {
      dialog.showMessageBox({ type: 'warning', title: 'File not found', message: `File does not exist:\n${filePath}` })
    },
    logError: (message) => logger.error(message),
  }))
  ipcMain.handle('shell:open-path', async (event, folderPath: string) => handleOpenPath(folderPath, {
    platform: process.platform,
    openPath: (filePath) => shell.openPath(filePath),
    stat: statForOpen,
    confirmExecutable: confirmExecutableFor(event.sender),
    logError: (message) => logger.error(message),
  }))
  ipcMain.handle('shell:open-in-editor', async (_event, folderPath: string, editorType: 'code' | 'code-insiders', customPath?: string) => {
    const { execFile } = await import('child_process')
    const defaultCmd = editorType === 'code-insiders' ? 'code-insiders' : 'code'
    const raw = customPath?.trim().replace(/^["']+|["']+$/g, '').trim()
    const executable = raw || defaultCmd
    return new Promise<{ success: boolean; error?: { type: string; executable: string; message: string } }>((resolve) => {
      execFile(executable, ['--new-window', folderPath], { timeout: 10000, windowsHide: true }, (err) => {
        if (err) {
          logger.error(`Failed to open ${folderPath} in ${executable}:`, err)
          if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
            resolve({ success: false, error: { type: 'ENOENT', executable, message: `Executable not found: ${executable}` } })
            return
          }
          resolve({ success: false, error: { type: 'EXEC_ERROR', executable, message: err.message } })
          return
        }
        resolve({ success: true })
      })
    })
  })

  // T0863: the startup check's result — the first window to ask gets a newer version, the others null
  // (one dialog per BAT start); null when checkForUpdates is off now. Windows never call GitHub themselves.
  ipcMain.handle('update:claim-startup-result', () => startupUpdateCheck.claim(() => readUpdateSettings().checkForUpdates))
  ipcMain.handle('update:get-version', () => app.getVersion())

  // T0784 (Electron 44+): main's clipboard is W3C-style (`read()` / `write()` + ClipboardItem,
  // Promise-based); readImage / writeImage are gone. Channel names, arguments and return
  // shapes are unchanged. Reading: readClipboardPng (electron/image-attachments.ts).
  const readClipboardImage = async (options?: ReadClipboardPngOptions): Promise<Electron.NativeImage> => {
    const png = await readClipboardPng(clipboard, options)
    return png ? nativeImage.createFromBuffer(png) : nativeImage.createEmpty()
  }
  ipcMain.handle('clipboard:saveImage', async () => {
    const image = await readClipboardImage()
    if (image.isEmpty()) return null
    const os = await import('os')
    const filePath = path.join(os.tmpdir(), `bat-clipboard-${Date.now()}.png`)
    await fs.writeFile(filePath, image.toPNG())
    return filePath
  })
  // T0436 / BUG-108: panel paste attachments take the image straight from this machine's
  // clipboard (no temp file, no proxied image:read-as-data-url). clipboard:saveImage stays
  // for PromptBox, which needs a file path for the terminal agent.
  // T0893 / BUG-216: a clipboard PNG over 2 × the 10 MiB cap is refused before it is copied out,
  // decoded and re-encoded (same `Image too large` error); smaller ones are unchanged.
  ipcMain.handle('clipboard:read-image-data-url', () => readClipboardImage({ refuseAboveBytes: CLIPBOARD_IMAGE_EARLY_REFUSE_BYTES }).then(clipboardImageToDataUrl))
  // T0893 / BUG-216: the terminal's Ctrl+V only needs to know whether there is an image — MIME types
  // only, the image is never fetched. Local-only like the channels around it (not proxied, not a helper channel).
  ipcMain.handle('clipboard:has-image', () => hasClipboardImage(clipboard))
  // T0522 / BUG-128: Finder-copied items as paths for Command+V in a terminal (macOS; [] elsewhere).
  ipcMain.handle('clipboard:read-file-paths', () => readClipboardFilePaths(clipboard, process.platform))
  ipcMain.handle('clipboard:writeImage', async (_event, filePath: string) => {
    const image = nativeImage.createFromPath(filePath)
    if (image.isEmpty()) return false
    // Written as image/png; on Windows Electron also puts CF_DIB / CF_BITMAP on the clipboard
    // (T0784 measured: PNG, Format17, Bitmap, DeviceIndependentBitmap), as writeImage did.
    await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(image.toPNG())], { type: 'image/png' }) })])
    return true
  })

  // Remote server handlers (always local)
  ipcMain.handle('remote:start-server', async (_event, port?: number, token?: string, bindInterface?: 'localhost' | 'tailscale' | 'all') => {
    try { return await remoteServer.start(port, token, bindInterface) }
    catch (err: unknown) { return { error: err instanceof Error ? err.message : String(err) } }
  })
  ipcMain.handle('remote:stop-server', async () => {
    remoteServer.stop()
    return true
  })
  ipcMain.handle('remote:server-status', async () => ({
    running: remoteServer.isRunning,
    port: remoteServer.port,
    bindInterface: remoteServer.bindInterface,
    host: remoteServer.host,
    fingerprint: remoteServer.currentFingerprint,
    clients: remoteServer.connectedClients
  }))

  // T0218 (PLAN-021): Hot-switch RemoteServer to a new port, retaining token.
  // On failure, attempts rollback to the old port so existing PTYs with
  // BAT_REMOTE_PORT env var don't break.
  ipcMain.handle('remote:restart-server', async (_event, newPort: number) => {
    try {
      if (!Number.isInteger(newPort) || newPort < REMOTE_PORT_MIN || newPort > REMOTE_PORT_MAX) {
        return { error: `Port ${newPort} out of range [${REMOTE_PORT_MIN}, ${REMOTE_PORT_MAX}]` }
      }
      return await remoteServer.restart(newPort)
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : String(err) }
    }
  })

  // Mobile QR code connection: ensure server is running, return connection URL
  ipcMain.handle('tunnel:get-connection', async () => {
    try {
      if (!remoteServer.isRunning) {
        await remoteServer.start()
      }
      const port = remoteServer.port!
      const token = remoteServer.currentToken
      const fingerprint = remoteServer.currentFingerprint
      return getConnectionInfo(port, token, fingerprint)
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : String(err) }
    }
  })

  // Remote client handlers
  ipcMain.handle('remote:connect', async (event, host: string, port: number, token: string, label?: string, fingerprint?: string) => {
    let boundProfileId: string | null = null
    try {
      // T0446 (BUG-112): a detached workspace window connects as its parent window's
      // profile; one whose binding cannot be resolved must not connect unpinned.
      const senderBinding = await getSenderProfileBinding(event.sender)
      if (senderBinding.kind === 'unresolved') {
        logger.warn(`[remote:connect] refused for a detached window with an unresolved profile binding (${host}:${port})`)
        return { error: 'Detached window profile binding could not be resolved', errorCode: 'binding-unresolved' }
      }
      boundProfileId = senderBinding.profileId
      const boundProfile = boundProfileId ? await profileManager.getProfile(boundProfileId) : null
      // T0463 (PLAN-039): keyed by the bound profile — a window without a binding has
      // no registry key and is refused (binding-missing). T0419 (BUG-096): pin with the
      // bound profile's fingerprint and reuse the client loadProfileSnapshotDetailed
      // already verified. T0430: a failed connect keeps the entry's current client and
      // tears down the candidate (SSH tunnel, reconnect timer).
      const outcome = await remoteConnections.connect({
        profileId: boundProfileId,
        profile: boundProfile,
        request: { host, port, token, fingerprint },
        run: (client, expectedFingerprint) => client.connect(host, port, token, label, expectedFingerprint),
      })
      pushRemoteClientStatus(boundProfileId)
      switch (outcome.kind) {
        case 'reject':
          logger.warn(`[remote:connect] refused for profile ${boundProfileId} (${host}:${port}) [${outcome.errorCode}]: ${outcome.error}`)
          return { error: outcome.error, errorCode: outcome.errorCode }
        case 'limit':
          logger.warn(`[remote:connect] refused for profile ${boundProfileId} (${host}:${port}): ${outcome.cap} remote profiles already connected`)
          return { error: `Too many remote profiles connected at once (limit ${outcome.cap})`, errorCode: 'remote-limit', limit: outcome.cap }
        case 'aborted':
          return { error: 'Connection was torn down while connecting', errorCode: 'aborted' }
        case 'failed':
          logger.warn(`[remote:connect] connect failed for profile ${boundProfileId} (${host}:${port}) [${outcome.result.errorCode ?? 'unknown'}]; keeping current client`)
          return { error: outcome.result.error || 'Connection failed (auth rejected or unreachable)', errorCode: outcome.result.errorCode, fingerprint: outcome.result.fingerprint }
        case 'reuse':
          logger.log(`[remote:connect] reusing verified client for profile ${boundProfileId} (${host}:${port})`)
          return { connected: true, fingerprint: outcome.fingerprint }
        case 'connected':
          warnSameTargetProfiles(boundProfileId, outcome)
          return { connected: true, fingerprint: outcome.result.fingerprint }
      }
    } catch (err: unknown) {
      pushRemoteClientStatus(boundProfileId)
      return { error: err instanceof Error ? err.message : String(err) }
    }
  })
  ipcMain.handle('remote:disconnect', async (event) => {
    // T0463: sender-scoped — only the connection of the profile the sender window is
    // bound to (a detached window: its parent's, T0446); other profiles are untouched.
    const profileId = senderBindingProfileId(await getSenderProfileBinding(event.sender))
    if (!profileId) return true
    await remoteConnections.dropProfile(profileId)
    pushRemoteClientStatus(profileId)
    return true
  })
  ipcMain.handle('remote:client-status', async (event) => {
    // T0446: a detached workspace window reports its parent window's connection.
    // T0463: the sender profile's own registry entry.
    const client = liveRemoteClient(senderBindingProfileId(await getSenderProfileBinding(event.sender)))
    return {
      connected: !!client,
      info: client?.connectionInfo ?? null,
    }
  })
  // T0513 (BUG-123): ALWAYS local — the Profile dialog's status light reads this machine's facts, not the
  // target's `profile:list` (a headless bat-server answers that with an empty stub).
  ipcMain.handle('remote:profile-connection-states', () => getProfileConnectionSnapshots())
  ipcMain.handle('remote:test-connection', async (_event, host: string, port: number, token: string, fingerprint?: string) => {
    const testClient = new RemoteClient(() => [])
    try {
      const result = await testClient.connect(host, port, token, undefined, fingerprint)
      testClient.disconnect()
      return {
        ok: result.ok,
        fingerprint: result.fingerprint,
        errorCode: result.errorCode,
        error: result.error,
        metadata: testClient.serverMetadata,
      }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })
  // PLAN-031 T0319 — main process arch detection (WSL/Docker/SSH dispatch).
  // Renderer passes profileId; main resolves to full ProfileEntry via
  // profileManager — never trust an inline profile object from the renderer.
  ipcMain.handle('remote:detect-arch', async (_event, profileId: string) => {
    if (typeof profileId !== 'string' || !/^[a-zA-Z0-9._-]+$/.test(profileId)) {
      return { ok: false, error: 'Invalid profileId', errorCode: 'detect-failed' as const }
    }
    const profile = await profileManager.getProfile(profileId)
    if (!profile) {
      return { ok: false, error: `Profile not found: ${profileId}`, errorCode: 'no-state' as const }
    }
    const { detectRemoteArch } = await import('./remote/arch-detect')
    return detectRemoteArch(profile)
  })

  // PLAN-037 T0411 — remote toolchain detection for a profile from a window not
  // bound to it (setup wizard, settings): short connection to the profile's
  // bat-server → remote-tools:detect → disconnect. profileId validated like
  // remote:detect-arch; connection parameters come from the stored profile.
  ipcMain.handle('remote:detect-tools', async (_event, profileId: string) =>
    detectRemoteToolsForProfile(profileId, {
      getProfile: id => profileManager.getProfile(id),
      createClient: profile => new RemoteClient(() => [], profile),
      detectLocal: () => runRemoteToolsDetect({ isScrubbedEnvKey: isHeadlessScrubbedEnvKey }),
    }),
  )

  // PLAN-031 T0318 — server bundle download (manifest fetch + tarball + SHA verify).
  // Cancellation IPC deferred to T0320 distributor; current API is fire-and-resolve.
  ipcMain.handle(
    'server-bundle:download',
    async (
      evt,
      opts: {
        arch: 'linux-x64' | 'linux-arm64' | 'darwin-arm64'
        version: string
        baseURL?: string
        githubToken?: string
      },
    ) => {
      if (
        !opts ||
        typeof opts.arch !== 'string' ||
        !['linux-x64', 'linux-arm64', 'darwin-arm64'].includes(opts.arch) ||
        typeof opts.version !== 'string' ||
        opts.version.length === 0
      ) {
        return {
          ok: false as const,
          errorCode: 'manifest-fetch-failed' as const,
          error: 'Invalid arguments to server-bundle:download',
        }
      }
      const cacheDir = path.join(app.getPath('userData'), 'bat-server-bundles')
      const { downloadServerBundle } = await import('./remote/server-bundle-download')
      const onProgress = (event: {
        phase: 'manifest' | 'tarball'
        bytesDownloaded: number
        bytesTotal: number
        percent: number
      }) => {
        if (!evt.sender.isDestroyed()) {
          evt.sender.send('server-bundle:download-progress', event)
        }
      }
      return downloadServerBundle({
        arch: opts.arch,
        version: opts.version,
        cacheDir,
        baseURL: opts.baseURL,
        githubToken: opts.githubToken,
        onProgress,
      })
    },
  )

  // PLAN-031 T0320 — server bundle distributor (cache → baseline → download).
  // Resolves arch from profile, then dispatches three-layer lookup. Composes
  // T0316 baseline / T0317 SHA / T0318 download / T0319 detectRemoteArch.
  ipcMain.handle(
    'server-bundle:distribute',
    async (
      evt,
      opts: {
        // Either profileId (existing profile) OR draftProfile (wizard pre-write).
        // T0321: WSL install-bundle step runs before writeProfileStep so no
        // persisted profile exists yet — pass draftProfile with the minimal
        // fields needed by detectRemoteArch (targetOS + per-OS target field).
        profileId?: string
        draftProfile?: {
          targetOS: 'local' | 'wsl-linux' | 'docker-linux' | 'ssh-linux' | 'ssh-darwin'
          wslDistro?: string
          dockerContainer?: string
          /** T0853 (Q-1): `docker:server-arch` result, for a container that does not exist yet. */
          dockerServerArch?: string
          dockerHost?: string
          sshHost?: string
          sshUser?: string
          sshPort?: number
          sshKeyPath?: string
          useSshTunnel?: boolean
          sshServerArch?: string
        }
        version?: string
        baseURL?: string
        githubToken?: string
        operationId?: string
      },
    ) => {
      let profile: ProfileEntry | null = null
      if (opts && typeof opts.profileId === 'string' && /^[a-zA-Z0-9._-]+$/.test(opts.profileId)) {
        profile = await profileManager.getProfile(opts.profileId)
        if (!profile) {
          return {
            ok: false as const,
            errorCode: 'arch-detection-failed' as const,
            error: `Profile not found: ${opts.profileId}`,
          }
        }
      } else if (opts && opts.draftProfile && typeof opts.draftProfile.targetOS === 'string') {
        const draft = opts.draftProfile
        // Validate per-OS target identifier with the same regex used by other
        // child_process spawn paths (CLAUDE.md Child Process Spawning rule).
        const NAME_RX = /^[a-zA-Z0-9._-]+$/
        if (draft.targetOS === 'wsl-linux') {
          if (!draft.wslDistro || !NAME_RX.test(draft.wslDistro)) {
            return {
              ok: false as const,
              errorCode: 'arch-detection-failed' as const,
              error: 'draftProfile.wslDistro missing or invalid',
            }
          }
        } else if (draft.targetOS === 'docker-linux') {
          if (!draft.dockerContainer || !NAME_RX.test(draft.dockerContainer)) {
            return {
              ok: false as const,
              errorCode: 'arch-detection-failed' as const,
              error: 'draftProfile.dockerContainer missing or invalid',
            }
          }
          // T0853 (Q-1): optional; only the two linux bundle arches (as `docker:server-arch` returns them).
          if (draft.dockerServerArch !== undefined && draft.dockerServerArch !== 'linux-x64' && draft.dockerServerArch !== 'linux-arm64') {
            return {
              ok: false as const,
              errorCode: 'arch-detection-failed' as const,
              error: 'draftProfile.dockerServerArch invalid',
            }
          }
        } else if (draft.targetOS === 'ssh-linux' || draft.targetOS === 'ssh-darwin') {
          // T0322 — SSH path requires sshHost + cached sshServerArch (sshUser optional since T0505)
          // (verify-auth step writes ctx.state.sshServerArch from `uname -sm`).
          // Distributor's arch-detect reads profile.sshServerArch directly with
          // no SSH re-fetch, so it must be present in the draftProfile.
          if (!draft.sshHost || typeof draft.sshHost !== 'string' || draft.sshHost.trim() === '') {
            return {
              ok: false as const,
              errorCode: 'arch-detection-failed' as const,
              error: 'draftProfile.sshHost missing or invalid',
            }
          }
          // T0505: an empty user is allowed (ssh config decides it); a set
          // one must still pass the whitelist.
          if (draft.sshUser !== undefined && draft.sshUser !== ''
            && (typeof draft.sshUser !== 'string' || !NAME_RX.test(draft.sshUser))) {
            return {
              ok: false as const,
              errorCode: 'arch-detection-failed' as const,
              error: 'draftProfile.sshUser missing or invalid',
            }
          }
          if (!draft.sshServerArch || typeof draft.sshServerArch !== 'string' || draft.sshServerArch.trim() === '') {
            return {
              ok: false as const,
              errorCode: 'arch-detection-failed' as const,
              error: 'draftProfile.sshServerArch missing — run verify-auth before install-bundle',
            }
          }
        }
        const now = Date.now()
        profile = {
          id: '__wizard_draft__',
          name: '__wizard_draft__',
          type: 'remote',
          createdAt: now,
          updatedAt: now,
          targetOS: draft.targetOS,
          wslDistro: draft.wslDistro,
          dockerContainer: draft.dockerContainer,
          ...(draft.targetOS === 'docker-linux' && draft.dockerServerArch ? { dockerServerArch: draft.dockerServerArch } : {}),
          dockerHost: draft.dockerHost,
          sshHost: draft.sshHost,
          sshUser: draft.sshUser,
          sshPort: draft.sshPort,
          sshKeyPath: draft.sshKeyPath,
          useSshTunnel: draft.useSshTunnel,
          sshServerArch: draft.sshServerArch,
        } as ProfileEntry
      } else {
        return {
          ok: false as const,
          errorCode: 'arch-detection-failed' as const,
          error: 'Either profileId or draftProfile must be provided',
        }
      }
      const { distributeServerBundle } = await import('./remote/server-bundle-distributor')
      const onProgress = (event: {
        phase: 'manifest' | 'tarball'
        bytesDownloaded: number
        bytesTotal: number
        percent: number
      }) => {
        if (!evt.sender.isDestroyed()) {
          evt.sender.send('server-bundle:distribute-progress', event)
        }
      }
      // T0830: an `operationId` makes the download abortable (wizard step abort);
      // without one the call is exactly as before.
      const operation = wizardOperations.begin(opts.operationId)
      try {
        return await distributeServerBundle({
          profile,
          version: opts.version,
          baseURL: opts.baseURL,
          githubToken: opts.githubToken,
          onProgress,
          ...(operation.signal ? { signal: operation.signal } : {}),
        })
      } finally {
        operation.end()
      }
    },
  )

  // D146 / T0547 — setup wizard "Import local tarball…" (offline / intranet: no
  // baseline in the installer any more). The tarball, and its .sha256 when it is not
  // next to it, come from file dialogs; server-bundle-import.ts whitelists the name
  // and verifies + copies with Node fs into the same cache a download fills.
  ipcMain.handle('server-bundle:import-local', async (evt, opts: unknown) => {
    const { importLocalServerBundle } = await import('./remote/server-bundle-import')
    const parentWin = BrowserWindow.fromWebContents(evt.sender)
    const pick = async (options: Electron.OpenDialogOptions): Promise<string | null> => {
      const result = parentWin
        ? await dialog.showOpenDialog(parentWin, options)
        : await dialog.showOpenDialog(options)
      return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0]
    }
    return importLocalServerBundle(opts, {
      cacheDir: path.join(app.getPath('userData'), 'bat-server-bundles'),
      pickTarball: title => pick({
        title,
        defaultPath: app.getPath('downloads'),
        properties: ['openFile'],
        filters: [
          { name: 'BAT server bundle (*.tar.gz)', extensions: ['gz'] },
          { name: 'All files', extensions: ['*'] },
        ],
      }),
      pickSidecar: (title, tarballFilename) => pick({
        title,
        defaultPath: `${tarballFilename}.sha256`,
        properties: ['openFile'],
        filters: [
          { name: 'SHA-256 (*.sha256)', extensions: ['sha256'] },
          { name: 'All files', extensions: ['*'] },
        ],
      }),
    })
  })

  ipcMain.handle('remote:list-profiles', async (_event, host: string, port: number, token: string, fingerprint?: string) => {
    const tempClient = new RemoteClient(() => [])
    try {
      const result = await tempClient.connect(host, port, token, undefined, fingerprint)
      if (!result.ok) return { error: result.error || 'Connection failed', errorCode: result.errorCode, fingerprint: result.fingerprint }
      const listed = await tempClient.invoke('profile:list', []) as { profiles: { id: string; name: string; type: string }[]; activeProfileIds: string[] }
      tempClient.disconnect()
      return {
        profiles: listed.profiles.map(p => ({ id: p.id, name: p.name, type: p.type })),
        activeProfileIds: listed.activeProfileIds ?? [],
        fingerprint: result.fingerprint,
      }
    } catch (err) {
      tempClient.disconnect()
      return { error: err instanceof Error ? err.message : String(err) }
    }
  })

  // Profile handlers (local-only — list/load/activate/deactivate/get-active-ids are proxied)
  ipcMain.handle('profile:create', async (_event, name: string, options?: { type?: 'local' | 'remote'; remoteHost?: string; remotePort?: number; remoteToken?: string; remoteProfileId?: string; remoteFingerprint?: string }) => {
    const created = await profileManager.create(name, options)
    void syncWslKeepAlive('profile:create')
    return created
  })
  ipcMain.handle('profile:save', async (_event, profileId: string) => profileManager.save(profileId))
  ipcMain.handle('profile:delete', async (_event, profileId: string) => {
    const deleted = await profileManager.delete(profileId)
    void syncWslKeepAlive('profile:delete')
    // T0750 (BUG-184): the deleted profile's windows go too (they stayed in the tray menu).
    if (deleted) await closeWindowsOfDeletedProfile(profileId)
    return deleted
  })
  ipcMain.handle('profile:rename', async (_event, profileId: string, newName: string) => profileManager.rename(profileId, newName))
  ipcMain.handle('profile:duplicate', async (_event, profileId: string, newName: string) => {
    const duplicated = await profileManager.duplicate(profileId, newName)
    void syncWslKeepAlive('profile:duplicate')
    return duplicated
  })
  ipcMain.handle('profile:update', async (_event, profileId: string, updates: { remoteHost?: string; remotePort?: number; remoteToken?: string; remoteProfileId?: string; remoteFingerprint?: string; targetOS?: 'local' | 'wsl-linux' | 'docker-linux' | 'ssh-linux' | 'ssh-darwin'; wslDistro?: string; dockerContainer?: string; dockerHost?: string; dockerMounts?: Array<{ host: string; container: string }>; sshHost?: string; sshUser?: string; sshPort?: number; sshKeyPath?: string; useSshTunnel?: boolean; tunnelLocalPort?: number; sshServerArch?: string; wslKeepAlive?: boolean }) => {
    const previousFingerprint = (await profileManager.getProfile(profileId))?.remoteFingerprint
    const updated = await profileManager.update(profileId, updates)
    void syncWslKeepAlive('profile:update')
    // T0442: a pin change fails closed — the profile's client was verified against the
    // old pin. dropProfile queues on that profile's mutex, so a connect still in flight
    // with the old pin settles first and is dropped here (its entry already exists);
    // the window reconnects with the new pin. T0463: only this profile's connection.
    if (shouldDropProfileConnectionOnUpdate({
      applied: updated,
      previousFingerprint,
      nextFingerprint: updates.remoteFingerprint,
      hasConnection: remoteConnections.has(profileId),
    })) {
      logger.warn(`[profile:update] remoteFingerprint changed for profile ${profileId}; disconnecting its remote client`)
      await remoteConnections.dropProfile(profileId)
      pushRemoteClientStatus(profileId)
    }
    return updated
  })
  ipcMain.handle('profile:get', async (_event, profileId: string) => profileManager.getProfile(profileId))
  ipcMain.handle('docker:status', () => dockerDetect.dockerStatus())
  ipcMain.handle('docker:list-containers', () => dockerDetect.listContainers())
  ipcMain.handle('docker:inspect-container', (_event, name: string) => dockerDetect.inspectContainer(name))
  ipcMain.handle('docker:validate-mounts', (_event, mounts: Array<{ host: string; container: string }>) => dockerValidate.validateMountTable(mounts))
  // T0849 (D283): no `token` option — a new container's server makes its own; read it with docker:read-server-token.
  ipcMain.handle('docker:start-container', (_event, name: string, options?: { createIfMissing?: boolean; image?: string; mounts?: Array<{ host: string; container: string }>; port?: number; restartPolicy?: string; dataVolume?: string }) =>
    dockerLifecycle.startContainer(name, options))
  // T0849: the container's bat-server token, read once it is healthy (file → legacy `--token` → error).
  // Only the token goes back to the renderer; the log never carries it.
  ipcMain.handle('docker:read-server-token', async (_event, name: string): Promise<
    { ok: true; token: string } | { ok: false; errorCode: dockerLifecycle.DockerReadServerTokenErrorCode; error: string }
  > => {
    const result = await dockerLifecycle.readServerToken(name)
    if (!result.ok) {
      logger.warn(`[wizard] docker read-server-token ${result.errorCode}: ${result.error}`)
      return result
    }
    logger.log(`[wizard] docker read-server-token: from ${result.source === 'file' ? 'server-token.json' : 'container --token (legacy)'}`)
    return { ok: true, token: result.token }
  })
  // T0649 (BUG-156): the container's bat-server port is published on host
  // 127.0.0.1, where the host RemoteServer listens too, so the Docker wizard
  // gets a port picked like the WSL one (same excluded RemoteServer ports).
  ipcMain.handle('docker:pick-server-port', async (
    _event,
    options?: { preferredPort?: unknown; previousPort?: unknown; container?: unknown },
  ): Promise<dockerLifecycle.DockerPickServerPortResult> => {
    const excludePorts = [readRemotePortSync()]
    if (remoteServer.port) excludePorts.push(remoteServer.port)
    const container = typeof options?.container === 'string' ? options.container : undefined
    const result = await dockerLifecycle.pickDockerServerPort({
      excludePorts,
      activeServerPort: remoteServer.port,
      preferredPort: options?.preferredPort,
      previousPort: options?.previousPort,
      container,
    })
    if (result.ok) {
      logger.log(`[wizard] docker pick-server-port -> ${result.port}${result.reusedExistingPort ? ` (published by container ${container})` : ''} (excluded host ports: ${excludePorts.join(', ')})`)
    } else {
      logger.warn(`[wizard] docker pick-server-port ${result.errorCode}: ${result.error}`)
    }
    return result
  })
  ipcMain.handle('docker:stop-container', (_event, name: string, options?: { remove?: boolean }) => dockerLifecycle.stopContainer(name, options))
  ipcMain.handle('docker:remove-container', (_event, name: string) => dockerLifecycle.removeContainer(name))
  ipcMain.handle('docker:restart-container', (_event, name: string) => dockerLifecycle.restartContainer(name))
  ipcMain.handle('docker:get-container-logs', (_event, name: string, options?: { tail?: number; follow?: boolean }) => dockerLifecycle.getContainerLogs(name, options))
  ipcMain.handle('docker:get-container-health', (_event, name: string) => dockerLifecycle.getContainerHealth(name))
  // T0852 (PLAN-052 W4a, D283 (c′)): base image + server bundle volume primitives
  // (electron/docker-bundle-volume.ts). The wizard steps that call them are T0853.
  // Logs carry codes / counts only — never docker arguments, tokens or certificates.
  // `operationId` (T0830) makes pull / install abortable from the wizard.
  ipcMain.handle('docker:pull-image', async (evt, image: string, options?: { operationId?: string; timeoutMs?: number }): Promise<dockerBundleVolume.DockerPullResult> => {
    const operation = wizardOperations.begin(options?.operationId)
    try {
      const result = await dockerBundleVolume.pullImage(image, {
        signal: operation.signal,
        timeoutMs: options?.timeoutMs,
        onProgress: (progress) => {
          if (!evt.sender.isDestroyed()) evt.sender.send('docker:pull-progress', { operationId: options?.operationId, ...progress })
        },
      })
      if (result.ok) logger.log(`[wizard] docker pull-image: ${result.status}`)
      else logger.warn(`[wizard] docker pull-image ${result.errorCode}`)
      return result
    } finally {
      operation.end()
    }
  })
  ipcMain.handle('docker:server-arch', async (): Promise<dockerBundleVolume.DockerServerArchResult> => {
    const result = await dockerBundleVolume.dockerServerArch()
    if (result.ok) logger.log(`[wizard] docker server-arch -> ${result.arch} (${result.rawArch})`)
    else logger.warn(`[wizard] docker server-arch ${result.errorCode}`)
    return result
  })
  ipcMain.handle('docker:bat-volume-names', (_event, containerName: string): { ok: true; bundle: string; data: string } | { ok: false; error: string } => {
    try {
      return { ok: true, ...dockerBundleVolume.batVolumeNames(containerName) }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) }
    }
  })
  ipcMain.handle('docker:create-volume', async (_event, name: string, role: dockerBundleVolume.BatVolumeRole) => {
    const result = await dockerBundleVolume.createBatVolume(name, role)
    if (result.ok) logger.log(`[wizard] docker create-volume (${role}): ${result.created ? 'created' : 'exists'}${result.batLabelled ? '' : ' (no BAT label)'}`)
    else logger.warn(`[wizard] docker create-volume (${role}) ${result.errorCode}`)
    return result
  })
  ipcMain.handle('docker:remove-volume', async (_event, name: string) => {
    const result = await dockerBundleVolume.removeBatVolume(name)
    if (result.ok) logger.log(`[wizard] docker remove-volume: ${result.removed ? 'removed' : 'not found'}`)
    else logger.warn(`[wizard] docker remove-volume ${result.errorCode}`)
    return result
  })
  ipcMain.handle('docker:install-bundle-into-volume', async (_event, options: { image: string; bundleVolume: string; dataVolume?: string; tarballPath: string; keepPrevious?: boolean; operationId?: string }): Promise<dockerBundleVolume.DockerInstallBundleResult> => {
    const operation = wizardOperations.begin(options?.operationId)
    try {
      const result = await dockerBundleVolume.installBundleIntoVolume({
        image: options?.image,
        bundleVolume: options?.bundleVolume,
        dataVolume: options?.dataVolume,
        tarballPath: options?.tarballPath,
        keepPrevious: options?.keepPrevious === true,
        signal: operation.signal,
      })
      if (result.ok) logger.log(`[wizard] docker install-bundle-into-volume: previous=${result.previous}`)
      else logger.warn(`[wizard] docker install-bundle-into-volume ${result.errorCode}${result.previous ? ` previous=${result.previous}` : ''}`)
      return result
    } finally {
      operation.end()
    }
  })
  ipcMain.handle('docker:restore-bundle-in-volume', async (_event, options: { image: string; bundleVolume: string }) => {
    const result = await dockerBundleVolume.restoreBundleInVolume({ image: options?.image, bundleVolume: options?.bundleVolume })
    logger.log(`[wizard] docker restore-bundle-in-volume: ${result.ok ? result.outcome : result.errorCode}`)
    return result
  })
  ipcMain.handle('docker:discard-previous-bundle-in-volume', async (_event, options: { image: string; bundleVolume: string }) => {
    const result = await dockerBundleVolume.discardPreviousBundleInVolume({ image: options?.image, bundleVolume: options?.bundleVolume })
    logger.log(`[wizard] docker discard-previous-bundle-in-volume: ${result.ok ? 'ok' : result.errorCode}`)
    return result
  })
  ipcMain.handle('docker:probe-bundle-compat', async (_event, options: { image: string; bundleVolume?: string }): Promise<dockerBundleVolume.DockerCompatResult> => {
    const result = await dockerBundleVolume.probeBundleCompat({ image: options?.image, bundleVolume: options?.bundleVolume })
    if (result.ok) logger.log(`[wizard] docker probe-bundle-compat: ok libc=${result.libc}${result.glibcVersion ? ` glibc=${result.glibcVersion}` : ''} node=${result.nodeChecked ? 'checked' : 'skipped'}`)
    else logger.warn(`[wizard] docker probe-bundle-compat ${result.errorCode}`)
    return result
  })
  ipcMain.handle('docker:create-bat-container', async (_event, name: string, options: { image: string; port: number; bundleVolume: string; dataVolume: string; mounts?: Array<{ host: string; container: string }>; restartPolicy?: 'unless-stopped' | 'always' | 'no' | 'on-failure' }) => {
    const result = await dockerBundleVolume.createBatContainer(name, options)
    if (result.ok) logger.log('[wizard] docker create-bat-container: created')
    else logger.warn('[wizard] docker create-bat-container failed')
    return result
  })
  // T0852: implements the T0289 `docker.execCommand` type; only the install-server-bundle
  // rollback's `rm -rf <bundle install root>` is allowed (see execContainerCommand).
  ipcMain.handle('docker:exec-command', (_event, name: string, command: string[]) => dockerBundleVolume.execContainerCommand(name, command))
  ipcMain.handle('docker:read-server-cert-fingerprint', async (_event, name: string): Promise<dockerBundleVolume.DockerCertFingerprintResult> => {
    const result = await dockerBundleVolume.readServerCertFingerprint(name)
    if (!result.ok) logger.warn(`[wizard] docker read-server-cert-fingerprint ${result.errorCode}`)
    return result
  })
  // T0853 (Q-2): does the (pulled) image start its own baked-in server? Boolean + reason code only.
  ipcMain.handle('docker:image-baked-bundle', async (_event, image: string): Promise<dockerBundleVolume.DockerImageBakedBundleResult> => {
    const result = await dockerBundleVolume.inspectImageBakedBundle(image)
    if (result.ok) logger.log(`[wizard] docker image-baked-bundle: ${result.baked ? 'baked' : 'not-baked'} reason=${result.reason}`)
    else logger.warn(`[wizard] docker image-baked-bundle ${result.errorCode}`)
    return result
  })
  // T0853 (Q-3): the server bundle version in a bundle volume (upgrade check).
  ipcMain.handle('docker:read-bundle-version-in-volume', async (_event, options: { image: string; bundleVolume: string }): Promise<dockerBundleVolume.DockerBundleVersionResult> => {
    const result = await dockerBundleVolume.readBundleVersionInVolume({ image: options?.image, bundleVolume: options?.bundleVolume })
    logger.log(`[wizard] docker read-bundle-version-in-volume: ${result.ok ? (result.version ?? 'unknown') : result.errorCode}`)
    return result
  })
  ipcMain.handle('wsl:list', () => wslDetect.list())
  ipcMain.handle('wsl:systemd-enabled', (_event, distro: string) => wslDetect.systemdEnabled(distro))
  ipcMain.handle('wsl:detect-network-mode', (_event, distro: string) => wslDetect.detectNetworkMode(distro))
  // T0839 (PLAN-043 W2): read-only environment facts for the WSL fix plan (local only; W3 wires it into the wizard).
  // T0840 (PLAN-043 W3): the wizard's plan-wsl-environment step calls it with an
  // `operationId` (abortable: the in-distro probe can cold-start a Stopped distro).
  ipcMain.handle('wsl:detect-facts', async (_event, distro?: string, options?: { operationId?: string }) => {
    const operation = wizardOperations.begin(options?.operationId)
    try {
      const facts = await detectWslFacts({
        ...(typeof distro === 'string' ? { distro } : {}),
        ...(operation.signal ? { signal: operation.signal } : {}),
      })
      logger.log(`[wizard] wsl detect-facts ${summarizeWslFacts(facts)}${operation.signal?.aborted ? ' (aborted)' : ''}`)
      return facts
    } finally {
      operation.end()
    }
  })
  // T0840 (PLAN-043 W3): apply one fix the user consented to (wsl-env-apply.ts:
  // re-detect, back up, write over stdin, terminate, verify). Logs item / outcome only.
  ipcMain.handle('wsl:apply-env-item', async (_event, distro: string, item: unknown, options?: { operationId?: string }) => {
    const operation = wizardOperations.begin(options?.operationId)
    try {
      return await wslEnvApplier.apply(distro, item, operation.signal ? { signal: operation.signal } : {})
    } finally {
      operation.end()
    }
  })
  // T0841 (PLAN-043 W4, P-5): the user consented to "Switch to Mirrored and retry"
  // after connect-test failed under NAT. Pin the keep-alive first so the holder
  // brings the distro back after `wsl --shutdown` (wsl-env-apply.ts waits for it).
  ipcMain.handle('wsl:apply-network-mirrored', async (_event, distro: string, options?: { operationId?: string }) => {
    try {
      wslKeepAlive.pin(distro)
    } catch (err) {
      logger.error(`[wizard] apply-network-mirrored keep-alive pin failed: ${err instanceof Error ? err.message : String(err)}`)
    }
    const operation = wizardOperations.begin(options?.operationId)
    try {
      return await wslEnvApplier.applyNetworkingMirrored(distro, operation.signal ? { signal: operation.signal } : {})
    } finally {
      operation.end()
    }
  })
  // T0840: wsl-systemd-check verifies systemd is PID 1 (same signal as the plan).
  ipcMain.handle('wsl:systemd-running', (_event, distro: string) => wslDetect.systemdRunning(distro))
  // T0378 (BUG-087 B): absolute $HOME so the systemd unit never contains `~`.
  ipcMain.handle('wsl:resolve-home', (_event, distro: string) => wslDetect.resolveHome(distro))
  // T0554 (BUG-141): `keepPrevious` keeps the replaced install at `<root>.bat-old`
  // until the wizard restores it (cancel) or discards it (finished).
  // T0830 (PLAN-043): `operationId` makes the install abortable (the wizard's step abort
  // stops the Linux-side tar; see wslDetect.installBundle). Without it: unchanged.
  ipcMain.handle('wsl:install-bundle', async (_event, distro: string, tarballPath: string, installPath: string, options?: { keepPrevious?: boolean; operationId?: string }) => {
    const operation = wizardOperations.begin(options?.operationId)
    if (!operation.signal) return wslDetect.installBundle(distro, tarballPath, installPath, { keepPrevious: options?.keepPrevious === true })
    try {
      return await wslDetect.installBundle(distro, tarballPath, installPath, {
        keepPrevious: options?.keepPrevious === true,
        signal: operation.signal,
        onStop: (outcome) => logger.log(`[wizard] install-bundle abort: stop=${outcome}`),
      })
    } finally {
      operation.end()
    }
  })
  ipcMain.handle('wsl:restore-bundle', (_event, distro: string, installPath: string) =>
    wslDetect.restoreBundle(distro, installPath))
  ipcMain.handle('wsl:discard-previous-bundle', (_event, distro: string, installPath: string) =>
    wslDetect.discardPreviousBundle(distro, installPath))
  ipcMain.handle('wsl:uninstall-bundle', async (_event, distro: string, installPath: string) => {
    try {
      await wslDetect.uninstallBundle(distro, installPath)
      return { ok: true as const }
    } catch (error) {
      return {
        ok: false as const,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  })
  // T0304 / BUG-069: runs in main so the renderer bundle never imports Node
  // builtins (D090). T0381 / BUG-090 (D128): the fingerprint is read from the
  // TLS handshake itself (the server has no HTTP handler), bounded by a 5s
  // timeout; failures come back as structured error codes for ErrorMapper.
  // T0387 / BUG-093: optional host — the SSH wizard targets its tunnel's local
  // end (127.0.0.1) or, in direct mode, the remote host. WSL / Docker omit it
  // and keep the 127.0.0.1 default. fetchTlsFingerprint validates the host.
  ipcMain.handle('wsl:fetch-fingerprint', async (_event, port: number, host?: string): Promise<FetchFingerprintResult> => {
    const result = await fetchTlsFingerprint(port, host === undefined ? {} : { host })
    if (!result.ok) {
      logger.warn(`[wizard] fetch-fingerprint ${result.errorCode}: ${result.error}`)
    }
    return result
  })
  // T0382 / BUG-091 (D128): pick the WSL bat-server port on the Windows side.
  // Mirrored mode shares localhost, so the host RemoteServer's port — both the
  // resolved startup port (env > settings > default) and the one actually
  // running — must never be handed to the WSL server.
  // T0552 / BUG-138: with `existing` (the distro + the unit the wizard is about
  // to rewrite) an upgrade keeps the old unit's port, stopping the old server
  // when it is what holds the port (wslSystemd.pickServerPortForUnit).
  ipcMain.handle('wsl:pick-server-port', async (
    _event,
    preferredPort?: number,
    existing?: { distro?: unknown; unitPath?: unknown; serviceName?: unknown },
  ): Promise<wslSystemd.PickServerPortResult> => {
    const excludePorts = [readRemotePortSync()]
    if (remoteServer.port) excludePorts.push(remoteServer.port)
    const result = await wslSystemd.pickServerPortForUnit({
      excludePorts,
      preferredPort,
      existing,
      log: (message) => logger.log(`[wizard] pick-server-port: ${message}`),
    })
    if (result.ok) {
      logger.log(`[wizard] pick-server-port -> ${result.port}${result.reusedExistingPort ? ' (reused the existing unit port)' : ''} (excluded host ports: ${excludePorts.join(', ')})`)
    } else {
      logger.warn(`[wizard] pick-server-port ${result.errorCode}: ${result.error}`)
    }
    return result
  })
  // T0387: the SSH wizard tunnel's local end must avoid the host RemoteServer
  // ports (same pair the WSL port picker excludes).
  registerSshSetupHandlers(ipcMain, {
    reservedPorts: () => {
      const ports = [readRemotePortSync()]
      if (remoteServer.port) ports.push(remoteServer.port)
      return ports
    },
  })

  // T0348 / BUG-078 — Control Tower drift telemetry IPC.
  // Renderer parses workorder frontmatter and produces ParseWarning[]; main
  // process owns the log file (D090: no node:fs in renderer bundle).
  ipcMain.handle('ctDrift:log', (_event, file: string, warnings: CtParseWarning[] | undefined): number => {
    return ctDriftLog(file, warnings, { userDataDir: app.getPath('userData') })
  })
  ipcMain.handle('ctDrift:readRecent', (_event, options?: { days?: number }): CtDriftEntry[] => {
    return ctDriftReadRecent({
      userDataDir: app.getPath('userData'),
      days: options?.days,
    })
  })

  ipcMain.handle('wsl-systemd:write-unit', (_event, distro: string, unit: { path?: string; content?: string; execStart?: string; description?: string; environment?: Record<string, string> }) =>
    wslSystemd.writeUnit(distro, unit))
  ipcMain.handle('wsl-systemd:enable-linger', (_event, distro: string) => wslSystemd.enableLinger(distro))
  // T0382 (BUG-091): only dataDir / timeoutMs cross IPC; the stability window
  // (stableMs / pollMs) stays at its main-side defaults.
  // T0830: `operationId` makes the start check abortable (wizard step abort).
  ipcMain.handle('wsl-systemd:start-service', async (_event, distro: string, serviceName: string, options?: { dataDir?: string; timeoutMs?: number; operationId?: string }) => {
    const operation = wizardOperations.begin(options?.operationId)
    if (!operation.signal) return wslSystemd.startService(distro, serviceName, { dataDir: options?.dataDir, timeoutMs: options?.timeoutMs })
    try {
      return await wslSystemd.startService(distro, serviceName, { dataDir: options?.dataDir, timeoutMs: options?.timeoutMs, signal: operation.signal })
    } finally {
      operation.end()
    }
  })
  // T0830 (PLAN-043): the setup wizard aborts the IPC call it started with this id.
  ipcMain.handle('wizard:abort-operation', (_event, operationId: unknown) => {
    const found = wizardOperations.abort(operationId)
    logger.log(`[wizard] abort-operation: ${found ? 'aborted' : 'not running (remembered)'}`)
    return { ok: true as const, found }
  })
  // T0384 (BUG-092): the wizard pins a holder right after writing the unit so
  // the distro survives the fingerprint / connect-test steps; rollback unpins.
  ipcMain.handle('wsl:keep-alive', (_event, distro: string) => {
    try {
      wslKeepAlive.pin(distro)
      return { ok: true as const }
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : String(err) }
    }
  })
  ipcMain.handle('wsl:release-keep-alive', (_event, distro: string) => {
    wslKeepAlive.unpin(distro)
    return { ok: true as const }
  })
  ipcMain.handle('wsl-systemd:remove-unit', (_event, distro: string, serviceName: string, options?: { path?: string }) =>
    wslSystemd.removeUnit(distro, serviceName, options))
  // T0554 (BUG-141): an upgrade cancelled after write-systemd-unit restores the
  // previous unit and service state (snapshot taken before the step changed anything).
  ipcMain.handle('wsl-systemd:snapshot-unit', (_event, distro: string, serviceName: string, options: { path: string }) =>
    wslSystemd.snapshotServiceUnit(distro, serviceName, { path: options?.path }))
  ipcMain.handle('wsl-systemd:restore-unit', (_event, distro: string, serviceName: string, options: { path: string; content: string; enabled: boolean; start: boolean }) =>
    wslSystemd.restoreServiceUnit(distro, serviceName, {
      path: options?.path,
      content: options?.content,
      enabled: options?.enabled,
      start: options?.start,
    }))
  ipcMain.handle('wsl-systemd:restart-service', (_event, distro: string, serviceName: string) =>
    wslSystemd.restartService(distro, serviceName))

  // Get the profile ID this instance was launched with (--profile= argument)
  ipcMain.handle('app:get-launch-profile', () => launchProfileId)
  ipcMain.handle('app:get-window-id', (event) => getWindowIdByWebContents(event.sender))
  // Get the profile ID bound to this window's registry entry
  // (T0446: a detached workspace window reports its parent window's binding.)
  ipcMain.handle('app:get-window-profile', async (event) =>
    senderBindingProfileId(await getSenderProfileBinding(event.sender)))
  ipcMain.handle('app:get-user-data-path', () => app.getPath('userData'))
  // Get this window's index within its profile (1-based)
  ipcMain.handle('app:get-window-index', async (event) => {
    const windowId = getWindowIdByWebContents(event.sender)
    if (!windowId) return 1
    const entries = await windowRegistry.readAll()
    const entry = entries.find(e => e.id === windowId)
    if (!entry?.profileId) return 1
    const sameProfile = entries.filter(e => e.profileId === entry.profileId)
    return sameProfile.findIndex(e => e.id === windowId) + 1
  })

  // Dock badge count (macOS). T0784: Electron 44 removed Unity support, so app.setBadgeCount
  // only works on macOS; the Linux branch (a no-op since then) was removed.
  ipcMain.handle('app:set-dock-badge', (_event, count: number) => {
    if (process.platform === 'darwin') {
      app.dock?.setBadge(count > 0 ? String(count) : '')
    }
  })

  // Open new empty window (Cmd+N) — inherits profileId from source window
  ipcMain.handle('app:new-window', async (event) => {
    // T0446 (BUG-112): from a detached workspace window, inherit its parent's profile;
    // an unresolved binding must not open an unbound (local) window.
    const sourceBinding = await getSenderProfileBinding(event.sender)
    if (sourceBinding.kind === 'unresolved') {
      logger.warn('[app:new-window] refused: detached source window has an unresolved profile binding')
      return null
    }
    const profileId = sourceBinding.profileId ?? undefined
    const entry = await windowRegistry.createEntry({ profileId })
    createWindow(entry.id)
    return entry.id
  })

  ipcMain.handle('app:restart', () => {
    app.relaunch()
    app.quit()
    return true
  })

  // Open profile windows (focus existing if already open, otherwise restore all from snapshot)
  const openProfileWindows = async (profileId: string) => {
    const entries = await windowRegistry.readAll()
    const existingForProfile = entries.filter(e => e.profileId === profileId)

    // If any windows already open for this profile, focus the most recent one
    const openWindows = existingForProfile.filter(e => {
      const win = windowMap.get(e.id)
      return win && !win.isDestroyed()
    })
    if (openWindows.length > 0) {
      const mostRecent = openWindows.sort((a, b) => b.lastActiveAt - a.lastActiveAt)[0]
      // T0750 (BUG-183): a window hidden by minimize-to-tray needs show(), not only focus();
      // the renderer shows no notice once a hidden / minimized window came back (profileOpenNotice).
      const broughtToFront = bringWindowToFront(windowMap.get(mostRecent.id)!)
      logger.log(`[profile-window] open ${profileId}: existing window ${mostRecent.id} ${broughtToFront}`)
      return { alreadyOpen: true, windowId: mostRecent.id, broughtToFront }
    }

    // Mark profile as active
    await profileManager.activateProfile(profileId)

    // Load profile snapshot (handles both local and remote profiles)
    const result = await loadProfileSnapshotDetailed(profileId)
    if (result.kind === 'remote-unreachable') {
      showRemoteProfileFailureDialog(result)
      await profileManager.deactivateProfile(profileId).catch(() => { /* ignore */ })
      // T0464: the cap refusal has its own code (the dialog above already explained it).
      return { alreadyOpen: false, windowIds: [], error: result.reason === 'limit' ? 'remote-limit' : 'remote-unreachable' }
    }
    const snapshot = result.snapshot
    if (snapshot && snapshot.windows.length > 0) {
      const windowIds: string[] = []
      for (const winSnap of snapshot.windows) {
        const entry = await windowRegistry.createEntry({ profileId })
        entry.workspaces = winSnap.workspaces
        entry.activeWorkspaceId = winSnap.activeWorkspaceId
        entry.activeGroup = winSnap.activeGroup
        entry.terminals = winSnap.terminals
        entry.activeTerminalId = winSnap.activeTerminalId
        entry.bounds = winSnap.bounds
        await windowRegistry.saveEntry(entry)
        createWindow(entry.id, winSnap.bounds)
        windowIds.push(entry.id)
      }
      return { alreadyOpen: false, windowIds }
    }

    // Fallback: no snapshot data, open empty window
    const entry = await windowRegistry.createEntry({ profileId })
    createWindow(entry.id)
    return { alreadyOpen: false, windowIds: [entry.id] }
  }
  ipcMain.handle('app:open-new-instance', async (_event, profileId: string) => openProfileWindows(profileId))

  // T0750 (BUG-184): deleting a profile closes the windows bound to it — before, they stayed open
  // (in the tray menu too) bound to a profile that no longer exists. Closing them would leave no
  // window at all → the Default profile opens first (otherwise the app would quit).
  const closeWindowsOfDeletedProfile = async (profileId: string) => {
    try {
      const liveWindowIds = [...windowMap].filter(([, w]) => !w.isDestroyed()).map(([id]) => id)
      const plan = planDeletedProfileWindows(await windowRegistry.readAll(), liveWindowIds, profileId)
      if (plan.closeIds.length === 0 && plan.staleEntryIds.length === 0) return
      logger.log(`[profile-window] profile ${profileId} deleted: closing ${plan.closeIds.length} window(s), dropping ${plan.staleEntryIds.length} stale entr(ies), fallback=${plan.openFallback}`)
      if (plan.openFallback) await openProfileWindows('default')
      for (const id of [...plan.closeIds, ...plan.staleEntryIds]) await windowRegistry.removeEntry(id)
      for (const id of plan.closeIds) {
        const w = windowMap.get(id)
        if (w && !w.isDestroyed()) w.destroy()
      }
      rebuildTrayMenu()
    } catch (err) {
      logger.error(`[profile-window] closing windows of deleted profile ${profileId} failed: ${err}`)
    }
  }

  // PLAN-037 T0412 — cross-window remote-tool install (both local-only). A local window
  // (wizard / ProfileCard) parks { profileId, toolId, kind } and the profile's window is
  // opened or focused; only a connected window bound to that profile can take it (taking
  // deletes it), then rebuilds the command from its own detection and runs it in a tab.
  const pendingRemoteToolInstalls = new PendingRemoteToolInstalls()
  const remoteToolInstallIpc = createRemoteToolInstallIpc(pendingRemoteToolInstalls, {
    getProfile: id => profileManager.getProfile(id),
    openProfileWindow: openProfileWindows,
    notifyProfileWindows: (profileId) => {
      for (const win of getWindowsForProfile(profileId)) win.webContents.send('remote-tools:install-pending')
    },
  })
  ipcMain.handle('remote-tools:request-install', async (_event, request: unknown) =>
    remoteToolInstallIpc.requestInstall(request))
  ipcMain.handle('remote-tools:take-pending-install', async (event) => {
    // T0446: registry windows only — a detached workspace window (no entry) takes
    // nothing; its parent window takes the request.
    const senderWindowId = getWindowIdByWebContents(event.sender)
    const senderEntry = senderWindowId ? await windowRegistry.getEntry(senderWindowId) : null
    const profileId = senderEntry?.profileId ?? null
    // Same "is this window's remote connection live" rule as remote:client-status.
    const connected = !!liveRemoteClient(profileId)
    return remoteToolInstallIpc.takePendingInstall({ profileId, connected })
  })

  // Cross-window workspace move (re-index only, no session rebuild)
  ipcMain.handle('workspace:move-to-window', async (_event, sourceWindowId: string, targetWindowId: string, workspaceId: string, insertIndex: number) => {
    const sourceEntry = await windowRegistry.getEntry(sourceWindowId)
    const targetEntry = await windowRegistry.getEntry(targetWindowId)
    if (!sourceEntry || !targetEntry) return false

    // Find workspace in source
    const srcWorkspaces = sourceEntry.workspaces as any[]
    const wsIndex = srcWorkspaces.findIndex((w: any) => w.id === workspaceId)
    if (wsIndex === -1) return false
    const [workspace] = srcWorkspaces.splice(wsIndex, 1)

    // Move associated terminals (single pass)
    const movedTerminals: any[] = []
    const remainingTerminals: any[] = []
    for (const t of sourceEntry.terminals as any[]) {
      if (t.workspaceId === workspaceId) movedTerminals.push(t)
      else remainingTerminals.push(t)
    }
    sourceEntry.terminals = remainingTerminals

    // Insert workspace at target position
    const tgtWorkspaces = targetEntry.workspaces as any[]
    const clampedIndex = Math.min(insertIndex, tgtWorkspaces.length)
    tgtWorkspaces.splice(clampedIndex, 0, workspace)
    ;(targetEntry.terminals as any[]).push(...movedTerminals)

    // Fix activeWorkspaceId if the moved workspace was active in source
    if (sourceEntry.activeWorkspaceId === workspaceId) {
      sourceEntry.activeWorkspaceId = srcWorkspaces[0]?.id || null
    }
    // Set moved workspace as active in target
    targetEntry.activeWorkspaceId = workspaceId

    // Fix activeTerminalId in source if it belonged to the moved workspace
    const movedTerminalIds = new Set(movedTerminals.map((t: any) => t.id))
    if (sourceEntry.activeTerminalId && movedTerminalIds.has(sourceEntry.activeTerminalId)) {
      sourceEntry.activeTerminalId = null
    }

    // Save both entries
    sourceEntry.lastActiveAt = Date.now()
    targetEntry.lastActiveAt = Date.now()
    await windowRegistry.saveEntry(sourceEntry)
    await windowRegistry.saveEntry(targetEntry)

    // Notify both renderers to reload
    const sourceWin = windowMap.get(sourceWindowId)
    const targetWin = windowMap.get(targetWindowId)
    if (sourceWin && !sourceWin.isDestroyed()) sourceWin.webContents.send('workspace:reload')
    if (targetWin && !targetWin.isDestroyed()) targetWin.webContents.send('workspace:reload')
    broadcastHub.broadcast('workspace:reload')

    logger.log(`[workspace] Moved workspace ${workspaceId} from ${sourceWindowId} to ${targetWindowId}`)
    return true
  })

  // Workspace detach/reattach (local window management)
  ipcMain.handle('workspace:detach', async (event, workspaceId: string) => {
    // T0508: a window still closing is not focused; it is waited for below.
    if (detachedWindows.has(workspaceId) && !detachedTeardownPending(workspaceId)) {
      const existing = detachedWindows.get(workspaceId)!
      if (!existing.isDestroyed()) existing.focus()
      return true
    }
    // T0446 (BUG-112): the detached window acts for the parent's profile; record the
    // parent and its binding now so routing still knows it once the parent is gone.
    const parentRecord = event.sender.isDestroyed() ? null : getDetachedWorkspaceIdByWebContents(event.sender)
    const record: DetachedWindowRecord = {
      parentWindowId: parentRecord !== null
        ? detachedWindowRecords.get(parentRecord)?.parentWindowId ?? null
        : getWindowIdByWebContents(event.sender),
      profileId: null,
      resolved: false,
    }
    try {
      const binding = await getSenderProfileBinding(event.sender)
      if (binding.kind === 'bound') Object.assign(record, { profileId: binding.profileId, resolved: true })
    } catch (err) {
      logger.warn(`[detached] profile binding unreadable when detaching ${workspaceId}:`, err)
    }
    // T0508: the workspace's previous window may still be going away — flushing before its close
    // (≤ DETACHED_CLOSE_FLUSH_TIMEOUT_MS), then 'closed' → whenIdle → 'workspace:reattached'. Wait
    // for that: neither focus a closing window nor open a new one before the parent took the
    // workspace back. No await between the last check and detachedWindows.set() below.
    for (let pending = detachedTeardownPending(workspaceId); pending; pending = detachedTeardownPending(workspaceId)) {
      logger.log(`[detached] ${workspaceId}: previous window still closing, detach waits for it`)
      await pending
    }
    if (detachedWindows.has(workspaceId)) {
      const existing = detachedWindows.get(workspaceId)!
      if (!existing.isDestroyed()) existing.focus()
      return true
    }
    const parentWin = BrowserWindow.fromWebContents(event.sender)
    const detachedWin = new BrowserWindow({
      width: 900, height: 700, minWidth: 600, minHeight: 400,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), nodeIntegration: false, contextIsolation: true },
      frame: true, titleBarStyle: 'default', icon: nativeImage.createFromPath(path.join(__dirname, process.platform === 'win32' ? '../assets/icon.ico' : '../assets/icon.png'))
    })
    guardWindowNavigation(detachedWin)
    setupResizeThrottle(detachedWin, 'detached')
    // T0504: save once more before the window goes (a rename / sdkSessionId otherwise waits for
    // the 30 s autosave); 'closed' — and with it 'workspace:reattached' — only follows the flush.
    // Quitting skips it once the quit flush started (it flushed every window already); while the
    // quit dialog is open it still flushes, so a cancelled quit loses nothing (T0508).
    const closeGuard = flushBeforeClose(detachedWin, {
      skip: () => quitFlushStarted,
      flush: () => flushRenderer(detachedWin.webContents, DETACHED_CLOSE_FLUSH_TIMEOUT_MS),
      onResult: (result, ms) => {
        if (result === 'done') logger.log(`[detached] ${workspaceId}: flush-save before close done in ${ms}ms`)
        else logger.warn(`[detached] ${workspaceId}: flush-save before close ${result} after ${ms}ms, closing anyway`)
      },
    })
    detachedCloseGuards.set(detachedWin, closeGuard)
    detachedWindows.set(workspaceId, detachedWin)
    detachedWindowRecords.set(workspaceId, record)
    // T0491: from now on the detached window owns this workspace's terminal list in the parent's entry.
    if (record.parentWindowId) detachedTerminalOwners.claim(record.parentWindowId, workspaceId)
    logger.log(`[detached] ${workspaceId} detached from window ${record.parentWindowId ?? '(none)'} profile=${record.resolved ? record.profileId ?? '(none)' : '(unresolved)'}`)
    const urlParam = `?detached=${encodeURIComponent(workspaceId)}`
    if (VITE_DEV_SERVER_URL) { detachedWin.loadURL(VITE_DEV_SERVER_URL + urlParam) }
    else { detachedWin.loadFile(path.join(__dirname, '../dist/index.html'), { search: urlParam }) }
    detachedWin.on('closed', () => {
      if (detachedWindows.get(workspaceId) === detachedWin) {
        detachedWindows.delete(workspaceId)
        detachedWindowRecords.delete(workspaceId)
      }
      noteRemoteWindowClosed()
      // T0491: the detached window's last save is already queued; let it land before the
      // parent adopts the workspace's terminals (workspace:adopt-detached).
      // T0508: a detach of the same workspace waits until the parent was told.
      detachedTeardowns.reattachPending(workspaceId, windowRegistry.whenIdle().then(() => {
        if (parentWin && !parentWin.isDestroyed()) parentWin.webContents.send('workspace:reattached', workspaceId)
      }))
    })
    if (parentWin && !parentWin.isDestroyed()) parentWin.webContents.send('workspace:detached', workspaceId)
    return true
  })

  // T0491: after 'workspace:reattached' the parent takes back the workspace's terminal list
  // as persisted (what its detached window saved last) and gives up the detached ownership
  // in the same registry step, so no parent save can slip in between with its stale copy.
  ipcMain.handle('workspace:adopt-detached', async (event, workspaceId: string) => {
    const windowId = getWindowIdByWebContents(event.sender)
    if (!windowId || typeof workspaceId !== 'string' || isWorkspaceDetached(workspaceId)) return null
    return windowRegistry.withEntry(windowId, (entry) => {
      if (!entry) return null
      detachedTerminalOwners.release(windowId, workspaceId)
      return { terminals: workspaceTerminals(entry.terminals || [], workspaceId) }
    })
  })

  ipcMain.handle('workspace:reattach', async (_event, workspaceId: string) => {
    const win = detachedWindows.get(workspaceId)
    // T0504: a live window stays registered until 'closed' (its flush-save must still be
    // recognised as the detached window's); 'closed' removes it.
    if (win && !win.isDestroyed()) {
      win.close()
      return true
    }
    detachedWindows.delete(workspaceId)
    detachedWindowRecords.delete(workspaceId)
    return true
  })

  // T0761 (D200 ⑥ / D212): a detached window's waiting summary of its workspace → its parent main
  // window (the list there shows a row for it while something waits). The workspace is the
  // sender's own (never taken from the payload); main forwards only the sanitized fields.
  ipcMain.on('workspace:detached-waiting', (event, report: unknown) => {
    const workspaceId = event.sender.isDestroyed() ? null : getDetachedWorkspaceIdByWebContents(event.sender)
    if (workspaceId === null) return
    const clean = sanitizeDetachedWaitingReport(report)
    if (!clean) return
    const parentWindowId = detachedWindowRecords.get(workspaceId)?.parentWindowId ?? null
    const parentWin = parentWindowId ? windowMap.get(parentWindowId) : undefined
    const sent = !!parentWin && !parentWin.isDestroyed()
    if (sent) parentWin.webContents.send('workspace:detached-waiting-changed', workspaceId, clean)
    logger.log(`[detached-waiting] workspace=${workspaceId} waiting=${clean.tabs.length} missed=${clean.missed.length}${clean.awaiting ? ` awaiting=${clean.awaiting}` : ''} → ${sent ? `parent ${parentWindowId}` : 'no parent window'}`)
  })

  // T0761: a click on that row — the detached window comes to the front (hidden / minimized too,
  // `bringWindowToFront`) and selects the tab (the detached renderer checks it is one of its own).
  ipcMain.handle('workspace:focus-detached-terminal', async (_event, workspaceId: unknown, terminalId: unknown) => {
    if (typeof workspaceId !== 'string' || !workspaceId || typeof terminalId !== 'string' || !terminalId || terminalId.length > DETACHED_WAITING_MAX_ID) return 'invalid'
    const win = detachedWindows.get(workspaceId)
    if (!win || win.isDestroyed() || detachedTeardownPending(workspaceId)) {
      logger.log(`[detached-waiting] focus workspace=${workspaceId} terminal=${terminalId} → not detached`)
      return 'not-detached'
    }
    const front = bringWindowToFront(win)
    if (!win.isDestroyed()) win.webContents.send('workspace:focus-terminal', terminalId)
    logger.log(`[detached-waiting] focus workspace=${workspaceId} terminal=${terminalId} → ${front}`)
    return front
  })

  // T0530 (BUG-133): a detached window has no SettingsPanel; its parent (or another main window
  // of the same profile) opens Settings instead, so settings.json gets no extra writer.
  ipcMain.handle('workspace:open-settings-in-parent', async (event): Promise<OpenSettingsInParentResult> => {
    const workspaceId = event.sender.isDestroyed() ? null : getDetachedWorkspaceIdByWebContents(event.sender)
    if (workspaceId === null) return { ok: false, reason: 'not-detached' }
    const parentWindowId = detachedWindowRecords.get(workspaceId)?.parentWindowId ?? null
    const binding = await resolveDetachedBinding(workspaceId)
    const target = pickSettingsWindow({
      parentWindowId,
      profileId: binding.kind === 'bound' ? binding.profileId : undefined,
      windows: windowMap,
      registryEntries: windowRegistry.getCachedEntries(),
    })
    if (!target) {
      logger.warn(`[detached] ${workspaceId}: open settings — no live main window (parent ${parentWindowId ?? '(none)'})`)
      return { ok: false, reason: 'no-main-window' }
    }
    openSettingsInWindow(target.win)
    const viaParent = target.windowId === parentWindowId
    logger.log(`[detached] ${workspaceId}: open settings in window ${target.windowId}${viaParent ? ' (parent)' : ` (parent ${parentWindowId ?? '(none)'} gone)`}`)
    return { ok: true, windowId: target.windowId, viaParent }
  })

  // ── Agent Runtime IPC ──

  ipcMain.handle('agent:list-definitions', () => {
    return agentRegistry.listAll()
  })

  ipcMain.handle('agent:get-definition', (_event, id: string) => {
    return agentRegistry.get(id) ?? null
  })

  ipcMain.handle('agent:build-launch-command', async (_event, definitionId: string, options?: Record<string, string | boolean>, rendererExtraArgs?: unknown) => {
    await ensureElevationApplied()
    // Renderer appends agentCustomArgs itself; the args are passed only so the registry can
    // skip flags the user already set (T0377 daemon opt-out dedup). T0529: the renderer sends
    // the effective (workspace or Settings) args; older callers fall back to the persisted copy.
    const extraArgs = typeof rendererExtraArgs === 'string'
      ? rendererExtraArgs
      : readPersistedSettingsSync()?.agentCustomArgs?.[definitionId]
    return agentRegistry.buildLaunchCommand(definitionId, options, extraArgs)
  })

  ipcMain.handle('agent:register-custom-cli', (_event, def: CustomCliDefinition) => {
    return agentRegistry.registerCustomCli(def)
  })

  ipcMain.handle('agent:remove-custom-cli', (_event, id: string) => {
    return agentRegistry.removeCustomCli(id)
  })

  ipcMain.handle('agent:list-custom-clis', () => {
    return agentRegistry.listCustomClis()
  })

  ipcMain.handle('agent:save-custom-clis', async () => {
    try {
      const customClis = agentRegistry.listCustomClis()
      const dataPath = path.join(app.getPath('userData'), 'custom-clis.json')
      await fs.writeFile(dataPath, JSON.stringify(customClis, null, 2), 'utf-8')
      return true
    } catch (err) {
      console.error('[agent] Failed to save custom CLIs:', err)
      return false
    }
  })

  ipcMain.handle('agent:load-custom-clis', async () => {
    try {
      const dataPath = path.join(app.getPath('userData'), 'custom-clis.json')
      const data = await fs.readFile(dataPath, 'utf-8')
      const clis = JSON.parse(data) as CustomCliDefinition[]
      for (const cli of clis) {
        agentRegistry.registerCustomCli(cli)
      }
      return true
    } catch {
      return false
    }
  })

  // ── Supervisor / cross-terminal IPC ──
  ipcMain.handle('supervisor:list-workers', (_event, workspaceTerminalIds: string[]) => {
    if (!ptyManager) return []
    return workspaceTerminalIds.map(id => ({
      id,
      lastOutput: ptyManager!.getLastOutput(id, 10).join('\n'),
      alive: ptyManager!.isAlive(id)
    }))
  })

  ipcMain.handle('supervisor:send-to-worker', (_event, targetId: string, text: string) => {
    if (!ptyManager) return false
    return ptyManager.writeToTerminal(targetId, text)
  })

  ipcMain.handle('supervisor:get-worker-output', (_event, targetId: string, lines: number) => {
    if (!ptyManager) return []
    return ptyManager.getLastOutput(targetId, lines)
  })

  // T0788 / BUG-196: the notifications held for this BAT's tabs — pull / cancel /「立即送出」(T0904).
  // PLAN-068 W5 / T0908: registered with the shared handlers (`registerNotifyHoldHandlers`, below the
  // controller) and proxied, so a remote window reaches its bat-server's queue. 🔴 Never a helper channel.

  // PLAN-055 B1 / T0766: the interrupted agent tabs — pull (a window mounted after the event),
  // dismiss (略過), and resume a helper-dispatched claude Worker. 🔴 Renderer IPC only: never a
  // RemoteServer / helper channel (registerHandler), D211.
  ipcMain.handle('terminal-server:query-interrupted-agents', () => interruptedAgents.list())
  // PLAN-063 / T0821: the upgrade notice — the first window that asks gets it, then null (shown once)
  ipcMain.handle('terminal-server:query-upgrade-interruption', () => upgradeInterruptionCheck?.takeNotice() ?? null)
  ipcMain.handle('terminal:dismiss-interrupted-agent', (_event, terminalId: unknown) => {
    return typeof terminalId === 'string' ? interruptedAgents.remove(terminalId, 'dismissed') : false
  })
  ipcMain.handle('terminal:resume-interrupted-agent', (_event, terminalId: unknown) => resumeInterruptedDispatchAgent({
    store: interruptedAgents,
    isRunning: id => !!ptyManager?.getTerminalInfo(id),
    buildCommand: async (request) => {
      const built = await buildAgentPromptCommand({
        agent: request.agent,
        ...(request.workspaceId ? { workspaceId: request.workspaceId } : {}),
        ...(request.workorder ? { workorder: request.workorder } : {}),
        terminalId: request.terminalId,
        // the rebuilt shell is the one the tab was created with (T0598: quote for that shell)
        shellFamily: detectShellFamily(request.shell ?? ptyManager?.getDefaultShell() ?? ''),
        resume: request.resume,
      })
      return built ? { command: built.command, ...(built.resume ? { resume: built.resume } : {}) } : null
    },
    writeCommand: (id, command) => ptyManager?.writeDispatchCommand(id, command),
    logger,
  }, terminalId))

  // T0111: Pull-model query — renderer calls this after mounting to catch events sent before listener was ready
  ipcMain.handle('terminal-server:query-pending-recovery', () => {
    return pendingRecovery ? { ptyCount: pendingRecovery.ptyCount } : null
  })

  // T0110: Recovery prompt IPC handlers
  ipcMain.on('terminal-server:recover', async () => {
    if (!pendingRecovery) return
    const { port } = pendingRecovery
    pendingRecovery = null
    if (!ptyManager) return

    // T0111: If IPC is still connected (View→Reload case), skip TCP connect to avoid
    // dual-channel output duplication (broadcastToAll would send via IPC + TCP both).
    if (ptyManager.isIpcConnected()) {
      logger.log(`[terminal-server] user chose recovery — IPC already active, sending pty:list directly`)
      ptyManager.sendToServer({ type: 'pty:list' })
      ptyManager.releaseCreatesOnReplayList()
      return
    }

    const userDataPath = app.getPath('userData')
    // T0861: the same code as the automatic reattach to a kept PTY holder (reconnectKeptTerminalServer)
    if (await reconnectKeptTerminalServer(port, userDataPath, 'user chose recovery')) return
    // Not connected (died, or unusable and ended): the fresh-start path. The D5 notice is decided at startup
    // (finishUpgradeInterruptionCheck), so a server ended here after the prompt gets none — as before T0861.
    removePidFile(userDataPath)
    removePortFile(userDataPath)
    removeTokenFile(userDataPath)
    _terminalServerStarted = false
    try {
      await startTerminalServer()
    } finally {
      ptyManager?.releaseCreates('recovery failed: new Terminal Server')
    }
  })

  ipcMain.on('terminal-server:fresh-start', async () => {
    if (!pendingRecovery) return
    const { port, serverPid } = pendingRecovery
    pendingRecovery = null

    const userDataPath = app.getPath('userData')
    // BUG-244 / T1006: View→Reload kept PtyManager connected to this server — release it first, so its exit is
    // not taken for a crash (no recovery re-fork beside the server forked below). BAT reopened: not connected, no-op.
    const released = ptyManager?.releaseServerForFreshStart() ?? null
    // Shutdown old server gracefully (T0857: with its token)
    try { await sendShutdownToServer(port, readTokenFile(userDataPath)) } catch { /* server may already be dead */ }

    // T0578: the old server closes its sockets at once but removes the pid / port / registry files
    // only after its PTY trees ended (T0540) — wait for that, or it deletes the new server's files
    // BUG-244 / T1006: wait for that server's pid (the one connected, else the one of the prompt)
    if (!(await waitForServerPidExit(released?.pid ?? serverPid, userDataPath, FRESH_START_SERVER_EXIT_TIMEOUT_MS))) {
      logger.warn(`[terminal-server] fresh start: old server still running after ${FRESH_START_SERVER_EXIT_TIMEOUT_MS} ms — starting the new one anyway`)
    }
    removePidFile(userDataPath)
    removePortFile(userDataPath)
    removeTokenFile(userDataPath)

    _terminalServerStarted = false
    try {
      await startTerminalServer()
    } finally {
      // BUG-146: the held creates go to the new server (or direct, when it could not start)
      ptyManager?.releaseCreates('fresh start')
    }
  })

}

// ── Initialize all IPC ──
const _t0 = Date.now()
registerProxiedHandlers()
bindProxiedHandlersToIpc()
registerLocalHandlers()
console.log(`[startup] IPC registration: ${Date.now() - _t0}ms`)
