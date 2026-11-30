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
 * Now: kept per tab in memory, shown in both cases; dropped on the tab's PTY exit, on a new PTY of the tab (⏻ restart,
 * `onPtySpawned`), on the Terminal Server recovery, or on ✕. T1036: no longer on main sending the tab's hooks status
 * again — agy loads the plugin's hooks into the running session (status `ok` before any ⏻) while BAT MCP still needs ⏻.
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
import { agyPluginHooksLive, agyPluginInstallDoneVariant, agyPluginInstallMessage, resetLocalBatWindowCache } from '../../lib/agy-plugin-install'
import { resetPtyReplayRegistry, restartOrCreatePty } from '../../lib/pty-replay'
import fs from 'node:fs'
import path from 'node:path'
import type { AgyPluginInstallResult } from '../../types/agy-plugin-install'

const MISSING = { state: 'none', reason: 'agy-plugin-missing' } as const
const OK_AGY = { state: 'ok', origin: 'plugin', set: 1, agent: 'antigravity' } as const
let install: ReturnType<typeof vi.fn>
let hooksListeners: Array<(info: { id: string; hooksStatus: unknown }) => void>
let exitListeners: Array<(id: string, code: number) => void>
let serverStatusListeners: Array<(status: string) => void>
let customArgs: string
const log = vi.fn()

