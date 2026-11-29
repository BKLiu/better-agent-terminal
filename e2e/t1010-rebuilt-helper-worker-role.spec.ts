// BUG-246 / T1010: the helper role of a helper-dispatched Worker tab whose PTY is created again.
//
// Isolated source build (`npx vite build` first), see fixtures/electron-isolation.ts. The Tower is a plain
// tab that declares `--set-role tower --bat-contract 2`; it dispatches a Worker (a custom CLI that records its
// env, nothing starts an LLM). Each path below ends the Worker's PTY in a different way and records the role
// main issued for the new PTY (`[helper-cap] issued: terminal=<worker> role=…`) and the Worker's
// `BAT_TOWER_TERMINAL_ID` in the new shell:
//
//   ③ the Terminal Server alone is killed (T0704 recovery rebuilds the PTYs with their env): kept as it was
//   ① ⏻ after the shell ended (`pty:restart` finds no instance → `pty:create`): the Tower still runs declared
//      → bound again (`worker tower=<Tower>`)
//   ② quit stopping the Terminal Server, relaunch (restored tabs → `pty:create`; the Tower's new PTY has made
//      no declaration) → restricted
//   ④ declare again, ⏻ binds the Worker again, then View → Reload → "fresh start" (T1006; D594: the role is
//      decided after the hold is released, when the old Tower's declaration is gone) → restricted
//   then the Tower still closes it with `--close-worker` (the T0537 ownership saved with the tab is unchanged)
//
// Before T1010 every new PTY of ①②④ got `role=tower` and no `BAT_TOWER_TERMINAL_ID` (BUG-246).
// 🔴 Never a tower capability for the Worker tab.

import { test, expect, type ElectronApplication, type Page } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  TERMINAL_SERVER_SCRIPT,
  closeIsolated,
  commandLineOf,
  launchIsolated,
  readPid,
  run,
  testLogger,
  type IsolatedInstance,
} from './fixtures/electron-isolation'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const log = testLogger('t1010')
const WS = 'e2e-t1010-ws'
const TOWER = 'e2e-t1010-tower'
const WORKER_AGENT = 'e2e-t1010-worker'
const WORKORDER = 'T1010'
/** T1010_EXPECT=bug: the measurement before the fix (records the roles, asserts nothing about them). */
const EXPECT_BUG = process.env.T1010_EXPECT === 'bug'

interface StepResult {
  kind: string
  code?: number | null
  stdout?: string
  stderr?: string
  terminalId?: string
  towerTerminalId?: string
  hasToken?: boolean
}

/** Same runner as t0576 (env / helper steps, results to `spec.out`); the token is never written, only whether it is set. */
const RUNNER = `
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const env = { ...process.env }
if (spec.port) env.BAT_REMOTE_PORT = String(spec.port)
const sub = s => String(s).replace(/\\$BAT_TERMINAL_ID/g, env.BAT_TERMINAL_ID || '')
const results = []
for (const step of spec.steps) {
  if (step.kind === 'env') {
    results.push({ kind: 'env', terminalId: env.BAT_TERMINAL_ID, towerTerminalId: env.BAT_TOWER_TERMINAL_ID, hasToken: !!env.BAT_REMOTE_TOKEN })
  } else if (step.kind === 'helper') {
    const args = step.args.map(sub)
    const run = spawnSync(process.execPath, [path.join(env.BAT_HELPER_DIR, step.script), ...args], { env, encoding: 'utf8', timeout: 30000, windowsHide: true })
    results.push({ kind: 'helper', script: step.script, args, code: run.status, stdout: run.stdout, stderr: run.stderr })
  }
}
const out = sub(spec.out)
fs.writeFileSync(out + '.tmp', JSON.stringify(results, null, 2))
fs.renameSync(out + '.tmp', out)
`

function readResults(file: string): StepResult[] | undefined {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) as StepResult[] : undefined
}

function debugLines(userData: string): string[] {
  const dir = path.join(userData, 'Logs')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).sort()
    .flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').split('\n'))
}

/** The roles main issued for terminal `id`, in order (`[helper-cap] issued: terminal=<id> role=<role>`). */
function issuedRoles(userData: string, id: string): string[] {
  const marker = `[helper-cap] issued: terminal=${id} role=`
  return debugLines(userData).filter(l => l.includes(marker)).map(l => l.slice(l.indexOf(marker) + marker.length).trim())
}

function isAlive(pid: number): boolean {
  try { process.kill(pid, 0); return true } catch (err) { return (err as NodeJS.ErrnoException).code === 'EPERM' }
}

