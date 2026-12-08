import type { PathTranslator } from './path-translator'

type PtyCreateLike = { cwd?: unknown }

function translatePathField<T extends Record<string, unknown>>(
  value: T,
  key: string,
  translate: (input: string) => string,
): T {
  const current = value[key]
  if (typeof current !== 'string') return value
  return { ...value, [key]: translate(current) }
}

/**
 * Per-channel schema for path translation (BUG-065 / T0301). Replaces the
 * prior default-args[0] assumption that skipped args[1+] on multi-path
 * channels like git:diff-files. Channels not listed default to 'first-string'.
 *
 * T0416 (BUG-105): 'arg-indices' translates the string args at the given
 * positions; 'object-fields' translates the named string fields of the object
 * at args[index].
 */
type PathArgSchema =
  | 'first-string' | 'all-strings' | 'array-of-strings'
  | 'pty-create' | 'pty-restart' | 'none'
  | { kind: 'arg-indices'; indices: readonly number[] }
  | { kind: 'object-fields'; index: number; fields: readonly string[] }

/**
 * Every PROXIED_CHANNELS entry is either listed here (its request carries a
 * client-side path) or in PATH_FREE_CHANNELS — enforced by
 * electron/remote/__tests__/path-aware-channels-coverage.test.ts (T0416).
 */
export const PATH_ARG_SCHEMA: Readonly<Record<string, PathArgSchema>> = {
  'fs:readdir': 'first-string',
  'fs:readFile': 'first-string',
  'fs:stat': 'first-string',
  'fs:search': 'first-string',
  'fs:watch': 'first-string',
  'fs:unwatch': 'first-string',
  'fs:reset-watch': 'array-of-strings',
  'git:branch': 'first-string',
  'git:log': 'first-string',
  'git:diff': 'first-string',
  'git:diff-files': 'all-strings',
  'git:status': 'first-string',
  'git:get-github-url': 'first-string',
  'git:getRoot': 'first-string',
  'image:read-as-data-url': 'first-string',
  'pty:create': 'pty-create',
  'pty:restart': 'pty-restart',
  // T0416 (BUG-105): channels brought online on headless by PLAN-036 (T0401 / T0405)
  // (sessionId, { cwd, worktreePath?, ... })
  'claude:start-session': { kind: 'object-fields', index: 1, fields: ['cwd', 'worktreePath'] },
  // (sessionId, sdkSessionId, cwd, model?, retiredApiVersion?, useWorktree?, worktreePath?, ...) — slot 4 ignored since T0718
  'claude:resume-session': { kind: 'arg-indices', indices: [2, 6] },
  'claude:list-sessions': 'first-string',
  'claude:scan-skills': 'first-string',
  // (sessionId, cwd)
  'worktree:create': { kind: 'arg-indices', indices: [1] },
  // (sessionId, cwd, worktreePath, branchName)
  'worktree:rehydrate': { kind: 'arg-indices', indices: [1, 2] },
  'github:pr-list': 'first-string',
  'github:issue-list': 'first-string',
  'github:pr-view': 'first-string',
  'github:issue-view': 'first-string',
  'github:pr-comment': 'first-string',
  'github:issue-comment': 'first-string',
  'git-scaffold:healthCheck': 'first-string',
  'git-scaffold:getRepoInfo': 'first-string',
  'git-scaffold:listCommits': 'first-string',
  // ({ id, cwd, command | agent/prompt, ... })
  'terminal:create-with-command': { kind: 'object-fields', index: 0, fields: ['cwd'] },
  'terminal:create-agent-command': { kind: 'object-fields', index: 0, fields: ['cwd'] },
  // BUG-245 / T1007: ({ id, cwd, skill, workorder, agent, agentArgs, customEnv?, workspaceId?, workspaceName? })
  'terminal:panel-dispatch': { kind: 'object-fields', index: 0, fields: ['cwd'] },
  // PLAN-073 W1 / T1070: ({ layer, workspaceFolder?, key, op, value?, expectedHash }) — only the workspace root
  // is a path (the host builds `<root>/_ct-workorders/_tower-config.yaml` itself; global takes no path)
  'ct:update-config': { kind: 'object-fields', index: 0, fields: ['workspaceFolder'] },
  // T0406: ([roots]) — Electron main sends its windows' folderPaths in client form;
  // this schema (RemoteClient.invoke) is the one and only toServer conversion.
  'workspace:sync-roots': 'array-of-strings',
}

