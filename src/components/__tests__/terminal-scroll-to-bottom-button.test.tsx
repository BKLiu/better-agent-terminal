/**
 * BUG-253 / T1026: TerminalPanel only wires terminal-stick-to-bottom — the ResizeObserver
 * notification, the "scroll to bottom" button (shown while the module reports scrolled up), focus
 * back to xterm, dispose. The behaviour itself is tested with a real xterm in
 * src/lib/__tests__/terminal-stick-to-bottom.test.ts.
 */
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import i18n from '../../i18n'

const { deepStub, xterm, stick, resizeObservers } = vi.hoisted(() => {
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
    xterm: { created: 0, focus: 0, terminal: null as unknown },
    stick: {
      attached: 0,
      options: null as null | { onScrolledUpChange?: (v: boolean) => void; log?: (m: string) => void },
      noteResizeObserved: 0,
      scrollToBottom: 0,
      disposed: 0,
      terminal: null as unknown,
    },
    resizeObservers: [] as Array<(entries: Array<{ contentRect: { width: number; height: number } }>) => void>,
  }
})

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    constructor() {
      xterm.created++
      const stub = deepStub() as Record<string | symbol, unknown>
      const proxy = new Proxy({}, {
        get(_target, prop) {
          if (prop === 'focus') return () => { xterm.focus++ }
          if (prop === 'cols') return 80
          if (prop === 'rows') return 24
          return stub[prop]
        },
        set: () => true,
      })
      xterm.terminal = proxy
      return proxy
    }
  },
}))
const stubClass = () => class { constructor() { return deepStub() as object } }
vi.mock('@xterm/addon-fit', () => ({ FitAddon: stubClass() }))
vi.mock('@xterm/addon-web-links', () => ({ WebLinksAddon: stubClass() }))
vi.mock('@xterm/addon-unicode11', () => ({ Unicode11Addon: stubClass() }))
vi.mock('@xterm/addon-canvas', () => ({ CanvasAddon: stubClass() }))
vi.mock('../../utils/terminal-decoration-manager', () => ({ TerminalDecorationManager: stubClass() }))
vi.mock('../../lib/terminal-stick-to-bottom', () => ({
  attachTerminalStickToBottom: (terminal: unknown, options: typeof stick.options) => {
    stick.attached++
    stick.terminal = terminal
    stick.options = options
    return {
      noteResizeObserved: () => { stick.noteResizeObserved++ },
      scrollToBottom: () => { stick.scrollToBottom++ },
      dispose: () => { stick.disposed++ },
    }
  },
}))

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
  const namespaces: Record<string, unknown> = { platform: 'win32' }
  return new Proxy(namespaces, {
    get(target, prop) {
      if (typeof prop !== 'string' || prop === 'then') return undefined
      if (!(prop in target)) target[prop] = namespace(prop)
      return target[prop]
    },
  })
}

const ptyWrite = vi.fn((..._args: unknown[]) => Promise.resolve(undefined))

beforeAll(async () => {
  vi.stubGlobal('ResizeObserver', class {
    constructor(cb: (typeof resizeObservers)[number]) { resizeObservers.push(cb) }
    observe() {}
    unobserve() {}
    disconnect() {}
  })
  vi.stubGlobal('MutationObserver', class { observe() {} disconnect() {} takeRecords() { return [] } })
  await i18n.changeLanguage('en')
})

beforeEach(() => {
  Object.assign(stick, { attached: 0, options: null, noteResizeObserved: 0, scrollToBottom: 0, disposed: 0, terminal: null })
  xterm.focus = 0
  resizeObservers.length = 0
  ptyWrite.mockClear()
  ;(window as unknown as { electronAPI: unknown }).electronAPI = permissiveApi({
    pty: { write: ptyWrite, getBuffer: vi.fn(async () => null) },
    debug: { log: vi.fn(), isDebugMode: false },
  })
})

afterEach(() => cleanup())

async function mount() {
  const { TerminalPanel } = await import('../TerminalPanel')
  const view = render(<TerminalPanel terminalId="t1026-tab" isActive={true} />)
  await waitFor(() => expect(stick.attached).toBe(1))
  return view
}

const button = (container: HTMLElement) => container.querySelector('.terminal-scroll-to-bottom-btn') as HTMLButtonElement | null

describe('the "scroll to bottom" button', () => {
  test('attached to the view\'s xterm; hidden until the module reports scrolled up', async () => {
    const { container } = await mount()
    expect(stick.terminal).toBe(xterm.terminal)
    expect(button(container)).toBeNull()
    act(() => stick.options!.onScrolledUpChange!(true))
    const btn = button(container)!
    expect(btn).not.toBeNull()
    expect(btn.getAttribute('aria-label')).toBe('Scroll to bottom')
    expect(btn.getAttribute('title')).toBe('Scroll to bottom')
    expect(btn.getAttribute('type')).toBe('button')
    act(() => stick.options!.onScrolledUpChange!(false))
    expect(button(container)).toBeNull()
  })

  test('click: back to the bottom through the module, focus back to xterm, nothing written to the PTY', async () => {
    const { container } = await mount()
    act(() => stick.options!.onScrolledUpChange!(true))
    const focusBefore = xterm.focus
    const down = fireEvent.mouseDown(button(container)!)
    expect(down).toBe(false) // preventDefault: the focus stays in xterm
    fireEvent.click(button(container)!)
    expect(stick.scrollToBottom).toBe(1)
    expect(xterm.focus).toBeGreaterThan(focusBefore)
    expect(ptyWrite).not.toHaveBeenCalled()
  })

  test('the ResizeObserver tells the module before its debounced fit; unmount disposes it', async () => {
    const view = await mount()
    expect(resizeObservers.length).toBeGreaterThan(0)
    for (const cb of resizeObservers) cb([{ contentRect: { width: 800, height: 600 } }])
    expect(stick.noteResizeObserved).toBe(resizeObservers.length)
    view.unmount()
    expect(stick.disposed).toBe(1)
  })

  test('the locales have the label', () => {
    const dir = path.join(__dirname, '..', '..', 'locales')
    for (const file of ['en.json', 'zh-TW.json', 'zh-CN.json']) {
      const json = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as { terminal: Record<string, string> }
      expect(json.terminal.scrollToBottom, file).toBeTruthy()
    }
  })
})

describe('source guards (BUG-253 / T1026)', () => {
  const panel = fs.readFileSync(path.join(__dirname, '..', 'TerminalPanel.tsx'), 'utf8')
  const lib = fs.readFileSync(path.join(__dirname, '..', '..', 'lib', 'terminal-stick-to-bottom.ts'), 'utf8')

  test('TerminalPanel does not scroll xterm to the bottom itself (only the module does)', () => {
    expect(panel).not.toMatch(/terminal\.scrollToBottom\(/)
    expect(panel).not.toMatch(/terminalRef\.current\??\.scrollToBottom\(/)
  })

  test('the module never writes the PTY, never eats `CSI 3J`, binds no key', () => {
    expect(lib).not.toMatch(/electronAPI|pty\.write|\.input\(/)
    expect(lib).toMatch(/registerCsiHandler\(\{ final: 'J' \}/)
    expect(lib).toMatch(/return false \/\/ xterm still erases/)
    expect(lib).not.toMatch(/attachCustomKeyEventHandler|preventDefault/)
  })
})
