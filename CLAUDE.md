# CLAUDE.md - Project Guidelines

## CLAUDE.md 撰寫規則（T0595）

- 本檔每個 session 都會載入。Claude Code 的上限是 150k 字元（超過會警告，可能被截斷），目標 ≤ 100k。
- 新功能 / 新契約在本檔只寫：一兩句用途、必守規則（原文）、唯一實作位置（檔案 / 函式名）、改這個功能前一定要知道的不變式、一行連到 `docs/agent-guide/<主題>.md`。每節以 3–12 行為原則。
- 細節（契約表、參數、exit code、日誌格式、實測數據、已知限制、驗證清單、歷史原因）寫進 `docs/agent-guide/`，索引在 [docs/agent-guide/README.md](docs/agent-guide/README.md)。改功能時兩邊一起更新。
- `##` 標題不改名：工單與 `_ct-workorders/_local-rules.md` 以「CLAUDE.md『<小節標題>』節」引用。必守規則在本檔與 docs 檔各留一份。

## No Regressions Policy

- **NEVER** break existing features when implementing new ones.
- Before committing, verify ALL existing features still work — not just the new changes.
- Run the build (`npx vite build`) to confirm compilation succeeds.
- When modifying shared code (stores, IPC handlers, types), trace all consumers to ensure nothing breaks.

## Frontend unit tests

- 框架：vitest + jsdom + React Testing Library + jest-dom（T0307b 引入）
- 執行：`npm run test:unit`（一次跑完）/ `npm run test:unit:watch`（watch mode）/ `npm run test:unit:ui`（UI mode）
- 測試檔位置（以 `vite.config.ts` 的 `test.include` 為準）：`src/**/*.test.{ts,tsx}`、`src/**/__tests__/**/*.{ts,tsx}`、`electron/__tests__/**/*.test.ts`、`electron/remote/__tests__/**/*.test.ts`、`electron/remote-tools/__tests__/**/*.test.ts`、`scripts/__tests__/**/*.test.mjs`，以及 `tests/` 底下逐檔列出的 5 個 `bat-*.test.mjs`。
- 🔴 新測試一律放 vitest 收得到的位置，不要再放進 `tests/`（D177）。
- `npm run test:legacy`（`scripts/run-legacy-tests.mjs`，T0685）：跑 `tests/` 底下 vitest 不收的舊測試；node:test 檔一次 `tsx --test --test-timeout=60000`，自寫 harness 逐檔 `tsx`（每檔 180 s 上限）。自動找檔，不跑的檔案（probe、互動式、Playwright、mock）列在腳本的 `EXCLUDED` 並註明原因。`tests.yml` 在 unit tests 之後跑它。
- 設定：`vite.config.ts` 內的 `test` 區塊；setup 檔 `vitest.setup.ts`（auto-import jest-dom matchers）
- Node 25+ 的全域 `localStorage` / `sessionStorage`（T0712）：vitest 的 jsdom 環境跳過 global 已有的 key，測試會讀到 Node 的 `undefined`；`vitest.setup.ts` 把兩者改指 jsdom window 的 storage（Node 24 等效、node 環境的測試檔不動）。🔴 不要改用 `--no-webstorage`：Node 24 不認得這個旗標（`process.allowedNodeEnvironmentFlags` 沒有它），放進 `NODE_OPTIONS` 會讓 Node 直接結束。
- Electron binary（T0898 / BUG-218）：`test.globalSetup`（`electron/__tests__/helpers/electron-binary-global-setup.ts`）在 worker 開始前補齊 Electron binary：Electron 42+ 的 `index.js` 在第一次 `require('electron')` 時同步下載，多個 worker 同時下載會讓 RemoteServer / headless e2e 的 `beforeAll` 逾時（CI 已先跑 `install.js`，這裡變成 no-op）。🔴 測試若起 codex `app-server`，加 `-c features.plugins=false`（否則留下 `git ls-remote` 佔住暫存 `CODEX_HOME`）。
- e2e（playwright）獨立：`npm run test:e2e`，不與 unit test 混跑
- 測試若用 fake timers，不要用 `vi.waitFor` 等待 socket / IPC 事件：vitest 在 fake timers 下每次輪詢都會 `advanceTimersByTime(interval)`，會偷跑被假造的 interval（T0508，`helper-connection-hygiene.test.ts` 改用事件驅動的 `until()`）。真實 socket 的 heartbeat 測試只假造 `setInterval` / `clearInterval`，再以 `vi.advanceTimersByTime` 逐拍推進。

## Type check

- `npm run typecheck`（= `tsc --noEmit -p .`）：只涵蓋 `src/`（`tsconfig.json` 的 `include`），基線 **0**（T0486 清零 BUG-061）。改 `src/**` 的工單驗收寫「`npm run typecheck` = 0」。
- `npm run typecheck:electron`（= `tsc --noEmit -p tsconfig.node.json --composite false --target ES2022`）：涵蓋 `electron/**` + `vite.config.ts`，基線 **0**（T0496 清零，原 77）。旗標只用於型別檢查：`--target ES2022` 消除未設 target 造成的 TS2802、`--composite false` 消除 composite file-list 的 TS6307；**不要**把 `target` 寫進 `tsconfig.node.json`（vite / esbuild 會經 root `references` 讀它，`useDefineForClassFields` 預設值隨 target 變動，可能改變 electron 產物語意）。改 `electron/**` 的工單驗收寫「`npm run typecheck:electron` = 0」。
- `registerHandler`（`electron/remote/handler-registry.ts`）是泛型：handler 可宣告具體參數型別，但 IPC / remote frame 參數**不在執行期驗證**，需要防禦的 handler 自己收窄。
- vite build（esbuild）與 vitest 只轉譯、不做型別檢查；兩個 typecheck 都要另外跑。
- CI：`pre-release.yml` / `release.yml` 的 `typecheck` job 依序跑 `npm run typecheck`、`npm run typecheck:electron`（`npm ci --ignore-scripts` 即可，T0496 實測），任一失敗 → build / release skipped（見「Packaging / Release 前置檢查」的 **Typecheck gate**）。
- 測試關卡（T0686）：同兩個 workflow 的 `tests` job 呼叫可重用的 `tests.yml`（`test:unit` → `test:legacy`），也列在 `build.needs`，失敗 → build / release skipped；手動試跑仍可 `workflow_dispatch` `tests.yml`（見「Packaging / Release 前置檢查」的 **Test gate**）。

## Logging

- **Frontend (renderer)**: Use `window.electronAPI.debug.log(...)` instead of `console.log()`. This sends logs to the electron main process logger, which writes to disk.
- **Backend (electron)**: Use `logger.log(...)` / `logger.error(...)` from `./logger`.
- Do NOT use `console.log()` for debugging — use the logger so logs are persisted and visible in the log file.
- **Log file location**: `<appData>/BetterAgentTerminal/Logs/debug-<YYYYMMDD-HHMMSS>.log`（每次啟動一檔；啟動時保留 14 天內的全部、另至少保留最近 10 個一般啟動的檔，總大小 100 MiB / 200 檔上限，第二實例與安裝程式結束請求的檔改名 `debug-<stamp>.second-instance.log` / `.installer-quit.log`、不佔 10 個名額（BUG-261 / T1045，`LOG_RETENTION` / `selectLogsToDelete` / `markAuxiliaryInstance`）；`electron/logger.ts`）。`<appData>`：Windows `%APPDATA%`、macOS `~/Library/Application Support`、Linux `~/.config`。磁碟日誌**預設開啟**（Settings → Advanced → Debug Logging 可關 / 調等級），與 `BAT_DEBUG` 無關（`BAT_DEBUG` 只控制 `isDebugMode` 的 debug UI，`electron/preload.ts`）。userData 根部若有舊版留下的 `debug.log`，啟動時搬到 `Logs/debug-legacy-<stamp>.log`。
- **啟動期日誌（T0485）**：`electron/app-paths-bootstrap.ts` 在 `setPath('userData')` 後立即 `logger.init`，並呼叫 `installEarlyCrashCapture()`（`electron/early-crash-log.ts`）。**不得**在 main.ts handler 之前註冊 `uncaughtException` / `unhandledRejection` listener：前者會關掉 Electron 預設錯誤對話框，後者會抑制 rejection warning。
- **單一 userData 目錄**（BUG-119，T0480 起）：所有資料在 `<appData>/BetterAgentTerminal[-runtime-<N>]/`。**開發規則**：① `app-paths-bootstrap` 必須維持 `main.ts` 的**第一個** import，且它只 import `electron` / `path` / `./userdata-migration` / `./logger` / `./early-crash-log` / `./early-path-fix`（`electron/__tests__/app-paths-bootstrap-order.test.ts` 靜態守住）；② 任何模組**不得在 import 期**呼叫 `app.getPath('userData')`（含模組層級單例的建構子），一律在函式內 lazy 取值（範本：`snippet-db.ts` 的 `dataPath` getter）。
- **GPU 狀態日誌 `[gpu]`（T0533 / BUG-136）**：`electron/gpu-status-log.ts`，只記錄、不改任何繪圖行為；判讀方式見 docs。T0669（BUG-164）：macOS 預設 `--disable-skia-graphite`（`decideSkiaGraphite`，逃生口 `BAT_SKIA_GRAPHITE=1`；🔴 不得改成第二個 `disable-features`）、GPU 崩潰後可見終端重建，見 [docs](docs/agent-guide/logging.md)。
- **Helper scripts 的 userData**（T0481）：本機 PTY 注入 `BAT_USER_DATA`（`electron/pty-manager.ts` `localHelperEnv()`）；`scripts/_bat-cert.mjs` / `scripts/_bat-logger.mjs` 解析順序：明確 override → `BAT_USER_DATA` → 舊推測。
- **`bat-scripts.log` 啟動時輪替**（T0732 / BUG-179，D198）：本機主行程（`<userData>/Logs`，`app.whenReady` 開頭）與 headless bat-server（`<dataDir>/Logs`，`start()` 取得鎖後）啟動時各做一次：> 10 MiB 改名 `bat-scripts-<YYYYMMDD-HHMMSS>.log`、只留最近 3 份（依檔名時間戳）；改名 / 刪除失敗只記一行 debug log、下次啟動再試，🔴 不丟例外、不在 append 路徑檢查、不改 helper 寫入。唯一實作 `rotateBatScriptsLog`（`electron/bat-scripts-log-rotation.ts`），細節見 docs。
- **PTY env 唯一組裝點**（T0525 / BUG-131）：`PtyManager.buildPtyEnv()`（`electron/pty-manager.ts`）供首次建立、`pty:restart`、Terminal Server recovery 共用。新增 env 一律改這個函式，不要在分支內聯。`BAT_REMOTE_PORT` / `BAT_REMOTE_TOKEN` 只來自 host 的 `helperEnv`（T0575）。BUG-239 / T0995：繼承來的 Claude session 身分（12 個固定名稱，唯一實作 `electron/claude-session-env.ts`）不進分頁、Terminal Server / holder 啟動 env、headless（`isHeadlessScrubbedEnvKey`）與面板 `sdkSpawnEnv`；🔴 使用者設定類（`CLAUDE_CONFIG_DIR` 等）保留、日誌只記名稱，見 docs。
- **Terminal Server 端的 PTY env**（T0705）：server 以 `buildServerPtyEnv`（`electron/terminal-server/server.ts`）疊 env：server 自己的 `process.env` 先去掉 `TERMINAL_SERVER_OWN_ENV_KEYS`（`BAT_IDLE_TIMEOUT_MS` / `BAT_SCROLL_BUFFER_LINES`），再疊 host 傳來的 env（優先）。main fork server 時新增 server 專用 env，若 PTY 內程式不讀，一併加進該清單。
- **塔台派工落點**（T0523 / BUG-129）：落點以 `--notify-id` 塔台所屬工作區為準（`electron/dispatch-workspace.ts`），`--workspace` 為 fallback；cwd 檢核 `checkDispatchCwd`（T0527，cwd 只做檢核，不是落點規則）；`--agent` 簡寫 `normalizeAgentAlias`（`electron/terminal-command-handlers.ts`）。
- 完整說明（日誌位置細節、early crash capture、`[gpu]` 判讀、userData migration、helper env 解析順序、派工 cwd 檢核規則）：[docs/agent-guide/logging.md](docs/agent-guide/logging.md)

## Detached workspace 視窗的持久化（T0453 / T0491）

- detached 視窗沒有自己的 registry entry：`workspace:load` 回父視窗 entry（`loadDetachedWorkspace`，`electron/main.ts`），`workspace:save` 只把該 detached workspace 的終端清單合併進父 entry（`saveDetachedWorkspaceTerminals`，`electron/window-registry.ts`）。🔴 不要改回「detached store 覆寫父 entry」（BUG-113 前的問題）。
- detach 期間終端清單歸 detached 視窗所有（`DetachedTerminalOwners`）；關閉後 main 先 `windowRegistry.whenIdle()` 再送 `workspace:reattached`，父 renderer 以 `workspace:adopt-detached` 取回。
- `WindowRegistry` 的寫入共用一個序列化佇列；同一 entry 的讀改寫請用 `updateEntry`，不要 `getEntry` → 改 → `saveEntry`。
- 關窗前 flush（T0504）：`flushBeforeClose` / `createRendererFlusher`（`electron/renderer-flush.ts`）。🔴 live 的 detached 視窗在自己的 `closed` 之前不得從 `detachedWindows` / `detachedWindowRecords` 移除（否則它的 flush-save 會被當成未知 sender 丟棄）；`workspace:reattach` 與最後一個主視窗關閉都只 `close()`。
- 再 detach（T0508）：遇到同 workspace 的視窗還在關閉（`DetachedTeardowns`）會先等它結束；🔴 等待迴圈最後一次檢查到 `detachedWindows.set()` 之間不得有 await。
- detached 的「開啟設定」經 `workspace:open-settings-in-parent`（`electron/detached-open-settings.ts`）。🔴 不要改成在 detached 視窗開 Settings：`settings.json` 由各 renderer 以整份記憶體副本 `save()`，main 沒有變更廣播，多一個編輯者會互相覆寫。
- 完整規則、quit 對話框互動、驗證清單：[docs/agent-guide/detached-workspace.md](docs/agent-guide/detached-workspace.md)

## 工作區層級 Agent / 啟動參數（PLAN-040 / T0529，D142）

- 資料：`Workspace.defaultAgent` / `Workspace.agentCustomArgs`（`src/types/index.ts`），入口 `src/components/WorkspaceEnvDialog.tsx`，store `setWorkspaceDefaultAgent` / `setWorkspaceAgentCustomArg`（每次變更立即 `save()`）。
- 查找順序唯一實作 `src/lib/agent-launch-settings.ts`（renderer 與 main 共用，不要在 consumer 內聯）：預設 agent = 工作區 → Settings → `claude-code`（D140，不得改成沿用塔台自己的 agent）；啟動參數以 preset 為單位，工作區有 key（含空字串）即整串取代全域。
- consumer 一律經 `workspaceStore.getEffectiveDefaultAgent()` / `getEffectiveAgentArgs()`。🔴 不要再直接用 `settingsStore.getAgentCustomArgs` 或 `workspace.defaultAgent || settings.defaultAgent`（`src/components/__tests__/workspace-settings-dialog.test.tsx` source guard）。
- helper 派工套用落點工作區的生效參數（main 讀 `findWorkspaceAgentSettings`，`electron/dispatch-workspace.ts`）；raw command 模式不加參數；detached 視窗唯讀；headless 派工沒有工作區層級。
- 完整規則、遠端行為、驗證清單：[docs/agent-guide/workspace-agent-launch.md](docs/agent-guide/workspace-agent-launch.md)

## Antigravity CLI（agy）分頁（PLAN-071 P1 / T0986）

- 用途：preset `antigravity-cli`（顯示名 `Antigravity CLI`，指令 `agy`，選單在 Gemini CLI 之後）；BAT 不內嵌 agy（D535），用系統安裝的 `agy`。
- 🔴 `gemini-cli` 不動、不改指 `agy`；agy 不認得的旗標一律 exit 2，launch options 只對應 agy 真有的旗標（`--mode accept-edits|auto|plan`、`--sandbox`、yolo = `--dangerously-skip-permissions`），唯一實作 `buildLaunchCommand` 的 `antigravity-cli` 分支與 `ANTIGRAVITY_MODES`（`electron/agent-runtime/agent-registry.ts`）。
- `--agent agy` / `antigravity` → `antigravity-cli`（`normalizeAgentAlias` 的 `AGENT_COMMAND_ALIASES`）；外部分頁標題 `KNOWN_AGENT_COMMANDS.agy`。
- P2（T0988，契約 H-1 / H-3 / H-4 (a)(b) / H-5，🔴 欄位與字串不得單方更改）：OSC 7501 `app=antigravity` 的 `kind=permission` / `question` → 同名 `blockedReason`（其他 `input`；codex / claude 照舊 `input`，`parseProgramStatusPayload`），osc 狀態只由 OSC / PTY 結束 / recovery 清；Windows agy 分頁 env `AGY_CLI_OSC7501=on`（`agyOscEnv`，經 `buildPtyEnv`）；`agy --version` ≥ 1.4.0 → 啟動即 `osc`（`createAgyOscVersionCheck`）；`agentKind` / `agentSessionId`（`agentKindOfPreset`，towers 不給 id）；`plugins/bat-agy/`（隨安裝檔附帶，只在使用者按待辦分頁的「安裝」時安裝，`electron/agy-plugin-install.ts`，T1015；只 `SessionStart` / `PreInvocation` / `Stop`、不輸出、MCP 不寫權杖，回報 `origin: 'agy-plugin'` 只收 agy 分頁）；`hooks: none (agy-plugin-missing)`；resume `agyResumeArgs`。見 docs「P2」。
- 找不到 agy：唯一實作 `src/lib/agy-install-hint.ts`（經 `setLaunchCommandObserver` 唯讀觀察 `sendLaunchCommand`，比對分頁輸出），`WorkspaceView` 顯示官方安裝指令 toast；🔴 不寫 PTY、不安裝、不下載、不記錄輸出，觀察者不得改變啟動命令 / 延遲 / 寫入路徑。
- P3（T0992，契約 H-6 / H-7 / H-9，🔴 不得單方更改）：agy 派工 = `agy --settings '{"trustedWorkspaces":["<spawn cwd>"]}' <自訂參數> -i <prompt>`（信任只放命令列；Windows PowerShell 5.1 分頁的信任 JSON 依 Windows 命令列規則跳脫，`isWindowsPowerShell`，T1037 / BUG-256；自訂參數有 `--settings` → 不加；不加 `--name` / MCP / yolo 權限旗標）；worktree 派工在 `ctWorktree.prepare` 之後用最終 cwd 重組（`agyCommandForCwd`）；唯一實作 `buildAgyPromptCommand`（`src/lib/agy-dispatch-command.ts`），面板一鍵派工與 ct-config / `detectCtInstalls` 也認得 agy。面板派工的 agy 分頁記 `agentPreset: 'antigravity-cli'`（BUG-242 / T1003：renderer `controlTowerDispatchAgent`、main `panelDispatchAgentPreset`；🔴 helper 的 create-with-command payload 一律不收、只收 `antigravity-cli`）；T1007 起面板派工由主機以 helper 同一個 builder 組命令（`terminal:panel-dispatch`），上述 payload 只剩舊 bat-server 的 fallback。見 docs「P3」。
- P4（T0993，契約 H-2 / H-3 / H-4 (c)(d)(e)＋U-87：A＋D558，🔴 字串與條件不得單方更改）：agy OSC `kind=question` 開選單紀錄（下一個 OSC 狀態關閉，`observeCodexState`），T0965 / T0968 的 Esc 不改程式、直接適用契約 2 agy 塔台（P2 的 `questionFromOsc` 已移除）；`--set-role --bat-contract` 在 `hooks:` 行後印 `  agent-menu: ok`（agy 分頁且收過 `app=antigravity` OSC，`PtyManager.agentMenuReady`；claude / codex 永不印、沒有 `none`）；契約 2 agy 塔台的 OSC `done` `msg` 解碼成回合訊息卡（`decodeAgyTurnMessage` / `AgyTurnMessageGate`，一回合一張，`offerAgyTurnMessage`）；「+」選單「以塔台開啟 Antigravity」（Claude 塔台之後、不標推薦，`launchRole: 'tower'`，新 session 加 `-i /control-tower`：`towerLaunchPrompt({ agent: 'antigravity' })` / `agyTowerLaunchCommand`）。見 docs「P4」。
- agy 讀 `AGENTS.md` / `GEMINI.md`，不讀 `CLAUDE.md`（U-88：只說明，不替使用者加檔）。
- 完整選項表、提示規則、實機紀錄、已知限制、後續階段：[docs/agent-guide/antigravity-cli.md](docs/agent-guide/antigravity-cli.md)

## Worker 分頁回收（PLAN-041 / T0535，D144；等安靜 T0545，D145）

- **契約**（PLAN-041「介面契約」，CT-T011 依此撰寫，不得單方更改）：`node "$BAT_HELPER_DIR/bat-terminal.mjs" --close-worker T#### --notify-id "$BAT_TERMINAL_ID" [--delay-ms <n>]`；exit `0` 已排程 / `3` NOT_FOUND / `4` NOT_OWNER / `5` AMBIGUOUS / `6` BUSY（只留供舊 BAT 相容）/ `1` 用法錯誤、連線失敗、BAT 太舊。
- 唯一實作：`terminal:close-worker` → `WorkerCloseScheduler`（`electron/close-worker.ts`），本機與 headless 共用；只由 helper 經 RemoteServer 呼叫。不加 Settings 開關（D144）。
- 等安靜（T0545 / D145）：延遲期間的輸出不取消；到期後等連續安靜 `CLOSE_WORKER_IDLE_MS` = 5 s，最多再等 `CLOSE_WORKER_MAX_QUIET_WAIT_MS` = 60 s。只有排程後的使用者輸入取消；終端自動回應（`isTerminalAutoReply`，T0551）不算輸入。
- 歸屬：Worker 的 `customEnv.BAT_TOWER_TERMINAL_ID`；BAT 重開後經 `withSavedWorkerOwnership`（`electron/worker-ownership.ts`，T0537）以已存分頁判斷。歸屬只來自 BAT 視窗存的資料，不接受請求參數宣告。
- 關閉路徑：`App.tsx` `ownsTerminalForCloseRequest` → `workspaceStore.closeTerminalNow(id, { cleanWorktree: false })`；✕ 也走 `closeTerminalNow`；縮圖中鍵同 ✕（T1054，經 `WorkspaceView.handleCloseTerminal`，確認規則不變，見 docs）。🔴 改 ✕ 行為時同步看 `src/stores/__tests__/workspace-store.closeTerminalNow.test.ts`（含 T0535 前邏輯的對照與 source guard）。
- 分頁標示與手動批次關閉（T0538）：已回報比對唯一實作 `findReportingWorkers`（`src/stores/workspace-store.ts`）；批次關閉的頁內確認 `.worker-batch-close-dialog`（列出工單編號 + 標題，🔴 不得改用 `window.confirm`）。
- 等使用者 / 等塔台答覆（T0609 / BUG-153）：Worker 標籤 ⚠️（hook `blocked`，T0623 起含 codex `input`）/ `?`（塔台問題，或舊 CT 通知結尾 `提問` → `workerQuestion`）/ `✓`，提問與 blocked **不計入**批次關閉；判斷唯一實作 `workerAttention`（`src/lib/terminal-attention.ts`），主行程推送 `terminal:attention-changed`（`TerminalAttentionNotifier`，`electron/terminal-attention.ts`，只含狀態欄位、不含問題內容）。
- 等待使用者提示（T0735 / D200 / D202 / D203）：⚠️ 擴及所有分頁的縮圖與工作區列表（列右側、「工作區」頁籤標題、收合窄列），等待結束未看過留淡化 ⚠️；判斷唯一實作 `waitingForUser` / `waitingSummary` / `nextWaitMemory`（`src/lib/terminal-attention.ts`），淡化狀態在 `terminal-attention-store.ts`（只在記憶體），元件 `WorkspaceWaitingBadge.tsx`；取回焦點的那次點擊切到別的分頁時，原 active 分頁的淡化保留（T0774 / BUG-193 / D216，閘門 `createFocusRegainGate`，常數 `FOCUS_REGAIN_*`）；detached 視窗的工作區（T0761 / D212）：detached 視窗自己算彙總（`DetachedWaitingReporter`）經 main 轉給父視窗，主視窗只在有等待 / 淡化時多一列（列表照舊隱藏已分離工作區），點擊經 `workspace:focus-detached-terminal` 帶出 detached 視窗並切分頁，見 docs。Claude Agent 面板（T0762）：權限卡 / AskUserQuestion 卡經 `claudePanelWaitingReason` → `setPanelWaiting`（store 與主行程推送分開存，`getTerminalAttention` 經 `pickTerminalAttention` 合併），🔴 不另寫判斷、不改權限流程，見 docs。遠端視窗重連後依 server 現況對帳（T0749 / BUG-182）：唯一實作 `registerAttentionSnapshotHandler`（`electron/terminal-attention.ts`）/ `reconcileTerminalAttention`（`terminal-attention-store.ts`），見 docs。
- 回報後又在執行（T0694 / D180）：Worker 回報後又開始新回合 → `↻`（`resumed`），**不計入**批次關閉，回合結束回到 `✓`；回合信號唯一實作 `TerminalBlockedTracker`（claude `user-prompt-submit` / `stop`、codex OSC `working` / `idle`，60 s 無輸出備援，經 attention 的 `busy` 推送），「回報之後」以 renderer 收到事件的順序判斷（`isWorkerResumedAfterReport`，`src/stores/terminal-attention-store.ts`）。🔴 不得拿主行程 / 遠端主機的時間與 `reportedAt` 比。
- 外部建立分頁的標題（T0553）唯一實作 `externalTerminalTitle`（`src/lib/external-terminal-title.ts`）；使用者改名後一律不動。
- 完整契約、取消規則、日誌、已知限制、遠端 headless、驗證清單：[docs/agent-guide/worker-tab-recycle.md](docs/agent-guide/worker-tab-recycle.md)

