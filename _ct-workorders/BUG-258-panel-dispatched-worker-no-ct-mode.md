---
schema_version: 1
schema_kind: bug
id: BUG-258
title: "指揮塔面板「▶ 執行」派出的 Worker 沒有 `CT_MODE`，yolo 塔台收不到 Worker 的完成通知"
status: CLOSED
severity: medium
reproducibility: "T1035 聯合測試 X-3b（交付版 v0.8.2-pre.2，面板「▶ 執行」派 Codex Worker）：必定發生"
created_at: "2026-11-30T17:12:48+08:00"
updated_at: "2026-11-30T19:54:01+08:00"
closed_at: "2026-11-30T19:54:01+08:00"
closed_reason: "交付版 v0.8.2-pre.3 小聯合驗收 T1041 X-3b（面板「▶ 執行」Worker 帶 CT_MODE，yolo 塔台自動收單；ask 對照組只預填）BAT 端 PASS、CT T0612 判定 0 FAIL（D679）"
impact:
  - control-tower-panel
  - dispatch
links:
  discovered_in: "T1035 回報區〈偏差〉4、`ct651-accept/results-651/BAT-judgement.md`〈BAT 端發現〉3、`X-3.md`"
  related: [T1007, BUG-245, T1035]
---
# BUG-258 — 面板「▶ 執行」派出的 Worker 沒有 `CT_MODE`

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（yolo 塔台用面板派工時，Worker 完成後不會自動 `--submit` 通知塔台，塔台停住等不到） |
| 可重現 | 必定（T1035 X-3b；T1035 驅動代使用者在塔台送「T0002 完成」才繼續） |
| **狀態** | 🚫 CLOSED（交付版 v0.8.2-pre.3 小聯合驗收 T1041 X-3b（面板「▶ 執行」Worker 帶 CT_MODE，yolo 塔台自動收單；ask 對照組只預填）BAT 端 PASS、CT T0612 判定 0 FAIL（D679）） |
| 回報者 | T1035 Worker（2026-11-30） |

## 現象

- helper 派工以 `--mode yolo` 注入 `CT_MODE`（Worker 據以決定是否 `bat-notify --submit`）；面板「▶ 執行」（T1007 `terminal:panel-dispatch`，與 helper 共用 `createAgentPromptCommandBuilder`）派出的 Worker 沒有 `CT_MODE` → Worker 以非 yolo 收尾，只預填不送出，yolo 塔台收不到完成通知。
- 預期：面板派工比照塔台目前的 auto-session 模式（契約 2 塔台的 `towerMode`）注入 `CT_MODE`；或面板可選模式。需塔台 / 使用者決定取值來源。

## 處置

- 第一百四十四 session 開單（D661），處理方式等 U-123。
- T1039（U-123：D，D662）修好（`ct/T1039` `df23c8ff`）：`terminal:panel-dispatch` 綁定塔台時以該塔台 `--set-role --mode` 宣告的模式注入 `CT_MODE`（`yolo` 另加 `CT_INTERACTIVE=0`），受限 / 塔台未宣告不注入，面板傳來的 `CT_MODE` / `CT_INTERACTIVE` 一律丟掉（`panelWorkerCtMode` / `applyPanelWorkerCtMode`，`electron/panel-worker-role.ts`）。單元測試＋隔離實例點「▶ 執行」驗證，見 T1039 回報區。狀態 FIXED，合併後驗收（yolo 塔台以面板派工、Worker 自動 `--submit`）再 CLOSED。

## 驗證紀錄

- 2026-11-30 T1041（CT 6.5.2 × BAT `v0.8.2-pre.3` 小聯合驗收 X-3b，隔離實例 `e2e-652-sx`，Release win.zip，Claude 塔台契約 2、工作區只有這一個已宣告塔台）：面板「▶ 執行」以 Playwright 點 `.ct-exec-btn`。
  - X-3b（塔台 `--mode yolo`）：`[panel-dispatch] … role=worker tower=<塔台> mode=yolo`；`create-with-command` 的 `customEnv` = `BAT_TOWER_TERMINAL_ID`、`CT_MODE: "yolo"`、`CT_INTERACTIVE: "0"`；Worker 分頁 `printenv CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`；Worker 收尾 `bat-notify --submit "T0001 完成"`，塔台不按任何鍵自動收單。PASS。
  - 對照組（塔台 `--mode ask`）：`mode=ask`；`customEnv` 只有 `CT_MODE: "ask"`（沒有 `CT_INTERACTIVE`）；Worker 通知不帶 `--submit`，30 秒後塔台輸入框仍是預填的 `T0002 完成`，腳本按 Enter 後收單。PASS。
  - 未驗：X-3b-5 重建的面板分頁（可選，沒做）；工作區環境變數手動設 `CT_MODE` 的情況（沒有設）。
  - 證據：`<使用者資料夾>/AppData/Local/ct652-accept/results-652/X-3b.md`、`X-3b/`、`X-3b-ask/`（repo 外）；CT 端判定由 CT 塔台做。狀態未改（塔台決定）。
