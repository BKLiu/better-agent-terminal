/**
 * PLAN-071 P1 / T0986: the hint shown when an Antigravity CLI tab cannot start `agy`.
 *
 * BAT does not ship agy (D535) and installs nothing. When the shell of a tab answers its agy
 * launch command with "command not found" (or the cmd / pwsh / localized form), the workspace view
 * shows one toast with the official install command. Nothing is typed into the tab, nothing is
 * downloaded, and the tab is left as it is.
 *
 *   - watch: every launch command `sendLaunchCommand` sends (new / restored / ⏻ restarted tab),
 *     through `setLaunchCommandObserver`; only a command whose file name is `agy` is watched
 *   - match: within `AGY_NOT_FOUND_WINDOW_MS`, a line of the tab's output (ANSI stripped) that names
 *     `agy` and has one of `AGY_NOT_FOUND_PATTERNS`; the watch ends on the first match, when agy
 *     opens its full-screen UI (`ESC [ ? 1049 h`), or when the window is over
 *   - only reads the output (`pty.onOutput`); never writes to the PTY, never logs the output
 *
 * The install commands are the ones on the official quickstart (checked 2026-11-29,
 * https://antigravity.google/docs/getting-started?tab=cli).
 */
import { commandFileName } from './external-terminal-title'
import { LAUNCH_COMMAND_DELAY_MS, setLaunchCommandObserver } from './launch-command'

export const AGY_COMMAND = 'agy'

export const AGY_INSTALL_COMMANDS = Object.freeze({
  /** Windows PowerShell; installs `%LOCALAPPDATA%\agy\bin\agy.exe` and adds it to the user PATH. */
  windows: 'irm https://antigravity.google/cli/install.ps1 | iex',
  /** macOS / Linux; installs `~/.local/bin/agy`. */
  posix: 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
})

/** The install command for a host platform (`process.platform` values); not win32 → the posix one. */
export function agyInstallCommand(hostPlatform: string | undefined): string {
  return hostPlatform === 'win32' ? AGY_INSTALL_COMMANDS.windows : AGY_INSTALL_COMMANDS.posix
}

/**
 * T0993: the assignment a Git Bash (MSYS) tower tab's launch command starts with (`msysArgConvExclusionPrefix`,
 * src/utils/shell-quote.ts) — skipped, so `agy` after it is still the command.
 */
const MSYS_EXCLUSION_PREFIX = /^MSYS2_ARG_CONV_EXCL="(?:[^"\\]|\\.)*"\s+/

/** Whether a launch command (with its `\r`) starts agy (`agy …`, `agy.exe …`, a path to it). */
export function isAgyLaunchCommand(data: string): boolean {
  return commandFileName(data.replace(/[\r\n]+$/, '').replace(MSYS_EXCLUSION_PREFIX, '')).toLowerCase() === AGY_COMMAND
}

/** The launch command's delay plus 10 s for the shell to answer (the T0600 launch-suspect window). */
export const AGY_NOT_FOUND_WINDOW_MS = LAUNCH_COMMAND_DELAY_MS + 10_000
const MAX_WATCH_CHARS = 8_192

/** What a shell prints for a missing command: bash / zsh / dash / fish, cmd, pwsh (en, zh-TW, zh-CN). */
export const AGY_NOT_FOUND_PATTERNS: readonly RegExp[] = [
  /command not found/i,
  /:\s*not found/i,
  /unknown command/i,
  /is not recognized as/i,
  /CommandNotFoundException/,
  /不是內部或外部命令/,
  /不是内部或外部命令/,
  // pwsh zh-TW (T0986 live, pwsh 7): `agy: 無法將 'agy' 字詞辨識為 Cmdlet、函式、指令檔或可執行程式的名稱。`
  /無法將.*辨識/,
  /無法辨識/,
  /无法将.*识别/,
]

// eslint-disable-next-line no-control-regex
const ANSI_SEQUENCE = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-_]/g
const ALT_SCREEN_ON = '\x1b[?1049h'
const AGY_WORD = /(^|[^A-Za-z0-9_.-])agy(\.exe)?([^A-Za-z0-9_-]|$)/i

/** Whether `text` (ANSI stripped) has a line saying the shell could not find `agy`. */
export function hasAgyNotFoundLine(text: string): boolean {
  return text.split(/\r\n|\r|\n/).some(line => AGY_WORD.test(line) && AGY_NOT_FOUND_PATTERNS.some(p => p.test(line)))
}

/** Per-tab watches; pure apart from the injected clock. */
export class AgyNotFoundWatcher {
  private readonly watches = new Map<string, { since: number; text: string }>()

  constructor(private readonly now: () => number = () => Date.now()) {}

  watch(id: string): void {
    this.watches.set(id, { since: this.now(), text: '' })
  }

  /** Feeds output of tab `id`; true once, when it says agy is not found (the watch then ends). */
  output(id: string, data: string): boolean {
    const watch = this.watches.get(id)
    if (!watch) return false
    if (this.now() - watch.since > AGY_NOT_FOUND_WINDOW_MS || data.includes(ALT_SCREEN_ON)) {
      this.watches.delete(id)
      return false
    }
    watch.text = `${watch.text}${data.replace(ANSI_SEQUENCE, '')}`.slice(-MAX_WATCH_CHARS)
    if (!hasAgyNotFoundLine(watch.text)) return false
    this.watches.delete(id)
    return true
  }

  isWatching(id: string): boolean {
    return this.watches.has(id)
  }

  clear(): void {
    this.watches.clear()
  }
}

export interface AgyHintPtyApi {
  onOutput: (callback: (id: string, data: string) => void) => () => void
}

type AgyNotFoundListener = (terminalId: string) => void

const listeners = new Set<AgyNotFoundListener>()
let active: { watcher: AgyNotFoundWatcher; unsubscribe: () => void } | null = null

/**
 * Calls `listener(terminalId)` when an agy tab's shell says agy is not found. The first subscriber
 * starts the observer and the output listener, the last unsubscribe removes both.
 */
export function subscribeAgyNotFound(
  listener: AgyNotFoundListener,
  api: AgyHintPtyApi = window.electronAPI.pty,
  now?: () => number,
): () => void {
  listeners.add(listener)
  if (!active) {
    const watcher = new AgyNotFoundWatcher(now)
    setLaunchCommandObserver((id, data) => {
      if (isAgyLaunchCommand(data)) watcher.watch(id)
    })
    const unsubscribeOutput = api.onOutput((id, data) => {
      if (!watcher.output(id, data)) return
      for (const l of [...listeners]) {
        try {
          l(id)
        } catch {
          // a listener never affects another
        }
      }
    })
    active = { watcher, unsubscribe: unsubscribeOutput }
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0 || !active) return
    setLaunchCommandObserver(null)
    active.unsubscribe()
    active.watcher.clear()
    active = null
  }
}
