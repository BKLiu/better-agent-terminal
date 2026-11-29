---
schema_version: 1
schema_kind: workorder
id: T1013
title: "修 BUG-247：agy 分頁的縮圖預覽在原地重畫時併行、留下舊的 spinner 行（先收集實錄，在 `thumbnail-preview.ts` 既有規則內修）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-30T06:58:05+08:00"
started_at: "2026-11-30T06:59:44+08:00"
updated_at: "2026-11-30T07:21:45+08:00"
completed_at: "2026-11-30T07:21:45+08:00"
session_ids:
  - "cb1835f9-ac77-400d-b931-f12169973f1b"
depends_on: []
related:
  - "BUG-247；BUG-175 / T0667 / T0714（現行規則與 ConPTY 對照數據）；T0986 回報區〈實機紀錄〉（隔離實例做法、agy 啟動方式、`%LOCALAPPDATA%/agy/bin` 加進隔離實例 PATH）；`docs/agent-guide/thumbnail-preview.md`；D605"
affects_files:
  - src/lib/thumbnail-preview.ts
  - src/lib/
  - src/lib/__tests__/
  - src/components/TerminalThumbnail.tsx
  - src/components/TerminalPanel.tsx
  - src/components/__tests__/
  - src/__tests__/
  - docs/agent-guide/thumbnail-preview.md
  - CLAUDE.md
  - _ct-workorders/T1013-fix-bug247-agy-thumbnail-preview.md
  - _ct-workorders/BUG-247-agy-thumbnail-preview-inplace-redraw.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1013` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-247（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。同時有 T1012 在主 checkout 的 `main` 上改 `e2e/manual/`，不要碰那兩個檔。"
  - "🔴 先收集實錄：隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime；從 Git Bash 啟動驅動前 `unset ORIGINAL_PATH`）開 agy 分頁，記錄 PTY 原始輸出（renderer `pty.onOutput` 或主行程，照 T0986 / T1002 做法），同時記錄縮圖預覽 `.thumbnail-preview` 的文字與分頁 xterm 畫面的最後 8 行。🔴 agy 用的是使用者的配額：最多送 2 則短訊息（例「回一個字 ok」），要能看到 `Generating …` spinner 與狀態行的原地更新；不夠就回報，不要多送。實錄存成測試 fixture 前去掉帳號、email、家目錄真實路徑（寫 `<使用者資料夾>`）、專案名與任何權杖；只留重現所需的片段。"
  - "🔴 分析：以實錄逐段指出 agy 用了哪些游標 / 清除序列（例：`CSI n A`、`CSI n G`、`CSI row;col H`、`CSI K`、`CSI J`、`\\r`），以及 `markScreenMoves` / `applyScreenMoves` / `outputPreview` 在哪一步把兩行併成一行、為什麼舊的 spinner 行留下。先寫成回報區〈原因〉再改程式。"
  - "🔴 修法限制（CLAUDE.md「終端縮圖預覽」節，原文必守）：T0667 三個上限（`PREVIEW_INPUT_TAIL_CHARS` 16 Ki、`PREVIEW_LINES` 8、`PREVIEW_LINE_MAX_CHARS` 256）與 150 ms flush 不改；對輸入長度維持線性；不是終端模擬：不量欄寬、不改寫、flush 之間不留狀態；不得改用 headless xterm 或讀分頁的 xterm buffer，不碰 PTY 輸出與 `onData`；只用 `\\n` 換列的輸出結果不變；ConPTY 重畫 PSReadLine 提示列（列號未知時欄 > 1 的 `CSI row;col H` 不換行）的結果不變。修法以通用規則為主（不依 agent preset 分支；`outputPreview` 目前不知道 preset）。🔴 若修好 agy 必須讓任何既有測試的期望值改變、或需要上述任一限制之外的做法（例如跨 flush 狀態、量欄寬），停下問塔台，附兩三個可行方案與取捨。修不完全（例如只能修併行、spinner 留行需終端模擬）也照實回報。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0。新增測試：agy 實錄 fixture 的預覽結果（併行、spinner 留行兩種），以及 claude / codex / pwsh（ConPTY）既有對照不變。隔離實例實測修正前 / 後的預覽對照（同一段實錄重播即可，不必再送 agy 訊息；能重播就不要再耗配額）。"
  - "🔴 不回歸（R-G003）：T0667 / T0714 / BUG-175 的既有測試與 docs〈實錄〉〈ConPTY 對照數據〉逐一核對，回報區列〈相關通過案例〉。文件：`docs/agent-guide/thumbnail-preview.md` 補 agy 的規則與實錄說明；CLAUDE.md「終端縮圖預覽」節只在規則改變時補一句（T0595，標題不改；CLAUDE.md 已超過 100k 目標，盡量不加字）。"
  - "🔴 BUG 單：修好 → BUG-247 改 FIXED 並附 commit；沒重現 → 附證據、狀態留給塔台。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫帳號、email、權杖、家目錄真實路徑。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1013 — 修 BUG-247：agy 分頁的縮圖預覽併行、留下舊 spinner 行

## 背景

T0986 實機看到 agy 主畫面在一般 buffer 原地重畫，縮圖預覽偶爾把兩行併成一行，也會留下已消失的 `Generating …` 行（BUG-175 一類）。當時沒有原始輸出實錄。使用者第一百四十三 session 要求修正（D605）。

## 範圍

- 隔離實例收集 agy 原始輸出實錄（最多 2 則短訊息）。
- 分析原因；在 `src/lib/thumbnail-preview.ts` 既有規則內修正；測試、文件。

## 不做

- 改上限 / flush、終端模擬、讀 xterm buffer、依 preset 分支；agy 長對話捲動（另一個候選）；發版。

## 驗收

- [x] 實錄（去識別化）與〈原因〉
- [x] 修正前 / 後預覽對照（實錄重播）
- [x] 既有測試期望值不變；unit / build / typecheck 全綠；〈相關通過案例〉
- [x] BUG-247 狀態；docs 更新

## 塔台補充（執行中 #1）

> 2026-11-30T07:08:44+08:00。Q-1 使用者決定 **D**（U-111，D607）：只有 agy 分頁的預覽改讀分頁 xterm 畫面。本段取代 memory_overrides 第 4 點「不讀 xterm buffer、不依 preset 分支」對 agy 分頁的限制；其他限制不變。`affects_files` 已擴充（`TerminalThumbnail.tsx`、`TerminalPanel.tsx`、`src/lib/`、元件測試）。

- **範圍**：只有 agy 分頁（`agentPreset === 'antigravity-cli'`；面板派工的 agy 分頁 T1003 也記這個值）。helper 派工的 agy Worker 分頁若 BAT 存的資料認不出是 agy，照舊 `outputPreview`，寫進〈已知限制〉；🔴 不從輸出內容猜 agent。
- **讀法**：該分頁 xterm 實例存在時，取目前 active buffer 可見畫面（viewport 的 `rows` 列，以 `translateToString(true)` 或等效方式）最後 8 個非空白列，每列沿用 `PREVIEW_LINE_MAX_CHARS` 256 截斷；🔴 唯讀：不寫 xterm、不寫 PTY、不改 `onData` / 輸出路徑。時機沿用現有 150 ms flush（有輸出才讀），🔴 不新增輪詢 / timer。xterm 實例不存在（未掛載等）→ 照舊 `outputPreview`。
- **不變**：claude / codex / gemini / shell 等其他分頁、Claude 面板 `textPreview`、T0667 三個上限、150 ms flush、`thumbnail-preview.ts` 既有規則與所有既有測試期望值逐字不變。加 source guard / 測試證明非 agy 分頁仍走 `outputPreview`。
- **唯一實作**：讀畫面的純函式放 `src/lib/`（以最小介面接 xterm buffer，便於以真 xterm 實例測試；升級 xterm 時必跑），`TerminalThumbnail.tsx` 只接線；取得分頁 xterm 實例的方式沿用 repo 既有作法（例如 TerminalPanel 已註冊的實例表），🔴 不經 React fiber。
- **驗證**：以本單實錄重播到真 xterm 實例，比對修正後預覽與畫面最後 8 個非空白列一致、沒有重複狀態列；隔離實例實機看一次 agy 分頁縮圖（重播即可時不再耗 agy 配額）；unit / build / typecheck 全綠。
- **文件**：CLAUDE.md「終端縮圖預覽」節把「🔴 不得改用 headless xterm 或讀分頁的 xterm buffer」改成註明 agy 分頁例外（一句、標題不改），docs 補規則、實錄、已知限制。BUG-247 修好 → FIXED。

---

## 回報區

### 待塔台決策

#### Q-1：agy 的重複行是「同一列原地重畫」在預覽裡累積，現行規則內修不了；要放寬哪一條限制，或記成已知限制？
- **提問時間**：2026-11-30T07:06:26+08:00
- **背景**（細節見下方〈實錄〉〈原因〉）：實錄重播 48 次 flush，42 次有問題；預覽共 314 行，其中 116 行是重複的狀態列 / spinner 行、18 行不在畫面上（舊 spinner、併行）。主因是 agy 每一幀用 `CSI row;1 H` 回到同幾列重畫（輸入框、spinner、兩行狀態列），而預覽只會「接在後面」：同一次 flush 內的第 2～4 幀（48 次中 42 次有 ≥ 2 幀）與上一次 flush 留下的那一份都會留著。要讓重畫的列取代舊的那一行，必須知道「預覽的哪一行是畫面第幾列」，而上一次的預覽只剩純文字。
- **選項**：
  - **A. 記成已知限制，不改程式**：docs 補 agy 實錄與限制，BUG-247 改 `CLOSED`（延後，`deferred`）。零回歸風險；agy 縮圖照舊會重複、偶爾併行。
  - **B. 縮圖保留原始輸出尾端（≤ 16 Ki），每次 flush 從尾端重新解析，已知列號的列被重寫時取代該行**：要放寬 🔴「flush 之間不留狀態」（改留原始輸出、不留游標）與「不改寫」，並改 `TerminalThumbnail.tsx`（不在 `affects_files`）。能消掉大部分重複；但這已是半個終端模擬：不量欄寬，所以只寫一部分的原地更新（ConPTY 只送變動的格子，例 `CSI 14;6H nerati`）仍是丟掉，那一行會停在舊字；畫面捲動後列號對不上，可能取代錯行（agy 長對話捲動沒測）。claude / codex / ConPTY 的既有測試要逐一確認不變，預估 1 張中型工單。
  - **C. PTY 分頁的預覽改讀該分頁 xterm 畫面的最後 8 個非空白列**（沒有 xterm 實例時照舊 `outputPreview`）：最正確、程式最少；但違反 🔴「不讀分頁的 xterm buffer」，而且所有全螢幕 TUI 的預覽語意都會變（claude / codex 會顯示輸入框、狀態列這些固定區，不再是最近寫出的對話行；docs〈已知限制〉最後一點正是刻意不這麼做）。要改 CLAUDE.md 規則與 `TerminalThumbnail.tsx`，需使用者決策。
  - 其他。
- **建議**：A。BUG-247 是 low（只影響縮圖），B、C 都要放寬 🔴 規則，且影響所有分頁的預覽；B 修不完全（原地更新與捲動），C 會改變 claude / codex 的預覽內容。若使用者仍要修，建議 C（唯一能真的對上畫面的作法），另開工單、先由使用者決定預覽要顯示「畫面最下面」還是「最近寫出的列」。
- **影響**：A → 本單只寫 docs、fixture 與測試（記錄現況，不改程式），可直接收單。B / C → 超出本單 `affects_files` 與 🔴 限制，本單收成 docs＋實錄，另開工單。
- **是否阻擋後續步驟**：是（決定本單要不要改程式）。

### 實錄（隔離實例，2026-11-30）

- 做法：worktree source build（`npx vite build`）＋ `launchIsolated('t1013-agy')`（`--runtime=e2e-t1013-agy-<ts>`，隔離 userData 與 Terminal Server，env 去掉 `BAT_*` / `CT_*`，PATH 補 `%LOCALAPPDATA%/agy/bin`；從 Git Bash 以 `env -u ORIGINAL_PATH` 啟動）。種一個 pwsh 分頁（active，137×35），renderer 掛 `pty.onOutput` 記原始輸出（含時間），每 50 ms 記 `.thumbnail-preview` 的 `innerText` 與該分頁 xterm 畫面（經 React fiber 取 `Terminal`）。送 `agy --settings '{"trustedWorkspaces":["<暫存資料夾>"]}'`（信任只放命令列，不寫 agy 設定），再送 2 則短訊息（`回一個字 ok`、`再回一個字 ok`，agy 都回 `ok`）。收尾 Terminal Server 已結束、runtime userData 已刪除、暫存資料夾已刪除；使用者的安裝版 BAT 未碰。錄製腳本是暫時檔，沒有 commit。
- 結果：105 個 chunk、33,796 字元；預覽變化 45 次、畫面變化 97 次。重播（依 `TerminalThumbnail.tsx` 的批次：第一個 chunk 起算 150 ms）的 flush 結果與實機 DOM 預覽 45 筆中 43 筆逐字相同（2 筆差在批次邊界的時間）。
- agy 1.5.20（Windows、ConPTY）用到的序列：`CSI n;n H` 306 次、`CSI K` 476、`\r\n` 360、`CSI n C` 22、`CSI n X` 10、`CSI H` 3、`CSI 2 J` 2、`?1049h/l` 各 1、`?25l/h` 各 89、`?2004h`、`>4m` / `>4;2m` / `>5u` / `?u` / `<1u`、`CSI 0 SP q`；沒有 `CSI n A/B/G/d`。啟動時進 alt screen（登入畫面），之後 `?1049l` 回一般 buffer，主畫面在一般 buffer 原地重畫。

### 原因

逐段對照 `markScreenMoves` / `applyScreenMoves` / `outputPreview`（`src/lib/thumbnail-preview.ts`）：

1. **重複與舊 spinner 行留下（主因）**：agy 每一幀（約 30–110 ms 一幀）寫 `CSI 11;1H> 回一個字 ok CSI K \r\n ⣯  Generatin CSI 17;1H 👤 …狀態列… CSI K \r\n 🎯 …狀態列… CSI K CSI 14;3H`，也就是回到同幾列重畫。`markScreenMoves` 對「換到另一列後寫的字」一律加 `SOFT_BREAK`（開新行），沒有「同一列再寫一次就取代」的概念（🔴 不改寫、不是終端模擬）。所以：
   - 同一次 flush 內有 2～4 幀（48 次 flush 中 42 次）→ 每幀的列都各成一行，預覽 8 行裡有 2～3 份狀態列；
   - 跨 flush：輸入是「上一次的預覽（純文字）＋新的原始輸出」，上一次那份沒有列號，新的一幀一定接在後面 → 舊那一份（含上一幀的 `Generating..`）留在上面。這就是 BUG-247 的「留下已消失的 `Generating …` 行」。
2. **併行**：flush 邊界落在「游標已移到別列、還沒寫字」時（例：上一個 flush 以 `CSI 11;3H` 結束，下一個 flush 開頭直接寫 `Auto mode: edits & safe commands auto-approved (shift+tab to cycle)`），新 flush 開頭列號未知、也沒有移動，文字接在上一行（`🎯 … 0% (1M)`）後面；接著的 `CSI 13;111H auto` 是「列號未知、欄 > 1」，照 🔴 ConPTY PSReadLine 規則視為同一列 → 實錄 `🎯 ░░░░░░░░░░ 0% (1M)Auto mode: edits & safe commands auto-approved (shift+tab to cycle)auto · `（BUG-247 的 `Gemini 4 Neon · highAuto mode: edits…` 是同一型）。要分辨必須跨 flush 記游標（🔴 flush 之間不留狀態）。
3. **spinner 字不完整**：ConPTY 只送變動的格子（`⣯  CSI 90m Gene CSI 94m ratin`、`CSI 14;6H n CSI 94m erati`），第一段在第 1 欄、變成一行（`  Gener`，braille 被 stripAnsi 濾掉）；欄 > 1 的短段是 `UPDATE_IN_PLACE` 被丟掉。所以預覽的 spinner 行停在某一幀的片段，與畫面的 `Generating...` 不同（要補完整需欄位模型）。
4. **回答 `ok` 被擠掉**：回答那一幀之後 agy 清掉下方，ConPTY 以 `\r\n CSI K` × 15 送出（純 `\n` 空行，🔴 只用 `\n` 換列的結果不變），flush 結果是 8 個空行；之後的幀只重畫第 11 列與狀態列，`  ok` 那一列沒有再寫，預覽就再也看不到回答（畫面上有）。這是 1 的重複行把它擠出 8 行之外加上這次空行造成的。

結論：1、2 需要「列號 → 預覽行」的對應能跨 flush 保留並能取代舊行，3 需要欄位，都在本單 🔴 限制之外（停止條件），故以 Q-1 問塔台。

### 完成狀態

- **狀態**：DONE（BUG-247 → FIXED，待合併與實機驗證）
- **塔台答覆 Q-1**（BAT 通道 `q-d8b59d80-57eecff0f4dd7e95`，answered）：D（使用者決定，U-111 / D607），細節依〈塔台補充（執行中 #1）〉。
- **session_id**：cb1835f9-ac77-400d-b931-f12169973f1b
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"`（`better-agent-terminal`）；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `src/lib/thumbnail-preview.ts` 存在；C-2 無 `branch` 欄位。`CT_HOME` 已設、`CT_WORKTREE_BRANCH` = `ct/T1013`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）；`BAT_REMOTE_TOKEN` 已設定。
- **branch**：`ct/T1013`
- **base_sha**：`08e8ddaa9a838709b09246544c03f63f8be20d9f`
- **validated_sha**：`a256a031a506bc4c824f1b2c288e900061c249dd`
- **head_sha**：`a256a031a506bc4c824f1b2c288e900061c249dd`（= validated_sha；worktree `status --porcelain` 為空）

