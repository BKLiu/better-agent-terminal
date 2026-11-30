/**
 * T1015 (U-112: B, D609): the「安裝」/「更新」button of the Inbox hooks hint (src/components/inbox/InboxHooksHint.tsx,
 * src/lib/agy-plugin-install.ts).
 *
 * - 🔴 only a local window × an `antigravity-cli` tab × `none (agy-plugin-missing)` (install) / the agy plugin's
 *   `plugin-outdated` (update); a remote-profile window, a claude tab, other statuses → no button
 * - only the press calls `agyPlugin.install` (nothing on render); while it runs the button is disabled
 * - result line: success → ⏻ to apply (the button goes, the tab is not re-opened); failures → reason / exit code
 * - claude's hint (text, link, no button) is unchanged
 */
import { act } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import { InboxHooksHint } from '../inbox/InboxHooksHint'
import { applyHooksStatus, resetHooksStatusStore } from '../../stores/hooks-status-store'
import { resetAgyPluginInstallStore } from '../../stores/agy-plugin-install-store'
import { workspaceStore } from '../../stores/workspace-store'
import { agyPluginInstallAction, agyPluginInstallMessage, isLocalBatWindow, resetLocalBatWindowCache } from '../../lib/agy-plugin-install'
import type { AgyPluginInstallResult } from '../../types/agy-plugin-install'

const MISSING = { state: 'none', reason: 'agy-plugin-missing' } as const
const OUTDATED = { state: 'ok', origin: 'plugin', set: 1, reason: 'plugin-outdated', agent: 'antigravity' } as const
const openExternal = vi.fn()
let install: ReturnType<typeof vi.fn>
let windowProfile: string | null

function seedTerminals(terminals: Array<{ id: string; agentPreset?: string }>) {
  const real = workspaceStore.getState()
  vi.spyOn(workspaceStore, 'getState').mockImplementation(() => ({
    ...real,
    terminals: terminals.map(t => ({ id: t.id, workspaceId: 'ws', type: 'terminal', title: t.id, cwd: '/tmp/ws', scrollbackBuffer: [], ...(t.agentPreset ? { agentPreset: t.agentPreset } : {}) })),
  }) as unknown as ReturnType<typeof workspaceStore.getState>)
}

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  resetLocalBatWindowCache()
  windowProfile = null
  install = vi.fn()
  openExternal.mockClear()
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    platform: 'win32',
    pty: { onHooksStatus: vi.fn(() => () => {}), onExit: vi.fn(() => () => {}) },
    shell: { openExternal },
    app: { getWindowProfile: vi.fn(async () => windowProfile) },
    profile: { listLocal: vi.fn(async () => ({ profiles: [{ id: 'local-1', type: 'local' }, { id: 'ssh-1', type: 'remote' }], activeProfileIds: [] })) },
    agyPlugin: { install },
  }
  seedTerminals([{ id: 'agy', agentPreset: 'antigravity-cli' }, { id: 'cl', agentPreset: 'claude-cli' }, { id: 'sh' }])
})

afterEach(() => {
  cleanup()
  act(() => { resetHooksStatusStore(); resetAgyPluginInstallStore() }) // T1019: the result now lives in a store
  vi.restoreAllMocks()
})

const button = () => document.querySelector('[data-agy-plugin-install]') as HTMLButtonElement | null

