// PLAN-071 P1 / T0986 — the Antigravity CLI preset in the renderer and the hint shown when a tab's
// shell cannot find `agy` (src/lib/agy-install-hint.ts), the launch command observer it rides on
// (src/lib/launch-command.ts) and the WorkspaceView wiring.

import * as fs from 'fs'
import * as path from 'path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AGENT_PRESETS, getAgentPreset } from '../../types/agent-presets'
import { agentFromCommand, externalTerminalTitle } from '../external-terminal-title'
import { isDefaultTerminalTitle } from '../tower-terminal-title'
import { LAUNCH_COMMAND_DELAY_MS, sendLaunchCommand, setLaunchCommandObserver } from '../launch-command'
import {
  AGY_INSTALL_COMMANDS,
  AGY_NOT_FOUND_WINDOW_MS,
  AgyNotFoundWatcher,
  agyInstallCommand,
  hasAgyNotFoundLine,
  isAgyLaunchCommand,
  subscribeAgyNotFound,
} from '../agy-install-hint'

afterEach(() => {
  vi.useRealTimers()
  setLaunchCommandObserver(null)
})

describe('renderer preset antigravity-cli (T0986)', () => {
  it('Antigravity CLI runs `agy`, right after Gemini CLI; gemini-cli unchanged', () => {
    expect(getAgentPreset('antigravity-cli')).toMatchObject({ name: 'Antigravity CLI', command: 'agy' })
    expect(getAgentPreset('antigravity-cli')?.debug).toBeUndefined()
    const ids = AGENT_PRESETS.map(p => p.id)
    expect(ids.indexOf('antigravity-cli')).toBe(ids.indexOf('gemini-cli') + 1)
    expect(getAgentPreset('gemini-cli')).toMatchObject({ name: 'Gemini CLI', command: 'gemini' })
  })

  it('its name is a default tab title (a tower declaration may rename it)', () => {
    expect(isDefaultTerminalTitle('Antigravity CLI')).toBe(true)
  })

  it('external tab title: `agy` / `agy.exe` / a path to it → Antigravity CLI', () => {
    expect(agentFromCommand('agy')).toBe('antigravity-cli')
    expect(agentFromCommand("'C:\\Users\\demo\\AppData\\Local\\agy\\bin\\agy.exe' -i 'hi'")).toBe('antigravity-cli')
    expect(externalTerminalTitle({ command: 'agy --mode plan' })).toBe('Antigravity CLI')
    expect(externalTerminalTitle({ agent: 'antigravity-cli' })).toBe('Antigravity CLI')
    expect(externalTerminalTitle({ command: '/home/tester/.local/bin/agy', towerTerminalId: 'tw', workorder: 'T0001' }))
      .toBe('Antigravity CLI · Worker · T0001')
    expect(externalTerminalTitle({ command: 'gemini' })).toBe('Gemini CLI')
  })
})

describe('agy install command (T0986)', () => {
  it('the official one-liners, by host platform', () => {
    expect(AGY_INSTALL_COMMANDS.windows).toBe('irm https://antigravity.google/cli/install.ps1 | iex')
    expect(AGY_INSTALL_COMMANDS.posix).toBe('curl -fsSL https://antigravity.google/cli/install.sh | bash')
    expect(agyInstallCommand('win32')).toBe(AGY_INSTALL_COMMANDS.windows)
    expect(agyInstallCommand('darwin')).toBe(AGY_INSTALL_COMMANDS.posix)
    expect(agyInstallCommand('linux')).toBe(AGY_INSTALL_COMMANDS.posix)
    expect(agyInstallCommand(undefined)).toBe(AGY_INSTALL_COMMANDS.posix)
  })

  it('isAgyLaunchCommand: the command file name is agy', () => {
    expect(isAgyLaunchCommand('agy\r')).toBe(true)
    expect(isAgyLaunchCommand('agy --mode plan\r')).toBe(true)
    expect(isAgyLaunchCommand('AGY.exe\r')).toBe(true)
    expect(isAgyLaunchCommand("& 'C:\\Users\\demo\\AppData\\Local\\agy\\bin\\agy.exe'\r")).toBe(true)
    expect(isAgyLaunchCommand('gemini\r')).toBe(false)
    expect(isAgyLaunchCommand('codex -c x\r')).toBe(false)
    expect(isAgyLaunchCommand('agyx\r')).toBe(false)
    expect(isAgyLaunchCommand('echo agy\r')).toBe(false)
  })
})

