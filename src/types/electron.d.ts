import type { CreatePtyOptions, CtWorktreeInfo, PtyCreateResult, PtyReplayBuffer } from './index'
import type { WslEnvApplyItemId, WslEnvApplyResult, WslFacts } from '../components/setup-wizard/wsl-env-plan'
import type {
  WhisperModelSize,
  VoiceGpuStatus,
  VoiceModelInfo,
  VoicePreferences,
  VoiceTranscribeOptions,
  VoiceTranscribeResult,
  VoiceModelDownloadProgress,
} from './voice'
import type { RemoteToolInstallKind, RemoteToolInstallRequest, RemoteToolInstallRequestResult, RemoteToolId, RemoteToolsDetectResult } from './remote-tools'
import type { RemoteInvokeRefusedEvent, RemoteWindowStatusEvent } from '../lib/remote-not-connected'
import type { ClientPathPurpose, ResolvedClientPath } from '../lib/client-paths'
import type { DetachedWaitingReport } from '../lib/terminal-attention'
import type { InterruptedAgentInfo, InterruptedAgentsEvent, ResumeInterruptedAgentResult, UpgradeInterruptionNotice } from '../stores/interrupted-agents-store'
import type { RemoteProfileConnectionSnapshot } from '../components/profiles/remote-status'
import type { UpdateCheckOutcome, UpdateCheckResult } from '../components/UpdateNotification'

// Shared profile record shape (mirrors preload.ts + profile-manager.ts surface).
// PLAN-007 T0268: targetOS schema (kept in sync with electron/profile-manager.ts)
type ProfileTargetOS = 'local' | 'wsl-linux' | 'docker-linux' | 'ssh-linux' | 'ssh-darwin'

interface ProfileRecord {
  id: string
  name: string
  type: 'local' | 'remote'
  remoteHost?: string
  remotePort?: number
  remoteToken?: string
  remoteProfileId?: string
  remoteFingerprint?: string
  createdAt: number
  updatedAt: number
  // PLAN-007 T0268: targetOS + per-OS metadata (all optional, legacy profiles unaffected)
  targetOS?: ProfileTargetOS
  wslDistro?: string
  dockerContainer?: string
  dockerHost?: string
  dockerMounts?: Array<{ host: string; container: string }>
  sshHost?: string
  sshUser?: string
  sshPort?: number
  sshKeyPath?: string
  useSshTunnel?: boolean
  tunnelLocalPort?: number
  /** T0830: wsl-linux only; `false` = BAT holds no keep-alive for the distro (missing = on). */
  wslKeepAlive?: boolean
}

type RemoteBindInterface = 'localhost' | 'tailscale' | 'all'
type WslState = 'Running' | 'Stopped'

interface WslDistroRecord {
  name: string
  version: 1 | 2
  state: WslState
}

// T0383 / BUG-089 — mirrors `WslNetworkModeInfo` in electron/wsl-detect.ts.
// T0839: `consomme` = current name of `virtioproxy` (T0838).
type WslNetworkModeValue = 'mirrored' | 'nat' | 'virtioproxy' | 'consomme' | 'none' | 'unknown'
interface WslNetworkModeInfo {
  actual: WslNetworkModeValue
  declared: WslNetworkModeValue | null
  mirroredSupported: boolean | null
}

// T0381 / BUG-090 — mirrors `FetchFingerprintResult` in electron/tls-fingerprint.ts.
type WslFetchFingerprintResult =
  | { ok: true; fingerprint: string }
  | { ok: false; errorCode: 'fingerprint-invalid-port' | 'fingerprint-invalid-host' | 'fingerprint-timeout' | 'fingerprint-unreachable' | 'fingerprint-handshake-failed'; error: string }

// T0382 / BUG-091 (D128): WSL bat-server port picked on the Windows side.
type WslPickServerPortResult =
  | { ok: true; port: number; reusedExistingPort?: boolean }
  | { ok: false; errorCode: 'wsl-port-in-use' | 'wsl-port-invalid'; error: string }

/** T0649 (BUG-156): `docker:pick-server-port`. */
type DockerPickServerPortResult =
  | { ok: true; port: number; reusedExistingPort?: boolean }
  | { ok: false; errorCode: 'docker-port-in-use' | 'docker-port-invalid' | 'docker-port-unpublished' | 'docker-inspect-failed'; error: string }

/** T0851: `docker:list-containers` entry (electron/docker-detect.ts `DockerContainerInfo`). */
interface DockerContainerListEntry {
  id: string
  name: string
  image: string
  state: string
  status: string
  ports?: string
  createdAt?: string
  batCreated?: boolean
  /** Host port of `9876/tcp`; `null` = not published, `undefined` = unknown. */
  publishedPort?: number | null
}

/** T0849: `docker:read-server-token` — the token only, never the container's env / command. */
type DockerReadServerTokenResult =
  | { ok: true; token: string }
  | { ok: false; errorCode: 'docker-token-unavailable' | 'docker-inspect-failed'; error: string }

// T0852 (PLAN-052 W4a, D283 (c′)): base image + server bundle volume primitives.
// Mirrors electron/docker-bundle-volume.ts (keep in sync).
type DockerServerBundleArch = 'linux-x64' | 'linux-arm64' | 'darwin-arm64'
interface DockerPullProgressEvent {
  operationId?: string
  layers: number
  completed: number
}
type DockerPullResult =
  | { ok: true; status: 'downloaded' | 'up-to-date' | 'unknown'; digest?: string }
  | { ok: false; errorCode: 'docker-image-invalid' | 'docker-image-not-found' | 'docker-pull-rate-limited' | 'docker-pull-failed' | 'docker-pull-timeout' | 'docker-pull-aborted'; error: string }
type DockerServerArchResult =
  | { ok: true; arch: DockerServerBundleArch; rawArch: string }
  | { ok: false; errorCode: 'docker-arch-failed' | 'docker-arch-unsupported' | 'docker-server-not-linux'; error: string; rawArch?: string }
type DockerVolumeErrorCode = 'docker-volume-invalid' | 'docker-volume-failed' | 'docker-volume-not-owned'
type DockerCreateVolumeResult =
  /** `created: false` = it existed already; the wizard removes only volumes it created. */
  | { ok: true; volume: string; created: boolean; batLabelled: boolean }
  | { ok: false; errorCode: DockerVolumeErrorCode; error: string }
type DockerRemoveVolumeResult =
  | { ok: true; volume: string; removed: boolean }
  | { ok: false; errorCode: DockerVolumeErrorCode; error: string }
type DockerBundlePrevious = 'kept' | 'none' | 'unmanaged'
type DockerInstallBundleResult =
  | { ok: true; installPath: string; previous: DockerBundlePrevious }
  | { ok: false; errorCode: 'docker-install-invalid' | 'docker-install-failed' | 'docker-install-timeout' | 'docker-install-aborted'; error: string; aborted?: boolean; previous?: DockerBundlePrevious }
type DockerBundleJobErrorCode = 'docker-install-invalid' | 'docker-install-failed'
type DockerCompatLibc = 'glibc' | 'musl' | 'unknown'
type DockerCompatResult =
  | { ok: true; libc: DockerCompatLibc; glibcVersion?: string; nodeChecked: boolean }
  | {
      ok: false
      errorCode:
        | 'docker-compat-no-shell'
        | 'docker-compat-missing-tools'
        | 'docker-compat-musl'
        | 'docker-compat-glibc-too-old'
        | 'docker-compat-bundle-missing'
        | 'docker-compat-node-failed'
        | 'docker-compat-probe-failed'
      error: string
      libc?: DockerCompatLibc
      glibcVersion?: string
      missing?: string[]
    }
type DockerCertFingerprintResult =
  | { ok: true; fingerprint: string }
  | { ok: false; errorCode: 'docker-cert-unavailable' | 'docker-inspect-failed'; error: string }
// T0853 (PLAN-052 W4b).
type DockerImageBakedBundleResult =
  | { ok: true; baked: boolean; reason: 'entrypoint' | 'cmd' | 'none' }
  | { ok: false; errorCode: 'docker-image-invalid' | 'docker-image-inspect-failed'; error: string }
type DockerBundleVersionResult =
  | { ok: true; version: string | null }
  | { ok: false; errorCode: DockerBundleJobErrorCode; error: string }

type WslStartServiceResult =
  | { ok: true; token: string | null }
  | { ok: false; error: string; errorCode: 'wsl-port-in-use' | 'wsl-service-start-timeout' | 'wsl-service-start-failed' | 'wsl-service-start-aborted'; token?: string | null }

