# Claude 分頁的 session 名稱（PLAN-050 / T0641，D167）

> CLAUDE.md「Claude 分頁的 session 名稱（PLAN-050 / T0641，D167）」節的完整內容。CLAUDE.md 該節保留用途、必守規則、唯一實作位置與本檔連結；改功能時兩邊一起更新。

- **用途**：Control Tower 以跨 session 訊息找 BAT 的塔台時，claude 的 ListAgents 只顯示「目錄名＋兩字元」（例 `better-agent-terminal-93`），分不出塔台與 Worker（PLAN-050）。BAT 在啟動 claude-cli 分頁時加 `claude --name=<名稱>`，ListAgents 直接顯示該名稱（T0640 實測：內嵌 2.1.300 / 系統 2.1.302，中文、`·`、空白都原樣顯示，上限 200 字元，重複時最後一個 `--name` 生效，同名可並存、只靠 `[ref]` 區分）。
- 本單（A）只做命名、注入、降級與記錄；查詢欄位（`terminal:whoami` / `list` / `get-state` 的 `claudeSessionName` / `claudeSessionId`）是 T0642（B，見下方「查詢欄位 R3」），「以塔台開啟 Claude」入口是 T0644（D），`scope: 'towers'` 是 T0643（C）。

## 名稱格式（T0640 契約 C-1）

唯一實作 `src/lib/claude-session-name.ts` `claudeSessionName(input)`（main / headless / renderer 共用，不 import electron / DOM）。

| 角色 | 輸入 | 名稱 | 誰用 |
|---|---|---|---|
| Worker | `{ role: 'worker', workspaceName, workorder }` | `<ws> · Worker · <T####>` | helper 派工（`--skill ct-exec|ct-done --workorder`） |
| Tower | `{ role: 'tower', workspaceName }` | `<ws> · Tower` | 「以塔台開啟 Claude」開的分頁（`launchRole: 'tower'`，T0644，見下方同名節） |
| 其他 claude-cli 分頁 | `{ role: 'tab', workspaceName, terminalId }` | `<ws> · <短 ID>` | UI 開的 claude-cli / claude-cli-worktree 分頁、helper `--prompt` 派工 |

- `<T####>`：符合 `WORKORDER_ID_PATTERN`（`^(?:[A-Z]{2,4}-)?T\d+$`，可帶 `CT-` 等前綴；本檔一份複本，`src/types/control-tower.ts` 那份會把 js-yaml 帶進 main bundle，兩者一致由單元測試斷言）。不符合 → `null`（不注入，`no-name`）。
- `<短 ID>`：terminal id 去掉 `-`、取前 6 碼、轉小寫（`claudeSessionShortId`）。
- `<ws>`：工作區 `alias || name`（空字串的 alias 視為沒有，與 `electron/dispatch-workspace.ts` 的 `nonEmpty(alias) ?? nonEmpty(name)` 一致）。清理（`cleanSessionWorkspaceName`）：
  1. 移除 C0 / C1 控制字元（U+0000–U+001F、U+007F–U+009F；含 tab / 換行 —— 直接移除，不換成空白）
  2. `"` 換成 `'`（**T0641 補的規則**：cmd 的雙引號引數內沒有 `"` 的跳脫方式，`quoteArgForShell` 的 `\"` 會讓 cmd 結束引號狀態，之後的 `&` 等字元會被 cmd 解讀；工作區名稱可能來自資料夾名）
  3. 連續空白（含全形空白、NBSP）壓成一個空格、trim
  4. 去掉開頭的 `/`（claude 對 `/` 開頭的名稱另有處理，CHANGELOG 2.1.239），再 trim
  5. 最多 60 個字元（code point），截斷後 trimEnd
  6. 清理後是空字串 → `BAT`
- 整個名稱 ≤ 200 個 UTF-16 單位（claude 上限；以 UTF-16 計 ≥ 以 code point 計，兩種量法都不超過）。超過時**只截 `<ws>`**（不切開 surrogate pair），角色 / `T####` / 短 ID 一定保留；連 `<ws>` 1 個字元都放不下（工單編號 > 180 碼）→ `null`。
- `normalizeClaudeSessionName(value)`：經 IPC 收到的名稱（renderer 算好的）在主行程再做同一套清理、截到 200；空 / 非字串 → `null`。`claudeSessionName` 的輸出經它不變。
- 名稱是 BAT 啟動時給的值，不是即時值：使用者之後在 claude 裡 `/rename`，BAT 不知道（T0640 風險 3）。也不是分頁標題（T0553 / T0562，那個使用者可以改）；claude 會以 OSC 0 設終端標題，BAT 沒有接 xterm 的 `onTitleChange`，分頁標題不受影響。

## 注入（C-2）

- 入口：`buildBatMcpLaunchArgs`（`electron/bat-mcp-launch.ts`）的獨立一段，與 `mcp` / `hooks` 並列、各有原因。只對 `claude-cli` / `claude-cli-worktree`。
- `--name=<名稱>` 用 `=` 形式（T0640 e10 實測可用），`quoteArgForShell(…, shellFamily)`；放在 BAT 參數的最後（`--mcp-config=` / `--settings=` 之後）、自訂參數之前：`<base> [--mcp-config=…] [--settings=…] --name=… <自訂參數> [<prompt>]`。
- 🔴 **不受 Settings `batMcpEnabled` 影響、不看 RemoteServer 是否監聽、不加 Settings 開關**（D167）。BAT MCP 關閉時結果為 `{ injected: true, args: '--name=…', mcp: false, hooks: false, mcpReason / hooksReason: 'turned off in Settings' }`；`blockedDetection` 仍是 `none`（hooks 沒進去），與 T0590 / T0600 相同。
- 請求 / 結果：`BatMcpLaunchRequest` 多 `sessionName?`（**呼叫端算好的名稱**，main 再清理）與 `claudeNameSupport?`（版本檢查結果，見下）；`BatMcpLaunchResult`（claude）多 `name`（注入的名稱）或 `nameReason`。codex / 其他 agent 的結果沒有這兩個欄位。
  - 選「傳算好的名稱」而非「傳資料由 main 算」：renderer 才知道工作區名稱與分頁 id（`agent:bat-mcp-launch-args` 在 PTY 建立前呼叫），T0644 還要傳 Tower 角色；main 只做清理與長度上限。
