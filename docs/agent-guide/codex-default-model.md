# Codex 預設模型（T1060 / T1061，T1059 W1 / W2，D708）

Settings › 預設模型 之後的「Codex 預設模型」（`AppSettings.codexDefaultModel`）。填值後，codex-cli 分頁與 codex 派工以 `codex -m <model>` 啟動（T1060），Codex 面板（Codex Agent SDK）的新對話以它開始（T1061，見〈Codex 面板（T1061）〉）；留空時一切照舊。設計依據：T1059 回報區〈2〉〈3〉〈4〉；決策 D708（T1059 決策 1～5 全採 A）。

## 必守規則

- 🔴 **留空 = 現況逐字不變**：設定為空（或沒有這個鍵、或值無效）時，所有 codex 命令字串與 T1060 前完全相同；codex-cli 分頁與派工跟 Codex 自己的 `config.toml`，Codex 面板仍是 `gpt-5.5`。
- 🔴 **自訂參數優先**：Agent 啟動參數（全域或工作區，PLAN-040）已指定模型時不加 `-m`。
- 🔴 **resume 不帶**：codex `resume`（被中斷分頁的恢復 `resumeCodexCliTab`、main `terminal:resume-interrupted-agent`）不加 `-m`，續接的 session 保留自己的模型（使用者中途 `/model` 換過的也不會被拉回）。
- 🔴 唯一實作 `codexModelLaunchArg`（`src/lib/codex-model-args.ts`，不 import electron / DOM）；只有兩個呼叫點：renderer `withBatMcpLaunchArgs`（`src/lib/bat-mcp-launch.ts`）內部與 `createAgentPromptCommandBuilder`（`electron/terminal-command-handlers.ts`）內部。不在 consumer 內聯、不改 `buildBatMcpLaunchArgs` / proxied channel `agent:bat-mcp-launch-args`。
- 只做全域一層（決策 2 A），不進 `src/lib/agent-launch-settings.ts`；工作區要不同的模型，用工作區「Agent 啟動參數」寫 `-m`（自訂參數優先，所以會蓋過全域設定）。

## 設定與驗證

| 項目 | 規則 |
|---|---|
| 鍵 | `AppSettings.codexDefaultModel?: string`（`src/types/index.ts`）；Claude 的 `defaultModel` 不動、不共用 |
| store | `settingsStore.setCodexDefaultModel(model): boolean`：trim；空 → `undefined`；無效 → 回 `false`、不存 |
| 檢查 | `normalizeCodexModelSetting`：trim 後 `/^[A-Za-z0-9][A-Za-z0-9._:-]*$/` 且 ≤ 128 字；🔴 不小寫化、不做 allow-list（決策 4 A）。`:` 收（本機 provider 的 tag，例 `gpt-oss:20b`），`/` 不收（Git Bash 可能當成路徑） |
| UI | `CodexDefaultModelField`（`src/components/SettingsPanel.tsx`，「預設 effort」之後）；無效時輸入框保留文字、顯示 `settings.codexDefaultModelInvalid`（`role="alert"`）、不存；提示文字寫留空 / 填寫（面板新對話、CLI 分頁、派工；續接與恢復沿用原模型）/ 自訂參數優先（只對 CLI 分頁與派工）三件事（T1061 補上面板）。字串 `settings.codexDefaultModel*` 三語 |
| 遠端 | 遠端視窗的 `settings:load` 是 proxied，分頁讀到的是遠端主機的設定；headless 派工讀 `<dataDir>/settings.json`，`readHeadlessTerminalSettings`（`electron/remote/headless-entry.ts`）把 `codexDefaultModel` 原樣帶過，值由 `codexModelLaunchArg` 檢查（T1060 Q-1：A） |

## 命令位置

```
分頁：codex [elevated -c] <BAT MCP -c 或 --no-daemon> -m <model> <自訂參數>
派工：codex <BAT MCP -c> -m <model> -c check_for_update_on_startup=false [-c projects 信任] <自訂參數> <prompt>
```

- renderer：`withBatMcpLaunchArgs(baseCommand, agentId, shell, extraArgs, terminalId?, sessionName?, opts?)` 在 `agentId === 'codex-cli'` 時於 BAT MCP 參數之後接 `-m`；MCP 參數取得失敗（舊 bat-server、例外）或 host 決定不注入時**仍**接（模型是這個視窗的設定，與 host 無關）。新開 / 還原 / 新增預設分頁 / ⏻ 重啟都經它；只有 `resumeCodexCliTab` 傳 `opts = { resume: true }`。送給 host 的 MCP 請求不變。
- 主行程：`createAgentPromptCommandBuilder` 在 `withBatMcpArgs` 之後、`check_for_update_on_startup` 之前接一次（helper 派工、面板「▶ 執行」`terminal:panel-dispatch`、worktree 派工以最終 cwd 重組的 `codexCommandForCwd` 都包含它）；resume build 傳 `{ resume: true }` → 不接。`codexWritesOsc(launchBase)` 照舊拿沒有 BAT 參數的命令判斷版本。
- 用 `-m <model>`，不用 `-c model=…`：沒有 TOML 引號，Windows PowerShell 5.1 剝雙引號的問題（BUG-256 / T1037）不存在。值經 `quoteArgForShell`；通過檢查的 id 在 posix / pwsh（含 5.1）/ cmd 都不需要引號。
- 不加的路徑：raw command 模式（`terminal:create-with-command`，本來就不加任何 BAT 參數）、`agentAutoCommand` 的 `preset.command` fallback（IPC 失敗時的錯誤路徑）。Claude / agy / gemini 不受影響。