/** Client -> Server channels whose request payloads contain local paths. */
export const PATH_AWARE_CHANNELS = new Set<string>(Object.keys(PATH_ARG_SCHEMA))

/**
 * T0416 (BUG-105): proxied channels whose requests carry no client-side path,
 * each with the reason. A new PROXIED_CHANNELS entry must land here or in
 * PATH_ARG_SCHEMA, or the coverage test fails.
 */
export const PATH_FREE_CHANNELS: ReadonlyMap<string, string> = new Map([
  ['pty:write', 'id + terminal input bytes (+ { auto } flag, T0566)'],
  ['pty:resize', 'id + cols/rows'],
  ['pty:kill', 'id only'],
  ['pty:get-cwd', 'id only (result is path-returning)'],
  ['pty:get-buffer', 'id only'],
  ['pty:launch-command', 'id + the agent launch command text (or null), T0951'],
  ['claude:send-message', 'sessionId + prompt text + images as data: URLs'],
  ['claude:stop-session', 'sessionId only'],
  ['claude:dispose-session', 'sessionId only (T0814)'],
  ['claude:abort-session', 'sessionId only'],
  ['claude:set-permission-mode', 'sessionId + enum'],
  ['claude:set-codex-sandbox-mode', 'sessionId + enum'],
  ['claude:set-codex-approval-policy', 'sessionId + enum'],
  ['claude:set-model', 'sessionId + model id'],
  ['claude:set-effort', 'sessionId + effort level'],
  ['claude:reset-session', 'sessionId only'],
  ['claude:get-supported-models', 'sessionId only'],
  ['claude:get-account-info', 'sessionId only'],
  ['claude:get-supported-commands', 'sessionId only'],
  ['claude:get-supported-agents', 'sessionId only'],
  ['claude:get-session-meta', 'sessionId only (result cwd stays server-side, see SERVER_PATH_RESULT_CHANNELS)'],
  ['claude:get-worktree-status', 'sessionId only (result stays server-side, see SERVER_PATH_RESULT_CHANNELS)'],
  ['claude:cleanup-worktree', 'sessionId + boolean'],
  ['claude:resolve-permission', 'sessionId + toolUseId + tool decision'],
  ['claude:resolve-ask-user', 'sessionId + toolUseId + answers'],
  ['claude:fork-session', 'sessionId only'],
  ['claude:rewind-to-prompt', 'not available in this build'],
  ['claude:stop-task', 'sessionId + taskId'],
  ['claude:cancel-queued-message', 'sessionId + queued message id (T0769)'],
  ['claude:rest-session', 'sessionId only'],
  ['claude:wake-session', 'sessionId only'],
  ['claude:is-resting', 'sessionId only'],
  ['claude:archive-messages', 'ALWAYS_LOCAL (never proxied); sessionId + messages'],
  ['claude:load-archived', 'ALWAYS_LOCAL (never proxied); sessionId + offset/limit'],
  ['claude:clear-archive', 'ALWAYS_LOCAL (never proxied); sessionId only'],
  ['claude:fetch-subagent-messages', 'sessionId + toolUseId'],
  ['claude:scan-star-commands', 'no args (scans the server home)'],
  ['claude:get-context-usage', 'sessionId only'],
  ['claude:get-statusline-extras', 'no args (reads the server ~/.claude)'],
  ['claude:auth-status', 'no args'],
  ['claude:auth-login', 'no args'],
  ['claude:auth-logout', 'no args'],
  ['claude:account-list', 'no args'],
  ['claude:account-import-current', 'no args'],
  ['claude:account-switch', 'account id'],
  ['claude:get-cli-path', 'no args (result stays server-side, see SERVER_PATH_RESULT_CHANNELS)'],
  ['claude:detectRuntime', 'customPath comes from the remote settings (settings:load is proxied): already a server path'],
  ['worktree:remove', 'sessionId + boolean'],
  ['worktree:status', 'sessionId only (result stays server-side, see SERVER_PATH_RESULT_CHANNELS)'],
  ['workspace:save', 'ALWAYS_LOCAL (never proxied); workspace JSON stays in the local window registry'],
  ['workspace:load', 'ALWAYS_LOCAL (never proxied); no args'],
  ['settings:save', 'remote settings JSON; paths in it are server paths for the remote host'],
  ['settings:load', 'no args'],
  ['settings:get-shell-path', 'shell type enum (result is a server shell path)'],
  ['settings:get-logging-info', 'ALWAYS_LOCAL (never proxied); no args, result is the local log dir'],
  ['settings:cleanup-logs', 'ALWAYS_LOCAL (never proxied); no args'],
  ['github:check-cli', 'customPath comes from the remote settings: already a server path'],
  ['snippet:getAll', 'ALWAYS_LOCAL (never proxied); no args'],
  ['snippet:getById', 'ALWAYS_LOCAL (never proxied); snippet id'],
  ['snippet:create', 'ALWAYS_LOCAL (never proxied); snippet record'],
  ['snippet:update', 'ALWAYS_LOCAL (never proxied); snippet id + record'],
  ['snippet:delete', 'ALWAYS_LOCAL (never proxied); snippet id'],
  ['snippet:toggleFavorite', 'ALWAYS_LOCAL (never proxied); snippet id'],
  ['snippet:search', 'ALWAYS_LOCAL (never proxied); search text'],
  ['snippet:getCategories', 'ALWAYS_LOCAL (never proxied); no args'],
  ['snippet:getFavorites', 'ALWAYS_LOCAL (never proxied); no args'],
  ['snippet:getByWorkspace', 'ALWAYS_LOCAL (never proxied); workspace id'],
  ['profile:list', 'no args'],
  ['profile:load', 'profile id'],
  ['profile:load-snapshot', 'profile id; snapshot workspaces keep the client form the window saved'],
  ['profile:get-active-ids', 'no args'],
  ['profile:activate', 'profile id'],
  ['profile:deactivate', 'profile id'],
  ['terminal:notify', '{ targetId, message, source, questionId? }'],
  ['terminal:keypress', '{ targetId, key, code, ... }'],
  ['remote-tools:detect', 'no args (result lists server install paths)'],
  ['agent:bat-mcp-launch-args', 'T0584: agent id + shell family + custom args (no client path)'],
  ['ct:read-config-sources', 'T0701: no args (reads fixed files in the server home)'],
  ['terminal:control-tower-prompt', 'T0710: { agent, skill, workorder, customEnv? } (customEnv is the tab env, already host form like terminal:create-with-command); result is prompt text'],
  ['terminal:attention-snapshot', 'T0749: tab ids only; result is state fields (no path)'],
  ['terminal:reading-state', 'T0904: { terminalId, reading } (terminal id + boolean only)'],
  // PLAN-068 W3 / T0905 (electron/tower-cards.ts)
  ['tower-cards:list', 'T0905: tab ids only; result is the cards (message text as the Tower wrote it, never translated)'],
  ['tower-cards:mark-read', 'T0905: tab id + card ids'],
  ['tower-cards:pin', 'T0905: tab id + card id + boolean'],
  ['tower-cards:clear', 'T0905: tab id + card ids + boolean'],
  ['tower-cards:set-panel-tower', 'T0909: panel tab id + boolean'],
  // PLAN-068 W5 / T0908 (electron/notify-hold.ts)
  ['tower-inbox:answer', 'T0908: { terminalId, text } (terminal id + one answer line `U-n：…` / `A-n：…`, typed as is; no path)'],
  ['tower-inbox:menu-hint', 'T0971: { terminalId, menu } (terminal id + `U-n` ids + a CT time); result is ids / an enum (no path)'],
  ['terminal:notify-hold-list', 'T0908: no args; result is ids / counts / times / reason enum (no path)'],
  ['terminal:notify-hold-cancel', 'T0908: terminal id + hold id'],
  ['terminal:notify-hold-send-now', 'T0908: terminal id + hold id'],
  ['terminal:new-conversation-list', 'T1053: no args; result is terminal ids / phase enums / remainingMs / flags (no path)'],
  ['terminal:new-conversation-cancel', 'T1053: terminal id only'],
  ['remote:resolve-client-paths', 'ALWAYS_LOCAL (never proxied); client paths are the input, the handler applies the window translator itself'],
  // PLAN-038 U1 / T0832 (electron/handlers/uploads.ts)
  ['upload:begin', 'T0832: session key + file name (a basename, cleaned by the host) + size; no client path'],
  ['upload:chunk', 'T0832: upload id + offset + base64 bytes'],
  ['upload:finish', 'T0832: upload id + sha256 (result serverPath stays server-side, see SERVER_PATH_RESULT_CHANNELS)'],
  ['upload:abort', 'T0832: upload id only'],
])

