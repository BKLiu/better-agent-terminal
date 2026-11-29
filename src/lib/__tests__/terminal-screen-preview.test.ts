/**
 * T1013 (BUG-247, D607): agy tabs show the last 8 non-blank rows of their xterm screen; every other tab
 * keeps outputPreview. The agy recording (fixtures/agy-1.5.20-conpty-redraw.json: agy 1.5.20, Windows
 * ConPTY, 137x35, de-identified) is replayed with TerminalThumbnail's batching (a flush 150 ms after the
 * first chunk of a batch) into a real xterm instance: run this file when upgrading xterm.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, test, vi } from 'vitest'
import { Terminal } from '@xterm/xterm'
import { Unicode11Addon } from '@xterm/addon-unicode11'
import { appendPreviewInput, outputPreview, PREVIEW_LINE_MAX_CHARS, PREVIEW_LINES } from '../thumbnail-preview'
import {
  SCREEN_PREVIEW_PRESET,
  getTerminalScreen,
  refreshScreenPreview,
  registerTerminalScreen,
  screenPreview,
  usesScreenPreview,
} from '../terminal-screen-preview'

interface Recording { cols: number; rows: number; chunks: [number, string][] }
const REC: Recording = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'agy-1.5.20-conpty-redraw.json'), 'utf8'))

/** Like TerminalPanel: Unicode 11 widths (the status lines hold emoji). */
function realXterm(cols = REC.cols, rows = REC.rows): Terminal {
  const terminal = new Terminal({ allowProposedApi: true, cols, rows })
  terminal.loadAddon(new Unicode11Addon())
  terminal.unicode.activeVersion = '11'
  return terminal
}

const written = (terminal: Terminal, data: string) => new Promise<void>(resolve => terminal.write(data, resolve))

/** The recording cut into TerminalThumbnail's flush batches. */
function batches(chunks: [number, string][]): string[][] {
  const out: string[][] = []
  let cur: string[] | null = null
  let due = -1
  for (const [t, d] of chunks) {
    if (cur && t >= due) { out.push(cur); cur = null }
    if (!cur) { cur = []; due = t + 150 }
    cur.push(d)
  }
  if (cur) out.push(cur)
  return out
}

/** Each flush: outputPreview (BUG-247; still every other tab) and the screen preview (agy tabs). */
async function replay(): Promise<{ before: string[]; after: string[]; terminal: Terminal }> {
  const terminal = realXterm()
  const before: string[] = []
  const after: string[] = []
  let cache = ''
  for (const batch of batches(REC.chunks)) {
    let pending = cache
    for (const d of batch) {
      pending = appendPreviewInput(pending, d)
      await written(terminal, d)
    }
    cache = outputPreview(pending)
    before.push(cache)
    after.push(screenPreview(terminal))
  }
  return { before, after, terminal }
}

const STATUS_USER = /^ 👤 demo\.usr.*Gemini 4 Neon/
const STATUS_USAGE = /^ 🎯 /
const MERGED = /0% \(1M\)\S*Auto mode/
const lines = (preview: string) => preview.split('\n')
const count = (preview: string, re: RegExp) => lines(preview).filter(l => re.test(l)).length

