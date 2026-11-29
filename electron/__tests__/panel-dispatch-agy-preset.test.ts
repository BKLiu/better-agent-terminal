// @vitest-environment node
/**
 * BUG-242 / T1003: a panel one-click agy dispatch (指揮塔面板「▶ 執行」, renderer `pty.createWithCommand` →
 * `terminal:create-with-command`) records `agentPreset: 'antigravity-cli'` on its PTY, so the tab is an agy
 * tab exactly as a helper agy dispatch is (T0988 / T0992):
 *   - `agentKind: antigravity` / `agentSessionId` = the BAT agy plugin's conversation id (H-1)
 *   - Windows host: `AGY_CLI_OSC7501=on` (`agyOscEnv`, through `buildPtyEnv`)
 *   - agy >= 1.4.0: `blockedDetection: osc` from the launch (`noteAgyLaunch` / `agyWritesOsc`)
 *   - BAT agy plugin reports (`origin: 'agy-plugin'`) accepted (the agy-tab-only rule is unchanged)
 * Unchanged: a helper's create-with-command payload never records a preset (BUG-155 / T0639); claude / codex
 * presets are not taken from the payload; the helper agent-mode dispatch keeps its preset.
 *
 * Real PtyManager against the fake node-pty seeding of helper-dispatch-agent-preset.test.ts.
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

import { logger } from '../logger'
import type { PtyManager as PtyManagerType } from '../pty-manager'
import type { HandlerContext } from '../remote/handler-registry'
import { HelperCapabilityRegistry } from '../remote/helper-capability'
import { registerReportHookHandler } from '../terminal-blocked-state'
import { registerTerminalQueryHandlers, type TerminalQueryHandlers } from '../terminal-query-handlers'
import {
  PANEL_DISPATCH_AGENT_PRESETS,
  panelDispatchAgentPreset,
  registerTerminalCommandHandlers,
  type BuiltAgentCommand,
} from '../terminal-command-handlers'

const SID = '0f3c2a9e-6b1d-4c8e-9a7f-1d2e3f4a5b6c'
const AGY_COMMAND = `agy --settings '{"trustedWorkspaces":["/w"]}' -i '/ct-exec T0003'`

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

beforeAll(async () => {
  const req = createRequire(path.resolve(__dirname, '..', 'pty-manager.ts'))
  const resolved = req.resolve('@lydell/node-pty')
  req.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { spawn: ptySpawn } } as unknown as NodeJS.Module
  ;({ PtyManager } = await import('../pty-manager'))
})

const managers: PtyManagerType[] = []
const tmpDirs: string[] = []
const queryHandlers: TerminalQueryHandlers[] = []

beforeEach(() => {
  vi.spyOn(logger, 'log').mockImplementation(() => {})
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  ptySpawn.mockClear()
})

afterEach(() => {
  for (const q of queryHandlers.splice(0)) q.dispose()
  for (const manager of managers.splice(0)) manager.dispose()
  for (const dir of tmpDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
  vi.restoreAllMocks()
})

const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve() }

const AGENT_COMMANDS: Record<string, BuiltAgentCommand> = {
  'antigravity-cli': { command: AGY_COMMAND, agentId: 'antigravity-cli', prompt: '/ct-exec T0003', prefixNormalized: false },
}

function setup(opts: { agyWritesOsc?: (cmd: string) => Promise<boolean> } = {}) {
  const registry = new HelperCapabilityRegistry()
  const agyProbes: string[] = []
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 't1003-'))
  tmpDirs.push(dataDir)
  const manager = new PtyManager({
    emit: vi.fn(),
    dataDir,
    helperEnv: (id, customEnv) => {
      registry.issue(id, { towerId: customEnv.BAT_TOWER_TERMINAL_ID || undefined })
      return {}
    },
    onPtyExit: id => { registry.revokeTerminal(id) },
    hostPlatform: 'win32',
    agyWritesOsc: opts.agyWritesOsc ?? (async (cmd) => { agyProbes.push(cmd); return true }),
  })
  managers.push(manager)
  const handlers = new Map<string, (ctx: HandlerContext, ...args: unknown[]) => unknown>()
  const register = (channel: string, handler: (ctx: HandlerContext, ...args: unknown[]) => unknown) => { handlers.set(channel, handler) }
  const commandLogs: string[] = []
  registerTerminalCommandHandlers({
    registerHandler: register,
    getPtyManager: () => manager,
    getAllWindows: () => [],
    readPersistedSettingsSync: () => null,
    buildAgentPromptCommand: async o => AGENT_COMMANDS[o.agent ?? ''] ?? null,
    isKnownAgent: agentId => agentId in AGENT_COMMANDS,
    pickWhitelistedEnv: env => ({ ...(env ?? {}) }),
    mirrorToBatScripts: () => undefined,
    logger: { log: (...args: unknown[]) => { commandLogs.push(args.map(String).join(' ')) }, warn: () => undefined },
    setTimeout: () => 0, // the dispatch command is not typed into the fake PTY
  })
  registerReportHookHandler({
    registerHandler: register,
    getPtyManager: () => manager,
    logger: { log: () => {} },
    mirrorToBatScripts: () => {},
  })
  queryHandlers.push(registerTerminalQueryHandlers({
    registerHandler: register,
    getPtyManager: () => manager,
    isWorkerOf: (c, t) => registry.isWorkerOf(c, t),
    logger: { log: () => {} },
  }))
  /** The tab's own capability (what the BAT agy plugin inside it authenticates with). */
  const asTab = (terminalId: string): HandlerContext => {
    const towerId = manager.getTerminalInfo(terminalId)?.towerTerminalId
    return { windowId: null, connectionId: `c-${terminalId}`, helper: towerId ? { terminalId, role: 'worker', towerId } : { terminalId, role: 'tower' } }
  }
  const call = (channel: string, ctx: HandlerContext, ...args: unknown[]) => handlers.get(channel)!(ctx, ...args) as Promise<unknown> | Record<string, unknown>
  const envOf = (terminalId: string): Record<string, string> => {
    const index = ptySpawn.mock.calls.findIndex(([, , o]) => o.env.BAT_TERMINAL_ID === terminalId)
    expect(index).toBeGreaterThanOrEqual(0)
    return ptySpawn.mock.calls[index][2].env
  }
  return { manager, call, asTab, envOf, agyProbes, commandLogs }
}

