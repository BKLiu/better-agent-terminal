import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { CreatePtyOptions, CtWorktreeInfo } from '../src/types'
import type { FileEntry, RawFileEntry } from '../src/types/file'
import { withPathKeys } from '../src/utils/filePathKey'
import type { ParseWarning } from '../src/utils/ct-frontmatter'
import type { CtConfigSources, CtConfigUpdateRequest, CtConfigUpdateResult } from '../src/types/ct-config-sources'
import type { ControlTowerPromptRequest, ControlTowerPromptResult } from '../src/types/ct-dispatch-prompt'
import type { PanelDispatchAnswer, PanelDispatchRequest } from '../src/types/panel-dispatch'
import type {
  VoiceGpuStatus,
  VoiceModelInfo,
  VoicePreferences,
  VoiceTranscribeOptions,
  VoiceTranscribeResult,
  VoiceModelDownloadProgress,
  WhisperModelSize,
} from '../src/types/voice'
import { VOICE_IPC_CHANNELS } from '../src/types/voice-ipc'
import type { VoiceAvailability } from '../src/lib/voice-availability'
import { LINUX_FONT_CHECK_IPC, type LinuxFontCheck } from '../src/lib/linux-font-hint'
import { AGY_PLUGIN_INSTALL_CHANNEL, type AgyPluginInstallResult } from '../src/types/agy-plugin-install'
import type { RemoteToolInstallKind, RemoteToolInstallRequest, RemoteToolInstallRequestResult, RemoteToolId, RemoteToolsDetectResult } from '../src/types/remote-tools'
import type { ClientPathPurpose, ResolvedClientPath } from '../src/lib/client-paths'
import type { TerminalRoleChangeInfo } from '../src/lib/tower-terminal-title'
import type { UsageLimitContinueEvent, UsageLimitStatusEvent } from '../src/lib/usage-limit'
import type { DetachedWaitingReport, TerminalAttentionEvent, TerminalAttentionSnapshotEntry } from '../src/lib/terminal-attention'
import type { NotifyHoldChangedEvent, NotifyHoldReminderEvent, TowerInboxAnswerResult, TowerInboxMenuHintResult } from '../src/types/notify-hold'
import type { InboxMenuInfo, MenuOpen } from '../src/lib/tower-inbox'
import type { TowerCardsChangedEvent, TowerCardsListResult, TowerCardsOpResult } from '../src/types/tower-cards'
import type { TowerNewConversationStatusEvent } from '../src/types/tower-new-conversation'
import type { RemoteUploadApi, RemoteUploadProgressEvent, RemoteUploadSourceDescriptor } from '../src/lib/remote-upload'
import type {
  BatVolumeRole,
  DockerBundleJobResult,
  DockerCertFingerprintResult,
  DockerCompatResult,
  DockerImageBakedBundleResult,
  DockerBundleVersionResult,
  DockerCreateVolumeResult,
  DockerInstallBundleResult,
  DockerPullProgress,
  DockerPullResult,
  DockerRemoveVolumeResult,
  DockerServerArchResult,
} from './docker-bundle-volume'

type RendererLogLevel = 'error' | 'warn' | 'info' | 'log' | 'debug'

