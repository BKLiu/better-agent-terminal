import { useState, useRef, useEffect, useCallback, type ReactNode } from 'react'
import { getSubmenuDirection } from '../hooks/useMenuPosition'
import { useTranslation } from 'react-i18next'
import type { TerminalInstance, ShellType } from '../types'
import { SHELL_OPTIONS } from '../types'
import { TerminalThumbnail } from './TerminalThumbnail'
import { getAgentPreset } from '../types/agent-presets'
import type { AgentDefinition } from '../types/agent-runtime'
import { AddMenu, type AddMenuSection } from './common/AddMenu'
import { reportedWorkersOfTower, workersOfTower } from '../stores/workspace-store'
import { useTerminalAttentionVersion } from '../stores/terminal-attention-store'

interface ThumbnailBarProps {
  terminals: TerminalInstance[]
  focusedTerminalId: string | null
  splitTerminalId?: string | null
  onFocus: (id: string) => void
  onSplitTerminal?: (id: string, side?: 'left' | 'right') => void
  onAddTerminal?: () => void
  onAddTerminalWithShell?: (shell: ShellType) => void
  onAddAgent?: (definitionId: string) => void
  /** Agent definitions to show in the add menu (fetched from registry) */
  agentDefinitions?: AgentDefinition[]
  /** T0401: definition id → reason; shown disabled with the reason (e.g. codex in a remote window) */
  unavailableAgents?: Readonly<Record<string, string>>
  // Legacy callbacks — kept for backward compat, remove when fully migrated
  onAddClaudeAgent?: () => void
  onAddClaudeWorktree?: () => void
  onAddClaudeCli?: () => void
  onAddClaudeCliWorktree?: () => void
  /**
   * PLAN-050 / T0644: "Open Claude as Tower" — a claude-cli tab whose claude session is named
   * `<ws> · Tower`. Listed right after Claude CLI (shown disabled when Claude CLI is).
   */
  onAddClaudeCliAsTower?: () => void
  /**
   * PLAN-071 P4 / T0993 (D558): "Open Antigravity as Tower" — an antigravity-cli tab opened as Tower. Listed
   * right after "Open Claude as Tower", without a tag; disabled with the reason when the registry lists
   * Antigravity CLI as unavailable.
   */
  onAddAgyCliAsTower?: () => void
  onReorder?: (orderedIds: string[]) => void
  showAddButton: boolean
  height?: number
  collapsed?: boolean
  onCollapse?: () => void
  onSetSupervisor?: (id: string) => void
  onClearSupervisor?: () => void
  /** PLAN-041 / T0538: Worker tab context menu — "Close this Worker" (same as ✕) */
  onCloseWorker?: (id: string) => void
  /** PLAN-041 / T0538: Tower tab context menu — "Close reported Worker tabs (N)" */
  onCloseReportedWorkers?: (towerId: string) => void
  /** T1054: middle-click on a tab — same as ✕ (same confirm rules) */
  onCloseTerminal?: (id: string) => void
}

