---
schema_version: 1
schema_kind: bug
id: BUG-261
title: "debug 日誌只保留最近 10 個檔，升級頻繁時（含第二實例 / `--installer-quit-request` 留下的 4 行檔）保留不到一週，每週日誌清查看不到前幾天"
status: CLOSED
severity: low
reproducibility: "T1042：2026-12-03 時最舊的 debug 檔是 11-30 06:53，11-25～11-29 已輪替；10 個檔中 3 個是升級時第二實例的 4 行檔"
created_at: "2026-12-03T17:06:09+08:00"
updated_at: "2026-12-09T07:36:17+08:00"
closed_at: "2026-12-09T07:36:17+08:00"
closed_reason: "自動驗收 T1074 PASS：使用者實機 Logs 36 檔約 53 MiB，14 天內全留、一般啟動檔 24 個、second-instance / installer-quit 改名檔不佔名額，符合保留規則（D777）"
impact:
  - logging
links:
  discovered_in: "T1042〈改善計畫〉3；使用者 U-126：C（D681）"
  related: [T1042, PLAN-067, T0823, T0825]
---
# BUG-261 — debug 日誌保留不到一週

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只影響事後查證與每週清查） |
| 可重現 | 一天升級數次即可把 10 個檔用完 |
| **狀態** | 🚫 CLOSED（自動驗收 T1074 PASS：使用者實機 Logs 36 檔約 53 MiB，14 天內全留、一般啟動檔 24 個、second-instance / installer-quit 改名檔不佔名額，符合保留規則（D777）） |
| 回報者 | T1042 每週日誌清查 |

## 現象

- `electron/logger.ts` `MAX_LOG_FILES = 10`，每次啟動一檔（CLAUDE.md「Logging」）。
- 升級時安裝程式啟動的 `--installer-quit-request` 第二實例也 `logger.init`，留下只有 4 行的檔，佔掉保留名額。
- 11-30 一天升級 4 次 → 一週清查有 5 天看不到 debug 日誌。

## 建議方向（T1042）

- 第二實例 / `--installer-quit-request` 不開新的 debug 檔（或寫進既有檔 / `bat-scripts.log`），和／或改成依天數或總大小保留（例如 14 天或 50 MB）。
- 🔴 T0485 啟動期日誌與 early crash capture 規則不變；改動後同步 CLAUDE.md「Logging」與 `docs/agent-guide/logging.md`。

## 處置

- 2026-12-03 開單 → FIXING（T1045）（U-126：C，D681）。
- 2026-12-03 T1045 修好 → FIXED：commit `46f97361`（`ct/T1045`），細節見 T1045 回報區〈原因〉〈修法與理由〉。

- 2026-12-09 07:36 第一百五十五 session：自動驗收 T1074 PASS → CLOSED（D777）。
