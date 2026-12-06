---
schema_version: 1
schema_kind: workorder
id: T1059
title: "研究／設計：Codex 獨立的預設模型設定（外部 PR #30 的想法），面板、CLI 分頁、resume、helper 派工一致套用，提出設計與拆單"
type: research
status: DONE
repo: better-agent-terminal
project: maintenance
priority: P3
sizing: M
created_at: "2026-12-06T21:05:41+08:00"
started_at: "2026-12-06T21:08:06+08:00"
updated_at: "2026-12-06T21:12:56+08:00"
completed_at: "2026-12-06T21:12:56+08:00"
session_ids:
  - "f0196214-fd6c-421f-8670-f866f51d4ded"
depends_on: []
related:
  - "研究 T1052〈PR #30〉；D701 / D705（U-135：C）"
  - "外部 PR `gowerlin/better-agent-terminal#30`（只當參考；T1052：照收會讓 `bat-mcp-launch.test.ts` source guard 失敗、合法 Claude 模型 id 被靜默丟掉）"
  - "CLAUDE.md「BAT MCP shim」（啟動路徑一律經 `withBatMcpLaunchArgs` / `createAgentPromptCommandBuilder`、source guard 計數）、「工作區層級 Agent / 啟動參數」（`getEffectiveAgentArgs`）、「Claude Agent SDK / CLI」（模型清單、計價）、「Worker 啟動確認」（codex 派工參數）"
affects_files:
  - _ct-workorders/T1059-research-codex-default-model-design.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀研究：只能寫本工單檔（`git commit --only _ct-workorders/T1059-research-codex-default-model-design.md`）。不改產品程式、不改 `_ct-workorders/_*` 檔。不切分支、不 push。並行中：T1053～T1055、T1058（各自 worktree）。"
  - "🔴 外部 PR #30 只當參考（D701）：只讀 diff（`gh pr diff 30 -R gowerlin/better-agent-terminal`），不在 PR 上做任何對外動作；不寫外部作者帳號（D176）。"
  - "🔴 不執行 PR 的程式碼；可以在 `main` 跑既有測試、在本機讀 `codex --help` / codex config 的結構（只讀，不改使用者的 `~/.codex/config.toml`，不貼其中內容）。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1059 — 研究／設計：Codex 獨立預設模型設定

## 研究目標

外部 PR #30 想避免 Claude 的預設模型被送到 Codex，並讓 Codex CLI 分頁能指定模型。T1052 判定前提不成立（Codex 面板本來就沒有沿用 Claude 預設模型），PR 的作法也有回歸。使用者仍想要「Codex 有獨立的預設模型設定」（U-135：C，D705）。本單只做設計，不寫產品程式。

要回答：

1. **現況盤點**：Codex 的模型目前從哪裡來（Codex 面板 `CodexAgentPanel.tsx`、主行程 `DEFAULT_CODEX_MODEL`、`codexEffortForModel`、codex-cli 分頁的啟動命令、⏻ 重啟、`resumeCodexCliTab`、`codex resume`（T0767）、helper 派工 `createAgentPromptCommandBuilder`、面板「▶ 執行」、工作區 / 全域 Agent 啟動參數）；各路徑使用者現在怎麼指定模型。
2. **設計**：新增 Settings「Codex 預設模型」（全域；要不要工作區層級，比照 PLAN-040 的查找順序）；空值的意思（建議：沿用 Codex 自己的 config 預設，或維持 `gpt-5.5`——列出兩者對既有使用者的影響，推薦一個）；各路徑如何一致套用；自訂參數已含 `--model` / `-m` / `-c model=…` 時不加；resume 是否帶模型；模型 id 的驗證（只擋明顯不合法的字元，比照 `--model` 參數白名單 `/^[a-z0-9][a-z0-9._-]*$/i`，不做 allow-list、不小寫化）；Claude 的 `defaultModel` 不受影響。
3. **不變式與守門**：啟動路徑維持經 `withBatMcpLaunchArgs` / `createAgentPromptCommandBuilder`，`bat-mcp-launch.test.ts` source guard 計數若要改要怎麼改；codex 共用 daemon（T0648）、`--no-daemon`、`check_for_update_on_startup`、`projects` 信任（T1038）等既有派工參數的順序與互動；Codex 面板的 effort 選項。
4. **推薦與拆單**：每張實作單的範圍、`affects_files`、驗收（`npm run typecheck` = 0、`npm run typecheck:electron` = 0、相關測試、實機）、是否 worktree；需要使用者決定的點列成〈待塔台決策〉。

