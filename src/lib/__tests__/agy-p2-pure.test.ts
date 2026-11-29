/**
 * PLAN-071 P2 / T0988 (BAT ↔ CT contract H-1 / H-4 (a) / H-5, T0987): the pure parts.
 *
 *   - `agentKindOfPreset` / `agentSessionIdOf` (H-1): the preset table, claude = claudeSessionId,
 *     antigravity = the agy plugin's id, codex / null kind = null
 *   - OSC 7501 (H-4 (a)): `app=antigravity` `kind=permission` → permission, `kind=question` → question,
 *     other / no kind → input; 🔴 codex / claude stay `input` whatever their kind; unknown app still dropped
 *   - `agyOscEnv` (H-5): only the `antigravity-cli` preset on a Windows host
 *   - agy version: `>= 1.4.0` (a pre-release of 1.4.0 does not count)
 *   - `agyResumeArgs`: `--conversation=<id>` / `-c` / none for custom args that pick a conversation
 */
import { describe, expect, it } from 'vitest'
import { agentKindOfPreset, agentSessionIdOf, AGENT_KINDS } from '../agent-kind'
import { agyResumeArgs, userArgsSetAgyResume } from '../agy-resume-args'
import {
  AGY_OSC_MIN_VERSION,
  agyOscEnv,
  agyVersionOf,
  agyVersionWritesOsc,
  CodexStateScanner,
  lastProgramStatus,
  parseCodexOscPayload,
  parseProgramStatusPayload,
  PROGRAM_STATUS_APPS,
  scanCodexStates,
  scanProgramStatus,
} from '../codex-terminal-state'

const SID = '0f3c2a9e-6b1d-4c8e-9a7f-1d2e3f4a5b6c'
const osc = (payload: string) => `\x1b]7501;${payload}\x07`

describe('agentKindOfPreset (H-1)', () => {
  it('maps the presets of the contract table; anything else → null', () => {
    expect(AGENT_KINDS).toEqual(['claude', 'codex', 'antigravity'])
    for (const p of ['claude-cli', 'claude-cli-worktree', 'claude-code', 'claude-code-v2']) expect(agentKindOfPreset(p)).toBe('claude')
    for (const p of ['codex-cli', 'codex-agent', 'codex-agent-worktree']) expect(agentKindOfPreset(p)).toBe('codex')
    expect(agentKindOfPreset('antigravity-cli')).toBe('antigravity')
    for (const p of ['gemini-cli', 'none', '', undefined, null, 'antigravity', 'agy', 'codex']) expect(agentKindOfPreset(p)).toBeNull()
  })

  it('agentSessionId: claude = claudeSessionId (U-94: A), antigravity = the agy id, codex / null = null', () => {
    expect(agentSessionIdOf('claude', SID, 'x')).toBe(SID)
    expect(agentSessionIdOf('claude', null, SID)).toBeNull()
    expect(agentSessionIdOf('antigravity', 'claude-id', SID)).toBe(SID)
    expect(agentSessionIdOf('antigravity', SID, null)).toBeNull()
    expect(agentSessionIdOf('codex', SID, SID)).toBeNull()
    expect(agentSessionIdOf(null, SID, SID)).toBeNull()
  })
})

