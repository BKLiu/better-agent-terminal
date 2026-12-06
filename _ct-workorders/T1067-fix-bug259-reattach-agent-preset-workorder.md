---
schema_version: 1
schema_kind: workorder
id: T1067
title: "修 BUG-259：BAT 重開 / 升級接回存活的 PTY 後，分頁的 `agent` / `agentKind` / `agentSessionId` 與 helper Worker 的 `workorder` 從查詢結果消失"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-12-07T02:35:37+08:00"
updated_at: "2026-12-07T02:48:24+08:00"
completed_at: "2026-12-07T02:48:24+08:00"
started_at: "2026-12-07T02:37:18+08:00"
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
session_ids:
  - "1fb509d3-93e7-4ef2-8bfa-6b73e7cc76bd"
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

- **狀態**：DONE（Worker 範圍全部完成；BUG-259 → FIXED，`_bug-tracker.md` 由塔台更新）
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"`（`better-agent-terminal`）；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 抽查 `electron/pty-manager.ts` 等皆存在；C-2 無 `branch` 欄位。`CT_HOME` = 主 checkout、`CT_WORKTREE_BRANCH` = `ct/T1067`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）
- **branch**：`ct/T1067`
- **base_sha**：`2ad96448ad106ce903652b43bcf0affc6d70e962`
- **validated_sha**：`f1343c41abfae4d947918a21d34b09c5e73122cd`（驗證在 base＋未提交的同一份變更上跑，提交內容與驗證時的工作樹完全相同，之後沒有再改產品檔）
- **head_sha**：`f1343c41abfae4d947918a21d34b09c5e73122cd`
- **產品 commit**：`f1343c41` fix(helper-query): T1067 reattached PTYs answer agent / workorder from saved data (BUG-259)
- **改動檔案**：`electron/pty-manager.ts`、`electron/terminal-query-handlers.ts`、`electron/__tests__/reattach-agent-preset-t1067.test.ts`（新）、`docs/agent-guide/helper-query-channels.md`、`docs/agent-guide/terminal-server-recovery.md`、`CLAUDE.md`（「helper 唯讀查詢 channel」節多一行，`##` 標題不變）
- **session_id**：1fb509d3-93e7-4ef2-8bfa-6b73e7cc76bd

### 原因

以程式碼追查（🔴 未讀使用者安裝版的 userData / 日誌）：

1. **接回時 `PtyInstance` 怎麼建立、哪一步沒帶上**：BAT 重開而 Terminal Server 存活（Recovery「保留」、PTY holder 接回 T0861、View→Reload），主行程收到 `pty:list` 後在 `handleReplayList`（`electron/pty-manager.ts`，T0108）以 `{ process: null, type, cwd, usePty, pid }` 註冊每個 id——**沒有** `customEnv` / `agentPreset` / `workorder` / `workspaceId`。之後只有 renderer 重送的 `pty:create` 走 `create` 的冪等分支（`created: false`）才補空欄位（T0523 / T0525）。但 renderer 只在**工作區變成作用中**時送（`WorkspaceView` 的 init effect：`isActive && !initializedWorkspaces.has(workspace.id)`）：claude-cli 分頁經 `startClaudeCliPty` 帶 `agentPreset: 'claude-cli'`；helper / 面板派出的 Worker 分頁存檔**沒有** `agentPreset`（刻意的：有 preset 的分頁還原時會自動打啟動命令；T1017 的 `previewAgentPreset` 也不存），而 `panelWorkerCreateFields` 只送 `helperWorker` / `panelWorker { towerTerminalId }`（`takeSavedWorkerFields` 拿掉），**從不送 workorder**。所以 Worker 的 preset 與 workorder 永遠補不回，非作用中工作區的分頁要等使用者切過去才補回 preset。
2. **查詢欄位來源**（`electron/terminal-query-handlers.ts`）：`agent` = `getTerminalInfo().agentPreset`；`agentKind` = `agentKindOfPreset(同一個 preset ?? 結束紀錄的)`；`agentSessionId` = `agentSessionIdOf(agentKind, claudeSessionId, agySessionId)`；`workorder` = PtyInstance 的（結束後取結束紀錄）。`claudeSessionName` / `claudeSessionId` 由 `ClaudeSessionPersistence`（`claude-sessions.json`）在 `pty:list` 時還原——所以 CT 看到這兩欄正常、`agentSessionId` 卻是 `null`（`agentKind` 為 null 時不給 id）。`list` 的 `towerTerminalId` 已有已存分頁 fallback，`workorder` 沒有。
3. **為什麼 BAT 塔台正常、CT 塔台與 helper Worker 不正常**：差別是**工作區是否在啟動時作用中**，不是開啟方式。BAT 塔台在 better-agent-terminal 工作區（啟動時作用中）→ init effect → `startClaudeCliPty` → `pty:create`（`created: false`）補回 `claude-cli`。CT 塔台在 BMad-Guide 工作區（非作用中）→ 沒送 → 一直空。「以塔台開啟 Claude」與一般 claude-cli 分頁都經 `startClaudeCliPty`、preset 相同，沒有差別；detached 視窗的工作區在自己的視窗是作用中，會自己 init。helper Worker 不論工作區都補不回（見 1）。
4. **CT 塔台約 13 分鐘後自己恢復**：推斷是使用者切到 BMad-Guide 工作區 → init effect → `startClaudeCliPty` → 冪等 `pty:create` 補回 `agentPreset`，不是 hook 事件（hook 不會寫 preset）。塔台可在使用者的 debug log 找當時的 `[T0403] claude-cli terminal=1eb834d7…: PTY already running, launch command skipped` 佐證（本工單依 🔴 未讀）。
5. **`agentKind` / preset 為空時還影響什麼**（PtyManager 內部，本工單**未改**，renderer 分頁在工作區顯示後恢復、helper Worker 不會恢復）：
   - agy：`isAgyTerminal` 為否 → OSC 7501 `app=antigravity` 的 `noteAgyOsc`、`agentMenuReady`、契約 2 agy 塔台回合訊息卡、`reportAgyHookEvent`（agy plugin 回報被丟，conversation id 與 hooks 狀態不更新）都不作用——**接回的 agy helper Worker 最受影響**。
   - Terminal Server recovery 重建的 env 少了 preset 決定的部分（`claudeCliUpdateGuardEnv`、`agyOscEnv`）；被中斷的 agent 清單快照沒有 `agentPreset`（退回以 `startedAt` / sessionId 判斷，仍會列出）。
   - 塔台宣告存檔（`getTowerDeclaration` 的 `ptyAgent`）缺 → `TowerRolePersistence` 以上次的 `restoredPtyAgents` 補，標題不受影響。
   - 塔台自動換新對話資格（`towerNewConvEligibility`）只用 preset 排除 codex / agy → claude 塔台不受影響（看 hooks 狀態）。
   - `--close-worker` 不受影響（`withSavedWorkerOwnership` 讀已存分頁）。
   - 附帶發現（不在 preset 範圍）：接回的 PTY 沒有 `customEnv` → yolo Worker 的 `isYoloTerminal` 為否（`whoami` 的 `yolo: false`、用量限制自動繼續不作用），renderer 重送的 `customEnv` 也不含 `CT_MODE`。