describe('hasAgyNotFoundLine (T0986)', () => {
  it.each([
    ['bash', 'bash: agy: command not found'],
    ['zsh', 'zsh: command not found: agy'],
    ['dash', 'sh: 1: agy: not found'],
    ['fish', "fish: Unknown command: agy"],
    ['cmd', "'agy' is not recognized as an internal or external command,"],
    ['pwsh 7', "agy: The term 'agy' is not recognized as a name of a cmdlet, function, script file, or executable program."],
    ['Windows PowerShell', 'CategoryInfo : ObjectNotFound: (agy:String) [], CommandNotFoundException'],
    ['cmd zh-TW', "'agy' 不是內部或外部命令、可執行的程式或批次檔。"],
    ['cmd zh-CN', "'agy' 不是内部或外部命令，也不是可运行的程序"],
    // recorded in a BAT tab (T0986 live, pwsh 7, zh-TW Windows)
    ['pwsh zh-TW', "agy: 無法將 'agy' 字詞辨識為 Cmdlet、函式、指令檔或可執行程式的名稱。"],
    ['Windows PowerShell zh-TW', "agy : 無法辨識 'agy' 詞彙是否為 Cmdlet、函數、指令檔或可執行程式的名稱。"],
    ['pwsh zh-CN', "agy : 无法将“agy”项识别为 cmdlet、函数、脚本文件或可运行程序的名称。"],
  ])('%s', (_shell, line) => {
    expect(hasAgyNotFoundLine(`PS C:\\work> agy\r\n${line}\r\n`)).toBe(true)
  })

  it('a missing other command, or agy output without an error, is not a hit', () => {
    expect(hasAgyNotFoundLine('bash: gemini: command not found')).toBe(false)
    expect(hasAgyNotFoundLine('bash: agyx: command not found')).toBe(false)
    expect(hasAgyNotFoundLine('agy 1.5.20\r\nDo you trust the contents of this project?')).toBe(false)
    // the match is per line: agy on one line, an error about something else on another
    expect(hasAgyNotFoundLine('$ agy\r\nfoo: command not found')).toBe(false)
  })
})

describe('AgyNotFoundWatcher (T0986)', () => {
  it('reports once, also when the message is split across chunks, then stops watching', () => {
    let t = 0
    const w = new AgyNotFoundWatcher(() => t)
    w.watch('a')
    expect(w.output('a', 'bash: ag')).toBe(false)
    t = 1000
    expect(w.output('a', 'y: command \x1b[31mnot\x1b[0m found\r\n')).toBe(true)
    expect(w.isWatching('a')).toBe(false)
    expect(w.output('a', 'bash: agy: command not found\r\n')).toBe(false)
  })

  it('only watched tabs; the window ends the watch; agy opening its UI ends the watch', () => {
    let t = 0
    const w = new AgyNotFoundWatcher(() => t)
    expect(w.output('x', 'bash: agy: command not found')).toBe(false)
    w.watch('late')
    t = AGY_NOT_FOUND_WINDOW_MS + 1
    expect(w.output('late', 'bash: agy: command not found')).toBe(false)
    expect(w.isWatching('late')).toBe(false)
    w.watch('ui')
    expect(w.output('ui', '\x1b[?1049h\x1b[Hagy: command not found')).toBe(false)
    expect(w.isWatching('ui')).toBe(false)
    expect(AGY_NOT_FOUND_WINDOW_MS).toBe(LAUNCH_COMMAND_DELAY_MS + 10_000)
  })
})

