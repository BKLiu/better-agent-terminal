---
schema_version: 1
schema_kind: bug
id: BUG-244
title: "同一主行程內 renderer reload 後 Recovery「重新開始」會 fork 兩個 Terminal Server：分頁沒反應（要 ⏻ 重啟），帶 shell 的那個 server 殘留到 BAT 結束後 30 分鐘"
status: CLOSED
severity: medium
reproducibility: "實測重現 6 / 6（T1005：reload 3 次＋改全域 shell 後 reload 3 次；對照組不 reload 3 / 3 乾淨）"
created_at: "2026-11-29T22:01:42+08:00"
updated_at: "2026-11-30T01:18:19+08:00"
closed_at: "2026-11-30T01:18:19+08:00"
closed_reason: "交付版 `v0.8.1-pre.8`：T1011 R8-B244 e2e t1006 對交付版 9 / 9 PASS（D599）"
impact:
  - terminal-server
  - recovery
links:
  discovered_in: "T1004（回報區〈遭遇問題〉2、〈給塔台的後續建議〉2）"
  related: [T1004, T0578, T0704, T0540]
---
# BUG-244 — reload 後「重新開始」fork 兩個 Terminal Server

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（T1005 重新核定：「重新開始」後分頁沒反應、程序殘留；只在同一主行程內 reload（View → Reload）後選「重新開始」） |
| 可重現 | ✅ T1005 6 / 6 |
| **狀態** | 🚫 CLOSED（交付版 `v0.8.1-pre.8`：T1011 R8-B244 e2e t1006 對交付版 9 / 9 PASS（D599）） |
| 回報者 | T1004 Worker（2026-11-29） |
| 影響版本 | 待查 |

## 現象（觀察）

- T1004 的重現腳本在同一個隔離實例內：改 Settings 全域 shell → reload renderer → Recovery 提示（有存活 PTY）→ 選「重新開始」→ 繼續。收尾時第一輪 Terminal Server（該 worktree 的 `dist-electron/terminal-server.js`）和它的 8 個 shell 還在；`closeIsolated`（`app.close()` 20 s 未完成 → 強制結束 Electron）之後仍在，佔住暫存工作區資料夾（`EPERM`），最後由 Worker 以 `taskkill /T /F` 結束。teardown 回報的是最後一個 server 已結束。
- 預期（T0578）：「重新開始」→ `waitForTerminalServerExit` 後才刪檔、fork 新 server；舊 server 應已結束。

## 處置

- T1005（D584）：隔離實例以單一 reload →「重新開始」重現，檢查舊 server pid 與它的 shell。重現 → 查原因，修正另由塔台決定（改 Terminal Server 會影響 holder key → W6）；沒重現 → 附證據結案。

## T1005 查證（2026-11-29，狀態留給塔台）

**重現：6 / 6（reload 3 次＋改全域 shell 後 reload 3 次）；對照組（不 reload、正常關閉）3 / 3 乾淨。** 隔離實例（主 checkout `main` 的 source build、`--runtime=e2e-t1005-…`），每次 3 個 shell 分頁。

- 實際情形和 T1004 的推測不同：**舊 server 有結束**（收到 `server:shutdown` 後連同 3 個 shell 一起結束）。殘留的是「重新開始」時**多 fork 出來的一個 server**：每次都出現兩個新 server，一個帶著重建的 3 個 shell（樹 6 個程序：shell＋conhost），一個是 pid 檔記的、0 個 PTY。關閉實例只停掉 pid 檔那個，帶 shell 的那個連同 shell 一直留著。T1004 看到的「第一輪 server＋8 個 shell」就是這個（T1004 有 4 個分頁）。
- 原因（競態，main.ts 與 pty-manager.ts 兩條路各 fork 一次）：
  1. reload 時主行程還連著同一個 server 的 IPC，`did-finish-load` 重新探測後只設 `pendingRecovery`（`electron/main.ts:2474-2483`），沒有 `holdCreates`、也沒有讓 `PtyManager` 知道接下來會主動換掉這個 server。
  2. 「重新開始」（`electron/main.ts:5055-5080`）送 `server:shutdown`（5062）→ 舊 server 結束 → `PtyManager` 把它的 IPC `exit` 當成當機（`electron/pty-manager.ts:706-718`）→ `handleServerDeath('ipc-exit')`（2543 起）→ `reforkTerminalServer`（`electron/main.ts:762-794`，2267 接線）fork 出 server A，並在 A 上重建 3 個 PTY。
  3. 同時 fresh-start 在等 `waitForTerminalServerExit`（`electron/main.ts:507-514`，依 pid 檔判斷，`electron/terminal-server/pid-manager.ts:40-50`）：pid 檔已經是 A 的，A 活著 → 等滿 5 s 記 `fresh start: old server still running after 5000 ms`（5066-5068），接著刪掉 **A 的** pid / port / token 檔（5069-5071），`startTerminalServer()` 再 fork server B（5075，`setServerProcess` 在 744）。
  4. `setServerProcess` 不解除前一個 server 的監聽、不斷開它的 IPC（`electron/pty-manager.ts:701-724`；只有 `handleServerDeath` 走 `detachServer`，2676-2688）。A 的 IPC 一直連著，`shouldStartIdle()` 為假（`electron/terminal-server/server.ts:376-378`），BAT 開著時永遠不結束；BAT 結束後才開始 30 分鐘的閒置計時（`server.ts:56`）。結束 BAT 的「停止 Terminal Server」只停 pid 檔的 B。
