/**
 * PLAN-068 W9 / T0910 (T0902 §7.2): one line under the「待辦」(Inbox) header when the selected Tower has no
 * BAT hooks (`hooksStatus.state === 'none'`, the same reason as its `🪝✕` thumbnail badge) or its
 * `bat-hooks` plugin is outdated, with a「怎麼修」link to the README section. Nothing otherwise.
 *
 * The Inbox shows its body only for a Tower whose contract matches (R9′), where this line is rendered;
 * the status comes from `terminal:hooks-status` (src/stores/hooks-status-store.ts). Codes only.
 *
 * T1015 (U-112: B): a local window's agy tab with `agy-plugin-missing` / the agy plugin's `plugin-outdated`
 * also gets「安裝」/「更新」(`agyPluginInstallAction`, src/lib/agy-plugin-install.ts): 🔴 only that press runs
 * `agy plugin install` (main, `agy-plugin:install`); no tab is re-opened, the result line says to ⏻ it.
 * claude's hint (text, link, no button) is unchanged.
 */
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { agyInstallCommand } from '../../lib/agy-install-hint'
import { agyPluginInstallAction, agyPluginInstallMessage, isLocalBatWindow } from '../../lib/agy-plugin-install'
import { hooksHelpUrl, hooksStatusHint } from '../../lib/hooks-status'
import { useHooksStatus } from '../../stores/hooks-status-store'
import { workspaceStore } from '../../stores/workspace-store'
import type { AgyPluginInstallResult } from '../../types/agy-plugin-install'

type InstallState = { terminalId: string; phase: 'running' } | { terminalId: string; phase: 'done'; result: AgyPluginInstallResult }

export function InboxHooksHint({ terminalId }: Readonly<{ terminalId: string | null | undefined }>) {
  const { t } = useTranslation()
  const status = useHooksStatus(terminalId)
  const [localWindow, setLocalWindow] = useState(false)
  const [install, setInstall] = useState<InstallState | null>(null)
  useEffect(() => {
    let alive = true
    void isLocalBatWindow().then(local => { if (alive) setLocalWindow(local) })
    return () => { alive = false }
  }, [])
  const hint = hooksStatusHint(status)
  if (!hint || !status) return null
  const code = status.state === 'none' ? status.reason : 'plugin-outdated'
  const agentPreset = terminalId ? workspaceStore.getState().terminals.find(term => term.id === terminalId)?.agentPreset : undefined
  const action = agyPluginInstallAction(status, agentPreset, localWindow)
  const mine = install && install.terminalId === terminalId ? install : null
  const running = mine?.phase === 'running'
  const installed = mine?.phase === 'done' && mine.result.ok

  const onInstall = async () => {
    if (!terminalId || running) return
    const api = window.electronAPI?.agyPlugin
    if (!api?.install) return
    setInstall({ terminalId, phase: 'running' })
    let result: AgyPluginInstallResult
    try {
      result = await api.install()
    } catch {
      result = { ok: false, reason: 'spawn-failed', exitCode: null }
    }
    setInstall({ terminalId, phase: 'done', result })
  }

  let resultLine: string | null = null
  if (mine?.phase === 'done') {
    const message = agyPluginInstallMessage(mine.result)
    if (message.key === 'hooksStatus.agyInstall.failed') {
      const notFound = !mine.result.ok && mine.result.reason === 'agy-not-found'
      const reason = t(message.values.reasonKey, notFound ? { command: agyInstallCommand(window.electronAPI?.platform) } : {})
      resultLine = t(message.key, { reason, detail: message.values.detail ? ` ${message.values.detail}` : '' })
    } else {
      resultLine = t(message.key, { ...message.values, detail: message.values.detail ? ` ${message.values.detail}` : '' })
    }
  }

  return (
    <div
      className="inbox-hooks-hint"
      data-inbox-hooks={code}
      role="note"
      style={{ display: 'flex', ...(action ? { flexWrap: 'wrap' as const } : {}), gap: 6, alignItems: 'baseline', padding: '4px 8px', fontSize: '0.9em', color: 'var(--warning-color, #e8a838)' }}
    >
      <span aria-hidden="true">{status.state === 'none' ? '🪝✕' : '🪝'}</span>
      <span style={{ flex: 1, minWidth: 0 }}>{hint.prefix ? t('hooksStatus.prefix') : ''}{t(hint.key)}</span>
      {action && !installed && (
        <button
          type="button"
          className="inbox-link"
          data-agy-plugin-install={action}
          disabled={running}
          onClick={() => { void onInstall() }}
        >
          {running ? t('hooksStatus.agyInstall.running') : t(action === 'install' ? 'hooksStatus.agyInstall.install' : 'hooksStatus.agyInstall.update')}
        </button>
      )}
      <button
        type="button"
        className="inbox-link"
        onClick={() => { void window.electronAPI?.shell?.openExternal?.(hooksHelpUrl(status)) }}
      >
        {t('hooksStatus.help')}
      </button>
      {action && resultLine && (
        <div data-agy-plugin-install-result={mine?.phase === 'done' && mine.result.ok ? 'ok' : 'failed'} role="status" style={{ flexBasis: '100%' }}>
          {resultLine}
        </div>
      )}
    </div>
  )
}
