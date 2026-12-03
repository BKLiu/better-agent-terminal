// @vitest-environment node
/**
 * PLAN-072 #1 / T1046: the Windows-shutdown side of UpgradeInterruptionCheck (electron/upgrade-interruption.ts) —
 * the `session-end` record used only on a start that ran the orphan cleanup (dropped when the Terminal Server
 * survived), (b′) the boot-time evidence without a record, the upgrade notice winning when both apply, the notice
 * `kind: 'shutdown'`, `cause: 'shutdown'` agents (no session-start removal) and counts-only logs.
 */
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('upgrade-interruption must not import electron')
})

import { LAST_RUN_VERSION_FILE, UpgradeInterruptionCheck, writeLastRunVersion, type InterruptionKind } from '../upgrade-interruption'
import { InterruptedAgentsStore, buildInterruptedAgentSnapshot, type InterruptedAgentSource } from '../interrupted-agents'
import { SHUTDOWN_BOOT_GRACE_MS } from '../session-end-record'

const S1 = '11111111-2222-4333-8444-555555555555'
const S2 = '22222222-3333-4444-8555-666666666666'
const V = '0.8.2-pre.3'

let dir: string
let file: string
let lines: string[]
const logger = { log: (m: string) => { lines.push(m) } }

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1046-'))
  file = path.join(dir, LAST_RUN_VERSION_FILE)
  lines = []
})

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true })
})

function check(previous: string | null, current = V): UpgradeInterruptionCheck {
  if (previous) writeLastRunVersion(file, previous)
  const c = new UpgradeInterruptionCheck({ filePath: file, currentVersion: current, logger })
  c.begin()
  return c
}

const windows = [{ terminals: [
  { id: 'tower', workspaceId: 'ws', agentPreset: 'claude-cli', launchRole: 'tower', cwd: '/w' },
  { id: 'shell', workspaceId: 'ws', agentPreset: 'none', cwd: '/w' },
  { id: 'codex', workspaceId: 'ws', agentPreset: 'codex-cli', cwd: '/w' },
] }]

function finish(c: UpgradeInterruptionCheck) {
  const kinds: InterruptionKind[] = []
  let snapshot: ReturnType<typeof buildInterruptedAgentSnapshot> = []
  const sources = c.finish(windows, (list: InterruptedAgentSource[], nameOf, kind) => {
    kinds.push(kind)
    snapshot = buildInterruptedAgentSnapshot(list, { nameOf, now: 7, cause: kind })
    return snapshot.length
  })
  return { sources, kinds, snapshot }
}

const record = (over: Record<string, unknown> = {}) => ({
  version: V,
  reasons: ['shutdown'],
  ptys: [{ id: 'tower', cwd: '/w' }, { id: 'shell' }],
  claudeSessions: [{ terminalId: 'tower', name: 'ws · Tower', sessionId: S1 }],
  ...over,
})

