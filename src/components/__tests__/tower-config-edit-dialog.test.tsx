/**
 * PLAN-073 W2 / T1071: the overview's `*config` edit dialog (✎ /「＋ 新增設定」) wired through
 * ControlTowerPanel → TowerOverview → TowerConfigEditDialog → `ctConfig.update` (`ct:update-config`).
 *  - one control per rule kind (toggle keeps its own literal pair, range, literal + range, enum,
 *    enum + adapter id, free input with the "BAT cannot check" hint)
 *  - layer choice: project by default; disabled layers say why (YAML error, remote BAT too old,
 *    a line that is not a single-line value, a key not in the table); legacy global hint
 *  - "Remove from this layer" only when the selected layer has the key; shadowed / same-as-lower hints
 *  - `expectedHash` = SHA-256 of the text the overview read; `CONFLICT` → re-read and ask again
 *  - a host without `ct:update-config` → both layers disabled (never a local write)
 *  - error codes map to i18n text (the host's `message` is never shown)
 *  - T0563 / T0567: Esc = Cancel, a click on the backdrop does not close
 *  - after a save: toast (next start or *rescan; auto-session → --set-role); global re-read
 */
import { createHash } from 'node:crypto'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import en from '../../locales/en.json'
import type { CtConfigSources, CtConfigUpdateRequest, CtConfigUpdateResult } from '../../types/ct-config-sources'
import { ControlTowerPanel } from '../ControlTowerPanel'

const WS = '/ws'
const CT = `${WS}/_ct-workorders`
const CONFIG = `${CT}/_tower-config.yaml`
const ed = en.controlTower.overview.edit

const DEFAULTS_MD = `# tower-config

### 可用選項

| 選項 | 有效值 | 預設 | 說明 |
|---|---|---|---|
| \`auto-session\` | \`on\` / \`ask\` / \`off\` / \`yolo\` | \`ask\` | auto session desc |
| \`verbose\` | \`on\` / \`off\` | \`on\` | verbose desc |
| \`enable_bug_tracking\` | \`true\` / \`false\` | \`true\` | bug tracking desc |
| \`archive_days\` | \`0\` - \`365\` | \`7\` | archive desc |
| \`clear_threshold_pct\` | \`0\`，或 \`5\` - \`95\` | \`0\` | clear desc |
| \`methodology\` | \`auto\` / \`none\` / \`<adapter id>\` | \`auto\` | methodology desc |
| \`project-prefix\` | 2-4 字元大寫英文 / 空 | 空 | prefix desc |

### 方法論設定鍵

#### 值的驗證

adapter id 只能是 \`[a-z0-9-]+\`。\`auto\`、\`none\`、\`inherit\` 是保留字。
`

const GLOBAL_NEW = '/home/u/.claude/control-tower-data/config.yaml'
const GLOBAL_LEGACY = '/home/u/.claude/control-tower-config.yaml'

function sources(global: string | null, defaults: string | null = DEFAULTS_MD, globalPath = GLOBAL_NEW): CtConfigSources {
  return {
    homeDir: '/home/u',
    global: global == null ? { status: 'missing', tried: [GLOBAL_NEW, GLOBAL_LEGACY] } : { status: 'found', path: globalPath, content: global },
    defaults: defaults == null
      ? { status: 'missing', tried: ['/home/u/.claude/skills/control-tower/references/tower-config.md'] }
      : { status: 'found', path: '/home/u/.claude/skills/control-tower/references/tower-config.md', content: defaults },
  }
}

const sha = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex')

type Update = (request: CtConfigUpdateRequest) => Promise<CtConfigUpdateResult>

