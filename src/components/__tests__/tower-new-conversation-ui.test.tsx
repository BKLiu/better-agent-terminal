/**
 * T1064 (T1053): the Tower auto new conversation's screens.
 *
 * - store: the list is pulled once (no alert, never over a newer live event); `phase: null` ends a tab
 * - banner: the countdown counts down with this window's monotonic clock from the event's `remainingMs`;
 *   the cancel button asks the host (`terminal:new-conversation-cancel`) without taking the focus; nothing
 *   before the countdown / without a swap
 * - thumbnail: 🔄 / 🔄! mark, the countdown overlay never blocks the click that switches tabs
 * -「📨 待送」: the `new-conversation` reason text;「立即送出」only while the swap is `stalled`
 * - alerts: once per transition, only in the window holding the tab
 * - Settings: off by default, inputs disabled; out of range / not an integer → not saved, hint shown
 * - three languages
 */
import { act } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { TerminalThumbnail, clearPreviewCache, notifyHoldReasonKey } from '../TerminalThumbnail'
import { TowerNewConversationBanner } from '../TowerNewConversationBanner'
import { TowerNewConversationSettingsSection, parseTowerNewConvNumber } from '../TowerNewConversationSettingsSection'
import {
  applyTowerNewConversationStatus,
  deliverTowerNewConversationAlert,
  getTowerNewConversation,
  getTowerNewConversationNotice,
  resetTowerNewConversationStore,
  setTowerNewConversationClock,
  subscribeTowerNewConversationAlerts,
  towerNewConversationAlertOf,
  towerNewConversationAlertText,
  towerNewConversationCancelReasonKey,
  towerNewConversationRemainingMs,
  type TowerNewConversationAlert,
} from '../../stores/tower-new-conversation-store'
import { applyNotifyHold, resetNotifyHoldStore } from '../../stores/notify-hold-store'
import { settingsStore } from '../../stores/settings-store'
import { TOWER_NEW_CONV_CANCEL_NOTICE_MS, TOWER_NEW_CONV_GUARD_CANCEL_REASONS, type TowerNewConversationStatusEvent } from '../../types/tower-new-conversation'
import type { AppSettings, TerminalInstance } from '../../types'

let statusListener: ((info: TowerNewConversationStatusEvent) => void) | null = null
let listResult: TowerNewConversationStatusEvent[] = []
const list = vi.fn(async () => listResult)
const cancel = vi.fn(async () => true)
const sendNow = vi.fn(async () => 1)
let now = 1_000

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  await i18n.changeLanguage('en')
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    pty: {
      onOutput: vi.fn(() => () => {}),
      notifyHoldSendNow: sendNow,
      notifyHoldCancel: vi.fn(async () => 1),
      newConversationList: list,
      newConversationCancel: cancel,
      onNewConversationStatus: vi.fn((cb: (info: TowerNewConversationStatusEvent) => void) => {
        statusListener = cb
        return () => { statusListener = null }
      }),
    },
    claude: { onMessage: vi.fn(() => () => {}), onStream: vi.fn(() => () => {}) },
    agent: { getDefinition: vi.fn(async () => null) },
  }
})

beforeEach(() => {
  now = 1_000
  setTowerNewConversationClock(() => now)
})

afterEach(async () => {
  act(() => {
    resetTowerNewConversationStore()
    resetNotifyHoldStore()
  })
  setTowerNewConversationClock(null)
  listResult = []
  list.mockClear()
  cancel.mockClear()
  sendNow.mockClear()
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  await i18n.changeLanguage('en')
})

afterAll(() => {
  vi.unstubAllGlobals()
})

const term: TerminalInstance = { id: 'tower', workspaceId: 'ws', type: 'terminal', title: 'Tower tab', cwd: '/tmp/ws', scrollbackBuffer: [] }

const countdown = (remainingMs: number): TowerNewConversationStatusEvent => ({
  terminalId: 'tower', phase: 'countdown', remainingMs, countdownSeconds: 60, countdownSource: 'settings', now: false,
})

