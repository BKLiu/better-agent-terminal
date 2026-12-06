/**
 * T1061 (T1059 W2, D708): the Codex panel's model and its one effort correction (src/lib/codex-model-args.ts).
 *   - codexPanelModel: saved model → setting (new session only) → BAT_DEFAULT_CODEX_MODEL ('gpt-5.5')
 *   - codexPanelStartEffort: new session → codexEffortForModel, saved effort or not (Q-1 A); resume → none
 *   - the 'gpt-5.5' default literal lives only in codex-model-args.ts (source guard)
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  BAT_DEFAULT_CODEX_MODEL,
  codexEffortForModel,
  codexPanelModel,
  codexPanelStartEffort,
} from '../codex-model-args'

const root = resolve(__dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('codexPanelModel (T1061)', () => {
  it('empty / missing / invalid setting → gpt-5.5, as before T1061', () => {
    expect(BAT_DEFAULT_CODEX_MODEL).toBe('gpt-5.5')
    for (const setting of [undefined, null, '', '   ', 'bad model', 'a/b', 42, 'x'.repeat(129)]) {
      expect(codexPanelModel(undefined, setting), String(setting)).toBe('gpt-5.5')
    }
  })

  it('a valid setting is the new session model (trimmed, case kept)', () => {
    expect(codexPanelModel(undefined, 'gpt-5.4')).toBe('gpt-5.4')
    expect(codexPanelModel('', ' GPT-5.4-Codex ')).toBe('GPT-5.4-Codex')
    expect(codexPanelModel(null, 'gpt-oss:20b')).toBe('gpt-oss:20b')
  })

  it("the tab's saved model wins over the setting", () => {
    expect(codexPanelModel('gpt-5.3-codex', 'gpt-5.4')).toBe('gpt-5.3-codex')
    expect(codexPanelModel('gpt-5.3-codex', undefined)).toBe('gpt-5.3-codex')
  })

  it('a resume never takes the setting: saved model, else BAT fallback', () => {
    expect(codexPanelModel('gpt-5.3-codex', 'gpt-5.4', { resume: true })).toBe('gpt-5.3-codex')
    expect(codexPanelModel(undefined, 'gpt-5.4', { resume: true })).toBe('gpt-5.5')
  })
})

describe('codexPanelStartEffort (T1061)', () => {
  const luna = { efforts: ['low', 'medium'], defaultEffort: 'medium' }

  it('new session, effort not supported → corrected (codexEffortForModel)', () => {
    expect(codexPanelStartEffort({ resume: false, model: luna, effort: 'high' })).toBe('medium')
    expect(codexPanelStartEffort({ resume: false, model: { efforts: ['low', 'xhigh'] }, effort: 'ultra' }))
      .toBe(codexEffortForModel({ efforts: ['low', 'xhigh'] }, 'ultra'))
  })

  it('no change: supported effort, model without efforts, unknown model', () => {
    expect(codexPanelStartEffort({ resume: false, model: luna, effort: 'low' })).toBeUndefined()
    expect(codexPanelStartEffort({ resume: false, model: {}, effort: 'high' })).toBeUndefined()
    expect(codexPanelStartEffort({ resume: false, model: undefined, effort: 'high' })).toBeUndefined()
    // empty setting (gpt-5.5) + the tab's 'high': zero change
    expect(codexPanelStartEffort({ resume: false, model: { efforts: ['low', 'medium', 'high', 'xhigh'] }, effort: 'high' })).toBeUndefined()
  })

  it('no change: resume', () => {
    expect(codexPanelStartEffort({ resume: true, model: luna, effort: 'high' })).toBeUndefined()
  })
})

describe('codexEffortForModel (T0373, moved to codex-model-args.ts by T1061)', () => {
  it('prefers defaultEffort, else the supported level closest to medium (lower on a tie)', () => {
    expect(codexEffortForModel({ efforts: ['low', 'high'], defaultEffort: 'high' }, 'max')).toBe('high')
    expect(codexEffortForModel({ efforts: ['low', 'high'] }, 'max')).toBe('low')
    expect(codexEffortForModel({ efforts: ['minimal', 'xhigh', 'max'] }, 'medium')).toBe('minimal')
    expect(codexEffortForModel({ efforts: ['low', 'high'] }, 'low')).toBeUndefined()
  })
})

describe('Settings hint mentions the Codex panel (T1061)', () => {
  it('three languages say new panel conversations take the setting', () => {
    const hint = (lang: string) => JSON.parse(read(`src/locales/${lang}.json`)).settings.codexDefaultModelHint as string
    expect(hint('en')).toMatch(/new Codex panel conversations/)
    expect(hint('zh-TW')).toMatch(/Codex 面板的新對話/)
    expect(hint('zh-CN')).toMatch(/Codex 面板的新对话/)
  })
})

describe('one gpt-5.5 default constant (T1061 source guard)', () => {
  it("main-process DEFAULT_CODEX_MODEL is the shared constant (source only: the manager pulls in electron modules)", () => {
    const manager = read('electron/codex-agent-manager.ts')
    expect(manager).toMatch(/export const DEFAULT_CODEX_MODEL = BAT_DEFAULT_CODEX_MODEL\n/)
    expect(manager).toMatch(/import \{ BAT_DEFAULT_CODEX_MODEL \} from '\.\.\/src\/lib\/codex-model-args'/)
    expect(manager).not.toMatch(/DEFAULT_CODEX_MODEL = 'gpt-5\.5'/)
    // the one quoted 'gpt-5.5' left in the manager is the built-in model list entry (CODEX_MODELS), not a default
    expect(manager.match(/'gpt-5\.5'/g)?.length).toBe(1)
  })

  it("the Codex panel has no 'gpt-5.5' literal and decides its model with codexPanelModel twice (UI + startSession)", () => {
    const panel = read('src/components/CodexAgentPanel.tsx')
    expect(panel).not.toMatch(/['"`]gpt-5\.5['"`]/)
    expect(panel.match(/codexPanelModel\(/g)?.length).toBe(2)
    expect(panel).not.toMatch(/function codexEffortForModel/)
  })
})
