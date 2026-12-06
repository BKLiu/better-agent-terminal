import type { AppSettings, ShellType, FontType, ColorPresetId, EnvVariable, AgentCommandType, StatuslineItemConfig, StatuslineItemId, LanguageCode, LogLevel, EffortLevel, ClaudeRuntimeSettings, TerminalLinkUnderlineSettings } from '../types'
import type { AgentPresetId } from '../types/agent-presets'
import { FONT_OPTIONS, COLOR_PRESETS, AGENT_COMMAND_OPTIONS, STATUSLINE_ITEMS, DEFAULT_CLAUDE_RUNTIME_SETTINGS } from '../types'
import { clampUsageLimitDelayMinutes } from '../lib/usage-limit'
import { migrateSettingsAgentFields } from '../lib/retired-agent-presets'
import { resolveCheckForUpdates } from '../lib/check-for-updates-migration'
import { normalizeCodexModelSetting } from '../lib/codex-model-args'
import {
  TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MAX,
  TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MIN,
  TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX,
  TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN,
  TOWER_NEW_CONV_IDLE_MINUTES_MAX,
  TOWER_NEW_CONV_IDLE_MINUTES_MIN,
  isTowerNewConvInt,
} from '../types/tower-new-conversation'
import { normalizeLinkUnderlineSettings } from '../lib/terminal-link-underline'
import { normalizeWorkerAlertSettings, type WorkerAlertConfig, type WorkerAlertKind, type WorkerAlertSettings } from '../lib/worker-alerts'

type Listener = () => void

const isWindows = typeof navigator !== 'undefined' && navigator.userAgent.includes('Windows');

// Terminal font zoom constraints (matches SettingsPanel range input)
export const FONT_SIZE_MIN = 8
export const FONT_SIZE_MAX = 32
export const FONT_SIZE_STEP = 1

const defaultSettings: AppSettings = {
  language: 'zh-TW',
  shell: 'auto',
  customShellPath: '',
  fontSize: 14,
  fontFamily: isWindows ? 'cascadia-code' : 'sf-mono',
  customFontFamily: '',
  theme: 'dark',
  colorPreset: 'novel',
  customBackgroundColor: '#1f1d1a',
  customForegroundColor: '#dfdbc3',
  customCursorColor: '#dfdbc3',
  globalEnvVars: [],
  defaultAgent: 'claude-code' as AgentPresetId,
  agentAutoCommand: true,
  agentCommandType: 'claude',
  agentCustomCommand: '',
  defaultTerminalCount: 1,
  createDefaultAgentTerminal: true,
  allowBypassPermissions: true,
  defaultModel: 'claude-opus-4-6',
  minimizeToTray: true,
  // T0864 (D288): on by default; the marker means "already migrated", so the first save of a new
  // install keeps a later user-chosen false (`resolveCheckForUpdates`).
  checkForUpdates: true,
  checkForUpdatesMigrated: true,
  includePrereleaseUpdates: true, // T0863 (D287): the fork only publishes pre-releases
  loggingEnabled: true,
  logLevel: 'debug',
  terminalServerScrollBufferLines: 1000,
  terminalServerIdleTimeoutMinutes: 30,
  agentCustomArgs: {},
  remotePort: 9876,
  claudeRuntime: { ...DEFAULT_CLAUDE_RUNTIME_SETTINGS },
  githubCliPath: '',
}

export const REMOTE_PORT_MIN = 1024
export const REMOTE_PORT_MAX = 65535
export const REMOTE_PORT_DEFAULT = 9876

class SettingsStore {
  private settings: AppSettings = { ...defaultSettings }
  private listeners: Set<Listener> = new Set()

