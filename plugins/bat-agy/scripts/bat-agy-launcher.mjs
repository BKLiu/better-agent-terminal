#!/usr/bin/env node
// plugins/bat-agy/scripts/bat-agy-launcher.mjs
// PLAN-071 P2 / T0988 (BAT ↔ CT contract H-1 / H-3, T0987): the launcher of the BAT agy plugin (an
// Antigravity CLI plugin, plugins/bat-agy/). The user installs the plugin (README「BAT agy plugin」); BAT
// never installs it and never changes agy's settings.
//
// agy runs it two ways:
//   hooks.json (cwd = the plugin folder):  node ./scripts/bat-agy-launcher.mjs hook <session-start|pre-invocation|stop>
//     → `$BAT_HELPER_DIR/bat-hook.mjs agy-<event> --agy-hook-list <n>` (the hook script of the BAT that owns
//       this terminal; a remote tab runs the remote bat-server's copy), so only this plugin's event list can
//       be older than the BAT: `--agy-hook-list` tells BAT which list ran (→ `plugin-outdated`).
//   mcp_config.json:                       node ${PLUGIN_ROOT}/scripts/bat-agy-launcher.mjs mcp
//     → `$BAT_HELPER_DIR/bat-mcp.mjs` (BAT's read-only MCP shim) on this process's stdio. 🔴 The token is
//       never written anywhere: the MCP server inherits the agy tab's env (`BAT_REMOTE_PORT` /
//       `BAT_REMOTE_TOKEN`, T0985 measured), the config has no `env`.
//
// Trust model (as plugins/bat-hooks): the path comes from the env of the agy process. The launcher only runs
// a file named exactly `bat-hook.mjs` / `bat-mcp.mjs` in an absolute `BAT_HELPER_DIR`, when that file exists,
// and only inside a BAT tab (`BAT_REMOTE_PORT`, `BAT_REMOTE_TOKEN`, `BAT_TERMINAL_ID` all set). No argument,
// path or token is taken from anywhere else; nothing is written, logged or printed by the launcher.
//
// 🔴 The rules of BAT's hooks (T0590) apply to the hook mode: exit 0 always, nothing on stdout or stderr
// (agy reads a hook's stdout: a PreToolUse `{}` denies the tool, a Stop `{"decision":"continue"}` keeps the
// agent going — this plugin registers no PreToolUse / PostToolUse at all), done within LAUNCHER_DEADLINE_MS,
// silent on any failure. Outside BAT (no `BAT_*` env, or BAT uninstalled) both modes exit 0 at once.
//
// Node: this file runs with the `node` on PATH. The BAT script runs in this same process, unless the tab names
// another node (`BAT_HELPER_NODE`, e.g. a remote bat-server's bundled node): then that one runs it.
// Zero dependencies — Node.js built-in modules only. Windows (cmd), macOS and Linux (sh).

import { spawn } from 'node:child_process'
import { existsSync, realpathSync, statSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/** The version of this plugin's hook list (hooks.json). Equal to BAT's `BAT_AGY_HOOK_SET` when the list matches. */
export const PLUGIN_AGY_HOOK_LIST = 1
/** The scripts the launcher runs. */
export const BAT_HOOK_SCRIPT = 'bat-hook.mjs'
export const BAT_MCP_SCRIPT = 'bat-mcp.mjs'
/** Hard end of the hook mode (bat-hook.mjs ends within 1.8 s itself; agy's timeout is 5 s). */
export const LAUNCHER_DEADLINE_MS = 2500
/** The hook events of hooks.json → the agy event bat-hook.mjs knows. */
export const LAUNCHER_HOOK_EVENTS = {
  'session-start': 'agy-session-start',
  'pre-invocation': 'agy-pre-invocation',
  stop: 'agy-stop',
}
const REQUIRED_ENV = ['BAT_REMOTE_PORT', 'BAT_REMOTE_TOKEN', 'BAT_TERMINAL_ID']

function isFile(file) {
  try {
    return statSync(file).isFile()
  } catch {
    return false
  }
}

/**
 * What to run for `argv` (`['hook', <event>]` / `['mcp']`) under `env`, or null = exit 0 and do nothing:
 * `{ mode, script, args, node? }` (`node` = a `BAT_HELPER_NODE` other than this process's executable).
 * Never throws.
 */
export function resolveLaunch(argv, env = process.env, execPath = process.execPath) {
  try {
    const [mode, event] = Array.isArray(argv) ? argv : []
    let scriptName
    let args
    if (mode === 'hook') {
      if (typeof event !== 'string' || !Object.hasOwn(LAUNCHER_HOOK_EVENTS, event)) return null
      scriptName = BAT_HOOK_SCRIPT
      args = [LAUNCHER_HOOK_EVENTS[event], '--agy-hook-list', String(PLUGIN_AGY_HOOK_LIST)]
    } else if (mode === 'mcp') {
      scriptName = BAT_MCP_SCRIPT
      args = []
    } else {
      return null
    }
    for (const name of REQUIRED_ENV) if (!env[name]) return null
    const dir = env.BAT_HELPER_DIR
    if (typeof dir !== 'string' || !dir || dir.includes('\0') || !isAbsolute(dir)) return null
    const script = join(dir, scriptName)
    if (!isFile(script)) return null
    const node = env.BAT_HELPER_NODE
    if (typeof node === 'string' && node && !node.includes('\0') && isAbsolute(node) && existsSync(node) && resolve(node) !== resolve(execPath)) {
      return { mode, script, args, node }
    }
    return { mode, script, args }
  } catch {
    return null
  }
}

/**
 * Runs `launch` in another node; resolves with its exit code when it ends. The hook mode passes stdin on and
 * drops stdout / stderr; the MCP mode passes all three (stdio is the MCP transport).
 */
function runInNode(launch) {
  return new Promise((done) => {
    try {
      const stdio = launch.mode === 'mcp' ? 'inherit' : ['inherit', 'ignore', 'ignore']
      const child = spawn(launch.node, [launch.script, ...launch.args], { stdio, windowsHide: true })
      child.on('error', () => done(0))
      child.on('exit', (code) => done(typeof code === 'number' ? code : 0))
    } catch {
      done(0)
    }
  })
}

/** Runs the BAT script in this process: it sees itself as the entry script and runs its own main(). */
async function runHere(launch) {
  process.argv = [process.argv[0], launch.script, ...launch.args]
  await import(pathToFileURL(launch.script).href)
}

function isMainModule() {
  if (!process.argv[1]) return false
  try {
    const self = realpathSync(fileURLToPath(import.meta.url))
    const entry = realpathSync(resolve(process.argv[1]))
    return process.platform === 'win32' ? self.toLowerCase() === entry.toLowerCase() : self === entry
  } catch {
    return false
  }
}

if (isMainModule()) {
  const launch = resolveLaunch(process.argv.slice(2))
  if (!launch) process.exit(0)
  if (launch.mode === 'hook') {
    const deadline = setTimeout(() => process.exit(0), LAUNCHER_DEADLINE_MS)
    process.on('uncaughtException', () => process.exit(0))
    process.on('unhandledRejection', () => process.exit(0))
    void deadline
    if (launch.node) runInNode(launch).finally(() => process.exit(0))
    else runHere(launch).catch(() => process.exit(0)) // bat-hook.mjs ends the process itself (exit 0)
  } else if (launch.node) {
    // MCP: the server lives as long as agy keeps its stdio open
    runInNode(launch).then((code) => process.exit(code))
  } else {
    runHere(launch).catch(() => process.exit(0))
  }
}
