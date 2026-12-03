---
schema_version: 1
schema_kind: workorder
id: T1043
title: "研究：PLAN-072 Windows 關機後被中斷的 agent 分頁怎麼恢復（Electron 45 關機事件、寫結束紀錄 vs 孤兒清理列出、wsl-keepalive 關機結束碼），提出拆單"
type: research
status: DONE
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-03T17:08:03+08:00"
updated_at: "2026-12-03T17:26:55+08:00"
started_at: "2026-12-03T17:10:21+08:00"
completed_at: "2026-12-03T17:26:55+08:00"
session_ids:
  - "a1ca2ffc-1d64-4046-bc1e-ec370fc7578d"
depends_on: []
related:
  - "PLAN-072；T1042〈調查結論〉3 與〈改善計畫〉1＋4；U-126：A（D681）"
  - "CLAUDE.md「Terminal Server 存活判定與 recovery」（被中斷的 agent 分頁 T0766 / T0767）、「升級結束終端的提示與說明」（T0821 / T0823 / T0860 / T0861）、「Windows PTY holder」；`docs/agent-guide/upgrade-interruption.md`、`docs/agent-guide/terminal-server-recovery.md`、`docs/agent-guide/pty-holder.md`"
  - "程式：`electron/upgrade-interruption.ts`（`detectUpgradeInterruption`）、`electron/interrupted-agents.ts`、`electron/installer-quit-request.ts`（結束紀錄的範本）、`electron/main.ts`（孤兒清理、`[claude-session] dropped restored`）、`electron/wsl-keepalive.ts:250`"
affects_files:
  - _ct-workorders/T1043-research-windows-shutdown-interrupted-agents.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀研究：只能寫本工單檔（`git commit --only _ct-workorders/T1043-research-windows-shutdown-interrupted-agents.md`）。不改產品程式、不改 PLAN / BUG / `_ct-workorders/_*` 檔。不切分支、不 push。"
  - "🔴 絕不關機、登出、重新開機、休眠本機，也不呼叫任何會觸發這些的 API / 指令；不對使用者正在用的 BAT 視窗、Terminal Server / holder 送任何訊息或訊號，不結束、不附加 debugger。實驗只能用自己啟動的拋棄式程序（例：repo 內 `node_modules/electron` 起一個最小的 Electron 腳本、自己建立的隱藏視窗），對**自己的視窗**送 `WM_QUERYENDSESSION` / `WM_ENDSESSION`（例 PowerShell P/Invoke `SendMessage`），實驗完結束程序並刪掉暫存檔（放 session scratchpad，不放 repo）。"
  - "🔴 隱私（公開 repo，D176）：回報區不得貼權杖、env 值、PTY 輸出、對話內容、完整 session id（只寫前 8 碼）、家目錄（寫 `<使用者資料夾>`）、客戶 / 專案真名。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1043 — 研究：Windows 關機後被中斷的 agent 分頁怎麼恢復

## 研究目標

T1042 發現使用者每晚關機時 BAT 沒有走 quit，PTY holder 與 shell 被系統結束；下次啟動同版本只做孤兒清理，claude session id 被丟掉、也不列進「被中斷的 agent 分頁」。要決定怎麼修，並拆成實作單。

要回答：

1. **Electron 45（Windows）關機時拿得到什麼**：`BrowserWindow` 的 `session-end` / `query-session-end` 事件（版本、觸發時機、要不要有可見視窗、隱藏 / 最小化 / 匣圖示時是否仍收到）、`powerMonitor` `shutdown`（是否只限 Linux / macOS）、在事件中能不能同步寫檔、大約有多少時間；BAT 的主行程、renderer 與 holder（`spawn` 的 node 程序，stdio 帶 `ipc`）各自收到什麼（例 holder 的 `CTRL_SHUTDOWN_EVENT` / `SIGHUP`）。以 Electron 官方文件＋原始碼為據，能做的話用拋棄式 Electron 腳本對自己的視窗實測（見 `memory_overrides` 第 2 條）。
2. **方向比較**（PLAN-072 的 (a) / (b) / (c)）：
   - (a) 關機事件時寫結束紀錄（比照 `writeInstallerQuitRecord`），下次啟動列進 `InterruptedAgentsStore`（新 `cause`，例 `shutdown`），可順便 flush-save；
   - (b) 不處理關機訊息：啟動時孤兒清理若有上一個行程 `claude-sessions.json` 的項目就列出（不再丟掉）——要分析它和真正當機、使用者正常結束（不該列出）怎麼區分，會不會誤列；
   - (c) `wsl-keepalive` 結束碼 `0x40010004` 的處理。
   每個方向寫：改哪些檔 / 函式、與既有不變式（T0540 先殺樹、T0578、T0704、T0861、T0766「不自動 resume、不通知塔台」）的關係、風險、測試方式（單元測試能測到哪裡、實機只能靠使用者關機驗收的部分）。
