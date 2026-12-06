/**
 * T1060 (T1059 W1, D708): the renderer launch wrapper `withBatMcpLaunchArgs` adds Settings "Codex default model"
 * as `-m <model>` to a codex-cli tab (new / restored / default / ⏻ restart all go through it), after the BAT MCP
 * args — also when those are unavailable. Empty setting → byte for byte as before; `{ resume: true }` → none;
 * custom args choosing the model → none; other agents never.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { withBatMcpLaunchArgs } from '../bat-mcp-launch'
import { settingsStore } from '../../stores/settings-store'

const MCP = "-c 'mcp_servers.bat.command=node'"
let batMcpLaunchArgs: ReturnType<typeof vi.fn>
let debugLog: ReturnType<typeof vi.fn>
let original: unknown

function setModel(value: string | undefined) {
  vi.spyOn(settingsStore, 'getSettings').mockReturnValue({ ...settingsStore.getSettings(), codexDefaultModel: value })
}

beforeEach(() => {
  original = (window as unknown as { electronAPI?: unknown }).electronAPI
  batMcpLaunchArgs = vi.fn(async () => MCP)
  debugLog = vi.fn()
  ;(window as unknown as { electronAPI: unknown }).electronAPI = { agent: { batMcpLaunchArgs }, debug: { log: debugLog } }
})
afterEach(() => {
  vi.restoreAllMocks()
  ;(window as unknown as { electronAPI: unknown }).electronAPI = original
})

describe('withBatMcpLaunchArgs + Codex default model', () => {
  it('empty / invalid setting → exactly the pre-T1060 command (with and without MCP args)', async () => {
    for (const value of [undefined, '', '  ', 'bad model']) {
      setModel(value)
      expect(await withBatMcpLaunchArgs('codex', 'codex-cli', 'bash', '--yolo', 't1')).toBe(`codex ${MCP}`)
      expect(await withBatMcpLaunchArgs('codex', 'codex-cli', 'bash', '--yolo', 't1', undefined, { resume: true })).toBe(`codex ${MCP}`)
      batMcpLaunchArgs.mockResolvedValueOnce('')
      expect(await withBatMcpLaunchArgs('codex', 'codex-cli', 'pwsh.exe', undefined, 't1')).toBe('codex')
      batMcpLaunchArgs.mockRejectedValueOnce(new Error('No handler'))
      expect(await withBatMcpLaunchArgs('codex', 'codex-cli', 'cmd.exe', undefined, 't1')).toBe('codex')
    }
  })

  it('set → `-m <model>` after the MCP args; also when the MCP args are empty or unavailable', async () => {
    setModel('gpt-5.4')
    expect(await withBatMcpLaunchArgs('codex', 'codex-cli', 'bash', '--yolo', 't1')).toBe(`codex ${MCP} -m gpt-5.4`)
    batMcpLaunchArgs.mockResolvedValueOnce('--no-daemon')
    expect(await withBatMcpLaunchArgs('codex', 'codex-cli', 'pwsh.exe', undefined, 't1')).toBe('codex --no-daemon -m gpt-5.4')
    batMcpLaunchArgs.mockResolvedValueOnce('')
    expect(await withBatMcpLaunchArgs('codex', 'codex-cli', 'powershell.exe', undefined, 't1')).toBe('codex -m gpt-5.4')
    batMcpLaunchArgs.mockRejectedValueOnce(new Error('No handler'))
    expect(await withBatMcpLaunchArgs('codex', 'codex-cli', 'cmd.exe', undefined, 't1')).toBe('codex -m gpt-5.4')
    // the MCP request itself is unchanged (no model goes to the host)
    expect(batMcpLaunchArgs).toHaveBeenCalledWith('codex-cli', 'posix', '--yolo', 't1')
  })

  it('resume → no -m; custom args choosing the model → no -m', async () => {
    setModel('gpt-5.4')
    expect(await withBatMcpLaunchArgs('codex', 'codex-cli', 'bash', '', 't1', undefined, { resume: true })).toBe(`codex ${MCP}`)
    for (const args of ['-m o3', '--model=o3', "-c 'model=\"o3\"'", '--profile w', '--oss']) {
      expect(await withBatMcpLaunchArgs('codex', 'codex-cli', 'bash', args, 't1'), args).toBe(`codex ${MCP}`)
    }
    expect(await withBatMcpLaunchArgs('codex', 'codex-cli', 'bash', '-c model_reasoning_effort=high', 't1')).toBe(`codex ${MCP} -m gpt-5.4`)
  })

  it('claude / other agents never get it', async () => {
    setModel('gpt-5.4')
    expect(await withBatMcpLaunchArgs('claude', 'claude-cli', 'bash', '', 't1', 'ws · t1')).toBe(`claude ${MCP}`)
    expect(await withBatMcpLaunchArgs('gemini', 'gemini-cli', 'bash', '', 't1')).toBe('gemini')
    expect(await withBatMcpLaunchArgs('agy', 'antigravity-cli', 'bash', '', 't1')).toBe('agy')
  })

  it('logs the decision for codex tabs only', async () => {
    setModel('gpt-5.4')
    await withBatMcpLaunchArgs('codex', 'codex-cli', 'bash', '', 't1')
    await withBatMcpLaunchArgs('claude', 'claude-cli', 'bash', '', 't1')
    expect(debugLog.mock.calls.map(c => c[0])).toEqual(['[agent-command] codex model tab decision=setting model=gpt-5.4'])
  })
})
