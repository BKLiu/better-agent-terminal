# 塔台自動換新對話（T1053）

> CLAUDE.md 對應小節：「塔台自動換新對話（T1053）」。設計依據：T1051 回報區〈二〉〜〈六〉（外部 PR #25 只當參考，D701；U-133：A，D704）。A 單（T1053）是主機端與 helper；畫面（Settings 區塊、倒數橫幅、縮圖、三語文字、「📨 待送」原因文字）是 B 單（T1064），見〈畫面〉一節。

## 用途與 CT 分工

CT HANDOVER（D697）：**CT 判斷能不能換新對話，BAT 負責怎麼換。** 契約 2、BAT hooks 正常的 Claude 塔台在收尾清單全部通過後呼叫 `bat-terminal.mjs --new-conversation`；BAT 等這一回合結束、使用者閒置、倒數，然後在**塔台自己的分頁**送 `/clear`，等新 session 再送 `/control-tower`，換新期間 Worker 通知一律保留，直到新塔台宣告 `--set-role tower`。Settings 預設關閉。

## 介面契約（T1051〈六〉，CT 依此撰寫，🔴 不得單方更改）

| 項目 | 定稿 |
|---|---|
| 指令 | `"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-terminal.mjs" --new-conversation [--now] [--countdown <秒>]`；只作用於呼叫者自己的分頁，不收 `--terminal-id` / `--notify-id` / 文字；`--countdown` 為整數 5～600，只影響這一次 |
| 前提 | 已宣告 `--set-role tower --bat-contract 2` 的 Claude 塔台分頁、BAT hooks `ok`、Settings 開啟 |
| exit `0` | 已排程；stdout 最後一行 `  new-conversation: scheduled (countdown <秒>s, source <settings\|tower>)`（前面另有 `✓ New conversation scheduled: <id>`、`  phase: <階段>`，格式不保證） |
| exit `13` | stderr `new-conversation: ALREADY_SCHEDULED`：該分頁已有未結束的排程或換新（等回合 / 閒置 / 倒數，或 `/clear` 之後等新塔台宣告，含 `failed` 但 hold 還在）→ CT 不重送；倒數**不重設**。`clear-timeout` 與 hold 已放的 `failed` 不算 |
| exit `11` | stderr `new-conversation: DISABLED`（Settings 關閉）→ 退路 |
| exit `12` | stderr `new-conversation: NOT_ELIGIBLE <原因>`：`not-contract-tower`、`not-claude`（codex / agy）、`hooks-not-ok`、`cooldown`（30 分鐘內換過且沒帶 `--now`）、`no-window`（沒有視窗 / 遠端 client 可送 Enter）→ 退路 |
| exit `3` | stderr `new-conversation: NOT_FOUND`（呼叫者分頁不在執行）→ 退路（CT 視為「其他」） |
| exit `1` | 舊 BAT（`Unknown option '--new-conversation'`，或 `UNSUPPORTED`）、用法錯誤（`USAGE`）、連線失敗、逾時（`TIMEOUT`）、Worker / 受限分頁（stderr 含 `Forbidden: role-not-allowed`，`FORBIDDEN`）、`INVALID_ARGS` → 退路，不重送 |
| `bat_whoami` | 已宣告塔台分頁（`--set-role tower`）多 `towerAutoNewConversation: { enabled, contextThresholdPct, idleMinutes, countdownSeconds }`；`enabled: false` 也回數字；非塔台分頁沒有這個鍵（CT 以鍵在不在判斷支援，Q-2） |
| 契約版本 | 不升 `bat_contract`、不加 `inbox_features` 值（Q-8） |

檢查順序（第一個不符就回）：參數（`INVALID_ARGS`）→ 分頁在執行（`NOT_FOUND`）→ 已有排程（`13`）→ Settings（`11`）→ 資格（`12 not-contract-tower / not-claude / hooks-not-ok`）→ 冷卻（`12 cooldown`，`--now` 跳過）→ 有視窗（`12 no-window`）。

