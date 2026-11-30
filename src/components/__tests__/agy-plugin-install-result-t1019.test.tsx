/**
 * T1019 / BUG-248: the result of the BAT agy plugin's one-click install stays on screen until it no longer applies
 * (src/stores/agy-plugin-install-store.ts, src/components/inbox/InboxHooksHint.tsx, src/lib/agy-plugin-install.ts).
 *
 * Before T1019 the result lived in the hint's component state and the line returned null when the hooks status
 * no longer showed a hint, so after a press the result could vanish with no trace:
 * - the hint is unmounted (a workspace without a Tower shown and back, the Inbox showing「讀取中」or a gate, the
 *   Inbox in the main area left) → on
 *   the next mount the result was gone and「安裝」was back
 * - the hooks status of the tab left the store / no longer gives a hint → the whole line was gone
 * Now: kept per tab in memory, shown in both cases; dropped on the tab's PTY exit, on main sending the tab's hooks
 * status again after the install (⏻ restart / recovery / the plugin's first report), or on ✕.
 * A Tower's success line says to ⏻ the Tower tab, and whether ⏻ runs `/control-tower` again by itself.
 */
import { act } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import zhTW from '../../locales/zh-TW.json'
import zhCN from '../../locales/zh-CN.json'
import { InboxHooksHint } from '../inbox/InboxHooksHint'
import { applyHooksStatus, clearHooksStatus, resetHooksStatusStore } from '../../stores/hooks-status-store'
import { applyTowerContract, resetTowerContractStore } from '../../stores/tower-contract-store'
import { getAgyPluginInstall, resetAgyPluginInstallStore } from '../../stores/agy-plugin-install-store'
import { workspaceStore } from '../../stores/workspace-store'
import { agyPluginInstallDoneVariant, agyPluginInstallMessage, resetLocalBatWindowCache } from '../../lib/agy-plugin-install'
import type { AgyPluginInstallResult } from '../../types/agy-plugin-install'

const MISSING = { state: 'none', reason: 'agy-plugin-missing' } as const
const OK_AGY = { state: 'ok', origin: 'plugin', set: 1, agent: 'antigravity' } as const
let install: ReturnType<typeof vi.fn>
let hooksListeners: Array<(info: { id: string; hooksStatus: unknown }) => void>
let exitListeners: Array<(id: string, code: number) => void>
let customArgs: string
const log = vi.fn()

/** What main sends: `terminal:hooks-status` reaches every subscriber (hooks-status-store and the install store). */
function mainSendsHooksStatus(id: string, hooksStatus: unknown) {
  act(() => { for (const listener of hooksListeners) listener({ id, hooksStatus }) })
}
function mainSendsExit(id: string) {
  act(() => { for (const listener of exitListeners) listener(id, 0) })
}

function seedTerminals(terminals: Array<{ id: string; agentPreset?: string; launchRole?: 'tower' }>) {
  const real = workspaceStore.getState()
  vi.spyOn(workspaceStore, 'getState').mockImplementation(() => ({
    ...real,
    terminals: terminals.map(t => ({
      id: t.id, workspaceId: 'ws', type: 'terminal', title: t.id, cwd: '/tmp/ws', scrollbackBuffer: [],
      ...(t.agentPreset ? { agentPreset: t.agentPreset } : {}),
      ...(t.launchRole ? { launchRole: t.launchRole } : {}),
    })),
  }) as unknown as ReturnType<typeof workspaceStore.getState>)
  vi.spyOn(workspaceStore, 'getEffectiveAgentArgs').mockImplementation(() => customArgs)
}

const button = () => document.querySelector('[data-agy-plugin-install]') as HTMLButtonElement | null
const resultEl = () => document.querySelector('[data-agy-plugin-install-result]') as HTMLElement | null
const line = () => document.querySelector('[data-inbox-hooks]') as HTMLElement | null

async function pressInstall(result: AgyPluginInstallResult) {
  install.mockResolvedValueOnce(result)
  await waitFor(() => expect(button()).not.toBeNull())
  fireEvent.click(button()!)
  await waitFor(() => expect(resultEl()).not.toBeNull())
}

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  resetLocalBatWindowCache()
  install = vi.fn()
  hooksListeners = []
  exitListeners = []
  customArgs = ''
  log.mockClear()
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log },
    platform: 'win32',
    pty: {
      onHooksStatus: vi.fn((cb: (info: { id: string; hooksStatus: unknown }) => void) => { hooksListeners.push(cb); return () => {} }),
      onExit: vi.fn((cb: (id: string, code: number) => void) => { exitListeners.push(cb); return () => {} }),
    },
    shell: { openExternal: vi.fn() },
    app: { getWindowProfile: vi.fn(async () => null) },
    profile: { listLocal: vi.fn(async () => ({ profiles: [], activeProfileIds: [] })) },
    agyPlugin: { install },
  }
  seedTerminals([
    { id: 'agy', agentPreset: 'antigravity-cli' },
    { id: 'tw', agentPreset: 'antigravity-cli', launchRole: 'tower' },
    { id: 'tw2', agentPreset: 'antigravity-cli' },
  ])
})

