---
schema_version: 1
schema_kind: workorder
id: T1053
title: "塔台自動換新對話 A：主機端控制器、swapHold、helper `--new-conversation`、權限、`bat_whoami` 欄位（參考外部 PR #25，自行實作）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: L
created_at: "2026-12-06T21:04:26+08:00"
started_at: "2026-12-06T21:05:48+08:00"
updated_at: "2026-12-06T21:29:30+08:00"
completed_at: "2026-12-06T21:29:30+08:00"
session_ids:
  - "1743740c-a3ba-4a47-81a8-b55e1cbe7481"
depends_on: []
related:
  - "研究 T1051（PR #25 參考審查）〈二〉差異表、〈三〉不變式、〈四〉可參考清單、〈五〉設計要點與拆單 A、〈六〉介面定稿；D701 / D702 / D704（U-133：A）"
  - "CT HANDOVER 回覆稿 `_ct-workorders/_reply-2026-12-06-bat-tower-auto-new-conversation.md`（§3 提案、異議、追記 D699）"
  - "外部 PR `gowerlin/better-agent-terminal#25`（只當參考：`gh pr diff 25 -R gowerlin/better-agent-terminal`）"
  - "CLAUDE.md「塔台等使用者回答時保留 Worker 通知」「塔台分頁標題」「blocked 狀態偵測」「BAT hooks 狀態」「helper 唯讀查詢 channel」「遠端 Tower 通知」「BAT MCP shim」「用量限制自動繼續」（設定讀取與 `pty:write` `{ auto: true }` 範本）"
