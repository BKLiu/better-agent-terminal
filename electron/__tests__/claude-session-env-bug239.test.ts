// @vitest-environment node
/**
 * BUG-239 / T0995 (U-95: A, D545): the Claude session identity BAT inherited from a claude that started it
 * is not handed on — not to a PTY (main `PtyManager.buildPtyEnv` with `dropInheritedEnv`, node-pty and the
 * Terminal Server `pty:create`), not by the Terminal Server's own env (`buildServerPtyEnv`), not by headless
 * (`isHeadlessScrubbedEnvKey`), not to the Terminal Server / PTY holder start (main.ts source guard) and not to
 * the Claude panel's claude (`sdkSpawnEnv`). User settings stay, BAT's `CLAUDE_CODE_NO_FLICKER` stays, the
 * headless BAT_* rule is unchanged, logs carry names and a count, never a value.
 *
 * Same fake node-pty seeding as pty-manager-helper-env.test.ts. Every key a test sets is restored, and the
 * identity keys of the runner's own session (this suite may run inside claude) are cleared first.
 */
import type { ChildProcess } from 'child_process'
import { EventEmitter } from 'events'
import { createRequire } from 'module'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => {
  throw new Error('pty-manager must not import electron (PLAN-036 T0389)')
})

import { logger } from '../logger'
import {
  CLAUDE_SESSION_IDENTITY_ENV_KEYS,
  claudeSessionEnvDropLine,
  isClaudeSessionIdentityEnvKey,
  withoutClaudeSessionIdentityEnv,
} from '../claude-session-env'
import { buildServerPtyEnv } from '../terminal-server/server'
import type { PtyManager as PtyManagerType, PtyManagerDeps } from '../pty-manager'
import type { isHeadlessScrubbedEnvKey as IsHeadlessScrubbedEnvKey } from '../remote/headless-entry'

const FAKE = 'fake-session-value-not-real'
/** User settings of claude that must stay (T0995 work order). */
const USER_SETTINGS = {
  CLAUDE_CODE_OAUTH_TOKEN: 'user-oauth-setting',
  CLAUDE_CODE_GIT_BASH_PATH: 'C:/Program Files/Git/bin/bash.exe',
  CLAUDE_CODE_USE_BEDROCK: '1',
  CLAUDE_CONFIG_DIR: '/home/tester/.claude-alt',
  CLAUDE_CODE_PLUGIN_CACHE_DIR: '/home/tester/plugin-cache',
}
const IDENTITY: Record<string, string> = Object.fromEntries(CLAUDE_SESSION_IDENTITY_ENV_KEYS.map((k) => [k, `${FAKE}-${k.length}`]))

class FakePty {
  onData = vi.fn()
  onExit = vi.fn()
  kill = vi.fn()
  write = vi.fn()
  resize = vi.fn()
}
const ptySpawn = vi.fn((_shell: string, _args: string[], _opts: { env: Record<string, string> }) => new FakePty())
const CWD = os.tmpdir()
let PtyManager: typeof PtyManagerType
let isHeadlessScrubbedEnvKey: typeof IsHeadlessScrubbedEnvKey

beforeAll(async () => {
  const req = createRequire(path.resolve(__dirname, '..', 'pty-manager.ts'))
  const resolved = req.resolve('@lydell/node-pty')
  req.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { spawn: ptySpawn } } as unknown as NodeJS.Module
  ;({ PtyManager } = await import('../pty-manager'))
  ;({ isHeadlessScrubbedEnvKey } = await import('../remote/headless-entry'))
})

class FakeServer extends EventEmitter {
  connected = true
  sent: Array<{ type: string; id?: string; env?: Record<string, string> }> = []
  send = (msg: { type: string; id?: string; env?: Record<string, string> }) => { this.sent.push(msg); return true }
}

const TOUCHED = [...CLAUDE_SESSION_IDENTITY_ENV_KEYS, ...Object.keys(USER_SETTINGS), 'CLAUDE_CODE_NO_FLICKER', 'BAT_REMOTE_TOKEN', 'CLAUDE_CODE_ENABLE_TODO_TOOLS', 'CLAUDE_CODE_ENABLE_TASKS']
const saved: Record<string, string | undefined> = {}
let managers: PtyManagerType[] = []
let logLines: string[] = []

function makeManager(extra: Partial<PtyManagerDeps> = {}): PtyManagerType {
  const manager = new PtyManager({ emit: vi.fn(), dataDir: CWD, ...extra })
  managers.push(manager)
  return manager
}

function setParentSession(): void {
  Object.assign(process.env, IDENTITY, USER_SETTINGS)
}

