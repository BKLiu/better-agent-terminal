---
schema_version: 1
schema_kind: workorder
id: T1051
title: "研究：外部 PR #25（塔台自動換新對話 `--new-conversation`）只當參考，比對 BAT 規則與給 CT 的提案，提出自行實作的設計與拆單"
type: research
status: DONE
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-06T20:51:17+08:00"
started_at: "2026-12-06T20:53:18+08:00"
updated_at: "2026-12-06T20:58:52+08:00"
completed_at: "2026-12-06T20:58:52+08:00"
session_ids:
  - "5f5b834d-7bfe-496c-9d36-9fee8d5327dc"
depends_on: []
related:
  - "外部 PR `gowerlin/better-agent-terminal#25`（branch `feat/tower-auto-new-conversation`，41 檔、+3981 / −24）；使用者裁示「參考作法，而不是直接合併」（D701）"
  - "CT HANDOVER：BMad-Guide `_ct-workorders/_handover-2026-12-06-bat-tower-auto-new-conversation.md`；BAT 回覆 `_ct-workorders/_reply-2026-12-06-bat-tower-auto-new-conversation.md`（§3 介面提案、異議 1～3、追記 18:11 / 18:34）；D697 / D698 / D699"
  - "CLAUDE.md「塔台等使用者回答時保留 Worker 通知」（`NotifyHoldController`）、「塔台分頁標題」（`--set-role`、契約 v2 閘門）、「blocked 狀態偵測」、「BAT hooks 狀態」、「helper 唯讀查詢 channel」、「遠端 Tower 通知」（`HELPER_CHANNEL_ROLES`）、「BAT MCP shim」（全唯讀）"
affects_files:
  - _ct-workorders/T1051-research-pr25-tower-auto-new-conversation.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀研究：只能寫本工單檔（`git commit --only _ct-workorders/T1051-research-pr25-tower-auto-new-conversation.md`）。不改產品程式、不改 `_ct-workorders/_*` 檔。不切分支、不 checkout PR、不 merge / cherry-pick、不 push。"
  - "🔴 讀 PR 只用唯讀指令：`gh pr view 25 -R gowerlin/better-agent-terminal`、`gh pr diff 25 -R gowerlin/better-agent-terminal`（輸出寫到 session scratchpad 再讀）；`gh` 一律帶 `-R gowerlin/better-agent-terminal`。🔴 不在 PR 留言、不 review、不改 label、不關閉 PR（對外動作由使用者決定）。"
  - "🔴 不執行 PR 的程式碼（不 build、不跑它的測試）：只讀 diff。"
  - "🔴 隱私（公開 repo，D176）：回報區稱「外部作者」，不寫 GitHub 帳號；不貼權杖、env 值、家目錄（寫 `<使用者資料夾>`）。引用 PR 程式碼只引必要的幾行。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1051 — 研究：外部 PR #25（塔台自動換新對話）只當參考

## 研究目標

外部作者依使用者要求，把候選 #1「塔台自動換新對話」開成 PR #25。使用者裁示：**參考 PR 的作法，不直接合併**（D701）。本單讀 PR 的 diff，對照 BAT 現有規則與 BAT 已回覆 CT 的提案，寫出 BAT 自己實作的設計與拆單建議。

要回答：

1. **PR 的作法摘要**：流程（`--new-conversation` → 等閒置 / 冷卻 → 倒數橫幅 → 送 `/clear` → 等 `SessionStart` 新 session id → 送 `/control-tower`）、`swapHold`（或同等機制）怎麼保留 Worker 通知、何時放出；設定項、IPC / helper channel、MCP 變更、UI 元件；新增模組 `electron/tower-new-conversation.ts` 的狀態機。
2. **和 BAT 給 CT 的提案的差異**（回覆稿 §3、異議、追記）逐項列表，每項寫「採用 PR / 採用提案 / 另議」與理由。至少涵蓋：
   - exit code：PR 是 `0` / `3` NOT_FOUND / `10` DISABLED / `11` UNSUPPORTED / `12` COOLDOWN / `13` IN_PROGRESS / `1`；提案是 `0` / `13` ALREADY_SCHEDULED / `11` DISABLED / `12` NOT_ELIGIBLE / `1`。CT 只分 `0`、`13`、其他（`13` 一律「已在排程、不重送」）——PR 的 `13` 語意是否相容、要不要改成提案。
   - stdout 契約（提案：最後一行 `  new-conversation: scheduled (countdown <秒>s, source <settings|tower>)`）。
   - `bat_whoami` 的 `towerAutoNewConversation: { enabled, contextThresholdPct, idleMinutes, countdownSeconds }`（D699 承諾：`contextThresholdPct` 以生效 auto-compact 視窗為 100%、名稱與整數 5～95 範圍不變）。
   - 通知保留的解除條件（Q-5：以同分頁新的 `--set-role tower` 為準，不是只看 `SessionStart`）。
   - 異議 2（「打字可取消」未證實 → 倒數橫幅的取消鈕）、異議 3（送 `/clear` 前另確認塔台不是 `blocked`）。
   - Q-6（只送 `/control-tower`、不附加文字）、Q-7（`--now` 跳過閒置與冷卻、倒數照跑）、Q-8（不升 `bat_contract`）。
