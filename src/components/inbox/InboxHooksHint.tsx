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
 *
 * T1019 / BUG-248: the result lives in src/stores/agy-plugin-install-store.ts (per tab, in memory), not in this
 * component, and is shown whenever the tab has one — also when the line would otherwise show nothing — until
 * the tab's PTY is replaced / ends or the user closes it (✕). A Tower's success line says to ⏻ the Tower tab and
 * whether ⏻ runs `/control-tower` again (`agyPluginInstallDoneVariant`).
 * T1036: the tab's hooks status turning `ok` (agy loads the plugin's hooks while it runs) no longer drops the line;
 * its text then says the hooks run and BAT MCP still needs the ⏻ (`agyPluginHooksLive`).
 */
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { agyInstallCommand } from '../../lib/agy-install-hint'
import {
  agyPluginHooksLive,
  agyPluginInstallAction,
  agyPluginInstallDoneVariant,
  agyPluginInstallMessage,
  isLocalBatWindow,
} from '../../lib/agy-plugin-install'
import { hooksHelpUrl, hooksStatusHint } from '../../lib/hooks-status'
import { useHooksStatus } from '../../stores/hooks-status-store'
import { workspaceStore } from '../../stores/workspace-store'
import { getTowerContract } from '../../stores/tower-contract-store'
import {
  clearAgyPluginInstall,
  finishAgyPluginInstall,
  getAgyPluginInstall,
  startAgyPluginInstall,
  useAgyPluginInstall,
} from '../../stores/agy-plugin-install-store'
import type { AgyPluginInstallResult } from '../../types/agy-plugin-install'

export function InboxHooksHint({ terminalId }: Readonly<{ terminalId: string | null | undefined }>) {
  const { t } = useTranslation()
  const status = useHooksStatus(terminalId)
  const install = useAgyPluginInstall(terminalId)
  const [localWindow, setLocalWindow] = useState(false)
  useEffect(() => {
    let alive = true
    void isLocalBatWindow().then(local => { if (alive) setLocalWindow(local) })
    return () => { alive = false }
  }, [])
  const hint = hooksStatusHint(status)
  if (!terminalId || (!install && (!hint || !status))) return null
  const terminal = workspaceStore.getState().terminals.find(term => term.id === terminalId)
  const action = hint ? agyPluginInstallAction(status, terminal?.agentPreset, localWindow) : null
  const running = install?.phase === 'running'
  const done = install?.phase === 'done' ? install : null
  const installed = !!done?.result.ok
  const code = !status || !hint ? 'agy-plugin-install' : status.state === 'none' ? status.reason : 'plugin-outdated'

  const onInstall = async () => {
    if (getAgyPluginInstall(terminalId)?.phase === 'running') return
    const api = window.electronAPI?.agyPlugin
    if (!api?.install) return
    startAgyPluginInstall(terminalId)
    let result: AgyPluginInstallResult
    try {
      result = await api.install()
    } catch {
      result = { ok: false, reason: 'spawn-failed', exitCode: null }
    }
    finishAgyPluginInstall(terminalId, result)
  }

  let resultLine: string | null = null
  if (done) {
    const variant = agyPluginInstallDoneVariant({
      tower: !!getTowerContract(terminalId),
      launchRole: terminal?.launchRole,
      customArgs: terminal?.workspaceId ? workspaceStore.getEffectiveAgentArgs(terminal.workspaceId, 'antigravity-cli') : undefined,
    })
    const message = agyPluginInstallMessage(done.result, variant, agyPluginHooksLive(status)) // T1036
    if (message.key === 'hooksStatus.agyInstall.failed') {
      const notFound = !done.result.ok && done.result.reason === 'agy-not-found'
      const reason = t(message.values.reasonKey, notFound ? { command: agyInstallCommand(window.electronAPI?.platform) } : {})
      resultLine = t(message.key, { reason, detail: message.values.detail ? ` ${message.values.detail}` : '' })
    } else {
      resultLine = t(message.key, { ...message.values, detail: message.values.detail ? ` ${message.values.detail}` : '' })
    }
  }
  const wraps = !!action || !!install

  return (
    <div
      className="inbox-hooks-hint"
      data-inbox-hooks={code}
      role="note"
      style={{ display: 'flex', ...(wraps ? { flexWrap: 'wrap' as const } : {}), gap: 6, alignItems: 'baseline', padding: '4px 8px', fontSize: '0.9em', color: 'var(--warning-color, #e8a838)' }}
    >
      <span aria-hidden="true">{installed || !status || status.state !== 'none' ? '🪝' : '🪝✕'}</span>
      <span style={{ flex: 1, minWidth: 0 }}>{hint?.prefix ? t('hooksStatus.prefix') : ''}{hint ? t(hint.key) : ''}</span>
      {running && !action && <span role="status">{t('hooksStatus.agyInstall.running')}</span>}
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
      {status && hint && (
        <button
          type="button"
          className="inbox-link"
          onClick={() => { void window.electronAPI?.shell?.openExternal?.(hooksHelpUrl(status)) }}
        >
          {t('hooksStatus.help')}
        </button>
      )}
      {done && resultLine && (
        <div style={{ flexBasis: '100%', display: 'flex', gap: 6, alignItems: 'baseline' }}>
          <span data-agy-plugin-install-result={done.result.ok ? 'ok' : 'failed'} role="status" style={{ flex: 1, minWidth: 0 }}>
            {resultLine}
          </span>
          <button
            type="button"
            className="inbox-link"
            data-agy-plugin-install-dismiss=""
            aria-label={t('common.close')}
            title={t('common.close')}
            onClick={() => clearAgyPluginInstall(terminalId, 'dismissed')}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  )
}
