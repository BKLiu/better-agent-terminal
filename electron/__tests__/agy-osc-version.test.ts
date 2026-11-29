// @vitest-environment node
/**
 * PLAN-071 P2 / T0988 (BAT ↔ CT contract H-5): `createAgyOscVersionCheck` — `agy --version` >= 1.4.0 through
 * `execFile` (array args, no shell, 5 s), the binary from PATH (Windows: `agy.exe`) or an absolute path,
 * cached by path + mtime (only a parsed version), the probe env turns agy's updater off; never throws.
 */
import * as path from 'path'
import { describe, expect, it } from 'vitest'
import { AGY_PROBE_ENV, AGY_VERSION_TIMEOUT_MS, createAgyOscVersionCheck, resolveAgyBinary, type AgyExecFileLike } from '../agy-osc-version'

const W = path.win32
const P = path.posix

function fakeExec(outputs: Record<string, string | Error>) {
  const calls: Array<{ file: string; args: string[]; timeout: number; env: NodeJS.ProcessEnv }> = []
  const exec: AgyExecFileLike = (file, args, options, callback) => {
    calls.push({ file, args, timeout: options.timeout, env: options.env })
    const out = outputs[file]
    if (out instanceof Error || out === undefined) callback(out ?? new Error('ENOENT'), '', '')
    else callback(null, out, '')
    return undefined
  }
  return { exec, calls }
}

describe('resolveAgyBinary', () => {
  it('Windows: the first PATH directory with agy.exe; an absolute .exe as it is; anything else unknown', () => {
    const files = new Set([W.join('C:\\b', 'agy.exe'), 'C:\\tools\\agy.exe', 'C:\\tools\\agy.cmd'])
    const deps = { platform: 'win32' as const, env: { Path: 'C:\\a;C:\\b' }, isFile: (p: string) => files.has(p) }
    expect(resolveAgyBinary('agy --mode plan', deps)).toEqual({ path: W.join('C:\\b', 'agy.exe') })
    expect(resolveAgyBinary('C:\\tools\\agy.exe', deps)).toEqual({ path: 'C:\\tools\\agy.exe' })
    expect(resolveAgyBinary('C:\\tools\\agy.cmd', deps)).toMatchObject({ reason: 'custom CLI is not an .exe' })
    expect(resolveAgyBinary('gemini', deps)).toMatchObject({ reason: expect.stringContaining('is not agy on PATH') })
    expect(resolveAgyBinary('agy', { ...deps, env: { Path: 'C:\\a' } })).toEqual({ reason: 'agy not on PATH' })
  })

  it('POSIX: agy on PATH', () => {
    const deps = { platform: 'linux' as const, env: { PATH: '/x:/home/u/.local/bin' }, isFile: (p: string) => p === P.join('/home/u/.local/bin', 'agy') }
    expect(resolveAgyBinary('agy', deps)).toEqual({ path: '/home/u/.local/bin/agy' })
  })
})

describe('createAgyOscVersionCheck', () => {
  const bin = '/home/u/.local/bin/agy'
  const base = { platform: 'linux' as const, env: { PATH: '/home/u/.local/bin' }, isFile: (p: string) => p === bin }

  it('>= 1.4.0 → true; the probe: --version, 5 s, AGY_CLI_DISABLE_AUTO_UPDATE; cached by path + mtime', async () => {
    const lines: string[] = []
    let mtime = 1
    const { exec, calls } = fakeExec({ [bin]: '1.5.20\n' })
    const check = createAgyOscVersionCheck({ ...base, mtimeMs: () => mtime, execFile: exec, logger: { log: m => lines.push(m) } })
    expect(await check('agy')).toBe(true)
    expect(await check('agy')).toBe(true)
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ file: bin, args: ['--version'], timeout: AGY_VERSION_TIMEOUT_MS })
    expect(calls[0].env.AGY_CLI_DISABLE_AUTO_UPDATE).toBe(AGY_PROBE_ENV.AGY_CLI_DISABLE_AUTO_UPDATE)
    expect(lines).toEqual([`[agy-version] path=${bin} version=1.5.20 (probed)`, `[agy-version] path=${bin} version=1.5.20 (cached)`])
    mtime = 2 // an in-place upgrade
    await check('agy')
    expect(calls).toHaveLength(2)
  })

  it('older / no version / a failing probe / not on PATH → false, never throws; a failure is probed again', async () => {
    expect(await createAgyOscVersionCheck({ ...base, mtimeMs: () => 1, execFile: fakeExec({ [bin]: '1.3.9' }).exec })('agy')).toBe(false)
    expect(await createAgyOscVersionCheck({ ...base, mtimeMs: () => 1, execFile: fakeExec({ [bin]: 'garbage' }).exec })('agy')).toBe(false)
    const failing = fakeExec({ [bin]: new Error('boom') })
    const check = createAgyOscVersionCheck({ ...base, mtimeMs: () => 1, execFile: failing.exec })
    expect(await check('agy')).toBe(false)
    expect(await check('agy')).toBe(false)
    expect(failing.calls).toHaveLength(2)
    const throwing: AgyExecFileLike = () => { throw new Error('EFTYPE') }
    expect(await createAgyOscVersionCheck({ ...base, mtimeMs: () => 1, execFile: throwing })('agy')).toBe(false)
    expect(await createAgyOscVersionCheck({ ...base, env: { PATH: '/nowhere' }, execFile: fakeExec({}).exec })('agy')).toBe(false)
  })
})
