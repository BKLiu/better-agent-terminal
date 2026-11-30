---
schema_version: 1
schema_kind: workorder
id: T1021
title: "查修 BUG-250：待辦分頁回答沒關掉塔台 AskUserQuestion 選單，回答變成 claude 排隊訊息（先以日誌查證，再修）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T09:09:27+08:00"
updated_at: "2026-11-30T09:26:35+08:00"
started_at: "2026-11-30T09:11:09+08:00"
completed_at: "2026-11-30T09:26:35+08:00"
session_ids:
  - "ffcf5b57-b575-43ef-9ddb-9f4dabde5c27"
depends_on: []
related:
  - "BUG-250；BUG-235 / T0964（`user-prompt-submit` 清草稿、去重）；BUG-236 / T0965（選單開著時代按 Esc）；T0968（`menu_open`、`menuEscDecision`）；BUG-237 / T0971（提示行 `menuEscPreview`）；T0904（契約 2 草稿 / reading 保留）；`docs/agent-guide/tower-inbox.md`「選單開著時的回答」「選單交接」、`docs/agent-guide/notify-hold.md`；D620"
affects_files:
  - electron/notify-hold.ts
  - electron/terminal-blocked-state.ts
  - electron/pty-manager.ts
  - electron/handlers/
  - electron/__tests__/
  - src/lib/tower-inbox.ts
  - src/lib/inbox-answer.ts
  - src/lib/inbox-model.ts
  - src/lib/tower-input-draft.ts
  - src/lib/__tests__/
  - src/components/inbox/InboxLists.tsx
  - src/components/inbox/useInboxMenuHint.ts
  - src/components/__tests__/
  - src/stores/inbox-sent-store.ts
  - docs/agent-guide/tower-inbox.md
  - docs/agent-guide/notify-hold.md
  - _ct-workorders/T1021-fix-bug250-inbox-answer-menu-esc.md
  - _ct-workorders/BUG-250-inbox-answer-queued-menu-not-closed.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1021` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-250（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。同時有 T1019（`src/components/inbox/InboxHooksHint.tsx` 等 agy plugin 安裝提示）與 T1020（headless 測試）在跑，不要改它們的檔。"
  - "🔴 先查證（寫回報區〈時間線〉〈原因〉再改程式）：讀使用者安裝版 BAT 的日誌（唯讀）`%APPDATA%/BetterAgentTerminal/Logs/debug-20261130-083022.log`（2026-11-30 09:05:30–09:09:00 之間；若已輪替就找同時段的檔）與 `bat-scripts.log`，只看塔台分頁 `f32bfa46-1945-4ebe-ad66-4fa864fd2046` 的 `[notify-hold]`、`[tower-inbox]`、hook（`ask-user-question` / `permission-request` / `user-prompt-submit` / `stop`）、`blocked` / 選單紀錄、`draft` 相關行。回答以下問題並附日誌行（🔴 回報區只引用必要的行，去掉權杖、家目錄真實路徑；不複製整段日誌、不 commit 日誌檔）：① 第一次 `tower-inbox:answer`（U-116：A）的時間與結果（`sent` / `held`、原因）——是在選單紀錄開始（`ask-user-question` hook）之前還是之後；② 若之前：塔台 working、沒有 prompt / 草稿時直接寫入 → claude 排隊，這是 CT 文件〈競態〉的情況還是 BAT 應該擋的情況；③ 「重新送出」那次走了哪條路（去重？保留？`menu esc skipped … (<原因>)`？Esc 送了但 PTY 沒回應？）；④ 提示行顯示「會先關掉選單」而實際沒關，`menuEscPreview` 與 `considerMenuEsc` 的判斷為何不一致；⑤ 是否為 `0.8.1-pre.5`（BUG-235 / 237 CLOSED）之後的回歸。"
  - "🔴 停止條件：查證後若修法需要改變既有規則（例：契約 2 塔台 working 時也保留待辦分頁回答直到回合結束 / prompt 出現；改 `NOTIFY_HOLD_*` 常數或容差；改 `menuEscDecision` 判斷；改 `checkInboxAnswer`；跟 CT 的〈競態〉約定有關），停下問塔台：附〈原因〉、2–3 個方案與取捨（含對 Worker 通知、T0788 / T0904 / T0964 / T0965 / T0968 / T0971 既有行為的影響）。單純的實作錯誤（判斷與文件不一致、狀態沒更新等）可直接修。"
  - "🔴 不變（除非塔台答覆放寬）：`tower-inbox:answer` 不進 `HELPER_CHANNEL_ROLES`、拒 helper；Worker 通知不送 Esc；`permission` / `elicitation` / `input` 不送 Esc；Esc 只送一次、3 s 沒回應就留在待送；`menu_open` 部分無效 → 整個無效（T0971 B-2）；renderer 不比時間；日誌不記回答內容。"
  - "🔴 驗證：重現測試（以時間線做出的情境：選單開啟前 / 後送出、重新送出）修正前失敗、修正後通過；worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字；若只有 BUG-249 的已知偶發 `ERR_STREAM_PUSH_AFTER_EOF`，照實寫、單檔重跑附結果）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。可行時以隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者的安裝版 BAT 與 userData；不送真實模型訊息，用假 claude / fixture 或既有 e2e 驅動）走一次選單開著時從待辦分頁回答。"
  - "🔴 不回歸（R-G003）：T0964 / T0965 / T0968 / T0971 / T0904 / T0788 / T0940 的既有測試逐一核對，回報區列〈相關通過案例〉；docs `tower-inbox.md` / `notify-hold.md` 補規則與〈已知限制〉。CLAUDE.md 只在規則改變時改一句（標題不改；已超過 100k 目標）。"
  - "🔴 BUG 單：修好 → BUG-250 改 FIXED 並附 commit 與〈原因〉摘要；查證是 CT 端競態、BAT 不需改 → 附證據，狀態留給塔台（塔台會轉給 CT 塔台）。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1021 — 查修 BUG-250：待辦分頁回答沒關掉塔台選單

## 背景

使用者在待辦分頁回答 U-116（09:06），塔台的 AskUserQuestion 選單沒被代按 Esc 關掉，回答變成 claude 的排隊訊息，使用者只好在選單裡自己作答（BUG-250，D620）。塔台這邊的時間：`menu_open` 寫入 09:06:36（`opened_at` 同值）→ 跑一個驗證指令 → 開選單（約 09:06:40 之後）→ 使用者在選單選 A → 塔台同一回合收到排隊的 `U-116：A` → 下一個 commit 09:07:48。

## 範圍

- 以日誌查證時間線與原因；修 BAT 端的錯（或提出規則變更方案問塔台）；測試、文件。

## 不做

- 改 CT 的行為（若是 CT 端問題，塔台轉 CT 塔台）；Worker 通知規則；發版。

## 驗收

- [x] 回報區〈時間線〉〈原因〉（附必要日誌行）
- [x] 重現測試修正前失敗、修正後通過（或〈原因〉證明 BAT 不需改）
- [x] unit / build / 兩個 typecheck 全綠；〈相關通過案例〉；docs
- [x] BUG-250 狀態

---

## 回報區

### 待塔台決策

#### Q-1：BUG-250 的修法要改「塔台工作中」時的回答保留規則，採哪個方案？
- **提問時間**：2026-11-30T09:13:21+08:00
- **背景**：見下方〈時間線〉〈原因〉。回答在選單打開前 0.57 秒送出：塔台已寫 `menu_open`（09:06:36）但還在跑工具（兩個 tool batch），19 秒後才開選單。這段空窗 BAT 沒有選單紀錄、沒有 prompt、沒有草稿，依現行規則直接寫入 → claude 把它收成排隊訊息（`user-prompt-submit` 55.745 → `ask-user-question` 55.947）。現行 BAT 文件沒有任何規則涵蓋「`menu_open` 已宣告、選單還沒開」；CT〈競態〉只寫「BAT 沒代按 Esc 時回答由 BAT 保留」，也沒寫這個空窗。要修就得新增保留條件（工單停止條件：改既有規則 → 問塔台）。
- **選項**：
  - **A（推薦）BAT 新增「選單將開」保留**：契約 2 塔台、回答帶 `menu`、回答的 `U-n` 在 `menu.ids`、`opened_at` 不早於現在 − `NOTIFY_HOLD_MENU_OPENED_BEFORE_MS`（5 分鐘，沿用既有常數）、還沒有選單紀錄、塔台回合進行中（`isTurnActive`）→ 保留（新原因代碼，例 `menu-pending`，日誌一行）。放行：① 選單紀錄出現 → 直接進 T0968 的 Esc 流程（`opened_at` 在紀錄前 → `esc`）；② 回合結束（`stop`）沒開選單 → 照一般條件送出；③ 超過 5 分鐘仍沒選單 → 照一般條件送出；「立即送出」可放行。影響：只多一種只限回答、只限 `menu` 資訊對得上的保留；Worker 通知、`permission` / `elicitation` / `input`、T0788 / T0904 / T0964 / T0965 / T0968 / T0971 的條件與常數不變（`menuEscDecision`、`checkInboxAnswer`、`NOTIFY_HOLD_*` 不改）；`menuEscPreview` 提示行同樣在這個狀態下顯示（或改顯示「塔台正要開選單」，見 Q-1 附記）。CT 不用改。
  - **B 只請 CT 收窄空窗**：CT 把寫 `menu_open` 的那次寫入改到「下一個動作就是 AskUserQuestion」（中間不跑驗證指令）。BAT 不改。缺點：模型寫檔後產生 AskUserQuestion 呼叫仍要數秒（本次 tool batch 結束 49.3 → 選單 55.9 就有 6.6 s），空窗縮小但不會消失，BUG-250 仍會發生。
  - **C renderer 擋送出**：待辦分頁在 `menu_open` 含該題、塔台尚未 `question` 時停用送出鈕或改「等選單開啟後送出」。缺點：判斷移到 renderer（遠端視窗、多視窗不一致），且仍要 host 狀態；效果與 A 相同但分散、違反「判斷只在主行程」的現行做法。
  - **其他**
- **建議**：A（可另請 CT 塔台評估 B 作為降低頻率的輔助，不影響 BAT 修法）。
- **影響**：決定本單是否改程式；A 需改 `electron/notify-hold.ts`（保留、放行、preview）、測試與 docs；CLAUDE.md「塔台等使用者回答時保留 Worker 通知」節補一句。
- **是否阻擋後續步驟**：是（改程式、測試、docs 都等此答覆）。
- **附記**：Q-1 選 A 時，提示行在「選單將開」狀態下我預設顯示既有字串「塔台正以選單詢問此題：在這裡回答會先關掉選單」（行為上最終確實會代按 Esc，不新增 i18n 字串）；若塔台要另一段文字請在答覆註明。
- **通道**：BAT（`q-dca7d7bd-272790c4640be613`，`answered`，choice 1 = A＋補充 1–5；答覆內容記在〈互動紀錄〉）

### 時間線（使用者安裝版 `0.8.1-pre.9`，日誌時間為 UTC，括號內為 +08:00）

| 時間（+08:00） | 事件 | 來源 |
|---|---|---|
| 09:03:12.633 | 塔台回合開始（`user-prompt-submit`） | debug log |
| 09:06:36 | CT 寫 `_tower-state.md`：`awaiting_user` U-116＋`menu_open { ids: [U-116], opened_at: 09:06:36 }`（工單背景）；塔台 `post-tool-batch` 09:06:36.896 | 工單 / bat-scripts.log |
| 09:06:45.157、09:06:49.347 | 塔台再兩個 tool batch（驗證指令） | bat-scripts.log `post-tool-batch` |
| **09:06:55.381** | 待辦分頁回答 U-116：A，帶 `menu_open=U-116`；`reason=none`、直接送出文字 | debug log ① |
| 09:06:55.640 | 送出 Enter（`reason=none part=enter`） | debug log |
| 09:06:55.745 | claude 收下這一行（`user-prompt-submit`，回合已在進行 → `unchanged`）= 排隊訊息 | bat-scripts.log |
| **09:06:55.947** | `ask-user-question` hook → `blocked reason=question`（選單紀錄開始，比回答晚 566 ms） | debug log |
| 09:06:56.056 | `permission-request`（tool=AskUserQuestion）`unchanged` | bat-scripts.log |
| 09:07:15 ～ 09:07:39 | 三次 `focus regain`（視窗取回焦點）；**沒有任何第二次 `tower-inbox:answer`**（main 與 renderer 都沒有） | debug log |
| 09:07:40.186 | 分頁內滑鼠按下 → `cleared (mouse press)`（使用者在選單作答） | debug log |
| 09:08:38.009 | 塔台回合結束（`stop`） | debug log |

必要的日誌行（已去掉工作區路徑、權杖；終端 id 為塔台分頁）：

```
[2026-11-30T01:06:55.381Z] [LOG] [tower-inbox] answer menu terminal=f32bfa46-… menu_open=U-116
[2026-11-30T01:06:55.381Z] [LOG] [notify-hold] answer terminal=f32bfa46-… source=answer len=7 (sending)
[2026-11-30T01:06:55.382Z] [LOG] [notify-hold] sent terminal=f32bfa46-… source=answer reason=none part=text len=7
[2026-11-30T01:06:55.383Z] [LOG] [RENDERER] [tower-inbox] answer terminal=f32bfa46-… id=U-116 len=7 → sent
[2026-11-30T01:06:55.640Z] [LOG] [notify-hold] sent terminal=f32bfa46-… source=answer reason=none part=enter len=0
{"ts":"2026-11-30T01:06:55.745Z","script":"remote-server","event":"report-hook",…,"hook":"user-prompt-submit","result":"unchanged"}
[2026-11-30T01:06:55.947Z] [LOG] [blocked] terminal=f32bfa46-… → blocked reason=question (hook ask-user-question)
[2026-11-30T01:07:40.186Z] [LOG] [blocked] terminal=f32bfa46-… → cleared (mouse press)
```

### 原因

1. **① 第一次回答**：09:06:55.381，結果 `sent`（`reason=none`），在選單紀錄（`ask-user-question` hook 09:06:55.947）**之前** 566 ms。`ask-user-question` 是同步的 `PreToolUse` hook（`BAT_CLAUDE_HOOKS`，非 async），選單在 hook 之後才畫出，所以送出當下 claude 還在產生 AskUserQuestion 呼叫、畫面上沒有選單。
2. **② 屬於哪一種**：塔台回合進行中、沒有 prompt / 草稿，`enqueueAnswer` 的 `holdReason` 為空 → 直接寫入；claude 回合中收到「文字＋Enter」= 排隊訊息（`user-prompt-submit` `unchanged` 為證），選單開出來時排隊訊息顯示在上方。這不是 CT〈競態〉描述的情況（CT 寫的是「選單開著時 BAT 代按 Esc，或 BAT 保留到選單關閉」），而是兩邊文件都沒涵蓋的**空窗**：CT 在 09:06:36 寫 `menu_open` 後又跑了兩個 tool batch，19 秒後才開選單；待辦分頁在 09:06:36 就列出 U-116，使用者在空窗內作答。BAT 現行規則（T0965 / T0968 / T0971）全部以選單紀錄（`question` / `hasOpenQuestionMenu`）為前提，`menu` 資訊只用來判斷 Esc，不會讓回答保留。⇒ 判斷與文件一致（不是實作錯誤），要修就要新增保留規則（Q-1）。
3. **③「重新送出」**：日誌中 09:06:55 之後到回合結束，main 與 renderer 都**沒有**第二次 `tower-inbox:answer`（renderer 的 `sendInboxAnswer` 每次都記 `→ <結果>`，連 `failed` 也記）。所以那次點擊沒有進入送出路徑（可能點擊沒落在按鈕上，或使用者看到的是按鈕而非實際按下）；無法從日誌進一步判斷。若當時真的送出，分頁已是 `question`、`opened_at`（09:06:36）在選單紀錄（09:06:55.947）之前 19 s，`menuEscDecision` = `esc`，會走 T0965 的 Esc 流程。
4. **④ 提示行**：`menuEscPreview` 需要 `question` 或選單紀錄，09:06:55.947 之前不會顯示；之後顯示「在這裡回答會先關掉選單」是正確的（描述「現在送出」會發生的事，與 `considerMenuEsc` 同一判斷）。使用者看到的提示是在選單開出來之後、第一次回答已經送出之後，兩者不矛盾；但畫面同時顯示「✓ 已送出」與這行提示，容易讓人以為已送出的那次會關選單（UX 上的誤導，不是判斷不一致）。
5. **⑤ 是否回歸**：不是。T0965 / T0968 / T0971 從未處理「`menu_open` 已寫、選單未開」；`v0.8.1-pre.5..HEAD` 改到 `electron/notify-hold.ts` 的只有 `f9738360`（T0978 launch-prompt 回合的 Enter 窗）、`4d6cac65` / `8984fd4c`（agy OSC 選單），都不碰「沒有選單紀錄」時的保留判斷。本次是第一次在空窗內作答被觀察到。

### 完成狀態

- **結果**：DONE —— 查證（〈時間線〉〈原因〉）→ 依停止條件問塔台（Q-1）→ 塔台答覆 A → BAT 新增「選單將開」保留並測試、文件。
- **session_id**：ffcf5b57-b575-43ef-9ddb-9f4dabde5c27
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`、`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/`；C-3 `affects_files` 皆存在（資訊用）；`CT_HOME` 已設、`CT_WORKTREE_BRANCH` = `ct/T1021`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）；`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`。

