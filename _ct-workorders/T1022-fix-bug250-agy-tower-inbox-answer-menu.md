---
schema_version: 1
schema_kind: workorder
id: T1022
title: "BUG-250 延伸：agy 塔台從待辦分頁回答也沒關掉選單 → 查證 agy 情境（以 T1021 為基礎）並修；說明是否回歸"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T09:31:39+08:00"
updated_at: "2026-11-30T09:47:01+08:00"
completed_at: "2026-11-30T09:47:01+08:00"
started_at: "2026-11-30T09:33:17+08:00"
session_ids:
  - "45d1beef-b2e9-4d38-88d0-6580cd1074e5"
depends_on: [T1021]
related:
  - "BUG-250；T1021（`ct/T1021` `4eb07f86`：claude 塔台的「選單將開」保留 `menuPendingFor`，條件含 `closeQuestionMenu`、`isAgentTurnActive`）；T0993（agy OSC `kind=question` 開選單紀錄、T0965 / T0968 Esc 適用契約 2 agy 塔台、`agent-menu: ok`）；T0988（agy OSC 7501 狀態）；T0965 / T0968 / T0971；T0969（CT 6.4.0-pre.1 雙方驗收）、T1002 / T1011（agy 聯合驗收）；D626"
affects_files:
  - electron/notify-hold.ts
  - electron/terminal-blocked-state.ts
  - electron/pty-manager.ts
  - src/lib/codex-terminal-state.ts
  - electron/__tests__/
  - src/lib/__tests__/
  - docs/agent-guide/tower-inbox.md
  - docs/agent-guide/notify-hold.md
  - docs/agent-guide/antigravity-cli.md
  - CLAUDE.md
  - _ct-workorders/T1022-fix-bug250-agy-tower-inbox-answer-menu.md
  - _ct-workorders/BUG-250-inbox-answer-queued-menu-not-closed.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1022` 寫檔，不 rebase / push、不動 `main`。🔴 開工第一步：在 worktree `git -c core.longpaths=true merge --no-ff -m \"merge(ct): T1021 into ct/T1022 (base for agy)\" ct/T1021`（`ct/T1021` = `4eb07f866d9fda75b9b8bc41cce0b201c5b9e713`；不符就停下問塔台），本單在 T1021 之上改。主 checkout 只寫本工單檔與 BUG-250（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1020 仍在跑（`electron/terminal-server/process-tree.ts`、headless 測試），不要改它的檔。"
  - "🔴 先查證（回報區〈時間線〉〈原因〉，再改程式）：使用者回報 agy 塔台（Antigravity CLI · Tower，契約 2）從待辦分頁回答也出現同樣問題（回答沒關掉選單、卡住）。讀使用者安裝版 BAT（`0.8.1-pre.9`）今天的日誌（唯讀）`%APPDATA%/BetterAgentTerminal/Logs/` 最新的 `debug-*.log` 與 `bat-scripts.log`，找最近一次 agy 塔台分頁的 `tower-inbox:answer` 前後：OSC 7501（`app=antigravity` 的 `state` / `kind=question`）、選單紀錄、`[notify-hold]`（`sent` / `held` / `menu esc …` / `menu esc skipped … (<原因>)` / Esc 後 PTY 有沒有回應）、`agent-menu`。🔴 回報區只引用必要的行（去掉權杖、家目錄真實路徑），不 commit 日誌。回答：① 是「選單將開」空窗（同 T1021）還是選單已開時 Esc 沒送 / 送了沒用 / agy 不認 Esc；② T1021 的 `menuPendingFor` 對 agy 是否成立（`isAgentTurnActive` 對 agy 是否有回合訊號、`closeQuestionMenu` 對 agy 的選單紀錄是否有效）；③ agy 的 `ask_question` 選單對 Esc 的反應（`A1: User Skipped`）、BAT 送 Esc 後是否等得到 PTY 回應；④ 找不到 agy 的事件 → 寫明找了哪些檔與時段，用隔離實例＋假 agy（送 OSC 7501 `kind=question` / `working` / `idle` 序列）重現。"
  - "🔴 回答「為什麼回歸」（回報區〈是否回歸〉，附證據）：使用者記得這個功能之前驗收正常。逐一查 T0969（CT 6.4.0-pre.1 雙方驗收，claude 塔台）、T0970 / T0974 / T0984、T1002 / T1011（agy 聯合驗收）實際驗了哪些情境（選單已開時回答？選單將開時回答？agy 塔台？），對照 `v0.8.1-pre.5..main` 改到 `electron/notify-hold.ts` / `terminal-blocked-state.ts` / agy OSC 的 commit，判定：是程式回歸（哪個 commit）、還是當初沒驗到的情境（哪一格沒驗）、還是環境 / CT 寫法改變（例：寫 `menu_open` 後又跑工具，空窗變長）。不得推測，查不到就寫查不到。"
  - "🔴 修法：只限契約 2 agy 塔台（`agentPreset === 'antigravity-cli'`、收過 `app=antigravity` OSC）與 T1021 的「選單將開」/ T0965 / T0968 Esc 流程對 agy 的缺口。🔴 claude / codex 塔台行為、T1021 對 claude 的行為、`menuEscDecision`、`checkInboxAnswer`、`NOTIFY_HOLD_*` 常數、Worker 通知與 `permission` / `elicitation` / `input` 規則不改；不從輸出內容猜選單；不寫 PTY 以外的動作。需要改既有規則（例：agy 沒有回合訊號要另找訊號、Esc 對 agy 無效要改成別的按鍵）→ 停下問塔台，附方案與取捨。"
  - "🔴 驗證：重現測試修正前失敗、修正後通過；worktree `npm ci`；`npm run test:unit` 在 head 完整執行（附數字；負載偶發逾時照實寫、單檔重跑附結果）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者的安裝版 BAT 與 userData、不跑真 agy 模型；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）以假 agy 走一次：塔台宣告 → `menu_open` → 選單將開時回答 → OSC `kind=question` → BAT 代按 Esc → 回答送達。"
  - "🔴 不回歸（R-G003）：T1021 新測試 20 個、T0965 / T0968 / T0971 / T0993 / T0988 的既有測試逐一核對，回報區列〈相關通過案例〉；docs（`tower-inbox.md`、`notify-hold.md`、`antigravity-cli.md`）補 agy 規則；CLAUDE.md 只在規則改變時改一句（標題不改）。"
  - "🔴 BUG 單：BUG-250 塔台已退回 FIXING（agy 情境）；修好 → FIXED 附 commit 與 agy〈原因〉摘要。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1022 — BUG-250 延伸：agy 塔台

