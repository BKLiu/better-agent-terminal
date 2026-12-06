#!/usr/bin/env node
// scripts/bat-terminal.mjs
// BAT internal terminal creation via WebSocket RemoteServer
// Zero external dependencies — Node.js 18+ built-in modules only
//
// Usage:
//   node scripts/bat-terminal.mjs --prompt "/ct-exec T0131"
//   node scripts/bat-terminal.mjs --skill ct-exec --workorder T0131
//   node scripts/bat-terminal.mjs --agent codex-cli --prompt "/ct-exec T0131"
//   node scripts/bat-terminal.mjs echo hello
//   node scripts/bat-terminal.mjs --cwd /tmp echo hello
//   node scripts/bat-terminal.mjs --notify-id <tower-id> --prompt "/ct-exec T0133"
//     └─ Injects BAT_TOWER_TERMINAL_ID=<tower-id> into the new PTY's env,
//        allowing Worker to notify Tower on completion via bat-notify.mjs.
//   node scripts/bat-terminal.mjs --workspace <workspace-id> --prompt "/ct-exec T0137"
//     └─ Explicitly allocate the new PTY to the given workspace tab list.
//        Omitted → PTY lands in the currently active workspace (T0137/BUG-031).
//        T0523/BUG-129: when BAT knows the --notify-id terminal, its workspace wins
//        (the Tower shell's BAT_WORKSPACE_ID can be stale); --workspace is the fallback.
//   node scripts/bat-terminal.mjs --close-worker T0535 --notify-id "$BAT_TERMINAL_ID" [--delay-ms 10000]
//     └─ PLAN-041 / T0535: close the Worker tab this Tower dispatched for T0535 (no tab is
//        created). Exit 0 scheduled / 3 NOT_FOUND / 4 NOT_OWNER / 5 AMBIGUOUS / 6 BUSY / 1 other.
//        T0545 / D145: BAT waits for the tab to go quiet instead of answering BUSY (6 stays
//        for older BATs).
//   node scripts/bat-terminal.mjs --skill ct-exec --workorder T0583 --isolation worktree
//     └─ PLAN-047 W1 / T0583: run the Worker in its own git worktree
//        (<repo parent>/.bat-worktrees/<repo>/T0583, branch ct/T0583). Exit 7 = worktree failed.
//   node scripts/bat-terminal.mjs --close-worker T0583 --notify-id "$BAT_TERMINAL_ID" --worktree remove
//     └─ T0583: once the tab is closed, remove its worktree (archive: + rename the branch).
//   node scripts/bat-terminal.mjs --set-role tower [--mode yolo] [--terminal-id <id>] [--agent claude]
//     └─ T0562 / D147: title this tab (default $BAT_TERMINAL_ID) `<agent> · Tower` (no tab is
//        created; a name the user gave the tab is kept). Exit 0 done / 3 NOT_FOUND / 1 other.
//   node scripts/bat-terminal.mjs --worktree-status T0585 --notify-id "$BAT_TERMINAL_ID"
//     └─ PLAN-047 W1-2 / T0585: one line of JSON — the worktree status of the Worker this Tower
//        dispatched for T0585 (without T####: this tab's own). Read-only. Exit 0 / 3 NOT_FOUND /
//        4 NOT_OWNER / 5 AMBIGUOUS / 1 other.
//   node scripts/bat-terminal.mjs --notify-id "$BAT_TERMINAL_ID" --skill ct-exec --workorder T0600 --wait-started 30000
//     └─ T0600 (D154): after creating the tab, wait (at most the given ms) until its claude has
//        started (`SessionStart` hook; T0621: a codex >= 0.163.0, its first OSC 7501). Exit 0 +
//        "started: <ISO>" / "started: unknown" (no signal: an older codex, no hooks…) / 8
//        LAUNCH_UNCONFIRMED + "started: unconfirmed" (the tab is kept).
//   node scripts/bat-terminal.mjs --answer q-0123abcd-0123456789abcdef --notify-id "$BAT_TERMINAL_ID" [--choice 1] < answer.txt
//     └─ PLAN-048 / T0608: answer a question one of this Tower's Workers asked (bat-notify.mjs --ask).
//        The answer text comes on stdin only (argv is logged). Exit 0 answered / 3 NOT_FOUND (incl.
//        LOST) / 4 NOT_OWNER / 9 CLOSED (answered, cancelled or expired already) / 1 other.
//
// Options:
//   --help, -h     Show help
//   --version      Show version

import { connect as tlsConnect } from 'tls'
import { randomBytes } from 'crypto'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { logEvent, snapshotBatEnv } from './_bat-logger.mjs'
import { loadTrustedFingerprint } from './_bat-cert.mjs'
import { connectWithRetry } from './_bat-connect-retry.mjs'

// T0192: Log the entry point before any parsing, so even fast-path help/version
// invocations show up in diagnostics. argv is recorded verbatim (contains no
// secrets; BAT_REMOTE_TOKEN is in env not argv).
logEvent('bat-terminal', 'invoke', {
  argv: process.argv.slice(2),
  env: snapshotBatEnv(),
})

// ── Version (read from package.json, fallback on failure) ──

const VERSION = (() => {
  try {
    const here = dirname(fileURLToPath(import.meta.url))
    return JSON.parse(readFileSync(join(here, '..', 'package.json'), 'utf-8')).version || '0.0.0'
  } catch {
    return '0.0.0'
  }
})()

// ── MSYS2 path-conversion workaround (BUG-030) ──
// Git Bash (MSYS2) on Windows auto-converts `/`-prefixed arguments to Windows
// paths by prepending the Git install directory (e.g. `/ct-exec T0136` becomes
// `C:/Program Files/Git/ct-exec T0136`). This corrupts slash-commands passed
// to this script. Detect the pollution pattern and restore the original `/`-
// prefixed argument. No-op on non-Windows and for arguments that don't match.
if (process.platform === 'win32') {
  const MSYS_GIT_PREFIX_RE = /^[A-Za-z]:[\/\\](Program Files[\/\\]Git|msys64|git)[\/\\](.*)$/
  process.argv = process.argv.map((arg) => {
    const m = arg.match(MSYS_GIT_PREFIX_RE)
    return m ? '/' + m[2].replace(/\\/g, '/') : arg
  })
}

// ── Help / version (handled before env check so they work universally) ──

const HELP_TEXT = `Usage: bat-terminal.mjs [options] <command> [args...]
       bat-terminal.mjs [options] --prompt <text>
       bat-terminal.mjs [options] --skill <name> --workorder <T####> [--isolation worktree] [--wait-started <ms>]
       bat-terminal.mjs --close-worker <T####> --notify-id <id> [--delay-ms <n>] [--worktree keep|remove|archive]
       bat-terminal.mjs --set-role tower [--mode yolo|ask|off|on] [--terminal-id <id>] [--agent <id>]
       bat-terminal.mjs --worktree-status [<T####> --notify-id <id>]
       bat-terminal.mjs --answer <question id> --notify-id <id> [--choice <n>] < answer.txt
       bat-terminal.mjs --new-conversation [--now] [--countdown <seconds>]

Open a new BAT terminal and run either a raw command or the selected/default agent with a prompt.
With --close-worker, close the Worker tab a Tower dispatched instead (no terminal is created).
With --set-role, give an existing tab a role instead (no terminal is created).
With --worktree-status, print an isolated Worker's worktree status instead (read-only).
With --answer, answer a question of one of this Tower's Workers instead (no terminal is created).
With --new-conversation, ask BAT to restart this Claude Tower tab in a new conversation (no terminal is created).

Options:
  --cwd <path>           Working directory for the new terminal
  --notify-id <id>       Target terminal ID for Worker→Tower notification binding
  --workspace <id>       Explicit workspace allocation target (the --notify-id
                         terminal's own workspace wins when BAT knows it)
  --agent <id|default>   Agent definition for --prompt mode (default: default);
                         shorthands such as codex / claude map to codex-cli / claude-cli
  --prompt <text>        Start the selected/default agent with this prompt
  --skill <name>         Agent-neutral Control Tower skill name (ct-exec|ct-done)
  --workorder <T####>    Work order ID for --skill mode (optional [A-Z]{2,4}- prefix, e.g. CP-T0113)
  --mode <value>         CT mode for Worker (yolo|ask|off|on); injects CT_MODE env
  --interactive          Force interactive mode; injects CT_INTERACTIVE=1 env
  --no-interactive       Force non-interactive mode; injects CT_INTERACTIVE=0 env
  --isolation worktree   With --skill/--workorder (T0583): run the Worker in its own git worktree
                         <parent of the repo>/.bat-worktrees/<repo dir>/<T####> on branch ct/<T####>,
                         created from the repo's HEAD (reused when it already exists). The repo is
                         the git work tree of --cwd; the Worker starts in the same sub-directory.
                         BAT sets CT_HOME (the main checkout), CT_WORKTREE, CT_WORKTREE_BRANCH and
                         CT_WORKTREE_BASE in the Worker. Without it the Worker is not isolated.
                         Exit 7 (stderr "create: WORKTREE_FAILED"): the worktree could not be
                         prepared (not a git repository, the location is taken, git failed);
                         no terminal is created.
  --wait-started <ms>    T0600: after the terminal is created, wait at most <ms> (0-120000; more is
                         cut to 120000) until its agent has started: claude runs BAT's SessionStart
                         hook; codex (T0621, 0.163.0 or newer) prints its first state sequence
                         (OSC 7501). Needs --notify-id (the Tower's own terminal ID: the Tower may
                         only query its own Workers). stdout gets one more line after the others:
                           "  started: <ISO time>"   started -> exit 0
                           "  started: unknown"      this tab cannot tell (a codex older than 0.163.0
                                                     or whose version BAT cannot read, raw <command>,
                                                     BAT hooks not injected or turned off by claude's
                                                     settings, a BAT that cannot answer) -> exit 0;
                                                     stderr "wait-started: <CODE>" says why
                           "  started: unconfirmed"  not started within <ms> (e.g. codex waits on
                                                     "Trust this folder?"), or the terminal ended
                                                     first -> exit 8, stderr "create: LAUNCH_UNCONFIRMED";
                                                     the terminal is NOT closed
                         Without it nothing changes (no wait, no "started:" line). A BAT whose
                         helper does not know it exits 1 with "Unknown option '--wait-started'"
                         and creates no terminal.
  --help, -h             Show this help message
  --version              Show version

Close a Worker tab (PLAN-041):
  --close-worker <T####> Close the Worker tab the --notify-id Tower dispatched for this work
                         order (same ID format as --workorder). BAT checks that the tab is
                         that Tower's Worker and that exactly one tab matches; it closes the tab
                         like the tab's x button (no confirm, worktree kept). If the tab is
                         still printing when the delay is up, BAT waits until it has been quiet
                         for 5 s (at most 60 s more; still printing then -> the tab is kept).
                         Cannot be combined with the options above
                         that create a terminal (--cwd, --workspace, --agent, --prompt, --skill,
                         --workorder, --mode, --interactive, --no-interactive, <command>).
  --notify-id <id>       Required with --close-worker: the Tower's own terminal ID ($BAT_TERMINAL_ID)
  --delay-ms <n>         Close after n ms (default 0; BAT clamps to 0-300000). Typing into the
                         tab during the delay or the quiet wait cancels the close; output
                         does not.
  --worktree <mode>      With --close-worker (T0583): keep (default) | remove | archive the
                         Worker's worktree (--isolation worktree) once the tab is closed. remove:
                         git worktree remove (never forced: uncommitted changes keep it), the
                         branch stays; archive: also renames the branch to ct-archive/<T####>.
                         A cancelled close keeps it. Ignored for a Worker that is not isolated.
                         The result is in the BAT log only (it happens after this exits).
  Exit codes: 0 scheduled (closed when --delay-ms 0 and the tab is quiet) / 3 NOT_FOUND /
              4 NOT_OWNER / 5 AMBIGUOUS / 6 BUSY / 1 usage error, connection failure or BAT
              too old. stderr also prints "close-worker: <CODE>". 6 BUSY comes only from a
              BAT before 0.6.1-pre.4 (it refused a tab that printed in the last 5 s); a newer
              BAT waits for quiet instead.

Give a tab a role (T0562):
  --set-role tower       Title the tab "<agent> · Tower" (e.g. "Claude CLI · Tower"). The agent
                         name comes from the tab's own agent, else --agent, else "Terminal". A
                         name the user gave the tab is kept. Cannot be combined with --close-worker,
                         --delay-ms, --notify-id or the options that create a terminal (--cwd,
                         --workspace, --prompt, --skill, --workorder, --interactive,
                         --no-interactive, <command>).
  --mode <value>         With --set-role (T0565): the Tower's CT mode (yolo|ask|off|on, any case);
                         BAT records it for the tab. Without --mode the recorded mode is kept.
  --bat-contract <n>     With --set-role (T0903): the BAT <-> CT contract the Tower speaks (a whole
                         number >= 1). BAT records it for the tab and prints "  bat-contract: 2"
                         (the highest it supports), or "  bat-contract: 2 (requested <n>:
                         unsupported)" for a newer one. Without it the recorded contract is
                         cleared (not declared) and no bat-contract line is printed. A helper
                         that does not know it exits 1 with "Unknown option '--bat-contract'".
                         T0910: then a line on BAT's claude hooks of the tab: "  hooks: ok
                         (<injected|plugin>, set <n>[, plugin-outdated])", "  hooks: none
                         (<code>)" or "  hooks: n/a (codex)" (BAT waits up to 2 s for the first
                         hook report); a BAT without it prints no hooks line.
                         T0993: then "  agent-menu: ok" when the tab is an Antigravity CLI tab
                         whose agy wrote its OSC 7501 state (the Tower may open agy's menus);
                         otherwise (claude, codex, an older BAT) no such line.
  --terminal-id <id>     The tab to set (default: $BAT_TERMINAL_ID, i.e. this tab)
  --agent <id>           With --set-role: only a hint for the agent name (claude / codex / an
                         agent id); the tab's own agent wins
  Exit codes: 0 done (title applied, or kept because the user named the tab) / 3 NOT_FOUND /
              1 usage error, connection failure, not allowed or BAT too old. stderr also prints
              "set-role: <CODE>".

Worktree status (T0585):
  --worktree-status [<T####>]
                         Print one line of JSON about the worktree of an isolated Worker
                         (--isolation worktree): isolated, path, branch, base, head, mainHead,
                         ahead, behind, dirty, changedFiles, outOfScopeFiles (changed files outside
                         the work order's affects_files; null = no work order / no field),
                         conflicts (merge-tree prediction; null = unknown), touchesCtWorkorders,
                         computedAt. A tab that is not isolated prints {"isolated":false,...}.
                         With <T####>: the Worker the --notify-id Tower dispatched for it (found as
                         --close-worker finds it); without: this tab itself (a Worker checking its
                         own worktree). Read-only: nothing is merged, checked out or committed.
                         "source" says where it came from (T0589): "live" (the running tab),
                         "exited" (the tab closed within 10 min; + "exited", "exitedAt") or "git"
                         (no tab left: the ct/<T####> branch of this Tower's own repository, found
                         by the --isolation location rules; "terminalId": null). A removed
                         worktree whose branch is left prints "worktreeMissing": true.
                         Cannot be combined with --close-worker, --delay-ms, --worktree, --set-role,
                         --terminal-id or the options that create a terminal.
  --notify-id <id>       Required with --worktree-status <T####>: the Tower's own terminal ID
  Exit codes: 0 printed (isolated or not) / 3 NOT_FOUND / 4 NOT_OWNER / 5 AMBIGUOUS / 1 usage
              error, connection failure, TIMEOUT (BAT gives up after 10 s), GIT_FAILED or BAT
              too old (UNSUPPORTED). stderr also prints "worktree-status: <CODE>".

Answer a Worker's question (PLAN-048):
  --answer <question id> Answer a question a Worker of this Tower asked (bat-notify.mjs --ask; list
                         them with the BAT MCP tool bat_list_questions). The answer text comes on
                         stdin only (UTF-8, at most 64 KiB; the command line is logged); it may be
                         empty when --choice is given. BAT keeps it in memory only; the Worker reads
                         it with bat_wait_question (nothing is typed into the Worker tab). The first
                         answer counts. stdout: "  answered: <id>"; when the question had ended:
                         "  status: <answered|cancelled|expired> [<endReason>]".
                         Cannot be combined with the other modes or the options that create a terminal.
  --notify-id <id>       Required with --answer: the Tower's own terminal ID ($BAT_TERMINAL_ID)
  --choice <n>           With --answer: the chosen option, 1-based (the stdin text is then the reason)
  Exit codes: 0 answered / 3 NOT_FOUND (stderr "answer: LOST" when BAT restarted since the question)
              / 4 NOT_OWNER / 9 CLOSED (answered, cancelled or expired already) / 1 usage error, bad
              stdin, INVALID_ARGS, connection failure or BAT too old (UNSUPPORTED). stderr also
              prints "answer: <CODE>". A helper that does not know it exits 1 with
              "Unknown option '--answer'".

Tower auto new conversation (T1053):
  --new-conversation     Ask BAT to swap this tab to a new conversation: after the current turn, the
                         idle wait (Settings, default 30 min) and a cancelable countdown (default 60 s),
                         BAT types /clear, then /control-tower once claude has a new session. Worker
                         notifications wait until the new Tower declares --set-role tower. Only for
                         this tab itself: a declared contract-2 (--bat-contract 2) Claude Tower with
                         BAT hooks ok; Settings -> Advanced must have it turned on. Returns at once.
                         Cannot be combined with the other modes, --notify-id or the options that
                         create a terminal.
  --now                  With --new-conversation: skip the idle wait and the 30 min cooldown (still
                         waits for the turn to end and runs the countdown).
  --countdown <seconds>  With --new-conversation: this countdown only (integer 5-600).
  stdout (last line): "  new-conversation: scheduled (countdown <seconds>s, source <settings|tower>)".
  Exit codes: 0 scheduled / 13 ALREADY_SCHEDULED (this tab already has one; do not resend) /
              11 DISABLED / 12 NOT_ELIGIBLE <reason> (not-contract-tower, not-claude, hooks-not-ok,
              cooldown, no-window) / 3 NOT_FOUND / 1 usage error, connection failure, a Worker tab
              (Forbidden) or BAT too old. stderr also prints "new-conversation: <CODE>".

Examples:
  node scripts/bat-terminal.mjs --prompt "/ct-exec T0001"
  node scripts/bat-terminal.mjs --skill ct-exec --workorder T0001
  node scripts/bat-terminal.mjs --agent codex-cli --prompt "/ct-exec T0001"
  node scripts/bat-terminal.mjs echo hello
  node scripts/bat-terminal.mjs --notify-id abc123 --prompt "/ct-exec T0001"
  node scripts/bat-terminal.mjs --cwd /tmp echo hello
  node scripts/bat-terminal.mjs --notify-id <id> --workspace <uuid> --mode yolo --interactive --skill ct-exec --workorder T0001
  node scripts/bat-terminal.mjs --close-worker T0001 --notify-id "$BAT_TERMINAL_ID" --delay-ms 10000
  node scripts/bat-terminal.mjs --notify-id <id> --workspace <uuid> --skill ct-exec --workorder T0001 --isolation worktree
  node scripts/bat-terminal.mjs --close-worker T0001 --notify-id "$BAT_TERMINAL_ID" --worktree remove
  node scripts/bat-terminal.mjs --set-role tower --agent claude
  node scripts/bat-terminal.mjs --set-role tower --mode yolo
  node scripts/bat-terminal.mjs --set-role tower --bat-contract 2 --mode yolo
  node scripts/bat-terminal.mjs --worktree-status T0001 --notify-id "$BAT_TERMINAL_ID"
  node scripts/bat-terminal.mjs --worktree-status
  node scripts/bat-terminal.mjs --answer q-0123abcd-0123456789abcdef --notify-id "$BAT_TERMINAL_ID" --choice 1 < answer.txt
  node scripts/bat-terminal.mjs --new-conversation --now --countdown 15
`