## worktree 隔離派工（PLAN-047 W1 / T0583，D150 / D152）

- **契約**（T0583「介面契約」，CT-T015 / CT-T016 依此撰寫，不得單方更改）：派工 `bat-terminal.mjs … --skill ct-exec|ct-done --workorder T#### --isolation worktree`；回收 `bat-terminal.mjs --close-worker T#### --notify-id … [--delay-ms n] [--worktree keep|remove|archive]`。失敗 → `WORKTREE_FAILED`、helper exit **7**、不建立分頁。不帶 `--isolation` = 不隔離（D152 預設關）。
- 唯一實作 `electron/ct-worktree.ts` `CtWorktreeService`（本機與 headless 共用、不 import electron）；位置 `<主 checkout 上層>/.bat-worktrees/<主 checkout 目錄名>/<T####>`（`ctWorktreeLocation`），分支 `ct/<T####>`。與 `WorktreeManager`（Agent 面板）無關。
- git 一律 `execFile('git', [...])` + timeout，`GIT_TERMINAL_PROMPT=0`。🔴 **Windows 一律帶 `-c core.longpaths=true`**（T0583 實測 git 2.56.0.windows.2：worktree 內路徑 > 260 字元時，沒帶旗標的 `worktree add` 以 `Filename too long` 失敗且**分支已建立**；`status` / `worktree remove` 把長路徑檔看成已刪除，乾淨的 worktree 會被當成髒的而不刪）。
- 派工流程（`createWithCommand`，`electron/terminal-command-handlers.ts`）：參數 / cwd 檢核 → Recovery create hold → 建立 / 沿用 worktree → `ptyManager.create`；隔離派工不經 `invokeHandler`；`terminal:create-with-command` 帶 `isolation` 一律拒絕。`CT_HOME` / `CT_WORKTREE` / `CT_WORKTREE_BRANCH` / `CT_WORKTREE_BASE` 由主行程加，呼叫者 `customEnv` 的同名鍵被丟掉。
- 回收清理在分頁實際關閉後才做（`WorkerCloseScheduler` 的 `cleanupWorktree` dep）；`remove` 不加 `--force`，有未提交 / 未追蹤變更不刪；`archive` 改名 `ct-archive/<T####>`。BAT 不合併、不跑依賴安裝（D152）。
- 完整契約、命名規則、輸出、持久化、已知限制、驗證清單：[docs/agent-guide/worktree-isolated-dispatch.md](docs/agent-guide/worktree-isolated-dispatch.md)

## worktree 狀態查詢（PLAN-047 W1 / T0585）

- 用途：塔台決定合併順序 / 能否 `--ff-only` / 是否派合併工單（D150：BAT 只提供唯讀信號，不合併）。唯一實作：git 查詢 `CtWorktreeService.status` / `statusFromGit`（`electron/ct-worktree.ts`），handler `registerWorktreeStatusHandler`（`electron/worktree-status-handlers.ts`），本機與 headless 共用；只供 helper 經 RemoteServer 呼叫。
- **契約**（T0585「介面契約」，T0584 的 `bat_worktree_status` 與 CT 依此撰寫，不得單方更改）：channel `worktree:terminal-status`，參數 `{ terminalId?, workorder? }`（擇一；都沒給 = 自己）；helper `"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-terminal.mjs" --worktree-status [<T####> --notify-id "$BAT_TERMINAL_ID"]`，stdout 一行 JSON，exit `0` / `3` NOT_FOUND / `4` NOT_OWNER / `5` AMBIGUOUS / `1` 其他。
- 範圍沿用 `authorizeHelperQueryTarget`（T0582）。分頁關閉後（T0589）依序 `live` → `exited`（結束紀錄 10 分鐘 / 32 筆）→ `git`（只限 `workorder` 參數 + tower 權杖 + 呼叫者 PTY 仍在執行），回傳 `source` 標明來源。
- 唯讀：只有 `merge-tree --write-tree` 寫入物件庫，`status` 帶 `--no-optional-locks`；不 checkout / merge / commit / 改分支。
- 給合併判準（CT-T016）：可直接 `git merge --ff-only ct/T####` 的條件 = `behind == 0` 且 `dirty` 為空；其餘判斷見 docs。
- 完整欄位、`affects_files` 解析、快取、耗時、已知限制、驗證清單：[docs/agent-guide/worktree-status.md](docs/agent-guide/worktree-status.md)

## 塔台分頁標題（T0562，D147）

- **契約**（T0562「介面契約」，CT-T013 依此撰寫，不得單方更改）：`"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-terminal.mjs" --set-role tower [--mode yolo|ask|off|on] [--terminal-id <id>] [--agent <id>]`；exit `0` 已處理 / `3` NOT_FOUND / `1` 其他；不帶 `--mode` 不清除已記錄的模式。
- 主行程 `terminal:set-role`（`electron/terminal-role.ts` `setTerminalRole`，本機與 headless 共用）把 `role` / `towerMode` 記在 `PtyInstance` 並送 `terminal:role-changed`；主行程不判斷標題。
- yolo 判定唯一實作 `PtyManager.isYoloTerminal(id)`：塔台宣告優先，否則看 `customEnv.CT_MODE`。宣告記在主行程 `PtyInstance`；BAT 重開、Terminal Server 存活時（T0949 / BUG-230）只有**同一個 PTY 程序**接回才還原（`<userData>/tower-roles.json` 存宣告與宣告時的 pid，清單 pid 相同才放回並送 `terminal:role-changed`；⏻ 重啟、recovery 重建、新 PTY、「重新開始」不還原；視窗 `did-finish-load` 時重送目前的塔台；那次早於 React 的監聽，所以 renderer 在工作區載入後再以本機 IPC `terminal:resend-tower-roles` 要一次，T1025 / BUG-254，🔴 不是 helper channel、不 proxied）。唯一實作 `TowerRolePersistence` / `decideTowerRoleRestore`（`electron/terminal-role.ts`），`main.ts` 只接線；🔴 宣告只來自主行程自己的存檔、`--set-role` 契約不變、hooks 狀態不還原；見 [docs](docs/agent-guide/tower-tab-title.md)「接回後還原宣告」。
- 標題唯一實作 `src/lib/tower-terminal-title.ts`（`<Agent 顯示名> · Tower`），只在 `isDefaultTerminalTitle` 為真時套用（使用者命名優先）。🔴 BAT 程式碼替分頁命名一律用 `workspaceStore.setAutoTitle`；`renameTerminal` 專指使用者改名（`MainPanel` 雙擊），會清掉 `autoTitle`（`workspace-store.towerRole.test.ts` source guard）。
- BAT ↔ CT 契約 v2 版本閘門（PLAN-068 W0 / T0903，R11）：`--set-role tower --bat-contract <n>` → stdout 多 `  bat-contract: 2`，值記在 `PtyInstance.towerContract`（不持久化），查詢 / `role-changed` 多 `towerContract`，不符時縮圖 `CT↑` / `BAT↑`＋P-1 / P-2 toast；PLAN-068 所有功能以此判斷。🔴 不帶 `--bat-contract` 的舊呼叫，請求 / stdout / stderr / exit code 逐字不變；T0788 的對話框保護不綁版本。判定唯一實作 `towerContractStatus`（`src/lib/tower-contract.ts`），renderer `src/stores/tower-contract-store.ts`；見 [docs](docs/agent-guide/tower-tab-title.md)「BAT ↔ CT 契約 v2 版本閘門」。
- 完整契約、預設標題清單、遠端行為、驗證清單：[docs/agent-guide/tower-tab-title.md](docs/agent-guide/tower-tab-title.md)

## 用量限制自動繼續（PLAN-044 / T0566，D148）

- 規格（D148）：只對 yolo 分頁自動動作，Settings 開關**預設關**（關閉時完全不偵測、不提示、不送）。Codex：重置後輸入 Settings 文字（預設 `繼續`）+ Enter；非 yolo 分頁只提示。
- **claude**：🔴 **絕不送文字**（CLI 2.1.234 起內建 `autoContinueAtUsageLimit`，雙送會產生兩個續行 turn）。
- 辨識唯一實作 `src/lib/usage-limit.ts`（main / headless / renderer 共用、不 import electron / DOM）；句型取自 CLI 二進位、無實測樣本，CLI 改字串時需同步改此檔與測試。
- 排程 `UsageLimitContinueScheduler`（`electron/usage-limit-continue.ts`，本機與 headless 共用）；使用者輸入取消；連續自動送出上限 2；`pty:write` 第三參數 `{ auto: true }` 不算使用者輸入。設定讀取唯一入口 `normalizeUsageLimitConfig`。
- 完整規格、句型、排程與取消、送出路徑、日誌、已知限制、驗證清單：[docs/agent-guide/usage-limit-continue.md](docs/agent-guide/usage-limit-continue.md)

## Dialog 不因點擊外部關閉（T0563）、Esc 統一（T0567）

- Dialog / modal 只經 [X] / 確認 / 取消（與 Esc）關閉；點遮罩、從 Dialog 內拖曳到外部放開都不關閉。選單 / popover 照舊點外部關閉。
- 遮罩一律用 `ModalOverlay`（`src/components/common/ModalOverlay.tsx`，型別上沒有 `onClick`）。🔴 新增 Dialog 請用它，且必須有 [X] 或取消按鈕（app 通知原本只有 OK，T0563 補了 [X]，`aria-label` = `common.close`）。不要在遮罩元素上掛 `onClick` / `onMouseDown`。
- Esc 一律經 `ModalOverlay` 的 `onEscape`（確認類 = **取消**），由 `src/components/common/modal-stack.ts` 統一處理，只作用於最上層。🔴 Dialog 不得自己加 `keydown` listener 關閉（T0567 前 Profiles / 工具安裝確認各自掛 window listener，已移除）。
- 🔴 新增 Dialog 要給 `onEscape`；刻意不給的要加進 `dialog-escape.test.tsx` 的 `NO_ESCAPE_DIALOGS`（source guard 逐檔計數）。
- 沒有 `onEscape` 的 Dialog（`RecoveryPrompt`、setup wizard）擋下 Esc。
- 焦點（T0776 / BUG-194）：Dialog 開啟時焦點不在 Dialog 內（例：自動開啟時還在 xterm）→ 聚焦遮罩（`tabIndex={-1}`），`autoFocus` 的元素不搶；關閉時焦點回到開啟前的元素（仍在 DOM、且焦點還在 Dialog 內或 `<body>`）。唯一實作 `takeDialogFocus` / `restoreDialogFocus`（`modal-stack.ts`），由 `ModalOverlay` 呼叫；🔴 不在各 Dialog 另寫、不改成 capture 階段攔截 Esc。
- 完整清單、Esc 規則細節、驗證清單：[docs/agent-guide/dialog-close-and-escape.md](docs/agent-guide/dialog-close-and-escape.md)

## 終端分頁右鍵選單與滑鼠追蹤（T0568 / BUG-142）

- 分頁內程式開了滑鼠追蹤（`terminal.modes.mouseTrackingMode` 為 `x10` / `vt200` / `drag` / `any`）時不開 BAT 的 複製 / 貼上 選單；Shift + 右鍵一律開。判斷唯一實作 `shouldShowTerminalContextMenu`（`src/lib/terminal-context-menu.ts`）。
- 🔴 不改 xterm 寫進 PTY 的滑鼠回報；只決定 BAT 選單要不要出現。Claude / Codex 面板、縮圖、檔案樹等其他右鍵選單不受影響。例外（T0672 / BUG-166）：追蹤中 BAT 剛送出的回報被 shell 回顯成文字時，於本機 xterm `terminal.write` DECRST 關閉追蹤（🔴 不寫 PTY、不自動離開 alt screen；例外：⏻ / 恢復時舊程式已結束，見下）；追蹤中的選單另有「重設滑鼠模式」，alt screen 時有「離開替代畫面」。偵測唯一實作 `MouseReportEchoDetector`（`src/lib/mouse-tracking-reset.ts`），接在 TerminalPanel 的 `onData` / `writeOutput`。⏻ / 被中斷分頁的恢復在同一個 xterm 開新 PTY 前後（T0947 / BUG-229），追蹤還開著就同樣只在本機 xterm 關閉，唯一實作 `resetLeftoverMouseTracking`（同檔；呼叫點 `restartOrCreatePty` / `createPtyWithReplay`、WorkspaceView claude-cli 的 `pty:kill` 前）；新 PTY 已 spawn（restart 成功 / `created: true`）時 xterm 還在 alt screen 也在本機 xterm 離開（T0950，唯一實作 `leaveLeftoverAltScreen`，同檔；🔴 不在 `before-new-pty`、不寫 PTY、`created: false` 不動），游標仍隱藏時緊接其後在本機 xterm 顯示游標（T0957 / BUG-233，唯一實作 `showLeftoverHiddenCursor`，游標狀態讀 xterm 內部欄位 `xtermCursorHidden`、讀不到不動；升級 xterm 必跑 `src/lib/__tests__/cursor-restart.test.ts`），見 docs「⏻ 重啟與殘留的滑鼠追蹤」。
- 選單開著時的 Esc（T0569）：`shouldCloseTerminalContextMenuOnKey`（同檔，經 `attachCustomKeyEventHandler`）；選單沒開時 Esc 照常送進 PTY。
- 追蹤中的 Shift + 拖曳選取（T0571 / T0573）：`MouseReportSelectionKeeper`（同檔）、TerminalPanel 的 `registerCsiHandler` 偵測重送的追蹤 DECSET、`SelectionDrag.resume()`。實機再失敗時先看 `[terminal-context-menu] … shown:` 診斷日誌。
- 完整原因分析、實測、驗證清單：[docs/agent-guide/terminal-context-menu.md](docs/agent-guide/terminal-context-menu.md)

## Codex 分頁的滾輪回報（T0698 / BUG-165）

- 用途：codex 在 alt screen 接管滑鼠，每個滾輪回報捲固定行數；xterm.js 5.5 在追蹤模式下每個 wheel 事件最多送 1 個回報，觸控板多出的行數被丟掉。BAT 依累積行數送多個回報（每事件上限 8）。
- 🔴 只在「`agentPreset` 為 `codex-cli` 或 `antigravity-cli`（T1029：agy 全螢幕，每 2 行 1 個、上限 6，常數在 `WHEEL_REPORT_PROFILES`；codex 不變）+ alt buffer + `vt200` / `drag` / `any` 追蹤 + SGR 編碼」全部成立時接管；其他情況（一般 shell、claude、normal buffer、未追蹤、x10、非 SGR、Shift）handler 回 `true`，行為與 T0698 前完全相同。helper 派工的 codex / agy Worker 分頁沒有 `agentPreset`，不涵蓋（T0698 Q-1；🔴 不拿 T1017 的 `previewAgentPreset` 判斷）。
- 🔴 回報與 xterm 產生的 SGR 滾輪回報逐位元相同，一律經 `terminal.input(report, true)` 送出（= xterm 自己的 `onData` 路徑，T0672 的偵測照樣看得到）；不改 xterm 版本、`scrollSensitivity` / `smoothScrollDuration`，不注入 codex `-c tui.*`。
- 唯一實作：純函式 `src/lib/terminal-wheel-reports.ts`（`shouldSendWheelReports` / `planWheelReports`），接線在 `TerminalPanel.tsx` 的 `attachCustomWheelEventHandler`。編碼讀 xterm 內部 `_core.coreMouseService.activeEncoding`（`mouseReportEncoding`），讀不到即關閉；升級 xterm 時必跑 `src/lib/__tests__/terminal-wheel-reports.test.ts`（以真 xterm 實例比對）。
- 完整換算對照、累積規則、日誌、行為變化、已知限制、驗證清單：[docs/agent-guide/terminal-wheel-reports.md](docs/agent-guide/terminal-wheel-reports.md)

## 終端分頁跟到底與「捲動至底部」按鈕（T1026 / BUG-253）

- 用途：xterm 5.5 把瀏覽器夾住 scrollTop 的 DOM scroll（容器變大還沒 fit、`CSI 3J` 後）當成使用者往上捲，輸出不再跟到底（agy 每次 resize `CSI 3J`＋整段重印 → 停在最上方；pwsh 偏 5 列）。所有終端分頁在 normal buffer：原本在底部的，resize / `CSI 3J` 後拉回底部；捲離底部時右下出現「捲動至底部」按鈕（D639）。
- 🔴 「是否黏在底部」只由真的使用者捲動（trusted 的 wheel / 鍵 / 按住捲軸 / touch）改變；ResizeObserver 通知、xterm `onResize`、`CSI 3J`、帶著新 viewport 高度的 DOM scroll（可能早於 ResizeObserver 回呼）開守護（常數在模組），守護期間別的捲動不採信、原本在底部就 `terminal.scrollToBottom()`；使用者真的往上捲時絕不拉回。alt buffer 一律不動、按鈕不出現。`CSI 3J` handler 只讀（回 `false`）。不寫 PTY、不改 `doResize` / fit 時機（T0572 / T0741）、滾輪回報（T0698）、縮圖、`reading`；🔴 按鈕不加快捷鍵、不攔 Ctrl+End / Shift+End。
- 唯一實作 `src/lib/terminal-stick-to-bottom.ts`（`attachTerminalStickToBottom`；DOM scroll 不觸發 xterm 公開 `onScroll`，所以另聽 `.xterm-viewport` 的 `scroll`），`TerminalPanel.tsx` 只接線；🔴 升 xterm 必跑 `src/lib/__tests__/terminal-stick-to-bottom.test.ts`（真 xterm）。
- 完整原因、規則、常數理由、已知限制、驗證：[docs/agent-guide/terminal-stick-to-bottom.md](docs/agent-guide/terminal-stick-to-bottom.md)

## 終端連結：`file:///` 範圍與 OSC 8（T0713 / BUG-174）

- 用途：純文字 `file:///` 連結的範圍以格子欄位計算（全形字不再讓底線變短）、被換行的長路徑整段是一個連結；Claude Code 輸出的 OSC 8 超連結可點（GitHub #20）。
- 🔴 範圍一律走 `line.getCell(x)` 的 `getChars()` / `getWidth()` 建對照（寬度 0 = 寬字後半，跳過），不得再用 `translateToString()` 的字串索引當欄位；跨行串接 `isWrapped` 上下各 ≤ `MAX_WRAPPED_ROWS` = 20 列，只回傳碰到被查詢列的連結。
- 🔴 行為不變：比對 regex（`FILE_URL_REGEX`）、點擊即開、`WebLinksAddon` 的 http(s) 都不改（T0713 實測 WebLinksAddon 的全形字 / 跨行本來就正確）。
- 🔴 OSC 8 `linkHandler` 只開 `http:` / `https:` / `file:`（經 `shell.openExternal`），其他 scheme 不開、log 只記 scheme 與長度；滑過以 tooltip 顯示實際目標（顯示文字可和目標不同），不加確認對話框。
- 唯一實作 `src/lib/terminal-file-links.ts`（`findFileLinks` / `createOsc8LinkHandler` / `createLinkHoverTooltip`），`TerminalPanel.tsx` 只接線；測試以真 xterm 實例（`src/lib/__tests__/terminal-file-links.test.ts`），升級 xterm 時必跑。
- 滑鼠追蹤中 Shift＋點擊開連結（T1030 / BUG-255：重畫的程式讓 xterm Linkifier 丟掉連結）：放開時向 xterm 的 link provider 查該格連結、呼叫它自己的 `activate`（同一事件只開一次，`createLinkActivationGate`）；🔴 只觀察、不攔事件、不改送進 PTY 的回報（T0568），沒追蹤時不動作；唯一實作 `src/lib/terminal-tracking-links.ts`（讀 xterm 內部 provider 清單，升 xterm 必跑同名測試），見 docs「滑鼠追蹤中 Shift＋點擊開連結」。
- 連結列在按下與放開之間被重畫（T1055：xterm Linkifier 因連結物件換了而不開，例 Claude Code 的 hover 底線）：以三種連結的公開 hover / leave 追蹤滑鼠下的連結，放開時 gate 還沒被這個事件用過（`LinkActivationGate.seen`）才呼叫該連結原本的 activate 一次；🔴 條件對齊 T1030：左鍵、`detail ≤ 1`、同一格、沒有拖曳選取、同一目標，任一不符不開；只觀察、不攔事件、不寫 PTY。唯一實作 `createRedrawnLinkClicks`（`src/lib/terminal-link-click.ts`），🔴 升 xterm 必跑 `src/lib/__tests__/terminal-link-click.test.ts`（真 xterm），見 docs「連結列在按下與放開之間被重畫時的點擊（T1055）」。
- OSC 8 連結底線設定（T1056，D705）：Settings → 外觀「連結底線」樣式（`default` / `dotted` / `dashed` / `solid` / `none`）與深淺 10～100%；🔴 預設 `default` = xterm 原樣、不安裝 patch，只改沒有自己底線的 OSC 8 連結格子（`ESC[4m`、hover 底線、tooltip 不變），改的是 xterm 共用的 `ExtendedAttrs` 原型（同一 renderer 所有終端），找不到內部就跳過並記一行；唯一實作 `applyLinkUnderline`（`src/lib/terminal-link-underline.ts`），🔴 升 xterm 必跑 `src/lib/__tests__/terminal-link-underline.test.ts`（真 xterm），見 docs「OSC 8 連結底線樣式與深淺」。
- 完整原因、規則、WebLinksAddon 檢查、已知限制（含遠端 `file://`）、驗證清單：[docs/agent-guide/terminal-links.md](docs/agent-guide/terminal-links.md)

## 終端縮圖預覽（T0667 / T0714，BUG-175）

- 用途：縮圖列 `.thumbnail-preview` 顯示分頁輸出的最後 8 行；PTY 輸出經 `TerminalThumbnail.tsx` 150 ms 批次 flush 呼叫 `outputPreview`，Claude 面板訊息走 `textPreview`。
- 🔴 T0667 三個上限（`PREVIEW_INPUT_TAIL_CHARS` 16 Ki、`PREVIEW_LINES` 8、`PREVIEW_LINE_MAX_CHARS` 256）與 150 ms flush 不改；新增處理對輸入長度維持線性。
- 🔴 全螢幕 TUI 在 Linux / macOS PTY 以游標移動重繪、不送 `\n`（BUG-175）：`markScreenMoves` 把「換到另一列後寫的字」當成新行，`CSI 2 J` / alt screen 切換讓預覽重新開始，換列後少於 8 字、從第 2 欄以後寫的字視為原地更新而丟掉。只用 `\n` 換列的輸出結果不變；列號未知時欄 > 1 的 `CSI row;col H` 不換行（ConPTY 重畫 PSReadLine 提示列）。
- 🔴 不是終端模擬：不量欄寬、不改寫、flush 之間不留狀態；不得改用 headless xterm 或讀分頁的 xterm buffer，不碰 PTY 輸出與 `onData`。唯一例外：agy 分頁（`agentPreset` 或 helper Worker 不存檔的 `previewAgentPreset` 為 `antigravity-cli`，T1017）唯讀取該分頁 xterm 可見畫面最後 8 個非空白列（T1013 / BUG-247，`src/lib/terminal-screen-preview.ts`）。
- stripAnsi 以 ECMA-48 完整語法移除 CSI（參數 0x30–0x3F、中間 0x20–0x2F、結束 0x40–0x7E；T0714 前留下 `>0q>4m`）。
- 唯一實作 `src/lib/thumbnail-preview.ts`（`stripAnsi` / `markScreenMoves` / `applyScreenMoves` / `outputPreview`）。
- 完整規則、實錄、ConPTY 對照數據、行為變化、已知限制、驗證清單：[docs/agent-guide/thumbnail-preview.md](docs/agent-guide/thumbnail-preview.md)