3. **使用者看到什麼**：關機後重開 BAT 時的提示（toast / 對話框）、和升級中斷的說明是否共用文字，codex / agy 分頁怎麼處理（agy 有 `agyResumeArgs`）。
4. **推薦**與**拆單建議**（每張實作單的範圍、`affects_files`、驗收、是否要 worktree 隔離、是否需要 W6 `windows-upgrade-acceptance.yml`）。

## 已知資訊

- T1042：11-25～12-02 每晚一次關機（Windows 事件 1074 / 6006）；三次關機後的啟動日誌都是 `orphan cleanup` → `[claude-session] dropped restored … (no surviving Terminal Server)`、`[helper-cap] dropped restored`，沒有 `[quit] flushed`。`git grep session-end` 0 筆。
- `detectUpgradeInterruption` 的設計：同版只有孤兒 = 當機，不觸發（CLAUDE.md「升級結束終端的提示與說明」）。

## 調查範圍

- BAT 原始碼與 docs（只讀）、Electron 45 文件與原始碼（`node_modules/electron` 型別、官方文件）、拋棄式實驗程序。

## 塔台補充（執行中 #1）

> 2026-12-03 17:19（UTC+8）塔台補記。

- **第一次派工被意外重開機中斷**（使用者回報「意外重新開機」）：17:10 派出的 Worker 在研究開始前就結束，工單只留下 `IN_PROGRESS` 標記，回報區沒有內容。本次重派從頭做即可。
- **這次重開機本身是一個樣本**（和 T1042 的每晚正常關機不同，是非預期重開）：前一個 BAT 日誌 `debug-20261202-164924.log` 最後寫入 17:15:04；重開後的 `debug-20261203-171750.log` 有 `[terminal-server] orphan PID … detected — cleaning up stale files`、`Cleaned 8 orphan PTY process(es) from registry`；同版本，沒有任何中斷提示；三個 Worker 分頁還原成空 shell，`bat_get_state` 對塔台回 `NOT_OWNER`、`agentKind` / `claudeSessionId` 為 `null`。請在〈方向比較〉(b) 一併分析：非預期重開（含藍屏 / 斷電）與正常關機、當機在下次啟動時能不能區分、是否也該列進「被中斷的 agent 分頁」；並查本次日誌（只讀）補進〈已知資訊〉的證據。
- Worker 分頁還原後塔台查不到（`NOT_OWNER`）的現象如果和 BUG-259 不同，在回報區〈遭遇問題〉寫一行即可，不在本單修。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE（研究；四個問題都有結論與拆單建議）
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 工單在 repo 內；C-3 不適用（`affects_files` 只有本工單）；C-2 無 `branch` 欄位。`BAT_WORKSPACE_ID` 已設定（值不記：本工單 `memory_overrides` 第 3 條不貼 env 值）。
- **模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；沒有向塔台提問。
- **產品變更**：無（唯讀研究）。實驗檔放在 session scratchpad，做完已刪除；實驗程序都已結束（`tasklist` 無 `electron.exe`）。
- **commit**：只 commit 本工單檔（`git commit --only`）。
- **session_id**：`a1ca2ffc`（前 8 碼；依本工單 `memory_overrides` 第 3 條，完整值只寫在 frontmatter `session_ids`）

### 互動紀錄

- [17:20] 重派開工：前一次派工 17:10 開始後被本機關機中斷，回報區空白；保留原 `started_at`，從頭做（resume，非新單）。
- [17:20] 📥 塔台補充（執行中 #1）於〈開工讀單〉讀到（屬 baseline）→ 照辦：查本次關機的日誌與 Windows 事件、(b) 加入「非預期重開 vs 正常關機 vs 當機」的區分分析、`NOT_OWNER` 與 BUG-259 的比較寫進〈遭遇問題〉。
- 三個檢查節點（驗證前、產品 commit 前、填回報前）都沒有新的 `## 塔台補充` 段落。

### 調查結論

