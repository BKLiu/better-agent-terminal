// @vitest-environment node
// BUG-260 / T1044: a helper's connection to the BAT RemoteServer is retried while it is refused
// (BAT main process restarting during an upgrade, the PTY holder kept the Worker running).
//   - scripts/_bat-connect-retry.mjs: waits 1 → 2 → 4 → 8 s (capped), 90 s in all; only
//     ECONNREFUSED is retried; the last error is rethrown unchanged
//   - bat-notify.mjs (every mode) and bat-terminal.mjs --close-worker / --answer: refused a few times,
//     then accepted → success, the request sent once, one connect-retry line per wait in the log
//     (attempt / wait / code only); always refused → the same stderr / exit code as without retry
//   - a failure after the TCP connection (auth refused, invoke error) is never retried
//   - dispatch, --set-role, --worktree-status stay one attempt
// The end-to-end runs load _fast-connect-retry-preload.mjs (3 s instead of 90 s; the helpers are
// unchanged). Logs go to temp dirs (BAT_HELPER_LOG_DIR / BAT_USER_DATA), never the real one.
import { afterAll, describe, expect, it } from 'vitest'
import {
  CONNECT_RETRY_CODES,
  CONNECT_RETRY_FIRST_DELAY_MS,
  CONNECT_RETRY_MAX_DELAY_MS,
  CONNECT_RETRY_MAX_TOTAL_MS,
  connectRetryDelays,
  connectWithRetry,
  isConnectRefused,
} from '../_bat-connect-retry.mjs'
import {
  cleanupTempDirs,
  FAST_CONNECT_RETRY_NODE_ARGS,
  helperEvents,
  runHelper,
  startMockRemote,
} from './_question-mock-remote.mjs'

afterAll(() => cleanupTempDirs())

const refused = () => Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:9'), { code: 'ECONNREFUSED' })
const sum = (list) => list.reduce((a, b) => a + b, 0)

describe('_bat-connect-retry.mjs (BUG-260)', () => {
  it('the defaults: 1 → 2 → 4 → 8 s capped, 90 s in all, only ECONNREFUSED', () => {
    expect(CONNECT_RETRY_FIRST_DELAY_MS).toBe(1_000)
    expect(CONNECT_RETRY_MAX_DELAY_MS).toBe(8_000)
    expect(CONNECT_RETRY_MAX_TOTAL_MS).toBe(90_000)
    expect(CONNECT_RETRY_CODES).toEqual(['ECONNREFUSED'])
    const delays = connectRetryDelays()
    expect(delays).toEqual([1_000, 2_000, 4_000, ...Array(10).fill(8_000), 3_000])
    expect(sum(delays)).toBe(90_000)
    expect(connectRetryDelays({ firstMs: 50, maxMs: 400, totalMs: 1_000 })).toEqual([50, 100, 200, 400, 250])
    expect(connectRetryDelays({ totalMs: 0 })).toEqual([])
  })

  it('isConnectRefused: only a string code in the list', () => {
    expect(isConnectRefused(refused())).toBe(true)
    for (const code of ['ECONNRESET', 'ETIMEDOUT', 'EPIPE', 'ENOTFOUND', undefined]) {
      expect(isConnectRefused(Object.assign(new Error('x'), { code }))).toBe(false)
    }
    expect(isConnectRefused(new Error('Connection timeout (3000ms)'))).toBe(false)
    expect(isConnectRefused(null)).toBe(false)
  })

  it('refused twice, then connected → the value, two waits, onRetry per wait, onDone connected', async () => {
    const slept = []
    const retries = []
    const done = []
    let n = 0
    const value = await connectWithRetry(async () => { if (++n < 3) throw refused(); return 'ws' }, {
      delays: [10, 20, 40],
      sleep: async (ms) => { slept.push(ms) },
      onRetry: (r) => retries.push(r),
      onDone: (r) => done.push(r),
    })
    expect(value).toBe('ws')
    expect(n).toBe(3)
    expect(slept).toEqual([10, 20])
    expect(retries).toEqual([{ attempt: 1, waitMs: 10, code: 'ECONNREFUSED' }, { attempt: 2, waitMs: 20, code: 'ECONNREFUSED' }])
    expect(done).toEqual([{ attempts: 3, waitedMs: 30, result: 'connected' }])
  })

  it('connected at once → no wait, no onDone', async () => {
    const done = []
    const slept = []
    expect(await connectWithRetry(async () => 1, { sleep: async (ms) => { slept.push(ms) }, onDone: (r) => done.push(r) })).toBe(1)
    expect(slept).toEqual([])
    expect(done).toEqual([])
  })

  it('always refused → every wait used, then the LAST error rethrown unchanged (gave-up)', async () => {
    const errors = []
    const done = []
    let n = 0
    const p = connectWithRetry(async () => { const e = refused(); e.message += ` #${++n}`; errors.push(e); throw e }, {
      delays: [1, 2, 3],
      sleep: async () => {},
      onDone: (r) => done.push(r),
    })
    const caught = await p.catch((e) => e)
    expect(n).toBe(4)
    expect(caught).toBe(errors.at(-1))
    expect(done).toEqual([{ attempts: 4, waitedMs: 6, result: 'gave-up', code: 'ECONNREFUSED' }])
  })

  it('another error is never retried (first attempt, or after a refused one → failed)', async () => {
    const reset = Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' })
    let n = 0
    await expect(connectWithRetry(async () => { n++; throw reset }, { delays: [1, 1], sleep: async () => {} })).rejects.toBe(reset)
    expect(n).toBe(1)

    const done = []
    const timeout = new Error('Connection timeout (3000ms)')
    n = 0
    await expect(connectWithRetry(async () => { if (++n === 1) throw refused(); throw timeout }, {
      delays: [1, 1, 1], sleep: async () => {}, onDone: (r) => done.push(r),
    })).rejects.toBe(timeout)
    expect(n).toBe(2)
    expect(done).toEqual([{ attempts: 2, waitedMs: 1, result: 'failed', code: null }])
  })

  it('delays: [] = one attempt (the modes that never retry); callback errors are swallowed', async () => {
    let n = 0
    const err = refused()
    await expect(connectWithRetry(async () => { n++; throw err }, { delays: [] })).rejects.toBe(err)
    expect(n).toBe(1)
    n = 0
    const value = await connectWithRetry(async () => { if (++n < 2) throw refused(); return 'ok' }, {
      delays: [1], sleep: async () => {},
      onRetry: () => { throw new Error('log broke') },
      onDone: () => { throw new Error('log broke') },
    })
    expect(value).toBe('ok')
  })
})