## 新 PTY 的初始尺寸（T0572 / BUG-145）

- host 一律以 120x30 spawn（`PtyManager.create`、Terminal Server）；`pty:resize` 對 host 還不認得的 id 直接丟棄。分頁先進 store（TerminalPanel 掛載即送第一次 resize），`pty:create` 要等 shell 查詢等非同步步驟後才到 host，所以那次 resize 可能被丟；TerminalPanel 的 resize 去重（`lastSentCols` / `lastSentRows`）之後不再送同一尺寸。⏻ 重啟（`pty:restart`）的新 PTY 同樣是 120x30，去重也擋住重送（修正前 100% 停在 120x30）。
- 修正：`createPtyWithReplay` 在 `{ ok, created: true }`、`restartOrCreatePty` 在 restart 成功時呼叫 `requestPtySizeSync(id)`（`src/lib/pty-replay.ts`）；TerminalPanel 的 sink 重設去重，分頁 active 時立即 `doResize()`，hidden 時等下次 activation 送出。`created: false`（PTY 已在跑）不重送；未掛載的分頁不保留請求（掛載後第一次 resize 時 PTY 已存在）。新建 PTY 一律經這兩個函式，不要直接呼叫 `pty.create` / `pty.restart`；兩處另通知 `onPtySpawned`（T1036，只通知）。
- 隱藏的分頁不 fit（T0741 / BUG-180）：容器沒有版面尺寸（寬或高為 0，例如 `display: none` 的隱藏分頁）時不 fit、不送 `pty:resize`、不動去重；掛載時排的 100 ms initial resize 到期時分頁已不 active 就不做（修正前連開分頁時前一個分頁的 PTY 變 9x5）。判斷唯一實作 `canFitTerminalContainer`（`src/lib/terminal-fit-guard.ts`），由 TerminalPanel 的 `doResize` 與手動重繪呼叫；🔴 新的 fit 路徑一律經 `doResize`，不要直接呼叫 `fitAddon.fit()`。細節見 [docs/agent-guide/new-pty-initial-size.md](docs/agent-guide/new-pty-initial-size.md)。
- 已知限制：Terminal Server recovery（`handleServerDeath` 重建）以 120x30 重建，renderer 不知道，直到下一次 resize / 重繪；背景（未 active）分頁本來就不 fit，其 PTY 在第一次切到該分頁前維持 spawn 尺寸（例如外部建立、尚未切過去的分頁；本單未改）。
- 驗證：`src/__tests__/terminal-pty-size-sync.test.tsx`；e2e `e2e/t0572-new-pty-initial-size.spec.ts`（隔離實例：還原分頁、4 個新分頁、⏻ 重啟，分頁內 node 腳本記錄 `process.stdout.columns` / `rows`，與工具列重繪後的 xterm 尺寸比對；需先 `npx vite build`）。

## 關閉分頁時的程序樹（T0540 / PLAN-042）

- direct 模式：`PtyManager.kill` 後 Windows 另跑 `taskkill /F /T /PID <shell>`。Terminal Server 模式：`endPty`（`electron/terminal-server/server.ts`）在 Windows **先** `killProcessTree`（`electron/terminal-server/process-tree.ts`）**再**釋放 pseudo console；順序不可對調（shell 先死就找不到孫程序）。🔴 Windows 釋放用 `releaseExitedPty`、不呼叫 node-pty `pty.kill()`（T0983 / BUG-238，direct 模式同）。
- server `shutdown()` 等全部 taskkill 結束後才清 pid / port / registry 檔並 `exit(0)`。
- quit Step A（Windows）：`stopTerminalServerGracefully`（`electron/main.ts`）對 fork 出的 server 改送 IPC `server:shutdown`。🔴 不要改回 `child.kill('SIGTERM')`：Windows 上那是 TerminateProcess，server 的 SIGTERM handler / shutdown 都不會執行（實測 detached 孫程序殘留）。
- ⏻ 重啟已結束的分頁（T0539 / BUG-137）：`restartOrCreatePty`（`src/lib/pty-replay.ts`）。
- 完整實測、macOS / Linux 行為、驗證清單：[docs/agent-guide/pty-process-tree.md](docs/agent-guide/pty-process-tree.md)

## Linux PTY 子程序只保留 fd 0–2（T0806 / BUG-205，D252）

- 用途：Linux 上 Chromium 的 fd 不設 CLOEXEC、libuv 與 `@lydell/node-pty` 1.1.0 起子程序時不關 fd，分頁的 shell 原本會繼承主行程 / Terminal Server 的描述元與比它早開的分頁的 pty master（T0805）。現在 Linux 的 PTY 子程序經 bash 包裝，exec shell 前關掉 fd ≥ 3。
- 🔴 只有 Linux 套用；Windows / macOS 傳給 `spawn` 的內容與日誌完全不變（`guardPtySpawnFds` 回傳原物件）。沒有 `/bin/bash`、`/usr/bin/bash` 時照舊直接 spawn，記一行 `[pty-fd-guard]` debug log。
- 🔴 包裝不得改變既有行為：pid 是 shell（wrapper `exec` 成 shell）、argv[0] 是原 `file`、參數原樣、env 與 cwd 不變（`BASH_ENV` 不給包裝的 bash 並由腳本還原，原本沒有的 `PWD` / `SHLVL` 再拿掉）、只保留 fd 0–2。腳本是固定字串，shell 與參數只當位置參數、以陣列傳給 `spawn`。
- 唯一實作 `guardPtySpawnFds`（`electron/pty-spawn-fd-guard.ts`，純函式、不 import electron）；Terminal Server `createPty`、`PtyManager` direct `pty.spawn` 與 `child_process.spawn` fallback 都經它（headless 同一個 `PtyManager`）。🔴 新增 PTY spawn 路徑一律經它；`PtyManager` 存 / 送給 server 的仍是原 shell / args（server 端才包裝）。Linux server 在 `pty:created` 帶 `fdGuard`，主行程記 `fd-guard=closed`。
- 已知限制：更新前就在跑的舊 Terminal Server 不包裝；`child_process` 子程序見下一節。
- 完整規則、env 處理表、consumer 不回歸表、日誌、驗證（單元測試＋ `e2e/linux/t0806-pty-fd-inheritance.spec.ts` F1–F6）：[docs/agent-guide/linux-pty-fd-inheritance.md](docs/agent-guide/linux-pty-fd-inheritance.md)

## Linux child_process 子程序只保留 stdio（T0807 / BUG-206 / BUG-207，D253）

- 用途：Linux 上主行程與 headless bat-server 以 `child_process` 起的子程序（claude CLI / Agent SDK、codex、git 與其 hook、gh、ssh…）原本繼承 Chromium 的描述元，headless / direct 模式下還拿到所有分頁的 pty master。現在每個子程序經 bash 包裝，exec 前關掉 stdio 以外的 fd。
- 🔴 只有 Linux 安裝；Windows / macOS 不碰任何 binding、spawn 與日誌不變。攔截點是 libuv 入口 `process.binding('process_wrap').Process.prototype.spawn` 與 `process.binding('spawn_sync').spawn`（涵蓋所有 async / sync API 與 SDK 內部的 spawn）；不改 `node_modules`、不逐點改 spawn。不認得的 binding 形狀 → 原樣 spawn＋記一行（fail open）。🔴 升級 Electron / bundled node 時必跑 `electron/__tests__/child-process-fd-guard-linux.test.ts`。
- 🔴 不得改變既有行為：保留 fd 0 … stdio 數−1（`fork` 的 IPC、額外 pipe）與 `CRASHDUMP_SIGNAL_FD`；pid、argv（`exec -a`）、執行檔（`resolveChildExecutable` 照 libuv 的 PATH 順序）、env（`BASH_ENV` / `PWD` / `SHLVL` 還原）、cwd、detached、exit code 不變；找不到 / 不可執行的命令不包裝（照舊 ENOENT / EACCES）；已包裝的不重複包。
- 唯一實作 `electron/child-process-fd-guard.ts`（`guardChildSpawn` 純函式、`installChildProcessFdGuard`、`runWithoutChildProcessFdGuard`（只給測試）、`runWithoutCrashpadClient`；不 import electron）。🔴 安裝點只有 `electron/main.ts` 模組層（任何 spawn 之前）與 `scripts/bat-server.mjs` `main()`（`loadServerEntry` 後、`applyHeadlessLoginShellPath` 前）；Terminal Server 行程不安裝。新的 BAT 行程若持有 pty master 或起長時間子程序也要安裝。
- Terminal Server 的 fork（T0816 / PLAN-062 A3 / BUG-209，D260）：🔴 唯一 fork 點 `forkTerminalServer`（`electron/main.ts`，首次與 T0704 re-fork 共用），在 `runWithoutCrashpadClient` 裡經 guard（去掉兩個 crashpad env、不保留該 fd → server 不是 crashpad client，保留 server 離開時 `out=$(…)` 不再等）；stdio 唯一實作 `planTerminalServerFork` / `findAppImageKeepaliveFd`（`electron/appimage-keepalive.ts`）：AppImage keepalive 放 server fd 4（mount 留到 server 結束），沒有就 4 格（🔴 不得用 `'ignore'` 佔第 5 格），偵測失敗照舊啟動＋記一行。🔴 只有 Linux，Windows / macOS 不變。
- 已知限制：`early-path-fix` 在安裝前執行（沒有 master）；`argv0` ≠ `file` 且原 env 沒有 `SHLVL` 時子程序收到 `SHLVL=0`；常駐的舊 bat-server 要重啟才生效；Playwright＋AppImage 的 `app.close()` 在保留 server 時仍會等（FUSE 持有 Playwright 的 fd 3 / 4）。
- 完整規則、env 表、呼叫點盤點、日誌、驗證（Linux 實測＋ `e2e/linux/t0807-child-process-fds.spec.ts` G1–G3、`t0816-terminal-server-fork.spec.ts` K1–K5）：[docs/agent-guide/linux-pty-fd-inheritance.md](docs/agent-guide/linux-pty-fd-inheritance.md)「child_process 子程序只保留 stdio」「Terminal Server 的 fork」

## Recovery 提示期間的 `pty:create`（T0578 / BUG-146）

- BAT 重開、Terminal Server 存活且有 PTY 時，main `ptyManager.holdCreates(...)`；`pty:create` handler（`electron/handlers/pty.ts`）在 hold 中等 `whenCreatesReleased`。🔴 Recovery 提示回答前不得 spawn direct shell：此時 PtyManager 尚未連上任何 Terminal Server，T0578 前的 create 走 direct node-pty，同 id 在 Electron 主程序下另起一個 shell（選「保留」後仍存活，輸出併入同 id；T0578 隔離實例實測 `pwsh.exe` 1 個）。
- 放行：「保留」→ `releaseCreatesOnReplayList()`（存活 id 冪等 skip，`created: false`）；「重新開始」→ `waitForTerminalServerExit` 後才刪檔、fork 新 server，再 `releaseCreates(...)`。
- helper 派工（T0580）：`createWithCommand` 最多等 `HELPER_CREATE_HOLD_WAIT_MS` = 2 s，仍未放行 → `RECOVERY_PENDING`，之後也不建立。🔴 不要改成無限等待：helper 逾時 exit 1 後 Worker 仍會在回答後建立，塔台以為失敗而重派 → 同一工單兩個 Worker。
- 沒有 hold 時（無存活 server / 0 個 PTY / direct / headless）行為不變。
- View→Reload 後的「重新開始」（BUG-244 / T1006）：reload 從 `did-start-loading` 起 hold（re-probe 沒有 PTY 才放行）；fresh-start 先 `ptyManager.releaseServerForFreshStart()`（斷線、不 re-fork、不重建）再 shutdown，只等該 server 的 pid（`waitForServerPidExit`）。🔴 只有 fresh-start 呼叫它，真的當機照舊 recovery，見 [docs](docs/agent-guide/terminal-server-recovery.md)「Recovery「重新開始」不是當機」。
- 安裝程式保留的 PTY holder（PLAN-065 W5 / T0861，D286 D4）：schema 2 紀錄（`holderKept`）、紀錄的 holder pid = pid 檔 = hello 的 pid、hello 協商成功、≥ 1 個 PTY **全部**成立（唯一實作 `decideHolderReattach`，`electron/upgrade-interruption.ts`）→ 不跳提示，`holdCreates` 後走「保留」的同一段程式 `reconnectKeptTerminalServer`（`electron/main.ts`）；🔴 hold / 放行 / `RECOVERY_PENDING` 規則不變，接回完成前不 spawn direct shell；其他情況照舊提示。接回後第一次 `did-finish-load` 不 re-probe（`terminalServerReattachedAtStartup`）。
- 完整流程、T0576 對照、日誌、驗證清單：[docs/agent-guide/recovery-create-hold.md](docs/agent-guide/recovery-create-hold.md)

## Terminal Server 存活判定與 recovery（T0704 / BUG-171）

- 用途：主行程判定 Terminal Server 死亡時 re-fork 並以同 id 重建 shell（T0112）。BUG-171：NTP 校時讓牆鐘前跳 3 s，heartbeat 判死活著的 server；舊 server 沒關，把舊 PTY 的 `exit 1` 套到新 shell。
- 🔴 heartbeat 只用單調時鐘（`ServerWatchdogDeps.now`，預設 `performance.now()`），不得改回 `Date.now()`。連續 `HEARTBEAT_MAX_MISSES` = 3 個遲到 tick，而且 server 程序或 IPC 至少一個不在，才 recovery；兩者都在只記 `[heartbeat] late pong:`。IPC `exit` / TCP `close` 照舊立即 recovery。
- 🔴 recovery 依序執行：
  1. `serverGeneration++`，拆掉舊 server 的監聽並 `disconnect()`。
  2. 結束舊 server（含程序樹）。
  3. 結束 registry 列出的 PTY 樹。
  4. `clearRegistry`。
  5. re-fork。
  - 結束舊 server 不得用 `server:shutdown` / SIGTERM（會刪掉屬於新 server 的 pid / port / registry 檔）。孤兒清理先殺程序樹、再殺 shell（T0540 順序）。
- 唯一實作：`PtyManager.startHeartbeat` / `handleServerDeath` / `endReplacedServer` / `handleServerMessage(msg, generation)`、`killOrphanPtyProcesses`（`electron/pty-manager.ts`，main.ts 啟動清理也用它）。程序操作經 `PtyManagerDeps.serverWatchdog`，只有測試替換。headless 不走 Terminal Server，不受影響。
- 協定 v1（PLAN-065 W1 / T0857，D8）：TCP 連線第一個請求必須是帶權杖的 `server:hello`（`<userData>/bat-pty-server.token`，server 每次啟動產生、POSIX 0600），否則回 `error` 並關閉；不認得的請求回 `error`；不回 hello 只回 pong 的舊 server = protocol 0、照舊運作。🔴 權杖不寫日誌、不進任何 env（fork env、`buildServerPtyEnv`、`buildPtyEnv`）與命令列；協定只做相加，`server:hello` / `server:shutdown` 每版都有效。TCP 模式也跑 heartbeat，程序以 pid 檔＋`kill(pid, 0)` 判斷（`serverLiveness`）。唯一實作 `openHelloConnection` / `negotiateProtocol`（`electron/terminal-server/protocol.ts`）、`acceptTcpConnection`（`server.ts`）；訊息表、逾時、版本組合見 docs「協定 v1」。
- 被中斷的 agent 分頁（PLAN-055 B1 / T0766，D211）：recovery 前的快照（`collectInterruptedAgentSources` → `onAgentsInterrupted`，🔴 在 `blockedTracker.clearAll` 之前）列進 `InterruptedAgentsStore`（`electron/interrupted-agents.ts`），renderer 以對話框 `InterruptedAgentsDialog`、縮圖 ⏸、recovery toast 列出；claude 分頁一鍵 `--resume=<id>`（session 未知 → `--resume` picker；自訂參數已含 resume 類旗標則不加）；codex 分頁（B2 / T0767）一鍵 `codex resume`（codex 自己的選單、依 cwd 篩選，`resume` 放在 BAT 參數之後、自訂參數之前；🔴 不用 `--last`、不猜 session id；使用者分頁經 `resumeCodexCliTab`（⏻ 路徑 + `withBatMcpLaunchArgs`），其他走 main builder 的 `resume`；判斷唯一實作 `codexResumeArgs`，`src/lib/codex-resume-args.ts`）。🔴 不自動 resume、Worker 不附 prompt、不通知塔台；resume 一律經 `startClaudeCliPty`（使用者分頁，先 kill、不再 `worktree.create`）或 main `terminal:resume-interrupted-agent` → `createAgentPromptCommandBuilder` 的 `resume`（其他 claude 分頁，renderer IPC only、不是 helper channel）；`--resume=` 用 `=` 形式、不加 `--fork-session`；參數判斷唯一實作 `claudeResumeArgs`（`src/lib/claude-resume-args.ts`）。session id 只在 main 記憶體與 `claude-sessions.json` 的 `interrupted`（不跨 BAT 重開），日誌只記前 8 碼。
- 共用 conout Worker（PLAN-066 / T0887，D308）：Windows 的 Terminal Server 在第一次 spawn 前以 `installSharedConout`（`electron/terminal-server/shared-conout.ts`，Worker 腳本 `shared-conout-worker.cjs`）替換 node-pty 的 `ConoutConnection`，所有 PTY 共用一個 conout Worker（原本每個 PTY 一個、約 14 MB）。🔴 只有 `server.ts` 安裝（direct 模式 `pty-manager.ts` 不套用）；非 win32 不讀任何檔；node-pty 版本必須是 `1.1.0`（`package.json` 精確釘版）、類別 / agent 形狀與 Worker 檔都符合才替換，否則逐字照舊。🔴 ConPTY 輸出仍由 Worker 排空（不得改成主執行緒讀）；Worker 當掉只記日誌、不自動重建。🔴 Worker 轉送原始位元組並批次（T0889 / BUG-215：靜默後第一段立即送，否則每 4 ms 或 256 KiB；不得改回逐段轉送或在 Worker 解碼）。BAT 自己結束的 PTY 在 exit 後由 `releaseEndedPtyInput` 釋放 node-pty 不 destroy 的 conin socket（T0889 / BUG-214）。🔴 自然結束的分頁（T0983，F4 選項 D）：開著時保留 conhost，✕ / ⏻ / 同 id 重建 / shutdown 時以 `releaseExitedPty`（`process-tree.ts`）收掉（附著的背景程序一起結束）；不新增訊息類型。Worker 腳本在 `build.asarUnpack` 與 holder 檔案清單（`scripts/pty-holder.cjs`）內。🔴 升 node-pty 時必跑 `electron/__tests__/shared-conout.test.ts`；見 docs「Windows：共用 conout Worker」。
- 完整判死條件、generation 選擇理由、日誌、殘留風險、T0703 時間線、被中斷的 agent 分頁、驗證清單：[docs/agent-guide/terminal-server-recovery.md](docs/agent-guide/terminal-server-recovery.md)

## 升級結束終端的提示與說明（PLAN-063 / T0821）

- 用途：Windows 的 NSIS 安裝程式會結束 BAT 與 Terminal Server，所有分頁的 shell / 指令 / agent 跟著結束，重開走孤兒清理、沒有 Recovery 提示（T0820）。更新通知在 win32 多一行提示（`showsWindowsUpgradeWarning`，`UpdateNotification.tsx`）；升級後第一次啟動以 toast 說明「上次升級結束了 N 個終端」，agent 分頁列進「被中斷的 agent 分頁」。
- 🔴 觸發唯一實作 `detectUpgradeInterruption`（`electron/upgrade-interruption.ts`）：有上次版本（`<userData>/last-run-version.json`）**且**（T0823 安裝程式結束紀錄的 PTY 數 ≥ 1，版本相同也算（T0846 / D278：同版重裝與取消安裝無法區分，toast 用同版中性文字 `upgradeNoticeToastKey`）**或** 上次版本 ≠ 目前版本且本次孤兒清理的 registry PTY 數 ≥ 1）；N = 兩者依 id 聯集；同版只有孤兒（當機）、N = 0、沒有上次版本都不觸發。`UpgradeInterruptionCheck.begin()` 在 `startTerminalServer()` 前讀舊值並寫入目前版本；`noteOrphanCleanup` 只記 id，🔴 孤兒清理的行為與順序（T0540 先殺樹）、Recovery（T0578）、server recovery（T0704）不變（`upgrade-interruption.test.ts` source guard）。模組不 import electron、不在 import 期取 userData。
- 說明：IPC `terminal-server:query-upgrade-interruption`（本機 `ipcMain.handle`，不是 helper channel），第一個問的視窗拿到、之後 null（只顯示一次）；renderer 沿用 `ServerStatusToast`（`UPGRADE_INTERRUPTED_TOAST_KEY`）。
- agent 分頁：`buildUpgradeInterruptedSources`（存檔 `agentPreset`、上一個行程的 `claude-sessions.json`）→ `buildInterruptedAgentSnapshot(…, { cause: 'upgrade' })` → `InterruptedAgentsStore.record(…, 'upgrade')`（送 `update`，不自己開對話框）。🔴 `cause: 'upgrade'` 的項目不因 `session-start` 移除（還原的 claude-cli 分頁會自己開新 claude）；恢復一律沿用 T0766 / T0767 路徑，不自動 resume、不通知塔台；日誌 `[upgrade-interruption] …` 只記版本與數量。
- 子項 3（T0823）：安裝程式先請 BAT 正常結束。`build/installer.nsh`（`build.nsis.include`）的 `customCheckAppRunning`：範本的「正在執行」提示（`/S` 自動 OK）→ 啟動 `<安裝目錄>\BetterAgentTerminal.exe --installer-quit-request` → 等安裝目錄下的程序全部結束（`BAT_INSTALLER_QUIT_TIMEOUT_MS` = 15 s）→ 範本原本的 `_CHECK_APP_RUNNING`（🔴 原樣插入、不複製；安裝目錄沒有 `customInstall` 寫的標記 `resources\installer-quit-request.supported`（T0823 前的安裝；舊版會把參數當成開新視窗）都不送請求）。請求經 single-instance lock 到執行中的 BAT（`second-instance`，只認這一個參數、不開埠）：`InstallerQuitController` 先寫 `<userData>/installer-quit-record.json`（結束的 PTY 與 claude session）再走完整 quit（flush-save、`stopTerminalServerGracefully`，🔴 不跳確認、不保留 server、Windows 不用 SIGTERM）；沒有 BAT 主行程時請求行程自己停保留的 server。🔴 請求行程（有沒有 lock）與所有拿不到 lock 的實例一律在 whenReady 開頭 return（T0823 實測：第二個實例 `app.quit()` 後仍會跑 whenReady；T0825 / BUG-210 擴及一般第二個實例，判斷是 callback 第一個敘述，`second-instance-startup.test.ts` source guard）。新版 `takeInstallerQuitRecord` 讀一次即刪。唯一實作 `electron/installer-quit-request.ts`（不 import electron）；日誌 `[installer-quit] …` 只記數量。升級 electron-builder 時見 [packaging docs](docs/agent-guide/packaging-release-checks.md)「NSIS：安裝前請 BAT 正常結束」。
- holder 版（PLAN-065 W4 / T0860，D286）：🔴 兩條路。Terminal Server 從有效的 PTY holder 執行（main `terminalServerFromHolder`：`forkTerminalServer` 從 holder 啟動或 hello `isKeptHolderHello`，quit 時 `queryKeptHolder` 再 hello 確認）→ 升級請求只結束主行程：`server:extendIdle` 24 h（D7）、結束分頁程序樹中執行檔在安裝目錄下的程序（D3，`findInstallDirAgentProcesses`：🔴 只比路徑、不結束 shell 與樹外 / 安裝目錄外的程序）、紀錄 schema 2（`holderKept` / `holderPid` / `endedPtys` / `endedAgentProcesses`；被結束 agent 的分頁下次啟動列進 `InterruptedAgentsStore`，`cause: 'upgrade'`）、不停 server。沒有 holder（zip、開發模式、holder 缺少或不符、macOS / Linux、hello 不是 holder）→ 🔴 T0823 原行為逐字不變（同步、schema 1、停 server）。`--uninstall-quit-request`（真的解除安裝，有自己的標記 `resources\uninstall-quit-request.supported`）一律停 server，請求行程逾時由 BAT 強制結束。🔴 NSIS：`customCheckAppRunning` 只在解除安裝程式且 `${isUpdated}` 為假時送 `--uninstall-quit-request`；`customUnInstall` 在 `${isUpdated}`（升級時舊版的解除安裝）什麼都不做，否則請 holder 結束、等、根目錄沒有程序在跑才刪本次範圍的根目錄；NSIS 不強制結束程序。版本 N 的解除安裝程式與 quit 行為在 N 發佈後就改不了。唯一實作 `electron/installer-quit-request.ts`、`build/installer.nsh`；見 docs「holder 版」。
- 升級後（PLAN-065 W5 / T0861，D286 D4–D6）：條件全成立 → 自動接回（見「Recovery 提示期間的 `pty:create`」節），notice 多 `reattachedPtyCount`，toast `app.upgradeReattached` / `app.upgradeReattachedSameVersion`（`upgradeNoticeToastKey` / `upgradeNoticeToastValues`）；hello 失敗的 server（`endUnusableTerminalServer`：shutdown，Windows 仍在跑 → `forceStopTerminalServer`）的 registry PTY 是新的偵測來源 `noteIncompatibleServer`（版本不同或有 holder 紀錄才觸發）；收到清單且 0 個 PTY、hello 版本 ≠ 目前版本 → 換新（`shouldReplaceIdleServer`）。🔴 不自動 resume、不通知塔台；`ptyCount ≥ 1` 的既有 notice 不變。見 docs「holder 版：升級後自動接回…」。
- Windows 關機（PLAN-072 #1 / T1046，D685）：win32 以 `browser-window-created` 為每個視窗掛 `session-end`，`SessionEndRecorder`（`electron/session-end-record.ts`）一個行程同步寫一次 `<userData>/session-end-record.json`（版本、`reasons`、PTY、claude session）；🔴 只在 `session-end` 寫（不在 `query-session-end`）、不 `preventDefault`、不 flush-save、例外一律吞掉。下次啟動 `takeSessionEndRecord` 讀一次即刪，🔴 只在孤兒清理路徑採用（Terminal Server 存活 → 丟棄）；沒有紀錄時孤兒清理以開機時間 vs 舊 pid 檔 mtime 判斷重開（`detectShutdownInterruption`，寬限 `SHUTDOWN_BOOT_GRACE_MS`）。
- 判定在 `UpgradeInterruptionCheck.finish`：🔴 升級判斷與 notice 逐字不變、同時成立以升級為準；關機 notice 多選用欄位 `kind: 'shutdown'`（不帶 = 升級）、toast `app.shutdownInterrupted`（🔴 不共用升級文字）、agent `cause: 'shutdown'`（`session-start` 不移除，比照 `upgrade`）；同版只有孤兒、沒有重開證據（當機）照舊不顯示。日誌 `[session-end]` / `[shutdown-interruption]` 只記數量與 `reasons`。見 docs「Windows 關機：結束紀錄與開機時間判斷」。
- 完整條件、日誌、已知限制、驗證清單：[docs/agent-guide/upgrade-interruption.md](docs/agent-guide/upgrade-interruption.md)