#### 0. 補充證據：12-03 17:15 這次「意外重新開機」（只讀日誌與 Windows 事件）

| 時間（本地） | 來源 | 內容 |
|---|---|---|
| 17:15:04.250 | BAT `debug-20261202-164924.log` 最後兩行 | `[ERROR] [wsl-keepalive] holder for <distro> ended unexpectedly (exit code=1073807364 signal=null)` → `restarting holder … in 2000ms`；之後沒有任何一行（沒有 `[quit]`、2 秒後的重啟也沒執行） |
| 17:15:09 | System 1074 | `winlogon.exe` 代表 `NT AUTHORITY\SYSTEM` 啟動**電源關閉**，理由代碼 `0x500ff`（System / None；典型是按到實體電源鍵、電源鍵動作 = 關機） |
| 17:15:12 / 17:15:19 | 6006 / 13 | 事件記錄服務正常停止、OS 正常關閉 |
| 17:16:25 | 12、Kernel-Boot 27 | OS 啟動，開機類型 `0x0`（完整開機，不是快速啟動）；**沒有** 6008（非預期關機）／41（Kernel-Power） |
| 17:17:50 | BAT `debug-20261203-171750.log` | `loaded 8 entries from claude-sessions.json`、`tower-roles.json` 5 筆 → `orphan PID … detected` → `Cleaned 8 orphan PTY process(es)` → `[helper-cap] dropped restored` ×8、`[claude-session] dropped restored … (no surviving Terminal Server)` ×8、`[tower-role] not restored … (not-running; …)` ×5；沒有任何 `[upgrade-interruption]` / `[interrupted-agents]` 行（同版本） |
| 17:17:52 | 同上 | 3 個 helper Worker 分頁 `[panel-dispatch] pty:create … saved helper Worker → restricted (tower-gone)` |

結論：這次「意外重開」對 BAT 來說**與 T1042 的每晚關機完全相同**（有序關機：wsl.exe 被系統以 `0x40010004` 結束、BAT 沒有走 quit、下次同版只做孤兒清理、8 個 claude session id 被丟掉）。差別只在發起者（電源鍵 vs Explorer 的「關機」）。本機設定：快速啟動關閉（`HiberbootEnabled=0`，近 10 次開機類型都是 `0x0`）；`AutoEndTasks=1`、`HungAppTimeout=3000`、`WaitToKillAppTimeout=10000`（使用者層設定，非 Windows 預設）。

#### 1. Electron 45（Windows）關機時拿得到什麼

依據：`node_modules/electron/electron.d.ts`（45.2.1）＋拋棄式實測（repo 內 `node_modules/electron/dist/electron.exe` 起最小腳本，兩個自己的視窗：`show:false` 隱藏一個、最小化一個；PowerShell P/Invoke `SendMessageTimeout` 只對自己的 HWND 送 `WM_QUERYENDSESSION`(0x11) / `WM_ENDSESSION`(0x16, wParam=1)，送前以 `GetWindowThreadProcessId` 確認 HWND 屬於實驗 pid）。Electron 的 C++ 原始碼本機沒有，沒讀；以下行為以型別說明＋實測為準。