const electronAPI = {
  platform: process.platform as 'win32' | 'darwin' | 'linux',
  pty: {
    create: (options: CreatePtyOptions) => ipcRenderer.invoke('pty:create', options),
    getBuffer: (id: string) => ipcRenderer.invoke('pty:get-buffer', id),
    // T0566: `{ auto: true }` = BAT's own automatic write (usage-limit continue), not the user's input
    // T0904: `{ submit: true }` = the Enter of an inbox answer (the user's input; closes the atomic window)
    write: (id: string, data: string, opts?: { auto?: boolean; submit?: boolean }) =>
      opts ? ipcRenderer.invoke('pty:write', id, data, opts) : ipcRenderer.invoke('pty:write', id, data),
    resize: (id: string, cols: number, rows: number) => ipcRenderer.invoke('pty:resize', id, cols, rows),
    kill: (id: string) => ipcRenderer.invoke('pty:kill', id),
    // BUG-231 / T0951: `opts.holdInputUntilLaunch` — the input waits for `launchCommand` (sent only when set)
    restart: (id: string, cwd: string, shell?: string, opts?: { holdInputUntilLaunch?: boolean }) =>
      opts ? ipcRenderer.invoke('pty:restart', id, cwd, shell, opts) : ipcRenderer.invoke('pty:restart', id, cwd, shell),
    // BUG-231 / T0951: the launch command (or `null`: none) of a shell created / restarted with `holdInputUntilLaunch`
    launchCommand: (id: string, command: string | null) => ipcRenderer.invoke('pty:launch-command', id, command),
    getCwd: (id: string) => ipcRenderer.invoke('pty:get-cwd', id),
    // T0749 (BUG-182): the host's attention of these tabs now (+ whether each PTY still runs there)
    attentionSnapshot: (ids: string[]) => ipcRenderer.invoke('terminal:attention-snapshot', ids) as Promise<TerminalAttentionSnapshotEntry[]>,
    // BUG-242 / T1003: `agentPreset` = the panel dispatch's agy preset only (`controlTowerDispatchAgent`)
    createWithCommand: (opts: { id: string; cwd: string; command: string; shell?: string; customEnv?: Record<string, string>; workspaceId?: string; agentPreset?: string }) =>
      ipcRenderer.invoke('terminal:create-with-command', opts),
    // BUG-245 / T1007: the panel's one-click dispatch built by the host (`terminal:panel-dispatch`, proxied;
    // an older bat-server rejects with `No handler for channel` → src/utils/control-tower-launch.ts falls back)
    panelDispatch: (request: PanelDispatchRequest) =>
      ipcRenderer.invoke('terminal:panel-dispatch', request) as Promise<PanelDispatchAnswer>,
    onOutput: (callback: (id: string, data: string) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, id: string, data: string) => callback(id, data)
      ipcRenderer.on('pty:output', handler)
      return () => ipcRenderer.removeListener('pty:output', handler)
    },
    onExit: (callback: (id: string, exitCode: number) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, id: string, exitCode: number) => callback(id, exitCode)
      ipcRenderer.on('pty:exit', handler)
      return () => ipcRenderer.removeListener('pty:exit', handler)
    },
    // T0130: Listen for terminals created externally (e.g. via RemoteServer WebSocket)
    // T0137: `workspaceId` propagates from `bat-terminal.mjs --workspace <id>` for explicit allocation
    // T0523: `towerTerminalId` (from `--notify-id`) — the tab lands next to that Tower terminal when this window holds it
    // BUG-152 / T0599: `dispatchedByHelper` — a helper dispatched it; the tab does not take the focus
    onCreatedExternally: (callback: (info: { id: string; cwd: string; command?: string; agent?: string; agentName?: string; workspaceId?: string; towerTerminalId?: string; workorder?: string; ctWorktree?: CtWorktreeInfo; workspaceResolved?: boolean; remote?: boolean; dispatchedByHelper?: boolean; ptyAgentPreset?: string }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: { id: string; cwd: string; command?: string; agent?: string; agentName?: string; workspaceId?: string; towerTerminalId?: string; workorder?: string; ctWorktree?: CtWorktreeInfo; workspaceResolved?: boolean; remote?: boolean; dispatchedByHelper?: boolean; ptyAgentPreset?: string }) => callback(info)
      ipcRenderer.on('terminal:created-externally', handler)
      return () => ipcRenderer.removeListener('terminal:created-externally', handler)
    },
    // T0133: Worker→Tower auto-notify — listen for broadcast notifications from bat-notify.mjs
    onTerminalNotified: (callback: (info: { targetId: string; message: string; source?: string; questionId?: string }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: { targetId: string; message: string; source?: string; questionId?: string }) => callback(info)
      ipcRenderer.on('terminal:notified', handler)
      return () => ipcRenderer.removeListener('terminal:notified', handler)
    },
    onTerminalKeypress: (callback: (info: { targetId: string; key: string; code?: string; keyCode?: number; source?: string; reason?: string; traceId?: string; userInput?: boolean }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: { targetId: string; key: string; code?: string; keyCode?: number; source?: string; reason?: string; traceId?: string; userInput?: boolean }) => callback(info)
      ipcRenderer.on('terminal:keypress', handler)
      return () => ipcRenderer.removeListener('terminal:keypress', handler)
    },
    // PLAN-041 / T0535: main asks the window holding this tab to close it (`--close-worker`)
    onCloseRequested: (callback: (info: { id: string }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: { id: string }) => callback(info)
      ipcRenderer.on('terminal:close-requested', handler)
      return () => ipcRenderer.removeListener('terminal:close-requested', handler)
    },
    // T0562: a tab declared its role (`bat-terminal.mjs --set-role tower`) — the window holding it retitles it
    onRoleChanged: (callback: (info: TerminalRoleChangeInfo) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: TerminalRoleChangeInfo) => callback(info)
      ipcRenderer.on('terminal:role-changed', handler)
      return () => ipcRenderer.removeListener('terminal:role-changed', handler)
    },
    // T1025 / BUG-254: this window is ready — main sends it `terminal:role-changed` of every Tower again
    resendTowerRoles: (): Promise<number> => ipcRenderer.invoke('terminal:resend-tower-roles'),
    // PLAN-068 W9 / T0910: a contract-2 Tower's BAT hooks status changed (codes only)
    onHooksStatus: (callback: (info: { id: string; hooksStatus: unknown }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: { id: string; hooksStatus: unknown }) => callback(info)
      ipcRenderer.on('terminal:hooks-status', handler)
      return () => ipcRenderer.removeListener('terminal:hooks-status', handler)
    },
    // PLAN-044 / T0566: a tab's usage-limit state changed (hint / scheduled / cleared)
    onUsageLimitStatus: (callback: (info: UsageLimitStatusEvent) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: UsageLimitStatusEvent) => callback(info)
      ipcRenderer.on('terminal:usage-limit-status', handler)
      return () => ipcRenderer.removeListener('terminal:usage-limit-status', handler)
    },
    // T0609 (BUG-153): a tab now waits for the user (claude hook) / for its Tower's answer, or no longer
    onAttentionChanged: (callback: (info: TerminalAttentionEvent) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: TerminalAttentionEvent) => callback(info)
      ipcRenderer.on('terminal:attention-changed', handler)
      return () => ipcRenderer.removeListener('terminal:attention-changed', handler)
    },
    // PLAN-044 / T0566: the usage limit reset — the window holding the tab re-checks and continues
    onUsageLimitContinue: (callback: (info: UsageLimitContinueEvent) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: UsageLimitContinueEvent) => callback(info)
      ipcRenderer.on('terminal:usage-limit-continue', handler)
      return () => ipcRenderer.removeListener('terminal:usage-limit-continue', handler)
    },
    // T0788 / BUG-196: the helper notifications held while a tab waits for the user (local IPC only)
    notifyHoldList: () => ipcRenderer.invoke('terminal:notify-hold-list') as Promise<NotifyHoldChangedEvent[]>,
    notifyHoldCancel: (terminalId: string, holdId?: string) =>
      (holdId === undefined
        ? ipcRenderer.invoke('terminal:notify-hold-cancel', terminalId)
        : ipcRenderer.invoke('terminal:notify-hold-cancel', terminalId, holdId)) as Promise<number>,
    onNotifyHoldChanged: (callback: (info: NotifyHoldChangedEvent) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: NotifyHoldChangedEvent) => callback(info)
      ipcRenderer.on('terminal:notify-hold-changed', handler)
      return () => ipcRenderer.removeListener('terminal:notify-hold-changed', handler)
    },
    // PLAN-068 W2 / T0904:「立即送出」(local IPC, like cancel); the draft reminder; the reading signal
    notifyHoldSendNow: (terminalId: string, holdId?: string) =>
      (holdId === undefined
        ? ipcRenderer.invoke('terminal:notify-hold-send-now', terminalId)
        : ipcRenderer.invoke('terminal:notify-hold-send-now', terminalId, holdId)) as Promise<number>,
    onNotifyHoldReminder: (callback: (info: NotifyHoldReminderEvent) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: NotifyHoldReminderEvent) => callback(info)
      ipcRenderer.on('terminal:notify-hold-reminder', handler)
      return () => ipcRenderer.removeListener('terminal:notify-hold-reminder', handler)
    },
    // proxied: the host running the tab holds Worker notifications while the user reads it
    setReadingState: (terminalId: string, reading: boolean) =>
      ipcRenderer.invoke('terminal:reading-state', { terminalId, reading }) as Promise<{ ok: boolean; reason?: string }>,
    // T1064 (T1053): Tower auto new conversation — proxied (a remote window's calls / events are its bat-server's)
    newConversationList: () => ipcRenderer.invoke('terminal:new-conversation-list') as Promise<TowerNewConversationStatusEvent[]>,
    newConversationCancel: (terminalId: string) => ipcRenderer.invoke('terminal:new-conversation-cancel', terminalId) as Promise<boolean>,
    onNewConversationStatus: (callback: (info: TowerNewConversationStatusEvent) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: TowerNewConversationStatusEvent) => callback(info)
      ipcRenderer.on('terminal:new-conversation-status', handler)
      return () => ipcRenderer.removeListener('terminal:new-conversation-status', handler)
    },
  },
  workspace: {
    save: (data: string) => ipcRenderer.invoke('workspace:save', data),
    load: () => ipcRenderer.invoke('workspace:load'),
    detach: (workspaceId: string) => ipcRenderer.invoke('workspace:detach', workspaceId),
    reattach: (workspaceId: string) => ipcRenderer.invoke('workspace:reattach', workspaceId),
    /** T0491: after 'workspace:reattached', take back the workspace's terminals its detached window saved. */
    adoptDetached: (workspaceId: string) => ipcRenderer.invoke('workspace:adopt-detached', workspaceId),
    getDetachedId: () => new URLSearchParams(window.location.search).get('detached'),
    onDetached: (callback: (workspaceId: string) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, workspaceId: string) => callback(workspaceId)
      ipcRenderer.on('workspace:detached', handler)
      return () => ipcRenderer.removeListener('workspace:detached', handler)
    },
    onReattached: (callback: (workspaceId: string) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, workspaceId: string) => callback(workspaceId)
      ipcRenderer.on('workspace:reattached', handler)
      return () => ipcRenderer.removeListener('workspace:reattached', handler)
    },
    /** T0761 (D212): detached window — its workspace's waiting summary, for its parent main window's list. */
    reportDetachedWaiting: (report: DetachedWaitingReport) => ipcRenderer.send('workspace:detached-waiting', report),
    /** T0761: main window — a detached window's waiting summary (main checked the sender). */
    onDetachedWaiting: (callback: (workspaceId: string, report: unknown) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, workspaceId: string, report: unknown) => callback(workspaceId, report)
      ipcRenderer.on('workspace:detached-waiting-changed', handler)
      return () => ipcRenderer.removeListener('workspace:detached-waiting-changed', handler)
    },
    /** T0761: main window — bring the detached window of `workspaceId` to the front and select tab `terminalId` there. */
    focusDetachedTerminal: (workspaceId: string, terminalId: string) =>
      ipcRenderer.invoke('workspace:focus-detached-terminal', workspaceId, terminalId),
    /** T0761: detached window — main asks it to select tab `terminalId` (a click in the parent's list). */
    onFocusTerminal: (callback: (terminalId: string) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, terminalId: string) => callback(terminalId)
      ipcRenderer.on('workspace:focus-terminal', handler)
      return () => ipcRenderer.removeListener('workspace:focus-terminal', handler)
    },
    /** T0530 (BUG-133): from a detached window — its parent main window comes to the front and opens Settings. */
    openSettingsInParent: () => ipcRenderer.invoke('workspace:open-settings-in-parent'),
    /** T0530: main window — main asks it to open Settings for one of its detached windows. */
    onOpenSettingsRequested: (callback: () => void) => {
      const handler = () => callback()
      ipcRenderer.on('app:open-settings', handler)
      return () => ipcRenderer.removeListener('app:open-settings', handler)
    },
    moveToWindow: (sourceWindowId: string, targetWindowId: string, workspaceId: string, insertIndex: number) =>
      ipcRenderer.invoke('workspace:move-to-window', sourceWindowId, targetWindowId, workspaceId, insertIndex),
    onReload: (callback: (data?: string) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, data?: string) => callback(data)
      ipcRenderer.on('workspace:reload', handler)
      return () => ipcRenderer.removeListener('workspace:reload', handler)
    },
    /** Listen for before-quit flush-save request from main process */
    onFlushSave: (callback: () => Promise<void>) => {
      const handler = async () => {
        await callback()
        ipcRenderer.send('workspace:flush-save-done')
      }
      ipcRenderer.on('workspace:flush-save', handler)
      return () => ipcRenderer.removeListener('workspace:flush-save', handler)
    },
  },
  settings: {
    save: (data: string) => ipcRenderer.invoke('settings:save', data),
    load: () => ipcRenderer.invoke('settings:load'),
    getShellPath: (shell: string) => ipcRenderer.invoke('settings:get-shell-path', shell),
    getLoggingInfo: () =>
      ipcRenderer.invoke('settings:get-logging-info') as Promise<{
        logsDir: string
        currentLogFilePath: string | null
        loggingEnabled: boolean
        logLevel: RendererLogLevel
        crashesDir: string
      }>,
    cleanupLogs: () =>
      ipcRenderer.invoke('settings:cleanup-logs') as Promise<{ deletedCount: number }>,
  },
  dialog: {
    selectFolder: () => ipcRenderer.invoke('dialog:select-folder') as Promise<string[] | null>,
    selectImages: () => ipcRenderer.invoke('dialog:select-images') as Promise<string[]>,
    selectFiles: () => ipcRenderer.invoke('dialog:select-files') as Promise<string[]>,
    // T0436: panel attachments; images come back as data URLs read by main (no path argument).
    selectAttachments: () => ipcRenderer.invoke('dialog:select-attachments') as Promise<{ files: string[]; images: Array<{ path: string; dataUrl: string }> }>,
    confirm: (message: string, title?: string) => ipcRenderer.invoke('dialog:confirm', message, title) as Promise<boolean>,
  },
  // T1057 Worker / Tower alerts (src/lib/worker-alerts.ts): local-only; main reads only a sound path it trusts.
  workerAlert: {
    selectSound: () => ipcRenderer.invoke('worker-alert:select-sound') as Promise<string | null>,
    readSound: (soundPath: string) => ipcRenderer.invoke('worker-alert:read-sound', soundPath) as Promise<
      | { ok: true; mime: string; data: Uint8Array; mtimeMs: number }
      | { ok: false; reason: string }
    >,
    notify: (title: string, body: string) => ipcRenderer.invoke('worker-alert:notify', { title, body }) as Promise<boolean>,
    hasFocusedWindow: () => ipcRenderer.invoke('worker-alert:has-focused-window') as Promise<boolean>,
  },
  image: {
    readAsDataUrl: (filePath: string) => ipcRenderer.invoke('image:read-as-data-url', filePath) as Promise<string>,
  },
  shell: {
    openExternal: (url: string) => ipcRenderer.invoke('shell:open-external', url),
    openPath: (folderPath: string) => ipcRenderer.invoke('shell:open-path', folderPath),
    openInEditor: (folderPath: string, editorType: 'code' | 'code-insiders', customPath?: string) => ipcRenderer.invoke('shell:open-in-editor', folderPath, editorType, customPath),
    // Electron 32+ removed DOM File.path; webUtils is the replacement (BUG-107).
    getPathForFile: (file: File) => webUtils.getPathForFile(file),
  },
  app: {
    openNewInstance: (profileId: string) => ipcRenderer.invoke('app:open-new-instance', profileId),
    getLaunchProfile: () => ipcRenderer.invoke('app:get-launch-profile') as Promise<string | null>,
    getWindowId: () => ipcRenderer.invoke('app:get-window-id') as Promise<string | null>,
    getWindowProfile: () => ipcRenderer.invoke('app:get-window-profile') as Promise<string | null>,
    getUserDataPath: () => ipcRenderer.invoke('app:get-user-data-path') as Promise<string>,
    getWindowIndex: () => ipcRenderer.invoke('app:get-window-index') as Promise<number>,
    newWindow: () => ipcRenderer.invoke('app:new-window') as Promise<string>,
    restart: () => ipcRenderer.invoke('app:restart') as Promise<boolean>,
    setDockBadge: (count: number) => ipcRenderer.invoke('app:set-dock-badge', count),
  },
  // T0863 / BUG-212 (D287): main checks GitHub (once at startup, or Help › Check for Updates…); windows never do.
  update: {
    claimStartupResult: () => ipcRenderer.invoke('update:claim-startup-result'),
    onManualResult: (callback: (outcome: unknown) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, outcome: unknown) => callback(outcome)
      ipcRenderer.on('update:manual-result', handler)
      return () => ipcRenderer.removeListener('update:manual-result', handler)
    },
    getVersion: () => ipcRenderer.invoke('update:get-version')
  },
  clipboard: {
    saveImage: () => ipcRenderer.invoke('clipboard:saveImage'),
    // T0436: clipboard image as a data URL (null when the clipboard has no image).
    readImageDataUrl: () => ipcRenderer.invoke('clipboard:read-image-data-url') as Promise<string | null>,
    // T0893 / BUG-216: whether the clipboard offers an image (MIME types only; the image is not read).
    hasImage: () => ipcRenderer.invoke('clipboard:has-image') as Promise<boolean>,
    // T0522: paths of Finder-copied items (macOS); [] when none / other platforms.
    readFilePaths: () => ipcRenderer.invoke('clipboard:read-file-paths') as Promise<string[]>,
    writeImage: (filePath: string) => ipcRenderer.invoke('clipboard:writeImage', filePath),
  },
  // PLAN-038 U2 / T0833: upload a remote window's attachments to its host (electron/upload-client.ts;
  // renderer driver src/lib/remote-upload.ts). Local main only; main routes to the window's profile.
  upload: {
    prepare: (sessionKey: string, sources: RemoteUploadSourceDescriptor[]) => ipcRenderer.invoke('upload-client:prepare', sessionKey, sources),
    begin: (transferId: string) => ipcRenderer.invoke('upload-client:begin', transferId),
    chunk: (transferId: string, offset: number, data: Uint8Array) => ipcRenderer.invoke('upload-client:chunk', transferId, offset, data),
    finish: (transferId: string) => ipcRenderer.invoke('upload-client:finish', transferId),
    run: (transferId: string) => ipcRenderer.invoke('upload-client:run', transferId),
    abort: (id: string) => ipcRenderer.invoke('upload-client:abort', id),
    onProgress: (callback: (event: RemoteUploadProgressEvent) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, progress: RemoteUploadProgressEvent) => callback(progress)
      ipcRenderer.on('upload-client:progress', handler)
      return () => ipcRenderer.removeListener('upload-client:progress', handler)
    },
  } satisfies RemoteUploadApi,
  claude: {
    startSession: (sessionId: string, options: { cwd: string; prompt?: string; permissionMode?: string; model?: string; effort?: string; useWorktree?: boolean; worktreePath?: string; worktreeBranch?: string; autoCompactWindow?: number; agentPreset?: string; codexSandboxMode?: string; codexApprovalPolicy?: string }) =>
      ipcRenderer.invoke('claude:start-session', sessionId, options),
    sendMessage: (sessionId: string, prompt: string, images?: string[]) =>
      ipcRenderer.invoke('claude:send-message', sessionId, prompt, images),
    stopSession: (sessionId: string) =>
      ipcRenderer.invoke('claude:stop-session', sessionId),
    // T0814: closing the tab (closeTerminalNow). A bat-server before T0814 rejects with
    // `No handler for channel: claude:dispose-session`; the store then falls back to stopSession.
    disposeSession: (sessionId: string) =>
      ipcRenderer.invoke('claude:dispose-session', sessionId) as Promise<boolean | undefined>,
    abortSession: (sessionId: string) =>
      ipcRenderer.invoke('claude:abort-session', sessionId),
    onMessage: (callback: (sessionId: string, message: unknown) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, message: unknown) => callback(sessionId, message)
      ipcRenderer.on('claude:message', handler)
      return () => ipcRenderer.removeListener('claude:message', handler)
    },
    onToolUse: (callback: (sessionId: string, toolCall: unknown) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, toolCall: unknown) => callback(sessionId, toolCall)
      ipcRenderer.on('claude:tool-use', handler)
      return () => ipcRenderer.removeListener('claude:tool-use', handler)
    },
    onToolResult: (callback: (sessionId: string, result: unknown) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, result: unknown) => callback(sessionId, result)
      ipcRenderer.on('claude:tool-result', handler)
      return () => ipcRenderer.removeListener('claude:tool-result', handler)
    },
    onResult: (callback: (sessionId: string, result: unknown) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, result: unknown) => callback(sessionId, result)
      ipcRenderer.on('claude:result', handler)
      return () => ipcRenderer.removeListener('claude:result', handler)
    },
    onTurnEnd: (callback: (sessionId: string, payload: { reason: 'completed' | 'error' | 'aborted'; error?: string }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, payload: { reason: 'completed' | 'error' | 'aborted'; error?: string }) => callback(sessionId, payload)
      ipcRenderer.on('claude:turn-end', handler)
      return () => ipcRenderer.removeListener('claude:turn-end', handler)
    },
    onError: (callback: (sessionId: string, error: string) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, error: string) => callback(sessionId, error)
      ipcRenderer.on('claude:error', handler)
      return () => ipcRenderer.removeListener('claude:error', handler)
    },
    onStream: (callback: (sessionId: string, data: unknown) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, data: unknown) => callback(sessionId, data)
      ipcRenderer.on('claude:stream', handler)
      return () => ipcRenderer.removeListener('claude:stream', handler)
    },
    onStatus: (callback: (sessionId: string, meta: unknown) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, meta: unknown) => callback(sessionId, meta)
      ipcRenderer.on('claude:status', handler)
      return () => ipcRenderer.removeListener('claude:status', handler)
    },
    onModeChange: (callback: (sessionId: string, mode: string) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, mode: string) => callback(sessionId, mode)
      ipcRenderer.on('claude:modeChange', handler)
      return () => ipcRenderer.removeListener('claude:modeChange', handler)
    },
    setPermissionMode: (sessionId: string, mode: string) =>
      ipcRenderer.invoke('claude:set-permission-mode', sessionId, mode),
    setCodexSandboxMode: (sessionId: string, mode: 'read-only' | 'workspace-write' | 'danger-full-access') =>
      ipcRenderer.invoke('claude:set-codex-sandbox-mode', sessionId, mode),
    setCodexApprovalPolicy: (sessionId: string, policy: 'untrusted' | 'on-request' | 'never') =>
      ipcRenderer.invoke('claude:set-codex-approval-policy', sessionId, policy),
    setModel: (sessionId: string, model: string, autoCompactWindow?: number) =>
      ipcRenderer.invoke('claude:set-model', sessionId, model, autoCompactWindow),
    setEffort: (sessionId: string, effort: string) =>
      ipcRenderer.invoke('claude:set-effort', sessionId, effort),
    resetSession: (sessionId: string) =>
      ipcRenderer.invoke('claude:reset-session', sessionId),
    getSupportedModels: (sessionId: string) =>
      ipcRenderer.invoke('claude:get-supported-models', sessionId),
    getAccountInfo: (sessionId: string) =>
      ipcRenderer.invoke('claude:get-account-info', sessionId) as Promise<{ email?: string; organization?: string; subscriptionType?: string } | null>,
    getSupportedCommands: (sessionId: string) =>
      ipcRenderer.invoke('claude:get-supported-commands', sessionId) as Promise<{ name: string; description: string; argumentHint: string }[]>,
    getSupportedAgents: (sessionId: string) =>
      ipcRenderer.invoke('claude:get-supported-agents', sessionId) as Promise<{ name: string; description: string; model?: string }[]>,
    getWorktreeStatus: (sessionId: string) =>
      ipcRenderer.invoke('claude:get-worktree-status', sessionId) as Promise<{ diff: string; branchName: string; worktreePath: string; sourceBranch: string } | null>,
    cleanupWorktree: (sessionId: string, deleteBranch: boolean) =>
      ipcRenderer.invoke('claude:cleanup-worktree', sessionId, deleteBranch) as Promise<boolean>,
    scanSkills: (cwd: string) =>
      ipcRenderer.invoke('claude:scan-skills', cwd) as Promise<{ name: string; description: string; scope: 'project' | 'global' }[]>,
    scanStarCommands: () =>
      ipcRenderer.invoke('claude:scan-star-commands') as Promise<{ name: string; description: string; prefix: 'ct' | 'gsd' }[]>,
    getStatuslineExtras: () =>
      ipcRenderer.invoke('claude:get-statusline-extras') as Promise<{
        accountLabel?: string; planLabel?: string
        memsync?: { status: string; queueSize: number; age: string }
        rateLimits?: { five_hour?: { used_percentage: number; resets_at: number }; seven_day?: { used_percentage: number; resets_at: number } }
      }>,
    getSessionMeta: (sessionId: string) =>
      ipcRenderer.invoke('claude:get-session-meta', sessionId) as Promise<Record<string, unknown> | null>,
    getContextUsage: (sessionId: string) =>
      ipcRenderer.invoke('claude:get-context-usage', sessionId) as Promise<{
        categories: { name: string; tokens: number; color: string; isDeferred?: boolean }[]
        totalTokens: number
        maxTokens: number
        percentage: number
        model: string
        memoryFiles?: { path: string; type: string; tokens: number }[]
        mcpTools?: { name: string; serverName: string; tokens: number; isLoaded?: boolean }[]
      } | null>,
    getCliPath: () =>
      ipcRenderer.invoke('claude:get-cli-path') as Promise<string>,
    // PLAN-027 #1 (T0230): probe embedded + system claude binaries for the
    // runtime selector UI (T0232 / #3). Pass `customPath` to override auto-detection.
    detectRuntime: (customPath?: string) =>
      ipcRenderer.invoke('claude:detectRuntime', customPath) as Promise<{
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
      }>,
    authStatus: () =>
      ipcRenderer.invoke('claude:auth-status') as Promise<{ loggedIn: boolean; email?: string; subscriptionType?: string; authMethod?: string } | null>,
    authLogin: () =>
      ipcRenderer.invoke('claude:auth-login') as Promise<{ success: boolean; error?: string }>,
    authLogout: () =>
      ipcRenderer.invoke('claude:auth-logout') as Promise<{ success: boolean; error?: string }>,
    accountList: () =>
      ipcRenderer.invoke('claude:account-list') as Promise<{ accounts: { id: string; email: string; subscriptionType?: string; isDefault: boolean; createdAt: number }[]; activeAccountId: string | null; switchWarningShown: boolean }>,
    accountImportCurrent: () =>
      ipcRenderer.invoke('claude:account-import-current') as Promise<{ id: string; email: string; subscriptionType?: string } | null>,
    accountSwitch: (accountId: string) =>
      ipcRenderer.invoke('claude:account-switch', accountId) as Promise<boolean>,
    resolvePermission: (sessionId: string, toolUseId: string, result: { behavior: string; updatedInput?: Record<string, unknown>; updatedPermissions?: unknown[]; message?: string; dontAskAgain?: boolean }) =>
      ipcRenderer.invoke('claude:resolve-permission', sessionId, toolUseId, result),
    resolveAskUser: (sessionId: string, toolUseId: string, answers: Record<string, string>) =>
      ipcRenderer.invoke('claude:resolve-ask-user', sessionId, toolUseId, answers),
    listSessions: (cwd: string, agentPreset?: string) =>
      ipcRenderer.invoke('claude:list-sessions', cwd, agentPreset),
    // T0718: argument 4 (`retiredApiVersion`, formerly 'v1' | 'v2') is ignored by main; kept for the positions
    resumeSession: (sessionId: string, sdkSessionId: string, cwd: string, model?: string, retiredApiVersion?: undefined, useWorktree?: boolean, worktreePath?: string, worktreeBranch?: string, agentPreset?: string, codexSandboxMode?: 'read-only' | 'workspace-write' | 'danger-full-access', codexApprovalPolicy?: 'untrusted' | 'on-request' | 'never', permissionMode?: string, effort?: string) =>
      ipcRenderer.invoke('claude:resume-session', sessionId, sdkSessionId, cwd, model, retiredApiVersion, useWorktree, worktreePath, worktreeBranch, agentPreset, codexSandboxMode, codexApprovalPolicy, permissionMode, effort),
    forkSession: (sessionId: string) =>
      ipcRenderer.invoke('claude:fork-session', sessionId) as Promise<{ newSdkSessionId: string } | null>,
    rewindToPrompt: (sessionId: string, promptIndex: number) =>
      ipcRenderer.invoke('claude:rewind-to-prompt', sessionId, promptIndex) as Promise<{ newSdkSessionId: string; removedPromptCount: number } | { error: string }>,
    stopTask: (sessionId: string, taskId: string) =>
      ipcRenderer.invoke('claude:stop-task', sessionId, taskId) as Promise<boolean>,
    // T0769 / BUG-192: messages that wait for the open query to end (background Agent running)
    cancelQueuedMessage: (sessionId: string, queuedId: string) =>
      ipcRenderer.invoke('claude:cancel-queued-message', sessionId, queuedId) as Promise<{ cancelled: boolean; idle: boolean } | undefined>,
    onQueuedMessages: (callback: (sessionId: string, items: Array<{ id: string; messageId?: string; content: string }>) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, items: Array<{ id: string; messageId?: string; content: string }>) => callback(sessionId, items)
      ipcRenderer.on('claude:queued-messages', handler)
      return () => ipcRenderer.removeListener('claude:queued-messages', handler)
    },
    restSession: (sessionId: string) =>
      ipcRenderer.invoke('claude:rest-session', sessionId) as Promise<boolean>,
    wakeSession: (sessionId: string) =>
      ipcRenderer.invoke('claude:wake-session', sessionId) as Promise<boolean>,
    isResting: (sessionId: string) =>
      ipcRenderer.invoke('claude:is-resting', sessionId) as Promise<boolean>,
    fetchSubagentMessages: (sessionId: string, agentToolUseId: string) =>
      ipcRenderer.invoke('claude:fetch-subagent-messages', sessionId, agentToolUseId) as Promise<unknown[]>,
    archiveMessages: (sessionId: string, messages: unknown[]) =>
      ipcRenderer.invoke('claude:archive-messages', sessionId, messages) as Promise<boolean>,
    loadArchived: (sessionId: string, offset: number, limit: number) =>
      ipcRenderer.invoke('claude:load-archived', sessionId, offset, limit) as Promise<{ messages: unknown[]; total: number; hasMore: boolean }>,
    clearArchive: (sessionId: string) =>
      ipcRenderer.invoke('claude:clear-archive', sessionId) as Promise<boolean>,
    onHistory: (callback: (sessionId: string, items: unknown[]) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, items: unknown[]) => callback(sessionId, items)
      ipcRenderer.on('claude:history', handler)
      return () => ipcRenderer.removeListener('claude:history', handler)
    },
    onPermissionRequest: (callback: (sessionId: string, data: unknown) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, data: unknown) => callback(sessionId, data)
      ipcRenderer.on('claude:permission-request', handler)
      return () => ipcRenderer.removeListener('claude:permission-request', handler)
    },
    onAskUser: (callback: (sessionId: string, data: unknown) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, data: unknown) => callback(sessionId, data)
      ipcRenderer.on('claude:ask-user', handler)
      return () => ipcRenderer.removeListener('claude:ask-user', handler)
    },
    onAskUserResolved: (callback: (sessionId: string, toolUseId: string) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, toolUseId: string) => callback(sessionId, toolUseId)
      ipcRenderer.on('claude:ask-user-resolved', handler)
      return () => ipcRenderer.removeListener('claude:ask-user-resolved', handler)
    },
    onPermissionResolved: (callback: (sessionId: string, toolUseId: string) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, toolUseId: string) => callback(sessionId, toolUseId)
      ipcRenderer.on('claude:permission-resolved', handler)
      return () => ipcRenderer.removeListener('claude:permission-resolved', handler)
    },
    onSessionReset: (callback: (sessionId: string) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string) => callback(sessionId)
      ipcRenderer.on('claude:session-reset', handler)
      return () => ipcRenderer.removeListener('claude:session-reset', handler)
    },
    onRateLimit: (callback: (sessionId: string, info: { rateLimitType: string; resetsAt: number; utilization: number | null; isUsingOverage: boolean }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, info: { rateLimitType: string; resetsAt: number; utilization: number | null; isUsingOverage: boolean }) => callback(sessionId, info)
      ipcRenderer.on('claude:rate-limit', handler)
      return () => ipcRenderer.removeListener('claude:rate-limit', handler)
    },
    onWorktreeInfo: (callback: (sessionId: string, info: { branchName: string; worktreePath: string; sourceBranch: string; gitRoot?: string } | null) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, info: { branchName: string; worktreePath: string; sourceBranch: string; gitRoot?: string } | null) => callback(sessionId, info)
      ipcRenderer.on('claude:worktree-info', handler)
      return () => ipcRenderer.removeListener('claude:worktree-info', handler)
    },
    onPromptSuggestion: (callback: (sessionId: string, suggestion: string) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, sessionId: string, suggestion: string) => callback(sessionId, suggestion)
      ipcRenderer.on('claude:prompt-suggestion', handler)
      return () => ipcRenderer.removeListener('claude:prompt-suggestion', handler)
    },
    // PLAN-027 #2 (T0231) — runtime routing events. UI (T0232 / #3) subscribes
    // to surface a toast when spawn fell back to embedded or chose a stale
    // system claude. Events are deduplicated per session in the main process.
    onRuntimeDegraded: (callback: (event: {
      sessionId: string
      reason: 'system-not-found' | 'system-unhealthy' | 'system-too-old' | 'unsafe-custom-path' | 'detect-threw'
      detail?: string
    }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, payload: {
        sessionId: string
        reason: 'system-not-found' | 'system-unhealthy' | 'system-too-old' | 'unsafe-custom-path' | 'detect-threw'
        detail?: string
      }) => callback(payload)
      ipcRenderer.on('claude:runtime-degraded', handler)
      return () => ipcRenderer.removeListener('claude:runtime-degraded', handler)
    },
    onRuntimeWarning: (callback: (event: {
      sessionId: string
      version: string
      message: string
    }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, payload: {
        sessionId: string
        version: string
        message: string
      }) => callback(payload)
      ipcRenderer.on('claude:runtime-warning', handler)
      return () => ipcRenderer.removeListener('claude:runtime-warning', handler)
    },
  },
  worktree: {
    create: (sessionId: string, cwd: string) =>
      ipcRenderer.invoke('worktree:create', sessionId, cwd) as Promise<{ success: boolean; worktreePath?: string; branchName?: string; gitRoot?: string; sourceBranch?: string; error?: string }>,
    remove: (sessionId: string, deleteBranch: boolean) =>
      ipcRenderer.invoke('worktree:remove', sessionId, deleteBranch) as Promise<{ success: boolean; error?: string }>,
    status: (sessionId: string) =>
      ipcRenderer.invoke('worktree:status', sessionId) as Promise<{ diff: string; branchName: string; worktreePath: string; sourceBranch: string } | null>,
    rehydrate: (sessionId: string, cwd: string, worktreePath: string, branchName: string) =>
      ipcRenderer.invoke('worktree:rehydrate', sessionId, cwd, worktreePath, branchName) as Promise<{ success: boolean }>,
  },
  github: {
    checkCli: (customPath?: string) => ipcRenderer.invoke('github:check-cli', customPath) as Promise<{ installed: boolean; authenticated: boolean; path?: string; source?: 'custom' | 'path' | 'common-location' | 'where'; attemptedPaths?: string[]; error?: string }>,
    listPRs: (cwd: string) => ipcRenderer.invoke('github:pr-list', cwd),
    listIssues: (cwd: string) => ipcRenderer.invoke('github:issue-list', cwd),
    viewPR: (cwd: string, number: number) => ipcRenderer.invoke('github:pr-view', cwd, number),
    viewIssue: (cwd: string, number: number) => ipcRenderer.invoke('github:issue-view', cwd, number),
    commentPR: (cwd: string, number: number, body: string) => ipcRenderer.invoke('github:pr-comment', cwd, number, body) as Promise<{ success: true } | { error: string }>,
    commentIssue: (cwd: string, number: number, body: string) => ipcRenderer.invoke('github:issue-comment', cwd, number, body) as Promise<{ success: true } | { error: string }>,
  },
  git: {
    getGithubUrl: (folderPath: string) => ipcRenderer.invoke('git:get-github-url', folderPath) as Promise<string | null>,
    getBranch: (cwd: string) => ipcRenderer.invoke('git:branch', cwd) as Promise<string | null>,
    getLog: (cwd: string, count?: number) => ipcRenderer.invoke('git:log', cwd, count) as Promise<{ hash: string; author: string; date: string; message: string }[]>,
    getDiff: (cwd: string, commitHash?: string, filePath?: string) => ipcRenderer.invoke('git:diff', cwd, commitHash, filePath) as Promise<string>,
    getDiffFiles: (cwd: string, commitHash?: string) => ipcRenderer.invoke('git:diff-files', cwd, commitHash) as Promise<{ status: string; file: string }[]>,
    getStatus: (cwd: string) => ipcRenderer.invoke('git:status', cwd) as Promise<{ status: string; file: string }[]>,
    getRoot: (cwd: string) => ipcRenderer.invoke('git:getRoot', cwd) as Promise<string | null>,
  },
  // Phase 3 Tα1 scaffold (T0155) — simple-git backed channels for the new Git Graph panel
  gitScaffold: {
    healthCheck: (cwd: string) =>
      ipcRenderer.invoke('git-scaffold:healthCheck', cwd) as Promise<{
        ok: boolean
        isRepo: boolean
        gitRoot: string | null
        error?: string
      }>,
    getRepoInfo: (cwd: string) =>
      ipcRenderer.invoke('git-scaffold:getRepoInfo', cwd) as Promise<{
        ok: boolean
        head: string | null
        branch: string | null
        detached: boolean
        remotes: Array<{ name: string; url: string }>
        gitRoot: string | null
        error?: string
      }>,
    listCommits: (cwd: string, options?: { limit?: number; offset?: number }) =>
      ipcRenderer.invoke('git-scaffold:listCommits', cwd, options) as Promise<{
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
      }>,
  },
  fs: {
    // PLAN-023 階段 3: promote raw IPC entries to FileEntry (with pathKey) at the boundary
    // so all renderer consumers can compare via `a.pathKey === b.pathKey` without re-normalizing.
    readdir: async (dirPath: string): Promise<FileEntry[]> => {
      const raw = (await ipcRenderer.invoke('fs:readdir', dirPath)) as RawFileEntry[]
      return withPathKeys(raw)
    },
    readFile: (filePath: string) => ipcRenderer.invoke('fs:readFile', filePath) as Promise<{ content?: string; error?: string; size?: number }>,
    stat: (filePath: string) => ipcRenderer.invoke('fs:stat', filePath) as Promise<{ mtimeMs: number; size: number } | null>,
    search: async (dirPath: string, query: string): Promise<FileEntry[]> => {
      const raw = (await ipcRenderer.invoke('fs:search', dirPath, query)) as RawFileEntry[]
      return withPathKeys(raw)
    },
    // T0916: `options` ({ recreate: true }) only when given, so other callers send exactly what they did
    watch: (dirPath: string, options?: { recreate?: boolean }) => (options === undefined
      ? ipcRenderer.invoke('fs:watch', dirPath)
      : ipcRenderer.invoke('fs:watch', dirPath, options)) as Promise<boolean>,
    unwatch: (dirPath: string) => ipcRenderer.invoke('fs:unwatch', dirPath) as Promise<boolean>,
    resetWatch: (dirPath: string) => ipcRenderer.invoke('fs:reset-watch', dirPath) as Promise<boolean>,
    onChanged: (callback: (dirPath: string) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, dirPath: string) => callback(dirPath)
      ipcRenderer.on('fs:changed', handler)
      return () => ipcRenderer.removeListener('fs:changed', handler)
    },
  },
  profile: {
    list: () => ipcRenderer.invoke('profile:list') as Promise<{ profiles: { id: string; name: string; type: 'local' | 'remote'; remoteHost?: string; remotePort?: number; remoteToken?: string; remoteProfileId?: string; remoteFingerprint?: string; createdAt: number; updatedAt: number; targetOS?: 'local' | 'wsl-linux' | 'docker-linux' | 'ssh-linux' | 'ssh-darwin'; wslDistro?: string; dockerContainer?: string; dockerHost?: string; sshHost?: string; sshUser?: string; sshPort?: number; sshKeyPath?: string; useSshTunnel?: boolean; tunnelLocalPort?: number }[]; activeProfileIds: string[] }>,
    // Local-only profile list — returns THIS machine's profiles even when
    // connected to a remote host (where profile:list would return the remote's
    // profiles). Used to resolve window identity / local aliases.
    listLocal: () => ipcRenderer.invoke('profile:list-local') as Promise<{ profiles: { id: string; name: string; type: 'local' | 'remote'; remoteHost?: string; remotePort?: number; remoteToken?: string; remoteProfileId?: string; remoteFingerprint?: string; createdAt: number; updatedAt: number; targetOS?: 'local' | 'wsl-linux' | 'docker-linux' | 'ssh-linux' | 'ssh-darwin'; wslDistro?: string; dockerContainer?: string; dockerHost?: string; sshHost?: string; sshUser?: string; sshPort?: number; sshKeyPath?: string; useSshTunnel?: boolean; tunnelLocalPort?: number }[]; activeProfileIds: string[] }>,
    create: (name: string, options?: { type?: 'local' | 'remote'; remoteHost?: string; remotePort?: number; remoteToken?: string; remoteProfileId?: string; remoteFingerprint?: string }) =>
      ipcRenderer.invoke('profile:create', name, options) as Promise<{ id: string; name: string; type: 'local' | 'remote'; createdAt: number; updatedAt: number }>,
    save: (profileId: string) => ipcRenderer.invoke('profile:save', profileId) as Promise<boolean>,
    load: (profileId: string) => ipcRenderer.invoke('profile:load', profileId) as Promise<unknown>,
    delete: (profileId: string) => ipcRenderer.invoke('profile:delete', profileId) as Promise<boolean>,
    rename: (profileId: string, newName: string) => ipcRenderer.invoke('profile:rename', profileId, newName) as Promise<boolean>,
    update: (profileId: string, updates: { remoteHost?: string; remotePort?: number; remoteToken?: string; remoteProfileId?: string; remoteFingerprint?: string; targetOS?: 'local' | 'wsl-linux' | 'docker-linux' | 'ssh-linux' | 'ssh-darwin'; wslDistro?: string; dockerContainer?: string; dockerHost?: string; dockerMounts?: Array<{ host: string; container: string }>; sshHost?: string; sshUser?: string; sshPort?: number; sshKeyPath?: string; useSshTunnel?: boolean; tunnelLocalPort?: number; wslKeepAlive?: boolean }) => ipcRenderer.invoke('profile:update', profileId, updates) as Promise<boolean>,
    duplicate: (profileId: string, newName: string) => ipcRenderer.invoke('profile:duplicate', profileId, newName) as Promise<{ id: string; name: string; createdAt: number; updatedAt: number } | null>,
    get: (profileId: string) => ipcRenderer.invoke('profile:get', profileId) as Promise<{ id: string; name: string; type: 'local' | 'remote'; remoteHost?: string; remotePort?: number; remoteToken?: string; remoteProfileId?: string; remoteFingerprint?: string; createdAt: number; updatedAt: number; targetOS?: 'local' | 'wsl-linux' | 'docker-linux' | 'ssh-linux' | 'ssh-darwin'; wslDistro?: string; dockerContainer?: string; dockerHost?: string; sshHost?: string; sshUser?: string; sshPort?: number; sshKeyPath?: string; useSshTunnel?: boolean; tunnelLocalPort?: number } | null>,
    getActiveIds: () => ipcRenderer.invoke('profile:get-active-ids') as Promise<string[]>,
    activate: (profileId: string) => ipcRenderer.invoke('profile:activate', profileId) as Promise<void>,
    deactivate: (profileId: string) => ipcRenderer.invoke('profile:deactivate', profileId) as Promise<void>,
  },
  wsl: {
    list: () => ipcRenderer.invoke('wsl:list') as Promise<{ distros: { name: string; version: 1 | 2; state: 'Running' | 'Stopped' }[]; default: string | null }>,
    systemdEnabled: (distro: string) => ipcRenderer.invoke('wsl:systemd-enabled', distro) as Promise<boolean>,
    // T0383 / BUG-089: actual (`wslinfo`) + declared (`.wslconfig`) networking mode.
    // T0839: `consomme` = current name of `virtioproxy` (T0838).
    detectNetworkMode: (distro: string) => ipcRenderer.invoke('wsl:detect-network-mode', distro) as Promise<{
      actual: 'mirrored' | 'nat' | 'virtioproxy' | 'consomme' | 'none' | 'unknown'
      declared: 'mirrored' | 'nat' | 'virtioproxy' | 'consomme' | 'none' | 'unknown' | null
      mirroredSupported: boolean | null
    }>,
    // T0839 (PLAN-043 W2): read-only facts for buildWslEnvPlan (src/components/setup-wizard/wsl-env-plan.ts).
    // T0840: `operationId` makes it abortable (setup wizard step abort); without it the call is as before.
    detectFacts: (distro?: string, options?: { operationId?: string }) =>
      (options === undefined
        ? ipcRenderer.invoke('wsl:detect-facts', distro)
        : ipcRenderer.invoke('wsl:detect-facts', distro, options)) as Promise<import('../src/components/setup-wizard/wsl-env-plan').WslFacts>,
    // T0840 (PLAN-043 W3): apply one consented environment fix (electron/wsl-env-apply.ts).
    applyEnvItem: (distro: string, item: import('../src/components/setup-wizard/wsl-env-plan').WslEnvApplyItemId, options?: { operationId?: string }) =>
      ipcRenderer.invoke('wsl:apply-env-item', distro, item, options) as Promise<import('../src/components/setup-wizard/wsl-env-plan').WslEnvApplyResult>,
    // T0841 (PLAN-043 W4, P-5): `.wslconfig` networkingMode=mirrored + `wsl --shutdown` + verify (electron/wsl-env-apply.ts).
    applyNetworkMirrored: (distro: string, options?: { operationId?: string }) =>
      ipcRenderer.invoke('wsl:apply-network-mirrored', distro, options) as Promise<import('../src/components/setup-wizard/wsl-env-plan').WslEnvApplyResult>,
    // T0840: systemd is PID 1 in the distro right now (wsl-systemd-check verification).
    systemdRunning: (distro: string) => ipcRenderer.invoke('wsl:systemd-running', distro) as Promise<boolean>,
    resolveHome: (distro: string) => ipcRenderer.invoke('wsl:resolve-home', distro) as Promise<string>,
    // T0554 / BUG-141: `keepPrevious` keeps the replaced install at `<root>.bat-old`
    // (`previous: 'kept'`) for restoreBundle (cancel) / discardPreviousBundle (finished).
    installBundle: (distro: string, tarballPath: string, installPath: string, options?: { keepPrevious?: boolean; operationId?: string }) =>
      ipcRenderer.invoke('wsl:install-bundle', distro, tarballPath, installPath, options) as Promise<{ ok: true; previous?: 'kept' | 'none' | 'unmanaged' } | { ok: false; error: string; aborted?: true }>,
    uninstallBundle: (distro: string, installPath: string) =>
      ipcRenderer.invoke('wsl:uninstall-bundle', distro, installPath) as Promise<{ ok: true } | { ok: false; error: string }>,
    restoreBundle: (distro: string, installPath: string) =>
      ipcRenderer.invoke('wsl:restore-bundle', distro, installPath) as Promise<{ ok: true; outcome: 'restored' | 'missing' } | { ok: false; error: string }>,
    discardPreviousBundle: (distro: string, installPath: string) =>
      ipcRenderer.invoke('wsl:discard-previous-bundle', distro, installPath) as Promise<{ ok: true } | { ok: false; error: string }>,
    // T0304 / BUG-069: setup-wizard step delegates fingerprint fetch to main
    // process so renderer never needs Node builtins. T0381 / BUG-090: TLS
    // handshake with a 5s timeout; failures carry an errorCode.
    // T0387 / BUG-093: optional host (SSH wizard: tunnel local end / direct remote host).
    fetchFingerprint: (port: number, host?: string) =>
      ipcRenderer.invoke('wsl:fetch-fingerprint', port, host) as Promise<
        | { ok: true; fingerprint: string }
        | { ok: false; errorCode: 'fingerprint-invalid-port' | 'fingerprint-invalid-host' | 'fingerprint-timeout' | 'fingerprint-unreachable' | 'fingerprint-handshake-failed'; error: string }
      >,
    // T0382 / BUG-091: Windows-side port probe for the WSL bat-server; never
    // returns the host RemoteServer port. preferredPort is validated as-is.
    // T0552 / BUG-138: `existing` names the unit the wizard will rewrite, so
    // an upgrade keeps that unit's port (main stops the old server to probe it).
    pickServerPort: (preferredPort?: number, existing?: { distro: string; unitPath: string; serviceName: string }) =>
      ipcRenderer.invoke('wsl:pick-server-port', preferredPort, existing) as Promise<
        | { ok: true; port: number; reusedExistingPort?: boolean }
        | { ok: false; errorCode: 'wsl-port-in-use' | 'wsl-port-invalid'; error: string }
      >,
    // T0384 / BUG-092: hold a long-lived `wsl.exe` so WSL does not idle-stop
    // the distro during the wizard; release on rollback (profiles keep theirs).
    keepAlive: (distro: string) =>
      ipcRenderer.invoke('wsl:keep-alive', distro) as Promise<{ ok: true } | { ok: false; error: string }>,
    releaseKeepAlive: (distro: string) =>
      ipcRenderer.invoke('wsl:release-keep-alive', distro) as Promise<{ ok: true }>,
  },
  docker: {
    status: () => ipcRenderer.invoke('docker:status') as Promise<{ available: boolean; version?: string; error?: string }>,
    listContainers: () => ipcRenderer.invoke('docker:list-containers') as Promise<Array<{ id: string; name: string; image: string; state: string; status: string }>>,
    inspectContainer: (name: string) =>
      ipcRenderer.invoke('docker:inspect-container', name) as Promise<{
        id: string
        name: string
        image: string
        state: { status: string; running: boolean; health: string }
        mounts: Array<{ source: string; destination: string }>
        ports: string[]
      }>,
    validateMounts: (mounts: Array<{ host: string; container: string }>) =>
      ipcRenderer.invoke('docker:validate-mounts', mounts) as Promise<{ ok: boolean; errors: string[] }>,
    startContainer: (name: string, options?: { createIfMissing?: boolean; image?: string; mounts?: Array<{ host: string; container: string }>; port?: number; restartPolicy?: string; dataVolume?: string }) =>
      ipcRenderer.invoke('docker:start-container', name, options) as Promise<{ ok: boolean; error?: string; exposure?: { ok: boolean; exposed: boolean; hostIps: string[]; legacyImage: boolean; error?: string } }>,
    // T0849: the container's bat-server token, read after it is healthy.
    readServerToken: (name: string) =>
      ipcRenderer.invoke('docker:read-server-token', name) as Promise<
        | { ok: true; token: string }
        | { ok: false; errorCode: 'docker-token-unavailable' | 'docker-inspect-failed'; error: string }
      >,
    // T0649 (BUG-156): host port for the container's bat-server; `container` = keep the port it already publishes.
    pickServerPort: (options?: { preferredPort?: number; previousPort?: number; container?: string }) =>
      ipcRenderer.invoke('docker:pick-server-port', options) as Promise<
        | { ok: true; port: number; reusedExistingPort?: boolean }
        | { ok: false; errorCode: 'docker-port-in-use' | 'docker-port-invalid' | 'docker-port-unpublished' | 'docker-inspect-failed'; error: string }
      >,
    stopContainer: (name: string, options?: { remove?: boolean }) =>
      ipcRenderer.invoke('docker:stop-container', name, options) as Promise<{ ok: boolean; error?: string }>,
    removeContainer: (name: string) =>
      ipcRenderer.invoke('docker:remove-container', name) as Promise<{ ok: boolean; error?: string }>,
    restartContainer: (name: string) =>
      ipcRenderer.invoke('docker:restart-container', name) as Promise<{ ok: boolean; error?: string }>,
    getContainerLogs: (name: string, options?: { tail?: number; follow?: boolean }) =>
      ipcRenderer.invoke('docker:get-container-logs', name, options) as Promise<{ ok: boolean; logs?: string; error?: string }>,
    getContainerHealth: (name: string) =>
      ipcRenderer.invoke('docker:get-container-health', name) as Promise<{ ok: boolean; health?: 'healthy' | 'unhealthy' | 'starting' | 'none'; error?: string }>,
    // T0852: only `['rm', '-rf', <bundle install root>]` (install-server-bundle rollback) is allowed.
    execCommand: (name: string, command: string[]) =>
      ipcRenderer.invoke('docker:exec-command', name, command) as Promise<{ ok: true; stdout?: string } | { ok: false; error: string }>,
    // T0852 (PLAN-052 W4a, D283 (c′)): base image + server bundle volume primitives.
    pullImage: (image: string, options?: { operationId?: string; timeoutMs?: number }) =>
      ipcRenderer.invoke('docker:pull-image', image, options) as Promise<DockerPullResult>,
    onPullProgress: (callback: (event: DockerPullProgress & { operationId?: string }) => void) => {
      const handler = (_evt: unknown, event: DockerPullProgress & { operationId?: string }) => callback(event)
      ipcRenderer.on('docker:pull-progress', handler)
      return () => ipcRenderer.removeListener('docker:pull-progress', handler)
    },
    serverArch: () => ipcRenderer.invoke('docker:server-arch') as Promise<DockerServerArchResult>,
    batVolumeNames: (containerName: string) =>
      ipcRenderer.invoke('docker:bat-volume-names', containerName) as Promise<{ ok: true; bundle: string; data: string } | { ok: false; error: string }>,
    createVolume: (name: string, role: BatVolumeRole) =>
      ipcRenderer.invoke('docker:create-volume', name, role) as Promise<DockerCreateVolumeResult>,
    removeVolume: (name: string) =>
      ipcRenderer.invoke('docker:remove-volume', name) as Promise<DockerRemoveVolumeResult>,
    installBundleIntoVolume: (options: { image: string; bundleVolume: string; dataVolume?: string; tarballPath: string; keepPrevious?: boolean; operationId?: string }) =>
      ipcRenderer.invoke('docker:install-bundle-into-volume', options) as Promise<DockerInstallBundleResult>,
    restoreBundleInVolume: (options: { image: string; bundleVolume: string }) =>
      ipcRenderer.invoke('docker:restore-bundle-in-volume', options) as Promise<DockerBundleJobResult<{ outcome: 'restored' | 'missing' }>>,
    discardPreviousBundleInVolume: (options: { image: string; bundleVolume: string }) =>
      ipcRenderer.invoke('docker:discard-previous-bundle-in-volume', options) as Promise<DockerBundleJobResult<Record<never, never>>>,
    probeBundleCompat: (options: { image: string; bundleVolume?: string }) =>
      ipcRenderer.invoke('docker:probe-bundle-compat', options) as Promise<DockerCompatResult>,
    createBatContainer: (name: string, options: { image: string; port: number; bundleVolume: string; dataVolume: string; mounts?: Array<{ host: string; container: string }>; restartPolicy?: 'unless-stopped' | 'always' | 'no' | 'on-failure' }) =>
      ipcRenderer.invoke('docker:create-bat-container', name, options) as Promise<{ ok: true } | { ok: false; error: string }>,
    readServerCertFingerprint: (name: string) =>
      ipcRenderer.invoke('docker:read-server-cert-fingerprint', name) as Promise<DockerCertFingerprintResult>,
    // T0853 (PLAN-052 W4b): U3 baked-bundle check and the upgrade's version check.
    imageBakedBundle: (image: string) =>
      ipcRenderer.invoke('docker:image-baked-bundle', image) as Promise<DockerImageBakedBundleResult>,
    readBundleVersionInVolume: (options: { image: string; bundleVolume: string }) =>
      ipcRenderer.invoke('docker:read-bundle-version-in-volume', options) as Promise<DockerBundleVersionResult>,
  },
  ssh: {
    listHosts: () => ipcRenderer.invoke('ssh:list-hosts') as Promise<string[]>,
    probeAuth: (opts: { sshHost: string; sshUser: string; sshPort?: number; sshKeyPath?: string }) =>
      ipcRenderer.invoke('ssh:probe-auth', opts) as Promise<{
        ok: boolean
        serverPlatform?: 'linux' | 'darwin'
        serverArch?: string
        serverHome?: string
        sshExecPath?: string
        error?: string
        errorCode?: 'no-ssh' | 'permission-denied' | 'host-key' | 'connect-timeout' | 'unknown'
      }>,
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
    }) => ipcRenderer.invoke('ssh:upload-bundle', request) as Promise<{ ok: true; previous?: 'kept' | 'none' | 'unmanaged' } | { ok: false; error: string }>,
    onUploadProgress: (callback: (payload: { uploadId: string; bytesSent: number; totalBytes: number }) => void) => {
      const handler = (_event: unknown, payload: { uploadId: string; bytesSent: number; totalBytes: number }) => callback(payload)
      ipcRenderer.on('ssh:upload-progress', handler)
      return () => ipcRenderer.removeListener('ssh:upload-progress', handler)
    },
    // T0286 — start-server (systemd unit / launchd plist + enable + verify)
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
        // T0554 / BUG-141: back up the unit / plist first and report `previous`.
        backupPrevious?: boolean
      }
    }) => ipcRenderer.invoke('ssh:start-server', request) as Promise<{
      ok: boolean
      method: 'systemd' | 'launchd' | 'failed'
      servicePath: string
      checkOutput?: string
      error?: string
      errorCode?: 'unit-write-failed' | 'enable-failed' | 'start-failed' | 'verify-failed' | 'unknown'
      previous?: { unit: boolean; active: boolean; enabled: boolean }
    }>,
    onStartProgress: (callback: (payload: { startId: string; phase: 'writing-unit' | 'enabling' | 'starting' | 'verifying' }) => void) => {
      const handler = (_event: unknown, payload: { startId: string; phase: 'writing-unit' | 'enabling' | 'starting' | 'verifying' }) => callback(payload)
      ipcRenderer.on('ssh:start-progress', handler)
      return () => ipcRenderer.removeListener('ssh:start-progress', handler)
    },
    // T0426 / BUG-100 — rollback teardown (start-server / install-server-bundle).
    // T0554 / BUG-141: `mode` restores / discards `<installPath>.bat-old`; `action`
    // restores / discards the unit backup start-server made.
    uninstallBundle: (request: { sshHost: string; sshUser: string; sshPort?: number; sshKeyPath?: string; installPath: string; mode?: 'remove' | 'restore-previous' | 'discard-previous'; startService?: 'ssh-linux' | 'ssh-darwin' }) =>
      ipcRenderer.invoke('ssh:uninstall-bundle', request) as Promise<{ ok: true; outcome?: 'restored' | 'missing' } | { ok: false; error: string }>,
    stopServer: (request: { sshHost: string; sshUser: string; sshPort?: number; sshKeyPath?: string; targetOS: 'ssh-linux' | 'ssh-darwin'; serverHome: string; action?: 'stop' | 'restore-previous' | 'discard-backup'; restore?: { enabled: boolean; start: boolean } }) =>
      ipcRenderer.invoke('ssh:stop-server', request) as Promise<{ ok: true } | { ok: false; error: string }>,
    // T0387 / BUG-093 — SSH wizard verification against the remote host.
    openVerifyTunnel: (request: { sessionId: string; sshHost: string; sshUser: string; sshPort?: number; sshKeyPath?: string; remotePort: number }) =>
      ipcRenderer.invoke('ssh:verify-tunnel-open', request) as Promise<
        | { ok: true; localPort: number }
        | { ok: false; errorCode: 'ssh-tunnel-invalid-input' | 'ssh-tunnel-failed'; error: string }
      >,
    closeVerifyTunnel: (sessionId: string) =>
      ipcRenderer.invoke('ssh:verify-tunnel-close', sessionId) as Promise<{ ok: true }>,
    // T0517 (BUG-124): did the SSH server refuse to forward the verify tunnel?
    verifyTunnelStatus: (sessionId: string) =>
      ipcRenderer.invoke('ssh:verify-tunnel-status', sessionId) as Promise<{ forwardingDenied: boolean; detail: string | null }>,
    readServerIdentity: (request: { sshHost: string; sshUser: string; sshPort?: number; sshKeyPath?: string; targetOS: 'ssh-linux' | 'ssh-darwin'; serverHome: string }) =>
      ipcRenderer.invoke('ssh:read-server-identity', request) as Promise<
        | { ok: true; fingerprint: string | null; token: string | null }
        | { ok: false; error: string }
      >,
  },
  // T0830 (PLAN-043): abort a setup-wizard IPC call that carried this operationId
  // (server-bundle:distribute, wsl:install-bundle, wsl-systemd:start-service).
  wizard: {
    abortOperation: (operationId: string) =>
      ipcRenderer.invoke('wizard:abort-operation', operationId) as Promise<{ ok: true; found: boolean }>,
  },
  wslSystemd: {
    writeUnit: (distro: string, unit: { path?: string; content?: string; execStart?: string; description?: string; environment?: Record<string, string> }) =>
      ipcRenderer.invoke('wsl-systemd:write-unit', distro, unit) as Promise<{ ok: true }>,
    enableLinger: (distro: string) =>
      ipcRenderer.invoke('wsl-systemd:enable-linger', distro) as Promise<{ ok: boolean; error?: string }>,
    startService: (distro: string, serviceName: string, options?: { dataDir?: string; timeoutMs?: number; operationId?: string }) =>
      ipcRenderer.invoke('wsl-systemd:start-service', distro, serviceName, options) as Promise<{ ok: true; token: string | null } | { ok: false; error: string; errorCode: 'wsl-port-in-use' | 'wsl-service-start-timeout' | 'wsl-service-start-failed' | 'wsl-service-start-aborted'; token?: string | null }>,
    removeUnit: (distro: string, serviceName: string, options?: { path?: string }) =>
      ipcRenderer.invoke('wsl-systemd:remove-unit', distro, serviceName, options) as Promise<{ ok: true }>,
    // T0554 / BUG-141: previous unit + service state, restored when an upgrade is cancelled.
    snapshotUnit: (distro: string, serviceName: string, options: { path: string }) =>
      ipcRenderer.invoke('wsl-systemd:snapshot-unit', distro, serviceName, options) as Promise<{ ok: true; content: string | null; active: boolean; enabled: boolean } | { ok: false; error: string }>,
    restoreUnit: (distro: string, serviceName: string, options: { path: string; content: string; enabled: boolean; start: boolean }) =>
      ipcRenderer.invoke('wsl-systemd:restore-unit', distro, serviceName, options) as Promise<{ ok: true } | { ok: false; error: string }>,
    restartService: (distro: string, serviceName: string) =>
      ipcRenderer.invoke('wsl-systemd:restart-service', distro, serviceName) as Promise<{ ok: true } | { ok: false; error: string }>,
  },
  remote: {
    startServer: (port?: number, token?: string, bindInterface?: 'localhost' | 'tailscale' | 'all') =>
      ipcRenderer.invoke('remote:start-server', port, token, bindInterface) as Promise<{ port: number; token: string; fingerprint: string; bindInterface: 'localhost' | 'tailscale' | 'all'; host: string } | { error: string }>,
    stopServer: () =>
      ipcRenderer.invoke('remote:stop-server') as Promise<boolean>,
    serverStatus: () =>
      ipcRenderer.invoke('remote:server-status') as Promise<{ running: boolean; port: number | null; bindInterface: 'localhost' | 'tailscale' | 'all'; host: string; fingerprint: string; clients: { label: string; connectedAt: number }[] }>,
    connect: (host: string, port: number, token: string, label?: string, fingerprint?: string) =>
      ipcRenderer.invoke('remote:connect', host, port, token, label, fingerprint) as Promise<{ connected: boolean; fingerprint?: string } | { error: string; errorCode?: string; fingerprint?: string; limit?: number }>,
    disconnect: () =>
      ipcRenderer.invoke('remote:disconnect') as Promise<boolean>,
    clientStatus: () =>
      ipcRenderer.invoke('remote:client-status') as Promise<{ connected: boolean; info: { host: string; port: number; fingerprint: string } | null }>,
    // T0443 (BUG-110): pushed to the windows bound to a remote profile when its connection state changes.
    onClientStatusChanged: (callback: (status: { profileId: string; connected: boolean; state: 'connected' | 'reconnecting' | 'disconnected'; reason: 'no-client' | 'reconnecting' | 'disconnected' | null }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, status: { profileId: string; connected: boolean; state: 'connected' | 'reconnecting' | 'disconnected'; reason: 'no-client' | 'reconnecting' | 'disconnected' | null }) => callback(status)
      ipcRenderer.on('remote:client-status-changed', handler)
      return () => ipcRenderer.removeListener('remote:client-status-changed', handler)
    },
    // T0443: a proxied invoke from this window was refused with REMOTE_NOT_CONNECTED (not run locally).
    onInvokeRefused: (callback: (info: { errorCode: 'REMOTE_NOT_CONNECTED'; profileId: string; reason: 'no-client' | 'reconnecting' | 'disconnected'; channel: string }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: { errorCode: 'REMOTE_NOT_CONNECTED'; profileId: string; reason: 'no-client' | 'reconnecting' | 'disconnected'; channel: string }) => callback(info)
      ipcRenderer.on('remote:invoke-refused', handler)
      return () => ipcRenderer.removeListener('remote:invoke-refused', handler)
    },
    // T0437 (BUG-105): ALWAYS_LOCAL — this window's host form of client paths (local window: unchanged).
    resolveClientPaths: (paths: string[], purpose: ClientPathPurpose) =>
      ipcRenderer.invoke('remote:resolve-client-paths', paths, purpose) as Promise<ResolvedClientPath[]>,
    testConnection: (host: string, port: number, token: string, fingerprint?: string) =>
      ipcRenderer.invoke('remote:test-connection', host, port, token, fingerprint) as Promise<{ ok: boolean; fingerprint?: string; errorCode?: string; error?: string; metadata?: { serverPlatform: 'win32' | 'linux' | 'darwin'; serverArch: 'x64' | 'arm64'; serverEnv?: 'native' | 'wsl' | 'docker' | 'ssh'; wslDistro?: string; dockerMounts?: Array<{ host: string; container: string }>; serverHome?: string; nodeVersion: string; claudeVersion?: string; bundleVersion: string; glibcVersion?: string } | null }>,
    listProfiles: (host: string, port: number, token: string, fingerprint?: string) =>
      ipcRenderer.invoke('remote:list-profiles', host, port, token, fingerprint) as Promise<{ profiles: { id: string; name: string; type: string }[]; activeProfileIds: string[]; fingerprint?: string } | { error: string; errorCode?: string; fingerprint?: string }>,
    // T0513 (BUG-123): ALWAYS local — the Profile dialog's status light (registry entry + live windows per profile).
    profileConnectionStates: () =>
      ipcRenderer.invoke('remote:profile-connection-states') as Promise<Array<{ profileId: string; state: 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | null; windows: number }>>,
    onProfileConnectionsChanged: (callback: () => void) => {
      const handler = () => callback()
      ipcRenderer.on('remote:profile-connections-changed', handler)
      return () => ipcRenderer.removeListener('remote:profile-connections-changed', handler)
    },
    // PLAN-031 T0319 — detect remote server architecture (WSL/Docker/SSH dispatch).
    detectArch: (profileId: string) =>
      ipcRenderer.invoke('remote:detect-arch', profileId) as Promise<
        | { ok: true; arch: 'linux-x64' | 'linux-arm64' | 'darwin-arm64'; rawUname: string }
        | { ok: false; error: string; errorCode: 'unsupported-arch' | 'detect-failed' | 'remote-unreachable' | 'no-state' }
      >,
    // PLAN-031 T0318 — server bundle download (manifest + tarball + SHA verify).
    serverBundle: {
      download: (opts: {
        arch: 'linux-x64' | 'linux-arm64' | 'darwin-arm64'
        version: string
        baseURL?: string
        githubToken?: string
      }) =>
        ipcRenderer.invoke('server-bundle:download', opts) as Promise<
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
        >,
      onDownloadProgress: (
        callback: (event: {
          phase: 'manifest' | 'tarball'
          bytesDownloaded: number
          bytesTotal: number
          percent: number
        }) => void,
      ) => {
        const handler = (
          _evt: unknown,
          event: {
            phase: 'manifest' | 'tarball'
            bytesDownloaded: number
            bytesTotal: number
            percent: number
          },
        ) => callback(event)
        ipcRenderer.on('server-bundle:download-progress', handler)
        return () => ipcRenderer.removeListener('server-bundle:download-progress', handler)
      },
      // PLAN-031 T0320 — distributor (cache → baseline → download).
      // T0321: distribute accepts either a persisted profileId OR an inline
      // draftProfile (used by setup-wizard before write-profile step lands).
      distribute: (opts: {
        profileId?: string
        draftProfile?: {
          targetOS: 'local' | 'wsl-linux' | 'docker-linux' | 'ssh-linux' | 'ssh-darwin'
          wslDistro?: string
          dockerContainer?: string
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
      }) =>
        ipcRenderer.invoke('server-bundle:distribute', opts) as Promise<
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
        >,
      onDistributeProgress: (
        callback: (event: {
          phase: 'manifest' | 'tarball'
          bytesDownloaded: number
          bytesTotal: number
          percent: number
        }) => void,
      ) => {
        const handler = (
          _evt: unknown,
          event: {
            phase: 'manifest' | 'tarball'
            bytesDownloaded: number
            bytesTotal: number
            percent: number
          },
        ) => callback(event)
        ipcRenderer.on('server-bundle:distribute-progress', handler)
        return () => ipcRenderer.removeListener('server-bundle:distribute-progress', handler)
      },
      // D146 / T0547 — pick a local bat-server-<arch>-v<version>.tar.gz (+ .sha256),
      // verify it and put it into the cache (setup wizard "Import local tarball…").
      importLocal: (opts: {
        arch: 'linux-x64' | 'linux-arm64' | 'darwin-arm64'
        version: string
        dialogTitle?: string
        sidecarDialogTitle?: string
      }) =>
        ipcRenderer.invoke('server-bundle:import-local', opts) as Promise<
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
        >,
    },
    restartServer: (newPort: number) =>
      ipcRenderer.invoke('remote:restart-server', newPort) as Promise<
        | { port: number; token: string; fingerprint: string; bindInterface: 'localhost' | 'tailscale' | 'all'; host: string; restartError?: string }
        | { error: string }
      >,
  },
  // PLAN-037 T0411 — remote AI toolchain detection (RemoteToolsReport schema v1).
  remoteTools: {
    // Local-only short connection: connects to the profile's bat-server, detects, disconnects.
    // For windows not bound to the profile (setup wizard, settings). Local profile → this machine.
    detect: (profileId: string) =>
      ipcRenderer.invoke('remote:detect-tools', profileId) as Promise<RemoteToolsDetectResult>,
    // Proxied: the host this window is bound to (remote-profile window → its bat-server;
    // local window → this machine). Rejects with `No handler for channel: remote-tools:detect`
    // on a bat-server before T0411 (see unsupportedRemoteChannel).
    detectHere: () =>
      ipcRenderer.invoke('remote-tools:detect') as Promise<RemoteToolsDetectResult>,
    // T0412 — local-only cross-window install: main parks { profileId, toolId, kind } and opens /
    // focuses the profile's window. No command string crosses windows.
    requestInstall: (request: RemoteToolInstallRequest) =>
      ipcRenderer.invoke('remote-tools:request-install', request) as Promise<RemoteToolInstallRequestResult>,
    // T0412 — local-only: a connected window bound to the request's profile takes (and deletes) it.
    takePendingInstall: () =>
      ipcRenderer.invoke('remote-tools:take-pending-install') as Promise<{ toolId: RemoteToolId; kind: RemoteToolInstallKind } | null>,
    onInstallPending: (callback: () => void) => {
      const handler = () => callback()
      ipcRenderer.on('remote-tools:install-pending', handler)
      return () => ipcRenderer.removeListener('remote-tools:install-pending', handler)
    },
  },
  tunnel: {
    getConnection: () =>
      ipcRenderer.invoke('tunnel:get-connection') as Promise<{ url: string; token: string; fingerprint: string; mode: string; addresses: { ip: string; mode: string; label: string }[] } | { error: string }>,
  },
  system: {
    onResume: (callback: () => void) => {
      const handler = () => callback()
      ipcRenderer.on('system:resume', handler)
      return () => ipcRenderer.removeListener('system:resume', handler)
    },
    // T0669 / BUG-164: the GPU process died (`crash` = session count) — visible terminals redraw
    onGpuProcessGone: (callback: (info: { crash: number }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: { crash: number }) => callback(info)
      ipcRenderer.on('system:gpu-process-gone', handler)
      return () => ipcRenderer.removeListener('system:gpu-process-gone', handler)
    },
  },
  debug: {
    log: (...args: unknown[]) => ipcRenderer.send('debug:log', ...args),
    writeRenderer: (level: RendererLogLevel, args: unknown[]) => ipcRenderer.send('log:renderer-write', level, args),
    isDebugMode: !!process.env.BAT_DEBUG,
  },
  agent: {
    listDefinitions: () =>
      ipcRenderer.invoke('agent:list-definitions') as Promise<unknown[]>,
    getDefinition: (id: string) =>
      ipcRenderer.invoke('agent:get-definition', id) as Promise<unknown | null>,
    // T0529: `extraArgs` = the effective custom args the renderer will append (workspace override
    // or Settings); only used to skip flags the user already set. Omitted → persisted Settings.
    buildLaunchCommand: (definitionId: string, options?: Record<string, string | boolean>, extraArgs?: string) =>
      ipcRenderer.invoke('agent:build-launch-command', definitionId, options, extraArgs) as Promise<string | null>,
    // PLAN-047 M1 / T0584: args attaching the `bat` MCP server to a claude-cli / codex-cli launch
    // ('' = none), answered by the host that runs the tab (proxied for a remote window).
    // T0590: + the claude `blocked` hooks; `terminalId` gets the decision as its `blockedDetection`.
    // T0641: + `sessionName` → claude `--name=` (claudeSessionName, src/lib/claude-session-name.ts).
    batMcpLaunchArgs: (agentId: string, shellFamily: 'posix' | 'pwsh' | 'cmd', extraArgs?: string, terminalId?: string, sessionName?: string) =>
      ipcRenderer.invoke('agent:bat-mcp-launch-args', agentId, shellFamily, extraArgs, terminalId, sessionName) as Promise<string>,
    registerCustomCli: (def: { id: string; name: string; icon: string; color: string; command: string; args?: string[]; supportsWorktree?: boolean; sandboxFlag?: string; yoloFlag?: string }) =>
      ipcRenderer.invoke('agent:register-custom-cli', def) as Promise<unknown>,
    removeCustomCli: (id: string) =>
      ipcRenderer.invoke('agent:remove-custom-cli', id) as Promise<boolean>,
    listCustomClis: () =>
      ipcRenderer.invoke('agent:list-custom-clis') as Promise<unknown[]>,
    saveCustomClis: () =>
      ipcRenderer.invoke('agent:save-custom-clis') as Promise<boolean>,
    loadCustomClis: () =>
      ipcRenderer.invoke('agent:load-custom-clis') as Promise<boolean>,
  },
  supervisor: {
    listWorkers: (terminalIds: string[]) =>
      ipcRenderer.invoke('supervisor:list-workers', terminalIds) as Promise<{ id: string; lastOutput: string; alive: boolean }[]>,
    sendToWorker: (targetId: string, text: string) =>
      ipcRenderer.invoke('supervisor:send-to-worker', targetId, text) as Promise<boolean>,
    getWorkerOutput: (targetId: string, lines: number) =>
      ipcRenderer.invoke('supervisor:get-worker-output', targetId, lines) as Promise<string[]>,
  },
  voice: {
    listModels: () => ipcRenderer.invoke(VOICE_IPC_CHANNELS.listModels) as Promise<VoiceModelInfo[]>,
    isModelDownloaded: (size: WhisperModelSize) =>
      ipcRenderer.invoke(VOICE_IPC_CHANNELS.isModelDownloaded, size) as Promise<boolean>,
    downloadModel: (size: WhisperModelSize) =>
      ipcRenderer.invoke(VOICE_IPC_CHANNELS.downloadModel, size) as Promise<void>,
    deleteModel: (size: WhisperModelSize) =>
      ipcRenderer.invoke(VOICE_IPC_CHANNELS.deleteModel, size) as Promise<void>,
    cancelDownload: (size: WhisperModelSize) =>
      ipcRenderer.invoke(VOICE_IPC_CHANNELS.cancelDownload, size) as Promise<void>,
    getPreferences: () => ipcRenderer.invoke(VOICE_IPC_CHANNELS.getPreferences) as Promise<VoicePreferences>,
    setPreferences: (prefs: Partial<VoicePreferences>) =>
      ipcRenderer.invoke(VOICE_IPC_CHANNELS.setPreferences, prefs) as Promise<VoicePreferences>,
    transcribe: (
      audioBuffer: ArrayBuffer,
      sampleRate: number,
      options?: VoiceTranscribeOptions
    ) => ipcRenderer.invoke(VOICE_IPC_CHANNELS.transcribe, audioBuffer, sampleRate, options) as Promise<VoiceTranscribeResult>,
    getModelsDirectory: () => ipcRenderer.invoke(VOICE_IPC_CHANNELS.getModelsDirectory) as Promise<string>,
    onModelDownloadProgress: (callback: (progress: VoiceModelDownloadProgress) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, progress: VoiceModelDownloadProgress) => callback(progress)
      ipcRenderer.on(VOICE_IPC_CHANNELS.modelDownloadProgress, handler)
      return () => ipcRenderer.removeListener(VOICE_IPC_CHANNELS.modelDownloadProgress, handler)
    },
    // T0239 — GPU status hint for Settings UI
    getGpuStatus: () => ipcRenderer.invoke(VOICE_IPC_CHANNELS.getGpuStatus) as Promise<VoiceGpuStatus>,
    // T0802 — whisper availability (unknown until the background check after startup finishes)
    getAvailability: () => ipcRenderer.invoke(VOICE_IPC_CHANNELS.getAvailability) as Promise<VoiceAvailability>,
    recheckAvailability: () => ipcRenderer.invoke(VOICE_IPC_CHANNELS.recheckAvailability) as Promise<VoiceAvailability>,
    onAvailabilityChanged: (callback: (availability: VoiceAvailability) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, availability: VoiceAvailability) => callback(availability)
      ipcRenderer.on(VOICE_IPC_CHANNELS.availabilityChanged, handler)
      return () => ipcRenderer.removeListener(VOICE_IPC_CHANNELS.availabilityChanged, handler)
    },
  },
  // T1015: the BAT agy plugin's one-click install (local main process only; only on the user's press)
  agyPlugin: {
    install: () => ipcRenderer.invoke(AGY_PLUGIN_INSTALL_CHANNEL) as Promise<AgyPluginInstallResult>,
  },
  // PLAN-064 / T0827: Linux fontconfig check (Chinese / emoji fonts), local main process only
  fontCheck: {
    get: () => ipcRenderer.invoke(LINUX_FONT_CHECK_IPC.get) as Promise<LinuxFontCheck>,
    claimHint: () => ipcRenderer.invoke(LINUX_FONT_CHECK_IPC.claimHint) as Promise<boolean>,
    onChanged: (callback: (result: LinuxFontCheck) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, result: LinuxFontCheck) => callback(result)
      ipcRenderer.on(LINUX_FONT_CHECK_IPC.changed, handler)
      return () => ipcRenderer.removeListener(LINUX_FONT_CHECK_IPC.changed, handler)
    },
  },
  terminalServer: {
    onRecoveryAvailable: (callback: (info: { ptyCount: number }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: { ptyCount: number }) => callback(info)
      ipcRenderer.on('terminal-server:recovery-available', handler)
      return () => ipcRenderer.removeListener('terminal-server:recovery-available', handler)
    },
    recover: () => ipcRenderer.send('terminal-server:recover'),
    freshStart: () => ipcRenderer.send('terminal-server:fresh-start'),
    // T0111: pull-model — renderer queries after mount to catch events sent before listener was ready
    queryPendingRecovery: () => ipcRenderer.invoke('terminal-server:query-pending-recovery') as Promise<{ ptyCount: number } | null>,
    // T0112: heartbeat watchdog status (recovering | recovered | failed)
    onStatusChange: (callback: (status: string) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, status: string) => callback(status)
      ipcRenderer.on('terminal-server:status', handler)
      return () => ipcRenderer.removeListener('terminal-server:status', handler)
    },
    // PLAN-055 B1 / T0766: the agent tabs a Terminal Server recovery interrupted (the whole list on
    // every change), its pull query, dismiss (略過) and main's resume of a claude tab the renderer
    // does not launch itself (a helper-dispatched Worker). Local BAT only: not proxied.
    onAgentsInterrupted: (callback: (event: { reason: 'recovery' | 'update'; agents: unknown[] }) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, payload: { reason: 'recovery' | 'update'; agents: unknown[] }) => callback(payload)
      ipcRenderer.on('terminal-server:agents-interrupted', handler)
      return () => ipcRenderer.removeListener('terminal-server:agents-interrupted', handler)
    },
    queryInterruptedAgents: () => ipcRenderer.invoke('terminal-server:query-interrupted-agents') as Promise<unknown[]>,
    // PLAN-063 / T0821: the upgrade notice (an upgrade ended the terminals) — once, then null
    queryUpgradeInterruption: () => ipcRenderer.invoke('terminal-server:query-upgrade-interruption') as Promise<unknown>,
    dismissInterruptedAgent: (terminalId: string) => ipcRenderer.invoke('terminal:dismiss-interrupted-agent', terminalId) as Promise<boolean>,
    resumeInterruptedAgent: (terminalId: string) => ipcRenderer.invoke('terminal:resume-interrupted-agent', terminalId) as Promise<unknown>,
  },
  // T0701 — Control Tower config layers outside the workspace (global config, installed
  // skill's tower-config.md). Proxied: the host the window is bound to reads its own home;
  // a bat-server before T0701 rejects with `No handler for channel: ct:read-config-sources`.
  ctConfig: {
    readSources: () => ipcRenderer.invoke('ct:read-config-sources') as Promise<CtConfigSources>,
    // PLAN-073 W1 / T1070 — one key of the project / global layer, written by the same host
    // (proxied `ct:update-config`; a bat-server before T1070 rejects with `No handler for channel`).
    update: (request: CtConfigUpdateRequest) => ipcRenderer.invoke('ct:update-config', request) as Promise<CtConfigUpdateResult>,
  },
  // PLAN-068 W3 / T0905 — the Tower turn cards of the window's tabs, kept by the host that runs them
  // (proxied `tower-cards:*`; a bat-server before T0905 rejects with `No handler for channel`).
  towerCards: {
    list: (terminalIds?: string[]) =>
      ipcRenderer.invoke('tower-cards:list', terminalIds ? { terminalIds } : {}) as Promise<TowerCardsListResult>,
    markRead: (terminalId: string, cardIds?: string[]) =>
      ipcRenderer.invoke('tower-cards:mark-read', cardIds ? { terminalId, cardIds } : { terminalId }) as Promise<TowerCardsOpResult>,
    pin: (terminalId: string, cardId: string, pinned: boolean) =>
      ipcRenderer.invoke('tower-cards:pin', { terminalId, cardId, pinned }) as Promise<TowerCardsOpResult>,
    clear: (terminalId: string, opts?: { cardIds?: string[]; includePinned?: boolean }) =>
      ipcRenderer.invoke('tower-cards:clear', { terminalId, ...(opts ?? {}) }) as Promise<TowerCardsOpResult>,
    // PLAN-068 W6 / T0909: whether Claude panel `terminalId` is a panel Tower (the window decides)
    setPanelTower: (terminalId: string, tower: boolean) =>
      ipcRenderer.invoke('tower-cards:set-panel-tower', { terminalId, tower }) as Promise<TowerCardsOpResult>,
    onChanged: (callback: (info: TowerCardsChangedEvent) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, info: TowerCardsChangedEvent) => callback(info)
      ipcRenderer.on('tower-cards:changed', handler)
      return () => ipcRenderer.removeListener('tower-cards:changed', handler)
    },
  },
  // PLAN-068 W5 / T0908 — the Inbox answer line into a contract-2 Tower tab (`U-n：…` / `A-n：…`),
  // queued by the host that runs the tab (proxied `tower-inbox:answer`; a bat-server before T0908
  // rejects with `No handler for channel`).
  towerInbox: {
    // T0968: `menu` (CT 6.4.0 `menu_open`, src/lib/tower-inbox.ts `inboxMenuInfo`) only when given — the
    // object sent is otherwise exactly `{ terminalId, text }`; an older host ignores the extra key
    answer: (terminalId: string, text: string, menu?: InboxMenuInfo) =>
      ipcRenderer.invoke('tower-inbox:answer', menu === undefined ? { terminalId, text } : { terminalId, text, menu }) as Promise<TowerInboxAnswerResult>,
    // T0971 / BUG-237: read only — which `U-n` of `menu` an answer would close the Tower's open menu for (the
    // host's `menuEscDecision`); a bat-server before T0971 rejects with `No handler for channel`
    menuHint: (terminalId: string, menu: MenuOpen) =>
      ipcRenderer.invoke('tower-inbox:menu-hint', { terminalId, menu }) as Promise<TowerInboxMenuHintResult>,
  },
  // T0710 — the CT prompt of the panel's one-click dispatch (`$ct-exec` / `$ct:ct-exec` for Codex),
  // decided and quoted by the host the window is bound to; a bat-server before T0710 rejects with
  // `No handler for channel: terminal:control-tower-prompt` (src/utils/control-tower-launch.ts falls back).
  ctDispatch: {
    resolvePrompt: (request: ControlTowerPromptRequest) =>
      ipcRenderer.invoke('terminal:control-tower-prompt', request) as Promise<ControlTowerPromptResult>,
  },
  // T0348 / BUG-078 — Control Tower drift telemetry bridge. Renderer fires
  // and forgets; IO + log path live in main process (D090 / BUG-069).
  ctDrift: {
    log: (file: string, warnings: ParseWarning[] | undefined) =>
      ipcRenderer.invoke('ctDrift:log', file, warnings) as Promise<number>,
    readRecent: (options?: { days?: number }) =>
      ipcRenderer.invoke('ctDrift:readRecent', options) as Promise<{
        timestamp: string
        file: string
        kind: string
        field: string
        fmValue: string
        bodyValue: string
      }[]>,
  },
  snippet: {
    getAll: () => ipcRenderer.invoke('snippet:getAll'),
    getById: (id: number) => ipcRenderer.invoke('snippet:getById', id),
    create: (input: { title: string; content: string; format?: string; category?: string; tags?: string; isFavorite?: boolean; workspaceId?: string }) =>
      ipcRenderer.invoke('snippet:create', input),
    update: (id: number, updates: { title?: string; content?: string; format?: string; category?: string; tags?: string; isFavorite?: boolean; workspaceId?: string }) =>
      ipcRenderer.invoke('snippet:update', id, updates),
    delete: (id: number) => ipcRenderer.invoke('snippet:delete', id),
    toggleFavorite: (id: number) => ipcRenderer.invoke('snippet:toggleFavorite', id),
    search: (query: string) => ipcRenderer.invoke('snippet:search', query),
    getCategories: () => ipcRenderer.invoke('snippet:getCategories'),
    getFavorites: () => ipcRenderer.invoke('snippet:getFavorites'),
    getByWorkspace: (workspaceId?: string) => ipcRenderer.invoke('snippet:getByWorkspace', workspaceId)
  }
}

