---
schema_version: 1
schema_kind: workorder
id: T1045
title: "修 BUG-261（debug 日誌保留不到一週：第二實例不佔名額＋依天數保留）與 BUG-262（重建 Worker 的角色決定日誌在 PTY 仍存活時也記）"
type: implementation
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-03T17:08:03+08:00"
updated_at: "2026-12-03T17:08:03+08:00"
depends_on: []
related:
  - "BUG-261 / BUG-262；T1042〈改善計畫〉3、5；U-126：C、D（D681）"
  - "CLAUDE.md「Logging」（每次啟動一檔、保留 10 個、啟動期日誌 T0485、`app-paths-bootstrap` import 限制、單一 userData）、「升級結束終端的提示與說明」（第二實例在 whenReady 開頭 return，T0823 / T0825）、「遠端 Tower 通知」（BUG-246 / T1010 `rebuiltWorkerCreateOptions`）；`docs/agent-guide/logging.md`"
affects_files:
  - electron/logger.ts
  - electron/app-paths-bootstrap.ts
  - electron/main.ts
  - electron/handlers/pty.ts
  - electron/__tests__/
  - docs/agent-guide/logging.md
  - CLAUDE.md
  - _ct-workorders/T1045-fix-bug261-262-log-retention-and-rebuilt-worker-log.md
  - _ct-workorders/BUG-261-debug-log-retention-under-a-week.md
  - _ct-workorders/BUG-262-rebuilt-worker-role-log-misleading.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1045` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-261 / BUG-262（`git -C \"$CT_HOME\" commit --only <這三個檔>`）。T1044 同時在跑（改 `scripts/bat-notify.mjs` / `scripts/bat-terminal.mjs`），本單不改那些檔。"
  - "🔴 BUG-261 先查證（回報區〈原因〉）：第二實例（含 `--installer-quit-request` / `--uninstall-quit-request` 與一般拿不到 single-instance lock 的實例）在哪裡 `logger.init`、為什麼留下新檔；`cleanupOldLogs` 現在怎麼排序與刪除。修法方向（擇一或組合並說明理由）：(1) 保留規則改為「最近 14 天內的全部保留，另至少保留最近 10 個，總大小上限（例 100 MB）超過時從最舊刪」；(2) 第二實例不佔保留名額（例：檔很小且只含第二實例紀錄的檔不計入 10 個，或第二實例延到確定拿到 lock 之後才建檔——🔴 若動啟動順序，T0485 early crash capture 與『`app-paths-bootstrap` 是 main.ts 第一個 import、只 import 規定模組』（`app-paths-bootstrap-order.test.ts`）不得破壞，不得在 import 期呼叫 `app.getPath('userData')`）。`bat-scripts.log` 輪替（T0732）不改。"
  - "🔴 BUG-262：`electron/handlers/pty.ts`（約 124 行）`rebuiltWorkerCreateOptions` 的決定日誌改成只在真的建立（`created: true`）時記，或建立後補記 `created=false (unchanged)`；🔴 角色決定、權杖、env、`HELPER_CHANNEL_ROLES` 行為逐字不變（BUG-245 / BUG-246 測試不改期望值）。"
  - "🔴 驗證：單元測試（保留規則：14 天內 / 至少 10 個 / 大小上限 / 第二實例檔；BUG-262 的兩種日誌）；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。🔴 不碰使用者的安裝版 BAT / userData / 真實 Logs 目錄（測試用 temp 目錄）。"
  - "🔴 不回歸（R-G003）：logger / early-crash-log / app-paths-bootstrap-order / second-instance-startup / installer-quit-request / panel-worker-role / BUG-246 相關測試逐一核對，回報區列〈相關通過案例〉。docs：`logging.md` 保留規則；CLAUDE.md「Logging」那句「保留最近 10 個」改成新規則（不改 `##` 標題，T0595）。BUG-261 / BUG-262 修好 → FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1045 — 修 BUG-261 / BUG-262：日誌保留與重建 Worker 日誌

## 背景

T1042 每週日誌清查：debug 日誌只留 10 個檔，升級頻繁時（第二實例的 4 行檔也佔名額）保留不到一週，清查有 5 天看不到（BUG-261）；重建 Worker 的角色決定日誌在 PTY 仍存活時也記，看起來像把活著的 Worker 降級（BUG-262）。使用者 U-126：C、D（D681）。

## 驗收

- [ ] 〈原因〉（第二實例建檔點、現行保留規則）
- [ ] 新保留規則：一週清查涵蓋完整一週；第二實例的檔不擠掉正常啟動的檔
- [ ] BUG-262 日誌只反映實際發生的事；角色 / 權杖行為不變
- [ ] 測試、unit / build / 兩個 typecheck；〈相關通過案例〉；docs＋CLAUDE.md；BUG-261 / 262 狀態

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 待塔台決策

### 完成狀態

### 原因

### 修法與理由

### 驗證

### 相關通過案例

### 檔案變更

### 遭遇問題

### 互動紀錄