### 修正內容

- 新增 `src/lib/terminal-screen-preview.ts`（唯一實作）：`usesScreenPreview`（只有 `antigravity-cli`）、`screenPreview`（目前 active buffer 可見畫面 `viewportY` 起 `rows` 列、`translateToString(true)`、最後 8 個非空白列、每列 `capPreviewLine` 256 截斷；`stripAnsi` 會濾掉的字元一樣濾掉，所以只有 `─` 的分隔列算空白，與 `outputPreview` 一致）、`registerTerminalScreen` / `getTerminalScreen`（實例表，以最小介面接 xterm）、`refreshScreenPreview`（flush 時讀畫面；另掛一次性的 `onWriteParsed`，xterm 下一次解析完再讀一次，每個分頁最多一個，不新增 timer、不輪詢）。不 import electron / DOM，不寫 xterm / PTY。
- repo 沒有現成的 xterm 實例表（塔台補充例舉的「TerminalPanel 已註冊的實例表」不存在），所以由 TerminalPanel 在建立 xterm 後 `registerTerminalScreen(terminalId, terminal)`、在 `terminal.dispose()` 前解除（每個分頁都註冊，只有 agy 分頁被讀）；不經 React fiber。
- `TerminalThumbnail.tsx` flush：以 `workspaceStore.getState().terminals` 查該 id 的 `agentPreset`，`refreshScreenPreview` 回 false（非 agy、或 agy 但 xterm 未掛載）才 `updatePreviewCache(tid, outputPreview(raw))`，與修正前同一行。
- `thumbnail-preview.ts` 只多一行 `export { capLine as capPreviewLine }`，規則與行為不變。
- 為什麼加 `onWriteParsed`：xterm 5.5 的 `WriteBuffer` 以 `setTimeout` 在之後的 task 解析，flush 前一刻到的 chunk 可能還不在畫面上；只在 flush 讀會讓 agy 閒置後的最後一幀停在前一幀。這是事件、不是 timer / 輪詢，觸發仍來自有輸出（xterm 解析寫入的資料）。

