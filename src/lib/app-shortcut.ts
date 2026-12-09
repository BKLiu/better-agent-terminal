/** Application shortcuts use Command on macOS; Control stays available to the shell. */
export function appShortcutModifier(event: Pick<KeyboardEvent, 'metaKey' | 'ctrlKey'>, platform: string): boolean {
  return platform === 'darwin' ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey
}
