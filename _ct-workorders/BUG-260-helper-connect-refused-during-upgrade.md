---
schema_version: 1
schema_kind: bug
id: BUG-260
title: "升級時 BAT 主行程重啟的空檔（約 25 秒～2.5 分鐘），holder 裡繼續跑的 Worker 呼叫 `bat-notify` 等 helper 連線被拒，完成通知直接失敗（塔台沒被叫醒）"
status: CLOSED
severity: low
reproducibility: "T1042 日誌：11-30 09:25Z `bat-notify` exit 1 `connect-failed` 1 次；同期 hook 回報 `CONNECT_FAILED` 約 52 筆、`bat-mcp` 1 筆，都在升級空檔"
created_at: "2026-12-03T17:06:09+08:00"
updated_at: "2026-12-09T07:36:17+08:00"
closed_at: "2026-12-09T07:36:17+08:00"
closed_reason: "自動驗收 T1074 R5 PASS（隔離實例：BAT 結束後才發的 bat-notify 以 ECONNREFUSED 重試 3 次、重開後 connect-retry-end result=connected、輸出與 exit code 不變；接受後即關閉的埠不重試）；實機 6 次升級空檔內沒有 helper 撞到（D777）"
impact:
  - helper
  - pty-holder
links:
  discovered_in: "T1042〈改善計畫〉2；使用者 U-126：B（D681）"
  related: [T1042, PLAN-065, T0860, T0861]
---
# BUG-260 — 升級空檔 helper 連線被拒

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（每次升級才有，但 Worker 的完成通知遺失時塔台不會被叫醒） |
| 可重現 | 升級（PTY holder 保留）期間 Worker 送通知即可 |
| **狀態** | 🚫 CLOSED（自動驗收 T1074 R5 PASS（隔離實例：BAT 結束後才發的 bat-notify 以 ECONNREFUSED 重試 3 次、重開後 connect-retry-end result=connected、輸出與 exit code 不變；接受後即關閉的埠不重試）；實機 6 次升級空檔內沒有 helper 撞到（D777）） |
| 回報者 | T1042 每週日誌清查 |

## 現象

- PTY holder 保留時（PLAN-065），升級中 claude Worker 繼續跑；BAT 主行程停止到重開接回之間，RemoteServer 不在，helper 連線被拒（`durationMs` 4–8 ms）。
- `bat-notify` 完成通知 exit 1 `connect-failed`，塔台收不到；hook 回報靜默失敗（設計如此），blocked / 回合狀態在接回後可能不準直到下一個 hook。

## 建議方向（T1042）

- `bat-notify`（及 `bat-terminal` 的寫入類呼叫）在「連線被拒」時短暫重試（例如最多 60–90 秒、退避），🔴 exit code / stdout 契約不變、不重複送出（只有連線沒建立才重試）；hook（`bat-hook.mjs`）維持 1.8 s 時限與靜默失敗，不重試。

## 處置

- 2026-12-03 開單 → FIXING（T1044）（U-126：B，D681）。
- 2026-12-03 T1044 → FIXED（`faa12f8e`，branch `ct/T1044`）：`bat-notify.mjs` 全部模式與 `bat-terminal.mjs` `--close-worker` / `--answer` 遇 `ECONNREFUSED` 以 1 → 2 → 4 → 8 s（封頂）重試、總計 90 s，之後照原樣失敗；只重試連線被拒（連上後不重試、不重送），輸出 / exit code 不變；派工、`--set-role`、`--worktree-status`、查詢、hook、MCP 不重試。唯一實作 `scripts/_bat-connect-retry.mjs`。驗收：下次升級（holder 保留）時 Worker 在空檔內送完成通知，`bat-scripts.log` 有 `connect-retry` / `connect-retry-end result=connected`、塔台被叫醒。

- 2026-12-09 07:36 第一百五十五 session：自動驗收 T1074 PASS → CLOSED（D777）。
