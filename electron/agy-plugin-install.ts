/**
 * T1015 (U-112: B, D609): install the BAT agy plugin when — and only when — the user presses「安裝」/「更新」in the
 * Inbox hooks hint of a local agy tab. agy 1.5.20 cannot take hooks / MCP from its command line (T0985), so the
 * only way in is `agy plugin install <dir>`; BAT ships `plugins/bat-agy/` with the desktop installer
 * (`build.extraResources` → `<resources>/plugins/bat-agy`; dev: `<repo>/plugins/bat-agy`).
 *
 * 🔴 Rules (T1015 work order):
 * - only on the user's press: never automatically, never when a tab opens, never re-opens a tab, never touches
 *   other agy settings, never writes the workspace's `.agents/`
 * - `execFile(<agy>, ['plugin', 'install', <plugin dir>])`: array args, `shell: false`, 60 s timeout; the agy
 *   binary is found like the tab's `agy` (`resolveAgyBinary`, electron/agy-osc-version.ts: the first PATH
 *   directory holding `agy` — Windows `agy.exe` only, never a `.cmd` / `.bat`)
 * - one install at a time (a second press while one runs → `busy`)
 * - local main process only: the IPC is `ipcMain.handle` (not a helper channel, not proxied); a helper context
 *   is refused (`forbidden`) and a window bound to a remote profile is refused (`remote-window`)
 * - log: result, exit code, duration, plugin version — 🔴 never agy's output (it may hold account details)
 *
 * 🔴 No `electron` import (main.ts wires `ipcMain`, the window → profile check and the paths).
 */
import { execFile } from 'child_process'
import * as fs from 'fs'
import * as pathModule from 'path'
import type { AgyPluginInstallFailure, AgyPluginInstallResult } from '../src/types/agy-plugin-install'
import { redactTerminalSecrets } from '../src/lib/terminal-output-redaction'
import { AGY_PROBE_ENV, resolveAgyBinary } from './agy-osc-version'

export const AGY_PLUGIN_INSTALL_TIMEOUT_MS = 60_000
/** The plugin's directory name (= its `plugin.json` name), under `<resources>/plugins` and `<repo>/plugins`. */
export const AGY_PLUGIN_DIR_NAME = 'bat-agy'
/** `detail`: at most this many characters of agy's last message line. */
export const AGY_PLUGIN_DETAIL_MAX_CHARS = 200

export type AgyPluginExecFileLike = (
  file: string,
  args: string[],
  options: { timeout: number; windowsHide: boolean; encoding: 'utf8'; env: NodeJS.ProcessEnv; shell: false; maxBuffer: number },
  callback: (error: (Error & { code?: unknown; killed?: boolean; signal?: unknown }) | null, stdout: string, stderr: string) => void,
) => unknown

/** Where the bundled plugin is: packaged `<resourcesPath>/plugins/bat-agy`, dev `<appRoot>/plugins/bat-agy`. */
export function bundledAgyPluginDir(opts: { isPackaged: boolean; resourcesPath: string; appRoot: string }): string {
  return opts.isPackaged
    ? pathModule.join(opts.resourcesPath, 'plugins', AGY_PLUGIN_DIR_NAME)
    : pathModule.join(opts.appRoot, 'plugins', AGY_PLUGIN_DIR_NAME)
}

/** The `version` of a plugin directory's `plugin.json`, or null (missing / unreadable / not a string). */
export function readAgyPluginVersion(dir: string, readFile: (p: string) => string = (p) => fs.readFileSync(p, 'utf8')): string | null {
  try {
    const parsed = JSON.parse(readFile(pathModule.join(dir, 'plugin.json'))) as { version?: unknown }
    return typeof parsed.version === 'string' && parsed.version.trim() !== '' ? parsed.version.trim() : null
  } catch {
    return null
  }
}

const CONTROL_CHARS = /\u001b\[[0-?]*[ -/]*[@-~]|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)|[\u0000-\u0008\u000b-\u001f\u007f]/g

/** One line for the user from agy's output: the last non-empty stderr line (else stdout), cleaned, masked, cut. */
export function agyPluginInstallDetail(stdout: string, stderr: string): string | undefined {
  const lastLine = (text: string) => text.replace(CONTROL_CHARS, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).pop()
  const line = lastLine(stderr ?? '') ?? lastLine(stdout ?? '')
  if (!line) return undefined
  const masked = redactTerminalSecrets(line).text
  return masked.length > AGY_PLUGIN_DETAIL_MAX_CHARS ? `${masked.slice(0, AGY_PLUGIN_DETAIL_MAX_CHARS - 1)}…` : masked
}

export interface AgyPluginInstallerDeps {
  /** The bundled plugin directory (`bundledAgyPluginDir`). */
  pluginDir(): string
  platform?: NodeJS.Platform
  env?: NodeJS.ProcessEnv
  isFile?(p: string): boolean
  isDirectory?(p: string): boolean
  readFile?(p: string): string
  execFile?: AgyPluginExecFileLike
  now?(): number
  logger?: { log(message: string): void }
}

