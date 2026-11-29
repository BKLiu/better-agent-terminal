/**
 * PLAN-071 P2 / T0988 (BAT ↔ CT contract H-5, T0987): whether the Antigravity CLI (`agy`) a tab launches
 * writes OSC 7501 (`>= 1.4.0`, `AGY_OSC_MIN_VERSION`, src/lib/codex-terminal-state.ts). Then the tab is
 * `blockedDetection: osc` from its launch, so `agentStarted` reads `false` until its first `app=antigravity`
 * sequence and `--wait-started` can answer `started` / `unconfirmed`; otherwise it stays `none` (`started:
 * unknown`, 🔴 never `unconfirmed`) until a sequence is actually seen.
 *
 * Same pattern as `createCodexOscVersionCheck` (electron/codex-osc-version.ts): the launch command's first
 * word — `agy` = the first PATH directory holding one (Windows: `agy.exe`, the official install; anything
 * else there is not run), or an absolute path (a custom CLI; Windows: an `.exe` only) — probed with
 * `agy --version` through `execFile` (array args, no shell), timeout 5 s, cached by path + mtime (an
 * in-place upgrade is probed again; only a parsed version is cached). The probe's env is this process's
 * plus `AGY_CLI_DISABLE_AUTO_UPDATE=true` (agy starts its background updater on any run, T0987). One log
 * line per check: `[agy-version] path=<…> version=<x.y.z|unknown> (cached|probed)`.
 *
 * Runs on the host that runs the PTY (Electron main / headless bat-server). 🔴 No `electron` import.
 */
import { execFile } from 'child_process'
import * as fs from 'fs'
import * as pathModule from 'path'
import { agyVersionOf, agyVersionWritesOsc } from '../src/lib/codex-terminal-state'

export const AGY_VERSION_TIMEOUT_MS = 5_000

/** What agy's updater reads to stay off for the probe (T0987 / CT D953). */
export const AGY_PROBE_ENV: Readonly<Record<string, string>> = { AGY_CLI_DISABLE_AUTO_UPDATE: 'true' }

export type AgyExecFileLike = (
  file: string,
  args: string[],
  options: { timeout: number; windowsHide: boolean; encoding: 'utf8'; env: NodeJS.ProcessEnv },
  callback: (error: Error | null, stdout: string, stderr: string) => void,
) => unknown

export interface AgyOscVersionDeps {
  platform?: NodeJS.Platform
  env?: NodeJS.ProcessEnv
  /** True for an existing regular file. */
  isFile?(p: string): boolean
  /** The file's mtime (ms), or null. */
  mtimeMs?(p: string): number | null
  execFile?: AgyExecFileLike
  logger?: { log(message: string): void }
}

function pathValue(env: NodeJS.ProcessEnv, platform: NodeJS.Platform): string {
  if (platform !== 'win32') return env.PATH ?? ''
  const key = Object.keys(env).find(k => k.toLowerCase() === 'path')
  return key ? env[key] ?? '' : ''
}

/** The binary `baseCommand` (e.g. `agy --mode plan`) runs, or why it is not known. */
export function resolveAgyBinary(
  baseCommand: string,
  deps: Required<Pick<AgyOscVersionDeps, 'platform' | 'env' | 'isFile'>>,
): { path: string } | { reason: string } {
  const word = baseCommand.trim().split(/\s+/)[0] ?? ''
  const p = deps.platform === 'win32' ? pathModule.win32 : pathModule.posix
  if (word !== 'agy' && word !== 'agy.exe') {
    if (!word || !p.isAbsolute(word)) return { reason: `launch command ${word ? `'${word}'` : '(empty)'} is not agy on PATH` }
    if (!deps.isFile(word)) return { reason: 'custom CLI not found' }
    if (deps.platform === 'win32' && !/\.exe$/i.test(word)) return { reason: 'custom CLI is not an .exe' }
    return { path: word }
  }
  const delimiter = deps.platform === 'win32' ? ';' : ':'
  const name = deps.platform === 'win32' ? 'agy.exe' : 'agy'
  for (const raw of pathValue(deps.env, deps.platform).split(delimiter)) {
    const dir = raw.trim().replace(/^"(.*)"$/, '$1')
    if (!dir) continue
    const candidate = p.join(dir, name)
    if (deps.isFile(candidate)) return { path: candidate }
  }
  return { reason: 'agy not on PATH' }
}

/**
 * `(baseCommand) => Promise<version | null>`: the `x.y.z[-pre]` of the agy `baseCommand` launches, null
 * when not known. One `[agy-version]` line per call. Never throws, never rejects.
 */
export function createAgyVersionReader(deps: AgyOscVersionDeps = {}): (baseCommand: string) => Promise<string | null> {
  const platform = deps.platform ?? process.platform
  const env = deps.env ?? process.env
  const isFile = deps.isFile ?? ((p: string) => {
    try { return fs.statSync(p).isFile() } catch { return false }
  })
  const mtimeMs = deps.mtimeMs ?? ((p: string) => {
    try { return fs.statSync(p).mtimeMs } catch { return null }
  })
  const run: AgyExecFileLike = deps.execFile ?? (execFile as unknown as AgyExecFileLike)
  const cache = new Map<string, string>()
  const log = (message: string) => deps.logger?.log(message)

  const probe = (bin: string): Promise<string | null> => new Promise(resolve => {
    try {
      run(bin, ['--version'], { timeout: AGY_VERSION_TIMEOUT_MS, windowsHide: true, encoding: 'utf8', env: { ...env, ...AGY_PROBE_ENV } }, (error, stdout, stderr) => {
        if (error) return resolve(null)
        resolve(agyVersionOf(`${stdout ?? ''}\n${stderr ?? ''}`))
      })
    } catch {
      resolve(null) // a synchronous spawn failure (EFTYPE, EINVAL)
    }
  })

  return async (baseCommand: string): Promise<string | null> => {
    try {
      const resolved = resolveAgyBinary(baseCommand, { platform, env, isFile })
      if ('reason' in resolved) {
        log(`[agy-version] path=- version=unknown (${resolved.reason})`)
        return null
      }
      const mtime = mtimeMs(resolved.path)
      const key = `${resolved.path}\0${mtime ?? '-'}`
      let version = mtime !== null ? cache.get(key) ?? null : null
      const how = version !== null ? 'cached' : 'probed'
      if (version === null) {
        version = await probe(resolved.path)
        if (version !== null && mtime !== null) cache.set(key, version)
      }
      log(`[agy-version] path=${resolved.path} version=${version ?? 'unknown'} (${how})`)
      return version
    } catch (error) {
      log(`[agy-version] path=- version=unknown (${error instanceof Error ? error.message : String(error)})`)
      return null
    }
  }
}

/**
 * `(baseCommand) => Promise<boolean>`: true when the agy it launches writes OSC 7501. Never throws, never
 * rejects.
 */
export function createAgyOscVersionCheck(deps: AgyOscVersionDeps = {}): (baseCommand: string) => Promise<boolean> {
  const readVersion = createAgyVersionReader(deps)
  return async (baseCommand: string): Promise<boolean> => {
    const version = await readVersion(baseCommand)
    return version !== null && agyVersionWritesOsc(version) === true
  }
}