describe('a session-end record', () => {
  it('+ orphan cleanup (same version) → a shutdown notice; N = record ∪ orphans; the record\'s claude session wins', () => {
    const c = check(V)
    c.noteSessionEnd(record())
    c.noteOrphanCleanup([{ id: 'shell' }, { id: 'codex', cwd: '/w' }], [{ terminalId: 'tower', name: null, sessionId: S2 }])
    const { sources, kinds, snapshot } = finish(c)
    expect(kinds).toEqual(['shutdown'])
    expect(sources?.map(s => s.terminalId)).toEqual(['tower', 'shell', 'codex'])
    expect(snapshot.map(a => [a.terminalId, a.agent, a.claudeSessionId, a.cause, a.role])).toEqual([
      ['tower', 'claude-cli', S1, 'shutdown', 'tower'],
      ['codex', 'codex-cli', null, 'shutdown', undefined],
    ])
    expect(c.takeNotice()).toEqual({ previousVersion: V, currentVersion: V, ptyCount: 3, agentCount: 2, kind: 'shutdown' })
    expect(c.takeNotice()).toBeNull()
    expect(lines).toEqual([`[shutdown-interruption] detected: evidence=session-end reasons=shutdown ended-ptys=3 agent-tabs=2 previous=${V} current=${V}`])
    expect(lines.join('\n')).not.toContain(S1.slice(0, 8))
    expect(lines.join('\n')).not.toContain('/w')
  })

  it('the Terminal Server survived (no orphan cleanup) → discarded with one line, no notice', () => {
    const c = check(V)
    c.noteSessionEnd(record({ reasons: ['close-app'] }))
    const { sources, kinds } = finish(c)
    expect(sources).toBeNull()
    expect(kinds).toEqual([])
    expect(c.takeNotice()).toBeNull()
    expect(lines).toEqual(['[shutdown-interruption] record discarded: no orphan cleanup (the Terminal Server survived or none ran) reasons=close-app ptys=2'])
  })

  it('reattached to the kept holder → the record is not used (the upgrade reattach notice unchanged)', () => {
    const c = check('0.8.2-pre.2')
    c.noteSessionEnd(record())
    c.noteHolderReattached(2, '0.8.2-pre.2')
    finish(c)
    expect(c.takeNotice()).toEqual({ previousVersion: '0.8.2-pre.2', currentVersion: V, ptyCount: 0, agentCount: 0, reattachedPtyCount: 2 })
    expect(lines).toContain('[shutdown-interruption] record not used: Terminal Server reattached reasons=shutdown ptys=2')
  })

  it('an upgrade on the same start → the upgrade notice wins, word for word (no kind)', () => {
    const c = check('0.8.2-pre.2')
    c.noteSessionEnd(record())
    c.noteOrphanCleanup([{ id: 'tower' }], [{ terminalId: 'tower', name: null, sessionId: S1 }])
    const { kinds, snapshot } = finish(c)
    expect(kinds).toEqual(['upgrade'])
    expect(snapshot.every(a => a.cause === 'upgrade')).toBe(true)
    expect(c.takeNotice()).toEqual({ previousVersion: '0.8.2-pre.2', currentVersion: V, ptyCount: 1, agentCount: 1 })
    expect(lines[0]).toMatch(/^\[upgrade-interruption\] detected: /)
    expect(lines[1]).toBe('[shutdown-interruption] record not used: upgrade notice reasons=shutdown ptys=2')
  })

  it('orphan cleanup but no PTY anywhere → no notice, one line', () => {
    const c = check(V)
    c.noteSessionEnd(record({ ptys: [], claudeSessions: [] }))
    c.noteOrphanCleanup([], [])
    expect(finish(c).sources).toBeNull()
    expect(c.takeNotice()).toBeNull()
    expect(lines).toEqual(['[shutdown-interruption] none: evidence=session-end reasons=shutdown ended-ptys=0'])
  })

  it('no last-run-version.json → the record\'s version names the previous run', () => {
    const c = check(null)
    c.noteSessionEnd(record({ version: '0.8.1' }))
    c.noteOrphanCleanup([{ id: 'tower' }], [])
    finish(c)
    expect(c.takeNotice()).toMatchObject({ previousVersion: '0.8.1', currentVersion: V, kind: 'shutdown' })
  })

  it('only the first record counts; ignored after finish', () => {
    const c = check(V)
    c.noteSessionEnd(record({ ptys: [{ id: 'tower' }] }))
    c.noteSessionEnd(record({ ptys: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] }))
    c.noteOrphanCleanup([], [])
    finish(c)
    expect(c.takeNotice()).toMatchObject({ ptyCount: 1 })
    c.noteSessionEnd(record())
    expect(c.takeNotice()).toBeNull()
  })
})

