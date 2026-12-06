// @vitest-environment node
/**
 * BUG-259 / T1067: after BAT reopens with the Terminal Server still running (Recovery "keep", the PTY holder
 * reattach of an upgrade, View→Reload) a PTY is registered from the server's list (T0108) and knows none of its
 * launch fields until a restored tab sends `pty:create` again — which happens only when that tab's workspace is
 * first shown, and a helper / panel Worker tab never sends its preset or work order. `terminal:whoami` / `list` /
 * `get-state` then read them from BAT's own saved data:
 *
 *   - PtyManager: `isReattached` — set by the list, kept by an idempotent re-create (same PTY), dropped by a
 *     ⏻ restart and by the Terminal Server recovery rebuild (a new shell)
 *   - the saved tab's `agentPreset` / `workorder` (window registry, `savedTabsFromRegistry`)
 *   - a tab saved without a preset (a Worker): an agy conversation id / the claude session name BAT restored
 *     from `claude-sessions.json` → `antigravity-cli` / `claude-cli`
 *   - 🔴 what the PTY recorded is never overwritten; a PTY created by this process (`created: true`) and a PTY
 *     without saved data answer as before; an exited PTY answers from its exit record as before
 */
import type { ChildProcess } from 'child_process'
import { EventEmitter } from 'events'
import * as fs from 'fs'
import { createRequire } from 'module'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('terminal-query-handlers / pty-manager must not import electron')
})
vi.mock('../remote/remote-logger', () => ({
  mirrorToBatScripts: () => {},
  pickWhitelistedEnv: () => ({}),
}))

import { logger } from '../logger'
import type { PtyManager as PtyManagerType } from '../pty-manager'
import type { HandlerContext } from '../remote/handler-registry'
import { registerTerminalQueryHandlers, savedTabsFromRegistry, type SavedTabInfo, type TerminalQueryHandlers } from '../terminal-query-handlers'

const SID_TOWER = '0f3c2a9e-6b1d-4c8e-9a7f-1d2e3f4a5b6c'
const SID_WORKER = 'a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d'
const SID_AGY = 'deadbeef-0000-4000-8000-000000000003'

class FakePty {
  onData = vi.fn()
  onExit = vi.fn()
  kill = vi.fn()
  write = vi.fn()
  resize = vi.fn()
  pid = 0
}

class FakeServer extends EventEmitter {
  connected = true
  sent: Array<{ type: string; id?: string }> = []
  send = (msg: { type: string; id?: string }) => { this.sent.push(msg); return true }
  reply(msg: unknown): void { this.emit('message', msg) }
}

const ptySpawn = vi.fn((_shell: string, _args: string[], _opts: unknown) => new FakePty())
const CWD = os.tmpdir()
const TAB = { cwd: CWD, type: 'terminal' as const, shell: '/bin/sh' }
let PtyManager: typeof PtyManagerType

beforeAll(async () => {
  const req = createRequire(path.resolve(__dirname, '..', 'pty-manager.ts'))
  const resolved = req.resolve('@lydell/node-pty')
  req.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { spawn: ptySpawn } } as unknown as NodeJS.Module
  ;({ PtyManager } = await import('../pty-manager'))
})

const managers: PtyManagerType[] = []
const queries: TerminalQueryHandlers[] = []
const dirs: string[] = []

beforeEach(() => {
  vi.spyOn(logger, 'log').mockImplementation(() => {})
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  ptySpawn.mockClear()
})

afterEach(() => {
  for (const q of queries.splice(0)) q.dispose()
  for (const manager of managers.splice(0)) manager.dispose()
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
  vi.restoreAllMocks()
})

/**
 * One reopened BAT main process: a PtyManager connected to a (fake) Terminal Server, the query handlers with
 * the saved tabs and the restored claude session names (main.ts: `savedTabsFromRegistry`, `claudeSessionNameRecords`).
 */
function reopenedBat(opts: { saved?: Map<string, SavedTabInfo>; names?: Record<string, string> } = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 't1067-'))
  dirs.push(dataDir)
  const manager = new PtyManager({ emit: vi.fn(), dataDir })
  managers.push(manager)
  const server = new FakeServer()
  manager.setServerProcess(server as unknown as ChildProcess)
  const handlers = new Map<string, (ctx: HandlerContext, ...args: unknown[]) => unknown>()
  const q = registerTerminalQueryHandlers({
    registerHandler: (c, fn) => { handlers.set(c, fn) },
    getPtyManager: () => manager,
    isWorkerOf: () => true,
    ...(opts.saved ? { savedTabs: () => opts.saved! } : {}),
    getClaudeSessionName: id => opts.names?.[id] ?? null,
    logger: { log: () => {} },
  })
  queries.push(q)
  const client: HandlerContext = { windowId: null, connectionId: 'client-1' }
  const call = (channel: string, args: Record<string, unknown> = {}, ctx: HandlerContext = client) =>
    handlers.get(channel)!(ctx, args) as Record<string, unknown>
  const listRow = (id: string) => (call('terminal:list') as { terminals: Array<Record<string, unknown>> }).terminals.find(t => t.id === id)
  const reattach = (...ids: string[]) => server.reply({ type: 'pty:list', ptys: ids.map((id, i) => ({ id, pid: 100 + i, cwd: CWD })) })
  return { manager, server, call, listRow, reattach }
}

