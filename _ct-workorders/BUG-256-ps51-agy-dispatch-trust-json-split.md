---
schema_version: 1
schema_kind: bug
id: BUG-256
title: "分頁 shell 是 Windows PowerShell 5.1 時，agy 派工的信任 JSON（`--settings '{\"trustedWorkspaces\":[…]}'`）雙引號被拆掉，agy 立即結束、派工 exit 8"
status: CLOSED
severity: low
reproducibility: "T1035 聯合測試 G-2（交付版 v0.8.2-pre.2、隔離實例 `shell: powershell`）：必定發生"
created_at: "2026-11-30T17:12:48+08:00"
updated_at: "2026-11-30T19:54:01+08:00"
closed_at: "2026-11-30T19:54:01+08:00"
closed_reason: "交付版 v0.8.2-pre.3 小聯合驗收 T1041 G-2（PowerShell 5.1 分頁派 agy Worker，含半形空白路徑）BAT 端 PASS、CT T0612 判定 0 FAIL（D679）"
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
| **狀態** | 🚫 CLOSED（交付版 v0.8.2-pre.3 小聯合驗收 T1041 G-2（PowerShell 5.1 分頁派 agy Worker，含半形空白路徑）BAT 端 PASS、CT T0612 判定 0 FAIL（D679）） |
| 回報者 | T1035 Worker（2026-11-30） |

## 現象

- 分頁 shell 為 Windows PowerShell 5.1 時，BAT 組的 agy 派工命令（`agy --settings '{"trustedWorkspaces":["<cwd>"]}' … -i "/ct-exec T####"`，T0992 / H-6）傳給原生程式時，PowerShell 5.1 把 JSON 裡的雙引號拆掉（5.1 的原生參數引號規則與 7.3+ 不同）→ agy 回 `--settings must be a JSON object` 立即結束 → 派工 `--wait-started` exit 8（`started: unconfirmed`），塔台照規則不自動重派。
- 預期：5.1 分頁也能正確傳 JSON（例：依 shell family 跳脫內層雙引號，或改用檔案路徑形式的 `--settings`）。
- 舊候選「PowerShell 5.1 信任 JSON 引號」即此問題（現在有實證）。

## 處置

- 第一百四十四 session 開單（D661），處理方式等 U-123。
- T1037（U-123：B，D662；Q-1：A，D664）修正，commit `a995c88c`（`ct/T1037`）：
  - 原因：BAT 不區分 5.1 與 pwsh 7（`detectShellFamily` 都回 `pwsh`），5.1 把參數原樣放上命令列、不跳脫內層 `"`，實測到達成 `{trustedWorkspaces:[D:/x/T1037]}`。
  - 修法：呼叫端以 `resolveDispatchShell` 解析出的 shell 判斷 `isWindowsPowerShell`，帶 `windowsPowerShell` 給 `buildAgyPromptCommand`；5.1 時 JSON 的 `"` 改 `\"`、字串內空白改 JSON 反斜線 u 跳脫（參數沒有空白，5.1 不會自己加引號）。pwsh 7 / cmd / Git Bash 命令逐字不變。
  - 驗證：真的 `powershell.exe` 5.1 / `pwsh` 7.6.10 PTY 寫入 builder 命令，假 agy 收到完整 JSON（6 / 6）；unit 10151 passed、build、兩個 typecheck 皆 0。未以真 agy 實測，待 G-2 重跑。
  - 已知限制：pwsh 7.0–7.2 與 `$PSNativeCommandArgumentPassing = 'Legacy'` 的 pwsh 7.3+ 仍是舊行為（BAT 只看執行檔名）。

## 驗證紀錄

- 2026-11-30 T1041（CT 6.5.2 × BAT `v0.8.2-pre.3` 小聯合驗收 G-2，隔離實例 `e2e-652-sgb`／`e2e-652-sga`，Release win.zip，真 agy 1.5.20）：分頁 shell 為 Windows PowerShell 5.1（`5.1.28000.3614`，`shell-resolution … source=persisted spawn=powershell.exe`）。
  - G-2b（工作目錄含半形空白 `runs-652/SG space`）：BAT 送進分頁的命令 `agy --settings '{\"trustedWorkspaces\":[\"…/runs-652/SG\u0020space\"]}' --dangerously-skip-permissions -i '/ct-exec T0001'`；派工 `started:`、exit 0；agy 沒有 `--settings must be a JSON object`、沒有信任提示，Worker 照常收尾 `--submit`，塔台收單。BAT 端 PASS（G-2-1、G-2-2、G-2-3）。
  - G-2a（無空白 `runs-652/SG`）：同上，PASS。
  - 記錄：G-2b 的 agy 啟動瞬間 OSC 一次 `blocked reason=input`，1.03 秒後 `cleared (osc idle)`，期間無輸入（G-2a 沒有）。
  - 證據在驗收結果目錄（repo 外，`<使用者資料夾>/AppData/Local/ct652-accept/results-652/G-2.md`、`G-2b/`、`G-2a/`）；CT 端判定由 CT 塔台做。狀態未改（塔台決定）。
