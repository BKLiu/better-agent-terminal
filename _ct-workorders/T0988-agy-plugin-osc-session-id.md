---
schema_version: 1
schema_kind: workorder
id: T0988
title: "PLAN-071 P2：agy 的 BAT plugin（MCP＋hooks）、OSC 7501 狀態偵測與啟動確認、runtime 中立 session id（`agentKind` / `agentSessionId`）、`hooks:` 行、resume——照 BAT ↔ CT 契約 H-1 / H-3 / H-4 (a)(b) / H-5"
type: feature
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-29T15:10:12+08:00"
updated_at: "2026-11-29T16:05:40+08:00"
started_at: "2026-11-29T15:11:25+08:00"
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

（Worker 填寫）
