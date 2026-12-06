---
schema_version: 1
schema_kind: workorder
id: T1060
title: "Codex 預設模型 W1：Settings「Codex 預設模型」＋codex-cli 分頁與派工套用 `-m`（留空 = 現況逐字不變）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-12-06T21:13:10+08:00"
started_at: "2026-12-06T21:14:24+08:00"
updated_at: "2026-12-06T21:14:24+08:00"
depends_on: []
related:
  - "研究 T1059〈2. 設計〉〈3. 不變式與守門〉〈4. 推薦與拆單〉W1；D708（決策 1～5 全採推薦 A）；U-135：C（D705）；外部 PR #30 只當參考（D701）"
  - "CLAUDE.md「BAT MCP shim」（啟動路徑一律經 `withBatMcpLaunchArgs` / `createAgentPromptCommandBuilder`、source guard 計數、codex 共用 daemon）、「Worker 啟動確認」（codex 派工參數 `check_for_update_on_startup`、T1038 `projects` 信任）、「工作區層級 Agent / 啟動參數」、「Antigravity CLI」（T1037 PowerShell 5.1 引號）"
affects_files:
  - src/lib/codex-model-args.ts
  - src/lib/bat-mcp-launch.ts
  - src/components/WorkspaceView.tsx
  - electron/terminal-command-handlers.ts
  - src/types/index.ts
  - src/stores/settings-store.ts
  - src/components/SettingsPanel.tsx
  - src/locales/
  - src/lib/__tests__/
  - src/components/__tests__/
  - electron/__tests__/
  - docs/agent-guide/codex-default-model.md
  - docs/agent-guide/README.md
  - CLAUDE.md
  - _ct-workorders/T1060-feat-codex-default-model-cli-dispatch.md
