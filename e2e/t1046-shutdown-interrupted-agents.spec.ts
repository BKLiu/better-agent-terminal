// PLAN-072 #1 / T1046: Windows ends the session → BAT writes `session-end-record.json` from its `session-end`
// handler; the next start (orphan cleanup) reads it once and shows the shutdown notice.
//
// Isolated source build (`npx vite build` first), see fixtures/electron-isolation.ts. Windows only.
// An approximation of a real shutdown (T1043's experiment): the test sends `WM_QUERYENDSESSION` and
// `WM_ENDSESSION(TRUE)` to the isolated instance's own window — the HWND comes from that instance's main process
// and the script checks with `GetWindowThreadProcessId` that it belongs to that instance's pid before sending
// anything. No other window, no installed BAT, no real shutdown. Windows would then end the PTY holder / Terminal
// Server and the shells; the test does that itself (the isolated instance's Terminal Server only, command line
// checked), then relaunches the same runtime:
//
//   seed one tab → its server PTY runs → WM_ENDSESSION → the Electron process ends on its own, the record lists the
//   tab, reasons `shutdown` → end the isolated Terminal Server tree → relaunch → orphan cleanup → the shutdown
//   toast (`app.shutdownInterrupted`, N = 1), `[shutdown-interruption] detected: evidence=session-end`, the record
//   is gone.
//
// Teardown stops every Terminal Server this test started (pid file + command line check) and removes the runtime
// userData, also when a step failed.

import { test, expect, type ElectronApplication } from '@playwright/test'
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

const log = testLogger('t1046')
const WS = 'e2e-t1046-ws'
const TAB = 'e2e-t1046-tab'
const RECORD = 'session-end-record.json'

/** Sends the two messages to one HWND after checking it belongs to `ExpectedPid` (exit 3 otherwise). */
const SEND_END_SESSION_PS1 = [
  'param([Int64]$Hwnd, [int]$ExpectedPid)',
  "$ErrorActionPreference = 'Stop'",
  'Add-Type -TypeDefinition @"',
  'using System;',
  'using System.Runtime.InteropServices;',
  'public static class T1046Win {',
  '  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);',
  '  [DllImport("user32.dll", SetLastError = true)] public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint msg, UIntPtr wParam, IntPtr lParam, uint flags, uint timeout, out UIntPtr result);',
  '}',
  '"@',
  '$h = [IntPtr]::new($Hwnd)',
  '[uint32]$owner = 0',
  '[void][T1046Win]::GetWindowThreadProcessId($h, [ref]$owner)',
  'if ($owner -ne $ExpectedPid) { Write-Output "OWNER_MISMATCH $owner"; exit 3 }',
  '$r = [UIntPtr]::Zero',
  // WM_QUERYENDSESSION (0x11), lParam 0 = shutdown; SMTO_ABORTIFHUNG (0x2)
  '$q = [T1046Win]::SendMessageTimeout($h, 0x11, [UIntPtr]::Zero, [IntPtr]::Zero, 0x2, 5000, [ref]$r)',
  'Write-Output "QUERY sent=$q result=$r"',
  // WM_ENDSESSION (0x16), wParam TRUE: the session ends
  '$e = [T1046Win]::SendMessageTimeout($h, 0x16, [UIntPtr]::new(1), [IntPtr]::Zero, 0x2, 10000, [ref]$r)',
  'Write-Output "END sent=$e"',
].join('\r\n')

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function registryIds(userData: string): string[] {
  try {
    const reg = JSON.parse(fs.readFileSync(path.join(userData, 'bat-pty-registry.json'), 'utf8')) as { ptys: { id: string }[] }
    return reg.ptys.map(p => p.id)
  } catch {
    return []
  }
}

function readDebugLogs(userData: string): string {
  const dir = path.join(userData, 'Logs')
  if (!fs.existsSync(dir)) return ''
  return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).sort().map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
}

/** Stops the isolated Terminal Server (command line of this repo only) and its tree — what Windows would do. */
async function endIsolatedServer(pid: number | null, why: string): Promise<boolean> {
  if (pid === null || !isAlive(pid)) return false
  const cmd = await commandLineOf(pid)
  if (!cmd.toLowerCase().includes(TERMINAL_SERVER_SCRIPT.toLowerCase())) {
    log(`Terminal Server pid ${pid} command line does not match this repo — left alone: ${cmd.trim()}`)
    return false
  }
  log(`ending isolated Terminal Server pid ${pid} (${why})`)
  await run('taskkill', ['/T', '/F', '/PID', String(pid)], 20_000).catch(() => '')
  return true
}

async function windowHandle(app: ElectronApplication): Promise<{ pid: number; hwnd: string }> {
  return app.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows().find(w => !w.isDestroyed())!
    const buf = win.getNativeWindowHandle()
    const hwnd = buf.length >= 8 ? buf.readBigUInt64LE(0) : BigInt(buf.readUInt32LE(0))
    return { pid: process.pid, hwnd: hwnd.toString() }
  })
}

test.skip(process.platform !== 'win32', 'WM_ENDSESSION is Windows only')

