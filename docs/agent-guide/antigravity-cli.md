# Antigravity CLI（agy）分頁（PLAN-071 P1 / T0986、P2 / T0988、P3 / T0992、P4 / T0993）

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

派工（`--skill ct-exec` 等）的命令組成見下方〈P3：helper 派工與面板一鍵派工〉（T0992 前是 `agy <prompt>`，agy 不收位置參數 prompt，exit 2）。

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

## P2：狀態偵測、BAT agy plugin、session id、resume（PLAN-071 P2 / T0988）

> 🔴 契約：BAT ↔ CT H-1 / H-3 / H-4 (a)(b) / H-5（T0987〈介面契約〉、回覆檔 `_reply-2026-11-29-agy-ct-650-bat-requirements.md`，D545）。欄位名、字串、代號、exit code 不得單方更改；claude / codex 的輸出、欄位、exit code 逐字不變。

### OSC 7501（H-4 (a)(b)）

- `PROGRAM_STATUS_APPS` 加 `antigravity`。解析唯一實作 `parseProgramStatusPayload`（`src/lib/codex-terminal-state.ts`）：**只限 `app=antigravity`**，`state=blocked:kind=permission` → `blockedReason: permission`、`kind=question` → `question`、其他 kind（實測有 `auth`）或沒有 kind → `input`，都是 `source: osc`。🔴 codex / claude 的 `blocked` 照舊一律 `input`（kind 只對 agy 讀）。`title` / `msg` 照舊不解碼、不存、不記日誌；唯一例外是契約 2 agy 塔台分頁的 `state=done` `msg`（P4 / T0993，U-87，見下方〈P4〉）。
- 清除（H-4 (b)）：只由 OSC（`idle` / `working` / `done` / `error` / `clear`）、PTY 結束、recovery；🔴 使用者輸入與滑鼠按下不清除（`TerminalBlockedTracker.blockedByOsc`：以 `source: osc` 判斷，codex 的 `input` 行為不變）。
- 通知保護：agy 的 `question`（`source: osc`）照一般 prompt reason 保留通知與回答。P2 不送選單 Esc（回答保留到選單關閉）；P4（T0993）起契約 2 agy 塔台照 T0965 / T0968 送 Esc，`questionFromOsc` 已移除（見〈P4〉）。

### Windows 與啟動確認（H-5）

- Windows 主機上 `antigravity-cli` 分頁的 PTY env 加 `AGY_CLI_OSC7501=on`（ConPTY 擋掉探詢回覆，T0985 T2 / T3）；唯一實作 `agyOscEnv`（同檔），只經 `PtyManager.buildPtyEnv()`，放在 `customEnv` 之前（使用者自己的值優先）。其他 preset、非 Windows 主機不加（非 Windows 走現行探詢回覆）。
- `agy --version` ≥ `1.4.0`（`AGY_OSC_MIN_VERSION`）→ 分頁啟動即 `blockedDetection: osc`，第一個 `app=antigravity` 序列前 `agentStarted: false`；確認不到 → 維持 `none`（`agentStarted: null`、`--wait-started` 回 `unknown`，🔴 絕不 `unconfirmed`）。唯一實作 `createAgyOscVersionCheck`（`electron/agy-osc-version.ts`：PATH 上的 `agy`（Windows `agy.exe`）或絕對路徑的 `.exe`，`execFile` + 5 s、路徑 + mtime 快取，探測時另設 `AGY_CLI_DISABLE_AUTO_UPDATE=true`），使用者開的分頁由 `PtyManager.create` 問（`PtyManagerDeps.agyWritesOsc`），helper 派工由 `createAgentPromptCommandBuilder` 問（`agyWritesOsc` dep）；main 與 headless 各一個實例。日誌 `[agy-version] path=… version=… (probed|cached)`。
- 實測：全新 agy 家目錄第一次互動啟動的主題選單送 `kind=question`；信任對話框送 `kind=permission`（T0987）。

### BAT agy plugin（`plugins/bat-agy/`）

- agy plugin 格式（agy 1.5.20 內建文件 `agy-customizations/docs/plugins.md` / `hooks.md`）：根目錄 `plugin.json`（`name`、`version`）、`hooks.json`（具名 hook `bat`，`SessionStart` / `PreInvocation` / `Stop` 是平面清單；command 以 `cmd /c`（Windows）/ `sh -c` 執行、cwd = plugin 目錄，所以用相對路徑 `node ./scripts/bat-agy-launcher.mjs hook <event>`）、`mcp_config.json`（`mcpServers.bat` = `node ${PLUGIN_ROOT}/scripts/bat-agy-launcher.mjs mcp`；agy 只在 `args` / `env` / `cwd` 展開 `${PLUGIN_ROOT}`）。`agy plugin validate --strict` 通過（只提示沒有 logo）。
- 🔴 不註冊 `PreToolUse` / `PostToolUse`（agy 的 `PreToolUse` 輸出 `{}` = 拒絕工具，T0985 T5）；`Stop` 輸出 `{"decision":"continue"}` 會讓 agent 繼續，所以 hook 一律不輸出。agy 的 hook 是同步執行、會擋住 agent 迴圈：launcher 時限 `LAUNCHER_DEADLINE_MS` = 2.5 s，`bat-hook.mjs` 沿用 `HOOK_DEADLINE_MS` = 1.8 s。
- 🔴 MCP 設定不寫 `env`、不寫權杖：MCP 子程序繼承 agy 分頁的 env（T0985 實測）。launcher 在 `BAT_REMOTE_PORT` / `BAT_REMOTE_TOKEN` / `BAT_TERMINAL_ID` 不齊、`BAT_HELPER_DIR` 不是絕對路徑或檔案不在時立即 exit 0、不輸出；只執行檔名固定的 `bat-hook.mjs` / `bat-mcp.mjs`（`BAT_HELPER_NODE` 規則同 `bat-hooks`）。
- 事件對應（`scripts/bat-hook.mjs` `AGY_HOOK_EVENTS`）：`agy-session-start` → `session-start`、`agy-pre-invocation` → `user-prompt-submit`、`agy-stop` → `stop`；前兩個帶 `conversationId` 當 `sessionId`（UUID 才送）。實測（T0988）：`SessionStart` 在新對話的**第一則訊息**時才跑，以 `--conversation=<id>` 恢復時**不跑**，所以 `PreInvocation` 也帶同一個 id（恢復後的分頁才有 `agentSessionId`）；每個回報帶 `origin: 'agy-plugin'` 與 `set`（`--agy-hook-list <n>`）。只讀 `hookEventName` / `conversationId`，🔴 不讀 `lastUserInput`、`transcriptPath`、`workspacePaths`、`cwd`。舊 BAT 的 `bat-hook.mjs` 不認得 `agy-*` 事件 → 什麼都不送。
- 主機端（`terminal:report-hook` 的 `agyReport`）：🔴 只收 `antigravity-cli` 分頁（其他分頁回 `result: 'ignored'`）；agy 分頁收到 claude 的 hook 回報也回 `ignored`（claude 跑在 agy 裡不是分頁自己的 agent）。`TerminalBlockedTracker.reportAgyHook` 不碰 `blockedDetection` / `blocked` / `agentStarted` / 回合（都來自 OSC）；`session-start` 記 agy session id（與 `claudeSessionId` 分開），`PreInvocation`（每次呼叫模型前都會跑）只有在上一個回合結束後（`Stop`，或 OSC `idle` / `clear`：實測使用者按 Esc 取消的回合不跑 `Stop` hook）才算新回合，交給 `onUserPromptSubmit`（T0964：agy 取走輸入框）。
- hook 組版號 `BAT_AGY_HOOK_SET` = 1（`electron/claude-hooks-status.ts`；`bat-hook.mjs` 與 launcher `PLUGIN_AGY_HOOK_LIST` 各一份，測試守住），與 claude 的 `BAT_HOOK_SET` 分開。改 agy 的 hook 組時三份一起升。
- 安裝：`agy plugin install <repo>/plugins/bat-agy`（實測：複製到 `~/.gemini/config/plugins/bat-agy`，`agy plugin list` 顯示 `bat-agy (enabled, 1.0.0)`、1 MCP server、1 hook；再裝一次 = `replaced existing installation`、exit 0，所以「更新」也是同一個指令）。🔴 BAT 只在使用者按下待辦分頁的「安裝」/「更新」時安裝（下一節，T1015），不改 agy 的其他設定。README「BAT agy plugin」一節是提示文字引用的標題（`AGY_PLUGIN_HELP_URL` 錨點），🔴 不得改名。

