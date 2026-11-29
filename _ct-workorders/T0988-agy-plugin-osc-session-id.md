---
schema_version: 1
schema_kind: workorder
id: T0988
title: "PLAN-071 P2：agy 的 BAT plugin（MCP＋hooks）、OSC 7501 狀態偵測與啟動確認、runtime 中立 session id（`agentKind` / `agentSessionId`）、`hooks:` 行、resume——照 BAT ↔ CT 契約 H-1 / H-3 / H-4 (a)(b) / H-5"
type: feature
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-29T15:10:12+08:00"
updated_at: "2026-11-29T16:26:18+08:00"
started_at: "2026-11-29T15:11:25+08:00"
completed_at: "2026-11-29T16:26:18+08:00"
session_ids:
  - "5e9455f4-6826-4610-8184-ddb3c860171a"
target_version: "`0.8.1-pre.7`（與 P1 T0986、P3 同版發，發版前與使用者確認）"
depends_on: [T0986]
related:
  - "🔴 契約（不得單方更改）：BAT T0987 回報區〈介面契約（H-1～H-9）〉＋回覆檔 `_ct-workorders/_reply-2026-11-29-agy-ct-650-bat-requirements.md`（給 CT 的定案，D545）；使用者裁示 U-90 / U-94（D544 / D545）"
  - "agy 事實：T0985 回報區 §2 實測、§3 / §4 整合點、§8 P2 草案；T0987〈實測紀錄〉。PLAN-071；P1 T0986（`main` `17e5c871`，preset `antigravity-cli`）"
