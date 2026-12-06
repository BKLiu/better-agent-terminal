// @vitest-environment node
/**
 * T1053 (T1051〈六〉): `bat-terminal.mjs --new-conversation` from a remote Tower, end to end on a real
 * headless server (T0388 harness: in-process server + wss + real node-pty) with the real helper running
 * INSIDE the headless PTYs (driver pattern of headless-set-role-e2e.test.ts) — so every request goes
 * through RemoteServer's `authorizeHelperInvoke` with the PTY's own capability:
 *
 *   - `bat_whoami` (`terminal:whoami`): `towerAutoNewConversation` only once the tab declared `--set-role
 *     tower`; `enabled: false` still has the numbers; the values follow `<dataDir>/settings.json` (read fresh)
 *   - the setting off → exit 11 DISABLED; on, a shell Tower BAT did not launch claude in →
 *     `--now --countdown 15` passes the capability layer (PR #25's bug) and exits 12 NOT_ELIGIBLE hooks-not-ok;
 *     an undeclared tab → 12 NOT_ELIGIBLE not-contract-tower
 *   - a Worker the Tower dispatched → exit 1 `Forbidden: role-not-allowed`
 */
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { agentRegistry } from '../../agent-runtime/agent-registry'
import { HelperCapabilityRegistry } from '../helper-capability'
import { startHeadlessHarness, type HeadlessClient, type HeadlessHarness } from './helpers/headless-harness'

const ECHO_AGENT = 't1053-echo-agent'
const CWD = os.tmpdir()
const SHELL = process.platform === 'win32' ? undefined : '/bin/sh'
const WORKSPACE = 'client-ws-t1053'
const WO = 'T9053'

let seq = 0
const termId = (label: string) => `t1053-${label}-${process.pid}-${seq++}`

let tmpDir: string
let driverScript: string
let registry: HelperCapabilityRegistry
let harness: HeadlessHarness
let bat: HeadlessClient

const DRIVER_SOURCE = `
const { spawnSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const fill = arg => arg.replace(/\\{env:([A-Z0-9_]+)\\}/g, (_, name) => process.env[name] || '')
const run = spawnSync(process.execPath, [path.join(process.env.BAT_HELPER_DIR || '', job.script), ...job.args.map(fill)], {
  env: process.env, encoding: 'utf8', windowsHide: true, timeout: 20000,
})
const result = { code: run.status, stdout: run.stdout || '', stderr: run.stderr || '', error: run.error ? run.error.message : null }
fs.writeFileSync(job.out + '.tmp', JSON.stringify(result))
fs.renameSync(job.out + '.tmp', job.out)
`

interface HelperRun { code: number | null; stdout: string; stderr: string; error: string | null }

async function waitForFile(file: string, timeoutMs = 30_000): Promise<string> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8')
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  throw new Error(`timed out waiting for ${file}`)
}

/** Types `node driver.cjs <job>` into PTY `id`, then waits for the helper's result. */
async function helperIn(id: string, args: string[]): Promise<HelperRun> {
  const name = `job-${seq++}`
  const out = path.join(tmpDir, `${name}.out.json`)
  const jobFile = path.join(tmpDir, `${name}.json`)
  fs.writeFileSync(jobFile, JSON.stringify({ script: 'bat-terminal.mjs', args, out }))
  expect(await bat.invoke('pty:write', id, `node "${driverScript}" "${jobFile}"\r`)).toMatchObject({ ok: true })
  return JSON.parse(await waitForFile(out)) as HelperRun
}

const outputOf = (id: string) => bat.events.filter(e => e.channel === 'pty:output' && e.args[0] === id).map(e => String(e.args[1] ?? '')).join('')
const lastLine = (text: string) => text.trim().split(/\r?\n/).at(-1)

async function createPty(id: string, opts: { workspaceId?: string; agentPreset?: string } = {}): Promise<void> {
  const result = await bat.invoke('pty:create', { id, cwd: CWD, type: 'terminal', ...(SHELL ? { shell: SHELL } : {}), ...opts })
  expect(result).toMatchObject({ ok: true, created: true })
}

function writeSettings(settings: Record<string, unknown>): void {
  fs.writeFileSync(path.join(harness.dataDir, 'settings.json'), JSON.stringify(settings))
}

beforeAll(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 't1053-e2e-'))
  driverScript = path.join(tmpDir, 'driver.cjs')
  fs.writeFileSync(driverScript, DRIVER_SOURCE)
  agentRegistry.registerCustomCli({ id: ECHO_AGENT, name: 'T1053 echo', icon: 'x', color: '#000', command: 'echo' })
  registry = new HelperCapabilityRegistry()
  harness = await startHeadlessHarness({ helperCapabilities: registry })
  bat = harness
})