### 檔案

- `src/lib/terminal-screen-preview.ts`（新）
- `src/lib/thumbnail-preview.ts`（+3 行：匯出 `capPreviewLine`）
- `src/components/TerminalThumbnail.tsx`（flush 分支）
- `src/components/TerminalPanel.tsx`（註冊 / 解除，+4 行）
- `src/lib/__tests__/terminal-screen-preview.test.ts`（新，12 項）
- `src/lib/__tests__/fixtures/agy-1.5.20-conpty-redraw.json`（新：實錄 chunk 16–68，agy 回到一般 buffer → 第一則回答，53 chunk、17,577 字元；去識別化：使用者名稱、email（同長度替換，因 `CSI 5;37H` 緊接在 email 後寫）、暫存路徑改 `C:\Users\demo\…`，殘留檢查 0 筆）
- `src/components/__tests__/terminal-thumbnail-screen-preview.test.tsx`（新，1 項）
- `docs/agent-guide/thumbnail-preview.md`（新節〈agy 分頁：讀分頁的 xterm 畫面〉：現象、實錄、原因、規則、修正前 / 後、已知限制；規則段註明例外；唯一實作與驗證清單）
- `CLAUDE.md`「終端縮圖預覽」節：在「不得改用 headless xterm 或讀分頁的 xterm buffer」那一句後補一句 agy 例外（標題不改）
- 主 checkout：本工單、`BUG-247`（FIXED）

