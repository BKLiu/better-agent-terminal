/**
 * T1064 (T1053): a Tower tab's thumbnail while BAT swaps it to a new conversation — the mark in the title row
 * (`🔄` on its way, `🔄!` stuck / failed / no new session) and, during the countdown, the seconds left over
 * the preview. Nothing when the tab has no swap (the feature off = no event = no change).
 *
 * 🔴 The overlay never blocks a click: `pointer-events: none` (a click still switches to the tab). The mark
 * only has a tooltip (no click of its own). Text nodes only.
 */
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { towerNewConversationNeedsUser, type TowerNewConversationEntry } from '../stores/tower-new-conversation-store'
import { useTowerNewConversationSeconds } from './TowerNewConversationBanner'

type Translate = (key: string, options?: Record<string, unknown>) => string

/** The mark's tooltip (locale keys `towerNewConversation.thumb*`). */
export function towerNewConversationThumbTooltip(t: Translate, entry: TowerNewConversationEntry): string {
  const { phase } = entry.status
  if (entry.status.stalled) return t(phase === 'failed' ? 'towerNewConversation.thumbFailedHeld' : 'towerNewConversation.thumbStalled')
  if (phase === 'failed') return t('towerNewConversation.thumbFailed')
  if (phase === 'clear-timeout') return t('towerNewConversation.thumbClearTimeout')
  if (phase === 'waiting-turn') return t('towerNewConversation.thumbWaitingTurn')
  if (phase === 'waiting-idle') return t('towerNewConversation.thumbWaitingIdle')
  if (phase === 'countdown') return t('towerNewConversation.thumbCountdown')
  if (phase === 'waiting-quiet') return t('towerNewConversation.thumbWaitingQuiet')
  return t('towerNewConversation.thumbSwapping')
}

/** `🔄` / `🔄!` in the thumbnail's title row. */
export const TowerNewConversationThumbnailMark = memo(function TowerNewConversationThumbnailMark({ entry }: { entry: TowerNewConversationEntry }) {
  const { t } = useTranslation()
  const needsUser = towerNewConversationNeedsUser(entry)
  return (
    <span
      className={`tower-new-conv-mark${needsUser ? ' warning' : ''}`}
      title={towerNewConversationThumbTooltip(t, entry)}
      data-tower-new-conv={entry.status.phase}
    >
      {needsUser ? '🔄!' : '🔄'}
    </span>
  )
})

/** The countdown's seconds over the thumbnail's preview (only during `countdown`). */
export const TowerNewConversationThumbnailOverlay = memo(function TowerNewConversationThumbnailOverlay({ entry }: { entry: TowerNewConversationEntry }) {
  const { t } = useTranslation()
  const seconds = useTowerNewConversationSeconds(entry)
  // `waiting-quiet` (BUG-265) has seconds too (its limit): the overlay is the countdown's only
  if (seconds === null || entry.status.phase !== 'countdown') return null
  return (
    <div className="tower-new-conv-thumb-overlay" aria-hidden="true" data-tower-new-conv-seconds={seconds}>
      <span className="tower-new-conv-thumb-seconds">{t('towerNewConversation.thumbSeconds', { seconds })}</span>
    </div>
  )
})
