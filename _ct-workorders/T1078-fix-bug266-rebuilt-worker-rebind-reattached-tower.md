---
schema_version: 1
schema_kind: workorder
id: T1078
title: "修 BUG-266：BAT 重開接回後，重建的 Worker 分頁要再綁回仍在執行、宣告已還原的塔台"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-09T07:55:05+08:00"
started_at: "2026-12-09T07:56:36+08:00"
updated_at: "2026-12-09T08:06:41+08:00"
completed_at: "2026-12-09T08:06:41+08:00"
session_ids:
  - "9f03ea4e-a570-451b-9233-7c44d70cbb05"
depends_on: []
related:
  - "BUG-266（T1074 觀察）；BUG-246 / T1010（重建 Worker 的角色規則：存的塔台仍宣告中 → 再綁，否則 restricted）；BUG-262 / T1045（角色決定日誌）；T0949 / BUG-230（接回後還原塔台宣告）；BUG-259 / T1067（接回 PTY 的 `isReattached`、從已存分頁補值）"
  - "CLAUDE.md「遠端 Tower 通知（PLAN-036 K）」節（`decidePanelWorkerRole` / `rebuiltWorkerCreateOptions`）、「塔台分頁標題（T0562，D147）」節（`TowerRolePersistence` / `decideTowerRoleRestore`）；docs `docs/agent-guide/remote-tower-notify.md`"
  - "重現基礎：`e2e/t1074-reattach-worker-fields.spec.ts`（R4 會記 `restricted (tower-gone)`）"
affects_files:
  - electron/panel-worker-role.ts
  - electron/handlers/pty.ts
  - electron/pty-manager.ts
  - electron/terminal-role.ts
  - electron/main.ts
  - electron/__tests__/
  - e2e/t1074-reattach-worker-fields.spec.ts
  - docs/agent-guide/remote-tower-notify.md
  - CLAUDE.md
  - _ct-workorders/T1078-fix-bug266-rebuilt-worker-rebind-reattached-tower.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 先確認根因再改：T1074 的推測（`decideRebuiltPanelWorkerRole` 以 `listDeclaredTowers(workspaceId)` 找塔台，接回的塔台 PTY 在 renderer 重送它的 `pty:create` 之前沒有工作區資訊）未驗證。回報區寫明實際原因與證據。"
  - "🔴 不變式：角色只由主行程決定、絕不升成 tower；塔台不在或沒有宣告時照舊 `restricted`；歸屬只來自 BAT 自己存的資料，不接受請求參數；權杖與 env 規則（BUG-245 / 246 / 258）不變；`created=false` 不套用新 env 的行為不變；日誌不記權杖。"
  - "🔴 e2e 只用隔離實例；不碰使用者正在用的 BAT。改 `electron/**` → `npm run typecheck:electron` = 0；有改 `src/**` → `npm run typecheck` = 0；`npm run test:unit` 全過。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1078 — 修 BUG-266：重建的 Worker 再綁接回的塔台

## 背景

T1074 隔離實例 R4 與使用者實機日誌（pre.7 / pre.9 升級接回）都看到：塔台 PTY 已接回、`--set-role` 宣告也已還原，Worker 分頁所屬工作區顯示時 renderer 重送 `pty:create`，重建 Worker 的角色決定卻是 `restricted (tower-gone)`。目前兩次都是 Worker PTY 仍存活（`created=false`，不套用）所以沒有影響；但 Worker PTY 已不在、塔台接回時，重建的 Worker 會變 restricted，不能通知塔台。細節見 BUG-266。

## 任務

1. 查證根因（讀 `decideRebuiltPanelWorkerRole` / `rebuiltWorkerCreateOptions` 與接回時塔台宣告、工作區資訊何時可得）。
2. 修正：接回的塔台仍在執行且宣告已還原時，重建的 Worker 決定為再綁該塔台；與重送 `pty:create` 的先後順序無關（例：塔台分頁所在工作區還沒顯示過）。
3. 測試：
   - 單元測試涵蓋：塔台接回且宣告已還原 → 再綁；塔台不在 / 未宣告 → restricted（原行為）。
   - 擴充 `e2e/t1074-reattach-worker-fields.spec.ts`：R4 改為期望再綁（日誌決定不是 `tower-gone`）；新增 R6：Worker PTY 在 BAT 結束期間被結束（或以其他方式讓它不在），重開接回後重建的 Worker 有 `BAT_TOWER_TERMINAL_ID`（綁塔台），能 `bat-notify` 到塔台。連跑 2 次。
