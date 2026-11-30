/**
 * T1029: TerminalPanel's wheel handler in an agy (`antigravity-cli`) tab. On agy's full screen
 * (alternate screen, SGR wheel tracking) it sends one report per 2 lines, at most 6 per event
 * (through `terminal.input`, like T0698's codex tabs) and returns false; codex keeps T0698's counts;
 * every other case returns true and sends nothing. Counts: src/lib/terminal-wheel-reports.ts
 * (`WHEEL_REPORT_PROFILES`); T0698's own handler tests: src/__tests__/terminal-wheel-reports.test.tsx.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render, waitFor } from '@testing-library/react'
import { workspaceStore } from '../../stores/workspace-store'

const { deepStub, xterm } = vi.hoisted(() => {
  const deepStub = (): unknown => new Proxy(function () {}, {
    get(_target, prop) {
      if (prop === 'then') return undefined
      if (prop === Symbol.toPrimitive) return () => 0
      return deepStub()
    },
    apply: () => deepStub(),
    construct: () => deepStub() as object,
  })
  return {
    deepStub,
    xterm: {
      created: 0,
      wheelHandler: null as ((event: WheelEvent) => boolean) | null,
      onData: null as ((data: string) => void) | null,
      inputs: [] as Array<[string, boolean | undefined]>,
      bufferType: 'alternate',
      mouseTrackingMode: 'any',
      encoding: 'SGR' as string | undefined,
      element: null as HTMLElement | null,
    },
  }
})

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    constructor() {
      xterm.created++
      const stub = deepStub() as Record<string | symbol, unknown>
      return new Proxy({}, {
        get(_target, prop) {
          if (prop === 'attachCustomWheelEventHandler') return (fn: (event: WheelEvent) => boolean) => { xterm.wheelHandler = fn }
          if (prop === 'onData') return (fn: (data: string) => void) => { xterm.onData = fn; return { dispose() {} } }
          // xterm 5.5.0 `input(data, wasUserInput)` → `triggerDataEvent` → onData
          if (prop === 'input') return (data: string, wasUserInput?: boolean) => { xterm.inputs.push([data, wasUserInput]); xterm.onData?.(data) }
          if (prop === 'modes') return { get mouseTrackingMode() { return xterm.mouseTrackingMode } }
          if (prop === '_core') return { coreMouseService: { get activeEncoding() { return xterm.encoding } } }
          if (prop === 'buffer') return { get active() { return { type: xterm.bufferType } }, onBufferChange: () => ({ dispose() {} }) }
          if (prop === 'element') return xterm.element
          if (prop === 'cols') return 80
          if (prop === 'rows') return 24
          if (prop === 'options') return { scrollSensitivity: 1, fastScrollSensitivity: 5, fastScrollModifier: 'alt' }
          return stub[prop]
        },
        set: () => true,
      })
    }
  },
}))
const stubClass = () => class { constructor() { return deepStub() as object } }
vi.mock('@xterm/addon-fit', () => ({ FitAddon: stubClass() }))
vi.mock('@xterm/addon-web-links', () => ({ WebLinksAddon: stubClass() }))
vi.mock('@xterm/addon-unicode11', () => ({ Unicode11Addon: stubClass() }))
vi.mock('@xterm/addon-canvas', () => ({ CanvasAddon: stubClass() }))
vi.mock('../../utils/terminal-decoration-manager', () => ({ TerminalDecorationManager: stubClass() }))

/** Every namespace / method resolves; `on*` subscriptions return an unsubscribe. */
function permissiveApi(overrides: Record<string, Record<string, unknown>>): unknown {
  const leaf = (name: string) => vi.fn((..._args: unknown[]) => (name.startsWith('on') ? () => {} : Promise.resolve(undefined)))
  const namespace = (ns: string) => {
    const cache: Record<string, unknown> = { ...(overrides[ns] ?? {}) }
    return new Proxy(cache, {
      get(target, prop) {
        if (typeof prop !== 'string' || prop === 'then') return undefined
        if (!(prop in target)) target[prop] = leaf(prop)
        return target[prop]
      },
    })
  }
  const namespaces: Record<string, unknown> = { platform: 'darwin' }
  return new Proxy(namespaces, {
    get(target, prop) {
      if (typeof prop !== 'string' || prop === 'then') return undefined
      if (!(prop in target)) target[prop] = namespace(prop)
      return target[prop]
    },
  })
}

const ptyWrite = vi.fn(async (..._args: unknown[]) => undefined)
const debugLog = vi.fn()
let agentPreset: string | undefined = 'antigravity-cli'
let extraTab: Record<string, unknown> = {}

async function renderTerminal(id: string) {
  vi.spyOn(workspaceStore, 'getState').mockImplementation(() => ({
    workspaces: [], activeWorkspaceId: null, activeTerminalId: id, focusedTerminalId: id,
    terminals: [{ id, workspaceId: 'w', type: 'terminal', title: 't', cwd: '/', agentPreset, ...extraTab, scrollbackBuffer: [] }],
  }) as unknown as ReturnType<typeof workspaceStore.getState>)
  const { TerminalPanel } = await import('../TerminalPanel')
  const before = xterm.created
  render(<TerminalPanel terminalId={id} isActive={true} />)
  await waitFor(() => expect(xterm.created).toBeGreaterThan(before))
  await waitFor(() => expect(xterm.wheelHandler).not.toBeNull())
}

