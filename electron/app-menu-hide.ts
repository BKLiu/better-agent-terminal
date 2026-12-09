/**
 * macOS Cmd+H / Cmd+Opt+H only work when the application menu carries the matching
 * roles. The first submenu is the app menu on macOS, so these go there, just above
 * Quit. Other platforms have no such items.
 */
export function appMenuHideItems(platform: NodeJS.Platform): Electron.MenuItemConstructorOptions[] {
  if (platform !== 'darwin') return []
  return [
    { type: 'separator' },
    { role: 'hide' },
    { role: 'hideOthers' },
    { role: 'unhide' },
  ]
}
