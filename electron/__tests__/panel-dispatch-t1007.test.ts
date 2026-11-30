// @vitest-environment node
/**
 * BUG-245 / T1007 (U-105: B, U-104: B, D588 / D590): the Control Tower panel's one-click dispatch
 * (`terminal:panel-dispatch`).
 *   A — the host builds the Worker with the helper dispatch's builder (`createAgentPromptCommandBuilder`): the
 *       same command (BAT hooks / MCP / `--name=<ws> · Worker · T####`, codex skill name, agy trust), the agent
 *       preset on the PTY (`agentKind`), the work order; the panel's agent / custom args / env as given (BUG-240
 *       `MSYS_NO_PATHCONV`, workspace env such as `CLAUDE_CODE_SESSION_ID`), no `CT_MODE` without a Tower mode
 *       (BUG-258 / T1039: the bound Tower's declared `--mode`, see the last describe), BUG-059 unchanged.
 *   B — the Worker's helper role is decided by main: exactly one declared Tower in the workspace → bound to it
 *       (`BAT_TOWER_TERMINAL_ID`, worker capability, the Tower's `scope=mine` row with `workorder`, `isWorkerOf`);
 *       none / several → restricted (no `BAT_TOWER_TERMINAL_ID`). A helper cannot call the channel; `pty:create`
 *       of a saved panel Worker tab binds again only to the same running declared Tower, else restricted — never
 *       a tower capability (Q-3: A); ⏻ restart keeps the role.
 *
 * Real PtyManager against the fake node-pty seeding of panel-dispatch-agy-preset.test.ts.
 */
import * as fs from 'fs'
import { createRequire } from 'module'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('terminal-command-handlers / pty-manager must not import electron')
})
vi.mock('../remote/remote-logger', () => ({
  mirrorToBatScripts: () => {},
  pickWhitelistedEnv: () => ({}),
}))
const runtime = vi.hoisted(() => ({ mode: 'embedded' as 'embedded' | 'system' }))
vi.mock('../claude-runtime-router', async (importOriginal) => {
  const original = await importOriginal<typeof import('../claude-runtime-router')>()
  return { ...original, getRuntimeSettingsSnapshot: () => ({ ...original.getRuntimeSettingsSnapshot(), mode: runtime.mode }) }
})

import { logger } from '../logger'
import type { PtyManager as PtyManagerType } from '../pty-manager'
import type { HandlerContext } from '../remote/handler-registry'
import { HelperCapabilityRegistry } from '../remote/helper-capability'
import type { registerPtyHandlers as RegisterPtyHandlers } from '../handlers/pty'
import { registerTerminalQueryHandlers, type TerminalQueryHandlers } from '../terminal-query-handlers'
import {
  PANEL_DISPATCH_CHANNEL,
  createAgentPromptCommandBuilder,
  parsePanelDispatchRequest,
  registerTerminalCommandHandlers,
} from '../terminal-command-handlers'
import { applyPanelWorkerCtMode, applyPanelWorkerRole, decidePanelWorkerRole, decideRebuiltPanelWorkerRole, panelWorkerCtMode, parsePanelWorkerField, rebuiltWorkerCreateOptions, takeSavedWorkerFields } from '../panel-worker-role'
import { PROXIED_CHANNELS } from '../remote/protocol'
import { codexTrustOverride } from '../../src/lib/codex-dispatch-trust'
import { quoteArgForShell } from '../../src/utils/shell-quote'
import { HELPER_CHANNEL_ROLES } from '../remote/helper-capability'

class FakePty {
  onData = vi.fn()
  onExit = vi.fn()
  kill = vi.fn()
  write = vi.fn()
  resize = vi.fn()
  pid = 0
}

const ptySpawn = vi.fn((_shell: string, _args: string[], _opts: { env: Record<string, string> }) => new FakePty())
const CWD = os.tmpdir()
let PtyManager: typeof PtyManagerType
// loaded after the fake node-pty is seeded (it imports pty-manager)
let registerPtyHandlers: typeof RegisterPtyHandlers

beforeAll(async () => {
  const req = createRequire(path.resolve(__dirname, '..', 'pty-manager.ts'))
  const resolved = req.resolve('@lydell/node-pty')
  req.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { spawn: ptySpawn } } as unknown as NodeJS.Module
  ;({ PtyManager } = await import('../pty-manager'))
  ;({ registerPtyHandlers } = await import('../handlers/pty'))
})

const managers: PtyManagerType[] = []
const tmpDirs: string[] = []
const queryHandlers: TerminalQueryHandlers[] = []

beforeEach(() => {
  vi.spyOn(logger, 'log').mockImplementation(() => {})
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  ptySpawn.mockClear()
  runtime.mode = 'embedded'
  // the env BAT itself was started with (this suite may run inside a BAT Worker tab): an inherited Tower id must
  // never reach a restricted Worker, and no CT_MODE either
  savedEnv = { BAT_TOWER_TERMINAL_ID: process.env.BAT_TOWER_TERMINAL_ID, CT_MODE: process.env.CT_MODE, CT_INTERACTIVE: process.env.CT_INTERACTIVE }
  process.env.BAT_TOWER_TERMINAL_ID = 'inherited-tower'
  delete process.env.CT_MODE
  delete process.env.CT_INTERACTIVE
})
let savedEnv: Record<string, string | undefined> = {}