### 修法與理由

採「主行程讀已存分頁」（比照 `withSavedWorkerOwnership`），在**查詢時**取值：

- `PtyManager`：`handleReplayList` 註冊的 PTY 記 `reattached: true`，新 accessor `isReattached(id)`（唯讀）；⏻ 重啟（經 `create` 建新 instance）與 recovery 重建（新 shell，明確設 `undefined`）拿掉；冪等 `pty:create` 是同一個 PTY，保留。
- `terminal-query-handlers`：`SavedTabInfo` 多 `agentPreset`（preset id 形狀、`none` 不算）與 `workorder`（`normalizeWorkorderId`）；新 `reattachedAgentPreset` / `reattachedWorkorder` / `agentPresetOf` / `workorderOf`：PTY **有記錄就用記錄**，只有 reattached 且沒記錄時依序取 ① 已存分頁的 `agentPreset` / `workorder`；② 存檔沒有 preset 的分頁（Worker），以 `claude-sessions.json` 已還原的值推——agy conversation id → `antigravity-cli`、BAT 注入的 claude session 名稱（`--name` 只注入 claude-cli 啟動）→ `claude-cli`。`whoami` 的 `agent` / `workorder`、`list` 的 `workorder`、三者的 `agentKind` / `agentSessionId`（照 T0988 規則由 `agentKind` 與已知 session id 算出，不另造 id 來源）都改經這兩個函式。

理由：
- 查詢時讀，不受啟動時 window registry 快取是否已載入影響（holder 接回在 `startTerminalServer()` 內，早於多數 `readAll()`），也涵蓋從未顯示的工作區。
- 不寫進 `PtyInstance`：若把 workorder 寫進 instance，`withSavedWorkerOwnership` 會改走 `getTowerTerminalId`（讀 `customEnv`，接回的 PTY 沒有）而讓 `--close-worker` 歸屬回歸；preset 寫進 instance 會改變 recovery env 與 agy 行為，超出「最小可行」。
- Worker 的 preset 沒有任何已存分頁資料可取，session 名稱只在 BAT 自己以 claude-cli 啟動時注入，所以用它推斷不會把手動在 shell 裡跑 claude（只有 plugin 回報的 session id）的分頁誤判；不用 session id 推。
- 🔴 遵守：只補空值、不覆寫；不接受請求參數；未改 PTY 生命週期 / spawn / `created` / hold / `RECOVERY_PENDING`、`TowerRolePersistence`、`--set-role`、holder 協定與 key、權杖、`HELPER_CHANNEL_ROLES`、`rebuiltWorkerCreateOptions`。headless 沒有 Terminal Server，`isReattached` 永遠為否，行為不變。