describe('agy recording (BUG-247)', () => {
  test('outputPreview: the in-place redraws pile up (what agy tabs showed before T1013; other tabs unchanged)', async () => {
    const { before } = await replay()
    expect(before.length).toBeGreaterThan(20)
    // two or three copies of the status lines, stale spinner lines, a glued line
    expect(before.filter(p => count(p, STATUS_USER) >= 2).length).toBeGreaterThan(10)
    expect(before.some(p => count(p, STATUS_USER) >= 3)).toBe(true)
    expect(before.some(p => lines(p).some(l => MERGED.test(l)))).toBe(true)
    // the answer (`  ok`) never reaches the last preview
    expect(lines(before[before.length - 1])).not.toContain('  ok')
  })

  test('screen preview: one copy of each row, no glued rows, ends on the answer like the screen', async () => {
    const { after, terminal } = await replay()
    for (const p of after) {
      expect(count(p, STATUS_USER), p).toBeLessThanOrEqual(1)
      expect(count(p, STATUS_USAGE), p).toBeLessThanOrEqual(1)
      expect(lines(p).some(l => MERGED.test(l)), p).toBe(false)
      expect(lines(p).length).toBeLessThanOrEqual(PREVIEW_LINES)
      expect(p).not.toContain('\x1b')
    }
    expect(after.some(p => lines(p).includes('  Generating...'))).toBe(true)
    const last = lines(after[after.length - 1])
    expect(last).toHaveLength(PREVIEW_LINES)
    expect(last.slice(-6)).toEqual([
      '> 回一個字 ok',
      '  ok',
      '>',
      expect.stringMatching(/^\? for shortcuts +auto · Gemini 4 Neon · high$/),
      ' 👤 demo.usr - Google AI Pro  🧠 Gemini 4 Neon ▪▪▪ High  📁 demo',
      expect.stringMatching(/^ 🎯 ░+ 2% \(1M\) ⏳ 4s \/ 4s \[5h:0% 🔄 5h \/ 7d:16% 🔄 Sun 13:58\]$/),
    ])
    // every preview line is a row of the visible screen, in screen order
    const b = terminal.buffer.active
    const rows = Array.from({ length: terminal.rows }, (_, y) => b.getLine(b.viewportY + y)!.translateToString(true))
    let at = -1
    for (const l of last) {
      const next = rows.findIndex((r, i) => i > at && r.replace(/[│─]/g, '').trimEnd() === l)
      expect(next, l).toBeGreaterThan(at)
      at = next
    }
    terminal.dispose()
  })
})

describe('screenPreview', () => {
  test('the last 8 non-blank visible rows, each capped; separator rows count as blank', async () => {
    const terminal = realXterm(300, 20)
    await written(terminal, Array.from({ length: 12 }, (_, i) => `row ${i}`).join('\r\n\r\n') + '\r\n' + '─'.repeat(40) + '\r\n' + 'x'.repeat(290))
    expect(lines(screenPreview(terminal))).toEqual([
      'row 5', 'row 6', 'row 7', 'row 8', 'row 9', 'row 10', 'row 11', 'x'.repeat(PREVIEW_LINE_MAX_CHARS),
    ])
    terminal.dispose()
  })

  test('a blank screen is an empty preview; fewer rows give fewer lines', async () => {
    const terminal = realXterm(40, 10)
    expect(screenPreview(terminal)).toBe('')
    await written(terminal, '\x1b[3;5Hone\x1b[7;1Htwo')
    expect(screenPreview(terminal)).toBe('    one\ntwo')
    terminal.dispose()
  })

  test('reads the viewport (the rows the user sees), not the bottom of the scrollback', async () => {
    const terminal = realXterm(40, 5)
    await written(terminal, Array.from({ length: 30 }, (_, i) => `line ${i}`).join('\r\n'))
    expect(screenPreview(terminal)).toBe('line 25\nline 26\nline 27\nline 28\nline 29')
    terminal.dispose()
    // a viewport scrolled up (an unopened xterm does not scroll, so the buffer shape is given directly)
    const all = Array.from({ length: 30 }, (_, i) => `line ${i}`)
    const scrolled = {
      rows: 5,
      buffer: { active: { viewportY: 15, getLine: (y: number) => ({ translateToString: () => all[y] ?? '' }) } },
    }
    expect(screenPreview(scrolled)).toBe('line 15\nline 16\nline 17\nline 18\nline 19')
  })
})

