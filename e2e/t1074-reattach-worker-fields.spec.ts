// T1074 (automatic acceptance of BUG-259 / BUG-263 / BUG-262 / BUG-260): what a Tower and its Workers report about
// themselves after BAT reopens and reattaches their surviving PTYs (Recovery "keep"), while their workspace is NOT the
// active one, plus the helper's retry while BAT's main process is away.
//
// Real paths, no token (as e2e/t1066 / t0787): the Tower is the embedded claude CLI in a "Claude CLI" tab of an isolated
// BAT (fixtures/electron-isolation.ts) talking to fixtures/fake-anthropic-api.ts behind a blocking proxy, with a temp
// home. The fake API answers a tagged prompt with a Bash tool_use that runs a one-shot job runner inside claude's Bash
// tool, so the helpers (`bat-terminal.mjs`, `bat-mcp.mjs`) run with the Tower PTY's own capability. The Tower declares
// `--set-role tower --bat-contract 2` and dispatches two Workers itself (a custom CLI: a node job runner that runs
// `bat-mcp.mjs` inside the Worker PTY): one plain, one with `--mode yolo`.
//
// Then the Tower's workspace is left (another workspace becomes the active one), BAT quits WITHOUT stopping the
// Terminal Server, and the same runtime is reopened on the SAME RemoteServer port (as an installed BAT; fixture option
// `remotePort`, T1074). Recovery prompt → "keep". Without showing the Tower's workspace:
//   R1 (BUG-259) the Tower's bat_whoami / bat_list_terminals: agent / agentKind / agentSessionId not null, as before.
//   R2 (BUG-259) each Worker's bat_whoami: the `workorder` key present with the dispatched value.
//   R3 (BUG-263) the `--mode yolo` Worker: whoami `yolo: true`, agent = its preset; the plain one `yolo: false`;
//                `<userData>/worker-launches.json` has both launches, no token; `[worker-launch] restored:` logged.
//   R4 (BUG-262 / BUG-266) then the Tower's workspace is shown: the renderer creates the saved Worker tabs again while
//                their PTYs still run → `[panel-dispatch] pty:create id=<W> saved helper Worker → created=false (unchanged…;
//                not applied: worker tower=<T>)` (T1078: bound again to the reattached Tower, no longer `tower-gone`),
//                the same PTY pids.
//   R6 (BUG-266 / T1078) a third Worker whose PTY tree was ended while BAT was gone: shown with the Tower's workspace,
//                its tab gets a new PTY bound to the reattached Tower (`→ worker tower=<T>`, created), the new shell has
//                `BAT_TOWER_TERMINAL_ID` = the Tower, and `bat-notify.mjs --no-pty-write` from it to the Tower exits 0.
//   R5 (BUG-260) `bat-notify.mjs` started while BAT's main process is gone (connect refused) retries and succeeds once
//                the reopened BAT listens: exit code and stdout equal to the same call made before, `connect-retry` /
//                `connect-retry-end result=connected` in its log; a connection that is accepted then closed is not
//                retried (exit 1 at once, no retry event). The notify uses the test's server token and
//                `--no-pty-write` (UI notification only), so its result does not depend on the Recovery prompt.
// Each case is recorded PASS / FAIL (the test fails at the end if any failed). Results also go to `$T1074_RESULTS`.
//
// Windows only (embedded claude.exe, Git Bash for claude's Bash tool); `npx vite build` first. Never touches the
// user's BAT: its own runtime, a free non-user port, and only Terminal Servers of this repo's build are stopped.
import { test, expect, type Page } from '@playwright/test'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import {
  REPO_ROOT,
  TERMINAL_SERVER_SCRIPT,
  closeIsolated,
  commandLineOf,
  freePort,
  launchIsolated,
  readPid,
  run,
  testLogger,
  type IsolatedInstance,
} from './fixtures/electron-isolation'
import { startBlockingProxy, startFakeAnthropicApi, type Scenario, type ScenarioContext } from './fixtures/fake-anthropic-api'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const log = testLogger('t1074')
const WS_A = 'e2e-t1074-a'
const WS_T = 'e2e-t1074-t'
const WS_A_NAME = 'T1074-Away'
const WS_T_NAME = 'T1074-Tower'
const SHELL_A = 'e2e-t1074-shell-a'
const SHELL_T = 'e2e-t1074-shell-t'
const WORKER_AGENT = 'e2e-t1074-worker'
const WO_PLAIN = 'T9741'
const WO_YOLO = 'T9742'
const WO_GONE = 'T9743'
const R6_MESSAGE = 'T1074 R6 notify'
const FAKE_KEY = 'sk-t1074-fake-key-not-checked-0000000000'
const EMBEDDED_CLAUDE = path.join(REPO_ROOT, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe')
const INHERITED = /^(ANTHROPIC_|CLAUDE|OPENAI_|CODEX_)/i
const CLAUDE_ITEM = /^\s*▶\s*Claude CLI\s*(suggested|建議|建议)?\s*$/
const MODERN = { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } }
const R5_MESSAGE = 'T1074 R5 notify'
/** R6: run inside the rebuilt Worker's shell (typed into it); records its tower env and a notify to that tower. */
const R6_PROBE = (outFile: string) => `
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
const env = process.env
const out = { towerTerminalId: env.BAT_TOWER_TERMINAL_ID || null, terminalId: env.BAT_TERMINAL_ID || null, token: !!env.BAT_REMOTE_TOKEN, port: !!env.BAT_REMOTE_PORT }
const child = spawn(process.execPath, [path.join(env.BAT_HELPER_DIR, 'bat-notify.mjs'), '--source', ${JSON.stringify(WO_GONE)}, '--target', env.BAT_TOWER_TERMINAL_ID || '', '--no-pty-write', ${JSON.stringify(R6_MESSAGE)}], { env, windowsHide: true })
let stdout = '', stderr = ''
child.stdout.on('data', d => { stdout += d })
child.stderr.on('data', d => { stderr += d })
child.on('close', code => {
  fs.writeFileSync(${JSON.stringify(outFile)} + '.tmp', JSON.stringify({ ...out, notify: { code, stdout, stderr } }))
  fs.renameSync(${JSON.stringify(outFile)} + '.tmp', ${JSON.stringify(outFile)})
})
`