affects_files:
  - electron/tower-new-conversation.ts
  - src/types/tower-new-conversation.ts
  - electron/notify-hold.ts
  - src/types/notify-hold.ts
  - electron/handlers/pty.ts
  - electron/pty-manager.ts
  - electron/main.ts
  - electron/remote/headless-entry.ts
  - electron/remote/helper-capability.ts
  - electron/remote/protocol.ts
  - electron/remote/path-aware-channels.ts
  - electron/terminal-query-handlers.ts
  - scripts/bat-terminal.mjs
  - scripts/bat-mcp.mjs
  - src/types/index.ts
  - electron/__tests__/
  - electron/remote/__tests__/
  - scripts/__tests__/
  - docs/agent-guide/tower-new-conversation.md
  - docs/agent-guide/README.md
  - CLAUDE.md
  - _ct-workorders/T1053-feat-tower-new-conversation-host.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1053` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。合併由塔台另開合併工單。"
  - "🔴 外部 PR #25 只當參考（D701）：可以讀 diff、照它的結構重寫，**不得** cherry-pick / merge / apply PR 的 patch，也不在 PR 上留言或做任何對外動作。程式裡不留外部分支的決策編號（PR 的 `D1287` 等）與 `LocalTuning` 字樣。"
  - "🔴 先讀 T1051 回報區〈二〉〈三〉〈四〉〈五〉〈六〉當設計依據。介面以〈六〉為準（= 回覆稿提案＋相加差異），CT 依它撰寫，不得單方更改：exit `0` 已排程（stdout 最後一行 `  new-conversation: scheduled (countdown <秒>s, source <settings|tower>)`）/ `13` `ALREADY_SCHEDULED`（該分頁已有任何未結束的排程或換新，含倒數中；不重設倒數；`clear-timeout` 與 hold 已放的 `failed` 不算）/ `11` `DISABLED` / `12` `NOT_ELIGIBLE <原因>`（`not-contract-tower`、`not-claude`、`hooks-not-ok`、`cooldown`、`no-window`）/ `3` `NOT_FOUND` / `1`（舊 BAT、用法錯、連線失敗、Worker / 受限分頁 `Forbidden`）；stderr `new-conversation: <CODE>`。`bat_whoami` 的 `towerAutoNewConversation: { enabled, contextThresholdPct, idleMinutes, countdownSeconds }` 只給已宣告塔台，`enabled: false` 也回數字；`contextThresholdPct` 整數 5～95、預設 25，語意 = 生效 auto-compact 視窗為 100%、和 status line `used_percentage` 同基準、BAT 只存不判斷（D699，MCP 工具描述與 docs 寫明）。"
  - "🔴 狀態機（T1051〈五〉）：`waiting-turn` → `waiting-idle`（`--now` 跳過）→ `countdown` → 送 `/clear` 前守門（設定仍開、資格、無回合、非 `blocked`、選單沒開、沒有草稿、PTY 安靜 5 s、有視窗可送 Enter；任一不符 → **取消**）→ `clearing`（開 swap hold）→ `waiting-draft` → `starting`（送 `/control-tower`，不附加文字）→ `waiting-declare`（收到 `user-prompt-submit` 只推進，hold 不放）→ **同一 PTY 新的 `--set-role tower`** 才放行、記冷卻起點（Q-5）。`clearing` 逾時 30 s → `clear-timeout`（放 hold，**不做**晚到 session 變化的自動補送）；`/clear` 成功後的失敗保留 hold。停滯出口：`waiting-declare` 超過 120 s 或 `failed` 且 hold 還在 → 發一次事件（給 B 單的橫幅 / 系統通知），此時「📨 待送」的「立即送出」可結束 swap hold；其他階段不可跳過；不設自動送出（D228）。冷卻與控制器自己的計時用單調時鐘；狀態事件帶 `remainingMs`，不讓 renderer 拿主機時間比。"
  - "🔴 不變式：`electron/main.ts` 的 `NotifyHoldController` `emitKeypress` **不改**（PR 改了回傳值，不採用）；新功能的送出檢查用控制器的 `canDeliver`。`notify-hold.test.ts` 既有斷言不改（只能新增測試）。`swapHold` 在 `reasonFor` 與 `headHold` 的順序一致（都排在提示原因之後）。`authorizeHelperInvoke` 的 `terminal:new-conversation` 白名單要包含 `now` 與 `countdownSeconds`（整數 5～600；PR 漏了 → `--countdown` 被擋），並加一個「helper 實際送出的 payload 經過 `authorizeHelperInvoke`」的整合測試。`terminal:new-conversation` 只給 `tower`；`-list` / `-cancel` 不進 `HELPER_CHANNEL_ROLES`、handler 另拒 `ctx.helper`。`tower-role-restore.test.ts` 的 source guard 維持**逐字**比對（更新成新區塊，不改成寬鬆正則）。BAT MCP 維持全唯讀（只多 `bat_whoami` 欄位與描述）。`/clear`、`/control-tower` 的文字由主行程寫、Enter 走 `{ auto: true }`，都不算使用者輸入；取消只看真的使用者輸入（`fromUser && !isTerminalAutoReply`）、取消鈕、新回合、session 改變、PTY 結束 / 重建、recovery。headless 與本機共用控制器；設定每次要求與送 `/clear` 前重讀（比照用量限制自動繼續），範圍外的值用預設。日誌 `[tower-new-conv]` / `[notify-hold] swap-hold` 只記 id、階段、原因、秒數，不記輸入內容。"
  - "🔴 本單只做主機端與 helper（T1051 拆單 A）。畫面（Settings 區塊、倒數橫幅、縮圖、renderer store、三語文字、「📨 待送」原因文字）是 B 單，本單不做；但 B 需要的型別、channel（`-list` / `-cancel` / 狀態事件）、preload 不需要的部分不要先寫。設定鍵與預設值寫在 `src/types/index.ts`（`AppSettings`）與主機讀取函式，讓 A 單合併後可用手改 `settings.json` 開啟測試。"
  - "🔴 驗證：新增 / 更新單元測試（控制器各階段與取消來源、`13` 語意、`waiting-declare` 只被同 PTY 新 `--set-role tower` 放行、停滯出口、權限層整合、helper exit code 與 stdout / stderr、whoami 欄位、headless parity、proxied 例外表）；worktree `npm ci`；`npm run test:unit`（附數字）、`npm run test:legacy`；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。🔴 不回歸（R-G003）：`notify-hold*`、`terminal-blocked-state*`、`terminal-attention*`、`tower-role-restore*`、`helper-capability*`、`headless-parity`、`proxied-channels-binding`、`bat-mcp*`、`bat-terminal*` 相關測試逐一核對，回報區列〈相關通過案例〉。e2e 不必做（C 單實機驗收）；可行時以隔離實例跑一次 `--new-conversation --now --countdown 5` 的 exit code 檢查（🔴 不碰使用者正在用的 BAT 與塔台分頁）。"
  - "🔴 文件（T0595）：新增 `docs/agent-guide/tower-new-conversation.md`（大綱照 T1051〈五〉，畫面一節留給 B 單補）、`docs/agent-guide/README.md` 索引、CLAUDE.md 新小節「塔台自動換新對話（T1053）」8～10 行（契約、只對自己分頁、swapHold 放行條件、不自動送出、`emitKeypress` 與 `notify-hold.test.ts` 不改、唯一實作位置、連到 docs）；不改既有 `##` 標題。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）：不寫外部作者帳號。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1053 — 塔台自動換新對話 A：主機端與 helper

