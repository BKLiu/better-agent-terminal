// BUG-260 / T1044: test-only preload (`node --import <this file's URL> scripts/bat-*.mjs …`) that
// shortens the refused-connect retry of bat-notify.mjs / bat-terminal.mjs from about 90 s to
// FAST_CONNECT_RETRY_TOTAL_MS, so a run against a closed port can be tested end to end. The
// helpers and their constants are unchanged: the ESM resolve hook below only redirects their
// `./_bat-connect-retry.mjs` import to _fast-connect-retry-shim.mjs, which re-exports the real
// module and gives connectWithRetry() shorter default waits (an explicit `delays`, e.g. the
// `{ delays: [] }` of the modes that never retry, is kept). Not a test file (no `.test.`).
//
// module.registerHooks (in-thread, Node >= 22.15; CI runs Node 24): module.register() prints a
// DEP0205 warning on Node 26, which would change the helpers' stderr under test.
import { registerHooks } from 'node:module'

const SHIM = new URL('./_fast-connect-retry-shim.mjs', import.meta.url).href
const HELPER_PARENT = /\/scripts\/bat-(notify|terminal)\.mjs$/

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === './_bat-connect-retry.mjs' && HELPER_PARENT.test(context.parentURL ?? '')) {
      return { url: SHIM, shortCircuit: true }
    }
    return nextResolve(specifier, context)
  },
})