- 兩個呼叫端（`bat-mcp-launch.test.ts` 的 `buildLaunchCommand(` source guard 不變）：
  - renderer：`WorkspaceView.tsx` `startClaudeCliPty`（新建 / 還原 / 預設 Agent 終端 / ⏻ 重啟的 claude-cli 都經這裡）以 `claudeSessionName({ role: 'tab', workspaceName: sessionWorkspaceNameRef.current, terminalId })` 算名稱（分頁的 `launchRole` 為 `'tower'` 時改用 `role: 'tower'`，T0644），經 `withBatMcpLaunchArgs(…, terminalId, sessionName)` → `agent:bat-mcp-launch-args` 第 5 個參數。工作區名稱以 ref 在啟動當下讀（`startClaudeCliPty` 的 deps 不變，避免改到還原 effect）。
  - helper 派工：`terminal:create-agent-command` 把落點工作區名稱（`landing.workspaceName`，T0523：`--notify-id` 塔台所屬工作區優先）傳給 `createAgentPromptCommandBuilder`；有 `--skill` + `--workorder` → Worker 名稱，`--prompt` → `<ws> · <短 ID>`。
- **headless**（遠端 bat-server）：
  - 遠端視窗的 UI 分頁：renderer 送名稱（含工作區名稱）→ server 的 `agent:bat-mcp-launch-args` 決定、記錄，與本機相同。
  - helper 派工：server 沒有 window registry、不知道工作區名稱 → `<ws>` = `BAT`，Worker 為 `BAT · Worker · T####`（**選擇**：仍注入。R1 要的 `T####` 在，CT 以 `T####` 就分得出 Worker；不注入則 ListAgents 退回目錄名，更差）。
- 舊版相容：T0641 前的 server 收到第 5 個參數會忽略（不注入）；T0641 的 server 收到舊 renderer（沒有第 5 個參數）→ `no-name`。

## 降級（C-3）

| 情況 | `nameReason`（記錄的 `reason`） | 說明 |
|---|---|---|
| codex / gemini / 自訂 CLI | `not-claude-cli` | 只在記錄裡（結果沒有欄位）；raw command（`terminal:create-with-command`、CT 面板「執行工單 / 補結案」按鈕的 `pty.createWithCommand`）與 Claude Agent SDK 面板根本不經過啟動決策，沒有紀錄 |
| 自訂參數已命名 | `user-args` | `userArgsSetClaudeName`：`(^\|\s)(--name(\s\|=\|$)\|-[A-Za-z]*n)` —— `--name x` / `--name=x` / `-n x` / `-cn x`（短旗標群組含 `n`）/ `-nfoo`。claude 取最後一個 `--name`，使用者的本來就會生效；BAT 不加，避免記錄一個沒生效的名稱。誤判只會往「不注入」那邊偏（例如引號內的 `-n`） |
| 呼叫端沒送名稱 / 名稱清理後是空的 / Worker 工單編號不合法 | `no-name` | |
| system runtime 的 claude `< 2.1.76` | `claude-too-old` | 🔴 **絕不注入**：舊版遇到不認得的參數 `error: unknown option` exit 1，claude 起不來 |
| system runtime 讀不到版本 / runtime 解析失敗 / host 沒接版本檢查 | `version-unknown` | 🔴 同上，絕不注入 |

- 版本檢查唯一實作 `electron/claude-version-check.ts` `createClaudeNameSupportCheck`（比照 `createCodexOscVersionCheck`，不 import electron）：
  - runtime 由 `resolveClaudeRuntime(getRuntimeSettingsSnapshot())` 在啟動決策時再解析一次（與 `claude:get-cli-path` / `resolveClaudeBaseCommand` 同一個 router）。`embedded` 與 `system-fallback-to-embedded` → 直接注入、**不檢查**（內嵌固定 2.1.331 線，T0891）。
  - `system` → `execFile(<path>, ['--version'])`（array args、無 shell、timeout `CLAUDE_VERSION_TIMEOUT_MS` = 5 s、`windowsHide`），解析 `VERSION_REGEX`（`electron/claude-resolver.ts`），與 `CLAUDE_NAME_MIN_VERSION` = `2.1.76` 比較（`compareSemver`，忽略 prerelease）。依路徑 + mtime 快取，只快取解析成功的版本；讀不到 mtime 不快取。
  - 只在「可能注入」時才問（`needsClaudeNameSupport`：claude、有名稱、自訂參數沒命名）；codex 分頁、使用者自己命名時不跑。
  - 成本：system 模式下 router 本身每次都會 probe 一次（`detectSystemClaude`，既有行為），本檢查第一次多一次 `execFile`，之後命中快取。embedded 模式（預設）不多 spawn。
- `2.1.76 <= 版本 < 2.1.239`（Windows；macOS / Linux `< 2.1.224`）：照常注入（無害），但該版 ListAgents 沒有跨 session 訊息功能。

## 記錄（供 T0642 查詢）