## 設定與範圍（`AppSettings`，主機讀 `normalizeTowerAutoNewConversationConfig`）

| 鍵 | 預設 | 範圍 | 說明 |
|---|---|---|---|
| `towerAutoNewConversation` | `false` | 只有 `true` 才開 | |
| `towerAutoNewConversationContextThresholdPct` | 25 | 整數 5～95 | 🔴 D699：以**生效的 auto-compact 視窗**為 100% 的已用百分比，與 status line stdin 的 `used_percentage` 同基準（不是 `context_window_size` 的模型上限）。BAT 只存、交給塔台讀（`bat_whoami`），**不判斷、不觸發任何事** |
| `towerAutoNewConversationIdleMinutes` | 30 | 整數 1～240 | 倒數前使用者在塔台分頁不打字的分鐘數（`--now` 跳過） |
| `towerAutoNewConversationCountdownSeconds` | 60 | 整數 5～600 | 倒數秒數（`--countdown` 優先，只影響那一次，`source tower`） |

- 範圍外或非整數 → 該鍵用預設值（不夾、不拒絕）。主機在**每次要求**與**送 `/clear` 前**重讀：Electron `readPersistedSettingsSync()`、headless `host.getSettings()`（`<dataDir>/settings.json`）。A 單合併後可手改 `settings.json` 開啟測試。
- 常數集中在 `src/types/tower-new-conversation.ts`。

## 狀態機

| 階段 | 做什麼 | 離開條件 |
|---|---|---|
| `waiting-turn` | 等呼叫的那一回合結束（`isAgentTurnActive`，經 `onBlockedChange`） | 回合結束 → 下一階段 |
| `waiting-idle` | 使用者在該分頁閒置滿 `idleMinutes`（錨點：`getLastUserInputAt`，沒輸入過用 `getCreatedAt`，牆鐘）；`--now` 跳過 | 到時 → `countdown` |
| `countdown` | 倒數；狀態事件帶 `remainingMs` | 到時 → 送 `/clear` 前守門 |
| 守門 | 見下節；不符 → **取消**（不清掉對話）；**只有**「PTY 已安靜 5 s」不符 → `waiting-quiet` | 全過 → `clearing` |
| `waiting-quiet` | BUG-265 / T1072：等分頁輸出安靜 5 s，最多 `TOWER_NEW_CONV_QUIET_WAIT_MAX_MS` = 30 s；狀態事件帶 `remainingMs`（到上限還剩多少）；**hold 還沒開**（同倒數） | 安靜 → 守門**全部**重跑，過 → `clearing`；其他守門不符 → 立即取消；到上限仍有輸出 → 取消 `output-active`；取消來源同倒數 |
| `clearing` | 開 swap hold、記 `/clear` 前的 session id 與宣告次數、送 `/clear` | 30 s 內 `SessionStart` 換了 session id → 等 500 ms → `starting`；逾時 → `clear-timeout` |
| `waiting-draft` | 輸入框有使用者草稿、提示 / 選單 / 回合進行中、或 1 s 內有輸入 → 等（**hold 不放**） | 都沒了且安靜 1 s → `starting` |
| `starting` | 送 `/control-tower`（`TOWER_LAUNCH_PROMPT`，不附加文字），等 claude 的 `user-prompt-submit` | 收到 → `waiting-declare`；30 s 沒收到 / 送不出去 → `failed`（hold 保留） |
| `waiting-declare` | claude 收下啟動指令；hold 不放 | **同一 PTY 新的 `--set-role tower`** → 結束、放行、記冷卻起點；120 s 沒來 → 停滯（見下） |
| `clear-timeout` | `/clear` 後 30 s 沒有新 session id：**放 hold**、不再送任何東西（PR #25 的晚到 session 自動補送不採用） | 視窗「關閉」（`-cancel`）或新的要求取代 |
| `failed` | `failReason`：`clear-failed`（`/clear` 寫入失敗，或打了但 Enter 送不出；hold 已放）、`start-failed`、`no-window`（`/clear` 成功之後，hold 保留、立即停滯） | hold 保留者：同 PTY 新的 `--set-role tower` 或「立即送出」；hold 已放者：視窗關閉或新要求 |

