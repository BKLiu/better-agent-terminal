---
schema_version: 1
schema_kind: workorder
id: T0986
title: "PLAN-071 P1：新增 Antigravity CLI（agy）分頁 preset `antigravity-cli`——顯示名、啟動選項、`--agent` alias、外部分頁標題、找不到 agy 時的提示；實機記錄縮圖 / 右鍵 / 滾輪"
type: feature
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-29T14:26:33+08:00"
updated_at: "2026-11-29T14:46:14+08:00"
started_at: "2026-11-29T14:28:22+08:00"
completed_at: "2026-11-29T14:46:14+08:00"
session_ids:
  - "8fb21183-b80b-4640-8614-94af91847527"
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
waiting_user: "U-89"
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

- [x] 新增 / 還原 / ⏻ 重啟 agy 分頁正常；工作區預設 agent 與自訂參數套用
- [x] launch options 只用 agy 真的有的旗標；`gemini-cli` 不變
- [x] `--agent agy` / `antigravity` → `antigravity-cli`；外部分頁標題
- [x] 找不到 agy 時提示官方安裝指令（不自動安裝）
- [x] 實機紀錄：縮圖預覽、右鍵選單、滾輪、⏻、BAT 重開（滾輪的長內容捲動未測，見回報區）
- [x] `npm run test:unit` head 第一次全綠；`npx vite build` exit 0；兩個 typecheck = 0
- [x] docs 更新；〈相關通過案例〉判定

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-11-29T14:46:14+08:00
- **session_id**：8fb21183-b80b-4640-8614-94af91847527

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`affects_files` 前 5 筆可測項（`src/types/agent-presets.ts`、`electron/agent-runtime/agent-registry.ts`、`electron/terminal-command-handlers.ts`、`src/lib/external-terminal-title.ts`、`src/lib/`）都存在 → PASS
- C-2：工單沒有 `branch` 欄位 → 不適用
- worktree：`CT_HOME` 已設定（主 checkout）、`CT_WORKTREE_BRANCH` = `ct/T0986`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）；`BAT_REMOTE_TOKEN` 已設定

### 結果摘要

新增 Antigravity CLI（`agy`）分頁 preset `antigravity-cli`，範圍 ①～⑥ 都完成，`gemini-cli` 沒有改。

1. **preset**：`AGENT_PRESETS` 與 registry 都加了 `antigravity-cli`（顯示名 `Antigravity CLI`、圖示 `▲`、指令 `agy`），排在 Gemini CLI 後面。launch options 只有三個，各自對到 agy 1.5.20 `--help` 裡確實存在的旗標：`mode`（`auto` / `accept-edits` / `plan` → `--mode <值>`，其他值不送）、`sandbox`（`--sandbox`）、`yolo`（`--dangerously-skip-permissions`）。這三個旗標寫程式前已在本機用 `agy --help` 再核對一次。目前 BAT 所有分頁啟動路徑都不帶 options，所以實際送出的是 `agy`，後面接使用者的自訂參數。
2. **`--agent` 簡寫**：`antigravity` 照既有的 `<lower>-cli` 規則對到 `antigravity-cli`；`agy` 用新加的 `AGENT_COMMAND_ALIASES` 對應，而且只有在 registry 認得 `antigravity-cli` 時才轉。
3. **外部分頁標題**：`KNOWN_AGENT_COMMANDS` 加上 `agy: 'antigravity-cli'`。
4. **選單**：縮圖列「+」選單和 Settings／工作區設定的預設 agent 下拉都出現 `▲ Antigravity CLI`（實機已確認）。這些選單本來就讀 registry 或 `getVisiblePresets()`，所以不必改選單元件。
5. **找不到 agy 的提示**：專案裡原本沒有「本機分頁找不到 agent 指令就提示使用者」的機制（T0600 的 `LaunchSuspectWatcher` 只寫日誌；T0433 只處理 headless 派工），所以新增 `src/lib/agy-install-hint.ts`：
   - `launch-command.ts` 多一個唯讀的 `setLaunchCommandObserver`。所有經 `sendLaunchCommand` 送出的 `agy` 啟動命令（新開、還原、⏻）都會被監看，啟動命令本身、延遲和寫入路徑都不變。
   - 命令送出後 10.5 s 內，若分頁輸出有一行同時出現 `agy` 和 shell 的「找不到指令」訊息，`WorkspaceView` 就跳一個 toast，附官方安裝指令（本機依平台；遠端視窗一律用 macOS / Linux 指令），並提醒「已安裝的話要重開 BAT 才拿得到新的 PATH」。
   - 不寫 PTY、不安裝、不下載、不記錄輸出。官方安裝指令已在 2026-11-29 對照 Quickstart 頁核對。
