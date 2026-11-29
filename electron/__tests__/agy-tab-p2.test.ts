// @vitest-environment node
/**
 * PLAN-071 P2 / T0988 (BAT ↔ CT contract H-1 / H-3 / H-4 (a)(b) / H-5, T0987): an Antigravity CLI tab
 * (`agentPreset: 'antigravity-cli'`) end to end in PtyManager + the handlers.
 *
 *   - H-5: `AGY_CLI_OSC7501=on` in the PTY env only for an agy tab on a Windows host; `agy --version`
 *     >= 1.4.0 → `blockedDetection: osc` from the launch (`agentStarted: false` until the first sequence),
 *     not known → `none` (`agentStarted: null`)
 *   - H-4 (a)(b): OSC `kind=permission` / `kind=question` → blocked permission / question (source osc);
 *     🔴 user input and a mouse press do not clear it; only OSC / the PTY end do; codex stays `input`
 *   - H-1: `agentKind` / `agentSessionId` for claude / codex / antigravity tabs; towers rows carry
 *     `agentKind` only; the exited record keeps the agy id; `claudeSessionId` never holds an agy value
 *   - the BAT agy plugin's reports (`origin: 'agy-plugin'`): accepted for an agy tab only; a claude hook
 *     report to an agy tab is dropped; they never touch blockedDetection / blocked / agentStarted
 *   - H-3: hooksStatus `none (agy-plugin-missing)` → `ok (plugin, set 1)`; outdated; the `hooks:` line
 *   - claude-sessions.json: `kind: 'antigravity'` entries; an old file reads as before; restore
 *   - interrupted agy tabs: snapshot keeps the agy id apart, resume `--conversation=<id>` / `-c`
 *   - notify hold: an OSC `question` of a contract-2 agy Tower — P2 sent no menu Esc (held until the menu
 *     closed); P4 / T0993 (H-4 (c)(d)) changed that: one Esc, then the answer (more in agy-tower-p4.test.ts)
 */
import * as fs from 'fs'
import { createRequire } from 'module'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('pty-manager / terminal-blocked-state must not import electron')
})
vi.mock('../remote/remote-logger', () => ({
  mirrorToBatScripts: () => {},
  pickWhitelistedEnv: () => ({}),
}))

import { logger } from '../logger'
import type { PtyManager as PtyManagerType } from '../pty-manager'
import type { HandlerContext } from '../remote/handler-registry'
import { HelperCapabilityRegistry } from '../remote/helper-capability'
import { registerReportHookHandler, TerminalBlockedTracker, type BlockedDetection, type BlockedState } from '../terminal-blocked-state'
import { registerTerminalQueryHandlers, type TerminalQueryHandlers } from '../terminal-query-handlers'
import { ClaudeSessionNameRecords, ClaudeSessionPersistence, readClaudeSessionStore } from '../claude-session-name-record'
import { BAT_AGY_HOOK_SET, computeHooksStatus, hooksStatusLine } from '../claude-hooks-status'
import { buildInterruptedAgentSnapshot, InterruptedAgentsStore, resumeInterruptedDispatchAgent } from '../interrupted-agents'
import { NotifyHoldController, type NotifyHoldPtyManager } from '../notify-hold'
import { createAgentPromptCommandBuilder } from '../terminal-command-handlers'
import { hooksHelpUrl, hooksStatusHint, parseHooksStatus, AGY_PLUGIN_HELP_URL, HOOKS_HELP_URL } from '../../src/lib/hooks-status'

const SID = '0f3c2a9e-6b1d-4c8e-9a7f-1d2e3f4a5b6c'
const SID_2 = 'a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d'
const osc = (payload: string) => `\x1b]7501;${payload}\x07`

class FakePty {
  onData = vi.fn()
  onExit = vi.fn()
  kill = vi.fn()
  write = vi.fn()
  resize = vi.fn()
  pid = 0
}

const ptySpawn = vi.fn((_shell: string, _args: string[], _opts: unknown) => new FakePty())
const CWD = os.tmpdir()
let PtyManager: typeof PtyManagerType

beforeAll(async () => {
  const req = createRequire(path.resolve(__dirname, '..', 'pty-manager.ts'))
  const resolved = req.resolve('@lydell/node-pty')
  req.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { spawn: ptySpawn } } as unknown as NodeJS.Module
  ;({ PtyManager } = await import('../pty-manager'))
})

const tmpDirs: string[] = []
const managers: PtyManagerType[] = []
const logs: string[] = []