function setup(opts: {
  project?: string
  global?: string | null
  defaults?: string | null
  globalPath?: string
  readSources?: () => Promise<CtConfigSources>
  update?: Update
}) {
  const disk = new Map<string, string>()
  if (opts.project !== undefined) disk.set(CONFIG, opts.project)
  let changed: ((path: string) => void) | null = null
  const fs = {
    readdir: vi.fn(async (dir: string) => {
      if (dir !== CT) throw new Error(`ENOENT ${dir}`)
      return [...disk.keys()].filter(p => p.startsWith(`${CT}/`)).map(p => ({ name: p.slice(CT.length + 1), path: p, isDirectory: false }))
    }),
    readFile: vi.fn(async (p: string) => (disk.has(p) ? { content: disk.get(p) } : { error: 'Failed to read file' })),
    stat: vi.fn(async (p: string) => (disk.has(p) ? { mtimeMs: 0, size: 1 } : null)),
    watch: vi.fn(async () => true),
    unwatch: vi.fn(async () => true),
    resetWatch: vi.fn(async () => true),
    onChanged: vi.fn((cb: (path: string) => void) => {
      changed = cb
      return () => { if (changed === cb) changed = null }
    }),
  }
  let global = opts.global ?? null
  const readSources = vi.fn(opts.readSources ?? (async () => sources(global, opts.defaults === undefined ? DEFAULTS_MD : opts.defaults, opts.globalPath)))
  const update = vi.fn<Update>(opts.update ?? (async (req) => ({ ok: true, layer: req.layer, created: false })))
  ;(window as unknown as { electronAPI: unknown }).electronAPI = { fs, ctConfig: { readSources, update }, debug: { log: vi.fn() } }
  render(<ControlTowerPanel isVisible={true} workspaceFolderPath={WS} />)
  return {
    disk,
    fs,
    readSources,
    update,
    setGlobal(text: string | null) { global = text },
    async touch() {
      await act(async () => { changed?.(CT) })
      await flush()
    },
  }
}

async function flush() {
  for (let i = 0; i < 8; i++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
  }
}

async function openOverview() {
  await flush()
  fireEvent.click(screen.getByText(en.controlTower.tab.sprint))
  await flush()
}

const dialog = () => document.querySelector('.ct-config-edit-dialog') as HTMLElement | null

async function openEdit(key: string) {
  fireEvent.click(screen.getByLabelText(ed.editKey.replace('{{key}}', key)))
  await flush()
  expect(dialog()).not.toBeNull()
}

const radio = (layer: 'project' | 'global') =>
  document.querySelector(`.ct-config-edit-target-option[data-layer="${layer}"] input`) as HTMLInputElement
const reason = (layer: 'project' | 'global') =>
  document.querySelector(`[data-reason-layer="${layer}"]`)?.textContent ?? null
const control = () => dialog()!.querySelector('[data-control]') as HTMLElement
const saveButton = () => dialog()!.querySelector('[data-action="save"]') as HTMLButtonElement
const removeButton = () => dialog()!.querySelector('[data-action="remove"]') as HTMLButtonElement | null
const hint = (name: string) => dialog()!.querySelector(`[data-hint="${name}"]`)

async function click(el: Element) {
  fireEvent.click(el)
  await flush()
}

function configRow(key: string): [string, string] {
  const row = [...document.querySelectorAll('.ct-overview-config-row')]
    .find(r => r.querySelector('.ct-overview-config-key')?.textContent === key)
  if (!row) throw new Error(`no config row ${key}`)
  return [row.querySelector('.ct-overview-config-value')!.textContent!, row.querySelector('.ct-overview-source')!.textContent!]
}

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

afterEach(() => {
  cleanup()
})

describe('entries', () => {
  it('✎ on every row; ＋ only while the default table is readable', async () => {
    setup({ project: 'verbose: off\n' })
    await openOverview()
    const edits = document.querySelectorAll('.ct-overview-config-edit')
    expect(edits.length).toBe(document.querySelectorAll('.ct-overview-config-row').length)
    expect(screen.getByText(ed.add)).toBeTruthy()
    // the existing overview stays as it was
    expect(configRow('verbose')).toEqual(['off', 'project'])
    expect(screen.getByText(en.controlTower.overview.noSessionLayer)).toBeTruthy()
    expect(screen.getByLabelText(en.controlTower.overview.showOverridden)).toBeTruthy()
  })

  it('no installed CT: no ＋, an existing key is free input', async () => {
    setup({ project: 'verbose: off\n', defaults: null })
    await openOverview()
    expect(screen.queryByText(ed.add)).toBeNull()
    await openEdit('verbose')
    expect(control().getAttribute('data-control')).toBe('text')
    expect(hint('free')).not.toBeNull()
    expect(hint('not-in-table')).not.toBeNull()
    expect(reason('global')).toContain(ed.reason.cannotAdd) // global has no verbose; cannot be added without the table
    expect(reason('project')).toBeNull()
  })
})

