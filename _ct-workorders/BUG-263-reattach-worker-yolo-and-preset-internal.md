---
schema_version: 1
schema_kind: bug
id: BUG-263
title: "接回存活 PTY 後，yolo Worker 失去 yolo 判定，codex Worker 與 PtyManager 內部（agy OSC / plugin 回報、recovery env）仍沒有 agent preset"
status: CLOSED
severity: low
reproducibility: "程式碼追查（T1067〈原因〉5、〈遭遇問題〉）；BAT 重開或升級接回而 Terminal Server / PTY holder 存活時必然發生"
created_at: "2026-12-07T02:59:51+08:00"
updated_at: "2026-12-09T07:36:17+08:00"
closed_at: "2026-12-09T07:36:17+08:00"
closed_reason: "交付版 v0.8.2-pre.9 程式碼自動驗收 T1074 R3 PASS（yolo Worker 接回後 yolo: true、preset 正確，worker-launches.json 不含權杖）；實機 pre.6→pre.7 升級日誌有 [worker-launch] restored mode=yolo（D777）"
impact:
  - pty-holder
  - helper-query
  - usage-limit-continue
  - antigravity-cli
links:
  discovered_in: "T1067（BUG-259 修正）"
  related: [BUG-259, T1067, T1068, T0108, T0861, T1039, T1017]
---
# BUG-263 — 接回後 Worker 的 yolo 判定與 agent preset 仍缺

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只在 BAT 重開 / 升級接回、而 Worker 還在跑時發生） |
| 可重現 | 程式碼追查，接回路徑必然發生 |
| **狀態** | 🚫 CLOSED（交付版 v0.8.2-pre.9 程式碼自動驗收 T1074 R3 PASS（yolo Worker 接回後 yolo: true、preset 正確，worker-launches.json 不含權杖）；實機 pre.6→pre.7 升級日誌有 [worker-launch] restored mode=yolo（D777）） |
| 回報者 | T1067 Worker（2026-12-07） |

## 現象

- BAT 重開而 PTY 存活時，主行程在 `handleReplayList`（`electron/pty-manager.ts`，T0108）只以 id 註冊 PTY，沒有 `customEnv` / `agentPreset`。T1067 讓**查詢結果**（`whoami` / `list` / `get-state`）從已存分頁補回 `agent` / `agentKind` / `agentSessionId` / `workorder`，但 PtyManager 內部仍是空的：
  - **yolo 判定**：`PtyManager.isYoloTerminal` 對 Worker 讀 `customEnv.CT_MODE`，接回後為否 → `whoami` 的 `yolo: false`、用量限制自動繼續（T0566）不作用；renderer 重送的 `customEnv` 也不含 `CT_MODE`。
  - **codex Worker**：沒有存檔 preset、也沒有 session 可推，查詢仍沒有 `agent` / `agentKind`。
  - **agy Worker**：`isAgyTerminal` 為否 → OSC 7501 `app=antigravity` 的處理、`agentMenuReady`、契約 2 agy 塔台回合訊息卡、agy plugin 回報（`reportAgyHookEvent`）都不作用。
  - **Terminal Server recovery** 重建的 env 少了 preset 決定的部分（`claudeCliUpdateGuardEnv`、`agyOscEnv`）。
- 原因：helper / 面板派出的 Worker 分頁存檔刻意沒有 `agentPreset`（有 preset 的分頁還原時會自動打啟動命令），T1017 的 `previewAgentPreset` 也不存；`CT_MODE` 不在存檔裡。

## 處置

- 2026-12-07 第一百五十一 session：使用者 U-142：B → 開單並修，修正工單 T1068（D738）。
- 2026-12-07 T1068 修正（ct/T1068 `377d5403`，待塔台合併）：`createWithCommand` 以 `markDispatchedWorker` 標記 helper / 面板派出的 Worker，主行程把 preset＋`CT_MODE` / `CT_INTERACTIVE`＋pid 存進 `<userData>/worker-launches.json`（`WorkerLaunchPersistence`），BAT 重開接回時同 pid 才只補空值寫回（`restoreWorkerLaunch` / `launchCtEnv`）；`isYoloTerminal`、`whoami` `yolo` / `agent`、用量限制自動繼續、codex / agy `agentKind`、agy OSC / plugin 回報、recovery / ⏻ 重啟 env 恢復。限制：升級前就在跑、由舊版 BAT 派出的 Worker 沒有紀錄，照 T1067 查詢 fallback。→ FIXED，待實機接回驗證。
- 2026-12-07 03:53 隨 `v0.8.2-pre.6` 發佈（D741），待下次升級 / Recovery「保留」接回時實機驗收。

- 2026-12-09 07:36 第一百五十五 session：自動驗收 T1074 PASS → CLOSED（D777）。