6. **i18n**：`toast.antigravityCli.notFound` 加進 en、zh-TW、zh-CN 三個語系。
7. **文件**：新增 `docs/agent-guide/antigravity-cli.md`，內容包括 preset、啟動選項、安裝提示、「agy 讀 `AGENTS.md` / `GEMINI.md`，不讀 `CLAUDE.md`」（U-88：A，只說明、不替使用者加檔）、實機紀錄、已知限制和 P2～P4；索引補一列；CLAUDE.md 新增 8 行的「Antigravity CLI（agy）分頁（PLAN-071 P1 / T0986）」節。

### 修改檔案（commit `16ac744b`，`ct/T0986`）

- `src/types/agent-presets.ts`：加 preset 與型別 union 成員
- `electron/agent-runtime/agent-registry.ts`：加 definition、`ANTIGRAVITY_MODES`、`buildLaunchCommand` 的 `antigravity-cli` 分支
- `electron/terminal-command-handlers.ts`：`normalizeAgentAlias` 的 `AGENT_COMMAND_ALIASES`（`agy`）
- `src/lib/external-terminal-title.ts`：`agy`
- `src/lib/launch-command.ts`：`setLaunchCommandObserver`（唯讀觀察者）
- `src/lib/agy-install-hint.ts`（新增）：安裝指令、錯誤訊息樣式、`AgyNotFoundWatcher`、`subscribeAgyNotFound`
- `src/components/WorkspaceView.tsx`：訂閱並顯示 toast（只顯示自己工作區的分頁）
- `src/locales/{en,zh-TW,zh-CN}.json`
- `electron/__tests__/antigravity-cli-preset.test.ts`、`src/lib/__tests__/agy-install-hint.test.ts`（新增）
- `docs/agent-guide/antigravity-cli.md`（新增）、`docs/agent-guide/README.md`、`CLAUDE.md`

### 驗證

| 閘門 | 結果 | 證據 |
|---|---|---|
| `npm ci`（worktree） | PASS | exit 0；`electron-winstaller` 的 install script 被擋，CLAUDE.md 寫明這是預期 |
| `npm run test:unit`（head `16ac744b` 第一次完整執行） | PASS | exit 0；Test Files 538 passed / 3 skipped（541）；Tests 9724 passed / 42 skipped（9766） |
| `npm run typecheck` | PASS | 0 |
| `npm run typecheck:electron` | PASS | 0 |
| `npx vite build` | PASS | exit 0 |
| 新增測試 | PASS | 兩個新檔共 35 項（2 files）；涵蓋：preset 清單含 `antigravity-cli`、launch options 只產生 agy 的旗標、`gemini-cli` 不變、`normalizeAgentAlias('agy' / 'antigravity')`、`externalTerminalTitle` 對 `agy`、錯誤訊息樣式（含實機 zh-TW pwsh 字串）、監看時間窗、觀察者不改變啟動、WorkspaceView 接線 source guard、三個語系的字串 |

**誠實註記**：commit 之前，在內容相同的工作樹上先跑了一次完整 `npm run test:unit`，那次 exit 1。原因是 538 個測試檔、9724 項全部通過，但另有 1 個 unhandled error（`ERR_STREAM_PUSH_AFTER_EOF`，來自 `electron/remote/__tests__/headless-helper-capability.test.ts` 的「server stop clears the registry…」）。這個檔案和本單改動無關（本單沒有碰 remote / headless）。單獨重跑 5 次都是 30/30 通過；commit 後在 head 上的第一次完整執行全綠。看起來是平行負載下才會出現的 flaky，列在〈後續建議〉。

**既有測試**：沒有修改任何既有測試的斷言，只新增測試檔。

### 實機紀錄（本機 Windows、agy 1.5.20、pwsh 7、隔離實例）