beforeEach(() => {
  logs.length = 0
  vi.spyOn(logger, 'log').mockImplementation((...args: unknown[]) => { logs.push(args.map(String).join(' ')) })
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  ptySpawn.mockClear()
})

afterEach(() => {
  for (const manager of managers.splice(0)) manager.dispose()
  for (const dir of tmpDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
  vi.restoreAllMocks()
})

const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve() }

function setup(opts: { hostPlatform?: NodeJS.Platform; agyWritesOsc?: (cmd: string) => Promise<boolean> } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0988-'))
  tmpDirs.push(dir)
  const registry = new HelperCapabilityRegistry()
  const fakes = new Map<string, FakePty>()
  const sessionChanges: string[] = []
  const manager = new PtyManager({
    emit: vi.fn(),
    dataDir: dir,
    helperEnv: (id, customEnv) => {
      registry.issue(id, { towerId: customEnv.BAT_TOWER_TERMINAL_ID || undefined })
      return {}
    },
    onPtyExit: id => { registry.revokeTerminal(id) },
    onClaudeSessionChange: id => { sessionChanges.push(id) },
    ...(opts.hostPlatform ? { hostPlatform: opts.hostPlatform } : {}),
    ...(opts.agyWritesOsc ? { agyWritesOsc: opts.agyWritesOsc } : {}),
  })
  managers.push(manager)
  const create = (id: string, agentPreset?: string, towerId?: string) => {
    const before = ptySpawn.mock.results.length
    expect(manager.create({
      id, cwd: CWD, type: 'terminal', shell: '/bin/sh', workspaceId: 'ws',
      ...(agentPreset ? { agentPreset } : {}),
      ...(towerId ? { customEnv: { BAT_TOWER_TERMINAL_ID: towerId } } : {}),
    })).toBe(true)
    fakes.set(id, ptySpawn.mock.results[before].value as FakePty)
    return ptySpawn.mock.calls[before][2] as { env: Record<string, string> }
  }
  const output = (id: string, data: string) => {
    const onData = fakes.get(id)!.onData.mock.calls[0][0] as (d: string) => void
    onData(data)
  }
  const exit = (id: string, exitCode = 0) => {
    const onExit = fakes.get(id)!.onExit.mock.calls[0][0] as (e: { exitCode: number }) => void
    onExit({ exitCode })
  }
  const handlers = new Map<string, (ctx: HandlerContext, ...args: unknown[]) => unknown>()
  const register = (channel: string, handler: (ctx: HandlerContext, ...args: unknown[]) => unknown) => { handlers.set(channel, handler) }
  const mirrors: Array<[string, Record<string, unknown>]> = []
  registerReportHookHandler({
    registerHandler: register,
    getPtyManager: () => manager,
    logger: { log: () => {} },
    mirrorToBatScripts: (event, payload) => { mirrors.push([event, payload]) },
  })
  const queries: TerminalQueryHandlers = registerTerminalQueryHandlers({
    registerHandler: register,
    getPtyManager: () => manager,
    isWorkerOf: (c, tw) => registry.isWorkerOf(c, tw),
    logger: { log: () => {} },
  })
  const asHelper = (terminalId: string): HandlerContext => {
    const towerId = manager.getTerminalInfo(terminalId)?.towerTerminalId
    return { windowId: null, connectionId: `c-${terminalId}`, helper: towerId ? { terminalId, role: 'worker', towerId } : { terminalId, role: 'tower' } }
  }
  const call = (channel: string, ctx: HandlerContext, ...args: unknown[]) => handlers.get(channel)!(ctx, ...args) as Record<string, unknown>
  return { manager, registry, create, output, exit, call, asHelper, queries, mirrors, sessionChanges }
}