## Windows PTY holder（PLAN-065 / T0862，D286）

- 用途：持有 ConPTY 的 Terminal Server 從**安裝目錄外**（per-user `%LOCALAPPDATA%\BAT-PtyHolder\<key>`、per-machine `%ProgramFiles%\BAT-PtyHolder\<key>`）執行，NSIS 升級只結束 BAT 主行程，shell 與長命令留在 holder，新版直接接回。總覽（架構、協定 v1 摘要、安裝 / 升級 / 降級 / 解除安裝的動作順序、已知限制、驗證清單）：[docs/agent-guide/pty-holder.md](docs/agent-guide/pty-holder.md)。
- 🔴 從 PTY holder 啟動：只有 win32 ＋打包版＋ NSIS 安裝（`resources\installer-quit-request.supported`）＋ `resolvePtyHolder`（`electron/pty-holder.ts`）驗證通過；其他情況 `forkTerminalServer`（`electron/main.ts`，唯一啟動點）逐字照舊 fork（例外見下一點）。holder 用 `spawn`（stdio 帶 `ipc`）、`cwd` = holder 目錄，不得改用 `fork`（Electron 一律加 `ELECTRON_RUN_AS_NODE`）。見 [docs](docs/agent-guide/terminal-server-recovery.md)「從 PTY holder 啟動」。
- 🔴 V8 新生代上限（T0890 / BUG-214，D313）：Windows 的 holder `spawn` 與沒有 holder 的 `fork` 都帶 `--max-semi-space-size=1`（唯一實作 `terminalServerV8Flags`，`electron/pty-holder.ts`）；只放啟動參數，不得放進 `NODE_OPTIONS` 或任何 env（server 的 env 疊進每個 PTY）；macOS / Linux 的 fork 參數不變。不影響 holder key 與接回（舊 holder 照舊接回）。見 [docs](docs/agent-guide/terminal-server-recovery.md)「Terminal Server 的 V8 新生代上限」。
- 🔴 stdio 繼承（BUG-213 / T0866，D291）：Windows 上 holder `spawn` 與沒有 holder 的 `fork` 都包在 `terminalServerStdioGuard.run`（唯一實作 `createWinStdioInheritGuard`，`electron/win-stdio-inherit.ts`）：同步地把 BAT 從呼叫端繼承來的標準 / CRT handle 設為不可繼承 → 啟動 → `finally` 只還原原本可繼承的；addon 不在 / 失敗 → 照舊啟動、記一行原因代碼；macOS / Linux 不載入。BAT 其他子程序的繼承不變。見 [docs](docs/agent-guide/pty-holder.md)「stdio 繼承」。
- 🔴 holder 不得叫 `BetterAgentTerminal.exe`、不得在 `$INSTDIR` 內；有程序在跑的 holder 目錄不得刪（`build/installer.nsh` `batPtyHolderInUse`）；NSIS 不強制結束程序。升級（含 `--updated` 的舊版解除安裝）不停 holder，真的解除安裝一律停；權杖不寫日誌、不進 env / 命令列。
- 唯一實作：打包 / 複製 `scripts/pty-holder.cjs`＋`build/installer.nsh`（T0858）、協定 `electron/terminal-server/protocol.ts`（T0857）、升級 quit `electron/installer-quit-request.ts`（T0860）、接回 / 不相容 / 換新 `decideHolderReattach` 等（`electron/upgrade-interruption.ts`、`main.ts` `startTerminalServer`，T0861）。
- 🔴 版本 N 的解除安裝程式與 quit 行為在 N 發佈後就改不了：改上述任一處、或發第一個有 holder 的版本前，跑 W6 真實升級驗收 `windows-upgrade-acceptance.yml`（`e2e/t0862-windows-upgrade-acceptance.spec.ts`，只在 GitHub Windows runner 執行，以預設 runtime 跑真的安裝程式；🔴 不得在開發機執行）；發佈後的手動驗收 `e2e/manual/nsis-reinstall-acceptance.ps1` 也檢查 holder。

## Child Process Spawning

新增涉及 child_process 的程式碼（特別是 IPC handler / wizard step / shell 互動）：

- ✅ 用 `execFile` 或 `spawn` + array args（既有 `electron/docker-detect.ts` / `electron/claude-resolver.ts` 為範本）
- ❌ 禁用 `child_process.exec` 模板字串呼叫（shell injection 風險；`execSync` 僅限 hardcoded 命令無 user input 的場景，如 `electron/codex-agent-manager.ts`）
- 任何外部輸入（distro / container name / profileId / path）使用前必過 regex `/^[a-zA-Z0-9._-]+$/` 白名單
- timeout 必設（建議 5s for 同步 detect / 30s for IO 操作）
- 注意：security hook 提示的 `src/utils/execFileNoThrow.ts` 在本專案**不存在**（hook 是泛用建議），沿用 Node 內建 `child_process.execFile` 即可

## Sub-agent / Active Tasks Tracking

- The Claude Agent SDK does **NOT** reliably emit `task_started` / `task_progress` / `task_notification` system messages.
- We track Agent/Task tools from `tool_use` blocks directly in `session.activeTasks` (in `claude-agent-manager.ts`).
- `stopTask()` falls back to using `toolUseId` as `task_id` when no mapping exists.
- Tool results for Agent/Task must clean up `activeTasks` entries.
- 例外：背景子代理（T0759 / BUG-190；`task_started.is_backgrounded` / `task_updated.patch.is_backgrounded` / `tool_use_result.status: 'async_launched'`）的 tool_result 只是啟動通知，項目保留到 `task_notification`（卡片標 `[completed]` / `[failed]` / `[stopped]`），上限是 query 結束；🔴 主回合 `result` 不清。`task_started` 把項目改以 task_id 為 key（`stopTask` 送 tool_use_id 會 resolve 但不停）。唯一實作 `applyToolResult`（`electron/claude-agent-manager.ts`）、卡片標示 `src/lib/agent-task-label.ts`；見 [docs](docs/agent-guide/claude-agent-sdk-cli.md)「Claude 面板的背景子代理」。
- 背景子代理執行中送出訊息（T0769 / BUG-192，D214）：T0815 起併入下一點；本點的路徑（背景子代理執行中且主回合已 `result` → `injectIntoOpenQuery`、否則中斷＋重送）只留給 `system/init` 沒有 `msg_lifecycle_v1` 的 CLI（`lifecycleReceipts === false`）。🔴 背景子代理執行中不得 `abort()` 或另開 query；`perTaskStopAffordance: true`（Esc 只停回合）；`exited with code` 的不 resume 重試只在尚未收到 `system/init` 時。見 [docs](docs/agent-guide/claude-agent-sdk-cli.md)「Claude 面板：背景子代理執行中送出訊息」。
- 主回合中送出排進同一個 query（T0815 / PLAN-058 W0，D259，取代 D214 P-2）：query 進行中送出 → `streamInput` 送進目前的 query（每則帶 `uuid`），等 `command_lifecycle` `queued` 回執（`INJECT_RECEIPT_TIMEOUT_MS` = 2 s）；reject 或沒回執 → 排隊、query 結束後 resume 送出。面板「待送」＋取消（`claude:queued-messages` 多 `waitsFor`、`claude:cancel-queued-message`），卡片等待時提示「請先回答上方問題」；`claude:result` 帶 `pendingTurns`，大於 0 時 renderer 不結束「執行中」。🔴 不 abort、不另開 query、不清權限 / 提問卡、不加「已中斷」前綴、不送空白訊息；同一則不得送兩次（以 uuid 去重，只有沒回執才重送）；`resetQueryUsage` 在該訊息自己的回合 `started`（上一回合已 `result`）時呼叫，不在送出時（query 的第一回合照舊在 `runQuery` 開頭）；Esc 先以 `cancelSdkQueuedMessage` 取消每則待送再 `interrupt()`；`Query.cancelAsyncMessage`（不在 `sdk.d.ts`）只經 `cancelSdkQueuedMessage`，SDK 升版必跑 `electron/__tests__/claude-send-during-turn.test.ts`。唯一實作 `sendIntoRunningQuery` / `onCommandLifecycle` / `fallbackPendingSend`（`electron/claude-agent-manager.ts`）、`queuedNoteKey` / `keepsStreamingAfterResult`（`src/types/claude-agent.ts`）。雙 Esc / 停止不變。見 [docs](docs/agent-guide/claude-agent-sdk-cli.md)「Claude 面板：主回合中送出排進同一個 query」。
- `TaskCreate` / `TaskUpdate` / `TaskGet` / `TaskList` 是工作清單工具，**不是** sub-agent（不進 `activeTasks`、不用 `flushSync`）；Claude 面板的 SDK spawn env 以 `claudeTodoToolsEnv`（`sdkSpawnEnv`，`electron/claude-agent-manager.ts`）開啟 `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`（T0725 / D195，已設此變數或 `CLAUDE_CODE_ENABLE_TASKS` 時不加），清單重播唯一實作 `src/lib/claude-task-list.ts`；見 [docs](docs/agent-guide/claude-agent-sdk-cli.md)「Claude 面板工作清單」。

## React Rendering

- Use `flushSync` from `react-dom` for Agent/Task tool state changes (`setMessages` in `onToolUse` and `onToolResult`) to prevent rendering delays from React 18 batching during streaming.
- Do NOT use `flushSync` for regular tool calls — only for state changes that affect the active tasks bar visibility.

## Status Line

- Our status line implementation is superior to external alternatives (e.g., ccstatusline). Do not replace it.
- 19 configurable items (`STATUSLINE_ITEMS` in `src/types/index.ts`) with custom colors, zone alignment, and template-based config.
- Usage polling: Chrome session key (primary, lenient rate limits) → OAuth fallback (strict rate limits).

## Claude Agent SDK / CLI

- 版本：`@anthropic-ai/claude-agent-sdk` `^0.3.331`（T0718 / D191 升 0.3 線，T0891 追到 0.3.331，含 8 個 `claude-agent-sdk-*` 平台子套件；peer `@anthropic-ai/sdk` `1.3.0`、`@modelcontextprotocol/sdk` / `zod` 沿用）、`@anthropic-ai/claude-code` `^2.1.331`（T0717、T0891；含 8 個 `@anthropic-ai/claude-code-*` 平台子套件）。
- 🔴 `claude-code-v2`（Claude Agent V2）已下架（D123 Phase 2，T0718 執行；SDK 0.3 移除 V2 session API）：存檔裡的這個 id（分頁 `agentPreset`、工作區 / Settings `defaultAgent`、`agentCustomArgs`、helper `--agent`）一律讀成 `claude-code`，唯一實作 `src/lib/retired-agent-presets.ts`（`agent-launch-settings.ts` 查找、兩個 store 載入、headless settings、`normalizeAgentAlias` 都經它）。顯示名稱 `Claude Agent`（T0722 / D194 拿掉「V1」，id 不變）；舊預設標題 `Claude Agent V1` / `V2` / `V1 (Worktree)` 列在同檔 `RETIRED_AGENT_PRESET_TITLES`：還原時改成新名稱、`isDefaultTerminalTitle` 仍當預設。不要再加 `unstable_v2_*` / `SDKSession` 用法。`claude:resume-session` 第 5 個參數（原 `apiVersion`）保留位置、忽略。
- 🔴 **服務端以 CLI 版本擋新模型**：CLI 太舊時 API 回 `400` + `error_code: "claude_code_version_too_old"`（原文例：`Claude Code 2.1.113 does not support this model; version 2.1.280 or newer is required`）。目前門檻：Opus 5.5 需 `>= 2.1.280`、Fable 5.1 需 `>= 2.1.251`（T0368 實測；門檻由服務端逐模型設定，隨時可能擴及其他模型）。⇒ **內嵌 CLI 落後即功能故障**，每次預覽版發布前應 `npm view @anthropic-ai/claude-code version` 追版。Claude 面板以 `src/lib/claude-error-classify.ts`（`classifyClaudeError`）辨識此錯誤，在原訊息後附 i18n 提示（`claude.claudeErrorHintCliTooOld*`：升級 BAT，或切 system runtime 並升級系統 claude），`claude:error` IPC 簽章不變（T0372）。
- 模型清單 `BAT_BUILTIN_MODELS`（`electron/claude-agent-manager.ts`）；5 系列原生 1M context，不加 `[1m]` 變體；新增 5 系列模型時同步補 `MODEL_LIMITS`（`estimateModelLimits()`）與 `electron/__tests__/claude-model-limits-and-call-usage.test.ts`。
- 計價唯一 `src/lib/model-pricing.ts`（`getModelPricing()` 以 `includes` 比對，**point release 必須排在 base model 之前**；新增模型時同步補 `src/lib/__tests__/model-pricing.test.ts`）；Cache History 邏輯 `src/lib/cache-history.ts`。CLI 的 result `modelUsage` / `total_cost_usd` 是 session 累計值：R 列 = 本回合累計 − 上一個 result 的累計（依 model；變小視為重置、resume 後第一列為 `R*`），唯一實作 `turnModelUsage`（同檔，T0744 / BUG-181），見 [docs](docs/agent-guide/claude-agent-sdk-cli.md)「Cache History 的 R 列：CLI 累計值換算」。
- `EFFORT_LEVELS` + `EffortLevel` 集中宣告於 `src/types/index.ts`，新增成員時只改 const。
- 面板 spawn env、關分頁、query 結束（T0814 / PLAN-058 W1）：`ELECTRON_RUN_AS_NODE=1` 只經 SDK 的 `options.env`（`sdkSpawnEnv(runtime, { electronRunAsNode })`），🔴 不得寫全域 `process.env`；`closeTerminalNow` → `claude:dispose-session`（`disposeSession`：abort、`close()`、移出 map），舊 host reject → `stopSession`，⏻ 重啟維持 stop＋start；`runQuery` 結束清 `queryInstance`（generator 守衛），account / 指令 / agents 讀 `lastQueryInit`。見 [docs](docs/agent-guide/claude-agent-sdk-cli.md)「Claude 面板：spawn env、關分頁、query 結束」。
- Claude 設定目錄（BUG-178 / T0730）：`CLAUDE_CONFIG_DIR`（trim 後非空）優先，否則 `<home>/.claude`；唯一實作 `resolveClaudeConfigDir`（`electron/claude-config-dir.ts`），面板歷史 / session 清單經 `panelClaudeConfigDir`（spawn env）。plugins 目錄（BUG-191 / T0760，CLI 2.1.316 實測）：`CLAUDE_CODE_PLUGIN_CACHE_DIR`（trim 後非空，整個目錄含 `installed_plugins.json`）優先，否則 `<設定目錄>/plugins`，唯一實作 `resolveClaudePluginsDir`（同檔；`findClaudeCtPlugins`、面板 `panelClaudePluginsDir` 經它）。🔴 不要手寫 `path.join(home, '.claude')` 或 `<config>/plugins`（`claude-config-dir.test.ts` source guard）；env 來源、例外與實測表見 [docs](docs/agent-guide/claude-agent-sdk-cli.md)「Claude 設定目錄」。
- 完整模型 / 計價 / Cache History / effort 說明：[docs/agent-guide/claude-agent-sdk-cli.md](docs/agent-guide/claude-agent-sdk-cli.md)

### Claude Runtime Selection (PLAN-027, v2.1.49+)

- 預設內嵌 claude CLI；`Settings → Advanced → Claude Runtime` 可切系統 claude（`fallbackToEmbedded` 預設開）。設定只影響新開的 session 與新開的終端。
- runtime router 讀設定的唯一入口 `resolveClaudeRuntime()`（`electron/claude-runtime-router.ts`）；內嵌 binary 位置 `resolveEmbeddedClaudePath` / `embeddedClaudeCandidates`（Windows 一律 `bin/claude.exe`；mac / Linux 打包版用平台子套件，BUG-118）。
- fallback 條件、常見故障表、跨平台安裝：docs 檔同節與 `docs/plan-027-cross-platform-verification.md`。

### Embedded claude auto-update 停用（BUG-059）

- embedded 與 system 的 spawn 都注入 `DISABLE_AUTOUPDATER=1`；`DISABLE_UPDATES=1` 只給 embedded，**system runtime 絕不注入**，決策集中在 `claudeUpdateGuardEnv(source)`（`electron/claude-resolver.ts`）。**不可**比照 `DISABLE_AUTOUPDATER` 寫進全域 `process.env`。
- 注入點、已知缺口與副作用：[docs/agent-guide/claude-agent-sdk-cli.md](docs/agent-guide/claude-agent-sdk-cli.md)

## Electron Runtime

