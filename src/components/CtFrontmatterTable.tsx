/**
 * T0998 (D568 / D569): short two-column table (field / value) of a CT file's frontmatter, shown in
 * an expanded card of the 指揮塔「工單」「臭蟲」「待辦池」tabs. Rows come from
 * `frontmatterSummaryRows` (`src/lib/ct-frontmatter-summary.ts`); every value is a React text
 * node (no HTML / Markdown). Clicks inside the table do not toggle the card.
 */
import { useTranslation } from 'react-i18next'
import { frontmatterSummaryRows, type CtFrontmatterSummaryKind } from '../lib/ct-frontmatter-summary'

interface CtFrontmatterTableProps {
  frontmatter: unknown
  kind: CtFrontmatterSummaryKind
  /** Keys the card already shows in its own rows. */
  skipKeys?: ReadonlySet<string>
  /** Show「完整內容請按〔瀏覽檔案〕」under the table. */
  viewFileHint?: boolean
}

export function CtFrontmatterTable({ frontmatter, kind, skipKeys, viewFileHint = false }: CtFrontmatterTableProps) {
  const { t } = useTranslation()
  const rows = frontmatterSummaryRows(frontmatter, kind, skipKeys)
  if (rows.length === 0) return null

  return (
    <div className="ct-fm-summary" onClick={e => e.stopPropagation()}>
      <table className="ct-fm-table">
        <thead>
          <tr>
            <th scope="col">{t('controlTower.frontmatter.field')}</th>
            <th scope="col">{t('controlTower.frontmatter.value')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.key} data-fm-key={row.key}>
              <th scope="row" className="ct-fm-key">{row.key}</th>
              <td className="ct-fm-value" title={row.full}>{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {viewFileHint && <div className="ct-fm-hint">{t('controlTower.frontmatter.viewFileHint')}</div>}
    </div>
  )
}
