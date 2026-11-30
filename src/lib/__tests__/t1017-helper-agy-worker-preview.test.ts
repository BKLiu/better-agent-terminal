/**
 * T1017 (BUG-247 follow-up): a helper-dispatched agy Worker tab (`terminal:created-externally` with
 * `ptyAgentPreset: 'antigravity-cli'`) shows its xterm screen in the thumbnail like a BAT-launched agy tab
 * (T1013); helper claude / codex Workers and plain shells keep `outputPreview`.
 *   - the store keeps the PTY preset as `previewAgentPreset` (not `agentPreset`), never saved / restored
 *   - only the preview decision reads it (source guards: restore, ⏻ restart, launch, titles do not)
 * The agy recording (fixtures/agy-1.5.20-conpty-redraw.json) is replayed into a real xterm, as in
 * terminal-screen-preview.test.ts.
 */
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Terminal } from '@xterm/xterm'
import { Unicode11Addon } from '@xterm/addon-unicode11'

const replay = vi.hoisted(() => ({ requestPtyReplay: vi.fn() }))
vi.mock('../pty-replay', () => replay)

import { workspaceStore } from '../../stores/workspace-store'
import { appendPreviewInput, outputPreview } from '../thumbnail-preview'
import { refreshScreenPreview, registerTerminalScreen, screenPreview, screenPreviewPresetOf, createdExternallyPreviewPreset } from '../terminal-screen-preview'

interface Recording { cols: number; rows: number; chunks: [number, string][] }
const REC: Recording = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'agy-1.5.20-conpty-redraw.json'), 'utf8'))
const STATUS_USER = /^ 👤 demo\.usr.*Gemini 4 Neon/

const written = (terminal: Terminal, data: string) => new Promise<void>(resolve => terminal.write(data, resolve))

/** A real xterm holding the whole agy recording, and the outputPreview of the same output. */
async function agyScreen(): Promise<{ terminal: Terminal; output: string }> {
  const terminal = new Terminal({ allowProposedApi: true, cols: REC.cols, rows: REC.rows })
  terminal.loadAddon(new Unicode11Addon())
  terminal.unicode.activeVersion = '11'
  let raw = ''
  for (const [, d] of REC.chunks) {
    raw = appendPreviewInput(raw, d)
    await written(terminal, d)
  }
  return { terminal, output: outputPreview(raw) }
}

const saves: Array<{ terminals: Array<Record<string, unknown>> }> = []
let loadData: string | null = null

beforeEach(() => {
  saves.length = 0
  loadData = null
  ;(window as unknown as { electronAPI: unknown }).electronAPI = {
    debug: { log: vi.fn() },
    pty: { kill: vi.fn() },
    claude: { stopSession: vi.fn() },
    workspace: {
      save: vi.fn(async (data: string) => { saves.push(JSON.parse(data)); return true }),
      load: vi.fn(async () => loadData),
      adoptDetached: vi.fn(async () => null),
    },
  }
  workspaceStore.getState().workspaces.slice().forEach(w => workspaceStore.removeWorkspace(w.id))
})

afterEach(() => {
  workspaceStore.stopAutoSave()
})

const terminal = (id: string) => workspaceStore.getState().terminals.find(t => t.id === id)

