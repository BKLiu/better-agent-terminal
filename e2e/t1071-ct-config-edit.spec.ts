// PLAN-073 W2 / T1071: the Control Tower overview's `*config` edit dialog, end to end on an isolated
// instance (fixtures/electron-isolation.ts: its own `--runtime`, never the installed BAT or its userData).
//
// Setup: a temp workspace (outside the repo) whose `_ct-workorders/_tower-config.yaml` is flat and has
// comments; a temp HOME and a temp CLAUDE_CONFIG_DIR that holds the installed-CT default table
// (`skills/control-tower/references/tower-config.md`). Inherited CLAUDE* / ANTHROPIC_* are dropped.
//
//   E1 project, set: ✎ on `verbose` → toggle → Save → the file changes exactly one line (comments and
//      the trailing comment kept), the row shows the new value without pressing refresh (watcher), a toast
//   E2 global, set: ✎ on `auto-session` → write to global → `on` → Save → the global file is created
//      under the temp CLAUDE_CONFIG_DIR as a `control-tower:` map; the row shows `on` from global
//   E3 project, remove: ✎ on `archive_days` → "Remove from this layer" → the line is gone (comment above
//      it kept), the row falls back to the default value
//   E4 nothing written under the temp HOME, nothing written to the real `~/.claude` CT config files
//
// Needs `npx vite build` first (dist-electron/main.js).
import { test, expect, type Locator, type Page } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'

const log = testLogger('t1071')

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const TOWER_CONFIG_MD = `# Tower Config (T1071 e2e)

### 可用選項

| 選項 | 有效值 | 預設 | 說明 |
|---|---|---|---|
| \`auto-session\` | \`on\` / \`ask\` / \`off\` | \`ask\` | T1071 auto-session |
| \`verbose\` | \`on\` / \`off\` | \`on\` | T1071 verbose |
| \`archive_days\` | \`0\` - \`365\` | \`14\` | T1071 archive days |

## Next
`

const PROJECT_CONFIG = [
  '# T1071 e2e project config',
  '# comment kept on top',
  'verbose: on        # trailing comment',
  '',
  '# 2026-12-08: why archive_days is 7 (history comment)',
  'archive_days: 7',
  '',
].join('\n')

function makeTempHome(tmp: string): string {
  const home = path.join(tmp, 'home')
  for (const dir of [['AppData', 'Roaming'], ['AppData', 'Local'], ['Documents']]) fs.mkdirSync(path.join(home, ...dir), { recursive: true })
  return home
}

function filesUnder(dir: string, rel = ''): string[] {
  return fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? filesUnder(path.join(dir, e.name), `${rel}${e.name}/`) : [`${rel}${e.name}`]))
    : []
}

/** `exists size mtime` of a file (real home: stat only, never read or written). */
function statLine(file: string): string {
  try {
    const s = fs.statSync(file)
    return `exists ${s.size} ${s.mtimeMs}`
  } catch {
    return 'missing'
  }
}

const activeView = (win: Page): Locator => win.locator('.workspace-container.active')

async function openOverview(win: Page): Promise<Locator> {
  const sidebarTab = win.locator('.right-sidebar-tab:visible', { hasText: /^(Tower|塔台)$/ })
  const collapsedBtn = win.locator('.right-sidebar-collapsed-btn:visible[title="Tower"], .right-sidebar-collapsed-btn:visible[title="塔台"]')
  const mainTab = activeView(win).locator('.workspace-tab-btn:visible', { hasText: /^(Tower|塔台)$/ })
  const opener = (await sidebarTab.count()) > 0 ? sidebarTab : (await collapsedBtn.count()) > 0 ? collapsedBtn : mainTab
  await opener.first().click()
  const ctPanel = win.locator('.ct-panel:visible')
  await expect(ctPanel).toHaveCount(1, { timeout: 30_000 })
  await ctPanel.locator('.ct-tabs .ct-tab').first().click()
  const overview = win.locator('.ct-overview:visible')
  await expect(overview).toBeVisible({ timeout: 30_000 })
  return overview
}