describe('the dialog shows the key and its layers', () => {
  it('description, valid values, three layers with the effective one', async () => {
    setup({ project: 'verbose: off\n', global: 'control-tower:\n  verbose: on\n' })
    await openOverview()
    await openEdit('verbose')
    const d = dialog()!
    expect(d.textContent).toContain('verbose desc')
    expect(d.querySelector('.ct-config-edit-valid code')!.textContent).toBe('`on` / `off`')
    const layers = [...d.querySelectorAll('.ct-config-edit-layer-row')].map(r => [
      r.getAttribute('data-layer'), r.querySelector('.ct-config-edit-layer-value')!.textContent, !!r.querySelector('.ct-config-edit-effective'),
    ])
    expect(layers).toEqual([['project', 'off', true], ['global', 'on', false], ['default', 'on', false]])
    expect(radio('project').checked).toBe(true)
  })
})

describe('controls by rule kind', () => {
  it('toggle on/off writes back on/off; expectedHash = SHA-256 of the text read', async () => {
    const project = '# comment\nverbose: on # keep\n'
    const env = setup({ project })
    await openOverview()
    await openEdit('verbose')
    const box = control().querySelector('input[type="checkbox"]') as HTMLInputElement
    expect(box.checked).toBe(true)
    expect(saveButton().disabled).toBe(true) // unchanged value
    await click(box)
    await click(saveButton())
    expect(env.update).toHaveBeenCalledWith({
      layer: 'project', workspaceFolder: WS, key: 'verbose', op: 'set', value: 'off', expectedHash: sha(project),
    })
    expect(dialog()).toBeNull()
  })

  it('toggle true/false keeps true/false', async () => {
    const env = setup({ project: 'enable_bug_tracking: true\n' })
    await openOverview()
    await openEdit('enable_bug_tracking')
    await click(control().querySelector('input[type="checkbox"]')!)
    await click(saveButton())
    expect(env.update.mock.calls[0][0].value).toBe('false')
  })

  it('range: number input with min / max; out of range → problem text, no save', async () => {
    setup({ project: 'archive_days: 7\n' })
    await openOverview()
    await openEdit('archive_days')
    const input = control() as HTMLInputElement
    expect(input.getAttribute('data-control')).toBe('number')
    expect([input.min, input.max]).toEqual(['0', '365'])
    fireEvent.change(input, { target: { value: '400' } })
    await flush()
    expect(dialog()!.querySelector('[data-problem="not-valid"]')!.textContent).toBe(ed.problem['not-valid'])
    expect(saveButton().disabled).toBe(true)
    fireEvent.change(input, { target: { value: '30' } })
    await flush()
    expect(dialog()!.querySelector('[data-problem]')).toBeNull()
    expect(saveButton().disabled).toBe(false)
  })

  it('literal + range: the literal in the list, "Number…" opens a number input', async () => {
    const env = setup({ project: 'clear_threshold_pct: 0\n' })
    await openOverview()
    await openEdit('clear_threshold_pct')
    const select = control().querySelector('select') as HTMLSelectElement
    expect(control().getAttribute('data-control')).toBe('literal-range')
    expect([...select.options].map(o => o.textContent)).toEqual(['0', ed.numberOption])
    fireEvent.change(select, { target: { value: select.options[1].value } })
    await flush()
    const number = control().querySelector('input[type="number"]') as HTMLInputElement
    expect([number.value, number.min, number.max]).toEqual(['5', '5', '95'])
    fireEvent.change(number, { target: { value: '80' } })
    await flush()
    await click(saveButton())
    expect(env.update.mock.calls[0][0].value).toBe('80')
  })

  it('enum: a list of the literals', async () => {
    const env = setup({ project: 'auto-session: ask\n' })
    await openOverview()
    await openEdit('auto-session')
    const select = control().querySelector('select') as HTMLSelectElement
    expect([...select.options].map(o => o.value)).toEqual(['on', 'ask', 'off', 'yolo'])
    fireEvent.change(select, { target: { value: 'yolo' } })
    await flush()
    await click(saveButton())
    expect(env.update.mock.calls[0][0]).toMatchObject({ key: 'auto-session', value: 'yolo' })
  })

  it('enum + adapter id: "Other" opens a text field; reserved words / bad ids are refused; adapter hint', async () => {
    const env = setup({ project: 'methodology: auto\n' })
    await openOverview()
    await openEdit('methodology')
    expect(hint('adapter')!.textContent).toBe(ed.adapterHint)
    const select = control().querySelector('select') as HTMLSelectElement
    expect([...select.options].map(o => o.textContent)).toEqual(['auto', 'none', ed.otherAdapter])
    fireEvent.change(select, { target: { value: select.options[2].value } })
    await flush()
    const text = control().querySelector('input[data-control="adapter-id"]') as HTMLInputElement
    fireEvent.change(text, { target: { value: 'inherit' } })
    await flush()
    expect(dialog()!.querySelector('[data-problem="bad-adapter-id"]')).not.toBeNull()
    expect(saveButton().disabled).toBe(true)
    fireEvent.change(text, { target: { value: 'Bmad' } })
    await flush()
    expect(dialog()!.querySelector('[data-problem="bad-adapter-id"]')).not.toBeNull()
    fireEvent.change(text, { target: { value: 'bmad' } })
    await flush()
    await click(saveButton())
    expect(env.update.mock.calls[0][0]).toMatchObject({ key: 'methodology', value: 'bmad' })
  })

  it('free input (a cell BAT cannot read): text field and "BAT cannot check"', async () => {
    const env = setup({ project: 'project-prefix: AB\n' })
    await openOverview()
    await openEdit('project-prefix')
    expect(control().getAttribute('data-control')).toBe('text')
    expect(hint('free')!.textContent).toBe(ed.freeHint)
    fireEvent.change(control(), { target: { value: 'XYZ' } })
    await flush()
    await click(saveButton())
    expect(env.update.mock.calls[0][0]).toMatchObject({ key: 'project-prefix', value: 'XYZ' })
  })

  it('basic checks apply to free input too (one line, ≤ 200 characters)', async () => {
    setup({ project: 'project-prefix: AB\n' })
    await openOverview()
    await openEdit('project-prefix')
    fireEvent.change(control(), { target: { value: 'x'.repeat(201) } })
    await flush()
    expect(dialog()!.querySelector('[data-problem="too-long"]')).not.toBeNull()
    expect(saveButton().disabled).toBe(true)
  })
})