### 驗證（validated_sha = head_sha `a256a031`）

| 閘門 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run test:unit`（HEAD 上第一次完整執行） | exit 0：Test Files 559 passed / 3 skipped（562）；Tests 9974 passed / 42 skipped（10016）。skipped 是既有的 opt-in 測試。提交前同一份程式也跑過一次，數字相同 |
| `npm run typecheck` | exit 0（0 個錯誤） |
| `npx vite build` | exit 0 |
| 新測試 | `terminal-screen-preview.test.ts` 12 項、`terminal-thumbnail-screen-preview.test.tsx` 1 項全過；`thumbnail-preview.test.ts` 既有 34 項全過、檔案未修改 |

### 修正前 / 後對照（同一段實錄）

| 比對 | 修正前（`outputPreview`） | 修正後（畫面） |
|---|---|---|
| 真 xterm 實例重播 fixture，26 次 flush（單元測試） | 狀態列 ≥ 2 份的 flush > 10 次、有 3 份與併行行（`0% (1M)…Auto mode`）、最後一次預覽沒有回答 `  ok` | 每次 flush 每組狀態列 ≤ 1 份、沒有併行；最後 8 行 = 畫面最後 8 個非空白列，依畫面順序，含 `> 回一個字 ok` / `  ok` / 狀態列 |
| 隔離實例：一般分頁（無 preset）在 pwsh 以 node 依原始時間重播 fixture（經 ConPTY），每 500 ms 取樣 35 次 | 18 次有重複狀態列、31 次有不在畫面上的行（BUG-247 重現） | — |
| 隔離實例：agy 分頁（`agentPreset: 'antigravity-cli'`），取樣 36＋35 次 | — | 0 次重複狀態列、0 行不在畫面上；最後一次預覽與該分頁 xterm 畫面最後 8 個非空白列逐行相同 |

隔離實例的 agy 分頁原本要重播同一段實錄，但分頁一建立 BAT 就送出 `agy`（PTY 的 PATH 由 BAT 補齊，從 env 拿掉 agy 也找得到），所以 agy 分頁顯示的是真的 agy 主畫面（啟動、閒置，沒有送任何訊息），比對的是「agy 分頁預覽 = 分頁畫面」。同一段實錄在 agy 分頁的重播由單元測試（真 xterm 實例）涵蓋。兩個隔離實例都已結束、Terminal Server 已停、runtime userData 已刪、暫存資料夾已刪；錄製 / 重播腳本是暫時檔，已刪除、沒有 commit。

### 相關通過案例判定

BAT 沒有客戶驗收案例表，改以既有測試與 docs 逐一核對：

| 案例 | 判定 | 依據 |
|---|---|---|
| T0667 三個上限、150 ms flush、輸入裁切（`thumbnail-preview.test.ts` limits / bounded / cut 各節） | 不變，通過 | 常數與 `outputPreview` 未改；測試檔未修改、全過 |
| 一般 shell 輸出（只用 `\n` 換列）與修正前相同（T0667 samples、分 flush） | 不變，通過 | 非 agy 分頁仍走 `outputPreview(raw)`；source guard 斷言 flush 那一行與 `outputPreview(` 只出現一次 |
| BUG-175 / T0714：claude 形態 session、`>0q>4m`、各標記規則、codex 形態每個切點、1 MiB 線性 | 不變，通過 | 同上，測試全過 |
| ConPTY 樣本（pwsh / cmd）與 T0714 前相同、ConPTY 跳列行為、PSReadLine 提示列（列號未知、欄 > 1 不換行） | 不變，通過 | 規則未改；docs〈ConPTY 對照數據〉表沒有修改（那些分頁不是 agy） |
| Claude 面板 `textPreview` | 不變，通過 | 未改；source guard 斷言 `textPreview(msg.content)` 仍在 |
| 縮圖元件既有測試（`terminal-thumbnail-preview.test.tsx`：10 MB 無 `\n`、claude 串流） | 不變，通過 | 該測試的分頁沒有 `agentPreset` → 走 `outputPreview`；全過 |
| T0572 / T0741 xterm 尺寸、fit、resize 去重；T0568 / T0672 / T0947 / T0950 / T0957 本機 xterm 重設；T0713 連結；T0698 滾輪 | 不變，通過 | TerminalPanel 只多註冊 / 解除，不寫 xterm、不改 `onData` / 輸出路徑；`cursor-restart` / `terminal-file-links` / `terminal-wheel-reports` / `terminal-pty-size-sync` 等測試全過 |

### 互動紀錄

- [07:06] Q-1：agy 重複行在現行規則內修不了，要放寬哪條限制或記成已知限制？（建議 A）→ 以 BAT 通道 `--ask --submit` 送出，`bat_wait_question` 等待。
- [07:09] Q-1 → A（塔台）：D（使用者決定，U-111 / D607）：只有 agy 分頁改讀分頁 xterm 可見畫面最後 8 個非空白列，見〈塔台補充（執行中 #1）〉→ Action：重讀工單與擴充後的 `affects_files`，照補充段實作。
- [07:09] 📥 塔台補充（執行中 #1）於〈Q-1 答覆後重讀工單〉讀到 → 依「範圍 / 讀法 / 不變 / 唯一實作 / 驗證 / 文件」實作；repo 沒有現成的 xterm 實例表，新增 `registerTerminalScreen` 由 TerminalPanel 註冊。

### 遭遇問題

- **agy 設定的副作用（請使用者知悉）**：兩次隔離實例重播時，agy 分頁一建立 BAT 就啟動了真的 agy（沒有帶 `--settings`），新暫存資料夾先跳信任對話框，我寫入分頁的 `cls; node …` 的 Enter 把它答成信任，因此使用者自己的 agy `settings.json` 多了 2 筆已刪除暫存資料夾（`…\Temp\bat-t1013r-<亂數>\demo`）的 `trustedWorkspaces` 紀錄。沒有送出任何 prompt：agy 的 history 在兩次重播後只有錄製時那 2 則（`回一個字 ok`、`再回一個字 ok`），畫面也沒有任何回合。錄製那次以 `--settings` 把信任放在命令列，沒有寫設定。我沒有改使用者的 agy 設定；這 2 筆資料夾已不存在，留著無害，要清掉可由使用者自行刪除。
- 配額：錄製時送了 2 則短訊息（上限 2 則），agy 各回 `ok`；之後沒有再送訊息。兩次重播時 agy 啟動本身會連線（帳號 / 用量資訊），未送 prompt。
- 錄製時本機 PATH 已有 `%LOCALAPPDATA%\agy\bin`（與 T0986 / T1002 時不同），隔離實例照工單補在 PATH 末尾也無妨。
- 塔台補充第 4 點說「沿用 repo 既有作法（例如 TerminalPanel 已註冊的實例表）」，但 repo 沒有這種表（只有 e2e 經 React fiber 取 xterm）；依「🔴 不經 React fiber」新增 `registerTerminalScreen`，放在唯一實作檔裡。
- 未開啟 DOM 的 xterm 不會因 `scrollLines` 移動 viewport，「讀可見畫面而非 scrollback 底部」那一項改用最小介面的假 buffer 測。
- `docs/agent-guide/README.md` 索引那一列的說明沒有提到 agy（不在 `affects_files`，未改）。

### 後續建議

1. helper 派工的 agy Worker 分頁沒有 `agentPreset`，縮圖仍是 `outputPreview` 的重複行；若要涵蓋，需要 BAT 在 helper 派工時記下 agent（與 T0698 Q-1 / BUG-242 的 payload 規則一起評估）。
2. `docs/agent-guide/README.md` 的 thumbnail-preview 列可補「agy 分頁讀畫面（T1013）」。
3. 合併後在實機（安裝版或 zip）開 agy 分頁送一則訊息，確認縮圖跟著 spinner / 回答更新（BUG-247 由 FIXED 轉 CLOSED 的依據）。

### commit

- 產品：`a256a031`（`ct/T1013`，worktree）`fix(thumbnail): agy tabs preview their xterm screen (BUG-247, T1013)`
- 工單 / BUG：主 checkout `git commit --only`（本次收單 commit，含工單與 BUG-247）；未 push。