- `electron/claude-session-name-record.ts` `ClaudeSessionNameRecords`，每個行程一份 `claudeSessionNameRecords`（Electron main、headless 各一份）。以 terminal id 為鍵、與 `PtyInstance` 分開（比照 `blockedDetection`：啟動決策在 PTY 建立前）。
- 紀錄 `{ name: string | null, reason?: <上表>, at: ms }`；由 `createBatMcpLaunchArgs` 在請求帶 `terminalId` 時寫入（`host.recordClaudeSessionName`）。同一 id 再次啟動（⏻ 重啟、還原）覆寫。上限 `CLAUDE_SESSION_NAME_RECORD_LIMIT` = 512 筆，超過丟最舊的；PTY 結束不清除（結束紀錄仍查得到名稱，T0642）。
- T0641 本身不新增查詢欄位；查詢欄位見下節（T0642）。

## 查詢欄位 R3（T0642，T0640 契約 C-4 / C-5 / C-8）

用途：塔台由 BAT 分頁對應到 ListAgents 上的 claude session（名稱）與 sessionId。

### 欄位（給 CT-T021）

`terminal:whoami`、`terminal:list` 每一列、`terminal:get-state` 多兩個欄位（**每個回傳都有這兩個鍵**；既有欄位與值域不變；`terminal:wait` 不加）：

| 欄位 | 型別 | 來源 | `null` 的意義 |
|---|---|---|---|
| `claudeSessionName` | `string \| null` | 該分頁**最後一次啟動決策**實際注入的 `--name` 值（上節的紀錄，`name`） | 沒注入：非 claude-cli（codex / 自訂 CLI / 一般 shell）、使用者自己命名、system claude 太舊或讀不到版本、舊版 renderer 沒送名稱 |
| `claudeSessionId` | `string \| null`（UUID） | 該 PTY 的 claude 最後一次 `SessionStart` hook 回報的 `session_id` | 還沒回報、`blockedDetection: none`（沒有 hooks）、hooks 被 claude 設定關閉、BAT 重開後沒有存檔（headless、Terminal Server 沒存活）。🔴 **`null` 不代表沒有 session** |

- 結束紀錄（`exited`，10 分鐘 / 32 筆）保留最後的兩個值（`ExitedPtyRecord.claudeSessionId`；名稱紀錄本來就不隨 PTY 清除）。
- 查詢範圍沿用 `authorizeHelperQueryTarget`，本單不放寬：tower 看得到自己與自己的 Worker；worker 看得到自己與綁定塔台的 metadata（含這兩欄）。跨工作區列 tower 是 T0643（`scope: 'towers'`，見下方「列出所有塔台」，只回 `claudeSessionName`、不回 `claudeSessionId`）。
- MCP（`bat_whoami` / `bat_list_terminals` / `bat_get_state`）的 `structuredContent` 原樣帶兩欄，tool 說明各補一句；`bat_whoami` 的文字摘要多 `session="<名稱>"`。

### runtime 中立的 `agentKind` / `agentSessionId`（PLAN-071 P2 / T0988，BAT ↔ CT 契約 H-1）

- 同三個 channel（`terminal:whoami`、`terminal:list` 的 `mine` / `workspace` 每列、`terminal:get-state`）另加兩鍵（只增鍵，上表兩欄的語意與值不變）：`agentKind`（`claude` / `codex` / `antigravity` / `null`，依 PTY 的 agent preset：`claude-cli*` / `claude-code*`、`codex-cli` / `codex-agent*`、`antigravity-cli`；唯一實作 `agentKindOfPreset`，`src/lib/agent-kind.ts`）與 `agentSessionId`（claude = 與 `claudeSessionId` 同值（U-94：A）；antigravity = BAT agy plugin 回報的 `conversationId`（`SessionStart`；以 `--conversation=<id>` 恢復時 agy 不跑 `SessionStart`，改由 `PreInvocation` 帶同一個值）；codex / `null` kind = `null`；🔴 `null` 不代表沒有 session）。🔴 `claudeSessionId` 永遠不放 agy 的值。
- `scope: 'towers'` 的列只加 `agentKind`，🔴 仍不給任何 session id（T0643 規則）。結束紀錄保留（`ExitedPtyRecord.agySessionId`）。
- 持久化：`claude-sessions.json` 的項目加 `kind: 'antigravity'`（沒有 = claude，舊檔照讀；其他值略過），還原經 `PtyManager.restoreAgySessionId`；headless 不持久化。日誌只記前 8 碼。CT 判斷：回傳有 `agentSessionId` 鍵 = 支援。細節見 [antigravity-cli.md](antigravity-cli.md)「P2」。

### sessionId 的來源（改 T0600 hook 契約，D167）

- `scripts/bat-hook.mjs session-start`：只在 `hook_event_name` 是 `SessionStart`（或沒給）時讀 stdin 的 `session_id`，符合 UUID（`SESSION_ID_PATTERN`，大小寫皆可）才帶 `sessionId`；不合格就不帶（仍送 `{ event: 'session-start' }`）。🔴 其餘 T0590 / T0600 規則不變：一律 exit 0、stdout 不輸出、失敗靜默、總時限 1.8 s；除了 `session_id` 不送任何 payload（`source` / `transcript_path` / `cwd` / `model` 都不送）。
- `terminal:report-hook { event: 'session-start', sessionId?: string }`：handler 以 `CLAUDE_SESSION_ID_PATTERN`（`electron/terminal-blocked-state.ts`）再驗一次；不合格、非字串、或出現在其他 event → **忽略、不回錯誤**，`agentStarted` 照 T0600 處理。回應格式不變（`result: 'started'` / `'unchanged'`）。
- 舊 BAT（T0600 / T0641）只讀 `event` / `toolName`，多出的 `sessionId` 被忽略，hook 照樣 exit 0；更舊的 BAT（T0600 前）整個 event 回 `INVALID_ARGS`，hook 也 exit 0。

### 生命週期（唯一實作 `TerminalBlockedTracker`，與 `agentStarted` 同）