4. 同步更新 `docs/agent-guide/remote-tower-notify.md` 與 CLAUDE.md 對應句（只改必要文字）。
5. commit 到 `ct/T1078`；BUG-266 狀態由塔台改。

## 驗收

- 根因有證據；修正後 R4 / R6 通過（2 次）、既有 R1～R5 不回歸。
- `npm run typecheck` / `typecheck:electron` = 0 / 0；`npm run test:unit` 全過（記數量）。
- 不變式（memory_overrides 第 2 點）逐條在回報區確認。

---

## 回報區

> 由 Worker 填寫。

### 待塔台決策

#### Q-1：修正要從哪裡取得接回塔台的工作區？需要把 `electron/main.ts` 加進 `affects_files`（一行接線）嗎？
- **提問時間**：2026-12-09T07:58:11+08:00
- **根因（已查證）**：`handleReplayList`（`electron/pty-manager.ts:934`）登記接回的 PTY 時沒有 `workspaceId`，要等 renderer 重送該分頁自己的 `pty:create` 才補（`pty-manager.ts:2134`）。`listDeclaredTowers(ws)` 只比 `instance.workspaceId`，所以塔台宣告雖已在 `onSurvivingPtys` → `TowerRolePersistence.settle` 還原，仍不算在任何工作區。claude 塔台分頁的 `pty:create` 要先 await `getShellFromSettings` / `claude.getCliPath` / `withBatMcpLaunchArgs`（`src/components/WorkspaceView.tsx:782–832`），一般 / 自訂 CLI 的 Worker 分頁先到 → `tower-gone`。塔台工作區從沒顯示過時更是永遠找不到。
- **選項**：
  - **A（推薦）**：`registerPtyHandlers` 多一個選用 dep `savedWorkspaceOf(id)`，main.ts 以既有 `savedTabsFromRegistry(windowRegistry.getCachedEntries())` 接線（一行）；`decideRebuiltPanelWorkerRole` 在「存的塔台正在執行、已宣告 tower、主行程還不知道它的工作區」時，以 BAT 自己存的分頁工作區比對。headless 沒有接回，不接線、行為不變。升級接回（舊版寫的 `tower-roles.json`）第一次就有效。
  - **B**：不動 main.ts，改把塔台工作區存進 `tower-roles.json`（`terminal-role.ts`），還原宣告時一起還原。全在 `affects_files` 內，但舊版寫的 `tower-roles.json` 沒有這欄 → 從修正前版本升級的**第一次**接回仍是 `tower-gone`（使用者實機的情境正是升級接回）。
  - **C**：A＋B 都做。
  - 其他。
- **建議與理由**：A。資料來源是 BAT 自己存的分頁（與 `terminal-query-handlers` 的 `savedTab` 同一來源，T1067 已用），改動最小、升級第一次就有效；B 多一個持久化欄位又有升級缺口。
- **影響**：A 需把 `electron/main.ts` 加進 `affects_files`（只加 `registerPtyHandlers` 的一個 dep）。
- **是否阻擋後續步驟**：是（修正位置取決於此）。

### 完成狀態

- **狀態**：FIXED（修正已 commit 在 `ct/T1078`，等塔台合併；BUG-266 狀態由塔台改）
- **落點檢查**：PASS — C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `affects_files` 皆存在；C-2 無 `branch` 欄位。`CT_HOME` = `D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/better-agent-terminal`，`CT_WORKTREE_BRANCH` = `ct/T1078`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。
- **session_id**：9f03ea4e-a570-451b-9233-7c44d70cbb05

### 產出摘要

**根因（已查證，推翻／補全 T1074 的推測）**

