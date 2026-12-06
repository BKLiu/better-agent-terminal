import type { BrowserWindow } from 'electron'
import { createRequire } from 'module'
import { existsSync, promises as fs } from 'fs'
import os from 'os'
import * as pathModule from 'path'
import type { ClaudeMessage, ClaudeToolCall, ClaudeSessionState } from '../src/types/claude-agent'
import type { SessionSummary } from './claude-agent-manager'
import { CODEX_EFFORT_LEVELS, type CodexEffortLevel } from '../src/types'
import { codexTransientNoticeKind } from '../src/lib/codex-error-classify'
import { BAT_DEFAULT_CODEX_MODEL } from '../src/lib/codex-model-args'
import { prepareImageForApi } from './image-utils'
import { logger } from './logger'
import { broadcastHub } from './remote/broadcast-hub'
import { wrapInterruptedPrompt } from './agent-prompt-utils'
import { worktreeManager, type WorktreeInfo } from './worktree-manager'
import { resolveBundledCodexLayout, prependPathDirs, type BundledCodexLayout } from './codex-bundled-path'
import { loadCodexModels, type CodexModelInfo } from './codex-models'
import { probeCodexVersion, resolveCodexRuntime, type CodexCandidateSource } from './codex-runtime-resolver'

type CodexSandboxMode = 'read-only' | 'workspace-write' | 'danger-full-access'
type CodexApprovalPolicy = 'untrusted' | 'on-request' | 'never'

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
  callCacheRead: number
  callCacheWrite: number
  lastQueryCalls: number
}

interface QueuedMessage {
  prompt: string
  images?: string[]
}

interface CodexSessionInstance {
  abortController: AbortController
  state: ClaudeSessionState
  threadId?: string
  cwd: string
  worktreeInfo?: WorktreeInfo
  originalCwd?: string
  metadata: SessionMetadata
  codexInstance?: unknown
  thread?: unknown
  sandboxMode: CodexSandboxMode
  approvalPolicy: CodexApprovalPolicy
  model?: string
  effort: CodexEffortLevel
  messageQueue: QueuedMessage[]
  currentPrompt?: string
  isResting?: boolean
  isRunning?: boolean
  startTime?: number
  lastEventAt?: number
  /** `Codex CLI <version> (<source>)`, shown once as a system notice (T0373). */
  runtimeNotice?: string
}

type HistoryItem = ClaudeMessage | ClaudeToolCall

type CodexStartOptions = {
  cwd: string
  prompt?: string
  permissionMode?: string
  model?: string
  effort?: string
  codexSandboxMode?: CodexSandboxMode
  codexApprovalPolicy?: CodexApprovalPolicy
  agentPreset?: string
  useWorktree?: boolean
  worktreePath?: string
  worktreeBranch?: string
  [key: string]: unknown
}

// Lazy SDK import
let CodexClass: unknown = null

function getCodexInstallHint(): string {
  if (process.platform === 'darwin') {
    return 'brew install codex'
  }
  if (process.platform === 'win32') {
    return 'winget install OpenAI.Codex (or npm i -g @openai/codex)'
  }
  return 'brew install codex (see https://github.com/openai/codex for other install options)'
}

async function getCodexClass(): Promise<unknown> {
  if (!CodexClass) {
    try {
      const sdk = await import('@openai/codex-sdk')
      CodexClass = (sdk as Record<string, unknown>).Codex || (sdk as Record<string, unknown>).default
    } catch (err) {
      logger.error('[codex] Failed to import @openai/codex-sdk:', err)
      const cause = err instanceof Error ? err.message : String(err)
      throw new Error(`Codex SDK not available: ${cause}`)
    }
  }
  return CodexClass
}

// Resolve to the bundled Codex *native* binary. The top-level @openai/codex
// wrapper ships a JS launcher (bin/codex.js) and bin/.bin/codex.cmd on Windows;
// neither can be passed directly to child_process.spawn without a shell
// (Node 20+ refuses to spawn .cmd/.bat implicitly, and .js needs `node`).
// The native exe lives in the per-platform optionalDependency:
//   @openai/codex-<platform>-<arch>/vendor/<triple>/bin/codex[.exe]    (>= 0.160)
//   @openai/codex-<platform>-<arch>/vendor/<triple>/codex/codex[.exe]  (legacy)
// See resolveBundledCodexLayout() in ./codex-bundled-path.
function codexTargetTriple(): string | undefined {
  const { platform, arch } = process
  if (platform === 'linux' && arch === 'x64') return 'x86_64-unknown-linux-musl'
  if (platform === 'linux' && arch === 'arm64') return 'aarch64-unknown-linux-musl'
  if (platform === 'darwin' && arch === 'x64') return 'x86_64-apple-darwin'
  if (platform === 'darwin' && arch === 'arm64') return 'aarch64-apple-darwin'
  if (platform === 'win32' && arch === 'x64') return 'x86_64-pc-windows-msvc'
  if (platform === 'win32' && arch === 'arm64') return 'aarch64-pc-windows-msvc'
  return undefined
}

function findBundledCodex(): BundledCodexLayout | undefined {
  const exe = process.platform === 'win32' ? 'codex.exe' : 'codex'
  const triple = codexTargetTriple()
  if (!triple) return undefined
  const platformPkg = `@openai/codex-${process.platform}-${process.arch}`
  try {
    const req = createRequire(import.meta.url ?? __filename)
    let pkgJson = req.resolve(`${platformPkg}/package.json`)
    if (pkgJson.includes('app.asar') && !pkgJson.includes('app.asar.unpacked')) {
      pkgJson = pkgJson.replace('app.asar', 'app.asar.unpacked')
    }
    return resolveBundledCodexLayout(pathModule.dirname(pkgJson), triple, exe, existsSync)
  } catch {
    // Platform package not installed — fall through.
  }
  return undefined
}

interface CodexBinaryChoice extends BundledCodexLayout {
  version?: string
  source: CodexCandidateSource | 'BAT_CODEX_BIN'
}

// pathDirs is non-empty only for the bundled binary (helper dirs such as rg).
async function findCodexBinary(stag: string): Promise<CodexBinaryChoice | undefined> {
  // 1. Explicit override wins and is never version-compared (escape hatch).
  const override = process.env.BAT_CODEX_BIN
  if (override && existsSync(override)) {
    const version = await probeCodexVersion(override)
    logger.log(`${stag} Codex binary: BAT_CODEX_BIN=${override} version=${version ?? 'unknown'}`)
    return { binary: override, pathDirs: [], version, source: 'BAT_CODEX_BIN' }
  }

  // 2. Newest of embedded / official installer / Desktop App / PATH (T0373). A newer
  //    Codex may write config.toml values an older binary cannot parse (BUG-083 H3).
  const { selected, candidates } = await resolveCodexRuntime(findBundledCodex())
  for (const c of candidates) {
    logger.log(`${stag} Codex candidate: ${c.source} ${c.path} version=${c.version ?? 'unknown'}`)
  }
  if (!selected) {
    logger.log(`${stag} Codex binary: no candidate found`)
    return undefined
  }
  logger.log(`${stag} Codex binary selected: ${selected.source} ${selected.path} version=${selected.version ?? 'unknown'}`)
  return { binary: selected.path, pathDirs: selected.pathDirs, version: selected.version, source: selected.source }
}

// gpt-5.5 currently requires ChatGPT login (not available via API key auth).
// T1061: the literal lives once, in src/lib/codex-model-args.ts (the Codex panel shares it); still the fallback here.
export const DEFAULT_CODEX_MODEL = BAT_DEFAULT_CODEX_MODEL