## 背景

T1021 修了 claude 塔台「選單將開」時從待辦分頁回答的問題（`ct/T1021`，尚未合併）。使用者回報 agy 塔台也有同樣問題，並問：這個功能之前驗收正常，為何會回歸（D626）。

## 範圍

- 以日誌查證 agy 情境的時間線與原因；回答是否回歸（附證據）；在 T1021 之上補 agy 的缺口；測試、隔離實例、文件。

## 不做

- 改 claude / codex 塔台行為、CT 行為、Worker 通知規則；發版。

## 驗收

- [x] 回報區〈時間線〉〈原因〉〈是否回歸〉（附證據）
- [x] 重現測試修正前失敗、修正後通過；隔離實例假 agy 走一次
- [x] unit / build / 兩個 typecheck；〈相關通過案例〉；docs
- [x] BUG-250 狀態

---

## 回報區

### 完成狀態

- **狀態**：DONE（agy 由 T1021 的同一段程式涵蓋，不需 agy 專屬程式；本單補 agy 重現測試、隔離實例驗證、文件）
- **開始**：2026-11-30T09:33:17+08:00；**完成**：2026-11-30T09:47:01+08:00
- **session_id**：45d1beef-b2e9-4d38-88d0-6580cd1074e5
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`、`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/`；C-3 `affects_files` 的目錄都存在；C-2 無 `branch` 欄位。`CT_HOME` 已設、`CT_WORKTREE_BRANCH` = `ct/T1022`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）。
- **開工合併**：`ct/T1021` = `4eb07f866d9fda75b9b8bc41cce0b201c5b9e713`（與工單一致）→ `git -c core.longpaths=true merge --no-ff` → `62fecc49`。

### 時間線（使用者安裝版 `0.8.1-pre.9`，2026-11-30，+08:00；唯讀讀取，日誌未 commit）

查了 `%APPDATA%/BetterAgentTerminal/Logs/` 的 `debug-20261130-083022.log`（最新）、`debug-20261130-065323.log`、`debug-20261129-133649.log`。agy 塔台分頁 `408eb4b1…`（`set-role … contract=2 ptyAgent=antigravity-cli`、`agent-menu=ok`）的待辦分頁回答只出現在 `debug-20261130-065323.log`（最新那份沒有 agy 的 `tower-inbox:answer`）。BMad-Guide `_tower-state.md` 的 `27a6cdd`（07:42:23 commit）可看到 CT 寫的值。

| 時間 | 事件（日誌原文節錄） |
|---|---|
| 07:39:03.019 | `[codex-state] … → working`、`[turn] … → started (osc working)`（Worker T0603 完成通知觸發的回合） |
| 07:39:44 | CT 寫 `awaiting_user` U-28（`created_at` 07:39:44）＋ `menu_open: ids ["U-28"], opened_at "2026-11-30T07:39:44+08:00"` |
| 07:41:32.117 | `[tower-inbox] answer menu … menu_open=U-28` → `[notify-hold] answer … (sending)` → `sent … reason=none part=text len=6` → 07:41:32.369 `part=enter` |
| 07:41:50.936 | 同一回合：塔台 `--close-worker` T0603（`scheduled delayMs=10000`，07:42:00 關閉） |
| 07:42:23 | 塔台 commit `_tower-state.md`（`27a6cdd`） |
| 07:42:39.220 | `[codex-state] … → blocked`、`[blocked] … → blocked reason=question (osc)`（agy `ask_question`；距 `opened_at` 175 s） |
| 07:42:49.139 | 使用者再從待辦分頁回答 → `held … reason=question` → `menu esc … holdId=h-3 (question)` |
| 07:42:49.211 | `[codex-state] … → working`、`question menu closed (osc working)` → `menu esc answered … (the menu closed)` |
| 07:42:50.224 / .485 | `sent … reason=question part=text` / `part=enter` |
| 07:42:56.261 | `[turn] … → ended (osc idle)`，07:42:56.460 又 `started (osc working)`（agy 處理排隊的輸入） |

日誌不記 PTY 內容與回答文字，07:41:32 那則在 agy 畫面上的樣子（輸入框或 `▸ … (queued)`）無法從日誌確認；T1002 T2a 實測 agy 回合中收到的文字會進它的排隊訊息（`▸ U-1：B (alt+m to send immediately)`）。

### 原因

1. **是「選單將開」空窗（同 T1021），不是 Esc 沒送 / 沒用。** 07:41:32 送出時沒有 prompt、沒有選單紀錄、沒有草稿 → T0965 / T0968 的條件都不成立，直接寫入；agy 正在工作 → 當成輸入排隊。選單 67 s 後才開。選單開著時的第二次回答（07:42:49）Esc 流程完全正常：一次 Esc、72 ms 後 agy OSC `working`、約 1 s 後送字。
2. **T1021 的 `menuPendingFor` 對 agy 成立**：
   - `isAgentTurnActive`：agy 的回合由 OSC `working` → `idle` 決定（`TerminalBlockedTracker.observeCodexState`）。11-30 兩份日誌中 agy 塔台 11 個回合全部以 `ended (osc idle)` 結束，沒有一次被 60 s 安靜備援（`no output for 60000ms`）結束；07:39:03–07:42:56 這個回合全程有效。
   - `closeQuestionMenu` / 選單紀錄：PtyManager 提供；agy 的 OSC `kind=question` 開紀錄、下一個 OSC 狀態關（T0993）。
   - `menuEscDecision(menu, 回答, 07:41:32)`：`opened_at` 07:39:44 在 [now − 5 min, now + 5 s] 內 → `esc` → 會保留；選單紀錄 07:42:39 開始時 `opened_at` 也在容差內 → `esc`（與 07:42:49 實際的 `menu esc` 一致）。
   - 結論：T1021 合併後這次時間線會在 07:41:32 保留、07:42:39 代按 Esc、之後送達。不需要 agy 專屬程式，也不需要另找訊號或換按鍵（未觸發「停下問塔台」條件）。
3. **agy 的 `ask_question` 對 Esc 的反應**：日誌 07:42:49.139 Esc → 07:42:49.211 OSC `working`（`A1: User Skipped`，T1002 T2-2 也實測過）；BAT 等得到 PTY 回應（`menu esc answered … (the menu closed)`）。
4. **agy 的空窗比 claude 長**：claude 的實例 19 s，agy 175 s（寫完 `menu_open` 後又關 Worker、commit）。空窗超過 5 分鐘（`NOTIFY_HOLD_MENU_OPENED_BEFORE_MS`）時回答會在到期時送出，之後選單開了 `menuEscDecision` = `stale`（`openedAt < record − 5 min`）不送 Esc（常數不得改，列為已知限制；CT D986 的寫入順序「寫完 `menu_open` 立刻開選單」會縮短空窗）。

### 是否回歸

**不是程式回歸，是當初沒驗到的情境，加上 CT 端寫法讓空窗變長。**

- 程式：`git log v0.8.1-pre.5..main -- electron/notify-hold.ts electron/terminal-blocked-state.ts src/lib/codex-terminal-state.ts electron/pty-manager.ts` 共 10 個 commit。改到 `notify-hold.ts` 的只有 `f9738360`（T0978，submit 的 Enter 窗）、`4d6cac65`（T0988，agy `questionFromOsc` 不送 Esc）、`8984fd4c`（T0993，拿掉 `questionFromOsc`、agy 走 T0965 / T0968 Esc）。三者都只動「已有 prompt / 選單紀錄時」的路徑；「沒有 prompt、沒有選單紀錄、沒有草稿 → 直接送」這條從 T0965 起沒變過（`2c019c10` / `bfa40ad2` / `2f156c5f` / `f44a28db` / `590e2cfd` 不碰這條路徑）。
- 驗收實際驗了什麼：
  - T0969（CT 6.4.0-pre.1 × BAT pre.4，claude 塔台）：H-2 / H-3 / H-5 / H-6 / H-14b 都是「選單開著時從待辦分頁回答」；H-4-1 / H-14a-1 是「沒有選單紀錄、`menu_open` 不存在」→ 直接送。**沒有「`menu_open` 已寫、選單還沒開」這格**（回報區〈BAT 端重點〉第 3 點也記「塔台開對齊選單前沒有寫檔」）。
  - T0970 / T0984（pre.4 / pre.6 交付版驗收）：沒有選單交接情境（grep `選單` / `menu_open` / `Esc` 無命中）。
  - T0974（CT 6.4.2 HR-1）：使用者 Esc、選單作答；回報區寫「BAT 沒有代按 Esc（本次沒有選單開著時從待辦分頁回答）」。
  - T1002 T2 / T3（agy 塔台，`results-650/T2.md`）：a3 在選單開出 10 s 後才作答（20:46:29 選單 → 20:46:39 作答）；b3 在使用者 Esc 之後作答。**沒有選單開出前作答的步驟。** T7 也是選單開著時。
  - T1011（pre.8 重跑）：只有 W4b / 面板 Worker 情境，沒有塔台選單交接。
- 環境 / CT 寫法：驗收時空窗其實也存在（T1002 a1：`opened_at` 20:45:45 → OSC `question` 20:46:29，44 s；b1：`opened_at` 20:48:39 → 選單約 20:49:19，約 40 s），但驗收驅動依 checklist 等選單出現（`[blocked] … reason=question`）才作答，所以從未落在空窗裡。實際使用時使用者看到待辦分頁的新題就作答；塔台寫完 `menu_open` 又做別的事時空窗更長（claude 實例 19 s、agy 175 s），更容易落進去。

### 修法

- 無 agy 專屬程式改動：T1021 `4eb07f86`（`menuPendingFor` / `menuPending` / `noteMenuPending` / `markMenuSeen`）合併進 `ct/T1022`（`62fecc49`）即涵蓋 agy。claude / codex 塔台行為、`menuEscDecision`、`checkInboxAnswer`、`NOTIFY_HOLD_*`、Worker 通知與 `permission` / `elicitation` / `input` 規則都沒改。
- 新增 `electron/__tests__/notify-hold-menu-pending-agy-t1022.test.ts`（7 個，真 PtyManager＋`antigravity-cli` 分頁＋agy OSC 7501 序列、每個送兩次）：報告的時間線（保留 67 s → `kind=question` → 一次 Esc → `A1: User Skipped` → 送達、提示行 `via: 'menu'`、日誌不含回答）、空窗中的 `kind=permission`、使用者在 agy 選單作答、OSC `idle` 結束回合、`opened_at` 到期、已過期時直接送、60 s 安靜備援。
- 文件：`docs/agent-guide/tower-inbox.md`「選單將開」加 agy 段（現象、已知限制、測試）；`notify-hold.md` T1021 那點加一句 agy；`antigravity-cli.md` P4「選單紀錄與 Esc 交接」加一點、〈已知限制〉加一點。CLAUDE.md 未改（規則沒變）。

### 驗證

| 項目 | 結果 |
|---|---|
| 重現測試修正前 | 把 `electron/notify-hold.ts` 暫換成 `ecf8ff0f`（T1021 前）版本：**6 failed / 1 passed**（通過的是「已過期時直接送」不變案例）；之後以 `git show HEAD:…` 還原，`git diff` 確認與 HEAD 相同 |
| 重現測試修正後 | 7 / 7 passed |
| 隔離實例（T1021 之上） | `--runtime=e2e-t1022-1796002880108`（隔離 userData，結束後刪除；`dropEnv` 含 `ORIGINAL_PATH`、`CLAUDE*`，先 `unset ORIGINAL_PATH`），假 agy（node 腳本，PATH 上的 `agy.cmd`）以「以塔台開啟 Antigravity」開啟（argv `["-i","/control-tower"]`）→ 假 agy 自己 `--set-role tower --bat-contract 2`：`bat-contract: 2`、`hooks: none (agy-plugin-missing)`、`agent-menu: ok` → OSC `working` → 寫 `menu_open`（U-1）→ 待辦分頁提示行出現 → UI 選 A 送出：`held`（`reason=menu-pending`、`menu pending …`），8 s 內沒有寫進 agy → OSC `kind=question` → `menu pending ended … (the menu opened)` → `menu esc waits (output)` → `menu esc (question)` → `menu esc answered` → `question menu closed (BAT Esc)` → OSC `working` → `sent … part=text` / `part=enter`；假 agy 收到 **1 個 Esc**、一行 `U-1：A`；日誌不含回答文字。**PASS**（22.7 s） |
| 隔離實例（T1021 前） | 同一驅動、`ecf8ff0f` 的 `notify-hold.ts` 重新 build：回答狀態 `sent`（預期 `held`）→ **FAIL**，重現原問題；之後還原並重新 build |
| `npm ci` | exit 0（`electron-winstaller` install script 被擋，預期） |
| `npm run test:unit`（HEAD `9bf71bfa`） | **565 passed / 3 skipped 檔；10043 passed / 42 skipped 測試**，exit 0，無偶發逾時 |
| `npx vite build` | exit 0（HEAD） |
| `npm run typecheck` / `typecheck:electron` | 0 / 0 |

隔離實例驅動與截圖不進 repo（`affects_files` 不含 `e2e/`）：放在 session scratchpad `t1022-e2e/`（`fake-agy.js`、`t1022-agy.spec.ts`、`playwright.config.ts`、`out/01-inbox-menu-about-to-open.png`、`02-answer-held.png`、`03-answer-sent.png`、`results.json`），scratchpad 可能被清掉；要保留時建議另開單把它納入 `e2e/`。

### 相關通過案例

逐檔核對（本單只加測試與文件、未改產品程式；全部在 HEAD 通過）：

| 測試檔 | 數量 | 結果 |
|---|---|---|
| `notify-hold-menu-pending-t1021.test.ts`（T1021 新測試） | 20 | PASS |
| `notify-hold-question-menu.test.ts`（T0965） | 28 | PASS |
| `notify-hold-menu-open-t0968.test.ts`（T0968） | 26 | PASS |
| `notify-hold-menu-hint-t0971.test.ts`（T0971） | 27 | PASS |
| `agy-tower-p4.test.ts`（T0993） | 23 | PASS |
| `agy-tab-p2.test.ts`（T0988） | 19 | PASS |
| `tower-inbox-menu-open-t0968.test.ts` / `-t0971.test.ts` | 32 / 14 | PASS |
| `inbox-menu-open-t0968.test.tsx` / `inbox-menu-hint-t0971.test.tsx` | 10 / 10 | PASS |
| `notify-hold.test.ts`、`-contract-tower`、`-contract-handlers`、`-prompt-submit`、`-single-key`、`-ask-held-full`、`notify-hold-reason-menu.test.tsx` | 34 / 35 / 7 / 38 / 31 / 1 / 12 | PASS |

合計 18 檔 374 個（含本單 7 個）。本專案沒有客戶驗收案例表，以上述既有測試為不回歸依據。

### 異動檔案

- `electron/__tests__/notify-hold-menu-pending-agy-t1022.test.ts`（新）
- `docs/agent-guide/tower-inbox.md`、`docs/agent-guide/notify-hold.md`、`docs/agent-guide/antigravity-cli.md`
- 主 checkout：本工單、`BUG-250-inbox-answer-queued-menu-not-closed.md`（FIXING → FIXED，附 agy〈原因〉摘要；`_bug-tracker.md` 由塔台更新）

### Commit 與 SHA

- branch：`ct/T1022`
- base_sha：`ecf8ff0f39a8e4e1ba1bb40d4cd348d569f42473`
- 合併 T1021：`62fecc49`
- validated_sha：`9bf71bfa7bc1f27e5ef189aca9a6f91a01d9bf3a`
- head_sha：`9bf71bfa7bc1f27e5ef189aca9a6f91a01d9bf3a`（與 validated_sha 相同）
- worktree `status --porcelain`：空

### 遭遇問題

- 無阻擋。`notify-hold.ts` 暫換舊版做「修正前」對照時，以 `git show <sha>:path > path` 覆寫與還原（未用 `git checkout --` / `git restore` / `git stash`），還原後 `git diff` 確認與 HEAD 相同並重新 build。

### 建議後續

1. 塔台合併 `ct/T1022`（已含 `ct/T1021`，不必單獨合併 T1021）。
2. 發版後實機：claude 與 agy 塔台各一次「`menu_open` 已寫、選單未開時從待辦分頁回答」→ BUG-250 `CLOSED`。
3. CT 6.5.1（D986）的寫入順序落地後，空窗縮短；在那之前 agy 塔台空窗若超過 5 分鐘仍會送出（已知限制）。
4. 選用：把 scratchpad 的假 agy 驅動整理進 `e2e/`（T1021 建議後續 1 的 agy 版）。

### 互動紀錄

- [09:33] 開工：合併 `ct/T1021`（SHA 相符）。無塔台補充段落；未向塔台提問。