3. **和 BAT 不變式的衝突或風險**（逐條對 CLAUDE.md 小節）：`NotifyHoldController` 既有規則（T0788 / T0904 / T0965 / T0968 / T1021，`notify-hold.test.ts` 不改）、`HELPER_CHANNEL_ROLES` 權限預設拒絕、BAT MCP 全唯讀（`bat-mcp.mjs` 的改動是否只加唯讀欄位）、`registerHandler` 執行期不驗參數、`pty:write` `{ auto: true }`、使用者輸入取消的判斷（`isTerminalAutoReply`）、headless parity、proxied channel、`Dialog` / Esc 規則（若有對話框）、i18n 三語、`settings.json` 整份 `save()`、detached 視窗。PR 改到的既有測試（`terminal-attention.test.ts`、`terminal-blocked-state.test.ts`、`tower-role-restore.test.ts`、`helper-capability*.test.ts`、`headless-parity.test.ts`、`proxied-channels-binding.test.ts`）各改了什麼、是否放寬既有守門。
4. **可直接參考 / 要改寫 / 不採用**的部分（以檔案或函式為單位）。
5. **推薦設計與拆單**：每張實作單的範圍、`affects_files`、驗收（含 `npm run typecheck` = 0、`npm run typecheck:electron` = 0、相關單元測試、要不要實機驗收）、是否 worktree 隔離、是否要先通知 CT（介面若和回覆稿不同）。附 CLAUDE.md 與 `docs/agent-guide/` 要新增的小節大綱（CLAUDE.md 只寫 3～12 行，T0595）。
6. **給 CT 的介面定稿草案**：一張表（指令、參數、exit code、stdout 最後一行、`bat_whoami` 鍵），塔台會拿去通知 BMad-Guide 塔台。

## 已知資訊

- PR 描述：預設關閉；設定 context 門檻 25（5～95，只存不判斷）、閒置等待 30 分（1～240）、倒數 60 秒（5～600），超出範圍在 UI / store / config reader / IPC 各層拒絕；只對已宣告契約 v2、hooks 正常的 Claude 塔台分頁本身；拒絕 Codex / Antigravity / Worker / shell 分頁；送 `/clear` 前檢查設定仍開啟、資格、沒有進行中回合 / 提示 / 選單 / 草稿、視窗可送 Enter、PTY 連續安靜 5 s；等待與倒數期間任何使用者輸入或橫幅取消鈕會取消。
- 候選文件（使用者本機 `D:/Downloads/2026-12-06-upstream-merge-candidates.md`）有候選 #1 的原始描述，可對照。

## 調查範圍