// Fallback when `~/.codex/models_cache.json` is unavailable (see codex-models.ts). The first four
// mirror the visible entries of a Codex 0.159 cache, in its priority order (T0370). `gpt-5.4` and
// `o3` were dropped: ChatGPT accounts get "not supported when using Codex with a ChatGPT account" (T0366).
const CODEX_MODELS: CodexModelInfo[] = [
  { value: 'gpt-6-luna', displayName: 'GPT-6-Luna', description: 'Fast and affordable model for easier tasks.', efforts: ['low', 'medium', 'high', 'xhigh', 'max'] },
  { value: 'gpt-5.6-terra', displayName: 'GPT-5.6-Terra', description: 'Older balanced model for straightforward work.', efforts: ['low', 'medium', 'high', 'xhigh', 'max', 'ultra'] },
  { value: 'gpt-5.6-luna', displayName: 'GPT-5.6-Luna', description: 'Older fast and efficient model.', efforts: ['low', 'medium', 'high', 'xhigh', 'max'] },
  { value: 'gpt-5.5', displayName: 'GPT-5.5', description: 'Legacy coding model · BAT default (ChatGPT login)', efforts: ['low', 'medium', 'high', 'xhigh'] },
  { value: 'gpt-5.4-mini', displayName: 'GPT-5.4 Mini', description: 'Fast GPT-5.4' },
  { value: 'gpt-5.3-codex', displayName: 'GPT-5.3 Codex', description: 'GPT-5.3 · codex variant' },
  { value: 'gpt-5.3-codex-spark', displayName: 'GPT-5.3 Codex Spark', description: 'GPT-5.3 · lightweight codex' },
  { value: 'codex-mini-latest', displayName: 'Codex Mini', description: 'codex-mini · optimized for code' },
  { value: 'o4-mini', displayName: 'o4-mini', description: 'OpenAI o4-mini · fast reasoning' },
  { value: 'gpt-4.1', displayName: 'GPT-4.1', description: 'OpenAI GPT-4.1' },
]

const sdkThreadIds = new Map<string, string>()

// Save a data URL (data:image/png;base64,...) to a temp file with resize, returns absolute path or null.
async function dataUrlToTempFile(dataUrl: string): Promise<string | null> {
  const prepared = prepareImageForApi(dataUrl)
  if (!prepared) return null
  const ext = prepared.mimeType === 'image/png' ? 'png' : 'jpg'
  const buf = Buffer.from(prepared.base64, 'base64')
  const dir = pathModule.join(os.tmpdir(), 'bat-codex-images')
  await fs.mkdir(dir, { recursive: true })
  const filePath = pathModule.join(dir, `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`)
  await fs.writeFile(filePath, buf)
  return filePath
}

function getCodexSessionsRoot(): string {
  return pathModule.join(os.homedir(), '.codex', 'sessions')
}

async function findSessionLogForThread(threadId: string): Promise<string | null> {
  const root = getCodexSessionsRoot()
  const yearDirs = await fs.readdir(root, { withFileTypes: true }).catch(() => [])
  for (const yearDir of yearDirs.filter(entry => entry.isDirectory()).sort((a, b) => b.name.localeCompare(a.name))) {
    const yearPath = pathModule.join(root, yearDir.name)
    const monthDirs = await fs.readdir(yearPath, { withFileTypes: true }).catch(() => [])
    for (const monthDir of monthDirs.filter(entry => entry.isDirectory()).sort((a, b) => b.name.localeCompare(a.name))) {
      const monthPath = pathModule.join(yearPath, monthDir.name)
      const dayDirs = await fs.readdir(monthPath, { withFileTypes: true }).catch(() => [])
      for (const dayDir of dayDirs.filter(entry => entry.isDirectory()).sort((a, b) => b.name.localeCompare(a.name))) {
        const dayPath = pathModule.join(monthPath, dayDir.name)
        const files = await fs.readdir(dayPath, { withFileTypes: true }).catch(() => [])
        const match = files.find(entry => entry.isFile() && entry.name.includes(threadId) && entry.name.endsWith('.jsonl'))
        if (match) return pathModule.join(dayPath, match.name)
      }
    }
  }
  return null
}

async function readModelFromSessionLog(threadId: string): Promise<string | undefined> {
  const sessionLogPath = await findSessionLogForThread(threadId)
  if (!sessionLogPath) return undefined

  const content = await fs.readFile(sessionLogPath, 'utf8').catch(() => '')
  if (!content) return undefined

  for (const line of content.split('\n')) {
    if (!line.trim()) continue
    try {
      const entry = JSON.parse(line) as {
        type?: string
        payload?: {
          model?: string
          collaboration_mode?: { settings?: { model?: string } }
        }
      }
      if (entry.type === 'turn_context') {
        const model = entry.payload?.model || entry.payload?.collaboration_mode?.settings?.model
        if (model) return model
      }
    } catch {
      // Ignore malformed log lines and keep scanning.
    }
  }

  return undefined
}

function stringifyCodexError(error: unknown, fallback = 'Unknown error'): string {
  if (!error) return fallback
  if (typeof error === 'string') return annotateCodexError(error)
  if (error instanceof Error) return annotateCodexError(error.message || fallback)
  if (typeof error === 'object') {
    const record = error as Record<string, unknown>
    const nested = record.message ?? record.error ?? record.cause
    if (typeof nested === 'string' && nested.trim()) return annotateCodexError(nested)
    try {
      return annotateCodexError(JSON.stringify(error))
    } catch {
      return annotateCodexError(String(error))
    }
  }
  return annotateCodexError(String(error))
}

