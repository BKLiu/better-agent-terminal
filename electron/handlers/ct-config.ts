/**
 * T0701 (D184): `ct:read-config-sources`, registered by both Electron main and the headless
 * bat-server (see ./types.ts). Reads the Control Tower config layers that live in the home
 * directory of the host that answers the call:
 *   - local window → this machine
 *   - remote-profile window → proxied to its bat-server → the remote user's home
 *     (a bat-server without this handler answers `No handler for channel`; the panel then says
 *     the layers cannot be read and never substitutes this machine's files)
 *
 * `ct:read-config-sources` is read-only, fixed paths under `homeDir` only: the call takes no
 * argument, so it cannot be pointed anywhere else. It writes nothing and logs only read failures.
 *
 * BUG-264 / T1070: the global layer follows the answering host's `CLAUDE_CONFIG_DIR` (CT ≥ 6.0.0-beta.1,
 * `${CLAUDE_CONFIG_DIR:-~/.claude}/control-tower-data/config.yaml`, then the legacy
 * `${CLAUDE_CONFIG_DIR:-~/.claude}/control-tower-config.yaml`), through `resolveClaudeConfigDir`.
 *
 * PLAN-073 W1 / T1070: `ct:update-config` (`updateCtConfig`, bottom of this file) is the one write: one
 * key of the project `_ct-workorders/_tower-config.yaml` or of the global file, line by line
 * (`editTowerConfigText`, src/lib/ct-config-edit.ts), after a hash check, written atomically. It is
 * the authoritative value check (rules from this host's installed `tower-config.md`). Never in
 * HELPER_CHANNEL_ROLES; a helper caller gets NOT_ALLOWED. Logs never carry a value, file content
 * or a full path. The only caller is the overview's edit dialog (PLAN-073 W2 / T1071,
 * src/components/TowerConfigEditDialog.tsx); BAT only writes the file and never tells a running Tower.
 *
 * T0710 (3-2): when no manual install has `tower-config.md`, the default layer reads the CT
 * plugin's copy (Claude `ct@*` plugin, then Codex, newest version first; the path shows
 * `plugins/cache/<marketplace>/ct/<version>`). The locations are `ctPluginTowerConfigCandidates`
 * (electron/ct-install-detect.ts), from this host's `CLAUDE_CONFIG_DIR` / `CLAUDE_CODE_PLUGIN_CACHE_DIR`
 * / `CODEX_HOME`. BUG-191 / T0760: with `CLAUDE_CODE_PLUGIN_CACHE_DIR` the whole Claude plugins dir
 * (`installed_plugins.json` included) is there — `resolveClaudePluginsDir` (electron/claude-config-dir.ts).
 *
 * T0711: the answer also carries `installs` (`detectCtInstalls`, same module): whether Claude /
 * Codex each have a zip install, the plugin, or both, with versions. Optional field; the other
 * fields are unchanged.
 *
 * PLAN-071 P3 / T0992 (H-9): the default layer's last manual candidate is agy's CT
 * (`~/.gemini/config/skills/control-tower`), and `installs.antigravity` = its manual install.
 *
 * 🔴 No `electron` import here (headless-electron-free guard).
 */
import { createHash, randomBytes } from 'crypto'
import * as fs from 'fs/promises'
import * as path from 'path'
import { logger } from '../logger'
import { antigravitySkillsDir, claudeConfigDir, codexHomeDir, ctPluginTowerConfigCandidates, detectCtInstalls, type CtInstallHost, type EnvLike } from '../ct-install-detect'
import type {
  CtConfigSourceFile,
  CtConfigSources,
  CtConfigUpdateErrorCode,
  CtConfigUpdateRequest,
  CtConfigUpdateResult,
} from '../../src/types/ct-config-sources'
import {
  basicConfigValueProblem,
  checkConfigValue,
  editTowerConfigText,
  isWritableConfigKey,
  parseConfigValueRules,
  type ConfigValueRules,
} from '../../src/lib/ct-config-edit'
import type { HandlerContext, HandlerRegistrar, HostPathGuard } from './types'

export const CT_CONFIG_SOURCES_CHANNEL = 'ct:read-config-sources'

/** Same cap as `fs:readFile`. */
const MAX_CT_CONFIG_FILE_BYTES = 512 * 1024

