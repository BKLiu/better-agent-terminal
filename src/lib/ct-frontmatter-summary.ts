/**
 * T0998 (D568 / D569 / D570): the 指揮塔 card tooltip and the short frontmatter table shown in an
 * expanded card of the「工單」「臭蟲」「待辦池」tabs. Pure functions; every value is rendered as a
 * React text node. The full file stays behind the existing「瀏覽檔案」button.
 *
 * Rules:
 *   - Only the keys listed in `CT_FRONTMATTER_SUMMARY_KEYS` (one list per kind), in that order.
 *     A key missing from the frontmatter is not listed; a dotted key (`links.discovered_in`) reads
 *     a nested object.
 *   - Empty values (null, '', [], {}) are `—`; an array is one line (`a, b`); an object is
 *     `k: v; k2: v2`.
 *   - A value longer than `CT_FRONTMATTER_VALUE_MAX_CHARS` is cut with `…`; the row keeps the full
 *     text for its tooltip.
 */
import { extractFrontmatterBlock, parseFrontmatterYaml, type CtFrontmatterV1Base } from '../utils/ct-frontmatter'

export type CtFrontmatterSummaryKind = 'workorder' | 'bug' | 'plan'

/** The only place that decides which frontmatter keys the cards show (D569). */
export const CT_FRONTMATTER_SUMMARY_KEYS: Readonly<Record<CtFrontmatterSummaryKind, readonly string[]>> = {
  workorder: [
    'id', 'status', 'type', 'priority', 'sizing',
    'created_at', 'started_at', 'completed_at',
    'target_version', 'depends_on', 'isolation', 'renew_count',
  ],
  bug: ['id', 'status', 'severity', 'created_at', 'updated_at', 'impact', 'links.discovered_in'],
  plan: ['id', 'status', 'priority', 'created_at', 'updated_at'],
}

export const CT_FRONTMATTER_VALUE_MAX_CHARS = 120

export const CT_FRONTMATTER_EMPTY_VALUE = '—'

export interface CtFrontmatterRow {
  key: string
  /** Display text, cut to `CT_FRONTMATTER_VALUE_MAX_CHARS`. */
  value: string
  /** The whole value (tooltip). */
  full: string
  truncated: boolean
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)
}

/** One frontmatter value as a single line of text. */
export function formatFrontmatterValue(value: unknown): string {
  if (value === null || value === undefined) return CT_FRONTMATTER_EMPTY_VALUE
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? String(value) : value.toISOString()
  if (Array.isArray(value)) {
    return value.length === 0 ? CT_FRONTMATTER_EMPTY_VALUE : value.map(formatFrontmatterValue).join(', ')
  }
  if (isPlainObject(value)) {
    const entries = Object.entries(value)
    if (entries.length === 0) return CT_FRONTMATTER_EMPTY_VALUE
    return entries.map(([k, v]) => `${k}: ${formatFrontmatterValue(v)}`).join('; ')
  }
  const text = String(value).replace(/\s+/g, ' ').trim()
  return text === '' ? CT_FRONTMATTER_EMPTY_VALUE : text
}

/** `{ found, value }` for a top-level or dotted key. */
function lookup(frontmatter: Record<string, unknown>, key: string): { found: boolean; value?: unknown } {
  let current: unknown = frontmatter
  for (const part of key.split('.')) {
    if (!isPlainObject(current) || !Object.prototype.hasOwnProperty.call(current, part)) return { found: false }
    current = current[part]
  }
  return { found: true, value: current }
}

/**
 * Table rows for a parsed frontmatter object; anything that is not an object → no rows.
 * `skipKeys`: keys the card already shows in its own rows (not repeated in the table).
 */
export function frontmatterSummaryRows(
  frontmatter: unknown,
  kind: CtFrontmatterSummaryKind,
  skipKeys: ReadonlySet<string> = new Set(),
): CtFrontmatterRow[] {
  if (!isPlainObject(frontmatter)) return []
  const rows: CtFrontmatterRow[] = []
  for (const key of CT_FRONTMATTER_SUMMARY_KEYS[kind]) {
    if (skipKeys.has(key)) continue
    const { found, value } = lookup(frontmatter, key)
    if (!found) continue
    const full = formatFrontmatterValue(value)
    const truncated = full.length > CT_FRONTMATTER_VALUE_MAX_CHARS
    rows.push({ key, value: truncated ? `${full.slice(0, CT_FRONTMATTER_VALUE_MAX_CHARS)}…` : full, full, truncated })
  }
  return rows
}

/**
 * The frontmatter object of a BUG / PLAN file the card already read (its detail content), or null
 * when the file has no frontmatter or it does not parse (the card then shows no table).
 */
export function parseCtFrontmatterObject(content: string, kind: 'bug' | 'plan'): Record<string, unknown> | null {
  const { raw } = extractFrontmatterBlock(content)
  if (raw == null) return null
  const { data } = parseFrontmatterYaml<CtFrontmatterV1Base>(raw, kind)
  return data ? (data as unknown as Record<string, unknown>) : null
}

/** Card title tooltip: id + full title (the title text itself stays truncated). */
export function ctItemTooltip(id: string, title: string): string {
  return title ? `${id} ${title}` : id
}