## 背景

CT HANDOVER（D697）：CT 判斷能不能換新對話，BAT 負責怎麼換。外部作者把候選 #1 開成 PR #25；使用者裁示只參考、不直接合併（D701）。T1051 審查 PR：架構可大量參考，但 `--countdown` 被權限層擋掉、改到既有 Worker 通知的 `emitKeypress`、exit code 與通知放行時機和已交給 CT 的提案不一致。U-133：A（D704）→ 依 T1051 拆三張單，本單是 A（主機端＋helper），之後 B 畫面、C 實機驗收。

## 驗收

- [ ] 控制器與狀態機照 T1051〈五〉；送 `/clear` 前守門不符一律取消；swap hold 只由同 PTY 新的 `--set-role tower` 放行，停滯出口可「立即送出」，不自動送出
- [ ] helper `--new-conversation [--now] [--countdown <秒>]` 的 exit code / stdout / stderr 照 T1051〈六〉；`--countdown` 經過權限層可用（整合測試）
- [ ] `bat_whoami` 的 `towerAutoNewConversation` 欄位與 D699 語意；MCP 仍全唯讀
- [ ] `emitKeypress`、`notify-hold.test.ts` 既有斷言、`tower-role-restore` 逐字 source guard 都沒有放寬；〈相關通過案例〉
- [ ] 單元測試、`test:unit` / `test:legacy`、`vite build`、兩個 typecheck = 0
- [ ] docs 新檔＋索引＋CLAUDE.md 新小節；回報區列出給 B 單用的型別、channel、事件形狀

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE（主機端＋helper 完成，所有驗證閘門通過；畫面是 B 單、實機是 C 單）
- **完成時間**：2026-12-06T21:29:30+08:00
- **session_id**：1743740c-a3ba-4a47-81a8-b55e1cbe7481
- **落點檢查**：PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 PASS（工單在 `$CT_HOME/_ct-workorders/`）；C-3 PASS（`affects_files` 的既有檔都在、新檔的上層目錄都在）；C-2 無 `branch` 欄位。`CT_HOME` 已設（worktree），`CT_WORKTREE_BRANCH` = `ct/T1053`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。
- **環境**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；通知變數齊全（`BAT_REMOTE_TOKEN` 已設定）。
- **SHA**：
  - `branch`：`ct/T1053`
  - `base_sha`：`10256ed61b8caceba3e15aef0a2bc0f5994aa648`
  - `validated_sha`：`bbe0fbb1c21f4d4654dcb83c87124ef14a948717`
  - `head_sha`：`bbe0fbb1c21f4d4654dcb83c87124ef14a948717`（= `validated_sha`，可 `--ff-only`）

### 結果摘要

依 T1051〈五〉〈六〉自行實作（PR #25 只讀 diff 當參考，沒有 cherry-pick / apply，程式裡沒有外部決策編號與 `LocalTuning` 字樣）：

