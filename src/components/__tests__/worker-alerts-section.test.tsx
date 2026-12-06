/**
 * T1057: Settings → Notifications → Worker / Tower alerts (WorkerAlertsSection).
 *   - absent settings → every kind (question / complete / towerReply) off, preview disabled, no volume
 *     slider, no file button, no system notification, "also when focused" off
 *   - choosing a sound / volume / the system notification / "also when focused" goes through settingsStore
 *   - a picked custom file is stored with sound `custom`; a cancelled pick changes nothing
 *   - the three locales carry the same keys
 */
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import i18n from '../../i18n'
import { WorkerAlertsSection } from '../WorkerAlertsSection'
import { settingsStore } from '../../stores/settings-store'
import type { AppSettings } from '../../types'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

let selectSound: ReturnType<typeof vi.fn>
beforeEach(() => {
  selectSound = vi.fn(async () => 'C:\\sounds\\done.wav')
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    workerAlert: { selectSound, readSound: vi.fn(), notify: vi.fn(), hasFocusedWindow: vi.fn() },
  }
})

afterEach(() => {
  vi.restoreAllMocks()
})

const renderSection = (workerAlerts?: unknown) =>
  render(<WorkerAlertsSection settings={{ workerAlerts } as unknown as AppSettings} />)

const block = (kind: 'question' | 'complete' | 'towerReply') => document.querySelector(`[data-worker-alert="${kind}"]`) as HTMLElement

describe('WorkerAlertsSection', () => {
  test('absent settings → all off: preview disabled, no slider / file button, unchecked', () => {
    renderSection()
    for (const kind of ['question', 'complete', 'towerReply'] as const) {
      const b = within(block(kind))
      expect((b.getByRole('combobox') as HTMLSelectElement).value).toBe('off')
      expect(b.getByRole('button', { name: 'Preview' })).toBeDisabled()
      expect(b.queryByRole('slider')).toBeNull()
      expect(b.queryByRole('button', { name: 'Choose file…' })).toBeNull()
      expect(b.getByRole('checkbox')).not.toBeChecked()
    }
    expect(screen.getByRole('checkbox', { name: 'Alert even when BAT is in the foreground' })).not.toBeChecked()
    expect(screen.getByText(/Separate from the Agent notification above/)).toBeInTheDocument()
  })

  test('changes go through settingsStore for the right kind', () => {
    const setConfig = vi.spyOn(settingsStore, 'setWorkerAlertConfig').mockImplementation(() => {})
    const setFocused = vi.spyOn(settingsStore, 'setWorkerAlertsAlsoWhenFocused').mockImplementation(() => {})
    renderSection({ complete: { sound: 'chime', volume: 40 } })
    const complete = within(block('complete'))
    expect(complete.getByRole('button', { name: 'Preview' })).toBeEnabled()
    expect(complete.getByText('Volume: 40%')).toBeInTheDocument()
    fireEvent.change(complete.getByRole('slider'), { target: { value: '80' } })
    expect(setConfig).toHaveBeenLastCalledWith('complete', { volume: 80 })
    fireEvent.change(within(block('towerReply')).getByRole('combobox'), { target: { value: 'ding' } })
    expect(setConfig).toHaveBeenLastCalledWith('towerReply', { sound: 'ding' })
    fireEvent.click(complete.getByRole('checkbox'))
    expect(setConfig).toHaveBeenLastCalledWith('complete', { systemNotification: true })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Alert even when BAT is in the foreground' }))
    expect(setFocused).toHaveBeenCalledWith(true)
  })

  test('custom: the picked file is stored; a cancelled pick changes nothing', async () => {
    const setConfig = vi.spyOn(settingsStore, 'setWorkerAlertConfig').mockImplementation(() => {})
    renderSection({ question: { sound: 'custom' } })
    const question = within(block('question'))
    expect(question.getByText('No file chosen')).toBeInTheDocument()
    expect(question.getByRole('button', { name: 'Preview' })).toBeDisabled()
    fireEvent.click(question.getByRole('button', { name: 'Choose file…' }))
    await waitFor(() => expect(setConfig).toHaveBeenCalledWith('question', { sound: 'custom', customSoundPath: 'C:\\sounds\\done.wav' }))
    selectSound.mockResolvedValueOnce(null)
    setConfig.mockClear()
    fireEvent.click(question.getByRole('button', { name: 'Choose file…' }))
    await waitFor(() => expect(selectSound).toHaveBeenCalledTimes(2))
    expect(setConfig).not.toHaveBeenCalled()
  })

  test('the store setters persist a normalized value', () => {
    const save = vi.spyOn(settingsStore, 'save').mockImplementation(async () => {})
    settingsStore.setWorkerAlertConfig('towerReply', { sound: 'ding', volume: 500 })
    expect(settingsStore.getWorkerAlerts().towerReply).toEqual({ sound: 'ding', volume: 100, systemNotification: false })
    settingsStore.setWorkerAlertsAlsoWhenFocused(true)
    expect(settingsStore.getWorkerAlerts().alsoWhenFocused).toBe(true)
    expect(save).toHaveBeenCalledTimes(2)
    settingsStore.setWorkerAlertConfig('towerReply', { sound: 'off' })
    settingsStore.setWorkerAlertsAlsoWhenFocused(false)
  })
})

describe('locales', () => {
  type Tree = { [key: string]: string | Tree }
  const keys = (tree: Tree, prefix = ''): string[] =>
    Object.entries(tree).flatMap(([k, v]) => (typeof v === 'string' ? [`${prefix}${k}`] : keys(v, `${prefix}${k}.`))).sort()
  const section = (locale: unknown) => (locale as { settings: { workerAlerts: Tree } }).settings.workerAlerts

  test('en / zh-TW / zh-CN carry the same workerAlerts keys', () => {
    const base = keys(section(en))
    expect(base.length).toBeGreaterThan(20)
    expect(keys(section(zhTW))).toEqual(base)
    expect(keys(section(zhCN))).toEqual(base)
  })
})