- `/clear` 之前送出時，文字還沒進 PTY 就被擋（提示 / 草稿剛好出現）→ 視同守門取消；`/control-tower` 被同樣擋下 → 回 `waiting-draft`。
- 「同一 PTY 新的 `--set-role tower`」= `PtyManager.getTowerDeclarationCount(id)` 比送 `/clear`（或送 `/control-tower`）時大。只有 `terminal:set-role`（`noteTowerDeclaration`）會加；pid 變更、BAT 重開的還原、⏻ 重啟套回的 role 雖然也觸發 `onTowerRoleChange`，都不算（Q-5：`SessionStart` 也不算）。

## 送 `/clear` 前守門（全部重讀；不符 → 取消，只有輸出未安靜先等）

設定仍開 → 分頁在執行 → 資格（契約 2、claude、hooks `ok`）→ 沒有回合 → 不是 `blocked`（任何原因）→ AskUserQuestion 選單沒開 → 沒有草稿 → 有視窗可送 Enter（`canDeliver`）→ PTY 已安靜 5 s（`getLastOutputAt`）。取消原因記在狀態事件 `endReason`：`settings-disabled`、`pty-exit`、`not-eligible`、`turn-active`、`prompt`、`menu`、`draft`、`no-window`、`output-active`。

異議 3（回覆稿）由「延後」改為「取消」：兩者都不清掉對話，取消少一個等待狀態，也不會在使用者回答完後突然 `/clear`；CT 端不受影響。

### 輸出未安靜：先等再送（BUG-265 / T1072，U-155：A，D759）

- 起因（GitHub #33）：倒數最後幾秒把塔台分頁切回前景，`TerminalPanel` `doResize` 讓 Claude Code 重畫整個畫面，PTY 有輸出；T1072 前守門判 `output-active` 直接取消、橫幅消失，沒有說明。resize 造成的重畫和真的回合輸出在主機端分不開，所以不靠「辨識重畫」，改成等。
- 規則：倒數結束時守門**只有**最後一項（PTY 已安靜 5 s）不符 → 進 `waiting-quiet`，計時器排在「最後輸出＋5 s」（期間又有輸出就再往後排），到時**整個守門重跑**；全過才送 `/clear`。其他任一項不符（含同時有輸出）→ 照舊立即取消、不等。🔴 「有視窗」排在輸出之前，正是為了讓輸出成為唯一會等的那一項。
- 上限 `TOWER_NEW_CONV_QUIET_WAIT_MAX_MS` = 30 s（`src/types/tower-new-conversation.ts`）：重畫在一兩秒內結束，加 5 s 安靜約 7 s 就能送；連續輸出 30 s 的分頁是真的在做事，不該在它底下 `/clear` → 取消 `output-active`。
- 等待中的取消來源與倒數相同：使用者輸入、取消鈕、新回合（`user-prompt-submit` 或回合開始）、session 改變、PTY 結束 / 重建、recovery；`blocked` / 選單打開（`onBlockedChange`）當下重跑守門、立即取消；草稿、設定關閉、資格改變在下一次重跑時取消。🔴 新回合一定取消，不會把真的回合輸出等過去後送 `/clear`。
- swap hold 照舊從 `/clear` 起（等待中 Worker 通知照常送出，與倒數期間相同）；契約（helper、exit code、stdout / stderr）、`--now` / `--countdown`、`13 ALREADY_SCHEDULED`（等待中也算未結束）不變。
- 日誌：`[tower-new-conv] waiting-quiet terminal=<id> maxMs=30000 untilQuietMs=<n>`、`[tower-new-conv] waiting-quiet ended terminal=<id> result=quiet|cancelled|timeout [reason=<代號>] waitedMs=<n>`；`bat-scripts.log` 的 `tower-new-conversation` 事件多 `waiting-quiet` / `waiting-quiet-ended`（同欄位）。只記 id、階段、原因、毫秒數。