function renderThumb(onClick = vi.fn()) {
  clearPreviewCache(term.id)
  render(<TerminalThumbnail terminal={term} isActive={false} onClick={onClick} />)
  return onClick
}

describe('store', () => {
  test('pulls the list once when first used; a pulled entry raises no alert', async () => {
    listResult = [{ terminalId: 'tower', phase: 'failed', failReason: 'start-failed', notifyHeld: true, stalled: true, now: false }]
    const alerts: TowerNewConversationAlert[] = []
    const off = subscribeTowerNewConversationAlerts(a => alerts.push(a))
    await act(async () => { await Promise.resolve() })
    expect(list).toHaveBeenCalledTimes(1)
    expect(getTowerNewConversation('tower')?.status.phase).toBe('failed')
    expect(alerts).toEqual([])
    off()
  })

  test('a live event that came first is not overwritten by the (older) list', async () => {
    let resolveList: (v: TowerNewConversationStatusEvent[]) => void = () => {}
    list.mockImplementationOnce(() => new Promise(r => { resolveList = r }))
    const off = subscribeTowerNewConversationAlerts(() => {})
    act(() => statusListener?.({ terminalId: 'tower', phase: 'clearing', notifyHeld: true, now: false }))
    await act(async () => { resolveList([countdown(30_000)]); await Promise.resolve() })
    expect(getTowerNewConversation('tower')?.status.phase).toBe('clearing')
    off()
  })

  test('phase null ends the tab; a malformed event is ignored', () => {
    act(() => { applyTowerNewConversationStatus(countdown(10_000)) })
    act(() => { applyTowerNewConversationStatus({ terminalId: 'tower', phase: 'bogus' } as unknown as TowerNewConversationStatusEvent) })
    expect(getTowerNewConversation('tower')?.status.phase).toBe('countdown')
    act(() => { applyTowerNewConversationStatus({ terminalId: 'tower', phase: null, endReason: 'user-cancel' }) })
    expect(getTowerNewConversation('tower')).toBeNull()
  })

  test('remaining time = remainingMs minus this window’s monotonic time since the event (never a host time)', () => {
    now = 50_000
    act(() => { applyTowerNewConversationStatus(countdown(10_000)) })
    const entry = getTowerNewConversation('tower')
    expect(towerNewConversationRemainingMs(entry, 50_000)).toBe(10_000)
    expect(towerNewConversationRemainingMs(entry, 53_500)).toBe(6_500)
    expect(towerNewConversationRemainingMs(entry, 70_000)).toBe(0)
    expect(towerNewConversationRemainingMs(entry, 40_000)).toBe(10_000)
  })
})