- 每一次 `SessionStart`（`startup` / `resume` / `clear` / `compact`）都以新值取代；`agentStartedAt` 仍只記第一次（T0600 契約不變）。e2e 實測 `/clear`（`source: clear`）換 sessionId、`agentStartedAt` 不變。
- PTY 結束（exit / kill，含 ⏻ 重啟）清除（結束紀錄保留）；Terminal Server recovery 全部清除（重建的 PTY 沒有 claude）；使用者輸入不清除。
- T0766（PLAN-055 B1）：recovery 不再把 session id 丟掉。清除前的快照把它記進「被中斷的 agent 分頁」清單（`electron/interrupted-agents.ts`，terminal-server-recovery.md「被中斷的 agent 分頁」），供 `--resume=<id>` 使用；查詢（`claudeSessionId`）在 recovery 後仍回 `null`（分頁裡沒有 claude），resume 後 claude 的 `SessionStart` 回報同一個 id 才恢復。
- 名稱不隨 PTY 清除：它是「最後一次啟動決策注入的名稱」，不代表 claude 此刻還在執行（claude 結束、shell 還在時照樣回傳）。

### 持久化（C-8，只有 Electron）

- 唯一實作 `ClaudeSessionPersistence`（`electron/claude-session-name-record.ts`），比照 T0576 的 `helper-capabilities.json`：`<userData>/claude-sessions.json` = `{ version: 1, sessions: [{ terminalId, name, sessionId }] }`，只存**執行中** PTY 中兩值至少一個非 `null` 的；🔴 不含權杖。原子寫入（temp + rename），內容沒變不重寫。
- main.ts：whenReady 時與 helper capabilities 同時 `load`（PtyManager 建立前，`loadClaudeSessions`）→ 項目先列為 pending；Terminal Server 的 PTY list（`onSurvivingPtys`）`settle`：仍存活的 id 還原名稱（若之後已有新的啟動決策則不覆寫）與 sessionId（`PtyManager.restoreClaudeSessionId`，已回報新的則不覆寫），其餘丟棄；沒有存活的 Terminal Server（`startTerminalServer` 的 fork 前）全部丟棄。
- 寫入時機：啟動決策（`recordClaudeSessionName`）、sessionId 改變（`PtyManagerDeps.onClaudeSessionChange`）、PTY 結束（`onPtyExit`）、Terminal Server recovery（`onServerRecovery`）、T0766 被中斷清單變動。
- T0766：被中斷清單中有 session id 的分頁另存在 `interrupted: [{ terminalId, sessionId, at }]`（`getInterrupted` = `InterruptedAgentsStore.interruptedSessions`），只在有項目時才寫這個鍵（沒有 recovery 時檔案與 T0766 前相同）；resume / 略過 / 關分頁 / 新的 `session-start` 後移除。🔴 BAT 重開時不還原（D211 P-5：清單只存到 BAT 關閉），`load` 只記 `[claude-session] <n> interrupted entr(y|ies) of the previous process not restored` 並立即重寫檔案把它們丟掉（`sessions` 照常列為 pending）。
- 不經 renderer 的 `workspace:save`、不動 window registry。headless 不持久化（bat-server 重啟後兩值都是 `null`，已知限制）。
- 還原不包含 `agentStartedAt` / `blockedDetection` / tower 角色（各自的既有限制）：BAT 重開後分頁可能是 `claudeSessionId` 有值、`blockedDetection: none`、`agentStarted: null`（e2e 實測）。

## 以塔台開啟 Claude（T0644，PLAN-050 D）

- 入口：分頁縮圖列「+」選單中終端之後的第二項「以塔台開啟 Claude」（en `Open Claude as Tower`、zh-CN `以塔台打开 Claude`；i18n key `terminal.openClaudeAsTower` / `terminal.openClaudeAsTowerHint`）。Claude CLI 在該視窗不可用（registry 清單有 Claude CLI 且列為不可用）時，仍在第二項、以同一個原因停用；沒有 `onAddClaudeCliAsTower` 時不顯示。
  - 順序與標籤（T0989 / D547，取代 T0644「緊接在 Claude CLI 下方」；順序由 T0990 / D550 更正）：「終端 ▸」→「以塔台開啟 Claude」→ 其餘項目照原本相對順序（registry 清單與沒有 registry 的舊選單相同）。只有「以塔台開啟 Claude」可用時帶標籤「推薦」（`terminal.addMenuRecommended`：en `recommended` / zh-CN `推荐`，樣式沿用 `.thumbnail-add-menu-suggested`；停用時顯示原因、不帶標籤）；其他項目不再顯示「建議」（registry 的 `suggested` 是固定標籤、不代表偵測到已安裝；欄位保留，這個選單不再讀它）。遠端 profile 的新增選單（`AddProfileMenu`，`profiles.addMenuSuggested`）不變。沒有 `onAddClaudeCliAsTower` 時「終端 ▸」第一、接著其餘項目。測試 `src/components/__tests__/add-menu-tower-first-t0989.test.tsx`。
  - 實作：`ThumbnailBar` 的 prop `onAddClaudeCliAsTower`、`WorkspaceView.handleAddClaudeCliAsTower`。