function injectRendererLogHook(): boolean {
  const root = document.documentElement || document.head || document.body
  if (!root) return false

  const script = document.createElement('script')
  script.textContent = `
;(() => {
  const debugApi = window.electronAPI && window.electronAPI.debug
  if (!debugApi || typeof debugApi.writeRenderer !== 'function') return
  if (window.__BAT_RENDERER_LOG_HOOKED__) return
  window.__BAT_RENDERER_LOG_HOOKED__ = true

  const forward = (level, args) => {
    try { debugApi.writeRenderer(level, args) } catch {}
  }

  const methods = ['log', 'info', 'warn', 'error', 'debug']
  for (const level of methods) {
    const original = typeof console[level] === 'function' ? console[level].bind(console) : console.log.bind(console)
    console[level] = (...args) => {
      original(...args)
      forward(level, args)
    }
  }

  window.addEventListener('error', (event) => {
    if (event.error) {
      forward('error', [event.error])
      return
    }
    const location = event.filename ? event.filename + ':' + event.lineno + ':' + event.colno : ''
    const message = location ? 'Uncaught ' + event.message + ' at ' + location : 'Uncaught ' + event.message
    forward('error', [message])
  })

  window.addEventListener('unhandledrejection', (event) => {
    forward('error', ['Unhandled promise rejection', event.reason])
  })
})()
`
  root.appendChild(script)
  script.remove()
  return true
}

function installRendererLogHook(): void {
  if (injectRendererLogHook()) return
  window.addEventListener('DOMContentLoaded', () => {
    injectRendererLogHook()
  }, { once: true })
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)
installRendererLogHook()

declare global {
  interface Window {
    __BAT_RENDERER_LOG_HOOKED__?: boolean
    electronAPI: typeof electronAPI
  }
}