function row(win: Page, overview: Locator, key: string): Locator {
  return overview.locator('.ct-overview-config-row', { has: win.locator('.ct-overview-config-key', { hasText: new RegExp(`^${key}$`) }) })
}

async function rowState(win: Page, overview: Locator, key: string): Promise<[string, string]> {
  const r = row(win, overview, key)
  return [(await r.locator('.ct-overview-config-value').textContent()) ?? '', (await r.locator('.ct-overview-source').getAttribute('class')) ?? '']
}

test.describe.configure({ mode: 'serial' })

test('T1071: edit the *config table — project set / remove, global set; only the target line changes', async () => {
  test.setTimeout(240_000)
  const results: Record<string, string> = {}
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-e2e-t1071-'))
  const home = makeTempHome(tmp)
  const configDir = path.join(tmp, 'claude-config')
  const towerConfigMd = path.join(configDir, 'skills', 'control-tower', 'references', 'tower-config.md')
  fs.mkdirSync(path.dirname(towerConfigMd), { recursive: true })
  fs.writeFileSync(towerConfigMd, TOWER_CONFIG_MD)
  const folder = path.join(tmp, 'ws')
  const projectFile = path.join(folder, '_ct-workorders', '_tower-config.yaml')
  fs.mkdirSync(path.dirname(projectFile), { recursive: true })
  fs.writeFileSync(projectFile, PROJECT_CONFIG)
  const globalFile = path.join(configDir, 'control-tower-data', 'config.yaml')
  const homeBefore = filesUnder(home)
  const realClaude = path.join(os.homedir(), '.claude')
  const realGlobals = [path.join(realClaude, 'control-tower-data', 'config.yaml'), path.join(realClaude, 'control-tower-config.yaml')]
  const realBefore = realGlobals.map(statLine)

  let inst: IsolatedInstance | undefined
  try {
    const env = { CLAUDE_CONFIG_DIR: configDir, USERPROFILE: home, HOME: home }
    log(`workspace ${folder}; temp home ${home}; CLAUDE_CONFIG_DIR ${configDir}`)
    inst = await launchIsolated('t1071-config-edit', log, { env, dropEnv: [/^CLAUDE/i, /^ANTHROPIC/i] })
    const { win } = inst
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    const id = 'e2e-t1071-ws'
    const tabId = 'e2e-t1071-shell'
    const seed = {
      workspaces: [{ id, name: 'e2e-t1071', folderPath: folder, createdAt: Date.now() }],
      activeWorkspaceId: id,
      activeGroup: null,
      terminals: [{ id: tabId, workspaceId: id, type: 'terminal', title: 'New Terminal', cwd: folder }],
      activeTerminalId: tabId,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect(activeView(win).locator('.thumbnail-add-btn')).toBeVisible({ timeout: 30_000 })

    const overview = await openOverview(win)
    await expect(row(win, overview, 'verbose')).toHaveCount(1, { timeout: 30_000 })
    await expect.poll(() => rowState(win, overview, 'verbose'), { timeout: 15_000 }).toEqual(['on', 'ct-overview-source ct-overview-source-project'])
    await expect(overview.locator('.ct-overview-config-add')).toBeVisible()
    const dialog = win.locator('.ct-config-edit-dialog')

    // ── E1: project, set ──
    await row(win, overview, 'verbose').locator('.ct-overview-config-edit').click()
    await expect(dialog).toBeVisible()
    await expect(dialog.locator('.ct-config-edit-target-option[data-layer="project"] input')).toBeChecked()
    await dialog.locator('[data-control="toggle"] input').click()
    await dialog.locator('[data-action="save"]').click()
    await expect(dialog).toHaveCount(0, { timeout: 15_000 })
    const toast = await win.locator('.ct-toast').last().textContent({ timeout: 10_000 })
    await expect.poll(() => rowState(win, overview, 'verbose'), { timeout: 15_000 }).toEqual(['off', 'ct-overview-source ct-overview-source-project'])
    const before = PROJECT_CONFIG.split('\n')
    const after1 = fs.readFileSync(projectFile, 'utf8').split('\n')
    const changed1 = before.map((line, i) => (line === after1[i] ? null : i)).filter(i => i !== null)
    log(`E1 project file after set:\n${after1.join('\n')}`)
    expect(after1.length).toBe(before.length)
    expect(changed1).toEqual([2])
    expect(after1[2]).toMatch(/^verbose: off\s+# trailing comment$/)
    expect(after1.filter(l => l.trim().startsWith('#'))).toEqual(before.filter(l => l.trim().startsWith('#')))
    results.E1 = `PASS — only line 3 changed (${JSON.stringify(before[2])} → ${JSON.stringify(after1[2])}); comments kept; row shows off (project) without refresh; toast ${JSON.stringify(toast)}`

    // ── E2: global, set (creates the file under the temp CLAUDE_CONFIG_DIR) ──
    await row(win, overview, 'auto-session').locator('.ct-overview-config-edit').click()
    await expect(dialog).toBeVisible()
    await dialog.locator('.ct-config-edit-target-option[data-layer="global"] input').check()
    await dialog.locator('[data-control="enum"] select').selectOption('on')
    await dialog.locator('[data-action="save"]').click()
    await expect(dialog).toHaveCount(0, { timeout: 15_000 })
    await expect.poll(() => rowState(win, overview, 'auto-session'), { timeout: 15_000 }).toEqual(['on', 'ct-overview-source ct-overview-source-global'])
    const globalText = fs.readFileSync(globalFile, 'utf8')
    log(`E2 global file ${globalFile}:\n${globalText}`)
    expect(globalText).toBe('control-tower:\n  auto-session: on\n')
    const globalLayer = await overview.locator('.ct-overview-layer').nth(1).textContent()
    expect(globalLayer).toContain(globalFile)
    results.E2 = `PASS — global file created under the temp CLAUDE_CONFIG_DIR as a control-tower map; row auto-session = on (global); layer row ${JSON.stringify(globalLayer)}`

    // ── E3: project, remove ──
    await row(win, overview, 'archive_days').locator('.ct-overview-config-edit').click()
    await expect(dialog).toBeVisible()
    await expect(dialog.locator('[data-hint="same-as-lower"]')).toHaveCount(0)
    await dialog.locator('[data-action="remove"]').click()
    await expect(dialog).toHaveCount(0, { timeout: 15_000 })
    await expect.poll(() => rowState(win, overview, 'archive_days'), { timeout: 15_000 }).toEqual(['14', 'ct-overview-source ct-overview-source-default'])
    const after3 = fs.readFileSync(projectFile, 'utf8').split('\n')
    log(`E3 project file after remove:\n${after3.join('\n')}`)
    expect(after3).toEqual(after1.filter(l => l !== 'archive_days: 7'))
    expect(after3).toContain('# 2026-12-08: why archive_days is 7 (history comment)')
    results.E3 = 'PASS — only the archive_days line was deleted (the comment above it kept); row falls back to 14 (default)'

    // ── E4: nothing outside the temp dirs ──
    const homeAfter = filesUnder(home)
    const realAfter = realGlobals.map(statLine)
    log(`E4 temp HOME files before ${JSON.stringify(homeBefore)} after ${JSON.stringify(homeAfter)}; real ~/.claude CT config ${JSON.stringify(realBefore)} → ${JSON.stringify(realAfter)}`)
    expect(homeAfter.filter(f => /control-tower/i.test(f))).toEqual([])
    expect(realAfter).toEqual(realBefore)
    results.E4 = 'PASS — no CT config written under the temp HOME; the real ~/.claude CT config files unchanged (stat only)'
  } finally {
    await closeIsolated(inst, log)
    for (const [k, v] of Object.entries(results)) log(`${k}: ${v}`)
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
