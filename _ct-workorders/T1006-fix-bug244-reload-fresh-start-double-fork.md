---
schema_version: 1
schema_kind: workorder
id: T1006
title: "修 BUG-244：同一主行程內 reload 後 Recovery「重新開始」會 fork 兩個 Terminal Server（PtyManager 把刻意的 shutdown 當成當機），分頁沒反應、舊 shell 殘留；加正式 e2e"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T22:15:33+08:00"
updated_at: "2026-11-29T22:39:26+08:00"
started_at: "2026-11-29T22:17:26+08:00"
completed_at: "2026-11-29T22:39:26+08:00"
session_ids:
  - "b9315dc8-53cc-4410-9fcd-23273080b6f4"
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

- [x] 修法（`檔:行`），與查證不同處說明
- [x] 單元測試；e2e 修正前 FAIL / 修正後 PASS；T0578 / T0704 既有 e2e 結果
- [x] unit / build / 兩個 typecheck 全綠；〈相關通過案例〉
- [x] `app.close()` 觀察結論；本實例收尾乾淨
- [x] BUG-244 FIXED；docs / CLAUDE.md；確認沒動 Terminal Server

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **結論**：BUG-244 已修。照〈T1005 查證〉建議 1～3，只動 `electron/main.ts`＋`electron/pty-manager.ts`（`electron/terminal-server/` 沒動，holder key 不變、不需 W6）。正式 e2e `e2e/t1006-reload-fresh-start.spec.ts`：修正前 6 failed / 3 passed（reload 組 6 / 6 重現、對照組 3 / 3 乾淨），修正後 9 / 9 passed。`app.close()` 逾時也一起消失。
- **完成時間**：2026-11-29T22:39:26+08:00
- **session_id**：b9315dc8-53cc-4410-9fcd-23273080b6f4

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`electron/main.ts`、`electron/pty-manager.ts` 等存在。C-2：工單沒有 `branch` 欄位（worktree 分支 `ct/T1006`）。
- `CT_HOME` = 主 checkout（路徑不寫）、`CT_WORKTREE_BRANCH` = `ct/T1006`。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE` = `yolo`。

### Worktree SHA

- **branch**：`ct/T1006`
- **base_sha**：`9345705e07299778aec46e6d4f2003defc2652e6`
- **validated_sha**：`bfa40ad26a058f054216246bee681b029544d842`
- **head_sha**：`bfa40ad26a058f054216246bee681b029544d842`
- 說明：`test:unit` / `vite build` / 兩個 typecheck 在 `bfa40ad2` 上跑。e2e（修正後 9 / 9 與既有 e2e）在 commit 前的工作樹上跑，那時程式與測試和 `bfa40ad2` 相同；之後只改了 docs 與 CLAUDE.md，沒有改程式。

### 修法（`檔:行`）

1. **刻意替換**（建議 1）：`PtyManager.releaseServerForFreshStart()`（`electron/pty-manager.ts:2694`）。連著 server（IPC 或 TCP）時，呼叫和 recovery 共用的 `cutOffServer()`（`pty-manager.ts:2666`，就是 `handleServerDeath` 原本的斷線段：停 heartbeat、`serverGeneration++`、`serverExitedIds` 清空、`detachServer()`、TCP `destroy()`，順序不變）。接著 `onSurvivingPtys([])`、`onServerRecovery()`，該 server 的每個 PTY 在 manager 內照 exit 處理（結束紀錄、`clearActivity`、`onPtyExit`）。**不 re-fork、不重建、不送 `pty:exit`**（renderer 的 create 正被 hold）。direct spawn 的 PTY 保留。沒連著（BAT 重開後的提示）→ 回 `null`，什麼都不改。fresh-start 在 shutdown 前呼叫（`electron/main.ts:5118`）。
2. **只等那個 pid**（建議 2）：`pendingRecovery` 多記 `serverPid`（啟動 `main.ts:705`、reload `main.ts:2529`）。fresh-start 以 `waitForServerPidExit(released?.pid ?? serverPid, …)`（`main.ts:532`、呼叫 `main.ts:5125`）只等這個 pid 結束；pid 未知才退回原本的 pid 檔等待。
3. **reload 的 hold**（建議 3）：先實測時間點：修正前 6 / 6 reload 後的 `pty:create` 在 re-probe（`reload detected`）之後 **107～112 ms** 才到，都回 `pty:create SKIP (idempotent)`（`created: false`）。在 re-probe 裡 hold 雖然來得及，但餘裕只有約 110 ms，而 probe 的 hello 最多可能等 3 s，所以改從 `did-start-loading` 開始 hold（`main.ts:2495`）。條件：第一次 `did-finish-load` 之後、沒有 `pendingRecovery`、port 檔存在且 `isServerRunning`。re-probe 找到 PTY → 設提示並保持 hold；沒有 PTY 或 probe 失敗 → `releaseCreates('reload: no Recovery prompt')`；`did-fail-load` → 放行。之後的放行照 T0578：「保留」在 `pty:list` 後放行（存活 id `created: false`），「重新開始」在新 server 起來後放行（`created: true`，照目前設定開新 shell）。
- **與查證不同處**：T1005 不知道 create 的時間點（工單說「本單沒查」）。實測 create 在 re-probe 之後，所以 hold 本來可以放在 re-probe 裡；選 `did-start-loading` 的理由見上。其餘照查證。另外修了 TCP 的情況（查證寫「推測未測」）：`cutOffServer` 先把 `tcpSocket` 設成 null，socket 的 `close` 監聽就不會觸發 `tcp-close` recovery（單元測試涵蓋；e2e 沒有 TCP 情境）。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run test:unit`（`bfa40ad2`，第一次完整執行） | **551 files passed / 3 skipped；9883 tests passed / 42 skipped**，exit 0 |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| 新單元測試 `electron/__tests__/pty-manager-fresh-start-release.test.ts` | 8 / 8：沒連著回 null；IPC 釋放後舊 server 的 exit / 訊息不 re-fork、沒有 `recovering`、不送 `pty:exit`、`onPtyExit` 每個 id 一次；hold 的 create 在新 server `created: true`；釋放後新 server **真的當機仍立即 recovery**、舊 server 訊息照舊丟棄（generation）；heartbeat 停在舊 server、在新 server 重新開始；direct PTY 保留；TCP 釋放後 `close` 不 recovery；沒釋放時同一個 exit 照舊 re-fork（當機路徑不變） |
| 更新的 source guard | `recovery-create-hold.test.ts`（fresh-start 順序：release → shutdown → 等 pid；`releaseServerForFreshStart(` 全 repo 只有 fresh-start 一個呼叫；reload hold 的接線）；`holder-reattach.test.ts`、`helper-capability-persist.test.ts`：只把字串 `pendingRecovery = { port, ptyCount }` 改成 `… serverPid`，斷言不變 |