## Codex 面板（T1061）

| 情況 | 面板的模型 |
|---|---|
| 新 session（分頁沒有 `sdkSessionId`，走 `startSession`） | 分頁存的 `model` → 設定（`normalizeCodexModelSetting` 為 `valid`）→ `BAT_DEFAULT_CODEX_MODEL`（`gpt-5.5`） |
| 續接（分頁有 `sdkSessionId`，走 `resumeSession`） | 照舊：`resumeSession` 收分頁存的 `model`（沒有就不帶，主行程沿用 session 的模型）；UI 初值是存的 `model` 或 `gpt-5.5`，🔴 不套設定（D708 決策 3） |

- 🔴 唯一實作 `codexPanelModel(savedModel, setting, { resume })`（`src/lib/codex-model-args.ts`）；`CodexAgentPanel.tsx` 恰好呼叫兩次：`currentModel` 的初值與 mount effect 送給 `startSession` 的 `model`（同一個函式，畫面與實際 session 不會分岔）。設定留空時新 session 仍是 `gpt-5.5`（以前面板送空字串、由主行程補 `gpt-5.5`；現在面板直接送 `gpt-5.5`，主行程結果相同）。
- 🔴 `'gpt-5.5'` 預設值只有一個常數 `BAT_DEFAULT_CODEX_MODEL`（`src/lib/codex-model-args.ts`）；主行程 `DEFAULT_CODEX_MODEL`（`electron/codex-agent-manager.ts`）= 這個常數，`options.model || DEFAULT_CODEX_MODEL` 的 fallback 保留。內建模型清單 `CODEX_MODELS` 裡 `gpt-5.5` 那一筆是清單項目、不是預設值，維持字面值。
- 設定只在面板 mount 時讀一次：已開著的面板不換模型；面板內換模型照舊走 `handleModelSelect`。
- effort：新 session 的 effort 照舊（分頁 `agentParams.effortLevel` → 全域 `defaultEffort` → `high`）送給 `startSession`；模型清單預取（`getSupportedModels`）完成後，`codexPanelStartEffort` 以 `codexEffortForModel`（T0373，T1061 從面板移到 `codex-model-args.ts`）判斷一次：模型不支援目前 effort → 改成模型的 `defaultEffort`（或最接近 `medium` 的支援值）、存進分頁 `agentParams`、等 `startSession` 的 IPC 完成後 `setEffort`（主行程會加一則「Codex reasoning effort updated to …」系統訊息）。支援、模型沒列 effort、使用者在清單到之前已換模型（`autoCorrectCodexEffort` 已處理）、續接 → 不動。設定留空（`gpt-5.5`）＋ `high` → 零變化。
- 🔴 校正**不看**分頁有沒有存 effort（T1061 Q-1，塔台裁示 A）：T1059〈2-6〉「新 session 且沒有分頁存的 effort」的前提不成立——`workspaceStore.addTerminal` 一律寫入 `normalizeAgentParams(agentPreset)`，codex-agent 的 `effortLevel` 定義預設是 `high`（`src/types/agent-profiles.ts`），新分頁一開始就「存了」`high`，與使用者自選無法區分（面板初值因此幾乎不會走到全域 `defaultEffort`）。只在模型不支援時才改，與換模型時的 `autoCorrectCodexEffort` 一致。
- 不做 Codex 獨立的 effort 設定（決策 5 A）。

## 自訂參數已指定模型（`userArgsSetCodexModel`）

| 自訂參數 | 決定 |
|---|---|
| `-m` / `--model`（含 `--model=x`、`-mx` 黏寫） | `skipped(user-model-arg)` |
| `-c` / `--config` 設 `model=`（`-c model=x`、`-c 'model="x"'`、`--config=model=x`） | `skipped(user-model-arg)`；🔴 不誤中 `model_reasoning_effort=`、`model_provider=` 等（`model` 後面緊接 `\s*=` 才算） |
| `-p` / `--profile`（profile 可以自帶 model，`-m` 會蓋掉它） | `skipped(user-profile-arg)` |
| `--oss`（本機 provider 的預設模型不同） | `skipped(user-oss-arg)` |

判斷只看 BAT 拿到的那一串自訂參數（比照 `userArgsSetCodexUpdateCheck` / `userArgsSetCodexProjects`）。

## 日誌

一行 `[agent-command] codex model <tab|dispatch> decision=<decision>[ model=<id>]`：`tab` 由 renderer `window.electronAPI.debug.log` 寫，`dispatch` 由 builder 的 `deps.logger.log` 寫（測試 deps 沒有 `log` 時不寫）。`decision` = `setting` / `none` / `skipped(invalid)` / `skipped(resume)` / `skipped(user-model-arg)` / `skipped(user-profile-arg)` / `skipped(user-oss-arg)`。模型 id 不是機密，照原樣記；不記自訂參數。

