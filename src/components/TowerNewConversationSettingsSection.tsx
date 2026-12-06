/**
 * T1064 (T1053): Settings → Advanced「塔台自動換新對話」— the switch (off by default) and its three numbers.
 * The host reads them from settings.json on every request and again before `/clear`
 * (`normalizeTowerAutoNewConversationConfig`); a number out of range or not an integer is not saved here
 * (the field says why) — never clamped.
 *
 * `contextThresholdPct` (D699): the effective auto-compact window is 100% (the status line's base); BAT only
 * stores it, the Tower reads it (`bat_whoami`) and decides.
 */
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppSettings } from '../types'
import { settingsStore } from '../stores/settings-store'
import {
  TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_DEFAULT,
  TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MAX,
  TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MIN,
  TOWER_NEW_CONV_COUNTDOWN_SECONDS_DEFAULT,
  TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX,
  TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN,
  TOWER_NEW_CONV_IDLE_MINUTES_DEFAULT,
  TOWER_NEW_CONV_IDLE_MINUTES_MAX,
  TOWER_NEW_CONV_IDLE_MINUTES_MIN,
  isTowerNewConvInt,
} from '../types/tower-new-conversation'

type NumberKey = 'towerAutoNewConversationContextThresholdPct' | 'towerAutoNewConversationIdleMinutes' | 'towerAutoNewConversationCountdownSeconds'

interface NumberField {
  key: NumberKey
  label: string
  hint: string
  min: number
  max: number
  fallback: number
  className: string
}

/** The value as typed → an integer within range, or null (pure; `""`, `1.5`, `1e1`, out of range → null). */
export function parseTowerNewConvNumber(raw: string, min: number, max: number): number | null {
  const text = raw.trim()
  if (!/^\d+$/.test(text)) return null
  const value = Number(text)
  return isTowerNewConvInt(value, min, max) ? value : null
}

function savedValue(settings: AppSettings, field: NumberField): number {
  const raw = settings[field.key]
  return isTowerNewConvInt(raw, field.min, field.max) ? raw : field.fallback
}

function NumberInput({ field, settings, disabled }: { field: NumberField; settings: AppSettings; disabled: boolean }) {
  const { t } = useTranslation()
  const saved = savedValue(settings, field)
  const [draft, setDraft] = useState(String(saved))
  const [invalid, setInvalid] = useState(false)
  // the saved value changed elsewhere (another window's save, a reset): show it
  useEffect(() => {
    setDraft(String(saved))
    setInvalid(false)
  }, [saved])
  return (
    <div className="settings-group">
      <label>{field.label}</label>
      <input
        type="number"
        className={field.className}
        min={field.min}
        max={field.max}
        step={1}
        value={draft}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        onChange={e => {
          setDraft(e.target.value)
          const value = parseTowerNewConvNumber(e.target.value, field.min, field.max)
          if (value === null) {
            setInvalid(true)
            return
          }
          setInvalid(false)
          settingsStore.setTowerAutoNewConversationNumber(field.key, value)
        }}
        style={{ width: '100px' }}
      />
      {invalid && (
        <p className="settings-hint tower-new-conv-invalid" role="alert" style={{ color: 'var(--warning-color, #e8a838)' }}>
          {t('towerNewConversation.settingsInvalid', { min: field.min, max: field.max })}
        </p>
      )}
      <p className="settings-hint">{field.hint}</p>
    </div>
  )
}

export function TowerNewConversationSettingsSection({ settings }: { settings: AppSettings }) {
  const { t } = useTranslation()
  const enabled = settings.towerAutoNewConversation === true
  const fields: NumberField[] = [
    {
      key: 'towerAutoNewConversationContextThresholdPct',
      label: t('towerNewConversation.settingsThreshold'),
      hint: t('towerNewConversation.settingsThresholdHint'),
      min: TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MIN,
      max: TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_MAX,
      fallback: TOWER_NEW_CONV_CONTEXT_THRESHOLD_PCT_DEFAULT,
      className: 'tower-new-conv-threshold-input',
    },
    {
      key: 'towerAutoNewConversationIdleMinutes',
      label: t('towerNewConversation.settingsIdle'),
      hint: t('towerNewConversation.settingsIdleHint'),
      min: TOWER_NEW_CONV_IDLE_MINUTES_MIN,
      max: TOWER_NEW_CONV_IDLE_MINUTES_MAX,
      fallback: TOWER_NEW_CONV_IDLE_MINUTES_DEFAULT,
      className: 'tower-new-conv-idle-input',
    },
    {
      key: 'towerAutoNewConversationCountdownSeconds',
      label: t('towerNewConversation.settingsCountdown'),
      hint: t('towerNewConversation.settingsCountdownHint'),
      min: TOWER_NEW_CONV_COUNTDOWN_SECONDS_MIN,
      max: TOWER_NEW_CONV_COUNTDOWN_SECONDS_MAX,
      fallback: TOWER_NEW_CONV_COUNTDOWN_SECONDS_DEFAULT,
      className: 'tower-new-conv-countdown-input',
    },
  ]
  return (
    <div className="settings-section tower-new-conv-settings">
      <h3>{t('towerNewConversation.settingsTitle')}</h3>
      <div className="settings-group checkbox-group">
        <label>
          <input
            type="checkbox"
            className="tower-new-conv-enabled"
            checked={enabled}
            onChange={e => settingsStore.setTowerAutoNewConversation(e.target.checked)}
          />
          {t('towerNewConversation.settingsEnabled')}
        </label>
        <p className="settings-hint">{t('towerNewConversation.settingsEnabledHint')}</p>
      </div>
      {fields.map(field => <NumberInput key={field.key} field={field} settings={settings} disabled={!enabled} />)}
    </div>
  )
}