## 調查範圍

- BAT 原始碼與 docs（只讀）、PR #30 diff（唯讀）、本機 `codex --help`（只讀）。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE（研究結論可決策；本單沒有需要塔台即時答覆的阻塞問題，設計決策點列在〈給使用者的設計決策點〉）
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename(REPO_ROOT)` `better-agent-terminal`；C-1 工單在 `REPO_ROOT` 下；C-3 不適用（`affects_files` 只有本工單）；C-2 無 `branch` 欄位。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。非 worktree（`CT_HOME` 未設）。
- **模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`
- **session_id**：f0196214-fd6c-421f-8670-f866f51d4ded

### 結論摘要

1. **現況**：Codex 有三套互不相通的模型來源 —— Codex 面板寫死 `gpt-5.5`（renderer 與主行程各一份）、codex-cli 分頁與 helper／面板派工完全不帶模型（= Codex 自己的 `config.toml`）、使用者唯一能統一指定的方式是在 Agent 自訂參數裡寫 `-m <id>`（只影響 CLI 分頁與派工，面板不吃）。Claude 的 `defaultModel` 沒有漏到任何 Codex 路徑（同 T1052）。
2. **推薦設計**：新增全域 Settings `codexDefaultModel`（獨立鍵，Claude `defaultModel` 不動）。**留空 = 今天的行為逐字不變**（面板 `gpt-5.5`、CLI／派工跟 Codex config）；填值 = 面板新 session、codex-cli 分頁（新開／還原／⏻）、helper 派工與面板「▶ 執行」一律用它。注入方式：一個純函式 `codexModelLaunchArg`（新檔 `src/lib/codex-model-args.ts`），接在 renderer `withBatMcpLaunchArgs` 內部與 `createAgentPromptCommandBuilder` 內各一處 —— **`bat-mcp-launch.test.ts` 的 5／4／1 計數不用改**，只加一條新的 source guard。
3. **拆單**：2 張實作單（W1 設定＋CLI／派工、W2 面板），皆建議 worktree，W2 依賴 W1；W1 與 T1056／T1057 同改 `SettingsPanel.tsx` / `settings-store.ts` / `src/types/index.ts` / `src/locales/` / `CLAUDE.md`，合併順序排在它們之後。

### 1. 現況盤點（各路徑的模型從哪裡來）