- 行為：一律開 claude-cli 分頁（不看工作區預設 agent），套用工作區生效的 claude-cli 啟動參數（`getEffectiveAgentArgs`），session 名稱為 `<ws> · Tower`（`claudeSessionName({ role: 'tower' })`）。標題預設 `Claude CLI · Tower`（`setAutoTitle`，與 T0562 一致；使用者改名優先）。
- 🔴 不呼叫 `terminal:set-role`、不設定塔台角色；塔台角色仍由 CT 啟動時以 `--set-role tower` 宣告。CT 宣告後標題的結果為 `unchanged`。
- 啟動時帶入 `/control-tower`（T0944 / D421，取代 T0644「不自動輸入任何指令」）：塔台分頁每次啟動**新的** claude session，把 `/control-tower` 當成 claude 的啟動參數（位置參數 prompt），claude 一啟動就進入塔台。🔴 是啟動參數，不是啟動後打字：仍只寫一次 PTY（啟動指令），不另送字。
  - 帶：① 「以塔台開啟 Claude」新開分頁；② ⏻ 重啟塔台分頁；③ BAT 重開後還原、PTY 已不在而重新啟動 claude 的塔台分頁（三者都經 `startClaudeCliPty` 且沒有 `resume`）。
  - 不帶：④ 中斷後一鍵 resume（T0766：resume 不附 prompt，命令只有 `--resume=`）；⑤ 還原時 PTY 仍在跑（T0403，本來就不送啟動指令）；⑥ 生效的自訂參數已含 resume 類旗標（`--continue` / `-c` / `--resume` / `-r` / `--session-id` / `--from-pr` / `--teleport`、含 `r` / `c` 的短旗標群組；與 `claudeResumeArgs` 共用 `userArgsSetClaudeResume`）；⑦ 非塔台分頁（一般 Claude CLI、worktree、Worker 派工、Claude Agent 面板、codex）命令逐字不變。不加 Settings 開關（D421）。
  - 位置與引號照 helper 派工（`createAgentPromptCommandBuilder`）：最後一個參數，在自訂參數之後，經 `quoteArgForShell`（`/control-tower` 在 pwsh / cmd / posix 都不需要引號，輸出就是原字串）。helper 派工對自訂參數裡會吃後續值的 variadic 旗標（例 `--allowedTools a b`）沒有另外處理，這裡同樣不處理：自訂參數以這類旗標結尾時，claude 會把 `/control-tower` 當成該旗標的值（與 Worker 派工的 `/ct-exec T####` 相同限制）。
  - 字串固定 `/control-tower`（Claude 端的 skill 名稱，CT 以 plugin 安裝時也是同一字串，T0710）。沒裝 CT 的機器上 claude 會顯示找不到這個 skill，這是預期；不想帶就改開一般「Claude CLI」。
  - 唯一實作 `towerLaunchPrompt`（`src/lib/tower-launch-prompt.ts`，純函式）；`startClaudeCliPty` 只接線，`--name=`、BAT MCP / hooks 參數、`--resume=` 規則、標題都不變。日誌：塔台分頁每次啟動記一行 `[T0944] tower tab terminal=<id>: launch prompt added|skipped (<原因>)`（原因 `tower` / `resume` / `user-args`）。
  - Windows Git Bash（T0946 / BUG-228）：Git Bash（MSYS）執行原生程式（`claude.exe`）時，把以 `/` 開頭的參數當成 POSIX 路徑改寫成 Windows 路徑（`/control-tower` → `C:/Program Files/Git/control-tower`；加不加引號都一樣），claude 收到的不是 slash command。分頁的 shell 是 Windows 上的 MSYS shell 時，啟動指令前面多一段只對這一次命令生效的前置變數 `MSYS2_ARG_CONV_EXCL="/control-tower${MSYS2_ARG_CONV_EXCL:+;$MSYS2_ARG_CONV_EXCL}"`：只有以 `/control-tower` 開頭的參數不轉換，自訂參數等其他參數照舊轉換；shell 原本有這個變數時接在 `;` 之後保留（Git for Windows 與 MSYS2 都認得）。
    - 判斷只看分頁 spawn 用的 shell 路徑（`isWindowsMsysShell`，`src/utils/shell-quote.ts`）：Windows 路徑（`C:\…`、`\\server\…`）且檔名是 `bash` / `sh` / `zsh` / `dash` / `ash` / `git-bash`（Git Bash、MSYS2、Cygwin）才算；WSL（`…\Windows\System32ash.exe`、`Sysnative`、`WindowsApps`、`wsl.exe`）、pwsh / powershell / cmd、POSIX 路徑（macOS / Linux、遠端視窗的 server shell）、沒有目錄的名稱（`bash.exe`）都不加，命令與 T0944 逐字相同。
    - 🔴 不改 PTY env（不在 `buildPtyEnv` / `customEnv` 加 `MSYS_NO_PATHCONV` 之類）：使用者在分頁裡執行的其他指令不受影響。只對沒有 prompt 的啟動（resume、自訂參數含 resume 類旗標、非塔台分頁）不加。
    - 不用 `//control-tower`（MSYS 會轉回 `/control-tower`）：shell 已設 `MSYS_NO_PATHCONV=1`（例：從帶這個變數的環境啟動 BAT）時 claude 會收到 `//control-tower`；前置變數在那種環境與非 MSYS shell 都無害。
    - helper 派工的 `/ct-exec T####` / `/ct-done T####` 不受影響：`bat-terminal.mjs` 以 `--skill` / prompt 派工時一律在 `customEnv` 帶 `MSYS_NO_PATHCONV: '1'`（BUG-075 / T0341，`tests/bat-terminal-msys.test.mjs`），Worker 分頁整個 PTY 不做轉換；`createAgentPromptCommandBuilder` 的命令不變。raw command 模式（`bat-terminal.mjs claude "/ct-exec …"`）的命令由呼叫者自己寫，BAT 不改。
    - 唯一實作 `msysArgConvExclusionPrefix`（`src/utils/shell-quote.ts`）；塔台分頁經 `towerLaunchCommandPrefix`（`src/lib/tower-launch-prompt.ts`），`startClaudeCliPty` 在組命令時放到最前面，並記一行 `[T0946] tower tab terminal=<id>: Git Bash (MSYS) argument conversion excluded for the launch prompt`。
    - 已知限制：claude 與它的子程序（claude 的 Bash 工具）會繼承這個變數（MSYS 傳給原生程式時改寫成 Windows 路徑，例 `C:/Program Files/Git/control-tower`；有原值時為 `/control-tower;<原值>`），效果只是以該字串開頭的參數不轉換。設定裡的 shell 是沒有目錄的 `bash` / `bash.exe`（自訂路徑）時判斷不出來，照舊會被改寫。
