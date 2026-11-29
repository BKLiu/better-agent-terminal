---
schema_version: 1
schema_kind: bug
id: BUG-242
title: "指揮塔面板「▶ 執行」開的 agy Worker 分頁不被當成 agy 分頁：`agentKind` / `agentSessionId` 為 null、BAT agy plugin 回報被 `ignored`、沒有 OSC 狀態（`blockedDetection: none`）"
status: CLOSED
severity: medium
reproducibility: "實測重現（T1002 S3：交付版 `v0.8.1-pre.7` 隔離實例、Git Bash、面板對 T0003 按「▶ 執行」→ `bat_get_state` `agentKind: null`、`agentSessionId: null`、`blockedDetection: none`、`hooksStatus: null`；debug log `agy:session-start … ignored`）"
created_at: "2026-11-29T21:38:42+08:00"
updated_at: "2026-11-30T01:29:51+08:00"
fixed_at: "2026-11-29T22:22:15+08:00"
fix_commits:
  - "82ecef53（ct/T1003：面板派工 agy 分頁記 agentPreset）"
  - "a4bcd32d（ct/T1003：docs，agy 多選交接說明）"
closed_at: "2026-11-30T01:29:51+08:00"
closed_reason: "交付版 `v0.8.1-pre.8` 聯合重跑 T1011 R8-W4b 兩端 PASS（CT T0599 / CT D975，D600）"
impact:
  - control-tower-panel
  - agy
links:
  discovered_in: "T1002（聯合驗收 W4b-2，BAT 端 FAIL：BAT 行為）"
  related: [T1002, T0992, T0988, T0995, BUG-240, PLAN-071]
---
# BUG-242 — 面板「▶ 執行」開的 agy 分頁不被當成 agy 分頁

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（契約 H-1 / H-4 對面板派工的 agy Worker 不成立：CT 看不到 `agentSessionId`、斷點 D 看不到 permission / question；helper 派工（W2）正常） |
| 可重現 | ✅ T1002 實測重現（證據在驗收目錄 `results-650/W4b.md`、`W4b/get-state-worker.json`、`W4b/bat-log.txt`） |
| **狀態** | 🚫 CLOSED（交付版 `v0.8.1-pre.8` 聯合重跑 T1011 R8-W4b 兩端 PASS（CT T0599 / CT D975，D600）） |
| 回報者 | T1002 Worker（2026-11-29） |
| 影響版本 | `0.8.1-pre.7`（T0992 起面板可一鍵派 agy） |

## 現象（預期 vs 實際）

- 預期（契約 H-1 / H-3 / H-4）：面板「▶ 執行」開的 agy Worker 分頁和 helper 派工一樣：`agentKind: antigravity`、`agentSessionId` = conversation id、OSC 7501 狀態（`blockedDetection: osc`）、BAT agy plugin 回報被接受。
- 實際：分頁標題 `New Terminal`、`agentKind` / `agentSessionId` / `hooksStatus` / `agentStarted` 都是 `null`、`blockedDetection: none`；BAT log 該分頁的 plugin 回報全部 `result: ignored`。命令本身正確（`agy --settings … -i '/ct-exec T0003'`），Worker 照常完成。
- 推論的原因：面板派工經 renderer `pty.createWithCommand`（`terminal:create-with-command`，`src/App.tsx` / `src/components/WorkspaceView.tsx` 各兩處）建立的分頁沒有 agy 標記（沒有 `agentPreset` 或同等資訊），主行程不認為它是 agy 分頁。待 T1003 查證。

## 同時觀察到（待查，併入 T1003 查證）

- 該分頁的 helper 權杖 `role=tower`（`[helper-cap] issued: … role=tower`）。面板派工的 Worker 沒有塔台分頁可綁，是否為設計如此、claude 面板派工是否相同，由 T1003 查證並回報，塔台再決定。
- claude 面板派工是否有 `agentKind: claude` / `agentSessionId`，由 T1003 一併查。

## 處置

- T1003（D583）：修正後隨 `0.8.1-pre.8` 發佈，聯合驗收只重跑 W4b-2（BAT 端）。

## 修正（T1003，2026-11-29）

- 原因（已查證）：面板派工經 `terminal:create-with-command`，主行程刻意不從這個 payload 記 `agentPreset`（BUG-155 / T0639，`electron/terminal-command-handlers.ts` `createWithCommand` 的 `agentPreset` 參數只由 `create-agent-command` 傳入），而 agy 的判定全看 PTY 的 `agentPreset`（`PtyManager.isAgyTerminal` / `getAgentKind` / `buildPtyEnv` 的 `agyOscEnv` / `noteAgyLaunch`）。
- 修法：renderer 四個呼叫點展開 `controlTowerDispatchAgent(runtime)`（`src/utils/control-tower-launch.ts`，agy → `{ agentPreset: 'antigravity-cli' }`）；主行程只經 `panelDispatchAgentPreset` 收下（helper 的 payload 一律不收、只收 `antigravity-cli`）。命令字串、`MSYS_NO_PATHCONV=1`、契約欄位、權杖規則、Terminal Server / holder 都沒改。
- 隔離實例實測（開發版、`--runtime=e2e-t1003-…`）：面板「▶ 執行」開的 agy 分頁 `agentKind: antigravity`、`agentSessionId` = conversation id、`hooksStatus: ok (plugin)`、plugin `session-start` → `started`；真 agy 1.5.20：`blockedDetection=osc (agy >= 1.4.0)`、session = `agy conversations list` 的 id。claude / codex 面板派工不變。細節見 T1003 回報區。

## T1011 交付版驗收紀錄（2026-11-30）

- 版本：GitHub Release `v0.8.1-pre.8` 的 win.zip（SHA-256 與 Release digest 相符），隔離實例 `--runtime=e2e-r8-w4b`，CT 6.5.0-pre.2、agy 1.5.20＋`bat-agy 1.0.0`，Git Bash，工作區沒有塔台（沿用 T1002 S3 的做法，含繼承假值與工作區 `CLAUDE_CODE_SESSION_ID` 假值）。
- 面板「▶ 執行」對 T0003 開出的 agy 分頁：`agentKind: antigravity`、`agentSessionId` = 該次 `agy conversations list` 的 id、`blockedDetection: osc`、`hooksStatus: ok`；agy plugin `session-start` → `started`（pre.7 是 `ignored`）；標題 `Antigravity CLI · Worker · T0003`。Worker 工單 `session_ids` 與 BAT `agentSessionId`、conversation id 同值。
- BAT 端判定：W4b-2 **PASS**。CT 端判定交 CT 塔台（結果檔 `ACC650/results-650/R8-W4b.md`，ACC650 在 repo 外）。狀態由塔台改。

## 塔台結案（2026-11-30 01:29）

- 交付版 `v0.8.1-pre.8` 聯合重跑 T1011 R8-W4b 兩端 PASS（CT T0599 / CT D975，D600）。依 R-G003「修正已進入交付版並實測」改 CLOSED。
