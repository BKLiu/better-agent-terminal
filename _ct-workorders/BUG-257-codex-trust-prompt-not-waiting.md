---
schema_version: 1
schema_kind: bug
id: BUG-257
title: "Codex 在新資料夾的「Trust this folder?」畫面不被 BAT 當成等使用者（`idle`、`agentStarted: false`、沒有 ⚠️），派工只得到 `started: unconfirmed`"
status: CLOSED
severity: low
reproducibility: "T1035 聯合測試 X-3（codex 0.172.0、隔離 CODEX_HOME、新資料夾）：必定發生"
created_at: "2026-11-30T17:12:48+08:00"
updated_at: "2026-11-30T19:54:01+08:00"
closed_at: "2026-11-30T19:54:01+08:00"
closed_reason: "交付版 v0.8.2-pre.3 小聯合驗收 T1041 C-1-4（Codex Worker 無信任提示）BAT 端 PASS、CT T0612 判定 0 FAIL（D679）"
impact:
  - codex
  - blocked-state
links:
  discovered_in: "T1035 回報區〈偏差〉4、`ct651-accept/results-651/BAT-judgement.md`〈BAT 端發現〉2、`X-3.md`"
  related: [T0621, T0600, T1035]
---
# BUG-257 — Codex 信任資料夾畫面不算「等你」

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只在 Codex 第一次進新資料夾時；塔台照契約收到 exit 8、不重派，但使用者看不到 ⚠️ 不知道要去按 Trust） |
| 可重現 | 必定（T1035 X-3） |
| **狀態** | 🚫 CLOSED（交付版 v0.8.2-pre.3 小聯合驗收 T1041 C-1-4（Codex Worker 無信任提示）BAT 端 PASS、CT T0612 判定 0 FAIL（D679）） |
| 回報者 | T1035 Worker（2026-11-30） |

## 現象

- 派 Codex Worker 到 Codex 沒信任過的資料夾，Codex 先顯示「Trust this folder?」，此時 BAT 的狀態是 `idle`、`agentStarted: false`、縮圖沒有 ⚠️；派工 `--wait-started` 逾時回 `started: unconfirmed`（exit 8，契約內）。
- 預期：這個畫面在等使用者，應該顯示 ⚠️（或至少讓塔台知道 Worker 卡在 Codex 的信任詢問）。
- 待查：Codex 0.172.0 在這個畫面有沒有送 OSC 7501（T0621 的 `blocked`）；沒有的話是否只能從輸出判斷（BAT 規則不從輸出猜狀態，需塔台決策），或改在派工時就讓 Codex 信任該資料夾（對應 agy 的 H-6 做法）。

## 處置

- 第一百四十四 session 開單（D661），處理方式等 U-123。
- T1038 查證（2026-11-30）：codex 0.172.0 在「Trust this folder?」畫面不送 OSC 7501、也不送其他 OSC（T0619 已知限制再確認），BAT 無從判斷。U-124：A（D666）→ 方案 B：helper 派工與面板「▶ 執行」的 codex 命令加 `-c 'projects={'<spawn cwd>'={trust_level='trusted'}}'`（只信任該次 cwd，worktree 派工以最終 cwd 重組；自訂參數已含 `projects`、resume、手動分頁不加）。修正在 `ct/T1038` commit `51c7bf81`（唯一實作 `src/lib/codex-dispatch-trust.ts`）；e2e t0621 3a 未信任 repo → `started`、3b 自訂 `projects` → exit 8 照舊。FIXED，待合併與實機驗收。
- 仍不涵蓋：手動開的 codex 分頁、Hooks need review / Open restricted 等其他啟動前畫面（docs 已知限制）。

## 驗證紀錄

- 2026-11-30 T1041（CT 6.5.2 × BAT `v0.8.2-pre.3` 小聯合驗收 C-1-4，隔離實例 `e2e-652-sx`，Release win.zip，codex-cli 0.172.0，隔離 `CODEX_HOME`）：Claude 塔台（yolo）以 `bat-terminal.mjs … --agent default --skill ct-exec --workorder T0003 --wait-started 30000` 派出 Codex Worker（工作區預設 `codex-cli`）。
  - BAT 送進分頁的命令含 `-c 'projects={''<副本路徑 runs-652\SX>''={trust_level=''trusted''}}'`（日誌 `codex-trust … trusted=cwd`）；CT 的派工命令沒有 `-c projects`。
  - Codex Worker 開工後 0～40 秒畫面都沒有「Trust this folder?」，直接執行 `$ct-exec T0003`；`started:`、exit 0；Worker 收尾 `--submit`，塔台收單。
  - `CODEX_HOME/config.toml` 的 `runs-652` 行數派工前後都是 0（只在該 session 信任，不寫檔）。BAT 端 PASS。
  - 對照（預期）：手動開的 Codex 塔台分頁（SC）照舊問信任；E-5 的空資料夾（非 git）手動分頁沒有問。
  - 證據：`<使用者資料夾>/AppData/Local/ct652-accept/results-652/C-1-4.md`、`C-1-4/`（repo 外）；CT 端判定由 CT 塔台做。狀態未改（塔台決定）。