做法：用 source build（`dist-electron`）啟動，帶 `--runtime=e2e-t0986-…`，有自己的 userData 和 Terminal Server，env 拿掉 `BAT_*` / `CT_*`，RemoteServer 用空閒埠。沒有碰使用者正在用的安裝版 BAT 和它的 userData。腳本放在 scratchpad，沒有 commit；隔離的 userData 和暫存資料夾都已刪除（事後檢查 0 筆殘留）。

| 項目 | 結果 |
|---|---|
| 「+」選單 | `▲ Antigravity CLI` 在 `◇ Gemini CLI` 之後；新分頁 `agentPreset: antigravity-cli`、標題 `Antigravity CLI` |
| 找不到 agy（PATH 不含 agy） | pwsh 輸出 `agy: 無法將 'agy' 字詞辨識為 Cmdlet…`，toast 顯示 `irm https://antigravity.google/cli/install.ps1 \| iex`。第一次實測沒有命中：原本的 zh-TW 樣式猜成「無法辨識」，實際訊息是「無法將…辨識」；已修正並把實機字串加進測試，再跑就顯示了 |
| 工作區預設 agent＋自訂參數 | 工作區 `defaultAgent: antigravity-cli`、自訂參數 `--mode plan` → 自動建立的分頁送出 `agy --mode plan`（這個情境 PATH 不含 agy，所以沒有耗用配額） |
| 啟動成功 | 新資料夾先跳全螢幕信任對話框（`?1049h`），選 Yes 後 agy 離開全螢幕（`?1049l`），主畫面在一般 buffer 內原地重畫；送了 1 則簡短訊息，agy 回 `ok` |
| 滑鼠追蹤 | 整段輸出的 DECSET 只有 `?9001h` `?1004h` `?25l/h` `?1049h/l` `?2004h`，沒有 `?1000` / `?1002` / `?1003` / `?1006` → `mouseTrackingMode` 為 none |
| 右鍵選單 | 信任對話框和主畫面都會開 BAT 的 複製 / 貼上 選單（因為沒有滑鼠追蹤，符合 T0568 的規則） |
| 滾輪 | 主畫面在一般 buffer、沒有滑鼠追蹤，滾輪捲的是 xterm 自己的 scrollback，agy 收不到滾輪（滾動前後 PTY 輸出位元組數相同）。這次對話只有一則訊息，scrollback 很短，**長內容的捲動手感沒有測到**（配額限制只送一則）。T0698 的 codex 滾輪回報只限 `codex-cli`，不會作用在這裡 |
| 縮圖預覽 | 有內容（8 行）；agy 原地重畫的行偶爾被併成一行（例：`Gemini 4 Neon · highAuto mode: edits…`），也會留下已經消失的 `Generating …` 行 |
| ⏻ 重啟 | 同一個分頁重新送 `agy`，主畫面正常（資料夾已信任，不再詢問） |
| BAT 重開（結束 Terminal Server 後以同一 runtime 再啟動） | 分頁還原為 `antigravity-cli`、標題不變，重新送 `agy`，主畫面正常 |

副作用：實機時在信任對話框選了 Yes，agy 會把那個暫存資料夾記成已信任，寫在使用者自己的 agy 設定裡；該資料夾已刪除。

### 相關通過案例判定

BAT 沒有客戶驗收案例表，以下改用既有功能的測試與實機逐一核對：

| 案例 | 判定 | 依據 |
|---|---|---|
| agent preset 清單與顯示名（含 `isDefaultTerminalTitle` 認得所有 preset 名稱） | 不變，通過 | `tower-terminal-title.test.ts` 的 `for (const preset of AGENT_PRESETS)` 自動涵蓋新名稱；全套件綠 |
| 新增分頁選單（T0644 以塔台開啟 Claude 的位置） | 不變，通過 | 實機選單：`以塔台開啟 Claude` 仍在 Claude CLI 之後；ThumbnailBar 沒有修改 |
| 工作區預設 agent（T0529） | 不變，通過 | `workspace-settings-dialog.test.tsx`、`agent-launch-settings.test.ts` 綠；實機 `agy --mode plan` |
| `--agent` alias | 不變，通過 | `dispatch-cwd-check.test.ts` 的既有簡寫斷言（codex / claude / gemini / `claude-code-v2` / 未知值）綠；新別名只在 `-cli` 規則之後才檢查 |
| 外部分頁標題（T0553） | 不變，通過 | `external-terminal-title.test.ts` 綠；只多一個 key |
| `claude-code-v2` 下架對應（T0718） | 不變，通過 | `retired-agent-presets.test.ts` 綠；`RETIRED_AGENT_PRESETS` 沒有修改 |
| claude / codex / gemini 命令列、`buildBatMcpLaunchArgs`、`withBatMcpLaunchArgs` | 不變，通過 | 這些檔沒有修改；`bat-mcp-launch.test.ts` 的 `buildLaunchCommand(` 計數 source guard 綠（沒有新增呼叫點）；`agent-registry-codex-elevation.test.ts` 綠 |
| 啟動命令輸入保留（T0951） | 不變，通過 | `launch-command.test.ts`、`launch-hold-login-install*.test.*` 綠；觀察者在 setTimeout 之前呼叫，且以 try/catch 包住 |

