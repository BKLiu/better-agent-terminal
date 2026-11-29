import * as fsSync from 'fs'
import * as fsPromises from 'fs/promises'
import * as pathModule from 'path'
import { randomUUID } from 'crypto'
import type { ClaudeMessage, ClaudeToolCall, ClaudeSessionState } from '../src/types/claude-agent'
import type { EffortLevel } from '../src/types'
import type { Query, PermissionMode, PermissionResult, CanUseTool, SlashCommand, SDKUserMessage, Options } from '@anthropic-ai/claude-agent-sdk'
import { logger } from './logger'
import { getNodeExecutable, isElectronFallback } from './node-resolver'
import { worktreeManager } from './worktree-manager'
import type { WorktreeInfo } from './worktree-manager'
import {
  resolveClaudeRuntime,
  getRuntimeSettingsSnapshot,
  shouldEmitRuntimeEvent,
  clearRuntimeEventHistory,
  resolveEmbeddedClaudePath,
  type ResolvedRuntime,
} from './claude-runtime-router'
import { claudeUpdateGuardEnv } from './claude-resolver'
import { resolveClaudeConfigDir, resolveClaudePluginsDir } from './claude-config-dir'
import { HAIKU_5_5_LONG_PROMPT_THRESHOLD } from '../src/lib/model-pricing'
import type { ClaudeRuntimeDegradedEvent, ClaudeRuntimeWarningEvent } from '../src/types'
import type { HostDeps, HostEmit, HostNotification, HostNotifier } from './handlers/types'

// App-level permission mode extends SDK's PermissionMode with bypassPlan
// bypassPlan = plan mode (read-only exploration) + auto-approve all tool permissions
type AppPermissionMode = PermissionMode | 'bypassPlan'
import { broadcastHub } from './remote/broadcast-hub'
import { withoutClaudeSessionIdentityEnv } from './claude-session-env'

// BAT built-in curated model list (always available, shown first)
const BAT_BUILTIN_MODELS: Array<{ value: string; displayName: string; description: string }> = [
  { value: 'claude-opus-5-5',   displayName: 'Opus 5.5 (1M)',   description: 'claude-opus-5-5 · 1M context' },
  // T0891: Fable 5.2 (CLI 2.1.321+, the CLI's `fable` alias); Fable 5.1 stays selectable.
  { value: 'claude-fable-5-2',  displayName: 'Fable 5.2 (1M)',  description: 'claude-fable-5-2 · 1M context' },
  { value: 'claude-fable-5-1',  displayName: 'Fable 5.1 (1M)',  description: 'claude-fable-5-1 · 1M context' },
  { value: 'claude-sonnet-5-5', displayName: 'Sonnet 5.5 (1M)', description: 'claude-sonnet-5-5 · 1M context' },
  { value: 'claude-haiku-5-5',  displayName: 'Haiku 5.5 (1M)',  description: 'claude-haiku-5-5 · 1M context' },
  { value: 'claude-opus-4-7',     displayName: 'Opus 4.7 (200k)',  description: 'claude-opus-4-7 · 200k context' },
  { value: 'claude-opus-4-7[1m]', displayName: 'Opus 4.7 (1M)',   description: 'claude-opus-4-7 · 1M context · CLI recommended for better cache efficiency' },
  { value: 'claude-opus-4-6',     displayName: 'Opus 4.6 (200k)',  description: 'claude-opus-4-6 · 200k context' },
  { value: 'claude-opus-4-6[1m]', displayName: 'Opus 4.6 (1M)',   description: 'claude-opus-4-6 · 1M context · CLI recommended for better cache efficiency' },
  { value: 'claude-sonnet-4-6',     displayName: 'Sonnet 4.6 (200k)',  description: 'claude-sonnet-4-6 · 200k context' },
  { value: 'claude-sonnet-4-6[1m]', displayName: 'Sonnet 4.6 (1M)',   description: 'claude-sonnet-4-6 · 1M context · CLI recommended for better cache efficiency' },
  { value: 'claude-haiku-4-5-20251001', displayName: 'Haiku 4.5', description: 'claude-haiku-4-5 · fast & lightweight' },
]

// T0484: context window / max output shown right after a model switch, until the next query's
// `modelUsage` reports the real values. Source: platform.claude.com/docs/en/models/overview
// (read 2026-10-13) — Opus 5.5 / Fable 5.1 / Sonnet 5.5 / Haiku 5.5 are all 1M context, 128K max
// output (synchronous Messages API). Models not listed there keep the pre-T0484 estimate.
// T0891 (same page, read 2026-11-25): Fable 5.2 is 1M context, 128K max output too.
const MODEL_LIMITS: Array<{ match: string; contextWindow: number; maxOutputTokens: number }> = [
  { match: 'opus-5-5',   contextWindow: 1_000_000, maxOutputTokens: 128_000 },
  { match: 'fable-5-2',  contextWindow: 1_000_000, maxOutputTokens: 128_000 },
  { match: 'fable-5-1',  contextWindow: 1_000_000, maxOutputTokens: 128_000 },
  { match: 'sonnet-5-5', contextWindow: 1_000_000, maxOutputTokens: 128_000 },
  { match: 'haiku-5-5',  contextWindow: 1_000_000, maxOutputTokens: 128_000 },
]

export function estimateModelLimits(model: string): { contextWindow: number; maxOutputTokens: number } {
  const known = MODEL_LIMITS.find(m => model.includes(m.match))
  if (known) return { contextWindow: known.contextWindow, maxOutputTokens: known.maxOutputTokens }
  return {
    contextWindow: model.includes('[1m]') ? 1000000 : 200000,
    maxOutputTokens: model.includes('haiku') ? 8192 : 64000,
  }
}

// T0484: per-API-call usage of the running query, keyed by API message id, so the renderer can
// price Haiku 5.5 calls by their own prompt length (the SDK's `modelUsage` is summed per model).
type CallTokenUsage = { inputTokens: number; outputTokens: number; cacheReadInputTokens: number; cacheCreationInputTokens: number }
type ApiUsage = { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number }

export interface QueryCallTracker {
  calls: Map<string, CallTokenUsage & { model: string }>
  /** stream origin (`parent_tool_use_id`, '' for the main agent) → id of the message being streamed */
  current: Map<string, string>
  /** T0498: distinct per tracker, i.e. per query — tells the renderer which calls a result row covers */
  seq: number
}

let queryCallTrackerSeq = 0

export function createQueryCallTracker(): QueryCallTracker {
  return { calls: new Map(), current: new Map(), seq: ++queryCallTrackerSeq }
}

/** T0498: the main agent's latest API call, sent with `claude:status` as the Cache History per-call row. */
export type LastCallUsage = CallTokenUsage & { id: string; model: string; query: number }

export function mainAgentCall(tracker: QueryCallTracker): LastCallUsage | undefined {
  const id = tracker.current.get('')
  const call = id ? tracker.calls.get(id) : undefined
  return id && call ? { id, query: tracker.seq, ...call } : undefined
}

/** Stream events and assistant messages both report a call's usage; keep the largest value seen. */
export function recordCallUsage(tracker: QueryCallTracker, id: string | undefined, model: string | undefined, usage: ApiUsage | undefined): void {
  if (!id || !usage) return
  const prev = tracker.calls.get(id)
  tracker.calls.set(id, {
    model: model || prev?.model || '',
    inputTokens: Math.max(prev?.inputTokens ?? 0, usage.input_tokens ?? 0),
    outputTokens: Math.max(prev?.outputTokens ?? 0, usage.output_tokens ?? 0),
    cacheReadInputTokens: Math.max(prev?.cacheReadInputTokens ?? 0, usage.cache_read_input_tokens ?? 0),
    cacheCreationInputTokens: Math.max(prev?.cacheCreationInputTokens ?? 0, usage.cache_creation_input_tokens ?? 0),
  })
}

/** `message_start` names the call; `message_delta` (no id) belongs to the last call started on that origin. */
export function trackStreamEventUsage(
  tracker: QueryCallTracker,
  origin: string,
  event: { type?: string; usage?: ApiUsage; message?: { id?: string; model?: string; usage?: ApiUsage } },
): void {
  if (event.type === 'message_start' && event.message?.id) {
    tracker.current.set(origin, event.message.id)
    recordCallUsage(tracker, event.message.id, event.message.model, event.message.usage)
  } else if (event.type === 'message_delta') {
    recordCallUsage(tracker, tracker.current.get(origin), undefined, event.usage)
  }
}

/**
 * Adds `longPrompt` to the matching `modelUsage` entries: the usage of the calls whose prompt
 * (input + cache read + cache write) is over HAIKU_5_5_LONG_PROMPT_THRESHOLD. A call model that
 * matches no entry is dropped (that call stays at the base price, the pre-T0484 behaviour).
 */
export function attachLongPromptUsage(
  modelUsage: Record<string, CallTokenUsage & { longPrompt?: CallTokenUsage }>,
  tracker: QueryCallTracker | undefined,
): void {
  if (!tracker) return
  const keys = Object.keys(modelUsage)
  for (const call of tracker.calls.values()) {
    const prompt = call.inputTokens + call.cacheReadInputTokens + call.cacheCreationInputTokens
    if (prompt <= HAIKU_5_5_LONG_PROMPT_THRESHOLD || !call.model) continue
    const key = call.model in modelUsage ? call.model : keys.find(k => k.includes(call.model) || call.model.includes(k))
    if (!key) continue
    const lp = modelUsage[key].longPrompt ?? { inputTokens: 0, outputTokens: 0, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 }
    modelUsage[key].longPrompt = {
      inputTokens: lp.inputTokens + call.inputTokens,
      outputTokens: lp.outputTokens + call.outputTokens,
      cacheReadInputTokens: lp.cacheReadInputTokens + call.cacheReadInputTokens,
      cacheCreationInputTokens: lp.cacheCreationInputTokens + call.cacheCreationInputTokens,
    }
  }
}


// T0725 / D195: the CLI only gives Claude 5 models the task tools (`TaskCreate` / `TaskUpdate` /
// `TaskGet` / `TaskList`) when `CLAUDE_CODE_ENABLE_TODO_TOOLS` is true (4.x models get them by
// default). The Claude panel turns them on for both runtimes. A value already in the environment for
// `CLAUDE_CODE_ENABLE_TODO_TOOLS` or `CLAUDE_CODE_ENABLE_TASKS` (any value, even empty) is the
// user's choice: nothing is added, so e.g. `CLAUDE_CODE_ENABLE_TASKS=false` (→ `TodoWrite`) keeps
// the CLI's own model rules. Claude panel (SDK) only: terminal tabs, helper dispatch and codex do
// not use this.
export function claudeTodoToolsEnv(env: NodeJS.ProcessEnv = process.env): Record<string, string> {
  if (env.CLAUDE_CODE_ENABLE_TODO_TOOLS !== undefined || env.CLAUDE_CODE_ENABLE_TASKS !== undefined) return {}
  return { CLAUDE_CODE_ENABLE_TODO_TOOLS: '1' }
}

// BUG-084 / T0372: `DISABLE_UPDATES=1` only for the embedded binary (including system → embedded
// fallback); a system claude keeps the default env so the user can still `claude update` it.
// T0725: plus `claudeTodoToolsEnv` for both runtimes.
// The SDK's `options.env` replaces `process.env` rather than merging, so the inherited env is spread
// in — read at call time.
// T0814 (PLAN-058 W1): `electronRunAsNode` (the Electron-as-node fallback, `isElectronFallback()`)
// adds `ELECTRON_RUN_AS_NODE=1` to this spawn env only. It used to be written into the main
// process's global `process.env` while a query ran, so every other child process started meanwhile
// (git, gh, terminals …) got it too.
// BUG-239 / T0995: the inherited Claude session identity of a claude that started BAT is left out
// (electron/claude-session-env.ts): the SDK passes its env to the panel's claude as is (it only sets
// `CLAUDE_CODE_ENTRYPOINT=sdk-ts` when that is unset, and keeps `CLAUDECODE`). With nothing to add and
// nothing to leave out the result is `{}` as before (the SDK then uses `process.env`).
export function sdkSpawnEnv(
  runtime: Pick<ResolvedRuntime, 'source'>,
  { electronRunAsNode = false }: { electronRunAsNode?: boolean } = {},
): { env?: Record<string, string | undefined> } {
  const extra: Record<string, string> = {
    ...claudeUpdateGuardEnv(runtime.source),
    ...claudeTodoToolsEnv(process.env),
    ...(electronRunAsNode ? { ELECTRON_RUN_AS_NODE: '1' } : {}),
  }
  const { env: inherited, dropped } = withoutClaudeSessionIdentityEnv(process.env)
  if (Object.keys(extra).length === 0 && dropped.length === 0) return {}
  return { env: { ...inherited, ...extra } }
}

/**
 * BUG-178 / T0730: the Claude config dir of the CLI the panel spawns — `CLAUDE_CONFIG_DIR` of the
 * spawn env (`sdkSpawnEnv`, or `process.env` when it adds nothing, which is what the SDK then uses),
 * else `<home>/.claude` (`resolveClaudeConfigDir`, electron/claude-config-dir.ts). Session history,
 * the session list fallback and the installed plugins list read under it, so they read where the
 * CLI writes. `sdkSpawnEnv` does not set `CLAUDE_CONFIG_DIR` for either runtime, so the history /
 * list paths, which have no resolved runtime, pass none (the answer is the same; a unit test keeps
 * it so).
 */
export function panelClaudeConfigDir(
  runtime: Pick<ResolvedRuntime, 'source'> = { source: 'embedded' },
  homeDir?: string,
): string {
  return resolveClaudeConfigDir(sdkSpawnEnv(runtime).env ?? process.env, homeDir)
}

/**
 * BUG-191 / T0760: the plugins dir of the CLI the panel spawns — `CLAUDE_CODE_PLUGIN_CACHE_DIR` of the
 * spawn env (same env as `panelClaudeConfigDir`), else `<config dir>/plugins` (`resolveClaudePluginsDir`,
 * electron/claude-config-dir.ts). `cwd` = the session cwd the CLI runs in (a relative value is against it).
 */
export function panelClaudePluginsDir(
  runtime: Pick<ResolvedRuntime, 'source'> = { source: 'embedded' },
  cwd?: string,
  homeDir?: string,
): string {
  return resolveClaudePluginsDir(sdkSpawnEnv(runtime).env ?? process.env, homeDir, cwd)
}

/**
 * T0729 / BUG-177: a streaming-input prompt that never yields a message, for queries that only read
 * the CLI's initialize answer (`supportedModels()`). With a string prompt — even `''` — the CLI runs
 * a turn: one full request to the default model and a session file under `~/.claude/projects/`.
 * With no user message the CLI only answers control requests. `release()` ends the iterable so the
 * SDK's input loop finishes; call it before `close()`.
 */
export function idleSdkPrompt(): { prompt: AsyncIterable<SDKUserMessage>; release: () => void } {
  let release!: () => void
  const released = new Promise<void>(resolve => { release = resolve })
  return {
    prompt: { async *[Symbol.asyncIterator]() { await released } },
    release,
  }
}

// Lazy import the SDK (it's an ES module)
let queryFn: typeof import('@anthropic-ai/claude-agent-sdk').query | null = null
let listSessionsFn: typeof import('@anthropic-ai/claude-agent-sdk').listSessions | null = null
let getSessionMessagesFn: typeof import('@anthropic-ai/claude-agent-sdk').getSessionMessages | null = null
let getSubagentMessagesFn: typeof import('@anthropic-ai/claude-agent-sdk').getSubagentMessages | null = null
let listSubagentsFn: typeof import('@anthropic-ai/claude-agent-sdk').listSubagents | null = null

async function getQuery() {
  if (!queryFn) {
    const sdk = await import('@anthropic-ai/claude-agent-sdk')
    queryFn = sdk.query
    listSessionsFn = sdk.listSessions
    getSessionMessagesFn = sdk.getSessionMessages
    getSubagentMessagesFn = sdk.getSubagentMessages
    listSubagentsFn = sdk.listSubagents
  }
  return queryFn
}

// Parse a data URL (data:image/png;base64,...) into a content block
function dataUrlToContentBlock(dataUrl: string): { type: 'image'; source: { type: 'base64'; media_type: string; data: string } } | null {
  const match = dataUrl.match(/^data:(image\/[a-z+]+);base64,(.+)$/i)
  if (!match) return null
  const base64 = match[2]
  // Skip images > 20MB base64 to avoid API rejection
  if (base64.length > 20 * 1024 * 1024) return null
  return {
    type: 'image',
    source: {
      type: 'base64',
      media_type: match[1],
      data: base64,
    },
  }
}

type UserContentBlock =
  | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } }
  | { type: 'text'; text: string }

/**
 * A user message's content: the attached images (data URLs) as image blocks followed by the
 * prompt as a text block; just the prompt when no image is usable. One builder for the query's
 * first message (runQuery) and an injected one (T0769).
 */
/** T0759 / T0769: a background Agent of the running query is still running. */
function hasBackgroundTask(session: { activeTasks: Map<string, { background?: boolean }> }): boolean {
  return Array.from(session.activeTasks.values()).some(t => t.background)
}

export function buildUserContent(prompt: string, images?: string[]): string | UserContentBlock[] {
  const imageBlocks = (images ?? [])
    .map(dataUrl => dataUrlToContentBlock(dataUrl))
    .filter(Boolean) as UserContentBlock[]
  if (imageBlocks.length === 0) return prompt
  return [
    ...imageBlocks,
    ...(prompt ? [{ type: 'text' as const, text: prompt }] : []),
  ]
}

