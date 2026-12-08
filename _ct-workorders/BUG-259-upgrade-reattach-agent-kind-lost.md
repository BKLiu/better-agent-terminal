---
schema_version: 1
schema_kind: bug
id: BUG-259
title: "升級自動接回 PTY holder 後，部分塔台分頁的 `agent` / `agentKind` / `agentSessionId` 變成空的（升級前是 `claude` 與同一個 session id）"
status: CLOSED
severity: low
reproducibility: "CT 塔台回報 1 次（實機 v0.8.2-pre.1 → pre.2 升級後，BMad-Guide 工作區的 Claude 塔台分頁）；同一次升級的 BAT 塔台分頁沒有發生（`bat_whoami` 仍有 `agent: claude-cli`、`agentKind: claude`）"
created_at: "2026-11-30T17:28:15+08:00"
updated_at: "2026-12-09T07:36:17+08:00"
closed_at: "2026-12-09T07:36:17+08:00"
closed_reason: "交付版 v0.8.2-pre.9 程式碼自動驗收 T1074 R1 / R2 PASS（隔離實例 Recovery「保留」接回：非作用中工作區的塔台 agent / agentKind / agentSessionId 不為 null、helper Worker 有 workorder；連跑 2 次）（D777）"
impact:
  - pty-holder
  - helper-query
links:
  discovered_in: "CT 塔台跨 session 訊息（CT D994，聯合測試 R-1 之後）"
  related: [BUG-254, T1025, T0861, T0988, T1035]
---
# BUG-259 — 升級接回後部分分頁的 agent 資訊遺失

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（CT 收單補記 session id 時會跳過這個分頁，但不會寫錯；其他以 agent preset 判斷的功能可能受影響，待查） |
| 可重現 | CT 實機 1 次；BAT 塔台分頁同次升級沒有發生 |
| **狀態** | 🚫 CLOSED（交付版 v0.8.2-pre.9 程式碼自動驗收 T1074 R1 / R2 PASS（隔離實例 Recovery「保留」接回：非作用中工作區的塔台 agent / agentKind / agentSessionId 不為 null、helper Worker 有 workorder；連跑 2 次）（D777）） |
| 回報者 | CT 塔台（2026-11-30） |

## 現象

- 實機從 `v0.8.2-pre.1` 升級到 `v0.8.2-pre.2`（NSIS＋PTY holder 自動接回）後，CT 塔台分頁的 `bat_whoami`：`role: tower`、`towerContract: 2`、`hooksStatus ok`、`claudeSessionId` 都正確，但 `agentKind` 與 `agentSessionId` 變成 `null`、`agent` 欄不見（升級前是 `claude` 與同一個 session id）。
- 同一次升級，BAT 塔台分頁（`f32bfa46…`）的 `bat_whoami` 仍有 `agent: claude-cli`、`agentKind: claude`、`agentSessionId`。
- 待查：holder 接回時 `PtyInstance.agentPreset` 怎麼還原（renderer 重送的 `pty:create` 是 `created: false` 時是否帶回 preset）；兩個分頁的差異（開啟方式：「以塔台開啟 Claude」/ 一般 claude-cli 分頁 / helper 派工；工作區；是否 detached）；`agentKind` 為 null 時哪些功能受影響（agy OSC 判斷、hooks 狀態的 `agent`、`agentKindOfPreset` 的 consumer）。

## 處置

- 第一百四十四 session 開單（D666），OPEN 待查，下一批處理。
- 2026-12-07 02:36 第一百五十一 session：使用者指示處理 → FIXING，修正工單 T1067（先查根因再修，worktree 隔離，D735）。
- 2026-12-07 02:48 T1067 Worker：根因——BAT 重開時從 Terminal Server `pty:list` 註冊的 PTY（T0108）沒有 `agentPreset` / workorder，只有分頁所屬工作區**第一次顯示**時 renderer 重送 `pty:create` 才補回 preset；CT 塔台在啟動時非作用中的 BMad-Guide 工作區（BAT 塔台所在工作區是作用中的，所以正常；約 13 分鐘後恢復＝使用者切過去），helper Worker 分頁存檔沒有 preset、重送也不帶 workorder，永遠補不回。修正：`PtyManager.isReattached` ＋查詢時從已存分頁 / `claude-sessions.json` 還原（`ct/T1067` `f1343c41`）→ FIXED，待合併與實機升級接回驗證。詳見 T1067 回報區。

## CT 補充事實（2026-11-30T17:29:57+08:00，跨 session）

- 分頁 `1eb834d7-ec60-4baa-9305-8aa7d07e4f59`（BMad-Guide 工作區）。
- 升級前（11-30 12:49）`bat_whoami`：`agent: claude-cli`、`agentKind: claude`、`agentSessionId` = `claudeSessionId`、`claudeSessionName: BMad-Guide · Tower`。
- 升級後（17:27）：`agent` 鍵不見、`agentKind` / `agentSessionId` = `null`；`role: tower`、`towerContract: 2`、`hooksStatus ok (injected, set 2)`、`claudeSessionId`、`claudeSessionName` 不變。
- 開啟方式：CT 推斷是「以塔台開啟 Claude」（session 名稱一開始就是 BAT 給的 `… · Tower`），以 BAT 存檔的分頁紀錄（`launchRole` / `agentPreset`）為準。12:49 起同一個 claude session，沒有 `/clear` / `/resume`。
- 對照：BAT 塔台分頁 `f32bfa46…`（better-agent-terminal 工作區）同次升級後正常。

## CT T0609 補充（2026-11-30T17:42:13+08:00）

- helper 派出的 Worker 也會：T0609 的 Worker 分頁 `9990badb…`（17:16 helper 派出）經 17:26 升級接回後 `agentKind` / `agentSessionId` 也是 `null`。
- CT 塔台分頁 17:40 的 `bat_list_terminals` 已恢復 `agentKind: claude`、`agentSessionId` 有值（17:27 仍 null）→ 可能之後的 hook 事件補回。
- CT 建議：接回時從 `tower-roles.json`（或同類持久化）已存的 `agentPreset` 還原；對 CT 影響小、不擋發版。

## CT 補充（2026-11-30T18:45:50+08:00，跨 session，CT T0611）

- BAT 18:42:17 重開（推測實機升到 pre.3）後，CT 的 T0611 Worker 分頁 `0df48a18…`（18:29 helper 派出）在 `bat_list_terminals` 裡 `agentKind` / `agentSessionId` 是 `null`，而且**沒有 `workorder` 鍵**；`--close-worker T0611` 仍 exit 0（歸屬判斷走已存分頁，不受影響）。
- 同次 CT 塔台分頁正常（`agentKind: claude`）。
- 新線索：接回後遺失的不只 `agentPreset`，helper Worker 的 `workorder` 也沒還原到查詢結果（查 `terminal:list` 的 `workorder` 來源與接回路徑）。
- 塔台補充（2026-11-30T19:55:26+08:00，D679）：`docs/agent-guide/helper-query-channels.md`〈已知限制〉已記「T0108 replay 註冊的 PTY（BAT 重開、Terminal Server 存活）沒有 `customEnv` / workorder」，與上列 `workorder` 鍵消失一致；查的時候從這段的接回路徑開始，並一起看 `agentPreset` 還原。
- 2026-12-07 03:53 隨 `v0.8.2-pre.6` 發佈（D741），待下次升級 / Recovery「保留」接回時實機驗收。

- 2026-12-09 07:36 第一百五十五 session：自動驗收 T1074 PASS → CLOSED（D777）。
