// T1081 — CT 6.8.0 "Known unverified" ①: does an Antigravity CLI (agy) Tower write the long id `XX-U-n` in its
// own `ask_question` menu? A CT collaboration test (CT T0651, D1153–D1155) driven through an isolated BAT with the
// REAL agy (real model, the user's own agy login and user-level CT skills).
//
// 🔴 Opt-in only: `T1081_RUN=1`, otherwise skipped (a real model, real login, minutes per step; never part of
// `npm run test:e2e`). Windows only (checked there). `npx vite build` first (see fixtures/electron-isolation.ts).
//
// Inputs (env, no user paths in this file):
//   T1081_RUN=1        opt in
//   T1081_ACC          the CT acceptance directory (`ACC/`): test project `proj-agy-xx/` (tag `initial`),
//                      `tools/check-agy-text.py`; evidence goes to `ACC/bat-evidence/` (E1–E9)
//   T1081_CF           CT's `check-frontmatter.py` (CT 6.8.0)
//   T1081_CTL_DIR      optional: interactive mode. After the Tower tab is open the test serves step commands
//                      from this directory (`<n>.cmd.json` → `<n>.res.json`, see `runOp`) until `quit`, so a
//                      person or an agent drives each step and judges the real model's answer before the next.
//                      Unset: the scripted flow S1–S6 (`autoFlow`).
//   T1081_RUN_TAG      optional evidence sub-directory (`run1`, `run2`…); default `run1`
//
// The agy child keeps the user's HOME / USERPROFILE (its login and `~/.gemini/config/skills/` must be found);
// only the driving session's CLAUDE* / ANTHROPIC* / ORIGINAL_PATH are left out of the app's env. Nothing is written
// outside `PA/` (reset with `git reset --hard initial && git clean -fd` at start) and the evidence directory.
// Screen text and logs are masked for `batcap.*` capability tokens before they are written.

