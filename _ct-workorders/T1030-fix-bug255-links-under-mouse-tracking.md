---
schema_version: 1
schema_kind: workorder
id: T1030
title: "修 BUG-255：滑鼠追蹤中（agy / claude 全螢幕）終端連結點不開 → Shift＋點擊開連結（U-121：B）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-30T12:48:07+08:00"
started_at: "2026-11-30T12:50:08+08:00"
updated_at: "2026-11-30T12:50:08+08:00"
session_ids: []
depends_on: [T1028]
related:
  - "BUG-255；T1028 回報區〈結果表〉第 3 項（連結點擊 FAIL）、〈發現的問題〉BAT 端 1；T0713（`src/lib/terminal-file-links.ts`、WebLinksAddon、OSC 8 `linkHandler`）；T0571 / T0573（追蹤中 Shift＋拖曳選取 `MouseReportSelectionKeeper`）；T0568（追蹤中右鍵、🔴 不改滑鼠回報）；U-121（D649）"
affects_files:
  - src/lib/terminal-file-links.ts
  - src/lib/terminal-context-menu.ts
  - src/lib/
  - src/lib/__tests__/
  - src/components/TerminalPanel.tsx
  - src/components/__tests__/
  - docs/agent-guide/terminal-links.md
  - docs/agent-guide/terminal-context-menu.md
  - CLAUDE.md
  - _ct-workorders/T1030-fix-bug255-links-under-mouse-tracking.md
  - _ct-workorders/BUG-255-links-not-clickable-under-mouse-tracking.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1030` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-255（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1029（滾輪 handler、`docs/agent-guide/antigravity-cli.md`、README）同時在跑：本單不碰滾輪 handler、README、`antigravity-cli.md`。"
  - "🔴 先查證（回報區〈原因〉）：滑鼠追蹤（`areMouseEventsActive`）時，xterm 5.5 的 mousedown / mousemove 走向——WebLinksAddon 的 link provider hover 與 activate 是否被滑鼠回報攔下；OSC 8 `linkHandler` 與 `findFileLinks`（`file:///`）是否同樣失效；Shift 時 xterm 是否已經把事件交給選取（T0571 的路徑）。以真 xterm 實例與隔離實例（假 alt screen 程式開 `?1000h ?1002h ?1003h ?1006h`、畫面印 `https://…` 與 `file:///…`）重現。"
  - "🔴 修法：滑鼠追蹤中，**Shift＋點擊**連結 → 開連結（沿用 T0713 的開啟路徑與 scheme 規則：http / https / file，經 `shell.openExternal`，log 只記 scheme 與長度）；hover 時游標與 tooltip 在按住 Shift 時顯示（可行範圍內）。🔴 不改寫、不吃掉送進 PTY 的滑鼠回報（T0568）：沒按 Shift 的點擊照舊送給程式；Shift＋拖曳選取（T0571）、Shift＋右鍵選單（T0568）行為不變；一般 buffer 的連結行為（直接點擊）不變。需要改這些 → 停下問塔台。"
  - "🔴 唯一實作：判斷放純模組（`src/lib/terminal-file-links.ts` 或新檔，最小介面接 xterm），`TerminalPanel.tsx` 只接線；不經 React fiber。CLAUDE.md「終端連結」節改一句（標題不改，T0595）；docs `terminal-links.md` 補規則與已知限制（BUG-255）。"
  - "🔴 驗證：真 xterm 單元測試（追蹤中 Shift＋點擊開 http / https / file、非 Shift 點擊照送回報、Shift＋拖曳仍選取、不支援的 scheme 不開）；worktree `npm ci`；`npm run test:unit` 在 head 完整執行（附數字；已知偶發照實寫、單檔重跑）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。隔離實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者的安裝版 BAT 與 userData；從 Git Bash 啟動前 `unset ORIGINAL_PATH`；`shell.openExternal` 先 stub、不真的開瀏覽器）走一次假 alt screen 程式；可用真 agy 全螢幕啟動畫面（不送訊息）確認。"
  - "🔴 不回歸（R-G003）：T0713 / T0571 / T0573 / T0568 / T0672 / T0698 的既有測試逐一核對，回報區列〈相關通過案例〉。BUG-255 修好 → FIXED 附 commit。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1030 — 修 BUG-255：滑鼠追蹤中連結點不開

## 背景

T1028 實測：agy 全螢幕（滑鼠追蹤 `any`＋SGR）畫面上的 `https://…` 一般點擊、Shift / Alt＋點擊都不開；一般畫面的連結正常（T0713）。使用者 U-121：B（D649）。

## 範圍

- 查證原因；滑鼠追蹤中 Shift＋點擊開連結；測試、隔離實例、文件。

## 不做

- 改送給程式的滑鼠回報、一般畫面的連結行為、滾輪（T1029）；發版。

## 驗收

- [ ] 回報區〈原因〉
- [ ] 追蹤中 Shift＋點擊開連結（http / https / file）；非 Shift 點擊與 Shift＋拖曳 / 右鍵不變
- [ ] unit / build / 兩個 typecheck；〈相關通過案例〉；CLAUDE.md 一句＋docs
- [ ] BUG-255 狀態

---

## 回報區

