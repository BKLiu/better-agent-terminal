---
schema_version: 1
schema_kind: workorder
id: T1005
title: "BUG-244 重現與查因：同一個主行程內 renderer reload →  Recovery「重新開始」後，舊 Terminal Server 與它的 shell 是否結束（只查不修）"
type: research
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-29T22:01:42+08:00"
updated_at: "2026-11-29T22:14:14+08:00"
started_at: "2026-11-29T22:03:05+08:00"
completed_at: "2026-11-29T22:14:14+08:00"
session_ids:
  - "1d3ad690-fdca-46ec-9a22-7cad19dcb889"
target_version: "查證結果決定是否併入 `0.8.1-pre.8`（D584）"
depends_on: []
related:
  - "BUG-244（T1004〈遭遇問題〉2）；T0578（Recovery「重新開始」：`waitForTerminalServerExit` 後才刪檔、fork 新 server）；T0704（recovery、`endReplacedServer`）；T0540（程序樹先殺）；T0861（接回）"
affects_files:
  - _ct-workorders/T1005-repro-bug244-recovery-restart-old-server.md
  - _ct-workorders/BUG-244-recovery-restart-after-reload-leaves-old-server.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 研究單：**不改產品程式**、不 commit 產品檔。重現腳本放 scratchpad；主 checkout 只寫本工單檔與 BUG-244（`git add` 明確路徑、`git commit --only`）。不 push、不建 tag、不觸發 workflow。與並行的 T1003（worktree `ct/T1003`，面板派工的 agy 分頁）不衝突；🔴 不碰 T1003 的程序（查程序時以本單實例的 pid / userData 篩選）。"
  - "🔴 隔離實例：source build（主 checkout 目前的 `main`，`npx vite build`）或 `v0.8.1-pre.7` 交付版 zip，`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime。從 Git Bash 啟動驅動時先 `unset ORIGINAL_PATH`。可參考 T1004 的重現腳本做法（`launchIsolated`、Recovery 提示選「重新開始」）。"
  - "🔴 重現步驟：開 2～3 個 shell 分頁 → 記下 Terminal Server pid 與 shell pid（主行程日誌 `server spawned PTY`、`Win32_Process`）→ reload renderer（不改任何設定；另做一輪「改全域 shell 後 reload」比照 T1004）→ Recovery 選「重新開始」→ 等 10 s → 檢查舊 server pid 與舊 shell 是否還在、新 server pid、pid / port / registry 檔。各跑至少 3 次。再測對照組：不 reload、直接正常關閉實例，舊 server 是否結束。收尾一律確認本單實例的程序全部結束（殘留時記錄後以 `taskkill /T /F` 結束）、runtime userData 刪除。"
  - "🔴 重現 → 查原因（附 `檔:行`，看 `main.ts` Recovery「重新開始」路徑、`waitForTerminalServerExit`、renderer reload 時 `did-finish-load` re-probe、`PtyManager` 連線）並寫建議修法，註明會不會改到 `electron/terminal-server/`（holder key → W6）；🔴 不實作。沒重現 → 附證據，建議塔台結案；並說明 T1004 的殘留可能來自哪裡（例如 e2e `closeIsolated` 強制結束 Electron）。"
  - "🔴 BUG 單：在 BUG-244 文末加〈T1005 查證〉，狀態留給塔台。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git / 指令：禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；長內容用 Write / Edit（R-G005）。公開 repo（D176）：不寫帳號、email、權杖、家目錄真實路徑（寫 `<使用者資料夾>`）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1005 — BUG-244 重現與查因

## 背景

T1004 的重現腳本在同一個隔離實例內 reload renderer 後選 Recovery「重新開始」，收尾時第一輪 Terminal Server 和 8 個 shell 還在。不確定是 BAT 行為還是 e2e 收尾問題。發 `0.8.1-pre.8` 前先查清楚。

## 範圍

- 隔離實例重現（reload →「重新開始」、改設定後 reload、正常關閉對照）；重現就查原因並寫建議修法。

## 不做

- 改產品程式、發版。

## 驗收