- 本專案使用 Electron 45.x（Node 24、Chromium M156）。版號 **45.2.1**（T0784 / PLAN-053，2026-11-02 從 41.10.7 升；Node 24.22.1、Chromium 156.0.8078.75、V8 15.6、ABI 150）。沿革：PLAN-016 從 28.3.3 升 41（EXP-ELECTRON41-001），T0779 升到 41 線最後一版 41.10.7。45 暫定支援到 2027-04-27，46 會移除 `safeStorage` 同步 API（T0785）。
- Electron 42+ 的 binary 下載（T0784）：`electron` 套件沒有 postinstall，`npm ci` 不下載；第一次 `require('electron')` 或 `node node_modules/electron/install.js`（= `install-electron` bin）才下載，第一次下載時 stdout 會多一行 `Downloading Electron binary...`。`--ignore-scripts` 的 CI 照舊跑 `install.js`。見 [docs/agent-guide/npm12-install-scripts.md](docs/agent-guide/npm12-install-scripts.md)。
- main 行程 clipboard（T0784，Electron 44 起 W3C 寫法）：`clipboard.read()` / `write()` ＋ `ClipboardItem`，全部回 Promise，`readImage` / `writeImage` / `read(format)` / `availableFormats` 已移除。讀圖唯一實作 `readClipboardPng`（`electron/image-attachments.ts`）。T0893 / BUG-216：終端 Ctrl+V 判斷有沒有圖用本機 IPC `clipboard:has-image`（`hasClipboardImage`，只看 `clipboard.read()` 的 MIME 類型、不呼叫 `getType`）；`clipboard:read-image-data-url` 以 `readClipboardPng(…, { refuseAboveBytes: CLIPBOARD_IMAGE_EARLY_REFUSE_BYTES })`（2 × 10 MiB）在解碼前早退，10–20 MiB 照舊重新編碼後比 10 MiB；upload-client 也帶 `refuseAboveBytes`（T0895，見「遠端附件上傳暫存」）。macOS Finder 檔案路徑 `readClipboardFilePaths`（`electron/clipboard-file-paths.ts`，`text/uri-list` → `electron application/osclipboard;format="NSFilenamesPboardType"` → `…public.file-url`），寫圖在 `main.ts` `clipboard:writeImage`（`image/png`）。🔴 IPC channel 名稱、參數、回傳形狀不變；兩者都只記 MIME type 名稱的 debug log（`[clipboard] read-image` / `read-file-paths`），不記內容與路徑。
- native modules（Electron ABI 150；T0784 前 145）：目前沒有任何原生模組需要針對 Electron 重建。`@lydell/node-pty`、`@kutalia/whisper-node-addon` 都直接使用上游 prebuilt binary。`sharp`（含 `@img/*`）只是 devDependency，給 `scripts/generate-icons.js` 用，桌面 app 與 server bundle 都不打包（T0503）。T0492 移除了 app 與 server bundle 都沒用到的 `better-sqlite3`，postinstall 裡的 `electron-rebuild -f -w better-sqlite3`（T0473）也一起刪掉。T0492 在乾淨的 `npm ci` 上跑 `npx @electron/rebuild`：win32-x64 與 linux-x64 都是 0 個模組要重建，因為 prod 樹裡已沒有任何套件在根目錄放 `binding.gyp`（`sharp` 的在 `src/` 底下，不會被掃到）。CI 桌面 build job 的 `npx --yes @electron/rebuild` step 仍保留，原因是 darwin-arm64 host 沒有實測，留著當保險（現在等同 no-op）。例外：repo 自己的 N-API addon `native/win-stdio-inherit`（BUG-213 / T0866，win32-x64 才有，不綁 ABI）：只以 `npm run build:native-win`（devDependency `node-gyp`，不經 install script / `npm rebuild`）在 Windows 打包前建置，不提交 `.node`，afterPack 放到 `resources\native\`，`verify-native-modules.js` / `verify-packaged-native.js`（`win-stdio-inherit`）檢查，見 [docs](docs/agent-guide/packaging-release-checks.md)「Windows stdio 繼承 addon」。日後若新增需要 Electron ABI 的原生模組，要加回 postinstall rebuild（不經 `npm rebuild`，見下節「根 `postinstall`」），並把它列進 `verify-native-modules.js`。**不要**用 `npm rebuild <pkg>` 重建這類模組：它會重跑套件的 install script，`prebuild-install` 預設 `runtime=node`，下載回來的是 Node ABI 的 prebuilt，反而造成 `NODE_MODULE_VERSION mismatch`（T0473 以 npm 11.19.0 實測過）。
- BAT 內執行 `npm run dev` 需確認 `ELECTRON_RUN_AS_NODE` 未被污染（見 BUG-038 / T0161）。若 renderer 無法啟動且 log 出現 `ELECTRON_RUN_AS_NODE=1`，清除該環境變數後重試。T0814 起面板 query 不再寫全域 env（只放進 SDK spawn 的 `options.env`）。
- electron-builder 26.x（2026-04-18 PLAN-005 / EXP-BUILDER26-001 CONCLUDED，原 24.13.3 → 26.8.1，清除 9 個 Group A CVE，見 PLAN-003 Group A）；T0873（npm audit）升 26.18.0：NSIS 範本已核對、本機編過，發版前須跑 `windows-upgrade-acceptance.yml`（見 [docs](docs/agent-guide/packaging-release-checks.md)「NSIS：安裝前請 BAT 正常結束」）。

## Linux AppImage 的 sandbox 自動降級（T0799 / BUG-202，D244）

- 用途：Ubuntu 24.04 預設（`apparmor_restrict_unprivileged_userns = 1`）直接執行 AppImage 會因 `chrome-sandbox` 不是 root 4755 而 FATAL；啟動器偵測到時自動加 `--no-sandbox`，stderr 印 `[sandbox] userns restricted and chrome-sandbox not setuid root: starting with --no-sandbox (BUG-202)`、debug log 記 `[sandbox] …`。
- 🔴 只在「userns 用不了（AppArmor 限制且二進位沒被套 profile／`unshare` 失敗）＋`chrome-sandbox` 不是 root setuid＋參數沒有 `--no-sandbox`＋不是 `ELECTRON_RUN_AS_NODE`」全部成立時加；其餘原樣 `exec`。只影響 Linux AppImage，不改 Windows / macOS、`.desktop` 的 `Exec`。🔴 不能改成 main.ts `appendSwitch`（Chromium 在 JS 之前就決定 sandbox）。
- 唯一實作：`afterPack`（`scripts/version-manifest.cjs`）→ `scripts/appimage-sandbox-launcher.cjs`（把 Electron 二進位改名 `BetterAgentTerminal.bin`，原位置放 `/bin/sh` 啟動器，所以 `process.execPath` 是 `.bin`）；log 與標記 env 清除 `takeLinuxSandboxStart`（`electron/linux-sandbox-fallback.ts`）；打包後 `verify-packaged-native.js` `appimage-launcher`。
- 完整判斷、安全取捨、AppArmor profile 範例、已知限制、驗證清單：[docs/agent-guide/linux-appimage-sandbox.md](docs/agent-guide/linux-appimage-sandbox.md)

## 語音輸入可用性事先檢查（T0802，D247）

- 用途：所有平台在啟動後背景檢查一次 whisper addon 能不能載入；`unavailable` 時麥克風按鈕停用、滑過顯示原因與安裝指令，開始錄音（按鈕、Alt+M）被擋下並顯示同一段文字，Settings › 語音輸入顯示可用性與「重新檢查」。
- 🔴 檢查在短命子程序：`process.execPath` ＋ `ELECTRON_RUN_AS_NODE=1` 執行 `VOICE_PROBE_SCRIPT`（只 `require` addon、印一行就結束），`execFile` ＋陣列參數＋ 15 s timeout；app ready 後 5 s 才 spawn、每次啟動一次、結果只在記憶體。🔴 主行程不得提早載入 whisper；子程序 env（`buildVoiceProbeEnv`）不含 `BAT_*` / `CT_*` / 權杖類變數、不加 `LD_LIBRARY_PATH`；addon 路徑一律經 `locateWhisperAddon`（與正式載入共用）。
- 🔴 三態：`available` / `unavailable`（`missing-library` / `glibc-too-old` / `load-failed`）/ `unknown`（未檢查、逾時、當掉、無法啟動）。🔴 `unknown` 與 `available` 的畫面與行為和 T0802 前相同；正式載入（第一次辨識）的行為、log、錯誤訊息不變，成功時 `noteRealLoadSucceeded()` 以正式結果為準。
- `voice:*` 只在本機主行程（不在 `PROXIED_CHANNELS`、headless 沒有），remote profile / detached 視窗的辨識也在本機，可用性只有本機一份。
- 唯一實作：純函式 `src/lib/voice-availability.ts`（原因代碼、提示文字）、主行程 `electron/voice-availability.ts`（`createVoiceAvailability` / IPC `voice:getAvailability` / `voice:recheckAvailability` / `voice:availabilityChanged`）、renderer `src/lib/voice-availability-store.ts`、`MicButton.tsx`、`useVoiceRecording.ts` `start()`、`VoiceAvailabilityStatus.tsx`；字串 `voiceAvailability.*`。linux-acceptance V1：22.04 `unavailable(glibc-too-old)`、24.04 `available`。
- 完整規則、原因代碼表、UI 行為、日誌、遠端查證、已知限制、驗證清單：[docs/agent-guide/voice-availability.md](docs/agent-guide/voice-availability.md)

## Linux 缺中文字型的啟動提示（PLAN-064 / T0827）

- 用途：Linux 版只用系統 fontconfig 字型，WSL / 精簡發行版沒有中文與 emoji 字型時介面是方框（D270）。啟動 5 s 後以 `fc-list :lang=zh family` / `fc-list :charset=1f4e8 family` 各查一次（emoji 不用 U+1F600：DejaVu Sans 涵蓋該區會誤判），結果只在記憶體；本機主視窗以 Dialog 提示一次，英文在前、介面語言在後，附 `sudo apt update && sudo apt install -y fonts-noto-cjk fonts-noto-color-emoji`（只列缺的）與網站 `install#linux-fonts`，可「不再提示」（`linuxFontHintDismissed`）。
- 🔴 只有 Linux 檢查與提示；Windows / macOS 的 IPC 回 `unknown(not-linux)`，不排程、不 spawn、不記日誌。不自帶字型、不改 CSS `font-family` / xterm 字型（D270），不擋任何功能。
- 🔴 `execFile` ＋陣列參數＋ 5 s timeout、不經 shell；`fc-list` 不存在 / 逾時 / exit ≠ 0 / 輸出無法解析（任一查詢）→ `unknown`，絕不提示。只在 `app.whenReady` 裡、`startVoiceAvailabilityCheck()` 之後註冊與排程，import 期不做事。
- 🔴 顯示條件：缺中文只在介面語言是中文時列、缺 emoji 不限語言；只本機主視窗（不含 detached、remote profile 視窗），主行程 `claimHint()` 每次啟動只給一個視窗；Dialog 經 `ModalOverlay`＋[X]＋`onEscape`。
- 唯一實作：純函式 `src/lib/linux-font-hint.ts`（查詢、解析、`linuxFontHintItems`、指令）、主行程 `electron/linux-font-check.ts`（IPC `font-check:get` / `claim-hint` / `changed`，本機 `ipcMain.handle`）、元件 `src/components/LinuxFontHint.tsx`（App.tsx 接線）；日誌 `[font-check] …` 只記結果、原因、face 數、耗時，不記字型清單。
- 完整判斷表、顯示條件、日誌、WSL 實測、已知限制、驗證清單：[docs/agent-guide/linux-cjk-font-hint.md](docs/agent-guide/linux-cjk-font-hint.md)

## 本機開發：npm 12 install scripts（T0471 / T0473）

- npm 12 預設擋相依套件的 install scripts（`npm ci` 仍 exit 0，只在結尾警告）。`package.json` `allowScripts` 以 name-only entry 放行 `esbuild`、`@anthropic-ai/claude-code`。`electron` 於 T0784 移除（D223）：Electron 42 起它沒有 install script，binary 在第一次 `require('electron')` 時下載（見「Electron Runtime」）；`sharp` 於 T0874 移除（D298）：0.35 起沒有 install script。
- `electron-winstaller` 與 `fsevents` 刻意不列入、也不寫 `false`（npm 11 / CI 會遵守 `false` 而跳過它們的 script，改變 CI 行為）；`npm ci` 結尾列出它們屬預期。
- **`allowScripts` 是政策**：新增帶 install script 的相依時，放行或拒絕需塔台決策；不要用 `npm install-scripts approve --all` 或 `--dangerously-allow-all-scripts` 一次放行。
- 日後要加回 postinstall rebuild 時直接執行 `@electron/rebuild` 的 `cli.js`，不經 `npm rebuild`。
- 背景、手動補跑表、本機打包、CI 與 actions / runner 版本：[docs/agent-guide/npm12-install-scripts.md](docs/agent-guide/npm12-install-scripts.md)

## Build Toolchain

- Vite 7.x + `@vitejs/plugin-react` ^5、`vite-plugin-electron` ^0.29.1、`vite-plugin-electron-renderer` ^0.14.6；新增構建設定時留意 vite 7 移除的 API。下次升級 vite 8 等 `vite-plugin-electron@1.0.0` GA。
- mermaid 12 的 `elkjs`（`EPL-2.0 OR GPL-3.0-or-later`）不打包（T0878 / D299）：`vite.config.ts` 以 `resolve.alias` 把 `elkjs` 換成 `src/lib/elkjs-stub.ts`，圖指定 ELK 排版時，預覽改用 dagre 並顯示一行說明（T0879，`applyMermaidElkFallback`，`src/lib/mermaid-elk-fallback.ts`）。🔴 升 mermaid 必跑 `scripts/__tests__/no-elkjs-in-dist.test.mjs`（需先 `npx vite build`）。
- 完整說明：[docs/agent-guide/build-toolchain.md](docs/agent-guide/build-toolchain.md)

### electron-builder 26 migration notes

- `mac.notarize` 為 boolean，認證資訊從 `APPLE_*` 環境變數讀取。mac 只打 arm64 dmg（D136，不支援 Intel Mac）；**不要改成 `"universal"`**（D057）。
- 環境變數組合、Windows 打包驗收、arch 決策原因：[docs/agent-guide/build-toolchain.md](docs/agent-guide/build-toolchain.md)

## Remote 資安（PLAN-018 T0182）

- Remote server 以 `wss://` + 自簽憑證（`electron/remote/certificate.ts`），client 以 SHA-256 fingerprint（TOFU）驗證。憑證 `app.getPath('userData')/server-cert.json`，**不要手動刪除**（既有 client 全部失效）。
- Bind-interface：`localhost`（預設）/ `tailscale`（fail-closed，不 fallback）/ `all`。Token `server-token.json` 以 `safeStorage` 加密。`selfsigned@^5.x` 是 async API。
- safeStorage 只用 async API（T0785，Electron 46 移除同步 API）：唯一實作 `electron/remote/secrets.ts`（`isAsyncEncryptionAvailable` / `encryptStringAsync` / `decryptStringAsync`，整條介面回 Promise）。🔴 不得再呼叫同步 `isEncryptionAvailable` / `encryptString` / `decryptString`（`secrets.test.ts` source guard）；舊密文直接可解、不重新產生，Linux fallback 不變。
- SSH target（T0505）：`buildBaseSshArgs`（`electron/remote/ssh-args.ts`）；SSH 與 WSL 的 bundle 安裝共用 `electron/server-bundle-install-script.ts`（乾淨覆蓋、刪除白名單、精靈升級的 rollback，T0552 / T0554）；WSL 升版沿用 port `pickServerPortForUnit`（`electron/wsl-systemd.ts`）。
- 完整說明（QR payload、ProfilePanel、SSH wizard 安裝 / 啟動 / 取消 rollback、systemd / launchd 參數）：[docs/agent-guide/remote-security.md](docs/agent-guide/remote-security.md)

## 遠端 Tower 通知（PLAN-036 K）

- 遠端視窗（WSL / SSH / Docker）的 Tower 與本機一樣能派單、Worker 能回報。方案 A'（T0420 / D134）：為**每個 PTY** 簽發範圍權杖（`batcap.`），**server token 永不進 PTY env**；本機 PTY 自 T0575 起同樣（D149）。
- 唯一實作 `electron/remote/helper-capability.ts`：`HelperCapabilityRegistry`、`HELPER_CHANNEL_ROLES`（本機與 headless 共用）、`authorizeHelperInvoke`、`buildLocalHelperEnv`；遠端 env `buildHeadlessHelperEnv`（`electron/remote/headless-entry.ts`）。權限預設拒絕：tower 可派工 / `--close-worker` / `--set-role`，worker 只能 notify / `pty:write` / keypress 到綁定的塔台；T0607：worker 可 `question:ask` / `cancel`（目標固定綁定的塔台），tower 可 `question:answer`（`towerId` 須是自己），兩者皆可唯讀 `question:list` / `wait`。BUG-245 / T1007：指揮塔「▶ 執行」的 Worker 由主行程定角色（`terminal:panel-dispatch` / `decidePanelWorkerRole`，`electron/panel-worker-role.ts`）：工作區恰好一個已宣告塔台 → worker 綁它，否則 `restricted`（無 `BAT_TOWER_TERMINAL_ID`，只有 report-hook 與對自己的唯讀查詢）；🔴 只由主行程設定、絕不升成 tower，見 docs。BUG-258 / T1039：綁定時 `CT_MODE` = 該塔台 `--set-role --mode` 宣告的模式（`yolo` 另加 `CT_INTERACTIVE=0`；`panelWorkerCtMode` / `applyPanelWorkerCtMode`，同檔），受限 / 未宣告不注入，🔴 面板傳來的 `CT_MODE` / `CT_INTERACTIVE` 不採信。BUG-246 / T1010：PTY 已不在而重建的 Worker 分頁（面板 `panelWorker`、helper 派工 `helperWorker`）在 hold 放行後以 `rebuiltWorkerCreateOptions`（同檔）判定：存的塔台仍宣告中 → 再綁，否則 `restricted`；BUG-266 / T1078：接回、分頁還沒重送 `pty:create` 的塔台（主行程不知道工作區）以 BAT 存的分頁工作區比對（`savedWorkspaceOf`，🔴 不接受請求參數）。
- 本機權杖跨 BAT 重開保留（T0576）：`<userData>/helper-capabilities.json` 只存 SHA-256 digest，不含 token；token 不寫檔、不記日誌。
- 遠端呼叫 helper 用 `"${BAT_HELPER_NODE:-node}"`（遠端 PATH 不一定有 `node`）。
- **helper 回應必須以 frame id 比對**（BUG-114）：等待 `auth-result` / `invoke-result` 時只接受 `frame.id === 送出的 id`；新增 helper 腳本時沿用此規則。helper 測試須設 `BAT_HELPER_LOG_DIR` / `BAT_USER_DATA` 到 temp。
- 連線被拒時短暫重試（BUG-260 / T1044）：`bat-notify.mjs` 全部模式與 `bat-terminal.mjs` `--close-worker` / `--answer` 遇 `ECONNREFUSED` 以 1 → 8 s 退避重試、總計約 90 s（升級時 BAT 主行程重開的空檔），之後照原樣失敗；🔴 只重試 `ECONNREFUSED`（連上後的失敗不重試，不重送）、輸出 / exit code 不變，派工 / `--set-role` / 查詢 / hook / MCP 不重試。唯一實作 `connectWithRetry`（`scripts/_bat-connect-retry.mjs`，執行期 helper），對關閉埠的測試用 `FAST_CONNECT_RETRY_NODE_ARGS`，見 [docs](docs/agent-guide/remote-tower-notify.md)「連線被拒時短暫重試」。
- 完整 env、權杖範圍表、生命週期、限制、驗證清單：[docs/agent-guide/remote-tower-notify.md](docs/agent-guide/remote-tower-notify.md)

## helper 唯讀查詢 channel（PLAN-047 M1 / T0582）

- 五個 channel `terminal:whoami` / `terminal:list` / `terminal:get-state` / `terminal:read-output` / `terminal:wait`，唯一實作 `electron/terminal-query-handlers.ts`（`registerTerminalQueryHandlers`），本機與 headless 共用；只供 helper 經 RemoteServer 呼叫。
- 身分 = 權杖綁定（`HandlerContext.helper`），不接受參數宣告身分；範圍唯一實作 `authorizeHelperQueryTarget`（`electron/remote/helper-capability.ts`）：worker 對塔台只限 metadata。`list` 的 scope（`mine` / `workspace` / `towers`）誰能用由 `authorizeHelperListScope` 決定；`workspace` / `towers`（T0643）只給已宣告的塔台、只有 metadata，不放寬其他 channel。
- read-output 必經遮罩 `redactTerminalSecrets`（`src/lib/terminal-output-redaction.ts`）；wait 上限 45 s、每呼叫者同時 8 個；稽核 `[helper-query]` 不記輸出內容與權杖。
- 接回的 PTY（BUG-259 / T1067，`PtyManager.isReattached`：BAT 重開時從 `pty:list` 註冊、未 ⏻ 重啟 / 重建）沒記錄 `agentPreset` / workorder 時，查詢取已存分頁的值，Worker 再以 `claude-sessions.json` 還原的 agy id / claude session 名稱推 preset（`reattachedAgentPreset` / `reattachedWorkorder`）；🔴 PTY 自己記錄的值優先、不接受請求參數，見 docs「接回的 PTY 的 agent 與工單」。BAT 派出的 Worker（BUG-263 / T1068）：`createWithCommand` 以 `markDispatchedWorker` 標記，主行程把 preset＋`CT_MODE` / `CT_INTERACTIVE`＋pid 存進 `worker-launches.json`（`WorkerLaunchPersistence`，`electron/worker-launch-persistence.ts`），接回時同 pid 才以 `restoreWorkerLaunch` 只補空值（`isYoloTerminal` 讀 `launchCtEnv`）；🔴 不經 renderer、不寫 `customEnv` / `workorder`（`--close-worker` 歸屬不變），見 docs「接回的 Worker 的 preset 與 yolo」。
- 完整契約表、state / cursor 規則、遮罩樣式、shim 須知、已知限制、驗證清單：[docs/agent-guide/helper-query-channels.md](docs/agent-guide/helper-query-channels.md)

## BAT MCP shim（PLAN-047 M1 / T0584）

- `scripts/bat-mcp.mjs` 是 stdio MCP server（零依賴），8 個唯讀 tool 轉接 helper channel，以分頁自己的範圍權杖認證；T0608 起含 `bat_list_questions` / `bat_wait_question`，全部唯讀，問答寫入只走 helper。Settings「BAT MCP」`batMcpEnabled` 預設開（D152）。
- 🔴 日後若新增寫入型 tool，不得開放給 workflow 子 agent（PLAN-054 B4）；新增須另開工單、塔台決策，設計說明子 agent 如何拿不到（理由見 docs「寫入型 tool 的權限政策」）。
- 注入唯一實作 `electron/bat-mcp-launch.ts` `buildBatMcpLaunchArgs`（本機與 headless 共用）：claude 用 `--mcp-config=<file>`（**一定用 `=` 形式**，variadic 參數會吃掉 prompt）；codex 用 `-c mcp_servers.bat.*`，含 `env_vars`（codex 只轉送白名單 env）。🔴 不得改用 `mcp_servers.bat.env = { BAT_REMOTE_TOKEN = "…" }`（權杖值會出現在命令列與日誌）；新增 shim 讀的 env 時同步加進清單。
- 組裝點：renderer `withBatMcpLaunchArgs`（`src/lib/bat-mcp-launch.ts`）、helper 派工 `createAgentPromptCommandBuilder` 的 `batMcpLaunchArgs` dep。🔴 新增 claude / codex 啟動路徑時一律經這兩者之一（`bat-mcp-launch.test.ts` source guard 數 `buildLaunchCommand(` 次數）。
- 派工的 shell 只解析一次：`resolveDispatchShell`（`electron/terminal-command-handlers.ts`）同時決定 PTY 啟動的 shell 與引號 family（沒有持久化 shell 時用 `PtyManager.getDefaultShell()`，BUG-149 / T0593）；🔴 不要在 `createWithCommand` 或 consumer 另行推導（T0598 / BUG-151）。派工指令寫入前打進新分頁的輸入由 `PtyManager.holdInputForDispatch` / `writeDispatchCommand` 移到指令之後（BUG-151）；renderer 寫 agent 啟動命令的路徑（⏻、新開 / 還原 / 恢復 agent 分頁；T0956 / BUG-232 起含登入導引分頁（不送 Enter）與遠端工具安裝）同一套保留：`pty:create` / `pty:restart` 帶 `holdInputUntilLaunch` → `PtyManager.holdInputForLaunch`，命令一律經 `sendLaunchCommand`（`src/lib/launch-command.ts`）→ `pty:launch-command` → `writeLaunchCommand`（BUG-231 / T0951，[docs](docs/agent-guide/launch-command-input-hold.md)；🔴 結束 launch 保留時一律刪掉保留清單，空的也刪，否則之後的按鍵全被保留，BUG-234 / T0963）。codex 升版時必跑 `e2e/t0592-codex-tower-worker.spec.ts`（內嵌 `@openai/codex-sdk` / `@openai/codex` 目前 `0.172.0`，T0891）。
- 🔴 codex 共用 daemon（T0648 / BUG-159，T0651）：BAT 的 codex 分頁靠非 `features.*` 的 `-c`（`mcp_servers.bat.*`、派工的 `check_for_update_on_startup`）讓 codex 走 embedded，否則 shell 命令與 MCP 拿到 daemon（別的分頁）的 `BAT_*`；`features.daemon_auto_start=false` 擋不住已在跑的 daemon。BAT MCP 沒注入的手動分頁加 `--no-daemon`（codex `>= 0.156.0` 才加，`codexNoDaemonDecision` / `createCodexNoDaemonSupportCheck`；Windows 的 npm shim 讀檔追到原生 `codex.exe` 再探測，`resolveNpmCodexShim`，T0758，🔴 不經 shell 執行 `.cmd`），helper 派工不加。codex 升版時查 `tui/src/daemon_startup.rs` `config_exclusion`（[docs](docs/agent-guide/bat-mcp-shim.md)「codex 共用 daemon」）。
- 完整 tool 表、協定、連線、注入條件、日誌、健康檢查、已知限制、驗證清單：[docs/agent-guide/bat-mcp-shim.md](docs/agent-guide/bat-mcp-shim.md)

## Codex 預設模型（T1060，D708）

- 用途：Settings「Codex 預設模型」（`codexDefaultModel`，只有全域一層）填值後，codex-cli 分頁（新開 / 還原 / ⏻）與 codex 派工（helper、面板「▶ 執行」）以 `-m <model>` 啟動；分頁在 BAT MCP 參數之後，派工在 MCP 參數之後、`check_for_update_on_startup` 之前。Codex 面板（T1061）的**新對話**也用它（UI 初值與 `startSession` 同一個 `codexPanelModel`：分頁存的 `model` → 設定 → `BAT_DEFAULT_CODEX_MODEL` = `gpt-5.5`，主行程 `DEFAULT_CODEX_MODEL` 引用同一個常數）；🔴 續接（`resumeSession`）不套設定；新 session 在模型清單到時，模型不支援目前 effort 就以 `codexEffortForModel` 校正一次（不看分頁存的 effort：新分頁一律存了 `high`）。
- 🔴 留空（或值無效）時所有命令逐字不變（跟 Codex `config.toml`，面板仍 `gpt-5.5`）；自訂參數已指定模型（`-m` / `--model` / `-c model=` / `--profile` / `--oss`）不加；codex `resume`（`resumeCodexCliTab` 傳 `{ resume: true }`、`terminal:resume-interrupted-agent`）不加。
- 唯一實作 `codexModelLaunchArg`（`src/lib/codex-model-args.ts`，id 檢查 `/^[A-Za-z0-9][A-Za-z0-9._:-]*$/`、≤ 128、不小寫化），🔴 只在 `withBatMcpLaunchArgs` 與 `createAgentPromptCommandBuilder` 內各呼叫一次（`electron/__tests__/codex-default-model.test.ts` source guard）；不改 `buildBatMcpLaunchArgs` / `agent:bat-mcp-launch-args`。
- 完整命令位置、判斷表、日誌、daemon 查證、已知限制、驗證：[docs/agent-guide/codex-default-model.md](docs/agent-guide/codex-default-model.md)

## blocked 狀態偵測（PLAN-047 M1b / T0590）