1. **控制器** `electron/tower-new-conversation.ts`（新，不 import electron，本機與 headless 共用）：`waiting-turn` → `waiting-idle`（`--now` 跳過）→ `countdown` → 送 `/clear` 前守門（設定、資格、回合、`blocked`、選單、草稿、PTY 安靜 5 s、`canDeliver`；任一不符 → **取消**）→ `clearing`（開 swap hold）→ `waiting-draft` → `starting`（`/control-tower`，不附加文字）→ `waiting-declare`（`user-prompt-submit` 只推進）→ **同一 PTY 新的 `--set-role tower`** 才放行並記冷卻起點。`clear-timeout` 放 hold、不補送；`/clear` 成功後的失敗保留 hold 並立即停滯；`waiting-declare` 120 s → 停滯。冷卻與控制器計時用單調時鐘；狀態事件帶 `remainingMs`，不帶任何主機時間。
2. **「同一 PTY 新的 `--set-role tower`」** 以新加的 `PtyManager.getTowerDeclarationCount`（`noteTowerDeclaration` 計數，只有 `terminal:set-role` 會呼叫）判定；pid 變更、BAT 重開還原、⏻ 重啟套回 role 雖然觸發 `onTowerRoleChange` 都不算（測試證實）。
3. **swap hold** `NotifyHoldController.setSwapHold(id, active, { releasable })`：原因 `new-conversation`，在 `holdReason` 與 `headHold` 都排在提示原因之後；已送出文字的那一筆照樣送 Enter。停滯（`releasable`）時「立即送出」結束 hold 並通知控制器（`released-by-user`）；其他時候越不過。`sendSystemLine` 送固定兩行：主行程寫文字、原子窗、Enter 走 `emitKeypress`（視窗以 `{ auto: true }` 寫），都不算使用者輸入。**`main.ts` 的 `emitKeypress` 未改**；送出前的視窗檢查用控制器的 `canDeliver`。
4. **權限**：`HELPER_CHANNEL_ROLES['terminal:new-conversation'] = ['tower']`；`authorizeHelperInvoke` 只收 `now`（布林）與 `countdownSeconds`（整數 5～600），PR 的漏洞（`--countdown` 被擋）已補並有真 RemoteServer 的端到端測試證實。`-list` / `-cancel` 是 proxied 視窗 channel、不進白名單、handler 另拒 helper。
5. **helper** `bat-terminal.mjs --new-conversation [--now] [--countdown <秒>]`：exit `0`（stdout 最後一行 `  new-conversation: scheduled (countdown <秒>s, source <settings|tower>)`）/ `13` / `11` / `12 <原因>` / `3` / `1`，stderr 最後一行 `new-conversation: <CODE>`；不能和其他模式、`--notify-id`、建立選項合用。
6. **`bat_whoami`**：已宣告塔台（`info.role === 'tower'`）多 `towerAutoNewConversation`，`enabled: false` 也回數字；MCP 描述補 D699 語意；BAT MCP 仍全唯讀（沒有新 tool）。
7. **設定**：`AppSettings` 四個鍵（預設關 / 25 / 30 / 60），主機以 `normalizeTowerAutoNewConversationConfig` 每次要求與送 `/clear` 前重讀；範圍外用預設值。A 單合併後可手改 `settings.json` 測試。
8. **文件**：`docs/agent-guide/tower-new-conversation.md`（新，〈畫面〉一節留給 B 單）、`docs/agent-guide/README.md` 索引一列、CLAUDE.md 新小節「塔台自動換新對話（T1053）」8 行；既有 `##` 標題未改。

### 給 B 單用的型別、channel、事件形狀

- 型別檔：`src/types/tower-new-conversation.ts`（常數、`TowerNewConversationPhase`、`TowerNewConversationStatusEvent`、`TowerNewConversationEndReason`、`TowerNewConversationFailReason`、設定鍵與 `normalizeTowerAutoNewConversationConfig`）。完整事件形狀與欄位說明在 docs〈給 B 單的型別與事件形狀〉。
- channel：`terminal:new-conversation-list`（無參數 → `TowerNewConversationStatusEvent[]`，含所有階段）、`terminal:new-conversation-cancel`（`terminalId` → boolean：`/clear` 前取消，或關閉 `clear-timeout` / hold 已放的 `failed`）；事件 `terminal:new-conversation-status`（每次階段改變一次；`phase: null` + `endReason` = 結束；`stalled: true` 只在變成停滯時發一次）。三者都已 proxied / PATH_FREE，headless 同樣註冊。
- B 單要做：preload（`-list` / `-cancel` / 事件訂閱）、`electron.d.ts`、renderer store、橫幅與縮圖（用 `remainingMs` ＋ 自己的單調時鐘）、`notifyHoldReasonKey` 補 `new-conversation` 文字（目前落到 `reasonPrompt`）、停滯時在「📨 待送」顯示「立即送出」（`NOTIFY_HOLD_SKIPPABLE_REASONS` 不含它，依狀態事件 `stalled` 決定）、失敗 / 停滯的系統通知只由持有分頁的視窗發一次、Settings 區塊、三語文字。

