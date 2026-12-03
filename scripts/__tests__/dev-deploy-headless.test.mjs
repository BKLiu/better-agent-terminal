// @vitest-environment node
// T0391 — scripts/dev-deploy-headless.mjs (PLAN-036 P0-D)
// T0434 — helper scripts (serverBundleHelperScripts) deployed into <installRoot>/scripts

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  DEFAULT_STAGING_ROOT,
  DEFAULT_TAG,
  DEFAULT_WSL_INSTALL_ROOT,
  HELPER_PREFIX,
  HELPER_SUBDIR,
  deployDir,
  inspectDir,
  loadBuildConfig,
  loadHelperScripts,
  parseHelperScripts,
  stageHelperScripts,
  main,
  outputFileNames,
  parseArgs,
  parseBuildConfig,
  parseScriptOutput,
  planDeploy,
  planRollback,
  renderBashScript,
  renderListenCheck,
  rollbackDir,
  sha256,
  shq,
} from '../dev-deploy-headless.mjs'

const FILES = ['server-entry.js', 'headless-entry.js', 'lockfile.js', 'dataDir.js']
const HELPERS = ['bat-terminal.mjs', 'bat-notify.mjs', 'bat-mcp.mjs', 'bat-hook.mjs', '_bat-cert.mjs', '_bat-logger.mjs', '_bat-connect-retry.mjs']
const REPO_SCRIPTS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

function makeInstallRoot() {
  const root = mkdtempSync(path.join(tmpdir(), 't0391-root-'))
  mkdirSync(path.join(root, 'electron', 'remote'), { recursive: true })
  return root
}

function remote(root, name) {
  return path.join(root, 'electron', 'remote', name)
}

function snapshot(dir) {
  const out = {}
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = path.join(d, name)
      if (statSync(p).isDirectory()) walk(p)
      else out[path.relative(dir, p)] = sha256(readFileSync(p))
    }
  }
  walk(dir)
  return out
}

describe('parseArgs', () => {
  it('defaults to dry-run with restart, default tag and default WSL install root', () => {
    const opts = parseArgs(['--target', 'wsl:Ubuntu-24.04'])
    expect(opts.target).toEqual({ kind: 'wsl', distro: 'Ubuntu-24.04' })
    expect(opts.yes).toBe(false)
    expect(opts.rollback).toBe(false)
    expect(opts.restart).toBe(true)
    expect(opts.tag).toBe(DEFAULT_TAG)
    expect(opts.installRoot).toBe(DEFAULT_WSL_INSTALL_ROOT)
  })

  it('parses all flags, --flag=value form and repeated --expect-string', () => {
    const opts = parseArgs([
      '--target=wsl:Debian',
      '--yes',
      '--no-restart',
      '--rollback',
      '--tag',
      't0391',
      '--install-root',
      '/opt/bat-server',
      '--expect-string',
      'MARKER_A',
      '--expect-string=MARKER B',
    ])
    expect(opts).toMatchObject({
      target: { kind: 'wsl', distro: 'Debian' },
      yes: true,
      restart: false,
      rollback: true,
      tag: 't0391',
      installRoot: '/opt/bat-server',
      expectStrings: ['MARKER_A', 'MARKER B'],
    })
  })

  it('resolves dir: targets to an absolute path and leaves installRoot null', () => {
    const opts = parseArgs(['--target', 'dir:some/rel/dir'])
    expect(opts.target.kind).toBe('dir')
    expect(path.isAbsolute(opts.target.path)).toBe(true)
    expect(opts.installRoot).toBeNull()
  })

  it.each(['Ubuntu 24.04', 'Ubuntu;rm -rf ~', '$(id)', 'a|b', '', 'Ubuntu`x`'])(
    'rejects distro %j outside the [A-Za-z0-9._-]+ whitelist',
    (distro) => {
      expect(() => parseArgs(['--target', `wsl:${distro}`])).toThrow(/distro/)
    }
  )

  it('rejects bad tags, bad install roots and misplaced --install-root', () => {
    expect(() => parseArgs(['--target', 'wsl:U', '--tag', 'a b'])).toThrow(/--tag/)
    expect(() => parseArgs(['--target', 'wsl:U', '--tag', '../x'])).toThrow(/--tag/)
    expect(() => parseArgs(['--target', 'wsl:U', '--install-root', 'relative/path'])).toThrow(/install-root/)
    expect(() => parseArgs(['--target', 'wsl:U', '--install-root', '~/a/../b'])).toThrow(/install-root/)
    expect(() => parseArgs(['--target', 'wsl:U', '--install-root', '/x;rm'])).toThrow(/install-root/)
    expect(() => parseArgs(['--target', 'dir:x', '--install-root', '/x'])).toThrow(/only applies to wsl/)
  })

  it('rejects missing target, unknown args and missing values', () => {
    expect(() => parseArgs([])).toThrow(/--target is required/)
    expect(() => parseArgs(['--target', 'ssh:host'])).toThrow(/Unsupported --target/)
    expect(() => parseArgs(['--target', 'wsl:U', '--force'])).toThrow(/Unknown argument/)
    expect(() => parseArgs(['--target'])).toThrow(/Missing value/)
    expect(() => parseArgs(['--target', 'wsl:U', '--tag', '--yes'])).toThrow(/Missing value for --tag/)
  })

  it('returns early for --help without requiring a target', () => {
    expect(parseArgs(['--help']).help).toBe(true)
  })
})