// Resolve the Claude Code CLI path: single implementation in claude-runtime-router
// (`resolveEmbeddedClaudePath`, BUG-047 / BUG-052 layout rules; PLAN-036 T0389
// merged the three former copies). Packaged vs dev layout comes from the host
// configuration wired in main.ts.
//
// BUG-047 startup assertion: if the resolved CLI path is missing on disk,
// log a warning. This doesn't block startup (SDK will raise its own error
// downstream) but surfaces "SDK silently removed the file" regressions early.
let _claudeCodePathAsserted = false
function assertClaudeCodePathOnce(): void {
  if (_claudeCodePathAsserted) return
  _claudeCodePathAsserted = true
  const resolvedPath = resolveEmbeddedClaudePath()
  if (!resolvedPath || !fsSync.existsSync(resolvedPath)) {
    logger.error('[ClaudeAgent] resolveEmbeddedClaudePath returned invalid path:', resolvedPath || '(empty)')
  }
}

export interface SessionSummary {
  sdkSessionId: string
  timestamp: number
  preview: string
  messageCount: number
  customTitle?: string
  firstPrompt?: string
  gitBranch?: string
  createdAt?: number
  summary?: string
}

interface SessionMetadata {
  model?: string
  sdkSessionId?: string
  cwd?: string
  totalCost: number
  inputTokens: number
  outputTokens: number
  durationMs: number
  numTurns: number
  contextWindow: number
  maxOutputTokens: number
  contextTokens: number
  cacheReadTokens: number
  cacheCreationTokens: number
  // Per-API-call cache breakdown (from latest streaming event)
  callCacheRead: number
  callCacheWrite: number
  lastQueryCalls: number  // Number of API calls in the last query/turn
  // Per-model usage breakdown (from SDK modelUsage)
  // `longPrompt` (T0484): the part from calls with a prompt over 100K tokens (Haiku 5.5 tier)
  modelUsage?: Record<string, CallTokenUsage & { costUSD: number; longPrompt?: CallTokenUsage }>
  // T0498: the main agent's latest call of the running query; null when there is none (query
  // start, result). Null rather than absent so the renderer can tell this server from an older one.
  lastCall?: LastCallUsage | null
  // Ephemeral cache write breakdown (aggregate, not per-model)
  cacheWrite5mTokens?: number
  cacheWrite1hTokens?: number
}

interface PendingRequest {
  resolve: (value: PermissionResult) => void
}

interface QueuedMessage {
  prompt: string
  images?: string[]
  /**
   * T0769 / BUG-192: set on a message that could not be injected into the open query (its input
   * had closed) and now waits for that query to end. Only these are listed to the renderer
   * (`claude:queued-messages`) and can be cancelled (`cancelQueuedMessage`).
   */
  queuedId?: string
  /** The user message the renderer shows for it (`claude:message` id / content). */
  messageId?: string
  content?: string
}

/**
 * T0769: what the renderer gets for each queued message (`claude:queued-messages`).
 * T0815: `waitsFor` = `turn` (sent into the running query, runs after its current turn or folds
 * into it) or `query` (could not go in; sent with resume when the query ends).
 */
export interface ClaudeQueuedMessageInfo {
  id: string
  messageId?: string
  content: string
  waitsFor?: 'turn' | 'query'
}

/**
 * T0815 (PLAN-058 W0, D259): a message sent into the running query (`streamInput`, with its own
 * `uuid`), tracked by the CLI's `command_lifecycle` frames.
 * - `sending`: written, no receipt yet (`queued` / `started`)
 * - `queued`: the CLI queued it (receipt); it runs after the current turn, or folds into it
 * - `started`: its turn started (or it folded into the running turn); the next `result` answers it
 * - `fallback`: no receipt (rejected / timed out): it waits in `messageQueue` for the query to end;
 *   kept here only so a late receipt removes that copy (never sent twice)
 * - `cancel-requested`: cancelled by the user / Esc; a late `queued` receipt cancels it again
 */
type PendingSendState = 'sending' | 'queued' | 'started' | 'fallback' | 'cancel-requested'

interface PendingSend {
  uuid: string
  prompt: string
  images?: string[]
  messageId: string
  content: string
  query: Query
  state: PendingSendState
  timer?: ReturnType<typeof setTimeout>
}

/** T0815: a session's sent-message map (created on first use for session objects built elsewhere). */
function sendsOf(session: { pendingSends?: Map<string, PendingSend> }): Map<string, PendingSend> {
  if (!session.pendingSends) session.pendingSends = new Map()
  return session.pendingSends
}

/** T0815: how long a message sent into the running query waits for its `queued` receipt. */
export const INJECT_RECEIPT_TIMEOUT_MS = 2000

/** T0815: the init capability that says the CLI sends `command_lifecycle` frames for uuid-stamped messages. */
export const LIFECYCLE_CAPABILITY = 'msg_lifecycle_v1'

/**
 * T0815: a `command_lifecycle` frame's uuid and state, or null. CLI 2.1.316 writes
 * `{ type: 'system', subtype: 'command_lifecycle', command_uuid, state }` (states `queued` /
 * `started` / `completed` / `cancelled` / `discarded` / `refused`); the `{ type:
 * 'command_lifecycle', uuid, state }` shape is accepted too (same as `commandLifecycleSummary`).
 */
export function parseCommandLifecycle(message: unknown): { uuid: string; state: string } | null {
  if (!message || typeof message !== 'object') return null
  const m = message as { type?: unknown; subtype?: unknown; uuid?: unknown; command_uuid?: unknown; state?: unknown }
  const isLifecycle = m.type === 'command_lifecycle' || (m.type === 'system' && m.subtype === 'command_lifecycle')
  if (!isLifecycle) return null
  const uuid = typeof m.command_uuid === 'string' ? m.command_uuid : typeof m.uuid === 'string' ? m.uuid : ''
  if (!uuid || typeof m.state !== 'string') return null
  return { uuid, state: m.state }
}

/**
 * T0815: the only call of `Query.cancelAsyncMessage` (SDK 0.3.316 has it in `sdk.mjs` but not in
 * the `Query` type of `sdk.d.ts`). True = the CLI dropped the message from its queue; false = it
 * was not in the queue (already started, not there yet) or the call failed / does not exist.
 * 🔴 SDK upgrade: run `electron/__tests__/claude-send-during-turn.test.ts` (it checks the method).
 */
export async function cancelSdkQueuedMessage(instance: Query, uuid: string): Promise<boolean> {
  const fn = (instance as unknown as { cancelAsyncMessage?: (messageUuid: string) => Promise<unknown> }).cancelAsyncMessage
  if (typeof fn !== 'function') return false
  try {
    return (await fn.call(instance, uuid)) === true
  } catch {
    return false
  }
}

interface ActiveTask {
  toolUseId: string
  description: string
  summary?: string
  lastProgressTime: number
  stalled?: boolean
  lastToolName?: string
  /**
   * T0759 / BUG-190: runs as a background task (`task_started.is_backgrounded`,
   * `task_updated.patch.is_backgrounded`, or the tool_result's `tool_use_result.status:
   * 'async_launched'`). Its tool_result arrives at launch, so the entry stays until the
   * task_notification (or the end of the query).
   */
  background?: boolean
}

interface SessionInstance {
  abortController: AbortController
  state: ClaudeSessionState
  sdkSessionId?: string
  cwd: string
  metadata: SessionMetadata
  queryInstance?: Query
  pendingPermissions: Map<string, PendingRequest>
  pendingAskUser: Map<string, PendingRequest>
  permissionMode: AppPermissionMode
  effort: EffortLevel
  model?: string
  messageQueue: QueuedMessage[]
  currentPrompt?: string  // Track the currently running prompt for abort context
  isResting?: boolean
  activeTasks: Map<string, ActiveTask>
  worktreeInfo?: WorktreeInfo  // Set when running in worktree isolation
  originalCwd?: string         // Original workspace cwd before worktree redirect
  callUsage?: QueryCallTracker // T0484: per-call usage of the running query
  /**
   * T0769 / BUG-192: the latest turn of the running query has its `result` (false at query start
   * and when a message is injected). While the query is still open after that (a background
   * Agent keeps it open), a new message goes into the same query (`streamInput`) instead of
   * aborting it.
   */
  mainTurnDone?: boolean
  /** T0815: messages sent into the running query, by uuid (see `PendingSend`). */
  pendingSends: Map<string, PendingSend>
  /**
   * T0815: the CLI advertised `msg_lifecycle_v1` on its latest `system/init` (undefined before the
   * first one). False → a message sent during a query takes the pre-T0815 paths (T0769 / D214 P-2).
   */
  lifecycleReceipts?: boolean
  /**
   * T0814 (PLAN-058 W1): what the last ended query read at initialization. `queryInstance` is
   * cleared when its query ends; account info / slash commands / agents come from the SDK's cached
   * `initialization` (no request to the CLI), so the panel can still read them until the next query.
   */
  lastQueryInit?: QueryInitReads
}

type AccountInfoResult = Awaited<ReturnType<Query['accountInfo']>>
type AgentInfoResult = Awaited<ReturnType<Query['supportedAgents']>>

/** T0814: the init data of an ended query (each promise settles; a failed read is null / []). */
export interface QueryInitReads {
  accountInfo: Promise<AccountInfoResult | null>
  supportedCommands: Promise<SlashCommand[]>
  supportedAgents: Promise<AgentInfoResult>
}

/**
 * T0814: read an ended query's init data once (SDK 0.3.316: `accountInfo` / `supportedCommands` /
 * `supportedAgents` await the query's `initialization`, the CLI process is not asked). Only called
 * after the query got `system/init`, so `initialization` has settled.
 */
export function readQueryInit(instance: Pick<Query, 'accountInfo' | 'supportedCommands' | 'supportedAgents'>): QueryInitReads {
  const settle = <T, F>(read: () => Promise<T>, fallback: F): Promise<T | F> => {
    try {
      return read().catch(() => fallback)
    } catch {
      return Promise.resolve(fallback)
    }
  }
  return {
    accountInfo: settle(() => instance.accountInfo(), null),
    supportedCommands: settle(() => instance.supportedCommands(), [] as SlashCommand[]),
    supportedAgents: settle(() => instance.supportedAgents(), [] as AgentInfoResult),
  }
}

/**
 * T0814 (PLAN-058 W1): one `[claude:msg]` line per message was written for the CLI's
 * `command_lifecycle` frames (several per sent message). They are logged as one debug-level
 * summary instead (state + first 8 chars of the uuid); every other message type is unchanged.
 * Both shapes are accepted: `{ type: 'command_lifecycle', uuid, state }` (CLI) and
 * `{ type: 'system', subtype: 'command_lifecycle', command_uuid, state }`.
 */
export function commandLifecycleSummary(message: unknown): string | null {
  if (!message || typeof message !== 'object') return null
  const m = message as { type?: unknown; subtype?: unknown; uuid?: unknown; command_uuid?: unknown; state?: unknown }
  const isLifecycle = m.type === 'command_lifecycle' || (m.type === 'system' && m.subtype === 'command_lifecycle')
  if (!isLifecycle) return null
  const rawUuid = typeof m.command_uuid === 'string' ? m.command_uuid : typeof m.uuid === 'string' ? m.uuid : ''
  const state = typeof m.state === 'string' ? m.state : '?'
  return `[claude:lifecycle] state=${state} uuid=${rawUuid ? rawUuid.slice(0, 8) : 'none'}`
}

/**
 * Host dependencies (PLAN-036 T0400). ClaudeAgentManager does not import
 * `electron`: Electron main builds these with `createElectronClaudeDeps()`
 * (main.ts); a `HostDeps` satisfies this shape directly, so the headless
 * bat-server can pass its own (no notifier ⇒ no completion notifications).
 */
export type ClaudeAgentManagerDeps = Pick<HostDeps, 'emit' | 'getSettings' | 'notifier'>

/** Minimal window surface the Electron claude deps need (structurally matches BrowserWindow). */
export interface ClaudeHostWindow {
  isDestroyed(): boolean
  isFocused(): boolean
  show(): void
  focus(): void
  webContents: { send(channel: string, ...args: unknown[]): void }
}

/** Structural view of Electron's `Notification` class, so this module never imports it. */
export interface DesktopNotificationApi {
  isSupported(): boolean
  new (options: { title: string; body: string; silent?: boolean }): {
    // T0784: 'failed' too (Electron 42+ macOS: an unsigned app's UNNotification is not shown).
    on(event: 'click' | 'failed', listener: (...args: unknown[]) => void): unknown
    show(): void
  }
}

/**
 * Electron emit: send to every live window, then mirror to remote clients via
 * broadcastHub (the pre-T0400 `ClaudeAgentManager.send` behaviour).
 */
export function createElectronClaudeEmit(getWindows: () => ClaudeHostWindow[]): HostEmit {
  return (channel, ...args) => {
    for (const win of getWindows()) {
      if (!win.isDestroyed()) {
        win.webContents.send(channel, ...args)
      }
    }
    broadcastHub.broadcast(channel, ...args)
  }
}

/**
 * Electron desktop notifier (pre-T0400 `sendCompletionNotification` behaviour):
 * no-op when the OS has no notification support; clicking focuses the first
 * live window. `windowId` is not used — no caller targets a specific window.
 */
export function createElectronNotifier(
  NotificationApi: DesktopNotificationApi,
  getWindows: () => ClaudeHostWindow[],
): HostNotifier {
  return {
    notify(n: HostNotification) {
      if (!NotificationApi.isSupported()) return
      const notification = new NotificationApi({ title: n.title, body: n.body, silent: n.silent })
      notification.on('click', () => {
        // Focus the main window when notification is clicked
        for (const win of getWindows()) {
          if (!win.isDestroyed()) {
            win.show()
            win.focus()
            break
          }
        }
      })
      // T0784: Electron 42+ emits 'failed' when the OS refuses the notification (macOS: app
      // not signed; Windows: toast error). Log it instead of failing silently.
      notification.on('failed', (_event: unknown, error: unknown) => {
        logger.warn('[notification] failed to show:', typeof error === 'string' ? error : String(error))
      })
      notification.show()
    },
    hasFocusedWindow: () => getWindows().some(w => !w.isDestroyed() && w.isFocused()),
  }
}

// Persists SDK session IDs across stop/restart so we can resume conversations
const sdkSessionIds = new Map<string, string>()

export class ClaudeAgentManager {
  private sessions: Map<string, SessionInstance> = new Map()
  private deps: ClaudeAgentManagerDeps
  private healthCheckTimer: ReturnType<typeof setInterval> | null = null
  /** PLAN-068 W3 / T0905: the Tower turn cards' panel source (`setTurnResultListener`). */
  private turnResultListener: ((sessionId: string, text: string) => void) | null = null

  constructor(deps: ClaudeAgentManagerDeps) {
    this.deps = deps
    // BUG-059: globally disable embedded claude auto-updater so SDK-spawned children
    // don't self-rename (claude.exe → claude.exe.old.<ts>) + npm install -g, which orphans
    // app.asar.unpacked/.../bin/claude.exe and breaks subsequent BAT spawns. See pty-manager.ts.
    process.env.DISABLE_AUTOUPDATER = '1'
    // Health check: detect stalled subagents every 45s
    this.healthCheckTimer = setInterval(() => this.checkStalledTasks(), 45_000)
    // BUG-047: assert Claude CLI path is valid on disk; warn-only
    assertClaudeCodePathOnce()
  }

  private checkStalledTasks() {
    const now = Date.now()
    const STALL_THRESHOLD = 60_000 // 60s without progress
    for (const [sessionId, session] of this.sessions) {
      for (const [taskId, task] of session.activeTasks) {
        if (!task.stalled && now - task.lastProgressTime > STALL_THRESHOLD) {
          task.stalled = true
          if (task.toolUseId) {
            this.updateToolCall(sessionId, task.toolUseId, {
              description: `[stalled] ${task.summary || task.description}`,
            } as Partial<ClaudeToolCall>)
          }
        }
      }
    }
  }

  private send(channel: string, ...args: unknown[]) {
    this.deps.emit(channel, ...args)
  }

  /**
   * PLAN-068 W3 / T0905 (T0902 §2.3 / §4): called with a panel session's last assistant message — the
   * SDK `result` text of a `success` result — once per result (the Tower turn cards,
   * `TowerCardStore.offerPanelMessage`, electron/tower-cards.ts, decide whether the panel is a Tower).
   * null removes it. A throwing listener is logged (no text) and changes nothing else.
   */
  setTurnResultListener(listener: ((sessionId: string, text: string) => void) | null): void {
    this.turnResultListener = listener
  }

