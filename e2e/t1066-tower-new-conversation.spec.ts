// T1066 (T1051〈六〉C): the Tower auto new conversation of T1053 / T1064, end to end in an isolated BAT.
//
// Real paths, no token (as e2e/t0787): the Tower is the embedded claude CLI in a "Claude CLI" tab of an isolated
// BAT (fixtures/electron-isolation.ts) talking to fixtures/fake-anthropic-api.ts behind a blocking proxy, with a temp
// home. The Tower runs BAT helpers with its OWN capability: the fake API answers a tagged prompt with a Bash tool_use
// that runs a one-shot job runner (written by this spec) inside claude's Bash tool, so `bat-terminal.mjs
// --set-role tower --bat-contract 2` / `--new-conversation` and `bat-mcp.mjs` (bat_whoami) see the Tower PTY's env.
// The Worker is dispatched for real (`bat-terminal.mjs --notify-id <tower>`, the test's server token, as e2e/t0787):
// a custom CLI (a node job runner) runs `bat-notify.mjs` / `bat-terminal.mjs` inside the Worker PTY.
//
// The isolated claude home has two user skills, `control-tower` and `control-tower-guide` (the completion list shows
// both for `/control-tower`); each body carries its own fake-API tag, so the API sees which one claude really ran.
// The `control-tower` scenario answers with the Bash job that declares the new Tower (or, for N6, does not).
//
// Cases (T1066 work order): N1 setting off → 11 + whoami defaults; N2 typing during the countdown cancels;
// N3 the banner's cancel button; N4 a full swap (/clear → /control-tower → declare); N5 a Worker notify held during
// the swap until the new Tower declares; N6 no declaration → stalled, "send now"; N7 a Worker cannot ask for a swap;
// N8 the threshold setting (UI range check, whoami); N9 (BUG-265 / T1072) switching away and back + a resize at the
// end of the countdown → waiting-quiet → still a full swap; N10 (BUG-265 / T1075) the Tower keeps printing through the
// end of the countdown: N10a stops within 30 s → a full swap, N10b > 30 s → `output-active` + the reason banner. Each case is recorded PASS / FAIL (the test fails at the end if
// any case failed; later cases still run). Results also go to `$T1066_RESULTS` (JSON).
//
// Windows only (embedded claude.exe, claude's Bash tool needs Git Bash); `npx vite build` first.
import { test, expect, type Page } from '@playwright/test'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { REPO_ROOT, closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'
import { startBlockingProxy, startFakeAnthropicApi, type Scenario, type ScenarioContext } from './fixtures/fake-anthropic-api'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const log = testLogger('t1066')
const WS = 'e2e-t1066'
const WORKER_AGENT = 'e2e-t1066-worker'
const FAKE_KEY = 'sk-t1066-fake-key-not-checked-0000000000'
const EMBEDDED_CLAUDE = path.join(REPO_ROOT, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe')
const INHERITED = /^(ANTHROPIC_|CLAUDE|OPENAI_|CODEX_)/i
const CLAUDE_ITEM = /^\s*▶\s*Claude CLI\s*(suggested|建議|建议)?\s*$/
const MODERN = { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } }
const CT_BODY = 'T1066-BODY-CONTROL-TOWER'
const GUIDE_BODY = 'T1066-BODY-CONTROL-TOWER-GUIDE'

const slash = (p: string) => p.split(path.sep).join('/')

/** One-shot job runner (claude's Bash tool in the Tower): `node tower-run.mjs <jobs> <name>` runs `<jobs>/<name>.json`. */
const STEP_FUNCS = `
const fill = v => typeof v === 'string' ? v.replace(/\\{env:([A-Z0-9_]+)\\}/g, (_, n) => env[n] || '') : Array.isArray(v) ? v.map(fill) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)])) : v
function helper(step) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [path.join(env.BAT_HELPER_DIR, step.script), ...step.args.map(fill)], { env, windowsHide: true })
    let stdout = '', stderr = ''
    child.stdout.on('data', d => { stdout += d })
    child.stderr.on('data', d => { stderr += d })
    child.on('close', code => resolve({ kind: 'helper', code, stdout, stderr }))
    child.stdin.end(step.stdin || '')
  })
}
function mcp(step) {
  return new Promise(resolve => {
    const out = { kind: 'mcp', replies: [], stderr: '' }
    const child = spawn(process.execPath, [path.join(env.BAT_HELPER_DIR, 'bat-mcp.mjs')], { env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
    const timer = setTimeout(() => { out.stderr += 'runner timeout'; child.kill() }, 60000)
    const requests = fill(step.requests)
    let buf = '', i = 0
    const next = () => { if (i >= requests.length) { child.stdin.end(); return } child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: i, ...requests[i] }) + '\\n'); i++ }
    child.stdout.on('data', d => { buf += d; let nl; while ((nl = buf.indexOf('\\n')) !== -1) { const line = buf.slice(0, nl); buf = buf.slice(nl + 1); try { out.replies.push(JSON.parse(line)) } catch {} next() } })
    child.stderr.on('data', d => { out.stderr += d })
    child.on('exit', code => { clearTimeout(timer); out.code = code; resolve(out) })
    next()
  })
}
const runSteps = async steps => { const results = []; for (const step of steps) results.push({ at: Date.now(), ...(step.kind === 'mcp' ? await mcp(step) : await helper(step)) }); return results }
`
const TOWER_RUNNER = `
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
const env = process.env
${STEP_FUNCS}
const [jobs, name] = process.argv.slice(2)
const job = JSON.parse(fs.readFileSync(path.join(jobs, name + '.json'), 'utf8'))
const results = await runSteps(job.steps)
fs.writeFileSync(path.join(jobs, name + '.res.json.tmp'), JSON.stringify(results))
fs.renameSync(path.join(jobs, name + '.res.json.tmp'), path.join(jobs, name + '.res.json'))
process.stdout.write('t1066 job ' + name + ': exit codes ' + results.map(r => r.code).join(',') + '\\n')
`
/** Worker agent: polls `<jobs>/<terminal id>-<n>.json` ({ steps }) inside its PTY; writes `<n>.res.json`. */
const WORKER_RUNNER = (jobsDir: string) => `
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
const env = process.env
${STEP_FUNCS}
const jobs = ${JSON.stringify(jobsDir)}
const id = env.BAT_TERMINAL_ID
let n = 0, busy = false
fs.writeFileSync(path.join(jobs, id + '.ready'), String(Date.now()))
process.stdout.write('t1066 worker ready\\n')
setInterval(async () => {
  const file = path.join(jobs, id + '-' + n + '.json')
  if (busy || !fs.existsSync(file)) return
  busy = true
  const results = await runSteps(JSON.parse(fs.readFileSync(file, 'utf8')).steps)
  fs.writeFileSync(file + '.tmp', JSON.stringify(results))
  fs.renameSync(file + '.tmp', path.join(jobs, id + '-' + n + '.res.json'))
  n++
  busy = false
}, 100)
`

/** In the renderer: the xterm Terminal of tab `id` (TerminalPanel's ref, found through React's fiber; as e2e/t0787). */
const XTERM_OF = `(id) => {
  for (const el of document.querySelectorAll('.xterm')) {
    let node = el
    let key
    while (node && !(key = Object.keys(node).find(k => k.startsWith('__reactFiber$')))) node = node.parentElement
    if (!node) continue
    let fiber = node[key]
    while (fiber && !(typeof fiber.type === 'function' && fiber.memoizedProps && fiber.memoizedProps.terminalId !== undefined)) fiber = fiber.return
    if (!fiber || fiber.memoizedProps.terminalId !== id) continue
    for (let h = fiber.memoizedState; h; h = h.next) {
      const v = h.memoizedState
      if (v && v.current && v.current.buffer && v.current.buffer.active && typeof v.current.cols === 'number') return { term: v.current, el }
    }
  }
  return null
}`

async function screenOf(win: Page, id: string): Promise<string[]> {
  return win.evaluate(({ id, src }) => {
    // eslint-disable-next-line no-new-func
    const found = (new Function(`return (${src})`)())(id)
    if (!found) return []
    const t = found.term
    const b = t.buffer.active
    const lines: string[] = []
    for (let y = 0; y < t.rows; y++) lines.push(b.getLine(b.viewportY + y)?.translateToString(true) ?? '')
    return lines
  }, { id, src: XTERM_OF })
}

async function withoutInheritedAgentEnv<T>(fn: () => Promise<T>): Promise<T> {
  const saved: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) if (INHERITED.test(k) && v !== undefined) { saved[k] = v; delete process.env[k] }
  try { return await fn() } finally { Object.assign(process.env, saved) }
}