| 項目 | 結果 |
|---|---|
| `BrowserWindow`（`BaseWindow`）`query-session-end` | `@platform win32`。實測：**只在收到訊息的那個視窗**觸發；`event.reasons`：lParam `0` → `["shutdown"]`、`0x80000000` → `["logoff"]`、`0x1`（`ENDSESSION_CLOSEAPP`，Restart Manager）→ `["close-app"]`。`preventDefault()` 可延後關機（Windows 會顯示「此 App 正在阻止關機」，**不建議**）。不呼叫 → 回傳 TRUE（實測 result=1）。 |
| `session-end` | `@platform win32`，「觸發後無法阻止」。實測：**一次 `WM_ENDSESSION` 會依序對所有視窗觸發**（只對隱藏視窗送，最小化視窗也收到；順序 = 視窗清單順序）。隱藏（`isVisible()=false`，等同縮到匣）與最小化都會收到。 |
| handler 內同步工作 | 實測每個視窗 handler 同步忙 1.5 s＋`writeFileSync`/`renameSync` 64 KiB：兩個都完整跑完、檔案完整（`WM_ENDSESSION` 的 `SendMessage` 因此阻塞約 3.0 s）。單次 64 KiB 同步寫入 1–2 ms。 |
| handler 之後 | 最後一個 `session-end` handler 回傳後**程序立刻結束**（輪詢 20 ms 內已不在）：`setImmediate`、`fs.promises.writeFile` 都沒執行，`before-quit` / `will-quit` / `quit` / `window-all-closed` / `close` / `process 'exit'` **全都沒有觸發**。⇒ 這就是 T1042 看到「沒有 `[quit] flushed`」的原因：BAT 現在沒有 handler，Electron 收到 `WM_ENDSESSION` 就自己結束。 |
| `query-session-end` → `session-end` 之間 | 實測兩訊息間隔 500 ms 時，`query-session-end` 中排的 200 ms timer 與非同步寫檔**有執行**；但真實關機的間隔由系統決定、無保證，只能當「盡力」。 |
| `powerMonitor` `shutdown` | `@platform linux,darwin`；Windows 不觸發（實測沒有觸發）。 |
| `app` 層級 | 沒有 session-end 類事件；只能掛在視窗上（建議 `app.on('browser-window-created')` 一次掛所有視窗，含 detached）。 |
| 可用時間 | 系統等 App 回應的上限由 `HungAppTimeout`（預設 5 s）/ `WaitToKillAppTimeout` 決定，`AutoEndTasks=1` 時逾時直接結束不問。寫一份結束紀錄（ms 級）遠在範圍內；renderer flush-save（IPC 往返、每視窗最多 2 s，`QUIT_FLUSH_TIMEOUT_MS`）在 `session-end` 內**做不到**（非同步不會執行）。 |
| holder（`spawn`、`detached: true`、`windowsHide`）／Terminal Server | `detached` = `DETACHED_PROCESS`，沒有主控台 → 收不到任何主控台控制事件；又沒有頂層視窗 → 收不到 `WM_QUERYENDSESSION`。Node（libuv）在 Windows 只把 `CTRL_C`/`CTRL_BREAK`/`CTRL_CLOSE` 對應成 `SIGINT`/`SIGBREAK`/`SIGHUP`，`CTRL_LOGOFF`/`CTRL_SHUTDOWN` 不轉成 JS 訊號（Node 文件「Signal events」：Windows 只支援上述幾個）。⇒ **holder 與 shell 拿不到任何關機通知**，只會被系統結束；關機資訊只能由 BAT 主行程的視窗事件取得。 |
| renderer | 不需要；主行程記憶體已有 PTY 清單（`ptyManager.listTerminalIds()` / `getCwd`）與 claude session（`claudeSessionPersistence.entries()`），而 `claude-sessions.json` 本來就隨每次變更同步寫檔（`persist()` 是 `writeFileSync`＋`renameSync`）。 |
| wsl.exe（keep-alive） | 主控台程式，關機時被系統以 `0x40010004`（`DBG_TERMINATE_PROCESS`）結束；兩次樣本（T1042、本次）都比 BAT 結束早，且早於（或約同時）BAT 收到關機訊息的時間無法從日誌確定 → (c) 不能只靠「已收到 query-session-end」旗標判斷。 |

#### 2. 方向比較

**判斷下次啟動「上一個行程怎麼結束的」能用的訊號**（孤兒清理 = pid 檔在、server 程序不在）：

| 上次怎麼結束 | (a) 結束紀錄 | 開機時間 > 上一個 Terminal Server 啟動時間（`os.uptime()` vs `bat-pty-server.pid` 的 mtime） | 現行結果 |
|---|---|---|---|
| 有序關機／重開／登出（每晚、本次電源鍵、Windows Update 重開；含快速啟動） | ✅ 有 | 完整開機時 ✅；**快速啟動時 ✕**（核心休眠，uptime 不歸零） | 同版：無提示、丟 session |
| 非預期（斷電、藍屏、長按電源鍵） | ✕ 沒機會寫 | ✅（一定是冷開機，uptime 歸零） | 同版：無提示、丟 session |
| holder 單獨當掉／被砍，BAT 也不在、沒重開機 | ✕ | ✕ | 同版：無提示（T0821「當機」） |
| BAT 主行程當掉、holder 活著 | — | — | 不走孤兒清理：Recovery 提示（T0578）；不受影響 |
| 使用者正常離開並勾「結束 Terminal Server」 | — | — | server 正常 shutdown 刪 pid 檔 → 不走孤兒清理；不會誤列 |
| 正常離開但保留 server，之後才關機 | (a) 寫不到（BAT 不在） | ✅（完整開機） | 這時 agent 確實被關機中斷，**應該列** |

