// T1075 (D776): automatic acceptance of UI-side FIXED items — BUG-264 / PLAN-073 (the Control Tower overview's
// `*config` edit, T1069–T1071) and BUG-248 (the Inbox's agy plugin「安裝」result line, T1019 / T1036).
// BUG-265 (N9 / N10) lives in e2e/t1066-tower-new-conversation.spec.ts.
//
// Isolated instances only (fixtures/electron-isolation.ts: own `--runtime`, never the installed BAT or its
// userData), temp HOME / CLAUDE_CONFIG_DIR / agy home; no API key, no token, nothing written to the user's
// `~/.claude`, CT global config or `~/.gemini` (stat-only before / after checks).
//
//   C1  overview edit, local: project set, global set, global remove, project remove — each write changes only
//       the target line (every other line byte-identical, comments and CJK kept); after a window reload the
//       effective values and sources are right
//   C2  BUG-264: CLAUDE_CONFIG_DIR=<temp> → the global layer reads / writes `<temp>/control-tower-data/config.yaml`;
//       a decoy `<temp home>/.claude/control-tower-data/config.yaml` is never read (its values never show) or written
//   C3  conflict: the global file changes after the overview showed it → Save → `CONFLICT` message, the file keeps
//       the external text (not overwritten), the overview re-reads (the external value shows)
//   C4  remote path: an isolated BAT's remote profile window connected to a test-only headless bat-server built
//       from this tree and started on this machine (the same proxied `ct:read-config-sources` /
//       `ct:update-config` handlers as WSL / SSH): project and global writes land in the server's files (server
//       HOME / CLAUDE_CONFIG_DIR), the window's local files unchanged. A server without the handler (old
//       bat-server) is not simulated (work order: may be skipped).
//   G   BUG-248: an agy Tower tab (`hooks: none (agy-plugin-missing)`), the Inbox「安裝」→ the real `agy plugin
//       install` into the temp agy home → the result line shows and stays (panel switch, 15 s, the plugin's
//       hooks reporting = the T1035 R-3 FAIL path) until ⏻ (`cause=new-pty`), the PTY ending (`cause=exit`) or
//       ✕ (`cause=dismissed`). The tab's agy is a stand-in on PATH (`agy.cmd` → a node script: declares the
//       Tower with its own capability, runs the installed plugin's launcher on request) so no real agy TUI,
//       login or model runs; BAT's install / version probe find the real `agy.exe` (they look for `.exe` only).
//       No agy.exe → skipped (no automatic acceptance).
//
// Windows only (the headless server and agy parts were checked on Windows); `npx vite build` first.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { spawn, execFile, type ChildProcess } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { MAIN_BUNDLE, REPO_ROOT, closeIsolated, freePort, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const log = testLogger('t1075')

const TOWER_CONFIG_MD = `# Tower Config (T1075 e2e)

### 可用選項

| 選項 | 有效值 | 預設 | 說明 |
|---|---|---|---|
| \`auto-session\` | \`on\` / \`ask\` / \`off\` | \`ask\` | T1075 auto-session |
| \`verbose\` | \`on\` / \`off\` | \`on\` | T1075 verbose |
| \`archive_days\` | \`0\` - \`365\` | \`14\` | T1075 archive days |

## Next
`

const PROJECT_CONFIG = [
  '# T1075 e2e project config（中文註解）',
  'verbose: on        # trailing comment',
  '',
  '# why archive_days is 7 (history comment)',
  'archive_days: 7',
  '# last line comment',
  '',
].join('\n')

const GLOBAL_CONFIG = [
  '# T1075 global config — 全域設定的註解要保留',
  'control-tower:',
  '  auto-session: off   # global trailing comment',
  '  # a comment inside the map',
  '  archive_days: 30',
  '',
].join('\n')

/** The decoy `<home>/.claude` file (BUG-264): its values must never show. */
const DECOY_CONFIG = 'control-tower:\n  auto-session: on\n  archive_days: 99\n  verbose: off\n'

const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex').slice(0, 16)

function makeTempHome(tmp: string): string {
  const home = path.join(tmp, 'home')
  for (const dir of [['AppData', 'Roaming'], ['AppData', 'Local'], ['Documents']]) fs.mkdirSync(path.join(home, ...dir), { recursive: true })
  return home
}

/** `exists size mtime` per file under `dir` (stat only, never read): the user's dirs are compared with this. */
function statTree(dir: string, rel = ''): string[] {
  if (!fs.existsSync(dir)) return [`${rel || '.'} missing`]
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) return statTree(p, `${rel}${e.name}/`)
    const s = fs.statSync(p)
    return [`${rel}${e.name} ${s.size} ${s.mtimeMs}`]
  })
}

function statLine(file: string): string {
  try {
    const s = fs.statSync(file)
    return `exists ${s.size} ${s.mtimeMs}`
  } catch {
    return 'missing'
  }
}

