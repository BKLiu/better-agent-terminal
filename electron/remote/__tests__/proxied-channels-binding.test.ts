/**
 * T0392 (BUG-095): `claude:abort-session` was registered via registerHandler()
 * but missing from PROXIED_CHANNELS. bindProxiedHandlersToIpc() (main.ts) only
 * binds ipcMain.handle for PROXIED_CHANNELS, so every renderer abort rejected
 * with "No handler registered".
 *
 * Static guard: every literal `registerHandler('<channel>'` in electron/ must
 * be in PROXIED_CHANNELS, or carry its own ipcMain.handle, or be listed in
 * REGISTRY_ONLY_CHANNELS with a reason.
 */
import * as fs from 'fs'
import * as path from 'path'
import { describe, expect, it } from 'vitest'
import { PROXIED_CHANNELS } from '../protocol'
import { HELPER_CHANNEL_ROLES } from '../helper-capability'

/**
 * Channels intentionally reachable only through the handler registry (remote
 * server invoke frames), never from the local renderer. Each entry needs a reason.
 */
const REGISTRY_ONLY_CHANNELS: ReadonlyMap<string, string> = new Map([
  ['terminal:close-worker', 'PLAN-041 / T0535: only bat-terminal.mjs --close-worker calls it, over RemoteServer; a renderer never closes a Worker through it'],
  ['terminal:set-role', 'T0562: only bat-terminal.mjs --set-role tower calls it, over RemoteServer; a renderer retitles through terminal:role-changed'],
  ['terminal:new-conversation', 'T1053: only bat-terminal.mjs --new-conversation calls it, over RemoteServer, for the caller\'s own Tower tab; a renderer uses -list / -cancel'],
  // PLAN-047 M1 / T0582: read-only helper queries answered by the caller's capability (ctx.helper)
  ['terminal:whoami', 'T0582: a helper (MCP shim / CT) over RemoteServer, answered by its capability; a renderer knows its tabs'],
  ['terminal:list', 'T0582: a helper over RemoteServer, scoped by its capability; a renderer has the workspace store'],
  ['terminal:get-state', 'T0582: a helper over RemoteServer, scoped by its capability; a renderer sees pty:output'],
  ['terminal:read-output', 'T0582: a helper over RemoteServer, scoped + masked; a renderer reads pty:get-buffer'],
  ['terminal:wait', 'T0582: a helper long poll over RemoteServer; a renderer is pushed pty:output / pty:exit'],
  ['worktree:terminal-status', 'T0585: a helper (MCP shim / CT) reads the worktree status of an isolated Worker over RemoteServer, scoped by its capability'],
  ['terminal:report-hook', 'T0590: only scripts/bat-hook.mjs (a claude hook) calls it, over RemoteServer, for its own tab; a renderer has no blocked state to report'],
  // PLAN-048 / T0607: Worker asks its Tower (electron/tower-questions.ts), answered by the caller's capability
  ['question:ask', 'T0607: only a Worker helper (bat-notify.mjs --ask) over RemoteServer, to its own tower; a renderer never asks'],
  ['question:cancel', 'T0607: only a Worker helper over RemoteServer, its own questions'],
  ['question:answer', 'T0607: only a Tower helper (bat-terminal.mjs --answer) over RemoteServer, questions sent to it'],
  ['question:list', 'T0607: a helper (MCP shim / CT) over RemoteServer, scoped by its capability'],
  ['question:wait', 'T0607: a helper long poll over RemoteServer, scoped by its capability'],
])

const ELECTRON_DIR = path.resolve(__dirname, '..', '..')

function listSourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue
      out.push(...listSourceFiles(full))
    } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
      out.push(full)
    }
  }
  return out
}

// Whole-file match (not per line): calls such as `ipcMain.handle(\n  'server-bundle:download',`
// span lines.
function scan(pattern: RegExp, dir = ELECTRON_DIR, found = new Map<string, string[]>()): Map<string, string[]> {
  for (const file of listSourceFiles(dir)) {
    const source = fs.readFileSync(file, 'utf8')
    for (const match of source.matchAll(pattern)) {
      const line = source.slice(0, match.index).split('\n').length
      const where = `${path.relative(ELECTRON_DIR, file).replace(/\\/g, '/')}:${line}`
      found.set(match[1], [...(found.get(match[1]) ?? []), where])
    }
  }
  return found
}