### 與 T1051 設計的細部取捨（都在 T1051 範圍內，未改契約）

- 要求的檢查順序：參數 → `NOT_FOUND` → `13` → `DISABLED` → `NOT_ELIGIBLE`（資格 → 冷卻 → 視窗）。`13` 排在 `DISABLED` 之前：倒數中關掉設定再呼叫仍回 `13`（不重送），該次排程會在送 `/clear` 前的守門被取消。
- handler 對非 tower 的呼叫者（只可能是 full-token client，helper 已被權限層擋下）回 `{ code: 'FORBIDDEN' }` → helper exit 1。
- 「立即送出」結束停滯的 hold 不記冷卻（新塔台沒宣告，不算換新完成）。
- `/clear` 寫入失敗或打了但 Enter 送不出 → `failed(clear-failed)`、hold 放掉；`/clear` 文字還沒進 PTY 就被提示 / 草稿擋下 → 視同守門取消。
- 狀態事件在每個階段都發（含 `waiting-turn` / `waiting-idle`），B 單可決定顯示哪些。
- `electron/handlers/pty.ts`：`deps.onUserInput` 移到 `notifyHold.onUserInput` 之後（讓控制器讀到更新後的草稿；唯一另一個使用者是用量限制排程，與順序無關）。

### 檔案變更

- 新增：`electron/tower-new-conversation.ts`、`src/types/tower-new-conversation.ts`、`docs/agent-guide/tower-new-conversation.md`、測試 `electron/__tests__/tower-new-conversation.test.ts`（38）、`electron/__tests__/notify-hold-swap-hold.test.ts`（10）、`electron/__tests__/bat-terminal-new-conversation.test.ts`（26）、`electron/remote/__tests__/headless-new-conversation-e2e.test.ts`（6）。
- 修改：`electron/notify-hold.ts`、`src/types/notify-hold.ts`、`electron/handlers/pty.ts`、`electron/pty-manager.ts`、`electron/main.ts`、`electron/remote/headless-entry.ts`、`electron/remote/helper-capability.ts`、`electron/remote/protocol.ts`、`electron/remote/path-aware-channels.ts`、`electron/terminal-query-handlers.ts`、`scripts/bat-terminal.mjs`、`scripts/bat-mcp.mjs`、`src/types/index.ts`、`docs/agent-guide/README.md`、`CLAUDE.md`。
- 既有測試（只相加或逐字更新）：`terminal-attention.test.ts`（逐字字串多一行）、`terminal-blocked-state.test.ts`（channel 數 19 → 20）、`tower-role-restore.test.ts`（逐字 `toContain` 更新成新區塊＋新增宣告次數測試）、`helper-capability.test.ts`（白名單表＋1 行、新增 4 個測試）、`helper-capability-restricted.test.ts`（多一個被拒的呼叫）、`headless-parity.test.ts` / `proxied-channels-binding.test.ts`（例外表各多一列附理由）、`bat-mcp.test.mjs`（新增 1 個測試）、`helper-test-log-dir.test.mjs`（`PTY_ENV_RUNS` 多登記新 e2e 檔）。`notify-hold.test.ts` 未改。

### 驗證證據（於 `validated_sha` = `bbe0fbb1`）