### 修正內容（commit `4eb07f86`，分支 `ct/T1021`）

- `electron/notify-hold.ts`：
  - `NotifyHoldPtyManager` 多一個選用方法 `isAgentTurnActive?(id)`（PtyManager 既有的 `isAgentTurnActive`，本機與 headless 同一個類別，PtyManager 不用改）。
  - `menuPendingFor(id, menu, text)`：契約 2 塔台、PtyManager 能關選單也回報回合、沒有 prompt、沒有選單紀錄、回合進行中、`menuEscDecision(menu, text, 現在)` = `esc`（即 `U-n` 在 `ids` 且 `opened_at` 在 [現在 − 5 分鐘, 現在 + 5 s]）。`menuEscDecision` 本身沒改，只是以「現在」當假想的選單紀錄開始時間來呼叫。
  - `enqueueAnswer`：其他保留都不成立而 `menuPendingFor` 成立 → `held`（對視窗原因 `question`，日誌 `reason=menu-pending`）。
  - `headHold`：佇列第一筆是這種回答 → `question`；`markMenuSeen`（`schedule` 開頭）：選單（`question` 或選單紀錄）一出現，佇列中所有還沒送文字的回答記 `menuSeen`，之後不再等選單（Esc 關掉或使用者在選單作答後回合仍在進行，不會再被保留——第一版漏了這點，T1021 測試抓到後修正）。
  - `noteMenuPending`：開始 / 結束各記一行（`menu pending …` / `menu pending ended … (the menu opened|the turn ended|menu_open too old|send-now)`）；以 `opened_at` + 5 分鐘設計時器再看一次；取消 / 移除時清計時器。
  - `menuEscPreview`：沒有 prompt / 選單紀錄但選單將開 → `{ ids, via: 'menu', decision: 'esc' }`（提示行沿用既有字串；renderer 對 `via: 'menu'` 本來就每 2 s 再問，renderer 與型別不用改）。
