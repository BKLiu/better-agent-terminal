export type RemoteFrameType = 'invoke' | 'invoke-result' | 'invoke-error' | 'event' | 'auth' | 'auth-result' | 'ping' | 'pong'

export type AuthServerPlatform = 'win32' | 'linux' | 'darwin'
export type AuthServerArch = 'x64' | 'arm64'
export type AuthServerEnv = 'native' | 'wsl' | 'docker' | 'ssh'

export interface AuthResultMetadata {
  serverPlatform: AuthServerPlatform
  serverArch: AuthServerArch
  serverEnv?: AuthServerEnv
  wslDistro?: string
  dockerMounts?: Array<{ host: string; container: string }>
  serverHome?: string
  nodeVersion: string
  claudeVersion?: string
  bundleVersion: string
  glibcVersion?: string
}

export type AuthResult = true | AuthResultMetadata

export interface RemoteFrame {
  type: RemoteFrameType
  id: string
  channel?: string
  args?: unknown[]
  result?: unknown
  error?: string
  token?: string
}

// Channels proxied to remote host. This set is also the only ipcMain.handle
// binding for registerHandler() channels (main.ts bindProxiedHandlersToIpc):
// a channel registered but missing here is unreachable from the renderer
// (BUG-095). Guarded by electron/remote/__tests__/proxied-channels-binding.test.ts.
export const PROXIED_CHANNELS = new Set([
  // PTY
  'pty:create', 'pty:write', 'pty:resize', 'pty:kill', 'pty:restart', 'pty:get-cwd',
  'pty:get-buffer', // T0403: replay buffer (result to the caller only)
  'pty:launch-command', // BUG-231 / T0951: the launch command after the held input (renderer only, not a helper channel)
  // Claude
  'claude:start-session', 'claude:send-message', 'claude:stop-session', 'claude:dispose-session', 'claude:abort-session',
  'claude:set-permission-mode', 'claude:set-codex-sandbox-mode', 'claude:set-codex-approval-policy', 'claude:set-model', 'claude:set-effort', 'claude:reset-session',
  'claude:get-supported-models', 'claude:get-account-info', 'claude:get-supported-commands', 'claude:get-supported-agents', 'claude:get-session-meta',
  'claude:get-worktree-status', 'claude:cleanup-worktree',
  'claude:resolve-permission', 'claude:resolve-ask-user',
  'claude:list-sessions', 'claude:resume-session', 'claude:fork-session', 'claude:rewind-to-prompt', 'claude:stop-task', 'claude:cancel-queued-message', 'claude:rest-session',
  'claude:wake-session', 'claude:is-resting',
  'claude:archive-messages', 'claude:load-archived', 'claude:clear-archive', 'claude:fetch-subagent-messages',
  'claude:scan-skills', 'claude:scan-star-commands', 'claude:get-context-usage',
  'claude:get-statusline-extras',
  'claude:auth-status', 'claude:auth-login', 'claude:auth-logout', 'claude:account-list', 'claude:account-import-current', 'claude:account-switch',
  'claude:get-cli-path',
  'claude:detectRuntime',
  // Standalone worktree operations (for claude-cli preset)
  'worktree:create', 'worktree:remove', 'worktree:status', 'worktree:rehydrate',
  // Workspace
  'workspace:save', 'workspace:load',
  // Settings
  'settings:save', 'settings:load', 'settings:get-shell-path', 'settings:get-logging-info', 'settings:cleanup-logs',
  // GitHub
  'github:check-cli', 'github:pr-list', 'github:issue-list', 'github:pr-view', 'github:issue-view',
  'github:pr-comment', 'github:issue-comment',
  // Git
  'git:branch', 'git:log', 'git:diff', 'git:diff-files', 'git:status', 'git:get-github-url', 'git:getRoot',
  // Git scaffold (simple-git backed, T0155) — bridged alongside legacy git:* channels
  'git-scaffold:healthCheck', 'git-scaffold:getRepoInfo', 'git-scaffold:listCommits',
  // FS
  'fs:readdir', 'fs:readFile', 'fs:stat', 'fs:search', 'fs:watch', 'fs:unwatch', 'fs:reset-watch',
  'image:read-as-data-url',
  // T0406: client → server workspace roots for the headless fs sandbox (sent by main, not the renderer)
  'workspace:sync-roots',
  // Snippet
  'snippet:getAll', 'snippet:getById', 'snippet:create', 'snippet:update',
  'snippet:delete', 'snippet:toggleFavorite', 'snippet:search',
  'snippet:getCategories', 'snippet:getFavorites', 'snippet:getByWorkspace',
  // Profile
  'profile:list', 'profile:load', 'profile:load-snapshot', 'profile:get-active-ids', 'profile:activate', 'profile:deactivate',
  // Terminal (T0133: Worker→Tower auto-notify; Control Tower auto-session)
  'terminal:create-with-command', 'terminal:create-agent-command', 'terminal:notify', 'terminal:keypress',
  // Remote AI toolchain probe (T0411, PLAN-037 B; electron/handlers/remote-tools.ts)
  'remote-tools:detect',
  // PLAN-047 M1 / T0584: the `bat` MCP args of a claude / codex tab (electron/bat-mcp-launch.ts);
  // the host running the tab answers (shim / config paths are its own)
  'agent:bat-mcp-launch-args',
  // T0701: Control Tower config layers in the host's home (electron/handlers/ct-config.ts);
  // the host the window is bound to answers, so a remote window never reads this machine's files
  'ct:read-config-sources',
  // PLAN-073 W1 / T1070: one key of the project / global CT config, written by the host the window is
  // bound to (electron/handlers/ct-config.ts); never in HELPER_CHANNEL_ROLES (a helper caller gets
  // NOT_ALLOWED); an older bat-server has no handler (the overview then offers no editing)
  'ct:update-config',
  // T0710: the CT prompt of the panel's one-click dispatch, decided and quoted by the host that
  // runs the tab (electron/terminal-command-handlers.ts); an older bat-server has no handler
  'terminal:control-tower-prompt',
  // BUG-245 / T1007: the panel's one-click dispatch, built by the host that runs the tab (like a helper
  // dispatch) and its Worker role decided there; never in HELPER_CHANNEL_ROLES; an older bat-server has no
  // handler (the renderer falls back to terminal:create-with-command)
  'terminal:panel-dispatch',
  // T0749 (BUG-182): the attention of the window's tabs on the host now (electron/terminal-attention.ts);
  // a remote window asks after reconnecting; an older bat-server has no handler
  'terminal:attention-snapshot',
  // PLAN-068 W2 / T0904: a contract-2 Tower tab's window says whether the user reads it (a boolean);
  // the host running the tab holds Worker notifications meanwhile (electron/handlers/pty.ts);
  // never in HELPER_CHANNEL_ROLES; an older bat-server has no handler (the renderer ignores the error)
  'terminal:reading-state',
  // T0437 (BUG-105): client paths → the window's host form; ALWAYS_LOCAL (answered by this
  // machine's main with the window's PathTranslator), listed here only for the IPC binding.
  'remote:resolve-client-paths',
  // PLAN-038 U1 / T0832: a client window stages a local file on the host it is bound to
  // (electron/handlers/uploads.ts); never in HELPER_CHANNEL_ROLES; an older bat-server has no handler
  'upload:begin', 'upload:chunk', 'upload:finish', 'upload:abort',
  // PLAN-068 W3 / T0905: the Tower turn cards of the window's tabs on the host that runs them
  // (electron/tower-cards.ts); never in HELPER_CHANNEL_ROLES; an older bat-server has no handler
  'tower-cards:list', 'tower-cards:mark-read', 'tower-cards:pin', 'tower-cards:clear',
  // PLAN-068 W6 / T0909: the window's "this Claude panel is a panel Tower" decision (same rules)
  'tower-cards:set-panel-tower',
  // PLAN-068 W5 / T0908: the Inbox answer into a contract-2 Tower tab, and the "📨 待送" list / cancel /
  // 立即送出 of the window's tabs on the host that runs them (electron/notify-hold.ts); never in
  // HELPER_CHANNEL_ROLES; an older bat-server has no handler (the window shows nothing / a refusal)
  'tower-inbox:answer',
  // T0971 / BUG-237: read only — whether an answer would close the Tower's menu (the Inbox hint line)
  'tower-inbox:menu-hint',
  'terminal:notify-hold-list', 'terminal:notify-hold-cancel', 'terminal:notify-hold-send-now',
  // T1053: Tower auto new conversation — the window's list / cancel of the swaps on the host that runs the
  // tab (electron/tower-new-conversation.ts); never in HELPER_CHANNEL_ROLES (the helper's is
  // `terminal:new-conversation`, registry only)
  'terminal:new-conversation-list', 'terminal:new-conversation-cancel',
])