/** Lines of `after` vs `before` (both split on '\n', bytes kept): indexes that differ, or a length mismatch. */
function changedLines(before: Buffer, after: Buffer): { changed: number[]; sameLength: boolean } {
  const b = before.toString('utf8').split('\n')
  const a = after.toString('utf8').split('\n')
  if (a.length === b.length) return { changed: b.map((l, i) => (l === a[i] ? -1 : i)).filter(i => i >= 0), sameLength: true }
  return { changed: [], sameLength: false }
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

const row = (win: Page, overview: Locator, key: string): Locator =>
  overview.locator('.ct-overview-config-row', { has: win.locator('.ct-overview-config-key', { hasText: new RegExp(`^${key}$`) }) })

async function rowState(win: Page, overview: Locator, key: string): Promise<string> {
  const r = row(win, overview, key)
  if ((await r.count()) === 0) return '(no row)'
  const value = (await r.locator('.ct-overview-config-value').textContent()) ?? ''
  const source = ((await r.locator('.ct-overview-source').getAttribute('class')) ?? '').replace(/.*ct-overview-source-/, '')
  return `${value} (${source})`
}

/** The CONFLICT message in any of the three UI languages (from src/locales/*.json). */
function conflictTexts(): string[] {
  return ['en', 'zh-TW', 'zh-CN'].map(l => {
    const json = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'src', 'locales', `${l}.json`), 'utf8'))
    return json?.controlTower?.overview?.edit?.error?.CONFLICT as string
  }).filter(Boolean)
}

type Verdict = 'PASS' | 'FAIL' | 'SKIP'
interface CaseResult { id: string; verdict: Verdict; ms: number; evidence: string[]; error?: string }

/** Records cases PASS / FAIL / SKIP (later cases still run); the test fails at the end if any failed. */
function caseRunner() {
  const cases: CaseResult[] = []
  let current: string[] = []
  const ev = (line: string) => { current.push(line); log(`  ${line}`) }
  const runCase = async (id: string, fn: () => Promise<void | 'SKIP'>) => {
    const start = Date.now()
    const evidence: string[] = []
    current = evidence
    log(`── ${id} ──`)
    try {
      const out = await fn()
      cases.push({ id, verdict: out === 'SKIP' ? 'SKIP' : 'PASS', ms: Date.now() - start, evidence })
    } catch (e) {
      const error = (e instanceof Error ? e.message : String(e)).split('\n').slice(0, 8).join(' | ').slice(0, 800)
      log(`${id} FAIL: ${error}`)
      cases.push({ id, verdict: 'FAIL', ms: Date.now() - start, evidence, error })
    }
    log(`${id}: ${cases.at(-1)!.verdict} (${Date.now() - start} ms)`)
  }
  const finish = (name: string) => {
    log(`results: ${cases.map(c => `${c.id}=${c.verdict}`).join(' ')}`)
    const out = JSON.stringify(cases, null, 2)
    try { fs.writeFileSync(test.info().outputPath(`${name}-results.json`), out) } catch { /* ignore */ }
    if (process.env.T1075_RESULTS_DIR) fs.writeFileSync(path.join(process.env.T1075_RESULTS_DIR, `${name}.json`), out)
  }
  return { cases, ev, runCase, finish }
}

async function seedWorkspace(win: Page, ws: { id: string; name: string; folder: string; tab: string }): Promise<void> {
  await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
  const seed = {
    workspaces: [{ id: ws.id, name: ws.name, folderPath: ws.folder, createdAt: Date.now() }],
    activeWorkspaceId: ws.id,
    activeGroup: null,
    terminals: [{ id: ws.tab, workspaceId: ws.id, type: 'terminal', title: 'New Terminal', cwd: ws.folder }],
    activeTerminalId: ws.tab,
  }
  expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
  await win.reload()
  await win.waitForLoadState('domcontentloaded')
  await expect(activeView(win).locator('.thumbnail-add-btn')).toBeVisible({ timeout: 30_000 })
}

/** Opens ✎ of `key`, picks `layer`, then sets `value` (toggle / select / number) or removes; waits for the dialog to close. */
async function editKey(win: Page, overview: Locator, key: string, layer: 'project' | 'global', action: { set?: string; remove?: true }): Promise<void> {
  await row(win, overview, key).locator('.ct-overview-config-edit').click()
  const dialog = win.locator('.ct-config-edit-dialog')
  await expect(dialog).toBeVisible()
  await dialog.locator(`.ct-config-edit-target-option[data-layer="${layer}"] input`).check()
  if (action.remove) {
    await dialog.locator('[data-action="remove"]').click()
  } else {
    const v = action.set!
    const toggle = dialog.locator('[data-control="toggle"] input')
    const select = dialog.locator('[data-control="enum"] select, .ct-config-edit-choice select')
    const number = dialog.locator('input[data-control="number"]')
    if (await toggle.count()) {
      const want = v === 'on'
      if ((await toggle.isChecked()) !== want) await toggle.click()
    } else if (await select.count()) {
      await select.first().selectOption(v)
    } else {
      await number.first().fill(v)
    }
    await dialog.locator('[data-action="save"]').click()
  }
  await expect(dialog).toHaveCount(0, { timeout: 15_000 })
}

test.describe.configure({ mode: 'serial' })
test.skip(process.platform !== 'win32', 'checked on Windows only (local headless bat-server, agy.exe)')
test.skip(!fs.existsSync(MAIN_BUNDLE), 'dist-electron/ missing — run `npx vite build` first')

