/**
 * BUG-256 / T1037: the agy trust arg when the dispatch shell is Windows PowerShell 5.1.
 *
 *   - `isWindowsPowerShell`: `powershell.exe` (any path) / `powershell` in a Windows path → true; pwsh 7, cmd,
 *     POSIX shells, a bare `powershell` and a POSIX `powershell` (Linux / macOS = PowerShell 7) → false
 *   - `escapeQuotesForWindowsPowerShellNativeArg`: each `"` escaped by the Windows command-line rules
 *   - `buildAgyPromptCommand({ windowsPowerShell: true })` with the `pwsh` family: the JSON with `\"` and
 *     whitespace written as a JSON `\u` escape, single-quoted for PowerShell; what 5.1 hands agy parses back to
 *     the exact trust JSON (5.1's legacy native passing + `CommandLineToArgvW` modelled below; the real
 *     `powershell.exe` run is in the T1037 report and docs/agent-guide/antigravity-cli.md)
 *   - unchanged: no `windowsPowerShell` / false, and pwsh 7 / cmd / posix even with `windowsPowerShell: true`;
 *     custom `--settings` → no trust arg; no cwd → no trust arg
 */
import { describe, expect, it } from 'vitest'
import { agyTrustArg, agyTrustSettingsArgForWindowsPowerShell, agyTrustSettingsJson, buildAgyPromptCommand } from '../agy-dispatch-command'
import { escapeQuotesForWindowsPowerShellNativeArg, isWindowsPowerShell } from '../../utils/shell-quote'

const BS = String.fromCharCode(92) // one backslash, built in code (no escapes in this file's literals)
const Q = '"'
/** `\"` — an escaped quote on a Windows command line. */
const EQ = BS + Q

const WIN_CWD = 'D:' + BS + 'work' + BS + 'repo'

/** The value a PowerShell single-quoted literal holds (`''` → `'`). */
function psSingleQuotedValue(literal: string): string {
  expect(literal.startsWith("'") && literal.endsWith("'")).toBe(true)
  return literal.slice(1, -1).replace(/''/g, "'")
}

/** Windows PowerShell 5.1 legacy native passing: a value with no whitespace goes on the command line as it is. */
function ps51CommandLineSegment(value: string): string {
  expect(/[\s\x85]/.test(value)).toBe(false)
  return value
}

/** `CommandLineToArgvW` for one argument (no whitespace): `\"` → `"`, 2n backslashes + `"` → n + a quote toggle. */
function commandLineToArg(segment: string): string {
  let out = ''
  let inQuotes = false
  for (let i = 0; i < segment.length; i++) {
    if (segment[i] === BS) {
      let n = 0
      while (segment[i] === BS) { n++; i++ }
      if (segment[i] === Q) {
        out += BS.repeat(Math.floor(n / 2))
        if (n % 2 === 1) out += Q
        else inQuotes = !inQuotes
      } else {
        out += BS.repeat(n)
        i--
      }
      continue
    }
    if (segment[i] === Q) { inQuotes = !inQuotes; continue }
    out += segment[i]
  }
  expect(inQuotes).toBe(false)
  return out
}

/** What agy receives from 5.1 for BAT's `--settings <literal>` arg. */
function receivedBy51(trustArg: string): string {
  expect(trustArg.startsWith('--settings ')).toBe(true)
  return commandLineToArg(ps51CommandLineSegment(psSingleQuotedValue(trustArg.slice('--settings '.length))))
}

describe('isWindowsPowerShell', () => {
  it('powershell.exe (any path) and powershell in a Windows path → true', () => {
    for (const shell of [
      'powershell.exe',
      'POWERSHELL.EXE',
      'C:' + BS + 'Windows' + BS + 'System32' + BS + 'WindowsPowerShell' + BS + 'v1.0' + BS + 'powershell.exe',
      '"C:/Windows/System32/WindowsPowerShell/v1.0/powershell.exe"',
      'C:/Windows/System32/WindowsPowerShell/v1.0/powershell',
    ]) expect(isWindowsPowerShell(shell), shell).toBe(true)
  })

  it('pwsh 7, cmd, POSIX shells, a bare / POSIX powershell, empty → false', () => {
    for (const shell of [
      'pwsh.exe', 'pwsh', 'C:/Program Files/PowerShell/7/pwsh.exe', 'cmd.exe', 'C:/Program Files/Git/bin/bash.exe',
      '/bin/bash', 'powershell', '/snap/bin/powershell', '/usr/bin/powershell', '', undefined, null,
    ]) expect(isWindowsPowerShell(shell), String(shell)).toBe(false)
  })
})

describe('escapeQuotesForWindowsPowerShellNativeArg', () => {
  it('a quote → \\" ; n backslashes before a quote → 2n + 1; other backslashes stay', () => {
    expect(escapeQuotesForWindowsPowerShellNativeArg('{' + Q + 'a' + Q + '}')).toBe('{' + EQ + 'a' + EQ + '}')
    expect(escapeQuotesForWindowsPowerShellNativeArg('x' + BS + Q)).toBe('x' + BS.repeat(3) + Q)
    expect(escapeQuotesForWindowsPowerShellNativeArg('x' + BS + BS + Q)).toBe('x' + BS.repeat(5) + Q)
    expect(escapeQuotesForWindowsPowerShellNativeArg('a' + BS + 'b')).toBe('a' + BS + 'b')
    for (const value of ['{' + Q + 'k' + Q + ':' + Q + BS + BS + Q + '}', Q + BS + 'n' + Q]) {
      expect(commandLineToArg(escapeQuotesForWindowsPowerShellNativeArg(value))).toBe(value)
    }
  })
})