async function killLeftoverServer(pid: number | null): Promise<void> {
  if (pid === null || !isAlive(pid)) return
  const cmd = await commandLineOf(pid)
  if (!cmd.toLowerCase().includes(TERMINAL_SERVER_SCRIPT.toLowerCase())) return
  if (process.platform === 'win32') await run('taskkill', ['/T', '/F', '/PID', String(pid)]).catch(() => '')
  else try { process.kill(pid, 'SIGKILL') } catch { /* ignore */ }
}

/** Quit, answering the dialog with "Quit" and "also stop Terminal Server" checked. */
async function quitStoppingTerminalServer(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ dialog }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(dialog as any).showMessageBox = async () => ({ response: 1, checkboxChecked: true })
  })
  let timer: NodeJS.Timeout | undefined
  const closed = await Promise.race([
    app.close().then(() => true, () => true),
    new Promise<boolean>(resolve => { timer = setTimeout(() => resolve(false), 20_000) }),
  ])
  clearTimeout(timer)
  if (!closed) {
    log('app.close() did not finish within 20 s — killing the Electron process')
    try { app.process().kill() } catch { /* already gone */ }
  }
}

const ptyWrite = (win: Page, id: string, data: string): Promise<{ ok: boolean } | null> =>
  win.evaluate(([i, d]) => (window as AnyApi).electronAPI.pty.write(i, d), [id, data] as const)

async function clickRestart(win: Page, title: string): Promise<void> {
  await win.locator('.thumbnail', { hasText: title }).first().click()
  const panel = win.locator('.terminal-wrapper.active .main-panel')
  await expect(panel.locator('.main-panel-title')).toContainText(title, { timeout: 10_000 })
  await panel.getByTitle('Restart terminal').click()
  await win.getByRole('button', { name: 'Confirm Restart' }).click()
}

