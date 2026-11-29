---
schema_version: 1
schema_kind: bug
id: BUG-239
title: "BAT 從 Claude Code 底下啟動時，每個新分頁都繼承父 claude 的 session 身分變數（`CLAUDE_CODE_SESSION_ID`、`CLAUDECODE`、跨 session 訊息 socket 與權杖 `CLAUDE_CODE_MESSAGING_*` 等）"
status: CLOSED
severity: medium
reproducibility: "程式推論＋實測：T0987 查 `electron/pty-manager.ts` `inheritedEnv()`（557–565）/ `buildPtyEnv()`、`electron/terminal-server/server.ts` `buildServerPtyEnv`；CT T0591 實測 Claude 底下啟動的 Codex 看得到同值的 `CLAUDE_CODE_SESSION_ID`；messaging 權杖可被冒用為推論，未實測"
created_at: "2026-11-29T15:06:57+08:00"
updated_at: "2026-11-29T21:40:48+08:00"
fixed_at: "2026-11-29T17:17:30+08:00"
fix_commit: "2f156c5f（ct/T0995，待塔台合併）"
closed_at: "2026-11-29T21:40:48+08:00"
closed_reason: "交付版 `v0.8.1-pre.7` 聯合驗收 T1002 BAT 端 PASS（D583）；W6 `46250457587` 九情境 PASS"
impact:
  - pty-manager
  - terminal-server
  - headless
links:
  discovered_in: "T0987（〈H-1 補充〉）；CT T0591 § 3、CT BUG-007"
  related: [T0987, PLAN-071, T0575, T0705]
---
# BUG-239 — 新分頁繼承父 claude 的 session 身分變數

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（跨 session 訊息權杖外流到每個分頁；session id 錯置已由 CT 端改判讀規避） |
| 可重現 | 只在 BAT 本身從 Claude Code 程序底下啟動時（例：在 claude 的 shell 工具裡 `npm run dev`、從 claude 分頁啟動 BAT）；從開始選單 / 安裝捷徑開的 BAT 沒有這些值 |
| **狀態** | 🚫 CLOSED（交付版 `v0.8.1-pre.7` 聯合驗收 T1002 BAT 端 PASS（D583）；W6 `46250457587` 九情境 PASS） |
| 回報者 | T0987 Worker（2026-11-29）；CT 塔台 T0591 |
| 影響版本 | 既有行為（`inheritedEnv()` 整份繼承主行程 env） |

## 現象（預期 vs 實際）

- 預期：BAT 開的分頁只帶使用者設定類與 BAT 自己加的環境變數，不帶「啟動 BAT 的那個 claude session」的身分。
- 實際：`PtyManager.buildPtyEnv()` 以 `inheritedEnv()` 為底，Electron 沒有 `dropInheritedEnv`，主行程整份 `process.env` 進每個 PTY；Terminal Server 的 `buildServerPtyEnv` 以 server 自己（fork 時繼承）的 `process.env` 為底；headless 只丟 `BAT_*`。所以 `CLAUDECODE`、`CLAUDE_CODE_SESSION_ID`、`CLAUDE_CODE_ENTRYPOINT`、`CLAUDE_CODE_EXECPATH`、`CLAUDE_CODE_CHILD_SESSION`、`CLAUDE_CODE_CHILD_NOTES_DIR`、`CLAUDE_CODE_SESSION_ATTENDED`、`CLAUDE_CODE_MESSAGING_SOCKET`、`CLAUDE_CODE_MESSAGING_TOKEN`、`CLAUDE_PID` 等都進了每個分頁。
- 後果：分頁裡的 Codex / agy / 任何程式讀到父 claude 的 session id；分頁內程式可能以父 session 身分發跨 session 訊息（推論）；`CLAUDECODE` 讓分頁裡的 claude 以為自己是巢狀啟動（推論）。

## 處置（使用者裁示 U-95：A，D545）

