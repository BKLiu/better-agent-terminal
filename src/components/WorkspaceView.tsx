import { useEffect, useCallback, useState, useRef, lazy, Suspense } from 'react'
import { useMenuPosition } from '../hooks/useMenuPosition'
import { ErrorBoundary } from './ErrorBoundary'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import type { Workspace, TerminalInstance, EnvVariable, DockablePanel, DockZone, ShellType } from '../types'
import { reportedWorkersOfTower, workspaceStore } from '../stores/workspace-store'
import { useTerminalAttentionVersion } from '../stores/terminal-attention-store'
import { settingsStore } from '../stores/settings-store'
import { ThumbnailBar } from './ThumbnailBar'
import { CloseConfirmDialog } from './CloseConfirmDialog'
import { ResizeHandle } from './ResizeHandle'
import { WorkerPanel } from './WorkerPanel'
import { CtToast, useCtToast } from './CtToast'
import { AgentPresetId, getAgentPreset } from '../types/agent-presets'
import { isClaudeCli, isIntegrated, isWorktreeAgent } from '../types/agent-runtime'
import type { AgentDefinition } from '../types/agent-runtime'
import { dispatchControlTowerWorkOrder, resolveControlTowerAgentRuntime } from '../utils/control-tower-launch'
import { applyPanelDispatchOutcome, panelWorkerCreateFields } from '../lib/panel-worker'
import { detectShellFamily, quoteCommandPath } from '../utils/shell-quote'
import { createPtyThenLaunch, createPtyWithReplay, restartOrCreatePty, showPtyNotice } from '../lib/pty-replay'
import { resetLeftoverMouseTracking } from '../lib/mouse-tracking-reset'
import { releaseLaunchHold, sendLaunchCommand } from '../lib/launch-command'
import { claudeResumeArgs, type ClaudeResumeArgsDecision } from '../lib/claude-resume-args'
import { registerTabResumeHandler, type ResumeInterruptedAgentResult } from '../stores/interrupted-agents-store'
import { codexResumeCommand } from '../lib/codex-resume-args'
import { withBatMcpLaunchArgs } from '../lib/bat-mcp-launch'
import { claudeSessionName } from '../lib/claude-session-name'
import { agyTowerLaunchCommand, towerLaunchCommandPrefix, towerLaunchPrompt } from '../lib/tower-launch-prompt'
import { towerTerminalTitle } from '../lib/tower-terminal-title'
import { getShellFromSettings, rememberTerminalShell } from '../lib/terminal-drop'
import { retryOnceWhenRemoteConnected } from '../lib/remote-not-connected'
import { usePtyLimitNotice } from '../hooks/usePtyLimitNotice'
import { CLAUDE_OPEN_LOGIN_TERMINAL_EVENT, openClaudeLoginTerminal, type ClaudeOpenLoginTerminalDetail } from '../lib/claude-login-guide'
import { REMOTE_UNSUPPORTED_AGENT_PRESETS } from '../lib/remote-unsupported'
import { agyInstallCommand, subscribeAgyNotFound } from '../lib/agy-install-hint'
import { BATCH_CLOSE_RECENT_OUTPUT_MS, isRecentlyPrinting } from '../lib/terminal-attention'
// BUG-048: eager-load pending reveal bus so the listener registers before FileTree lazy-mounts
import '../state/fileTreeRevealBus'
import { ModalOverlay } from './common/ModalOverlay'
// PLAN-068 W4 / T0906: the「待辦」tab when docked to the main zone, and in a detached window
// (static: App already loads it eagerly for the sidebar and the title badge)
import { InboxPanel } from './InboxPanel'

// Lazy load heavy components (xterm.js, Claude SDK, etc.)
const MainPanel = lazy(() => import('./MainPanel').then(m => ({ default: m.MainPanel })))
const FileTree = lazy(() => import('./FileTree').then(m => ({ default: m.FileTree })))
const GitPanel = lazy(() => import('./GitPanel').then(m => ({ default: m.GitPanel })))
const GitGraphPanel = lazy(() => import('./git-panel/GitGraphPanel').then(m => ({ default: m.GitGraphPanel })))
const GitHubPanel = lazy(() => import('./GitHubPanel').then(m => ({ default: m.GitHubPanel })))
const SnippetSidebar = lazy(() => import('./SnippetPanel').then(m => ({ default: m.SnippetSidebar })))
const SkillsPanel = lazy(() => import('./SkillsPanel').then(m => ({ default: m.SkillsPanel })))
const AgentsPanel = lazy(() => import('./AgentsPanel').then(m => ({ default: m.AgentsPanel })))
const ControlTowerPanel = lazy(() => import('./ControlTowerPanel').then(m => ({ default: m.ControlTowerPanel })))

type WorkspaceTab = 'terminal' | 'files' | 'git' | 'git-graph' | 'github' | 'snippets' | 'skills' | 'agents' | 'inbox' | 'control-tower'
const TAB_KEY = 'better-terminal-workspace-tab'

function loadWorkspaceTab(): WorkspaceTab {
  try {
    const saved = localStorage.getItem(TAB_KEY)
    if (saved === 'terminal' || saved === 'files' || saved === 'git' || saved === 'git-graph' || saved === 'github' || saved === 'snippets' || saved === 'skills' || saved === 'agents' || saved === 'inbox' || saved === 'control-tower') return saved
  } catch { /* ignore */ }
  return 'terminal'
}

// ThumbnailBar panel settings
const THUMBNAIL_SETTINGS_KEY = 'better-terminal-thumbnail-settings'
const DEFAULT_THUMBNAIL_HEIGHT = 180
const MIN_THUMBNAIL_HEIGHT = 80
const MAX_THUMBNAIL_HEIGHT = 400

interface ThumbnailSettings {
  height: number
  collapsed: boolean
}

function loadThumbnailSettings(): ThumbnailSettings {
  try {
    const saved = localStorage.getItem(THUMBNAIL_SETTINGS_KEY)
    if (saved) {
      return JSON.parse(saved)
    }
  } catch (e) {
    console.error('Failed to load thumbnail settings:', e)
  }
  return { height: DEFAULT_THUMBNAIL_HEIGHT, collapsed: false }
}

function saveThumbnailSettings(settings: ThumbnailSettings): void {
  try {
    localStorage.setItem(THUMBNAIL_SETTINGS_KEY, JSON.stringify(settings))
  } catch (e) {
    console.error('Failed to save thumbnail settings:', e)
  }
}

// Split view settings
const SPLIT_SETTINGS_KEY = 'better-terminal-split-settings'
const DEFAULT_SPLIT_RATIO = 0.5
const MIN_SPLIT_RATIO = 0.2
const MAX_SPLIT_RATIO = 0.8

type PinnedContentType = 'terminal' | 'files' | 'git' | 'git-graph' | 'github' | 'snippets' | 'skills' | 'agents' | 'inbox' | 'control-tower'

interface PinnedPane {
  type: PinnedContentType
  terminalId?: string  // only when type === 'terminal'
  side: 'left' | 'right'
}

interface SplitSettings {
  pinned: PinnedPane | null
  ratio: number
}

function loadSplitSettings(): SplitSettings {
  try {
    const saved = localStorage.getItem(SPLIT_SETTINGS_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      // Migration from old format (terminalId-based)
      if ('terminalId' in parsed && !('pinned' in parsed)) {
        const pinned: PinnedPane | null = parsed.terminalId
          ? { type: 'terminal', terminalId: parsed.terminalId, side: 'right' }
          : null
        return { pinned, ratio: parsed.ratio ?? DEFAULT_SPLIT_RATIO }
      }
      return { pinned: parsed.pinned ?? null, ratio: parsed.ratio ?? DEFAULT_SPLIT_RATIO }
    }
  } catch { /* ignore */ }
  return { pinned: null, ratio: DEFAULT_SPLIT_RATIO }
}

function saveSplitSettings(settings: SplitSettings): void {
  try {
    localStorage.setItem(SPLIT_SETTINGS_KEY, JSON.stringify(settings))
  } catch { /* ignore */ }
}

interface WorkspaceViewProps {
  workspace: Workspace
  terminals: TerminalInstance[]
  focusedTerminalId: string | null
  isActive: boolean
  isRemoteConnected?: boolean
  isMaximized?: boolean
  onMaximizeToggle?: () => void
  dockedPanels?: DockablePanel[]
  onDockPanel?: (panel: DockablePanel, zone: DockZone) => void
  onOpenSettings?: () => void
  /** T0529: detached windows have no sidebar — open the (read-only) Workspace Settings from the tab bar. */
  onOpenWorkspaceSettings?: () => void
}

// T0443 (BUG-110): restore-time pty:create. A remote window that is not connected
// has it refused (REMOTE_NOT_CONNECTED) instead of spawning a local shell; it is
// sent once more after the window connects (init path only — new tabs are not retried).
const restorePtyApi = {
  create: (options: Parameters<typeof window.electronAPI.pty.create>[0]) =>
    retryOnceWhenRemoteConnected(() => window.electronAPI.pty.create(options), window.electronAPI.remote),
}

// Helper to merge environment variables
function mergeEnvVars(global: EnvVariable[] = [], workspace: EnvVariable[] = []): Record<string, string> {
  const result: Record<string, string> = {}
  // Add global vars first
  for (const env of global) {
    if (env.enabled && env.key) {
      result[env.key] = env.value
    }
  }
  // Workspace vars override global
  for (const env of workspace) {
    if (env.enabled && env.key) {
      result[env.key] = env.value
    }
  }
  return result
}

/**
 * PLAN-071 P4 / T0993 (D558): an Antigravity CLI tab opened as Tower (`launchRole: 'tower'`) starts a new agy
 * session with `-i "/control-tower"` after the custom args (+ the Git Bash prefix): `towerLaunchPrompt` /
 * `agyTowerLaunchCommand` decide, this only reads the tab. Called only where a new PTY gets the launch command
 * (new tab, ⏻ restart, a restored tab whose PTY is gone); any other preset / tab → `command` unchanged.
 */
function withAgyTowerLaunchPrompt(terminalId: string, preset: string | undefined, command: string, customArgs: string | undefined, shell: string | undefined): string {
  if (preset !== 'antigravity-cli') return command
  const launchRole = workspaceStore.getState().terminals.find(t => t.id === terminalId)?.launchRole
  if (launchRole !== 'tower') return command
  const decision = towerLaunchPrompt({ launchRole, resume: false, customArgs, shellFamily: detectShellFamily(shell ?? ''), agent: 'antigravity' })
  window.electronAPI?.debug?.log(`[T0993] agy tower tab terminal=${terminalId}: launch prompt ${decision.arg ? 'added' : 'skipped'} (${decision.reason})`)
  return agyTowerLaunchCommand(command, decision, shell)
}