describe('agyPluginInstallAction', () => {
  it('install / update only for a local antigravity-cli tab with the two statuses', () => {
    expect(agyPluginInstallAction(MISSING, 'antigravity-cli', true)).toBe('install')
    expect(agyPluginInstallAction(OUTDATED, 'antigravity-cli', true)).toBe('update')
    expect(agyPluginInstallAction(MISSING, 'antigravity-cli', false)).toBeNull()
    expect(agyPluginInstallAction(OUTDATED, 'antigravity-cli', false)).toBeNull()
    for (const preset of ['claude-cli', 'codex-cli', undefined, null]) {
      expect(agyPluginInstallAction(MISSING, preset, true)).toBeNull()
      expect(agyPluginInstallAction(OUTDATED, preset, true)).toBeNull()
    }
    // claude's plugin-outdated (no agent), ok, other none reasons → no button
    expect(agyPluginInstallAction({ state: 'ok', origin: 'plugin', set: 1, reason: 'plugin-outdated' }, 'antigravity-cli', true)).toBeNull()
    expect(agyPluginInstallAction({ state: 'ok', origin: 'plugin', set: 1, agent: 'antigravity' }, 'antigravity-cli', true)).toBeNull()
    expect(agyPluginInstallAction({ state: 'none', reason: 'not-launched-by-bat' }, 'antigravity-cli', true)).toBeNull()
    expect(agyPluginInstallAction(null, 'antigravity-cli', true)).toBeNull()
  })

  it('messages: done / exit code / reason', () => {
    expect(agyPluginInstallMessage({ ok: true, pluginVersion: '1.0.0' })).toEqual({ key: 'hooksStatus.agyInstall.done', values: {} })
    expect(agyPluginInstallMessage({ ok: false, reason: 'exit', exitCode: 2, detail: 'Error: x' })).toEqual({ key: 'hooksStatus.agyInstall.failedExit', values: { code: '2', detail: 'Error: x' } })
    expect(agyPluginInstallMessage({ ok: false, reason: 'timeout', exitCode: null })).toEqual({ key: 'hooksStatus.agyInstall.failed', values: { reasonKey: 'hooksStatus.agyInstall.reason.timeout', detail: '' } })
  })

  it('isLocalBatWindow: unbound / local profile → true; remote / unknown profile / failure → false', async () => {
    const lookup = (id: string | null, fail = false) => ({
      getWindowProfile: async () => { if (fail) throw new Error('x'); return id },
      listLocal: async () => ({ profiles: [{ id: 'local-1', type: 'local' }, { id: 'ssh-1', type: 'remote' }] }),
    })
    for (const [id, want] of [[null, true], ['local-1', true], ['ssh-1', false], ['gone', false]] as const) {
      resetLocalBatWindowCache()
      await expect(isLocalBatWindow(lookup(id))).resolves.toBe(want)
    }
    resetLocalBatWindowCache()
    await expect(isLocalBatWindow(lookup(null, true))).resolves.toBe(false)
    // a failure is not cached
    await expect(isLocalBatWindow(lookup(null))).resolves.toBe(true)
  })
})