describe('which tabs use it', () => {
  test('only the agy preset', () => {
    expect(SCREEN_PREVIEW_PRESET).toBe('antigravity-cli')
    expect(usesScreenPreview('antigravity-cli')).toBe(true)
    for (const other of ['claude-cli', 'claude-cli-worktree', 'claude-code', 'codex-cli', 'gemini-cli', 'terminal', '', undefined, null]) {
      expect(usesScreenPreview(other), String(other)).toBe(false)
    }
  })

  test('refreshScreenPreview: false (caller keeps outputPreview) for other presets and for an agy tab without xterm', async () => {
    const terminal = realXterm(40, 5)
    await written(terminal, 'hello')
    const unregister = registerTerminalScreen('t1013-a', terminal)
    const update = vi.fn()
    expect(refreshScreenPreview('t1013-a', 'claude-cli', update)).toBe(false)
    expect(refreshScreenPreview('t1013-a', undefined, update)).toBe(false)
    expect(refreshScreenPreview('t1013-none', 'antigravity-cli', update)).toBe(false)
    expect(update).not.toHaveBeenCalled()
    unregister()
    expect(refreshScreenPreview('t1013-a', 'antigravity-cli', update)).toBe(false)
    terminal.dispose()
  })

  test('agy tab: reads now, and once more after xterm parses what was still queued', async () => {
    const terminal = realXterm(40, 5)
    await written(terminal, 'first')
    const unregister = registerTerminalScreen('t1013-b', terminal)
    const update = vi.fn()
    terminal.write('\r\nsecond') // queued: xterm parses it on a later task
    expect(refreshScreenPreview('t1013-b', 'antigravity-cli', update)).toBe(true)
    expect(refreshScreenPreview('t1013-b', 'antigravity-cli', update)).toBe(true) // still one pending re-read
    expect(update.mock.calls.map(c => c[0])).toEqual(['first', 'first'])
    await written(terminal, '')
    expect(update.mock.calls.map(c => c[0])).toEqual(['first', 'first', 'first\nsecond'])
    await written(terminal, '\r\nthird') // the re-read was one-shot
    expect(update).toHaveBeenCalledTimes(3)
    unregister()
    terminal.dispose()
  })

  test('unregister drops the pending re-read; an older registration does not remove a newer one', async () => {
    const a = realXterm(40, 5)
    const b = realXterm(40, 5)
    const offA = registerTerminalScreen('t1013-c', a)
    const update = vi.fn()
    a.write('x')
    refreshScreenPreview('t1013-c', 'antigravity-cli', update)
    offA()
    await written(a, '')
    expect(update).toHaveBeenCalledTimes(1)
    const offOld = registerTerminalScreen('t1013-d', a)
    const offNew = registerTerminalScreen('t1013-d', b)
    offOld()
    expect(getTerminalScreen('t1013-d')).toBe(b)
    offNew()
    expect(getTerminalScreen('t1013-d')).toBeUndefined()
    a.dispose()
    b.dispose()
  })
})

describe('wiring (source guards)', () => {
  const src = (p: string) => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8')

  test('TerminalThumbnail: agy tabs go through refreshScreenPreview, everything else still outputPreview(raw)', () => {
    const thumb = src('components/TerminalThumbnail.tsx')
    expect(thumb).toMatch(/if \(!refreshScreenPreview\(tid, agentPreset, preview => updatePreviewCache\(tid, preview\)\)\) \{\s*updatePreviewCache\(tid, outputPreview\(raw\)\)/)
    expect(thumb.match(/outputPreview\(/g)).toHaveLength(1)
    expect(thumb).toContain('textPreview(msg.content)') // Claude panel previews untouched
  })

  test('TerminalPanel registers its xterm and unregisters before disposing it', () => {
    const panel = src('components/TerminalPanel.tsx')
    expect(panel).toContain('const unregisterScreen = registerTerminalScreen(terminalId, terminal)')
    expect(panel).toMatch(/unregisterScreen\(\)\s*\n\s*terminal\.dispose\(\)/)
  })

  test('read-only: the module never writes to an xterm or a PTY and does not use React internals', () => {
    const mod = src('lib/terminal-screen-preview.ts').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    expect(mod).not.toMatch(/\.write\(|\.input\(|\.paste\(|electronAPI|__reactFiber|setTimeout|setInterval/)
  })
})