/** Server -> Client channels whose results contain absolute paths to rewrite. */
export const PATH_RETURNING_CHANNELS = new Set<string>([
  'fs:readdir',
  'fs:search',
  'git:getRoot',
  'pty:get-cwd',
  // T0416: { gitRoot } — shown in the Git Graph panel, same as git:getRoot
  'git-scaffold:healthCheck',
  'git-scaffold:getRepoInfo',
])

/**
 * T0416 (BUG-105): results that DO contain server paths but must stay in
 * server form. Each entry says who consumes the path.
 */
export const SERVER_PATH_RESULT_CHANNELS: ReadonlyMap<string, string> = new Map([
  ['claude:get-cli-path', 'typed into a terminal running on the remote host'],
  ['claude:detectRuntime', 'server claude locations, shown in remote settings'],
  ['github:check-cli', 'server gh location, shown in settings'],
  ['settings:get-shell-path', 'shell spawned on the remote host'],
  ['remote-tools:detect', 'server install locations, display only'],
  ['ct:read-config-sources', 'T0701: server CT config file locations, display only'],
  ['agent:bat-mcp-launch-args', 'T0584: typed into a terminal running on the remote host (shim / MCP config paths)'],
  ['claude:get-session-meta', 'cwd unused by the renderer'],
  ['claude:get-worktree-status', 'only diff is read; worktreePath matches the claude:worktree-info event, which stays server form because the panel embeds it in prompts sent to the remote agent'],
  ['worktree:create', 'worktreePath is persisted next to claude:worktree-info (server form) and only flows back into pty:create / worktree:rehydrate / git:*, whose toServer is a no-op on server paths'],
  ['worktree:status', 'unused by the renderer; same form as worktree:create'],
  ['upload:finish', 'T0832: serverPath is the staged file on the host, put into the prompt to the agent running there (never toClient)'],
])

