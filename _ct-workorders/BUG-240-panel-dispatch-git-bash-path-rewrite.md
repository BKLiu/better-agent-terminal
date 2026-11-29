---
schema_version: 1
schema_kind: bug
id: BUG-240
title: "指揮塔面板一鍵派工的分頁沒有 `MSYS_NO_PATHCONV`：預設 shell 是 Git Bash 時，`/ct-exec T####` 可能被改寫成路徑（claude / agy 共同）"
status: FIXING
severity: low
reproducibility: "推論（T0992 Worker〈已知限制〉）：helper 派工的分頁有 `MSYS_NO_PATHCONV=1`（`scripts/bat-terminal.mjs`，BUG-075 / T0341），面板一鍵派工的分頁沒有；未實測"
created_at: "2026-11-29T16:52:50+08:00"
updated_at: "2026-11-29T16:57:35+08:00"
impact:
  - control-tower-panel
links:
  discovered_in: "T0992（PLAN-071 P3 回報區〈已知限制與後續建議〉）"
  related: [T0992, T0946, BUG-228, BUG-075, PLAN-071]
---
# BUG-240 — 面板一鍵派工在 Git Bash 可能把 `/ct-exec` 改寫成路徑

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只在預設 shell 是 Windows Git Bash、從指揮塔面板一鍵派工時；helper 派工不受影響） |
| 可重現 | 推論，待實測 |
| **狀態** | 🔧 FIXING（T0995，D564） |
| 回報者 | T0992 Worker（2026-11-29） |
| 影響版本 | 既有（claude 面板派工同樣路徑；T0992 起 agy 也走這條） |

## 現象（預期 vs 實際）

- 預期：從指揮塔面板一鍵派工時，Worker 收到 `/ct-exec T####`。
- 推論的實際：面板派工的分頁沒有 `MSYS_NO_PATHCONV`（helper 派工有），也沒有 T0946 的 `MSYS2_ARG_CONV_EXCL` 前綴；Git Bash（MSYS）會把以 `/` 開頭的參數改寫成 Windows 路徑（同 BUG-228 的機制）。

## 處置

- 待塔台排入：實測重現後，比照 T0946（`msysArgConvExclusionPrefix`）或分頁 env 處理，claude / agy 一併修。與 PLAN-071 批次同版（`0.8.1-pre.7`）評估。