afterAll(async () => {
  await harness?.dispose()
  agentRegistry.removeCustomCli(ECHO_AGENT)
  fs.rmSync(tmpDir, { recursive: true, force: true })
})

describe('remote Tower --new-conversation through the real helper and capability layer (T1053)', () => {
  let tower: string
  let worker: string

  it('setup: a Tower (custom CLI preset) and a Worker it dispatched', async () => {
    tower = termId('tower')
    await createPty(tower, { workspaceId: WORKSPACE, agentPreset: ECHO_AGENT })
    const run = await helperIn(tower, [
      '--agent', ECHO_AGENT, '--skill', 'ct-exec', '--workorder', WO,
      '--notify-id', '{env:BAT_TERMINAL_ID}', '--workspace', '{env:BAT_WORKSPACE_ID}', '--cwd', CWD,
    ])
    expect(run.code, run.stderr).toBe(0)
    worker = /Terminal created: (\S+)/.exec(run.stdout)?.[1] ?? ''
    expect(worker).not.toBe('')
    await vi.waitFor(() => expect(outputOf(worker)).toContain(`/ct-exec ${WO}`), { timeout: 20_000, interval: 100 })
    expect(registry.isWorkerOf(worker, tower)).toBe(true)
  }, 120_000)

  it('an undeclared tab: no towerAutoNewConversation key; --new-conversation (setting on) → 12 NOT_ELIGIBLE not-contract-tower', async () => {
    const before = await bat.invoke('terminal:whoami', { terminalId: tower }) as Record<string, unknown>
    expect(before).toMatchObject({ ok: true })
    expect(before).not.toHaveProperty('towerAutoNewConversation')
    writeSettings({ towerAutoNewConversation: true })
    const run = await helperIn(tower, ['--new-conversation', '--now'])
    expect(run.code, run.stderr).toBe(12)
    expect(lastLine(run.stderr)).toBe('new-conversation: NOT_ELIGIBLE not-contract-tower')
    writeSettings({})
  }, 60_000)

  it('declared: whoami has the settings (enabled false still has the numbers); the setting off → 11 DISABLED', async () => {
    const declared = await helperIn(tower, ['--set-role', 'tower', '--bat-contract', '2'])
    expect(declared.code, declared.stderr).toBe(0)
    expect(await bat.invoke('terminal:whoami', { terminalId: tower })).toMatchObject({
      ok: true,
      towerContract: 2,
      towerAutoNewConversation: { enabled: false, contextThresholdPct: 25, idleMinutes: 30, countdownSeconds: 60 },
    })
    const run = await helperIn(tower, ['--new-conversation'])
    expect(run.code, run.stderr).toBe(11)
    expect(lastLine(run.stderr)).toBe('new-conversation: DISABLED')
    expect(run.stdout).toBe('')
  }, 60_000)

  it('settings.json is read fresh; out-of-range values → defaults', async () => {
    writeSettings({ towerAutoNewConversation: true, towerAutoNewConversationContextThresholdPct: 40, towerAutoNewConversationIdleMinutes: 999, towerAutoNewConversationCountdownSeconds: 90 })
    expect(await bat.invoke('terminal:whoami', { terminalId: tower })).toMatchObject({
      towerAutoNewConversation: { enabled: true, contextThresholdPct: 40, idleMinutes: 30, countdownSeconds: 90 },
    })
  }, 60_000)

  it('--now --countdown 15 passes the capability layer (PR #25 refused it): a shell Tower → 12 NOT_ELIGIBLE hooks-not-ok', async () => {
    const run = await helperIn(tower, ['--new-conversation', '--now', '--countdown', '15'])
    expect(run.stderr).not.toContain('Forbidden')
    expect(run.code, run.stderr).toBe(12)
    expect(lastLine(run.stderr)).toBe('new-conversation: NOT_ELIGIBLE hooks-not-ok')
  }, 60_000)

  it('a Worker tab → exit 1 Forbidden: role-not-allowed; its whoami has no towerAutoNewConversation', async () => {
    const run = await helperIn(worker, ['--new-conversation', '--now', '--countdown', '15'])
    expect(run.code).toBe(1)
    expect(run.stderr).toContain('Forbidden: role-not-allowed')
    expect(lastLine(run.stderr)).toBe('new-conversation: FORBIDDEN')
    expect(await bat.invoke('terminal:whoami', { terminalId: worker })).not.toHaveProperty('towerAutoNewConversation')
    expect(await bat.invoke('terminal:new-conversation-list')).toEqual([])
    for (const id of [worker, tower]) expect(await bat.invoke('pty:kill', id)).toBe(true)
  }, 60_000)
})