export function translateInvokeArgs(
  channel: string,
  args: unknown[],
  translator: PathTranslator,
): unknown[] {
  if (!PATH_AWARE_CHANNELS.has(channel)) return args

  const schema: PathArgSchema = PATH_ARG_SCHEMA[channel] ?? 'first-string'
  const toServer = (value: string) => translator.toServer(value)

  if (typeof schema === 'object') {
    if (schema.kind === 'arg-indices') {
      return args.map((value, index) => (
        typeof value === 'string' && schema.indices.includes(index) ? toServer(value) : value
      ))
    }
    const target = args[schema.index]
    if (!target || typeof target !== 'object' || Array.isArray(target)) return args
    const translated = schema.fields.reduce(
      (acc, field) => translatePathField(acc, field, toServer),
      target as Record<string, unknown>,
    )
    return args.map((value, index) => (index === schema.index ? translated : value))
  }

  switch (schema) {
    case 'none':
      return args

    case 'first-string':
      if (typeof args[0] !== 'string') return args
      return [translator.toServer(args[0]), ...args.slice(1)]

    case 'all-strings':
      return args.map((value) => (
        typeof value === 'string' ? translator.toServer(value) : value
      ))

    case 'array-of-strings': {
      const head = args[0]
      if (!Array.isArray(head)) return args
      const translated = head.map((entry) => (
        typeof entry === 'string' ? translator.toServer(entry) : entry
      ))
      return [translated, ...args.slice(1)]
    }

    case 'pty-create': {
      const [options, ...rest] = args
      if (!options || typeof options !== 'object') return args
      return [translatePathField(options as PtyCreateLike, 'cwd', (value) => translator.toServer(value)), ...rest]
    }

    case 'pty-restart': {
      const [id, cwd, ...rest] = args
      return [id, typeof cwd === 'string' ? translator.toServer(cwd) : cwd, ...rest]
    }

    default:
      return args
  }
}

