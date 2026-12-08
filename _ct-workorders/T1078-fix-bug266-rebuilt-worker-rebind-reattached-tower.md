---
schema_version: 1
schema_kind: workorder
id: T1078
title: "修 BUG-266：BAT 重開接回後，重建的 Worker 分頁要再綁回仍在執行、宣告已還原的塔台"
type: bugfix
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
isolation: worktree
created_at: "2026-12-09T07:55:05+08:00"
started_at: "2026-12-09T07:56:36+08:00"
updated_at: "2026-12-09T07:56:36+08:00"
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

### 完成狀態

### 產出摘要

### 互動紀錄

### Renew 歷程

### 遭遇問題

### 隔離分支證據（僅 `isolation: worktree` 工單，v5.3.0+）

### 回報時間