## 取消來源（`/clear` 之前）

| 來源 | `endReason` |
|---|---|
| 使用者在塔台分頁打字（`pty:write` 的 `fromUser && !isTerminalAutoReply`；滑鼠點擊、終端自動回應不算） | `user-input` |
| 視窗的取消鈕（`terminal:new-conversation-cancel`） | `user-cancel` |
| 新回合（`user-prompt-submit`，例如 Worker 通知送進塔台；或回合開始） | `new-turn` |
| session id 改變 | `session-changed` |
| PTY 結束 / ⏻ 重啟 / 重建 | `pty-exit` |
| Terminal Server recovery | `server-recovery` |

取消後 CT 不會被通知；下次要換新再呼叫（不會回 `13`）。`/clear` 之後使用者打字不取消（只延後 `/control-tower`），取消鈕也不能結束 hold。

## swap hold 與放行、停滯出口

- `NotifyHoldController.setSwapHold(id, true)`：該分頁的 helper 通知與待辦分頁回答一律保留，原因 `new-conversation`。在 `holdReason` 與 `headHold` 都排在**提示原因之後**（「📨 待送」顯示更急的原因）。`headHold` 例外：文字已送出、只差 Enter 的那一筆照樣送 Enter（不留半句在輸入框）。
- 關閉 → 佇列照 T0788 / T0904 既有規則 FIFO 送出（提示、`draft`、`reading` 照樣擋）。
- 不在 `NOTIFY_HOLD_SKIPPABLE_REASONS`：「立即送出」平常越不過。
- **停滯出口**：`waiting-declare` 超過 120 s（`TOWER_NEW_CONV_DECLARE_STALL_MS`），或 `/clear` 之後 `failed` → 控制器 `setSwapHold(id, true, { releasable: true })` 並發一次 `stalled: true` 狀態事件（給 B 單的橫幅 / 系統通知）。此時「📨 待送」的「立即送出」（`sendNow`）結束 swap hold、通知控制器（`onSwapHoldReleased` → `endReason: released-by-user`，不記冷卻）。其他階段不可跳過。🔴 不設逾時自動送出（D228：丟掉會無聲遺失，照送會重現 BUG-196）。
- `/clear`、`/control-tower` 由 `sendSystemLine` 送：主行程直接寫文字（不經 `pty:write`，不算使用者輸入），開原子窗，250 ms 後以 `emitKeypress`（`source: 'new-conversation'`，沒有 `userInput`）送 Enter，視窗以 `{ auto: true }` 寫 `\r`（不算使用者輸入）；期間使用者的按鍵在原子窗內，Enter 之後補寫。提示 / 選單 / 草稿 / 非契約 2 塔台 → 拒絕（`textWritten: false`）。
- 🔴 `electron/main.ts` 的 `NotifyHoldController` `emitKeypress` 不改（PR #25 改了回傳值，會影響所有保留通知的 Enter，不採用）；新功能的「有沒有視窗」用控制器的 `canDeliver`（本機視窗或 RemoteServer 的接收者；headless：`keypressReceivers() > 0`）。

## 權限與 channel

