---
schema_version: 1
schema_kind: workorder
id: T1025
title: "查修 BUG-254：升級自動接回 PTY holder 後，畫面沒收到主行程還原的塔台宣告（先以日誌查證時序，再修）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T11:28:29+08:00"
started_at: "2026-11-30T11:29:47+08:00"
updated_at: "2026-11-30T11:39:51+08:00"
completed_at: "2026-11-30T11:39:51+08:00"
session_ids:
  - "b60d8992-367e-46f5-8c8f-056e1e1715da"
depends_on: []
related:
  - "BUG-254；BUG-230 / T0949（`TowerRolePersistence` / `decideTowerRoleRestore`、`did-finish-load` 重送，`electron/terminal-role.ts`、`electron/main.ts` `browser-window-created` 段）；T0861（升級自動接回 `reconnectKeptTerminalServer`、`terminalServerReattachedAtStartup`、第一次 `did-finish-load` 不 re-probe）；T0903 / T0906（renderer `tower-contract-store`、待辦分頁塔台選擇器）；D635"
affects_files:
  - electron/main.ts
  - electron/terminal-role.ts
  - electron/upgrade-interruption.ts
  - electron/__tests__/
  - src/stores/tower-contract-store.ts
  - src/stores/
  - src/App.tsx
  - src/components/InboxPanel.tsx
  - src/lib/inbox-model.ts
  - src/__tests__/
  - src/stores/__tests__/
  - docs/agent-guide/tower-tab-title.md
  - docs/agent-guide/upgrade-interruption.md
  - CLAUDE.md
  - _ct-workorders/T1025-fix-bug254-reattach-tower-role-renderer.md
  - _ct-workorders/BUG-254-upgrade-reattach-tower-role-not-in-renderer.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1025` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-254（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1024（研究，不改程式）同時在跑。"
  - "🔴 先查證（回報區〈時間線〉〈原因〉，再改程式）：唯讀讀使用者安裝版的日誌 `%APPDATA%/BetterAgentTerminal/Logs/debug-20261130-111259.log`（`v0.8.2-pre.1` 升級後第一次啟動）與 `bat-scripts.log`，看塔台分頁 `f32bfa46-1945-4ebe-ad66-4fa864fd2046`：`[tower-role]`（load / restored / settle / `window loaded: sent N`）、`[startup] did-finish-load`、holder 接回（`[upgrade-interruption]`、`reattach`、`reconnectKeptTerminalServer`）、`role-changed` 相關行的先後。🔴 回報區只引用必要的行（去掉權杖、家目錄真實路徑），不 commit 日誌。11:28 之後會有塔台重新宣告的行（塔台為了讓使用者驗收，派工後重新 `--set-role`），那不屬於現場。"
  - "🔴 判定原因：① 升級接回路徑中 `towerRolePersistence.settle` / 還原是否發生在第一次 `did-finish-load` 之後（當時 `roleChanges()` 為空、沒送）；② 或有送但 renderer 監聽 `terminal:role-changed` 的時機晚於送出（`App.tsx` / `tower-contract-store` 的訂閱在 React 掛載後才註冊）；③ 或其他。附證據，不推測。並說明為何 T0949 的驗收（BUG-230）沒抓到：是否只驗了 Terminal Server 存活的「保留」路徑、沒驗 holder 自動接回路徑。"
  - "🔴 修法：只補「主行程已還原的塔台宣告一定會到 renderer」。可行方向（擇一或組合，先在回報區說明選擇理由）：(a) 還原 / settle 發生時，對已載入的視窗補送 `terminal:role-changed`；(b) renderer 掛載後主動查詢目前的塔台宣告（新增唯讀本機 IPC，🔴 不進 `HELPER_CHANNEL_ROLES`，遠端視窗走既有 proxied 的話先問塔台）。🔴 不變：`--set-role` 契約與輸出、`TowerRolePersistence` 的還原條件（同 pid 才還原，⏻ / recovery / 新 PTY 不還原）、hooks 狀態不還原、宣告只來自主行程自己的存檔；Recovery「保留」路徑與 View→Reload 的既有行為。需要改這些 → 停下問塔台。"
  - "🔴 驗證：重現測試（以日誌時序做出的情境：holder 接回、還原晚於第一次 did-finish-load / 監聽晚於送出）修正前失敗、修正後通過；worktree `npm ci`；`npm run test:unit` 在 head 完整執行（附數字；已知偶發照實寫、單檔重跑）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。真 NSIS 升級只能在 W6（GitHub Windows runner）跑，🔴 不得在開發機跑安裝程式；若 W6 spec 能加一個「升級後畫面有塔台宣告」的斷言，在回報區寫建議（本單不改 `e2e/` 時說明）。"
  - "🔴 不回歸（R-G003）：T0949 / T0861 / T0903 / T0906 的既有測試逐一核對，回報區列〈相關通過案例〉；docs `tower-tab-title.md`「接回後還原宣告」與 `upgrade-interruption.md` 補說明；CLAUDE.md「塔台分頁標題」節只在規則改變時改一句（標題不改）。"
  - "🔴 BUG 單：修好 → BUG-254 改 FIXED 附 commit 與〈原因〉摘要。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1025 — 查修 BUG-254：升級接回後畫面沒有塔台宣告

## 背景

使用者安裝 `v0.8.2-pre.1`、自動重啟接回 PTY holder 後，主行程的塔台宣告有還原（`bat_whoami` `role: tower`、`towerContract: 2`），但待辦分頁顯示「沒有已宣告的塔台分頁」（BUG-254，D635）。T0949 原本規定視窗 `did-finish-load` 時重送目前的塔台。

## 範圍

- 以日誌查證時序與原因；修正讓還原的宣告一定到 renderer；測試、文件。

## 不做

- 改 `--set-role` 契約、還原條件、hooks 狀態；跑真的安裝程式；發版。

## 驗收

- [x] 回報區〈時間線〉〈原因〉（附必要日誌行）、為何 T0949 驗收沒抓到
- [x] 重現測試修正前失敗、修正後通過
- [x] unit / build / 兩個 typecheck；〈相關通過案例〉；docs
- [x] BUG-254 狀態

---

## 回報區

### 完成狀態

- **狀態**：DONE（查證＋修正＋測試＋docs；真的 NSIS 升級接回由使用者實機 / W6 驗收）
- **session_id**：b60d8992-367e-46f5-8c8f-056e1e1715da
- **branch**：`ct/T1025`
- **base_sha**：`c702ad459d241715f38078de93ddd90811d15980`
- **validated_sha**：`2eebb0bf677a386cbca568b83a87129566b65f2f`
- **head_sha**：`2eebb0bf677a386cbca568b83a87129566b65f2f`（validated = head）

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`electron/main.ts` 等皆存在（資訊性）。C-2：工單沒有 `branch` 欄位。
- `CT_HOME` 已設定，`CT_WORKTREE_BRANCH` = `ct/T1025`；`BAT_WORKSPACE_ID` 已設定（僅記錄）；`BAT_REMOTE_TOKEN` 已設定。`CT_MODE=yolo`、`CT_INTERACTIVE=0`。
- worktree 依賴：`npm ci` exit 0（Electron binary 由 vitest globalSetup 第一次補下載，T0898）。

### 時間線（`debug-20261130-111259.log`，UTC；本機 = +8 h）

只引用必要的行（路徑、權杖已略）：

```
03:12:59.663 [startup] Debug logging started. PID=44972
03:13:00.044 [startup] app.whenReady fired …
03:13:00.095 [tower-role] loaded 4 entries from tower-roles.json — pending the Terminal Server's PTY list
03:13:00.108 [terminal-server] 5 live PTYs on the PTY holder the installer kept — reconnecting without the Recovery prompt
03:13:00.110 [terminal-server] PTY holder reattach — connected to port …
03:13:00.114 [tower-role] restored: terminal=f32bfa46 role=tower mode=on contract=2 (Terminal Server PTY list)
03:13:00.115–.117 [tower-role] restored: terminal=1eb834d7 / 087d0648 / 41c31687 … contract=2
03:13:00.120 [upgrade-interruption] reattached: previous=0.8.1-pre.9 current=0.8.2-pre.1 reattached-ptys=5 holder-version=0.8.1-pre.8
03:13:00.202 [startup] createWindow …: 50ms
03:13:00.296 [RENDERER] [startup] after render() queued: +20ms
03:13:00.297 [startup] dom-ready: +254ms from whenReady
03:13:00.304 [tower-role] window loaded: sent 4 Tower declaration(s)
03:13:00.304 [startup] did-finish-load: +261ms from whenReady
03:13:00.327 [RENDERER] [startup] App useEffect fired: +50ms from HTML
03:13:00.334 [RENDERER] [init] workspaceStore.load: 2ms / app ready (initProfile done)
```

- 還原在視窗建立前（.114，視窗 .202 才建立），當下 `role-changed` 沒有視窗收；`did-finish-load`（.304）確實重送 4 筆，但 App 的第一個 effect（兩個 `onRoleChanged` 監聽都在掛載時的 effect 註冊）在 .327 才執行，晚 23 ms，送出的事件沒有監聽者而遺失。
- 之後到 11:28 塔台重新 `--set-role` 前，日誌沒有任何塔台相關的 `role-changed` / `[set-role]` / `[tower-contract]` renderer 行；`bat-scripts.log` 在 11:12–11:28 沒有該塔台的 `--set-role`（只有之後的 hook / notify），符合「主行程知道、畫面不知道」。

### 原因

- **② 成立**：有送，但 renderer 監聽 `terminal:role-changed` 的時機晚於送出。`did-finish-load` 在 HTML 與 script 載完就觸發，React 的 `createRoot().render()` 只是排程（log：`after render() queued`），`useEffect` 在第一次 commit 後才跑，所以必然晚於 `did-finish-load`。另外標題那個監聽要在 `workspaceStore` 找得到分頁才套用，而 store 在 .334 才載入，就算監聽趕上也套不到標題。
- **① 不成立**：settle / 還原（.114）早於 `did-finish-load`（.304），`roleChanges()` 不是空的（sent 4）。
- **為何 T0949 驗收沒抓到**：T0949 的〈待實機〉只寫了 Terminal Server 存活時的 Recovery「保留」路徑。那條路要等使用者在畫面上回答 Recovery 提示後才 `pty:list` → settle，renderer 早就在聽，settle 當下的 `role-changed` 正常送達；`did-finish-load` 重送只在 holder 自動接回（沒有提示、還原早於視窗）時才是唯一的送達路徑，T0949 只以主行程端的單元測試（`roleChanges()` 內容）與 source guard 驗證，假設「`did-finish-load` 時 renderer 已在聽」而沒有量測，也沒有 renderer 端的時序測試（T0949 回報區：「沒有新增 IPC，也沒有改 preload 或 renderer」）。

### 修法與選擇理由

- 選 **(b)**：renderer 在 `profileReady`（工作區載入完成；此時兩個監聽已在掛載時註冊、分頁已在 store）後呼叫 `window.electronAPI.pty.resendTowerRoles()` → 本機 `ipcMain.handle('terminal:resend-tower-roles')`，主行程把 `towerRolePersistence.roleChanges()` 以 `terminal:role-changed` 只送回該視窗，renderer 既有的監聽照常（冪等）套用。
- 不選 (a)：還原發生在任何視窗存在之前，主行程無從得知 renderer 何時開始聽，只能靠猜延遲。(b) 由 renderer 在確定就緒時要，不靠時間。
- 讓主行程「重送事件」而不是回傳清單：沿用既有兩個監聽（標題 `applyTerminalRole`、`applyTowerContract`＋P-1 / P-2 提示）的同一條套用路徑，renderer 不另寫第二份套用邏輯。
- `did-finish-load` 的重送保留不動（T0949 source guard 照舊）。
- 🔴 不變：`--set-role` 契約與輸出、`decideTowerRoleRestore` 還原條件、hooks 狀態、宣告來源（只有主行程存檔）、Recovery「保留」與 View→Reload 行為（reload 後也會多要一次，套用冪等）。新 channel 不在 `HELPER_CHANNEL_ROLES`、不在 `PROXIED_CHANNELS`（測試斷言）。

### 修改檔案（`ct/T1025` commit `572abc29`、`2eebb0bf`）

- `electron/terminal-role.ts`：`RESEND_TOWER_ROLES_CHANNEL`、`sendTowerRoleChanges`。
- `electron/main.ts`：`ipcMain.handle('terminal:resend-tower-roles')`（`did-finish-load` 重送旁邊；以字面值註冊，BUG-095 guard 只掃字面值），日誌 `[tower-role] window ready: sent N Tower declaration(s)`。
- `electron/preload.ts`、`src/types/electron.d.ts`：`pty.resendTowerRoles()`。
- `src/stores/tower-role-resync.ts`（新）：`resyncTowerRoles`（沒有 API / 失敗 / logger 丟例外都不丟例外）。
- `src/App.tsx`：`profileReady` 後呼叫一次。
- 測試：`electron/__tests__/tower-role-restore.test.ts`（新增 2 個 describe、5 個 case）、`src/stores/__tests__/tower-role-resync.test.ts`（新，3 個 case）。
- docs：`docs/agent-guide/tower-tab-title.md`「接回後還原宣告」加「視窗就緒後再要一次」、日誌與驗證；`docs/agent-guide/upgrade-interruption.md` 接回段加一點；`CLAUDE.md`「塔台分頁標題」節的 T0949 那句補一個子句（標題不改）。

### 驗證

- **重現測試**（`tower-role-restore.test.ts`「a window ready after the resend still gets the restored Tower (T1025 / BUG-254)」）：兩個 PtyManager 代表升級前後的主行程，holder 清單接回還原 → `did-finish-load` 重送時還沒有監聽（假 IPC bus 和 Electron 一樣丟掉沒人聽的事件）→ 掛載監聽後 `getTowerContract` 為 `null`（BUG-254 現象）→ 就緒後 `resyncTowerRoles` → `{ towerContract: 2, status: 'match' }`。
  - 修正前：把 5 個修正檔暫時換成 base（`git show <base>:<path>` 寫回、`tower-role-resync.ts` 暫移，事後搬回，未用 checkout / restore / stash）跑同一檔：**4 failed | 17 passed**（新加的時序重現、`sendTowerRoleChanges`、主行程接線、App 接線失敗；「只在本機」那個在 base 本來就成立）。
  - 修正後：兩檔 23 passed；加上 BUG-095 guard 共 3 檔 29 passed（`2eebb0bf`）。
- `npm run typecheck` = 0；`npm run typecheck:electron` = 0（第一次有一個測試檔型別錯誤，修好後 0）。
- `npm run test:unit`：
  - 第一次（head `572abc29`）：1 failed | 10070 passed | 47 skipped（10118）。失敗的是 `electron/remote/__tests__/proxied-channels-binding.test.ts`「every preload ipcRenderer.invoke channel has an IPC binding」：本單的 `ipcMain.handle(RESEND_TOWER_ROLES_CHANNEL, …)` 用常數，guard 只認字面值 → 真的問題（非偶發）。`2eebb0bf` 改成 `ipcMain.handle('terminal:resend-tower-roles', …)`，本單 source guard 同步。
  - 第二次（head `2eebb0bf`）：**568 files passed | 3 skipped；10076 passed | 42 skipped（10118）**，exit 0，Duration 59.45 s。
- `npx vite build`（head `2eebb0bf`）：exit 0。
- 兩個 typecheck 在 `2eebb0bf` 再跑一次：皆 0。
- 真的 NSIS 升級未跑（工單禁止在開發機跑）。**W6 建議**：`e2e/t0862-windows-upgrade-acceptance.spec.ts` 在「升級後接回」那一步之前，先在舊版的一個分頁以 helper `--set-role tower --bat-contract 2` 宣告；升級接回後斷言 renderer 有宣告（例：該分頁縮圖不再是預設標題 / `tower-contract` 的 `[tower-contract] id=… status=match` renderer 日誌行，或主行程日誌 `[tower-role] window ready: sent 1`）。本單不改 `e2e/`（不在 `affects_files`）。

### 相關通過案例

| 案例（既有測試） | 判定 |
|---|---|
| T0949 `electron/__tests__/tower-role-restore.test.ts`（還原條件、存檔、`roleChanges`、`did-finish-load` source guard） | 原 17 個 case 不動、全部通過；`did-finish-load` 程式未改 |
| T0861 `electron/__tests__/holder-reattach.test.ts`、`recovery-create-hold.test.ts`、`upgrade-interruption.test.ts`、`src/components/__tests__/upgrade-interruption.test.tsx` | 未改接回 / hold / 第一次 `did-finish-load` 不 re-probe；完整 unit 內通過 |
| T0903 `src/components/__tests__/tower-contract-badge.test.tsx`、`src/stores/__tests__/workspace-store.towerRole.test.ts` | 套用路徑沒改，只多一次冪等重送；完整 unit 內通過 |
| T0906 / W5 inbox 系列（`inbox-panel.test.tsx`、`inbox-w5.test.tsx`、`inbox-model*.test.ts` 等） | 判定邏輯未改；完整 unit 內通過 |

沒有案例的預期結果被改變。

### 偏差

- `electron/preload.ts`、`src/types/electron.d.ts` 不在 `affects_files`：方向 (b)「新增唯讀本機 IPC」一定要在 preload 開出呼叫與型別，各只加一個方法，沒有其他改動。renderer 邏輯放 `src/stores/`（在範圍內）而非 `src/lib/`。
- 測試追加用了一次單引號 heredoc（約 4 KB，未含反斜線）；其餘長內容用 Write / Edit。

### 遭遇問題

- 無阻斷問題。

### 互動紀錄

- [11:29] 開工；yolo、無待決問題，未向塔台提問。
- [11:37] 完整 unit 第一次抓到 BUG-095 guard 失敗（本單造成）→ 改用字面值並 commit `2eebb0bf`，重跑全綠。
- 三個塔台補充檢查節點（驗證前、產品 commit 前、寫回報前）皆沒有新段落。

### BUG 單

- BUG-254 → ✅ FIXED（附 commit 與〈原因〉〈修正〉摘要）；`_bug-tracker.md` 由塔台更新。

### 後續建議

- W6 spec 加「升級後畫面有塔台宣告」斷言（見〈驗證〉）。
- T0949 的〈待實機〉只涵蓋 Recovery「保留」；BUG-254 的實機驗收請走升級接回路徑（安裝新版、自動重啟、待辦分頁看得到塔台，日誌有 `[tower-role] window ready: sent N`）。

