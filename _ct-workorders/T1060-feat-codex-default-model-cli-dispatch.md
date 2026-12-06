---
schema_version: 1
schema_kind: workorder
id: T1060
title: "Codex 預設模型 W1：Settings「Codex 預設模型」＋codex-cli 分頁與派工套用 `-m`（留空 = 現況逐字不變）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-12-06T21:13:10+08:00"
started_at: "2026-12-06T21:14:24+08:00"
updated_at: "2026-12-06T21:27:25+08:00"
completed_at: "2026-12-06T21:27:25+08:00"
session_ids:
  - "28b39780-05d7-46c5-a3ab-cdebf99eedb2"
depends_on: []
related:
  - "研究 T1059〈2. 設計〉〈3. 不變式與守門〉〈4. 推薦與拆單〉W1；D708（決策 1～5 全採推薦 A）；U-135：C（D705）；外部 PR #30 只當參考（D701）"
  - "CLAUDE.md「BAT MCP shim」（啟動路徑一律經 `withBatMcpLaunchArgs` / `createAgentPromptCommandBuilder`、source guard 計數、codex 共用 daemon）、「Worker 啟動確認」（codex 派工參數 `check_for_update_on_startup`、T1038 `projects` 信任）、「工作區層級 Agent / 啟動參數」、「Antigravity CLI」（T1037 PowerShell 5.1 引號）"
affects_files:
  - src/lib/codex-model-args.ts
  - src/lib/bat-mcp-launch.ts
  - src/components/WorkspaceView.tsx
  - electron/terminal-command-handlers.ts
  - electron/remote/headless-entry.ts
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

- [x] Settings「Codex 預設模型」＋三語；無效 id 提示且不存
- [x] 有值時 codex-cli 分頁（新開 / 還原 / ⏻）與派工帶 `-m`，順序照 T1059〈2-4〉；resume 不帶；自訂參數已指定時不帶
- [x] 留空時命令逐字不變；既有 source guard 計數不改、新 guard
- [x] 單元測試、`test:unit`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉
- [x] docs＋CLAUDE.md；〈待實機驗收〉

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
- **塔台答覆 Q-1**（2026-12-06 21:17）：A。授權把 `electron/remote/headless-entry.ts` 加進 `affects_files`，只在 `readHeadlessTerminalSettings` 加 `codexDefaultModel` 這一個欄位（值的檢查照舊交給 `codexModelLaunchArg`），補一條測試。注意 T1053（並行中）也改同檔的接線區塊，本單只動這個函式，不碰其他位置，合併衝突由塔台處理。

### 完成狀態