afterEach(() => {
  cleanup()
  act(() => { resetHooksStatusStore(); resetAgyPluginInstallStore(); resetTowerContractStore() })
  vi.restoreAllMocks()
})

describe('agyPluginInstallDoneVariant / message (T1019)', () => {
  it('not a Tower → tab; a Tower opened as Tower → tower-auto; other Towers → tower-manual', () => {
    expect(agyPluginInstallDoneVariant({ tower: false, launchRole: 'tower', customArgs: '' })).toBe('tab')
    expect(agyPluginInstallDoneVariant({ tower: true, launchRole: 'tower', customArgs: '' })).toBe('tower-auto')
    expect(agyPluginInstallDoneVariant({ tower: true, launchRole: 'tower', customArgs: '--mode plan' })).toBe('tower-auto')
    expect(agyPluginInstallDoneVariant({ tower: true, launchRole: undefined, customArgs: '' })).toBe('tower-manual')
    // custom args that pick a conversation: ⏻ adds no `-i /control-tower` (towerLaunchPrompt `user-args`)
    for (const args of ['--conversation=abc', '-c', '--continue', '-r', '--resume']) {
      expect(agyPluginInstallDoneVariant({ tower: true, launchRole: 'tower', customArgs: args })).toBe('tower-manual')
    }
  })

  it('success keys by variant; failures unchanged; the default is T1015\'s text', () => {
    const ok: AgyPluginInstallResult = { ok: true, pluginVersion: '1.0.0' }
    expect(agyPluginInstallMessage(ok)).toEqual({ key: 'hooksStatus.agyInstall.done', values: {} })
    expect(agyPluginInstallMessage(ok, 'tab').key).toBe('hooksStatus.agyInstall.done')
    expect(agyPluginInstallMessage(ok, 'tower-auto').key).toBe('hooksStatus.agyInstall.doneTowerAuto')
    expect(agyPluginInstallMessage(ok, 'tower-manual').key).toBe('hooksStatus.agyInstall.doneTowerManual')
    expect(agyPluginInstallMessage({ ok: false, reason: 'timeout', exitCode: null }, 'tower-auto').key).toBe('hooksStatus.agyInstall.failed')
  })

  it('three locales: the Tower lines name ⏻, the Tower tab and /control-tower', () => {
    for (const json of [en, zhTW, zhCN]) {
      const block = json.hooksStatus.agyInstall as Record<string, unknown>
      for (const key of ['doneTowerAuto', 'doneTowerManual']) {
        const text = block[key] as string
        expect(text).toContain('⏻')
        expect(text).toContain('/control-tower')
      }
    }
    expect(zhTW.hooksStatus.agyInstall.doneTowerAuto).toContain('塔台分頁')
    expect(zhTW.hooksStatus.agyInstall.doneTowerAuto).toContain('自動')
    expect(zhTW.hooksStatus.agyInstall.doneTowerManual).toContain('自己再下一次')
  })
})