- **契約**（T0590「介面契約」，CT 斷點 D 依此撰寫，不得單方更改）：`terminal:get-state` / `terminal:list` / `terminal:wait` 多一個 `blocked`（`blockedReason` = `permission` / `question` / `elicitation`），優先序 `exited` > `blocked` > `working` / `idle`；每個 state 回傳都帶 `blockedDetection`（`hook` / `osc` / `none`），`none` 的分頁永遠不會回 hook / osc 的 reason。T0607 / D156：另有 `blockedReason: tower`（`source: 'question'`，Worker 等塔台答覆，由 BAT 自己的問答 store 判斷，`none` 分頁也會回；優先序在 hook reason 之後），見「Worker 問塔台」節。
- 唯一實作：`TerminalBlockedTracker`、`registerReportHookHandler`（`electron/terminal-blocked-state.ts`）；hook 事件表 `BAT_CLAUDE_HOOKS`（`electron/bat-mcp-launch.ts`），經 `--settings=<dataDir>/bat-mcp/claude-settings.json` 注入（只對 claude-cli，設定檔只有 `hooks`、無權杖）。回報 channel `terminal:report-hook` 的目標永遠是呼叫者自己。
- hook 腳本 `scripts/bat-hook.mjs`：🔴 **不得影響 claude**：一律 exit 0、stdout 不輸出任何東西（`PermissionRequest` / `PreToolUse` 印 JSON 會替使用者做決定）、任何失敗靜默、總時限 `HOOK_DEADLINE_MS` = 1.8 s（stdin 300 ms、連線 1 s、invoke 1 s）。
- 使用者 / 專案設定 `disableAllHooks: true` 時 BAT hooks 也停用。🔴 不得在 `--settings` 寫 `disableAllHooks: false` 反制。
- 晚到的清除回報（T0790 / BUG-197）：hook 回報帶 `at`（hook 程序啟動時間，`process.hrtime` ns；🔴 不得改用牆鐘），清除類事件的 `at` 早於目前 `blocked` 的就不清；T0791 / BUG-198：`stop` 的 `at` 早於目前回合 `user-prompt-submit` 的 `at` 就不結束回合（兩者各自判斷）；沒有 / 不合法的 `at` 行為不變，`at` 不進任何查詢回傳。唯一實作 `parseHookAt` / `TerminalBlockedTracker.report`、`hookStartedAt`（`scripts/bat-hook.mjs`），見 docs「晚到的清除回報」。
- 排隊的權限詢問（T0918 / BUG-222）：claude 同一批多個權限請求同時開著（「2 of 3」）時，每個 `permission-request` 都記下；🔴 未結束 ≥ 2 個時使用者輸入 / 滑鼠按下不清除（hook 輸入沒有 `tool_use_id`、回答後沒有逐一的 hook），由 `post-tool-batch`（只結束該 agent 在它之前的請求）、`stop` / `user-prompt-submit`、PTY 結束清除；只有 1 個時照舊。唯一實作 `keptForQueuedPrompts` / `resolveBatch`（`electron/terminal-blocked-state.ts`），見 docs「排隊的權限詢問」。
- 晚到的設定（T0926 / BUG-224）：AskUserQuestion 先回報 `ask-user-question`、再回報 `permission-request` tool=AskUserQuestion；使用者輸入 / 滑鼠按下在第二個到達前清除 `question` 時記下該提示，5 s（`ANSWERED_QUESTION_LATE_HOOK_MS`）內晚到的第二個 hook 不設回（反序須兩邊 `at` 且較早）。🔴 時間窗只用單調時鐘（`AgentTurnOptions.monotonicNow`），不拿主行程時間與 `at` 比；🔴 只適用 `question`，下一個提示（先到的 `ask-user-question`）、權限詢問照常 `blocked`。唯一實作 `lateHookOfAnsweredQuestion` / `clearAnswered`（同檔），見 docs「晚到的設定」。
- 滑鼠回答（T0757 / BUG-188，D209）：blocked 中的分頁收到滑鼠左鍵按下 → 清除 hook reason（`hasMouseButtonPress`，`electron/terminal-blocked-state.ts`；`PtyManager.noteMousePress`）。🔴 仍不算使用者輸入（不更新 `lastUserInputAt`，`--close-worker`、用量限制等待不被滑鼠取消），不清 codex `input`。實機查證表見 docs「滑鼠回答」。
- codex（T0621 / D158，契約 C-1–C-8）：codex `>= 0.163.0` 自己在 PTY 送 OSC 7501（`state=idle|working|blocked|clear`）；`blocked` → `blockedReason: input`（`source: 'osc'`，與 hook reason 同級、優先於 `tower`），`working` / `idle` / `clear` / PTY 結束 / recovery 清除（0.166+ 的 `done` / `error` 解析為 `idle`，T0717），🔴 使用者輸入**不清除** `input`；第一個序列把 `blockedDetection` 設為 `osc`（已是 `hook` 時忽略）。解析唯一實作 `src/lib/codex-terminal-state.ts`，接在 `PtyManager.enqueuePtyOutput`（🔴 只讀、不改寫輸出）與 `handleReplayBuffer`（BAT 重開補掃），轉換 `TerminalBlockedTracker.observeCodexState`。🔴 不得注入 codex hooks、`-c notify`、`-c tui.*`。T0988：osc 分頁不再一律 `input`——agy（`app=antigravity`）的 `kind=permission` / `question` 回同名 reason（`source: 'osc'`），使用者輸入 / 滑鼠不清除（以 `source` 判斷），見「Antigravity CLI」節。
- claude（PLAN-061 / T0811，D229）：非 Windows 主機上 hooks 關閉（`none`）的 claude 分頁改用 claude 的 OSC 7501（`app=claude-code`，規則同 codex，hook 分頁忽略）。claude 要終端回覆探詢 `ESC ] 7501 ; ?` 才送：`PtyManager.enqueuePtyOutput` 看到探詢 → `replyToProgramStatusProbes` 以 `PtyManager.write` 寫固定 `PROGRAM_STATUS_PROBE_REPLY`、每個探詢一次（不算使用者輸入）。🔴 replay（`handleReplayBuffer`）不回；PTY 主機 `win32`（`hostPlatform`，系統 ConPTY 丟 OSC 回覆）不寫；帶 `id=` 的子紀錄不影響分頁、沒有 `id` 的 `state=clear` 才是分頁 clear；白名單 `codex` / `claude-code`、上限 4096；`title` / `msg` 不解碼、不存、不記日誌（唯一例外：契約 2 agy 塔台分頁的 `state=done` `msg`，T0993 / U-87，scanner 只在 PtyManager 要求時讀，見「Antigravity CLI」節）；不注入 claude 參數或 env。claude 升版時的檢查見 docs「claude（OSC 7501）」。
- 完整事件表、清除規則、注入條件、codex 轉換表、日誌、已知限制（含滑鼠回答的清除漏洞）、驗證清單：[docs/agent-guide/blocked-state.md](docs/agent-guide/blocked-state.md)

## Worker 啟動確認（T0600，D154）

- 用途：helper 派工 exit 0 後塔台仍不知 Worker 是否真的啟動（BUG-151）。claude 的 `SessionStart` hook（async、無 matcher）經 `terminal:report-hook` 回報 `session-start`，狀態查詢揭露，helper 加 opt-in 等待。
- **契約**（T0600「介面契約」，CT 依此撰寫，不得單方更改）：`terminal:get-state` / `terminal:list` / `terminal:wait` 每個 state 回傳多 `agentStarted: true | false | null`（`true` 時 get-state / wait 另回 `agentStartedAt` ms；`null` = `blockedDetection: none`，無法判定，**不得**當成啟動失敗；T0621：`osc` 分頁以第一個 OSC 7501 為準，之前 `false`）；`terminal:wait` 多 `until: 'agent-started'`。helper `bat-terminal.mjs … --notify-id "$BAT_TERMINAL_ID" --wait-started <ms>`（上限 120000，必須帶 `--notify-id`）：stdout 最後一行 `  started: <ISO>` exit 0 / `  started: unknown` exit 0（stderr `wait-started: <CODE>`）/ `  started: unconfirmed` exit **8**（stderr `create: LAUNCH_UNCONFIRMED`，分頁不關閉）。不帶參數時輸出與 exit code 完全不變；舊 helper → `Unknown option '--wait-started'` exit 1、不建立分頁。
- 唯一實作：狀態 `TerminalBlockedTracker`（`electron/terminal-blocked-state.ts`，`session-start` 不影響 `blocked`），讀取 `stateOf` / `agentStartedFields`（`electron/terminal-query-handlers.ts`），等待 `runWaitStarted`（`scripts/bat-terminal.mjs`），hook 表 `BAT_CLAUDE_HOOKS`；本機與 headless 共用。
- 生命週期比照 `blocked`：PTY 結束 / restart / Terminal Server recovery 清除（結束紀錄保留 `agentStartedAt`），使用者輸入不清除，只記每個 PTY 第一次 `SessionStart`。
- claude 自己的設定關閉 hooks（managed / 使用者設定檔的 `disableAllHooks`、managed 的 `allowManagedHooksOnly`；`claudeHooksDisabledBy`，`electron/bat-mcp-launch.ts`）→ 參數照注入、分頁記 `blockedDetection: none`。🔴 hook 腳本規則沿用 T0590（exit 0、stdout 不輸出：`SessionStart` 的 stdout 會進對話上下文；不送 `source` 等 payload）。
- 方案 B（只記日誌）：派工指令寫入後 10 s 內輸出含 `command not found` 等 → `[agent-command] launch-suspect`（`LaunchSuspectWatcher`）。
- codex（T0621 / D158）：helper 派工的 codex 先 `codex --version`（`createCodexOscVersionCheck`，`electron/codex-osc-version.ts`：`execFile` + 5 s timeout，路徑 + mtime 快取）；`>= 0.163.0` → 啟動即 `blockedDetection: osc`（`--wait-started` 可回 `started` / `unconfirmed`），確認不到 → `none`（🔴 回 `unknown`、絕不回 `unconfirmed`）。派工的 codex 命令另加 `-c check_for_update_on_startup=false`（`createAgentPromptCommandBuilder`，自訂參數已設時不加，手動分頁不加）。BUG-257 / T1038（D666）：codex 的「Trust this folder?」不送任何 OSC，派工（helper 與面板「▶ 執行」）的 codex 再加 `-c 'projects={'<spawn cwd>'={trust_level='trusted'}}'`（只信任該次 cwd、worktree 派工以最終 cwd 重組；🔴 inline table＋TOML literal string，不用點號寫法；自訂參數已含 `projects`、resume、手動分頁不加；唯一實作 `src/lib/codex-dispatch-trust.ts`）。codex 升版時必跑 `e2e/t0621-codex-osc-state.spec.ts`。
- 完整契約、CT 判斷、版本判定、日誌、實機查證、已知限制、驗證清單：[docs/agent-guide/worker-launch-confirmation.md](docs/agent-guide/worker-launch-confirmation.md)

## Worker 問塔台（PLAN-048 / T0607）

- 用途：yolo Worker 以結構化通道問塔台、等答覆，取代 CT 的工單檔往返（D155 / D156）。
- **契約**（T0606 回報區「介面契約草案」C-1–C-11，CT-T019 依此撰寫，不得單方更改）：channel `question:ask` / `question:cancel`（worker）、`question:answer`（tower，`towerId` 綁定自己）、`question:list` / `question:wait`（唯讀，≤ 45 s）；id `q-<boot>-<rand>`，BAT 重開後回 `lost`；Worker 有 blocking 待答問題時 state = `blocked` / `blockedReason: tower` / `source: 'question'`，每個 state 回傳帶 `pendingQuestions`。
- 唯一實作 `electron/tower-questions.ts`（store + `registerTowerQuestionHandlers`，本機與 headless 共用、不 import electron）；狀態合成在 `terminal-query-handlers.ts` `stateOf`（`getQuestionSummary`）；PTY 結束經 `onPtyExit`、Terminal Server recovery 經 `PtyManagerDeps.onServerRecovery` 取消問題。
- helper（T0608，契約 C-5，唯一實作 `scripts/bat-notify.mjs` / `scripts/bat-terminal.mjs`）：Worker `bat-notify.mjs --ask --source T#### --target "$BAT_TOWER_TERMINAL_ID" [--submit | --no-pty-write] "T#### 提問" < question.json`（exit `0` / `3` / `10` TOO_MANY_QUESTIONS / `1`；notify 任一步失敗（`--ask` 下 `terminal:notify` 回 `false` 也算）→ 先 `question:cancel` 再 exit 1，stderr `ask: NOTIFY_STEP <notify|pty-write|keypress>` + `ask: NOTIFY_FAILED`，T0716）、`--wait-answer <id>`（stdout 一行 JSON，任何狀態含 `lost` 都 exit 0）、`--cancel-question <id>`（已結束與 `lost` 也 exit 0：🔴 看 `status:` 行，`cancelled worker` 才是取消了，T0611）；塔台 `bat-terminal.mjs --answer <id> --notify-id "$BAT_TERMINAL_ID" [--choice <n>] < answer.txt`（`0` / `3`（含 `answer: LOST`）/ `4` / `9` CLOSED / `1`）。
- 🔴 `terminal:notify` 不得寫 PTY（CT v5.15.0 的批次提問依賴：前 N-1 題 `--ask --no-pty-write` = 只有 `question:ask` → `terminal:notify`，最後一題 `--submit`）：handler 只發 `terminal:notified`（toast / 徽章 / Worker 分頁標記），不切換分頁或焦點；`notified: yes` 不代表有視窗顯示。守門 `terminal-handlers.test.ts` / `bat-notify-questions.test.mjs`（T0716）。
- 🔴 BAT MCP 維持全唯讀：只有 `bat_list_questions` / `bat_wait_question`（invoke 逾時 55 s），不得新增問答寫入 tool（D155 / D156），所有 tool `readOnlyHint: true`（`bat-mcp.test.mjs` 斷言）。
- 🔴 問題 / 選項 / detail / 答案只存在主行程記憶體、收件即 `redactTerminalSecrets`，**不寫入任何檔案**；`[tower-question]` 日誌與 bat-scripts.log 只記 id / 長度 / 數量 / 結果，永遠不記內容與權杖。
- 🔴 helper 的問題 / 答案內容只從 stdin 讀（UTF-8、≤ 64 KiB），不得放 argv（helper 把完整 argv 寫進 bat-scripts.log）；helper 日誌只記 id / 長度 / 選項數 / choice / 結果。
- 🔴 使用者在 Worker 分頁輸入**不清除** `tower`、不取消問題（中斷後由 120 s 租約到期 `expired` / `not-polled`）。
- 完整契約、helper / MCP 細節、限制常數、結束原因、日誌、已知限制、驗證清單（含 e2e `e2e/t0611-tower-question.spec.ts`）：[docs/agent-guide/tower-questions.md](docs/agent-guide/tower-questions.md)

## Worker／塔台提示（T1057）

- 用途：Settings → 通知「Worker／塔台提示」以音效（WebAudio 內建音或本機音檔）/ 系統通知提示 ① Worker 提問（`?`、hook question / elicitation、codex input；不含 permission）② 工單完成（ask：回報時；yolo：回報後塔台下一個回合結束）③ 塔台回覆（塔台回合結束，與 ② yolo 去重）；同類 2 s 合併、yolo 30 分鐘逾時。🔴 三種都**預設關**，關閉時不呼叫 IPC、不寫日誌。
- 🔴 yolo 由 renderer 依 `terminal:role-changed` 的塔台宣告 `mode` 判斷；**不改** `terminal:notify` handler / `terminal:notified` payload / `terminal-handlers.test.ts` 的 T0716 守門。順序以本視窗收到事件為準（T0694），不拿主行程時間比。只由持有分頁的視窗提示（`ownsTerminalForCloseRequest`）。
- 🔴 主行程 IPC `worker-alert:*` 只在本機（`ipcMain.handle`；不進 `registerHandler` / `PROXIED_CHANNELS` / `HELPER_CHANNEL_ROLES`，`proxied-channels-binding.test.ts`）；讀音檔只限 settings 存的或選檔對話框選過的路徑（`<userData>/worker-alert-sounds.json`）、`path.resolve` 後全等、wav / mp3 / ogg / m4a、≤ 5 MB（讀前讀後各檢）。通知與日誌只含分頁 id、工單編號、塔台分頁標題（D155）。
- 唯一實作：`src/lib/worker-alerts.ts`（`WorkerAlertTracker` / `WorkerAlertController`）、`src/lib/alert-sound.ts`、`electron/worker-alert-sound.ts`、`src/components/WorkerAlertsSection.tsx`；`App.tsx` 只接線。既有 Claude 面板通知（`notifyOnComplete` 等）不變。
- 完整規則、IPC、白名單、已知限制、驗證：[docs/agent-guide/worker-alerts.md](docs/agent-guide/worker-alerts.md)

## 塔台等使用者回答時保留 Worker 通知（T0788 / BUG-196，D227）

- 用途：塔台停在權限對話框 / AskUserQuestion / codex 審批時，Worker `bat-notify --submit`（含 `--ask --submit`）的 Enter 會替使用者作答（T0787：30 / 30）。主行程把 helper 送來的文字＋Enter 整組保留，離開 blocked、安靜 1 s 後依序送出。
- 🔴 觸發只限 `ctx.helper` 的 `pty:write` / `terminal:keypress`、目標 reason `permission` / `question` / `elicitation` / `input`；`tower` 不觸發，`blockedDetection: none` 照舊送出（記 `skipped (detection none)`）；本機視窗 / headless client 輸入與 `{ auto: true }` 不保留。目標已有保留項目時，後到的 helper 寫入排在後面。
- 🔴 保留時回 `{ ok: true, held: true }`：bat-notify / bat-terminal 的 exit code 與 stdout 不變（不加 `--report-hold`）；第 9 筆回 `held-full`（exit 1；`--ask` 先取消題目），配對的 Enter 併入不佔名額；🔴 不設逾時（D228：丟棄會無聲遺失、照送會重現 BUG-196），只在送出、使用者取消、PTY 結束 / ⏻ / recovery 時離開佇列；不持久化。常數 `NOTIFY_HOLD_*` 集中在同檔（CT 確認中，改值只改常數）。
- 🔴 helper 的 submit Enter（renderer `dispatchEnter`，`terminal:keypress`）寫 `{ auto: true }`：不算使用者輸入（不清 ⚠️、不更新 `lastUserInputAt`、不取消用量限制等待）；焦點行為不變（`restoreFocus` 只給 T0566）。
- 🔴 日誌 `[notify-hold] held|sent|cancelled|dropped …` 只記 id / reason / 長度，不記文字；「待送 N」清單（`src/types/notify-hold.ts`）也不含文字。
- 唯一實作 `NotifyHoldController`（`electron/notify-hold.ts`，不 import electron，本機與 headless 共用）；`pty.ts` / `terminal.ts` 只接線，不改 `TerminalBlockedTracker` 的判斷。縮圖「📨 待送 N」與取消：`src/stores/notify-hold-store.ts`、`TerminalThumbnail.tsx`，IPC `terminal:notify-hold-list` / `-cancel` / `-send-now` 與事件 `-changed` / `-reminder`（T0908 起 proxied：共用 handler `registerNotifyHoldHandlers`，遠端視窗看得到 bat-server 的清單；🔴 不是 helper channel，handler 另拒 `ctx.helper`）。
- 契約 2 塔台（PLAN-068 W1＋W2 / T0904）：同一個 controller 另以 `draft`（`trackDraft`，`src/lib/tower-input-draft.ts`）、`reading`（`TowerReadingTracker`，最長 60 s、不擋回答；alt buffer 往上捲後維持到按鍵 / 點擊 / 分頁切走 / 捲回，T0917 / BUG-221，normal buffer 不變）保留、原子送出，submit Enter 走 `terminal.input('\r', false)`（B0，`src/lib/tower-submit-enter.ts`）。🔴 只在 `towerContractStatus` `match` 時；其他分頁、T0566 與上列規則逐字不變（`notify-hold.test.ts` 不改）；「立即送出」不越過 prompt reason。見 [docs](docs/agent-guide/tower-inbox.md)「通知保護」。不進輸入框的按鍵（T0940 / BUG-227）：hook / osc 提示期間的單一按鍵不改變草稿（`trackDraftDuringPrompt`，提示狀態由 `pty.ts` 在 `noteUserInput` 前取）；claude 單鍵調查列的有效鍵不算草稿（`SingleKeyPromptScanner` 經 `onPtyOutput` 只讀比對圖例，圖例字串只在 `src/lib/tower-input-draft.ts`）；🔴 判不出照舊保留，見 docs「不進輸入框的按鍵」。claude 取走輸入框（T0964 / BUG-235）：`user-prompt-submit` hook 清掉送出前的草稿（T0972：所有分頁都清，因為啟動參數回合早於塔台宣告契約 2；只有契約 2 塔台讀草稿；PtyManager deps `onUserPromptSubmit` → `onPromptSubmitted`；🔴 hook 前 `NOTIFY_HOLD_SUBMIT_QUIET_MS` 內有輸入或 `NOTIFY_HOLD_SUBMIT_ENTER_GUARD_MS` 內有 Enter 就保留，不拿主行程時間與 `at` 比；T0978：啟動命令以 `/control-tower` 結尾的 PTY 的第一個 submit 不套 Enter 窗，唯一判斷 `PtyManager.isLaunchPromptTurn`）；待送佇列已有相同回答行不再排入；草稿由無變有記 `draft set cause=<類別>`（不記內容），見 docs「claude 取走輸入框時清掉草稿」。選單開著時的回答（T0965 / BUG-236）：契約 2 塔台的 AskUserQuestion 選單開著（`question`，或 tracker 的 `hasOpenQuestionMenu`：輸入 / 滑鼠清掉 `question` 後選單仍開著）時，待辦分頁的回答保留，使用者沒在操作、輸出安靜後 BAT 送一個 Esc（不算使用者輸入），PTY 有回應才送文字，3 s 沒回應就留在待送、不送第二個 Esc；🔴 只限回答，Worker 通知與 `permission` / `elicitation` / `input` 不送 Esc；唯一實作 `considerMenuEsc`（`electron/notify-hold.ts`）、選單紀錄 `TerminalBlockedTracker`，見 [docs](docs/agent-guide/tower-inbox.md)「選單開著時的回答（T0965）」。T0968（CT ≥ 6.4.0-pre.1 的 `inbox_features: menu` + `menu_open`）：回答帶選用參數 `menu`，只有回答的 `U-n` 在 `menu_open.ids` 且 `opened_at` 對得上選單紀錄時才送 Esc，否則保留到選單關閉；沒帶 = T0965；契約 2 塔台的 Worker 通知在只剩選單紀錄時也保留（不送 Esc）；唯一實作 `menuEscDecision`（同檔）、解析 `parseMenuOpen`（`src/lib/tower-inbox.ts`），見 [docs](docs/agent-guide/tower-inbox.md)「選單交接：讀 CT 6.4.0 的 `menu_open`（T0968）」。T0971：提示行經唯讀 proxied `tower-inbox:menu-hint`（`menuEscPreview`，🔴 非 helper channel、renderer 不比時間）；`menu_open.ids` 部分無效 → 整個無效（🔴 保留），見同節。T1021 / BUG-250：選單將開（回答的 `U-n` 在 `menu_open.ids`、`menuEscDecision` 以現在時間 = `esc`、還沒有選單紀錄、塔台回合進行中）時回答也保留，選單開了走 Esc、回合結束 / 5 分鐘 /「立即送出」照常送出（唯一實作 `menuPendingFor`，同檔；🔴 只限回答），見 [docs](docs/agent-guide/tower-inbox.md)「選單將開」。
- 完整契約、常數、日誌、已知限制、驗證清單（e2e `e2e/t0787-notify-into-blocked-tower.spec.ts`）：[docs/agent-guide/notify-hold.md](docs/agent-guide/notify-hold.md)

## 塔台自動換新對話（T1053）