describe('OSC 7501 (H-4 (a)): agy kind → blockedReason', () => {
  it('antigravity is an accepted app', () => {
    expect(PROGRAM_STATUS_APPS).toEqual(['codex', 'claude-code', 'antigravity'])
  })

  it('agy: permission / question / other kind / no kind', () => {
    expect(parseProgramStatusPayload('state=blocked:kind=permission:app=antigravity:msg=aGk=')).toEqual({ state: 'blocked', blockedReason: 'permission' })
    expect(parseProgramStatusPayload('state=blocked:kind=question:app=antigravity')).toEqual({ state: 'blocked', blockedReason: 'question' })
    expect(parseProgramStatusPayload('state=blocked:kind=auth:app=antigravity')).toEqual({ state: 'blocked', blockedReason: 'input' })
    expect(parseProgramStatusPayload('state=blocked:app=antigravity')).toEqual({ state: 'blocked', blockedReason: 'input' })
    // the kind before or after app=
    expect(parseProgramStatusPayload('app=antigravity:state=blocked:kind=question')).toEqual({ state: 'blocked', blockedReason: 'question' })
    // a prototype key is not a kind of its own
    expect(parseProgramStatusPayload('state=blocked:kind=toString:app=antigravity')).toEqual({ state: 'blocked', blockedReason: 'input' })
  })

  it('agy: idle / working / done / error / clear as codex', () => {
    expect(parseProgramStatusPayload('state=idle:app=antigravity')).toEqual({ state: 'idle' })
    expect(parseProgramStatusPayload('state=working:app=antigravity')).toEqual({ state: 'working' })
    expect(parseProgramStatusPayload('state=done:app=antigravity:msg=eHl6')).toEqual({ state: 'idle' })
    expect(parseProgramStatusPayload('state=error:app=antigravity')).toEqual({ state: 'idle' })
    expect(parseProgramStatusPayload('state=clear')).toEqual({ state: 'clear' })
  })

  it('🔴 codex / claude: blocked is always input, whatever the kind (unchanged)', () => {
    for (const app of ['codex', 'claude-code']) {
      for (const kind of ['permission', 'question', 'auth']) {
        expect(parseProgramStatusPayload(`state=blocked:kind=${kind}:app=${app}`)).toEqual({ state: 'blocked', blockedReason: 'input' })
        expect(parseCodexOscPayload(`state=blocked:kind=${kind}:app=${app}`)).toBe('blocked')
      }
    }
    expect(parseProgramStatusPayload('state=blocked')).toEqual({ state: 'blocked', blockedReason: 'input' })
  })

  it('unknown app / sub-record / unknown state are still dropped', () => {
    expect(parseProgramStatusPayload('state=blocked:kind=question:app=gemini')).toBeNull()
    expect(parseProgramStatusPayload('state=working:app=antigravity:id=1')).toBeNull()
    expect(parseProgramStatusPayload('state=thinking:app=antigravity')).toBeNull()
  })

  it('the scan / scanner / replay carry the reason; `states` is unchanged', () => {
    const text = `x${osc('state=idle:app=antigravity')}${osc('state=blocked:kind=permission:app=antigravity')}y${osc('state=blocked:app=codex')}`
    expect(scanCodexStates(text)).toEqual({ states: ['idle', 'blocked', 'blocked'], probes: 0, tail: '' })
    expect(scanProgramStatus(text).events).toEqual([{ state: 'idle' }, { state: 'blocked', blockedReason: 'permission' }, { state: 'blocked', blockedReason: 'input' }])
    expect(lastProgramStatus(text)).toEqual({ state: 'blocked', blockedReason: 'input' })
    const scanner = new CodexStateScanner()
    const full = osc('state=blocked:kind=question:app=antigravity')
    expect(scanner.scan('a', full.slice(0, 20)).events).toEqual([])
    expect(scanner.scan('a', full.slice(20))).toEqual({ states: ['blocked'], events: [{ state: 'blocked', blockedReason: 'question' }], probes: 0 })
    expect(scanner.scan('b', 'plain')).toEqual({ states: [], events: [], probes: 0 })
    expect(scanner.feed('c', full)).toEqual(['blocked'])
  })
})

describe('agyOscEnv (H-5): Windows agy tabs only', () => {
  it('antigravity-cli on win32 → AGY_CLI_OSC7501=on; anything else → {}', () => {
    expect(agyOscEnv('antigravity-cli', 'win32')).toEqual({ AGY_CLI_OSC7501: 'on' })
    for (const platform of ['linux', 'darwin']) expect(agyOscEnv('antigravity-cli', platform)).toEqual({})
    for (const preset of ['claude-cli', 'codex-cli', 'gemini-cli', 'none', undefined]) expect(agyOscEnv(preset, 'win32')).toEqual({})
  })
})

describe('agy version (H-5): >= 1.4.0', () => {
  it('reads the first x.y.z', () => {
    expect(AGY_OSC_MIN_VERSION).toBe('1.4.0')
    expect(agyVersionOf('1.5.20\n')).toBe('1.5.20')
    expect(agyVersionOf('agy version 1.4.0-beta.2')).toBe('1.4.0-beta.2')
    expect(agyVersionOf('no version')).toBeNull()
  })

  it('1.4.0 and later write OSC 7501; older / a 1.4.0 pre-release do not; no version → null', () => {
    for (const v of ['1.4.0', '1.5.20', '1.10.0', '2.0.0', 'agy 1.4.1']) expect(agyVersionWritesOsc(v)).toBe(true)
    for (const v of ['1.3.9', '0.9.0', '1.4.0-rc.1']) expect(agyVersionWritesOsc(v)).toBe(false)
    expect(agyVersionWritesOsc('')).toBeNull()
  })
})

describe('agyResumeArgs', () => {
  it('a conversation id → --conversation=<id>; none → -c', () => {
    expect(agyResumeArgs(SID, '')).toEqual({ mode: 'session', arg: `--conversation=${SID}` })
    expect(agyResumeArgs(null, '--mode plan')).toEqual({ mode: 'continue', arg: '-c' })
    expect(agyResumeArgs('not-a-uuid', '')).toEqual({ mode: 'continue', arg: '-c' })
  })

  it('custom args that pick a conversation → none (user-args)', () => {
    for (const args of ['-c', '--continue', `--conversation=${SID}`, `--conversation ${SID}`, '-r x', '--resume', '--mode plan -c']) {
      expect(userArgsSetAgyResume(args)).toBe(true)
      expect(agyResumeArgs(SID, args)).toEqual({ mode: 'none', arg: null, reason: 'user-args' })
    }
    for (const args of ['', '--mode plan', '--sandbox', '--dangerously-skip-permissions', '--conversations-dir x']) expect(userArgsSetAgyResume(args)).toBe(false)
  })
})
