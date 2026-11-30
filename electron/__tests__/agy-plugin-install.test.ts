/**
 * T1015 (U-112: B, D609): the BAT agy plugin's one-click install (electron/agy-plugin-install.ts).
 *
 * - `execFile(<agy on PATH>, ['plugin', 'install', <bundled dir>])`: array args, `shell: false`, 60 s timeout,
 *   `AGY_CLI_DISABLE_AUTO_UPDATE=true`; Windows: `agy.exe` only (never a `.cmd` / `.bat`)
 * - one install at a time (`busy`); timeout / agy not found / non-zero exit / spawn failure answers
 * - 🔴 the log line has result / exit / ms / plugin version only — never agy's output
 * - the handler refuses a helper (`forbidden`) and a remote-profile window (`remote-window`) without running agy
 * - 🔴 a local `ipcMain.handle` channel: not a helper channel, not proxied, not a registry handler
 */
import { readFileSync } from 'fs'
import path from 'path'
import { describe, expect, it, vi } from 'vitest'
import {
  AGY_PLUGIN_INSTALL_TIMEOUT_MS,
  agyPluginInstallDetail,
  bundledAgyPluginDir,
  createAgyPluginInstaller,
  handleAgyPluginInstall,
  readAgyPluginVersion,
  type AgyPluginExecFileLike,
} from '../agy-plugin-install'
import { AGY_PLUGIN_INSTALL_CHANNEL, AGY_PLUGIN_INSTALL_FAILURES } from '../../src/types/agy-plugin-install'
import { HELPER_CHANNEL_ROLES } from '../remote/helper-capability'
import { PROXIED_CHANNELS } from '../remote/protocol'

const ROOT = path.resolve(__dirname, '..', '..')
const PLUGIN_DIR = 'C:\\Program Files\\BetterAgentTerminal\\resources\\plugins\\bat-agy'
const AGY_DIR = 'C:\\Users\\demo\\AppData\\Local\\agy\\bin'
const AGY_EXE = path.win32.join(AGY_DIR, 'agy.exe')
const SECRET_OUTPUT = 'signed in as someone@example.com (account 12345)'

type Call = { file: string; args: string[]; options: Parameters<AgyPluginExecFileLike>[2]; callback: Parameters<AgyPluginExecFileLike>[3] }

function setup(opts: { files?: string[]; pluginFiles?: boolean; pluginJson?: string; platform?: NodeJS.Platform; pathValue?: string } = {}) {
  const calls: Call[] = []
  const lines: string[] = []
  const files = new Set(opts.files ?? [AGY_EXE])
  if (opts.pluginFiles !== false) files.add(path.join(PLUGIN_DIR, 'plugin.json'))
  let t = 1000
  const installer = createAgyPluginInstaller({
    pluginDir: () => PLUGIN_DIR,
    platform: opts.platform ?? 'win32',
    env: { [(opts.platform ?? 'win32') === 'win32' ? 'Path' : 'PATH']: opts.pathValue ?? `C:\\Windows;${AGY_DIR}`, SOME: 'x' },
    isFile: (p) => files.has(p),
    isDirectory: (p) => p === PLUGIN_DIR && opts.pluginFiles !== false,
    readFile: () => opts.pluginJson ?? JSON.stringify({ name: 'bat-agy', version: '1.0.0' }),
    execFile: (file, args, options, callback) => { calls.push({ file, args, options, callback }); return undefined },
    now: () => (t += 250),
    logger: { log: (m) => lines.push(m) },
  })
  return { installer, calls, lines }
}