- 用途：契約 2、BAT hooks `ok` 的 Claude 塔台呼叫 `bat-terminal.mjs --new-conversation [--now] [--countdown <秒>]`，BAT 在**它自己的分頁**等回合結束 → 閒置（`--now` 跳過）→ 倒數 → 送 `/clear` → 新 session → `/control-tower`（不附加文字）。Settings 預設關（`towerAutoNewConversation*`，主機每次要求與送 `/clear` 前重讀）。CT 判斷要不要換，BAT 只負責怎麼換（D697）。
- 🔴 契約（T1051〈六〉，不得單方更改）：exit `0`（stdout 最後一行 `  new-conversation: scheduled (countdown <秒>s, source <settings|tower>)`）/ `13` `ALREADY_SCHEDULED`（任何未結束的排程或換新，不重設倒數；`clear-timeout` 與 hold 已放的 `failed` 不算）/ `11` `DISABLED` / `12` `NOT_ELIGIBLE <not-contract-tower|not-claude|hooks-not-ok|cooldown|no-window>` / `3` `NOT_FOUND` / `1`，stderr `new-conversation: <CODE>`；`bat_whoami` 的 `towerAutoNewConversation`（只給已宣告塔台，`contextThresholdPct` = 生效 auto-compact 視窗百分比，BAT 只存，D699）。
- 🔴 `terminal:new-conversation` 只給 tower、只作用於呼叫者自己（`ctx.helper.terminalId`），`authorizeHelperInvoke` 只收 `now` / `countdownSeconds`（5～600）；`-list` / `-cancel` 是視窗的 proxied channel，不進 `HELPER_CHANNEL_ROLES`、handler 另拒 helper。BAT MCP 仍全唯讀。
- 🔴 送 `/clear` 前守門（設定、資格、回合、`blocked`、選單、草稿、有視窗、PTY 安靜 5 s）不符就**取消**；唯一例外（BUG-265 / T1072）：倒數結束時**只有**「PTY 安靜」不符 → `waiting-quiet` 等安靜（上限 `TOWER_NEW_CONV_QUIET_WAIT_MAX_MS` = 30 s），安靜後**全部**守門重跑才送，到上限仍有輸出 → 取消 `output-active`，被守門取消時持有分頁的視窗留原因（橫幅＋系統通知）。`/clear` 之前（含等待中）的取消來源只有使用者輸入（`fromUser && !isTerminalAutoReply`）、取消鈕、新回合、session 改變、PTY 結束 / 重建、recovery。見 docs「輸出未安靜：先等再送」。
- 🔴 Worker 通知從 `/clear` 起由 swap hold 保留（`new-conversation`，`holdReason` / `headHold` 都排在提示原因之後），只有**同一 PTY 新的 `--set-role tower`**（`getTowerDeclarationCount`）放行；`waiting-declare` 120 s 或 `/clear` 後 `failed` → 停滯，只有「立即送出」能結束；不設自動送出（D228）；`clear-timeout` 放 hold、不補送。
- 🔴 `main.ts` 的 `NotifyHoldController` `emitKeypress` 不改（送 Enter 前的視窗檢查用控制器的 `canDeliver`）；`notify-hold.test.ts` 不改；`/clear`、`/control-tower` 由 `sendSystemLine` 寫、Enter 走 `{ auto: true }`，都不算使用者輸入。
- 唯一實作：`TowerNewConversationController` / `registerTowerNewConversationHandlers`（`electron/tower-new-conversation.ts`，不 import electron，本機與 headless 共用）、`setSwapHold` / `sendSystemLine`（`electron/notify-hold.ts`）、型別與設定讀取 `src/types/tower-new-conversation.ts`、`runNewConversation`（`scripts/bat-terminal.mjs`）。日誌 `[tower-new-conv]` / `[notify-hold] swap-hold` 只記 id、階段、原因、秒數。
- 畫面（T1064）：store `src/stores/tower-new-conversation-store.ts`（🔴 倒數 = 事件 `remainingMs`＋本視窗 `performance.now()`，不比主機時間；系統通知只在持有分頁的視窗發一次，`deliverTowerNewConversationAlert`）、橫幅 `TowerNewConversationBanner.tsx`（不搶焦點、不攔 xterm 鍵盤）、縮圖 `TowerNewConversationThumbnailOverlay.tsx`（`pointer-events: none`）、Settings `TowerNewConversationSettingsSection.tsx`（範圍外不存）；「📨 待送」的「立即送出」只在 `stalled` 時出現。見 docs「畫面」。
- 完整契約、狀態機、停滯出口、給 B 單的事件形狀、已知限制、驗證：[docs/agent-guide/tower-new-conversation.md](docs/agent-guide/tower-new-conversation.md)

## 塔台回合訊息卡（PLAN-068 W3 / T0905）

- 用途：契約 v2 塔台每回合一張卡片（該回合最後一則助理訊息），顯示在待辦分頁「💬 塔台訊息」區與縮圖 `💬N`。來源：claude-cli 塔台的 `Stop` hook `last_assistant_message`（claude ≥ 2.1.47；`BAT_HOOK_SET` = 2 寫在 `BAT_CLAUDE_HOOKS` 旁）、Claude 面板塔台的 query `result`、agy 塔台的 OSC `done` `msg`（T0993 / U-87，`source: 'osc'`，只對契約 2 agy 塔台分頁解碼）；codex 塔台沒有（D158）。W3（T0905）資料層＋W6（T0909）UI 合為本節。
- 🔴 只留 `towerContractStatus === 'match'` 的分頁與面板塔台，其他收到即丟、不存內容；收件即 `redactTerminalSecrets`、上限與已讀 / 釘選在 host、只在記憶體（PTY 結束 / recovery 清空）；日誌不記內容。
- 🔴 卡片內容只以 React 文字節點顯示（不以 HTML 解譯）；未讀數不算進待辦分頁標題數字；加亮行只是提示、不解析。
- 🔴 hook 規則（T0590）不變：只有 `stop` / `session-start` 多帶 `origin` / `set`，其他事件逐字不變；同一 PTY 收過 `injected` 後 `plugin` 回報回 `duplicate`。`tower-cards:*`（含 `set-panel-tower`）與事件 `tower-cards:changed`（只有數字）不進 `HELPER_CHANNEL_ROLES`，handler 另拒 `ctx.helper`。
- 面板塔台：工作區 `_tower-state.md` `bat_contract` = 2 且沒有已宣告塔台分頁 → 該工作區所有 Claude Agent 面板；唯一實作 `workspaceHasPanelTowers` / `panelTowerTerminalIds`（`src/lib/inbox-model.ts`），同步 `createPanelTowerSync`（`src/stores/panel-tower-store.ts`）。
- 唯一實作：host `electron/tower-cards.ts`（`TowerCardStore`、`registerTowerCardHandlers`，本機與 headless 共用）、`ReportHookDeps.onStop`（`electron/terminal-blocked-state.ts`）、renderer `src/stores/tower-cards-store.ts`（`createTowerCardsSync`，`App.tsx` 每視窗一次）、顯示 `src/lib/tower-card-view.ts`、`src/components/inbox/TowerCardsSection.tsx`。
- 完整規則、上限、channel 形狀、claude 版號查證、已知限制、驗證清單：[docs/agent-guide/tower-inbox.md](docs/agent-guide/tower-inbox.md)「回合訊息卡：資料層」「回合訊息卡：UI 與面板塔台」

## BAT hooks 狀態與 `bat-hooks` plugin（PLAN-068 W9 / T0910）

- 用途：每個 claude / codex 分頁記錄 hooks 的啟動決定與原因代號，合成 `hooksStatus`（`ok` / `none` + 代號 / `n/a (codex)`），由 `whoami` / `list` / `get-state`、BAT MCP、契約 v2 塔台縮圖 `🪝✕` 與待辦分頁標頭帶出。BAT 注入不到時（手打 `claude`、自訂 `--settings`、BAT MCP 關閉）使用者可自選安裝 Claude Code plugin `bat-hooks`（BAT repo 的 marketplace）。
- 🔴 `--set-role` 的 `hooks:` 行（CT 6.1.0 解析，文法不得更改）：只在帶 `--bat-contract` 時、`bat-contract:` 行之後輸出 `  hooks: ok (<injected|plugin>, set <n>[, plugin-outdated])` / `  hooks: none (<代號>)` / `  hooks: n/a (codex)`；`none` 時主行程最多等 `HOOKS_STATUS_WAIT_MS` = 2 s。不帶 `--bat-contract` 的舊呼叫輸出逐字不變。
- 🔴 不變：`buildBatMcpLaunchArgs` 的命令列（只多記錄）、R13（Settings 關閉 hooks 也不注入）、T0590 hook 規則；`terminal:hooks-status` 與相關 channel 不進 `HELPER_CHANNEL_ROLES`。
- 🔴 plugin launcher（`plugins/bat-hooks/scripts/bat-hooks-launcher.mjs`）只執行 `<絕對 BAT_HELPER_DIR>/bat-hook.mjs`，`BAT_*` 不齊就立即 exit 0 無輸出；plugin 不進安裝檔；改 `BAT_CLAUDE_HOOKS` 時 `BAT_HOOK_SET`、`hooks.json`、`PLUGIN_HOOK_LIST` 一起升；BAT 不替使用者安裝 plugin、不改 claude 設定。README「BAT hooks 與 `bat-hooks` plugin（選用）」標題是 `HOOKS_HELP_URL` 的錨點，🔴 不得改名。
- 唯一實作：`electron/claude-hooks-status.ts`（`computeHooksStatus`、`claudeHooksRecords`）、`src/lib/hooks-status.ts`（形狀、代號、`hooksStatusLine`）、`hooksLaunchRecordOf`（`electron/bat-mcp-launch.ts`）、`PtyManager.getHooksStatus` / `waitForHookReport` / `refreshHooksStatus`、`hooksLine`（`scripts/bat-terminal.mjs`）。
- 完整規則、代號表、判定順序、plugin 信任模型、(d1) `--plugin-dir` 評估、已知限制、驗證清單：[docs/agent-guide/tower-inbox.md](docs/agent-guide/tower-inbox.md)「hook 註冊」

## Claude 分頁的 session 名稱（PLAN-050 / T0641，D167）

- 用途：claude-cli 分頁啟動時加 `claude --name=<名稱>`，讓 CT 從 ListAgents 分得出 BAT 的塔台與 Worker。格式唯一實作 `claudeSessionName`（`src/lib/claude-session-name.ts`，main / renderer 共用）：Worker `<ws> · Worker · <T####>`、Tower `<ws> · Tower`（「以塔台開啟 Claude」，T0644）、其他 `<ws> · <短 ID>`；`<ws>` = 工作區 `alias || name` 清理後 ≤ 60 字、整個名稱 ≤ 200 字（從 `<ws>` 截斷）、空 → `BAT`。
- 注入：`buildBatMcpLaunchArgs`（`electron/bat-mcp-launch.ts`）的獨立一段，只對 `claude-cli` / `claude-cli-worktree`，`--name=` 形式放在 BAT 參數最後。🔴 不受 `batMcpEnabled` 影響、不加 Settings 開關（D167）；名稱由呼叫端算好（renderer `startClaudeCliPty`、helper 派工以落點工作區），一律經 `withBatMcpLaunchArgs` / `createAgentPromptCommandBuilder`。
- 降級（不注入、記原因）：非 claude-cli、自訂參數已含 `--name` / `-n` / 短旗標群組含 `n`（`user-args`）。🔴 system runtime 的 claude `< 2.1.76` 或讀不到版本絕不注入（`claude-too-old` / `version-unknown`，否則 claude exit 1）；檢查唯一實作 `createClaudeNameSupportCheck`（`electron/claude-version-check.ts`，`execFile` + 5 s、路徑 + mtime 快取），embedded 不檢查。
- 記錄：每個分頁實際注入的名稱（或原因）以 terminal id 記在 `claudeSessionNameRecords`（`electron/claude-session-name-record.ts`，與 PTY 分開）。
- 查詢 R3（T0642，契約 C-4 / C-5 / C-8）：`terminal:whoami` / `list` 每列 / `get-state` 多 `claudeSessionName`（注入的名稱）/ `claudeSessionId`（`SessionStart` hook 回報的 UUID，🔴 `null` 不代表沒有 session），結束紀錄保留。sessionId 由 `bat-hook.mjs session-start` 送 `sessionId`（改 T0600 契約，D167；🔴 其餘 hook 規則不變，日誌只記前 8 碼），存在 `TerminalBlockedTracker`；Electron 以 `ClaudeSessionPersistence`（`<userData>/claude-sessions.json`，無權杖）在 BAT 重開、Terminal Server 存活時還原，headless 不持久化。
- 「以塔台開啟 Claude」（T0644）：縮圖列「+」選單中終端之後的第二項、唯一帶「推薦」標籤（T0989 / D547；T0990 / D550 改為第一項是「終端 ▸」，其他項目不再顯示「建議」）；開 claude-cli 分頁並記錄 `launchRole: 'tower'`（持久化），`startClaudeCliPty` 依此取名 `<ws> · Tower`，⏻ 重啟與還原沿用。🔴 不做 `--set-role`（CT 自己宣告）；標題用 `setAutoTitle`（`Claude CLI · Tower`）。T0944 / D421：每次啟動新的 claude session（新開、⏻ 重啟、還原時 PTY 已不在）把 `/control-tower` 當啟動參數放在最後（自訂參數之後、`quoteArgForShell`，同 helper 派工）；🔴 不在啟動後打字；resume、PTY 仍在跑（T0403）、自訂參數含 resume 類旗標（`userArgsSetClaudeResume`）、非塔台分頁不帶，不加 Settings 開關。唯一實作 `towerLaunchPrompt`（`src/lib/tower-launch-prompt.ts`），`startClaudeCliPty` 只接線。Windows Git Bash（MSYS）分頁另在命令前加只對該次命令生效的 `MSYS2_ARG_CONV_EXCL`，讓 `/control-tower` 不被改寫成路徑（T0946 / BUG-228，唯一實作 `msysArgConvExclusionPrefix`，`src/utils/shell-quote.ts`；🔴 不改 PTY env，其他 shell 命令不變）。
- 列出所有塔台（T0643，契約 C-6，D167 放寬 D149）：`terminal:list { scope: 'towers' }` 只給已宣告的塔台，回同一 BAT host 所有工作區的執行中塔台，每列只有 `id` / `workspaceId` / `workspaceName` / `title?` / `claudeSessionName` / `state` / `alive` / `self`。🔴 不回 `claudeSessionId` / cwd / 輸出 / `towerMode` / `workorder`，那些分頁的 get-state / read-output / wait 仍 `NOT_OWNER`；舊 BAT 回 `INVALID_ARGS`。範圍唯一實作 `authorizeHelperListScope` / `isTowersScopeMember`。
- 完整格式、降級表、headless 行為、日誌、pwsh / cmd(950) / Git Bash 編碼實測、已知限制、T0644 入口、`scope: 'towers'` 契約、驗證清單：[docs/agent-guide/claude-session-name.md](docs/agent-guide/claude-session-name.md)

## 多 remote profile 同時連線（PLAN-039）

- `RemoteConnectionRegistry`（`electron/remote/remote-connection-registry.ts`）取代單一 `remoteClient`：每個 profile 一條連線、一把 mutex。proxied IPC 依 sender 綁定的 profile 路由，無 live 連線即拒絕，不 fallback 本機。
- 寬限 / 上限常數（`IDLE_GRACE_MS` = 15 s、`MAX_CONCURRENT_REMOTE_PROFILES` = 8 等）皆無注入點，測試不得為縮短等待改產品常數；第 9 個 profile 被拒，不擠掉既有連線。
- profile index 序列化（T0509）：`profiles/index.json` 讀改寫一律經 `withIndexLock()`（`electron/profile-manager.ts`）。🔴 鎖內程式碼不得呼叫 `ProfileManager` 公開方法（佇列不可重入，會等自己）；新增方法時建立邏輯用 `addProfileEntry()`。
- 開啟已存在的 profile 視窗一律經 `bringWindowToFront`（`src/lib/profile-window-front.ts`，隱藏的要 `show()`；T0750 / BUG-183）；`profile:delete` 成功後經 `closeWindowsOfDeletedProfile` 關閉該 profile 的視窗（BUG-184），見 docs。
- WSL keep-alive 開關（T0830）：要持有的 distro 唯一由 `keepAliveProfileDistros`（`electron/wsl-keepalive.ts`）決定（`wslKeepAlive === false` 才不持有）；精靈的 `pin()` 與開關無關。
- 精靈步驟中止（T0830）：runner 層 `cancel()` → `ctx.signal`（`wizard-runner.ts`），主行程子程序經 `WizardOperationRegistry` / `wizard:abort-operation`（handler 沒收到 `operationId` = 原呼叫）；🔴 步驟真正結束後才 rollback，不在步驟仍在跑時 rollback。
- 完整生命週期、失敗對話框、keep-alive 與精靈中止、e2e 與實機驗收：[docs/agent-guide/multi-remote-profiles.md](docs/agent-guide/multi-remote-profiles.md)

## 遠端附件上傳暫存（PLAN-038 / T0832）

- 用途：遠端視窗（SSH、Docker 掛載外、WSL 其他 distro）的本機附件經 WSS invoke 分塊傳到視窗所連的 host，暫存在 `<dataDir>/uploads/<sessionKey>/<uploadId>/<檔名>`，再把 host 路徑放進 prompt（T0828 設計、D272 上限：單檔 50 MiB、單次 100 MiB / 10 檔、每 session 500 MiB）。host 端 T0832、client 驅動 T0833、面板 T0834、終端 T0835，契約在 T0832 回報區〈介面契約〉（不得單方更改）。失敗一律退回 T0437 拒絕，不加 Settings 開關。
- 🔴 `upload:begin` / `chunk` / `finish` / `abort` 不得加進 `HELPER_CHANNEL_ROLES`（helper / PTY 權杖呼叫不到；handler 另以 `ctx.helper` 回 `FORBIDDEN`）；`upload:finish` 的 `serverPath` 列在 `SERVER_PATH_RESULT_CHANNELS`，不得 `toClient`。暫存目錄不加進 `workspace:sync-roots`。
- 🔴 日誌只記 uploadId、session key 前 8 碼、大小、副檔名、結果；不記檔名與內容。session key 走 `/^[a-zA-Z0-9._-]+$/`；路徑 resolve 後必須在 `<dataDir>/uploads/` 之下；POSIX 目錄 0700、檔案 0600。
- 唯一實作 `UploadStaging`（`electron/upload-staging.ts`，不 import electron，`getDataDir` 第一次使用才讀）、channel `registerUploadHandlers`（`electron/handlers/uploads.ts`，本機 `main.ts` 與 headless `createHeadlessUploadModule` 共用）；清理：`claude:dispose-session` 經 `onSessionDisposed` 刪該 session、啟動時＋每小時 TTL（完成 24 h、未完成 `.part` 10 分鐘），終端分頁的 PTY id 由 T0835 呼叫 `disposeSession`。
- client 端（T0833）：唯一實作 `UploadClient`（`electron/upload-client.ts`，main 依視窗 profile 轉送、stop-and-wait、chunk 逾時重送 1 次；路由 `resolveUploadRoute` 與 `bindProxiedHandlersToIpc` 同規則，改一處要同步另一處）與 renderer `uploadToRemoteHost`（`src/lib/remote-upload.ts`）；`path` 來源只認 `dialog:select-attachments` 回給該視窗的檔。
- 面板（T0834）：送出時上傳，唯一實作 `resolveAttachmentsForSend`（`src/lib/client-paths.ts`），由 Claude / Codex `handleSend` 呼叫；🔴 只有 `resolve-client-paths` 不可達且有 `reason`（`invalid-path` 除外）才上傳，可達的照舊送；上傳完成後才進入既有送出路徑（T0815 / T0842 不變），圖片照舊 data URL ＋ `checkRemoteImageBudget`。拖放的檔保留 `File` 走 `file` 來源、對話框的走 `path`；上傳中送出鍵停用、chip × / Esc 取消（不送出、草稿保留）。
- 終端（T0835）：拖放不可達的檔上傳後以引號路徑貼上（`buildTerminalUploadInsertion`，`src/lib/terminal-drop.ts`）；🔴 Ctrl+V 圖片只有 SSH / Docker profile（`imagePasteModeFor`，`src/lib/terminal-paste.ts`）改上傳 PNG 後貼路徑、不送貼圖鍵，本機 / WSL / 舊遠端照舊送鍵；剪貼簿原始 PNG 大於 `CLIPBOARD_UPLOAD_EARLY_REFUSE_BYTES`（50 MiB × 1.25，`electron/upload-client.ts`）時不讀資料、直接 `TOO_LARGE`（T0895；經 `readClipboardPng(…, { refuseAboveBytes })`，早退例外 `ClipboardImageTooLargeError`）；終端貼上的錯誤日誌經 `describePasteError`（只記 name / message），讀不到剪貼簿時顯示 `terminal.clipboardReadFailed`（T0893）；host 清理 `createPtyUploadDisposer`（`electron/remote/headless-entry.ts`，main 與 headless 共用）：`onPtyExit` 後 10 s 該 id 仍不在才 `disposeSession(ptyId)`（⏻ 重啟保留），🔴 不改 PTY 生命週期。
- 完整規則、檔名清理、上限與錯誤碼、清理、日誌、已知限制、驗證：[docs/agent-guide/remote-file-upload.md](docs/agent-guide/remote-file-upload.md)

## Docker 遠端：基底映像＋bundle volume（PLAN-052 / D283）

- 用途：Docker 精靈「建立新容器」pull 基底映像（預設 `buildpack-deps:bookworm-scm`，可改填；需 glibc ≥ 2.35、`/bin/sh`、`tar`、`gzip`），server bundle 經 distributor（draft 帶 `dockerServerArch`）裝進 volume `bat-server-<name>-bundle`（`/opt/bat`），再以基底映像建立容器；映像自己會啟動 `/opt/bat-server/bin/bat-server`（`bat-server:latest`，U3）時略過安裝。「沿用既有容器」選到 BAT 建立的 (c′) 容器＝升級（同版不動、不同版先問、restart）；重跑更新同容器的 profile（T0850）。
- 🔴 容器參數唯一實作 `buildBatContainerRunArgs`：只有 `-p 127.0.0.1:<P>:9876`、沒有 `--token`（權杖由 server 寫在 data volume，healthy 後經 `readServerToken` 讀）、`--user 0:0`、`--init`、label `bat.server=1`、`--data-dir /var/lib/bat-server`（0700，cert / token 0600）。
- 🔴 `docker.execCommand` 只允許 `['rm','-rf',<bundle root>]`，其他一律拒絕、不呼叫 docker；不開放通用 exec。`removeBatVolume` 只刪有 `bat.server=1` 的 volume，精靈只刪本次 `created: true` 的。
- 🔴 rollback 順序：先移除本次建立的容器 → 再還原 `kept` 的舊 bundle（升級時再 restart）→ 最後刪本次建立的 volume。Shell 的 pull 進度只顯示本次 `operationId` 的事件。日誌只記結果碼 / 數量 / 版本，不記 docker 參數、權杖、憑證、env。
- 唯一實作：原語 `electron/docker-bundle-volume.ts`（不 import electron、不寫日誌）、權杖 / 既有容器 `electron/docker-lifecycle.ts`、精靈 `src/components/setup-wizard/steps/docker/`（`install-server-bundle.ts` / `start-server.ts` / `pick-container.ts`）。
- 驗證：單元測試、opt-in e2e `e2e/t0743-docker-wizard.spec.ts`（shim 只放行 BAT 用的子指令與測試前綴的容器 / volume）、真 Docker `scripts/docker-acceptance.mjs`＋`docker-acceptance.yml`（🔴 只 `workflow_dispatch`、唯讀權杖、不傳 secret、不建 tag / release、不放進發版關卡）。
- 完整流程、不變式、權杖取得順序、選容器、已知限制、驗證清單：[docs/agent-guide/docker-remote.md](docs/agent-guide/docker-remote.md)

## headless server 的登入 shell PATH（PLAN-057 / T0755，D206 / D207）

- 用途：bat-server 由 systemd / launchd / 容器 ENTRYPOINT 啟動，PATH 沒有 `~/.local/bin`、nvm、Homebrew；啟動時以登入 shell 取一次 PATH 合併進 `process.env.PATH`，讓 server 程序的子程序（Claude 面板 Bash 工具 / MCP、system claude、codex、工具面板伺服器檢視）找得到。
- 唯一實作 `electron/remote/headless-login-path.ts`（`resolveLoginShellPath` 純邏輯、`runLoginShell`、`applyHeadlessLoginShellPath`；不 import electron），`server-entry.ts` 匯出。🔴 只由 `scripts/bat-server.mjs` `main()` 在 `resolveDataDir` 之後、`createHeadlessServer` 之前 `await serverEntry.applyHeadlessLoginShellPath?.(…)`，不得放進 `createHeadlessServer`（source guard）。
- 🔴 取法：`<shell> -l -i -c` + 每次隨機標記、只取最後一組；`spawn` `detached: true`，逾時 3000 ms 以 `process.kill(-pid, 'SIGKILL')` 砍整個程序群組，以 `exit` 事件結束並 `destroy()` pipes。不得用 `execFile` / `spawnSync` 的 timeout（interactive bash 忽略 SIGTERM）。shell：`SHELL` → `os.userInfo().shell` → `/bin/sh`，白名單 `selectLoginShell`，fish 用 `string join : $PATH`。
- 合併：登入 PATH 在前、原 PATH 獨有項接後、去重保留首次、登入項只收絕對路徑、有換行 / NUL 整個不用；`/mnt/<磁碟>/` 不過濾、只記數量。🔴 任何失敗 PATH 不動、記一行、照常啟動；日誌不記完整 PATH；win32 不執行。
- 開關：`<dataDir>/settings.json` `headlessLoginShellPath`（`!== false` 為開，啟動時讀一次）；🔴 關閉時不 spawn、不碰 `process.env`（測試守住）；不加環境變數覆蓋（D207）。Settings「進階」只在 Linux / macOS 主機的遠端視窗顯示。分頁 PATH 的 `~/.local/bin` 多一份接受，不改 `PtyManager` / `early-path-fix.ts` / git / gh resolver。
- 完整規則、日誌、影響表、已知限制（macOS 未實測）、驗證清單：[docs/agent-guide/headless-login-shell-path.md](docs/agent-guide/headless-login-shell-path.md)

