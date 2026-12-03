// scripts/_bat-connect-retry.mjs
// BUG-260 / T1044: retry a helper's connection to the BAT RemoteServer while it is refused.
//
// Why: with the PTY holder kept across an upgrade (PLAN-065), a Worker keeps running while the
// BAT main process is stopped and restarted (about 25 s to 2.5 min, T1042). The RemoteServer is
// not listening in that gap, so a helper's TCP connect is refused within a few ms and the
// Worker's completion notify used to fail at once (`connect-failed`, the Tower never woke up).
//
// Rules (T1044, do not widen without a Tower decision):
//   - Retry ONLY when the TCP connection was never established: `ECONNREFUSED`. Anything after
//     the socket connected (TLS / upgrade / fingerprint / auth / invoke errors, timeouts) is
//     never retried, so a notify / answer is never sent twice.
//   - Used by: bat-notify.mjs (every mode, incl. --ask / --wait-answer / --cancel-question) and
//     bat-terminal.mjs --close-worker / --answer. NOT by dispatch (create: Recovery hold /
//     RECOVERY_PENDING rules), --set-role, --worktree-status, queries, bat-hook.mjs (1.8 s
//     deadline, silent failure) or bat-mcp.mjs.
//   - Waits 1 → 2 → 4 → 8 s (capped), at most CONNECT_RETRY_MAX_TOTAL_MS in all; then the last
//     error is thrown and the caller fails exactly as before (same stderr / exit code).
//   - No environment variable or command-line flag changes these values. Tests pass `delays` /
//     `sleep` to connectWithRetry() directly (in-process); the helpers always use the defaults.
//   - The caller logs one line per retry (attempt, wait, error code) — never content or tokens.
//
// Zero dependencies, no I/O of its own: the helpers stay runnable from <resources>/scripts and
// <installRoot>/scripts (listed in build.extraResources and serverBundleHelperScripts).

/** First wait after a refused connect (BUG-260). */
export const CONNECT_RETRY_FIRST_DELAY_MS = 1_000
/** Longest single wait; the waits double up to this (BUG-260). */
export const CONNECT_RETRY_MAX_DELAY_MS = 8_000
/** All waits together; past this the helper fails as before (BUG-260, T1044: about 90 s). */
export const CONNECT_RETRY_MAX_TOTAL_MS = 90_000
/** Error codes meaning "no TCP connection was made" — the only ones retried (BUG-260). */
export const CONNECT_RETRY_CODES = Object.freeze(['ECONNREFUSED'])

/**
 * The waits between attempts: doubling from `firstMs`, capped at `maxMs`, the last one cut so the
 * sum is exactly `totalMs` (defaults: 1, 2, 4, 8 × 10, 3 s = 90 s, 15 attempts).
 */
export function connectRetryDelays({
  firstMs = CONNECT_RETRY_FIRST_DELAY_MS,
  maxMs = CONNECT_RETRY_MAX_DELAY_MS,
  totalMs = CONNECT_RETRY_MAX_TOTAL_MS,
} = {}) {
  const delays = []
  let next = firstMs
  let sum = 0
  while (sum < totalMs && next > 0) {
    const wait = Math.min(next, maxMs, totalMs - sum)
    delays.push(wait)
    sum += wait
    next = Math.min(next * 2, maxMs)
  }
  return delays
}

/** True when `err` says the TCP connection was refused (never established). */
export function isConnectRefused(err) {
  return typeof err?.code === 'string' && CONNECT_RETRY_CODES.includes(err.code)
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Runs `attempt()` (one fresh connect; must not have sent anything when it rejects with a refused
 * error) until it resolves, fails with another error, or the waits run out. Resolves with what
 * `attempt()` resolved with; otherwise rejects with the LAST error, unchanged.
 *
 * `onRetry({ attempt, waitMs, code })` runs before each wait (`attempt` = the 1-based attempt that
 * was refused); `onDone({ attempts, waitedMs, result })` runs once at the end when at least one
 * retry happened (`result`: 'connected' | 'gave-up' | 'failed'). Callback errors are swallowed.
 */
export async function connectWithRetry(attempt, {
  delays = connectRetryDelays(),
  sleep = defaultSleep,
  onRetry = null,
  onDone = null,
} = {}) {
  let waitedMs = 0
  for (let n = 1; ; n++) {
    try {
      const value = await attempt()
      if (n > 1) safeCall(onDone, { attempts: n, waitedMs, result: 'connected' })
      return value
    } catch (err) {
      const waitMs = delays[n - 1]
      if (!isConnectRefused(err) || waitMs === undefined) {
        if (n > 1) safeCall(onDone, { attempts: n, waitedMs, result: isConnectRefused(err) ? 'gave-up' : 'failed', code: errCode(err) })
        throw err
      }
      safeCall(onRetry, { attempt: n, waitMs, code: errCode(err) })
      await sleep(waitMs)
      waitedMs += waitMs
    }
  }
}

function errCode(err) {
  return typeof err?.code === 'string' ? err.code : null
}

function safeCall(fn, arg) {
  if (typeof fn !== 'function') return
  try { fn(arg) } catch { /* diagnostics only */ }
}