describe('build config parsed from build-server-bundle.mjs', () => {
  it('reads entryPoints / externals / esbuild options from the real build script', () => {
    const config = loadBuildConfig()
    expect(config.entryPoints).toEqual([
      'electron/remote/server-entry.ts',
      'electron/remote/headless-entry.ts',
      'electron/remote/lockfile.ts',
      'electron/remote/dataDir.ts',
    ])
    expect(outputFileNames(config.entryPoints)).toEqual(FILES)
    expect(config.options).toEqual({
      bundle: true,
      platform: 'node',
      target: 'node24',
      format: 'cjs',
      sourcemap: 'inline',
    })
    // The hand-copied list in T0385 missed these; they must come from the script.
    for (const pkg of ['@kutalia/whisper-node-addon', '@anthropic-ai/claude-agent-sdk-linux-x64', '@lydell/node-pty-linux-x64']) {
      expect(config.externals).toContain(pkg)
    }
  })

  it('matches the externalPackages array in the build script exactly', () => {
    const source = readFileSync(fileURLToPath(new URL('../build-server-bundle.mjs', import.meta.url)), 'utf8')
    const block = source.slice(source.indexOf('const externalPackages'), source.indexOf(']', source.indexOf('const externalPackages')))
    const expected = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1])
    expect(loadBuildConfig().externals).toEqual(expected)
  })

  it('fails fast instead of falling back when the build script shape drifts', () => {
    const good = `
const externalPackages = ['a', "b"]
async function bundleServerEntry() {
  await build({
    entryPoints: [resolveProjectPath('electron', 'remote', 'x.ts')],
    bundle: true, platform: 'node', target: 'node24', format: 'cjs', sourcemap: 'inline',
    external: externalPackages,
  })
}`
    expect(parseBuildConfig(good)).toMatchObject({ entryPoints: ['electron/remote/x.ts'], externals: ['a', 'b'] })
    expect(() => parseBuildConfig(good.replace('const externalPackages', 'const ext'))).toThrow(/externalPackages/)
    expect(() => parseBuildConfig(good.replace('external: externalPackages', 'external: []'))).toThrow(/externalPackages/)
    expect(() => parseBuildConfig(good.replace("format: 'cjs', ", ''))).toThrow(/"format"/)
    expect(() => parseBuildConfig(good.replace('bundleServerEntry', 'other'))).toThrow(/bundleServerEntry/)
  })
})