// ---------------------------------------------------------------------------------------------
// End to end: the real helpers against a closed port, then a mock server on that port.

const QID = 'q-0123abcd-0123456789abcdef'
const fast = (script, args, env, stdin) => runHelper(script, args, env, stdin, { nodeArgs: FAST_CONNECT_RETRY_NODE_ARGS })

/** A port that refuses connections now, and the env of a mock that will listen there later. */
async function closedPort() {
  const probe = await startMockRemote({})
  await probe.close()
  return { port: Number(probe.env.BAT_REMOTE_PORT), env: probe.env, dir: probe.dir }
}

async function waitFor(check, timeoutMs = 5_000) {
  const until = Date.now() + timeoutMs
  while (Date.now() < until) {
    if (check()) return true
    await new Promise((r) => setTimeout(r, 10))
  }
  return false
}

/**
 * Runs the helper against a closed port; after its first refused attempt (the first connect-retry
 * log line) starts a mock with `replies` on that port. Resolves with the run and the mock.
 */
async function refusedThenAccepted(script, args, replies, stdin) {
  const closed = await closedPort()
  const running = fast(script, args, closed.env, stdin)
  const script0 = script.replace(/\.mjs$/, '')
  const sawRetry = await waitFor(() => helperEvents(closed.dir, script0, 'connect-retry').length > 0)
  expect(sawRetry, 'the helper logged a connect-retry').toBe(true)
  const remote = await startMockRemote(replies, { port: closed.port })
  try {
    const r = await running
    return { r, remote, dir: closed.dir, script: script0 }
  } finally {
    await remote.close()
  }
}

function expectRetryLog(dir, script, mode, result) {
  const retries = helperEvents(dir, script, 'connect-retry')
  expect(retries.length).toBeGreaterThan(0)
  retries.forEach((e, i) => {
    expect(e).toMatchObject({ mode, attempt: i + 1, code: 'ECONNREFUSED' })
    expect(typeof e.waitMs).toBe('number')
    expect(Object.keys(e).sort()).toEqual(['attempt', 'code', 'event', 'mode', 'pid', 'script', 'ts', 'waitMs'])
  })
  const end = helperEvents(dir, script, 'connect-retry-end')
  expect(end).toHaveLength(1)
  expect(end[0]).toMatchObject({ mode, result, attempts: retries.length + 1 })
  // no token, no message text in the log lines of the retry
  for (const e of [...retries, ...end]) expect(JSON.stringify(e)).not.toContain('test-token')
}