// T0360/BUG-082: Work order ID grammar, shared across the whole dispatch chain.
// Optional 2-4 char uppercase prefix (CT / CP / KEENBEST-style cross-project and
// delegate work orders) followed by T + digits.
// ⚠️ Three sibling copies must stay in sync — there is no module path shared
// between this helper (.mjs), the main process and the renderer:
//   - electron/main.ts             buildControlTowerSkillPrompt()
//   - src/types/control-tower.ts   WORKORDER_ID_PREFIX / filenameToId / isWorkOrderFile
//   - src/utils/control-tower-launch.ts  buildControlTowerWorkOrderCommand()
const WORKORDER_ID_PATTERN = /^(?:[A-Z]{2,4}-)?T\d+$/

const KNOWN_FLAGS = ['--cwd', '--notify-id', '--workspace', '--agent', '--prompt', '--skill', '--workorder', '--mode', '--interactive', '--no-interactive', '--close-worker', '--delay-ms', '--set-role', '--terminal-id', '--bat-contract', '--isolation', '--worktree', '--worktree-status', '--wait-started', '--answer', '--choice', '--new-conversation', '--now', '--countdown', '--help', '-h', '--version']

// PLAN-041 / T0535: `--close-worker` exit codes (contract shared with CT, PLAN-041「介面契約」).
const CLOSE_WORKER_EXIT = { NOT_FOUND: 3, NOT_OWNER: 4, AMBIGUOUS: 5, BUSY: 6 }
// T0562: `--set-role` exit codes (contract shared with CT, T0562「介面契約」).
const SET_ROLE_EXIT = { NOT_FOUND: 3 }
const SET_ROLES = ['tower']
// T0565: `--set-role tower --mode` accepts these trimmed / in any case (`--mode` of a new tab: exact)
const CT_MODES = ['yolo', 'ask', 'off', 'on']
// PLAN-047 W1 / T0583: `--isolation` / `--worktree` values (trimmed, any case); worktree failure exit
const ISOLATION_MODES = ['worktree']
const WORKTREE_CLOSE_MODES = ['keep', 'remove', 'archive']
const WORKTREE_FAILED_EXIT = 7
// T0583: an isolated dispatch waits for git (BAT: 30 s for `git worktree add`, 2 s Recovery hold)
const ISOLATED_INVOKE_TIMEOUT_MS = 40_000
// PLAN-047 W1-2 / T0585: `--worktree-status` exit codes (T0585「介面契約」) and invoke timeout
// (BAT answers TIMEOUT itself after 10 s)
const WORKTREE_STATUS_EXIT = { NOT_FOUND: 3, NOT_OWNER: 4, AMBIGUOUS: 5 }
const WORKTREE_STATUS_INVOKE_TIMEOUT_MS = 15_000
// T0600 (D154): `--wait-started <ms>` ceiling, one `terminal:wait` per 45 s (BAT's own ceiling), the
// exit code of a launch not confirmed in time (the tab is kept)
const WAIT_STARTED_MAX_MS = 120_000
const WAIT_STARTED_CHUNK_MS = 45_000
const WAIT_STARTED_INVOKE_MARGIN_MS = 5_000
const LAUNCH_UNCONFIRMED_EXIT = 8
// PLAN-048 / T0608 (T0606「介面契約」C-5): `--answer` exit codes; the answer text comes on stdin only
// (argv is logged verbatim — D155: question / answer text never lands on disk), UTF-8, ≤ 64 KiB
const ANSWER_EXIT = { NOT_FOUND: 3, NOT_OWNER: 4, CLOSED: 9 }
// T1053 (T1051〈六〉, a contract with CT): `--new-conversation` exit codes; anything else exits 1
const NEW_CONVERSATION_EXIT = { ALREADY_SCHEDULED: 13, DISABLED: 11, NOT_ELIGIBLE: 12, NOT_FOUND: 3 }
const NEW_CONVERSATION_COUNTDOWN_MIN = 5
const NEW_CONVERSATION_COUNTDOWN_MAX = 600
const QUESTION_ID_PATTERN = /^q-[0-9a-f]{8}-[0-9a-f]{16}$/
const ANSWER_STDIN_MAX_BYTES = 65_536
const STDIN_READ_TIMEOUT_MS = 10_000

function levenshtein(a, b) {
  const m = a.length, n = b.length
  if (!m) return n
  if (!n) return m
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0))
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
    }
  }
  return dp[m][n]
}

function suggest(unknown, known) {
  let best = null, bestD = Infinity
  for (const k of known) {
    const d = levenshtein(unknown, k)
    if (d < bestD) { bestD = d; best = k }
  }
  return bestD <= 2 ? best : null
}

function printUsageError(msg) {
  console.error(`Error: ${msg}`)
  console.error('Usage: bat-terminal.mjs [options] <command> [args...]')
  console.error("Run with --help for details.")
}

// Fast-path help / version: scan args before any parsing, so these work even
// without BAT_REMOTE_PORT / BAT_REMOTE_TOKEN set.
for (const arg of process.argv.slice(2)) {
  if (arg === '--help' || arg === '-h') {
    process.stdout.write(HELP_TEXT)
    process.exit(0)
  }
  if (arg === '--version') {
    console.log(`bat-terminal.mjs v${VERSION}`)
    process.exit(0)
  }
}

// ── Argument parsing (state machine: flags first, then positionals) ──

const rawArgs = process.argv.slice(2)
let cwd = process.cwd()
let notifyId = null
let workspaceId = null
let agent = 'default'
let prompt = null
let skill = null
let workorder = null
let mode = null
// T0565: a `--mode` value only `--set-role` accepts (trimmed / any case), checked after parsing
let modeRaw = null
let interactive = null  // null = unspecified / true = --interactive / false = --no-interactive
const positional = []
// PLAN-041 / T0535: close-worker mode, and the terminal-creating flags given (they exclude it)
let closeWorker = null
let delayMs = null
const createFlags = []
// T0562: set-role mode (`--agent` is then a display-name hint only)
let setRole = null
let roleTerminalId = null
let roleMode = null  // T0565
// PLAN-068 W0 / T0903: `--bat-contract <n>` (raw text; checked with the other set-role options)
let batContractRaw = null
let roleContract = null
let agentGiven = false
// PLAN-047 W1 / T0583
let isolation = null
let worktreeMode = null
// PLAN-047 W1-2 / T0585: --worktree-status [T####]
let worktreeStatus = false
let worktreeStatusWorkorder = null
// T0600: --wait-started <ms> (null = not given)
let waitStartedMs = null
// PLAN-048 / T0608: --answer <question id> [--choice <n>]
let answer = null
let choice = null
// T1053: --new-conversation [--now] [--countdown <seconds>]
let newConversation = false
let newConversationNow = false
let newConversationCountdown = null