affects_files:
  - _ct-workorders/T0988-agy-plugin-osc-session-id.md
  - plugins/
  - scripts/bat-hook.mjs
  - scripts/bat-terminal.mjs
  - scripts/bat-mcp.mjs
  - src/lib/codex-terminal-state.ts
  - src/lib/hooks-status.ts
  - src/lib/
  - src/stores/
  - src/components/
  - src/locales/
  - electron/pty-manager.ts
  - electron/terminal-blocked-state.ts
  - electron/terminal-query-handlers.ts
  - electron/claude-hooks-status.ts
  - electron/claude-session-name-record.ts
  - electron/codex-osc-version.ts
  - electron/agent-runtime/agent-registry.ts
  - electron/interrupted-agents.ts
  - electron/main.ts
  - electron/remote/
  - electron/
  - src/**/__tests__/
  - electron/__tests__/
  - scripts/__tests__/
  - tests/
  - docs/agent-guide/
  - README.md
  - CLAUDE.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 分支：只在 `ct/T0988` 寫檔（base = 派工當下的 `main`）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only _ct-workorders/<本檔>`）。"
  - "🔴 契約優先：H-1、H-3、H-4 (a)(b)、H-5 的欄位名、型別、stdout 字串、代號、exit code **照 T0987〈介面契約〉與回覆檔逐字實作**；實作中發現必須改動 → 停下依 ct-exec § Questions For Tower 問塔台（塔台要先通知 CT），不得自行改。既有 claude / codex 的輸出、欄位、exit code、命令列逐字不變，只做相加。"
  - "🔴 範圍：① **BAT agy plugin**（新目錄，例 `plugins/bat-agy/`，比照 `plugins/bat-hooks/`）：`plugin.json`、`mcp_config.json`（stdio server 指向 launcher → `bat-mcp.mjs`，🔴 **不寫 `env`、不寫權杖**，權杖靠 agy 子程序繼承 PTY env，T0985 實測）、`hooks.json` 只註冊 `SessionStart` / `PreInvocation` / `Stop`（🔴 **不註冊** `PreToolUse` / `PostToolUse`：agy 的 `PreToolUse` 輸出 `{}` 會拒絕工具）；launcher 在 `BAT_*` 不齊時立即 exit 0、不輸出；hook 一律 exit 0、stdout 不輸出任何東西（`Stop` 輸出 `{\"decision\":\"continue\"}` 會讓 agent 繼續）、沿用 `bat-hook.mjs` 的 T0590 規則與時限。agy hook 的事件對應：`SessionStart` → `session-start`（帶 `conversationId`）、`PreInvocation` → `user-prompt-submit`（只在新回合；`invocationNum` 等欄位實測判斷）、`Stop` → `stop`；回報帶來源標記（agy plugin），值只收分頁自己那個 runtime 的回報。新常數 agy hook 組版號（例 `BAT_AGY_HOOK_SET` = 1，與 claude `BAT_HOOK_SET` 分開）。🔴 BAT 不替使用者安裝 plugin、不改 agy 設定（同 T0910）；README 新增「BAT agy plugin」一節（H-3 提示文字引用這個標題，🔴 定案後不得改名），寫安裝方式（`agy plugin install <BAT repo 的 plugin 路徑>` 或官方方式，實測確認）。plugin 不進安裝檔（同 bat-hooks）。② **OSC 7501**：`PROGRAM_STATUS_APPS` 加 `antigravity`；H-4 (a)：只限 `app=antigravity`，`kind=permission` → `blockedReason: permission`、`kind=question` → `question`、其他 kind 或沒有 → `input`，`source: osc`；codex / claude 照舊一律 `input`。H-4 (b) 清除規則。🔴 `title` / `msg` 不解碼、不存、不記日誌（U-87 的解碼屬 P4，本單不做）。③ **Windows**：agy 分頁（preset `antigravity-cli`）的 PTY env 加 `AGY_CLI_OSC7501=on`，只限這個 preset，經 `PtyManager.buildPtyEnv()`（🔴 唯一組裝點，不在分支內聯）；非 Windows 照現行回覆探詢。④ **H-5 啟動確認**：`agy --version` ≥ 1.4.0（比照 `createCodexOscVersionCheck`：`execFile` + 5 s timeout、路徑 + mtime 快取）→ 啟動即 `blockedDetection: osc`；第一個 `app=antigravity` 序列前 `agentStarted: false`；確認不到 → `none`、`--wait-started` 回 `unknown`（🔴 絕不 `unconfirmed`）。⑤ **H-1**：`terminal:whoami` / `list`（`mine` / `workspace`）/ `get-state` 加 `agentKind`、`agentSessionId`（claude 也填，與 `claudeSessionId` 同值；codex `null`，U-94：A）；`scope: towers` 只加 `agentKind`、不給 session id；結束紀錄保留；比照 `ClaudeSessionPersistence` 持久化（`claude-sessions.json` 項目加 `kind`，舊檔照讀）；headless 不持久化；日誌只記前 8 碼；BAT MCP tool 說明更新。⑥ **H-3**：`hooks:` 行對 agy 分頁的值 `ok (plugin, set <n>)` / `ok (plugin, set <n>, plugin-outdated)` / `none (agy-plugin-missing)`，代號加進 `HOOKS_NONE_REASONS` 與 helper 複本，提示文字依分頁 runtime 選（claude 的不變）。⑦ **resume**：被中斷的 agy 分頁有 `agentSessionId` → `agy --conversation=<id>`，沒有 → `-c`（另寫 `agyResumeArgs`，比照 `claudeResumeArgs` / `codexResumeArgs`；🔴 不自動 resume、不猜 id，T0766 / T0767 規則）。"
  - "🔴 不做：P3 的派工組字串（`-i`、`--settings` 信任、worktree）；P4 的選單紀錄 / Esc 交接 / `agent-menu: ok` / OSC `msg` 解碼（P2 先發時不對 agy 分頁送選單 Esc，回答保留到選單關閉）；BUG-239（`CLAUDE_CODE_*` 繼承，另單，排在本單之後）；用量限制自動繼續（沒有樣本）；縮圖預覽改善。"
  - "🔴 agy 實測隔離（CT D953 / BAT D542，聯合驗收也照這條）：🔴 **不在真實 home 執行 agy**。每次執行都把 `USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 轉到 scratchpad 的測試資料夾；不轉 `APPDATA`；另設 `GIT_CONFIG_GLOBAL`、`CLAUDE_CONFIG_DIR`、`--log-file <scratch>`（agy log 明文記 email）、`AGY_CLI_DISABLE_AUTO_UPDATE=true`。登入 keyring 無法隔離：實測前後記一次 `gemini:antigravity` 的 LastWritten（只記時間，不讀內容），變了只記錄。測試資料夾第一次互動啟動要走 onboarding（主題、服務條款／隱私權同意）：🔴 Worker 不得代使用者同意服務條款 → 需要時問塔台（塔台轉使用者在隔離資料夾手動走一次）。回報區列出每次執行 agy 的起訖時間與 home 位置。實測會用使用者帳號少量配額：每輪最多一則簡短訊息。"
  - "🔴 實機（隔離 BAT 實例＋上述隔離 home，🔴 不碰使用者正在用的安裝版 BAT 與它的 userData）：Windows 上 plugin 安裝在隔離 home → 開 agy 分頁 → `bat_whoami`（`agentKind: antigravity`、`agentSessionId` 有值）、權限詢問 → `blocked`（`permission`）、Esc → 清除、`ask_question` → `question`、`--wait-started` 回 `started`、BAT 未開時（`BAT_*` 不齊）agy 照常啟動且 launcher 靜默、`--set-role --bat-contract 2` 對 agy 塔台分頁印 `hooks: ok (plugin, set 1)` 與沒裝時 `none (agy-plugin-missing)`、shim 對 `server/discover` 回 method-not-found、被中斷後 resume。非 Windows host 沒有環境的項目標未實測。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npm run test:legacy` 若改到 `tests/` 收的檔要跑；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。新增測試涵蓋：OSC 對應表（agy 三種 kind、codex / claude 不變）、`AGY_CLI_OSC7501` 只給 agy 分頁且只在 Windows、版本門檻與 `none` 降級、`agentKind` / `agentSessionId` 三種 runtime＋towers 不給 id＋持久化舊檔相容、`hooks:` 三種值與舊 claude 代號不變、launcher 靜默、hook 不輸出、`agyResumeArgs`。🔴 既有斷言不改（`bat-mcp-launch.test.ts` source guard 等）。"
  - "🔴 不回歸（R-G003）：blocked 偵測（T0590 / T0621 / T0811 / T0918 / T0926 / T0757）、啟動確認（T0600）、session 名稱與 id（T0641 / T0642 / T0643）、hooks 狀態（T0910）、通知保護（T0788 / T0904 / T0965 / T0968）、被中斷 agent 分頁（T0766 / T0767）相關案例逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 文件：`docs/agent-guide/antigravity-cli.md` 補 P2；`blocked-state.md`（osc 分頁不再一律 `input`：agy 例外）、`worker-launch-confirmation.md`、`claude-session-name.md`（H-1 欄位）、`tower-inbox.md`（hooks 代號）同步；CLAUDE.md 只在各節加一兩句＋連結（T0595，標題不改；CLAUDE.md 已超過 100k，盡量精簡）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫帳號、email、家目錄真實路徑、權杖值。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0988 — PLAN-071 P2：agy 的 BAT plugin、OSC 狀態、session id

## 背景

P1（T0986）讓 BAT 能開 agy 分頁。P2 讓 BAT 看得懂 agy：等待使用者時的狀態（OSC 7501）、啟動確認、session id、BAT MCP 與 hooks（經使用者自選安裝的 BAT agy plugin）。介面已和 CT 塔台定案（T0987、回覆檔，D545），CT 6.5.0-pre.1 依此撰寫，所以欄位與字串不得單方更改。使用者 2026-11-29 指示依序派工（D546）。

## 範圍

- BAT agy plugin（MCP＋`SessionStart` / `PreInvocation` / `Stop` hooks）、README 安裝說明。
- OSC 7501 `antigravity`（H-4 (a)(b)）、Windows `AGY_CLI_OSC7501=on`、啟動確認（H-5）。
- `agentKind` / `agentSessionId`（H-1）、`hooks:` 行（H-3）、resume。
- 測試、文件、隔離實機。

## 不做

- P3 派工組字串、P4 選單交接與訊息卡、BUG-239、用量限制、縮圖預覽；發版。

## 驗收

- [ ] H-1 / H-3 / H-4 (a)(b) / H-5 照契約逐字實作；claude / codex 不變
- [ ] plugin：launcher 靜默、hook 不輸出、不註冊 Pre/PostToolUse、MCP 不寫權杖
- [ ] `AGY_CLI_OSC7501` 只給 Windows 的 agy 分頁
- [ ] resume（`--conversation=<id>` / `-c`）
- [ ] 隔離實機（agy 只在隔離 home 執行，列執行時間）
- [ ] `npm run test:unit` head 第一次全綠；`npx vite build` exit 0；兩個 typecheck = 0
- [ ] README「BAT agy plugin」、docs 更新；〈相關通過案例〉判定

---

## 回報區

### 待塔台決策

#### Q-1：隔離 home 的 agy 首次啟動畫面（主題、服務條款／隱私權同意）要怎麼處理？
- **提問時間**：2026-11-29T15:49:45+08:00
- **背景**：產品程式、測試、文件都已完成並提交（`ct/T0988` `4d6cac65`；unit 9769 passed、兩個 typecheck = 0、vite build exit 0）。隔離實機第一部分（不需同意條款）已做完：隔離 headless BAT＋隔離 home（`<scratchpad>\agy-home`），`agy --version` 1.5.20 → 建立分頁即 `blockedDetection: osc`、`agentStarted: false`→`true`；首次啟動主題選單 OSC `kind=question` → `blocked` / `question` / `source: osc`，打字不清除、OSC `idle` 才清；`--set-role --bat-contract 2` → `hooks: none (agy-plugin-missing)`；plugin 在隔離 home `agy plugin validate --strict` 通過、`agy plugin install` 成功；keyring LastWritten 前後都是 14:53:38（未變）。第二部分（權限詢問 → `permission`、plugin `SessionStart` → `agentSessionId`、`bat_whoami` 經 MCP、`hooks: ok (plugin, set 1)`、`--conversation=<id>` resume）要 agy 進到一般對話，但隔離 home 是新的，第一次互動啟動要走主題選單＋服務條款／隱私權同意；依工單 Worker 不得代為同意。
- **選項**：
  - **A（推薦）**：請使用者執行一次 `pwsh -NoProfile -File "$env:LOCALAPPDATA\Temp\claude\7e6f9655d1bc4e94\5e9455f4-6826-4610-8184-ddb3c860171a\scratchpad\agy-onboard.ps1"`（可在任何終端；腳本會先移除 `BAT_*` / `CT_*`，所以裝在隔離 home 的 plugin 不會回報到正在用的 BAT；以隔離 home 開 agy），自己走完主題、同意畫面與資料夾信任，**不送任何訊息**，`/quit` 離開，回覆「已完成」。我接著跑第二部分（3 則簡短訊息，每輪一則，只在隔離 headless BAT＋隔離 home）。
  - **B**：不走首次啟動畫面：第二部分標「未實測」，留給 P1＋P2＋P3 聯合驗收；本單以 `DONE` 收（工單其餘驗收都已完成）。
  - **其他**：請說明。
- **我的建議與理由**：A。第二部分是 plugin 本身（hooks 回報、MCP、session id、resume）唯一的實機證據；單元測試已涵蓋邏輯，但 agy 的 hook payload 實際欄位（`hookEventName` / `conversationId`）與 MCP 握手只能實機確認。
- **影響**：選 B 時驗收「隔離實機」只完成第一部分，plugin 的實機證據延到聯合驗收。
- **是否阻擋後續步驟**：只阻擋實機第二部分；其他都已完成。
- **塔台答覆 Q-1**：A（使用者 U-98：A，D555）。使用者親自執行 `agy-onboard.ps1` 走完首次啟動畫面（不送訊息、`/quit`）；完成後塔台以跨 session 訊息通知，或看 `agy-runs.txt` 的 "onboarding by the user" 行確認，再跑實機第二部分（只在隔離 headless BAT＋隔離 home，每輪最多一則簡短訊息，列執行時間，keyring 前後記 LastWritten）。收單前使用者仍未完成 → 第二部分標未實測、留給聯合驗收，不再提問。（經 BAT 通道 `q-d731c82d-…` 答覆，16:05 收到）

### 完成狀態

- **狀態**：DONE（驗收 7 項都完成；隔離實機兩部分都跑完）
- **session_id**：5e9455f4-6826-4610-8184-ddb3c860171a
- **branch**：`ct/T0988`
- **base_sha**：`b111d6788b7de8d2f85c52caa07e38bd74a846ef`
- **validated_sha**：`590e2cfd9190655dbd6050d603da8eabbde76265`
- **head_sha**：`590e2cfd9190655dbd6050d603da8eabbde76265`（= validated_sha）
- **commit**：`4d6cac65`（主體）、`590e2cfd`（實機發現的兩點修正＋實機紀錄）；工單檔另在主 checkout 提交。未 push。
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"` `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/`；C-3 `affects_files` 前 5 項（`plugins/`、`scripts/bat-hook.mjs`、`scripts/bat-terminal.mjs`、`scripts/bat-mcp.mjs`、`src/lib/codex-terminal-state.ts`）都存在；C-2 無 `branch` 欄位。`CT_HOME` = 主 checkout、`CT_WORKTREE_BRANCH` = `ct/T0988`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。
- **相依**：worktree 依專案慣例 `npm ci`（exit 0）。

### 結論摘要

1. H-1 / H-3 / H-4 (a)(b) / H-5 照 T0987〈介面契約〉與回覆檔實作；claude / codex 的輸出、欄位、exit code、命令列不變（只增鍵、只增代號、只增 agy 分支）。
2. BAT agy plugin `plugins/bat-agy/`（`plugin.json`、`hooks.json`、`mcp_config.json`、`scripts/bat-agy-launcher.mjs`）：只註冊 `SessionStart` / `PreInvocation` / `Stop`，launcher 在 `BAT_*` 不齊時靜默 exit 0，hook 一律不輸出，MCP 設定不寫 `env` / 權杖；`agy plugin validate --strict` 通過；README 新增「BAT agy plugin」一節（安裝 `agy plugin install <repo>/plugins/bat-agy`，實測）。
3. 隔離實機（隔離 headless BAT＋隔離 agy 家目錄，使用者自己走完首次啟動畫面）：`osc` 啟動判定、`permission` / `question` / 打字不清除 / OSC 才清、plugin `SessionStart` → `agentSessionId`、`hooks: none (agy-plugin-missing)` → `ok (plugin, set 1)`、`bat_whoami` 經 MCP、`--conversation=<id>` resume 都成立。
4. 實機發現兩點並已修（`590e2cfd`，需塔台轉告 CT，見〈給塔台／CT 的事實〉）：① agy 以 `--conversation=<id>` 恢復時**不跑 `SessionStart`**，所以 `PreInvocation` 也帶 `conversationId`；② 使用者按 Esc 取消的回合**不跑 `Stop` hook**，agy 的回合計數改由 OSC `idle` / `clear` 也結束。

### 介面實作對照（H-1 / H-3 / H-4 (a)(b) / H-5）

| 項目 | 實作（唯一位置） | 契約字串 / 欄位 |
|---|---|---|
| H-4 (a) OSC 對應 | `parseProgramStatusPayload`（`src/lib/codex-terminal-state.ts`）；`PROGRAM_STATUS_APPS` 加 `antigravity` | 只限 `app=antigravity`：`kind=permission` → `permission`、`kind=question` → `question`、其他 / 沒有 → `input`，`source: osc`；codex / claude 一律 `input`（測試守住） |
| H-4 (b) 清除 | `TerminalBlockedTracker.blockedByOsc`（`clearForUserInput` / `clearForMousePress` / `closeQuestionMenu`） | 只由 OSC、PTY 結束、recovery；使用者輸入 / 滑鼠不清除 |
| P2 不送選單 Esc | `NotifyHoldController.questionFromOsc`（`considerMenuEsc`、`menuEscPreview`） | agy 的 OSC `question`：回答保留到選單關閉 |
| H-5 Windows env | `agyOscEnv`，經 `PtyManager.buildPtyEnv()`（在 `customEnv` 之前，使用者的值優先） | `AGY_CLI_OSC7501=on`，只限 `antigravity-cli`＋win32 主機 |
| H-5 版本判定 | `createAgyOscVersionCheck`（`electron/agy-osc-version.ts`，`execFile` + 5 s、路徑 + mtime 快取、探測時 `AGY_CLI_DISABLE_AUTO_UPDATE=true`）；使用者分頁 `PtyManager.create` → `PtyManagerDeps.agyWritesOsc`，派工 `createAgentPromptCommandBuilder` 的 `agyWritesOsc` dep；main / headless 接線 | `>= 1.4.0` → `osc`；確認不到 → `none` → `started: unknown`（helper 字串不變） |
| H-1 欄位 | `agentKindOfPreset` / `agentSessionIdOf`（`src/lib/agent-kind.ts`）；`terminal-query-handlers.ts` `agentSessionOf` | `agentKind`、`agentSessionId`（claude = `claudeSessionId` 同值；antigravity = plugin 的 `conversationId`；codex null）；towers 只 `agentKind`；結束紀錄 `ExitedPtyRecord.agySessionId` |
| H-1 plugin 回報 | `bat-hook.mjs` `AGY_HOOK_EVENTS` / `agyHookReport`；`terminal:report-hook` 的 `agyReport`；`TerminalBlockedTracker.reportAgyHook` | `origin: 'agy-plugin'`、`set`（`--agy-hook-list`）；只收 `antigravity-cli` 分頁（其他回 `result: 'ignored'`）；agy 分頁收到的 claude 回報回 `ignored`；不碰 `blocked` / `blockedDetection` / `agentStarted` / 回合；`claudeSessionId` 不放 agy 值 |
| H-1 持久化 | `ClaudeSessionPersistence`（`claude-sessions.json` 項目 `kind: 'antigravity'`）、`PtyManager.restoreAgySessionId` | 沒有 kind = claude（舊檔照讀），其他 kind 略過；headless 不持久化；日誌只記前 8 碼 |
| H-3 `hooks:` 行 | `computeHooksStatus`（`electron/claude-hooks-status.ts`，`BAT_AGY_HOOK_SET` = 1）、`HOOKS_NONE_REASONS` 加 `agy-plugin-missing`（`src/lib/hooks-status.ts`）、helper 複本（`scripts/bat-terminal.mjs`） | `  hooks: ok (plugin, set <n>)` / `  hooks: ok (plugin, set <n>, plugin-outdated)` / `  hooks: none (agy-plugin-missing)`；提示文字依 runtime（`hooksStatusHint`、`hooksHelpUrl` → README `#bat-agy-plugin`）；claude 文字不變 |
| resume | `agyResumeArgs`（`src/lib/agy-resume-args.ts`）；`interrupted-agents.ts`（`agySessionId`、`isAgyCliAgent`）；builder 允許 `antigravity-cli` 的 resume；renderer 對話框 | 有 id → `--conversation=<id>`，沒有 → `-c`，自訂參數已選對話 → 不加；不自動 resume、不猜 id |
| MCP 說明 | `scripts/bat-mcp.mjs` 三個 tool 的 description | 整包轉出，只更新說明 |

### 變更檔案

- 新增（11）：`electron/agy-osc-version.ts`、`src/lib/agent-kind.ts`、`src/lib/agy-resume-args.ts`、`plugins/bat-agy/{plugin.json,hooks.json,mcp_config.json,scripts/bat-agy-launcher.mjs}`、測試 `electron/__tests__/agy-osc-version.test.ts`、`electron/__tests__/agy-tab-p2.test.ts`、`src/lib/__tests__/agy-p2-pure.test.ts`、`scripts/__tests__/bat-agy-plugin.test.mjs`。
- 修改（38）：`src/lib/codex-terminal-state.ts`、`src/lib/hooks-status.ts`、`electron/{terminal-blocked-state,pty-manager,terminal-query-handlers,claude-hooks-status,claude-session-name-record,interrupted-agents,notify-hold,terminal-command-handlers,main}.ts`、`electron/remote/headless-entry.ts`、`scripts/{bat-hook,bat-mcp,bat-terminal}.mjs`、`src/components/InterruptedAgentsDialog.tsx`、`src/components/inbox/InboxHooksHint.tsx`、`src/stores/interrupted-agents-store.ts`、三個語系檔、文件（README、CLAUDE.md、`docs/agent-guide/{antigravity-cli,blocked-state,worker-launch-confirmation,claude-session-name,tower-inbox}.md`）、既有測試 11 檔（見〈既有測試的修改〉）。合計 49 檔、+2156 / −91。

### 驗證

| 關卡 | 結果 |
|---|---|
| `npm run test:unit`（HEAD `590e2cfd` 第一次完整執行） | **PASS**：542 檔通過 / 3 檔略過；9774 passed / 42 skipped / 0 failed |
| `npm run typecheck` | **0** |
| `npm run typecheck:electron` | **0** |
| `npx vite build` | **exit 0** |
| `npm run test:legacy` | 未跑：沒有改到 `tests/` 收的檔（工單條件「若改到才跑」） |
| 新測試涵蓋 | OSC 對應表（agy 三種 kind、codex / claude 不變）、`AGY_CLI_OSC7501` 只給 Windows agy 分頁、版本門檻與 `none` 降級、`agentKind` / `agentSessionId` 三種 runtime＋towers 不給 id＋結束紀錄＋持久化舊檔相容、`hooks:` 三種值與舊 claude 代號不變、launcher 靜默、hook 不輸出、`agyResumeArgs`、plugin 回報只收 agy 分頁、通知保護不送 Esc、builder resume、接線 source guard |

### 既有測試的修改（契約要求的增鍵，斷言沒有放寬）

- 對 `whoami` / `list` / `get-state` 回傳做完整比對（`toEqual`）的 8 處補上 `agentKind` / `agentSessionId`（towers 列補 `agentKind`、keys 清單加 `agentKind`），比照 T0642 / T0903 / T0910 加鍵時的做法：`codex-osc-state.test.ts`、`terminal-blocked-state.test.ts`、`tower-questions.test.ts`、`terminal-query-handlers.test.ts`（3 處）、`terminal-list-towers.test.ts`（2 處）、`headless-terminal-query-e2e.test.ts`。
- `claude-hooks-status.test.ts`：列舉全部代號的清單加 `agy-plugin-missing`（H-3 新代號）。`codex-terminal-state.test.ts`：`PROGRAM_STATUS_APPS` 加 `antigravity`（H-4）。
- `antigravity-cli-preset.test.ts`：P1 的範圍柵欄「`interrupted-agents.ts` 不得提到 antigravity（P2）」改成「有 `agyResumeArgs`」（resume 是本單範圍 ⑦）；`bat-mcp-launch.ts` 不提 antigravity 的斷言保留。
- `agent-prompt-command.test.ts`：`Required<AgentPromptCommandDeps>` fixture 補 `agyWritesOsc`（型別要求）。
- 🔴 `bat-mcp-launch.test.ts` source guard 等未動；`codex-osc-state.test.ts` 的 `this.codexStates.scan(id, data)` source guard 也未動（PtyManager 照舊呼叫它，`scan()` 多回 `events`）。

### 隔離實機（Windows、agy 1.5.20；隔離 headless BAT＋隔離 agy 家目錄）

- 隔離：每次 agy 都以 `USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 轉到 `<scratchpad>\agy-home`，另設 `GIT_CONFIG_GLOBAL`、`CLAUDE_CONFIG_DIR`、`--log-file <scratchpad>`、`AGY_CLI_DISABLE_AUTO_UPDATE=true`；不轉 `APPDATA`。BAT 端是 in-process headless server（dataDir 暫存目錄），🔴 沒有碰使用者正在用的 BAT 與它的 userData；headless 的 `agy --version` 探測也在隔離 env 下執行。首次啟動畫面（主題、服務條款／隱私權、資料夾信任）由使用者自己走完（Q-1 = A）。
- keyring `gemini:antigravity` LastWritten（只記時間）：開始前 14:53:38 → 使用者 onboarding 後 16:09:24（使用者那次啟動 agy 時改寫）→ 我的第二部分前後 16:10:35 / 16:22:24 都是 16:09:24（我的執行沒有改到）。
- 配額：模型訊息共 7 則簡短訊息（live2 3 則、live3 第一次 2 則、live3 修正後 2 則；每輪最多一則）；live2 第一次執行因 pwsh 引號錯誤 agy 沒啟動，打進去的字落到 shell，沒有送給模型。
- agy log（含帳號 email）收尾時未讀內容即刪除；隔離家目錄 `<scratchpad>\agy-home` 保留（已裝 plugin、已走完首次啟動，可供聯合驗收）。

| 驗收項（工單〈實機〉） | 結果 |
|---|---|
| plugin 安裝在隔離 home | ✅ `agy plugin install` 成功；`agy plugin list` = `bat-agy (enabled, 1.0.0)`、1 MCP server、1 hook |
| `bat_whoami`（`agentKind: antigravity`、`agentSessionId` 有值） | ✅ 查詢：`agentKind: antigravity`、`agentSessionId` 有值、`claudeSessionId: null`；MCP：agy 呼叫 `bat_whoami` 成功（工具核准「允許一次」後，log `tool-call` ok）、回答 `antigravity` |
| 權限詢問 → `blocked`（`permission`）、Esc → 清除 | ✅（`node -e` 與 MCP 工具核准都是 `permission`；打字不清除；Esc 後 OSC `idle` 清除） |
| `ask_question` → `question` | ✅（Esc → OSC `working` → 清除）；首次啟動主題選單也是 `question` |
| `--wait-started` 回 `started` | ⚠️ helper 的 `--wait-started` 只在派工時用，agy 派工是 P3（現在組不出能跑的命令）→ helper 本身未實測；底層 `agentStarted` 已實測：探測成功 → 啟動即 `osc`、`false`，第一個序列 → `true` |
| BAT 未開時（`BAT_*` 不齊）agy 照常、launcher 靜默 | ✅ 使用者在已裝 plugin 的隔離家目錄、移除 `BAT_*` 的環境走完首次啟動，agy 照常；單元測試以實際行程驗證 exit 0、stdout / stderr 空 |
| `--set-role --bat-contract 2` → `hooks: ok (plugin, set 1)`／沒裝時 `none (agy-plugin-missing)` | ✅ 沒有 plugin 回報時 `none (agy-plugin-missing)`（等 2 s）；回報後 `ok`（`origin: plugin`、`set: 1`）；`hooks:` 行字串由單元測試守住 |
| shim 對 `server/discover` 回 method-not-found | ⚠️ 與現況不同：現行 shim 對 `server/discover` 回**完整結果**（modern era，T0584 起），不是 method-not-found；T0985 的問題是探針回「空結果」。agy 對現行 shim 握手正常（`bat_whoami` 成功），所以 shim 不改（改了會動到 claude / codex 的 modern era） |
| 被中斷後 resume | ✅ `agy --conversation=<id>` 在新 PTY 恢復同一個對話（`PreInvocation` 回報的 id 相同）；main 的 `terminal:resume-interrupted-agent` 路徑以單元測試驗證（builder 組 `agy --conversation=<id>` / `agy -c`）；Electron 的 recovery 對話框未實機 |
| 非 Windows host | 未實測（沒有環境）：探詢回覆路徑沿用 T0811 |

本單的 agy 執行時間（+08:00；全部在隔離家目錄 `<scratchpad>\agy-home`，🔴 沒有任何一次在真實 home）：

| 時間 | 內容 |
|---|---|
| 15:42:17 | `agy plugin --help` |
| 15:42:27 / 15:42:34 | `agy plugin validate <plugin> --strict`（第一次因缺 `version` 失敗，補上後通過） |
| 15:42:34～15:42:35 | `agy plugin install <plugin>`、`agy plugin list` |
| 15:46:34～15:46:42、15:46:54～15:47:02、15:47:26～15:47:35 | 實機第一部分 ×3：互動啟動停在首次主題選單，不送訊息，Ctrl+C |
| 16:09:24 前後 | 使用者自己執行 `agy-onboard.ps1` 走完首次啟動畫面（塔台通知；log 名 `onboard-20261129-160924`） |
| 16:10:45～16:10:54 | live2 第一次：harness 等待逾時，agy 剛啟動即結束，沒送訊息 |
| 16:11:06～16:15:15 | live2 第二次：pwsh 引號錯誤，agy 沒啟動，沒送訊息給模型 |
| 16:15:47～16:17:24 | live2 第三次：3 則訊息（`bat_whoami`（核准時按 Esc）、`node -e`、`ask_question`） |
| 16:18:42～16:20:45 | live3：1 則（`bat_whoami`，核准允許一次）＋ resume 啟動與 1 則（當時版本還沒從 `PreInvocation` 取 id） |
| 16:21:39～16:22:25 | live3（修正後）：1 則 `Reply with OK.`＋ resume 新 PTY 1 則 |

### 相關通過案例判定（R-G003 不回歸）

本 repo 沒有客戶驗收案例表；以既有功能的測試核對（全部在 HEAD 通過，改動不影響其預期結果）：

| 既有功能 | 核對 | 判定 |
|---|---|---|
| blocked 偵測 T0590 / T0621 / T0811 / T0918 / T0926 / T0757 | `terminal-blocked-state.test.ts`、`codex-osc-state.test.ts`、`codex-terminal-state.test.ts`、`headless-blocked-state-e2e.test.ts` 等全過；codex `input` 規則改以 `source: osc` 判斷，codex / claude 只會產生 `input`，結果相同 | 不變 |
| 啟動確認 T0600 | `agentStartedFields` 未改；agy 只新增判定來源 | 不變 |
| session 名稱與 id T0641 / T0642 / T0643 | `claudeSessionId` / `claudeSessionName` 值與語意不變；towers 仍不給 session id（只加 `agentKind`）；舊 `claude-sessions.json` 照讀（測試） | 不變（只增鍵） |
| hooks 狀態 T0910 | claude / codex 的 `computeHooksStatus` 分支未動；`hooks:` 文法不變 | 不變（只增 agy 分支與代號） |
| 通知保護 T0788 / T0904 / T0965 / T0968 | Esc 只對 `source` 不是 osc 的 `question` 照舊；claude 的 `question` 都來自 hook | 不變 |
| 被中斷 agent 分頁 T0766 / T0767 | claude / codex 的 resume 路徑與參數未變；只多 agy 分支 | 不變 |

### 給塔台／CT 的事實（契約沒有改；需要轉告 CT）

1. **`agentSessionId` 的來源事件多一個**：agy 以 `--conversation=<id>`（及推論 `-c`）恢復時不跑 `SessionStart`，所以 BAT 也從 `PreInvocation` 的 `conversationId` 取同一個值。欄位名、型別、語意（= agy 的 conversation id）不變。
2. **agy 的 `SessionStart` 在新對話的第一則訊息時才跑**：啟動後、第一則訊息之前 `agentSessionId` 是 null、`hooks:` 是 `none (agy-plugin-missing)`。CT 塔台在開工第一回合裡執行 `--set-role` 時已經有回報（實測 `ok (plugin, set 1)`）；CT 不應在 agy 啟動當下（還沒送訊息）判讀 `hooks:`。
3. **Esc 取消的回合沒有 `Stop` hook**：BAT 的回合信號本來就來自 OSC，不受影響。
4. shim 的 `server/discover`：現行回完整結果，agy 握手正常（工單的「回 method-not-found」敘述與現況不同，未改 shim）。
5. MCP 工具在 agy 的 `--mode accept-edits`（推論 `auto` 亦同）需要核准；yolo Worker 沒有 `--dangerously-skip-permissions` 時呼叫 BAT MCP 會停在 `permission`（U-92：A 的既定代價）。

### 互動紀錄

- [15:11] 開工：讀工單、`_local-rules.md`、T0987〈介面契約〉、回覆檔、T0985 §2–§8；落點 PASS；IN_PROGRESS 提交。
- [15:2x] 讀 agy 內建文件（`agy-customizations/docs/hooks.md` / `plugins.md` / `mcp_servers.md`，真實家目錄下的唯讀檔）與執行檔字串（只讀、未執行）確認 plugin 格式與 `${PLUGIN_ROOT}` 展開範圍。
- [15:30] 第一次完整測試 44 失敗：多數是既有測試完整比對回傳物件（契約增鍵）；`scanCodexStates` 回傳形狀改回原樣（不加 `events`），PtyManager 照舊呼叫 `scan()`（source guard 不動）。
- [15:42] 隔離 home 實測 `agy plugin validate --strict` / `install`；補 `plugin.json` 的 `version`。
- [15:46] 實機第一部分（不需同意條款）。
- [15:49] Q-1: 隔離 home 的 agy 首次啟動同意怎麼處理 → A（塔台）: A（U-98：A，D555），使用者自己走完 → Action: 準備 `agy-onboard.ps1`（移除 `BAT_*` / `CT_*`），等待完成。
- [16:10] 塔台以跨 session 訊息通知使用者已走完（`agy-runs.txt` 沒寫到那一行，以檔案為準，onboarding.json 16:09:36）。
- [16:11～16:22] 實機第二部分；發現 resume 不跑 `SessionStart`、Esc 回合不跑 `Stop` → 修正並補測試、文件（`590e2cfd`）。
- [16:24] HEAD 完整驗證全綠，撰寫回報。

### 遭遇問題

- Bash 長指令兩次被 hook 擋（> 7,500 字元），改用 Write 寫腳本再執行（R-G005）。
- 一次以 `$'\r'` 計數 CR 的迴圈誤判全部檔案為 CRLF；以 `git ls-files --eol` 與 `tr -cd '\r' | wc -c` 確認都是 LF。
- 這個 session 的 PATH 沒有 `%LOCALAPPDATA%\agy\bin`（agy 安裝在 BAT／本 session 啟動之後），headless 探測回 `agy not on PATH`；照契約降級為 `none`。實機改在測試行程的 PATH 前面加上 agy 目錄驗證 `osc` 路徑。實際使用者若在安裝 agy 前就開著 BAT，要重開 BAT 才會判定成 `osc`（第一個序列出現後仍會變 `osc`）。
- live2 前兩次執行失敗（harness invoke 5 s 上限、pwsh 引號），都沒有送訊息給模型；第三次起正常。
- CLAUDE.md 約 102k 字元（原 101.5k，目標 ≤ 100k，上限 150k）：本單只替換 Antigravity 節一句並各加一句，增量約 0.7k。

### 後續建議（給塔台）

1. 回覆 CT：〈給塔台／CT 的事實〉第 1、2 點（`agentSessionId` 也來自 `PreInvocation`；`hooks:` 要在第一則訊息之後判讀）。
2. P3（派工組字串）實作時，在 Git Bash 與 pwsh 各驗一次 `--wait-started` 對 agy 回 `started`，並沿用本單的 `--settings '<json>'`（pwsh 單引號）寫法。
3. 版本發佈時 README 版本對照表的「PLAN-071 P2 的發佈版（預計 `0.8.1-pre.7`）」改成實際版號。
4. 聯合驗收可直接沿用 `<scratchpad>\agy-home`（已裝 plugin、已走完首次啟動）；scratchpad 若被清掉需重走一次首次啟動。