/** The renderer's (window) invoke: local IPC / a server-token client — never a helper. */
const WINDOW: HandlerContext = { windowId: 'win-1' }
const PANEL_ENV = { MSYS_NO_PATHCONV: '1' }
const panelPayload = (id: string, extra: Record<string, unknown> = {}) => ({ id, cwd: CWD, command: AGY_COMMAND, customEnv: PANEL_ENV, workspaceId: 'ws-1', ...extra })

describe('panelDispatchAgentPreset (BUG-242 / T1003)', () => {
  it('accepts antigravity-cli from a window only', () => {
    expect(PANEL_DISPATCH_AGENT_PRESETS).toEqual(['antigravity-cli'])
    expect(panelDispatchAgentPreset({}, { agentPreset: 'antigravity-cli' })).toEqual({ requested: true, agentPreset: 'antigravity-cli' })
    expect(panelDispatchAgentPreset({}, { id: 'x' })).toEqual({ requested: false })
    expect(panelDispatchAgentPreset({}, { agentPreset: '' })).toEqual({ requested: false })
    expect(panelDispatchAgentPreset({}, null)).toEqual({ requested: false })
    expect(panelDispatchAgentPreset({ helper: { terminalId: 't', role: 'tower' } }, { agentPreset: 'antigravity-cli' })).toEqual({ requested: true, ignored: 'helper' })
    for (const preset of ['claude-cli', 'claude-code', 'codex-cli', 'gemini-cli', 42]) {
      expect(panelDispatchAgentPreset({}, { agentPreset: preset })).toEqual({ requested: true, ignored: 'not-allowed' })
    }
  })
})

