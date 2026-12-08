/**
 * PLAN-074 / T1073 (CT 6.8.0-pre.1 `inbox_features: prefix` + top-level `id_prefix`): the「待辦」(Inbox) tab
 * and the overview, with CT's own example state files (fixtures README).
 *
 *   - with the prefix: the rows say `XX-U-48` / `XX-U-49` / `XX-A-3` (also the check box label, the option
 *     group label, the batch confirmation, 最近已結); every `data-*` hook stays short
 *   - what is sent stays short (`U-48：A`, `U-49：A、B`, `A-3：完成`, `U-48、U-49：放棄`) with `menu_open`'s short
 *     ids; the「已送出」record is kept under the short id and its line is the short line
 *   - without the prefix (CT example without `id_prefix`, or `id_prefix` without the flag): shown exactly as before
 *   - the overview's `next_ids` chips: `user` / `action` with the prefix, the others as written
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import { InboxPanel } from '../InboxPanel'
import { TowerOverview } from '../TowerOverview'
import { workspaceStore } from '../../stores/workspace-store'
import { applyTowerContract, resetTowerContractStore } from '../../stores/tower-contract-store'
import { resetNotifyHoldStore } from '../../stores/notify-hold-store'
import { resetTerminalAttention } from '../../stores/terminal-attention-store'
import { EMPTY_INBOX_FILES, resetInboxStore, setInboxFiles, type InboxFiles } from '../../stores/inbox-store'
import { getInboxSentMap, resetInboxSentStore } from '../../stores/inbox-sent-store'
import { resetDirWatches } from '../../stores/ct-dir-watch'
import { parseTowerState, parseTowerStateInbox } from '../../lib/ct-tower-overview'
import type { Workspace } from '../../types'

const FIXTURES = join(__dirname, '..', '..', 'types', '__tests__', 'fixtures', 'ct-tower-state-v680')
const read = (name: string) => readFileSync(join(FIXTURES, name), 'utf8')
const PREFIX = read('tower-state-v680-prefix.md')
const NO_PREFIX = read('tower-state-v680-no-prefix.md')
const IGNORED = read('tower-state-v680-prefix-ignored.md')

const WS_DIR = '/tmp/t1073-ws'
const MENU = { ids: ['U-48', 'U-49'], openedAt: '2026-12-08T14:30:12+08:00' }

function files(state: string): InboxFiles {
  return {
    ...EMPTY_INBOX_FILES,
    hasCtDir: true,
    state: { status: 'loaded', parsed: parseTowerState(state) },
    lists: parseTowerStateInbox(state),
    waitingOrders: [],
    userInbox: 'on',
  }
}

let ws: Workspace
let answer: ReturnType<typeof vi.fn>

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  answer = vi.fn(async () => ({ ok: true }))
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    fs: { readdir: vi.fn(async () => []), readFile: vi.fn(async () => ({ error: 'x' })), stat: vi.fn(async () => null), watch: vi.fn(async () => true), unwatch: vi.fn(async () => true), resetWatch: vi.fn(async () => true), onChanged: vi.fn(() => () => {}) },
    debug: { log: vi.fn() },
    pty: { onNotifyHoldChanged: vi.fn(() => () => {}), notifyHoldList: vi.fn(async () => []) },
    ctConfig: { readSources: vi.fn(async () => ({ global: { status: 'missing' }, defaults: { status: 'missing' } })) },
    towerInbox: { answer },
  }
  ws = workspaceStore.addWorkspace('T1073', WS_DIR)
})

afterEach(async () => {
  cleanup()
  act(() => {
    workspaceStore.removeWorkspace(ws.id)
    resetTowerContractStore()
    resetNotifyHoldStore()
    resetInboxStore()
    resetInboxSentStore()
    resetTerminalAttention()
  })
  resetDirWatches()
  delete (window as unknown as { electronAPI?: unknown }).electronAPI
})

function tower() {
  const terminal = workspaceStore.addTerminal(ws.id, 'claude-cli')
  workspaceStore.setAutoTitle(terminal.id, 'Tower')
  applyTowerContract({ id: terminal.id, role: 'tower', towerContract: 2 })
  return terminal
}

function renderPanel(state: string) {
  act(() => setInboxFiles(WS_DIR, files(state)))
  return render(<InboxPanel workspaceId={ws.id} workspaceFolderPath={WS_DIR} />)
}

const q = (selector: string) => document.querySelector(selector) as HTMLElement | null
const awaitingRow = (id: string) => q(`[data-inbox-awaiting="${id}"]`)!
const actionRow = (id: string) => q(`[data-inbox-action="${id}"]`)!
const shownId = (el: HTMLElement) => el.querySelector('.inbox-item-id')!.textContent
const flush = () => act(async () => { await new Promise(r => setTimeout(r, 0)) })
const button = (el: HTMLElement, label: string) => Array.from(el.querySelectorAll('button')).find(b => b.textContent === label) as HTMLButtonElement

describe('CT example with id_prefix "XX"', () => {
  it('the rows, labels and option groups say XX-U-n / XX-A-n; data hooks stay short', () => {
    tower()
    renderPanel(PREFIX)
    expect(shownId(awaitingRow('U-48'))).toBe('XX-U-48')
    expect(shownId(awaitingRow('U-49'))).toBe('XX-U-49')
    expect(shownId(actionRow('A-3'))).toBe('XX-A-3')
    expect(q('[data-inbox-check="U-48"]')!.getAttribute('aria-label')).toBe('Select XX-U-48')
    expect(q('[data-inbox-check="A-3"]')!.getAttribute('aria-label')).toBe('Select XX-A-3')
    expect(q('[data-inbox-option-list="U-48"]')!.getAttribute('aria-label')).toBe('XX-U-48')
    expect(q('[data-inbox-option-list="U-49"]')!.getAttribute('role')).toBe('group') // multi stays multi
    expect(q('[data-inbox-option-list="U-49"]')!.getAttribute('aria-label')).toBe('XX-U-49')
    // no element is keyed by the long form
    expect(document.querySelector('[data-inbox-awaiting^="XX-"], [data-inbox-action^="XX-"]')).toBeNull()
  })

  it('answers go out short, with menu_open short; the sent record is under the short id', async () => {
    const t1 = tower()
    renderPanel(PREFIX)
    // U-48 shows its recommended A by default
    fireEvent.click(button(awaitingRow('U-48'), en.inbox.answer.send))
    await flush()
    expect(answer).toHaveBeenLastCalledWith(t1.id, 'U-48：A', MENU)
    // U-49: multi with A and B recommended
    fireEvent.click(button(awaitingRow('U-49'), en.inbox.answer.send))
    await flush()
    expect(answer).toHaveBeenLastCalledWith(t1.id, 'U-49：A、B', MENU)
    fireEvent.click(button(actionRow('A-3'), en.inbox.action.done))
    await flush()
    expect(answer).toHaveBeenLastCalledWith(t1.id, 'A-3：完成', MENU)
    const sent = getInboxSentMap(WS_DIR)
    expect([...sent.keys()].sort()).toEqual(['A-3', 'U-48', 'U-49'])
    expect(sent.get('U-48')!.text).toBe('U-48：A')
    expect(q('[data-inbox-sent="U-48"]')!.textContent).toContain('U-48：A')
    expect(q('[data-inbox-sent="U-48"]')!.textContent).not.toContain('XX-')
  })

  it('the batch confirmation lists XX-U-n, the line sent is short', async () => {
    const t1 = tower()
    renderPanel(PREFIX)
    fireEvent.click(q('[data-inbox-dismiss-all="awaiting"]')!)
    const confirm = q('[data-inbox-dismiss-confirm]')!
    expect(confirm.getAttribute('data-inbox-dismiss-confirm')).toBe('U-48,U-49')
    expect(confirm.textContent).toContain('XX-U-48、XX-U-49')
    fireEvent.click(q('[data-inbox-dismiss-batch-send="awaiting"]')!)
    await flush()
    expect(answer).toHaveBeenLastCalledWith(t1.id, 'U-48、U-49：放棄', MENU)
  })

  it('最近已結 shows the long form', async () => {
    tower()
    renderPanel(PREFIX)
    // U-48 leaves the list
    act(() => setInboxFiles(WS_DIR, files(PREFIX.replace(/  - id: "U-48"[\s\S]*?(?=  - id: "U-49")/, ''))))
    await flush()
    const recent = [...document.querySelectorAll('.inbox-recent-item .inbox-item-id')].map(el => el.textContent)
    expect(recent).toEqual(['XX-U-48'])
  })
})

describe('no prefix → exactly as before', () => {
  it.each([
    ['CT example without id_prefix', NO_PREFIX],
    ['CT example: id_prefix without the prefix flag', IGNORED],
  ])('%s: short ids everywhere, nothing skipped', async (_name, state) => {
    const t1 = tower()
    renderPanel(state)
    const ids = [...document.querySelectorAll('[data-inbox-awaiting] .inbox-item-id')].map(el => el.textContent)
    expect(ids.length).toBeGreaterThan(0)
    expect(ids.every(id => /^U-\d+$/.test(id ?? ''))).toBe(true)
    expect(document.body.textContent).not.toContain('XX-U-')
    expect(document.body.textContent).not.toContain('XX-A-')
    expect(q('[data-inbox-skipped]')).toBeNull()
    const first = ids[0]!
    expect(q(`[data-inbox-check="${first}"]`)!.getAttribute('aria-label')).toBe(`Select ${first}`)
    fireEvent.click(button(awaitingRow(first), en.inbox.answer.send))
    await flush()
    expect(answer.mock.calls.at(-1)![1]).toBe(`${first}：A`)
    expect(answer.mock.calls.at(-1)![0]).toBe(t1.id)
  })
})

describe('overview next_ids chips', () => {
  const overview = (state: string) => render(
    <TowerOverview
      towerState={{ status: 'loaded', parsed: parseTowerState(state), mtime: null }}
      workOrders={[]}
      projectConfig={null}
      configSources={null}
      sprintStatus={null}
      ctDirPath="/tmp/t1073-ws/_ct-workorders"
      onOpenFile={() => {}}
    />,
  )
  const chips = () => [...document.querySelectorAll('.ct-overview-chip')].map(el => el.textContent)

  it('with the prefix: user / action long, workorder / decision as written', () => {
    overview(PREFIX)
    expect(chips()).toEqual(['workorder XX-T0131', 'decision D046', 'user XX-U-50', 'action XX-A-4'])
  })

  it('without: as written', () => {
    overview(NO_PREFIX)
    expect(chips()).toEqual(['workorder T0131', 'decision D046', 'user U-50', 'action A-4'])
  })
})