test('a helper-dispatched Worker tab created again: bound again or restricted, never a tower capability', async () => {
  test.setTimeout(480_000)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1010-'))
  const folder = path.join(tmp, 'ws')
  fs.mkdirSync(folder, { recursive: true })
  const slash = (p: string) => p.split(path.sep).join('/')
  const runner = slash(path.join(tmp, 'runner.cjs'))
  fs.writeFileSync(runner, RUNNER)
  const workerSpec = slash(path.join(tmp, 'worker-spec.json'))
  fs.writeFileSync(workerSpec, JSON.stringify({ out: slash(path.join(tmp, 'worker-$BAT_TERMINAL_ID.json')), steps: [{ kind: 'env' }] }))

  let specSeq = 0
  const runInTab = async (win: Page, id: string, steps: unknown[], port: number): Promise<StepResult[]> => {
    const n = specSeq++
    const out = slash(path.join(tmp, `tab-${n}.json`))
    const spec = slash(path.join(tmp, `tab-${n}-spec.json`))
    fs.writeFileSync(spec, JSON.stringify({ out, steps, port }))
    await expect.poll(async () => (await ptyWrite(win, id, ''))?.ok ?? null, { timeout: 30_000 }).toBe(true)
    await win.waitForTimeout(800)
    await ptyWrite(win, id, `node "${runner}" "${spec}"\r`)
    await expect.poll(() => readResults(out) !== undefined, { timeout: 60_000 }).toBe(true)
    const results = readResults(out)!
    log(`tab ${id} step ${n}: ${JSON.stringify(results).slice(0, 1500)}`)
    return results
  }
  const declareTower = async (win: Page, port: number) => {
    const [role] = await runInTab(win, TOWER, [{ kind: 'helper', script: 'bat-terminal.mjs', args: ['--set-role', 'tower', '--bat-contract', '2'] }], port)
    expect(role.code, role.stderr).toBe(0)
  }
  /** Ends the Worker's shell (`exit`), waits until main revoked its capability. */
  const endWorkerShell = async (win: Page, userData: string, worker: string) => {
    const revoked = debugLines(userData).filter(l => l.includes(`[helper-cap] revoked: terminal=${worker}`)).length
    await ptyWrite(win, worker, 'exit\r')
    await expect.poll(() => debugLines(userData).filter(l => l.includes(`[helper-cap] revoked: terminal=${worker}`)).length, { timeout: 20_000 }).toBeGreaterThan(revoked)
    await win.waitForTimeout(1_000)
  }
  const roles: Record<string, { role: string | undefined; towerEnv: string | undefined }> = {}

  let inst: IsolatedInstance | undefined
  let relaunched: IsolatedInstance | undefined
  const serverPids = new Set<number>()
  try {
    inst = await launchIsolated('t1010', log)
    const { app, win, userData, runtimeId, remotePort } = inst
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    expect(await win.evaluate((def) => (window as AnyApi).electronAPI.agent.registerCustomCli(def), {
      id: WORKER_AGENT, name: 'T1010 worker', icon: 'W', color: '#888888', command: 'node', args: [runner, workerSpec],
    })).toBeTruthy()
    await win.evaluate(async (patch) => {
      const a = (window as AnyApi).electronAPI
      const raw = await a.settings.load()
      await a.settings.save(JSON.stringify({ ...(raw ? JSON.parse(raw) : {}), ...patch }))
    }, { createDefaultAgentTerminal: false, defaultTerminalCount: 1, language: 'en' })
    const seed = {
      workspaces: [{ id: WS, name: 'T1010', folderPath: folder, createdAt: Date.now(), defaultAgent: WORKER_AGENT }],
      activeWorkspaceId: WS,
      activeGroup: null,
      terminals: [{ id: TOWER, workspaceId: WS, type: 'terminal', title: 'New Terminal', cwd: folder }],
      activeTerminalId: null,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    const view = win.locator('.workspace-container.active')
    await expect(view.locator('.terminal-wrapper')).toHaveCount(1, { timeout: 30_000 })
    await win.waitForTimeout(2_000)
    const s1 = readPid(userData)
    if (s1) serverPids.add(s1)

    // ── dispatch ──
    await declareTower(win, remotePort)
    const [dispatch] = await runInTab(win, TOWER, [
      { kind: 'helper', script: 'bat-terminal.mjs', args: ['--notify-id', '$BAT_TERMINAL_ID', '--workspace', WS, '--skill', 'ct-exec', '--workorder', WORKORDER] },
    ], remotePort)
    expect(dispatch.code, dispatch.stderr).toBe(0)
    const worker = /Terminal created: (\S+)/.exec(dispatch.stdout ?? '')?.[1]
    expect(worker).toBeTruthy()
    const workerFile = path.join(tmp, `worker-${worker}.json`)
    await expect.poll(() => readResults(workerFile) !== undefined, { timeout: 60_000 }).toBe(true)
    expect(readResults(workerFile)![0]).toMatchObject({ terminalId: worker, towerTerminalId: TOWER })
    expect(issuedRoles(userData, worker!).at(-1)).toBe(`worker tower=${TOWER}`)
    roles.dispatch = { role: issuedRoles(userData, worker!).at(-1), towerEnv: TOWER }
    const workerTitle = `Worker · ${WORKORDER}`
    await expect(view.locator('.thumbnail', { hasText: workerTitle })).toHaveCount(1, { timeout: 20_000 })
    await win.waitForTimeout(2_000) // the tab is saved with its ownership (workspace:save)

    // ── ③ the Terminal Server alone is killed (T0704 recovery) ──
    const sPid = readPid(userData)
    expect(sPid).not.toBeNull()
    serverPids.add(sPid!)
    const before3 = issuedRoles(userData, worker!).length
    await run('taskkill', ['/F', '/PID', String(sPid)])
    await expect.poll(() => debugLines(userData).join('\n'), { timeout: 45_000 }).toContain('[PtyManager] Terminal Server recovery complete')
    await expect.poll(() => issuedRoles(userData, worker!).length, { timeout: 20_000 }).toBeGreaterThan(before3)
    const s3 = readPid(userData)
    if (s3) serverPids.add(s3)
    const [env3] = await runInTab(win, worker!, [{ kind: 'env' }], remotePort)
    roles['③ server recovery'] = { role: issuedRoles(userData, worker!).at(-1), towerEnv: env3.towerTerminalId }

    // ── ① the shell ended, ⏻ ──
    await endWorkerShell(win, userData, worker!)
    const before1 = issuedRoles(userData, worker!).length
    await clickRestart(win, workerTitle)
    await expect.poll(() => issuedRoles(userData, worker!).length, { timeout: 20_000 }).toBeGreaterThan(before1)
    const [env1] = await runInTab(win, worker!, [{ kind: 'env' }], remotePort)
    roles['① ⏻ after exit'] = { role: issuedRoles(userData, worker!).at(-1), towerEnv: env1.towerTerminalId }

    // ── ② quit stopping the Terminal Server, relaunch ──
    await quitStoppingTerminalServer(app)
    inst = undefined
    const before2 = issuedRoles(userData, worker!).length
    expect(debugLines(userData).join('\n')).toContain('[quit] user confirmed quit (stopTerminalServer=true)')
    relaunched = await launchIsolated('t1010', log, { runtimeId })
    const { win: win2, userData: userData2, remotePort: port2 } = relaunched
    expect(userData2).toBe(userData)
    const view2 = win2.locator('.workspace-container.active')
    await expect(view2.locator('.terminal-wrapper')).toHaveCount(2, { timeout: 30_000 })
    await expect.poll(() => issuedRoles(userData2, worker!).length, { timeout: 30_000 }).toBeGreaterThan(before2)
    await win2.waitForTimeout(3_000)
    const s2 = readPid(userData2)
    if (s2) serverPids.add(s2)
    const [env2] = await runInTab(win2, worker!, [{ kind: 'env' }], port2)
    roles['② reopen, server gone'] = { role: issuedRoles(userData2, worker!).at(-1), towerEnv: env2.towerTerminalId }

    // ── ④ declare again, ⏻ binds again, then Reload → "fresh start" ──
    await declareTower(win2, port2)
    await endWorkerShell(win2, userData2, worker!)
    const before4a = issuedRoles(userData2, worker!).length
    await clickRestart(win2, workerTitle)
    await expect.poll(() => issuedRoles(userData2, worker!).length, { timeout: 20_000 }).toBeGreaterThan(before4a)
    const [env4a] = await runInTab(win2, worker!, [{ kind: 'env' }], port2)
    roles['④a ⏻ after declaring again'] = { role: issuedRoles(userData2, worker!).at(-1), towerEnv: env4a.towerTerminalId }
    await win2.waitForTimeout(2_000)
    const before4 = issuedRoles(userData2, worker!).length
    await win2.reload()
    await win2.waitForLoadState('domcontentloaded')
    const prompt = win2.locator('.recovery-prompt-dialog')
    await expect(prompt).toBeVisible({ timeout: 30_000 })
    await win2.waitForTimeout(1_500)
    await prompt.locator('.recovery-prompt-actions .btn-secondary').click() // "fresh start"
    await expect.poll(() => issuedRoles(userData2, worker!).length, { timeout: 30_000 }).toBeGreaterThan(before4)
    await win2.waitForTimeout(3_000)
    const s4 = readPid(userData2)
    if (s4) serverPids.add(s4)
    const [env4] = await runInTab(win2, worker!, [{ kind: 'env' }], port2)
    roles['④ reload → fresh start'] = { role: issuedRoles(userData2, worker!).at(-1), towerEnv: env4.towerTerminalId }
    const [close] = await runInTab(win2, TOWER, [
      { kind: 'helper', script: 'bat-terminal.mjs', args: ['--close-worker', WORKORDER, '--notify-id', '$BAT_TERMINAL_ID'] },
    ], port2)
    roles['close-worker'] = { role: `exit ${close.code}`, towerEnv: (close.stdout ?? '').trim() }
    const panelLines = debugLines(userData2).filter(l => l.includes(`id=${worker}`) && /\[panel-dispatch\]|\[helper-worker\]|\[BUG-146\]/.test(l))
    for (const l of panelLines) log(`  log: ${l.slice(0, 240)}`)

    log(`roles: ${JSON.stringify(roles, null, 2)}`)
    await win2.screenshot({ path: test.info().outputPath('after-fresh-start.png') })
    if (EXPECT_BUG) return
    expect.soft(roles['① ⏻ after exit']).toEqual({ role: `worker tower=${TOWER}`, towerEnv: TOWER })
    expect.soft(roles['③ server recovery']).toEqual({ role: `worker tower=${TOWER}`, towerEnv: TOWER })
    expect.soft(roles['② reopen, server gone']).toEqual({ role: 'restricted', towerEnv: undefined })
    expect.soft(roles['④a ⏻ after declaring again']).toEqual({ role: `worker tower=${TOWER}`, towerEnv: TOWER })
    expect.soft(roles['④ reload → fresh start']).toEqual({ role: 'restricted', towerEnv: undefined })
    expect.soft(close.code, close.stderr).toBe(0)
    expect.soft(close.stdout).toContain(`✓ Worker close scheduled: ${worker}`)
    await expect.soft(view2.locator('.terminal-wrapper')).toHaveCount(1, { timeout: 40_000 })
    for (const id of [worker!]) {
      expect.soft(issuedRoles(userData2, id), 'never a tower capability for the Worker tab').not.toContain('tower')
    }
  } finally {
    if (inst) await closeIsolated(inst, log)
    if (relaunched) await closeIsolated(relaunched, log)
    for (const pid of serverPids) await killLeftoverServer(pid)
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