// ─────────────────────────────────────────────────────────────────────────────
// C1–C3: local isolated instance
// ─────────────────────────────────────────────────────────────────────────────
test('T1075 C1–C3: overview *config edit — byte-exact single-line writes, CLAUDE_CONFIG_DIR (BUG-264), CONFLICT', async () => {
  test.setTimeout(300_000)
  const { ev, runCase, finish, cases } = caseRunner()
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-e2e-t1075c-'))
  const home = makeTempHome(tmp)
  const configDir = path.join(tmp, 'claude-config')
  fs.mkdirSync(path.join(configDir, 'skills', 'control-tower', 'references'), { recursive: true })
  fs.writeFileSync(path.join(configDir, 'skills', 'control-tower', 'references', 'tower-config.md'), TOWER_CONFIG_MD)
  const globalFile = path.join(configDir, 'control-tower-data', 'config.yaml')
  fs.mkdirSync(path.dirname(globalFile), { recursive: true })
  fs.writeFileSync(globalFile, GLOBAL_CONFIG)
  const decoy = path.join(home, '.claude', 'control-tower-data', 'config.yaml')
  fs.mkdirSync(path.dirname(decoy), { recursive: true })
  fs.writeFileSync(decoy, DECOY_CONFIG)
  const decoyStat = statLine(decoy)
  const folder = path.join(tmp, 'ws')
  const projectFile = path.join(folder, '_ct-workorders', '_tower-config.yaml')
  fs.mkdirSync(path.dirname(projectFile), { recursive: true })
  fs.writeFileSync(projectFile, PROJECT_CONFIG)
  const realClaude = path.join(os.homedir(), '.claude')
  const realGlobals = [path.join(realClaude, 'control-tower-data', 'config.yaml'), path.join(realClaude, 'control-tower-config.yaml')]
  const realBefore = realGlobals.map(statLine)

  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated('t1075-config', log, { env: { CLAUDE_CONFIG_DIR: configDir, USERPROFILE: home, HOME: home }, dropEnv: [/^CLAUDE/i, /^ANTHROPIC/i] })
    const { win } = inst
    log(`workspace ${folder}; temp home ${home}; CLAUDE_CONFIG_DIR ${configDir}`)
    await seedWorkspace(win, { id: 'e2e-t1075c-ws', name: 'e2e-t1075c', folder, tab: 'e2e-t1075c-shell' })
    let overview = await openOverview(win)
    await expect.poll(() => rowState(win, overview, 'verbose'), { timeout: 30_000 }).toBe('on (project)')

    // ── C2 (reads): the global layer is the CLAUDE_CONFIG_DIR file; the decoy never shows ──
    await runCase('C2-read', async () => {
      await expect.poll(() => rowState(win, overview, 'auto-session'), { timeout: 15_000 }).toBe('off (global)')
      const globalLayer = (await overview.locator('.ct-overview-layer').nth(1).textContent()) ?? ''
      ev(`global layer row ${JSON.stringify(globalLayer)}; auto-session ${await rowState(win, overview, 'auto-session')} (decoy says on)`)
      expect(globalLayer).toContain(globalFile)
      expect(globalLayer).not.toContain(path.join(home, '.claude'))
    })

    // ── C1: four single-line writes ──
    let project = fs.readFileSync(projectFile)
    let global = fs.readFileSync(globalFile)
    await runCase('C1-project-set', async () => {
      await editKey(win, overview, 'verbose', 'project', { set: 'off' })
      await expect.poll(() => rowState(win, overview, 'verbose'), { timeout: 15_000 }).toBe('off (project)')
      const after = fs.readFileSync(projectFile)
      const d = changedLines(project, after)
      ev(`project file: changed lines ${JSON.stringify(d.changed)} (${JSON.stringify(project.toString().split('\n')[1])} → ${JSON.stringify(after.toString().split('\n')[1])}); sha ${sha(project)} → ${sha(after)}`)
      expect(d.sameLength).toBe(true)
      expect(d.changed).toEqual([1])
      expect(after.toString().split('\n')[1]).toMatch(/^verbose: off\s+# trailing comment$/)
      project = after
    })
    await runCase('C1-global-set', async () => {
      await editKey(win, overview, 'auto-session', 'global', { set: 'on' })
      await expect.poll(() => rowState(win, overview, 'auto-session'), { timeout: 15_000 }).toBe('on (global)')
      const after = fs.readFileSync(globalFile)
      const d = changedLines(global, after)
      ev(`global file: changed lines ${JSON.stringify(d.changed)} (${JSON.stringify(after.toString().split('\n')[2])}); sha ${sha(global)} → ${sha(after)}`)
      expect(d.sameLength).toBe(true)
      expect(d.changed).toEqual([2])
      expect(after.toString().split('\n')[2]).toMatch(/^ {2}auto-session: on\s+# global trailing comment$/)
      global = after
    })
    await runCase('C1-global-remove', async () => {
      await editKey(win, overview, 'auto-session', 'global', { remove: true })
      await expect.poll(() => rowState(win, overview, 'auto-session'), { timeout: 15_000 }).toBe('ask (default)')
      const after = fs.readFileSync(globalFile)
      const expected = global.toString('utf8').split('\n').filter((_, i) => i !== 2).join('\n')
      ev(`global file after remove: ${JSON.stringify(after.toString())}`)
      expect(after.equals(Buffer.from(expected, 'utf8')), 'only the auto-session line deleted, other bytes unchanged').toBe(true)
      global = after
    })
    await runCase('C1-project-remove', async () => {
      await editKey(win, overview, 'archive_days', 'project', { remove: true })
      await expect.poll(() => rowState(win, overview, 'archive_days'), { timeout: 15_000 }).toBe('30 (global)')
      const after = fs.readFileSync(projectFile)
      const expected = project.toString('utf8').split('\n').filter(l => l !== 'archive_days: 7').join('\n')
      ev(`project file after remove: ${JSON.stringify(after.toString())}; archive_days now ${await rowState(win, overview, 'archive_days')} (decoy 99 never)`)
      expect(after.equals(Buffer.from(expected, 'utf8')), 'only the archive_days line deleted (comment above kept)').toBe(true)
      project = after
    })
    await runCase('C1-reload', async () => {
      await win.reload()
      await win.waitForLoadState('domcontentloaded')
      // the shell PTY still runs → the Recovery prompt: keep it (as e2e/t0993)
      const recover = win.locator('.recovery-prompt-dialog .btn-primary')
      if (await recover.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false)) await recover.click()
      await expect(win.locator('.recovery-prompt-overlay')).toHaveCount(0, { timeout: 10_000 })
      await expect(activeView(win).locator('.thumbnail-add-btn')).toBeVisible({ timeout: 30_000 })
      overview = await openOverview(win)
      await expect.poll(() => rowState(win, overview, 'verbose'), { timeout: 30_000 }).toBe('off (project)')
      await expect.poll(() => rowState(win, overview, 'auto-session'), { timeout: 15_000 }).toBe('ask (default)')
      await expect.poll(() => rowState(win, overview, 'archive_days'), { timeout: 15_000 }).toBe('30 (global)')
      ev(`after reload: verbose ${await rowState(win, overview, 'verbose')}, auto-session ${await rowState(win, overview, 'auto-session')}, archive_days ${await rowState(win, overview, 'archive_days')}`)
    })

    // ── C3: the global file changes after the overview showed it → CONFLICT, not overwritten, re-read ──
    await runCase('C3-conflict', async () => {
      await row(win, overview, 'archive_days').locator('.ct-overview-config-edit').click()
      const dialog = win.locator('.ct-config-edit-dialog')
      await expect(dialog).toBeVisible()
      await dialog.locator('.ct-config-edit-target-option[data-layer="global"] input').check()
      await dialog.locator('input[data-control="number"]').first().fill('45')
      // another program (CT) edits the global file meanwhile
      const external = Buffer.from(global.toString('utf8').replace('archive_days: 30', 'archive_days: 31'), 'utf8')
      fs.writeFileSync(globalFile, external)
      await dialog.locator('[data-action="save"]').click()
      const err = dialog.locator('.ct-config-edit-error')
      await expect(err).toBeVisible({ timeout: 15_000 })
      const text = (await err.textContent()) ?? ''
      ev(`dialog error ${JSON.stringify(text)}`)
      expect(conflictTexts()).toContain(text.trim())
      expect(fs.readFileSync(globalFile).equals(external), 'the external edit is kept, not overwritten').toBe(true)
      await expect.poll(() => rowState(win, overview, 'archive_days'), { timeout: 15_000 }).toBe('31 (global)')
      ev(`file kept the external text (archive_days: 31); overview re-read → ${await rowState(win, overview, 'archive_days')}; dialog still open: ${await dialog.count()}`)
      await dialog.locator('[data-action="cancel"]').click()
      await expect(dialog).toHaveCount(0)
      global = external
    })

    // ── C2 (writes): the decoy and the real ~/.claude untouched ──
    await runCase('C2-write', async () => {
      const decoyNow = fs.readFileSync(decoy, 'utf8')
      ev(`decoy ${decoy}: ${decoyStat} → ${statLine(decoy)}, content unchanged ${decoyNow === DECOY_CONFIG}; real ~/.claude CT config ${JSON.stringify(realBefore)} → ${JSON.stringify(realGlobals.map(statLine))}`)
      expect(decoyNow).toBe(DECOY_CONFIG)
      expect(statLine(decoy)).toBe(decoyStat)
      expect(realGlobals.map(statLine)).toEqual(realBefore)
    })
  } finally {
    await closeIsolated(inst, log)
    finish('c1-c3')
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => `${c.id}: ${c.error}`)).toEqual([])
})