describe('alerts', () => {
  test('once per transition: stalled, failed (held or not), clear-timeout', () => {
    const declare: TowerNewConversationStatusEvent = { terminalId: 'tower', phase: 'waiting-declare', notifyHeld: true, now: false }
    const stalled = { ...declare, stalled: true as const }
    expect(towerNewConversationAlertOf(declare, stalled)).toEqual({ terminalId: 'tower', kind: 'stalled', held: true })
    expect(towerNewConversationAlertOf(stalled, stalled)).toBeNull()
    expect(towerNewConversationAlertOf(declare, { terminalId: 'tower', phase: 'failed', failReason: 'start-failed', notifyHeld: true, stalled: true }))
      .toEqual({ terminalId: 'tower', kind: 'failed', held: true, failReason: 'start-failed' })
    expect(towerNewConversationAlertOf(null, { terminalId: 'tower', phase: 'failed', failReason: 'clear-failed' }))
      .toEqual({ terminalId: 'tower', kind: 'failed', held: false, failReason: 'clear-failed' })
    expect(towerNewConversationAlertOf(null, { terminalId: 'tower', phase: 'clear-timeout' })).toEqual({ terminalId: 'tower', kind: 'clear-timeout', held: false })
    expect(towerNewConversationAlertOf(declare, countdown(1))).toBeNull()
    expect(towerNewConversationAlertOf(declare, { terminalId: 'tower', phase: null, endReason: 'completed' })).toBeNull()
  })

  test('live events: the listener gets the stall once', () => {
    const alerts: TowerNewConversationAlert[] = []
    const off = subscribeTowerNewConversationAlerts(a => alerts.push(a))
    const declare: TowerNewConversationStatusEvent = { terminalId: 'tower', phase: 'waiting-declare', notifyHeld: true, now: false }
    act(() => {
      statusListener?.(declare)
      statusListener?.({ ...declare, stalled: true })
      statusListener?.({ ...declare, stalled: true })
    })
    expect(alerts.map(a => a.kind)).toEqual(['stalled'])
    off()
  })

  test('only the window holding the tab shows it (main window vs detached window)', () => {
    const alert: TowerNewConversationAlert = { terminalId: 'tower', kind: 'stalled', held: true }
    const terminals = [{ id: 'tower', workspaceId: 'ws', title: 'Tower tab' }]
    const t = (key: string, o?: Record<string, unknown>) => (o ? `${key} ${JSON.stringify(o)}` : key)
    const shownMain = vi.fn()
    const shownDetached = vi.fn()
    // the workspace is detached: the main window does not hold it, the detached window does
    expect(deliverTowerNewConversationAlert(alert, { terminals, detachedWorkspaceId: null, detachedIds: new Set(['ws']), t, show: shownMain })).toBe(false)
    expect(deliverTowerNewConversationAlert(alert, { terminals, detachedWorkspaceId: 'ws', detachedIds: new Set(), t, show: shownDetached })).toBe(true)
    expect(shownMain).not.toHaveBeenCalled()
    expect(shownDetached).toHaveBeenCalledTimes(1)
    expect(shownDetached.mock.calls[0][1]).toContain('"title":"Tower tab"')
    // a tab this window does not know: nothing
    expect(deliverTowerNewConversationAlert({ ...alert, terminalId: 'other' }, { terminals, detachedWorkspaceId: null, detachedIds: new Set(), t, show: shownMain })).toBe(false)
  })

  test('App.tsx delivers through the store helper (ownership + once)', () => {
    const src = readFileSync(resolve(__dirname, '../../App.tsx'), 'utf-8')
    expect(src).toContain('subscribeTowerNewConversationAlerts(')
    expect(src).toContain('deliverTowerNewConversationAlert(alert, {')
  })
})