describe('layers', () => {
  it('global: writes without workspaceFolder, hash of the global text; null hash for a missing file; re-reads sources', async () => {
    const env = setup({ project: 'verbose: off\n', global: 'control-tower:\n  archive_days: 3\n' })
    await openOverview()
    await openEdit('archive_days')
    await click(radio('global'))
    fireEvent.change(control(), { target: { value: '9' } })
    await flush()
    const before = env.readSources.mock.calls.length
    await click(saveButton())
    expect(env.update).toHaveBeenCalledWith({
      layer: 'global', key: 'archive_days', op: 'set', value: '9', expectedHash: sha('control-tower:\n  archive_days: 3\n'),
    })
    expect(env.readSources.mock.calls.length).toBe(before + 1)
    cleanup()

    const env2 = setup({ project: 'verbose: off\n', global: null })
    await openOverview()
    await openEdit('archive_days')
    await click(radio('global'))
    fireEvent.change(control(), { target: { value: '9' } })
    await flush()
    await click(saveButton())
    expect(env2.update.mock.calls[0][0]).toMatchObject({ layer: 'global', expectedHash: null })
  })

  it('project file missing: project is writable with expectedHash null', async () => {
    const env = setup({ global: null })
    await openOverview()
    await openEdit('verbose')
    expect(radio('project').disabled).toBe(false)
    await click(control().querySelector('input[type="checkbox"]')!)
    await click(saveButton())
    expect(env.update.mock.calls[0][0]).toMatchObject({ layer: 'project', expectedHash: null, value: 'off' })
  })

  it('YAML error in the project file: project disabled with its reason, global selected', async () => {
    setup({ project: 'verbose: [\n', global: null })
    await openOverview()
    await openEdit('archive_days')
    expect(radio('project').disabled).toBe(true)
    expect(reason('project')).toContain(ed.reason.parseError)
    expect(radio('global').checked).toBe(true)
  })

  it('a value that is not a single-line scalar: that layer cannot set / remove it', async () => {
    setup({ project: 'methodology: |\n  bmad\n' })
    await openOverview()
    await openEdit('methodology')
    expect(reason('project')).toContain(ed.reason.readOnlyKey)
    expect(saveButton().disabled).toBe(true)
    expect(removeButton()!.disabled).toBe(true)
  })

  it('legacy global file: hint that BAT writes there and the Tower can migrate', async () => {
    setup({ project: '', global: 'verbose: off\n', globalPath: GLOBAL_LEGACY })
    await openOverview()
    await openEdit('verbose')
    await click(radio('global'))
    expect(hint('legacy-global')!.textContent).toBe(ed.legacyGlobal)
  })

  it('a key only in a file (not in the table) cannot be added to the other layer', async () => {
    setup({ project: 'gp-prefix: GP\n', global: null })
    await openOverview()
    await openEdit('gp-prefix')
    expect(hint('not-in-table')).not.toBeNull()
    expect(reason('project')).toBeNull()
    await click(radio('global'))
    expect(reason('global')).toContain(ed.reason.cannotAdd)
    expect(saveButton().disabled).toBe(true)
  })
})

