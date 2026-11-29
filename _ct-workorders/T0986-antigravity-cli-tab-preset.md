---
schema_version: 1
schema_kind: workorder
id: T0986
title: "PLAN-071 P1：新增 Antigravity CLI（agy）分頁 preset `antigravity-cli`——顯示名、啟動選項、`--agent` alias、外部分頁標題、找不到 agy 時的提示；實機記錄縮圖 / 右鍵 / 滾輪"
type: feature
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-29T14:26:33+08:00"
updated_at: "2026-11-29T14:26:33+08:00"
target_version: "下一個預覽版（`0.8.1-pre.7`，PLAN-071 批次完成後發版，發版前與使用者確認）"
depends_on: []
related:
  - "PLAN-071（D536：U-85：C 一路做到 P4）；T0985 研究回報區 §3〈整合點 ①〉、§7 總表、§8 P1 草案"
affects_files:
  - _ct-workorders/T0986-antigravity-cli-tab-preset.md
  - src/types/agent-presets.ts
  - electron/agent-runtime/agent-registry.ts
  - electron/terminal-command-handlers.ts
  - src/lib/external-terminal-title.ts
  - src/lib/
  - src/components/
  - src/locales/
  - src/**/__tests__/
  - electron/__tests__/
  - docs/agent-guide/
  - CLAUDE.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 分支：只在 `ct/T0986` 寫檔（base = 派工當下的 `main`）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only _ct-workorders/<本檔>`）。"
  - "🔴 事實（T0985 實測，agy 1.5.20，Windows）：指令 `agy`（Windows `%LOCALAPPDATA%\\agy\\bin\\agy.exe`，安裝程式把它加進使用者 PATH；macOS / Linux `~/.local/bin`）。**不收位置參數 prompt**（exit 2，第一則訊息只能 `-i \"<prompt>\"` 或 `-p`）；**不認得的旗標一律 exit 2**；沒有 `--name`、沒有 `--yolo`。核准相關旗標：`--dangerously-skip-permissions`（全部免核准）、`--sandbox`、`--mode accept-edits|auto|plan`（預設 auto）。新資料夾第一次開會跳「Do you trust the contents of this project?」（人開的分頁由使用者自己按，本單不處理）。全螢幕 TUI（有 `?1049h`），ConPTY 擷取沒看到滑鼠追蹤 DECSET。官方安裝：Windows `irm https://antigravity.google/cli/install.ps1 | iex`、macOS / Linux `curl -fsSL https://antigravity.google/cli/install.sh | bash`（以 T0985 §11 S4 / S6 的官方頁為準，寫進程式前再核對一次）。"
  - "🔴 範圍：① 新增 preset id `antigravity-cli`（顯示名 `Antigravity CLI`，預設指令 `agy`）到 `AGENT_PRESETS`（`src/types/agent-presets.ts`）與 `AGENT_DEFINITIONS`（`electron/agent-runtime/agent-registry.ts`），比照既有 `gemini-cli` / `codex-cli` 的欄位；launch options 只用 agy 真的有的旗標：yolo = `--dangerously-skip-permissions`、`--sandbox`、`--mode <accept-edits|auto|plan>`（不得加 agy 不認得的旗標，會 exit 2）。② helper `--agent antigravity`（`normalizeAgentAlias` 的 `<lower>-cli` 規則應自動成立）再加 alias `agy` → `antigravity-cli`；③ `externalTerminalTitle`（`src/lib/external-terminal-title.ts`）加 `agy: 'antigravity-cli'`；④ 縮圖列「+」選單 / 新增分頁選單出現 Antigravity CLI（比照其他 agent）；⑤ 找不到 `agy` 時的提示：比照現有 agent 找不到指令時的處理（若沒有既有機制，只在分頁輸出或 toast 顯示官方安裝指令一行，不自動安裝、不下載）；⑥ 字串 i18n（`src/locales/`，所有語系）。🔴 `gemini-cli` preset 不動（不要改指 `agy`）。"
  - "🔴 不做（後續階段）：BAT MCP / hooks / plugin、OSC 7501 白名單、`AGY_CLI_OSC7501`、`--wait-started`、resume（P2）；helper 派工的 `-i` / 信任 / yolo 旗標組字串（P3，`createAgentPromptCommandBuilder` 不改，若 `--skill` 派到 `antigravity-cli` 會走現有路徑，回報區寫明現況）；`--set-role` 顯示名（P4）；不內嵌 agy（D535）。🔴 claude / codex / gemini 的命令列、`buildBatMcpLaunchArgs`、`withBatMcpLaunchArgs` 的行為逐字不變（`bat-mcp-launch.test.ts` source guard 數 `buildLaunchCommand(` 次數，若新增呼叫點要依 CLAUDE.md「BAT MCP shim」節處理）。"
  - "🔴 查找規則：preset 的預設 agent / 啟動參數一律經 `src/lib/agent-launch-settings.ts`、`workspaceStore.getEffectiveDefaultAgent()` / `getEffectiveAgentArgs()`（CLAUDE.md「工作區層級 Agent / 啟動參數」），不在 consumer 內聯；存檔讀取若有 preset 白名單（`retired-agent-presets.ts` 等），確認新 id 不被當成未知或已下架。"
  - "🔴 實機（本機 Windows、已安裝並登入 agy 1.5.20）：以 dev 建置或隔離實例（🔴 不碰使用者正在用的安裝版 BAT 與它的 userData；隔離 `BAT_USER_DATA` / runtime）開 agy 分頁，記錄：啟動成功、縮圖 8 行預覽、右鍵選單（agy 有沒有開滑鼠追蹤：`terminal.modes.mouseTrackingMode`）、觸控板 / 滾輪捲動是否正常、⏻ 重啟、BAT 重開還原。有問題只記錄並在回報區〈後續建議〉列出，不在本單修（T0698 不擴大到其他 preset）。agy 跑起來會用使用者帳號的少量配額：只開分頁、最多送一則簡短訊息。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。新增測試：preset 清單含 `antigravity-cli` 且 launch options 只有上列旗標；`normalizeAgentAlias('agy' / 'antigravity')` → `antigravity-cli`；`externalTerminalTitle` 對 `agy`；既有 preset 斷言不改。"
  - "🔴 不回歸（R-G003）：agent preset、新增分頁選單、工作區預設 agent（T0529）、`--agent` alias、外部分頁標題（T0553）、`claude-code-v2` 下架對應（T0718）相關案例逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 文件：`docs/agent-guide/` 新增或補一節「Antigravity CLI（agy）」：preset、啟動選項、安裝提示、agy 讀 `AGENTS.md` / `GEMINI.md` 不讀 `CLAUDE.md`（U-88：A，只說明、不替使用者加檔）、後續階段（PLAN-071 P2～P4）；CLAUDE.md 只在需要時加 3–12 行的節（T0595 規則，標題慣例）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫帳號、email、家目錄真實路徑。yolo：不得問使用者，判讀問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0986 — PLAN-071 P1：Antigravity CLI（agy）分頁 preset