| channel | 誰呼叫 | 規則 |
|---|---|---|
| `terminal:new-conversation` | helper（`HELPER_CHANNEL_ROLES`：`['tower']`） | `authorizeHelperInvoke`：參數只能是沒有 / `{}` / `{ now?: boolean, countdownSeconds?: 整數 5～600 }`，其他鍵、目標 id、文字、第二個參數 → `invalid-payload`。handler 只用 `ctx.helper.terminalId`（自己的分頁），非 tower helper → `FORBIDDEN` |
| `terminal:new-conversation-list` | 視窗（`PROXIED_CHANNELS`） | 回所有分頁的狀態；helper 呼叫回 `[]`；不進 `HELPER_CHANNEL_ROLES` |
| `terminal:new-conversation-cancel` | 視窗（`PROXIED_CHANNELS`） | `(terminalId)`：`/clear` 之前取消，或關閉 `clear-timeout` / hold 已放的 `failed`；回 boolean；helper 呼叫回 `false` |
| 事件 `terminal:new-conversation-status` | 主機 → 視窗（`PROXIED_EVENTS`） | `TowerNewConversationStatusEvent` |

- `terminal:new-conversation` 是 registry-only（`proxied-channels-binding` / `headless-parity` 例外表附理由）；`-list` / `-cancel` 在 `PATH_FREE_CHANNELS`，事件在 `PATH_FREE_EVENTS`。
- 本機與 headless 共用 `TowerNewConversationController` 與 `registerTowerNewConversationHandlers`；headless 另把 `onClaudeSessionChange`、`onTowerRoleChange` 接到控制器。
- BAT MCP 維持全唯讀：只有 `bat_whoami` 多欄位與描述（D699 語意），沒有新 tool。

## 給 B 單的型別與事件形狀（`src/types/tower-new-conversation.ts`）

```ts
interface TowerNewConversationStatusEvent {
  terminalId: string
  phase: 'waiting-turn' | 'waiting-idle' | 'countdown' | 'waiting-quiet' | 'clearing' | 'waiting-draft'
       | 'starting' | 'waiting-declare' | 'clear-timeout' | 'failed' | null   // null = 結束
  remainingMs?: number            // countdown：送出事件時剩下的毫秒（主機量）；waiting-quiet：到上限還剩多少；視窗以自己的單調時鐘倒數
  countdownSeconds?: number       // countdown
  countdownSource?: 'settings' | 'tower'
  now?: boolean
  failReason?: 'clear-failed' | 'start-failed' | 'no-window'
  notifyHeld?: true               // swap hold 開著
  stalled?: true                  // 停滯：只在變成停滯時發一次；「立即送出」可結束 hold
  endReason?: 'completed' | 'released-by-user' | 'dismissed' | 'replaced' | 'user-input' | 'user-cancel'
            | 'new-turn' | 'session-changed' | 'pty-exit' | 'server-recovery' | 'settings-disabled'
            | 'not-eligible' | 'turn-active' | 'prompt' | 'menu' | 'draft' | 'output-active' | 'no-window'
}
```

- 每次階段改變發一次；`list()` 回所有分頁目前的狀態（掛載時拉一次）。只有 id、列舉、數字、旗標，沒有任何文字、路徑、主機時間。
- 「📨 待送」：原因 `new-conversation`（`NotifyHoldReason` 新值）；B 單要補 `notifyHoldReasonKey` 的文字（目前落到 `reasonPrompt`），並在 `stalled` 時顯示「立即送出」（`NOTIFY_HOLD_SKIPPABLE_REASONS` 不含它，B 單依狀態事件決定）。
- B 單不需要另加 preload 之外的主機 channel。

## 畫面

T1064（B 單）。🔴 只有 renderer 與 preload：主機端行為、channel 形狀、helper、`notify-hold.ts` 的保留規則都不變。功能關閉時主機不建立任何換新，沒有事件 → 以下畫面全都不出現（零變化）。