- 測試：`electron/__tests__/notify-hold-menu-pending-t1021.test.ts`（20 個）。
- 文件：`docs/agent-guide/tower-inbox.md` 新節「選單將開：`menu_open` 已寫、選單還沒開（T1021 / BUG-250，U-117：A）」（現象、原因、新行為、不變、已知限制、測試）；`docs/agent-guide/notify-hold.md` T0968 段落後一點＋〈已知限制〉「塔台工作中」那一點補例外；`CLAUDE.md`「塔台等使用者回答時保留 Worker 通知」節補一句（塔台答覆補充 5 授權；標題不改）。
- 塔台補充 1 對照：待辦分頁在這個狀態收到 `held` → 顯示「已排入待送」（T0942 的 held 路徑），不顯示「已送出」（測試斷言 `enqueueAnswer` 回 `held: true`）。

### 驗證

| 關卡 | 結果 |
|---|---|
| worktree `npm ci` | PASS（749 packages；`electron-winstaller` install script 被擋屬預期，見 CLAUDE.md） |
| 重現測試修正前 / 後 | 修正前（以 `git show HEAD:electron/notify-hold.ts` 暫時放回原檔，跑完以 `cmp` 確認還原）：**10 失敗 / 10 通過**（失敗的 10 個全是新行為：本次時間線、使用者在選單作答、回合結束送出、5 分鐘到期、立即送出、去重、取消、提示行、真 PtyManager 兩段時序；通過的 10 個是「不變的情況」，兩邊都應通過）。修正後 **20 / 20 通過** |
| 相關既有測試（修正後） | `electron/__tests__/notify-hold*`、`tower-inbox-answer`、`terminal-blocked*`、`agent-turn*`、`src/components/__tests__/inbox*`、`notify-hold*`、`src/lib/__tests__/tower-inbox*`、`inbox-model*`、`tower-input-draft*`：**39 檔 / 729 個全過** |
| `npm run test:unit`（head `4eb07f86` 第一次完整執行） | **1 failed / 10030 passed / 47 skipped（567 檔：1 failed、563 passed、3 skipped）**。失敗：`electron/__tests__/docker-bundle-volume.test.ts`「compatibility probe (T0852) › probe script runs under a real sh…」`Test timed out in 5000ms`（真 `sh` 的 spawnSync 在全量負載下逾時；不是 BUG-249 的 `ERR_STREAM_PUSH_AFTER_EOF`；本單沒改該檔與其受測模組）。單檔重跑：**163 / 163 通過** |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| 隔離 BAT 實例實機 | **未執行**：沒有現成能驅動「`menu_open` → 回合中 → AskUserQuestion hook」的 e2e（最接近的 `e2e/t0913-tower-inbox-integration.spec.ts` 需要另寫一段假塔台時序與 `bat-hook.mjs ask-user-question`），本單以真 PtyManager＋`TerminalBlockedTracker` 的兩段時序測試覆蓋主行程鏈；renderer 送出 `menu` 的路徑本單沒改、既有元件測試覆蓋。列為後續建議 1 |

