/**
 * PLAN-073 W1 / T1070: `ct:update-config` (electron/handlers/ct-config.ts) — one key of the project
 * or global Control Tower config, written by the host that answers. Every file lives in a temp
 * directory (the real home / project config are never touched).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import {
  CT_CONFIG_UPDATE_CHANNEL,
  configTextSha256,
  registerCtConfigHandlers,
  updateCtConfig,
  type CtConfigUpdateDeps,
} from '../handlers/ct-config'
import { logger } from '../logger'
import { createPathAllowlist } from '../path-guard'
import { PROXIED_CHANNELS } from '../remote/protocol'
import { HELPER_CHANNEL_ROLES } from '../remote/helper-capability'
import { PATH_ARG_SCHEMA } from '../remote/path-aware-channels'
import { configContentSha256 } from '../../src/lib/ct-config-edit'
import type { HandlerContext, HandlerRegistrar, SharedHandler } from '../handlers/types'
import type { CtConfigUpdateRequest } from '../../src/types/ct-config-sources'

/** Rows copied from CT 6.6.0 `tower-config.md` § 可用選項 (the full table is tested in src/lib/__tests__/ct-config-edit.test.ts). */
const TOWER_CONFIG_MD = [
  '# 塔台設定系統',
  '',
  '### 可用選項',
  '',
  '| 選項 | 有效值 | 預設 | 說明 |',
  '|------|--------|------|------|',
  '| `alignment-rounds` | `0` - `5` | `3` | 需求對齊最少提問輪數 |',
  '| `verbose` | `on` / `off` | `on` | 工單派發摘要的詳細程度 |',
  '| `auto-session` | `on` / `ask` / `off` / `yolo` | `ask` | 工單派發後自動開新 session 行為 |',
  '| `clear_threshold_pct` | `0`，或 `5` - `95`（整數，%） | `25` | context 門檻提醒的門檻 |',
  '| `auto_commit_format` | 字串模板 | `"chore: {description} ({scope})"` | 自主 commit 訊息格式 |',
  '| `methodology_delivery` | `none` / `<adapter id>` | `none` | 交付層的負責 adapter |',
  '',
  '### 方法論設定鍵（v6.0.0+）',
  '',
  '#### 值的驗證',
  '',
  '| 選項 | 接受 | 報錯（不修改） | 照存但警告 |',
  '|---|---|---|---|',
  '| `methodology` | `auto`、`none`、符合 `[a-z0-9-]+` 的 adapter id | x | x |',
  '',
  '- `auto`、`none`、`inherit` 是保留字，不會是 adapter id（[methodology-adapters.md](methodology-adapters.md) § 描述檔格式 › 欄位表 `id`）。',
  '',
].join('\n')

let root: string
let home: string
let workspace: string
let projectFile: string
let deps: CtConfigUpdateDeps
let logs: string[]
const LOCAL: HandlerContext = { windowId: 'w1' }

function write(file: string, content: string): string {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
  return file
}

function installCt(dir = path.join(home, '.claude')) {
  write(path.join(dir, 'skills', 'control-tower', 'references', 'tower-config.md'), TOWER_CONFIG_MD)
}

function hashOf(file: string): string | null {
  return fs.existsSync(file) ? configTextSha256(fs.readFileSync(file, 'utf-8')) : null
}

function project(file: string, over: Partial<CtConfigUpdateRequest>): CtConfigUpdateRequest {
  return { layer: 'project', workspaceFolder: workspace, key: 'verbose', op: 'set', value: 'off', expectedHash: hashOf(file), ...over }
}

function leftovers(dir: string): string[] {
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter(n => n.includes('.bat-tmp-')) : []
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-config-update-'))
  home = path.join(root, 'home')
  workspace = path.join(root, 'ws')
  projectFile = path.join(workspace, '_ct-workorders', '_tower-config.yaml')
  fs.mkdirSync(path.join(workspace, '_ct-workorders'), { recursive: true })
  fs.mkdirSync(home, { recursive: true })
  const allowlist = createPathAllowlist()
  allowlist.register(workspace)
  deps = { homeDir: home, env: {}, pathGuard: allowlist, retryDelaysMs: [1, 1, 1] }
  logs = []
  vi.spyOn(logger, 'log').mockImplementation((...args: unknown[]) => { logs.push(args.map(String).join(' ')) })
})

afterEach(() => {
  vi.restoreAllMocks()
  fs.rmSync(root, { recursive: true, force: true })
})

