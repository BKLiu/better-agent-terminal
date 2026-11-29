/**
 * T0998 (D568 / D569): the short frontmatter table rows and the card tooltip text.
 */
import { describe, expect, it } from 'vitest'
import {
  CT_FRONTMATTER_EMPTY_VALUE,
  CT_FRONTMATTER_SUMMARY_KEYS,
  CT_FRONTMATTER_VALUE_MAX_CHARS,
  ctItemTooltip,
  formatFrontmatterValue,
  frontmatterSummaryRows,
  parseCtFrontmatterObject,
} from '../ct-frontmatter-summary'

const WORKORDER_FM = {
  schema_version: 1,
  schema_kind: 'workorder',
  id: 'T0998',
  title: 'long title',
  type: 'feature',
  status: 'IN_PROGRESS',
  priority: 'P3',
  sizing: 'S',
  created_at: '2026-11-29T17:16:33+08:00',
  started_at: '2026-11-29T17:17:25+08:00',
  target_version: '0.8.1-pre.7',
  depends_on: [],
  related: ['a very long related entry'],
  affects_files: ['src/a.ts', 'src/b.ts'],
  renew_count: 0,
  isolation: 'worktree',
  interaction: { mode_hint: 'yolo' },
  memory_overrides: ['rule 1', 'rule 2'],
}

describe('frontmatterSummaryRows', () => {
  it('lists only the configured work order keys, in the configured order', () => {
    const rows = frontmatterSummaryRows(WORKORDER_FM, 'workorder')
    expect(rows.map(r => r.key)).toEqual([
      'id', 'status', 'type', 'priority', 'sizing', 'created_at', 'started_at',
      'target_version', 'depends_on', 'isolation', 'renew_count',
    ])
    // long fields are not listed (D569)
    for (const key of ['memory_overrides', 'related', 'affects_files', 'title', 'interaction', 'schema_version']) {
      expect(rows.some(r => r.key === key)).toBe(false)
    }
  })

  it('shows empty values as —, an array on one line, an object as k: v, numbers as text', () => {
    const rows = frontmatterSummaryRows({
      id: 'T1', status: null, type: '', depends_on: ['T0001', 'T0002'], isolation: { a: 1, b: [] }, renew_count: 0, priority: {},
    }, 'workorder')
    const byKey = Object.fromEntries(rows.map(r => [r.key, r.value]))
    expect(byKey.status).toBe(CT_FRONTMATTER_EMPTY_VALUE)
    expect(byKey.type).toBe(CT_FRONTMATTER_EMPTY_VALUE)
    expect(byKey.priority).toBe(CT_FRONTMATTER_EMPTY_VALUE)
    expect(byKey.depends_on).toBe('T0001, T0002')
    expect(byKey.isolation).toBe(`a: 1; b: ${CT_FRONTMATTER_EMPTY_VALUE}`)
    expect(byKey.renew_count).toBe('0')
  })

  it('cuts a long value and keeps the full text for the tooltip', () => {
    const long = 'x'.repeat(CT_FRONTMATTER_VALUE_MAX_CHARS + 30)
    const [row] = frontmatterSummaryRows({ target_version: long }, 'workorder')
    expect(row.truncated).toBe(true)
    expect(row.value).toBe(`${'x'.repeat(CT_FRONTMATTER_VALUE_MAX_CHARS)}…`)
    expect(row.full).toBe(long)
    const [short] = frontmatterSummaryRows({ target_version: 'v1' }, 'workorder')
    expect(short).toEqual({ key: 'target_version', value: 'v1', full: 'v1', truncated: false })
  })

  it('folds line breaks into one line', () => {
    expect(formatFrontmatterValue('a\n  b')).toBe('a b')
  })

  it('reads dotted keys for bugs and skips missing keys', () => {
    const rows = frontmatterSummaryRows({
      id: 'BUG-1', status: 'OPEN', severity: 'low', impact: null,
      reproducibility: 'long text', links: { discovered_in: 'T0993', related: ['T1'] },
    }, 'bug')
    expect(rows.map(r => [r.key, r.value])).toEqual([
      ['id', 'BUG-1'], ['status', 'OPEN'], ['severity', 'low'], ['impact', CT_FRONTMATTER_EMPTY_VALUE],
      ['links.discovered_in', 'T0993'],
    ])
  })

  it('plan keys, and skipKeys leaves out what the card already shows', () => {
    const rows = frontmatterSummaryRows({
      id: 'PLAN-1', status: 'IDEA', priority: 'high', created_at: 'c', updated_at: 'u', links: { related: ['x'] },
    }, 'plan', new Set(['created_at']))
    expect(rows.map(r => r.key)).toEqual(['id', 'status', 'priority', 'updated_at'])
    expect(CT_FRONTMATTER_SUMMARY_KEYS.plan).toContain('created_at')
  })

  it('formats a js-yaml Date and returns no rows for a non-object', () => {
    expect(formatFrontmatterValue(new Date('2026-11-29T00:00:00Z'))).toBe('2026-11-29T00:00:00.000Z')
    expect(frontmatterSummaryRows(null, 'workorder')).toEqual([])
    expect(frontmatterSummaryRows(['x'], 'bug')).toEqual([])
    expect(frontmatterSummaryRows('id: x', 'plan')).toEqual([])
  })
})

describe('parseCtFrontmatterObject', () => {
  it('returns the object for a valid file and null when there is none or it does not parse', () => {
    const bug = '---\nschema_version: 1\nschema_kind: bug\nid: BUG-1\nstatus: OPEN\n---\n\n# body\n'
    expect(parseCtFrontmatterObject(bug, 'bug')).toMatchObject({ id: 'BUG-1', status: 'OPEN' })
    expect(parseCtFrontmatterObject('# no frontmatter\n', 'bug')).toBeNull()
    expect(parseCtFrontmatterObject('---\nid: [unclosed\n---\n', 'bug')).toBeNull()
    // wrong kind (a plan read as a bug) is not used
    expect(parseCtFrontmatterObject(bug, 'plan')).toBeNull()
  })
})

describe('ctItemTooltip', () => {
  it('is the id and the full title', () => {
    expect(ctItemTooltip('T0996', '合併 ct/T0993（PLAN-071 P4）')).toBe('T0996 合併 ct/T0993（PLAN-071 P4）')
    expect(ctItemTooltip('D1', '')).toBe('D1')
  })
})