| 路徑 | 唯一實作／位置 | 現在的模型 | 使用者現在怎麼指定 |
|---|---|---|---|
| Codex 面板新 session（UI 初值） | `CodexAgentPanel.tsx:188-189` `t?.model \|\| 'gpt-5.5'`（註解寫「mirrors DEFAULT_CODEX_MODEL」，是**第二份字面值**） | 分頁存的 `model`，否則 `gpt-5.5` | 面板模型選單／`/model`（per tab，存進 `terminal.model`） |
| Codex 面板新 session（送主行程） | `CodexAgentPanel.tsx:1121-1123` `savedModel \|\| ''` → `startSession({ model })` → `codex-agent-manager.ts:812` `options.model \|\| DEFAULT_CODEX_MODEL`（`:181`，`'gpt-5.5'`）→ `threadOpts.model`（`:920`） | 同上；主行程補 `gpt-5.5` | 同上 |
| Codex 面板自動續接（`sdkSessionId` 存在） | `CodexAgentPanel.tsx:1135` `resumeSession(…, savedModel, …)` → `codex-agent-manager.ts:1474` → `startSession` 同一條 → `resumeThread(id, { model })`；之後 `syncModelFromSessionLog`（`:352`）以 rollout 記錄的模型覆寫 | 存的 `model`；沒有存時**強制 `gpt-5.5`**，再被 session log 校正 | 同上 |
| Codex 面板換模型 | `handleModelSelect`（`:1333`）→ `claude.setModel` → 主行程 `setModel`（`:1508`）重建 thread；`autoCorrectCodexEffort` 以 `codexEffortForModel`（`:132`）把不支援的 effort 換掉 | — | 選單 |
| Codex 面板 effort | `CodexAgentPanel.tsx:203-209`：分頁 `agentParams.effortLevel` → **全域 `defaultEffort`（與 Claude 共用）** → `high`；初值**不**經 `codexEffortForModel` 校正（只在換模型時校正） | — | 面板 effort 選單、Settings 的 Claude「預設 effort」 |
| codex-cli 分頁：還原 / 新增預設分頁 / 「+」新增 / ⏻ 重啟 | `WorkspaceView.tsx:553 / 608 / 1031 / 1163`：`buildLaunchCommand(preset, undefined, extraArgs)` → `withBatMcpLaunchArgs` → `+ extraArgs`。`buildLaunchCommand` 的 codex 分支只有 elevated daemon `-c`；`launchOptions`（approval / sandbox）**從 renderer 永遠傳 `undefined`** | 不帶 → Codex `config.toml` 的 `model`（沒有就是 Codex 內建預設） | 工作區／全域「Agent 啟動參數」寫 `-m <id>` 或 `-c model=…`（`getEffectiveAgentArgs`，PLAN-040） |
| codex-cli 被中斷分頁的恢復（T0767） | `WorkspaceView.tsx:875` `resumeCodexCliTab`：`buildLaunchCommand('codex-cli')` → `withBatMcpLaunchArgs` → `codexResumeCommand`（`src/lib/codex-resume-args.ts`，`resume` 在 BAT 參數之後、自訂參數之前） | 不帶（codex 自己決定續接 session 的模型） | 同上（自訂參數） |
| helper 派工（`bat-terminal.mjs`）／面板「▶ 執行」（T1007 `terminal:panel-dispatch`）／main `terminal:resume-interrupted-agent` | `createAgentPromptCommandBuilder`（`electron/terminal-command-handlers.ts:1361`）：`codex <BAT MCP -c> -c check_for_update_on_startup=false -c 'projects={…}' <custom args> <prompt>`（`buildCodexPromptCommand`，`src/lib/codex-dispatch-trust.ts`）；resume 走 `codexResumeArgs` | 不帶 → 落點主機的 Codex config | 落點工作區／該主機 Settings 的自訂參數（`resolveEffectiveAgentArgs`）；`readSettings()` 的型別 `AgentCommandSettings` 目前只有 `defaultAgent` / `agentCustomArgs` |
| Claude 相關 | `settingsStore.defaultModel`（Settings › 預設模型，`SettingsPanel.tsx:597`）只給 Claude 面板；Codex 面板 `isCodexSession` 分支不讀它 | — | — |

補充事實：

- 本機 `codex --help`（codex-cli 0.174.0，`%LOCALAPPDATA%` 的系統安裝）與 `codex resume --help` 都有 `-m, --model <MODEL>`，`-c model="o3"` 是官方範例；另有 `-p, --profile`（profile 可以自帶 model）與 `--oss`（本機 provider）。repo `node_modules/@openai/codex` 是 0.166.0（主 checkout，可能未跟上 CLAUDE.md 記載的 0.172.0；不影響結論）。
- 本機使用者的 `~/.codex/config.toml` **有**頂層 `model` 與 `model_reasoning_effort` 鍵（只讀鍵名，未讀值）。⇒ 這台機器上，**面板（強制 `gpt-5.5`）與 CLI 分頁（跟 config 的 `model`）現在可能就用不同的模型**——這是「留空的意思」決策的關鍵事實（見決策 1）。
- 「Claude 預設模型被送到 Codex」在 main 上不成立（T1052 已判定）；PR #30 的 `normalizeCodexModelId` allow-list 會把合法 id（含大寫、`gpt-oss:20b` 一類本機 tag）丟掉或改寫，不採用。
- 現行 `electron/__tests__/bat-mcp-launch.test.ts` 在 main 跑：19 / 19 PASS（source guard：`buildLaunchCommand(` 5、包 `withBatMcpLaunchArgs` 4、codex resume 1）。