/**
 * Lookup order per layer (CT `tower-config.md` § 三層設定架構: the new global path wins).
 * Defaults: the manual installs only; T0710 adds `<CODEX_HOME>/skills/…` when `CODEX_HOME` is set
 * elsewhere, and `readCtConfigSources` appends the plugin copies after these.
 * BUG-178 / T0730: the Claude manual install is `<CLAUDE_CONFIG_DIR>/skills/control-tower` (the
 * directory claude loads user skills from; `<home>/.claude` when unset), the same rule as
 * `detectCtInstalls`. BUG-264 / T1070: the global layer is under the same config dir — CT ≥ 6.0.0-beta.1
 * moved `control-tower-data` with `CLAUDE_CONFIG_DIR` (T0730's "stays under <home>/.claude" was outdated).
 */
/** BUG-264 / T1070: Layer 2, new path first, then the legacy one; both under `resolveClaudeConfigDir`. */
export function ctGlobalConfigPaths(homeDir: string, env: EnvLike = {}): string[] {
  const dir = claudeConfigDir({ homeDir, env })
  return [path.join(dir, 'control-tower-data', 'config.yaml'), path.join(dir, 'control-tower-config.yaml')]
}

export function ctConfigCandidates(homeDir: string, env: EnvLike = {}): { global: string[]; defaults: string[] } {
  const manualCodex = path.join(homeDir, '.codex', 'skills', 'control-tower', 'references', 'tower-config.md')
  const envCodex = path.join(codexHomeDir({ homeDir, env }), 'skills', 'control-tower', 'references', 'tower-config.md')
  return {
    global: ctGlobalConfigPaths(homeDir, env),
    defaults: [
      path.join(claudeConfigDir({ homeDir, env }), 'skills', 'control-tower', 'references', 'tower-config.md'),
      manualCodex,
      ...(envCodex !== manualCodex ? [envCodex] : []),
      // PLAN-071 P3 / T0992 (H-9 (a)): a host with only agy's CT (`~/.gemini/config/skills`) — last
      path.join(antigravitySkillsDir(homeDir), 'control-tower', 'references', 'tower-config.md'),
    ],
  }
}

/** The first candidate that exists. A missing file moves on; any other failure stops there. */
export async function readFirstExisting(candidates: readonly string[]): Promise<CtConfigSourceFile> {
  for (const candidate of candidates) {
    let size: number
    try {
      size = (await fs.stat(candidate)).size
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') continue
      return readError(candidate, err)
    }
    if (size > MAX_CT_CONFIG_FILE_BYTES) return { status: 'error', path: candidate, error: 'File too large' }
    try {
      return { status: 'found', path: candidate, content: await fs.readFile(candidate, 'utf-8') }
    } catch (err) {
      return readError(candidate, err)
    }
  }
  return { status: 'missing', tried: [...candidates] }
}

function readError(candidate: string, err: unknown): CtConfigSourceFile {
  const error = err instanceof Error ? err.message : String(err)
  logger.warn(`[ct-config] read failed: ${candidate}: ${error}`)
  return { status: 'error', path: candidate, error }
}

/**
 * `env` = the answering host's env (`CODEX_HOME`, `CLAUDE_CONFIG_DIR`, `CLAUDE_CODE_PLUGIN_CACHE_DIR`);
 * empty (tests) = the defaults under `homeDir`.
 */
export async function readCtConfigSources(homeDir: string, env: EnvLike = {}): Promise<CtConfigSources> {
  const candidates = ctConfigCandidates(homeDir, env)
  const host: CtInstallHost = { homeDir, env }
  const [global, defaults, installs] = await Promise.all([
    readFirstExisting(candidates.global),
    readDefaults(candidates.defaults, host),
    detectCtInstalls(host),
  ])
  return { homeDir, global, defaults, installs }
}

/** T0710 (3-2): a manual install wins (it is what runs); only when none exists, the plugin copies. */
async function readDefaults(manual: string[], host: CtInstallHost): Promise<CtConfigSourceFile> {
  const fromManual = await readFirstExisting(manual)
  if (fromManual.status !== 'missing') return fromManual
  const plugin = await ctPluginTowerConfigCandidates(host)
  if (plugin.length === 0) return fromManual
  const fromPlugin = await readFirstExisting(plugin)
  return fromPlugin.status === 'missing' ? fromManual : fromPlugin
}

// ─── PLAN-073 W1 / T1070: ct:update-config ───────────────────────────────────

export const CT_CONFIG_UPDATE_CHANNEL = 'ct:update-config'

/** Windows rename retries when another program has the file open (`EPERM` / `EBUSY`). */
export const CT_CONFIG_RENAME_RETRY_DELAYS_MS: readonly number[] = [50, 150, 400]