- PR #25 的描述與 diff（唯讀）、BAT 原始碼與 docs（只讀）、上列 HANDOVER / 回覆稿。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE（研究完成，結論可直接開實作單）
- **完成時間**：2026-12-06T20:58:52+08:00
- **session_id**：5f5b834d-7bfe-496c-9d36-9fee8d5327dc
- **落點檢查**：PASS。C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 PASS；C-3 不適用（`affects_files` 只有本工單）；C-2 無 `branch` 欄位。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_HOME` 未設（非 worktree）。
- **環境**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；通知變數齊全（`BAT_REMOTE_TOKEN` 已設定）。

### 結論摘要（給塔台）

1. **PR 整體方向正確，可大量參考**：控制器不 import electron、Electron 與 headless 共用；預設關閉；只對自己的分頁、只送固定的 `/clear` 與 `/control-tower`；送 `/clear` 前有完整守門（設定、資格、回合、`blocked`、選單、草稿、PTY 安靜 5 s、有視窗可送 Enter）；`swapHold` 掛在 `NotifyHoldController` 上、FIFO 放出；測試以真的 `NotifyHoldController` 驅動。
2. **不能直接合併**，有 1 個確定的錯誤、2 個會改到既有行為的地方、和 3 處跟 BAT 給 CT 的提案不一致：
   - 🔴 **`--countdown` 實際用不了**：helper 送 `{ countdownSeconds }`，但 `authorizeHelperInvoke` 的 `terminal:new-conversation` 分支只允許 `now` 這個鍵，其他鍵一律 `invalid-payload`（`electron/remote/remote-server.ts` 對 helper 權杖一律先過這一關）→ `Forbidden: invalid-payload`、exit 1。PR 的 helper 測試用假的 remote、沒經過權限層，capability 測試也只測了 `now`，所以沒抓到。
   - 🔴 **改到既有 Worker 通知的行為**：`electron/main.ts` 把 `NotifyHoldController` 的 `emitKeypress` 從「一律回 `true`」改成「視窗數 > 0 或有遠端接收者」。這影響所有 T0788 保留通知的 Enter（回 `false` 時整筆以 `no-receiver` 丟掉）。屬範圍外的行為改變，不採用；新功能自己的送出檢查改用控制器的 `canDeliver`。
   - 🟡 **放寬了一個 source guard**：`tower-role-restore.test.ts` 由逐字 `toContain` 改成寬鬆的 `toMatch` 正則。自行實作時改成逐字比對新的區塊。
   - 與提案不一致：通知放行時機（PR 看 `user-prompt-submit`，提案 Q-5 看新的 `--set-role tower`）、exit code 編號與 `13` 的語意、stdout 最後一行。見下面〈二〉。
3. **建議**：依 D701 自行實作，分 3 張實作單＋1 張實機驗收單；主機端的介面與提案只有「相加」的差異（多 exit `3`、`NOT_ELIGIBLE` 多兩個原因、異議 3 由「延後」改為「取消」），CT 只分 `0` / `13` / 其他，CT 不用改；仍建議主機端實作單合併後、發版前把〈六〉的定稿表通知 BMad-Guide 塔台。

### 一、PR 作法摘要

PR #25：41 檔、+3981 / −24，外部作者；只有程式與測試，沒有 `docs/` 與 CLAUDE.md。程式註解的決策編號 `D1287` 是外部分支自己的編號，不是 BAT 的。

**流程（`electron/tower-new-conversation.ts`，915 行，`TowerNewConversationController`）**

| 階段 | 做什麼 | 離開條件 |
|---|---|---|
| `waiting-turn` | 等呼叫的那一回合結束（`isAgentTurnActive`，經 `onBlockedChange`） | 回合結束 → 下一階段 |
| `waiting-idle` | 等使用者在該分頁閒置滿 `idleMinutes`（`getLastUserInputAt`，沒輸入過就用新加的 `PtyManager.getCreatedAt`）；`--now` 跳過 | 計時到 → `countdown` |
| `countdown` | 倒數 `countdownSeconds`（`--countdown` 覆寫，`source: tower`） | 到時 → 送 `/clear` 前守門 |
| 守門 | 設定仍開、資格仍符、沒有回合、`getBlockedState === null`、選單沒開、沒有草稿、PTY 已安靜 5 s（`TOWER_NEW_CONV_OUTPUT_QUIET_MS`）、有視窗可送 Enter | 任一不符 → **取消**（不送 `/clear`）；沒有視窗 → `failed(no-client)` |
| `clearing` | 開 `swapHold`、記下 `sessionIdBeforeClear`、`sendSystemLine('/clear')` | 30 s 內 `SessionStart` 換了 session id → 等 500 ms → `starting`；逾時 → `clear-timeout`（放掉 hold；使用者沒打字時繼續看晚到的 session 變化，變了就自動補送啟動指令） |
| `waiting-draft` | 輸入框有草稿、提示 / 選單 / 回合進行中 → 等草稿清掉＋安靜 1 s（**hold 不放**） | → `starting` |
| `starting` | `sendSystemLine('/control-tower')`，等 `user-prompt-submit`（或 `--set-role`）確認 | 確認 → 完成、放掉 hold、記冷卻起點；30 s 沒確認或送不出去 → `failed(start-failed / no-client)`，**hold 保留**直到 `--set-role tower` 或 PTY 結束 |

- **取消（`/clear` 之前）**：該分頁的使用者鍵盤輸入（`onUserInput`，在 `pty:write` 的 `fromUser && !isTerminalAutoReply` 分支內）、橫幅取消鈕、新回合（`user-prompt-submit` 或回合開始，含 Worker 通知送進塔台）、session id 改變、PTY 結束 / 重建、Terminal Server recovery。滑鼠點擊不取消。
- **冷卻**：同一分頁完成後 30 分鐘內再要求（沒有 `--now`）→ `COOLDOWN`。
- **`swapHold`（`electron/notify-hold.ts` +96 行）**：`setSwapHold(id, on)` 記在 `swapHolds` 集合；`reasonFor` / `headHold` 多一個保留原因 `new-conversation`（helper 通知與待辦分頁回答都保留）；不在 `NOTIFY_HOLD_SKIPPABLE_REASONS`，「立即送出」越不過；關掉時重新排程，佇列照 FIFO 與既有規則送出。`sendSystemLine(id, text)`：檢查 PTY、契約 2 塔台、提示 / 選單、草稿 → `pm.writeWithResult` 寫文字（主行程直接寫，不經 `pty:write`，不算使用者輸入）→ 開原子窗 → 等 `NOTIFY_HOLD_ENTER_DELAY_MS` → `emitKeypress` 送 Enter（renderer `dispatchEnter`，`{ auto: true }`）→ 等原子窗關閉。
- **設定**（Settings → 進階，預設關）：`towerAutoNewConversation`、`…ContextThresholdPct`（25，5～95，只存）、`…IdleMinutes`（30，1～240）、`…CountdownSeconds`（60，5～600）。UI / store 拒絕範圍外的值；主機讀取時範圍外的值改用預設值（不是拒絕）。每次要求與送 `/clear` 前都重讀 `settings.json`（headless：`host.getSettings()`）。
- **channel**：`terminal:new-conversation`（helper，`HELPER_CHANNEL_ROLES` = `['tower']`；handler 只用 `ctx.helper.terminalId`，不收目標 id 與文字）；`terminal:new-conversation-list` / `-cancel`（renderer，proxied，handler 拒 `ctx.helper`）；事件 `terminal:new-conversation-status`（proxied，只有 id / 階段 / 期限 / 旗標）。`PATH_FREE_*`、`headless-parity`、`proxied-channels-binding` 的例外表都有補。
- **MCP**：`bat_whoami` 對 `role === 'tower'`（已宣告的塔台，不限契約 / agent）多 `towerAutoNewConversation: { enabled, contextThresholdPct, idleMinutes, countdownSeconds }`，`enabled: false` 也回數字；工具描述與 `summarize` 只多這個欄位，仍全唯讀。
- **helper**：`bat-terminal.mjs --new-conversation [--now] [--countdown <秒>]`，不能和其他模式 / 建立選項 / `--notify-id` 合用；exit `0` / `3` NOT_FOUND / `10` DISABLED / `11` UNSUPPORTED / `12` COOLDOWN / `13` IN_PROGRESS / `1`；stderr `new-conversation: <CODE>`；stdout `✓ New conversation scheduled: <id>`、`  phase: <階段>`、`  now: true`。
- **UI**：`TowerNewConversationBanner`（分頁上方浮動列、倒數與取消鈕、失敗時發系統通知）、`TowerNewConversationThumbnailOverlay`（縮圖中央半透明倒數，不擋點擊切換）、縮圖 `🔄` / `🔄!` 標記、`TowerNewConversationSettingsSection`、`tower-new-conversation-store`（訂閱事件＋掛載時拉一次 list）、三語 i18n 各 31 行、「📨 待送」原因文字 `notifyHold.reasonNewConversation`。

### 二、和 BAT 給 CT 的提案的差異

| 項目 | PR | 提案（回覆稿 §3、異議、追記） | 判定 | 理由 |
|---|---|---|---|---|
| exit code 編號 | `10` DISABLED、`11` UNSUPPORTED、`12` COOLDOWN、`13` IN_PROGRESS、`3` NOT_FOUND、`1`（含 NO_CLIENT） | `11` DISABLED、`12` NOT_ELIGIBLE、`13` ALREADY_SCHEDULED、`1` | **採用提案**，另保留 `3` NOT_FOUND | 提案已交給 CT 且寫了「BAT 照這個分法實作」。CT 只分 `0` / `13` / 其他，所以兩邊編號對 CT 都不出錯，但文件與 stderr 代碼要和已交出去的一致。COOLDOWN、NO_CLIENT 併入 `12 NOT_ELIGIBLE <原因>`（`cooldown`、`no-window`）。`3` 在 helper 是各模式通用的 NOT_FOUND，保留，CT 視為「其他」 |
| `13` 的語意 | 只在 `/clear` 之後（`clearing` / `waiting-draft` / `starting`）或 hold 未放時回 `13`；等回合 / 閒置 / 倒數中再呼叫會**取代**舊排程並回 `0`（倒數重來） | 已有一次排程（含倒數中）一律 `13` | **採用提案** | CT 把 `13` 當「已在排程、不重送」。PR 的作法讓重複呼叫把倒數歸零，使用者看到的倒數會跳。例外：`clear-timeout`、`failed` 且 hold 已放 → 視為沒有排程，可以再要求（回 `0`） |
| stdout | `✓ New conversation scheduled: <id>` / `  phase:` / `  now:` | 最後一行 `  new-conversation: scheduled (countdown <秒>s, source <settings\|tower>)` | **採用提案**（PR 的前幾行可保留） | 已交給 CT 的格式；CT 雖只看 exit code，最後一行仍是承諾 |
| stderr 代碼 | `DISABLED` / `UNSUPPORTED` / `COOLDOWN` / `IN_PROGRESS` / `NO_CLIENT` / `TIMEOUT` / `FORBIDDEN` … | `ALREADY_SCHEDULED` / `DISABLED` / `NOT_ELIGIBLE <原因>` | **採用提案** | 同上 |
| `bat_whoami` 鍵 | `towerAutoNewConversation: { enabled, contextThresholdPct, idleMinutes, countdownSeconds }`，只給已宣告塔台，關閉時仍回數字 | 同（Q-2；D699：名稱、整數 5～95 不變，以生效 auto-compact 視窗為 100%） | **採用 PR**，補語意 | 和提案一致。MCP 工具描述與 docs 要補 D699 的語意（與 status line `used_percentage` 同基準、BAT 只存不判斷）；PR 的 i18n 說明「由塔台決定何時換新對話」也改成同一句 |
| 通知保留的解除（Q-5） | `user-prompt-submit`（`/control-tower` 被 claude 收下）就放行；`--set-role` 只在 `failed` 後補救 | 同一 PTY 送出 `/control-tower` 之後收到的 `--set-role tower` 才放行，`SessionStart` 不算 | **採用提案** | 收下 `/control-tower` 時新塔台還在讀狀態檔，這時送進 Worker 通知正是 CT 擔心的情況。實作：`user-prompt-submit` 只把階段推進到 `waiting-declare`（hold 不放），`PtyManager.setTerminalRole` 每次呼叫都會 `notifyTowerRoleChange`（已查證，同值重宣告也會觸發）→ 在 `waiting-declare` / `failed` 收到才放行。放行後照 T0788 / T0904 規則送（`draft`、`reading`、提示照樣擋） |
| 一直等不到 `--set-role` | `failed` 後 hold 保留，「立即送出」越不過，只有 `--set-role` 或 PTY 結束才放 | 繼續保留、發系統通知、使用者可在「📨 待送」按「立即送出」；不設逾時自動送出（D228） | **採用提案** | 回覆稿已向 CT 承諾使用者有手動出口。做法：`waiting-declare` 超過一段時間（建議 120 s）或 `failed` → 橫幅＋系統通知；此時「立即送出」可結束 swap hold（只限這兩個狀態；`clearing` / `waiting-draft` / `starting` 仍不可跳過） |
| 打字可取消（異議 2） | 已實作：`/clear` 之前，該分頁的鍵盤輸入取消（不含終端自動回應、滑鼠）；有單元測試 | 未證實，CT 先寫「按取消鈕」 | **採用 PR**，實機驗收後再通知 CT | 程式與測試都支持。實機驗收通過後，定稿表寫「倒數期間在塔台分頁打字或按取消鈕都會取消」 |
| 送 `/clear` 前確認不是 `blocked`（異議 3） | 已實作，但是**取消**而不是延後（還加了選單、草稿、PTY 安靜 5 s） | 延後、不清掉對話 | **採用 PR（取消）** | 兩者都不會清掉對話；取消比延後少一個等待狀態、也不會在使用者回答完後突然 `/clear`。CT 端不受影響；定稿表註明「改為取消」 |
| 送出的指令（Q-6） | 固定 `/clear`、`TOWER_LAUNCH_PROMPT`（= `/control-tower`），不附加文字 | 同 | **採用 PR** | 仍要實機確認 Enter 執行的是 `/control-tower`、不是補全清單選中的 `/control-tower-guide`；`/clear` 同樣確認 |
| `--now` / 冷卻（Q-7） | `--now` 跳過閒置與冷卻，仍等回合結束、倒數照跑；`--countdown` 覆寫單次 | 同 | **採用 PR**（修權限層的錯） | 見〈三〉第 1 點 |
| 契約版本（Q-8） | 不動 `bat_contract`、`inbox_features` | 同 | **採用 PR** | — |
| `clear-timeout` 後看晚到的 session 變化並自動補送 | 有 | 沒提 | **另議（建議拿掉）** | 為了 `/clear` 超過 30 s 的少見情況多一條自動送出路徑，狀態機複雜度高；逾時就放掉 hold、通知使用者手動打 `/control-tower`，和提案 §3「重新啟動失敗」的處理一致 |

### 三、和 BAT 不變式的衝突或風險

| CLAUDE.md 小節 / 規則 | PR 的情況 | 判定 |
|---|---|---|
| 遠端 Tower 通知：`HELPER_CHANNEL_ROLES` 預設拒絕 | 只加 `terminal:new-conversation: ['tower']`；`authorizeHelperInvoke` 另檢查參數形狀，`-list` / `-cancel` 不進表、handler 拒 helper | 方向正確；🔴 參數白名單漏了 `countdownSeconds`（〈結論摘要〉2），要補鍵並加一個「helper 實際送出的 payload 經過 `authorizeHelperInvoke`」的測試 |
| `registerHandler` 執行期不驗參數 | handler 自己收窄（只收 `now` 布林、`countdownSeconds` 整數 5～600，其他鍵 `INVALID_ARGS`），身分只取 `ctx.helper` | 符合 |
| BAT MCP 全唯讀 | `bat-mcp.mjs` 只改 `bat_whoami` 的描述與 `summarize`，沒有新 tool、`readOnlyHint` 不變 | 符合 |
| 塔台等使用者回答時保留 Worker 通知（T0788 / T0904 / T0965 / T0968 / T1021） | `notify-hold.ts` 只相加（新集合、新原因、新方法），`notify-hold.test.ts` 沒改；但 `main.ts` 改了 `emitKeypress` 的回傳值 | 🔴 `emitKeypress` 的改動不採用（影響既有通知的 Enter）。`swapHold` 在 `reasonFor` 排在提示原因**之前**、在 `headHold` 排在提示原因**之後**，兩處順序不一致，改成一致（建議都排在提示之後，讓「📨 待送」顯示的是更急的原因） |
| `pty:write` `{ auto: true }`、使用者輸入的判斷（`isTerminalAutoReply`） | `/clear`、`/control-tower` 的文字由主行程 `writeWithResult` 寫、Enter 走 renderer 的 `{ auto: true }`，都不算使用者輸入；取消只在 `fromUser && !isTerminalAutoReply` 分支 | 符合。`handlers/pty.ts` 把 `deps.onUserInput` 移到 `notifyHold.onUserInput` 之後（為了讓控制器讀到更新後的草稿狀態）；目前 `onUserInput` 唯一的使用者是用量限制排程，順序與它無關，可接受；沒有 source guard 釘這個順序 |
| headless parity | 控制器與 handler 註冊共用；headless 另接了 `onClaudeSessionChange`、`onTowerRoleChange`（原本 headless 沒接這兩個），`canDeliver` 用 `keypressReceivers` | 符合 |
| proxied channel | `-list` / `-cancel` 進 `PROXIED_CHANNELS`、狀態事件進 `PROXIED_EVENTS`、`PATH_FREE_*` 有理由 | 符合 |
| 終端分頁不比主行程時間（T0694、T0971「renderer 不比時間」） | 橫幅以主機的 `deadlineAt`（主機 `Date.now()`）減 renderer 的 `Date.now()` 算剩餘秒數 | 🟡 遠端視窗時鐘不同就算錯。改成事件帶 `remainingMs`，renderer 收到時以自己的單調時鐘倒數 |
| 主機計時用牆鐘（BUG-171 教訓） | 閒置、冷卻、PTY 安靜都用 `Date.now()`（和 `PtyManager.lastUserInputAt` / `lastOutputAt` 同一個時鐘） | 🟡 可接受（和 `--close-worker` 等安靜判斷一致）；冷卻與控制器自己的計時改用單調時鐘 |
| Dialog / Esc 規則 | 沒有 Dialog（橫幅、縮圖覆蓋層），不涉及 `ModalOverlay` | 不適用 |
| i18n 三語 | en / zh-CN / zh-TW 各 31 行，鍵一致 | 符合；說明文字要跟著〈二〉的改動改（打字取消、門檻語意、`--set-role` 才放行） |
| `settings.json` 整份 `save()` | 四個 setter 都經 `settingsStore` 的 `save()`；主機每次重讀 | 符合（沿用用量限制自動繼續的作法） |
| detached 視窗 | 橫幅掛在每個 `TerminalPanel`，事件送到所有視窗；設定只在父視窗 | 🟡 失敗時的系統通知由每個掛載的橫幅各發一次，主視窗＋detached 都開著時會重複；改由單一位置發（比照 T0904 提醒「持有該分頁的視窗」） |
| 不回歸：既有測試的改動 | `terminal-attention.test.ts`：逐字字串多一行（守門沒放寬）；`terminal-blocked-state.test.ts`：channel 數 19 → 20（預期）；`helper-capability.test.ts`：白名單表＋1 行、新增一個測試；`helper-capability-restricted.test.ts`：多一個被拒的呼叫（更嚴）；`headless-parity` / `proxied-channels-binding`：例外表各多一列附理由；`tower-role-restore.test.ts`：`toContain` 逐字 → 寬鬆 `toMatch` 正則 | 🟡 只有 `tower-role-restore` 放寬，自行實作時改回逐字比對 |
| `PtyManager` 共用程式 | 多 `createdAt`（三個 `instances.set` 都加）與 `getCreatedAt` | 符合（只相加）。Terminal Server recovery 重建時 `createdAt` 是重建時間，閒置錨點會往後，可接受 |

### 四、可直接參考 / 要改寫 / 不採用

| 檔案 / 函式 | 判定 | 說明 |
|---|---|---|
| `electron/tower-new-conversation.ts` `checkTowerNewConvEligibility` | 直接參考 | 原因文字改成 `NOT_ELIGIBLE` 的原因代號 |
| 同檔 `TowerNewConversationController` | 要改寫 | 保留階段、守門、取消來源與 `waiting-draft`；改：`13` 語意、`waiting-declare`（Q-5）、拿掉 late-clear 自動補送、冷卻用單調時鐘、事件帶 `remainingMs`、`failed` / `waiting-declare` 過久時允許「立即送出」結束 hold |
| 同檔 `registerTowerNewConversationHandlers` | 直接參考 | 拒絕代碼改成 `NOT_ELIGIBLE` |
| `electron/notify-hold.ts` `setSwapHold` / `isSwapHeld` / `sendSystemLine` | 直接參考（小改） | `reasonFor` / `headHold` 順序一致；「立即送出」在 swap 停滯時的出口 |
| `electron/main.ts` 的 `emitKeypress` 改動 | **不採用** | 範圍外的行為改變 |
| `electron/main.ts` / `headless-entry.ts` 其他接線 | 直接參考 | `onTowerRoleChange` 改成帶 id 的區塊；source guard 逐字更新 |
| `electron/handlers/pty.ts` 順序調整 | 直接參考 | — |
| `electron/pty-manager.ts` `createdAt` / `getCreatedAt` | 直接參考 | — |
| `electron/remote/helper-capability.ts` | 要改寫 | 允許 `countdownSeconds`（整數 5～600），其他照 PR |
| `protocol.ts` / `path-aware-channels.ts` / `terminal-query-handlers.ts` | 直接參考 | — |
| `scripts/bat-terminal.mjs` 參數解析與互斥檢查 | 直接參考 | — |
| 同檔 `runNewConversation` 的輸出與 exit code | 要改寫 | 依〈六〉 |
| `scripts/bat-mcp.mjs` | 直接參考 | 描述補 D699 語意 |
| `src/types/tower-new-conversation.ts` | 直接參考 | 錯誤代碼改成提案的集合；常數照用 |
| `src/types/notify-hold.ts`（`new-conversation` 原因） | 直接參考 | — |
| `TowerNewConversationBanner.tsx` | 要改寫 | 倒數用 `remainingMs`＋單調時鐘；系統通知只發一次；文字跟著改 |
| `TowerNewConversationThumbnailOverlay.tsx`、`TerminalThumbnail.tsx`、`TerminalPanel.tsx`、`SettingsPanel.tsx`、`TowerNewConversationSettingsSection.tsx`、`settings-store.ts`、`tower-new-conversation-store.ts`、`preload.ts`、`electron.d.ts`、`types/index.ts`、`panels.css` | 直接參考 | 縮圖倒數同樣改用 `remainingMs` |
| 三語 locale | 要改寫 | 文字依〈二〉 |
| 測試 6 個新檔 | 參考 | 依改動後的行為重寫斷言；另加權限層整合測試、`waiting-declare` 測試 |

### 五、推薦設計與拆單

**設計要點**（依 PR 的架構，套上〈二〉〈三〉的改動）

- 狀態：`waiting-turn` → `waiting-idle`（`--now` 跳過）→ `countdown` → 守門（不符就取消）→ `clearing`（開 hold）→ `waiting-draft` → `starting`（送 `/control-tower`）→ `waiting-declare`（收到 `user-prompt-submit`）→ 同 PTY 的 `--set-role tower` 放行、記冷卻起點。`clearing` 逾時 30 s、`starting` 送不出去 → `failed`；`clear-timeout` 放 hold，`/clear` 已成功之後的失敗保留 hold。
- `13`：該分頁已有任何未結束的排程或換新（`failed` 且 hold 還在也算）；`clear-timeout`、hold 已放的 `failed` 不算。
- 停滯出口：`waiting-declare` 超過 120 s 或 `failed` 且 hold 還在 → 橫幅警告＋系統通知（只發一次），「📨 待送」的「立即送出」結束 swap hold（其他階段不可跳過）。不設自動送出（D228）。

**拆單**

| 單 | 範圍 | `affects_files`（主要） | 驗收 | 隔離 | 先通知 CT？ |
|---|---|---|---|---|---|
| A 主機端與 helper | 控制器、`swapHold` / `sendSystemLine`、Electron 與 headless 接線、helper 權限、whoami、`bat-terminal.mjs --new-conversation`、`bat-mcp.mjs` 描述、設定讀取與型別 | `electron/tower-new-conversation.ts`（新）、`src/types/tower-new-conversation.ts`（新）、`electron/notify-hold.ts`、`src/types/notify-hold.ts`、`electron/handlers/pty.ts`、`electron/pty-manager.ts`、`electron/main.ts`、`electron/remote/headless-entry.ts`、`electron/remote/helper-capability.ts`、`electron/remote/protocol.ts`、`electron/remote/path-aware-channels.ts`、`electron/terminal-query-handlers.ts`、`scripts/bat-terminal.mjs`、`scripts/bat-mcp.mjs`、相關測試（新增 3 檔＋更新 6 檔，含權限層整合測試、`waiting-declare`、`13` 語意、`notify-hold.test.ts` 不改）、`docs/agent-guide/tower-new-conversation.md`（新）、`docs/agent-guide/README.md`、CLAUDE.md 新小節 | `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 全過（含既有 `notify-hold.test.ts`、`headless-parity`、`proxied-channels-binding`、`helper-capability*`）、`npm run test:legacy`、`npx vite build` | 不隔離（和 B 依序） | 介面和回覆稿只有相加差異；A 合併後依〈六〉通知 BMad-Guide 塔台（資訊性） |
| B 畫面 | Settings 區塊、橫幅、縮圖倒數與標記、renderer store、preload / 型別、三語文字、「📨 待送」原因文字與停滯時的「立即送出」 | `src/components/TowerNewConversation*.tsx`（新）、`src/stores/tower-new-conversation-store.ts`（新）、`src/components/TerminalPanel.tsx`、`TerminalThumbnail.tsx`、`SettingsPanel.tsx`、`src/stores/settings-store.ts`、`electron/preload.ts`、`src/types/electron.d.ts`、`src/types/index.ts`、`src/styles/panels.css`、`src/locales/*.json`、UI 測試、docs 同檔補 UI 節 | 同 A＋`tower-new-conversation-ui.test.tsx` | 不隔離（A 之後） | 否 |
| C 實機驗收（塔台步驟為主） | 本機與遠端視窗各一次：`--now` 倒數→打字取消、按鈕取消；`--now --countdown 10` 走完 `/clear` → `/control-tower` → `--set-role` 放行；換新期間派一個 Worker 回報，確認通知在新塔台宣告後才送；Enter 執行的是 `/clear` 與 `/control-tower`（補全清單沒選到 `/control-tower-guide`）；`--set-role` 遲遲不來時「立即送出」可放行；Worker 分頁呼叫 → exit 1 `Forbidden` | 本工單類型 verification；不改程式 | 每項 PASS / FAIL 截圖或日誌 `[tower-new-conv]` / `[notify-hold] swap-hold` | — | 驗收通過後通知 CT「打字可取消」成立 |