## 指揮塔總覽（T0701，D184）

- 用途：「塔台 › 指揮塔 › 總覽」依序顯示塔台狀態（`_tower-state.md`）、`*config` 生效值與來源（預設 → global → project）、sprint 區塊（只在有 `sprint-status.yaml` 時）。
- 🔴 唯讀，例外是 `*config` 表經 `ct:update-config` 只寫 project `_tower-config.yaml` 與 global config 的單一鍵（PLAN-073）；`_tower-state.md`、其他 CT 檔、已安裝的 CT 一律不寫。🔴 不切 Markdown 章節：待辦與下一個編號只讀 frontmatter 摘要（契約 v1：`schema_kind: tower-state`、`summary_version` 整數 ≥ 1，CT 依此寫入，不得單方更改），唯一的文字比對是「最後更新」那一行。
- 唯一實作：解析 `src/lib/ct-tower-overview.ts`（純函式）、畫面 `src/components/TowerOverview.tsx`、讀檔與監看 `ControlTowerPanel.tsx`（`loadTowerOverview` / `loadConfigSources`）；global / 預設兩層經 proxied `ct:read-config-sources`（`electron/handlers/ct-config.ts`，本機與 headless 共用，路徑固定在回答主機的家目錄）。🔴 遠端工作區不得讀本機檔案冒充；舊 bat-server 沒有 handler → 顯示無法讀取。
- 編輯設定（PLAN-073，T1070 / T1071）：每列「✎」與「＋ 新增設定」開 Dialog，可改值或「移除此層設定（改用下層的值）」（不寫 reset）。🔴 必守：一次只寫一個鍵；逐行改寫＋寫回前以 `CORE_SCHEMA` 重新解析，只有目標鍵改變才寫（js-yaml 不輸出）；雜湊比對顯示時所讀內容（不符 `CONFLICT`、重讀）；`ct:update-config` 不進 `HELPER_CHANNEL_ROLES`、handler 另拒 `ctx.helper`；日誌不記值；只寫檔、不通知塔台（下次開工或 `*rescan` 才套用）；舊 bat-server 沒有 handler → 兩層都停用、不退回本機寫。唯一實作：純函式 `src/lib/ct-config-edit.ts`、主機 `updateCtConfig`（`electron/handlers/ct-config.ts`）、畫面 `src/components/TowerConfigEditDialog.tsx`。
- 沒有狀態欄位的工單檔（報告）= `UNKNOWN`（`no status`），不算 pending；同編號時有狀態的檔優先（`loadWorkOrders` 去重）。
- 自動更新：`_ct-workorders/` 內的來源跟既有 `fs.watch` 的 `reloadAll`；`_ct-workorders/` 外的兩層在總覽變成可見與按 ↻ 時重讀，不另外監看、不輪詢。
- 完整契約、合併規則、分類表、編輯設定（寫入格式、值的檢查、channel、衝突、畫面）、遠端行為、已知限制、驗證清單：[docs/agent-guide/ct-tower-overview.md](docs/agent-guide/ct-tower-overview.md)

## 右側欄「待辦」分頁（PLAN-068 W4 / T0906）

- 用途：右側欄分頁「待辦」（`DockablePanel` `inbox`，預設右側、在指揮塔前）集中顯示需要使用者處理的事：⏸ 待你決定 → 🙋 待你執行 → ⏰ 到期提醒 → 👷 Worker 等你 → 💬 塔台訊息 → 📋 塔台待辦 → 📊 數量列。CT 清單與回答見下一節，💬 見「塔台回合訊息卡」節。
- 🔴 全部綁版本（D328 R9′）：選中的塔台（分頁宣告 × `_tower-state.md` `bat_contract`）不相符時整個分頁只留塔台選擇器與 P-1 / P-2 / P-3，標題 `!`；沒有已宣告塔台時以狀態檔判定。🔴 R6：總覽的 `todo` 只在相符時改成「到待辦分頁查看」，不符時照舊列出。
- 🔴 唯讀、不新增 channel：讀檔走指揮塔同一套 `fs:*`（`InboxDataSource`）；`_ct-workorders/` 的監看一律經 `acquireDirWatch`（`src/stores/ct-dir-watch.ts`，主行程 watcher 沒有計數，不要直接 `fs.watch` / `fs.unwatch` 這個目錄）；T0916 / BUG-220：它帶 `fs:watch(dir, { recreate: true })`（`electron/handlers/fs.ts` `FsWatchOptions`），目錄之後才建立或刪除再建立都會送 `fs:changed`，🔴 其他 `fs.watch` 呼叫者不帶這個選項（行為不變）。
- 唯一實作：判定與資料整理 `src/lib/inbox-model.ts`（`inboxVerdict`、`stateFileContractStatus`）、`bat_contract` 解析 `parseTowerState` / `towerStateBatContract`、畫面 `src/components/InboxPanel.tsx`；舊 docking 存檔經 `normalizeDockingConfig` 補預設。
- 完整判定表、區塊、跨分頁開啟、已知限制、驗證清單：[docs/agent-guide/tower-inbox.md](docs/agent-guide/tower-inbox.md)「版本判定」「右側欄「待辦」分頁」

## 待辦分頁的契約 v2 清單與回答（PLAN-068 W5 / T0908）

- 用途：顯示 CT 6.1.0 寫的 `awaiting_user` / `user_actions` / `reminders`（＋工單 `waiting_user`），從待辦分頁回答一行 `U-n：<代號或自由文字>` / `A-n：完成` / `A-n：失敗 <說明>`；塔台縮圖與工作區列表 `⏸N`。
- 🔴 只在 §6′ 相符時運作（`inboxVerdict`）；解析錯誤只略過該筆並計數；`command` 照原文顯示＋「複製」，BAT 永遠不執行；其中存在的參照可點，整個 `command` 是一個存在的檔時改成連結＋「開啟」、不顯示「複製」（T0936，判斷唯一實作 `soleFileRef`，`src/lib/inbox-file-refs.ts`）；日誌只記 id / 長度 / 筆數，不記 `summary` / `options` / 回答。
- 🔴 回答 IPC `tower-inbox:answer { terminalId, text }`（proxied，`registerTowerInboxAnswerHandler`，`electron/notify-hold.ts`）不得加進 `HELPER_CHANNEL_ROLES`、handler 另拒 `ctx.helper`；只收單行 ≤ 1,000 字、`^[UA]-\d+[：:]` 開頭（`checkInboxAnswer`），交 `enqueueAnswer`（受 prompt / `draft` 擋、不受 `reading` 擋）。目標：已宣告契約 2 的塔台分頁；沒有時才送面板塔台（面板輸入框有字時拒絕）。
- 唯一實作：解析 / 時間 / 回答格式 `src/lib/tower-inbox.ts`、`parseTowerStateInbox`（`ct-tower-overview.ts`）、目標 `inboxAnswerTargets`（`inbox-model.ts`）、送出 `src/lib/inbox-answer.ts`、畫面 `src/components/inbox/InboxLists.tsx` / `InboxAwaitingBadge.tsx`。
- 推薦項與放棄（PLAN-069 / T0922，CT 6.2.0）：`awaiting_user[].recommended`（不分大小寫對選項代號）→「推薦」標記＋預設選取；`inbox_features` 含 `dismiss` 才有單筆「放棄…」/「略過…」與勾選批次（`U-1、U-3：放棄 <文字>`、`A-2、A-3：略過`，每區一行）。🔴 沒有 `dismiss` 時畫面與 T0908 相同；「全部」在送出當下展開成目前列出的編號，不送萬用字元 / 範圍；`checkInboxAnswer` 的多編號只接受冒號後第一個詞是放棄 / 略過，單編號行為不變。唯一實作 `parseInboxFeatures` / `matchRecommended` / `dismissAnswerText`（`src/lib/tower-inbox.ts`）、畫面 `InboxLists.tsx`；見 docs「推薦項與放棄（PLAN-069）」。
- 「其他（自由回答）」（T0937 / D393）：`options` 可用的題目，radiogroup 最後一項「其他」（`data-inbox-option-other`、🔴 不帶 `data-inbox-option`、永遠不是預設、不標推薦），選了出現一行輸入框，送出 `U-n：<文字>`（同一條 `tower-inbox:answer`，🔴 不新增 IPC、不改 `checkInboxAnswer`）；第一個詞是放棄 / 略過（`isDismissAnswer`）只提示、不擋；`options: []` / `optionsInvalid` 不加；放棄備註只寫原因。見 docs「「其他（自由回答）」（T0937）」。T0938：自由回答欄也顯示同一行放棄提示（`[data-inbox-free-hint]`）。
- 多選（T0938，CT 6.3.0）：`inbox_features` 含 `multi`、該筆 `multi` 是布林 `true`、`options` ≥ 2 項才畫複選框（`role="group"`、「可複選」行），推薦可多個（`、` 連接、一個對不到就整個不推薦）、預設勾選；「其他」與勾選互斥；送出 `U-n：A、C`（🔴 依 `options` 順序、去重、以 `、` 連接）。🔴 其他情況畫面與行為不變；不判斷 `source`（M2 / M5 是 CT 端）、不新增 IPC、不改 `checkInboxAnswer`。唯一實作 `awaitingIsMulti` / `matchRecommendedCodes` / `multiAnswerText`（`src/lib/tower-inbox.ts`，`parseTowerInboxLists` 設 `multi` / `recommendedCodes`）、畫面 `AwaitingRow`（`InboxLists.tsx`）；見 docs「多選（T0938）」。
- 已送出（T0942 / D412）：送出成功（`sent` / `held`）的每筆（含批次工具列與該行每筆）顯示「✓ 已送出：<整行>（HH:MM）」/「已排入待送」，🔴 不重設選擇（推薦預設只在從未送出時套用），送出鈕改「重新送出」、不攔不確認；失敗不標。紀錄唯一實作 `src/stores/inbox-sent-store.ts`（key = 工作區資料夾＋項目 id，🔴 只在記憶體、不持久化、不寫 CT 檔，項目離開清單時 `pruneInboxSent` 清掉）；見 docs「已送出（T0942）」。
- 參考檔案連結（T0930）：三個清單的 `workorder` / `ref` 標籤與 `summary` / `title` 中的工單 / BUG / PLAN / EXP / `D###` 編號與路徑，存在且在工作區根目錄之下才成連結，點了經 `openFileInFilesTab` 在「檔案」頁籤開啟；🔴 不新增事件 / IPC、不輪詢、只用文字節點與 `<button>`、文字不變。唯一實作 `src/lib/inbox-file-refs.ts`、`useInboxFileRefs` / `InboxRefText`（`src/components/inbox/`），見 docs「參考檔案連結（T0930）」。T0934：「💬 塔台訊息」卡片的加亮行與展開內文同樣可連結，🔴 收合摘要在 toggle `<button>` 內、維持純文字。T0935：只寫檔名（不含 `/` `\`、副檔名 1–8 個英數字且含英文字母，版號不算）也辨識，依序試根目錄、`_ct-workorders/`，存在才連（網域名稱因此不誤連）。
- 專案前綴（PLAN-074 / T1073，CT 6.8.0）：🔴 只有 `inbox_features` 含 `prefix` 且頂層 `id_prefix` 符合 `^[A-Z]{2,4}$` 時，題號顯示成 `XX-U-48` / `XX-A-3`（列、勾選與選項群組標籤、批次確認、最近已結、總覽 `next_ids` 的 `user` / `action`），其他情況照短形、不報錯不略過；🔴 只改顯示：送出的回答、`menu_open`、已送出紀錄 key、`data-inbox-*` 都維持短形。唯一實作 `inboxIdPrefix` / `displayInboxId` / `displayNextIdValue`（`src/lib/tower-inbox.ts`）；見 docs「專案前綴（PLAN-074 / T1073）」。
- 完整欄位規則、畫面、回答路徑、遠端「📨 待送」、`⏸N`、已知限制、驗證清單：[docs/agent-guide/tower-inbox.md](docs/agent-guide/tower-inbox.md)「契約 v2 清單與回答」

## CT plugin 安裝（T0710）

- 用途：CT 5.14.0 起可用 zip 或 plugin（`ct@<marketplace>`）安裝；Codex 只裝 plugin 時 skill 名稱是 `ct:ct-exec`，`$ct-exec` 不注入 SKILL.md 且不報錯。BAT 依 agent 所在主機的安裝方式送 `$ct-exec` / `$ct:ct-exec`；ct-config 預設值層與 skill 面板 / `*` 補全認得 plugin。Claude 端字串不變（`/ct-exec`），`bat-terminal.mjs --skill` 白名單不變。
- 🔴 判斷順序（不得更改）：① `<CODEX_HOME>/skills/<skill>/SKILL.md` 或 `<home>/.agents/skills/<skill>/SKILL.md` → `$<skill>`；② `<CODEX_HOME>/config.toml` 有 `[plugins."ct@<任一>"]` 且 `enabled = true` → `$ct:<skill>`；③ 其他（讀不到、解析失敗、沒有 enabled 行、舊 bat-server）→ `$<skill>`。`CODEX_HOME` 取新分頁的 env（`customEnv` 優先，再 host `process.env`，未設才 `<home>/.codex`），🔴 不得寫死 `~/.codex`。
- 唯一實作：`electron/ct-install-detect.ts`（`resolveCodexSkillName` / `createCodexSkillNameResolver`、plugin 位置 `ctPluginTowerConfigCandidates` / `claudeCtPluginSkillDirs`；不 import electron、不新增依賴、不丟例外）。🔴 consumer 不得內聯路徑規則：helper 派工 `createAgentPromptCommandBuilder` 的 `codexSkillName` dep、面板 proxied `terminal:control-tower-prompt`（`registerTerminalCommandHandlers`，主機判斷並依 `resolveDispatchShell` 加引號；renderer `resolveControlTowerWorkOrderCommand`）、`ct:read-config-sources`、`claude:scan-skills` / `scan-star-commands`。
- 🔴 `$ct:ct-exec` 在 pwsh / bash 雙引號內會展開：一律經 `quoteArgForShell`。日誌只記名稱與原因（`[agent-command] codex skill … reason=manual|plugin|fallback-…`），不記 config.toml 內容。
- 完整判斷規則、config.toml 子集、版本比較、3-2 / 3-3 規則、已知限制、驗證清單：[docs/agent-guide/ct-plugin-install.md](docs/agent-guide/ct-plugin-install.md)

## Control Tower 本專案規則

- 塔台啟動時**必須讀取** `_ct-workorders/_local-rules.md` 並遵循其中所有規範
- 該檔案定義了本專案的擴充單據類型（BUG/PLAN）、索引同步原則、歸檔策略等
- 此為 Layer 3 附加規則，優先級高於 skill 預設行為

### 工單與文件撰寫慣例

塔台工單（`_ct-workorders/T*.md`）與 spec 文件中提及 child_process 安全規則時：

- ❌ 禁止在「禁用範例」段落寫具體 `exec(\`command ${var}\`)` 字串（security hook 會在 Write 時誤觸並 abort 寫入；T0319 草稿首發即被攔截兩次）
- ✅ 改用敘述：「禁用 `child_process.exec` 模板字串呼叫」或「禁用 shell-spawning exec API」
- 程式碼範例只放正確寫法（`execFile` / `spawn`），不放 ❌ 反例
- 同樣慣例適用於提及任何受 hook 攔截的 API（後續發現再補進此清單）

## Packaging / Release 前置檢查

- **Squash merge 後打包前必做**：在 main repo 根目錄跑 `npm install`（CI 跑 `npm ci`），否則 native module 可能缺失（BUG-056）。
- **Build fail-fast**：`scripts/verify-native-modules.js`（新增關鍵 native module 時同步更新 `REQUIRED_NATIVE_MODULES`）；**打包產物檢查** `scripts/verify-packaged-native.js`（內嵌 claude 候選規則是 `embeddedClaudeCandidates` 的 JS 複本，改 arch、whisper 目錄規則或內嵌路徑規則時同步改此腳本與 workflow 的 `--arch`）；安裝包內出現別的平台／架構的平台套件即失敗（`foreign-platform-package`，T0877，判定清單 `foreignPlatformEntries`，開發機殘留的別平台 optional 依賴要刪掉再打包）。
- **安裝檔瘦身**（T0546）：`build.files` 以否定 extglob 表示 node_modules 白名單。🔴 **新增執行期依賴**（main 端 `require` 的外部套件，或新的 rollup external）時，把它與其 `dependencies` 閉包加進白名單，並確認它在 production 相依樹內（electron-builder 只沿 `dependencies` / `optionalDependencies` 收集，peer-only 的套件裝了也不打包；不在就加進 `package.json` `dependencies`，T0719 / BUG-176）；`scripts/__tests__/asar-runtime-deps.test.mjs` 以 electron-builder 自己的 matcher 與 lock 的 production 閉包驗證（需先 `npx vite build`，否則跳過 dist-electron 那幾項），CI 打包後 `verify-packaged-native.js` 的 `runtime-require` 再驗一次。非字串字面的 require 須登記在 `asar-runtime-deps.test.mjs` 的 `DYNAMIC_REQUIRE_SITES`。
- 🔴 **不得使用 `build.<platform>.files`**：平台層 `files` 的字串會變成另一個只有排除 pattern 的 matcher，electron-builder 自動補 `**/*`，整個 repo（src/、.claude/、dist-baseline/…）被打進 asar（T0546 實測 508 MiB）。平台差異一律用頂層 `files` 的 `${os}`（目標平台 `win` / `mac` / `linux`）與 `${arch}` 巨集；`${platform}` 是**建置主機**的 `process.platform`，不要用
- 不內建 server bundle baseline（D146 / T0547）；Windows 壓縮 `normal`、其他 `maximum`；`build` / `build:dir` 先清 `dist-electron`。
- **Helper bundle fail-fast**：`scripts/verify-helper-bundle.js`。安裝檔的 `resources/scripts` 只收執行期 helper（T0689）：`build.extraResources` 的 scripts `filter` 逐一列檔名（不得用萬用字元），與 `scripts/build-server-bundle.mjs` 的 `serverBundleHelperScripts` 同一組。新增 helper（含它 import 的 `_bat-*.mjs`）兩處都加，再跑 `npm run verify:helpers`；打包後 `verify-packaged-native.js` 的 `helper-scripts` 再驗一次。helper 的版號（T0691 / BUG-169）讀 `<resources>/package.json`，由 `build.afterPack`（`scripts/version-manifest.cjs`，取打包版號）寫入、只含 `name` / `version`（與 server bundle 共用 `versionManifestContent`），打包後 `helper-version` 檢查；🔴 不放進 `resources/scripts`、不加其他欄位。
- **Linux whisper 函式庫搜尋路徑**（T0800 / BUG-204，D245）：上游 whisper addon 的 RUNPATH 指向上游 CI 目錄，Linux 打包時 `afterPack` 以 `patchelf --set-rpath '$ORIGIN'` 改打包內 `dist/linux-*` 的共享物件（唯一實作 `scripts/linux-whisper-runpath.cjs`，打包後 `verify-packaged-native.js` `whisper-runpath` 再驗）。🔴 Linux 打包主機必須有 `patchelf`（缺 → 打包失敗；三個會打 Linux 的 workflow 有 `Install patchelf (Linux, BUG-204)` step）；🔴 不得改用 `LD_LIBRARY_PATH`（會傳給 PTY 與所有子程序）。見 [docs](docs/agent-guide/packaging-release-checks.md)「Linux whisper addon：函式庫搜尋路徑」。
- **Test gate**（T0686）：`pre-release.yml` / `release.yml` 的 `tests` job（`uses: ./.github/workflows/tests.yml`，唯讀權杖、不傳 secret）列在 `build.needs`，`test:unit` 或 `test:legacy` 失敗即不 build、不發版。🔴 測試步驟只改 `tests.yml`，不要在兩個發版 workflow 內另寫一份。
- CI 順序、**Typecheck gate**、**Test gate**、**Release 驗收必跑 NSIS 完整重裝**：見 docs 檔。
- 完整說明（打包產物檢查項目、瘦身規則、CI pipeline、產物大小）：[docs/agent-guide/packaging-release-checks.md](docs/agent-guide/packaging-release-checks.md)

### Server bundle baseline（PLAN-031；D146 起安裝檔不內建）

- 安裝檔不內建 baseline；wizard 經 distributor（`electron/remote/server-bundle-distributor.ts`）依序：cache + 自帶 `.sha256` sidecar → baseline（舊安裝檔）→ 下載 `server-bundle-v<版號>`；下載失敗可匯入本機 tarball（`server-bundle:import-local`，`electron/remote/server-bundle-import.ts`）。
- 版號：snapshot 一律去後綴取基底版號（`stripSnapshotSuffix`，SoT `src/lib/snapshot-version.ts`）。
- **bundle 內容限制**：不含 `node_modules/**/.bin/`、sharp / `@img`、`claude-agent-sdk-<platform>`（`verify-server-bundle.js` 擋）。
- 完整說明：[docs/agent-guide/packaging-release-checks.md](docs/agent-guide/packaging-release-checks.md) 同節與 `docs/server-bundle-distribution.md`

## Release

- 正式版 `release.yml`（push `v*` tag 觸發）；預覽版 `pre-release.yml`（**`workflow_dispatch` only**，push tag 不會觸發）：`gh workflow run pre-release.yml -R gowerlin/better-agent-terminal -f version=X.Y.Z-pre.N`
- 🔴 **`gh` 一律帶 `-R gowerlin/better-agent-terminal`**：本 repo 有 3 個 remote（`origin`=gowerlin / `upstream`=tony1223 / `scandnavik`），`gh` 預設解析到 **upstream**。不帶 `-R` 時唯讀操作報 404，寫入操作（`gh release create` / `gh pr create`）則是打到別人的 repo。
- 只 build、不發布（T0783 / D223）：`desktop-build.yml`（`workflow_dispatch`，`-f ref=<分支或 SHA>`，版號預設 `0.0.0-exp.<run>`）打三平台安裝檔，只上傳 artifact（7 天），試做分支用它；`macos-acceptance.yml -f build_run_id=<run id>` 可測它的 dmg。🔴 不建 tag / GitHub Release / `server-bundle-v*`、不部署 Pages，不得加任何發布動作。見 [docs](docs/agent-guide/packaging-release-checks.md)「只 build、不發布的桌面 workflow」。
- Linux AppImage 啟動驗收（T0797 / D242）：`gh workflow run linux-acceptance.yml -R gowerlin/better-agent-terminal -f version=<版號>`（或 `-f build_run_id=<desktop-build run id>`），ubuntu-22.04 / 24.04 各跑一次、只手動觸發；🔴 spec 的 L1 必須 `chromiumSandbox: true`（Playwright 在 Linux 預設加 `--no-sandbox`），見 [docs](docs/agent-guide/linux-ci-acceptance.md)。
- 🔴 **`-f version=` 不可留空**：留空會走自動遞增 —— `git tag -l 'v*' --sort=-v:refname | head -n1` → patch +1 → 找未使用的 `-pre.N`（`pre-release.yml:34-55`）。本 repo 有 **257 個 `v*` tag**，橫跨 `v0.x`（本 fork 主線）/ `v2.2.x` / `v4.0.x` 三條版本線，`-v:refname` 排序第一名是 **`v4.0.3-pre.1`**，留空即產出 `4.0.4-pre.1`，與主線完全脫節。判版方式：取**本 fork 主線（`v0.x`）**最新 tag 遞增，不要信排序第一名。
- 完整 workflow 對照、行號、下游發佈：[docs/agent-guide/release.md](docs/agent-guide/release.md)

### prerelease 標記與下游發佈

- `pre-release.yml` 的 GitHub Release 恆為 prerelease；`release.yml` 依 tag 是否含 `-pre`。Homebrew tap / Chocolatey 皆 opt-in、預設跳過（D137）。兩條線都會發 `server-bundle-v<版號>`（D120）。

### Server bundle 是獨立 tag 線

- desktop 線（`release.yml` / `pre-release.yml`）同時發佈 `server-bundle-v<版號>`，是 wizard 首次下載的唯一官方來源，**不可省略**；`build-server-bundle.yml` 手動推 tag 線保留為備援，同一版號不要兩條線都發。