// ─────────────────────────────────────────────────────────────────────────────
// C4: remote path through a local headless bat-server
// ─────────────────────────────────────────────────────────────────────────────

/** Builds this tree's headless entry (the settings of scripts/build-server-bundle.mjs) into `out`. */
async function buildHeadless(out: string): Promise<string> {
  const dd = await import(pathToFileURL(path.join(REPO_ROOT, 'scripts', 'dev-deploy-headless.mjs')).href)
  const config = dd.loadBuildConfig()
  const { build } = await import(pathToFileURL(path.join(REPO_ROOT, 'node_modules', 'esbuild', 'lib', 'main.js')).href)
  await build({
    entryPoints: config.entryPoints.map((e: string) => path.join(REPO_ROOT, ...e.split('/'))),
    outdir: path.join(out, 'remote'),
    ...config.options,
    logLevel: 'warning',
    external: config.externals,
  })
  return path.join(out, 'remote', 'server-entry.js')
}

function killTree(pid: number | undefined): Promise<string> {
  if (!pid) return Promise.resolve('no pid')
  return new Promise(resolve => {
    execFile('taskkill', ['/F', '/T', '/PID', String(pid)], { windowsHide: true, timeout: 15_000 }, (err, stdout) => resolve(err ? `taskkill: ${err.message.split('\n')[0]}` : String(stdout).trim().split(/\r?\n/).length + ' line(s)'))
  })
}

