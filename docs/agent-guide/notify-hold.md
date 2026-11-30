# 塔台等使用者回答時保留 Worker 通知（T0788 / BUG-196，D227）

> CLAUDE.md 對應小節：「塔台等使用者回答時保留 Worker 通知（T0788 / BUG-196，D227）」。改這個功能時兩邊一起更新。

## 為什麼

T0787 實測（隔離實例＋假模型，30 / 30）：塔台（claude-cli 分頁）停在權限對話框或 AskUserQuestion 時，Worker 的
`bat-notify --submit "T#### 完成"`（含 CT 批次提問最後一題的 `--ask --submit`）送出的 Enter 會替使用者選中預設選項：
權限對話框 →「1. Yes」→ 工具真的執行；AskUserQuestion → 第一個選項。只預填（不帶 `--submit`）不會作答，但文字被對話框吞掉。

根因：`pty:write`（`electron/handlers/pty.ts`）與 `terminal:keypress`（`electron/handlers/terminal.ts`）不看目標分頁是否在等使用者；
submit 的 Enter 由塔台分頁的 xterm 產生（`dispatchEnter` → xterm `onData` → renderer `pty.write`），主行程把它記成使用者輸入。

防護放在主行程，不靠 helper 先查再送：先查再送有競態窗口，而且舊 helper、手動腳本、遠端 headless 也要一起受保護。

## 契約（T0787 契約草案 v0，D227）

| # | 項目 | 內容 |
|---|---|---|
| 1 | 觸發 | helper 經 RemoteServer 呼叫（`ctx.helper`）的 `pty:write` / `terminal:keypress`，目標分頁 `TerminalBlockedTracker` 的 reason 是 `permission` / `question` / `elicitation` / codex `input`。`tower`（Worker 等塔台答覆）**不**觸發。`blockedDetection: none` 照現行行為送出，記 `[notify-hold] skipped (detection none)`。本機視窗 / headless client 的輸入、`{ auto: true }` 永遠不保留。目標已有保留項目時，之後的 helper 寫入一律排在後面（不插隊，`reason=queued`）。 |
| 2 | 保留單位 | 同一 helper 連線、同一目標，`pty:write` 後 `NOTIFY_HOLD_PAIR_WINDOW_MS` 內的 `terminal:keypress` 併成一筆；單獨的 `pty:write`（預填）或單獨的 keypress 各自一筆。 |
| 3 | 回應 | 保留時兩個 channel 都回 `{ ok: true, held: true }`。bat-notify 只看 `ok === false`，所以 **exit code 與 stdout 完全不變**。 |
| 4 | 送出 | 離開 hook / osc `blocked` 後連續安靜 `NOTIFY_HOLD_QUIET_MS`（期間的使用者輸入重新計時，新的 `blocked` 停止計時），依保留順序：文字 → `NOTIFY_HOLD_ENTER_DELAY_MS` → Enter（`terminal:keypress` 事件，照舊由視窗的 xterm 產生）；兩筆之間也等 `NOTIFY_HOLD_ENTER_DELAY_MS`。每一步前再檢查一次 `blocked`：文字送出後又 blocked，Enter 留著等下一次答完。 |
| 5 | 上限（CT 同意，D228） | 每個目標最多 `NOTIFY_HOLD_MAX_PER_TARGET` 筆，再多回 `{ ok: false, reason: 'held-full' }`（bat-notify exit 1，現行錯誤路徑）。配對的 keypress 併入已保留的那筆，不另佔名額，不會回 `held-full`。`--ask --submit` 的 `pty:write` 遇 `held-full`：bat-notify 既有的 `--ask` 失敗路徑先 `question:cancel` 已登記的題目，再 exit 1（stderr `ask: NOTIFY_STEP pty-write`、`ask: NOTIFY_FAILED`），CT 不會答到一題已改走工單的題目。🔴 **不設逾時**（Renew #1，D228）：逾時丟棄會讓通知無聲遺失（helper 拿到 ok，Worker 不走備援），逾時照送會重現 BUG-196。 |
| 6 | 提示與取消（同 T0769） | 塔台分頁縮圖顯示「📨 待送 N」，按下列出來源工單、時間、內容種類（文字＋Enter / 只有文字 / 只有 Enter），可逐筆或全部取消。取消只丟 PTY 寫入；toast、Worker ✓ 照舊。 |
| 7 | 生命週期 | 只在以下情況離開佇列：送出（第 4 點）、使用者取消（第 6 點）、PTY 結束（exit / kill，所以 ⏻ 重啟也算）、Terminal Server recovery 全部丟棄（記數量）；不持久化，BAT 重開即消失。 |
| 8 | 日誌 | 見下節；🔴 不記文字內容。 |
| 9 | submit Enter 不算使用者輸入（CT 同意，D228） | renderer 收到 `terminal:keypress` 後的 `dispatchEnter` 帶 `{ auto: true }`（`src/components/TerminalPanel.tsx`）：不清 `blocked`、不更新 `lastUserInputAt`、不取消該分頁的用量限制等待。焦點行為不變（`restoreFocus` 只給 T0566 的用量限制續行）。 |
| 10 | `--report-hold`（CT 同意不加，D228） | 不加。本單不改 `scripts/bat-notify.mjs` 的參數與輸出。 |

