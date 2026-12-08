/**
 * PLAN-073 W1 / T1070: editing one key of a Control Tower config layer file
 * (`_ct-workorders/_tower-config.yaml`, `<config dir>/control-tower-data/config.yaml`).
 *
 * Pure functions, shared by the host (`ct:update-config`, electron/handlers/ct-config.ts — the
 * authoritative check) and the renderer (W2's dialog). No `electron`, no DOM, no fs.
 *
 *   - `parseConfigValueRules`: the valid values of each key, read from the RAW cells of the
 *     installed CT's `tower-config.md` § 可用選項 (never a list written into BAT). A cell BAT
 *     cannot read (`字串模板`, `路徑`, a description such as `2-4 字元大寫英文`) = free input.
 *   - `checkConfigValue`: the basic checks (one line, ≤ 200 characters, no control characters)
 *     and then the key's rule.
 *   - `scalarForConfig`: how a value is written (plain when it reads back as the same string).
 *   - `editTowerConfigText`: rewrites only the key's own line(s), keeps everything else byte for
 *     byte (BOM, CRLF / LF per line, the end-of-file newline, comments, a trailing `# comment`),
 *     then re-parses the result with js-yaml `CORE_SCHEMA` and refuses (`UNSAFE_EDIT`) unless the
 *     target key is the only change. js-yaml is used only to read; never to write (a dump drops
 *     every comment — T1069 measured 34 → 0).
 *
 * Layout rules (T1069〈調查結論〉3; CT D1106 confirmed flat project files are supported):
 *   - keys are found at the top level (flat files, this repo's) and one level into a
 *     `control-tower:` map (CT's own format); a key in both places is changed / removed in both.
 *   - a new key goes after the last entry of an existing `control-tower:` map (same indent);
 *     a file without the map gets a top-level line (after one blank line); an empty file or one
 *     with only comments gets a `control-tower:` map. No comment is added; the structure is never
 *     converted (flat keys are not moved into the map, nor the other way).
 *   - removing deletes only the key's line; comments above it stay. A `control-tower:` header left
 *     with no entries is removed too (it would read as `control-tower: null`).
 *   - a value that is not a single-line scalar (block `|` / `>`, flow `{}` / `[]`, a continuation
 *     line, anchor / alias / tag) makes the key read-only.
 */
import yaml from 'js-yaml'

// ─── value rules ─────────────────────────────────────────────────────────────

export type ConfigValueRuleKind =
  /** Only integer ranges (`0` - `5`). */
  | 'range'
  /** Literals and ranges (`0`，或 `5` - `95`). */
  | 'literal-range'
  /** Exactly the pair `on` / `off` or `true` / `false`. */
  | 'toggle'
  /** Literals only. */
  | 'enum'
  /** Literals and `<adapter id>`. */
  | 'enum-placeholder'
  /** BAT cannot read the cell: any single-line value. */
  | 'free'

export interface IntRange {
  min: number
  max: number
}

export interface ConfigValueRule {
  key: string
  kind: ConfigValueRuleKind
  /** Exact values, in the table's order (case-sensitive). Empty for `free`. */
  literals: string[]
  ranges: IntRange[]
  /** `<adapter id>` is accepted (see `ConfigValueRules.adapterIdPattern`). */
  adapterId: boolean
  /** `空`: the empty string is accepted. */
  allowEmpty: boolean
  /** The 有效值 cell as written (display). */
  validValuesRaw: string
}

export interface ConfigValueRules {
  rules: Map<string, ConfigValueRule>
  /**
   * The adapter id format from § 方法論設定鍵 › 值的驗證 (`[a-z0-9-]+` in CT 6.6.0); `null` when
   * not found — then any non-empty value without whitespace is accepted as an adapter id.
   */
  adapterIdPattern: RegExp | null
  /**
   * Words that are never an adapter id: the 保留字 line of § 值的驗證, plus the literals of the rows
   * that accept `<adapter id>` (`auto` / `none` / `inherit` in CT 6.6.0).
   */
  reservedWords: Set<string>
}

