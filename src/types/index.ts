import { AgentPresetId } from './agent-presets';

// 環境變數定義
export interface EnvVariable {
  key: string;
  value: string;
  enabled: boolean;
}

export type AgentParamValue = string | number | boolean;

export interface Workspace {
  id: string;
  name: string;
  alias?: string;
  folderPath: string;
  createdAt: number;
  defaultAgent?: AgentPresetId;  // Workspace 預設 Agent（未設定 = 跟隨全域 Settings，PLAN-040）
  agentCustomArgs?: Record<string, string>;  // Workspace Agent 啟動參數覆寫（key = preset id；有 key 即整串取代全域，空字串 = 不帶參數；T0529）
  envVars?: EnvVariable[];       // Workspace 專屬環境變數
  group?: string;                // Workspace 分組
  color?: string;                // Workspace 顏色標籤
  archived?: boolean;            // 是否已歸檔（隱藏但不停止終端）
  lastSdkSessionId?: string;     // 上次使用的 SDK session ID，下次自動 resume
}

export const WORKSPACE_COLORS = [
  { id: 'red', value: '#e74c3c', label: 'Red' },
  { id: 'orange', value: '#e67e22', label: 'Orange' },
  { id: 'yellow', value: '#f1c40f', label: 'Yellow' },
  { id: 'green', value: '#2ecc71', label: 'Green' },
  { id: 'blue', value: '#3498db', label: 'Blue' },
  { id: 'purple', value: '#9b59b6', label: 'Purple' },
  { id: 'pink', value: '#e91e8a', label: 'Pink' },
  { id: 'gray', value: '#95a5a6', label: 'Gray' },
] as const