已知限制（寫進 docs）：codex Worker（無存檔 preset、無 session 可推）接回後仍沒有 `agent` / `agentKind`（`agentSessionId` 本來就 `null`）；system claude 太舊（沒注入 `--name`）的 Worker 推不出 preset；接回後才結束的 PTY 的結束紀錄沒有這些欄位；第 5 點的 PtyManager 內部 consumer 未改。

### 驗證

- **新測試** `electron/__tests__/reattach-agent-preset-t1067.test.ts`（13 例，真 PtyManager＋假 Terminal Server `pty:list`）：`isReattached` 設定 / 冪等 re-create 保留 / ⏻ 重啟與 recovery 重建拿掉 / 新建 PTY 為否；未顯示工作區的塔台 `whoami` / `get-state` / `list` 有 `agent: claude-cli`、`agentKind: claude`、`agentSessionId` = 還原的 session id；helper claude Worker 的 `workorder` 與 `agentKind`；作用中工作區 Worker（re-create 不帶 preset / workorder）；agy Worker → `antigravity`；🔴 不覆寫（re-create 記錄的 `codex-cli` / `T0002` 優先於存檔）；沒有存檔資料、`created: true`、⏻ 重啟後、接回後結束 → 行為不變；`savedTabsFromRegistry` 新欄位的格式檢查。
- **worktree `npm ci`**：exit 0。
- **`npm run test:unit`**：605 檔 passed / 2 skipped；10608 tests passed / 43 skipped（68.84 s）。
- **`npx vite build`**：exit 0。
- **`npm run typecheck`** = 0；**`npm run typecheck:electron`** = 0。
- **隔離實例實測**（開分頁 → 關主視窗留 Terminal Server → 重開選保留）：**未做**。要在隔離 userData 起一個打包外的 Electron 實例、讓 Terminal Server 跨主行程存活並在 GUI 回答 Recovery 提示，本 Worker 沒有現成不碰使用者 Terminal Server / holder 的腳本；接回路徑（`pty:list` → `handleReplayList` → 查詢）已以真 PtyManager 單元測試覆蓋。建議塔台在下一個預覽版以實機升級接回確認 CT 塔台（非作用中工作區）與 helper Worker 的 `bat_whoami` / `bat_list_terminals`。

### 相關通過案例

逐檔核對（本工單只加查詢 fallback 與一個唯讀旗標；下列測試未改期望值，全部通過）：

| 範圍 | 測試檔 | 結果 |
|---|---|---|
| recovery-create-hold（T0578 / T0580） | `electron/__tests__/recovery-create-hold.test.ts` | PASS |
| upgrade-interruption / holder 接回（T0821 / T0861） | `upgrade-interruption.test.ts`、`holder-reattach.test.ts` | PASS |
| tower-role 持久化（T0949 / T1025） | `tower-role-restore.test.ts`、`src/stores/__tests__/tower-role-resync.test.ts` | PASS |
| worker-ownership / close-worker（T0537） | `worker-ownership.test.ts`、`close-worker.test.ts` | PASS |
| panel-worker-role（BUG-245 / 246 / 258） | `panel-dispatch-t1007.test.ts`、`rebuilt-worker-create-log.test.ts`、`src/lib/__tests__/panel-worker-helper-t1010.test.ts` | PASS（期望值未改） |
| claude-session 持久化（T0642） | `claude-session-query.test.ts` | PASS |
| terminal-query-handlers（T0582 / T0643） | `terminal-query-handlers.test.ts`、`terminal-list-towers.test.ts` | PASS |
| agy P2（T0988） | `agy-tab-p2.test.ts` | PASS |

判定：沒有任何已通過案例的預期結果改變。

### 互動紀錄

- [02:37] 開工：CT_MODE=yolo、CT_INTERACTIVE=0，worktree 隔離；未向塔台提問（修法在工單指定方向與 `affects_files` 內可決定）。
- [02:47] 📥 塔台補充檢查（驗證後補做一次、提交前、填回報前）：沒有 `## 塔台補充（…）` 段落。

### 遭遇問題

- 決策（未提問、事後回報）：helper Worker 的 preset 在 BAT 已存分頁中不存在，採「以 `claude-sessions.json` 還原的 agy id / BAT 注入的 claude session 名稱推斷」而不是新增存檔欄位（後者要改 `terminal-command-handlers.ts` / `preload.ts` / 型別，超出 `affects_files`，且舊分頁第一次升級仍補不回）。若塔台要涵蓋 codex Worker 或讓 PtyManager 內部（agy OSC / plugin 回報、recovery env）也恢復，建議另開工單：helper / 面板 Worker 分頁存 PTY preset，並在接回時寫回 `PtyInstance.agentPreset`（需處理 registry 快取載入時機）。
- 附帶發現：接回的 yolo Worker `isYoloTerminal` 為否（`customEnv.CT_MODE` 不還原），見〈原因〉5，建議塔台評估是否開單。
- 流程備註：Phase 3 的塔台補充檢查節點 1 在驗證之後才補做（結果無新段落，不影響）。