describe('registration and permissions', () => {
  it('is proxied, path-aware on workspaceFolder, never a helper channel', async () => {
    expect(PROXIED_CHANNELS.has(CT_CONFIG_UPDATE_CHANNEL)).toBe(true)
    expect(PATH_ARG_SCHEMA[CT_CONFIG_UPDATE_CHANNEL]).toEqual({ kind: 'object-fields', index: 0, fields: ['workspaceFolder'] })
    expect(Object.prototype.hasOwnProperty.call(HELPER_CHANNEL_ROLES, CT_CONFIG_UPDATE_CHANNEL)).toBe(false)
    const handlers = new Map<string, SharedHandler>()
    const register: HandlerRegistrar = (channel, handler) => { handlers.set(channel, handler) }
    registerCtConfigHandlers(register, { homeDir: home, env: {}, pathGuard: deps.pathGuard })
    installCt()
    write(projectFile, 'verbose: on\n')
    const result = await handlers.get(CT_CONFIG_UPDATE_CHANNEL)!(LOCAL, project(projectFile, {}))
    expect(result).toEqual({ ok: true, layer: 'project', created: false })
    expect(fs.readFileSync(projectFile, 'utf-8')).toBe('verbose: off\n')
  })

  it('a helper caller (any role) → NOT_ALLOWED, nothing written', async () => {
    installCt()
    write(projectFile, 'verbose: on\n')
    for (const role of ['tower', 'worker', 'restricted'] as const) {
      const ctx: HandlerContext = { windowId: null, helper: { terminalId: 't1', role } }
      expect(await updateCtConfig(ctx, project(projectFile, {}), deps)).toMatchObject({ ok: false, code: 'NOT_ALLOWED' })
    }
    expect(fs.readFileSync(projectFile, 'utf-8')).toBe('verbose: on\n')
  })

  it.each([
    ['not an object', null],
    ['unknown layer', { layer: 'default', key: 'verbose', op: 'set', value: 'on', expectedHash: null }],
    ['unknown op', { layer: 'global', key: 'verbose', op: 'reset', expectedHash: null }],
    ['control-tower key', { layer: 'global', key: 'control-tower', op: 'remove', expectedHash: null }],
    ['bad key', { layer: 'global', key: 'a.b', op: 'remove', expectedHash: null }],
    ['bad hash', { layer: 'global', key: 'verbose', op: 'set', value: 'on', expectedHash: 'abc' }],
    ['missing hash', { layer: 'global', key: 'verbose', op: 'set', value: 'on' }],
  ])('invalid request (%s) → NOT_ALLOWED', async (_name, request) => {
    expect(await updateCtConfig(LOCAL, request, deps)).toMatchObject({ ok: false, code: 'NOT_ALLOWED' })
  })
})