const slash = (p: string) => p.split(path.sep).join('/')

/** Helper / MCP steps, as e2e/t1066 (`{env:NAME}` is filled from the PTY's env). */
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
process.stdout.write('t1074 job ' + name + ': exit codes ' + results.map(r => r.code).join(',') + '\\n')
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
fs.writeFileSync(path.join(jobs, id + '.ready'), String(process.pid))
process.stdout.write('t1074 worker ready\\n')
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

async function withoutInheritedAgentEnv<T>(fn: () => Promise<T>): Promise<T> {
  const saved: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) if (INHERITED.test(k) && v !== undefined) { saved[k] = v; delete process.env[k] }
  try { return await fn() } finally { Object.assign(process.env, saved) }
}

interface HelperRun { code: number | null; stdout: string; stderr: string; ms: number }
function runHelper(script: string, env: NodeJS.ProcessEnv, args: string[], cwd: string, timeout = 150_000): Promise<HelperRun> {
  const start = Date.now()
  return new Promise((resolve) => {
    execFile(process.execPath, [path.join(REPO_ROOT, 'scripts', script), ...args], { env, cwd, timeout, windowsHide: true }, (err, stdout, stderr) => {
      const errCode = (err as { code?: unknown } | null)?.code
      const code = !err ? 0 : typeof errCode === 'number' ? errCode : -1
      resolve({ code, stdout: String(stdout), stderr: String(stderr), ms: Date.now() - start })
    })
  })
}

function registryPid(userData: string, id: string): number | null {
  try {
    const reg = JSON.parse(fs.readFileSync(path.join(userData, 'bat-pty-registry.json'), 'utf8')) as { ptys: { id: string; pid: number }[] }
    return reg.ptys.find(p => p.id === id)?.pid ?? null
  } catch {
    return null
  }
}

function isAlive(pid: number): boolean {
  try { process.kill(pid, 0); return true } catch (err) { return (err as NodeJS.ErrnoException).code === 'EPERM' }
}

async function killLeftoverServer(pid: number | null): Promise<void> {
  if (pid === null || !isAlive(pid)) return
  const cmd = await commandLineOf(pid)
  if (!cmd.toLowerCase().includes(TERMINAL_SERVER_SCRIPT.toLowerCase())) {
    log(`Terminal Server pid ${pid} command line does not match this repo — left alone`)
    return
  }
  log(`stopping leftover Terminal Server pid ${pid}`)
  await run('taskkill', ['/T', '/F', '/PID', String(pid)]).catch(() => '')
}

/** Helper log events (`bat-scripts.log`, newline-delimited JSON) of `script`. */
function helperEvents(dir: string, script: string): Array<Record<string, AnyApi>> {
  const file = path.join(dir, 'bat-scripts.log')
  if (!fs.existsSync(file)) return []
  return fs.readFileSync(file, 'utf8').split('\n').flatMap(l => {
    try { const e = JSON.parse(l); return e.script === script ? [e] : [] } catch { return [] }
  })
}

type Verdict = 'PASS' | 'FAIL' | 'SKIP'
interface CaseResult { id: string; verdict: Verdict; ms: number; evidence: string[]; error?: string }

test.skip(process.platform !== 'win32', 'embedded claude.exe and Git Bash for claude\'s Bash tool: Windows only')
test.skip(!fs.existsSync(EMBEDDED_CLAUDE), `embedded claude CLI not found at ${EMBEDDED_CLAUDE}`)