### 2. 設計

#### 2-1 設定

- 新鍵 `AppSettings.codexDefaultModel?: string`（`src/types/index.ts`），store `settingsStore.setCodexDefaultModel(model)`（空字串 → `undefined`，比照 `setDefaultModel`）。🔴 Claude `defaultModel` 不改、不共用、不做跨供應商判斷（兩個鍵各自獨立，就沒有「Claude 模型送到 Codex」的問題）。
- Settings UI：放在現有「預設模型」「預設 effort」之後，標籤「Codex 預設模型」，文字輸入＋ placeholder `gpt-5.5`；提示文字寫清楚三件事：「留空：Codex 面板用 gpt-5.5，Codex CLI 分頁與派工使用 Codex 自己的設定（config.toml）」「填寫後：面板新對話、CLI 分頁、派工都用這個模型」「自訂參數已指定模型時以自訂參數為準」。i18n 三語。
- **層級：只做全域**（推薦，見決策 2）。工作區層級的需求今天已能以工作區「Agent 啟動參數」的 `-m` 滿足 CLI／派工；面板則是逐分頁選單。日後要加，比照 PLAN-040 放進 `src/lib/agent-launch-settings.ts`（工作區有 key → 取代全域）。
- 遠端視窗：`settings:load` 是 proxied（`electron/remote/headless-handlers.ts:65`），遠端視窗讀到的就是遠端主機的 `settings.json`，與 headless 派工讀 `<dataDir>/settings.json` 一致，不需要特別處理。

#### 2-2 空值的意思（兩案比較，推薦 A）

| | A：留空 = 現況（推薦） | B：留空 = 一律跟 Codex config |
|---|---|---|
| 面板新 session | `gpt-5.5`（不變） | 不送 `model` → Codex config 的 `model`／內建預設 |
| CLI 分頁／派工 | 不帶（不變） | 不帶（不變） |
| 既有使用者影響 | 無（升級後指令與面板行為逐字相同） | 有 config `model` 的使用者：面板模型改變（例：本機就會變）；沒有 config 的使用者：面板改用 Codex 內建預設（可能不是 ChatGPT 帳號可用的 `gpt-5.5`，T0366 的錯誤會回來）；effort 選項也跟著變（`codexEffortForModel`） |
| 要改的東西 | 只在「有值」時動作 | 刪 `DEFAULT_CODEX_MODEL`、面板初值改空、處理面板顯示「未知模型」的 UI 狀態 |

推薦 **A**：本單目標是「可以設定」，不是「改預設」；A 對沒設定的使用者零變化、no-regression。想要「面板也跟 config」的使用者，在 A 下可以把設定填成與 config 相同的值。是否另外提供 B（例如一個「面板也跟隨 Codex config」的選項）列為決策 1。

#### 2-3 各路徑一致套用

設 `m = normalize(settings.codexDefaultModel)`（見 2-5；無效 → 視同空）。

| 路徑 | 有 `m` 時 | 空時 |
|---|---|---|
| 面板新 session | `t?.model \|\| m \|\| 'gpt-5.5'`（UI 初值與送主行程同一個函式） | 不變 |
| 面板自動續接 | 用分頁存的 `model`；**不**套 `m`（續接中的對話不換模型）；沒有存的模型時照舊 | 不變 |
| 面板換模型 / effort 選單 | 不變 | 不變 |
| codex-cli 分頁 新開／還原／新增預設分頁／⏻ 重啟 | `codex [elevated -c] <BAT MCP -c 或 --no-daemon> -m <m> <custom args>` | 不變 |
| codex-cli 恢復（`resumeCodexCliTab`）、main `terminal:resume-interrupted-agent` 的 codex | **推薦不帶**（決策 3：續接的 session 應保留自己的模型；與 T1038 信任參數不給 resume 同一原則） | 不變 |
| helper 派工／面板「▶ 執行」 | `codex <BAT MCP -c> -m <m> -c check_for_update_on_startup=false [-c projects 信任] <custom args> <prompt>` | 不變 |
| raw command 模式（`terminal:create-with-command`）、`agentAutoCommand` 的 `preset.command` fallback（IPC 失敗才走） | 不加（raw 模式本來就不加任何 BAT 參數；fallback 是錯誤路徑，記為已知限制） | 不變 |
| Claude 面板、claude-cli、agy、gemini | 不受影響 | — |