describe('project layer', () => {
  beforeEach(() => installCt())

  it('outside the host workspaces, a relative folder, or no path guard → NOT_ALLOWED', async () => {
    const other = path.join(root, 'other')
    write(path.join(other, '_ct-workorders', '_tower-config.yaml'), 'verbose: on\n')
    expect(await updateCtConfig(LOCAL, project(projectFile, { workspaceFolder: other }), deps)).toMatchObject({ code: 'NOT_ALLOWED' })
    expect(await updateCtConfig(LOCAL, project(projectFile, { workspaceFolder: path.join(workspace, '..', 'other') }), deps)).toMatchObject({ code: 'NOT_ALLOWED' })
    expect(await updateCtConfig(LOCAL, project(projectFile, { workspaceFolder: 'ws' }), deps)).toMatchObject({ code: 'NOT_ALLOWED' })
    expect(await updateCtConfig(LOCAL, project(projectFile, { workspaceFolder: undefined }), deps)).toMatchObject({ code: 'NOT_ALLOWED' })
    write(projectFile, 'verbose: on\n')
    expect(await updateCtConfig(LOCAL, project(projectFile, {}), { ...deps, pathGuard: undefined })).toMatchObject({ code: 'NOT_ALLOWED' })
    expect(fs.readFileSync(projectFile, 'utf-8')).toBe('verbose: on\n')
    expect(fs.readFileSync(path.join(other, '_ct-workorders', '_tower-config.yaml'), 'utf-8')).toBe('verbose: on\n')
  })

  it('no _ct-workorders/ → NOT_ALLOWED, no directory created', async () => {
    fs.rmSync(path.join(workspace, '_ct-workorders'), { recursive: true })
    expect(await updateCtConfig(LOCAL, project(projectFile, { expectedHash: null }), deps)).toMatchObject({ code: 'NOT_ALLOWED' })
    expect(fs.existsSync(path.join(workspace, '_ct-workorders'))).toBe(false)
  })

  it('creates the file (control-tower map) when it does not exist', async () => {
    expect(await updateCtConfig(LOCAL, project(projectFile, { key: 'auto-session', value: 'yolo', expectedHash: null }), deps))
      .toEqual({ ok: true, layer: 'project', created: true })
    expect(fs.readFileSync(projectFile, 'utf-8')).toBe('control-tower:\n  auto-session: yolo\n')
  })

  it('stale or wrong hash → CONFLICT, file unchanged', async () => {
    write(projectFile, 'verbose: on\n')
    const stale = configTextSha256('verbose: off\n')
    expect(await updateCtConfig(LOCAL, project(projectFile, { expectedHash: stale }), deps)).toMatchObject({ ok: false, code: 'CONFLICT' })
    expect(await updateCtConfig(LOCAL, project(projectFile, { expectedHash: null }), deps)).toMatchObject({ ok: false, code: 'CONFLICT' })
    fs.rmSync(projectFile)
    expect(await updateCtConfig(LOCAL, project(projectFile, { expectedHash: stale }), deps)).toMatchObject({ ok: false, code: 'CONFLICT' })
    expect(fs.existsSync(projectFile)).toBe(false)
  })

  it('the hash is SHA-256 of the UTF-8 text with the BOM, same as the renderer helper; BOM / CRLF kept', async () => {
    const text = '﻿# c\r\nverbose: on\r\n'
    write(projectFile, text)
    const hash = await configContentSha256(fs.readFileSync(projectFile, 'utf-8'))
    expect(hash).toBe(hashOf(projectFile))
    expect(await updateCtConfig(LOCAL, project(projectFile, { expectedHash: hash }), deps)).toMatchObject({ ok: true })
    expect(fs.readFileSync(projectFile, 'utf-8')).toBe('﻿# c\r\nverbose: off\r\n')
  })

  it.each([
    ['alignment-rounds', '6'],
    ['alignment-rounds', 'three'],
    ['verbose', 'true'],
    ['auto-session', 'maybe'],
    ['clear_threshold_pct', '3'],
    ['methodology_delivery', 'inherit'],
    ['methodology_delivery', 'PStack'],
    ['auto_commit_format', 'a\nb'],
    ['auto_commit_format', 'x'.repeat(201)],
  ])('%s = %j → INVALID_VALUE', async (key, value) => {
    write(projectFile, 'alignment-rounds: 3\n')
    expect(await updateCtConfig(LOCAL, project(projectFile, { key, value }), deps)).toMatchObject({ ok: false, code: 'INVALID_VALUE' })
    expect(fs.readFileSync(projectFile, 'utf-8')).toBe('alignment-rounds: 3\n')
  })

  it('valid values of each rule kind are written', async () => {
    write(projectFile, 'alignment-rounds: 3\n')
    const cases: Array<[string, string]> = [
      ['alignment-rounds', '5'], ['verbose', 'off'], ['auto-session', 'yolo'], ['clear_threshold_pct', '0'],
      ['methodology_delivery', 'pstack'], ['auto_commit_format', 'chore: {description} [{scope}]'],
    ]
    for (const [key, value] of cases) {
      expect(await updateCtConfig(LOCAL, project(projectFile, { key, value }), deps)).toMatchObject({ ok: true })
    }
    expect(fs.readFileSync(projectFile, 'utf-8')).toBe([
      'alignment-rounds: 5', '', 'verbose: off', '', 'auto-session: yolo', '', 'clear_threshold_pct: 0', '',
      'methodology_delivery: pstack', '', 'auto_commit_format: "chore: {description} [{scope}]"', '',
    ].join('\n'))
  })

  it('remove deletes only the key line', async () => {
    write(projectFile, '# keep\nverbose: on\n# keep too\nauto-session: on\n')
    expect(await updateCtConfig(LOCAL, project(projectFile, { op: 'remove', value: undefined }), deps)).toMatchObject({ ok: true })
    expect(fs.readFileSync(projectFile, 'utf-8')).toBe('# keep\n# keep too\nauto-session: on\n')
  })

  it('UNSAFE_EDIT (not a single-line scalar) and PARSE_ERROR leave the file alone', async () => {
    write(projectFile, 'verbose: |\n  on\n')
    expect(await updateCtConfig(LOCAL, project(projectFile, {}), deps)).toMatchObject({ ok: false, code: 'UNSAFE_EDIT' })
    write(projectFile, 'verbose: on\nverbose: off\n')
    expect(await updateCtConfig(LOCAL, project(projectFile, {}), deps)).toMatchObject({ ok: false, code: 'PARSE_ERROR' })
    expect(fs.readFileSync(projectFile, 'utf-8')).toBe('verbose: on\nverbose: off\n')
  })

  it('a new key must be in the installed CT table; a key only in the file can be changed and removed', async () => {
    write(projectFile, 'gp-prefix: GP\n')
    expect(await updateCtConfig(LOCAL, project(projectFile, { key: 'unknown_key', value: 'x' }), deps)).toMatchObject({ code: 'NOT_ALLOWED' })
    expect(await updateCtConfig(LOCAL, project(projectFile, { key: 'gp-prefix', value: 'GX' }), deps)).toMatchObject({ ok: true })
    expect(await updateCtConfig(LOCAL, project(projectFile, { key: 'gp-prefix', op: 'remove', value: undefined }), deps)).toMatchObject({ ok: true })
    expect(fs.readFileSync(projectFile, 'utf-8')).toBe('')
  })

  it('CT not installed: existing keys can be changed (free input) and removed, no key can be added', async () => {
    fs.rmSync(path.join(home, '.claude'), { recursive: true, force: true })
    write(projectFile, 'verbose: on\n')
    expect(await updateCtConfig(LOCAL, project(projectFile, { value: 'anything' }), deps)).toMatchObject({ ok: true })
    expect(await updateCtConfig(LOCAL, project(projectFile, { key: 'auto-session', value: 'on' }), deps)).toMatchObject({ code: 'NOT_ALLOWED' })
    expect(await updateCtConfig(LOCAL, project(projectFile, { op: 'remove', value: undefined }), deps)).toMatchObject({ ok: true })
  })

  it.runIf(process.platform !== 'win32')('POSIX: the file mode is kept', async () => {
    write(projectFile, 'verbose: on\n')
    fs.chmodSync(projectFile, 0o640)
    expect(await updateCtConfig(LOCAL, project(projectFile, {}), deps)).toMatchObject({ ok: true })
    expect(fs.statSync(projectFile).mode & 0o777).toBe(0o640)
  })
})

