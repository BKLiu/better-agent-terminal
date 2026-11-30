// @vitest-environment node
/**
 * BUG-205 / T0806: Linux only (CI ubuntu-24.04), real `@lydell/node-pty`. Not-regression guard for
 * "a PTY child does not get another tab's pty master": `PtyManager` in direct mode (headless and the
 * Electron fallback use this path) opens two shells; without the fd guard the second one held the
 * first one's `/dev/ptmx` (node-pty 1.1.0 opens masters without FD_CLOEXEC, T0805). Each shell may
 * keep only fd 0–2 (and bash's own 255); the shell's pid is the one node-pty reported (the guard
 * execs into it) and its argv is the original one. The Terminal Server path is the same function
 * (electron/__tests__/pty-spawn-fd-guard.test.ts checks the wiring; e2e/linux/t0806 the packaged app).
 */
import { spawn } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('pty-manager must not import electron')
})
vi.mock('../remote/remote-logger', () => ({
  mirrorToBatScripts: () => {},
  pickWhitelistedEnv: () => ({}),
}))

import { logger } from '../logger'

const RUN = process.platform === 'linux' && fs.existsSync('/bin/bash') && fs.existsSync('/proc/self/fd')
const ALLOWED_FDS = new Set([0, 1, 2, 255])

/** pid of the direct child of this process whose env has BAT_TERMINAL_ID=<id> (reads only that key). */
function shellPidOf(id: string): number | null {
  for (const entry of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(entry)) continue
    try {
      const stat = fs.readFileSync(`/proc/${entry}/stat`, 'utf8')
      const ppid = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1])
      if (ppid !== process.pid) continue
      const env = fs.readFileSync(`/proc/${entry}/environ`, 'utf8').split('\0')
      if (env.includes(`BAT_TERMINAL_ID=${id}`)) return Number(entry)
    } catch { /* gone or not ours */ }
  }
  return null
}

/** `target` is null when the fd was closed between listing and `readlink` (BUG-252). */
type FdEntry = { fd: number; target: string | null }

function fdsOf(pid: number): FdEntry[] {
  return fs.readdirSync(`/proc/${pid}/fd`).map(Number).sort((a, b) => a - b).map(fd => {
    let target: string | null = null
    try { target = fs.readlinkSync(`/proc/${pid}/fd/${fd}`) } catch { /* closed meanwhile */ }
    return { fd, target }
  })
}

/**
 * Fds outside `allowed` that are open, readable and point at the same target in both samples.
 * BUG-252: a login shell (`bash -l -i`) opens an fd of its own for a moment while it reads its
 * profile; one that is already closed (`target` null) or only in one sample is not inherited. An
 * inherited fd (a pty master, the main process's descriptors) never goes away, so it is in both.
 */
function persistentExtraFds(first: FdEntry[], second: FdEntry[], allowed: ReadonlySet<number>): FdEntry[] {
  const before = new Map(first.filter(f => f.target !== null).map(f => [f.fd, f.target]))
  return second.filter(f => !allowed.has(f.fd) && f.target !== null && before.get(f.fd) === f.target)
}

const FD_SAMPLE_GAP_MS = 200

/** Two samples `FD_SAMPLE_GAP_MS` apart; `fds` is the second one, `extra` is computed from the same two. */
async function sampleExtraFds(pid: number): Promise<{ fds: FdEntry[]; extra: FdEntry[] }> {
  const first = fdsOf(pid)
  await new Promise(r => setTimeout(r, FD_SAMPLE_GAP_MS))
  const fds = fdsOf(pid)
  return { fds, extra: persistentExtraFds(first, fds, ALLOWED_FDS) }
}

async function untilAsync<T>(fn: () => Promise<T | null>, ms: number): Promise<T | null> {
  const end = Date.now() + ms
  for (;;) {
    const v = await fn()
    if (v !== null) return v
    if (Date.now() > end) return null
    await new Promise(r => setTimeout(r, 50))
  }
}