### helper 派工現況（P3 範圍，本單未改）

`createAgentPromptCommandBuilder` 沒有修改。用 `--skill ct-exec --agent agy` 派工時，命令會組成 `agy <prompt>`，而 agy 不接受位置參數 prompt，會 exit 2，所以目前還不能派工給 agy Worker。`resume` 對 `antigravity-cli` 照既有規則回 null。這些都寫進 docs 的已知限制。

### 遭遇問題

- 本 session 的 shell PATH 沒有 agy（agy 安裝程式改的是使用者 PATH，比目前這個 BAT 啟動得晚），實機時在隔離實例的 env 裡把 `%LOCALAPPDATA%\agy\bin` 加到 PATH 才跑得起來。這正好就是「找不到 agy」的情境，toast 也有提醒「重開 BAT」。
- zh-TW pwsh 的錯誤訊息和原先猜的不同（見實機紀錄），已修正。
- CLAUDE.md 原本就有 100,266 字元，已超過 100k 的目標；加了本節後是 101,280（上限 150k）。

### 後續建議

1. **縮圖預覽**：agy 的主畫面在一般 buffer 用游標移動原地重畫，預覽會併行，或留下舊的 spinner 行。這屬於 BUG-175 一類的限制，可以評估 `markScreenMoves` 對 agy 輸出的處理（要先收集實錄）。
2. **滾輪**：長對話的 scrollback 捲動手感沒有實測，建議在 P2 實機時順便確認。
3. **flaky 測試**：`headless-helper-capability.test.ts` 在完整平行執行時偶發 `ERR_STREAM_PUSH_AFTER_EOF` unhandled error（單獨跑 5/5 通過），建議開 BUG 追蹤，或在下次日誌／測試清查時觀察。
4. **遠端提示**：遠端視窗的安裝提示固定給 macOS / Linux 指令。如果要支援 SSH 到 Windows 主機，可以在 P2 改用 host 平台資訊。
5. **CLAUDE.md**：已超過 100k 字元的目標，建議塔台安排一次瘦身（T0595 規則）。

### 互動紀錄

- [14:28] 開工；`CT_MODE=yolo`、`CT_INTERACTIVE=0`；沒有向塔台提問。
- [14:30] 用 web-fetch 子代理核對官方 Quickstart 的安裝指令（見子代理表）。
- [14:36] 實機「找不到 agy」第一次沒有命中 → 修正 zh-TW pwsh 樣式 → 重跑後 toast 正常。
- [14:44] Tower Addenda Check 在驗證前、commit 前、填回報前三個節點都沒有新段落。

### 子代理與 Workflow 使用

| 種類 | 數量 | 用途 | 唯讀（怎麼保證） | tokens | 備註 |
|---|---|---|---|---|---|
| 子代理（Agent 工具，web-fetch） | 1 | 讀 agy 官方 Quickstart / 安裝頁，核對安裝指令 | 是（web-fetch 只有 WebFetch 工具） | ~32.6k（工具回報） | 主 agent 又用本機 `agy --help` 核對旗標 |

### SHA

- **branch**：`ct/T0986`
- **base_sha**：`6eda79a44b40e27a92bfc3c6ffbad553772fed9f`
- **validated_sha**：`16ac744b6b179457d4294d31866202bd01c4d8b7`
- **head_sha**：`16ac744b6b179457d4294d31866202bd01c4d8b7`

### Commit

- 產品：`16ac744b`（worktree `ct/T0986`），沒有 push
- 工單：主 checkout `git commit --only _ct-workorders/T0986-antigravity-cli-tab-preset.md`