describe('H-5: the env and the launch decision of an agy tab', () => {
  it('AGY_CLI_OSC7501=on only for an agy tab on a Windows host; customEnv wins', () => {
    const win = setup({ hostPlatform: 'win32' })
    expect(win.create('a', 'antigravity-cli').env.AGY_CLI_OSC7501).toBe('on')
    expect(win.create('c', 'claude-cli').env).not.toHaveProperty('AGY_CLI_OSC7501')
    expect(win.create('x', 'codex-cli').env).not.toHaveProperty('AGY_CLI_OSC7501')
    expect(win.create('s').env).not.toHaveProperty('AGY_CLI_OSC7501')
    const linux = setup({ hostPlatform: 'linux' })
    expect(linux.create('a', 'antigravity-cli').env).not.toHaveProperty('AGY_CLI_OSC7501')
    // the user's own value wins
    const own = setup({ hostPlatform: 'win32' })
    const before = ptySpawn.mock.results.length
    own.manager.create({ id: 'u', cwd: CWD, type: 'terminal', shell: '/bin/sh', agentPreset: 'antigravity-cli', customEnv: { AGY_CLI_OSC7501: 'off' } })
    expect((ptySpawn.mock.calls[before][2] as { env: Record<string, string> }).env.AGY_CLI_OSC7501).toBe('off')
    queriesDispose(win, linux, own)
  })

  it('agy >= 1.4.0 → osc from the launch (agentStarted false, then true on the first sequence); not known → none (null)', async () => {
    const asked: string[] = []
    const ok = setup({ agyWritesOsc: async (cmd) => { asked.push(cmd); return true } })
    ok.create('a', 'antigravity-cli')
    ok.create('c', 'claude-cli')
    await flush()
    expect(asked).toEqual(['agy']) // only the agy tab is probed
    expect(ok.manager.getBlockedDetection('a')).toBe('osc')
    expect(ok.call('terminal:get-state', ok.asHelper('a'))).toMatchObject({ blockedDetection: 'osc', agentStarted: false })
    ok.output('a', osc('state=idle:app=antigravity'))
    expect(ok.call('terminal:get-state', ok.asHelper('a'))).toMatchObject({ blockedDetection: 'osc', agentStarted: true })
    const no = setup({ agyWritesOsc: async () => false })
    no.create('a', 'antigravity-cli')
    await flush()
    expect(no.manager.getBlockedDetection('a')).toBe('none')
    expect(no.call('terminal:get-state', no.asHelper('a'))).toMatchObject({ blockedDetection: 'none', agentStarted: null })
    // a sequence still makes it osc (as codex typed in a shell)
    no.output('a', osc('state=working:app=antigravity'))
    expect(no.manager.getBlockedDetection('a')).toBe('osc')
    queriesDispose(ok, no)
  })
})

describe('H-4 (a)(b): agy OSC reasons', () => {
  it('permission / question / other → its reason, source osc; user input and a mouse press do not clear; OSC idle does', () => {
    const h = setup()
    h.create('a', 'antigravity-cli')
    h.output('a', osc('state=blocked:kind=permission:app=antigravity:msg=aGk='))
    expect(h.call('terminal:get-state', h.asHelper('a'))).toMatchObject({ state: 'blocked', blockedReason: 'permission', source: 'osc', blockedDetection: 'osc' })
    h.manager.noteUserInput('a', 'y')
    h.manager.noteMousePress('a')
    expect(h.manager.getBlockedState('a')).toMatchObject({ reason: 'permission', source: 'osc' })
    h.output('a', osc('state=blocked:kind=question:app=antigravity'))
    expect(h.manager.getBlockedState('a')).toMatchObject({ reason: 'question', source: 'osc' })
    h.manager.noteUserInput('a', '\x1b')
    expect(h.manager.getBlockedState('a')).toMatchObject({ reason: 'question' })
    h.output('a', osc('state=working:app=antigravity'))
    expect(h.manager.getBlockedState('a')).toBeNull()
    h.output('a', osc('state=blocked:kind=auth:app=antigravity'))
    expect(h.manager.getBlockedState('a')).toMatchObject({ reason: 'input', source: 'osc' })
    h.output('a', osc('state=done:app=antigravity:msg=eHl6'))
    expect(h.manager.getBlockedState('a')).toBeNull()
    h.output('a', osc('state=blocked:kind=question:app=antigravity'))
    h.exit('a')
    expect(h.manager.getBlockedState('a')).toBeNull()
    queriesDispose(h)
  })

  it('🔴 codex stays input whatever its kind; a claude hook tab still clears on input', () => {
    const h = setup()
    h.create('x', 'codex-cli')
    h.output('x', osc('state=blocked:kind=question:app=codex'))
    expect(h.manager.getBlockedState('x')).toMatchObject({ reason: 'input', source: 'osc' })
    h.create('c', 'claude-cli')
    h.call('terminal:report-hook', h.asHelper('c'), { event: 'ask-user-question' })
    expect(h.manager.getBlockedState('c')).toMatchObject({ reason: 'question' })
    h.manager.noteUserInput('c', 'x')
    expect(h.manager.getBlockedState('c')).toBeNull()
    queriesDispose(h)
  })
})