let i = 0
while (i < rawArgs.length) {
  const arg = rawArgs[i]

  // Once we hit the first positional, everything after is part of the command
  // (even if it starts with `-`, e.g. `codex --full-auto`).
  if (positional.length > 0) {
    positional.push(arg)
    i++
    continue
  }

  // `--` terminator: rest is positional
  if (arg === '--') {
    positional.push(...rawArgs.slice(i + 1))
    break
  }

  if (arg === '--cwd') {
    createFlags.push(arg)
    if (!rawArgs[i + 1]) { printUsageError('--cwd requires a path argument'); process.exit(1) }
    cwd = rawArgs[i + 1]
    i += 2
    continue
  }

  if (arg === '--notify-id') {
    if (!rawArgs[i + 1]) { printUsageError('--notify-id requires a terminal ID argument'); process.exit(1) }
    notifyId = rawArgs[i + 1]
    i += 2
    continue
  }

  if (arg === '--workspace') {
    createFlags.push(arg)
    if (!rawArgs[i + 1]) { printUsageError('--workspace requires a workspace ID argument'); process.exit(1) }
    workspaceId = rawArgs[i + 1]
    i += 2
    continue
  }

  if (arg === '--agent') {
    createFlags.push(arg)
    if (!rawArgs[i + 1]) { printUsageError('--agent requires an agent id argument'); process.exit(1) }
    agent = rawArgs[i + 1]
    agentGiven = true
    i += 2
    continue
  }

  if (arg === '--prompt') {
    createFlags.push(arg)
    if (!rawArgs[i + 1]) { printUsageError('--prompt requires a prompt argument'); process.exit(1) }
    prompt = rawArgs[i + 1]
    i += 2
    continue
  }

  if (arg === '--skill') {
    createFlags.push(arg)
    if (!rawArgs[i + 1]) { printUsageError('--skill requires a skill name argument'); process.exit(1) }
    const value = rawArgs[i + 1]
    if (!/^(ct-exec|ct-done)$/.test(value)) {
      console.error(`Error: Invalid --skill value: '${value}' (expected one of: ct-exec, ct-done)`)
      process.exit(1)
    }
    skill = value
    i += 2
    continue
  }

  if (arg === '--workorder') {
    createFlags.push(arg)
    if (!rawArgs[i + 1]) { printUsageError('--workorder requires a work order ID argument'); process.exit(1) }
    const value = rawArgs[i + 1]
    if (!WORKORDER_ID_PATTERN.test(value)) {
      console.error(`Error: Invalid --workorder value: '${value}' (expected T followed by digits, with an optional 2-4 char uppercase prefix, e.g. T0001 or CP-T0113)`)
      process.exit(1)
    }
    workorder = value
    i += 2
    continue
  }

  if (arg === '--mode') {
    createFlags.push(arg)
    // T0565: with --set-role the diagnostic line `set-role: USAGE` follows a usage error
    const forSetRole = rawArgs.includes('--set-role')
    if (!rawArgs[i + 1]) {
      printUsageError('--mode requires a value argument (yolo|ask|off|on)')
      if (forSetRole) console.error('set-role: USAGE')
      process.exit(1)
    }
    const value = rawArgs[i + 1]
    if (/^(yolo|ask|off|on)$/.test(value)) {
      mode = value
      modeRaw = null
    } else if (forSetRole) {
      modeRaw = value
    } else {
      console.error(`Error: Invalid --mode value: '${value}' (expected one of: yolo, ask, off, on)`)
      process.exit(1)
    }
    i += 2
    continue
  }

  if (arg === '--interactive') {
    createFlags.push(arg)
    interactive = true
    i += 1
    continue
  }

  if (arg === '--no-interactive') {
    createFlags.push(arg)
    interactive = false
    i += 1
    continue
  }

  if (arg === '--close-worker') {
    if (!rawArgs[i + 1]) { printUsageError('--close-worker requires a work order ID argument'); process.exit(1) }
    const value = rawArgs[i + 1].trim().toUpperCase()
    if (!WORKORDER_ID_PATTERN.test(value)) {
      console.error(`Error: Invalid --close-worker value: '${rawArgs[i + 1]}' (expected T followed by digits, with an optional 2-4 char uppercase prefix, e.g. T0001 or CP-T0113)`)
      console.error('close-worker: USAGE')
      process.exit(1)
    }
    closeWorker = value
    i += 2
    continue
  }

  if (arg === '--set-role') {
    if (!rawArgs[i + 1]) {
      printUsageError(`--set-role requires a role argument (${SET_ROLES.join('|')})`)
      console.error('set-role: USAGE')
      process.exit(1)
    }
    const value = rawArgs[i + 1].trim().toLowerCase()
    if (!SET_ROLES.includes(value)) {
      console.error(`Error: Invalid --set-role value: '${rawArgs[i + 1]}' (expected one of: ${SET_ROLES.join(', ')})`)
      console.error('set-role: USAGE')
      process.exit(1)
    }
    setRole = value
    i += 2
    continue
  }

  if (arg === '--terminal-id') {
    if (!rawArgs[i + 1]) {
      printUsageError('--terminal-id requires a terminal ID argument')
      console.error('set-role: USAGE')
      process.exit(1)
    }
    roleTerminalId = rawArgs[i + 1]
    i += 2
    continue
  }

  // PLAN-068 W0 / T0903 (R11): the BAT <-> CT contract a Tower declares with --set-role
  if (arg === '--bat-contract') {
    if (!rawArgs[i + 1]) {
      printUsageError('--bat-contract requires a contract version argument (a whole number >= 1)')
      console.error('set-role: USAGE')
      logEvent('bat-terminal', 'exit', { code: 1, reason: 'bat-contract-without-value' })
      process.exit(1)
    }
    batContractRaw = rawArgs[i + 1]
    i += 2
    continue
  }

  // PLAN-047 W1 / T0583: run the Worker in its own git worktree (skill mode only)
  if (arg === '--isolation') {
    createFlags.push(arg)
    const value = rawArgs[i + 1]
    if (!value) { printUsageError(`--isolation requires a value (${ISOLATION_MODES.join('|')})`); process.exit(1) }
    const normalized = value.trim().toLowerCase()
    if (!ISOLATION_MODES.includes(normalized)) {
      console.error(`Error: Invalid --isolation value: '${value}' (expected one of: ${ISOLATION_MODES.join(', ')})`)
      logEvent('bat-terminal', 'exit', { code: 1, reason: 'invalid-isolation' })
      process.exit(1)
    }
    isolation = normalized
    i += 2
    continue
  }

  // T0583: what --close-worker does with the Worker's worktree
  if (arg === '--worktree') {
    const value = rawArgs[i + 1]
    if (!value) {
      printUsageError(`--worktree requires a value (${WORKTREE_CLOSE_MODES.join('|')})`)
      console.error('close-worker: USAGE')
      process.exit(1)
    }
    const normalized = value.trim().toLowerCase()
    if (!WORKTREE_CLOSE_MODES.includes(normalized)) {
      console.error(`Error: Invalid --worktree value: '${value}' (expected one of: ${WORKTREE_CLOSE_MODES.join(', ')})`)
      console.error('close-worker: USAGE')
      logEvent('bat-terminal', 'exit', { code: 1, reason: 'invalid-worktree-mode' })
      process.exit(1)
    }
    worktreeMode = normalized
    i += 2
    continue
  }

  // PLAN-047 W1-2 / T0585: read-only worktree status; the work order id is optional
  if (arg === '--worktree-status') {
    worktreeStatus = true
    const next = rawArgs[i + 1]
    if (next !== undefined && !next.startsWith('-')) {
      const value = next.trim().toUpperCase()
      if (!WORKORDER_ID_PATTERN.test(value)) {
        console.error(`Error: Invalid --worktree-status value: '${next}' (expected T followed by digits, with an optional 2-4 char uppercase prefix, e.g. T0001 or CP-T0113)`)
        console.error('worktree-status: USAGE')
        logEvent('bat-terminal', 'exit', { code: 1, reason: 'invalid-worktree-status-workorder' })
        process.exit(1)
      }
      worktreeStatusWorkorder = value
      i += 2
    } else {
      i += 1
    }
    continue
  }

  // T0600 (D154): wait for the new tab's agent to start (creating modes only: a create flag)
  if (arg === '--wait-started') {
    createFlags.push(arg)
    const value = rawArgs[i + 1]
    if (!value) { printUsageError('--wait-started requires a number of milliseconds'); process.exit(1) }
    if (!/^\d+$/.test(value)) {
      console.error(`Error: Invalid --wait-started value: '${value}' (expected a non-negative integer, e.g. 30000)`)
      logEvent('bat-terminal', 'exit', { code: 1, reason: 'invalid-wait-started' })
      process.exit(1)
    }
    waitStartedMs = Number(value)
    if (waitStartedMs > WAIT_STARTED_MAX_MS) {
      console.error(`[bat-terminal] --wait-started ${value}: waiting at most ${WAIT_STARTED_MAX_MS} ms.`)
      waitStartedMs = WAIT_STARTED_MAX_MS
    }
    i += 2
    continue
  }

  // PLAN-048 / T0608: answer a Worker's question (the text comes on stdin)
  if (arg === '--answer') {
    const value = rawArgs[i + 1]
    if (!value) {
      printUsageError('--answer requires a question id argument')
      console.error('answer: USAGE')
      process.exit(1)
    }
    if (!QUESTION_ID_PATTERN.test(value)) {
      console.error(`Error: Invalid --answer value: '${value}' (expected a question id such as q-0123abcd-0123456789abcdef)`)
      console.error('answer: USAGE')
      logEvent('bat-terminal', 'exit', { code: 1, reason: 'invalid-answer-id' })
      process.exit(1)
    }
    answer = value
    i += 2
    continue
  }

  if (arg === '--choice') {
    const value = rawArgs[i + 1]
    if (!value) {
      printUsageError('--choice requires an option number (1-based)')
      console.error('answer: USAGE')
      process.exit(1)
    }
    if (!/^\d+$/.test(value) || Number(value) < 1) {
      console.error(`Error: Invalid --choice value: '${value}' (expected an option number, 1-based)`)
      console.error('answer: USAGE')
      logEvent('bat-terminal', 'exit', { code: 1, reason: 'invalid-choice' })
      process.exit(1)
    }
    choice = Number(value)
    i += 2
    continue
  }

  // T1053: Tower auto new conversation
  if (arg === '--new-conversation') {
    newConversation = true
    i += 1
    continue
  }

  if (arg === '--now') {
    newConversationNow = true
    i += 1
    continue
  }

  if (arg === '--countdown') {
    const value = rawArgs[i + 1]
    if (!value) {
      printUsageError(`--countdown requires a number of seconds (${NEW_CONVERSATION_COUNTDOWN_MIN}-${NEW_CONVERSATION_COUNTDOWN_MAX})`)
      console.error('new-conversation: USAGE')
      logEvent('bat-terminal', 'exit', { code: 1, reason: 'missing-countdown' })
      process.exit(1)
    }
    const seconds = /^\d+$/.test(value) ? Number(value) : NaN
    if (!Number.isInteger(seconds) || seconds < NEW_CONVERSATION_COUNTDOWN_MIN || seconds > NEW_CONVERSATION_COUNTDOWN_MAX) {
      console.error(`Error: Invalid --countdown value: '${value}' (expected an integer between ${NEW_CONVERSATION_COUNTDOWN_MIN} and ${NEW_CONVERSATION_COUNTDOWN_MAX})`)
      console.error('new-conversation: USAGE')
      logEvent('bat-terminal', 'exit', { code: 1, reason: 'invalid-countdown' })
      process.exit(1)
    }
    newConversationCountdown = seconds
    i += 2
    continue
  }

  if (arg === '--delay-ms') {
    const value = rawArgs[i + 1]
    if (!value) { printUsageError('--delay-ms requires a number of milliseconds'); process.exit(1) }
    if (!/^\d+$/.test(value)) {
      console.error(`Error: Invalid --delay-ms value: '${value}' (expected a non-negative integer, e.g. 10000)`)
      console.error('close-worker: USAGE')
      process.exit(1)
    }
    delayMs = Number(value)
    i += 2
    continue
  }

  // If it starts with `-` at this point, it's an unknown option (help/version
  // already handled in the fast-path above).
  if (arg.startsWith('-')) {
    const hint = suggest(arg, KNOWN_FLAGS)
    printUsageError(`Unknown option '${arg}'${hint ? ` (did you mean '${hint}'?)` : ''}`)
    process.exit(1)
  }

  // First non-flag → start of command
  positional.push(arg)
  i++
}

// T1053: --new-conversation asks BAT to swap this tab's conversation; it never creates a tab.
if (newConversation || newConversationNow || newConversationCountdown !== null) {
  const newConversationUsage = (msg, reason) => {
    printUsageError(msg)
    console.error('new-conversation: USAGE')
    logEvent('bat-terminal', 'exit', { code: 1, reason })
    process.exit(1)
  }
  if (!newConversation) {
    newConversationUsage(`${newConversationNow ? '--now' : '--countdown'} is only valid with --new-conversation`, 'new-conversation-option-alone')
  }
  const conflicting = [
    ...new Set(createFlags),
    ...(closeWorker ? ['--close-worker'] : []),
    ...(delayMs !== null ? ['--delay-ms'] : []),
    ...(worktreeMode !== null ? ['--worktree'] : []),
    ...(setRole ? ['--set-role'] : []),
    ...(roleTerminalId !== null ? ['--terminal-id'] : []),
    ...(batContractRaw !== null ? ['--bat-contract'] : []),
    ...(worktreeStatus ? ['--worktree-status'] : []),
    ...(answer ? ['--answer'] : []),
    ...(choice !== null ? ['--choice'] : []),
    ...(notifyId ? ['--notify-id'] : []),
    ...(waitStartedMs !== null ? ['--wait-started'] : []),
    ...(positional.length > 0 ? ['<command>'] : []),
  ]
  if (conflicting.length > 0) {
    newConversationUsage(`--new-conversation cannot be combined with ${conflicting.join(', ')}`, 'new-conversation-with-other-options')
  }
}

