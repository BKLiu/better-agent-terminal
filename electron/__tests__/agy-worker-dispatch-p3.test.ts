// @vitest-environment node
/**
 * PLAN-071 P3 / T0992 (BAT ↔ CT contract H-6 / H-7 / H-9, T0987): helper dispatch of an agy CT Worker.
 *
 *   - H-6: `agy --settings <trust JSON> <custom args> -i <prompt>` (order, quoting for pwsh / posix / cmd),
 *     the JSON is `{"trustedWorkspaces":["<spawn cwd>"]}` with one `/`-separated item, custom args with
 *     `--settings` / `--settings=` → no trust arg (`skipped(user-settings-arg)`), no `--name`, no BAT MCP
 *     args, no `--dangerously-skip-permissions` in yolo; `--agent antigravity` / `agy` / `default` resolve to it
 *   - H-7: `--isolation worktree` → the trust arg names the prepared worktree cwd (built after prepare);
 *     a failing prepare is still `WORKTREE_FAILED` with nothing created
 *   - the trust decision is logged once (`[agent-command] agy trust id=… trusted=…`)
 *   - claude / codex: commands unchanged, no trust log
 *   - H-9: ct-config default candidate, `detectCtInstalls().antigravity`, panel one-click dispatch
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import * as path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('terminal-command-handlers / ct-install-detect must not import electron')
})

import { logger } from '../logger'
import { agentRegistry } from '../agent-runtime/agent-registry'
import { buildBatMcpLaunchArgs } from '../bat-mcp-launch'
import { detectCtInstalls } from '../ct-install-detect'
import { ctConfigCandidates } from '../handlers/ct-config'
import type { CtWorktreePrepareResult, CtWorktreeRecord, CtWorktreeService } from '../ct-worktree'
import {
  createAgentPromptCommandBuilder,
  registerTerminalCommandHandlers,
  type AgentCommandSettings,
  type AgentPromptCommandDeps,
  type AgentPromptCommandOptions,
} from '../terminal-command-handlers'
import { agyTrustArg, agyTrustSettingsJson, buildAgyPromptCommand, userArgsSetAgySettings } from '../../src/lib/agy-dispatch-command'
import { resolveControlTowerAgentRuntime, resolveControlTowerWorkOrderCommand } from '../../src/utils/control-tower-launch'

beforeEach(() => {
  vi.spyOn(logger, 'log').mockImplementation(() => {})
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
})
afterEach(() => { vi.restoreAllMocks() })

const WIN_CWD = 'D:\\work\\repo'
const POSIX_CWD = '/home/u/repo'

function builder(settings: AgentCommandSettings | null = null, workspace: { defaultAgent?: string; agentCustomArgs?: Record<string, string> } | null = null, extra: Partial<AgentPromptCommandDeps> = {}) {
  const mcpRequests: unknown[] = []
  const build = createAgentPromptCommandBuilder({
    readSettings: () => settings,
    resolveWorkspaceAgentSettings: async () => workspace,
    ensureElevationApplied: async () => {},
    buildLaunchCommand: (agentId, extraArgs) => agentRegistry.buildLaunchCommand(agentId, undefined, extraArgs),
    resolveClaudeBaseCommand: async () => 'claude',
    // the real injector: it must add nothing for agy (no BAT MCP args, no --name)
    // the real injector (no endpoint, so claude / codex write no file here): agy is refused by kind first
    batMcpLaunchArgs: (request) => {
      const result = buildBatMcpLaunchArgs({ dataDir: () => tmpdir(), helperDir: () => undefined, nodeCommand: () => 'node', endpointReady: () => false, readSettings: () => null }, request)
      mcpRequests.push({ agentId: request.agentId, result })
      return result
    },
    claudeNameSupport: async () => ({ inject: true, runtime: 'embedded' }),
    agyWritesOsc: async () => false,
    codexWritesOsc: async () => false,
    recordBlockedDetection: () => {},
    codexSkillName: async (skill) => ({ name: skill, reason: 'manual' }),
    logger: { warn: vi.fn() },
    ...extra,
  })
  return { build, mcpRequests }
}

const SKILL: AgentPromptCommandOptions = { agent: 'antigravity-cli', skill: 'ct-exec', workorder: 'T0992', terminalId: 'w-1', workspaceName: 'BAT' }

describe('H-6: the agy dispatch command', () => {
  it('order: agy → --settings <trust JSON> → custom args → -i <prompt> (pwsh / posix / cmd quoting)', async () => {
    const { build } = builder({ agentCustomArgs: { 'antigravity-cli': '  --mode accept-edits  ' } })
    const pwsh = await build({ ...SKILL, shellFamily: 'pwsh', cwd: WIN_CWD })
    expect(pwsh?.command).toBe(`agy --settings '{"trustedWorkspaces":["D:/work/repo"]}' --mode accept-edits -i '/ct-exec T0992'`)
    expect(pwsh?.agyTrust).toBe('cwd')
    expect(pwsh?.prompt).toBe('/ct-exec T0992')

    const posix = await build({ ...SKILL, shellFamily: 'posix', cwd: POSIX_CWD })
    expect(posix?.command).toBe(`agy --settings '{"trustedWorkspaces":["/home/u/repo"]}' --mode accept-edits -i '/ct-exec T0992'`)

    const cmd = await build({ ...SKILL, skill: 'ct-done', shellFamily: 'cmd', cwd: WIN_CWD })
    expect(cmd?.command).toBe(`agy --settings "{\\"trustedWorkspaces\\":[\\"D:/work/repo\\"]}" --mode accept-edits -i "/ct-done T0992"`)
  })

  it('the trust JSON has exactly one item, the spawn cwd with `/` separators; a quote in the path is escaped per shell', () => {
    expect(JSON.parse(agyTrustSettingsJson(WIN_CWD))).toEqual({ trustedWorkspaces: ['D:/work/repo'] })
    expect(Object.keys(JSON.parse(agyTrustSettingsJson(POSIX_CWD)))).toEqual(['trustedWorkspaces'])
    expect(agyTrustArg("/tmp/it's", '', 'posix').arg).toBe(`--settings '{"trustedWorkspaces":["/tmp/it'\\''s"]}'`)
    expect(agyTrustArg("C:\\it's", '', 'pwsh').arg).toBe(`--settings '{"trustedWorkspaces":["C:/it''s"]}'`)
  })

  it('custom args with --settings / --settings=… → no BAT trust arg, skipped(user-settings-arg)', async () => {
    for (const args of ['--settings my.json', '--settings={"a":1}', '--mode plan "--settings" x', "--x '--settings=y'"]) {
      expect(userArgsSetAgySettings(args)).toBe(true)
      const { build } = builder({ agentCustomArgs: { 'antigravity-cli': args } })
      const built = await build({ ...SKILL, shellFamily: 'posix', cwd: POSIX_CWD })
      expect(built?.agyTrust).toBe('skipped(user-settings-arg)')
      expect(built?.command).toBe(`agy ${args} -i '/ct-exec T0992'`)
    }
    for (const args of ['--settingsx', '--my-settings a', '', '--mode plan']) expect(userArgsSetAgySettings(args)).toBe(false)
  })

  it('no --name, no BAT MCP args, no --dangerously-skip-permissions (yolo comes only from the custom args)', async () => {
    const { build, mcpRequests } = builder()
    const built = await build({ ...SKILL, shellFamily: 'posix', cwd: POSIX_CWD, customEnv: { CT_MODE: 'yolo' } })
    expect(built?.command).toBe(`agy --settings '{"trustedWorkspaces":["/home/u/repo"]}' -i '/ct-exec T0992'`)
    expect(built?.command).not.toMatch(/--name|--mcp-config|mcp_servers|--dangerously-skip-permissions/)
    expect(mcpRequests).toEqual([{ agentId: 'antigravity-cli', result: { injected: false, reason: 'not a claude / codex tab' } }])
    const yolo = builder({ agentCustomArgs: { 'antigravity-cli': '--dangerously-skip-permissions' } })
    expect((await yolo.build({ ...SKILL, shellFamily: 'posix', cwd: POSIX_CWD }))?.command)
      .toBe(`agy --settings '{"trustedWorkspaces":["/home/u/repo"]}' --dangerously-skip-permissions -i '/ct-exec T0992'`)
  })

  it('--agent antigravity / agy / default (workspace default agent) resolve to it; workspace args win', async () => {
    const { build } = builder({ agentCustomArgs: { 'antigravity-cli': '--mode plan' } }, { defaultAgent: 'antigravity-cli', agentCustomArgs: { 'antigravity-cli': '--sandbox' } })
    for (const agent of ['antigravity-cli', 'default']) {
      const built = await build({ ...SKILL, agent, shellFamily: 'posix', cwd: POSIX_CWD })
      expect(built?.agentId).toBe('antigravity-cli')
      expect(built?.command).toBe(`agy --settings '{"trustedWorkspaces":["/home/u/repo"]}' --sandbox -i '/ct-exec T0992'`)
    }
  })

  it('no cwd → no trust arg (skipped(no-cwd)); a raw --prompt uses -i too', async () => {
    const { build } = builder()
    expect(await build({ ...SKILL, shellFamily: 'posix' })).toMatchObject({ command: `agy -i '/ct-exec T0992'`, agyTrust: 'skipped(no-cwd)' })
    const raw = await build({ agent: 'antigravity-cli', prompt: 'hello there', shellFamily: 'pwsh', cwd: WIN_CWD })
    expect(raw?.command).toBe(`agy --settings '{"trustedWorkspaces":["D:/work/repo"]}' -i 'hello there'`)
  })

  it('agyCommandForCwd rebuilds the same command for another cwd', async () => {
    const { build } = builder({ agentCustomArgs: { 'antigravity-cli': '--sandbox' } })
    const built = await build({ ...SKILL, shellFamily: 'pwsh', cwd: WIN_CWD })
    expect(built?.agyCommandForCwd?.('D:\\w\\.bat-worktrees\\repo\\T0992\\sub')).toEqual({
      command: `agy --settings '{"trustedWorkspaces":["D:/w/.bat-worktrees/repo/T0992/sub"]}' --sandbox -i '/ct-exec T0992'`,
      trust: 'cwd',
    })
  })

  it('claude / codex: no agy fields, commands as before', async () => {
    const { build } = builder({ agentCustomArgs: { 'codex-cli': '--yolo' } })
    const codex = await build({ agent: 'codex-cli', skill: 'ct-exec', workorder: 'T0992', shellFamily: 'posix', cwd: POSIX_CWD })
    expect(codex?.command).not.toContain('--settings')
    expect(codex?.command).toMatch(/ --yolo '\$ct-exec T0992'$/)
    expect(codex).not.toHaveProperty('agyTrust')
    const claude = await build({ agent: 'claude-cli', skill: 'ct-exec', workorder: 'T0992', shellFamily: 'posix', cwd: POSIX_CWD })
    expect(claude?.command).toMatch(/ '\/ct-exec T0992'$/)
    expect(claude?.command).not.toContain(' -i ')
    expect(claude).not.toHaveProperty('agyCommandForCwd')
  })
})

// ── handlers: H-7 and the trust log ──

const RECORD: CtWorktreeRecord = {
  path: path.resolve('/w/.bat-worktrees/repo/T0992'),
  branch: 'ct/T0992',
  base: 'b'.repeat(40),
  mainCheckout: path.resolve('/w/repo'),
  workorder: 'T0992',
}

function setupHandlers(opts: { prepare?: () => Promise<CtWorktreePrepareResult>; agentArgs?: string; agent?: string; invokeHandler?: boolean } = {}) {
  const handlers = new Map<string, (ctx: unknown, ...args: unknown[]) => unknown>()
  const creates: Array<{ id: string; cwd: string }> = []
  const writes: string[] = []
  const logs: string[] = []
  const events: Array<{ event: string; payload: Record<string, unknown> }> = []
  const emitted: Array<Record<string, unknown>> = []
  const order: string[] = []
  const { build } = builder({ agentCustomArgs: { 'antigravity-cli': opts.agentArgs ?? '' } })
  const prepare = vi.fn(async () => {
    order.push('prepare')
    return opts.prepare ? opts.prepare() : { ok: true as const, record: RECORD, reused: false, createdBranch: true, cwd: path.join(RECORD.path, 'sub') }
  })
  const invokeHandler = vi.fn(async (_channel: string, args: unknown[]) => {
    const o = args[0] as { id: string; cwd: string; command: string }
    creates.push(o)
    writes.push(o.command)
    return true
  })
  registerTerminalCommandHandlers({
    registerHandler: (channel, handler) => { handlers.set(channel, handler as (ctx: unknown, ...args: unknown[]) => unknown) },
    ...(opts.invokeHandler ? { invokeHandler } : {}),
    getPtyManager: () => ({
      isAlive: () => false,
      create: (o: { id: string; cwd: string }) => { order.push('create'); creates.push(o); return true },
      write: (_id: string, data: string) => { writes.push(data) },
    }) as never,
    emit: (_channel, payload) => { emitted.push(payload as Record<string, unknown>) },
    readPersistedSettingsSync: () => null,
    buildAgentPromptCommand: async (o) => { order.push('build'); return build(o) },
    pickWhitelistedEnv: env => ({ ...(env ?? {}) }),
    mirrorToBatScripts: (event, payload) => { events.push({ event, payload }) },
    logger: { log: (...a: unknown[]) => { logs.push(a.map(String).join(' ')) }, warn: () => {} },
    setTimeout: (cb) => { cb(); return 0 },
    ctWorktree: { prepare } as unknown as CtWorktreeService,
  })
  const invoke = (channel: string, ...args: unknown[]) => Promise.resolve(handlers.get(channel)!({ windowId: null, connectionId: 'helper' }, ...args))
  return { invoke, creates, writes, logs, events, emitted, order, prepare, invokeHandler }
}

const DISPATCH = { id: 'worker-1', cwd: path.resolve('/w/repo/sub'), shell: '/bin/sh', agent: 'antigravity-cli', skill: 'ct-exec', workorder: 'T0992', customEnv: { MSYS_NO_PATHCONV: '1' } }
const trustJson = (cwd: string) => `'{"trustedWorkspaces":["${cwd.replace(/\\/g, '/')}"]}'`

describe('H-7: worktree dispatch trusts the prepared cwd', () => {
  it('the command written to the PTY names the worktree cwd (built after prepare), logged once', async () => {
    const h = setupHandlers()
    await h.invoke('terminal:create-agent-command', { ...DISPATCH, isolation: 'worktree' })
    const wtCwd = path.join(RECORD.path, 'sub')
    expect(h.creates[0].cwd).toBe(wtCwd)
    expect(h.writes).toEqual([`agy --settings ${trustJson(wtCwd)} -i '/ct-exec T0992'\r`])
    expect(h.order).toEqual(['build', 'prepare', 'create'])
    const trustLogs = h.logs.filter(l => l.includes('agy trust'))
    expect(trustLogs).toEqual([`[agent-command] agy trust id=worker-1 trusted=cwd cwd=${wtCwd}`])
    expect(h.events.filter(e => e.event === 'agy-trust').map(e => e.payload.trusted)).toEqual(['cwd'])
    expect(h.emitted.find(p => p.id === 'worker-1')?.command).toBe(`agy --settings ${trustJson(wtCwd)} -i '/ct-exec T0992'`)
  })

  it('a failing prepare → WORKTREE_FAILED (exit 7 in the helper), nothing created, no trust log', async () => {
    const h = setupHandlers({ prepare: async () => ({ ok: false, error: 'not a git repository' }) })
    expect(await h.invoke('terminal:create-agent-command', { ...DISPATCH, isolation: 'worktree' })).toEqual({ ok: false, code: 'WORKTREE_FAILED', error: 'not a git repository' })
    expect(h.creates).toHaveLength(0)
    expect(h.logs.some(l => l.includes('agy trust'))).toBe(false)
  })

  it('isolated + custom --settings → skipped(user-settings-arg), no trust arg', async () => {
    const h = setupHandlers({ agentArgs: '--settings my.json' })
    await h.invoke('terminal:create-agent-command', { ...DISPATCH, isolation: 'worktree' })
    expect(h.writes).toEqual([`agy --settings my.json -i '/ct-exec T0992'\r`])
    expect(h.logs.filter(l => l.includes('agy trust'))).toEqual(['[agent-command] agy trust id=worker-1 trusted=skipped(user-settings-arg)'])
  })

  it('not isolated: trusts the request cwd, through invokeHandler as before', async () => {
    const h = setupHandlers({ invokeHandler: true })
    await h.invoke('terminal:create-agent-command', DISPATCH)
    expect(h.prepare).not.toHaveBeenCalled()
    expect(h.invokeHandler).toHaveBeenCalledTimes(1)
    expect(h.writes).toEqual([`agy --settings ${trustJson(DISPATCH.cwd)} -i '/ct-exec T0992'`])
    expect(h.logs.filter(l => l.includes('agy trust'))).toHaveLength(1)
  })

  it('a claude Worker logs no agy trust and its command is not rebuilt', async () => {
    const h = setupHandlers()
    await h.invoke('terminal:create-agent-command', { ...DISPATCH, agent: 'claude-cli', isolation: 'worktree' })
    expect(h.writes[0]).not.toContain('--settings')
    expect(h.logs.some(l => l.includes('agy trust'))).toBe(false)
  })
})

// ── H-9 ──

describe('H-9: ct-config, install detection, panel dispatch', () => {
  let home: string
  beforeEach(() => { home = mkdtempSync(path.join(tmpdir(), 't0992-')) })
  afterEach(() => { rmSync(home, { recursive: true, force: true }) })

  it('(a) agy\'s tower-config.md is the last default candidate; earlier ones unchanged', () => {
    const before = ctConfigCandidates(home, {})
    expect(before.defaults[before.defaults.length - 1]).toBe(path.join(home, '.gemini', 'config', 'skills', 'control-tower', 'references', 'tower-config.md'))
    expect(before.defaults.slice(0, 2)).toEqual([
      path.join(home, '.claude', 'skills', 'control-tower', 'references', 'tower-config.md'),
      path.join(home, '.codex', 'skills', 'control-tower', 'references', 'tower-config.md'),
    ])
  })

  it('(b) detectCtInstalls().antigravity = the manual install under ~/.gemini/config/skills only', async () => {
    expect((await detectCtInstalls({ homeDir: home, env: {} })).antigravity).toEqual({ manual: null })
    const dir = path.join(home, '.gemini', 'config', 'skills', 'control-tower')
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, 'SKILL.md'), '<!-- control-tower-version: 6.5.0-pre.1 -->\n')
    const installs = await detectCtInstalls({ homeDir: home, env: {} })
    expect(installs.antigravity).toEqual({ manual: { version: '6.5.0-pre.1' } })
    expect(installs.claude).toEqual({ manual: null, plugin: null })
    expect(installs.codex).toEqual({ manual: null, plugin: null })
    // ~/.agents/skills stays Codex's
    rmSync(path.join(home, '.gemini'), { recursive: true })
    const agents = path.join(home, '.agents', 'skills', 'ct-exec')
    mkdirSync(agents, { recursive: true })
    writeFileSync(path.join(agents, 'SKILL.md'), 'x')
    const again = await detectCtInstalls({ homeDir: home, env: {} })
    expect(again.antigravity).toEqual({ manual: null })
    expect(again.codex.manual).not.toBeNull()
  })

  it('(c) panel: an agy workspace sends agy --settings … -i …, quoted for the host shell; claude / codex unchanged', async () => {
    expect(resolveControlTowerAgentRuntime('antigravity-cli')).toEqual({ command: 'agy', prefix: '/', argsPresetId: 'antigravity-cli' })
    expect(resolveControlTowerAgentRuntime('codex-cli').command).toBe('codex')
    expect(resolveControlTowerAgentRuntime('claude-cli').command).toBe('claude')
    expect(resolveControlTowerAgentRuntime(undefined).command).toBe('claude')
    const log = vi.fn()
    const resolvePrompt = vi.fn(async () => ({ ok: true as const, prompt: '/ct-exec T0992', quotedPrompt: "'/ct-exec T0992'", shellFamily: 'pwsh' as const }))
    const agy = resolveControlTowerAgentRuntime('antigravity-cli')
    expect(await resolveControlTowerWorkOrderCommand(agy, 'exec', ' T0992 ', '--sandbox', undefined, { resolvePrompt, log }, WIN_CWD))
      .toBe(`agy --settings '{"trustedWorkspaces":["D:/work/repo"]}' --sandbox -i '/ct-exec T0992'`)
    expect(resolvePrompt).toHaveBeenCalledWith({ agent: 'antigravity-cli', skill: 'ct-exec', workorder: 'T0992' })
    expect(log).toHaveBeenCalledWith('[ct-launch] agy trust trusted=cwd shell=pwsh')
    // the host cannot answer → posix quoting, still the H-6 shape
    expect(await resolveControlTowerWorkOrderCommand(agy, 'done', 'T0992', '--settings x.json', undefined, {}, POSIX_CWD))
      .toBe(`agy --settings x.json -i '/ct-done T0992'`)
    // claude stays as before (no host call)
    const claude = resolveControlTowerAgentRuntime('claude-cli')
    expect(await resolveControlTowerWorkOrderCommand(claude, 'exec', 'T0992', '', undefined, { resolvePrompt }, WIN_CWD)).toBe('claude "/ct-exec T0992"')
  })

  it('buildAgyPromptCommand trims the base and the args', () => {
    expect(buildAgyPromptCommand({ baseCommand: ' agy ', cwd: POSIX_CWD, extraArgs: '  ', prompt: '/ct-exec T1', shellFamily: 'posix' }))
      .toEqual({ command: `agy --settings '{"trustedWorkspaces":["/home/u/repo"]}' -i '/ct-exec T1'`, trust: 'cwd' })
  })
})