describe('PtyManager.isReattached (BUG-259 / T1067)', () => {
  it('set by the Terminal Server list; kept by an idempotent re-create; dropped by ⏻ restart', () => {
    const bat = reopenedBat()
    bat.reattach('tw')
    expect(bat.manager.isReattached('tw')).toBe(true)
    expect(bat.manager.createWithResult({ id: 'tw', ...TAB, agentPreset: 'claude-cli' })).toEqual({ ok: true, created: false })
    expect(bat.manager.isReattached('tw')).toBe(true)
    expect(bat.manager.getAgentPreset('tw')).toBe('claude-cli') // T0525 fill, unchanged
    expect(bat.manager.restart('tw', CWD)).toBe(true)
    expect(bat.manager.isReattached('tw')).toBe(false)
    expect(bat.manager.getAgentPreset('tw')).toBe('claude-cli') // restart keeps the recorded preset, as before
  })

  it('a PTY this process creates is not reattached; an unknown id neither', () => {
    const bat = reopenedBat()
    expect(bat.manager.createWithResult({ id: 'new', ...TAB })).toEqual({ ok: true, created: true })
    expect(bat.manager.isReattached('new')).toBe(false)
    expect(bat.manager.isReattached('nope')).toBe(false)
  })

  it('dropped by the Terminal Server recovery rebuild (a new shell)', async () => {
    const bat = reopenedBat()
    bat.reattach('tw')
    const next = new FakeServer()
    bat.manager.onRequestNewServer = async () => next as unknown as ChildProcess
    bat.server.connected = false
    await (bat.manager as unknown as { handleServerDeath(): Promise<void> }).handleServerDeath()
    expect(next.sent.some(m => m.type === 'pty:create' && m.id === 'tw')).toBe(true)
    expect(bat.manager.isReattached('tw')).toBe(false)
  })
})