describe('helper-dispatched agy Worker thumbnail (T1017)', () => {
  it('main sends the agy preset only', () => {
    expect(createdExternallyPreviewPreset('antigravity-cli')).toBe('antigravity-cli')
    for (const other of ['claude-cli', 'codex-cli', 'gemini-cli', 'claude-code', '', undefined]) {
      expect(createdExternallyPreviewPreset(other), String(other)).toBeUndefined()
    }
  })

  it('the store keeps it as previewAgentPreset, never as agentPreset; other tabs get neither', () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const base = { cwd: '/tmp/ws', workspaceId: ws.id, towerTerminalId: 'tower-1', dispatchedByHelper: true }
    workspaceStore.addExternalTerminal({ ...base, id: 'agy', command: 'agy -i x', agent: 'antigravity-cli', agentName: 'Antigravity CLI', workorder: 'T1017', ptyAgentPreset: 'antigravity-cli' })
    workspaceStore.addExternalTerminal({ ...base, id: 'claude', command: 'claude x', agent: 'claude-cli', workorder: 'T1018' })
    workspaceStore.addExternalTerminal({ ...base, id: 'codex', command: 'codex x', agent: 'codex-cli', workorder: 'T1019' })
    workspaceStore.addExternalTerminal({ cwd: '/tmp/ws', workspaceId: ws.id, id: 'shell' })
    expect(terminal('agy')).toMatchObject({ previewAgentPreset: 'antigravity-cli', title: 'Antigravity CLI · Worker · T1017' })
    for (const id of ['agy', 'claude', 'codex', 'shell']) expect(terminal(id), id).not.toHaveProperty('agentPreset')
    for (const id of ['claude', 'codex', 'shell']) expect(terminal(id), id).not.toHaveProperty('previewAgentPreset')
    expect(screenPreviewPresetOf(terminal('agy'))).toBe('antigravity-cli')
    for (const id of ['claude', 'codex', 'shell']) expect(screenPreviewPresetOf(terminal(id)), id).toBeUndefined()
    // a tab's own preset still wins (a BAT-launched tab never has previewAgentPreset)
    expect(screenPreviewPresetOf({ agentPreset: 'codex-cli', previewAgentPreset: 'antigravity-cli' })).toBe('codex-cli')
    expect(screenPreviewPresetOf({ agentPreset: 'antigravity-cli' })).toBe('antigravity-cli')
  })

  it('agy Worker tab: the screen (no repeated status lines); claude / codex / shell: outputPreview', async () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    const base = { cwd: '/tmp/ws', workspaceId: ws.id, towerTerminalId: 'tower-1', dispatchedByHelper: true }
    workspaceStore.addExternalTerminal({ ...base, id: 'p-agy', command: 'agy', agent: 'antigravity-cli', workorder: 'T1017', ptyAgentPreset: 'antigravity-cli' })
    workspaceStore.addExternalTerminal({ ...base, id: 'p-claude', command: 'claude', agent: 'claude-cli', workorder: 'T1018' })
    workspaceStore.addExternalTerminal({ ...base, id: 'p-codex', command: 'codex', agent: 'codex-cli', workorder: 'T1019' })
    workspaceStore.addExternalTerminal({ cwd: '/tmp/ws', workspaceId: ws.id, id: 'p-shell' })
    const { terminal: xterm, output } = await agyScreen()
    const offs = ['p-agy', 'p-claude', 'p-codex', 'p-shell'].map(id => registerTerminalScreen(id, xterm))

    const shown = new Map<string, string>()
    // what TerminalThumbnail's flush does for each tab
    for (const id of ['p-agy', 'p-claude', 'p-codex', 'p-shell']) {
      const agentPreset = screenPreviewPresetOf(workspaceStore.getState().terminals.find(t => t.id === id))
      if (!refreshScreenPreview(id, agentPreset, preview => shown.set(id, preview))) shown.set(id, output)
    }
    const screen = screenPreview(xterm)
    expect(shown.get('p-agy')).toBe(screen)
    expect(screen.split('\n').filter(l => STATUS_USER.test(l))).toHaveLength(1)
    for (const id of ['p-claude', 'p-codex', 'p-shell']) expect(shown.get(id), id).toBe(output)
    // the recording's outputPreview is the one with the piled-up copies (BUG-247), so the two differ
    expect(output).not.toBe(screen)

    offs.forEach(off => off())
    xterm.dispose()
  })

  it('not saved, so not restored', async () => {
    const ws = workspaceStore.addWorkspace('ws', '/tmp/ws')
    workspaceStore.addExternalTerminal({ id: 's-agy', cwd: '/tmp/ws', workspaceId: ws.id, command: 'agy', agent: 'antigravity-cli', towerTerminalId: 't', workorder: 'T1017', ptyAgentPreset: 'antigravity-cli' })
    await workspaceStore.save()
    const saved = saves[saves.length - 1].terminals.find(t => t.id === 's-agy')
    expect(saved).toBeDefined()
    expect(saved).not.toHaveProperty('previewAgentPreset')
    expect(saved).not.toHaveProperty('ptyAgentPreset')
    expect(saved?.agentPreset).toBeUndefined()

    loadData = JSON.stringify({ workspaces: workspaceStore.getState().workspaces, activeWorkspaceId: ws.id, terminals: saves[saves.length - 1].terminals })
    workspaceStore.removeTerminal('s-agy')
    await workspaceStore.load()
    expect(terminal('s-agy')).toBeDefined()
    expect(terminal('s-agy')).not.toHaveProperty('previewAgentPreset')
    expect(terminal('s-agy')?.agentPreset).toBeUndefined()
  })
})

describe('only the preview reads it (source guards)', () => {
  const root = path.join(__dirname, '..', '..', '..')
  const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8')
  function sources(dir: string): string[] {
    const out: string[] = []
    for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = path.posix.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (entry.name !== '__tests__' && entry.name !== 'node_modules') out.push(...sources(rel))
      } else if (/\.(ts|tsx|mjs)$/.test(entry.name) && !/\.test\./.test(entry.name)) out.push(rel)
    }
    return out
  }

  it('previewAgentPreset: declared in the type, set by addExternalTerminal, read by screenPreviewPresetOf only', () => {
    const hits = sources('src').filter(f => read(f).includes('previewAgentPreset')).sort()
    expect(hits).toEqual(['src/lib/terminal-screen-preview.ts', 'src/stores/workspace-store.ts', 'src/types/index.ts'])
    const store = read('src/stores/workspace-store.ts')
    expect(store.match(/previewAgentPreset/g)).toHaveLength(1)
    expect(store).toContain('{ previewAgentPreset: info.ptyAgentPreset }')
    // save() lists what it writes; this field is not in it
    const save = store.slice(store.indexOf('async save(): Promise<void> {'), store.indexOf('const data = JSON.stringify({'))
    expect(save).not.toMatch(/previewAgentPreset|ptyAgentPreset/)
    for (const f of ['src/components/WorkspaceView.tsx', 'src/lib/pty-replay.ts', 'src/components/TerminalPanel.tsx', 'src/lib/terminal-wheel-reports.ts', 'src/lib/tower-terminal-title.ts', 'src/lib/external-terminal-title.ts']) {
      expect(read(f), f).not.toMatch(/previewAgentPreset|ptyAgentPreset/)
    }
  })

  it('ptyAgentPreset: sent by createWithCommand from its recorded preset only; the thumbnail asks screenPreviewPresetOf', () => {
    const handlers = read('electron/terminal-command-handlers.ts')
    expect(handlers.match(/ptyAgentPreset/g)).toHaveLength(1)
    expect(handlers).toContain('const previewPreset = createdExternallyPreviewPreset(agentPreset)')
    expect(handlers).toContain('...(previewPreset ? { ptyAgentPreset: previewPreset } : {}),')
    const hits = sources('electron').filter(f => read(f).includes('ptyAgentPreset')).sort()
    expect(hits).toEqual(['electron/preload.ts', 'electron/terminal-command-handlers.ts'])
    expect(read('src/components/TerminalThumbnail.tsx')).toContain('const agentPreset = screenPreviewPresetOf(workspaceStore.getState().terminals.find(t => t.id === tid))')
  })
})