describe('the agy trust arg for Windows PowerShell 5.1', () => {
  it('the dispatch command: \\" inside, single-quoted, the rest of the H-6 command unchanged', () => {
    const built = buildAgyPromptCommand({ baseCommand: 'agy', cwd: WIN_CWD, extraArgs: '--mode accept-edits', prompt: '/ct-exec T1037', shellFamily: 'pwsh', windowsPowerShell: true })
    expect(built).toEqual({
      command: "agy --settings '{" + EQ + 'trustedWorkspaces' + EQ + ':[' + EQ + 'D:/work/repo' + EQ + "]}' --mode accept-edits -i '/ct-exec T1037'",
      trust: 'cwd',
    })
  })

  it('whitespace in the cwd → a JSON \\u escape (no whitespace reaches 5.1); a quote in the path is doubled', () => {
    const spaced = 'D:' + BS + 'my work' + BS + 'repo'
    expect(agyTrustSettingsArgForWindowsPowerShell(spaced)).toBe('{' + EQ + 'trustedWorkspaces' + EQ + ':[' + EQ + 'D:/my' + BS + 'u0020work/repo' + EQ + ']}')
    expect(agyTrustArg("C:" + BS + "O'Neil x", '', 'pwsh', true).arg)
      .toBe("--settings '{" + EQ + 'trustedWorkspaces' + EQ + ':[' + EQ + "C:/O''Neil" + BS + 'u0020x' + EQ + "]}'")
  })

  it('what 5.1 hands agy is exactly the trust JSON (space, quote, CJK, NBSP, ideographic space, tab-like)', () => {
    const cwds = [
      WIN_CWD,
      'D:' + BS + 'my work' + BS + 'repo',
      'C:' + BS + "O'Neil" + BS + 'x',
      'D:' + BS + '專案 資料' + BS + 'T1037',
      'D:' + BS + 'a' + String.fromCharCode(0xa0) + 'b' + String.fromCharCode(0x3000) + 'c' + String.fromCharCode(0x85) + 'd',
      'D:' + BS + 'a  b' + BS,
      '//server/share/a b',
    ]
    for (const cwd of cwds) {
      const arg = agyTrustArg(cwd, null, 'pwsh', true).arg!
      const received = receivedBy51(arg)
      expect(JSON.parse(received), cwd).toEqual(JSON.parse(agyTrustSettingsJson(cwd)))
      expect(JSON.parse(received).trustedWorkspaces, cwd).toEqual([cwd.replace(/\\/g, '/')])
    }
  })

  it('unchanged without windowsPowerShell, and for pwsh 7 / cmd / posix even with it', () => {
    const base = { baseCommand: 'agy', cwd: WIN_CWD, extraArgs: '', prompt: '/ct-exec T1037' }
    expect(buildAgyPromptCommand({ ...base, shellFamily: 'pwsh' }).command)
      .toBe(`agy --settings '{"trustedWorkspaces":["D:/work/repo"]}' -i '/ct-exec T1037'`)
    expect(buildAgyPromptCommand({ ...base, shellFamily: 'pwsh', windowsPowerShell: false }).command)
      .toBe(`agy --settings '{"trustedWorkspaces":["D:/work/repo"]}' -i '/ct-exec T1037'`)
    expect(buildAgyPromptCommand({ ...base, shellFamily: 'posix', windowsPowerShell: true }).command)
      .toBe(`agy --settings '{"trustedWorkspaces":["D:/work/repo"]}' -i '/ct-exec T1037'`)
    expect(buildAgyPromptCommand({ ...base, shellFamily: 'cmd', windowsPowerShell: true }).command)
      .toBe('agy --settings "{' + EQ + 'trustedWorkspaces' + EQ + ':[' + EQ + 'D:/work/repo' + EQ + ']}" -i "/ct-exec T1037"')
    expect(agyTrustArg(WIN_CWD, '', 'pwsh').arg).toBe(`--settings '{"trustedWorkspaces":["D:/work/repo"]}'`)
  })

  it('custom --settings → no trust arg; no cwd → no trust arg (5.1 too)', () => {
    expect(agyTrustArg(WIN_CWD, '--settings my.json', 'pwsh', true)).toEqual({ arg: null, decision: 'skipped(user-settings-arg)' })
    expect(agyTrustArg('  ', '', 'pwsh', true)).toEqual({ arg: null, decision: 'skipped(no-cwd)' })
    expect(buildAgyPromptCommand({ baseCommand: 'agy', cwd: WIN_CWD, extraArgs: '--settings=x.json', prompt: '/ct-exec T1', shellFamily: 'pwsh', windowsPowerShell: true }))
      .toEqual({ command: "agy --settings=x.json -i '/ct-exec T1'", trust: 'skipped(user-settings-arg)' })
  })
})
