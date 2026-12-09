// @vitest-environment node
/**
 * BUG-266 / T1078: a saved Worker tab created again after BAT reopened is bound again to its tower when that tower's
 * PTY was reattached and its declaration restored (T0949), even before the tower's own tab sent `pty:create` (a
 * reattached PTY has no workspace in main until then, T0523 — the cause of `restricted (tower-gone)`). The tower's
 * workspace then comes from BAT's own saved tab (`savedWorkspaceOf`), never from the request. A tower that is gone
 * or not declared → restricted as before.
 */
import type { ChildProcess } from 'child_process'
import { EventEmitter } from 'events'
import { createRequire } from 'module'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('panel-worker-role / pty-manager / handlers/pty must not import electron')
})
vi.mock('../remote/remote-logger', () => ({
  mirrorToBatScripts: () => {},
  pickWhitelistedEnv: () => ({}),
}))

import { logger } from '../logger'
import { decideRebuiltPanelWorkerRole, type PanelWorkerRoleContext } from '../panel-worker-role'
import type { SharedHandler } from '../handlers/types'
import type { PtyManager as PtyManagerType } from '../pty-manager'

const TOWER = 'tower-1'
const WS = 'ws-1'

describe('decideRebuiltPanelWorkerRole (BUG-266 table)', () => {
  const ctx = (over: Partial<PanelWorkerRoleContext> = {}): PanelWorkerRoleContext => ({
    listDeclaredTowers: () => [],
    isDeclaredTowerWithoutWorkspace: id => id === TOWER,
    savedWorkspaceOf: id => (id === TOWER ? WS : undefined),
    ...over,
  })

  it('reattached declared tower, workspace unknown to main, saved in the Worker\'s workspace → bound again', () => {
    expect(decideRebuiltPanelWorkerRole(ctx(), WS, TOWER, 'w1')).toEqual({ role: 'worker', towerTerminalId: TOWER })
  })

  it('a tower main knows in the workspace → bound (before T1078, unchanged)', () => {
    const c = ctx({ listDeclaredTowers: ws => (ws === WS ? [TOWER] : []), isDeclaredTowerWithoutWorkspace: () => false })
    expect(decideRebuiltPanelWorkerRole(c, WS, TOWER, 'w1')).toEqual({ role: 'worker', towerTerminalId: TOWER })
  })

  it('tower gone or not declared (no restored declaration) → restricted (tower-gone)', () => {
    expect(decideRebuiltPanelWorkerRole(ctx({ isDeclaredTowerWithoutWorkspace: () => false }), WS, TOWER, 'w1'))
      .toEqual({ role: 'restricted', reason: 'tower-gone' })
  })

  it('the tower\'s saved tab is in another workspace, or not saved → restricted (tower-gone)', () => {
    expect(decideRebuiltPanelWorkerRole(ctx({ savedWorkspaceOf: () => 'ws-other' }), WS, TOWER, 'w1'))
      .toEqual({ role: 'restricted', reason: 'tower-gone' })
    expect(decideRebuiltPanelWorkerRole(ctx({ savedWorkspaceOf: () => undefined }), WS, TOWER, 'w1'))
      .toEqual({ role: 'restricted', reason: 'tower-gone' })
  })

  it('no saved-tab source (headless) or no Worker workspace → restricted (tower-gone), as before', () => {
    expect(decideRebuiltPanelWorkerRole(ctx({ savedWorkspaceOf: undefined }), WS, TOWER, 'w1'))
      .toEqual({ role: 'restricted', reason: 'tower-gone' })
    expect(decideRebuiltPanelWorkerRole(ctx(), undefined, TOWER, 'w1'))
      .toEqual({ role: 'restricted', reason: 'tower-gone' })
  })

  it('never bound when nothing was saved, an invalid id, or itself → restricted (not-bound)', () => {
    expect(decideRebuiltPanelWorkerRole(ctx(), WS, undefined, 'w1')).toEqual({ role: 'restricted', reason: 'not-bound' })
    expect(decideRebuiltPanelWorkerRole(ctx({ isDeclaredTowerWithoutWorkspace: () => true }), WS, 'bad id!', 'w1'))
      .toEqual({ role: 'restricted', reason: 'not-bound' })
    expect(decideRebuiltPanelWorkerRole(ctx({ isDeclaredTowerWithoutWorkspace: () => true, savedWorkspaceOf: () => WS }), WS, 'w1', 'w1'))
      .toEqual({ role: 'restricted', reason: 'not-bound' })
  })
})