export interface TerminalInstance {
  id: string;
  workspaceId: string;
  type: 'terminal';              // 統一為 terminal
  agentPreset?: AgentPresetId;   // 可選的 Agent 預設
  role?: 'worker' | 'supervisor'; // Terminal role for cross-terminal orchestration
  title: string;
  alias?: string;
  pid?: number;
  cwd: string;
  scrollbackBuffer: string[];
  lastActivityTime?: number;
  hasPendingAction?: boolean;
  isAltBuffer?: boolean;         // Alt buffer mode active (vim, TUI apps, etc.)
  sdkSessionId?: string;         // Claude SDK session ID for auto-resume
  model?: string;                // Selected Claude model for this session
  agentParams?: Record<string, AgentParamValue>; // Normalized agent-specific persisted params
  pendingPrompt?: string;        // Prompt to auto-send after fork/resume
  pendingImages?: string[];      // Data URLs of images to send with pendingPrompt
  sessionMeta?: {                // Persisted session metadata for status line
    totalCost: number;
    inputTokens: number;
    outputTokens: number;
    durationMs: number;
    numTurns: number;
    contextWindow: number;
    cacheReadTokens?: number;
    cacheCreationTokens?: number;
  };
  worktreePath?: string;          // Path to the worktree if running in worktree isolation
  worktreeBranch?: string;        // Branch name in the worktree
  /**
   * PLAN-041 / T0537: a Worker tab a Tower dispatched (`terminal:created-externally`) — the Tower
   * terminal (`BAT_TOWER_TERMINAL_ID`) and the work order it was dispatched for. Saved with the
   * tab, so main can still find the Worker for `--close-worker` after BAT reopens
   * (`electron/worker-ownership.ts`). Gone with the tab when it is closed.
   */
  towerTerminalId?: string;
  workorder?: string;
  /**
   * PLAN-041 / T0538: the Worker reported to its Tower — a `terminal:notified` whose `targetId` is
   * `towerTerminalId` and whose `source` is `workorder` (ct-exec `bat-notify --source "T####"`).
   * The latest report's message and time. Display only (thumbnail badge, batch close list); saved
   * with the tab like `towerTerminalId` / `workorder`, so it is still shown after BAT reopens.
   */
  workerReport?: { message: string; reportedAt: number };
  /**
   * T0609 (BUG-153): the Worker's latest notify to its Tower ends with `提問` (old CT: it asks in
   * the work order file and waits) — shown `?`, not counted as reported. Replaced by the next
   * notify (`workerReport`); saved with the tab like `workerReport`. A structured tower question
   * (main's `terminal:attention-changed`) wins over both (src/lib/terminal-attention.ts); its notify
   * (`bat-notify --ask`, carries `questionId`) clears both (T0613 / BUG-154).
   */
  workerQuestion?: { message: string; askedAt: number };
  /**
   * PLAN-047 W1 / T0583: a Worker dispatched with `--isolation worktree` — the worktree BAT created
   * for it (electron/ct-worktree.ts). Saved with the tab like `towerTerminalId` / `workorder`, so
   * `--close-worker --worktree remove|archive` still finds it after BAT reopens. Unrelated to
   * `worktreePath` / `worktreeBranch` (Agent panel worktree sessions).
   */
  ctWorktree?: CtWorktreeInfo;
  /**
   * T0553: a helper-created tab whose PTY a remote server created (`terminal:created-externally`
   * with `remote: true`). Display only (thumbnail badge); saved with the tab.
   */
  remoteOrigin?: boolean;
  /**
   * T0562: a title BAT generated for this tab that `isDefaultTerminalTitle`
   * (src/lib/tower-terminal-title.ts) cannot recognize by itself — a helper raw command's file
   * name (T0553), a custom CLI's name, the remote tool install tab's title. While `title` equals
   * it, the title is BAT's and `--set-role tower` may replace it; a user rename clears it.
   * Saved with the tab.
   */
  autoTitle?: string;
  /**
   * PLAN-050 / T0644: a claude-cli tab opened with "Open Claude as Tower" — launched (and on ⏻ restart /
   * BAT reopen relaunched) with the session name `<ws> · Tower` (`claudeSessionName`) instead of
   * `<ws> · <short id>`. Naming only: it does not declare the Tower role (`--set-role tower`, CT's
   * job). Saved with the tab.
   */
  launchRole?: 'tower';
  /**
   * BUG-245 / T1007: a Worker tab the Control Tower panel dispatched ("▶ 執行" / "補結") through
   * `terminal:panel-dispatch` — main chose its helper role: `worker` (bound to `towerTerminalId`, the
   * workspace's only declared Tower) or `restricted` (no Tower). A new PTY of this tab (BAT reopened, ⏻ after
   * the shell ended) sends it with `pty:create` (`panelWorkerCreateFields`, src/lib/panel-worker.ts), so the
   * tab never gets a tower token. Saved with the tab; older saves have none (unchanged).
   */
  panelWorker?: 'worker' | 'restricted';
  /**
   * T1017 (BUG-247 follow-up): the agent preset main recorded on the PTY of a helper-created tab
   * (`terminal:created-externally` `ptyAgentPreset`; only the agy preset is sent). Thumbnail preview only
   * (`screenPreviewPresetOf`, src/lib/terminal-screen-preview.ts): 🔴 never saved, and not `agentPreset` —
   * restore, ⏻ restart, launch commands, titles, wheel reports keep treating the tab as before.
   */
  previewAgentPreset?: string;
}

/** PLAN-047 W1 / T0583: a `--isolation worktree` Worker's worktree (main's `CtWorktreeRecord`). */
export interface CtWorktreeInfo {
  path: string;
  /** `ct/<T####>`. */
  branch: string;
  /** SHA the branch started from. */
  base: string;
  /** The main checkout (`CT_HOME`). */
  mainCheckout: string;
  workorder: string;
}

export interface AppState {
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  terminals: TerminalInstance[];
  activeTerminalId: string | null;
  focusedTerminalId: string | null;
}

