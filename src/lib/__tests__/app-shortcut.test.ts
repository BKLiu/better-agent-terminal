import { describe, expect, it } from 'vitest'
import { appShortcutModifier } from '../app-shortcut'
describe('appShortcutModifier', () => {
  it.each(['darwin', 'win32', 'linux'])('%s keeps the other platform modifier out', platform => {
    expect(appShortcutModifier({ ctrlKey: true, metaKey: false }, platform)).toBe(platform !== 'darwin')
    expect(appShortcutModifier({ ctrlKey: false, metaKey: true }, platform)).toBe(platform === 'darwin')
    expect(appShortcutModifier({ ctrlKey: false, metaKey: false }, platform)).toBe(false)
    expect(appShortcutModifier({ ctrlKey: true, metaKey: true }, platform)).toBe(false)
  })
})