說明：A 是 BAT ↔ CT 契約範圍，必須單獨完成並驗收；B 依賴 A 的型別與事件；文件依 T0595 在 A / B 各自更新。致謝：CHANGELOG 與更版重點註明參考外部 PR #25（稱外部作者）。

**CLAUDE.md 新小節大綱（建議標題「塔台自動換新對話（T####）」，8～10 行）**

- 用途一兩句：契約 2、hooks 正常的 Claude 塔台以 `bat-terminal.mjs --new-conversation` 請 BAT 送 `/clear` → `/control-tower`；Settings 預設關。
- 🔴 契約（不得單方更改）：指令、exit `0` / `13` / `11` / `12` / `3` / `1`、stdout 最後一行、`bat_whoami` 的 `towerAutoNewConversation`（`contextThresholdPct` = 生效 auto-compact 視窗百分比，BAT 只存）。
- 🔴 只對呼叫者自己的分頁、只送固定兩行；`terminal:new-conversation` 只給 tower，`-list` / `-cancel` 不是 helper channel。
- 🔴 Worker 通知在 `/clear` 起由 `swapHold` 保留，同一 PTY 新的 `--set-role tower` 才放行；不設自動送出（D228）；`notify-hold.test.ts` 不改、`emitKeypress` 不改。
- 🔴 送 `/clear` 前守門不符一律取消；取消來源（鍵盤輸入、取消鈕、新回合…）。
- 唯一實作：`TowerNewConversationController`（`electron/tower-new-conversation.ts`，不 import electron，本機與 headless 共用）、`setSwapHold` / `sendSystemLine`（`electron/notify-hold.ts`）、`runNewConversation`（`scripts/bat-terminal.mjs`）。
- 一行連到 `docs/agent-guide/tower-new-conversation.md`。