describe('banner', () => {
  test('nothing without a swap, nothing before the countdown', () => {
    const { container, rerender } = render(<TowerNewConversationBanner terminalId="tower" />)
    expect(container.innerHTML).toBe('')
    act(() => { applyTowerNewConversationStatus({ terminalId: 'tower', phase: 'waiting-idle', now: false }) })
    rerender(<TowerNewConversationBanner terminalId="tower" />)
    expect(container.innerHTML).toBe('')
  })

  test('the countdown counts down with the monotonic clock', () => {
    vi.useFakeTimers()
    act(() => { applyTowerNewConversationStatus(countdown(10_000)) })
    const { container } = render(<TowerNewConversationBanner terminalId="tower" />)
    const text = () => container.querySelector('.tower-new-conv-banner-text')?.textContent ?? ''
    expect(text()).toBe(en.towerNewConversation.bannerCountdown.replace('{{seconds}}', '10'))
    act(() => { now += 3_200; vi.advanceTimersByTime(250) })
    expect(text()).toBe(en.towerNewConversation.bannerCountdown.replace('{{seconds}}', '7'))
    act(() => { now += 10_000; vi.advanceTimersByTime(250) })
    expect(text()).toBe(en.towerNewConversation.bannerCountdown.replace('{{seconds}}', '0'))
  })

  test('cancel asks the host for the tab and keeps the focus where it is', async () => {
    act(() => { applyTowerNewConversationStatus(countdown(10_000)) })
    const { container } = render(<TowerNewConversationBanner terminalId="tower" />)
    const button = container.querySelector('[data-action="cancel-new-conversation"]') as HTMLButtonElement
    expect(button.getAttribute('tabindex')).toBe('-1')
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    button.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    await act(async () => { fireEvent.click(button) })
    expect(cancel).toHaveBeenCalledWith('tower')
  })

  test('swap / stalled / failed / clear-timeout texts; dismiss only when nothing is held', () => {
    const { container, rerender } = render(<TowerNewConversationBanner terminalId="tower" />)
    const show = (e: TowerNewConversationStatusEvent) => {
      act(() => { applyTowerNewConversationStatus(e) })
      rerender(<TowerNewConversationBanner terminalId="tower" />)
      return {
        text: container.querySelector('.tower-new-conv-banner-text')?.textContent,
        dismiss: container.querySelector('[data-action="dismiss-new-conversation"]') !== null,
        warning: container.querySelector('.tower-new-conv-banner.warning') !== null,
      }
    }
    expect(show({ terminalId: 'tower', phase: 'clearing', notifyHeld: true })).toEqual({ text: en.towerNewConversation.bannerSwapping, dismiss: false, warning: false })
    expect(show({ terminalId: 'tower', phase: 'waiting-declare', notifyHeld: true }).text).toBe(en.towerNewConversation.bannerWaitingDeclare)
    expect(show({ terminalId: 'tower', phase: 'waiting-declare', notifyHeld: true, stalled: true }))
      .toEqual({ text: en.towerNewConversation.bannerStalled.replace('{{minutes}}', '2'), dismiss: false, warning: true })
    expect(show({ terminalId: 'tower', phase: 'failed', failReason: 'start-failed', notifyHeld: true, stalled: true }).text)
      .toBe(en.towerNewConversation.bannerFailedHeld.replace('{{reason}}', en.towerNewConversation.failReasonStart))
    expect(show({ terminalId: 'tower', phase: 'failed', failReason: 'clear-failed' }))
      .toEqual({ text: en.towerNewConversation.bannerFailed.replace('{{reason}}', en.towerNewConversation.failReasonClear), dismiss: true, warning: true })
    expect(show({ terminalId: 'tower', phase: 'clear-timeout' })).toEqual({ text: en.towerNewConversation.bannerClearTimeout, dismiss: true, warning: true })
  })

  test('TerminalPanel mounts it; it has no key listener', () => {
    const panel = readFileSync(resolve(__dirname, '../TerminalPanel.tsx'), 'utf-8')
    expect(panel).toContain('<TowerNewConversationBanner terminalId={terminalId} />')
    const banner = readFileSync(resolve(__dirname, '../TowerNewConversationBanner.tsx'), 'utf-8')
    expect(banner).not.toMatch(/onKey(Down|Up|Press)|addEventListener\(\s*['"]key/)
  })
})

describe('thumbnail', () => {
  test('no swap: no mark, no overlay (zero change)', () => {
    renderThumb()
    expect(document.querySelector('.tower-new-conv-mark')).toBeNull()
    expect(document.querySelector('.tower-new-conv-thumb-overlay')).toBeNull()
    expect(document.querySelector('.thumbnail')?.className).not.toContain('tower-new-conv')
  })

  test('countdown: 🔄 and the seconds; a click on the overlay still switches to the tab', () => {
    act(() => { applyTowerNewConversationStatus(countdown(42_000)) })
    const onClick = renderThumb()
    expect(document.querySelector('.tower-new-conv-mark')?.textContent).toBe('🔄')
    const overlay = document.querySelector('.tower-new-conv-thumb-overlay') as HTMLElement
    expect(overlay.textContent).toBe('42 s')
    fireEvent.click(overlay)
    expect(onClick).toHaveBeenCalledTimes(1)
    const css = readFileSync(resolve(__dirname, '../../styles/panels.css'), 'utf-8')
    expect(css).toMatch(/\.tower-new-conv-thumb-overlay \{[^}]*pointer-events: none;/)
  })

  test('stuck: 🔄!', () => {
    act(() => { applyTowerNewConversationStatus({ terminalId: 'tower', phase: 'waiting-declare', notifyHeld: true, stalled: true }) })
    renderThumb()
    expect(document.querySelector('.tower-new-conv-mark')?.textContent).toBe('🔄!')
    expect(document.querySelector('.tower-new-conv-thumb-overlay')).toBeNull()
  })
})

describe('「📨 待送」', () => {
  const held = () => applyNotifyHold({
    terminalId: 'tower',
    reason: 'new-conversation',
    items: [{ holdId: 'h-1', workorder: 'T0001', heldAt: Date.now(), hasText: true, hasEnter: true }],
  })

  function openMenu(): HTMLElement {
    renderThumb()
    fireEvent.click(document.querySelector('.notify-hold-badge') as HTMLElement)
    return document.querySelector('.notify-hold-menu') as HTMLElement
  }

  test('the reason has its own text', () => {
    expect(notifyHoldReasonKey('new-conversation')).toBe('notifyHold.reasonNewConversation')
    act(() => held())
    const menu = openMenu()
    expect(menu.querySelector('.notify-hold-reason')?.textContent).toBe(en.notifyHold.reasonNewConversation)
  })

  test.each([
    ['clearing', false],
    ['waiting-declare', false],
  ] as const)('%s (not stalled): no「立即送出」', (phase, _offered) => {
    act(() => {
      held()
      applyTowerNewConversationStatus({ terminalId: 'tower', phase, notifyHeld: true })
    })
    expect(openMenu().querySelector('[data-action="send-held-notifications-now"]')).toBeNull()
  })

  test('stalled:「立即送出」shown and sent to the host', async () => {
    act(() => {
      held()
      applyTowerNewConversationStatus({ terminalId: 'tower', phase: 'waiting-declare', notifyHeld: true, stalled: true })
    })
    const button = openMenu().querySelector('[data-action="send-held-notifications-now"]') as HTMLElement
    expect(button).not.toBeNull()
    expect(button.getAttribute('title')).toBe(en.notifyHold.sendNowNewConversationTooltip)
    await act(async () => { fireEvent.click(button) })
    expect(sendNow).toHaveBeenCalledWith('tower', undefined)
  })
})

describe('Settings', () => {
  const base = {} as AppSettings

  test('off by default: unchecked, numbers disabled with their defaults', () => {
    const { container } = render(<TowerNewConversationSettingsSection settings={base} />)
    expect((container.querySelector('.tower-new-conv-enabled') as HTMLInputElement).checked).toBe(false)
    const threshold = container.querySelector('.tower-new-conv-threshold-input') as HTMLInputElement
    expect(threshold.disabled).toBe(true)
    expect(threshold.value).toBe('25')
    expect((container.querySelector('.tower-new-conv-idle-input') as HTMLInputElement).value).toBe('30')
    expect((container.querySelector('.tower-new-conv-countdown-input') as HTMLInputElement).value).toBe('60')
  })

  test('the switch saves', () => {
    const spy = vi.spyOn(settingsStore, 'setTowerAutoNewConversation').mockImplementation(() => {})
    const { container } = render(<TowerNewConversationSettingsSection settings={base} />)
    fireEvent.click(container.querySelector('.tower-new-conv-enabled') as HTMLInputElement)
    expect(spy).toHaveBeenCalledWith(true)
  })

  test('out of range or not an integer: not saved, hint shown; a valid value is saved', () => {
    const spy = vi.spyOn(settingsStore, 'setTowerAutoNewConversationNumber').mockImplementation(() => true)
    const { container } = render(<TowerNewConversationSettingsSection settings={{ ...base, towerAutoNewConversation: true }} />)
    const countdownInput = container.querySelector('.tower-new-conv-countdown-input') as HTMLInputElement
    expect(countdownInput.disabled).toBe(false)
    for (const bad of ['4', '601', '7.5', '']) {
      fireEvent.change(countdownInput, { target: { value: bad } })
      expect(container.querySelector('.tower-new-conv-invalid')?.textContent).toBe(
        en.towerNewConversation.settingsInvalid.replace('{{min}}', '5').replace('{{max}}', '600'))
    }
    expect(spy).not.toHaveBeenCalled()
    fireEvent.change(countdownInput, { target: { value: '90' } })
    expect(spy).toHaveBeenCalledWith('towerAutoNewConversationCountdownSeconds', 90)
    expect(container.querySelector('.tower-new-conv-invalid')).toBeNull()
  })

  test('parse: integers within range only', () => {
    expect(parseTowerNewConvNumber(' 25 ', 5, 95)).toBe(25)
    for (const bad of ['4', '96', '2.5', '1e1', '-5', 'abc', '']) expect(parseTowerNewConvNumber(bad, 5, 95)).toBeNull()
  })

  test('the store refuses out-of-range values (never clamps)', () => {
    const save = vi.spyOn(settingsStore as unknown as { save: () => void }, 'save').mockImplementation(() => {})
    expect(settingsStore.setTowerAutoNewConversationNumber('towerAutoNewConversationIdleMinutes', 241)).toBe(false)
    expect(settingsStore.setTowerAutoNewConversationNumber('towerAutoNewConversationIdleMinutes', 1.5)).toBe(false)
    expect(save).not.toHaveBeenCalled()
    expect(settingsStore.setTowerAutoNewConversationNumber('towerAutoNewConversationIdleMinutes', 240)).toBe(true)
    expect(settingsStore.getSettings().towerAutoNewConversationIdleMinutes).toBe(240)
    expect(save).toHaveBeenCalledTimes(1)
  })

  test('SettingsPanel shows the section in Advanced', () => {
    const src = readFileSync(resolve(__dirname, '../SettingsPanel.tsx'), 'utf-8')
    expect(src).toContain('<TowerNewConversationSettingsSection settings={settings} />')
  })
})

describe('three languages', () => {
  test('same keys in en / zh-TW / zh-CN, none empty', () => {
    const keys = Object.keys(en.towerNewConversation).sort()
    expect(Object.keys(zhTW.towerNewConversation).sort()).toEqual(keys)
    expect(Object.keys(zhCN.towerNewConversation).sort()).toEqual(keys)
    for (const locale of [en, zhTW, zhCN]) {
      for (const value of Object.values(locale.towerNewConversation)) expect(value).toBeTruthy()
      expect(locale.notifyHold.reasonNewConversation).toBeTruthy()
      expect(locale.notifyHold.sendNowNewConversationTooltip).toBeTruthy()
    }
  })

  test('zh-TW banner text', async () => {
    await i18n.changeLanguage('zh-TW')
    act(() => { applyTowerNewConversationStatus(countdown(5_000)) })
    const { container } = render(<TowerNewConversationBanner terminalId="tower" />)
    expect(container.querySelector('.tower-new-conv-banner-text')?.textContent).toBe(zhTW.towerNewConversation.bannerCountdown.replace('{{seconds}}', '5'))
  })
})

/**
 * BUG-265 / T1072 (U-155：A): `waiting-quiet` (the countdown ended, the tab still writes) and the notice a
 * swap the `/clear` guard cancelled leaves (banner + `cancelled` alert); the user's own cancel leaves none.
 */
describe('BUG-265: waiting for quiet output, and why a swap was cancelled', () => {
  const quiet = (remainingMs: number): TowerNewConversationStatusEvent => ({ terminalId: 'tower', phase: 'waiting-quiet', remainingMs, now: true })

  test('waiting-quiet: the banner says so with its limit (monotonic clock) and keeps the cancel button', async () => {
    vi.useFakeTimers()
    act(() => { applyTowerNewConversationStatus(quiet(30_000)) })
    const { container } = render(<TowerNewConversationBanner terminalId="tower" />)
    const text = () => container.querySelector('.tower-new-conv-banner-text')?.textContent ?? ''
    expect(container.querySelector('[data-tower-new-conv-phase="waiting-quiet"]')).not.toBeNull()
    expect(text()).toBe(en.towerNewConversation.bannerWaitingQuiet.replace('{{seconds}}', '30'))
    act(() => { now += 4_100; vi.advanceTimersByTime(250) })
    expect(text()).toBe(en.towerNewConversation.bannerWaitingQuiet.replace('{{seconds}}', '26'))
    const button = container.querySelector('[data-action="cancel-new-conversation"]') as HTMLButtonElement
    expect(button.getAttribute('tabindex')).toBe('-1')
    await act(async () => { fireEvent.click(button) })
    expect(cancel).toHaveBeenCalledWith('tower')
  })

  test('waiting-quiet on the thumbnail: 🔄 with its own tooltip, no seconds overlay (the countdown’s only)', () => {
    act(() => { applyTowerNewConversationStatus(quiet(20_000)) })
    renderThumb()
    const mark = document.querySelector('.tower-new-conv-mark') as HTMLElement
    expect(mark.textContent).toBe('🔄')
    expect(mark.getAttribute('title')).toBe(en.towerNewConversation.thumbWaitingQuiet)
    expect(document.querySelector('.tower-new-conv-thumb-overlay')).toBeNull()
    expect(document.querySelector('.thumbnail')?.className).not.toContain('tower-new-conv-countdown')
  })

  test('cancelled at the guard (output-active): a notice in the banner, a `cancelled` alert once; it goes after a while', () => {
    vi.useFakeTimers()
    const alerts: TowerNewConversationAlert[] = []
    const off = subscribeTowerNewConversationAlerts(a => alerts.push(a))
    act(() => { statusListener?.(quiet(30_000)) })
    act(() => { statusListener?.({ terminalId: 'tower', phase: null, endReason: 'output-active' }) })
    expect(getTowerNewConversation('tower')).toBeNull()
    expect(getTowerNewConversationNotice('tower')?.reason).toBe('output-active')
    expect(alerts).toEqual([{ terminalId: 'tower', kind: 'cancelled', held: false, cancelReason: 'output-active' }])
    const { container } = render(<TowerNewConversationBanner terminalId="tower" />)
    expect(container.querySelector('.tower-new-conv-banner.warning[data-tower-new-conv-notice="output-active"]')).not.toBeNull()
    expect(container.querySelector('.tower-new-conv-banner-text')?.textContent)
      .toBe(en.towerNewConversation.bannerCancelled.replace('{{reason}}', en.towerNewConversation.cancelReasonOutputActive))
    act(() => { vi.advanceTimersByTime(TOWER_NEW_CONV_CANCEL_NOTICE_MS - 1) })
    expect(getTowerNewConversationNotice('tower')).not.toBeNull()
    act(() => { vi.advanceTimersByTime(1) })
    expect(getTowerNewConversationNotice('tower')).toBeNull()
    expect(container.innerHTML).toBe('')
    expect(alerts).toHaveLength(1)
    off()
  })

  test('the notice’s「關閉」clears it in this window only (no host call), without taking the focus', async () => {
    act(() => { applyTowerNewConversationStatus(countdown(1_000)) })
    act(() => { applyTowerNewConversationStatus({ terminalId: 'tower', phase: null, endReason: 'menu' }) })
    const { container } = render(<TowerNewConversationBanner terminalId="tower" />)
    const button = container.querySelector('[data-action="dismiss-new-conversation-notice"]') as HTMLButtonElement
    expect(button.getAttribute('tabindex')).toBe('-1')
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    button.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    await act(async () => { fireEvent.click(button) })
    expect(cancel).not.toHaveBeenCalled()
    expect(getTowerNewConversationNotice('tower')).toBeNull()
    expect(container.innerHTML).toBe('')
  })

  test('a new swap of the tab replaces the notice', () => {
    act(() => { applyTowerNewConversationStatus(countdown(1_000)) })
    act(() => { applyTowerNewConversationStatus({ terminalId: 'tower', phase: null, endReason: 'output-active' }) })
    act(() => { applyTowerNewConversationStatus(countdown(60_000)) })
    expect(getTowerNewConversationNotice('tower')).toBeNull()
  })

  test.each(['user-cancel', 'user-input', 'new-turn', 'session-changed', 'pty-exit', 'server-recovery', 'settings-disabled', 'completed', 'dismissed', 'released-by-user'] as const)(
    'no notice and no alert when it ended by %s',
    (endReason) => {
      const alerts: TowerNewConversationAlert[] = []
      const off = subscribeTowerNewConversationAlerts(a => alerts.push(a))
      act(() => { statusListener?.(quiet(30_000)) })
      act(() => { statusListener?.({ terminalId: 'tower', phase: null, endReason }) })
      expect(getTowerNewConversationNotice('tower')).toBeNull()
      expect(alerts).toEqual([])
      const { container } = render(<TowerNewConversationBanner terminalId="tower" />)
      expect(container.innerHTML).toBe('')
      off()
    },
  )

  test('an end event for a swap this window never saw leaves nothing', () => {
    act(() => { applyTowerNewConversationStatus({ terminalId: 'tower', phase: null, endReason: 'output-active' }) })
    expect(getTowerNewConversationNotice('tower')).toBeNull()
  })

  test('every guard reason has its own text; the alert text names the tab and the reason', () => {
    for (const reason of TOWER_NEW_CONV_GUARD_CANCEL_REASONS) {
      const key = towerNewConversationCancelReasonKey(reason)
      expect(key).not.toBe('towerNewConversation.failReasonUnknown')
      expect(i18n.t(key)).not.toBe(key)
    }
    const t = (key: string, o?: Record<string, unknown>) => i18n.t(key, o)
    const text = towerNewConversationAlertText(t, { terminalId: 'tower', kind: 'cancelled', held: false, cancelReason: 'output-active' }, 'Tower tab')
    expect(text.title).toBe(en.towerNewConversation.alertCancelledTitle)
    expect(text.body).toBe(en.towerNewConversation.alertCancelledBody.replace('{{title}}', 'Tower tab').replace('{{reason}}', en.towerNewConversation.cancelReasonOutputActive))
    // the alert reaches only the window holding the tab (same helper as the other alerts)
    const shown = vi.fn()
    const log = vi.fn()
    expect(deliverTowerNewConversationAlert({ terminalId: 'tower', kind: 'cancelled', held: false, cancelReason: 'output-active' },
      { terminals: [{ id: 'tower', workspaceId: 'ws', title: 'Tower tab' }], detachedWorkspaceId: null, detachedIds: new Set(), t, show: shown, log })).toBe(true)
    expect(shown).toHaveBeenCalledTimes(1)
    expect(log.mock.calls[0][0]).toBe('[tower-new-conv] alert shown terminal=tower kind=cancelled held=false reason=output-active')
  })

  test('zh-TW notice text', async () => {
    await i18n.changeLanguage('zh-TW')
    act(() => { applyTowerNewConversationStatus(countdown(1_000)) })
    act(() => { applyTowerNewConversationStatus({ terminalId: 'tower', phase: null, endReason: 'output-active' }) })
    const { container } = render(<TowerNewConversationBanner terminalId="tower" />)
    expect(container.querySelector('.tower-new-conv-banner-text')?.textContent)
      .toBe(zhTW.towerNewConversation.bannerCancelled.replace('{{reason}}', zhTW.towerNewConversation.cancelReasonOutputActive))
  })
})
