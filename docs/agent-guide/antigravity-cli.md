# Antigravity CLI（agy）分頁（PLAN-071 P1 / T0986）

> 對應 CLAUDE.md「Antigravity CLI（agy）分頁（PLAN-071 P1 / T0986）」節。研究與決策：T0985 研究回報、D535（不內嵌 agy）、D536（U-85：做到 P4）。

## 用途

BAT 可以開 Google Antigravity CLI（指令 `agy`）的分頁：縮圖列「+」選單、新增分頁選單、Settings / 工作區設定的預設 agent 下拉都有 **Antigravity CLI**（preset id `antigravity-cli`）。BAT 不內嵌 agy，使用系統上安裝的 `agy`；找不到時顯示官方安裝指令，不自動安裝。

## preset

| 項目 | 值 | 位置 |
|---|---|---|
| id | `antigravity-cli` | `src/types/agent-presets.ts`（`AGENT_PRESETS`）、`electron/agent-runtime/agent-registry.ts`（`BUILTIN_DEFINITIONS`） |
| 顯示名 | `Antigravity CLI`（也是預設分頁標題，`isDefaultTerminalTitle` 認得） | 同上 |
| 預設指令 | `agy` | 同上 |
| 選單位置 | Gemini CLI 之後 | registry 順序 |
| 類型 | terminal-driven（跟 Gemini CLI / Codex CLI 一樣在分頁的 shell 裡打指令） | |

🔴 `gemini-cli` preset 不動（仍是 `gemini`，自己的 `--sandbox` / `--yolo`）。不要把它改指 `agy`：agy 沒有 `--yolo`，**不認得的旗標一律 exit 2**（T0985 實測）。

## 啟動選項（launch options）

registry 的 `launchOptions` 只對應 agy 1.5.20 `--help` 真的有的旗標（`buildLaunchCommand` 的 `antigravity-cli` 分支）：

| key | 型別 | 預設 | 產生的旗標 |
|---|---|---|---|
| `mode` | select：`auto` / `accept-edits` / `plan`（`ANTIGRAVITY_MODES`） | `auto` | `--mode <值>`；不在清單內的值不送 |
| `sandbox` | boolean | false | `--sandbox` |
| `yolo` | boolean | false | `--dangerously-skip-permissions` |

目前 BAT 的分頁啟動路徑都不帶 options（`buildLaunchCommand(id, undefined, extraArgs)`），所以實際命令是 `agy` ＋使用者的自訂參數。要固定模式就在 Settings 或工作區設定的 Antigravity CLI 啟動參數填，例：`--mode plan`、`--dangerously-skip-permissions`。🔴 自訂參數照原樣接在後面，填了 agy 不認得的旗標，agy 會 exit 2。

預設 agent 與啟動參數照「工作區層級 Agent / 啟動參數」節的查找（工作區 → Settings → 內建；`src/lib/agent-launch-settings.ts`），沒有 preset 白名單，新 id 不需要另外登記。`retired-agent-presets.ts` 只對應已下架的 `claude-code-v2`，不影響本 preset。

## helper `--agent` 簡寫

`normalizeAgentAlias`（`electron/terminal-command-handlers.ts`）：

- `--agent antigravity` → `antigravity-cli`（既有 `<lower>-cli` 規則）
- `--agent agy` → `antigravity-cli`（`AGENT_COMMAND_ALIASES`，只在 registry 認得 `antigravity-cli` 時）

🔴 派工（`--skill ct-exec` 等）目前仍走既有的 `createAgentPromptCommandBuilder`：命令會是 `agy <prompt>`，**agy 不收位置參數 prompt（exit 2）**，所以現在還不能用 helper 派工給 agy Worker。正確的 `-i "<prompt>"`、信任對話框、yolo 旗標是 P3。

## 外部分頁標題

`externalTerminalTitle`（`src/lib/external-terminal-title.ts`）的 `KNOWN_AGENT_COMMANDS` 有 `agy: 'antigravity-cli'`：helper 建立的分頁命令是 `agy`、`agy.exe` 或到它的路徑時，標題是 `Antigravity CLI`（Worker：`Antigravity CLI · Worker · T####`）。

## 找不到 agy 時的提示

唯一實作 `src/lib/agy-install-hint.ts`，接線在 `WorkspaceView`（每個工作區一個訂閱）。

- 監看：每個經 `sendLaunchCommand`（`src/lib/launch-command.ts`）送出的啟動命令（新開、還原、⏻ 重啟）。`setLaunchCommandObserver` 是唯讀觀察者：命令、延遲、寫入路徑都不變，觀察者丟例外也不影響啟動。命令的檔名是 `agy` 才監看（`isAgyLaunchCommand`）。
- 判斷：命令送出後 `AGY_NOT_FOUND_WINDOW_MS`（500 ms 延遲＋10 s）內，分頁輸出（去掉 ANSI）有一行同時含 `agy` 與 `AGY_NOT_FOUND_PATTERNS` 之一（bash / zsh / dash / fish、cmd、pwsh 的英文與繁簡中文訊息）。第一次命中、agy 開全螢幕畫面（`ESC [ ? 1049 h`）或時間到就停止監看。
- 顯示：該工作區的 toast（warning，20 s）：`toast.antigravityCli.notFound`，含官方安裝指令一行：
  - Windows（PowerShell）：`irm https://antigravity.google/cli/install.ps1 | iex`
  - macOS / Linux：`curl -fsSL https://antigravity.google/cli/install.sh | bash`
  - 本機視窗依 `window.electronAPI.platform`；遠端視窗（WSL / SSH / Docker）一律顯示 macOS / Linux 的指令。
  - toast 也提醒：已安裝的話要重開 BAT，新分頁才拿得到更新後的 PATH（agy 安裝程式改的是使用者 PATH，已在跑的 BAT 看不到）。
