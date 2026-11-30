---
schema_version: 1
schema_kind: workorder
id: T1026
title: "修 BUG-253：終端分頁 resize / `CSI 3J` 後自動跟到底＋「回到最下面」浮動按鈕（所有終端分頁、只在一般畫面，U-119：A）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T11:36:58+08:00"
updated_at: "2026-11-30T11:38:24+08:00"
started_at: "2026-11-30T11:38:24+08:00"
session_ids: []
depends_on: [T1024]
related:
  - "BUG-253；T1024 回報區〈原因〉〈修法方案〉A＋B（隔離實例 probe、真 agy 80 行回答實錄、假 agy）；U-119：A（D639）；T0572 / T0741（`doResize` / `canFitTerminalContainer`）；T0698（滾輪回報）；T0571（Shift＋拖曳選取）；T0904 / T0917（`reading` 用 `viewportY < baseY`）；T1013（縮圖預覽）；`ClaudeAgentPanel.tsx` `.scroll-to-bottom-btn`"
affects_files:
  - src/lib/terminal-stick-to-bottom.ts
  - src/lib/
  - src/lib/__tests__/
  - src/components/TerminalPanel.tsx
  - src/components/__tests__/
  - src/styles/
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - docs/agent-guide/terminal-stick-to-bottom.md
  - docs/agent-guide/README.md
  - CLAUDE.md
  - _ct-workorders/T1026-fix-bug253-terminal-stick-to-bottom.md
  - _ct-workorders/BUG-253-agy-tab-resize-jumps-to-top.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1026` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-253（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1025（`electron/main.ts`、`src/stores/tower-contract-store.ts`、`App.tsx`、`InboxPanel.tsx`）同時在跑，不要改那些檔。"
  - "🔴 先讀 T1024 回報區〈原因〉〈修法方案〉（`_ct-workorders/T1024-research-bug253-agy-resize-scroll.md`），照方案 A＋B 實作；探針與假 agy 驅動若在 scratchpad 已不在，照 T1024〈重現步驟〉重做。"
  - "🔴 A（自動跟到底）：所有終端分頁、只在 normal buffer。以真的使用者捲動（wheel、Shift+PageUp/Down、拖捲軸 mousedown、鍵盤）更新「是否黏在底部」，🔴 不採信 resize 期間 / `CSI 3J` 造成的 DOM scroll；ResizeObserver 觸發時凍結當下狀態，fit 之後與 resize / `CSI 3J` 後一小段輸出內（常數寫在新模組、附理由）原本在底部就 `terminal.scrollToBottom()`；`CSI 3J` 以 `terminal.parser.registerCsiHandler({ final: 'J' })` 只讀偵測參數 3（回 `false`，🔴 不吃掉序列），該批 parse 完（`onWriteParsed`）再補。alt buffer（claude 全螢幕、codex）一律不動。"
  - "🔴 B（回到最下面按鈕）：所有終端分頁、只在 normal buffer 且 `viewportY < baseY` 時顯示；樣式比照 Agent 面板 `.scroll-to-bottom-btn`，點了 `terminal.scrollToBottom()`、焦點回 xterm；有 `aria-label` / tooltip（三語系）。🔴 不加鍵盤快捷鍵、不攔 Ctrl+End / Shift+End（claude / PSReadLine 用）。不得擋住捲軸、選取、T0571 的 Shift＋拖曳、右鍵選單（T0568）、連結 tooltip（T0713）。"
  - "🔴 不變：不寫 PTY、不改 PTY 輸出與 `onData`；`doResize` / `fitAddon.fit()` 的時機與 `canFitTerminalContainer`（T0572 / T0741）不改，新的 fit 路徑一律經 `doResize`；滾輪回報（T0698 `attachCustomWheelEventHandler`）、縮圖預覽（T1013 / T0667）、`reading` 判斷（T0904 / T0917）、xterm 版本與 `scrollback` 設定不改。使用者真的往上捲時絕不自動拉回底部。需要改這些 → 停下問塔台。"
  - "🔴 唯一實作：純模組 `src/lib/terminal-stick-to-bottom.ts`（以最小介面接 xterm，便於以真 xterm 實例測試；升級 xterm 時必跑），`TerminalPanel.tsx` 只接線。CLAUDE.md 新增一小節（3–6 行，T0595 規則：用途、🔴 必守、唯一實作、連到新 docs `docs/agent-guide/terminal-stick-to-bottom.md`，並加進 `docs/agent-guide/README.md` 索引）。"
  - "🔴 驗證：真 xterm 實例單元測試（resize 時 DOM scroll 被夾 0、`CSI 3J`＋整段重印、使用者真的往上捲後不拉回、alt buffer 不動、按鈕顯示條件）；worktree `npm ci`；`npm run test:unit` 在 head 完整執行（附數字；已知偶發照實寫、單檔重跑）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者安裝版與 userData；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）重跑 T1024 probe：假 agy 6 種 resize 全部停在底部、按鈕在往上捲時出現 / 回底後消失；pwsh 視窗變大不再偏 5 列；claude CLI 全螢幕不出現按鈕、行為不變。🔴 真 agy：本單不送訊息（T1024 已有實錄；需要時以 Q 問塔台）。"
  - "🔴 不回歸（R-G003）：T0572 / T0741 / T0698 / T0571 / T0568 / T0713 / T0904 / T0917 / T1013 的既有測試逐一核對，回報區列〈相關通過案例〉。BUG-253 修好 → FIXED 附 commit。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）：外部測試者寫「外部測試者B」。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1026 — 修 BUG-253：終端分頁跟到底＋回到最下面按鈕

## 背景

T1024 查明 agy 分頁 resize 後跑到最上方的原因（agy 每次 resize `CSI 2J`＋`3J`＋`H` 整段重印；xterm 5.5 把 `3J` 後被夾成 0 的非同步 DOM scroll 當成使用者往上捲），pwsh 等一般畫面分頁視窗變大時也偏 5 列；BAT 終端分頁沒有回到底部的入口。使用者 U-119：A——所有終端分頁（只在一般畫面）做自動跟到底＋「回到最下面」按鈕（D639）。

## 範圍

- 方案 A（跟到底）＋B（按鈕）；測試、隔離實例重跑 T1024 probe、文件。

## 不做

- 改 xterm 版本 / scrollback、PTY 輸出、fit 時機、滾輪回報、縮圖；快捷鍵；吃掉 `CSI 3J`；發版。

## 驗收

- [ ] 真 xterm 單元測試（含 resize / `3J` / 使用者捲動 / alt buffer / 按鈕條件）
- [ ] 隔離實例：假 agy 6 種 resize 都在底部；按鈕行為；pwsh 不再偏移；claude 全螢幕不變
- [ ] unit / build / 兩個 typecheck；〈相關通過案例〉；CLAUDE.md 小節＋docs
- [ ] BUG-253 狀態

---

## 回報區