### 常數（`electron/notify-hold.ts`）

| 常數 | 值 | 說明 |
|---|---|---|
| `NOTIFY_HOLD_MAX_PER_TARGET` | 8 | 每個目標分頁最多保留幾筆 |
| `NOTIFY_HOLD_QUIET_MS` | 1 s | 離開 blocked 後要安靜多久才送 |
| `NOTIFY_HOLD_PAIR_WINDOW_MS` | 2 s | keypress 併入前一筆 write 的時間窗（bat-notify 間隔 250 ms） |
| `NOTIFY_HOLD_ENTER_DELAY_MS` | 250 ms | 文字與 Enter 之間、兩筆之間（同 bat-notify `SUBMIT_KEYPRESS_DELAY_MS`） |

CT 已回覆（BMad-Guide `_reply-2026-11-02-bat-notify-hold-contract.md`，CT D543 / BAT D228）：同意預設保留、上限 8 筆、第 9 / 10 點；兩種逾時方案都不採用（見第 5 點）。日後改值只改常數（與本檔、CLAUDE.md 對應小節）。

## 契約 2 的塔台（PLAN-068 W1＋W2 / T0904）

宣告 BAT ↔ CT 契約 2 的塔台分頁（`towerContractStatus` `match`）另有三種保留：`draft`（輸入框有使用者還沒送出的文字，不設上限、5 分鐘提醒一次、「立即送出」）、`reading`（使用者在閱讀，最長 60 s，不擋回答）、原子送出（helper 文字到它的 Enter 之間，使用者輸入由 host 暫存後補寫），且 submit Enter 改走 `terminal.input('\r', false)`（B0）。上表 10 點對所有分頁照舊；版本不符或非塔台的分頁行為與 T0904 前相同。完整規則見 [tower-inbox.md](tower-inbox.md)。

T0940（BUG-227，D406）：`draft` 不再把「不進輸入框的按鍵」記成草稿——hook / osc 提示期間的單一按鍵不改變草稿狀態（不設、不清；貼上與多字元照舊），以及契約 2 塔台輸出中出現 claude 單鍵調查列（圖例比對，經 `onPtyOutput` 只讀）後剛好按一個有效鍵；判不出來照舊保留。規則、條件、殘留誤判見 [tower-inbox.md](tower-inbox.md)「不進輸入框的按鍵」。T0788 的保留（上表 10 點）不受影響。

常數（同檔）：`NOTIFY_HOLD_READING_MAX_MS` 60 s、`NOTIFY_HOLD_DRAFT_REMIND_MS` 5 分鐘、`NOTIFY_HOLD_ATOMIC_MAX_MS` 1 s、`NOTIFY_HOLD_ANSWER_MAX_CHARS` 1,000、`NOTIFY_HOLD_SUBMIT_QUIET_MS` 300 ms、`NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS` 2 s（T0964）。

T0965（BUG-236，U-59：A）：契約 2 塔台的 AskUserQuestion 選單開著時（`question`，或使用者輸入 / 滑鼠按下清掉 `question` 後選單仍開著），待辦分頁的回答不再打進選單：保留，等使用者沒在操作、輸出安靜後由 BAT 送一個 Esc（不算使用者輸入）關掉選單，PTY 有回應後才照既有路徑送文字；3 s 沒回應就留在待送、不送第二個 Esc。常數 `NOTIFY_HOLD_MENU_ESC_MAX_MS` 3 s、`NOTIFY_HOLD_MENU_INPUT_QUIET_MS` 2 s、`NOTIFY_HOLD_MENU_OUTPUT_QUIET_MS` 1 s（同檔）。🔴 只限回答：Worker 通知、`permission` / `elicitation` / `input`、其他分頁與上表 10 點不變。見 [tower-inbox.md](tower-inbox.md)「選單開著時的回答（T0965）」。