### 一鍵安裝（T1015，U-112：B，D609）

- 為什麼：agy 1.5.20 沒有命令列注入 hooks / MCP 的方式（`--settings` 不讀 hooks / MCP，T0985），只能安裝 plugin。
- plugin 隨桌面安裝檔附帶：頂層 `build.extraResources` `{ from: 'plugins/bat-agy', to: 'plugins/bat-agy', filter: ['**/*'] }` → `<resources>/plugins/bat-agy`（開發模式用 repo 的 `plugins/bat-agy`；`bundledAgyPluginDir`）。🔴 不用 `build.<platform>.files`（T0546）、不進 app.asar、不進 server bundle（遠端不支援）。打包後檢查 `verify-packaged-native.js` `agy-plugin`（與 repo 檔逐檔 SHA-256 相同、不多不少）。plugin 內容與 `BAT_AGY_HOOK_SET` 不變。
- 按鈕：待辦分頁標頭的 hooks 提示行（`InboxHooksHint`）在「本機視窗 × `antigravity-cli` 分頁 × `none (agy-plugin-missing)`（安裝）/ agy plugin 的 `ok (plugin, …, plugin-outdated)`（更新）」時多一個按鈕（`agyPluginInstallAction`，`src/lib/agy-plugin-install.ts`；本機視窗 = 沒綁 remote profile，`isLocalBatWindow`）。「怎麼修」連結照舊。縮圖 `🪝✕` 的 tooltip 不加按鈕。claude 的提示（文字、連結、沒有按鈕）不變。
- 安裝動作：本機 IPC `agy-plugin:install`（`ipcMain.handle`，🔴 不進 `HELPER_CHANNEL_ROLES`、不 proxied、不經 `registerHandler`；handler `handleAgyPluginInstall` 拒 helper 身分（`forbidden`）與綁 remote profile 的視窗（`remote-window`，`senderIsLocalWindow`，main.ts：detached 視窗看父視窗、解析不了一律算遠端））。`createAgyPluginInstaller`（`electron/agy-plugin-install.ts`，不 import electron）：agy 照分頁的找法（`resolveAgyBinary('agy')`：PATH 上第一個 `agy`，Windows 只認 `agy.exe`，🔴 不執行 `.cmd` / `.bat`），`execFile(<agy>, ['plugin', 'install', <plugin 目錄>])`＋`shell: false`＋ 60 s timeout（`AGY_PLUGIN_INSTALL_TIMEOUT_MS`）＋ `AGY_CLI_DISABLE_AUTO_UPDATE=true`；同時只一個（`busy`）。
- 結果：成功 → 提示要以 ⏻ 重開，按鈕收起，🔴 不自動重開分頁；失敗 → `plugin-missing` / `agy-not-found`（附官方安裝指令）/ `timeout` / `exit`（exit code）/ `spawn-failed`，加 agy 最後一行訊息（`agyPluginInstallDetail`：去控制字元、遮罩、≤ 200 字，只回給畫面）。字串 `hooksStatus.agyInstall.*`。
- 結果的顯示規則（T1019 / BUG-248）：
  - 結果存在 `src/stores/agy-plugin-install-store.ts`（每個分頁一筆，🔴 只在記憶體、不持久化），不放在 `InboxHooksHint` 的元件 state。T1015 放在元件 state：待辦分頁在「讀取中」或閘門時不掛提示行、切到沒有塔台的工作區時也不掛（T1019 隔離實例以此重現）、待辦放在主區時切頁就卸載，重新掛載後結果消失、「安裝」又出現；提示行在 hooks 狀態不再給提示時整行 `return null`，結果一起不見。
  - 只要分頁有結果就畫提示行（hooks 狀態沒有提示時只畫結果與 ✕）；已安裝時圖示由 `🪝✕` 改成 `🪝`，hooks 狀態本身不變。
  - 清掉的時機只有四個（T1036 起；日誌 `[agy-plugin] install result cleared terminal=<前 8 碼> cause=…`）：`exit`（該分頁 `pty:exit`，✕ 關分頁也是）、`new-pty`（該分頁換了 PTY：renderer `src/lib/pty-replay.ts` 的 `onPtySpawned`，在 `requestPtySizeSync` 的兩個呼叫點旁通知——`restartOrCreatePty` 的 restart 成功（⏻）與 `createPtyWithReplay` 的 `created: true`；⏻ 是 kill＋create 同 id，main 把舊程序的 exit 當過期丟掉，renderer 收不到 `pty:exit`）、`recovery`（`terminal-server:status` `recovering`：Terminal Server recovery 重建所有 PTY，清掉全部已結束的結果）、`dismissed`（使用者按 ✕，或再按一次按鈕換成新結果）。安裝還在跑時收到事件不清（新 PTY 若在 plugin 裝好前就啟動，仍需要 ⏻）。
  - 🔴 同一個 PTY 的 hooks 狀態變化不清（T1036 / BUG-248 續）：T1019 到 T1036 之間第二個時機是 `hooks-status`（安裝後 main 再送一次 `terminal:hooks-status` 就清），但 agy 1.5.20 會把剛裝好的 plugin hooks 熱載入到執行中的 session（T1035 R-3：安裝後對塔台送任何訊息 → `[hooks] … agy plugin reports set=1` → `status=ok:plugin:1` → `cleared cause=hooks-status`），結果行在 ⏻ 前就消失，而 BAT MCP 要 ⏻ 後才載入。現在 store 不訂閱 hooks 狀態；「換了 PTY」不靠 hooks 狀態判斷。hooks 狀態只決定成功文字：該分頁是 agy plugin 的 `ok` 且不是 `plugin-outdated`（`agyPluginHooksLive`，`src/lib/agy-plugin-install.ts`；更新後舊 hooks 仍在跑，不算）→ `doneHooksLive` / `doneTowerAutoHooksLive` / `doneTowerManualHooksLive`（hooks 已在這個 agy 生效；BAT MCP 等功能仍需 ⏻），否則照原文。🔴 不自動重開、不自動安裝、不寫 PTY；`hooksStatus` 契約、`hooks:` 行、claude 提示不變。
  - 已知限制（T1036）：`new-pty` 只在呼叫 `restartOrCreatePty` / `createPtyWithReplay` 的那個視窗通知（⏻ 由持有分頁的視窗發起，待辦分頁也在同一個視窗）；renderer 重新載入時記憶體裡的結果本來就不在。
  - 成功文字依分頁決定（`agyPluginInstallDoneVariant`）：不是已宣告塔台 → `done`（⏻ 這個分頁或開新 agy 分頁，T1015 原文）；已宣告塔台且 ⏻ 會帶 `-i /control-tower`（`launchRole: 'tower'`、自訂參數沒有選對話的旗標，同 `towerLaunchPrompt`）→ `doneTowerAuto`（⏻ 重開塔台分頁，重開後自動再執行 `/control-tower`）；其他塔台 → `doneTowerManual`（⏻ 重開後自己再下一次 `/control-tower`）。
  - 實測（T1019，使用者 `v0.8.1-pre.9` 的日誌）：安裝成功後到 ⏻ 前約 4.5 分鐘、agy 塔台回合進行中，main 沒有任何 hooks 狀態變化，plugin 的第一個回報在 ⏻ 後的新 agy 才出現（執行中的 agy session 沒有載入新裝的 plugin）。T1035 R-3（agy 1.5.20）相反：安裝後對塔台再送一則訊息，執行中的 agy 就載入了 plugin hooks（BAT MCP 仍沒有）——兩者都可能，所以 T1036 起清除不再看 hooks 狀態。