1. 接回的 PTY 由 `handleReplayList`（`electron/pty-manager.ts` 約 934 行）登記，只有 `id` / `pid` / `cwd` / `reattached`，**沒有 `workspaceId`**；要等 renderer 重送「該分頁自己」的 `pty:create`，才在冪等分支補上（同檔約 2134 行，T0523）。
2. 塔台宣告在 `onSurvivingPtys` → `TowerRolePersistence.settle` 就已還原（早於任何 `pty:create` 放行），所以塔台 `role === 'tower'` 已在，但 `listDeclaredTowers(ws)` 只比 `instance.workspaceId`，接回的塔台不屬於任何工作區。
3. 先後順序：claude 塔台分頁的 `pty:create` 要先 await `getShellFromSettings` / `claude.getCliPath` / `withBatMcpLaunchArgs`（`src/components/WorkspaceView.tsx` `startClaudeCliPty`，782–832 行），一般 / 自訂 CLI 的 Worker 分頁先送到 → `decideRebuiltPanelWorkerRole` 讀到空清單 → `restricted (tower-gone)`。塔台分頁所在工作區沒顯示過時，塔台的 `pty:create` 根本不會送。
4. 證據：單元測試 `rebuilt-worker-reattached-tower.test.ts`「root cause」一案以真 `PtyManager`＋假 Terminal Server 重現：還原後 `getTerminalRole(T) = 'tower'`、`getTerminalInfo(T).workspaceId` 為 undefined、`listDeclaredTowers(ws) = []`。T1074 R4 與實機日誌的 `not applied: restricted (tower-gone)` 即此結果；修正後 e2e R4 改記 `not applied: worker tower=<T>`。

**修正（塔台 Q-1 裁示 A）**

- `electron/panel-worker-role.ts`：`PanelWorkerRoleContext` 加選用 `isDeclaredTowerWithoutWorkspace(id)` / `savedWorkspaceOf(id)`；`decideRebuiltPanelWorkerRole` 在存的塔台不在 `listDeclaredTowers(ws)` 時，只有「該塔台 PTY 仍在執行、已宣告 tower、主行程不知道它的工作區」**且**「BAT 存的該塔台分頁工作區 = Worker 的工作區」才再綁；其餘照舊 `tower-gone`。
- `electron/pty-manager.ts`：新增 `isDeclaredTowerWithoutWorkspace(id)`（`role === 'tower' && !workspaceId`，只讀）。
- `electron/handlers/pty.ts`：`PtyHandlerDeps.savedWorkspaceOf?`（選用）；重建時傳顯式的決策 context（`listDeclaredTowers`、`isDeclaredTowerWithoutWorkspace`、`savedWorkspaceOf`），對缺方法的 mock 容錯。
- **`electron/main.ts` 的改動（Q-1 授權，只這一行接線）**：`registerPtyHandlers` 多傳 `savedWorkspaceOf: id => savedTabsFromRegistry(windowRegistry.getCachedEntries()).get(id)?.workspaceId`。headless（`electron/remote/headless-entry.ts`）不接線 → 行為不變（沒有接回）。
- 測試：新檔 `electron/__tests__/rebuilt-worker-reattached-tower.test.ts`（12 項：純決策表 6 項＋真 `PtyManager` 接回情境 6 項）。
- e2e `e2e/t1074-reattach-worker-fields.spec.ts`：多派第三個 Worker（`T9743`）；R4 改為期望 `not applied: worker tower=<T>`；新增 R6（BAT 結束期間 `taskkill /T /F` 該 Worker 的 PTY 樹 → 重開接回、顯示塔台工作區後重建為 `worker tower=<T>`、新 shell 的 `BAT_TOWER_TERMINAL_ID` = 塔台、`bat-notify.mjs --no-pty-write` 到塔台 exit 0）；案例數 5 → 6。
- 文件：`docs/agent-guide/remote-tower-notify.md`（角色表 `restricted` 列與「生命週期」各補一句）、`CLAUDE.md`「遠端 Tower 通知（PLAN-036 K）」節 BUG-246 句尾補一句。

**驗證**

| 項目 | 結果 |
|---|---|
| `npm run typecheck:electron` | 0 錯誤 |
| `npm run typecheck` | 0 錯誤（本單未改 `src/**`，仍跑） |
| `npm run test:unit` | 全過：613 檔通過、2 檔略過；10,970 項通過、49 項略過 |
| e2e `t1074-reattach-worker-fields.spec.ts` 第 1 次（隔離實例） | R1 R2 R3 R4 R5 R6 全 PASS（1.2 m） |
| e2e 第 2 次 | R1 R2 R3 R4 R5 R6 全 PASS（1.2 m） |

