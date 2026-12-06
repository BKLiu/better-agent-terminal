import { useTranslation } from 'react-i18next'
import type { AppSettings } from '../types'
import { settingsStore } from '../stores/settings-store'
import {
  WORKER_ALERT_KINDS,
  WORKER_ALERT_SOUNDS,
  hasWorkerAlertSound,
  normalizeWorkerAlertSettings,
  type WorkerAlertConfig,
  type WorkerAlertKind,
  type WorkerAlertSound,
} from '../lib/worker-alerts'
import { forgetCustomSound, playWorkerAlertSound } from '../lib/alert-sound'

/**
 * T1057: Settings → Notifications → Worker / Tower alerts (src/lib/worker-alerts.ts). Per kind
 * (question / complete / towerReply) a sound — off, built-in, or a local file picked through main —
 * its volume, a preview and a system notification; plus "also while BAT is in the foreground".
 * Everything is off by default. Separate from the Claude Agent panel notification above (its hint says so).
 */
export function WorkerAlertsSection({ settings }: { settings: AppSettings }) {
  const { t } = useTranslation()
  const alerts = normalizeWorkerAlertSettings(settings.workerAlerts)
  return (
    <div className="worker-alerts-settings" data-worker-alerts-section>
      <div className="settings-group">
        <label style={{ fontWeight: 600 }}>{t('settings.workerAlerts.title')}</label>
        <p className="settings-hint">{t('settings.workerAlerts.hint')}</p>
      </div>
      {WORKER_ALERT_KINDS.map(kind => (
        <WorkerAlertKindSettings key={kind} kind={kind} config={alerts[kind]} />
      ))}
      <div className="settings-group checkbox-group">
        <label>
          <input
            type="checkbox"
            checked={alerts.alsoWhenFocused}
            onChange={e => settingsStore.setWorkerAlertsAlsoWhenFocused(e.target.checked)}
          />
          {t('settings.workerAlerts.alsoWhenFocused')}
        </label>
        <p className="settings-hint">{t('settings.workerAlerts.alsoWhenFocusedHint')}</p>
      </div>
    </div>
  )
}

function fileName(p: string): string {
  return p.split(/[\\/]/).pop() || p
}

function WorkerAlertKindSettings({ kind, config }: { kind: WorkerAlertKind; config: WorkerAlertConfig }) {
  const { t } = useTranslation()
  const set = (patch: Partial<WorkerAlertConfig>) => settingsStore.setWorkerAlertConfig(kind, patch)
  const chooseFile = async () => {
    const picked = await window.electronAPI.workerAlert.selectSound()
    if (!picked) return
    forgetCustomSound(config.customSoundPath)
    forgetCustomSound(picked)
    set({ sound: 'custom', customSoundPath: picked })
  }
  return (
    <div className="settings-group" data-worker-alert={kind}>
      <label>{t(`settings.workerAlerts.${kind}.title`)}</label>
      <p className="settings-hint">{t(`settings.workerAlerts.${kind}.hint`)}</p>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <select
          aria-label={t('settings.workerAlerts.sound')}
          value={config.sound}
          onChange={e => set({ sound: e.target.value as WorkerAlertSound })}
        >
          {WORKER_ALERT_SOUNDS.map(sound => (
            <option key={sound} value={sound}>{t(`settings.workerAlerts.sounds.${sound}`)}</option>
          ))}
        </select>
        {config.sound === 'custom' && (
          <>
            <button type="button" className="action-btn" onClick={() => { void chooseFile() }}>
              {t('settings.workerAlerts.chooseFile')}
            </button>
            <span className="settings-hint" title={config.customSoundPath} style={{ margin: 0 }}>
              {config.customSoundPath ? fileName(config.customSoundPath) : t('settings.workerAlerts.noFile')}
            </span>
          </>
        )}
        <button
          type="button"
          className="action-btn"
          disabled={!hasWorkerAlertSound(config)}
          onClick={() => { void playWorkerAlertSound(config) }}
        >
          {t('settings.workerAlerts.preview')}
        </button>
      </div>
      {config.sound !== 'off' && (
        <>
          <label>{t('settings.workerAlerts.volume', { volume: config.volume })}</label>
          <input
            type="range"
            min="0"
            max="100"
            aria-label={t('settings.workerAlerts.volumeLabel')}
            value={config.volume}
            onChange={e => set({ volume: Number(e.target.value) })}
          />
        </>
      )}
      <div className="checkbox-group">
        <label>
          <input
            type="checkbox"
            checked={config.systemNotification}
            onChange={e => set({ systemNotification: e.target.checked })}
          />
          {t('settings.workerAlerts.systemNotification')}
        </label>
      </div>
    </div>
  )
}