test('T1075 C4: overview *config edit through a remote profile window (local headless bat-server)', async () => {
  test.setTimeout(300_000)
  const { ev, runCase, finish, cases } = caseRunner()
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-e2e-t1075r-'))
  // the server side: its own HOME / CLAUDE_CONFIG_DIR / workspace
  const srvHome = makeTempHome(path.join(tmp, 'srv'))
  const srvConfig = path.join(tmp, 'srv', 'claude-config')
  fs.mkdirSync(path.join(srvConfig, 'skills', 'control-tower', 'references'), { recursive: true })
  fs.writeFileSync(path.join(srvConfig, 'skills', 'control-tower', 'references', 'tower-config.md'), TOWER_CONFIG_MD)
  const srvGlobal = path.join(srvConfig, 'control-tower-data', 'config.yaml')
  fs.mkdirSync(path.dirname(srvGlobal), { recursive: true })
  fs.writeFileSync(srvGlobal, GLOBAL_CONFIG)
  const srvFolder = path.join(tmp, 'srv', 'ws')
  const srvProject = path.join(srvFolder, '_ct-workorders', '_tower-config.yaml')
  fs.mkdirSync(path.dirname(srvProject), { recursive: true })
  fs.writeFileSync(srvProject, PROJECT_CONFIG)
  // the window side: different values, must stay untouched
  const localHome = makeTempHome(path.join(tmp, 'local'))
  const localConfig = path.join(tmp, 'local', 'claude-config')
  const localGlobal = path.join(localConfig, 'control-tower-data', 'config.yaml')
  fs.mkdirSync(path.dirname(localGlobal), { recursive: true })
  fs.writeFileSync(localGlobal, 'control-tower:\n  auto-session: ask\n  archive_days: 77\n')
  const localGlobalStat = statLine(localGlobal)

  const port = await freePort()
  const token = randomBytes(24).toString('hex')
  let server: ChildProcess | undefined
  let serverLog = ''
  let inst: IsolatedInstance | undefined
  try {
    const entry = await buildHeadless(path.join(tmp, 'headless'))
    const env: NodeJS.ProcessEnv = {}
    for (const [k, v] of Object.entries(process.env)) if (!/^(BAT_|CT_|CLAUDE|ANTHROPIC|OPENAI_|CODEX_)/i.test(k)) env[k] = v
    Object.assign(env, { BAT_SERVER_ENTRY: entry, NODE_PATH: path.join(REPO_ROOT, 'node_modules'), USERPROFILE: srvHome, HOME: srvHome, CLAUDE_CONFIG_DIR: srvConfig })
    const dataDir = path.join(tmp, 'srv', 'data')
    server = spawn(process.execPath, [path.join(REPO_ROOT, 'scripts', 'bat-server.mjs'), '--data-dir', dataDir, '--port', String(port), '--bind-interface', 'localhost', '--token', token], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    server.stdout!.on('data', d => { serverLog += d })
    server.stderr!.on('data', d => { serverLog += d })
    await expect.poll(() => /listening on 127\.0\.0\.1:/.test(serverLog), { timeout: 60_000, message: 'headless bat-server listening' }).toBe(true)
    const fingerprint = /"fingerprint"\s*:\s*"([0-9A-Fa-f:]+)"/.exec(fs.readFileSync(path.join(dataDir, 'server-cert.json'), 'utf8'))?.[1] ?? ''
    expect(fingerprint).toMatch(/^[0-9A-F:]{95}$/i)
    log(`headless bat-server (this tree, pid ${server.pid}) on 127.0.0.1:${port}; server HOME ${srvHome}; server CLAUDE_CONFIG_DIR ${srvConfig}`)

    inst = await launchIsolated('t1075-remote', log, { env: { CLAUDE_CONFIG_DIR: localConfig, USERPROFILE: localHome, HOME: localHome }, dropEnv: [/^CLAUDE/i, /^ANTHROPIC/i] })
    const { app, win } = inst
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    const profileId = await win.evaluate(async ({ p, t, fp }) => {
      const api = (window as AnyApi).electronAPI
      const created = await api.profile.create('e2e-t1075 local headless', { type: 'remote', remoteHost: '127.0.0.1', remotePort: p, remoteToken: t, remoteFingerprint: fp })
      return created.id as string
    }, { p: port, t: token, fp: fingerprint })
    const opened = await win.evaluate(async (id) => (window as AnyApi).electronAPI.app.openNewInstance(id), profileId) as { windowIds?: string[]; error?: string }
    log(`openNewInstance → ${JSON.stringify(opened)}`)
    expect(opened.error).toBeUndefined()
    const needle = `windowId=${encodeURIComponent(opened.windowIds![0])}`
    let rwin: Page | undefined
    await expect.poll(() => (rwin = app.windows().find(p => p.url().includes(needle))) !== undefined, { timeout: 30_000 }).toBe(true)
    const r = rwin!
    await r.waitForLoadState('domcontentloaded')
    const connected = () => r.evaluate(async () => ((await (window as AnyApi).electronAPI.remote.clientStatus()) as { connected: boolean }).connected)
    await expect.poll(connected, { timeout: 30_000 }).toBe(true)
    await seedWorkspace(r, { id: 'e2e-t1075r-ws', name: 'e2e-t1075r', folder: srvFolder, tab: 'e2e-t1075r-shell' })
    await expect.poll(connected, { timeout: 30_000 }).toBe(true)
    const overview = await openOverview(r)
    await expect.poll(() => rowState(r, overview, 'verbose'), { timeout: 30_000 }).toBe('on (project)')

    await runCase('C4-read', async () => {
      await expect.poll(() => rowState(r, overview, 'archive_days'), { timeout: 15_000 }).toBe('7 (project)')
      await expect.poll(() => rowState(r, overview, 'auto-session'), { timeout: 15_000 }).toBe('off (global)')
      const globalLayer = (await overview.locator('.ct-overview-layer').nth(1).textContent()) ?? ''
      ev(`remote window global layer ${JSON.stringify(globalLayer)} (server CLAUDE_CONFIG_DIR; the window's own global says auto-session ask / archive_days 77)`)
      expect(globalLayer).toContain(srvGlobal)
    })
    await runCase('C4-project-set', async () => {
      const before = fs.readFileSync(srvProject)
      await editKey(r, overview, 'verbose', 'project', { set: 'off' })
      await expect.poll(() => rowState(r, overview, 'verbose'), { timeout: 15_000 }).toBe('off (project)')
      const after = fs.readFileSync(srvProject)
      const d = changedLines(before, after)
      ev(`server project file changed lines ${JSON.stringify(d.changed)}: ${JSON.stringify(after.toString().split('\n')[1])}`)
      expect(d.changed).toEqual([1])
      expect(after.toString().split('\n')[1]).toMatch(/^verbose: off\s+# trailing comment$/)
    })
    await runCase('C4-global-set', async () => {
      const before = fs.readFileSync(srvGlobal)
      await editKey(r, overview, 'auto-session', 'global', { set: 'on' })
      await expect.poll(() => rowState(r, overview, 'auto-session'), { timeout: 15_000 }).toBe('on (global)')
      const after = fs.readFileSync(srvGlobal)
      const d = changedLines(before, after)
      ev(`server global file changed lines ${JSON.stringify(d.changed)}: ${JSON.stringify(after.toString().split('\n')[2])}`)
      expect(d.changed).toEqual([2])
      expect(after.toString().split('\n')[2]).toMatch(/^ {2}auto-session: on\s+# global trailing comment$/)
    })
    await runCase('C4-local-untouched', async () => {
      const homeFiles = statTree(localHome).filter(l => /control-tower/i.test(l))
      ev(`window-side global ${localGlobalStat} → ${statLine(localGlobal)}; CT files under the window's temp HOME ${JSON.stringify(homeFiles)}`)
      expect(statLine(localGlobal)).toBe(localGlobalStat)
      expect(homeFiles).toEqual([])
    })
    await runCase('C4-no-handler', async () => {
      ev('SKIP — an old bat-server without `ct:update-config` is not simulated (work order: 舊版模擬可略); unit-tested in src/components/__tests__/tower-config-edit-dialog.test.tsx (`No handler for channel` → both layers disabled)')
      return 'SKIP'
    })
    await runCase('C4-real-wsl-ssh', async () => {
      ev('SKIP — 無法自動驗收: no disposable WSL distro / SSH host (the work order forbids installing on the user\'s); the local headless server runs the same proxied handlers')
      return 'SKIP'
    })
  } finally {
    await closeIsolated(inst, log)
    const killed = await killTree(server?.pid)
    log(`headless bat-server stopped: ${killed}; server log tail: ${serverLog.split(/\r?\n/).filter(l => /ct-config|error|Error/i.test(l)).slice(-5).join(' | ')}`)
    finish('c4')
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 })
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => `${c.id}: ${c.error}`)).toEqual([])
})

