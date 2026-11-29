/**
 * T0998 (D568 / D569 / D570): 指揮塔 cards — title tooltip (工單 / 臭蟲 / 待辦池 / 決策) and the short
 * frontmatter table in an expanded card (工單 / 臭蟲 / 待辦池). Values are text nodes; a file whose
 * frontmatter does not parse shows no table and nothing breaks.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import { ControlTowerPanel } from '../ControlTowerPanel'
import { BugTrackerView } from '../BugTrackerView'
import { BacklogView } from '../BacklogView'
import { DecisionsView } from '../DecisionsView'
import type { BugEntry } from '../../types/bug-tracker'
import type { BacklogEntry } from '../../types/backlog'

const WS = '/ws'
const CT = `${WS}/_ct-workorders`
const LONG_TITLE = '合併 ct/T0993（PLAN-071 P4 agy 當 CT 塔台）進 main，整合 worktree 驗證後 fast-forward 的很長很長的標題'

const workOrder = [
  '---',
  'schema_version: 1',
  'schema_kind: workorder',
  'id: T0996',
  `title: "${LONG_TITLE}"`,
  'type: "<b>merge</b>"',
  'status: IN_PROGRESS',
  'priority: P2',
  'sizing: S',
  'created_at: "2026-11-29T10:00:00+08:00"',
  'depends_on:',
  '  - T0993',
  '  - T0995',
  'related:',
  '  - "very long related entry"',
  'isolation:',
  'renew_count: 0',
  'memory_overrides:',
  '  - "rule one"',
  '---',
  '',
  '# T0996',
  '',
].join('\n')

const brokenWorkOrder = '---\nschema_version: 1\nschema_kind: workorder\nid: T0997\ntitle: [unclosed\n---\n\n# T0997 broken\n'

function setupPanel(files: Record<string, string>) {
  const fs = {
    readdir: vi.fn(async (dir: string) => {
      const prefix = `${dir}/`
      const names = Object.keys(files).filter(p => p.startsWith(prefix) && !p.slice(prefix.length).includes('/'))
      if (dir !== CT && names.length === 0) return []
      return names.map(p => ({ name: p.slice(prefix.length), path: p, isDirectory: false }))
    }),
    readFile: vi.fn(async (path: string) => (path in files ? { content: files[path] } : { error: 'Failed to read file' })),
    stat: vi.fn(async (path: string) => (path in files ? { mtimeMs: 0, size: 1 } : null)),
    watch: vi.fn(async () => true),
    unwatch: vi.fn(async () => true),
    resetWatch: vi.fn(async () => true),
    onChanged: vi.fn(() => () => {}),
  }
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs,
    debug: { log: vi.fn() },
    ctConfig: { readSources: vi.fn(async () => ({ global: { status: 'missing' }, defaults: { status: 'missing' } })) },
  }
  render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} onDoneWorkOrder={vi.fn()} />)
}

function setupReadFile(content: Record<string, string>) {
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs: { readFile: vi.fn(async (path: string) => (path in content ? { content: content[path] } : { error: 'Failed to read file' })) },
    debug: { log: vi.fn() },
  }
}

async function flush() {
  for (let i = 0; i < 8; i++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
  }
}

const tableRows = (root: Element) =>
  Array.from(root.querySelectorAll('.ct-fm-table tbody tr')).map(tr => [
    tr.querySelector('.ct-fm-key')!.textContent,
    tr.querySelector('.ct-fm-value')!.textContent,
  ])

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  cleanup()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

describe('工單 tab (T0998)', () => {
  it('shows the full id + title on hover and the short frontmatter table when expanded', async () => {
    setupPanel({ [`${CT}/T0996-merge.md`]: workOrder })
    await flush()

    const card = screen.getByText('T0996').closest('.ct-order-card')!
    const header = card.querySelector('.ct-order-header')!
    expect(header.getAttribute('title')).toBe(`T0996 ${LONG_TITLE}`)
    // the title text itself is unchanged (still truncated by CSS)
    expect(card.querySelector('.ct-order-title')!.textContent).toBe(LONG_TITLE)
    expect(card.querySelector('.ct-fm-table')).toBeNull()

    fireEvent.click(card)
    // existing rows stay first
    expect(card.querySelector('.ct-detail-row')!.textContent).toContain(en.controlTower.created)
    expect(tableRows(card)).toEqual([
      ['id', 'T0996'],
      ['status', 'IN_PROGRESS'],
      ['type', '<b>merge</b>'],
      ['priority', 'P2'],
      ['depends_on', 'T0993, T0995'],
      ['isolation', '—'],
      ['renew_count', '0'],
    ])
    // created_at / sizing have their own rows above; long fields are not listed
    expect(card.textContent).not.toContain('memory_overrides')
    expect(card.textContent).not.toContain('very long related entry')
    // HTML is text, not markup
    expect(card.querySelector('.ct-fm-table b')).toBeNull()
    expect(card.querySelector('.ct-fm-hint')!.textContent).toBe(en.controlTower.frontmatter.viewFileHint)
    // buttons unchanged
    expect(card.querySelector('.ct-done-btn')).toBeTruthy()
    expect(card.querySelector('.ct-view-file-btn')).toBeTruthy()

    // a click inside the table does not collapse the card
    fireEvent.click(card.querySelector('.ct-fm-value')!)
    expect(card.querySelector('.ct-fm-table')).toBeTruthy()
    fireEvent.click(header)
    expect(card.querySelector('.ct-order-detail')).toBeNull()
  })

  it('a work order whose frontmatter does not parse shows no table and still expands', async () => {
    setupPanel({ [`${CT}/T0997-broken.md`]: brokenWorkOrder })
    await flush()
    const card = screen.getByText('T0997').closest('.ct-order-card')!
    expect(card.querySelector('.ct-order-header')!.getAttribute('title')).toMatch(/^T0997 /)
    fireEvent.click(card)
    expect(card.querySelector('.ct-order-detail')).toBeTruthy()
    expect(card.querySelector('.ct-fm-table')).toBeNull()
  })
})

const bug: BugEntry = {
  id: 'BUG-241',
  filename: 'BUG-241-x.md',
  title: 'e2e t0787 ⑤ 失敗：很長很長的臭蟲標題',
  severity: 'Low',
  status: 'FIXING',
  reportedAt: '2026-11-29',
  isArchived: false,
  linkPath: 'BUG-241-x.md',
}

const plan: BacklogEntry = {
  id: 'PLAN-071',
  filename: 'PLAN-071-x.md',
  title: '支援 Google Antigravity CLI（agy）的很長很長的計畫標題',
  priority: 'Medium',
  status: 'IN_PROGRESS',
  createdAt: '2026-11-29',
  isArchived: false,
  linkPath: 'PLAN-071-x.md',
}

describe('臭蟲 tab (T0998 addendum #1)', () => {
  it('tooltip and the bug table from the file it already reads', async () => {
    setupReadFile({
      [`${CT}/BUG-241-x.md`]: [
        '---', 'schema_version: 1', 'schema_kind: bug', 'id: BUG-241', 'title: "t"', 'status: FIXING', 'severity: low',
        'reproducibility: "long repro text"', 'created_at: "2026-11-29T17:07:58+08:00"', 'updated_at: "2026-11-29T17:08:00+08:00"',
        'impact:', 'links:', '  discovered_in: "<i>T0993</i>"', '  related: [T0993, T0787]', '---', '', '# BUG-241', '',
      ].join('\n'),
    })
    render(<BugTrackerView bugs={[bug]} loading={false} ctDirPath={CT} showArchived={false} onShowArchivedChange={() => {}} />)
    const item = screen.getByText('BUG-241').closest('.ct-bug-item')!
    expect(item.querySelector('.ct-bug-header')!.getAttribute('title')).toBe(`BUG-241 ${bug.title}`)

    fireEvent.click(item)
    await flush()
    expect(tableRows(item)).toEqual([
      ['id', 'BUG-241'],
      ['status', 'FIXING'],
      ['severity', 'low'],
      ['updated_at', '2026-11-29T17:08:00+08:00'],
      ['impact', '—'],
      ['links.discovered_in', '<i>T0993</i>'],
    ])
    expect(item.querySelector('.ct-fm-table i')).toBeNull()
    expect(item.querySelector('.ct-fm-table')!.textContent).not.toContain('long repro text')
    // existing detail (markdown + 瀏覽檔案) still there
    expect(item.querySelector('.ct-bug-markdown')).toBeTruthy()
    expect(item.querySelector('.ct-view-file-btn')).toBeTruthy()
  })

  it('a bug file without frontmatter or unreadable shows no table', async () => {
    setupReadFile({})
    render(<BugTrackerView bugs={[bug]} loading={false} ctDirPath={CT} showArchived={false} onShowArchivedChange={() => {}} />)
    const item = screen.getByText('BUG-241').closest('.ct-bug-item')!
    fireEvent.click(item)
    await flush()
    expect(item.querySelector('.ct-bug-detail')).toBeTruthy()
    expect(item.querySelector('.ct-fm-table')).toBeNull()
  })
})

describe('待辦池 tab (T0998 addendum #1)', () => {
  it('tooltip and the plan table', async () => {
    setupReadFile({
      [`${CT}/PLAN-071-x.md`]: [
        '---', 'schema_version: 1', 'schema_kind: plan', 'id: PLAN-071', 'title: "t"', 'status: IN_PROGRESS', 'priority: medium',
        'created_at: "2026-11-29T14:26:33+08:00"', 'updated_at: "2026-11-29T15:00:00+08:00"',
        'links:', '  related: [T0985, T0986]', '---', '', '# PLAN-071', '',
      ].join('\n'),
    })
    render(<BacklogView entries={[plan]} loading={false} ctDirPath={CT} showArchived={false} onShowArchivedChange={() => {}} />)
    const item = screen.getByText('PLAN-071').closest('.ct-backlog-item')!
    expect(item.querySelector('.ct-backlog-header')!.getAttribute('title')).toBe(`PLAN-071 ${plan.title}`)

    fireEvent.click(item)
    await flush()
    expect(tableRows(item)).toEqual([
      ['id', 'PLAN-071'],
      ['status', 'IN_PROGRESS'],
      ['priority', 'medium'],
      ['updated_at', '2026-11-29T15:00:00+08:00'],
    ])
    expect(item.querySelector('.ct-plan-markdown')).toBeTruthy()
  })
})

describe('決策 tab (T0998 addendum #2)', () => {
  it('tooltip only, no table', () => {
    const title = '使用者：「決策則只加 Tooltip」很長很長的決策標題'
    render(<DecisionsView decisions={[{ id: 'D570', date: '2026-11-29', title }]} loading={false} rawContent="## D570：x\n\nbody\n" />)
    const header = screen.getByText('D570').closest('.ct-decision-header')!
    expect(header.getAttribute('title')).toBe(`D570 ${title}`)
    fireEvent.click(header)
    expect(document.querySelector('.ct-fm-table')).toBeNull()
  })
})