describe('subscribeAgyNotFound + the launch command observer (T0986)', () => {
  function fakePty() {
    let cb: ((id: string, data: string) => void) | null = null
    const unsubscribe = vi.fn(() => { cb = null })
    return {
      api: { onOutput: vi.fn((c: (id: string, data: string) => void) => { cb = c; return unsubscribe }) },
      emit: (id: string, data: string) => cb?.(id, data),
      unsubscribe,
      subscribed: () => cb !== null,
    }
  }
  const launchApi = { write: vi.fn(async () => undefined), launchCommand: vi.fn(async () => ({ ok: true })) }

  it('an agy launch command is watched; the not-found output calls every listener once', () => {
    vi.useFakeTimers()
    const pty = fakePty()
    const l1 = vi.fn()
    const l2 = vi.fn()
    const off1 = subscribeAgyNotFound(l1, pty.api)
    const off2 = subscribeAgyNotFound(l2, pty.api)
    expect(pty.api.onOutput).toHaveBeenCalledTimes(1)

    sendLaunchCommand('agy-tab', 'agy\r', launchApi)
    sendLaunchCommand('gemini-tab', 'gemini\r', launchApi)
    pty.emit('gemini-tab', 'bash: agy: command not found\r\n') // not an agy launch
    pty.emit('agy-tab', 'bash: agy: command not found\r\n')
    pty.emit('agy-tab', 'bash: agy: command not found\r\n')
    expect(l1.mock.calls).toEqual([['agy-tab']])
    expect(l2.mock.calls).toEqual([['agy-tab']])

    off1()
    expect(pty.unsubscribe).not.toHaveBeenCalled()
    off2()
    expect(pty.unsubscribe).toHaveBeenCalledTimes(1)
    // the observer is gone: a later agy launch is not watched by anyone
    sendLaunchCommand('agy-tab', 'agy\r', launchApi)
    expect(pty.subscribed()).toBe(false)
  })

  it('the observer changes nothing about the launch (same command, same delay), even when it throws', async () => {
    vi.useFakeTimers()
    const api = { write: vi.fn(async () => undefined), launchCommand: vi.fn(async () => ({ ok: true })) }
    setLaunchCommandObserver(() => { throw new Error('boom') })
    expect(() => sendLaunchCommand('t', 'agy\r', api)).not.toThrow()
    await vi.advanceTimersByTimeAsync(LAUNCH_COMMAND_DELAY_MS - 1)
    expect(api.launchCommand).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(api.launchCommand).toHaveBeenCalledWith('t', 'agy\r')
    expect(api.write).not.toHaveBeenCalled()
  })

  it('a listener that throws does not stop another', () => {
    const pty = fakePty()
    const good = vi.fn()
    const off1 = subscribeAgyNotFound(() => { throw new Error('x') }, pty.api)
    const off2 = subscribeAgyNotFound(good, pty.api)
    sendLaunchCommand('a', 'agy\r', launchApi)
    pty.emit('a', "'agy' is not recognized as an internal or external command,\r\n")
    expect(good).toHaveBeenCalledWith('a')
    off1()
    off2()
  })
})

describe('WorkspaceView wiring (T0986, source guard)', () => {
  const view = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'WorkspaceView.tsx'), 'utf8')
  it('subscribes once, only toasts its own tabs, with the install command of the host', () => {
    expect(view.match(/subscribeAgyNotFound\(/g)?.length).toBe(1)
    expect(view).toMatch(/if \(!hint\.ids\.has\(terminalId\)\) return/)
    expect(view).toMatch(/agyInstallCommand\(platform\)/)
    expect(view).toMatch(/t\('toast\.antigravityCli\.notFound', \{ command \}\)/)
  })
})

describe('locales (T0986)', () => {
  it('every locale has toast.antigravityCli.notFound with {{command}}', () => {
    for (const lang of ['en', 'zh-TW', 'zh-CN']) {
      const json = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'locales', `${lang}.json`), 'utf8'))
      expect(json.toast.antigravityCli.notFound, lang).toContain('{{command}}')
    }
  })
})
