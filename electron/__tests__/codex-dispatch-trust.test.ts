// @vitest-environment node
/**
 * BUG-257 / T1038 (U-124: A, D666): a codex CT Worker dispatch trusts its spawn cwd on the command line, so
 * the Worker does not stop at codex's "Trust this folder?" screen (codex writes no OSC 7501 there).
 *
 *   - `-c projects={'<cwd>'={trust_level='trusted'}}`: inline table (never the dotted key), TOML literal
 *     strings (no `"`), a Windows path with `\`; after BAT's `-c`, before the custom args
 *   - custom args with `projects` → none (`skipped(user-projects-arg)`); no cwd → none; resume → none;
 *     claude / agy unchanged
 *   - worktree dispatch: built again for the prepared cwd (as agy's H-7), the decision logged once
 *   - the quoted argument reaches the program intact through bash / pwsh 7 / PowerShell 5.1 / cmd
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import * as path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('terminal-command-handlers must not import electron')
})

import { logger } from '../logger'
import { agentRegistry } from '../agent-runtime/agent-registry'
import { tomlString } from '../bat-mcp-launch'
import type { CtWorktreePrepareResult, CtWorktreeRecord, CtWorktreeService } from '../ct-worktree'
import {
  CODEX_DISPATCH_NO_UPDATE_CHECK,
  createAgentPromptCommandBuilder,
  registerTerminalCommandHandlers,
  type AgentCommandSettings,
  type AgentPromptCommandOptions,
} from '../terminal-command-handlers'
import {
  buildCodexPromptCommand,
  codexTomlString,
  codexTrustArg,
  codexTrustOverride,
  codexTrustPath,
  userArgsSetCodexProjects,
} from '../../src/lib/codex-dispatch-trust'
import { quoteArgForShell } from '../../src/utils/shell-quote'

beforeEach(() => {
  vi.spyOn(logger, 'log').mockImplementation(() => {})
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
})
afterEach(() => { vi.restoreAllMocks() })

const WIN_CWD = 'D:\\work\\.bat-worktrees\\repo\\T1038'
const POSIX_CWD = '/home/u/.bat-worktrees/repo/T1038'

describe('the trust override (pure)', () => {
  it('inline table, TOML literal strings, no double quote', () => {
    expect(codexTrustOverride(WIN_CWD)).toBe(`projects={'D:\\work\\.bat-worktrees\\repo\\T1038'={trust_level='trusted'}}`)
    expect(codexTrustOverride(POSIX_CWD)).toBe(`projects={'/home/u/.bat-worktrees/repo/T1038'={trust_level='trusted'}}`)
    expect(codexTrustOverride(WIN_CWD)).not.toContain('"')
    // never the dotted key form (codex splits keys on every `.`)
    expect(codexTrustOverride(WIN_CWD)).not.toMatch(/^projects\./)
  })

  it('a Windows drive / UNC path is passed with `\\` (codex does not match `/` there); POSIX paths unchanged', () => {
    expect(codexTrustPath('C:/Users/u/repo')).toBe('C:\\Users\\u\\repo')
    expect(codexTrustPath('c:\\Users/u\\repo')).toBe('c:\\Users\\u\\repo')
    expect(codexTrustPath('//server/share/repo')).toBe('\\\\server\\share\\repo')
    expect(codexTrustPath('/home/u/repo')).toBe('/home/u/repo')
    expect(codexTrustPath('relative/dir')).toBe('relative/dir')
  })

  it('codexTomlString = tomlString of BAT MCP (literal; `\'` / control characters → basic string)', () => {
    for (const value of ['C:\\a b\\c', "/tmp/it's", 'x\ty', '/plain', 'a"b']) {
      expect(codexTomlString(value), value).toBe(tomlString(value))
    }
    expect(codexTrustOverride("/tmp/it's")).toBe(`projects={"/tmp/it's"={trust_level='trusted'}}`)
  })

  it('custom args that set `projects` (dotted, inline, --config=) → BAT adds nothing', () => {
    expect(userArgsSetCodexProjects('-c projects.foo.trust_level=trusted')).toBe(true)
    expect(userArgsSetCodexProjects("-c 'projects={a={trust_level=\"trusted\"}}'")).toBe(true)
    expect(userArgsSetCodexProjects('--config=projects.x.trust_level=untrusted')).toBe(true)
    expect(userArgsSetCodexProjects('--yolo')).toBe(false)
    expect(userArgsSetCodexProjects('--cd myprojects')).toBe(false)
    expect(userArgsSetCodexProjects(undefined)).toBe(false)
    expect(codexTrustArg(WIN_CWD, '-c projects.x.trust_level=untrusted', 'pwsh')).toEqual({ arg: null, decision: 'skipped(user-projects-arg)' })
  })

  it('no cwd → none; quoting per shell family', () => {
    expect(codexTrustArg(undefined, '', 'posix')).toEqual({ arg: null, decision: 'skipped(no-cwd)' })
    expect(codexTrustArg('  ', '', 'posix')).toEqual({ arg: null, decision: 'skipped(no-cwd)' })
    expect(codexTrustArg(POSIX_CWD, '', 'posix').arg).toBe(`-c 'projects={'\\''/home/u/.bat-worktrees/repo/T1038'\\''={trust_level='\\''trusted'\\''}}'`)
    expect(codexTrustArg(WIN_CWD, '', 'pwsh').arg).toBe(`-c 'projects={''D:\\work\\.bat-worktrees\\repo\\T1038''={trust_level=''trusted''}}'`)
    expect(codexTrustArg(WIN_CWD, '', 'cmd').arg).toBe(`-c "projects={'D:\\work\\.bat-worktrees\\repo\\T1038'={trust_level='trusted'}}"`)
  })

  it('command order: launch → trust → custom args → prompt', () => {
    expect(buildCodexPromptCommand({ launch: 'codex -c x=1', cwd: POSIX_CWD, extraArgs: '  --yolo ', prompt: '$ct-exec T1038', shellFamily: 'posix' })).toEqual({
      command: `codex -c x=1 ${codexTrustArg(POSIX_CWD, '', 'posix').arg} --yolo '$ct-exec T1038'`,
      trust: 'cwd',
    })
    expect(buildCodexPromptCommand({ launch: 'codex', cwd: null, extraArgs: '', prompt: 'p', shellFamily: 'posix' })).toEqual({ command: 'codex p', trust: 'skipped(no-cwd)' })
  })
})

function builder(settings: AgentCommandSettings | null = null) {
  return createAgentPromptCommandBuilder({
    readSettings: () => settings,
    resolveWorkspaceAgentSettings: async () => null,
    ensureElevationApplied: async () => {},
    buildLaunchCommand: (agentId, extraArgs) => agentRegistry.buildLaunchCommand(agentId, undefined, extraArgs),
    resolveClaudeBaseCommand: async () => 'claude',
    batMcpLaunchArgs: () => ({ injected: false, reason: 'turned off in Settings' }),
    claudeNameSupport: async () => ({ inject: false, reason: 'version-unknown' }),
    codexWritesOsc: async () => false,
    agyWritesOsc: async () => false,
    recordBlockedDetection: () => {},
    codexSkillName: async (skill) => ({ name: skill, reason: 'manual' }),
    logger: { warn: vi.fn() },
  })
}

const CODEX: AgentPromptCommandOptions = { agent: 'codex-cli', skill: 'ct-exec', workorder: 'T1038', terminalId: 'w-1', shellFamily: 'posix', cwd: POSIX_CWD }

describe('the codex dispatch command (createAgentPromptCommandBuilder)', () => {
  it('the trust -c sits after check_for_update_on_startup, before the custom args; the rest is unchanged', async () => {
    const build = builder({ agentCustomArgs: { 'codex-cli': '--model gpt' } })
    const built = await build(CODEX)
    expect(built?.command).toBe(`codex -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} ${codexTrustArg(POSIX_CWD, '', 'posix').arg} --model gpt '$ct-exec T1038'`)
    expect(built?.codexTrust).toBe('cwd')
    // without a cwd: exactly the pre-T1038 command
    const noCwd = await build({ ...CODEX, cwd: undefined })
    expect(noCwd?.command).toBe(`codex -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} --model gpt '$ct-exec T1038'`)
    expect(noCwd?.codexTrust).toBe('skipped(no-cwd)')
  })

  it('pwsh / cmd quoting; a raw prompt dispatch and codex-agent are trusted too', async () => {
    const build = builder()
    expect((await build({ ...CODEX, shellFamily: 'pwsh', cwd: WIN_CWD }))?.command)
      .toBe(`codex -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} -c 'projects={''D:\\work\\.bat-worktrees\\repo\\T1038''={trust_level=''trusted''}}' '$ct-exec T1038'`)
    expect((await build({ agent: 'codex-agent', prompt: '/ct-done T1038', shellFamily: 'cmd', cwd: WIN_CWD }))?.command)
      .toBe(`codex -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} -c "projects={'D:\\work\\.bat-worktrees\\repo\\T1038'={trust_level='trusted'}}" "$ct-done T1038"`)
  })

  it('custom args with `projects` → no trust -c (skipped(user-projects-arg))', async () => {
    const built = await builder({ agentCustomArgs: { 'codex-cli': '-c projects.x.trust_level=untrusted' } })(CODEX)
    expect(built?.command).toBe(`codex -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} -c projects.x.trust_level=untrusted '$ct-exec T1038'`)
    expect(built?.codexTrust).toBe('skipped(user-projects-arg)')
  })

  it('a resume build gets no trust -c; claude / agy have no codex fields', async () => {
    const build = builder()
    const resume = await build({ agent: 'codex-cli', resume: { sessionId: null }, shellFamily: 'posix', cwd: POSIX_CWD })
    expect(resume?.command).toBe(`codex -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} resume`)
    expect(resume).not.toHaveProperty('codexTrust')
    const claude = await build({ ...CODEX, agent: 'claude-cli' })
    expect(claude?.command).not.toContain('projects=')
    expect(claude).not.toHaveProperty('codexCommandForCwd')
    const agy = await build({ ...CODEX, agent: 'antigravity-cli' })
    expect(agy?.command).not.toContain('projects=')
    expect(agy).not.toHaveProperty('codexTrust')
  })

  it('codexCommandForCwd rebuilds the same command for another cwd', async () => {
    const built = await builder()({ ...CODEX, shellFamily: 'pwsh', cwd: 'D:\\work\\repo' })
    expect(built?.codexCommandForCwd?.(WIN_CWD)).toEqual({
      command: `codex -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} -c 'projects={''D:\\work\\.bat-worktrees\\repo\\T1038''={trust_level=''trusted''}}' '$ct-exec T1038'`,
      trust: 'cwd',
    })
  })
})

// ── handlers: worktree dispatch and the trust log ──

const RECORD: CtWorktreeRecord = {
  path: path.resolve('/w/.bat-worktrees/repo/T1038'),
  branch: 'ct/T1038',
  base: 'b'.repeat(40),
  mainCheckout: path.resolve('/w/repo'),
  workorder: 'T1038',
}

function setupHandlers(opts: { prepare?: () => Promise<CtWorktreePrepareResult>; invokeHandler?: boolean } = {}) {
  const handlers = new Map<string, (ctx: unknown, ...args: unknown[]) => unknown>()
  const creates: Array<{ id: string; cwd: string }> = []
  const writes: string[] = []
  const logs: string[] = []
  const events: Array<{ event: string; payload: Record<string, unknown> }> = []
  const build = builder()
  const prepare = vi.fn(async () => opts.prepare ? opts.prepare() : { ok: true as const, record: RECORD, reused: false, createdBranch: true, cwd: path.join(RECORD.path, 'sub') })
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
      create: (o: { id: string; cwd: string }) => { creates.push(o); return true },
      write: (_id: string, data: string) => { writes.push(data) },
    }) as never,
    emit: () => {},
    readPersistedSettingsSync: () => null,
    buildAgentPromptCommand: build,
    pickWhitelistedEnv: env => ({ ...(env ?? {}) }),
    mirrorToBatScripts: (event, payload) => { events.push({ event, payload }) },
    logger: { log: (...a: unknown[]) => { logs.push(a.map(String).join(' ')) }, warn: () => {} },
    setTimeout: (cb) => { cb(); return 0 },
    ctWorktree: { prepare } as unknown as CtWorktreeService,
  })
  const invoke = (channel: string, ...args: unknown[]) => Promise.resolve(handlers.get(channel)!({ windowId: null, connectionId: 'helper' }, ...args))
  return { invoke, creates, writes, logs, events, prepare, invokeHandler }
}

const DISPATCH = { id: 'worker-1', cwd: path.resolve('/w/repo/sub'), shell: '/bin/sh', agent: 'codex-cli', skill: 'ct-exec', workorder: 'T1038', customEnv: { MSYS_NO_PATHCONV: '1' } }
const launch = `codex -c ${CODEX_DISPATCH_NO_UPDATE_CHECK}`
const trustArg = (cwd: string) => `-c ${quoteArgForShell(codexTrustOverride(cwd), 'posix')}`

describe('worktree dispatch trusts the prepared cwd', () => {
  it('the command written to the PTY names the worktree cwd (built after prepare), logged once', async () => {
    const h = setupHandlers()
    await h.invoke('terminal:create-agent-command', { ...DISPATCH, isolation: 'worktree' })
    const wtCwd = path.join(RECORD.path, 'sub')
    expect(h.creates[0].cwd).toBe(wtCwd)
    expect(h.writes).toEqual([`${launch} ${trustArg(wtCwd)} '$ct-exec T1038'\r`])
    expect(h.logs.filter(l => l.includes('codex trust'))).toEqual([`[agent-command] codex trust id=worker-1 trusted=cwd cwd=${wtCwd}`])
    expect(h.events.filter(e => e.event === 'codex-trust').map(e => e.payload.trusted)).toEqual(['cwd'])
    expect(h.logs.some(l => l.includes('agy trust'))).toBe(false)
  })

  it('a failing prepare → WORKTREE_FAILED, nothing created, no trust log', async () => {
    const h = setupHandlers({ prepare: async () => ({ ok: false, error: 'not a git repository' }) })
    expect(await h.invoke('terminal:create-agent-command', { ...DISPATCH, isolation: 'worktree' })).toEqual({ ok: false, code: 'WORKTREE_FAILED', error: 'not a git repository' })
    expect(h.creates).toHaveLength(0)
    expect(h.logs.some(l => l.includes('codex trust'))).toBe(false)
  })

  it('not isolated: trusts the request cwd, through invokeHandler as before', async () => {
    const h = setupHandlers({ invokeHandler: true })
    await h.invoke('terminal:create-agent-command', DISPATCH)
    expect(h.prepare).not.toHaveBeenCalled()
    expect(h.writes).toEqual([`${launch} ${trustArg(DISPATCH.cwd)} '$ct-exec T1038'`])
    expect(h.logs.filter(l => l.includes('codex trust'))).toEqual([`[agent-command] codex trust id=worker-1 trusted=cwd cwd=${DISPATCH.cwd}`])
  })

  it('a claude Worker logs no codex trust', async () => {
    const h = setupHandlers()
    await h.invoke('terminal:create-agent-command', { ...DISPATCH, agent: 'claude-cli', isolation: 'worktree' })
    expect(h.writes[0]).not.toContain('projects=')
    expect(h.logs.some(l => l.includes('codex trust'))).toBe(false)
  })
})

// ── real shells: the quoted argument reaches the program intact ──

describe('the quoted -c value reaches the program intact (real shells, when installed)', () => {
  let dir = ''
  beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), 't1038-')) })
  afterEach(() => { rmSync(dir, { recursive: true, force: true }) })

  it('bash / pwsh 7 / PowerShell 5.1 / cmd', () => {
    const probe = path.join(dir, 'probe.cjs')
    writeFileSync(probe, 'process.stdout.write(JSON.stringify(process.argv.slice(2)))\n')
    const node = process.execPath
    const cwds = process.platform === 'win32'
      ? ['D:\\a b\\.bat-worktrees\\repo\\T1038', 'C:\\Users\\u\\repo']
      : ['/tmp/a b/.bat-worktrees/repo/T1038', '/home/u/repo']
    mkdirSync(path.join(dir, 'x'), { recursive: true })
    const shells: Array<{ name: string; family: 'posix' | 'pwsh' | 'cmd'; run: (command: string) => ReturnType<typeof spawnSync> }> = [
      { name: 'bash', family: 'posix', run: c => spawnSync('bash', ['-c', c], { encoding: 'utf8', timeout: 20_000, windowsHide: true }) },
      { name: 'pwsh', family: 'pwsh', run: c => spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', c], { encoding: 'utf8', timeout: 20_000, windowsHide: true }) },
    ]
    if (process.platform === 'win32') {
      shells.push(
        { name: 'powershell 5.1', family: 'pwsh', run: c => spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', c], { encoding: 'utf8', timeout: 20_000, windowsHide: true }) },
        { name: 'cmd', family: 'cmd', run: c => spawnSync('cmd.exe', ['/d', '/s', '/c', `"${c}"`], { encoding: 'utf8', timeout: 20_000, windowsHide: true, windowsVerbatimArguments: true }) },
      )
    }
    let ran = 0
    for (const shell of shells) {
      for (const cwd of cwds) {
        const exe = shell.family === 'posix' ? node.replace(/\\/g, '/') : node
        const invoke = shell.family === 'pwsh' ? `& ${quoteArgForShell(exe, 'pwsh')}` : quoteArgForShell(exe, shell.family)
        const command = `${invoke} ${quoteArgForShell(probe.replace(/\\/g, '/'), shell.family)} ${codexTrustArg(cwd, '', shell.family).arg}`
        const r = shell.run(command)
        if (r.error) break // shell not installed here
        ran++
        expect(r.status, `${shell.name}: ${r.stderr}`).toBe(0)
        expect(JSON.parse(String(r.stdout)), `${shell.name} ${cwd}`).toEqual(['-c', codexTrustOverride(cwd)])
      }
    }
    expect(ran).toBeGreaterThan(0)
  }, 120_000)
})