describe('remove and hints', () => {
  it('"Remove from this layer" only when the selected layer has the key; sends op remove without a value', async () => {
    const env = setup({ project: 'verbose: off\n', global: null })
    await openOverview()
    await openEdit('verbose')
    expect(removeButton()!.textContent).toBe(ed.remove)
    await click(radio('global'))
    expect(removeButton()).toBeNull()
    await click(radio('project'))
    await click(removeButton()!)
    expect(env.update).toHaveBeenCalledWith({ layer: 'project', workspaceFolder: WS, key: 'verbose', op: 'remove', expectedHash: sha('verbose: off\n') })
    expect(document.querySelector('.ct-toast')!.textContent).toContain(ed.savedRemove.replace('{{key}}', 'verbose').replace('{{layer}}', 'project'))
  })

  it('writing global while project has the key: "will not take effect"', async () => {
    setup({ project: 'verbose: off\n', global: 'verbose: on\n' })
    await openOverview()
    await openEdit('verbose')
    expect(hint('shadowed')).toBeNull()
    await click(radio('global'))
    expect(hint('shadowed')!.textContent).toBe(ed.shadowed)
  })

  it('same value as the layer below: suggests removing instead', async () => {
    setup({ project: 'verbose: on\n', global: null })
    await openOverview()
    await openEdit('verbose')
    expect(hint('same-as-lower')!.textContent).toBe(ed.sameAsLower)
    await click(control().querySelector('input[type="checkbox"]')!)
    expect(hint('same-as-lower')).toBeNull()
  })
})