// PLAN-048 / T0608: --answer answers a Worker's question; it never creates or changes a tab.
if (answer || choice !== null) {
  const answerUsage = (msg, reason) => {
    printUsageError(msg)
    console.error('answer: USAGE')
    logEvent('bat-terminal', 'exit', { code: 1, reason })
    process.exit(1)
  }
  if (!answer) answerUsage('--choice is only valid with --answer', 'choice-without-answer')
  const conflicting = [
    ...new Set(createFlags),
    ...(closeWorker ? ['--close-worker'] : []),
    ...(delayMs !== null ? ['--delay-ms'] : []),
    ...(worktreeMode !== null ? ['--worktree'] : []),
    ...(setRole ? ['--set-role'] : []),
    ...(roleTerminalId !== null ? ['--terminal-id'] : []),
    ...(worktreeStatus ? ['--worktree-status'] : []),
    ...(positional.length > 0 ? ['<command>'] : []),
  ]
  if (conflicting.length > 0) {
    answerUsage(`--answer cannot be combined with ${conflicting.join(', ')}`, 'answer-with-other-options')
  }
  if (!notifyId) answerUsage('--answer requires --notify-id <the Tower terminal ID>', 'answer-without-notify-id')
}

// PLAN-047 W1-2 / T0585: --worktree-status only reads; it never creates or changes a tab.
if (worktreeStatus) {
  const statusUsage = (msg, reason) => {
    printUsageError(msg)
    console.error('worktree-status: USAGE')
    logEvent('bat-terminal', 'exit', { code: 1, reason })
    process.exit(1)
  }
  const conflicting = [
    ...new Set(createFlags),
    ...(closeWorker ? ['--close-worker'] : []),
    ...(delayMs !== null ? ['--delay-ms'] : []),
    ...(worktreeMode !== null ? ['--worktree'] : []),
    ...(setRole ? ['--set-role'] : []),
    ...(roleTerminalId !== null ? ['--terminal-id'] : []),
    ...(positional.length > 0 ? ['<command>'] : []),
  ]
  if (conflicting.length > 0) {
    statusUsage(`--worktree-status cannot be combined with ${conflicting.join(', ')}`, 'worktree-status-with-other-options')
  }
  if (worktreeStatusWorkorder && !notifyId) {
    statusUsage('--worktree-status <T####> requires --notify-id <the Tower terminal ID>', 'worktree-status-without-notify-id')
  }
  if (!worktreeStatusWorkorder && notifyId) {
    statusUsage('--notify-id is only used with --worktree-status <T####> (without it the status is this tab\'s own)', 'worktree-status-notify-id-without-workorder')
  }
}

// T0562: --set-role retitles an existing tab; it never creates one.
if (setRole || roleTerminalId !== null || batContractRaw !== null) {
  const roleUsage = (msg, reason) => {
    printUsageError(msg)
    console.error('set-role: USAGE')
    logEvent('bat-terminal', 'exit', { code: 1, reason })
    process.exit(1)
  }
  if (!setRole && batContractRaw !== null) roleUsage('--bat-contract is only valid with --set-role', 'bat-contract-without-set-role')
  if (!setRole) roleUsage('--terminal-id is only valid with --set-role', 'terminal-id-without-set-role')
  const conflicting = [
    // T0565: --mode is the Tower's own mode here
    ...new Set(createFlags.filter(flag => flag !== '--agent' && flag !== '--mode')),
    ...(closeWorker ? ['--close-worker'] : []),
    ...(delayMs !== null ? ['--delay-ms'] : []),
    ...(worktreeMode !== null ? ['--worktree'] : []),
    ...(notifyId ? ['--notify-id'] : []),
    ...(positional.length > 0 ? ['<command>'] : []),
  ]
  if (conflicting.length > 0) {
    roleUsage(`--set-role cannot be combined with ${conflicting.join(', ')}`, 'set-role-with-other-options')
  }
  if (roleTerminalId === null) roleTerminalId = process.env.BAT_TERMINAL_ID || null
  if (!roleTerminalId || !roleTerminalId.trim()) {
    roleUsage('--set-role needs --terminal-id <id> or BAT_TERMINAL_ID (run it inside a BAT tab)', 'set-role-without-terminal-id')
  }
  roleTerminalId = roleTerminalId.trim()
  if (modeRaw !== null || mode !== null) {
    const value = String(modeRaw ?? mode).trim().toLowerCase()
    if (!CT_MODES.includes(value)) {
      roleUsage(`Invalid --mode value: '${modeRaw ?? mode}' (expected one of: ${CT_MODES.join(', ')})`, 'set-role-invalid-mode')
    }
    roleMode = value
  }
  if (batContractRaw !== null) {
    // T0903: a whole number >= 1 (digits only, surrounding blanks allowed); same rule as main's parseBatContract
    const text = String(batContractRaw).trim()
    const value = /^[0-9]+$/.test(text) ? Number(text) : NaN
    if (!Number.isSafeInteger(value) || value < 1) {
      roleUsage(`Invalid --bat-contract value: '${batContractRaw}' (expected a whole number >= 1)`, 'set-role-invalid-bat-contract')
    }
    roleContract = value
  }
} else if (modeRaw !== null) {
  // `--set-role` was only another option's value: the --mode check of a new tab applies
  console.error(`Error: Invalid --mode value: '${modeRaw}' (expected one of: yolo, ask, off, on)`)
  process.exit(1)
}

// PLAN-041 / T0535: --close-worker closes a Worker tab; it never creates one.
if (closeWorker || delayMs !== null || worktreeMode !== null) {
  const closeUsage = (msg, reason) => {
    printUsageError(msg)
    console.error('close-worker: USAGE')
    logEvent('bat-terminal', 'exit', { code: 1, reason })
    process.exit(1)
  }
  if (!closeWorker && delayMs !== null) closeUsage('--delay-ms is only valid with --close-worker', 'delay-without-close-worker')
  // T0583
  if (!closeWorker) closeUsage('--worktree is only valid with --close-worker', 'worktree-without-close-worker')
  if (createFlags.length > 0 || positional.length > 0) {
    const given = [...new Set(createFlags), ...(positional.length > 0 ? ['<command>'] : [])].join(', ')
    closeUsage(`--close-worker cannot be combined with options that create a terminal (${given})`, 'close-worker-with-create-options')
  }
  if (!notifyId) closeUsage('--close-worker requires --notify-id <the Tower terminal ID>', 'close-worker-without-notify-id')
}

const hasSkillMode = Boolean(skill || workorder)
if (hasSkillMode && !(skill && workorder)) {
  printUsageError('Use --skill and --workorder together')
  logEvent('bat-terminal', 'exit', { code: 1, reason: 'incomplete-skill-mode' })
  process.exit(1)
}

if ((prompt || hasSkillMode) && positional.length > 0) {
  printUsageError('Use either agent mode (--prompt or --skill/--workorder) or positional <command> [args...], not both')
  logEvent('bat-terminal', 'exit', { code: 1, reason: 'prompt-and-command' })
  process.exit(1)
}

if (prompt && hasSkillMode) {
  printUsageError('Use either --prompt or --skill/--workorder, not both')
  logEvent('bat-terminal', 'exit', { code: 1, reason: 'prompt-and-skill' })
  process.exit(1)
}

// PLAN-047 W1 / T0583: a worktree is per work order — skill mode only
if (isolation && !hasSkillMode) {
  printUsageError('--isolation worktree needs --skill and --workorder (not --prompt or a raw <command>)')
  logEvent('bat-terminal', 'exit', { code: 1, reason: 'isolation-without-skill-mode' })
  process.exit(1)
}

// T0600: the Tower may only query its own Workers (the new tab's tower = --notify-id)
if (waitStartedMs !== null && !closeWorker && !setRole && !worktreeStatus && !answer && !newConversation && !notifyId) {
  printUsageError('--wait-started requires --notify-id <the Tower terminal ID> (the Tower may only query its own Workers)')
  logEvent('bat-terminal', 'exit', { code: 1, reason: 'wait-started-without-notify-id' })
  process.exit(1)
}

if (!closeWorker && !setRole && !worktreeStatus && !answer && !newConversation && !prompt && !hasSkillMode && positional.length === 0) {
  printUsageError('No command specified')
  logEvent('bat-terminal', 'exit', { code: 1, reason: 'no-command' })
  process.exit(1)
}

// T0192: Record parsed flags so diagnostics can distinguish "flag missing" vs
// "flag parsed but not propagated" when reconstructing a broken yolo chain.
logEvent('bat-terminal', 'parsed', {
  cwd,
  notifyId,
  workspaceId,
  agent,
  promptLength: prompt ? prompt.length : 0,
  skill,
  workorder,
  mode,
  interactive,
  cmd: positional[0] ?? null,
  cmdArgs: positional.slice(1),
  ...(closeWorker ? { closeWorker, delayMs, worktree: worktreeMode } : {}),
  ...(isolation ? { isolation } : {}),
  ...(setRole ? { setRole, roleTerminalId, roleMode, agentHint: agentGiven ? agent : null } : {}),
  ...(worktreeStatus ? { worktreeStatus: worktreeStatusWorkorder ?? 'self' } : {}),
  ...(waitStartedMs !== null ? { waitStartedMs } : {}),
  // T0608: the id and the choice only (the answer text is on stdin, never logged)
  ...(answer ? { answer, choice } : {}),
  // T1053: the options only (the request carries no text)
  ...(newConversation ? { newConversation: true, now: newConversationNow, ...(newConversationCountdown !== null ? { countdownSeconds: newConversationCountdown } : {}) } : {}),
})

// PLAN-041 / T0562: the `<mode>: <CODE>` diagnostic line on stderr of the modes that create no tab.
const modeTag = closeWorker ? 'close-worker' : setRole ? 'set-role' : worktreeStatus ? 'worktree-status' : answer ? 'answer' : newConversation ? 'new-conversation' : null

// ── Environment (checked AFTER arg parsing so --help works outside BAT) ──

const PORT = process.env.BAT_REMOTE_PORT
const TOKEN = process.env.BAT_REMOTE_TOKEN

if (!PORT) {
  console.error('Error: Not running inside BAT terminal (BAT_REMOTE_PORT not set)')
  if (modeTag) console.error(`${modeTag}: NOT_IN_BAT`)
  logEvent('bat-terminal', 'exit', { code: 1, reason: 'no-BAT_REMOTE_PORT' })
  process.exit(1)
}
if (!TOKEN) {
  console.error('Error: BAT_REMOTE_TOKEN not set')
  if (modeTag) console.error(`${modeTag}: NOT_IN_BAT`)
  logEvent('bat-terminal', 'exit', { code: 1, reason: 'no-BAT_REMOTE_TOKEN' })
  process.exit(1)
}

// T0360 (ADVISORY B-2): Advisory only — behaviour is unchanged. Callers that
// dispatch on behalf of a specific project frequently do not know this flag
// exists, and silently land the PTY in whatever workspace happens to be active.
if (!workspaceId && !closeWorker && !setRole && !worktreeStatus && !answer && !newConversation) {
  console.error('[bat-terminal] --workspace not specified; PTY will land in the currently ACTIVE workspace.')
  console.error('               Callers dispatching for a specific project should pass')
  console.error('               --workspace "$BAT_WORKSPACE_ID".')
}

