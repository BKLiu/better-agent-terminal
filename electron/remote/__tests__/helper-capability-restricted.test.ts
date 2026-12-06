// @vitest-environment node
/**
 * BUG-245 / T1007 (U-104: B, Q-1 / Q-2: A, D590): the restricted Worker capability — a panel-dispatched Worker
 * whose workspace had no (single) declared Tower. Bound to no tower; only `terminal:report-hook` and the read-only
 * queries about itself; everything else denied. Persisted (T0576) like the other roles; local and headless issue it
 * the same way; a plain tab still gets a tower capability.
 */
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { describe, expect, it } from 'vitest'
import {
  HELPER_CHANNEL_ROLES,
  HelperCapabilityRegistry,
  authorizeHelperInvoke,
  authorizeHelperListScope,
  authorizeHelperQueryTarget,
  buildLocalHelperEnv,
  helperCapabilityRoleLabel,
  helperQueryRole,
  readHelperCapabilityStore,
  writeHelperCapabilityStore,
  type HelperCapability,
} from '../helper-capability'
import { buildHeadlessHelperEnv, HEADLESS_REQUIRED_HELPER_SCRIPTS } from '../headless-entry'

const RESTRICTED: HelperCapability = { terminalId: 'panel-1', role: 'restricted' }
const ctx = { isTerminalAlive: () => false, isKnownAgent: () => true }
const reason = (d: ReturnType<typeof authorizeHelperInvoke>) => (d.ok ? 'ok' : d.reason)

/** Every helper channel with a representative payload (as a restricted Worker would send it). */
const CALLS: Array<[string, unknown[]]> = [
  ['terminal:create-agent-command', [{ id: 'new-1', skill: 'ct-exec', workorder: 'T0001' }]],
  ['terminal:create-with-command', [{ id: 'new-1', command: 'claude' }]],
  ['terminal:close-worker', [{ towerId: 'panel-1', workorder: 'T0001' }]],
  ['terminal:set-role', [{ terminalId: 'panel-1', role: 'tower' }]],
  ['terminal:new-conversation', [{ now: true, countdownSeconds: 15 }]], // T1053
  ['terminal:notify', [{ targetId: 'tower-1', message: 'T0001 完成' }]],
  ['pty:write', ['tower-1', 'x']],
  ['terminal:keypress', [{ targetId: 'tower-1', key: 'Enter' }]],
  ['terminal:whoami', [{}]],
  ['terminal:list', [{ scope: 'mine' }]],
  ['terminal:get-state', [{}]],
  ['terminal:read-output', [{}]],
  ['terminal:wait', [{}]],
  ['worktree:terminal-status', [{}]],
  ['terminal:report-hook', [{ event: 'session-start' }]],
  ['question:ask', [{ question: 'q' }]],
  ['question:cancel', [{ questionId: 'q-1' }]],
  ['question:answer', [{ towerId: 'panel-1', questionId: 'q-1' }]],
  ['question:list', [{}]],
  ['question:wait', [{ questionId: 'q-1' }]],
]

const ALLOWED = new Set([
  'terminal:whoami', 'terminal:list', 'terminal:get-state', 'terminal:read-output', 'terminal:wait',
  'worktree:terminal-status', 'terminal:report-hook',
])

describe('restricted Worker: the channel table (Q-1: A)', () => {
  it('covers every helper channel', () => {
    expect(CALLS.map(([channel]) => channel).sort()).toEqual(Object.keys(HELPER_CHANNEL_ROLES).sort())
  })

  it.each(CALLS)('%s', (channel, args) => {
    expect(reason(authorizeHelperInvoke(RESTRICTED, channel, args, ctx))).toBe(ALLOWED.has(channel) ? 'ok' : 'role-not-allowed')
  })

  it('a channel outside the table is denied as for every role', () => {
    expect(reason(authorizeHelperInvoke(RESTRICTED, 'terminal:panel-dispatch', [{}], ctx))).toBe('channel-not-allowed')
    expect(reason(authorizeHelperInvoke(RESTRICTED, 'pty:create', [{}], ctx))).toBe('channel-not-allowed')
  })
})

describe('restricted Worker: query scope (itself only) and whoami role (Q-2: A)', () => {
  const scope = { isWorkerOf: () => true, getTerminalRole: (id: string) => (id === 'tower-1' ? 'tower' as const : undefined) }
  it('itself only — never a tower, another tab or its output', () => {
    expect(authorizeHelperQueryTarget(RESTRICTED, 'panel-1', 'output', scope)).toEqual({ ok: true })
    expect(authorizeHelperQueryTarget(RESTRICTED, 'tower-1', 'metadata', scope)).toEqual({ ok: false, code: 'NOT_OWNER' })
    expect(authorizeHelperQueryTarget(RESTRICTED, 'other', 'metadata', scope)).toEqual({ ok: false, code: 'NOT_OWNER' })
  })
  it('scope=mine only; workspace / towers → NOT_OWNER', () => {
    expect(authorizeHelperListScope(RESTRICTED, 'mine', scope)).toEqual({ ok: true })
    expect(authorizeHelperListScope(RESTRICTED, 'workspace', scope)).toEqual({ ok: false, code: 'NOT_OWNER' })
    expect(authorizeHelperListScope(RESTRICTED, 'towers', scope)).toEqual({ ok: false, code: 'NOT_OWNER' })
  })
  it('helperQueryRole → worker (the role values stay tower / worker / shell)', () => {
    expect(helperQueryRole(RESTRICTED, scope)).toBe('worker')
  })
})