/**
 * T0406: the server's fs sandbox roots. Sent by Electron main's RemoteClient after
 * every auth and after `workspace:save` / `workspace:load` of a bound window
 * (electron/handlers/fs.ts answers it).
 */
export const WORKSPACE_SYNC_ROOTS_CHANNEL = 'workspace:sync-roots'

// Events pushed from host to remote clients. T0406: each one is classified as
// path-translated or not in path-aware-channels.ts (PATH_EVENT_CHANNELS /
// PATH_FREE_EVENTS), guarded by path-aware-channels-coverage.test.ts.
export const PROXIED_EVENTS = new Set([
  'pty:output', 'pty:exit',
  'claude:message', 'claude:tool-use', 'claude:tool-result',
  'claude:stream', 'claude:result', 'claude:error',
  'claude:status', 'claude:permission-request', 'claude:permission-resolved', 'claude:ask-user', 'claude:ask-user-resolved',
  'claude:modeChange', 'claude:history', 'claude:prompt-suggestion', 'claude:session-reset', 'claude:worktree-info', 'claude:rate-limit',
  // T0401: codex turn end + claude runtime routing toasts (T0386 §1 event gaps)
  'claude:turn-end', 'claude:runtime-degraded', 'claude:runtime-warning',
  'fs:changed',
  'workspace:detached', 'workspace:reattached', 'workspace:reload',
  'system:resume',
  // T0133: Worker→Tower auto-notify event
  'terminal:notified',
  // T0431: auto-session dispatch (new Worker tab) + `bat-notify --submit` Enter, so a
  // remote Tower's helpers reach the client window (electron/handlers/terminal.ts)
  'terminal:created-externally', 'terminal:keypress',
  // PLAN-041 / T0536: a remote Tower's `--close-worker` fired — the client window holding the
  // Worker tab closes it (electron/close-worker.ts, src/App.tsx)
  'terminal:close-requested',
  // T0562: a remote Tower's `--set-role tower` — the client window holding the tab retitles it
  // (electron/terminal-role.ts, src/App.tsx)
  'terminal:role-changed',
  // PLAN-044 / T0566: a remote tab's usage-limit hint, and the automatic continue the client
  // window holding the tab types (electron/usage-limit-continue.ts, src/App.tsx)
  'terminal:usage-limit-status', 'terminal:usage-limit-continue',
  // T0609 (BUG-153): a remote tab waits for the user (claude hook) / for its Tower's answer — the
  // client windows mark its Worker badge (electron/terminal-attention.ts, src/App.tsx)
  'terminal:attention-changed',
  // PLAN-068 W3 / T0905: a remote Tower tab's turn cards changed — the client windows refetch them
  // with `tower-cards:list` (electron/tower-cards.ts; counts and a revision only, never a card's text)
  'tower-cards:changed',
  // PLAN-068 W5 / T0908: a remote tab's held notifications changed / waited 5 minutes for a draft
  // (electron/notify-hold.ts; ids, counts, times and a reason enum, never a text)
  'terminal:notify-hold-changed', 'terminal:notify-hold-reminder',
  // PLAN-068 W9 / T0910: a remote contract-2 Tower's hooks status changed — the client windows show
  // the 🪝✕ badge / the Inbox hint (electron/claude-hooks-status.ts; state / reason / origin / set only)
  'terminal:hooks-status',
  // T1053: a remote Tower's auto-new-conversation state (terminal id, phase enum, remainingMs, flags; never text)
  'terminal:new-conversation-status',
])