// ─────────────────────────────────────────────────────────────────────────────
// G: BUG-248 — the agy plugin「安裝」result line
// ─────────────────────────────────────────────────────────────────────────────

const AGY_TOWER_ITEM = /以塔台開啟 Antigravity|Open Antigravity as Tower|以塔台打开 Antigravity/

function findAgyExe(): string | null {
  const key = Object.keys(process.env).find(k => k.toLowerCase() === 'path') ?? 'PATH'
  for (const dir of (process.env[key] ?? '').split(path.delimiter)) {
    if (!dir) continue
    const p = path.join(dir, 'agy.exe')
    if (fs.existsSync(p)) return p
  }
  return null
}

/** The agy stand-in (the tab's TUI): declares the Tower with its own capability, then serves trigger files. */
const FAKE_AGY = (jobs: string) => `
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
const env = process.env
const jobs = ${JSON.stringify(jobs)}
const id = env.BAT_TERMINAL_ID || 'unknown'
const run = (file, args, cwd) => new Promise(resolve => {
  const c = spawn(process.execPath, [file, ...args], { env, cwd, windowsHide: true })
  let out = '', err = ''
  c.stdout.on('data', d => { out += d })
  c.stderr.on('data', d => { err += d })
  c.on('close', code => resolve({ code, out, err }))
})
const write = (name, data) => { fs.writeFileSync(path.join(jobs, name + '.tmp'), JSON.stringify(data)); fs.renameSync(path.join(jobs, name + '.tmp'), path.join(jobs, name)) }
const declared = await run(path.join(env.BAT_HELPER_DIR, 'bat-terminal.mjs'), ['--set-role', 'tower', '--bat-contract', '2'])
write(id + '-declare-' + Date.now() + '.json', declared)
process.stdout.write('T1075 agy stand-in ready (argv ' + JSON.stringify(process.argv.slice(2)) + ')\\r\\n')
let busy = false
setInterval(async () => {
  if (busy) return
  const hook = path.join(jobs, id + '.hook')
  const exit = path.join(jobs, id + '.exit')
  if (fs.existsSync(exit)) { fs.rmSync(exit); process.stdout.write('T1075 agy stand-in exits\\r\\n'); process.exit(0) }
  if (!fs.existsSync(hook)) return
  busy = true
  const pluginDir = fs.readFileSync(hook, 'utf8').trim()
  fs.rmSync(hook)
  const res = await run(path.join(pluginDir, 'scripts', 'bat-agy-launcher.mjs'), ['hook', 'session-start'], pluginDir)
  write(id + '-hook-' + Date.now() + '.json', res)
  busy = false
}, 200)
`