- 日誌：`[agy-plugin] install result=<ok|代號> exit=<n|-> ms=<n> plugin=<版號|unknown>`、`[agy-plugin] install refused (helper|remote-window)`；🔴 不記 agy 的輸出（成功訊息含安裝路徑，可能有帳號資訊）。
- 實機紀錄見〈驗證〉。

### `agentKind` / `agentSessionId`（H-1）

- `terminal:whoami`、`terminal:list`（`mine` / `workspace`）每列、`terminal:get-state` 加 `agentKind`（`claude` / `codex` / `antigravity` / null，依 preset：`agentKindOfPreset`，`src/lib/agent-kind.ts`）與 `agentSessionId`（claude = `claudeSessionId` 同值（U-94：A）；antigravity = agy plugin 的 `conversationId`；codex / null kind = null；🔴 null 不代表沒有 session）。`scope: towers` 只加 `agentKind`，🔴 不給任何 session id。結束紀錄保留（`ExitedPtyRecord.agySessionId`）。🔴 `claudeSessionId` 永遠不放 agy 的值。
- 持久化：`claude-sessions.json` 的項目加 `kind: 'antigravity'`（沒有 = claude，舊檔照讀；其他值的項目略過），BAT 重開、Terminal Server 存活時還原（`ClaudeSessionPersistence` → `PtyManager.restoreAgySessionId`）；headless 不持久化。日誌只記前 8 碼。
- BAT MCP：`bat_whoami` / `bat_list_terminals` / `bat_get_state` 整包轉出，只更新 tool 說明。

### `hooks:` 行（H-3）

- agy 分頁（`antigravity-cli` preset）只會是：`  hooks: ok (plugin, set <n>)`、`  hooks: ok (plugin, set <n>, plugin-outdated)`（plugin 的組比 `BAT_AGY_HOOK_SET` 舊）、`  hooks: none (agy-plugin-missing)`（這個 PTY 沒收過 plugin 回報）。沒有 `injected`、不用 `n/a (antigravity)`。`--set-role --bat-contract` 照現行最多等 2 s。唯一實作 `computeHooksStatus`（`electron/claude-hooks-status.ts`），`ok` 多帶 `agent: 'antigravity'`（只影響提示文字），新代號加進 `HOOKS_NONE_REASONS`（`src/lib/hooks-status.ts`）與 helper 複本（`scripts/bat-terminal.mjs`）。
- 提示文字依 runtime 選（`hooksStatusHint`）：`hooksStatus.reason.agy-plugin-missing`（不加 claude 的前綴）、`agy-plugin-outdated`；連結 `hooksHelpUrl` → README「BAT agy plugin」。claude 的文字與連結不變。`--set-role --agent antigravity` 的提示本身不讓沒有 preset 的分頁變成 agy 分頁（照舊 `not-launched-by-bat`）。

### 被中斷後 resume

- `agyResumeArgs`（`src/lib/agy-resume-args.ts`）：有 agy session id → `--conversation=<id>`（`=` 形式），沒有 → `-c`（agy 這個工作區最近的對話），自訂參數已有 `--conversation` / `-r` / `--resume` / `-c` / `--continue` → 不加。🔴 不自動 resume、不猜 id（T0766 / T0767）。
- `InterruptedAgent.agySessionId`；agy 分頁一律經 main 的 `terminal:resume-interrupted-agent`（`createAgentPromptCommandBuilder` 的 resume，寫進重建的 shell）。升級後的來源（`claude-sessions.json` 讀回時不帶 kind）在 agy 分頁上的 session id 當成 agy id，不進 `claudeSessionId`。

### P2 實機紀錄（T0988，2026-11-29，Windows、agy 1.5.20、pwsh 7）

隔離 headless BAT（in-process `createHeadlessServer`，dataDir 是暫存目錄）＋隔離 agy 家目錄（`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 轉向；不轉 `APPDATA`；`--log-file`、`AGY_CLI_DISABLE_AUTO_UPDATE=true`）；首次啟動畫面由使用者自己走完。不碰使用者的 BAT 與 userData。

| 項目 | 結果 |
|---|---|
| `agy --version` 探測 | PATH 上有 agy → `1.5.20`、建立分頁即 `blockedDetection: osc`、`agentStarted: false`；PATH 上沒有（BAT 在安裝 agy 前就開著）→ `agy not on PATH`、維持 `none`，第一個序列後變 `osc` |
| 首次啟動主題選單 | OSC `kind=question` → `blocked` / `question` / `source: osc`、`agentStarted: true`；打字不清除，OSC `idle` 才清 |
| 權限詢問（`--mode accept-edits` 跑 `node -e`、MCP 工具核准） | `blocked` / `permission`；打字不清除；Esc → OSC `idle` → 清除 |
| `ask_question` | `blocked` / `question`；Esc → OSC `working` → 清除 |
| plugin `SessionStart` | 第一則訊息時才觸發 → `agentSessionId` 有值、`claudeSessionId` null、`hooks: ok (plugin, set 1)`；之前 `--set-role --bat-contract 2` → `hooks: none (agy-plugin-missing)`（等 2 s） |
| `PreInvocation` / `Stop` | 每次呼叫模型前都有 `PreInvocation`；Esc 取消的回合沒有 `Stop` |
| BAT MCP `bat_whoami`（plugin 的 `mcp_config.json`） | 工具核准後成功（bat-scripts.log `tool-call` ok），回答 `antigravity`；shim 對 agy 的 `server/discover` 照現行回完整結果（不是 method-not-found），握手正常 |
| resume | 新 PTY 以 `agy --conversation=<id>` 恢復：不跑 `SessionStart`，`PreInvocation` 帶同一個 id → `agentSessionId` 相同 |
| plugin 安裝 | `agy plugin validate --strict` 通過（只提示沒有 logo）；`agy plugin install <路徑>` 複製到 `~/.gemini/config/plugins/bat-agy` |
| BAT 以外執行 agy（沒有 `BAT_*`） | 使用者以裝了 plugin 的隔離家目錄走完首次啟動：agy 照常、launcher 靜默 |

## P3：helper 派工與面板一鍵派工（PLAN-071 P3 / T0992）

契約：T0987〈介面契約〉H-6 / H-7 / H-9（🔴 命令組成、信任 JSON、合併規則不得單方更改）；使用者裁示 U-86：A、U-91：A、U-92：A、U-93：A。

### 命令組成（H-6）

`--agent antigravity-cli`（或 `antigravity`、`agy`，或 `default` 解析成它）＋ `--skill ct-exec|ct-done --workorder T####`，依序：