describe('helper scripts parsed from build-server-bundle.mjs (T0434)', () => {
  it('reads serverBundleHelperScripts from the real build script', () => {
    expect(loadHelperScripts()).toEqual(HELPERS)
    const source = readFileSync(fileURLToPath(new URL('../build-server-bundle.mjs', import.meta.url)), 'utf8')
    const start = source.indexOf('const serverBundleHelperScripts')
    const expected = [...source.slice(start, source.indexOf(']', start)).matchAll(/'([^']+)'/g)].map((m) => m[1])
    expect(loadHelperScripts()).toEqual(expected)
  })

  it('fails fast when the list is gone, empty or holds an unsafe name', () => {
    expect(parseHelperScripts(`const serverBundleHelperScripts = ['a.mjs', "b.mjs"]`)).toEqual(['a.mjs', 'b.mjs'])
    expect(() => parseHelperScripts('const helpers = []')).toThrow(/serverBundleHelperScripts/)
    expect(() => parseHelperScripts('const serverBundleHelperScripts = []')).toThrow(/empty/)
    expect(() => parseHelperScripts(`const serverBundleHelperScripts = ['../x.mjs']`)).toThrow(/invalid helper script name/)
  })

  it('stages exactly the listed helpers from <repo>/scripts and refuses a missing one', () => {
    const staging = mkdtempSync(path.join(tmpdir(), 't0434-helpers-'))
    try {
      stageHelperScripts(HELPERS, staging)
      expect(readdirSync(staging).sort()).toEqual([...HELPERS].sort())
      for (const name of HELPERS) {
        expect(sha256(readFileSync(path.join(staging, name)))).toBe(sha256(readFileSync(path.join(REPO_SCRIPTS, name))))
      }
      expect(() => stageHelperScripts(['no-such-helper.mjs'], staging)).toThrow(/helper script missing/)
    } finally {
      rmSync(staging, { recursive: true, force: true })
    }
  })
})

describe('planning', () => {
  it('classifies overwrite / create / unchanged and backup intent', () => {
    const installed = new Map([
      ['a.js', { sha: 'old', backup: false }],
      ['b.js', { sha: 'same', backup: true }],
      ['c.js', { sha: 'old', backup: true }],
    ])
    const plan = planDeploy(
      [
        { name: 'a.js', sha: 'new' },
        { name: 'b.js', sha: 'same' },
        { name: 'c.js', sha: 'new' },
        { name: 'd.js', sha: 'new' },
      ],
      installed
    )
    expect(plan.map((p) => [p.name, p.action, p.backup])).toEqual([
      ['a.js', 'overwrite', 'create'],
      ['b.js', 'unchanged', 'keep-existing'],
      ['c.js', 'overwrite', 'keep-existing'],
      ['d.js', 'create', 'absent-marker'],
    ])
  })

  it('classifies rollback actions', () => {
    const installed = new Map([
      ['a.js', { sha: 'dev', backup: true, backupSha: 'orig', absent: false }],
      ['b.js', { sha: 'orig', backup: true, backupSha: 'orig', absent: false }],
      ['c.js', { sha: 'dev', backup: false, backupSha: null, absent: true }],
      ['d.js', { sha: 'x', backup: false, backupSha: null, absent: false }],
    ])
    expect(planRollback(['a.js', 'b.js', 'c.js', 'd.js'], installed).map((p) => p.action)).toEqual([
      'restore',
      'unchanged',
      'remove-created',
      'skip-no-backup',
    ])
  })

  it('parses FILE / EXPECT lines from the bash script output', () => {
    const out = 'DEST /x\nFILE\ta.js\tabc\tMISSING\tno\nFILE\tb.js\tMISSING\tMISSING\tyes\nEXPECT\ta.js\tM\t2\nIS_ACTIVE active\n'
    const parsed = parseScriptOutput(out)
    expect(parsed.files.get('a.js')).toEqual({ sha: 'abc', backup: false, backupSha: null, absent: false })
    expect(parsed.files.get('b.js')).toEqual({ sha: null, backup: false, backupSha: null, absent: true })
    expect(parsed.expects).toEqual([{ name: 'a.js', marker: 'M', count: 2 }])
    expect(parsed.other).toEqual(['DEST /x', 'IS_ACTIVE active'])
  })
})

