---
schema_version: 1
schema_kind: bug
id: BUG-266
title: "BAT 重開接回後，塔台仍在執行且宣告已還原，重建的 Worker 分頁角色仍判成 `restricted (tower-gone)`"
status: CLOSED
severity: low
reproducibility: "T1074 隔離實例 R4 兩次都出現；使用者實機日誌 2026-12-08 pre.7 / pre.9 升級接回各一次（皆 `created=false`，當次未套用）"
created_at: "2026-12-09T07:37:21+08:00"
updated_at: "2026-12-09T09:40:05+08:00"
closed_at: "2026-12-09T09:40:05+08:00"
closed_reason: "修正 T1078 `2af62bbd`（經 T1082 併入 `main`）隨 `v0.8.2` 正式版發佈（release run `48202941534`）；驗證：合併結果 `e801a322` 上 e2e t1074 R4 / R6（Worker PTY 結束後重建 → 綁回塔台、`bat-notify` exit 0）與單元測試 12 項，交付版 CI tests 全綠（D793）"
impact:
  - helper-capability
  - dispatch
links:
  discovered_in: "T1074〈觀察事項〉"
  related: [T1074, BUG-246, BUG-262, T1010, T1045]
---
# BUG-266 — 塔台接回後，重建的 Worker 仍判成 restricted

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（目前觀察到的兩次都是 `created=false`，決定沒有套用） |
| 可重現 | BAT 重開（升級接回或 Recovery「保留」）後，塔台分頁的 PTY 接回、宣告已還原，Worker 分頁所屬工作區顯示時 renderer 重送 `pty:create` |
| **狀態** | 🚫 CLOSED（修正 T1078 `2af62bbd`（經 T1082 併入 `main`）隨 `v0.8.2` 正式版發佈（release run `48202941534`）；驗證：合併結果 `e801a322` 上 e2e t1074 R4 / R6（Worker PTY 結束後重建 → 綁回塔台、`bat-notify` exit 0）與單元測試 12 項，交付版 CI tests 全綠（D793）） |
| 回報者 | T1074 Worker（自動驗收觀察） |

## 現象

- 預期：同工作區的塔台仍在執行且已還原 `--set-role tower` 宣告 → 重建的 helper / 面板 Worker 分頁決定為再綁該塔台（BUG-246 / T1010 的規則：存的塔台仍宣告中 → 再綁）。
- 實際：日誌記 `[panel-dispatch] pty:create id=<W> saved helper Worker → created=false (unchanged: PTY still running; not applied: restricted (tower-gone))`。
- 影響：Worker PTY 仍存活時（`created=false`）沒有影響；只有「Worker PTY 已不在、塔台 PTY 接回」時，重建的 Worker 會被建成 restricted（沒有 `BAT_TOWER_TERMINAL_ID`，不能通知塔台），而不是重新綁定塔台。

## 推測原因（T1074，未驗證）

- `decideRebuiltPanelWorkerRole`（`electron/panel-worker-role.ts` 約 53 行）以 `listDeclaredTowers(workspaceId)` 找同工作區的已宣告塔台；接回的塔台 PTY 在 renderer 重送它自己的 `pty:create` 之前可能沒有工作區資訊，所以找不到。

## 處置

- 2026-12-09 開單（OPEN，待查；D777）。
- 2026-12-09 07:56 U-163：A → FIXING（T1078，D780）。
- 2026-12-09 08:06 → FIXED（T1078 `2af62bbd`：接回的塔台 PTY 沒有 workspaceId，改從 BAT 存的分頁資料比對工作區後再綁；單元測試 12 項、e2e t1074 R4 / R6 ×2；待合併與下一版）。

- 2026-12-09 09:40 隨 `v0.8.2` 正式版發佈 → CLOSED（D793）。