/** A value literal: a token without spaces or CJK text (`on`, `per-workorder`, `0`). */
const LITERAL_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/
const RANGE_RE = /^`(-?\d+)`\s*[-–—]\s*`(-?\d+)`$/
const TICKED_RE = /^`([^`]+)`$/
const PLACEHOLDER_RE = /^`<([^`>]+)>`$/
/** A one-class pattern such as `[a-z0-9-]+` — the only shape turned into a RegExp. */
const ID_CLASS_RE = /^\[[A-Za-z0-9_-]+\][+*]$/

function tableCells(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|')
}

function parseValidCell(key: string, raw: string): ConfigValueRule {
  const rule: ConfigValueRule = {
    key, kind: 'free', literals: [], ranges: [], adapterId: false, allowEmpty: false, validValuesRaw: raw.trim(),
  }
  // Full-width notes (`（分鐘，整數）`) are not values.
  const text = raw.replace(/（[^（）]*）/g, '').trim()
  if (!text) return rule
  const literals: string[] = []
  const ranges: IntRange[] = []
  let adapterId = false
  let allowEmpty = false
  for (const part of text.split(/\s+\/\s+|，或/)) {
    const option = part.trim()
    const range = RANGE_RE.exec(option)
    if (range) {
      const a = Number(range[1])
      const b = Number(range[2])
      if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a > b) return rule
      ranges.push({ min: a, max: b })
      continue
    }
    const placeholder = PLACEHOLDER_RE.exec(option)
    if (placeholder) {
      if (placeholder[1].trim() !== 'adapter id') return rule
      adapterId = true
      continue
    }
    const ticked = TICKED_RE.exec(option)
    if (ticked) {
      if (!LITERAL_RE.test(ticked[1])) return rule
      if (!literals.includes(ticked[1])) literals.push(ticked[1])
      continue
    }
    if (option === '空') {
      allowEmpty = true
      continue
    }
    return rule // anything else: BAT cannot read this cell
  }
  if (literals.length === 0 && ranges.length === 0 && !adapterId) return rule
  rule.literals = literals
  rule.ranges = ranges
  rule.adapterId = adapterId
  rule.allowEmpty = allowEmpty
  if (adapterId) rule.kind = 'enum-placeholder'
  else if (ranges.length > 0) rule.kind = literals.length > 0 ? 'literal-range' : 'range'
  else if (!allowEmpty && literals.length === 2 && isTogglePair(literals)) rule.kind = 'toggle'
  else rule.kind = 'enum'
  return rule
}

function isTogglePair(literals: string[]): boolean {
  const pair = [...literals].sort().join('/')
  return pair === 'off/on' || pair === 'false/true'
}

/**
 * § 方法論設定鍵 › 值的驗證: the adapter id format (the first one-class pattern such as `[a-z0-9-]+`)
 * and the reserved words (the ticked literals of a line that says `保留字`).
 */
function adapterIdRulesFrom(markdown: string): { pattern: RegExp | null; reserved: string[] } {
  let inMethodology = false
  let inValidation = false
  let pattern: RegExp | null = null
  let patternSeen = false
  const reserved: string[] = []
  for (const line of markdown.split(/\r?\n/)) {
    const heading = /^(#{1,6})\s+(.*)$/.exec(line)
    if (heading) {
      if (inValidation) break
      if (heading[2].includes('方法論設定鍵')) inMethodology = true
      else if (inMethodology && heading[2].includes('值的驗證')) inValidation = true
      continue
    }
    if (!inValidation) continue
    const reservedAt = line.indexOf('保留字')
    if (reservedAt >= 0) {
      // Only the words before 保留字 (`auto`、`none`、`inherit` 是保留字，… 欄位表 `id`).
      for (const match of line.slice(0, reservedAt).matchAll(/`([^`]+)`/g)) if (LITERAL_RE.test(match[1])) reserved.push(match[1])
    }
    if (patternSeen) continue
    for (const match of line.matchAll(/`([^`]+)`/g)) {
      if (!ID_CLASS_RE.test(match[1])) continue
      patternSeen = true
      try {
        pattern = new RegExp(`^${match[1]}$`)
      } catch {
        pattern = null
      }
      break
    }
  }
  return { pattern, reserved }
}

/**
 * The value rules of an installed `tower-config.md`: the first table after `### 可用選項` (same
 * table as `parseTowerConfigDefaults`, src/lib/ct-tower-overview.ts), read from the raw cells.
 * `null` when the section or table is missing (treated like CT not installed).
 */
export function parseConfigValueRules(markdown: string): ConfigValueRules | null {
  const rules = new Map<string, ConfigValueRule>()
  let inSection = false
  let inTable = false
  for (const line of markdown.split(/\r?\n/)) {
    if (/^#{1,6}\s/.test(line)) {
      if (inSection) break
      inSection = /^#{2,6}\s+可用選項\s*$/.test(line)
      continue
    }
    if (!inSection) continue
    const trimmed = line.trim()
    if (!trimmed.startsWith('|')) {
      if (inTable) break
      continue
    }
    inTable = true
    const cells = tableCells(trimmed)
    if (cells.length < 3) continue
    if (cells.every(c => /^\s*:?-{3,}:?\s*$/.test(c))) continue // separator row
    const key = cells[0].replace(/`/g, '').trim()
    if (!key || key === '選項' || !CONFIG_KEY_RE.test(key)) continue
    if (!rules.has(key)) rules.set(key, parseValidCell(key, cells[1]))
  }
  if (rules.size === 0) return null
  const adapter = adapterIdRulesFrom(markdown)
  const reservedWords = new Set<string>(adapter.reserved)
  for (const rule of rules.values()) {
    if (rule.adapterId) for (const literal of rule.literals) reservedWords.add(literal)
  }
  return { rules, adapterIdPattern: adapter.pattern, reservedWords }
}

// ─── value checks ────────────────────────────────────────────────────────────

/** Longest value BAT writes, in characters (T1069〈調查結論〉5). */
export const CONFIG_VALUE_MAX_LENGTH = 200

/** A key BAT may write: `^[A-Za-z0-9_-]+$`, never the `control-tower` map itself. */
export const CONFIG_KEY_RE = /^[A-Za-z0-9_-]+$/

export function isWritableConfigKey(key: unknown): key is string {
  return typeof key === 'string' && CONFIG_KEY_RE.test(key) && key !== 'control-tower'
}

// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/
const CANONICAL_INT_RE = /^(0|-?[1-9]\d*)$/

export type ConfigValueProblem =
  | 'not-string'
  | 'multi-line'
  | 'too-long'
  | 'control-char'
  /** Not one of the rule's literals / ranges / adapter id. */
  | 'not-valid'
  /** `<adapter id>` accepted, but the value is not in the adapter id format (or is a reserved word). */
  | 'bad-adapter-id'

export type ConfigValueCheck =
  /** `checked: false` = BAT has no rule for this key (free input; the Tower decides). */
  | { ok: true; checked: boolean }
  | { ok: false; problem: ConfigValueProblem }

/** The checks that apply to every value, with or without a rule. */
export function basicConfigValueProblem(value: unknown): ConfigValueProblem | null {
  if (typeof value !== 'string') return 'not-string'
  if (/[\r\n]/.test(value)) return 'multi-line'
  if ([...value].length > CONFIG_VALUE_MAX_LENGTH) return 'too-long'
  if (CONTROL_CHAR_RE.test(value)) return 'control-char'
  return null
}

/** The rule of `key`, or `undefined` (no table, or the key is not in it: free input). */
export function configValueRule(rules: ConfigValueRules | null | undefined, key: string): ConfigValueRule | undefined {
  return rules?.rules.get(key)
}

export function checkConfigValue(rules: ConfigValueRules | null | undefined, key: string, value: unknown): ConfigValueCheck {
  const basic = basicConfigValueProblem(value)
  if (basic) return { ok: false, problem: basic }
  const text = value as string
  const rule = configValueRule(rules, key)
  if (!rule || rule.kind === 'free') return { ok: true, checked: false }
  if (rule.literals.includes(text)) return { ok: true, checked: true }
  if (text === '' && rule.allowEmpty) return { ok: true, checked: true }
  if (rule.ranges.length > 0 && CANONICAL_INT_RE.test(text)) {
    const n = Number(text)
    if (Number.isSafeInteger(n) && rule.ranges.some(r => n >= r.min && n <= r.max)) return { ok: true, checked: true }
  }
  if (rule.adapterId) {
    const pattern = rules?.adapterIdPattern ?? null
    const formatOk = pattern ? pattern.test(text) : /^\S+$/.test(text)
    if (formatOk && !rules!.reservedWords.has(text)) return { ok: true, checked: true }
    return { ok: false, problem: 'bad-adapter-id' }
  }
  return { ok: false, problem: 'not-valid' }
}

// ─── scalar form ─────────────────────────────────────────────────────────────

/** What `k: <scalar>` reads back as with `CORE_SCHEMA`; `undefined` when it does not parse as one key. */
function loadScalar(scalar: string): { value: unknown } | undefined {
  try {
    const doc = yaml.load(`k: ${scalar}`, { schema: yaml.CORE_SCHEMA })
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return undefined
    const keys = Object.keys(doc)
    if (keys.length !== 1 || keys[0] !== 'k') return undefined
    return { value: (doc as Record<string, unknown>).k }
  } catch {
    return undefined
  }
}

/**
 * How `value` is written after `key: `. Empty → `""`. A value that reads back (CORE_SCHEMA) as the
 * same text is written as is (`on`, `true`, `14`, `D:\adapters\x`, like CT's own example). Otherwise
 * quoted: with a backslash in single quotes (`'` → `''`; CT's rule: no backslash inside double
 * quotes), else double quotes (JSON escapes).
 */
export function scalarForConfig(value: string): string {
  if (value === '') return '""'
  const loaded = loadScalar(value)
  if (loaded) {
    const v = loaded.value
    if ((typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') && String(v) === value) return value
  }
  if (value.includes('\\')) return `'${value.replace(/'/g, "''")}'`
  return JSON.stringify(value)
}

// ─── content hash ────────────────────────────────────────────────────────────

/**
 * SHA-256 (hex) of the file text as UTF-8, BOM included — what `ct:update-config`'s `expectedHash`
 * means. The host computes the same with node:crypto (`createHash('sha256').update(text, 'utf8')`).
 */
export async function configContentSha256(content: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(content))
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

// ─── line edit ───────────────────────────────────────────────────────────────

interface Line {
  content: string
  eol: string
}

function splitLines(body: string): Line[] {
  const lines: Line[] = []
  const re = /([^\r\n]*)(\r\n|\n|\r|$)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(body)) !== null) {
    if (m[0] === '') break
    lines.push({ content: m[1], eol: m[2] })
    if (m[2] === '') break
  }
  return lines
}

function dominantEol(lines: Line[]): string {
  let crlf = 0
  let other = 0
  for (const line of lines) {
    if (line.eol === '\r\n') crlf++
    else if (line.eol) other++
  }
  return crlf > other ? '\r\n' : '\n'
}

const BLANK_OR_COMMENT_RE = /^\s*(#.*)?$/
const MAP_HEADER_RE = /^control-tower\s*:\s*(#.*)?$/

function indentOf(content: string): number {
  return /^ */.exec(content)![0].length
}

function isContent(line: Line): boolean {
  return !BLANK_OR_COMMENT_RE.test(line.content)
}

interface MapRegion {
  header: number
  /** First line after the header. */
  start: number
  /** One past the last line of the map body. */
  end: number
  /** Indent of the map's entries; `null` when it has none. */
  childIndent: number | null
}

function findMapRegion(lines: Line[]): MapRegion | null {
  const header = lines.findIndex(l => MAP_HEADER_RE.test(l.content))
  if (header < 0) return null
  let end = header + 1
  while (end < lines.length) {
    const c = lines[end].content
    if (BLANK_OR_COMMENT_RE.test(c) || /^\s/.test(c)) end++
    else break
  }
  let childIndent: number | null = null
  for (let i = header + 1; i < end; i++) {
    if (isContent(lines[i])) {
      childIndent = indentOf(lines[i].content)
      break
    }
  }
  return { header, start: header + 1, end, childIndent }
}

interface KeyLine {
  index: number
  /** `indent + key + spaces + ':'`. */
  prefix: string
  /** Spaces between `:` and the value. */
  leading: string
  /** The value as written (quotes included); `''` for an empty (null) value. */
  valueText: string
  /** What follows the value: spaces and / or `# comment`, or `''`. */
  trailing: string
}

type KeyLineScan = { ok: true; line: KeyLine } | { ok: false }

function keyLineRe(key: string): RegExp {
  return new RegExp(`^(\\s*)(${key})(\\s*):(?=\\s|$)(.*)$`)
}

/** Reads one `key: value` line; `{ ok: false }` when the value is not a single-line scalar. */
function scanKeyLine(lines: Line[], index: number, key: string): KeyLineScan | null {
  const m = keyLineRe(key).exec(lines[index].content)
  if (!m) return null
  const prefix = `${m[1]}${m[2]}${m[3]}:`
  const rest = m[4]
  const leading = /^\s*/.exec(rest)![0]
  const r = rest.slice(leading.length)
  let valueEnd: number
  if (r === '' || r.startsWith('#')) {
    valueEnd = 0
  } else if ('|>{[&*!%@`'.includes(r[0])) {
    return { ok: false }
  } else if (r[0] === '"') {
    let i = 1
    for (; i < r.length; i++) {
      if (r[i] === '\\') { i++; continue }
      if (r[i] === '"') break
    }
    if (i >= r.length) return { ok: false }
    valueEnd = i + 1
  } else if (r[0] === "'") {
    let i = 1
    for (; i < r.length; i++) {
      if (r[i] === "'") {
        if (r[i + 1] === "'") { i++; continue }
        break
      }
    }
    if (i >= r.length) return { ok: false }
    valueEnd = i + 1
  } else {
    const comment = /\s#/.exec(r)
    valueEnd = (comment ? r.slice(0, comment.index) : r).trimEnd().length
  }
  const trailing = r.slice(valueEnd)
  if (!/^\s*(#.*)?$/.test(trailing)) return { ok: false }
  // A continuation (or a nested map / list under an empty value): the next content line is deeper.
  const keyIndent = m[1].length
  for (let j = index + 1; j < lines.length; j++) {
    if (!isContent(lines[j])) continue
    if (indentOf(lines[j].content) > keyIndent || /^\t/.test(lines[j].content)) return { ok: false }
    break
  }
  if (valueEnd === 0 && r.startsWith('#')) {
    return { ok: true, line: { index, prefix, leading, valueText: '', trailing: r } }
  }
  return { ok: true, line: { index, prefix, leading, valueText: r.slice(0, valueEnd), trailing } }
}

interface Located {
  lines: KeyLine[]
  /** Some occurrence of the key is not a single-line scalar. */
  readOnly: boolean
}

function locateKey(lines: Line[], region: MapRegion | null, key: string): Located {
  const found: KeyLine[] = []
  let readOnly = false
  const consider = (i: number) => {
    const scan = scanKeyLine(lines, i, key)
    if (!scan) return
    if (scan.ok) found.push(scan.line)
    else readOnly = true
  }
  for (let i = 0; i < lines.length; i++) {
    const inRegion = region !== null && i >= region.header && i < region.end
    if (!inRegion) {
      if (!/^\s/.test(lines[i].content)) consider(i)
    } else if (region && i >= region.start && region.childIndent !== null && indentOf(lines[i].content) === region.childIndent) {
      consider(i)
    }
  }
  return { lines: found, readOnly }
}

function rewriteValue(line: KeyLine, scalar: string): string {
  const gap = line.leading || ' '
  if (!line.trailing) return `${line.prefix}${gap}${scalar}`
  const comment = /^(\s*)(#.*)$/.exec(line.trailing)
  if (!comment) return `${line.prefix}${gap}${scalar}${line.trailing}`
  // Keep a trailing comment in its column when the new value leaves room.
  const oldColumn = line.prefix.length + gap.length + line.valueText.length + comment[1].length
  const newEnd = line.prefix.length + gap.length + scalar.length
  const spaces = line.valueText ? Math.max(1, oldColumn - newEnd) : 1
  return `${line.prefix}${gap}${scalar}${' '.repeat(spaces)}${comment[2]}`
}

/** Canonical JSON (sorted keys) for comparing parse results. */
function canonical(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'undefined'
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  const obj = value as Record<string, unknown>
  return `{${Object.keys(obj).sort().map(k => `${JSON.stringify(k)}:${canonical(obj[k])}`).join(',')}}`
}

function isPlainMap(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export type ConfigEditErrorCode = 'UNSAFE_EDIT' | 'PARSE_ERROR' | 'NOT_ALLOWED' | 'INVALID_VALUE'

export type ConfigEditResult =
  /** `added` = the key was not in the file before (a new line was written). */
  | { ok: true; text: string; added: boolean }
  | { ok: false; code: ConfigEditErrorCode; message: string }

export interface ConfigEdit {
  key: string
  op: 'set' | 'remove'
  /** For `set`: the value (checked by the caller with `checkConfigValue`; the basic checks run here too). */
  value?: string
  /** Whether a key not in the file may be added (the host allows it only for keys of the CT table). */
  allowAdd?: boolean
}

function parseConfig(body: string): { ok: true; data: Record<string, unknown> } | { ok: false; message: string } {
  let data: unknown
  try {
    data = yaml.load(body, { schema: yaml.CORE_SCHEMA })
  } catch (err) {
    return { ok: false, message: `YAML parse error: ${err instanceof Error ? err.message.split('\n')[0] : String(err)}` }
  }
  if (data == null) return { ok: true, data: {} }
  if (!isPlainMap(data)) return { ok: false, message: 'config is not a map' }
  return { ok: true, data }
}

/** Whether the parsed file has `key` at the top level or in the `control-tower` map. */
function hasKey(data: Record<string, unknown>, key: string): boolean {
  if (Object.prototype.hasOwnProperty.call(data, key)) return true
  const nested = data['control-tower']
  return isPlainMap(nested) && Object.prototype.hasOwnProperty.call(nested, key)
}

/**
 * Which keys of a layer file BAT can edit: `editable: false` = its value is not a single-line
 * scalar (W2 shows "edit the file directly"). `PARSE_ERROR` = the whole layer is read-only.
 */
export function inspectTowerConfigText(text: string):
  | { ok: true; keys: Map<string, { editable: boolean }> }
  | { ok: false; code: 'PARSE_ERROR'; message: string } {
  const body = text.startsWith('\uFEFF') ? text.slice(1) : text
  const parsed = parseConfig(body)
  if (!parsed.ok) return { ok: false, code: 'PARSE_ERROR', message: parsed.message }
  const lines = splitLines(body)
  const region = findMapRegion(lines)
  const keys = new Map<string, { editable: boolean }>()
  const names = new Set<string>(Object.keys(parsed.data).filter(k => k !== 'control-tower'))
  const nested = parsed.data['control-tower']
  if (isPlainMap(nested)) for (const k of Object.keys(nested)) names.add(k)
  for (const key of names) {
    if (!CONFIG_KEY_RE.test(key)) {
      keys.set(key, { editable: false })
      continue
    }
    const located = locateKey(lines, region, key)
    keys.set(key, { editable: !located.readOnly && located.lines.length > 0 })
  }
  return { ok: true, keys }
}

/**
 * Sets or removes one key in a layer file's text (see the file header for the layout rules).
 * The result is verified: parsed again with `CORE_SCHEMA`, it must equal the original parse with
 * only the target key changed, or the edit is refused with `UNSAFE_EDIT`.
 */
export function editTowerConfigText(text: string, edit: ConfigEdit): ConfigEditResult {
  const { key, op } = edit
  if (!isWritableConfigKey(key)) return { ok: false, code: 'NOT_ALLOWED', message: 'not a writable key' }
  if (op !== 'set' && op !== 'remove') return { ok: false, code: 'NOT_ALLOWED', message: 'unknown operation' }
  let scalar = ''
  let typed: unknown
  if (op === 'set') {
    const problem = basicConfigValueProblem(edit.value)
    if (problem) return { ok: false, code: 'INVALID_VALUE', message: problem }
    scalar = scalarForConfig(edit.value as string)
    const loaded = loadScalar(scalar)
    if (!loaded || String(loaded.value) !== edit.value) {
      return { ok: false, code: 'UNSAFE_EDIT', message: 'value does not read back as written' }
    }
    typed = loaded.value
  }

  const bom = text.startsWith('\uFEFF')
  const body = bom ? text.slice(1) : text
  const parsed = parseConfig(body)
  if (!parsed.ok) return { ok: false, code: 'PARSE_ERROR', message: parsed.message }
  const original = parsed.data
  const lines = splitLines(body)
  const eol = dominantEol(lines)
  const region = findMapRegion(lines)
  const nested = original['control-tower']
  if (region === null && nested !== undefined && isPlainMap(nested)) {
    return { ok: false, code: 'UNSAFE_EDIT', message: 'control-tower map is not in block form' }
  }
  const located = locateKey(lines, region, key)
  if (located.readOnly) return { ok: false, code: 'UNSAFE_EDIT', message: 'value is not a single-line scalar' }
  const existed = hasKey(original, key)
  if (existed && located.lines.length === 0) {
    return { ok: false, code: 'UNSAFE_EDIT', message: 'key line not found' }
  }

  const expected = JSON.parse(JSON.stringify(original)) as Record<string, unknown>
  let added = false

  if (op === 'set') {
    if (existed) {
      for (const line of located.lines) lines[line.index].content = rewriteValue(line, scalar)
      if (Object.prototype.hasOwnProperty.call(expected, key)) expected[key] = typed
      const map = expected['control-tower']
      if (isPlainMap(map) && Object.prototype.hasOwnProperty.call(map, key)) map[key] = typed
    } else {
      if (!edit.allowAdd) return { ok: false, code: 'NOT_ALLOWED', message: 'key not in this layer' }
      added = true
      if (region !== null) {
        const indent = ' '.repeat(region.childIndent ?? 2)
        let after = region.header
        for (let i = region.start; i < region.end; i++) if (isContent(lines[i])) after = i
        insertAfter(lines, after, `${indent}${key}: ${scalar}`, eol)
        expected['control-tower'] = { ...(isPlainMap(nested) ? nested : {}), [key]: typed }
      } else if (Object.keys(original).length === 0) {
        appendLines(lines, ['control-tower:', `  ${key}: ${scalar}`], eol)
        expected['control-tower'] = { [key]: typed }
      } else {
        appendLines(lines, [`${key}: ${scalar}`], eol)
        expected[key] = typed
      }
    }
  } else {
    if (!existed) return { ok: false, code: 'NOT_ALLOWED', message: 'key not in this layer' }
    const drop = new Set(located.lines.map(l => l.index))
    // A `control-tower:` header left without entries goes too (it would read as `control-tower: null`).
    if (region !== null) {
      let entriesLeft = false
      for (let i = region.start; i < region.end; i++) if (isContent(lines[i]) && !drop.has(i)) entriesLeft = true
      if (!entriesLeft && isPlainMap(nested) && Object.keys(nested).length > 0) drop.add(region.header)
    }
    removeLines(lines, drop)
    delete expected[key]
    const map = expected['control-tower']
    if (isPlainMap(map)) {
      delete map[key]
      if (region !== null && drop.has(region.header)) delete expected['control-tower']
    }
  }

  const newBody = lines.map(l => l.content + l.eol).join('')
  const reparsed = parseConfig(newBody)
  if (!reparsed.ok || canonical(reparsed.data) !== canonical(expected)) {
    return { ok: false, code: 'UNSAFE_EDIT', message: 'the edited file reads back differently' }
  }
  return { ok: true, text: (bom ? '\uFEFF' : '') + newBody, added }
}

/** Inserts a line after `index`; the new line takes over that line's line ending. */
function insertAfter(lines: Line[], index: number, content: string, eol: string): void {
  if (index < 0) {
    lines.unshift({ content, eol: lines.length > 0 ? eol : '' })
    return
  }
  const line = lines[index]
  const newLine: Line = { content, eol: line.eol }
  if (!line.eol) line.eol = eol
  lines.splice(index + 1, 0, newLine)
}

/** Appends lines at the end, after one blank line when the file ends with content. */
function appendLines(lines: Line[], contents: string[], eol: string): void {
  const endsWithNewline = lines.length === 0 || lines[lines.length - 1].eol !== ''
  if (lines.length > 0) {
    const last = lines[lines.length - 1]
    if (!last.eol) last.eol = eol
    if (last.content.trim() !== '') lines.push({ content: '', eol })
  }
  contents.forEach((content, i) => {
    const isLast = i === contents.length - 1
    lines.push({ content, eol: isLast && !endsWithNewline ? '' : eol })
  })
}

/** Removes lines; the file keeps its "no newline at the end" when the last line goes. */
function removeLines(lines: Line[], drop: Set<number>): void {
  const lastIndex = lines.length - 1
  const lastHadNoEol = lastIndex >= 0 && lines[lastIndex].eol === ''
  for (const index of [...drop].sort((a, b) => b - a)) lines.splice(index, 1)
  if (lastHadNoEol && drop.has(lastIndex) && lines.length > 0) lines[lines.length - 1].eol = ''
}