## 背景

T0985 研究確認 BAT 可以支援 Google Antigravity CLI（`agy`）。使用者 2026-11-29 裁示一路做到 P4（U-85：C，D536）。P1 先讓使用者能從 BAT 開 agy 分頁，並在實機看清楚縮圖、右鍵、滾輪的行為，供 P2 參考。

## 範圍

- preset `antigravity-cli`（顯示名、預設指令、啟動選項）、`--agent` alias、外部分頁標題、新增分頁選單、找不到 agy 的提示、i18n。
- 測試、文件、實機紀錄。

## 不做

- BAT MCP / hooks / OSC 狀態 / 啟動確認 / resume（P2）；派工組字串（P3）；塔台（P4）；內嵌；改 `gemini-cli`；發版。

## 驗收

- [ ] 新增 / 還原 / ⏻ 重啟 agy 分頁正常；工作區預設 agent 與自訂參數套用
- [ ] launch options 只用 agy 真的有的旗標；`gemini-cli` 不變
- [ ] `--agent agy` / `antigravity` → `antigravity-cli`；外部分頁標題
- [ ] 找不到 agy 時提示官方安裝指令（不自動安裝）
- [ ] 實機紀錄：縮圖預覽、右鍵選單、滾輪、⏻、BAT 重開
- [ ] `npm run test:unit` head 第一次全綠；`npx vite build` exit 0；兩個 typecheck = 0
- [ ] docs 更新；〈相關通過案例〉判定

---

## 回報區

（Worker 填寫）