  private notifyTurnResult(sessionId: string, subtype: string, text: unknown): void {
    if (!this.turnResultListener || subtype !== 'success' || typeof text !== 'string' || text.trim() === '') return
    try {
      this.turnResultListener(sessionId, text)
    } catch (e) {
      logger.warn(`[tower-cards] panel turn result listener failed session=${sessionId.slice(0, 8)}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  /**
   * Resolve the claude binary path for a spawn, emit toast events when the
   * routing degraded / chose a stale-version system binary. PLAN-027 #2.
   *
   * Per-session dedup (R3): each sessionId emits at most one degraded and
   * one warning event. The two types are independent so both may fire on
   * the same session if their conditions independently apply.
   *
   * Throws SystemClaudeUnavailableError when fallback is disabled and the
   * system binary is unusable; caller decides whether to abort the spawn
   * or surface an error.
   */
  private async resolveRuntimeForSession(sessionId: string): Promise<ResolvedRuntime> {
    const settings = getRuntimeSettingsSnapshot()
    const resolved = await resolveClaudeRuntime(settings)

    if (resolved.source === 'system-fallback-to-embedded' && resolved.degraded) {
      if (shouldEmitRuntimeEvent(sessionId, 'degraded')) {
        const payload: ClaudeRuntimeDegradedEvent = {
          sessionId,
          reason: resolved.degraded.reason,
          detail: resolved.degraded.detail,
        }
        logger.log(`[runtime-router] degraded for session ${sessionId.slice(0, 8)}: ${payload.reason}${payload.detail ? ` (${payload.detail})` : ''}`)
        this.send('claude:runtime-degraded', payload)
      }
    } else if (resolved.source === 'system' && resolved.healthStatus === 'version-warning') {
      if (shouldEmitRuntimeEvent(sessionId, 'warning')) {
        const version = resolved.systemVersion || 'unknown'
        const payload: ClaudeRuntimeWarningEvent = {
          sessionId,
          version,
          message: `System claude ${version} is older than recommended (requires >= 2.1.280 for Claude 5 models such as Opus 5.5). SDK will still load, but newer models may be rejected by the server.`,
        }
        logger.log(`[runtime-router] version warning for session ${sessionId.slice(0, 8)}: ${version}`)
        this.send('claude:runtime-warning', payload)
      }
    }

    return resolved
  }

  /**
   * Send a macOS/Windows/Linux system notification when Agent completes.
   * Reads settings via the host (settings.json) to check if notifications are enabled.
   * Hosts without a notifier (headless) send nothing.
   */
  private sendCompletionNotification(session: { cwd: string }, result?: string) {
    try {
      const notifier = this.deps.notifier
      if (!notifier) return

      const settings = this.deps.getSettings()

      // Check if notifications are enabled (default: true)
      if (settings.notifyOnComplete === false) return

      // Check if only notify when window is not focused
      if (settings.notifyOnlyBackground !== false) {
        if (notifier.hasFocusedWindow?.()) return
      }

      const workspaceName = pathModule.basename(session.cwd)
      const body = result
        ? result.slice(0, 100) + (result.length > 100 ? '...' : '')
        : 'Task completed'

      notifier.notify({
        title: `✅ ${workspaceName}`,
        body,
        silent: settings.notifySound === false,
      })
    } catch (err) {
      logger.error('[notification] Failed to send:', err)
    }
  }

  private static readonly MSG_BUFFER_CAP = 300

  private addMessage(sessionId: string, msg: ClaudeMessage) {
    const session = this.sessions.get(sessionId)
    if (session) {
      session.state.messages.push(msg)
      if (session.state.messages.length > ClaudeAgentManager.MSG_BUFFER_CAP) {
        session.state.messages = session.state.messages.slice(-ClaudeAgentManager.MSG_BUFFER_CAP)
      }
    }
    this.send('claude:message', sessionId, msg)
  }

  private addToolCall(sessionId: string, tool: ClaudeToolCall) {
    const session = this.sessions.get(sessionId)
    if (session) {
      session.state.messages.push(tool)
      if (session.state.messages.length > ClaudeAgentManager.MSG_BUFFER_CAP) {
        session.state.messages = session.state.messages.slice(-ClaudeAgentManager.MSG_BUFFER_CAP)
      }
    }
    this.send('claude:tool-use', sessionId, tool)
  }

  private updateToolCall(sessionId: string, toolId: string, updates: Partial<ClaudeToolCall>) {
    const session = this.sessions.get(sessionId)
    if (session) {
      const idx = session.state.messages.findIndex(
        m => 'toolName' in m && m.id === toolId
      )
      if (idx !== -1) {
        Object.assign(session.state.messages[idx], updates)
      }
    }
    this.send('claude:tool-result', sessionId, { id: toolId, ...updates })
  }

  /**
   * A tool_result block. Agent / Task entries in `activeTasks` end here (CLAUDE.md "Sub-agent /
   * Active Tasks Tracking"), except a background one (T0759 / BUG-190): its tool_result is the
   * launch notice, so it stays `running` until its task_notification, or until the query ends
   * (`runQuery`'s finally).
   */
  private applyToolResult(sessionId: string, session: SessionInstance, toolUseId: string, resultStr: string, isError: boolean | undefined, launchedInBackground: boolean, logTag: string) {
    const activeTask = Array.from(session.activeTasks.entries()).find(([, t]) => t.toolUseId === toolUseId)
    if (activeTask && resultStr) {
      const [taskKey, task] = activeTask
      if ((task.background || launchedInBackground) && !isError) {
        task.background = true
        logger.log(`[activeTasks] Background launch${logTag} ${toolUseId.slice(0, 12)}: kept until task_notification`)
        this.updateToolCall(sessionId, toolUseId, { status: 'running', result: resultStr, isBackground: true })
        return
      }
      logger.log(`[activeTasks] Completed${logTag} ${toolUseId.slice(0, 12)} is_error=${isError}`)
      session.activeTasks.delete(taskKey)
    }
    const hasActiveTask = session.activeTasks.has(toolUseId)
    this.updateToolCall(sessionId, toolUseId, {
      status: hasActiveTask ? 'running' : (isError ? 'error' : 'completed'),
      result: resultStr,
    })
  }

  private deleteActiveTasksOf(session: SessionInstance, toolUseId: string) {
    for (const [key, task] of session.activeTasks) {
      if (task.toolUseId === toolUseId) session.activeTasks.delete(key)
    }
  }

  async startSession(sessionId: string, options: { cwd: string; prompt?: string; sdkSessionId?: string; permissionMode?: AppPermissionMode; model?: string; effort?: EffortLevel; useWorktree?: boolean; worktreePath?: string; worktreeBranch?: string }): Promise<boolean> {
    // Prevent duplicate session creation
    if (this.sessions.has(sessionId)) {
      return true
    }

    try {
      // Validate cwd — must be a non-empty absolute path to prevent sessions running in wrong directory
      // Reject bare "/" to avoid running in filesystem root
      if (!options.cwd || !pathModule.isAbsolute(options.cwd) || options.cwd === '/') {
        const errMsg = `[Claude] Cannot start session: invalid cwd "${options.cwd || '(empty)'}". A valid workspace path is required.`
        logger.log(errMsg)
        throw new Error(errMsg)
      }

      // Worktree isolation: reuse existing worktree or create a new one
      let worktreeInfo: WorktreeInfo | undefined
      let effectiveCwd = options.cwd
      if (options.useWorktree) {
        // Check if a persisted worktree path exists and is still valid
        if (options.worktreePath && fsSync.existsSync(options.worktreePath)) {
          // Reuse existing worktree (e.g. after app restart)
          worktreeInfo = worktreeManager.rehydrate(sessionId, options.cwd, options.worktreePath, options.worktreeBranch || '')
          effectiveCwd = options.worktreePath
          logger.log(`[Claude] Session ${sessionId.slice(0, 8)} reusing existing worktree at ${effectiveCwd}`)
        } else {
          try {
            worktreeInfo = await worktreeManager.createWorktree(sessionId, options.cwd)
            effectiveCwd = worktreeInfo.worktreePath
            logger.log(`[Claude] Session ${sessionId.slice(0, 8)} using worktree at ${effectiveCwd}`)
          } catch (err) {
            const errMsg = err instanceof Error ? err.message : String(err)
            logger.warn(`[Claude] Failed to create worktree, falling back to normal mode: ${errMsg}`)
            // Will send a warning message after session is created
          }
        }
      }

      const abortController = new AbortController()
      const state: ClaudeSessionState = {
        sessionId,
        messages: [],
        isStreaming: false,
      }

      // Only resume if explicitly requested (e.g. from /resume command)
      // Don't auto-resume from sdkSessionIds — each new session starts fresh
      const previousSdkSessionId = options.sdkSessionId || undefined
      if (previousSdkSessionId) {
        sdkSessionIds.set(sessionId, previousSdkSessionId)
      }

      this.sessions.set(sessionId, {
        abortController,
        state,
        sdkSessionId: previousSdkSessionId,
        cwd: effectiveCwd,
        metadata: {
          totalCost: 0,
          inputTokens: 0,
          outputTokens: 0,
          durationMs: 0,
          numTurns: 0,
          contextWindow: 0,
          maxOutputTokens: 0,
          contextTokens: 0,
          cacheReadTokens: 0,
          cacheCreationTokens: 0,
          callCacheRead: 0,
          callCacheWrite: 0,
          lastQueryCalls: 0,
          lastCall: null,
        },
        pendingPermissions: new Map(),
        pendingAskUser: new Map(),
        permissionMode: options.permissionMode || 'default',
        effort: options.effort || 'high',
        model: options.model,
        messageQueue: [],
        pendingSends: new Map(),
        activeTasks: new Map(),
        ...(worktreeInfo ? { worktreeInfo, originalCwd: options.cwd } : {}),
      })

      // Send worktree info/warning after session is created
      if (options.useWorktree && worktreeInfo) {
        this.send('claude:message', sessionId, {
          id: `sys-worktree-${sessionId}`,
          sessionId,
          role: 'system',
          content: `🌳 Running in worktree isolation: \`${worktreeInfo.branchName}\`\nPath: ${worktreeInfo.worktreePath}`,
          timestamp: Date.now(),
        } satisfies ClaudeMessage)
        this.send('claude:worktree-info', sessionId, {
          branchName: worktreeInfo.branchName,
          worktreePath: worktreeInfo.worktreePath,
          sourceBranch: worktreeInfo.sourceBranch,
          gitRoot: worktreeInfo.gitRoot,
        })
      } else if (options.useWorktree && !worktreeInfo) {
        this.send('claude:message', sessionId, {
          id: `sys-worktree-warn-${sessionId}`,
          sessionId,
          role: 'system',
          content: '⚠️ Failed to create worktree. Running in normal mode.',
          timestamp: Date.now(),
        } satisfies ClaudeMessage)
      }

      // If no initial prompt, just set up session and wait
      if (!options.prompt) {
        const resumeNote = previousSdkSessionId ? ' (resumed)' : ''
        const worktreeNote = worktreeInfo ? ` [worktree: ${worktreeInfo.branchName}]` : ''
        this.send('claude:message', sessionId, {
          id: `sys-init-${sessionId}`,
          sessionId,
          role: 'system',
          content: `Claude Code session ready${resumeNote}${worktreeNote}. Type a message to start.`,
          timestamp: Date.now(),
        } satisfies ClaudeMessage)
        // Load history from previous session if resuming
        if (previousSdkSessionId) {
          this.loadSessionHistory(sessionId, previousSdkSessionId, options.cwd).catch(e => {
            logger.warn('Failed to load session history on auto-resume:', e)
          })
        }
        return true
      }