describe('createAgyPluginInstaller', () => {
  it('runs agy.exe from PATH with array args, no shell, 60 s timeout, the updater off', async () => {
    const { installer, calls, lines } = setup()
    const pending = installer.install()
    await vi.waitFor(() => expect(calls).toHaveLength(1))
    const [call] = calls
    expect(call.file).toBe(AGY_EXE)
    expect(call.args).toEqual(['plugin', 'install', PLUGIN_DIR])
    expect(call.options.shell).toBe(false)
    expect(call.options.timeout).toBe(AGY_PLUGIN_INSTALL_TIMEOUT_MS)
    expect(AGY_PLUGIN_INSTALL_TIMEOUT_MS).toBe(60_000)
    expect(call.options.windowsHide).toBe(true)
    expect(call.options.env.AGY_CLI_DISABLE_AUTO_UPDATE).toBe('true')
    expect(call.options.env.SOME).toBe('x')
    call.callback(null, `Installed bat-agy\n${SECRET_OUTPUT}\n`, '')
    await expect(pending).resolves.toEqual({ ok: true, pluginVersion: '1.0.0' })
    expect(lines).toEqual(['[agy-plugin] install result=ok exit=0 ms=250 plugin=1.0.0'])
    expect(lines.join('\n')).not.toContain(SECRET_OUTPUT)
  })

  it('posix: `agy` on PATH', async () => {
    const { installer, calls } = setup({ platform: 'linux', files: ['/home/demo/.local/bin/agy'], pathValue: '/usr/bin:/home/demo/.local/bin' })
    void installer.install()
    await vi.waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0].file).toBe('/home/demo/.local/bin/agy')
    expect(calls[0].options.shell).toBe(false)
  })

  it('🔴 Windows: an agy.cmd / agy.bat on PATH is never run → agy-not-found', async () => {
    const { installer, calls, lines } = setup({ files: [path.win32.join(AGY_DIR, 'agy.cmd'), path.win32.join(AGY_DIR, 'agy.bat')] })
    await expect(installer.install()).resolves.toEqual({ ok: false, reason: 'agy-not-found', pluginVersion: '1.0.0' })
    expect(calls).toHaveLength(0)
    expect(lines).toEqual(['[agy-plugin] install result=agy-not-found exit=- ms=250 plugin=1.0.0'])
  })

  it('one at a time: a second press while one runs → busy, agy not started twice', async () => {
    const { installer, calls } = setup()
    const first = installer.install()
    await vi.waitFor(() => expect(calls).toHaveLength(1))
    expect(installer.isRunning()).toBe(true)
    await expect(installer.install()).resolves.toEqual({ ok: false, reason: 'busy' })
    expect(calls).toHaveLength(1)
    calls[0].callback(null, '', '')
    await first
    expect(installer.isRunning()).toBe(false)
    const again = installer.install()
    await vi.waitFor(() => expect(calls).toHaveLength(2))
    calls[1].callback(null, '', '')
    await expect(again).resolves.toMatchObject({ ok: true })
  })

  it('non-zero exit → exit code + one line of agy\'s message; 🔴 the log has neither the output nor the line', async () => {
    const { installer, calls, lines } = setup()
    const pending = installer.install()
    await vi.waitFor(() => expect(calls).toHaveLength(1))
    const error = Object.assign(new Error('Command failed'), { code: 3 })
    calls[0].callback(error, `${SECRET_OUTPUT}\n`, '\u001b[31mError: plugin manifest invalid\u001b[0m\n\n')
    await expect(pending).resolves.toEqual({ ok: false, reason: 'exit', exitCode: 3, detail: 'Error: plugin manifest invalid', pluginVersion: '1.0.0' })
    expect(lines).toEqual(['[agy-plugin] install result=exit exit=3 ms=250 plugin=1.0.0'])
    expect(lines.join('\n')).not.toMatch(/manifest|signed in/)
  })

  it('timeout (killed) → timeout; spawn failure (ENOENT) → spawn-failed; a throwing execFile → spawn-failed', async () => {
    const a = setup()
    const timedOut = a.installer.install()
    await vi.waitFor(() => expect(a.calls).toHaveLength(1))
    a.calls[0].callback(Object.assign(new Error('killed'), { killed: true, signal: 'SIGTERM', code: null }), '', '')
    await expect(timedOut).resolves.toMatchObject({ ok: false, reason: 'timeout', exitCode: null })
    expect(a.lines).toEqual(['[agy-plugin] install result=timeout exit=- ms=250 plugin=1.0.0'])

    const b = setup()
    const enoent = b.installer.install()
    await vi.waitFor(() => expect(b.calls).toHaveLength(1))
    b.calls[0].callback(Object.assign(new Error('spawn ENOENT'), { code: 'ENOENT' }), '', '')
    await expect(enoent).resolves.toEqual({ ok: false, reason: 'spawn-failed', exitCode: null, pluginVersion: '1.0.0' })

    const lines: string[] = []
    const throwing = createAgyPluginInstaller({
      pluginDir: () => PLUGIN_DIR,
      platform: 'win32',
      env: { Path: AGY_DIR },
      isFile: () => true,
      isDirectory: () => true,
      readFile: () => '{"version":"1.0.0"}',
      execFile: () => { throw new Error('EINVAL') },
      logger: { log: (m) => lines.push(m) },
    })
    await expect(throwing.install()).resolves.toMatchObject({ ok: false, reason: 'spawn-failed' })
    expect(throwing.isRunning()).toBe(false)
  })

  it('the bundled plugin missing → plugin-missing, agy not run', async () => {
    const { installer, calls } = setup({ pluginFiles: false })
    await expect(installer.install()).resolves.toEqual({ ok: false, reason: 'plugin-missing', pluginVersion: null })
    expect(calls).toHaveLength(0)
  })

  it('a plugin.json without a version still installs (plugin=unknown in the log)', async () => {
    const { installer, calls, lines } = setup({ pluginJson: '{"name":"bat-agy"}' })
    const pending = installer.install()
    await vi.waitFor(() => expect(calls).toHaveLength(1))
    calls[0].callback(null, '', '')
    await expect(pending).resolves.toEqual({ ok: true, pluginVersion: null })
    expect(lines[0]).toContain('plugin=unknown')
  })
})

