---
schema_version: 1
schema_kind: workorder
id: T1045
title: "修 BUG-261（debug 日誌保留不到一週：第二實例不佔名額＋依天數保留）與 BUG-262（重建 Worker 的角色決定日誌在 PTY 仍存活時也記）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-03T17:08:03+08:00"
started_at: "2026-12-03T17:10:25+08:00"
updated_at: "2026-12-03T17:23:48+08:00"
completed_at: "2026-12-03T17:23:48+08:00"
session_ids:
  - "2db1c6e8-fa8d-4614-8ae0-49857da70384"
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

## 塔台補充（執行中 #1）

> 2026-12-03 17:19（UTC+8）塔台補記。

- 第一次派工的 Worker 被**意外重開機**中斷（約 17:15）。worktree `ct/T1045` 保留了未提交的改動：`electron/handlers/pty.ts`、`electron/logger.ts`、`electron/main.ts`（+156 / −11）與兩個新測試 `electron/__tests__/logger-retention.test.ts`、`rebuilt-worker-create-log.test.ts`，還沒有 commit。
- 重派的 Worker 先讀 `git diff` 與新測試判斷做到哪裡，從現場接著做；改動不合理就改，不必保留。
- 這次重開機後的啟動日誌（`debug-20261203-171750.log`）正好有三個還原的 Worker 分頁，可當 BUG-262「重建的 Worker 分頁」日誌的現況參考（只讀）。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 待塔台決策

（無）

### 完成狀態

- **狀態**：DONE（BUG-261 / BUG-262 → FIXED，附 commit `46f97361`）
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"`（`better-agent-terminal`）；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `affects_files` 皆存在；C-2 無 `branch` 欄位。`CT_HOME` 已設、`CT_WORKTREE_BRANCH` = `ct/T1045`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE` = `yolo`。
- **branch**：`ct/T1045`
- **base_sha**：`ad334ef654b0ea399f5bf6ae33c84f116250ce17`
- **validated_sha**：`46f973619d1504ba2db4dab39f112f1b13788f90`
- **head_sha**：`46f973619d1504ba2db4dab39f112f1b13788f90`
- **session_id**：2db1c6e8-fa8d-4614-8ae0-49857da70384
- 本次是重派（第一次的 Worker 因意外重開機中斷）；接手時 worktree 已有未提交改動，逐項核對後保留，並修正 3 處（見〈互動紀錄〉）。

### 原因

- **BUG-261 建檔點**：`logger.init` 在 `electron/app-paths-bootstrap.ts:60` 的模組主體裡執行（T0485：要在所有模組之前開日誌、裝 early crash capture），這時 `main.ts` 還沒跑到 `app.requestSingleInstanceLock()`（`main.ts:247`）。所以每個程序——拿不到 lock 的第二實例、安裝程式的 `--installer-quit-request` / `--uninstall-quit-request` 程序——都會先建一個 `debug-<stamp>.log`，寫進 `[startup] Debug logging started` 等幾行後結束（第二實例在 whenReady 開頭記 `second instance: handed off…` 後 return，T0825）。實際 Logs 目錄可見 3 個 447 bytes 的這種檔（11-30 的 111233 / 172402 / 184152）。
- **舊保留規則**：`init` 呼叫 `cleanupOldLogs(MAX_LOG_FILES = 10)`：列出 `debug-*.log`，依 mtime 由舊到新，超過 10 個就從最舊刪（跳過目前的檔）。只看數量、不分檔的種類，第二實例的小檔與一般啟動的檔一樣佔名額；一天升級數次（每次 = 第二實例檔＋新版啟動檔）就把 10 個用完。
- **BUG-262**：`electron/handlers/pty.ts` 的 `create()` 在呼叫 `manager.createWithResult` **之前**就記 `rebuiltWorkerCreateOptions` 的決定；PTY 仍存活時 `createWithResult` 回 `created: false`，新 env / 角色沒有套用，但日誌只看得到「→ restricted (tower-gone)」。

### 修法與理由

- **BUG-261：兩者組合**（方向 (1)＋(2)）
  - 保留規則（`electron/logger.ts` `LOG_RETENTION` / 純函式 `selectLogsToDelete` / `applyLogRetention`，由 `init` 呼叫，取代啟動時的 `cleanupOldLogs(10)`）：14 天內的全留；不論新舊至少留最近 10 個**一般啟動**的檔；硬上限 100 MiB 與 200 檔，超過時先刪輔助檔、再刪最舊的一般檔；目前的檔永不刪。理由：週檢需要完整一週（14 天留一週緩衝）；至少 10 個讓很久沒開 BAT 時仍有前幾次啟動可查；硬上限防 crash loop 或大日誌塞滿磁碟。
  - 第二實例不佔名額：**不動啟動順序**（T0485 early crash capture 與 `app-paths-bootstrap` import 限制都不受影響），改成 `main.ts` 檢查 lock 之後立即 `logger.markAuxiliaryInstance(role)`，把已開的檔改名 `debug-<stamp>.second-instance.log` 或 `.installer-quit.log`（請求程序有沒有 lock 一律 `installer-quit`），之後的行寫到新名字。日誌內容不變；改名失敗沿用舊名並記一行 warn。只靠「延後建檔」做不到（會丟掉 lock 前的 early crash 紀錄），只靠「依檔大小判斷」不可靠，所以用明確的角色標記。
  - 手動「Cleanup old logs」（`settings:cleanup-logs` → `cleanupOldLogs(10)`）與 `bat-scripts.log` 輪替（T0732）不變。
