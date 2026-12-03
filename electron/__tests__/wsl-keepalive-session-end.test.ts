/**
 * T1047 (PLAN-072 #2, D685): a holder that Windows ends at shutdown / sign-out exits with
 * 0x40010004 (`DBG_TERMINATE_PROCESS`). That is logged at the normal level and restarted
 * after SESSION_END_RESTART_DELAY_MS (30 s), not logged as an ERROR and restarted at the
 * first backoff step. Every other exit keeps the T0384 behavior. spawn is injected; timers
 * are faked.
 */
import { EventEmitter } from 'events'
import type { ChildProcess } from 'child_process'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  SESSION_END_EXIT_CODE,
  SESSION_END_RESTART_DELAY_MS,
  WslKeepAlive,
  keepAliveProfileDistros,
} from '../wsl-keepalive'

class FakeChild extends EventEmitter {
  static nextPid = 5000
  pid = FakeChild.nextPid++
  exitCode: number | null = null
  signalCode: NodeJS.Signals | null = null
  kill = vi.fn(() => {
    this.signalCode = 'SIGTERM'
    this.emit('exit', null, 'SIGTERM')
    return true
  })

  die(code: number): void {
    this.exitCode = code
    this.emit('exit', code, null)
  }
}

interface SpawnCall {
  args: readonly string[]
  child: FakeChild
}

let calls: SpawnCall[]
let logger: { log: ReturnType<typeof vi.fn<(message: string) => void>>; error: ReturnType<typeof vi.fn<(message: string) => void>> }

function fakeSpawn(_command: string, args: readonly string[]): ChildProcess {
  const child = new FakeChild()
  calls.push({ args, child })
  return child as unknown as ChildProcess
}

function make(): WslKeepAlive {
  return new WslKeepAlive({
    platform: 'win32',
    spawn: fakeSpawn as never,
    logger,
    backoffMs: [100, 200, 400],
    stableMs: 10_000,
  })
}

function spawnsFor(distro: string): SpawnCall[] {
  return calls.filter((c) => c.args[1] === distro)
}

beforeEach(() => {
  vi.useFakeTimers()
  calls = []
  logger = { log: vi.fn<(message: string) => void>(), error: vi.fn<(message: string) => void>() }
})

afterEach(() => {
  vi.useRealTimers()
})

describe('WslKeepAlive session-end exit code (T1047)', () => {
  it('the constants are 0x40010004 (1073807364) and 30 s', () => {
    expect(SESSION_END_EXIT_CODE).toBe(1073807364)
    expect(SESSION_END_RESTART_DELAY_MS).toBe(30_000)
  })

  it('logs a session end at the normal level and restarts after 30 s, not at the first backoff step', () => {
    const ka = make()
    ka.sync(['Ubuntu-24.04'])

    spawnsFor('Ubuntu-24.04')[0].child.die(SESSION_END_EXIT_CODE)

    expect(logger.error).not.toHaveBeenCalled()
    expect(logger.log).toHaveBeenCalledWith('[wsl-keepalive] holder for Ubuntu-24.04 ended by session end (0x40010004)')
    expect(logger.log).toHaveBeenCalledWith(expect.stringContaining('restarting holder for Ubuntu-24.04 in 30000ms'))

    vi.advanceTimersByTime(100) // the first backoff step would have fired here
    expect(spawnsFor('Ubuntu-24.04')).toHaveLength(1)
    vi.advanceTimersByTime(SESSION_END_RESTART_DELAY_MS - 101)
    expect(spawnsFor('Ubuntu-24.04')).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(spawnsFor('Ubuntu-24.04')).toHaveLength(2)
    expect(ka.activeDistros()).toEqual(['Ubuntu-24.04'])
    expect(logger.error).not.toHaveBeenCalled()
  })

  it('does not restart when stopAll runs during the 30 s delay', () => {
    const ka = make()
    ka.sync(['Ubuntu-24.04'])
    spawnsFor('Ubuntu-24.04')[0].child.die(SESSION_END_EXIT_CODE)

    ka.stopAll()
    vi.advanceTimersByTime(SESSION_END_RESTART_DELAY_MS * 2)

    expect(spawnsFor('Ubuntu-24.04')).toHaveLength(1)
    expect(ka.activeDistros()).toEqual([])
  })

  it('does not restart when the profile keep-alive toggle is turned off during the 30 s delay (T0830)', () => {
    const ka = make()
    ka.sync(keepAliveProfileDistros([{ targetOS: 'wsl-linux', wslDistro: 'Ubuntu-24.04' }]))
    spawnsFor('Ubuntu-24.04')[0].child.die(SESSION_END_EXIT_CODE)

    ka.sync(keepAliveProfileDistros([{ targetOS: 'wsl-linux', wslDistro: 'Ubuntu-24.04', wslKeepAlive: false }]))
    vi.advanceTimersByTime(SESSION_END_RESTART_DELAY_MS * 2)

    expect(spawnsFor('Ubuntu-24.04')).toHaveLength(1)
    expect(ka.activeDistros()).toEqual([])
  })

  it('other exit codes keep the ERROR log and the backoff delay', () => {
    const ka = make()
    ka.sync(['Ubuntu-24.04'])

    spawnsFor('Ubuntu-24.04')[0].child.die(1)

    expect(logger.error).toHaveBeenCalledWith('[wsl-keepalive] holder for Ubuntu-24.04 ended unexpectedly (exit code=1 signal=null)')
    expect(logger.log).not.toHaveBeenCalledWith(expect.stringContaining('session end'))
    vi.advanceTimersByTime(100)
    expect(spawnsFor('Ubuntu-24.04')).toHaveLength(2)
  })

  it('a session end of a holder that ran ≥ stableMs resets the attempt counter like any other exit', () => {
    const ka = make()
    ka.sync(['Ubuntu-24.04'])
    // Holders that ran ≥ stableMs before the session end reset the counter every time.
    for (let i = 0; i < 5; i++) {
      vi.advanceTimersByTime(10_000)
      spawnsFor('Ubuntu-24.04')[i].child.die(SESSION_END_EXIT_CODE)
      vi.advanceTimersByTime(SESSION_END_RESTART_DELAY_MS)
    }
    expect(spawnsFor('Ubuntu-24.04')).toHaveLength(6)
    expect(logger.error).not.toHaveBeenCalled()
  })

  it('immediate session ends still hit the attempt cap and give up', () => {
    const ka = make()
    ka.sync(['Ubuntu-24.04'])
    for (let i = 0; i < 3; i++) {
      spawnsFor('Ubuntu-24.04')[i].child.die(SESSION_END_EXIT_CODE)
      vi.advanceTimersByTime(SESSION_END_RESTART_DELAY_MS)
    }
    expect(spawnsFor('Ubuntu-24.04')).toHaveLength(4)

    // The fourth fast end exceeds the 3-entry backoff list → give up, as for any exit.
    spawnsFor('Ubuntu-24.04')[3].child.die(SESSION_END_EXIT_CODE)
    vi.advanceTimersByTime(600_000)
    expect(spawnsFor('Ubuntu-24.04')).toHaveLength(4)
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('giving up on Ubuntu-24.04'))
  })
})
