import { useState, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import {
  type BugEntry,
  type BugStatus,
  type BugSeverity,
  bugStatusColor,
  bugStatusLabel,
  bugSeverityColor,
} from '../types/bug-tracker'
import { BugWorkflowIndicator } from './BugWorkflowIndicator'
import { openFileInFilesTab } from '../state/openFileInFilesTab'
import { CtFrontmatterTable } from './CtFrontmatterTable'
import { ctItemTooltip, parseCtFrontmatterObject } from '../lib/ct-frontmatter-summary'

/** T0998: the card's own 建立 row already shows `created_at`. */
const CREATED_SHOWN: ReadonlySet<string> = new Set(['created_at'])

interface BugTrackerViewProps {
  bugs: BugEntry[]
  loading: boolean
  ctDirPath: string | null
  /** Controlled: whether archived bugs are included in `bugs` */
  showArchived: boolean
  /** Toggle callback — parent lazy-loads archived bugs on flip */
  onShowArchivedChange: (v: boolean) => void
  /** T0708 (BUG-172): files that exist but could not be read (shown instead of an empty list) */
  readErrors?: string[]
}

export function BugTrackerView({ bugs, loading, ctDirPath, showArchived, onShowArchivedChange, readErrors = [] }: BugTrackerViewProps) {
  const { t } = useTranslation()
  const [filterStatus, setFilterStatus] = useState<BugStatus | 'all'>('all')
  const [filterSeverity, setFilterSeverity] = useState<BugSeverity | 'all'>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  // Cache for loaded detail content: bugId → markdown string
  const [detailCache, setDetailCache] = useState<Record<string, string>>({})
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null)

  // Apply filters
  const filteredBugs = bugs.filter(b => {
    if (!showArchived && b.isArchived) return false
    if (filterStatus !== 'all' && b.status !== filterStatus) return false
    if (filterSeverity !== 'all' && b.severity !== filterSeverity) return false
    return true
  })

  // Summary counts (from full list, not filtered)
  const openCount    = bugs.filter(b => b.status === 'OPEN' || b.status === 'FIXING').length
  const verifyCount  = bugs.filter(b => b.status === 'VERIFY').length
  const fixedCount   = bugs.filter(b => b.status === 'FIXED').length
  const closedCount  = bugs.filter(b => b.status === 'CLOSED').length
  const wontfixCount = bugs.filter(b => b.status === 'WONTFIX').length

  // Toggle expand: load individual BUG file on demand
  const handleToggle = useCallback(async (bug: BugEntry) => {
    if (expandedId === bug.id) {
      setExpandedId(null)
      return
    }

    setExpandedId(bug.id)

    // Skip if already cached or no path available
    if (detailCache[bug.id] !== undefined || !ctDirPath || !bug.linkPath) return

    setLoadingDetailId(bug.id)
    try {
      const filePath = `${ctDirPath}/${bug.linkPath}`
      const result = await window.electronAPI.fs.readFile(filePath)
      const content = result.content ?? t('controlTower.bugs.loadError')
      setDetailCache(prev => ({ ...prev, [bug.id]: content }))
    } catch {
      setDetailCache(prev => ({ ...prev, [bug.id]: t('controlTower.bugs.loadError') }))
    } finally {
      setLoadingDetailId(null)
    }
  }, [expandedId, detailCache, ctDirPath, t])

  return (
    <div className="ct-bug-tracker">

      {/* Summary bar */}
      <div className="ct-summary">
        <span className="ct-badge ct-bug-badge-open">🔴 {openCount}</span>
        <span className="ct-badge ct-bug-badge-verify">🧪 {verifyCount}</span>
        <span className="ct-badge ct-bug-badge-fixed">✅ {fixedCount}</span>
        <span className="ct-badge ct-bug-badge-closed">🚫 {closedCount}</span>
        {wontfixCount > 0 && (
          <span className="ct-badge ct-bug-badge-wontfix">⛔ {wontfixCount}</span>
        )}
        <span className="ct-badge ct-total">{bugs.length} {t('controlTower.bugs.total')}</span>
        <label className="ct-archive-toggle">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={e => onShowArchivedChange(e.target.checked)}
          />
          📦 {t('controlTower.includeArchived')}
        </label>
      </div>

      {/* Status filter */}
      <div className="ct-filter-bar">
        {(['all', 'OPEN', 'FIXING', 'FIXED', 'VERIFY', 'CLOSED', 'WONTFIX'] as const).map(s => (
          <button
            key={s}
            className={`ct-filter-btn${filterStatus === s ? ' active' : ''}`}
            onClick={() => setFilterStatus(s)}
          >
            {s === 'all' ? t('controlTower.all') : bugStatusLabel(s)}
          </button>
        ))}
      </div>

      {/* Severity filter */}
      <div className="ct-filter-bar ct-filter-bar-secondary">
        {(['all', 'High', 'Medium', 'Low'] as const).map(sev => (
          <button
            key={sev}
            className={`ct-filter-btn${filterSeverity === sev ? ' active' : ''}`}
            onClick={() => setFilterSeverity(sev)}
          >
            {sev === 'all' ? t('controlTower.all') : sev}
          </button>
        ))}
      </div>

      {/* Bug list */}
      <div className="ct-bug-list">
        {loading && <div className="ct-loading">{t('controlTower.loading')}</div>}

        {!loading && readErrors.map(msg => (
          <div key={msg} className="ct-empty-list ct-read-error">⚠️ {msg}</div>
        ))}

        {!loading && filteredBugs.length === 0 && readErrors.length === 0 && (
          <div className="ct-empty-list">{t('controlTower.bugs.noBugs')}</div>
        )}

        {filteredBugs.map(bug => (
          <div
            key={bug.id}
            className={`ct-bug-item ${bugStatusColor(bug.status)}${expandedId === bug.id ? ' expanded' : ''}${bug.isArchived ? ' ct-archived-item' : ''}`}
            onClick={() => handleToggle(bug)}
          >
            {/* Row header */}
            <div className="ct-bug-header" title={ctItemTooltip(bug.id, bug.title)}>
              <span className="ct-bug-id">{bug.id}</span>
              <span className="ct-bug-title">{bug.title}</span>
              <span className={`ct-severity-badge ${bugSeverityColor(bug.severity)}`}>
                {bug.severity}
              </span>
              <span className={`ct-status-badge ${bugStatusColor(bug.status)}`}>
                {bugStatusLabel(bug.status)}
              </span>
            </div>

            {/* Expanded detail */}
            {expandedId === bug.id && (
              <div className="ct-bug-detail" onClick={e => e.stopPropagation()}>
                <div className="ct-detail-meta">
                  {bug.isArchived && (
                    <span className="ct-bug-archived-badge">
                      📦 {t('controlTower.bugs.archived')}
                    </span>
                  )}
                  {bug.reportedAt && (
                    <span className="ct-detail-item">
                      <span className="ct-detail-label">{t('controlTower.created')}:</span>
                      {' '}{bug.reportedAt}
                    </span>
                  )}
                  {bug.relatedWorkOrder && (
                    <span className="ct-detail-item">
                      <span className="ct-detail-label">{t('controlTower.bugs.relatedWO')}:</span>
                      {' '}<span className="ct-bug-wo-ref">{bug.relatedWorkOrder}</span>
                    </span>
                  )}
                </div>

                {detailCache[bug.id] !== undefined && (
                  <CtFrontmatterTable
                    frontmatter={parseCtFrontmatterObject(detailCache[bug.id], 'bug')}
                    kind="bug"
                    skipKeys={bug.reportedAt ? CREATED_SHOWN : undefined}
                  />
                )}

                <BugWorkflowIndicator
                  status={bug.status}
                  relatedWorkOrder={bug.relatedWorkOrder}
                />

                <div className="ct-bug-content">
                  {loadingDetailId === bug.id ? (
                    <div className="ct-loading">{t('controlTower.loading')}</div>
                  ) : detailCache[bug.id] !== undefined ? (
                    <pre className="ct-bug-markdown">{detailCache[bug.id]}</pre>
                  ) : null}
                </div>
                {bug.linkPath && ctDirPath && (
                  <div className="ct-item-actions">
                    <button
                      className="ct-view-file-btn"
                      onClick={e => {
                        e.stopPropagation()
                        const filePath = `${ctDirPath}/${bug.linkPath}`
                        openFileInFilesTab(filePath)
                      }}
                    >
                      📄 {t('controlTower.viewFile')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
