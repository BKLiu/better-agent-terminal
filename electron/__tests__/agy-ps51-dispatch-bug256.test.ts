// @vitest-environment node
/**
 * BUG-256 / T1037: the three call sites hand `windowsPowerShell` to the agy builder from the shell
 * `resolveDispatchShell` resolved (`isWindowsPowerShell`), nothing else derives it.
 *
 *   - helper dispatch (`terminal:create-agent-command`): shell `…\powershell.exe` → the 5.1 trust arg
 *     (`\"`, written to the PTY); `pwsh.exe` / `cmd.exe` / `/bin/sh` → the T0992 command, byte for byte
 *   - panel dispatch (`terminal:panel-dispatch`): Settings shell `powershell` (win32) → the builder gets
 *     `windowsPowerShell: true`; pwsh → the key is absent (the options object is as before)
 *   - panel prompt (`terminal:control-tower-prompt`, older-host fallback path): `windowsPowerShell: true` only for
 *     5.1; the renderer (`resolveControlTowerWorkOrderCommand`) passes it on to the builder
 *   - claude / codex commands for a 5.1 shell are unchanged
 */
import { tmpdir } from 'node:os'
import * as path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('terminal-command-handlers must not import electron')
})

import { logger } from '../logger'
import { agentRegistry } from '../agent-runtime/agent-registry'
import { buildBatMcpLaunchArgs } from '../bat-mcp-launch'
import {
  CONTROL_TOWER_PROMPT_CHANNEL,
  PANEL_DISPATCH_CHANNEL,
  createAgentPromptCommandBuilder,
  registerTerminalCommandHandlers,
  type AgentPromptCommandOptions,
  type TerminalCommandHandlerDeps,
} from '../terminal-command-handlers'
import { resolveControlTowerAgentRuntime, resolveControlTowerWorkOrderCommand } from '../../src/utils/control-tower-launch'

beforeEach(() => {
  vi.spyOn(logger, 'log').mockImplementation(() => {})
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
})
afterEach(() => { vi.restoreAllMocks() })

const BS = String.fromCharCode(92)
const EQ = BS + '"'
const PS51 = ['C:', 'Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'].join(BS)
const CWD = path.resolve('/w/repo/sub')
const cwdJson = CWD.replace(/\\/g, '/')
const T0992_TRUST = `'{"trustedWorkspaces":["${cwdJson}"]}'`
const PS51_TRUST = "'{" + EQ + 'trustedWorkspaces' + EQ + ':[' + EQ + cwdJson + EQ + "]}'"

function realBuilder() {
  return createAgentPromptCommandBuilder({
    readSettings: () => null,
    resolveWorkspaceAgentSettings: async () => null,
    ensureElevationApplied: async () => {},
    buildLaunchCommand: (agentId, extraArgs) => agentRegistry.buildLaunchCommand(agentId, undefined, extraArgs),
    resolveClaudeBaseCommand: async () => 'claude',
    batMcpLaunchArgs: (request) => buildBatMcpLaunchArgs({ dataDir: () => tmpdir(), helperDir: () => undefined, nodeCommand: () => 'node', endpointReady: () => false, readSettings: () => null }, request),
    claudeNameSupport: async () => ({ inject: true, runtime: 'embedded' }),
    agyWritesOsc: async () => false,
    codexWritesOsc: async () => false,
    recordBlockedDetection: () => {},
    codexSkillName: async (skill) => ({ name: skill, reason: 'manual' }),
    logger: { warn: vi.fn() },
  })
}

function setup(extra: Partial<TerminalCommandHandlerDeps> = {}, build: (o: AgentPromptCommandOptions) => ReturnType<ReturnType<typeof realBuilder>> = realBuilder()) {
  const handlers = new Map<string, (ctx: unknown, ...args: unknown[]) => unknown>()
  const writes: string[] = []
  const buildCalls: AgentPromptCommandOptions[] = []
  const invokeHandler = vi.fn(async (_channel: string, args: unknown[]) => {
    writes.push((args[0] as { command: string }).command)
    return true
  })
  registerTerminalCommandHandlers({
    registerHandler: (channel, handler) => { handlers.set(channel, handler as (ctx: unknown, ...args: unknown[]) => unknown) },
    invokeHandler,
    getPtyManager: () => null,
    emit: () => {},
    readPersistedSettingsSync: () => null,
    buildAgentPromptCommand: async (o) => { buildCalls.push(o); return build(o) },
    pickWhitelistedEnv: env => ({ ...(env ?? {}) }),
    mirrorToBatScripts: () => {},
    logger: { log: () => {}, warn: () => {} },
    setTimeout: (cb) => { cb(); return 0 },
    ...extra,
  })
  const invoke = (channel: string, ctx: unknown, ...args: unknown[]) => Promise.resolve(handlers.get(channel)!(ctx, ...args))
  return { invoke, writes, buildCalls }
}

const HELPER_CTX = { windowId: null, connectionId: 'helper' }
const WINDOW_CTX = { windowId: 'win-1' }
const DISPATCH = { id: 'worker-1', cwd: CWD, agent: 'antigravity-cli', skill: 'ct-exec', workorder: 'T1037' }

