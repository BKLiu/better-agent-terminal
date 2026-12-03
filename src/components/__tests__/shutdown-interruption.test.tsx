/**
 * PLAN-072 #1 / T1046: the renderer side of a Windows shutdown notice — `kind: 'shutdown'` parsing, its own toast
 * text in the three locales (never the upgrade text), the agent line / click into the list, the dialog's
 * shutdown title / text, the thumbnail tooltip key, and App.tsx's counts-only log line.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { SHUTDOWN_INTERRUPTED_TOAST_KEY, ServerStatusToast, UPGRADE_INTERRUPTED_TOAST_KEY, UPGRADE_REINSTALLED_TOAST_KEY, upgradeNoticeToastKey, upgradeNoticeToastValues } from '../ServerStatusToast'
import { InterruptedAgentsDialog, type InterruptedAgentRow } from '../InterruptedAgentsDialog'
import { allShutdownInterrupted, allUpgradeInterrupted, parseUpgradeInterruptionNotice, type InterruptedAgentInfo } from '../../stores/interrupted-agents-store'

type Locale = Record<string, Record<string, string>>
const LOCALES: Array<[string, Locale]> = [['en', en as unknown as Locale], ['zh-TW', zhTW as unknown as Locale], ['zh-CN', zhCN as unknown as Locale]]

afterEach(async () => {
  await i18n.changeLanguage('en')
})

describe('locales', () => {
  it.each(LOCALES)('%s has every T1046 string, not the upgrade text', (_lng, locale) => {
    for (const key of ['shutdownInterrupted_one', 'shutdownInterrupted_other']) {
      expect(locale.app[key]).toContain('{{count}}')
      expect(locale.app[key]).toContain('Windows')
      expect(locale.app[key]).not.toContain('{{from}}')
      expect(locale.app[key]).not.toContain('{{version}}')
      expect(locale.app[key]).not.toBe(locale.app[key.replace('shutdown', 'upgrade')])
    }
    expect(locale.interruptedAgents.shutdownTitle).toBeTruthy()
    expect(locale.interruptedAgents.shutdownDesc).toBeTruthy()
    expect(locale.interruptedAgents.shutdownDesc).not.toBe(locale.interruptedAgents.upgradeDesc)
    expect(locale.interruptedAgents.badgeShutdownTooltip).toBeTruthy()
    expect(locale.interruptedAgents.badgeShutdownTooltip).not.toBe(locale.interruptedAgents.badgeUpgradeTooltip)
  })

  it('zh-TW: the Tower\'s sentence (D684)', () => {
    expect(zhTW.app.shutdownInterrupted_other).toBe('Windows 關機或重新開機時結束了 {{count}} 個終端，包括其中執行中的指令與 agent；分頁已用新的 shell 重新開啟。')
  })
})

describe('parseUpgradeInterruptionNotice — kind shutdown', () => {
  it('keeps kind: shutdown with ended terminals', () => {
    expect(parseUpgradeInterruptionNotice({ previousVersion: '0.8.2-pre.3', currentVersion: '0.8.2-pre.3', ptyCount: 4, agentCount: 2, kind: 'shutdown' }))
      .toEqual({ previousVersion: '0.8.2-pre.3', currentVersion: '0.8.2-pre.3', ptyCount: 4, agentCount: 2, kind: 'shutdown' })
  })

  it('a shutdown notice without ended terminals → nothing (reattach counts do not apply)', () => {
    expect(parseUpgradeInterruptionNotice({ previousVersion: 'a', currentVersion: 'a', ptyCount: 0, agentCount: 0, reattachedPtyCount: 2, kind: 'shutdown' })).toBeNull()
  })

  it('another / missing kind → an upgrade notice exactly as before', () => {
    expect(parseUpgradeInterruptionNotice({ previousVersion: 'a', currentVersion: 'b', ptyCount: 2, agentCount: 1, kind: 'other' })).toEqual({ previousVersion: 'a', currentVersion: 'b', ptyCount: 2, agentCount: 1 })
    expect(parseUpgradeInterruptionNotice({ previousVersion: 'a', currentVersion: 'b', ptyCount: 2, agentCount: 1 })).toEqual({ previousVersion: 'a', currentVersion: 'b', ptyCount: 2, agentCount: 1 })
  })
})

describe('shutdown toast', () => {
  it('its own key whatever the versions; the upgrade keys unchanged', () => {
    expect(upgradeNoticeToastKey({ previousVersion: 'a', currentVersion: 'a', kind: 'shutdown' })).toBe(SHUTDOWN_INTERRUPTED_TOAST_KEY)
    expect(upgradeNoticeToastKey({ previousVersion: 'a', currentVersion: 'b', kind: 'shutdown' })).toBe(SHUTDOWN_INTERRUPTED_TOAST_KEY)
    expect(upgradeNoticeToastKey({ previousVersion: 'a', currentVersion: 'a' })).toBe(UPGRADE_REINSTALLED_TOAST_KEY)
    expect(upgradeNoticeToastKey({ previousVersion: 'a', currentVersion: 'b' })).toBe(UPGRADE_INTERRUPTED_TOAST_KEY)
  })

  it('shows N in every language, no version, no placeholder', async () => {
    for (const [lng, locale] of LOCALES) {
      await i18n.changeLanguage(lng)
      const notice = { previousVersion: '0.8.2-pre.3', currentVersion: '0.8.2-pre.3', ptyCount: 5, kind: 'shutdown' as const }
      const { unmount } = render(<ServerStatusToast messageKey={upgradeNoticeToastKey(notice)} messageValues={upgradeNoticeToastValues(notice)} onDismiss={() => {}} />)
      const toast = document.querySelector('.server-status-toast')!
      expect(toast).toHaveAttribute('data-message-key', SHUTDOWN_INTERRUPTED_TOAST_KEY)
      expect(toast.textContent).toBe(locale.app.shutdownInterrupted_other.replace('{{count}}', '5'))
      expect(toast.textContent).not.toContain('0.8.2')
      unmount()
    }
  })

  it('with agent tabs: the line, and a click opens the list', () => {
    const onDismiss = vi.fn()
    const onOpenInterrupted = vi.fn()
    render(<ServerStatusToast messageKey={SHUTDOWN_INTERRUPTED_TOAST_KEY} messageValues={{ count: 1 }} onDismiss={onDismiss} interruptedCount={2} onOpenInterrupted={onOpenInterrupted} />)
    expect(document.querySelector('.server-status-toast-interrupted')).toHaveAttribute('data-interrupted-count', '2')
    fireEvent.click(document.querySelector('.server-status-toast')!)
    expect(onOpenInterrupted).toHaveBeenCalledTimes(1)
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})

describe('InterruptedAgentsDialog — shutdown entries', () => {
  function info(extra: Partial<InterruptedAgentInfo> & { terminalId: string }): InterruptedAgentInfo {
    return { agent: 'claude-cli', claudeSessionId: null, claudeSessionName: null, launchedBy: 'tab', cwd: '/w', at: 1, ...extra }
  }
  function row(agent: InterruptedAgentInfo): InterruptedAgentRow {
    return { agent, title: agent.terminalId, workspaceId: 'ws-1', workspaceName: 'Alpha' }
  }
  const handlers = () => ({ onResume: vi.fn(), onResumeAll: vi.fn(), onDismiss: vi.fn(), onClose: vi.fn() })

  it('allShutdownInterrupted / allUpgradeInterrupted', () => {
    expect(allShutdownInterrupted([])).toBe(false)
    expect(allShutdownInterrupted([{ cause: 'shutdown' }, { cause: 'shutdown' }])).toBe(true)
    expect(allShutdownInterrupted([{ cause: 'shutdown' }, {}])).toBe(false)
    expect(allUpgradeInterrupted([{ cause: 'shutdown' }])).toBe(false)
  })

  it('every row from the shutdown → the shutdown title / text; resume buttons as before', () => {
    render(<InterruptedAgentsDialog rows={[row(info({ terminalId: 'a', cause: 'shutdown', claudeSessionId: '11111111-2222-4333-8444-555555555555' })), row(info({ terminalId: 'b', agent: 'codex-cli', cause: 'shutdown' }))]} busy={new Set()} message={null} {...handlers()} />)
    expect(screen.getByText(i18n.t('interruptedAgents.shutdownTitle'))).toBeInTheDocument()
    expect(document.querySelector('.interrupted-agents-desc')).toHaveAttribute('data-cause', 'shutdown')
    expect(screen.getByText(i18n.t('interruptedAgents.shutdownDesc'))).toBeInTheDocument()
    expect(document.querySelectorAll('[data-action="resume"]').length).toBe(2)
  })

  it('a recovery row present → the recovery title / text', () => {
    render(<InterruptedAgentsDialog rows={[row(info({ terminalId: 'a', cause: 'shutdown' })), row(info({ terminalId: 'b' }))]} busy={new Set()} message={null} {...handlers()} />)
    expect(screen.getByText(i18n.t('interruptedAgents.title'))).toBeInTheDocument()
    expect(document.querySelector('.interrupted-agents-desc')).toHaveAttribute('data-cause', 'recovery')
  })
})

describe('source guards', () => {
  it('TerminalThumbnail: the shutdown tooltip key', () => {
    const src = readFileSync(join(__dirname, '../TerminalThumbnail.tsx'), 'utf8')
    expect(src).toContain("interrupted.cause === 'shutdown' ? 'interruptedAgents.badgeShutdownTooltip'")
  })

  it('App.tsx: the shutdown notice logs counts only (no session id, no command)', () => {
    const app = readFileSync(join(__dirname, '../../App.tsx'), 'utf8')
    const line = app.split('\n').find(l => l.includes('[shutdown-interruption] notice shown'))!
    expect(line).toBeTruthy()
    expect(line).not.toMatch(/session|command|cwd/i)
  })
})
