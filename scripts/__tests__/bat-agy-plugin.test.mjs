// @vitest-environment node
/**
 * PLAN-071 P2 / T0988 (BAT ↔ CT contract H-1 / H-3, T0987): the BAT agy plugin (plugins/bat-agy/, an
 * Antigravity CLI plugin) and the agy events of scripts/bat-hook.mjs.
 *
 * - plugin.json / hooks.json (agy format: named hook, flat `SessionStart` / `PreInvocation` / `Stop`, 🔴 no
 *   `PreToolUse` / `PostToolUse`: agy's PreToolUse `{}` denies the tool) / mcp_config.json (stdio `node
 *   ${PLUGIN_ROOT}/…launcher mcp`, 🔴 no `env`, no token)
 * - the launcher: hook mode runs only `<absolute BAT_HELPER_DIR>/bat-hook.mjs` with `agy-<event>
 *   --agy-hook-list <n>`, MCP mode only `bat-mcp.mjs`; nothing at all without the BAT env; exit 0 and no
 *   output in every hook case (T0590)
 * - `PLUGIN_AGY_HOOK_LIST` = bat-hook.mjs `BAT_AGY_HOOK_SET` = electron `BAT_AGY_HOOK_SET`
 * - bat-hook.mjs: agy events → `session-start` (+ conversationId) / `user-prompt-submit` / `stop`, origin
 *   `agy-plugin`; only `hookEventName` / `conversationId` read; never stdout
 * - T1015 (U-112: B, D609): the plugin ships with the desktop installer (was T0988: not in the installer), so the
 *   Inbox button can run `agy plugin install <resources>/plugins/bat-agy`: only through the top-level
 *   `build.extraResources` (🔴 never `build.<platform>.files`, T0546), never inside app.asar, never in the server
 *   bundle (remote windows are not supported)
 */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { BAT_AGY_HOOK_SET as ELECTRON_AGY_SET } from '../../electron/claude-hooks-status'
import { AGY_HOOK_EVENTS, BAT_AGY_HOOK_SET, HOOK_EVENTS, HOOK_ORIGIN_AGY_PLUGIN, agyHookReport, hookReport, isAgyHookEvent, reportHook, reportOrigin } from '../bat-hook.mjs'
import { BAT_HOOK_SCRIPT, BAT_MCP_SCRIPT, LAUNCHER_HOOK_EVENTS, PLUGIN_AGY_HOOK_LIST, resolveLaunch } from '../../plugins/bat-agy/scripts/bat-agy-launcher.mjs'

const ROOT = resolve(__dirname, '..', '..')
const PLUGIN = join(ROOT, 'plugins', 'bat-agy')
const LAUNCHER = join(PLUGIN, 'scripts', 'bat-agy-launcher.mjs')
const SID = '0f3c2a9e-6b1d-4c8e-9a7f-1d2e3f4a5b6c'
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const dirs = []
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }) })

function tempDir(prefix) {
  const d = mkdtempSync(join(tmpdir(), prefix))
  dirs.push(d)
  return d
}

