---
schema_version: 1
schema_kind: bug
id: BUG-256
title: "分頁 shell 是 Windows PowerShell 5.1 時，agy 派工的信任 JSON（`--settings '{\"trustedWorkspaces\":[…]}'`）雙引號被拆掉，agy 立即結束、派工 exit 8"
status: FIXING
severity: low
reproducibility: "T1035 聯合測試 G-2（交付版 v0.8.2-pre.2、隔離實例 `shell: powershell`）：必定發生"
created_at: "2026-11-30T17:12:48+08:00"
updated_at: "2026-11-30T17:18:21+08:00"
impact:
  - antigravity-cli
  - dispatch
links:
  discovered_in: "T1035 回報區〈BAT 端判定〉G-2-1、`ct651-accept/results-651/G-2.md`"
  related: [T0992, T1002, T1035]
---
# BUG-256 — PowerShell 5.1 分頁的 agy 派工信任 JSON 被拆壞

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（預設 shell 是 pwsh 7；只有使用者改成 Windows PowerShell 5.1 才會遇到） |
| 可重現 | 必定（T1035 G-2） |
| **狀態** | 🔧 FIXING（T1037，U-123，D662） |
| 回報者 | T1035 Worker（2026-11-30） |

## 現象

- 分頁 shell 為 Windows PowerShell 5.1 時，BAT 組的 agy 派工命令（`agy --settings '{"trustedWorkspaces":["<cwd>"]}' … -i "/ct-exec T####"`，T0992 / H-6）傳給原生程式時，PowerShell 5.1 把 JSON 裡的雙引號拆掉（5.1 的原生參數引號規則與 7.3+ 不同）→ agy 回 `--settings must be a JSON object` 立即結束 → 派工 `--wait-started` exit 8（`started: unconfirmed`），塔台照規則不自動重派。
- 預期：5.1 分頁也能正確傳 JSON（例：依 shell family 跳脫內層雙引號，或改用檔案路徑形式的 `--settings`）。
- 舊候選「PowerShell 5.1 信任 JSON 引號」即此問題（現在有實證）。

## 處置

- 第一百四十四 session 開單（D661），處理方式等 U-123。