describe('(b′) no record: the boot time vs the old pid file', () => {
  const server = Date.parse('2026-12-02T08:49:00Z')

  it('booted after the previous server started (+ grace) → a shutdown notice, evidence=boot-time', () => {
    const c = check(V)
    c.noteOrphanCleanup([{ id: 'tower' }, { id: 'shell' }], [{ terminalId: 'tower', name: null, sessionId: S1 }])
    c.noteOrphanBootEvidence(server, server + 86_400_000)
    const { snapshot } = finish(c)
    expect(snapshot.map(a => [a.terminalId, a.claudeSessionId, a.cause])).toEqual([['tower', S1, 'shutdown']])
    expect(c.takeNotice()).toEqual({ previousVersion: V, currentVersion: V, ptyCount: 2, agentCount: 1, kind: 'shutdown' })
    expect(lines).toEqual([`[shutdown-interruption] detected: evidence=boot-time ended-ptys=2 agent-tabs=1 previous=${V} current=${V}`])
  })

  it('within the grace (a server started right after boot, then crashed) → nothing, no log (T0821 crash rule)', () => {
    const c = check(V)
    c.noteOrphanCleanup([{ id: 'tower' }], [])
    c.noteOrphanBootEvidence(server, server + SHUTDOWN_BOOT_GRACE_MS)
    expect(finish(c).sources).toBeNull()
    expect(c.takeNotice()).toBeNull()
    expect(lines).toEqual([])
  })

  it('unknown boot / mtime → nothing', () => {
    const c = check(V)
    c.noteOrphanCleanup([{ id: 'tower' }], [])
    c.noteOrphanBootEvidence(null, server)
    finish(c)
    expect(c.takeNotice()).toBeNull()
  })

  it('a version change with orphans stays an upgrade (no kind), even after a restart', () => {
    const c = check('0.8.2-pre.2')
    c.noteOrphanCleanup([{ id: 'tower' }], [])
    c.noteOrphanBootEvidence(server, server + 86_400_000)
    expect(finish(c).kinds).toEqual(['upgrade'])
    expect(c.takeNotice()).toEqual({ previousVersion: '0.8.2-pre.2', currentVersion: V, ptyCount: 1, agentCount: 1 })
  })
})

describe('InterruptedAgentsStore — shutdown entries', () => {
  const entry = (id: string) => buildInterruptedAgentSnapshot(
    [{ terminalId: id, cwd: '/w', agentPreset: 'claude-cli', startedAt: null, sessionId: S1, blockedDetection: 'none' }],
    { nameOf: () => null, now: 1, cause: 'shutdown' },
  )

  it('record(…, shutdown) emits update (no dialog on its own) and logs the source', () => {
    const store = new InterruptedAgentsStore(logger)
    const reasons: string[] = []
    store.onChange(reason => reasons.push(reason))
    store.record(entry('a'), 'shutdown')
    expect(reasons).toEqual(['update'])
    expect(lines.at(-1)).toBe('[interrupted-agents] shutdown interrupted 1 agent tab(s); listed 1')
    expect(store.get('a')?.cause).toBe('shutdown')
  })

  it('session-start does not remove a shutdown entry (the restored tab starts a new claude); pty-ended / dismissed do', () => {
    const store = new InterruptedAgentsStore(logger)
    store.record(entry('a'), 'shutdown')
    expect(store.remove('a', 'session-start')).toBe(false)
    expect(store.has('a')).toBe(true)
    expect(store.remove('a', 'dismissed')).toBe(true)
    store.record(entry('b'), 'shutdown')
    expect(store.remove('b', 'pty-ended')).toBe(true)
  })

  it('a recovery entry still leaves on session-start (T0766 unchanged)', () => {
    const store = new InterruptedAgentsStore(logger)
    store.record(buildInterruptedAgentSnapshot([{ terminalId: 'r', cwd: '/w', agentPreset: 'claude-cli', startedAt: null, sessionId: null, blockedDetection: 'none' }], { nameOf: () => null, now: 1 }))
    expect(store.remove('r', 'session-start')).toBe(true)
  })
})