## codex 共用 daemon 與 `-m`

- BAT 這邊的 `--no-daemon` 決策（`codexNoDaemonDecision` / `codexArgsRuleOutNoDaemon`）不看 `-m`，不用改。
- 查證（T1060，唯讀）：openai/codex `codex-rs/tui/src/daemon_startup.rs`（main，最後修改 commit `c3bef1e9ccd418f58ffd60064f67b0c378784818`，2026-12-03）的 `exclusion` 依序看 `--no-daemon`、`--oss`＋OSS endpoint env、workload identity、`CODEX_EXEC_SERVER_URL`、`--profile`，再交給 `config_exclusion`；`config_exclusion` 只看 `-c` 的 override（`cli_kv_overrides`：除了 `features.*`、`tui.fullscreen_transcript`、`suppress_unstable_features_warning` 的布林值以外都排除 daemon）、自訂 loader、`--strict-config`、`--dangerously-bypass-hook-trust`。**`-m` 不在 `cli_kv_overrides` 裡，也不在 `exclusion` 的判斷中 ⇒ `-m` 不會讓 codex 改走 embedded。**
- 實際影響：BAT MCP 有注入的分頁與派工本來就因 `-c mcp_servers.bat.*` 走 embedded；沒有注入的手動分頁在 codex `>= 0.156.0` 由 BAT 加 `--no-daemon`。剩下的情況（codex 太舊或版本探測失敗、而且沒有 MCP 參數）會連到共用 daemon，此時 `-m` 對該分頁的 thread 是否生效**未實測**（列在已知限制）。

## 已知限制

- Codex 面板只有新對話採用設定（T1061）；續接的面板對話維持原模型，已開著的面板不因改設定而換模型。面板不讀 Agent 啟動參數（自訂參數優先只適用 CLI 分頁與派工）。
- 面板 effort 校正那次 `setEffort` 會在新對話開頭留一則系統訊息「Codex reasoning effort updated to …」（與面板手動換 effort 相同）。
- `agentAutoCommand` 的 `preset.command` fallback（IPC 失敗）與 raw command 模式不加 `-m`。
- 連到共用 daemon 的 codex 分頁（見上節）上 `-m` 是否生效未實測。
- 設定不會改變已經在跑的分頁；⏻ 重啟或新開才套用。

## 驗證

- 單元：`src/lib/__tests__/codex-model-args.test.ts`（檢查、自訂參數判斷、三種 shell 引號）、`src/lib/__tests__/bat-mcp-launch-codex-model.test.ts`（renderer 包裝：空設定逐字不變、MCP 取得失敗仍接、resume 不接、其他 agent 不接）、`electron/__tests__/codex-default-model.test.ts`（派工：空 / 無效設定 × 8 種 build × 有無 MCP 逐字不變、參數順序、worktree 重組、resume、自訂參數、headless 讀設定、source guard）、`src/components/__tests__/settings-codex-default-model.test.tsx`（Settings 欄位存檔 / 無效不存 / 三語）。
- 單元（T1061）：`src/lib/__tests__/codex-panel-model.test.ts`（`codexPanelModel` 空 / 無效 / 有值 / 存的優先 / 續接；`codexPanelStartEffort`；`codexEffortForModel`；三語提示提到面板；source guard：主行程 `DEFAULT_CODEX_MODEL = BAT_DEFAULT_CODEX_MODEL`、面板沒有 `'gpt-5.5'` 字面值、`codexPanelModel(` 恰 2 次）、`src/components/__tests__/codex-panel-default-model.test.tsx`（真面板：`startSession` 的 `model`、模型按鈕、續接的 `resumeSession` 參數、effort 校正一次且在 start IPC 之後、存的 effort 不支援也校正、空設定＋`high` 零變化、續接不校正）。
- Source guard：`codexModelLaunchArg(` 在 `src/lib/bat-mcp-launch.ts` 恰 1 次、在 `electron/terminal-command-handlers.ts` 恰 1 次且在 `createAgentPromptCommandBuilder` 內、在 `check_for_update_on_startup` 之前；`WorkspaceView.tsx` 只有 `resumeCodexCliTab` 帶 `{ resume: true }`。`bat-mcp-launch.test.ts` 既有的 5 / 4 / 1 計數不變。
- 實機（待驗收）：設非預設模型 → 開 codex-cli 分頁（狀態列看模型）、⏻ 重啟、派一張 codex Worker（`--wait-started` 仍 `started`）；清空設定後再開一次，確認回到 config 的模型。
- 實機（待驗收，T1061）：Codex 面板新開兩次（設定空 → `gpt-5.5`；有值 → 該模型，送一則訊息確認回覆正常）；還原一個已有對話的舊面板分頁（重開 BAT），確認模型不變；設定填只支援較低 effort 的模型時，新面板的 effort 選單變成模型支援的值。