describe('global layer (BUG-264: under CLAUDE_CONFIG_DIR, else ~/.claude)', () => {
  const globalReq = (file: string | null, over: Partial<CtConfigUpdateRequest> = {}): CtConfigUpdateRequest => ({
    layer: 'global', key: 'verbose', op: 'set', value: 'off', expectedHash: file ? hashOf(file) : null, ...over,
  })

  beforeEach(() => installCt())

  it('the new path when it exists', async () => {
    const fresh = write(path.join(home, '.claude', 'control-tower-data', 'config.yaml'), 'control-tower:\n  verbose: on\n')
    const legacy = write(path.join(home, '.claude', 'control-tower-config.yaml'), 'verbose: on\n')
    expect(await updateCtConfig(LOCAL, globalReq(fresh), deps)).toEqual({ ok: true, layer: 'global', created: false })
    expect(fs.readFileSync(fresh, 'utf-8')).toBe('control-tower:\n  verbose: off\n')
    expect(fs.readFileSync(legacy, 'utf-8')).toBe('verbose: on\n')
    expect(logs.at(-1)).toBe('[ct-config] update layer=global key=verbose op=set result=ok target=new')
  })

  it('only the legacy path: written there, the new path is not created', async () => {
    const legacy = write(path.join(home, '.claude', 'control-tower-config.yaml'), 'verbose: on\n')
    expect(await updateCtConfig(LOCAL, globalReq(legacy), deps)).toEqual({ ok: true, layer: 'global', created: false })
    expect(fs.readFileSync(legacy, 'utf-8')).toBe('verbose: off\n')
    expect(fs.existsSync(path.join(home, '.claude', 'control-tower-data'))).toBe(false)
    expect(logs.at(-1)).toMatch(/ target=legacy$/)
  })

  it('neither: creates control-tower-data/config.yaml with a control-tower map', async () => {
    expect(await updateCtConfig(LOCAL, globalReq(null, { key: 'auto-session', value: 'ask' }), deps)).toEqual({ ok: true, layer: 'global', created: true })
    expect(fs.readFileSync(path.join(home, '.claude', 'control-tower-data', 'config.yaml'), 'utf-8')).toBe('control-tower:\n  auto-session: ask\n')
    expect(logs.at(-1)).toMatch(/ target=created$/)
  })

  it('removing from a missing file creates nothing', async () => {
    expect(await updateCtConfig(LOCAL, globalReq(null, { op: 'remove', value: undefined }), deps)).toMatchObject({ ok: false, code: 'NOT_ALLOWED' })
    expect(fs.existsSync(path.join(home, '.claude', 'control-tower-data'))).toBe(false)
  })

  it('CLAUDE_CONFIG_DIR: reads and writes under it, nothing under <home>/.claude', async () => {
    const cfg = path.join(root, 'cfg')
    installCt(cfg)
    const homeGlobal = write(path.join(home, '.claude', 'control-tower-data', 'config.yaml'), 'verbose: on\n')
    const env = { CLAUDE_CONFIG_DIR: cfg }
    expect(await updateCtConfig(LOCAL, globalReq(null), { ...deps, env })).toEqual({ ok: true, layer: 'global', created: true })
    expect(fs.readFileSync(path.join(cfg, 'control-tower-data', 'config.yaml'), 'utf-8')).toBe('control-tower:\n  verbose: off\n')
    expect(fs.readFileSync(homeGlobal, 'utf-8')).toBe('verbose: on\n')
    // A stale hash of the <home>/.claude file does not match the file under CLAUDE_CONFIG_DIR.
    expect(await updateCtConfig(LOCAL, globalReq(homeGlobal), { ...deps, env })).toMatchObject({ ok: false, code: 'CONFLICT' })
  })
})