test('WM_ENDSESSION → session-end record → next start lists the shutdown', async () => {
  test.setTimeout(240_000)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1046-'))
  const folder = path.join(tmp, 'ws')
  fs.mkdirSync(folder, { recursive: true })
  const script = path.join(tmp, 'send-end-session.ps1')
  fs.writeFileSync(script, SEND_END_SESSION_PS1, 'utf8')

  let inst: IsolatedInstance | undefined
  let relaunched: IsolatedInstance | undefined
  const serverPids: number[] = []
  let runtime: { userData: string; runtimeId: string } | null = null
  try {
    inst = await launchIsolated('t1046', log)
    const { app, win, userData, runtimeId } = inst
    runtime = { userData, runtimeId }
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    const seed = {
      workspaces: [{ id: WS, name: 'T1046', folderPath: folder, createdAt: Date.now() }],
      activeWorkspaceId: WS,
      activeGroup: null,
      terminals: [{ id: TAB, workspaceId: WS, type: 'terminal', title: 'New Terminal', cwd: folder }],
      activeTerminalId: null,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect(win.locator('.workspace-container.active .terminal-wrapper')).toHaveCount(1, { timeout: 30_000 })
    await expect.poll(() => registryIds(userData), { timeout: 30_000 }).toContain(TAB)
    const server = readPid(userData)
    expect(server).not.toBeNull()
    serverPids.push(server!)
    await win.waitForTimeout(1_500)

    // ── the session ends (this instance's own window only) ──
    const { pid, hwnd } = await windowHandle(app)
    log(`isolated instance main pid ${pid}, window handle checked by the script before sending`)
    const exited = new Promise<void>(resolve => app.process().once('exit', () => resolve()))
    const out = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-Hwnd', hwnd, '-ExpectedPid', String(pid)], 60_000).catch(err => `ERROR ${err instanceof Error ? err.message : String(err)}`)
    log(`send script: ${out.trim().replace(/\r?\n/g, ' | ')}`)
    expect(out).not.toContain('OWNER_MISMATCH')
    let timer: NodeJS.Timeout | undefined
    const gone = await Promise.race([exited.then(() => true), new Promise<boolean>(resolve => { timer = setTimeout(() => resolve(false), 20_000) })])
    clearTimeout(timer)
    log(`Electron process ended on its own after WM_ENDSESSION: ${gone}`)
    expect(gone).toBe(true)
    inst = undefined

    const recordPath = path.join(userData, RECORD)
    expect(fs.existsSync(recordPath)).toBe(true)
    const record = JSON.parse(fs.readFileSync(recordPath, 'utf8')) as { schema: number; reasons: string[]; ptys: { id: string }[] }
    log(`record: schema=${record.schema} reasons=${record.reasons.join(',')} ptys=${record.ptys.length}`)
    expect(record.schema).toBe(1)
    expect(record.reasons).toEqual(['shutdown'])
    expect(record.ptys.map(p => p.id)).toEqual([TAB])
    const firstLog = readDebugLogs(userData)
    expect(firstLog).toContain('[session-end] reasons=shutdown ptys=1 claude-sessions=0 result=written')
    expect(firstLog).not.toContain('[quit]')

    // ── what Windows does to the holder / Terminal Server and the shells ──
    expect(isAlive(server!)).toBe(true) // the Terminal Server outlives BAT (detached)
    expect(await endIsolatedServer(server, 'simulated session end')).toBe(true)
    await expect.poll(() => isAlive(server!), { timeout: 15_000 }).toBe(false)
    expect(registryIds(userData)).toContain(TAB)

    // ── the next start ──
    relaunched = await launchIsolated('t1046', log, { runtimeId })
    const { win: win2, userData: userData2 } = relaunched
    expect(userData2).toBe(userData)
    const toast = win2.locator('.server-status-toast[data-message-key="app.shutdownInterrupted"]')
    await expect(toast).toBeVisible({ timeout: 30_000 })
    const text = (await toast.textContent()) ?? ''
    log(`toast: ${text}`)
    expect(text).toContain('Windows')
    expect(text).toContain('1')
    await win2.screenshot({ path: test.info().outputPath('shutdown-toast.png') })
    const logs = readDebugLogs(userData2)
    expect(logs).toContain(`orphan PID ${server} detected`)
    expect(logs).toContain('[session-end] record found:')
    expect(logs).toMatch(/\[shutdown-interruption\] detected: evidence=session-end reasons=shutdown ended-ptys=1 agent-tabs=0/)
    expect(fs.existsSync(path.join(userData2, RECORD))).toBe(false)
    const newServer = readPid(userData2)
    if (newServer !== null) serverPids.push(newServer)
  } finally {
    if (inst) await closeIsolated(inst, log)
    if (relaunched) await closeIsolated(relaunched, log)
    for (const pid of serverPids) await endIsolatedServer(pid, 'teardown')
    if (!relaunched && runtime && path.basename(runtime.userData).includes(`-runtime-${runtime.runtimeId}`)) {
      fs.rmSync(runtime.userData, { recursive: true, force: true })
      log(`runtime userData removed: ${!fs.existsSync(runtime.userData)}`)
    }
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