**不加的條件**（自訂參數已指定模型，唯一實作 `userArgsSetCodexModel(extraArgs)`）：

- `-m` / `--model`（含 `--model=x`、`-mx` 黏寫）
- `-c` / `--config` 設 `model=`（`-c model=…`、`-c 'model="…"'`、`--config=model=…`；🔴 不可誤中 `model_reasoning_effort=` / `model_provider=`：比對 `model` 後面緊接 `\s*=`）
- `-p` / `--profile`（profile 可以自帶 model，`-m` 會蓋掉它）、`--oss`（本機 provider 的預設模型不同）
- 以上判斷只看 BAT 拿到的那一串自訂參數，比照 `userArgsSetCodexUpdateCheck` / `userArgsSetCodexProjects` 的作法；記一行 `[agent-command] codex model … decision=<setting|skipped(user-model-arg)|skipped(user-profile-arg)|skipped(invalid)|none>`（只記決定與模型 id，模型 id 不是機密）。

#### 2-4 參數順序與既有派工參數的互動

- 位置：BAT 自己的參數之後、`check_for_update_on_startup` / `projects` 信任之前、`resume` 子命令與自訂參數之前。codex 的全域選項在子命令之前也會傳到 `resume`（T0767 實測 `-c` 如此；`codex resume --help` 也列 `-m`）——但依決策 3 推薦 resume 不帶，所以實際不會出現在 `resume` 前。
- 用 `-m <m>`（短旗標、無 `=`）而不是 `-c model=…`：不涉及 TOML 引號，PowerShell 5.1 剝雙引號（T1037 / BUG-256）的問題不存在；值一律經 `quoteArgForShell`（白名單通過的 id 在 pwsh / bash / cmd 都不需要真的加引號，但統一走它）。
- 與 T0648 / T0651 daemon：BAT 這邊的 `--no-daemon` 決策（`codexNoDaemonDecision`、`codexArgsRuleOutNoDaemon`）不看 `-m`，不用改。**未查證**：codex 自己是否把 `-m` 當成「有 config override」而讓沒有 BAT MCP 的手動分頁改走 embedded（CLAUDE.md「codex 共用 daemon」只寫非 `features.*` 的 `-c`）。不論哪種結果都不會讓分頁拿到別的分頁的 `BAT_*`（走 embedded 只會更隔離），但 W1 需查 codex `tui/src/daemon_startup.rs` 的 `config_exclusion`，把結果寫進 docs。
- `check_for_update_on_startup`、`projects` 信任（T1038）：順序在 `-m` 之後，各自的「自訂參數已設定就不加」判斷不變；`codexWritesOsc(launchBase)` 仍拿**沒有** BAT 參數的 `launchBase` 判斷版本，不受影響。
- elevated 的 `CODEX_DISABLE_DAEMON_ARGS` 仍在 `codex` 之後第一個（`buildLaunchCommand`），不動。

#### 2-5 模型 id 驗證

- 唯一實作 `normalizeCodexModelSetting(value)`（`src/lib/codex-model-args.ts`）：`trim`；空 → 無；`/^[A-Za-z0-9][A-Za-z0-9._:-]*$/` 且長度 ≤ 128 → 原樣（🔴 不小寫化、不做 allow-list）；否則無效（不注入、記 `skipped(invalid)`）。
- 與工單建議的 `/^[a-z0-9][a-z0-9._-]*$/i` 差一個 `:`：本機 provider（Ollama / LM Studio，`--oss` 或自訂 `model_provider`）的模型 tag 常見 `gpt-oss:20b`、`qwen3:8b`。`:` 在 pwsh / bash / cmd 都不是特殊字元，MSYS 路徑轉換只轉 `/` 開頭的值，不受影響。`/` 刻意不收（Git Bash 下可能被當成路徑）。是否收 `:` 列為決策 4（推薦收）。
- Settings 輸入框即時顯示無效提示（不擋存檔也可以，但存了也不會注入）；推薦「無效時不存」，與提示一起做。