describe('helper dispatch: the shell resolveDispatchShell resolved decides', () => {
  it('Windows PowerShell 5.1 → the 5.1 trust arg; the rest of the command unchanged', async () => {
    const h = setup()
    await h.invoke('terminal:create-agent-command', HELPER_CTX, { ...DISPATCH, shell: PS51 })
    expect(h.buildCalls[0].windowsPowerShell).toBe(true)
    expect(h.writes).toEqual([`agy --settings ${PS51_TRUST} -i '/ct-exec T1037'`])
  })

  it('pwsh 7 / cmd / sh → the T0992 command byte for byte, no windowsPowerShell key', async () => {
    const cases: Array<[string, string]> = [
      ['C:/Program Files/PowerShell/7/pwsh.exe', `agy --settings ${T0992_TRUST} -i '/ct-exec T1037'`],
      ['/bin/sh', `agy --settings ${T0992_TRUST} -i '/ct-exec T1037'`],
      ['cmd.exe', 'agy --settings "{' + EQ + 'trustedWorkspaces' + EQ + ':[' + EQ + cwdJson + EQ + ']}" -i "/ct-exec T1037"'],
    ]
    for (const [shell, command] of cases) {
      const h = setup()
      await h.invoke('terminal:create-agent-command', HELPER_CTX, { ...DISPATCH, shell })
      expect('windowsPowerShell' in h.buildCalls[0], shell).toBe(false)
      expect(h.writes, shell).toEqual([command])
    }
  })

  it('claude / codex Workers in a 5.1 tab: commands as for pwsh 7', async () => {
    for (const agent of ['claude-cli', 'codex-cli']) {
      const a = setup()
      await a.invoke('terminal:create-agent-command', HELPER_CTX, { ...DISPATCH, agent, shell: PS51 })
      const b = setup()
      await b.invoke('terminal:create-agent-command', HELPER_CTX, { ...DISPATCH, agent, shell: 'C:/Program Files/PowerShell/7/pwsh.exe' })
      expect(a.writes, agent).toEqual(b.writes)
      expect(a.writes[0], agent).not.toContain('--settings ' + "'{")
    }
  })
})

describe('panel dispatch and the panel prompt', () => {
  const winSettings = (shell: string) => ({
    platform: 'win32' as NodeJS.Platform,
    env: {},
    existsSync: () => false,
    readPersistedSettingsSync: () => ({ shell }),
  })

  it('terminal:panel-dispatch: Settings shell powershell → windowsPowerShell: true; pwsh → absent', async () => {
    const ps = setup(winSettings('powershell'), async () => null)
    await ps.invoke(PANEL_DISPATCH_CHANNEL, WINDOW_CTX, { ...DISPATCH, agentArgs: '' })
    expect(ps.buildCalls).toHaveLength(1)
    expect(ps.buildCalls[0]).toMatchObject({ shellFamily: 'pwsh', windowsPowerShell: true })

    const pwsh = setup(winSettings('pwsh'), async () => null)
    await pwsh.invoke(PANEL_DISPATCH_CHANNEL, WINDOW_CTX, { ...DISPATCH, agentArgs: '' })
    expect(pwsh.buildCalls[0].shellFamily).toBe('pwsh')
    expect('windowsPowerShell' in pwsh.buildCalls[0]).toBe(false)
  })

  it('terminal:control-tower-prompt: windowsPowerShell only for 5.1; the renderer passes it to the builder', async () => {
    const request = { agent: 'antigravity-cli', skill: 'ct-exec', workorder: 'T1037' }
    const ps = await setup(winSettings('powershell')).invoke(CONTROL_TOWER_PROMPT_CHANNEL, WINDOW_CTX, request)
    expect(ps).toEqual({ ok: true, prompt: '/ct-exec T1037', quotedPrompt: "'/ct-exec T1037'", shellFamily: 'pwsh', windowsPowerShell: true })
    const pwsh = await setup(winSettings('pwsh')).invoke(CONTROL_TOWER_PROMPT_CHANNEL, WINDOW_CTX, request)
    expect(pwsh).toEqual({ ok: true, prompt: '/ct-exec T1037', quotedPrompt: "'/ct-exec T1037'", shellFamily: 'pwsh' })

    const agy = resolveControlTowerAgentRuntime('antigravity-cli')
    const viaPs = await resolveControlTowerWorkOrderCommand(agy, 'exec', 'T1037', '', undefined, { resolvePrompt: async () => ps as never }, CWD)
    expect(viaPs).toBe(`agy --settings ${PS51_TRUST} -i '/ct-exec T1037'`)
    const viaPwsh = await resolveControlTowerWorkOrderCommand(agy, 'exec', 'T1037', '', undefined, { resolvePrompt: async () => pwsh as never }, CWD)
    expect(viaPwsh).toBe(`agy --settings ${T0992_TRUST} -i '/ct-exec T1037'`)
  })
})
