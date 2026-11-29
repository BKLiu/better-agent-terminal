---
schema_version: 1
schema_kind: workorder
id: T1013
title: "修 BUG-247：agy 分頁的縮圖預覽在原地重畫時併行、留下舊的 spinner 行（先收集實錄，在 `thumbnail-preview.ts` 既有規則內修）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-30T06:58:05+08:00"
started_at: "2026-11-30T06:59:44+08:00"
updated_at: "2026-11-30T07:07:11+08:00"
tower_question: open
session_ids: []
depends_on: []
related:
  - "BUG-247；BUG-175 / T0667 / T0714（現行規則與 ConPTY 對照數據）；T0986 回報區〈實機紀錄〉（隔離實例做法、agy 啟動方式、`%LOCALAPPDATA%/agy/bin` 加進隔離實例 PATH）；`docs/agent-guide/thumbnail-preview.md`；D605"
affects_files:
  - src/lib/thumbnail-preview.ts
  - src/lib/__tests__/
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

- [ ] 實錄（去識別化）與〈原因〉
- [ ] 修正前 / 後預覽對照（實錄重播）
- [ ] 既有測試期望值不變；unit / build / typecheck 全綠；〈相關通過案例〉
- [ ] BUG-247 狀態；docs 更新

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
