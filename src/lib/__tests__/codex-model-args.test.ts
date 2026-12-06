// @vitest-environment node
/**
 * T1060 (T1059 W1, D708): `src/lib/codex-model-args.ts` — the setting check, the custom-args check and the `-m`
 * argument (quoting for posix / pwsh / cmd; Windows PowerShell 5.1 is the pwsh family and the value holds no `"`).
 */
import { describe, expect, it } from 'vitest'
import {
  CODEX_MODEL_ID_MAX_LENGTH,
  codexModelLaunchArg,
  codexModelLogLine,
  normalizeCodexModelSetting,
  userArgsCodexModelReason,
  userArgsSetCodexModel,
} from '../codex-model-args'

describe('normalizeCodexModelSetting', () => {
  it('empty: undefined / null / "" / blanks', () => {
    for (const v of [undefined, null, '', '   ', '\t']) expect(normalizeCodexModelSetting(v), String(v)).toEqual({ kind: 'empty' })
  })

  it('valid: trimmed, case kept, `.` `_` `:` `-` allowed, up to 128 chars', () => {
    expect(normalizeCodexModelSetting(' gpt-5.4 ')).toEqual({ kind: 'valid', model: 'gpt-5.4' })
    expect(normalizeCodexModelSetting('GPT-5.4-Codex')).toEqual({ kind: 'valid', model: 'GPT-5.4-Codex' })
    expect(normalizeCodexModelSetting('gpt-oss:20b')).toEqual({ kind: 'valid', model: 'gpt-oss:20b' })
    expect(normalizeCodexModelSetting('o3')).toEqual({ kind: 'valid', model: 'o3' })
    expect(normalizeCodexModelSetting('a_b.c')).toEqual({ kind: 'valid', model: 'a_b.c' })
    expect(normalizeCodexModelSetting('a'.repeat(CODEX_MODEL_ID_MAX_LENGTH))).toEqual({ kind: 'valid', model: 'a'.repeat(128) })
  })

  it('invalid: spaces, `/`, quotes, shell characters, leading punctuation, too long, not a string', () => {
    for (const v of ['gpt 5', 'org/model', '"gpt"', "it's", 'a;b', 'a&b', '$x', '`x`', '-m', '.x', ':x', 'gpt=5', 'a'.repeat(129), 42, {}, true]) {
      expect(normalizeCodexModelSetting(v), String(v)).toEqual({ kind: 'invalid' })
    }
  })
})

describe('userArgsSetCodexModel', () => {
  it('-m / --model (with =, glued) and a `model` config key', () => {
    for (const args of ['-m o3', '--yolo -m o3', '--model o3', '--model=o3', '-mo3', '-c model=o3', "-c 'model=\"o3\"'", '-c model = o3', '--config=model=o3', '--config model=o3']) {
      expect(userArgsCodexModelReason(args), args).toBe('user-model-arg')
    }
  })

  it('-p / --profile and --oss', () => {
    for (const args of ['-p work', '--profile work', '--profile=work', '-pwork']) expect(userArgsCodexModelReason(args), args).toBe('user-profile-arg')
    expect(userArgsCodexModelReason('--oss')).toBe('user-oss-arg')
    expect(userArgsCodexModelReason('--yolo --oss')).toBe('user-oss-arg')
  })

  it('not mistaken: other model_* keys, other flags, words containing the letters', () => {
    for (const args of [
      undefined, null, '', '--yolo', '-c model_reasoning_effort=high', '-c model_provider=openai', '-c model_verbosity=low',
      '--dangerously-bypass-approvals-and-sandbox', '--cd mymodel', '--search', '--ossify', '--models', '--profiles', '-c foo.model=x',
    ]) {
      expect(userArgsSetCodexModel(args), String(args)).toBe(false)
    }
  })
})

describe('codexModelLaunchArg', () => {
  it('empty → none; invalid → skipped(invalid); resume → skipped(resume); user args → skipped(…)', () => {
    expect(codexModelLaunchArg(undefined, '', 'posix')).toEqual({ arg: null, decision: 'none' })
    expect(codexModelLaunchArg('', '-m o3', 'posix')).toEqual({ arg: null, decision: 'none' })
    expect(codexModelLaunchArg('a b', '', 'posix')).toEqual({ arg: null, decision: 'skipped(invalid)' })
    expect(codexModelLaunchArg('gpt-5.4', '', 'posix', { resume: true })).toEqual({ arg: null, decision: 'skipped(resume)', model: 'gpt-5.4' })
    expect(codexModelLaunchArg('gpt-5.4', '--model o3', 'posix')).toEqual({ arg: null, decision: 'skipped(user-model-arg)', model: 'gpt-5.4' })
    expect(codexModelLaunchArg('gpt-5.4', '--profile w', 'posix')).toEqual({ arg: null, decision: 'skipped(user-profile-arg)', model: 'gpt-5.4' })
    expect(codexModelLaunchArg('gpt-5.4', '--oss', 'posix')).toEqual({ arg: null, decision: 'skipped(user-oss-arg)', model: 'gpt-5.4' })
  })

  it('`-m <model>`: a model id needs no quotes in posix / pwsh (incl. Windows PowerShell 5.1) / cmd', () => {
    for (const shell of ['posix', 'pwsh', 'cmd'] as const) {
      for (const model of ['gpt-5.4', 'GPT-5.4-Codex', 'gpt-oss:20b', 'a_b.c']) {
        const r = codexModelLaunchArg(model, '-c model_reasoning_effort=high', shell)
        expect(r, `${shell} ${model}`).toEqual({ arg: `-m ${model}`, decision: 'setting', model })
        expect(r.arg).not.toMatch(/["'`$&|;<>^%]/)
      }
    }
  })

  it('log line', () => {
    expect(codexModelLogLine('tab', { arg: '-m x', decision: 'setting', model: 'x' })).toBe('[agent-command] codex model tab decision=setting model=x')
    expect(codexModelLogLine('dispatch', { arg: null, decision: 'none' })).toBe('[agent-command] codex model dispatch decision=none')
  })
})