1. `agy`（preset `defaultCommand`）
2. BAT 的信任參數 `--settings <JSON>`：JSON 固定是 `{"trustedWorkspaces":["<spawn cwd>"]}`，只有一項 = BAT 交給 PTY 的 cwd，路徑一律換成 `/` 分隔，`JSON.stringify` 後以 `quoteArgForShell` 依派工 shell 加引號。只放命令列、不寫任何檔、不存進 agy 設定（U-86：A）。
3. 生效的自訂參數（`antigravity-cli` 的工作區 / Settings 值）
4. `-i <prompt>`（`/ct-exec T####` / `/ct-done T####`，`quoteArgForShell`）。helper 的 `--prompt` 模式也用 `-i`（agy 不收位置參數）。

例（pwsh）：`agy --settings '{"trustedWorkspaces":["D:/work/repo"]}' --mode accept-edits -i '/ct-exec T0992'`。

- 不加 `--name`（agy 沒有）、不加 BAT MCP 參數（agy 的 MCP 只經 plugin，P2）。
- 🔴 yolo 不自動加 `--dangerously-skip-permissions`（U-92：A，與 claude / codex 一致）：要 yolo agy Worker 不停在權限詢問，就在工作區 / Settings 的 Antigravity CLI 啟動參數自己加，否則 Worker 遇到要核准的指令會 `blocked` / `permission`。
- 🔴 自訂參數含 `--settings` 或 `--settings=` 開頭的 token（允許前面一個引號）→ BAT 不加自己的信任參數（U-91：A）：agy 重複的 `--settings` 只取最後一個、整個取代（T0987 實測），兩者無法並存。這時每個新資料夾都會跳信任對話框（Worker `blocked` / `permission`）。**agy 的自訂參數不要放 `--settings`**。
- 沒有 cwd 的請求（helper 一律帶 cwd，所以實務上不會發生）→ 不加信任參數。
- 日誌：主行程一行 `[agent-command] agy trust id=<terminal> trusted=cwd cwd=<path>` / `trusted=skipped(user-settings-arg)` / `trusted=skipped(no-cwd)`；`bat-scripts.log` 事件 `agy-trust`（`trusted`）。不記權杖。
- Git Bash：helper 派工的新分頁 env 有 `MSYS_NO_PATHCONV=1`（`scripts/bat-terminal.mjs`），`/ct-exec` 不會被改寫成路徑，不加 `MSYS2_ARG_CONV_EXCL`（T0992 實測）。
- 唯一實作：`buildAgyPromptCommand` / `agyTrustArg` / `userArgsSetAgySettings`（`src/lib/agy-dispatch-command.ts`，main 與 renderer 共用）；helper 派工在 `createAgentPromptCommandBuilder` 的 `antigravity-cli` 分支（`electron/terminal-command-handlers.ts`）。claude / codex 的命令組字串不變。

### Windows PowerShell 5.1 的信任參數（BUG-256 / T1037，D664）

- 原因：`detectShellFamily` 把 `pwsh` 與 `powershell` 都當 `pwsh` family（引號規則相同），但兩者把參數交給原生程式的方式不同。Windows PowerShell 5.1 把參數值原樣放上命令列、不跳脫裡面的 `"`，只在它認為引號外有空白時自己包一層 `"`（它數引號時不管反斜線）；pwsh 7.3+（`$PSNativeCommandArgumentPassing = 'Windows'`）會正確跳脫。所以 T0992 的 `'{"trustedWorkspaces":["D:/x"]}'` 在 5.1 到 agy 時變成 `{trustedWorkspaces:[D:/x]}`，agy 回 `--settings must be a JSON object` 立即結束（T1035 G-2：`--wait-started` exit 8）。
- 修法：呼叫端從 `resolveDispatchShell` 已解析的 shell 判斷 `isWindowsPowerShell`（`src/utils/shell-quote.ts`：執行檔名 `powershell.exe`，或 Windows 路徑下的 `powershell`；`pwsh`、cmd、POSIX shell、單獨的 `powershell`、Linux / macOS 的 `powershell`（= PowerShell 7）都不是），以選用欄位 `windowsPowerShell` 交給 builder。🔴 不在 consumer 另行推導（BUG-151 / T0598）。三處傳遞：helper 派工（`terminal:create-agent-command`）、面板派工（`terminal:panel-dispatch`）、面板 prompt（`terminal:control-tower-prompt` 回傳 `windowsPowerShell: true`，舊 host 的 fallback 路徑 `resolveControlTowerWorkOrderCommand` 轉給 builder）；不是 5.1 時這個鍵不出現。
- 5.1 的信任 JSON（`agyTrustSettingsArgForWindowsPowerShell`，`src/lib/agy-dispatch-command.ts`）：① JSON 字串裡的空白字元（含 NBSP、全形空白、U+0085）改寫成 JSON 的反斜線 u 跳脫（`\u` 加 4 位十六進位，例：空白 → `\u` `0020`；JSON 值相同、整個參數沒有空白，5.1 就不會自己加 `"`）；② 每個 `"` 依 Windows 命令列規則改成 `\"`（`escapeQuotesForWindowsPowerShellNativeArg`，`src/utils/shell-quote.ts`）；③ 再照舊以 `quoteArgForShell(…, 'pwsh')` 加單引號。例：`agy --settings '{\"trustedWorkspaces\":[\"D:/work/repo\"]}' --mode accept-edits -i '/ct-exec T1037'`。
- 🔴 不變：H-6 語意（信任只放命令列、只信任該次的 spawn cwd、不寫檔）、自訂參數已有 `--settings` 就不加、沒有 cwd 不加；pwsh 7 / cmd / Git Bash 的命令逐字不變（`windowsPowerShell` 只在 `pwsh` family 生效，其他 family 帶了也忽略）；`-i <prompt>` 與 claude / codex 的命令不變。🔴 這個寫法不得用在 pwsh 7.3+：反斜線會原樣到 agy。
- 實測（T1037，2026-11-30，Windows 5.1.28000 / pwsh 7.6.10，node 程式印出收到的 argv 並 `JSON.parse`）：

  | shell | 命令 | agy 收到的 `--settings` 值 | 解析 |
  |---|---|---|---|
  | 5.1 | T0992 寫法 | `{trustedWorkspaces:[D:/x/T1037]}` | ✕ |
  | 5.1 | 只加 `\"`、路徑有空白 | 在空白處切成兩個參數 | ✕ |
  | 5.1 | T1037 寫法（空白、`'`、中文路徑） | `{"trustedWorkspaces":["D:/專案 資料/O'Neil/T1037"]}` 等 | ✓ |
  | pwsh 7 | T0992 寫法（同上三種路徑） | 完整 JSON | ✓ |
  | pwsh 7 | T1037 寫法 | 反斜線原樣到達 | ✕（所以必須分流） |

  另以 node-pty 開真的 `powershell.exe` / `pwsh.exe` 分頁、把 builder 產出的命令寫進 PTY（同 BAT 寫入），6 組（2 個 shell × 3 種路徑）都解析成正確 JSON。agy 的 `--version` 不讀 `--settings`，所以 agy 本身是否接受反斜線 u 跳脫沒有以 agy 實測（標準 JSON 語法）。