test('T1074: a reattached Tower / Worker keep agent, workorder and yolo; rebuilt Worker log; helper connect retry', async () => {
  test.setTimeout(900_000)

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1074-'))
  const home = path.join(tmp, 'home')
  for (const dir of [['AppData', 'Roaming'], ['AppData', 'Local'], ['Documents']]) fs.mkdirSync(path.join(home, ...dir), { recursive: true })
  // under %ProgramData% (as e2e/t0787): claude loads every ancestor's CLAUDE.md
  const root = fs.mkdtempSync(path.join(process.env.ProgramData || 'C:\\ProgramData', 'bat-e2e-t1074-'))
  const folderT = path.join(root, 'w')
  const folderA = path.join(root, 'a')
  const jobsDir = path.join(root, 'jobs')
  const helperLogs = path.join(tmp, 'helper-logs')
  const helperLogsBad = path.join(tmp, 'helper-logs-refused-not')
  for (const dir of [folderT, folderA, jobsDir, helperLogs, helperLogsBad]) fs.mkdirSync(dir, { recursive: true })
  const towerRunner = slash(path.join(root, 'tower-run.mjs'))
  const workerScript = slash(path.join(root, 'worker.mjs'))
  fs.writeFileSync(towerRunner, TOWER_RUNNER)
  fs.writeFileSync(workerScript, WORKER_RUNNER(slash(jobsDir)))
  const projectEntry = { hasTrustDialogAccepted: true, hasCompletedProjectOnboarding: true, allowedTools: [] }
  fs.writeFileSync(path.join(home, '.claude.json'), JSON.stringify({
    hasCompletedOnboarding: true, theme: 'dark', numStartups: 5, hasSeenAutoDefaultNudge: true,
    customApiKeyResponses: { approved: [FAKE_KEY.slice(-20)], rejected: [] },
    projects: { [folderT]: projectEntry, [slash(folderT)]: projectEntry },
  }))
  fs.mkdirSync(path.join(home, '.claude'), { recursive: true })
  fs.writeFileSync(path.join(home, '.claude', 'settings.json'), JSON.stringify({ permissions: { defaultMode: 'default', allow: ['Bash'] } }))

  const bashJob = (job: string) => ({ tool: { name: 'Bash', input: { command: `node "${towerRunner}" "${slash(jobsDir)}" ${job}`, description: `T1074 helper job ${job}` } } })
  const SCENARIOS = new Proxy({} as Record<string, Scenario>, {
    get: (_t, name) => {
      if (typeof name !== 'string') return undefined
      const m = /^t1074-run-([a-z0-9-]+)$/.exec(name)
      if (m) return (ctx: ScenarioContext) => (ctx.step === 0 ? bashJob(m[1]) : ctx.step === 1 ? { text: ['done ', m[1]] } : null)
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
  const check = async (id: string, fn: (ev: (line: string) => void) => Promise<void> | void) => {
    const start = Date.now()
    const evidence: string[] = []
    const ev = (line: string) => { evidence.push(line); log(`  ${id}: ${line}`) }
    try {
      await fn(ev)
      cases.push({ id, verdict: 'PASS', ms: Date.now() - start, evidence })
    } catch (e) {
      const error = (e instanceof Error ? e.message : String(e)).split('\n').slice(0, 8).join(' | ').slice(0, 800)
      cases.push({ id, verdict: 'FAIL', ms: Date.now() - start, evidence, error })
    }
    log(`${id}: ${cases.at(-1)!.verdict}`)
  }

  let inst: IsolatedInstance | undefined
  let relaunched: IsolatedInstance | undefined
  let quitUserData: { userData: string; runtimeId: string } | null = null
  const serverPids = new Set<number>()
  try {
    inst = await withoutInheritedAgentEnv(() => launchIsolated('t1074', log, { env }))
    const { app, win, userData, runtimeId, remotePort } = inst
    const debugLog = () => {
      const dir = path.join(userData, 'Logs')
      return fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.startsWith('debug-')).sort().map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') : ''
    }
    const loadSaved = async (w: Page) => {
      const raw = await w.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())
      return raw ? JSON.parse(raw) as { activeWorkspaceId: string | null; terminals: Array<Record<string, AnyApi>> } : null
    }

    await expect.poll(async () => (await loadSaved(win)) !== null, { timeout: 30_000 }).toBe(true)
    expect(await win.evaluate((def) => (window as AnyApi).electronAPI.agent.registerCustomCli(def), {
      id: WORKER_AGENT, name: 'T1074 worker', icon: 'W', color: '#888888', command: 'node', args: [workerScript],
    })).toBeTruthy()
    const seed = {
      workspaces: [
        { id: WS_A, name: WS_A_NAME, folderPath: folderA, createdAt: Date.now() },
        { id: WS_T, name: WS_T_NAME, folderPath: folderT, createdAt: Date.now() + 1, defaultAgent: WORKER_AGENT },
      ],
      activeWorkspaceId: WS_T, activeGroup: null,
      terminals: [
        { id: SHELL_A, workspaceId: WS_A, type: 'terminal', title: 'T1074 away shell', cwd: folderA },
        { id: SHELL_T, workspaceId: WS_T, type: 'terminal', title: 'T1074 shell', cwd: folderT },
      ],
      activeTerminalId: SHELL_T,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect.poll(async () => win.evaluate((tid) => (window as AnyApi).electronAPI.pty.getCwd(tid), SHELL_T), { timeout: 30_000 }).not.toBeNull()
    const s1 = readPid(userData)
    if (s1) serverPids.add(s1)

    // ── the Tower: a Claude CLI tab in WS_T ──
    const known = new Set(((await loadSaved(win))?.terminals ?? []).map(t => t.id as string))
    await win.locator('.workspace-container.active .thumbnail-add-btn').click()
    const item = win.locator('.thumbnail-add-menu-item', { hasText: CLAUDE_ITEM }).first()
    await expect(item).toBeVisible()
    await item.click()
    let towerTab: Record<string, AnyApi> | undefined
    await expect.poll(async () => (towerTab = ((await loadSaved(win))?.terminals ?? []).find(t => !known.has(t.id))) !== undefined, { timeout: 15_000 }).toBe(true)
    const T = towerTab!.id as string
    log(`Tower tab ${T} (saved agentPreset=${towerTab!.agentPreset ?? 'none'}, workspace=${towerTab!.workspaceId})`)
    await expect.poll(() => debugLog().split('\n').filter(l => l.includes(T) && /\[agent-start\] .*→ started \(hook session-start\)/.test(l)).length, { timeout: 90_000 }).toBeGreaterThan(0)
    await win.waitForTimeout(3_000)

    let towerSeq = 0
    /** Runs `steps` in the Tower's claude Bash tool (the Tower's own capability) and waits for the turn to end. */
    const towerJob = async (w: Page, name: string, steps: unknown[]): Promise<Array<Record<string, AnyApi>>> => {
      const job = `${name}-${towerSeq++}`
      fs.writeFileSync(path.join(jobsDir, `${job}.json`), JSON.stringify({ steps }))
      const res = path.join(jobsDir, `${job}.res.json`)
      await w.evaluate(({ tid, d }) => (window as AnyApi).electronAPI.pty.write(tid, d), { tid: T, d: `[[T0727:t1074-run-${job}]] go` })
      await w.waitForTimeout(600)
      await w.evaluate(({ tid, d }) => (window as AnyApi).electronAPI.pty.write(tid, d), { tid: T, d: '\r' })
      await expect.poll(() => fs.existsSync(res), { timeout: 90_000, message: `tower job ${job}` }).toBe(true)
      await fake.waitFor(`t1074-run-${job}`, 1, 60_000)
      await w.waitForTimeout(2_500) // the turn's Stop hook
      return JSON.parse(fs.readFileSync(res, 'utf8'))
    }
    const workerSeq = new Map<string, number>()
    /** Runs `steps` inside Worker `id`'s PTY (its node job runner, its own capability). */
    const workerJob = async (id: string, steps: unknown[]): Promise<Array<Record<string, AnyApi>>> => {
      const n = workerSeq.get(id) ?? 0
      workerSeq.set(id, n + 1)
      fs.writeFileSync(path.join(jobsDir, `${id}-${n}.json`), JSON.stringify({ steps }))
      const res = path.join(jobsDir, `${id}-${n}.res.json`)
      await expect.poll(() => fs.existsSync(res), { timeout: 60_000, message: `worker ${id} job ${n}` }).toBe(true)
      return JSON.parse(fs.readFileSync(res, 'utf8'))
    }
    const helperStep = (script: string, args: string[]) => ({ kind: 'helper', script, args })
    const mcpStep = (tools: Array<{ name: string; arguments?: Record<string, unknown> }>) => ({ kind: 'mcp', requests: [
      { method: 'server/discover', params: MODERN },
      ...tools.map(t => ({ method: 'tools/call', params: { name: t.name, arguments: t.arguments ?? {}, ...MODERN } })),
    ] })
    const toolResult = (r: Record<string, AnyApi>, index: number) => r.replies?.[index + 1]?.result?.structuredContent ?? null
    const pick = (o: Record<string, AnyApi> | null, keys: string[]) => o ? Object.fromEntries(keys.filter(k => k in o).map(k => [k, o[k]])) : null
    const WHOAMI_KEYS = ['terminalId', 'workspaceId', 'role', 'towerTerminalId', 'workorder', 'yolo', 'towerMode', 'agent', 'agentKind', 'agentSessionId', 'towerContract']
    const ROW_KEYS = ['id', 'role', 'workorder', 'agentKind', 'agentSessionId']

    // ── declare, dispatch two Workers from the Tower ──
    const [declare] = await towerJob(win, 'declare', [helperStep('bat-terminal.mjs', ['--set-role', 'tower', '--bat-contract', '2'])])
    log(`declare: exit=${declare.code} ${String(declare.stdout).trim().replace(/\s+/g, ' ')}`)
    expect(declare.code, declare.stderr).toBe(0)
    const dispatchArgs = (wo: string, extra: string[] = []) => ['--notify-id', '{env:BAT_TERMINAL_ID}', '--workspace', WS_T, ...extra, '--skill', 'ct-exec', '--workorder', wo]
    // two jobs: a Tower may create a tab at most once a second (HELPER_TOWER_CREATE_INTERVAL_MS)
    const [d1] = await towerJob(win, 'dispatch', [helperStep('bat-terminal.mjs', dispatchArgs(WO_PLAIN))])
    const [d2] = await towerJob(win, 'dispatch', [helperStep('bat-terminal.mjs', dispatchArgs(WO_YOLO, ['--mode', 'yolo']))])
    // T1078 R6: a third Worker, its PTY ended while BAT is gone
    const [d3] = await towerJob(win, 'dispatch', [helperStep('bat-terminal.mjs', dispatchArgs(WO_GONE))])
    expect(d1.code, d1.stderr).toBe(0)
    expect(d2.code, d2.stderr).toBe(0)
    expect(d3.code, d3.stderr).toBe(0)
    const W1 = /Terminal created: (\S+)/.exec(String(d1.stdout))?.[1] as string
    const W2 = /Terminal created: (\S+)/.exec(String(d2.stdout))?.[1] as string
    const W3 = /Terminal created: (\S+)/.exec(String(d3.stdout))?.[1] as string
    expect(W1).toBeTruthy()
    expect(W2).toBeTruthy()
    expect(W3).toBeTruthy()
    for (const w of [W1, W2, W3]) await expect.poll(() => fs.existsSync(path.join(jobsDir, `${w}.ready`)), { timeout: 60_000 }).toBe(true)
    log(`Workers: plain ${W1} (${WO_PLAIN}), yolo ${W2} (${WO_YOLO}), ended-while-away ${W3} (${WO_GONE})`)

    const queryAll = async (w: Page, label: string) => {
      const [tw] = await towerJob(w, `q-${label}`, [mcpStep([{ name: 'bat_whoami' }, { name: 'bat_list_terminals', arguments: { scope: 'mine' } }])])
      const towerWhoami = toolResult(tw, 0)
      const rows = (toolResult(tw, 1)?.terminals ?? []) as Array<Record<string, AnyApi>>
      const workers: Record<string, Record<string, AnyApi> | null> = {}
      for (const w of [W1, W2]) {
        const [r] = await workerJob(w, [mcpStep([{ name: 'bat_whoami' }])])
        workers[w] = toolResult(r, 0)
        if (!workers[w]) log(`worker ${w} whoami (${label}) raw: ${JSON.stringify(r).slice(0, 600)}`)
      }
      if (!towerWhoami) log(`tower whoami (${label}) raw: ${JSON.stringify(tw).slice(0, 600)}`)
      const out = {
        tower: pick(towerWhoami, WHOAMI_KEYS),
        rows: Object.fromEntries(rows.map(r => [r.id, pick(r, ROW_KEYS)])),
        workers: Object.fromEntries(Object.entries(workers).map(([k, v]) => [k, pick(v, WHOAMI_KEYS)])),
      }
      log(`${label}: ${JSON.stringify(out)}`)
      return out
    }
    const before = await queryAll(win, 'before')
    expect(before.tower?.agentSessionId, 'the Tower has a claude session id before the restart').toBeTruthy()

    // ── worker-launches.json (BUG-263) and the server token (R5) ──
    await expect.poll(() => fs.existsSync(path.join(userData, 'server-token.json')), { timeout: 30_000 }).toBe(true)
    const record = JSON.parse(fs.readFileSync(path.join(userData, 'server-token.json'), 'utf8'))
    const serverToken: string = record.encrypted
      ? await app.evaluate(async ({ safeStorage }, data) => (await safeStorage.decryptStringAsync(Buffer.from(data, 'base64'))).result, record.data as string)
      : record.data
    const launchesFile = path.join(userData, 'worker-launches.json')
    await expect.poll(() => fs.existsSync(launchesFile), { timeout: 20_000 }).toBe(true)
    const launchesRaw = fs.readFileSync(launchesFile, 'utf8')
    const launches = JSON.parse(launchesRaw) as { version: number; workers: Array<Record<string, AnyApi>> }

    // ── leave the Tower's workspace: WS_A becomes the active one ──
    await win.locator('.workspace-item', { hasText: WS_A_NAME }).click()
    await expect.poll(async () => (await loadSaved(win))?.activeWorkspaceId, { timeout: 20_000 }).toBe(WS_A)
    await win.waitForTimeout(2_000)
    const pidsBefore = Object.fromEntries([T, W1, W2].map(id => [id, registryPid(userData, id)]))
    const w3PidBefore = registryPid(userData, W3)
    const sPid = readPid(userData)
    if (sPid) serverPids.add(sPid)
    log(`before quit: Terminal Server ${sPid}, PTY pids ${JSON.stringify(pidsBefore)}, W3 ${w3PidBefore}`)

    // ── R5 reference calls while BAT is up ──
    const notifyEnv = (port: number, logDir: string): NodeJS.ProcessEnv => {
      const e: NodeJS.ProcessEnv = {}
      for (const [k, v] of Object.entries(process.env)) if (!k.startsWith('BAT_') && !k.startsWith('CT_')) e[k] = v
      return { ...e, BAT_REMOTE_PORT: String(port), BAT_REMOTE_TOKEN: serverToken, BAT_SERVER_CERT_PATH: path.join(userData, 'server-cert.json'), BAT_HELPER_LOG_DIR: logDir, BAT_USER_DATA: tmp }
    }
    const notifyArgs = ['--source', 'T1074', '--target', SHELL_A, '--no-pty-write', R5_MESSAGE]
    const r5Reference = await runHelper('bat-notify.mjs', notifyEnv(remotePort, helperLogs), notifyArgs, folderA)
    log(`R5 reference: exit=${r5Reference.code} ${r5Reference.ms} ms stdout=${JSON.stringify(r5Reference.stdout.trim())}`)
    // accepted, then closed at once: not ECONNREFUSED → never retried
    const closer = net.createServer(s => s.destroy())
    const closerPort = await freePort()
    await new Promise<void>(resolve => closer.listen(closerPort, '127.0.0.1', () => resolve()))
    const r5Closed = await runHelper('bat-notify.mjs', notifyEnv(closerPort, helperLogsBad), notifyArgs, folderA)
    await new Promise<void>(resolve => closer.close(() => resolve()))
    log(`R5 accepted-then-closed: exit=${r5Closed.code} ${r5Closed.ms} ms stderr=${JSON.stringify(r5Closed.stderr.trim().slice(0, 300))}`)

    // ── quit keeping the Terminal Server; a notify started now hits the closed port ──
    quitUserData = { userData, runtimeId }
    await app.evaluate(({ dialog }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(dialog as any).showMessageBox = async () => ({ response: 1, checkboxChecked: false })
    })
    let timer: NodeJS.Timeout | undefined
    const closed = await Promise.race([
      app.close().then(() => true, () => true),
      new Promise<boolean>(resolve => { timer = setTimeout(() => resolve(false), 20_000) }),
    ])
    clearTimeout(timer)
    if (!closed) { log('app.close() did not finish within 20 s — killing the Electron process'); try { app.process().kill() } catch { /* gone */ } }
    inst = undefined
    expect(sPid !== null && isAlive(sPid), 'the Terminal Server survives the quit').toBe(true)
    for (const id of [T, W1, W2]) expect(pidsBefore[id] !== null && isAlive(pidsBefore[id]!), `PTY ${id} survives the quit`).toBe(true)
    // R6: end W3's PTY tree while BAT is gone (the Terminal Server drops it from its list)
    expect(w3PidBefore !== null && isAlive(w3PidBefore), `PTY ${W3} survives the quit`).toBe(true)
    await run('taskkill', ['/T', '/F', '/PID', String(w3PidBefore)]).catch(() => '')
    await expect.poll(() => isAlive(w3PidBefore!), { timeout: 15_000, message: 'W3 PTY ended' }).toBe(false)
    log(`R6: W3 PTY tree (pid ${w3PidBefore}) ended while BAT is gone`)

    const r5Start = Date.now()
    const r5Running = runHelper('bat-notify.mjs', notifyEnv(remotePort, helperLogs), notifyArgs, folderA)
    let r5Done: HelperRun | null = null
    void r5Running.then(r => { r5Done = r })
    await new Promise(r => setTimeout(r, 4_000))
    const r5ExitedEarly = r5Done !== null
    const retriesWhileDown = helperEvents(helperLogs, 'bat-notify').filter(e => e.event === 'connect-retry' && Date.parse(e.ts) >= r5Start).length
    log(`R5: 4 s after the quit the notify ${r5ExitedEarly ? 'had already exited' : 'still runs'}; connect-retry events so far ${retriesWhileDown}`)

    // ── reopen the same runtime on the same port, Recovery "keep" ──
    relaunched = await withoutInheritedAgentEnv(() => launchIsolated('t1074', log, { env, runtimeId, remotePort }))
    const { win: win2, userData: userData2 } = relaunched
    expect(userData2).toBe(userData)
    const reopenMark = debugLog().length
    const newLog = () => debugLog().slice(reopenMark)
    const prompt = win2.locator('.recovery-prompt-dialog')
    await expect(prompt).toBeVisible({ timeout: 30_000 })
    await win2.waitForTimeout(1_000)
    await prompt.locator('.recovery-prompt-actions .btn-primary').click()
    await expect.poll(() => /\[PtyManager\] replay: \d+ active PTY\(s\) found on reconnect/.test(debugLog()), { timeout: 30_000 }).toBe(true)
    await win2.waitForTimeout(3_000)
    const r5 = await r5Running
    const r5Events = helperEvents(helperLogs, 'bat-notify').filter(e => Date.parse(e.ts) >= r5Start && /^connect-retry/.test(e.event))
    log(`R5 retried notify: exit=${r5.code} after ${r5.ms} ms; events ${JSON.stringify(r5Events.map(e => ({ event: e.event, attempt: e.attempt, waitMs: e.waitMs, code: e.code, attempts: e.attempts, result: e.result })))}`)

    const workspaceShown = (id: string) => newLog().split('\n').some(l => l.includes(`pty:create id=${id} saved`))
    const activeAfter = (await loadSaved(win2))?.activeWorkspaceId
    const shownEarly = [W1, W2, W3].filter(workspaceShown)
    log(`after reopen: active workspace ${activeAfter}; saved-Worker pty:create lines before showing WS_T: ${JSON.stringify(shownEarly)}`)
    const restoreLines = newLog().split('\n').filter(l => /\[worker-launch\]|\[tower-role\] (restored|not restored)|\[claude-session\] (restored|dropped)/.test(l))
      .map(l => l.replace(/^\[[^\]]+\] \[[A-Z]+\] /, '').slice(0, 220))
    for (const l of restoreLines) log(`  reopen log: ${l}`)

    // ── queries without showing WS_T ──
    const after = await queryAll(win2, 'after')
    const shownDuringQueries = [W1, W2, W3].filter(workspaceShown)
    const activeDuringQueries = (await loadSaved(win2))?.activeWorkspaceId

    await check('R1 (BUG-259) Tower agent / agentKind / agentSessionId after reattach, workspace not shown', ev => {
      ev(`active workspace while querying: ${activeDuringQueries}; Tower workspace ${WS_T}`)
      ev(`before: ${JSON.stringify(before.tower)}`)
      ev(`after:  ${JSON.stringify(after.tower)}`)
      ev(`list rows after: ${JSON.stringify(after.rows)}`)
      expect(activeDuringQueries).toBe(WS_A)
      expect(after.tower?.agent).toBe('claude-cli')
      expect(after.tower?.agentKind).toBe('claude')
      expect(after.tower?.agentSessionId).toBeTruthy()
      expect(after.tower?.agentSessionId).toBe(before.tower?.agentSessionId)
      expect(after.tower?.role).toBe('tower')
      expect(after.rows[T]?.agentKind).toBe('claude')
      expect(after.rows[T]?.agentSessionId).toBe(before.tower?.agentSessionId)
    })
    await check('R2 (BUG-259) helper Worker workorder after reattach', ev => {
      ev(`Workers' own whoami after: ${JSON.stringify(after.workers)}`)
      ev(`Tower list rows after: ${JSON.stringify([W1, W2].map(w => after.rows[w]))}`)
      ev(`saved-Worker pty:create lines before the queries ended: ${JSON.stringify(shownDuringQueries)}`)
      expect(shownDuringQueries).toEqual([])
      expect(after.workers[W1] && 'workorder' in after.workers[W1]!).toBe(true)
      expect(after.workers[W1]?.workorder).toBe(WO_PLAIN)
      expect(after.workers[W2]?.workorder).toBe(WO_YOLO)
      expect(after.rows[W1]?.workorder).toBe(WO_PLAIN)
      expect(after.rows[W2]?.workorder).toBe(WO_YOLO)
    })
    await check('R3 (BUG-263) yolo Worker yolo / preset after reattach; worker-launches.json', ev => {
      const entries = launches.workers.map(w => ({ ...w, terminalId: String(w.terminalId).slice(0, 8) }))
      ev(`worker-launches.json (before quit): version ${launches.version}, entries ${JSON.stringify(entries)}`)
      ev(`keys per entry: ${JSON.stringify([...new Set(launches.workers.flatMap(w => Object.keys(w)))].sort())}`)
      ev(`before: W1 ${JSON.stringify(pick(before.workers[W1], ['yolo', 'agent']))} W2 ${JSON.stringify(pick(before.workers[W2], ['yolo', 'agent']))}`)
      ev(`after:  W1 ${JSON.stringify(pick(after.workers[W1], ['yolo', 'agent']))} W2 ${JSON.stringify(pick(after.workers[W2], ['yolo', 'agent']))}`)
      const restored = restoreLines.filter(l => l.includes(`[worker-launch] restored: terminal=${W2.slice(0, 8)}`))
      ev(`restore log: ${JSON.stringify(restored)}`)
      expect(launchesRaw.includes(serverToken)).toBe(false)
      expect(launchesRaw).not.toMatch(/batcap\./)
      const yoloEntry = launches.workers.find(w => w.terminalId === W2)
      const plainEntry = launches.workers.find(w => w.terminalId === W1)
      expect(yoloEntry?.agentPreset).toBe(WORKER_AGENT)
      expect(yoloEntry?.ctMode).toBe('yolo')
      expect(plainEntry?.agentPreset).toBe(WORKER_AGENT)
      expect(after.workers[W2]?.yolo).toBe(true)
      expect(after.workers[W2]?.agent).toBe(WORKER_AGENT)
      expect(after.workers[W1]?.yolo).toBe(false)
      expect(after.workers[W1]?.agent).toBe(WORKER_AGENT)
      expect(restored.length).toBeGreaterThan(0)
      expect(restored[0]).toContain('mode=yolo')
    })

    // ── show the Tower's workspace: the saved Worker tabs are created again while their PTYs run ──
    await win2.locator('.workspace-item', { hasText: WS_T_NAME }).click()
    await expect.poll(() => [W1, W2, W3].every(workspaceShown), { timeout: 30_000 }).toBe(true)
    await win2.waitForTimeout(2_000)
    await check('R4 (BUG-262 / BUG-266) rebuilt Worker tab with its PTY still running logs created=false, bound to the Tower', ev => {
      const lines = newLog().split('\n').filter(l => [W1, W2].some(w => l.includes(`pty:create id=${w} saved`))).map(l => l.replace(/^\[[^\]]+\] \[[A-Z]+\] /, '').slice(0, 240))
      for (const l of lines) ev(`log: ${l}`)
      const pidsAfter = Object.fromEntries([T, W1, W2].map(id => [id, registryPid(userData2, id)]))
      ev(`PTY pids before ${JSON.stringify(pidsBefore)} after ${JSON.stringify(pidsAfter)}`)
      expect(pidsAfter).toEqual(pidsBefore)
      for (const w of [W1, W2]) {
        const line = lines.find(l => l.includes(`pty:create id=${w} saved`))
        expect(line).toMatch(/saved helper Worker → created=false \(unchanged: PTY still running; not applied: /)
        expect(line).toContain(`not applied: worker tower=${T})`) // T1078: no longer `restricted (tower-gone)`
      }
    })
    await check('R6 (BUG-266) Worker whose PTY ended while BAT was gone: rebuilt bound to the reattached Tower, notifies it', async ev => {
      const line = newLog().split('\n').find(l => l.includes(`pty:create id=${W3} saved`))?.replace(/^\[[^\]]+\] \[[A-Z]+\] /, '').slice(0, 240)
      ev(`log: ${line}`)
      const w3PidAfter = registryPid(userData2, W3)
      ev(`W3 PTY pid before ${w3PidBefore} after ${w3PidAfter}`)
      expect(line).toBe(`[panel-dispatch] pty:create id=${W3} saved helper Worker → worker tower=${T}`)
      expect(w3PidAfter).not.toBeNull()
      expect(w3PidAfter).not.toBe(w3PidBefore)
      const probe = slash(path.join(root, 'r6-probe.mjs'))
      const outFile = slash(path.join(jobsDir, 'r6-probe.json'))
      fs.writeFileSync(probe, R6_PROBE(outFile))
      await win2.waitForTimeout(1_500) // the new shell's prompt
      await win2.evaluate(({ tid, d }) => (window as AnyApi).electronAPI.pty.write(tid, d), { tid: W3, d: `node "${probe}"\r` })
      await expect.poll(() => fs.existsSync(outFile), { timeout: 60_000, message: 'R6 probe result' }).toBe(true)
      const res = JSON.parse(fs.readFileSync(outFile, 'utf8')) as { towerTerminalId: string | null; terminalId: string | null; token: boolean; port: boolean; notify: { code: number; stdout: string; stderr: string } }
      ev(`new shell env: BAT_TERMINAL_ID=${res.terminalId} BAT_TOWER_TERMINAL_ID=${res.towerTerminalId} token=${res.token ? 'set' : 'unset'} port=${res.port ? 'set' : 'unset'}`)
      ev(`bat-notify → Tower: exit ${res.notify.code} stdout ${JSON.stringify(res.notify.stdout.trim())} stderr ${JSON.stringify(res.notify.stderr.trim().slice(0, 200))}`)
      expect(res.terminalId).toBe(W3)
      expect(res.towerTerminalId).toBe(T)
      expect(res.notify.code).toBe(0)
    })
    await check('R5 (BUG-260) refused connect retried until the reopened BAT listens; other failures not retried', ev => {
      ev(`reference (BAT up): exit ${r5Reference.code}, ${r5Reference.ms} ms, stdout ${JSON.stringify(r5Reference.stdout.trim())}`)
      ev(`during the gap: still running 4 s after the quit = ${!r5ExitedEarly}; retries by then ${retriesWhileDown}`)
      ev(`retried: exit ${r5.code}, ${r5.ms} ms, stdout ${JSON.stringify(r5.stdout.trim())}, stderr ${JSON.stringify(r5.stderr.trim().slice(0, 200))}`)
      ev(`retry events: ${JSON.stringify(r5Events.map(e => ({ event: e.event, attempt: e.attempt, waitMs: e.waitMs, code: e.code, attempts: e.attempts, result: e.result })))}`)
      const closedEvents = helperEvents(helperLogsBad, 'bat-notify').filter(e => /^connect-retry/.test(e.event))
      ev(`accepted-then-closed: exit ${r5Closed.code}, ${r5Closed.ms} ms, retry events ${closedEvents.length}, stderr ${JSON.stringify(r5Closed.stderr.trim().slice(0, 200))}`)
      expect(r5Reference.code).toBe(0)
      expect(r5ExitedEarly).toBe(false)
      expect(retriesWhileDown).toBeGreaterThan(0)
      expect(r5Events.filter(e => e.event === 'connect-retry').every(e => e.code === 'ECONNREFUSED')).toBe(true)
      expect(r5Events.find(e => e.event === 'connect-retry-end')?.result).toBe('connected')
      expect(r5.code).toBe(r5Reference.code)
      expect(r5.stdout).toBe(r5Reference.stdout)
      expect(r5Closed.code).toBe(1)
      expect(closedEvents).toEqual([])
      expect(r5Closed.ms).toBeLessThan(10_000)
    })

    expect(debugLog()).not.toMatch(/batcap\.[A-Za-z0-9_-]{16,}/)
    expect(debugLog().includes(serverToken)).toBe(false)
    expect(proxy.attempts.filter(a => /api\.anthropic\.com/.test(a))).toEqual([])
    const s2 = readPid(userData2)
    if (s2) serverPids.add(s2)
  } finally {
    const out = { claudeVersion, cases }
    log(`results: ${cases.map(c => `${c.id.split(' ')[0]}=${c.verdict}`).join(' ')}`)
    try { fs.writeFileSync(test.info().outputPath('t1074-results.json'), JSON.stringify(out, null, 2)) } catch { /* ignore */ }
    if (process.env.T1074_RESULTS) fs.writeFileSync(process.env.T1074_RESULTS, JSON.stringify(out, null, 2))
    if (inst) await closeIsolated(inst, log)
    if (relaunched) await closeIsolated(relaunched, log)
    for (const pid of serverPids) await killLeftoverServer(pid)
    if (!relaunched && quitUserData && path.basename(quitUserData.userData).includes(`-runtime-${quitUserData.runtimeId}`)) {
      fs.rmSync(quitUserData.userData, { recursive: true, force: true })
      log(`runtime userData removed: ${!fs.existsSync(quitUserData.userData)}`)
    }
    await fake.close()
    await proxy.close()
    for (const dir of [tmp, root]) {
      try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 }) } catch (e) { log(`could not remove ${dir}: ${e instanceof Error ? e.message : String(e)}`) }
    }
  }
  expect(cases.length).toBe(6)
  expect(cases.filter(c => c.verdict === 'FAIL').map(c => `${c.id}: ${c.error}`)).toEqual([])
})