const SHA256_HEX_RE = /^[0-9a-f]{64}$/

export interface CtConfigUpdateDeps {
  homeDir: string
  env?: EnvLike
  /** Project layer: the host's workspace allowlist. Absent ⇒ every project write is refused. */
  pathGuard?: HostPathGuard
  /** Tests: replace `fs.rename` / the retry delays. */
  rename?: (from: string, to: string) => Promise<void>
  retryDelaysMs?: readonly number[]
}

type GlobalTarget = 'new' | 'legacy' | 'created'

function fail(code: CtConfigUpdateErrorCode, message: string): CtConfigUpdateResult {
  return { ok: false, code, message }
}

function errnoCode(err: unknown): string | undefined {
  return (err as NodeJS.ErrnoException | null)?.code
}

async function exists(file: string): Promise<boolean> {
  try {
    await fs.stat(file)
    return true
  } catch (err) {
    if (errnoCode(err) === 'ENOENT') return false
    throw err
  }
}

/** Global write target: the new path when it exists; else the legacy one when it exists (CT reads it then); else create the new one. */
async function resolveGlobalTarget(homeDir: string, env: EnvLike): Promise<{ file: string; target: GlobalTarget }> {
  const [current, legacy] = ctGlobalConfigPaths(homeDir, env)
  if (await exists(current)) return { file: current, target: 'new' }
  if (await exists(legacy)) return { file: legacy, target: 'legacy' }
  return { file: current, target: 'created' }
}

/** The file text, or `null` when it does not exist. */
async function readConfigText(file: string): Promise<string | null> {
  let stat
  try {
    stat = await fs.stat(file)
  } catch (err) {
    if (errnoCode(err) === 'ENOENT') return null
    throw err
  }
  if (!stat.isFile()) throw new Error('not a file')
  if (stat.size > MAX_CT_CONFIG_FILE_BYTES) throw new Error('File too large')
  return fs.readFile(file, 'utf-8')
}

export function configTextSha256(content: string): string {
  return createHash('sha256').update(content, 'utf8').digest('hex')
}

async function renameWithRetry(from: string, to: string, deps: CtConfigUpdateDeps): Promise<void> {
  const rename = deps.rename ?? ((a: string, b: string) => fs.rename(a, b))
  const delays = deps.retryDelaysMs ?? CT_CONFIG_RENAME_RETRY_DELAYS_MS
  for (let attempt = 0; ; attempt++) {
    try {
      await rename(from, to)
      return
    } catch (err) {
      const code = errnoCode(err)
      if ((code !== 'EPERM' && code !== 'EBUSY') || attempt >= delays.length) throw err
      await new Promise(resolve => setTimeout(resolve, delays[attempt]))
    }
  }
}

/**
 * Same directory temp file → `rename` over the target (never an in-place overwrite). POSIX: the
 * temp file gets the original file's mode first. Any failure removes the temp file.
 */
async function writeConfigAtomic(file: string, text: string, deps: CtConfigUpdateDeps): Promise<void> {
  let mode: number | undefined
  try {
    mode = (await fs.stat(file)).mode & 0o777
  } catch {
    mode = undefined
  }
  const tmp = `${file}.bat-tmp-${randomBytes(6).toString('hex')}`
  try {
    await fs.writeFile(tmp, text, { encoding: 'utf8', flag: 'wx' })
    if (mode !== undefined && process.platform !== 'win32') await fs.chmod(tmp, mode)
    await renameWithRetry(tmp, file, deps)
  } catch (err) {
    await fs.rm(tmp, { force: true }).catch(() => undefined)
    throw err
  }
}

/** The installed CT's value rules on this host (`null` = CT not installed / table not found). */
async function readValueRules(homeDir: string, env: EnvLike): Promise<ConfigValueRules | null> {
  const defaults = await readDefaults(ctConfigCandidates(homeDir, env).defaults, { homeDir, env })
  return defaults.status === 'found' ? parseConfigValueRules(defaults.content) : null
}

/**
 * One key of one layer. Order: caller (a helper is never allowed) → request shape → the file
 * (project: `<workspaceFolder>/_ct-workorders/_tower-config.yaml`, only inside the host's workspaces
 * and only when `_ct-workorders/` exists; global: `resolveGlobalTarget`) → hash → value rules →
 * line edit + re-parse check → atomic write. Adding a key needs it in the installed CT's table.
 */
