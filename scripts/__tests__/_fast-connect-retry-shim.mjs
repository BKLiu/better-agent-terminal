// BUG-260 / T1044: what bat-notify.mjs / bat-terminal.mjs import as `./_bat-connect-retry.mjs` under
// _fast-connect-retry-preload.mjs (test only): the real module, with connectWithRetry() defaulting
// to short waits (50 → 100 → 200 → 400 ms capped, 3 s in all) instead of 1 → 8 s / 90 s.
// An explicit `delays` from the caller is kept. Not a test file (no `.test.`).
import * as real from '../_bat-connect-retry.mjs'

export * from '../_bat-connect-retry.mjs'

export const FAST_CONNECT_RETRY_TOTAL_MS = 3_000
const FAST_DELAYS = real.connectRetryDelays({ firstMs: 50, maxMs: 400, totalMs: FAST_CONNECT_RETRY_TOTAL_MS })

export function connectWithRetry(attempt, options = {}) {
  return real.connectWithRetry(attempt, { ...options, delays: options.delays ?? FAST_DELAYS })
}