#### 2-6 Codex 面板的 effort

- 設定的模型不支援目前的 effort（例：全域 `defaultEffort` = `max`、模型只到 `xhigh`）時，面板初值目前不會校正。W2 在模型清單預取完成（`CodexAgentPanel.tsx:1176` 的 prefetch）後，對**新 session 且沒有分頁存的 effort** 跑一次 `codexEffortForModel`（同 `autoCorrectCodexEffort`）；續接的 session 不動。
- 不新增「Codex 預設 effort」設定（範圍外；面板目前與 Claude 共用 `defaultEffort`，記為後續觀察，決策 5）。

### 3. 不變式與守門

- 🔴 啟動路徑仍一律經 `withBatMcpLaunchArgs`（renderer）或 `createAgentPromptCommandBuilder`（主行程／headless）。推薦把 `-m` 接在這兩者**內部**，`WorkspaceView.tsx` 一行都不用改：
  - renderer：`withBatMcpLaunchArgs(baseCommand, agentId, shell, extraArgs, terminalId?, sessionName?, opts?)` 在 `agentId === 'codex-cli'` 時，於 BAT MCP 參數之後接 `codexModelLaunchArg(settingsStore.getSettings().codexDefaultModel, extraArgs, shellFamily)`；MCP 參數取得失敗（舊 bat-server、例外）時**仍**接 `-m`（模型是 renderer 自己的設定，與 host 無關）。新增 `opts?: { resume?: boolean }`，只有 `resumeCodexCliTab` 傳 `{ resume: true }`（→ 不接）。
  - 主行程：`createAgentPromptCommandBuilder` 在 `withBatMcpArgs` 之後、`check_for_update_on_startup` 之前，非 resume 時接一次；`AgentCommandSettings` 加 `codexDefaultModel?: unknown`（Electron 與 headless 的 `readSettings` 都是整份 `settings.json`，不需改 IO）。
- `bat-mcp-launch.test.ts` source guard：**計數不改**（`buildLaunchCommand(` 5、包裝 4、codex resume 1）。新增一條 guard：`src/lib/bat-mcp-launch.ts` 呼叫 `codexModelLaunchArg(` 恰 1 次、`electron/terminal-command-handlers.ts` 呼叫恰 1 次且位置在 `createAgentPromptCommandBuilder` 內；`resumeCodexCliTab` 那一行的 `withBatMcpLaunchArgs(` 帶 `{ resume: true }`。🔴 既有 guard 的 regex 比對 `withBatMcpLaunchArgs(launchCmd, ` 開頭，加第 7 個參數不會打斷它（W1 驗收要跑）。
- 不採用另一案（把模型做成 `buildBatMcpLaunchArgs` 的 request 欄位、像 T0641 的 `sessionName`）：它要改 proxied channel `agent:bat-mcp-launch-args` 的參數，舊 bat-server 會靜默忽略（遠端視窗設了卻沒生效），而且把非 MCP 的東西放進 MCP 模組。renderer 端接法沒有這兩個問題。
- 設定為空時，所有命令字串逐字不變 ⇒ 既有 codex 派工 / 信任 / resume / daemon 測試（`codex-dispatch-trust`、`codex-resume-args`、`bat-mcp-launch`、`t0621` 等）不需改期望值。
- PLAN-040 不變式：不在 consumer 內聯查找順序；全域單層所以不進 `agent-launch-settings.ts`，日後加工作區層才進。
- `src/lib/codex-model-args.ts` 不 import electron / DOM（main、headless、renderer 共用；比照 `codex-resume-args.ts`）。

### 4. 推薦與拆單

#### W1 — `feat`：Codex 預設模型設定＋CLI 分頁／派工套用（sizing M，worktree）

