// T1076 (PLAN-064 / T0827 〈待實機驗收〉 4): on a non-Linux host the Linux CJK / emoji font check does
// nothing — no `[font-check]` line in the debug log, `font-check:get` answers `unknown(not-linux)`, and no
// font hint dialog appears.
//
// Isolated source build (`npx vite build` first) or a packaged build via BAT_E2E_EXECUTABLE, see
// fixtures/electron-isolation.ts. Waits past LINUX_FONT_CHECK_DELAY_MS (5 s) so a scheduled check would
// already have logged. Skipped on Linux (the check runs there by design).

import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { closeIsolated, launchIsolated, testLogger, type IsolatedInstance } from './fixtures/electron-isolation'

const log = testLogger('t1076-font')
const WAIT_PAST_DELAY_MS = 8_000

function debugLogText(userData: string): string {
  const dir = path.join(userData, 'Logs')
  if (!fs.existsSync(dir)) return ''
  return fs.readdirSync(dir)
    .filter(f => /^debug-.*\.log$/.test(f))
    .map(f => fs.readFileSync(path.join(dir, f), 'utf8'))
    .join('\n')
}

test('non-Linux: no font check, no [font-check] log line, no hint dialog', async () => {
  test.skip(process.platform === 'linux', 'Linux runs the check by design')
  test.setTimeout(120_000)
  let inst: IsolatedInstance | undefined
  try {
    inst = await launchIsolated('t1076-font', log)
    const { win, userData } = inst
    await win.waitForTimeout(WAIT_PAST_DELAY_MS)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await win.evaluate(() => (window as any).electronAPI.fontCheck.get())
    log(`font-check:get = ${JSON.stringify(result)}`)
    const text = debugLogText(userData)
    const fontLines = text.split(/\r?\n/).filter(l => l.includes('[font-check]'))
    log(`debug log ${text.length} chars, [font-check] lines: ${fontLines.length}`)
    const dialogs = await win.locator('.linux-font-hint-dialog').count()
    log(`hint dialogs: ${dialogs}`)
    expect(text.length).toBeGreaterThan(0)
    expect(fontLines).toEqual([])
    expect(JSON.stringify(result)).toContain('not-linux')
    expect(dialogs).toBe(0)
  } finally {
    await closeIsolated(inst, log)
  }
})