T0968（CT 6.4.0-pre.1 `menu_open`，D492）：
- 回答帶了 CT 的 `menu_open`（`tower-inbox:answer` 的選用參數 `menu`，只在 `inbox_features` 有 `menu` 時）→ 只有回答的 `U-n` 在選單裡、`opened_at` 對得上選單紀錄的開始時間（`menuEscDecision`；常數 `NOTIFY_HOLD_MENU_OPENED_BEFORE_MS` 5 分鐘、`NOTIFY_HOLD_MENU_OPENED_AFTER_MS` 5 s）才走上一段的 Esc；其他（`A-n`、不在選單的 `U-n`、沒有 `menu_open`、殘留的 `menu_open`）不送 Esc、保留到選單關閉，日誌 `[notify-hold] menu esc skipped … (<原因>; held until the menu closes)`。沒帶 = T0965。
- 契約 2 塔台的 **Worker 通知**也看選單紀錄：`question` 已被清掉、選單紀錄還開著時保留（原因 `question`，🔴 不送 Esc），紀錄關閉後依第 4 點送出；「立即送出」可放行。不論 CT 版本；非契約 2 不變。
- T0971 / BUG-237：待辦分頁的提示行「塔台正以選單詢問此題」問 host 的唯讀 `tower-inbox:menu-hint`（`NotifyHoldController.menuEscPreview`：上兩點的 Esc 條件去掉等待，同一個 `menuEscDecision`），只在回答會代按 Esc 時顯示；不改任何保留 / 送出 / Esc 規則與常數。
- 細節、原因表、已知限制：[tower-inbox.md](tower-inbox.md)「選單交接：讀 CT 6.4.0 的 `menu_open`（T0968）」。
- T1021 / BUG-250（T1021 Q-1：A）：**選單將開**——CT 已寫 `menu_open`、回合還在跑、選單紀錄還沒開始時，回答（只限回答）的 `U-n` 在 `menu.ids`、`opened_at` 對得上「現在開始的選單紀錄」（`menuEscDecision` 以現在時間判斷 = `esc`）→ 保留（對視窗顯示原因 `question`、畫面「已排入待送」，日誌 `[notify-hold] menu pending …`）。選單開了 → 上面的 Esc 流程；回合結束沒開選單、`opened_at` 超過 5 分鐘、「立即送出」→ 照一般條件送出（`menu pending ended … (<原因>)`）。🔴 Worker 通知、`permission` / `elicitation` / `input`、沒有 `menu` 資訊（CT ≤ 6.3.x）、`menuEscDecision`、`checkInboxAnswer`、常數都不變。見 [tower-inbox.md](tower-inbox.md)「選單將開：`menu_open` 已寫、選單還沒開（T1021）」。T1022：契約 2 的 agy 塔台同樣適用（回合 = agy 的 OSC `working` → `idle`，選單 = OSC `kind=question`），沒有 agy 專屬程式。

T0964（BUG-235）：閒置塔台的回答被 `draft` 擋住、要等使用者下一次送出才送達。原因查證、修正（claude `user-prompt-submit` 時清掉送出前的草稿，送出後打的字不清）、診斷日誌與相同回答去重，見 [tower-inbox.md](tower-inbox.md)「claude 取走輸入框時清掉草稿」。T0972（D503 ①）：啟動參數回合（`/control-tower`）的 `user-prompt-submit` 早於塔台宣告契約 2，清除改為所有分頁都做（條件不變；只有契約 2 塔台讀草稿、重新排程佇列），同一節「宣告契約前送出的回合」。T0978（D516）：啟動命令以 `/control-tower` 結尾的 PTY，第一個 `user-prompt-submit`（啟動參數回合）不套 2 s Enter 保護窗（`PtyManager.isLaunchPromptTurn`；300 ms 輸入窗、括號貼上與其他回合不變），同一節「啟動參數回合不套 2 s Enter 保護窗」。

