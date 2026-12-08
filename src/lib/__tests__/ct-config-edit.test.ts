// @vitest-environment node
/**
 * PLAN-073 W1 / T1070: `src/lib/ct-config-edit.ts` — value rules from CT's `tower-config.md`,
 * value checks, the scalar form, and the line edit with its re-parse check.
 * Fixtures: the CT 6.6.0 `tower-config.md` excerpt (bottom of this file, verbatim) and this
 * repo's own `_ct-workorders/_tower-config.yaml` (read from disk, never written).
 */
import { createHash } from 'crypto'
import * as fs from 'fs'
import * as path from 'path'
import yaml from 'js-yaml'
import { describe, expect, it } from 'vitest'
import {
  CONFIG_VALUE_MAX_LENGTH,
  checkConfigValue,
  configContentSha256,
  editTowerConfigText,
  inspectTowerConfigText,
  isWritableConfigKey,
  parseConfigValueRules,
  scalarForConfig,
  type ConfigValueRule,
  type ConfigValueRules,
} from '../ct-config-edit'
import { parseTowerConfigYaml } from '../ct-tower-overview'

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..')

function rules660(): ConfigValueRules {
  const rules = parseConfigValueRules(CT_660_TOWER_CONFIG_MD)
  expect(rules).not.toBeNull()
  return rules!
}

function ok(result: ReturnType<typeof editTowerConfigText>): string {
  if (!result.ok) throw new Error(`edit failed: ${result.code} ${result.message}`)
  return result.text
}