// Shared handler modules (electron/handlers/*.ts, PLAN-036) register through the
// `register` parameter they are handed (= registerHandler on both hosts); so does
// git-scaffold (electron/git/git-ipc.ts, called from handlers/git.ts since T0405).
const SHARED_REGISTER = /(?<![\w.])register\(\s*['"`]([^'"`$]+)['"`]/g
const registered = scan(
  SHARED_REGISTER,
  path.join(ELECTRON_DIR, 'git'),
  scan(
    SHARED_REGISTER,
    path.join(ELECTRON_DIR, 'handlers'),
    scan(/registerHandler\(\s*['"`]([^'"`$]+)['"`]/g),
  ),
)
const directIpc = scan(/ipcMain\.handle(?:Once)?\(\s*['"`]([^'"`$]+)['"`]/g)

describe('registerHandler channels are bound to IPC (BUG-095 guard)', () => {
  it('scanner finds the registered channels (guards against regex rot)', () => {
    expect(registered.size).toBeGreaterThan(50)
    expect(registered.has('claude:send-message')).toBe(true)
    expect(registered.has('git-scaffold:healthCheck')).toBe(true)
    expect(registered.has('terminal:create-with-command')).toBe(true)
  })

  it('claude:abort-session is proxied (bound to ipcMain.handle)', () => {
    expect(registered.has('claude:abort-session')).toBe(true)
    expect(PROXIED_CHANNELS.has('claude:abort-session')).toBe(true)
  })

  it('every registered channel is in PROXIED_CHANNELS, has ipcMain.handle, or is REGISTRY_ONLY', () => {
    const orphans = [...registered]
      .filter(([channel]) =>
        !PROXIED_CHANNELS.has(channel) && !directIpc.has(channel) && !REGISTRY_ONLY_CHANNELS.has(channel))
      .map(([channel, where]) => `${channel} (${where.join(', ')})`)
    expect(orphans).toEqual([])
  })

  it('REGISTRY_ONLY_CHANNELS entries are real, unbound, and justified', () => {
    for (const [channel, reason] of REGISTRY_ONLY_CHANNELS) {
      expect(registered.has(channel), channel).toBe(true)
      expect(PROXIED_CHANNELS.has(channel), channel).toBe(false)
      expect(reason.trim().length, channel).toBeGreaterThan(0)
    }
  })

  it('T1057: worker-alert:* channels are local only (ipcMain.handle; not registered, proxied or a helper channel)', () => {
    const channels = ['worker-alert:select-sound', 'worker-alert:read-sound', 'worker-alert:notify', 'worker-alert:has-focused-window']
    for (const channel of channels) {
      expect(directIpc.get(channel), channel).toEqual([expect.stringMatching(/^main\.ts:\d+$/)])
      expect(registered.has(channel), channel).toBe(false)
      expect(PROXIED_CHANNELS.has(channel), channel).toBe(false)
      expect(Object.prototype.hasOwnProperty.call(HELPER_CHANNEL_ROLES, channel), channel).toBe(false)
    }
    expect([...directIpc.keys()].filter(c => c.startsWith('worker-alert:')).sort()).toEqual([...channels].sort())
    expect([...PROXIED_CHANNELS].filter(c => c.startsWith('worker-alert:'))).toEqual([])
    expect(Object.keys(HELPER_CHANNEL_ROLES).filter(c => c.startsWith('worker-alert:'))).toEqual([])
  })

  it('every preload ipcRenderer.invoke channel has an IPC binding', () => {
    const preload = fs.readFileSync(path.join(ELECTRON_DIR, 'preload.ts'), 'utf8')
    const invoked = new Set([...preload.matchAll(/ipcRenderer\.invoke\(\s*['"`]([^'"`$]+)['"`]/g)].map(m => m[1]))
    expect(invoked.size).toBeGreaterThan(50)
    const unbound = [...invoked].filter(channel => !PROXIED_CHANNELS.has(channel) && !directIpc.has(channel))
    expect(unbound).toEqual([])
  })
})