describe('persistentExtraFds (BUG-252, runs everywhere)', () => {
  const allowed = new Set([0, 1, 2, 255])
  const base: FdEntry[] = [{ fd: 0, target: '/dev/pts/1' }, { fd: 1, target: '/dev/pts/1' }, { fd: 2, target: '/dev/pts/1' }]

  it('ignores an fd that was closed before readlink (the CI failure: fd 3, empty target)', () => {
    expect(persistentExtraFds(base, [...base, { fd: 3, target: null }], allowed)).toEqual([])
    expect(persistentExtraFds([...base, { fd: 3, target: null }], [...base, { fd: 3, target: null }], allowed)).toEqual([])
  })

  it('ignores an fd that is in only one sample or changed target (a short-lived profile fd)', () => {
    expect(persistentExtraFds(base, [...base, { fd: 3, target: '/etc/bash.bashrc' }], allowed)).toEqual([])
    expect(persistentExtraFds([...base, { fd: 3, target: '/etc/profile' }], base, allowed)).toEqual([])
    expect(persistentExtraFds([...base, { fd: 3, target: '/etc/profile' }], [...base, { fd: 3, target: '/etc/bash.bashrc' }], allowed)).toEqual([])
  })

  it('still reports an inherited fd that stays open (a pty master, a pipe)', () => {
    const leaked: FdEntry[] = [{ fd: 3, target: '/dev/ptmx' }, { fd: 7, target: 'pipe:[1234]' }]
    expect(persistentExtraFds([...base, ...leaked], [...base, ...leaked], allowed)).toEqual(leaked)
  })

  it('never reports the allowed fds (0–2 and bash 255)', () => {
    const withBash = [...base, { fd: 255, target: '/dev/pts/1' }]
    expect(persistentExtraFds(withBash, withBash, allowed)).toEqual([])
  })
})

async function until<T>(fn: () => T | null, ms = 10_000): Promise<T> {
  const end = Date.now() + ms
  for (;;) {
    const v = fn()
    if (v !== null && v !== undefined && v !== false) return v as T
    if (Date.now() > end) throw new Error('timed out')
    await new Promise(r => setTimeout(r, 50))
  }
}

describe.runIf(RUN)('Linux direct-mode PTYs keep only fd 0–2 (real node-pty)', () => {
  const managers: Array<{ dispose(): void }> = []
  const dirs: string[] = []

  afterEach(() => {
    for (const m of managers.splice(0)) m.dispose()
    for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true })
    vi.restoreAllMocks()
  })

  it('two shells: neither holds a pty master or any other inherited fd; pid and argv are the shell', async () => {
    const logs: string[] = []
    vi.spyOn(logger, 'log').mockImplementation((...a: unknown[]) => { logs.push(a.map(String).join(' ')) })
    vi.spyOn(logger, 'warn').mockImplementation(() => {})
    const { PtyManager } = await import('../pty-manager')
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 't0806-direct-'))
    dirs.push(dataDir)
    const m = new PtyManager({ emit: () => {}, dataDir })
    managers.push(m)
    const args = ['-l', '-i'] // what PtyManager gives a Linux shell

    expect(m.create({ id: 't0806-a', cwd: os.tmpdir(), type: 'terminal', shell: '/bin/bash' })).toBe(true)
    const pidA = await until(() => shellPidOf('t0806-a'))
    expect(m.create({ id: 't0806-b', cwd: os.tmpdir(), type: 'terminal', shell: '/bin/bash' })).toBe(true)
    const pidB = await until(() => shellPidOf('t0806-b'))
    // the guard has exec'd into bash once its argv is the shell's own
    for (const pid of [pidA, pidB]) {
      await until(() => fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0')[0] === '/bin/bash' && !fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('bat-pty-fd-guard'))
    }

    for (const [id, pid] of [['a', pidA], ['b', pidB]] as const) {
      // a login profile may hold an fd of its own for a moment; an inherited one never goes away.
      // The assertion and its message use the same sample (BUG-252).
      const clean = await untilAsync(async () => {
        const s = await sampleExtraFds(pid)
        return s.extra.length === 0 ? s : null
      }, 5_000)
      const { fds, extra } = clean ?? await sampleExtraFds(pid)
      expect(extra, `shell ${id} (pid ${pid}) fds: ${JSON.stringify(fds)}`).toEqual([])
      expect(fds.some(f => f.target === '/dev/ptmx')).toBe(false)
      expect(fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0').slice(0, -1)).toEqual(['/bin/bash', ...args])
    }
    // this process does hold both masters, so a leak would have been visible
    expect(fdsOf(process.pid).filter(f => f.target === '/dev/ptmx').length).toBeGreaterThanOrEqual(2)
    expect(logs.filter(l => l.includes('[pty-fd-guard] node-pty t0806-')).length).toBe(2)
  }, 60_000)

  it('negative control (BUG-252): an fd a child really inherits is still reported', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't1033-inherit-'))
    dirs.push(dir)
    const file = path.join(dir, 'held')
    const fd = fs.openSync(file, 'w')
    // spawn without any guard: the child gets `fd` as its fd 3 and keeps it until it exits
    const child = spawn('/bin/sleep', ['30'], { stdio: ['ignore', 'ignore', 'ignore', fd] })
    try {
      const pid = child.pid as number
      await until(() => fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').startsWith('/bin/sleep'))
      const { extra } = await sampleExtraFds(pid)
      expect(extra).toContainEqual({ fd: 3, target: fs.realpathSync(file) })
    } finally {
      child.kill('SIGKILL')
      fs.closeSync(fd)
    }
  }, 30_000)
})