      await this.runQuery(sessionId, options.prompt)
      return true
    } catch (error) {
      logger.error('Failed to start Claude session:', error)
      this.send('claude:error', sessionId, String(error))
      return false
    }
  }

  async sendMessage(sessionId: string, prompt: string, images?: string[]): Promise<boolean> {
    const session = this.sessions.get(sessionId)
    if (!session) {
      this.send('claude:error', sessionId, 'Session not found')
      return false
    }

    // Auto-wake resting sessions
    if (session.isResting) {
      session.isResting = false
    }

    const blank = !prompt.trim() && !images?.length

    // T0815 (PLAN-058 W0, D259 — replaces D214 P-2): a message sent while a query runs goes into
    // that query (`streamInput`, own uuid); the CLI queues it after the current turn or folds it
    // into the turn at a tool boundary (permission / AskUserQuestion card waiting). Never abort,
    // never a second query, pending cards stay, no "interrupted" prefix. Delivery is confirmed by
    // the `command_lifecycle` `queued` receipt (≤ INJECT_RECEIPT_TIMEOUT_MS); a rejected write or no
    // receipt → the message waits for the query to end and goes out with resume (T0769 fallback).
    // Also covers T0769 (a background Agent keeps the query open after the result).
    if (session.state.isStreaming && session.lifecycleReceipts !== false) {
      if (blank) {
        // BUG-177: never send a blank message (it would run a whole turn)
        logger.log(`[Claude] blank message while a query runs: not sent sessionId=${sessionId.slice(0, 8)}`)
        return true
      }
      if (session.queryInstance) {
        this.sendIntoRunningQuery(sessionId, session, session.queryInstance, prompt, images)
      } else {
        // the query is still being created (runtime / SDK load): wait for it to end, no abort
        this.queueUntilQueryEnds(sessionId, session, prompt, images, 'query not created yet')
      }
      return true
    }

    // T0769 / BUG-192 (a CLI without `command_lifecycle` receipts, `lifecycleReceipts === false`):
    // the turn has its result but a background Agent keeps the query open → send the message into
    // the same query. Only while a background Agent runs: without one the SDK closes the input at
    // the result, and a message written before the query ends is lost without an error.
    if (session.state.isStreaming && session.mainTurnDone && session.queryInstance && hasBackgroundTask(session)) {
      if (blank) {
        // BUG-177: never send a blank message (it would run a whole turn); nothing to inject
        logger.log(`[Claude] blank message while the query is open: not sent sessionId=${sessionId.slice(0, 8)}`)
        return true
      }
      this.injectIntoOpenQuery(sessionId, session, session.queryInstance, prompt, images)
      return true
    }

    if (session.state.isStreaming) {
      // Pre-T0815 path, only for a CLI without `command_lifecycle` receipts (D214 P-2):
      // Abort current query and immediately send the new message
      // Prepend the aborted prompt as context so Claude doesn't forget it
      const abortedPrompt = session.currentPrompt
      session.abortController.abort()
      session.pendingPermissions.clear()
      session.pendingAskUser.clear()
      this.clearMessageQueue(sessionId, session)
      const contextualPrompt = abortedPrompt && abortedPrompt !== prompt
        ? `[使用者先前的訊息（已中斷）: "${abortedPrompt}"]\n\n${prompt}`
        : prompt
      session.messageQueue.push({ prompt: contextualPrompt, images })
      return true
    }

    this.broadcastUserMessage(sessionId, prompt, images)

    await this.runQuery(sessionId, prompt, images)
    return true
  }

  /**
   * Broadcast user message so all windows (including remote host) can see it.
   * The sender's frontend already adds it locally; dedup by id prevents doubles.
   */
  private broadcastUserMessage(sessionId: string, prompt: string, images?: string[]): ClaudeMessage {
    const userMsg: ClaudeMessage = {
      id: `user-${Date.now()}`,
      sessionId,
      role: 'user',
      content: prompt + (images?.length ? `\n[${images.length} image${images.length > 1 ? 's' : ''} attached]` : ''),
      timestamp: Date.now(),
    }
    this.addMessage(sessionId, userMsg)
    return userMsg
  }

  /**
   * T0769 / BUG-192: send a message into the running query with `Query.streamInput` (the query
   * stays open after its result while a background Agent runs; the CLI queues the message if it
   * is busy). Pending permission / AskUserQuestion requests stay (the background Agent may be
   * waiting on one) and the message goes out as typed (no "interrupted" prefix).
   *
   * When the query's input has already closed, `streamInput` rejects at once without sending
   * anything: the message then waits for the query to end and goes out with the existing
   * resume path; the renderer lists it (`claude:queued-messages`) and can cancel it.
   */
  private injectIntoOpenQuery(sessionId: string, session: SessionInstance, queryInstance: Query, prompt: string, images?: string[]) {
    const userMsg = this.broadcastUserMessage(sessionId, prompt, images)
    this.resetQueryUsage(session) // the injected turn gets its own Cache History row (T0744 / T0498)
    session.currentPrompt = prompt
    session.mainTurnDone = false
    const message: SDKUserMessage = {
      type: 'user',
      message: { role: 'user', content: buildUserContent(prompt, images) as SDKUserMessage['message']['content'] },
      parent_tool_use_id: null,
    }
    async function* single() { yield message }
    const background = Array.from(session.activeTasks.values()).filter(t => t.background).length
    logger.log(`[Claude] inject into open query sessionId=${sessionId.slice(0, 8)} background=${background} images=${images?.length ?? 0}`)
    queryInstance.streamInput(single()).catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : String(error)
      const current = this.sessions.get(sessionId)
      if (current !== session) return // session reset / killed meanwhile
      if (session.queryInstance === queryInstance && session.state.isStreaming) {
        // still the same query, now closing: its result was the last one
        session.mainTurnDone = true
      }
      if (!session.state.isStreaming) {
        // the query already ended (its finally found no queued message): send it now
        logger.log(`[Claude] inject failed after the query ended (${reason}); sending with resume`)
        void this.runQuery(sessionId, prompt, images)
        return
      }
      const queuedId = `queued-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      session.messageQueue.push({ prompt, images, queuedId, messageId: userMsg.id, content: userMsg.content })
      logger.log(`[Claude] inject failed (${reason}); queued ${queuedId} until the query ends`)
      this.emitQueuedMessages(sessionId, session)
    })
  }

  /**
   * T0815 (PLAN-058 W0): send a message into the running query with its own uuid. The CLI answers
   * with `command_lifecycle` frames (`onCommandLifecycle`); until its `queued` receipt the message
   * is `sending`. No receipt within INJECT_RECEIPT_TIMEOUT_MS (armed once the CLI's init said it
   * sends receipts) or a rejected write → `fallbackPendingSend`. The Cache History row is reset when
   * its turn starts (`started`), not here: the running turn is still streaming.
   */
  private sendIntoRunningQuery(sessionId: string, session: SessionInstance, queryInstance: Query, prompt: string, images?: string[]) {
    const userMsg = this.broadcastUserMessage(sessionId, prompt, images)
    const uuid = randomUUID()
    const entry: PendingSend = { uuid, prompt, images, messageId: userMsg.id, content: userMsg.content, query: queryInstance, state: 'sending' }
    sendsOf(session).set(uuid, entry)
    const message: SDKUserMessage = {
      type: 'user',
      message: { role: 'user', content: buildUserContent(prompt, images) as SDKUserMessage['message']['content'] },
      parent_tool_use_id: null,
      uuid,
    }
    async function* single() { yield message }
    const background = Array.from(session.activeTasks.values()).filter(t => t.background).length
    logger.log(`[Claude] send into the running query sessionId=${sessionId.slice(0, 8)} uuid=${uuid.slice(0, 8)} turnDone=${!!session.mainTurnDone} background=${background} cards=${session.pendingPermissions.size + session.pendingAskUser.size} images=${images?.length ?? 0}`)
    if (session.lifecycleReceipts === true) this.armReceiptTimer(sessionId, session, entry)
    this.emitQueuedMessages(sessionId, session)
    queryInstance.streamInput(single()).catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : String(error)
      if (sendsOf(session).get(uuid) !== entry || entry.state !== 'sending') return
      this.fallbackPendingSend(sessionId, session, entry, `write rejected: ${reason}`)
    })
  }

  private armReceiptTimer(sessionId: string, session: SessionInstance, entry: PendingSend) {
    if (entry.timer) return
    entry.timer = setTimeout(() => {
      entry.timer = undefined
      if (sendsOf(session).get(entry.uuid) !== entry || entry.state !== 'sending') return
      this.fallbackPendingSend(sessionId, session, entry, `no receipt in ${INJECT_RECEIPT_TIMEOUT_MS} ms`)
    }, INJECT_RECEIPT_TIMEOUT_MS)
  }

  private clearReceiptTimer(entry: PendingSend) {
    if (entry.timer) clearTimeout(entry.timer)
    entry.timer = undefined
  }

  /**
   * T0815: the message did not reach the CLI (write rejected, no receipt, `refused` / `discarded`
   * before it started) → wait for the query to end and send it with resume; when no query runs,
   * send it now. A cancelled one is just dropped. While its query runs the entry stays as
   * `fallback`, so a late `queued` receipt removes the queued copy instead of sending it twice.
   */
  private fallbackPendingSend(sessionId: string, session: SessionInstance, entry: PendingSend, reason: string) {
    if (this.sessions.get(sessionId) !== session) return
    this.clearReceiptTimer(entry)
    if (entry.state === 'cancel-requested') {
      sendsOf(session).delete(entry.uuid)
      return
    }
    entry.state = 'fallback'
    if (session.state.isStreaming) {
      if (session.queryInstance !== entry.query) sendsOf(session).delete(entry.uuid)
      session.messageQueue.push({ prompt: entry.prompt, images: entry.images, queuedId: entry.uuid, messageId: entry.messageId, content: entry.content })
      logger.log(`[Claude] message ${entry.uuid.slice(0, 8)} not delivered (${reason}); queued until the query ends`)
      this.emitQueuedMessages(sessionId, session)
      return
    }
    sendsOf(session).delete(entry.uuid)
    logger.log(`[Claude] message ${entry.uuid.slice(0, 8)} not delivered (${reason}) and the query has ended: sending with resume`)
    this.emitQueuedMessages(sessionId, session)
    void this.runQuery(sessionId, entry.prompt, entry.images)
  }

  /** T0815: a message sent while the query is still being created: wait for it to end (listed, cancellable). */
  private queueUntilQueryEnds(sessionId: string, session: SessionInstance, prompt: string, images: string[] | undefined, reason: string) {
    const userMsg = this.broadcastUserMessage(sessionId, prompt, images)
    const queuedId = randomUUID()
    session.messageQueue.push({ prompt, images, queuedId, messageId: userMsg.id, content: userMsg.content })
    logger.log(`[Claude] message ${queuedId.slice(0, 8)} queued until the query ends (${reason}) sessionId=${sessionId.slice(0, 8)}`)
    this.emitQueuedMessages(sessionId, session)
  }

  /**
   * T0815: the CLI's `command_lifecycle` frame for a message sent into the running query. Frames for
   * uuids this session did not send (the CLI's own commands) are ignored.
   */
  private onCommandLifecycle(sessionId: string, session: SessionInstance, uuid: string, state: string) {
    const entry = sendsOf(session).get(uuid)
    if (!entry) return
    const short = uuid.slice(0, 8)
    if (state === 'queued') {
      this.clearReceiptTimer(entry)
      if (entry.state === 'fallback') {
        // a late receipt: the CLI has it after all — drop the copy waiting for the query to end
        this.removeQueuedCopy(session, uuid)
        entry.state = 'queued'
        logger.log(`[Claude] message ${short} receipt after fallback: the queued copy is dropped (not sent twice)`)
        this.emitQueuedMessages(sessionId, session)
      } else if (entry.state === 'cancel-requested') {
        void cancelSdkQueuedMessage(entry.query, uuid).then(ok => logger.log(`[Claude] message ${short} queued after cancel: cancelled=${ok}`))
      } else if (entry.state === 'sending') {
        entry.state = 'queued'
      }
      return
    }
    if (state === 'started') {
      this.clearReceiptTimer(entry)
      if (entry.state === 'fallback') this.removeQueuedCopy(session, uuid)
      if (entry.state === 'cancel-requested') logger.log(`[Claude] message ${short} started before its cancel reached the CLI`)
      entry.state = 'started'
      if (session.mainTurnDone) {
        // its own turn (the previous one has its result): its own Cache History row (T0744 / T0498)
        this.resetQueryUsage(session)
        session.mainTurnDone = false
      }
      // else: folded into the running turn (CLI: at a tool boundary) — it shares that turn's row
      session.currentPrompt = entry.prompt
      this.emitQueuedMessages(sessionId, session)
      return
    }
    if (state === 'completed' || state === 'cancelled') {
      this.clearReceiptTimer(entry)
      if (entry.state === 'fallback') this.removeQueuedCopy(session, uuid)
      sendsOf(session).delete(uuid)
      if (state === 'cancelled') logger.log(`[Claude] message ${short} cancelled by the CLI`)
      this.emitQueuedMessages(sessionId, session)
      return
    }
    if (state === 'discarded' || state === 'refused') {
      logger.log(`[Claude] message ${short} ${state} by the CLI (was ${entry.state})`)
      if (entry.state === 'started' || entry.state === 'cancel-requested') {
        this.clearReceiptTimer(entry)
        sendsOf(session).delete(uuid)
        this.emitQueuedMessages(sessionId, session)
        return
      }
      if (entry.state === 'fallback') return // already waiting for the query to end
      this.fallbackPendingSend(sessionId, session, entry, state)
    }
  }

  private removeQueuedCopy(session: SessionInstance, queuedId: string) {
    const index = session.messageQueue.findIndex(m => m.queuedId === queuedId)
    if (index !== -1) session.messageQueue.splice(index, 1)
  }

  /** T0815: the messages the renderer lists as waiting ("待送"): sent and not started, then the queue. */
  private queuedMessageInfos(session: SessionInstance): ClaudeQueuedMessageInfo[] {
    const inQuery: ClaudeQueuedMessageInfo[] = [...sendsOf(session).values()]
      .filter(e => e.state === 'sending' || e.state === 'queued')
      .map(e => ({ id: e.uuid, messageId: e.messageId, content: e.content, waitsFor: 'turn' as const }))
    const queued: ClaudeQueuedMessageInfo[] = session.messageQueue
      .filter(m => m.queuedId)
      .map(m => ({ id: m.queuedId!, ...(m.messageId ? { messageId: m.messageId } : {}), content: m.content ?? m.prompt, waitsFor: 'query' as const }))
    return [...inQuery, ...queued]
  }

  private emitQueuedMessages(sessionId: string, session: SessionInstance) {
    this.send('claude:queued-messages', sessionId, this.queuedMessageInfos(session))
  }

  /**
   * Empty the message queue; tells the renderer only when a listed (queued) message goes away.
   * T0815: the messages sent into the query go too (`dropSends`, default) — stop / abort / rest /
   * reset / dispose end the query; Esc (`stopSession`) cancels them itself first.
   */
  private clearMessageQueue(sessionId: string, session: SessionInstance, dropSends = true) {
    const hadListed = this.queuedMessageInfos(session).length > 0
    session.messageQueue.length = 0
    if (dropSends) {
      for (const entry of sendsOf(session).values()) this.clearReceiptTimer(entry)
      sendsOf(session).clear()
    }
    if (hadListed) this.emitQueuedMessages(sessionId, session)
  }

  /** T0815: messages that still need a turn of their own (not started yet, not cancelled). */
  private waitingSendCount(session: SessionInstance): number {
    let n = session.messageQueue.length
    for (const e of sendsOf(session).values()) if (e.state === 'sending' || e.state === 'queued') n++
    return n
  }

  /**
   * T0769 / D214 P-1: nothing else will answer (no query, or the latest turn has its result and no
   * sent message is still waiting or running), so the renderer can stop showing the turn as running.
   */
  private turnIdle(session: SessionInstance): boolean {
    if (!session.state.isStreaming) return true
    if (!session.mainTurnDone) return false
    if (session.messageQueue.length > 0) return false
    for (const e of sendsOf(session).values()) if (e.state === 'sending' || e.state === 'queued' || e.state === 'started') return false
    return true
  }

  /**
   * T0769 / D214 P-1: the user cancels a queued message ("待送"). T0815: one sent into the running
   * query is cancelled in the CLI (`cancelSdkQueuedMessage`); when the CLI no longer has it in its
   * queue it has started (`cancelled: false`, it leaves the list). One without a receipt yet is
   * marked cancelled (its receipt, if it comes, cancels it). `idle`: see `turnIdle`.
   */
  async cancelQueuedMessage(sessionId: string, queuedId: string): Promise<{ cancelled: boolean; idle: boolean }> {
    const session = this.sessions.get(sessionId)
    if (!session) return { cancelled: false, idle: true }
    const short = queuedId.slice(0, 12)
    const index = session.messageQueue.findIndex(m => m.queuedId === queuedId)
    if (index !== -1) {
      session.messageQueue.splice(index, 1)
      sendsOf(session).delete(queuedId) // a fallback copy's entry
      logger.log(`[Claude] queued message ${short} cancelled sessionId=${sessionId.slice(0, 8)}`)
      this.emitQueuedMessages(sessionId, session)
      return { cancelled: true, idle: this.turnIdle(session) }
    }
    const entry = sendsOf(session).get(queuedId)
    if (!entry || (entry.state !== 'sending' && entry.state !== 'queued')) return { cancelled: false, idle: this.turnIdle(session) }
    const hadReceipt = entry.state === 'queued'
    entry.state = 'cancel-requested'
    this.clearReceiptTimer(entry)
    this.emitQueuedMessages(sessionId, session)
    const ok = await cancelSdkQueuedMessage(entry.query, queuedId)
    logger.log(`[Claude] message ${short} cancel in the CLI: ${ok ? 'cancelled' : hadReceipt ? 'not in its queue (started)' : 'no receipt yet (marked cancelled)'} sessionId=${sessionId.slice(0, 8)}`)
    if (ok || !hadReceipt) {
      if (ok && sendsOf(session).get(queuedId) === entry) sendsOf(session).delete(queuedId)
      return { cancelled: true, idle: this.turnIdle(session) }
    }
    // already dequeued for its turn: it runs (the `started` frame may still be on its way)
    if (sendsOf(session).get(queuedId) === entry && entry.state === 'cancel-requested') entry.state = 'started'
    this.emitQueuedMessages(sessionId, session)
    return { cancelled: false, idle: this.turnIdle(session) }
  }


  private async runQuery(sessionId: string, prompt: string, images?: string[]): Promise<void> {
    const session = this.sessions.get(sessionId)
    if (!session) return

    session.state.isStreaming = true
    session.abortController = new AbortController()
    session.currentPrompt = prompt
    session.mainTurnDone = false
    // T0769: the CLI got as far as `system/init` (G0: an interrupt can end it with exit code 1 later)
    let sawInit = false

    // Collect stderr output for better error diagnostics
    let stderrOutput = ''

    // Declare resumeId outside try so it's accessible in catch for retry logic
    const resumeId = session.sdkSessionId
    const electronFallback = isElectronFallback()
    // T0814: this run's query, so `finally` clears `session.queryInstance` only when it is still ours
    let generator: Query | undefined

    try {
      const query = await getQuery()
      const resolvedRuntime = await this.resolveRuntimeForSession(sessionId)
      const claudeCodePath = resolvedRuntime.path
      const nodeExecutable = getNodeExecutable()
      if (electronFallback) {
        // T0814: only in the SDK spawn env (`sdkSpawnEnv`), never in the global process.env
        logger.log('[Claude] Using Electron binary as Node.js runtime (ELECTRON_RUN_AS_NODE=1 in the spawn env)')
      }
      logger.log(`[Claude] runQuery: cwd=${session.cwd}, resumeId=${resumeId || 'none'}, claudeCodePath=${claudeCodePath || 'none'} (source=${resolvedRuntime.source}), nodeExecutable=${nodeExecutable}`)
      const canUseTool: CanUseTool = async (toolName, input, opts) => {
        // Check if this is an AskUserQuestion tool — always show UI
        if (toolName === 'AskUserQuestion') {
          return new Promise((resolve) => {
            session.pendingAskUser.set(opts.toolUseID, { resolve })
            this.send('claude:ask-user', sessionId, {
              toolUseId: opts.toolUseID,
              questions: (input as Record<string, unknown>).questions,
            })
          })
        }

        // In bypassPlan mode, auto-approve all tool calls except ExitPlanMode
        // ExitPlanMode requires user confirmation before switching to bypass execution
        if (session.permissionMode === 'bypassPlan') {
          if (toolName === 'ExitPlanMode') {
            return new Promise((resolve) => {
              session.pendingPermissions.set(opts.toolUseID, {
                resolve: (result: PermissionResult) => {
                  if ((result as { behavior: string }).behavior === 'allow') {
                    // bypassPlan + Yes → bypassPermissions (user chose bypass path)
                    session.permissionMode = 'bypassPermissions'
                    this.send('claude:modeChange', sessionId, 'bypassPermissions')
                  }
                  // deny: don't change mode, stay in bypassPlan
                  resolve(result)
                }
              })
              this.send('claude:permission-request', sessionId, {
                toolUseId: opts.toolUseID,
                toolName,
                input,
                suggestions: opts.suggestions,
                decisionReason: 'Exit plan mode and switch to bypass execution?',
              })
            })
          }
          return { behavior: 'allow', updatedInput: input as Record<string, unknown> }
        }

        // In bypassPermissions mode (e.g. after bypassPlan → ExitPlanMode approval),
        // auto-approve all tool calls without prompting
        if (session.permissionMode === 'bypassPermissions') {
          return { behavior: 'allow', updatedInput: input as Record<string, unknown> }
        }

        // In acceptEdits mode, auto-approve file edit and read-only tools
        if (session.permissionMode === 'acceptEdits') {
          const autoApprovedTools = ['Write', 'Edit', 'NotebookEdit', 'Read', 'Glob', 'Grep']
          if (autoApprovedTools.includes(toolName)) {
            return { behavior: 'allow', updatedInput: input as Record<string, unknown> }
          }
          // All other tools (Bash, Agent, etc.) still require user confirmation
        }

        // For all other tools, send permission request to frontend
        return new Promise((resolve) => {
          const wrappedResolve = toolName === 'ExitPlanMode'
            ? (result: PermissionResult) => {
                if ((result as { behavior: string }).behavior === 'allow') {
                  if ((result as { dontAskAgain?: boolean }).dontAskAgain) {
                    session.permissionMode = 'acceptEdits'
                  } else {
                    session.permissionMode = 'default'
                  }
                  this.send('claude:modeChange', sessionId, session.permissionMode)
                }
                // deny: don't change mode, stay in plan
                resolve(result)
              }
            : resolve
          session.pendingPermissions.set(opts.toolUseID, { resolve: wrappedResolve })
          this.send('claude:permission-request', sessionId, {
            toolUseId: opts.toolUseID,
            toolName,
            input,
            suggestions: opts.suggestions,
            decisionReason: opts.decisionReason,
          })
        })
      }

      // Load installed plugins from <plugins dir>/installed_plugins.json (BUG-191: the spawn env's
      // `CLAUDE_CODE_PLUGIN_CACHE_DIR`, else <Claude config dir>/plugins — BUG-178)
      const installedPlugins: Array<{ type: 'local'; path: string }> = []
      try {
        const pluginsJsonPath = pathModule.join(panelClaudePluginsDir(resolvedRuntime, session.cwd), 'installed_plugins.json')
        const pluginsData = JSON.parse(fsSync.readFileSync(pluginsJsonPath, 'utf-8'))
        if (pluginsData.plugins) {
          for (const entries of Object.values(pluginsData.plugins)) {
            for (const entry of entries as Array<{ installPath?: string }>) {
              if (entry.installPath) {
                installedPlugins.push({ type: 'local', path: entry.installPath })
              }
            }
          }
        }
        if (installedPlugins.length > 0) {
          logger.log(`[Claude] Loaded ${installedPlugins.length} plugins: ${installedPlugins.map(p => pathModule.basename(pathModule.dirname(p.path)) + '/' + pathModule.basename(p.path)).join(', ')}`)
        }
      } catch (e) {
        // No plugins file or parse error — continue without plugins
        logger.log('[Claude] No installed plugins found or failed to parse:', e)
      }

      const currentMode = session.permissionMode
      // Map app-level bypassPlan to SDK's plan mode
      const sdkMode: PermissionMode = currentMode === 'bypassPlan' ? 'plan' : currentMode
      // T0724: typed as the SDK's `Options` so a renamed / removed option fails
      // `npm run typecheck:electron` on the next SDK upgrade. Conditional spreads
      // carry `satisfies Partial<Options>` because TS does not excess-property-check
      // a spread (T0721 R3).
      const queryOptions: Options = {
        abortController: session.abortController,
        cwd: session.cwd,
        systemPrompt: { type: 'preset', preset: 'claude_code' },
        tools: { type: 'preset', preset: 'claude_code' },
        permissionMode: sdkMode,
        ...(currentMode === 'bypassPermissions' ? { allowDangerouslySkipPermissions: true } satisfies Partial<Options> : {}),
        includePartialMessages: true,
        promptSuggestions: true,
        settingSources: ['user', 'project', 'local'],
        thinking: { type: 'adaptive' },
        effort: session.effort,
        toolConfig: { askUserQuestion: { previewFormat: 'html' } },
        agentProgressSummaries: true,
        // T0769 / BUG-192: the task bar stops one task at a time (`stop_task`), so an interrupt
        // (Esc) only ends the current turn and spares running background Agents.
        perTaskStopAffordance: true,
        ...(session.model ? { model: session.model } satisfies Partial<Options> : {}),
        ...(installedPlugins.length > 0 ? { plugins: installedPlugins } satisfies Partial<Options> : {}),
        canUseTool,
        ...(claudeCodePath ? { pathToClaudeCodeExecutable: claudeCodePath } satisfies Partial<Options> : {}),
        ...(sdkSpawnEnv(resolvedRuntime, { electronRunAsNode: electronFallback }) satisfies Partial<Options>),
        // SDK declares `executable` as a runtime name ('bun' | 'deno' | 'node'); BAT passes
        // the full node / Electron path. At runtime the SDK uses it as the spawn command only
        // when the CLI path is a `.js` file and ignores it for the native binary, so passing
        // a path is the existing behavior; the cast only narrows the type (T0721 R3).
        ...(nodeExecutable !== 'node' || electronFallback ? { executable: nodeExecutable as Options['executable'] } satisfies Partial<Options> : {}),
        stderr: (data: string) => {
          logger.error('[Claude Code stderr]', data)
          stderrOutput += data
        },
      }

      if (resumeId) {
        queryOptions.resume = resumeId
        // Only auto-continue when there's no new user prompt
        // When the user sends a message, we want to resume context but process their new input
        if (!prompt || prompt.trim() === '' || prompt.trim() === ' ') {
          queryOptions.continue = true
        }
      }

      // Build prompt: if images are attached, construct a multi-content SDKUserMessage
      // Use a single space as fallback to prevent empty text block errors from the API
      let promptArg: unknown = prompt || ' '
      if (images && images.length > 0) {
        // Images are now passed as data URLs (data:image/...;base64,...) from the frontend
        const contentBlocks = buildUserContent(prompt, images)
        if (typeof contentBlocks !== 'string') {
          const userMessage = {
            type: 'user' as const,
            message: {
              role: 'user' as const,
              content: contentBlocks,
            },
          }
          async function* singleMessage() {
            yield userMessage
          }
          promptArg = singleMessage()
        }
      }

      this.resetQueryUsage(session)

      generator = query({
        prompt: promptArg as Parameters<typeof query>[0]['prompt'],
        options: queryOptions,
      })

      // Store the query instance so we can call runtime methods
      session.queryInstance = generator
      session.lastQueryInit = undefined

      for await (const message of generator) {
        // Check abort
        if (session.abortController.signal.aborted) break
        if (message.type === 'system' && message.subtype === 'init') sawInit = true
        this.processMessage(sessionId, session, message)
      }
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : String(error)
      const isAbort = errMsg === 'aborted'
        || errMsg === 'The operation was aborted'
        || errMsg.includes('aborted')
        || session?.abortController.signal.aborted
      if (!isAbort) {
        // If we were trying to resume and the process crashed, retry without resume.
        // Only before `system/init` (T0769): after it the resume worked and the CLI ended later
        // (e.g. exit code 1 after an interrupt) — re-running the prompt fresh would be wrong.
        if (resumeId && errMsg.includes('exited with code') && !sawInit) {
          logger.warn('Claude query failed with resume, retrying without resume:', errMsg)
          if (stderrOutput) logger.warn('stderr:', stderrOutput)
          session.sdkSessionId = undefined
          sdkSessionIds.delete(sessionId)
          session.state.isStreaming = false
          this.addMessage(sessionId, {
            id: `sys-retry-${Date.now()}`,
            sessionId,
            role: 'system',
            content: 'Previous session could not be resumed. Starting fresh...',
            timestamp: Date.now(),
          })
          // Retry without resume
          return this.runQuery(sessionId, prompt, images)
        }
        logger.error('Claude query error:', error)
        if (stderrOutput) logger.error('stderr output:', stderrOutput)
        if (error instanceof Error && error.stack) {
          logger.error('Stack:', error.stack)
        }
        // Detect node spawn failures and provide helpful guidance
        const combined = `${errMsg}\n${stderrOutput}`
        const isNodeError = /ENOENT|spawn.*node|node.*spawn|cannot find.*node|node\.exe.*not found/i.test(combined)
          || (errMsg.includes('spawn') && getNodeExecutable() === 'node')
        const displayMsg = isNodeError
          ? `Node.js not found.\n\nThe Claude Agent SDK requires Node.js to run. Please install it:\n\n` +
            (process.platform === 'win32'
              ? `  winget install OpenJS.NodeJS.LTS\n\nor download from https://nodejs.org`
              : process.platform === 'darwin'
                ? `  brew install node\n\nor download from https://nodejs.org`
                : `  Install via your package manager or https://nodejs.org`) +
            `\n\nRestart Better Agent Terminal after installation.`
          : stderrOutput
            ? `${errMsg}\n${stderrOutput.slice(0, 500)}`
            : errMsg
        this.send('claude:error', sessionId, displayMsg)
      }
    } finally {
      // T0814 (PLAN-058 W1): the query has ended — later setModel / setPermissionMode /
      // getContextUsage / stopTask must not send control requests to it. Only when it is still
      // this run's query (a retry, a queued message or disposeSession may already have replaced
      // or dropped it). The init data it read (account / slash commands / agents) stays readable.
      if (session && generator && session.queryInstance === generator) {
        session.queryInstance = undefined
        session.lastQueryInit = sawInit ? readQueryInit(generator) : undefined
      }
      if (session) {
        // T0815: messages sent into this query that never started (the CLI ended first) wait in the
        // queue and go out with resume like any queued message; started / cancelled ones are done.
        let sendsSettled = false
        if (generator) {
          const aborted = session.abortController.signal.aborted
          for (const entry of [...sendsOf(session).values()]) {
            if (entry.query !== generator) continue
            sendsSettled = true
            this.clearReceiptTimer(entry)
            const waiting = entry.state === 'sending' || entry.state === 'queued'
            // dropped from the map: a late write rejection / timer finds nothing to send (a
            // `fallback` entry's copy already waits in messageQueue)
            sendsOf(session).delete(entry.uuid)
            if (waiting && !aborted) {
              entry.state = 'fallback'
              session.messageQueue.push({ prompt: entry.prompt, images: entry.images, queuedId: entry.uuid, messageId: entry.messageId, content: entry.content })
              logger.log(`[Claude] message ${entry.uuid.slice(0, 8)} did not start before the query ended; sending with resume`)
            }
          }
        }
        session.state.isStreaming = false
        session.currentPrompt = undefined
        session.activeTasks.clear()
        // Mark any tool calls still in 'running' state as error (e.g. subprocess crashed)
        for (const msg of session.state.messages) {
          if ('toolName' in msg && (msg as ClaudeToolCall).status === 'running') {
            const toolMsg = msg as ClaudeToolCall
            toolMsg.status = 'error'
            toolMsg.result = toolMsg.result || 'Agent terminated unexpectedly'
            this.send('claude:tool-result', sessionId, {
              id: toolMsg.id,
              status: 'error',
              result: toolMsg.result,
            })
          }
        }
        // Process queued messages
        const listedBefore = sendsSettled
        const next = session.messageQueue.shift()
        if (next) {
          if (next.queuedId) {
            logger.log(`[Claude] sending queued ${next.queuedId} after the query ended`)
          }
          if (next.queuedId || listedBefore) this.emitQueuedMessages(sessionId, session)
          this.runQuery(sessionId, next.prompt, next.images)
        } else if (listedBefore) {
          this.emitQueuedMessages(sessionId, session)
        }
      }
    }
  }

  // Clear per-query fields so renderer can distinguish streaming vs result (T0498)
  private resetQueryUsage(session: SessionInstance) {
    session.metadata.modelUsage = undefined
    session.metadata.lastCall = null
    session.callUsage = createQueryCallTracker()
    session.metadata.cacheWrite5mTokens = undefined
    session.metadata.cacheWrite1hTokens = undefined
  }

  // Shared message processing for query() streams
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private processMessage(sessionId: string, session: SessionInstance, message: any) {
    // Debug: log all message types
    const msgSubtype = (message as { subtype?: string }).subtype
    const lifecycleSummary = commandLifecycleSummary(message)
    if (lifecycleSummary) {
      // T0814: command_lifecycle → one debug-level summary line instead of a `[claude:msg]` line
      logger.debug(lifecycleSummary)
      // T0815: receipts / turn boundaries of the messages sent into the running query
      const lifecycle = parseCommandLifecycle(message)
      if (lifecycle) this.onCommandLifecycle(sessionId, session, lifecycle.uuid, lifecycle.state)
    } else if (message.type !== 'stream_event' && message.type !== 'assistant') {
      logger.log(`[claude:msg] type=${message.type} subtype=${msgSubtype || ''} parent_tool_use_id=${(message as { parent_tool_use_id?: string }).parent_tool_use_id || 'none'}`)
    }
    if (message.type === 'rate_limit_event') {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rle = message as { rate_limit_info?: any }
      const info = rle.rate_limit_info
      logger.log(`[claude:rate_limit_event] ${JSON.stringify(info)}`)
      if (info?.rateLimitType && info.resetsAt) {
        this.send('claude:rate-limit', sessionId, {
          rateLimitType: info.rateLimitType as string,
          resetsAt: info.resetsAt * 1000, // convert to ms
          utilization: typeof info.utilization === 'number' ? info.utilization : null,
          isUsingOverage: info.isUsingOverage ?? false,
        })
      }
    }
    if (message.type === 'assistant') {
      // T0484: covers calls whose stream events are not forwarded (same id as `message_start`)
      const apiMsg = (message as { message?: { id?: string; model?: string; usage?: ApiUsage } }).message
      recordCallUsage(session.callUsage ??= createQueryCallTracker(), apiMsg?.id, apiMsg?.model, apiMsg?.usage)
      const blocks = (message as { message?: { content?: unknown[] } }).message?.content
      if (Array.isArray(blocks)) {
        const toolBlocks = blocks.filter((b: unknown) => (b as { type?: string }).type === 'tool_use')
        if (toolBlocks.length > 0) {
          for (const tb of toolBlocks) {
            const t = tb as { name?: string; id?: string }
            logger.log(`[claude:tool_use] name=${t.name} id=${t.id?.slice(0, 12)} parent_tool_use_id=${(message as { parent_tool_use_id?: string }).parent_tool_use_id || 'none'}`)
          }
        }
      }
    }

    if (message.type === 'system' && message.subtype === 'init') {
      const initMsg = message as { session_id: string; model?: string; cwd?: string; permissionMode?: string; capabilities?: unknown }
      // T0815: the CLI sends `command_lifecycle` receipts → messages sent into the query are tracked
      const receipts = Array.isArray(initMsg.capabilities) && initMsg.capabilities.includes(LIFECYCLE_CAPABILITY)
      if (session.lifecycleReceipts !== receipts) logger.log(`[Claude] lifecycle receipts ${receipts ? 'on' : 'off'} (${LIFECYCLE_CAPABILITY}) sessionId=${sessionId.slice(0, 8)}`)
      session.lifecycleReceipts = receipts
      for (const entry of [...sendsOf(session).values()]) {
        if (entry.state !== 'sending') continue
        if (receipts) {
          this.armReceiptTimer(sessionId, session, entry) // sent before the first init
        } else {
          // no receipts will come: it went into the query like a T0769 injection; nothing to track
          sendsOf(session).delete(entry.uuid)
          this.emitQueuedMessages(sessionId, session)
        }
      }
      // No usage reset here: a sent message's turn is reset at its `started` frame (whichever of the
      // two comes first), the query's first turn at runQuery start; a turn the CLI starts on its own
      // (after a background Agent ends) keeps the pre-T0815 behavior.
      session.sdkSessionId = initMsg.session_id
      sdkSessionIds.set(sessionId, initMsg.session_id)
      session.metadata.model = initMsg.model
      session.metadata.sdkSessionId = initMsg.session_id
      session.metadata.cwd = initMsg.cwd || session.cwd
      const reportedMode = (initMsg.permissionMode === 'plan' && session.permissionMode === 'bypassPlan')
        ? session.permissionMode
        : (initMsg.permissionMode || 'default')
      logger.log(`[claude:status] EMIT sessionId=${sessionId.slice(0, 8)} sdkSessionId=${session.metadata.sdkSessionId?.slice(0, 8)} sdkMode=${initMsg.permissionMode} appMode=${session.permissionMode} reported=${reportedMode}`)
      this.send('claude:status', sessionId, {
        ...session.metadata,
        permissionMode: reportedMode,
      })
    }

    if (message.type === 'assistant') {
      const content = message.message?.content
      if (Array.isArray(content)) {
        const thinkingParts: string[] = []
        for (const block of content) {
          if ('type' in block && block.type === 'thinking' && 'thinking' in block) {
            thinkingParts.push((block as { thinking: string }).thinking)
          }
        }
        const thinkingText = thinkingParts.join('\n') || undefined

        for (const block of content) {
          if ('text' in block && block.text) {
            this.addMessage(sessionId, {
              id: message.uuid || `asst-${Date.now()}`,
              sessionId,
              role: 'assistant',
              content: block.text,
              thinking: thinkingText,
              parentToolUseId: message.parent_tool_use_id,
              timestamp: Date.now(),
            })
            if (message.parent_tool_use_id) {
              const parentTask = Array.from(session.activeTasks.values())
                .find(t => t.toolUseId === message.parent_tool_use_id)
              if (parentTask) {
                parentTask.lastProgressTime = Date.now()
                parentTask.stalled = false
              }
            }
          }
          if ('type' in block && block.type === 'tool_use') {
            const toolBlock = block as { id: string; name: string; input: Record<string, unknown> }
            this.addToolCall(sessionId, {
              id: toolBlock.id,
              sessionId,
              toolName: toolBlock.name,
              input: toolBlock.input || {},
              status: 'running',
              parentToolUseId: message.parent_tool_use_id,
              timestamp: Date.now(),
            })
            if (message.parent_tool_use_id) {
              const parentTask = Array.from(session.activeTasks.values())
                .find(t => t.toolUseId === message.parent_tool_use_id)
              if (parentTask) {
                parentTask.lastProgressTime = Date.now()
                parentTask.stalled = false
                const toolLabel = toolBlock.name === 'Bash'
                  ? `Bash: ${((toolBlock.input as Record<string, unknown>)?.command as string)?.slice(0, 40) || '...'}`
                  : toolBlock.name === 'Read' || toolBlock.name === 'Write' || toolBlock.name === 'Edit'
                    ? `${toolBlock.name}: ${((toolBlock.input as Record<string, unknown>)?.file_path as string)?.split('/').pop() || '...'}`
                    : toolBlock.name === 'Grep'
                      ? `Grep: ${((toolBlock.input as Record<string, unknown>)?.pattern as string)?.slice(0, 30) || '...'}`
                      : toolBlock.name === 'Glob'
                        ? `Glob: ${((toolBlock.input as Record<string, unknown>)?.pattern as string)?.slice(0, 30) || '...'}`
                        : toolBlock.name
                parentTask.summary = toolLabel
                this.updateToolCall(sessionId, parentTask.toolUseId, {
                  description: toolLabel,
                } as Partial<ClaudeToolCall>)
              }
            }
            if ((toolBlock.name === 'Agent' || toolBlock.name === 'Task') && !message.parent_tool_use_id) {
              const desc = (toolBlock.input as { description?: string }).description || toolBlock.name
              session.activeTasks.set(toolBlock.id, {
                toolUseId: toolBlock.id,
                description: desc,
                lastProgressTime: Date.now(),
              })
              logger.log(`[activeTasks] Registered ${toolBlock.name} tool_use_id=${toolBlock.id.slice(0, 12)} desc=${desc.slice(0, 60)}`)
            }
            if (toolBlock.name === 'EnterPlanMode') {
              if (session.permissionMode !== 'bypassPlan') {
                session.permissionMode = 'plan'
              }
              this.send('claude:modeChange', sessionId, session.permissionMode)
            }
          }
          if ('type' in block && block.type === 'tool_result') {
            const resultBlock = block as { tool_use_id: string; content?: string; is_error?: boolean }
            const resultContent = typeof resultBlock.content === 'string'
              ? resultBlock.content
              : JSON.stringify(resultBlock.content)
            this.applyToolResult(sessionId, session, resultBlock.tool_use_id, resultContent, resultBlock.is_error, false, '')
          }
        }
      }
    }

    if (message.type === 'user') {
      const content = message.message?.content
      if (Array.isArray(content)) {
        // T0759: `tool_use_result` describes the message's tool result; only trust it when the
        // message carries exactly one tool_result block.
        const resultBlocks = content.filter((b: unknown) => (b as { type?: string })?.type === 'tool_result')
        const toolUseResultStatus = resultBlocks.length === 1
          ? (message as { tool_use_result?: { status?: unknown } }).tool_use_result?.status
          : undefined
        for (const block of content) {
          if ('type' in block && block.type === 'tool_result') {
            const resultBlock = block as { tool_use_id: string; content?: unknown; is_error?: boolean }
            const resultStr = typeof resultBlock.content === 'string'
              ? resultBlock.content
              : JSON.stringify(resultBlock.content)
            this.applyToolResult(sessionId, session, resultBlock.tool_use_id, resultStr, resultBlock.is_error, toolUseResultStatus === 'async_launched', ' (user msg)')
          }
        }
      }
    }

    if (message.type === 'stream_event') {
      const event = message.event as {
        type?: string
        delta?: { text?: string; thinking?: string }
        content_block?: { type?: string; id?: string; name?: string; input?: string }
        usage?: { input_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number; output_tokens?: number }
        message?: { id?: string; model?: string; usage?: { input_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number; output_tokens?: number } }
      }
      // T0484: every call, sub-agents included — the cost view needs each call's prompt length
      const tracker = session.callUsage ??= createQueryCallTracker()
      trackStreamEventUsage(tracker, message.parent_tool_use_id || '', event)
      const eventUsage = event.usage || event.message?.usage
      if (eventUsage && (event.type === 'message_delta' || event.type === 'message_start') && !message.parent_tool_use_id) {
        session.metadata.lastCall = mainAgentCall(tracker) ?? null
        const contextTokens = (eventUsage.input_tokens || 0)
          + (eventUsage.cache_creation_input_tokens || 0)
          + (eventUsage.cache_read_input_tokens || 0)
        // Update current context size (latest API call's input = actual context window usage)
        if (contextTokens > 0) {
          session.metadata.contextTokens = contextTokens
          session.metadata.callCacheRead = eventUsage.cache_read_input_tokens || 0
          session.metadata.callCacheWrite = eventUsage.cache_creation_input_tokens || 0
        }
        if (contextTokens > session.metadata.inputTokens) {
          session.metadata.inputTokens = contextTokens
          session.metadata.cacheReadTokens = eventUsage.cache_read_input_tokens || 0
          session.metadata.cacheCreationTokens = eventUsage.cache_creation_input_tokens || 0
        }
        if (eventUsage.output_tokens && eventUsage.output_tokens > session.metadata.outputTokens) {
          session.metadata.outputTokens = eventUsage.output_tokens
        }
        this.send('claude:status', sessionId, { ...session.metadata })
      }
      if (event.type === 'content_block_delta') {
        if (event.delta?.text) {
          this.send('claude:stream', sessionId, {
            text: event.delta.text,
            parentToolUseId: message.parent_tool_use_id,
          })
        }
        if (event.delta?.thinking) {
          this.send('claude:stream', sessionId, {
            thinking: event.delta.thinking,
            parentToolUseId: message.parent_tool_use_id,
          })
        }
        if (message.parent_tool_use_id && (event.delta?.text || event.delta?.thinking)) {
          const parentTask = Array.from(session.activeTasks.values())
            .find(t => t.toolUseId === message.parent_tool_use_id)
          if (parentTask) {
            parentTask.lastProgressTime = Date.now()
            parentTask.stalled = false
          }
        }
      }
    }

    if (message.type === 'compact') {
      const compactMsg = message as { displayText?: string }
      const rawText = compactMsg.displayText || 'Context compacted'
      const cleanText = rawText.replace(/\x1b\[[0-9;]*m/g, '')
      this.addMessage(sessionId, {
        id: `sys-compact-${Date.now()}`,
        sessionId,
        role: 'system',
        content: cleanText,
        timestamp: Date.now(),
      })
    }

    if (message.type === 'prompt_suggestion') {
      const suggestion = (message as { suggestion?: string }).suggestion
      if (suggestion) {
        this.send('claude:prompt-suggestion', sessionId, suggestion)
      }
    }

    if (message.type === 'system' && (message as { subtype?: string }).subtype === 'api_retry') {
      const retry = message as { attempt?: number; maxAttempts?: number; delay?: number; status?: number; error?: string }
      logger.warn(`[api_retry] session=${sessionId.slice(0, 8)} raw=`, JSON.stringify(message))
      const parts = [`API retrying`]
      if (retry.attempt) parts.push(`(attempt ${retry.attempt}${retry.maxAttempts ? `/${retry.maxAttempts}` : ''})`)
      if (retry.delay) parts.push(`${retry.delay}ms`)
      if (retry.status) parts.push(`HTTP ${retry.status}`)
      if (retry.error) parts.push(`- ${retry.error}`)
      logger.warn(`[api_retry] ${parts.join(' ')}`)
      this.addMessage(sessionId, {
        id: `sys-retry-${Date.now()}`,
        sessionId,
        role: 'system',
        content: parts.join(' '),
        timestamp: Date.now(),
      })
    }

    if (message.type === 'system') {
      const subtype = (message as { subtype?: string }).subtype
      logger.log(`[claude:system] subtype=${subtype} keys=${Object.keys(message).join(',')}`)
      if (subtype === 'task_started' || subtype === 'task_progress' || subtype === 'task_notification' || subtype === 'task_updated') {
        const agentMsg = message as {
          subtype: string
          task_id?: string
          tool_use_id?: string
          description?: string
          summary?: string
          status?: string
          usage?: { total_tokens?: number; tool_uses?: number; duration_ms?: number }
          last_tool_name?: string
          is_backgrounded?: boolean
          patch?: { is_backgrounded?: boolean }
        }
        logger.log(`[agent-progress] ${subtype} task_id=${agentMsg.task_id} tool_use_id=${agentMsg.tool_use_id} desc=${agentMsg.description?.slice(0, 60)} status=${agentMsg.status}${agentMsg.is_backgrounded ? ' backgrounded' : ''}`)
        if (subtype === 'task_started' && agentMsg.task_id) {
          // T0759: re-key the entry the Agent / Task tool_use registered (by tool_use_id) to the
          // task_id, so one sub-agent has one entry and stopTask sends the task_id (CLI 2.1.316
          // resolves stop_task for a tool_use_id without stopping anything).
          const registered = agentMsg.tool_use_id ? session.activeTasks.get(agentMsg.tool_use_id) : undefined
          if (agentMsg.tool_use_id && registered && agentMsg.tool_use_id !== agentMsg.task_id) {
            session.activeTasks.delete(agentMsg.tool_use_id)
          }
          const background = agentMsg.is_backgrounded === true || registered?.background === true
          session.activeTasks.set(agentMsg.task_id, {
            toolUseId: agentMsg.tool_use_id || '',
            description: agentMsg.description || '',
            lastProgressTime: Date.now(),
            ...(background ? { background: true } : {}),
          })
          if (agentMsg.tool_use_id) {
            this.updateToolCall(sessionId, agentMsg.tool_use_id, {
              description: agentMsg.description,
              ...(background ? { isBackground: true } : {}),
            } as Partial<ClaudeToolCall>)
          }
        } else if (subtype === 'task_updated' && agentMsg.task_id) {
          // A foreground sub-agent moved to the background: its tool_result arrives now.
          const task = session.activeTasks.get(agentMsg.task_id)
          if (task && agentMsg.patch?.is_backgrounded === true && !task.background) {
            task.background = true
            logger.log(`[activeTasks] Backgrounded task_id=${agentMsg.task_id}`)
            if (task.toolUseId) {
              this.updateToolCall(sessionId, task.toolUseId, { isBackground: true } as Partial<ClaudeToolCall>)
            }
          }
        } else if (subtype === 'task_progress' && agentMsg.task_id) {
          const task = session.activeTasks.get(agentMsg.task_id)
          if (task) {
            task.lastProgressTime = Date.now()
            task.summary = agentMsg.description || agentMsg.summary
            task.stalled = false
            if (agentMsg.last_tool_name) {
              task.lastToolName = agentMsg.last_tool_name
            }
            if (task.toolUseId) {
              const desc = agentMsg.description || task.description
              const toolSuffix = task.lastToolName ? ` [${task.lastToolName}]` : ''
              this.updateToolCall(sessionId, task.toolUseId, {
                description: desc + toolSuffix,
              } as Partial<ClaudeToolCall>)
            }
          }
        } else if (subtype === 'task_notification' && agentMsg.task_id) {
          // T0759: an entry still keyed by tool_use_id (no task_started seen) also matches.
          const task = session.activeTasks.get(agentMsg.task_id)
            ?? (agentMsg.tool_use_id ? session.activeTasks.get(agentMsg.tool_use_id) : undefined)
          if (task && task.toolUseId) {
            const statusLabel = agentMsg.status === 'completed' ? 'completed' : agentMsg.status === 'failed' ? 'failed' : 'stopped'
            this.updateToolCall(sessionId, task.toolUseId, {
              status: agentMsg.status === 'failed' ? 'error' : 'completed',
              description: `[${statusLabel}] ${agentMsg.summary || task.description}`,
            } as Partial<ClaudeToolCall>)
            if (task.background) {
              logger.log(`[activeTasks] Background task ended task_id=${agentMsg.task_id} status=${agentMsg.status}`)
            }
          }
          session.activeTasks.delete(agentMsg.task_id)
          if (task?.toolUseId) this.deleteActiveTasksOf(session, task.toolUseId)
        }
      }
    }

    if (message.type === 'result') {
      session.mainTurnDone = true // T0769: a message sent from now on goes into this query
      // T0815: this result answers every sent message that started (its own turn, or folded in)
      let answered = 0
      for (const entry of [...sendsOf(session).values()]) {
        if (entry.state !== 'started') continue
        sendsOf(session).delete(entry.uuid)
        answered++
      }
      const pendingTurns = this.waitingSendCount(session)
      if (answered || pendingTurns) logger.log(`[Claude] result: answered=${answered} still waiting=${pendingTurns} sessionId=${sessionId.slice(0, 8)}`)
      const resultMsg = message as {
        subtype: string
        total_cost_usd?: number
        usage?: { input_tokens?: number; output_tokens?: number; cache_creation?: { ephemeral_5m_input_tokens?: number; ephemeral_1h_input_tokens?: number } }
        duration_ms?: number
        num_turns?: number
        result?: string
        errors?: string[]
        deferred_tool_use?: { id: string; name: string; input: Record<string, unknown> }
        modelUsage?: Record<string, { contextWindow?: number; inputTokens?: number; outputTokens?: number; cacheReadInputTokens?: number; cacheCreationInputTokens?: number; maxOutputTokens?: number; costUSD?: number }>
      }

      logger.log(`[Claude result] raw: subtype=${resultMsg.subtype}, cost=${resultMsg.total_cost_usd}, turns=${resultMsg.num_turns}, duration=${resultMsg.duration_ms}, result=${resultMsg.result ? JSON.stringify(resultMsg.result.slice(0, 300)) : 'null'}`)
      logger.log(`[Claude result] usage=${JSON.stringify(resultMsg.usage)}, modelUsage=${JSON.stringify(resultMsg.modelUsage)}`)

      session.state.totalCost = resultMsg.total_cost_usd
      session.state.totalTokens =
        (resultMsg.usage?.input_tokens || 0) + (resultMsg.usage?.output_tokens || 0)

      session.metadata.totalCost = resultMsg.total_cost_usd ?? session.metadata.totalCost
      session.metadata.durationMs += resultMsg.duration_ms || 0
      session.metadata.lastQueryCalls = resultMsg.num_turns || 0
      session.metadata.numTurns += resultMsg.num_turns || 0

      if (resultMsg.modelUsage) {
        let totalInput = 0
        let totalOutput = 0
        let totalCacheRead = 0
        let totalCacheCreate = 0
        for (const [model, modelStats] of Object.entries(resultMsg.modelUsage)) {
          const stats = modelStats as { inputTokens?: number; outputTokens?: number; cacheReadInputTokens?: number; cacheCreationInputTokens?: number; contextWindow?: number }
          const cacheRead = stats.cacheReadInputTokens || 0
          const cacheCreate = stats.cacheCreationInputTokens || 0
          const line = `[Claude ctx] modelUsage[${model}]: input=${stats.inputTokens}, output=${stats.outputTokens}, cacheRead=${cacheRead}, cacheCreate=${cacheCreate}, contextWindow=${stats.contextWindow}`
          logger.log(line)
          totalInput += (stats.inputTokens || 0) + cacheRead + cacheCreate
          totalOutput += stats.outputTokens || 0
          totalCacheRead += cacheRead
          totalCacheCreate += cacheCreate
          if (stats.contextWindow) {
            session.metadata.contextWindow = stats.contextWindow
          }
          if ((modelStats as { maxOutputTokens?: number }).maxOutputTokens) {
            session.metadata.maxOutputTokens = (modelStats as { maxOutputTokens?: number }).maxOutputTokens!
          }
        }
        const summary = `[Claude ctx] prev: input=${session.metadata.inputTokens}, output=${session.metadata.outputTokens} | new: input=${totalInput}, output=${totalOutput} | cost=${resultMsg.total_cost_usd}`
        logger.log(summary)
        session.metadata.inputTokens = totalInput
        session.metadata.outputTokens = totalOutput
        session.metadata.cacheReadTokens = totalCacheRead
        session.metadata.cacheCreationTokens = totalCacheCreate
        // Pass per-model breakdown to renderer for cost calculation
        const mu: NonNullable<SessionMetadata['modelUsage']> = {}
        for (const [model, stats] of Object.entries(resultMsg.modelUsage)) {
          mu[model] = {
            inputTokens: (stats as { inputTokens?: number }).inputTokens || 0,
            outputTokens: (stats as { outputTokens?: number }).outputTokens || 0,
            cacheReadInputTokens: (stats as { cacheReadInputTokens?: number }).cacheReadInputTokens || 0,
            cacheCreationInputTokens: (stats as { cacheCreationInputTokens?: number }).cacheCreationInputTokens || 0,
            costUSD: (stats as { costUSD?: number }).costUSD || 0,
          }
        }
        attachLongPromptUsage(mu, session.callUsage)
        session.metadata.modelUsage = mu
        // Ephemeral cache write breakdown (aggregate)
        if (resultMsg.usage?.cache_creation) {
          session.metadata.cacheWrite5mTokens = resultMsg.usage.cache_creation.ephemeral_5m_input_tokens ?? 0
          session.metadata.cacheWrite1hTokens = resultMsg.usage.cache_creation.ephemeral_1h_input_tokens ?? 0
        }
      } else if (resultMsg.usage) {
        const usageFull = resultMsg.usage as { input_tokens?: number; output_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number }
        const cacheRead = usageFull.cache_read_input_tokens || 0
        const cacheCreate = usageFull.cache_creation_input_tokens || 0
        const totalInput = (usageFull.input_tokens || 0) + cacheRead + cacheCreate
        const line = `[Claude ctx] usage fallback: input=${usageFull.input_tokens}, output=${usageFull.output_tokens}, cacheRead=${cacheRead}, cacheCreate=${cacheCreate} | prev: input=${session.metadata.inputTokens}, output=${session.metadata.outputTokens}`
        logger.log(line)
        session.metadata.inputTokens = totalInput
        session.metadata.outputTokens = usageFull.output_tokens || 0
        session.metadata.cacheReadTokens = cacheRead
        session.metadata.cacheCreationTokens = cacheCreate
      }
      session.callUsage = createQueryCallTracker()
      session.metadata.lastCall = null

      if (resultMsg.usage?.input_tokens) {
        session.metadata.contextTokens = resultMsg.usage.input_tokens
      }

      this.send('claude:status', sessionId, { ...session.metadata })

      // Emit deferred tool use as a tool call with deferred flag
      if (resultMsg.deferred_tool_use) {
        const deferred = resultMsg.deferred_tool_use
        logger.log(`[Claude] deferred_tool_use: name=${deferred.name} id=${deferred.id.slice(0, 12)}`)
        this.addToolCall(sessionId, {
          id: deferred.id,
          sessionId,
          toolName: deferred.name,
          input: deferred.input || {},
          status: 'running',
          isDeferred: true,
          timestamp: Date.now(),
        })
      }

      this.send('claude:result', sessionId, {
        subtype: resultMsg.subtype,
        totalCost: resultMsg.total_cost_usd,
        totalTokens: session.state.totalTokens,
        result: resultMsg.result,
        errors: resultMsg.errors,
        // T0815: sent messages that still need a turn — the renderer keeps showing "running"
        pendingTurns,
      })

      this.sendCompletionNotification(session, resultMsg.result)
      this.notifyTurnResult(sessionId, resultMsg.subtype, resultMsg.result) // T0905
    }
  }

  async stopSession(sessionId: string): Promise<boolean> {
    const session = this.sessions.get(sessionId)
    if (session) {
      // T0815 (D259 ③): Esc also cancels every message still waiting. The ones sent into the query
      // are cancelled in the CLI before the interrupt (after it the CLI's drain loop would start the
      // next one at once), then once more for any the interrupt receipt lists as `still_queued`.
      const waiting = [...sendsOf(session).values()].filter(e => e.state === 'sending' || e.state === 'queued' || e.state === 'fallback')
      for (const entry of waiting) {
        entry.state = 'cancel-requested'
        this.clearReceiptTimer(entry)
      }
      this.clearMessageQueue(sessionId, session, false)
      if (waiting.length) this.emitQueuedMessages(sessionId, session)
      let interrupted = false
      if (session.queryInstance && session.state.isStreaming) {
        const instance = session.queryInstance
        const ours = waiting.filter(e => e.query === instance)
        for (const entry of ours) {
          void cancelSdkQueuedMessage(instance, entry.uuid).then(ok => logger.log(`[Claude] Esc: message ${entry.uuid.slice(0, 8)} cancelled=${ok}`))
        }
        // Use graceful interrupt if the query is active, fallback to abort
        try {
          const receipt = await instance.interrupt()
          interrupted = true
          const stillQueued = Array.isArray(receipt?.still_queued) ? receipt.still_queued : []
          for (const uuid of stillQueued) {
            if (ours.some(e => e.uuid === uuid)) void cancelSdkQueuedMessage(instance, uuid)
          }
          if (ours.length || stillQueued.length) logger.log(`[Claude] Esc: interrupt cancelled ${ours.length} waiting message(s), still_queued=${stillQueued.length} sessionId=${sessionId.slice(0, 8)}`)
        } catch {
          session.abortController.abort()
        }
      } else {
        session.abortController.abort()
      }
      // T0769: with perTaskStopAffordance the interrupt spares background Agents and the query
      // stays open; it is still streaming until runQuery's finally. Marking it idle here would
      // send the next message to a second query (a second CLI process for this session).
      const keepsRunning = interrupted && hasBackgroundTask(session)
      if (!keepsRunning) session.state.isStreaming = false
      // Keep the session alive so the user can continue the conversation
      return true
    }
    return false
  }

  /**
   * T0814 (PLAN-058 W1): the tab is closing (✕, `--close-worker`; `closeTerminalNow`). End the
   * query, terminate its CLI process (`close()`) and drop the session. `stopSession` keeps the
   * session for the next message — ⏻ restart still uses stop + start. The worktree is not touched
   * (`cleanupWorktree` is separate and works without the session). A running `runQuery` ends on the
   * abort; its `finally` starts nothing (the queue is empty) and leaves `queryInstance` alone.
   */
  disposeSession(sessionId: string): boolean {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    this.clearMessageQueue(sessionId, session)
    session.abortController.abort()
    session.state.isStreaming = false
    const instance = session.queryInstance
    session.queryInstance = undefined
    session.lastQueryInit = undefined
    try { instance?.close() } catch { /* ignore */ }
    this.sessions.delete(sessionId)
    sdkSessionIds.delete(sessionId)
    clearRuntimeEventHistory(sessionId)
    logger.log(`[Claude] session disposed sessionId=${sessionId.slice(0, 8)} query=${instance ? 'closed' : 'none'}`)
    return true
  }

  /** Hard abort — immediately kill the query loop, no graceful interrupt */
  abortSession(sessionId: string): boolean {
    const session = this.sessions.get(sessionId)
    if (session) {
      this.clearMessageQueue(sessionId, session)
      session.abortController.abort()
      session.state.isStreaming = false
      return true
    }
    return false
  }

  async stopTask(sessionId: string, toolUseId: string): Promise<boolean> {
    const session = this.sessions.get(sessionId)
    if (!session?.queryInstance) {
      logger.warn(`[stopTask] No queryInstance for session ${sessionId}`)
      return false
    }
    // Find the task_id by tool_use_id from activeTasks map
    let targetTaskId: string | null = null
    let targetTask: ActiveTask | null = null
    for (const [taskId, task] of session.activeTasks) {
      if (task.toolUseId === toolUseId) {
        targetTaskId = taskId
        targetTask = task
        break
      }
    }

    // If no mapping in activeTasks, try using tool_use_id directly as the task_id
    // (the SDK may accept it, and task_started events may not always be emitted)
    if (!targetTaskId) {
      logger.log(`[stopTask] No activeTasks mapping for toolUseId=${toolUseId}, trying toolUseId as task_id`)
      targetTaskId = toolUseId
    }

    try {
      await session.queryInstance.stopTask(targetTaskId)
      logger.log(`[stopTask] Successfully stopped task_id=${targetTaskId}`)
      this.updateToolCall(sessionId, toolUseId, {
        status: 'completed',
        description: `[stopped by user] ${targetTask?.summary || targetTask?.description || ''}`,
      } as Partial<ClaudeToolCall>)
      session.activeTasks.delete(targetTaskId)
      return true
    } catch (e) {
      logger.warn(`[stopTask] stopTask(${targetTaskId}) failed:`, e)
      if (targetTask?.background) {
        // T0759: after the main turn's result the SDK has closed the CLI's input (string prompt),
        // so stop_task is never delivered and only rejects when the query ends — by then the
        // task_notification has already set the result. Do not overwrite it; while the task is
        // still running it stays running (it was not stopped).
        const stillRunning = Array.from(session.activeTasks.values()).some(t => t.toolUseId === toolUseId)
        if (stillRunning) {
          this.updateToolCall(sessionId, toolUseId, {
            description: `[stop failed] ${targetTask.summary || targetTask.description}`,
          } as Partial<ClaudeToolCall>)
        }
        return false
      }
      // Fallback: try interrupt to stop the whole session if stopTask fails
      logger.log(`[stopTask] Falling back to marking tool as stopped in UI`)
      this.updateToolCall(sessionId, toolUseId, {
        status: 'error',
        description: `[stop failed] ${targetTask?.description || 'Could not stop task'}`,
      } as Partial<ClaudeToolCall>)
      return false
    }
  }

  /** Kill all sessions and their subprocesses completely */
  killAll() {
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer)
      this.healthCheckTimer = null
    }
    for (const [id, session] of this.sessions) {
      session.abortController.abort()
      session.messageQueue.length = 0
      session.state.isStreaming = false
      try { session.queryInstance?.close() } catch { /* ignore */ }
    }
    this.sessions.clear()
    sdkSessionIds.clear()
  }

  getSessionState(sessionId: string): ClaudeSessionState | null {
    const session = this.sessions.get(sessionId)
    return session?.state || null
  }

  async setPermissionMode(sessionId: string, mode: AppPermissionMode): Promise<boolean> {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    // Always track the mode on the session so the next runQuery picks it up
    session.permissionMode = mode
    if (!session.queryInstance) return true
    try {
      // Map app-level bypassPlan to SDK's plan mode
      const sdkMode: PermissionMode = mode === 'bypassPlan' ? 'plan' : mode
      await session.queryInstance.setPermissionMode(sdkMode)
      return true
    } catch (e) {
      logger.warn('setPermissionMode failed:', e)
      return false
    }
  }

  async setModel(sessionId: string, model: string): Promise<boolean> {
    const session = this.sessions.get(sessionId)
    if (!session || !model) return false

    // Persist the full model value (including [1m] suffix) — SDK handles it natively
    session.model = model
    session.metadata.model = model

    // Sync contextWindow / maxOutputTokens to match the new model so the UI label
    // ("(1M)" vs "(200k)") updates immediately, not on next query response.
    const limits = estimateModelLimits(model)
    session.metadata.contextWindow = limits.contextWindow
    session.metadata.maxOutputTokens = limits.maxOutputTokens

    if (!session.queryInstance) {
      logger.log(`[setModel] stored model ${model} for session ${sessionId.slice(0, 8)} (no active query)`)
      this.send('claude:status', sessionId, { ...session.metadata })
      return true
    }

    try {
      logger.log(`[setModel] setting model to ${model} for session ${sessionId.slice(0, 8)}`)
      await session.queryInstance.setModel(model)
      this.send('claude:status', sessionId, { ...session.metadata })
      logger.log(`[setModel] success: ${model}`)
      return true
    } catch (e) {
      logger.warn(`[setModel] SDK call failed (model stored for next query):`, e)
      this.send('claude:status', sessionId, { ...session.metadata })
      return true
    }
  }

  setEffort(sessionId: string, effort: EffortLevel): boolean {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    session.effort = effort
    return true
  }

  async getSupportedModels(sessionId: string): Promise<Array<{ value: string; displayName: string; description: string; source: 'builtin' | 'sdk' }>> {
    const builtinValues = new Set(BAT_BUILTIN_MODELS.map(m => m.value))
    const builtins = BAT_BUILTIN_MODELS.map(m => ({ ...m, source: 'builtin' as const }))
    let instance: Query | undefined
    // T0729 / BUG-177: no user message → no model request, no session file (see idleSdkPrompt).
    const idle = idleSdkPrompt()
    try {
      const query = await getQuery()
      // Use the same runtime router result as real spawns; without it the SDK falls back to
      // its own bundled CLI binary, whose model list lags the embedded/system CLI (BUG-084).
      const resolvedRuntime = await this.resolveRuntimeForSession(sessionId)
      const claudeCodePath = resolvedRuntime.path
      instance = query({
        prompt: idle.prompt,
        options: {
          cwd: '/',
          ...(claudeCodePath ? { pathToClaudeCodeExecutable: claudeCodePath } : {}),
          ...sdkSpawnEnv(resolvedRuntime),
        },
      })
      // CLI >= 2.1.289 also reports `resolvedModel` (e.g. alias `opus` → `claude-opus-5-5`); the
      // 0.2.x SDK types do not declare it yet.
      const sdkModels = await instance.supportedModels() as Array<Awaited<ReturnType<Query['supportedModels']>>[number] & { resolvedModel?: string }>
      const coveredByBuiltin = (id: string) => builtinValues.has(id) || builtinValues.has(`${id}[1m]`)
      // Exclude from SDK list any model already covered by builtins (including [1m] variants).
      // T0372: aliases are matched by the model they resolve to; `default` is kept since it
      // follows the account default rather than naming a fixed model.
      const sdkFiltered = sdkModels
        .filter(m => !coveredByBuiltin(m.value)
          && !(m.value !== 'default' && m.resolvedModel && coveredByBuiltin(m.resolvedModel)))
        .map(m => ({ ...m, source: 'sdk' as const }))
      return [...builtins, ...sdkFiltered]
    } catch (e) {
      logger.warn('getSupportedModels failed, returning builtins only:', e)
      return builtins
    } finally {
      // The model-list probe spawns its own CLI process; terminate it once the list is read.
      idle.release()
      try { instance?.close() } catch { /* ignore */ }
    }
  }

  async getAccountInfo(sessionId: string): Promise<{ email?: string; organization?: string; subscriptionType?: string } | null> {
    const session = this.sessions.get(sessionId)
    if (!session) return null
    // T0814: after the query ended, its cached init data (no request to the CLI)
    if (!session.queryInstance) return session.lastQueryInit ? await session.lastQueryInit.accountInfo : null
    try {
      return await session.queryInstance.accountInfo()
    } catch (e) {
      logger.warn('getAccountInfo failed:', e)
      return null
    }
  }

  async getSupportedCommands(sessionId: string): Promise<SlashCommand[]> {
    const session = this.sessions.get(sessionId)
    if (!session) return []
    if (!session.queryInstance) return session.lastQueryInit ? await session.lastQueryInit.supportedCommands : []
    try {
      return await session.queryInstance.supportedCommands()
    } catch (e) {
      logger.warn('getSupportedCommands failed:', e)
      return []
    }
  }

  async getSupportedAgents(sessionId: string): Promise<Array<{ name: string; description: string; model?: string }>> {
    const session = this.sessions.get(sessionId)
    if (!session) return []
    if (!session.queryInstance) return session.lastQueryInit ? await session.lastQueryInit.supportedAgents : []
    try {
      return await session.queryInstance.supportedAgents()
    } catch (e) {
      logger.warn('getSupportedAgents failed:', e)
      return []
    }
  }

  async getContextUsage(sessionId: string): Promise<{
    categories: { name: string; tokens: number; color: string; isDeferred?: boolean }[]
    totalTokens: number
    maxTokens: number
    percentage: number
    model: string
    memoryFiles?: { path: string; type: string; tokens: number }[]
    mcpTools?: { name: string; serverName: string; tokens: number; isLoaded?: boolean }[]
  } | null> {
    const session = this.sessions.get(sessionId)
    if (!session?.queryInstance) return null
    try {
      return await session.queryInstance.getContextUsage()
    } catch (e) {
      logger.warn('getContextUsage failed:', e)
      return null
    }
  }

  getSessionMeta(sessionId: string): Record<string, unknown> | null {
    const session = this.sessions.get(sessionId)
    if (!session) return null
    return { ...session.metadata, permissionMode: session.permissionMode }
  }

  resolvePermission(sessionId: string, toolUseId: string, result: { behavior: string; updatedInput?: Record<string, unknown>; updatedPermissions?: unknown[]; message?: string; dontAskAgain?: boolean }): boolean {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    const pending = session.pendingPermissions.get(toolUseId)
    if (!pending) return false
    // Apply setMode directives from updatedPermissions (e.g. "don't ask again" → acceptEdits)
    if (result.behavior === 'allow' && result.updatedPermissions) {
      for (const perm of result.updatedPermissions) {
        const p = perm as { type?: string; mode?: string }
        if (p.type === 'setMode' && p.mode) {
          session.permissionMode = p.mode as AppPermissionMode
          this.send('claude:modeChange', sessionId, session.permissionMode)
        }
      }
    }
    // The renderer's decision is handed to the SDK as-is (allow / deny shape from the permission UI).
    pending.resolve(result as PermissionResult)
    session.pendingPermissions.delete(toolUseId)
    // Notify all windows to dismiss the permission UI
    this.send('claude:permission-resolved', sessionId, toolUseId)
    return true
  }

  resolveAskUser(sessionId: string, toolUseId: string, answers: Record<string, string>): boolean {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    const pending = session.pendingAskUser.get(toolUseId)
    if (!pending) return false
    // AskUserQuestion expects a PermissionResult with behavior 'allow' and updatedInput containing answers
    pending.resolve({
      behavior: 'allow',
      updatedInput: { answers },
    })
    session.pendingAskUser.delete(toolUseId)
    // Notify all windows to dismiss the ask-user UI
    this.send('claude:ask-user-resolved', sessionId, toolUseId)
    return true
  }

  async listSessions(cwd: string): Promise<SessionSummary[]> {
    // Try SDK's listSessions API first, fall back to manual JSONL parsing
    await getQuery() // ensure SDK is loaded
    if (listSessionsFn) {
      try {
        const sessions = await listSessionsFn({ dir: cwd, limit: 50 })
        return sessions.map(s => ({
          sdkSessionId: s.sessionId,
          timestamp: s.lastModified,
          preview: s.customTitle || s.firstPrompt || s.summary || '(no preview)',
          messageCount: 0, // SDK doesn't expose count directly
          customTitle: s.customTitle,
          firstPrompt: s.firstPrompt,
          gitBranch: s.gitBranch,
          createdAt: s.createdAt ? new Date(s.createdAt).getTime() : undefined,
          summary: s.summary,
        }))
      } catch (e) {
        logger.warn('SDK listSessions failed, falling back to manual parse:', e)
      }
    }
    return this.listSessionsFallback(cwd)
  }

  private async listSessionsFallback(cwd: string): Promise<SessionSummary[]> {
    const readline = await import('readline')

    const encoded = cwd.replace(/[^a-zA-Z0-9]/g, '-')
    const projectsDir = pathModule.join(panelClaudeConfigDir(), 'projects') // BUG-178
    const projectDir = pathModule.join(projectsDir, encoded)

    const results: SessionSummary[] = []
    const candidates = [projectDir]
    if (process.platform === 'win32' && encoded.length > 0) {
      const lower = encoded[0].toLowerCase() + encoded.slice(1)
      const upper = encoded[0].toUpperCase() + encoded.slice(1)
      if (lower !== encoded) candidates.push(pathModule.join(projectsDir, lower))
      if (upper !== encoded) candidates.push(pathModule.join(projectsDir, upper))
    }

    for (const dir of candidates) {
      let files: string[]
      try {
        files = (await fsPromises.readdir(dir)).filter(f => f.endsWith('.jsonl'))
      } catch {
        continue
      }

      for (const file of files) {
        const filePath = pathModule.join(dir, file)
        const sdkSessionId = pathModule.basename(file, '.jsonl')
        try {
          const stat = await fsPromises.stat(filePath)
          let preview = ''
          let messageCount = 0

          const stream = fsSync.createReadStream(filePath, { encoding: 'utf-8' })
          const rl = readline.createInterface({ input: stream, crlfDelay: Infinity })
          let lineCount = 0
          for await (const line of rl) {
            lineCount++
            if (lineCount > 20) break
            try {
              const obj = JSON.parse(line)
              messageCount++
              if (!preview && obj.type === 'user') {
                const content = obj.message?.content
                if (typeof content === 'string') {
                  preview = content.slice(0, 120)
                } else if (Array.isArray(content)) {
                  const textBlock = content.find((b: { type?: string }) => b.type === 'text')
                  if (textBlock?.text) preview = String(textBlock.text).slice(0, 120)
                }
              }
            } catch {
              // skip malformed lines
            }
          }
          stream.destroy()

          results.push({
            sdkSessionId,
            timestamp: stat.mtimeMs,
            preview: preview || '(no preview)',
            messageCount,
          })
        } catch {
          // skip files that can't be read
        }
      }
    }

    const seen = new Set<string>()
    const deduped = results.filter(r => {
      if (seen.has(r.sdkSessionId)) return false
      seen.add(r.sdkSessionId)
      return true
    })
    deduped.sort((a, b) => b.timestamp - a.timestamp)
    return deduped
  }

  private async loadSessionHistory(sessionId: string, sdkSessionId: string, cwd: string): Promise<void> {
    const readline = await import('readline')

    const encoded = cwd.replace(/[^a-zA-Z0-9]/g, '-')
    const projectDir = pathModule.join(panelClaudeConfigDir(), 'projects', encoded) // BUG-178
    const filePath = pathModule.join(projectDir, `${sdkSessionId}.jsonl`)

    try {
      await fsPromises.stat(filePath)
    } catch {
      return // file not found
    }

    const stream = fsSync.createReadStream(filePath, { encoding: 'utf-8' })
    const rl = readline.createInterface({ input: stream, crlfDelay: Infinity })

    // Collect all JSONL entries, dedup by uuid (keep last), filter by sessionId
    const entriesByUuid = new Map<string, unknown>()
    const orderedKeys: string[] = []
    let seqCounter = 0

    for await (const line of rl) {
      try {
        const obj = JSON.parse(line) as {
          type: string; uuid?: string; sessionId?: string;
          message?: { role?: string; content?: unknown };
          timestamp?: string
        }
        // Skip entries from other sessions
        if (obj.sessionId && obj.sessionId !== sdkSessionId) continue
        // Skip non-message types (include system for compact boundaries etc.)
        if (obj.type !== 'user' && obj.type !== 'assistant' && obj.type !== 'system') continue

        const key = obj.uuid || `seq-${seqCounter++}`
        if (!entriesByUuid.has(key)) {
          orderedKeys.push(key)
        }
        entriesByUuid.set(key, obj) // last write wins (most complete)
      } catch {
        // skip malformed lines
      }
    }
    stream.destroy()

    // Build message items from deduplicated entries
    type HistoryItem = (ClaudeMessage | ClaudeToolCall)
    const items: HistoryItem[] = []
    // Track tool_use IDs to their index in items for result matching
    const toolIndexMap = new Map<string, number>()

    for (const key of orderedKeys) {
      const obj = entriesByUuid.get(key) as {
        type: string; uuid?: string; message?: { role?: string; content?: unknown }; timestamp?: string
        parent_tool_use_id?: string | null
      }
      const ts = obj.timestamp ? new Date(obj.timestamp).getTime() : Date.now()

      if (obj.type === 'user' && obj.message?.role === 'user') {
        const content = obj.message.content
        let text = ''
        if (typeof content === 'string') {
          text = content
        } else if (Array.isArray(content)) {
          const textBlock = content.find((b: { type?: string }) => b.type === 'text')
          if (textBlock?.text) text = String(textBlock.text)
          // Match tool results to their tool calls
          for (const block of content) {
            if (block.type === 'tool_result' && block.tool_use_id) {
              const idx = toolIndexMap.get(block.tool_use_id)
              if (idx !== undefined) {
                const tool = items[idx] as ClaudeToolCall
                const resultStr = typeof block.content === 'string'
                  ? block.content
                  : JSON.stringify(block.content)
                tool.status = block.is_error ? 'error' : 'completed'
                tool.result = resultStr?.slice(0, 2000)
              }
            }
          }
        }
        // Filter out SDK noise and system caveats
        const isNoise = !text
          || text === '[Request interrupted by user for tool use]'
          || text.startsWith('<local-command-caveat>')
          || text === 'No response requested.'
          || text.startsWith('Unknown skill:')
        if (!isNoise) {
          items.push({
            id: obj.uuid || `hist-user-${items.length}`,
            sessionId,
            role: 'user' as const,
            content: text,
            timestamp: ts,
          })
        }
      }

      if (obj.type === 'assistant' && obj.message?.role === 'assistant') {
        const content = obj.message.content
        if (Array.isArray(content)) {
          // Collect thinking text
          const thinkingBlocks = content.filter((b: { type?: string }) => b.type === 'thinking')
          const thinkingText = thinkingBlocks.map((b: { thinking?: string }) => b.thinking || '').join('\n').trim()

          // Collect assistant text
          const textBlocks = content.filter((b: { type?: string }) => b.type === 'text')
          const assistantText = textBlocks.map((b: { text?: string }) => b.text || '').join('\n').trim()

          // Strip task-notification XML blocks from assistant text (agent progress artifacts)
          const cleanedAssistantText = assistantText
            .replace(/<task-notification>[\s\S]*?<\/task-notification>/g, '')
            .replace(/Full transcript available at:.*$/gm, '')
            .trim()

          // Filter out assistant noise
          const isAssistantNoise = cleanedAssistantText === 'No response requested.'
          if ((cleanedAssistantText || thinkingText) && !isAssistantNoise) {
            const item = {
              id: `${obj.uuid || 'hist'}-text-${items.length}`,
              sessionId,
              role: 'assistant' as const,
              content: cleanedAssistantText || '',
              ...(thinkingText ? { thinking: thinkingText } : {}),
              ...(obj.parent_tool_use_id ? { parentToolUseId: obj.parent_tool_use_id } : {}),
              timestamp: ts,
            }
            items.push(item)
          }

          // Tool uses
          for (const block of content) {
            if (block.type === 'tool_use') {
              const toolItem: ClaudeToolCall = {
                id: block.id,
                sessionId,
                toolName: block.name,
                input: block.input || {},
                status: 'completed',
                ...(obj.parent_tool_use_id ? { parentToolUseId: obj.parent_tool_use_id } : {}),
                timestamp: ts,
              }
              toolIndexMap.set(block.id, items.length)
              items.push(toolItem)
            }
          }
        }
      }

      if (obj.type === 'system') {
        // Include system messages like compact boundaries
        const content = obj.message?.content
        let text = ''
        if (typeof content === 'string') {
          text = content
        } else if (Array.isArray(content)) {
          const textBlock = (content as Array<{ type?: string; text?: string }>).find(b => b.type === 'text')
          if (textBlock?.text) text = textBlock.text
        }
        // Filter out noise — only keep meaningful system messages
        if (text && !text.startsWith('{') && text.length > 5) {
          items.push({
            id: obj.uuid || `hist-sys-${items.length}`,
            sessionId,
            role: 'system' as const,
            content: text,
            timestamp: ts,
          })
        }
      }
    }

    // Send all history as a single batch
    this.send('claude:history', sessionId, items)
  }

  async resumeSession(sessionId: string, sdkSessionIdToResume: string, cwd: string, model?: string, useWorktree?: boolean, worktreePath?: string, worktreeBranch?: string): Promise<boolean> {
    // Stop current session if running
    const session = this.sessions.get(sessionId)
    if (session) {
      session.abortController.abort()
      this.sessions.delete(sessionId)
      clearRuntimeEventHistory(sessionId)
    }

    // Store the SDK session ID so startSession will use it for resume
    sdkSessionIds.set(sessionId, sdkSessionIdToResume)
    // startSession already calls loadSessionHistory when sdkSessionId is provided
    const result = await this.startSession(sessionId, {
      cwd, sdkSessionId: sdkSessionIdToResume, model, permissionMode: 'bypassPermissions',
      ...(useWorktree ? { useWorktree: true, worktreePath, worktreeBranch } : {}),
    })
    return result
  }

  /** Put a session to rest — kill subprocess but preserve sdkSessionId for resume */
  restSession(sessionId: string): boolean {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    session.abortController.abort()
    this.clearMessageQueue(sessionId, session)
    session.state.isStreaming = false
    try { session.queryInstance?.close() } catch { /* ignore */ }
    session.queryInstance = undefined
    session.lastQueryInit = undefined
    session.isResting = true
    this.send('claude:message', sessionId, {
      id: `sys-rest-${Date.now()}`,
      sessionId,
      role: 'system',
      content: 'Session is resting. Send a message to wake it up.',
      timestamp: Date.now(),
    } satisfies ClaudeMessage)
    return true
  }

  /** Reset session — clear conversation and start fresh (like /new) */
  async resetSession(sessionId: string): Promise<boolean> {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    const originalCwd = session.originalCwd || session.cwd
    const permissionMode = session.permissionMode
    const effort = session.effort
    const model = session.model
    // Preserve worktree — never auto-delete. Reuse it on the fresh session.
    const existingWorktreeInfo = session.worktreeInfo

    // Tear down old session completely
    session.abortController.abort()
    this.clearMessageQueue(sessionId, session)
    try { session.queryInstance?.close() } catch { /* ignore */ }
    this.sessions.delete(sessionId)
    sdkSessionIds.delete(sessionId)
    clearRuntimeEventHistory(sessionId)

    // Start a fresh session preserving settings and reusing existing worktree
    const ok = await this.startSession(sessionId, {
      cwd: originalCwd,
      permissionMode,
      useWorktree: !!existingWorktreeInfo,
      worktreePath: existingWorktreeInfo?.worktreePath,
      worktreeBranch: existingWorktreeInfo?.branchName,
    })
    if (ok) {
      const newSession = this.sessions.get(sessionId)
      if (newSession) {
        newSession.effort = effort
        newSession.model = model
      }
    }
    // Notify all windows to clear UI for this session
    this.send('claude:session-reset', sessionId)
    return ok
  }

  /** Wake a resting session — will auto-resume on next sendMessage */
  wakeSession(sessionId: string): boolean {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    session.isResting = false
    return true
  }

  isResting(sessionId: string): boolean {
    return this.sessions.get(sessionId)?.isResting ?? false
  }

  /** Fetch subagent conversation messages from SDK transcript files */
  async fetchSubagentMessages(sessionId: string, agentToolUseId: string): Promise<(ClaudeMessage | ClaudeToolCall)[]> {
    const session = this.sessions.get(sessionId)
    const sdkSid = session?.sdkSessionId || sdkSessionIds.get(sessionId)
    if (!sdkSid) return []

    try {
      await getQuery() // ensure SDK is loaded
      if (!getSubagentMessagesFn) return []

      const messages = await getSubagentMessagesFn(sdkSid, agentToolUseId, {
        dir: session?.cwd,
      })

      const items: (ClaudeMessage | ClaudeToolCall)[] = []
      const toolIndexMap = new Map<string, number>()

      // Transcript entries carry fields the SDK's SessionMessage type leaves out
      // (`timestamp`; `message` is typed `unknown`).
      type SubagentEntry = { type: string; timestamp?: string; message?: { content?: unknown } }
      for (const msg of messages as SubagentEntry[]) {
        const ts = msg.timestamp ? new Date(msg.timestamp).getTime() : Date.now()

        if (msg.type === 'user') {
          const content = msg.message?.content
          let text = ''
          if (typeof content === 'string') {
            text = content
          } else if (Array.isArray(content)) {
            const textBlock = (content as Array<{ type?: string; text?: string }>).find(b => b.type === 'text')
            if (textBlock?.text) text = textBlock.text
            // Match tool results
            for (const block of content as Array<{ type?: string; tool_use_id?: string; content?: unknown; is_error?: boolean }>) {
              if (block.type === 'tool_result' && block.tool_use_id) {
                const idx = toolIndexMap.get(block.tool_use_id)
                if (idx !== undefined) {
                  const tool = items[idx] as ClaudeToolCall
                  tool.status = block.is_error ? 'error' : 'completed'
                  tool.result = (typeof block.content === 'string' ? block.content : JSON.stringify(block.content))?.slice(0, 2000)
                }
              }
            }
          }
          const isNoise = !text || text === '[Request interrupted by user for tool use]' || text.startsWith('<local-command-caveat>')
          if (!isNoise) {
            items.push({ id: `sa-user-${items.length}`, sessionId, role: 'user' as const, content: text, parentToolUseId: agentToolUseId, timestamp: ts })
          }
        }

        if (msg.type === 'assistant') {
          const content = msg.message?.content
          if (Array.isArray(content)) {
            const contentArr = content as Array<{ type?: string; text?: string; thinking?: string; id?: string; name?: string; input?: Record<string, unknown> }>
            const thinkingText = contentArr.filter(b => b.type === 'thinking').map(b => b.thinking || '').join('\n').trim()
            const assistantText = contentArr.filter(b => b.type === 'text').map(b => b.text || '').join('\n').trim()
            if (assistantText || thinkingText) {
              items.push({
                id: `sa-asst-${items.length}`, sessionId, role: 'assistant' as const,
                content: assistantText || '', ...(thinkingText ? { thinking: thinkingText } : {}),
                parentToolUseId: agentToolUseId, timestamp: ts,
              })
            }
            for (const block of contentArr) {
              if (block.type === 'tool_use' && block.id && block.name) {
                const toolItem: ClaudeToolCall = {
                  id: block.id, sessionId, toolName: block.name,
                  input: block.input || {}, status: 'completed',
                  parentToolUseId: agentToolUseId, timestamp: ts,
                }
                toolIndexMap.set(block.id, items.length)
                items.push(toolItem)
              }
            }
          }
        }
      }

      return items
    } catch (e) {
      logger.warn(`[fetchSubagentMessages] failed for agent ${agentToolUseId.slice(0, 12)}:`, e)
      return []
    }
  }

  async forkSession(sessionId: string): Promise<{ newSdkSessionId: string } | null> {
    const session = this.sessions.get(sessionId)
    const currentSdkId = session?.sdkSessionId || sdkSessionIds.get(sessionId)
    if (!currentSdkId) {
      logger.warn(`[forkSession] no sdkSessionId for session ${sessionId.slice(0, 8)}`)
      return null
    }

    // sdk.forkSession is NOT an exported function — it's a QueryOptions boolean.
    // Correct approach: call query() with { resume: currentSdkId, forkSession: true },
    // capture the new session_id from system:init, then abort immediately.
    const query = await getQuery()
    const resolvedRuntime = await this.resolveRuntimeForSession(sessionId)
    const claudeCodePath = resolvedRuntime.path
    const nodeExecutable = getNodeExecutable()
    const cwd = session?.cwd

    logger.log(`[forkSession] starting: sdkSessionId=${currentSdkId.slice(0, 8)} cwd=${cwd} claudeCodePath=${claudeCodePath || 'none'} (source=${resolvedRuntime.source})`)

    const abortController = new AbortController()
    let newSdkSessionId: string | null = null

    // Safety timeout: if the fork turn never completes, abort so we don't hang forever.
    const timeoutHandle = setTimeout(() => {
      if (!abortController.signal.aborted) {
        logger.warn('[forkSession] timeout waiting for result, aborting')
        abortController.abort()
      }
    }, 60_000)

    try {
      const generator = query({
        prompt: ' ',
        options: {
          abortController,
          cwd,
          resume: currentSdkId,
          forkSession: true,
          maxTurns: 1,
          ...(claudeCodePath ? { pathToClaudeCodeExecutable: claudeCodePath } satisfies Partial<Options> : {}),
          // T0814: with the Electron-as-node fallback `executable` is the Electron binary, so the
          // spawn env carries ELECTRON_RUN_AS_NODE (it is no longer in the global env while a
          // panel query runs).
          ...(sdkSpawnEnv(resolvedRuntime, { electronRunAsNode: isElectronFallback() }) satisfies Partial<Options>),
          // Path, not a runtime name: see the `executable` note in the main query options (T0724).
          ...(nodeExecutable !== 'node' ? { executable: nodeExecutable as Options['executable'] } satisfies Partial<Options> : {}),
        } satisfies Options,
      })

      // Must wait for `result` (not just `init`) — the CLI only writes the forked
      // transcript file (~/.claude/projects/.../<newId>.jsonl) after at least one
      // turn completes. Aborting on init leaves the new session_id unresumable.
      for await (const message of generator) {
        if (message.type === 'system' && (message as { subtype?: string }).subtype === 'init') {
          newSdkSessionId = (message as { session_id: string }).session_id
          logger.log(`[forkSession] received init, new session=${newSdkSessionId?.slice(0, 8)}`)
        } else if (message.type === 'result') {
          logger.log(`[forkSession] fork turn complete, transcript persisted`)
          break
        }
      }
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : String(e)
      const isExpectedAbort = errMsg.includes('abort') || errMsg.includes('aborted') || abortController.signal.aborted
      if (!isExpectedAbort) {
        logger.error(`[forkSession] unexpected error:`, e)
      }
    } finally {
      clearTimeout(timeoutHandle)
    }

    if (!newSdkSessionId) {
      logger.error(`[forkSession] failed — did not receive system:init`)
      return null
    }

    logger.log(`[forkSession] success newSdkSessionId=${newSdkSessionId.slice(0, 8)}`)
    return { newSdkSessionId }
  }

  dispose() {
    for (const [id, session] of this.sessions) {
      this.stopSession(id)
      // Forcefully terminate the CLI subprocess
      try {
        session.queryInstance?.close()
      } catch {
        // Ignore errors during shutdown
      }
      clearRuntimeEventHistory(id)
    }
    // Do NOT clean up worktrees on dispose — they should persist across app restarts.
    // Users explicitly discard worktrees via the UI.
    this.sessions.clear()
    sdkSessionIds.clear()
  }

  // --- Worktree operations ---

  async getWorktreeStatus(sessionId: string): Promise<{ diff: string; branchName: string; worktreePath: string; sourceBranch: string } | null> {
    return worktreeManager.getWorktreeStatus(sessionId)
  }

  async cleanupWorktree(sessionId: string, deleteBranch = true): Promise<boolean> {
    const session = this.sessions.get(sessionId)
    try {
      await worktreeManager.removeWorktree(sessionId, deleteBranch)
      if (session) {
        // Restore original cwd
        if (session.originalCwd) {
          session.cwd = session.originalCwd
        }
        session.worktreeInfo = undefined
        session.originalCwd = undefined
        this.send('claude:worktree-info', sessionId, null)
      }
      return true
    } catch (err) {
      logger.error(`[Claude] Failed to cleanup worktree: ${err}`)
      return false
    }
  }

}