| 閘門 | 結果 |
|---|---|
| worktree `npm ci` | exit 0（install-scripts 警告屬預期） |
| `npm run test:unit` | exit 0：Test Files 588 passed / 2 skipped（590）；Tests **10384 passed** / 48 skipped（10432），0 failed |
| `npm run test:legacy` | exit 0：files 33 passed / 0 failed；tests 472 passed / 0 failed |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| 隔離實例的 exit code 檢查 | 以 headless 端到端測試代替（真 headless server＋真 RemoteServer＋helper 跑在 PTY 內，臨時 dataDir，未碰使用者的 BAT 與塔台分頁）：設定關 → `11`；未宣告 → `12 not-contract-tower`；宣告契約 2 的 shell 塔台 `--new-conversation --now --countdown 15` → 通過權限層、`12 hooks-not-ok`；Worker → exit 1 `Forbidden: role-not-allowed`。完整的 `/clear` → `/control-tower` 需要真的 claude 塔台，留給 C 單 |

### 相關通過案例（R-G003 不回歸）

| 套件 | 判定 |
|---|---|
| `notify-hold*`（`notify-hold.test.ts` 與其他 notify-hold 測試檔） | 全過；`notify-hold.test.ts` 一行未改；swap hold 只在 `setSwapHold` 開啟的分頁生效 |
| `terminal-blocked-state*` | 全過（channel 數斷言 19 → 20，屬預期） |
| `terminal-attention*` | 全過（逐字守門更新為新區塊，未放寬） |
| `tower-role-restore*` | 全過（逐字守門更新為新區塊，未改成正則） |
| `helper-capability*` | 全過（restricted / worker 對新 channel 都 `role-not-allowed`） |
| `headless-parity`、`proxied-channels-binding`、`path-aware-channels-coverage` | 全過 |
| `bat-mcp*` | 全過（所有 tool 仍 `readOnlyHint: true`） |
| `bat-terminal*`（含 `tests/bat-terminal-*.test.mjs`） | 全過；既有模式的輸出與 exit code 未變 |

### 互動紀錄

- [21:05] 開工：落點檢查 PASS，`status` → `IN_PROGRESS`（主 checkout commit `abab7e7f`）。
- [21:06] 讀 T1051〈一〉〜〈六〉、回覆稿；`gh pr diff 25 -R gowerlin/better-agent-terminal` 輸出到 scratchpad 只讀，未 checkout / apply / 留言。
- [21:07] 背景 `npm ci`（exit 0）。
- [21:25] 第一輪全套測試：只有 `helper-test-log-dir` 抓到新測試兩處（`--help` 用了空 env、新 e2e 檔未登記）→ 修正。
- [21:26] 產品 commit `bbe0fbb1`，於該 SHA 跑完整驗證全過。
- 塔台補充檢查（驗證前、commit 前、填回報前）三次都沒有新段落。沒有需要問塔台的問題。

### 遭遇問題

- 修正 `helper-test-log-dir` 前，新 helper 測試的 `run(['--help'], {})` 跑過約 3 次，helper 依舊的 userData 推測把 `--help` 的日誌行寫進了使用者真實的 `bat-scripts.log`（只有 `--help` 事件，無權杖或內容）；測試已改用臨時 log 目錄。另清掉兩個臨時目錄 `%TEMP%/bat-nc-<pid>`。
- CLAUDE.md 加新小節後約 110.7k 字元（T0595 目標 ≤ 100k、上限 150k；加之前已超過目標），新小節約 2.4k 字元。

### Commit

- 產品（worktree，`ct/T1053`）：`bbe0fbb1` feat: T1053 tower auto new conversation, host side and helper（31 檔，+2969 / −22）。未 merge / rebase / push。
- 工單（主 checkout）：`git -C "$CT_HOME" commit --only _ct-workorders/T1053-feat-tower-new-conversation-host.md`（開工 `abab7e7f`；收單 hash 見塔台 `git log`）。

### 後續（給塔台）

- 合併：`behind` 若為 0 可 `git merge --ff-only ct/T1053`（`validated_sha` = `head_sha`）。
- B 單（畫面）與 C 單（實機驗收：Enter 執行的是 `/clear` 與 `/control-tower`、打字取消、`--set-role` 放行、停滯時「立即送出」）。
- 依 T1051 建議，A 合併後把〈六〉定稿表通知 BMad-Guide 塔台（資訊性；與回覆稿只有相加差異）。