（`last-run-version.json` 只在版本改變時寫（本機 mtime 11-30），不能當「上次啟動時間」；pid 檔在 server 啟動時寫，本次樣本舊 pid 檔是 12-02 16:49 的 server，早於 12-03 17:16 開機。）

**(a) 關機事件時寫結束紀錄**
- 改哪裡：新模組（例 `electron/session-end-record.ts`，不 import electron，比照 `installer-quit-request.ts` 的 `writeInstallerQuitRecord` / `takeInstallerQuitRecord`：同步寫 temp＋rename、讀一次即刪）；`electron/main.ts` 以 `app.on('browser-window-created')` 為每個視窗掛 `session-end`（一個行程只寫一次的 guard），內容 = 版本、`at`、`reasons`、`ptys`（id / cwd）、`claudeSessions`（同 `InstallerQuitController.collect`）；只 win32。**只在 `session-end` 寫，不在 `query-session-end` 寫**（後者之後可能被取消，`WM_ENDSESSION(FALSE)`，會留下錯的紀錄）。`UpgradeInterruptionCheck` 加 `noteSessionEnd(record)`。
- 讀取規則：只在**孤兒清理**路徑採用（server 還活著 → 紀錄丟棄並記一行：例 Restart Manager `close-app` 只關了 BAT、holder 還在，shell 沒中斷，不該列）。
- 不變式：只多寫一份檔、只讀一次；孤兒清理順序（T0540）、Recovery（T0578）、server recovery（T0704）、升級接回（T0861）的程式路徑不動；不自動 resume、不通知塔台（T0766）。
- 風險：低。handler 同步 ms 級；任何例外吞掉（不能擋關機）。真實關機是否每個視窗都收到 `WM_ENDSESSION` 只能實機驗（實測證明 Electron 一收到就廣播給所有視窗）。不涵蓋斷電／藍屏。flush-save **做不到**（見 1.）。
- 測試：單元測試涵蓋寫／讀／刪、guard、只在孤兒路徑採用、server 活著時丟棄、`reasons` 對應；e2e 可在隔離實例對 BAT 自己的視窗送 `WM_ENDSESSION`（同本單實驗手法）後檢查紀錄檔與下次啟動的清單——這是真實行為的近似；**真正關機只能使用者驗收**。

**(b) 不處理關機訊息，孤兒清理時列出 claude-sessions.json 的項目**
- 單純版（凡孤兒清理就列）：會把「holder 單獨當掉、沒重開機」也列出——這仍是 agent 真的被中斷，列出只是提供一鍵 resume，不算誤報；但違反 T0821「同版只有孤兒 = 當機、不提示」的既有設計，而且提示文字無法說明原因。真正不該列的「使用者正常結束」不會走孤兒清理（見上表），不會誤列。
- 加上開機時間判斷（(b′)）：孤兒清理＋`os.uptime()` 推出的開機時間晚於舊 pid 檔 mtime ⇒「上次之後電腦重開過」⇒ 列出（`cause: 'shutdown'`）。涵蓋斷電／藍屏與完整開機的有序關機；**快速啟動開著時有序關機抓不到**（Windows 預設多半開著，本機關閉）。
- 改哪裡：`startTerminalServer` 孤兒清理在 `clearRegistry` / 刪 pid 檔**之前**取 pid 檔 mtime（`fs.statSync`，只讀）交給 `noteOrphanCleanup`；`detectUpgradeInterruption` 不改，另加判斷（例 `detectShutdownInterruption`）。不變式同 (a)；不改孤兒清理順序。
- 風險：時鐘調整（只在「pid 檔 mtime 與開機時間相差很小」時可能誤判，取數秒寬限）；`os.uptime()` 在 Windows 的實作（libuv）與快速啟動的關係須在實作單以單元測試釘住判斷函式、實機再驗。
- 測試：判斷函式純函式可完整單元測試（給 boot 時間與 mtime）；實機：斷電類無法安全模擬，只能等自然發生（日誌驗收）。