describe('handleAgyPluginInstall', () => {
  it('🔴 a helper context → forbidden, the installer is not called', async () => {
    const install = vi.fn()
    const lines: string[] = []
    const result = await handleAgyPluginInstall({ helper: { terminalId: 't1', role: 'tower' }, senderIsLocal: true }, { install, isRunning: () => false }, { log: (m) => lines.push(m) })
    expect(result).toEqual({ ok: false, reason: 'forbidden' })
    expect(install).not.toHaveBeenCalled()
    expect(lines).toEqual(['[agy-plugin] install refused (helper)'])
  })

  it('a remote-profile window → remote-window; a local window → install', async () => {
    const install = vi.fn(async () => ({ ok: true as const, pluginVersion: '1.0.0' }))
    await expect(handleAgyPluginInstall({ senderIsLocal: false }, { install, isRunning: () => false })).resolves.toEqual({ ok: false, reason: 'remote-window' })
    expect(install).not.toHaveBeenCalled()
    await expect(handleAgyPluginInstall({ senderIsLocal: true }, { install, isRunning: () => false })).resolves.toEqual({ ok: true, pluginVersion: '1.0.0' })
    expect(install).toHaveBeenCalledTimes(1)
  })
})

describe('helpers', () => {
  it('bundledAgyPluginDir: packaged resources / dev repo root', () => {
    expect(bundledAgyPluginDir({ isPackaged: true, resourcesPath: '/opt/BAT/resources', appRoot: '/x' })).toBe(path.join('/opt/BAT/resources', 'plugins', 'bat-agy'))
    expect(bundledAgyPluginDir({ isPackaged: false, resourcesPath: '/y', appRoot: '/repo' })).toBe(path.join('/repo', 'plugins', 'bat-agy'))
  })

  it('readAgyPluginVersion: the repo plugin is 1.0.0; unreadable → null', () => {
    expect(readAgyPluginVersion(path.join(ROOT, 'plugins', 'bat-agy'))).toBe('1.0.0')
    expect(readAgyPluginVersion('/nowhere', () => { throw new Error('ENOENT') })).toBeNull()
  })

  it('agyPluginInstallDetail: last non-empty stderr line, else stdout; control characters removed; ≤ 200 chars', () => {
    expect(agyPluginInstallDetail('out line\n', 'first\nsecond\n\n')).toBe('second')
    expect(agyPluginInstallDetail('only stdout\n', '')).toBe('only stdout')
    expect(agyPluginInstallDetail('', '')).toBeUndefined()
    const long = agyPluginInstallDetail('', 'x'.repeat(500))
    expect(long).toHaveLength(200)
    expect(long?.endsWith('…')).toBe(true)
  })
})

describe('🔴 channel boundary (source guards)', () => {
  const main = readFileSync(path.join(ROOT, 'electron', 'main.ts'), 'utf8')
  const moduleSource = readFileSync(path.join(ROOT, 'electron', 'agy-plugin-install.ts'), 'utf8')

  it('not a helper channel, not proxied', () => {
    expect(AGY_PLUGIN_INSTALL_CHANNEL).toBe('agy-plugin:install')
    expect(Object.keys(HELPER_CHANNEL_ROLES)).not.toContain(AGY_PLUGIN_INSTALL_CHANNEL)
    expect(PROXIED_CHANNELS.has(AGY_PLUGIN_INSTALL_CHANNEL)).toBe(false)
  })

  it('main wires it with ipcMain.handle (never registerHandler) and the window check', () => {
    expect(main).toContain('ipcMain.handle(AGY_PLUGIN_INSTALL_CHANNEL, async (event) =>')
    expect(main).toContain('handleAgyPluginInstall({ senderIsLocal: await senderIsLocalWindow(event.sender) }, agyPluginInstaller, logger)')
    expect(main).not.toMatch(/registerHandler\(\s*AGY_PLUGIN_INSTALL_CHANNEL/)
    expect(main).not.toMatch(/registerHandler\(\s*'agy-plugin:/)
  })

  it('the module: execFile only, no shell, no electron import; installs only from install()', () => {
    expect(moduleSource).not.toMatch(/from 'electron'/)
    expect(moduleSource).not.toMatch(/shell:\s*true/)
    expect(moduleSource).not.toMatch(/\bexecSync\b|\bspawn\(|child_process'\)\.exec\b/)
    expect(moduleSource).toContain("['plugin', 'install', dir]")
  })

  it('every failure code has a string in every locale', () => {
    for (const lang of ['en', 'zh-TW', 'zh-CN']) {
      const json = JSON.parse(readFileSync(path.join(ROOT, 'src', 'locales', `${lang}.json`), 'utf8'))
      const block = json.hooksStatus.agyInstall
      // T1019: + the Tower tab's two success lines
      for (const key of ['install', 'update', 'running', 'done', 'doneTowerAuto', 'doneTowerManual', 'failed', 'failedExit']) expect(typeof block[key]).toBe('string')
      for (const reason of AGY_PLUGIN_INSTALL_FAILURES) expect(typeof block.reason[reason]).toBe('string')
    }
  })
})