- 已知限制：pwsh 7.0–7.2、或使用者把 `$PSNativeCommandArgumentPassing` 設成 `Legacy` 的 pwsh 7.3+ 也是舊行為，BAT 只看執行檔名，這兩種情況仍會壞（請用預設設定的 pwsh 7.3+、5.1、Git Bash 或 cmd）。

### worktree 隔離派工（H-7）

agy 的信任比對是精確 cwd（父目錄、git 根都不算），所以 `--isolation worktree` 的信任參數一定要用 worktree 內的最終 cwd（`CtWorktreePrepareResult.cwd`，從子目錄派工時是 worktree 裡對應的子目錄）。派工流程是先組命令、後建 worktree：builder 回傳 `agyCommandForCwd`，`createWithCommand` 在 `ctWorktree.prepare` 之後用最終 cwd 重組命令並記信任日誌（非隔離派工在組命令時就用請求的 cwd）。沒有新 exit code：worktree 失敗照舊 `create: WORKTREE_FAILED` exit 7。worktree 每次都是新資料夾、信任不存檔，所以每次派工都帶。

### 安裝偵測與面板一鍵派工（H-9）

- (a) `ct:read-config-sources` 預設層：手動安裝候選最後加 `~/.gemini/config/skills/control-tower/references/tower-config.md`（`ctConfigCandidates`，`electron/handlers/ct-config.ts`；位置規則 `antigravitySkillsDir`，`electron/ct-install-detect.ts`）。
- (b) `detectCtInstalls` 回傳多 `antigravity: { manual }`（只找 `~/.gemini/config/skills`；`~/.agents/skills` 仍歸 Codex；agy 沒有 CT plugin），既有鍵不變；總覽的雙重安裝提示不變（只看 claude / codex）。
- (c) 塔台面板「執行」/「補結」：工作區預設 agent 是 `antigravity-cli` 時，`resolveControlTowerAgentRuntime` 回 `agy`，`resolveControlTowerWorkOrderCommand` 以同一個 `buildAgyPromptCommand` 組命令、信任工作區資料夾（分頁的 cwd）；shell family 取自 host 的 `terminal:control-tower-prompt`，host 答不出來（舊 bat-server）→ 以單引號（posix，pwsh 也讀得懂）。日誌 `[ct-launch] agy trust trusted=… shell=…`。claude / codex 的判斷順序與命令不變（T0710）。
- (d) 面板派工的分頁也是 agy 分頁（BUG-242 / T1003）：四個呼叫點（`App.tsx` / `WorkspaceView.tsx` 的執行與補結）把 `controlTowerDispatchAgent(runtime)`（`src/utils/control-tower-launch.ts`，agy → `{ agentPreset: 'antigravity-cli' }`，其他 `{}`）展開進 `pty.createWithCommand` 的 payload；主行程 `terminal:create-with-command` 只經 `panelDispatchAgentPreset`（`electron/terminal-command-handlers.ts`）收下：🔴 helper（`ctx.helper`）的 payload 一律不收（raw command mode 不記 agent，BUG-155 / T0639 不變），只收 `PANEL_DISPATCH_AGENT_PRESETS`（`antigravity-cli`；claude / codex 不收：面板命令沒有 BAT hooks / MCP 參數，`claude-cli` preset 還會加 embedded 專用的 `DISABLE_UPDATES`）。PTY 記下 preset 後與 helper 派工相同：`agentKind: antigravity`、plugin `session-start` → `agentSessionId`、Windows `AGY_CLI_OSC7501=on`、agy ≥ 1.4.0 啟動即 `osc`。日誌 `[agent-command] panel dispatch id=… agentPreset=antigravity-cli | ignored (helper|not-allowed)`。命令字串與 `MSYS_NO_PATHCONV=1`（T0995）不變；舊 bat-server 不認得這個欄位 → 照舊（遠端視窗要等 bat-server 更新）。

### P3 實機紀錄（T0992，2026-11-29，Windows、agy 1.5.20、隔離 headless BAT＋隔離家目錄）

以真的 `scripts/bat-terminal.mjs`（在塔台分頁的 pwsh 內執行，`--agent antigravity-cli --skill ct-exec --workorder T9001 --mode yolo --wait-started 30000`）派到 scratchpad 的拋棄式 repo；Worker 分頁 shell 由 headless `settings.json` 的 `shell` 決定。

| 情況 | helper | Worker 狀態 | 信任日誌 | 備註 |
|---|---|---|---|---|
| Git Bash | exit 0、`started: <ISO>` | `working`（沒有 `blocked` / `permission`） | `trusted=cwd` | agy 收到 `/ct-exec T9001`、沒有被改寫成 Git 路徑 |
| pwsh 7 | exit 0、`started: <ISO>` | `working` | `trusted=cwd` | 同上 |
| `--isolation worktree`（Git Bash） | exit 0、`worktree: …`、`started: <ISO>` | `working` | `trusted=cwd cwd=…/.bat-worktrees/<repo>/T9001` | 信任的是 worktree 路徑 |
| 自訂參數含 `--settings <file>` | exit 0、`started: <ISO>` | `blocked` / `permission`（source `osc`） | `trusted=skipped(user-settings-arg)` | agy 的信任對話框出現 |

注意：從 Git Bash 啟動的程序帶著 `ORIGINAL_PATH`，Git Bash 登入 shell 會用它重建 PATH；若 agy 是在那之後才安裝，Worker 會 `agy: command not found`（helper `started: unconfirmed` exit 8）。一般從開始選單啟動的 BAT 沒有這個變數。

## P4：agy 當 CT 塔台（PLAN-071 P4 / T0993）

> 🔴 契約：BAT ↔ CT H-2 / H-3 / H-4 (c)(d)(e)（T0987〈介面契約〉、回覆檔 `_reply-2026-11-29-agy-ct-650-bat-requirements.md`）＋使用者裁示 U-87：A、D558。CT 端對照：CT 6.5.0-pre.2 HANDOVER（`_handover-2026-11-29-agy-ct-650-pre2-tower.md` § 1、§ 2 四點，BAT D557 已確認一致）。claude / codex 塔台的輸出、選單交接、訊息卡行為逐字不變。

### 選單紀錄與 Esc 交接（H-4 (c)(d)）