**(c) wsl-keepalive 結束碼 `0x40010004`**
- 改 `electron/wsl-keepalive.ts` `handleEnd`（約 :250）：`code === 0x40010004`（1073807364）→ 記 LOG `holder for <distro> ended by session end (0x40010004)`，**延後**重啟（例 30 s）而不是立即重試＋ERROR。延後而不是不重啟：這個碼理論上也可能出現在非關機情境（主控台被系統結束），30 s 後 BAT 還活著就照舊恢復，不會永久失去 keep-alive；真的關機時 BAT 早已被結束，排程不會執行。
- 不能只靠 (a) 的旗標：wsl.exe 的結束可能早於 BAT 收到 `WM_QUERYENDSESSION`（見 1. 最後一列）；有 (a) 時可加「已收到 query-session-end → 不重啟」作為補強。
- 不變式：T0830 的 keep-alive 開關與 `keepAliveProfileDistros` 不動；`stopAll` 不動。
- 風險：極低。測試：`wsl-keepalive` 既有測試加一案（假 child 以該碼結束 → 日誌等級與延遲）。

#### 3. 使用者看到什麼

- 現在：關機（任何原因）後重開，同版本 → **什麼都沒有**；Worker / 塔台分頁還原成空 shell（claude-cli 分頁會自己開新 claude，塔台分頁帶 `/control-tower`），claude session id 被丟掉，只能自己 `claude --resume` 挑。
- 建議：沿用 T0821 的通知管道（`terminal-server:query-upgrade-interruption` → `ServerStatusToast`、`InterruptedAgentsDialog`、縮圖 ⏸），**不共用升級文字**（升級文字寫「BAT 已升級 / 安裝程式結束了…」，用在關機會誤導）。新 notice 種類（例 `kind: 'shutdown'`）＋新 toast key，例：「Windows 關機／重新開機時結束了 N 個終端，包括其中執行中的指令與 agent；分頁已用新的 shell 重新開啟。」有 agent 時附「查看被中斷的 agent 分頁」。非預期重開（(b′) 而沒有 (a) 紀錄）可用「電腦上次沒有正常關機…」的變體，或與有序關機共用一句「電腦重新開機後…」，交塔台決定。
- `InterruptedAgent.cause` 加 `'shutdown'`；`InterruptedAgentsStore.remove` 對 `session-start` 的忽略要擴及 `shutdown`（與 `upgrade` 同理：還原的 claude-cli 分頁會自己開新 claude，那個 `session-start` 不是 resume）；renderer `interrupted-agents-store.ts:75`（全部是 `upgrade` 時的判斷）、`TerminalThumbnail.tsx:394`（tooltip）、`InterruptedAgentsDialog.tsx:104`（說明文字）都要認得新 cause。
- 各 agent：claude-cli → 既有 `--resume=<id>`（session id 來自上一個行程的 `claude-sessions.json`）；codex-cli → 既有 `codex resume` picker（沒有 id）；agy → 既有 `agyResumeArgs`（`claude-sessions.json` 的 `kind: 'antigravity'` 項目讀回成 `sessionId` 後，`buildInterruptedAgentSnapshot` 已把它轉成 `agySessionId`，T0988）。helper 派出的 Worker：`buildUpgradeInterruptedSources` 以 claude session 紀錄推成 `claude-cli`，但沒有 `workorder` / 塔台綁定（上一個行程的 env 不持久化），`launchedBy` 會是 `tab`；這與升級路徑相同，可接受（不通知塔台本來就是不變式）。

### 推薦與拆單建議

**推薦：(a)＋(b′)＋(c) 組合，(a) 為主。**
理由：(a) 抓得到所有有序結束（每晚關機、電源鍵、Windows Update、登出、快速啟動），成本只是一個同步寫檔的 handler，且證據力最強（BAT 自己記下當時的 PTY 與 session）；(b′) 只補 (a) 不可能涵蓋的斷電／藍屏，且判斷是純函式；兩者都只在孤兒清理路徑生效，不碰 Recovery / 接回 / server recovery。單純 (b)（凡孤兒就列）不推薦：改變 T0821 的當機定義、文字說不出原因。flush-save 不列入（`session-end` 內非同步不會執行，實測證明）；`query-session-end` 的 `preventDefault` 不用（會擋使用者關機）。

