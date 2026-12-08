/**
 * PLAN-074 / T1073 (CT 6.8.0-pre.1 `inbox_features: prefix` + top-level `id_prefix`):
 *
 *   - `inboxIdPrefix`: only `prefix` flag + a top-level string matching `^[A-Z]{2,4}$`; anything else
 *     (no flag, no key, lower case, 1 / 5 letters, digits, not a string, under `next_ids`) → undefined
 *   - `parseTowerInboxLists` / `parseTowerStateInbox` set `idPrefix`; ids, `menu_open`, `next_ids`, counts and
 *     `features` (INBOX_FEATURES fixed, as T0968's `menu`) unchanged; nothing skipped for a bad prefix
 *   - `displayInboxId` / `displayNextIdValue`: display only; the answer lines stay short (`U-48：A`)
 *   - CT's three 6.8.0-pre.1 example state files (copied byte for byte, fixtures README)
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseTowerState, parseTowerStateInbox, towerStateBatContract } from '../ct-tower-overview'
import {
  ID_PREFIX,
  INBOX_FEATURES,
  INBOX_PREFIX_FEATURE,
  awaitingAnswerText,
  actionAnswerText,
  dismissAnswerText,
  displayInboxId,
  displayNextIdValue,
  hasInboxPrefixFeature,
  inboxIdPrefix,
  inboxMenuInfo,
  multiAnswerText,
  parseTowerInboxLists,
  parseWaitingUser,
} from '../tower-inbox'

const FIXTURES = join(__dirname, '..', '..', 'types', '__tests__', 'fixtures', 'ct-tower-state-v680')
const read = (name: string) => readFileSync(join(FIXTURES, name), 'utf8')

const ALL = ['recommended', 'dismiss', 'multi', 'menu', 'prefix']

const STATE = (head: string) => `---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
${head}
next_ids:
  user: "U-50"
  action: "A-4"
awaiting_user:
  - id: "U-48"
    summary: "made-up question 48"
    options: ["A 甲", "B 乙"]
user_actions:
  - id: "A-3"
    title: "made-up action 3"
---
# 塔台
`

describe('inboxIdPrefix (the reader rule of CT memory-protocol.md〈專案前綴〉第 4 點)', () => {
  it('flag + valid top-level value → the prefix', () => {
    for (const value of ['XX', 'ABC', 'WXYZ']) {
      expect(inboxIdPrefix({ inbox_features: ALL, id_prefix: value })).toBe(value)
    }
    expect(inboxIdPrefix({ inbox_features: ['prefix'], id_prefix: 'XX' })).toBe('XX')
    expect(inboxIdPrefix({ inbox_features: [' prefix '], id_prefix: 'XX' })).toBe('XX')
  })

  it('no flag, no key, an invalid value or a value under next_ids → undefined', () => {
    expect(inboxIdPrefix({ inbox_features: ['recommended', 'dismiss', 'multi', 'menu'], id_prefix: 'XX' })).toBeUndefined()
    expect(inboxIdPrefix({ id_prefix: 'XX' })).toBeUndefined()
    expect(inboxIdPrefix({ inbox_features: 'prefix', id_prefix: 'XX' })).toBeUndefined()
    expect(inboxIdPrefix({ inbox_features: ['PREFIX'], id_prefix: 'XX' })).toBeUndefined()
    expect(inboxIdPrefix({ inbox_features: ALL })).toBeUndefined()
    for (const value of ['xx', 'Xx', 'X', 'ABCDE', 'X1', '12', ' XX', 'XX ', 'X-Y', '', 12, true, null, ['XX'], { v: 'XX' }]) {
      expect(inboxIdPrefix({ inbox_features: ALL, id_prefix: value })).toBeUndefined()
    }
    expect(inboxIdPrefix({ inbox_features: ALL, next_ids: { id_prefix: 'XX' } })).toBeUndefined()
    for (const raw of [undefined, null, 'XX', ['XX'], 3]) expect(inboxIdPrefix(raw)).toBeUndefined()
  })

  it('flag helper and constants', () => {
    expect(INBOX_PREFIX_FEATURE).toBe('prefix')
    expect(hasInboxPrefixFeature(ALL)).toBe(true)
    expect(hasInboxPrefixFeature(['menu'])).toBe(false)
    expect(hasInboxPrefixFeature(undefined)).toBe(false)
    expect(ID_PREFIX.test('XX')).toBe(true)
    // the fixed feature list does not change (T0922 / T0938 / T0968 assertions stay)
    expect(INBOX_FEATURES).toEqual(['recommended', 'dismiss', 'multi'])
  })
})

describe('displayInboxId / displayNextIdValue (display only)', () => {
  it('long form with a prefix, short without', () => {
    expect(displayInboxId('U-48', 'XX')).toBe('XX-U-48')
    expect(displayInboxId('A-3', 'XX')).toBe('XX-A-3')
    expect(displayInboxId('U-48', undefined)).toBe('U-48')
    expect(displayInboxId('U-48', null)).toBe('U-48')
    expect(displayInboxId('U-48', '')).toBe('U-48')
  })

  it('next_ids: user / action only, and only their id shapes', () => {
    expect(displayNextIdValue('user', 'U-50', 'XX')).toBe('XX-U-50')
    expect(displayNextIdValue('action', 'A-4', 'XX')).toBe('XX-A-4')
    expect(displayNextIdValue('workorder', 'XX-T0131', 'XX')).toBe('XX-T0131')
    expect(displayNextIdValue('decision', 'D046', 'XX')).toBe('D046')
    expect(displayNextIdValue('user', 'U50', 'XX')).toBe('U50')
    expect(displayNextIdValue('action', 'U-50', 'XX')).toBe('U-50')
    expect(displayNextIdValue('user', 'U-50', undefined)).toBe('U-50')
  })

  it('the answer lines stay short whatever the prefix', () => {
    expect(awaitingAnswerText('U-48', 'A')).toBe('U-48：A')
    expect(actionAnswerText('A-3', 'done')).toBe('A-3：完成')
    expect(dismissAnswerText(['U-1', 'U-3'], 'awaiting')).toBe('U-1、U-3：放棄')
    expect(multiAnswerText('U-49', ['B', 'A'], [{ code: 'A', label: 'A x', text: 'x' }, { code: 'B', label: 'B y', text: 'y' }] as never))
      .toBe('U-49：A、B')
  })
})

describe('parseTowerInboxLists / parseTowerStateInbox with a prefix', () => {
  it('flag + valid → idPrefix; ids, counts, features, next ids unchanged', () => {
    const lists = parseTowerStateInbox(STATE(`inbox_features: ${JSON.stringify(ALL)}\nid_prefix: "XX"`))!
    expect(lists.idPrefix).toBe('XX')
    expect(lists.awaiting.map(item => item.id)).toEqual(['U-48'])
    expect(lists.actions.map(item => item.id)).toEqual(['A-3'])
    expect(lists.nextUser).toBe('U-50')
    expect(lists.nextAction).toBe('A-4')
    expect(lists.features).toEqual(['recommended', 'dismiss', 'multi'])
    expect(lists.skipped).toEqual({ awaiting: 0, actions: 0, reminders: 0 })
  })

  it.each([
    ['no flag', 'inbox_features: ["recommended", "dismiss", "multi", "menu"]\nid_prefix: "XX"'],
    ['flag, no key', `inbox_features: ${JSON.stringify(ALL)}`],
    ['lower case', `inbox_features: ${JSON.stringify(ALL)}\nid_prefix: "xx"`],
    ['five letters', `inbox_features: ${JSON.stringify(ALL)}\nid_prefix: "ABCDE"`],
    ['digits', `inbox_features: ${JSON.stringify(ALL)}\nid_prefix: "X1"`],
    ['a number', `inbox_features: ${JSON.stringify(ALL)}\nid_prefix: 12`],
    ['a list', `inbox_features: ${JSON.stringify(ALL)}\nid_prefix: ["XX"]`],
    ['under next_ids', `inbox_features: ${JSON.stringify(ALL)}\nsession: "s"`],
  ])('%s → no prefix, same items, nothing skipped', (_name, head) => {
    const text = _name === 'under next_ids'
      ? STATE(head).replace('next_ids:\n', 'next_ids:\n  id_prefix: "XX"\n')
      : STATE(head)
    const lists = parseTowerStateInbox(text)!
    expect(lists).not.toBeNull()
    expect(lists.idPrefix).toBeUndefined()
    expect(lists.awaiting.map(item => item.id)).toEqual(['U-48'])
    expect(lists.actions.map(item => item.id)).toEqual(['A-3'])
    expect(lists.skipped).toEqual({ awaiting: 0, actions: 0, reminders: 0 })
    const parsed = parseTowerState(text)
    expect(parsed.kind).toBe('summary')
    if (parsed.kind === 'summary') expect(parsed.summary.idPrefix).toBeUndefined()
  })

  it('the overview summary carries the same prefix', () => {
    const parsed = parseTowerState(STATE(`inbox_features: ${JSON.stringify(ALL)}\nid_prefix: "XX"`))
    expect(parsed.kind).toBe('summary')
    if (parsed.kind !== 'summary') return
    expect(parsed.summary.idPrefix).toBe('XX')
    expect(parsed.summary.nextIds).toEqual([{ key: 'user', value: 'U-50' }, { key: 'action', value: 'A-4' }])
  })

  it('a plain map without the flag (CT 6.7.x) is exactly as before', () => {
    expect(parseTowerInboxLists({ id_prefix: 'XX', awaiting_user: [{ id: 'U-1', summary: 's' }] }).idPrefix).toBeUndefined()
  })
})

describe('CT 6.8.0-pre.1 example tower-state-v680-prefix.md', () => {
  const text = read('tower-state-v680-prefix.md')

  it('prefix XX; every machine id stays short', () => {
    const parsed = parseTowerState(text)
    expect(towerStateBatContract(parsed)).toBe(2)
    expect(parsed.kind === 'summary' && parsed.summary.idPrefix).toBe('XX')
    const lists = parseTowerStateInbox(text)!
    expect(lists.idPrefix).toBe('XX')
    expect(lists.awaiting.map(item => item.id)).toEqual(['U-48', 'U-49'])
    expect(lists.awaiting.map(item => displayInboxId(item.id, lists.idPrefix))).toEqual(['XX-U-48', 'XX-U-49'])
    expect(lists.awaiting[1].multi).toBe(true)
    expect(lists.actions.map(item => displayInboxId(item.id, lists.idPrefix))).toEqual(['XX-A-3'])
    expect(lists.menuOpen).toEqual({ ids: ['U-48', 'U-49'], openedAt: '2026-12-08T14:30:12+08:00' })
    expect(inboxMenuInfo(lists)).toEqual({ ids: ['U-48', 'U-49'], openedAt: '2026-12-08T14:30:12+08:00' })
    expect(lists.nextUser).toBe('U-50')
    expect(lists.nextAction).toBe('A-4')
    expect(lists.skipped).toEqual({ awaiting: 0, actions: 0, reminders: 0 })
    // work order `waiting_user` stays short; the long form is not a valid value
    expect(parseWaitingUser('U-48')).toBe('U-48')
    expect(parseWaitingUser('XX-U-48')).toBeNull()
  })
})

describe('CT 6.8.0-pre.1 example tower-state-v680-no-prefix.md', () => {
  it('flag, no id_prefix → short, same items', () => {
    const text = read('tower-state-v680-no-prefix.md')
    const parsed = parseTowerState(text)
    expect(parsed.kind === 'summary' && parsed.summary.idPrefix).toBeUndefined()
    const lists = parseTowerStateInbox(text)!
    expect(lists.idPrefix).toBeUndefined()
    expect(lists.awaiting.map(item => displayInboxId(item.id, lists.idPrefix))).toEqual(['U-48', 'U-49'])
    expect(lists.actions.map(item => displayInboxId(item.id, lists.idPrefix))).toEqual(['A-3'])
    expect(lists.menuOpen).toEqual({ ids: ['U-48', 'U-49'], openedAt: '2026-12-08T14:30:12+08:00' })
    expect(lists.skipped).toEqual({ awaiting: 0, actions: 0, reminders: 0 })
  })
})

describe('CT 6.8.0-pre.1 example tower-state-v680-prefix-ignored.md', () => {
  it('id_prefix without the prefix flag → ignored, the item still listed', () => {
    const lists = parseTowerStateInbox(read('tower-state-v680-prefix-ignored.md'))!
    expect(lists.idPrefix).toBeUndefined()
    expect(lists.awaiting.map(item => item.id)).toEqual(['U-49'])
    expect(lists.skipped.awaiting).toBe(0)
  })
})