export interface CreatePtyOptions {
  id: string;
  cwd: string;
  type: 'terminal';              // 統一為 terminal
  agentPreset?: AgentPresetId;   // 可選的 Agent 預設
  shell?: string;
  customEnv?: Record<string, string>;  // 自定義環境變數
  workspaceId?: string;          // T0176: for BAT_WORKSPACE_ID env injection
  /**
   * BUG-231 / T0951: the caller types an agent's launch command into the new shell next — input
   * that reaches it first waits for `pty:launch-command` (`sendLaunchCommand`, src/lib/launch-command.ts).
   * Not passed on to the PTY; a server before T0951 ignores it.
   */
  holdInputUntilLaunch?: boolean;
  /**
   * BUG-245 / T1007: a saved panel Worker tab (`TerminalInstance.panelWorker`) created again — main decides its
   * helper role (bound again to `towerTerminalId` while that tower runs declared, else restricted;
   * electron/panel-worker-role.ts). Not passed on to the PTY; a server before T1007 ignores it.
   */
  panelWorker?: { towerTerminalId?: string };
  /**
   * BUG-246 / T1010: a saved helper-dispatched Worker tab (the T0537 ownership `towerTerminalId` + `workorder`)
   * created again — main decides its role by the same rule as `panelWorker` (never a tower capability).
   * Not passed on to the PTY; a server before T1010 ignores it.
   */
  helperWorker?: { towerTerminalId: string };
}

/**
 * T0403: `pty:create` result. `created: false` = the id already had a running PTY
 * (renderer reload / BAT reopened against a surviving remote or Terminal Server PTY):
 * nothing was spawned, so an agent launch command must not be typed again.
 * Servers before T0403 answer a bare boolean — see `normalizePtyCreateResult`.
 */
export interface PtyCreateResult {
  ok: boolean;
  created: boolean;
  /** T0424: why `ok: false`, when the server knows (absent = unspecified failure). */
  code?: PtyCreateFailureCode;
  /** T0424: with `code: 'PTY_LIMIT_REACHED'` — the server's PTY cap. */
  limit?: number;
}

/**
 * T0424: `pty:create` refused because the (headless) server already runs its PTY cap
 * (`PtyLimitError`, T0404). Sent as an invoke *result* field, not a thrown error: an
 * error crosses the remote WebSocket and Electron IPC as its message string only.
 */
export const PTY_LIMIT_REACHED = 'PTY_LIMIT_REACHED' as const;
export type PtyCreateFailureCode = typeof PTY_LIMIT_REACHED;

/**
 * T0403: `pty:get-buffer` result — the tail of the PTY's raw output (VT sequences
 * intact), answered to the caller only. `total` = characters emitted since spawn,
 * so `total - data.length` is where `data` starts in the stream.
 */
export interface PtyReplayBuffer {
  data: string;
  total: number;
}

export interface PtyOutput {
  id: string;
  data: string;
}

export interface PtyExit {
  id: string;
  exitCode: number;
}

// Shell types: platform-specific options
// Windows: pwsh, powershell, cmd
// macOS/Linux: zsh, bash, sh
export type ShellType = 'auto' | 'pwsh' | 'powershell' | 'cmd' | 'git-bash' | 'zsh' | 'bash' | 'sh' | 'custom';

// Shell options grouped by platform
export const SHELL_OPTIONS: { id: ShellType; name: string; platforms: ('win32' | 'darwin' | 'linux')[] }[] = [
  { id: 'auto', name: 'Auto Detect', platforms: ['win32', 'darwin', 'linux'] },
  // Windows shells
  { id: 'pwsh', name: 'PowerShell 7 (pwsh)', platforms: ['win32'] },
  { id: 'powershell', name: 'Windows PowerShell', platforms: ['win32'] },
  { id: 'cmd', name: 'Command Prompt (cmd)', platforms: ['win32'] },
  { id: 'git-bash', name: 'Git Bash', platforms: ['win32'] },
  // macOS/Linux shells
  { id: 'zsh', name: 'Zsh', platforms: ['darwin', 'linux'] },
  { id: 'bash', name: 'Bash', platforms: ['darwin', 'linux'] },
  { id: 'sh', name: 'sh', platforms: ['darwin', 'linux'] },
  // Custom (all platforms)
  { id: 'custom', name: 'Custom', platforms: ['win32', 'darwin', 'linux'] },
];