// Track which workspaces have been initialized (outside component to persist across renders)
const initializedWorkspaces = new Set<string>()
// T0532: workspaces whose default terminals are still being created (the shell lookup is async)
const creatingDefaultTerminals = new Set<string>()

// T0377 / BUG-085: main adds this to codex-cli launch commands when BAT runs elevated on
// Windows. Seeing it in a built command triggers a one-time notice (once per renderer run).
const CODEX_DAEMON_DISABLED_ARG = 'features.daemon_auto_start=false'
let codexDaemonNoticeShown = false

// Allow clearing on profile switch so terminals re-initialize
export function clearInitializedWorkspaces(): void {
  initializedWorkspaces.clear()
}

export function WorkspaceView({ workspace, terminals, focusedTerminalId, isActive, isRemoteConnected, isMaximized, onMaximizeToggle, dockedPanels, onDockPanel, onOpenSettings, onOpenWorkspaceSettings }: Readonly<WorkspaceViewProps>) {
  const { t } = useTranslation()
  // T0401: a remote window's bat-server has no codex — show those agents disabled with the reason.
  const remoteUnavailableAgents = Object.fromEntries(
    [...REMOTE_UNSUPPORTED_AGENT_PRESETS].map(id => [id, t('claude.remoteCodexUnsupportedShort')]),
  )
  const { messages: noticeToasts, addToast: addNoticeToast, dismissToast: dismissNoticeToast } = useCtToast()
  // Ref (not a callback dep) so the launch effects below keep their dependency lists unchanged.
  // T0641: the workspace part of claude-cli session names, read at launch (alias first)
  const sessionWorkspaceNameRef = useRef('')
  sessionWorkspaceNameRef.current = workspace.alias || workspace.name
  const noticeCodexDaemonRef = useRef<(cmd: string | null) => void>(() => {})
  noticeCodexDaemonRef.current = (cmd: string | null) => {
    if (codexDaemonNoticeShown || !cmd?.includes(CODEX_DAEMON_DISABLED_ARG)) return
    codexDaemonNoticeShown = true
    addNoticeToast(t('toast.codexCli.elevatedDaemonDisabled'), 'warning', 12000)
  }
  // T0424: remote PTY cap refusals → terminal notice + toast (instead of a blank terminal).
  usePtyLimitNotice(workspace.id, addNoticeToast)
  // PLAN-071 P1 / T0986: an Antigravity CLI tab of this workspace whose shell cannot find `agy` →
  // one toast with the official install command (BAT installs nothing). A remote window's host is
  // assumed to be macOS / Linux (the posix command).
  const agyHintRef = useRef<{ ids: Set<string>; remote: boolean; show: (text: string) => void; text: (command: string) => string }>(null!)
  agyHintRef.current = {
    ids: new Set(terminals.map(term => term.id)),
    remote: !!isRemoteConnected,
    show: text => addNoticeToast(text, 'warning', 20000),
    text: command => t('toast.antigravityCli.notFound', { command }),
  }
  useEffect(() => subscribeAgyNotFound(terminalId => {
    const hint = agyHintRef.current
    if (!hint.ids.has(terminalId)) return
    const platform = hint.remote ? 'linux' : window.electronAPI?.platform
    hint.show(hint.text(agyInstallCommand(platform)))
  }), [])
  const [showCloseConfirm, setShowCloseConfirm] = useState<string | null>(null)
  // PLAN-041 / T0538: "Close reported Worker tabs" — the Tower and the Worker tabs listed in its confirm
  const [batchCloseWorkers, setBatchCloseWorkers] = useState<{ towerId: string; ids: string[] } | null>(null)
  const [thumbnailSettings, setThumbnailSettings] = useState<ThumbnailSettings>(loadThumbnailSettings)
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(loadWorkspaceTab)
  const [hasGithubRemote, setHasGithubRemote] = useState(false)
  const [isGitRepo, setIsGitRepo] = useState(false)
  const [agentDefinitions, setAgentDefinitions] = useState<AgentDefinition[]>([])
  const [splitSettings, setSplitSettings] = useState<SplitSettings>(loadSplitSettings)
  const [tabCtxMenu, setTabCtxMenu] = useState<{ x: number; y: number; tab: PinnedContentType } | null>(null)
  const { pos: tabCtxPos, menuRef: tabCtxRef } = useMenuPosition(tabCtxMenu)

  // Track which tabs have been visited — lazy mount to preserve state via CSS hidden
  const [mountedTabs, setMountedTabs] = useState<Set<WorkspaceTab>>(() => new Set([loadWorkspaceTab()]))
  const [isCreatingDefaults, setIsCreatingDefaults] = useState(() => creatingDefaultTerminals.has(workspace.id))

  // Fetch agent definitions from the registry
  useEffect(() => {
    window.electronAPI.agent?.listDefinitions().then((defs: AgentDefinition[]) => {
      const isDebug = window.electronAPI?.debug?.isDebugMode
      // Filter out 'none' and debug-only items (unless in debug mode)
      const visible = defs.filter((d: AgentDefinition) => d.id !== 'none' && (!d.debug || isDebug))
      setAgentDefinitions(visible)
    }).catch(() => {
      // Registry not available, UI will use legacy callbacks
    })
  }, [])

  // Detect git repo and GitHub remote
  useEffect(() => {
    window.electronAPI.git.getGithubUrl(workspace.folderPath).then(url => {
      setHasGithubRemote(!!url)
    }).catch(() => setHasGithubRemote(false))
    window.electronAPI.git.getRoot(workspace.folderPath).then(root => {
      setIsGitRepo(!!root)
    }).catch(() => setIsGitRepo(false))
  }, [workspace.folderPath])

  // Fallback if saved tab is 'github' but no GitHub remote
  useEffect(() => {
    if (activeTab === 'github' && !hasGithubRemote) {
      setActiveTab('terminal')
      try { localStorage.setItem(TAB_KEY, 'terminal') } catch { /* ignore */ }
    }
  }, [hasGithubRemote, activeTab])

  // Auto-correct active tab if docked panel is moved away from main zone
  useEffect(() => {
    if (activeTab !== 'terminal' && dockedPanels && !dockedPanels.includes(activeTab as DockablePanel)) {
      setActiveTab('terminal')
      try { localStorage.setItem(TAB_KEY, 'terminal') } catch { /* ignore */ }
    }
  }, [dockedPanels, activeTab])

  const handleTabChange = useCallback((tab: WorkspaceTab) => {
    setActiveTab(tab)
    setMountedTabs(prev => prev.has(tab) ? prev : new Set([...prev, tab]))
    try { localStorage.setItem(TAB_KEY, tab) } catch { /* ignore */ }
  }, [])

  // Listen for keyboard shortcut events to cycle/switch tabs
  useEffect(() => {
    if (!isActive) return

    const TABS: WorkspaceTab[] = dockedPanels
      ? ['terminal', ...dockedPanels.filter(p => p !== 'github' || hasGithubRemote)] as WorkspaceTab[]
      : hasGithubRemote
        ? ['terminal', 'files', 'git', 'github', 'snippets', 'skills', 'agents', 'inbox', 'control-tower']
        : ['terminal', 'files', 'git', 'snippets', 'skills', 'agents', 'inbox', 'control-tower']

    const handleCycleTab = (e: Event) => {
      const { direction } = (e as CustomEvent).detail as { direction: number }
      setActiveTab(prev => {
        const idx = TABS.indexOf(prev)
        const next = TABS[(idx + direction + TABS.length) % TABS.length]
        setMountedTabs(mt => mt.has(next) ? mt : new Set([...mt, next]))
        try { localStorage.setItem(TAB_KEY, next) } catch { /* ignore */ }
        return next
      })
    }

    const handleSwitchTab = (e: Event) => {
      const { tab } = (e as CustomEvent).detail as { tab: WorkspaceTab }
      setActiveTab(tab)
      setMountedTabs(mt => mt.has(tab) ? mt : new Set([...mt, tab]))
      try { localStorage.setItem(TAB_KEY, tab) } catch { /* ignore */ }
    }

    window.addEventListener('workspace-cycle-tab', handleCycleTab)
    window.addEventListener('workspace-switch-tab', handleSwitchTab)
    return () => {
      window.removeEventListener('workspace-cycle-tab', handleCycleTab)
      window.removeEventListener('workspace-switch-tab', handleSwitchTab)
    }
  }, [isActive, hasGithubRemote])

  // Handle thumbnail bar resize
  const handleThumbnailResize = useCallback((delta: number) => {
    setThumbnailSettings(prev => {
      // Note: delta is negative when dragging up (making bar taller)
      const newHeight = Math.min(MAX_THUMBNAIL_HEIGHT, Math.max(MIN_THUMBNAIL_HEIGHT, prev.height - delta))
      const updated = { ...prev, height: newHeight }
      saveThumbnailSettings(updated)
      return updated
    })
  }, [])

  // Toggle thumbnail bar collapse
  const handleThumbnailCollapse = useCallback(() => {
    setThumbnailSettings(prev => {
      const updated = { ...prev, collapsed: !prev.collapsed }
      saveThumbnailSettings(updated)
      return updated
    })
    // Trigger resize so terminals/xterm can refit after layout change
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'))
    })
  }, [])

  // Reset thumbnail bar to default height
  const handleThumbnailResetHeight = useCallback(() => {
    setThumbnailSettings(prev => {
      const updated = { ...prev, height: DEFAULT_THUMBNAIL_HEIGHT }
      saveThumbnailSettings(updated)
      return updated
    })
  }, [])

  // Track pre-maximize thumbnail collapsed state for restore
  const preMaximizeThumbnailCollapsed = useRef<boolean | null>(null)

  // Listen for maximize-toggle to collapse/restore thumbnail bar
  useEffect(() => {
    if (!isActive) return
    const handler = (e: Event) => {
      const maximized = (e as CustomEvent).detail?.maximized
      setThumbnailSettings(prev => {
        let updated: ThumbnailSettings
        if (maximized) {
          // Save current state before collapsing
          preMaximizeThumbnailCollapsed.current = prev.collapsed
          updated = { ...prev, collapsed: true }
        } else {
          // Restore pre-maximize state
          const wasCollapsed = preMaximizeThumbnailCollapsed.current
          preMaximizeThumbnailCollapsed.current = null
          updated = { ...prev, collapsed: wasCollapsed ?? false }
        }
        saveThumbnailSettings(updated)
        return updated
      })
    }
    window.addEventListener('maximize-toggle', handler)
    return () => window.removeEventListener('maximize-toggle', handler)
  }, [isActive])

  // Tab context menu (for pin left/right)
  useEffect(() => {
    if (!tabCtxMenu) return
    const close = () => setTabCtxMenu(null)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [tabCtxMenu])

  const handleTabContextMenu = useCallback((e: React.MouseEvent, tab: PinnedContentType) => {
    e.preventDefault()
    e.stopPropagation()
    setTabCtxMenu({ x: e.clientX, y: e.clientY, tab })
  }, [])

  // Split view handlers
  const handleSplitTerminal = useCallback((terminalId: string, side: 'left' | 'right' = 'right') => {
    setSplitSettings(prev => {
      // If already pinned with this terminal on same side, unsplit
      const updated: SplitSettings = (prev.pinned?.type === 'terminal' && prev.pinned?.terminalId === terminalId)
        ? { ...prev, pinned: null }
        : { ...prev, pinned: { type: 'terminal', terminalId, side } }
      saveSplitSettings(updated)
      return updated
    })
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
  }, [])

  const handlePinTab = useCallback((tab: PinnedContentType, side: 'left' | 'right') => {
    setSplitSettings(prev => {
      // If already pinned with same tab, unsplit
      const updated: SplitSettings = (prev.pinned?.type === tab && prev.pinned?.side === side)
        ? { ...prev, pinned: null }
        : { ...prev, pinned: { type: tab, side } }
      saveSplitSettings(updated)
      return updated
    })
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
  }, [])

  const handleUnsplit = useCallback(() => {
    setSplitSettings(prev => {
      const updated: SplitSettings = { ...prev, pinned: null }
      saveSplitSettings(updated)
      return updated
    })
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
  }, [])

  const handleSplitResize = useCallback((delta: number) => {
    setSplitSettings(prev => {
      const container = document.querySelector('.split-container')
      if (!container) return prev
      const containerWidth = container.clientWidth
      const ratioDelta = delta / containerWidth
      const newRatio = Math.min(MAX_SPLIT_RATIO, Math.max(MIN_SPLIT_RATIO, prev.ratio + ratioDelta))
      const updated: SplitSettings = { ...prev, ratio: newRatio }
      saveSplitSettings(updated)
      return updated
    })
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
  }, [])

  const handleSplitResetRatio = useCallback(() => {
    setSplitSettings(prev => {
      const updated: SplitSettings = { ...prev, ratio: DEFAULT_SPLIT_RATIO }
      saveSplitSettings(updated)
      return updated
    })
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
  }, [])

  // Clear split if the pinned terminal was removed
  useEffect(() => {
    if (splitSettings.pinned?.type === 'terminal' && splitSettings.pinned.terminalId
        && !terminals.find(t => t.id === splitSettings.pinned!.terminalId)) {
      handleUnsplit()
    }
  }, [terminals, splitSettings.pinned, handleUnsplit])

  // Clear split if pinned tab is no longer docked to main zone
  useEffect(() => {
    if (splitSettings.pinned && splitSettings.pinned.type !== 'terminal' && dockedPanels
        && !dockedPanels.includes(splitSettings.pinned.type as DockablePanel)) {
      handleUnsplit()
    }
  }, [dockedPanels, splitSettings.pinned, handleUnsplit])

  // Categorize terminals
  const agentTerminal = terminals.find(t => t.agentPreset && t.agentPreset !== 'none')
  const focusedTerminal = terminals.find(t => t.id === focusedTerminalId)
  // T0532: also true on the first render of a workspace becoming active, before the init effect runs
  const awaitingDefaultTerminals = isCreatingDefaults || (isActive && !initializedWorkspaces.has(workspace.id))

  // Initialize terminals when workspace becomes active
  // If terminals were restored from a saved profile, start their PTY/agent processes
  // If no terminals exist, create default ones from settings
  useEffect(() => {
    if (!isActive || initializedWorkspaces.has(workspace.id)) return
    initializedWorkspaces.add(workspace.id)
    // T0532: until the default terminals exist (or creating them failed) the terminal tab shows
    // an opaque placeholder, not the empty state with its "add terminal" button.
    const createsDefaults = terminals.length === 0
    if (createsDefaults) {
      creatingDefaultTerminals.add(workspace.id)
      setIsCreatingDefaults(true)
    }

    const initTerminals = async () => {
      const dlog = (...args: unknown[]) => window.electronAPI?.debug?.log(...args)
      const htmlT0 = (window as unknown as { __t0?: number }).__t0 || Date.now()
      dlog(`[startup] initTerminals start: +${Date.now() - htmlT0}ms from HTML`)
      const t0 = performance.now()
      const settings = settingsStore.getSettings()
      const shell = await getShellFromSettings()
      dlog(`[init] getShellFromSettings: ${(performance.now() - t0).toFixed(0)}ms`)
      const customEnv = mergeEnvVars(settings.globalEnvVars, workspace.envVars)

      if (terminals.length > 0) {
        // Restored terminals: start PTY processes for non-integrated terminals
        // Integrated agent terminals (Claude SDK) will be started by ClaudeAgentPanel on mount
        for (const terminal of terminals) {
          if (isIntegrated(terminal.agentPreset || '')) continue
          // claude-cli presets use startClaudeCliPty for bundled CLI + env setup
          if (isClaudeCli(terminal.agentPreset || '')) {
            startClaudeCliPty(terminal.id, terminal.cwd || workspace.folderPath, isWorktreeAgent(terminal.agentPreset || ''))
            continue
          }
          // T0403: created:false = the PTY survived (reload / remote reconnect) → its output
          // is replayed into the view and the agent launch command is not typed again.
          const agentPreset = terminal.agentPreset
          const createOpts = {
            id: terminal.id,
            cwd: terminal.cwd || workspace.folderPath,
            type: 'terminal' as const,
            agentPreset,
            shell,
            customEnv,
            workspaceId: workspace.id,  // T0176: BAT_WORKSPACE_ID env injection
            ...panelWorkerCreateFields(terminal), // BUG-245 / T1007: main decides a panel Worker's role again
          }
          if (!agentPreset || agentPreset === 'none') {
            void createPtyWithReplay(createOpts, restorePtyApi)
            continue
          }
          // Auto-run agent command for non-Claude terminal-driven agents
          // BUG-231 / T0951: input typed before the launch command waits for it (`holdInputUntilLaunch`)
          createPtyThenLaunch({ ...createOpts, holdInputUntilLaunch: true }, () => {
            const extraArgs = workspaceStore.getEffectiveAgentArgs(workspace.id, agentPreset)
            const appendArgs = (base: string) => extraArgs ? `${base} ${extraArgs}` : base
            window.electronAPI.agent?.buildLaunchCommand(agentPreset, undefined, extraArgs).then((cmd: string | null) =>
              cmd ? withBatMcpLaunchArgs(cmd, agentPreset, shell, extraArgs, terminal.id) : cmd, // T0584 / T0590
            ).then((cmd: string | null) => {
              if (cmd) {
                noticeCodexDaemonRef.current(cmd)
                sendLaunchCommand(terminal.id, withAgyTowerLaunchPrompt(terminal.id, agentPreset, appendArgs(cmd), extraArgs, shell) + '\r')
              } else if (settings.agentAutoCommand) {
                const preset = getAgentPreset(agentPreset)
                if (preset?.command) {
                  const cmd = preset.command
                  sendLaunchCommand(terminal.id, withAgyTowerLaunchPrompt(terminal.id, agentPreset, appendArgs(cmd), extraArgs, shell) + '\r')
                } else releaseLaunchHold(terminal.id)
              } else releaseLaunchHold(terminal.id)
            }).catch(() => {
              if (settings.agentAutoCommand) {
                const preset = getAgentPreset(agentPreset)
                if (preset?.command) {
                  const cmd = preset.command
                  sendLaunchCommand(terminal.id, withAgyTowerLaunchPrompt(terminal.id, agentPreset, appendArgs(cmd), extraArgs, shell) + '\r')
                  return
                }
              }
              releaseLaunchHold(terminal.id)
            })
          }, restorePtyApi).then((result) => {
            if (!result.created) dlog(`[T0403] restore ${agentPreset} terminal=${terminal.id}: PTY already running, launch command skipped`)
          })
        }
      } else {
        // No terminals: create defaults from settings
        const terminalCount = settings.defaultTerminalCount || 1
        const createAgentTerminal = settings.createDefaultAgentTerminal === true
        const defaultAgent = createAgentTerminal
          ? workspaceStore.getEffectiveDefaultAgent(workspace.id).agent
          : 'none'

        if (createAgentTerminal) {
          const agentTerminal = workspaceStore.addTerminal(workspace.id, defaultAgent as AgentPresetId)
          if (isClaudeCli(defaultAgent)) {
            startClaudeCliPty(agentTerminal.id, workspace.folderPath, isWorktreeAgent(defaultAgent))
          } else if (!isIntegrated(defaultAgent)) {
            void createPtyWithReplay({
              id: agentTerminal.id,
              cwd: workspace.folderPath,
              type: 'terminal',
              agentPreset: defaultAgent as AgentPresetId,
              shell,
              customEnv,
              workspaceId: workspace.id,  // T0176: BAT_WORKSPACE_ID env injection
              // BUG-231 / T0951: a launch command follows — input typed before it waits for it
              ...(settings.agentAutoCommand ? { holdInputUntilLaunch: true } : {}),
            })
            if (settings.agentAutoCommand) {
              const defExtraArgs = workspaceStore.getEffectiveAgentArgs(workspace.id, defaultAgent)
              const defAppendArgs = (base: string) => defExtraArgs ? `${base} ${defExtraArgs}` : base
              window.electronAPI.agent?.buildLaunchCommand(defaultAgent, undefined, defExtraArgs).then((cmd: string | null) =>
                cmd ? withBatMcpLaunchArgs(cmd, defaultAgent, shell, defExtraArgs, agentTerminal.id) : cmd, // T0584 / T0590
              ).then((cmd: string | null) => {
                if (cmd) {
                  noticeCodexDaemonRef.current(cmd)
                  sendLaunchCommand(agentTerminal.id, defAppendArgs(cmd) + '\r')
                } else {
                  const preset = getAgentPreset(defaultAgent)
                  if (preset?.command) {
                    const cmd = preset.command
                    sendLaunchCommand(agentTerminal.id, defAppendArgs(cmd) + '\r')
                  } else releaseLaunchHold(agentTerminal.id)
                }
              }).catch(() => {
                const preset = getAgentPreset(defaultAgent)
                if (preset?.command) {
                  const cmd = preset.command
                  sendLaunchCommand(agentTerminal.id, defAppendArgs(cmd) + '\r')
                } else releaseLaunchHold(agentTerminal.id)
              })
            }
          }
        }

        for (let i = 0; i < terminalCount; i++) {
          const terminal = workspaceStore.addTerminal(workspace.id)
          void createPtyWithReplay({
            id: terminal.id,
            cwd: workspace.folderPath,
            type: 'terminal',
            shell,
            customEnv,
            workspaceId: workspace.id  // T0176: BAT_WORKSPACE_ID env injection
          })
        }
        // Persist newly created default terminals
        workspaceStore.save()
      }
      dlog(`[init] initTerminals total: ${(performance.now() - t0).toFixed(0)}ms, terminals=${terminals.length}`)
      dlog(`[startup] initTerminals done: +${Date.now() - htmlT0}ms from HTML`)
    }
    // T0443: the shell lookup (settings:get-shell-path) is the first proxied call and
    // runs before any terminal is touched; refused → run init once more on connect.
    void retryOnceWhenRemoteConnected(initTerminals, window.electronAPI.remote).catch((err: unknown) => {
      window.electronAPI?.debug?.log(`[init] initTerminals failed for workspace ${workspace.id}: ${err instanceof Error ? err.message : String(err)}`)
    }).finally(() => {
      if (!createsDefaults) return
      creatingDefaultTerminals.delete(workspace.id)
      setIsCreatingDefaults(false)
    })
  }, [isActive, workspace.id, terminals.length, workspace.defaultAgent, workspace.folderPath, workspace.envVars])

  // Set default focus - only for active workspace
  useEffect(() => {
    if (isActive && !focusedTerminalId && terminals.length > 0) {
      // Focus the first terminal (agent or regular)
      const firstTerminal = agentTerminal || terminals[0]
      if (firstTerminal) {
        workspaceStore.setFocusedTerminal(firstTerminal.id)
      }
    }
  }, [isActive, focusedTerminalId, terminals, agentTerminal])

  const handleAddTerminal = useCallback(async () => {
    const terminal = workspaceStore.addTerminal(workspace.id)
    const shell = await getShellFromSettings()
    const settings = settingsStore.getSettings()
    const customEnv = mergeEnvVars(settings.globalEnvVars, workspace.envVars)
    void createPtyWithReplay({
      id: terminal.id,
      cwd: workspace.folderPath,
      type: 'terminal',
      shell,
      customEnv,
      workspaceId: workspace.id  // T0176: BAT_WORKSPACE_ID env injection
    })
    // Focus the new terminal
    workspaceStore.setFocusedTerminal(terminal.id)
    workspaceStore.save()
  }, [workspace.id, workspace.folderPath, workspace.envVars])

  const handleAddTerminalWithShell = useCallback(async (shellType: ShellType) => {
    const terminal = workspaceStore.addTerminal(workspace.id)
    const settings = settingsStore.getSettings()
    const shell = await window.electronAPI.settings.getShellPath(shellType)
    const customEnv = mergeEnvVars(settings.globalEnvVars, workspace.envVars)
    void createPtyWithReplay({
      id: terminal.id,
      cwd: workspace.folderPath,
      type: 'terminal',
      shell,
      customEnv,
      workspaceId: workspace.id  // T0176: BAT_WORKSPACE_ID env injection
    })
    workspaceStore.setFocusedTerminal(terminal.id)
    workspaceStore.save()
  }, [workspace.id, workspace.folderPath, workspace.envVars])

  // Execute a Control Tower work order in a new terminal
  const handleExecWorkOrder = useCallback(async (workOrderId: string) => {
    const terminal = workspaceStore.addTerminal(workspace.id)
    const settings = settingsStore.getSettings()
    const runtime = resolveControlTowerAgentRuntime(workspaceStore.getEffectiveDefaultAgent(workspace.id).agent)
    const ctArgs = workspaceStore.getEffectiveAgentArgs(workspace.id, runtime.argsPresetId)
    const customEnv = mergeEnvVars(settings.globalEnvVars, workspace.envVars)
    // BUG-245 / T1007: the host builds the Worker like a helper dispatch and decides its role
    // (an older bat-server: the T0710 / BUG-240 / BUG-242 path, `dispatchControlTowerWorkOrder`)
    const outcome = await dispatchControlTowerWorkOrder({
      terminalId: terminal.id,
      runtime,
      action: 'exec',
      workOrderId,
      ctArgs,
      customEnv,
      cwd: workspace.folderPath,
      workspaceId: workspace.id,
      workspaceName: workspace.alias || workspace.name,
    })
    applyPanelDispatchOutcome(terminal.id, outcome)
    workspaceStore.setFocusedTerminal(terminal.id)
    setActiveTab('terminal')
    try { localStorage.setItem(TAB_KEY, 'terminal') } catch { /* ignore */ }
    workspaceStore.save()
  }, [workspace.id, workspace.folderPath, workspace.envVars, workspace.defaultAgent, workspace.alias, workspace.name])

  // Remedial close a Control Tower work order (ct-done) in a new terminal
  const handleDoneWorkOrder = useCallback(async (workOrderId: string) => {
    const terminal = workspaceStore.addTerminal(workspace.id)
    const settings = settingsStore.getSettings()
    const runtime = resolveControlTowerAgentRuntime(workspaceStore.getEffectiveDefaultAgent(workspace.id).agent)
    const ctArgs = workspaceStore.getEffectiveAgentArgs(workspace.id, runtime.argsPresetId)
    const customEnv = mergeEnvVars(settings.globalEnvVars, workspace.envVars)
    // BUG-245 / T1007: the host builds the Worker like a helper dispatch and decides its role
    // (an older bat-server: the T0710 / BUG-240 / BUG-242 path, `dispatchControlTowerWorkOrder`)
    const outcome = await dispatchControlTowerWorkOrder({
      terminalId: terminal.id,
      runtime,
      action: 'done',
      workOrderId,
      ctArgs,
      customEnv,
      cwd: workspace.folderPath,
      workspaceId: workspace.id,
      workspaceName: workspace.alias || workspace.name,
    })
    applyPanelDispatchOutcome(terminal.id, outcome)
    workspaceStore.setFocusedTerminal(terminal.id)
    setActiveTab('terminal')
    try { localStorage.setItem(TAB_KEY, 'terminal') } catch { /* ignore */ }
    workspaceStore.save()
  }, [workspace.id, workspace.folderPath, workspace.envVars, workspace.defaultAgent, workspace.alias, workspace.name])

  const handleAddClaudeAgent = useCallback(() => {
    const agentTerminal = workspaceStore.addTerminal(workspace.id, 'claude-code' as AgentPresetId)
    // Claude Agent SDK session will be started by ClaudeAgentPanel on mount
    workspaceStore.setFocusedTerminal(agentTerminal.id)
    workspaceStore.save()
  }, [workspace.id])

  const handleAddClaudeWorktree = useCallback(() => {
    const agentTerminal = workspaceStore.addTerminal(workspace.id, 'claude-code-worktree' as AgentPresetId)
    workspaceStore.setFocusedTerminal(agentTerminal.id)
    workspaceStore.save()
  }, [workspace.id])

  /**
   * Create a claude-cli PTY terminal with bundled CLI, CLAUDE_CODE_NO_FLICKER, and optional worktree.
   * PLAN-055 B1 / T0766: `resume` (a tab the Terminal Server recovery interrupted) — `cwd` is the
   * shell's launch cwd (a worktree tab's worktree: 🔴 no second `worktree.create`), and
   * `claudeResumeArgs` (`--resume=<id>` / `--resume` / none for custom args that choose the session)
   * goes after BAT's args, before the custom args. Returns that decision (null without `resume`).
   */
  const startClaudeCliPty = useCallback(async (terminalId: string, cwd: string, isWorktree: boolean, resume?: { sessionId: string | null }): Promise<ClaudeResumeArgsDecision | null> => {
    const settings = settingsStore.getSettings()
    const shell = await getShellFromSettings()
    const customEnv = mergeEnvVars(settings.globalEnvVars, workspace.envVars)
    const cliPath = await window.electronAPI.claude.getCliPath()

    // Set up worktree if needed
    let effectiveCwd = cwd
    if (isWorktree && !resume) {
      const wtResult = await window.electronAPI.worktree.create(terminalId, cwd)
      if (wtResult.success && wtResult.worktreePath) {
        effectiveCwd = wtResult.worktreePath
        workspaceStore.setTerminalWorktreeInfo(terminalId, wtResult.worktreePath, wtResult.branchName)
      }
    }

    // Build CLI command using bundled CLI
    // BUG-051: cliPath 已為 native binary(bin/claude.exe),直接執行即可。
    // 加 'node' prefix 會讓 Node.js v25 拋 ERR_UNKNOWN_FILE_EXTENSION(.exe 非 .js/.mjs)。
    // 不 hardcode --continue / --dangerously-skip-permissions，使用者如需可從 Settings → agent custom args 自行加入。
    const presetId = isWorktree ? 'claude-cli-worktree' : 'claude-cli'
    const customArgs = workspaceStore.getEffectiveAgentArgs(workspace.id, presetId)
    // T0584: the `bat` MCP server right after the CLI path, before the custom args
    // T0641: + the session name `<ws> · <short id>` (claude `--name=`, shown by ListAgents)
    // T0644: `<ws> · Tower` for a tab opened as Tower — read from the store, so ⏻ restart / reopen keep it
    const launchRole = workspaceStore.getState().terminals.find(t => t.id === terminalId)?.launchRole
    const sessionName = (launchRole === 'tower'
      ? claudeSessionName({ role: 'tower', workspaceName: sessionWorkspaceNameRef.current })
      : claudeSessionName({ role: 'tab', workspaceName: sessionWorkspaceNameRef.current, terminalId })) ?? undefined
    const cmdParts = [await withBatMcpLaunchArgs(quoteCommandPath(cliPath, detectShellFamily(shell ?? '')), presetId, shell, customArgs, terminalId, sessionName)]
    // T0766: `--resume=<id>` after BAT's args (`=` form, no `--fork-session`)
    const resumeDecision = resume ? claudeResumeArgs(resume.sessionId, customArgs) : null
    if (resumeDecision?.arg) cmdParts.push(resumeDecision.arg)
    if (customArgs) {
      cmdParts.push(customArgs)
    }
    // T0944 / D421: a tower tab's new claude session starts with `/control-tower` as its prompt — the
    // last argument, after the custom args (as the helper dispatch places its prompt); none on resume
    const towerPrompt = towerLaunchPrompt({ launchRole, resume: Boolean(resume), customArgs, shellFamily: detectShellFamily(shell ?? '') })
    if (towerPrompt.arg) cmdParts.push(towerPrompt.arg)
    // T0946 / BUG-228: Git Bash (MSYS) would turn `/control-tower` into a Windows path — exclude that
    // one argument from conversion with an assignment in front of this command only (other shells: none)
    const towerCommandPrefix = towerLaunchCommandPrefix(towerPrompt, shell)
    if (towerCommandPrefix) cmdParts.unshift(towerCommandPrefix)
    if (launchRole === 'tower') {
      window.electronAPI?.debug?.log(`[T0944] tower tab terminal=${terminalId}: launch prompt ${towerPrompt.arg ? 'added' : 'skipped'} (${towerPrompt.reason})`)
      if (towerCommandPrefix) window.electronAPI?.debug?.log(`[T0946] tower tab terminal=${terminalId}: Git Bash (MSYS) argument conversion excluded for the launch prompt`)
    }
    const cmd = cmdParts.join(' ')

    // T0403: a restored tab whose PTY survived (reload / remote reconnect) still runs claude;
    // typing the CLI path again would land in claude's prompt — launch only into a new shell.
    const result = await createPtyThenLaunch({
      id: terminalId,
      cwd: effectiveCwd,
      type: 'terminal',
      agentPreset: isWorktree ? 'claude-cli-worktree' as AgentPresetId : 'claude-cli' as AgentPresetId,
      shell,
      customEnv: {
        ...customEnv,
        CLAUDE_CODE_NO_FLICKER: '1',
      },
      workspaceId: workspace.id,  // T0176: BAT_WORKSPACE_ID env injection
      holdInputUntilLaunch: true, // BUG-231 / T0951: input typed before the launch command follows it
    }, () => {
      sendLaunchCommand(terminalId, cmd + '\r')
    })
    if (!result.created) {
      window.electronAPI?.debug?.log(`[T0403] claude-cli terminal=${terminalId}: PTY already running, launch command skipped`)
    }
    return resumeDecision
  }, [workspace.folderPath, workspace.envVars])

  // PLAN-055 B2 / T0767: resume an interrupted codex-cli tab — ⏻ (`restartOrCreatePty`: kill + a new
  // shell in `cwd`, the snapshot's) and, in the new shell, the launch command the way ⏻ builds it
  // (`buildLaunchCommand` + `withBatMcpLaunchArgs`: BAT MCP `-c` or `--no-daemon`) with `resume` before
  // the custom args (`codexResumeCommand`). No prompt (P-2).
  const resumeCodexCliTab = useCallback(async (terminalId: string, cwd: string): Promise<ResumeInterruptedAgentResult> => {
    const shell = await getShellFromSettings()
    const outcome = await restartOrCreatePty({
      id: terminalId,
      cwd,
      type: 'terminal',
      agentPreset: 'codex-cli' as AgentPresetId,
      shell,
      customEnv: mergeEnvVars(settingsStore.getSettings().globalEnvVars, workspace.envVars),
      workspaceId: workspace.id,
      holdInputUntilLaunch: true, // BUG-231 / T0951: input typed before the launch command follows it
    })
    if (!outcome.ok) return { ok: false, code: 'PTY_RESTART_FAILED', message: outcome.reason }
    rememberTerminalShell(terminalId, shell)
    if (!outcome.spawned) return { ok: false, code: 'PTY_NOT_SPAWNED' }
    let resumed: ReturnType<typeof codexResumeCommand>
    try {
      const extraArgs = workspaceStore.getEffectiveAgentArgs(workspace.id, 'codex-cli')
      const launchCmd = await window.electronAPI.agent.buildLaunchCommand('codex-cli', undefined, extraArgs)
      if (!launchCmd) { releaseLaunchHold(terminalId); return { ok: false, code: 'BUILD_FAILED' } } // T0951: no command — the held input as it is
      const launchWithBatArgs = await withBatMcpLaunchArgs(launchCmd, 'codex-cli', shell, extraArgs, terminalId, undefined, { resume: true }) // T0584 / T0590 / T0651; T1060: no -m on a resume
      resumed = codexResumeCommand(launchWithBatArgs, extraArgs)
    } catch (err) {
      releaseLaunchHold(terminalId) // T0951
      throw err
    }
    const { command, decision } = resumed
    noticeCodexDaemonRef.current(command)
    sendLaunchCommand(terminalId, command + '\r')
    void window.electronAPI.terminalServer.dismissInterruptedAgent(terminalId).catch(() => false)
    return { ok: true, mode: decision.mode, ...(decision.reason ? { reason: decision.reason } : {}) }
  }, [workspace.id, workspace.envVars])

  // PLAN-055 B1 / T0766: resume a claude-cli tab of this workspace the Terminal Server recovery
  // interrupted — like ⏻ (kill, then a new PTY with the launch command) plus `--resume`, in the
  // rebuilt shell's cwd (main's snapshot), never a new worktree.
  // PLAN-055 B2 / T0767: a codex-cli tab — ⏻'s path (`restartOrCreatePty` in the snapshot's cwd, then
  // the launch command with BAT's args) plus codex's `resume` picker (filtered by that cwd) before the
  // custom args; never `--last`, no session id (D211 P-4 a).
  useEffect(() => registerTabResumeHandler(workspace.id, async (agent) => {
    const terminal = workspaceStore.getState().terminals.find(tm => tm.id === agent.terminalId)
    if (terminal?.agentPreset === 'codex-cli') return resumeCodexCliTab(terminal.id, agent.cwd || terminal.cwd || workspace.folderPath)
    if (!terminal || !terminal.agentPreset || !isClaudeCli(terminal.agentPreset)) return { ok: false, code: 'NOT_RESUMABLE_TAB' }
    await resetLeftoverMouseTracking(terminal.id, 'before-new-pty') // BUG-229 / T0947
    await window.electronAPI.pty.kill(terminal.id)
    const decision = await startClaudeCliPty(
      terminal.id,
      agent.cwd || terminal.worktreePath || terminal.cwd || workspace.folderPath,
      isWorktreeAgent(terminal.agentPreset),
      { sessionId: agent.claudeSessionId },
    )
    void window.electronAPI.terminalServer.dismissInterruptedAgent(terminal.id).catch(() => false)
    const mode = decision?.mode ?? 'picker'
    return { ok: true, mode, ...(decision?.reason ? { reason: decision.reason } : {}) }
  }), [workspace.id, workspace.folderPath, startClaudeCliPty, resumeCodexCliTab])

  const handleAddClaudeCli = useCallback(async () => {
    const terminal = workspaceStore.addTerminal(workspace.id, 'claude-cli' as AgentPresetId)
    workspaceStore.setFocusedTerminal(terminal.id)
    workspaceStore.save()
    await startClaudeCliPty(terminal.id, workspace.folderPath, false)
  }, [workspace.id, workspace.folderPath, startClaudeCliPty])

  // PLAN-050 / T0644: "Open Claude as Tower" — always claude-cli, named `<ws> · Tower`. No
  // `terminal:set-role` (CT declares the role itself), nothing typed after the launch command.
  // T0944: the launch command itself carries `/control-tower` (`towerLaunchPrompt` in startClaudeCliPty).
  const handleAddClaudeCliAsTower = useCallback(async () => {
    const terminal = workspaceStore.addTerminal(workspace.id, 'claude-cli' as AgentPresetId, { launchRole: 'tower' })
    // T0562: a BAT title (the one `--set-role tower` would give), so the user's rename still wins
    workspaceStore.setAutoTitle(terminal.id, towerTerminalTitle({ agentPreset: 'claude-cli' }))
    workspaceStore.setFocusedTerminal(terminal.id)
    workspaceStore.save()
    await startClaudeCliPty(terminal.id, workspace.folderPath, false)
  }, [workspace.id, workspace.folderPath, startClaudeCliPty])

  const handleAddClaudeCliWorktree = useCallback(async () => {
    const terminal = workspaceStore.addTerminal(workspace.id, 'claude-cli-worktree' as AgentPresetId)
    workspaceStore.setFocusedTerminal(terminal.id)
    workspaceStore.save()
    await startClaudeCliPty(terminal.id, workspace.folderPath, true)
  }, [workspace.id, workspace.folderPath, startClaudeCliPty])

  // T0402: Claude panel "not logged in" guide → plain terminal tab in this window (a remote
  // window's PTY is on the remote host) with `<cli> auth login` typed in, not submitted.
  useEffect(() => {
    const handleOpenLoginTerminal = (e: Event) => {
      const detail = (e as CustomEvent<ClaudeOpenLoginTerminalDetail>).detail
      if (detail?.workspaceId !== workspace.id) return
      const settings = settingsStore.getSettings()
      const customEnv = mergeEnvVars(settings.globalEnvVars, workspace.envVars)
      void openClaudeLoginTerminal({
        addTerminal: () => {
          const terminal = workspaceStore.addTerminal(workspace.id)
          workspaceStore.setFocusedTerminal(terminal.id)
          workspaceStore.save()
          return terminal.id
        },
        getShell: getShellFromSettings,
        getCliPath: () => window.electronAPI.claude.getCliPath(),
        createShell: (terminalId, shell, launch, launchHold) => createPtyThenLaunch({
          id: terminalId,
          cwd: workspace.folderPath,
          type: 'terminal',
          shell,
          customEnv,
          workspaceId: workspace.id,  // T0176: BAT_WORKSPACE_ID env injection
          ...launchHold,  // BUG-232 / T0956: the input waits for the typed command (claude-login-guide.ts)
        }, launch),
        write: (terminalId, data) => window.electronAPI.pty.write(terminalId, data),
        sendLaunchCommand,
      }).then(({ terminalId, command }) => {
        window.electronAPI?.debug?.log(`[T0402] login terminal=${terminalId} typed: ${command}`)
      }).catch(err => {
        window.electronAPI?.debug?.log(`[T0402] login terminal failed: ${err instanceof Error ? err.message : String(err)}`)
      })
    }
    window.addEventListener(CLAUDE_OPEN_LOGIN_TERMINAL_EVENT, handleOpenLoginTerminal)
    return () => window.removeEventListener(CLAUDE_OPEN_LOGIN_TERMINAL_EVENT, handleOpenLoginTerminal)
  }, [workspace.id, workspace.folderPath, workspace.envVars])

  /**
   * Unified handler — routes through the agent registry to add any agent type.
   * PLAN-071 P4 / T0993: `options.launchRole: 'tower'` ("Open Antigravity as Tower", `antigravity-cli` only)
   * records the tab's role (persisted, ⏻ / restore keep it) and gives it the Tower title; its launch command
   * gets `-i "/control-tower"` (`withAgyTowerLaunchPrompt`). No `--set-role` (CT declares it), no `--name`.
   */
  const handleAddAgent = useCallback(async (definitionId: string, options?: { launchRole?: 'tower' }) => {
    const preset = definitionId as AgentPresetId
    const asTower = options?.launchRole === 'tower' && definitionId === 'antigravity-cli'
    const terminal = workspaceStore.addTerminal(workspace.id, preset, asTower ? { launchRole: 'tower' } : undefined)

    // T0562 / T0993: a BAT title (the one `--set-role tower` would give), so the user's rename still wins
    if (asTower) {
      workspaceStore.setAutoTitle(terminal.id, towerTerminalTitle({ agentPreset: preset }))
    } else if (terminal.title === 'New Terminal') {
      // Update title from registry definition if not set by preset
      const def = agentDefinitions.find(d => d.id === definitionId)
      if (def) {
        workspaceStore.setAutoTitle(terminal.id, def.name)
      }
    }

    workspaceStore.setFocusedTerminal(terminal.id)
    workspaceStore.save()

    // Integrated (Claude SDK) agents are handled by ClaudeAgentPanel on mount
    if (isIntegrated(definitionId)) return

    // Claude CLI gets special handling with bundled CLI path
    if (isClaudeCli(definitionId)) {
      await startClaudeCliPty(terminal.id, workspace.folderPath, isWorktreeAgent(definitionId))
      return
    }

    // All other agents: create a PTY and auto-run the command
    const shell = await getShellFromSettings()
    const settings = settingsStore.getSettings()
    const customEnv = mergeEnvVars(settings.globalEnvVars, workspace.envVars)

    void createPtyWithReplay({
      id: terminal.id,
      cwd: workspace.folderPath,
      type: 'terminal',
      agentPreset: preset,
      shell,
      customEnv,
      workspaceId: workspace.id,  // T0176: BAT_WORKSPACE_ID env injection
      holdInputUntilLaunch: true, // BUG-231 / T0951: input typed before the launch command follows it
    })

    // Auto-run agent command
    const addExtraArgs = workspaceStore.getEffectiveAgentArgs(workspace.id, definitionId)
    const addAppendArgs = (base: string) => addExtraArgs ? `${base} ${addExtraArgs}` : base
    try {
      const launchCmd = await window.electronAPI.agent.buildLaunchCommand(definitionId, undefined, addExtraArgs)
        .then(cmd => cmd ? withBatMcpLaunchArgs(cmd, definitionId, shell, addExtraArgs, terminal.id) : cmd) // T0584 / T0590
      if (launchCmd) {
        noticeCodexDaemonRef.current(launchCmd)
        sendLaunchCommand(terminal.id, withAgyTowerLaunchPrompt(terminal.id, preset, addAppendArgs(launchCmd), addExtraArgs, shell) + '\r')
        return
      }
    } catch { /* fallback below */ }

    // Fallback to preset command
    if (settings.agentAutoCommand) {
      const agentPreset = getAgentPreset(definitionId)
      if (agentPreset?.command) {
        const cmd = agentPreset.command
        sendLaunchCommand(terminal.id, withAgyTowerLaunchPrompt(terminal.id, preset, addAppendArgs(cmd), addExtraArgs, shell) + '\r')
        return
      }
    }
    releaseLaunchHold(terminal.id) // T0951: no command after all — the held input as it is
  }, [workspace.id, workspace.folderPath, workspace.envVars, startClaudeCliPty, agentDefinitions])

  // PLAN-071 P4 / T0993 (D558): "Open Antigravity as Tower" — always an antigravity-cli tab (`launchRole: 'tower'`)
  const handleAddAgyCliAsTower = useCallback(() => {
    void handleAddAgent('antigravity-cli', { launchRole: 'tower' })
  }, [handleAddAgent])

  const isDebugMode = window.electronAPI?.debug?.isDebugMode

  const handleCloseTerminal = useCallback((id: string) => {
    const terminal = terminals.find(t => t.id === id)
    // Show confirm if: agent terminal, alt buffer active (TUI/vim/etc.), or pending action.
    // Rationale: any running process warrants a warning; alt buffer is the most reliable signal.
    const isAgentTerminal = !!(terminal?.agentPreset && terminal.agentPreset !== 'none')
    const shouldWarn = isAgentTerminal || !!terminal?.isAltBuffer || !!terminal?.hasPendingAction
    if (shouldWarn) {
      setShowCloseConfirm(id)
    } else {
      // Shell idle (no process, no alt buffer): close directly (pty.kill → remove → save)
      workspaceStore.closeTerminalNow(id)
    }
  }, [terminals])

  // T0535: the stop / worktree / remove / save steps live in workspaceStore.closeTerminalNow,
  // shared with main's terminal:close-requested (`--close-worker`).
  const handleConfirmClose = useCallback((cleanWorktree = false) => {
    if (showCloseConfirm) {
      workspaceStore.closeTerminalNow(showCloseConfirm, { cleanWorktree })
      setShowCloseConfirm(null)
    }
  }, [showCloseConfirm])

  // T0535: a tab closed elsewhere (`--close-worker`) while its confirm dialog is open.
  useEffect(() => {
    if (showCloseConfirm && !terminals.some(t => t.id === showCloseConfirm)) setShowCloseConfirm(null)
  }, [showCloseConfirm, terminals])

  // PLAN-041 / T0538: a Tower's reported Workers in this workspace (the window showing them) are
  // listed in an in-page confirm first; confirming closes each through closeTerminalNow (no
  // per-tab confirm, worktree kept — same as `--close-worker`).
  const handleCloseReportedWorkers = useCallback((towerId: string) => {
    const ids = reportedWorkersOfTower(terminals, towerId).map(t => t.id)
    if (ids.length > 0) setBatchCloseWorkers({ towerId, ids })
  }, [terminals])

  // T0609 (BUG-153): a listed Worker that starts waiting for the user / its Tower while the confirm
  // is open leaves the list (and is not closed); the attention store re-renders this view.
  useTerminalAttentionVersion()
  const batchCloseList = batchCloseWorkers
    ? reportedWorkersOfTower(terminals, batchCloseWorkers.towerId).filter(t => batchCloseWorkers.ids.includes(t.id))
    : []

  const handleConfirmBatchClose = useCallback(() => {
    if (!batchCloseWorkers) return
    const ids = reportedWorkersOfTower(terminals, batchCloseWorkers.towerId).map(t => t.id).filter(id => batchCloseWorkers.ids.includes(id))
    const skipped = batchCloseWorkers.ids.filter(id => !ids.includes(id) && terminals.some(t => t.id === id))
    window.electronAPI.debug.log(`[T0538] closing reported Workers of tower=${batchCloseWorkers.towerId}: ${ids.join(',') || '(none left)'}${skipped.length > 0 ? ` (T0609: no longer reported, kept: ${skipped.join(',')})` : ''}`)
    for (const id of ids) workspaceStore.closeTerminalNow(id, { cleanWorktree: false })
    setBatchCloseWorkers(null)
  }, [batchCloseWorkers, terminals])

  // T0538: every listed tab closed elsewhere while the confirm is open (T0609: or no longer reported).
  useEffect(() => {
    if (batchCloseWorkers && batchCloseList.length === 0) setBatchCloseWorkers(null)
  }, [batchCloseWorkers, batchCloseList.length])

  const handleRestart = useCallback(async (id: string) => {
    const terminal = terminals.find(t => t.id === id)
    if (terminal) {
      if (terminal.agentPreset && isIntegrated(terminal.agentPreset)) {
        // Stop and restart Claude session
        await window.electronAPI.claude.stopSession(id)
        await window.electronAPI.claude.startSession(id, {
          cwd: terminal.cwd,
          ...(terminal.worktreePath ? { useWorktree: true, worktreePath: terminal.worktreePath, worktreeBranch: terminal.worktreeBranch } : {}),
          agentPreset: terminal.agentPreset,
        })
      } else if (terminal.agentPreset && isClaudeCli(terminal.agentPreset)) {
        // Restart claude-cli PTY with bundled CLI
        await resetLeftoverMouseTracking(id, 'before-new-pty') // BUG-229 / T0947
        await window.electronAPI.pty.kill(id)
        await startClaudeCliPty(id, terminal.cwd || workspace.folderPath, isWorktreeAgent(terminal.agentPreset))
      } else {
        const cwd = await window.electronAPI.pty.getCwd(id) || terminal.cwd
        const shell = await getShellFromSettings()
        // BUG-231 / T0951: a terminal-driven agent's launch command follows — input typed before it waits for it
        const launchesAgent = !!terminal.agentPreset && terminal.agentPreset !== 'none'
        // T0539 (BUG-137): a tab whose process is gone gets a new PTY with the same id, built
        // like a new tab (workspace env / workspaceId / agentPreset).
        const outcome = await restartOrCreatePty({
          id,
          cwd: cwd || workspace.folderPath,
          type: 'terminal',
          agentPreset: terminal.agentPreset,
          shell,
          customEnv: mergeEnvVars(settingsStore.getSettings().globalEnvVars, workspace.envVars),
          workspaceId: workspace.id,
          ...(launchesAgent ? { holdInputUntilLaunch: true } : {}),
          ...panelWorkerCreateFields(terminal), // BUG-245 / T1007: a new PTY of a panel Worker tab
        })
        window.electronAPI.debug.log(`[BUG-137] restart terminal=${id} via=${outcome.via} ok=${outcome.ok}${outcome.ok ? ` spawned=${outcome.spawned}` : ` reason=${outcome.reason}`}`)
        if (!outcome.ok) {
          if (!outcome.limited) showPtyNotice(id, t('terminal.restartFailedNotice', { reason: outcome.reason }))
          return
        }
        rememberTerminalShell(id, shell)
        workspaceStore.updateTerminalCwd(id, cwd)

        // Re-run agent command on restart for terminal-driven agents
        if (outcome.spawned && terminal.agentPreset && terminal.agentPreset !== 'none') {
          const restartExtraArgs = workspaceStore.getEffectiveAgentArgs(workspace.id, terminal.agentPreset)
          const restartAppendArgs = (base: string) => restartExtraArgs ? `${base} ${restartExtraArgs}` : base
          try {
            const launchCmd = await window.electronAPI.agent.buildLaunchCommand(terminal.agentPreset, undefined, restartExtraArgs)
              .then(cmd => cmd ? withBatMcpLaunchArgs(cmd, terminal.agentPreset, shell, restartExtraArgs, id) : cmd) // T0584 / T0590
            if (launchCmd) {
              noticeCodexDaemonRef.current(launchCmd)
              sendLaunchCommand(id, withAgyTowerLaunchPrompt(id, terminal.agentPreset, restartAppendArgs(launchCmd), restartExtraArgs, shell) + '\r')
              return
            }
          } catch { /* ignore */ }
          releaseLaunchHold(id) // T0951: no command after all — the held input as it is
        }
      }
    }
  }, [terminals, workspace.id, workspace.folderPath, workspace.envVars, t])

  const handleFocus = useCallback((id: string) => {
    workspaceStore.setFocusedTerminal(id)
    // Switch back to terminal tab when clicking a terminal thumbnail
    if (activeTab !== 'terminal') {
      handleTabChange('terminal')
    }
  }, [activeTab, handleTabChange])

  const handleReorderTerminals = useCallback((orderedIds: string[]) => {
    workspaceStore.reorderTerminals(orderedIds)
  }, [])

  // Supervisor role management
  const handleSetSupervisor = useCallback((terminalId: string) => {
    workspaceStore.setSupervisor(terminalId, workspace.id)
  }, [workspace.id])

  const handleClearSupervisor = useCallback(() => {
    workspaceStore.clearSupervisor(workspace.id)
  }, [workspace.id])

  const handleSendToWorker = useCallback((targetId: string, text: string) => {
    window.electronAPI.supervisor.sendToWorker(targetId, text + '\r')
  }, [])

  // Determine what to show
  // mainTerminal: the currently focused or first available terminal
  const mainTerminal = focusedTerminal || agentTerminal || terminals[0]

  // Split view computed state
  const pinned = splitSettings.pinned
  const isSplit = pinned !== null
  // If pinned is a terminal that no longer exists or is the same as focused, the cleanup effect handles it

  // Send content to the active Claude agent session
  const handleSendToClaude = useCallback(async (content: string) => {
    if (!agentTerminal) return false
    await window.electronAPI.claude.sendMessage(agentTerminal.id, content)
    handleTabChange('terminal')
    workspaceStore.setFocusedTerminal(agentTerminal.id)
    return true
  }, [agentTerminal, handleTabChange])

  // Snippet panel handlers — paste to focused terminal / send to agent
  const handleSnippetPasteToTerminal = useCallback((content: string) => {
    const termId = focusedTerminalId || terminals[0]?.id
    if (termId) {
      window.electronAPI.pty.write(termId, content)
    }
  }, [focusedTerminalId, terminals])

  const handleSnippetSendToAgent = useCallback((content: string) => {
    if (agentTerminal) {
      window.electronAPI.claude.sendMessage(agentTerminal.id, content)
    }
  }, [agentTerminal])

  // Show all terminals in thumbnail bar (clicking switches focus)
  const thumbnailTerminals = terminals

  // Render content for a given tab type (used by both main and pinned panes)
  const renderTabContent = useCallback((tab: PinnedContentType, specificTerminalId?: string) => {
    switch (tab) {
      case 'terminal': {
        if (specificTerminalId) {
          // Render a specific terminal (for pinned terminal)
          const term = terminals.find(t => t.id === specificTerminalId)
          if (!term) return null
          return (
            <div className="terminals-container">
              <div className="terminal-wrapper active">
                <MainPanel
                  terminal={term}
                  isActive={isActive && activeTab === 'terminal'}
                  onClose={handleCloseTerminal}
                  onRestart={handleRestart}
                  isRemoteConnected={isRemoteConnected}
                  workspaceId={workspace.id}
                />
              </div>
            </div>
          )
        }
        // Render all terminals with focused one visible
        return (
          <div className="terminals-container">
            {terminals.map(terminal => (
              <div
                key={terminal.id}
                className={`terminal-wrapper ${terminal.id === mainTerminal?.id ? 'active' : 'hidden'}`}
              >
                <MainPanel
                  terminal={terminal}
                  isActive={isActive && activeTab === 'terminal' && terminal.id === mainTerminal?.id}
                  onClose={handleCloseTerminal}
                  onRestart={handleRestart}
                  isRemoteConnected={isRemoteConnected}
                  workspaceId={workspace.id}
                />
              </div>
            ))}
            {/* T0532: default terminals still being created — opaque (BUG-134), no empty state yet */}
            {terminals.length === 0 && awaitingDefaultTerminals && (
              <div className="terminals-pending-state" data-testid="terminals-pending-state" />
            )}
            {/* BUG-134 / T0531: a workspace with no terminals shows an opaque empty state */}
            {terminals.length === 0 && !awaitingDefaultTerminals && (
              <div className="terminals-empty-state" data-testid="terminals-empty-state">
                <p>{t('terminal.emptyWorkspace')}</p>
                <button className="btn-primary" onClick={handleAddTerminal}>
                  {t('terminal.addTerminal')}
                </button>
              </div>
            )}
            {mainTerminal?.role === 'supervisor' && activeTab === 'terminal' && (
              <WorkerPanel
                workers={terminals.filter(t => t.id !== mainTerminal.id)}
                onSendToWorker={handleSendToWorker}
                onFocusWorker={handleFocus}
              />
            )}
          </div>
        )
      }
      case 'files':
        return (
          <div className="workspace-tab-content">
            <FileTree rootPath={workspace.folderPath} />
          </div>
        )
      case 'git':
        return (
          <div className="workspace-tab-content">
            <GitPanel
              workspaceFolderPath={workspace.folderPath}
              worktreePaths={terminals
                .filter(t => (t.agentPreset === 'claude-code-worktree' || t.agentPreset === 'codex-agent-worktree') && t.worktreePath)
                .map(t => ({ path: t.worktreePath!, branch: t.worktreeBranch || 'worktree' }))
              }
            />
          </div>
        )
      case 'git-graph':
        return (
          <div className="workspace-tab-content">
            <GitGraphPanel workspaceFolderPath={workspace.folderPath} />
          </div>
        )
      case 'github':
        return hasGithubRemote ? (
          <div className="workspace-tab-content">
            <GitHubPanel workspaceFolderPath={workspace.folderPath} onSendToClaude={handleSendToClaude} onOpenSettings={onOpenSettings} />
          </div>
        ) : null
      case 'snippets':
        return (
          <div className="workspace-tab-content">
            <SnippetSidebar
              isVisible={true}
              collapsed={false}
              workspaceId={workspace.id}
              onPasteToTerminal={handleSnippetPasteToTerminal}
              onSendToAgent={handleSnippetSendToAgent}
            />
          </div>
        )
      case 'skills':
        return (
          <div className="workspace-tab-content">
            <SkillsPanel
              isVisible={true}
              activeCwd={workspace.folderPath}
              activeSessionId={focusedTerminalId}
            />
          </div>
        )
      case 'agents':
        return (
          <div className="workspace-tab-content">
            <AgentsPanel
              isVisible={true}
              activeSessionId={focusedTerminalId}
            />
          </div>
        )
      case 'inbox':
        return (
          <div className="workspace-tab-content">
            <InboxPanel workspaceId={workspace.id} workspaceFolderPath={workspace.folderPath} />
          </div>
        )
      case 'control-tower':
        return (
          <div className="workspace-tab-content">
            <ControlTowerPanel
              isVisible={true}
              workspaceFolderPath={workspace.folderPath}
              workspaceId={workspace.id}
              onExecWorkOrder={handleExecWorkOrder}
              onDoneWorkOrder={handleDoneWorkOrder}
            />
          </div>
        )
      default:
        return null
    }
  }, [terminals, mainTerminal, isActive, activeTab, workspace, hasGithubRemote, handleAddTerminal, awaitingDefaultTerminals,
      handleCloseTerminal, handleRestart, handleSendToWorker, handleFocus, handleSendToClaude,
      handleSnippetPasteToTerminal, handleSnippetSendToAgent, handleExecWorkOrder, handleDoneWorkOrder, focusedTerminalId])

  // Render the active tab content for the main pane
  const renderPaneContent = useCallback((tab: WorkspaceTab) => {
    return renderTabContent(tab)
  }, [renderTabContent])

  // Render the pinned pane content
  const renderPinnedContent = useCallback(() => {
    if (!pinned) return null
    return renderTabContent(pinned.type, pinned.type === 'terminal' ? pinned.terminalId : undefined)
  }, [pinned, renderTabContent])

  return (
    <div className="workspace-view">
      {/* Top tab bar: Terminal + docked-to-main panels — right-click to pin or move */}
      <div className="workspace-tab-bar">
        {(dockedPanels
          ? ['terminal', ...dockedPanels.filter(p => p !== 'github' || hasGithubRemote)] as PinnedContentType[]
          : ['terminal', 'files', 'git', ...(hasGithubRemote ? ['github'] : []), 'snippets', 'skills', 'agents', 'inbox', 'control-tower'] as PinnedContentType[]
        ).map(tab => (
          <button
            key={tab}
            className={`workspace-tab-btn ${activeTab === tab ? 'active' : ''}${pinned?.type === tab ? ' pinned' : ''}`}
            onClick={() => handleTabChange(tab)}
            onContextMenu={(e) => handleTabContextMenu(e, tab)}
          >
            {pinned?.type === tab && <span className="pin-indicator">{pinned.side === 'left' ? '◧' : '◨'}</span>}
            {t(`workspace.${tab}`)}
          </button>
        ))}
        <div className="workspace-tab-spacer" />
        {onOpenWorkspaceSettings && (
          <button
            className="workspace-tab-action"
            onClick={onOpenWorkspaceSettings}
            title={t('workspaceSettings.title')}
            data-testid="open-workspace-settings"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83" />
            </svg>
          </button>
        )}
        {isSplit && (
          <button
            className="workspace-tab-action active"
            onClick={handleUnsplit}
            title={t('workspace.unsplit')}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <line x1="12" y1="3" x2="12" y2="21" />
            </svg>
          </button>
        )}
        {onMaximizeToggle && (
          <button
            className={`workspace-tab-action${isMaximized ? ' active' : ''}`}
            onClick={onMaximizeToggle}
            title={isMaximized ? t('workspace.restoreLayout') : t('workspace.maximizePanel')}
          >
            {isMaximized ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="5" y="5" width="14" height="14" rx="1" />
                <path d="M9 3h6M3 9v6" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" />
              </svg>
            )}
          </button>
        )}
      </div>

      {/* T0377: one-time Codex CLI elevation notice — portaled so hidden workspaces can show it too */}
      {createPortal(<CtToast messages={noticeToasts} onDismiss={dismissNoticeToast} />, document.body)}

      {/* Tab context menu (pin left/right + dock to zone) */}
      {tabCtxMenu && createPortal(
        <div
          ref={tabCtxRef}
          className="context-menu"
          style={tabCtxPos
            ? { position: 'fixed', left: tabCtxPos.x, top: tabCtxPos.y, zIndex: 1000 }
            : { position: 'fixed', left: tabCtxMenu.x, top: tabCtxMenu.y, zIndex: 1000, visibility: 'hidden' as const }
          }
          onClick={e => e.stopPropagation()}
        >
          {pinned?.type === tabCtxMenu.tab ? (
            <button className="context-menu-item" onClick={() => { handleUnsplit(); setTabCtxMenu(null) }}>
              ✕ {t('workspace.unpin')}
            </button>
          ) : (
            <>
              <button className="context-menu-item" onClick={() => { handlePinTab(tabCtxMenu.tab, 'left'); setTabCtxMenu(null) }}>
                ◧ {t('workspace.pinLeft')}
              </button>
              <button className="context-menu-item" onClick={() => { handlePinTab(tabCtxMenu.tab, 'right'); setTabCtxMenu(null) }}>
                ◨ {t('workspace.pinRight')}
              </button>
            </>
          )}
          {tabCtxMenu.tab !== 'terminal' && onDockPanel && (
            <>
              <div className="context-menu-separator" />
              <button className="context-menu-item" onClick={() => { onDockPanel(tabCtxMenu.tab as DockablePanel, 'left'); setTabCtxMenu(null) }}>
                ← {t('workspace.moveToLeft')}
              </button>
              <button className="context-menu-item" onClick={() => { onDockPanel(tabCtxMenu.tab as DockablePanel, 'right'); setTabCtxMenu(null) }}>
                → {t('workspace.moveToRight')}
              </button>
            </>
          )}
        </div>,
        document.body
      )}

      {/* Main content area */}
      <ErrorBoundary>
      <Suspense fallback={<div className="loading-panel" />}>
        {isSplit ? (
          <div className="split-container">
            {/* Primary pane (opposite side of pinned) — lazy mount + CSS hidden */}
            {pinned!.side === 'right' && (
              <div className="split-pane" style={{ flex: `0 0 ${splitSettings.ratio * 100}%` }}>
                {Array.from(mountedTabs).map(tab => (
                  <div key={tab} className={`workspace-tab-panel${activeTab === tab ? ' active' : ''}`}>
                    {renderPaneContent(tab)}
                  </div>
                ))}
              </div>
            )}
            {pinned!.side === 'left' && (
              <div className="split-pane" style={{ flex: `0 0 ${(1 - splitSettings.ratio) * 100}%` }}>
                {renderPinnedContent()}
              </div>
            )}
            <ResizeHandle
              direction="horizontal"
              onResize={handleSplitResize}
              onDoubleClick={handleSplitResetRatio}
            />
            {pinned!.side === 'right' && (
              <div className="split-pane" style={{ flex: 1 }}>
                {renderPinnedContent()}
              </div>
            )}
            {pinned!.side === 'left' && (
              <div className="split-pane" style={{ flex: 1 }}>
                {Array.from(mountedTabs).map(tab => (
                  <div key={tab} className={`workspace-tab-panel${activeTab === tab ? ' active' : ''}`}>
                    {renderPaneContent(tab)}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="workspace-tab-panels">
            {/* Non-split: keep visited tabs mounted, show only active via visibility */}
            {Array.from(mountedTabs).map(tab => (
              <div key={tab} className={`workspace-tab-panel${activeTab === tab ? ' active' : ''}`}>
                {renderPaneContent(tab)}
              </div>
            ))}
          </div>
        )}
      </Suspense>
      </ErrorBoundary>

      {/* Resize handle for thumbnail bar */}
      {!thumbnailSettings.collapsed && (
        <ResizeHandle
          direction="vertical"
          onResize={handleThumbnailResize}
          onDoubleClick={handleThumbnailResetHeight}
        />
      )}

      <ThumbnailBar
        terminals={thumbnailTerminals}
        focusedTerminalId={focusedTerminalId}
        splitTerminalId={pinned?.type === 'terminal' ? pinned.terminalId ?? null : null}
        onFocus={handleFocus}
        onSplitTerminal={handleSplitTerminal}
        onAddTerminal={handleAddTerminal}
        onAddTerminalWithShell={handleAddTerminalWithShell}
        onAddAgent={handleAddAgent}
        agentDefinitions={agentDefinitions.filter(d => d.id !== 'none').filter(d => !d.debug || isDebugMode).filter(d => !isWorktreeAgent(d.id) || (isDebugMode && isGitRepo))}
        unavailableAgents={isRemoteConnected ? remoteUnavailableAgents : undefined}
        onAddClaudeAgent={handleAddClaudeAgent}
        onAddClaudeWorktree={isDebugMode && isGitRepo ? handleAddClaudeWorktree : undefined}
        onAddClaudeCli={handleAddClaudeCli}
        onAddClaudeCliWorktree={isDebugMode && isGitRepo ? handleAddClaudeCliWorktree : undefined}
        onAddClaudeCliAsTower={handleAddClaudeCliAsTower}
        onAddAgyCliAsTower={handleAddAgyCliAsTower}
        onReorder={handleReorderTerminals}
        showAddButton={true}
        height={thumbnailSettings.height}
        collapsed={thumbnailSettings.collapsed}
        onCollapse={handleThumbnailCollapse}
        onSetSupervisor={handleSetSupervisor}
        onClearSupervisor={handleClearSupervisor}
        onCloseWorker={handleCloseTerminal}
        onCloseReportedWorkers={handleCloseReportedWorkers}
        // T1054: middle-click on a thumbnail = ✕ (same confirm rules)
        onCloseTerminal={handleCloseTerminal}
      />

      {showCloseConfirm && (
        <CloseConfirmDialog
          onConfirm={() => handleConfirmClose(false)}
          onCancel={() => setShowCloseConfirm(null)}
          isWorktree={['claude-code-worktree', 'claude-cli-worktree', 'codex-agent-worktree'].includes(terminals.find(t => t.id === showCloseConfirm)?.agentPreset || '')}
          onConfirmAndClean={() => handleConfirmClose(true)}
        />
      )}

      {batchCloseWorkers && batchCloseList.length > 0 && (
        <WorkerBatchCloseDialog
          towerTitle={terminals.find(tm => tm.id === batchCloseWorkers.towerId)?.title ?? batchCloseWorkers.towerId.slice(0, 8)}
          workers={batchCloseList}
          onCancel={() => setBatchCloseWorkers(null)}
          onConfirm={handleConfirmBatchClose}
        />
      )}
    </div>
  )
}

/** T0694: a tab's last output time in this window (`lastActivityTime`, updated on every `pty:output`). */
function storeLastActivity(id: string): number | null | undefined {
  return workspaceStore.getState().terminals.find(tm => tm.id === id)?.lastActivityTime
}

/**
 * PLAN-041 / T0538: the in-page confirm of a Tower's "Close reported Worker tabs (N)" — 🔴 never
 * `window.confirm`. T0694 (D180 d2): a listed tab that printed within `BATCH_CLOSE_RECENT_OUTPUT_MS`
 * is marked "still printing" — a mark only, it stays listed (a Worker that just reported still prints
 * a while). Covers tabs without a turn signal (`blockedDetection: none`). Reads the renderer's own
 * output time from the store (the view's terminal list is refreshed at most every 2 s), every second.
 */
export function WorkerBatchCloseDialog({ towerTitle, workers, onCancel, onConfirm, lastActivityOf = storeLastActivity }: {
  towerTitle: string
  workers: TerminalInstance[]
  onCancel: () => void
  onConfirm: () => void
  /** Tests. Default: the workspace store. */
  lastActivityOf?: (id: string) => number | null | undefined
}) {
  const { t } = useTranslation()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <ModalOverlay className="dialog-overlay" onEscape={onCancel}>
      <div className="dialog worker-batch-close-dialog" role="dialog" onClick={e => e.stopPropagation()}>
        <h3>{t('workerTabs.batchCloseTitle')}</h3>
        <p>{t('workerTabs.batchCloseDesc', { tower: towerTitle })}</p>
        <ul className="worker-batch-close-list">
          {workers.map(tm => {
            const printing = isRecentlyPrinting(lastActivityOf(tm.id), now)
            return (
              <li key={tm.id} data-terminal-id={tm.id} data-still-printing={printing ? 'true' : undefined} title={tm.workerReport?.message}>
                <span className="worker-badge reported">{tm.workorder}</span>
                <span className="worker-batch-close-title">{tm.title}</span>
                {printing && (
                  // not `.worker-badge`: the list's badge is the work order (e2e t0538 / t0609 select it)
                  <span className="worker-batch-close-printing" style={{ flexShrink: 0, whiteSpace: 'nowrap', color: 'var(--text-secondary)' }} title={t('workerTabs.batchCloseStillPrintingTooltip', { seconds: BATCH_CLOSE_RECENT_OUTPUT_MS / 1000 })}>
                    {t('workerTabs.batchCloseStillPrinting')}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
        <div className="dialog-actions">
          <button className="dialog-btn cancel" onClick={onCancel}>
            {t('common.cancel')}
          </button>
          <button className="dialog-btn confirm" data-action="confirm-batch-close" onClick={onConfirm}>
            {t('workerTabs.batchCloseConfirm', { count: workers.length })}
          </button>
        </div>
      </div>
    </ModalOverlay>
  )
}