- **狀態**：DONE
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"` `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 PASS（`src/lib/bat-mcp-launch.ts` 等皆存在，`src/lib/codex-model-args.ts` 的上層 `src/lib/` 存在）；C-2 無 `branch` 欄位。`CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1060`。`BAT_WORKSPACE_ID` 有設定（只記錄）。
- **模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`
- **session_id**：28b39780-05d7-46c5-a3ab-cdebf99eedb2
- **branch**：`ct/T1060`
- **base_sha**：`7788adc256aa5ad353738d230742dfe4b8020f2c`
- **validated_sha**：`99f9e5c8b775a6c995c58d19bec5b679ad1c2821`（四個關卡跑在提交前的工作樹，內容與此 commit 完全相同；提交後未再改產品檔）
- **head_sha**：`99f9e5c8b775a6c995c58d19bec5b679ad1c2821`

### 結論摘要

照 T1059 W1 與 D708 實作：新增全域 Settings「Codex 預設模型」（`codexDefaultModel`）。填值後 codex-cli 分頁（新開 / 還原 / 新增預設分頁 / ⏻）與 codex 派工（helper、面板「▶ 執行」、worktree 派工以最終 cwd 重組）帶 `-m <model>`；留空或值無效時所有命令逐字不變；resume 與自訂參數已指定模型時不帶。依 Q-1 答覆 A，headless 派工也套用。

### 改動檔案

| 檔案 | 內容 |
|---|---|
| `src/lib/codex-model-args.ts`（新） | `normalizeCodexModelSetting`、`userArgsCodexModelReason` / `userArgsSetCodexModel`、`codexModelLaunchArg`、`codexModelLogLine`；不 import electron / DOM |
| `src/lib/bat-mcp-launch.ts` | `withBatMcpLaunchArgs` 加第 7 參數 `opts?: { resume?: boolean }`；codex-cli 時在 MCP 參數之後接 `-m`（MCP 參數為空 / 取得失敗時仍接）；送 host 的請求不變 |
| `src/components/WorkspaceView.tsx` | 只改 `resumeCodexCliTab` 那一行：`…, terminalId, undefined, { resume: true })` |
| `electron/terminal-command-handlers.ts` | `AgentCommandSettings.codexDefaultModel?: unknown`、`logger.log?`；`createAgentPromptCommandBuilder` 在 MCP 參數之後、`check_for_update_on_startup` 之前接一次（resume 傳 `{ resume: true }` → 不接） |
| `electron/remote/headless-entry.ts` | `readHeadlessTerminalSettings` 多帶 `codexDefaultModel`（Q-1：A，只動這個函式） |
| `src/types/index.ts`、`src/stores/settings-store.ts` | `codexDefaultModel?: string`；`setCodexDefaultModel(model): boolean`（空 → `undefined`、無效 → `false` 不存） |
| `src/components/SettingsPanel.tsx`、`src/locales/{en,zh-TW,zh-CN}.json` | `CodexDefaultModelField`（「預設 effort」之後）：無效時保留文字、顯示提示、不存；4 個字串 × 三語 |
| 測試（新） | `src/lib/__tests__/codex-model-args.test.ts`、`src/lib/__tests__/bat-mcp-launch-codex-model.test.ts`、`electron/__tests__/codex-default-model.test.ts`、`src/components/__tests__/settings-codex-default-model.test.tsx` |
| 測試（既有，放寬斷言，見〈偏差〉） | `electron/__tests__/blocked-hooks-launch.test.ts`、`src/components/__tests__/interrupted-agents-codex.test.tsx` |
| 文件 | `docs/agent-guide/codex-default-model.md`（新）、`docs/agent-guide/README.md` 索引一列、`CLAUDE.md` 新小節「Codex 預設模型（T1060，D708）」4 行（既有 `##` 標題不動） |

### 驗證

| 關卡 | 結果 |
|---|---|
| worktree `npm ci` | exit 0（結尾 `electron-winstaller` install script 被擋，屬 CLAUDE.md 記載的預期） |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0（第一次為新測試的 mock 型別錯 1 個，已修） |
| `npx vite build` | exit 0 |
| `npm run test:unit` | 第 2 次（build 之後）：**588 files passed / 2 skipped；10334 tests passed / 43 skipped，exit 0**。第 1 次 6 項失敗：2 項是既有 source guard 逐字比對 `resumeCodexCliTab` 那一行（已放寬，見〈偏差〉）；4 項是 `electron/remote/__tests__/headless-blocked-state-e2e.test.ts`（claude hooks PTY 時序，`terminal:wait` 5 s 逾時），單獨重跑 8 / 8 通過、第 2 次全套也通過，判定為全套並行負載下的時序抖動，與本單無關 |
| 新單元測試 | 派工 13、純函式 9、renderer 包裝 5、Settings 欄位 5，全過 |

覆蓋到的驗收細項：空 / 無效 / 非字串設定 × 8 種 build（含 resume、claude、agy、gemini）× 有無 MCP → 派工命令逐字不變；renderer 空設定在 MCP 有 / 空 / 例外三種情況逐字不變（新開 / 還原 / 預設分頁 / ⏻ 四條路徑都經 `withBatMcpLaunchArgs`，同一函式）；有值 → `codex <MCP> -m <m> -c check_for_update_on_startup=false <信任> <自訂> <prompt>`；`-m` / `--model` / `--model=` / `-mx` / `-c model=` / `--config=model=` / `-p` / `--profile` / `--oss` 不加，`model_reasoning_effort=` / `model_provider=` 不誤中；resume 不加；posix / pwsh / cmd / `powershell.exe`（5.1）引號；大小寫保留；`:` 可用。

### 相關通過案例判定

工單沒有 `### 相關通過案例` 段（客戶 UAT 不適用）；依工單〈驗證〉列的既有測試逐檔重跑：`bat-mcp-launch`（electron，5 / 4 / 1 計數不改）、`codex-dispatch-trust`、`codex-resume-args`、`codex-no-daemon-launch`、`agent-prompt-command`、`panel-dispatch-t1007`、`interrupted-agents-codex`（electron 與 src）、`blocked-hooks-launch` → **9 files / 136 tests 全過**；既有 codex 派工 / 信任 / resume / daemon 測試的期望值一個都沒改。

