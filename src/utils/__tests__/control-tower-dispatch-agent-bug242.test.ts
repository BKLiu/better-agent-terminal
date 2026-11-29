// @vitest-environment node
/**
 * BUG-242 / T1003: a panel one-click dispatch tab (ct-exec / ct-done) of a workspace whose default agent is agy
 * is created with `agentPreset: 'antigravity-cli'` (`controlTowerDispatchAgent`), so the main process records it
 * as an agy tab (electron/__tests__/panel-dispatch-agy-preset.test.ts covers the main side).
 *   - agy → `{ agentPreset: 'antigravity-cli' }`; claude / codex / no default → `{}` (unchanged)
 *   - the decision is only in `controlTowerDispatchAgent`: all four call sites (App.tsx / WorkspaceView.tsx
 *     exec + done) spread it into the `pty.createWithCommand` payload; none writes `agentPreset` itself
 *   - the commands (T0710 / T0992) and the dispatch env (T0995) are unchanged
 */
import * as fs from 'fs'
import * as path from 'path'
import { describe, expect, it } from 'vitest'
import {
  buildControlTowerWorkOrderCommand,
  controlTowerDispatchAgent,
  controlTowerDispatchEnv,
  PANEL_DISPATCH_AGY_PRESET,
  resolveControlTowerAgentRuntime,
} from '../control-tower-launch'

const ROOT = path.resolve(__dirname, '..', '..', '..')

describe('controlTowerDispatchAgent', () => {
  it('agy → the antigravity-cli preset; every other runtime → nothing', () => {
    expect(PANEL_DISPATCH_AGY_PRESET).toBe('antigravity-cli')
    expect(controlTowerDispatchAgent(resolveControlTowerAgentRuntime('antigravity-cli'))).toEqual({ agentPreset: 'antigravity-cli' })
    for (const preset of ['claude-code', 'claude-cli', 'claude-code-worktree', 'codex-cli', 'codex-agent', 'gemini-cli', undefined]) {
      expect(controlTowerDispatchAgent(resolveControlTowerAgentRuntime(preset))).toEqual({})
    }
  })

  it('the claude command and the dispatch env are unchanged (T0710 / T0995)', () => {
    expect(buildControlTowerWorkOrderCommand(resolveControlTowerAgentRuntime('claude-cli'), 'exec', 'T1003')).toBe('claude "/ct-exec T1003"')
    expect(controlTowerDispatchEnv({ FOO: 'bar' })).toEqual({ MSYS_NO_PATHCONV: '1', FOO: 'bar' })
  })
})

describe('call sites (source guard)', () => {
  const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

  /** The payload object literals passed to `pty.createWithCommand(` in a file. */
  const payloads = (source: string): string[] => {
    const out: string[] = []
    let from = 0
    for (;;) {
      const at = source.indexOf('pty.createWithCommand({', from)
      if (at < 0) return out
      const end = source.indexOf('})', at)
      out.push(source.slice(at, end))
      from = end
    }
  }

  it('the four panel exec / done payloads spread controlTowerDispatchAgent(runtime); none sets agentPreset itself', () => {
    for (const rel of ['src/App.tsx', 'src/components/WorkspaceView.tsx']) {
      const found = payloads(read(rel))
      expect(found, rel).toHaveLength(2)
      for (const payload of found) {
        expect(payload).toContain('...controlTowerDispatchAgent(runtime)')
        expect(payload).not.toMatch(/agentPreset\s*:/)
      }
    }
  })

  it('only control-tower-launch.ts and the two call sites use the decision in the renderer', () => {
    const hits: string[] = []
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) { if (entry.name !== '__tests__') walk(full) }
        else if (/\.(ts|tsx)$/.test(entry.name) && fs.readFileSync(full, 'utf8').includes('controlTowerDispatchAgent(')) hits.push(path.relative(ROOT, full).replace(/\\/g, '/'))
      }
    }
    walk(path.join(ROOT, 'src'))
    expect(hits.sort()).toEqual(['src/App.tsx', 'src/components/WorkspaceView.tsx', 'src/utils/control-tower-launch.ts'])
  })
})