describe('InboxHooksHint button (T1015)', () => {
  it('agy-plugin-missing on a local agy tab →「Install」; nothing runs until it is pressed', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await waitFor(() => expect(button()).not.toBeNull())
    expect(button()!.textContent).toBe(en.hooksStatus.agyInstall.install)
    expect(button()!.dataset.agyPluginInstall).toBe('install')
    expect(install).not.toHaveBeenCalled()
    // the「How to fix」link is still there
    expect(screen.getByText(en.hooksStatus.help)).toBeTruthy()
  })

  it('press → disabled while running → success line, the button goes (no tab re-open)', async () => {
    let resolve: (r: AgyPluginInstallResult) => void = () => {}
    install.mockImplementation(() => new Promise<AgyPluginInstallResult>(r => { resolve = r }))
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await waitFor(() => expect(button()).not.toBeNull())
    fireEvent.click(button()!)
    await waitFor(() => expect(button()!.disabled).toBe(true))
    expect(button()!.textContent).toBe(en.hooksStatus.agyInstall.running)
    fireEvent.click(button()!)
    expect(install).toHaveBeenCalledTimes(1)
    await act(async () => { resolve({ ok: true, pluginVersion: '1.0.0' }) })
    await waitFor(() => expect(document.querySelector('[data-agy-plugin-install-result="ok"]')).not.toBeNull())
    expect(document.querySelector('[data-agy-plugin-install-result]')!.textContent).toBe(en.hooksStatus.agyInstall.done)
    expect(button()).toBeNull()
  })

  it('failures: exit code + agy\'s line; agy not found → the official install command', async () => {
    install.mockResolvedValueOnce({ ok: false, reason: 'exit', exitCode: 1, detail: 'Error: bad target' })
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    const { unmount } = render(<InboxHooksHint terminalId="agy" />)
    await waitFor(() => expect(button()).not.toBeNull())
    fireEvent.click(button()!)
    await waitFor(() => expect(document.querySelector('[data-agy-plugin-install-result="failed"]')).not.toBeNull())
    expect(document.querySelector('[data-agy-plugin-install-result]')!.textContent).toBe('Install failed (agy plugin install exit 1). Error: bad target')
    expect(button()).not.toBeNull() // can try again
    unmount()

    install.mockResolvedValueOnce({ ok: false, reason: 'agy-not-found', pluginVersion: '1.0.0' })
    render(<InboxHooksHint terminalId="agy" />)
    await waitFor(() => expect(button()).not.toBeNull())
    fireEvent.click(button()!)
    await waitFor(() => expect(document.querySelector('[data-agy-plugin-install-result="failed"]')).not.toBeNull())
    expect(document.querySelector('[data-agy-plugin-install-result]')!.textContent).toContain('irm https://antigravity.google/cli/install.ps1 | iex')
  })

  it('the agy plugin outdated →「Update」', async () => {
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: OUTDATED }) })
    render(<InboxHooksHint terminalId="agy" />)
    await waitFor(() => expect(button()).not.toBeNull())
    expect(button()!.textContent).toBe(en.hooksStatus.agyInstall.update)
    expect(button()!.dataset.agyPluginInstall).toBe('update')
  })

  it('🔴 a remote-profile window → no button (the hint and its link stay)', async () => {
    windowProfile = 'ssh-1'
    act(() => { applyHooksStatus({ id: 'agy', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="agy" />)
    await waitFor(() => expect(window.electronAPI.app.getWindowProfile).toHaveBeenCalled())
    await act(async () => { await Promise.resolve() })
    expect(button()).toBeNull()
    expect(document.querySelector('[data-inbox-hooks="agy-plugin-missing"]')).not.toBeNull()
  })

  it('🔴 claude hint unchanged: text, link, no button, no install', async () => {
    act(() => {
      applyHooksStatus({ id: 'cl', hooksStatus: { state: 'none', reason: 'not-launched-by-bat' } })
    })
    render(<InboxHooksHint terminalId="cl" />)
    await act(async () => { await Promise.resolve() })
    const line = document.querySelector('[data-inbox-hooks]') as HTMLElement
    expect(line.textContent).toContain(en.hooksStatus.prefix)
    expect(line.textContent).toContain(en.hooksStatus.reason['not-launched-by-bat'])
    expect(button()).toBeNull()
    expect(line.style.flexWrap).toBe('')
    fireEvent.click(screen.getByText(en.hooksStatus.help))
    expect(openExternal).toHaveBeenCalledWith('https://github.com/gowerlin/better-agent-terminal#bat-hooks-與-bat-hooks-plugin選用')
    cleanup()
    // claude's plugin-outdated: no button either
    act(() => { applyHooksStatus({ id: 'cl', hooksStatus: { state: 'ok', origin: 'plugin', set: 1, reason: 'plugin-outdated' } }) })
    render(<InboxHooksHint terminalId="cl" />)
    await act(async () => { await Promise.resolve() })
    expect(button()).toBeNull()
    expect(install).not.toHaveBeenCalled()
  })

  it('a tab without the agy preset showing agy-plugin-missing → no button', async () => {
    act(() => { applyHooksStatus({ id: 'sh', hooksStatus: MISSING }) })
    render(<InboxHooksHint terminalId="sh" />)
    await act(async () => { await Promise.resolve() })
    expect(button()).toBeNull()
  })
})