export function normalizePathsInResult(
  channel: string,
  result: unknown,
  translator: PathTranslator,
): unknown {
  switch (channel) {
    case 'fs:readdir':
    case 'fs:search':
      if (!Array.isArray(result)) return result
      return result.map((entry) => (
        entry && typeof entry === 'object'
          ? translatePathField(entry as Record<string, unknown>, 'path', (value) => translator.toClient(value))
          : entry
      ))

    case 'git:getRoot':
    case 'pty:get-cwd':
      return typeof result === 'string' ? translator.toClient(result) : result

    case 'git-scaffold:healthCheck':
    case 'git-scaffold:getRepoInfo':
      if (!result || typeof result !== 'object' || Array.isArray(result)) return result
      return translatePathField(result as Record<string, unknown>, 'gitRoot', (value) => translator.toClient(value))

    default:
      return result
  }
}

/**
 * T0406: PROXIED_EVENTS whose payload carries a server path that is rewritten to
 * client form on arrival (translateRemoteEventArgs). Every PROXIED_EVENTS entry
 * is here or in PATH_FREE_EVENTS — path-aware-channels-coverage.test.ts.
 */
export const PATH_EVENT_CHANNELS: ReadonlyMap<string, string> = new Map([
  ['fs:changed', 'args[0] = the watched dir (server form after fs:watch toServer); the renderer matches it against the client-form path it watched'],
  ['terminal:created-externally', 'args[0].cwd = the server cwd of the new PTY; stored as the tab cwd next to the client-form workspace folder (T0431). Also stamped `remote: true` — see REMOTE_ORIGIN_EVENTS'],
])

/** Object field holding the path in a PATH_EVENT_CHANNELS payload (default `path`; a string payload is the path itself). */
const PATH_EVENT_FIELDS: Readonly<Record<string, string>> = {
  'terminal:created-externally': 'cwd',
}

/**
 * T0431: events whose object payload gets `remote: true` when it arrives through
 * RemoteClient, so the renderer can tell a server's event from its own host's.
 * `terminal:created-externally`: a remote event whose workspace is not in this
 * window is ignored, never dropped into the active workspace (the BUG-031 / T0137
 * fallback is for the local host only) — with two BATs on one server, both get it.
 */
export const REMOTE_ORIGIN_EVENTS: ReadonlySet<string> = new Set(['terminal:created-externally'])

/**
 * T0406: PROXIED_EVENTS delivered as is, each with the reason. Some do carry
 * server paths and deliberately keep them in server form.
 */