  getSettings(): AppSettings {
    return this.settings
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify(): void {
    this.listeners.forEach(listener => listener())
  }

  setLanguage(language: LanguageCode): void {
    this.settings = { ...this.settings, language }
    this.notify()
    this.save()
  }

  setShell(shell: ShellType): void {
    this.settings = { ...this.settings, shell }
    this.notify()
    this.save()
  }

  setCustomShellPath(path: string): void {
    this.settings = { ...this.settings, customShellPath: path }
    this.notify()
    this.save()
  }

  setFontSize(size: number): void {
    const clamped = Math.max(FONT_SIZE_MIN, Math.min(FONT_SIZE_MAX, Math.round(size)))
    if (clamped === this.settings.fontSize) return
    this.settings = { ...this.settings, fontSize: clamped }
    this.notify()
    this.save()
  }

  zoomIn(): void {
    this.setFontSize(this.settings.fontSize + FONT_SIZE_STEP)
  }

  zoomOut(): void {
    this.setFontSize(this.settings.fontSize - FONT_SIZE_STEP)
  }

  resetZoom(): void {
    this.setFontSize(defaultSettings.fontSize)
  }

  setTheme(theme: 'dark' | 'light'): void {
    this.settings = { ...this.settings, theme }
    this.notify()
    this.save()
  }

  setFontFamily(fontFamily: FontType): void {
    this.settings = { ...this.settings, fontFamily }
    this.notify()
    this.save()
  }

  setCustomFontFamily(customFontFamily: string): void {
    this.settings = { ...this.settings, customFontFamily }
    this.notify()
    this.save()
  }

  setColorPreset(colorPreset: ColorPresetId): void {
    this.settings = { ...this.settings, colorPreset }
    this.notify()
    this.save()
  }

  setCustomBackgroundColor(customBackgroundColor: string): void {
    this.settings = { ...this.settings, customBackgroundColor }
    this.notify()
    this.save()
  }

  setCustomForegroundColor(customForegroundColor: string): void {
    this.settings = { ...this.settings, customForegroundColor }
    this.notify()
    this.save()
  }

  setCustomCursorColor(customCursorColor: string): void {
    this.settings = { ...this.settings, customCursorColor }
    this.notify()
    this.save()
  }

  // Environment Variables
  setGlobalEnvVars(envVars: EnvVariable[]): void {
    this.settings = { ...this.settings, globalEnvVars: envVars }
    this.notify()
    this.save()
  }

  addGlobalEnvVar(envVar: EnvVariable): void {
    const current = this.settings.globalEnvVars || []
    this.settings = { ...this.settings, globalEnvVars: [...current, envVar] }
    this.notify()
    this.save()
  }

  removeGlobalEnvVar(key: string): void {
    const current = this.settings.globalEnvVars || []
    this.settings = { ...this.settings, globalEnvVars: current.filter(e => e.key !== key) }
    this.notify()
    this.save()
  }

  updateGlobalEnvVar(key: string, updates: Partial<EnvVariable>): void {
    const current = this.settings.globalEnvVars || []
    this.settings = {
      ...this.settings,
      globalEnvVars: current.map(e => e.key === key ? { ...e, ...updates } : e)
    }
    this.notify()
    this.save()
  }

  // Agent Auto Command
  setAgentAutoCommand(agentAutoCommand: boolean): void {
    this.settings = { ...this.settings, agentAutoCommand }
    this.notify()
    this.save()
  }

  setAgentCommandType(agentCommandType: AgentCommandType): void {
    this.settings = { ...this.settings, agentCommandType }
    this.notify()
    this.save()
  }

  setAgentCustomCommand(agentCustomCommand: string): void {
    this.settings = { ...this.settings, agentCustomCommand }
    this.notify()
    this.save()
  }

  setDefaultTerminalCount(count: number): void {
    this.settings = { ...this.settings, defaultTerminalCount: Math.max(1, Math.min(5, count)) }
    this.notify()
    this.save()
  }

  setCreateDefaultAgentTerminal(create: boolean): void {
    this.settings = { ...this.settings, createDefaultAgentTerminal: create }
    this.notify()
    this.save()
  }

  setDefaultAgent(agent: AgentPresetId): void {
    this.settings = { ...this.settings, defaultAgent: agent }
    this.notify()
    this.save()
  }

  setAllowBypassPermissions(allow: boolean): void {
    this.settings = { ...this.settings, allowBypassPermissions: allow }
    this.notify()
    this.save()
  }


  // Agent Custom Args
  setAgentCustomArg(presetId: string, args: string): void {
    const current = this.settings.agentCustomArgs || {}
    const updated = { ...current }
    if (args.trim()) {
      updated[presetId] = args.trim()
    } else {
      delete updated[presetId]
    }
    this.settings = { ...this.settings, agentCustomArgs: updated }
    this.notify()
    this.save()
  }

  getAgentCustomArgs(presetId: string): string {
    return this.settings.agentCustomArgs?.[presetId] || ''
  }

  setCollapseToolOutputs(collapse: boolean): void {
    this.settings = { ...this.settings, collapseToolOutputs: collapse }
    this.notify()
    this.save()
  }

  setPromptClientPathHint(enabled: boolean): void {
    this.settings = { ...this.settings, promptClientPathHint: enabled }
    this.notify()
    this.save()
  }

  setMinimizeToTray(minimize: boolean): void {
    this.settings = { ...this.settings, minimizeToTray: minimize }
    this.notify()
    this.save()
  }

  setDefaultModel(model: string): void {
    this.settings = { ...this.settings, defaultModel: model || undefined }
    this.notify()
    this.save()
  }

  /**
   * T1060: Settings "Codex default model". Empty → `undefined` (codex uses its own config); a value that is not a
   * model id (`normalizeCodexModelSetting`) is not saved → false.
   */
  setCodexDefaultModel(model: string): boolean {
    const normalized = normalizeCodexModelSetting(model)
    if (normalized.kind === 'invalid') return false
    this.settings = { ...this.settings, codexDefaultModel: normalized.kind === 'valid' ? normalized.model : undefined }
    this.notify()
    this.save()
    return true
  }

  setDefaultEffort(effort: EffortLevel): void {
    this.settings = { ...this.settings, defaultEffort: effort }
    this.notify()
    this.save()
  }

  setShowDockBadge(show: boolean): void {
    this.settings = { ...this.settings, showDockBadge: show }
    this.notify()
    this.save()
    if (!show) window.electronAPI?.app?.setDockBadge?.(0)
  }

  setCacheAlarmTimer(enabled: boolean): void {
    this.settings = { ...this.settings, cacheAlarmTimer: enabled }
    this.notify()
    this.save()
  }

  setCacheExpiryWarning(enabled: boolean): void {
    this.settings = { ...this.settings, cacheExpiryWarning: enabled }
    this.notify()
    this.save()
  }

  setNotifyOnComplete(enabled: boolean): void {
    this.settings = { ...this.settings, notifyOnComplete: enabled }
    this.notify()
    this.save()
  }

  setNotifySound(enabled: boolean): void {
    this.settings = { ...this.settings, notifySound: enabled }
    this.notify()
    this.save()
  }

  setNotifyOnlyBackground(enabled: boolean): void {
    this.settings = { ...this.settings, notifyOnlyBackground: enabled }
    this.notify()
    this.save()
  }

  /** T1057: Worker / Tower alerts, effective (src/lib/worker-alerts.ts; absent / malformed = off). */
  getWorkerAlerts(): WorkerAlertSettings {
    return normalizeWorkerAlertSettings(this.settings.workerAlerts)
  }

  setWorkerAlertConfig(kind: WorkerAlertKind, patch: Partial<WorkerAlertConfig>): void {
    const current = this.getWorkerAlerts()
    this.settings = { ...this.settings, workerAlerts: normalizeWorkerAlertSettings({ ...current, [kind]: { ...current[kind], ...patch } }) }
    this.notify()
    this.save()
  }

  setWorkerAlertsAlsoWhenFocused(enabled: boolean): void {
    this.settings = { ...this.settings, workerAlerts: { ...this.getWorkerAlerts(), alsoWhenFocused: enabled } }
    this.notify()
    this.save()
  }

  setLoggingEnabled(enabled: boolean): void {
    this.settings = { ...this.settings, loggingEnabled: enabled }
    this.notify()
    this.save()
  }

  setLogLevel(level: LogLevel): void {
    this.settings = { ...this.settings, logLevel: level }
    this.notify()
    this.save()
  }

  setEnableDevTools(enabled: boolean): void {
    this.settings = { ...this.settings, enableDevTools: enabled }
    this.notify()
    this.save()
  }

  setCheckForUpdates(enabled: boolean): void {
    this.settings = { ...this.settings, checkForUpdates: enabled }
    this.notify()
    this.save()
  }

  setIncludePrereleaseUpdates(enabled: boolean): void {
    this.settings = { ...this.settings, includePrereleaseUpdates: enabled }
    this.notify()
    this.save()
  }

  setVscodeEditorType(type: 'code' | 'code-insiders'): void {
    this.settings = { ...this.settings, vscodeEditorType: type }
    this.notify()
    this.save()
  }

  setVscodePath(path: string): void {
    this.settings = { ...this.settings, vscodePath: path }
    this.notify()
    this.save()
  }

  setVscodeInsidersPath(path: string): void {
    this.settings = { ...this.settings, vscodeInsidersPath: path }
    this.notify()
    this.save()
  }

  setTerminalServerScrollBufferLines(lines: number): void {
    const clamped = Math.max(100, Math.min(5000, Math.round(lines)))
    this.settings = { ...this.settings, terminalServerScrollBufferLines: clamped }
    this.notify()
    this.save()
  }

  setTerminalServerIdleTimeoutMinutes(minutes: number): void {
    this.settings = { ...this.settings, terminalServerIdleTimeoutMinutes: minutes }
    this.notify()
    this.save()
  }

  // PLAN-044 / T0566 (D148): usage-limit auto continue (main re-reads it on settings:save)
  setUsageLimitAutoContinue(enabled: boolean): void {
    this.settings = { ...this.settings, usageLimitAutoContinue: enabled }
    this.notify()
    this.save()
  }

  // PLAN-047 M1 / T0584: `bat` MCP server for claude / codex tabs (read at each launch)
  setBatMcpEnabled(enabled: boolean): void {
    this.settings = { ...this.settings, batMcpEnabled: enabled }
    this.notify()
    this.save()
  }

  // PLAN-057 / T0755: headless bat-server reads it once at startup (remote windows only)
  setHeadlessLoginShellPath(enabled: boolean): void {
    this.settings = { ...this.settings, headlessLoginShellPath: enabled }
    this.notify()
    this.save()
  }

  // PLAN-064 / T0827: "don't show again" of the Linux missing-font hint
  setLinuxFontHintDismissed(dismissed: boolean): void {
    this.settings = { ...this.settings, linuxFontHintDismissed: dismissed }
    this.notify()
    this.save()
  }

  // T1064 (T1053): Tower auto new conversation — off by default; the host reads settings.json per request
  setTowerAutoNewConversation(enabled: boolean): void {
    this.settings = { ...this.settings, towerAutoNewConversation: enabled }
    this.notify()
    this.save()
  }

  /** T1064: an integer within its range is saved (true); anything else is refused, never clamped (false). */
  setTowerAutoNewConversationNumber(
    key: 'towerAutoNewConversationContextThresholdPct' | 'towerAutoNewConversationIdleMinutes' | 'towerAutoNewConversationCountdownSeconds',
    value: number,
  ): boolean {
    const [min, max] = key === 'towerAutoNewConversationContextThresholdPct'
      ? [TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MIN, TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MAX]
      : key === 'towerAutoNewConversationIdleMinutes'
        ? [TOWER_NEW_CONV_IDLE_MINUTES_MIN, TOWER_NEW_CONV_IDLE_MINUTES_MAX]
        : [TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN, TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX]
    if (!isTowerNewConvInt(value, min, max)) return false
    this.settings = { ...this.settings, [key]: value }
    this.notify()
    this.save()
    return true
  }

  // T1056 (D705): OSC 8 link underline; stored normalized, read through normalizeLinkUnderlineSettings
  getTerminalLinkUnderline(): TerminalLinkUnderlineSettings {
    return normalizeLinkUnderlineSettings(this.settings.terminalLinkUnderline)
  }

  setTerminalLinkUnderline(update: Partial<TerminalLinkUnderlineSettings>): void {
    const next = normalizeLinkUnderlineSettings({ ...this.getTerminalLinkUnderline(), ...update })
    const current = this.getTerminalLinkUnderline()
    if (next.style === current.style && next.strength === current.strength && this.settings.terminalLinkUnderline) return
    this.settings = { ...this.settings, terminalLinkUnderline: next }
    this.notify()
    this.save()
  }

  setUsageLimitContinueText(text: string): void {
    this.settings = { ...this.settings, usageLimitContinueText: text }
    this.notify()
    this.save()
  }

  setUsageLimitContinueDelayMinutes(minutes: number): void {
    this.settings = { ...this.settings, usageLimitContinueDelayMinutes: clampUsageLimitDelayMinutes(minutes) }
    this.notify()
    this.save()
  }

  // PLAN-027 #1: Claude runtime selection (embedded vs system)
  getClaudeRuntime(): ClaudeRuntimeSettings {
    return this.settings.claudeRuntime ?? { ...DEFAULT_CLAUDE_RUNTIME_SETTINGS }
  }

  setClaudeRuntime(updates: Partial<ClaudeRuntimeSettings>): void {
    const current = this.settings.claudeRuntime ?? { ...DEFAULT_CLAUDE_RUNTIME_SETTINGS }
    this.settings = {
      ...this.settings,
      claudeRuntime: { ...current, ...updates },
    }
    this.notify()
    this.save()
  }

  setGithubCliPath(path: string): void {
    this.settings = { ...this.settings, githubCliPath: path }
    this.notify()
    this.save()
  }

  setRemotePort(port: number): void {
    const clamped = Math.max(REMOTE_PORT_MIN, Math.min(REMOTE_PORT_MAX, Math.round(port)))
    if (clamped === this.settings.remotePort) return
    this.settings = { ...this.settings, remotePort: clamped }
    this.notify()
    this.save()
  }

  // Get the agent command to execute
  getAgentCommand(): string | null {
    if (!this.settings.agentAutoCommand) return null
    if (this.settings.agentCommandType === 'custom') {
      return this.settings.agentCustomCommand || null
    }
    const option = AGENT_COMMAND_OPTIONS.find(o => o.id === this.settings.agentCommandType)
    return option?.command || null
  }

  // Get terminal colors based on preset or custom settings
  getTerminalColors(): { background: string; foreground: string; cursor: string } {
    if (this.settings.colorPreset === 'custom') {
      return {
        background: this.settings.customBackgroundColor,
        foreground: this.settings.customForegroundColor,
        cursor: this.settings.customCursorColor
      }
    }
    const preset = COLOR_PRESETS.find(p => p.id === this.settings.colorPreset)
    return preset || COLOR_PRESETS[0]
  }

  // Statusline configuration
  getStatuslineItems(): StatuslineItemConfig[] {
    // Items whose color is managed dynamically in the renderer — strip any user-configured color
    const DYNAMIC_COLOR_ITEMS = new Set(['contextPct'])
    const stripDynamicColors = (items: StatuslineItemConfig[]) =>
      items.map(i => DYNAMIC_COLOR_ITEMS.has(i.id) ? { ...i, color: undefined } : i)

    if (this.settings.statuslineItems?.length) {
      const savedIds = new Set(this.settings.statuslineItems.map(i => i.id))
      const missing = STATUSLINE_ITEMS
        .filter(d => !savedIds.has(d.id))
        .map(d => ({ id: d.id, visible: d.defaultVisible, align: 'left' as const }))
      return stripDynamicColors([...this.settings.statuslineItems, ...missing])
    }
    // Default template
    return stripDynamicColors(parseStatuslineTemplate('accountLabel(#56b6c2),gitBranch(#61afef),sessionId(#d19a66) > tokens,turns,duration,lastReqDuration > contextPct,cost > usage5h,usage5hReset > usage7d(#e5c07b),usage7dReset(#e5c07b) > memsync(#56b6c2),prompts(#d19a66)'))
  }

  setStatuslineItems(items: StatuslineItemConfig[]): void {
    this.settings = { ...this.settings, statuslineItems: items }
    this.notify()
    this.save()
  }

  // Get the actual CSS font-family string based on settings
  getFontFamilyString(): string {
    if (this.settings.fontFamily === 'custom' && this.settings.customFontFamily) {
      return `"${this.settings.customFontFamily}", monospace`
    }
    const fontOption = FONT_OPTIONS.find(f => f.id === this.settings.fontFamily)
    return fontOption?.fontFamily || 'monospace'
  }

  async save(): Promise<void> {
    const data = JSON.stringify(this.settings)
    await window.electronAPI.settings.save(data)
  }

  async load(): Promise<void> {
    const data = await window.electronAPI.settings.load()
    if (data) {
      try {
        const parsed = JSON.parse(data)
        // T0718 / D123: a retired preset in `defaultAgent` / `agentCustomArgs` → its replacement.
        // In memory only (written on the next Settings save); main / headless readers apply the
        // same migration at lookup time (`agent-launch-settings`).
        // T0864 (D288): `checkForUpdates` through the rule main uses too (`resolveCheckForUpdates`):
        // without the marker it is on and settings.json is written back once (below).
        const updates = resolveCheckForUpdates(parsed)
        this.settings = migrateSettingsAgentFields({
          ...defaultSettings,
          ...parsed,
          checkForUpdates: updates.checkForUpdates,
          checkForUpdatesMigrated: true,
        })
        this.notify()
        if (updates.needsWrite) await this.writeCheckForUpdatesMigration()
      } catch (e) {
        console.error('Failed to parse settings:', e)
      }
    }
  }

  /**
   * T0864 (D288): writes the migrated `checkForUpdates: true` + marker once, through the normal `save()`,
   * right after this window loaded settings.json without the marker. Only a local, non-detached window
   * writes: a detached workspace window never starts a settings write (CLAUDE.md "Detached workspace
   * 視窗的持久化"), and a window connected to a remote profile loaded the remote host's settings, not
   * this machine's. Those keep the migrated value in memory only. Once the marker is in the file no
   * window writes again. Logs the result only, never the file.
   */
  private async writeCheckForUpdatesMigration(): Promise<void> {
    const api = window.electronAPI
    const log = (message: string) => api.debug?.log(message)
    try {
      if (api.workspace?.getDetachedId?.()) {
        log('[update-check] settings migration: not written (detached window)')
        return
      }
      const status = await api.remote?.clientStatus?.()
      if (status?.connected) {
        log('[update-check] settings migration: not written (remote window)')
        return
      }
      await this.save()
      log('[update-check] settings migrated: checkForUpdates on (written once)')
    } catch (e) {
      log(`[update-check] settings migration: write failed: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
}

export const settingsStore = new SettingsStore()

// Parse a single token like "sessionId(#e06c75)" → { id: "sessionId", color: "#e06c75" }
function parseToken(token: string): { id: string; color?: string } {
  const match = token.match(/^(\w+)\(([^)]+)\)$/)
  if (match) return { id: match[1], color: match[2] }
  return { id: token }
}

// Template string → config
// Format: "sessionId(#e06c75),tokens > cost | prompts"
export function parseStatuslineTemplate(template: string): StatuslineItemConfig[] {
  const allIds = new Set(STATUSLINE_ITEMS.map(d => d.id))
  const alignZones = template.split('|').map(s => s.trim())
  const aligns: Array<'left' | 'center' | 'right'> =
    alignZones.length >= 3 ? ['left', 'center', 'right'] :
    alignZones.length === 2 ? ['left', 'right'] : ['left']

  const result: StatuslineItemConfig[] = []
  const seenIds = new Set<string>()

  for (let zi = 0; zi < alignZones.length && zi < 3; zi++) {
    const align = aligns[zi]
    const sections = alignZones[zi].split('>').map(s => s.trim()).filter(Boolean)
    for (let si = 0; si < sections.length; si++) {
      const tokens = sections[si].split(',').map(s => s.trim()).filter(Boolean)
      for (let ii = 0; ii < tokens.length; ii++) {
        const { id: rawId, color } = parseToken(tokens[ii])
        if (!allIds.has(rawId as StatuslineItemId) || seenIds.has(rawId)) continue
        seenIds.add(rawId)
        const id = rawId as StatuslineItemId
        result.push({
          id,
          visible: true,
          align,
          color,
          separatorAfter: ii === tokens.length - 1 && si < sections.length - 1,
        })
      }
    }
  }
  for (const def of STATUSLINE_ITEMS) {
    if (!seenIds.has(def.id)) {
      result.push({ id: def.id, visible: false, align: 'left' })
    }
  }
  return result
}

// Config → template string
export function exportStatuslineTemplate(items: StatuslineItemConfig[]): string {
  const zones: Record<string, string[][]> = { left: [[]], center: [[]], right: [[]] }
  for (const item of items.filter(i => i.visible)) {
    const align = item.align || 'left'
    if (!zones[align]) zones[align] = [[]]
    const token = item.color ? `${item.id}(${item.color})` : item.id
    zones[align][zones[align].length - 1].push(token)
    if (item.separatorAfter) zones[align].push([])
  }
  const fmt = (sections: string[][]) =>
    sections.filter(s => s.length).map(s => s.join(',')).join(' > ')
  const left = fmt(zones.left)
  const center = fmt(zones.center)
  const right = fmt(zones.right)
  if (center) return [left, center, right].filter(Boolean).join(' | ')
  if (right) return [left, right].filter(Boolean).join(' | ')
  return left
}