describe('the BAT agy plugin reports and H-1', () => {
  it('agy-plugin session-start → agentSessionId; claudeSessionId stays null; nothing else of the tab changes', () => {
    const h = setup()
    h.create('a', 'antigravity-cli')
    expect(h.call('terminal:report-hook', h.asHelper('a'), { event: 'session-start', sessionId: SID, origin: 'agy-plugin', set: 1 }))
      .toEqual({ ok: true, terminalId: 'a', result: 'started' })
    expect(h.manager.getBlockedDetection('a')).toBe('none') // not `hook`
    expect(h.manager.getAgentStartedAt('a')).toBeNull() // agentStarted comes from OSC only
    expect(h.manager.getClaudeSessionId('a')).toBeNull()
    expect(h.sessionChanges).toEqual(['a'])
    expect(h.call('terminal:whoami', h.asHelper('a'))).toMatchObject({ agent: 'antigravity-cli', agentKind: 'antigravity', agentSessionId: SID, claudeSessionId: null })
    expect(h.call('terminal:get-state', h.asHelper('a'))).toMatchObject({ agentKind: 'antigravity', agentSessionId: SID, claudeSessionId: null })
    expect(h.mirrors.at(-1)).toEqual(['report-hook', { terminalId: 'a', hook: 'agy:session-start', result: 'started', session: '0f3c2a9e' }])
    // a later one replaces it; a bad id is dropped without an error
    expect(h.call('terminal:report-hook', h.asHelper('a'), { event: 'session-start', sessionId: SID_2, origin: 'agy-plugin', set: 1 })).toMatchObject({ result: 'unchanged' })
    expect(h.manager.getAgySessionId('a')).toBe(SID_2)
    expect(h.call('terminal:report-hook', h.asHelper('a'), { event: 'session-start', sessionId: 'nope', origin: 'agy-plugin' })).toMatchObject({ ok: true })
    expect(h.manager.getAgySessionId('a')).toBe(SID_2)
    // a resumed agy reports its id with PreInvocation (no SessionStart); a stop's id is ignored
    expect(h.call('terminal:report-hook', h.asHelper('a'), { event: 'user-prompt-submit', sessionId: SID, origin: 'agy-plugin' })).toMatchObject({ ok: true })
    expect(h.manager.getAgySessionId('a')).toBe(SID)
    h.call('terminal:report-hook', h.asHelper('a'), { event: 'stop', sessionId: SID_2, origin: 'agy-plugin' })
    expect(h.manager.getAgySessionId('a')).toBe(SID)
    // an event the agy plugin does not send
    expect(h.call('terminal:report-hook', h.asHelper('a'), { event: 'permission-request', origin: 'agy-plugin' })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    queriesDispose(h)
  })

  it('values only from the tab\'s own runtime: agy reports to a claude tab and claude reports to an agy tab are ignored', () => {
    const h = setup()
    h.create('a', 'antigravity-cli')
    h.create('c', 'claude-cli')
    expect(h.call('terminal:report-hook', h.asHelper('c'), { event: 'session-start', sessionId: SID, origin: 'agy-plugin', set: 1 }))
      .toEqual({ ok: true, terminalId: 'c', result: 'ignored' })
    expect(h.manager.getAgySessionId('c')).toBeNull()
    expect(h.call('terminal:report-hook', h.asHelper('a'), { event: 'session-start', sessionId: SID })).toEqual({ ok: true, terminalId: 'a', result: 'ignored' })
    expect(h.call('terminal:report-hook', h.asHelper('a'), { event: 'permission-request', toolName: 'Bash' })).toEqual({ ok: true, terminalId: 'a', result: 'ignored' })
    expect(h.manager.getClaudeSessionId('a')).toBeNull()
    expect(h.manager.getBlockedState('a')).toBeNull()
    expect(h.manager.getBlockedDetection('a')).toBe('none')
    queriesDispose(h)
  })

  it('agentKind / agentSessionId: claude = claudeSessionId, codex null, no preset null; towers carry agentKind only; exited keeps the agy id', () => {
    const h = setup()
    h.create('tw', 'claude-cli')
    h.manager.setTerminalRole('tw', 'tower')
    h.create('x', 'codex-cli', 'tw')
    h.create('a', 'antigravity-cli', 'tw')
    h.create('s', undefined, 'tw')
    h.call('terminal:report-hook', h.asHelper('tw'), { event: 'session-start', sessionId: SID })
    h.call('terminal:report-hook', h.asHelper('a'), { event: 'session-start', sessionId: SID_2, origin: 'agy-plugin' })
    expect(h.call('terminal:whoami', h.asHelper('tw'))).toMatchObject({ agentKind: 'claude', agentSessionId: SID, claudeSessionId: SID })
    const rows = (h.call('terminal:list', h.asHelper('tw')) as { terminals: Array<Record<string, unknown>> }).terminals
    const row = (id: string) => rows.find(r => r.id === id)
    expect(row('x')).toMatchObject({ agentKind: 'codex', agentSessionId: null })
    expect(row('a')).toMatchObject({ agentKind: 'antigravity', agentSessionId: SID_2, claudeSessionId: null })
    expect(row('s')).toMatchObject({ agentKind: null, agentSessionId: null })
    const towers = (h.call('terminal:list', h.asHelper('tw'), { scope: 'towers' }) as { terminals: Array<Record<string, unknown>> }).terminals
    expect(towers).toHaveLength(1)
    expect(towers[0]).toMatchObject({ id: 'tw', agentKind: 'claude' })
    expect(towers[0]).not.toHaveProperty('agentSessionId')
    expect(JSON.stringify(towers)).not.toContain(SID)
    h.exit('a')
    expect(h.call('terminal:get-state', h.asHelper('tw'), { terminalId: 'a' })).toMatchObject({ state: 'exited', agentKind: 'antigravity', agentSessionId: SID_2 })
    queriesDispose(h)
  })
})

describe('H-3: hooksStatus of an agy tab', () => {
  it('none (agy-plugin-missing) → ok (plugin, set 1) after a plugin report; the hooks: line', () => {
    const h = setup()
    h.create('a', 'antigravity-cli')
    const missing = h.manager.getHooksStatus('a')
    expect(missing).toEqual({ state: 'none', reason: 'agy-plugin-missing' })
    expect(hooksStatusLine(missing!)).toBe('  hooks: none (agy-plugin-missing)')
    h.call('terminal:report-hook', h.asHelper('a'), { event: 'user-prompt-submit', origin: 'agy-plugin', set: BAT_AGY_HOOK_SET })
    const ok = h.manager.getHooksStatus('a')
    expect(ok).toEqual({ state: 'ok', origin: 'plugin', set: 1, agent: 'antigravity' })
    expect(hooksStatusLine(ok!)).toBe('  hooks: ok (plugin, set 1)')
    queriesDispose(h)
  })

  it('computeHooksStatus: outdated; never injected / n/a; the hint text and link are agy\'s; claude unchanged', () => {
    const agyTab = { agentPreset: 'antigravity-cli', tower: true }
    const outdated = computeHooksStatus({ ...agyTab, reports: { injected: false, plugin: false, agy: true, agySet: 1 }, batAgyHookSet: 2 })
    expect(outdated).toEqual({ state: 'ok', origin: 'plugin', set: 1, reason: 'plugin-outdated', agent: 'antigravity' })
    expect(hooksStatusLine(outdated!)).toBe('  hooks: ok (plugin, set 1, plugin-outdated)')
    // a claude report on an agy tab does not count (and is dropped earlier anyway)
    expect(computeHooksStatus({ ...agyTab, reports: { injected: true, plugin: false, injectedSet: 2 } })).toEqual({ state: 'none', reason: 'agy-plugin-missing' })
    expect(hooksStatusHint({ state: 'none', reason: 'agy-plugin-missing' })).toEqual({ key: 'hooksStatus.reason.agy-plugin-missing', prefix: false })
    expect(hooksStatusHint(outdated)).toEqual({ key: 'hooksStatus.reason.agy-plugin-outdated', prefix: false })
    expect(hooksStatusHint({ state: 'ok', origin: 'plugin', set: 1, reason: 'plugin-outdated' })).toEqual({ key: 'hooksStatus.reason.plugin-outdated', prefix: false })
    expect(hooksHelpUrl({ state: 'none', reason: 'agy-plugin-missing' })).toBe(AGY_PLUGIN_HELP_URL)
    expect(hooksHelpUrl({ state: 'none', reason: 'no-report' })).toBe(HOOKS_HELP_URL)
    expect(AGY_PLUGIN_HELP_URL).toMatch(/#bat-agy-plugin$/)
    expect(parseHooksStatus(outdated)).toEqual(outdated)
    expect(parseHooksStatus({ state: 'none', reason: 'agy-plugin-missing' })).toEqual({ state: 'none', reason: 'agy-plugin-missing' })
    // a `--set-role --agent antigravity` hint alone (a shell tab) is not an agy tab
    expect(computeHooksStatus({ tower: true, reports: null })).toEqual({ state: 'none', reason: 'not-launched-by-bat' })
  })
})

describe('the agy plugin turn (PreInvocation) and onUserPromptSubmit', () => {
  it('a new turn only after a stop; the tracker never touches blocked / the turn', () => {
    const tracker = new TerminalBlockedTracker()
    expect(tracker.reportAgyHook('a', 'user-prompt-submit')).toEqual({ result: 'started', newTurn: true })
    expect(tracker.reportAgyHook('a', 'user-prompt-submit')).toEqual({ result: 'unchanged', newTurn: false })
    expect(tracker.reportAgyHook('a', 'stop')).toEqual({ result: 'unchanged', newTurn: false })
    expect(tracker.getDetection('a')).toBe('none') // the plugin's reports never set it
    expect(tracker.reportAgyHook('a', 'user-prompt-submit').newTurn).toBe(true)
    // a turn the user cancelled (Esc) runs no Stop hook: the OSC idle ends it too (T0988 live run)
    tracker.observeCodexState('a', 'working')
    tracker.observeCodexState('a', 'idle')
    expect(tracker.reportAgyHook('a', 'user-prompt-submit').newTurn).toBe(true)
    tracker.observeCodexState('a', 'blocked', 'permission')
    expect(tracker.reportAgyHook('a', 'user-prompt-submit').newTurn).toBe(false)
    tracker.observeCodexState('a', 'idle')
    expect(tracker.isTurnActive('a')).toBe(false)
    expect(tracker.getHookOriginInfo('a')).toEqual({ injected: false, plugin: false, agy: true })
    tracker.reportAgyHook('a', 'stop', undefined, 1)
    expect(tracker.getHookOriginInfo('a')).toEqual({ injected: false, plugin: false, agy: true, agySet: 1 })
    tracker.clearStarted('a')
    expect(tracker.getHookOriginInfo('a')).toBeNull()
  })

  it('PtyManager hands a new agy turn to onUserPromptSubmit (T0964)', () => {
    const submits: string[] = []
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0988-'))
    tmpDirs.push(dir)
    const manager = new PtyManager({ emit: vi.fn(), dataDir: dir, onUserPromptSubmit: id => { submits.push(id) } })
    managers.push(manager)
    manager.create({ id: 'a', cwd: CWD, type: 'terminal', shell: '/bin/sh', agentPreset: 'antigravity-cli' })
    manager.reportAgyHookEvent('a', 'user-prompt-submit')
    manager.reportAgyHookEvent('a', 'user-prompt-submit')
    manager.reportAgyHookEvent('a', 'stop')
    manager.reportAgyHookEvent('a', 'user-prompt-submit')
    expect(submits).toEqual(['a', 'a'])
    manager.create({ id: 'c', cwd: CWD, type: 'terminal', shell: '/bin/sh', agentPreset: 'claude-cli' })
    expect(manager.reportAgyHookEvent('c', 'user-prompt-submit')).toBeNull()
  })
})

describe('claude-sessions.json: kind antigravity', () => {
  const ROOT_TMP = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0988-store-'))
    tmpDirs.push(dir)
    return dir
  }

  it('an agy tab is stored with kind; an old file (no kind) reads as before; an unknown kind is skipped', () => {
    const dir = ROOT_TMP()
    const file = path.join(dir, 'claude-sessions.json')
    const pm = {
      listTerminalIds: () => ['a', 'c'],
      getClaudeSessionId: (id: string) => (id === 'c' ? SID : null),
      restoreClaudeSessionId: () => false,
      getAgySessionId: (id: string) => (id === 'a' ? SID_2 : null),
    }
    const persistence = new ClaudeSessionPersistence({ records: new ClaudeSessionNameRecords(), getPtyManager: () => pm, log: { log: () => {}, warn: () => {} } })
    persistence.load(file)
    persistence.persist()
    const stored = JSON.parse(fs.readFileSync(file, 'utf8')) as { sessions: unknown[] }
    expect(stored.sessions).toEqual([
      { terminalId: 'a', name: null, sessionId: SID_2, kind: 'antigravity' },
      { terminalId: 'c', name: null, sessionId: SID },
    ])
    fs.writeFileSync(file, JSON.stringify({ version: 1, sessions: [{ terminalId: 'c', name: 'x', sessionId: SID }, { terminalId: 'z', name: null, sessionId: SID, kind: 'gemini' }] }))
    expect(readClaudeSessionStore(file)).toEqual({ status: 'ok', sessions: [{ terminalId: 'c', name: 'x', sessionId: SID }], skipped: 1 })
  })

  it('settle restores an agy id into the agy field only', () => {
    const dir = ROOT_TMP()
    const file = path.join(dir, 'claude-sessions.json')
    fs.writeFileSync(file, JSON.stringify({ version: 1, sessions: [{ terminalId: 'a', name: null, sessionId: SID_2, kind: 'antigravity' }, { terminalId: 'c', name: null, sessionId: SID }] }))
    const restored: string[] = []
    const pm = {
      listTerminalIds: () => ['a', 'c'],
      getClaudeSessionId: () => null,
      restoreClaudeSessionId: (id: string, sid: string) => { restored.push(`claude:${id}:${sid.slice(0, 4)}`); return true },
      getAgySessionId: () => null,
      restoreAgySessionId: (id: string, sid: string) => { restored.push(`agy:${id}:${sid.slice(0, 4)}`); return true },
    }
    const lines: string[] = []
    const persistence = new ClaudeSessionPersistence({ records: new ClaudeSessionNameRecords(), getPtyManager: () => pm, log: { log: m => lines.push(m), warn: () => {} } })
    persistence.load(file)
    persistence.settle(() => true, 'test')
    expect(restored.sort()).toEqual(['agy:a:a1b2', 'claude:c:0f3c'])
    expect(lines.join('\n')).not.toContain(SID_2)
  })

  it('PtyManager: a restored agy id reads back; a reported one wins', () => {
    const h = setup()
    h.create('a', 'antigravity-cli')
    expect(h.manager.restoreAgySessionId('a', 'bad')).toBe(false)
    expect(h.manager.restoreAgySessionId('a', SID)).toBe(true)
    expect(h.manager.getAgySessionId('a')).toBe(SID)
    h.call('terminal:report-hook', h.asHelper('a'), { event: 'session-start', sessionId: SID_2, origin: 'agy-plugin' })
    expect(h.manager.getAgySessionId('a')).toBe(SID_2)
    expect(h.manager.restoreAgySessionId('a', SID)).toBe(false)
    queriesDispose(h)
  })
})

describe('interrupted agy tabs: resume', () => {
  const base = { cwd: CWD, startedAt: 1, blockedDetection: 'osc' as BlockedDetection }

  it('the snapshot keeps the agy id apart (also when an upgrade gives it as the saved session id)', () => {
    const snap = buildInterruptedAgentSnapshot([
      { ...base, terminalId: 'a', agentPreset: 'antigravity-cli', sessionId: null, agySessionId: SID },
      { ...base, terminalId: 'u', agentPreset: 'antigravity-cli', sessionId: SID_2 },
      { ...base, terminalId: 'n', agentPreset: 'antigravity-cli', sessionId: null },
      { ...base, terminalId: 't', sessionId: null, agySessionId: SID }, // typed in a shell, the plugin reported
    ], { nameOf: () => null, now: 5 })
    expect(snap.map(a => [a.terminalId, a.agent, a.claudeSessionId, a.agySessionId ?? null])).toEqual([
      ['a', 'antigravity-cli', null, SID],
      ['u', 'antigravity-cli', null, SID_2],
      ['n', 'antigravity-cli', null, null],
      ['t', 'antigravity-cli', null, SID],
    ])
  })

  it('resume: the builder gets the agy id; `--conversation=<id>` / `-c`', async () => {
    const store = new InterruptedAgentsStore()
    store.record(buildInterruptedAgentSnapshot([
      { ...base, terminalId: 'a', agentPreset: 'antigravity-cli', sessionId: null, agySessionId: SID },
      { ...base, terminalId: 'n', agentPreset: 'antigravity-cli', sessionId: null },
    ], { nameOf: () => null, now: 5 }))
    const requests: Array<{ sessionId: string | null }> = []
    const written: string[] = []
    const deps = {
      store,
      isRunning: () => true,
      buildCommand: async (req: { resume: { sessionId: string | null } }) => { requests.push(req.resume); return { command: 'agy' } },
      writeCommand: (_id: string, cmd: string) => { written.push(cmd) },
      logger: { log: () => {} },
    }
    expect(await resumeInterruptedDispatchAgent(deps, 'a')).toEqual({ ok: true, mode: 'session' })
    expect(await resumeInterruptedDispatchAgent(deps, 'n')).toEqual({ ok: true, mode: 'continue' })
    expect(requests).toEqual([{ sessionId: SID }, { sessionId: null }])
  })
})

// T0993 (H-4 (c)(d)): the requirement changed — was "no Esc, held until the menu closes" (P2)
describe('notify hold: agy\'s OSC question gets one menu Esc (P4 / T0993; P2 sent none)', () => {
  class FakeManager implements NotifyHoldPtyManager {
    blocked = new Map<string, BlockedState>()
    writes: string[] = []
    isAlive(): boolean { return true }
    getBlockedState(id: string): BlockedState | null { return this.blocked.get(id) ?? null }
    getBlockedDetection(): BlockedDetection { return 'osc' }
    writeWithResult(_id: string, data: string) { this.writes.push(data); return { ok: true } }
    getTerminalRole(): string | undefined { return 'tower' }
    getTowerContract(): number | undefined { return 2 }
    hasOpenQuestionMenu(): boolean { return false }
    closeQuestionMenu(): boolean { return false }
    getLastOutputAt(): number | null { return null }
  }

  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('a contract-2 agy Tower in an OSC question: one Esc (P4), the answer once agy\'s OSC moved on', async () => {
    const pm = new FakeManager()
    const controller = new NotifyHoldController({ getPtyManager: () => pm, emitKeypress: () => true, logger: { log: () => {} }, now: () => Date.now() })
    pm.blocked.set('tower', { reason: 'question', since: Date.now(), source: 'osc' })
    controller.onBlockedChange('tower')
    expect(controller.menuEscPreview('tower', { ids: ['U-1'], openedAt: null } as never)).toMatchObject({ via: 'question' })
    expect(controller.enqueueAnswer('tower', 'U-1：A')).toMatchObject({ ok: true, held: true })
    await vi.advanceTimersByTimeAsync(30_000)
    expect(pm.writes).toEqual(['\x1b'])
    controller.onPtyOutput('tower', 'repaint') // output after the Esc's 3 s window: nothing new
    await vi.advanceTimersByTimeAsync(10_000)
    expect(pm.writes).toEqual(['\x1b']) // still `question` until agy's OSC `working`
    pm.blocked.delete('tower')
    controller.onBlockedChange('tower')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(pm.writes).toContain('U-1：A')
    expect(pm.writes.filter(w => w === '\x1b')).toHaveLength(1)
    controller.dispose()
  })
})

describe('the dispatch builder and the wiring (T0988)', () => {
  it('antigravity-cli resume: `agy --conversation=<id>` / `agy -c`; the launch decision records osc (agy >= 1.4.0)', async () => {
    const recorded: Array<[string, string]> = []
    const asked: string[] = []
    const build = createAgentPromptCommandBuilder({
      readSettings: () => null,
      resolveWorkspaceAgentSettings: async () => null,
      ensureElevationApplied: async () => {},
      agyWritesOsc: async (cmd) => { asked.push(cmd); return true },
      recordBlockedDetection: (id, d) => { recorded.push([id, d]) },
      logger: { warn: () => {} },
    })
    const withId = await build({ agent: 'antigravity-cli', resume: { sessionId: SID }, terminalId: 't1' })
    expect(withId).toMatchObject({ command: `agy --conversation=${SID}`, agentId: 'antigravity-cli', resume: { mode: 'session' } })
    const without = await build({ agent: 'antigravity-cli', resume: { sessionId: null }, terminalId: 't2' })
    expect(without).toMatchObject({ command: 'agy -c', resume: { mode: 'continue' } })
    expect(asked).toEqual(['agy', 'agy'])
    expect(recorded).toEqual([['t1', 'osc'], ['t2', 'osc']])
  })

  it('source: buildPtyEnv adds agyOscEnv; main / headless hand the agy check to PtyManager and the dispatch builder', () => {
    const src = (file: string) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
    const pty = src('pty-manager.ts')
    const envFn = pty.slice(pty.indexOf('private buildPtyEnv('), pty.indexOf('/** Inject Terminal Server IPC reference'))
    expect(envFn).toMatch(/\.\.\.agyOscEnv\(agentPreset, this\.deps\.hostPlatform \?\? process\.platform\),\n\s*\.\.\.customEnv,/)
    const main = src('main.ts')
    expect(main).toMatch(/const agyOscVersionCheck = createAgyOscVersionCheck\(\{ logger \}\)/)
    expect(main.match(/agyWritesOsc: agyOscVersionCheck/g)).toHaveLength(2)
    const headless = src(path.join('remote', 'headless-entry.ts'))
    expect(headless.match(/agyWritesOsc: headlessAgyOscCheck/g)).toHaveLength(2)
  })
})

function queriesDispose(...hs: Array<{ queries: TerminalQueryHandlers }>): void {
  for (const h of hs) h.queries.dispose()
}