- **preload / 型別**：`window.electronAPI.pty.newConversationList()`（`terminal:new-conversation-list`）、`newConversationCancel(terminalId)`（`-cancel`）、`onNewConversationStatus(cb)`（事件 `terminal:new-conversation-status`）；三者都是 proxied，遠端視窗打到它的 bat-server（舊 bat-server 沒有 handler → 什麼都不顯示）。型別在 `src/types/electron.d.ts`，都是選用欄位。
- **store**（唯一實作 `src/stores/tower-new-conversation-store.ts`）：第一次使用時訂閱事件並拉一次 list；拉回的 list 不蓋過已收到的即時事件（list 可能比事件舊），也不發提醒；`phase: null` 刪掉該分頁。🔴 剩餘時間 = 事件的 `remainingMs` −（本視窗單調時鐘 `performance.now()` 現在 − 收到事件時），絕不拿主機時間比（`towerNewConversationRemainingMs`）。只在記憶體、只有 id / 列舉 / 數字 / 旗標。
- **倒數橫幅**（`src/components/TowerNewConversationBanner.tsx`，掛在 `TerminalPanel` 內，分頁上方置中的浮動列）：`waiting-turn` / `waiting-idle` 不顯示（只在縮圖標 🔄）；`countdown` 顯示秒數與「取消」（倒數期間在分頁打字或按取消都會取消）；`clearing` / `starting` / `waiting-draft` / `waiting-declare` 說明換新中 Worker 通知先保留、等新塔台宣告；`stalled` / `failed` / `clear-timeout` 改警告樣式，`failed` 且 hold 已放、`clear-timeout` 有「關閉」（同一個 `-cancel`，主機當 `dismissed`）。🔴 不搶焦點、不攔 xterm 鍵盤：沒有任何鍵盤 listener，按鈕 `tabIndex=-1`、`onMouseDown` preventDefault（同「捲動至底部」按鈕）；文字只用 React 文字節點。每 250 ms 重算秒數（無條件進位）。
- **縮圖**（`src/components/TowerNewConversationThumbnailOverlay.tsx`，`TerminalThumbnail` 接線）：標題列標記 `🔄`（進行中）/ `🔄!`（`stalled`、`failed`、`clear-timeout`），只有 tooltip、沒有點擊；`countdown` 時預覽區中央半透明秒數覆蓋層，🔴 `pointer-events: none`，點它照樣切換分頁（`.thumbnail` 只在倒數時加 `tower-new-conv-countdown` → `position: relative`）。
- **「📨 待送」**：原因 `new-conversation` 有自己的文字（`notifyHoldReasonKey` → `notifyHold.reasonNewConversation`，待辦分頁的保留提示也用它）；「立即送出」只在原因是 `new-conversation` **且**該分頁的換新事件 `stalled: true` 時出現（tooltip `notifyHold.sendNowNewConversationTooltip`），其他階段不顯示；`NOTIFY_HOLD_SKIPPABLE_REASONS` 不變。
- **等待安靜與取消原因（BUG-265 / T1072）**：`waiting-quiet` 橫幅顯示「倒數結束：等分頁輸出停止後送 /clear（最多再等 N 秒）」＋「取消」（秒數同倒數：事件 `remainingMs`＋本視窗單調時鐘）；縮圖 `🔄` 加 tooltip `thumbWaitingQuiet`，🔴 秒數覆蓋層只在 `countdown`（`.thumbnail` 的 `tower-new-conv-countdown` 也只在倒數）。被 `/clear` 前守門取消（`TOWER_NEW_CONV_GUARD_CANCEL_REASONS`：`output-active`、`turn-active`、`prompt`、`menu`、`draft`、`no-window`、`not-eligible`）→ store 對**本視窗看過的那次換新**留通知 `TOWER_NEW_CONV_CANCEL_NOTICE_MS` = 30 s（本視窗計時器；同分頁新的換新事件取代它），橫幅改警告樣式顯示「自動換新對話已取消（原因），對話沒有被清掉：仍要換新請自己輸入 /clear」＋「關閉」（只清本視窗、不呼叫主機），並發一次 `cancelled` 系統通知（同下列機制，只在持有分頁的視窗）。🔴 使用者自己取消 / 打字、關閉設定、新回合、session 改變、PTY 結束、recovery、完成都不留通知。唯一實作 `towerNewConversationGuardCancelReason` / `getTowerNewConversationNotice` / `dismissTowerNewConversationNotice` / `towerNewConversationCancelReasonKey`（store）。
- **系統通知**：store 對即時事件算一次提醒（`towerNewConversationAlertOf`：變成 `stalled`、進入 `failed`、進入 `clear-timeout`、被守門取消（`cancelled`，BUG-265），各只在轉換那一次），`App.tsx` 經 `deliverTowerNewConversationAlert` 只在持有該分頁的視窗（`ownsTerminalForCloseRequest`）發 `Notification`：主視窗與 detached 視窗都收到事件，但只有一個發。拉回的 list 不發（視窗重載不重發）。日誌 `[tower-new-conv] alert shown terminal=<id> kind=<kind> held=<bool>`。
- **Settings → 進階「塔台自動換新對話」**（`src/components/TowerNewConversationSettingsSection.tsx`，`SettingsPanel` 用量限制區塊之後）：開關（預設關）、Context 門檻 %（5～95，說明照 D699：以生效 auto-compact 視窗為 100%，BAT 只存、由塔台讀）、閒置分鐘（1～240）、倒數秒（5～600）；關閉時三個數字欄停用。🔴 範圍外或非整數（空字串、小數、`1e1`）不存並在欄位下顯示 `towerNewConversation.settingsInvalid`，不夾到範圍內；setter `settingsStore.setTowerAutoNewConversation` / `setTowerAutoNewConversationNumber`（後者再驗一次，不合法回 `false`、不存）。
- **三語**：`towerNewConversation.*`（en / zh-TW / zh-CN 同一組鍵）、`notifyHold.reasonNewConversation`、`notifyHold.sendNowNewConversationTooltip`；停滯分鐘數由 `TOWER_NEW_CONV_DECLARE_STALL_MS` 帶入。
- 已知限制：停滯但「📨 待送」沒有任何保留項目時沒有「立即送出」可按（主機的 `sendNow` 也需要佇列），等新塔台宣告或 PTY 結束；遠端視窗重新連線後不重拉 list（下一個事件才更新，同「📨 待送」）。
- 驗證：`src/components/__tests__/tower-new-conversation-ui.test.tsx`（store 訂閱與初始 list、單調時鐘倒數、取消鈕、縮圖覆蓋層不擋點擊、停滯時「立即送出」、只在持有視窗發一次、Settings 範圍驗證與預設關、三語）。