**`docs/agent-guide/tower-new-conversation.md` 大綱**：用途與 CT 分工（HANDOVER）→ 介面契約表（〈六〉）→ 狀態機與各階段離開條件 → 送 `/clear` 前守門 → 取消來源 → `swapHold` 與放行、停滯出口 → 設定與範圍（含 D699 語意）→ 權限與 channel（helper / proxied / headless）→ 畫面（橫幅、縮圖、通知）→ 日誌（`[tower-new-conv]`、`[notify-hold] swap-hold`，不記內容）→ 已知限制（只支援 Claude；遠端視窗的倒數顯示；`clear-timeout` 後需手動）→ 驗證清單（單元測試、實機 C 單）。

### 六、給 CT 的介面定稿草案

| 項目 | 定稿 |
|---|---|
| 指令 | `"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-terminal.mjs" --new-conversation [--now] [--countdown <秒>]`；只作用於呼叫者自己的分頁，不收 `--terminal-id` / `--notify-id` / 文字；`--countdown` 為整數 5～600，只影響這一次 |
| 前提 | 已宣告 `--set-role tower --bat-contract 2` 的 Claude 塔台分頁、BAT hooks `ok`、Settings 開啟 |
| exit `0` | 已排程；stdout 最後一行 `  new-conversation: scheduled (countdown <秒>s, source <settings\|tower>)` |
| exit `13` | stderr `new-conversation: ALREADY_SCHEDULED`：這個分頁已有一次排程或換新還沒結束（等回合 / 閒置 / 倒數，或 `/clear` 之後等新塔台宣告）→ CT 不重送 |
| exit `11` | stderr `new-conversation: DISABLED`（Settings 關閉）→ 退路 |
| exit `12` | stderr `new-conversation: NOT_ELIGIBLE <原因>`，原因：`not-contract-tower`、`not-claude`（codex / agy）、`hooks-not-ok`、`cooldown`（30 分鐘內換過且沒帶 `--now`）、`no-window`（沒有視窗可送 Enter）→ 退路 |
| exit `3` | stderr `new-conversation: NOT_FOUND`（呼叫者分頁不在執行）→ 退路（新增，CT 視為「其他」） |
| exit `1` | 舊 BAT（`Unknown option '--new-conversation'`）、用法錯誤、連線失敗、Worker / 受限分頁（stderr 含 `Forbidden`）→ 退路，不重送 |
| `bat_whoami` | 已宣告塔台分頁多 `towerAutoNewConversation: { enabled: boolean, contextThresholdPct: 整數 5～95（預設 25；以生效 auto-compact 視窗為 100%，與 status line `used_percentage` 同基準，BAT 只存不判斷）, idleMinutes: 整數 1～240（預設 30）, countdownSeconds: 整數 5～600（預設 60） }`；`enabled: false` 也回數字；非塔台分頁沒有這個鍵 |
| 流程 | 等本回合結束 → 閒置（`--now` 跳過）→ 倒數 → 送 `/clear` 前守門（塔台在等回答、選單開著、有草稿、回合進行中、輸出未安靜 5 s → **取消**，不清掉對話）→ `/clear` → 新 session → `/control-tower`（不附加文字） |
| Worker 通知 | `/clear` 起保留；同一分頁新的 `--set-role tower` 才依序放出（之後照既有保護規則）；一直沒宣告 → 繼續保留＋系統通知，使用者可按「立即送出」；不自動送出 |
| 取消 | 倒數橫幅的取消鈕；`/clear` 之前在塔台分頁打字（待 C 單實機驗收後確認）；新回合開始（例如 Worker 通知送進塔台）。取消後 CT 不會被通知，下次要換新再呼叫 |
| 契約版本 | 不升 `bat_contract`，不加 `inbox_features` 值；以 `bat_whoami` 有沒有 `towerAutoNewConversation` 鍵判斷支援 |
| 與回覆稿的差異 | 只有相加：多 exit `3`；`NOT_ELIGIBLE` 多 `cooldown`、`no-window`；異議 3 由「延後」改為「取消」。CT 只分 `0` / `13` / 其他，不用改 |