describe('refused, then accepted → success, sent once (BUG-260)', () => {
  it('bat-notify (plain notify, --submit)', async () => {
    const { r, remote, dir } = await refusedThenAccepted('bat-notify.mjs', ['--source', 'T1044', '--submit', 'T1044 完成'], {})
    expect(r.code, r.stderr).toBe(0)
    expect(remote.connections).toBe(1)
    expect(remote.invokes.map(i => i.channel)).toEqual(['terminal:notify', 'pty:write', 'terminal:keypress'])
    expect(r.stderr).not.toContain('Cannot connect')
    expectRetryLog(dir, 'bat-notify', 'notify', 'connected')
  }, 20000)

  it('bat-notify --ask', async () => {
    const asked = { result: { ok: true, questionId: QID, status: 'pending', towerTerminalId: 'tower-1', createdAt: 1, expiresAt: 2, masked: 0 } }
    const { r, remote, dir } = await refusedThenAccepted('bat-notify.mjs', ['--ask', '--submit', 'T1044 提問'], { 'question:ask': asked }, JSON.stringify({ question: 'Q-1 ok?' }))
    expect(r.code, r.stderr).toBe(0)
    expect(remote.invokes.map(i => i.channel)).toEqual(['question:ask', 'terminal:notify', 'pty:write', 'terminal:keypress'])
    expect(r.stdout).toContain(`  question: ${QID}`)
    expectRetryLog(dir, 'bat-notify', 'ask', 'connected')
  }, 20000)

  it('bat-notify --wait-answer', async () => {
    const reply = { result: { ok: true, questionId: QID, status: 'answered', choice: 1 } }
    const { r, remote, dir } = await refusedThenAccepted('bat-notify.mjs', ['--wait-answer', QID, '--timeout-ms', '1000'], { 'question:wait': reply })
    expect(r.code, r.stderr).toBe(0)
    expect(remote.invokes.map(i => i.channel)).toEqual(['question:wait'])
    expectRetryLog(dir, 'bat-notify', 'wait-answer', 'connected')
  }, 20000)

  it('bat-terminal --close-worker', async () => {
    const ok = { result: { ok: true, terminalId: 'w'.repeat(32), closeAt: 123, delayMs: 10000 } }
    const { r, remote, dir } = await refusedThenAccepted('bat-terminal.mjs', ['--close-worker', 'T1044', '--notify-id', 'tower-1'], { 'terminal:close-worker': ok })
    expect(r.code, r.stderr).toBe(0)
    expect(remote.invokes.map(i => i.channel)).toEqual(['terminal:close-worker'])
    expectRetryLog(dir, 'bat-terminal', 'close-worker', 'connected')
  }, 20000)

  it('bat-terminal --answer', async () => {
    const answered = { result: { ok: true, questionId: QID, status: 'answered', answeredAt: 5, masked: 0 } }
    const { r, remote, dir } = await refusedThenAccepted('bat-terminal.mjs', ['--answer', QID, '--notify-id', 'tower-1'], { 'question:answer': answered }, 'B')
    expect(r.code, r.stderr).toBe(0)
    expect(remote.invokes.map(i => i.channel)).toEqual(['question:answer'])
    expect(r.stdout.trim().split(/\r?\n/)).toEqual([`✓ Question answered: ${QID}`, `  answered: ${QID}`])
    expectRetryLog(dir, 'bat-terminal', 'answer', 'connected')
  }, 20000)
})

describe('always refused → the same output and exit code as before, after the waits (BUG-260)', () => {
  const cases = [
    ['bat-notify.mjs', ['--source', 'T1044', 'T1044 完成'], undefined, 'notify', null],
    ['bat-notify.mjs', ['--ask', '--submit', 'T1044 提問'], JSON.stringify({ question: 'ok?' }), 'ask', 'ask: CONNECT_FAILED'],
    ['bat-notify.mjs', ['--cancel-question', QID], undefined, 'cancel-question', 'cancel-question: CONNECT_FAILED'],
    ['bat-terminal.mjs', ['--close-worker', 'T1044', '--notify-id', 'tower-1'], undefined, 'close-worker', 'close-worker: CONNECT_FAILED'],
    ['bat-terminal.mjs', ['--answer', QID, '--notify-id', 'tower-1'], 'B', 'answer', 'answer: CONNECT_FAILED'],
  ]
  for (const [script, args, stdin, mode, lastLine] of cases) {
    it(`${script} ${args[0]}`, async () => {
      const closed = await closedPort()
      const r = await fast(script, args, closed.env, stdin)
      expect(r.code).toBe(1)
      const prefix = script === 'bat-terminal.mjs' ? '(?:Warning: .*\\r?\\n)*' : ''
      const tail = lastLine ? `\\r?\\n${lastLine}` : ''
      expect(r.stderr).toMatch(new RegExp(`^${prefix}Error: Cannot connect to BAT RemoteServer \\(port ${closed.port}\\): connect ECONNREFUSED 127\\.0\\.0\\.1:${closed.port}${tail}\\r?\\n$`))
      expect(r.stdout).toBe('')
      // waited the (shortened) waits: 3 s
      expect(r.ms).toBeGreaterThanOrEqual(2_900)
      const name = script.replace(/\.mjs$/, '')
      expectRetryLog(closed.dir, name, mode, 'gave-up')
      expect(helperEvents(closed.dir, name, 'exit').at(-1)).toMatchObject({ code: 1, reason: 'connect-failed' })
    }, 20000)
  }
})