describe('restricted Worker: the registry', () => {
  it('issues it bound to no tower (a towerId given with it is ignored); it is no worker of any tower', () => {
    const registry = new HelperCapabilityRegistry()
    const token = registry.issue('panel-1', { restricted: true, towerId: 'tower-1' })
    expect(token.startsWith('batcap.')).toBe(true)
    expect(registry.verify(token)?.capability).toEqual({ terminalId: 'panel-1', role: 'restricted' })
    expect(registry.isWorkerOf('panel-1', 'tower-1')).toBe(false)
    expect(registry.hasWorkerCapability('panel-1')).toBe(false)
  })

  it('T0576: the persisted record round-trips (digest only, no token) and is restored as restricted', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't1007-cap-'))
    try {
      const registry = new HelperCapabilityRegistry()
      const token = registry.issue('panel-1', { restricted: true })
      registry.issue('tower-1')
      const file = path.join(dir, 'helper-capabilities.json')
      writeHelperCapabilityStore(file, registry.records())
      const text = fs.readFileSync(file, 'utf8')
      expect(text).not.toContain(token)
      const read = readHelperCapabilityStore(file)
      const next = new HelperCapabilityRegistry()
      expect(next.restore(read.records)).toBe(2)
      expect(next.verify(token)?.capability).toEqual({ terminalId: 'panel-1', role: 'restricted' })
      next.settleRestored(() => true)
      expect(next.verify(token)?.capability.role).toBe('restricted')
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  it('a malformed restricted record (with a towerId) is skipped', () => {
    const registry = new HelperCapabilityRegistry()
    expect(registry.restore([{ digest: 'a'.repeat(64), terminalId: 'p', role: 'restricted', towerId: 't', issuedAt: 1 }])).toBe(0)
    expect(registry.restore([{ digest: 'b'.repeat(64), terminalId: 'p', role: 'restricted', issuedAt: 1 }])).toBe(1)
  })
})

describe('the env builders (local and headless, same rule)', () => {
  it('buildLocalHelperEnv: restricted wins over BAT_TOWER_TERMINAL_ID; logs the role, never the token; a plain tab is tower', () => {
    const registry = new HelperCapabilityRegistry()
    const logs: string[] = []
    const env = buildLocalHelperEnv({ id: 'panel-1', customEnv: { BAT_TOWER_TERMINAL_ID: 'tower-1' }, capabilities: registry, endpoint: { port: 1 }, log: m => logs.push(m), restricted: true })
    expect(registry.verify(env.BAT_REMOTE_TOKEN)?.capability).toEqual({ terminalId: 'panel-1', role: 'restricted' })
    expect(logs).toEqual(['[helper-cap] issued: terminal=panel-1 role=restricted'])
    expect(logs.join('\n')).not.toContain(env.BAT_REMOTE_TOKEN)
    const plain = buildLocalHelperEnv({ id: 'plain-1', customEnv: {}, capabilities: registry, endpoint: { port: 1 } })
    expect(registry.verify(plain.BAT_REMOTE_TOKEN)?.capability.role).toBe('tower')
    const worker = buildLocalHelperEnv({ id: 'worker-1', customEnv: { BAT_TOWER_TERMINAL_ID: 'tower-1' }, capabilities: registry, endpoint: { port: 1 } })
    expect(registry.verify(worker.BAT_REMOTE_TOKEN)?.capability).toEqual({ terminalId: 'worker-1', towerId: 'tower-1', role: 'worker' })
  })

  it('buildHeadlessHelperEnv: restricted the same way', () => {
    const registry = new HelperCapabilityRegistry()
    const helperDir = '/opt/bat/scripts'
    const exists = (p: string) => HEADLESS_REQUIRED_HELPER_SCRIPTS.some(name => p.endsWith(name))
    const env = buildHeadlessHelperEnv({
      id: 'panel-1',
      customEnv: { BAT_TOWER_TERMINAL_ID: 'tower-1' },
      capabilities: registry,
      endpoint: { port: 1, certPath: '/c', logDir: '/l' },
      helperDir,
      exists,
      inheritedEnv: {},
      restricted: true,
    })
    expect(registry.verify(env.BAT_REMOTE_TOKEN)?.capability).toEqual({ terminalId: 'panel-1', role: 'restricted' })
    const plain = buildHeadlessHelperEnv({ id: 'plain-1', customEnv: {}, capabilities: registry, endpoint: { port: 1, certPath: '/c', logDir: '/l' }, helperDir, exists, inheritedEnv: {} })
    expect(registry.verify(plain.BAT_REMOTE_TOKEN)?.capability.role).toBe('tower')
  })

  it('helperCapabilityRoleLabel', () => {
    expect(helperCapabilityRoleLabel(true, 'x')).toBe('restricted')
    expect(helperCapabilityRoleLabel(false, 't1')).toBe('worker tower=t1')
    expect(helperCapabilityRoleLabel(false, undefined)).toBe('tower')
  })
})
