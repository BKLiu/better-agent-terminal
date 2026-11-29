// PLAN-071 P4 / T0993 (D558): "Open Antigravity as Tower" — an antigravity-cli tab opened as Tower, end to end
// in an isolated BAT.
//
// Isolated source build (`npx vite build` first), see fixtures/electron-isolation.ts. 🔴 No real agy runs: a
// fake `agy` (a node script on the app's PATH) prints its argv and exits, so nothing touches an agy home, a
// login or a model. The launch command's arguments are read back from the tab's PTY output.
//
//   1. add menu → screenshot (e2e-results/t0993/, not versioned): "Open Antigravity as Tower" right after
//      "Open Claude as Tower", without the「推薦」tag → the tab is saved with `launchRole: 'tower'`, title
//      `Antigravity CLI · Tower`; agy gets the custom args, then `-i /control-tower` (last)
//   2. ⏻ restart: `-i /control-tower` again
//   3. the plain "Antigravity CLI" entry: no `-i`, no launchRole
//   4. reload (the PTYs still run; Recovery「保留」): no launch command again, `launchRole` kept

import { test, expect, type Page } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const log = testLogger('t0993')
const WS = 'e2e-t0993-ws'
const SHELL_TAB = 'e2e-t0993-shell'
const AGY_TOWER_ITEM = /以塔台開啟 Antigravity|Open Antigravity as Tower|以塔台打开 Antigravity/
const CLAUDE_TOWER_ITEM = /以塔台開啟 Claude|Open Claude as Tower|以塔台打开 Claude/
const SHOTS = path.resolve(__dirname, '..', 'e2e-results', 't0993')
const MARK = 'FAKE-AGY-ARGV'

interface SavedTab { id: string; title?: string; agentPreset?: string; launchRole?: string }

