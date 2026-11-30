---
schema_version: 1
schema_kind: workorder
id: T1032
title: "修 BUG-251：`exited-pty-release.test.ts`「a process still attached to the console…」Windows 真 node-pty 測試偶發 20 s 逾時"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T13:24:35+08:00"
started_at: "2026-11-30T13:26:03+08:00"
updated_at: "2026-11-30T13:26:03+08:00"
session_ids: []
depends_on: []
related:
  - "BUG-251；T1020 回報區〈遭遇問題〉（base 單檔 8 次 5 次失敗、head 6 次 1 次）；T0983 / BUG-238（`releaseExitedPty`、自然結束分頁保留 conhost）；T1020（`blockLateConoutConnect`）；BUG-249 / BUG-252（其他偶發）；D654"
affects_files:
  - electron/__tests__/exited-pty-release.test.ts
  - electron/__tests__/helpers/
  - electron/terminal-server/process-tree.ts
  - docs/agent-guide/pty-process-tree.md
  - _ct-workorders/T1032-fix-bug251-exited-pty-release-test-timeout.md
  - _ct-workorders/BUG-251-exited-pty-release-attached-process-test-timeout.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1032` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-251（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1033（BUG-252，Linux 測試）同時在跑，不要改它的檔。"
  - "🔴 先找原因（回報區〈原因〉，附證據）：測試寫入 `Start-Process ping …; exit` 後 20 s 內沒收到 `pty:exit` 的時候，卡在哪裡——powershell 啟動慢、`Start-Process` 本身、`exit` 前就被判定、PTY 結束事件沒發、還是測試的等待條件（輪詢 / 事件順序）有競態。先在單獨執行與完整平行負載下各重現（附次數，例：單檔 N 次 M 次失敗）。🔴 暫時診斷碼不 commit。"
  - "🔴 修法：優先修測試的等待條件或流程（例：等 shell 提示出現再寫指令、以事件而不是固定時間判斷、拆成更穩定的步驟），讓它驗證的仍是原本的產品行為（自然結束的分頁開著時，附著的背景程序繼續跑，按 ✕ 時一起結束，T0983 F4 選項 D）。🔴 不得以跳過測試、`retry`、只把逾時拉長、或吞掉錯誤的方式處理；若唯一合理的修法是調整逾時，附實測分佈（例：powershell 冷啟動時間）再以 Q 問塔台。若查出是產品端（`process-tree.ts` / `releaseExitedPty`）的真問題 → 停下問塔台。"
  - "🔴 驗證：修正前重現次數；修正後同條件（單檔 ≥ 10 次＋完整平行 `npm run test:unit` ≥ 3 次）0 次失敗（附數字）；worktree `npm ci`；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。"
  - "🔴 不回歸（R-G003）：T0983 / T1020 / T0889 / T0540 相關測試（`exited-pty-release*.test.ts`、`shared-conout.test.ts`、`process-tree*`）逐一核對，回報區列〈相關通過案例〉。BUG-251 修好 → FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1032 — 修 BUG-251：`exited-pty-release.test.ts` 偶發逾時

## 背景

T1020 發現 `exited-pty-release.test.ts`「a process still attached to the console runs while the exited tab is open and ends on ✕」（Windows 真 node-pty＋powershell）本機偶發 20 s 逾時，會讓完整 `test:unit` exit 1。使用者要求發下一版前先修掉（D654）。

## 範圍

- 查原因；修測試的等待條件或流程（產品端問題先問塔台）；重現前後對照。

## 不做

- 跳過、retry、單純拉長逾時；發版。

## 驗收

- [ ] 回報區〈原因〉與修正前重現次數
- [ ] 修正後單檔 ≥ 10 次＋完整 unit ≥ 3 次 0 失敗；build / 兩個 typecheck；〈相關通過案例〉
- [ ] BUG-251 狀態

---

## 回報區

