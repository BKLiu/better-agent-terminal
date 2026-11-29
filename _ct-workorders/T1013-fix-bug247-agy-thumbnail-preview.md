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
updated_at: "2026-11-30T06:59:44+08:00"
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
