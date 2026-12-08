/**
 * T1064 (T1053): the bar on top of a Tower tab while BAT swaps it to a new conversation — the countdown
 * with its cancel button, what happens meanwhile (Worker notifications held until the new Tower declares
 * itself), and a stuck / failed swap. Nothing before the countdown (`waiting-turn` / `waiting-idle` show
 * only on the thumbnail), nothing when the feature is off (no swap, no event).
 *
 * 🔴 Never takes the focus or a key from xterm: no key listener; its buttons keep the focus where it is
 * (`onMouseDown` preventDefault, like the "scroll to bottom" button). Text nodes only.
 * 🔴 The seconds left come from the event's `remainingMs` and this window's monotonic clock (the store).
 * BUG-265 / T1072: `waiting-quiet` (the countdown ended, waiting for the tab's output to stop) shows its
 * limit and the cancel button; a swap the `/clear` guard cancelled leaves a notice with the reason (the
 * store keeps it a while; its「關閉」only clears it in this window).
 */
import { memo, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  TOWER_NEW_CONV_QUIET_PHASES,
  cancelTowerNewConversation,
  dismissTowerNewConversationNotice,
  towerNewConversationCancelReasonKey,
  towerNewConversationFailReasonKey,
  towerNewConversationNow,
  towerNewConversationRemainingMs,
  towerNewConversationSeconds,
  useTowerNewConversation,
  useTowerNewConversationNotice,
  type TowerNewConversationEntry,
} from '../stores/tower-new-conversation-store'
import { TOWER_NEW_CONV_DECLARE_STALL_MS } from '../types/tower-new-conversation'

/** How often the countdown re-renders (the seconds shown are rounded up). */
export const TOWER_NEW_CONV_TICK_MS = 250

/**
 * Seconds left of a countdown entry (or of `waiting-quiet` until it gives up), re-rendered every tick while
 * it counts down (null otherwise).
 */
export function useTowerNewConversationSeconds(entry: TowerNewConversationEntry | null): number | null {
  const counting = entry?.status.phase === 'countdown' || entry?.status.phase === 'waiting-quiet'
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!counting) return
    const handle = setInterval(() => setTick(n => n + 1), TOWER_NEW_CONV_TICK_MS)
    return () => clearInterval(handle)
  }, [counting, entry])
  const remaining = towerNewConversationRemainingMs(entry, towerNewConversationNow())
  return remaining === null ? null : towerNewConversationSeconds(remaining)
}

function keepFocus(e: React.MouseEvent): void {
  e.preventDefault()
}

export const TowerNewConversationBanner = memo(function TowerNewConversationBanner({ terminalId }: { terminalId: string }) {
  const { t } = useTranslation()
  const entry = useTowerNewConversation(terminalId)
  const notice = useTowerNewConversationNotice(terminalId)
  const seconds = useTowerNewConversationSeconds(entry)
  if (!entry && notice) {
    return (
      <div className="tower-new-conv-banner warning" data-tower-new-conv-notice={notice.reason}>
        <span className="tower-new-conv-banner-icon" aria-hidden="true">⚠</span>
        <span className="tower-new-conv-banner-text">
          {t('towerNewConversation.bannerCancelled', { reason: t(towerNewConversationCancelReasonKey(notice.reason)) })}
        </span>
        <button
          type="button"
          className="tower-new-conv-banner-btn"
          data-action="dismiss-new-conversation-notice"
          tabIndex={-1}
          onMouseDown={keepFocus}
          onClick={() => dismissTowerNewConversationNotice(terminalId)}
        >
          {t('towerNewConversation.dismiss')}
        </button>
      </div>
    )
  }
  if (!entry || TOWER_NEW_CONV_QUIET_PHASES.has(entry.status.phase)) return null
  const { status } = entry
  const stuck = status.stalled === true
  const warning = stuck || status.phase === 'failed' || status.phase === 'clear-timeout'

  let text: string
  let action: 'cancel' | 'dismiss' | null = null
  if (status.phase === 'countdown') {
    text = t('towerNewConversation.bannerCountdown', { seconds: seconds ?? 0 })
    action = 'cancel'
  } else if (status.phase === 'waiting-quiet') {
    text = t('towerNewConversation.bannerWaitingQuiet', { seconds: seconds ?? 0 })
    action = 'cancel'
  } else if (status.phase === 'failed') {
    const reason = t(towerNewConversationFailReasonKey(status.failReason))
    if (status.notifyHeld) {
      text = t('towerNewConversation.bannerFailedHeld', { reason })
    } else {
      text = t('towerNewConversation.bannerFailed', { reason })
      action = 'dismiss'
    }
  } else if (status.phase === 'clear-timeout') {
    text = t('towerNewConversation.bannerClearTimeout')
    action = 'dismiss'
  } else if (stuck) {
    text = t('towerNewConversation.bannerStalled', { minutes: TOWER_NEW_CONV_DECLARE_STALL_MS / 60_000 })
  } else if (status.phase === 'waiting-draft') {
    text = t('towerNewConversation.bannerWaitingDraft')
  } else if (status.phase === 'waiting-declare') {
    text = t('towerNewConversation.bannerWaitingDeclare')
  } else {
    text = t('towerNewConversation.bannerSwapping')
  }

  return (
    <div
      className={`tower-new-conv-banner${warning ? ' warning' : ''}`}
      data-tower-new-conv-phase={status.phase}
      data-tower-new-conv-stalled={stuck ? 'true' : undefined}
    >
      <span className="tower-new-conv-banner-icon" aria-hidden="true">{warning ? '⚠' : '🔄'}</span>
      <span className="tower-new-conv-banner-text">{text}</span>
      {action && (
        <button
          type="button"
          className="tower-new-conv-banner-btn"
          data-action={action === 'cancel' ? 'cancel-new-conversation' : 'dismiss-new-conversation'}
          tabIndex={-1}
          onMouseDown={keepFocus}
          onClick={() => { void cancelTowerNewConversation(terminalId) }}
        >
          {t(action === 'cancel' ? 'towerNewConversation.cancel' : 'towerNewConversation.dismiss')}
        </button>
      )}
    </div>
  )
})