afterEach(() => {
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  for (const q of queryHandlers.splice(0)) q.dispose()
  for (const manager of managers.splice(0)) manager.dispose()
  for (const dir of tmpDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
  vi.restoreAllMocks()
})

const WS = 'ws-1'
const WS_NAME = 'Repo'
const ARGS = '--model opus'

/** A stand-in for buildBatMcpLaunchArgs: the claude / codex BAT args (with the session name) BAT injects. */
const batMcpLaunchArgs = (request: { agentId: string; sessionName?: string }) => {
  if (request.agentId === 'claude-cli') {
    return { injected: true as const, kind: 'claude' as const, args: `--settings=hooks.json --mcp-config=mcp.json '--name=${request.sessionName}'`, mcp: true, hooks: true }
  }
  if (request.agentId === 'codex-cli') return { injected: true as const, kind: 'codex' as const, args: `-c 'mcp_servers.bat.command=node'`, mcp: true, hooks: false }
  return { injected: false as const, reason: 'not a claude / codex tab' }
}

function setup() {
  const registry = new HelperCapabilityRegistry()
  const helperEnvCalls: Array<{ id: string; restricted: boolean; tower?: string }> = []
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 't1007-'))
  tmpDirs.push(dataDir)
  const manager = new PtyManager({
    emit: vi.fn(),
    dataDir,
    helperEnv: (id, customEnv, envOpts) => {
      const restricted = envOpts?.restricted === true
      helperEnvCalls.push({ id, restricted, ...(customEnv.BAT_TOWER_TERMINAL_ID ? { tower: customEnv.BAT_TOWER_TERMINAL_ID } : {}) })
      registry.issue(id, restricted ? { restricted: true } : { towerId: customEnv.BAT_TOWER_TERMINAL_ID || undefined })
      return {}
    },
    onPtyExit: id => { registry.revokeTerminal(id) },
    hostPlatform: 'linux',
  })
  managers.push(manager)
  const builder = createAgentPromptCommandBuilder({
    readSettings: () => ({ agentCustomArgs: { 'claude-cli': ARGS, 'codex-cli': ARGS, 'antigravity-cli': ARGS } }),
    resolveWorkspaceAgentSettings: async () => null,
    ensureElevationApplied: async () => {},
    buildLaunchCommand: (agentId) => agentId === 'codex-cli' ? 'codex' : agentId === 'antigravity-cli' ? 'agy' : null,
    resolveClaudeBaseCommand: async () => 'claude',
    batMcpLaunchArgs,
    codexSkillName: async (skill) => ({ name: `ct:${skill}`, reason: 'plugin' }),
    logger: { warn: () => {} },
  })
  const handlers = new Map<string, (ctx: HandlerContext, ...args: unknown[]) => unknown>()
  const register = (channel: string, handler: (ctx: HandlerContext, ...args: unknown[]) => unknown) => { handlers.set(channel, handler) }
  const written = new Map<string, string>()
  vi.spyOn(manager, 'writeDispatchCommand').mockImplementation((id: string, command: string) => { written.set(id, command) })
  registerTerminalCommandHandlers({
    registerHandler: register,
    getPtyManager: () => manager,
    getAllWindows: () => [],
    readPersistedSettingsSync: () => null,
    buildAgentPromptCommand: builder,
    resolveDispatchWorkspace: async (request) => ({ workspaceId: WS, workspaceName: WS_NAME, source: 'tower-terminal', mismatch: false, known: true, ...(request.towerTerminalId ? { towerTerminalId: request.towerTerminalId } : {}) }),
    isKnownAgent: agentId => ['claude-cli', 'codex-cli', 'antigravity-cli'].includes(agentId),
    pickWhitelistedEnv: env => ({ ...(env ?? {}) }),
    mirrorToBatScripts: () => undefined,
    logger: { log: () => undefined, warn: () => undefined },
    platform: 'linux',
    setTimeout: (cb: () => void) => { cb(); return 0 },
  })
  registerPtyHandlers(register, { getPtyManager: () => manager })
  queryHandlers.push(registerTerminalQueryHandlers({
    registerHandler: register,
    getPtyManager: () => manager,
    isWorkerOf: (c, t) => registry.isWorkerOf(c, t),
    logger: { log: () => {} },
  }))
  const call = (channel: string, ctx: HandlerContext, ...args: unknown[]) => handlers.get(channel)!(ctx, ...args) as Promise<unknown> | Record<string, unknown>
  const win: HandlerContext = { windowId: 'win-1' }
  const towerCtx = (terminalId: string): HandlerContext => ({ windowId: null, connectionId: `c-${terminalId}`, helper: { terminalId, role: 'tower' } })
  const envOf = (terminalId: string): Record<string, string> => {
    const index = ptySpawn.mock.calls.findIndex(([, , o]) => o.env.BAT_TERMINAL_ID === terminalId)
    return index >= 0 ? ptySpawn.mock.calls[index][2].env : {}
  }
  /** A plain tab of the workspace that declared `--set-role tower [--mode <mode>]`. */
  const tower = (id: string, workspaceId = WS, mode?: 'yolo' | 'ask' | 'off' | 'on') => {
    manager.create({ id, cwd: CWD, type: 'terminal', workspaceId })
    manager.setTerminalRole(id, 'tower', mode)
  }
  const panel = (id: string, agent = 'claude-cli', extra: Record<string, unknown> = {}) => call(PANEL_DISPATCH_CHANNEL, win, {
    id, cwd: CWD, skill: 'ct-exec', workorder: 'T0003', agent, agentArgs: ARGS,
    customEnv: { MSYS_NO_PATHCONV: '1', FOO: 'bar' }, workspaceId: WS, workspaceName: WS_NAME, ...extra,
  })
  const helperDispatch = (towerId: string, id: string, agent: string) => call('terminal:create-agent-command', towerCtx(towerId), {
    id, cwd: CWD, skill: 'ct-exec', workorder: 'T0003', agent,
    customEnv: { BAT_TOWER_TERMINAL_ID: towerId, MSYS_NO_PATHCONV: '1' }, workspaceId: WS,
  })
  return { registry, manager, call, panel, helperDispatch, tower, envOf, written, helperEnvCalls, towerCtx, win }
}