renew_count: 0
tower_question: open
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1060` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。並行 / 待合併：T1053（`src/types/index.ts`）、T1054（`WorkspaceView.tsx` 縮圖區，已完成待合併）、T1055（`TerminalPanel.tsx`）；之後 T1056 / T1057 也改 Settings 四件組。只在自己的區塊插入，衝突由塔台合併工單處理。"
  - "🔴 先讀 T1059 回報區〈2〉〈3〉〈4〉當設計依據。塔台定案（D708）：決策 1 A（留空 = 現況：面板 `gpt-5.5`、CLI / 派工不帶模型）、決策 2 A（只做全域）、決策 3 A（resume 不帶）、決策 4 A（白名單 `/^[A-Za-z0-9][A-Za-z0-9._:-]*$/`、≤ 128 字、不小寫化、不做 allow-list；無效時 Settings 提示且不存）、決策 5 A（不做 Codex 獨立 effort）。外部 PR #30 只當參考，不得 cherry-pick / apply，不採用它的 allow-list 正規化與刪 `DEFAULT_CODEX_MODEL`。"
  - "🔴 範圍（W1）：`AppSettings.codexDefaultModel?` ＋ store setter（空 → `undefined`）、Settings UI（「預設模型」「預設 effort」之後，提示寫清楚留空 / 填寫 / 自訂參數優先三件事）＋三語；`src/lib/codex-model-args.ts`（`normalizeCodexModelSetting` / `userArgsSetCodexModel` / `codexModelLaunchArg`，不 import electron / DOM）；renderer 在 `withBatMcpLaunchArgs` 內部、`agentId === 'codex-cli'` 時於 BAT MCP 參數之後接 `-m <m>`（MCP 參數取得失敗時仍接），新增 `opts?: { resume?: boolean }`，只有 `resumeCodexCliTab` 傳 `{ resume: true }`；主行程 `createAgentPromptCommandBuilder` 在 BAT MCP 參數之後、`check_for_update_on_startup` 之前、非 resume 時接一次，`AgentCommandSettings` 加 `codexDefaultModel?`。Codex 面板不在本單（W2 = T1061）。"
  - "🔴 不加的條件（`userArgsSetCodexModel`）：自訂參數有 `-m` / `--model`（含 `--model=x`、`-mx`）、`-c` / `--config` 設 `model=`（🔴 不誤中 `model_reasoning_effort=`、`model_provider=`）、`-p` / `--profile`、`--oss`。用 `-m <m>` 不用 `-c model=`；值經 `quoteArgForShell`。日誌 `[agent-command] codex model … decision=<setting|skipped(…)|none>`。"
  - "🔴 不變式：設定為空時所有命令字串逐字不變，既有 codex 派工 / 信任 / resume / daemon 測試期望值不改；`bat-mcp-launch.test.ts` 既有 5 / 4 / 1 計數不改，只新增 guard（`codexModelLaunchArg(` 在 `src/lib/bat-mcp-launch.ts` 恰 1 次、在 `createAgentPromptCommandBuilder` 內恰 1 次、`resumeCodexCliTab` 帶 `{ resume: true }`）。不改 `buildBatMcpLaunchArgs` / proxied channel `agent:bat-mcp-launch-args`。`--no-daemon` 決策不看 `-m`；查 codex `tui/src/daemon_startup.rs` 的 `config_exclusion` 是否把 `-m` 當 override，結果寫進 docs（只讀查證，codex 原始碼取得不到就寫「未查證」）。PLAN-040 不變式不受影響（全域單層）。"
  - "🔴 驗證：單元測試（空設定 → renderer 4 條路徑與派工命令逐字不變；有值 → 參數順序；各種自訂參數不加且不誤中；無效 id 不加；resume 不加；pwsh / bash / cmd / Windows PowerShell 5.1 引號）；worktree `npm ci`；`npm run test:unit`（附數字）、`npx vite build` exit 0、`npm run typecheck` = 0、`npm run typecheck:electron` = 0；〈相關通過案例〉（`bat-mcp-launch`、`codex-dispatch-trust`、`codex-resume-args`、`codex-no-daemon*`、dispatch builder）。〈待實機驗收〉：設非預設模型開 codex-cli 分頁、⏻、派一張 codex Worker（`--wait-started` 仍 `started`）、清空後回到 config 模型。"
  - "🔴 文件（T0595）：新增 `docs/agent-guide/codex-default-model.md`＋索引；CLAUDE.md 新小節 3～6 行（用途、留空不變、唯一實作、注入點、自訂參數優先、resume 不帶）；不改既有 `##` 標題。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push。禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit。收單前 worktree `status --porcelain` 為空。公開 repo（D176）：不寫外部作者帳號、不貼 `~/.codex/config.toml` 內容。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1060 — Codex 預設模型 W1：設定＋CLI 分頁與派工

## 背景

U-135：C → T1059 設計 Codex 獨立預設模型。現況：Codex 面板寫死 `gpt-5.5`，codex-cli 分頁與派工不帶模型（跟 Codex config），使用者只能在自訂參數寫 `-m`。塔台採用 T1059 的推薦（D708）：新增全域「Codex 預設模型」，留空時一切照舊；填值時 CLI 分頁與派工帶 `-m`。本單是 W1，面板是 T1061。

## 驗收

- [ ] Settings「Codex 預設模型」＋三語；無效 id 提示且不存
- [ ] 有值時 codex-cli 分頁（新開 / 還原 / ⏻）與派工帶 `-m`，順序照 T1059〈2-4〉；resume 不帶；自訂參數已指定時不帶
- [ ] 留空時命令逐字不變；既有 source guard 計數不改、新 guard
- [ ] 單元測試、`test:unit`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉
- [ ] docs＋CLAUDE.md；〈待實機驗收〉

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 待塔台決策

#### Q-1：headless（遠端 bat-server）派工要不要也套用「Codex 預設模型」？需要改 `affects_files` 以外的 `electron/remote/headless-entry.ts`
- **提問時間**：2026-12-06T21:17:12+0800
- **背景**：T1059〈3〉寫「Electron 與 headless 的 `readSettings` 都是整份 `settings.json`」，實際上 headless 的 `readHeadlessTerminalSettings`（`electron/remote/headless-entry.ts:540`）只挑 `shell` / `customShellPath` / `defaultAgent` / `agentCustomArgs` 四個欄位。不改它，遠端視窗（WSL / SSH / Docker）的 helper 派工與面板「▶ 執行」拿不到 `codexDefaultModel`，不會帶 `-m`；遠端視窗的 codex-cli 分頁（renderer 讀遠端主機的 settings）仍會帶。本機 Electron 的 `readPersistedSettingsSync` 是整份 JSON，不受影響。
- **選項**：
  - A：擴大範圍，在 `readHeadlessTerminalSettings` 加一行 `if (raw.codexDefaultModel !== undefined) settings.codexDefaultModel = raw.codexDefaultModel`（值的檢查仍由 `codexModelLaunchArg` 做），並在 `electron/__tests__/` 補一條測試；`affects_files` 加 `electron/remote/headless-entry.ts`。
  - B：不改，headless 派工不套用，寫進 docs〈已知限制〉。
  - 其他
- **推薦**：A。改動一行、與本機行為一致（遠端視窗的分頁有 `-m`、派工卻沒有，會讓人誤以為設定失效）；該函式目前沒有並行單在改。
- **影響**：只影響遠端 headless 派工；留空時兩案都逐字不變。
- **是否阻塞**：不阻塞其他步驟；只決定這一處接線與 docs〈已知限制〉的寫法，收單前需要答覆。
