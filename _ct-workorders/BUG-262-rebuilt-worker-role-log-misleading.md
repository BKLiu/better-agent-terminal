---
schema_version: 1
schema_kind: bug
id: BUG-262
title: "`[panel-dispatch] pty:create … saved helper Worker → restricted (tower-gone)` 在 PTY 仍存活（`created: false`，新 env 不套用）時也記，日誌看起來像把活著的 Worker 降級"
status: CLOSED
severity: low
reproducibility: "T1042：升級接回後 7 次，其中至少 2 個 id 同時在 `helper-cap kept restored` 清單裡（PTY 仍存活）"
created_at: "2026-12-03T17:06:09+08:00"
updated_at: "2026-12-09T07:36:17+08:00"
closed_at: "2026-12-09T07:36:17+08:00"
closed_reason: "自動驗收 T1074 PASS：實機日誌 pre.7 與 pre.9 升級接回皆記 created=false (unchanged: PTY still running …)；隔離實例 R4 同（D777）"
impact:
  - logging
  - helper-capability
links:
  discovered_in: "T1042〈改善計畫〉5；使用者 U-126：D（D681）"
  related: [T1042, BUG-246, T1010]
---
# BUG-262 — 重建 Worker 的角色決定日誌誤導

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只有日誌；實際行為正確） |
| 可重現 | 升級接回 / BAT 重開後還原仍存活的 helper Worker 分頁 |
| **狀態** | 🚫 CLOSED（自動驗收 T1074 PASS：實機日誌 pre.7 與 pre.9 升級接回皆記 created=false (unchanged: PTY still running …)；隔離實例 R4 同（D777）） |
| 回報者 | T1042 每週日誌清查 |

## 現象

- `electron/handlers/pty.ts`（約 124 行）在 `pty:create` 建立前就記 `rebuiltWorkerCreateOptions`（T1010 / BUG-246）的決定；PTY 仍存活時回 `created: false`、新 env 不會套用，但日誌只看得到「→ restricted (tower-gone)」。

## 建議方向（T1042）

- 只在真的建立（`created: true`）時記決定，或建立後補記 `created=false (unchanged)`。🔴 角色決定本身（BUG-246 / T1010）、權杖與 env 行為不變。

## 處置

- 2026-12-03 開單 → FIXING（T1045）（U-126：D，D681）。
- 2026-12-03 T1045 修好 → FIXED：commit `46f97361`（`ct/T1045`），細節見 T1045 回報區〈原因〉〈修法與理由〉。

- 2026-12-09 07:36 第一百五十五 session：自動驗收 T1074 PASS → CLOSED（D777）。
