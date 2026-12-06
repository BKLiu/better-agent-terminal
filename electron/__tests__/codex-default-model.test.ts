// @vitest-environment node
/**
 * T1060 (T1059 W1, D708): Settings "Codex default model" on the codex dispatch command line.
 *
 *   - empty / missing / invalid setting → every dispatch and resume command byte for byte as before
 *   - set → `codex <BAT MCP -c> -m <model> -c check_for_update_on_startup=false [-c projects trust] <custom args> <prompt>`
 *   - resume (`terminal:resume-interrupted-agent`) → no `-m`; custom args choosing the model → no `-m`
 *   - claude / agy / gemini unchanged; headless `readHeadlessTerminalSettings` passes the field through
 *   - source guards: `codexModelLaunchArg(` once in the renderer wrapper, once in the dispatch builder;
 *     `resumeCodexCliTab` passes `{ resume: true }`
 */
import * as fs from 'node:fs'
import * as path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('terminal-command-handlers must not import electron')
})

import { logger } from '../logger'
import { agentRegistry } from '../agent-runtime/agent-registry'
import type { BatMcpLaunchResult } from '../bat-mcp-launch'
import {
  CODEX_DISPATCH_NO_UPDATE_CHECK,
  createAgentPromptCommandBuilder,
  type AgentCommandSettings,
  type AgentPromptCommandOptions,
} from '../terminal-command-handlers'
import { readHeadlessTerminalSettings } from '../remote/headless-entry'
import { codexTrustArg } from '../../src/lib/codex-dispatch-trust'

const ROOT = path.resolve(__dirname, '..', '..')
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

beforeEach(() => {
  vi.spyOn(logger, 'log').mockImplementation(() => {})
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
})
afterEach(() => { vi.restoreAllMocks() })

const MCP_ARGS = "-c 'mcp_servers.bat.command=node'"
const CWD = '/home/u/repo'

function builder(settings: AgentCommandSettings | null, opts: { mcp?: boolean; log?: (...args: unknown[]) => void } = {}) {
  const mcp = (request: { agentId: string }): BatMcpLaunchResult => request.agentId === 'codex-cli' && opts.mcp
    ? { injected: true, kind: 'codex', args: MCP_ARGS, mcp: true, hooks: false }
    : { injected: false, reason: 'turned off in Settings' }
  return createAgentPromptCommandBuilder({
    readSettings: () => settings,
    resolveWorkspaceAgentSettings: async () => null,
    ensureElevationApplied: async () => {},
    buildLaunchCommand: (agentId, extraArgs) => agentRegistry.buildLaunchCommand(agentId, undefined, extraArgs),
    resolveClaudeBaseCommand: async () => 'claude',
    batMcpLaunchArgs: mcp,
    claudeNameSupport: async () => ({ inject: false, reason: 'version-unknown' }),
    codexWritesOsc: async () => false,
    agyWritesOsc: async () => false,
    recordBlockedDetection: () => {},
    codexSkillName: async (skill) => ({ name: skill, reason: 'manual' }),
    logger: { warn: vi.fn(), ...(opts.log ? { log: opts.log } : {}) },
  })
}

const CODEX: AgentPromptCommandOptions = { agent: 'codex-cli', skill: 'ct-exec', workorder: 'T1060', terminalId: 'w-1', shellFamily: 'posix', cwd: CWD }
const RESUME: AgentPromptCommandOptions = { agent: 'codex-cli', resume: { sessionId: null }, terminalId: 'w-2', shellFamily: 'posix' }