- agy 的 OSC `state=blocked:kind=question`（`observeCodexState(id, 'blocked', 'question')`，只有 agy 會給 `question`）開一筆選單紀錄（`openedAt` = BAT 收到的時間；agy 每個序列送兩次，第二次不重設），下一個其他 OSC 狀態（`working` / `idle` / `done` / `error` / `clear` / 其他 kind 的 `blocked`）就關閉。`hasOpenQuestionMenu` / `questionMenuOpenedAt` 照此回答。唯一實作 `TerminalBlockedTracker.observeCodexState`（`electron/terminal-blocked-state.ts`）。codex / claude 的 OSC 永遠是 `input`，不開紀錄；hook 分頁的選單紀錄照舊只由 hook 結束。
- `NotifyHoldController` 拿掉 P2 的 `questionFromOsc`：T0965 `considerMenuEsc` 與 T0968 `menuEscDecision` / `menuEscPreview` **程式不變**，對契約 2 的 agy 塔台直接適用。BAT 的 Esc 之後 PTY 有輸出 → `closeQuestionMenu` 刪紀錄（OSC 的 `question` 不由它清，等 agy 的 OSC）；agy 收到 `A1: User Skipped`、OSC 變 `working` → `question` 清除 → 照一般條件等安靜後送文字＋Enter（回合還在跑時文字進 agy 的 queued messages，回合結束後以一般使用者訊息送到，T0985 Q15）。同一則回答最多一個 Esc；Esc 沒效果（3 s 沒輸出）→ 保留；模型又開選單 → 回答保留到選單關閉。🔴 前提是 CT 的「收到 `User Skipped` 簡短結束回合、不重開選單」。
- 選單將開（T1021 / T1022，BUG-250）：CT 已寫 `menu_open`、agy 還在同一回合（OSC `working`，還沒有 `kind=question`）時，待辦分頁的回答也保留，選單開了走上面的 Esc，agy 以 OSC `idle` 結束回合沒開選單 / `opened_at` 超過 5 分鐘 /「立即送出」照一般條件送出。**沒有 agy 專屬程式**：T1021 的 `menuPendingFor` 用的「回合進行中」（`isAgentTurnActive`）就是 agy 的 OSC `working` → `idle`、「選單紀錄」就是上一點的 OSC `kind=question`。實測：使用者 `0.8.1-pre.9` 的 agy 塔台寫 `menu_open` 後又關 Worker、commit，175 s 後才開 `ask_question`（claude 的實例是 19 s）；中間的回答被 agy 當成輸入排隊。測試 `electron/__tests__/notify-hold-menu-pending-agy-t1022.test.ts`（真 PtyManager＋agy OSC），細節見 [tower-inbox.md](tower-inbox.md)「選單將開」的 agy 段。

### 能力行 `  agent-menu: ok`（H-4 (e)）

- `--set-role` 帶 `--bat-contract` 時，在 `hooks:` 行之後（沒有 `hooks:` 行就在 `bat-contract:` 行之後）多印 `  agent-menu: ok`。條件：分頁 `agentKind` 是 `antigravity`（`antigravity-cli` preset）且這個 PTY 收過 `app=antigravity` 的 OSC 7501（即時輸出，或 BAT 重開後的 replay）。其他情況不印（沒有 `none`）；claude / codex 永遠不印；shell 手打 `agy`（沒有 preset）不印；不帶 `--bat-contract` 的舊呼叫逐字不變。
- 唯一實作：`PtyManager.agentMenuReady`（`TerminalBlockedTracker.noteAgyOsc` / `hasAgyOsc`，生命週期同 `agentStarted`）→ `setTerminalRole` 回 `agentMenu: 'ok'`（`electron/terminal-role.ts`，在 `hooksStatus` 的 2 s 等待之後讀）→ helper `AGENT_MENU_LINE`（`scripts/bat-terminal.mjs`）。日誌 `[set-role] id=… agent-menu=ok`。
- CT 只看開工那次 `--set-role --bat-contract 2` 的輸出（D557）；agy 啟動約 0.2 s 就送 `idle`，開工那次一定已收過。

### `hooks:` 提示（H-3）、標題（H-2）

- P2 已做：待辦分頁標頭的 `plugin-outdated` 提示走 agy 版（`hooksStatus.reason.agy-plugin-outdated`，`hooksStatusHint` 依 `agent: 'antigravity'`），`none (agy-plugin-missing)` 也是 agy 自己的句子；縮圖 `🪝✕` 只在 `none` 時顯示（claude 同規則）。P4 只補測試。
- 標題：`towerTerminalTitle` 以分頁 preset 優先 → `Antigravity CLI · Tower`（P1 已涵蓋），P4 只補測試。

### 回合訊息卡（U-87：A）

- 只對 `antigravity-cli` 分頁、`towerContractStatus === 'match'`（宣告 `--bat-contract 2` 的塔台）：OSC `state=done:app=antigravity:msg=<base64>` 的 `msg` 解碼（UTF-8；`decodeAgyTurnMessage`，`src/lib/agy-turn-message.ts`）成該回合最後一則助理訊息，經 `PtyManagerDeps.onAgyTurnMessage` → `TowerCardStore.offerAgyTurnMessage`（`source: 'osc'`），之後與 claude `Stop` hook 的卡片同一條路：收件即 `redactTerminalSecrets`、`TOWER_CARD_MAX_BYTES` 截斷、只在記憶體、PTY 結束 / recovery 清空。長訊息被 agy 截成第一段 → 照實顯示。
- 🔴 其他分頁（codex、claude、agy Worker、非契約 2 的 agy 分頁、agy 的 `blocked` 的 `msg`）照舊**不解碼、不存、不記日誌**：scanner 只有在 PtyManager 要求時（`agyDoneMessages`）才讀 `msg`，連原始 base64 都不經手。
- 去重（`AgyTurnMessageGate`）：agy 每個序列送兩次、回合結束後在輸入框每打一個字就再送一組 `done` → `idle`（T0985 T5）。一個回合一張卡：自上一張卡後有 `working`，或訊息與上一張不同，才算新卡（每個分頁只記雜湊，不記內容）。store 端另有 T0905 的 10 s 去重（key = agy session id）。
- 日誌：只有解不開時記 `[agy-turn] terminal=… done message not decoded (length=n)`；卡片照 T0905 記 `[tower-cards] … card added source=osc bytes=…`，不記內容。
- 已知限制：OSC payload 上限 4096（T0811）；比這長的 `done` 序列整個被丟（狀態也看不到），目前實測 agy 會先把長訊息截短。

### 「以塔台開啟 Antigravity」（D558）

- 新分頁「+」選單：終端 ▸ → 以塔台開啟 Claude〔推薦〕→ **以塔台開啟 Antigravity**（不標推薦）→ 其餘（registry 與舊選單兩條分支都一樣）。registry 列出 `antigravity-cli` 且不可用時停用並顯示原因（同 Claude 塔台的規則；沒列出就不停用）。`ThumbnailBar` `onAddAgyCliAsTower`；i18n `terminal.openAgyAsTower` / `openAgyAsTowerHint`。
- 行為比照 T0644 / T0944：開 `antigravity-cli` 分頁、記 `launchRole: 'tower'`（持久化，⏻ / 還原沿用）、標題經 `setAutoTitle`（`Antigravity CLI · Tower`）。新 session 的啟動命令最後加 `-i /control-tower`（`quoteArgForShell`：`/control-tower` 不需要引號，與 claude 相同），放在自訂參數之後；Windows Git Bash 前面加 T0946 的 `MSYS2_ARG_CONV_EXCL` 前綴。不帶的情況：PTY 仍在跑（還原時沒有啟動命令，T0403）、resume、自訂參數含 `--conversation` / `-r` / `--resume` / `-c` / `--continue`（`userArgsSetAgyResume`）。🔴 不做 `--set-role`（CT 自己宣告）、不注入 `--name`（agy 沒有）。
- 唯一實作：`towerLaunchPrompt({ …, agent: 'antigravity' })` / `agyTowerLaunchCommand`（`src/lib/tower-launch-prompt.ts`，claude 不帶 `agent` 時逐字不變）；`WorkspaceView` 的 `withAgyTowerLaunchPrompt` 只在新分頁、⏻、還原（PTY 已不在）三處接線，新工作區的預設 agent 分頁不經它。找不到 agy 的提示（`isAgyLaunchCommand`）會跳過開頭的 `MSYS2_ARG_CONV_EXCL=…` 前綴。日誌 `[T0993] agy tower tab terminal=… launch prompt added|skipped (<reason>)`。