beforeEach(() => {
  logLines = []
  vi.spyOn(logger, 'log').mockImplementation((...args: unknown[]) => { logLines.push(args.map(String).join(' ')) })
  vi.spyOn(logger, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  ptySpawn.mockClear()
  for (const key of TOUCHED) {
    saved[key] = process.env[key]
    delete process.env[key]
  }
})

afterEach(() => {
  for (const manager of managers.splice(0)) manager.dispose()
  for (const key of TOUCHED) {
    if (saved[key] === undefined) delete process.env[key]
    else process.env[key] = saved[key]
  }
  vi.restoreAllMocks()
})

function expectNoIdentity(env: Record<string, string | undefined>): void {
  for (const key of CLAUDE_SESSION_IDENTITY_ENV_KEYS) expect(env, key).not.toHaveProperty(key)
  for (const value of Object.values(env)) expect(String(value)).not.toContain(FAKE)
}

function expectUserSettings(env: Record<string, string | undefined>): void {
  for (const [key, value] of Object.entries(USER_SETTINGS)) expect(env[key], key).toBe(value)
}

describe('the list (electron/claude-session-env.ts)', () => {
  it('is exactly the names of the work order, CLAUDE_EFFORT and CLAUDE_PLUGIN_DATA included', () => {
    expect([...CLAUDE_SESSION_IDENTITY_ENV_KEYS]).toEqual([
      'CLAUDECODE', 'CLAUDE_CODE_SESSION_ID', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_EXECPATH', 'CLAUDE_CODE_CHILD_SESSION',
      'CLAUDE_CODE_CHILD_NOTES_DIR', 'CLAUDE_CODE_SESSION_ATTENDED', 'CLAUDE_CODE_MESSAGING_SOCKET', 'CLAUDE_CODE_MESSAGING_TOKEN',
      'CLAUDE_PID', 'CLAUDE_EFFORT', 'CLAUDE_PLUGIN_DATA',
    ])
  })

  it('matches names case-insensitively; user settings, BAT_* and CLAUDE_CODE_NO_FLICKER are not on it', () => {
    expect(isClaudeSessionIdentityEnvKey('claudecode')).toBe(true)
    expect(isClaudeSessionIdentityEnvKey('Claude_Code_Session_Id')).toBe(true)
    for (const key of [...Object.keys(USER_SETTINGS), 'CLAUDE_CODE_NO_FLICKER', 'CLAUDE_PLUGIN_ROOT', 'CLAUDE_CODE_SESSION_ID_X', 'BAT_TERMINAL_ID', 'PATH']) {
      expect(isClaudeSessionIdentityEnvKey(key), key).toBe(false)
    }
  })

  it('withoutClaudeSessionIdentityEnv returns a new env and the dropped names; the input is unchanged', () => {
    const input: Record<string, string> = { ...IDENTITY, ...USER_SETTINGS, PATH: '/usr/bin' }
    const { env, dropped } = withoutClaudeSessionIdentityEnv(input)
    expectNoIdentity(env)
    expectUserSettings(env)
    expect(env.PATH).toBe('/usr/bin')
    expect([...dropped].sort()).toEqual([...CLAUDE_SESSION_IDENTITY_ENV_KEYS].sort())
    expect(input.CLAUDE_CODE_SESSION_ID).toBe(IDENTITY.CLAUDE_CODE_SESSION_ID)
  })

  it('the log line has the names and the count, never a value; nothing dropped → no line', () => {
    const line = claudeSessionEnvDropLine('PTY env', ['CLAUDE_CODE_MESSAGING_TOKEN', 'CLAUDECODE'])!
    expect(line).toContain('2 inherited Claude session variable(s)')
    expect(line).toContain('CLAUDECODE, CLAUDE_CODE_MESSAGING_TOKEN')
    expect(line).not.toContain(FAKE)
    expect(claudeSessionEnvDropLine('PTY env', [])).toBeNull()
  })
})

describe('① main process: PtyManager.buildPtyEnv with dropInheritedEnv', () => {
  it('node-pty: no identity, user settings kept, CLAUDE_CODE_NO_FLICKER still set; logged by name only', () => {
    setParentSession()
    const manager = makeManager({ dropInheritedEnv: isClaudeSessionIdentityEnvKey })
    expect(manager.create({ id: 'b1', cwd: CWD, type: 'terminal', shell: '/bin/sh' })).toBe(true)
    const env = ptySpawn.mock.calls[0][2].env
    expectNoIdentity(env)
    expectUserSettings(env)
    expect(env.CLAUDE_CODE_NO_FLICKER).toBe('1')
    expect(env.BAT_TERMINAL_ID).toBe('b1')
    const lines = logLines.filter((l) => l.startsWith('[pty-env]'))
    expect(lines).toHaveLength(1) // once, not per inheritedEnv() call
    expect(lines[0]).toContain(`${CLAUDE_SESSION_IDENTITY_ENV_KEYS.length} inherited Claude session variable(s)`)
    expect(logLines.join('\n')).not.toContain(FAKE)
    manager.create({ id: 'b1b', cwd: CWD, type: 'terminal', shell: '/bin/sh' })
    expect(logLines.filter((l) => l.startsWith('[pty-env]'))).toHaveLength(1) // same set → not logged again
  })

  it('a value the tab sets itself (customEnv) is the user\'s choice and stays', () => {
    setParentSession()
    const manager = makeManager({ dropInheritedEnv: isClaudeSessionIdentityEnvKey })
    manager.create({ id: 'b2', cwd: CWD, type: 'terminal', shell: '/bin/sh', customEnv: { CLAUDE_EFFORT: 'high' } })
    expect(ptySpawn.mock.calls[0][2].env.CLAUDE_EFFORT).toBe('high')
  })

  it('Terminal Server path: the pty:create env carries no identity', () => {
    setParentSession()
    const manager = makeManager({ dropInheritedEnv: isClaudeSessionIdentityEnvKey })
    const server = new FakeServer()
    manager.setServerProcess(server as unknown as ChildProcess)
    expect(manager.create({ id: 'b3', cwd: CWD, type: 'terminal', shell: '/bin/sh' })).toBe(true)
    const create = server.sent.find((msg) => msg.type === 'pty:create')!
    expectNoIdentity(create.env!)
    expectUserSettings(create.env!)
    expect(ptySpawn).not.toHaveBeenCalled()
  })

  it('without dropInheritedEnv (pre-T0995 host) the env is inherited as before', () => {
    setParentSession()
    const manager = makeManager()
    manager.create({ id: 'b4', cwd: CWD, type: 'terminal', shell: '/bin/sh' })
    expect(ptySpawn.mock.calls[0][2].env.CLAUDE_CODE_SESSION_ID).toBe(IDENTITY.CLAUDE_CODE_SESSION_ID)
    expect(logLines.some((l) => l.startsWith('[pty-env]'))).toBe(false)
  })
})

describe('② Terminal Server: buildServerPtyEnv', () => {
  it('the server env loses the identity; user settings and the host env stay', () => {
    const env = buildServerPtyEnv({ ...IDENTITY, ...USER_SETTINGS, PATH: '/usr/bin', BAT_USER_DATA: '/data' }, { BAT_TERMINAL_ID: 't1', CLAUDE_EFFORT: 'host-choice' })
    expect(env.CLAUDE_EFFORT).toBe('host-choice') // the host env is not filtered
    delete env.CLAUDE_EFFORT
    expectNoIdentity(env)
    expectUserSettings(env)
    expect(env.PATH).toBe('/usr/bin')
    expect(env.BAT_USER_DATA).toBe('/data')
    expect(env.BAT_TERMINAL_ID).toBe('t1')
  })
})

describe('③ headless: isHeadlessScrubbedEnvKey', () => {
  it('drops BAT_* as before and the identity list; user settings stay', () => {
    for (const key of ['BAT_REMOTE_TOKEN', 'bat_helper_dir', 'BAT_TOWER_TERMINAL_ID']) expect(isHeadlessScrubbedEnvKey(key), key).toBe(true)
    for (const key of CLAUDE_SESSION_IDENTITY_ENV_KEYS) expect(isHeadlessScrubbedEnvKey(key), key).toBe(true)
    for (const key of [...Object.keys(USER_SETTINGS), 'CLAUDE_CODE_NO_FLICKER', 'PATH', 'HOME']) expect(isHeadlessScrubbedEnvKey(key), key).toBe(false)
  })

  it('a headless PtyManager spawns without either', () => {
    setParentSession()
    process.env.BAT_REMOTE_TOKEN = 'outer-token'
    const manager = makeManager({ dropInheritedEnv: isHeadlessScrubbedEnvKey })
    manager.create({ id: 'h1', cwd: CWD, type: 'terminal', shell: '/bin/sh' })
    const env = ptySpawn.mock.calls[0][2].env
    expectNoIdentity(env)
    expectUserSettings(env)
    expect(env.BAT_REMOTE_TOKEN).toBeUndefined()
  })
})

describe('main.ts wiring (source guard)', () => {
  const main = fs.readFileSync(path.resolve(__dirname, '..', 'main.ts'), 'utf8')

  it('Electron PtyManager deps drop the identity', () => {
    const deps = main.match(/function createElectronPtyDeps\(\): PtyManagerDeps \{([\s\S]*?)\n\}/)![1]
    expect(deps).toMatch(/dropInheritedEnv: isClaudeSessionIdentityEnvKey,/)
  })

  it('the Terminal Server start env (fork and PTY holder spawn) leaves out the identity and logs names only', () => {
    const fn = main.match(/function terminalServerInheritedEnv\(\): NodeJS\.ProcessEnv \{([\s\S]*?)\n\}/)![1]
    expect(fn).toMatch(/withoutClaudeSessionIdentityEnv\(env\)/)
    expect(fn).toMatch(/claudeSessionEnvDropLine\('Terminal Server start env', dropped\)/)
    expect(fn).toMatch(/return kept/)
    const fork = main.slice(main.indexOf('async function forkTerminalServer('), main.indexOf('async function startTerminalServer('))
    expect(fork).toMatch(/\.\.\.terminalServerInheritedEnv\(\),/)
    expect(fork).toMatch(/holderSpawnSpec\(holder\.holder, plan\.stdio, env\)/)
    expect(fork).toMatch(/terminalServerForkOptions\(plan\.stdio, env\)/)
  })
})