describe('query handlers after a reattach (BUG-259 / T1067)', () => {
  it('a tab in a workspace not shown yet (no re-create): agent / agentKind / agentSessionId from the saved tab', () => {
    const saved = new Map<string, SavedTabInfo>([['tw', { workspaceId: 'ws', agentPreset: 'claude-cli', title: 'Claude CLI · Tower' }]])
    const bat = reopenedBat({ saved, names: { tw: 'BMad · Tower' } })
    bat.reattach('tw')
    bat.manager.restoreClaudeSessionId('tw', SID_TOWER) // ClaudeSessionPersistence.settle
    bat.manager.setTerminalRole('tw', 'tower', 'yolo')
    const tower: HandlerContext = { windowId: null, connectionId: 'c-tw', helper: { terminalId: 'tw', role: 'tower' } }
    expect(bat.call('terminal:whoami', {}, tower)).toMatchObject({
      ok: true, terminalId: 'tw', role: 'tower', agent: 'claude-cli', agentKind: 'claude', agentSessionId: SID_TOWER,
      claudeSessionName: 'BMad · Tower', claudeSessionId: SID_TOWER,
    })
    expect(bat.call('terminal:get-state', { terminalId: 'tw' })).toMatchObject({ agentKind: 'claude', agentSessionId: SID_TOWER })
    expect(bat.listRow('tw')).toMatchObject({ agentKind: 'claude', agentSessionId: SID_TOWER })
  })

  it('a helper-dispatched claude Worker: workorder from the saved tab, preset from the restored session name', () => {
    const saved = new Map<string, SavedTabInfo>([['wk', { workspaceId: 'ws', towerTerminalId: 'tw', workorder: 'T0611' }]])
    const bat = reopenedBat({ saved, names: { wk: 'BMad · Worker · T0611' } })
    bat.reattach('tw', 'wk')
    bat.manager.restoreClaudeSessionId('wk', SID_WORKER)
    expect(bat.listRow('wk')).toMatchObject({ id: 'wk', role: 'worker', workorder: 'T0611', towerTerminalId: 'tw', agentKind: 'claude', agentSessionId: SID_WORKER })
    const worker: HandlerContext = { windowId: null, connectionId: 'c-wk', helper: { terminalId: 'wk', role: 'worker', towerId: 'tw' } }
    expect(bat.call('terminal:whoami', {}, worker)).toMatchObject({ terminalId: 'wk', role: 'worker', towerTerminalId: 'tw', workorder: 'T0611', agent: 'claude-cli', agentKind: 'claude', agentSessionId: SID_WORKER })
  })

  it('the Worker tab of an active workspace (re-create without preset / work order): still from the saved data', () => {
    const saved = new Map<string, SavedTabInfo>([['wk', { towerTerminalId: 'tw', workorder: 'T0609' }]])
    const bat = reopenedBat({ saved, names: { wk: 'BMad · Worker · T0609' } })
    bat.reattach('wk')
    expect(bat.manager.createWithResult({ id: 'wk', ...TAB })).toEqual({ ok: true, created: false })
    bat.manager.restoreClaudeSessionId('wk', SID_WORKER)
    expect(bat.call('terminal:get-state', { terminalId: 'wk' })).toMatchObject({ agentKind: 'claude', agentSessionId: SID_WORKER })
    expect(bat.listRow('wk')).toMatchObject({ workorder: 'T0609' })
  })

  it('an agy Worker: the restored agy conversation id → antigravity-cli', () => {
    const saved = new Map<string, SavedTabInfo>([['ag', { towerTerminalId: 'tw', workorder: 'T0700' }]])
    const bat = reopenedBat({ saved })
    bat.reattach('ag')
    bat.manager.restoreAgySessionId('ag', SID_AGY)
    expect(bat.call('terminal:get-state', { terminalId: 'ag' })).toMatchObject({ agentKind: 'antigravity', agentSessionId: SID_AGY })
  })

  it('🔴 never overwrites what the PTY recorded (preset and work order from the re-create)', () => {
    const saved = new Map<string, SavedTabInfo>([['cx', { agentPreset: 'claude-cli', workorder: 'T0001' }]])
    const bat = reopenedBat({ saved, names: { cx: 'BMad · cx' } })
    bat.reattach('cx')
    expect(bat.manager.createWithResult({ id: 'cx', ...TAB, agentPreset: 'codex-cli', workorder: 'T0002' })).toEqual({ ok: true, created: false })
    expect(bat.listRow('cx')).toMatchObject({ workorder: 'T0002', agentKind: 'codex', agentSessionId: null })
    expect(bat.call('terminal:whoami', { terminalId: 'cx' })).toMatchObject({ agent: 'codex-cli', workorder: 'T0002' })
  })

  it('no saved data and no restored session: as before (no agent, agentKind null, no work order)', () => {
    const bat = reopenedBat({ saved: new Map([['sh', { title: 'Shell' }]]) })
    bat.reattach('sh')
    const who = bat.call('terminal:whoami', { terminalId: 'sh' })
    expect(who).toMatchObject({ ok: true, agentKind: null, agentSessionId: null })
    expect(who).not.toHaveProperty('agent')
    expect(who).not.toHaveProperty('workorder')
    expect(bat.listRow('sh')).not.toHaveProperty('workorder')
  })

  it('a PTY this process created (created: true): saved data and session names are not applied', () => {
    const saved = new Map<string, SavedTabInfo>([['new', { agentPreset: 'claude-cli', workorder: 'T0003' }]])
    const bat = reopenedBat({ saved, names: { new: 'BMad · Worker · T0003' } })
    expect(bat.manager.createWithResult({ id: 'new', ...TAB })).toEqual({ ok: true, created: true })
    const who = bat.call('terminal:whoami', { terminalId: 'new' })
    expect(who).toMatchObject({ agentKind: null, agentSessionId: null })
    expect(who).not.toHaveProperty('agent')
    expect(who).not.toHaveProperty('workorder')
  })

  it('after a ⏻ restart (a new shell, no preset recorded) the saved data no longer applies', () => {
    const saved = new Map<string, SavedTabInfo>([['wk', { towerTerminalId: 'tw', workorder: 'T0611' }]])
    const bat = reopenedBat({ saved, names: { wk: 'BMad · Worker · T0611' } })
    bat.reattach('wk')
    expect(bat.listRow('wk')).toMatchObject({ workorder: 'T0611', agentKind: 'claude' })
    expect(bat.manager.restart('wk', CWD)).toBe(true)
    const row = bat.listRow('wk')
    expect(row).toMatchObject({ agentKind: null })
    expect(row).not.toHaveProperty('workorder')
  })

  it('a reattached PTY that exits: its exit record answers, as before', () => {
    const saved = new Map<string, SavedTabInfo>([['wk', { towerTerminalId: 'tw', workorder: 'T0611' }]])
    const bat = reopenedBat({ saved, names: { wk: 'BMad · Worker · T0611' } })
    bat.reattach('wk')
    bat.server.reply({ type: 'pty:exit', id: 'wk', exitCode: 0 })
    const row = bat.listRow('wk')
    expect(row).toMatchObject({ state: 'exited', agentKind: null })
    expect(row).not.toHaveProperty('workorder')
  })
})

describe('savedTabsFromRegistry: agentPreset / workorder (BUG-259 / T1067)', () => {
  it('a preset id only (not `none`, not free text); a work order normalized by the --workorder grammar', () => {
    expect(savedTabsFromRegistry([{
      terminals: [
        { id: 'a', agentPreset: 'claude-cli', workorder: 't0611' },
        { id: 'b', agentPreset: 'none', workorder: 'not a work order' },
        { id: 'c', agentPreset: 'Bad Preset; rm', workorder: 42 },
        { id: 'd', agentPreset: 'antigravity-cli', towerTerminalId: 'tw', workorder: 'LB-T0184' },
      ],
    }])).toEqual(new Map([
      ['a', { agentPreset: 'claude-cli', workorder: 'T0611' }],
      ['b', {}],
      ['c', {}],
      ['d', { agentPreset: 'antigravity-cli', towerTerminalId: 'tw', workorder: 'LB-T0184' }],
    ]))
  })
})