describe('dir: target (local fs)', () => {
  let root
  let staging

  beforeEach(() => {
    root = makeInstallRoot()
    staging = mkdtempSync(path.join(tmpdir(), 't0391-staging-'))
    for (const name of ['a.js', 'b.js']) writeFileSync(path.join(staging, name), `new ${name}`)
    writeFileSync(remote(root, 'a.js'), 'orig a.js')
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
    rmSync(staging, { recursive: true, force: true })
  })

  it('backs up once, keeps the first backup on redeploy, and rolls back', () => {
    deployDir(root, staging, ['a.js', 'b.js'], 'dev')
    expect(readFileSync(remote(root, 'a.js'), 'utf8')).toBe('new a.js')
    expect(readFileSync(remote(root, 'a.js.bak-dev'), 'utf8')).toBe('orig a.js')
    expect(existsSync(remote(root, 'b.js.bak-dev.absent'))).toBe(true)

    writeFileSync(path.join(staging, 'a.js'), 'newer a.js')
    deployDir(root, staging, ['a.js', 'b.js'], 'dev')
    expect(readFileSync(remote(root, 'a.js.bak-dev'), 'utf8')).toBe('orig a.js')
    // b.js did not exist originally: a redeploy must not back up the dev copy
    expect(existsSync(remote(root, 'b.js.bak-dev'))).toBe(false)

    expect(rollbackDir(root, ['a.js', 'b.js'], 'dev')).toEqual(['RESTORED a.js', 'REMOVED b.js'])
    expect(readFileSync(remote(root, 'a.js'), 'utf8')).toBe('orig a.js')
    expect(existsSync(remote(root, 'b.js'))).toBe(false)
    expect(inspectDir(root, ['a.js'], 'dev').files.get('a.js')).toMatchObject({ backup: true, absent: false })
  })

  it('refuses a missing install root', () => {
    expect(() => inspectDir(path.join(root, 'nope'), ['a.js'], 'dev')).toThrow(/install root missing/)
  })

  it('T0434: helpers go into <root>/scripts (created when missing), with the same backup / rollback rules', () => {
    const scriptsDir = path.join(root, ...HELPER_SUBDIR)
    expect(() => inspectDir(root, ['h.mjs'], 'dev', { subdir: HELPER_SUBDIR })).toThrow(/install root missing/)
    expect(inspectDir(root, ['h.mjs'], 'dev', { subdir: HELPER_SUBDIR, allowMissing: true }).files.get('h.mjs')).toEqual({ sha: null, backup: false, backupSha: null, absent: false })

    writeFileSync(path.join(staging, 'h.mjs'), 'new h.mjs')
    deployDir(root, staging, ['h.mjs'], 'dev', { subdir: HELPER_SUBDIR, create: true })
    expect(readFileSync(path.join(scriptsDir, 'h.mjs'), 'utf8')).toBe('new h.mjs')
    expect(existsSync(path.join(scriptsDir, 'h.mjs.bak-dev.absent'))).toBe(true)
    // electron/remote is untouched by the helper group
    expect(readFileSync(remote(root, 'a.js'), 'utf8')).toBe('orig a.js')

    expect(rollbackDir(root, ['h.mjs'], 'dev', { subdir: HELPER_SUBDIR, prefix: HELPER_PREFIX })).toEqual(['REMOVED scripts/h.mjs'])
    expect(existsSync(path.join(scriptsDir, 'h.mjs'))).toBe(false)
  })
})