// Shell-quote arguments containing special characters so the command
// survives re-parsing by the shell inside the new PTY.
function shellQuote(s) {
  if (/^[a-zA-Z0-9._\-\/=:@]+$/.test(s)) return s
  return "'" + s.replace(/'/g, "'\\''") + "'"
}

const command = positional.length > 0 ? positional.map(shellQuote).join(' ') : null
const terminalId = randomBytes(16).toString('hex')

// ── Minimal WebSocket client (raw net + HTTP upgrade) ──
// Implements just enough of RFC 6455 for our auth→invoke→close flow.

class MinimalWS {
  #socket = null
  #buffer = Buffer.alloc(0)
  #upgraded = false
  #msgHandler = null
  #errHandler = null
  // T0501 (as T0499 did for bat-notify.mjs): text frames drained before the first
  // onMessage() handler is set, e.g. a banned IP's `auth-result` that the server sends
  // on connect, in the same chunk as the 101. Empty in the normal flow.
  #pending = []

  connect(host, port, timeoutMs = 3000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Connection timeout (${timeoutMs}ms)`))
        this.#socket?.destroy()
      }, timeoutMs)

      const onFail = (err) => {
        clearTimeout(timer)
        reject(err)
      }

      // T0202b/BUG-046: Server is https.createServer + wss:// since PLAN-018 T0182.
      // Dispatcher must TLS-handshake before sending HTTP upgrade. Self-signed cert,
      // so chain validation is disabled; we pin the fingerprint instead (T0217/PLAN-022).
      // SNI (servername) may not be an IP literal per RFC 6066; only set when host
      // looks like a hostname.
      const isIpLiteral = /^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(':')
      this.#socket = tlsConnect({
        host,
        port,
        rejectUnauthorized: false,
        ...(isIpLiteral ? {} : { servername: host }),
      })

      this.#socket.once('secureConnect', () => {
        // T0217/PLAN-022 Step 1+2: Verify peer cert against BAT app's
        // server-cert.json fingerprint (fail-close on read failure or mismatch).
        // Aborting before sending the HTTP upgrade ensures we never leak the
        // auth token to a server we don't trust.
        const trust = loadTrustedFingerprint()
        if (!trust.ok) {
          clearTimeout(timer)
          this.#socket.destroy()
          reject(new Error(
            `server-cert-unreadable: ${trust.error} ` +
            `(path: ${trust.certPath || 'unresolved'})`
          ))
          return
        }
        const peer = this.#socket.getPeerCertificate()
        const actual = peer?.fingerprint256
        if (!actual) {
          clearTimeout(timer)
          this.#socket.destroy()
          reject(new Error('server-cert-unreadable: peer certificate has no fingerprint256'))
          return
        }
        if (actual !== trust.fingerprint) {
          clearTimeout(timer)
          this.#socket.destroy()
          reject(new Error(
            `fingerprint-mismatch: expected ${trust.fingerprint}, actual ${actual}. ` +
            `Possible MITM or BAT app cert regenerated. ` +
            `Restart this terminal to pick up the new fingerprint.`
          ))
          return
        }

        const key = randomBytes(16).toString('base64')
        this.#socket.write(
          `GET / HTTP/1.1\r\nHost: ${host}:${port}\r\nUpgrade: websocket\r\n` +
          `Connection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`
        )
      })

      this.#socket.on('data', (chunk) => {
        this.#buffer = Buffer.concat([this.#buffer, chunk])

        if (!this.#upgraded) {
          const idx = this.#buffer.indexOf('\r\n\r\n')
          if (idx === -1) return
          const head = this.#buffer.subarray(0, idx).toString()
          this.#buffer = this.#buffer.subarray(idx + 4)
          if (!head.startsWith('HTTP/1.1 101')) {
            clearTimeout(timer)
            reject(new Error('WebSocket upgrade failed'))
            return
          }
          this.#upgraded = true
          clearTimeout(timer)
          resolve()
          this.#drain()
        } else {
          this.#drain()
        }
      })

      this.#socket.on('error', onFail)
      // T0202a/BUG-046: If server performs a clean FIN during upgrade (TLS
      // handshake rejected, auth failed, brute-force ban, listener replacement),
      // net.Socket fires 'close' without 'error'. Without this reject, the
      // connect Promise stays pending forever → node silent-exits with code 0.
      // Promise reject after resolve/reject is a no-op, so this is safe even
      // when upgrade succeeds and close fires later during normal teardown.
      this.#socket.once('close', () => {
        clearTimeout(timer)
        if (!this.#upgraded) {
          reject(new Error('connection closed before upgrade (server rejected upgrade request; possible TLS/auth/listener mismatch)'))
        }
      })
    })
  }

  send(data) {
    const payload = Buffer.from(data, 'utf-8')
    const mask = randomBytes(4)
    let header

    if (payload.length < 126) {
      header = Buffer.alloc(6)
      header[0] = 0x81 // FIN + text opcode
      header[1] = 0x80 | payload.length
      mask.copy(header, 2)
    } else if (payload.length < 65536) {
      header = Buffer.alloc(8)
      header[0] = 0x81
      header[1] = 0x80 | 126
      header.writeUInt16BE(payload.length, 2)
      mask.copy(header, 4)
    } else {
      header = Buffer.alloc(14)
      header[0] = 0x81
      header[1] = 0x80 | 127
      header.writeBigUInt64BE(BigInt(payload.length), 2)
      mask.copy(header, 10)
    }

    // Mask payload (client→server frames MUST be masked per RFC 6455)
    const masked = Buffer.alloc(payload.length)
    for (let i = 0; i < payload.length; i++) {
      masked[i] = payload[i] ^ mask[i & 3]
    }
    this.#socket.write(Buffer.concat([header, masked]))
  }

  onMessage(fn) {
    this.#msgHandler = fn
    for (const raw of this.#pending.splice(0)) fn(raw)
  }
  onError(fn) { this.#errHandler = fn }

  close() {
    if (!this.#socket) return
    // Send close frame (opcode 0x08, masked, zero payload)
    const frame = Buffer.alloc(6)
    frame[0] = 0x88
    frame[1] = 0x80
    randomBytes(4).copy(frame, 2)
    try { this.#socket.write(frame) } catch { /* already closing */ }
    this.#socket.end()
  }

  // Parse zero or more complete WebSocket frames from #buffer
  #drain() {
    while (this.#buffer.length >= 2) {
      const opcode = this.#buffer[0] & 0x0f
      const isMasked = (this.#buffer[1] & 0x80) !== 0
      let len = this.#buffer[1] & 0x7f
      let off = 2

      if (len === 126) {
        if (this.#buffer.length < 4) return
        len = this.#buffer.readUInt16BE(2)
        off = 4
      } else if (len === 127) {
        if (this.#buffer.length < 10) return
        len = Number(this.#buffer.readBigUInt64BE(2))
        off = 10
      }

      if (isMasked) off += 4 // server shouldn't mask, but be safe
      if (this.#buffer.length < off + len) return

      const payload = this.#buffer.subarray(off, off + len)
      this.#buffer = this.#buffer.subarray(off + len)

      if (opcode === 0x01) {
        if (this.#msgHandler) this.#msgHandler(payload.toString('utf-8'))
        else this.#pending.push(payload.toString('utf-8'))
      } else if (opcode === 0x08) {
        this.close()
        return
      }
      // Ignore ping/pong/continuation for this simple use-case
    }
  }
}

// ── Helpers ──

// T0497/BUG-114: A local BAT PTY authenticates with the full server token, so this
// connection is an ordinary client and receives every PROXIED_EVENTS broadcast
// (`{ type: 'event', id: '0' }`, including each PTY's pty:output). Taking the next
// arbitrary frame as the reply let a broadcast pass for `✓ Terminal created`, and the
// helper then exited before the server had read the invoke (T0490). Only a frame
// carrying the id we sent is the reply (template: bat-notify.mjs waitForMessageById).
// `acceptType` also accepts that frame type whatever its id: the server rejects a
// banned IP / auth timeout with `{ type: 'auth-result', id: '0', error }`.
let ignoredFrames = 0

function waitForMessage(ws, expectedId, timeoutMs = 3000, acceptType = null) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Response timeout')), timeoutMs)
    ws.onMessage((raw) => {
      let frame
      try { frame = JSON.parse(raw) }
      catch { ignoredFrames++; return } // Ignore non-JSON frames
      if (frame?.id !== expectedId && !(acceptType && frame?.type === acceptType)) {
        ignoredFrames++ // Ignore unrelated frames (broadcasts)
        return
      }
      clearTimeout(timer)
      resolve(frame)
    })
  })
}

function makeId() {
  return randomBytes(8).toString('hex')
}

const AGENT_SOURCE_TEXT = {
  explicit: 'from --agent',
  workspace: "the workspace's default agent",
  settings: 'Settings default agent',
  builtin: 'built-in default',
}

function describeNamed(ws) {
  return ws.name ? `"${ws.name}" (${ws.id})` : String(ws.id)
}

/**
 * T0523/BUG-129: the lines printed after `✓ Terminal created` from a T0523+ BAT's
 * `{ ok: true, workspace, agent }` answer (a bare `true` from older BAT prints nothing extra).
 * Informational only: success is still decided by the exit code.
 */
function describeLanding(result) {
  const out = { lines: [], warnings: [], workspace: null, agent: null }
  if (!result || typeof result !== 'object') return out
  const ws = result.workspace && typeof result.workspace === 'object' ? result.workspace : null
  if (ws) {
    out.workspace = ws
    const label = ws.id ? (ws.name ? `${ws.name} (${ws.id})` : ws.id) : 'the active workspace of the BAT window'
    const how = ws.source === 'tower-terminal'
      ? "the Tower terminal's workspace (--notify-id)"
      : ws.source === 'requested' ? 'from --workspace' : 'no --notify-id match, no --workspace'
    out.lines.push(`  workspace: ${label} — ${how}`)
    if (ws.mismatch) {
      out.warnings.push(`[bat-terminal] --workspace ${ws.requestedId} is not the Tower terminal's workspace; the terminal went to the Tower's workspace.`)
      out.warnings.push("               The Tower shell's BAT_WORKSPACE_ID is stale (see BUG-129).")
    }
    // BUG-132: the cwd is not under the landing workspace's folder (created anyway).
    const check = ws.cwdCheck && typeof ws.cwdCheck === 'object' ? ws.cwdCheck : null
    if (check) {
      out.warnings.push(`[bat-terminal] cwd ${check.cwd} is not under the landing workspace's folder ${check.folderPath}.`)
      if (check.status === 'other-workspace' && check.cwdWorkspace) {
        out.warnings.push(`               It belongs to workspace ${describeNamed(check.cwdWorkspace)}. The Tower shell's BAT_* may come`)
        out.warnings.push('               from another tab (see BUG-132); with --mode yolo this dispatch is refused.')
      } else {
        out.warnings.push('               It is under no workspace of this BAT (cross-project dispatch?).')
      }
    }
  }
  const agent = result.agent && typeof result.agent === 'object' ? result.agent : null
  if (agent) {
    out.agent = agent
    const source = AGENT_SOURCE_TEXT[agent.source] ?? agent.source ?? 'unknown'
    out.lines.push(`  agent: ${agent.id} (--agent ${agent.requested}: ${source})`)
  }
  return out
}

// ── Main ──