describe('A: the panel builds its Worker like a helper dispatch (U-105: B)', () => {
  it.each(['claude-cli', 'codex-cli', 'antigravity-cli'])('%s: the same command as the helper dispatch of the same work order', async (agent) => {
    const t = setup()
    t.tower('tower-1')
    expect(await t.panel('panel-1', agent)).toMatchObject({ ok: true, terminalId: 'panel-1', agentId: agent, workorder: 'T0003', role: 'worker', towerTerminalId: 'tower-1' })
    expect(await t.helperDispatch('tower-1', 'helper-1', agent)).toBe(true)
    const panelCommand = t.written.get('panel-1')
    expect(panelCommand).toBeTruthy()
    expect(panelCommand).toBe(t.written.get('helper-1'))
    expect(t.manager.getTerminalInfo('panel-1')).toMatchObject({ agentPreset: agent, workorder: 'T0003', towerTerminalId: 'tower-1' })
    if (agent === 'claude-cli') expect(panelCommand).toContain(`--settings=hooks.json --mcp-config=mcp.json '--name=${WS_NAME} · Worker · T0003' ${ARGS} '/ct-exec T0003'`)
    // BUG-257 / T1038: + the trust override of the spawn cwd (the only new `-c`)
    // (quoted for the dispatch shell: pwsh on a Windows host, posix elsewhere; both quote the rest of this command alike)
    if (agent === 'codex-cli') {
      expect((['posix', 'pwsh'] as const).map(family => `codex -c 'mcp_servers.bat.command=node' -c check_for_update_on_startup=false -c ${quoteArgForShell(codexTrustOverride(CWD), family)} ${ARGS} '$ct:ct-exec T0003'\r`))
        .toContain(panelCommand)
    }
    if (agent === 'antigravity-cli') expect(panelCommand).toContain(`'{"trustedWorkspaces":[`)
  })

  it('keeps the panel env (MSYS_NO_PATHCONV, workspace env such as CLAUDE_CODE_SESSION_ID), sets no CT_MODE, and ct-done uses /ct-done', async () => {
    const t = setup()
    await t.panel('panel-env', 'claude-cli', { skill: 'ct-done', customEnv: { MSYS_NO_PATHCONV: '1', CLAUDE_CODE_SESSION_ID: 'ws-value' } })
    const env = t.envOf('panel-env')
    expect(env.MSYS_NO_PATHCONV).toBe('1')
    expect(env.CLAUDE_CODE_SESSION_ID).toBe('ws-value')
    expect(env.CT_MODE).toBeUndefined()
    expect(t.written.get('panel-env')).toContain(`'/ct-done T0003'`)
  })

  it('uses the panel custom args as given (the workspace effective args), not a lookup on this host', async () => {
    const t = setup()
    await t.panel('panel-args', 'claude-cli', { agentArgs: '--effort high' })
    expect(t.written.get('panel-args')).toContain(`--effort high '/ct-exec T0003'`)
    expect(t.written.get('panel-args')).not.toContain(ARGS)
  })

  it('BUG-059: a system claude gets no DISABLE_UPDATES; the embedded one does (same as the helper dispatch)', async () => {
    const t = setup()
    runtime.mode = 'system'
    await t.panel('panel-system', 'claude-cli')
    expect(t.envOf('panel-system').DISABLE_UPDATES).toBeUndefined()
    runtime.mode = 'embedded'
    await t.panel('panel-embedded', 'claude-cli')
    expect(t.envOf('panel-embedded').DISABLE_UPDATES).toBe('1')
  })

  it('refuses a helper (not a helper channel) and an invalid request; creates nothing', async () => {
    const t = setup()
    t.tower('tower-1')
    expect(await t.call(PANEL_DISPATCH_CHANNEL, t.towerCtx('tower-1'), { id: 'x-1', cwd: CWD, skill: 'ct-exec', workorder: 'T0003', agent: 'claude-cli', agentArgs: '' }))
      .toMatchObject({ ok: false, code: 'FORBIDDEN' })
    expect(await t.panel('x-2', 'gemini-cli')).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(await t.panel('x-3', 'claude-cli', { workorder: 'nope' })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(await t.panel('x-4', 'claude-cli', { skill: 'ct-status' })).toMatchObject({ ok: false, code: 'INVALID_ARGS' })
    expect(t.manager.isAlive('x-1') || t.manager.isAlive('x-2') || t.manager.isAlive('x-3') || t.manager.isAlive('x-4')).toBe(false)
  })

  it('is proxied (a remote window goes to its bat-server) and never a helper channel', () => {
    expect(PROXIED_CHANNELS).toContain(PANEL_DISPATCH_CHANNEL)
    expect(Object.keys(HELPER_CHANNEL_ROLES)).not.toContain(PANEL_DISPATCH_CHANNEL)
  })

  it('parsePanelDispatchRequest: the agents of the panel only, a valid work order, string fields', () => {
    expect(parsePanelDispatchRequest({ id: 'a', cwd: '/w', skill: 'ct-exec', workorder: ' CP-T0113 ', agent: 'codex-cli', agentArgs: '' }))
      .toMatchObject({ ok: true, request: { workorder: 'CP-T0113' } })
    expect(parsePanelDispatchRequest({ id: 'a b', cwd: '/w', skill: 'ct-exec', workorder: 'T1', agent: 'codex-cli' })).toMatchObject({ ok: false, error: 'id' })
    expect(parsePanelDispatchRequest({ id: 'a', cwd: '/w', skill: 'ct-exec', workorder: 'T1', agent: 'codex-cli', customEnv: { A: 1 } })).toMatchObject({ ok: false, error: 'customEnv' })
  })
})

describe('B: the Worker role (U-104: B, BUG-245)', () => {
  it('one declared Tower in the workspace → a worker bound to it: in its scope=mine with workorder, isWorkerOf', async () => {
    const t = setup()
    t.tower('tower-1')
    t.tower('tower-other', 'ws-2') // another workspace does not count
    await t.panel('panel-1')
    expect(t.envOf('panel-1').BAT_TOWER_TERMINAL_ID).toBe('tower-1')
    expect(t.helperEnvCalls.find(c => c.id === 'panel-1')).toEqual({ id: 'panel-1', restricted: false, tower: 'tower-1' })
    expect(t.registry.isWorkerOf('panel-1', 'tower-1')).toBe(true)
    const list = await t.call('terminal:list', t.towerCtx('tower-1'), { scope: 'mine' }) as { terminals: Array<Record<string, unknown>> }
    expect(list.terminals.find(row => row.id === 'panel-1')).toMatchObject({ role: 'worker', workorder: 'T0003', towerTerminalId: 'tower-1' })
    // the Tower's `--close-worker` finds it (PtyManager view the scheduler uses)
    expect(t.manager.findWorkerTerminals('tower-1', 'T0003')).toEqual(['panel-1'])
  })

  it.each([
    ['no Tower', [] as string[]],
    ['two Towers', ['tower-1', 'tower-2']],
  ])('%s → restricted: no BAT_TOWER_TERMINAL_ID (even from the workspace env), restricted capability', async (_label, towers) => {
    const t = setup()
    for (const id of towers) t.tower(id)
    expect(await t.panel('panel-r', 'claude-cli', { customEnv: { BAT_TOWER_TERMINAL_ID: 'forged', MSYS_NO_PATHCONV: '1' } })).toMatchObject({ ok: true, role: 'restricted' })
    expect(t.envOf('panel-r').BAT_TOWER_TERMINAL_ID).toBeUndefined()
    expect(t.helperEnvCalls.find(c => c.id === 'panel-r')).toEqual({ id: 'panel-r', restricted: true })
    expect(t.registry.records().find(r => r.terminalId === 'panel-r')).toMatchObject({ role: 'restricted' })
    expect(t.manager.getTerminalInfo('panel-r')).toMatchObject({ helperRole: 'restricted', workorder: 'T0003' })
    expect(t.manager.getTerminalInfo('panel-r')?.towerTerminalId).toBeUndefined()
  })

  it('whoami of a restricted Worker: role worker, restricted: true, no towerTerminalId (Q-2: A)', async () => {
    const t = setup()
    await t.panel('panel-r')
    const ctx: HandlerContext = { windowId: null, connectionId: 'c', helper: { terminalId: 'panel-r', role: 'restricted' } }
    const me = await t.call('terminal:whoami', ctx, {}) as Record<string, unknown>
    expect(me).toMatchObject({ ok: true, terminalId: 'panel-r', role: 'worker', restricted: true, workorder: 'T0003', agent: 'claude-cli' })
    expect(me.towerTerminalId).toBeUndefined()
    // its scope=mine lists itself only; workspace / towers are refused
    const mine = await t.call('terminal:list', ctx, { scope: 'mine' }) as { terminals: Array<{ id: string }> }
    expect(mine.terminals.map(row => row.id)).toEqual(['panel-r'])
    expect(await t.call('terminal:list', ctx, { scope: 'towers' })).toMatchObject({ ok: false, code: 'NOT_OWNER' })
  })

  it('⏻ restart keeps the role (restricted stays restricted, a bound Worker stays bound)', async () => {
    const t = setup()
    await t.panel('panel-r')
    t.tower('tower-1')
    await t.panel('panel-b')
    t.helperEnvCalls.length = 0
    expect(t.manager.restart('panel-r', CWD)).toBe(true)
    expect(t.manager.restart('panel-b', CWD)).toBe(true)
    expect(t.helperEnvCalls).toEqual([{ id: 'panel-r', restricted: true }, { id: 'panel-b', restricted: false, tower: 'tower-1' }])
  })

  it('pty:create of a saved panel Worker tab (Q-3: A): bound again to the same running declared Tower, else restricted — never tower', async () => {
    const t = setup()
    t.tower('tower-1')
    const create = (id: string, panelWorker: unknown, extra: Record<string, unknown> = {}) =>
      t.call('pty:create', t.win, { id, cwd: CWD, type: 'terminal', workspaceId: WS, customEnv: { FOO: 'bar' }, panelWorker, ...extra })
    await create('saved-bound', { towerTerminalId: 'tower-1' })
    expect(t.envOf('saved-bound').BAT_TOWER_TERMINAL_ID).toBe('tower-1')
    await create('saved-gone', { towerTerminalId: 'tower-gone' })
    await create('saved-restricted', {})
    await create('saved-other-ws', { towerTerminalId: 'tower-1' }, { workspaceId: 'ws-2' })
    for (const id of ['saved-gone', 'saved-restricted', 'saved-other-ws']) {
      expect(t.envOf(id).BAT_TOWER_TERMINAL_ID, id).toBeUndefined()
      expect(t.helperEnvCalls.find(c => c.id === id), id).toEqual({ id, restricted: true })
    }
    // an undeclared tab is no Tower to bind to
    t.manager.create({ id: 'plain', cwd: CWD, type: 'terminal', workspaceId: WS })
    await create('saved-plain', { towerTerminalId: 'plain' })
    expect(t.helperEnvCalls.find(c => c.id === 'saved-plain')).toEqual({ id: 'saved-plain', restricted: true })
  })

  it('other tabs are unchanged: pty:create without panelWorker gets a tower capability; a payload helperRole is ignored', async () => {
    const t = setup()
    await t.call('pty:create', t.win, { id: 'plain-1', cwd: CWD, type: 'terminal', workspaceId: WS })
    await t.call('pty:create', t.win, { id: 'plain-2', cwd: CWD, type: 'terminal', workspaceId: WS, helperRole: 'restricted' })
    expect(t.helperEnvCalls).toEqual([{ id: 'plain-1', restricted: false }, { id: 'plain-2', restricted: false }])
    expect(t.registry.records().map(r => r.role)).toEqual(['tower', 'tower'])
  })
})

describe('panel-worker-role (pure)', () => {
  const ctx = (towers: Record<string, string[]>) => ({ listDeclaredTowers: (ws: string) => towers[ws] ?? [] })
  it('decidePanelWorkerRole: exactly one → worker; 0 / 2 / no workspace / no lookup → restricted', () => {
    expect(decidePanelWorkerRole(ctx({ w: ['t1'] }), 'w')).toEqual({ role: 'worker', towerTerminalId: 't1' })
    expect(decidePanelWorkerRole(ctx({ w: [] }), 'w')).toEqual({ role: 'restricted', reason: 'no-tower' })
    expect(decidePanelWorkerRole(ctx({ w: ['t1', 't2'] }), 'w')).toEqual({ role: 'restricted', reason: 'several-towers' })
    expect(decidePanelWorkerRole(ctx({ w: ['t1'] }), undefined)).toMatchObject({ role: 'restricted' })
    expect(decidePanelWorkerRole({}, 'w')).toMatchObject({ role: 'restricted' })
    expect(decidePanelWorkerRole(ctx({ w: ['self'] }), 'w', 'self')).toMatchObject({ role: 'restricted' })
  })
  it('decideRebuiltPanelWorkerRole: only the saved Tower while declared in the workspace', () => {
    expect(decideRebuiltPanelWorkerRole(ctx({ w: ['t1', 't2'] }), 'w', 't2')).toEqual({ role: 'worker', towerTerminalId: 't2' })
    expect(decideRebuiltPanelWorkerRole(ctx({ w: ['t1'] }), 'w', 't9')).toEqual({ role: 'restricted', reason: 'tower-gone' })
    expect(decideRebuiltPanelWorkerRole(ctx({ w: ['t1'] }), 'w', undefined)).toEqual({ role: 'restricted', reason: 'not-bound' })
    expect(decideRebuiltPanelWorkerRole(ctx({ w: ['t 1'] }), 'w', 't 1')).toMatchObject({ role: 'restricted' })
  })
  it('applyPanelWorkerRole replaces / drops BAT_TOWER_TERMINAL_ID; parsePanelWorkerField', () => {
    expect(applyPanelWorkerRole({ A: '1', BAT_TOWER_TERMINAL_ID: 'x' }, { role: 'worker', towerTerminalId: 't1' })).toEqual({ customEnv: { A: '1', BAT_TOWER_TERMINAL_ID: 't1' } })
    expect(applyPanelWorkerRole({ A: '1', BAT_TOWER_TERMINAL_ID: 'x' }, { role: 'restricted', reason: 'no-tower' })).toEqual({ customEnv: { A: '1' }, helperRole: 'restricted' })
    expect(parsePanelWorkerField(undefined)).toBeNull()
    expect(parsePanelWorkerField('worker')).toBeNull()
    expect(parsePanelWorkerField({})).toEqual({})
    expect(parsePanelWorkerField({ towerTerminalId: 't1' })).toEqual({ towerTerminalId: 't1' })
  })
})

describe('BUG-246 / T1010: a saved helper-dispatched Worker tab created again (helperWorker)', () => {
  const create = (t: ReturnType<typeof setup>, id: string, extra: Record<string, unknown>) =>
    t.call('pty:create', t.win, { id, cwd: CWD, type: 'terminal', workspaceId: WS, customEnv: { FOO: 'bar' }, ...extra })

  it('role table: the saved Tower running declared in the workspace → bound again; gone / undeclared / other workspace → restricted; never tower', async () => {
    const t = setup()
    t.tower('tower-1')
    t.tower('tower-ws2', 'ws-2')
    t.manager.create({ id: 'plain', cwd: CWD, type: 'terminal', workspaceId: WS })
    // a real helper dispatch first: the Worker's PTY then ends (⏻ after the shell ended → pty:restart finds nothing)
    await t.helperDispatch('tower-1', 'hw-dispatched', 'claude-cli')
    expect(t.helperEnvCalls.find(c => c.id === 'hw-dispatched')).toEqual({ id: 'hw-dispatched', restricted: false, tower: 'tower-1' })
    t.manager.kill('hw-dispatched')
    expect(t.manager.restart('hw-dispatched', CWD)).toBe(false)
    t.helperEnvCalls.length = 0
    await create(t, 'hw-dispatched', { helperWorker: { towerTerminalId: 'tower-1' } })
    expect(t.envOf('hw-dispatched').BAT_TOWER_TERMINAL_ID).toBe('tower-1')
    expect(t.helperEnvCalls).toEqual([{ id: 'hw-dispatched', restricted: false, tower: 'tower-1' }])

    await create(t, 'hw-gone', { helperWorker: { towerTerminalId: 'tower-gone' } })
    await create(t, 'hw-plain', { helperWorker: { towerTerminalId: 'plain' } })
    await create(t, 'hw-other-ws', { helperWorker: { towerTerminalId: 'tower-ws2' } })
    await create(t, 'hw-empty', { helperWorker: {} })
    await create(t, 'hw-self', { helperWorker: { towerTerminalId: 'hw-self' } })
    for (const id of ['hw-gone', 'hw-plain', 'hw-other-ws', 'hw-empty', 'hw-self']) {
      expect(t.envOf(id).BAT_TOWER_TERMINAL_ID, id).toBeUndefined()
      expect(t.helperEnvCalls.find(c => c.id === id), id).toEqual({ id, restricted: true })
    }
    const roleOf = (id: string) => t.registry.records().find(r => r.terminalId === id)?.role
    for (const id of ['hw-dispatched', 'hw-gone', 'hw-plain', 'hw-other-ws', 'hw-empty', 'hw-self']) expect(roleOf(id), id).not.toBe('tower')
    // a bound one is still its Tower's Worker (isWorkerOf → --close-worker / scope=mine)
    expect(t.registry.isWorkerOf('hw-dispatched', 'tower-1')).toBe(true)
    // ⏻ while it runs keeps the role (restart path, T0525 / T1007)
    t.helperEnvCalls.length = 0
    expect(t.manager.restart('hw-dispatched', CWD)).toBe(true)
    expect(t.manager.restart('hw-gone', CWD)).toBe(true)
    expect(t.helperEnvCalls).toEqual([{ id: 'hw-dispatched', restricted: false, tower: 'tower-1' }, { id: 'hw-gone', restricted: true }])
  })

  it('the request cannot pick the role: BAT_TOWER_TERMINAL_ID in customEnv is replaced / dropped, helperRole ignored, a malformed field is no Worker', async () => {
    const t = setup()
    t.tower('tower-1')
    t.tower('tower-2')
    await create(t, 'hw-env', { helperWorker: { towerTerminalId: 'tower-1' }, customEnv: { BAT_TOWER_TERMINAL_ID: 'tower-2' } })
    expect(t.envOf('hw-env').BAT_TOWER_TERMINAL_ID).toBe('tower-1')
    await create(t, 'hw-env-gone', { helperWorker: { towerTerminalId: 'gone' }, customEnv: { BAT_TOWER_TERMINAL_ID: 'tower-2' } })
    expect(t.envOf('hw-env-gone').BAT_TOWER_TERMINAL_ID).toBeUndefined()
    await create(t, 'hw-role', { helperWorker: { towerTerminalId: 'tower-1' }, helperRole: 'restricted' })
    expect(t.helperEnvCalls.find(c => c.id === 'hw-role')).toEqual({ id: 'hw-role', restricted: false, tower: 'tower-1' })
    // panelWorker wins when both are sent (one rule either way)
    await create(t, 'hw-both', { panelWorker: {}, helperWorker: { towerTerminalId: 'tower-1' } })
    expect(t.helperEnvCalls.find(c => c.id === 'hw-both')).toEqual({ id: 'hw-both', restricted: true })
    // not an object → not a saved Worker tab: the create is as before T1010 (a plain tab)
    await create(t, 'hw-odd', { helperWorker: 'tower-1' })
    expect(t.helperEnvCalls.find(c => c.id === 'hw-odd')).toEqual({ id: 'hw-odd', restricted: false })
  })

  it('D594: decided when the hold is released — the Tower ended meanwhile (Reload → "fresh start") → restricted; declared meanwhile → bound', async () => {
    const t = setup()
    t.tower('tower-1')
    t.manager.holdCreates('test')
    const gone = create(t, 'hw-fresh', { helperWorker: { towerTerminalId: 'tower-1' } })
    const panel = create(t, 'pw-fresh', { panelWorker: { towerTerminalId: 'tower-1' } })
    const later = create(t, 'hw-later', { helperWorker: { towerTerminalId: 'tower-2' } })
    expect(t.helperEnvCalls.map(c => c.id)).not.toContain('hw-fresh')
    // "fresh start": every PTY of the old server ended; the Tower comes back with the same id, not declared
    t.manager.kill('tower-1')
    t.manager.create({ id: 'tower-1', cwd: CWD, type: 'terminal', workspaceId: WS })
    t.tower('tower-2')
    t.manager.releaseCreates('test')
    await Promise.all([gone, panel, later])
    expect(t.helperEnvCalls.find(c => c.id === 'hw-fresh')).toEqual({ id: 'hw-fresh', restricted: true })
    expect(t.helperEnvCalls.find(c => c.id === 'pw-fresh')).toEqual({ id: 'pw-fresh', restricted: true })
    expect(t.helperEnvCalls.find(c => c.id === 'hw-later')).toEqual({ id: 'hw-later', restricted: false, tower: 'tower-2' })
  })

  it('pure: takeSavedWorkerFields / rebuiltWorkerCreateOptions', () => {
    expect(takeSavedWorkerFields({ id: 'a' })).toEqual({ options: { id: 'a' }, saved: null })
    expect(takeSavedWorkerFields({ id: 'a', helperRole: 'restricted' })).toEqual({ options: { id: 'a' }, saved: null })
    expect(takeSavedWorkerFields({ id: 'a', helperWorker: { towerTerminalId: 't' } })).toEqual({ options: { id: 'a' }, saved: { kind: 'helper', towerTerminalId: 't' } })
    expect(takeSavedWorkerFields({ id: 'a', panelWorker: {}, helperWorker: { towerTerminalId: 't' } })).toEqual({ options: { id: 'a' }, saved: { kind: 'panel' } })
    expect(takeSavedWorkerFields({ id: 'a', helperWorker: 7 })).toEqual({ options: { id: 'a' }, saved: null })
    const ctx = { listDeclaredTowers: (ws: string) => ws === 'w' ? ['t1'] : [] }
    expect(rebuiltWorkerCreateOptions(ctx, { id: 'x', workspaceId: 'w', customEnv: { A: '1' } }, { towerTerminalId: 't1' }).options)
      .toEqual({ id: 'x', workspaceId: 'w', customEnv: { A: '1', BAT_TOWER_TERMINAL_ID: 't1' } })
    expect(rebuiltWorkerCreateOptions(ctx, { id: 'x', workspaceId: 'w2', customEnv: { BAT_TOWER_TERMINAL_ID: 't1' } }, { towerTerminalId: 't1' }).options)
      .toEqual({ id: 'x', workspaceId: 'w2', customEnv: {}, helperRole: 'restricted' })
  })
})

describe('BUG-258 / T1039: the panel Worker gets CT_MODE from its bound Tower (U-123: D)', () => {
  it.each([
    ['yolo', '0'],
    ['ask', undefined],
    ['on', undefined],
    ['off', undefined],
  ] as const)('Tower declared --mode %s → CT_MODE=%s, CT_INTERACTIVE as a helper dispatch from that Tower', async (mode, interactive) => {
    const t = setup()
    t.tower('tower-1', WS, mode)
    expect(await t.panel('panel-m', 'codex-cli')).toMatchObject({ ok: true, role: 'worker', towerTerminalId: 'tower-1' })
    const env = t.envOf('panel-m')
    expect(env.CT_MODE).toBe(mode)
    expect(env.CT_INTERACTIVE).toBe(interactive)
    expect(env.BAT_TOWER_TERMINAL_ID).toBe('tower-1')
    expect(t.manager.isYoloTerminal('panel-m')).toBe(mode === 'yolo')
    // the rest of the panel env is as given
    expect(env.MSYS_NO_PATHCONV).toBe('1')
    expect(env.FOO).toBe('bar')
  })

  it('the request cannot pick the mode: CT_MODE / CT_INTERACTIVE in the panel env are replaced (bound) or dropped (restricted / no mode)', async () => {
    const t = setup()
    const forged = { MSYS_NO_PATHCONV: '1', CT_MODE: 'yolo', CT_INTERACTIVE: '1' }
    // no Tower → restricted
    expect(await t.panel('panel-none', 'claude-cli', { customEnv: forged })).toMatchObject({ ok: true, role: 'restricted' })
    expect(t.envOf('panel-none').CT_MODE).toBeUndefined()
    expect(t.envOf('panel-none').CT_INTERACTIVE).toBeUndefined()
    expect(t.manager.isYoloTerminal('panel-none')).toBe(false)
    // a Tower that declared no --mode → bound, no CT_MODE
    t.tower('tower-1')
    expect(await t.panel('panel-nomode', 'claude-cli', { customEnv: forged })).toMatchObject({ ok: true, role: 'worker' })
    expect(t.envOf('panel-nomode').CT_MODE).toBeUndefined()
    expect(t.envOf('panel-nomode').CT_INTERACTIVE).toBeUndefined()
    // the Tower declares ask → the forged yolo is replaced
    t.manager.setTerminalRole('tower-1', 'tower', 'ask')
    await t.panel('panel-ask', 'claude-cli', { customEnv: forged })
    expect(t.envOf('panel-ask').CT_MODE).toBe('ask')
    expect(t.envOf('panel-ask').CT_INTERACTIVE).toBeUndefined()
    // two Towers (one yolo) → restricted, no CT_MODE
    t.tower('tower-2', WS, 'yolo')
    expect(await t.panel('panel-two', 'claude-cli', { customEnv: forged })).toMatchObject({ ok: true, role: 'restricted' })
    expect(t.envOf('panel-two').CT_MODE).toBeUndefined()
  })

  it('the mode of the Tower when the panel dispatches; ⏻ restart keeps it; the helper dispatch is unchanged', async () => {
    const t = setup()
    t.tower('tower-1', WS, 'yolo')
    await t.panel('panel-y')
    t.manager.setTerminalRole('tower-1', 'tower', 'ask')
    await t.panel('panel-a')
    expect(t.envOf('panel-y').CT_MODE).toBe('yolo')
    expect(t.envOf('panel-a').CT_MODE).toBe('ask')
    ptySpawn.mockClear()
    expect(t.manager.restart('panel-y', CWD)).toBe(true)
    expect(t.envOf('panel-y').CT_MODE).toBe('yolo')
    expect(t.envOf('panel-y').CT_INTERACTIVE).toBe('0')
    // a helper dispatch without --mode still gets no CT_MODE from the Tower's declaration
    await t.helperDispatch('tower-1', 'helper-1', 'claude-cli')
    expect(t.envOf('helper-1').CT_MODE).toBeUndefined()
  })

  it('a saved panel Worker tab created again keeps the env it is given (the rebuild path does not inject a mode)', async () => {
    const t = setup()
    t.tower('tower-1', WS, 'yolo')
    await t.call('pty:create', t.win, { id: 'saved-pw', cwd: CWD, type: 'terminal', workspaceId: WS, customEnv: { FOO: 'bar' }, panelWorker: { towerTerminalId: 'tower-1' } })
    expect(t.envOf('saved-pw').BAT_TOWER_TERMINAL_ID).toBe('tower-1')
    expect(t.envOf('saved-pw').CT_MODE).toBeUndefined()
    await t.call('pty:create', t.win, { id: 'saved-hw', cwd: CWD, type: 'terminal', workspaceId: WS, customEnv: { CT_MODE: 'ask' }, helperWorker: { towerTerminalId: 'tower-1' } })
    expect(t.envOf('saved-hw').CT_MODE).toBe('ask')
  })

  it('pure: panelWorkerCtMode / applyPanelWorkerCtMode', () => {
    const ctx = { getTowerMode: (id: string) => ({ t1: 'yolo', t2: 'on' } as Record<string, 'yolo' | 'on'>)[id] }
    expect(panelWorkerCtMode(ctx, { role: 'worker', towerTerminalId: 't1' })).toBe('yolo')
    expect(panelWorkerCtMode(ctx, { role: 'worker', towerTerminalId: 't2' })).toBe('on')
    expect(panelWorkerCtMode(ctx, { role: 'worker', towerTerminalId: 't3' })).toBeNull()
    expect(panelWorkerCtMode(ctx, { role: 'restricted', reason: 'no-tower' })).toBeNull()
    expect(panelWorkerCtMode({}, { role: 'worker', towerTerminalId: 't1' })).toBeNull()
    expect(panelWorkerCtMode({ getTowerMode: () => 'YOLO ' as never }, { role: 'worker', towerTerminalId: 't1' })).toBe('yolo')
    expect(panelWorkerCtMode({ getTowerMode: () => 'auto' as never }, { role: 'worker', towerTerminalId: 't1' })).toBeNull()
    expect(applyPanelWorkerCtMode({ A: '1', CT_MODE: 'off', CT_INTERACTIVE: '1' }, 'yolo')).toEqual({ A: '1', CT_MODE: 'yolo', CT_INTERACTIVE: '0' })
    expect(applyPanelWorkerCtMode({ A: '1', CT_MODE: 'yolo', CT_INTERACTIVE: '0' }, 'ask')).toEqual({ A: '1', CT_MODE: 'ask' })
    expect(applyPanelWorkerCtMode({ A: '1', CT_MODE: 'yolo', CT_INTERACTIVE: '0' }, null)).toEqual({ A: '1' })
    expect(applyPanelWorkerCtMode(undefined, null)).toEqual({})
  })
})
