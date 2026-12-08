// @vitest-environment node
/**
 * PLAN-073 W1 / T1070: `ct:update-config` on headless, wire level (T0388 harness, real wss client).
 * The project layer goes through the fs module's `SyncedWorkspaceRoots` — nothing synced ⇒ refused
 * (fail closed). Only the project layer is exercised here, in an `mkdtemp` directory: the global
 * layer would be the server user's real home (covered with temp homes in ct-config-update.test.ts).
 */
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { configTextSha256 } from '../../handlers/ct-config'
import { HEADLESS_UNSUPPORTED } from '../headless-channel-status'
import { PROXIED_CHANNELS } from '../protocol'
import { startHeadlessHarness, type HeadlessHarness } from './helpers/headless-harness'

let harness: HeadlessHarness
let workspace: string
let file: string

beforeAll(async () => {
  workspace = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'bat-t1070-')))
  file = path.join(workspace, '_ct-workorders', '_tower-config.yaml')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, '# keep\nverbose: on\n')
  harness = await startHeadlessHarness({ timeoutMs: 15_000 })
}, 60_000)

afterAll(async () => {
  await harness?.dispose()
  if (workspace) fs.rmSync(workspace, { recursive: true, force: true, maxRetries: 3 })
})

const request = () => ({
  layer: 'project', workspaceFolder: workspace, key: 'verbose', op: 'set', value: 'off',
  expectedHash: configTextSha256(fs.readFileSync(file, 'utf-8')),
})

describe('ct:update-config on headless', () => {
  it('is proxied and served by headless', () => {
    expect(PROXIED_CHANNELS.has('ct:update-config')).toBe(true)
    expect(HEADLESS_UNSUPPORTED['ct:update-config']).toBeUndefined()
  })

  it('before workspace:sync-roots: NOT_ALLOWED, file unchanged', async () => {
    expect(await harness.invoke('ct:update-config', request())).toMatchObject({ ok: false, code: 'NOT_ALLOWED' })
    expect(fs.readFileSync(file, 'utf-8')).toBe('# keep\nverbose: on\n')
  })

  it('after syncing the workspace root: written; a folder outside stays NOT_ALLOWED', async () => {
    await harness.invoke('workspace:sync-roots', [workspace])
    expect(await harness.invoke('ct:update-config', request())).toEqual({ ok: true, layer: 'project', created: false })
    expect(fs.readFileSync(file, 'utf-8')).toBe('# keep\nverbose: off\n')
    const outside = { ...request(), workspaceFolder: path.dirname(workspace) }
    expect(await harness.invoke('ct:update-config', outside)).toMatchObject({ ok: false, code: 'NOT_ALLOWED' })
  })
})
