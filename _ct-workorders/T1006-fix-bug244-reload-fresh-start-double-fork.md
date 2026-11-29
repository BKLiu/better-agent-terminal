---
schema_version: 1
schema_kind: workorder
id: T1006
title: "修 BUG-244：同一主行程內 reload 後 Recovery「重新開始」會 fork 兩個 Terminal Server（PtyManager 把刻意的 shutdown 當成當機），分頁沒反應、舊 shell 殘留；加正式 e2e"
type: bugfix
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T22:15:33+08:00"
updated_at: "2026-11-29T22:17:26+08:00"
started_at: "2026-11-29T22:17:26+08:00"
target_version: "`0.8.1-pre.8`（D586）"
depends_on: []
related:
  - "BUG-244〈T1005 查證〉（原因 `檔:行`、建議修法 1～4）；T1005 回報區（結果表、日誌時間線）"
  - "T0578（Recovery hold / 「重新開始」）、T0704（recovery、`serverGeneration`、`detachServer`、`endReplacedServer`）、T0540（程序樹）、T0857（協定 v1、TCP 接回）、T0861（holder 接回）"
affects_files:
  - _ct-workorders/T1006-fix-bug244-reload-fresh-start-double-fork.md
  - _ct-workorders/BUG-244-recovery-restart-after-reload-leaves-old-server.md
  - electron/main.ts
  - electron/pty-manager.ts
  - electron/__tests__/
  - e2e/
  - docs/agent-guide/recovery-create-hold.md
  - docs/agent-guide/terminal-server-recovery.md
  - CLAUDE.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 分支：只在 `ct/T1006` 寫檔（base = 派工當下的 `main`）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-244（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。與並行的 T1003（worktree `ct/T1003`）可能同動 `electron/pty-manager.ts`、CLAUDE.md：只改自己的段落；🔴 不碰 T1003 的程序（查程序時以本單實例的 pid / userData 篩選）。"
  - "🔴 修法照 BUG-244〈T1005 查證〉的建議 1～3，先讀完該節再動手：① fresh-start 送 `server:shutdown` 前，`PtyManager` 連著這個 server（IPC 或 TCP）時先標成刻意替換（新方法：`serverGeneration++`、停 heartbeat、`detachServer()`、關 TCP），它的 `exit` / `close` 不觸發 recovery、不 re-fork、不重建；② `pendingRecovery` 記下 server pid，fresh-start 只等這個 pid 結束（不用 pid 檔判斷「任何 server」）；③ reload 重新探測發現 PTY 時也 `holdCreates`，先查 reload 後 renderer 的 `pty:create` 是在提示之前還是之後送出，據此決定 hold 的時間點。原因與修法若和查證不同，回報區說明。🔴 不動 `electron/terminal-server/`（holder key 不變、不需 W6）；若必須動，停下問塔台。"
  - "🔴 不變式（不得改變）：T0578 的 hold / 放行 / `RECOVERY_PENDING`（helper 最多等 2 s）規則；BAT 重開後的 Recovery「保留」/「重新開始」；reload 後選「保留」；T0704 heartbeat 只用單調時鐘、真的當機（IPC `exit` / TCP `close`）照舊立即 recovery、recovery 五步順序與「結束舊 server 不得用 `server:shutdown` / SIGTERM」；T0540 先殺程序樹；T0861 holder 接回（`decideHolderReattach`）。刻意替換的標記只由 fresh-start 設，🔴 不得讓真的當機被誤判成刻意替換。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。新增單元測試（`pty-manager`：刻意替換不 re-fork、之後真的當機仍 recovery、generation）。🔴 把 T1005 的重現腳本整理成正式 e2e `e2e/t1006-reload-fresh-start.spec.ts`（T1005 Worker 的腳本在 `%LOCALAPPDATA%/Temp/claude/<專案>/<T1005 frontmatter session_ids>/scratchpad/t1005-repro.spec.ts`，暫存，可能已被清掉；不在就照 T1005 回報區〈做法〉重寫）：隔離實例、3 個 shell 分頁，reload →「重新開始」與改全域 shell 後 reload →「重新開始」各 3 次，斷言只有一個新 server、分頁 `echo` 有輸出、關閉後本實例 0 殘留；對照組（不 reload）照舊。修正前（`main` source build）跑一次確認會 FAIL、修正後 PASS，兩次結果都附。另跑 T0578 / T0704 既有 e2e（`e2e/` 內相關 spec）並附結果。"
  - "🔴 順便查（只回報）：T1005 觀察到 reload 組 `app.close()` 20 s 內沒結束（對照組正常）；修正後是否消失。若仍在，寫出觀察，不另修。"
  - "🔴 不回歸（R-G003）：T0578 / T0580 / T0704 / T0540 / T0857 / T0861 逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 實測不得影響使用者環境：隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData）；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime；從 Git Bash 啟動驅動時先 `unset ORIGINAL_PATH`；收尾確認本實例程序與 userData 全清（殘留時記錄後 `taskkill /T /F`）。"
  - "🔴 BUG 單：修好 → BUG-244 改 FIXED 並附 commit；`_bug-tracker.md` 由塔台更新。文件：`docs/agent-guide/recovery-create-hold.md` 與 / 或 `terminal-server-recovery.md` 補一節；CLAUDE.md「Recovery 提示期間的 `pty:create`」或「Terminal Server 存活判定與 recovery」節補一句（T0595，標題不改；CLAUDE.md 已超過 100k，盡量精簡）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫帳號、email、權杖、家目錄真實路徑（寫 `<使用者資料夾>`）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1006 — 修 BUG-244：reload 後「重新開始」fork 兩個 Terminal Server

## 背景

T1005 重現 6 / 6：同一主行程內 reload renderer 後在 Recovery 提示選「重新開始」，`server:shutdown` 讓舊 server 結束，`PtyManager` 把它的 IPC `exit` 當成當機而 re-fork server A 並重建 PTY；同時 fresh-start 依 pid 檔等「舊 server」結束，等滿 5 s 後刪掉 A 的檔、再 fork server B。分頁的寫入送到 B，有 shell 的是 A → 分頁沒反應（要 ⏻），A 與它的 shell 殘留到 BAT 結束後 30 分鐘。修法只動 `main.ts`＋`pty-manager.ts`，不影響 holder key。

## 範圍

- BUG-244〈T1005 查證〉建議修法 1～3；單元測試；正式 e2e `t1006-reload-fresh-start`。

## 不做

- 改 `electron/terminal-server/`、改 T0578 / T0704 的既有規則、發版。

## 驗收

- [ ] 修法（`檔:行`），與查證不同處說明
- [ ] 單元測試；e2e 修正前 FAIL / 修正後 PASS；T0578 / T0704 既有 e2e 結果
- [ ] unit / build / 兩個 typecheck 全綠；〈相關通過案例〉
- [ ] `app.close()` 觀察結論；本實例收尾乾淨
- [ ] BUG-244 FIXED；docs / CLAUDE.md；確認沒動 Terminal Server

---

## 回報區

（Worker 填寫）