- `branch`：`ct/T1021`
- `base_sha`：`6fd6f181c605e09ebb1e5ea0d7b283f76fb37420`
- `validated_sha`：`4eb07f866d9fda75b9b8bc41cce0b201c5b9e713`（unit / build 在這個 HEAD 執行；兩個 typecheck 與相關測試在 commit 前對同一份工作樹執行，commit 只加入這些檔案、內容未再改）
- `head_sha`：`4eb07f866d9fda75b9b8bc41cce0b201c5b9e713`
- worktree `git status --porcelain`：空

### 相關通過案例

| 案例（既有測試） | 判定 |
|---|---|
| T0788 Worker 通知保留（`notify-hold.test.ts`、`notify-hold-ask-held-full.test.ts`） | 成立：Worker 通知不經 `enqueueAnswer`，`holdReason` 沒改；新測試另斷言空窗中的 Worker 通知照舊直接寫入 |
| T0904 契約 2 草稿 / reading / 原子送出（`notify-hold-contract-tower.test.ts`、`notify-hold-contract-handlers.test.ts`） | 成立：`draft` / `reading` 判斷順序在新條件之前，只有它們都不成立時才看選單將開 |
| T0940 單鍵 / 提示中按鍵（`notify-hold-single-key.test.ts`、`tower-input-draft*.test.ts`） | 成立：`isPromptShown` 未改（選單將開不算提示中，按鍵照舊進草稿判斷） |
| T0964 `user-prompt-submit` 清草稿、去重（`notify-hold-prompt-submit.test.ts`） | 成立：去重路徑在新條件之前；新測試另斷言等待中的同一行不重複排入 |
| T0965 選單開著代按 Esc（`notify-hold-question-menu.test.ts`，含真 PtyManager 時序） | 成立：選單紀錄存在時 `menuPendingFor` 一律為否，流程與常數不變 |
| T0968 `menu_open` 決定 Esc（`notify-hold-menu-open-t0968.test.ts`、`inbox-menu-open-t0968.test.tsx`、`tower-inbox-menu-open-t0968.test.ts`） | 成立：`menuEscDecision` 未改；`menu_open` 部分無效 → `menu: null` → 不保留（新測試斷言） |
| T0971 提示行（`notify-hold-menu-hint-t0971.test.ts`、`inbox-menu-hint-t0971.test.tsx`、`tower-inbox-menu-open-t0971.test.ts`） | 成立：有 prompt / 選單紀錄時 `menuEscPreview` 回傳不變；只在原本回 `via: null` 的情況多了選單將開 |
| `tower-inbox:answer` 拒 helper、不進 `HELPER_CHANNEL_ROLES`（`tower-inbox-answer.test.ts`、`notify-hold-contract-handlers.test.ts`） | 成立：handler 未改 |