- `launchRole`：`TerminalInstance.launchRole?: 'tower'`，隨分頁一起存檔（`workspaceStore.save()`）。還原時只接受 `'tower'`；detached 視窗收回時保留。`startClaudeCliPty` 每次從 store 讀這個欄位決定名稱，所以新建、⏻ 重啟、BAT 重開還原都是同一個名稱。沒有 `launchRole` 的分頁照 T0641 規則（`<ws> · <短 ID>`）。
- 不注入名稱的情況與 T0641 相同（上節「降級」）：自訂參數已含 `--name` / `-n` 時不注入；system claude `< 2.1.76` 或讀不到版本時不注入。
- 已知限制：
  - 名稱只在 BAT 啟動 claude 時決定。分頁內執行 `/rename`，或之後改了工作區名稱，都不會反映到已在執行的 session；要等下次 ⏻ 重啟才會用新的工作區名稱。
  - 只支援 claude-cli；claude-cli-worktree、Claude Agent（SDK）、codex 等沒有這個入口。
  - 同一個工作區開多個「以塔台開啟」分頁時名稱相同（都是 `<ws> · Tower`），ListAgents 上分不出來。
  - 使用者手動改分頁名稱不影響 session 名稱（名稱看 `launchRole`，不看標題）。
- 驗證清單：`src/stores/__tests__/workspace-store.launchRole.test.ts`、`src/lib/__tests__/tower-launch-prompt.test.ts`（T0944：帶 / 不帶的情況、三種 shell 的引號、命令組裝與接線 source guard；T0946：Git Bash 的前置變數、其他 shell 逐字不變）、`src/utils/__tests__/shell-quote-msys.test.ts`（T0946：判斷、前置變數形狀；Windows 有 Git Bash 時以真的 Git Bash 執行 node 印 argv，比對加 / 不加前置變數的結果）、`src/components/__tests__/open-claude-as-tower-menu.test.tsx`、`electron/__tests__/claude-session-name-launch.test.ts`（tower 分支 guard）；e2e `e2e/t0644-open-claude-as-tower.spec.ts`（新入口 / 既有入口 / ⏻ 重啟 / reload；截圖存 `e2e-results/t0644/`）。

## 以塔台開啟 Antigravity（PLAN-071 P4 / T0993，D558）

- 入口：「+」選單「以塔台開啟 Claude」之後的第三項「以塔台開啟 Antigravity」（en `Open Antigravity as Tower`、zh-CN `以塔台打开 Antigravity`；`terminal.openAgyAsTower` / `openAgyAsTowerHint`），🔴 不帶「推薦」（「推薦」仍只給 Claude 塔台）。registry 列出 Antigravity CLI 且不可用時以同一原因停用（同 Claude 塔台規則）；registry 與舊選單兩條分支順序相同。`ThumbnailBar` `onAddAgyCliAsTower` → `WorkspaceView.handleAddAgent('antigravity-cli', { launchRole: 'tower' })`。
- 行為：`antigravity-cli` 分頁、`launchRole: 'tower'`（持久化，⏻ / 還原沿用）、標題 `Antigravity CLI · Tower`（`setAutoTitle`）；新 session 的啟動命令最後加 `-i /control-tower`（agy 不收位置參數；自訂參數之後、`quoteArgForShell`；Git Bash 前綴同 T0946）。不帶：PTY 仍在跑、resume、自訂參數含 `--conversation` / `-r` / `--resume` / `-c` / `--continue`。🔴 不做 `--set-role`、不注入 `--name`（agy 沒有這個旗標）。
- 唯一實作 `towerLaunchPrompt({ agent: 'antigravity' })` / `agyTowerLaunchCommand`（`src/lib/tower-launch-prompt.ts`）；claude 分支逐字不變。細節見 [antigravity-cli.md](antigravity-cli.md)「P4」。

## 列出所有塔台：`terminal:list { scope: 'towers' }`（T0643，PLAN-050 C，契約 C-6）

用途：從一般分頁開的塔台在 ListAgents 上是 `<ws> · <短 ID>`，看不出角色（R2 (a)）；CT 問 BAT「這台機器上有哪些塔台、各自的 session 名稱」，再到 ListAgents 對名稱。D167：使用者同意放寬 D149，讓已宣告的塔台列出同一 BAT 內所有工作區的塔台分頁，只有識別用的 metadata。

- 誰能呼叫：只有已 `--set-role tower` 宣告的塔台（`helperQueryRole` = `tower`）；未宣告的分頁（`shell`）與 Worker → `NOT_OWNER`（`message: 'scope=towers needs a declared tower (--set-role tower)'`），與 `scope: 'workspace'` 同一條規則。server token 連線可列。唯一實作 `authorizeHelperListScope` / `isTowersScopeMember`（`electron/remote/helper-capability.ts`），handler 在 `electron/terminal-query-handlers.ts`。
- 回傳：`{ ok: true, scope: 'towers', terminals: [...] }`，同一個 BAT host（同一 RemoteServer / 主行程）上**所有工作區**中執行中、`role: tower` 的分頁，依 PTY 建立順序；呼叫者自己也列出。結束的塔台、Worker、一般分頁不列。每列：

  | 欄位 | 型別 | 說明 |
  |---|---|---|
  | `id` | string | terminal id |
  | `workspaceId` | `string \| null` | 所屬工作區（PTY 的 `workspaceId`，本機缺時取已存分頁）；不明 → `null` |
  | `workspaceName` | `string \| null` | 工作區 `alias \|\| name`（與 T0641 `cleanSessionWorkspaceName` 的來源一致，但不清理），本機取 window registry（`workspaceNameFromRegistry`）；不明 → `null`；🔴 headless 一律 `null`（已知限制） |
  | `title` | string（可省略） | 本機 window registry 已存的分頁標題（例 `Claude CLI · Tower` / `Terminal · Tower`）；headless 沒有 |
  | `claudeSessionName` | `string \| null` | 同「查詢欄位 R3」：該分頁最後一次啟動決策注入的 `--name`；手動在 shell 打 `claude` 的塔台是 `null` |
  | `state` | `working` / `idle` / `blocked` | 同 get-state 的 `state`（不含 `blockedReason` 等細節） |
  | `alive` | `true` | 只列執行中的分頁 |
  | `self` | boolean | 這一列是呼叫者自己（server token 連線一律 `false`） |