## agy 的全螢幕模式（T1028）

agy 有兩種畫面模式，BAT 都支援、不替使用者切換。T1028（研究，agy 1.5.20、Windows、隔離實例）與 T1029（滾輪）的實測如下。

### 設定方式

- agy 內 `/config` → 搜尋 `rendering` → `Rendering Mode`：`native terminal (inline)`（預設）或 `full screen (altscreen)`。切換即時生效。
- 對應 `~/.gemini/antigravity-cli/settings.json` 的 `"altScreenMode": "always"`；切回 native 時 agy 刪掉這個鍵（不寫 `"never"`）。外部改檔後，已在跑的 agy 要重開才保證生效。
- `~/.gemini/settings.json` agy 不讀。

### 兩種模式的取捨

| | 一般模式（native，預設）＋ T1026 | 全螢幕（`altScreenMode: "always"`） |
|---|---|---|
| 畫面 | normal buffer；每次 resize agy 以 `CSI 2J`＋`CSI 3J` 從頭重印整段對話（T1024） | alt buffer，agy 開 `?1000h ?1002h ?1003h ?1006h`（xterm `any`＋SGR）；resize 只有 `CSI 2J`、沒有 `CSI 3J` |
| resize | T1026 拉回底部；scrollback 每次被 `CSI 3J` 清掉，啟動 agy 前的 shell 輸出也一起不見 | 永遠停在對話底部（T1028：12 / 12），不閃、不清 shell 輸出（離開 agy 後 normal buffer 還在） |
| 往上看 | xterm 捲軸可以拖、滾輪一格約 6 行、捲離底部時有「捲動至底部」按鈕 | 沒有 xterm 捲軸；滾輪由 agy 自己捲：T1029 起一格約 5 行（見〈滾輪〉）；agy 在輸入框上方顯示 `↓ N lines · M turn` |
| 選取 / 複製 | 直接拖曳 | Shift＋拖曳、Shift＋右鍵開 BAT 選單（T0568 / T0571；agy 的說明也寫「Shift/Option for native selection」） |
| 連結 | 可點（T0713） | 點不開：見 BUG-255（另案處理） |
| BAT 功能 | 都正常 | 都正常（下一節） |

- 建議：長對話、常 resize、在意畫面穩定的人選全螢幕；常往上捲很遠、要點連結的人留在一般模式。

### BAT 功能實測（全螢幕）

- OSC 7501：`working` / `blocked;kind=question` / `done` 都照常（`[turn] started (osc working)`、`blockedReason: question`、回合訊息卡 `source=osc`）；`permission` 未觸發、未測。
- `kind=question` 選單紀錄＋待辦回答的 Esc 交接（T0965）：機制照常；agy 把 Esc 當成「Skip」，所以回答以新訊息送達（既有設計，與全螢幕無關）。T0968 / T1021 未測。
- `--set-role … --bat-contract 2`：`bat-contract: 2`、`agent-menu: ok`。
- 縮圖（T1013 讀可見畫面）：啟動畫面、選單開著、回答後都是合理的最後 8 列。
- 右鍵（追蹤中不開 BAT 選單、Shift＋右鍵開）、Shift＋拖曳選取、選單「貼上」：PASS。
- 滾輪：agy 自己捲、xterm 的 alt viewport 不動；T0917 `reading` 正常切換。

### 滾輪（T1029）

- T1029 前：xterm 每個 wheel 事件只送 1 個回報，agy 每個回報捲 1 行 → 滑鼠一格 1 行。
- T1029 起：agy 分頁（`agentPreset === 'antigravity-cli'`）在全螢幕時由 BAT 送多個回報（T0698 的機制），每 2 行 1 個、每事件上限 6（agy 對一起到達的回報會加速，3 個 → 5 行）。實測一格 5 行（一般模式約 6 行）、Alt＋一格 10 行、連續滑動比一般模式快約 1.2–1.5 倍。換算、校準數據、修改前 / 後對照：[terminal-wheel-reports.md](terminal-wheel-reports.md)〈agy 的全螢幕（T1029）〉。
- helper 派工的 agy Worker 分頁沒有 `agentPreset`，照舊一格 1 行；一般模式（normal buffer）不接管。

### 一般模式的 `clearScrollbackOnResize: false`

- `/config` 找不到，只能手寫在 `settings.json`。設成 `false` 時 resize 不再 `CSI 3J`，shell 輸出會保留，但 agy 每次 resize 仍把整段對話重印進 scrollback，同一段對話在 scrollback 重複出現（T1028：6 次 resize 後 buffer 417 → 934 列）。BAT 不建議、也不替使用者設定。

### plugin 與 `hooks:`

- BAT agy plugin 的 `SessionStart` 在新對話的第一則訊息才跑，所以剛啟動（含 `agy -c` 接續的對話）在送出第一則訊息前 `hooks:` 行是 `none (agy-plugin-missing)`、縮圖 `🪝✕`；送出後變成 `ok (plugin, set 1)`。兩種模式相同（見下方〈已知限制〉第 3 點）。

## 已知限制