// T0795 / BUG-201: every test builds into its own mkdtemp staging dir (`main(argv, { stagingRoot })`),
// never the shared default <repo>/dist-server/dev-deploy-headless — two `test:unit` runs on the same
// checkout used to overwrite each other's build there (EPERM / ENOENT / EBUSY).
describe('main() dry-run never writes', () => {
  let root
  let staging
  let logSpy
  const run = (argv) => main(argv, { stagingRoot: staging })

  beforeEach(() => {
    root = makeInstallRoot()
    staging = mkdtempSync(path.join(tmpdir(), 't0795-staging-'))
    for (const name of FILES) writeFileSync(remote(root, name), `orig ${name}`)
    writeFileSync(remote(root, 'server-entry.js.bak-dev'), 'orig server-entry.js')
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
  })

  afterEach(() => {
    logSpy.mockRestore()
    rmSync(root, { recursive: true, force: true })
    rmSync(staging, { recursive: true, force: true })
  })

  it('deploy dry-run builds into staging but leaves the install root untouched', async () => {
    const before = snapshot(root)
    expect(await run(['--target', `dir:${root}`])).toBe(0)
    expect(snapshot(root)).toEqual(before)
    // T0795: the build and the staged helpers land in the given staging dir
    for (const name of FILES) expect(existsSync(path.join(staging, name))).toBe(true)
    for (const name of HELPERS) expect(existsSync(path.join(staging, ...HELPER_SUBDIR, name))).toBe(true)
    const output = logSpy.mock.calls.flat().join('\n')
    expect(output).toMatch(/DRY-RUN/)
    expect(output).toMatch(/server-entry\.js\s+built=[0-9a-f]{12} installed=[0-9a-f]{12} action=overwrite backup=keep-existing/)
    // T0434: the helpers are planned too (not installed yet → create); nothing written
    expect(existsSync(path.join(root, ...HELPER_SUBDIR))).toBe(false)
    for (const name of HELPERS) {
      expect(output).toMatch(new RegExp(`scripts/${name.replace('.', '\\.')}\\s+built=[0-9a-f]{12} installed=MISSING action=create backup=absent-marker`))
    }
  }, 120_000)

  it('T0434: --yes deploys JS + helpers into a dir target, --rollback --yes takes both back', async () => {
    expect(await run(['--target', `dir:${root}`, '--yes', '--tag', 't0434'])).toBe(0)
    for (const name of HELPERS) {
      expect(sha256(readFileSync(path.join(root, 'scripts', name)))).toBe(sha256(readFileSync(path.join(REPO_SCRIPTS, name))))
      expect(existsSync(path.join(root, 'scripts', `${name}.bak-t0434.absent`))).toBe(true)
    }
    expect(readFileSync(remote(root, 'server-entry.js.bak-t0434'), 'utf8')).toBe('orig server-entry.js')
    expect(logSpy.mock.calls.flat().join('\n')).toMatch(/deployed sha256 matches built output/)

    expect(await run(['--target', `dir:${root}`, '--rollback', '--yes', '--tag', 't0434'])).toBe(0)
    for (const name of HELPERS) expect(existsSync(path.join(root, 'scripts', name))).toBe(false)
    expect(readFileSync(remote(root, 'server-entry.js'), 'utf8')).toBe('orig server-entry.js')
    expect(logSpy.mock.calls.flat().join('\n')).toContain('REMOVED scripts/bat-terminal.mjs')
  }, 120_000)

  it('T0795: the CLI default staging root stays <repo>/dist-server/dev-deploy-headless', () => {
    expect(DEFAULT_STAGING_ROOT).toBe(path.join(REPO_SCRIPTS, '..', 'dist-server', 'dev-deploy-headless'))
  })

  it('rollback dry-run leaves the install root untouched', async () => {
    const before = snapshot(root)
    expect(await run(['--target', `dir:${root}`, '--rollback'])).toBe(0)
    expect(snapshot(root)).toEqual(before)
    expect(readdirSync(staging)).toEqual([]) // rollback builds nothing
  })
})