// ── a real PtyManager on a fake Terminal Server: the reattach that caused BUG-266 ──

class FakePty {
  onData = vi.fn()
  onExit = vi.fn()
  kill = vi.fn()
  write = vi.fn()
  resize = vi.fn()
}

class FakeServer extends EventEmitter {
  connected = true
  sent: Array<{ type: string; id?: string; env?: Record<string, string> }> = []
  send = (msg: { type: string; id?: string }) => { this.sent.push(msg); return true }
}

const ptySpawn = vi.fn(() => new FakePty())
const CWD = os.tmpdir()
const TOWER_ID = 'a1b2c3d4-0000-4000-8000-00000000c0de'
const WORKER_ID = 'b1b2c3d4-0000-4000-8000-00000000beef'
let PtyManager: typeof PtyManagerType
let terminalRole: typeof import('../terminal-role')
let registerPtyHandlers: typeof import('../handlers/pty').registerPtyHandlers

beforeAll(async () => {
  const req = createRequire(path.resolve(__dirname, '..', 'pty-manager.ts'))
  const resolved = req.resolve('@lydell/node-pty')
  req.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { spawn: ptySpawn } } as unknown as NodeJS.Module
  ;({ PtyManager } = await import('../pty-manager'))
  terminalRole = await import('../terminal-role')
  ;({ registerPtyHandlers } = await import('../handlers/pty'))
})

let dataDir: string
let userData: string
const managers: PtyManagerType[] = []
const logLines: string[] = []

beforeEach(() => {
  logLines.length = 0
  vi.spyOn(logger, 'log').mockImplementation((...args: unknown[]) => { logLines.push(args.map(String).join(' ')) })
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 't1078-pty-'))
  userData = fs.mkdtempSync(path.join(os.tmpdir(), 't1078-ud-'))
})

afterEach(() => {
  for (const manager of managers.splice(0)) manager.dispose()
  fs.rmSync(dataDir, { recursive: true, force: true })
  fs.rmSync(userData, { recursive: true, force: true })
  vi.restoreAllMocks()
})

interface Internals {
  handleReplayList(ptys: Array<{ id: string; pid: number; cwd: string }>): void
}

/** The reopened BAT: the previous process stored the Tower's declaration (pid 4242); the server lists the Tower. */
function reopenedBat(opts: { towerDeclared?: boolean; listed?: string[] } = {}) {
  const storeFile = path.join(userData, 'tower-roles.json')
  if (opts.towerDeclared !== false) {
    terminalRole.writeTowerRoleStore(storeFile, [{ terminalId: TOWER_ID, pid: 4242, role: 'tower', mode: 'yolo', towerContract: 2 }])
  }
  let persistence: InstanceType<typeof terminalRole.TowerRolePersistence> | null = null
  const manager = new PtyManager({
    emit: vi.fn(),
    dataDir,
    onSurvivingPtys: (ids) => {
      const alive = new Set(ids)
      persistence?.settle(id => alive.has(id), 'Terminal Server PTY list')
    },
  })
  managers.push(manager)
  persistence = new terminalRole.TowerRolePersistence({
    getPtyManager: () => manager,
    emit: () => 1,
    log: { log: () => {}, warn: () => {} },
  })
  persistence.load(storeFile)
  const server = new FakeServer()
  manager.setServerProcess(server as unknown as ChildProcess)
  const listed = opts.listed ?? [TOWER_ID]
  ;(manager as unknown as Internals).handleReplayList(listed.map((id, i) => ({ id, pid: id === TOWER_ID ? 4242 : 5000 + i, cwd: CWD })))
  return { manager, server }
}

function handlersOf(manager: PtyManagerType, savedWorkspaceOf?: (id: string) => string | undefined) {
  const handlers = new Map<string, SharedHandler>()
  registerPtyHandlers((channel, handler) => { handlers.set(channel, handler) }, {
    getPtyManager: () => manager,
    ...(savedWorkspaceOf ? { savedWorkspaceOf } : {}),
  })
  return (options: unknown) => handlers.get('pty:create')!({} as never, options)
}

const savedWorker = (extraEnv: Record<string, string> = {}) => ({
  id: WORKER_ID, cwd: CWD, type: 'terminal', shell: '/bin/sh', workspaceId: WS,
  customEnv: { FOO: 'bar', ...extraEnv }, helperWorker: { towerTerminalId: TOWER_ID },
})
const savedTabs = (id: string) => (id === TOWER_ID ? WS : id === WORKER_ID ? WS : undefined)
const rebuildLine = () => logLines.find(l => l.startsWith(`[panel-dispatch] pty:create id=${WORKER_ID} saved helper Worker`))

