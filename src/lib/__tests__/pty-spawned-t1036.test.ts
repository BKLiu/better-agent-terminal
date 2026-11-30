// T1036 (BUG-248): `onPtySpawned` — the renderer's "a new PTY was just spawned for this tab" point, told next
// to the two `requestPtySizeSync` calls (T0572). Only told: the answers and the steps of `createPtyWithReplay` /
// `restartOrCreatePty` are unchanged, and a throwing listener is logged and ignored.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreatePtyOptions } from '../../types'
import {
  createPtyWithReplay,
  onPtySpawned,
  registerPtySizeSyncSink,
  resetPtyReplayRegistry,
  restartOrCreatePty,
} from '../pty-replay'

const OPTS: CreatePtyOptions = { id: 'agy-tab-1', cwd: '/w', type: 'terminal', agentPreset: 'antigravity-cli', shell: '/bin/zsh' }

function api(restart: unknown, create: unknown = { ok: true, created: true }) {
  return {
    restart: vi.fn(async () => restart),
    create: vi.fn(async () => create),
  } as unknown as {
    restart: ReturnType<typeof vi.fn> & ((id: string, cwd: string, shell?: string) => Promise<boolean>)
    create: ReturnType<typeof vi.fn> & ((options: CreatePtyOptions) => Promise<boolean>)
  }
}

const log = vi.fn()
const offs: Array<() => void> = []

beforeEach(() => {
  log.mockClear()
  ;(window as unknown as { electronAPI: unknown }).electronAPI = { debug: { log } }
})

afterEach(() => {
  for (const off of offs.splice(0)) off()
  resetPtyReplayRegistry()
})

function listen(): string[] {
  const seen: string[] = []
  offs.push(onPtySpawned(id => { seen.push(id) }))
  return seen
}

describe('onPtySpawned (T1036)', () => {
  it('⏻: pty:restart answers true → told once, after the size sync; the answer is unchanged', async () => {
    const order: string[] = []
    offs.push(registerPtySizeSyncSink(OPTS.id, () => { order.push('size-sync') }))
    offs.push(onPtySpawned(id => { order.push(`spawned:${id}`) }))
    expect(await restartOrCreatePty(OPTS, api(true))).toEqual({ ok: true, via: 'restart', spawned: true })
    expect(order).toEqual(['size-sync', `spawned:${OPTS.id}`])
  })

  it('⏻ on a gone PTY → create answers created → told once (by the create path)', async () => {
    const seen = listen()
    expect(await restartOrCreatePty(OPTS, api(false))).toEqual({ ok: true, via: 'create', spawned: true })
    expect(seen).toEqual([OPTS.id])
  })

  it('new PTY: createPtyWithReplay created:true → told', async () => {
    const seen = listen()
    expect(await createPtyWithReplay(OPTS, api(true))).toEqual({ ok: true, created: true })
    expect(seen).toEqual([OPTS.id])
  })

  it('🔴 the PTY was already running (created:false: renderer reload / surviving PTY) → not told', async () => {
    const seen = listen()
    expect(await createPtyWithReplay(OPTS, api(true, { ok: true, created: false }))).toEqual({ ok: true, created: false })
    expect(seen).toEqual([])
  })

  it('failures → not told (create failed, PTY limit, restart throws)', async () => {
    const seen = listen()
    expect((await createPtyWithReplay(OPTS, api(true, { ok: false, created: false }))).ok).toBe(false)
    expect((await createPtyWithReplay(OPTS, api(true, { ok: false, created: false, code: 'PTY_LIMIT_REACHED', limit: 3 }))).ok).toBe(false)
    const throwing = { restart: vi.fn(async () => { throw new Error('x') }), create: vi.fn() }
    expect((await restartOrCreatePty(OPTS, throwing as never)).ok).toBe(false)
    expect(seen).toEqual([])
  })

  it('a throwing listener: logged (tab id prefix + error name only), the others still told, the answer unchanged', async () => {
    offs.push(onPtySpawned(() => { throw new TypeError('secret detail') }))
    const seen = listen()
    expect(await restartOrCreatePty(OPTS, api(true))).toEqual({ ok: true, via: 'restart', spawned: true })
    expect(seen).toEqual([OPTS.id])
    const lines = log.mock.calls.map(c => String(c[0]))
    expect(lines).toEqual(['[pty-replay] spawned listener failed terminal=agy-tab- error=TypeError'])
    expect(lines.join('\n')).not.toContain('secret')
  })

  it('unsubscribe stops it; resetPtyReplayRegistry does not drop a listener (its owner unsubscribes)', async () => {
    const seen: string[] = []
    const off = onPtySpawned(id => { seen.push(id) })
    resetPtyReplayRegistry()
    await createPtyWithReplay(OPTS, api(true))
    expect(seen).toEqual([OPTS.id])
    off()
    await createPtyWithReplay(OPTS, api(true))
    expect(seen).toEqual([OPTS.id])
  })
})