- 丟掉固定的「Claude session 身分」清單（上列；`CLAUDE_EFFORT`、`CLAUDE_PLUGIN_DATA` 實作前先查是否是 claude 只設給子程序的值）。保留使用者設定類（`CLAUDE_CODE_OAUTH_TOKEN`、`CLAUDE_CODE_GIT_BASH_PATH`、`CLAUDE_CODE_USE_*`、`CLAUDE_CONFIG_DIR` 等），BAT 自己設的 `CLAUDE_CODE_NO_FLICKER` 照舊。
- 三處都做：主行程 `buildPtyEnv`（Electron 加 `dropInheritedEnv`）、Terminal Server `buildServerPtyEnv`、headless（`isHeadlessScrubbedEnvKey`）；最好 fork Terminal Server / PTY holder 的 env 也不帶。已在跑的 Terminal Server / holder 要重啟才生效。
- BAT 沒有任何功能讀這些值（T0987 查證），丟掉不影響功能。
- 規模 S；與 PLAN-071 無依賴，但都動 `pty-manager.ts` 的 env 組裝，與 PLAN-071 P2（`AGY_CLI_OSC7501`）排序執行。

## T0995 修正（2026-11-29）

- 唯一實作 `electron/claude-session-env.ts`（12 個名稱；`CLAUDE_EFFORT` / `CLAUDE_PLUGIN_DATA` 依 claude 2.1.331 二進位查證為 claude 只設給子程序的值，列入）。套用：主行程 `PtyManager`（`dropInheritedEnv`）、Terminal Server `buildServerPtyEnv`、headless `isHeadlessScrubbedEnvKey`、Terminal Server fork / PTY holder 啟動 env（`terminalServerInheritedEnv`）、Claude 面板 `sdkSpawnEnv`。使用者設定類與 `CLAUDE_CODE_NO_FLICKER` 保留；日誌只記名稱與數量。
- 隔離 BAT 實測（假值）：修正前新分頁 12 個名稱全在；修正後 0 個，`CLAUDE_CODE_GIT_BASH_PATH` / `CLAUDE_CONFIG_DIR` / `CLAUDE_CODE_NO_FLICKER` 仍在；debug log 兩行 `[pty-env]` 只有名稱，不含假值。
- 🔴 `terminal-server.js` 有改 → PTY holder key 改變，發版前需 W6（`windows-upgrade-acceptance.yml`）。已在跑的 Terminal Server / holder 重啟後才生效。
- 細節見 T0995 回報區與 `docs/agent-guide/logging.md`〈不繼承 Claude session 身分〉。

## T1002 聯合驗收紀錄（2026-11-29，交付版 `v0.8.1-pre.7`）

- 驗收項目 B-239-1：**BAT 端 PASS**。隔離實例 `--runtime=e2e-650-s3`，啟動 env 另加假的 `CLAUDECODE=1`、`CLAUDE_CODE_SESSION_ID=…0239`、`CLAUDE_CODE_ENTRYPOINT=cli`（主行程看得到這 3 個名稱）。Git Bash 一般分頁 `compgen -e` 只列出 `CLAUDE_CODE_NO_FLICKER`（BAT 自己設）與 `CLAUDE_CONFIG_DIR`，12 個名稱都不在；debug log 兩行 `[pty-env] … left out 3 inherited Claude session variable(s) (BUG-239): CLAUDECODE, CLAUDE_CODE_ENTRYPOINT, CLAUDE_CODE_SESSION_ID`（Terminal Server start env、PTY env），只有名稱。同實例重啟 3 次結果相同。
- 工作區 customEnv 設的 `CLAUDE_CODE_SESSION_ID` 照留（W4b 前提 PASS，Worker 分頁印出 `…0007`）。
- 證據在驗收目錄（repo 外）的 `results-650/B-239.md`、`B-239/`。狀態由塔台改。

## 塔台結案（2026-11-29 21:40）

- 交付版 `v0.8.1-pre.7` 聯合驗收 T1002 BAT 端 PASS（D583）；W6 `46250457587` 九情境 PASS。依 R-G003「修正已進入交付版並實測」改 CLOSED。