test('Open Antigravity as Tower: placed after the Claude Tower item; `-i /control-tower` on open and ⏻, not on reload', async () => {
  test.setTimeout(240_000)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t0993-'))
  const folder = path.join(tmp, 'ws')
  const bin = path.join(tmp, 'bin')
  fs.mkdirSync(folder, { recursive: true })
  fs.mkdirSync(bin, { recursive: true })
  fs.mkdirSync(SHOTS, { recursive: true })
  // the fake agy: prints its argv as one JSON line and exits (no TUI, no agy home)
  const script = path.join(bin, 'fake-agy.js')
  fs.writeFileSync(script, `console.log(${JSON.stringify(MARK)} + ' ' + JSON.stringify(process.argv.slice(2)))\n`)
  fs.writeFileSync(path.join(bin, 'agy.cmd'), `@"${process.execPath}" "%~dp0fake-agy.js" %*\r\n`)
  fs.writeFileSync(path.join(bin, 'agy'), `#!/bin/sh\nexec "${process.execPath}" "$(dirname "$0")/fake-agy.js" "$@"\n`, { mode: 0o755 })
  const pathKey = Object.keys(process.env).find(k => k.toLowerCase() === 'path') ?? 'PATH'

  const savedTabs = async (win: Page): Promise<SavedTab[]> => {
    const raw = await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())
    return raw ? (JSON.parse(raw) as { terminals: SavedTab[] }).terminals : []
  }
  const argvLines = async (win: Page, id: string): Promise<string[][]> => {
    const data: string = await win.evaluate(async (i) => (await (window as AnyApi).electronAPI.pty.getBuffer(i))?.data ?? '', id)
    // eslint-disable-next-line no-control-regex
    const plain = data.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '').replace(/\x1b\][^\x07]*\x07/g, '')
    return plain.split(/\r?\n/).filter(l => l.startsWith(`${MARK} [`)).map(l => JSON.parse(l.slice(MARK.length + 1)) as string[])
  }
  const debugLog = (userData: string) => {
    const dir = path.join(userData, 'Logs')
    return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
  }
  const promptLines = (userData: string, id: string) => debugLog(userData).split('\n').filter(l => l.includes(`[T0993] agy tower tab terminal=${id}:`))
  const addFromMenu = async (win: Page, name: RegExp, shot?: string): Promise<SavedTab> => {
    const known = new Set((await savedTabs(win)).map(t => t.id))
    await win.locator('.workspace-container.active .thumbnail-add-btn').click()
    const item = win.locator('.thumbnail-add-menu-item', { hasText: name }).first()
    await expect(item).toBeVisible()
    if (shot) {
      await item.hover()
      await win.screenshot({ path: path.join(SHOTS, shot) })
      log(`screenshot: ${path.join(SHOTS, shot)}`)
    }
    await item.click()
    let tab: SavedTab | undefined
    await expect.poll(async () => (tab = (await savedTabs(win)).find(t => !known.has(t.id))) !== undefined, { timeout: 15_000 }).toBe(true)
    return tab!
  }

  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated('t0993', log, { env: { [pathKey]: `${bin}${path.delimiter}${process.env[pathKey] ?? ''}` } })
    const { win, userData } = inst

    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    const seed = {
      workspaces: [{ id: WS, name: 'e2e T0993', folderPath: folder, createdAt: Date.now(), agentCustomArgs: { 'antigravity-cli': '--mode plan' } }],
      activeWorkspaceId: WS,
      activeGroup: null,
      terminals: [{ id: SHELL_TAB, workspaceId: WS, type: 'terminal', title: 'New Terminal', cwd: folder }],
      activeTerminalId: SHELL_TAB,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect(win.locator('.workspace-container.active .terminal-wrapper')).toHaveCount(1, { timeout: 30_000 })

    // ── 1. the menu: right after the Claude Tower item, no tag ──
    await win.locator('.workspace-container.active .thumbnail-add-btn').click()
    const items = win.locator('.thumbnail-add-menu > .thumbnail-add-menu-item, .thumbnail-add-menu-item')
    const texts = (await items.allInnerTexts()).map(t => t.trim())
    const claudeAt = texts.findIndex(t => CLAUDE_TOWER_ITEM.test(t))
    const agyAt = texts.findIndex(t => AGY_TOWER_ITEM.test(t))
    log(`menu: ${JSON.stringify(texts)}`)
    expect(claudeAt).toBeGreaterThanOrEqual(0)
    expect(agyAt).toBe(claudeAt + 1)
    expect(await win.locator('.thumbnail-add-menu-item', { hasText: AGY_TOWER_ITEM }).first().locator('.thumbnail-add-menu-suggested').count()).toBe(0)
    await win.keyboard.press('Escape')
    await win.locator('.workspace-container.active .thumbnail-add-btn').click() // close (toggle) if Esc did not
    if (await win.locator('.thumbnail-add-menu-item', { hasText: AGY_TOWER_ITEM }).first().isVisible()) await win.locator('.workspace-container.active .thumbnail-add-btn').click()

    const tower = await addFromMenu(win, AGY_TOWER_ITEM, 'add-menu.png')
    log(`tower tab: ${JSON.stringify(tower)}`)
    expect(tower).toMatchObject({ agentPreset: 'antigravity-cli', launchRole: 'tower', title: 'Antigravity CLI · Tower' })
    await expect.poll(async () => (await argvLines(win, tower.id)).length, { timeout: 30_000 }).toBe(1)
    expect((await argvLines(win, tower.id))[0]).toEqual(['--mode', 'plan', '-i', '/control-tower'])
    expect(promptLines(userData, tower.id)).toHaveLength(1)
    expect(promptLines(userData, tower.id)[0]).toContain('launch prompt added (tower)')
    await win.waitForTimeout(1_000)
    await win.screenshot({ path: path.join(SHOTS, 'tower-tab.png') })

    // ── 2. ⏻ restart of the Tower tab ──
    await win.locator('.workspace-container.active .thumbnail', { hasText: 'Antigravity CLI · Tower' }).first().click()
    await win.waitForTimeout(500)
    await win.locator('.main-panel button.action-btn.danger:visible', { hasText: '⏻' }).first().click()
    await win.locator('.dialog-btn.confirm.danger').click()
    await expect.poll(() => promptLines(userData, tower.id).length, { timeout: 30_000 }).toBe(2)
    await expect.poll(async () => (await argvLines(win, tower.id)).at(-1), { timeout: 30_000 }).toEqual(['--mode', 'plan', '-i', '/control-tower'])

    // ── 3. the plain Antigravity CLI entry is unchanged ──
    const plain = await addFromMenu(win, /^\s*▲\s*Antigravity CLI\s*$/)
    expect(plain.agentPreset).toBe('antigravity-cli')
    expect(plain.launchRole).toBeUndefined()
    await expect.poll(async () => (await argvLines(win, plain.id)).length, { timeout: 30_000 }).toBe(1)
    expect((await argvLines(win, plain.id))[0]).toEqual(['--mode', 'plan'])
    expect(promptLines(userData, plain.id)).toHaveLength(0)

    // ── 4. reload: the PTYs still run (their shells) — kept, no launch command again, launchRole kept ──
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect(win.locator('.workspace-container.active .terminal-wrapper')).toHaveCount(3, { timeout: 30_000 })
    const recover = win.locator('.recovery-prompt-dialog .btn-primary')
    if (await recover.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false)) await recover.click()
    await expect(win.locator('.recovery-prompt-overlay')).toHaveCount(0, { timeout: 10_000 })
    await win.waitForTimeout(3_000)
    expect(promptLines(userData, tower.id)).toHaveLength(2)
    expect((await savedTabs(win)).find(t => t.id === tower.id)).toMatchObject({ launchRole: 'tower', title: 'Antigravity CLI · Tower' })
  } finally {
    if (inst) await closeIsolated(inst, log)
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