以上全部在「相關既有測試」那一列執行且通過。

### 互動紀錄

- [09:13] Q-1（BAT 通道 `--ask --submit`）：修法要新增「選單將開」保留，採 A / B / C？ → A（塔台）：照 A 實作（新原因代碼 `menu-pending`、日誌一行；條件與放行照提案）；補充 1. 提示行沿用既有字串、待辦分頁要顯示「已排入待送」；2. `menuEscDecision`、`checkInboxAnswer`、`NOTIFY_HOLD_*`、Worker 通知與 `permission` / `elicitation` / `input` 規則不改，沒有 `menu` 資訊時逐字不變；3. 測試涵蓋本次時間線修正前後、回合結束送出、5 分鐘逾時送出；4. B 由塔台轉 CT 塔台；5. docs 與 CLAUDE.md 補一句、BUG-250 改 FIXED → Action：照答覆實作；對視窗的保留原因沿用 `question`（避免新增 i18n 字串），`menu-pending` 只出現在日誌（`reason=menu-pending` 與 `menu pending …` 行）。

### 遭遇問題

- 第一版在 Esc 關掉選單後，因回合仍在進行而把同一筆回答再判成「選單將開」、一直保留；新測試抓到，加 `menuSeen`（選單出現過就不再等選單）修正。
- 第一次完整 `test:unit` 有 1 個與本單無關的逾時（見〈驗證〉），單檔重跑通過。
- 工單 frontmatter 的 `affects_files` 沒有 `CLAUDE.md`；依塔台答覆補充 5 改了一句，並在此註明。
- 本機 hook 擋下一個超過 7,500 字元的 Bash 指令（R-G005），改用 Edit 工具逐段修改，無影響。