### 互動紀錄

- [20:53] 開工：落點檢查 PASS，`status` → `IN_PROGRESS`。
- [20:54] 以 `gh pr view` / `gh pr diff`（帶 `-R gowerlin/better-agent-terminal`）唯讀取得 PR #25，輸出寫到 session scratchpad 分檔閱讀；沒有 checkout、build、跑測試，也沒有在 PR 上做任何動作。
- [20:55] 讀回覆稿與 BMad-Guide 的 HANDOVER；查證 `authorizeHelperInvoke` 在 `remote-server.ts` 的呼叫點、`createTerminalWindowEmit` 的回傳、`setTerminalRole` 每次都觸發 `onTowerRoleChange`、`TerminalBlockedTracker` 每次 `SessionStart` 都更新 session id。
- 沒有需要問塔台的問題（判讀都能從程式與回覆稿確定；拆單與設計取捨是建議，由塔台裁示）。
- 候選文件 `D:/Downloads/2026-12-06-upstream-merge-candidates.md` 未讀：PR 描述與 diff 已涵蓋候選 #1 的內容。

### 遭遇問題

- 無阻擋。PR 描述與 `gh pr view` 輸出含外部作者帳號，本回報依 D176 不寫。

### 檔案變更

- 只改本工單（回報區與 frontmatter）。

### Commit

- 只 commit 本工單：`git commit --only _ct-workorders/T1051-research-pr25-tower-auto-new-conversation.md`（hash 見塔台收單時的 `git log`）。