**e2e `e2e/t1006-reload-fresh-start.spec.ts`**（隔離實例 `--runtime=e2e-t1006-…`、3 個 shell 分頁；reload / 改全域 shell 後 reload 各 3 次 →「重新開始」；對照組不 reload 3 次）：

| | 修正前（`9345705e` source build） | 修正後 |
|---|---|---|
| 結果 | **6 failed / 3 passed**（4.8 分鐘） | **9 passed**（1.8 分鐘） |
| 「重新開始」後本實例的 Terminal Server | 6 / 6 兩個：A（帶 3 shell＋3 conhost）＋ B（pid 檔、0 PTY） | 6 / 6 一個（pid 檔那個，帶 3 個新 shell） |
| recovery re-fork / 5 s 等待逾時 | 6 / 6 都有 | 0 / 6 |
| 3 個 create 被 hold | 0 / 6（都是 `SKIP (idempotent)`） | 6 / 6 |
| 第一個分頁 `echo` | 0 / 6 有輸出 | 6 / 6 有輸出 |
| 改 shell 組的新分頁 | — | 3 / 3 是 `powershell.exe`（新設定生效） |
| 關閉後殘留 | 6 / 6 留下 A＋6 個程序（腳本 `taskkill /T` 收掉） | 0 / 9 |
| `app.close()` | reload 組 6 / 6 20 s 逾時；對照組 0 / 3 | 9 / 9 約 200 ms 結束 |

修正後的日誌（reload #1）：`pty:create held (reload: probing …)` → +20 ms `reload detected 3 live PTYs` → +106 ms 3 × `pty:create id=… held` → 選「重新開始」→ `fresh start: released the Terminal Server (ipc, pid 41776) … 3 PTY(s) end with it` → +528 ms `started with pid 36188` → `pty:create released (fresh start): 3 held create(s)` → 3 × `server spawned PTY`。

**既有 e2e**（修正後 build）：`t0578-recovery-no-direct-shell`（recover / fresh start）、`t0580-recovery-helper-dispatch`、`t0704-heartbeat-recovery`、`t0738-recovery-keeps-env`、`t0766-interrupted-agents-recovery`：**6 passed**（3.4 分鐘）。`t0861-holder-reattach`：**skipped**（spec 需要 `BAT_E2E_EXECUTABLE`＝打包版，本單沒打包）；holder 接回的程式沒改（只有 `holdCreates` 冪等的再呼叫不會碰到這條路），單元測試 `holder-reattach.test.ts` 通過。

### `app.close()` 觀察結論

- 修正前 reload 組 6 / 6 `app.close()` 20 s 內沒結束，對照組 0 / 3（同 T1005）。修正後 9 / 9 約 200 ms 結束 → **已經消失**。原因推測是殘留的 server A 還以 IPC 連著主行程，讓主行程沒辦法正常結束（A 一直是 `ChildProcess`，IPC 也開著）。沒另外驗證這個推測，也沒另修。

### 相關通過案例（R-G003）