describe('BUG-266: a reattached Tower whose tab has not sent pty:create yet', () => {
  it('root cause: declaration restored, but main has no workspace for it → listDeclaredTowers(ws) finds nothing', () => {
    const { manager } = reopenedBat()
    expect(manager.getTerminalRole(TOWER_ID)).toBe('tower')
    expect(manager.getTerminalInfo(TOWER_ID)?.workspaceId).toBeUndefined()
    expect(manager.listDeclaredTowers(WS)).toEqual([])
    expect(manager.isDeclaredTowerWithoutWorkspace(TOWER_ID)).toBe(true)
  })

  it('the Worker PTY is gone → its new PTY is bound to the Tower (BAT_TOWER_TERMINAL_ID), log names the Tower', async () => {
    const { manager, server } = reopenedBat()
    const create = handlersOf(manager, savedTabs)
    const result = await create(savedWorker({ BAT_TOWER_TERMINAL_ID: 'spoofed' }))
    expect(result).toMatchObject({ ok: true, created: true })
    expect(manager.getTowerTerminalId(WORKER_ID)).toBe(TOWER_ID)
    expect(manager.getTerminalInfo(WORKER_ID)?.helperRole).toBeUndefined()
    const sent = server.sent.find(m => m.type === 'pty:create' && m.id === WORKER_ID)
    expect(sent?.env?.BAT_TOWER_TERMINAL_ID).toBe(TOWER_ID)
    expect(rebuildLine()).toBe(`[panel-dispatch] pty:create id=${WORKER_ID} saved helper Worker → worker tower=${TOWER_ID}`)
    // a known workspace is never overridden: the Tower's own pty:create still sets it, then the usual path holds
    await create({ id: TOWER_ID, cwd: CWD, type: 'terminal', shell: '/bin/sh', workspaceId: WS })
    expect(manager.isDeclaredTowerWithoutWorkspace(TOWER_ID)).toBe(false)
    expect(manager.listDeclaredTowers(WS)).toEqual([TOWER_ID])
  })

  it('the Worker PTY still runs → created=false, its env unchanged (T1045 behaviour), the log names the bind', async () => {
    const { manager } = reopenedBat({ listed: [TOWER_ID, WORKER_ID] })
    const create = handlersOf(manager, savedTabs)
    const result = await create(savedWorker())
    expect(result).toMatchObject({ ok: true, created: false })
    expect(rebuildLine()).toBe(`[panel-dispatch] pty:create id=${WORKER_ID} saved helper Worker → created=false (unchanged: PTY still running; not applied: worker tower=${TOWER_ID})`)
  })

  it('the Tower never declared (nothing restored) → restricted (tower-gone), as before', async () => {
    const { manager } = reopenedBat({ towerDeclared: false })
    const create = handlersOf(manager, savedTabs)
    await create(savedWorker({ BAT_TOWER_TERMINAL_ID: TOWER_ID }))
    expect(manager.getTowerTerminalId(WORKER_ID)).toBeUndefined()
    expect(manager.getTerminalInfo(WORKER_ID)?.helperRole).toBe('restricted')
    expect(rebuildLine()).toContain('→ restricted (tower-gone)')
  })

  it('the Tower PTY is gone → restricted (tower-gone), as before', async () => {
    const { manager } = reopenedBat({ listed: [] })
    const create = handlersOf(manager, savedTabs)
    await create(savedWorker())
    expect(manager.getTerminalInfo(WORKER_ID)?.helperRole).toBe('restricted')
    expect(rebuildLine()).toContain('→ restricted (tower-gone)')
  })

  it('the Tower\'s saved tab is in another workspace, or no saved-tab source (headless) → restricted (tower-gone)', async () => {
    const other = reopenedBat()
    await handlersOf(other.manager, id => (id === TOWER_ID ? 'ws-other' : WS))(savedWorker())
    expect(other.manager.getTerminalInfo(WORKER_ID)?.helperRole).toBe('restricted')
    other.manager.dispose()
    managers.splice(managers.indexOf(other.manager), 1)
    fs.rmSync(dataDir, { recursive: true, force: true })
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 't1078-pty-'))
    const headless = reopenedBat()
    await handlersOf(headless.manager)(savedWorker())
    expect(headless.manager.getTerminalInfo(WORKER_ID)?.helperRole).toBe('restricted')
  })
})