export type ShellPlatform = 'win32' | 'darwin' | 'linux';

/**
 * T0393 (PLAN-036 P0-E): the platform a window's shells run on. A remote
 * profile window runs its shells on the remote host (settings and `pty:*` are
 * proxied), so its targetOS decides; a local window (or a legacy remote
 * profile without targetOS) keeps the local platform.
 */
export function shellPlatformForTargetOS(targetOS: string | null | undefined, localPlatform: ShellPlatform): ShellPlatform {
  switch (targetOS) {
    case 'wsl-linux':
    case 'docker-linux':
    case 'ssh-linux':
      return 'linux';
    case 'ssh-darwin':
      return 'darwin';
    default:
      return localPlatform;
  }
}

export function getShellOptionsForPlatform(platform: ShellPlatform) {
  return SHELL_OPTIONS.filter(opt => opt.platforms.includes(platform));
}

export type FontType = 'system' | 'sf-mono' | 'menlo' | 'consolas' | 'monaco' | 'fira-code' | 'jetbrains-mono' | 'cascadia-code' | 'custom';

// Effort levels supported by Claude Code CLI (>= 2.1.111 adds xhigh).
// `max` maps to Opus-only extended thinking budget; `xhigh` is the newest tier.
export const EFFORT_LEVELS = ['low', 'medium', 'high', 'max', 'xhigh'] as const;
export type EffortLevel = typeof EFFORT_LEVELS[number];

// Codex reasoning effort. `max` is served for current models; `ultra` appears in models_cache.json
// (gpt-5.6-terra). SDK `persistent` is omitted: no cached model lists it (T0370).
export const CODEX_EFFORT_LEVELS = ['minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra'] as const;
export type CodexEffortLevel = typeof CODEX_EFFORT_LEVELS[number];

const isWindows = typeof navigator !== 'undefined' && navigator.userAgent.includes('Windows');

// Cross-platform fallback chains for reliable xterm.js rendering
export const FONT_OPTIONS: { id: FontType; name: string; fontFamily: string }[] = [
  { id: 'system', name: 'System Default', fontFamily: isWindows
    ? 'Consolas, "Courier New", "Microsoft JhengHei", monospace'
    : '"SF Mono", Menlo, Monaco, monospace' },
  { id: 'cascadia-code', name: 'Cascadia Code', fontFamily: '"Cascadia Code", "Cascadia Mono", Consolas, "Microsoft JhengHei", monospace' },
  { id: 'consolas', name: 'Consolas', fontFamily: 'Consolas, "Courier New", "Microsoft JhengHei", monospace' },
  { id: 'sf-mono', name: 'SF Mono', fontFamily: '"SF Mono", Menlo, Consolas, "Microsoft JhengHei", monospace' },
  { id: 'menlo', name: 'Menlo', fontFamily: 'Menlo, Consolas, "Microsoft JhengHei", monospace' },
  { id: 'monaco', name: 'Monaco', fontFamily: 'Monaco, Consolas, "Microsoft JhengHei", monospace' },
  { id: 'fira-code', name: 'Fira Code', fontFamily: '"Fira Code", Consolas, "Microsoft JhengHei", monospace' },
  { id: 'jetbrains-mono', name: 'JetBrains Mono', fontFamily: '"JetBrains Mono", Consolas, "Microsoft JhengHei", monospace' },
  { id: 'custom', name: 'Custom', fontFamily: 'monospace' },
];

// Preset terminal color themes
export const COLOR_PRESETS = [
  {
    id: 'novel',
    name: 'Novel (Default)',
    background: '#1f1d1a',
    foreground: '#dfdbc3',
    cursor: '#dfdbc3'
  },
  {
    id: 'dracula',
    name: 'Dracula',
    background: '#282a36',
    foreground: '#f8f8f2',
    cursor: '#f8f8f2'
  },
  {
    id: 'monokai',
    name: 'Monokai',
    background: '#272822',
    foreground: '#f8f8f2',
    cursor: '#f8f8f2'
  },
  {
    id: 'solarized-dark',
    name: 'Solarized Dark',
    background: '#002b36',
    foreground: '#839496',
    cursor: '#839496'
  },
  {
    id: 'nord',
    name: 'Nord',
    background: '#2e3440',
    foreground: '#d8dee9',
    cursor: '#d8dee9'
  },
  {
    id: 'one-dark',
    name: 'One Dark',
    background: '#282c34',
    foreground: '#abb2bf',
    cursor: '#abb2bf'
  },
  {
    id: 'custom',
    name: 'Custom',
    background: '#1f1d1a',
    foreground: '#dfdbc3',
    cursor: '#dfdbc3'
  },
] as const;