export async function updateCtConfig(ctx: HandlerContext, request: unknown, deps: CtConfigUpdateDeps): Promise<CtConfigUpdateResult> {
  const req = (request && typeof request === 'object' ? request : {}) as Partial<CtConfigUpdateRequest>
  const layer = req.layer === 'project' || req.layer === 'global' ? req.layer : null
  const op = req.op === 'set' || req.op === 'remove' ? req.op : null
  const keyOk = isWritableConfigKey(req.key)
  let target: GlobalTarget | null = null
  const finish = (result: CtConfigUpdateResult): CtConfigUpdateResult => {
    const outcome = result.ok ? 'ok' : result.code
    logger.log(`[ct-config] update layer=${layer ?? '?'} key=${keyOk ? req.key : '?'} op=${op ?? '?'} result=${outcome}${target ? ` target=${target}` : ''}`)
    return result
  }

  if (ctx.helper) return finish(fail('NOT_ALLOWED', 'not available to helper callers'))
  if (!layer || !op || !keyOk) return finish(fail('NOT_ALLOWED', 'invalid request'))
  const key = req.key as string
  const expectedHash = req.expectedHash
  if (expectedHash !== null && !(typeof expectedHash === 'string' && SHA256_HEX_RE.test(expectedHash))) {
    return finish(fail('NOT_ALLOWED', 'invalid expectedHash'))
  }
  if (op === 'set') {
    const problem = basicConfigValueProblem(req.value)
    if (problem) return finish(fail('INVALID_VALUE', problem))
  }
  const env = deps.env ?? process.env

  let file: string
  try {
    if (layer === 'project') {
      const folder = req.workspaceFolder
      if (typeof folder !== 'string' || !folder || !path.isAbsolute(folder)) return finish(fail('NOT_ALLOWED', 'invalid workspace folder'))
      const dir = path.join(folder, '_ct-workorders')
      file = path.join(dir, '_tower-config.yaml')
      const guard = deps.pathGuard
      if (!guard || !guard.isPathAllowed(folder) || !guard.isPathAllowed(file)) return finish(fail('NOT_ALLOWED', 'path not allowed'))
      let isDir = false
      try {
        isDir = (await fs.stat(dir)).isDirectory()
      } catch (err) {
        if (errnoCode(err) !== 'ENOENT') throw err
      }
      if (!isDir) return finish(fail('NOT_ALLOWED', '_ct-workorders not found'))
    } else {
      const resolved = await resolveGlobalTarget(deps.homeDir, env)
      file = resolved.file
      target = resolved.target
    }
  } catch (err) {
    return finish(fail('IO_ERROR', err instanceof Error ? err.message : String(err)))
  }

  let current: string | null
  try {
    current = await readConfigText(file)
  } catch (err) {
    return finish(fail('IO_ERROR', errnoCode(err) ?? (err instanceof Error ? err.message : 'read failed')))
  }
  const currentHash = current === null ? null : configTextSha256(current)
  if (currentHash !== expectedHash) return finish(fail('CONFLICT', 'the file changed since it was read'))

  let rules: ConfigValueRules | null
  try {
    rules = await readValueRules(deps.homeDir, env)
  } catch {
    rules = null
  }
  if (op === 'set') {
    const check = checkConfigValue(rules, key, req.value)
    if (!check.ok) return finish(fail('INVALID_VALUE', check.problem))
  }
  const edit = editTowerConfigText(current ?? '', { key, op, value: req.value, allowAdd: rules?.rules.has(key) ?? false })
  if (!edit.ok) return finish(fail(edit.code, edit.message))

  try {
    if (current === null) await fs.mkdir(path.dirname(file), { recursive: true })
    await writeConfigAtomic(file, edit.text, deps)
  } catch (err) {
    return finish(fail('IO_ERROR', errnoCode(err) ?? 'write failed'))
  }
  return finish({ ok: true, layer, created: current === null })
}

export function registerCtConfigHandlers(
  register: HandlerRegistrar,
  deps: { homeDir: string; env?: EnvLike; pathGuard?: HostPathGuard },
): void {
  register(CT_CONFIG_SOURCES_CHANNEL, () => readCtConfigSources(deps.homeDir, deps.env ?? process.env))
  // PLAN-073 W1 / T1070 — `deps.pathGuard`: Electron = the window-registry allowlist, headless = SyncedWorkspaceRoots
  register(CT_CONFIG_UPDATE_CHANNEL, (ctx, request: unknown) => updateCtConfig(ctx, request, {
    homeDir: deps.homeDir,
    env: deps.env,
    pathGuard: deps.pathGuard,
  }))
}