## 實作位置

- 唯一實作：`NotifyHoldController`（`electron/notify-hold.ts`）—— 保留佇列、合併、上限、送出排程（不設逾時，D228）。不 import electron，Electron main 與 headless 共用，deps 注入比照 `close-worker.ts` / `usage-limit-continue.ts`。只讀 `TerminalBlockedTracker`（經 PtyManager 的 `getBlockedState` / `getBlockedDetection`），不改它的判斷規則（T0590 / T0757 / T0621）。
- 接線：`pty:write`（`interceptWrite`；使用者輸入 → `onUserInput`）、`terminal:keypress`（`interceptKeypress`）只接線。
- Electron main（`electron/main.ts`）：`registerProxiedHandlers` 建立；PtyManager deps 的 `onBlockedChange` / `onPtyExit` / `onServerRecovery` 轉給它；保留的 Enter 經 `terminalEmit('terminal:keypress', …)`（所有視窗 + broadcastHub，同原路徑）；「待送 N」的事件 `terminal:notify-hold-changed` 送所有視窗＋broadcastHub；`terminal:notify-hold-list` / `-cancel` / `-send-now` 由共用的 `registerNotifyHoldHandlers` 註冊（T0908 起 proxied，headless 也註冊；🔴 不是 helper channel，handler 另拒 `ctx.helper`）。
- headless（`electron/remote/headless-entry.ts`）：`createHeadlessPtyModule` 建立，`onNotifyHold` 交給 terminal module 的 `terminal:keypress`；保留的 Enter 經 `host.emit`，沒有 client（`countRemoteReceivers` = 0）→ 丟棄並記 `dropped … (no-receiver)`。
- renderer：`src/stores/notify-hold-store.ts`（`useNotifyHold` / `cancelNotifyHold`，第一次使用時訂閱並拉一次清單）、`src/components/TerminalThumbnail.tsx`（`.notify-hold-badge` 與 `.notify-hold-menu` popover，點外部關閉）、i18n `notifyHold.*`（三語系）。共用型別 `src/types/notify-hold.ts`（不含文字）。

## 日誌

主行程 debug log（bat-scripts.log 另有 `notify-hold` 事件，欄位相同、無文字）：

```
[notify-hold] held terminal=<塔台> source=<Worker 分頁> [workorder=T####] reason=permission|question|elicitation|input|queued part=text|enter len=<n> queued=<N>
[notify-hold] sent terminal=<塔台> source=<…> reason=<r> part=text|enter len=<n>
[notify-hold] cancelled|dropped terminal=<塔台> source=<…> reason=<r> part=<…> len=<n> (<原因>)
[notify-hold] dropped terminal=<塔台> count=<N> (pty-ended|server-recovery)
[notify-hold] dropped terminal=<塔台> source=<…> reason=held-full (<r>) len=<n> max=8
[notify-hold] skipped (detection none) terminal=<塔台> source=<…> channel=pty:write|terminal:keypress
[remote][terminal] ipc-result channel=terminal:keypress result=held target=<塔台> trace=<id>
[notify-hold] draft set terminal=<分頁> cause=<類別> bytes=<n>[ (during prompt)]      ← T0964，不記內容
[notify-hold] draft cleared terminal=<塔台> (user-prompt-submit)                     ← T0964
[notify-hold] draft cleared terminal=<分頁> (user-prompt-submit; not a contract-2 Tower yet)   ← T0972
[notify-hold] draft kept terminal=<分頁> (user-prompt-submit[; launch-prompt turn]; input <ms> ms / Enter <ms|none> ms before)
[notify-hold] draft cleared terminal=<分頁> (user-prompt-submit[; not a contract-2 Tower yet]; launch-prompt turn, Enter <ms> ms before not guarded)   ← T0978
[agent-command] id=<分頁> launch command ends with the launch prompt (launch-prompt turn pending)   ← T0978
[notify-hold] answer duplicate terminal=<塔台> source=answer holdId=<id> len=<n> (already held)
```

`dropped` 的原因：`pty-ended`、`server-recovery`、`write-failed:<reason>`、`no-receiver`（headless 沒有 client）、`held-full`。

## 已知限制