export interface AgyPluginInstaller {
  /** Run `agy plugin install <bundled plugin>` once. Never throws, never rejects. */
  install(): Promise<AgyPluginInstallResult>
  /** True while an install runs. */
  isRunning(): boolean
}

export function createAgyPluginInstaller(deps: AgyPluginInstallerDeps): AgyPluginInstaller {
  const platform = deps.platform ?? process.platform
  const env = deps.env ?? process.env
  const isFile = deps.isFile ?? ((p: string) => {
    try { return fs.statSync(p).isFile() } catch { return false }
  })
  const isDirectory = deps.isDirectory ?? ((p: string) => {
    try { return fs.statSync(p).isDirectory() } catch { return false }
  })
  const run: AgyPluginExecFileLike = deps.execFile ?? (execFile as unknown as AgyPluginExecFileLike)
  const now = deps.now ?? (() => Date.now())
  const log = (message: string) => deps.logger?.log(message)
  let running = false

  const finish = (result: AgyPluginInstallResult, startedAt: number, pluginVersion: string | null): AgyPluginInstallResult => {
    const exit = !result.ok && typeof result.exitCode === 'number' ? String(result.exitCode) : result.ok ? '0' : '-'
    // 🔴 result, exit code, duration, plugin version only — never agy's output, never the detail line
    log(`[agy-plugin] install result=${result.ok ? 'ok' : result.reason} exit=${exit} ms=${Math.max(0, now() - startedAt)} plugin=${pluginVersion ?? 'unknown'}`)
    return result
  }

  const fail = (reason: AgyPluginInstallFailure, extra: { exitCode?: number | null; detail?: string } = {}, pluginVersion: string | null = null): AgyPluginInstallResult =>
    ({ ok: false, reason, ...extra, pluginVersion })

  return {
    isRunning: () => running,
    async install(): Promise<AgyPluginInstallResult> {
      if (running) {
        log('[agy-plugin] install result=busy exit=- ms=0 plugin=-')
        return { ok: false, reason: 'busy' }
      }
      running = true
      const startedAt = now()
      let pluginVersion: string | null = null
      try {
        const dir = deps.pluginDir()
        if (!isDirectory(dir) || !isFile(pathModule.join(dir, 'plugin.json'))) return finish(fail('plugin-missing'), startedAt, null)
        pluginVersion = readAgyPluginVersion(dir, deps.readFile)
        const resolved = resolveAgyBinary('agy', { platform, env, isFile })
        if ('reason' in resolved) return finish(fail('agy-not-found', {}, pluginVersion), startedAt, pluginVersion)
        const result = await new Promise<AgyPluginInstallResult>(resolve => {
          try {
            run(
              resolved.path,
              ['plugin', 'install', dir],
              { timeout: AGY_PLUGIN_INSTALL_TIMEOUT_MS, windowsHide: true, encoding: 'utf8', env: { ...env, ...AGY_PROBE_ENV }, shell: false, maxBuffer: 1024 * 1024 },
              (error, stdout, stderr) => {
                if (!error) return resolve({ ok: true, pluginVersion })
                const detail = agyPluginInstallDetail(String(stdout ?? ''), String(stderr ?? ''))
                const withDetail = detail ? { detail } : {}
                if (typeof error.code === 'number') return resolve(fail('exit', { exitCode: error.code, ...withDetail }, pluginVersion))
                if (error.killed) return resolve(fail('timeout', { exitCode: null, ...withDetail }, pluginVersion))
                resolve(fail('spawn-failed', { exitCode: null }, pluginVersion))
              },
            )
          } catch {
            resolve(fail('spawn-failed', { exitCode: null }, pluginVersion)) // a synchronous spawn failure (EFTYPE, EINVAL)
          }
        })
        return finish(result, startedAt, pluginVersion)
      } catch {
        return finish(fail('spawn-failed', { exitCode: null }, pluginVersion), startedAt, pluginVersion)
      } finally {
        running = false
      }
    },
  }
}

/** What `handleAgyPluginInstall` needs to know about the asking window. */
export interface AgyPluginInstallRequestContext {
  /** Present when the request came over a helper connection: 🔴 always refused. */
  helper?: unknown
  /** True only for a window not bound to a remote profile (resolved by main; unresolved → false). */
  senderIsLocal: boolean
}

/**
 * The `agy-plugin:install` handler body: refuse a helper (`forbidden`) and a remote-profile window
 * (`remote-window`), otherwise install. Never throws.
 */
export async function handleAgyPluginInstall(
  ctx: AgyPluginInstallRequestContext,
  installer: AgyPluginInstaller,
  logger?: { log(message: string): void },
): Promise<AgyPluginInstallResult> {
  if (ctx.helper) {
    logger?.log('[agy-plugin] install refused (helper)')
    return { ok: false, reason: 'forbidden' }
  }
  if (!ctx.senderIsLocal) {
    logger?.log('[agy-plugin] install refused (remote-window)')
    return { ok: false, reason: 'remote-window' }
  }
  return installer.install()
}
