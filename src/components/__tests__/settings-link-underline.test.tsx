/**
 * T1056 (D705): Settings → Appearance "Link underline".
 *  - default is `default` (xterm as is); the strength slider is hidden for `default` / `none`
 *  - choosing a style / strength saves `terminalLinkUnderline` through `settingsStore.save()`
 *  - three locales have the strings, one label per style
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { settingsStore } from '../../stores/settings-store'
import { LINK_UNDERLINE_STYLES } from '../../lib/terminal-link-underline'
import { SettingsPanel } from '../SettingsPanel'

/** Permissive electronAPI stand-in (same shape as settings-headless-login-path.test.tsx). */
function permissiveApi(overrides: Record<string, Record<string, unknown>>): Record<string, unknown> {
  const leaf = (name: string) => vi.fn((..._args: unknown[]) => (name.startsWith('on') ? () => {} : Promise.resolve(undefined)))
  const namespace = (ns: string) => {
    const cache: Record<string, unknown> = { ...(overrides[ns] ?? {}) }
    return new Proxy(cache, {
      get(target, prop) {
        if (typeof prop !== 'string' || prop === 'then') return undefined
        if (!(prop in target)) target[prop] = leaf(prop)
        return target[prop]
      },
    })
  }
  const namespaces: Record<string, unknown> = {}
  return new Proxy(namespaces, {
    get(target, prop) {
      if (typeof prop !== 'string' || prop === 'then') return undefined
      if (!(prop in target)) target[prop] = namespace(prop)
      return target[prop]
    },
  })
}

let originalApi: unknown
let save: ReturnType<typeof vi.fn>

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} takeRecords() { return [] } })
  Element.prototype.scrollIntoView = vi.fn()
  await i18n.changeLanguage('en')
  if (!('fonts' in document)) {
    Object.defineProperty(document, 'fonts', { configurable: true, value: { ready: Promise.resolve(), check: () => false } })
  }
})

afterAll(() => {
  vi.unstubAllGlobals()
})

beforeEach(() => {
  originalApi = (window as unknown as { electronAPI?: unknown }).electronAPI
  save = vi.fn(async () => true)
  const api = permissiveApi({
    debug: { log: vi.fn(), isDebugMode: false },
    settings: { save, getLoggingInfo: vi.fn(async () => null), cleanupLogs: vi.fn() },
    agent: { listCustomClis: vi.fn(async () => []) },
    remote: {
      serverStatus: vi.fn(async () => ({ running: false, port: null, clients: [] })),
      clientStatus: vi.fn(async () => ({ connected: false, info: null })),
      listProfiles: vi.fn(async () => ({ profiles: [], activeProfileIds: [] })),
      profileConnectionStates: vi.fn(async () => []),
      onProfileConnectionsChanged: vi.fn(() => () => {}),
    },
    app: { getWindowProfile: vi.fn(async () => 'default') },
    claude: { getStatuslineExtras: vi.fn(async () => ({})) },
  })
  api.platform = 'win32'
  ;(window as unknown as { electronAPI: unknown }).electronAPI = api
})

afterEach(() => {
  cleanup()
  settingsStore.setTerminalLinkUnderline({ style: 'default', strength: 35 })
  ;(window as unknown as { electronAPI?: unknown }).electronAPI = originalApi
})

async function openAppearance(): Promise<void> {
  render(<SettingsPanel onClose={vi.fn()} />)
  await screen.findByRole('heading', { name: en.settings.title })
  fireEvent.click(screen.getByRole('tab', { name: en.settings.tab.appearance }))
  await screen.findByRole('heading', { name: en.settings.appearance })
}

const styleSelect = () => screen.getByLabelText(en.settings.linkUnderline) as HTMLSelectElement
const strengthSlider = () => screen.queryByRole('slider', { name: /Underline strength/ }) as HTMLInputElement | null

describe('Settings: link underline (T1056)', () => {
  test('a new install: default (xterm as is), no strength slider, nothing stored', async () => {
    expect(settingsStore.getSettings().terminalLinkUnderline === undefined || settingsStore.getSettings().terminalLinkUnderline?.style === 'default').toBe(true)
    await openAppearance()
    expect(styleSelect().value).toBe('default')
    expect([...styleSelect().options].map(o => o.value)).toEqual([...LINK_UNDERLINE_STYLES])
    expect(strengthSlider()).toBeNull()
    expect(screen.getByText(en.settings.linkUnderlineHint)).toBeTruthy()
  })

  test('choosing a style saves it; the slider appears and saves the strength', async () => {
    await openAppearance()
    save.mockClear()
    fireEvent.change(styleSelect(), { target: { value: 'dotted' } })
    expect(settingsStore.getTerminalLinkUnderline()).toEqual({ style: 'dotted', strength: 35 })
    expect(JSON.parse(String(save.mock.calls.at(-1)?.[0])).terminalLinkUnderline).toEqual({ style: 'dotted', strength: 35 })
    const slider = strengthSlider()!
    expect(slider).toBeTruthy()
    expect(slider.min).toBe('10')
    expect(slider.max).toBe('100')
    fireEvent.change(slider, { target: { value: '60' } })
    expect(settingsStore.getTerminalLinkUnderline()).toEqual({ style: 'dotted', strength: 60 })
    expect(JSON.parse(String(save.mock.calls.at(-1)?.[0])).terminalLinkUnderline).toEqual({ style: 'dotted', strength: 60 })
    expect(screen.getByText(en.settings.linkUnderlineStrength.replace('{{strength}}', '60'))).toBeTruthy()
  })

  test('none hides the slider; back to default saves default', async () => {
    await openAppearance()
    fireEvent.change(styleSelect(), { target: { value: 'none' } })
    expect(strengthSlider()).toBeNull()
    fireEvent.change(styleSelect(), { target: { value: 'default' } })
    expect(settingsStore.getTerminalLinkUnderline().style).toBe('default')
    expect(JSON.parse(String(save.mock.calls.at(-1)?.[0])).terminalLinkUnderline.style).toBe('default')
  })

  test('the store normalizes what it saves', () => {
    settingsStore.setTerminalLinkUnderline({ style: 'solid', strength: 3 })
    expect(settingsStore.getTerminalLinkUnderline()).toEqual({ style: 'solid', strength: 10 })
    settingsStore.setTerminalLinkUnderline({ style: 'wavy' as never })
    expect(settingsStore.getTerminalLinkUnderline().style).toBe('default')
  })

  test('three locales have the strings', () => {
    for (const locale of [en, zhTW, zhCN]) {
      const s = locale.settings as unknown as Record<string, unknown>
      for (const key of ['linkUnderline', 'linkUnderlineStrength', 'linkUnderlineHint']) {
        expect(typeof s[key]).toBe('string')
        expect((s[key] as string).length).toBeGreaterThan(0)
      }
      expect(s.linkUnderlineStrength as string).toContain('{{strength}}')
      const styles = s.linkUnderlineStyle as Record<string, string>
      for (const style of LINK_UNDERLINE_STYLES) expect(styles[style]?.length).toBeGreaterThan(0)
    }
  })
})