- `blockedDetection: none`（使用者關掉 hooks、非 claude / codex 分頁）照舊直接送出，Enter 仍可能作答對話框：BAT 無法判斷。
- 保留以 `TerminalBlockedTracker` 的狀態為準。T0788 e2e 量到一次（60 次裡 1 次，假模型回得極快）：claude 的 hook 回報亂序，`permission-request` 先到、`user-prompt-submit` 後到，把 `blocked` 清掉，對話框其實還在 → 那次通知不會被保留（`--submit` 時 Enter 仍會作答）。這是 hook 回報的既有競態（BUG-197）。**T0790 已修**：hook 回報帶程序啟動時間 `at`，晚到、發生得比 `blocked` 早的清除事件不再清除（[blocked-state.md](blocked-state.md)「晚到的清除回報」）；e2e 拿掉 T0788 的「偵測到 `RACE` 就重跑」，改成直接斷言通知前 `blocked` 仍在，另記被保留的晚到回報（`lateReports`）。殘留：`at` 是 hook 的 node 程序啟動時間，兩個事件間隔小於 shell + node 啟動時間的差異時仍可能判斷錯（量不到發生率）。
- ~~遠端 profile 視窗看不到待送清單~~：T0908（PLAN-068 W5）起 `terminal:notify-hold-*` 已加進 `PROXIED_CHANNELS` / `PROXIED_EVENTS`，遠端視窗看得到 bat-server 的「待送 N」、原因、取消、「立即送出」與 5 分鐘提醒。舊 bat-server 沒有 handler → 遠端視窗照舊看不到（不報錯）。
- 送出時塔台若正在工作中（使用者答完後 claude 繼續原回合），文字會打進 claude 的輸入框、Enter 讓 claude 排隊 —— 與修正前塔台忙碌時收到通知相同。T1021 起例外：契約 2 塔台的待辦分頁回答，若 CT 已為該題寫了 `menu_open`、選單還沒開，會保留到選單開啟（代按 Esc）或回合結束（見 T1021 那一點）；其他回答與 Worker 通知照舊。
- 文字送出後、Enter 送出前（250 ms）塔台若又進入 blocked：Enter 留著等下次答完，但已送出的文字可能被新對話框吞掉（與修正前同一個競態，窗口縮到 250 ms）。
- CT 看不到「通知被保留、塔台還沒看到」（第 10 點未加 `--report-hold`）。
- `--close-worker`：取消條件是**被關閉的 Worker 分頁**自己的使用者輸入（`close-worker.ts` `fire`），塔台分頁的 submit Enter 本來就不影響它（BUG-196「附帶發現」中這一項的推論不成立）；只有塔台分頁本身也是被排程關閉的 Worker 時才相關。第 9 點實際修到的是塔台分頁自己的 ⚠️ 與用量限制等待。

## 驗證清單

- 單元：`electron/__tests__/notify-hold.test.ts`（保留條件、`tower` 不觸發、`none` 跳過、合併窗口、上限 `held-full`（配對的 Enter 不佔名額）、不逾時、PTY 結束 / recovery 丟棄、送出順序、安靜重新計時、送出前再檢查、取消一筆 / 全部、日誌不含文字；接上真 PtyManager 的 handler 測試與突變對照；第 9 點：`{ auto: true }` 不清 blocked、不呼叫 `onUserInput`）。
- `--ask --submit` 遇 `held-full`：`electron/__tests__/notify-hold-ask-held-full.test.ts`（真的 handler 回的 `held-full` 交給 bat-notify → `question:cancel` 先於 exit 1、stderr `ask: NOTIFY_STEP pty-write`；真的問題 store 取消後狀態 `cancelled`）。
- 突變檢查：拿掉 `pty.ts` 的 `if (held) return held` 或 `terminal.ts` 的 `if (held) {…}` → 上述測試失敗。
- e2e：`e2e/t0787-notify-into-blocked-tower.spec.ts`（預設跑斷言版；`T0787_PROBE=1` 跑 T0787 探針）。Windows、內嵌 claude、先 `npx vite build`。10 情境 × 2 輪＋「待送 N」顯示與取消；第二個 test 是 codex 塔台的審批提示（OSC 7501 `input`，codex >= 0.163.0，找法同 `e2e/t0621-codex-osc-state.spec.ts`，找不到就 skip）：保留 → `y` 核准 → 模型收到通知。
- `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit`、`npm run test:legacy`、`npx vite build`。