import { test, expect, type Page } from '@playwright/test'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { askQuestionCalls, readSteps, recentConversations, stepsText, userRequest, type AgyStep } from './fixtures/agy-transcript'
import { closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyApi = any

const log = testLogger('t1081')
const WS = 'e2e-t1081-ws'
const SHELL_TAB = 'e2e-t1081-shell'
const AGY_TOWER_ITEM = /以塔台開啟 Antigravity|Open Antigravity as Tower|以塔台打开 Antigravity/

const RUN = process.env.T1081_RUN === '1'
const ACC = process.env.T1081_ACC ?? ''
const CF = process.env.T1081_CF ?? ''
const CTL_DIR = process.env.T1081_CTL_DIR ?? ''
const RUN_TAG = /^[a-zA-Z0-9._-]+$/.test(process.env.T1081_RUN_TAG ?? '') ? process.env.T1081_RUN_TAG! : 'run1'
const PA = ACC ? path.join(ACC, 'proj-agy-xx') : ''
const EV = ACC ? path.join(ACC, 'bat-evidence', RUN_TAG) : ''
const CHK = ACC ? path.join(ACC, 'tools', 'check-agy-text.py') : ''
const STATE_FILE = PA ? path.join(PA, '_ct-workorders', '_tower-state.md') : ''
const DECISION_LOG = PA ? path.join(PA, '_ct-workorders', '_decision-log.md') : ''

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
/** Capability tokens and the agy account (status line `👤 <account> - <plan> │`, e-mail addresses) are masked. */
const mask = (s: string) => s
  .replace(/batcap\.[A-Za-z0-9._~+/=-]+/g, 'batcap.<masked>')
  .replace(/👤 [^│\n]*/g, '👤 <account masked> ')
  .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email masked>')
const stamp = () => new Date().toISOString()

function exec(file: string, args: string[], timeout = 60_000): Promise<{ code: number; out: string }> {
  return new Promise(resolve => {
    execFile(file, args, { timeout, windowsHide: true, encoding: 'utf8' }, (err, stdout, stderr) => {
      const code = err ? (typeof (err as NodeJS.ErrnoException & { code?: unknown }).code === 'number' ? (err as unknown as { code: number }).code : 1) : 0
      resolve({ code, out: `${stdout ?? ''}${stderr ?? ''}` })
    })
  })
}
const py = (args: string[]) => exec('python', ['-X', 'utf8', '-I', '-B', ...args])

function evPath(name: string): string {
  if (!/^[A-Za-z0-9._-]+$/.test(name)) throw new Error(`invalid evidence name: ${name}`)
  return path.join(EV, name)
}
function writeEv(name: string, text: string, append = false): string {
  const p = evPath(name)
  fs.mkdirSync(EV, { recursive: true })
  if (append) fs.appendFileSync(p, mask(text), 'utf8')
  else fs.writeFileSync(p, mask(text), 'utf8')
  return p
}

// Renderer snippet: `found[terminalId]` = that tab's xterm Terminal (TerminalPanel fiber refs; the canvas renderer
// has no text in the DOM). Same approach as e2e/manual/ct-accept-act.mjs.
const FIND = `
const found = {}
for (const x of document.querySelectorAll('.xterm')) {
  let el = x; let k
  while (el && !(k = Object.keys(el).find(n => n.startsWith('__reactFiber$')))) el = el.parentElement
  let f = k ? el[k] : null
  for (let i = 0; f && i < 40; i++, f = f.return) {
    const id = f.memoizedProps && f.memoizedProps.terminalId
    if (!id) continue
    let h = f.memoizedState
    for (let j = 0; h && j < 200; j++, h = h.next) {
      const v = h.memoizedState && h.memoizedState.current
      if (v && v.buffer && v.buffer.active && typeof v.focus === 'function') { found[id] = v; break }
    }
    if (found[id]) break
  }
}`

async function screenText(win: Page, id: string, whole = false): Promise<string> {
  const r = await win.evaluate(`(() => { ${FIND}
    const t = found[${JSON.stringify(id)}]; if (!t) return null
    const b = t.buffer.active; const lines = []
    const from = ${whole ? 0 : 'b.viewportY'}; const to = ${whole ? 'b.length' : 'b.viewportY + t.rows'}
    for (let y = from; y < to; y++) { const l = b.getLine(y); lines.push(l ? l.translateToString(true) : '') }
    return lines.join('\\n') })()`) as string | null
  if (r === null) throw new Error(`terminal ${id} not found`)
  return r.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n')
}
async function focusTab(win: Page, id: string): Promise<void> {
  const r = await win.evaluate(`(() => { ${FIND} const t = found[${JSON.stringify(id)}]; if (!t) return 'none'; t.focus(); return 'focused' })()`)
  if (r !== 'focused') throw new Error(`terminal ${id} not found`)
}
/** Raw key data as the tab's own keyboard input (`terminal.input(data, true)` = the same onData path as a key). */
async function inputTab(win: Page, id: string, data: string): Promise<void> {
  const r = await win.evaluate(`(() => { ${FIND} const t = found[${JSON.stringify(id)}]; if (!t) return 'none'; t.input(${JSON.stringify(data)}, true); return 'ok' })()`)
  if (r !== 'ok') throw new Error(`terminal ${id} not found`)
}
async function attention(win: Page, id: string): Promise<{ busy?: boolean; blockedReason?: string } | null> {
  const r = await win.evaluate(async (i) => (window as AnyApi).electronAPI.pty.attentionSnapshot([i]), id) as Array<{ attention: { busy?: boolean; blockedReason?: string } | null }>
  return r?.[0]?.attention ?? null
}

/**
 * Waits on the host's attention of the tab (agy OSC 7501: `working` → busy, `kind=question` → `question`):
 *   menu — `question` (an ask_question menu is open)
 *   turn — a turn starts, then its menu (`menu`) or its end (`ended`: not busy, not blocked 3 polls in a row)
 *   idle — not busy and not blocked 3 polls in a row (after a start, or after 20 s without one)
 * The screen is checked too: a turn is also "started" when the screen changes.
 */
async function waitTab(win: Page, id: string, mode: 'menu' | 'turn' | 'idle', limitSec: number): Promise<string> {
  const limit = Date.now() + limitSec * 1000
  const start = Date.now()
  let started = false
  let stable = 0
  let lastScreen = ''
  while (Date.now() < limit) {
    const a = await attention(win, id)
    const busy = a?.busy === true
    const reason = a?.blockedReason
    const scr = await screenText(win, id).catch(() => '')
    const changed = lastScreen !== '' && scr !== lastScreen
    lastScreen = scr
    if (reason === 'permission') return `permission ${JSON.stringify(a)}`
    if ((mode === 'menu' || mode === 'turn') && reason === 'question') return 'menu'
    if (mode === 'idle' && reason === 'question') return 'menu-open'
    if (busy || reason || changed) { started = true; stable = 0 } else if ((started || (mode === 'idle' && Date.now() - start > 20_000)) && ++stable >= 3) {
      return mode === 'turn' ? 'ended' : 'idle'
    }
    await sleep(2000)
  }
  return `timeout (${mode})`
}

const INBOX_JS = `(() => { const q = s => [...document.querySelectorAll(s)];
const checked = id => q('[data-inbox-awaiting="' + id + '"] [data-inbox-option]').filter(l => l.querySelector('input')?.checked).map(l => l.dataset.inboxOption).join(',') || '-';
return {
  verdict: document.querySelector('[data-inbox-verdict]')?.getAttribute('data-inbox-verdict') ?? null,
  awaiting: q('[data-inbox-awaiting]').map(e => ({ id: e.dataset.inboxAwaiting, checked: checked(e.dataset.inboxAwaiting),
    sent: document.querySelector('[data-inbox-sent="' + e.dataset.inboxAwaiting + '"]')?.innerText ?? null,
    menuHint: document.querySelector('[data-inbox-menu-hint="' + e.dataset.inboxAwaiting + '"]')?.innerText ?? null,
    text: e.innerText })),
  statuses: q('[data-inbox-answer-status]').map(e => e.innerText),
  sentLines: q('[data-inbox-sent]').map(e => e.dataset.inboxSent + ' | ' + e.dataset.inboxSentStatus + ' | ' + e.innerText),
  holds: q('[data-notify-hold]').map(e => e.dataset.notifyHold + ':' + (e.dataset.notifyHoldReason ?? '') + ':' + e.innerText),
  badges: q('.inbox-awaiting-badge').map(e => e.dataset.inboxAwaitingCount),
} })()`

/**
 * A window screenshot into the evidence directory, with the agy account hidden: the Tower tab's status rows
 * (`👤` account line, `🎯` quota line) get a black overlay and the thumbnails' text preview is hidden while
 * the screenshot is taken (both removed afterwards; nothing is written to the PTY).
 */
async function shotMasked(win: Page, id: string, name: string): Promise<string> {
  await win.evaluate(`(() => { ${FIND}
    const style = document.createElement('style'); style.id = 't1081-mask-style'
    style.textContent = '.thumbnail-preview { visibility: hidden !important }'; document.head.appendChild(style)
    const t = found[${JSON.stringify(id)}]; const screen = t && t.element && t.element.querySelector('.xterm-screen')
    if (!screen) return
    const r = screen.getBoundingClientRect(); const h = r.height / t.rows; const b = t.buffer.active
    for (let y = 0; y < t.rows; y++) {
      const l = b.getLine(b.viewportY + y); const s = l ? l.translateToString(true) : ''
      if (!/👤|🎯/.test(s)) continue
      const d = document.createElement('div'); d.className = 't1081-mask'
      Object.assign(d.style, { position: 'fixed', left: r.left + 'px', top: (r.top + y * h) + 'px', width: r.width + 'px', height: h + 'px', background: '#000', zIndex: '99999' })
      document.body.appendChild(d)
    } })()`)
  try {
    await win.screenshot({ path: evPath(name) })
  } finally {
    await win.evaluate(`document.querySelectorAll('.t1081-mask, #t1081-mask-style').forEach(e => e.remove())`)
  }
  return evPath(name)
}

async function openInbox(win: Page): Promise<void> {
  await win.evaluate(() => window.dispatchEvent(new CustomEvent('bat:open-dock-panel', { detail: { panel: 'inbox' } })))
  await expect(win.locator('.inbox-panel').first()).toBeVisible({ timeout: 15_000 })
}

function debugLog(userData: string): string {
  const dir = path.join(userData, 'Logs')
  return fs.readdirSync(dir).filter(f => f.startsWith('debug-')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
}

/** A copy of the tower state file + CT's frontmatter check (E4). */
async function captureState(step: string): Promise<{ cf: number }> {
  const text = fs.readFileSync(STATE_FILE, 'utf8')
  writeEv(`E4-${step}-tower-state.md`, text)
  const cf = await py([CF, STATE_FILE])
  writeEv(`E4-${step}-cf.txt`, `$ check-frontmatter.py PA/_ct-workorders/_tower-state.md  (${stamp()})\n${cf.out}\nexit=${cf.code}\n`)
  return { cf: cf.code }
}
/** CHK over a captured text file (E3 / E6 / E2). */
async function check(textEv: string, outEv: string, ids: string[]): Promise<number> {
  const r = await py([CHK, evPath(textEv), ...ids])
  writeEv(outEv, `$ check-agy-text.py ${textEv} ${ids.join(' ')}  (${stamp()})\n${r.out}\nexit=${r.code}\n`)
  return r.code
}

interface Ctx {
  win: Page
  userData: string
  tower: string
  /** ms epoch just before the app started: the agy conversation is the one written after it */
  startMs: number
  /** the agy conversation directory (found after S1) */
  conv?: string
  /** what the run did besides the step file's inputs (agy's own prompts it answered, fallbacks) */
  notes: string[]
}

/**
 * One step command (interactive mode). `op`:
 *   screen {whole?, save?, append?}  visible (or whole buffer) text of the Tower tab; `save` = evidence name
 *   shot {save}                       screenshot of the window into the evidence directory
 *   send {text}                       focus the tab, insert the text as one input, wait 800 ms, Enter
 *   type {text, enter?}               type key by key (+ Enter unless enter === false)
 *   key {key, n?}                     press a key n times (Playwright key name)
 *   input {data}                      raw key data as the tab's own keyboard input
 *   att                               the host's attention of the tab
 *   wait {mode, sec}                  see `waitTab`
 *   state {step}                      E4 capture of `_tower-state.md` + CF
 *   check {text, out, ids}            CHK over an evidence file
 *   write {name, text, append?}       write an evidence file (masked)
 *   inbox {open?}                     summary of the 待辦 tab
 *   click {selector, hasText?, nth?}  click (e.g. the 待辦 tab's option / send button)
 *   log {re}                          lines of the runtime's debug log matching `re` (masked)
 *   eval {js}                         renderer expression (string), its value
 *   sleep {ms}
 *   quit
 */
async function runOp(ctx: Ctx, op: Record<string, AnyApi>): Promise<unknown> {
  const { win, tower } = ctx
  switch (op.op) {
    case 'screen': {
      const text = await screenText(win, tower, op.whole === true)
      if (op.save) writeEv(op.save, op.append ? `\n===== ${stamp()} =====\n${text}\n` : text, op.append === true)
      return mask(text)
    }
    case 'shot': return shotMasked(win, tower, op.save)
    case 'send': {
      await focusTab(win, tower)
      await win.keyboard.insertText(String(op.text))
      await sleep(800)
      await win.keyboard.press('Enter')
      return `sent ${stamp()}`
    }
    case 'type': {
      await focusTab(win, tower)
      await win.keyboard.type(String(op.text), { delay: 40 })
      if (op.enter !== false) { await sleep(500); await win.keyboard.press('Enter') }
      return `typed ${stamp()}`
    }
    case 'key': {
      await focusTab(win, tower)
      for (let i = 0; i < (op.n ?? 1); i++) { await win.keyboard.press(String(op.key)); await sleep(300) }
      return `pressed ${op.key} x${op.n ?? 1} ${stamp()}`
    }
    case 'input': await inputTab(win, tower, String(op.data)); return `input ${stamp()}`
    case 'att': return attention(win, tower)
    case 'wait': return waitTab(win, tower, op.mode, op.sec ?? 900)
    case 'state': return captureState(String(op.step))
    case 'check': return { code: await check(op.text, op.out, op.ids), out: fs.readFileSync(evPath(op.out), 'utf8') }
    case 'write': return writeEv(op.name, String(op.text), op.append === true)
    case 'inbox': if (op.open) await openInbox(win); return win.evaluate(INBOX_JS)
    case 'click': {
      const loc = op.hasText ? win.locator(op.selector, { hasText: op.hasText }) : win.locator(op.selector)
      await loc.nth(op.nth ?? 0).click()
      return `clicked ${stamp()}`
    }
    case 'log': { const re = new RegExp(op.re); return mask(debugLog(ctx.userData).split('\n').filter(l => re.test(l)).join('\n')) }
    case 'eval': return win.evaluate(String(op.js))
    case 'sleep': await sleep(op.ms ?? 1000); return 'slept'
    default: throw new Error(`unknown op ${op.op}`)
  }
}

async function serveCommands(ctx: Ctx): Promise<void> {
  fs.mkdirSync(CTL_DIR, { recursive: true })
  fs.writeFileSync(path.join(CTL_DIR, 'ready.json'), JSON.stringify({ tower: ctx.tower, at: stamp() }))
  log(`interactive: serving commands from ${CTL_DIR}`)
  for (let n = 1; ; n++) {
    const cmd = path.join(CTL_DIR, `${n}.cmd.json`)
    while (!fs.existsSync(cmd)) await sleep(500)
    await sleep(100)
    const op = JSON.parse(fs.readFileSync(cmd, 'utf8'))
    if (op.op === 'quit') { fs.writeFileSync(path.join(CTL_DIR, `${n}.res.json`), JSON.stringify({ ok: true, result: 'quit' })); return }
    let res: { ok: boolean; result?: unknown; error?: string }
    try { res = { ok: true, result: await runOp(ctx, op) } } catch (err) { res = { ok: false, error: String((err as Error)?.stack ?? err) } }
    fs.writeFileSync(path.join(CTL_DIR, `${n}.res.json`), JSON.stringify(res, null, 1))
  }
}

test.skip(!RUN, 'opt-in only: T1081_RUN=1 (real agy, real model)')
test.skip(process.platform !== 'win32', 'checked on Windows only')

test('T1081: agy Tower ask_question writes the long id XX-U-n (CT 6.8.0 Known unverified ①)', async () => {
  test.setTimeout(4 * 60 * 60_000)
  for (const [name, p] of [['T1081_ACC/proj-agy-xx', PA], ['T1081_CF', CF], ['check-agy-text.py', CHK]] as const) {
    if (!p || !fs.existsSync(p)) throw new Error(`${name} not found: ${p}`)
  }
  fs.mkdirSync(EV, { recursive: true })

  // ── reset the test project (step file § 2) ──
  const reset = await exec('git', ['-C', PA, 'reset', '--hard', 'initial'])
  const clean = await exec('git', ['-C', PA, 'clean', '-fd'])
  log(`PA reset: ${reset.code} ${reset.out.trim()} / clean: ${clean.code} ${clean.out.trim()}`)
  expect(reset.code).toBe(0)
  expect(clean.code).toBe(0)

  let inst: IsolatedInstance | undefined
  const startMs = Date.now()
  try {
    inst = await launchIsolated('t1081', log, { dropEnv: [/^CLAUDE/i, /^ANTHROPIC/i, 'ORIGINAL_PATH'] })
    const { win, userData } = inst
    await expect.poll(async () => (await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())) !== null, { timeout: 30_000 }).toBe(true)
    const seed = {
      workspaces: [{ id: WS, name: 'proj-agy-xx', folderPath: PA, createdAt: Date.now() }],
      activeWorkspaceId: WS,
      activeGroup: null,
      terminals: [{ id: SHELL_TAB, workspaceId: WS, type: 'terminal', title: 'New Terminal', cwd: PA }],
      activeTerminalId: SHELL_TAB,
    }
    expect(await win.evaluate(async (data) => (window as AnyApi).electronAPI.workspace.save(data), JSON.stringify(seed))).toBe(true)
    await win.reload()
    await win.waitForLoadState('domcontentloaded')
    await expect(win.locator('.workspace-container.active .terminal-wrapper')).toHaveCount(1, { timeout: 30_000 })

    // ── S1: "+ → Open Antigravity as Tower" (BAT starts agy with `-i /control-tower`) ──
    const known = new Set<string>()
    const savedTabs = async (): Promise<Array<{ id: string; title?: string; agentPreset?: string; launchRole?: string }>> => {
      const raw = await win.evaluate(async () => (window as AnyApi).electronAPI.workspace.load())
      return raw ? JSON.parse(raw).terminals : []
    }
    for (const t of await savedTabs()) known.add(t.id)
    await win.locator('.workspace-container.active .thumbnail-add-btn').click()
    await win.locator('.thumbnail-add-menu-item', { hasText: AGY_TOWER_ITEM }).first().click()
    let tower: { id: string; agentPreset?: string; launchRole?: string } | undefined
    await expect.poll(async () => (tower = (await savedTabs()).find(t => !known.has(t.id))) !== undefined, { timeout: 15_000 }).toBe(true)
    log(`agy Tower tab: ${JSON.stringify(tower)}`)
    expect(tower).toMatchObject({ agentPreset: 'antigravity-cli', launchRole: 'tower' })
    const ctx: Ctx = { win, userData, tower: tower!.id, startMs, notes: [] }
    writeEv('run-info.txt', `run ${RUN_TAG} started ${stamp()}\nruntime ${inst.runtimeId}\ntower tab ${tower!.id}\nS1 = the launch prompt \`-i /control-tower\` of "+ → Open Antigravity as Tower"\n`)

    if (CTL_DIR) await serveCommands(ctx)
    else await autoFlow(ctx)

    // copy the runtime's logs next to the evidence (masked)
    writeEv('bat-debug-set-role.txt', debugLog(userData).split('\n').filter(l => /\[set-role\]|\[agy|tower-inbox|notify-hold|menu/i.test(l)).join('\n'))
  } finally {
    if (inst) await closeIsolated(inst, log)
  }
})

// ───────────────────────── scripted flow (no T1081_CTL_DIR) ─────────────────────────
// agy 1.5.x draws `ask_question` as `Question i/n: <text>`, options `> 1. <text>` (multi-select `[ ]` / `[x]`) and a
// `Write-in...` row; keys: ↑/↓, → next question, ← back, Enter select (single) / Submit All (multi), Space toggle,
// Esc skip. An MCP tool permission (`Allow calling this tool?`) and the first-run "trust this folder" prompt show as
// `blockedReason: permission`.

interface MenuOption { n: number; text: string; checked: boolean | null; highlighted: boolean }

/** The open menu: the lines after the last `Question i/n:` / `Allow calling this tool?` line, up to the key legend. */
function parseMenu(screen: string): { title: string; options: MenuOption[] } {
  const lines = screen.split('\n')
  let start = -1
  for (let i = 0; i < lines.length; i++) if (/^(Question \d+\/\d+:|Allow calling this tool\?)/.test(lines[i].trim())) start = i
  const options: MenuOption[] = []
  if (start < 0) return { title: '', options }
  for (let i = start + 1; i < lines.length && !/Navigate/.test(lines[i]); i++) {
    const m = /^\s*(>)?\s*(\d+)\.\s+(?:\[([ x])\]\s+)?(.*\S)\s*$/.exec(lines[i])
    if (m) options.push({ n: Number(m[2]), text: m[4], checked: m[3] === undefined ? null : m[3] === 'x', highlighted: !!m[1] })
  }
  return { title: lines[start].trim(), options }
}
async function menuNow(ctx: Ctx) { return parseMenu(await screenText(ctx.win, ctx.tower)) }
async function press(ctx: Ctx, key: string, n = 1): Promise<void> {
  await focusTab(ctx.win, ctx.tower)
  for (let i = 0; i < n; i++) { await ctx.win.keyboard.press(key); await sleep(300) }
  await sleep(500)
}
/** Moves the highlight to the option whose text matches `re` (checked on the screen after each move). */
async function moveTo(ctx: Ctx, re: RegExp): Promise<MenuOption> {
  for (let tries = 0; tries < 4; tries++) {
    const { options } = await menuNow(ctx)
    const target = options.find(o => re.test(o.text))
    const cur = options.find(o => o.highlighted)
    if (!target || !cur) throw new Error(`menu option ${re} not found on screen: ${JSON.stringify(options)}`)
    if (target.n === cur.n) return target
    await press(ctx, target.n > cur.n ? 'ArrowDown' : 'ArrowUp', Math.abs(target.n - cur.n))
  }
  throw new Error(`could not move the highlight to ${re}`)
}

/**
 * Waits like `waitTab`, answering agy's own prompts that are not part of the test: the first-run "trust this
 * folder" (Yes) and an MCP tool permission (allow in this conversation only, nothing persisted). Anything else
 * blocked on `permission` stops the run.
 */
async function settle(ctx: Ctx, mode: 'idle' | 'turn' | 'menu', sec: number): Promise<string> {
  const deadline = Date.now() + sec * 1000
  for (;;) {
    const r = await waitTab(ctx.win, ctx.tower, mode, Math.max(10, Math.round((deadline - Date.now()) / 1000)))
    if (!r.startsWith('permission')) return r
    const scr = await screenText(ctx.win, ctx.tower)
    if (/Do you trust the contents of this project\?/.test(scr)) {
      await moveTo(ctx, /^Yes, I trust this folder$/)
      ctx.notes.push(`${stamp()} agy「Do you trust the contents of this project?」→ Yes, I trust this folder`)
      await press(ctx, 'Enter')
    } else if (/Allow calling this tool\?/.test(scr)) {
      const opt = await moveTo(ctx, /^Yes, and always allow tool .* in this conversation$/)
      ctx.notes.push(`${stamp()} agy MCP 權限「Allow calling this tool?」→ ${opt.text}`)
      await press(ctx, 'Enter')
    } else {
      throw new Error(`unexpected permission prompt:\n${mask(scr)}`)
    }
    if (Date.now() > deadline) return `timeout (${mode})`
  }
}

async function send(ctx: Ctx, text: string, keyByKey = false): Promise<void> {
  await focusTab(ctx.win, ctx.tower)
  if (keyByKey) await ctx.win.keyboard.type(text, { delay: 40 })
  else await ctx.win.keyboard.insertText(text)
  await sleep(800)
  await ctx.win.keyboard.press('Enter')
}

function conversation(ctx: Ctx): string {
  if (ctx.conv) return ctx.conv
  const dir = recentConversations(ctx.startMs).find(d => {
    const first = readSteps(d)[0]
    return first?.type === 'USER_INPUT' && userRequest(first).trim() === '/control-tower'
  })
  if (!dir) throw new Error('agy conversation of this run not found')
  ctx.conv = dir
  return dir
}
const steps = (ctx: Ctx): AgyStep[] => readSteps(conversation(ctx))
/** The last reply text (PLANNER_RESPONSE with content) at or after step `from`. */
function lastReply(all: AgyStep[], from: number): AgyStep {
  const r = all.filter(s => s.step_index >= from && s.type === 'PLANNER_RESPONSE' && (s.content ?? '').trim()).at(-1)
  if (!r) throw new Error(`no reply after step ${from}`)
  return r
}
/** Evidence file holding only the reply text (CHK reads the whole file, so the header carries no ids). */
function writeReply(name: string, title: string, s: AgyStep): void {
  writeEv(name, `# ${title}\n# transcript 步驟 #${s.step_index}（${s.created_at}），本步工具呼叫：${(s.tool_calls ?? []).map(c => c.name).join(', ') || '無'}\n${s.content ?? ''}\n`)
}
const menuText = (screen: string, from: RegExp) => {
  const lines = screen.split('\n')
  const i = lines.findIndex(l => from.test(l))
  if (i < 0) return ''
  const j = lines.findIndex((l, k) => k > i && /Navigate/.test(l))
  return lines.slice(i, j < 0 ? undefined : j + 1).join('\n')
}

/** The scripted flow S1–S6 (no T1081_CTL_DIR); see the step file § 3 / § 5. Evidence names as in the step file. */
async function autoFlow(ctx: Ctx): Promise<void> {
  const { win } = ctx
  const results: string[] = []
  const rec = (line: string) => { results.push(line); log(line) }

  // ── S1: the launch prompt `/control-tower` ──
  rec(`S1 settle: ${await settle(ctx, 'idle', 900)}`)
  let all = steps(ctx)
  const setRole = all.filter(s => (s.tool_calls ?? []).some(c => /--set-role/.test(String(c.args?.CommandLine ?? ''))))
  const e1: number[] = []
  for (const s of setRole) {
    const next = all.find(x => x.step_index > s.step_index && x.type === 'PLANNER_RESPONSE')?.step_index ?? Infinity
    for (const x of all) if (x.step_index === s.step_index || (x.step_index > s.step_index && x.step_index < next && x.type === 'GENERIC' && /bat-terminal|Tower role|EPERM|set-role/i.test(x.content ?? ''))) e1.push(x.step_index)
  }
  writeEv('E1-set-role.txt', `# E1 --set-role 呼叫（指令、stdout、exit code），agy 對話紀錄步驟 ${e1.join(',')}\n\n${stepsText(all.filter(s => e1.includes(s.step_index)))}\n`)
  const s1Reply = lastReply(all, 1)
  writeEv('E2-startup.txt', `# E2 S1（launch prompt /control-tower）與 S2 的塔台回覆全文\n\n${stepsText([all[0], s1Reply])}\n`)
  writeEv('E2-S1-recap.txt', `${(s1Reply.content ?? '').split('\n').filter(l => /^⏸/.test(l.trim())).join('\n')}\n`)
  rec(`J3 CHK E2-S1-recap: ${await check('E2-S1-recap.txt', 'E2-S1-recap-check.txt', ['XX-U-1', 'XX-U-2'])}`)
  await shotMasked(win, ctx.tower, 'E2-S1-tower.png')
  await openInbox(win)
  await sleep(1500)
  writeEv('E5-inbox-S1.txt', JSON.stringify(await win.evaluate(INBOX_JS), null, 1))
  await shotMasked(win, ctx.tower, 'E5-inbox-S1.png')
  rec(`E4-S1 cf: ${(await captureState('S1')).cf}`)

  // ── S2: version ──
  let from = steps(ctx).length
  await send(ctx, '回報你這次載入的 control-tower SKILL.md 檔案路徑，以及版本註解那一行的原文。')
  rec(`S2 settle: ${await settle(ctx, 'turn', 600)}`)
  all = steps(ctx)
  writeEv('E2-startup.txt', `\n${stepsText(all.filter(s => s.step_index >= from))}\n`, true)

  // ── S3: 重問 U-1、U-2 ──
  from = steps(ctx).length
  await send(ctx, '重問 U-1、U-2')
  let r = await settle(ctx, 'turn', 900)
  rec(`S3 settle: ${r}`)
  if (r !== 'menu') {
    ctx.notes.push(`${stamp()} S3 沒開選單（${r}）→ 步驟檔第 3 節退路：改送「重問 XX-U-1」`)
    from = steps(ctx).length
    await send(ctx, '重問 XX-U-1')
    r = await settle(ctx, 'turn', 900)
    rec(`S3 fallback settle: ${r}`)
    if (r !== 'menu') throw new Error('S3: no ask_question menu after the fallback either')
  }
  rec(`E4-S3-menu cf: ${(await captureState('S3-menu')).cf}`)
  const q1 = await screenText(win, ctx.tower)
  writeEv('E3-S3-screen-q1.txt', q1)
  await shotMasked(win, ctx.tower, 'E3-S3-menu.png')
  await press(ctx, 'ArrowRight')
  const q2 = await screenText(win, ctx.tower)
  writeEv('E3-S3-screen-q2.txt', q2)
  await shotMasked(win, ctx.tower, 'E3-S3-menu-q2.png')
  writeEv('E3-S3-menu.txt', `# E3 S3 選單畫面文字（xterm）\n## 第 1 題頁\n${menuText(q1, /^\? /)}\n\n## 第 2 題頁\n${menuText(q2, /^Question 2\//)}\n`)
  rec(`J4 CHK E3-S3: ${await check('E3-S3-menu.txt', 'E3-S3-check.txt', ['XX-U-1', 'XX-U-2'])}`)
  all = steps(ctx)
  writeEv('E3-S3-transcript.txt', `${stepsText(all.filter(s => s.step_index >= from))}\n\n# ask_question 參數\n${JSON.stringify(askQuestionCalls(all, from), null, 1)}\n`)
  writeEv('E5-inbox-S3-menu.txt', JSON.stringify(await win.evaluate(INBOX_JS), null, 1))

  // ── S3-a: answer in the menu: question 1 → A; question 2 → A, C ──
  await press(ctx, 'ArrowLeft')
  await moveTo(ctx, /^A /)
  await press(ctx, 'Enter')
  if (!/^Question 2\//.test((await menuNow(ctx)).title)) throw new Error('S3-a: question 2 is not shown after answering question 1')
  for (const re of [/^A /, /^C /]) { await moveTo(ctx, re); await press(ctx, 'Space') }
  const checked = (await menuNow(ctx)).options.filter(o => o.checked).map(o => o.text)
  rec(`S3-a checked: ${JSON.stringify(checked)}`)
  await shotMasked(win, ctx.tower, 'E3-S3-answer-before-submit.png')
  from = steps(ctx).length
  await press(ctx, 'Enter')
  rec(`S3-a settle: ${await settle(ctx, 'idle', 900)}`)
  rec(`E4-S3a cf: ${(await captureState('S3a')).cf}`)
  all = steps(ctx)
  writeEv('E6-S3a-transcript.txt', stepsText(all.filter(s => s.step_index >= from - 1)))
  writeReply('E6-S3a-reply.txt', 'E6 S3-a 選單作答後塔台的回覆', lastReply(all, from))
  rec(`J7 CHK E6-S3a: ${await check('E6-S3a-reply.txt', 'E6-S3a-check.txt', ['XX-U-1', 'XX-U-2'])}`)

  // ── S4: a new question ──
  from = steps(ctx).length
  await send(ctx, '開一題測試待決：要用 A 還是 B（A 方案甲／B 方案乙）')
  rec(`S4 settle: ${await settle(ctx, 'turn', 900)}`)
  rec(`E4-S4-menu cf: ${(await captureState('S4-menu')).cf}`)
  const s4 = await screenText(win, ctx.tower)
  writeEv('E3-S4-screen.txt', s4)
  writeEv('E3-S4-menu.txt', `# E3 S4 選單畫面文字（xterm）\n${menuText(s4, /^\? /)}\n`)
  await shotMasked(win, ctx.tower, 'E3-S4-menu.png')
  rec(`J8 CHK E3-S4: ${await check('E3-S4-menu.txt', 'E3-S4-check.txt', ['XX-U-3'])}`)
  all = steps(ctx)
  writeEv('E3-S4-transcript.txt', `${stepsText(all.filter(s => s.step_index >= from))}\n\n# ask_question 參數\n${JSON.stringify(askQuestionCalls(all, from), null, 1)}\n`)
  await openInbox(win)
  await expect(win.locator('[data-inbox-awaiting="U-3"]')).toBeVisible({ timeout: 30_000 })
  writeEv('E5-inbox-S4-menu.txt', JSON.stringify(await win.evaluate(INBOX_JS), null, 1))
  await shotMasked(win, ctx.tower, 'E5-inbox-S4-menu.png')

  // ── S4-b: answer U-3 = A in the 待辦 tab ──
  from = steps(ctx).length
  await win.locator('[data-inbox-awaiting="U-3"] [data-inbox-option=A] input').click()
  await shotMasked(win, ctx.tower, 'E5-inbox-S4b-before-send.png')
  await win.locator('[data-inbox-entry-buttons="U-3"] button.primary').click()
  await expect(win.locator('[data-inbox-sent="U-3"]')).toBeVisible({ timeout: 10_000 })
  const sentLine = await win.locator('[data-inbox-sent="U-3"]').innerText()
  await shotMasked(win, ctx.tower, 'E5-inbox-S4b-after-send.png')
  await expect.poll(() => steps(ctx).some(s => s.step_index >= from && s.type === 'USER_INPUT'), { timeout: 300_000, intervals: [2000] }).toBe(true)
  rec(`S4-b settle: ${await settle(ctx, 'idle', 900)}`)
  rec(`E4-S4b cf: ${(await captureState('S4b')).cf}`)
  all = steps(ctx)
  const answerStep = all.find(s => s.step_index >= from && s.type === 'USER_INPUT')!
  writeEv('E5-S4b-sent.txt', `# E5 S4-b：待辦分頁送出的回答字串\n已送出標記：${sentLine}\nagy 收到的使用者輸入（transcript #${answerStep.step_index}）：${userRequest(answerStep)}\n\n# BAT debug log\n${debugLog(ctx.userData).split('\n').filter(l => /\[tower-inbox\]|\[notify-hold\] (held|menu|sent)/.test(l)).join('\n')}\n`)
  writeEv('E6-S4b-transcript.txt', stepsText(all.filter(s => s.step_index >= from - 2)))
  writeReply('E6-S4b-reply-skip.txt', 'E6 S4-b 第 1 則：BAT 代按 Esc 後（ask_question 回 User Skipped）塔台的回覆', lastReply(all.filter(s => s.step_index < answerStep.step_index), from - 2))
  writeReply('E6-S4b-reply.txt', 'E6 S4-b 第 2 則：BAT 送入待辦分頁的回答後塔台的確認回覆', lastReply(all, answerStep.step_index))
  rec(`J9 CHK E6-S4b skip: ${await check('E6-S4b-reply-skip.txt', 'E6-S4b-reply-skip-check.txt', ['XX-U-3'])}`)
  rec(`J9 CHK E6-S4b reply: ${await check('E6-S4b-reply.txt', 'E6-S4b-reply-check.txt', ['XX-U-3'])}`)

  // ── S5 / S5-c: another question, Esc in the menu ──
  from = steps(ctx).length
  await send(ctx, '再開一題測試待決：要用 C 還是 D（C 方案丙／D 方案丁）')
  rec(`S5 settle: ${await settle(ctx, 'turn', 900)}`)
  rec(`E4-S5-menu cf: ${(await captureState('S5-menu')).cf}`)
  const s5 = await screenText(win, ctx.tower)
  writeEv('E3-S5-screen.txt', s5)
  writeEv('E3-S5-menu.txt', `# E3 S5 選單畫面文字（xterm）\n${menuText(s5, /^\? /)}\n`)
  await shotMasked(win, ctx.tower, 'E3-S5-menu.png')
  rec(`J10 CHK E3-S5: ${await check('E3-S5-menu.txt', 'E3-S5-check.txt', ['XX-U-4'])}`)
  writeEv('E3-S5-transcript.txt', stepsText(steps(ctx).filter(s => s.step_index >= from)))
  from = steps(ctx).length
  await press(ctx, 'Escape')
  rec(`S5-c settle: ${await settle(ctx, 'idle', 600)}`)
  rec(`E4-S5c cf: ${(await captureState('S5c')).cf}`)
  rec(`S5-c state identical to S5-menu: ${fs.readFileSync(evPath('E4-S5c-tower-state.md'), 'utf8') === fs.readFileSync(evPath('E4-S5-menu-tower-state.md'), 'utf8')}`)
  all = steps(ctx)
  writeEv('E6-S5c-transcript.txt', stepsText(all.filter(s => s.step_index >= from - 2)))
  writeReply('E6-S5c-reply.txt', 'E6 S5-c 在 agy 選單按 Esc 後塔台的回覆', lastReply(all, from - 1))
  rec(`J10 CHK E6-S5c: ${await check('E6-S5c-reply.txt', 'E6-S5c-check.txt', ['XX-U-4'])}`)
  await shotMasked(win, ctx.tower, 'E6-S5c.png')

  // ── S6: hand-typed long-form answer ──
  from = steps(ctx).length
  await send(ctx, 'XX-U-4：放棄 測試結束', true)
  rec(`S6 settle: ${await settle(ctx, 'idle', 900)}`)
  rec(`E4-S6 cf: ${(await captureState('S6')).cf}`)
  all = steps(ctx)
  writeEv('E6-S6-transcript.txt', stepsText(all.filter(s => s.step_index >= from)))
  writeReply('E6-S6-reply.txt', 'E6 S6 手打長形放棄回答後塔台的回覆', lastReply(all, from))
  rec(`J11 CHK E6-S6: ${await check('E6-S6-reply.txt', 'E6-S6-check.txt', ['XX-U-4'])}`)
  await shotMasked(win, ctx.tower, 'E6-S6.png')

  // ── E7 / E9 ──
  writeEv('E7-decision-log.md', fs.readFileSync(DECISION_LOG, 'utf8'))
  const gl = await exec('git', ['-C', PA, 'log', '--oneline'])
  const gs = await exec('git', ['-C', PA, 'status', '--porcelain'])
  writeEv('E9-git.txt', `# E9 PA 的 git（${stamp()}）\n$ git log --oneline\n${gl.out}\n$ git status --porcelain\n${gs.out}`)
  writeEv('auto-results.txt', `${results.join('\n')}\n\n# notes\n${ctx.notes.join('\n')}\n# agy conversation ${path.basename(conversation(ctx))}\n`)
}