export const PATH_FREE_EVENTS: ReadonlyMap<string, string> = new Map([
  ['pty:output', 'terminal id + output bytes (paths in it are shell text from the remote host)'],
  ['pty:exit', 'terminal id + exit code'],
  ['claude:message', 'agent transcript content; paths are what the remote agent saw and said (free text, not rewritten)'],
  ['claude:tool-use', 'tool input as the remote agent issued it (server paths stay server form; see T0416 遭遇問題 2 for free-text paths)'],
  ['claude:tool-result', 'tool output from the remote host (free text)'],
  ['claude:stream', 'streamed agent text'],
  ['claude:result', 'turn result (usage / cost / text)'],
  ['claude:error', 'error text from the remote agent'],
  ['claude:status', 'sessionId + status'],
  ['claude:permission-request', 'tool permission request as the remote agent issued it (server paths shown as is)'],
  ['claude:permission-resolved', 'sessionId + toolUseId'],
  ['claude:ask-user', 'agent question + options (text)'],
  ['claude:ask-user-resolved', 'sessionId + toolUseId'],
  ['claude:modeChange', 'sessionId + permission mode enum'],
  ['claude:history', 'resumed transcript items (same rule as claude:message)'],
  ['claude:prompt-suggestion', 'suggestion text'],
  ['claude:session-reset', 'sessionId only'],
  ['claude:worktree-info', 'worktreePath / gitRoot stay server form: the panel embeds them in prompts to the remote agent (T0416, same as worktree:create)'],
  ['claude:rate-limit', 'rate limit numbers'],
  ['claude:turn-end', 'sessionId + { reason, error? } (codex; no codex on headless)'],
  ['claude:runtime-degraded', 'sessionId + reason / detail text about the server claude runtime (display only)'],
  ['claude:runtime-warning', 'sessionId + server claude version + message (display only)'],
  ['workspace:detached', 'workspace id (Electron host only, sent to its own windows)'],
  ['workspace:reattached', 'workspace id (Electron host only)'],
  ['workspace:reload', 'workspace JSON of an Electron host window registry, in the form that host window saved; headless never emits it'],
  ['system:resume', 'no payload'],
  ['terminal:notified', '{ targetId, message, source, questionId? } (terminal ids + message text; T0613: question id, never its text)'],
  ['terminal:keypress', '{ targetId, key, code, keyCode, source, reason, traceId } (terminal ids + key enum)'],
  ['terminal:close-requested', '{ id } (terminal id only; PLAN-041 / T0536)'],
  ['terminal:role-changed', '{ id, role, mode?, towerContract, ptyAgent?, ptyAgentName?, agent?, agentName? } (terminal id + role / CT mode enum / contract number / agent ids and names; T0562, T0565, T0903)'],
  ['terminal:usage-limit-status', '{ id, status } (terminal id + limit state / reset time text; T0566)'],
  ['terminal:usage-limit-continue', '{ id, action, text?, agent, traceId } (terminal id + the Settings continue text; T0566)'],
  ['terminal:attention-changed', '{ id, blockedReason?, blockedSince?, pendingQuestions, questionsSince? } (terminal id + state enum / times / count, never question text; T0609)'],
  ['tower-cards:changed', '{ terminalId, revision, unread, total } (terminal id + counts, never a card text; T0905)'],
  ['terminal:notify-hold-changed', '{ terminalId, items, reason? } (terminal / hold ids, work order ids, times, flags; never a text; T0788 / T0904 / T0908)'],
  ['terminal:notify-hold-reminder', '{ terminalId, count, heldSince, reason } (terminal id + counts / time; T0904 / T0908)'],
  ['terminal:hooks-status', '{ id, hooksStatus: { state, reason?, origin?, set? } | null } (terminal id + state / reason code enums / set number, never a path or content; T0910)'],
  ['terminal:new-conversation-status', '{ terminalId, phase, remainingMs?, countdownSeconds?, countdownSource?, now?, failReason?, notifyHeld?, stalled?, endReason? } (terminal id + enums / numbers / flags, never a path or text; T1053)'],
])

export function translateRemoteEventArgs(
  channel: string,
  args: unknown[],
  translator: PathTranslator,
): unknown[] {
  if (!PATH_EVENT_CHANNELS.has(channel) || args.length === 0) return args

  const [payload, ...rest] = args
  if (typeof payload === 'string') {
    return [translator.toClient(payload), ...rest]
  }
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const field = PATH_EVENT_FIELDS[channel] ?? 'path'
    const translated = translatePathField(payload as Record<string, unknown>, field, (value) => translator.toClient(value))
    return [
      REMOTE_ORIGIN_EVENTS.has(channel) ? { ...translated, remote: true } : translated,
      ...rest,
    ]
  }
  return args
}
