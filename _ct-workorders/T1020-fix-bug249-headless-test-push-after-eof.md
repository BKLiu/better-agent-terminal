---
schema_version: 1
schema_kind: workorder
id: T1020
title: "修 BUG-249：完整平行 `test:unit` 偶發 `ERR_STREAM_PUSH_AFTER_EOF`（headless 測試）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T09:03:39+08:00"
updated_at: "2026-11-30T10:02:56+08:00"
completed_at: "2026-11-30T10:02:56+08:00"
started_at: "2026-11-30T09:06:39+08:00"
session_ids:
  - "790d6b52-ee71-4275-8485-b89b1dff23f2"
depends_on: []
related:
  - "BUG-249；T1018 回報區〈驗收〉（`headless-helper-capability.test.ts` 最後一個測試）；T1015 回報區〈遭遇問題〉（`headless-orphan-pty.test.ts`）；T0986 回報區〈後續建議〉3；BUG-195 / T0786、BUG-199 / T0793（以前的測試逾時修法）；D618"
affects_files:
  - electron/remote/__tests__/
  - electron/__tests__/helpers/
  - electron/remote/
  - scripts/bat-server.mjs
  - vitest.setup.ts
  - electron/terminal-server/process-tree.ts
  - electron/__tests__/
  - docs/agent-guide/pty-process-tree.md
  - _ct-workorders/T1020-fix-bug249-headless-test-push-after-eof.md
  - _ct-workorders/BUG-249-headless-tests-stream-push-after-eof.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1020` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-249（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。"
  - "🔴 先找原因：找出是哪個 stream 在 EOF 後被 `push`（測試裡起的 bat-server / headless server 子程序 stdout / stderr、socket、helper 程序的 pipe），寫進回報區〈原因〉並附證據（例：加暫時的 `process.on('uncaughtException')` 堆疊、`NODE_DEBUG=stream`、反覆跑完整套件或只跑 `electron/remote/__tests__/` 平行數次）。🔴 暫時診斷碼不得 commit。"
  - "🔴 修法：優先改測試的收尾（等子程序 / socket 真的關閉再結束、移除 listener、停止讀取後不再 push）；若原因在產品程式碼（`electron/remote/**` 或 `scripts/bat-server.mjs` 在 stop 之後仍 push），修產品端並說明影響。🔴 不得以吞掉錯誤、`dangerouslyIgnoreUnhandledErrors`、拉長 timeout、`retry` 或跳過測試的方式處理；不改其他測試的期望值。產品端若要改到 `affects_files` 以外的檔案，或改變 server stop / token registry 的行為 → 停下問塔台。"
  - "🔴 驗證：worktree `npm ci`；修正前先重現（附次數，例：完整套件 N 次中 M 次）；修正後同樣條件 0 次（完整 `npm run test:unit` 至少連跑 3 次全綠且沒有 unhandled error，附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。重現不了就照實回報證據與次數，BUG-249 狀態留給塔台。"
  - "🔴 不回歸（R-G003）：`headless-helper-capability.test.ts`、`headless-orphan-pty.test.ts` 與同目錄其他 headless 測試全部照舊通過；回報區列〈相關通過案例〉。"
  - "🔴 BUG 單：修好 → BUG-249 改 FIXED 並附 commit 與〈原因〉摘要（CI Test gate 綠後由塔台改 CLOSED）。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1020 — 修 BUG-249：headless 測試偶發 `ERR_STREAM_PUSH_AFTER_EOF`

## 背景

完整平行 `npm run test:unit` 已三次（T0986、T1015、T1018）出現 1 個 unhandled error `ERR_STREAM_PUSH_AFTER_EOF`，測試全過但 exit 1；單檔重跑皆通過。CI Test gate 遇到會擋發版。T1018 建議現在開單（D618）。

## 範圍

- 找出在 EOF 後被 push 的 stream；修測試收尾（必要時修產品端）；重現前後對照。

## 不做

- 吞錯誤、拉長 timeout、retry、跳過測試；其他測試；發版。

## 驗收

- [x] 回報區〈原因〉（附證據）與修正前重現次數
- [x] 修正後完整 `test:unit` 連跑 ≥ 3 次全綠、無 unhandled error；build / 兩個 typecheck 全綠；〈相關通過案例〉
- [x] BUG-249 狀態
- [x] （Q-1：A 後追加）`releaseExitedPty` 修正的確定性單元測試；shared conout / direct 兩條路都涵蓋；`electron/__tests__/shared-conout.test.ts` 通過；產品影響說明

## 塔台補充（執行中 #1）

> 2026-11-30T09:21:29+08:00。Q-1 塔台答 **A**（D622，BAT 通道答覆同內容）。本段擴充範圍；其他限制不變。

- **範圍**：`affects_files` 加 `electron/terminal-server/process-tree.ts`、`electron/__tests__/`（新單元測試）、`docs/agent-guide/pty-process-tree.md`。只改 `releaseExitedPty`：釋放時 `_outSocket` 還沒連線，讓這個 PTY 之後晚到的 READY 不再連線（只對該物件）。
- **🔴 不變**：Windows 釋放仍不呼叫 node-pty `pty.kill()`（T0983 / BUG-238）；先 `killProcessTree` 再釋放的順序（T0540）；server stop / token registry；共用 conout Worker 規則（T0887 / T0889：Worker 排空、原始位元組批次、不自動重建）；node-pty 釘版 `1.1.0`。覆寫 node-pty 內部方法要像 `shared-conout.ts` 一樣先檢查形狀，形狀不符就照舊（不丟例外）、記一行日誌。
- **驗證追加**：確定性單元測試（假 node-pty 形狀：READY 在釋放後才到 → 不連線、無 uncaught；READY 在釋放前到 → 行為不變）；`shared-conout.test.ts` 與 T0983 / T0889 相關測試照舊通過；修正後同樣壓力條件 0 個 uncaught（附數字）。worker 端 `write EPIPE` 一併說明是否也消失。
- **回報追加**：〈產品影響〉——Terminal Server 行程裡這個 uncaught 實際會造成什麼（server 結束 → recovery？還是被既有 handler 吞掉？）、direct 模式 Electron 主行程呢；以便塔台判斷 BUG-249 嚴重度。
- **發版提醒（塔台用）**：改到 Terminal Server 程式 → PTY holder key 會變，發版前跑 W6 `windows-upgrade-acceptance.yml`（同 T0983 / `v0.8.1-pre.6`）。

---

## 回報區

### 待塔台決策

#### Q-1：原因在產品端 `affects_files` 以外的檔案（`electron/terminal-server/process-tree.ts` 的 `releaseExitedPty`），要修產品還是只修測試？
- **提問時間**：2026-11-30T09:20:34+08:00
- **找到的原因**：Windows 上 PTY 在 node-pty 的 conout worker 回報 READY **之前**就被 BAT 釋放（`PtyManager.kill` → `releaseDirectPty` → `releaseExitedPty`，T0983）。順序：taskkill 後 shell 結束 → node-pty `_$onProcessExit` 對還沒連線的 `_outSocket` 掛 `data` listener（排了一個 `once('connect', _read)`）→ `releaseExitedPty` 的 `_close()` 設 `readable = false` → 1 s 後 node-pty `_cleanUpProcess` `destroy()` → 負載高時 worker 的 READY 晚到，node-pty `connectSocket` 對**已 destroy** 的 socket 呼叫 `connect()` → Node 的 `_undestroy()` 依 `readable === false` 把 `ended` / `endEmitted` 設成 true → 排好的 `_read` 開始讀，ConPTY 的第一個畫面 → `push()` → `ERR_STREAM_PUSH_AFTER_EOF` → node-pty 的 socket `error` handler 對非 EIO 錯誤 rethrow → uncaught。worker 那端同時出現 `write EPIPE`（也是 uncaught）。node-pty 自己的 `kill()` 會先等 terminal ready（`_deferNoArgs`），T0983 的釋放路徑沒有等。
- **證據**：暫時壓力測試（建立 PTY 後立即 `dispose`，在完整測試負載下 60 輪）11 個 uncaught（6 個 push-after-EOF、5 個 EPIPE）；出錯 socket 的特徵是 node-pty `_outSocket`（有 `ready_datapipe` listener、`readable=false`、出錯前沒收過任何 `data` / `end`）；最小 Node 腳本照上面順序 100% 重現同一個錯誤。自然重現：`electron/remote/__tests__/` 連跑 8 次中 1 次（同一個測試名稱、同一個堆疊）。
- **選項**：
  - A：修產品 `releaseExitedPty`：釋放時 `_outSocket` 還沒連線（`pending`），就讓這個 PTY 之後晚到的 READY 不再連線（只對這個物件把 `connectSocket` 改成 no-op）。direct 模式與 Terminal Server（共用 conout，`connectSocket` 同介面）都受益。affects_files 需加 `electron/terminal-server/process-tree.ts` 與一個新單元測試（`electron/__tests__/`，用假的 node-pty 形狀確定性重現）。行為影響：只有「建立後 conout 還沒就緒就被關掉」的 PTY，原本它的第一個畫面就不會被讀到，不丟資料；不改 server stop / token registry。
  - B：只修測試：harness 在 Windows 上 `pty:create` 成功後等該 id 第一個 `pty:output` 才回傳，測試永遠不會在 conout 就緒前關 PTY；產品端的競態保留，另開 BUG。
  - 其他
- **建議**：A。原因在產品程式（direct 模式 Electron 與 Terminal Server 都走 `releaseExitedPty`；Terminal Server 行程裡的 uncaught 會影響所有分頁），只修測試等於把產品 bug 藏起來；A 的改動小（一個條件＋一個覆寫）且有確定性測試。
- **影響**：A 擴大 `affects_files`（2 個檔）並動到 CLAUDE.md「關閉分頁時的程序樹」節提到的釋放函式；B 不擴範圍。
- **是否阻擋後續步驟**：是（修法與驗證都取決於這題）。
- **塔台答覆 Q-1**：A（BAT 通道 `q-dca7d7bd-…`，09:21 答覆；範圍見〈塔台補充（執行中 #1）〉，D622）。

### 完成狀態

- **狀態**：DONE
- **session_id**：790d6b52-ee71-4275-8485-b89b1dff23f2
- **branch**：`ct/T1020`
- **base_sha**：`6a9709957feee5c0fd8dc3b16824edee4abae191`
- **validated_sha**：`535e7d5e440add3d9be332c5d84bea3c966d438b`
- **head_sha**：`535e7d5e440add3d9be332c5d84bea3c966d438b`
- **產品 commit**：`7157c671`（修正＋測試＋docs）、`535e7d5e`（補兩條轉送路徑的測試、docs 一行）
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename $CT_HOME`（`better-agent-terminal`）；C-1 工單在 `$CT_HOME/_ct-workorders/`；C-3 `affects_files` 皆存在；`CT_WORKTREE_BRANCH` = `ct/T1020`；`BAT_WORKSPACE_ID` 有設定（只記存在）。

### 原因

Windows 上 PTY 在 node-pty 1.1.0 的 conout 轉送回報 READY **之前**就被 BAT 釋放（`PtyManager.kill` → `releaseDirectPty` → `releaseExitedPty`，T0983；Terminal Server 的 `endPty` 也走同一個函式）。node-pty 只在 READY 時才連線 `_agent._outSocket`，所以順序變成：

1. taskkill / ClosePseudoConsole 後 shell 結束 → node-pty `_$onProcessExit` 對**還沒連線**的 `_outSocket` 掛 `data` listener（未連線的 socket 進入 flowing，`_read` 排了 `once('connect', …)`）。
2. `releaseExitedPty` 的 `_close()` 設 `_outSocket.readable = false`。
3. 1 s 後 node-pty `_cleanUpProcess` → `_outSocket.destroy()`。
4. 負載高時 conout Worker 啟動慢，READY 晚到 → node-pty `connectSocket` 對**已 destroy** 的 socket 呼叫 `connect()` → Node 的 `_undestroy()` 依 `readable === false` 把 `ended` / `endEmitted` 設成 true。
5. 排好的 `_read` 開始讀，ConPTY 的第一個畫面 → `push()` → `ERR_STREAM_PUSH_AFTER_EOF`（`Pipe.onStreamRead`）→ node-pty 的 socket `error` handler 對非 EIO 錯誤 rethrow → uncaught。node-pty 自己的 Worker 那端同時出現 `write EPIPE`（Worker 的 `error` 事件主行程沒有 listener，也成為 uncaught）。

node-pty 自己的 `kill()` 會先等 terminal ready（`_deferNoArgs`）才關，T0983 的釋放路徑沒有等，所以只有「建立後很快就關」的 PTY 會中。測試裡兩個被點名的檔都是這種情形：`headless-helper-capability`「server stop clears the registry」在 `pty:create` 後立刻 `dispose()`；`headless-orphan-pty` 在建立後 400 ms 回收。vitest 把錯誤記在當時執行中的測試。

**證據**

| 項目 | 結果 |
|---|---|
| 完整 `test:unit`（修正前，單獨執行） | 3 次 0 次重現（561 檔通過、3 檔跳過，10001 項通過） |
| `electron/remote/__tests__/`（修正前，與其他測試同時執行） | **8 次中 1 次**重現：`Error: stream.push() after EOF`，`readableAddChunkPushByteMode` ← `Socket.Readable.push` ← `Pipe.onStreamRead`，vitest 記在 `headless-helper-capability.test.ts`「server stop clears the registry…」（與 T0986 / T1018 相同） |
| 暫時壓力測試（建立 PTY 後立即 `dispose`，修正前） | 單獨 40 輪 ×4 次：1 次出 3 個 uncaught（2 push-after-EOF、1 EPIPE），其他 3 次 0；**同時跑完整測試當負載** 60 輪 ×2 次：11 個（6 push-after-EOF、5 EPIPE）、7 個 |
| 出錯 socket 的特徵（暫時 `net.Socket.prototype.emit` 診斷） | 6/6 都是 node-pty `_outSocket`：有 `ready_datapipe` listener、`readable=false`、`encoding=utf8`；記錄事件時間線後，出錯前**沒有任何** `data` / `end` 事件（= 從未連線過） |
| 最小 Node 腳本（照上面 1–5 的順序，真 named pipe） | 每次都重現 `socket error ERR_STREAM_PUSH_AFTER_EOF` → uncaught；只做 `readable = false` 而不 destroy、或 destroy 後不 connect，都不會出錯 |

暫時診斷碼（壓力測試檔、腳本）都放在 scratchpad 或已刪除，沒有 commit。

### 修正

`electron/terminal-server/process-tree.ts` `releaseExitedPty` 的第一步加 `blockLateConoutConnect`：

- `_outSocket` 還沒連線（沒有 `_handle`、`connecting` 為 false）→ 只把**這個 PTY 的**轉送物件（`_conoutSocketWorker`）的 `connectSocket` 改成 no-op（`Object.defineProperty` own property；類別、共用 conout Worker、其他 PTY 都不動）。之後晚到的 READY 不連線，主行程不讀、Worker 那端也不會有 client，所以 push-after-EOF 與 EPIPE 都不會發生。
- 已連線或連線中 → 不動（行為與修正前相同）。
- 形狀不符（沒有 `_outSocket`、`connecting` 不是布林、沒有 `connectSocket`）→ 其他步驟照舊、回 `released:late-connect-unguarded`（呼叫端對非 `released` 一律記一行，`pty-manager.ts` / `server.ts` 不用改）；讀取時丟例外 → `failed:late-connect`，其他步驟照做。
- 🔴 不變：仍不呼叫 node-pty `kill()`（source guard 照舊只有一個 `.kill(`）、`_close` → ClosePseudoConsole → conin → conout 的順序、T0540 先殺樹、server stop / token registry、共用 conout Worker（T0887 / T0889）、node-pty 1.1.0。
- `ExitedPtyReleaseResult` 多一種 `` `released:${string}` ``；`server.ts` / `pty-manager.ts` 只比對 `'released'` / `'skipped:shape'`，不受影響（typecheck 兩個都 0）。
- docs：`docs/agent-guide/pty-process-tree.md` 加一條「conout 還沒就緒就釋放」。

### 驗收

| 項目 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| 新單元測試 `electron/__tests__/exited-pty-release-late-conout.test.ts` | 10/10：假形狀（未連線 → 該物件 no-op、類別與其他物件不動、不呼叫 node-pty `kill()`；已連線 / 連線中 → 不動；三種形狀不符 → `released:late-connect-unguarded`；getter 丟例外 → `failed:late-connect`；非 win32 不讀）；真 socket＋本機 pipe（對照組照 node-pty 順序**必定** push-after-EOF；釋放後晚到的 READY 不連線、0 錯誤、server 沒有 client；READY 在釋放前 → 照舊讀到資料、釋放後 0 錯誤）；兩條轉送路徑：`installSharedConout` 的共用 conout（假 Worker，含對照組）與 node-pty 自己的 `ConoutConnection`＋真 Worker（READY 到了也不連線） |
| 修正後壓力測試（同樣條件：完整測試當負載、60 輪） | **3 次共 180 輪 0 個 uncaught**（修正前同條件 2 次 11、7 個）；worker 端 `write EPIPE` 也是 0（修正前 5 個） |
| `electron/remote/__tests__/` 連跑 8 次（修正後） | 8/8 全過、0 個 unhandled error（修正前 1/8） |
| 完整 `npm run test:unit` | `7157c671`：4/4 全綠；head `535e7d5e`：6 次中 5 次全綠，**最後連續 3 次全綠**（562 passed / 3 skipped 檔，10016 passed / 42 skipped），6 次都 0 個 unhandled error。第 3 次的 1 個失敗見〈遭遇問題〉（既有偶發、與本單無關） |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npx vite build` | exit 0 |

### 相關通過案例

| 案例 | 判定 |
|---|---|
| `electron/remote/__tests__/headless-helper-capability.test.ts`（30） | 照舊通過（期望值不改） |
| `electron/remote/__tests__/headless-orphan-pty.test.ts`（14） | 照舊通過 |
| `electron/remote/__tests__/` 其他 headless 測試（共 62 檔 982 項） | 8/8 次全過 |
| `electron/__tests__/exited-pty-release.test.ts`（T0983，22） | 通過；唯一的改動是 `fakeWinPty` 補上 node-pty 真實形狀的 `_outSocket`（已連線）與 `connectSocket`，所有期望值（含 `'released'`、呼叫順序、source guard）不變 |
| `electron/__tests__/shared-conout.test.ts`（T0887，23）、`shared-conout-release.test.ts`（T0889，8）、`terminal-server-kill-tree.test.ts`（T0540，25）、`pty-manager-fresh-start-release.test.ts` | 通過 |

### 產品影響

這個 uncaught 只在 Windows、PTY 建立後 conout 轉送還沒就緒（通常不到 1 s，負載高時較長）就被關掉時出現。修正前各行程的實際結果（看程式碼）：

- **Terminal Server**（預設模式）：`electron/terminal-server.ts` 有 `uncaughtException` handler，只寫一行 stderr、**不結束**，其他分頁不受影響。共用 conout Worker 已在執行時 READY 很快，要中需要 READY 比 shell 結束後 1 s 還晚，發生機率很低。（Q-1 寫的「Terminal Server 行程的 uncaught 會影響所有分頁」是錯的，以此為準。）
- **direct 模式 Electron 主行程**：`electron/main.ts` 的 handler 記 `[CRASH] uncaughtException`、不結束；Worker 端的 EPIPE 直接忽略。
- **Windows 上的 headless bat-server**（`scripts/bat-server.mjs`）：`uncaughtException` → 記錄後 stop、exit 1（T0447 設計），**所有遠端分頁跟著結束**，由 supervisor 重啟。這是三者中最嚴重的；但遠端主機多半是 WSL / Linux / macOS / Docker（非 win32 不走這條路徑），只有 SSH 到 Windows 主機才會遇到。
- **vitest**：unhandled error → exit 1（BUG-249 本身；CI Test gate 遇到會擋發版）。

### 遭遇問題

- head 第 3 次完整 `test:unit` 有 1 個失敗：`exited-pty-release.test.ts`「a process still attached to the console runs while the exited tab is open and ends on ✕」（真 node-pty＋powershell，寫入 `Start-Process ping …; exit` 後 20 s 內沒收到 `pty:exit`）。逾時發生在釋放之前，與本單改動無關。對照：head 單檔 6 次失敗 1 次；把 `process-tree.ts` 與該測試檔換回 base 版本（`git show <base>:… >`，跑完再以 `git show HEAD:… >` 還原）單檔 8 次失敗 5 次 → 既有偶發，列進後續建議。
- Q-1 用 BAT 通道問塔台，09:21 收到答覆 A。
- 本機 `npx eslint` 沒有可用設定（ESLint 9 要 `eslint.config.*`），不是本單驗收關卡，沒有跑 lint。

### 後續建議

1. 新 BUG（建議）：`exited-pty-release.test.ts` 的 Windows 真 node-pty 測試「a process still attached…」在本機偶發逾時（base 單檔 8 次 5 次失敗），會讓完整 `test:unit` exit 1。
2. CLAUDE.md「關閉分頁時的程序樹」節可加一句 T1020（`releaseExitedPty` 先擋晚到的 conout 連線），本單 `affects_files` 不含 CLAUDE.md，沒有改。
3. 發版前照塔台補充跑 W6 `windows-upgrade-acceptance.yml`（改到 Terminal Server 程式，PTY holder key 會變）。
4. node-pty 升版時：`blockLateConoutConnect` 依賴 `_agent._outSocket`（`connecting` / `_handle`）與轉送物件的 `connectSocket`；形狀不符會回 `released:late-connect-unguarded`，日誌看得到。

### 互動紀錄

- [09:06] 開工（yolo，`CT_INTERACTIVE` 已設定）
- [09:20] Q-1（提問 09:20:34）：原因在 `affects_files` 以外的 `process-tree.ts`，修產品還是只修測試 → A（塔台，BAT 通道 `q-dca7d7bd-…`，09:21 答覆）：修產品 `releaseExitedPty`，範圍見〈塔台補充（執行中 #1）〉 → Action: 實作 `blockLateConoutConnect`、新單元測試、docs
- [09:21] 📥 塔台補充（執行中 #1）於〈Q-1 答覆後〉讀到 → 依擴充後的 `affects_files` 與驗證追加項目執行；〈產品影響〉另列一節