## 日誌

- `[tower-new-conv] scheduled|refused|waiting-idle|countdown|waiting-quiet|waiting-quiet ended|sending /clear|clear confirmed|clear-timeout|waiting-draft|sending launch command|launch command taken|stalled|failed|tower declared|ended …`：只記 terminal id、階段、原因代號、秒數、`now`、session id 前 8 碼；不記任何輸入內容。
- `[notify-hold] swap-hold on|off|stalled|resumed|released …`、`[notify-hold] system-line sent|write-failed|no-receiver … len=<n>`：只記 id、長度、原因。
- `bat-scripts.log`：helper 的 `new-conversation` 事件只記 `now`、`countdownSeconds`、結果代碼、原因代號。

## 已知限制

- 只支援 Claude 塔台（codex / agy → `NOT_ELIGIBLE not-claude`）；BAT hooks 不是 `ok`（手打 `claude`、自訂 `--settings` 等）→ `hooks-not-ok`。
- `clear-timeout` 後需使用者手動打 `/control-tower`（不做晚到補送）。
- 閒置與「PTY 安靜 5 s」以 PtyManager 的牆鐘時間比較（和 `--close-worker` 的安靜判斷一致）；冷卻與控制器自己的等待（含 `waiting-quiet` 的 30 s 上限）用單調時鐘。
- `waiting-quiet` 分不出重畫與真的輸出：沒有回合卻持續輸出 30 s 以上的分頁（例：背景工作一直印字）照舊取消 `output-active`，由橫幅 / 系統通知告訴使用者手動 `/clear`。被取消後 CT 不會收到通知（同其他取消）。
- 取消通知只在本視窗記憶體、30 s 後消失；視窗重載或遠端視窗斷線期間發生的取消不會補顯示。Terminal Server recovery 重建的分頁 `createdAt` 是重建時間。
- 遠端視窗的倒數由主機量 `remainingMs`，網路延遲讓視窗顯示晚一點點，不影響主機何時送 `/clear`。
- 已驗證（T1066 e2e N4，內嵌 claude 2.1.331）：補全清單同時有 `control-tower` 與 `control-tower-guide` 時，Enter 執行的是 `/control-tower`。claude 改補全行為時重跑 `e2e/t1066-tower-new-conversation.spec.ts`。