- [x] 各組合 × 3 次的結果表（舊 server / shell pid 是否還在）
- [x] 重現 → 原因 `檔:行`＋建議修法（是否動 Terminal Server）；沒重現 → 證據與 T1004 殘留的可能來源
- [x] BUG-244〈T1005 查證〉；本單實例程序與 userData 收尾

---

## 回報區

### 完成狀態

- **狀態**：DONE（研究單，只查不修）
- **結論**：**BUG-244 重現 6 / 6**（reload 3 次＋改全域 shell 後 reload 3 次），對照組（不 reload、正常關閉）3 / 3 乾淨。但殘留的不是舊 server：舊 server 有結束，殘留的是「重新開始」時多 fork 出來的一個新 server（帶著重建的 shell）。原因是 `main.ts` 的 fresh-start 與 `PtyManager` 的 `ipc-exit` recovery 各 fork 一次的競態。建議修法只動 `electron/main.ts`＋`electron/pty-manager.ts`，不動 `electron/terminal-server/`（holder key 不變、不需 W6）。
- **完成時間**：2026-11-29T22:14:14+08:00
- **session_id**：1d3ad690-fdca-46ec-9a22-7cad19dcb889

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`。C-1：工單在 `REPO_ROOT` 之下。C-3：`affects_files` 都在 `_ct-workorders/`，不適用。C-2：工單沒有 `branch` 欄位（目前 `main`）。
- `CT_HOME` 未設定（不是 worktree）。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE` = `yolo`。

### 做法

- 隔離實例：主 checkout `main`（`a4b3f352` 時）的 source build（`npx vite build`，exit 0），`launchIsolated('t1005-<組>-<n>')`，runtime `e2e-t1005-<組>-<n>-<時間戳>`、各自的 userData（每次啟動時 fixture 確認不是預設 runtime）。驅動由 Git Bash 啟動，先 `unset ORIGINAL_PATH`。沒有碰使用者的安裝版 BAT；查程序時只看命令列是主 checkout `dist-electron/terminal-server.js` 且父程序是本單實例主行程的 server（並行 T1003 在 worktree `.bat-worktrees/…/T1003`，路徑不同，沒有動到）。
- 每次：種 1 個工作區＋3 個 shell 分頁 → reload 讓分頁建立 PTY → 等 registry 有 3 個 PTY → 記下 server pid、shell pid、程序樹 →（改 shell 組：以 `settings.load` / `save` 把全域 shell 改成 `powershell`）→ reload → Recovery 提示出現 → 選「重新開始」→ 等 10 s → 記錄舊 server / 舊 shell 是否還在、本實例所有 Terminal Server、pid / port / token / registry 檔 → 在第一個分頁輸入 `echo T1005ECHO<n>`，等 5 s 看輸出 → `closeIsolated`（退出並停止 Terminal Server）→ 等 3 s 再查一次 → 殘留的以 `taskkill /T /F` 結束、刪 userData 與暫存工作區。對照組：建好分頁後直接 `closeIsolated`。
- 先跑 1 次 reload 確認腳本（結果同下表，不計入），再一次跑完 3 組 × 3 次（Playwright 9 passed，4.6 分鐘）。

### 結果表

| 組 / 次 | 舊 server（S1）| 舊 shell | 「重新開始」後 10 s 的 server | 分頁 echo | 關閉實例後殘留 |
|---|---|---|---|---|---|
| reload #1 | 28944 已結束 | 3 / 3 已結束 | A 6048（樹 6）＋ B 39504（pid 檔，0 PTY）| 0 字元 | A 6048＋6 個程序 |
| reload #2 | 37192 已結束 | 3 / 3 已結束 | A 7368（樹 6）＋ B 42172（pid 檔）| 0 字元 | A 7368＋6 個程序 |
| reload #3 | 28172 已結束 | 3 / 3 已結束 | A 37224（樹 6）＋ B 5444（pid 檔）| 0 字元 | A 37224＋6 個程序 |
| 改 shell 後 reload #1 | 39436 已結束 | 3 / 3 已結束 | A 17296（樹 6）＋ B 6736（pid 檔）| 0 字元 | A 17296＋6 個程序 |
| 改 shell 後 reload #2 | 37436 已結束 | 3 / 3 已結束 | A 35996（樹 6）＋ B 42240（pid 檔）| 0 字元 | A 35996＋6 個程序 |
| 改 shell 後 reload #3 | 4928 已結束 | 3 / 3 已結束 | A 38296（樹 6）＋ B 3248（pid 檔）| 0 字元 | A 38296＋6 個程序 |
| 對照（不 reload）#1 | 43660：關閉後結束 | 關閉後結束 | — | — | 無 |
| 對照 #2 | 28696：關閉後結束 | 關閉後結束 | — | — | 無 |
| 對照 #3 | 2588：關閉後結束 | 關閉後結束 | — | — | 無 |