e2e 證據（第 2 次）：R4 兩個 Worker `saved helper Worker → created=false (unchanged: PTY still running; not applied: worker tower=c46c33a6-…)`、PTY pid 接回前後相同；R6 `saved helper Worker → worker tower=c46c33a6-…`，新 shell `BAT_TERMINAL_ID=<W3> BAT_TOWER_TERMINAL_ID=<T> token=set port=set`，`bat-notify` exit 0 `✓ Notified c46c33a6…: T1074 R6 notify`。第 1 次同樣結果（W3 pid 39584 → 38020）。e2e 前先 `npx vite build`（exit 0）。

**不變式逐條確認（memory_overrides 第 2 點）**

1. 角色只由主行程決定、絕不升成 tower：決策仍只回 `worker`（綁存的塔台）或 `restricted`；`applyPanelWorkerRole` 未改。✅
2. 塔台不在或沒有宣告 → 照舊 `restricted`：單元測試「Tower never declared」「Tower PTY is gone」「saved tab in another workspace」「headless」皆 `tower-gone`。✅
3. 歸屬只來自 BAT 自己存的資料、不接受請求參數：塔台 id 來自已存分頁的 `helperWorker` / `panelWorker`（既有）；工作區來自 `windowRegistry` 的已存分頁，`pty:create` payload 不新增任何欄位；請求帶的 `BAT_TOWER_TERMINAL_ID: 'spoofed'` 仍被取代（單元測試）。已知工作區不被覆寫（只在 `!workspaceId` 時採用）。✅
4. 權杖與 env 規則（BUG-245 / 246 / 258）不變：權杖簽發、`helperRole` 欄位、`applyPanelWorkerCtMode`（只給面板派工）皆未改。✅
5. `created=false` 不套用新 env：handler 的建立 / 日誌路徑未改；單元測試與 e2e R4 都是 `created=false (unchanged …)`、PTY pid 不變。✅
6. 日誌不記權杖：日誌行只多了塔台 id；e2e 既有斷言（debug log 無 `batcap.`、無 server token）兩次通過。✅

### 互動紀錄

- [07:58] Q-1：修正從哪裡取得接回塔台的工作區、是否把 `electron/main.ts` 加進 `affects_files` → A（塔台，BAT 通道 `q-af7de885-…` answered choice 1）：採用 A，main.ts 只限一行接線，工作區只取 `savedTabsFromRegistry`、不接受請求參數，只在塔台 PTY 執行中、宣告已還原、主行程不知工作區時用；B 不做；回報區寫明 main.ts 改動 → Action：照 A 實作，frontmatter `affects_files` 加 `electron/main.ts`，刪 `tower_question`。

### Renew 歷程

（無）

### 遭遇問題

- worktree 沒有 `node_modules`：依專案慣例 `npm ci`（749 套件，`electron-winstaller` install script 被擋屬預期）。
- 第一次用 heredoc 送 e2e 修改腳本被 bash-length-guard hook 擋下（約 9,282 字元）→ 改用 Write 寫腳本再執行，未造成任何半套修改。
- 未在本單處理（建議另評估）：面板「▶ 執行」的新派工 `decidePanelWorkerRole` 同樣只比 `instance.workspaceId`；若在接回後、塔台分頁還沒重送 `pty:create` 時從面板派工，可能判成 `no-tower`。實務上要先顯示該工作區才能按，claude 塔台分頁的 `pty:create` 通常已到，風險低；本單依範圍只修重建 Worker。

### 隔離分支證據（僅 `isolation: worktree` 工單，v5.3.0+）

- **branch**：`ct/T1078`
- **base_sha**：`08bb6a159e072f66c60df67322ea56dc1f3ad97d`
- **validated_sha**：`2af62bbd866369809fc6ae461c6049a0f3437f96`（驗證關卡在 commit 前對同一份工作樹執行：typecheck × 2、`test:unit`、`vite build`、e2e × 2；驗證後到 commit 之間沒有任何檔案變更，commit 的樹即驗證的樹）
- **head_sha**：`2af62bbd866369809fc6ae461c6049a0f3437f96`
- `git -C "$CT_WORKTREE" status --porcelain`：空
- 產品 commit：`2af62bbd fix(pty): rebind a rebuilt Worker to its reattached Tower (BUG-266, T1078)`

### 回報時間

- 2026-12-09T08:05:53+08:00

## 塔台收尾補記

- 2026-12-09 08:07 Worker 回報狀態寫 `FIXED`，工單狀態改 `DONE`（BUG-266 由塔台改 FIXED）。合併：與 T1079 / T1080 一起開合併工單（D784）。