async function main() {
  // PLAN-048 / T0608: the answer comes on stdin — read and check it before connecting
  const answerInput = answer ? await readAnswerInput() : null

  // BUG-260 / T1044: --close-worker / --answer retry a refused connect for about 90 s (BAT main
  // process restarting during an upgrade). Nothing has been sent when a connect is refused, and
  // nothing after the TCP connection is made is retried. Dispatch (Recovery hold /
  // RECOVERY_PENDING), --set-role, --worktree-status and the rest fail at once, as before.
  const retryConnect = Boolean(closeWorker || answer)
  let ws
  try {
    ws = await connectWithRetry(async () => {
      const socket = new MinimalWS()
      await socket.connect('127.0.0.1', Number(PORT), 3000)
      return socket
    }, retryConnect ? {
      onRetry: (r) => logEvent('bat-terminal', 'connect-retry', { mode: modeTag, ...r }),
      onDone: (r) => logEvent('bat-terminal', 'connect-retry-end', { mode: modeTag, ...r }),
    } : { delays: [] })
  } catch (err) {
    const msg = err?.message || String(err)
    // T0202a/BUG-046: distinguish "TCP up but upgrade rejected" from generic
    // connect failure (ECONNREFUSED etc.) so operators can tell protocol/auth
    // mismatch from server-down at a glance.
    // T0217/PLAN-022 Step 1+2: Distinguish fingerprint-pinning rejections from
    // pre-upgrade close so operators can tell MITM/cert-regenerated from a
    // generic transport failure at a glance.
    let reason
    if (msg.startsWith('fingerprint-mismatch')) {
      reason = 'fingerprint-mismatch'
    } else if (msg.startsWith('server-cert-unreadable')) {
      reason = 'server-cert-unreadable'
    } else if (msg.startsWith('connection closed before upgrade')) {
      reason = 'connect-closed-before-upgrade'
    } else {
      reason = 'connect-failed'
    }
    const exitPayload = { code: 1, reason, error: msg }
    if (reason === 'connect-closed-before-upgrade') {
      exitPayload.hint = 'Server accepted TCP but rejected WS upgrade. Check BAT app is up-to-date or TLS/auth state.'
    } else if (reason === 'fingerprint-mismatch') {
      exitPayload.hint = 'Server cert fingerprint does not match BAT app server-cert.json. Restart terminal after BAT app upgrades cert, or investigate possible MITM.'
    } else if (reason === 'server-cert-unreadable') {
      exitPayload.hint = 'Cannot read BAT app server-cert.json. Ensure BAT app is running and has initialized its remote server.'
    }
    console.error(`Error: Cannot connect to BAT RemoteServer (port ${PORT}): ${msg}`)
    if (modeTag) console.error(`${modeTag}: CONNECT_FAILED`)
    logEvent('bat-terminal', 'exit', exitPayload)
    process.exit(1)
  }

  // Auth
  const authId = makeId()
  ws.send(JSON.stringify({
    type: 'auth',
    id: authId,
    token: TOKEN,
    args: ['bat-terminal-cli'],
  }))

  // T0200/BUG-046: Defensive wrap — waitForMessage timeouts previously escaped
  // as rejections that main().catch() logged only as reason=unhandled, giving
  // no hint whether auth or invoke was the culprit. Explicit await-* + timeout
  // events let operators diagnose stale token vs. dead server from the log alone.
  logEvent('bat-terminal', 'await-auth-response', { timeoutMs: 3000 })
  let authResp
  try {
    authResp = await waitForMessage(ws, authId, 3000, 'auth-result')
  } catch (err) {
    const msg = err?.message || String(err)
    console.error(`Error: Auth response timeout: ${msg}`)
    console.error('Hint: BAT_REMOTE_TOKEN may be stale. Try restart this terminal or re-export token from BAT app.')
    if (modeTag) console.error(`${modeTag}: AUTH_FAILED`)
    logEvent('bat-terminal', 'exit', {
      code: 1,
      reason: 'auth-timeout',
      error: msg,
      hint: 'BAT_REMOTE_TOKEN may be stale. Try restart this terminal or re-export token from BAT app.',
    })
    ws.close()
    process.exit(1)
  }
  if (authResp.error) {
    console.error(`Error: Authentication failed: ${authResp.error}`)
    if (modeTag) console.error(`${modeTag}: AUTH_FAILED`)
    logEvent('bat-terminal', 'exit', { code: 1, reason: 'auth-failed', error: authResp.error })
    ws.close()
    process.exit(1)
  }

  if (closeWorker) return runCloseWorker(ws)
  if (setRole) return runSetRole(ws)
  if (worktreeStatus) return runWorktreeStatus(ws)
  if (answer) return runAnswer(ws, answerInput)
  if (newConversation) return runNewConversation(ws)

  const channel = prompt || hasSkillMode ? 'terminal:create-agent-command' : 'terminal:create-with-command'
  const invokePayload = prompt || hasSkillMode
    // BUG-075/T0341: BAT auto-session Workers may start Codex from Git Bash;
    // keep slash-command prompts from being rewritten by MSYS path conversion.
    ? { id: terminalId, cwd, agent, ...(prompt ? { prompt } : { skill, workorder }), customEnv: { MSYS_NO_PATHCONV: '1' } }
    : { id: terminalId, cwd, command }
  // T0133: Inject BAT_TOWER_TERMINAL_ID so Worker knows who to notify on completion
  if (notifyId) invokePayload.customEnv = { ...invokePayload.customEnv, BAT_TOWER_TERMINAL_ID: notifyId }
  // T0137/BUG-031: Forward explicit workspace allocation target
  if (workspaceId) invokePayload.workspaceId = workspaceId
  // T0523/BUG-129: ask for where the terminal landed and which agent it runs (BAT before
  // T0523 ignores this and answers `true`)
  invokePayload.reportLanding = true
  // PLAN-047 W1 / T0583: BAT creates (or reuses) the worktree before the terminal
  if (isolation) invokePayload.isolation = isolation
  // T0180/BUG-041 Phase 2.2: Inject CT_MODE / CT_INTERACTIVE env when explicitly specified.
  // Unset values are NOT injected (strict stateless — Worker falls back to workorder rules).
  if (mode) {
    invokePayload.customEnv = { ...invokePayload.customEnv, CT_MODE: mode }
  }
  if (interactive === true) {
    invokePayload.customEnv = { ...invokePayload.customEnv, CT_INTERACTIVE: '1' }
  }
  if (interactive === false) {
    invokePayload.customEnv = { ...invokePayload.customEnv, CT_INTERACTIVE: '0' }
  }

  // T0192: The customEnv object is the terminus of the yolo propagation chain —
  // whatever ends up here is what the new Worker PTY will inherit. Logging it
  // verbatim lets BUG-043 re-reproduction compare expected vs actual env.
  logEvent('bat-terminal', 'invoke-create-with-command', {
    terminalId,
    cwd,
    workspaceId,
    channel,
    agent: prompt || hasSkillMode ? agent : null,
    promptLength: prompt ? prompt.length : 0,
    skill,
    workorder,
    command,
    customEnv: invokePayload.customEnv ?? null,
    ...(isolation ? { isolation } : {}),
  })

  const invokeId = makeId()
  ws.send(JSON.stringify({
    type: 'invoke',
    id: invokeId,
    channel,
    args: [invokePayload],
  }))

  // T0200/BUG-046: See matching defensive wrap on auth await above.
  const invokeTimeoutMs = isolation ? ISOLATED_INVOKE_TIMEOUT_MS : 3000
  logEvent('bat-terminal', 'await-invoke-response', { timeoutMs: invokeTimeoutMs })
  let invokeResp
  try {
    invokeResp = await waitForMessage(ws, invokeId, invokeTimeoutMs)
  } catch (err) {
    const msg = err?.message || String(err)
    const logPath = process.platform === 'win32'
      ? '%APPDATA%/BetterAgentTerminal/Logs/bat-scripts.log'
      : '~/Library/Application Support/BetterAgentTerminal/Logs/bat-scripts.log'
    const hint = `Invoke response not received in ${invokeTimeoutMs}ms. Check BAT app is running and log at ${logPath}`
    console.error(`Error: Invoke response timeout: ${msg}`)
    console.error(`Hint: ${hint}`)
    logEvent('bat-terminal', 'exit', {
      code: 1,
      reason: 'invoke-timeout',
      error: msg,
      hint,
      ignoredFrames,
    })
    ws.close()
    process.exit(1)
  }
  // T0497: which frame answered, and how many broadcasts went past while waiting.
  const responseDiag = { responseType: invokeResp.type, ignoredFrames }
  if (invokeResp.error) {
    console.error(`Error: Failed to create terminal: ${invokeResp.error}`)
    // T0527: a remote (headless) tower capability refuses an agent id the server's registry
    // does not know before the terminal handler sees it.
    if (String(invokeResp.error).includes('agent-not-allowed')) {
      console.error(`Hint: --agent '${agent}' is not an agent id this BAT server knows. Use a registry id such as claude-cli or codex-cli, or --agent default.`)
    }
    logEvent('bat-terminal', 'terminal-created', { result: 'error', error: invokeResp.error, ...responseDiag })
    logEvent('bat-terminal', 'exit', { code: 1, reason: 'terminal-create-failed' })
    ws.close()
    process.exit(1)
  }
  // T0433: a structured refusal ({ ok: false, code, error }) — headless bat-server answers
  // AGENT_UNAVAILABLE / AGENT_CHECK_PENDING for an agent it cannot run (e.g. codex not
  // installed on the remote machine). A local BAT answers a boolean, handled as before.
  const invokeResult = invokeResp.result
  if (invokeResult && typeof invokeResult === 'object' && invokeResult.ok === false) {
    const code = typeof invokeResult.code === 'string' ? invokeResult.code : 'refused'
    const detail = typeof invokeResult.error === 'string' ? invokeResult.error : 'terminal was not created'
    console.error(`Error: Failed to create terminal (${code}): ${detail}`)
    // PLAN-047 W1 / T0583: the worktree could not be prepared — its own exit code
    if (code === 'WORKTREE_FAILED') {
      console.error('create: WORKTREE_FAILED')
      logEvent('bat-terminal', 'terminal-created', { result: 'refused', code, isolation, error: detail, ...responseDiag })
      logEvent('bat-terminal', 'exit', { code: WORKTREE_FAILED_EXIT, reason: 'worktree-failed' })
      ws.close()
      process.exit(WORKTREE_FAILED_EXIT)
    }
    // BUG-132 (T0527): yolo dispatch from a cwd that belongs to another workspace.
    if (code === 'DISPATCH_CWD_OTHER_WORKSPACE' && invokeResult.cwdWorkspace && invokeResult.landingWorkspace) {
      console.error(`  cwd workspace:     ${describeNamed(invokeResult.cwdWorkspace)}`)
      console.error(`  landing workspace: ${describeNamed(invokeResult.landingWorkspace)}`)
    }
    logEvent('bat-terminal', 'terminal-created', {
      result: 'refused',
      code,
      agentId: invokeResult.agentId,
      tool: invokeResult.tool,
      status: invokeResult.status,
      ...(invokeResult.knownAgents ? { knownAgents: invokeResult.knownAgents } : {}),
      ...(invokeResult.cwdWorkspace ? { cwd: invokeResult.cwd, cwdWorkspace: invokeResult.cwdWorkspace, landingWorkspace: invokeResult.landingWorkspace } : {}),
      ...responseDiag,
    })
    logEvent('bat-terminal', 'exit', { code: 1, reason: 'terminal-create-refused', refusal: code })
    ws.close()
    process.exit(1)
  }
  // T0456: `false` = the server did not create the terminal (no PTY manager, invalid shell,
  // spawn failure, an agent / prompt it cannot build a command for). Tower auto-session
  // trusts the exit code only, so this must not exit 0 as "created".
  if (invokeResult === false) {
    console.error(`Error: Failed to create terminal: ${terminalId} was not created (server answered false — see the BAT app log)`)
    logEvent('bat-terminal', 'terminal-created', { result: 'false', terminalId, ...responseDiag })
    logEvent('bat-terminal', 'exit', { code: 1, reason: 'terminal-not-created' })
    ws.close()
    process.exit(1)
  }

  console.log(`✓ Terminal created: ${terminalId}`)
  const landing = describeLanding(invokeResult)
  for (const line of landing.lines) console.log(line)
  // PLAN-047 W1 / T0583: the Worker's worktree
  const worktree = invokeResult && typeof invokeResult === 'object' && invokeResult.worktree && typeof invokeResult.worktree === 'object'
    ? invokeResult.worktree
    : null
  if (worktree) {
    console.log(`  worktree: ${worktree.path}${worktree.reused ? ' (reused)' : ''}`)
    console.log(`  branch: ${worktree.branch}`)
    console.log(`  base: ${worktree.base}`)
  } else if (isolation) {
    // a BAT before T0583 ignores --isolation and creates a plain Worker
    console.error('[bat-terminal] --isolation worktree: this BAT did not report a worktree (BAT older than T0583?); the Worker is not isolated.')
  }
  for (const line of landing.warnings) console.error(line)
  logEvent('bat-terminal', 'terminal-created', {
    result: 'ok',
    terminalId,
    ...(landing.workspace ? { landing: landing.workspace } : {}),
    ...(landing.agent ? { agent: landing.agent } : {}),
    ...(isolation ? {
      isolation,
      worktree: worktree?.path ?? null,
      branch: worktree?.branch ?? null,
      base: worktree?.base ?? null,
      reused: worktree ? Boolean(worktree.reused) : null,
    } : {}),
    ...responseDiag,
  })
  // T0600 (D154): the launch confirmation, opt-in
  if (waitStartedMs !== null) {
    const exitCode = await runWaitStarted(ws, terminalId)
    logEvent('bat-terminal', 'exit', exitCode === 0 ? { code: 0 } : { code: exitCode, reason: 'launch-unconfirmed' })
    ws.close()
    process.exit(exitCode)
  }
  logEvent('bat-terminal', 'exit', { code: 0 })
  ws.close()
  process.exit(0)
}

/**
 * T0600 (D154): `terminal:wait { terminalId, until: 'agent-started' }` until the new tab's
 * `agentStarted` is no longer `false`, the PTY ended, or `waitStartedMs` is over. Prints one
 * `  started: <ISO> | unknown | unconfirmed` line; returns the exit code (0, or 8 = unconfirmed).
 * The terminal is created already, so anything that keeps BAT from answering is `unknown`, never 1.
 */
async function runWaitStarted(ws, id) {
  const startedAt = Date.now()
  const deadline = startedAt + waitStartedMs
  const finish = (exitCode, line, result, fields = {}) => {
    console.log(`  started: ${line}`)
    logEvent('bat-terminal', 'wait-started', { terminalId: id, waitStartedMs, result, waitedMs: Date.now() - startedAt, ...fields, ignoredFrames })
    return exitCode
  }
  const unknown = (code, why, fields = {}) => {
    console.error(`[bat-terminal] --wait-started: cannot tell whether the agent of ${id} started (${why}).`)
    console.error(`wait-started: ${code}`)
    return finish(0, 'unknown', code, fields)
  }
  for (;;) {
    const timeoutMs = Math.max(0, Math.min(deadline - Date.now(), WAIT_STARTED_CHUNK_MS))
    const invokeId = makeId()
    ws.send(JSON.stringify({ type: 'invoke', id: invokeId, channel: 'terminal:wait', args: [{ terminalId: id, until: 'agent-started', timeoutMs }] }))
    let resp
    try {
      resp = await waitForMessage(ws, invokeId, timeoutMs + WAIT_STARTED_INVOKE_MARGIN_MS)
    } catch (err) {
      return unknown('TIMEOUT', `no answer from BAT: ${err?.message || String(err)}`)
    }
    if (resp.error) {
      const text = String(resp.error)
      // a BAT before T0582 has no terminal:wait
      if (/No handler for channel/i.test(text)) return unknown('UNSUPPORTED', 'this BAT has no terminal:wait (update BAT)')
      return unknown(/Forbidden/i.test(text) ? 'FORBIDDEN' : 'ERROR', text)
    }
    const result = resp.result
    if (!result || typeof result !== 'object' || result.ok !== true) {
      const code = result && typeof result === 'object' && typeof result.code === 'string' ? result.code : 'ERROR'
      // a BAT before T0600 refuses `until: 'agent-started'`
      if (code === 'INVALID_ARGS') return unknown('UNSUPPORTED', 'this BAT does not know until=agent-started (update BAT)')
      const why = {
        NOT_OWNER: `terminal ${notifyId} (--notify-id) is not this tab's own terminal, so ${id} is not its Worker`,
        NOT_FOUND: `BAT no longer knows ${id}`,
        TOO_MANY_WAITS: 'too many open waits of this tab',
      }[code] ?? 'BAT refused the query'
      return unknown(code, why)
    }
    // a BAT before T0600 has no `agentStarted` (it would not have accepted the `until` either)
    if (!('agentStarted' in result)) return unknown('UNSUPPORTED', 'this BAT does not report agentStarted (update BAT)')
    if (result.agentStarted === true) {
      const at = typeof result.agentStartedAt === 'number' ? new Date(result.agentStartedAt).toISOString() : new Date().toISOString()
      return finish(0, at, 'started', { agentStartedAt: at })
    }
    if (result.agentStarted !== false) {
      return unknown('NO_SIGNAL', `blockedDetection=${result.blockedDetection ?? 'none'}: no start signal for this tab (codex older than 0.163.0 or version unknown, raw command, hooks not injected or turned off)`)
    }
    const exited = result.state === 'exited'
    if (exited || Date.now() >= deadline) {
      console.error(`[bat-terminal] --wait-started: the agent of ${id} has not confirmed its start ${exited ? 'before the terminal ended' : `within ${waitStartedMs} ms`}; the terminal is kept.`)
      console.error('create: LAUNCH_UNCONFIRMED')
      return finish(LAUNCH_UNCONFIRMED_EXIT, 'unconfirmed', exited ? 'exited' : 'timeout', { state: result.state })
    }
  }
}

/**
 * PLAN-041 / T0535: `terminal:close-worker { towerId, workorder, delayMs }`. Success is decided
 * by the exit code (CT never parses stdout); `close-worker: <CODE>` on stderr is diagnostic.
 */
