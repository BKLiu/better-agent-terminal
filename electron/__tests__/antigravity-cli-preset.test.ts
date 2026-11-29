// PLAN-071 P1 / T0986 — the Antigravity CLI (`agy`) preset in main: the registry definition, the
// launch flags (only flags agy 1.5.20 has; agy exits 2 on any other), the `--agent` shorthands,
// and gemini-cli left as it was.

import * as fs from 'fs'
import * as path from 'path'
import { describe, expect, it } from 'vitest'

import { agentRegistry, ANTIGRAVITY_MODES } from '../agent-runtime/agent-registry'
import { normalizeAgentAlias } from '../terminal-command-handlers'

/** The flags `agy --help` (1.5.20) lists that the launch options may produce. */
const AGY_FLAGS = new Set(['--mode', '--sandbox', '--dangerously-skip-permissions', ...ANTIGRAVITY_MODES])

describe('antigravity-cli definition (T0986)', () => {
  it('is a terminal-driven agent named Antigravity CLI that runs `agy`', () => {
    const def = agentRegistry.getDefinition('antigravity-cli')
    expect(def).toMatchObject({
      id: 'antigravity-cli',
      name: 'Antigravity CLI',
      providerMode: 'terminal-driven',
      defaultCommand: 'agy',
      supportsResume: false,
    })
    expect(def?.defaultArgs).toBeUndefined()
    expect(def?.debug).toBeUndefined()
  })

  it('is listed right after gemini-cli (the order of the + menu)', () => {
    const ids = agentRegistry.getAllDefinitions().map(d => d.id)
    expect(ids.indexOf('antigravity-cli')).toBe(ids.indexOf('gemini-cli') + 1)
  })

  it('has exactly the launch options mode / sandbox / yolo', () => {
    const opts = agentRegistry.getDefinition('antigravity-cli')?.launchOptions ?? []
    expect(opts.map(o => o.key)).toEqual(['mode', 'sandbox', 'yolo'])
    expect(opts[0].options?.map(o => o.value).sort()).toEqual([...ANTIGRAVITY_MODES].sort())
    expect(opts[0].defaultValue).toBe('auto')
    expect(opts[1].defaultValue).toBe(false)
    expect(opts[2].defaultValue).toBe(false)
    expect(ANTIGRAVITY_MODES).toEqual(['accept-edits', 'auto', 'plan'])
  })
})

describe('buildLaunchCommand — antigravity-cli (T0986)', () => {
  it('no options → plain `agy` (what every BAT launch path uses today)', () => {
    expect(agentRegistry.buildLaunchCommand('antigravity-cli')).toBe('agy')
    expect(agentRegistry.buildLaunchCommand('antigravity-cli', undefined, '--model x')).toBe('agy')
  })

  it('maps the options to agy flags only', () => {
    expect(agentRegistry.buildLaunchCommand('antigravity-cli', { yolo: true })).toBe('agy --dangerously-skip-permissions')
    expect(agentRegistry.buildLaunchCommand('antigravity-cli', { sandbox: true })).toBe('agy --sandbox')
    expect(agentRegistry.buildLaunchCommand('antigravity-cli', { mode: 'plan' })).toBe('agy --mode plan')
    expect(agentRegistry.buildLaunchCommand('antigravity-cli', { mode: 'accept-edits', sandbox: 'true', yolo: 'true' }))
      .toBe('agy --mode accept-edits --sandbox --dangerously-skip-permissions')
    expect(agentRegistry.buildLaunchCommand('antigravity-cli', { mode: 'auto', sandbox: false, yolo: false })).toBe('agy --mode auto')
  })

  it('never passes a mode agy does not have, nor gemini / codex flags', () => {
    expect(agentRegistry.buildLaunchCommand('antigravity-cli', { mode: 'yolo' })).toBe('agy')
    expect(agentRegistry.buildLaunchCommand('antigravity-cli', { mode: 'auto; rm -rf /' })).toBe('agy')
    expect(agentRegistry.buildLaunchCommand('antigravity-cli', { 'approval-mode': 'full-auto' })).toBe('agy')
    const all = agentRegistry.buildLaunchCommand('antigravity-cli', { mode: 'plan', sandbox: true, yolo: true })!
    for (const word of all.split(' ').slice(1)) expect(AGY_FLAGS.has(word), word).toBe(true)
    expect(all).not.toMatch(/--yolo|--name|--full-auto/)
  })

  it('gemini-cli is unchanged (still `gemini`, its own --sandbox / --yolo)', () => {
    expect(agentRegistry.getDefinition('gemini-cli')?.defaultCommand).toBe('gemini')
    expect(agentRegistry.buildLaunchCommand('gemini-cli')).toBe('gemini')
    expect(agentRegistry.buildLaunchCommand('gemini-cli', { sandbox: true, yolo: true })).toBe('gemini --sandbox --yolo')
  })
})

describe('--agent shorthands for antigravity-cli (T0986)', () => {
  it('agy / antigravity → antigravity-cli; the id itself is kept', () => {
    expect(normalizeAgentAlias('agy')).toBe('antigravity-cli')
    expect(normalizeAgentAlias('AGY')).toBe('antigravity-cli')
    expect(normalizeAgentAlias(' agy ')).toBe('antigravity-cli')
    expect(normalizeAgentAlias('antigravity')).toBe('antigravity-cli')
    expect(normalizeAgentAlias('Antigravity')).toBe('antigravity-cli')
    expect(normalizeAgentAlias('antigravity-cli')).toBe('antigravity-cli')
  })

  it('maps only when the registry knows antigravity-cli; other shorthands unchanged', () => {
    const known = new Set(['claude-cli', 'codex-cli', 'gemini-cli'])
    expect(normalizeAgentAlias('agy', id => known.has(id))).toBe('agy')
    expect(normalizeAgentAlias('antigravity', id => known.has(id))).toBe('antigravity')
    expect(normalizeAgentAlias('gemini')).toBe('gemini-cli')
    expect(normalizeAgentAlias('codex')).toBe('codex-cli')
    expect(normalizeAgentAlias('agy-x')).toBe('agy-x')
  })
})

describe('antigravity-cli stays out of the claude / codex launch paths (T0986 scope)', () => {
  it('electron/bat-mcp-launch.ts and the resume builders do not name it (P2)', () => {
    const src = (file: string) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
    expect(src('bat-mcp-launch.ts')).not.toMatch(/antigravity/)
    // PLAN-071 P2 / T0988 (scope ⑦): an interrupted agy tab resumes (`--conversation=<id>` / `-c`)
    expect(src('interrupted-agents.ts')).toMatch(/agyResumeArgs/)
  })
})