describe('a failure after the TCP connection is never retried (BUG-260)', () => {
  it('auth refused → one connection, exit 1 as before', async () => {
    const remote = await startMockRemote({}, { authError: 'Invalid token' })
    try {
      const notify = await fast('bat-notify.mjs', ['--source', 'T1044', 'T1044 完成'], remote.env)
      expect(notify.code).toBe(1)
      expect(notify.stderr).toContain('Error: Authentication failed: Invalid token')
      const close = await fast('bat-terminal.mjs', ['--close-worker', 'T1044', '--notify-id', 'tower-1'], remote.env)
      expect(close.code).toBe(1)
      expect(close.stderr).toContain('Authentication failed')
      expect(remote.connections).toBe(2)
      expect(remote.invokes).toEqual([])
      expect(helperEvents(remote.dir, 'bat-notify', 'connect-retry')).toEqual([])
      expect(helperEvents(remote.dir, 'bat-terminal', 'connect-retry')).toEqual([])
    } finally {
      await remote.close()
    }
  }, 20000)

  it('invoke error → the request sent once, one connection', async () => {
    const remote = await startMockRemote({ 'terminal:close-worker': { error: 'boom' }, 'question:answer': { error: 'boom' } })
    try {
      const close = await fast('bat-terminal.mjs', ['--close-worker', 'T1044', '--notify-id', 'tower-1'], remote.env)
      expect(close.code).toBe(1)
      const answer = await fast('bat-terminal.mjs', ['--answer', QID, '--notify-id', 'tower-1'], remote.env, 'B')
      expect(answer.code).toBe(1)
      expect(remote.connections).toBe(2)
      expect(remote.invokes.map(i => i.channel)).toEqual(['terminal:close-worker', 'question:answer'])
      expect(helperEvents(remote.dir, 'bat-terminal', 'connect-retry')).toEqual([])
    } finally {
      await remote.close()
    }
  }, 20000)

  it('--ask: notify fails after the retry → question:cancel, exit 1 (T0716 unchanged)', async () => {
    const asked = { result: { ok: true, questionId: QID, status: 'pending', towerTerminalId: 'tower-1', createdAt: 1, expiresAt: 2, masked: 0 } }
    const cancelled = { result: { ok: true, questionId: QID, status: 'cancelled', endReason: 'worker' } }
    const { r, remote } = await refusedThenAccepted('bat-notify.mjs', ['--ask', '--submit', 'T1044 提問'],
      { 'question:ask': asked, 'terminal:notify': { result: false }, 'question:cancel': cancelled }, JSON.stringify({ question: 'ok?' }))
    expect(r.code).toBe(1)
    expect(remote.connections).toBe(1)
    expect(remote.invokes.map(i => i.channel)).toEqual(['question:ask', 'terminal:notify', 'question:cancel'])
    expect(r.stderr.trim().split(/\r?\n/).slice(-2)).toEqual(['ask: NOTIFY_STEP notify', 'ask: NOTIFY_FAILED'])
  }, 20000)
})

describe('the modes that never retry stay one attempt (BUG-260 scope)', () => {
  const cases = [
    ['--set-role', ['--set-role', 'tower'], 'set-role: CONNECT_FAILED'],
    ['--worktree-status', ['--worktree-status'], 'worktree-status: CONNECT_FAILED'],
    ['dispatch (create)', ['--skill', 'ct-exec', '--workorder', 'T1044', '--notify-id', 'tower-1', '--workspace', 'ws-1'], null],
  ]
  for (const [name, args, line] of cases) {
    it(name, async () => {
      const closed = await closedPort()
      const r = await fast('bat-terminal.mjs', args, { ...closed.env, BAT_TERMINAL_ID: 'tower-1' })
      expect(r.code).toBe(1)
      expect(r.stderr).toContain(`Error: Cannot connect to BAT RemoteServer (port ${closed.port}): connect ECONNREFUSED`)
      if (line) expect(r.stderr.trim().split(/\r?\n/).at(-1)).toBe(line)
      expect(helperEvents(closed.dir, 'bat-terminal', 'connect-retry')).toEqual([])
      expect(helperEvents(closed.dir, 'bat-terminal', 'connect-retry-end')).toEqual([])
      expect(r.ms).toBeLessThan(2_900)
    }, 20000)
  }
})