export type ColorPresetId = typeof COLOR_PRESETS[number]['id'];

// Agent command type for auto-start
export type AgentCommandType = 'claude' | 'gemini' | 'codex' | 'custom';

export const AGENT_COMMAND_OPTIONS: { id: AgentCommandType; name: string; command: string }[] = [
  { id: 'claude', name: 'Claude Agent', command: 'claude' },
  { id: 'gemini', name: 'Gemini CLI', command: 'gemini' },
  { id: 'codex', name: 'Codex CLI', command: 'codex' },
  { id: 'custom', name: 'Custom', command: '' },
];

export type LanguageCode = 'en' | 'zh-TW' | 'zh-CN';
export type LogLevel = 'error' | 'warn' | 'info' | 'log' | 'debug';

export interface AppSettings {
  language: LanguageCode;
  shell: ShellType;
  customShellPath: string;
  fontSize: number;
  fontFamily: FontType;
  customFontFamily: string;
  theme: 'dark' | 'light';
  colorPreset: ColorPresetId;
  customBackgroundColor: string;
  customForegroundColor: string;
  customCursorColor: string;
  globalEnvVars?: EnvVariable[];  // 全域環境變數
  defaultAgent?: AgentPresetId;   // 全域預設 Agent
  agentAutoCommand: boolean;      // 是否自動啟動 Agent
  agentCommandType: AgentCommandType;  // Agent 命令類型
  agentCustomCommand: string;     // 自定義 Agent 命令
  defaultTerminalCount: number;   // 每個 workspace 預設的 terminal 數量
  createDefaultAgentTerminal: boolean;  // 是否預設建立 Agent Terminal
  allowBypassPermissions: boolean;  // 允許切換 bypassPermissions 模式時不再確認
  defaultModel?: string;     // 預設模型（空 = 使用 SDK 預設）
  defaultEffort?: EffortLevel;  // 預設 effort level
  codexDefaultModel?: string;   // T1060：Codex 預設模型（空 = 不帶 -m，codex 用自己的 config.toml；src/lib/codex-model-args.ts）
  autoCompactWindow?: number;     // Auto-compact context window size (token count)
  showDockBadge?: boolean;               // Dock 圖示顯示待處理數量
  notifyOnComplete?: boolean;           // Agent 完成時發送系統通知
  notifySound?: boolean;               // 通知時播放聲音
  notifyOnlyBackground?: boolean;      // 僅在視窗不在前景時通知
  workerAlerts?: import('../lib/worker-alerts').WorkerAlertSettings;  // T1057：Worker／塔台提示（預設全關；讀取一律經 normalizeWorkerAlertSettings）
  loggingEnabled?: boolean;            // 是否寫入除錯日誌到磁碟（預設 true）
  logLevel?: LogLevel;                 // 除錯日誌等級（預設 debug）
  statuslineItems?: StatuslineItemConfig[];  // 自訂 statusline 項目排序和顯示
  collapseToolOutputs?: boolean;  // 預設折疊所有工具輸出（預設 false = 展開）
  promptClientPathHint?: boolean;  // 遠端視窗 Claude prompt 含本機路徑時提示（T0440，預設 true；僅提示、不改內容）
  minimizeToTray?: boolean;  // 關閉視窗時最小化到系統匣（預設 false = 直接關閉）
  enableDevTools?: boolean;  // 允許在正式版中按 F12 開啟 DevTools（預設 false）
  checkForUpdates?: boolean;  // 是否自動檢查版本更新（預設 true）；T0863：只關啟動時那一次，Help 手動檢查不受影響
  // T0864（D288）：`checkForUpdates` 的一次性遷移標記。沒有標記（`true` 以外）→ 不論檔案寫什麼都視為開，
  // 主視窗載入後寫回一次 `checkForUpdates: true` ＋本標記；有標記 → 照檔案值（之後使用者關掉就維持關）。
  // 規則唯一實作 `resolveCheckForUpdates`（src/lib/check-for-updates-migration.ts，主行程與 renderer 共用）。
  checkForUpdatesMigrated?: boolean;
  includePrereleaseUpdates?: boolean;  // T0863：檢查更新是否包含預覽版（pre / beta / rc；預設 true，D287）
  vscodeEditorType?: 'code' | 'code-insiders';  // VS Code 執行檔類型（預設 code）
  vscodePath?: string;           // VS Code 自訂完整路徑（空白 = 用 'code'）
  vscodeInsidersPath?: string;   // VS Code Insiders 自訂完整路徑（空白 = 用 'code-insiders'）
  terminalServerScrollBufferLines?: number;  // Terminal Server 滾動緩衝行數（預設 1000，範圍 100-5000）
  terminalServerIdleTimeoutMinutes?: number; // Terminal Server 閒置關閉時間（分鐘，0 = 永不關閉，預設 30）
  cacheAlarmTimer?: boolean;       // 顯示 cache TTL 倒數計時（預設 false）
  cacheExpiryWarning?: boolean;    // Cache 過期時警告（預設 false）
  agentCustomArgs?: Record<string, string>;  // 每個 agent preset 的自訂參數（key = preset id, value = 參數字串）
  remotePort?: number;             // RemoteServer port（PLAN-021，範圍 1024-65535，預設 9876，可被 BAT_REMOTE_PORT env 覆寫）
  claudeRuntime?: ClaudeRuntimeSettings;  // PLAN-027 #1：claude binary 來源選擇（embedded 或系統 PATH）
  githubCliPath?: string;           // GitHub CLI gh 自訂完整路徑（空白 = 自動偵測）
  // PLAN-044 / T0566（D148）：用量限制解除後自動繼續 yolo 分頁（main 端以 src/lib/usage-limit.ts normalizeUsageLimitConfig 讀取）
  usageLimitAutoContinue?: boolean;          // 預設 false
  usageLimitContinueText?: string;           // Codex 分頁輸入的文字（預設「繼續」）
  usageLimitContinueDelayMinutes?: number;   // 重置後延遲分鐘（0–60，預設 2）
  // T1053：塔台自動換新對話（src/types/tower-new-conversation.ts normalizeTowerAutoNewConversationConfig；主機每次要求與送 /clear 前重讀）
  towerAutoNewConversation?: boolean;                    // 預設 false
  towerAutoNewConversationContextThresholdPct?: number;  // 預設 25，整數 5–95：以生效 auto-compact 視窗為 100%（同 status line used_percentage），BAT 只存、由塔台讀取判斷（D699）
  towerAutoNewConversationIdleMinutes?: number;          // 預設 30，整數 1–240
  towerAutoNewConversationCountdownSeconds?: number;     // 預設 60，整數 5–600
  // PLAN-047 M1 / T0584：BAT 啟動 claude / codex 分頁時掛上 `bat` MCP server（electron/bat-mcp-launch.ts 讀取）
  batMcpEnabled?: boolean;                   // 預設 true（只有 false 才關閉）
  // PLAN-057 / T0755（D206）：headless bat-server 啟動時以登入 shell 取得 PATH（electron/remote/headless-login-path.ts 讀 <dataDir>/settings.json，啟動時讀一次）
  headlessLoginShellPath?: boolean;          // 預設 true（只有 false 才關閉）；只在遠端視窗（Linux / macOS 主機）顯示
  // PLAN-064 / T0827：Linux 缺中文 / emoji 字型提示的「不再提示」（src/components/LinuxFontHint.tsx）
  linuxFontHintDismissed?: boolean;          // 預設 false
  // T1056（D705）：OSC 8 連結底線樣式與深淺；讀取唯一經 normalizeLinkUnderlineSettings（src/lib/terminal-link-underline.ts）
  terminalLinkUnderline?: TerminalLinkUnderlineSettings;  // 沒有 = { style: 'default' }（xterm 原樣）
}

