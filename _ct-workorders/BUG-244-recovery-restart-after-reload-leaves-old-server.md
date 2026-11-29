---
schema_version: 1
schema_kind: bug
id: BUG-244
title: "（待查）同一個主行程內 renderer reload 後在 Recovery 提示選「重新開始」，前一個 Terminal Server 與它的 shell 可能沒有結束（T1004 觀察）"
status: OPEN
severity: low
reproducibility: "觀察一次（T1004 重現腳本：隔離實例、改全域 shell 後 reload → Recovery「重新開始」，收尾時第一輪 Terminal Server 與 8 個 shell 仍在，`app.close()` 後也沒結束）；未驗證是 BAT 行為還是 e2e 收尾問題"
created_at: "2026-11-29T22:01:42+08:00"
updated_at: "2026-11-29T22:01:42+08:00"
impact:
  - terminal-server
  - recovery
links:
  discovered_in: "T1004（回報區〈遭遇問題〉2、〈給塔台的後續建議〉2）"
  related: [T1004, T0578, T0704, T0540]
---
# BUG-244 —（待查）reload 後「重新開始」可能留下舊 Terminal Server

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（暫定；若重現，舊 server 與 shell 會一直佔資源與 cwd，可能升級） |
| 可重現 | ❓ 觀察一次，待 T1005 重現 |
| **狀態** | 🔴 OPEN（待查，T1005） |
| 回報者 | T1004 Worker（2026-11-29） |
| 影響版本 | 待查 |

## 現象（觀察）

- T1004 的重現腳本在同一個隔離實例內：改 Settings 全域 shell → reload renderer → Recovery 提示（有存活 PTY）→ 選「重新開始」→ 繼續。收尾時第一輪 Terminal Server（該 worktree 的 `dist-electron/terminal-server.js`）和它的 8 個 shell 還在；`closeIsolated`（`app.close()` 20 s 未完成 → 強制結束 Electron）之後仍在，佔住暫存工作區資料夾（`EPERM`），最後由 Worker 以 `taskkill /T /F` 結束。teardown 回報的是最後一個 server 已結束。
- 預期（T0578）：「重新開始」→ `waitForTerminalServerExit` 後才刪檔、fork 新 server；舊 server 應已結束。

## 處置

- T1005（D584）：隔離實例以單一 reload →「重新開始」重現，檢查舊 server pid 與它的 shell。重現 → 查原因，修正另由塔台決定（改 Terminal Server 會影響 holder key → W6）；沒重現 → 附證據結案。