- A = `PtyManager` recovery re-fork 的 server（帶重建的 3 個 shell，樹 6 個程序 = shell＋conhost）；B = fresh-start fork 的 server（pid 檔、registry 都是它，`ptys: []`）。兩者父程序都是本實例主行程。
- 6 / 6 reload 組 `fresh start: old server still running after 5000 ms` 警告出現，6 / 6 `app.close()` 20 s 內沒結束（fixture 強制結束 Electron）；對照組 0 / 3。關閉後 B 都結束，A 都還在。
- 日誌順序每次相同（例：reload #1）：`14:07:45.084 IPC process exited — triggering recovery` → `.092 re-forked with pid 6048` → 3 × `server spawned PTY` → `14:07:50.507 fresh start: old server still running after 5000 ms` → `started with pid 39504`。

### 原因（`檔:行`）

1. reload 後 `did-finish-load` 重新探測，只設 `pendingRecovery`（`electron/main.ts:2474-2483`），主行程仍以 IPC 連著同一個 server，沒有 `holdCreates`。
2. 「重新開始」（`electron/main.ts:5055-5080`）送 `server:shutdown`（5062）→ 舊 server 結束 → `PtyManager` 的 IPC `exit` 監聽（`electron/pty-manager.ts:706-718`）判定為當機 → `handleServerDeath('ipc-exit')`（2543 起）→ `onRequestNewServer` = `reforkTerminalServer`（`electron/main.ts:2267`、762-794）fork 出 A，並在 A 上重建 PTY（`pty-manager.ts:2616-2639` 以後）。
3. fresh-start 的 `waitForTerminalServerExit`（`electron/main.ts:507-514`）以 pid 檔判斷（`electron/terminal-server/pid-manager.ts:40-50`），pid 檔已經是 A → 等滿 5 s（5066-5068）→ 刪掉 A 的 pid / port / token 檔（5069-5071）→ `startTerminalServer()` fork B（5075；`setServerProcess` 在 744）。
4. `setServerProcess`（`electron/pty-manager.ts:701-724`）不解除前一個 server 的監聽、不斷開 IPC（只有 `handleServerDeath` 走 `detachServer`，2676-2688）。A 的 IPC 一直連著，`shouldStartIdle()` 為假（`electron/terminal-server/server.ts:376-378`），BAT 開著時不會結束；BAT 結束後才開始 30 分鐘閒置計時（`server.ts:56`）。退出時的「停止 Terminal Server」只停 pid 檔的 B。
5. 分頁沒反應：`PtyManager` 的 server 換成 B，寫入送到 B，但 PTY 在 A。

不受影響：BAT 重開後的 Recovery「重新開始」（`PtyManager` 還沒連上舊 server，收不到它的 `exit`；T0578 e2e 的 fresh 情境）、reload 後選「保留」（不送 shutdown，`main.ts:5032-5036`）。推測（未測）：先前以 TCP 接回的 server，reload 後選「重新開始」會經 `tcp-close` 走同一個競態。

### 建議修法（不實作）

只動 `electron/main.ts` 與 `electron/pty-manager.ts`；**不動 `electron/terminal-server/`**（`dist-electron/terminal-server.js` 不含 `PtyManager`，holder key 的檔案清單在 `scripts/pty-holder.cjs` 不變），不需 W6。

