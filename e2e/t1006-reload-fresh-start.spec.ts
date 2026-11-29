// BUG-244 / T1006: View→Reload (same main process) → Recovery prompt → "fresh start".
//
// Before T1006 PtyManager was still connected to the server the fresh start ended with `server:shutdown`; it took
// the IPC `exit` for a crash, re-forked a server (A) and rebuilt the tabs' PTYs on it, while the fresh start waited
// 5 s for "the server in the pid file" (A), removed A's files and forked another one (B). The tabs wrote to B, their
// shells ran on A (no output), and A with its shells outlived the app (T1005: 6 / 6).
//
// Isolated source build (`npx vite build` first), see fixtures/electron-isolation.ts. Windows only (process tree
// read with Get-CimInstance). Each round: one workspace with 3 shell tabs → (shell variant: change the global shell)
// → reload → the prompt → "fresh start" → then
//   - exactly one Terminal Server of this instance runs: the pid file's, not the old one; the old shells are gone
//   - the first tab answers an `echo`
//   - the reloaded tabs' `pty:create` were held until the answer (logged `[BUG-146] … held`)
//   - after closing the instance nothing of it is left (servers, shells)
// Control: no reload, close → nothing left. `T1006_ROUNDS` (default 3) rounds per variant.
//
// Only processes whose command line is this checkout's dist-electron/terminal-server.js and whose parent is this
// instance's main process are looked at (another worktree's / the user's BAT is never touched). Teardown kills a
// leftover of this instance (tree) and removes the runtime userData and the temp workspace, also when a step failed.

import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  TERMINAL_SERVER_SCRIPT,
  closeIsolated,
  launchIsolated,
  readPid,
  run,
  testLogger,
  type IsolatedInstance,
} from './fixtures/electron-isolation'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const log = testLogger('t1006')
const WS = 'e2e-t1006-ws'
const TABS = ['e2e-t1006-a', 'e2e-t1006-b', 'e2e-t1006-c']
const ROUNDS = Number(process.env.T1006_ROUNDS || 3)

interface Proc { ProcessId: number; ParentProcessId: number; Name: string; CommandLine: string | null }

async function processTable(): Promise<Proc[]> {
  const out = await run('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-Command',
    'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress',
  ], 60_000)
  return JSON.parse(out) as Proc[]
}

function terminalServers(table: Proc[]): Proc[] {
  const script = TERMINAL_SERVER_SCRIPT.toLowerCase()
  return table.filter(p => (p.CommandLine ?? '').toLowerCase().includes(script))
}

function descendants(table: Proc[], root: number): Proc[] {
  const children = new Map<number, Proc[]>()
  for (const p of table) {
    if (p.ProcessId === p.ParentProcessId) continue
    const list = children.get(p.ParentProcessId) ?? []
    list.push(p)
    children.set(p.ParentProcessId, list)
  }
  const out: Proc[] = []
  const stack = [root]
  const seen = new Set<number>([root])
  while (stack.length) {
    for (const child of children.get(stack.pop()!) ?? []) {
      if (seen.has(child.ProcessId)) continue
      seen.add(child.ProcessId)
      out.push(child)
      stack.push(child.ProcessId)
    }
  }
  return out
}

function registry(userData: string): { serverPid?: number; ptys: { id: string; pid: number }[] } | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(userData, 'bat-pty-registry.json'), 'utf8'))
  } catch {
    return null
  }
}

function debugLog(userData: string): string[] {
  const dir = path.join(userData, 'Logs')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).sort()
    .flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').split('\n'))
}

function isAlive(pid: number): boolean {
  try { process.kill(pid, 0); return true } catch (err) { return (err as NodeJS.ErrnoException).code === 'EPERM' }
}

const TIMELINE = /\[terminal-server\]|\[BUG-146\]|pty:create SKIP|server spawned PTY|re-fork|Terminal Server died|fresh start|recovery complete/

type Variant = 'reload' | 'shell-reload' | 'control'