// T1056：OSC 8 連結底線。`default` = xterm 原樣（虛線、文字色，不安裝任何 patch）
export type LinkUnderlineStyle = 'default' | 'dotted' | 'dashed' | 'solid' | 'none';

export interface TerminalLinkUnderlineSettings {
  style: LinkUnderlineStyle;
  /** 底線顏色：終端背景色（0）到前景色（100）之間的百分比，10–100 */
  strength: number;
}

// ============================================
//   Claude Runtime Selection (PLAN-027 / T0230)
// ============================================

export type ClaudeRuntimeMode = 'embedded' | 'system';

export interface ClaudeRuntimeSettings {
  mode: ClaudeRuntimeMode;        // 'embedded'（預設，使用 BAT 內附 claude.exe）或 'system'（使用系統 PATH 上的 claude）
  customPath?: string;             // 'system' 模式時的手動指定路徑；空白代表自動偵測
  fallbackToEmbedded: boolean;    // 系統 claude 偵測或健康檢查失敗時是否自動退回內嵌版本（預設 true）
}

export const DEFAULT_CLAUDE_RUNTIME_SETTINGS: ClaudeRuntimeSettings = {
  mode: 'embedded',
  fallbackToEmbedded: true,
};

// Main → renderer runtime events (PLAN-027 #2 / T0231). Fired from the three
// spawn sites when routing fell back to embedded or detected an ageing system
// binary. UI (T0232 / #3) subscribes via `window.electronAPI.claude.onRuntimeDegraded`
// / `onRuntimeWarning` to surface a toast.
export type ClaudeRuntimeDegradedReason =
  | 'system-not-found'
  | 'system-unhealthy'
  | 'system-too-old'
  | 'unsafe-custom-path'
  | 'detect-threw';

