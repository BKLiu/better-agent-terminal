import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ModalOverlay } from './common/ModalOverlay'
import { unsupportedRemoteChannel } from '../lib/remote-unsupported'
import {
  type ConfigValueProblem,
  type ConfigValueRule,
  type ConfigValueRules,
  checkConfigValue,
  configContentSha256,
  configValueRule,
} from '../lib/ct-config-edit'
import { type ConfigDefaultRow, type ConfigEntry, type ConfigLayer, CONFIG_LAYER_ORDER } from '../lib/ct-tower-overview'
import type { CtConfigUpdateErrorCode, CtConfigWritableLayer } from '../types/ct-config-sources'

/**
 * PLAN-073 W2 / T1071: the「✎」/「＋ 新增設定」dialog of the overview's `*config` table (T1069〈調查結論〉7).
 *
 * Writes one key of the project `_ct-workorders/_tower-config.yaml` or of the global CT config through
 * the proxied `ct:update-config` (T1070; the host is the authoritative check and writer). This dialog:
 *   - shows the key, its description and valid values as the installed `tower-config.md` writes them,
 *     the three layers' values and which one is effective;
 *   - lets the user pick the layer (project by default); a layer that cannot be written is disabled
 *     with its reason (`LayerEditState.reason`);
 *   - picks the control from `parseConfigValueRules`' `kind` (a toggle writes back its own pair of
 *     literals); free input says BAT cannot check the value;
 *   - sends the SHA-256 of the text the overview read and showed (`configContentSha256`); `CONFLICT`
 *     → the overview re-reads and the dialog asks to check again;
 *   - a bat-server without `ct:update-config` (`No handler for channel`) → both layers disabled, never
 *     a local write instead.
 * Texts come from the result `code` (never the host's `message`). BAT only writes the file; it never
 * tells a running Tower (CT applies it at its next start or `*rescan`, D751).
 * T0563 / T0567: `ModalOverlay`, an [X] and Cancel, Esc = Cancel, no click handler on the backdrop.
 */

/** Why a layer cannot be written (i18n `controlTower.overview.edit.reason.<code>`). */
export type LayerDisabledReason =
  | 'loading'
  | 'readError'
  | 'parseError'
  | 'unsupported'
  | 'globalUnknown'

/** One writable layer as the overview read it. */
export interface LayerEditState {
  /** `null` = the layer can be written; otherwise why not (the whole layer). */
  disabled: LayerDisabledReason | null
  /** The text that was read and shown (hashed for `expectedHash`); `null` = the file does not exist. */
  content: string | null
  /** The layer's values (`parseTowerConfigYaml`); empty for a missing file. */
  values: ReadonlyMap<string, string>
  /** `inspectTowerConfigText(content).keys`: keys whose line BAT cannot rewrite have `editable: false`. */
  keys: ReadonlyMap<string, { editable: boolean }>
  /** Global only: the file is the legacy `control-tower-config.yaml` (CT reads it only without the new file). */
  legacy?: boolean
}

export interface TowerConfigEditDialogProps {
  /** `edit` = a row's ✎ (`initialKey` set); `add` = ＋ 新增設定 (key picked from the default table). */
  mode: 'edit' | 'add'
  initialKey?: string
  entries: readonly ConfigEntry[]
  defaultRows: readonly ConfigDefaultRow[] | null
  rules: ConfigValueRules | null
  layers: Record<CtConfigWritableLayer, LayerEditState>
  workspaceFolder: string
  layerName: (layer: ConfigLayer) => string
  onClose: () => void
  /** Written: the dialog closes; the overview shows the toast and re-reads (global). */
  onSaved: (saved: { layer: CtConfigWritableLayer; key: string; op: 'set' | 'remove' }) => void
  /** `CONFLICT`: the overview re-reads the layer; the dialog stays open. */
  onConflict: (layer: CtConfigWritableLayer) => void
  /** The host has no `ct:update-config`: the overview disables editing for this workspace. */
  onUnsupported: () => void
}

const WRITABLE_LAYERS: readonly CtConfigWritableLayer[] = ['project', 'global']

/** A layer value as displayed (`formatConfigValue`) → the text to edit (`""` / a null value = empty). */
export function editableValue(shown: string | undefined): string {
  if (shown === undefined || shown === '""' || shown === 'null') return ''
  return shown
}

/** The value of the next layer down (what removing this layer's value leaves), or undefined. */
function lowerValue(entry: ConfigEntry | undefined, layer: CtConfigWritableLayer): string | undefined {
  if (!entry) return undefined
  const below = CONFIG_LAYER_ORDER.slice(0, CONFIG_LAYER_ORDER.indexOf(layer)).reverse()
  for (const l of below) if (entry.layers[l] !== undefined) return entry.layers[l]
  return undefined
}

