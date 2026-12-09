/** macOS app menu carries Hide / Hide Others / Show All so Cmd+H works. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { appMenuHideItems } from '../app-menu-hide'

describe('appMenuHideItems', () => {
  it('darwin gets a separator then hide, hideOthers, unhide roles', () => {
    expect(appMenuHideItems('darwin')).toEqual([
      { type: 'separator' },
      { role: 'hide' },
      { role: 'hideOthers' },
      { role: 'unhide' },
    ])
  })

  it.each(['win32', 'linux'] as const)('%s gets no items', platform => {
    expect(appMenuHideItems(platform)).toEqual([])
  })

  it('main.ts puts the items in the first (app) submenu, above Quit', () => {
    const src = readFileSync(resolve(__dirname, '../main.ts'), 'utf8')
    const start = src.indexOf('function buildMenu()')
    expect(start).toBeGreaterThan(-1)
    const body = src.slice(start, src.indexOf('Menu.setApplicationMenu(menu)', start))
    const firstSubmenu = body.slice(body.indexOf('submenu: ['), body.indexOf("label: 'Edit'"))
    const hide = firstSubmenu.indexOf('...appMenuHideItems(process.platform)')
    const quit = firstSubmenu.indexOf("{ role: 'quit' }")
    expect(hide).toBeGreaterThan(-1)
    expect(quit).toBeGreaterThan(hide)
    expect(body.match(/appMenuHideItems\(/g)).toHaveLength(1)
  })
})