- 🔴 不回 `claudeSessionId`、`cwd`、輸出、`towerMode`、`workorder`、問題內容、`blockedReason` / `blockedDetection` / `agentStarted`；對這些分頁的 `get-state` / `read-output` / `wait` 範圍**不變**（別工作區、非自己 Worker 的塔台仍 `NOT_OWNER`）。`scope: 'mine'` / `'workspace'` 的行為與欄位不變。
- 舊 BAT（T0643 前）：`scope: 'towers'` 回 `{ ok: false, code: 'INVALID_ARGS', message: 'scope' }`，與其他未知 scope 相同 —— CT 以此判斷「BAT 不支援」，退回 `scope: 'mine'` / ListAgents 目錄名。shim 與 BAT 同一份安裝（`$BAT_HELPER_DIR/bat-mcp.mjs`），所以舊 BAT 的 shim 的 `bat_list_terminals` schema 沒有 `towers`（shim 本身不檢查 enum、照轉送，但 MCP client 可能依 schema 先擋下）；照轉送時 BAT 回 `INVALID_ARGS`，tool error 文字為 `INVALID_ARGS: scope`。
- MCP：`bat_list_terminals` 的 `scope` enum 加 `towers`，仍 `readOnlyHint: true`；文字摘要 `<id> (self, workspace="<名稱>", session="<名稱>", <state>)`。helper `bat-terminal.mjs` 沒有 list 參數，不變。
- 稽核：`[helper-query] channel=terminal:list caller=<id> target=scope=towers → ok count=<n>`（失敗 `→ NOT_OWNER (…)`），`bat-scripts.log` 的 `helper-query` 事件同欄位；不記名稱、工作區或其他內容。
- 已知限制：headless 沒有工作區名稱（`workspaceName: null`）；一個 BAT host 只看得到自己的塔台（另一台機器 / 另一個 BAT 實例 / 遠端 headless 的塔台要各自查）；BAT 重開、Terminal Server 存活時，同一個 PTY 程序接回的塔台會還原宣告、照常列出（T0949 / BUG-230；renderer 就緒後重送，T1025 / BUG-254，見 [tower-tab-title.md](tower-tab-title.md)「接回後還原宣告」）；⏻ 重啟、recovery 重建、新 PTY 要重新 `--set-role tower` 才會被列出。
- 驗證：`electron/__tests__/terminal-list-towers.test.ts`、`electron/remote/__tests__/headless-terminal-query-e2e.test.ts`（T0643 段）、`scripts/__tests__/bat-mcp.test.mjs`（T0643 段）；e2e `e2e/t0643-list-towers.spec.ts`（隔離實例、不耗 token；需先 `npx vite build`）。

## 日誌

- T0642：`[agent-start] terminal=<id> → started (hook session-start) session=<前 8 碼>`（第一次）/ `[agent-start] terminal=<id> session=<前 8 碼> (hook session-start)`（之後換了 sessionId）/ `… session=<前 8 碼> (restored)`；`[claude-session] loaded N entries from claude-sessions.json …` / `kept restored: terminal=<id> name session=<前 8 碼> (<原因>)` / `dropped restored: …` / 寫檔失敗 warn。`bat-scripts.log` 的 `report-hook`（hook 端與主行程鏡像）多 `session: <前 8 碼>`。🔴 任何日誌都不記完整 sessionId。
- `[bat-mcp] tab|dispatch agent=claude-cli terminal=<id> → injected: <args> …; hooks=…; name=yes` / `name=no (<reason>)`（claude 行才有 `name=`）。args 會含 `--name=<名稱>`（名稱是工作區名稱 + 角色 / 工單 / 短 ID，非機敏；不記其他資料）。
- `[claude-version] path=<…> version=<x.y.z|unknown> (cached|probed) → name=yes|no (<reason>)`（只在 system runtime 檢查時）；runtime 解析失敗 `path=- version=unknown (runtime: <訊息>) → name=no (version-unknown)`。

## 編碼實測（T0640 風險 1，T0641 e2e，2026-10-18）

`e2e/t0641-claude-session-name.spec.ts` 第 4 段：取 BAT 為各 shell family 實際組出的 `--name=` 字詞，打進該 shell 的分頁，前面接一支把 argv 寫成 UTF-8 JSON 的 node 腳本（名稱 `測試工作區 Bob's · Worker · T0641`，含 U+00B7、中文、撇號）：

| shell | BAT 打進去的字詞 | node 收到的 argv | 結果 |
|---|---|---|---|
| pwsh 7（預設 shell） | `'--name=測試工作區 Bob''s · Worker · T0641'` | `--name=測試工作區 Bob's · Worker · T0641` | ✅ 不變 |
| cmd（code page **950**，本機 `chcp` 實測） | `"--name=測試工作區 Bob's · Worker · T0641"` | 同上 | ✅ 不變 |
| Git Bash（`--login -i`） | `'--name=測試工作區 Bob'\''s · Worker · T0641'` | 同上 | ✅ 不變 |