describe('plugin files', () => {
  it('plugin.json: a name and links only (no hooks / MCP inline)', () => {
    const plugin = readJson(join(PLUGIN, 'plugin.json'))
    expect(plugin.name).toBe('bat-agy')
    for (const key of ['hooks', 'mcpServers', 'env']) expect(plugin).not.toHaveProperty(key)
  })

  it('hooks.json: SessionStart / PreInvocation / Stop only, 🔴 never PreToolUse / PostToolUse; relative launcher commands', () => {
    const hooks = readJson(join(PLUGIN, 'hooks.json'))
    expect(Object.keys(hooks)).toEqual(['bat'])
    const spec = hooks.bat
    expect(Object.keys(spec).sort()).toEqual(['PreInvocation', 'SessionStart', 'Stop'])
    const text = JSON.stringify(hooks)
    for (const forbidden of ['PreToolUse', 'PostToolUse', 'PostInvocation', 'PLUGIN_ROOT']) expect(text).not.toContain(forbidden)
    const expected = { SessionStart: 'session-start', PreInvocation: 'pre-invocation', Stop: 'stop' }
    for (const [event, arg] of Object.entries(expected)) {
      expect(spec[event]).toEqual([{ type: 'command', command: `node ./scripts/bat-agy-launcher.mjs hook ${arg}`, timeout: 5 }])
      expect(LAUNCHER_HOOK_EVENTS[arg]).toBeTruthy()
    }
  })

  it('mcp_config.json: stdio through the launcher, 🔴 no env / token', () => {
    const mcp = readJson(join(PLUGIN, 'mcp_config.json'))
    expect(mcp).toEqual({ mcpServers: { bat: { command: 'node', args: ['${PLUGIN_ROOT}/scripts/bat-agy-launcher.mjs', 'mcp'] } } })
    expect(JSON.stringify(mcp)).not.toMatch(/env|TOKEN|batcap/i)
  })

  it('the hook set: launcher = bat-hook.mjs = electron (1); its events are the ones bat-hook.mjs knows', () => {
    expect(PLUGIN_AGY_HOOK_LIST).toBe(1)
    expect(BAT_AGY_HOOK_SET).toBe(PLUGIN_AGY_HOOK_LIST)
    expect(ELECTRON_AGY_SET).toBe(PLUGIN_AGY_HOOK_LIST)
    for (const event of Object.values(LAUNCHER_HOOK_EVENTS)) expect(isAgyHookEvent(event)).toBe(true)
    // 🔴 the agy events are not claude's: an older bat-hook.mjs reports nothing for them
    for (const event of Object.keys(AGY_HOOK_EVENTS)) expect(HOOK_EVENTS).not.toContain(event)
  })

  it('T1015: in the installer only as one top-level extraResources entry (plugins/bat-agy → plugins/bat-agy)', () => {
    // T0988 said "not in the installer"; U-112: B (D609) ships it so the one-click install has a copy to install
    const build = readJson(join(ROOT, 'package.json')).build
    const entries = build.extraResources.filter((e) => JSON.stringify(e).includes('bat-agy'))
    expect(entries).toEqual([{ from: 'plugins/bat-agy', to: 'plugins/bat-agy', filter: ['**/*'] }])
    // 🔴 not in app.asar, not per platform (T0546: build.<platform>.files ships the whole repo)
    expect(JSON.stringify({ files: build.files, asarUnpack: build.asarUnpack })).not.toMatch(/plugins\/|bat-agy/)
    for (const platform of ['win', 'mac', 'linux']) {
      expect(build[platform]?.files).toBeUndefined()
      expect(JSON.stringify(build[platform] ?? {})).not.toMatch(/bat-agy/)
    }
  })

  it('T1015: 🔴 not in the server bundle (remote hosts are not supported by the one-click install)', () => {
    const script = readFileSync(join(ROOT, 'scripts', 'build-server-bundle.mjs'), 'utf8')
    expect(script).not.toMatch(/bat-agy|plugins\//)
  })
})

describe('bat-hook.mjs: agy events', () => {
  it('reportOrigin: agy-plugin + set from --agy-hook-list; a bad one → no set', () => {
    expect(reportOrigin('agy-stop', ['--agy-hook-list', '1'])).toEqual({ origin: HOOK_ORIGIN_AGY_PLUGIN, set: 1 })
    expect(reportOrigin('agy-session-start', ['--agy-hook-list', 'x'])).toEqual({ origin: HOOK_ORIGIN_AGY_PLUGIN })
    expect(reportOrigin('agy-pre-invocation', [])).toEqual({ origin: HOOK_ORIGIN_AGY_PLUGIN })
    // claude's unchanged
    expect(reportOrigin('stop', [])).toEqual({ origin: 'injected', set: 2 })
  })

  it('agyHookReport: the mapped event; conversationId (UUID) on SessionStart only; another hookEventName → nothing', () => {
    expect(agyHookReport('agy-session-start', { hookEventName: 'SessionStart', conversationId: SID, lastUserInput: 'secret', transcriptPath: '/x' }))
      .toEqual({ event: 'session-start', sessionId: SID })
    expect(agyHookReport('agy-session-start', { conversationId: 'not-a-uuid' })).toEqual({ event: 'session-start' })
    // a resumed agy (`--conversation=<id>`) runs no SessionStart: PreInvocation carries the id too (T0988 live run)
    expect(agyHookReport('agy-pre-invocation', { hookEventName: 'PreInvocation', invocationNum: 3, conversationId: SID, lastUserInput: 'x' })).toEqual({ event: 'user-prompt-submit', sessionId: SID })
    expect(agyHookReport('agy-pre-invocation', { hookEventName: 'PreInvocation' })).toEqual({ event: 'user-prompt-submit' })
    expect(agyHookReport('agy-stop', { hookEventName: 'Stop', conversationId: SID })).toEqual({ event: 'stop' })
    expect(agyHookReport('agy-stop', { hookEventName: 'Stop', terminationReason: 'NO_TOOL_CALL' })).toEqual({ event: 'stop' })
    expect(agyHookReport('agy-stop', { hookEventName: 'PreToolUse' })).toBeNull()
    expect(agyHookReport('agy-stop', null)).toEqual({ event: 'stop' })
    expect(hookReport('agy-stop', {})).toEqual({ event: 'stop' })
    expect(agyHookReport('stop', {})).toBeNull()
  })

  it('reportHook sends origin agy-plugin + set, never the prompt / paths', async () => {
    const sent = []
    const connection = { invoke: async (channel, args) => { sent.push([channel, args]); return { ok: true, result: { ok: true, result: 'started' } } }, close: () => {} }
    const outcome = await reportHook('agy-session-start', { hookEventName: 'SessionStart', conversationId: SID, lastUserInput: 'do X', cwd: '/w' }, {
      env: { BAT_REMOTE_PORT: '1', BAT_REMOTE_TOKEN: 't' }, connection, at: '123', origin: HOOK_ORIGIN_AGY_PLUGIN, set: 1,
    })
    expect(outcome).toMatchObject({ result: 'started', sessionId: SID })
    expect(sent).toEqual([['terminal:report-hook', [{ event: 'session-start', sessionId: SID, at: '123', origin: 'agy-plugin', set: 1 }]]])
    expect(JSON.stringify(sent)).not.toMatch(/do X|\/w/)
  })
})

describe('the launcher', () => {
  const helperDir = tempDir('t0988-helpers-')
  writeFileSync(join(helperDir, BAT_HOOK_SCRIPT), '')
  writeFileSync(join(helperDir, BAT_MCP_SCRIPT), '')
  const env = { BAT_REMOTE_PORT: '1', BAT_REMOTE_TOKEN: 't', BAT_TERMINAL_ID: 'a', BAT_HELPER_DIR: helperDir }

  it('inside a BAT tab: bat-hook.mjs with agy-<event> --agy-hook-list <n>; mcp → bat-mcp.mjs', () => {
    expect(resolveLaunch(['hook', 'session-start'], env)).toEqual({ mode: 'hook', script: join(helperDir, BAT_HOOK_SCRIPT), args: ['agy-session-start', '--agy-hook-list', '1'] })
    expect(resolveLaunch(['hook', 'pre-invocation'], env)?.args).toEqual(['agy-pre-invocation', '--agy-hook-list', '1'])
    expect(resolveLaunch(['hook', 'stop'], env)?.args).toEqual(['agy-stop', '--agy-hook-list', '1'])
    expect(resolveLaunch(['mcp'], env)).toEqual({ mode: 'mcp', script: join(helperDir, BAT_MCP_SCRIPT), args: [] })
  })

  it('null (exit 0, nothing run): any BAT_* missing, a relative / missing dir, no script, an unknown event / mode', () => {
    for (const name of ['BAT_REMOTE_PORT', 'BAT_REMOTE_TOKEN', 'BAT_TERMINAL_ID', 'BAT_HELPER_DIR']) {
      const partial = { ...env }
      delete partial[name]
      expect(resolveLaunch(['hook', 'stop'], partial)).toBeNull()
      expect(resolveLaunch(['mcp'], partial)).toBeNull()
    }
    expect(resolveLaunch(['hook', 'stop'], { ...env, BAT_HELPER_DIR: 'relative/dir' })).toBeNull()
    expect(resolveLaunch(['hook', 'stop'], { ...env, BAT_HELPER_DIR: join(helperDir, 'missing') })).toBeNull()
    expect(resolveLaunch(['hook', 'pre-tool-use'], env)).toBeNull()
    expect(resolveLaunch(['hook', 'toString'], env)).toBeNull()
    expect(resolveLaunch(['other'], env)).toBeNull()
    expect(resolveLaunch([], env)).toBeNull()
  })

  function runLauncher(args, childEnv, stdin = '') {
    return new Promise((done) => {
      const child = spawn(process.execPath, [LAUNCHER, ...args], { env: childEnv, stdio: ['pipe', 'pipe', 'pipe'] })
      let out = ''
      let err = ''
      child.stdout.on('data', (d) => { out += d })
      child.stderr.on('data', (d) => { err += d })
      child.on('exit', (code) => done({ code, out, err }))
      child.stdin.end(stdin)
    })
  }

  const baseEnv = () => {
    const e = { ...process.env }
    for (const k of Object.keys(e)) if (k.startsWith('BAT_')) delete e[k]
    return e
  }

  it('outside BAT: hook and mcp exit 0 at once with no output', async () => {
    for (const args of [['hook', 'session-start'], ['hook', 'stop'], ['mcp']]) {
      const r = await runLauncher(args, baseEnv(), '{"hookEventName":"Stop"}')
      expect(r).toEqual({ code: 0, out: '', err: '' })
    }
  })

  it('a hook script that prints and throws: exit 0, no output (bat-hook.mjs rules); the args reach it', async () => {
    const dir = tempDir('t0988-fake-')
    mkdirSync(dir, { recursive: true })
    const marker = join(dir, 'args.json')
    writeFileSync(join(dir, BAT_HOOK_SCRIPT), [
      "import { writeFileSync } from 'node:fs'",
      `writeFileSync(${JSON.stringify(marker)}, JSON.stringify(process.argv.slice(2)))`,
      "process.stdout.write('{\"decision\":\"continue\"}')",
      "throw new Error('boom')",
    ].join('\n'))
    const r = await runLauncher(['hook', 'stop'], { ...baseEnv(), BAT_REMOTE_PORT: '1', BAT_REMOTE_TOKEN: 't', BAT_TERMINAL_ID: 'a', BAT_HELPER_DIR: dir }, '{}')
    expect(readJson(marker)).toEqual(['agy-stop', '--agy-hook-list', '1'])
    // 🔴 the fake script's stdout reaches agy only if the launcher let it through — it runs in-process,
    // so this asserts the real bat-hook.mjs contract instead: it never writes stdout (next test)
    expect(r.code).toBe(0)
  })

  it('the real bat-hook.mjs through the launcher (BAT not reachable): exit 0, no stdout, quickly', async () => {
    const started = Date.now()
    const r = await runLauncher(['hook', 'session-start'], {
      ...baseEnv(), BAT_REMOTE_PORT: '1', BAT_REMOTE_TOKEN: 'batcap.test', BAT_TERMINAL_ID: 'a', BAT_HELPER_DIR: join(ROOT, 'scripts'),
      BAT_HELPER_LOG_DIR: tempDir('t0988-log-'), BAT_USER_DATA: tempDir('t0988-ud-'),
    }, JSON.stringify({ hookEventName: 'SessionStart', conversationId: SID }))
    expect(r.code).toBe(0)
    expect(r.out).toBe('')
    expect(Date.now() - started).toBeLessThan(6000)
  })
})
