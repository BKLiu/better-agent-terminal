/**
 * T1060 (T1059 W1, D708): Settings "Codex default model".
 *  - a model id is saved (trimmed); clearing saves `undefined`
 *  - a value that is not a model id shows a hint and is not saved
 *  - three locales have the strings; the field sits after "Default effort" in SettingsPanel
 */
import * as fs from 'node:fs'
import * as path from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { settingsStore } from '../../stores/settings-store'
import { CodexDefaultModelField } from '../SettingsPanel'

let save: ReturnType<typeof vi.spyOn>

beforeAll(async () => {
  await i18n.changeLanguage('en')
})
beforeEach(() => {
  save = vi.spyOn(settingsStore, 'save').mockResolvedValue(undefined as never)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('CodexDefaultModelField', () => {
  it('saves a model id (trimmed, case kept); clearing → undefined', () => {
    render(<CodexDefaultModelField value={undefined} />)
    const input = screen.getByLabelText('Codex default model') as HTMLInputElement
    expect(input.placeholder).toBe('e.g. gpt-5.5')
    fireEvent.change(input, { target: { value: ' GPT-5.4 ' } })
    expect(settingsStore.getSettings().codexDefaultModel).toBe('GPT-5.4')
    expect(screen.queryByRole('alert')).toBeNull()
    fireEvent.change(input, { target: { value: '' } })
    expect(settingsStore.getSettings().codexDefaultModel).toBeUndefined()
    expect(save).toHaveBeenCalledTimes(2)
  })

  it('an invalid value: hint shown, not saved, previous value kept', () => {
    fireEvent.change(render(<CodexDefaultModelField value={undefined} />).getByLabelText('Codex default model'), { target: { value: 'gpt-5.4' } })
    const input = screen.getByLabelText('Codex default model') as HTMLInputElement
    save.mockClear()
    fireEvent.change(input, { target: { value: 'gpt 5' } })
    expect(input.value).toBe('gpt 5')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByRole('alert').textContent).toBe(en.settings.codexDefaultModelInvalid)
    expect(settingsStore.getSettings().codexDefaultModel).toBe('gpt-5.4')
    expect(save).not.toHaveBeenCalled()
    fireEvent.change(input, { target: { value: 'gpt-oss:20b' } })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(settingsStore.getSettings().codexDefaultModel).toBe('gpt-oss:20b')
  })

  it('shows the saved value', () => {
    render(<CodexDefaultModelField value="o3" />)
    expect((screen.getByLabelText('Codex default model') as HTMLInputElement).value).toBe('o3')
  })
})

describe('strings and placement', () => {
  it('three locales have the four keys', () => {
    for (const locale of [en, zhTW, zhCN]) {
      for (const key of ['codexDefaultModel', 'codexDefaultModelPlaceholder', 'codexDefaultModelHint', 'codexDefaultModelInvalid'] as const) {
        expect(typeof locale.settings[key], key).toBe('string')
        expect(locale.settings[key].length, key).toBeGreaterThan(0)
      }
    }
    // the hint tells all three things: empty, filled in, custom args win
    expect(zhTW.settings.codexDefaultModelHint).toMatch(/留空/)
    expect(zhTW.settings.codexDefaultModelHint).toMatch(/填寫後/)
    expect(zhTW.settings.codexDefaultModelHint).toMatch(/啟動參數為準/)
  })

  it('SettingsPanel renders the field right after "Default effort"', () => {
    const source = fs.readFileSync(path.resolve(__dirname, '..', 'SettingsPanel.tsx'), 'utf8')
    const effort = source.indexOf("t('settings.defaultEffortHint')")
    const field = source.indexOf('<CodexDefaultModelField value={settings.codexDefaultModel} />')
    expect(effort).toBeGreaterThan(-1)
    expect(field).toBeGreaterThan(effort)
    expect(source.slice(effort, field)).not.toMatch(/settings-group/)
  })
})