## 驗證

- BUG-265 / T1072：`electron/__tests__/tower-new-conversation.test.ts`「waiting-quiet」（重畫後等安靜再送、持續輸出後安靜、到上限取消、等待中各取消來源、重跑守門、其他守門不符照舊立即取消、`13`）；`src/components/__tests__/tower-new-conversation-ui.test.tsx`「BUG-265」（等待橫幅與秒數、縮圖不顯示秒數、取消通知與到時消失、「關閉」不呼叫主機、不該提示的原因不提示、三語文字）；e2e N9（倒數最後 4 秒切到別的分頁再切回＋縮放視窗 → `waiting-quiet` → `result=quiet` → 完整換新）。
- 單元：`electron/__tests__/tower-new-conversation.test.ts`（各階段、取消來源、守門、`13` 語意、`waiting-declare` 只被同 PTY 新宣告放行、停滯出口、`clear-timeout` 不補送、handler、日誌）、`electron/__tests__/notify-hold-swap-hold.test.ts`（swap hold 原因順序、FIFO、已送文字的 Enter、「立即送出」出口、`sendSystemLine`）、`electron/__tests__/bat-terminal-new-conversation.test.ts`（exit code / stdout / stderr、helper 實際送出的 payload 經 `authorizeHelperInvoke` 與真 handler、用法錯誤）、`electron/remote/__tests__/helper-capability.test.ts`（白名單）、`electron/__tests__/tower-role-restore.test.ts`（宣告次數）、`scripts/__tests__/bat-mcp.test.mjs`（whoami 欄位，仍唯讀）。
- headless 端到端：`electron/remote/__tests__/headless-new-conversation-e2e.test.ts`（真 RemoteServer、helper 在 PTY 內：whoami 欄位、`11`、`12 not-contract-tower / hooks-not-ok`、`--countdown` 過權限層、Worker `Forbidden`）。
- e2e（T1066，隔離實例＋內嵌 claude＋fake API，Windows，先 `npx vite build`）：`e2e/t1066-tower-new-conversation.spec.ts` N1～N9——`11` 與 whoami 欄位、倒數中打字取消（`user-input`，不送 `/clear`）、取消鈕（`user-cancel`，焦點不動）、完整換新（`/clear` → `/control-tower`，不是 `-guide`）→ `--set-role` 放行、換新期間 Worker 通知保留到宣告、120 s 停滯 →「立即送出」、Worker `Forbidden`、門檻設定與範圍外不存、N9 倒數尾端切分頁＋縮放視窗仍完成換新（BUG-265）。真人實機（使用者裁示略過）原本列的項目：本機與遠端視窗各一次——`--now` 倒數→打字取消、按鈕取消；`--now --countdown 10` 走完 `/clear` → `/control-tower` → `--set-role` 放行；換新期間 Worker 回報、確認新塔台宣告後才送；`--set-role` 遲遲不來時「立即送出」可放行；Worker 分頁呼叫 → exit 1 `Forbidden`。