type Problem = ConfigValueProblem

export function TowerConfigEditDialog(props: TowerConfigEditDialogProps) {
  const { mode, entries, defaultRows, rules, layers, workspaceFolder, layerName, onClose, onSaved, onConflict, onUnsupported } = props
  const { t } = useTranslation()
  const tableKeys = useMemo(() => (defaultRows ?? []).map(r => r.key), [defaultRows])

  const [layer, setLayer] = useState<CtConfigWritableLayer>(() =>
    layers.project.disabled && !layers.global.disabled ? 'global' : 'project')
  const addableKeys = (l: CtConfigWritableLayer) => tableKeys.filter(k => !layers[l].values.has(k))
  const [key, setKey] = useState<string>(() => (mode === 'edit' ? props.initialKey ?? '' : ''))
  const entry = entries.find(e => e.key === key)
  const row = defaultRows?.find(r => r.key === key)
  const rule = configValueRule(rules, key)

  const initialValue = (k: string, l: CtConfigWritableLayer) => {
    const e = entries.find(x => x.key === k)
    return editableValue(layers[l].values.get(k) ?? e?.effective)
  }
  const [value, setValue] = useState<string>(() => (mode === 'edit' && props.initialKey ? initialValue(props.initialKey, layer) : ''))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const state = layers[layer]
  const inLayer = key !== '' && state.values.has(key)
  const lineEditable = !inLayer || state.keys.get(key)?.editable !== false
  const inTable = key !== '' && tableKeys.includes(key)
  /** Why this key cannot be set / removed in the selected layer (beyond the whole-layer reason). */
  const keyReason: 'readOnlyKey' | 'cannotAdd' | null = !key ? null
    : !lineEditable ? 'readOnlyKey'
      : !inLayer && !inTable ? 'cannotAdd'
        : null
  const layerReason = (l: CtConfigWritableLayer): string | null => {
    const s = layers[l]
    if (s.disabled) return t(`controlTower.overview.edit.reason.${s.disabled}`)
    if (key && s.values.has(key) && s.keys.get(key)?.editable === false) return t('controlTower.overview.edit.reason.readOnlyKey')
    if (key && !s.values.has(key) && !tableKeys.includes(key)) return t('controlTower.overview.edit.reason.cannotAdd')
    return null
  }

  const check = key ? checkConfigValue(rules, key, value) : null
  const problem: Problem | null = check && !check.ok ? check.problem : null

  const below = lowerValue(entry, layer)
  const sameAsLower = key !== '' && below !== undefined && editableValue(below) === value
  const projectShadows = layer === 'global' && key !== '' && layers.project.values.has(key)

  const canWrite = !state.disabled && keyReason === null && !busy
  const canSave = canWrite && key !== '' && problem === null && !(inLayer && editableValue(state.values.get(key)) === value)
  const canRemove = inLayer && !state.disabled && lineEditable && !busy

  const switchLayer = (next: CtConfigWritableLayer) => {
    setLayer(next)
    setError(null)
    if (mode === 'add' && key && layers[next].values.has(key)) {
      setKey('')
      setValue('')
    } else if (key) {
      setValue(initialValue(key, next))
    }
  }

  const pickKey = (next: string) => {
    setKey(next)
    setError(null)
    setValue(next ? initialValue(next, layer) : '')
  }

  const submit = async (op: 'set' | 'remove') => {
    if (!key || busy) return
    setBusy(true)
    setError(null)
    try {
      const expectedHash = state.content === null ? null : await configContentSha256(state.content)
      const result = await window.electronAPI.ctConfig.update({
        layer,
        ...(layer === 'project' ? { workspaceFolder } : {}),
        key,
        op,
        ...(op === 'set' ? { value } : {}),
        expectedHash,
      })
      if (result.ok) {
        onSaved({ layer, key, op })
        return
      }
      setError(t(`controlTower.overview.edit.error.${errorCodeKey(result.code)}`))
      if (result.code === 'CONFLICT') onConflict(layer)
    } catch (err) {
      if (unsupportedRemoteChannel(err)) {
        setError(t('controlTower.overview.edit.reason.unsupported'))
        onUnsupported()
      } else {
        setError(t('controlTower.overview.edit.error.failed'))
      }
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'add' ? t('controlTower.overview.edit.addTitle') : t('controlTower.overview.edit.editTitle')
  const keyOptions = addableKeys(layer)

  return (
    <ModalOverlay className="dialog-overlay" onEscape={onClose}>
      <div className="dialog ct-config-edit-dialog" role="dialog" aria-label={title} data-mode={mode}>
        <div className="dialog-header">
          <h2>{title}</h2>
          <button className="dialog-close-btn" aria-label={t('common.close')} title={t('common.close')} onClick={onClose}>×</button>
        </div>
        <div className="ct-config-edit-body">
          {mode === 'add' ? (
            <label className="ct-config-edit-field">
              <span className="ct-config-edit-label">{t('controlTower.overview.edit.key')}</span>
              {keyOptions.length === 0 ? (
                <span className="ct-config-edit-note" data-hint="no-keys">{t('controlTower.overview.edit.noKeysLeft')}</span>
              ) : (
                <select className="ct-config-edit-key-select" value={key} onChange={e => pickKey(e.target.value)}>
                  <option value="">{t('controlTower.overview.edit.pickKey')}</option>
                  {keyOptions.map(k => <option key={k} value={k}>{k}</option>)}
                </select>
              )}
            </label>
          ) : (
            <div className="ct-config-edit-key"><code>{key}</code></div>
          )}

          {key && row?.description && <div className="ct-config-edit-description">{row.description}</div>}
          {key && rule && rule.validValuesRaw && (
            <div className="ct-config-edit-valid">
              <span className="ct-config-edit-label">{t('controlTower.overview.edit.validValues')}</span>
              <code>{rule.validValuesRaw}</code>
            </div>
          )}
          {key && !inTable && (
            <div className="ct-config-edit-note" data-hint="not-in-table">{t('controlTower.overview.edit.notInTable')}</div>
          )}

          {key && (
            <div className="ct-config-edit-layers" aria-label={t('controlTower.overview.edit.currentValues')}>
              {[...CONFIG_LAYER_ORDER].reverse().map(l => {
                const v = entry?.layers[l]
                const effective = entry?.source === l
                return (
                  <div key={l} className={`ct-config-edit-layer-row${effective ? ' ct-config-edit-layer-effective' : ''}`} data-layer={l}>
                    <span className={`ct-overview-source ct-overview-source-${l}`}>{layerName(l)}</span>
                    <code className="ct-config-edit-layer-value">{v ?? '—'}</code>
                    {effective && <span className="ct-config-edit-effective">{t('controlTower.overview.edit.effective')}</span>}
                  </div>
                )
              })}
            </div>
          )}

          <fieldset className="ct-config-edit-target">
            <legend className="ct-config-edit-label">{t('controlTower.overview.edit.writeTo')}</legend>
            {WRITABLE_LAYERS.map(l => {
              const reason = layerReason(l)
              return (
                <label key={l} className="ct-config-edit-target-option" data-layer={l}>
                  <input
                    type="radio"
                    name="ct-config-edit-layer"
                    value={l}
                    checked={layer === l}
                    disabled={busy || !!layers[l].disabled}
                    onChange={() => switchLayer(l)}
                  />
                  <span>{layerName(l)}</span>
                  {reason && <span className="ct-config-edit-reason" data-reason-layer={l}>— {reason}</span>}
                </label>
              )
            })}
            {layer === 'global' && state.legacy && !state.disabled && (
              <div className="ct-config-edit-note" data-hint="legacy-global">{t('controlTower.overview.edit.legacyGlobal')}</div>
            )}
          </fieldset>

          {key && (
            <div className="ct-config-edit-field">
              <span className="ct-config-edit-label">{t('controlTower.overview.edit.value')}</span>
              <ValueControl rule={rule} value={value} onChange={v => { setValue(v); setError(null) }} disabled={!canWrite} />
            </div>
          )}

          {key && (!rule || rule.kind === 'free') && (
            <div className="ct-config-edit-note" data-hint="free">{t('controlTower.overview.edit.freeHint')}</div>
          )}
          {key && rule?.adapterId && (
            <div className="ct-config-edit-note" data-hint="adapter">{t('controlTower.overview.edit.adapterHint')}</div>
          )}
          {key && problem && (
            <div className="ct-config-edit-problem ct-validation-warn" role="alert" data-problem={problem}>
              {t(`controlTower.overview.edit.problem.${problem}`)}
            </div>
          )}
          {projectShadows && (
            <div className="ct-config-edit-note ct-validation-warn" data-hint="shadowed">{t('controlTower.overview.edit.shadowed')}</div>
          )}
          {sameAsLower && inLayer && (
            <div className="ct-config-edit-note" data-hint="same-as-lower">{t('controlTower.overview.edit.sameAsLower')}</div>
          )}
          {error && <div className="ct-config-edit-error ct-validation-warn" role="alert">{error}</div>}
        </div>

        <div className="dialog-actions">
          {inLayer && (
            <button className="dialog-btn cancel ct-config-edit-remove" data-action="remove" disabled={!canRemove} onClick={() => void submit('remove')}>
              {t('controlTower.overview.edit.remove')}
            </button>
          )}
          <button className="dialog-btn cancel" data-action="cancel" onClick={onClose}>{t('common.cancel')}</button>
          <button className="dialog-btn confirm ct-config-edit-save" data-action="save" disabled={!canSave} onClick={() => void submit('set')}>
            {busy ? t('controlTower.overview.edit.saving') : t('controlTower.overview.edit.save')}
          </button>
        </div>
      </div>
    </ModalOverlay>
  )
}

function errorCodeKey(code: CtConfigUpdateErrorCode | string): string {
  switch (code) {
    case 'CONFLICT':
    case 'INVALID_VALUE':
    case 'UNSAFE_EDIT':
    case 'NOT_ALLOWED':
    case 'PARSE_ERROR':
    case 'IO_ERROR':
      return code
    default:
      return 'failed'
  }
}

// ─── value controls ─────────────────────────────────────────────────────────

const OTHER = '\u0000other'
const NUMBER = '\u0000number'
const EMPTY = '\u0000empty'

/** The control for a value, by the rule's kind (T1069〈調查結論〉7). Values are always strings. */
function ValueControl({ rule, value, onChange, disabled }: {
  rule: ConfigValueRule | undefined
  value: string
  onChange: (value: string) => void
  disabled: boolean
}) {
  const { t } = useTranslation()
  const kind = rule?.kind ?? 'free'

  if (rule && kind === 'toggle') {
    // Writes back the table's own pair: `on` / `off` stays `on` / `off`, `true` / `false` stays as it is.
    const onLiteral = rule.literals.includes('on') ? 'on' : 'true'
    const offLiteral = onLiteral === 'on' ? 'off' : 'false'
    return (
      <label className="ct-config-edit-toggle" data-control="toggle">
        <input type="checkbox" checked={value === onLiteral} disabled={disabled} onChange={e => onChange(e.target.checked ? onLiteral : offLiteral)} />
        <code>{value === onLiteral ? onLiteral : value === offLiteral ? offLiteral : value || '—'}</code>
      </label>
    )
  }

  if (rule && kind === 'range') {
    const min = Math.min(...rule.ranges.map(r => r.min))
    const max = Math.max(...rule.ranges.map(r => r.max))
    return (
      <input
        className="ct-config-edit-input"
        data-control="number"
        type="number"
        step={1}
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={e => onChange(e.target.value)}
      />
    )
  }

  if (rule && (kind === 'enum' || kind === 'literal-range' || kind === 'enum-placeholder')) {
    const isLiteral = rule.literals.includes(value) || (value === '' && rule.allowEmpty)
    const extra = kind === 'literal-range' ? NUMBER : kind === 'enum-placeholder' ? OTHER : null
    // An unknown value (e.g. typed into the file) keeps showing as it is in enum mode.
    const selected = value === '' && rule.allowEmpty ? EMPTY : isLiteral ? value : extra ?? value
    const extraMode = extra !== null && selected === extra
    const min = rule.ranges.length ? Math.min(...rule.ranges.map(r => r.min)) : undefined
    const max = rule.ranges.length ? Math.max(...rule.ranges.map(r => r.max)) : undefined
    return (
      <div className="ct-config-edit-choice" data-control={kind}>
        <select
          className="ct-config-edit-select"
          value={selected}
          disabled={disabled}
          onChange={e => {
            const v = e.target.value
            if (v === EMPTY) onChange('')
            else if (v === NUMBER) onChange(rule.ranges.length ? String(rule.ranges[0].min) : '')
            else if (v === OTHER) onChange('')
            else onChange(v)
          }}
        >
          {rule.allowEmpty && <option value={EMPTY}>{t('controlTower.overview.edit.emptyOption')}</option>}
          {rule.literals.map(l => <option key={l} value={l}>{l}</option>)}
          {kind === 'literal-range' && <option value={NUMBER}>{t('controlTower.overview.edit.numberOption')}</option>}
          {kind === 'enum-placeholder' && <option value={OTHER}>{t('controlTower.overview.edit.otherAdapter')}</option>}
          {kind === 'enum' && !isLiteral && <option value={value}>{value}</option>}
        </select>
        {extraMode && kind === 'literal-range' && (
          <input
            className="ct-config-edit-input"
            data-control="number"
            type="number"
            step={1}
            min={min}
            max={max}
            value={value}
            disabled={disabled}
            onChange={e => onChange(e.target.value)}
          />
        )}
        {extraMode && kind === 'enum-placeholder' && (
          <input
            className="ct-config-edit-input"
            data-control="adapter-id"
            type="text"
            value={value}
            placeholder={t('controlTower.overview.edit.adapterIdPlaceholder')}
            disabled={disabled}
            onChange={e => onChange(e.target.value)}
          />
        )}
      </div>
    )
  }

  return (
    <input
      className="ct-config-edit-input"
      data-control="text"
      type="text"
      value={value}
      disabled={disabled}
      onChange={e => onChange(e.target.value)}
    />
  )
}