### 偏差

- 既有 source guard 兩條原本逐字釘住 `resumeCodexCliTab` 那一行（T1059 設計沒列到）：`blocked-hooks-launch.test.ts`（「每個 renderer 啟動都傳分頁 id」的 regex）與 `interrupted-agents-codex.test.tsx`（T0767 `toContain` 整行）。只放寬成接受 `, undefined, { resume: true })` 結尾，仍要求傳分頁 id、呼叫數 6 不變；`bat-mcp-launch.test.ts` 的 5 / 4 / 1 完全沒動。
- Q-1：T1059〈3〉說 headless 讀整份 `settings.json` 不正確，經塔台答覆 A 擴大到 `electron/remote/headless-entry.ts`（frontmatter `affects_files` 已補上）。
- 新 source guard 放在新檔 `electron/__tests__/codex-default-model.test.ts`，不加進 `bat-mcp-launch.test.ts`（避免動既有檔；內容即工單要求的三條）。
- Settings 提示文字只寫 CLI 分頁與派工（面板是 T1061 才吃這個設定），沒有寫「面板新對話也用這個模型」；T1061 完成時要一起改提示文字（三語）與 docs〈已知限制〉。

### daemon 查證（寫進 docs）

openai/codex `codex-rs/tui/src/daemon_startup.rs`（main 最後修改 `c3bef1e9…`，2026-12-03，`gh api` 唯讀）：`exclusion` / `config_exclusion` 只看 `--no-daemon`、`--oss`＋env、workload identity、`CODEX_EXEC_SERVER_URL`、`--profile`、`-c` override、自訂 loader、`--strict-config`、`--dangerously-bypass-hook-trust`；**`-m` 不會讓 codex 改走 embedded**。連到共用 daemon 的分頁（codex 太舊且沒有 MCP 參數）上 `-m` 是否生效未實測，列已知限制。

### 待實機驗收

1. Settings 設 `gpt-5.5` 以外的模型（例 `gpt-5.4`）→ 開 codex-cli 分頁，codex 狀態列顯示該模型；debug log 有 `[agent-command] codex model tab decision=setting model=…`。
2. 同分頁 ⏻ 重啟 → 仍是該模型。
3. 塔台派一張 codex Worker（`--wait-started`）→ 仍 `started`，Worker 用該模型；log 有 `codex model dispatch decision=setting`。
4. 自訂參數寫 `-m o3` → 分頁用 `o3`（log `skipped(user-model-arg)`）。
5. 清空設定 → 新開分頁回到 `config.toml` 的模型、命令沒有 `-m`。
6. Settings 輸入 `gpt 5`（有空白）→ 紅字提示、重開 Settings 後值未被存。

### 遭遇問題

- 工單初始 `status: TODO`（不是 `PENDING`），照 Phase 1 改為 `IN_PROGRESS`。
- 第 1 次全套 `test:unit` 的 headless e2e 時序抖動（見〈驗證〉）。

### 互動紀錄

- [21:14] 開工：yolo、worktree（`CT_HOME` 已設）、無塔台補充段落。
- [21:17] Q-1（headless 設定欄位）經 BAT 通道 `--ask --submit` 送出 → `bat_wait_question` 第 1 次即 `answered`（choice 1）→ A（塔台）：擴大到 `readHeadlessTerminalSettings` 一個欄位＋測試 → Action：frontmatter `affects_files` 補 `electron/remote/headless-entry.ts`、刪 `tower_question`、實作並加測試。

### 後續建議

- T1061（W2，面板）完成時一併更新 Settings 提示文字三語與 `docs/agent-guide/codex-default-model.md`〈已知限制〉第 1 點。
- 合併注意：`WorkspaceView.tsx`（T1054）、`src/types/index.ts`（T1053）、`electron/remote/headless-entry.ts`（T1053 的接線區塊）、Settings 四件組（T1056 / T1057）有並行改動；本單只在各自區塊插入。

### Commit

- 產品：`99f9e5c8` `feat: Codex default model for codex-cli tabs and dispatch (T1060)`（`ct/T1060`，未 push）。
- 工單（主 checkout）：開工 `9cbc15c7`、提問 `03b5bd71`；結案 commit 見本檔下一個 `chore: T1060 done` commit。