describe('empty setting: commands byte for byte as before', () => {
  it('missing / empty / blank / invalid / non-string → the same command as with no setting at all', async () => {
    const cases: Array<AgentPromptCommandOptions> = [
      CODEX,
      { ...CODEX, shellFamily: 'pwsh', cwd: 'D:\\work\\repo' },
      { ...CODEX, shellFamily: 'cmd', cwd: undefined },
      { agent: 'codex-agent', prompt: '/ct-done T1060', shellFamily: 'posix' },
      RESUME,
      { agent: 'claude-cli', skill: 'ct-exec', workorder: 'T1060', shellFamily: 'posix' },
      { agent: 'antigravity-cli', skill: 'ct-exec', workorder: 'T1060', shellFamily: 'posix', cwd: CWD },
      { agent: 'gemini-cli', prompt: 'hi', shellFamily: 'posix' },
    ]
    const custom = { 'codex-cli': '--yolo', 'claude-cli': '--dangerously-skip-permissions' }
    for (const mcp of [false, true]) {
      for (const opts of cases) {
        const baseline = await builder({ agentCustomArgs: custom }, { mcp })(opts)
        expect(baseline, JSON.stringify(opts)).not.toBeNull()
        for (const codexDefaultModel of [undefined, '', '   ', 'bad model', 'a/b', '-m', 42, null, 'x'.repeat(129)]) {
          const built = await builder({ agentCustomArgs: custom, codexDefaultModel }, { mcp })(opts)
          expect(built?.command, `${JSON.stringify(opts)} ${String(codexDefaultModel)}`).toBe(baseline?.command)
        }
      }
    }
  })

  it('the pre-T1060 dispatch command (literal)', async () => {
    const built = await builder({ agentCustomArgs: { 'codex-cli': '--yolo' } }, { mcp: true })(CODEX)
    expect(built?.command).toBe(`codex ${MCP_ARGS} -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} ${codexTrustArg(CWD, '', 'posix').arg} --yolo '$ct-exec T1060'`)
  })
})

describe('a model set', () => {
  it('-m after the BAT MCP args, before check_for_update_on_startup / the trust / the custom args / the prompt', async () => {
    const built = await builder({ agentCustomArgs: { 'codex-cli': '--yolo' }, codexDefaultModel: ' gpt-5.4 ' }, { mcp: true })(CODEX)
    expect(built?.command).toBe(`codex ${MCP_ARGS} -m gpt-5.4 -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} ${codexTrustArg(CWD, '', 'posix').arg} --yolo '$ct-exec T1060'`)
  })

  it('no MCP args (turned off): right after `codex`; a worktree cwd rebuild keeps it', async () => {
    const built = await builder({ codexDefaultModel: 'gpt-oss:20b' })(CODEX)
    expect(built?.command).toBe(`codex -m gpt-oss:20b -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} ${codexTrustArg(CWD, '', 'posix').arg} '$ct-exec T1060'`)
    expect(built?.codexCommandForCwd?.('/wt/T1060').command).toBe(`codex -m gpt-oss:20b -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} ${codexTrustArg('/wt/T1060', '', 'posix').arg} '$ct-exec T1060'`)
  })

  it('case kept (never lower-cased); pwsh / cmd need no quotes for a model id', async () => {
    for (const shellFamily of ['pwsh', 'cmd', 'posix'] as const) {
      const built = await builder({ codexDefaultModel: 'GPT-5.4-Codex' })({ ...CODEX, shellFamily, cwd: undefined })
      expect(built?.command).toBe(`codex -m GPT-5.4-Codex -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} ${shellFamily === 'posix' ? "'$ct-exec T1060'" : shellFamily === 'pwsh' ? "'$ct-exec T1060'" : '"$ct-exec T1060"'}`)
    }
  })

  it('codex-agent (resolved to codex-cli) gets it too; claude / agy / gemini never do', async () => {
    const settings: AgentCommandSettings = { codexDefaultModel: 'gpt-5.4' }
    expect((await builder(settings)({ agent: 'codex-agent', prompt: 'p', shellFamily: 'posix' }))?.command).toBe(`codex -m gpt-5.4 -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} p`)
    for (const opts of [
      { agent: 'claude-cli', skill: 'ct-exec', workorder: 'T1060', shellFamily: 'posix' as const },
      { agent: 'antigravity-cli', skill: 'ct-exec', workorder: 'T1060', shellFamily: 'posix' as const, cwd: CWD },
      { agent: 'gemini-cli', prompt: 'hi', shellFamily: 'posix' as const },
    ]) {
      expect((await builder(settings)(opts))?.command, opts.agent).toBe((await builder(null)(opts))?.command)
    }
  })

  it('resume → no -m (the resumed session keeps its model)', async () => {
    const built = await builder({ codexDefaultModel: 'gpt-5.4' }, { mcp: true })(RESUME)
    expect(built?.command).toBe(`codex ${MCP_ARGS} -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} resume`)
    expect(built?.command).not.toContain('-m ')
  })

  it('custom args that choose the model / a profile / --oss → no -m (theirs win)', async () => {
    for (const args of ['-m o3', '--model o3', '--model=o3', '-mo3', "-c model='o3'", '-c model=o3', '--config=model=o3', '-p work', '--profile work', '--profile=work', '--oss']) {
      const built = await builder({ codexDefaultModel: 'gpt-5.4', agentCustomArgs: { 'codex-cli': args } })({ ...CODEX, cwd: undefined })
      expect(built?.command, args).toBe(`codex -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} ${args} '$ct-exec T1060'`)
    }
    // not mistaken for a model choice
    for (const args of ['-c model_reasoning_effort=high', '-c model_provider=openai', '--yolo']) {
      const built = await builder({ codexDefaultModel: 'gpt-5.4', agentCustomArgs: { 'codex-cli': args } })({ ...CODEX, cwd: undefined })
      expect(built?.command, args).toBe(`codex -m gpt-5.4 -c ${CODEX_DISPATCH_NO_UPDATE_CHECK} ${args} '$ct-exec T1060'`)
    }
  })

  it('logs the decision once per build (model id only, no custom args)', async () => {
    const log = vi.fn()
    await builder({ codexDefaultModel: 'gpt-5.4', agentCustomArgs: { 'codex-cli': '--secret-ish' } }, { log })(CODEX)
    await builder({ codexDefaultModel: 'gpt-5.4' }, { log })(RESUME)
    await builder(null, { log })(CODEX)
    expect(log.mock.calls.map(c => c[0])).toEqual([
      '[agent-command] codex model dispatch decision=setting model=gpt-5.4',
      '[agent-command] codex model dispatch decision=skipped(resume) model=gpt-5.4',
      '[agent-command] codex model dispatch decision=none',
    ])
  })
})