function annotateCodexError(message: string): string {
  // Backend rejects an unknown / unauthorized model slug. Usually means the
  // bundled codex CLI is older than the model the user selected — upgrading
  // the CLI (or our SDK bundle) typically fixes it.
  if (/The model `[^`]+` does not exist or you do not have access to it/i.test(message)) {
    return `${message}\n\nHint: try upgrading codex CLI (npm i -g @openai/codex) — new models like gpt-5.5 need a recent CLI.`
  }
  return message
}

function parseTimestamp(value: unknown): number {
  if (typeof value !== 'string') return Date.now()
  const ts = Date.parse(value)
  return Number.isNaN(ts) ? Date.now() : ts
}

function normalizeCodexEffort(value: unknown): CodexEffortLevel {
  return typeof value === 'string' && CODEX_EFFORT_LEVELS.includes(value as CodexEffortLevel)
    ? value as CodexEffortLevel
    : 'high'
}

export class CodexAgentManager {
  private sessions: Map<string, CodexSessionInstance> = new Map()
  // findCodexBinary() is async (version probes): de-duplicate concurrent starts of one session.
  private pendingStarts: Map<string, Promise<boolean>> = new Map()
  private getWindows: () => BrowserWindow[]

  constructor(getWindows: () => BrowserWindow[]) {
    this.getWindows = getWindows
  }

  private send(channel: string, ...args: unknown[]) {
    for (const win of this.getWindows()) {
      if (!win.isDestroyed()) {
        win.webContents.send(channel, ...args)
      }
    }
    broadcastHub.broadcast(channel, ...args)
  }

  private static readonly MSG_BUFFER_CAP = 300

  private rebuildThread(session: CodexSessionInstance): void {
    if (!session.codexInstance || !session.threadId) return
    const threadOpts: Record<string, unknown> = {
      workingDirectory: session.cwd,
      sandboxMode: session.sandboxMode,
      approvalPolicy: session.approvalPolicy,
      modelReasoningEffort: session.effort,
      skipGitRepoCheck: true,
    }
    if (session.model) threadOpts.model = session.model
    const codex = session.codexInstance as Record<string, (id: string, opts: Record<string, unknown>) => unknown>
    session.thread = codex.resumeThread(session.threadId, threadOpts)
  }

  private abortRunningTurn(session: CodexSessionInstance): boolean {
    if (!session.isRunning) return false
    session.abortController.abort()
    session.abortController = new AbortController()
    session.isRunning = false
    session.state.isStreaming = false
    session.currentPrompt = undefined
    session.messageQueue = []
    return true
  }

  private async syncModelFromSessionLog(sessionId: string) {
    const session = this.sessions.get(sessionId)
    const threadId = session?.threadId
    if (!session || !threadId) return

    const model = await readModelFromSessionLog(threadId).catch(() => undefined)
    if (!model || session.metadata.model === model) return

    logger.log(`[codex:${sessionId.slice(0, 8)}] Resolved session model from log: ${model}`)
    session.model = model
    session.metadata.model = model
    this.send('claude:status', sessionId, { ...session.metadata })
  }

  private addMessage(sessionId: string, msg: ClaudeMessage) {
    const session = this.sessions.get(sessionId)
    if (session) {
      session.state.messages.push(msg)
      if (session.state.messages.length > CodexAgentManager.MSG_BUFFER_CAP) {
        session.state.messages = session.state.messages.slice(-CodexAgentManager.MSG_BUFFER_CAP)
      }
    }
    this.send('claude:message', sessionId, msg)
  }

  private addToolCall(sessionId: string, tool: ClaudeToolCall) {
    const session = this.sessions.get(sessionId)
    if (session) {
      session.state.messages.push(tool)
      if (session.state.messages.length > CodexAgentManager.MSG_BUFFER_CAP) {
        session.state.messages = session.state.messages.slice(-CodexAgentManager.MSG_BUFFER_CAP)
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

  // BUG-083: Codex reports config warnings and transport retries ("Reconnecting... n/m",
  // "Falling back from WebSockets to HTTPS transport") as errors while the turn keeps running.
  // Show them as a system notice instead of claude:error (which ends streaming).
  // Returns false when the message is a real error the caller must still report.
  private showCodexTransientNotice(
    sessionId: string,
    session: CodexSessionInstance,
    errMsg: string,
    shownThisTurn: Set<string>,
    stag: string,
  ): boolean {
    const kind = codexTransientNoticeKind(errMsg)
    if (!kind) return false
    logger.log(`${stag} Codex ${kind} notice (not an error): ${errMsg}`)
    const notice = `⚠️ ${errMsg}`
    // Config warnings repeat at the start of every turn: shown once per session.
    // Retry counters change on every attempt: only the first notice of each kind per turn.
    const alreadyShown = kind === 'config-warning'
      ? session.state.messages.some(m => (m as ClaudeMessage).content === notice)
      : shownThisTurn.has(kind)
    if (!alreadyShown) {
      shownThisTurn.add(kind)
      this.addMessage(sessionId, {
        id: `sys-codex-notice-${kind}-${Date.now()}`,
        sessionId,
        role: 'system',
        content: notice,
        timestamp: Date.now(),
      })
    }
    return true
  }

  private hasToolCall(sessionId: string, toolId: string): boolean {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    return session.state.messages.some(m => 'toolName' in m && m.id === toolId)
  }

  private parseJsonRecord(value: unknown): Record<string, unknown> | undefined {
    if (!value) return undefined
    if (typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>
    if (typeof value !== 'string') return undefined
    const trimmed = value.trim()
    if (!trimmed.startsWith('{')) return undefined
    try {
      const parsed = JSON.parse(trimmed)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed as Record<string, unknown>
        : undefined
    } catch {
      return undefined
    }
  }

  private parseJsonValue(value: string): unknown {
    const trimmed = value.trim()
    if (!trimmed) return value
    if (!['{', '[', '"'].includes(trimmed[0])) return value
    try { return JSON.parse(trimmed) } catch { return value }
  }

  private textFromContentBlocks(value: unknown): string | undefined {
    if (!value) return undefined
    if (typeof value === 'string') return value
    if (Array.isArray(value)) {
      const texts = value
        .map(item => {
          const record = item && typeof item === 'object' ? item as Record<string, unknown> : undefined
          if (record?.type === 'text' && typeof record.text === 'string') return record.text
          if (typeof item === 'string') return item
          return undefined
        })
        .filter((text): text is string => typeof text === 'string' && text.length > 0)
      return texts.length > 0 ? texts.join('\n\n') : undefined
    }
    if (typeof value === 'object') {
      const record = value as Record<string, unknown>
      if (record.content !== undefined) return this.textFromContentBlocks(record.content)
      if (typeof record.text === 'string') return record.text
    }
    return undefined
  }

  private formatObjectTextMap(value: unknown): string | undefined {
    const parsed = typeof value === 'string' ? this.parseJsonValue(value) : value
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined
    const entries = Object.entries(parsed as Record<string, unknown>)
    if (entries.length === 0) return undefined
    if (!entries.every(([, v]) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || v == null)) return undefined
    return entries.map(([key, v]) => `${key}:\n${String(v ?? '')}`).join('\n\n')
  }

  private normalizeToolResult(value: unknown): string {
    const contentText = this.textFromContentBlocks(value)
    if (contentText !== undefined) return this.formatObjectTextMap(contentText) ?? contentText
    const objectText = this.formatObjectTextMap(value)
    if (objectText !== undefined) return objectText
    if (typeof value === 'string') return value
    return JSON.stringify(value ?? '')
  }

  private parseFunctionArguments(payload: Record<string, unknown>): Record<string, unknown> {
    const parsed = this.parseJsonRecord(payload.arguments ?? payload.input)
    if (parsed) return parsed
    if (typeof payload.input === 'string') return { input: payload.input }
    if (typeof payload.arguments === 'string') return { input: payload.arguments }
    return {}
  }

  private toolNameForResponseItem(name: string): string {
    if (name === 'shell_command') return 'Bash'
    if (name === 'apply_patch') return 'ApplyPatch'
    if (name === 'update_plan') return 'TodoWrite'
    if (name === 'view_image') return 'ViewImage'
    return name || 'Tool'
  }

  private toolInputForResponseItem(name: string, args: Record<string, unknown>): Record<string, unknown> {
    if (name === 'shell_command') {
      return {
        command: typeof args.command === 'string' ? args.command : String(args.input ?? ''),
        ...(typeof args.workdir === 'string' ? { workdir: args.workdir } : {}),
        ...(typeof args.timeout_ms === 'number' ? { timeoutMs: args.timeout_ms } : {}),
      }
    }
    if (name === 'apply_patch') {
      return { patch: typeof args.input === 'string' ? args.input : JSON.stringify(args, null, 2) }
    }
    if (name === 'update_plan') {
      const plan = Array.isArray(args.plan) ? args.plan : []
      return {
        todos: plan.map(item => {
          const record = item && typeof item === 'object' ? item as Record<string, unknown> : {}
          return {
            content: String(record.step ?? ''),
            status: String(record.status ?? 'pending'),
          }
        }),
      }
    }
    return args
  }

  private buildToolCallFromResponseItem(sessionId: string, payload: Record<string, unknown>, timestamp: number): ClaudeToolCall | null {
    const callId = String(payload.call_id || payload.id || '')
    const name = String(payload.name || '')
    if (!callId || !name) return null
    const args = this.parseFunctionArguments(payload)
    return {
      id: callId,
      sessionId,
      toolName: this.toolNameForResponseItem(name),
      input: this.toolInputForResponseItem(name, args),
      status: 'running',
      timestamp,
    }
  }

  private resultFromResponseItemOutput(payload: Record<string, unknown>): { result: string; status: 'completed' | 'error' } {
    const rawOutput = typeof payload.output === 'string' ? payload.output : this.normalizeToolResult(payload.output)
    const parsed = this.parseJsonRecord(rawOutput)
    const outputText = parsed?.output !== undefined ? this.normalizeToolResult(parsed.output) : rawOutput
    const metadata = parsed?.metadata && typeof parsed.metadata === 'object' ? parsed.metadata as Record<string, unknown> : undefined
    const exitCode = typeof metadata?.exit_code === 'number'
      ? metadata.exit_code
      : /^Exit code:\s*(-?\d+)/m.exec(outputText)?.[1]
    const status = exitCode !== undefined && Number(exitCode) !== 0 ? 'error' : 'completed'
    return { result: outputText.slice(0, 8000), status }
  }

  private handleResponseItemToolEvent(sessionId: string, payload: Record<string, unknown>, timestamp: number): void {
    const payloadType = payload.type
    if (payloadType === 'function_call' || payloadType === 'custom_tool_call') {
      const toolCall = this.buildToolCallFromResponseItem(sessionId, payload, timestamp)
      if (!toolCall) return
      if (this.hasToolCall(sessionId, toolCall.id)) {
        this.updateToolCall(sessionId, toolCall.id, { input: toolCall.input })
      } else {
        this.addToolCall(sessionId, toolCall)
      }
      return
    }

    if (payloadType === 'function_call_output' || payloadType === 'custom_tool_call_output') {
      const callId = String(payload.call_id || payload.id || '')
      if (!callId) return
      if (!this.hasToolCall(sessionId, callId)) {
        this.addToolCall(sessionId, {
          id: callId,
          sessionId,
          toolName: 'Tool',
          input: {},
          status: 'running',
          timestamp,
        })
      }
      this.updateToolCall(sessionId, callId, this.resultFromResponseItemOutput(payload))
    }
  }

  private replaceHistory(sessionId: string, items: HistoryItem[]) {
    const session = this.sessions.get(sessionId)
    if (session) {
      session.state.messages = items.slice(-CodexAgentManager.MSG_BUFFER_CAP)
    }
    this.send('claude:history', sessionId, items)
  }

  private async loadSessionHistory(sessionId: string, threadId: string): Promise<void> {
    const sessionLogPath = await findSessionLogForThread(threadId)
    if (!sessionLogPath) {
      logger.log(`[codex:${sessionId.slice(0, 8)}] No session log found for thread ${threadId.slice(0, 8)}`)
      this.replaceHistory(sessionId, [])
      return
    }

    const content = await fs.readFile(sessionLogPath, 'utf8').catch(() => '')
    if (!content) {
      this.replaceHistory(sessionId, [])
      return
    }

    const items: HistoryItem[] = []
    const toolIndexById = new Map<string, number>()

    for (const line of content.split('\n')) {
      if (!line.trim()) continue

      try {
        const entry = JSON.parse(line) as {
          timestamp?: string
          type?: string
          payload?: Record<string, unknown>
        }
        if (entry.type === 'response_item' && entry.payload) {
          const ts = parseTimestamp(entry.timestamp)
          const payloadType = entry.payload.type
          if (payloadType === 'function_call' || payloadType === 'custom_tool_call') {
            const toolCall = this.buildToolCallFromResponseItem(sessionId, entry.payload, ts)
            if (toolCall) {
              const existingIndex = toolIndexById.get(toolCall.id)
              if (existingIndex !== undefined) {
                items[existingIndex] = { ...(items[existingIndex] as ClaudeToolCall), ...toolCall }
              } else {
                toolIndexById.set(toolCall.id, items.length)
                items.push(toolCall)
              }
            }
          } else if (payloadType === 'function_call_output' || payloadType === 'custom_tool_call_output') {
            const callId = String(entry.payload.call_id || entry.payload.id || '')
            if (callId) {
              const result = this.resultFromResponseItemOutput(entry.payload)
              const existingIndex = toolIndexById.get(callId)
              if (existingIndex !== undefined) {
                items[existingIndex] = { ...(items[existingIndex] as ClaudeToolCall), ...result }
              } else {
                toolIndexById.set(callId, items.length)
                items.push({
                  id: callId,
                  sessionId,
                  toolName: 'Tool',
                  input: {},
                  status: result.status,
                  result: result.result,
                  timestamp: ts,
                })
              }
            }
          }
          continue
        }

        if (entry.type !== 'event_msg' || !entry.payload) continue

        const ts = parseTimestamp(entry.timestamp)
        const eventType = entry.payload.type
        if (typeof eventType !== 'string') continue

        if (eventType === 'user_message') {
          const message = entry.payload.message
          if (typeof message === 'string' && message.trim()) {
            items.push({
              id: `hist-user-${items.length}`,
              sessionId,
              role: 'user',
              content: message,
              timestamp: ts,
            })
          }
          continue
        }

        if (eventType === 'agent_message') {
          const message = entry.payload.message
          if (typeof message === 'string' && message.trim()) {
            items.push({
              id: `hist-assistant-${items.length}`,
              sessionId,
              role: 'assistant',
              content: message,
              timestamp: ts,
            })
          }
          continue
        }

        if (eventType === 'exec_command_end') {
          const toolId = String(entry.payload.call_id || `hist-bash-${items.length}`)
          const cmd = Array.isArray(entry.payload.command)
            ? entry.payload.command.map(part => String(part)).join(' ')
            : ''
          const aggregatedOutput = typeof entry.payload.aggregated_output === 'string'
            ? entry.payload.aggregated_output
            : ''
          const stderr = typeof entry.payload.stderr === 'string' ? entry.payload.stderr : ''
          const stdout = typeof entry.payload.stdout === 'string' ? entry.payload.stdout : ''
          const result = aggregatedOutput || stdout || stderr
          items.push({
            id: toolId,
            sessionId,
            toolName: 'Bash',
            input: { command: cmd },
            status: entry.payload.exit_code === 0 ? 'completed' : 'error',
            ...(result ? { result: result.slice(0, 4000) } : {}),
            timestamp: ts,
          })
          toolIndexById.set(toolId, items.length - 1)
          continue
        }

        if (eventType === 'patch_apply_end') {
          const toolId = String(entry.payload.call_id || `hist-edit-${items.length}`)
          const changes = entry.payload.changes
          const changedFiles = changes && typeof changes === 'object'
            ? Object.keys(changes as Record<string, unknown>)
            : []
          const stdout = typeof entry.payload.stdout === 'string' ? entry.payload.stdout : ''
          const stderr = typeof entry.payload.stderr === 'string' ? entry.payload.stderr : ''
          const summary = stdout || stderr || (changedFiles.length > 0 ? changedFiles.join('\n') : 'Patch applied')
          items.push({
            id: toolId,
            sessionId,
            toolName: 'Edit',
            input: { files: changedFiles },
            status: entry.payload.success === false ? 'error' : 'completed',
            result: summary.slice(0, 4000),
            timestamp: ts,
          })
          toolIndexById.set(toolId, items.length - 1)
        }
      } catch {
        // Ignore malformed log lines and keep scanning.
      }
    }

    logger.log(`[codex:${sessionId.slice(0, 8)}] Loaded ${items.length} history items from ${pathModule.basename(sessionLogPath)}`)
    this.replaceHistory(sessionId, items)
  }

  private makeMetadata(): SessionMetadata {
    return {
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
    }
  }

  async startSession(sessionId: string, options: CodexStartOptions): Promise<boolean> {
    if (this.sessions.has(sessionId)) return true
    const pending = this.pendingStarts.get(sessionId)
    if (pending) return pending
    const start = this.doStartSession(sessionId, options).finally(() => this.pendingStarts.delete(sessionId))
    this.pendingStarts.set(sessionId, start)
    return start
  }

  private addRuntimeNotice(sessionId: string): void {
    const session = this.sessions.get(sessionId)
    if (!session?.runtimeNotice) return
    if (session.state.messages.some(m => (m as ClaudeMessage).content === session.runtimeNotice)) return
    this.addMessage(sessionId, {
      id: `sys-codex-runtime-${sessionId}`,
      sessionId,
      role: 'system',
      content: session.runtimeNotice,
      timestamp: Date.now(),
    })
  }

  private async doStartSession(sessionId: string, options: CodexStartOptions): Promise<boolean> {
    if (this.sessions.has(sessionId)) return true

    const stag = `[codex:${sessionId.slice(0, 8)}]`
    const codexBinary = await findCodexBinary(stag)
    if (!codexBinary) {
      this.send('claude:error', sessionId, `Codex CLI not found. Install with: ${getCodexInstallHint()}`)
      return false
    }

    const codexPath = codexBinary.binary
    const effectiveModel = options.model || DEFAULT_CODEX_MODEL
    logger.log(`${stag} Starting session cwd=${options.cwd} model=${effectiveModel} codex=${codexPath}`)

    const sandboxMode = options.codexSandboxMode || 'workspace-write'
    const approvalPolicy = options.codexApprovalPolicy || 'on-request'

    let worktreeInfo: WorktreeInfo | undefined
    let effectiveCwd = options.cwd
    if (options.useWorktree) {
      if (options.worktreePath && existsSync(options.worktreePath)) {
        worktreeInfo = worktreeManager.rehydrate(sessionId, options.cwd, options.worktreePath, options.worktreeBranch || '')
        effectiveCwd = options.worktreePath
        logger.log(`${stag} reusing existing worktree at ${effectiveCwd}`)
      } else {
        try {
          worktreeInfo = await worktreeManager.createWorktree(sessionId, options.cwd)
          effectiveCwd = worktreeInfo.worktreePath
          logger.log(`${stag} using worktree at ${effectiveCwd}`)
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err)
          logger.warn(`${stag} Failed to create worktree, falling back to normal mode: ${errMsg}`)
        }
      }
    }

    const session: CodexSessionInstance = {
      abortController: new AbortController(),
      state: { sessionId, messages: [], isStreaming: false },
      cwd: effectiveCwd,
      metadata: {
        ...this.makeMetadata(),
        model: effectiveModel,
        cwd: effectiveCwd,
      },
      sandboxMode,
      approvalPolicy,
      model: effectiveModel,
      effort: normalizeCodexEffort(options.effort),
      messageQueue: [],
      startTime: Date.now(),
      runtimeNotice: `Codex CLI ${codexBinary.version ?? 'unknown'} (${codexBinary.source})`,
      ...(worktreeInfo ? { worktreeInfo, originalCwd: options.cwd } : {}),
    }

    this.sessions.set(sessionId, session)

    // Send init message
    this.addMessage(sessionId, {
      id: `sys-init-${sessionId}`,
      sessionId,
      role: 'system',
      content: `Codex session started (sandbox: ${sandboxMode}, approval: ${approvalPolicy})`,
      timestamp: Date.now(),
    })
    this.addRuntimeNotice(sessionId)

    if (options.useWorktree && worktreeInfo) {
      this.addMessage(sessionId, {
        id: `sys-worktree-${sessionId}`,
        sessionId,
        role: 'system',
        content: `🌳 Running in worktree isolation: \`${worktreeInfo.branchName}\`\nPath: ${worktreeInfo.worktreePath}`,
        timestamp: Date.now(),
      })
      this.send('claude:worktree-info', sessionId, {
        branchName: worktreeInfo.branchName,
        worktreePath: worktreeInfo.worktreePath,
        sourceBranch: worktreeInfo.sourceBranch,
        gitRoot: worktreeInfo.gitRoot,
      })
    } else if (options.useWorktree && !worktreeInfo) {
      this.addMessage(sessionId, {
        id: `sys-worktree-warn-${sessionId}`,
        sessionId,
        role: 'system',
        content: '⚠️ Failed to create worktree. Running in normal mode.',
        timestamp: Date.now(),
      })
    }

    // Create Codex instance and thread
    try {
      const Codex = await getCodexClass() as new (opts: Record<string, unknown>) => unknown
      const codexOpts: Record<string, unknown> = {
        codexPathOverride: codexPath,
        // T0369: exec does not self-update today; keep it that way (BUG-059 class).
        config: { check_for_update_on_startup: false },
      }
      if (codexBinary.pathDirs.length > 0) {
        // The SDK only prepends the bundled helper dirs (rg) when it resolves the
        // binary itself; with codexPathOverride we must do it. Passing env stops the
        // SDK from inheriting process.env, so start from a full copy.
        const baseEnv: Record<string, string> = {}
        for (const [key, value] of Object.entries(process.env)) {
          if (value !== undefined) baseEnv[key] = value
        }
        codexOpts.env = prependPathDirs(baseEnv, codexBinary.pathDirs)
      }
      const codex = new Codex(codexOpts)
      session.codexInstance = codex

      const threadOpts: Record<string, unknown> = {
        workingDirectory: effectiveCwd,
        sandboxMode,
        approvalPolicy,
        modelReasoningEffort: session.effort,
        skipGitRepoCheck: true,
      }
      threadOpts.model = effectiveModel

      const savedThreadId = sdkThreadIds.get(sessionId)
      let thread: unknown
      if (savedThreadId) {
        logger.log(`${stag} Resuming thread ${savedThreadId.slice(0, 8)}`)
        thread = (codex as Record<string, (id: string, opts?: Record<string, unknown>) => unknown>).resumeThread(savedThreadId, threadOpts)
      } else {
        thread = (codex as Record<string, (opts: Record<string, unknown>) => unknown>).startThread(threadOpts)
      }
      session.thread = thread

      // Extract thread ID if available
      const threadId = (thread as Record<string, unknown>)?.id as string | undefined
      if (threadId) {
        session.threadId = threadId
        session.metadata.sdkSessionId = threadId
        sdkThreadIds.set(sessionId, threadId)
      }

      this.send('claude:status', sessionId, { ...session.metadata })

      // If a prompt was provided, send it immediately
      if (options.prompt) {
        await this.sendMessage(sessionId, options.prompt)
      }

      return true
    } catch (err) {
      logger.error(`${stag} Failed to create Codex session:`, err)
      this.send('claude:error', sessionId, `Failed to start Codex: ${err instanceof Error ? err.message : String(err)}`)
      this.sessions.delete(sessionId)
      return false
    }
  }

  async sendMessage(sessionId: string, prompt: string, images?: string[]): Promise<boolean> {
    const session = this.sessions.get(sessionId)
    if (!session || !session.thread) return false

    const stag = `[codex:${sessionId.slice(0, 8)}]`
    const hasImages = !!images?.length
    prompt = prompt.trim()
    if (!prompt && hasImages) {
      prompt = 'Please analyze the attached image.'
    }
    if (!prompt && !hasImages) return false

    if (session.isRunning) {
      // Interrupt the running turn and proceed to start a fresh turn below.
      // We don't wait for the old turn to unwind because the Codex SDK's async
      // iterator doesn't reliably respond to AbortSignal — the for-await can
      // block forever waiting for the next event, so the old turn's finally
      // block never runs and any queued message is never drained.
      //
      // Instead we abort the old controller and replace session.abortController
      // with a fresh one below. The old turn's finally block checks
      // `session.abortController === ctrl` and will skip cleanup (including
      // queue drain) when it eventually unblocks. Its orphaned codex subprocess
      // exits on its own once its abort signal propagates.
      logger.log(`${stag} Interrupting running turn to start new message immediately`)
      const abortedPrompt = session.currentPrompt
      session.abortController.abort()
      session.messageQueue = []
      prompt = abortedPrompt ? wrapInterruptedPrompt(abortedPrompt, prompt) : prompt
      // Fall through to fresh-turn setup.
    }

    // Fresh controller for every turn so a prior abort() doesn't poison this one.
    session.abortController = new AbortController()
    session.isRunning = true
    session.currentPrompt = prompt
    session.state.isStreaming = true
    session.lastEventAt = Date.now()
    const ctrl = session.abortController

    // Add user message to UI (with note when images are attached, so remote viewers see context)
    const displayContent = prompt + (images?.length ? `\n[${images.length} image${images.length > 1 ? 's' : ''} attached]` : '')
    this.addMessage(sessionId, {
      id: `user-${Date.now()}`,
      sessionId,
      role: 'user',
      content: displayContent,
      timestamp: Date.now(),
    })

    // Materialise any data-URL images to temp files — the Codex SDK only accepts local image paths.
    const tempImagePaths: string[] = []
    if (images && images.length > 0) {
      for (const dataUrl of images) {
        try {
          const p = await dataUrlToTempFile(dataUrl)
          if (p) tempImagePaths.push(p)
        } catch (err) {
          logger.warn(`${stag} Failed to save pasted image to temp:`, err)
        }
      }
    }

    const turnStart = Date.now()
    let currentAssistantText = ''
    let currentThinkingText = ''
    let currentItemId = ''
    let sawTurnCompleted = false
    // Transient notice kinds already shown in this turn (see showCodexTransientNotice).
    const noticesShownThisTurn = new Set<string>()
    let idleTimedOut = false
    let idleTimer: ReturnType<typeof setTimeout> | undefined
    const IDLE_TIMEOUT_MS = 300_000

    const resetIdleTimer = () => {
      if (idleTimer) clearTimeout(idleTimer)
      idleTimer = setTimeout(() => {
        idleTimedOut = true
        logger.warn(`${stag} No events for ${IDLE_TIMEOUT_MS / 1000}s; aborting stalled turn`)
        ctrl.abort()
      }, IDLE_TIMEOUT_MS)
    }

    try {
      type CodexUserInput = { type: 'text'; text: string } | { type: 'local_image'; path: string }
      type CodexInput = string | CodexUserInput[]
      const thread = session.thread as { runStreamed: (input: CodexInput, opts?: { signal?: AbortSignal }) => Promise<{ events: AsyncIterable<Record<string, unknown>> }> }
      let input: CodexInput = prompt
      if (tempImagePaths.length > 0) {
        input = [
          ...tempImagePaths.map((path): CodexUserInput => ({ type: 'local_image', path })),
          ...(prompt ? [{ type: 'text' as const, text: prompt }] : []),
        ]
      }
      const { events } = await thread.runStreamed(input, { signal: ctrl.signal })

      resetIdleTimer()

      for await (const event of events) {
        if (ctrl.signal.aborted || session.abortController !== ctrl) break
        session.lastEventAt = Date.now()
        resetIdleTimer()

        const type = event.type as string
        if (logger.enabled && (type === 'item.started' || type === 'item.updated' || type === 'item.completed')) {
          const item = (event as { item?: Record<string, unknown> }).item
          const itemType = item?.type
          const keys = item ? Object.keys(item).join(',') : ''
          logger.log(`${stag} event: ${type} item.type=${itemType} keys=${keys}`)
          if (type === 'item.completed') {
            try {
              const snapshot = JSON.stringify(item, (_k, v) => typeof v === 'string' && v.length > 500 ? `${v.slice(0, 500)}…(+${v.length - 500})` : v)
              logger.log(`${stag} item.completed payload: ${snapshot?.slice(0, 2000)}`)
            } catch {
              logger.log(`${stag} item.completed payload: <unserializable>`)
            }
          }
        } else {
          logger.log(`${stag} event: ${type}`)
        }

        switch (type) {
          case 'response_item': {
            const payload = (event.payload || event.item || event) as Record<string, unknown> | undefined
            if (payload) this.handleResponseItemToolEvent(sessionId, payload, Date.now())
            break
          }

          case 'thread.started': {
            const threadId = (event.thread_id as string | undefined) || (event.threadId as string | undefined)
            if (threadId && !session.threadId) {
              session.threadId = threadId
              session.metadata.sdkSessionId = threadId
              sdkThreadIds.set(sessionId, threadId)
              this.send('claude:status', sessionId, { ...session.metadata })
            }
            break
          }

          case 'turn.started':
            session.metadata.numTurns++
            await this.syncModelFromSessionLog(sessionId)
            break

          case 'item.started': {
            const item = event.item as Record<string, unknown>
            const itemType = item?.type as string
            currentItemId = (item?.id as string) || `item-${Date.now()}`

            if (itemType === 'agent_message') {
              currentAssistantText = ''
              currentThinkingText = ''
            } else if (itemType === 'reasoning') {
              // Reasoning/thinking block
            } else if (itemType === 'command_execution') {
              const command = (item?.command as string) || (item?.input as string) || ''
              this.addToolCall(sessionId, {
                id: currentItemId,
                sessionId,
                toolName: 'Bash',
                input: { command },
                status: 'running',
                timestamp: Date.now(),
              })
            } else if (itemType === 'file_change') {
              const changes = item?.changes as Array<Record<string, unknown>> | undefined
              const filePath = changes?.[0]?.path as string || ''
              this.addToolCall(sessionId, {
                id: currentItemId,
                sessionId,
                toolName: 'Edit',
                input: { file_path: filePath },
                status: 'running',
                timestamp: Date.now(),
              })
            } else if (itemType === 'mcp_tool_call') {
              const server = (item?.server as string) || ''
              const tool = (item?.tool as string) || 'MCP'
              this.addToolCall(sessionId, {
                id: currentItemId,
                sessionId,
                toolName: server ? `${server}/${tool}` : tool,
                input: (item?.arguments as Record<string, unknown>) || {},
                status: 'running',
                timestamp: Date.now(),
              })
            } else if (itemType === 'web_search') {
              this.addToolCall(sessionId, {
                id: currentItemId,
                sessionId,
                toolName: 'WebSearch',
                input: { query: (item?.query as string) || '' },
                status: 'running',
                timestamp: Date.now(),
              })
            }
            break
          }

          case 'item.updated': {
            const item = event.item as Record<string, unknown>
            const itemType = item?.type as string

            if (itemType === 'agent_message') {
              const text = (item?.text as string) || (item?.content as string) || ''
              if (text && text.length > currentAssistantText.length) {
                const delta = text.slice(currentAssistantText.length)
                currentAssistantText = text
                this.send('claude:stream', sessionId, { text: delta })
              }
            } else if (itemType === 'reasoning') {
              const text = (item?.text as string) || (item?.content as string) || ''
              if (text && text.length > currentThinkingText.length) {
                const delta = text.slice(currentThinkingText.length)
                currentThinkingText = text
                this.send('claude:stream', sessionId, { thinking: delta })
              }
            }
            break
          }

          case 'item.completed': {
            const item = event.item as Record<string, unknown>
            const itemType = item?.type as string
            const itemId = (item?.id as string) || currentItemId

            if (itemType === 'agent_message') {
              const text = (item?.text as string) || (item?.content as string) || currentAssistantText
              this.addMessage(sessionId, {
                id: `msg-${Date.now()}`,
                sessionId,
                role: 'assistant',
                content: text,
                thinking: currentThinkingText || undefined,
                timestamp: Date.now(),
              })
              currentAssistantText = ''
              currentThinkingText = ''
            } else if (itemType === 'command_execution') {
              const output = (item?.aggregated_output as string) || (item?.output as string) || (item?.result as string) || ''
              const status = (item?.status as string) === 'failed' ? 'error' : 'completed'
              const exitCode = typeof item?.exit_code === 'number' ? item.exit_code as number : undefined
              if (!this.hasToolCall(sessionId, itemId)) {
                this.addToolCall(sessionId, {
                  id: itemId,
                  sessionId,
                  toolName: 'Bash',
                  input: { command: (item?.command as string) || '' },
                  status: 'running',
                  timestamp: Date.now(),
                })
              }
              const result = status === 'error' && exitCode !== undefined
                ? `[exit ${exitCode}]\n${output}`
                : output
              this.updateToolCall(sessionId, itemId, {
                status: status as 'completed' | 'error',
                result,
              })
            } else if (itemType === 'file_change') {
              const changes = item?.changes as Array<Record<string, unknown>> | undefined
              const diff = changes?.map(c => c.diff || `${c.kind}: ${c.path}`).join('\n') || 'File changed'
              const filePath = (changes?.[0]?.path as string) || ''
              if (!this.hasToolCall(sessionId, itemId)) {
                this.addToolCall(sessionId, {
                  id: itemId,
                  sessionId,
                  toolName: 'Edit',
                  input: { file_path: filePath },
                  status: 'running',
                  timestamp: Date.now(),
                })
              }
              this.updateToolCall(sessionId, itemId, {
                status: (item?.status as string) === 'failed' ? 'error' : 'completed',
                result: diff as string,
              })
            } else if (itemType === 'mcp_tool_call') {
              const status = (item?.status as string) === 'failed' ? 'error' : 'completed'
              const server = (item?.server as string) || ''
              const tool = (item?.tool as string) || 'MCP'
              const displayName = server ? `${server}/${tool}` : tool
              const errObj = item?.error as { message?: string } | undefined
              const result = status === 'error'
                ? (errObj?.message || JSON.stringify(item?.error ?? 'MCP call failed'))
                : (item?.result !== undefined ? this.normalizeToolResult(item.result) : '')
              if (!this.hasToolCall(sessionId, itemId)) {
                this.addToolCall(sessionId, {
                  id: itemId,
                  sessionId,
                  toolName: displayName,
                  input: (item?.arguments as Record<string, unknown>) || {},
                  status: 'running',
                  timestamp: Date.now(),
                })
              }
              this.updateToolCall(sessionId, itemId, {
                status: status as 'completed' | 'error',
                result,
              })
            } else if (itemType === 'web_search') {
              if (!this.hasToolCall(sessionId, itemId)) {
                this.addToolCall(sessionId, {
                  id: itemId,
                  sessionId,
                  toolName: 'WebSearch',
                  input: { query: (item?.query as string) || '' },
                  status: 'running',
                  timestamp: Date.now(),
                })
              }
              this.updateToolCall(sessionId, itemId, {
                status: 'completed',
                result: 'Search completed',
              })
            } else if (itemType === 'todo_list') {
              const items = item?.items as Array<Record<string, unknown>> | undefined
              const summary = items?.map(t => `${t.completed ? '[x]' : '[ ]'} ${t.text || t.description || ''}`).join('\n') || 'Todo list updated'
              if (!this.hasToolCall(sessionId, itemId)) {
                this.addToolCall(sessionId, {
                  id: itemId,
                  sessionId,
                  toolName: 'TodoWrite',
                  input: { todos: items || [] },
                  status: 'running',
                  timestamp: Date.now(),
                })
              }
              this.updateToolCall(sessionId, itemId, {
                status: 'completed',
                result: summary,
              })
            } else if (itemType === 'error') {
              const errMsg = stringifyCodexError(item?.message ?? item?.error)
              if (!this.showCodexTransientNotice(sessionId, session, errMsg, noticesShownThisTurn, stag)) {
                this.send('claude:error', sessionId, errMsg)
              }
            }
            break
          }

          case 'turn.completed': {
            sawTurnCompleted = true
            const usage = event.usage as { input_tokens?: number; cached_input_tokens?: number; output_tokens?: number } | undefined
            if (usage) {
              session.metadata.inputTokens += usage.input_tokens || 0
              session.metadata.outputTokens += usage.output_tokens || 0
              session.metadata.cacheReadTokens += usage.cached_input_tokens || 0
              session.metadata.lastQueryCalls = 1
            }
            await this.syncModelFromSessionLog(sessionId)
            session.metadata.durationMs = Date.now() - (session.startTime || turnStart)
            this.send('claude:status', sessionId, { ...session.metadata })

            this.send('claude:result', sessionId, {
              subtype: 'result',
              totalCost: session.metadata.totalCost,
              totalTokens: session.metadata.inputTokens + session.metadata.outputTokens,
              result: currentAssistantText || undefined,
            })
            this.send('claude:turn-end', sessionId, {
              reason: 'completed',
              totalCost: session.metadata.totalCost,
              totalTokens: session.metadata.inputTokens + session.metadata.outputTokens,
              result: currentAssistantText || undefined,
            })
            break
          }

          case 'turn.failed': {
            const errMsg = stringifyCodexError(event.error, 'Turn failed')
            logger.error(`${stag} Turn failed: ${errMsg}`)
            this.send('claude:error', sessionId, errMsg)
            this.send('claude:turn-end', sessionId, { reason: 'error', error: errMsg })
            break
          }

          case 'error': {
            // ThreadErrorEvent shape is { type: 'error', message: string }; older/alt payloads may nest under .error.
            const errMsg = stringifyCodexError((event as { message?: unknown }).message ?? event.error)
            if (this.showCodexTransientNotice(sessionId, session, errMsg, noticesShownThisTurn, stag)) break
            logger.error(`${stag} Error: ${errMsg}`)
            this.send('claude:error', sessionId, errMsg)
            break
          }
        }
      }
    } catch (err) {
      if (!ctrl.signal.aborted) {
        logger.error(`${stag} Query error:`, err)
        this.send('claude:error', sessionId, `Codex error: ${stringifyCodexError(err)}`)
      }
    } finally {
      if (idleTimer) clearTimeout(idleTimer)

      // Remove any temp image files we created for this turn; Codex has already read them.
      for (const p of tempImagePaths) {
        fs.unlink(p).catch(() => {})
      }

      // If a newer sendMessage has superseded this one, don't touch session state.
      if (session.abortController === ctrl) {
        if (!sawTurnCompleted) {
          if (idleTimedOut) {
            const msg = `Codex: no response from model after ${IDLE_TIMEOUT_MS / 1000}s. Please try again.`
            this.send('claude:error', sessionId, msg)
            this.send('claude:turn-end', sessionId, { reason: 'error', error: msg })
          } else if (!ctrl.signal.aborted) {
            logger.warn(`${stag} Turn ended without turn.completed; clearing UI state`)
            const msg = 'Codex turn ended unexpectedly.'
            this.send('claude:error', sessionId, msg)
            this.send('claude:turn-end', sessionId, { reason: 'error', error: msg })
          } else {
            this.send('claude:turn-end', sessionId, { reason: 'aborted' })
          }
        }
        session.isRunning = false
        session.state.isStreaming = false
        session.currentPrompt = undefined

        // Process queued messages
        const next = session.messageQueue.shift()
        if (next) {
          await this.sendMessage(sessionId, next.prompt, next.images)
        }
      }
    }

    return true
  }

  async stopSession(sessionId: string): Promise<boolean> {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    session.abortController.abort()
    session.state.isStreaming = false
    session.isRunning = false
    return true
  }

  abortSession(sessionId: string): boolean {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    session.abortController.abort()
    session.abortController = new AbortController()
    session.state.isStreaming = false
    session.isRunning = false
    session.currentPrompt = undefined
    session.messageQueue = []
    session.lastEventAt = undefined
    this.send('claude:result', sessionId, { subtype: 'aborted' })
    this.send('claude:turn-end', sessionId, { reason: 'aborted' })
    return true
  }

  async resetSession(sessionId: string): Promise<boolean> {
    const session = this.sessions.get(sessionId)
    if (!session) return false

    session.abortController.abort()
    session.state = { sessionId, messages: [], isStreaming: false }
    session.metadata = { ...this.makeMetadata(), model: session.model, cwd: session.cwd }
    session.thread = undefined
    session.threadId = undefined
    session.isRunning = false
    sdkThreadIds.delete(sessionId)
    this.send('claude:session-reset', sessionId)

    // Create a new thread
    session.abortController = new AbortController()
    try {
      const codex = session.codexInstance as Record<string, (opts: Record<string, unknown>) => unknown>
      const threadOpts: Record<string, unknown> = {
        workingDirectory: session.cwd,
        sandboxMode: session.sandboxMode,
        approvalPolicy: session.approvalPolicy,
        modelReasoningEffort: session.effort,
        skipGitRepoCheck: true,
      }
      if (session.model) threadOpts.model = session.model
      session.thread = codex.startThread(threadOpts)
      const threadId = (session.thread as Record<string, unknown>)?.id as string | undefined
      if (threadId) {
        session.threadId = threadId
        session.metadata.sdkSessionId = threadId
        sdkThreadIds.set(sessionId, threadId)
        await this.syncModelFromSessionLog(sessionId)
      }
    } catch (err) {
      logger.error(`[codex:${sessionId.slice(0, 8)}] Reset failed:`, err)
    }
    return true
  }

  restSession(sessionId: string): boolean {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    session.abortController.abort()
    session.isResting = true
    session.state.isStreaming = false
    session.isRunning = false
    session.codexInstance = undefined
    session.thread = undefined
    return true
  }

  wakeSession(sessionId: string): boolean {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    session.isResting = false
    session.abortController = new AbortController()
    return true
  }

  isResting(sessionId: string): boolean {
    return this.sessions.get(sessionId)?.isResting ?? false
  }

  async resumeSession(sessionId: string, threadId: string, cwd: string, model?: string, codexSandboxMode?: CodexSandboxMode, codexApprovalPolicy?: CodexApprovalPolicy, useWorktree?: boolean, worktreePath?: string, worktreeBranch?: string): Promise<boolean> {
    sdkThreadIds.set(sessionId, threadId)
    const result = await this.startSession(sessionId, {
      cwd, model,
      ...(codexSandboxMode ? { codexSandboxMode } : {}),
      ...(codexApprovalPolicy ? { codexApprovalPolicy } : {}),
      ...(useWorktree ? { useWorktree: true, worktreePath, worktreeBranch } : {}),
    })
    if (result) {
      await this.loadSessionHistory(sessionId, threadId).catch(err => {
        logger.error(`[codex:${sessionId.slice(0, 8)}] Failed to load session history:`, err)
        this.replaceHistory(sessionId, [])
      })
      // The loaded history replaced the start-up messages; show the runtime once more.
      this.addRuntimeNotice(sessionId)
    }
    return result
  }

  getSessionState(sessionId: string): ClaudeSessionState | null {
    return this.sessions.get(sessionId)?.state ?? null
  }

  getSessionMeta(sessionId: string): Record<string, unknown> | null {
    const session = this.sessions.get(sessionId)
    return session ? { ...session.metadata } : null
  }

  async getSupportedModels(_sessionId: string): Promise<Array<CodexModelInfo & { source: 'cache' | 'builtin' }>> {
    const cached = await loadCodexModels()
    if (cached) return cached.map(m => ({ ...m, source: 'cache' as const }))
    return CODEX_MODELS.map(m => ({ ...m, source: 'builtin' as const }))
  }

  setModel(sessionId: string, model: string): boolean {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    if (session.model === model) return true
    const aborted = this.abortRunningTurn(session)
    session.model = model
    session.metadata.model = model
    this.rebuildThread(session)
    this.addMessage(sessionId, {
      id: `sys-model-${Date.now()}`,
      sessionId,
      role: 'system',
      content: aborted
        ? `Codex model updated to ${model}. Previous turn aborted.`
        : `Codex model updated to ${model}.`,
      timestamp: Date.now(),
    })
    this.send('claude:status', sessionId, { ...session.metadata })
    return true
  }

  setSandboxMode(sessionId: string, sandboxMode: CodexSandboxMode): boolean {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    if (session.sandboxMode === sandboxMode) return true
    const aborted = this.abortRunningTurn(session)
    session.sandboxMode = sandboxMode
    this.rebuildThread(session)
    this.addMessage(sessionId, {
      id: `sys-sandbox-${Date.now()}`,
      sessionId,
      role: 'system',
      content: aborted
        ? `Codex sandbox updated to ${sandboxMode}. Previous turn aborted.`
        : `Codex sandbox updated to ${sandboxMode}.`,
      timestamp: Date.now(),
    })
    return true
  }

  setApprovalPolicy(sessionId: string, approvalPolicy: CodexApprovalPolicy): boolean {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    if (session.approvalPolicy === approvalPolicy) return true
    const aborted = this.abortRunningTurn(session)
    session.approvalPolicy = approvalPolicy
    this.rebuildThread(session)
    this.addMessage(sessionId, {
      id: `sys-approval-${Date.now()}`,
      sessionId,
      role: 'system',
      content: aborted
        ? `Codex approval updated to ${approvalPolicy}. Previous turn aborted.`
        : `Codex approval updated to ${approvalPolicy}.`,
      timestamp: Date.now(),
    })
    return true
  }

  setPermissionMode(_sessionId: string, _mode: string): boolean {
    return false
  }

  setEffort(sessionId: string, effort: string): boolean {
    const session = this.sessions.get(sessionId)
    if (!session) return false
    const next = normalizeCodexEffort(effort)
    if (session.effort === next) return true
    const aborted = this.abortRunningTurn(session)
    session.effort = next
    this.rebuildThread(session)
    this.addMessage(sessionId, {
      id: `sys-effort-${Date.now()}`,
      sessionId,
      role: 'system',
      content: aborted
        ? `Codex reasoning effort updated to ${next}. Previous turn aborted.`
        : `Codex reasoning effort updated to ${next}.`,
      timestamp: Date.now(),
    })
    return true
  }

  async stopTask(_sessionId: string, _taskId: string): Promise<boolean> {
    return false
  }

  async getAccountInfo(_sessionId: string): Promise<null> { return null }
  async getSupportedCommands(_sessionId: string): Promise<[]> { return [] }
  async getSupportedAgents(_sessionId: string): Promise<[]> { return [] }
  async getContextUsage(_sessionId: string): Promise<null> { return null }
  async forkSession(_sessionId: string): Promise<null> { return null }
  async fetchSubagentMessages(_sessionId: string, _agentToolUseId: string): Promise<[]> { return [] }
  async getWorktreeStatus(sessionId: string): Promise<{ diff: string; branchName: string; worktreePath: string; sourceBranch: string } | null> {
    return worktreeManager.getWorktreeStatus(sessionId)
  }

  async cleanupWorktree(sessionId: string, deleteBranch = true): Promise<boolean> {
    const session = this.sessions.get(sessionId)
    try {
      await worktreeManager.removeWorktree(sessionId, deleteBranch)
      if (session) {
        if (session.originalCwd) {
          session.cwd = session.originalCwd
          session.metadata.cwd = session.originalCwd
        }
        session.worktreeInfo = undefined
        session.originalCwd = undefined
        this.send('claude:worktree-info', sessionId, null)
      }
      return true
    } catch (err) {
      logger.error(`[Codex] Failed to cleanup worktree: ${err}`)
      return false
    }
  }

  resolvePermission(_sessionId: string, _toolUseId: string, _result: unknown): boolean { return false }
  resolveAskUser(_sessionId: string, _toolUseId: string, _answers: unknown): boolean { return false }

  async listSessions(_cwd: string): Promise<SessionSummary[]> {
    const root = getCodexSessionsRoot()
    const results: SessionSummary[] = []

    const yearDirs = await fs.readdir(root, { withFileTypes: true }).catch(() => [])
    for (const yearDir of yearDirs.filter(e => e.isDirectory())) {
      const yearPath = pathModule.join(root, yearDir.name)
      const monthDirs = await fs.readdir(yearPath, { withFileTypes: true }).catch(() => [])
      for (const monthDir of monthDirs.filter(e => e.isDirectory())) {
        const monthPath = pathModule.join(yearPath, monthDir.name)
        const dayDirs = await fs.readdir(monthPath, { withFileTypes: true }).catch(() => [])
        for (const dayDir of dayDirs.filter(e => e.isDirectory())) {
          const dayPath = pathModule.join(monthPath, dayDir.name)
          const files = await fs.readdir(dayPath, { withFileTypes: true }).catch(() => [])
          for (const file of files.filter(e => e.isFile() && e.name.endsWith('.jsonl'))) {
            const filePath = pathModule.join(dayPath, file.name)
            const threadId = file.name.replace(/\.jsonl$/, '')
            try {
              const stat = await fs.stat(filePath)
              const content = await fs.readFile(filePath, 'utf8').catch(() => '')
              let preview = ''
              for (const line of content.split('\n')) {
                if (!line.trim()) continue
                try {
                  const entry = JSON.parse(line) as { type?: string; payload?: { input?: string; op?: { type?: string; content?: { type?: string; text?: string }[] } } }
                  // Look for user input in the session log
                  const input = entry.payload?.input || entry.payload?.op?.content?.find?.(c => c.type === 'input_text')?.text
                  if (input && typeof input === 'string') {
                    preview = input.split('\n')[0].slice(0, 120)
                    break
                  }
                } catch { /* skip malformed lines */ }
              }
              results.push({
                sdkSessionId: threadId,
                timestamp: stat.mtimeMs,
                preview: preview || `(${threadId.slice(0, 8)}...)`,
                messageCount: 0,
              })
            } catch { /* skip unreadable files */ }
          }
        }
      }
    }

    return results.sort((a, b) => b.timestamp - a.timestamp).slice(0, 50)
  }

  killAll(): void {
    for (const [, session] of this.sessions) {
      session.abortController.abort()
    }
    this.sessions.clear()
  }

  dispose(): void {
    this.killAll()
  }
}
