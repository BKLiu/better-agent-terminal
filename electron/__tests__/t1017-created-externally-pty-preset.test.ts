// @vitest-environment node
/**
 * T1017 (BUG-247 follow-up): `terminal:created-externally` carries `ptyAgentPreset` — the preset
 * `createWithCommand` recorded on the PTY — for the agy preset only, so the renderer can show a
 * helper-dispatched agy Worker tab's xterm screen in its thumbnail (`previewAgentPreset`, never saved).
 *   - helper agent mode `--agent agy` (resolved `antigravity-cli`) → `ptyAgentPreset: 'antigravity-cli'`
 *   - claude / codex agent mode → not sent (payload as before)
 *   - raw command mode never: not even with `agent: 'antigravity-cli'` in its payload (BUG-155 / T0639)
 *   - the PTY's `agentPreset` is recorded exactly as before
 */
import { describe, expect, it, vi } from 'vitest'
import { registerTerminalHandlers, type TerminalHandlerDeps } from '../handlers/terminal'
import type { HandlerContext, SharedHandler } from '../handlers/types'

vi.mock('../remote/remote-logger', () => ({
  mirrorToBatScripts: () => {},
  pickWhitelistedEnv: () => ({}),
}))

interface Emitted { channel: string; payload: Record<string, unknown> }

function setup(agentId: string) {
  const handlers = new Map<string, SharedHandler>()
  const emitted: Emitted[] = []
  const created: Array<Record<string, unknown>> = []
  const deps: TerminalHandlerDeps = {
    getPtyManager: () => ({
      isAlive: () => false,
      create: (opts) => { created.push(opts as unknown as Record<string, unknown>); return true },
      write: () => {},
    }),
    emit: (channel, payload) => { emitted.push({ channel, payload: payload as Record<string, unknown> }); return 1 },
    readSettings: () => null,
    buildAgentPromptCommand: async (opts) => ({
      command: `x /${opts.skill} ${opts.workorder}`,
      agentId,
      prompt: '',
      prefixNormalized: false,
    }),
    existsSync: () => false,
  }
  registerTerminalHandlers((channel, handler) => { handlers.set(channel, handler) }, deps)
  const invoke = (channel: string, ctx: HandlerContext, ...args: unknown[]) => Promise.resolve(handlers.get(channel)!(ctx, ...args))
  return { emitted, created, invoke }
}

const HELPER: HandlerContext = { windowId: null, connectionId: 'conn-1', helper: { terminalId: 'tower-1', role: 'tower' } } as HandlerContext
const dispatch = { id: 'w1', cwd: '/r', skill: 'ct-exec', workorder: 'T1017', customEnv: { BAT_TOWER_TERMINAL_ID: 'tower-1' } }

describe('created-externally ptyAgentPreset (T1017)', () => {
  it('helper agy Worker: the PTY preset is sent', async () => {
    vi.useFakeTimers()
    try {
      const t = setup('antigravity-cli')
      expect(await t.invoke('terminal:create-agent-command', HELPER, dispatch)).toBe(true)
      expect(t.created[0]).toHaveProperty('agentPreset', 'antigravity-cli')
      expect(t.emitted).toHaveLength(1)
      expect(t.emitted[0].channel).toBe('terminal:created-externally')
      expect(t.emitted[0].payload).toMatchObject({ id: 'w1', agent: 'antigravity-cli', ptyAgentPreset: 'antigravity-cli', dispatchedByHelper: true })
    } finally {
      vi.useRealTimers()
    }
  })

  it('helper claude / codex Workers: not sent (payload unchanged), preset recorded as before', async () => {
    vi.useFakeTimers()
    try {
      for (const agentId of ['claude-cli', 'codex-cli', 'gemini-cli']) {
        const t = setup(agentId)
        await t.invoke('terminal:create-agent-command', HELPER, dispatch)
        expect(t.created[0]).toHaveProperty('agentPreset', agentId)
        expect(t.emitted[0].payload, agentId).not.toHaveProperty('ptyAgentPreset')
      }
    } finally {
      vi.useRealTimers()
    }
  })

  it('raw command mode: never, whatever its payload says', async () => {
    vi.useFakeTimers()
    try {
      const t = setup('antigravity-cli')
      await t.invoke('terminal:create-with-command', HELPER, { id: 'w2', cwd: '/r', command: 'agy', agent: 'antigravity-cli', agentPreset: 'antigravity-cli', ptyAgentPreset: 'antigravity-cli' })
      expect(t.created[0]).not.toHaveProperty('agentPreset')
      expect(t.emitted[0].payload).not.toHaveProperty('ptyAgentPreset')
    } finally {
      vi.useRealTimers()
    }
  })
})