| # | 實作單 | 範圍 | `affects_files`（預估） | 驗收 | worktree | W6 |
|---|---|---|---|---|---|---|
| 1 | **關機結束紀錄＋列出被中斷的 agent（(a)＋(b′)）** | win32：`session-end` 同步寫 `session-end-record.json`（只寫一次、例外吞掉）；下次啟動只在孤兒清理路徑讀一次即刪；server 存活則丟棄。孤兒清理另以開機時間 vs 舊 pid 檔 mtime 判斷重開（無紀錄時）。`UpgradeInterruptionCheck` 擴充（或並列一個 `ShutdownInterruptionCheck`），notice 加 `kind`；`InterruptedAgent.cause` 加 `'shutdown'`、`remove` 的 `session-start` 規則同 `upgrade`；renderer toast / 對話框 / 縮圖 tooltip 新文字（zh-TW / zh-CN / en）。日誌只記數量與 reasons。docs：`upgrade-interruption.md` 新增一節、`terminal-server-recovery.md` 孤兒清理段落、CLAUDE.md「升級結束終端的提示與說明」加 3–5 行。 | `electron/session-end-record.ts`（新）、`electron/upgrade-interruption.ts`、`electron/interrupted-agents.ts`、`electron/main.ts`、`src/stores/interrupted-agents-store.ts`、`src/components/ServerStatusToast.tsx`、`src/components/InterruptedAgentsDialog.tsx`、`src/components/TerminalThumbnail.tsx`、`src/App.tsx`、`src/locales/{en,zh-TW,zh-CN}.json`、對應 `__tests__`、`docs/agent-guide/upgrade-interruption.md`、`docs/agent-guide/terminal-server-recovery.md`、`CLAUDE.md` | `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit`、`npx vite build`；既有 `upgrade-interruption.test.ts`（含 source guard：孤兒清理順序）不改仍通過；隔離實例 e2e：對 BAT 自己的視窗送 `WM_ENDSESSION`（本單手法）→ 紀錄檔存在 → 重開（模擬孤兒：同一實例的 holder 已被測試結束）→ toast＋清單；**實機驗收**：使用者關機一次後重開，看到 toast 與清單、claude 一鍵 resume 成功（列入待驗收清單）。 | 建議要（改 main.ts 與 renderer 多處，和 T1044 / T1045 並行時避免衝突） | 不需要（不改 NSIS、holder、quit、installer 路徑；`session-end` 不經 `before-quit`）。若實作者改到 `stopTerminalServerGracefully` / `before-quit` / `installer-quit-request.ts` 則需要 |
| 2 | **wsl-keepalive 關機結束碼（(c)）** | `0x40010004` → LOG＋延後 30 s 重啟；有 #1 時可加「已收到 query-session-end → 不重啟」。 | `electron/wsl-keepalive.ts`、`electron/__tests__/wsl-keepalive*.test.ts`、`docs/agent-guide/multi-remote-profiles.md`（keep-alive 段一行） | 單元測試；`npm run typecheck:electron` = 0；下次每週日誌清查不再出現該 ERROR | 不需要（小改） | 不需要 |

可併：#2 很小，可併進 #1（PLAN-072 的「可併入 1」），或與 T1045（日誌類小修）同批。若只想先做最便宜的：先做 #2＋#1 的 (a) 部分，(b′) 留到有斷電樣本再說。

### 遭遇問題

- **塔台查不到還原後的 Worker（`NOT_OWNER`）與 BUG-259 不同**：BUG-259 是 holder **接回**（PTY 存活）後 `agentPreset` / `workorder` 沒還原；本次是關機後 PTY 全部重建，3 個 helper Worker 依 T1010（BUG-246）規則 `rebuiltWorkerCreateOptions` → `restricted (tower-gone)`（存的塔台在重建當下尚未重新 `--set-role`，`tower-roles.json` 也因 pid 不同而 `not restored`），沒有 `BAT_TOWER_TERMINAL_ID` → 塔台查詢 `NOT_OWNER` 是設計結果；`agentKind` / `claudeSessionId` 為 `null` 是因為分頁只是空 shell（沒有 agent 在跑）。不在本單修；若希望塔台重新宣告後自動再綁重建的 Worker，屬 T1010 的延伸需求，交塔台判斷。
- Electron C++ 原始碼本機沒有，`session-end` 後程序立刻結束的機制沒有讀原始碼確認，只有實測（4 輪一致）；真實關機時 Windows 是否對隱藏視窗送 `WM_ENDSESSION` 未在真實關機驗證（Electron 會把收到的一次廣播給所有視窗，所以只要任一 BAT 視窗收到即可）。
- 本工單 `memory_overrides` 第 3 條（回報區只寫 session id 前 8 碼）與 ct-exec〈Session id〉的鏡像行（寫完整值）不同：回報區依工單只寫前 8 碼，完整值只在 frontmatter。