export function ThumbnailBar({
  terminals,
  focusedTerminalId,
  splitTerminalId,
  onFocus,
  onSplitTerminal,
  onAddTerminal,
  onAddTerminalWithShell,
  onAddAgent,
  agentDefinitions = [],
  unavailableAgents,
  onAddClaudeAgent,
  onAddClaudeWorktree,
  onAddClaudeCli,
  onAddClaudeCliWorktree,
  onAddClaudeCliAsTower,
  onAddAgyCliAsTower,
  onReorder,
  height,
  collapsed = false,
  onCollapse,
  onSetSupervisor,
  onClearSupervisor,
  onCloseWorker,
  onCloseReportedWorkers,
  onCloseTerminal
}: ThumbnailBarProps) {
  const { t } = useTranslation()
  // Check if these are agent terminals or regular terminals
  const firstTerminal = terminals[0]
  const isAgentList = firstTerminal?.agentPreset && firstTerminal.agentPreset !== 'none'
  const label = isAgentList
    ? (getAgentPreset(firstTerminal.agentPreset!)?.name || 'Agent')
    : t('terminal.terminals')

  // All hooks must be declared before any conditional return (React rules of hooks)
  // T0609: a Worker that starts / stops waiting changes its Tower's reported count
  useTerminalAttentionVersion()
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)
  const [dropPosition, setDropPosition] = useState<'before' | 'after'>('before')
  const [showAddMenu, setShowAddMenu] = useState(false)
  const [shellSubmenu, setShellSubmenu] = useState(false)
  const shellItemRef = useRef<HTMLDivElement>(null)
  const [submenuDir, setSubmenuDir] = useState<'right' | 'left'>('right')
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const addBtnRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  // Platform-filtered shell options (exclude 'auto' — clicking the parent item does that)
  const platform = (window as any).electronAPI?.platform || 'darwin'
  const shellOptions = SHELL_OPTIONS.filter(opt => opt.id !== 'auto' && opt.id !== 'custom' && opt.platforms.includes(platform))

  // Track horizontal scroll overflow
  const updateScrollState = useCallback(() => {
    const el = listRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 0)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
  }, [])

  useEffect(() => {
    const el = listRef.current
    if (!el) return
    updateScrollState()
    el.addEventListener('scroll', updateScrollState, { passive: true })
    const ro = new ResizeObserver(updateScrollState)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', updateScrollState)
      ro.disconnect()
    }
  }, [updateScrollState, terminals.length])

  const scrollList = useCallback((direction: 'left' | 'right') => {
    const el = listRef.current
    if (!el) return
    el.scrollBy({ left: direction === 'left' ? -220 : 220, behavior: 'smooth' })
  }, [])

  const handleDragStart = useCallback((e: React.DragEvent, id: string) => {
    setDraggedId(id)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', id)
    // Make the drag ghost semi-transparent
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = '0.4'
    }
  }, [])

  const handleDragEnd = useCallback((e: React.DragEvent) => {
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = '1'
    }
    setDraggedId(null)
    setDropTargetId(null)
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent, id: string) => {
    // Only handle drags that originated from a thumbnail (not resize handles etc.)
    if (!draggedId || id === draggedId) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'

    // Determine if dropping before or after based on mouse position
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const midY = rect.top + rect.height / 2
    const pos = e.clientY < midY ? 'before' : 'after'

    setDropTargetId(id)
    setDropPosition(pos)
  }, [draggedId])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    // Only clear if leaving the element (not entering a child)
    const related = e.relatedTarget as HTMLElement | null
    if (!related || !(e.currentTarget as HTMLElement).contains(related)) {
      setDropTargetId(null)
    }
  }, [])

  const handleDrop = useCallback((e: React.DragEvent, targetId: string) => {
    e.preventDefault()
    if (!draggedId || draggedId === targetId || !onReorder) return

    const currentOrder = terminals.map(t => t.id)
    const draggedIndex = currentOrder.indexOf(draggedId)
    if (draggedIndex === -1) return

    // Remove dragged item
    currentOrder.splice(draggedIndex, 1)

    // Calculate new index based on drop position
    let newIndex = currentOrder.indexOf(targetId)
    if (dropPosition === 'after') {
      newIndex += 1
    }

    // Insert at new position
    currentOrder.splice(newIndex, 0, draggedId)
    onReorder(currentOrder)

    setDraggedId(null)
    setDropTargetId(null)
  }, [draggedId, dropPosition, terminals, onReorder])

  // Collapsed state - show icon bar
  if (collapsed) {
    return (
      <div
        className="collapsed-bar collapsed-bar-bottom"
        onClick={onCollapse}
        title={t('terminal.expandThumbnails')}
      >
        <div className="collapsed-bar-icon">🖼️</div>
        <span className="collapsed-bar-label">{label}</span>
      </div>
    )
  }

  const style = height ? { height: `${height}px`, flex: 'none' } : undefined

  return (
    <div className="thumbnail-bar" style={style}>
      <div className="thumbnail-bar-header">
        <span>{label}</span>
        <div className="thumbnail-bar-actions">
          {onAddTerminal && (() => {
            const items: ReactNode[] = []
            const useAgentDefinitions = !!onAddAgent && agentDefinitions.length > 0

            // T0644: "Open Claude as Tower", always a claude-cli tab (whatever the workspace's default agent).
            // T0989 / D547: the only item with a tag (「推薦」); disabled with Claude CLI's reason when the registry
            // lists Claude CLI as unavailable (the reason takes the tag's place).
            // T0990 / D550: second in the menu, right after 「終端 ▸」 (T0989 had it first).
            const towerLabel = t('terminal.openClaudeAsTower')
            const towerItem = (unavailableReason?: string): ReactNode => unavailableReason || !onAddClaudeCliAsTower
              ? (
                <div className="thumbnail-add-menu-item disabled" aria-disabled="true" title={unavailableReason}>
                  <span className="thumbnail-add-menu-icon" style={{ color: '#d97706' }}>▶</span>
                  {towerLabel}
                  {unavailableReason && <span className="thumbnail-add-menu-unavailable">{unavailableReason}</span>}
                </div>
              )
              : (
                <div
                  className="thumbnail-add-menu-item"
                  title={t('terminal.openClaudeAsTowerHint')}
                  onClick={() => { onAddClaudeCliAsTower(); setShowAddMenu(false) }}
                >
                  <span className="thumbnail-add-menu-icon" style={{ color: '#d97706' }}>▶</span>
                  {towerLabel}
                  <span className="thumbnail-add-menu-suggested">{t('terminal.addMenuRecommended')}</span>
                </div>
              )

            // T0990 / D550: 「終端 ▸」 is always the first item.
            items.push(
              <div
                ref={shellItemRef}
                className="thumbnail-add-menu-item has-submenu"
                onClick={() => { onAddTerminal(); setShowAddMenu(false); setShellSubmenu(false) }}
                onMouseEnter={() => { setShellSubmenu(true); setSubmenuDir(getSubmenuDirection(shellItemRef.current)) }}
                onMouseLeave={() => setShellSubmenu(false)}
              >
                <span className="thumbnail-add-menu-icon">⌘</span>
                {t('terminal.terminalLabel')}
                <span className="thumbnail-submenu-arrow">{submenuDir === 'left' ? '◂' : '▸'}</span>
                {shellSubmenu && onAddTerminalWithShell && shellOptions.length > 0 && (
                  <div className="thumbnail-add-submenu" style={submenuDir === 'left' ? { left: 'auto', right: '100%' } : undefined}>
                    {shellOptions.map(opt => (
                      <div
                        key={opt.id}
                        className="thumbnail-add-menu-item"
                        onClick={(e) => { e.stopPropagation(); onAddTerminalWithShell(opt.id); setShowAddMenu(false); setShellSubmenu(false) }}
                      >
                        <span className="thumbnail-add-menu-icon">⌘</span>
                        {opt.name}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )

            if (onAddClaudeCliAsTower) {
              const claudeCliListed = useAgentDefinitions && agentDefinitions.some(def => def.id === 'claude-cli')
              items.push(towerItem(claudeCliListed ? unavailableAgents?.['claude-cli'] : undefined))
            }

            // PLAN-071 P4 / T0993 (D558): "Open Antigravity as Tower" right after the Claude Tower item (registry and
            // legacy menus alike), no tag; disabled with Antigravity CLI's reason when the registry lists it unavailable
            if (onAddAgyCliAsTower) {
              const agyListed = useAgentDefinitions && agentDefinitions.some(def => def.id === 'antigravity-cli')
              const agyUnavailable = agyListed ? unavailableAgents?.['antigravity-cli'] : undefined
              const agyLabel = t('terminal.openAgyAsTower')
              items.push(agyUnavailable
                ? (
                  <div className="thumbnail-add-menu-item disabled" aria-disabled="true" title={agyUnavailable} data-add-menu="agy-tower">
                    <span className="thumbnail-add-menu-icon" style={{ color: '#1a73e8' }}>▲</span>
                    {agyLabel}
                    <span className="thumbnail-add-menu-unavailable">{agyUnavailable}</span>
                  </div>
                )
                : (
                  <div
                    className="thumbnail-add-menu-item"
                    data-add-menu="agy-tower"
                    title={t('terminal.openAgyAsTowerHint')}
                    onClick={() => { onAddAgyCliAsTower(); setShowAddMenu(false) }}
                  >
                    <span className="thumbnail-add-menu-icon" style={{ color: '#1a73e8' }}>▲</span>
                    {agyLabel}
                  </div>
                ))
            }

            // T0989: no other item shows a tag (the registry's `suggested` was a fixed label, not detection)
            if (useAgentDefinitions && onAddAgent) {
              for (const def of agentDefinitions) {
                const unavailableReason = unavailableAgents?.[def.id]
                if (unavailableReason) {
                  items.push(
                    <div
                      className="thumbnail-add-menu-item disabled"
                      aria-disabled="true"
                      title={unavailableReason}
                    >
                      <span className="thumbnail-add-menu-icon" style={{ color: def.color }}>{def.icon}</span>
                      {def.name}
                      <span className="thumbnail-add-menu-unavailable">{unavailableReason}</span>
                    </div>
                  )
                  continue
                }
                items.push(
                  <div
                    className="thumbnail-add-menu-item"
                    onClick={() => { onAddAgent(def.id); setShowAddMenu(false) }}
                  >
                    <span className="thumbnail-add-menu-icon" style={{ color: def.color }}>{def.icon}</span>
                    {def.name}
                  </div>
                )
              }
            } else {
              if (onAddClaudeAgent) items.push(
                <div className="thumbnail-add-menu-item" onClick={() => { onAddClaudeAgent(); setShowAddMenu(false) }}>
                  <span className="thumbnail-add-menu-icon" style={{ color: '#d97706' }}>✦</span>
                  Claude Agent
                </div>
              )
              if (onAddClaudeWorktree) items.push(
                <div className="thumbnail-add-menu-item" onClick={() => { onAddClaudeWorktree(); setShowAddMenu(false) }}>
                  <span className="thumbnail-add-menu-icon" style={{ color: '#22c55e' }}>🌳</span>
                  Claude Agent (Worktree)
                </div>
              )
              if (onAddClaudeCli) items.push(
                <div className="thumbnail-add-menu-item" onClick={() => { onAddClaudeCli(); setShowAddMenu(false) }}>
                  <span className="thumbnail-add-menu-icon" style={{ color: '#d97706' }}>▶</span>
                  Claude CLI
                </div>
              )
              if (onAddClaudeCliWorktree) items.push(
                <div className="thumbnail-add-menu-item" onClick={() => { onAddClaudeCliWorktree(); setShowAddMenu(false) }}>
                  <span className="thumbnail-add-menu-icon" style={{ color: '#22c55e' }}>▶🌳</span>
                  Claude CLI (Worktree)
                </div>
              )
            }

            const sections: AddMenuSection[] = [{ id: 'all', items }]

            return (
              <div className="thumbnail-add-wrapper">
                <button
                  ref={addBtnRef}
                  className="thumbnail-add-btn"
                  onClick={() => setShowAddMenu(prev => !prev)}
                  title={t('terminal.addTerminalOrAgent')}
                >
                  +
                </button>
                <AddMenu
                  open={showAddMenu}
                  anchorRef={addBtnRef}
                  onClose={() => setShowAddMenu(false)}
                  sections={sections}
                />
              </div>
            )
          })()}
          {onCollapse && (
            <button className="thumbnail-collapse-btn" onClick={onCollapse} title={t('terminal.collapsePanel')}>
              ▼
            </button>
          )}
        </div>
      </div>
      <div className="thumbnail-list-wrapper">
        {canScrollLeft && (
          <button className="thumbnail-scroll-btn thumbnail-scroll-left" onClick={() => scrollList('left')} title="Scroll left">‹</button>
        )}
        <div
          ref={listRef}
          className="thumbnail-list"
          onContextMenu={(e) => {
          // Only trigger on the list background, not on individual thumbnails
          if ((e.target as HTMLElement).closest('.thumbnail')) return
          e.preventDefault()
          // Open the add menu anchored to the + button (cursor-position anchoring
          // was lost when the menu was extracted to <AddMenu>; behavior preserved
          // as "right-click opens add menu" without the cursor-precise position.)
          if (onAddTerminal) setShowAddMenu(true)
        }}
      >
        {terminals.map(terminal => (
          <div
            key={terminal.id}
            draggable={!!onReorder}
            onDragStart={(e) => handleDragStart(e, terminal.id)}
            onDragEnd={handleDragEnd}
            onDragOver={(e) => handleDragOver(e, terminal.id)}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, terminal.id)}
            className={`thumbnail-drag-wrapper${
              dropTargetId === terminal.id && draggedId !== terminal.id
                ? ` drop-${dropPosition}`
                : ''
            }${draggedId === terminal.id ? ' dragging' : ''}`}
          >
            <TerminalThumbnail
              terminal={terminal}
              isActive={terminal.id === focusedTerminalId}
              isSplit={terminal.id === splitTerminalId}
              onClick={() => onFocus(terminal.id)}
              onSplitTerminal={onSplitTerminal}
              onSetSupervisor={onSetSupervisor}
              onClearSupervisor={onClearSupervisor}
              towerTitle={terminal.towerTerminalId ? terminals.find(tm => tm.id === terminal.towerTerminalId)?.title : undefined}
              workerCount={workersOfTower(terminals, terminal.id).length}
              reportedWorkerCount={reportedWorkersOfTower(terminals, terminal.id).length}
              onCloseWorker={onCloseWorker}
              onCloseReportedWorkers={onCloseReportedWorkers}
              onCloseTerminal={onCloseTerminal}
            />
          </div>
        ))}
        </div>
        {canScrollRight && (
          <button className="thumbnail-scroll-btn thumbnail-scroll-right" onClick={() => scrollList('right')} title="Scroll right">›</button>
        )}
      </div>
    </div>
  )
}