interface HelperRun { code: number | null; stdout: string; stderr: string; terminalId?: string }
function runHelper(script: string, env: NodeJS.ProcessEnv, args: string[], cwd: string): Promise<HelperRun> {
  return new Promise((resolve) => {
    execFile(process.execPath, [path.join(REPO_ROOT, 'scripts', script), ...args], { env, cwd, timeout: 30_000, windowsHide: true }, (err, stdout, stderr) => {
      const errCode = (err as { code?: unknown } | null)?.code
      const code = !err ? 0 : typeof errCode === 'number' ? errCode : -1
      resolve({ code, stdout: String(stdout), stderr: String(stderr), terminalId: /Terminal created: (\S+)/.exec(String(stdout))?.[1] })
    })
  })
}

type Verdict = 'PASS' | 'FAIL' | 'SKIP'
interface CaseResult { id: string; verdict: Verdict; ms: number; evidence: string[]; error?: string }

test.skip(process.platform !== 'win32', 'embedded claude.exe and Git Bash for claude\'s Bash tool: Windows only')
test.skip(!fs.existsSync(EMBEDDED_CLAUDE), `embedded claude CLI not found at ${EMBEDDED_CLAUDE}`)

test('T1066: Tower auto new conversation end to end (N1–N10, isolated BAT, fake API, no token)', async () => {
  test.setTimeout(1_500_000)

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1066-'))
  const home = path.join(tmp, 'home')
  for (const dir of [['AppData', 'Roaming'], ['AppData', 'Local'], ['Documents']]) fs.mkdirSync(path.join(home, ...dir), { recursive: true })
  // under %ProgramData% (as e2e/t0787): claude loads every ancestor's CLAUDE.md
  const root = fs.mkdtempSync(path.join(process.env.ProgramData || 'C:\\ProgramData', 'bat-e2e-t1066-'))
  const folder = path.join(root, 'w')
  const jobsDir = path.join(root, 'jobs')
  for (const dir of [folder, jobsDir]) fs.mkdirSync(dir, { recursive: true })
  const towerRunner = slash(path.join(root, 'tower-run.mjs'))
  const workerScript = slash(path.join(root, 'worker.mjs'))
  fs.writeFileSync(towerRunner, TOWER_RUNNER)
  fs.writeFileSync(workerScript, WORKER_RUNNER(slash(jobsDir)))
  const projectEntry = { hasTrustDialogAccepted: true, hasCompletedProjectOnboarding: true, allowedTools: [] }
  fs.writeFileSync(path.join(home, '.claude.json'), JSON.stringify({
    hasCompletedOnboarding: true, theme: 'dark', numStartups: 5, hasSeenAutoDefaultNudge: true,
    customApiKeyResponses: { approved: [FAKE_KEY.slice(-20)], rejected: [] },
    projects: { [folder]: projectEntry, [slash(folder)]: projectEntry },
  }))
  fs.mkdirSync(path.join(home, '.claude'), { recursive: true })
  fs.writeFileSync(path.join(home, '.claude', 'settings.json'), JSON.stringify({ permissions: { defaultMode: 'default', allow: ['Bash'] } }))
  // the two user skills the completion list shows for `/control-tower`; the tag in each body names its scenario
  const skill = (name: string, tag: string, body: string) => {
    fs.mkdirSync(path.join(home, '.claude', 'skills', name), { recursive: true })
    fs.writeFileSync(path.join(home, '.claude', 'skills', name, 'SKILL.md'),
      `---\nname: ${name}\ndescription: T1066 stand-in for the ${name} skill (test only).\n---\n\n[[T0727:${tag}]] ${body}\n`)
  }
  skill('control-tower', 't1066-ct', CT_BODY)
  skill('control-tower-guide', 't1066-guide', GUIDE_BODY)

  // fake API scenarios
  const bashJob = (job: string) => ({ tool: { name: 'Bash', input: { command: `node "${towerRunner}" "${slash(jobsDir)}" ${job}`, description: `T1066 helper job ${job}` } } })
  let ctDeclareJob: string | null = null
  const ctSeen: Array<{ step: number; declareJob: string | null }> = []
  const SCENARIOS = new Proxy({} as Record<string, Scenario>, {
    get: (_t, name) => {
      if (typeof name !== 'string') return undefined
      const run = /^t1066-run-([a-z0-9-]+)$/.exec(name)
      if (run) return (ctx: ScenarioContext) => (ctx.step === 0 ? bashJob(run[1]) : ctx.step === 1 ? { text: ['done ', run[1]] } : null)
      if (name === 't1066-ct') {
        return (ctx: ScenarioContext) => {
          ctSeen.push({ step: ctx.step, declareJob: ctDeclareJob })
          if (ctx.step === 0) return ctDeclareJob ? bashJob(ctDeclareJob) : { text: ['control-tower stand-in: not declaring (T1066 N6)'] }
          return ctx.step === 1 ? { text: ['control-tower stand-in: declared'] } : null
        }
      }
      if (name === 't1066-guide') return () => ({ text: ['control-tower-guide stand-in (the wrong skill)'] })
      return undefined
    },
  })

  const fake = await startFakeAnthropicApi(SCENARIOS)
  const proxy = await startBlockingProxy()
  const env: Record<string, string> = {
    ANTHROPIC_BASE_URL: fake.baseUrl, ANTHROPIC_API_KEY: FAKE_KEY,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1',
    USERPROFILE: home, HOME: home, HTTPS_PROXY: proxy.url, HTTP_PROXY: proxy.url, NO_PROXY: '127.0.0.1,localhost',
  }
  const claudeVersion = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'node_modules', '@anthropic-ai', 'claude-code', 'package.json'), 'utf8')).version
  log(`fake Anthropic API ${fake.baseUrl}; proxy ${proxy.url}; embedded claude ${claudeVersion}`)

  const cases: CaseResult[] = []
  let inst: IsolatedInstance | undefined
  try {
    inst = await withoutInheritedAgentEnv(() => launchIsolated('t1066', log, { env }))
    const { app, win, userData, remotePort } = inst
    const debugLog = () => {
      const dir = path.join(userData, 'Logs')
      return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
    }
    const savedTabs = async (): Promise<Array<{ id: string; title?: string }>> => {
      const raw = await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())
      return raw ? (JSON.parse(raw) as { terminals: Array<{ id: string; title?: string }> }).terminals : []
    }
    const write = (id: string, data: string) => win.evaluate(({ tid, d }) => (window as AnyApi).electronAPI.pty.write(tid, d), { tid: id, d: data })

    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    expect(await win.evaluate((def) => (window as AnyApi).electronAPI.agent.registerCustomCli(def), {
      id: WORKER_AGENT, name: 'T1066 worker', icon: 'W', color: '#888888', command: 'node', args: [workerScript],
    })).toBeTruthy()
    const SHELL = 'e2e-t1066-shell'
    const seed = {
      workspaces: [{ id: WS, name: WS, folderPath: folder, createdAt: Date.now(), defaultAgent: WORKER_AGENT }],
      activeWorkspaceId: WS, activeGroup: null,
      terminals: [{ id: SHELL, workspaceId: WS, type: 'terminal', title: 'T1066 shell', cwd: folder }],
      activeTerminalId: SHELL,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect.poll(async () => win.evaluate((tid) => (window as AnyApi).electronAPI.pty.getCwd(tid), SHELL), { timeout: 30_000 }).not.toBeNull()

    // ── the Tower: a Claude CLI tab ──
    const known = new Set((await savedTabs()).map(t => t.id))
    await win.locator('.workspace-container.active .thumbnail-add-btn').click()
    const item = win.locator('.thumbnail-add-menu-item', { hasText: CLAUDE_ITEM }).first()
    await expect(item).toBeVisible()
    await item.click()
    let tower: { id: string; title?: string } | undefined
    await expect.poll(async () => (tower = (await savedTabs()).find(t => !known.has(t.id))) !== undefined, { timeout: 15_000 }).toBe(true)
    const T = tower!.id
    const towerLines = (mark: number, re: RegExp) => debugLog().slice(mark).split('\n').filter(l => l.includes(T) && re.test(l))
      .map(l => l.replace(/^.*?(\[(tower-new-conv|notify-hold|blocked|turn|agent-start)\])/, '$1').slice(0, 240))
    const convLines = (mark: number) => towerLines(mark, /\[tower-new-conv\]/)
    await expect.poll(() => towerLines(0, /\[agent-start\] .*→ started \(hook session-start\)/).length, { timeout: 90_000 }).toBeGreaterThan(0)
    await win.waitForTimeout(3_000)
    const focusTower = () => win.evaluate(({ id, src }) => {
      // eslint-disable-next-line no-new-func
      ;(new Function(`return (${src})`)())(id)?.term.focus()
    }, { id: T, src: XTERM_OF })

    /** Runs `steps` in the Tower's claude Bash tool (the Tower's own capability) and waits for the turn to end. */
    const towerJob = async (job: string, steps: unknown[]): Promise<Array<Record<string, AnyApi>>> => {
      fs.writeFileSync(path.join(jobsDir, `${job}.json`), JSON.stringify({ steps }))
      const res = path.join(jobsDir, `${job}.res.json`)
      await write(T, `[[T0727:t1066-run-${job}]] go`)
      await win.waitForTimeout(600)
      await write(T, '\r')
      await expect.poll(() => fs.existsSync(res), { timeout: 90_000, message: `tower job ${job}` }).toBe(true)
      await fake.waitFor(`t1066-run-${job}`, 1, 60_000)
      await win.waitForTimeout(2_500) // the turn's Stop hook
      return JSON.parse(fs.readFileSync(res, 'utf8'))
    }
    const helperStep = (script: string, args: string[]) => ({ kind: 'helper', script, args })
    const whoamiStep = { kind: 'mcp', requests: [
      { method: 'server/discover', params: MODERN },
      { method: 'tools/call', params: { name: 'bat_whoami', arguments: {}, ...MODERN } },
    ] }
    const whoamiOf = (r: Record<string, AnyApi>) => r.replies?.[1]?.result?.structuredContent ?? null
    const lastLine = (s: string) => s.trimEnd().split(/\r?\n/).at(-1) ?? ''
    const declareStep = helperStep('bat-terminal.mjs', ['--set-role', 'tower', '--bat-contract', '2'])

    let current: string[] = []
    const ev = (line: string) => { current.push(line); log(`  ${line}`) }
    /** Records one case PASS / FAIL (later cases still run); nested cases keep their own evidence. */
    const runCase = async (id: string, fn: () => Promise<void | 'SKIP'>) => {
      const start = Date.now()
      const prev = current
      const evidence: string[] = []
      current = evidence
      log(`── ${id} ──`)
      try {
        const out = await fn()
        cases.push({ id, verdict: out === 'SKIP' ? 'SKIP' : 'PASS', ms: Date.now() - start, evidence })
      } catch (e) {
        const error = (e instanceof Error ? e.message : String(e)).split('\n').slice(0, 6).join(' | ').slice(0, 600)
        log(`${id} FAIL: ${error}`)
        cases.push({ id, verdict: 'FAIL', ms: Date.now() - start, evidence, error })
        // leave no swap behind for the next case (before /clear; afterwards the host refuses and keeps its hold)
        await win.evaluate((tid) => (window as AnyApi).electronAPI.pty.newConversationCancel?.(tid), T).catch(() => undefined)
        await win.waitForTimeout(1_000)
      } finally {
        current = prev
      }
      log(`${id}: ${cases.find(c => c.id === id)!.verdict} (${Date.now() - start} ms)`)
    }
    const banner = win.locator('.tower-new-conv-banner')
    const towerThumb = () => win.locator('.workspace-container.active .thumbnail').filter({ has: win.locator('.thumbnail-title', { hasText: 'Tower' }) }).first()
    const openSettingsAdvanced = async () => {
      await win.locator('.sidebar-footer-buttons .settings-btn').nth(1).click()
      await expect(win.locator('.settings-panel')).toBeVisible({ timeout: 15_000 })
      await win.locator('.settings-tabs [role="tab"]').nth(3).click()
      await expect(win.locator('.tower-new-conv-settings')).toBeVisible()
    }
    const closeSettings = async () => {
      await win.locator('.settings-panel .settings-header .close-btn').click()
      await expect(win.locator('.settings-panel')).toHaveCount(0)
    }
    const persisted = async () => JSON.parse((await win.evaluate(async () => (window as AnyApi).electronAPI.settings.load())) || '{}') as Record<string, unknown>
    const modelGot = (text: string) => fake.requests.filter(r => r.userText.includes(text)).length

    // ── N1: the setting is off (default) → 11 DISABLED; whoami has the defaults ──
    await runCase('N1', async () => {
      const r = await towerJob('n1', [declareStep, helperStep('bat-terminal.mjs', ['--new-conversation', '--now']), whoamiStep])
      ev(`set-role exit=${r[0].code}; ${r[0].stdout.trim().split(/\r?\n/).filter((l: string) => /bat-contract|hooks:/.test(l)).join(' / ')}`)
      expect(r[0].code, r[0].stderr).toBe(0)
      expect(r[0].stdout).toContain('bat-contract: 2')
      expect(r[0].stdout).toMatch(/hooks: ok \(injected/)
      ev(`--new-conversation --now: exit=${r[1].code} stderr=${JSON.stringify(r[1].stderr.trim())}`)
      expect(r[1].code).toBe(11)
      expect(r[1].stderr).toContain('new-conversation: DISABLED')
      const who = whoamiOf(r[2])
      ev(`bat_whoami towerAutoNewConversation=${JSON.stringify(who?.towerAutoNewConversation)} towerContract=${who?.towerContract} hooks=${JSON.stringify(who?.hooksStatus)}`)
      expect(who?.towerAutoNewConversation).toEqual({ enabled: false, contextThresholdPct: 25, idleMinutes: 30, countdownSeconds: 60 })
    })

    // ── the Worker: dispatched for real, bound to the Tower ──
    await expect.poll(() => fs.existsSync(path.join(userData, 'server-token.json')), { timeout: 30_000 }).toBe(true)
    const record = JSON.parse(fs.readFileSync(path.join(userData, 'server-token.json'), 'utf8'))
    const token: string = record.encrypted
      ? await app.evaluate(async ({ safeStorage }, data) => (await safeStorage.decryptStringAsync(Buffer.from(data, 'base64'))).result, record.data as string)
      : record.data
    const helperEnv: NodeJS.ProcessEnv = {}
    for (const [k, v] of Object.entries(process.env)) if (!k.startsWith('BAT_') && !k.startsWith('CT_')) helperEnv[k] = v
    Object.assign(helperEnv, {
      BAT_REMOTE_PORT: String(remotePort), BAT_REMOTE_TOKEN: token,
      BAT_SERVER_CERT_PATH: path.join(userData, 'server-cert.json'), BAT_HELPER_LOG_DIR: path.join(tmp, 'helper-logs'), BAT_USER_DATA: tmp,
    })
    const dispatched = await runHelper('bat-terminal.mjs', helperEnv, ['--notify-id', T, '--workspace', WS, '--skill', 'ct-exec', '--workorder', 'T1066'], folder)
    log(`dispatch: exit=${dispatched.code} ${dispatched.stdout.trim().split('\n')[0]}`)
    expect(dispatched.code, dispatched.stderr).toBe(0)
    const W = dispatched.terminalId!
    await expect.poll(() => fs.existsSync(path.join(jobsDir, `${W}.ready`)), { timeout: 30_000 }).toBe(true)
    expect(debugLog()).toContain(`[helper-cap] issued: terminal=${W} role=worker tower=${T}`)
    let workerN = 0
    const inWorker = async (steps: unknown[]): Promise<Array<Record<string, AnyApi>>> => {
      const n = workerN++
      fs.writeFileSync(path.join(jobsDir, `${W}-${n}.json`), JSON.stringify({ steps }))
      const res = path.join(jobsDir, `${W}-${n}.res.json`)
      await expect.poll(() => fs.existsSync(res), { timeout: 90_000 }).toBe(true)
      return JSON.parse(fs.readFileSync(res, 'utf8'))
    }
    const notifyStep = (source: string, message: string) => helperStep('bat-notify.mjs', ['--source', source, '--target', '{env:BAT_TOWER_TERMINAL_ID}', '--submit', message])

    // the dispatch made the Worker the active tab: back to the Tower (its banner lives in its TerminalPanel)
    await towerThumb().click()
    await expect(win.locator('.workspace-container.active .thumbnail.active .thumbnail-title')).toContainText('Tower')
    await win.waitForTimeout(1_000)
    await focusTower()

    // ── N7: a Worker cannot ask for a swap ──
    await runCase('N7', async () => {
      const [r] = await inWorker([helperStep('bat-terminal.mjs', ['--new-conversation', '--now'])])
      ev(`Worker --new-conversation --now: exit=${r.code} stderr=${JSON.stringify(r.stderr.trim().slice(0, 200))}`)
      expect(r.code).toBe(1)
      expect(r.stderr).toContain('Forbidden')
    })

    // ── turn the setting on in Settings → Advanced ──
    await openSettingsAdvanced()
    await win.locator('.tower-new-conv-settings .tower-new-conv-enabled').check()
    await expect.poll(async () => (await persisted()).towerAutoNewConversation, { timeout: 10_000 }).toBe(true)
    await closeSettings()
    await focusTower()

    const scheduleStep = (countdown: number) => helperStep('bat-terminal.mjs', ['--new-conversation', '--now', '--countdown', String(countdown)])
    const countdownLine = (n: number) => `  new-conversation: scheduled (countdown ${n}s, source tower)`
    let jobSeq = 0

    // ── N2: typing in the Tower during the countdown cancels; no /clear ──
    await runCase('N2', async () => {
      const mark = debugLog().length
      const r = await towerJob(`n2-${jobSeq++}`, [scheduleStep(30), scheduleStep(30), whoamiStep])
      ev(`1st: exit=${r[0].code} last line=${JSON.stringify(lastLine(r[0].stdout))}`)
      ev(`2nd: exit=${r[1].code} stderr=${JSON.stringify(r[1].stderr.trim())}`)
      ev(`whoami towerAutoNewConversation=${JSON.stringify(whoamiOf(r[2])?.towerAutoNewConversation)}`)
      expect(r[0].code, r[0].stderr).toBe(0)
      expect(lastLine(r[0].stdout)).toBe(countdownLine(30))
      expect(r[1].code).toBe(13)
      expect(r[1].stderr).toContain('new-conversation: ALREADY_SCHEDULED')
      await expect(banner).toHaveAttribute('data-tower-new-conv-phase', 'countdown', { timeout: 30_000 })
      const t1 = (await banner.locator('.tower-new-conv-banner-text').textContent()) ?? ''
      await expect(banner.locator('[data-action="cancel-new-conversation"]')).toBeVisible()
      const thumb = towerThumb()
      await expect(thumb.locator('.tower-new-conv-mark')).toHaveText('🔄')
      const s1 = Number(await thumb.locator('.tower-new-conv-thumb-overlay').getAttribute('data-tower-new-conv-seconds'))
      await win.waitForTimeout(2_500)
      const t2 = (await banner.locator('.tower-new-conv-banner-text').textContent()) ?? ''
      const s2 = Number(await thumb.locator('.tower-new-conv-thumb-overlay').getAttribute('data-tower-new-conv-seconds'))
      ev(`banner "${t1}" → "${t2}"; thumbnail 🔄, overlay seconds ${s1} → ${s2}`)
      expect(s2).toBeLessThan(s1)
      expect(t2).not.toBe(t1)
      // the user types one visible character in the Tower's xterm
      await focusTower()
      const typedAt = Date.now()
      await win.keyboard.type('x')
      await expect(banner).toHaveCount(0, { timeout: 10_000 })
      await expect.poll(() => convLines(mark).filter(l => /ended .*reason=user-input/.test(l)).length, { timeout: 10_000 }).toBeGreaterThan(0)
      ev(`after typing: banner gone in ${Date.now() - typedAt} ms; ${convLines(mark).filter(l => /ended/.test(l)).join(' | ')}`)
      // past the original deadline: nothing sent
      await win.waitForTimeout(33_000)
      const after = convLines(mark)
      ev(`log since the request: ${after.join(' | ')}`)
      expect(after.filter(l => /sending \/clear|clear confirmed|sending launch command/.test(l))).toEqual([])
      expect((await screenOf(win, T)).some(l => l.includes('/clear'))).toBe(false)
      expect(fake.requests.some(q => q.userText.includes(CT_BODY))).toBe(false)
      await win.keyboard.press('Backspace')
      await win.waitForTimeout(1_000)
    })

    // ── N3: the banner's cancel button; the focus stays where it was ──
    await runCase('N3', async () => {
      const mark = debugLog().length
      const r = await towerJob(`n3-${jobSeq++}`, [scheduleStep(30)])
      expect(r[0].code, r[0].stderr).toBe(0)
      await expect(banner).toHaveAttribute('data-tower-new-conv-phase', 'countdown', { timeout: 30_000 })
      await focusTower()
      const before = await win.evaluate(() => { (window as AnyApi).__t1066Focus = document.activeElement; return document.activeElement?.className ?? null })
      await banner.locator('[data-action="cancel-new-conversation"]').click()
      await expect(banner).toHaveCount(0, { timeout: 10_000 })
      await expect.poll(() => convLines(mark).filter(l => /ended .*reason=user-cancel/.test(l)).length, { timeout: 10_000 }).toBeGreaterThan(0)
      const same = await win.evaluate(() => document.activeElement === (window as AnyApi).__t1066Focus)
      ev(`cancel clicked: ${convLines(mark).filter(l => /ended/.test(l)).join(' | ')}; focus before=${before}, unchanged=${same}`)
      expect(same).toBe(true)
    })

    // ── N4 + N5: a full swap; a Worker notify during it is held until the new Tower declares ──
    await runCase('N4', async () => {
      const mark = debugLog().length
      const sessionBefore = towerLines(0, /session=/).at(-1) ?? ''
      ctDeclareJob = `ct-declare-${jobSeq++}`
      fs.writeFileSync(path.join(jobsDir, `${ctDeclareJob}.json`), JSON.stringify({ steps: [declareStep] }))
      fake.gate('t1066-ct') // N5: the new Tower's first turn waits until the Worker notify is held
      const r = await towerJob(`n4-${jobSeq++}`, [scheduleStep(5)])
      ev(`schedule: exit=${r[0].code} last line=${JSON.stringify(lastLine(r[0].stdout))}`)
      expect(r[0].code, r[0].stderr).toBe(0)
      expect(lastLine(r[0].stdout)).toBe(countdownLine(5))
      await expect.poll(() => convLines(mark).filter(l => /launch command taken/.test(l)).length, { timeout: 90_000, message: 'launch command taken' }).toBeGreaterThan(0)
      await fake.waitFor('t1066-ct', 0, 60_000)
      const seq = convLines(mark).filter(l => /sending \/clear|clear confirmed|sending launch command|launch command taken/.test(l))
      ev(`sequence: ${seq.join(' | ')}`)
      expect(seq.map(l => (/sending \/clear/.test(l) ? 'clear' : /clear confirmed/.test(l) ? 'confirmed' : /sending launch/.test(l) ? 'launch' : 'taken')))
        .toEqual(['clear', 'confirmed', 'launch', 'taken'])
      const newSession = /clear confirmed .*session=(\w+)/.exec(seq[1])?.[1]
      ev(`session before: ${/session=(\w{8})/.exec(sessionBefore)?.[1] ?? '?'} → after /clear: ${newSession}`)
      expect(towerLines(mark, /\[notify-hold\] swap-hold on/).length).toBeGreaterThan(0)
      const ctReq = fake.requests.filter(q => q.userText.includes(CT_BODY)).length
      const guideReq = fake.requests.filter(q => q.userText.includes(GUIDE_BODY)).length
      ev(`fake API: requests with the control-tower body ${ctReq}, with the control-tower-guide body ${guideReq}`)
      expect(ctReq).toBeGreaterThan(0)
      expect(guideReq).toBe(0)

      // N5 inside the swap: the Worker reports before the new Tower declares
      await runCase('N5', async () => {
        const n5mark = debugLog().length
        const MESSAGE = 'T9066 完成'
        const [nr] = await inWorker([notifyStep('T9066', MESSAGE)])
        ev(`Worker bat-notify --submit: exit=${nr.code} ${nr.stdout.trim().split(/\r?\n/)[0]}`)
        expect(nr.code, nr.stderr).toBe(0)
        await expect.poll(() => towerLines(n5mark, /\[notify-hold\] held .*reason=new-conversation/).length, { timeout: 15_000 }).toBeGreaterThan(0)
        ev(towerLines(n5mark, /\[notify-hold\] held/).join(' | '))
        const badge = towerThumb().locator('.notify-hold-badge')
        await expect(badge).toHaveAttribute('data-notify-hold', '1', { timeout: 10_000 })
        await expect(badge).toHaveAttribute('data-notify-hold-reason', 'new-conversation')
        await badge.click()
        const menu = win.locator('.notify-hold-menu')
        await expect(menu.locator('.notify-hold-reason[data-reason="new-conversation"]')).toBeVisible()
        ev(`"Held" menu reason: ${JSON.stringify(await menu.locator('.notify-hold-reason').textContent())}; send-now buttons ${await menu.locator('[data-action="send-held-notifications-now"]').count()}`)
        expect(await menu.locator('[data-action="send-held-notifications-now"]').count()).toBe(0)
        // close the popover with an outside click (its document `click` listener); the open menu covers the
        // badge, and Esc would reach claude's running turn
        await win.evaluate(() => document.body.click())
        await expect(menu).toHaveCount(0)
        await win.waitForTimeout(3_000)
        expect(modelGot(MESSAGE), 'not sent before the declaration').toBe(0)
        expect(towerLines(n5mark, /\[notify-hold\] sent/)).toEqual([])
        // the new Tower's first turn goes on: it declares
        fake.release('t1066-ct', 0)
        fake.release('t1066-ct', 1)
        await expect.poll(() => towerLines(mark, /\[tower-new-conv\] tower declared/).length, { timeout: 60_000, message: 'tower declared' }).toBeGreaterThan(0)
        await expect.poll(() => towerLines(mark, /\[notify-hold\] swap-hold off/).length, { timeout: 15_000 }).toBeGreaterThan(0)
        await expect.poll(() => modelGot(MESSAGE), { timeout: 60_000, message: 'the model gets the held notify after the declaration' }).toBeGreaterThan(0)
        const declaredLine = towerLines(mark, /\[tower-new-conv\] tower declared/)[0]
        const sentLine = towerLines(n5mark, /\[notify-hold\] sent .*part=text/)[0] ?? ''
        ev(`${declaredLine} → ${sentLine}; fake API got "${MESSAGE}"`)
        const since = debugLog().slice(n5mark)
        expect(since.indexOf('[notify-hold] sent'), 'sent after the hold ended').toBeGreaterThan(since.indexOf('swap-hold off'))
      })
      fake.release('t1066-ct', 0) // in case N5 stopped before it released them
      fake.release('t1066-ct', 1)
      await expect.poll(() => towerLines(mark, /\[tower-new-conv\] tower declared/).length, { timeout: 30_000 }).toBeGreaterThan(0)
      const decl = fs.existsSync(path.join(jobsDir, `${ctDeclareJob}.res.json`)) ? JSON.parse(fs.readFileSync(path.join(jobsDir, `${ctDeclareJob}.res.json`), 'utf8'))[0] : null
      ev(`new Tower's --set-role: exit=${decl?.code} ${String(decl?.stdout ?? '').trim().split(/\r?\n/).filter((l: string) => /bat-contract|hooks:/.test(l)).join(' / ')}`)
      ev(`${towerLines(mark, /\[tower-new-conv\] (tower declared|ended)|swap-hold (on|off)/).join(' | ')}`)
      expect(towerLines(mark, /\[tower-new-conv\] ended .*reason=completed/).length).toBeGreaterThan(0)
      await expect(banner).toHaveCount(0)
      ctDeclareJob = null
      await win.waitForTimeout(3_000)
    })
    // N5 was recorded inside N4; keep the order N4, N5 in the report
    {
      const i5 = cases.findIndex(c => c.id === 'N5'); const i4 = cases.findIndex(c => c.id === 'N4')
      if (i5 >= 0 && i4 > i5) cases.splice(i4 + 1, 0, cases.splice(i5, 1)[0])
    }

    // ── N6: the new Tower never declares → stalled after 120 s; "send now" releases the held notify ──
    await runCase('N6', async () => {
      const mark = debugLog().length
      ctDeclareJob = null
      const r = await towerJob(`n6-${jobSeq++}`, [scheduleStep(5)])
      expect(r[0].code, r[0].stderr).toBe(0)
      await expect.poll(() => convLines(mark).filter(l => /launch command taken/.test(l)).length, { timeout: 90_000 }).toBeGreaterThan(0)
      const takenAt = Date.now()
      const MESSAGE = 'T9067 完成'
      const [nr] = await inWorker([notifyStep('T9067', MESSAGE)])
      expect(nr.code, nr.stderr).toBe(0)
      await expect.poll(() => towerLines(mark, /\[notify-hold\] held .*reason=new-conversation/).length, { timeout: 15_000 }).toBeGreaterThan(0)
      await expect(banner).toHaveAttribute('data-tower-new-conv-phase', 'waiting-declare', { timeout: 30_000 })
      await expect.poll(() => convLines(mark).filter(l => /stalled/.test(l)).length, { timeout: 180_000, intervals: [2_000], message: 'stalled' }).toBeGreaterThan(0)
      ev(`stalled ${Math.round((Date.now() - takenAt) / 1000)} s after "launch command taken": ${convLines(mark).filter(l => /stalled/.test(l)).join(' | ')}`)
      const thumb = towerThumb()
      await expect(thumb.locator('.tower-new-conv-mark')).toHaveText('🔄!', { timeout: 10_000 })
      await expect(banner).toHaveClass(/warning/)
      await expect(banner).toHaveAttribute('data-tower-new-conv-stalled', 'true')
      ev(`thumbnail mark "${await thumb.locator('.tower-new-conv-mark').textContent()}", banner class "${await banner.getAttribute('class')}" text ${JSON.stringify(await banner.locator('.tower-new-conv-banner-text').textContent())}`)
      expect(modelGot(MESSAGE)).toBe(0)
      const badge = thumb.locator('.notify-hold-badge')
      await badge.click()
      const sendNow = win.locator('.notify-hold-menu [data-action="send-held-notifications-now"]')
      await expect(sendNow).toBeVisible()
      await sendNow.click()
      await expect.poll(() => convLines(mark).filter(l => /ended .*reason=released-by-user/.test(l)).length, { timeout: 15_000 }).toBeGreaterThan(0)
      await expect.poll(() => modelGot(MESSAGE), { timeout: 60_000, message: 'the held notify goes out after "send now"' }).toBeGreaterThan(0)
      ev(`after "send now": ${towerLines(mark, /swap-hold released|ended|\[notify-hold\] sent/).join(' | ')}; fake API got "${MESSAGE}"`)
      await expect(banner).toHaveCount(0, { timeout: 10_000 })
      await win.waitForTimeout(4_000)
    })

    // ── N9 (BUG-265 / T1072): switching away and back (+ a window resize) in the last seconds of the countdown
    // makes claude redraw → the countdown ends with output < 5 s old → waiting-quiet → quiet → /clear, a full swap ──
    await runCase('N9', async () => {
      const mark = debugLog().length
      ctDeclareJob = `ct-declare-${jobSeq++}`
      fs.writeFileSync(path.join(jobsDir, `${ctDeclareJob}.json`), JSON.stringify({ steps: [declareStep] }))
      const r = await towerJob(`n9-${jobSeq++}`, [scheduleStep(20)])
      expect(r[0].code, r[0].stderr).toBe(0)
      expect(lastLine(r[0].stdout)).toBe(countdownLine(20))
      const thumb = towerThumb()
      const overlay = thumb.locator('.tower-new-conv-thumb-overlay')
      await expect(overlay).toBeVisible({ timeout: 30_000 })
      await expect.poll(async () => Number(await overlay.getAttribute('data-tower-new-conv-seconds').catch(() => '99')), { timeout: 30_000, intervals: [200] }).toBeLessThanOrEqual(4)
      // the reported steps: another tab, then back to the Tower (its TerminalPanel resizes); plus a real resize
      await win.locator('.workspace-container.active .thumbnail').filter({ has: win.locator('.thumbnail-title', { hasText: 'T1066 shell' }) }).first().click()
      await win.waitForTimeout(800)
      await thumb.click()
      const size = await app.evaluate(({ BrowserWindow }) => {
        const w = BrowserWindow.getAllWindows().find(x => !x.isDestroyed() && x.isVisible()) ?? BrowserWindow.getAllWindows()[0]
        const [width, height] = w.getSize()
        w.setSize(width - 80, height)
        return [width, height]
      })
      ev(`switched away and back at ≤ 4 s left, window ${size[0]}x${size[1]} → ${size[0] - 80}x${size[1]}`)
      await expect.poll(() => convLines(mark).filter(l => /waiting-quiet terminal=/.test(l)).length, { timeout: 20_000, message: 'waiting-quiet' }).toBeGreaterThan(0)
      await expect(banner).toHaveAttribute('data-tower-new-conv-phase', 'waiting-quiet', { timeout: 5_000 }).catch(() => undefined)
      const bannerPhase = await banner.getAttribute('data-tower-new-conv-phase').catch(() => null)
      const bannerText = await banner.locator('.tower-new-conv-banner-text').textContent().catch(() => null)
      const cancelShown = await banner.locator('[data-action="cancel-new-conversation"]').count().catch(() => 0)
      ev(`banner while waiting: phase=${bannerPhase} cancel buttons=${cancelShown} text=${JSON.stringify(bannerText)}`)
      await app.evaluate(({ BrowserWindow }, s) => {
        const w = BrowserWindow.getAllWindows().find(x => !x.isDestroyed() && x.isVisible()) ?? BrowserWindow.getAllWindows()[0]
        w.setSize(s[0], s[1])
      }, size)
      await expect.poll(() => convLines(mark).filter(l => /waiting-quiet ended .*result=quiet/.test(l)).length, { timeout: 45_000, message: 'quiet' }).toBeGreaterThan(0)
      await expect.poll(() => convLines(mark).filter(l => /launch command taken/.test(l)).length, { timeout: 90_000, message: 'launch command taken' }).toBeGreaterThan(0)
      await expect.poll(() => towerLines(mark, /\[tower-new-conv\] ended .*reason=completed/).length, { timeout: 60_000, message: 'completed' }).toBeGreaterThan(0)
      const seq = convLines(mark).filter(l => /countdown terminal|waiting-quiet|sending \/clear|clear confirmed|launch command taken|ended/.test(l))
      ev(`sequence: ${seq.join(' | ')}`)
      expect(seq.some(l => /ended .*reason=output-active/.test(l))).toBe(false)
      // the UI language of the isolated instance is not fixed: check the phase and the button, not the words
      expect(bannerPhase).toBe('waiting-quiet')
      expect(cancelShown).toBe(1)
      expect(bannerText).toContain('/clear')
      ctDeclareJob = null
      await expect(banner).toHaveCount(0, { timeout: 10_000 })
      await win.waitForTimeout(3_000)
    })

    // ── N10 (BUG-265 / T1075): the Tower keeps printing a little through the end of the countdown. The output
    // comes from window resizes every ~1.2 s (each makes claude redraw: real PTY output, no user input).
    // N10a: it stops within the 30 s limit → waiting-quiet → quiet → a full swap.
    // N10b: it goes on for more than 30 s → `ended … output-active`; this (owning) window shows the reason banner. ──
    const winSize = () => app.evaluate(({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows().find(x => !x.isDestroyed() && x.isVisible()) ?? BrowserWindow.getAllWindows()[0]
      return w.getSize()
    })
    const setWinSize = (s: number[]) => app.evaluate(({ BrowserWindow }, v) => {
      const w = BrowserWindow.getAllWindows().find(x => !x.isDestroyed() && x.isVisible()) ?? BrowserWindow.getAllWindows()[0]
      w.setSize(v[0], v[1])
    }, s)
    /** Starts the resize loop; the returned stop() ends it, restores the size and returns how many resizes ran. */
    const keepOutput = async (everyMs = 1_200): Promise<() => Promise<number>> => {
      const base = await winSize()
      let on = true
      let flip = false
      let count = 0
      const loop = (async () => {
        while (on) {
          flip = !flip
          await setWinSize([base[0] - (flip ? 60 : 20), base[1]])
          count++
          await win.waitForTimeout(everyMs)
        }
      })()
      return async () => { on = false; await loop; await setWinSize(base); return count }
    }
    const waitUntilCountdownAtMost = async (seconds: number) => {
      const overlay = towerThumb().locator('.tower-new-conv-thumb-overlay')
      await expect(overlay).toBeVisible({ timeout: 30_000 })
      await expect.poll(async () => Number(await overlay.getAttribute('data-tower-new-conv-seconds').catch(() => '99')), { timeout: 30_000, intervals: [200] }).toBeLessThanOrEqual(seconds)
    }

    await runCase('N10a', async () => {
      const mark = debugLog().length
      ctDeclareJob = `ct-declare-${jobSeq++}`
      fs.writeFileSync(path.join(jobsDir, `${ctDeclareJob}.json`), JSON.stringify({ steps: [declareStep] }))
      await focusTower()
      const r = await towerJob(`n10a-${jobSeq++}`, [scheduleStep(15)])
      expect(r[0].code, r[0].stderr).toBe(0)
      expect(lastLine(r[0].stdout)).toBe(countdownLine(15))
      await waitUntilCountdownAtMost(4)
      const stop = await keepOutput()
      let resizes = 0
      try {
        await expect.poll(() => convLines(mark).filter(l => /waiting-quiet terminal=/.test(l)).length, { timeout: 20_000, message: 'waiting-quiet' }).toBeGreaterThan(0)
        await expect(banner).toHaveAttribute('data-tower-new-conv-phase', 'waiting-quiet', { timeout: 5_000 })
        // keep printing for 10 s more (well inside the 30 s limit): no /clear, still waiting
        await win.waitForTimeout(10_000)
        expect(convLines(mark).filter(l => /sending \/clear|waiting-quiet ended/.test(l))).toEqual([])
        ev(`still waiting after 10 s of output: banner phase ${await banner.getAttribute('data-tower-new-conv-phase')}`)
      } finally {
        resizes = await stop()
      }
      ev(`output stopped after ${resizes} resizes`)
      await expect.poll(() => convLines(mark).filter(l => /waiting-quiet ended .*result=quiet/.test(l)).length, { timeout: 45_000, message: 'quiet' }).toBeGreaterThan(0)
      await expect.poll(() => convLines(mark).filter(l => /launch command taken/.test(l)).length, { timeout: 90_000, message: 'launch command taken' }).toBeGreaterThan(0)
      await expect.poll(() => towerLines(mark, /\[tower-new-conv\] ended .*reason=completed/).length, { timeout: 60_000, message: 'completed' }).toBeGreaterThan(0)
      const seq = convLines(mark).filter(l => /countdown terminal|waiting-quiet|sending \/clear|clear confirmed|launch command taken|ended/.test(l))
      ev(`sequence: ${seq.join(' | ')}`)
      const waited = Number(/waiting-quiet ended .*waitedMs=(\d+)/.exec(seq.find(l => /waiting-quiet ended/.test(l)) ?? '')?.[1] ?? 0)
      expect(waited, 'waited through the continued output').toBeGreaterThanOrEqual(10_000)
      expect(waited).toBeLessThan(30_000)
      expect(seq.some(l => /ended .*reason=output-active/.test(l))).toBe(false)
      ctDeclareJob = null
      await expect(banner).toHaveCount(0, { timeout: 10_000 })
      await win.waitForTimeout(3_000)
    })

    await runCase('N10b', async () => {
      const mark = debugLog().length
      ctDeclareJob = null
      await focusTower()
      const r = await towerJob(`n10b-${jobSeq++}`, [scheduleStep(10)])
      expect(r[0].code, r[0].stderr).toBe(0)
      const requestsBefore = fake.requests.length
      await waitUntilCountdownAtMost(4)
      const startedAt = Date.now()
      const stop = await keepOutput()
      let resizes = 0
      try {
        await expect.poll(() => convLines(mark).filter(l => /waiting-quiet terminal=/.test(l)).length, { timeout: 20_000, message: 'waiting-quiet' }).toBeGreaterThan(0)
        await expect.poll(() => convLines(mark).filter(l => /ended .*reason=output-active/.test(l)).length, { timeout: 60_000, intervals: [1_000], message: 'output-active' }).toBeGreaterThan(0)
      } finally {
        resizes = await stop()
      }
      ev(`output for ${Math.round((Date.now() - startedAt) / 1000)} s (${resizes} resizes)`)
      const seq = convLines(mark).filter(l => /countdown terminal|waiting-quiet|sending \/clear|ended/.test(l))
      ev(`sequence: ${seq.join(' | ')}`)
      const endedLine = seq.find(l => /waiting-quiet ended/.test(l)) ?? ''
      expect(endedLine).toMatch(/result=timeout reason=output-active/)
      expect(Number(/waitedMs=(\d+)/.exec(endedLine)?.[1] ?? 0)).toBeGreaterThanOrEqual(29_000)
      expect(seq.filter(l => /sending \/clear/.test(l))).toEqual([])
      // the owning window keeps the reason (warning banner + dismiss), no cancel button
      const notice = win.locator('.tower-new-conv-banner[data-tower-new-conv-notice]')
      await expect(notice).toHaveAttribute('data-tower-new-conv-notice', 'output-active', { timeout: 10_000 })
      await expect(notice).toHaveClass(/warning/)
      const noticeText = await notice.locator('.tower-new-conv-banner-text').textContent()
      ev(`notice banner: reason=output-active text=${JSON.stringify(noticeText)}`)
      expect(noticeText).toContain('/clear')
      await expect(notice.locator('[data-action="dismiss-new-conversation-notice"]')).toBeVisible()
      expect(convLines(mark).filter(l => /sending \/clear|clear confirmed|sending launch command|launch command taken/.test(l)), 'nothing sent').toEqual([])
      expect(fake.requests.length, 'no model request since').toBe(requestsBefore)
      await notice.locator('[data-action="dismiss-new-conversation-notice"]').click()
      await expect(win.locator('.tower-new-conv-banner')).toHaveCount(0, { timeout: 10_000 })
      await win.waitForTimeout(3_000)
    })

    // ── N8: the threshold setting: 40 is saved and whoami returns it; 3 is out of range and not saved ──
    await runCase('N8', async () => {
      await openSettingsAdvanced()
      const input = win.locator('.tower-new-conv-settings .tower-new-conv-threshold-input')
      await input.fill('40')
      await expect.poll(async () => (await persisted()).towerAutoNewConversationContextThresholdPct, { timeout: 10_000 }).toBe(40)
      await expect(win.locator('.tower-new-conv-settings .tower-new-conv-invalid')).toHaveCount(0)
      await input.fill('3')
      await expect(win.locator('.tower-new-conv-settings .tower-new-conv-invalid')).toBeVisible()
      const invalidText = await win.locator('.tower-new-conv-settings .tower-new-conv-invalid').textContent()
      await win.waitForTimeout(1_000)
      const saved = (await persisted()).towerAutoNewConversationContextThresholdPct
      ev(`UI: 40 → saved ${40}; 3 → invalid message ${JSON.stringify(invalidText)}, saved value still ${saved}`)
      expect(saved).toBe(40)
      await closeSettings()
      await focusTower()
      const r = await towerJob(`n8-${jobSeq++}`, [whoamiStep])
      const swap = whoamiOf(r[0])?.towerAutoNewConversation
      ev(`bat_whoami towerAutoNewConversation=${JSON.stringify(swap)}`)
      expect(swap?.contextThresholdPct).toBe(40)
      expect(swap?.enabled).toBe(true)
    })

    expect(debugLog()).not.toMatch(/batcap\.[A-Za-z0-9_-]{16,}/)
    expect(proxy.attempts.filter(a => /api\.anthropic\.com/.test(a))).toEqual([])
  } finally {
    const out = { claudeVersion, cases }
    log(`results: ${cases.map(c => `${c.id}=${c.verdict}`).join(' ')}`)
    try { fs.writeFileSync(test.info().outputPath('t1066-results.json'), JSON.stringify(out, null, 2)) } catch { /* ignore */ }
    if (process.env.T1066_RESULTS) fs.writeFileSync(process.env.T1066_RESULTS, JSON.stringify(out, null, 2))
    if (inst) await closeIsolated(inst, log)
    await fake.close()
    await proxy.close()
    for (const dir of [tmp, root]) {
      try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 }) } catch (e) { log(`could not remove ${dir}: ${e instanceof Error ? e.message : String(e)}`) }
    }
  }
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => `${c.id}: ${c.error}`)).toEqual([])
})