/** What main sends: `terminal:hooks-status` reaches every subscriber (hooks-status-store and the install store). */
function mainSendsHooksStatus(id: string, hooksStatus: unknown) {
  act(() => { for (const listener of hooksListeners) listener({ id, hooksStatus }) })
}
function mainSendsExit(id: string) {
  act(() => { for (const listener of exitListeners) listener(id, 0) })
}
function mainSendsServerStatus(status: string) {
  act(() => { for (const listener of serverStatusListeners) listener(status) })
}
/** ⏻ on the tab: the renderer's `restartOrCreatePty` (pty:restart answers true → a new PTY of the same id). */
async function restartTab(id: string) {
  const api = { restart: vi.fn(async () => true), create: vi.fn(async () => ({ ok: true, created: true })) }
  await act(async () => { await restartOrCreatePty({ id, cwd: '/tmp/ws', type: 'terminal', agentPreset: 'antigravity-cli' }, api as never) })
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
  serverStatusListeners = []
  customArgs = ''
  log.mockClear()
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log },
    platform: 'win32',
    pty: {
      onHooksStatus: vi.fn((cb: (info: { id: string; hooksStatus: unknown }) => void) => { hooksListeners.push(cb); return () => {} }),
      onExit: vi.fn((cb: (id: string, code: number) => void) => { exitListeners.push(cb); return () => {} }),
    },
    terminalServer: { onStatusChange: vi.fn((cb: (status: string) => void) => { serverStatusListeners.push(cb); return () => {} }) },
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
  resetPtyReplayRegistry()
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

  it('⏻ (a new PTY of the tab, `onPtySpawned`) → the result goes; the line follows the status', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    await restartTab('agy')
    expect(resultEl()).toBeNull()
    expect(getAgyPluginInstall('agy')).toBeNull()
    await waitFor(() => expect(button()).not.toBeNull()) // still missing → the hint and「Install」are back
    // the plugin reports on the new PTY → ok → nothing shown
    mainSendsHooksStatus('agy', OK_AGY)
    expect(line()).toBeNull()
    expect(log.mock.calls.map(c => String(c[0])).filter(m => m.startsWith('[agy-plugin] install result cleared'))).toEqual([
      '[agy-plugin] install result cleared terminal=agy cause=new-pty',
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
    await restartTab('agy') // ⏻ while agy plugin install runs: the new agy started without the plugin
    mainSendsServerStatus('recovering')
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

describe('T1036 (BUG-248): agy loads the plugin\'s hooks while it runs — the line stays until the PTY is replaced', () => {
  it('🔴 repro: same PTY, the hooks status turns ok after the install → the line stays and says hooks run, BAT MCP needs ⏻', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    expect(resultEl()!.textContent).toBe(en.hooksStatus.agyInstall.done)
    // T1035 R-3: the running agy loads the new plugin → `[hooks] agy plugin reports` → main sends `ok:plugin`
    mainSendsHooksStatus('agy', OK_AGY)
    // before T1036: `cause=hooks-status` → the whole line was gone (no hint for `ok`) and nothing said ⏻
    expect(getAgyPluginInstall('agy')?.phase).toBe('done')
    expect(resultEl()?.dataset.agyPluginInstallResult).toBe('ok')
    expect(resultEl()!.textContent).toBe(en.hooksStatus.agyInstall.doneHooksLive)
    expect(line()!.dataset.inboxHooks).toBe('agy-plugin-install')
    expect(button()).toBeNull()
    expect(log.mock.calls.map(c => String(c[0])).some(m => m.startsWith('[agy-plugin] install result cleared'))).toBe(false)
  })

  it('a declared Tower: the hooks-live text keeps the Tower variant (auto / manual /control-tower)', async () => {
    act(() => {
      applyTowerContract({ id: 'tw', role: 'tower', towerContract: 2 })
      applyTowerContract({ id: 'tw2', role: 'tower', towerContract: 2 })
      applyHooksStatus({ id: 'tw', hooksStatus: MISSING })
      applyHooksStatus({ id: 'tw2', hooksStatus: MISSING })
    })
    const view = render(<InboxHooksHint terminalId="tw" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    mainSendsHooksStatus('tw', OK_AGY)
    expect(resultEl()!.textContent).toBe(en.hooksStatus.agyInstall.doneTowerAutoHooksLive)
    view.rerender(<InboxHooksHint terminalId="tw2" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    mainSendsHooksStatus('tw2', OK_AGY)
    expect(resultEl()!.textContent).toBe(en.hooksStatus.agyInstall.doneTowerManualHooksLive)
  })

  it('any number of same-PTY hooks status changes keep it (ok → none → ok)', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    mainSendsHooksStatus('agy', OK_AGY)
    mainSendsHooksStatus('agy', MISSING)
    expect(resultEl()!.textContent).toBe(en.hooksStatus.agyInstall.done)
    expect(button()).toBeNull() // installed: no second「Install」while the result is shown
    mainSendsHooksStatus('agy', OK_AGY)
    expect(resultEl()!.textContent).toBe(en.hooksStatus.agyInstall.doneHooksLive)
  })

  it('⏻ after the hot load → cleared (new-pty); the new PTY\'s ok shows nothing', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    mainSendsHooksStatus('agy', OK_AGY)
    await restartTab('agy')
    expect(getAgyPluginInstall('agy')).toBeNull()
    expect(line()).toBeNull()
  })

  it('a new PTY of another tab does not touch this one', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    await restartTab('tw2')
    expect(getAgyPluginInstall('agy')?.phase).toBe('done')
  })

  it('the Terminal Server recovery (`recovering`) drops every finished result; other statuses do not', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    mainSendsServerStatus('recovered')
    mainSendsServerStatus('failed')
    expect(getAgyPluginInstall('agy')?.phase).toBe('done')
    mainSendsServerStatus('recovering')
    expect(getAgyPluginInstall('agy')).toBeNull()
    expect(log.mock.calls.map(c => String(c[0]))).toContain('[agy-plugin] install result cleared terminal=agy cause=recovery')
  })

  it('the PTY ends (pty:exit) after the hot load → cleared', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    mainSendsHooksStatus('agy', OK_AGY)
    mainSendsExit('agy')
    expect(getAgyPluginInstall('agy')).toBeNull()
    expect(line()).toBeNull()
  })

  it('✕ on the line after the hot load → cleared, nothing left (hooks ok)', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await pressInstall({ ok: true, pluginVersion: '1.0.0' })
    mainSendsHooksStatus('agy', OK_AGY)
    fireEvent.click(document.querySelector('[data-agy-plugin-install-dismiss]') as HTMLButtonElement)
    expect(getAgyPluginInstall('agy')).toBeNull()
    expect(line()).toBeNull()
  })

  it('agyPluginHooksLive: only the agy plugin\'s ok without plugin-outdated', () => {
    expect(agyPluginHooksLive(null)).toBe(false)
    expect(agyPluginHooksLive(MISSING)).toBe(false)
    expect(agyPluginHooksLive(OK_AGY)).toBe(true)
    expect(agyPluginHooksLive({ ...OK_AGY, reason: 'plugin-outdated' })).toBe(false) // update: the old hooks still run
    expect(agyPluginHooksLive({ state: 'ok', origin: 'injected', set: 2 })).toBe(false) // claude
    expect(agyPluginInstallMessage({ ok: true, pluginVersion: '1.0.0' }, 'tab', true).key).toBe('hooksStatus.agyInstall.doneHooksLive')
    expect(agyPluginInstallMessage({ ok: false, reason: 'timeout', exitCode: null }, 'tab', true).key).toBe('hooksStatus.agyInstall.failed')
  })

  it('three locales: the hooks-live lines say hooks run, name BAT MCP and ⏻', () => {
    for (const locale of [en, zhTW, zhCN]) {
      const a = locale.hooksStatus.agyInstall
      for (const text of [a.doneHooksLive, a.doneTowerAutoHooksLive, a.doneTowerManualHooksLive]) {
        expect(text).toContain('hooks')
        expect(text).toContain('BAT MCP')
        expect(text).toContain('⏻')
      }
      expect(a.doneTowerAutoHooksLive).toContain('/control-tower')
      expect(a.doneTowerManualHooksLive).toContain('/control-tower')
    }
  })

  it('source guard: the store no longer subscribes to the hooks status', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../stores/agy-plugin-install-store.ts'), 'utf8')
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    expect(code).not.toMatch(/onHooksStatus|hooks-status'/)
    expect(code).toMatch(/onPtySpawned\(/)
    expect(code).toMatch(/onStatusChange\?\.\(/)
  })
})