describe('atomic write', () => {
  beforeEach(() => {
    installCt()
    write(projectFile, 'verbose: on\n')
  })

  it('EPERM / EBUSY are retried (3 times at most); no temp file is left', async () => {
    let calls = 0
    const rename = async (from: string, to: string) => {
      calls++
      if (calls <= 2) throw Object.assign(new Error('busy'), { code: calls === 1 ? 'EPERM' : 'EBUSY' })
      fs.renameSync(from, to)
    }
    expect(await updateCtConfig(LOCAL, project(projectFile, {}), { ...deps, rename })).toMatchObject({ ok: true })
    expect(calls).toBe(3)
    expect(fs.readFileSync(projectFile, 'utf-8')).toBe('verbose: off\n')
    expect(leftovers(path.dirname(projectFile))).toEqual([])
  })

  it('still failing → IO_ERROR, the original file untouched, the temp file removed (no in-place overwrite)', async () => {
    let calls = 0
    const rename = async () => {
      calls++
      throw Object.assign(new Error('busy'), { code: 'EPERM' })
    }
    expect(await updateCtConfig(LOCAL, project(projectFile, {}), { ...deps, rename })).toMatchObject({ ok: false, code: 'IO_ERROR' })
    expect(calls).toBe(4)
    expect(fs.readFileSync(projectFile, 'utf-8')).toBe('verbose: on\n')
    expect(leftovers(path.dirname(projectFile))).toEqual([])
  })

  it('other errors are not retried', async () => {
    let calls = 0
    const rename = async () => {
      calls++
      throw Object.assign(new Error('nope'), { code: 'EACCES' })
    }
    expect(await updateCtConfig(LOCAL, project(projectFile, {}), { ...deps, rename })).toMatchObject({ ok: false, code: 'IO_ERROR' })
    expect(calls).toBe(1)
  })
})

describe('logging', () => {
  it('one line per call: layer / key / op / result; never the value, content or a path', async () => {
    installCt()
    write(projectFile, 'auto_commit_format: "x"\n')
    const secretValue = 'chore: SECRET-VALUE {description}'
    await updateCtConfig(LOCAL, project(projectFile, { key: 'auto_commit_format', value: secretValue }), deps)
    await updateCtConfig(LOCAL, project(projectFile, { key: 'verbose', value: 'nope', expectedHash: hashOf(projectFile) }), deps)
    await updateCtConfig({ windowId: null, helper: { terminalId: 't1', role: 'tower' } }, project(projectFile, {}), deps)
    const lines = logs.filter(l => l.startsWith('[ct-config] update'))
    expect(lines).toEqual([
      '[ct-config] update layer=project key=auto_commit_format op=set result=ok',
      '[ct-config] update layer=project key=verbose op=set result=INVALID_VALUE',
      '[ct-config] update layer=project key=verbose op=set result=NOT_ALLOWED',
    ])
    for (const line of logs) {
      expect(line).not.toContain('SECRET-VALUE')
      expect(line).not.toContain(root)
    }
  })
})