⇒ 三種 shell 都保持原樣，**維持 ` · `（U+00B7）分隔字元與中文工作區名稱**，不改 ASCII 規則。另以 node-pty 經 pwsh 啟動內嵌 claude 2.1.300（同一字詞、不送 prompt）：`~/.claude/sessions/<pid>.json` 的 `name` 與 ListAgents 都是 `測試工作區 Bob's · Worker · T0641`（`nameSource: user`），結束後無殘留、未產生 transcript、模型呼叫 0 次。

## 已知限制

- system runtime 的使用者若 claude 版本 `< 2.1.76` 或讀不到版本，所有 claude-cli 分頁都沒有名稱（ListAgents 回到目錄名）。
- ~~CT 面板的「執行工單 / 補結案」按鈕是 raw command，沒有名稱~~ → T1007（U-105：B）起面板派工由主機以 helper 派工同一個 builder 組命令（`terminal:panel-dispatch`），名稱同 Worker：`<ws> · Worker · <T####>`（`<ws>` = renderer 送的工作區 `alias || name`）；BAT MCP / hooks 也一樣。舊 bat-server（沒有該 handler）仍是 raw command、沒有名稱。
- headless 派工沒有工作區名稱（`BAT · Worker · T####`）。
- 名稱只在啟動時決定：工作區改名、使用者 `/rename`、自訂參數之後加 `--resume` 都不會回寫 BAT 的紀錄；`--resume` / `--continue` 時 BAT 的 `--name` 會覆寫 transcript 裡的舊名稱（T0640 Q1-3）。
- 同一工作區的同名（兩個工作區同名、或 T0644 的兩個 Tower）在 ListAgents 只靠 `[ref]` 區分；`scope: 'towers'`（T0643）以 terminal id / `workspaceId` 區分，但對到 ListAgents 仍只能靠名稱。
- `scope: 'towers'` 在 headless 沒有工作區名稱（`workspaceName: null`）。
- 名稱紀錄與 sessionId 在 Electron 由 `claude-sessions.json` 跨 BAT 重開保留（T0642）；headless 不保留。
- `claudeSessionId` 只在 BAT 注入 hooks 的 claude-cli 分頁有值；手動在 shell 打 `claude`、hooks 被關閉、system claude 不跑 hook 時都是 `null`。claude 結束後回到 shell 的分頁仍回傳最後的 sessionId（沒有注入 `SessionEnd`）。

## 驗證清單

- 單元：`src/lib/__tests__/claude-session-name.test.ts`（三種角色、帶前綴工單與 `WORKORDER_ID_PATTERN` 一致、清理、60 / 200 截斷與 surrogate pair、`BAT`、`normalizeClaudeSessionName`）；`electron/__tests__/claude-version-check.test.ts`（embedded 不 probe、`execFile` 參數 / timeout、`2.1.75` / `2.1.76` 邊界、unknown 各情況、runtime 解析失敗、快取與 mtime）；`electron/__tests__/claude-session-name-launch.test.ts`（引號、順序、不受 `batMcpEnabled` / endpoint 影響、`user-args` 正反例、各 reason、codex 無欄位、紀錄與日誌、handler 第 5 參數與只在需要時問版本、派工 Worker 名稱 / `BAT` / prompt 派工、source guard、紀錄上限）；既有 `bat-mcp-launch.test.ts` / `blocked-hooks-launch.test.ts` 已更新 `nameReason` / `name=` 日誌。
- e2e：`e2e/t0641-claude-session-name.spec.ts`（隔離實例，claude 一律帶工作區自訂參數 `--version`，不開 TUI、不耗 token；需先 `npx vite build`）：還原的 claude-cli 分頁、helper 派工的 claude Worker、使用者 `--name` / codex、pwsh / cmd / Git Bash 編碼。
- T0642：`electron/__tests__/claude-session-query.test.ts`（UUID 樣式；tracker 第一次 / `/clear` 取代 / 不改 `agentStartedAt` / 日誌只有前 8 碼 / `onSessionChange` / `restoreSessionId` / 清除；PtyManager 需執行中、結束紀錄保留、restart 清除、restore；report-hook 合格記錄、不合格與其他 event 忽略不報錯、T0600 BAT 相容；三個查詢的注入 / 未注入 / codex / exited、範圍不變、`wait` 不加欄位；存檔格式、無權杖、損毀檔、無效項目、兩個 BAT 行程間的還原 / 丟棄 / 新值優先 / 結束移除、內容沒變不重寫；main.ts / headless source guard）、`electron/__tests__/terminal-blocked-state.test.ts`（真 RemoteServer + 真 `bat-hook.mjs`：帶 UUID、exit 0 無 stdout、`bat-scripts.log` 只有前 8 碼、`/clear` 取代、非 UUID 不送、T0600 / 更舊 BAT 仍 exit 0）、`scripts/__tests__/bat-hook.test.mjs`、`scripts/__tests__/bat-mcp.test.mjs`；既有 `terminal-query-handlers` / `codex-osc-state` / `tower-questions` 的完整回傳形狀補兩欄。e2e `e2e/t0642-claude-session-query.spec.ts`（隔離實例、不耗 token：塔台 MCP `bat_whoami` / `bat_get_state` / `bat_list_terminals` 拿到名稱與 sessionId、`/clear` 換 id、`claude-sessions.json`、日誌只有前 8 碼、保留 Terminal Server 重開 BAT 後還原；需先 `npx vite build`）。
- T0644 / T0643：見上方兩節的驗證清單。
- 改名稱格式時同步：本檔、CLAUDE.md 節、`claude-session-name.test.ts`；改注入條件時同步 `bat-mcp-shim.md` 的注入節。