async function scenario(variant: Variant, round: number): Promise<void> {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1006-'))
  const folder = path.join(tmp, 'ws')
  fs.mkdirSync(folder, { recursive: true })
  let inst: IsolatedInstance | undefined
  const seenServers = new Set<number>()
  const seenShells = new Set<number>()
  let mainPid = 0
  let closeTimedOut = false
  const teardownLog = (line: string) => {
    if (line.includes('app.close() did not finish')) closeTimedOut = true
    log(line)
  }
  try {
    inst = await launchIsolated(`t1006-${variant}-${round}`, log)
    const { app, win, userData } = inst
    mainPid = await app.evaluate(() => process.pid)
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    const seed = {
      workspaces: [{ id: WS, name: 'T1006', folderPath: folder, createdAt: Date.now() }],
      activeWorkspaceId: WS,
      activeGroup: null,
      terminals: TABS.map(id => ({ id, workspaceId: WS, type: 'terminal', title: 'New Terminal', cwd: folder })),
      activeTerminalId: TABS[0],
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect(win.locator('.workspace-container.active .terminal-wrapper')).toHaveCount(TABS.length, { timeout: 30_000 })
    // background tabs create their PTY too (restored tabs); wait for every one in the registry
    await expect.poll(() => registry(userData)?.ptys.filter(p => TABS.includes(p.id)).length ?? 0, { timeout: 45_000 }).toBe(TABS.length)
    await win.waitForTimeout(1_500)
    const s1 = readPid(userData)!
    const shells1 = registry(userData)!.ptys.map(p => p.pid)
    seenServers.add(s1)
    shells1.forEach(p => seenShells.add(p))
    descendants(await processTable(), s1).forEach(p => seenShells.add(p.ProcessId))
    log(`${variant} #${round} before: server ${s1}, shells ${JSON.stringify(shells1)}, main ${mainPid}`)

    if (variant === 'control') return

    if (variant === 'shell-reload') {
      const changed = await win.evaluate(async () => {
        const api = (window as AnyApi).electronAPI
        const raw = await api.settings.load()
        const s = (typeof raw === 'string' ? JSON.parse(raw) : raw) ?? {}
        s.shell = s.shell === 'powershell' ? 'cmd' : 'powershell'
        await api.settings.save(JSON.stringify(s))
        return s.shell
      })
      log(`global shell set to ${changed}`)
    }
    const logStart = debugLog(userData).length
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    const prompt = win.locator('.recovery-prompt-dialog')
    await expect(prompt).toBeVisible({ timeout: 30_000 })
    await win.waitForTimeout(1_500)
    await prompt.locator('.recovery-prompt-actions .btn-secondary').click() // "fresh start"

    // the fresh start: the old server ends, one new server comes up with the pid file
    await expect.poll(() => isAlive(s1), { timeout: 15_000 }).toBe(false)
    await expect.poll(() => { const pid = readPid(userData); return pid !== null && pid !== s1 && isAlive(pid) }, { timeout: 15_000 }).toBe(true)
    await win.waitForTimeout(6_000) // past the 5 s the fresh start used to wait before forking a second server
    const t2 = await processTable()
    const ours = terminalServers(t2).filter(p => p.ParentProcessId === mainPid || seenServers.has(p.ProcessId))
    ours.forEach(p => seenServers.add(p.ProcessId))
    for (const s of ours) descendants(t2, s.ProcessId).forEach(p => seenShells.add(p.ProcessId))
    const pidFile = readPid(userData)
    const after = {
      oldServerAlive: isAlive(s1),
      oldShellsAlive: shells1.filter(isAlive),
      pidFile,
      servers: ours.map(p => ({ pid: p.ProcessId, tree: descendants(t2, p.ProcessId).map(c => c.Name) })),
      registry: registry(userData)?.ptys.map(p => p.id),
    }
    log(`${variant} #${round} after fresh start: ${JSON.stringify(after)}`)

    // the tab answers on the new server
    const marker = `T1006ECHO${variant.length}${round}`
    await win.evaluate((id) => {
      const w = window as AnyApi
      w.__t1006Out = ''
      w.electronAPI.pty.onOutput((outId: string, data: string) => { if (outId === id) w.__t1006Out += data })
    }, TABS[0])
    await win.evaluate(([id, m]) => (window as AnyApi).electronAPI.pty.write(id, `echo ${m}\r`), [TABS[0], marker])
    let echoed = false
    try {
      await expect.poll(async () => ((await win.evaluate(() => (window as AnyApi).__t1006Out as string)) ?? '').includes(marker), { timeout: 10_000 }).toBe(true)
      echoed = true
    } catch { /* asserted below */ }
    const timeline = debugLog(userData).slice(logStart).filter(l => TIMELINE.test(l))
    for (const line of timeline) log(`  log: ${line.slice(0, 220)}`)
    const heldCreates = TABS.filter(id => timeline.some(l => l.includes(`[BUG-146] pty:create id=${id} held`)))

    expect.soft(after.oldServerAlive, 'old server ended').toBe(false)
    expect.soft(after.oldShellsAlive, 'old shells ended').toEqual([])
    expect.soft(after.servers.map(s => s.pid), 'exactly one Terminal Server of this instance: the pid file one').toEqual([pidFile])
    expect.soft(timeline.some(l => l.includes('triggering recovery') || l.includes('re-forked with pid')), 'no recovery re-fork').toBe(false)
    expect.soft(timeline.some(l => l.includes('fresh start: old server still running')), 'no 5 s wait timeout').toBe(false)
    expect.soft(heldCreates, "the reloaded tabs' creates were held until the answer").toEqual(TABS)
    expect.soft(echoed, 'the first tab answers an echo after the fresh start').toBe(true)
  } finally {
    const closeStarted = Date.now()
    if (inst) await closeIsolated(inst, teardownLog)
    const closeMs = Date.now() - closeStarted
    log(`${variant} #${round} closeIsolated ${closeMs} ms (app.close() ${closeTimedOut ? 'timed out (20 s)' : 'finished'})`)
    await new Promise(r => setTimeout(r, 3_000))
    const t3 = await processTable()
    const leftServers = [...new Set([
      ...[...seenServers].filter(isAlive),
      ...terminalServers(t3).filter(p => mainPid && p.ParentProcessId === mainPid).map(p => p.ProcessId),
    ])]
    const leftShells = [...seenShells].filter(isAlive)
    log(`${variant} #${round} after teardown: servers ${JSON.stringify(leftServers)}, shells ${JSON.stringify(leftShells)}`)
    for (const pid of leftServers) await run('taskkill', ['/T', '/F', '/PID', String(pid)]).catch(() => '')
    for (const pid of leftShells.filter(isAlive)) await run('taskkill', ['/T', '/F', '/PID', String(pid)]).catch(() => '')
    if (inst && fs.existsSync(inst.userData) && path.basename(inst.userData).includes(`-runtime-${inst.runtimeId}`)) {
      for (let i = 0; i < 10 && fs.existsSync(inst.userData); i++) {
        try { fs.rmSync(inst.userData, { recursive: true, force: true }) } catch { await new Promise(r => setTimeout(r, 500)) }
      }
    }
    for (let i = 0; i < 10 && fs.existsSync(tmp); i++) {
      try { fs.rmSync(tmp, { recursive: true, force: true }) } catch { await new Promise(r => setTimeout(r, 500)) }
    }
    expect.soft(leftServers, 'no Terminal Server of this instance left after closing').toEqual([])
    expect.soft(leftShells, 'no shell of this instance left after closing').toEqual([])
  }
}

test.skip(process.platform !== 'win32', 'Windows only')

for (const variant of ['reload', 'shell-reload', 'control'] as const) {
  for (let round = 1; round <= ROUNDS; round++) {
    test(`BUG-244: ${variant} #${round}`, async () => {
      test.setTimeout(240_000)
      await scenario(variant, round)
    })
  }
}