async function runCloseWorker(ws) {
  const request = { towerId: notifyId, workorder: closeWorker, ...(delayMs !== null ? { delayMs } : {}), ...(worktreeMode !== null ? { worktree: worktreeMode } : {}) }
  const finish = (exitCode, code, fields = {}) => {
    logEvent('bat-terminal', 'close-worker', { towerId: notifyId, workorder: closeWorker, delayMs, worktree: worktreeMode, result: code, ...fields, ignoredFrames })
    logEvent('bat-terminal', 'exit', { code: exitCode, reason: exitCode === 0 ? 'close-worker-scheduled' : `close-worker-${code}` })
    ws.close()
    process.exit(exitCode)
  }

  const invokeId = makeId()
  ws.send(JSON.stringify({ type: 'invoke', id: invokeId, channel: 'terminal:close-worker', args: [request] }))
  logEvent('bat-terminal', 'await-invoke-response', { timeoutMs: 3000, channel: 'terminal:close-worker' })
  let resp
  try {
    resp = await waitForMessage(ws, invokeId)
  } catch (err) {
    const msg = err?.message || String(err)
    console.error(`Error: Invoke response timeout: ${msg}`)
    console.error('close-worker: TIMEOUT')
    return finish(1, 'TIMEOUT', { error: msg })
  }
  if (resp.error) {
    // A BAT from before T0535 has no such handler.
    const unsupported = /No handler for channel/i.test(String(resp.error))
    console.error(`Error: ${unsupported ? 'This BAT does not support --close-worker (update BAT)' : `Failed to close the Worker: ${resp.error}`}`)
    const code = unsupported ? 'UNSUPPORTED' : 'ERROR'
    console.error(`close-worker: ${code}`)
    return finish(1, code, { error: resp.error })
  }
  const result = resp.result
  if (result && typeof result === 'object' && result.ok === true) {
    const terminalId = String(result.terminalId)
    const inMs = typeof result.delayMs === 'number' ? result.delayMs : Math.max(0, Number(result.closeAt) - Date.now()) || 0
    console.log(`✓ Worker close scheduled: ${terminalId} (in ${inMs} ms)`)
    // T0545 / D145: the close is decided later, in BAT (CT reads only the exit code).
    console.log('  If the tab is still printing then, BAT waits until it is quiet (at most 60 s more).')
    // PLAN-047 W1 / T0583: what happens to the worktree (later, after the tab closes; BAT log only)
    const wt = result.worktree && typeof result.worktree === 'object' ? result.worktree : null
    if (worktreeMode !== null && worktreeMode !== 'keep') {
      if (wt?.isolated) {
        console.log(`  worktree: ${wt.mode} ${wt.path} once the tab is closed (branch ${wt.branch}${wt.mode === 'archive' ? ` → ct-archive/${String(closeWorker).trim().toUpperCase()}` : ' kept'}; result in the BAT log)`)
      } else if (wt) {
        console.log(`  worktree: ignored (${String(closeWorker).trim().toUpperCase()} was not dispatched with --isolation worktree)`)
      } else {
        console.error('[bat-terminal] --worktree: this BAT did not report worktree handling (BAT older than T0583?); the worktree is kept.')
      }
    }
    return finish(0, 'OK', { terminalId, closeAt: result.closeAt, scheduledDelayMs: inMs, ...(wt ? { worktreeIsolated: Boolean(wt.isolated), worktreePath: wt.path ?? null } : {}) })
  }
  const code = result && typeof result === 'object' && typeof result.code === 'string' ? result.code : 'ERROR'
  const exitCode = CLOSE_WORKER_EXIT[code] ?? 1
  const detail = {
    NOT_FOUND: `no Worker tab for ${closeWorker} (BAT reopened since the dispatch, or already closed) — close it by hand if it is still open`,
    NOT_OWNER: `the Worker tab of ${closeWorker} was not dispatched by terminal ${notifyId}`,
    AMBIGUOUS: `more than one Worker tab of ${closeWorker} from this Tower${Array.isArray(result?.terminalIds) ? ` (${result.terminalIds.join(', ')})` : ''}`,
    // Only a BAT before T0545 answers BUSY (a newer one waits for quiet).
    BUSY: `the Worker tab of ${closeWorker} printed output in the last 5 s (this BAT is older than 0.6.1-pre.4)`,
    INVALID_ARGS: 'BAT rejected the request arguments',
  }[code] ?? 'the Worker tab was not closed'
  console.error(`Error: Worker not closed (${code}): ${detail}`)
  console.error(`close-worker: ${code}`)
  return finish(exitCode, code, Array.isArray(result?.terminalIds) ? { terminalIds: result.terminalIds } : {})
}

/**
 * PLAN-068 W0 / T0903 (R11): `  bat-contract: <supported>`, or `  bat-contract: <supported> (requested
 * <n>: unsupported)` when the Tower declared a newer contract than this BAT supports. null when the
 * answer has no contract (a BAT whose main does not know `batContract`).
 */
function batContractLine(result) {
  const supported = result.batContract
  const recorded = result.towerContract
  if (!Number.isSafeInteger(supported) || supported < 1 || !Number.isSafeInteger(recorded) || recorded < 1) return null
  return recorded > supported
    ? `  bat-contract: ${supported} (requested ${recorded}: unsupported)`
    : `  bat-contract: ${supported}`
}

/** T0910: how long a `--set-role --bat-contract` call waits for BAT's answer (BAT itself waits ≤ 2 s). */
const SET_ROLE_CONTRACT_TIMEOUT_MS = 8000

const HOOKS_NONE_REASONS = ['settings-off', 'user-settings-arg', 'claude-hooks-disabled', 'managed-hooks-only', 'no-report', 'not-launched-by-bat', 'no-endpoint', 'script-missing', 'unrepresentable-path', 'agy-plugin-missing']

/**
 * PLAN-068 W9 / T0910: the `hooks:` line of a `hooksStatus` (contract §3.1′ / PLAN-068〈契約細節補充〉,
 * CT 6.1.0 parses it — 🔴 do not change): `  hooks: ok (<injected|plugin>, set <n>[, plugin-outdated])` /
 * `  hooks: none (<code>)` / `  hooks: n/a (codex)`; null = no (valid) status. Copy of
 * `hooksStatusLine` (src/lib/hooks-status.ts; electron/__tests__/bat-terminal-set-role.test.ts runs both).
 */
/** PLAN-071 P4 / T0993 (H-4 (e)): the capability line of an agy Tower (🔴 exact text, CT parses it). */
const AGENT_MENU_LINE = '  agent-menu: ok'

function hooksLine(status) {
  if (!status || typeof status !== 'object') return null
  if (status.state === 'ok') {
    if ((status.origin !== 'injected' && status.origin !== 'plugin') || !Number.isSafeInteger(status.set) || status.set < 1) return null
    const outdated = status.origin === 'plugin' && status.reason === 'plugin-outdated'
    return `  hooks: ok (${status.origin}, set ${status.set}${outdated ? ', plugin-outdated' : ''})`
  }
  if (status.state === 'none' && HOOKS_NONE_REASONS.includes(status.reason)) return `  hooks: none (${status.reason})`
  if (status.state === 'n/a' && status.reason === 'codex') return '  hooks: n/a (codex)'
  return null
}

/**
 * T0562 / D147: `terminal:set-role { terminalId, role, agent?, mode? }` (T0565: `mode`). Success is
 * decided by the exit code (CT treats any non-0 as "not supported / not set" and goes on);
 * `set-role: <CODE>` on stderr is diagnostic.
 */
async function runSetRole(ws) {
  const request = {
    terminalId: roleTerminalId,
    role: setRole,
    ...(agentGiven ? { agent } : {}),
    ...(roleMode ? { mode: roleMode } : {}),
    ...(roleContract !== null ? { batContract: roleContract } : {}), // T0903
  }
  const finish = (exitCode, code, fields = {}) => {
    logEvent('bat-terminal', 'set-role', { terminalId: roleTerminalId, role: setRole, agent: agentGiven ? agent : null, mode: roleMode, ...(roleContract !== null ? { batContract: roleContract } : {}), result: code, ...fields, ignoredFrames })
    logEvent('bat-terminal', 'exit', { code: exitCode, reason: exitCode === 0 ? 'set-role-done' : `set-role-${code}` })
    ws.close()
    process.exit(exitCode)
  }

  const invokeId = makeId()
  ws.send(JSON.stringify({ type: 'invoke', id: invokeId, channel: 'terminal:set-role', args: [request] }))
  // T0910: a call with --bat-contract may wait up to 2 s in BAT for the Tower's first hook report
  const setRoleTimeoutMs = roleContract !== null ? SET_ROLE_CONTRACT_TIMEOUT_MS : 3000
  logEvent('bat-terminal', 'await-invoke-response', { timeoutMs: setRoleTimeoutMs, channel: 'terminal:set-role' })
  let resp
  try {
    resp = await waitForMessage(ws, invokeId, setRoleTimeoutMs)
  } catch (err) {
    const msg = err?.message || String(err)
    console.error(`Error: Invoke response timeout: ${msg}`)
    console.error('set-role: TIMEOUT')
    return finish(1, 'TIMEOUT', { error: msg })
  }
  if (resp.error) {
    const text = String(resp.error)
    // A BAT from before T0562 has no such handler; a remote server's capability may refuse it.
    const code = /No handler for channel/i.test(text) ? 'UNSUPPORTED' : /Forbidden/i.test(text) ? 'FORBIDDEN' : 'ERROR'
    const message = {
      UNSUPPORTED: 'This BAT does not support --set-role (update BAT)',
      FORBIDDEN: `Not allowed to set the role of terminal ${roleTerminalId}: ${text}`,
    }[code] ?? `Failed to set the role: ${text}`
    console.error(`Error: ${message}`)
    console.error(`set-role: ${code}`)
    return finish(1, code, { error: text })
  }
  const result = resp.result
  if (result && typeof result === 'object' && result.ok === true) {
    console.log(`✓ Tower role set: ${String(result.terminalId ?? roleTerminalId)}`)
    // T0565: the mode BAT now records for the tab
    if (typeof result.mode === 'string' && result.mode) console.log(`  mode: ${result.mode}`)
    // T0903 (R11): only a call with --bat-contract gets this line; a BAT that did not record the
    // contract (no batContract in the answer) prints none, so CT sees "no contract v2"
    const line = roleContract !== null ? batContractLine(result) : null
    if (line) console.log(line)
    // PLAN-068 W9 / T0910 (§3.1′ / §7.2): after the bat-contract line, only for a call with
    // --bat-contract that BAT answered with a hooksStatus (an older BAT answers none: no line)
    const hooks = line ? hooksLine(result.hooksStatus) : null
    if (hooks) console.log(hooks)
    // PLAN-071 P4 / T0993 (BAT <-> CT contract H-4 (e)): after the hooks line (or the bat-contract line
    // when there is none), only when BAT answered `agentMenu: 'ok'` — no `none` value
    const agentMenu = line && result.agentMenu === 'ok' ? AGENT_MENU_LINE : null
    if (agentMenu) console.log(agentMenu)
    return finish(0, 'OK', {
      ...(typeof result.mode === 'string' && result.mode ? { recordedMode: result.mode } : {}),
      ...(line ? { recordedContract: result.towerContract, batContract: result.batContract } : {}),
      ...(hooks ? { hooks: hooks.trim().slice('hooks: '.length) } : {}),
      ...(agentMenu ? { agentMenu: 'ok' } : {}),
    })
  }
  const code = result && typeof result === 'object' && typeof result.code === 'string' ? result.code : 'ERROR'
  const detail = {
    NOT_FOUND: `no running BAT terminal ${roleTerminalId}`,
    INVALID_ARGS: 'BAT rejected the request arguments',
  }[code] ?? 'the role was not set'
  console.error(`Error: Role not set (${code}): ${detail}`)
  console.error(`set-role: ${code}`)
  return finish(SET_ROLE_EXIT[code] ?? 1, code)
}

/**
 * PLAN-047 W1-2 / T0585: `worktree:terminal-status { workorder? }` (none = this tab). stdout = one
 * line of JSON (the answer without `ok`); success is decided by the exit code,
 * `worktree-status: <CODE>` on stderr is diagnostic.
 */
async function runWorktreeStatus(ws) {
  const request = worktreeStatusWorkorder ? { workorder: worktreeStatusWorkorder } : {}
  const target = worktreeStatusWorkorder ?? 'this tab'
  const finish = (exitCode, code, fields = {}) => {
    logEvent('bat-terminal', 'worktree-status', { workorder: worktreeStatusWorkorder, notifyId, result: code, ...fields, ignoredFrames })
    logEvent('bat-terminal', 'exit', { code: exitCode, reason: exitCode === 0 ? 'worktree-status-done' : `worktree-status-${code}` })
    ws.close()
    process.exit(exitCode)
  }

  const invokeId = makeId()
  ws.send(JSON.stringify({ type: 'invoke', id: invokeId, channel: 'worktree:terminal-status', args: [request] }))
  logEvent('bat-terminal', 'await-invoke-response', { timeoutMs: WORKTREE_STATUS_INVOKE_TIMEOUT_MS, channel: 'worktree:terminal-status' })
  let resp
  try {
    resp = await waitForMessage(ws, invokeId, WORKTREE_STATUS_INVOKE_TIMEOUT_MS)
  } catch (err) {
    const msg = err?.message || String(err)
    console.error(`Error: Invoke response timeout: ${msg}`)
    console.error('worktree-status: TIMEOUT')
    return finish(1, 'TIMEOUT', { error: msg })
  }
  if (resp.error) {
    const text = String(resp.error)
    // A BAT from before T0585 has no such handler; a capability of another kind may refuse it.
    const code = /No handler for channel/i.test(text) ? 'UNSUPPORTED' : /Forbidden/i.test(text) ? 'FORBIDDEN' : 'ERROR'
    const message = {
      UNSUPPORTED: 'This BAT does not support --worktree-status (update BAT)',
      FORBIDDEN: `Not allowed to read the worktree status: ${text}`,
    }[code] ?? `Failed to read the worktree status: ${text}`
    console.error(`Error: ${message}`)
    console.error(`worktree-status: ${code}`)
    return finish(1, code, { error: text })
  }
  const result = resp.result
  if (result && typeof result === 'object' && result.ok === true) {
    const { ok: _ok, ...status } = result
    console.log(JSON.stringify(status))
    return finish(0, 'OK', {
      terminalId: status.terminalId ?? null,
      // T0589: live / exited / git (absent = a BAT from before T0589)
      source: typeof status.source === 'string' ? status.source : null,
      isolated: Boolean(status.isolated),
      ...(status.isolated ? {
        ahead: status.ahead,
        behind: status.behind,
        dirtyCount: status.dirtyCount ?? null,
        changedCount: status.changedCount,
        outOfScopeCount: status.outOfScopeCount ?? null,
        conflicts: Array.isArray(status.conflicts) ? status.conflicts.length : null,
        cached: Boolean(status.cached),
      } : {}),
    })
  }
  const code = result && typeof result === 'object' && typeof result.code === 'string' ? result.code : 'ERROR'
  const detail = {
    NOT_FOUND: worktreeStatusWorkorder ? `no Worker tab for ${worktreeStatusWorkorder} (running or closed within 10 min) and no ct/${worktreeStatusWorkorder} branch in this Tower's repository` : 'this tab is not a running BAT terminal',
    NOT_OWNER: worktreeStatusWorkorder ? `the Worker tab of ${worktreeStatusWorkorder} was not dispatched by terminal ${notifyId}` : 'not allowed to read that tab',
    AMBIGUOUS: `more than one Worker tab of ${worktreeStatusWorkorder} from this Tower${Array.isArray(result?.terminalIds) ? ` (${result.terminalIds.join(', ')})` : ''}`,
    TIMEOUT: 'BAT gave up after 10 s (git too slow?)',
    GIT_FAILED: 'git failed (the branch or the main checkout is gone?)',
    INVALID_ARGS: 'BAT rejected the request arguments',
  }[code] ?? 'the status was not read'
  console.error(`Error: Worktree status of ${target} not read (${code}): ${detail}${typeof result?.message === 'string' ? ` — ${result.message}` : ''}`)
  console.error(`worktree-status: ${code}`)
  return finish(WORKTREE_STATUS_EXIT[code] ?? 1, code, Array.isArray(result?.terminalIds) ? { terminalIds: result.terminalIds } : {})
}

