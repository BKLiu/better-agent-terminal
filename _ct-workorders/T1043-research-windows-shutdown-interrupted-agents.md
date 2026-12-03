---
schema_version: 1
schema_kind: workorder
id: T1043
title: "研究：PLAN-072 Windows 關機後被中斷的 agent 分頁怎麼恢復（Electron 45 關機事件、寫結束紀錄 vs 孤兒清理列出、wsl-keepalive 關機結束碼），提出拆單"
type: research
status: PENDING
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-03T17:08:03+08:00"
updated_at: "2026-12-03T17:08:03+08:00"
depends_on: []
related:
  - "PLAN-072；T1042〈調查結論〉3 與〈改善計畫〉1＋4；U-126：A（D681）"
  - "CLAUDE.md「Terminal Server 存活判定與 recovery」（被中斷的 agent 分頁 T0766 / T0767）、「升級結束終端的提示與說明」（T0821 / T0823 / T0860 / T0861）、「Windows PTY holder」；`docs/agent-guide/upgrade-interruption.md`、`docs/agent-guide/terminal-server-recovery.md`、`docs/agent-guide/pty-holder.md`"
  - "程式：`electron/upgrade-interruption.ts`（`detectUpgradeInterruption`）、`electron/interrupted-agents.ts`、`electron/installer-quit-request.ts`（結束紀錄的範本）、`electron/main.ts`（孤兒清理、`[claude-session] dropped restored`）、`electron/wsl-keepalive.ts:250`"
affects_files:
  - _ct-workorders/T1043-research-windows-shutdown-interrupted-agents.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀研究：只能寫本工單檔（`git commit --only _ct-workorders/T1043-research-windows-shutdown-interrupted-agents.md`）。不改產品程式、不改 PLAN / BUG / `_ct-workorders/_*` 檔。不切分支、不 push。"
  - "🔴 絕不關機、登出、重新開機、休眠本機，也不呼叫任何會觸發這些的 API / 指令；不對使用者正在用的 BAT 視窗、Terminal Server / holder 送任何訊息或訊號，不結束、不附加 debugger。實驗只能用自己啟動的拋棄式程序（例：repo 內 `node_modules/electron` 起一個最小的 Electron 腳本、自己建立的隱藏視窗），對**自己的視窗**送 `WM_QUERYENDSESSION` / `WM_ENDSESSION`（例 PowerShell P/Invoke `SendMessage`），實驗完結束程序並刪掉暫存檔（放 session scratchpad，不放 repo）。"
  - "🔴 隱私（公開 repo，D176）：回報區不得貼權杖、env 值、PTY 輸出、對話內容、完整 session id（只寫前 8 碼）、家目錄（寫 `<使用者資料夾>`）、客戶 / 專案真名。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1043 — 研究：Windows 關機後被中斷的 agent 分頁怎麼恢復

## 研究目標

T1042 發現使用者每晚關機時 BAT 沒有走 quit，PTY holder 與 shell 被系統結束；下次啟動同版本只做孤兒清理，claude session id 被丟掉、也不列進「被中斷的 agent 分頁」。要決定怎麼修，並拆成實作單。

要回答：

1. **Electron 45（Windows）關機時拿得到什麼**：`BrowserWindow` 的 `session-end` / `query-session-end` 事件（版本、觸發時機、要不要有可見視窗、隱藏 / 最小化 / 匣圖示時是否仍收到）、`powerMonitor` `shutdown`（是否只限 Linux / macOS）、在事件中能不能同步寫檔、大約有多少時間；BAT 的主行程、renderer 與 holder（`spawn` 的 node 程序，stdio 帶 `ipc`）各自收到什麼（例 holder 的 `CTRL_SHUTDOWN_EVENT` / `SIGHUP`）。以 Electron 官方文件＋原始碼為據，能做的話用拋棄式 Electron 腳本對自己的視窗實測（見 `memory_overrides` 第 2 條）。
2. **方向比較**（PLAN-072 的 (a) / (b) / (c)）：
   - (a) 關機事件時寫結束紀錄（比照 `writeInstallerQuitRecord`），下次啟動列進 `InterruptedAgentsStore`（新 `cause`，例 `shutdown`），可順便 flush-save；
   - (b) 不處理關機訊息：啟動時孤兒清理若有上一個行程 `claude-sessions.json` 的項目就列出（不再丟掉）——要分析它和真正當機、使用者正常結束（不該列出）怎麼區分，會不會誤列；
   - (c) `wsl-keepalive` 結束碼 `0x40010004` 的處理。
   每個方向寫：改哪些檔 / 函式、與既有不變式（T0540 先殺樹、T0578、T0704、T0861、T0766「不自動 resume、不通知塔台」）的關係、風險、測試方式（單元測試能測到哪裡、實機只能靠使用者關機驗收的部分）。
3. **使用者看到什麼**：關機後重開 BAT 時的提示（toast / 對話框）、和升級中斷的說明是否共用文字，codex / agy 分頁怎麼處理（agy 有 `agyResumeArgs`）。
4. **推薦**與**拆單建議**（每張實作單的範圍、`affects_files`、驗收、是否要 worktree 隔離、是否需要 W6 `windows-upgrade-acceptance.yml`）。

## 已知資訊

- T1042：11-25～12-02 每晚一次關機（Windows 事件 1074 / 6006）；三次關機後的啟動日誌都是 `orphan cleanup` → `[claude-session] dropped restored … (no surviving Terminal Server)`、`[helper-cap] dropped restored`，沒有 `[quit] flushed`。`git grep session-end` 0 筆。
- `detectUpgradeInterruption` 的設計：同版只有孤兒 = 當機，不觸發（CLAUDE.md「升級結束終端的提示與說明」）。

## 調查範圍

- BAT 原始碼與 docs（只讀）、Electron 45 文件與原始碼（`node_modules/electron` 型別、官方文件）、拋棄式實驗程序。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

### 互動紀錄

### 調查結論

### 推薦與拆單建議
