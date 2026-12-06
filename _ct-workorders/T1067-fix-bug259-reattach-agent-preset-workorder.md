---
schema_version: 1
schema_kind: workorder
id: T1067
title: "修 BUG-259：BAT 重開 / 升級接回存活的 PTY 後，分頁的 `agent` / `agentKind` / `agentSessionId` 與 helper Worker 的 `workorder` 從查詢結果消失"
type: implementation
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-12-07T02:35:37+08:00"
updated_at: "2026-12-07T02:35:37+08:00"
depends_on: []
related:
  - "BUG-259（CT 回報 3 次：CT 塔台分頁、helper Worker T0609 / T0611）；D666 / D677 / D679"
  - "CLAUDE.md「Recovery 提示期間的 `pty:create`」（保留 / holder 接回 `reconnectKeptTerminalServer`、`decideHolderReattach`）、「塔台分頁標題」（`TowerRolePersistence` 只還原同 pid 的宣告）、「Worker 分頁回收」（`withSavedWorkerOwnership`：歸屬只來自 BAT 視窗存的資料）、「Antigravity CLI」P2（`agentKindOfPreset`，towers 不給 id）、「Claude 分頁的 session 名稱」（`ClaudeSessionPersistence`）、「遠端 Tower 通知」（BUG-246 / T1010 `rebuiltWorkerCreateOptions`）；`docs/agent-guide/helper-query-channels.md`〈已知限制〉（T0108 replay 註冊的 PTY 沒有 `customEnv` / workorder）"
affects_files:
  - electron/pty-manager.ts
  - electron/handlers/pty.ts
  - electron/terminal-query-handlers.ts
  - electron/main.ts
  - electron/__tests__/
  - src/lib/pty-replay.ts
  - src/stores/workspace-store.ts
  - src/__tests__/
  - docs/agent-guide/helper-query-channels.md
  - docs/agent-guide/terminal-server-recovery.md
  - CLAUDE.md
  - _ct-workorders/T1067-fix-bug259-reattach-agent-preset-workorder.md
  - _ct-workorders/BUG-259-upgrade-reattach-agent-kind-lost.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1067` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-259（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。"
  - "🔴 先查證（回報區〈原因〉），再修：① BAT 重開而 PTY 仍存活（Recovery「保留」、PTY holder 升級接回 T0861、View→Reload）時，主行程的 `PtyInstance` 怎麼建立（T0108 replay 註冊 / `handleReplayBuffer` / renderer 重送 `pty:create` 回 `created: false`），`agentPreset`、`customEnv`（含 `BAT_TOWER_TERMINAL_ID`、workorder）在哪一步沒帶上；② `terminal:whoami` / `list` / `get-state` 的 `agent` / `agentKind` / `agentSessionId` / `workorder` 各從哪裡讀；③ 為什麼同一次升級 BAT 塔台分頁正常、CT 塔台分頁與 helper Worker 不正常（開啟方式：「以塔台開啟 Claude」/ 一般 claude-cli 分頁 / helper 派工；工作區；是否 detached）；④ CT 觀察到 CT 塔台分頁約 13 分鐘後自己恢復，是哪個事件補回的；⑤ `agentKind` 為 `null` 時還有哪些功能受影響（agy OSC 判斷、hooks 狀態的 `agent`、`agentKindOfPreset` 的 consumer、`--close-worker` 歸屬已知不受影響）。"
  - "🔴 修法方向（說明理由，擇最小可行）：接回存活的 PTY 時，從 **BAT 自己存的資料**還原 `agentPreset`（以及 helper Worker 的 workorder）——例如 renderer 重送 `pty:create`（`created: false`）時帶上已存分頁的 `agentPreset` / workorder 讓主行程補進既有的 `PtyInstance`，或主行程讀已存分頁（比照 `withSavedWorkerOwnership`）。🔴 只補空的欄位、不覆寫 PTY 自己的現值；🔴 不接受 helper / 遠端請求參數宣告身分或 workorder；🔴 不改 PTY 生命週期、不 spawn、不改 `created` 回傳值與 hold / `RECOVERY_PENDING` 規則（T0578 / T0580）；🔴 不改 `TowerRolePersistence` 的「同 pid 才還原宣告」規則與 `--set-role` 契約；🔴 不改 PTY holder 協定與 holder key（不需要真實升級驗收）；🔴 不改權杖、`HELPER_CHANNEL_ROLES`、`rebuiltWorkerCreateOptions` 的角色決定（BUG-245 / BUG-246 測試期望值不改）；`agentSessionId` 照現有規則由 `agentKind` 與已知 session id 算出，不另造來源。查證後若必須動到上列任何一項 → 停下，`PARTIAL` 回報〈待塔台決策〉。"
  - "🔴 驗證：單元測試（存活 PTY 接回後 `whoami` / `list` / `get-state` 有 `agent` / `agentKind` / `agentSessionId`；helper Worker 接回後有 `workorder`；PTY 新建（`created: true`）與沒有存檔資料時行為不變；不覆寫現值）；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。可以的話以隔離實例（不是使用者的安裝版 / userData）做一次「開分頁 → 關 BAT 主視窗留 Terminal Server → 重開選保留」的實測；做不到就在回報區寫明未做與原因。🔴 不碰使用者的安裝版 BAT、userData、Terminal Server 與 holder。"
  - "🔴 不回歸（R-G003）：recovery-create-hold、upgrade-interruption / holder 接回、tower-role 持久化（T0949 / T1025）、worker-ownership、panel-worker-role（BUG-245 / 246 / 258）、claude-session 持久化、terminal-query-handlers、agy P2 相關測試逐一核對，回報區列〈相關通過案例〉。docs：`helper-query-channels.md`〈已知限制〉那條改成新行為（或縮小限制範圍）、`terminal-server-recovery.md` 視需要補一句；CLAUDE.md 只在必要時補一句（不改 `##` 標題，T0595）。BUG-259 修好 → FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1067 — 修 BUG-259：接回存活 PTY 後 agent 資訊與 workorder 消失

## 背景

BAT 重開（升級接回 PTY holder、Recovery「保留」）而 PTY 仍存活時，CT 看到部分分頁的 `bat_whoami` / `bat_list_terminals` 少了 `agent`、`agentKind` / `agentSessionId` 變 `null`，helper 派出的 Worker 另少了 `workorder` 鍵（BUG-259，CT 回報 3 次）。同一次升級的 BAT 塔台分頁正常。影響小（CT 收單補記 session id 時跳過、`--close-worker` 歸屬不受影響），但查詢結果與升級前不一致。使用者第一百五十一 session 指示處理。

## 驗收

- [ ] 〈原因〉（五點，見 `memory_overrides` 第 2 條）
- [ ] 接回存活 PTY 後，分頁的 `agent` / `agentKind` / `agentSessionId` 與升級前一致；helper Worker 有 `workorder`
- [ ] 新建 PTY、沒有存檔資料、現值已存在的情況行為不變；不接受請求參數宣告
- [ ] 測試、unit / build / 兩個 typecheck；〈相關通過案例〉；docs；BUG-259 狀態

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 待塔台決策

（無）

### 完成狀態

### 原因

### 修法與理由

### 驗證

### 相關通過案例

### 互動紀錄

### 遭遇問題