// T0786 / BUG-195: the round-trip tests run the generated script with a real bash (Git Bash on
// Windows: every sha256sum / cp is a new process). In the whole `test:unit` on 24 cores they slow
// evenly; measured before T0786 up to 10.8 s (`deploy + rollback round-trip …`, timed out) against
// the default 5 s. 30 s ≈ 3× that, the same as each script's own execFileSync timeout.
describe('renderBashScript (WSL target)', { timeout: 30_000 }, () => {
  const base = { installRoot: '~/.local/bat-server', stagingDir: '/mnt/d/x', files: FILES, tag: 'dev', restart: true, expectStrings: [] }

  it('inspect mode is read-only', () => {
    const script = renderBashScript('inspect', base)
    expect(script).not.toMatch(/\bcp\b|\brm\b|systemctl|: >/)
    expect(script).toContain(`ROOT="$HOME"/'.local/bat-server'`)
  })

  it('deploy mode never overwrites an existing backup and restarts only when asked', () => {
    const script = renderBashScript('deploy', base)
    expect(script).toContain('if [ ! -e "$DEST/$f.bak-$TAG" ] && [ ! -e "$DEST/$f.bak-$TAG.absent" ]; then')
    expect(script).toContain('cp -p "$DEST/$f" "$DEST/$f.bak-$TAG"')
    expect(script).toContain('systemctl --user restart bat-server')
    expect(renderBashScript('deploy', { ...base, restart: false })).not.toContain('systemctl')
  })

  it('checks LISTEN sockets by the service PID, not by process name', () => {
    const script = renderBashScript('deploy', base)
    expect(script).not.toContain("grep -E 'node|bat-server'")
    expect(script).toContain('systemctl --user show -p MainPID --value bat-server')
    expect(script).toContain('systemctl --user show -p ControlGroup --value bat-server')
    for (const line of renderListenCheck()) expect(script).toContain(line)
    expect(renderBashScript('deploy', { ...base, restart: false })).not.toMatch(/LISTEN|ss -ltnp/)
    expect(renderBashScript('rollback', { ...base, restart: false })).not.toMatch(/LISTEN|ss -ltnp/)
  })

  it('single-quotes untrusted values', () => {
    expect(shq(`it's $(id)`)).toBe(`'it'\\''s $(id)'`)
    const script = renderBashScript('deploy', { ...base, expectStrings: [`$(touch /tmp/pwn)'`] })
    expect(script).toContain(`-- '$(touch /tmp/pwn)'\\'''`)
  })

  it('rejects unsafe tags / file names', () => {
    expect(() => renderBashScript('deploy', { ...base, tag: 'a;b' })).toThrow(/tag/)
    expect(() => renderBashScript('deploy', { ...base, files: ['a b.js'] })).toThrow(/file name/)
    expect(() => renderBashScript('deploy', { ...base, helpers: { files: ['x;y.mjs'], stagingDir: '/s' } })).toThrow(/file name/)
  })

  it('T0434: the helper group targets <root>/scripts, is created only on deploy and never required', () => {
    const helpers = { files: HELPERS, stagingDir: '/mnt/d/x/scripts' }
    const deploy = renderBashScript('deploy', { ...base, helpers })
    expect(deploy).toContain('DEST="$ROOT/scripts"')
    expect(deploy).toContain(`SRC='/mnt/d/x/scripts'`)
    expect(deploy.match(/mkdir -p "\$DEST" \|\| exit 7/g)).toHaveLength(1)
    expect(deploy.match(/ERROR install-root-missing/g)).toHaveLength(1) // electron/remote only
    expect(deploy).toContain('"scripts/$f" "$(sha "$DEST/$f")"')
    const inspect = renderBashScript('inspect', { ...base, helpers })
    expect(inspect).not.toMatch(/\bcp\b|\brm\b|mkdir|systemctl|: >/)
    expect(inspect).toContain('DEST="$ROOT/scripts"')
    // without helpers the script has a single group, as before T0434
    expect(renderBashScript('deploy', base)).not.toContain('$ROOT/scripts')
  })

  // Execute the generated script for real with a local POSIX bash. On Windows
  // only Git Bash is used (explicit path) — never PATH `bash`, which may be WSL.
  const localBash =
    process.platform === 'win32'
      ? ['C:\\Program Files\\Git\\bin\\bash.exe', 'C:\\Program Files\\Git\\usr\\bin\\bash.exe'].find((p) => existsSync(p))
      : ['/bin/bash', '/usr/bin/bash'].find((p) => existsSync(p))

  it.skipIf(!localBash)('deploy + rollback round-trip through the generated script', () => {
    const root = makeInstallRoot()
    const staging = mkdtempSync(path.join(tmpdir(), 't0391-staging-'))
    const scripts = mkdtempSync(path.join(tmpdir(), 't0391-sh-'))
    const posix = (p) => p.replace(/\\/g, '/')
    try {
      writeFileSync(remote(root, 'a.js'), 'orig a.js')
      writeFileSync(path.join(staging, 'a.js'), 'new a.js MARKER')
      writeFileSync(path.join(staging, 'b.js'), 'new b.js')
      const opts = { installRoot: posix(root), stagingDir: posix(staging), files: ['a.js', 'b.js'], tag: 't0391', restart: false, expectStrings: ['MARKER'] }
      const run = (mode) => {
        const file = path.join(scripts, `${mode}.sh`)
        writeFileSync(file, renderBashScript(mode, opts))
        return parseScriptOutput(execFileSync(localBash, [posix(file)], { encoding: 'utf8', timeout: 30_000 }))
      }

      const before = snapshot(root)
      expect(run('inspect').files.get('a.js').sha).toBe(sha256(Buffer.from('orig a.js')))
      expect(snapshot(root)).toEqual(before)

      run('deploy')
      writeFileSync(path.join(staging, 'a.js'), 'new a.js MARKER v2')
      const deployed = run('deploy')
      expect(existsSync(remote(root, 'b.js.bak-t0391'))).toBe(false)
      expect(deployed.files.get('a.js')).toMatchObject({ sha: sha256(Buffer.from('new a.js MARKER v2')), backupSha: sha256(Buffer.from('orig a.js')) })
      expect(deployed.files.get('b.js')).toMatchObject({ absent: true })
      expect(deployed.expects).toEqual([
        { name: 'a.js', marker: 'MARKER', count: 1 },
        { name: 'b.js', marker: 'MARKER', count: 0 },
      ])

      const rolled = run('rollback')
      expect(rolled.other).toEqual(expect.arrayContaining(['RESTORED a.js', 'REMOVED b.js']))
      expect(readFileSync(remote(root, 'a.js'), 'utf8')).toBe('orig a.js')
      expect(existsSync(remote(root, 'b.js'))).toBe(false)
    } finally {
      for (const d of [root, staging, scripts]) rmSync(d, { recursive: true, force: true })
    }
  })

  it.skipIf(!localBash)('T0434: helper group round-trip — scripts/ created, FILE lines named scripts/<f>, rollback removes them', () => {
    const root = makeInstallRoot()
    const staging = mkdtempSync(path.join(tmpdir(), 't0434-staging-'))
    const scripts = mkdtempSync(path.join(tmpdir(), 't0434-sh-'))
    const posix = (p) => p.replace(/\\/g, '/')
    try {
      mkdirSync(path.join(staging, 'scripts'))
      writeFileSync(path.join(staging, 'a.js'), 'new a.js')
      writeFileSync(path.join(staging, 'scripts', 'h.mjs'), 'new h.mjs')
      const opts = { installRoot: posix(root), stagingDir: posix(staging), files: ['a.js'], tag: 't0434', restart: false, expectStrings: [], helpers: { files: ['h.mjs'], stagingDir: posix(path.join(staging, 'scripts')) } }
      const run = (mode) => {
        const file = path.join(scripts, `${mode}.sh`)
        writeFileSync(file, renderBashScript(mode, opts))
        return parseScriptOutput(execFileSync(localBash, [posix(file)], { encoding: 'utf8', timeout: 30_000 }))
      }

      const inspected = run('inspect')
      expect(inspected.files.get('scripts/h.mjs')).toEqual({ sha: null, backup: false, backupSha: null, absent: false })
      expect(existsSync(path.join(root, 'scripts'))).toBe(false)

      const deployed = run('deploy')
      expect(readFileSync(path.join(root, 'scripts', 'h.mjs'), 'utf8')).toBe('new h.mjs')
      expect(deployed.files.get('scripts/h.mjs')).toMatchObject({ sha: sha256(Buffer.from('new h.mjs')), absent: true })
      expect(deployed.files.get('a.js')).toMatchObject({ sha: sha256(Buffer.from('new a.js')) })

      const rolled = run('rollback')
      expect(rolled.other).toEqual(expect.arrayContaining(['REMOVED a.js', 'REMOVED scripts/h.mjs']))
      expect(existsSync(path.join(root, 'scripts', 'h.mjs'))).toBe(false)
    } finally {
      for (const d of [root, staging, scripts]) rmSync(d, { recursive: true, force: true })
    }
  })

  // Run the LISTEN check with systemctl / ss stubbed as bash functions. The
  // fake ControlGroup path does not exist, so the MainPID fallback is exercised.
  const SS_SAMPLE = [
    'State  Recv-Q Send-Q  Local Address:Port Peer Address:PortProcess',
    'LISTEN 0      4096    127.0.0.53%lo:53        0.0.0.0:*',
    'LISTEN 0      511         127.0.0.1:9877      0.0.0.0:*    users:(("MainThread",pid=1234,fd=21))',
    'LISTEN 0      511           0.0.0.0:8080      0.0.0.0:*    users:(("node",pid=12345,fd=19))',
    'LISTEN 0      511           0.0.0.0:3000      0.0.0.0:*    users:(("node",pid=123,fd=7),("node",pid=1234,fd=8))',
  ].join('\n')
  const runListenCheck = (mainPid) => {
    const dir = mkdtempSync(path.join(tmpdir(), 't0395-sh-'))
    try {
      writeFileSync(path.join(dir, 'ss.txt'), SS_SAMPLE + '\n')
      const file = path.join(dir, 'listen.sh')
      writeFileSync(
        file,
        [
          `systemctl() { case "$*" in *MainPID*) echo ${shq(mainPid)} ;; *ControlGroup*) echo /t0395-no-such-cgroup ;; esac; }`,
          `ss() { cat ${shq(path.join(dir, 'ss.txt').replace(/\\/g, '/'))}; }`,
          ...renderListenCheck(),
        ].join('\n') + '\n'
      )
      return execFileSync(localBash, [file.replace(/\\/g, '/')], { encoding: 'utf8', timeout: 30_000 }).trim().split('\n')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }

  it.skipIf(!localBash)('LISTEN check matches pid=<n>, exactly against an ss sample', () => {
    expect(runListenCheck('1234')).toEqual([
      'LISTEN LISTEN 0      511         127.0.0.1:9877      0.0.0.0:*    users:(("MainThread",pid=1234,fd=21))',
      'LISTEN LISTEN 0      511           0.0.0.0:3000      0.0.0.0:*    users:(("node",pid=123,fd=7),("node",pid=1234,fd=8))',
    ])
    expect(runListenCheck('12')).toEqual(['LISTEN (none found for pid 12)'])
    expect(runListenCheck('0')).toEqual(['LISTEN (service has no running PID)'])
    expect(runListenCheck('')).toEqual(['LISTEN (service has no running PID)'])
  })
})