describe('terminal:create-with-command from the panel (BUG-242 / T1003)', () => {
  it('an agy panel dispatch is an agy tab: agentKind, AGY_CLI_OSC7501, osc from the launch, plugin reports accepted', async () => {
    const h = setup()
    expect(await h.call('terminal:create-with-command', WINDOW, panelPayload('p-agy', { agentPreset: 'antigravity-cli' }))).toBe(true)
    expect(h.manager.getAgentPreset('p-agy')).toBe('antigravity-cli')
    expect(h.manager.isAgyTerminal('p-agy')).toBe(true)
    // T0995's env is kept; T0988's Windows env is added
    expect(h.envOf('p-agy')).toMatchObject({ MSYS_NO_PATHCONV: '1', AGY_CLI_OSC7501: 'on' })
    await flush()
    expect(h.agyProbes).toEqual(['agy'])
    expect(h.call('terminal:get-state', h.asTab('p-agy'))).toMatchObject({ agentKind: 'antigravity', blockedDetection: 'osc', agentStarted: false, agentSessionId: null })
    // the BAT agy plugin inside the tab (BUG-242: `result: ignored` before the fix)
    expect(h.call('terminal:report-hook', h.asTab('p-agy'), { event: 'session-start', sessionId: SID, origin: 'agy-plugin', set: 1 }))
      .toMatchObject({ ok: true, terminalId: 'p-agy', result: 'started' })
    expect(h.call('terminal:whoami', h.asTab('p-agy'))).toMatchObject({ agent: 'antigravity-cli', agentKind: 'antigravity', agentSessionId: SID, claudeSessionId: null })
    expect(h.manager.getHooksStatus('p-agy')).toMatchObject({ state: 'ok' })
    expect(h.commandLogs.some(l => l.includes('[agent-command] panel dispatch id=p-agy agentPreset=antigravity-cli'))).toBe(true)
  })

  it('without agentPreset (the pre-T1003 payload) the tab stays a plain tab: plugin reports ignored', async () => {
    const h = setup()
    expect(await h.call('terminal:create-with-command', WINDOW, panelPayload('p-old'))).toBe(true)
    expect(h.manager.getAgentPreset('p-old')).toBeUndefined()
    expect(h.envOf('p-old')).not.toHaveProperty('AGY_CLI_OSC7501')
    await flush()
    expect(h.agyProbes).toEqual([])
    expect(h.call('terminal:get-state', h.asTab('p-old'))).toMatchObject({ agentKind: null, blockedDetection: 'none', agentSessionId: null })
    expect(h.call('terminal:report-hook', h.asTab('p-old'), { event: 'session-start', sessionId: SID, origin: 'agy-plugin', set: 1 }))
      .toEqual({ ok: true, terminalId: 'p-old', result: 'ignored' })
    expect(h.commandLogs.some(l => l.includes('panel dispatch'))).toBe(false)
  })

  it('a helper (raw command mode) never records the payload preset (BUG-155 / T0639 unchanged)', async () => {
    const h = setup()
    const helper: HandlerContext = { windowId: null, connectionId: 'helper-tower', helper: { terminalId: 'tower-1', role: 'tower' } }
    expect(await h.call('terminal:create-with-command', helper, panelPayload('h-raw', { agentPreset: 'antigravity-cli' }))).toBe(true)
    expect(h.manager.getAgentPreset('h-raw')).toBeUndefined()
    expect(h.envOf('h-raw')).not.toHaveProperty('AGY_CLI_OSC7501')
    expect(h.commandLogs.some(l => l.includes('panel dispatch id=h-raw agentPreset=ignored (helper)'))).toBe(true)
  })

  it('claude / codex presets are not taken from the payload (their panel dispatch is unchanged)', async () => {
    const h = setup()
    for (const [id, preset] of [['p-claude', 'claude-cli'], ['p-codex', 'codex-cli']] as const) {
      expect(await h.call('terminal:create-with-command', WINDOW, { id, cwd: CWD, command: preset.split('-')[0], customEnv: PANEL_ENV, workspaceId: 'ws-1', agentPreset: preset })).toBe(true)
      expect(h.manager.getAgentPreset(id)).toBeUndefined()
      expect(h.envOf(id)).not.toHaveProperty('DISABLE_UPDATES')
      expect(h.commandLogs.some(l => l.includes(`panel dispatch id=${id} agentPreset=ignored (not-allowed)`))).toBe(true)
    }
    // a claude / codex panel payload without the field (what the renderer sends) is as before T1003
    expect(await h.call('terminal:create-with-command', WINDOW, { id: 'p-claude-2', cwd: CWD, command: 'claude "/ct-exec T0003"', customEnv: PANEL_ENV, workspaceId: 'ws-1' })).toBe(true)
    expect(h.manager.getAgentPreset('p-claude-2')).toBeUndefined()
    expect(h.envOf('p-claude-2')).toMatchObject(PANEL_ENV)
  })

  it('the helper agy dispatch (create-agent-command) still records its preset', async () => {
    const h = setup()
    const helper: HandlerContext = { windowId: null, connectionId: 'helper-tower', helper: { terminalId: 'tower-1', role: 'tower' } }
    const result = await h.call('terminal:create-agent-command', helper, { id: 'w-agy', cwd: CWD, agent: 'antigravity-cli', skill: 'ct-exec', workorder: 'T0003', customEnv: { BAT_TOWER_TERMINAL_ID: 'tower-1', MSYS_NO_PATHCONV: '1' } })
    expect(result).toBe(true)
    expect(h.manager.getAgentPreset('w-agy')).toBe('antigravity-cli')
    expect(h.envOf('w-agy')).toMatchObject({ AGY_CLI_OSC7501: 'on', BAT_TOWER_TERMINAL_ID: 'tower-1' })
    expect(h.commandLogs.some(l => l.includes('panel dispatch'))).toBe(false)
  })
})