function commentLines(text: string): number {
  return text.split(/\r?\n/).filter(l => /^\s*#/.test(l)).length
}

function valuesOf(text: string): Map<string, string> {
  const parsed = parseTowerConfigYaml(text.replace(/^\uFEFF/, ''))
  expect(parsed.error).toBeUndefined()
  return parsed.values
}

/** The CT example YAML of § 持久化檔案格式 (inside the fixture's ```yaml block). */
function ctExampleYaml(): string {
  const m = /```yaml\n([\s\S]*?)```/.exec(CT_660_TOWER_CONFIG_MD)
  expect(m).not.toBeNull()
  return m![1]
}

describe('parseConfigValueRules (CT 6.6.0 tower-config.md)', () => {
  it('reads the 38 keys of § 可用選項 and classifies them as T1069 measured', () => {
    const rules = rules660()
    expect(rules.rules.size).toBe(38)
    const byKind: Record<string, string[]> = {}
    for (const rule of rules.rules.values()) (byKind[rule.kind] ??= []).push(rule.key)
    const sorted = (keys: string[]) => [...keys].sort()
    expect(sorted(byKind.range)).toEqual(sorted([
      'alignment-rounds', 'yolo_max_retries', 'worker_question_timeout', 'archive_days', 'bug_review_open_threshold',
      'bug_review_stale_days', 'research_max_questions', 'worker_max_retries', 'worker_close_delay',
    ]))
    expect(byKind['literal-range']).toEqual(['clear_threshold_pct'])
    expect(sorted(byKind.toggle)).toEqual(sorted([
      'interactive-prompts', 'verbose', 'enable_bug_tracking', 'enable_plan_tracking', 'enable_experiments',
      'auto_archive_prompt', 'customer_acceptance_gate', 'research_interaction', 'user_inbox',
    ]))
    expect(sorted(byKind.enum)).toEqual(sorted([
      'experience-level', 'auto-session', 'auto_commit', 'worker_strikeout_action', 'worker_commit', 'worker_auto_close',
      'pending_reminder', 'workflow_integration', 'methodology_subagent_writes', 'methodology_guard',
    ]))
    expect(sorted(byKind['enum-placeholder'])).toEqual(sorted([
      'methodology', 'methodology_planning', 'methodology_execution', 'methodology_review', 'methodology_verification',
      'methodology_delivery',
    ]))
    expect(sorted(byKind.free)).toEqual(sorted(['project-prefix', 'auto_commit_format', 'methodology_adapters_path']))
    expect(rules.rules.has('gp-prefix')).toBe(false)
  })

  it('literal values, ranges and the empty value are read from the raw cells', () => {
    const rules = rules660()
    const r = (key: string) => rules.rules.get(key) as ConfigValueRule
    expect(r('auto-session').literals).toEqual(['on', 'ask', 'off', 'yolo'])
    expect(r('alignment-rounds').ranges).toEqual([{ min: 0, max: 5 }])
    expect(r('worker_question_timeout').ranges).toEqual([{ min: 0, max: 120 }])
    expect(r('clear_threshold_pct')).toMatchObject({ literals: ['0'], ranges: [{ min: 5, max: 95 }] })
    expect(r('methodology_delivery')).toMatchObject({ literals: ['none'], adapterId: true })
    expect(r('methodology').literals).toEqual(['auto', 'none'])
    expect(r('project-prefix')).toMatchObject({ kind: 'free', validValuesRaw: '`2-4 字元大寫英文` / 空' })
  })

  it('adapter id format and reserved words come from the document', () => {
    const rules = rules660()
    expect(rules.adapterIdPattern?.source).toBe('^[a-z0-9-]+$')
    expect([...rules.reservedWords].sort()).toEqual(['auto', 'inherit', 'none'])
  })

  it('no § 可用選項 table → null; no 值的驗證 section → no adapter id pattern', () => {
    expect(parseConfigValueRules('# x\n\n## 其他\n| a | b | c |\n')).toBeNull()
    const onlyTable = '### 可用選項\n\n| 選項 | 有效值 | 預設 | 說明 |\n|---|---|---|---|\n| `methodology` | `auto` / `none` / `<adapter id>` | `auto` | x |\n'
    const rules = parseConfigValueRules(onlyTable)!
    expect(rules.adapterIdPattern).toBeNull()
    expect(checkConfigValue(rules, 'methodology', 'Any-Thing')).toEqual({ ok: true, checked: true })
    expect(checkConfigValue(rules, 'methodology', 'has space')).toEqual({ ok: false, problem: 'bad-adapter-id' })
  })

  it('reserved words also come from the 保留字 line (not only from the same rows)', () => {
    const md = [
      '### 可用選項', '', '| 選項 | 有效值 | 預設 | 說明 |', '|---|---|---|---|',
      '| `methodology_delivery` | `none` / `<adapter id>` | `none` | x |', '',
      '### 方法論設定鍵', '', '#### 值的驗證', '', '符合 `[a-z0-9-]+` 的 adapter id', '',
      '- `auto`、`none`、`inherit` 是保留字，不會是 adapter id（見 `id`）',
    ].join('\n')
    const rules = parseConfigValueRules(md)!
    expect([...rules.reservedWords].sort()).toEqual(['auto', 'inherit', 'none'])
    expect(checkConfigValue(rules, 'methodology_delivery', 'inherit')).toEqual({ ok: false, problem: 'bad-adapter-id' })
    expect(checkConfigValue(rules, 'methodology_delivery', 'pstack')).toEqual({ ok: true, checked: true })
  })

  it('a cell BAT cannot read makes the key free input; an unknown placeholder too', () => {
    const md = '### 可用選項\n\n| 選項 | 有效值 | 預設 | 說明 |\n|---|---|---|---|\n'
      + '| `a` | `on` / 其他說明 | `on` | x |\n| `b` | `<path>` | `x` | x |\n| `c` | `5` - `1` | `1` | x |\n'
    const rules = parseConfigValueRules(md)!
    expect(['a', 'b', 'c'].map(k => rules.rules.get(k)!.kind)).toEqual(['free', 'free', 'free'])
  })
})

describe('checkConfigValue', () => {
  const rules = rules660()

  it.each([
    ['alignment-rounds', '0', true], ['alignment-rounds', '5', true], ['alignment-rounds', '6', false],
    ['alignment-rounds', '-1', false], ['alignment-rounds', '05', false], ['alignment-rounds', '3.0', false],
    ['clear_threshold_pct', '0', true], ['clear_threshold_pct', '3', false], ['clear_threshold_pct', '5', true],
    ['clear_threshold_pct', '95', true], ['clear_threshold_pct', '96', false],
    ['verbose', 'on', true], ['verbose', 'On', false], ['verbose', 'true', false],
    ['enable_bug_tracking', 'false', true], ['enable_bug_tracking', 'off', false],
    ['auto-session', 'yolo', true], ['auto-session', 'YOLO', false], ['auto-session', '', false],
    ['methodology', 'auto', true], ['methodology', 'pstack', true], ['methodology', 'inherit', false],
    ['methodology', 'PStack', false], ['methodology_planning', 'inherit', true], ['methodology_planning', 'auto', false],
    ['methodology_delivery', 'none', true], ['methodology_delivery', 'inherit', false], ['methodology_delivery', 'auto', false],
    ['methodology_delivery', 'bmad', true],
  ])('%s = %j → %s', (key, value, expected) => {
    expect(checkConfigValue(rules, key, value).ok).toBe(expected)
  })

  it('names the problem: not valid / bad adapter id', () => {
    expect(checkConfigValue(rules, 'verbose', 'maybe')).toEqual({ ok: false, problem: 'not-valid' })
    expect(checkConfigValue(rules, 'methodology_review', 'PStack')).toEqual({ ok: false, problem: 'bad-adapter-id' })
  })

  it('free keys, keys only in the file, and no CT: any single-line value, unchecked', () => {
    expect(checkConfigValue(rules, 'project-prefix', 'BAT')).toEqual({ ok: true, checked: false })
    expect(checkConfigValue(rules, 'project-prefix', '')).toEqual({ ok: true, checked: false })
    expect(checkConfigValue(rules, 'auto_commit_format', 'chore: {description} [{scope}]')).toEqual({ ok: true, checked: false })
    expect(checkConfigValue(rules, 'gp-prefix', 'GP')).toEqual({ ok: true, checked: false })
    expect(checkConfigValue(null, 'verbose', 'anything')).toEqual({ ok: true, checked: false })
  })

  it('basic checks apply to every key', () => {
    expect(checkConfigValue(null, 'x', 'a\nb')).toEqual({ ok: false, problem: 'multi-line' })
    expect(checkConfigValue(null, 'x', 'a\rb')).toEqual({ ok: false, problem: 'multi-line' })
    expect(checkConfigValue(null, 'x', 'a\tb')).toEqual({ ok: false, problem: 'control-char' })
    expect(checkConfigValue(null, 'x', 'a\u0000')).toEqual({ ok: false, problem: 'control-char' })
    expect(checkConfigValue(null, 'x', 'x'.repeat(CONFIG_VALUE_MAX_LENGTH))).toEqual({ ok: true, checked: false })
    expect(checkConfigValue(null, 'x', 'x'.repeat(CONFIG_VALUE_MAX_LENGTH + 1))).toEqual({ ok: false, problem: 'too-long' })
    expect(checkConfigValue(null, 'x', '字'.repeat(CONFIG_VALUE_MAX_LENGTH))).toEqual({ ok: true, checked: false })
    expect(checkConfigValue(null, 'x', 3)).toEqual({ ok: false, problem: 'not-string' })
  })

  it('writable keys', () => {
    expect(isWritableConfigKey('auto-session')).toBe(true)
    expect(isWritableConfigKey('worker_close_delay')).toBe(true)
    expect(isWritableConfigKey('control-tower')).toBe(false)
    expect(isWritableConfigKey('a.b')).toBe(false)
    expect(isWritableConfigKey('a b')).toBe(false)
    expect(isWritableConfigKey('')).toBe(false)
  })
})

describe('scalarForConfig', () => {
  it.each([
    ['', '""'],
    ['on', 'on'],
    ['true', 'true'],
    ['14', '14'],
    ['pstack', 'pstack'],
    ['D:\\adapters\\x', 'D:\\adapters\\x'],
    ['chore: {description} [{scope}]', '"chore: {description} [{scope}]"'],
    ['007', '"007"'],
    ['1.0', '"1.0"'],
    ['null', '"null"'],
    ['~', '"~"'],
    [' lead', '" lead"'],
    ['a # b', '"a # b"'],
    ['say "hi"', 'say "hi"'],
    ['"quoted"', '"\\"quoted\\""'],
    ["it's C:\\x y: z", "'it''s C:\\x y: z'"],
  ])('%j → %s', (value, expected) => {
    const scalar = scalarForConfig(value)
    expect(scalar).toBe(expected)
    const back = (yaml.load(`k: ${scalar}`, { schema: yaml.CORE_SCHEMA }) as { k: unknown }).k
    expect(String(back)).toBe(value)
  })
})

describe('configContentSha256', () => {
  it('equals node:crypto SHA-256 of the UTF-8 text, BOM included', async () => {
    for (const text of ['', 'a: 1\n', '\uFEFFcontrol-tower:\r\n  verbose: on\r\n', '中文 # 註解']) {
      expect(await configContentSha256(text)).toBe(createHash('sha256').update(text, 'utf8').digest('hex'))
    }
  })
})

describe('editTowerConfigText: set', () => {
  it('flat file: only the value of the key changes', () => {
    const text = '# head\nauto-session: on\n\n# comment\narchive_days: 2\n'
    expect(ok(editTowerConfigText(text, { key: 'archive_days', op: 'set', value: '7' })))
      .toBe('# head\nauto-session: on\n\n# comment\narchive_days: 7\n')
  })

  it('nested map: indent and a trailing comment (in its column) are kept', () => {
    const text = 'control-tower:\n  methodology: bmad                  # auto / none / <adapter id>\n  verbose: on\n'
    const out = ok(editTowerConfigText(text, { key: 'methodology', op: 'set', value: 'pstack' }))
    expect(out).toBe('control-tower:\n  methodology: pstack                # auto / none / <adapter id>\n  verbose: on\n')
    const longer = ok(editTowerConfigText(text, { key: 'methodology', op: 'set', value: 'a-very-long-adapter-id-name-here' }))
    expect(longer.split('\n')[1]).toBe('  methodology: a-very-long-adapter-id-name-here # auto / none / <adapter id>')
  })

  it('quotes when needed and replaces a quoted value with its comment', () => {
    const text = 'control-tower:\n  auto_commit_format: "chore: {description} ({scope})" # fmt\n'
    expect(ok(editTowerConfigText(text, { key: 'auto_commit_format', op: 'set', value: 'chore: {description} [{scope}]' })))
      .toBe('control-tower:\n  auto_commit_format: "chore: {description} [{scope}]" # fmt\n')
    expect(ok(editTowerConfigText("a: 'x'' y'\n", { key: 'a', op: 'set', value: 'C:\\x' }))).toBe('a: C:\\x\n')
    expect(ok(editTowerConfigText('a: x\n', { key: 'a', op: 'set', value: '' }))).toBe('a: ""\n')
  })

  it('a key in both places is changed in both', () => {
    const text = 'verbose: on\ncontrol-tower:\n  verbose: on\n'
    expect(ok(editTowerConfigText(text, { key: 'verbose', op: 'set', value: 'off' }))).toBe('verbose: off\ncontrol-tower:\n  verbose: off\n')
  })

  it('an empty (null) value can be set', () => {
    expect(ok(editTowerConfigText('a:\nb: 1\n', { key: 'a', op: 'set', value: 'x' }))).toBe('a: x\nb: 1\n')
    expect(ok(editTowerConfigText('a:   # c\nb: 1\n', { key: 'a', op: 'set', value: 'x' }))).toBe('a:   x # c\nb: 1\n')
  })

  it('CRLF, BOM and a missing final newline are kept', () => {
    const text = '\uFEFF# c\r\ncontrol-tower:\r\n  verbose: on\r\n  archive_days: 7'
    expect(ok(editTowerConfigText(text, { key: 'archive_days', op: 'set', value: '3' })))
      .toBe('\uFEFF# c\r\ncontrol-tower:\r\n  verbose: on\r\n  archive_days: 3')
  })
})

describe('editTowerConfigText: add', () => {
  it('needs allowAdd', () => {
    expect(editTowerConfigText('a: 1\n', { key: 'b', op: 'set', value: '1' })).toMatchObject({ ok: false, code: 'NOT_ALLOWED' })
  })

  it('a map: after its last entry, same indent; the structure is not converted', () => {
    const text = '# top\nverbose: on\ncontrol-tower:\n    archive_days: 7\n    # trailing note\n\n# end\n'
    const out = editTowerConfigText(text, { key: 'user_inbox', op: 'set', value: 'off', allowAdd: true })
    expect(out).toEqual({ ok: true, added: true, text: '# top\nverbose: on\ncontrol-tower:\n    archive_days: 7\n    user_inbox: off\n    # trailing note\n\n# end\n' })
  })

  it('an empty map header gets its first entry', () => {
    expect(ok(editTowerConfigText('control-tower:\n# x\n', { key: 'verbose', op: 'set', value: 'off', allowAdd: true })))
      .toBe('control-tower:\n  verbose: off\n# x\n')
  })

  it('a flat file: a top-level line after one blank line', () => {
    expect(ok(editTowerConfigText('a: 1\n', { key: 'b', op: 'set', value: 'x', allowAdd: true }))).toBe('a: 1\n\nb: x\n')
    expect(ok(editTowerConfigText('a: 1\n\n', { key: 'b', op: 'set', value: 'x', allowAdd: true }))).toBe('a: 1\n\nb: x\n')
    expect(ok(editTowerConfigText('a: 1', { key: 'b', op: 'set', value: 'x', allowAdd: true }))).toBe('a: 1\n\nb: x')
    expect(ok(editTowerConfigText('a: 1\r\n', { key: 'b', op: 'set', value: 'x', allowAdd: true }))).toBe('a: 1\r\n\r\nb: x\r\n')
  })

  it('an empty file or one with only comments: a control-tower map', () => {
    expect(ok(editTowerConfigText('', { key: 'verbose', op: 'set', value: 'off', allowAdd: true }))).toBe('control-tower:\n  verbose: off\n')
    expect(ok(editTowerConfigText('# only\n', { key: 'verbose', op: 'set', value: 'off', allowAdd: true })))
      .toBe('# only\n\ncontrol-tower:\n  verbose: off\n')
  })
})

describe('editTowerConfigText: remove', () => {
  it('only the key line goes; the comment above stays', () => {
    const text = '# about a\na: 1\n# about b\nb: 2\n'
    expect(ok(editTowerConfigText(text, { key: 'a', op: 'remove' }))).toBe('# about a\n# about b\nb: 2\n')
  })

  it('both places; the last line keeps "no final newline"', () => {
    expect(ok(editTowerConfigText('v: on\ncontrol-tower:\n  v: on\n  w: 1\n', { key: 'v', op: 'remove' }))).toBe('control-tower:\n  w: 1\n')
    expect(ok(editTowerConfigText('a: 1\nb: 2', { key: 'b', op: 'remove' }))).toBe('a: 1')
  })

  it('a map left without entries loses its header (comments stay)', () => {
    expect(ok(editTowerConfigText('# c\ncontrol-tower:\n  # note\n  v: on\n', { key: 'v', op: 'remove' }))).toBe('# c\n  # note\n')
  })

  it('a key not in the file → NOT_ALLOWED', () => {
    expect(editTowerConfigText('a: 1\n', { key: 'b', op: 'remove' })).toMatchObject({ ok: false, code: 'NOT_ALLOWED' })
  })
})

describe('editTowerConfigText: refusals', () => {
  it.each([
    ['block', 'a: |\n  x\n'],
    ['folded', 'a: >\n  x\n'],
    ['flow list', 'a: [x, y]\n'],
    ['flow map', 'a: {x: 1}\n'],
    ['anchor', 'a: &k x\nb: *k\n'],
    ['continuation', 'a: one\n  two\n'],
    ['nested map', 'a:\n  b: 1\n'],
    ['multi-line quoted', 'a: "one\n  two"\n'],
  ])('%s → UNSAFE_EDIT', (_name, text) => {
    expect(editTowerConfigText(text, { key: 'a', op: 'set', value: 'x' })).toMatchObject({ ok: false, code: 'UNSAFE_EDIT' })
    expect(editTowerConfigText(text, { key: 'a', op: 'remove' })).toMatchObject({ ok: false, code: 'UNSAFE_EDIT' })
  })

  it('an alias target key is read-only (aliases share the value)', () => {
    expect(editTowerConfigText('a: &k x\nb: *k\n', { key: 'b', op: 'set', value: 'y' })).toMatchObject({ ok: false, code: 'UNSAFE_EDIT' })
  })

  it.each([
    ['invalid YAML', 'a: [\n'],
    ['duplicate keys', 'a: 1\na: 2\n'],
    ['not a map', '- a\n- b\n'],
  ])('%s → PARSE_ERROR', (_name, text) => {
    expect(editTowerConfigText(text, { key: 'a', op: 'set', value: 'x', allowAdd: true })).toMatchObject({ ok: false, code: 'PARSE_ERROR' })
  })

  it('a quoted key BAT cannot find → UNSAFE_EDIT', () => {
    expect(editTowerConfigText('"a": 1\n', { key: 'a', op: 'set', value: '2' })).toMatchObject({ ok: false, code: 'UNSAFE_EDIT' })
  })

  it('a flow-style control-tower map → UNSAFE_EDIT', () => {
    expect(editTowerConfigText('control-tower: {a: 1}\n', { key: 'b', op: 'set', value: '2', allowAdd: true }))
      .toMatchObject({ ok: false, code: 'UNSAFE_EDIT' })
  })

  it('bad key / value → NOT_ALLOWED / INVALID_VALUE', () => {
    expect(editTowerConfigText('a: 1\n', { key: 'control-tower', op: 'remove' })).toMatchObject({ ok: false, code: 'NOT_ALLOWED' })
    expect(editTowerConfigText('a: 1\n', { key: 'a.b', op: 'remove' })).toMatchObject({ ok: false, code: 'NOT_ALLOWED' })
    expect(editTowerConfigText('a: 1\n', { key: 'a', op: 'set', value: 'x\ny' })).toMatchObject({ ok: false, code: 'INVALID_VALUE' })
    expect(editTowerConfigText('a: 1\n', { key: 'a', op: 'set' })).toMatchObject({ ok: false, code: 'INVALID_VALUE' })
  })
})

describe('inspectTowerConfigText', () => {
  it('marks keys whose value is not a single-line scalar', () => {
    const result = inspectTowerConfigText('a: 1\nb: [x]\ncontrol-tower:\n  c: on\n  d: |\n    x\n')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(Object.fromEntries(result.keys)).toEqual({ a: { editable: true }, b: { editable: false }, c: { editable: true }, d: { editable: false } })
    expect(inspectTowerConfigText('a: [\n')).toMatchObject({ ok: false, code: 'PARSE_ERROR' })
  })
})

// ─── every key of the real files ─────────────────────────────────────────────

/** A valid value different from `current` (or a free-text value). */
function otherValue(rules: ConfigValueRules, key: string, current: string | undefined): string {
  const rule = rules.rules.get(key)
  if (rule && rule.kind !== 'free') {
    const literal = rule.literals.find(v => v !== current)
    if (literal) return literal
    for (const r of rule.ranges) for (const n of [r.min, r.max]) if (String(n) !== current) return String(n)
    if (rule.adapterId) return current === 'pstack' ? 'bmad' : 'pstack'
  }
  if (key === 'auto_commit_format') return 'chore: {description} [{scope}]'
  if (key === 'methodology_adapters_path') return 'D:\\adapters\\extra'
  return current === 'XY' ? 'ZW' : 'XY'
}

function sweep(name: string, text: string) {
  describe(`every key of ${name}`, () => {
    const rules = rules660()
    const before = valuesOf(text)
    const keys = [...before.keys()].filter(k => k !== 'control-tower')

    it('has keys to sweep', () => {
      expect(keys.length).toBeGreaterThan(5)
    })

    it.each(keys)('set %s: only that key changes, comments and other lines unchanged', key => {
      const value = otherValue(rules, key, before.get(key))
      expect(checkConfigValue(rules, key, value).ok).toBe(true)
      const out = ok(editTowerConfigText(text, { key, op: 'set', value }))
      const after = valuesOf(out)
      expect(after.get(key)).toBe(value === '' ? '""' : value)
      for (const [k, v] of before) if (k !== key) expect(after.get(k)).toBe(v)
      expect(commentLines(out)).toBe(commentLines(text))
      const a = text.split('\n')
      const b = out.split('\n')
      expect(b.length).toBe(a.length)
      const changed = a.map((line, i) => (line === b[i] ? null : line)).filter(l => l !== null)
      expect(changed.length).toBeGreaterThanOrEqual(1)
      for (const line of changed) expect(line!.trimStart().startsWith(`${key}:`)).toBe(true)
    })

    it.each(keys)('remove %s: only its line goes, comments stay', key => {
      const out = ok(editTowerConfigText(text, { key, op: 'remove' }))
      const after = valuesOf(out)
      expect(after.has(key)).toBe(false)
      for (const [k, v] of before) if (k !== key) expect(after.get(k)).toBe(v)
      expect(commentLines(out)).toBe(commentLines(text))
      const removed = text.split('\n').length - out.split('\n').length
      expect(removed).toBeGreaterThanOrEqual(1)
      const remaining = new Set(out.split('\n'))
      for (const line of text.split('\n')) {
        if (!remaining.has(line)) expect(line.trimStart().startsWith(`${key}:`)).toBe(true)
      }
    })

    it('adds every table key it does not have yet', () => {
      for (const key of rules.rules.keys()) {
        if (before.has(key)) continue
        const value = otherValue(rules, key, undefined)
        const out = editTowerConfigText(text, { key, op: 'set', value, allowAdd: true })
        expect(out.ok).toBe(true)
        if (!out.ok) continue
        const after = valuesOf(out.text)
        expect(after.get(key)).toBe(value)
        expect(after.size).toBe(before.size + 1)
        expect(commentLines(out.text)).toBe(commentLines(text))
      }
    })

    it('CRLF + BOM copy edits the same way', () => {
      const crlf = '\uFEFF' + text.replace(/\n/g, '\r\n')
      const key = keys[0]
      const value = otherValue(rules, key, before.get(key))
      const out = ok(editTowerConfigText(crlf, { key, op: 'set', value }))
      expect(out.startsWith('\uFEFF')).toBe(true)
      expect(out.replace(/\r\n/g, '').includes('\n')).toBe(false)
      expect(out.slice(1).replace(/\r\n/g, '\n')).toBe(ok(editTowerConfigText(text, { key, op: 'set', value })))
    })
  })
}


// ─── fixture: CT 6.6.0 `control-tower/references/tower-config.md` ───────────────
// Verbatim excerpt (the title, § 可用選項, § 方法論設定鍵 up to 檢視與寫入, § 持久化檔案格式), one string
// per line; generated from the installed CT 6.6.0 file for T1070.
const CT_660_TOWER_CONFIG_MD = [
  "# 塔台設定系統",
  "",
  "### 可用選項",
  "",
  "| 選項 | 有效值 | 預設 | 說明 |",
  "|------|--------|------|------|",
  "| `alignment-rounds` | `0` - `5` | `3` | 需求對齊最少提問輪數。`0` = 關閉強制提問，直接產生工單 |",
  "| `interactive-prompts` | `on` / `off` | `on` | 選項式提問開關，涵蓋需求對齊與塔台暫停（v6.2.0+：斷點、合併前確認、Worker 提問升級、`tower-question` 用原生選單）。`off` 時兩者都退回純文字提問（暫停照 6.1.x 文字範本）。暫停的做法與改用文字範本的條件見 [memory-protocol.md](memory-protocol.md) § 契約 v2 欄位〈暫停的提問方式〉。v6.5.0+ Antigravity CLI 塔台：`on` 時原生選單是 `ask_question`，只在開工宣告有 `  agent-menu: ok` 時開，沒有就用文字範本；多選題同樣照這一行（有就用 `ask_question` 的多選，沒有就用文字範本；同處） |",
  "| `experience-level` | `beginner` / `standard` / `expert` | `standard` | 影響提示詳細度和引導程度 |",
  "| `verbose` | `on` / `off` | `on` | 工單派發摘要的詳細程度。`off` 時精簡輸出 |",
  "| `auto-session` | `on` / `ask` / `off` / `yolo` | `ask` | 工單派發後自動開新 session 行為。`on` = 靜默開新分頁；`ask` = 詢問使用者；`off` = 僅文字提示；`yolo` = `on` 的超集，Worker 自動送出 + 塔台自主決策下一張工單（詳見 [yolo-mode.md](yolo-mode.md)） |",
  "| `yolo_max_retries` | `0` - `10` | `3` | YOLO 模式斷點 B 閾值（Renew ≥N 次或連續 N 張 FAILED／BLOCKED 觸發暫停）。`0` = 停用斷點 B。詳見 [yolo-mode.md](yolo-mode.md) |",
  "| `worker_question_timeout` | `0` - `120`（分鐘，整數） | `30` | v5.5.0+。yolo Worker 向塔台提問後原地等待答覆的上限；逾時改以 `BLOCKED` 收尾、由塔台以 Renew 答覆。`0` = 不等，提問後直接走備援。只影響 yolo。塔台 yolo 派工時把生效值寫進工單 frontmatter，Worker 的取值順序見 [yolo-mode.md](yolo-mode.md) § Worker 向塔台提問 › `worker_question_timeout` 的取值。走 BAT 通道（v5.7.0+）時同一個值也是 `--ask --expires-min` 的值（見同節 § BAT 通道 › 限制、§ Worker 端 3-A） |",
  "| `project-prefix` | `2-4 字元大寫英文` / 空 | 空 | 專案前綴，用於跨專案協調時的工單編號。設定後工單格式變為 `<前綴>-T<編號>-<描述>`。詳見 [cross-project-coordination.md](cross-project-coordination.md) |",
  "| `enable_bug_tracking` | `true` / `false` | `true` | 啟用 BUG 單據追蹤。啟用後可使用 `*bug` 命令建立 BUG 單，`*sync` 掃描 BUG 檔案；啟用時（含預設）立即產生空的 `_bug-tracker.md`（[bug-plan-system.md](bug-plan-system.md) § 啟用與索引檔）。v6 起預設 `true`（D363），設定明寫 `false` 的照舊 |",
  "| `enable_plan_tracking` | `true` / `false` | `true` | 啟用 PLAN 單據追蹤。啟用後可使用 `*plan` 命令建立 PLAN 單，`*sync` 掃描 PLAN 檔案；啟用時（含預設）立即產生空的 `_backlog.md`（[bug-plan-system.md](bug-plan-system.md) § 啟用與索引檔）。v6 起預設 `true`（D363），設定明寫 `false` 的照舊 |",
  "| `enable_experiments` | `true` / `false` | `true` | 啟用 EXP 實驗追蹤。啟用後可使用 `*exp` 命令建立 EXP 單，支援 worktree 隔離實驗；EXP 沒有索引檔。詳見 [bug-plan-system.md](bug-plan-system.md)。v6 起預設 `true`（D368），設定明寫 `false` 的照舊 |",
  "| `archive_days` | `0` - `365` | `7` | 歸檔天數門檻。最終態單據超過此天數成為歸檔候選。`0` = 最終態立即可歸檔。詳見 [archive-system.md](archive-system.md) |",
  "| `auto_archive_prompt` | `on` / `off` | `off` | `*sync` 結束後是否提示歸檔候選數量。`on` 時在同步摘要末尾顯示候選提示。詳見 [archive-system.md](archive-system.md) |",
  "| `bug_review_open_threshold` | `0` - `500` | `20` | v6.0.0-beta.3+。熱區未結 BUG 多於這個張數時，`*sync`／`*insights` 印一行提示建議逐張核對。`0` = 停用這個條件。條件與提示見 [bug-plan-system.md](bug-plan-system.md) § BUG 單據 › 未結 BUG 清理提示 |",
  "| `bug_review_stale_days` | `0` - `365`（天） | `30` | v6.0.0-beta.3+。有未結 BUG 超過這個天數沒更新時，同上提示。`0` = 停用這個條件。詳見同上 |",
  "| `customer_acceptance_gate` | `on` / `off` | `off` | v6.0.0-beta.3+。客戶驗收不回歸閘（可選規則）。`on` 時會改程式或資料的工單多一段〈相關通過案例〉，動工前逐案判定、會改變通過案例就停下交使用者。只在專案已進入客戶驗收、有驗收案例表時開。規則與為何預設 `off` 見 [work-order-template.md](work-order-template.md) § 撰寫〈相關通過案例〉 |",
  "| `research_interaction` | `true` / `false` | `true` | 研究型工單是否允許 Worker 互動。塔台派工時據此決定傳 `--interactive`／`--no-interactive`（v5.5.0+ yolo 不適用：一律 `--no-interactive`，Worker 改問塔台，見 [yolo-mode.md](yolo-mode.md) § Worker 向塔台提問）；Worker 不讀此值決定互動（runtime `CT_INTERACTIVE` 優先，見 [auto-session.md](auto-session.md) § Mode 與互動旗標協定）。詳見 [research-workorder.md](research-workorder.md) |",
  "| `research_max_questions` | `1` - `5` | `3` | 研究型工單 Worker 每次提問的上限數量。詳見 [research-workorder.md](research-workorder.md) |",
  "| `auto_commit` | `on` / `ask` / `off` | `ask` | 塔台直接處理小變動後的 commit 行為。`on` = 靜默自主 commit；`ask` = 完成修改後詢問使用者；`off` = 不 commit，僅回報修改內容。僅對粒度判斷為「小」且無邏輯變動的修改生效。硬限制（邏輯變動、多模組、使用者禁止）不受此設定影響 |",
  "| `auto_commit_format` | 字串模板 | `\"chore: {description} ({scope})\"` | 自主 commit 訊息格式。可用變數：`{description}`（描述動作）、`{scope}`（影響範圍）。範例：`chore: fix typos in README (documentation)` |",
  "| `worker_max_retries` | `1` - `10` | `3` | Worker 熔斷計數器最大嘗試輪數。同一問題連續失敗達此次數觸發三振出局。詳見 [session-guardrails.md](../../ct-exec/references/session-guardrails.md) |",
  "| `worker_strikeout_action` | `block` / `warn` | `block` | 三振出局觸發後行為。`block` = 禁止繼續嘗試，強制收尾回報；`warn` = 警告但允許使用者決定（`CT_MODE=yolo` 時照 `block` 處理，v5.5.1+）。詳見 [session-guardrails.md](../../ct-exec/references/session-guardrails.md) |",
  "| `worker_commit` | `required` / `recommended` / `off` | `required` | Worker 收尾時 commit 行為。`required` = 必須 commit（失敗仍完成收尾）；`recommended` = 建議 commit，不阻斷；`off` = 不要求。ct-done 補救收尾時也依此檢查 |",
  "| `worker_auto_close` | `off` / `done` | `off` | `done` = 工單 `DONE` 且不 Renew、輸出收單確認後，呼叫 BAT 回收該工單的 Worker 分頁。`PARTIAL` / `FAILED` / `BLOCKED` 與需要 Renew 的單一律不回收。僅在 BAT 環境（`BAT_SESSION=1`）且該工單是由本塔台以 `bat-terminal.mjs` 派出時生效。`off` = 收單流程不變。觸發條件、指令與 exit code 處理見 [work-order-system.md](work-order-system.md) § 回報處理流程。不影響重派前回收（v5.12.0+，`off` 時也回收；見 [work-order-system.md](work-order-system.md) § 重派前回收舊 Worker 分頁） |",
  "| `worker_close_delay` | `0` - `300`（秒） | `10` | 回收前的延遲，以 `--delay-ms` 傳給 BAT。延遲期間 Worker 分頁的輸出**不**取消回收；只有排程後使用者在該 Worker 分頁的輸入會取消（終端自動回應，例如切換分頁時送出的 focus report，不算輸入）。延遲到期後 BAT 等分頁連續安靜 5 s 才關，從到期起最多再等 60 s，屆時仍在輸出就放棄、分頁保留（helper 已 exit `0`，塔台不會得知）。以上依 BAT T0545／D145（BAT `CLAUDE.md`「Worker 分頁回收」節、`docs/agent-guide/worker-tab-recycle.md`）。僅在 `worker_auto_close: done` 時有作用。詳見 [work-order-system.md](work-order-system.md) § 回報處理流程 |",
  "| `user_inbox` | `on` / `off` | `on` | v6.1.0+（BAT ↔ CT 契約 v2）。`on` = 塔台把要你決定的事（`awaiting_user`）與要你執行的事（`user_actions`）寫進 `_tower-state.md` frontmatter，Better Agent Terminal 的「待辦」分頁可以顯示；`off` = 不寫這兩個清單，退回 6.0.x 寫法（待決只在終端輸出、待執行的項目照舊放 `todo`）。`bat_contract`、`ct_version`、`reminders` 與每次回覆結尾的待決重列照舊。專案不能把這類內容寫進檔案時才關。規則見 [memory-protocol.md](memory-protocol.md) § 契約 v2 欄位 |",
  "| `pending_reminder` | `every` / `on-change` | `every` | v6.2.0+。回覆結尾 `⏸ 待你決定／🙋 待你執行` 重列行的頻率。`every` = 有待決時每則回覆都印（與 6.1.x 相同）；`on-change` = 只在 session 第一則回覆、清單新增項目、使用者問待決或下 `*sync` 時印，以及暫停選單被 Esc 關掉後的下一則回覆。只影響終端的重列行；frontmatter 清單、BAT 待辦分頁、暫停訊息照舊。規則見 `control-tower/SKILL.md` § Output Style |",
  "| `clear_threshold_pct` | `0`，或 `5` - `95`（整數，%） | `25` | v6.6.0+。context 門檻提醒的門檻：塔台讀得到自己的 context 用量（以生效的自動壓縮視窗為 100%）而且已用 ≥ 門檻時，在告一段落時建議一次換新（只建議，不換新）。`0` = 關閉提醒，**而且優先於 BAT 的值**（使用者明確關掉）；不是 `0` 時，BAT 回報了門檻值就以 BAT 為準（讀法見 [auto-session.md](auto-session.md) § 塔台換新對話（`--new-conversation`）第 6 點），沒有才用本鍵。`*config` 顯示生效值與來源層；BAT 的值生效時，來源欄寫「BAT 設定（<值>）」。何時查、條件、頻率、訊息與用量來源只寫在 [session-wrapup.md](session-wrapup.md) § context 門檻提醒、§ context 用量來源（`ctx-bridge/1`）。只有 Claude Code 塔台；Codex、Antigravity CLI 塔台不適用 |",
  "| `workflow_integration` | `off` / `ask` / `on` | `on` | v5.11.0+。Claude Code Workflow 工具的整合強度（token 焦慮時可臨時關閉）。`off` = 塔台不建議、不授權 Worker 用 Workflow，不跑工具型 workflow；`ask` = 每次要授權 Worker 用 Workflow 都先問使用者，⭐ 也一樣；`on` = 知識卡到 ⭐ 之前先問使用者，⭐ 之後塔台在 yolo 下可自決。三個值下，規則分析、預篩腳本與 `--workflow` brief 都照常（不花 workflow token）。只約束塔台；Worker 不讀此值，依工單裡的授權段落行事。行為細節見 [workflow-engine.md](workflow-engine.md) § `workflow_integration` 的行為。v6.5.0+：Antigravity CLI 塔台不適用（Workflow 只有 Claude Code；agy 塔台不跑工具型 workflow，授權 Worker 用 Workflow 時照常只派 `--agent claude-cli`） |",
  "| `methodology` | `auto` / `none` / `<adapter id>` | `auto` | v6.0.0+。主方法論（沒有個別指定的層都跟它）。語意見 [methodology-adapters.md](methodology-adapters.md) § 抽換 |",
  "| `methodology_planning` | `inherit` / `none` / `<adapter id>` | `inherit` | v6.0.0+。規劃層的負責 adapter。語意見 [methodology-adapters.md](methodology-adapters.md) § 抽換、§ 層次 |",
  "| `methodology_execution` | `inherit` / `none` / `<adapter id>` | `inherit` | v6.0.0+。執行層的負責 adapter。語意同上 |",
  "| `methodology_review` | `inherit` / `none` / `<adapter id>` | `inherit` | v6.0.0+。審查層的負責 adapter。語意同上；換層時的能力落差見 [methodology-adapters.md](methodology-adapters.md) § 分層疊加 |",
  "| `methodology_verification` | `inherit` / `none` / `<adapter id>` | `inherit` | v6.0.0+。驗證層的負責 adapter。語意同上 |",
  "| `methodology_delivery` | `none` / `<adapter id>` | `none` | v6.0.0+。交付層的負責 adapter（不接受 `inherit`）。語意同上 |",
  "| `methodology_subagent_writes` | `deny` / `per-workorder` | `deny` | v6.0.0+。方法論寫入型子代理的處置。語意見 [methodology-adapters.md](methodology-adapters.md) § 衝突與防護 C4 |",
  "| `methodology_guard` | `warn` / `block` / `off` | `warn` | v6.0.0+。派工前的方法論注入／衝突檢查。語意見 [methodology-adapters.md](methodology-adapters.md) § 與 hook／session 路由的相處規則 |",
  "| `methodology_adapters_path` | 路徑 / 空 | 空 | v6.0.0+。額外的 adapter 搜尋路徑。語意見 [methodology-adapters.md](methodology-adapters.md) § 散布與搜尋順序 |",
  "",
  "> `methodology*` 這 9 個鍵的驗證、檢視、持久化與相容規則見下方 § 方法論設定鍵；值的**語意**（層次、`auto`／`inherit` 怎麼解析、降級）",
  "> 只寫在 [methodology-adapters.md](methodology-adapters.md)，本檔不複述。",
  "",
  "> `_tower-config.yaml` 另有 `gp-prefix`（Playbook 的 GP 編號前綴）：它不是 `*config` 選項，所以不列在上表。定義、設定位置與未設定時的 fallback 見 [multi-tower-protocol.md](multi-tower-protocol.md) § `gp-prefix` 設定（唯一權威定義）。",
  "",
  "### 方法論設定鍵（v6.0.0+）",
  "",
  "本節只管 `methodology*` 9 個鍵的登錄面：驗證、檢視、寫入與相容。值的語意、層次、`auto`／`inherit` 的解析、找不到 adapter 時怎麼退",
  "都以 [methodology-adapters.md](methodology-adapters.md)（§ 抽換、§ 分層疊加、§ 解析步驟、§ 降級）為準。",
  "",
  "**舊設定相容**：設定檔（global、project）與 session 都沒有任何 `methodology*` 鍵時，9 個鍵全取 § 可用選項的預設值，",
  "`methodology` 即 `auto`，塔台行為與 v5.12.6 相同。升級到 v6.0.0 不需要改設定檔；塔台也不會自己把這組鍵補寫進既有設定檔，",
  "只有使用者用 `*config … --save` 或 `*onboard`（[onboarding.md](onboarding.md) 主題 5）選了非預設值才寫入。",
  "Worker 不讀這組鍵（[methodology-adapters.md](methodology-adapters.md) § Worker 帶入）；塔台派工時把解析結果寫進工單 frontmatter `methodology`。",
  "",
  "#### 值的驗證",
  "",
  "| 選項 | 接受 | 報錯（不修改） | 照存但警告 |",
  "|---|---|---|---|",
  "| `methodology` | `auto`、`none`、符合 `[a-z0-9-]+` 的 adapter id | 大寫、空白、底線等不符 id 格式的值；`inherit`（主方法論沒有上一層可跟） | id 格式正確，但照搜尋順序找不到這個 adapter、或描述檔壞掉 |",
  "| `methodology_planning`／`_execution`／`_review`／`_verification` | `inherit`、`none`、adapter id | 不符 id 格式的值；`auto`（只用在主方法論） | 同上 |",
  "| `methodology_delivery` | `none`、adapter id | 不符 id 格式的值；`inherit`、`auto` | 同上 |",
  "| `methodology_subagent_writes` | `deny`、`per-workorder` | 其他值 | — |",
  "| `methodology_guard` | `warn`、`block`、`off` | 其他值 | — |",
  "| `methodology_adapters_path` | 一個路徑字串；空字串 = 清除 | — | 路徑目前不存在（相對路徑的基準見權威檔 § 散布與搜尋順序） |",
  "",
  "- `auto`、`none`、`inherit` 是保留字，不會是 adapter id（[methodology-adapters.md](methodology-adapters.md) § 描述檔格式 › 欄位表 `id`）。",
  "- 層只有 [methodology-adapters.md](methodology-adapters.md) § 層次 的 5 個；`methodology_orchestration`、`methodology_testing` 這類鍵名走一般規則",
  "  「選項名稱不存在 → 報錯，列出可用選項」。「編排」永遠屬於 CT，沒有對應的鍵。",
  "- adapter 找不到或壞掉時**照存不擋**：adapter 可能之後才安裝，派工時該層照權威檔 § 降級 處理，不阻塞塔台。`*config` 只負責把問題提早說出來。",
  "- 設定檔裡的 `methodology*` 值不合法（例：手改成 `methodology_delivery: inherit`）→ 啟動時警告，該鍵改用預設值，其他鍵照讀。",
  "",
  "錯誤與警告訊息：",
  "",
  "```",
  "*config methodology_delivery inherit",
  "❌ methodology_delivery 不接受 `inherit`。有效值：none / <adapter id>（預設 none）。設定未修改。",
  "",
  "*config methodology_review PStack",
  "❌ `PStack` 不是有效的 adapter id（只能用小寫英文、數字、-）。methodology_review 有效值：inherit / none / <adapter id>（預設 inherit）。設定未修改。",
  "",
  "*config methodology_execution pstack",
  "⚠️ methodology_execution = pstack（session）已設定，但目前找不到 adapter `pstack`",
  "   （搜尋順序見 methodology-adapters.md § 散布與搜尋順序）。",
  "   派工時該層依 methodology-adapters.md § 降級 處理，不阻塞塔台。",
  "```",
  "",
  "### 持久化檔案格式",
  "",
  "```yaml",
  "# _ct-workorders/_tower-config.yaml（Layer 3）或 ${CLAUDE_CONFIG_DIR:-~/.claude}/control-tower-data/config.yaml（Layer 2）",
  "control-tower:",
  "  alignment-rounds: 3",
  "  interactive-prompts: on",
  "  experience-level: standard",
  "  verbose: on",
  "  # v4 多單據類型（v6 起預設開啟；不想用時寫 false）",
  "  enable_bug_tracking: true",
  "  enable_plan_tracking: true",
  "  enable_experiments: true",
  "  # v4 歸檔系統",
  "  archive_days: 7",
  "  auto_archive_prompt: off",
  "  # v6.0.0-beta.3+ 未結 BUG 清理提示門檻（0 = 停用該條件）",
  "  bug_review_open_threshold: 20",
  "  bug_review_stale_days: 30",
  "  # v6.0.0-beta.3+ 客戶驗收不回歸閘（可選；專案進入客戶驗收才開）",
  "  customer_acceptance_gate: off",
  "  # v4 研究型工單",
  "  research_interaction: true",
  "  research_max_questions: 3",
  "  # v4 粒度決策 + 自主 commit",
  "  auto_commit: ask",
  "  auto_commit_format: \"chore: {description} ({scope})\"",
  "  # v4 Worker 安全護欄",
  "  worker_max_retries: 3",
  "  worker_strikeout_action: block",
  "  worker_commit: required",
  "  # v4.2+ YOLO 模式",
  "  yolo_max_retries: 3",
  "  # v5.5+ yolo Worker 向塔台提問的等待上限（分鐘；0 = 不等）",
  "  worker_question_timeout: 30",
  "  # v5.1+ 收單後回收 Worker 分頁（需 BAT 支援 --close-worker）",
  "  worker_auto_close: off",
  "  worker_close_delay: 10",
  "  # v6.1.0+ BAT ↔ CT 契約 v2：待你決定／待你執行清單寫進 _tower-state.md（on / off）",
  "  user_inbox: on",
  "  # v6.2.0+ 回覆結尾待決重列行的頻率（every / on-change）",
  "  pending_reminder: every",
  "  # v6.6.0+ context 門檻提醒（0 = 關閉；5～95；BAT 有門檻值時以 BAT 為準，0 除外）",
  "  clear_threshold_pct: 25",
  "  # v5.11+ Claude Code Workflow 整合強度（off / ask / on）",
  "  workflow_integration: on",
  "  # v6.0.0+：方法論轉接（語意見 methodology-adapters.md § 抽換）",
  "  # 不設定 = auto = 現行行為（與 v5.12.6 相同）；整組可以不寫，只寫與上一層不同的鍵",
  "  methodology: auto                  # auto / none / <adapter id>",
  "  methodology_planning: inherit      # inherit / none / <adapter id>",
  "  methodology_execution: inherit",
  "  methodology_review: inherit",
  "  methodology_verification: inherit",
  "  methodology_delivery: none         # none / <adapter id>",
  "  methodology_subagent_writes: deny  # deny / per-workorder",
  "  methodology_guard: warn            # warn / block / off",
  "  methodology_adapters_path: \"\"      # 空 = 不加額外搜尋路徑",
  "```",
  "",
].join('\n')

sweep('this repo _ct-workorders/_tower-config.yaml', fs.readFileSync(path.join(REPO_ROOT, '_ct-workorders', '_tower-config.yaml'), 'utf-8'))
sweep('the CT 6.6.0 example (§ 持久化檔案格式)', ctExampleYaml())