- PowerShell 5.1（`powershell.exe`，只在沒有 pwsh 7 時是預設 shell）把含雙引號的參數交給原生程式時不跳脫雙引號：BUG-256 / T1037 起 BAT 對 5.1 分頁改寫信任 JSON（見〈Windows PowerShell 5.1 的信任參數〉）。仍會壞的是 pwsh 7.0–7.2 與 `$PSNativeCommandArgumentPassing = 'Legacy'` 的 pwsh 7.3+（BAT 只看執行檔名）。
- ~~面板一鍵派工的分頁沒有 `MSYS_NO_PATHCONV`：預設 shell 是 Git Bash 時 `/ct-exec …` 可能被改寫~~ → BUG-240 / T0995 已修：面板派工分頁帶 `MSYS_NO_PATHCONV=1`（`controlTowerDispatchEnv`），claude 與 agy 一併，見 [ct-plugin-install.md](ct-plugin-install.md)〈面板一鍵派工〉。
- agy 的 `SessionStart` 在新對話的第一則訊息才跑：啟動後、送出第一則訊息前 `agentSessionId` 是 null，`hooks:` 行是 `none (agy-plugin-missing)`（`--set-role` 在開工第一回合裡執行時已有回報）。
- 沒有 preset 的分頁（在 shell 手打 `agy`）`agentKind` 是 null、plugin 回報不收（`ignored`）；OSC 狀態照常；沒有 `agent-menu: ok`、沒有回合訊息卡。面板一鍵派工的 agy 分頁 T1003 起有 preset（見〈P3〉(d)）；T1007 起由主機組命令（`terminal:panel-dispatch`，與 helper 派工同一個 builder），舊 bat-server 才走〈P3〉(d) 的 payload。
- ~~面板一鍵派工的分頁沒有塔台可綁：權杖 `role=tower`、沒有自動通知、標題 `New Terminal`~~ → BUG-245 / T1007 已改：工作區恰好一個已宣告塔台 → Worker 綁該塔台（worker 權杖、自動通知、該塔台可 `--close-worker`）；沒有或多個 → 受限 Worker（不能派工 / `--set-role` / 回答 / 通知，見 [remote-tower-notify.md](remote-tower-notify.md)）；標題 `<Agent> · Worker · T####`。舊 bat-server 仍是 T1003 的行為。
- agy 的 `ask_question` 多選：BAT 端交接可用 —— 選單紀錄來自 OSC `kind=question`、`menuEscDecision`（`electron/notify-hold.ts`）只看回答的 `U-n` 與 `menu_open.opened_at`，不分單選 / 多選（T1002 T7 實測：BAT 依 `menu_open` 對 agy 多選選單代按 Esc，之後送 `U-3：A、C`，塔台解析成功）。CT 對 agy 多選的作答方式以 CT 規範為準（T1003 依塔台補充改寫，原寫「未支援」）。
- 選單將開的保留（T1021 / T1022）以 `menu_open.opened_at` 起 5 分鐘為上限（`NOTIFY_HOLD_MENU_OPENED_BEFORE_MS`）：agy 塔台寫 `menu_open` 到開選單之間做的事越多，空窗越長（實測 175 s）；超過 5 分鐘才開選單時，回答在 5 分鐘到時照一般條件送出（= T1021 前），選單開了也不送 Esc（`stale`）。CT 6.5.1 起建議「寫完 `menu_open` 立刻開選單」（CT D986）。agy 回合中 60 s 沒有任何輸出時，`AGENT_TURN_QUIET_END_MS` 也會結束回合（使用者 11-30 的日誌 11 個 agy 回合都由 OSC `idle` 結束，沒有一次是它）。
- 縮圖預覽：agy 的主畫面用游標移動原地重畫，`outputPreview` 不是終端模擬，偶爾把兩段併成一行或留下已消失的 spinner 行。
- 遠端視窗的安裝提示一律給 macOS / Linux 指令（SSH 到 Windows 主機時不對）。
- BAT agy plugin 一鍵安裝（T1015）只在本機視窗：遠端視窗（WSL / SSH / Docker）的 agy 在遠端主機，沒有按鈕，要照 README 在遠端主機手動安裝；server bundle 不附帶 plugin。BAT 是在 agy 安裝前就開著時，PATH 上找不到 agy（`agy-not-found`），重開 BAT 後再按。
- 找不到 agy 的判斷靠 shell 的錯誤訊息；其他語系的 shell 訊息不在清單內時不提示（不影響分頁本身）。

## 後續階段（PLAN-071）

- P2（T0988，見上方〈P2〉）：BAT agy plugin（MCP＋hooks）、OSC 7501（`app=antigravity`）狀態、`--wait-started`、`agentKind` / `agentSessionId`、`hooks:` 行、resume。
- P3（T0992，見上方〈P3〉）：helper 派工 `agy --settings <信任 JSON> <自訂參數> -i <prompt>`、worktree 用最終 cwd 信任、ct-config / 安裝偵測 / 面板一鍵派工認得 agy。
- P4（T0993，見上方〈P4〉）：選單紀錄與 Esc 交接、`  agent-menu: ok`、回合訊息卡、「以塔台開啟 Antigravity」。

## 驗證

- 單元測試：`electron/__tests__/antigravity-cli-preset.test.ts`（definition、launch options 只產生 agy 旗標、`gemini-cli` 不變、`--agent` 簡寫）、`src/lib/__tests__/agy-install-hint.test.ts`（renderer preset、外部分頁標題、安裝指令、錯誤訊息樣式含實機 zh-TW pwsh 字串、監看時間窗、觀察者不改變啟動、WorkspaceView 接線 source guard、三個語系字串）。
- P2 單元測試（T0988）：`src/lib/__tests__/agy-p2-pure.test.ts`（agentKind、OSC 對應表含 codex / claude 不變、`agyOscEnv`、版本門檻、`agyResumeArgs`）、`electron/__tests__/agy-osc-version.test.ts`、`electron/__tests__/agy-tab-p2.test.ts`（PtyManager＋handler：env 只給 Windows agy 分頁、啟動時 osc / none、kind 對應與輸入不清除、plugin 回報只收 agy 分頁、`agentKind` / `agentSessionId` 三種 runtime＋towers 不給 id＋結束紀錄、`hooks:` 三種值、`claude-sessions.json` 的 kind 與舊檔、resume、通知保護不送 Esc、builder、接線 source guard）、`scripts/__tests__/bat-agy-plugin.test.mjs`（plugin 檔案、launcher 靜默、hook 不輸出、hook 組版號一致、不進安裝檔）。
- BUG-256 單元測試（T1037）：`src/lib/__tests__/agy-dispatch-ps51-bug256.test.ts`（`isWindowsPowerShell`、`"` 跳脫規則、5.1 命令字串、以 5.1 傳參＋`CommandLineToArgvW` 模型還原 JSON（空白、`'`、中文、NBSP、全形空白、U+0085、UNC）、pwsh 7 / cmd / posix 與不帶欄位時不變、自訂 `--settings` / 沒有 cwd）、`electron/__tests__/agy-ps51-dispatch-bug256.test.ts`（helper 派工以解析出的 shell 判斷、寫進 PTY 的命令；pwsh 7 / cmd / sh 逐字為 T0992 命令；claude / codex 不受影響；面板派工與面板 prompt 只在 5.1 帶 `windowsPowerShell`、renderer 轉給 builder）。
- P3 單元測試（T0992）：`electron/__tests__/agy-worker-dispatch-p3.test.ts`（命令順序與 pwsh / posix / cmd 引號、信任 JSON 只一項、自訂 `--settings` 跳過、不加 `--name` / MCP / 權限旗標、`--agent` 解析、`-i` 給 `--prompt`、worktree 用 prepare 後的 cwd 且只記一次日誌、prepare 失敗、claude / codex 不變、H-9 三處）。
- 實機：上表；以隔離實例（`--runtime=e2e-…`，自己的 userData 與 Terminal Server）執行，不碰使用者正在用的 BAT。
- P4 單元測試（T0993）：`electron/__tests__/agy-tower-p4.test.ts`（選單紀錄的開關與 codex / claude 不開、agy 塔台的 Esc 交接含 `menu_open` / 非契約 2 / 權限詢問不送、`agentMenuReady` 與 `--set-role` 回答、OSC `done` 訊息卡一回合一張與 🔴 其他分頁不解碼不記日誌、解碼與去重、啟動參數與 Git Bash 前綴、H-2 標題、H-3 提示鍵）、`electron/__tests__/bat-terminal-set-role.test.ts`〈agent-menu line〉（位置、沒有 `none`、舊呼叫不變）、`src/components/__tests__/agy-tower-entry-t0993.test.tsx`（選單順序兩條分支、停用、點擊、三語系、WorkspaceView 接線 source guard、待辦標頭的 agy 提示）；`electron/__tests__/agy-tab-p2.test.ts` 的通知保護測試改成 P4 的行為（送一次 Esc）。