describe('the result stays (BUG-248)', () => {
  it('🔴 the hint is unmounted and mounted again (workspace switch, loading, gate, main-area Inbox tab) → the result is still there, no「Install」again', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    const first = render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    expect(resultEl()!.textContent).toBe(en.hooksStatus.agyInstall.done)
    first.unmount()
    expect(line()).toBeNull()
    render(<InboxHooksHint terminalId="agy" />)
    // before T1019: the component state was gone → no result, and the button came back
    expect(resultEl()?.dataset.agyPluginInstallResult).toBe('ok')
    expect(resultEl()!.textContent).toBe(en.hooksStatus.agyInstall.done)
    await act(async () => { await Promise.resolve() })
    expect(button()).toBeNull()
  })

  it('🔴 the tab\'s hooks status no longer gives a hint (left the store) → the line stays with the result', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    act(() => { clearHooksStatus('agy') })
    // before T1019: `if (!hint || !status) return null` → the whole line vanished, result included
    expect(line()).not.toBeNull()
    expect(resultEl()?.dataset.agyPluginInstallResult).toBe('ok')
    expect(line()!.dataset.inboxHooks).toBe('agy-plugin-install')
  })

  it('switching the selected Tower and back → each tab keeps its own result', async () => {
    act(() => {
      applyHooksStatus({ id: 'agy', hooksStatus: MISSING })
      applyHooksStatus({ id: 'tw2', hooksStatus: MISSING })
    })
    const view = render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    view.rerender(<InboxHooksHint terminalId="tw2" />)
    expect(resultEl()).toBeNull()
    await waitFor(() => expect(button()).not.toBeNull())
    view.rerender(<InboxHooksHint terminalId="agy" />)
    expect(resultEl()?.dataset.agyPluginInstallResult).toBe('ok')
  })

  it('⏻ (main sends the tab\'s hooks status again, a new PTY) → the result goes; the line follows the new status', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    mainSendsHooksStatus('agy', MISSING) // ⏻: main re-declares the Tower on the new PTY and sends its status
    expect(resultEl()).toBeNull()
    expect(getAgyPluginInstall('agy')).toBeNull()
    await waitFor(() => expect(button()).not.toBeNull()) // still missing → the hint and「Install」are back
    // the plugin reports on the new PTY → ok → nothing shown
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    mainSendsHooksStatus('agy', OK_AGY)
    expect(line()).toBeNull()
    expect(log.mock.calls.map(c => String(c[0])).filter(m => m.startsWith('[agy-plugin] install result cleared'))).toEqual([
      '[agy-plugin] install result cleared terminal=agy cause=hooks-status',
      '[agy-plugin] install result cleared terminal=agy cause=hooks-status',
    ])
  })

  it('the PTY ends (pty:exit, also ✕ on the tab) → the result goes', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    mainSendsExit('agy')
    expect(getAgyPluginInstall('agy')).toBeNull()
    expect(line()).toBeNull() // hooks-status-store also drops the tab on exit
  })

  it('✕ on the result line closes it (the hint stays)', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    const dismiss = document.querySelector('[data-agy-plugin-install-dismiss]') as HTMLButtonElement
    expect(dismiss.getAttribute('aria-label')).toBe(en.common.close)
    fireEvent.click(dismiss)
    expect(resultEl()).toBeNull()
    expect(line()!.dataset.inboxHooks).toBe('agy-plugin-missing')
    await waitFor(() => expect(button()).not.toBeNull())
  })

  it('an event while the install still runs does not drop it: the result shows when it finishes', async () => {
    let resolve: (r: AgyPluginInstallResult) => void = () => {}
    install.mockImplementationOnce(() => new Promise<AgyPluginInstallResult>(r => { resolve = r }))
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await waitFor(() => expect(button()).not.toBeNull())
    fireEvent.click(button()!)
    await waitFor(() => expect(button()!.disabled).toBe(true))
    mainSendsHooksStatus('agy', MISSING) // ⏻ while agy plugin install runs: the new agy started without the plugin
    expect(getAgyPluginInstall('agy')).toEqual({ phase: 'running' })
    await act(async () => { resolve({ ok: true, pluginVersion: '1.0.0' }) })
    expect(resultEl()?.dataset.agyPluginInstallResult).toBe('ok')
  })

  it('failure: the reason shows, stays after a remount, and the button stays to try again', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    const first = render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: false, reason: 'exit', exitCode: 1, detail: 'Error: bad target' })
    expect(resultEl()!.textContent).toBe('Install failed (agy plugin install exit 1). Error: bad target')
    first.unmount()
    render(<InboxHooksHint terminalId="agy" />)
    expect(resultEl()?.dataset.agyPluginInstallResult).toBe('failed')
    await waitFor(() => expect(button()).not.toBeNull())
    // pressing again replaces it
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    await waitFor(() => expect(resultEl()?.dataset.agyPluginInstallResult).toBe('ok'))
    expect(install).toHaveBeenCalledTimes(2)
  })

  it('logs codes only (tab id prefix, result), never the detail line', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: false, reason: 'exit', exitCode: 1, detail: 'Error: secret-ish path' })
    const lines = log.mock.calls.map(c => String(c[0]))
    expect(lines).toContain('[agy-plugin] install result kept terminal=agy result=exit')
    expect(lines.join('\n')).not.toContain('secret-ish')
  })
})

describe('the success text names the next step (T1019)', () => {
  it('a declared Tower opened as Tower → ⏻ the Tower tab, /control-tower runs again by itself', async () => {
    act(() => {
      applyTowerContract({ id: 'tw', role: 'tower', towerContract: 2 })
      applyHooksStatus({ id: 'tw', hooksStatus: MISSING })
    })
    render(<InboxHooksHint terminalId="tw" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    expect(resultEl()!.textContent).toBe(en.hooksStatus.agyInstall.doneTowerAuto)
  })

  it('a declared Tower whose ⏻ adds no /control-tower (not opened as Tower, or custom args resume) → run it yourself', async () => {
    act(() => {
      applyTowerContract({ id: 'tw2', role: 'tower', towerContract: 2 })
      applyHooksStatus({ id: 'tw2', hooksStatus: MISSING })
    })
    const view = render(<InboxHooksHint terminalId="tw2" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    expect(resultEl()!.textContent).toBe(en.hooksStatus.agyInstall.doneTowerManual)
    view.unmount()
    customArgs = '--conversation=abc'
    act(() => {
      applyTowerContract({ id: 'tw', role: 'tower', towerContract: 2 })
      applyHooksStatus({ id: 'tw', hooksStatus: MISSING })
    })
    render(<InboxHooksHint terminalId="tw" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    expect(resultEl()!.textContent).toBe(en.hooksStatus.agyInstall.doneTowerManual)
  })

  it('not a declared Tower → T1015\'s text (⏻ this tab or open a new agy tab)', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    expect(resultEl()!.textContent).toBe(en.hooksStatus.agyInstall.done)
  })
})