/**
 * PLAN-048 / T0608: all of stdin as UTF-8 (at most ANSWER_STDIN_MAX_BYTES; a BOM is dropped). A
 * terminal on stdin (nothing redirected) reads as empty; stdin that never ends is an error, not a
 * hang. Same as bat-notify.mjs readStdin (zero-deps: no shared module).
 */
function readStdin() {
  return new Promise((resolve) => {
    const stdin = process.stdin
    if (stdin.isTTY) { resolve({ ok: true, tty: true, bytes: 0, text: '' }); return }
    const chunks = []
    let bytes = 0
    let done = false
    const finish = (result) => {
      if (done) return
      done = true
      clearTimeout(timer)
      stdin.pause()
      resolve(result)
    }
    const timer = setTimeout(() => finish({ ok: false, reason: 'timeout', bytes }), STDIN_READ_TIMEOUT_MS)
    stdin.on('data', (chunk) => {
      bytes += chunk.length
      if (bytes > ANSWER_STDIN_MAX_BYTES) { finish({ ok: false, reason: 'too-large', bytes }); return }
      chunks.push(chunk)
    })
    stdin.on('end', () => {
      let text
      try {
        // fatal: bytes that are not UTF-8 are refused rather than turned into U+FFFD
        text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
      } catch {
        finish({ ok: false, reason: 'not-utf8', bytes })
        return
      }
      finish({ ok: true, tty: false, bytes, text })
    })
    stdin.on('error', () => finish({ ok: false, reason: 'error', bytes }))
  })
}

/**
 * The answer text from stdin (trailing line breaks dropped; blank = no text). Exits 1 when stdin is
 * unusable (`answer: INVALID_INPUT`) or when there is neither text nor --choice (`answer: USAGE`).
 */
async function readAnswerInput() {
  const input = await readStdin()
  if (!input.ok) {
    const problem = {
      'too-large': `stdin is larger than ${ANSWER_STDIN_MAX_BYTES} bytes`,
      'not-utf8': 'stdin is not UTF-8 (on Windows PowerShell 5.1 use pwsh 7 or Git Bash)',
      timeout: `stdin did not end within ${STDIN_READ_TIMEOUT_MS / 1000} s (redirect it from a file or a heredoc; with --choice alone, < /dev/null)`,
      error: 'stdin could not be read',
    }[input.reason]
    console.error(`Error: ${problem}`)
    console.error('answer: INVALID_INPUT')
    logEvent('bat-terminal', 'exit', { code: 1, reason: 'answer-invalid-input', stdin: input.reason, stdinBytes: input.bytes })
    process.exit(1)
  }
  const text = input.text.replace(/[\r\n]+$/, '')
  if (!text.trim() && choice === null) {
    printUsageError('--answer needs the answer text on stdin, or --choice <n> (or both)')
    console.error('answer: USAGE')
    logEvent('bat-terminal', 'exit', { code: 1, reason: 'answer-empty', stdin: input.tty ? 'tty' : 'empty', stdinBytes: input.bytes })
    process.exit(1)
  }
  return { text: text.trim() ? text : null, stdinBytes: input.bytes }
}

/**
 * PLAN-048 / T0608 (T0606 C-3 / C-5): `question:answer { towerId, questionId, choice?, text? }`.
 * Success is decided by the exit code; `answer: <CODE>` on stderr is diagnostic. Logs the id, the
 * choice and the text length — never the text.
 */
async function runAnswer(ws, input) {
  const request = { towerId: notifyId, questionId: answer, ...(choice !== null ? { choice } : {}), ...(input.text !== null ? { text: input.text } : {}) }
  const finish = (exitCode, code, fields = {}) => {
    logEvent('bat-terminal', 'answer', { questionId: answer, towerId: notifyId, choice, textLength: input.text?.length ?? 0, stdinBytes: input.stdinBytes, result: code, ...fields, ignoredFrames })
    logEvent('bat-terminal', 'exit', { code: exitCode, reason: exitCode === 0 ? 'answer-done' : `answer-${code}` })
    ws.close()
    process.exit(exitCode)
  }

  const invokeId = makeId()
  ws.send(JSON.stringify({ type: 'invoke', id: invokeId, channel: 'question:answer', args: [request] }))
  logEvent('bat-terminal', 'await-invoke-response', { timeoutMs: 3000, channel: 'question:answer' })
  let resp
  try {
    resp = await waitForMessage(ws, invokeId)
  } catch (err) {
    const msg = err?.message || String(err)
    console.error(`Error: Invoke response timeout: ${msg}`)
    console.error('answer: TIMEOUT')
    return finish(1, 'TIMEOUT', { error: msg })
  }
  if (resp.error) {
    const text = String(resp.error)
    // A BAT from before T0607 has no such channel (the capability refuses it, or no handler).
    const code = /No handler for channel/i.test(text) || text === 'Forbidden: channel-not-allowed' ? 'UNSUPPORTED' : /Forbidden/i.test(text) ? 'FORBIDDEN' : 'ERROR'
    const message = {
      UNSUPPORTED: 'This BAT does not support --answer (update BAT)',
      FORBIDDEN: `Not allowed to answer (only a Tower tab, with --notify-id = its own terminal ID): ${text}`,
    }[code] ?? `Failed to answer: ${text}`
    console.error(`Error: ${message}`)
    console.error(`answer: ${code}`)
    return finish(1, code, { error: text })
  }
  const result = resp.result
  if (result && typeof result === 'object' && result.ok === true) {
    console.log(`✓ Question answered: ${String(result.questionId ?? answer)}`)
    console.log(`  answered: ${String(result.questionId ?? answer)}`)
    return finish(0, 'OK', { masked: result.masked ?? 0 })
  }
  const code = result && typeof result === 'object' && typeof result.code === 'string' ? result.code : 'ERROR'
  const lost = code === 'NOT_FOUND' && result?.status === 'lost'
  const status = typeof result?.status === 'string' ? result.status : null
  const endReason = typeof result?.endReason === 'string' ? result.endReason : null
  if (code === 'CLOSED' && status) console.log(`  status: ${status}${endReason ? ` ${endReason}` : ''}`)
  const detail = lost
    ? `${answer} belonged to a BAT that has restarted since (it is gone; answer in the work order instead)`
    : {
      NOT_FOUND: `BAT does not know ${answer} (mistyped, or ended more than 10 min ago)`,
      NOT_OWNER: `${answer} was not sent to terminal ${notifyId}`,
      CLOSED: `${answer} is ${status ?? 'closed'} already${endReason ? ` (${endReason})` : ''}; the first answer counts`,
      INVALID_ARGS: 'BAT rejected the answer (a --choice out of range, a choice the question needs, text too long or with a control character)',
    }[code] ?? 'the question was not answered'
  console.error(`Error: Not answered (${lost ? 'LOST' : code}): ${detail}${typeof result?.message === 'string' ? ` — ${result.message}` : ''}`)
  console.error(`answer: ${lost ? 'LOST' : code}`)
  return finish(ANSWER_EXIT[code] ?? 1, lost ? 'LOST' : code, { ...(status ? { status } : {}), ...(endReason ? { endReason } : {}) })
}

/**
 * T1053 (T1051〈六〉): `terminal:new-conversation { now?, countdownSeconds? }` — BAT schedules the swap of
 * this tab (the host takes the caller's id from its capability) and answers at once.
 * 🔴 The exit codes, the stderr codes and the last stdout line are a contract with CT.
 */
function newConversationRequest(now, countdownSeconds) {
  return { ...(now ? { now: true } : {}), ...(countdownSeconds !== null && countdownSeconds !== undefined ? { countdownSeconds } : {}) }
}

async function runNewConversation(ws) {
  const request = newConversationRequest(newConversationNow, newConversationCountdown)
  const finish = (exitCode, code, fields = {}) => {
    logEvent('bat-terminal', 'new-conversation', { now: newConversationNow, ...(newConversationCountdown !== null ? { countdownSeconds: newConversationCountdown } : {}), result: code, ...fields, ignoredFrames })
    logEvent('bat-terminal', 'exit', { code: exitCode, reason: exitCode === 0 ? 'new-conversation-scheduled' : `new-conversation-${code}` })
    ws.close()
    process.exit(exitCode)
  }

  const invokeId = makeId()
  ws.send(JSON.stringify({ type: 'invoke', id: invokeId, channel: 'terminal:new-conversation', args: [request] }))
  logEvent('bat-terminal', 'await-invoke-response', { timeoutMs: 3000, channel: 'terminal:new-conversation' })
  let resp
  try {
    resp = await waitForMessage(ws, invokeId)
  } catch (err) {
    const msg = err?.message || String(err)
    console.error(`Error: Invoke response timeout: ${msg}`)
    console.error('new-conversation: TIMEOUT')
    return finish(1, 'TIMEOUT', { error: msg })
  }
  if (resp.error) {
    const text = String(resp.error)
    // A BAT from before T1053 has no such channel (the capability refuses it, or no handler).
    const code = /No handler for channel/i.test(text) || text === 'Forbidden: channel-not-allowed' ? 'UNSUPPORTED' : /Forbidden/i.test(text) ? 'FORBIDDEN' : 'ERROR'
    const message = {
      UNSUPPORTED: 'This BAT does not support --new-conversation (update BAT)',
      FORBIDDEN: `Not allowed to ask for a new conversation (only a Tower tab, for itself): ${text}`,
    }[code] ?? `Failed to ask for a new conversation: ${text}`
    console.error(`Error: ${message}`)
    console.error(`new-conversation: ${code}`)
    return finish(1, code, { error: text })
  }
  const result = resp.result
  if (result && typeof result === 'object' && result.ok === true) {
    const seconds = Number.isInteger(result.countdownSeconds) ? result.countdownSeconds : newConversationCountdown
    const source = result.countdownSource === 'tower' || result.countdownSource === 'settings' ? result.countdownSource : (newConversationCountdown !== null ? 'tower' : 'settings')
    console.log(`✓ New conversation scheduled: ${String(result.terminalId ?? '')}`)
    if (typeof result.phase === 'string') console.log(`  phase: ${result.phase}`)
    console.log(`  new-conversation: scheduled (countdown ${seconds}s, source ${source})`)
    return finish(0, 'OK', { phase: typeof result.phase === 'string' ? result.phase : null, countdownSeconds: seconds, source })
  }
  const code = result && typeof result === 'object' && typeof result.code === 'string' ? result.code : 'ERROR'
  const reason = code === 'NOT_ELIGIBLE' && typeof result?.reason === 'string' && /^[a-z-]{1,32}$/.test(result.reason) ? result.reason : null
  const detail = typeof result?.detail === 'string' && result.detail ? result.detail : 'the new conversation was not scheduled'
  console.error(`Error: New conversation not scheduled (${code}${reason ? ` ${reason}` : ''}): ${detail}`)
  console.error(`new-conversation: ${code}${reason ? ` ${reason}` : ''}`)
  return finish(NEW_CONVERSATION_EXIT[code] ?? 1, code, reason ? { reason } : {})
}

// T0200/BUG-046: Safety net for rejections that escape main()'s await chain
// (e.g., event-loop-scheduled promises inside MinimalWS or waitForMessage
// after main resolved). main().catch() alone can't see those.
process.on('unhandledRejection', (reason) => {
  const err = reason instanceof Error ? reason : new Error(String(reason))
  console.error(`Error: Unhandled rejection: ${err.message}`)
  logEvent('bat-terminal', 'exit', {
    code: 1,
    reason: 'unhandled-rejection',
    error: err.message,
    stack: err.stack,
  })
  process.exit(1)
})

main().catch((err) => {
  console.error(`Error: ${err.message}`)
  logEvent('bat-terminal', 'exit', { code: 1, reason: 'unhandled', error: err.message })
  process.exit(1)
})
