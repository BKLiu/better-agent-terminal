import { useState, useEffect, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import i18next from 'i18next'
import QRCode from 'qrcode'
import type { AppSettings, ShellType, FontType, ColorPresetId, StatuslineItemConfig, LanguageCode, LogLevel, EffortLevel, LinkUnderlineStyle } from '../types'
import { LINK_UNDERLINE_STYLES, LINK_UNDERLINE_STRENGTH_MIN, LINK_UNDERLINE_STRENGTH_MAX, LINK_UNDERLINE_STRENGTH_STEP, normalizeLinkUnderlineSettings, linkUnderlineCssDecoration } from '../lib/terminal-link-underline'
import { FONT_OPTIONS, COLOR_PRESETS, STATUSLINE_ITEMS, EFFORT_LEVELS, shellPlatformForTargetOS, getShellOptionsForPlatform } from '../types'
import { settingsStore, parseStatuslineTemplate, exportStatuslineTemplate, FONT_SIZE_MIN, FONT_SIZE_MAX, REMOTE_PORT_MIN, REMOTE_PORT_MAX, REMOTE_PORT_DEFAULT } from '../stores/settings-store'
import { EnvVarEditor } from './EnvVarEditor'
import { VoiceSettingsSection } from './voice/VoiceSettingsSection'
import { ClaudeRuntimeSection } from './ClaudeRuntimeSection'
import { WorkerAlertsSection } from './WorkerAlertsSection'
import { DEFAULT_CLAUDE_RUNTIME_SETTINGS } from '../types'
import { AgentPresetId, getVisiblePresets } from '../types/agent-presets'
import type { CustomCliDefinition } from '../types/agent-runtime'
import { ModalOverlay } from './common/ModalOverlay'
import { USAGE_LIMIT_DEFAULT_DELAY_MINUTES, USAGE_LIMIT_DEFAULT_TEXT, USAGE_LIMIT_MAX_DELAY_MINUTES, USAGE_LIMIT_MAX_TEXT_LENGTH } from '../lib/usage-limit'
import { TowerNewConversationSettingsSection } from './TowerNewConversationSettingsSection'

interface SettingsPanelProps {
  onClose: () => void
  /** T0393: targetOS of this window's remote profile; shells run there. Absent = local window. */
  targetOS?: string | null
}

// Check if a font is available using CSS Font Loading API
const checkFontAvailable = (fontFamily: string): boolean => {
  // Extract the primary font name (first in the list)
  const fontName = fontFamily.split(',')[0].trim().replace(/['"]/g, '')
  if (fontName === 'monospace') return true

  try {
    return document.fonts.check(`12px "${fontName}"`)
  } catch {
    return false
  }
}

type BindInterface = 'localhost' | 'tailscale' | 'all'

interface RemoteServerStatus {
  running: boolean
  port: number | null
  bindInterface?: BindInterface
  host?: string
  fingerprint?: string
  clients: { label: string; connectedAt: number }[]
}

interface RemoteClientStatus {
  connected: boolean
  info: { host: string; port: number; fingerprint?: string } | null
}

interface LoggingInfo {
  logsDir: string
  currentLogFilePath: string | null
  loggingEnabled: boolean
  logLevel: LogLevel
  crashesDir: string
}

/**
 * T1060: Settings "Codex default model" (`codexDefaultModel`). A value that is not a model id
 * (`normalizeCodexModelSetting`, src/lib/codex-model-args.ts) stays in the box with a hint and is not saved.
 */
export function CodexDefaultModelField({ value }: { value: string | undefined }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(value ?? '')
  const [invalid, setInvalid] = useState(false)
  return (
    <div className="settings-group">
      <label htmlFor="settings-codex-default-model">{t('settings.codexDefaultModel')}</label>
      <input
        id="settings-codex-default-model"
        type="text"
        value={draft}
        aria-invalid={invalid}
        onChange={e => {
          setDraft(e.target.value)
          setInvalid(!settingsStore.setCodexDefaultModel(e.target.value))
        }}
        placeholder={t('settings.codexDefaultModelPlaceholder')}
      />
      {invalid && (
        <p className="settings-hint" role="alert" data-codex-model-invalid style={{ color: 'var(--danger-color)' }}>
          {t('settings.codexDefaultModelInvalid')}
        </p>
      )}
      <p className="settings-hint">{t('settings.codexDefaultModelHint')}</p>
    </div>
  )
}

export function SettingsPanel({ onClose, targetOS }: SettingsPanelProps) {
  const { t } = useTranslation()
  const [settings, setSettings] = useState<AppSettings>(settingsStore.getSettings())
  const [availableFonts, setAvailableFonts] = useState<Set<FontType>>(new Set())
  const [loggingInfo, setLoggingInfo] = useState<LoggingInfo | null>(null)
  const [isCleaningLogs, setIsCleaningLogs] = useState(false)

  // Remote server state
  const [serverStatus, setServerStatus] = useState<RemoteServerStatus>({ running: false, port: null, clients: [] })
  const [serverPort, setServerPort] = useState('9876')
  const [bindInterface, setBindInterface] = useState<BindInterface>('localhost')
  const [startServerError, setStartServerError] = useState<string>('')
  const [serverToken, setServerToken] = useState<string | null>(null)
  const [clientStatus, setClientStatus] = useState<RemoteClientStatus>({ connected: false, info: null })

  // T0219 (PLAN-021): Port management — desired port (editable) and save state.
  // Test button removed per D065 (error path already surfaces port conflicts on save).
  const [desiredPort, setDesiredPort] = useState<string>(String(settings.remotePort ?? REMOTE_PORT_DEFAULT))
  const [portSaving, setPortSaving] = useState(false)
  const [portSaveError, setPortSaveError] = useState<string>('')
  const [portSaveNotice, setPortSaveNotice] = useState<string>('')
  const [githubCliTesting, setGithubCliTesting] = useState(false)
  const [githubCliTestStatus, setGithubCliTestStatus] = useState<string>('')
  const [githubCliCustomPathEnabled, setGithubCliCustomPathEnabled] = useState(Boolean(settings.githubCliPath?.trim()))

  // QR code state
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [qrInfo, setQrInfo] = useState<{ url: string; mode: string } | null>(null)
  const [qrLoading, setQrLoading] = useState(false)
  const [qrError, setQrError] = useState<string | null>(null)
  const [qrAddresses, setQrAddresses] = useState<{ ip: string; mode: string; label: string }[]>([])
  const [qrToken, setQrToken] = useState<string | null>(null)
  const [qrPort, setQrPort] = useState<number>(9876)
  const [qrFingerprint, setQrFingerprint] = useState<string>('')

  // Statusline config state
  const [slItems, setSlItems] = useState<StatuslineItemConfig[]>(settingsStore.getStatuslineItems())
  const [slDragId, setSlDragId] = useState<string | null>(null)
  const [slDropId, setSlDropId] = useState<string | null>(null)
  const [slDropPos, setSlDropPos] = useState<'before' | 'after'>('before')
  const [slImporting, setSlImporting] = useState(false)
  const [slImportText, setSlImportText] = useState('')
  const [activeTab, setActiveTab] = useState<'general' | 'appearance' | 'voice' | 'advanced'>('general')

  // Custom CLI state
  const [customClis, setCustomClis] = useState<CustomCliDefinition[]>([])
  const [showAddCustomCli, setShowAddCustomCli] = useState(false)
  const [newCli, setNewCli] = useState<CustomCliDefinition>({
    id: '', name: '', icon: '▸', color: '#888888', command: ''
  })

  // Get current platform for filtering shell options
  const platform = window.electronAPI?.platform || 'darwin'
  // T0393: a remote profile window's shells run on the remote host
  const shellPlatform = shellPlatformForTargetOS(targetOS, platform)
  const platformShellOptions = getShellOptionsForPlatform(shellPlatform)
  // PLAN-057 / T0755: a remote window whose host is Linux / macOS (the headless bat-server runs there)
  const isPosixRemoteWindow = !!targetOS && shellPlatformForTargetOS(targetOS, 'win32') !== 'win32'

  useEffect(() => {
    return settingsStore.subscribe(() => {
      setSettings(settingsStore.getSettings())
    })
  }, [])

  useEffect(() => {
    if (settings.githubCliPath?.trim()) setGithubCliCustomPathEnabled(true)
  }, [settings.githubCliPath])

  // T0218 (PLAN-021): When the effective server port changes (e.g. startup load
  // finishes, or user switches port), sync the edit buffer so the input
  // reflects reality rather than stale defaultSettings.
  useEffect(() => {
    const port = serverStatus.port ?? settings.remotePort
    if (port && String(port) !== desiredPort && !portSaving) {
      setDesiredPort(String(port))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverStatus.port, settings.remotePort])

  // Load custom CLIs on mount
  useEffect(() => {
    window.electronAPI.agent?.listCustomClis().then((clis: CustomCliDefinition[]) => {
      setCustomClis(clis)
    }).catch(() => {})
  }, [])

  // Check font availability on mount
  useEffect(() => {
    const checkFonts = async () => {
      // Wait for fonts to be loaded
      await document.fonts.ready

      const available = new Set<FontType>()
      for (const font of FONT_OPTIONS) {
        if (font.id === 'system' || font.id === 'custom' || checkFontAvailable(font.fontFamily)) {
          available.add(font.id)
        }
      }
      setAvailableFonts(available)
    }
    checkFonts()
  }, [])

  const handleShellChange = (shell: ShellType) => {
    settingsStore.setShell(shell)
  }

  const handleCustomPathChange = (path: string) => {
    settingsStore.setCustomShellPath(path)
  }

  const handleFontSizeChange = (size: number) => {
    settingsStore.setFontSize(size)
  }

  const handleFontFamilyChange = (fontFamily: FontType) => {
    settingsStore.setFontFamily(fontFamily)
  }

  const handleCustomFontFamilyChange = (customFontFamily: string) => {
    settingsStore.setCustomFontFamily(customFontFamily)
  }

  const handleColorPresetChange = (colorPreset: ColorPresetId) => {
    settingsStore.setColorPreset(colorPreset)
  }

  const handleCustomBackgroundColorChange = (color: string) => {
    settingsStore.setCustomBackgroundColor(color)
  }

  const handleCustomForegroundColorChange = (color: string) => {
    settingsStore.setCustomForegroundColor(color)
  }

  const handleCustomCursorColorChange = (color: string) => {
    settingsStore.setCustomCursorColor(color)
  }

  // Load remote status on mount and poll
  useEffect(() => {
    const refresh = async () => {
      const ss = await window.electronAPI.remote.serverStatus()
      setServerStatus(ss)
      const cs = await window.electronAPI.remote.clientStatus()
      setClientStatus(cs)
    }
    refresh()
    const interval = setInterval(refresh, 3000)
    return () => clearInterval(interval)
  }, [])

  const refreshLoggingInfo = useCallback(async () => {
    const info = await window.electronAPI.settings.getLoggingInfo()
    setLoggingInfo(info)
  }, [])

  useEffect(() => {
    refreshLoggingInfo().catch((err) => {
      window.electronAPI.debug?.log?.(`[SettingsPanel] Failed to load logging info: ${err}`)
    })
  }, [refreshLoggingInfo])

  const handleStartServer = async () => {
    setStartServerError('')
    const result = await window.electronAPI.remote.startServer(parseInt(serverPort) || 9876, undefined, bindInterface)
    if ('error' in result) {
      setStartServerError(result.error)
      alert(t('settings.failedToStartServer', { error: result.error }))
    } else {
      setServerToken(result.token)
      setServerPort(String(result.port))
    }
    const ss = await window.electronAPI.remote.serverStatus()
    setServerStatus(ss)
  }

  // T0219 (PLAN-021): Stopping the server kills all active connections, so
  // prompt the user for confirmation when clients are connected. No prompt when
  // zero clients (don't nag the user for routine operations).
  const handleStopServer = async () => {
    const activeCount = serverStatus?.clients?.length ?? 0
    if (activeCount > 0) {
      const confirmed = await window.electronAPI.dialog.confirm(
        t('settings.stopServerConfirmMessage', { count: activeCount }),
        t('settings.stopServerConfirmTitle')
      )
      if (!confirmed) return
    }
    await window.electronAPI.remote.stopServer()
    setServerToken(null)
    const ss = await window.electronAPI.remote.serverStatus()
    setServerStatus(ss)
  }

  // T0218 (PLAN-021): Port management handlers.
  const parseDesiredPort = useCallback((): number | null => {
    const n = parseInt(desiredPort, 10)
    if (!Number.isInteger(n) || n < REMOTE_PORT_MIN || n > REMOTE_PORT_MAX) return null
    return n
  }, [desiredPort])

  const handleSaveRemotePort = useCallback(async () => {
    setPortSaveError('')
    setPortSaveNotice('')
    const newPort = parseDesiredPort()
    if (newPort === null) {
      setPortSaveError(t('settings.remotePortRange', { min: REMOTE_PORT_MIN, max: REMOTE_PORT_MAX }))
      return
    }
    // Persist to settings first so restart on next app launch also picks it up.
    settingsStore.setRemotePort(newPort)

    const currentPort = serverStatus.port
    if (currentPort === newPort) {
      setPortSaveNotice(t('settings.remotePortAlreadyRunning', { port: newPort }))
      return
    }

    setPortSaving(true)
    try {
      const result = await window.electronAPI.remote.restartServer(newPort)
      if ('error' in result) {
        setPortSaveError(result.error)
      } else {
        setServerToken(result.token)
        if (result.restartError) {
          setPortSaveError(
            t('settings.remotePortRolledBack', { oldPort: result.port, reason: result.restartError })
          )
        } else {
          setPortSaveNotice(t('settings.remotePortSwitched', { port: result.port }))
          // Persist the actual bound port (may equal newPort or, on rollback, the old one).
          settingsStore.setRemotePort(result.port)
        }
      }
      const ss = await window.electronAPI.remote.serverStatus()
      setServerStatus(ss)
    } catch (err) {
      setPortSaveError(err instanceof Error ? err.message : String(err))
    } finally {
      setPortSaving(false)
    }
  }, [parseDesiredPort, serverStatus.port, t])

  const handleResetRemotePort = useCallback(() => {
    setDesiredPort(String(REMOTE_PORT_DEFAULT))
    setPortSaveError('')
    setPortSaveNotice('')
  }, [])

  const handleGithubCliTest = useCallback(async () => {
    setGithubCliTesting(true)
    setGithubCliTestStatus('')
    try {
      const result = await window.electronAPI.github.checkCli(settings.githubCliPath?.trim() || undefined)
      if (!result.installed) {
        setGithubCliTestStatus(result.error || t('settings.githubCli.testNotFound'))
      } else if (!result.authenticated) {
        setGithubCliTestStatus(t('settings.githubCli.testUnauthenticated', { path: result.path || 'gh' }))
      } else {
        setGithubCliTestStatus(t('settings.githubCli.testSuccess', { path: result.path || 'gh' }))
      }
    } catch (err) {
      setGithubCliTestStatus(err instanceof Error ? err.message : String(err))
    } finally {
      setGithubCliTesting(false)
    }
  }, [settings.githubCliPath, t])

  const handleOpenLogsDir = useCallback(async () => {
    if (!loggingInfo?.logsDir) return
    try {
      await window.electronAPI.shell.openPath(loggingInfo.logsDir)
    } catch (err) {
      window.electronAPI.debug?.log?.(`[SettingsPanel] Failed to open logs dir: ${err}`)
    }
  }, [loggingInfo?.logsDir])

  const handleCleanupLogs = useCallback(async () => {
    try {
      setIsCleaningLogs(true)
      const result = await window.electronAPI.settings.cleanupLogs()
      await refreshLoggingInfo()
      alert(t('settings.loggingCleanupResult', { count: result.deletedCount }))
    } catch (err) {
      alert(t('settings.loggingCleanupFailed', { error: String(err) }))
      window.electronAPI.debug?.log?.(`[SettingsPanel] Failed to cleanup logs: ${err}`)
    } finally {
      setIsCleaningLogs(false)
    }
  }, [refreshLoggingInfo, t])

  const generateQrForIp = useCallback(async (ip: string, mode: string, token: string, port: number, fingerprint: string) => {
    const url = `wss://${ip}:${port}`
    const payload = JSON.stringify({ url, token, mode, fingerprint })
    const dataUrl = await QRCode.toDataURL(payload, { width: 256, margin: 2 })
    setQrDataUrl(dataUrl)
    setQrInfo({ url, mode })
  }, [])

  const handleGenerateQR = useCallback(async () => {
    setQrLoading(true)
    setQrError(null)
    try {
      const result = await window.electronAPI.tunnel.getConnection()
      if ('error' in result) {
        setQrError(result.error)
        return
      }
      setQrAddresses(result.addresses)
      setQrToken(result.token)
      setQrFingerprint(result.fingerprint)
      const port = parseInt(result.url.split(':').pop() || '9876')
      setQrPort(port)
      await generateQrForIp(result.addresses[0].ip, result.addresses[0].mode, result.token, port, result.fingerprint)
      // Refresh server status since we may have started it
      const ss = await window.electronAPI.remote.serverStatus()
      setServerStatus(ss)
      if (result.token) setServerToken(result.token)
    } catch (err) {
      setQrError(err instanceof Error ? err.message : String(err))
    } finally {
      setQrLoading(false)
    }
  }, [generateQrForIp])

  const terminalColors = settingsStore.getTerminalColors()
  // T1056: read through the store's normalizer (settings.terminalLinkUnderline may be absent)
  const linkUnderline = normalizeLinkUnderlineSettings(settings.terminalLinkUnderline)
  const linkUnderlineDecoration = linkUnderlineCssDecoration(linkUnderline, terminalColors)

  return (
    <ModalOverlay className="settings-overlay" onEscape={onClose}>
      <div className="settings-panel" onClick={e => e.stopPropagation()}>
        <div className="settings-header">
          <h2>{t('settings.title')}</h2>
          <button className="close-btn" aria-label={t('common.close')} onClick={onClose}>×</button>
        </div>

        <div className="settings-content">
          <div className="settings-tabs" role="tablist">
            <button role="tab" aria-selected={activeTab === 'general'} className={activeTab === 'general' ? 'active' : ''} onClick={() => setActiveTab('general')}>{t('settings.tab.general')}</button>
            <button role="tab" aria-selected={activeTab === 'appearance'} className={activeTab === 'appearance' ? 'active' : ''} onClick={() => setActiveTab('appearance')}>{t('settings.tab.appearance')}</button>
            <button role="tab" aria-selected={activeTab === 'voice'} className={activeTab === 'voice' ? 'active' : ''} onClick={() => setActiveTab('voice')}>{t('settings.tab.voice')}</button>
            <button role="tab" aria-selected={activeTab === 'advanced'} className={activeTab === 'advanced' ? 'active' : ''} onClick={() => setActiveTab('advanced')}>{t('settings.tab.advanced')}</button>
          </div>
          {activeTab === 'general' && (<>
          <div className="settings-section">
            <h3>{t('settings.language')}</h3>
            <div className="settings-group">
              <label>{t('settings.language')}</label>
              <select
                value={settings.language || 'en'}
                onChange={e => {
                  const value = e.target.value as LanguageCode
                  settingsStore.setLanguage(value)
                  i18next.changeLanguage(value)
                }}
              >
                <option value="en">English</option>
                <option value="zh-TW">繁體中文</option>
                <option value="zh-CN">简体中文</option>
              </select>
            </div>
          </div>

          <div className="settings-section">
            <h3>{t('settings.shell')}</h3>
            <div className="settings-group">
              <label>{t('settings.defaultShell')}</label>
              <select
                value={settings.shell}
                onChange={e => handleShellChange(e.target.value as ShellType)}
              >
                {platformShellOptions.map(opt => (
                  <option key={opt.id} value={opt.id}>{opt.name}</option>
                ))}
              </select>
            </div>

            {settings.shell === 'custom' && (
              <div className="settings-group">
                <label>{t('settings.customShellPath')}</label>
                <input
                  type="text"
                  value={settings.customShellPath}
                  onChange={e => handleCustomPathChange(e.target.value)}
                  placeholder={shellPlatform === 'win32' ? 'C:\\path\\to\\shell.exe' : '/path/to/shell'}
                />
              </div>
            )}

            <div className="settings-group">
              <label>{t('settings.vscodeEditorType')}</label>
              <select
                value={settings.vscodeEditorType || 'code'}
                onChange={e => settingsStore.setVscodeEditorType(e.target.value as 'code' | 'code-insiders')}
              >
                <option value="code">VS Code</option>
                <option value="code-insiders">VS Code Insiders</option>
              </select>
              <p className="settings-hint">{t('settings.vscodeEditorTypeHint')}</p>
            </div>

            <div className="settings-group">
              <label>{t('settings.vscodePath')}</label>
              <input
                type="text"
                value={settings.vscodePath || ''}
                onChange={e => settingsStore.setVscodePath(e.target.value)}
                onBlur={e => { const v = e.target.value.trim().replace(/^["']+|["']+$/g, ''); if (v !== e.target.value) settingsStore.setVscodePath(v) }}
                placeholder={platform === 'win32' ? 'C:\\Program Files\\Microsoft VS Code\\bin\\code.cmd' : '/usr/local/bin/code'}
              />
              <p className="settings-hint">{t('settings.vscodePathHint')}</p>
            </div>

            <div className="settings-group">
              <label>{t('settings.vscodeInsidersPath')}</label>
              <input
                type="text"
                value={settings.vscodeInsidersPath || ''}
                onChange={e => settingsStore.setVscodeInsidersPath(e.target.value)}
                onBlur={e => { const v = e.target.value.trim().replace(/^["']+|["']+$/g, ''); if (v !== e.target.value) settingsStore.setVscodeInsidersPath(v) }}
                placeholder={platform === 'win32' ? 'C:\\Users\\{User}\\AppData\\Local\\Programs\\Microsoft VS Code Insiders\\bin\\code-insiders.cmd' : '/usr/local/bin/code-insiders'}
              />
              <p className="settings-hint">{t('settings.vscodeInsidersPathHint')}</p>
            </div>

            <div className="settings-group">
              <label>{t('settings.defaultTerminalCount', { count: settings.defaultTerminalCount || 1 })}</label>
              <input
                type="range"
                min="1"
                max="5"
                value={settings.defaultTerminalCount || 1}
                onChange={e => settingsStore.setDefaultTerminalCount(Number(e.target.value))}
              />
            </div>

            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.createDefaultAgentTerminal === true}
                  onChange={e => settingsStore.setCreateDefaultAgentTerminal(e.target.checked)}
                />
                {t('settings.createAgentTerminalByDefault')}
              </label>
              <p className="settings-hint">{t('settings.createAgentTerminalHint')}</p>
            </div>

            <div className="settings-group">
              <label>{t('settings.defaultAgent')}</label>
              <select
                value={settings.defaultAgent || 'claude-code'}
                onChange={e => settingsStore.setDefaultAgent(e.target.value as AgentPresetId)}
              >
                {getVisiblePresets().filter(p => p.id !== 'none').map(preset => (
                  <option key={preset.id} value={preset.id}>
                    {preset.icon} {preset.name}
                  </option>
                ))}
              </select>
              <p className="settings-hint">{t('settings.defaultAgentHint')}</p>
            </div>

            {settings.createDefaultAgentTerminal && (
              <div className="settings-group checkbox-group">
                <label>
                  <input
                    type="checkbox"
                    checked={settings.agentAutoCommand === true}
                    onChange={e => settingsStore.setAgentAutoCommand(e.target.checked)}
                  />
                  {t('settings.autoRunAgentCommand')}
                </label>
                <p className="settings-hint">{t('settings.autoRunAgentCommandHint')}</p>
              </div>
            )}

            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.allowBypassPermissions === true}
                  onChange={e => settingsStore.setAllowBypassPermissions(e.target.checked)}
                />
                {t('settings.allowBypassPermissions')}
              </label>
              <p className="settings-hint">{t('settings.allowBypassPermissionsHint')}</p>
            </div>

            <div className="settings-group">
              <label>{t('settings.agentCustomArgs')}</label>
              <p className="settings-hint">{t('settings.agentCustomArgsHint')}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px' }}>
                {getVisiblePresets().filter(p => p.id !== 'none').map(preset => (
                  <div key={preset.id} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ minWidth: '140px', fontSize: '12px', color: preset.color, whiteSpace: 'nowrap' }}>
                      {preset.icon} {preset.name}
                    </span>
                    <input
                      type="text"
                      value={settings.agentCustomArgs?.[preset.id] || ''}
                      onChange={e => settingsStore.setAgentCustomArg(preset.id, e.target.value)}
                      placeholder="e.g. --dangerously-skip-permissions"
                      style={{ flex: 1, fontSize: '12px' }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.collapseToolOutputs === true}
                  onChange={e => settingsStore.setCollapseToolOutputs(e.target.checked)}
                />
                {t('settings.collapseToolOutputs')}
              </label>
              <p className="settings-hint">{t('settings.collapseToolOutputsHint')}</p>
            </div>

            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.promptClientPathHint !== false}
                  onChange={e => settingsStore.setPromptClientPathHint(e.target.checked)}
                />
                {t('settings.promptClientPathHint')}
              </label>
              <p className="settings-hint">{t('settings.promptClientPathHintHint')}</p>
            </div>

            <div className="settings-group">
              <label>{t('settings.defaultModel')}</label>
              <input
                type="text"
                value={settings.defaultModel || ''}
                onChange={e => settingsStore.setDefaultModel(e.target.value)}
                placeholder={t('settings.defaultModelPlaceholder')}
              />
              <p className="settings-hint">{t('settings.defaultModelHint')}</p>
            </div>

            <div className="settings-group">
              <label>{t('settings.defaultEffort')}</label>
              <select
                value={settings.defaultEffort || 'medium'}
                onChange={e => settingsStore.setDefaultEffort(e.target.value as EffortLevel)}
              >
                {EFFORT_LEVELS.map(level => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
              <p className="settings-hint">{t('settings.defaultEffortHint')}</p>
            </div>

            <CodexDefaultModelField value={settings.codexDefaultModel} />

            {/* Custom CLI Agents */}
            <div className="settings-group">
              <label>Custom CLI Agents</label>
              <p className="settings-hint">Add your own CLI agents. They will appear in the add-agent menu alongside built-in agents.</p>
              {customClis.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '8px' }}>
                  {customClis.map(cli => (
                    <div key={cli.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 8px', background: 'var(--bg-tertiary)', borderRadius: '4px' }}>
                      <span style={{ color: cli.color, fontSize: '14px' }}>{cli.icon}</span>
                      <span style={{ flex: 1 }}>{cli.name}</span>
                      <code style={{ fontSize: '11px', opacity: 0.7 }}>{cli.command}{cli.args ? ' ' + cli.args.join(' ') : ''}</code>
                      <button
                        className="action-btn danger"
                        style={{ padding: '2px 6px', fontSize: '11px' }}
                        onClick={async () => {
                          await window.electronAPI.agent.removeCustomCli(cli.id)
                          await window.electronAPI.agent.saveCustomClis()
                          setCustomClis(prev => prev.filter(c => c.id !== cli.id))
                        }}
                        title="Remove"
                      >×</button>
                    </div>
                  ))}
                </div>
              )}
              {showAddCustomCli ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '8px', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input type="text" placeholder="Name" value={newCli.name} onChange={e => setNewCli(p => ({ ...p, name: e.target.value, id: e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') + '-cli' }))} style={{ flex: 1 }} />
                    <input type="text" placeholder="Icon" value={newCli.icon} onChange={e => setNewCli(p => ({ ...p, icon: e.target.value }))} style={{ width: '40px', textAlign: 'center' }} />
                    <input type="color" value={newCli.color} onChange={e => setNewCli(p => ({ ...p, color: e.target.value }))} style={{ width: '36px', padding: '2px' }} />
                  </div>
                  <input type="text" placeholder="Command (e.g. aider, cursor, cline)" value={newCli.command} onChange={e => setNewCli(p => ({ ...p, command: e.target.value }))} />
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input type="text" placeholder="Sandbox flag (optional, e.g. --sandbox)" value={newCli.sandboxFlag || ''} onChange={e => setNewCli(p => ({ ...p, sandboxFlag: e.target.value || undefined }))} style={{ flex: 1 }} />
                    <input type="text" placeholder="YOLO flag (optional, e.g. --yolo)" value={newCli.yoloFlag || ''} onChange={e => setNewCli(p => ({ ...p, yoloFlag: e.target.value || undefined }))} style={{ flex: 1 }} />
                  </div>
                  <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                    <button className="action-btn" onClick={() => { setShowAddCustomCli(false); setNewCli({ id: '', name: '', icon: '▸', color: '#888888', command: '' }) }}>Cancel</button>
                    <button
                      className="action-btn"
                      disabled={!newCli.name || !newCli.command}
                      onClick={async () => {
                        if (!newCli.name || !newCli.command) return
                        const def: CustomCliDefinition = { ...newCli, id: newCli.id || newCli.name.toLowerCase().replace(/\s+/g, '-') + '-cli' }
                        await window.electronAPI.agent.registerCustomCli(def)
                        await window.electronAPI.agent.saveCustomClis()
                        setCustomClis(prev => [...prev, def])
                        setNewCli({ id: '', name: '', icon: '▸', color: '#888888', command: '' })
                        setShowAddCustomCli(false)
                      }}
                    >Add</button>
                  </div>
                </div>
              ) : (
                <button className="action-btn" onClick={() => setShowAddCustomCli(true)} style={{ alignSelf: 'flex-start' }}>+ Add Custom CLI</button>
              )}
            </div>
          </div>

          <div className="settings-section">
            <h3>{t('settings.windowBehavior')}</h3>
            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.minimizeToTray === true}
                  onChange={e => settingsStore.setMinimizeToTray(e.target.checked)}
                />
                {t('settings.minimizeToTray')}
              </label>
              <p className="settings-hint">{t('settings.minimizeToTrayHint')}</p>
            </div>
            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.enableDevTools === true}
                  onChange={e => settingsStore.setEnableDevTools(e.target.checked)}
                />
                {t('settings.enableDevTools')}
              </label>
              <p className="settings-hint">{t('settings.enableDevToolsHint')}</p>
            </div>
          </div>

          <div className="settings-section">
            <h3>{t('settings.notifications')}</h3>
            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.checkForUpdates !== false}
                  onChange={e => settingsStore.setCheckForUpdates(e.target.checked)}
                />
                {t('settings.checkForUpdates')}
              </label>
              <p className="settings-hint">{t('settings.checkForUpdatesHint')}</p>
            </div>
            {/* T0863 (D287): startup check and Help › Check for Updates… both follow it */}
            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.includePrereleaseUpdates !== false}
                  onChange={e => settingsStore.setIncludePrereleaseUpdates(e.target.checked)}
                />
                {t('settings.includePrereleaseUpdates')}
              </label>
              <p className="settings-hint">{t('settings.includePrereleaseUpdatesHint')}</p>
            </div>
            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.showDockBadge !== false}
                  onChange={e => settingsStore.setShowDockBadge(e.target.checked)}
                />
                {t('settings.showDockBadge')}
              </label>
              <p className="settings-hint">{t('settings.showDockBadgeHint')}</p>
            </div>
            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.notifyOnComplete !== false}
                  onChange={e => settingsStore.setNotifyOnComplete(e.target.checked)}
                />
                {t('settings.notifyOnComplete')}
              </label>
              <p className="settings-hint">{t('settings.notifyOnCompleteHint')}</p>
            </div>
            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.notifySound !== false}
                  onChange={e => settingsStore.setNotifySound(e.target.checked)}
                />
                {t('settings.notifySound')}
              </label>
            </div>
            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.notifyOnlyBackground !== false}
                  onChange={e => settingsStore.setNotifyOnlyBackground(e.target.checked)}
                />
                {t('settings.notifyOnlyBackground')}
              </label>
              <p className="settings-hint">{t('settings.notifyOnlyBackgroundHint')}</p>
            </div>
            {/* T1057: Worker / Tower alerts (off by default; separate from the Agent panel notification above) */}
            <WorkerAlertsSection settings={settings} />
          </div>
          </>)}
          {activeTab === 'appearance' && (<>
          <div className="settings-section">
            <h3>{t('settings.appearance')}</h3>
            <div className="settings-group">
              <label>{t('settings.fontSize', { size: settings.fontSize })}</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="range"
                  min={FONT_SIZE_MIN}
                  max={FONT_SIZE_MAX}
                  value={settings.fontSize}
                  onChange={e => handleFontSizeChange(Number(e.target.value))}
                  style={{ flex: 1 }}
                />
                <button
                  className="action-btn"
                  style={{ padding: '2px 8px', fontSize: '11px', whiteSpace: 'nowrap' }}
                  onClick={() => settingsStore.resetZoom()}
                  title="Ctrl+0"
                >Reset</button>
              </div>
              <p className="settings-hint">Ctrl+Scroll / Ctrl+[+][-] / Ctrl+0</p>
            </div>

            <div className="settings-group">
              <label>{t('settings.fontFamily')}</label>
              <select
                value={settings.fontFamily}
                onChange={e => handleFontFamilyChange(e.target.value as FontType)}
              >
                {FONT_OPTIONS.map(font => (
                  <option key={font.id} value={font.id} disabled={!availableFonts.has(font.id) && font.id !== 'custom'}>
                    {font.name} {availableFonts.has(font.id) ? '✓' : t('settings.fontNotInstalled')}
                  </option>
                ))}
              </select>
            </div>

            {settings.fontFamily === 'custom' && (
              <div className="settings-group">
                <label>{t('settings.customFontName')}</label>
                <input
                  type="text"
                  value={settings.customFontFamily}
                  onChange={e => handleCustomFontFamilyChange(e.target.value)}
                  placeholder={t('settings.customFontPlaceholder')}
                />
              </div>
            )}

            <div className="settings-group">
              <label>{t('settings.colorTheme')}</label>
              <select
                value={settings.colorPreset}
                onChange={e => handleColorPresetChange(e.target.value as ColorPresetId)}
              >
                {COLOR_PRESETS.map(preset => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
            </div>

            {settings.colorPreset === 'custom' && (
              <>
                <div className="settings-group color-picker-group">
                  <label>{t('settings.backgroundColor')}</label>
                  <div className="color-input-wrapper">
                    <input
                      type="color"
                      value={settings.customBackgroundColor}
                      onChange={e => handleCustomBackgroundColorChange(e.target.value)}
                    />
                    <input
                      type="text"
                      value={settings.customBackgroundColor}
                      onChange={e => handleCustomBackgroundColorChange(e.target.value)}
                      placeholder="#1f1d1a"
                    />
                  </div>
                </div>

                <div className="settings-group color-picker-group">
                  <label>{t('settings.textColor')}</label>
                  <div className="color-input-wrapper">
                    <input
                      type="color"
                      value={settings.customForegroundColor}
                      onChange={e => handleCustomForegroundColorChange(e.target.value)}
                    />
                    <input
                      type="text"
                      value={settings.customForegroundColor}
                      onChange={e => handleCustomForegroundColorChange(e.target.value)}
                      placeholder="#dfdbc3"
                    />
                  </div>
                </div>

                <div className="settings-group color-picker-group">
                  <label>{t('settings.cursorColor')}</label>
                  <div className="color-input-wrapper">
                    <input
                      type="color"
                      value={settings.customCursorColor}
                      onChange={e => handleCustomCursorColorChange(e.target.value)}
                    />
                    <input
                      type="text"
                      value={settings.customCursorColor}
                      onChange={e => handleCustomCursorColorChange(e.target.value)}
                      placeholder="#dfdbc3"
                    />
                  </div>
                </div>
              </>
            )}

            {/* T1056 (D705): OSC 8 link underline; `default` = xterm as is */}
            <div className="settings-group">
              <label htmlFor="settings-link-underline-style">{t('settings.linkUnderline')}</label>
              <select
                id="settings-link-underline-style"
                value={linkUnderline.style}
                onChange={e => settingsStore.setTerminalLinkUnderline({ style: e.target.value as LinkUnderlineStyle })}
              >
                {LINK_UNDERLINE_STYLES.map(style => (
                  <option key={style} value={style}>{t(`settings.linkUnderlineStyle.${style}`)}</option>
                ))}
              </select>
              {linkUnderline.style !== 'default' && linkUnderline.style !== 'none' && (
                <>
                  <label htmlFor="settings-link-underline-strength">{t('settings.linkUnderlineStrength', { strength: linkUnderline.strength })}</label>
                  <input
                    id="settings-link-underline-strength"
                    type="range"
                    min={LINK_UNDERLINE_STRENGTH_MIN}
                    max={LINK_UNDERLINE_STRENGTH_MAX}
                    step={LINK_UNDERLINE_STRENGTH_STEP}
                    value={linkUnderline.strength}
                    onChange={e => settingsStore.setTerminalLinkUnderline({ strength: Number(e.target.value) })}
                  />
                </>
              )}
              <div
                className="font-preview-box"
                data-link-underline-preview
                style={{
                  fontFamily: settingsStore.getFontFamilyString(),
                  fontSize: settings.fontSize,
                  backgroundColor: terminalColors.background,
                  color: terminalColors.foreground
                }}
              >
                <span
                  style={{
                    textDecorationLine: linkUnderlineDecoration.line,
                    textDecorationStyle: linkUnderlineDecoration.style as 'solid' | 'dotted' | 'dashed',
                    textDecorationColor: linkUnderlineDecoration.color,
                  }}
                >src/components/TerminalPanel.tsx</span>
              </div>
              <p className="settings-hint">{t('settings.linkUnderlineHint')}</p>
            </div>

            <div className="settings-group font-preview">
              <label>{t('common.preview')}</label>
              <div
                className="font-preview-box"
                style={{
                  fontFamily: settingsStore.getFontFamilyString(),
                  fontSize: settings.fontSize,
                  backgroundColor: terminalColors.background,
                  color: terminalColors.foreground
                }}
              >
                $ echo "Hello World" 你好世界 0123456789
              </div>
            </div>
          </div>

          {/* Statusline Configuration */}
          <div className="settings-section">
            <h3>{t('settings.statusline')}</h3>
            <p className="settings-hint" style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              {t('settings.statuslineHint')}
            </p>
            <div className="statusline-config-list">
              {slItems.map(item => {
                const def = STATUSLINE_ITEMS.find(d => d.id === item.id)
                if (!def) return null
                return (
                  <div key={item.id}
                    className={`statusline-config-item${slDragId === item.id ? ' dragging' : ''}${slDropId === item.id ? ` drop-${slDropPos}` : ''}`}
                    draggable
                    onDragStart={() => setSlDragId(item.id)}
                    onDragEnd={() => { setSlDragId(null); setSlDropId(null) }}
                    onDragOver={(e) => {
                      e.preventDefault()
                      const rect = e.currentTarget.getBoundingClientRect()
                      setSlDropPos(e.clientY < rect.top + rect.height / 2 ? 'before' : 'after')
                      setSlDropId(item.id)
                    }}
                    onDragLeave={() => setSlDropId(null)}
                    onDrop={(e) => {
                      e.preventDefault()
                      if (!slDragId || slDragId === item.id) return
                      const items = [...slItems]
                      const dragIdx = items.findIndex(i => i.id === slDragId)
                      const targetIdx = items.findIndex(i => i.id === item.id)
                      if (dragIdx === -1 || targetIdx === -1) return
                      const [dragged] = items.splice(dragIdx, 1)
                      const insertIdx = slDropPos === 'after' ? targetIdx + (dragIdx < targetIdx ? 0 : 1) : targetIdx + (dragIdx < targetIdx ? -1 : 0)
                      items.splice(Math.max(0, insertIdx), 0, dragged)
                      setSlItems(items)
                      settingsStore.setStatuslineItems(items)
                      setSlDragId(null); setSlDropId(null)
                    }}
                    title={def.description}
                  >
                    <span className="statusline-config-drag">&#x2630;</span>
                    <span className="statusline-config-label">{def.label}</span>
                    <span className="statusline-config-align">
                      {(['left', 'center', 'right'] as const).map(a => (
                        <button key={a}
                          className={`statusline-align-btn${(item.align || 'left') === a ? ' active' : ''}`}
                          onClick={() => {
                            const updated = slItems.map(i => i.id === item.id ? { ...i, align: a } : i)
                            setSlItems(updated); settingsStore.setStatuslineItems(updated)
                          }}
                          title={a}
                        >{a === 'left' ? 'L' : a === 'center' ? 'C' : 'R'}</button>
                      ))}
                    </span>
                    <button
                      className={`statusline-sep-btn${item.separatorAfter ? ' active' : ''}`}
                      onClick={() => {
                        const updated = slItems.map(i => i.id === item.id ? { ...i, separatorAfter: !i.separatorAfter } : i)
                        setSlItems(updated); settingsStore.setStatuslineItems(updated)
                      }}
                      title={t('settings.statuslineToggleSeparator')}
                    >&gt;</button>
                    <span className="statusline-color-swatches">
                      {['', '#e06c75', '#e5c07b', '#98c379', '#56b6c2', '#61afef', '#c678dd', '#d19a66', '#abb2bf'].map(c => (
                        <button
                          key={c || 'default'}
                          className={`statusline-color-swatch${(item.color || '') === c ? ' active' : ''}`}
                          style={{ background: c || 'var(--text-secondary)' }}
                          onClick={() => {
                            const updated = slItems.map(i => i.id === item.id ? { ...i, color: c || undefined } : i)
                            setSlItems(updated); settingsStore.setStatuslineItems(updated)
                          }}
                          title={c || 'Default'}
                        />
                      ))}
                      <input
                        type="color"
                        className="statusline-color-custom"
                        value={item.color || '#999999'}
                        onChange={e => {
                          const updated = slItems.map(i => i.id === item.id ? { ...i, color: e.target.value } : i)
                          setSlItems(updated); settingsStore.setStatuslineItems(updated)
                        }}
                        title={t('settings.statuslineCustomColor')}
                      />
                    </span>
                    <label className="statusline-config-toggle">
                      <input type="checkbox" checked={item.visible} onChange={() => {
                        const updated = slItems.map(i => i.id === item.id ? { ...i, visible: !i.visible } : i)
                        setSlItems(updated); settingsStore.setStatuslineItems(updated)
                      }} />
                    </label>
                  </div>
                )
              })}
            </div>
            <div className="statusline-template-bar" style={{ marginTop: '8px', display: 'flex', gap: '4px', alignItems: 'center' }}>
              {slImporting ? (
                <>
                  <input
                    value={slImportText}
                    onChange={e => setSlImportText(e.target.value)}
                    placeholder="sessionId,tokens > cost | prompts"
                    onKeyDown={e => {
                      if (e.key === 'Enter' && slImportText.trim()) {
                        const parsed = parseStatuslineTemplate(slImportText.trim())
                        setSlItems(parsed); settingsStore.setStatuslineItems(parsed)
                        setSlImporting(false); setSlImportText('')
                      }
                    }}
                    autoFocus
                    style={{ flex: 1, fontSize: '11px', padding: '3px 6px', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: '3px', color: 'var(--text-primary)' }}
                  />
                  <button className="statusline-template-btn" onClick={() => {
                    if (!slImportText.trim()) return
                    const parsed = parseStatuslineTemplate(slImportText.trim())
                    setSlItems(parsed); settingsStore.setStatuslineItems(parsed)
                    setSlImporting(false); setSlImportText('')
                  }}>{t('common.apply')}</button>
                  <button className="statusline-template-btn" onClick={() => { setSlImporting(false); setSlImportText('') }}>{t('common.cancel')}</button>
                </>
              ) : (
                <>
                  <input
                    readOnly
                    value={exportStatuslineTemplate(slItems)}
                    style={{ flex: 1, fontSize: '11px', padding: '3px 6px', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: '3px', color: 'var(--text-secondary)' }}
                    title={t('settings.statuslineCurrentTemplate')}
                  />
                  <button className="statusline-template-btn" onClick={() => navigator.clipboard.writeText(exportStatuslineTemplate(slItems))}>{t('common.copy')}</button>
                  <button className="statusline-template-btn" onClick={() => setSlImporting(true)}>{t('common.import')}</button>
                  <button className="statusline-template-btn" onClick={() => {
                    settingsStore.setStatuslineItems(undefined as unknown as StatuslineItemConfig[])
                    setSlItems(settingsStore.getStatuslineItems())
                  }}>{t('common.reset')}</button>
                </>
              )}
            </div>
          </div>

          </>)}
          {activeTab === 'voice' && (
          <VoiceSettingsSection />
          )}
          {activeTab === 'advanced' && (<>
          <ClaudeRuntimeSection
            runtime={settings.claudeRuntime ?? DEFAULT_CLAUDE_RUNTIME_SETTINGS}
            onRuntimeChange={(updates) => settingsStore.setClaudeRuntime(updates)}
          />
          <div className="settings-section">
            <h3>{t('settings.githubCli.title')}</h3>
            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={githubCliCustomPathEnabled}
                  onChange={e => {
                    setGithubCliCustomPathEnabled(e.target.checked)
                    if (!e.target.checked) settingsStore.setGithubCliPath('')
                    setGithubCliTestStatus('')
                  }}
                />
                {t('settings.githubCli.useCustomPath')}
              </label>
            </div>
            {githubCliCustomPathEnabled && (
              <div className="settings-group">
                <label>{t('settings.githubCli.path')}</label>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    value={settings.githubCliPath || ''}
                    placeholder={t('settings.githubCli.placeholder')}
                    onChange={e => settingsStore.setGithubCliPath(e.target.value)}
                    onBlur={e => {
                      const v = e.target.value.trim().replace(/^["']+|["']+$/g, '')
                      if (v !== e.target.value) settingsStore.setGithubCliPath(v)
                    }}
                    style={{ flex: 1, minWidth: 240, fontFamily: 'monospace', fontSize: 12 }}
                  />
                  <button
                    type="button"
                    className="profile-action-btn"
                    onClick={handleGithubCliTest}
                    disabled={githubCliTesting}
                  >
                    {githubCliTesting ? t('common.loading') : t('settings.githubCli.test')}
                  </button>
                </div>
                {githubCliTestStatus && <p className="settings-hint">{githubCliTestStatus}</p>}
              </div>
            )}
          </div>
          <div className="settings-section">
            <h3>Terminal Server</h3>
            <div className="settings-group">
              <label>Scroll Buffer Lines</label>
              <input
                type="number"
                min={100}
                max={5000}
                step={100}
                value={settings.terminalServerScrollBufferLines ?? 1000}
                onChange={e => settingsStore.setTerminalServerScrollBufferLines(Number(e.target.value))}
                style={{ width: '100px' }}
              />
              <p className="settings-hint">重連後可恢復的終端輸出行數（100–5000），設定後重啟 Terminal Server 生效</p>
            </div>
            <div className="settings-group">
              <label>Idle Timeout</label>
              <select
                value={settings.terminalServerIdleTimeoutMinutes ?? 30}
                onChange={e => settingsStore.setTerminalServerIdleTimeoutMinutes(Number(e.target.value))}
              >
                <option value={15}>15 分鐘</option>
                <option value={30}>30 分鐘</option>
                <option value={60}>60 分鐘</option>
                <option value={0}>永不關閉</option>
              </select>
              <p className="settings-hint">BAT 關閉後 Terminal Server 保持存活的時間，設定後重啟 Terminal Server 生效</p>
            </div>
          </div>
          {/* PLAN-044 / T0566 (D148): usage-limit auto continue — off by default */}
          <div className="settings-section usage-limit-settings">
            <h3>{t('settings.usageLimitTitle')}</h3>
            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.usageLimitAutoContinue === true}
                  onChange={e => settingsStore.setUsageLimitAutoContinue(e.target.checked)}
                />
                {t('settings.usageLimitAutoContinue')}
              </label>
              <p className="settings-hint">{t('settings.usageLimitAutoContinueHint')}</p>
            </div>
            <div className="settings-group">
              <label>{t('settings.usageLimitContinueText')}</label>
              <input
                type="text"
                className="usage-limit-text-input"
                value={settings.usageLimitContinueText ?? USAGE_LIMIT_DEFAULT_TEXT}
                placeholder={USAGE_LIMIT_DEFAULT_TEXT}
                maxLength={USAGE_LIMIT_MAX_TEXT_LENGTH}
                disabled={settings.usageLimitAutoContinue !== true}
                onChange={e => settingsStore.setUsageLimitContinueText(e.target.value)}
              />
              <p className="settings-hint">{t('settings.usageLimitContinueTextHint')}</p>
            </div>
            <div className="settings-group">
              <label>{t('settings.usageLimitContinueDelay')}</label>
              <input
                type="number"
                className="usage-limit-delay-input"
                min={0}
                max={USAGE_LIMIT_MAX_DELAY_MINUTES}
                step={1}
                value={settings.usageLimitContinueDelayMinutes ?? USAGE_LIMIT_DEFAULT_DELAY_MINUTES}
                disabled={settings.usageLimitAutoContinue !== true}
                onChange={e => settingsStore.setUsageLimitContinueDelayMinutes(Number(e.target.value))}
                style={{ width: '100px' }}
              />
              <p className="settings-hint">{t('settings.usageLimitContinueDelayHint')}</p>
            </div>
          </div>
          {/* T1064 (T1053): Tower auto new conversation — off by default */}
          <TowerNewConversationSettingsSection settings={settings} />
          {/* PLAN-047 M1 / T0584: `bat` MCP server for claude / codex tabs — on by default */}
          <div className="settings-section bat-mcp-settings">
            <h3>{t('settings.batMcpTitle')}</h3>
            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.batMcpEnabled !== false}
                  onChange={e => settingsStore.setBatMcpEnabled(e.target.checked)}
                />
                {t('settings.batMcpEnabled')}
              </label>
              <p className="settings-hint">{t('settings.batMcpEnabledHint')}</p>
            </div>
          </div>
          {/* PLAN-057 / T0755: headless bat-server takes the login shell's PATH — remote (Linux / macOS host) windows only */}
          {isPosixRemoteWindow && (
            <div className="settings-section headless-login-path-settings">
              <h3>{t('settings.headlessLoginShellPathTitle')}</h3>
              <div className="settings-group checkbox-group">
                <label>
                  <input
                    type="checkbox"
                    checked={settings.headlessLoginShellPath !== false}
                    onChange={e => settingsStore.setHeadlessLoginShellPath(e.target.checked)}
                  />
                  {t('settings.headlessLoginShellPath')}
                </label>
                <p className="settings-hint">{t('settings.headlessLoginShellPathHint')}</p>
              </div>
            </div>
          )}
          <div className="settings-section">
            <h3>{t('settings.debugLogging')}</h3>

            <div className="settings-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={settings.loggingEnabled !== false}
                  onChange={e => settingsStore.setLoggingEnabled(e.target.checked)}
                />
                {t('settings.loggingEnabled')}
              </label>
            </div>

            <div className="settings-group">
              <label>{t('settings.loggingLevel')}</label>
              <select
                value={settings.logLevel || 'debug'}
                onChange={e => settingsStore.setLogLevel(e.target.value as LogLevel)}
              >
                <option value="error">error</option>
                <option value="warn">warn</option>
                <option value="info">info</option>
                <option value="log">log</option>
                <option value="debug">debug</option>
              </select>
            </div>

            <div className="settings-group">
              <label>{t('settings.loggingPath')}</label>
              <code className="voice-dir-path">{loggingInfo?.logsDir || t('settings.loggingPathLoading')}</code>
            </div>

            <div className="settings-group" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button
                className="profile-action-btn"
                onClick={handleOpenLogsDir}
                disabled={!loggingInfo?.logsDir}
                type="button"
              >
                {t('settings.openLogsFolder')}
              </button>
              <button
                className="profile-action-btn danger"
                onClick={handleCleanupLogs}
                disabled={isCleaningLogs}
                type="button"
              >
                {isCleaningLogs ? t('settings.loggingCleaning') : t('settings.cleanupOldLogs')}
              </button>
            </div>

            <p className="settings-hint">{t('settings.loggingHint')}</p>
          </div>

          <div className="settings-section">
            <h3>{t('settings.environmentVariables')}</h3>
            <p className="settings-hint" style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              {t('settings.globalEnvVarsHint')}
            </p>
            <EnvVarEditor
              envVars={settings.globalEnvVars || []}
              onAdd={(envVar) => settingsStore.addGlobalEnvVar(envVar)}
              onRemove={(key) => settingsStore.removeGlobalEnvVar(key)}
              onUpdate={(key, updates) => settingsStore.updateGlobalEnvVar(key, updates)}
            />
          </div>
          <div className="settings-section">
            <h3>{t('settings.remoteAccess')}</h3>
            <p className="settings-hint" style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              {t('settings.remoteAccessHint')}{' '}
              <a href="https://github.com/gowerlin/better-agent-terminal#remote-access--mobile-connect"
                style={{ color: '#58a6ff' }}
                onClick={e => { e.preventDefault(); window.electronAPI?.shell?.openExternal?.(e.currentTarget.href) || window.open(e.currentTarget.href) }}>
                {t('settings.remoteAccessReadme')}
              </a>。
            </p>

            {serverStatus.running ? (
              <>
                <div className="settings-group" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ color: '#3fb950', fontSize: 12 }}>{t('settings.serverRunningOnPort', { port: serverStatus.port })}</span>
                  {serverStatus.bindInterface && (
                    <span style={{ fontSize: 11, color: '#8b949e' }}>
                      (bind: {serverStatus.bindInterface}{serverStatus.host ? ` / ${serverStatus.host}` : ''})
                    </span>
                  )}
                  <button className="profile-action-btn danger" onClick={handleStopServer} style={{ marginLeft: 'auto' }}>
                    {t('settings.stopServer')}
                  </button>
                </div>

                {/* T0218 (PLAN-021): Port management — change port while server is running. */}
                <div className="settings-group" style={{ borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                  <label>{t('settings.remotePortLabel')}</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <input
                      type="number"
                      min={REMOTE_PORT_MIN}
                      max={REMOTE_PORT_MAX}
                      value={desiredPort}
                      onChange={e => { setDesiredPort(e.target.value); setPortSaveError(''); setPortSaveNotice('') }}
                      placeholder={String(REMOTE_PORT_DEFAULT)}
                      style={{ width: 100 }}
                      disabled={portSaving}
                    />
                    <button
                      className="profile-action-btn primary"
                      onClick={handleSaveRemotePort}
                      disabled={portSaving || parseDesiredPort() === null}
                      title={t('settings.remotePortSaveHint')}
                    >
                      {portSaving ? t('settings.remotePortSaving') : t('settings.remotePortSave')}
                    </button>
                    <button
                      className="profile-action-btn"
                      onClick={handleResetRemotePort}
                      disabled={portSaving}
                    >
                      {t('settings.remotePortReset')}
                    </button>
                  </div>

                  {/* URL preview */}
                  <p style={{ fontSize: 11, color: '#8b949e', marginTop: 6, fontFamily: 'monospace', wordBreak: 'break-all' }}>
                    {t('settings.remotePortUrlPreview')}: wss://{serverStatus.host || '127.0.0.1'}:{parseDesiredPort() ?? serverStatus.port ?? REMOTE_PORT_DEFAULT}
                  </p>

                  {/* Active connections warning — shown when changing port while connections exist */}
                  {serverStatus.clients.length > 0 && parseDesiredPort() !== null && parseDesiredPort() !== serverStatus.port && (
                    <p style={{ fontSize: 11, marginTop: 4, color: '#d29922' }}>
                      ⚠️ {t('settings.remotePortActiveConnWarning', { count: serverStatus.clients.length })}
                    </p>
                  )}

                  {portSaveError && (
                    <p style={{ fontSize: 11, color: '#e5534b', marginTop: 4 }}>{portSaveError}</p>
                  )}
                  {portSaveNotice && (
                    <p style={{ fontSize: 11, color: '#3fb950', marginTop: 4 }}>{portSaveNotice}</p>
                  )}
                </div>
                {serverStatus.fingerprint && (
                  <div className="settings-group">
                    <label>Server fingerprint (SHA-256)</label>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input
                        type="text"
                        readOnly
                        value={serverStatus.fingerprint}
                        style={{ fontFamily: 'monospace', fontSize: 11, flex: 1 }}
                        onClick={e => (e.target as HTMLInputElement).select()}
                      />
                      <button
                        className="profile-action-btn"
                        onClick={() => navigator.clipboard.writeText(serverStatus.fingerprint || '')}
                        title="Copy fingerprint"
                      >
                        {t('common.copy')}
                      </button>
                    </div>
                  </div>
                )}
                {serverToken && (
                  <div className="settings-group">
                    <label>{t('settings.connectionToken')}</label>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input
                        type="text"
                        readOnly
                        value={serverToken}
                        style={{ fontFamily: 'monospace', fontSize: 12, flex: 1 }}
                        onClick={e => (e.target as HTMLInputElement).select()}
                      />
                      <button
                        className="profile-action-btn"
                        onClick={() => navigator.clipboard.writeText(serverToken)}
                        title="Copy token"
                      >
                        {t('common.copy')}
                      </button>
                    </div>
                  </div>
                )}
                {serverStatus.clients.length > 0 && (
                  <div className="settings-group">
                    <label>{t('settings.connectedClients', { count: serverStatus.clients.length })}</label>
                    {serverStatus.clients.map((c, i) => (
                      <div key={i} style={{ fontSize: 12, color: '#aaa', padding: '2px 0' }}>
                        {c.label} — {t('settings.connectedAt', { time: new Date(c.connectedAt).toLocaleTimeString() })}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="settings-group">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    type="number"
                    value={serverPort}
                    onChange={e => setServerPort(e.target.value)}
                    placeholder={t('settings.port')}
                    style={{ width: 80 }}
                  />
                  <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Bind:</label>
                  <select
                    value={bindInterface}
                    onChange={e => setBindInterface(e.target.value as BindInterface)}
                    style={{ fontSize: 12, padding: '4px 6px' }}
                  >
                    <option value="localhost">localhost (127.0.0.1)</option>
                    <option value="tailscale">tailscale (100.x.x.x)</option>
                    <option value="all">all interfaces (0.0.0.0)</option>
                  </select>
                  <button className="profile-action-btn primary" onClick={handleStartServer}>
                    {t('settings.startServer')}
                  </button>
                </div>
                {startServerError && (
                  <p style={{ fontSize: 12, color: '#e5534b', marginTop: 6 }}>
                    {startServerError}
                  </p>
                )}
                <p style={{ fontSize: 11, color: '#d29922', marginTop: 6, lineHeight: 1.4 }}>
                  {t('settings.serverWarning')}
                </p>
              </div>
            )}

            {clientStatus.connected && clientStatus.info && (
              <div className="settings-group" style={{ marginTop: 8 }}>
                <span style={{ color: '#58a6ff', fontSize: 12 }}>
                  {t('settings.connectedToRemote', { host: clientStatus.info.host, port: clientStatus.info.port })}
                </span>
              </div>
            )}

            <div className="settings-group" style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
              <label>{t('settings.mobileConnect')} <span style={{ fontSize: 10, color: '#d29922', fontWeight: 'normal' }}>{t('settings.mobileConnectExperimental')}</span></label>
              <p style={{ fontSize: 11, color: '#8b949e', marginTop: 2, marginBottom: 6, lineHeight: 1.4 }}>
                {t('settings.mobileConnectHint')}{' '}
                <a href="https://tailscale.com/" style={{ color: '#58a6ff' }}
                  onClick={e => { e.preventDefault(); window.electronAPI?.shell?.openExternal?.(e.currentTarget.href) || window.open(e.currentTarget.href) }}>
                  Tailscale
                </a>{' '}
                {t('settings.mobileConnectSeeReadme')}{' '}
                <a href="https://github.com/gowerlin/better-agent-terminal#remote-access--mobile-connect"
                  style={{ color: '#58a6ff' }}
                  onClick={e => { e.preventDefault(); window.electronAPI?.shell?.openExternal?.(e.currentTarget.href) || window.open(e.currentTarget.href) }}>
                  {t('settings.remoteAccessReadme')}
                </a>。
              </p>
              {!qrDataUrl ? (
                <>
                  <button
                    className="profile-action-btn primary"
                    onClick={handleGenerateQR}
                    disabled={qrLoading}
                    style={{ marginTop: 4 }}
                  >
                    {qrLoading ? t('settings.generating') : t('settings.generateQrCode')}
                  </button>
                  <p style={{ fontSize: 11, color: '#d29922', marginTop: 6, lineHeight: 1.4 }}>
                    {t('settings.qrWarning')}
                  </p>
                  {qrError && (
                    <p style={{ fontSize: 11, color: '#f85149', marginTop: 4 }}>{qrError}</p>
                  )}
                </>
              ) : (
                <div style={{ textAlign: 'center', marginTop: 8 }}>
                  {qrAddresses.length > 1 && (
                    <select
                      style={{ width: '100%', marginBottom: 8, fontSize: 12, padding: '4px 6px' }}
                      value={qrInfo?.url?.split('//')[1]?.split(':')[0] || ''}
                      onChange={async (e) => {
                        const addr = qrAddresses.find(a => a.ip === e.target.value)
                        if (addr && qrToken) {
                          await generateQrForIp(addr.ip, addr.mode, qrToken, qrPort, qrFingerprint)
                        }
                      }}
                    >
                      {qrAddresses.map(addr => (
                        <option key={addr.ip} value={addr.ip}>{addr.label}</option>
                      ))}
                    </select>
                  )}
                  <img
                    src={qrDataUrl}
                    alt="QR Code"
                    style={{ width: 200, height: 200, imageRendering: 'pixelated', borderRadius: 4, background: '#fff', padding: 4 }}
                  />
                  <p style={{ fontSize: 11, color: '#8b949e', marginTop: 6, wordBreak: 'break-all', fontFamily: 'monospace' }}>
                    {qrInfo?.url}
                  </p>
                  <p style={{ fontSize: 11, color: qrInfo?.mode === 'tailscale' ? '#3fb950' : '#d29922', marginTop: 2 }}>
                    {qrInfo?.mode === 'tailscale' ? t('settings.viaTailscale') : t('settings.lanOnly')}
                  </p>
                  <button
                    className="profile-action-btn"
                    onClick={() => { setQrDataUrl(null); setQrInfo(null); setQrAddresses([]) }}
                    style={{ marginTop: 8 }}
                  >
                    {t('common.close')}
                  </button>
                </div>
              )}
            </div>
          </div>
          </>)}
        </div>

        <div className="settings-footer">
          <p className="settings-note">{t('settings.footerNote')}</p>
        </div>
      </div>
    </ModalOverlay>
  )
}