- 範圍：新鍵與 store setter、Settings UI＋三語 i18n、`src/lib/codex-model-args.ts`（`normalizeCodexModelSetting` / `userArgsSetCodexModel` / `codexModelLaunchArg`）、renderer `withBatMcpLaunchArgs` 接線（含 `resumeCodexCliTab` 的 `{ resume: true }`）、`createAgentPromptCommandBuilder` 接線與 `AgentCommandSettings`、日誌、測試、docs。
- `affects_files`：
  - `src/lib/codex-model-args.ts`（新）
  - `src/lib/bat-mcp-launch.ts`
  - `src/components/WorkspaceView.tsx`（只有 `resumeCodexCliTab` 那一行加 `{ resume: true }`；與 T1054 同檔，合併時注意）
  - `electron/terminal-command-handlers.ts`
  - `src/types/index.ts`、`src/stores/settings-store.ts`、`src/components/SettingsPanel.tsx`、`src/locales/`
  - `src/lib/__tests__/`、`electron/__tests__/`（`bat-mcp-launch.test.ts` 新 guard、dispatch builder 測試）
  - `docs/agent-guide/codex-default-model.md`（新）、`docs/agent-guide/README.md`、`CLAUDE.md`（新節 3–6 行）
- 驗收：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npm run test:unit` 全綠（含既有 `bat-mcp-launch` 5／4／1 guard 不改、新 guard）、`npx vite build`；單元：空設定 → 4 條 renderer 路徑與派工命令逐字不變；有值 → 順序如 2-4；自訂參數各種 `-m` / `--model=` / `-c model=` / `--profile` / `--oss` → 不加且不誤中 `model_reasoning_effort=`；無效 id → 不加；resume → 不加；pwsh / bash / cmd 引號。實機：設 `gpt-5.5` 以外的模型開 codex-cli 分頁、⏻、派一張 codex Worker（`--wait-started` 仍 `started`），看 codex 狀態列的模型；清空後再開一次確認回到 config 的模型。
- worktree：是（與 T1056 / T1057 同改設定 UI / store / types / locales / CLAUDE.md，與 T1054 同改 `WorkspaceView.tsx`；建議在它們合併之後再派或之後合併）。

#### W2 — `feat`：Codex 面板採用預設模型（sizing S，worktree，depends_on W1）

- 範圍：面板 UI 初值與 `startSession` 的模型改由同一個函式決定（`t?.model || 設定 || BAT fallback`）；`'gpt-5.5'` 字面值收斂成一個常數（`src/lib/codex-model-args.ts` 匯出，`codex-agent-manager.ts` 的 `DEFAULT_CODEX_MODEL` 改引用它，主行程 fallback 保留）；續接不套設定；新 session 預取模型清單後校正 effort 一次。
- `affects_files`：`src/components/CodexAgentPanel.tsx`、`electron/codex-agent-manager.ts`、`src/lib/codex-model-args.ts`、`src/components/__tests__/` 或 `src/lib/__tests__/`、`electron/__tests__/codex-models.test.ts`（若引用常數）、`docs/agent-guide/codex-default-model.md`
- 驗收：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、相關單元測試（空設定 → 新 session 仍 `gpt-5.5`；有值 → 新 session 用它；有存的 `model` → 用存的；續接 → 用存的、不換；effort 不支援 → 校正一次）；實機：Codex 面板新開兩次（設定空／有值）、還原一個舊面板分頁確認模型不變。
- worktree：是（與 W1 序列；`CodexAgentPanel.tsx` 目前沒有並行單在改）。

也可以合成一張 M+（W1＋W2），推薦分兩張：W1 改的是命令列字串（影響派工，回歸面大、要實機派工），W2 只動面板，風險與驗收不同。

### 給使用者的設計決策點（不阻塞本單，供塔台轉 U 項）

#### 決策 1：「Codex 預設模型」留空時，面板用什麼？

- **A（推薦）**：維持 `gpt-5.5`（現況，零回歸）。CLI 分頁／派工仍跟 Codex config。
- B：面板也改跟 Codex config（刪 `DEFAULT_CODEX_MODEL`）。對有 config `model` 的使用者（本機即是）面板模型會變；沒有 config 的使用者可能拿到 ChatGPT 帳號不可用的模型（T0366）。
- C：A 為預設，另加一個勾選「面板也跟隨 Codex config」。多一個 UI 與一條測試，W2 範圍 +S。

#### 決策 2：要不要工作區層級？

- **A（推薦）**：先只做全域；工作區需要時用工作區「Agent 啟動參數」寫 `-m`（已能覆蓋 CLI／派工，且優先於全域設定，因為自訂參數有 `-m` 就不加）。
- B：比照 PLAN-040 加工作區層（`WorkspaceEnvDialog`、`agent-launch-settings.ts`、`findWorkspaceAgentSettings`），W1 範圍 +M。

#### 決策 3：codex 恢復（`resume`）要不要帶設定的模型？

- **A（推薦）**：不帶。續接的 session 保留它自己的模型（使用者中途 `/model` 換過的也不會被拉回），與 T1038「resume 不加信任參數」同原則。
- B：帶（`-m` 放在 `resume` 之前）。W1 實機時需先確認 codex `resume` 收到 `-m` 是覆寫還是被 session 記錄蓋掉（本單只讀 `--help`，未實跑 resume）。

#### 決策 4：模型 id 白名單收不收 `:`？

- **A（推薦）**：收（`/^[A-Za-z0-9][A-Za-z0-9._:-]*$/`，≤ 128 字，不小寫化），本機 provider 的 tag（`gpt-oss:20b`）才能用。
- B：照工單原案 `/^[a-z0-9][a-z0-9._-]*$/i`。

#### 決策 5：Codex 面板的 effort 要不要也獨立？

- **A（推薦）**：本次不做；面板 effort 照舊讀分頁參數 → 全域 `defaultEffort`（與 Claude 共用），W2 只做「不支援時校正一次」。
- B：另開單加「Codex 預設 effort」。

### 研究方法與證據

- 讀碼（只讀）：`src/components/CodexAgentPanel.tsx`、`electron/codex-agent-manager.ts`、`electron/agent-runtime/agent-registry.ts`、`src/components/WorkspaceView.tsx`（5 個 `buildLaunchCommand(` 呼叫點）、`src/lib/bat-mcp-launch.ts`、`electron/bat-mcp-launch.ts`（`buildBatMcpLaunchArgs` 結構）、`electron/terminal-command-handlers.ts`（`createAgentPromptCommandBuilder`）、`src/lib/codex-resume-args.ts`、`src/lib/codex-dispatch-trust.ts`、`src/lib/agent-launch-settings.ts`、`src/components/SettingsPanel.tsx`、`electron/remote/headless-handlers.ts`（`settings:load` proxied）、`electron/__tests__/bat-mcp-launch.test.ts`。
- PR #30：`gh pr diff 30 -R gowerlin/better-agent-terminal` 唯讀（7 檔；未在 PR 上做任何動作、未執行其程式碼）。
- 本機：`codex --version`（codex-cli 0.174.0）、`codex --help`、`codex resume --help`（只取 model / config / profile 相關行）；`~/.codex/config.toml` 只列頂層鍵名（`model`、`model_reasoning_effort` 存在），未讀值、未改檔。
- 測試：在 `main` 跑 `npx vitest run electron/__tests__/bat-mcp-launch.test.ts` → 1 file / 19 tests PASS（guard 基線）。
- 並行單 `affects_files` 比對：T1053～T1058 frontmatter（只讀）。

### 遭遇問題

- 工單初始 `status: TODO`（不是 `PENDING`），照 Phase 1 改為 `IN_PROGRESS` 並補 `started_at`。
- 未實跑 `codex resume -m …`（工單只允許讀 `--help`），決策 3 B 案的行為未實測，已列為 W1 的實機前置。

### 互動紀錄

- [21:08] 開工：yolo、無塔台補充段落；本單無阻塞問題，未向塔台提問。

### 後續建議

- 塔台將決策 1～5 轉成 U 項給使用者；決定後依〈4. 推薦與拆單〉開 W1 / W2。
- 主 checkout 的 `node_modules/@openai/codex` 是 0.166.0，與 CLAUDE.md 記載的內嵌 0.172.0 不同，可能只是本機未 `npm install`；不在本單範圍，只記錄。

### Commit

- 本單只改工單檔：開工 `0bd65967`；結案 commit 見本檔下一個 `chore: T1059 done` commit。無產品 commit。