- 每次的日誌順序都一樣：`reload detected 3 live PTYs` → `IPC process exited — triggering recovery` → `re-forked with pid <A>` → 3 × `server spawned PTY` → 約 5.4 s 後 `fresh start: old server still running after 5000 ms` → `started with pid <B>`。
- **使用者看得到的影響**（比原本記的大）：「重新開始」後分頁沒有反應：6 / 6 在第一個分頁輸入 `echo` 之後 5 s 內 0 字元輸出（寫入送到 B，B 沒有這些 PTY；有 shell 的是 A）。分頁要 ⏻ 重啟才能用；A 與它的 shell 佔資源、佔 cwd（T1004 刪資料夾 `EPERM`）。另觀察到 reload 組 6 / 6 `app.close()` 20 s 內沒結束（對照組 0 / 3），與殘留的 A 同時出現，原因未查。
- 不受影響：BAT 重開後的 Recovery（`PtyManager` 還沒連上舊 server，不會收到它的 `exit`；T0578 e2e 的 fresh 情境）、reload 後選「保留」（不送 shutdown）。推測（未測）：先前以 TCP 接回的 server，reload 後選「重新開始」也會經 `tcp-close` 走同一個競態。
- 建議修法（只動 `electron/main.ts`＋`electron/pty-manager.ts`，**不動 `electron/terminal-server/`**，holder key 不變、不需 W6）：
  1. fresh-start 送 shutdown 前，`PtyManager` 若連著這個 server（IPC 或 TCP），先以新方法把它標成「刻意替換」：`serverGeneration++`、停 heartbeat、`detachServer()`、關 TCP，讓它的 `exit` / `close` 不觸發 recovery；不 re-fork、不重建。
  2. `pendingRecovery` 記下 server pid，fresh-start 只等**這個 pid** 結束，不用「pid 檔裡的任何 server」判斷。
  3. reload 重新探測發現 PTY 時也 `holdCreates`（同 `main.ts:682`）：「重新開始」後 renderer 的 create 送到新 server（照目前設定開新 shell，與 BAT 重開後的「重新開始」一致）；「保留」照舊 `releaseCreatesOnReplayList`。需確認 reload 後 renderer 的 `pty:create` 是在提示之前送出（本單沒查），若是，hold 的時間點要在 `did-finish-load` 之前。
  4. 驗證：本單的重現腳本（reload / 改設定後 reload，各 3 次：只有一個新 server、分頁 echo 有輸出、關閉後 0 殘留）＋ T0578 / T0704 的既有 e2e 與 `pty-manager` 單元測試。
- 證據：每輪的結果 JSON、日誌時間線與重現腳本在 T1005 Worker 的 scratchpad（暫存，不進 repo），結果表見 T1005 回報區。

## 塔台裁示（2026-11-29 22:16）

- 已重現 → severity 改 medium、FIXING；修正 T1006 照〈T1005 查證〉建議 1～3，只動 `main.ts`＋`pty-manager.ts`（holder key 不變、不需 W6），併入 `0.8.1-pre.8`；T1005 重現腳本整理成正式 e2e（D586）。

## T1006 修正（2026-11-29，FIXED）

- commit `bfa40ad2`（分支 `ct/T1006`，未合併）。只動 `electron/main.ts`＋`electron/pty-manager.ts`，`electron/terminal-server/` 沒動（holder key 不變、不需 W6）。
- 修法：① fresh-start 送 shutdown 前呼叫 `PtyManager.releaseServerForFreshStart()`（與 recovery 共用 `cutOffServer`：generation、heartbeat、IPC / TCP 斷線；不 re-fork、不重建）；② `pendingRecovery.serverPid`，fresh-start 只等這個 pid（`waitForServerPidExit`）；③ reload 從 `did-start-loading` 起 hold `pty:create`（實測 create 在 re-probe 後約 110 ms 到，修正前都 `SKIP (idempotent)`），re-probe 沒有 PTY 才放行。
- 驗證：e2e `e2e/t1006-reload-fresh-start.spec.ts` 修正前 6 failed / 3 passed、修正後 9 / 9（只有一個 server、分頁 echo 有輸出、關閉後 0 殘留、`app.close()` 約 200 ms 結束）；既有 t0578 / t0580 / t0704 / t0738 / t0766 e2e 通過（t0861 需打包版，未跑）；unit 9883 passed、build、兩個 typecheck 全綠。細節見 T1006 回報區。
- 下一步：合併後在交付版驗證，再改 CLOSED。

## 塔台合併（2026-11-29 22:49）

- T1008 合併驗收全綠 → 使用者 U-106：A → `ct-merge/T1006` `--ff-only` 進 `main`（`8e43cba0`，D591）。待 `0.8.1-pre.8` 發佈後交付版驗證再 CLOSED。

## 塔台結案（2026-11-30 01:18）

- 交付版 `v0.8.1-pre.8`：T1011 R8-B244 e2e t1006 對交付版 9 / 9 PASS（D599）。依 R-G003「修正已進入交付版並實測」改 CLOSED。