1. `PtyManager` 新增「刻意替換」方法（例 `releaseServerForFreshStart()`）：`serverGeneration++`、停 heartbeat、`detachServer()`、關 TCP、清掉該 server 的 PTY 紀錄（與 `handleServerDeath` 前半相同的清理，但不 re-fork、不重建）。fresh-start 在送 shutdown 前呼叫（只在 `PtyManager` 連著這個 server 時）。
2. `pendingRecovery` 記下 server pid；fresh-start 只等**這個 pid** 結束（取代「pid 檔裡的任何 server」）。
3. reload 重新探測發現 PTY 時也 `holdCreates`（同 `main.ts:682`），「重新開始」後 renderer 的 create 送到新 server（照目前設定開新 shell，與 BAT 重開後一致）；「保留」照舊 `releaseCreatesOnReplayList`。需確認 reload 後 renderer 的 `pty:create` 送出時間點（本單沒查），hold 要在它之前。
4. 驗證：本單重現腳本 6 次（只有一個新 server、分頁 echo 有輸出、關閉後 0 殘留）＋ T0578 / T0704 / T0861 既有 e2e 與 `pty-manager` 單元測試。

### 對 T1004 殘留的說明

T1004 看到的「第一輪 server＋8 個 shell」= 本單的 A（T1004 有 4 個分頁 → 4 shell＋4 conhost）。不是 e2e 收尾造成；`closeIsolated` 強制結束 Electron 是同時出現的現象（reload 組 6 / 6、對照組 0 / 3），原因本單沒查。

### 收尾

- 每次的殘留 A 與它的 6 個程序都由腳本 `taskkill /T /F` 結束。最後檢查（22:13）：命令列含主 checkout `dist-electron/terminal-server.js` 的程序 0 個、命令列含 `e2e-t1005` 的程序 0 個、`%APPDATA%` 下 `*e2e-t1005*` 資料夾 0 個、`%TEMP%` 下 `bat-t1005-*` 0 個。
- 重現腳本、設定檔、每輪結果 JSON、截圖、執行日誌都在 Worker scratchpad（暫存，重開機可能清除）：`<使用者資料夾>\AppData\Local\Temp\claude\<…>\scratchpad\`（`t1005-repro.spec.ts`、`t1005.config.js`、`t1005-out\`、`t1005-run.log`）。腳本執行時放在 `e2e-results/t1005/`（gitignore），跑完已移到 scratchpad、repo 內已刪。

### 異動檔案

- `_ct-workorders/T1005-repro-bug244-recovery-restart-old-server.md`（本工單）
- `_ct-workorders/BUG-244-recovery-restart-after-reload-leaves-old-server.md`（文末〈T1005 查證〉、`updated_at`；狀態未改，留給塔台）
- 產品程式：無。`dist-electron/` 重新 build 過（gitignore，不進 repo）。

### Commit

- `a4b3f352` chore: T1005 start (IN_PROGRESS) (ct)
- 收尾 commit：本工單＋BUG-244（`git commit --only`），hash 見 git log。沒有 push。

### 遭遇問題

- 無阻礙。`app.close()` 在 reload 組 20 s 內沒結束（fixture 強制結束 Electron），與殘留的 A 同時出現，本單沒查原因。

### 給塔台的後續建議

1. BUG-244 已確認，建議改 OPEN（已重現）並重新核定 severity：「重新開始」後分頁沒反應（要 ⏻ 重啟），舊 shell 數量的程序殘留到 BAT 結束後 30 分鐘；只發生在同一個主行程內 reload 後選「重新開始」（一般使用者少見，但 View → Reload 會走到）。
2. 修正工單照〈建議修法〉，只動 `main.ts`＋`pty-manager.ts`；是否併入 `0.8.1-pre.8` 由塔台決定。
3. 可把本單重現腳本整理成正式 e2e（`e2e/t####-reload-fresh-start.spec.ts`）。

### 互動紀錄

- [22:03] 開工；yolo，無提問。
- [22:06] 第 1 次試跑即重現，加入分頁 echo 檢查後跑 3 組 × 3 次。

### 相關通過案例判定

- 不適用（研究單，未改程式）。