interface RemoteAuthMetadata {
  serverPlatform: 'win32' | 'linux' | 'darwin'
  serverArch: 'x64' | 'arm64'
  serverEnv?: 'native' | 'wsl' | 'docker' | 'ssh'
  wslDistro?: string
  dockerMounts?: Array<{ host: string; container: string }>
  serverHome?: string
  nodeVersion: string
  claudeVersion?: string
  bundleVersion: string
  glibcVersion?: string
}

interface ElectronAPI {
  platform: 'win32' | 'darwin' | 'linux'
  pty: {
    /** T0403: `PtyCreateResult`; a server before T0403 answers a bare boolean (normalize with `normalizePtyCreateResult`). */
    create: (options: CreatePtyOptions) => Promise<PtyCreateResult | boolean>
    /** T0403: replay buffer; rejects with `No handler` on a remote server before T0403. */
    getBuffer: (id: string) => Promise<PtyReplayBuffer | null>
    /** T0566: `opts.auto` = BAT's own automatic write (not the user's input; a server before T0566 ignores it). */
    write: (id: string, data: string, opts?: { auto?: boolean; submit?: boolean }) => Promise<void>
    resize: (id: string, cols: number, rows: number) => Promise<void>
    kill: (id: string) => Promise<boolean>
    /** BUG-231 / T0951: `opts.holdInputUntilLaunch` — input waits for `launchCommand` (a server before T0951 ignores it). */
    restart: (id: string, cwd: string, shell?: string, opts?: { holdInputUntilLaunch?: boolean }) => Promise<boolean>
    /** BUG-231 / T0951: `pty:launch-command` — the launch command (`null`: none), then the held input; rejects (`No handler`) on a server before T0951. */
    launchCommand: (id: string, command: string | null) => Promise<{ ok: boolean; reason?: string }>
    getCwd: (id: string) => Promise<string | null>
    /** T0749 (BUG-182): `terminal:attention-snapshot` — the host's attention of these tabs now; an older bat-server rejects (no handler). */
    attentionSnapshot: (ids: string[]) => Promise<import('../lib/terminal-attention').TerminalAttentionSnapshotEntry[]>
    createWithCommand: (opts: { id: string; cwd: string; command: string; shell?: string; customEnv?: Record<string, string>; workspaceId?: string; agentPreset?: string }) => Promise<boolean>
    /** BUG-245 / T1007: `terminal:panel-dispatch` — the host builds the panel's ct-exec / ct-done Worker (an older bat-server rejects: no handler). */
    panelDispatch: (request: import('./panel-dispatch').PanelDispatchRequest) => Promise<import('./panel-dispatch').PanelDispatchAnswer>
    onOutput: (callback: (id: string, data: string) => void) => () => void
    onExit: (callback: (id: string, exitCode: number) => void) => () => void
    onCreatedExternally: (callback: (info: { id: string; cwd: string; command?: string; agent?: string; agentName?: string; workspaceId?: string; towerTerminalId?: string; workorder?: string; ctWorktree?: CtWorktreeInfo; workspaceResolved?: boolean; remote?: boolean; dispatchedByHelper?: boolean; ptyAgentPreset?: string }) => void) => () => void
    onTerminalNotified: (callback: (info: { targetId: string; message: string; source?: string; questionId?: string }) => void) => () => void
    /** T0904: `userInput` = the Enter of an inbox answer (written `{ submit: true }`, the user's input). */
    onTerminalKeypress: (callback: (info: { targetId: string; key: string; code?: string; keyCode?: number; source?: string; reason?: string; traceId?: string; userInput?: boolean }) => void) => () => void
    /** PLAN-041 / T0535: `terminal:close-requested` — main asks the window holding tab `id` to close it. */
    onCloseRequested: (callback: (info: { id: string }) => void) => () => void
    /** T0562: `terminal:role-changed` — tab `id` declared its role (`bat-terminal.mjs --set-role tower`). */
    onRoleChanged: (callback: (info: import('../lib/tower-terminal-title').TerminalRoleChangeInfo) => void) => () => void
    /** T1025 / BUG-254: main sends this window `terminal:role-changed` of every Tower again; resolves to how many. */
    resendTowerRoles: () => Promise<number>
    /** PLAN-068 W9 / T0910: `terminal:hooks-status` — contract-2 Tower `id`'s BAT hooks status (`parseHooksStatus`). */
    onHooksStatus?: (callback: (info: { id: string; hooksStatus: unknown }) => void) => () => void
    /** PLAN-044 / T0566: `terminal:usage-limit-status` — tab `id`'s usage-limit hint changed (null = cleared). */
    onUsageLimitStatus: (callback: (info: import('../lib/usage-limit').UsageLimitStatusEvent) => void) => () => void
    /** T0609 (BUG-153): `terminal:attention-changed` — tab `id` waits for the user / its Tower's answer (empty = no longer). */
    onAttentionChanged: (callback: (info: import('../lib/terminal-attention').TerminalAttentionEvent) => void) => () => void
    /** PLAN-044 / T0566: `terminal:usage-limit-continue` — the window holding tab `id` re-checks and continues. */
    onUsageLimitContinue: (callback: (info: import('../lib/usage-limit').UsageLimitContinueEvent) => void) => () => void
    /** T0788 / BUG-196: the helper notifications this BAT holds for its tabs (local IPC; empty in a remote window). */
    notifyHoldList: () => Promise<import('./notify-hold').NotifyHoldChangedEvent[]>
    /** T0788: cancels one held notification of tab `terminalId` (`holdId`), or all of them; resolves to how many. */
    notifyHoldCancel: (terminalId: string, holdId?: string) => Promise<number>
    /** T0788: `terminal:notify-hold-changed` — tab `terminalId`'s held notifications now (empty = none). */
    onNotifyHoldChanged: (callback: (info: import('./notify-hold').NotifyHoldChangedEvent) => void) => () => void
    /** PLAN-068 W2 / T0904:「立即送出」— `draft` / `reading` stop holding tab `terminalId`'s items (up to `holdId`). */
    notifyHoldSendNow?: (terminalId: string, holdId?: string) => Promise<number>
    /** T0904: `terminal:notify-hold-reminder` — a notification waited 5 min for the user's draft. */
    onNotifyHoldReminder?: (callback: (info: import('./notify-hold').NotifyHoldReminderEvent) => void) => () => void
    /** T0904: proxied `terminal:reading-state` — the user reads tab `terminalId` (a contract-2 Tower). */
    setReadingState?: (terminalId: string, reading: boolean) => Promise<{ ok: boolean; reason?: string }>
    /** T1064 (T1053): proxied `terminal:new-conversation-list` — every tab's auto new conversation now. */
    newConversationList?: () => Promise<import('./tower-new-conversation').TowerNewConversationStatusEvent[]>
    /** T1064: proxied `terminal:new-conversation-cancel` — the countdown's cancel / dismissing a finished state. */
    newConversationCancel?: (terminalId: string) => Promise<boolean>
    /** T1064: `terminal:new-conversation-status` — a tab's auto new conversation changed (`phase: null` = ended). */
    onNewConversationStatus?: (callback: (info: import('./tower-new-conversation').TowerNewConversationStatusEvent) => void) => () => void
  }
  workspace: {
    save: (data: string) => Promise<boolean>
    load: () => Promise<string | null>
    detach: (workspaceId: string) => Promise<unknown>
    reattach: (workspaceId: string) => Promise<unknown>
    /** T0491: null while the workspace is still detached (or the window has no registry entry). */
    adoptDetached: (workspaceId: string) => Promise<{ terminals: unknown[] } | null>
    getDetachedId: () => string | null
    onDetached: (callback: (workspaceId: string) => void) => () => void
    onReattached: (callback: (workspaceId: string) => void) => () => void
    /** T0761 (D212): detached window — its workspace's waiting summary, sent to its parent main window. */
    reportDetachedWaiting: (report: DetachedWaitingReport) => void
    /** T0761: main window — a detached window's waiting summary (sanitize before use). */
    onDetachedWaiting: (callback: (workspaceId: string, report: unknown) => void) => () => void
    /** T0761: main window — the detached window comes to the front and selects the tab. */
    focusDetachedTerminal: (workspaceId: string, terminalId: string) => Promise<'focused' | 'restored' | 'not-shown' | 'not-detached' | 'invalid'>
    /** T0761: detached window — select tab `terminalId` (asked by the parent's list). */
    onFocusTerminal: (callback: (terminalId: string) => void) => () => void
    /** T0530 (BUG-133): detached window only — the parent (or another main window of the profile) opens Settings. */
    openSettingsInParent: () => Promise<
      | { ok: true; windowId: string; viaParent: boolean }
      | { ok: false; reason: 'not-detached' | 'no-main-window' }
    >
    onOpenSettingsRequested: (callback: () => void) => () => void
    moveToWindow: (sourceWindowId: string, targetWindowId: string, workspaceId: string, insertIndex: number) => Promise<boolean>
    onReload: (callback: (data?: string) => void) => () => void
    onFlushSave: (callback: () => Promise<void>) => () => void
  }
  settings: {
    save: (data: string) => Promise<boolean>
    load: () => Promise<string | null>
    getShellPath: (shell: string) => Promise<string>
    getLoggingInfo: () => Promise<{
      logsDir: string
      currentLogFilePath: string | null
      loggingEnabled: boolean
      logLevel: 'error' | 'warn' | 'info' | 'log' | 'debug'
      crashesDir: string
    }>
    cleanupLogs: () => Promise<{ deletedCount: number }>
  }
  dialog: {
    selectFolder: () => Promise<string[] | null>
    selectImages: () => Promise<string[]>
    selectFiles: () => Promise<string[]>
    /** T0436: open dialog for panel attachments; images are read by main into data URLs. */
    selectAttachments: () => Promise<{ files: string[]; images: Array<{ path: string; dataUrl: string }> }>
    confirm: (message: string, title?: string) => Promise<boolean>
  }
  /** T1057 Worker / Tower alerts (src/lib/worker-alerts.ts): local IPC only (not proxied). */
  workerAlert: {
    /** Picker for a custom sound (wav / mp3 / ogg / m4a); null = cancelled. */
    selectSound: () => Promise<string | null>
    /** Only a path from this BAT's settings or the picker is read (≤ 5 MB). */
    readSound: (soundPath: string) => Promise<
      | { ok: true; mime: string; data: Uint8Array; mtimeMs: number }
      | { ok: false; reason: string }
    >
    /** A silent system notification; a click focuses the asking window. */
    notify: (title: string, body: string) => Promise<boolean>
    /** Whether any BAT window has focus. */
    hasFocusedWindow: () => Promise<boolean>
  }
  image: {
    readAsDataUrl: (filePath: string) => Promise<string>
  }
  clipboard: {
    saveImage: () => Promise<string | null>
    /** T0436: clipboard image as a data URL; null when the clipboard holds no image. */
    readImageDataUrl: () => Promise<string | null>
    /** T0893 / BUG-216: whether the clipboard offers an image (`image/png`), from its MIME types only — the image is not read. */
    hasImage: () => Promise<boolean>
    /** T0522: absolute paths of file / folder items on the clipboard (macOS Finder copy); [] otherwise. */
    readFilePaths: () => Promise<string[]>
    writeImage: (filePath: string) => Promise<boolean>
  }
  /** PLAN-038 U2 / T0833: upload a remote window's attachments to its host; use `uploadToRemoteHost` (src/lib/remote-upload.ts). */
  upload: import('../lib/remote-upload').RemoteUploadApi
  app: {
    openNewInstance: (profileId: string) => Promise<{ alreadyOpen: boolean; windowId?: string; windowIds?: string[]; error?: string; broughtToFront?: import('../lib/profile-window-front').BringToFrontResult }>
    getLaunchProfile: () => Promise<string | null>
    getWindowId: () => Promise<string | null>
    getWindowProfile: () => Promise<string | null>
    getUserDataPath: () => Promise<string>
    getWindowIndex: () => Promise<number>
    newWindow: () => Promise<string>
    restart: () => Promise<boolean>
    setDockBadge: (count: number) => Promise<void>
  }
  update: {
    /** T0863: the startup check's newer version, for the first window that asks; otherwise null. */
    claimStartupResult: () => Promise<UpdateCheckResult | null>
    /** T0863: Help › Check for Updates… results for this window. */
    onManualResult: (callback: (outcome: UpdateCheckOutcome) => void) => () => void
    getVersion: () => Promise<string>
  }
  /** PLAN-037 T0411 — remote AI toolchain detection (RemoteToolsReport schema v1). */
  remoteTools: {
    /**
     * Local-only short connection to the profile's bat-server (`remote:detect-tools`), for windows
     * not bound to that profile (setup wizard, settings). A local profile detects this machine.
     * Never rejects: failures are `ok: false` with `invalid-profile` / `connect-failed` /
     * `server-too-old` (bat-server predates T0411) / `invoke-failed`, or the server's own code.
     */
    detect: (profileId: string) => Promise<RemoteToolsDetectResult>
    /**
     * Proxied `remote-tools:detect` on the host this window is bound to (remote-profile window →
     * its bat-server; local window → this machine, `host-platform` on Windows). Rejects with
     * `No handler for channel: remote-tools:detect` on a bat-server before T0411.
     */
    detectHere: () => Promise<RemoteToolsDetectResult>
    /**
     * T0412 — local-only `remote-tools:request-install`. Validates (profileId whitelist, toolId ∈
     * REMOTE_TOOL_IDS, kind install | update, remote profile), parks the request for that profile
     * (a newer one replaces it) and opens / focuses the profile's window, which rebuilds the plan
     * from its own `detectHere()` and runs it in a terminal tab. Only tool + kind are sent.
     */
    requestInstall: (request: RemoteToolInstallRequest) => Promise<RemoteToolInstallRequestResult>
    /**
     * T0412 — local-only `remote-tools:take-pending-install`: the parked request for this window's
     * profile, removed on take; null unless this window is bound to that profile and connected.
     */
    takePendingInstall: () => Promise<{ toolId: RemoteToolId; kind: RemoteToolInstallKind } | null>
    /** T0412 — main pings this profile's windows after `requestInstall`; call `takePendingInstall`. */
    onInstallPending: (callback: () => void) => () => void
  }
  tunnel: {
    getConnection: () => Promise<{ url: string; token: string; fingerprint: string; mode: string; addresses: { ip: string; mode: string; label: string }[] } | { error: string }>
  }
  system: {
    onResume: (callback: () => void) => () => void
    /** T0669 / BUG-164: `system:gpu-process-gone` — the GPU process died; `crash` = this session's GPU crash count. */
    onGpuProcessGone: (callback: (info: { crash: number }) => void) => () => void
  }
  debug: {
    log: (...args: unknown[]) => void
    writeRenderer: (level: 'error' | 'warn' | 'info' | 'log' | 'debug', args: unknown[]) => void
    isDebugMode: boolean
  }
  shell: {
    /** file: URLs open locally (executables ask first); other URLs only for http / https / mailto (T0461). */
    openExternal: (url: string) => Promise<'opened' | 'cancelled' | 'not-found' | 'invalid' | 'blocked' | 'failed'>
    /** Absolute local paths only; an executable file asks first (T0461). */
    openPath: (folderPath: string) => Promise<'opened' | 'cancelled' | 'invalid' | 'failed'>
    openInEditor: (folderPath: string, editorType: 'code' | 'code-insiders', customPath?: string) => Promise<{ success: boolean; error?: { type: string; executable: string; message: string } }>
    /** Absolute path of a dropped File (`webUtils.getPathForFile`); '' when the File has no disk backing. */
    getPathForFile: (file: File) => string
  }
  git: {
    getGithubUrl: (folderPath: string) => Promise<string | null>
    getBranch: (cwd: string) => Promise<string | null>
    getLog: (cwd: string, count?: number) => Promise<{ hash: string; author: string; date: string; message: string }[]>
    getDiff: (cwd: string, commitHash?: string, filePath?: string) => Promise<string>
    getDiffFiles: (cwd: string, commitHash?: string) => Promise<{ status: string; file: string }[]>
    getStatus: (cwd: string) => Promise<{ status: string; file: string }[]>
    getRoot: (cwd: string) => Promise<string | null>
  }
  // Phase 3 Tα1 scaffold (T0155) — simple-git backed channels
  gitScaffold: {
    healthCheck: (cwd: string) => Promise<{
      ok: boolean
      isRepo: boolean
      gitRoot: string | null
      error?: string
    }>
    getRepoInfo: (cwd: string) => Promise<{
      ok: boolean
      head: string | null
      branch: string | null
      detached: boolean
      remotes: Array<{ name: string; url: string }>
      gitRoot: string | null
      error?: string
    }>
    listCommits: (cwd: string, options?: { limit?: number; offset?: number }) => Promise<{
      ok: boolean
      commits: Array<{
        hash: string
        abbrevHash: string
        parents: string[]
        authorName: string
        authorEmail: string
        date: string
        subject: string
      }>
      error?: string
    }>
  }
  github: {
    checkCli: (customPath?: string) => Promise<{ installed: boolean; authenticated: boolean; path?: string; source?: 'custom' | 'path' | 'common-location' | 'where'; attemptedPaths?: string[]; error?: string }>
    listPRs: (cwd: string) => Promise<unknown>
    listIssues: (cwd: string) => Promise<unknown>
    viewPR: (cwd: string, number: number) => Promise<unknown>
    viewIssue: (cwd: string, number: number) => Promise<unknown>
    commentPR: (cwd: string, number: number, body: string) => Promise<{ success: true } | { error: string }>
    commentIssue: (cwd: string, number: number, body: string) => Promise<{ success: true } | { error: string }>
  }
  agent: {
    listDefinitions: () => Promise<import('./agent-runtime').AgentDefinition[]>
    getDefinition: (id: string) => Promise<import('./agent-runtime').AgentDefinition | null>
    buildLaunchCommand: (definitionId: string, options?: Record<string, string | boolean>, extraArgs?: string) => Promise<string | null>
    /** T0584: args attaching the `bat` MCP server ('' = none); put right after the base command. T0590: + claude hooks; `terminalId` records its `blockedDetection`. T0641: `sessionName` → claude `--name=`. */
    batMcpLaunchArgs: (agentId: string, shellFamily: 'posix' | 'pwsh' | 'cmd', extraArgs?: string, terminalId?: string, sessionName?: string) => Promise<string>
    registerCustomCli: (def: import('./agent-runtime').CustomCliDefinition) => Promise<import('./agent-runtime').AgentDefinition>
    removeCustomCli: (id: string) => Promise<boolean>
    listCustomClis: () => Promise<import('./agent-runtime').CustomCliDefinition[]>
    saveCustomClis: () => Promise<boolean>
    loadCustomClis: () => Promise<boolean>
  }
  supervisor: {
    listWorkers: (terminalIds: string[]) => Promise<{ id: string; lastOutput: string; alive: boolean }[]>
    sendToWorker: (targetId: string, text: string) => Promise<boolean>
    getWorkerOutput: (targetId: string, lines: number) => Promise<string[]>
  }
  claude: {
    startSession: (sessionId: string, options: { cwd: string; prompt?: string; permissionMode?: string; model?: string; effort?: string; useWorktree?: boolean; worktreePath?: string; worktreeBranch?: string; agentPreset?: string; codexSandboxMode?: string; codexApprovalPolicy?: string }) => Promise<void>
    sendMessage: (sessionId: string, prompt: string, images?: string[]) => Promise<void>
    stopSession: (sessionId: string) => Promise<void>
    /** T0814: closing the tab — end the query, close the CLI process, drop the session. */
    disposeSession: (sessionId: string) => Promise<boolean | undefined>
    abortSession: (sessionId: string) => Promise<void>
    onMessage: (callback: (sessionId: string, message: unknown) => void) => () => void
    onToolUse: (callback: (sessionId: string, toolCall: unknown) => void) => () => void
    onToolResult: (callback: (sessionId: string, result: unknown) => void) => () => void
    onResult: (callback: (sessionId: string, result: unknown) => void) => () => void
    onTurnEnd: (callback: (sessionId: string, payload: { reason: 'completed' | 'error' | 'aborted'; error?: string }) => void) => () => void
    onError: (callback: (sessionId: string, error: string) => void) => () => void
    onStream: (callback: (sessionId: string, data: unknown) => void) => () => void
    onStatus: (callback: (sessionId: string, meta: unknown) => void) => () => void
    onModeChange: (callback: (sessionId: string, mode: string) => void) => () => void
    setPermissionMode: (sessionId: string, mode: string) => Promise<void>
    setCodexSandboxMode: (sessionId: string, mode: 'read-only' | 'workspace-write' | 'danger-full-access') => Promise<void>
    setCodexApprovalPolicy: (sessionId: string, policy: 'untrusted' | 'on-request' | 'never') => Promise<void>
    setModel: (sessionId: string, model: string, autoCompactWindow?: number) => Promise<void>
    setEffort: (sessionId: string, effort: string) => Promise<void>
    resetSession: (sessionId: string) => Promise<void>
    getSupportedModels: (sessionId: string) => Promise<unknown>
    getAccountInfo: (sessionId: string) => Promise<{ email?: string; organization?: string; subscriptionType?: string } | null>
    getSupportedCommands: (sessionId: string) => Promise<{ name: string; description: string; argumentHint: string }[]>
    getSupportedAgents: (sessionId: string) => Promise<{ name: string; description: string; model?: string }[]>
    getWorktreeStatus: (sessionId: string) => Promise<{ diff: string; branchName: string; worktreePath: string; sourceBranch: string } | null>
    cleanupWorktree: (sessionId: string, deleteBranch: boolean) => Promise<boolean>
    scanSkills: (cwd: string) => Promise<{ name: string; description: string; scope: 'project' | 'global' }[]>
    scanStarCommands: () => Promise<{ name: string; description: string; prefix: 'ct' | 'gsd' }[]>
    getStatuslineExtras: () => Promise<{
      accountLabel?: string; planLabel?: string
      memsync?: { status: string; queueSize: number; age: string }
      rateLimits?: { five_hour?: { used_percentage: number; resets_at: number }; seven_day?: { used_percentage: number; resets_at: number } }
    }>
    getSessionMeta: (sessionId: string) => Promise<Record<string, unknown> | null>
    getContextUsage: (sessionId: string) => Promise<{
      categories: { name: string; tokens: number; color: string; isDeferred?: boolean }[]
      totalTokens: number
      maxTokens: number
      percentage: number
      model: string
      memoryFiles?: { path: string; type: string; tokens: number }[]
      mcpTools?: { name: string; serverName: string; tokens: number; isLoaded?: boolean }[]
    } | null>
    getCliPath: () => Promise<string>
    // PLAN-027 #1 (T0230): probe embedded + system claude binaries for the runtime selector UI.
    detectRuntime: (customPath?: string) => Promise<{
      embedded: {
        path: string
        version: string
        versionRaw: string
        healthStatus: 'healthy' | 'version-warning' | 'version-too-old' | 'spawn-failed'
      }
      system: {
        path: string
        version: string
        versionRaw: string
        healthStatus: 'healthy' | 'version-warning' | 'version-too-old' | 'spawn-failed'
        source: 'path' | 'common-location' | 'custom'
      } | null
    }>
    authStatus: () => Promise<{ loggedIn: boolean; email?: string; subscriptionType?: string; authMethod?: string } | null>
    authLogin: () => Promise<{ success: boolean; error?: string }>
    authLogout: () => Promise<{ success: boolean; error?: string }>
    accountList: () => Promise<{ accounts: { id: string; email: string; subscriptionType?: string; isDefault: boolean; createdAt: number }[]; activeAccountId: string | null; switchWarningShown: boolean }>
    accountImportCurrent: () => Promise<{ id: string; email: string; subscriptionType?: string } | null>
    accountSwitch: (accountId: string) => Promise<boolean>
    resolvePermission: (sessionId: string, toolUseId: string, result: { behavior: string; updatedInput?: Record<string, unknown>; updatedPermissions?: unknown[]; message?: string; dontAskAgain?: boolean }) => Promise<void>
    resolveAskUser: (sessionId: string, toolUseId: string, answers: Record<string, string>) => Promise<void>
    listSessions: (cwd: string, agentPreset?: string) => Promise<unknown>
    resumeSession: (sessionId: string, sdkSessionId: string, cwd: string, model?: string, retiredApiVersion?: undefined, useWorktree?: boolean, worktreePath?: string, worktreeBranch?: string, agentPreset?: string, codexSandboxMode?: 'read-only' | 'workspace-write' | 'danger-full-access', codexApprovalPolicy?: 'untrusted' | 'on-request' | 'never', permissionMode?: string, effort?: string) => Promise<void>
    forkSession: (sessionId: string) => Promise<{ newSdkSessionId: string } | null>
    rewindToPrompt: (sessionId: string, promptIndex: number) => Promise<{ newSdkSessionId: string; removedPromptCount: number } | { error: string }>
    stopTask: (sessionId: string, taskId: string) => Promise<boolean>
    /** T0769 / BUG-192: cancel a message that waits for the open query to end; `idle` = nothing else will answer. */
    cancelQueuedMessage: (sessionId: string, queuedId: string) => Promise<{ cancelled: boolean; idle: boolean } | undefined>
    /** T0769: the messages waiting for the open query to end (the whole list on every change). */
    onQueuedMessages: (callback: (sessionId: string, items: import('./claude-agent').ClaudeQueuedMessage[]) => void) => () => void
    restSession: (sessionId: string) => Promise<boolean>
    wakeSession: (sessionId: string) => Promise<boolean>
    isResting: (sessionId: string) => Promise<boolean>
    fetchSubagentMessages: (sessionId: string, agentToolUseId: string) => Promise<unknown[]>
    archiveMessages: (sessionId: string, messages: unknown[]) => Promise<boolean>
    loadArchived: (sessionId: string, offset: number, limit: number) => Promise<{ messages: unknown[]; total: number; hasMore: boolean }>
    clearArchive: (sessionId: string) => Promise<boolean>
    onHistory: (callback: (sessionId: string, items: unknown[]) => void) => () => void
    onPermissionRequest: (callback: (sessionId: string, data: unknown) => void) => () => void
    onAskUser: (callback: (sessionId: string, data: unknown) => void) => () => void
    onAskUserResolved: (callback: (sessionId: string, toolUseId: string) => void) => () => void
    onPermissionResolved: (callback: (sessionId: string, toolUseId: string) => void) => () => void
    onSessionReset: (callback: (sessionId: string) => void) => () => void
    onRateLimit: (callback: (sessionId: string, info: { rateLimitType: string; resetsAt: number; utilization: number | null; isUsingOverage: boolean }) => void) => () => void
    onWorktreeInfo: (callback: (sessionId: string, info: { branchName: string; worktreePath: string; sourceBranch: string; gitRoot?: string } | null) => void) => () => void
    onPromptSuggestion: (callback: (sessionId: string, suggestion: string) => void) => () => void
    onRuntimeDegraded: (callback: (event: {
      sessionId: string
      reason: 'system-not-found' | 'system-unhealthy' | 'system-too-old' | 'unsafe-custom-path' | 'detect-threw'
      detail?: string
    }) => void) => () => void
    onRuntimeWarning: (callback: (event: {
      sessionId: string
      version: string
      message: string
    }) => void) => () => void
  }
  worktree: {
    create: (sessionId: string, cwd: string) => Promise<{ success: boolean; worktreePath?: string; branchName?: string; gitRoot?: string; sourceBranch?: string; error?: string }>
    remove: (sessionId: string, deleteBranch: boolean) => Promise<{ success: boolean; error?: string }>
    status: (sessionId: string) => Promise<{ diff: string; branchName: string; worktreePath: string; sourceBranch: string } | null>
    rehydrate: (sessionId: string, cwd: string, worktreePath: string, branchName: string) => Promise<{ success: boolean }>
  }
  profile: {
    list: () => Promise<{ profiles: ProfileRecord[]; activeProfileIds: string[] }>
    listLocal: () => Promise<{ profiles: ProfileRecord[]; activeProfileIds: string[] }>
    create: (name: string, options?: { type?: 'local' | 'remote'; remoteHost?: string; remotePort?: number; remoteToken?: string; remoteProfileId?: string; remoteFingerprint?: string }) => Promise<{ id: string; name: string; type: 'local' | 'remote'; createdAt: number; updatedAt: number }>
    save: (profileId: string) => Promise<boolean>
    load: (profileId: string) => Promise<unknown>
    delete: (profileId: string) => Promise<boolean>
    rename: (profileId: string, newName: string) => Promise<boolean>
    update: (profileId: string, updates: { remoteHost?: string; remotePort?: number; remoteToken?: string; remoteProfileId?: string; remoteFingerprint?: string; targetOS?: ProfileTargetOS; wslDistro?: string; dockerContainer?: string; dockerHost?: string; dockerMounts?: Array<{ host: string; container: string }>; sshHost?: string; sshUser?: string; sshPort?: number; sshKeyPath?: string; useSshTunnel?: boolean; tunnelLocalPort?: number; serverHome?: string; wslKeepAlive?: boolean }) => Promise<boolean>
    duplicate: (profileId: string, newName: string) => Promise<{ id: string; name: string; createdAt: number; updatedAt: number } | null>
    get: (profileId: string) => Promise<ProfileRecord | null>
    getActiveIds: () => Promise<string[]>
    activate: (profileId: string) => Promise<void>
    deactivate: (profileId: string) => Promise<void>
  }
  wsl: {
    list: () => Promise<{ distros: WslDistroRecord[]; default: string | null }>
    systemdEnabled: (distro: string) => Promise<boolean>
    // T0383 / BUG-089: `wslinfo --networking-mode` (actual) + `.wslconfig` (declared).
    detectNetworkMode: (distro: string) => Promise<WslNetworkModeInfo>
    // T0839 (PLAN-043 W2): read-only WSL facts (version, distros, selected distro, policy, .wslconfig).
    // T0840: `operationId` makes the probe abortable (setup wizard step abort).
    detectFacts: (distro?: string, options?: { operationId?: string }) => Promise<WslFacts>
    // T0840 (PLAN-043 W3): apply one consented environment fix (wsl-env-apply.ts).
    applyEnvItem: (distro: string, item: WslEnvApplyItemId, options?: { operationId?: string }) => Promise<WslEnvApplyResult>
    // T0841 (PLAN-043 W4, P-5): `.wslconfig` networkingMode=mirrored + `wsl --shutdown` + verify.
    applyNetworkMirrored: (distro: string, options?: { operationId?: string }) => Promise<WslEnvApplyResult>
    // T0840: systemd is PID 1 in the distro right now (wsl-systemd-check verification).
    systemdRunning: (distro: string) => Promise<boolean>
    // T0378 (BUG-087 B): absolute $HOME of the distro's default user (e.g. /home/alice).
    resolveHome: (distro: string) => Promise<string>
    // T0554 / BUG-141: `keepPrevious` keeps the replaced install at `<root>.bat-old`;
    // `previous` = kept / none (no previous, or not kept) / unmanaged (extracted over a non-BAT root).
    installBundle: (distro: string, tarballPath: string, installPath: string, options?: { keepPrevious?: boolean; operationId?: string }) => Promise<{ ok: true; previous?: 'kept' | 'none' | 'unmanaged' } | { ok: false; error: string; aborted?: true }>
    uninstallBundle: (distro: string, installPath: string) => Promise<{ ok: true } | { ok: false; error: string }>
    // T0554: put `<root>.bat-old` back (`missing` = nothing kept) / remove it once the wizard finished.
    restoreBundle: (distro: string, installPath: string) => Promise<{ ok: true; outcome: 'restored' | 'missing' } | { ok: false; error: string }>
    discardPreviousBundle: (distro: string, installPath: string) => Promise<{ ok: true } | { ok: false; error: string }>
    // T0304 / BUG-069 — IPC migrated from renderer (was direct `node:https` call).
    // T0381 / BUG-090 — TLS-handshake fingerprint (5s timeout) with structured errors.
    fetchFingerprint: (port: number, host?: string) => Promise<WslFetchFingerprintResult>
    // T0382 / BUG-091 — never returns the host RemoteServer port; preferredPort is validated as-is.
    // T0552 / BUG-138: `existing` = the unit the wizard rewrites; its port is reused on upgrade.
    pickServerPort: (preferredPort?: number, existing?: { distro: string; unitPath: string; serviceName: string }) => Promise<WslPickServerPortResult>
    // T0384 / BUG-092 — wizard pin of the distro keep-alive holder; profiles are held by main.
    keepAlive: (distro: string) => Promise<{ ok: true } | { ok: false; error: string }>
    releaseKeepAlive: (distro: string) => Promise<{ ok: true }>
  }
  docker: {
    status: () => Promise<{ available: boolean; version?: string; error?: string }>
    // T0851: + Ports / CreatedAt / label `bat.server=1` / published bat-server port (`undefined` = unknown).
    listContainers: () => Promise<DockerContainerListEntry[]>
    inspectContainer: (name: string) => Promise<{
      id: string
      name: string
      image: string
      state: { status: string; running: boolean; health: string }
      /** T0851: `type` = `bind` / `volume` / …; "Use existing" offers the bind mounts. */
      mounts: Array<{ source: string; destination: string; type: string }>
      ports: string[]
      // T0849: no `env` — a user's container env may hold secrets.
    }>
    validateMounts: (mounts: Array<{ host: string; container: string }>) => Promise<{ ok: boolean; errors: string[] }>
    // T0849 (D283): no `token` in or out — call readServerToken once the container is healthy.
    startContainer: (name: string, options?: { createIfMissing?: boolean; image?: string; mounts?: Array<{ host: string; container: string }>; port?: number; restartPolicy?: string; dataVolume?: string }) => Promise<{ ok: boolean; error?: string; /** T0427: set when an existing container predates the BUG-097 fix. */ exposure?: { ok: boolean; exposed: boolean; hostIps: string[]; legacyImage: boolean; error?: string } }>
    // T0849: server-token.json in the container's data dir → legacy `--token` → `docker-token-unavailable`.
    readServerToken: (name: string) => Promise<DockerReadServerTokenResult>
    // T0649 / BUG-156 — never returns the host RemoteServer port; `container` keeps the port that container publishes.
    pickServerPort: (options?: { preferredPort?: number; previousPort?: number; container?: string }) => Promise<DockerPickServerPortResult>
    stopContainer: (name: string, options?: { remove?: boolean }) => Promise<{ ok: boolean; error?: string }>
    removeContainer: (name: string) => Promise<{ ok: boolean; error?: string }>
    restartContainer: (name: string) => Promise<{ ok: boolean; error?: string }>
    getContainerLogs: (name: string, options?: { tail?: number; follow?: boolean }) => Promise<{ ok: boolean; logs?: string; error?: string }>
    getContainerHealth: (name: string) => Promise<{ ok: boolean; health?: 'healthy' | 'unhealthy' | 'starting' | 'none'; error?: string }>
    // PLAN-007 T0289 — best-effort rollback for install-server-bundle on
    // existing containers (RFC C-3). T0852: implemented as `docker:exec-command`;
    // only `['rm', '-rf', <bundle install root>]` is allowed, anything else is refused.
    execCommand: (name: string, command: string[]) => Promise<{ ok: true; stdout?: string } | { ok: false; error: string }>
    // T0852 (PLAN-052 W4a, D283 (c′)) — main-side primitives for the base image + bundle volume container.
    // `operationId` (T0830) makes pull / install abortable through wizard.abortOperation.
    pullImage: (image: string, options?: { operationId?: string; timeoutMs?: number }) => Promise<DockerPullResult>
    onPullProgress: (callback: (event: DockerPullProgressEvent) => void) => () => void
    serverArch: () => Promise<DockerServerArchResult>
    batVolumeNames: (containerName: string) => Promise<{ ok: true; bundle: string; data: string } | { ok: false; error: string }>
    createVolume: (name: string, role: 'bundle' | 'data') => Promise<DockerCreateVolumeResult>
    // Refuses volumes without the `bat.server=1` label (`docker-volume-not-owned`).
    removeVolume: (name: string) => Promise<DockerRemoveVolumeResult>
    installBundleIntoVolume: (options: { image: string; bundleVolume: string; dataVolume?: string; tarballPath: string; keepPrevious?: boolean; operationId?: string }) => Promise<DockerInstallBundleResult>
    restoreBundleInVolume: (options: { image: string; bundleVolume: string }) => Promise<{ ok: true; outcome: 'restored' | 'missing' } | { ok: false; errorCode: DockerBundleJobErrorCode; error: string }>
    discardPreviousBundleInVolume: (options: { image: string; bundleVolume: string }) => Promise<{ ok: true } | { ok: false; errorCode: DockerBundleJobErrorCode; error: string }>
    // Without `bundleVolume`: /bin/sh, tar, gzip, musl / glibc only; with it also `bin/node -e 1`.
    probeBundleCompat: (options: { image: string; bundleVolume?: string }) => Promise<DockerCompatResult>
    // 127.0.0.1 only, no `--token`, root + `--data-dir /var/lib/bat-server`, label `bat.server=1`.
    createBatContainer: (name: string, options: { image: string; port: number; bundleVolume: string; dataVolume: string; mounts?: Array<{ host: string; container: string }>; restartPolicy?: 'unless-stopped' | 'always' | 'no' | 'on-failure' }) => Promise<{ ok: true } | { ok: false; error: string }>
    // T0851 option 6: SHA-256 of the container's server-cert.json certificate (never the cert or key).
    readServerCertFingerprint: (name: string) => Promise<DockerCertFingerprintResult>
    // T0853 (Q-2): the image's ENTRYPOINT / CMD starts /opt/bat-server/bin/bat-server (U3: skip the install).
    imageBakedBundle: (image: string) => Promise<DockerImageBakedBundleResult>
    // T0853 (Q-3): `version` of /opt/bat/server/package.json in the bundle volume (null = unknown).
    readBundleVersionInVolume: (options: { image: string; bundleVolume: string }) => Promise<DockerBundleVersionResult>
  }
  /** T0830 (PLAN-043): abort a setup-wizard IPC call that carried this operationId. */
  wizard: {
    abortOperation: (operationId: string) => Promise<{ ok: true; found: boolean }>
  }
  wslSystemd: {
    writeUnit: (distro: string, unit: { path?: string; content?: string; execStart?: string; description?: string; environment?: Record<string, string> }) => Promise<{ ok: true }>
    enableLinger: (distro: string) => Promise<{ ok: boolean; error?: string }>
    // T0382 / BUG-091 — ok only after the unit stayed active (no auto-restart) for the stability window.
    startService: (distro: string, serviceName: string, options?: { dataDir?: string; timeoutMs?: number; operationId?: string }) => Promise<WslStartServiceResult>
    removeUnit: (distro: string, serviceName: string, options?: { path?: string }) => Promise<{ ok: true }>
    // T0554 / BUG-141 — previous unit (null = no file) + service state, restored on a cancelled upgrade.
    snapshotUnit: (distro: string, serviceName: string, options: { path: string }) => Promise<{ ok: true; content: string | null; active: boolean; enabled: boolean } | { ok: false; error: string }>
    restoreUnit: (distro: string, serviceName: string, options: { path: string; content: string; enabled: boolean; start: boolean }) => Promise<{ ok: true } | { ok: false; error: string }>
    restartService: (distro: string, serviceName: string) => Promise<{ ok: true } | { ok: false; error: string }>
  }
  ssh: {
    listHosts: () => Promise<string[]>
    probeAuth: (opts: { sshHost: string; sshUser: string; sshPort?: number; sshKeyPath?: string }) => Promise<{
      ok: boolean
      serverPlatform?: 'linux' | 'darwin'
      serverArch?: string
      serverHome?: string
      sshExecPath?: string
      error?: string
      errorCode?: 'no-ssh' | 'permission-denied' | 'host-key' | 'connect-timeout' | 'unknown'
    }>
    uploadBundle: (request: {
      uploadId: string
      options: {
        sshHost: string
        sshUser: string
        sshPort?: number
        sshKeyPath?: string
        installPath: string
        tarballPath: string
        // T0554 / BUG-141: keep the replaced install at `<installPath>.bat-old`.
        keepPrevious?: boolean
      }
    }) => Promise<{ ok: true; previous?: 'kept' | 'none' | 'unmanaged' } | { ok: false; error: string }>
    onUploadProgress: (callback: (payload: { uploadId: string; bytesSent: number; totalBytes: number }) => void) => () => void
    // PLAN-007 T0286 — start-server (systemd unit / launchd plist + enable + verify)
    startServer: (request: {
      startId: string
      options: {
        sshHost: string
        sshUser: string
        sshPort?: number
        sshKeyPath?: string
        targetOS: 'ssh-linux' | 'ssh-darwin'
        installPath: string
        serverPort?: number
        serverHome: string
        // T0554 / BUG-141: back up the unit / plist to `<file>.bat-prev` first and report `previous`.
        backupPrevious?: boolean
      }
    }) => Promise<{
      ok: boolean
      method: 'systemd' | 'launchd' | 'failed'
      servicePath: string
      checkOutput?: string
      error?: string
      errorCode?: 'unit-write-failed' | 'enable-failed' | 'start-failed' | 'verify-failed' | 'unknown'
      previous?: { unit: boolean; active: boolean; enabled: boolean }
    }>
    onStartProgress: (callback: (payload: { startId: string; phase: 'writing-unit' | 'enabling' | 'starting' | 'verifying' }) => void) => () => void
    // PLAN-007 T0289 — best-effort rollback hooks (RFC C-3). IPC handlers:
    // T0426 / BUG-100 (`ssh:uninstall-bundle` / `ssh:stop-server`); both are
    // idempotent and never reject (failures come back as `{ ok: false }`).
    uninstallBundle: (request: {
      sshHost: string
      sshUser: string
      sshPort?: number
      sshKeyPath?: string
      installPath: string
      // T0554 / BUG-141: restore / discard `<installPath>.bat-old` (absolute path);
      // `startService` starts the service again after a restore.
      mode?: 'remove' | 'restore-previous' | 'discard-previous'
      startService?: 'ssh-linux' | 'ssh-darwin'
    }) => Promise<{ ok: true; outcome?: 'restored' | 'missing' } | { ok: false; error: string }>
    stopServer: (request: {
      sshHost: string
      sshUser: string
      sshPort?: number
      sshKeyPath?: string
      targetOS: 'ssh-linux' | 'ssh-darwin'
      serverHome: string
      // T0554 / BUG-141: put back / delete the `<file>.bat-prev` backup start-server made.
      action?: 'stop' | 'restore-previous' | 'discard-backup'
      restore?: { enabled: boolean; start: boolean }
    }) => Promise<{ ok: true } | { ok: false; error: string }>
    // T0387 / BUG-093 — SSH wizard verification against the remote host.
    openVerifyTunnel: (request: {
      sessionId: string
      sshHost: string
      sshUser: string
      sshPort?: number
      sshKeyPath?: string
      remotePort: number
    }) => Promise<{ ok: true; localPort: number } | { ok: false; errorCode: 'ssh-tunnel-invalid-input' | 'ssh-tunnel-failed'; error: string }>
    closeVerifyTunnel: (sessionId: string) => Promise<{ ok: true }>
    /** T0517 (BUG-124): did the SSH server refuse to forward the verify tunnel? */
    verifyTunnelStatus: (sessionId: string) => Promise<{ forwardingDenied: boolean; detail: string | null }>
    readServerIdentity: (request: {
      sshHost: string
      sshUser: string
      sshPort?: number
      sshKeyPath?: string
      targetOS: 'ssh-linux' | 'ssh-darwin'
      serverHome: string
    }) => Promise<{ ok: true; fingerprint: string | null; token: string | null } | { ok: false; error: string }>
  }
  remote: {
    startServer: (port?: number, token?: string, bindInterface?: RemoteBindInterface) => Promise<{ port: number; token: string; fingerprint: string; bindInterface: RemoteBindInterface; host: string } | { error: string }>
    stopServer: () => Promise<boolean>
    serverStatus: () => Promise<{ running: boolean; port: number | null; bindInterface: RemoteBindInterface; host: string; fingerprint: string; clients: { label: string; connectedAt: number }[] }>
    connect: (host: string, port: number, token: string, label?: string, fingerprint?: string) => Promise<{ connected: boolean; fingerprint?: string } | { error: string; errorCode?: string; fingerprint?: string; limit?: number }>
    /** T0463 (PLAN-039): disconnects only the connection of this window's own profile. */
    disconnect: () => Promise<boolean>
    clientStatus: () => Promise<{ connected: boolean; info: { host: string; port: number; fingerprint: string } | null }>
    /** T0443 (BUG-110): this window's remote connection state changed (connected / reconnecting / disconnected). */
    onClientStatusChanged: (callback: (status: RemoteWindowStatusEvent) => void) => () => void
    /** T0443: a proxied invoke from this window was refused with REMOTE_NOT_CONNECTED instead of running locally. */
    onInvokeRefused: (callback: (info: RemoteInvokeRefusedEvent) => void) => () => void
    /** T0437 (BUG-105): this window's host form of client paths, by reachability rules (local window: unchanged). */
    resolveClientPaths: (paths: string[], purpose: ClientPathPurpose) => Promise<ResolvedClientPath[]>
    testConnection: (host: string, port: number, token: string, fingerprint?: string) => Promise<{ ok: boolean; fingerprint?: string; errorCode?: string; error?: string; metadata?: RemoteAuthMetadata | null }>
    listProfiles: (host: string, port: number, token: string, fingerprint?: string) => Promise<{ profiles: { id: string; name: string; type: string }[]; activeProfileIds: string[]; fingerprint?: string } | { error: string; errorCode?: string; fingerprint?: string }>
    /** T0513 (BUG-123): this machine's connection + live windows per profile (registry entries + profiles with a window). */
    profileConnectionStates: () => Promise<RemoteProfileConnectionSnapshot[]>
    /** T0513: some profile's connection state changed; re-read `profileConnectionStates`. */
    onProfileConnectionsChanged: (callback: () => void) => () => void
    restartServer: (newPort: number) => Promise<
      | { port: number; token: string; fingerprint: string; bindInterface: RemoteBindInterface; host: string; restartError?: string }
      | { error: string }
    >
    // PLAN-031 T0319 — detect remote server architecture for WSL/Docker/SSH profiles.
    detectArch: (profileId: string) => Promise<
      | { ok: true; arch: 'linux-x64' | 'linux-arm64' | 'darwin-arm64'; rawUname: string }
      | { ok: false; error: string; errorCode: 'unsupported-arch' | 'detect-failed' | 'remote-unreachable' | 'no-state' }
    >
    // PLAN-031 T0318 — server bundle runtime download (manifest fetch + tarball + SHA verify).
    serverBundle: {
      download: (opts: {
        arch: 'linux-x64' | 'linux-arm64' | 'darwin-arm64'
        version: string
        baseURL?: string
        githubToken?: string
      }) => Promise<
        | { ok: true; tarballPath: string; sha256: string; sizeBytes: number; fromCache: boolean }
        | {
            ok: false
            error: string
            errorCode:
              | 'manifest-fetch-failed'
              | 'manifest-parse-failed'
              | 'arch-not-in-manifest'
              | 'tarball-fetch-failed'
              | 'sha-mismatch'
              | 'cache-write-failed'
              | 'rate-limited'
              | 'aborted'
              | 'network-error'
          }
      >
      onDownloadProgress: (
        callback: (event: {
          phase: 'manifest' | 'tarball'
          bytesDownloaded: number
          bytesTotal: number
          percent: number
        }) => void,
      ) => () => void
      // PLAN-031 T0320 — distributor (cache → baseline → download three-layer lookup).
      // T0321: accepts either profileId (existing profile) OR draftProfile
      // (setup-wizard pre-write scenario).
      distribute: (opts: {
        profileId?: string
        draftProfile?: {
          targetOS: 'local' | 'wsl-linux' | 'docker-linux' | 'ssh-linux' | 'ssh-darwin'
          wslDistro?: string
          dockerContainer?: string
          /** T0853 (Q-1): `docker.serverArch()` result for a container that does not exist yet (no `docker exec`). */
          dockerServerArch?: 'linux-x64' | 'linux-arm64'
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
        /** T0830: abortable via wizard.abortOperation (setup wizard step abort). */
        operationId?: string
      }) => Promise<
        | {
            ok: true
            tarballPath: string
            sha256: string
            sizeBytes: number
            source: 'cache' | 'baseline' | 'download'
            arch: 'linux-x64' | 'linux-arm64' | 'darwin-arm64'
          }
        | {
            ok: false
            error: string
            errorCode:
              | 'arch-detection-failed'
              | 'no-source-available'
              | 'download-failed'
              | 'baseline-corrupted'
              | 'aborted'
            // T0547: the target / version that was needed (for importLocal)
            arch?: 'linux-x64' | 'linux-arm64' | 'darwin-arm64'
            version?: string
          }
      >
      onDistributeProgress: (
        callback: (event: {
          phase: 'manifest' | 'tarball'
          bytesDownloaded: number
          bytesTotal: number
          percent: number
        }) => void,
      ) => () => void
      // D146 / T0547 — "Import local tarball…": file dialog(s) → verify → cache.
      importLocal: (opts: {
        arch: 'linux-x64' | 'linux-arm64' | 'darwin-arm64'
        version: string
        dialogTitle?: string
        sidecarDialogTitle?: string
      }) => Promise<
        | {
            ok: true
            tarballPath: string
            sha256: string
            sizeBytes: number
            arch: 'linux-x64' | 'linux-arm64' | 'darwin-arm64'
            version: string
          }
        | {
            ok: false
            error: string
            errorCode:
              | 'invalid-arguments'
              | 'cancelled'
              | 'invalid-filename'
              | 'arch-mismatch'
              | 'version-mismatch'
              | 'sidecar-missing'
              | 'sidecar-invalid'
              | 'sha-mismatch'
              | 'read-failed'
              | 'cache-write-failed'
            details?: { expected?: string; actual?: string; file?: string }
          }
      >
    }
  }
  snippet: {
    getAll: () => Promise<unknown>
    getById: (id: number) => Promise<unknown>
    create: (input: { title: string; content: string; format?: string; category?: string; tags?: string; isFavorite?: boolean; workspaceId?: string }) => Promise<unknown>
    update: (id: number, updates: { title?: string; content?: string; format?: string; category?: string; tags?: string; isFavorite?: boolean; workspaceId?: string }) => Promise<unknown>
    delete: (id: number) => Promise<unknown>
    toggleFavorite: (id: number) => Promise<unknown>
    search: (query: string) => Promise<unknown>
    getCategories: () => Promise<unknown>
    getFavorites: () => Promise<unknown>
    getByWorkspace: (workspaceId?: string) => Promise<unknown>
  }
  voice: {
    // model management
    listModels: () => Promise<VoiceModelInfo[]>
    isModelDownloaded: (size: WhisperModelSize) => Promise<boolean>
    downloadModel: (size: WhisperModelSize) => Promise<void>
    deleteModel: (size: WhisperModelSize) => Promise<void>
    cancelDownload: (size: WhisperModelSize) => Promise<void>
    // preferences (persisted to userData/voice-preferences.json)
    getPreferences: () => Promise<VoicePreferences>
    setPreferences: (prefs: Partial<VoicePreferences>) => Promise<VoicePreferences>
    // transcription (file-based, request/response — no streaming)
    transcribe: (
      audioBuffer: ArrayBuffer,
      sampleRate: number,
      options?: VoiceTranscribeOptions
    ) => Promise<VoiceTranscribeResult>
    // download progress event — returns an unsubscribe function
    onModelDownloadProgress: (
      callback: (progress: VoiceModelDownloadProgress) => void
    ) => () => void
    // expose the userData-relative path where models live (shared with T0004)
    getModelsDirectory: () => Promise<string>
    /**
     * T0239 — lightweight GPU capability hint for Settings UI.
     * Returns detected platform, whether Vulkan loader is available, the
     * expected backend, and a human-readable hint string. The hint factors
     * in the current user preference (auto vs force-cpu).
     */
    getGpuStatus: () => Promise<VoiceGpuStatus>
    /** T0802 — whisper availability, checked in a child process after startup (src/lib/voice-availability.ts). */
    getAvailability: () => Promise<import('../lib/voice-availability').VoiceAvailability>
    /** T0802 — run the check again now (Settings › Voice). */
    recheckAvailability: () => Promise<import('../lib/voice-availability').VoiceAvailability>
    onAvailabilityChanged: (
      callback: (availability: import('../lib/voice-availability').VoiceAvailability) => void
    ) => () => void
  }
  /** T1015 — install the bundled BAT agy plugin with `agy plugin install` (local main process; the user's press only). */
  agyPlugin?: {
    install: () => Promise<import('./agy-plugin-install').AgyPluginInstallResult>
  }
  /** PLAN-064 / T0827 — Linux fontconfig check (src/lib/linux-font-hint.ts); off Linux always `unknown(not-linux)`. */
  fontCheck?: {
    get: () => Promise<import('../lib/linux-font-hint').LinuxFontCheck>
    /** True for the first window that asks (one hint per BAT start). */
    claimHint: () => Promise<boolean>
    onChanged: (callback: (result: import('../lib/linux-font-hint').LinuxFontCheck) => void) => () => void
  }
  fs: {
    readdir: (dirPath: string) => Promise<import('./file').FileEntry[]>
    readFile: (filePath: string) => Promise<{ content?: string; error?: string; size?: number }>
    stat: (filePath: string) => Promise<{ mtimeMs: number; size: number } | null>
    search: (dirPath: string, query: string) => Promise<import('./file').FileEntry[]>
    /** T0916: `{ recreate: true }` keeps watching a directory that does not exist yet or is deleted later (see electron/handlers/fs.ts `FsWatchOptions`) */
    watch: (dirPath: string, options?: { recreate?: boolean }) => Promise<boolean>
    unwatch: (dirPath: string) => Promise<boolean>
    resetWatch: (dirPath: string) => Promise<boolean>
    onChanged: (callback: (dirPath: string) => void) => () => void
  }
  // T0701 — Control Tower config layers in the home of the host this window is bound to
  // (proxied `ct:read-config-sources`; rejects with `No handler for channel` on an older bat-server).
  ctConfig: {
    readSources: () => Promise<import('./ct-config-sources').CtConfigSources>
    /**
     * PLAN-073 W1 / T1070 — set / remove one key of the project or global CT config on that host
     * (proxied `ct:update-config`; rejects with `No handler for channel` on an older bat-server).
     */
    update: (request: import('./ct-config-sources').CtConfigUpdateRequest) => Promise<import('./ct-config-sources').CtConfigUpdateResult>
  }
  // PLAN-068 W3 / T0905 — the Tower turn cards of the window's tabs, kept by the host that runs them
  // (proxied `tower-cards:*`; rejects with `No handler for channel` on an older bat-server).
  towerCards: import('./tower-cards').TowerCardsApi
  // PLAN-068 W5 / T0908 — the Inbox answer into a contract-2 Tower tab (proxied `tower-inbox:answer`;
  // rejects with `No handler for channel` on a bat-server before T0908).
  towerInbox: {
    /** T0968: `menu` (optional, additive) = the Tower's `menu_open` as `inboxMenuInfo` builds it. */
    answer: (terminalId: string, text: string, menu?: import('../lib/tower-inbox').InboxMenuInfo) => Promise<import('./notify-hold').TowerInboxAnswerResult>
    /** T0971 / BUG-237: read only — the `U-n` of `menu` an answer would close the menu for (absent on an older preload). */
    menuHint?: (terminalId: string, menu: import('../lib/tower-inbox').MenuOpen) => Promise<import('./notify-hold').TowerInboxMenuHintResult>
  }
  // T0710 — the CT prompt of the panel's one-click dispatch, decided and quoted by the window's host
  // (proxied `terminal:control-tower-prompt`; rejects with `No handler for channel` on an older bat-server).
  ctDispatch: {
    resolvePrompt: (request: import('./ct-dispatch-prompt').ControlTowerPromptRequest) => Promise<import('./ct-dispatch-prompt').ControlTowerPromptResult>
  }
  // T0348 / BUG-078 — Control Tower drift telemetry. Renderer parses
  // workorder frontmatter and forwards ParseWarning[] to main via IPC.
  // Main owns the log file (D090 / BUG-069: no node:fs in renderer).
  ctDrift: {
    log: (
      file: string,
      warnings: import('../utils/ct-frontmatter').ParseWarning[] | undefined,
    ) => Promise<number>
    readRecent: (options?: { days?: number }) => Promise<{
      timestamp: string
      file: string
      kind: string
      field: string
      fmValue: string
      bodyValue: string
    }[]>
  }
  terminalServer: {
    /** Listen for recovery-available event from main process. Returns unsubscribe fn. */
    onRecoveryAvailable: (callback: (info: { ptyCount: number }) => void) => () => void
    /** User chose to recover live PTY session (TCP reconnect + buffer replay). */
    recover: () => void
    /** User chose fresh start (shutdown old server, fork new one). */
    freshStart: () => void
    /** T0111: Pull-model — query if there is a pending recovery prompt. */
    queryPendingRecovery: () => Promise<{ ptyCount: number } | null>
    /** T0112: Heartbeat watchdog status changes (recovering | recovered | failed). Returns unsubscribe fn. */
    onStatusChange: (callback: (status: string) => void) => () => void
    /** PLAN-055 B1 / T0766: the interrupted agent tabs (whole list on every change). Returns unsubscribe fn. */
    onAgentsInterrupted: (callback: (event: InterruptedAgentsEvent) => void) => () => void
    /** T0766: pull — the current list (a window mounted after the event). */
    queryInterruptedAgents: () => Promise<InterruptedAgentInfo[]>
    /** PLAN-063 / T0821: the upgrade notice for the first window that asks, then null (shown once). */
    queryUpgradeInterruption?: () => Promise<UpgradeInterruptionNotice | null>
    /** T0766: 略過 — the entry leaves the list (true when it was listed). */
    dismissInterruptedAgent: (terminalId: string) => Promise<boolean>
    /** T0766: main resumes a claude tab the renderer does not launch itself (helper-dispatched Worker). */
    resumeInterruptedAgent: (terminalId: string) => Promise<ResumeInterruptedAgentResult>
  }
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}

export {}