- **BUG-262**：`create()` 先記下決定，建立之後才以 `rebuiltWorkerCreateLogLine` 記一行：`created: true` → 與 T1045 前同一行；`created: false` → `→ created=false (unchanged: PTY still running; not applied: <role>)`；超過 PTY 上限 → `→ not created (code=PTY_LIMIT_REACHED; not applied: …)`；其他例外 → 記 `not created (error; …)` 後照舊丟出。角色決定、送給 `PtyManager` 的 options / env、回傳值、`HELPER_CHANNEL_ROLES` 全部不變。
- 參考：重開機後的 `debug-20261203-171750.log`（唯讀）三個還原的 helper Worker 都記 `→ restricted (tower-gone)`；那次 Terminal Server 隨重開機結束，PTY 是新建的（`created: true`），新版會記同一行，屬正確紀錄。

### 驗證

- 依賴：worktree `npm ci` exit 0（只有既有的 `electron-winstaller` install-scripts 警告）。
- `npm run test:unit`：exit 0，**Test Files 579 passed | 2 skipped（581）；Tests 10214 passed | 48 skipped（10262）**。
- 這次全套跑完後只改了一處型別標註（`selectLogsToDelete` 的 `rules` 由 `Partial<typeof LOG_RETENTION>` 改成數字型別，`as const` 的字面型別讓測試傳 `maxFiles: 5` 報 TS2322；執行期不變）；之後在最終內容上重跑相關 11 檔：**153 passed**，`validated_sha` = `head_sha`。
- `npx vite build`：exit 0（型別修正之後跑）。
- `npm run typecheck` = 0；`npm run typecheck:electron` = 0（修正後）。
- 新測試：`electron/__tests__/logger-retention.test.ts`（純函式：一週多次升級全留、超過 14 天只留 10 個一般檔、輔助檔不佔名額、大小上限與檔數上限的刪除順序、目前檔不刪、預設值；`init` 實際套用；手動清理不變；改名與續寫、冪等、停用日誌時延後建檔、檔名判斷；main.ts 呼叫位置 source guard）；`electron/__tests__/rebuilt-worker-create-log.test.ts`（三種日誌行、送給 PtyManager 的 options 不變、上限結果不變、其他例外照丟、非 Worker 分頁不記）。全部在 temp 目錄，未碰真實 Logs（只唯讀列出目錄與 grep 參考日誌）。

### 相關通過案例

逐檔核對，期望值皆未改：

| 測試 | 涵蓋 | 結果 |
|---|---|---|
| `electron/__tests__/logger-early-init.test.ts` | T0485 init 冪等、早期建檔 | PASS |
| `electron/__tests__/early-crash-log.test.ts` | early crash capture | PASS |
| `electron/__tests__/app-paths-bootstrap-order.test.ts` | bootstrap 第一個 import、import 限制 | PASS（bootstrap 未改） |
| `electron/__tests__/second-instance-startup.test.ts` | whenReady 第一個敘述 return（T0825） | PASS（whenReady 未改） |
| `electron/__tests__/installer-quit-request.test.ts`、`installer-quit-holder.test.ts` | T0823 / T0860 請求程序 | PASS |
| `electron/__tests__/panel-dispatch-t1007.test.ts`、`panel-dispatch-agy-preset.test.ts` | BUG-245 角色表 | PASS |
| `src/lib/__tests__/panel-worker-helper-t1010.test.ts` | BUG-246 重建 Worker | PASS |

### 檔案變更

- `electron/logger.ts`：`LOG_RETENTION`、`selectLogsToDelete`、`applyLogRetention`、`markAuxiliaryInstance`、`isAuxiliaryLogName`；`init` 改呼叫 `applyLogRetention`。
- `electron/main.ts`：lock 檢查後一行 `logger.markAuxiliaryInstance(...)`。
- `electron/handlers/pty.ts`：`rebuiltWorkerCreateLogLine`，建立後才記。
- `electron/__tests__/logger-retention.test.ts`、`electron/__tests__/rebuilt-worker-create-log.test.ts`（新）。
- `docs/agent-guide/logging.md`：新增「保留規則」一點；`CLAUDE.md`「Logging」的「保留最近 10 個」改成新規則（標題不改）。
- commit：`46f97361`（`ct/T1045`）。

### 遭遇問題

- `docs/agent-guide/remote-tower-notify.md` 描述 BUG-246 重建 Worker 的段落沒有提到這行日誌，且不在 `affects_files`，未改；新行為寫在 `pty.ts` 註解與測試。
- 已知限制：輔助實例在改名前就跑過一次保留規則（與舊版相同時點），只會刪 14 天前且不在最近 10 個一般檔內的檔；改名失敗的輔助檔視為一般檔。BUG-246 的重開機後還原為 `restricted (tower-gone)`（塔台尚未重新宣告）是既有行為，不在本單範圍。

### 互動紀錄

- [17:20] 重派接手（第一次 Worker 因重開機中斷）。讀 `git diff` 與兩個新測試：BUG-261 / BUG-262 的程式與測試已大致完成、未提交。
- [17:20] 📥 塔台補充（執行中 #1）於〈開工〉讀到 → 從現場接著做；參考日誌 `debug-20261203-171750.log` 唯讀查看。
- [17:21] 修正：請求程序沒拿到 lock 時角色原為 `second-instance`，改為一律 `installer-quit`；`LOG_RETENTION` 註解的欄位名更正；新增 main.ts 呼叫位置 source guard。
- [17:22] typecheck:electron 報 TS2322（測試傳 `maxFiles: 5`），`rules` 型別改為數字。