| 案例 | 判定 | 依據 |
|---|---|---|
| T0578 hold / 放行 / BAT 重開後「保留」「重新開始」 | 不變 | BAT 重開時 `PtyManager` 沒連著 → `releaseServerForFreshStart` 回 null；`pendingRecovery.serverPid` = pid 檔，等待條件和原本相同。e2e t0578 2 / 2 |
| T0580 helper 派工最多等 2 s → `RECOVERY_PENDING` | 不變 | 常數、等待邏輯沒動；reload 的 hold 期間一樣最多等 2 s（probe 實測約 20 ms）。e2e t0580 PASS |
| reload 後選「保留」 | 不變（放行時間點改了） | 原本 create 直接 `SKIP (idempotent)`；現在 hold 到「保留」→ `pty:list` → 照樣 `created: false`。和 BAT 重開後的「保留」同一條路 |
| T0704 heartbeat 單調時鐘、真的當機立即 recovery、五步順序、不用 shutdown 結束舊 server | 不變 | `cutOffServer` 就是原本的第 1 步，順序不變；單元測試「釋放後真的當機仍 recovery」「沒釋放時照舊 re-fork」；`pty-manager-heartbeat-recovery.test.ts` 通過；e2e t0704 PASS |
| T0540 先殺程序樹 | 不變 | fresh-start 用 `server:shutdown`（server 自己照 T0540 結束 PTY 樹），recovery 的清理沒動 |
| T0857 hello / TCP | 不變 | TCP 釋放後 `close` 不觸發 recovery；hello / 協定沒動 |
| T0861 holder 自動接回（`decideHolderReattach`） | 不變 | 第一次載入（`reattachedLoad`）沒動；`loadedOnce` 只影響之後的載入；`holder-reattach.test.ts` 通過 |

### 異動檔案

- `electron/pty-manager.ts`：`cutOffServer`（從 `handleServerDeath` 搬出）、`releaseServerForFreshStart`
- `electron/main.ts`：`pendingRecovery.serverPid`、`isProcessAlive` / `waitForServerPidExit`、fresh-start 先 release、reload 的 `did-start-loading` hold / `did-fail-load` 放行 / re-probe 後放行
- `electron/__tests__/pty-manager-fresh-start-release.test.ts`（新）、`recovery-create-hold.test.ts`、`holder-reattach.test.ts`、`helper-capability-persist.test.ts`
- `e2e/t1006-reload-fresh-start.spec.ts`（新，由 T1005 重現腳本整理）
- `docs/agent-guide/terminal-server-recovery.md`（新節〈Recovery「重新開始」不是當機〉、唯一實作位置表）、`docs/agent-guide/recovery-create-hold.md`（一條）、`CLAUDE.md`「Recovery 提示期間的 `pty:create`」節一條（103,677 → 104,013 字元）
- 確認 `git diff 9345705e..bfa40ad2 -- electron/terminal-server/ scripts/pty-holder.cjs build/` 為空
- 主 checkout：本工單、BUG-244（改 FIXED、補〈T1006 修正〉）

### Commit

- worktree `ct/T1006`：`bfa40ad2` fix(terminal-server): fresh start after reload no longer forks two servers (T1006, BUG-244)
- 主 checkout：`e4f2237f` chore: T1006 start (IN_PROGRESS) (ct)；收尾 commit（本工單＋BUG-244），hash 見 git log。沒有 push。

### 收尾

- 每輪 e2e 結束都由 spec 清掉本實例；修正前組留下的 A（6 輪）由 spec `taskkill /T /F` 收掉。最後檢查（22:38）：命令列含本 worktree `terminal-server.js` 或 `e2e-t1006` / `e2e-t0578` / `e2e-t0704` 的程序 0 個（第一次查到 4 個，是查詢指令本身的命令列含比對字串，重查為 0）；`%APPDATA%` 下最近一小時的 `*e2e-t*` 資料夾 0 個；`%TEMP%` 下 `bat-t1006-*` 0 個。沒有碰 T1003 的程序（只看本 worktree 路徑與本實例主行程的子程序）、沒有碰使用者的安裝版 BAT。
- 修正前 / 後的 e2e 輸出放在 Worker scratchpad（暫存，不進 repo）。worktree `status --porcelain` 為空。

### 遭遇問題

- 無阻礙。程式註解一開始寫成「create 在 re-probe 之前到」，實測發現是之後，已在 commit 前改正（見修法 3）。

### 給塔台的後續建議

1. 發版前若要涵蓋 T0861，用打包版跑 `BAT_E2E_EXECUTABLE=… npx playwright test e2e/t0861-holder-reattach.spec.ts`（本單沒跑）。
2. 已知限制（已寫進 docs）：reload 的 hold 只裝在第一個視窗（re-probe 也只在那裡）；fresh-start 等 5 s 後舊 server 仍在時，照舊記 warn 並 fork 新的。

### 互動紀錄

- [22:17] 開工；yolo，沒有提問。
- [22:28] 修正前 e2e 重現 6 / 6（時間取自該輪主行程日誌），順便量到 reload 的 create 在 re-probe 後約 110 ms 才到，改正程式註解。
- [22:30] 修正後 e2e 開始（時間取自日誌），9 / 9；之後既有 e2e 6 passed / 1 skipped（t0861 需打包版）。
- [22:38] `bfa40ad2` 上 unit / build / 兩個 typecheck 全綠。
