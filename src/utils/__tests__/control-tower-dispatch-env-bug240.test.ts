// @vitest-environment node
/**
 * BUG-240 / T0995: a panel one-click dispatch tab (ct-exec / ct-done) is created with `MSYS_NO_PATHCONV=1`
 * (`controlTowerDispatchEnv`), as the helper dispatch does, so a Windows Git Bash default shell does not
 * rewrite `/ct-exec T####` (claude) or the `-i '/ct-exec T####'` prompt (agy) into a path.
 *   - the env: added under the tab's own env (a user value wins), input unchanged
 *   - the commands themselves are unchanged (T0710 / T0992)
 *   - the four call sites (App.tsx / WorkspaceView.tsx exec + done) use it; no other tab gets the variable
 *   - real Git Bash (Windows only): without it both commands are rewritten (the bug), with it they arrive as is
 */
import { execFileSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildAgyPromptCommand } from '../../lib/agy-dispatch-command'
import { buildControlTowerWorkOrderCommand, controlTowerDispatchEnv, resolveControlTowerAgentRuntime } from '../control-tower-launch'

const ROOT = path.resolve(__dirname, '..', '..', '..')
const claudeCommand = buildControlTowerWorkOrderCommand(resolveControlTowerAgentRuntime('claude-cli'), 'exec', 'T0995')
const agyCommand = buildAgyPromptCommand({ baseCommand: 'agy', cwd: 'C:/work/repo', extraArgs: '', prompt: '/ct-exec T0995', shellFamily: 'posix' }).command

describe('controlTowerDispatchEnv', () => {
  it('adds MSYS_NO_PATHCONV=1 under the tab env; the tab\'s own value wins; the input is unchanged', () => {
    expect(controlTowerDispatchEnv()).toEqual({ MSYS_NO_PATHCONV: '1' })
    const input = { FOO: 'bar' }
    expect(controlTowerDispatchEnv(input)).toEqual({ MSYS_NO_PATHCONV: '1', FOO: 'bar' })
    expect(input).toEqual({ FOO: 'bar' })
    expect(controlTowerDispatchEnv({ MSYS_NO_PATHCONV: '' })).toEqual({ MSYS_NO_PATHCONV: '' })
  })

  it('the dispatch commands are unchanged (T0710 claude, T0992 agy)', () => {
    expect(claudeCommand).toBe('claude "/ct-exec T0995"')
    expect(agyCommand).toBe(`agy --settings '{"trustedWorkspaces":["C:/work/repo"]}' -i '/ct-exec T0995'`)
  })
})

describe('call sites (source guard)', () => {
  const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

  // BUG-245 / T1007: the four call sites hand the tab env to `dispatchControlTowerWorkOrder`, which adds
  // MSYS_NO_PATHCONV for both paths (the host's `terminal:panel-dispatch` and the fallback create-with-command)
  it('the panel exec / done dispatches pass their env to dispatchControlTowerWorkOrder, which applies controlTowerDispatchEnv', () => {
    const app = read('src/App.tsx')
    expect(app.match(/customEnv: mergedEnv,\n/g)).toHaveLength(2)
    expect(app.match(/dispatchControlTowerWorkOrder\(\{/g)).toHaveLength(2)
    const view = read('src/components/WorkspaceView.tsx')
    expect(view.match(/dispatchControlTowerWorkOrder\(\{/g)).toHaveLength(2)
    const launch = read('src/utils/control-tower-launch.ts')
    const dispatch = launch.slice(launch.indexOf('export async function dispatchControlTowerWorkOrder('))
    expect(dispatch.match(/const customEnv = controlTowerDispatchEnv\(input\.customEnv\)/g)).toHaveLength(1)
    // both payloads carry the dispatch env
    expect(dispatch.match(/^\s+customEnv,$/gm)).toHaveLength(2)
    // the T0710 host prompt still sees the tab's own env (its CODEX_HOME), not the dispatch env
    expect(dispatch).toMatch(/resolveControlTowerWorkOrderCommand\(input\.runtime, input\.action, input\.workOrderId, input\.ctArgs, input\.customEnv,/)
  })

  it('no other renderer code sets MSYS_NO_PATHCONV', () => {
    const hits: string[] = []
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) { if (entry.name !== '__tests__') walk(full) }
        else if (/\.(ts|tsx)$/.test(entry.name) && fs.readFileSync(full, 'utf8').includes("MSYS_NO_PATHCONV: '1'")) hits.push(path.relative(ROOT, full).replace(/\\/g, '/'))
      }
    }
    walk(path.join(ROOT, 'src'))
    expect(hits).toEqual(['src/utils/control-tower-launch.ts'])
  })
})

const GIT_BASH = 'C:\\Program Files\\Git\\bin\\bash.exe'
const realGitBash = process.platform === 'win32' && fs.existsSync(GIT_BASH)

describe.skipIf(!realGitBash)('real Git Bash on Windows: what claude / agy receive', () => {
  let dir = ''
  let bin = ''

  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0995-'))
    bin = path.join(dir, 'bin')
    fs.mkdirSync(bin)
    const script = path.join(dir, 'argv.js')
    fs.writeFileSync(script, 'console.log(JSON.stringify(process.argv.slice(2)))\n')
    const node = process.execPath.replace(/\\/g, '/')
    for (const name of ['claude', 'agy']) {
      fs.writeFileSync(path.join(bin, name), `#!/bin/sh\nexec "${node}" "${script.replace(/\\/g, '/')}" "$@"\n`)
    }
  })
  afterAll(() => {
    if (dir) fs.rmSync(dir, { recursive: true, force: true })
  })

  /** `command` in a non-login Git Bash with the fakes first on PATH and only `tabEnv`'s conversion switches. */
  function argvOf(command: string, tabEnv: Record<string, string>): string[] {
    const env: NodeJS.ProcessEnv = {}
    for (const [k, v] of Object.entries(process.env)) {
      if (/^(path|msys_no_pathconv|msys2_arg_conv_excl)$/i.test(k)) continue
      env[k] = v
    }
    env.PATH = `${bin};${process.env.PATH ?? process.env.Path ?? ''}`
    Object.assign(env, tabEnv)
    const out = execFileSync(GIT_BASH, ['-c', command], { env, encoding: 'utf8', timeout: 30_000 })
    return JSON.parse(out.trim().split('\n').pop()!)
  }

  it('without the dispatch env both prompts are rewritten into a path (the BUG-240 root cause)', () => {
    expect(argvOf(claudeCommand, {})[0]).toMatch(/^[A-Za-z]:\/.*\/ct-exec T0995$/)
    expect(argvOf(agyCommand, {}).at(-1)).toMatch(/^[A-Za-z]:\/.*\/ct-exec T0995$/)
  })

  it('with controlTowerDispatchEnv they arrive unchanged', () => {
    expect(argvOf(claudeCommand, controlTowerDispatchEnv())).toEqual(['/ct-exec T0995'])
    expect(argvOf(agyCommand, controlTowerDispatchEnv())).toEqual(['--settings', '{"trustedWorkspaces":["C:/work/repo"]}', '-i', '/ct-exec T0995'])
  })
})