/** A wheel event over cell (5, 3) of the 9 x 17 px grid at (10, 20). */
const wheel = (init: WheelEventInit = {}) => new WheelEvent('wheel', {
  deltaY: 51, deltaMode: 0, clientX: 10 + 9 * 4 + 1, clientY: 20 + 17 * 2 + 1, bubbles: true, cancelable: true, ...init,
})

const reportWrites = () => ptyWrite.mock.calls.filter(c => typeof c[1] === 'string' && (c[1] as string).startsWith('\x1b[<'))

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('MutationObserver', class { observe() {} disconnect() {} takeRecords() { return [] } })
})

beforeEach(() => {
  xterm.wheelHandler = null
  xterm.onData = null
  xterm.inputs = []
  xterm.bufferType = 'alternate'
  xterm.mouseTrackingMode = 'any'
  xterm.encoding = 'SGR'
  agentPreset = 'antigravity-cli'
  extraTab = {}
  xterm.element = document.createElement('div')
  const screen = xterm.element.appendChild(document.createElement('div'))
  screen.className = 'xterm-screen'
  screen.getBoundingClientRect = () => ({ left: 10, top: 20, width: 720, height: 408, right: 730, bottom: 428, x: 10, y: 20, toJSON() {} }) as DOMRect
  ptyWrite.mockClear()
  debugLog.mockClear()
  ;(window as unknown as { electronAPI: unknown }).electronAPI = permissiveApi({
    pty: {
      create: vi.fn(async () => ({ ok: true, created: true })),
      getBuffer: vi.fn(async () => null),
      write: ptyWrite,
    },
    debug: { log: debugLog, isDebugMode: false },
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('TerminalPanel wheel handler: agy tab (T1029)', () => {
  test('agy tab, alternate screen, tracking, SGR: one report per 2 lines through onData to the PTY; xterm stopped', async () => {
    await renderTerminal('t1029-agy')
    // 102 px at 17 px rows = 6 lines → 3 reports
    expect(xterm.wheelHandler!(wheel({ deltaY: 102 }))).toBe(false)
    expect(xterm.inputs).toEqual(Array(3).fill(['\x1b[<65;5;3M', true]))
    expect(reportWrites().map(c => c[1])).toEqual(Array(3).fill('\x1b[<65;5;3M'))
    expect(reportWrites().every(c => c[0] === 't1029-agy')).toBe(true)
    const on = debugLog.mock.calls.map(c => String(c[0])).find(l => l.startsWith('[wheel-reports] on terminal=t1029-agy'))
    expect(on).toContain('preset=antigravity-cli')

    // 1 line up: half a report carried, nothing sent, still not xterm's; the next line sends one
    xterm.inputs = []
    expect(xterm.wheelHandler!(wheel({ deltaY: -17, clientX: 10, clientY: 20 }))).toBe(false)
    expect(xterm.inputs).toEqual([])
    expect(xterm.wheelHandler!(wheel({ deltaY: -17, clientX: 10, clientY: 20 }))).toBe(false)
    expect(xterm.inputs).toEqual([['\x1b[<64;1;1M', true]])

    // momentum burst: capped at 6 (codex: 8)
    xterm.inputs = []
    expect(xterm.wheelHandler!(wheel({ deltaY: 1000 }))).toBe(false)
    expect(xterm.inputs).toHaveLength(6)
  })

  test('codex tab keeps T0698 (one report per line, at most 8)', async () => {
    agentPreset = 'codex-cli'
    await renderTerminal('t1029-codex')
    expect(xterm.wheelHandler!(wheel({ deltaY: 102 }))).toBe(false)
    expect(xterm.inputs).toHaveLength(6)
    xterm.inputs = []
    expect(xterm.wheelHandler!(wheel({ deltaY: 1000 }))).toBe(false)
    expect(xterm.inputs).toHaveLength(8)
  })

  const handedToXterm = async (id: string, change: () => void, event = wheel({ deltaY: 102 })) => {
    await renderTerminal(id)
    change()
    expect(xterm.wheelHandler!(event)).toBe(true)
    expect(xterm.inputs).toEqual([])
    expect(reportWrites()).toEqual([])
  }

  test('agy normal buffer (native / inline mode): xterm handles it', async () => {
    await handedToXterm('t1029-normal', () => { xterm.bufferType = 'normal' })
  })

  test('agy without tracking, X10, or another encoding: xterm handles it', async () => {
    await handedToXterm('t1029-none', () => { xterm.mouseTrackingMode = 'none' })
    cleanup()
    await handedToXterm('t1029-x10', () => { xterm.mouseTrackingMode = 'x10' })
    cleanup()
    await handedToXterm('t1029-default', () => { xterm.encoding = 'DEFAULT' })
  })

  test('agy with Shift held: xterm handles it', async () => {
    await handedToXterm('t1029-shift', () => {}, wheel({ deltaY: 102, shiftKey: true }))
  })

  test('helper agy Worker (no agentPreset, only the thumbnail-only previewAgentPreset): xterm handles it', async () => {
    agentPreset = undefined
    extraTab = { previewAgentPreset: 'antigravity-cli' }
    await handedToXterm('t1029-worker', () => {})
  })
})