### 後續建議

1. 隔離 BAT 實例 e2e：以 `e2e/t0913` 的假塔台＋`bat-hook.mjs` 驅動「寫 `menu_open` → `user-prompt-submit` → 待辦分頁回答 → `ask-user-question` → Esc → 回答送達」，納入 `t0913` 或新 spec（本單未做）。
2. 實機驗證（發版後）：CT 寫 `menu_open` 後選單開啟前從待辦分頁回答，預期「已排入待送」、選單開了被代按 Esc、塔台收到文字回答；日誌應有 `menu pending` / `menu pending ended … (the menu opened)` / `menu esc`。通過後 BUG-250 → `CLOSED`。
3. UX（不在本單範圍）：已送出後提示行仍說「在這裡回答會先關掉選單」，可考慮在該筆已送出時改寫提示（〈原因〉④）。
4. CT 端：寫 `menu_open` 後下一步就是 AskUserQuestion（塔台已表示轉 CT 塔台）。


### 塔台收尾補記（2026-11-30 09:27）

- 收單 DONE（D624）。`validated_sha` = `head` = `4eb07f86`；worktree 乾淨、`conflicts: []`；範圍外 `CLAUDE.md`（塔台答覆補充 5 授權，但 `affects_files` 漏列，塔台疏失）。
- 更正：本單與程式註解、docs 寫的「U-117：A」不存在（Q-1 走 BAT 通道，不是 `U-n`；U-117 是待用編號，會混淆）。合併時改成「T1021 Q-1：A」（`docs/agent-guide/notify-hold.md`、`docs/agent-guide/tower-inbox.md`、`electron/notify-hold.ts`、`electron/__tests__/notify-hold-menu-pending-t1021.test.ts`）。
- 第一次完整 `test:unit` 的 `docker-bundle-volume.test.ts` 真 `sh` probe 逾時（5 s）與本單無關，單檔重跑 163 / 163；記為觀察，再出現就開 BUG。
- 合併：等 T1019 / T1020 完成後以一張合併工單一起合併、跑一次完整驗證。