describe('save results', () => {
  it('toast after a save: next start or *rescan; auto-session adds the --set-role note', async () => {
    setup({ project: 'auto-session: ask\n' })
    await openOverview()
    await openEdit('auto-session')
    fireEvent.change(control().querySelector('select')!, { target: { value: 'on' } })
    await flush()
    await click(saveButton())
    const toast = document.querySelector('.ct-toast')!.textContent!
    expect(toast).toContain(ed.saved.replace('{{key}}', 'auto-session').replace('{{layer}}', 'project'))
    expect(toast).toContain(ed.savedAutoSession)
  })

  it('CONFLICT: says so, re-reads the project file, stays open; the next save hashes the new text', async () => {
    let calls = 0
    const env = setup({
      project: 'verbose: on\n',
      update: async (req) => (++calls === 1 ? { ok: false, code: 'CONFLICT', message: 'hash mismatch' } : { ok: true, layer: req.layer, created: false }),
    })
    await openOverview()
    await openEdit('verbose')
    await click(control().querySelector('input[type="checkbox"]')!)
    env.disk.set(CONFIG, '# changed elsewhere\nverbose: on\n')
    const reads = env.fs.readFile.mock.calls.filter(c => c[0] === CONFIG).length
    await click(saveButton())
    expect(dialog()!.querySelector('.ct-config-edit-error')!.textContent).toBe(ed.error.CONFLICT)
    expect(dialog()!.textContent).not.toContain('hash mismatch')
    expect(env.fs.readFile.mock.calls.filter(c => c[0] === CONFIG).length).toBeGreaterThan(reads)
    expect(dialog()).not.toBeNull()
    await click(saveButton())
    expect(env.update.mock.calls[1][0].expectedHash).toBe(sha('# changed elsewhere\nverbose: on\n'))
    expect(dialog()).toBeNull()
  })

  it('other codes show their own text, never the host message', async () => {
    setup({ project: 'verbose: on\n', update: async () => ({ ok: false, code: 'INVALID_VALUE', message: 'not-valid' }) })
    await openOverview()
    await openEdit('verbose')
    await click(control().querySelector('input[type="checkbox"]')!)
    await click(saveButton())
    expect(dialog()!.querySelector('.ct-config-edit-error')!.textContent).toBe(ed.error.INVALID_VALUE)
  })

  it('host without ct:update-config: both layers disabled, also after reopening', async () => {
    const env = setup({
      project: 'verbose: on\n',
      update: async () => { throw new Error("Error invoking remote method 'ct:update-config': Error: No handler for channel: ct:update-config") },
    })
    await openOverview()
    await openEdit('verbose')
    await click(control().querySelector('input[type="checkbox"]')!)
    await click(saveButton())
    expect(dialog()!.querySelector('.ct-config-edit-error')!.textContent).toBe(ed.reason.unsupported)
    expect(radio('project').disabled).toBe(true)
    expect(radio('global').disabled).toBe(true)
    expect(saveButton().disabled).toBe(true)
    fireEvent.click(dialog()!.querySelector('[data-action="cancel"]')!)
    await flush()
    await openEdit('verbose')
    expect(reason('project')).toContain(ed.reason.unsupported)
    expect(reason('global')).toContain(ed.reason.unsupported)
    expect(env.update).toHaveBeenCalledTimes(1)
  })

  it('a host without even ct:read-config-sources: both layers disabled', async () => {
    setup({
      project: 'verbose: on\n',
      readSources: async () => { throw new Error('No handler for channel: ct:read-config-sources') },
    })
    await openOverview()
    await openEdit('verbose')
    expect(radio('project').disabled).toBe(true)
    expect(radio('global').disabled).toBe(true)
  })
})

describe('add a setting', () => {
  it('keys come from the table, minus the ones the selected layer has', async () => {
    const env = setup({ project: 'verbose: off\narchive_days: 3\n', global: 'control-tower:\n  auto-session: on\n' })
    await openOverview()
    await click(screen.getByText(ed.add))
    const keys = () => [...(dialog()!.querySelector('.ct-config-edit-key-select') as HTMLSelectElement).options].map(o => o.value).filter(Boolean)
    expect(keys()).toEqual(['auto-session', 'enable_bug_tracking', 'clear_threshold_pct', 'methodology', 'project-prefix'])
    await click(radio('global'))
    expect(keys()).not.toContain('auto-session')
    expect(keys()).toContain('verbose')
    await click(radio('project'))
    fireEvent.change(dialog()!.querySelector('.ct-config-edit-key-select')!, { target: { value: 'methodology' } })
    await flush()
    expect(removeButton()).toBeNull()
    const select = control().querySelector('select') as HTMLSelectElement
    fireEvent.change(select, { target: { value: 'none' } })
    await flush()
    await click(saveButton())
    expect(env.update.mock.calls[0][0]).toMatchObject({ layer: 'project', key: 'methodology', op: 'set', value: 'none' })
  })
})

describe('T0563 / T0567', () => {
  it('Esc = Cancel; a click on the backdrop does not close; [X] closes; nothing is written', async () => {
    const env = setup({ project: 'verbose: on\n' })
    await openOverview()
    await openEdit('verbose')
    const overlay = document.querySelector('[data-modal-overlay]') as HTMLElement
    fireEvent.mouseDown(overlay)
    fireEvent.click(overlay)
    await flush()
    expect(dialog()).not.toBeNull()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    await flush()
    expect(dialog()).toBeNull()
    await openEdit('verbose')
    fireEvent.click(screen.getByLabelText(en.common.close))
    await flush()
    expect(dialog()).toBeNull()
    expect(env.update).not.toHaveBeenCalled()
  })
})
