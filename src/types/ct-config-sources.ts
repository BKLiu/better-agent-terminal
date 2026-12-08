// T0701 (D184): what `ct:read-config-sources` answers — the two Control Tower config layers
// that live outside the workspace, read from the home directory of the host the window is bound to
// (local window → this machine; remote-profile window → its bat-server). The project layer
// (`_ct-workorders/_tower-config.yaml`) goes through the normal `fs:readFile` sandbox instead.
// Shared by electron/handlers/ct-config.ts and the renderer; no runtime code here.

export type CtConfigSourceFile =
  /** First candidate that exists; `content` is the raw file text. */
  | { status: 'found'; path: string; content: string }
  /** No candidate exists; `tried` lists them in lookup order. */
  | { status: 'missing'; tried: string[] }
  /** A candidate exists but could not be read (too large, permission, …). */
  | { status: 'error'; path: string; error: string }

export interface CtConfigSources {
  /** Home directory of the answering host (display only). */
  homeDir: string
  /**
   * Layer 2: `<config dir>/control-tower-data/config.yaml`, then the legacy `<config dir>/control-tower-config.yaml`;
   * `<config dir>` = the answering host's `CLAUDE_CONFIG_DIR`, else `~/.claude` (CT ≥ 6.0.0-beta.1; BUG-264 / T1070).
   */
  global: CtConfigSourceFile
  /**
   * Layer 1: the installed Control Tower skill's `references/tower-config.md` (`~/.claude`, then `~/.codex`);
   * T0710: with no manual install, the `ct` plugin's copy (Claude, then Codex; `…/plugins/cache/<mkt>/ct/<version>/…`).
   */
  defaults: CtConfigSourceFile
  /**
   * T0711: how CT is installed for each agent on the answering host (`detectCtInstalls`,
   * electron/ct-install-detect.ts). Optional: a bat-server before T0711 does not send it, and the
   * overview then shows no dual-install notice.
   */
  installs?: CtInstalls
}

/** T0711: one agent's CT installs. `version` is `null` when it cannot be read (not an error). */
export interface CtAgentInstalls {
  /** A zip (manual) install of the skills; this is the one `/ct-exec` / `$ct-exec` runs when both exist. */
  manual: { version: string | null } | null
  /** An enabled `ct@<marketplace>` plugin. */
  plugin: { version: string | null; marketplace: string } | null
}

export interface CtInstalls {
  claude: CtAgentInstalls
  codex: CtAgentInstalls
  /**
   * PLAN-071 P3 / T0992 (H-9 (b)): agy's manual install (`~/.gemini/config/skills`; agy has no CT
   * plugin). Optional: a bat-server before T0992 does not send it.
   */
  antigravity?: Pick<CtAgentInstalls, 'manual'>
}

// ─── PLAN-073 W1 / T1070: `ct:update-config` ─────────────────────────────────

/** The two config layers BAT may write (the default layer is the installed CT, never written). */
export type CtConfigWritableLayer = 'project' | 'global'

/**
 * One key of one layer: set its value or remove it from that file. `expectedHash` = SHA-256 (hex) of
 * the UTF-8 text the window read and showed (BOM included), `null` when the file did not exist.
 * `workspaceFolder` (project only) is the workspace root; the host builds
 * `<workspaceFolder>/_ct-workorders/_tower-config.yaml` itself.
 */
export interface CtConfigUpdateRequest {
  layer: CtConfigWritableLayer
  workspaceFolder?: string
  key: string
  op: 'set' | 'remove'
  value?: string
  expectedHash: string | null
}

export type CtConfigUpdateErrorCode =
  /** The file changed since the window read it (or appeared / went away). */
  | 'CONFLICT'
  /** The value fails the installed CT's rules, or the basic single-line / length checks. */
  | 'INVALID_VALUE'
  /** The key's line cannot be rewritten safely (not a single-line scalar, or the result re-parses differently). */
  | 'UNSAFE_EDIT'
  /** Not this caller / path / key / operation (helper caller, path outside the workspaces, new key without CT, …). */
  | 'NOT_ALLOWED'
  /** The layer's file is not valid YAML (or not a map): the whole layer is read-only. */
  | 'PARSE_ERROR'
  /** Reading / writing the file failed. */
  | 'IO_ERROR'

export type CtConfigUpdateResult =
  /** `created` = the file did not exist and was written now. */
  | { ok: true; layer: CtConfigWritableLayer; created: boolean }
  /** `message` is a short reason for the user; it never carries a value, file content or path. */
  | { ok: false; code: CtConfigUpdateErrorCode; message?: string }