describe('headless settings', () => {
  it('readHeadlessTerminalSettings passes codexDefaultModel through (checked later by codexModelLaunchArg)', () => {
    expect(readHeadlessTerminalSettings({ codexDefaultModel: 'gpt-5.4' }).codexDefaultModel).toBe('gpt-5.4')
    expect('codexDefaultModel' in readHeadlessTerminalSettings({ defaultAgent: 'codex-cli' })).toBe(false)
    expect(readHeadlessTerminalSettings({ codexDefaultModel: 7 }).codexDefaultModel).toBe(7)
  })
})

describe('source guards (T1060)', () => {
  it('codexModelLaunchArg is called once in the renderer wrapper and once inside the dispatch builder', () => {
    const renderer = read('src/lib/bat-mcp-launch.ts')
    expect(renderer.match(/codexModelLaunchArg\(/g)).toHaveLength(1)
    const handlers = read('electron/terminal-command-handlers.ts')
    expect(handlers.match(/codexModelLaunchArg\(/g)).toHaveLength(1)
    const builderStart = handlers.indexOf('export function createAgentPromptCommandBuilder')
    expect(builderStart).toBeGreaterThan(-1)
    expect(handlers.indexOf('codexModelLaunchArg(')).toBeGreaterThan(builderStart)
    // before the dispatch -c (check_for_update_on_startup)
    expect(handlers.indexOf('codexModelLaunchArg(')).toBeLessThan(handlers.indexOf('if (!userArgsSetCodexUpdateCheck(extraArgs))'))
  })

  it('resumeCodexCliTab passes { resume: true }; no other launch does', () => {
    const view = read('src/components/WorkspaceView.tsx')
    expect(view).toMatch(/const launchWithBatArgs = await withBatMcpLaunchArgs\(launchCmd, 'codex-cli', shell, extraArgs, terminalId, undefined, \{ resume: true \}\)/)
    expect(view.match(/\{ resume: true \}/g)).toHaveLength(1)
  })

  it('codex-model-args imports neither electron nor the DOM', () => {
    const source = read('src/lib/codex-model-args.ts')
    expect(source).not.toMatch(/from 'electron'|window\.|document\./)
  })
})