export interface ClaudeRuntimeDegradedEvent {
  sessionId: string;
  reason: ClaudeRuntimeDegradedReason;
  detail?: string;
}

export interface ClaudeRuntimeWarningEvent {
  sessionId: string;
  version: string;
  message: string;
}

// ============================================
//   Skill Commands
// ============================================

export interface SkillCommand {
  name: string
  description: string
  argumentHint?: string
  scope: 'project' | 'global'
  source: 'filesystem' | 'sdk'
}

// ============================================
//   Statusline Configuration
// ============================================

export type StatuslineItemId =
  | 'sessionId' | 'tokens' | 'turns' | 'duration'
  | 'contextPct' | 'cost' | 'workspace' | 'gitBranch'
  | 'usage5h' | 'usage5hReset' | 'usage7d' | 'usage7dReset'
  | 'maxOut' | 'cacheEff' | 'prompts'
  | 'lastReqDuration'
  | 'lastReqDuration'
  | 'accountLabel' | 'memsync'

export interface StatuslineItemConfig {
  id: StatuslineItemId
  visible: boolean
  separatorAfter?: boolean
  align?: 'left' | 'center' | 'right'
  color?: string  // Custom color (hex or CSS color)
}

export interface StatuslineItemDef {
  id: StatuslineItemId
  label: string
  description: string
  defaultVisible: boolean
  group: 'session' | 'context' | 'limits' | 'actions' | 'timing'
}

