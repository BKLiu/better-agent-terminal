// @vitest-environment node
/**
 * BUG-262 / T1045: the log line of a saved Worker tab's `pty:create` (BUG-245 / BUG-246) is written after the
 * create and says what happened. A PTY still running (`created: false`) keeps its env and role, so the line no
 * longer reads like a live Worker was made restricted. The role decision, the env sent to PtyManager and every
 * result are unchanged (the role table itself is panel-dispatch-t1007.test.ts).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { rebuiltWorkerCreateLogLine, registerPtyHandlers } from '../handlers/pty'
import type { SharedHandler } from '../handlers/types'
import { logger } from '../logger'
import { PtyLimitError, type PtyManager } from '../pty-manager'

const logLines: string[] = []

beforeEach(() => {
  logLines.length = 0
  vi.spyOn(logger, 'log').mockImplementation((...args: unknown[]) => { logLines.push(args.map(String).join(' ')) })
})

afterEach(() => { vi.restoreAllMocks() })

function setup(createWithResult: PtyManager['createWithResult'], towers: string[] = ['tower-1']) {
  const handlers = new Map<string, SharedHandler>()
  const manager = {
    createWithResult: vi.fn(createWithResult),
    holdInputForLaunch: vi.fn(),
    isCreateHeld: () => false,
    listDeclaredTowers: (ws: string) => ws === 'ws-1' ? towers : [],
  }
  registerPtyHandlers((channel, handler) => { handlers.set(channel, handler) }, {
    getPtyManager: () => manager as unknown as PtyManager,
  })
  const create = (options: unknown) => handlers.get('pty:create')!({} as never, options)
  return { create, manager }
}

const saved = (id: string, towerTerminalId: string) =>
  ({ id, cwd: '/tmp', type: 'terminal', workspaceId: 'ws-1', customEnv: { FOO: 'bar' }, helperWorker: { towerTerminalId } })

const rebuildLines = () => logLines.filter(line => line.startsWith('[panel-dispatch] pty:create'))

describe('BUG-262: rebuiltWorkerCreateLogLine', () => {
  it('created → the line before T1045, unchanged', () => {
    expect(rebuiltWorkerCreateLogLine('w1', 'helper', 'restricted (tower-gone)', { ok: true, created: true }))
      .toBe('[panel-dispatch] pty:create id=w1 saved helper Worker → restricted (tower-gone)')
    expect(rebuiltWorkerCreateLogLine('w2', 'panel', 'worker tower=t1', { ok: true, created: true }))
      .toBe('[panel-dispatch] pty:create id=w2 saved panel Worker → worker tower=t1')
  })

  it('still running (created=false) → unchanged, the decision named as not applied', () => {
    expect(rebuiltWorkerCreateLogLine('w1', 'helper', 'restricted (tower-gone)', { ok: true, created: false }))
      .toBe('[panel-dispatch] pty:create id=w1 saved helper Worker → created=false (unchanged: PTY still running; not applied: restricted (tower-gone))')
  })

  it('not created → why, the decision not applied', () => {
    expect(rebuiltWorkerCreateLogLine('w1', 'helper', 'restricted (tower-gone)', { ok: false, created: false, code: 'PTY_LIMIT_REACHED', limit: 3 }))
      .toBe('[panel-dispatch] pty:create id=w1 saved helper Worker → not created (code=PTY_LIMIT_REACHED; not applied: restricted (tower-gone))')
    expect(rebuiltWorkerCreateLogLine('w1', 'panel', 'worker tower=t1', { ok: false, created: false }))
      .toBe('[panel-dispatch] pty:create id=w1 saved panel Worker → not created (ok=false; not applied: worker tower=t1)')
    expect(rebuiltWorkerCreateLogLine('w1', 'panel', 'worker tower=t1', null))
      .toBe('[panel-dispatch] pty:create id=w1 saved panel Worker → not created (error; not applied: worker tower=t1)')
  })
})

describe('BUG-262: pty:create of a saved Worker tab logs after the create', () => {
  it('a new PTY: one line with the role, as before; the role / env sent to PtyManager unchanged', () => {
    const { create, manager } = setup(() => ({ ok: true, created: true }))
    expect(create(saved('hw-gone', 'tower-gone'))).toEqual({ ok: true, created: true })
    expect(create(saved('hw-bound', 'tower-1'))).toEqual({ ok: true, created: true })
    expect(rebuildLines()).toEqual([
      '[panel-dispatch] pty:create id=hw-gone saved helper Worker → restricted (tower-gone)',
      '[panel-dispatch] pty:create id=hw-bound saved helper Worker → worker tower=tower-1',
    ])
    expect(manager.createWithResult.mock.calls.map(call => call[0])).toEqual([
      { id: 'hw-gone', cwd: '/tmp', type: 'terminal', workspaceId: 'ws-1', customEnv: { FOO: 'bar' }, helperRole: 'restricted' },
      { id: 'hw-bound', cwd: '/tmp', type: 'terminal', workspaceId: 'ws-1', customEnv: { FOO: 'bar', BAT_TOWER_TERMINAL_ID: 'tower-1' } },
    ])
  })

  it('the PTY still runs (created=false): the line says unchanged, never just "→ restricted"', () => {
    const { create, manager } = setup(() => ({ ok: true, created: false }))
    expect(create(saved('hw-live', 'tower-gone'))).toEqual({ ok: true, created: false })
    expect(rebuildLines()).toEqual([
      '[panel-dispatch] pty:create id=hw-live saved helper Worker → created=false (unchanged: PTY still running; not applied: restricted (tower-gone))',
    ])
    // what PtyManager is given is the same as before T1045 (it leaves a running id untouched)
    expect(manager.createWithResult.mock.calls[0][0]).toMatchObject({ id: 'hw-live', helperRole: 'restricted' })
  })

  it('over the PTY cap: the structured result as before (T0424), the line says not created', () => {
    const { create } = setup(() => { throw new PtyLimitError(3) })
    expect(create(saved('hw-cap', 'tower-1'))).toEqual({ ok: false, created: false, code: 'PTY_LIMIT_REACHED', limit: 3 })
    expect(rebuildLines()).toEqual([
      '[panel-dispatch] pty:create id=hw-cap saved helper Worker → not created (code=PTY_LIMIT_REACHED; not applied: worker tower=tower-1)',
    ])
  })

  it('another error still throws, after one line', () => {
    const { create } = setup(() => { throw new Error('boom') })
    expect(() => create(saved('hw-err', 'tower-1'))).toThrow('boom')
    expect(rebuildLines()).toEqual([
      '[panel-dispatch] pty:create id=hw-err saved helper Worker → not created (error; not applied: worker tower=tower-1)',
    ])
  })

  it('a tab that is no saved Worker logs no such line', () => {
    const { create } = setup(() => ({ ok: true, created: true }))
    create({ id: 'plain', cwd: '/tmp', type: 'terminal', workspaceId: 'ws-1' })
    expect(rebuildLines()).toEqual([])
  })
})
