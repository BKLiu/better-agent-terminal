---
schema_version: 1
schema_kind: workorder
id: T1054
title: "縮圖中鍵關分頁（參考外部 PR #28，自行實作）：中鍵 = ✕，走既有 `handleCloseTerminal`"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-06T21:05:41+08:00"
started_at: "2026-12-06T21:08:07+08:00"
updated_at: "2026-12-06T21:08:07+08:00"
depends_on: []
related:
  - "研究 T1052〈PR #28〉；D701 / D705（U-134：A、B、C、D）"
  - "外部 PR `gowerlin/better-agent-terminal#28`（只當參考：`gh pr diff 28 -R gowerlin/better-agent-terminal`）"
  - "CLAUDE.md「Worker 分頁回收」（關閉路徑 `closeTerminalNow`、批次關閉 T0538）；`docs/agent-guide/worker-tab-recycle.md`"
affects_files:
  - src/components/TerminalThumbnail.tsx
  - src/components/ThumbnailBar.tsx
  - src/components/WorkspaceView.tsx
  - src/components/__tests__/
  - docs/agent-guide/worker-tab-recycle.md
  - CLAUDE.md
  - _ct-workorders/T1054-feat-thumbnail-middle-click-close.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1054` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。並行中：T1053（主機端 electron / scripts）、T1055（`TerminalPanel.tsx` / 連結）、T1058（`workspace-store.ts`），本單不改那些檔。"
  - "🔴 外部 PR #28 只當參考（D701）：可讀 diff、照結構重寫，不得 cherry-pick / merge / apply PR 的 patch，不在 PR 上做任何對外動作；不寫外部作者帳號（D176）。"
  - "🔴 範圍：縮圖中鍵放開 = 該分頁的 ✕，一律經 `WorkspaceView` 既有的 `handleCloseTerminal`（agent / alt buffer / 待處理動作照舊跳確認，否則 `closeTerminalNow`）。中鍵按下 `preventDefault` 只在有關閉 callback 時（避免 Windows 自動捲動）；左鍵、右鍵、拖曳、終端內容區的中鍵行為不變。不改 `closeTerminalNow`、批次關閉、`workspace-store.closeTerminalNow.test.ts` 的 source guard。detached 視窗同一元件，行為一致。"
  - "🔴 驗證：單元測試（中鍵關閉、左鍵不關、沒有 callback 時中鍵不 `preventDefault`、走 `handleCloseTerminal`）；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；〈相關通過案例〉列出 `workspace-store.closeTerminalNow.test.ts` 等。實機（待驗收清單）：Windows 中鍵不進自動捲動、agent 分頁中鍵跳確認。"
  - "🔴 文件：`docs/agent-guide/worker-tab-recycle.md` 關閉路徑補一個入口；CLAUDE.md「Worker 分頁回收」節的關閉路徑那行補「縮圖中鍵同 ✕」（不改標題，T0595）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push。禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit。收單前 worktree `status --porcelain` 為空。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1054 — 縮圖中鍵關分頁

## 背景

外部 PR #28 提出「在縮圖上按中鍵關分頁」（瀏覽器分頁慣例）。T1052 判定：BAT 沒有這個功能，PR 走的關閉路徑正確，可幾乎照結構重寫。U-134 選了 A（D705）。

## 驗收

- [ ] 縮圖中鍵 = ✕，確認規則不變；其他滑鼠行為不變
- [ ] 單元測試、`test:unit`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉
- [ ] docs＋CLAUDE.md 一行；〈待實機驗收〉

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）