export const STATUSLINE_ITEMS: StatuslineItemDef[] = [
  { id: 'sessionId',    label: 'Session ID',   description: 'First 8 chars of SDK session ID (click to resume)',  defaultVisible: true,  group: 'session' },
  { id: 'gitBranch',    label: 'Git Branch',   description: 'Current git branch name',                            defaultVisible: true,  group: 'session' },
  { id: 'tokens',       label: 'Tokens',       description: 'Total input + output token count',                   defaultVisible: true,  group: 'session' },
  { id: 'turns',        label: 'Turns',        description: 'Number of conversation turns',                       defaultVisible: true,  group: 'session' },
  { id: 'duration',     label: 'Duration',     description: 'Session duration in seconds',                        defaultVisible: true,  group: 'session' },
  { id: 'contextPct',   label: 'Context %',    description: 'Percentage of context window used',                  defaultVisible: true,  group: 'context' },
  { id: 'cost',         label: 'Cost',         description: 'Total session cost in USD',                          defaultVisible: true,  group: 'context' },
  { id: 'workspace',    label: 'Workspace',    description: 'Current workspace name',                             defaultVisible: false, group: 'context' },
  { id: 'usage5h',      label: '5h Usage',     description: '5-hour usage percentage',                            defaultVisible: true,  group: 'limits' },
  { id: 'usage5hReset', label: '5h Reset',     description: '5-hour usage reset countdown',                       defaultVisible: true,  group: 'limits' },
  { id: 'usage7d',      label: '7d Usage',     description: '7-day usage percentage',                             defaultVisible: true,  group: 'limits' },
  { id: 'usage7dReset', label: '7d Reset',     description: '7-day usage reset countdown',                        defaultVisible: true,  group: 'limits' },
  { id: 'maxOut',        label: 'Max Output',   description: 'Maximum output tokens for current model',            defaultVisible: false, group: 'context' },
  { id: 'cacheEff',     label: 'Cache Eff.',   description: 'Cache read efficiency (cache_read / total_input)',   defaultVisible: false, group: 'context' },
  { id: 'lastReqDuration', label: 'Last Req',   description: 'Duration of the last request/response round-trip',   defaultVisible: true,  group: 'timing' },
  { id: 'prompts',      label: 'Prompts',      description: 'Link to view prompt history',                        defaultVisible: true,  group: 'actions' },
  { id: 'lastReqDuration', label: 'Last Req',   description: 'Duration of the last request/response round-trip',   defaultVisible: true,  group: 'timing' },
  { id: 'accountLabel',  label: 'Account',      description: 'Account label and plan (from ~/.claude/cache)',       defaultVisible: true,  group: 'session' },
  { id: 'memsync',       label: 'Memsync',      description: 'Memory sync queue status',                           defaultVisible: true,  group: 'session' },
]

// Docking system types
export type DockZone = 'left' | 'main' | 'right'
// PLAN-068 W4 / T0906: `inbox` = the「待辦」tab, right sidebar by default, before `control-tower`
// (T0902 §1). A saved docking config without it gets the default (`loadDockingConfig`).
export type DockablePanel = 'files' | 'git' | 'git-graph' | 'github' | 'snippets' | 'skills' | 'agents' | 'inbox' | 'control-tower'
export type DockingConfig = Record<DockablePanel, DockZone>

export const DOCKABLE_PANELS: DockablePanel[] = ['files', 'git', 'git-graph', 'github', 'snippets', 'skills', 'agents', 'inbox', 'control-tower']

export const DEFAULT_DOCKING_CONFIG: DockingConfig = {
  files: 'main',
  git: 'main',
  'git-graph': 'main',
  github: 'main',
  snippets: 'right',
  skills: 'right',
  agents: 'right',
  inbox: 'right',
  'control-tower': 'right',
}

/**
 * A saved docking config (parsed JSON, any shape) → a full config: every panel the save does not
 * place in a known zone keeps its default — a save from before a panel existed (T0906: `inbox`)
 * needs no migration. Used by App's `loadDockingConfig`.
 */
export function normalizeDockingConfig(saved: unknown): DockingConfig {
  const config = { ...DEFAULT_DOCKING_CONFIG }
  if (!saved || typeof saved !== 'object') return config
  for (const panel of DOCKABLE_PANELS) {
    const zone = (saved as Record<string, unknown>)[panel]
    if (zone === 'left' || zone === 'main' || zone === 'right') config[panel] = zone
  }
  return config
}