test('T1075 G (BUG-248): the agy plugin「安裝」result line stays until ⏻ / PTY end / ✕', async () => {
  test.setTimeout(420_000)
  const agyExe = findAgyExe()
  test.skip(!agyExe, 'SKIP — 無法自動驗收: no agy.exe on PATH')
  const { ev, runCase, finish, cases } = caseRunner()
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-e2e-t1075g-'))
  const home = makeTempHome(tmp)
  const folder = path.join(tmp, 'ws')
  const jobs = path.join(tmp, 'jobs')
  const bin = path.join(tmp, 'bin')
  for (const d of [path.join(folder, '_ct-workorders'), jobs, bin]) fs.mkdirSync(d, { recursive: true })
  fs.writeFileSync(path.join(folder, '_ct-workorders', '_tower-state.md'),
    '---\nschema_kind: tower-state\nsummary_version: 1\nbat_contract: 2\ntodo:\n  - "T1075 tower todo"\n---\n# Tower (T1075 e2e)\n')
  const fakeScript = path.join(bin, 'fake-agy.mjs')
  fs.writeFileSync(fakeScript, FAKE_AGY(jobs.split(path.sep).join('/')))
  fs.writeFileSync(path.join(bin, 'agy.cmd'), `@"${process.execPath}" "%~dp0fake-agy.mjs" %*\r\n`)
  const pathKey = Object.keys(process.env).find(k => k.toLowerCase() === 'path') ?? 'PATH'
  const tempPlugins = path.join(home, '.gemini', 'config', 'plugins')
  const realPlugins = path.join(os.homedir(), '.gemini', 'config', 'plugins')
  const realBefore = statTree(realPlugins)

  let inst: IsolatedInstance | undefined
  try {
    const drive = path.parse(home).root.replace(/[\\/]$/, '')
    inst = await launchIsolated('t1075-agy', log, {
      env: {
        [pathKey]: `${bin}${path.delimiter}${process.env[pathKey] ?? ''}`,
        USERPROFILE: home, HOME: home, HOMEDRIVE: drive, HOMEPATH: home.slice(drive.length), AGY_CLI_DISABLE_AUTO_UPDATE: 'true',
      },
    })
    const { win, userData } = inst
    const debugLog = () => {
      const dir = path.join(userData, 'Logs')
      return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
    }
    log(`agy.exe ${agyExe}; temp agy home ${home}; stand-in ${path.join(bin, 'agy.cmd')}`)
    await seedWorkspace(win, { id: 'e2e-t1075g-ws', name: 'e2e-t1075g', folder, tab: 'e2e-t1075g-shell' })
    const savedTabs = async (): Promise<Array<{ id: string; title?: string; agentPreset?: string; launchRole?: string }>> =>
      JSON.parse(await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())).terminals
    const known = new Set((await savedTabs()).map(t => t.id))
    await activeView(win).locator('.thumbnail-add-btn').click()
    await win.locator('.thumbnail-add-menu-item', { hasText: AGY_TOWER_ITEM }).first().click()
    let tab: { id: string; agentPreset?: string; launchRole?: string } | undefined
    await expect.poll(async () => (tab = (await savedTabs()).find(t => !known.has(t.id))) !== undefined, { timeout: 15_000 }).toBe(true)
    const T = tab!.id
    log(`agy Tower tab ${JSON.stringify(tab)}`)
    const declarations = () => fs.readdirSync(jobs).filter(f => f.startsWith(`${T}-declare-`) && f.endsWith('.json')).sort()
    const lastDeclare = () => JSON.parse(fs.readFileSync(path.join(jobs, declarations().at(-1)!), 'utf8')) as { code: number; out: string; err: string }
    const waitDeclared = async (n: number) => {
      await expect.poll(() => declarations().length, { timeout: 60_000, message: `declaration ${n}` }).toBeGreaterThanOrEqual(n)
      const d = lastDeclare()
      return `exit=${d.code} ${d.out.trim().split(/\r?\n/).filter(l => /bat-contract|hooks:/.test(l)).join(' / ')}`
    }
    const clearedLines = (mark: number) => debugLog().slice(mark).split('\n').filter(l => l.includes('[agy-plugin] install result cleared'))
      .map(l => l.replace(/^.*?\[agy-plugin\]/, '[agy-plugin]'))
    const towerThumb = () => activeView(win).locator('.thumbnail', { hasText: 'Antigravity CLI · Tower' }).first()
    const restartTower = async () => {
      await towerThumb().click()
      await win.waitForTimeout(500)
      await win.locator('.main-panel button.action-btn.danger:visible', { hasText: '⏻' }).first().click()
      const confirm = win.locator('.dialog-btn.confirm.danger')
      if (await confirm.isVisible({ timeout: 3_000 }).catch(() => false)) await confirm.click()
    }
    const openInbox = async () => {
      await win.evaluate(() => window.dispatchEvent(new CustomEvent('bat:open-dock-panel', { detail: { panel: 'inbox' } })))
      const inbox = win.locator('.inbox-panel').first()
      await expect(inbox).toBeVisible({ timeout: 15_000 })
      return inbox
    }
    const result = () => win.locator('.inbox-panel [data-agy-plugin-install-result]')
    const install = async (inbox: Locator) => {
      const btn = inbox.locator('[data-agy-plugin-install="install"]')
      await expect(btn).toBeVisible({ timeout: 30_000 })
      await btn.click()
      await expect(result()).toBeVisible({ timeout: 90_000 })
      return `${await result().getAttribute('data-agy-plugin-install-result')}: ${JSON.stringify(await result().textContent())}`
    }

    // ── G0: the tab declares itself; hooks none (agy-plugin-missing); the Inbox shows「安裝」──
    let inbox!: Locator
    await runCase('G0-declare', async () => {
      const d = await waitDeclared(1)
      ev(`agy stand-in --set-role: ${d}`)
      expect(lastDeclare().out).toContain('bat-contract: 2')
      expect(lastDeclare().out).toContain('hooks: none (agy-plugin-missing)')
      inbox = await openInbox()
      await expect(inbox.locator('[data-inbox-verdict]')).toHaveAttribute('data-inbox-verdict', 'match', { timeout: 15_000 })
      await expect(inbox.locator('.inbox-hooks-hint[data-inbox-hooks="agy-plugin-missing"]')).toBeVisible({ timeout: 15_000 })
    })

    // ── G1: install → the result line, kept across a panel switch and 15 s ──
    await runCase('G1-install-kept', async () => {
      const mark = debugLog().length
      const line = await install(inbox)
      ev(`result line ${line}`)
      expect(await result().getAttribute('data-agy-plugin-install-result')).toBe('ok')
      const installed = path.join(tempPlugins, 'bat-agy', 'plugin.json')
      ev(`plugin installed in the temp agy home: ${fs.existsSync(installed)} (${installed})`)
      expect(fs.existsSync(installed)).toBe(true)
      await win.evaluate(() => window.dispatchEvent(new CustomEvent('bat:open-dock-panel', { detail: { panel: 'control-tower' } })))
      await win.waitForTimeout(1_500)
      inbox = await openInbox()
      await win.waitForTimeout(15_000)
      await expect(result()).toBeVisible()
      ev(`after a panel switch and 15 s: still shown; cleared lines ${JSON.stringify(clearedLines(mark))}`)
      expect(clearedLines(mark)).toEqual([])
    })

    // ── G2: ⏻ → cleared (new PTY) ──
    await runCase('G2-restart-clears', async () => {
      const mark = debugLog().length
      const n = declarations().length
      await restartTower()
      await expect.poll(() => clearedLines(mark).length, { timeout: 30_000 }).toBeGreaterThan(0)
      ev(`after ⏻: ${clearedLines(mark).join(' | ')}`)
      expect(clearedLines(mark).some(l => /cause=new-pty/.test(l))).toBe(true)
      ev(`new PTY declares again: ${await waitDeclared(n + 1)}`)
      await expect(result()).toHaveCount(0)
    })

    // ── G3: install again → the PTY ends → cleared (exit) ──
    await runCase('G3-pty-exit-clears', async () => {
      inbox = await openInbox()
      ev(`install again: ${await install(inbox)}`)
      const mark = debugLog().length
      fs.writeFileSync(path.join(jobs, `${T}.exit`), '1')
      await win.waitForTimeout(3_000)
      await win.evaluate(({ id }) => (window as AnyApi).electronAPI.pty.write(id, 'exit\r'), { id: T })
      await expect.poll(() => clearedLines(mark).length, { timeout: 30_000 }).toBeGreaterThan(0)
      ev(`after the stand-in and its shell ended: ${clearedLines(mark).join(' | ')}`)
      expect(clearedLines(mark).some(l => /cause=exit/.test(l))).toBe(true)
    })

    // ── G4: ⏻ the ended tab, install again, the plugin's hooks report (agy hot-loads them: the T1035 R-3 FAIL
    // path) → the result line stays; ✕ → cleared (dismissed) ──
    await runCase('G4-hooks-report-kept-then-dismiss', async () => {
      const n = declarations().length
      await restartTower()
      ev(`⏻ the ended tab → declares again: ${await waitDeclared(n + 1)}`)
      inbox = await openInbox()
      ev(`install again: ${await install(inbox)}`)
      const mark = debugLog().length
      fs.writeFileSync(path.join(jobs, `${T}.hook`), path.join(tempPlugins, 'bat-agy'))
      await expect.poll(() => fs.readdirSync(jobs).some(f => f.startsWith(`${T}-hook-`)), { timeout: 30_000 }).toBe(true)
      // the hooks status turns ok (plugin): the hint has no reason left, only the result line
      await expect(inbox.locator('.inbox-hooks-hint')).toHaveAttribute('data-inbox-hooks', 'agy-plugin-install', { timeout: 30_000 })
      const reported = debugLog().slice(mark).split('\n').filter(l => /agy|hooks/i.test(l) && l.includes(T.slice(0, 8))).slice(-4).map(l => l.slice(0, 200))
      ev(`plugin launcher ran; log: ${reported.join(' | ')}`)
      await win.waitForTimeout(10_000)
      await expect(result()).toBeVisible()
      ev(`10 s after hooks ok: result still shown; cleared ${JSON.stringify(clearedLines(mark))}`)
      expect(clearedLines(mark)).toEqual([])
      await inbox.locator('[data-agy-plugin-install-dismiss]').click()
      await expect(result()).toHaveCount(0, { timeout: 10_000 })
      await expect.poll(() => clearedLines(mark).some(l => /cause=dismissed/.test(l)), { timeout: 10_000 }).toBe(true)
      ev(`✕: ${clearedLines(mark).join(' | ')}`)
    })

    await runCase('G5-isolation', async () => {
      const realAfter = statTree(realPlugins)
      ev(`real ~/.gemini/config/plugins: ${realBefore.length} entries, unchanged ${JSON.stringify(realAfter) === JSON.stringify(realBefore)}`)
      expect(realAfter).toEqual(realBefore)
    })
  } finally {
    await closeIsolated(inst, log)
    finish('g')
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 })
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => `${c.id}: ${c.error}`)).toEqual([])
})
