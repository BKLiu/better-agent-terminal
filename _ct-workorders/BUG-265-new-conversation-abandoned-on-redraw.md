---
schema_version: 1
schema_kind: bug
id: BUG-265
title: "塔台自動換新對話倒數最後幾秒切回塔台分頁，resize 重畫的輸出被判為 output-active，換新被放棄且畫面沒有說明"
status: CLOSED
severity: medium
reproducibility: "GitHub #33 外部回報（macOS，BAT 0.8.2-pre.6 本機建置、CT 6.6.0）；倒數最後幾秒切回塔台分頁必然發生，兩次都重現，倒數期間沒切分頁的三次都成功"
created_at: "2026-12-08T12:57:57+08:00"
updated_at: "2026-12-09T07:40:47+08:00"
closed_at: "2026-12-09T07:40:47+08:00"
closed_reason: "0.8.2-pre.9 程式碼自動驗收 T1075 PASS：e2e t1066 N9 連 2 次（切分頁＋縮放 → waiting-quiet → 完整換新）、新增 N10a（輸出 10 s 後停 → 換新）/ N10b（輸出 > 30 s → output-active 取消＋原因橫幅），N1～N10 全過（D778）"
impact:
  - tower-new-conversation
links:
  discovered_in: "GitHub issue #33（外部測試者回報）"
  related: [T1053, T1064, T1066, T1072, PLAN-068]
---
# BUG-265 — 自動換新倒數結束時，切回分頁的重畫讓換新被放棄

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（使用者正常切換分頁就會讓功能失效，而且畫面沒有任何說明） |
| 可重現 | 外部回報兩次重現（倒數最後 3～4 秒切回塔台分頁） |
| **狀態** | 🚫 CLOSED（0.8.2-pre.9 程式碼自動驗收 T1075 PASS：e2e t1066 N9 連 2 次（切分頁＋縮放 → waiting-quiet → 完整換新）、新增 N10a（輸出 10 s 後停 → 換新）/ N10b（輸出 > 30 s → output-active 取消＋原因橫幅），N1～N10 全過（D778）） |
| 回報者 | GitHub #33 外部回報 |

## 現象

- 預期：`bat-terminal.mjs --new-conversation --now` 排程成功、回合結束、倒數 60 秒結束後送 `/clear` → `/control-tower`。
- 實際：倒數最後幾秒把塔台分頁切回前景 → TerminalPanel `doResize` → Claude Code 重畫整個畫面、PTY 有輸出 → 倒數結束時守門判 `output-active`（`TOWER_NEW_CONV_OUTPUT_QUIET_MS` = 5 s 內有輸出），換新直接結束，橫幅消失，沒有任何說明。`bat-scripts.log`：`tower-new-conversation ended phase=countdown reason=output-active`。
- 原因：`/clear` 前守門（T1053，`electron/tower-new-conversation.ts`）任一不符一律取消；resize 觸發的重畫和真的回合輸出分不開；取消時畫面只對 `clear-failed` / `start-failed` / `no-window` 有原因文字。

## 處置

- 2026-12-08 第一百五十三 session：U-155：A → 倒數結束遇到輸出時先等輸出安靜（有上限）並重新檢查其他守門再送；仍不安靜才取消，並在畫面留原因（D759，T1072）。
- 2026-12-08 T1072（Worker）：已修（commit `e3611884`，分支 `ct/T1072`）。倒數結束只有「輸出未安靜」不符時進 `waiting-quiet`：等 5 s 安靜（上限 30 s）、全部守門重跑才送 `/clear`；到上限仍輸出才取消 `output-active`。被守門取消時持有分頁的視窗顯示原因（橫幅＋系統通知）。e2e N9 實測：倒數最後 4 秒切分頁＋縮放視窗 → `waiting-quiet` → `result=quiet waitedMs=6128` → 完整換新。待合併、部署後實機驗證再 CLOSED。
- 2026-12-08 第一百五十四 session：`v0.8.2-pre.8` 發佈（D766）；GitHub #33 留言補版號後關閉。待實機驗收（倒數最後幾秒切回分頁 / 縮放仍完成換新）再 CLOSED。

- 2026-12-09 07:40 第一百五十五 session：自動驗收 T1075 PASS → CLOSED（D778）。