- 🔴 不寫 PTY、不安裝、不下載、不記錄輸出內容；分頁照原樣留著。
- 安裝指令以官方 Quickstart 為準（https://antigravity.google/docs/getting-started?tab=cli ，2026-11-29 核對）。官方改指令時同步改 `AGY_INSTALL_COMMANDS` 與測試。

## agy 讀的規則檔

agy 讀 `AGENTS.md` 與 `GEMINI.md`（從 cwd 往上到 repo 根），**不讀 `CLAUDE.md`**，也不讀使用者層 `~/.claude/CLAUDE.md`（T0985 Q8）。所以專案寫在 `CLAUDE.md` 的規則，agy 分頁看不到。要不要給 repo 加 `AGENTS.md` / `GEMINI.md` 入口，由使用者決定（U-88：A）；BAT 不替使用者加檔。本 repo 的 `.gitignore` 擋 `AGENTS.md`（D176）。

## 實機紀錄（T0986，Windows、agy 1.5.20、pwsh 7、隔離實例）

| 項目 | 結果 |
|---|---|
| 「+」選單 | `▲ Antigravity CLI` 在 Gemini CLI 之後；新分頁 `agentPreset: antigravity-cli`、標題 `Antigravity CLI` |
| 找不到 agy | pwsh 回 `agy: 無法將 'agy' 字詞辨識為 Cmdlet…`，toast 顯示 PowerShell 安裝指令 |
| 工作區預設 agent＋自訂參數 | 工作區 `defaultAgent: antigravity-cli`、參數 `--mode plan` → 自動建立的分頁送出 `agy --mode plan` |
| 新資料夾第一次開 | 全螢幕的「Do you trust the contents of this project?」（`?1049h`），選 Yes 後 agy 離開全螢幕（`?1049l`），主畫面在一般 buffer 內原地重畫 |
| 滑鼠追蹤 | 整段輸出的 DECSET 只有 `?9001h` `?1004h` `?25l/h` `?1049h/l` `?2004h`，**沒有** `?1000` / `?1002` / `?1003` / `?1006` → `mouseTrackingMode` 為 none |
| 右鍵 | 信任對話框與主畫面都開 BAT 的 複製 / 貼上 選單（因為沒有滑鼠追蹤） |
| 滾輪 | 主畫面在一般 buffer、沒有滑鼠追蹤：滾輪捲的是 BAT（xterm）的 scrollback，agy 收不到滾輪。T0698 的 codex 滾輪回報不適用（只限 `codex-cli`） |
| 縮圖預覽 | 有內容；agy 原地重畫的行有時被併在同一行或留下舊的 `Generating …`（BUG-175 一類的限制，見已知限制） |
| ⏻ 重啟 | 同一分頁重新送 `agy`，主畫面正常（已信任的資料夾不再問） |
| BAT 重開（結束 Terminal Server） | 分頁還原為 `antigravity-cli`、標題不變，重新送 `agy`，主畫面正常 |

## 已知限制

- helper 派工給 `antigravity-cli` 會送 `agy <prompt>` 而 exit 2（P3 修）。
- 沒有 BAT MCP、hooks、OSC 7501 狀態、`--wait-started`、被中斷後 resume（P2）；`blockedDetection` 是 `none`。
- 沒有 `--set-role` 塔台顯示名的特別處理（P4）。
- 縮圖預覽：agy 的主畫面用游標移動原地重畫，`outputPreview` 不是終端模擬，偶爾把兩段併成一行或留下已消失的 spinner 行。
- 遠端視窗的安裝提示一律給 macOS / Linux 指令（SSH 到 Windows 主機時不對）。
- 找不到 agy 的判斷靠 shell 的錯誤訊息；其他語系的 shell 訊息不在清單內時不提示（不影響分頁本身）。

## 後續階段（PLAN-071）

- P2：BAT MCP（agy plugin 的 `mcp_config.json`）、hooks / OSC 7501（`app=antigravity`）狀態、`--wait-started`、resume。
- P3：helper 派工組字串（`-i "<prompt>"`、Git Bash `MSYS2_ARG_CONV_EXCL`、信任對話框、yolo 旗標）、CT 端同步。
- P4：塔台（`--set-role`、回合訊息卡）。

## 驗證

- 單元測試：`electron/__tests__/antigravity-cli-preset.test.ts`（definition、launch options 只產生 agy 旗標、`gemini-cli` 不變、`--agent` 簡寫）、`src/lib/__tests__/agy-install-hint.test.ts`（renderer preset、外部分頁標題、安裝指令、錯誤訊息樣式含實機 zh-TW pwsh 字串、監看時間窗、觀察者不改變啟動、WorkspaceView 接線 source guard、三個語系字串）。
- 實機：上表；以隔離實例（`--runtime=e2e-…`，自己的 userData 與 Terminal Server）執行，不碰使用者正在用的 BAT。
