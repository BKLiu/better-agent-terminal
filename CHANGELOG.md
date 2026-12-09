# Changelog

All notable changes to Better Agent Terminal are documented in this file.

## [Unreleased]

## [0.8.2] — 2026-12-09

`0.8.1`、`0.8.2` 預覽版線（`0.8.1-pre.1`–`0.8.2-pre.9`）的正式版；下列為 `pre.9` 之後的變更與版本線摘要，各項細節見下方各預覽版段落。

### Added
- 版本線摘要：Antigravity CLI（agy）分頁、BAT agy plugin（含一鍵安裝）、agy 當 CT Worker / 塔台（PLAN-071，T0986 / T0988 / T0992 / T0993 / T1015）；待辦分頁回答開著或將開的塔台選單、讀 CT 6.4.0 `menu_open`（BUG-236 / BUG-250，T0965 / T0968 / T1021）；塔台自動換新對話（T1053 / T1064，CT 6.6.0）；Windows 關機後列出被中斷的 agent 分頁（PLAN-072，T1046）；指揮塔總覽直接修改 CT 設定（PLAN-073，T1070 / T1071）；待辦分頁題號專案前綴（PLAN-074，T1073，GitHub #32，CT 6.8.0）；Worker／塔台事件提示（T1057）；Codex 預設模型（T1060 / T1061）；終端「捲動至底部」按鈕（BUG-253，T1026）；agy 全螢幕滾輪加速（T1029）；縮圖中鍵關分頁（T1054）；OSC 8 連結底線樣式（T1056）；指揮塔卡片 tooltip 與精簡 YAML 表（T0998）。外部貢獻者 PR #25～#30 的想法依 BAT 規則重寫納入（D701）

### Fixed
- BAT 重開接回後，塔台仍在執行且宣告已還原，PTY 已不在而重建的 Worker 分頁仍判成 `restricted (tower-gone)`（BUG-266，T1078）：接回、分頁還沒重送 `pty:create` 的塔台 PTY 主行程不知道工作區，改以 BAT 存的分頁工作區比對（`savedWorkspaceOf`，不接受請求參數）後再綁；`created=false` 的路徑與 BUG-246 / T1010 規則不變；單元測試＋e2e t1074 R4 / R6
- 版本線摘要：新開 / ⏻ agent 分頁的輸入保留、殘留滑鼠追蹤、游標、鍵盤無法輸入（BUG-229 / 231 / 232 / 233 / 234）；Git Bash 改寫 `/control-tower`、`/ct-exec`（BUG-228 / 240）；接回後塔台宣告、agent 資訊、Worker preset 與 CT 模式（BUG-230 / 254 / 259 / 263）；Reload 後「重新開始」（BUG-244）；面板 / 重建 Worker 的權杖與 `CT_MODE`（BUG-245 / 246 / 258）、面板 agy 分頁（BUG-242）；Codex Worker 信任資料夾（BUG-257）、PowerShell 5.1 agy 派工（BUG-256）；待辦回答卡在待送與選單提示（BUG-235 / 237）；自動換新對話被重畫放棄（BUG-265，GitHub #33）；resize 跳到最上方（BUG-253）、全螢幕程式連結（BUG-255）、agy 縮圖（BUG-247）、重畫時連結點擊（T1055）；升級空檔通知重試、日誌保留、重建 Worker 日誌（BUG-260 / 261 / 262）；Windows conhost 釋放與 node-pty 舊 pid（PLAN-066 F4 / BUG-238 / BUG-249）；繼承 claude session 身分（BUG-239）；`CLAUDE_CONFIG_DIR`（BUG-264）；agy plugin 安裝結果提示（BUG-248）

### Changed
- 版本線摘要：指揮塔「▶ 執行」/「補結」由主機組命令、與 helper 派工一致（T1007）；新分頁選單順序與「推薦」標籤（T0989 / T0990）；關分頁後焦點回同工作區 Agent 分頁（T1058）；⏻ 時離開殘留的 alt screen（T0950）；「👷 Worker 等你」只算 Worker 通知（T0966）；待辦分頁檔案連結跟著 `_ct-workorders/` 變化更新（T0980）

### Tests
- `pre.9` 之後：自動驗收 e2e（T1074 接回 / 升級 / 日誌、T1075 BUG-265 / BUG-264 / PLAN-073 / BUG-248、T1076 非 Linux 字型檢查、T1081 agy 塔台長形題號）；Claude 面板摺疊訊息 e2e 等待 completed 回執（BUG-267，T1079）；t0806 reload 後回答 Recovery 提示（BUG-268，T1080）

## [0.8.2-pre.9] — 2026-12-08

### Added
- 待辦分頁顯示帶專案前綴的待決 / 待執行題號（PLAN-074，T1073，GitHub #32，CT 6.8.0-pre.1 契約〈專案前綴〉）：只有 `inbox_features` 含 `prefix` 且 `_tower-state.md` 頂層 `id_prefix` 符合 `^[A-Z]{2,4}$` 時顯示 `<id_prefix>-<id>`（`XX-U-48`、`XX-A-3`），其他情況照短形、不報錯、不略過。顯示點：⏸ / 🙋 列題號、勾選框與選項群組 `aria-label`、批次放棄確認句、最近已結、總覽 `next_ids` 的 `user` / `action`；送出的回答文字、`menu_open` 交接、已送出紀錄 key、`data-inbox-*` 維持短形；不新增 IPC。唯一實作 `inboxIdPrefix` / `displayInboxId` / `displayNextIdValue`（`src/lib/tower-inbox.ts`）；`INBOX_FEATURES` 不變（`prefix` 以 `hasInboxPrefixFeature` 另讀）；CT 三份範例狀態檔複本 `src/types/__tests__/fixtures/ct-tower-state-v680/`；docs `tower-inbox.md`「專案前綴（PLAN-074 / T1073）」

## [0.8.2-pre.8] — 2026-12-08

### Fixed
- 塔台自動換新對話在倒數最後幾秒切回塔台分頁時被放棄、畫面沒有說明（BUG-265，T1072，GitHub #33）：切回分頁 / 縮放的 resize 重畫讓 `/clear` 前守門判 `output-active` 而取消。倒數結束時只有「PTY 安靜」不符 → 新階段 `waiting-quiet`，等連續安靜 5 s（上限 `TOWER_NEW_CONV_QUIET_WAIT_MAX_MS` = 30 s）後全部守門重跑才送；到上限仍有輸出才取消 `output-active`；等待中的取消來源不變（使用者輸入、取消鈕、新回合、session 改變、PTY 結束 / 重建、recovery）。被守門取消時持有分頁的視窗在橫幅與系統通知留原因。`--new-conversation` 命令、exit code 與 swap hold 不變；唯一實作 `electron/tower-new-conversation.ts`；docs `tower-new-conversation.md`「輸出未安靜：先等再送」；e2e N9

## [0.8.2-pre.7] — 2026-12-08

### Added
- 指揮塔總覽直接修改 CT 設定（PLAN-073，T1069 研究、T1070 主機端、T1071 畫面）：`*config` 表每列「✎」與「＋ 新增設定」，編輯 Dialog 可寫 project（`_tower-config.yaml`）或 global 層、或「移除此層設定（改用下層的值）」（只刪檔案中的鍵；不是 CT `*config reset`）。值的規則從回答主機的已安裝 CT `tower-config.md` § 可用選項原始儲存格解析（`parseConfigValueRules` / `checkConfigValue`），解析不出的鍵自由輸入；零依賴逐行改寫單層鍵、保留註解 / BOM / 換行，寫回前以 `CORE_SCHEMA` 重新解析、只有目標鍵改變才寫（`editTowerConfigText`，`src/lib/ct-config-edit.ts`）。新 proxied channel `ct:update-config`（本機與 headless 共用；project 路徑經 `pathGuard`、global 不收路徑；不進 `HELPER_CHANNEL_ROLES`、helper 呼叫回 `NOT_ALLOWED`；SHA-256 內容雜湊不符回 `CONFLICT`；暫存檔＋`rename`；日誌只記層 / 鍵 / op / 結果）。BAT 只寫檔、不通知執行中的塔台，儲存後提示下次開工或 `*rescan` 才套用（`auto-session` 另提示 `--set-role`）；舊 bat-server 沒有 handler 時兩層停用。CLAUDE.md「指揮塔總覽」節的唯讀規則改為此例外；docs `ct-tower-overview.md`「編輯設定（PLAN-073）」；e2e `t1071-ct-config-edit`

### Fixed
- 總覽的 CT global 設定固定讀 `<home>/.claude`，沒有跟著 `CLAUDE_CONFIG_DIR`（BUG-264，T1070）：`ctGlobalConfigPaths`（`electron/handlers/ct-config.ts`）改到 `resolveClaudeConfigDir` 底下（新 `control-tower-data/config.yaml` → 舊 `control-tower-config.yaml`），讀寫共用；只有舊路徑時寫舊檔、不遷移；`ct:read-config-sources` 回傳形狀不變

## [0.8.2-pre.6] — 2026-12-07

### Fixed
- BAT 重開 / 升級接回存活的 PTY 後，查詢結果的 `agent` / `agentKind` / `agentSessionId` 與 helper Worker 的 `workorder` 消失（BUG-259，T1067）：`PtyManager.isReattached` ＋查詢時以已存分頁的 preset / workorder、已還原的 agy id / BAT 注入的 claude session 名稱補空值，不寫進 `PtyInstance`、不覆寫現值（`electron/terminal-query-handlers.ts`）；docs `helper-query-channels.md`
- 接回後 Worker 的 agent preset 與 CT 模式沒有回到主行程（BUG-263，T1068）：helper / 面板派出的 Worker（`markDispatchedWorker`）由主行程記進 `<userData>/worker-launches.json`（preset、`CT_MODE` / `CT_INTERACTIVE`、pid，無權杖），接回同一 pid 時只補空值寫回（`WorkerLaunchPersistence` / `decideWorkerLaunchRestore`，`electron/worker-launch-persistence.ts`）→ `isYoloTerminal`、用量限制自動繼續、codex / agy `agentKind`、agy OSC 7501 / plugin 回報、recovery / ⏻ 重啟 env 恢復；`customEnv` / `workorder` 與 `--close-worker` 歸屬不變；舊版 BAT 派出的 Worker 照 T1067 fallback

## [0.8.2-pre.5] — 2026-12-06

參考外部貢獻者的 PR #25～#30，依 BAT 規則重寫（D701；PR 未直接合併）。

### Added
- 塔台自動換新對話（候選 #1 / PR #25，T1051 研究、T1053 主機端＋helper、T1064 畫面）：`bat-terminal.mjs --new-conversation [--now] [--countdown <秒>]`，契約 2、hooks 正常的 Claude 塔台分頁，等回合結束 → 閒置 → 倒數 → 送 `/clear` 前守門（不符一律取消）→ `/clear` → `/control-tower`；exit `0` / `13` ALREADY_SCHEDULED / `11` DISABLED / `12` NOT_ELIGIBLE `<原因>` / `3` NOT_FOUND / `1`；`bat_whoami.towerAutoNewConversation`（`contextThresholdPct` 5～95 預設 25，以生效 auto-compact 視窗為 100%，BAT 只存）。Worker 通知由 `NotifyHoldController` swap hold 保留到同一 PTY 新的 `--set-role tower`，停滯時可「立即送出」、不自動送出；`emitKeypress` 與 `notify-hold.test.ts` 未改。Settings → 進階（預設關）、倒數橫幅、縮圖 `🔄` 與倒數覆蓋層、「📨 待送」原因。唯一實作 `electron/tower-new-conversation.ts`、`src/stores/tower-new-conversation-store.ts`；docs `tower-new-conversation.md`
- Worker／塔台事件音效與系統通知（PR #26，T1057）：Worker 提問、工單完成（ask / yolo）、塔台回覆，各自音效 / 音量 / 系統通知，預設全關；yolo 由 renderer 從 `terminal:role-changed` 判斷（`terminal:notify` 與 T0716 守門未改）；`worker-alert:*` 只在本機；讀音檔白名單（全等路徑、副檔名、≤ 5 MB）。docs `worker-alerts.md`
- Codex 預設模型（PR #30 的想法，T1059 研究、T1060、T1061）：全域 `codexDefaultModel`；codex-cli 分頁（新開 / 還原 / ⏻）、helper 與面板派工、headless 派工帶 `-m`，Codex 面板新對話採用；留空時命令與面板逐字不變；resume 與自訂參數已指定模型（`-m` / `--model` / `-c model=` / `--profile` / `--oss`）時不帶；`gpt-5.5` 預設收斂成 `BAT_DEFAULT_CODEX_MODEL`；面板新對話在模型不支援目前 effort 時校正一次。docs `codex-default-model.md`
- 縮圖中鍵關分頁（PR #28，T1054）：中鍵 = ✕（`handleCloseTerminal`，確認規則不變）；portal 選單項目上的中鍵不關
- OSC 8 連結底線樣式與深淺設定（PR #27 後半，T1056）：預設 `default` 不 patch、不讀 xterm 內部；只改沒有自帶底線的 OSC 8 格子；升 xterm 必跑 `terminal-link-underline.test.ts`

### Fixed
- 連結列在按下與放開之間被重畫時一般點擊不開（PR #27 前半，T1055）：`createRedrawnLinkClicks`（`src/lib/terminal-link-click.ts`），條件對齊 T1030（同格、`detail ≤ 1`、無拖曳選取、同目標），經 `createLinkActivationGate` 只開一次

### Changed
- 關掉焦點分頁後焦點優先回同工作區的 Agent 分頁（PR #29 剩下的部分，T1058）：`removeTerminal` 以 `agentKindOfPreset` 選候選，`closeTerminalNow`（含 `--close-worker`）同樣套用；空工作區畫面已由 T0531 / T0532 完成，PR 其餘部分未採用

## [0.8.2-pre.4] — 2026-12-03

### Added
- Windows 關機後列出被中斷的 agent 分頁（PLAN-072 #1，T1046）：win32 每個視窗掛 `session-end`，一個行程只同步寫一次 `<userData>/session-end-record.json`（不 `preventDefault`、不 flush-save），下次啟動只在孤兒清理路徑讀一次即刪；沒有紀錄時以開機時間晚於舊 pid 檔 mtime（寬限 `SHUTDOWN_BOOT_GRACE_MS` = 30 s）判斷重開。notice 選用 `kind: 'shutdown'`、`InterruptedAgent.cause` 加 `shutdown`，toast / 對話框 / 縮圖三語；升級 notice 逐字不變（同時成立以升級為準）。唯一實作 `electron/session-end-record.ts`、`detectShutdownInterruption`（`electron/upgrade-interruption.ts`）；e2e `t1046-shutdown-interrupted-agents`

### Fixed
- 升級空檔 helper 連線被拒，Worker 完成通知失敗（BUG-260，T1044）：新共用模組 `scripts/_bat-connect-retry.mjs`，只有 `ECONNREFUSED` 重試（1 → 2 → 4 → 8 s，總約 90 s），連上後的失敗不重試、不重送，用完後 stderr / exit code 逐字不變；套用 `bat-notify` 全部模式與 `bat-terminal --close-worker` / `--answer`；新 helper 列進 `build.extraResources` 與 `serverBundleHelperScripts`
- debug 日誌保留不到一週（BUG-261，T1045）：`LOG_RETENTION`（14 天內全留＋至少 10 個一般啟動檔＋100 MiB / 200 檔上限），第二實例與安裝程式請求程序在 lock 檢查後 `logger.markAuxiliaryInstance` 改名 `.second-instance.log` / `.installer-quit.log`，不佔名額；不動啟動順序
- 重建 Worker 的角色決定日誌在 PTY 仍存活時也記（BUG-262，T1045）：改在 `createWithResult` 之後記，`created: false` 記 `created=false (unchanged…)`；角色、權杖、env 不變
- wsl-keepalive 遇 Windows 關機結束碼 `0x40010004` 記 ERROR（PLAN-072 #2，T1047）：改一般 LOG＋`SESSION_END_RESTART_DELAY_MS` = 30 s 後重啟；其他結束碼不變

## [0.8.2-pre.3] — 2026-11-30

### Fixed
- 指揮塔面板「▶ 執行」派出的 Worker 沒有 `CT_MODE`（BUG-258，T1039）：`panelWorkerCtMode` / `applyPanelWorkerCtMode`（`electron/panel-worker-role.ts`）——綁定塔台時依其 `--set-role --mode` 注入 `CT_MODE`（yolo 另 `CT_INTERACTIVE=0`），受限 / 未宣告不注入，renderer 帶來的值一律丟掉
- 塔台派出的 Codex Worker 卡在「Trust this folder?」（BUG-257，T1038，U-124：A）：helper / 面板 / worktree 派工的 codex 非 resume 命令加 `-c projects={'<cwd>'={trust_level='trusted'}}`（inline table、只該次 session、不寫設定檔；自訂參數已含 `projects` 或沒有 cwd 時不加）；唯一實作 `src/lib/codex-dispatch-trust.ts`；e2e t0621 案例 3 拆 3a / 3b
- Windows PowerShell 5.1 分頁的 agy 派工信任 JSON 被拆（BUG-256，T1037）：`isWindowsPowerShell` ＋ builder 選用欄位 `windowsPowerShell`，5.1 時依 Windows 命令列規則跳脫、空白改 ` `；pwsh 7 / cmd / bash 不變
- agy plugin 安裝結果行被 agy 熱載入 hooks 清掉（BUG-248，T1036）：清除條件改為 PTY 結束 / 新 PTY（`pty-replay.ts` 新增 `onPtySpawned`）/ recovery / ✕，不再訂閱 hooks 狀態；hooks 已生效時文案提示 BAT MCP 仍需 ⏻

### Docs
- `claude-session-name.md` / `helper-query-channels.md`：改正「角色不持久化、接回要重新 `--set-role`」的舊敘述（BUG-230 / BUG-254 後已還原）；`new-pty-initial-size.md` 補 `onPtySpawned`（T1040）

## [0.8.2-pre.2] — 2026-11-30

### Added
- 終端分頁「捲動至底部」按鈕（BUG-253，T1026）：只在 normal buffer 且不在底部時顯示，不加快捷鍵；唯一實作 `src/lib/terminal-stick-to-bottom.ts`
- agy 全螢幕的多行滾輪回報（T1029，U-121：A）：T0698 改表驅動 `WHEEL_REPORT_PROFILES`，codex `{1 行 / 回報, 上限 8}` 不變、`antigravity-cli` `{2 行 / 回報, 上限 6}`（真 agy 1.5.20 校準，一格 1 → 5 行）；只涵蓋有 `agentPreset` 的 agy 分頁
- README / `antigravity-cli.md`：agy 兩種渲染模式（native inline / `full screen (altscreen)`、`altScreenMode: "always"`）的取捨（T1028 / T1029）

### Fixed
- 終端分頁 resize 後跳到最上方（BUG-253，T1024 / T1026）：以真的使用者捲動判斷是否黏在底部、不採信 resize / `CSI 3J` 造成的 DOM scroll，resize 與 `CSI 3J` 後補捲到底；alt buffer 不動
- 升級自動接回 PTY holder 後 renderer 沒有塔台宣告（BUG-254，T1025）：renderer 就緒後經本機 IPC `terminal:resend-tower-roles` 讓主行程只對該視窗重送 `terminal:role-changed`
- 滑鼠追蹤中（agy / claude 全螢幕）終端連結點不開（BUG-255，T1030）：Shift＋點擊向 xterm link provider 查該格連結並呼叫其 `activate`（沿用 T0713 開啟路徑與 scheme）；只觀察事件、不改送進 PTY 的滑鼠回報；唯一實作 `src/lib/terminal-tracking-links.ts`
- `exited-pty-release.test.ts` 偶發逾時（BUG-251，T1032）：ping 輸出導到檔案，避免 node-pty 的 1 s flush 計時器被持續重設而晚發 `pty:exit`
- `pty-spawn-fd-guard-linux.test.ts` 把讀取當下已關閉的暫時 fd 算成繼承（BUG-252，T1033）：兩次取樣、只算持續存在且 `readlink` 讀得到的 fd，加負向測試

## [0.8.2-pre.1] — 2026-11-30

### Fixed
- 待辦分頁回答沒關掉塔台選單、回答變成塔台的排隊訊息（BUG-250，T1021 / T1022）：「選單將開」保留 `menuPendingFor`（`electron/notify-hold.ts`）——契約 2 塔台、回答帶 `menu`、`U-n` 在 `menu_open.ids`、`opened_at` 在容差內、還沒有選單紀錄、回合進行中 → 保留（日誌 `reason=menu-pending`，視窗顯示「已排入待送」）；選單出現走 T0968 Esc，回合結束 / 超過 5 分鐘 / 立即送出照常送出；claude 與 agy（OSC 回合訊號）塔台都涵蓋；`menuEscDecision` / `checkInboxAnswer` / `NOTIFY_HOLD_*` 不變
- agy plugin「安裝」後提示行無聲消失（BUG-248，T1019）：結果改存 `src/stores/agy-plugin-install-store.ts`（記憶體），留到 PTY 結束、⏻ / recovery 後 hooks 狀態重送或 ✕；塔台分頁成功文字說明要 ⏻ 重開塔台分頁與重開後是否自動再執行 `/control-tower`
- helper 派工的 agy Worker 分頁縮圖照舊重複（T1017）：`terminal:created-externally` 只對 PTY preset `antigravity-cli` 多帶 `ptyAgentPreset`，renderer 存 `previewAgentPreset`（不存檔），縮圖判斷 `screenPreviewPresetOf`；store `agentPreset` 不變
- Windows：分頁在 conout 就緒前被釋放時 `ERR_STREAM_PUSH_AFTER_EOF`（BUG-249，T1020）：`releaseExitedPty` 先 `blockLateConoutConnect`（只對該 PTY 讓晚到的 READY 不連線；形狀不符照舊並記一行）。Terminal Server 程式改變 → W6 `46341427480` 九情境 PASS（`v0.8.1-pre.9` → 本版）

## [0.8.1-pre.9] — 2026-11-30

### Added
- BAT agy plugin 一鍵安裝（U-112：B，T1015）：`plugins/bat-agy` 以頂層 `build.extraResources` 隨安裝檔附帶（`<resources>/plugins/bat-agy`，不進 asar / server bundle，`verify-packaged-native.js` 新增 `agy-plugin` 逐檔檢查）；本機 IPC `agy-plugin:install`（拒 helper 與遠端視窗、不 proxied）以 `execFile(<agy.exe>, ['plugin', 'install', <plugin>])`、`shell: false`、60 s、同時只一個；待辦分頁 `InboxHooksHint` 只在本機 × agy 分頁 × `agy-plugin-missing` / `plugin-outdated` 顯示「安裝」/「更新」，成功提示 ⏻ 重開、不自動重開；日誌只記結果 / exit / 耗時 / 版本

### Fixed
- agy 分頁的縮圖預覽併行、留下已消失的 `Generating …` 行（BUG-247，T1013，U-111：D）：只有 `agentPreset === 'antigravity-cli'` 的分頁改讀該分頁 xterm 可見畫面最後 8 個非空白列（`src/lib/terminal-screen-preview.ts`，唯讀、沿用 150 ms flush＋一次性 `onWriteParsed`）；其他分頁照舊 `outputPreview`，既有測試期望值不變

### Tests
- 驗收驅動 `e2e/manual/ct610-driver.ts` 的 `locatorFor` 加選用 `exact`（整段文字或元素自己的文字節點），子選單項目不再命中父項目（T1012）

## [0.8.1-pre.8] — 2026-11-30

### Changed
- 指揮塔「▶ 執行」/「補結」改由主機組命令（U-105：B，T1007）：新 proxied channel `terminal:panel-dispatch`（不在 `HELPER_CHANNEL_ROLES`、拒 `ctx.helper`），與 helper 派工共用 `createAgentPromptCommandBuilder`（claude `--settings=` hooks / `--mcp-config=` / `--name=<ws> · Worker · T####`、codex `-c mcp_servers.bat.*`、agy 信任 `--settings`），PTY 記 `agentPreset` / `workorder`，標題 `<Agent> · Worker · T####`；舊 bat-server 照舊路徑

### Fixed
- 「▶ 執行」開的 Worker 拿到塔台權杖（BUG-245，T1007）：工作區恰好一個已宣告塔台 → 綁該塔台的 worker 權杖；沒有 / 多個 → 新的 `restricted` 權杖（只允許 `report-hook` 與對自己的唯讀查詢，whoami `role: worker`＋`restricted: true`，分頁沒有 `BAT_TOWER_TERMINAL_ID`）；唯一實作 `electron/panel-worker-role.ts`
- helper 派工的 Worker 分頁在 PTY 已不在而重建時拿到塔台權杖（BUG-246，T1010）：與面板 Worker 同一個判定 `decideRebuiltPanelWorkerRole`（原塔台仍有效才再綁，否則 `restricted`，絕不 tower），判定移到 Recovery hold 放行之後
- 「▶ 執行」開的 agy 分頁不是 agy 分頁（BUG-242，T1003）：面板派工帶 `agentPreset: 'antigravity-cli'`（`agentKind` / `agentSessionId` / OSC / plugin 回報）
- 同一主行程內 View → Reload 後 Recovery「重新開始」fork 兩個 Terminal Server、分頁沒反應（BUG-244，T1006）：`PtyManager.releaseServerForFreshStart()`、只等 `pendingRecovery.serverPid`、reload 從 `did-start-loading` 起 hold create；新 e2e `t1006-reload-fresh-start`。Terminal Server / holder 未改（W6 `46282306501` 九個情境 PASS）

### Docs
- `antigravity-cli.md`：agy 多選選單的交接 BAT 端可用（依 T1002 T7 實測改寫）

## [0.8.1-pre.7] — 2026-11-29

### Added
- Antigravity CLI（agy）分頁 preset `antigravity-cli`（PLAN-071 P1，T0986）：`▲ Antigravity CLI`，launch options 只有 `--mode` / `--sandbox` / `--dangerously-skip-permissions`；`--agent agy` / `antigravity` 簡寫；外部分頁標題；找不到 `agy` 時 toast 提示官方安裝指令（`src/lib/agy-install-hint.ts`）。不內嵌 agy
- agy 的 BAT plugin 與狀態偵測（PLAN-071 P2，T0988）：`plugins/bat-agy/`（MCP＋`SessionStart` / `PreInvocation` / `Stop` hooks，launcher 在 `BAT_*` 不齊時靜默、hook 不輸出、MCP 不寫權杖）；OSC 7501 白名單加 `antigravity`（`kind=permission` / `question` → 對應 `blockedReason`、其他 → `input`）；Windows agy 分頁 `AGY_CLI_OSC7501=on`；agy `>= 1.4.0` 啟動確認；查詢回傳新增 `agentKind` / `agentSessionId`（claude 也填）；`hooks:` 行 `ok (plugin, set <n>)` / `none (agy-plugin-missing)`；被中斷後 `agy --conversation=<id>` / `-c` 恢復
- helper 派工支援 agy Worker（PLAN-071 P3，T0992）：`agy --settings {"trustedWorkspaces":[<落點>]} <自訂參數> -i "/ct-exec T####"`（`buildAgyPromptCommand`）；worktree 隔離派工用 prepare 後的最終 cwd；自訂參數已有 `--settings` 時不加；yolo 不自動加權限旗標；ct-config 預設層、安裝偵測、面板一鍵派工認得 agy
- agy 當 CT 塔台（PLAN-071 P4，T0993）：agy 的 OSC `kind=question` 開選單紀錄，T0965 / T0968 的選單交接直接適用；`--set-role --bat-contract` 的 `  agent-menu: ok` 能力行；契約 2 agy 塔台的回合訊息卡取自 OSC `done` 的 msg（只在記憶體、遮罩、一回合一張）；新分頁選單「以塔台開啟 Antigravity」（`-i /control-tower`）
- 指揮塔卡片（T0998）：工單 / 臭蟲 / 待辦池 / 決策標題 tooltip（完整標題）；工單 / 臭蟲 / 待辦池展開後的精簡 YAML 表格（`CT_FRONTMATTER_SUMMARY_KEYS`，完整內容按〔瀏覽檔案〕）

### Fixed
- 從 Claude Code 底下啟動 BAT 時，新分頁繼承父 claude 的 session 身分變數（BUG-239，T0995）：`electron/claude-session-env.ts` 的固定清單（`CLAUDECODE`、`CLAUDE_CODE_SESSION_ID`、`CLAUDE_CODE_MESSAGING_*` 等 12 個）在主行程、Terminal Server、headless、Terminal Server / holder 啟動 env、Claude 面板 SDK env 都不帶；使用者設定類保留。Terminal Server 改動 → holder key 改變（W6 `46250457587` 九個情境 PASS）
- 指揮塔面板一鍵派工在 Windows Git Bash 把 `/ct-exec` 改寫成路徑（BUG-240，T0995）：面板派工分頁 env 設 `MSYS_NO_PATHCONV=1`（與 helper 派工一致）
- e2e `t0787` ⑤ 斷言誤中 T0964 的 `draft set` 診斷日誌（BUG-241，T0997）

### Changed
- 新分頁選單：「終端」第一、「以塔台開啟 Claude」第二並只有它標「推薦」、其他項目不再顯示「建議」（T0989 / T0990）
- 研究：BAT 支援 agy 的評估與 BAT ↔ CT 介面契約（T0985 / T0987；CT HANDOVER 回覆 `_reply-2026-11-29-agy-ct-650-bat-requirements.md`）

## [0.8.1-pre.6] — 2026-11-28

### Fixed
- Windows：shell 自己結束的分頁，conhost 留到 Terminal Server 結束、之後關分頁也不釋放（PLAN-066 F4，選項 D，T0983）：Terminal Server 以 `exitedPtys` 保留自然結束的 PTY，`pty:kill`（✕）、同 id `createPty`（⏻ / 恢復）、`shutdown` 時以 `releaseExitedPty`（`electron/terminal-server/process-tree.ts`：ClosePseudoConsole → 釋放 conin → 停轉送）收掉；主行程對自然結束的 id 照樣送 `pty:kill`；direct 模式同等處理，conin socket 不再累積（T0979 ②）。協定不新增訊息，新舊 host / server 相容。holder key 改變（W6 `46142714419` 九個情境 PASS）
- Windows：關閉分頁時 node-pty `kill()` 在 shell 已結束約 5 s 後對舊 pid 呼叫 `process.kill`（BUG-238，T0983）：`endPty` 與 direct 模式在 `killProcessTree` / `taskkill` 之後以 `releaseExitedPty` 收 PTY，不經 node-pty `kill()`（形狀不符時退回）；T0540 順序不變
- 「以塔台開啟 Claude」在未信任資料夾的信任對話框 Enter 後 2 s 內按的鍵，讓第一筆待辦分頁回答進待送（T0978）：主行程在 `writeLaunchCommand` 辨識以 `/control-tower` 結尾的啟動命令，該 PTY 第一個 `user-prompt-submit` 不套 2 s Enter 窗；300 ms 輸入窗、括號貼上、之後的回合不變
- `scripts/verify-packaged-native.js` 讀 app.asar 讀不足時把缺的部分當 NUL（T0977）：`readExactSync` 讀不足即判 `runtime-require` 失敗，訊息含期望 / 實際位元組數

### Changed
- 待辦分頁的檔案連結在 `_ct-workorders/` 的 `fs:changed` 時重查（T0980）：沿用 `acquireDirWatch` 的共用監看，300 ms 合併後重查，不輪詢、不新增 IPC
- 研究：PLAN-066 三項後續的量測腳本與結果（T0979，`experiments/node-pty-worker/t0979/`）；「`pty:create` 只送 env 差異」延後

## [0.8.1-pre.5] — 2026-11-28

### Fixed
- 「以塔台開啟 Claude」開工回合送出前按過的鍵，讓回合結束後第一筆待辦分頁回答仍卡在「待送」（BUG-235 重修，T0972 / T0975）：T0964 的 `onPromptSubmitted` 只對已宣告契約 2 的塔台清草稿，而啟動參數回合的 `user-prompt-submit` 比 `--set-role --bat-contract 2` 早約 1 分鐘；改為不以契約為前提清除（hook 前 300 ms 無輸入、2 s 內無 Enter、不在括號貼上的條件不變），只對契約 2 塔台重新排程；`draft` 的所有讀者都先判契約 2，非契約 2 分頁沒有可見差異。交付版驗收 T0970 R2 的時序為回歸測試
- 待辦分頁「在這裡回答會先關掉選單」提示與實際代按 Esc 不一致（BUG-237，T0971）：提示改由主行程 `menuEscPreview`（與 `menuEscDecision` 同一套判斷）經新的 proxied 唯讀 channel `tower-inbox:menu-hint` 決定（不進 `HELPER_CHANNEL_ROLES`）；只剩選單紀錄時也顯示（每 2 s 再問一次）；舊 host 照 T0968 規則

### Changed
- 配合 CT 6.4.0-pre.2（T0971 B-1 / B-2、T0974）：`menu_open` 移到 `awaiting_user` 正後方照常解析；CT 分次寫入時 `menu_open.ids` 不在 `awaiting_user` → 整個 `menu_open` 無效、不代按 Esc（測試鎖住，不改成部分有效）；CT 6.4.0-pre.2 正式範例與 5 份重複鍵樣本進 fixture（重複鍵 → 整份摘要無效）
- 測試：交付版驗收驅動 `e2e/manual/ct-accept-watch.mjs`（狀態檔寫入監看）、`ct-accept-act.mjs` 的 `inbox` 欄位與 `input` 指令（T0969 / T0970）

## [0.8.1-pre.4] — 2026-11-28

### Added
- 讀 CT 6.4.0 的 `menu_open`（T0968，D492）：`inbox_features` 含 `menu` 時，待辦分頁的回答只在該 U-n 在 `menu_open.ids` 且 `opened_at` 對得上選單紀錄時才代按 Esc，其他保留到選單關閉；該題旁顯示「在這裡回答會先關掉選單」提示（`question` 時）。renderer 經 preload 以選用參數帶給 `tower-inbox:answer`（`checkInboxAnswer` 與回傳形狀不變）；沒有 `menu` 資訊 = 下一項的行為。唯一實作 `parseMenuOpen` / `inboxMenuInfo`（`src/lib/tower-inbox.ts`）、`menuEscDecision`（`electron/notify-hold.ts`）

### Fixed
- 塔台開著原生選單（AskUserQuestion）時，待辦分頁的回答被當按鍵打進選單（BUG-236，T0965 / T0967）：分頁內滑鼠按下（T0757）清掉 `question` 後選單仍開著，回答直接寫入。tracker 另記 AskUserQuestion 選單紀錄（與 `blocked` 分開）；契約 2 塔台的回答在 `question` 或只剩選單紀錄時保留，沒有草稿、近 2 s 無輸入或點擊、近 1 s 無輸出時 BAT 送 Esc，確認選單關閉後才送文字，3 s 無效果則留在待送；`permission` / `elicitation` / codex `input` 照舊保留。契約 2 塔台只剩選單紀錄時 Worker 通知也保留（T0968）
- 待辦分頁的回答在塔台閒置時被判成「輸入框有草稿」而卡在「📨 待送」，要等使用者自己送出下一則才送達（BUG-235，T0964）：契約 2 claude 塔台收到 `user-prompt-submit` 時清掉送出前的草稿（hook 前 300 ms 有輸入或 2 s 內有 Enter 則保留）；草稿出現時記 `[notify-hold] draft set … cause=<類別>` 診斷日誌（不記內容）；待送佇列中完全相同的回答不重複排入。觸發來源尚未確定

### Changed
- 待辦分頁「👷 Worker 等你」只算 Worker 通知，用語改為「待送 N 則 Worker 通知」；排在待送的回答不列在此區、不計入分頁標題數字，改在該筆「✓ 已排入待送」旁顯示保留原因（T0966，U-58）

## [0.8.1-pre.3] — 2026-11-28

### Fixed
- 新開的 agent 分頁（Claude CLI / Codex CLI）鍵盤無法輸入、Enter 沒反應（BUG-234，T0963；`0.8.1-pre.1` 起，T0951）：`PtyManager.writeLaunchCommand` 在啟動命令前沒打字時，空的保留清單沒從 `dispatchInputHolds` 刪掉，之後所有按鍵、Enter、貼上都被保留且沒有計時器結束；現在確實是 launch 保留時一律刪清單（`electron/pty-manager.ts`）。接回的分頁（`created: false`）與 shell 分頁本來就不保留；BUG-231 的「命令前打字排在命令後」不變；回歸測試 `electron/__tests__/launch-input-hold.test.ts`、交付版重現工具 `e2e/manual/t0963-keyboard-repro.ts`

### Changed
- 測試：T0960 改名過時的登入分頁保留測試（斷言不變）；T0961 新增 Linux e2e `e2e/linux/t0961-restart-hidden-cursor.spec.ts`（BUG-233）

## [0.8.1-pre.2] — 2026-11-27

### Fixed
- ⏻ 重啟後舊程式隱藏的游標在非 Windows 的新 shell 仍看不見（BUG-233，T0957）：`?1049l` 不還原 DECTCEM、WSL bash 實測不送 `?25h`；新 PTY 開始時（`new-pty-spawned`，接在 `leaveLeftoverAltScreen` 之後）游標仍隱藏就只在本機 xterm 寫 `?25h`。唯一實作 `showLeftoverHiddenCursor`（`src/lib/mouse-tracking-reset.ts`，讀 xterm 內部 `_core.coreService.isCursorHidden`，讀不到不動）
- 登入導引分頁與遠端工具安裝在命令寫入前打的字黏在命令前面（BUG-232，T0956）：`openClaudeLoginTerminal`（`src/lib/claude-login-guide.ts`）與 `runRemoteToolInstall`（`src/lib/remote-tools/install-runner.ts`）的 deps 多選填 `sendLaunchCommand`，建立時帶 `holdInputUntilLaunch`、命令經 `pty:launch-command`；登入命令照舊不送 Enter；T0951 共用實作未改；舊 bat-server fallback 不變

## [0.8.1-pre.1] — 2026-11-27

### Fixed
- Windows Git Bash 塔台分頁的 `/control-tower` 被 MSYS 改寫成 `C:/Program Files/Git/control-tower`（BUG-228，T0946）：分頁 shell 是 Windows 的 MSYS shell 時，啟動命令前加只對該次命令生效的 `MSYS2_ARG_CONV_EXCL="/control-tower${MSYS2_ARG_CONV_EXCL:+;…}"`，不改 PTY env；pwsh / cmd / 非 Windows 逐字不變；helper 派工本來就帶 `MSYS_NO_PATHCONV=1`、不受影響。唯一實作 `isWindowsMsysShell` / `msysArgConvExclusionPrefix`（`src/utils/shell-quote.ts`）、`towerLaunchCommandPrefix`（`src/lib/tower-launch-prompt.ts`）
- ⏻ 重啟時殘留的滑鼠追蹤把回報打進新 shell、黏在 claude 啟動命令前面（BUG-229，T0947）：新 PTY 在同一個 xterm 開始前後，追蹤還開著就只在本機 xterm 重設（不寫 PTY）；唯一實作 `resetLeftoverMouseTracking`（`src/lib/mouse-tracking-reset.ts`），呼叫點 `restartOrCreatePty` / `createPtyWithReplay`、WorkspaceView claude-cli 的 `pty:kill` 前
- BAT 重開、終端接回後塔台分頁的 `--set-role` 宣告消失（BUG-230，T0949）：主行程存檔 `<userData>/tower-roles.json`（宣告時 pid，不含權杖），接回時 Terminal Server 清單 pid 相同且本行程未再宣告才還原並送 `terminal:role-changed`，視窗載入後補送；⏻ / 「重新開始」/ recovery / 新 PTY 不還原；`--set-role` 契約不變。唯一實作 `decideTowerRoleRestore` / `TowerRolePersistence`（`electron/terminal-role.ts`）
- renderer 寫 agent 啟動命令前（create 後約 500 ms）使用者打的字黏在命令前面（BUG-231，T0951）：共用 BUG-151 的主行程保留（`PtyManager.holdInputForLaunch` / `writeLaunchCommand` / `releaseLaunchHold`），`pty:create` / `pty:restart` 帶 `holdInputUntilLaunch`，renderer 經新 proxied channel `pty:launch-command`（`sendLaunchCommand`，`src/lib/launch-command.ts`；不進 `HELPER_CHANNEL_ROLES`）；逾時 15 s、上限 64 KiB，到了照原樣依序寫出；舊 bat-server fallback `pty:write`

### Changed
- ⏻ / 恢復時新 PTY spawn 後，xterm 仍在 alt buffer 就在本機 xterm 離開（T0950）：唯一實作 `leaveLeftoverAltScreen`（`src/lib/mouse-tracking-reset.ts`）；T0672「不自動離開 alt screen」在 ⏻ 時例外（舊程式已結束）；程式執行中與右鍵「離開替代畫面」不變

## [0.8.0] — 2026-11-27

`0.8.0` 預覽版線（`0.8.0-pre.1`–`pre.9`）的正式版；各項變更見下方各預覽版段落。

### Added
- 「以塔台開啟 Claude」的分頁啟動 claude 時以啟動參數帶 `/control-tower`（位置與引號同 helper 派工）：新開、⏻ 重啟、BAT 重開後重新啟動都帶；resume、自訂參數含 resume 類旗標、非塔台分頁不帶；判斷唯一實作 `towerLaunchPrompt`（`src/lib/tower-launch-prompt.ts`），選單提示文字同步（T0944，D421）

### Changed
- 正式版 workflow `release.yml` 對齊 `pre-release.yml`：沒有 Apple 簽章 secret 時略過憑證匯入、notarization 驗證，macOS 以與預覽版相同的方式打包；補 Windows cleanup 與 `verify-native-modules.js`；新增 `scripts/__tests__/release-workflow-alignment.test.mjs` 守住兩個 workflow 的一致（T0945，D423）

## [0.8.0-pre.9] — 2026-11-27

### Changed
- 待辦分頁回答送出後的「已送出」提示（T0942）：送出成功（`sent` / `held`）後該筆顯示「✓ 已送出 / 已排入待送：<整行>（HH:MM）」，不重設選擇（選項、勾選、「其他」文字、自由回答），送出鈕改「重新送出」；紀錄在 renderer store `src/stores/inbox-sent-store.ts`（工作區資料夾＋項目 id，只在記憶體），清單讀到時 prune；失敗不標。送出路徑與回答格式不變

### Fixed
- 契約 2 塔台在 claude 單鍵介面按鍵後被判成有草稿（BUG-227，T0940）：唯讀掃描塔台 PTY 輸出辨識 claude 2.1.331 的單鍵介面圖例（意見調查列、逐字稿分享、bypass 原因調查），出現 ≥ 1 s 後單一有效鍵不記草稿（`SingleKeyPromptScanner` / `answersSingleKeyPrompt`，`src/lib/tower-input-draft.ts`）；hook / osc 提示期間的單一按鍵不改草稿狀態（`trackDraftDuringPrompt`），貼上 / 多字元照 `trackDraft`；接線 `NotifyHoldController.onPtyOutput`（`electron/main.ts`、`electron/remote/headless-entry.ts`）與 `pty:write` 的 `duringPrompt`（`electron/handlers/pty.ts`）

## [0.8.0-pre.8] — 2026-11-27

### Added
- 「⏸ 待你決定」的「其他（自由回答）」（T0937，PLAN-070）：有可用選項的題目在 radiogroup 最後多一項「其他」（`data-inbox-option-other`，不是預設、不標推薦），選了才出現輸入框，送出 `U-n：<文字>`（沿用 `tower-inbox:answer`，不新增 IPC）；文字以「放棄 / 略過」開頭時顯示提示（沿用 `isDismissAnswer`，不擋送出），自由回答欄同樣提示（T0938）。放棄備註 placeholder 改為「原因（一行，選填）」
- 多選（T0938，PLAN-070，CT 6.3.0 契約 `inbox_features: multi`＋`awaiting_user[].multi`）：旗標＋`multi: true`（只認布林）＋≥ 2 選項才畫複選框（`role="group"`、「可複選」）；多個推薦項（`recommended: "A、C"`）都標推薦並預設勾選，有一個對不到或非多選題即不推薦；送出依 `options` 順序、去重、以 `、` 連接（`multiAnswerText`）；「其他」與勾選互斥。唯一實作 `awaitingIsMulti` / `matchRecommendedCodes` / `multiAnswerText`（`src/lib/tower-inbox.ts`）

### Fixed
- 「🙋 待你執行」的指令欄是檔案時不能點（BUG-226，T0936）：`command` 經 T0930 同一套辨識與存在檢查；整段就是一個存在的檔案（`soleFileRef`）時顯示連結、按鈕改「開啟」（`openFileInFilesTab`），不顯示「複製指令」；指令中含路徑時路徑可點、「複製指令」照舊複製全文

### Changed
- README「與 BMad Control Tower 協作」：待辦分頁說明與版本對照表加「其他」（BAT 0.8.0-pre.8 / CT 6.1.0）、放棄只記原因與多選（BAT 0.8.0-pre.8 / CT 6.3.0）

## [0.8.0-pre.7] — 2026-11-27

### Changed
- 參考檔案連結辨識只寫檔名的檔案（T0935）：`src/lib/inbox-file-refs.ts` 新增檔名參照（不含 `/` `\`，副檔名 1–8 英數且含字母；句中只 ASCII、反引號內可含中文；排在編號之後，`T####-x.md` 照舊當編號；後接 `:` `@` `~` 不算），解析沿用工作區根目錄 → `_ct-workorders/`、存在才連；版號不算、網域名稱沒有同名檔即純文字。適用待辦三個清單與 💬 卡片（收合摘要仍不加）。T0930 一行斷言（`sample.md` 不算）依本單目的改為候選

## [0.8.0-pre.6] — 2026-11-26

### Added
- 「💬 塔台訊息」卡片的參考檔案連結（T0934）：沿用 T0930 的唯一實作（`inbox-file-refs.ts`、`useInboxFileRefs`、`InboxRefText`、`openFileInFilesTab`）；收合時的加亮行與展開後的內文（摺疊的 head 或「顯示全部」後的全文）中存在且在工作區內的路徑 / 編號成連結，只查目前顯示的部分；收合摘要在 toggle 按鈕內維持純文字；點連結不改展開、已讀、釘選

## [0.8.0-pre.5] — 2026-11-26

### Added
- 待辦分頁的參考檔案連結（T0930）：「⏸ 待你決定」「🙋 待你執行」「⏰ 到期提醒」的 `workorder` / `ref` 標籤與 `summary` / `title` 文字中的工單 / BUG / PLAN / EXP / `D###` 編號，以及含 `/` 或 `\` 且有副檔名的路徑，存在且在工作區根目錄之下才成連結；點擊經 `openFileInFilesTab` 切到「檔案」頁籤並在檔案樹定位。相對路徑依序試工作區根目錄、`_ct-workorders/`；URL、UNC、`~`、`..`、工作區外不連結。存在檢查用既有唯讀 `fs:stat` / `fs:readdir`，只查顯示的項目、上限 40、不輪詢。唯一實作 `src/lib/inbox-file-refs.ts`、`InboxRefText` / `InboxRefTag`、`useInboxFileRefs`

### Changed
- 待辦分頁項目版面（T0929）：摘要從標頭列移到下一行全寬；選項每個一行（`.inbox-option-list`）；送出與放棄… 固定在選項之後同一行（`.inbox-entry-buttons`），放棄 / 略過說明欄在按鈕列下方；「🙋 待你執行」摘要同樣換行。回答格式、送出路徑、`data-inbox-*` 屬性不變

### Fixed
- 「💬 塔台訊息」卡片收合摘要在訊息以程式碼區塊開頭時只顯示「```」：`towerCardPreview` 追蹤程式碼區塊，略過圍欄、分隔線、表格分隔列，標題去 `#`；區塊外沒字才取區塊內第一行；全是結構行時回原第一行（T0931，BUG-225）

## [0.8.0-pre.4] — 2026-11-26

### Added
- 待辦分頁的推薦標記（PLAN-069）：`awaiting_user[].recommended` 與同筆選項代號不分大小寫比對，命中的選項標「推薦」並在未選時預設選取；對不到 / 空選項 / 自由回答時不標、不略過該筆；只看欄位本身（T0922）
- 待辦分頁的放棄 / 略過（PLAN-069）：`_tower-state.md` 頂層 `inbox_features` 含 `dismiss` 時才顯示；「⏸ 待你決定」每筆「放棄」、「🙋 待你執行」每筆「略過」，可附原因或新方向；勾選批次與每區「全部放棄 / 全部略過」，送出前頁內確認；送一行 `U-1、U-3：放棄 <文字>` / `A-2：略過`，「全部」在送出當下展開成畫面上列出的明確編號、不送萬用字元（T0922）
- `checkInboxAnswer` 接受多編號行（`、` `,` `，` 分隔），但冒號後第一個詞必須是「放棄」或「略過」；其他多編號行 → `bad-batch`，萬用字元 / 範圍 → `bad-prefix`；單編號格式不變（T0922）
- 網站「待辦分頁與塔台設定」新增〈推薦選項與放棄〉；README 版本對照新增一列（BAT `>= 0.8.0-pre.4`、CT `>= v6.2.0`）

### Fixed
- AskUserQuestion 選單出現後極快按 Esc，晚到的 `PermissionRequest` hook 把已清除的 `blocked: question` 設回，塔台分頁卡住（⚠️、通知保護誤觸發）直到下次打字：同一提示晚到的另一個 hook 在使用者回答後 `ANSWERED_QUESTION_LATE_HOOK_MS` = 5 s 內（單調時鐘）不再設回；真正的新提示照常 `blocked`（T0926，BUG-224；測試版實機 T0928 7 / 7）
- 單元測試 `verify-packaged-native.test.mjs`〈reads an app.asar written by @electron/asar〉偶發讀到全 NUL：`@electron/asar` 3.4.1 的 `createPackageWithOptions` 在資料寫完前 resolve，測試改等寫入串流 `finished` 再讀；斷言與打包檢查程式不變（T0924，BUG-223）

### Changed
- `e2e/manual/ct-accept-act.mjs`：CT 驗收驅動的逐步操作（工作區 seed、讀畫面、等回合 / 選單、選單選項 `pick`、「其他」輸入 `other`、快速 Esc `fastesc`）（T0923、T0928）

## [0.8.0-pre.3] — 2026-11-25

### Added
- 右側欄「待辦」分頁（PLAN-068，GitHub #24）：把塔台要你處理的事集中成一份清單，依序是 ⏸ 待你決定、🙋 待你執行、⏰ 到期提醒、👷 Worker 等你、💬 塔台訊息、📋 塔台待辦、📊 BUG / PLAN / 工單數量；同一工作區有多個塔台時可選要看哪一個；可移到左側欄或主區（T0906 W4）
- 待辦分頁讀 Control Tower 6.1.0 寫在 `_tower-state.md` 的待決事項、要你親手做的事與提醒，按鈕直接回答塔台（送一行 `U-3：B`、`A-2：完成`、`A-2：失敗 <說明>`，與手打相同）；「複製指令」只複製、BAT 永遠不執行；塔台縮圖與工作區列表顯示 `⏸N`；Claude Agent 面板當塔台時也能回答（T0908 W5）
- 塔台回合訊息卡：契約 v2 塔台每回合最後一則訊息一張卡片，未讀 / 已讀、📌 釘選（最多 10 張）、全部已讀、清除，`⏸ 待你決定：` / `🙋 待你執行：` 開頭的行加亮；縮圖 `💬N`；卡片只在 BAT 記憶體、內容先遮罩；Codex 塔台與 claude 2.1.47 以前的版本顯示說明（T0905 W3、T0909 W6）
- BAT ↔ CT 契約 v2 版本閘門：`bat-terminal.mjs --set-role tower --bat-contract 2`，stdout 多 `  bat-contract: 2`；任一邊太舊時縮圖 `CT↑` / `BAT↑`、提示需要升級哪一邊，PLAN-068 的功能全部停用、其他照舊（T0903 W0）
- BAT hooks 狀態：`bat_whoami` / `bat_list_terminals` / `bat_get_state` 多 `hooksStatus`，`--set-role … --bat-contract` 多一行 `  hooks: ok|none|n/a (…)`；契約 v2 塔台沒有 hooks 時縮圖 `🪝✕`、待辦分頁標頭一行說明與修法（T0910 W9）
- 選用的 Claude Code plugin `bat-hooks`（`claude plugin install bat-hooks@better-agent-terminal`）：在 shell 手打 `claude`、自訂 `--settings` 或關掉 BAT MCP 時補上 BAT 的 hooks；只執行該分頁所屬 BAT 的 hook 腳本、不含權杖、不進安裝檔（T0910 W9）
- 網站新頁「待辦分頁與塔台設定」（各區塊、怎麼回答、版本需求、塔台分頁建議的 claude 設定、`bat-hooks` 安裝 / 升級 / 移除）；README 協作章節新增〈待辦分頁〉與版本對照列（T0912 W7）

### Changed
- 契約 v2 塔台收到 Worker 通知時畫面不捲動、選取不清、焦點不跳到塔台分頁（T0904 W1）
- 契約 v2 塔台：你往上捲、選取或用滾輪時通知延後，停手 10 秒送出、最長 60 秒；全螢幕（alt buffer）塔台往上捲後保留到按鍵 / 點擊 / 切換分頁 / 捲回（T0917，BUG-221）；「📨 待送」選單顯示保留原因並可「立即送出」，保留滿 5 分鐘提醒一次（T0904 W2）
- 遠端 profile 視窗也顯示「📨 待送 N」、可取消與立即送出（遠端 bat-server 也要升級）（T0908 W5）
- 指揮塔總覽的待辦在待辦分頁啟用時改成「N 則 → 在待辦分頁查看」，版本不符時照舊列出（T0906 W4）

### Fixed
- 塔台輸入框有你打到一半的字時，Worker 的通知會混進去一起送出（GitHub #23）：契約 v2 塔台改為先排進「📨 待送」，等你送出或清掉再送（T0904 W2）
- 待辦分頁 / 指揮塔總覽讀不到之後才建立（或刪除後重建）的 `_ct-workorders/`、要手動 ↻：`fs:watch` 選用 `{ recreate: true }`（只有 `acquireDirWatch` 帶），不存在時監看上層目錄（T0916，BUG-220）
- claude 同一回合排隊多個權限詢問時，回答第一個就清除 `blocked`（⚠️ 消失、通知保留失效）：未結束的 `PermissionRequest` ≥ 2 時使用者輸入 / 滑鼠不清除，由該批 `PostToolBatch` 等清除（T0918，BUG-222）
- 縮圖 📨 `reading` 提示文字補上全螢幕往上捲的規則（三語系 `notifyHold.reasonReading`）

## [0.8.0-pre.2] — 2026-11-25

### Added
- Claude Fable 5.2（`claude-fable-5-2`，1M context、128K output）：`BAT_BUILTIN_MODELS`、`MODEL_LIMITS`、計價 `fable-5-2`（$8 / $40，cache read 0.025x；排在 `fable-5` 之前）（T0891）
- 本機 IPC `clipboard:has-image`（`hasClipboardImage`：只看 `clipboard.read()` 的 MIME 類型、不讀資料；不經遠端轉送、不是 helper channel），終端 Ctrl+V / Command+V / 右鍵貼上改用它判斷有沒有圖（T0893，BUG-216）
- 終端貼上讀不到剪貼簿時顯示提示（`terminal.clipboardReadFailed`，三語系）；貼上錯誤日誌經 `describePasteError` 只記 `name: message`（T0893，BUG-216）
- `usage-limit.ts` 新增 claude 花費 / 額度停止句（`team's pooled group budget`、channel / individual / org 的每月 spend / usage limit、`usage limit · contact your admin to increase it`、seat type 不含用量、allocation disabled、group 上限 $0、service disabled、out of extra usage → `non-timed`；計時句尾 `· out of usage credits`）與 codex 0.172 的 API spend limit 句型（T0891、T0897）
- vitest `test.globalSetup`（`electron/__tests__/helpers/electron-binary-global-setup.ts`）：worker 開始前補一次 Electron binary（T0898，BUG-218）

### Changed
- 內嵌 `@anthropic-ai/claude-code` 2.1.316 → 2.1.331、`@anthropic-ai/claude-agent-sdk` 0.3.316 → 0.3.331、`@openai/codex-sdk` / `@openai/codex` 0.166.0 → 0.172.0（含全部平台子套件；BAT 整合點核對無變動）（T0891）
- `clipboard:read-image-data-url`（Claude / Codex 面板貼圖）在解碼前以剪貼簿原始大小早退（> 2 × 10 MiB），10–20 MiB 照舊重新編碼後比 10 MiB（T0893，BUG-216）
- 遠端上傳 `clipboard-image`（SSH / Docker 終端貼圖）原始大小 > 50 MiB × 1.25 時不讀資料直接 `TOO_LARGE`（`ClipboardImageTooLargeError`），錯誤碼與訊息不變（T0895，BUG-216）
- 指揮塔總覽的 `_tower-state.md` 摘要解析錯誤只記一行（reason＋行列），同一錯誤＋內容只記一次，不再記 js-yaml 原文摘錄（`describeYamlError` / `towerStateSummaryLog`）（T0894，BUG-217）
- e2e t0592 改等塔台 pwsh 自寫的標記再送通知，假 codex 先清理再寫結果檔（T0897）；`bat-mcp-codex-env.test.ts` 的 codex 加 `-c features.plugins=false`（T0898）

### Fixed
- 剪貼簿有數十 MB 圖片時終端 Ctrl+V 讓主行程卡住 1–3 s、記憶體暫時衝高（T0893 / T0895，BUG-216）
- 完整 `test:unit` 第一次執行時 RemoteServer / headless e2e 測試檔 `beforeAll` 逾時（Electron 42+ 首次 `require('electron')` 同步下載 binary）（T0898，BUG-218）

### Known limitations
- `Usage is paused for your organization`（組織每日上限暫停）不顯示限額提示（T0897）
- CI（ubuntu-24.04）`shared-conout.test.ts` 真 Worker 測試曾逾時一次，調查中（BUG-219，T0900）；共用 conout 只在 Windows 生效

## [0.8.0-pre.1] — 2026-11-24

### Changed
- Windows Terminal Server 的所有 PTY 共用一個 node-pty conout Worker（取代每個 PTY 一個 Worker）：10 分頁 Terminal Server 約 159 MB → 35–42 MB，每多一個分頁 +0.15–0.17 MB；唯一實作 `electron/terminal-server/shared-conout.ts`、`shared-conout-worker.cjs`（T0886 研究、T0887 實作、T0888 回歸與量測，PLAN-066，D307–D311）
- 共用 conout Worker 以原始位元組 4 ms／256 KiB 批次轉送：10 分頁 × 20,000 行完成時間相對 `0.7.5-pre.2` −50%、峰值約 50–70 MB，閒置回顯延遲不變（T0889，BUG-215）
- Windows 上 Terminal Server（holder `spawn` 與沒有 holder 的 `fork`）以 `--max-semi-space-size=1` 啟動（`terminalServerV8Flags`，只在啟動參數、不進 env；macOS／Linux 不變），反覆開關分頁的記憶體高水位降低（holder 300 次 +45 → +15 MB）；holder key 不變（T0890，BUG-214，D313／D314）

### Fixed
- Terminal Server 結束的 PTY 釋放 node-pty 的 conin socket（每關一個分頁殘留一個 socket handle）（T0889，BUG-214）
- 遠端視窗 fork 對話自動送出待送訊息前檢查附圖預算，超過時不送、提示並放回輸入（T0884）

### Known limitations
- 反覆開關分頁後 Terminal Server 多保留約 10–15 MB 後持平（V8 高水位，BUG-214 延後）；從 `0.7.5-pre.x` 升級後接回的舊 holder 沿用舊行為，BAT 完全關閉重開後才改用共用 Worker

## [0.7.5-pre.2] — 2026-11-17

### Added
- `verify-packaged-native` 新增 `foreign-platform-package`：安裝包內出現目標以外平台／架構的平台套件（`@anthropic-ai/claude-code-*`、`claude-agent-sdk-*`、`@lydell/node-pty-*`、`@openai/codex-*` 與 codex vendor triple）即失敗（T0877，D298）
- Markdown 預覽：mermaid 圖指定 ELK 排版（front matter `config.layout`、`%%{init}%%` 的 `layout`，值 `elk`／`elk.*`）時改用 dagre 渲染並在圖下方顯示說明；純函式 `applyMermaidElkFallback`（`src/lib/mermaid-elk-fallback.ts`）、三語字串 `sidebar.mermaidElkFallback`（T0879，D300）

### Changed
- 相依套件安全性更新：`npm audit` 51 → 6（critical 4 → 0、high 27 → 0）；electron-builder 26.8.1 → 26.18.0（NSIS 範本比對語意不變，內層 7z 改 BCJ）、vite 7.3.8、vitest 4.1.12、simple-git 4.1.0（Git Graph 的 git 子程序不再繼承 `GIT_*`／EDITOR／PAGER 等 env）、uuid 14.0.3（移除 `@types/uuid`）、sharp 0.35.5；`desktop-build.yml` 三平台與 `windows-upgrade-acceptance.yml` 9 情境全過（T0873，D297）
- `allowScripts` 移除 `sharp`（0.35 起沒有 install script）（T0874，D298）
- 剩餘 6 項 moderate（electron-builder 工具鏈的 `minimatch`）列為已接受的 audit 例外，理由與重新檢查時機寫在 `docs/agent-guide/packaging-release-checks.md`（T0875，D298）
- mermaid 11.17.2 → 12.3.0，`initialize` 加 `layout: 'dagre'`、`look: 'classic'` 維持原外觀；katex 0.18.10（T0876，D298）
- 不打包 mermaid 12 的 `elkjs`（`EPL-2.0 OR GPL-3.0-or-later`）：`vite.config.ts` alias 到 `src/lib/elkjs-stub.ts`，守門測試 `scripts/__tests__/no-elkjs-in-dist.test.mjs`；移除已無作用的 `overrides.langium`（T0878，D299）
- NSIS 重裝驗收腳本：步驟 3 容許 `--uninstall-quit-request` 的 debug log 輪替並依步驟 2 安裝的版本檢查 holder（T0868）；步驟 4 以步驟 3 結束時的 userData 快照為基準（T0869，D293）
- 網站套用 `vitepress-portal-layout` v1.1.2：寬螢幕加寬、左右功能表收合、圖放大（T0870／T0871／T0872，D294–D296）

## [0.7.5-pre.1] — 2026-11-05

### Added
- Windows 更新不再結束終端分頁（PLAN-065，D286）：NSIS 安裝版的 Terminal Server 改由安裝目錄外的 PTY holder（官方 node.exe 改名 `bat-pty-holder.exe`，per-user `%LOCALAPPDATA%\BAT-PtyHolder\<key>`、per-machine `%ProgramFiles%\BAT-PtyHolder\<key>`）執行（T0858、T0859）；Terminal Server 協定 v1：TCP 連線先送帶權杖的 `server:hello`，不認得的請求回 `error`（T0857）
- 升級時 BAT 只結束主行程、保留 holder（`server:extendIdle` 24 h），結束分頁程序樹中從安裝目錄執行的程序並寫 schema 2 紀錄；`--uninstall-quit-request` 真的解除安裝時停 holder、刪本次範圍的 holder 根目錄（有程序在跑時保留）（T0860）
- 升級後自動接回：紀錄、pid、hello 協商都成立時不跳 Recovery 提示，toast「已接回 N 個終端」；hello 失敗的舊 server 連同 PTY 樹結束並說明；holder 0 個 PTY 且版本較舊時換新（T0861）
- Help ›「Check for Updates…」、啟動時檢查一次、「包含預覽版」（預設開）、開啟該版本 Release 頁（T0863，BUG-212）
- `windows-upgrade-acceptance.yml`（`workflow_dispatch`）＋ `e2e/t0862-windows-upgrade-acceptance.spec.ts`：在 GitHub Windows runner 以兩個 desktop-build 版本跑真的安裝程式（per-user / per-machine 升級、同版重裝、降級、降到沒有 holder 的版本、解除安裝、內嵌 agent 替身、D5 / D6），9 個情境全 PASS；`e2e/manual/nsis-reinstall-acceptance.ps1` 加 holder 檢查（T0862）

### Fixed
- 新版檢查永遠找不到新版：`releases/latest` 排除預覽版、版號比對不認得 `-pre.N`（T0863，BUG-212）
- 帶 pipe 啟動 BAT 時，保留的 Terminal Server 讓呼叫端等不到 `close`：Windows N-API addon（`native/win-stdio-inherit/`）在 `forkTerminalServer` 的 spawn / fork 前後把繼承來的 stdio handle 暫時設為不可繼承，失敗時照舊啟動（T0865 查證、T0866，BUG-213）
- `terminal-server-protocol-v1.test.ts` E 組在 Linux runner 的計時競爭（T0867）

### Changed
- `checkForUpdates` 預設開，既有存成 `false` 的設定一次遷移為開（標記 `checkForUpdatesMigrated`）（T0864，D288）
- 新增 devDependency `node-gyp` 13.1.0，Windows 打包前以 `npm run build:native-win` 建置 addon，`verify-native-modules.js` / `verify-packaged-native.js` 檢查（T0866）
- 文件：新增 `docs/agent-guide/pty-holder.md` 與 CLAUDE.md「Windows PTY holder」節；README 的 Windows 更新說明改寫

## [0.7.4-pre.9] — 2026-11-04

### Added
- Docker 設定精靈不必自己建置映像：「建立新容器」可填基底映像（預設 `buildpack-deps:bookworm-scm`，含 git），第 4 步依序 pull（層數進度、可中止）→ 判斷映像是否內建 bat-server（`.Config.Entrypoint` / `.Config.Cmd`）→ 相容性探測（glibc ≥ 2.35、`/bin/sh`、`tar`、`gzip`；musl 擋下，不建立任何東西）→ 經既有 distributor 取得 server bundle（下載或「匯入本機 tarball…」，架構以 daemon 為準）→ 裝進 `bat-server-<容器>-bundle` volume；第 5 步以基底映像建立容器（`--init`、root、`--data-dir /var/lib/bat-server`、只綁 `127.0.0.1`、label `bat.server=1`）。只在本機的映像 pull 失敗時改用本機那份；內建 bat-server 的映像（例 `bat-server:latest`）略過安裝（PLAN-052，D283，T0852 / T0853）
- 重跑 Docker 精靈＝升級：對 (c′) 容器重跑時，volume 內版本相同就不動；不同時先確認（會重啟容器），以 `.bat-new` / `.bat-old` 換版後 restart，取消或失敗還原舊 bundle；容器、掛載、權杖、憑證不變（PLAN-052，T0853）
- 「沿用既有容器」改為可選清單：顯示映像 · 狀態 · 發佈埠 · BAT 建立；沒有發佈 9876 或埠與 RemoteServer 衝突的容器顯示為停用並附原因；沒有可用容器時提供「改用建立新容器」；選定後從 `docker inspect` 的 bind mount 帶出掛載（Docker Desktop 路徑轉回本機路徑）供確認（`WizardChoiceOption.disabled`；PLAN-052，T0851）
- `docker-acceptance.yml`（`workflow_dispatch`）＋ `scripts/docker-acceptance.mjs`：在 GitHub `ubuntu-24.04` runner 對真 Docker 跑建立 / 升級 / 回復 / musl 擋下（28 項）；不在發版關卡（PLAN-052，T0854）

### Fixed
- 重跑 Docker 精靈會多一筆設定：以容器名稱＋loopback 找既有設定並更新（名稱保留），不再新增（PLAN-052，T0850；legacy 測試期望 T0855）
- 沿用剛啟動的容器時可能拿不到權杖、錯誤看不出原因：權杖改在容器 healthy 之後讀，依序 `server-token.json`（依 `--data-dir` / env 推算路徑）→ 舊容器的 `--token` → 新錯誤碼 `docker-token-unavailable`（三語說明）（PLAN-052，T0849）

### Changed
- 新建的 Docker 容器不再以 `--token` 帶入權杖（`docker inspect` 看不到），權杖只存在 data volume；既有容器照樣可沿用。`docker:inspect-container` 不再回傳容器 env；所有 docker 呼叫都有 timeout（PLAN-052，T0849）
- 網站「遠端 › Docker」、遠端總覽、功能頁與 `docs/docker-deployment.md`、`docs/server-bundle-distribution.md` 改為新流程；新增 `docs/agent-guide/docker-remote.md` 與 CLAUDE.md 一節；`bat-server:latest` 改列進階路徑（PLAN-052，T0854）

## [0.7.4-pre.8] — 2026-11-04

### Fixed
- 同版重裝 / 取消安裝時終端被安裝程式結束卻沒有說明：`detectUpgradeInterruption` 改為安裝程式結束紀錄的 PTY 數 ≥ 1 時版本相同也觸發（取消安裝與同版重裝在紀錄上無法區分，兩者都提示），同版 toast 用中性文字 `app.upgradeReinstalled`（「安裝程式結束了 BAT（v…）與 N 個終端…」，三語），claude / codex 分頁照樣以 `cause: 'upgrade'` 列進「被中斷的 agent 分頁」；只有孤兒清理（當機重開）仍要求版本不同，沒有上次版本照舊不觸發；版本不同時的 toast 文字不變；`[upgrade-interruption] detected:` 同版時加 ` same-version`（PLAN-063，D278，T0846）

### Changed
- 「被中斷的 agent 分頁」對話框標題 / 說明與縮圖 ⏸ tooltip（`interruptedAgents.upgradeTitle` / `upgradeDesc` / `badgeUpgradeTooltip`，三語）改成升級、同版重裝、取消安裝都成立的說法（「安裝程式結束的 agent 分頁」「接續被中斷的對話」「被安裝程式中斷」）；key、`cause` 值與恢復流程不變（PLAN-063，D279，T0847）

## [0.7.4-pre.7] — 2026-11-04

### Changed
- WSL 設定精靈的「檢查 systemd」改為驗證：systemd 不是 PID 1 時直接停在這一步（`wsl-systemd-disabled`，可修正後重試），不再只警告、到「儲存遠端 profile」才失敗並整個 rollback；判斷改用 `/proc/1/comm`（與環境檢查同一個信號，`degraded` 也算有 systemd；只宣告 `systemd=true` 但尚未重啟不算）。只有 WSL1 發行版時「選擇發行版」不再直接失敗，改由環境檢查提議轉換（沒勾仍是原本的 `wsl-requires-wsl2`）。WSL 精靈的日誌改寫進磁碟日誌（`debug.log`），不再用 `console.*`（PLAN-043 W3，T0840）
- 文件：Linux / WSL 執行 AppImage 時，介面中文與圖示顯示為方框的原因（Linux 版只用 Linux 系統字型、不用 Windows 字型）與 Debian / Ubuntu 安裝 `fonts-noto-cjk` / `fonts-noto-color-emoji` 的指令，寫進 README、網站安裝頁與常見問題（T0826）
- WSL keep-alive：實測確認 BAT 被強制結束（工作管理員 / 當機 / `taskkill /F`）時不會留下孤兒 `wsl.exe`（holder 未設 `detached`，留在 libuv 的 kill-on-close Job Object，主行程結束時兩層 `wsl.exe` 與 distro 內的 `sleep` 約 2 秒內結束），行為不變；holder 啟動參數集中到 `holderSpawn()`，加單元測試、source guard 與可選的實機測試（`BAT_TEST_WSL_DISTRO`）防止日後改成 `detached`。文件：`docs/plan-007-release-checklist.md` 的網路模式檢查改為「NAT 一般可用、連線測試失敗才處理」，與 `docs/wsl-deployment.md` 一致（PLAN-043，T0829）

### Added
- WSL 設定精靈「改用 Mirrored 並重試」：連線測試失敗且 WSL 實際是 NAT 模式時，錯誤畫面多這個動作；按下後先顯示小型同意框（一個選用項、預設不勾，標「此使用者」，說明 `wsl --shutdown` 會關閉所有發行版並列出目前執行中的發行版，可選「維持 NAT」），同意後才把 `%USERPROFILE%\.wslconfig` 的 `[wsl2] networkingMode=mirrored` 寫入（只改這一行、保留編碼，原檔先備份成 `.wslconfig.bat-backup-<時間>`，寫入後讀回驗證；已是 mirrored 時不寫）、執行 `wsl --shutdown`、等 keep-alive 把發行版拉起並以 `wslinfo --networking-mode` 確認，再以較長的等待重跑連線測試。有 WSL 網路原則（`AllowNetworkingModeUserSetting=0` / `DefaultNetworkingMode`，或讀不到原則）、`.wslconfig` 已宣告其他 `networkingMode` 或無法解析、Windows / WSL 太舊時不提供，只多一行提示。不自動還原，完成 / 取消畫面列出 `.wslconfig` 的變更與備份；SSH / Docker 精靈與非 NAT 的失敗不受影響（`wslMirroredRetryOffer`、`applyNetworkingMirrored`、IPC `wsl:apply-network-mirrored`；PLAN-043 W4，D272，T0841）
- WSL 設定精靈「一次同意」：選完發行版後先檢查 WSL 環境（WSL 版本、systemd、預設使用者、原則），需要修正時列出清單一次確認，再自動套用：只有 WSL1 發行版時可轉換成 WSL 2（`wsl --set-version`，預設不勾、中途無法中止，畫面會說明）；systemd 沒開時改 `/etc/wsl.conf` 的 `[boot] systemd=true`（只改這一行、保留編碼，先備份成 `/etc/wsl.conf.bat-backup-<時間>`，內容走 stdin），再 `wsl --terminate <distro>` 並確認 systemd 是 PID 1（實測 `--terminate` 即可，不需 `wsl --shutdown`）。清單標出範圍（全機 / 此發行版 / 此使用者）與副作用，會停止發行版時列出目前執行中的發行版；必要項沒勾就停在檢查步驟說明。修正後不自動還原：完成與取消畫面列出「WSL 環境的變更」與備份位置。環境正常時不顯示清單，只多兩個瞬間完成的步驟；SSH / Docker 精靈不受影響（`plan-wsl-environment` / `apply-wsl-environment`、`electron/wsl-env-apply.ts`、IPC `wsl:apply-env-item`；PLAN-043 W3，D272，T0840）
- 遠端視窗可附加本機檔案：SSH、Docker 掛載外、WSL 其他 distro 的視窗，Claude / Codex 面板附加或拖放的非圖片檔原本因遠端讀不到而拒絕，現在送出時先上傳到該視窗所連的主機（暫存在 host 的 `<dataDir>/uploads/`），再以 `@<主機路徑>` 放進 prompt；附件 chip 顯示上傳進度，上傳期間送出鍵停用，可按 chip 的 × 或 Esc 取消（不送出、訊息與附件保留）；超過上限（單檔 50 MiB、單次 100 MiB / 10 檔、每 session 500 MiB）、上傳失敗或遠端 bat-server 太舊時照舊拒絕並在提示中說明原因（提示先講原因、每個檔名只出現一次，例「未附加（超過單檔 50 MiB 上限）：a.zip」；沒有嘗試上傳的拒絕文字不變，T0843）。本機視窗、WSL 同 distro、`/mnt/c`、Docker 掛載內的附件與圖片的送法不變；不加設定開關（PLAN-038，D272；T0832 host 暫存、T0833 client 驅動、T0834 面板）
- 遠端視窗的終端分頁也可拖放本機檔案：SSH、Docker 掛載外、WSL 其他 distro 的視窗，拖進終端的檔案原本因遠端讀不到而只顯示提示，現在先上傳到該視窗所連的主機，再以加引號的主機路徑貼進提示列（不送 Enter）；SSH / Docker 視窗按 Ctrl+V 貼剪貼簿圖片時，改為上傳成 PNG 後貼路徑（原本送給 CLI 的貼圖鍵在那裡一定失敗）。上傳中分頁右上角顯示進度與「取消」；上傳失敗照舊提示原因、不貼任何東西。分頁關閉（PTY 結束，⏻ 重啟不算）後 10 秒刪除該分頁在主機上的暫存。本機視窗、WSL 視窗（含 Alt+V 貼圖）、Docker 掛載內的拖放與文字貼上不變（PLAN-038 U4，T0835）
- WSL profile 可關閉 keep-alive：profile 卡片展開後的 WSL 詳細資料多「保持 WSL 執行（keep-alive）」開關，預設開（既有 profile 沒有新欄位 = 開）；關閉後 BAT 不再替該 distro 持有 `wsl.exe`，立即生效，WSL 閒置時可能自動關機、下次連線較慢；多個 profile 指向同一 distro 時任一開著就保持（`ProfileEntry.wslKeepAlive`、`keepAliveProfileDistros`；PLAN-043，T0830）
- 設定精靈每一步可中止：步驟執行中或等待選擇時顯示「中止設定」，按下（或關閉精靈視窗）後顯示「正在中止…」，等該步真正結束後 rollback 該步與已完成的步驟，最後顯示「設定已取消」。WSL 精靈的長步驟會終止主行程的子程序：server bundle 下載取消、bundle 安裝只停止 distro 內安裝腳本的 `tar`（腳本自行清掉 `.bat-new`，不會停在兩次改名之間）、服務啟動檢查立即停止；等待中的選擇會撤回；無法中斷的呼叫照舊等它結束（15 秒後提示仍在結束中，不會在步驟還在跑時 rollback）。SSH / Docker 精靈共用 runner：提示可中止、rollback 相同，主行程呼叫不中斷（`wizard:abort-operation`、`WizardOperationRegistry`；PLAN-043，T0830）
- Linux：啟動 5 秒後以 `fc-list` 檢查一次中文（`:lang=zh`）與 emoji（U+1F4E8）字型；介面語言是中文而缺中文字型、或缺 emoji 字型時，本機主視窗跳出一次提示（英文在前、介面語言在後），附 `sudo apt update && sudo apt install -y …` 指令、「說明」連到網站 `install#linux-fonts`、可「不再提示」（`linuxFontHintDismissed`）；`fc-list` 不存在 / 逾時 / 失敗時不提示，Windows / macOS 不檢查（`electron/linux-font-check.ts`、`src/components/LinuxFontHint.tsx`；PLAN-064，T0827）

### Fixed
- 遠端視窗一次附多張大圖片送出時整條遠端連線斷開（BUG-211）：Claude / Codex 面板把所有圖片放進同一個 WebSocket frame，超過 bat-server 的 32 MiB 上限時 server 以 1009 關閉連線，同一 profile 所有進行中的請求一起失敗、訊息與圖片無聲遺失、面板停在「執行中」。現在 ① `RemoteClient` 送出前檢查每個 frame 的大小，超過上限就在本機拒絕（`FRAME_TOO_LARGE`），不送出、連線不斷；② 遠端視窗送出前檢查圖片合計，超過 20 MiB 時提示並保留輸入與附圖、不送出；③ 遠端送出失敗（frame 太大、連線中斷、逾時）時顯示原因、把訊息與附件放回輸入框、結束這次送出開始的「執行中」。本機視窗的送出與圖片上限不變；server 的上限不變（`Max payload size exceeded` 日誌改為標出是哪個 client）。上限常數共用 `electron/remote/ws-limits.ts`，面板檢查在 `src/lib/remote-image-budget.ts`（T0842）

## [0.7.4-pre.6] — 2026-11-04

### Added
- Windows：更新通知加一行「安裝新版會結束所有終端分頁（含執行中的指令與 agent）」（三語，`showsWindowsUpgradeWarning`）；README Windows 安裝說明同步（PLAN-063，T0821）
- 升級後說明：`<userData>/last-run-version.json` 記上次執行版本，版本變且（孤兒清理 N ≥ 1 或安裝程式結束紀錄）時以 `ServerStatusToast` 顯示一次「結束了 N 個終端」，claude / codex 分頁以 `cause: 'upgrade'` 列進「被中斷的 agent 分頁」（`electron/upgrade-interruption.ts`；PLAN-063，T0821 / T0823）
- 縮圖 ⏸ tooltip 依中斷原因顯示，升級造成的寫「因安裝新版而中斷」（`interruptedAgents.badgeUpgradeTooltip`；T0822）
- Windows NSIS：`build/installer.nsh` 的 `customCheckAppRunning` 在安裝目錄有 T0823+ 標記檔時先以 `--installer-quit-request` 經 single-instance 請 BAT 正常結束（寫 `installer-quit-record.json`、flush-save、`stopTerminalServerGracefully`、不跳確認），每 500 ms 檢查、最多 15 s，之後回到 electron-builder 範本的 `_CHECK_APP_RUNNING`；沒有主行程時只停保留的 Terminal Server（`electron/installer-quit-request.ts`；PLAN-063，T0823）

### Fixed
- 拿不到 single-instance lock 的第二個實例在 whenReady 第一個敘述即 return，不再在 `app.quit()` 後跑系統匣、Terminal Server 偵測等啟動步驟（BUG-210，T0825）

### Known Issues
- 從 `0.7.4-pre.5` 以前升級到本版仍為強制結束（舊版沒有標記檔）；正常結束從本版以後的升級生效
- 正常結束仍會結束終端分頁裡執行中的指令（ConPTY 由安裝目錄內的 Terminal Server 持有；holder 模型為 PLAN-063 子項 4，IDEA）
- per-machine 經 UAC 提權的安裝、以其他帳號提權、或 `--runtime=N` 的 BAT：正常結束要求不會送到，照舊強制結束（後兩者先等 15 s）
- macOS / Linux 升級行為未研究

## [0.7.4-pre.5] — 2026-11-04

### Added
- Claude 面板：主回合進行中送出的訊息以 `streamInput`＋uuid 排進同一個 query（不中斷、不加「已中斷」前綴、不清權限 / 提問卡），以 `command_lifecycle` 回執 2 s 判斷送達，沒有回執或被拒則在 query 結束後 resume 送出且只送一次；面板「待送」可取消（`cancelAsyncMessage`），Esc 先取消待送再停止回合，卡片等待時提示「請先回答上方問題」；沒有 `msg_lifecycle_v1` 的較舊 CLI 維持中斷＋重送（PLAN-058 W0，T0815，D259）
- Linux / macOS 主機：BAT 主行程回覆 claude 的 OSC 7501 探詢（`ESC ] 7501 ; ?`，每個探詢一次；replay、child_process 後援與 Windows 不回），關掉 hooks 的 claude 分頁改由 OSC 7501 判斷 `blocked` / `agentStarted`；解析器白名單 `codex` / `claude-code`、長度上限 128 → 4096、帶 `id=` 的子代理紀錄不影響分頁（PLAN-061，T0811）

### Fixed
- Linux：Terminal Server 的 fork 改經 child_process fd guard，只保留 IPC 與 AppImage keepalive（固定 fd 4），不再是 crashpad client；保留 Terminal Server 離開時，以管線等待 BAT 輸出結束的啟動方式（`out=$(…)`、`| tee`）不再等到 server 結束（PLAN-062，T0816）
- Linux：直接執行 AppImage、保留 Terminal Server 離開後，AppImage 掛載不再被卸載（之前 server 會在已卸載的掛載上執行，讀取得到 ENOTCONN）（BUG-209，T0816）
- Claude 面板：關閉分頁時以 `claude:dispose-session` 結束並移除 session（舊 host 退回 `stopSession`）；`ELECTRON_RUN_AS_NODE` 只經 SDK spawn env 傳入、不再寫全域 `process.env`；query 結束時清 `queryInstance`；`command_lifecycle` 日誌改為 debug 摘要（PLAN-058 W1，T0814）
- 測試：t0807 Linux e2e 的 G2 對照組改用主行程 `process.execPath`，交付版 AppImage 也能判定（T0810）；t0806 / t0807 取樣競態穩定化（T0816）

### Known Issues
- Windows：選「離開但保留 Terminal Server」時主程式 stdout / stderr 維持開啟到 Terminal Server 結束（server 繼承 std handle，需原生程式碼，暫不處理）
- Windows 本機關掉 claude hooks 的分頁仍無法判斷是否在等使用者回答（系統 ConPTY 丟掉 OSC 回覆）
- Claude 面板：權限 / 提問卡片顯示時輸入框隱藏，需先回答卡片

## [0.7.4-pre.4] — 2026-11-03

### Security
- Linux：分頁的 shell 不再繼承比它早開的分頁的 pty master 與 Electron 主行程 / Terminal Server 的描述元（之前分頁內的程式可不經權杖對前面的分頁送輸入或讀走輸出）。PTY 子程序經固定的 `/bin/bash -c` 包裝，exec shell 前關掉 fd ≥ 3；pid / argv / env / cwd 不變；沒有 bash 時不包裝並記 log；Windows / macOS 不變；唯一實作 `electron/pty-spawn-fd-guard.ts`（BUG-205 / T0806，D252）
- Linux：Electron 主行程與 headless bat-server 以 `child_process` 起的子程序（claude CLI、codex、git 與 hook 等）只保留 stdio（＋`CRASHDUMP_SIGNAL_FD`）：在 libuv 的 `process_wrap` / `spawn_sync` 入口安裝 guard，經固定 bash 包裝；找不到的命令不包裝（照舊 ENOENT），不認得的呼叫形狀 fail open；Terminal Server 的 `fork` 排除；唯一實作 `electron/child-process-fd-guard.ts`（BUG-206 / BUG-207 / T0807，D253）

### Fixed
- Linux：分頁留下背景程序時，選「離開＋結束 Terminal Server」後 `chrome_crashpad_handler` 不再留著（BUG-205）
- 測試呼叫 helper 時一律把 `BAT_USER_DATA` / `BAT_HELPER_LOG_DIR` 指到暫存目錄，不再寫進真實的 `bat-scripts.log`；新增 source guard `scripts/__tests__/helper-test-log-dir.test.mjs`（BUG-208 / T0808）

### Known Issues
- Linux：沒有 `/bin/bash` 與 `/usr/bin/bash` 的系統維持修正前的行為（記一行 debug log）
- Linux：選「離開但保留 Terminal Server」時，主程式 stdout / stderr 維持開啟到 Terminal Server 結束（PLAN-062）
- 遠端 headless bat-server 需重新啟動才會套用 child_process guard

## [0.7.4-pre.3] — 2026-11-03

### Added
- 語音輸入可用性事先檢查：所有平台在啟動 5 s 後以 `ELECTRON_RUN_AS_NODE` 短命子程序試載 whisper addon（主行程不載入；子程序 env 去掉 `BAT_*` / `CT_*` / 權杖類變數，逾時 15 s），結果三態 available / unavailable（`missing-library` / `glibc-too-old` / `load-failed`）/ unknown；`unavailable` 時麥克風按鈕停用並以 `title` 顯示原因與建議動作（Linux 缺庫 → `sudo apt install …`、glibc 太舊 → 需 2.38 以上），`useVoiceRecording.start()` 擋下所有錄音入口並顯示同一段原因，Settings › 語音輸入顯示可用性與「重新檢查」；unknown 維持原行為、正式載入結果優先；`linux-acceptance` 新增 V1（22.04 `unavailable(glibc-too-old)`、24.04 `available`）；唯一實作 `electron/voice-availability.ts` / `src/lib/voice-availability.ts`（T0802，D247）

### Changed
- `e2e/manual/nsis-reinstall-acceptance.ps1` 的 `-Version` 改必填、無預設值；沒帶或格式不是 `X.Y.Z` / `X.Y.Z-pre.N` 時在任何動作之前把用法寫到 stderr 並 exit 2（T0801，D247）

### Known Issues
- Linux：語音輸入需要 glibc 2.38 以上（Ubuntu 24.04 起），Ubuntu 22.04 等較舊發行版的麥克風按鈕會停用並說明原因；另需系統的 `libgomp1` / `libvulkan1`（BUG-203 WONTFIX，D246）
- 語音可用性檢查逾時（15 s）時視為未知、按鈕照常可按
- macOS 的語音可用性檢查尚未實機驗證

## [0.7.4-pre.2] — 2026-11-03

### Fixed
- Ubuntu 24.04 預設設定（AppArmor 限制 unprivileged user namespace）下直接執行 AppImage 會因 `chrome-sandbox` 不是 root setuid 而崩潰：`afterPack` 把 AppImage 的主程式換成 `/bin/sh` 啟動器（`scripts/appimage-sandbox-launcher.cjs`，Electron 改名 `BetterAgentTerminal.bin`），只在 userns 用不了＋`chrome-sandbox` 非 root setuid＋未帶 `--no-sandbox`＋非 `ELECTRON_RUN_AS_NODE` 時加 `--no-sandbox`，stderr 與 debug log 各記一行 `[sandbox]`；其他情況與 Windows / macOS 不變（BUG-202 / T0799，D244）
- Linux 打包版語音輸入無法載入（`whisper.node` 找不到同目錄的 `libwhisper.so.1`；上游 `@kutalia/whisper-node-addon` 1.1.0 的 RUNPATH 指向其 CI 建置目錄）：`afterPack` 以 `patchelf --set-rpath '$ORIGIN'` 改寫 whisper 共享物件並讀回檢查（`scripts/linux-whisper-runpath.cjs`），缺 patchelf 打包失敗；三個 Linux 打包 workflow 安裝 patchelf；`verify-packaged-native.js` 加 `whisper-runpath`（BUG-204 / T0800，D245）

### Added
- `linux-acceptance.yml`（`workflow_dispatch`，`version` 或 `build_run_id`）：在 ubuntu-22.04 / 24.04 對 AppImage 做靜態檢查與 Playwright 啟動驗收（L1 sandbox 開啟、L2 直接執行、L1b `--no-sandbox` 備援、W1 whisper 載入），不發布（T0797 / T0798 / T0799 / T0800，D242 / D243）

### Known Issues
- Linux：語音輸入需要 glibc 2.38 以上（Ubuntu 24.04 起），Ubuntu 22.04 等較舊發行版無法使用語音輸入（上游 whisper addon 的 `libggml-base.so` / `libggml-vulkan.so` 需 `GLIBC_2.38`）；另需系統的 `libgomp1` / `libvulkan1`（BUG-203 WONTFIX，D246）
- Ubuntu 24.04 自動關閉 sandbox 時安全性較低；可自行安裝 AppArmor profile 保留 sandbox（`docs/agent-guide/linux-appimage-sandbox.md`）

## [0.7.4-pre.1] — 2026-11-03

### Changed
- 版號線改走 `0.7.4-pre.N`（`0.7.3-pre.N` 到 pre.9 為止；D236）；產品行為無變更
- 真子程序（shell / git / hook）單元測試在整套負載下逾時：量測後替 `describe` 設明確 timeout（30 s，`worktree-status-after-close` 40 s＋`maintenance.auto=false`），註解記量測值；不改全域 `testTimeout`、不改產品（BUG-199 / T0793、BUG-200 / T0794）
- `terminal-blocked-state.test.ts` 的 T0790 / T0791「兩個真實 hook 程序」測試改由測試攔住先啟動程序的回報（`holdReport`）控制到達順序，不再依賴 300 ms 時間差；突變檢查仍能抓到 BUG-197 / 198（BUG-200 / T0794）
- `scripts/dev-deploy-headless.mjs` 的 `main(argv, { stagingRoot })` 可指定 staging 目錄（預設 `DEFAULT_STAGING_ROOT` 不變、無新 CLI 旗標 / env），測試各用 `mkdtemp`，兩套 `test:unit` 同時跑不再互相覆蓋（BUG-201 / T0795）

### Removed
- lean-ctx 外掛殘留 `.kiro/steering/lean-ctx.md`（D239）

## [0.7.3-pre.9] — 2026-11-02

### Fixed
- 晚到的 `stop` hook 回報結束了時間比它晚開始的新回合（Worker 分頁 `↻` 提早變回 `✓`）：`TerminalBlockedTracker` 記下目前回合 `user-prompt-submit` 中最晚的 hook 程序啟動時間 `at`，`stop` 的 `at` 較早 → 不結束回合，記 `[turn] … kept: … reported late`（`endTurnByStop`）；任一方沒有 `at` 行為不變；`bat-hook.mjs` 未改（BUG-198 / T0791 / D232）

### Known issues
- 同一回合的 `user-prompt-submit` 晚於它自己的 `stop` 到達時，回合多留到 60 s 逾時備援（`↻`，不計入批次關閉）
- 遠端 profile 視窗看不到「📨 待送 N」（保留照樣生效）；`blockedDetection: none` 的分頁照舊直接送出

## [0.7.3-pre.8] — 2026-11-02

### Fixed
- Worker 通知（`bat-notify --submit`、`--ask --submit`、預填）在塔台停在權限對話框 / AskUserQuestion / codex 審批時替使用者作答：主行程依 hook / osc blocked（`permission` / `question` / `elicitation` / `input`）整組保留文字＋Enter，離開 blocked 並安靜 1 s 後依序送出；每個塔台上限 8 筆（第 9 筆 `held-full` → bat-notify exit 1；`--ask` 先取消題目），保留不逾時，PTY 結束 / 重啟 / recovery 丟棄；縮圖「📨 待送 N」可逐筆 / 全部取消；helper exit code / stdout 不變；唯一實作 `electron/notify-hold.ts`，本機與 headless 共用（BUG-196 / T0787 / T0788 / D227 / D228，契約經 CT 確認 CT D543）
- helper 觸發的 submit Enter 帶 `{ auto: true }`：不算塔台的使用者輸入，不清 blocked、不取消用量限制等待（BUG-196 / T0788）
- 晚到的 hook 回報（`user-prompt-submit` / `stop` / `post-tool-batch` 等）清掉較晚發生的 blocked：`bat-hook.mjs` 送 hook 程序啟動時間 `at`（`process.hrtime`，跨程序單調），tracker 對較早發生的清除事件不清除；舊 hook 行為不變（BUG-197 / T0790 / D230）

### Known issues
- 遠端 profile 視窗看不到「📨 待送 N」（保留照樣生效）；`blockedDetection: none` 的分頁照舊直接送出
- 晚到的 `stop` 會讓新回合提早結束（`↻` → `✓`，BUG-198）

## [0.7.3-pre.7] — 2026-11-02

### Changed
- Electron 41.10.7 → 45.2.1（Chromium 156.0.8078.75、Node 24.22.1、ABI 150；原生模組皆 N-API 不需重建；T0784 / PLAN-053 / D223 / D224）
  - main 行程 clipboard 改 W3C 寫法（`clipboard.read()` / `write()` ＋ `ClipboardItem`；`readClipboardPng`、`readClipboardFilePaths` async，`electron/image-attachments.ts`、`electron/clipboard-file-paths.ts`），IPC channel 與回傳形狀不變；macOS Finder 檔案路徑改讀 `text/uri-list`
  - macOS 最低版本 13（Ventura）；Linux `app.setBadgeCount` 分支移除（Electron 44 移除 Unity）；`Notification` `failed` 事件寫 `[notification] failed to show:` 日誌
  - `allowScripts.electron` 移除（42 起 postinstall 不下載 binary，第一次 `require('electron')` / `install.js` 才下載）；mac 根 `postinstall` 先觸發下載再 `plutil`
  - e2e fixture：`firstWindow()` 後先等網址不是空白頁再 `waitForLoadState`（Electron 45 時序，`e2e/fixtures/electron-isolation.ts`）
- `safeStorage` 只用 async API（`isAsyncEncryptionAvailable` / `encryptStringAsync` / `decryptStringAsync`，`electron/remote/secrets.ts`；呼叫端 `remote-server.ts` / `headless-entry.ts`；舊密文相容、source guard；20 支 e2e 改 `decryptStringAsync`；T0785）
- CI：新增只打包、不發布的三平台 workflow `desktop-build.yml`（`workflow_dispatch`，不建 tag / release）；`macos-acceptance.yml` 可用 `build_run_id` 測其 dmg（T0783）

### Fixed
- 真 git / 真 bash 的單元測試在整套 `test:unit` 負載下逾時 5 s：snapshot git 程序 4 → 2，四檔真子程序 `describe` 設 30 s（`worktree-status-after-close`、`ct-worktree-status`、`ct-worktree`、`dev-deploy-headless`；BUG-195 / T0786）

### Known issues
- macOS 版沒有 Apple Developer ID 簽章，Electron 42 起不顯示系統通知（PLAN-060）

## [0.7.3-pre.6] — 2026-11-02

### Changed
- Electron 41.2.1 → 41.10.7（41 線最後一版；Chromium 146.0.7680.216、Node 24.18.0、ABI 145 不變；`package.json` `^41.10.7`，lock 只改 electron 與其相依；T0779 / PLAN-053 / D221）
- 相依套件鎖定檔重算 `peer` 旗標（100 項，套件版本不變；打包集合與 CI `npm ci` 不受影響；T0782 / D222）
- 移除沒有被引用的 git 圖譜 benchmark 原型 `src/components/git-poc/` 與 `vite.config.benchmark.ts`（T0780 / PLAN-029）
- 驗收：`v0.7.3-pre.5` 的 BUG-193 / 194 以安裝版自動化確認（T0777）；BUG-128 / 130 以 GitHub Actions macOS runner 對交付版 dmg 實測（`macos-acceptance.yml`，T0778 / D218）

## [0.7.3-pre.5] — 2026-11-02

### Fixed
- BAT 不在前景時，取回焦點的那次點擊切到別的分頁，原 active 分頁等待結束留下的淡化 ⚠️ 不再被當成「看過」清掉；回到前景後仍停在該分頁（或 Alt+Tab 切回）才清除（閘門 `createFocusRegainGate`，常數 `FOCUS_REGAIN_*`，`src/lib/terminal-attention.ts`、`src/stores/terminal-attention-store.ts`、`src/App.tsx`；BUG-193 / T0774 / D216）
- 自動開啟的 Dialog（Terminal Server recovery 後的「被中斷的分頁」、detached 視窗開設定等）開啟時焦點還在 xterm，第一次 Esc 送進 PTY 且沒關：`ModalOverlay` 開啟時焦點不在 Dialog 內就聚焦遮罩（`tabIndex={-1}`，`autoFocus` 子元素不搶），關閉時焦點回到開啟前的元素（`takeDialogFocus` / `restoreDialogFocus`，`src/components/common/modal-stack.ts`；BUG-194 / T0776 / D217）

### Changed
- 所有 Dialog 關閉後焦點回到開啟前的元素（原本落在 `<body>`）（T0776）
- 測試：`v0.7.3-pre.4` 待驗收項目以安裝版自動化驗收（PLAN-055 中斷分頁、BUG-188–192、detached 工作區與 Claude 面板 ⚠️，含真實模型 spec，`e2e/t0770-*`–`t0773-*`；T0770–T0773 / D215）；e2e 以 CDP `Emulation.setFocusEmulationEnabled(false)` 量真實視窗焦點（`e2e/helpers/real-focus.ts`，t0735 / t0757 / t0761；T0775）

## [0.7.3-pre.4] — 2026-11-01

### Added
- Terminal Server recovery 後列出被中斷的 agent 分頁：快照在 `blockedTracker.clearAll` 之前取、`claudeSessionId` 不再於 recovery 時丟棄（`claude-sessions.json` `interrupted` 項，只保留到 BAT 關閉）；對話框（`ModalOverlay`、Esc = 關閉不 resume）＋縮圖 ⏸＋ toast「N 個 agent 分頁已中斷」；claude 分頁與派工 Worker 一鍵 `--resume=<id>`（沿用 BAT MCP / hooks / `--name`，不附 prompt、不自動恢復）；codex 分頁「開啟 resume 選單」= 原啟動參數後接 `codex resume`（不帶 id、不用 `--last`）（`electron/interrupted-agents.ts`、`src/lib/claude-resume-args.ts`、`src/lib/codex-resume-args.ts`、`InterruptedAgentsDialog.tsx`；PLAN-055 / T0765 / T0766 / T0767 / D211）
- 已分離（detached）工作區有分頁等待使用者時，主視窗列表多一列「↗ 名稱（已分離）」＋ ⚠️，頁籤標題與收合窄列總數計入，點擊把 detached 視窗帶到前面並切到等最久的分頁；detached 視窗自己算等待彙總，經本機 IPC `workspace:detached-waiting` 回報父視窗（T0761 / D212）
- Claude Agent 面板等待權限 / AskUserQuestion 時，縮圖與工作區列顯示 ⚠️、回答 / 拒絕 / 停止後清除、沒在看時結束留淡化（面板等待以獨立來源存進 attention store 與主行程推送合併；T0762）

### Fixed
- 等待中的分頁收到滑鼠左鍵按下即清除 hook 記的 `blocked`（`permission` / `question` / `elicitation`），與鍵盤一致；不算使用者輸入（`--close-worker` 取消規則不變）、不清 codex `input`（`hasMouseButtonPress`、`TerminalBlockedTracker.clearForMousePress`；BUG-188 / T0757 / D209）
- Windows 上 PATH 第一個 codex 是 npm shim（`codex.cmd` / `.ps1` / `.bat`）時，讀 shim 追到原生 `codex.exe` 再 `execFile` 探測版本：手動 codex 分頁的 `--no-daemon` 與派工 codex 的 OSC 狀態恢復正常（`resolveNpmCodexShim`，`electron/codex-osc-version.ts`；BUG-189 / T0758）
- Claude 面板背景 Agent（`run_in_background`）執行中留在 active task bar，結束時移除並標示 `[completed]` / `[failed]` / `[stopped …]`；`task_started` 改以 task_id 為 key，task bar「停止」送對 id（BUG-190 / T0759）
- 設 `CLAUDE_CODE_PLUGIN_CACHE_DIR` 時 plugins 清單與 CT plugin 偵測改從該目錄讀，與 claude CLI 一致（`resolveClaudePluginsDir`，`electron/claude-config-dir.ts`；BUG-191 / T0760）
- Claude 面板背景子代理執行中、主回合已 result 時送出新訊息，改以 `Query.streamInput()` 注入同一個 query（不中止子代理）；送不進去時排隊並在訊息下顯示「等背景子代理結束後送出」＋取消；宣告 `perTaskStopAffordance`（Esc 只停回合）（BUG-192 / T0768 / T0769 / D214）

### Changed
- 測試：遠端 ⚠️ / `?` 自動化驗收（SSH 用 WSL 內臨時 sshd、Docker、真正網路中斷、遠端 Worker，`e2e/t0763-remote-waiting-acceptance.spec.ts`，T0763）；auto mode classifier 真實模型研究 spec（預設 skip，T0764）

## [0.7.3-pre.3] — 2026-11-01

### Added
- 遠端 bat-server（headless）啟動時以登入 shell 取得 PATH：`<shell> -l -i -c` 加隨機標記讀取、`spawn` detached 並在 3000 ms 逾時以 SIGKILL 結束整個程序群組，合併進 `process.env.PATH`（登入 PATH 在前、去重）；任何失敗保留原 PATH、照常啟動。Claude Agent 面板的工具 / MCP、system claude、codex 在遠端找得到 `~/.local/bin`、nvm、Homebrew。預設開，`<dataDir>/settings.json` `headlessLoginShellPath: false` 或遠端視窗「設定 › 進階 › BAT 伺服器 PATH」關閉（`applyHeadlessLoginShellPath`，`electron/remote/headless-login-path.ts`，`scripts/bat-server.mjs`；PLAN-057 / T0754 / T0755 / D206 / D207）

### Fixed
- 遠端工具「安裝 / 更新 Node.js」：Linux 上安裝前檢查 `libatomic.so.1`（Node.js 25 起的官方 Linux binary 需要），缺少且可提權時先以 apt `libatomic1` / dnf、yum `libatomic` 補裝並列進「先執行」；不可提權或沒有對應套件管理器時照常安裝並提示管理員指令；安裝 / 更新最後驗證 `node --version`，無法執行時面板顯示原因與修正指令（`src/lib/remote-tools/recipes.ts`、`install-runner.ts`；BUG-187 / T0756 / D208）

### Changed
- 文件：遠端 server PATH 改為預設取自登入 shell（`docs/agent-guide/remote-security.md`、`docs/remote-dev-overview.md`、`docs/agent-guide/headless-login-shell-path.md`；T0755 / T0756）

## [0.7.3-pre.2] — 2026-11-01

### Fixed
- 「最小化到系統匣」藏起來的設定檔視窗，在「配置」按「開啟」改為 `show()` + `focus()` 叫回，叫回時不再跳「此配置已在另一個視窗中開啟」；真的無法顯示時改提示從系統匣開啟；second-instance 的 `--profile=` 路徑一併修正（`bringWindowToFront` / `profileOpenNotice`，`src/lib/profile-window-front.ts`；BUG-183 / T0750）
- 刪除設定檔（`profile:delete`）時一併關閉它的視窗並刪除 registry entry、重建系統匣選單；若那是全部的存活視窗，先開 Default 設定檔（`closeWindowsOfDeletedProfile` / `planDeletedProfileWindows`；BUG-184 / T0750）
- 遠端工具偵測：工具在 PATH 上卻無法執行時，探測另記 `--version` 的 exit code 與缺少的共用程式庫檔名（白名單，不回傳 stderr 原文），面板說明原因；登入檢視找得到、伺服器程序找不到的工具改標「伺服器程序：不可見（終端分頁找得到）」並改寫 tooltip；git / gh 的伺服器判斷比照實際的 resolver 位置（`electron/remote-tools/probe-script.ts`、`parse.ts`；BUG-186 / T0753）

### Changed
- 系統匣選單的視窗標籤重複時，第二個起依序加 ` (2)`、` (3)`（`trayWindowLabels`，`src/lib/tray-window-labels.ts`；T0752 / D205）
- e2e `t0512-profile-panel-layout` 補設定精靈 T0554 升級 / 還原步驟的 stub（`wsl-systemd:snapshot-unit` 等；BUG-185 / T0751）

## [0.7.3-pre.1] — 2026-11-01

### Fixed
- 遠端 bat-server 重啟、視窗重新連上後，工作區的等待提示 ⚠️ 不再一直殘留：renderer 在遠端「未連線 → 已連線」時以新的唯讀 proxied channel `terminal:attention-snapshot` 依伺服器現況對帳，PTY 已不存在比照 PTY 結束（沒在看留淡化、不計入總數），PTY 仍在則以伺服器狀態取代；舊 bat-server 沒有此 channel 時維持原狀（`createReconnectAttentionReconciler` / `reconcileTerminalAttention`，`src/stores/terminal-attention-store.ts`；`registerAttentionSnapshotHandler`，`electron/terminal-attention.ts`；BUG-182 / T0749）

### Changed
- 驗收用 e2e 補強（不改產品行為）：真實模型 spec 比對 Cache History 與 CLI 累計值（T0746）、真實模型工作區等待提示 spec（預設略過，`BAT_E2E_REAL_MODEL=1` 才執行；T0747）、WSL 遠端工作區等待提示 spec（測試專用 headless server，不動使用者的 WSL bat-server；T0748）、NSIS 重裝驗收腳本的 helper 日誌改寫到報告目錄（T0745）
- 預覽版改走 `0.7.3-pre.N` 版號線（D204）

## [0.7.2-pre.9] — 2026-11-01

### Fixed
- 從「+」連續開分頁時，前一個（已被切走的）分頁不再被 resize 成 9x5：容器沒有版面尺寸時不 fit、不送 `pty:resize`、不動去重，initial resize 到期時再檢查分頁是否仍 active（`canFitTerminalContainer`，`src/lib/terminal-fit-guard.ts`；BUG-180 / T0741）
- Claude Agent 面板 Cache History：CLI 回傳的 `modelUsage` / `total_cost_usd` 是 session 累計值，R 列改為依 model 的本回合差值、合計改為最後累計值，resume 後第一個回合標示 `R*`（含先前累計）；狀態列 session 花費與 `cache:` 數字定義不變（`turnModelUsage` / `applyStatusToCacheHistory`，`src/lib/cache-history.ts`；BUG-181 / T0744）

### Changed
- 驗收用 e2e 補強（不改產品行為）：真的 Claude CLI / Codex CLI 搭配本機假模型驗證工作區等待提示（T0736）、`bat-scripts.log` 輪替與 Claude 面板介面路徑（T0737）、早期修正的回歸與新增 spec（T0738 / T0742）、真實模型小額驗收 spec（預設略過，`BAT_E2E_REAL_MODEL=1` 才執行；T0739）、以 WSL Docker 驗證 Docker 精靈與遠端（`BAT_E2E_T0743_DOCKER=1`；T0743）、Windows NSIS 重裝驗收腳本 `e2e/manual/nsis-reinstall-acceptance.ps1`（T0740）

## [0.7.2-pre.8] — 2026-11-01

### Added
- 「等待你回應」⚠️ 擴及所有 agent 分頁（Claude CLI、Codex CLI、塔台、Worker），並顯示在工作區列表（狀態點左側，≥ 2 附數字；滑過列出分頁與原因，點擊跳到等最久的分頁）、側欄「工作區」頁籤標題與收合窄列（總數）；判斷與彙總集中在 `src/lib/terminal-attention.ts`（`waitingForUser` / `waitingSummary`），主行程不變（T0735 / D200 / D202）
- 錯過的等待提示改為灰色 ⚠️ 保留，直到該分頁成為 active 且視窗有焦點才清除；只存在 renderer 記憶體（T0735 / D203）

### Changed
- Worker 分頁的 `?` / `✓` / `↻` 與批次關閉計數不變；`?`（等塔台）不觸發工作區提示。分離（detached）視窗的工作區暫不涵蓋（D201）

## [0.7.2-pre.7] — 2026-11-01

### Fixed
- Claude Agent 面板查模型清單時不再開始一個 turn：prompt 改為不送訊息的 AsyncIterable，0 個模型請求、不再在 `~/.claude/projects/<磁碟根>` 留下空白 session 檔（BUG-177 / T0729）
- Claude Agent 面板讀 session 歷史、session 清單與 plugins 時優先使用 `CLAUDE_CONFIG_DIR`（未設才 `~/.claude`），解析集中在 `electron/claude-config-dir.ts`；未設該變數時行為不變（BUG-178 / T0730）
- `bat-scripts.log` 啟動時輪替：本機主行程與 headless bat-server 啟動時檔案 > 10 MiB 改名為 `bat-scripts-<時間戳>.log`、保留最近 3 份，改名失敗略過、下次再試；helper 寫入規則不變（BUG-179 / T0732 / D198）

### Changed
- 新增以本機假 Anthropic API 驅動 Claude Agent 面板的 e2e（工作清單、resume、權限詢問、子代理、V2 遷移、`CLAUDE_CONFIG_DIR`、模型清單不送請求），以及終端 `file:///` / OSC 8 連結與 codex 0.166 Worker `✓ → ↻ → ✓` 的 e2e；不連線、不耗 token（T0727 / T0728）
- docs 新增「Claude 面板額外的模型請求」：prompt suggestion 與子代理進度摘要的用途、成本與關閉方式（T0733 / T0734 / D199 / D200）

## [0.7.2-pre.6] — 2026-11-01

### Added
- Claude Agent 面板的工作清單（T0725 / D195）：依 `TaskCreate` / `TaskUpdate` / `TaskList` 累積成清單，畫在每段連續工作清單卡片的最後一張，附「已完成 n/m」；接續對話、重開 BAT、封存舊訊息後都會重建。工作清單工具不會被當成子代理（不進 active tasks bar）
- Claude Agent 面板替 Claude 5 模型開啟工作清單工具（`CLAUDE_CODE_ENABLE_TODO_TOOLS=1`，T0725 / D195）；只影響面板、不影響 Claude CLI 分頁，環境已設 `CLAUDE_CODE_ENABLE_TODO_TOOLS` / `CLAUDE_CODE_ENABLE_TASKS` 時以使用者的值為準

### Changed
- 「Claude Agent V1」改名為「Claude Agent」（worktree 版為「Claude Agent (Worktree)」），V2 下架後不再需要版本號（T0722 / D194）。舊分頁的預設標題（`Claude Agent V1`、`Claude Agent V2`、`Claude Agent V1 (Worktree)`）開啟時自動改成新名稱，自己改過的標題不動；網站「+」選單截圖同步更新（T0723）
- Windows 安裝檔關閉 NSIS 差分打包，內層改為整包壓縮（64 MiB 字典），exe 約 333 → 293 MiB（T0726 / D196）；BAT 不使用 electron-updater，不再產生的 `.blockmap` 本來就不上傳。安裝檔大小上限改為每平台 ≤ 384 MiB、可攜 zip ≤ 512 MiB（D196，取代 D146 的數值）
- Claude Agent 面板的 SDK 選項改用 SDK 0.3 的 `Options` 型別，SDK 升版時選項改名會在 typecheck 抓到（T0724）

### Fixed
- 確認 Claude CLI 2.1.316 的單行 `Usage limit has reset · Press enter to continue` 會留在對話紀錄裡，刻意不以它觸發自動送 Enter，補上測試與說明；行為與上一版相同（T0721 / T0724）

## [0.7.2-pre.5] — 2026-11-01

### Removed
- 「Claude Agent V2」（`claude-code-v2`）分頁類型下架（D123，T0718）：它使用的 Claude Agent SDK V2 session API 在 SDK 0.3 已移除。「+」選單不再有 Claude Agent V2，Claude Agent 分頁的「升級至 V2 / 降級至 V1」按鈕一併移除
- 既有的 Claude Agent V2 分頁、工作區 / Settings 的預設 Agent、以它為對象的自訂啟動參數，開啟時自動改成 Claude Agent（V1）：分頁不會消失，會嘗試接續原本的對話（接不上時顯示提示並從新對話開始）；預設標題「Claude Agent V2」改成「Claude Agent V1」，自己改過的標題不動；Claude Agent 已有自己的自訂參數時以它為準。塔台派工 `--agent claude-code-v2` 照舊啟動 Claude CLI Worker

### Changed
- 內嵌 Claude Agent SDK 升到 0.3.316（原 0.2.113，T0718 / D191）；`@anthropic-ai/sdk` 隨 peer 依賴升到 1.3.0。新版 SDK 的 Claude 面板以一般工具卡片顯示 `TaskCreate` / `TaskUpdate` 等工作清單工具；設定檔裡的 MCP server 改在背景連線
- 內嵌 `@anthropic-ai/claude-code` 升到 2.1.316（原 2.1.306）、`@openai/codex-sdk` / `@openai/codex` 升到 0.166.0（原 0.163.0）（T0717 / D191）；模型清單、effort、計價、update guard、BAT MCP / hooks / `--name` / `--no-daemon` 等整合點核對皆無變動

### Fixed
- codex 0.166 起回合結束送 OSC 7501 `state=done`、失敗送 `state=error`（保持到使用者按鍵），BAT 原本忽略未知狀態，回合結束後仍回 `working`、`↻` 回不到 `✓`、`terminal:wait` 等不到 idle；`parseCodexOscPayload` 把 `done` / `error` 對應 `idle`，對外狀態值不變（T0717 / D192）。與內嵌版本無關，系統 codex 升到 0.166 即會發生
- Claude CLI 2.1.312 起的限額訊息：`You've hit your 5-hour limit`（原 `session limit`）與 `Usage limit reset · Continuing automatically`（大寫 C）原本認不得，`src/lib/usage-limit.ts` 補上，舊句型保留（T0717 / D192）

### Known issues
- Claude CLI 2.1.316 新增的單行 `Usage limit has reset · Press enter to continue` 不觸發 `claude-stale`（BAT 認兩行寫法）；Claude 面板的 Task tools 清單 UI 尚未製作；SDK 0.3 可能以 Bash `find` / `grep` 取代 Grep / Glob 卡片，未實機確認

## [0.7.2-pre.4] — 2026-11-01

### Changed
- `bat-notify.mjs --ask --no-pty-write` 列為正式契約（T0715 / T0716，D190，BMad-Guide HANDOVER）：只呼叫 `question:ask` → `terminal:notify`，`terminal:notify` 只發 `terminal:notified`（toast、徽章、Worker 分頁標記），不寫 PTY、不切換分頁或焦點、不觸發 agent 回合；`notified: yes` 不代表有視窗顯示。寫進 CLAUDE.md「Worker 問塔台」節、`docs/agent-guide/tower-questions.md`、`remote-tower-notify.md` 與 `--help`，並加守門測試（helper channel 序列、handler 不碰 PtyManager）。CT v5.15.0 一批多題時前 N-1 題用它、最後一題 `--submit`，塔台只被叫醒一次
- `--ask` 失敗時 stderr 依失敗步驟說明（keypress 階段：預填已寫入、Enter 沒送出），並在 `ask: NOTIFY_FAILED` 前新增一行 `ask: NOTIFY_STEP <notify|pty-write|keypress>`；既有輸出行與 exit code 不變（T0716）

### Fixed
- `--ask` 下 `terminal:notify` 回 `false`（handler 拒收 payload）原本被當成功；改為取消題目、exit 1（T0716；一般 notify 維持現況）

## [0.7.2-pre.3] — 2026-10-30

### Fixed
- 終端縮圖預覽（BUG-175，T0714）：全螢幕介面在 macOS / Linux PTY 以游標定位重繪、不送 `
` 時，預覽停在啟動畫面並露出 `>0q>4m`。預覽層依游標換列分行（換列後第 2 欄以後、少於 8 字的原地更新丟掉；`CSI 2 J`、alt screen 切換重新開始），`stripAnsi` 改認 ECMA-48 完整 CSI 語法；T0667 的上限與 150 ms flush 不變。Windows ConPTY 以 `CSI row;1 H` 跳過空白列時，原本黏成一行的兩列改為兩行。唯一實作 `src/lib/thumbnail-preview.ts`

### Known issues
- 預覽是最近寫出的列，不一定是畫面最下面幾列；跳脫序列被切在兩次 flush 之間時後半段仍可能變成文字；尚未在 macOS 實機確認

## [0.7.2-pre.2] — 2026-10-30

### Fixed
- 終端 `file:///` 連結（BUG-174，GitHub #20，T0713）：範圍改以格子欄位計算（全形字不再讓底線與可點範圍變短、網址前的全形字不再讓起點偏移）；串接 `isWrapped` 續行（上下各 ≤ 20 列），跨行路徑整段是同一個連結；OSC 8 超連結設定 `linkHandler`，只開 `http` / `https` / `file`，其他 scheme 不開並只記 scheme 與長度，滑過時顯示實際目標。唯一實作 `src/lib/terminal-file-links.ts`；`WebLinksAddon` 的 http(s) 連結經測試本來就正確，未改

### Known issues
- 跨行的 OSC 8 連結底線只畫在滑鼠所在列（xterm.js 行為）；遠端視窗的 `file:///` 仍以本機開啟；只有自動測試涵蓋，尚未實機點擊確認

## [0.7.2-pre.1] — 2026-10-30

### Added
- CT 以 plugin（`ct@control-tower`，CT 5.14.0 起）安裝時，Codex Worker 的派工字串依安裝方式決定：分頁 `CODEX_HOME` 下有手動安裝（`skills/<skill>` 或 `~/.agents/skills/<skill>`）→ `$ct-exec`；只有啟用中的 `ct@*` plugin → `$ct:ct-exec`；判斷不了 → `$ct-exec`。唯一實作 `electron/ct-install-detect.ts`，helper 派工與面板一鍵派工（新 proxied channel `terminal:control-tower-prompt`，遠端在回答主機判斷）共用；Claude 字串不變（T0710，BMad-Guide HANDOVER）
- 指揮塔總覽「預設」層找得到 plugin 安裝的 `tower-config.md`；Claude CLI 面板 skill 清單與 `*` 補全列出 `ct@*` plugin 的 skill（與手動同名只列一次）（T0710）
- 指揮塔總覽：Claude / Codex 同時以 zip 與 plugin 安裝 CT 時，提示 `/ct-exec`、`$ct-exec` 使用 zip 那份，版號不同時以警示顯示（`ct:read-config-sources` 選填欄位 `installs`）（T0711）

### Fixed
- 面板一鍵派工給 Codex 的命令 `codex "$ct-exec T####"` 在 pwsh / bash 把 `$ct` 展開成變數；改由主機依分頁 shell 加引號（T0710）

### Changed
- `bat-notify.mjs --help` 補充 `--source` 要和派工 `--workorder` 用同一個 ID
- 單元測試在 Node 25+ 不再讀到 Node 內建的 `localStorage`（`vitest.setup.ts` 改指 jsdom storage；不用 `--no-webstorage`，Node 24 不認得）（T0712）

### Known issues
- Claude 的 plugin 安裝只有自動測試涵蓋；遠端需升級 BAT 伺服器才會依安裝方式判斷；Linux 版本未實機驗證

## [0.7.1-pre.9] — 2026-10-29

### Fixed
- 指揮塔讀不到 CT 檔案（含超過 512 KiB 的 `File too large`）時，臭蟲／待辦／決策三頁不再靜默顯示空清單、工單不再從清單消失：讀取失敗與檔案不存在分開判斷（`readCtFile`），臭蟲、待辦、決策、Epics、Sprint 顯示「無法讀取 <檔名>」（i18n，檔案太大時附 KB 數與上限），讀取失敗的工單以 `UNKNOWN`（no status）列出，封存 BUG／PLAN 讀取失敗列在錯誤訊息；檔案不存在時維持空清單。`fs:readFile` 上限不變（BUG-172，T0708）
- 索引文字與 PLAN 檔補優先級時，`critical` 一律算 High（`extractPriority` / `extractSeverity`），與 frontmatter 路徑一致（BUG-173，T0709）

### Known issues
- 兩項修正只有自動測試涵蓋；Linux 版本未實機驗證

## [0.7.1-pre.8] — 2026-10-25

### Fixed
- 系統時鐘往前跳（Windows NTP 校時、睡眠喚醒）時，Terminal Server 被誤判死亡、所有分頁的 agent 被結束並顯示 `[Process exited with code 1]`（BUG-171）。heartbeat 改用單調時鐘、連續 3 次遲到且 server 程序或 IPC 已不在才 recovery；recovery 以 server generation 丟棄舊 server 的訊息、先結束舊 server 程序樹再 re-fork、孤兒 PTY 先殺程序樹（T0703 研究、T0704）
- Terminal Server 不再把自己的 `BAT_IDLE_TIMEOUT_MS` / `BAT_SCROLL_BUFFER_LINES` 帶進每個 PTY 的 env（`buildServerPtyEnv`，T0705）
- ubuntu CI 上 2 項測試失敗（shell 回顯被當成輸出、真 shell 測試逾時），只改測試（T0707）

### Changed
- Terminal Server recovery toast 與 BAT 重開時的 Recovery 提示改走 i18n（en / zh-TW / zh-CN；zh-TW 文字不變）（T0705 / T0706）

### Known issues
- Terminal Server 真的停止時仍只重建 shell，分頁內的 agent 不會自動接回（PLAN-055）；macOS / Linux 只有自動測試涵蓋

## [0.7.1-pre.7] — 2026-10-25

### Added
- 指揮塔「總覽」改為依序顯示塔台狀態、Control Tower 設定、Sprint（只在有 `sprint-status.yaml` 時）。塔台狀態：最後更新（`_tower-state.md` frontmatter 摘要，沒有時取「最後更新」行）、進行中工單（`workOrderPhase`）、下一個編號與待辦（只讀摘要契約 v1：`schema_kind: tower-state`、`summary_version` 整數 ≥ 1，不切 Markdown 章節）。設定：預設（已安裝 CT `tower-config.md` § 可用選項）→ global（`~/.claude/control-tower-data/config.yaml`，舊路徑備援）→ project（`_tower-config.yaml`）三層鍵的聯集、生效值與來源；global / 預設兩層經新的唯讀 proxied channel `ct:read-config-sources`（`electron/handlers/ct-config.ts`，main 與 headless 共用，路徑固定在回答主機的家目錄）。`_ct-workorders/` 內的來源跟既有 `fs.watch` 自動重讀，外部兩層在總覽變成可見與按 ↻ 時重讀（D184，T0701）

### Fixed
- 沒有狀態欄位的工單檔（報告、筆記）不再被 legacy parser 預設為 `PENDING`：新狀態 `UNKNOWN`（`no status`），另列計數；同編號時有狀態的檔優先，報告不再蓋掉工單（T0701）
- legacy parser 讀得到引用區塊形式的狀態（`> 狀態:✅ DONE`，半形 / 全形冒號、可選 emoji）；新增 `PAUSED`（open，`⏸ Paused`，可補救結案）；frontmatter `status: TODO` 視同 `PENDING`（D185，T0702）

### Changed
- 專案網站與 README：Control Tower 已公開（MIT），「去哪取得」連到 CT Portal 安裝頁（安裝頁網址由 `CT_PORTAL_URL` 組出，只寫一處）；網站導覽列、側欄與 Control Tower 相關頁面連到 CT Portal；CaseCard 結果欄可換行（D182 / D183，T0699 / T0700）

### Known issues
- 總覽的下一個編號與待辦需 CT `>= v6.0.0-pre.1`（預覽版）寫入 `_tower-state.md` 摘要；較舊的 CT 只顯示最後更新與進行中工單
- 遠端視窗讀遠端主機的 CT global / 預設設定需把遠端 bat-server 升級到本版；未升級時標示無法讀取。遠端總覽與 bmad 專案 Sprint 區塊未實機確認
- Linux 版本未實機驗證

## [0.7.1-pre.6] — 2026-10-22

### Added
- Worker 回報後又開始新回合時，分頁標籤顯示 `↻`（`resumed`），不列入「批次關閉已回報的 Worker」，回合結束回到 `✓`。主行程以 `TerminalBlockedTracker` 記回合（claude `UserPromptSubmit` / `Stop` hook、codex OSC 7501 `working` / `idle` / `clear`，60 s 無輸出備援），經 `terminal:attention-changed` 的 `busy` 推送；批次關閉確認框標出 5 秒內仍在輸出的分頁。helper、MCP、查詢 channel 與 `--close-worker` 不變（D180，T0694）

### Fixed
- **Codex 分頁在 alt screen 捲動不夠順**：xterm.js 5.5 在滑鼠追蹤模式下每個 wheel 事件最多送 1 個回報。`agentPreset === 'codex-cli'` + alt buffer + `vt200` / `drag` / `any` 追蹤 + SGR 時，`attachCustomWheelEventHandler` 依累積行數送多個 SGR 滾輪回報（每事件上限 8，反向丟餘量），回報與 xterm 逐位元相同、經 `terminal.input(report, true)` 送出；其他情況交回 xterm。helper 派工的 codex Worker 分頁不涵蓋（BUG-165，T0698）
- 安裝版 helper 的 `--version` 與 BAT MCP `serverInfo.version` 顯示 `0.0.0`：electron-builder `afterPack`（`scripts/version-manifest.cjs`）寫只含 `name` / `version` 的 `<resources>/package.json`，server bundle 共用同一函式；`verify-packaged-native.js` 新增 `helper-version` 檢查（BUG-169，T0691）
- `Usage limit reset · continuing automatically`（claude CLI 2.1.300+ 自動繼續觸發時的提示）歸為 `claude-cli-resumed`，分頁不再殘留「CLI 將於 … 自動繼續」徽章；claude 路徑不新增 PTY 寫入（T0692）

### Changed
- 內嵌 Codex 0.160.0 → 0.163.0（`@openai/codex-sdk` `^0.163.0`、`@openai/codex` 與 6 個平台子套件；lock 只動 codex 系列）。原生 binary 目錄結構、SDK API、BAT 整合點（`-c mcp_servers.bat.*` / `env_vars`、`--no-daemon`、`config_exclusion`、`check_for_update_on_startup`、OSC 7501）與 `usage-limit.ts` 句型皆無變動；mac / Linux 平台包不再附帶 zsh（BAT 未使用）（T0697）

## [0.7.1-pre.5] — 2026-10-21

### Fixed
- **SSH 精靈啟動遠端 bat-server 失敗時，錯誤字首與 `errorCode` 不一致**：stage 2（`systemctl --user enable` + `restart` / `launchctl load -w`）被判為 `start-failed` 時，`error` 仍以 `enable-failed:` 開頭。改為先判斷 `isStartIssue` 再組字串，`error` 與 `[ssh-start-server]` 日誌的字首都跟 `errorCode` 一致；分類 regex 不變。另補 `sshUser` 含 `@` 的拒絕測試（`startServerOnRemote` 與 teardown 都在任何 ssh exec 之前被拒）（T0688）

### Changed
- 內嵌 Claude CLI 2.1.300 → 2.1.306（`@anthropic-ai/claude-code` `^2.1.306` 與 8 個平台子套件；lock 只動 claude-code 系列）。模型清單、計價、effort、`HEALTHY_MIN`、update guard、BAT 整合點（`--mcp-config=` / `--settings=` hooks / `--name` / `disableAllHooks`）與 `usage-limit.ts` 句型皆無變動（T0690）
- 安裝檔的 `resources/scripts` 只收 6 個執行期 helper：`build.extraResources` 的 filter 由 `*.mjs` 改為逐一列出檔名，與 `scripts/build-server-bundle.mjs` 的 `serverBundleHelperScripts` 同一組。`verify-helper-bundle.js` 擋萬用字元、兩組不一致與 import 未封閉；`verify-packaged-native.js` 新增 `helper-scripts` 檢查打包產物（缺少或多出都失敗）（T0689）
- CI：`pre-release.yml` / `release.yml` 新增 Test gate，`tests` job 呼叫可重用的 `tests.yml`（`test:unit` → `test:legacy`）並列在 `build.needs`，失敗即不 build、不發版（BUG-168，T0686）。`tests/` 底下未被執行的舊測試修正後收進 vitest，或由新的 `npm run test:legacy` 執行；刪除 5 個指向不存在檔案的 npm script（BUG-167 / BUG-168，T0678–T0685）
- `electron/wsl-detect.ts` 檢查 WSL 安裝用的 Windows tarball 路徑改用 `path.win32.isAbsolute`（Windows 上行為不變，D178）；`electron/wsl-systemd.ts` 解析使用者失敗時的錯誤訊息改用 `describeError`（T0684 / T0685）
- 文件：BAT MCP 權限政策——日後若新增寫入型 tool，不得開放給 workflow 子 agent（PLAN-054 B4，T0687）
- 專案網站：新增「把腦力留給判斷」頁 `/why`，首頁故事章節加上交給工具的說明（T0674）
- repo 內工單與文件去識別化（D176，T0676 / T0677）

### Known issues
- 安裝版的 helper `--version` 與 BAT MCP `serverInfo.version` 顯示 `0.0.0`：helper 讀 `<scripts>/../package.json`，安裝目錄的 `resources/` 沒有這個檔；既有行為，只影響顯示（BUG-169）
- Agent 面板未以新版內嵌 CLI 實機對話；Claude Code 2.1.302 起 SDK 預設以 fork 方式執行 subagent
- 滑鼠追蹤自動重設未經 macOS 實機驗證（BUG-166）
- Codex 分頁觸控板快速捲動（BUG-165；暫解 `~/.codex/config.toml` `[tui] mouse_scroll_speed = 3`）
- 遠端視窗需重跑設定精靈把遠端 server 升級到本版
- Linux 版本未實機驗證

## [0.7.1-pre.4] — 2026-10-19

### Fixed
- **TUI 被訊號結束 / 崩潰後滑鼠追蹤殘留，SGR 滑鼠回報被 shell 當文字插入命令列**（`35;52;69M…`）：codex 0.163 以 `/quit`、Ctrl+C / D / Z 離開會還原，但收到 SIGINT / SIGTERM / SIGHUP / SIGKILL 時不送 DECRST，xterm 停在 `mouseTrackingMode=any` + alt screen。新增 `MouseReportEchoDetector`（`src/lib/mouse-tracking-reset.ts`）：BAT 送出的 SGR 回報本體在 500 ms 內出現在 PTY 輸出（去掉 CSI / OSC 與控制字元後比對）即在**本機 xterm** 寫入 `?1000/1002/1003/1006/1015/1016l`（不寫 PTY）、清除選取保留，日誌 `[mouse-tracking] reset: reports echoed as text`。Unix PTY（macOS / Linux / WSL / SSH / Docker）會發生，Windows 原生 ConPTY 不會（BUG-166，T0671 / T0672）

### Added
- 終端右鍵選單（追蹤中 Shift + 右鍵）新增「重設滑鼠模式」（同上本機 DECRST，日誌 `reset: manual`）；alt buffer 時另有「離開替代畫面（alt screen）」（本機 `?1049l`）；三語系 `terminal.resetMouseMode` / `terminal.exitAltScreen`（BUG-166，T0672）
- e2e `e2e/t0672-mouse-tracking-reset.spec.ts`；`e2e/t0571-shift-right-click-copy.spec.ts` 的選單清單斷言加入新選項（D174）

### Known issues
- 滑鼠追蹤自動重設未經 macOS 實機驗證；命中前的前幾筆殘骸仍會進命令列；1004 / 2004 殘留未處理
- Codex 分頁觸控板快速捲動受 xterm 追蹤模式「每個 wheel 事件最多 1 個回報」限制（BUG-165，T0670；暫解 `~/.codex/config.toml` `[tui] mouse_scroll_speed = 3`）
- macOS 停用 Graphite 後是否不再 GPU 崩潰待實機確認；根本修正需 Electron 42+（PLAN-053）
- 遠端視窗需重跑設定精靈把遠端 server 升級到本版
- Linux 版本未實機驗證

## [0.7.1-pre.3] — 2026-10-19

### Fixed
- **macOS 長時間使用的分頁打字延遲、Renderer 約一顆核心**：縮圖預覽 `scheduleBatchedPreviewUpdate` 只在遇到 `\n` 時截短。alt screen 程式（Codex）在 Linux / macOS PTY 的輸出幾乎沒有 `\n`，預覽字串因此無上限累積（使用者量到 71 萬到 105 萬字元），每 150 ms 就要 regex 清理加單行 layout 一次。改為輸入端只保留尾端 16 Ki、輸出端每行 256 字元 × 8 行（≤ 2055 字元），Claude `onStream` / `onMessage` 同一上限；純邏輯抽到 `src/lib/thumbnail-preview.ts`（BUG-136，T0666 / T0667）
- **macOS GPU 程序在建立 / 切換分頁時 CHECK 崩潰**：Chromium 146 `graphite_shared_context.cc:291` 遇到 Skia Graphite `kOutOfOrderRecording` 會直接中止（Chromium 147 起才改為 context lost）。macOS 預設加 `--disable-skia-graphite`，env `BAT_SKIA_GRAPHITE=1` 可恢復（`decideSkiaGraphite`，`electron/gpu-status-log.ts`）；啟動記 `[gpu] skia graphite:` 一行（BUG-164，T0668 / T0669）
- **GPU 程序崩潰後可見終端空白 / 殘影**：main 在 GPU `child-process-gone` 時廣播 `system:gpu-process-gone`；可見的終端在圖層 canvas `contextrestored`（或確認 context 已恢復）後 `clearTextureAtlas()` + `refresh()`，同一序號只重建一次、間隔 ≥ 1 s；isActive effect（Win11 修正）不變（BUG-164，T0669）

### Changed
- 專案網站：install / compatibility / releases 頁的 description、404 中文 description、更版紀錄頁標題；故事插圖改用實際工單目錄名 `_ct-workorders/`（D173）、SSH 頁說明範例主機名稱（T0665）
- 新增 opt-in e2e：`e2e/v071-pre2-acceptance.spec.ts`、`e2e/v071-pre2-blocked-acceptance.spec.ts`（`BAT_E2E_V071PRE2=1`）（T0663 / T0664）

### Known issues
- 兩項 macOS 修正未經 macOS 實機驗證（打字延遲、停用 Graphite 後是否不再崩潰）
- GPU 崩潰的根本修正需 Electron 42+（PLAN-053）
- 遠端視窗需重跑設定精靈把遠端 server 升級到本版
- Linux 版本未實機驗證

## [0.7.1-pre.2] — 2026-10-18

### Fixed
- **Docker 設定精靈固定用 `127.0.0.1:9876`，與 BAT RemoteServer 預設埠衝突**：「建立新容器」改由主行程挑埠（9877–9976，避開 RemoteServer 埠與已佔用埠，與 WSL 共用 `pickServerPort`）；「沿用既有容器」改讀容器公開的 `9876/tcp` 主機埠；埠衝突時只移除本次建立的容器、重試換埠；新 IPC `docker:pick-server-port`（BUG-156，T0649）
- **「編輯連線」釘選新指紋後按「儲存」寫回舊指紋**：釘選成功後對話框持有新指紋，釘選失敗顯示錯誤（BUG-157，T0650）
- **SSH 設定的「重新釘選指紋」不經 SSH 通道、直連本機同號埠**（可能釘到本機其他 BAT 伺服器並送出權杖）：SSH 設定（`ssh-linux` / `ssh-darwin`）停用該按鈕、`handlePinFingerprint` 防禦性拒絕（BUG-160，T0655）
- **權限請求被放行 / 逾時拒絕（未經鍵盤）後仍維持 `blocked` / `permission`**：新增 async `PostToolBatch` hook（`post-tool-batch`），只清 `permission`，依 hook 的 `agent_id` 區分 subagent（每分頁上限 32，超過退回任何批次都清）；`terminal:report-hook` 多選用 `agentId`（BUG-162，T0657）
- **codex 共用 app-server daemon 讓分頁內命令讀到別的分頁的 `BAT_*`**：BAT MCP 沒注入的 codex 分頁在 codex `>= 0.156.0` 時加 `--no-daemon`（`createCodexNoDaemonSupportCheck`），BAT MCP 有注入與 helper 派工命令列不變（BUG-159，T0648 / T0651）
- **設定精靈的選項按鈕、輸入框、進度條用 Tailwind class 但 App 未載入 Tailwind**：改用 `profile-action-btn` / `profile-name-input` 與 `.bat-wizard-*`（`src/styles/setup-wizard.css`）；WSL / SSH / Docker 步驟說明三語改寫（BUG-163，T0658）
- **遠端設定畫面與精靈的英文字樣**：配置面板 / 編輯連線 / 精靈提示與警告走 i18n（三語 +48 key）、SSH 認證失敗文案改指向金鑰 / ssh-agent；精靈 step 錯誤改帶 code、error-mapper +32 entry（`Error.message` 與日誌維持英文）；復原警告、縮圖列 `suggested`、「Set as Supervisor」翻譯；21 個 modal × 補 `aria-label`（BUG-158，T0652；BUG-161，T0660）
- `smoke:remote:headless` S13 的 raw command 探測改為帶別的塔台 `--notify-id`（T0579 後塔台可用 raw command；探測不再建出分頁）（T0654）

### Changed
- 專案網站：新增「遠端開發」四頁（`/remote/`）、真實截圖與派工短片（`e2e/site-media.spec.ts`，手動執行）、OG 分享卡片、sitemap、`pages.yml` 的 lychee `link-check`（只警告）；「BAT × Control Tower」改名「與 Control Tower 協作」（PLAN-049，T0646 / T0656 / T0659）
- README 截圖換新；`docs/` 的 WSL / SSH / Docker 部署指南與 remote-dev-overview 更新為目前行為（T0653）
- 狀態列可設定項目數更正為 19

### Call for testing
Codex CLI 使用者（一般權限執行 BAT）：關閉 BAT MCP 後開 Codex 分頁，確認分頁內命令讀到的 `BAT_TERMINAL_ID` 是自己的；以 Control Tower 派 Codex Worker 確認通知與回收；到 GitHub Issues 回報 BAT / Codex 版本、作業系統與安裝方式。

### Known issues
- 未實機驗證：Docker 精靈挑埠、指紋重新釘選、權限請求結束後 ⚠️ 消失、非系統管理員下的 codex `--no-daemon`
- 「沿用既有容器」仍自動選最近建立的容器（PLAN-052）
- 遠端視窗需重跑設定精靈把遠端 server 升級到本版
- macOS / Linux 版本未實機驗證

## [0.7.1-pre.1] — 2026-10-18

### Added
- **Claude CLI 分頁的 session 名稱**：claude-cli / claude-cli-worktree 分頁啟動時注入 `--name=<名稱>`（顯示在 ListAgents、`/resume`、輸入框）。helper 派出的 Worker `<工作區> · Worker · <T####>`、其他分頁 `<工作區> · <短 ID>`；唯一實作 `claudeSessionName`（`src/lib/claude-session-name.ts`），注入點 `buildBatMcpLaunchArgs`（不受 BAT MCP 開關影響、無 Settings 開關）。使用者自訂參數已有 `--name` / `-n`、system claude `< 2.1.76` 或讀不到版本時不注入（PLAN-050，D167，T0640 / T0641）
- **以塔台開啟 Claude**：縮圖列「+」選單新增入口，開出的 claude-cli 分頁記錄 `launchRole: 'tower'`，名稱 `<工作區> · Tower`，⏻ 重啟與還原沿用；只命名，不做 `--set-role`（PLAN-050，T0644）
- **查詢欄位 `claudeSessionName` / `claudeSessionId`**：`terminal:whoami` / `terminal:list` / `terminal:get-state`（MCP `bat_whoami` / `bat_list_terminals` / `bat_get_state`）；sessionId 由 `SessionStart` hook 回報（`terminal:report-hook` 多選用 `sessionId`，hook 仍 exit 0、stdout 不輸出，日誌只記前 8 碼）；`<userData>/claude-sessions.json` 在 BAT 重開、Terminal Server 存活時還原（PLAN-050，T0642）
- **`terminal:list { scope: 'towers' }`**：已宣告的塔台列出同一 BAT host 所有工作區的塔台（`id` / `workspaceId` / `workspaceName` / `title?` / `claudeSessionName` / `state` / `alive` / `self`），其他查詢範圍不變；舊 BAT 回 `INVALID_ARGS`（PLAN-050，T0643）
- 網站新增「實戰案例」頁 `/cases`（PLAN-049，T0638）

### Fixed
- **helper 派出的 Worker PTY 沒有記錄 agent preset**：`bat_whoami` 缺 `agent`，claude Worker 少了 embedded 的 `DISABLE_UPDATES`；`terminal:create-agent-command` 改傳 resolved agent，raw command 不變（BUG-155，T0639）

### Call for testing
Codex CLI 使用者：在 Codex 分頁與塔台派出的 Codex Worker 呼叫 `bat_whoami`，確認有 `agent`（Codex），Worker 完成後通知回到塔台、分頁被回收；到 GitHub Issues 回報 BAT / Codex 版本、作業系統與安裝方式。

### Known issues
- session 名稱只用在 Claude CLI 分頁；Codex 分頁兩欄一律 `null`
- 名稱只在啟動時決定（`/rename`、工作區改名不回寫）；同一工作區兩個「以塔台開啟」分頁同名
- 塔台面板「執行工單 / 補結案」按鈕（raw command）沒有名稱；遠端 headless 派工名稱為 `BAT · Worker · T####`，需升級遠端 server
- Control Tower 依這些欄位選收件人的規則待 CT 新版
- macOS / Linux 版本未實機驗證

## [0.7.0-pre.9] — 2026-10-18

### Added
- **Codex CLI 分頁的「在等你」與「已啟動」**：Codex CLI `>= 0.163.0` 在 PTY 送 OSC 7501 回報狀態，BAT 只讀、不改輸出，新增 `blockedDetection: osc` 與 `blockedReason: input`（使用者輸入不清除，Codex 自己送轉換才清除）；Worker 縮圖顯示 ⚠️、不計入批次關閉；`--wait-started` / `agentStarted` 對 Codex 生效（派工前以 `codex --version` 判斷，確認不到 → `unknown`，絕不回 `unconfirmed`）；BAT 重開時由 replay 補回最後狀態（PLAN-047 M1b-2，D158，T0619 / T0621 / T0623）
- **專案網站**：GitHub Pages <https://gowerlin.github.io/better-agent-terminal/>（VitePress 於 `site/`、`.github/workflows/pages.yml`）：故事化首頁、BAT × Control Tower 協作頁、Control Tower 功能導覽、功能、常見問題、回報與協助測試、安裝、版本對照、更版紀錄（PLAN-049，D159–D166，T0622 / T0624 / T0630–T0636）

### Fixed
- **Claude CLI 分頁回答 MCP 表單後 `blocked`（`elicitation`）沒有清除**：新增 `ElicitationResult` 與 `Notification(elicitation_response)` hook → `elicitation-done`，只清 `elicitation`，涵蓋回答、取消與請求逾時（PLAN-047，T0620）

### Changed
- 塔台派出的 Codex Worker 命令加 `-c check_for_update_on_startup=false`，避免更新提示擋住 Worker（自訂參數已設定時不加；手動開的分頁不加）（T0621）
- Control Tower v5.8.0 支援 Codex 的 `osc` / `input`（斷點 D）與 Worker 啟動確認；BAT 最低版本 `0.7.0-pre.9`（CT-T020）
- README「下載最新版本」改連網站下載區（GitHub `releases/latest` 常落在 `server-bundle-v*`）

### Call for testing
Codex CLI 0.163.0 以上的使用者：在 Codex 分頁以 `bat_whoami` / `bat_get_state` 確認 `blockedDetection: osc`；停在核准提示時確認縮圖 ⚠️ 與 `blocked` / `input`，核准後清除；搭配 Control Tower v5.8.0 派 Codex Worker（`--agent codex --wait-started 30000`）確認 `started: <時間>`，完成後通知回到塔台、分頁被回收；到 GitHub Issues 回報 BAT / Codex 版本、作業系統與安裝方式。

### Known issues
- Codex 版本以 BAT 主程序的 PATH 判斷：Windows 上 PATH 第一個 codex 是 npm shim（`codex.cmd`）時判斷不到（`unknown`，行為同前）；分頁實際執行較舊的 codex 時可能回報 `unconfirmed`
- Codex 的 `input` 不分種類（核准 / 提問）；未信任的 git repo 會停在「Trust this folder?」→ `unconfirmed`
- 需搭配本版內附 helper；遠端視窗需升級遠端 server
- macOS / Linux 版本未實機驗證

## [0.7.0-pre.8] — 2026-10-18

### Fixed
- **Worker 問完塔台後，縮圖標示沒有恢復**：`bat-notify.mjs --ask` 提問、塔台答覆後，仍在工作的 Worker 縮圖停在 `?`（訊息以「提問」結尾）或變成 `✓` 並計入「關閉已回報的 Worker 分頁（N）」。`--ask` 的通知改帶選用欄位 `questionId`（只有 id），renderer 不記為回報並清除殘留；答覆後回到「執行中」，下一次一般回報才 `✓`（BUG-154，T0613）

### Changed
- Control Tower v5.7.0 支援「Worker 問塔台」（`--ask` / `bat_list_questions` / `--answer`，失敗回到工單往返）；BAT 最低版本 `0.7.0-pre.7`

### Call for testing
Codex CLI 使用者（CT v5.7.0）：派一張工單請 Codex Worker 向塔台提問一次，確認通知、縮圖 `?`、`blocked` / `tower`，答覆後繼續工作、縮圖無標示，完成後 `✓` 並回收，並到 GitHub Issues 回報 BAT / Codex 版本與結果。

### Known issues
- 需搭配本版內附 helper；遠端視窗需升級遠端 server
- 舊版 CT（v5.6.x 以前）以「T#### 提問」在工單往返時，答覆後 `?` 保留到 Worker 下一次通知
- macOS / Linux 版本未實機驗證

## [0.7.0-pre.7] — 2026-10-18

### Added
- **Worker 可以直接問塔台、等塔台答覆**：Worker 以 `bat-notify.mjs --ask`（問題與選項從 stdin 傳入）把問題送給派它的塔台並通知塔台分頁，再以 BAT MCP `bat_wait_question` 等答覆（每次 ≤ 45 秒）；塔台以 `bat_list_questions` 看題目、`bat-terminal.mjs --answer` 回答。問題與答案只存在 BAT 記憶體，不寫檔、日誌不記內容；BAT 重開後未答的問題回報 `lost`（PLAN-048，D155 / D156，T0606–T0611）
- **狀態查詢看得出 Worker 在等塔台**：有待答問題時 `bat_get_state` / `bat_wait` / `bat_list_terminals` 回 `blocked`、`blockedReason: tower`，並多 `pendingQuestions` 欄位；Codex 分頁也適用，使用者輸入不清除（T0607）
- BAT MCP 新增唯讀 tool `bat_list_questions`、`bat_wait_question`（共 8 個，全部唯讀）（T0608）

### Fixed
- **Worker 向塔台提問時，縮圖就顯示 ✓**：縮圖改為 ⚠️ 等使用者（權限確認、Claude 提問等）/ `?` 等塔台答覆 / `✓` 已回報，tooltip 說明原因與時間；只有 `✓` 計入「關閉已回報的 Worker 分頁（N）」。主行程以 `terminal:attention-changed` 推送狀態（本機與遠端視窗）（BUG-153，T0609）

### Changed
- `blockedDetection: "none"` 改為「不會回報 Claude hook 的三種原因」；`tower` 由 BAT 判斷，任何分頁都可能出現（D156）

### Call for testing
Codex CLI 使用者：歡迎在 Codex 分頁呼叫 `bat_list_questions`（應回 `0 pending questions`）與 `bat_whoami`，Control Tower v5.7.0 起可讓 Codex Worker 提問一次，確認塔台收到、`blocked` / `tower` 與答覆後繼續，並到 GitHub Issues 回報 BAT / Codex 版本與結果。

### Known issues
- Control Tower 使用「Worker 問塔台」需 v5.7.0（準備中）；Claude / Codex 自己的對話紀錄仍會包含問答內容
- 縮圖 ⚠️ / `?` 只存在視窗記憶體，重新載入或遠端重連後要等下一次狀態變化；舊版 CT 以「T#### 提問」通知時，答覆後 `?` 保留到 Worker 下一次通知
- macOS / Linux 版本未實機驗證

## [0.7.0-pre.6] — 2026-10-18

### Added
- **確認塔台派出的 Worker 真的啟動了**：Claude CLI 分頁啟動時，BAT 會記下「已啟動」。BAT MCP 的 `bat_get_state` / `bat_wait` / `bat_list_terminals` 多一個 `agentStarted` 欄位（`true` / `false` / `null` = 無法判定），`bat_wait` 可等到啟動（`until: 'agent-started'`）。塔台派工時可加 `--wait-started <毫秒>`：已啟動回 `started: <時間>`；等不到回 exit `8`（分頁保留，不要重派）；無法判定（例如 Codex）回 `started: unknown`。不加參數時派工行為不變（D154，T0600）

### Fixed
- **塔台派工時，Worker 分頁搶走鍵盤焦點**：Worker 分頁照常出現在分頁列與縮圖，但畫面和焦點留在你正在用的分頁；手動開的分頁、Control Tower 面板按鈕開的分頁仍會切過去（BUG-152，T0599）
- **Claude 設定關閉 hooks 時，`blocked` 偵測誤以為有在偵測**：以 `disableAllHooks` 關閉 hooks 時，分頁改回報 `blockedDetection: "none"`（T0600）

### Call for testing
Codex CLI 使用者：歡迎以 Codex 當 Worker 跑一次塔台 / Worker 流程（`bat_whoami` → 派一張小工單 `--agent codex` → 確認通知回到塔台、分頁被回收；帶 `--wait-started` 時 Codex Worker 應回 `started: unknown`），並到 GitHub Issues 回報 BAT / Codex 版本與結果。

### Known issues
- 啟動確認只支援 Claude CLI 分頁；Claude 的 hooks 在專案層設定或公司政策中關閉時 BAT 偵測不到，`--wait-started` 會等到期限後回 exit `8`
- 以 server token 呼叫 helper 派出的分頁仍會取得焦點；Worker 分頁在第一次切過去前終端尺寸維持 120x30
- macOS / Linux 版本未實機驗證

## [0.7.0-pre.5] — 2026-10-18

### Fixed
- **塔台派工時正在打字，Worker 會起不來**：塔台派出的 Worker 分頁會取得鍵盤焦點，而 BAT 要等分頁的 shell 準備好才送出啟動指令。這段時間打進來的字會接在指令前面，Worker 啟動失敗（例如 `bash: ,: command not found`），塔台卻收到派工成功。現在這段時間的輸入會在啟動指令之後才送出，不會丟失；派工的 shell 也改為只判斷一次（BUG-151，T0598）
- **Claude 用 AskUserQuestion 提問時，`blocked` 的原因誤報為權限確認**：Claude 對提問也會送出權限請求，BAT 因此把原因從 `question` 改成 `permission`；用滑鼠回答後，`blocked` 也要等到該回合結束才清除。現在提問一律回報 `question`，用滑鼠或鍵盤回答後都會立即清除（BUG-150，T0596 / T0597）

### Known issues
- 塔台派出的 Worker 分頁仍會搶走鍵盤焦點；派工後接著打的字會進到 Worker 分頁（不再破壞啟動指令）
- 塔台派工時，helper 回傳成功只代表分頁已建立，不代表 Worker 已經啟動；請以 `bat_get_state` 確認 Worker 有沒有開始工作
- `blocked` 偵測目前只支援 Claude CLI 分頁；Codex 分頁回 `blockedDetection: "none"`。在權限確認上用滑鼠按允許 / 拒絕時，`blocked` 會維持到該回合結束或下一次鍵盤輸入
- macOS / Linux 版本未實機驗證

## [0.7.0-pre.4] — 2026-10-18

### Added
- **偵測 Claude 分頁卡在等人回答**：Claude CLI 分頁停在權限確認、AskUserQuestion 提問或 MCP 表單（elicitation）時，BAT MCP 的 `bat_get_state` / `bat_list_terminals` / `bat_wait` 會回 `blocked`，並附原因（`permission` / `question` / `elicitation`）。塔台可以藉此知道 Worker 是在等人，而不是還在工作。BAT 以 Claude 的 hooks 回報，hook 不影響 Claude 的任何判斷、不送出工具參數或對話內容；與「BAT MCP」用同一個 Settings 開關（預設開）。每個分頁另回 `blockedDetection`（`hook` / `none`），表示這個分頁有沒有在偵測（PLAN-047，T0590 / T0594）
- **Worker 分頁關掉之後仍可查 worktree 狀態**：以 `--worktree keep` 回收 Worker 分頁、甚至 `--worktree remove` 刪掉 worktree 之後，`--worktree-status T####` / `bat_worktree_status` 仍會回答（`source` 為 `exited` 或 `git`），塔台合併時不必再自己用 git 重算（PLAN-047，T0589）

### Fixed
- **全新安裝的 Windows 上，塔台派出的 Claude / Codex Worker 起不來**：從未在 Settings 存過任何設定時，BAT 派工以 bash 的方式替參數加引號，但分頁實際是 PowerShell，命令被拆壞，Worker 啟動即失敗。現在依分頁實際啟動的 shell 加引號（BUG-149，T0593）

### Changed
- 新增 Codex CLI 擔任塔台 / Worker 的自動化整合測試（用真的 Codex 連 BAT，不呼叫模型）；BUG-149 就是這組測試找到的（D153，T0592）
- CLAUDE.md 壓縮：各功能細節搬到 `docs/agent-guide/`，CLAUDE.md 只留摘要與必守規則（T0595）

### Call for testing
如果你平常使用 **Codex CLI**，歡迎幫忙跑一次塔台 / Worker 流程（需要 BMad Control Tower）：

1. 新開一個 Codex CLI 分頁，請它呼叫 MCP tool `bat_whoami`（不帶參數），確認回傳的 `role` 與 `agent`（應為 `codex-cli`）
2. 在塔台分頁派一張小工單給 Codex Worker（`--agent codex`）
3. 確認 Worker 完成後通知有回到塔台分頁，Worker 分頁也有被自動回收

不論成功或失敗，都歡迎到 [GitHub Issues](https://github.com/gowerlin/better-agent-terminal/issues) 回報，請附上 BAT 版本、Codex 版本（`codex --version`）、作業系統與安裝方式（npm / 官方 installer）。如果你在 `~/.codex/config.toml` 改過 `shell_environment_policy`，也請一併註明（可能讓 Codex 執行的指令拿不到 BAT 的連線資訊）。

### Known issues
- `blocked` 偵測目前只支援 Claude CLI 分頁；Codex 分頁回 `blockedDetection: "none"`（後續版本）。以 `--dangerously-skip-permissions` 執行時不會出現權限確認；在權限確認上用**滑鼠**按允許 / 拒絕時，`blocked` 會維持到該回合結束或你下一次鍵盤輸入
- `blocked` 的權限確認、AskUserQuestion、MCP 表單三種情況尚未在真實 Claude 互動中觸發驗證，遇到時歡迎回報
- Claude 設定了 `disableAllHooks` 時 BAT 的 hooks 也會停用，`blocked` 不會出現
- Control Tower 尚未使用 `blocked`（需 CT 後續版本）；本版其他功能沿用 Control Tower v5.3.x
- 用量限制自動繼續（0.6.1-pre.6 新增）尚未在真實撞到限制時驗證，遇到時請留意 BAT 日誌中的 `[usage-limit]` 紀錄
- macOS / Linux 版本未實機驗證

macOS 仍只提供 Apple Silicon（arm64）版。

**Full Changelog**: https://github.com/gowerlin/better-agent-terminal/compare/v0.7.0-pre.3...v0.7.0-pre.4

## [0.7.0-pre.3] — 2026-10-18

### Fixed
- **Codex 分頁的 BAT MCP 無法連線**：0.7.0-pre.2 的 Codex CLI 分頁呼叫 `mcp__bat__*` 一律回 `CONNECT_FAILED: not running inside a BAT terminal`。原因是 Codex 啟動 MCP 程式時只傳少數系統環境變數，分頁的連線資訊沒有傳下去。現在 BAT 會告訴 Codex 要轉送哪些變數（只給變數名稱，權杖不會出現在命令列或設定裡）。需要新開的 Codex 分頁才會套用（BUG-148，T0586）

### Changed
- README「與 BMad Control Tower 協作」的版本對照表補上「唯讀查詢（MCP）」：BAT `>= 0.7.0-pre.2`（Codex 分頁 `>= 0.7.0-pre.3`），不需要特定 CT 版本（T0587）

### Known issues
- Control Tower v5.3.0 已在 0.7.0-pre.2 上完成實機驗收（worktree 隔離派工、合併工單），本版沿用
- Codex 分頁的 BAT MCP 修正已用 Codex 0.160.0 / 0.163.0 驗證轉送機制，實際分頁連線待本版安裝後驗證；以 npm 安裝的 `codex.cmd`、遠端（WSL / SSH / Docker）的 Codex 分頁未實測
- Claude / Codex 面板（非終端分頁）不掛 BAT MCP；BAT MCP 開關只影響之後啟動的分頁
- 「偵測 Worker 停下來等回答」尚未提供（後續版本）
- 用量限制自動繼續（0.6.1-pre.6 新增）尚未在真實撞到限制時驗證，遇到時請留意 BAT 日誌中的 `[usage-limit]` 紀錄
- macOS / Linux 版本未實機驗證

## [0.7.0-pre.2] — 2026-10-17

### Added
- **分頁內的 agent 可以直接查詢 BAT（BAT MCP）**：BAT 啟動的 Claude CLI / Codex 分頁會自動掛上一組唯讀 MCP 工具（`mcp__bat__*`），可以查自己是誰、列出分頁、查分頁狀態（執行中 / 閒置 / 已結束）、讀取分頁輸出、等待分頁狀態改變、查 worktree 狀態。範圍依分頁權杖限制：塔台只能看自己與自己派出的 Worker，Worker 只能看自己。讀出的輸出會先遮蔽權杖、API key、私鑰等字串。設定檔不含任何權杖，也不會覆蓋你自己的 MCP 設定。可在 Settings → Advanced「BAT MCP」關閉（預設開啟）（PLAN-047，T0582 / T0584）
- **Worker 可以在獨立的 git worktree 執行**：派工加 `--isolation worktree`，BAT 會在 repo 外建立 `.bat-worktrees/<repo>/<工單號>` 與分支 `ct/<工單號>`，Worker 在裡面工作，主 checkout 不受影響；回收 Worker 時可選擇保留、移除或封存 worktree（`--close-worker … --worktree keep|remove|archive`，預設保留）。依賴套件由 Worker 自行安裝。預設不隔離，不加參數時行為與先前相同（PLAN-047，T0583）
- **查詢 Worker 分支的合併狀態**：`bat-terminal.mjs --worktree-status T####` 回報分支相對 main 的領先 / 落後、未提交的檔案、實際改動、超出工單範圍的檔案、預測的合併衝突，只讀不改（PLAN-047，T0585）

### Known issues
- Control Tower 要使用 worktree 隔離派工與合併工單，需等對應的 CT 版本（CT-T015 / CT-T016 進行中）；目前的 CT v5.2.4 不受影響
- Codex 分頁的 BAT MCP 只驗證到設定解析，尚未實際連線驗證；以 npm 安裝的 `codex.cmd` 在 PowerShell 下的參數引號未實測
- Claude / Codex 面板（非終端分頁）不掛 BAT MCP；BAT MCP 開關只影響之後啟動的分頁
- 「偵測 Worker 停下來等回答」尚未提供（後續版本）
- 用量限制自動繼續（0.6.1-pre.6 新增）尚未在真實撞到限制時驗證，遇到時請留意 BAT 日誌中的 `[usage-limit]` 紀錄
- macOS / Linux 版本未實機驗證

## [0.7.0-pre.1] — 2026-10-17

### Changed
- **每個終端分頁改用自己專屬的權杖**：本機分頁裡的 `BAT_REMOTE_TOKEN` 不再是可以操作整個 BAT 的全權 token，而是只屬於該分頁的 `batcap.` 權杖（遠端 WSL / SSH / Docker 分頁早已如此）。分頁裡的程式能透過 BAT 做的事，依分頁角色限制（PLAN-047）：
  - 一般分頁與塔台分頁：可以派工（agent 模式與 raw command 模式）、回收自己派出的 Worker 分頁、設定自己的塔台角色
  - 塔台派出的 Worker 分頁：只能通知 / 預填 / 送出給派出它的那個塔台
  - 其他操作（讀寫檔案、改設定、寫入別的分頁等）一律拒絕
- **權杖在 BAT 重開後仍有效**：退出 BAT 時選「不停止 Terminal Server」、重開後選「保留」，存活分頁裡的塔台與 Worker 照常可以派工、回報、回收（權杖紀錄只存雜湊，不存權杖本身）
- **遠端 Tower 也能用 raw command 派工**（`bat-terminal.mjs claude "/ct-exec T####"`），規則與本機相同；建議仍以 agent 模式（`--skill` / `--workorder`）為主

### Fixed
- **BAT 重開時，回答 Recovery 提示之前不再多開一個 shell**：之前還原的分頁會在背景另起一個本機 shell，選「保留」後它仍在執行，輸出也混進同一個分頁。現在分頁會等你回答後才接回或建立；在提示開著時派工，BAT 最多等 2 秒，仍未回答就回報失敗（`RECOVERY_PENDING`），不會建立分頁（BUG-146）
- **Recovery 選「重新開始」後，新的 Terminal Server 不會再被當成不存在**：之前舊 server 結束時會刪掉新 server 剛寫好的紀錄檔，下次啟動又另開一個（BUG-147）

### Known issues
- **行為改變**：Worker 分頁裡不能再派工、回收或設定塔台角色；也不能在一般分頁手動用 `bat-notify --target` 通知任意分頁。Control Tower 的正常流程不受影響，請在一般分頁（不是 Worker 分頁）啟動塔台
- 升級當下仍開著的舊分頁沿用舊的權杖，重開分頁後才會換成新的
- Control Tower 建議搭配 v5.2.4（文件與失敗提示對齊本版；舊版 CT 仍可正常使用）
- 遠端 raw command 用的是遠端使用者 `PATH` 上的 `claude`，不是 BAT 內建的版本
- 還沒切換過去的背景分頁，裡面的程式在第一次顯示前仍以 120 欄排版；Terminal Server 意外結束後重建的分頁要等下一次調整視窗大小或重繪才會同步寬度
- 用量限制自動繼續（0.6.1-pre.6 新增）尚未在真實撞到限制時驗證，遇到時請留意 BAT 日誌中的 `[usage-limit]` 紀錄
- macOS / Linux 版本未實機驗證

## [0.6.1-pre.9] — 2026-10-17

### Fixed
- **claude CLI 分頁的 Shift + 右鍵「複製」**：pre.8 的修正在真實的 claude CLI 裡沒有作用，這版補上。以下兩種情況，原本 Shift + 右鍵選單只有「貼上」：
  - 從別的視窗或分頁切回來的那一下就用 Shift + 拖曳選取
  - 同一段文字選了第二次

  現在 Shift + 拖曳選取 → Shift + 右鍵，選單都會出現「複製」，複製到的就是反白的文字。claude CLI 自己的選取是藍底反白（不按 Shift 直接拖曳時出現，放開滑鼠時 claude 已經複製到剪貼簿）；BAT 的選取是另一種顏色（BUG-144）
- BAT 日誌會在每次開啟終端右鍵選單時記一行 `[terminal-context-menu]`，方便回報問題時判讀

### Known issues
- 終端分頁裡的程式追蹤滑鼠時，Alt + Shift 拖曳的欄選取仍會在滑鼠移動時被清掉
- 還沒切換過去的背景分頁，裡面的程式在第一次顯示前仍以 120 欄排版（顯示後會自動調整）；Terminal Server 意外結束後重建的分頁也要等下一次調整視窗大小或重繪才會同步寬度
- macOS 上 Shift + 右鍵時，程式仍會收到右鍵（xterm 在 macOS 以 Option 繞過滑鼠追蹤）
- 用量限制自動繼續（pre.6 新增）尚未在真實撞到限制時驗證，遇到時請留意 BAT 日誌中的 `[usage-limit]` 紀錄
- macOS / Linux 版本未實機驗證

## [0.6.1-pre.8] — 2026-10-16

### Fixed
- **Shift + 右鍵可以複製選取的文字**：在 claude CLI 等會追蹤滑鼠的程式分頁裡，按住 Shift 拖曳選取後再按 Shift + 右鍵，選單現在會出現「複製」，複製到的就是反白的文字。之前滑鼠一移動，選取就被清掉，選單只剩「貼上」。不按 Shift 直接拖曳時，反白是 claude CLI 自己的選取，放開滑鼠時 claude 已經複製到剪貼簿（BUG-144）
- **新分頁與重啟的分頁畫面寬度正確**：新開、還原或按 ⏻ 重啟的分頁，分頁裡的程式有時會以 120 欄排版，比實際視窗窄，要按重繪才恢復（重啟的分頁每次都會發生）。現在分頁一建立就會同步實際寬度（BUG-145）

### Changed
- repo 的 `CHANGELOG.md` / `release-note.md` 補齊 v0.4.3 起的各版內容
- 伺服器套件說明文件更正 GitHub 下載限流時的行為（遇到限流直接失敗、不重試，可改用「匯入本機 tarball…」）

### Known issues
- 終端分頁裡的程式追蹤滑鼠時，Alt + Shift 拖曳的欄選取仍會在滑鼠移動時被清掉
- 還沒切換過去的背景分頁，裡面的程式在第一次顯示前仍以 120 欄排版（顯示後會自動調整）；Terminal Server 意外結束後重建的分頁也要等下一次調整視窗大小或重繪才會同步寬度
- macOS 上 Shift + 右鍵時，程式仍會收到右鍵（xterm 在 macOS 以 Option 繞過滑鼠追蹤）
- 用量限制自動繼續（pre.6 新增）尚未在真實撞到限制時驗證，遇到時請留意 BAT 日誌中的 `[usage-limit]` 紀錄
- macOS / Linux 版本未實機驗證

## [0.6.1-pre.7] — 2026-10-16

### Fixed
- **終端右鍵不再「貼上又跳選單」**：claude CLI 等會自己處理滑鼠的程式（例如 claude CLI 右鍵直接貼上），在分頁裡按右鍵時，BAT 不再同時跳出「複製 / 貼上」選單。一般 shell 分頁照舊顯示選單。需要 BAT 選單時按 **Shift + 右鍵**（例如在 claude CLI 分頁以 Shift + 拖曳選取後複製）（BUG-142）
- **終端右鍵選單可用 Esc 關閉**：選單開著、終端仍有焦點時，按 Esc 會關閉選單，這次的 Esc 不會送進分頁裡的程式（不會中斷 claude CLI）。選單沒開時 Esc 照常送出（BUG-143）

### Known issues
- macOS 上 Shift + 右鍵時，程式仍會收到右鍵（xterm 在 macOS 以 Option 繞過滑鼠追蹤）；claude CLI 在 macOS 不以右鍵貼上，所以不會重複動作
- 用量限制自動繼續（pre.6 新增）尚未在真實撞到限制時驗證，遇到時請留意 BAT 日誌中的 `[usage-limit]` 紀錄
- macOS / Linux 版本未實機驗證

## [0.6.1-pre.6] — 2026-10-16

### Added
- **塔台分頁標題**：分頁內執行 `bat-terminal.mjs --set-role tower` 後，該分頁標題會改為 `<Agent 顯示名> · Tower`（例 `Claude CLI · Tower`），與 Worker 分頁（`Claude CLI · Worker · T####`）一致。自己改過名的分頁會保留原名。本機與遠端（WSL / SSH）都適用。搭配 Control Tower v5.2.0 以上，`/control-tower` 啟動時會自動設定（PLAN-045）
- **塔台模式宣告**：`--set-role tower --mode yolo|ask|off|on`，讓 BAT 知道塔台分頁目前的 auto-session 模式（PLAN-044 使用）
- **用量限制自動繼續**（Settings → Advanced，預設關閉）：yolo 分頁（`--mode yolo` 派出的 Worker，以及宣告為 yolo 的塔台）撞到 5 小時用量限制時：
  - **Codex**：在解鎖時間再加上設定的延遲（預設 2 分鐘）後，確認畫面仍停在限制訊息，就自動輸入設定的文字（預設「繼續」）並按 Enter
  - **Claude**：Claude Code CLI 2.1.234 起會自己在解鎖後繼續，BAT 不另外輸入，只在縮圖上標示；電腦休眠跨過解鎖時間、CLI 停在「Press enter to continue」時，BAT 只補一個 Enter
  - 週限制、非時間型限制（額度、預算）只標示，不自動輸入；等待期間在該分頁打字會取消；同一分頁連續自動送出最多 2 次
  - 縮圖顯示 ⏳ 與預計時間，或「限制」標示（PLAN-044）

### Changed
- **Dialog 不再因點擊外部而關閉**：設定、配置、工作區設定、各種確認框、About、Snippet、設定精靈、Claude / Codex 面板的視窗等，只能用 [×]、[取消] / [確認] 或 Esc 關閉，避免誤觸遮罩讓輸入到一半的內容消失。右鍵選單、下拉選單與小型 popover 照舊點外面就關（PLAN-046）
- **Dialog 統一支援 Esc**：Esc 等同 [×] 或取消，只關最上層的 Dialog；確認框按 Esc 是取消。輸入法組字中、或 Dialog 內的選單開著時，Esc 只處理該操作。只有一個「OK」按鈕的通知視窗補上 [×]（PLAN-046）
- **設定精靈開著時 Esc 不作用**：以前按 Esc 會連同配置面板一起關掉，精靈也被取消並還原已安裝的 server；現在只能用精靈自己的 [×] / 取消
- 修正：在配置面板上點刪除確認、遠端 profile 編輯或設定精靈的遮罩時，會連外層配置面板一起關掉

### Known issues
- 塔台分頁標題需要 Control Tower v5.2.0 以上才會在 `/control-tower` 啟動時自動設定；舊版 Control Tower 不受影響
- Dialog 開著時，Esc 不會再傳到後面的 Claude / Codex 面板（例如中斷串流），需先關閉 Dialog
- 用量限制的訊息格式取自 Claude Code 2.1.300 / Codex 0.160–0.162 的程式字串，尚未在真實撞到限制時驗證；Codex 的自動輸入尚未在真實 Codex 上驗證。遇到時請留意 BAT 日誌中的 `[usage-limit]` 紀錄
- 兩台 BAT 互相作為遠端時，用量限制不會自動輸入（headless bat-server 正常）
- BAT 重開但 Terminal Server 仍在執行時，分頁的 yolo 記錄會遺失，需重新啟動塔台或重新派工
- macOS / Linux 版本未實機驗證

## [0.6.1-pre.5] — 2026-10-16

### Added
- **Worker 分頁標題看得出是哪張單**：塔台派出的 Worker 分頁標題改為「Agent · Worker · 工單號」，例如 `Claude CLI · Worker · T0553`；Worker 回報後小標籤顯示 ✓。其他由外部建立的分頁改顯示 agent 名稱或命令名稱，不再是 `Remote: <完整路徑>`；真正由遠端 server 建立的分頁另有「遠端」小標籤。你改過名字的分頁不受影響，舊分頁重開 BAT 後也會套用新格式
- **遠端工具可以一鍵安裝 Node.js（透過 nvm）**：遠端（WSL / SSH）工具清單中的 Node.js 改為可安裝，使用 nvm（裝在 `~/.nvm`，不需 sudo）安裝最新 LTS，並可用「更新」升到新的 LTS。卡片會顯示 nvm 版本。安裝時除了 nvm 原本會改的 `~/.bashrc`，也會在 bash 登入設定檔（`~/.bash_profile`、`~/.bash_login` 或 `~/.profile`，取第一個存在的）加一段有標記的載入設定，讓 agent 以非互動方式執行的指令也找得到 node。已有系統 node 時保留不動。Alpine（musl）沒有官方 binary，維持安裝說明連結

### Fixed
- **重跑 WSL 設定精靈升級 server 時會換 port，原本的連線設定失效**（BUG-138）：現在會沿用原本的 port，並更新既有的連線設定，不再另建一個。SSH 精靈也不再重複建立連線設定
- **覆蓋安裝時沒有清掉舊版檔案**（BUG-139）：WSL / SSH 安裝改為先解到暫存目錄再整批換入，舊版移除的套件不再殘留（實測 WSL 安裝目錄 708 → 390 MiB）
- **升級到一半取消，原本能用的 server 也一起被刪掉**（BUG-141）：升級後若後面的步驟失敗並取消，現在會換回升級前的版本與服務設定，並重新啟動原本的 server；第一次安裝取消仍會整個移除
- **塔台回收 Worker 分頁時，只是切換工作區或分頁焦點就讓回收被取消**（BUG-140）：終端機自動送出的訊號（焦點通知、游標位置回報等）不再被當成你在打字；在該分頁真正打字或貼上仍會取消回收

### Known issues
- SSH 精靈的升級與取消還原只有自動化測試，尚未在真的 SSH 主機上實測
- 透過 nvm 安裝的 Node.js：zsh 非互動登入（`zsh -lc`）仍看不到；已有 `~/.bash_profile` 的環境，`sh -lc` 看不到（`bash -lc` 可以）
- Worker 分頁自動回收需搭配 Control Tower v5.1.0 並開啟 `worker_auto_close`
- 安裝檔不含遠端 server bundle（自 pre.4 起）：第一次設定 WSL / SSH 遠端需要連上 GitHub，或使用「匯入本機 tarball」
- 包含 pre.2 的 GPU 狀態日誌（BUG-136 仍在診斷）

## [0.6.1-pre.4] — 2026-10-16

### Added
- **安裝檔大幅縮小**
  - 安裝檔不再內建遠端 server bundle。第一次設定 WSL / SSH 遠端時，BAT 會從 GitHub Release（`server-bundle-v<版號>`）下載，下載後留在快取，之後離線也能用
  - 移除重複或用不到的內容：Windows 重複的一份 Claude 執行檔、Agent SDK 內建但不會執行的 Claude 執行檔、介面已打包好的套件、其他平台的語音辨識檔案，以及 Linux 多帶的一份 arm64 server bundle
  - 遠端 server bundle 本身也變小（linux-x64 約 229 → 159 MiB）
  - AppImage 與 dmg 改用較高壓縮；Windows 維持一般壓縮（實測更高壓縮對 Windows 安裝檔沒有效果）
- **設定遠端時可以匯入本機的 server bundle**：下載失敗（離線、內網）時，WSL / SSH 設定精靈會出現「匯入本機 tarball」，選 `bat-server-<平台>-v<版號>.tar.gz`（同目錄要有 `.sha256`），驗證通過後繼續安裝。也可以設定 `BAT_SERVER_BUNDLE_BASE_URL` 指向內部鏡像

### Fixed
- **塔台回收 Worker 分頁時，Worker 剛回報完常被判定「仍在輸出」而不回收**（PLAN-041 實機驗收發現）：現在 Worker 還在輸出時也會照常排程，等分頁安靜 5 秒後再關，最多再等 60 秒；延遲期間你在該分頁打字仍會取消回收
- 下載 server bundle 遇到暫時性連線錯誤時，判斷是否重試更準確

### Known issues
- 本版起安裝檔不含遠端 server bundle：**第一次**設定 WSL / SSH 遠端需要連上 GitHub（約 160–230 MiB），或使用「匯入本機 tarball」
- dmg / AppImage 改用較高壓縮後的實際大小、掛載與啟動速度，以本版 CI 產物為準，尚未在 Mac / Linux 實機確認
- Worker 分頁自動回收需搭配 Control Tower v5.1.0 並開啟 `worker_auto_close`；Codex Worker 完成工作後的收尾時間尚未實測
- 包含 pre.2 的 GPU 狀態日誌（BUG-136 仍在診斷）

## [0.6.1-pre.3] — 2026-10-15

### Added
- **塔台可以回收自己派出的 Worker 分頁**（PLAN-041）
  - BAT 新增 `bat-terminal.mjs --close-worker T#### --notify-id <塔台分頁 id> [--delay-ms N]`
  - 只能關「這個塔台為這張工單派出的」Worker 分頁，關不到你自己開的分頁，也關不到別的塔台派的
  - Worker 最近 5 秒內仍有輸出時不關；延遲期間 Worker 有新輸出，或你在該分頁打字，會取消這次回收
  - 關閉方式與按 ✕ 相同（不清 worktree），BAT 重開後依然有效
  - 遠端視窗（WSL / SSH / Docker）同樣支援
  - **自動回收需搭配 Control Tower v5.1.0**，並以 `*config worker_auto_close done` 開啟（預設關閉）。延遲由 `worker_close_delay` 設定，預設 10 秒。只有工單 DONE 且不 Renew 時才會回收
- **Worker 分頁標示與批次關閉**
  - Worker 分頁的標題後面會顯示工單編號；Worker 回報後變成綠色的 `✓ T####`，滑鼠移上去可看到回報內容與派工的塔台
  - 塔台分頁按右鍵：「關閉已回報的 Worker 分頁（N）」，關閉前會列出清單讓你確認
  - Worker 分頁按右鍵：「關閉此 Worker」（等同按 ✕）
  - 「已回報」包含「部分完成」與「需要協助」，批次關閉前請確認清單

### Fixed
- **程序已結束的分頁按 ⏻ 重啟沒有反應**（BUG-137）：現在會在同一個分頁重新開一個 shell，沿用工作區環境變數；agent 分頁會重新執行啟動命令。
- **Windows：關閉分頁後，agent 以背景方式啟動的子程序殘留**：使用 Terminal Server（預設）時，關閉分頁、重啟分頁、退出 BAT 並停止 Terminal Server，現在都會結束整個程序樹。退出時選擇保留終端的行為不變。
- 塔台派工日誌的 `sourceTerminalId` 改為記錄派工的塔台（原本永遠是空的）。

### Changed
- 內嵌 Claude CLI：2.1.296 → 2.1.300（模型清單、價格、effort 等級皆無變動）。

### Known issues
- 尚未在真實的 Claude / Codex Worker 上確認：Worker 閒置時如果畫面會定時重繪（例如 spinner），回收可能一直被判定為「仍在輸出」而不執行。遇到請回報。
- macOS / Linux 的程序樹處理只經程式碼確認，未實機驗證。本版以單元測試與 Windows 隔離實例 e2e 驗證。
- 包含 pre.2 的 GPU 狀態日誌（BUG-136 仍在診斷）。

## [0.6.1-pre.2] — 2026-10-15

### Added
- **GPU 狀態日誌**（協助診斷 BUG-136：macOS 上使用已久的分頁打字嚴重延遲）：`debug-*.log` 新增 `[gpu]` 開頭的紀錄。
  - 啟動時記錄 GPU 型號、驅動版本，以及各項繪圖功能目前是硬體還是軟體繪圖
  - GPU 行程崩潰時，記錄這是本次第幾次崩潰、崩潰當下的狀態，以及和上次紀錄相比有哪些變化
  - 之後狀態有變化（例如退回軟體繪圖）也會記錄
  - 只記錄，不改變任何繪圖行為

### Known issues
- BUG-136 的根因尚未確定，這版只是協助判斷。遇到卡頓時，請回傳：
  - 最新的 `debug-*.log`（macOS 位於 `~/Library/Application Support/BetterAgentTerminal/Logs/`）
  - `~/Library/Logs/DiagnosticReports/` 裡最新的 `BetterAgentTerminal Helper-*.ips`
- 內嵌 Claude CLI 仍為 2.1.296。

## [0.6.1-pre.1] — 2026-10-15

### Fixed
- **終端焦點不再跳到其他工作區**（BUG-135）：以下情況原本可能讓焦點指向其他工作區的終端，使 snippet 貼上、Skills / Agents 面板作用到錯的終端，現在都限定在目前的工作區：
  - 獨立視窗（detached）關閉、終端交回主視窗時
  - 刪除或封存目前的工作區時
  - 重新載入工作區資料時
- **塔台派工的 Worker 分頁開在你沒在看的工作區時，不再搶走目前的焦點**。Worker 分頁開在目前工作區時與先前相同。
- **新工作區第一次開啟時，不再短暫閃出「沒有終端」的空狀態**：預設終端建立期間改顯示不透明底色，建立完成後直接顯示終端，避免剛好點到「新增終端」多開一個。遠端視窗等待重新連線期間同樣不顯示該按鈕。關閉工作區的最後一個終端時，空狀態仍會立即出現（pre.11 的修正不變）。

### Known issues
- 本版以單元測試與 Windows 隔離實例 e2e 驗證；macOS 尚未實機驗收。

## [0.6.0-pre.11] — 2026-10-15

### Fixed
- **關閉工作區的全部終端後，畫面看起來像當機的問題已修正**（BUG-134）：原本主畫面會透出其他工作區的終端畫面，點擊、輸入都沒有反應，要新增終端才會恢復。現在沒有終端的工作區會顯示空狀態與「新增終端」按鈕，切到其他工作區再切回來也一樣。
  - 根因：切換走的工作區只是被隱藏，它目前所在分頁的面板仍會繪製在畫面底層；目前工作區沒有終端時，空的容器是透明的，底層畫面就透了出來，滑鼠與鍵盤則落在上層的空容器。
- 關閉目前焦點所在的終端後，焦點只會移到同一個工作區的其他終端；工作區已沒有終端時不再指向其他工作區的終端（影響 snippet 貼上等以焦點終端為對象的功能）。

### Known issues
- 新工作區第一次開啟、預設終端建立完成前，可能短暫看到空狀態。
- 本版以單元測試與 Windows 隔離實例 e2e 驗證；macOS 尚未實機驗收。

## [0.6.0-pre.10] — 2026-10-14

### Added
- **工作區設定：每個工作區可各自設定預設 Agent 與啟動參數**（PLAN-040）
  - 工作區右鍵選單的「環境變數」改為「**工作區設定…**」，環境變數成為其中一區
  - **預設 Agent**：可選「跟隨全域設定」或任一 Agent。查找順序不變：工作區 → Settings 預設 Agent → claude-code
  - **啟動參數**：每個 Agent 一列，勾「覆寫」後填入此工作區專用的參數，整串取代 Settings 的全域參數（不串接）；覆寫為空白代表此工作區不帶任何參數。未勾選時沿用全域值
  - 對話框會顯示目前生效的 Agent 與參數，以及來源（此工作區 / 全域設定 / 內建預設）
  - 套用範圍：派工按鈕、新建 Agent 終端、塔台用 `bat-terminal.mjs --agent …` 派工（以 Worker 落點的工作區為準）。以完整指令派工（例如 `bat-terminal.mjs codex --model …`）時不另外加參數

### Fixed
- **獨立視窗（detached）按「開啟設定」改為在主視窗開啟 Settings**（BUG-133）：原本按了沒有反應。主視窗被最小化或縮到系統匣時會一併叫回；找不到主視窗時顯示提示。

### Known issues
- 獨立視窗中的工作區設定只能查看，請在主視窗修改。
- 工作區設定與 Settings 的 Agent 下拉選單都不會列出自訂 CLI。
- 遠端（WSL / SSH / Docker）profile 的塔台經遠端伺服器派工時，沒有工作區層級設定，仍使用遠端伺服器的全域設定。
- 本版以單元測試與 Windows 隔離實例 e2e 驗證；新的工作區設定對話框尚未實機驗收，macOS 尚未實機驗收。

## [0.6.0-pre.9] — 2026-10-14

### Added
- **塔台派工的 cwd 檢查**（BUG-132）：`bat-terminal.mjs` 派工時，會比對派工目錄（`--cwd`）與 Worker 分頁落點工作區的資料夾：
  - 派工目錄不屬於任何工作區（例如跨專案派工）→ 照常建立，印出警告
  - 派工目錄屬於**另一個**工作區 → 照常建立並警告；若帶 `--mode yolo` 則**拒絕派工**（exit 1，錯誤碼 `DISPATCH_CWD_OTHER_WORKSPACE`），訊息列出兩個工作區
  - 背景：某些 agent CLI（目前觀察到 Codex）會沿用另一個分頁保存下來的環境，`$BAT_TERMINAL_ID` / `$BAT_WORKSPACE_ID` 指向別的工作區，導致 Worker 開在別的工作區、完成通知送進別的專案塔台。這個檢查讓這種情況被看見，yolo 下直接擋下
  - 路徑比對在 Windows / macOS 不分大小寫，也會比對 symlink 解開後的實際路徑（iCloud / 雲端硬碟資料夾）
- **`--agent` 簡寫**：`--agent codex` / `--agent claude` 會對應到 `codex-cli` / `claude-cli`；不認得的 agent id 會列出可用的 id（原本只顯示 `terminal-not-created`）。

### Known issues
- 遠端（WSL / SSH / Docker）profile 的派工尚未做 cwd 檢查。
- 若刻意以 `--mode yolo` 把 Worker 派到另一個工作區的資料夾，會被擋下；不帶 `--mode yolo` 即可建立（附警告）。
- 工作區層級的預設 Agent 設定入口仍未提供（PLAN-040）；要讓 `--agent default` 開 Codex，請在 Settings 把預設 Agent 設為 Codex，或派工時帶 `--agent codex`。

## [0.6.0-pre.8] — 2026-10-14

### Fixed
- **macOS：Finder 拷貝後 Command+V 貼不出東西的問題已修正**（BUG-128）。Claude / Codex 面板也能用 Command+V 把 Finder 拷貝的檔案加為附件。
- **塔台派工落點**（BUG-129）：`bat-terminal.mjs` 派工時，Worker 分頁改開在「下指令的塔台分頁目前所在的工作區」，`--agent default` 也依該工作區解析；與 `--workspace` 不一致時寫入警告。派工成功後會多印 `workspace:` / `agent:` 兩行實際落點，方便核對。
- 指揮塔面板：切換工作區時不再把既有工單當成「新工單」或「已完成」跳出整排提示；同一工作區內的新增與狀態變更照常通知。提示框改為不透明底色，不再與底下面板文字重疊（BUG-127）。
- 分頁按 ↺ 重新啟動、或 Terminal Server 當掉後自動重建時，保留原本的環境變數（工作區 / 全域環境變數、Worker 回報塔台所需的變數），連線資訊取當下的值（BUG-131）。

### Changed
- **終端貼上統一規則（Windows / macOS / Linux）**：Ctrl+V、macOS 的 Command+V、右鍵選單「貼上」都依剪貼簿內容決定（BUG-128 / BUG-130）：
  - 檔案（Finder / 檔案總管拷貝）→ 貼上完整路徑，有空白或特殊字元時自動加引號，與拖放檔案相同；macOS 支援多檔
  - 圖片 → 送 claude CLI 的貼圖鍵（Windows 為 Alt+V，macOS / Linux 為 Ctrl+V），在終端執行的 `claude` 可直接貼圖
  - 文字 → 一般貼上
  - 剪貼簿同時有圖片與文字時（例如從 Excel 複製儲存格）視為圖片；要貼文字請用 Ctrl+Shift+V
  - 每次判斷都寫入 debug log（搜尋 `[terminal-paste]`），貼圖偶發失效時可據此回報

### Known issues
- `--agent default` 的查找順序：工作區預設 → Settings 預設 Agent → claude-code。目前**還沒有**工作區層級的設定入口（預計下一批補上，PLAN-040），要讓派工開 Codex，請在 Settings 把預設 Agent 設為 Codex，或派工時帶 `--agent codex`。
- Windows 終端貼圖偶發失效的原因尚未重現，本版改由主程序判斷剪貼簿並加上 log。
- macOS 的修正以單元測試驗證，實機驗收進行中。

## [0.6.0-pre.7] — 2026-10-14

### Fixed
- **配置（Profile）對話框的遠端狀態燈改為反映本機實際連線**。之前 WSL / SSH / Docker profile 的燈號永遠是紅燈「Disconnected」，即使該 profile 的視窗開著、連線正常（BUG-123）。現在分為：
  - 🟢 已連線：本機持有此 profile 的連線
  - 🟡 連線中 / 重新連線中
  - 🔴 連線中斷或連線失敗，滑鼠移上去會顯示原因
  - ⚪ 未開視窗
  - 提示文字三語；對話框開著時，連線 / 斷線會即時更新。
  - 指向另一台完整 BAT 的舊式 remote profile：綠燈改為「本機已連上」才亮；遠端機器上該 profile 使用中但本機未連線時顯示 ⚪ 並註明。
- **SSH 設定精靈**：目標主機的 sshd 不允許 port forwarding（`AllowTcpForwarding no`）時，改為直接說明這個原因並建議修改 sshd 設定，不再顯示成「伺服器埠上的程式沒有提供 TLS 憑證」（BUG-124）。
- Claude 面板的指令清單：`.claude/commands/*.md` 帶 YAML frontmatter 時，描述改讀 `description:`，不再顯示成 `---`（BUG-125）。
- skill 的 frontmatter 沒有 `description:` 時，描述改為 frontmatter 之後的第一行，不再是空白（BUG-126）。

## [0.6.0-pre.6] — 2026-10-14

### Fixed
- **SSH 設定精靈終於能在 Linux 主機上裝好並啟動 server**。自 `v0.4.1` 起，SSH 精靈的「安裝 server bundle」與「啟動 server」兩步都有缺陷，任何版本都無法在 Linux 目標完成（macOS 目標推定相同）。pre.5 release notes 所說的 alias 支援本身是對的，但被這兩個缺陷擋住，本版一併修正：
  - 上傳的 bundle 多解了一層 `staging/`，服務找不到執行檔（BUG-120）。
  - 服務以錯誤的設定名稱傳 port，server 改聽 54321，精靈的啟動檢查因此失敗（BUG-121）。
  - 若 pre.5 曾在某台主機留下 `~/.local/bat-server/staging/`，用 pre.6 重跑精靈即會自動清除並裝成正確佈局；重跑時也會重新啟動已在跑的舊服務。
- **配置（Profile）對話框加寬**：remote 卡片展開後不再只用右半邊；「遠端 AI 工具」改為卡片排列，寬視窗可並排多欄，窄視窗自動縮回（BUG-122）。
- SSH 精靈認證失敗（`permission-denied`）時，現在會顯示「修改 SSH 設定」並回到主機設定步驟。

## [0.6.0-pre.5] — 2026-10-14

### Added
- **SSH 設定精靈**：選 `~/.ssh/config` 的 alias 現在可以完整走完（使用者 / Port / IdentityFile / ProxyJump 由 ssh config 決定）；也可以手動輸入 `user@host:port`。

### Fixed
- **Cache History 成本修正**：總計不再重複加總（先前可能高估 45%–77%），Haiku 5.5 依每次呼叫的 prompt 長度分段計價，Sonnet 5.5 cache read 改為官方 0.05x。
- 自訂 CLI Agents（Settings → Custom CLI Agents）的新增 / 移除先前從未寫入磁碟，重啟後會消失 —— 已修正。
- 本機派工 helper（`bat-terminal`）偶爾把其他分頁的輸出誤判為「分頁已建立」，造成派工遺失（BUG-114）；連線被拒時改為立即顯示原因，不再等到逾時。
- detached workspace 視窗內新增 / 關閉 / 改名的終端，會正確存回原視窗；關閉視窗前會先存檔。
- 設定精靈：跳回前面步驟時會回收本次建立的資源，且可以真的重新修改設定；「Use existing」但沒有容器時重試不再卡住；錯誤畫面改為依介面語言顯示。
- remote profile 連線失敗對話框改為依介面語言顯示（英 / 繁中 / 簡中）。
- 同時建立多個 remote profile 時可能出錯或遺失資料 —— 改為依序寫入。
- remote server 自簽憑證的有效期改為實際 10 年（先前誤為 365 天；用戶端以指紋驗證，既有連線不受影響）。
- 啟動早期就崩潰的情況現在也會寫入日誌，方便回報問題。
- 本機以 snapshot 版號打包時下載 server bundle baseline 會失敗（BUG-115）。

### Changed
- **內嵌 Claude Code CLI 升級到 2.1.296**，新增 **Haiku 5.5** 模型。
- 移除未使用的 `better-sqlite3`，`sharp` / `@img` 不再打包進安裝檔與 server bundle（安裝檔與 server bundle 變小）。
- server bundle 不再含指向建置機路徑的 symlink；macOS server bundle 最低需求 macOS 13.5。
- CI：新增型別檢查關卡；GitHub Actions 升級到原生 Node 24 版本；Linux runner 固定 `ubuntu-24.04`，server bundle 的 macOS runner 改為 `macos-15`。

## [0.6.0-pre.4] — 2026-10-13

### Fixed
- 啟動時忽略 Settings 中的日誌開關與等級（同 BUG-119 根因），已修正
- 終端分頁內的 helper（`bat-terminal` / `bat-notify`）在 `--runtime=<N>` 實例中會找錯憑證，改為依實際資料目錄解析

### Changed
- **資料目錄統一為 `BetterAgentTerminal`**（BUG-119）：日誌、Crashes、snippets 不再寫到小寫的 `better-agent-terminal/`；首次啟動自動複製 / 合併 `Local State`、`snippets.json`、`message-archives/`，`--runtime=<N>` 實例整個目錄改名，舊目錄保留不刪。升級前請先關閉舊版，不要同時執行新舊兩版（細節見 `release-note.md`）
- macOS 仍只提供 Apple Silicon（arm64）版，不支援 Intel Mac（自 v0.6.0-pre.3 起）
- README 更新：版本 badge、技術堆疊、發行流程、資料與日誌路徑

## [0.6.0-pre.3] — 2026-10-13

### Fixed
- **macOS 啟動即崩潰**（BUG-116）：語音模組 `@kutalia/whisper-node-addon` 的 binary 目錄命名與套件內部尋找的路徑不一致，載入失敗導致 app 無法開啟。改為延遲載入並相容兩種目錄名；語音模組不可用時只影響語音輸入，不再拖垮整個 app。
- **macOS / Linux 打包版缺內嵌 claude**（BUG-118）：打包時非 Windows 平台會排除 `.exe`，內嵌 claude 指向的檔案不存在。改用隨套件打包的平台專用 binary；找不到時顯示列出搜尋路徑的明確錯誤。
- 簡繁轉換（opencc）改為使用時才載入，縮短啟動時間。

### Changed
- **不再支援 Intel Mac**：macOS 只提供 Apple Silicon（arm64）版 `BetterAgentTerminal-<版號>-arm64.dmg`；先前的 Intel dmg 內含的原生元件實際上是 arm64，無法使用（BUG-117 / D136）
- CI 在 macOS / Linux 打包後檢查產物：所有原生 binary 的架構、內嵌 claude 是否存在且架構正確、語音模組 binary 是否存在。
- `package.json` 新增 `allowScripts`，支援 npm 12 預設阻擋相依套件 install scripts 的行為；postinstall 改以 `@electron/rebuild` 建置 Electron ABI 的 better-sqlite3。

## [0.6.0-pre.2] — 2026-10-05

（依 commit 整理）

### Added
- **可同時連線多個遠端 profile**（PLAN-039）：每個 profile 各自持有連線，最多 8 個；最後一個視窗關閉 15 秒後才斷線（T0462–T0466）
- **遠端塔台派工與 Worker 回報**（PLAN-036）：遠端視窗的塔台可用 `bat-terminal.mjs` 派工、Worker 可用 `bat-notify.mjs` 回報；遠端 server 為每個 PTY 簽發範圍權杖，helper 隨 server bundle 安裝（T0431–T0434、T0447–T0451、T0456）
- 遠端視窗新增「複製遠端路徑」（T0438）
- 拖放檔案到終端時插入加引號的路徑（T0439）
- 在遠端視窗的 prompt 輸入本機路徑時提示（T0440）
- 遠端 PTY 達上限時顯示提示，不再是空白終端（T0424）

### Fixed
- 開啟外部連結 / 檔案的安全限制：只開 http(s)、執行檔需確認、每個視窗都有導覽保護（BUG-105，T0457 / T0458 / T0460 / T0461）
- 遠端連線：重連沿用已釘選的 client 與指紋、連線成功才替換、載入失敗時釋放（BUG-096，T0419 / T0430 / T0442）
- Docker：主機埠只綁 `127.0.0.1`，偵測舊版對外開放的容器（BUG-097，T0418 / T0427 / T0428）
- 設定精靈：取消時回收失敗的步驟、只回收本次建立的資源、Docker 重試重新啟動本次建立的容器（BUG-099 / BUG-100 / BUG-111，T0426 / T0444 / T0452）
- 拖放檔案路徑、Claude 面板圖片附件、`/snippet` 提示（BUG-107 / BUG-108 / BUG-109，T0435 / T0436 / T0441）
- 遠端視窗未連線時不改在本機執行（BUG-110，T0443）
- detached 工作區視窗綁定父視窗的 profile、讀取父視窗的工作區資料（BUG-112 / BUG-113，T0446 / T0453）
- client 心跳檢查 pong、SSH tunnel 本機埠衝突時重試一次（T0455 / T0465）

### Changed
- SSH 設定精靈只保留 tunnel 模式（BUG-098，T0425）
- 移除未使用的 `worktree:merge` 通道（BUG-106，T0417）

## [0.6.0-pre.1] — 2026-10-05

（依 commit 整理）

### Added
- **遠端視窗功能補齊**（PLAN-036）：WSL / SSH / Docker 遠端視窗的終端、Claude 面板、Git / GitHub / worktree、檔案與圖片功能改由遠端 server 處理（T0388–T0406）
- **遠端 AI 工具偵測與安裝**（PLAN-037）：遠端工具面板列出 claude / codex 等工具的安裝狀態，可在遠端視窗內一鍵安裝，設定精靈完成頁與配置卡片都有入口（T0408–T0415）
- Claude 面板未登入時顯示登入引導（T0402）
- 終端重新連上時重播先前的輸出，不重新啟動 agent（T0403）
- 遠端視窗的 shell 清單依遠端作業系統列出，WSL 工作區預設資料夾（T0393）
- 遠端 server 回收無人使用的 PTY 並設上限（BUG-103，T0404）

### Fixed
- WSL 設定精靈：沒有 distro 被誤判為沒裝 WSL、linger 使用者與 unit 路徑、重試時不再 rollback、網路模式偵測、server port 避開本機 RemoteServer、TLS 指紋擷取逾時、每個 distro 保持一條 wsl.exe 連線（BUG-086 / 087 / 089 / 090 / 091 / 092，T0378–T0384）
- SSH 設定精靈：服務設定檔與 bundle 上傳改用絕對路徑、經 tunnel 驗證遠端 server（BUG-088 / BUG-093，T0379 / T0387）
- 遠端 server 缺少 profile / settings 處理、連線失敗原因分類（BUG-094，T0385）
- Claude 面板的中斷在遠端視窗無效（BUG-095，T0392）
- Terminal Server 重啟後舊 PTY 的結束事件誤關新分頁（BUG-101，T0394）
- Linux 不再強制使用 `en_US.UTF-8` locale（BUG-102，T0398）
- 遠端安裝 codex 不再卡在互動提示（BUG-104，T0415）
- 遠端視窗的路徑參數改依遠端主機解析（BUG-105，T0416）
- 以系統管理員身分執行 BAT 時不自動啟動 codex daemon（BUG-085，T0377）
- 本機打包的版號改以 `package.json` 為準（T0376）

## [0.5.9-pre.4] — 2026-10-04

（依 commit 整理；條目自原 `[Unreleased]` 段移入）

### Fixed
- fix(pricing): the Cache History cost view prices Claude 5 models. `claude-opus-5-5`,
  `claude-fable-5-1`, `claude-sonnet-5-5` and the legacy `claude-opus-5` / `claude-opus-4-8` /
  `claude-sonnet-5` / `claude-fable-5` matched no pricing rule and showed `—`; they now use the
  official per-MTok prices, including the lower cache-read rate of Opus 5.5 (0.05x) and Fable 5.1
  (0.025x) — the old fixed 0.1x would have overstated their cache-read cost 2x / 4x. The pricing
  table moves from two inline copies (Claude and Codex panels) into `src/lib/model-pricing.ts`,
  with unit tests locking every existing 4.x / 3.x price. Settings → default effort no longer
  labels `max` as "(Opus only)" (CLI 2.1.289 supports `max` on all Claude 5 models).
  (refs: BUG-084, T0374)
- fix(claude): Claude panel explains "CLI too old" model rejections. The server rejects a model
  the Claude Code CLI is too old for with `API Error: 400 ... "error_code":"claude_code_version_too_old"`
  (e.g. `Claude Code 2.1.113 does not support this model; version 2.1.280 or newer is required`);
  BAT showed only the raw JSON. The assistant text and the `claude:error` message now get a hint
  naming both versions and the way out (upgrade BAT, or Settings → Advanced → Claude Runtime →
  system and upgrade the system claude), at most once per turn. Classification is a pure renderer
  helper (`src/lib/claude-error-classify.ts`); the `claude:error` channel is unchanged. Also:
  the system-runtime health threshold `HEALTHY_MIN` is raised 2.1.111 → 2.1.280 (Opus 5.5
  minimum), so an older system claude now triggers the `version-warning` toast; the embedded
  runtime additionally gets `DISABLE_UPDATES=1` (CLI 2.1.289+ refuses even a manual
  `claude update`, so the binary inside `app.asar.unpacked` cannot be renamed — BUG-059), for
  Agent sessions resolved to embedded / fallback-to-embedded and for claude-cli terminals in
  embedded mode, never for system runtime; and the model dropdown no longer lists SDK aliases
  (`opus`, `fable`, `sonnet`, `haiku`) whose `resolvedModel` is already a built-in entry, and
  closes the CLI process it spawns to read the model list. (refs: BUG-084, T0372)
- fix(claude): the embedded Claude Code CLI is bumped to 2.1.289 (`@anthropic-ai/claude-code`
  `^2.1.111` → `^2.1.289`; Agent SDK stays `^0.2.111`). The bundled 2.1.113 was rejected
  server-side for `claude-opus-5-5` / `claude-fable-5-1` (`claude_code_version_too_old`). The
  built-in model list now leads with `claude-opus-5-5`, `claude-fable-5-1` and
  `claude-sonnet-5-5` (native 1M context, no `[1m]` variants); the SDK-supplied model list is
  read from the embedded/system CLI instead of the SDK's own bundled binary; queries use
  `thinking: { type: 'adaptive' }`; and the `release.yml` desktop build job moves from Node 20
  to Node 24 (claude-code 2.1.289 requires node >= 22). (refs: BUG-084, T0371)
- fix(codex): Codex connection retries no longer show up as errors. Codex 0.160 reports transport
  retries while the turn is still running — a top-level `error` event `Reconnecting... n/5 (...)`
  and an `item.type="error"` `Falling back from WebSockets to HTTPS transport...` — and BAT
  forwarded both as `claude:error`, so a brief network hiccup showed a red `Error:` and turned off
  the streaming indicator mid-turn. These messages (and the existing `Codex is ignoring ...` config
  warning) are now matched by `isCodexTransientNotice()` in `src/lib/codex-error-classify.ts`,
  logged, and shown as a system notice — the first reconnect / fallback notice of each turn only,
  so the changing retry counter does not flood the chat. `turn.failed` and any other error still
  go to `claude:error` unchanged. (refs: BUG-083, T0370)
- fix(codex): the Codex panel no longer reports config warnings as errors. Newer Codex CLIs emit
  `item.type="error"` for unrecognized `~/.codex/config.toml` keys (`Codex is ignoring ...`) while
  the turn keeps running; BAT forwarded these as `claude:error`, so every turn opened with a red
  `Error:` and the streaming indicator went out early. They are now logged and shown once per
  session as a system notice. Two known Codex failures also get an actionable hint after the raw
  error: `Error loading config.toml` (the Codex in use cannot read a value written by a newer
  Codex — names the key, e.g. `service_tier`) and `requires a newer version of Codex` (names the
  model); both suggest upgrading BAT or pointing `BAT_CODEX_BIN` at a newer `codex`. Classification
  is a pure renderer helper (`src/lib/codex-error-classify.ts`); the `claude:error` channel is
  unchanged. (refs: BUG-083, T0367)

### Changed
- feat(codex): BAT now runs the newest Codex CLI it can find instead of preferring PATH. It
  compares `codex --version` of the embedded binary, the official installer
  (`%LOCALAPPDATA%\Programs\OpenAI\Codex\bin\codex.exe`), every Codex Desktop App build
  (`%LOCALAPPDATA%\OpenAI\Codex\bin\<hash>\codex.exe`) and `codex` executables on PATH (npm
  `.cmd`/`.ps1` shims still skipped; installer / Desktop App locations are Windows-only), and on a
  tie prefers the embedded one. A newer Codex can write `~/.codex/config.toml` values an older
  binary fails to parse, which used to break sessions when BAT fell back to its embedded copy.
  Candidates whose version cannot be read are skipped (all unreadable → embedded); versions are
  cached per binary path + mtime for the life of the process. `BAT_CODEX_BIN` still overrides the
  choice and is never compared. Each Codex session shows the chosen runtime once as a system
  notice (`Codex CLI <version> (<source>)`), and all candidates are logged. The Codex panel now
  loads the model list on mount so the effort filter applies immediately, and switching to a
  model that does not support the current reasoning effort changes it to that model's default
  effort (or the supported level closest to `medium`). (refs: BUG-083, T0373)
- feat(codex): the Codex model list now comes from the Codex CLI's own
  `$CODEX_HOME/models_cache.json` (default `~/.codex`), read-only: entries with
  `visibility: "list"` in `priority` order, shown under "Codex Agent" in the model picker. If the
  file is missing or unreadable BAT silently falls back to its built-in list, which drops `gpt-5.4`
  and `o3` (ChatGPT accounts get "not supported when using Codex with a ChatGPT account") and adds
  `gpt-6-luna`, `gpt-5.6-terra` and `gpt-5.6-luna`; the default model stays `gpt-5.5`. Codex
  reasoning effort gains `max` and `ultra` (`ultra` is listed by `gpt-5.6-terra` in the cache;
  SDK `persistent` is left out because no model lists it), and the effort dropdown only offers
  levels the selected model supports when that is known. (refs: BUG-083, T0370)
- deps(codex): bump the embedded `@openai/codex-sdk` (and `@openai/codex` + platform packages)
  from 0.124.0 to 0.160.0. The 0.160 platform packages moved the native binary to
  `vendor/<triple>/bin/codex[.exe]` (plus `codex-package.json`, a `codex-path/` helper dir with
  `rg`, and `codex-resources/`); BAT's embedded-binary lookup hard-coded the old
  `vendor/<triple>/codex/` path and would have stopped finding it. Resolution now lives in a pure
  helper (`electron/codex-bundled-path.ts`) that mirrors the SDK's `resolveNativePackage()` and
  accepts both layouts. When the embedded binary is used, its helper dir is prepended to the
  child `PATH` (the SDK only does this when it resolves the binary itself, and BAT always passes
  `codexPathOverride`). Every Codex instance also passes `check_for_update_on_startup=false`.
  Binary selection order (`BAT_CODEX_BIN` → PATH → embedded), the model list and effort levels
  are unchanged. The win32-x64 platform package grows from ~213 MB to ~430 MB unpacked, so
  installers get larger. (refs: BUG-083, T0369)

## [0.5.9-pre.3] — 2026-10-04

（依 commit 整理；條目自原 `[Unreleased]` 段移入）

### Fixed
- fix(server-bundle): the setup wizard's runtime fallback download could never succeed. The
  default base URL (`DEFAULT_RELEASE_BASE_URL` in `src/lib/arch-normalize.ts`, and the two copies
  in `scripts/fetch-baseline-tarball.mjs`) used the owner `anthropics`, under which the repo
  does not exist, and no `server-bundle-v*` release had ever been published — the desktop
  workflows only kept the baseline as an Actions artifact. The owner is now `gowerlin`, and
  `pre-release.yml` / `release.yml` publish the same run's `server-bundle-baseline` artifact
  (3 arch tarballs + `.sha256` sidecars + `manifest.json`) as a `server-bundle-v<version>`
  prerelease right after the desktop release step, on the same commit. URL format, manifest
  schema, tarball naming and the `BAT_SERVER_BUNDLE_BASE_URL` override are unchanged;
  `build-server-bundle.yml`'s manual tag line stays as a fallback. Arches the installer does not
  embed (e.g. a Windows host targeting an arm64 SSH server) previously always hit a 404.
  (refs: BUG-071, T0365, D120)

### Changed
- chore: remove leftover `[T0215-DEBUG-REMOVE]` diagnostics from the PTY write path
  (`scripts/bat-notify.mjs`, `electron/pty-manager.ts`, `electron/terminal-server/server.ts`).
  The terminal server no longer writes a stderr line on every `pty:write`, and `bat-notify`
  no longer dumps the `writeResp` payload on every notify. Error reporting via
  `writeWithResult` `{ ok, reason }` and the `Error: PTY write failed: <reason>` path is
  unchanged. (refs: T0363, BUG-050, T0215)

## [0.5.9-pre.2] — 2026-09-02

（依 commit 整理；條目自原 `[Unreleased]` 段移入）

### Fixed
- fix(terminal): the agent prompt argument is now quoted with the rules of the target shell
  instead of always POSIX. `ShellFamily` had been wired into `buildAgentPromptCommand` but was
  only consumed by `resolveClaudeBaseCommand`; the prompt itself still went through a private
  POSIX-only helper in `electron/main.ts`, so a prompt containing `'` was escaped as `'\''` —
  not a valid escape in PowerShell, which is the common Windows case. The new
  `quoteArgForShell()` in `src/utils/shell-quote.ts` handles posix (`'\''`), pwsh (doubled
  quote) and cmd (`CommandLineToArgvW` backslash rules) separately. The safe-character fast
  path is byte-identical to the removed helper, so existing dispatch prompts are unchanged, and
  `agentCustomArgs` is still passed through without re-quoting. On cmd, `%` is deliberately left
  alone: `%%` folds back to `%` only in batch files, so doubling it would corrupt ordinary text
  such as `100% done`; escaping `%VAR%` on an interactive cmd.exe command line is not possible
  and is documented as a cmd limitation. Design skeleton contributed by the community in PR #19;
  its `cmd` branch was reimplemented here. (refs: T0362, PR #19, PR #18)

## [0.5.9-pre.1] — 2026-09-01

（依 commit 整理；條目自原 `[Unreleased]` 段移入）

### Fixed
- fix(ct): unify the work order ID grammar to `^(?:[A-Z]{2,4}-)?T\d+$` across the whole
  dispatch chain, so cross-project / delegate work orders (`CP-T0113`, `CT-T001`) can be
  dispatched through the structured `--skill` + `--workorder` path instead of only through
  free-text `--prompt`. Four components previously disagreed on the format; `scripts/bat-terminal.mjs`,
  `electron/main.ts` (`buildControlTowerSkillPrompt`) and `src/types/control-tower.ts`
  (`filenameToId` / `filenameToTitle` / `isWorkOrderFile`) now share one grammar. The Control
  Tower panel also stops ignoring `CT-T####` files. (refs: BUG-082, T0360)
- fix(ct): `scripts/migrate-ct-frontmatter.mjs` was the fifth, previously-missed copy of the
  work order ID grammar — it recognised only `CT-T####` and bare `T####`, so `CP-`/`KEEN-`
  style prefixes were silently skipped during migration. It now shares the T0360 grammar
  `(?:[A-Z]{2,4}-)?T\d+` via a single in-file `WORKORDER_ID_PREFIX` / `WORKORDER_ID_HEAD`
  declaration, with sibling pointers to the other three sites. BUG / PLAN / EXP ID rules and
  the script's CLI behaviour are unchanged. (refs: T0361, BUG-082, T0360)

### Changed
- `scripts/bat-terminal.mjs` now prints a stderr hint when `--workspace` is omitted, naming
  `--workspace "$BAT_WORKSPACE_ID"` as the fix. Advisory only — allocation behaviour and exit
  codes are unchanged. (refs: T0360)
- External terminals now leave a diagnosable trail when a requested workspace is not found.
  `workspaceStore.addExternalTerminal()` emits a `[T0361] Workspace miss` debug log naming the
  requested id, the workspace actually landed in, and the terminal id; the `[T0130] External
  terminal added` log in `src/App.tsx` now prints the landed workspace alongside the requested
  one instead of only the requested one, which previously made an unknown id look like it had
  been honoured. Observation only — workspace resolution, the silent fallback to the active
  workspace, and all return values are unchanged. (refs: T0361, T0360, T0137, BUG-031)

## [0.5.8] — 2026-05-24

（依 commit 整理）

> 這段期間 tag 為 v0.5.x，`package.json` 版號仍為 0.4.1 / 0.4.2（安裝檔版號由 CI 依 tag 決定）；CHANGELOG 的 `[0.4.2]` 段所列內容實際分散在 v0.5.0-pre.2–v0.5.8 發佈。

### Fixed
- 指揮塔可解析首字大寫的 bug tracker 區段標題

### Changed
- `package.json` 版號同步為 0.4.2

## [0.5.7] — 2026-05-23

（依 commit 整理）

### Fixed
- 指揮塔支援 `ABANDONED` 工單狀態，視為已結束（T0359，CP-T1148）

### Changed
- 以 Claude 塔台實測 yolo 模式的 `--submit`（BUG-081，T0358）

## [0.5.6] — 2026-05-17

（依 commit 整理）

### Fixed
- `bat-notify --submit` 在預填文字之後延遲送出 Enter，避免 yolo 模式送出時文字還沒寫完（BUG-081，T0357）

## [0.5.5] — 2026-05-17

（依 commit 整理）

### Fixed
- `bat-notify --submit` 的 Enter 改經視窗內的鍵盤事件送出

## [0.5.4] — 2026-05-17

（依 commit 整理）

### Fixed
- `bat-notify --submit` 改以按鍵（keypress）方式送出 Enter

## [0.5.3] — 2026-05-15

（依 commit 整理）

### Fixed
- 遠端 claude-cli 派工會套用 Settings 的 `claudeRuntime.customPath`（PR #18，@RicoChen727）
- `claudeRuntime.customPath` 含 shell 特殊字元時拒絕使用（T0355，BUG-080）
- claude-cli 啟動命令依目標 shell 加引號（T0356，BUG-080）

## [0.5.2] — 2026-05-15

（依 commit 整理）

### Fixed
- GitHub 面板找不到 `gh` CLI 的問題：改為解析 `gh` 的實際路徑（BUG-079，T0352 / T0353）

### Changed
- GitHub 面板補齊簡體中文翻譯

## [0.5.1] — 2026-05-07

（依 commit 整理）

### Fixed
- `bat-terminal.mjs` 以 `--skill --workorder` 派工時，「Terminal created」訊息不再印出 `null`（T0110，BUG-020）

## [0.5.0-pre.2] — 2026-04-28

（依 commit 整理）

> 這段期間 tag 為 v0.5.x，`package.json` 版號仍為 0.4.1 / 0.4.2（安裝檔版號由 CI 依 tag 決定）；CHANGELOG 的 `[0.4.2]` 段所列內容實際分散在 v0.5.0-pre.2–v0.5.8 發佈。

### Added
- **設定精靈錯誤處理全面整修**（PLAN-032）：等待輸入的步驟改為中性的「等待輸入」狀態、錯誤改顯示有標題與說明的面板並提供對應的恢復動作、步驟前置檢查（T0330–T0341；細節見 CHANGELOG `[0.4.2]` 段）
- **指揮塔面板改為優先讀取工單 / BUG / PLAN 的 YAML frontmatter**（PLAN-034，T0344–T0346）；狀態無法辨識時標示為無效，不再誤顯示為 PENDING（BUG-077）

### Fixed
- 設定精靈：WSL linger / systemd 失敗、Docker daemon 未啟動、SSH 主機設定步驟一開始就顯示失敗、錯誤碼在畫面上遺失（BUG-072 / BUG-073 / BUG-074 / BUG-076，T0335–T0339）
- 指揮塔 drift 紀錄移到主程序寫入（BUG-078，T0348）

## [0.4.3] — 2026-04-27

（依 commit 整理）

### Added
- **設定精靈改版**（PLAN-030）：WSL / Docker / SSH 設定精靈改為垂直步驟列（stepper），步驟與說明左右兩欄並排、各自捲動，對話框加寬（T0307、T0309、T0311、T0312）
- **配置（Profile）進階類型改為分類下拉選單**（BUG-070，T0306）
- **遠端 server bundle 發佈機制**（PLAN-031）：安裝檔依平台內建 server bundle baseline，缺少的架構改從 GitHub Release 下載並以 SHA-256 manifest 驗證；精靈自動偵測遠端架構，WSL / SSH / Docker 的「安裝 server bundle」步驟改用同一套分發流程（T0313–T0327）

### Fixed
- **塔台派工的 shell 偏好與 MSYS 路徑改寫回歸**（BUG-075）：Worker prompt 帶 `MSYS_NO_PATHCONV`，避免 Git Bash 把參數中的路徑改寫；派工流程不再綁定特定 agent（T0329 研究，修正 T0341 / T0343）

### Changed
- 前端單元測試改用 vitest + jsdom + React Testing Library（T0307b）
- server bundle 建置 workflow 支援多平台並產生 manifest（T0315）

## [0.4.2] — 2026-05-23 — Control Tower Status Parsing + Setup Wizard UX

### Fixed
- fix(ct): support `ABANDONED` as a final/inactive workorder status for `T####` and `CP-T####` Control Tower workorders (refs: T0359, CP-T1148).
- fix(bat-terminal): clarify "Terminal created" stdout message; no longer prints "null" in --skill --workorder mode (refs: BMad-Guide T0110, 專案A BUG-020)

### Added
- **PLAN-032 — Setup Wizard 錯誤 UX 全面整修**
  Setup Wizard（WSL / Docker / SSH）的失敗處理從「丟一行紅字 + Retry」升級為結構化的可恢復 UX：
  - **`awaiting-input` 狀態**：等待使用者輸入的 step（選 distro / 選 container / 設定 host 等）改用中性藍 `awaiting-input` 狀態，不再進場閃現「失敗」UI。
  - **`WizardErrorMapper`**：4-stage error resolver（exact errorCode → step-scoped regex → platform-wide regex → fallback），把 raw 錯誤翻譯成有標題、body、可展開原始錯誤的 friendly 面板。
  - **`WizardPreflight`**：每個 step 可宣告 preflight check（如 Docker daemon 可達性 / WSL service 狀態），失敗會直接 short-circuit 為 mapped error，不必跑進 step 才爆。
  - **`WizardRecoveryAction` 7 種 kinds**：`retry` / `fixed-and-retry` / `open-link` / `edit-config` / `skip` / `cancel` / `custom`，按 entry 量身訂制最合適的恢復路徑。
  - **6 個 baseline error mappings**：Docker daemon 未啟動、WSL linger 失敗、WSL service 啟動逾時、WSL 未安裝、SSH 認證失敗、SSH 主機名稱為空。
- **PLAN-007 Phase 1–5 — Remote dev support across four environments**
  (`local`, `wsl-linux`, `docker-linux`, `ssh-linux` / `ssh-darwin`). BAT
  terminal now drives AI agents in a remote BAT server installed via a
  unified setup wizard that installs the bundle, registers the service,
  pins the TLS fingerprint, and verifies connectivity end-to-end.
- **SSH deployment** — full SSH wizard with `~/.ssh/config` alias detection,
  key-based authentication (with permission-denied recovery), tunnel mode
  (default, NAT-friendly) and direct mode (advanced), and a multi-arch
  server bundle matrix covering `linux-x64`, `linux-arm64`, and
  `darwin-arm64`. Backed by `SshTunnel` with exponential-backoff
  reconnect (1s → 2s → 4s → 8s → 16s) and `SshPathTranslator` for
  cross-OS chat-context attachments (Windows client → linux/darwin server).
- **Setup wizard rollback contract (C-3, best-effort)** — every wizard step
  registers a rollback handler; on failure or cancellation, the runner
  walks completed steps in reverse and invokes each handler. Profiles are
  **not** persisted unless the wizard reaches `done` cleanly. Coverage:
  `tests/wizard-rollback.test.ts` + `tests/wizard-rollback-cross.test.ts`.
- **ProfileCard UI (C-7)** — ProfilePanel refactored to a list of
  `ProfileCard` components with a per-environment **Details** slot. Each
  card surfaces the bound profile, `targetOS`, pinned TLS fingerprint, and
  a **Re-run wizard** entry point. Consistent UI across local / WSL /
  Docker / SSH cards.
- **Server bundle CI workflow** —
  `.github/workflows/build-server-bundle.yml` now ships server bundle
  artifacts independently of the desktop release pipeline. Three platform
  matrix entries (`linux-x64`, `linux-arm64`, `darwin-arm64`) publish
  `bat-server-<platform>-v<version>.tar.gz` per release.
- **Cross-environment overview docs** —
  `docs/remote-dev-overview.md` (decision tree, comparison table, common
  concepts) plus `docs/plan-007-release-checklist.md` (release engineer
  pre-flight checklist covering all four environments and the rollback
  contract).

### Changed
- **ProfilePanel** rewritten as a list of `ProfileCard` rows with per-env
  details slot, replacing the previous flat key/value layout. Editing flow
  routes through the matching wizard via the **Re-run wizard** button.
- **PathTranslator framework** — new abstraction with five concrete
  translators (`IdentityTranslator` for `local` and undefined-target
  profiles, plus `WslPathTranslator`, `DockerPathTranslator`, and
  `SshPathTranslator` for the remote environments). Pure functions over
  profile metadata, individually unit-tested.
- **RemoteClient middleware** — gained an SSH tunnel chain hook so the SSH
  transport can reuse the same reconnect / fingerprint-pin / health-check
  pipeline as the WSL and Docker transports.

### Changed
- **4 個 input-flavor wizard steps 統一 `kind: 'input'`**
  `configure-ssh-host`、`pick-wsl-distro`、`pick-container`、`configure-mounts` 在 runner 進場直接流轉到 `awaiting-input`，取代以往「先短暫 running 才閃成 failed」的舊路徑。
  - 例外：`configure-mounts` 採 native folder picker（`electronAPI.dialog.showOpenDialog`），不走 `requestChoice`，但仍標 `kind: 'input'` 維持視覺契約。

### Fixed
- **BUG-072** — WSL 啟用 systemd lingering 失敗時，現在會跳「我已執行 `loginctl enable-linger`，重試」的 fixed-and-retry 引導；同時新增「WSL service 啟動逾時」（含 `journalctl` 提示）與「找不到 WSL2」（含 MSFT 安裝指南連結）兩個 mapped errors。
- **BUG-073** — Docker wizard 偵測不到 daemon 時，新面板會提供「下載 Docker Desktop」連結 + 「我已啟動，重試」按鈕，不再只是丟原始 pipe error。
- **BUG-074** — SSH wizard 第一個 `configure-host` step 不再開場就閃現紅 X / Retry / Skip。空值送出時改用 `ssh-configure-host-empty` mapped error（嚴格 2-action set：`修改 SSH 設定` + `取消`，不誤導 retry）。
- **BUG-076** — `SetupWizardShell` 的 mapped error 解析改為優先採用 `WizardRunner` 在失敗瞬間 ship 的 `mappedError`，避免在 render 時重新解析時掉 `errorCode` — 修復 errorCode-only registry entries（如 `wsl-not-installed`）會 fall through 到「步驟發生錯誤」fallback 的 bug。
- **BUG-060 — YOLO chained-shell preference loss** — fixed in session 31
  (commit `fad2978`). Worker chained-shell preference no longer drops on
  successive YOLO mode workorders.

### Tests
- 17 new unit tests covering input-kind contract（T0340，4 個 input step 各自驗證 `kind: 'input'` + `awaiting-input` 流轉）。
- 16 integration tests covering transition matrix + 6 mapped error panel renders（T0338 transitions matrix + T0334 docker-daemon visual snapshot + T0341 補完 5 個 mapped error visual snapshots）。
- Total unit suite：326 tests across 26 files。

### Known issues
- **BUG-061 — `CodexAgentPanel.tsx` baseline TypeScript errors** — pre-existing
  baseline `tsc` errors in `CodexAgentPanel.tsx` are surfaced by the
  `feature/plan-007-remote-dev` branch but **do not affect runtime**. They
  are dev-only and tracked separately; PLAN-007 explicitly excludes their
  cleanup from scope.

## [0.4.1] — 2026-04-26 — PLAN-007 Patch Chain: Remote Dev Hardening

Patch release on top of v0.4.0 closing the seven follow-up BUGs (BUG-062 ~ BUG-068) raised against PLAN-007 remote-dev. All fixes preserve TypeScript baseline (36 errors, all pre-existing in `CodexAgentPanel.tsx` per BUG-061) and ship 250+ green unit tests across SSH lifecycle, path translation, wizard rollback, and remote-client middleware.

### Fixed
- **BUG-062** (F-006, T0300): `RemoteClient` `fingerprint-mismatch` handler now early-returns after emitting the failure callback so the WebSocket open path cannot still settle the connection on a pinned-but-mismatched server.
- **BUG-063** (F-007 + EC-009, T0299): SSH child processes (`ssh-tunnel`, `ssh-start-server`, `ssh-auth-probe`) now share `electron/remote/ssh-process-lifecycle.ts::shutdownSshProcess`, providing SIGTERM → SIGKILL escalation with grace + timeout windows so a wedged `ssh` cannot leak past disconnect / reconnect.
- **BUG-064** (F-008, T0301): SSH spawns inject `LANG=C LC_MESSAGES=C LC_ALL=C` via shared `buildBaseSshSpawnEnv()` so stderr matchers see English-only error strings regardless of host locale (auth-probe / tunnel / start-server / bundle-uploader).
- **BUG-065** (EC-004, T0301): `translateInvokeArgs` is now schema-driven through `PATH_ARG_SCHEMA` in `electron/remote/path-aware-channels.ts`, lifting the prior "first string only" limitation. Multi-path channels (e.g. `git:diff-files`, `fs:copy`) now translate every path argument according to the channel’s declared shape.
- **BUG-066** (EC-005, T0300): `WizardRunner.run()` resets `runPromise = null` on failure so a wizard that crashes mid-run (e.g. SSH key auth denied) can be retried without reloading the renderer.
- **BUG-067** (EC-006, T0299): `RemoteClient.disconnect()` is now `async` and awaits `tunnel.stop()` before resolving so the next `connect()` does not race a half-dead SSH forwarder.
- **BUG-068** (EC-007, T0300): `RemoteClient.invoke` freezes the translator reference at the start of the call and reuses it for both args translation and result normalisation, preventing translator swap-races across long-lived `invoke` round-trips.

### Internal
- New shared helper: `electron/remote/ssh-process-lifecycle.ts` (`shutdownSshProcess`).
- New schema table: `PATH_ARG_SCHEMA` in `electron/remote/path-aware-channels.ts` (centralises per-channel path-arg shapes).
- New / extended tests:
  - `tests/ssh-process-lifecycle.test.ts` (new, 6 cases — SIGTERM/SIGKILL/timeout matrix).
  - `tests/path-aware-channels.test.ts` (new + extended, 9 cases — schema-driven multi-path).
  - `tests/remote-client-middleware.test.ts` (extended, 21 cases — fingerprint-mismatch gate + invoke translator freeze).
  - `tests/wizard-runner.test.ts` (extended, 5 cases — failure-retry).
  - `tests/ssh-args.test.ts` (extended, 15 cases — `buildBaseSshSpawnEnv` env injection).
- TypeScript baseline drift: **0** (36 errors pre/post, all in `CodexAgentPanel.tsx` per BUG-061).
- Aggregate suite (v0.4.1 critical + neighbours): **250+ pass / 0 fail**.

### Known
- **BUG-061** — `src/components/CodexAgentPanel.tsx` baseline `tsc` errors persist (dev-only, runtime unaffected). Cleanup tracked separately; out of scope for the v0.4.x line.

## [0.3.1] — 2026-04-23 — Hotfix: Packaged Helper Bundle

Hotfix release addressing BUG-058 (v0.3.0 NSIS installer shipped without two required helper scripts) and adding a build-time guard to prevent future regressions of the same class.

### Fixed
- **BUG-058 packaged NSIS installer missing `_bat-logger.mjs` and `_bat-cert.mjs`** — `package.json` `build.extraResources[0].filter` was a strict whitelist that only included `bat-terminal.mjs` and `bat-notify.mjs`, dropping their ESM relative imports. Switched to glob whitelist `["*.mjs"]` so every top-level `scripts/*.mjs` helper is bundled (commit `a460d8b`).

### Added
- **Build-time fail-fast guard against helper bundle drift** (`scripts/verify-helper-bundle.js`) — statically parses every `scripts/*.mjs` relative `.mjs` import and checks that each target is covered by `package.json` `build.extraResources[].filter`. Missing coverage aborts the build before vite / electron-builder with a pointer to the offending helper and a suggested filter pattern. Wired into `npm run build`, `npm run build:dir`, and `npm run build:release` via `scripts/build-version.js`, plus a standalone `npm run verify:helpers` entry point. Scope is deliberately narrow (top-level `.mjs` + static imports) to keep false positives low (commits `a73a965` + `1009154`).

## [0.3.0] — 2026-04-23 — Multi-Agent Runtime, Supervisor Mode & GPU Voice Acceleration

First production release of the `gowerlin/better-agent-terminal` fork. Consolidates all pre-release work from `v0.0.x` and `v0.2.x` into a stable baseline.

### Added

#### GPU Voice Acceleration (PLAN-004 Phase 1, EXP-GPUWHIS-001)
- **Vulkan-first voice transcription acceleration on Windows and Linux** — zero-configuration GPU acceleration across NVIDIA, AMD, and Intel Arc via `@kutalia/whisper-node-addon` Vulkan backend
- **Runtime GPU detection** (`electron/gpu-detector.ts`) — auto-detects Vulkan-capable GPUs and falls back to CPU gracefully when no supported hardware is present
- **Settings UI toggle** for GPU acceleration with detected-hardware readout
- **Cross-vendor zero-config** — no CUDA SDK install required; any Vulkan 1.3+ GPU works out of the box
- **macOS Metal GPU** — already enabled in earlier pre-release via upstream `whisper-node-addon` prebuilt; unchanged in v0.3.0

#### Build Safety Net (T0243 — BUG-056 prevention)
- **Build fail-fast guard** (`scripts/verify-native-modules.js`) — `npm run build`, `npm run build:release`, and `npm run build:dir` now abort before vite build / electron-builder if required native modules (`@kutalia/whisper-node-addon`, `@lydell/node-pty`, `better-sqlite3`) are missing from `node_modules/`. Prevents the BUG-056 class of failure where a squash merge updated `package-lock.json` but stale `node_modules/` shipped a broken installer.
- **CI verify step** — `.github/workflows/pre-release.yml` runs the same guard on all three platform jobs (Windows / macOS / Linux) between `@electron/rebuild` and `build-version.js`.

#### Claude Runtime Selection (PLAN-027)
- **Choose between embedded and system Claude CLI** — BAT now ships with an embedded Claude CLI but also lets you opt in to your system-installed `claude` binary
  - **Where**: `Settings → Advanced → Claude Runtime`
  - **Why**: Use bleeding-edge Claude CLI features (new models, new effort levels) without waiting for a BAT release
  - **Safety net**: Automatic fallback to embedded if the system runtime fails health checks (toast notifies you with the degraded reason)
  - **Custom path**: Point to any absolute path to a `claude` binary instead of PATH lookup
  - **Scope**: Changes apply to new sessions and new terminals only; existing sessions continue on their original runtime
- **Windows note**: `npm install -g` produces `.cmd` / `.bat` shims that are intentionally not detected (Node 20+ spawn restrictions). Install via the Anthropic official installer so `claude.exe` lands in `%USERPROFILE%\.local\bin\`.
- **Cross-platform install + troubleshooting playbook**: `docs/plan-027-cross-platform-verification.md`

#### Multi-Agent Runtime (Phase 0 + Phase 1)
- **Universal agent registry** — Provider-based architecture supporting Claude Code, Gemini CLI, GitHub Copilot CLI, Codex CLI, and any user-defined custom CLI
- **Agent runtime module** (`electron/agent-runtime/`) with `AgentDefinition`, `AgentProvider`, and `AgentCapabilities` types
- **9 built-in agent definitions** with correct launch commands, sandbox/yolo flag handling, and capability declarations
- **Custom CLI management UI** in Settings panel — add/remove custom CLI agents with name, command, icon, color, and sandbox/yolo configuration
- **Custom CLI persistence** — saved to `{userData}/custom-clis.json`, loaded on app start
- **Dynamic "+" menu** — ThumbnailBar populates agent options from the registry instead of hardcoded list
- **Agent IPC API** — 8 `agent:*` IPC handlers for querying definitions, building launch commands, and managing custom CLIs
- **Frontend agent types** (`src/types/agent-runtime.ts`) with helper functions for capability checking

#### Supervisor Mode
- **Terminal roles** — `TerminalInstance.role` field supports `'worker'` (default) and `'supervisor'`
- **Right-click context menu** on terminal thumbnails to set/remove supervisor
- **Supervisor badge** (👁) displayed on thumbnail and main panel header
- **Golden border** visual indicator on supervisor thumbnail
- **Worker Panel** component — shows all non-supervisor terminals with:
  - Worker name, agent icon, alive/dead status indicator
  - Last few lines of worker output (auto-refreshes every 3 seconds)
  - Quick-send input field to type commands into any worker's PTY
- **PTY output ring buffer** — stores last 50 lines per terminal for supervisor queries
- **Cross-terminal IPC** — `supervisor:list-workers`, `supervisor:send-to-worker`, `supervisor:get-worker-output`
- **One supervisor per workspace** — setting a new supervisor auto-demotes the previous one

#### Launch Improvements
- **`launch.bat`** — one-click compile + launch script for Windows
- **`launch-hidden.vbs`** — VBS wrapper that runs launch.bat with a hidden console window
- **Start Menu shortcut** — launches via `wscript.exe` for a clean desktop experience

### Fixed

#### Performance Optimizations
- **Terminal flickering** — removed double nested `requestAnimationFrame` and `clearTextureAtlas()` call that forced GPU texture rebuild on every visibility toggle
- **Redundant rendering** — removed `terminal.refresh(0, rows-1)` in ResizeObserver callback that duplicated xterm's built-in re-render after `fitAddon.fit()`
- **Triple resize cascade** — removed unnecessary IntersectionObserver that fired extra `doResize()` on visibility change (already handled by `isActive` effect)
- **MutationObserver layout thrashing** — debounced IME textarea position fix with `requestAnimationFrame` instead of running synchronously on every xterm style mutation
- **PTY data flooding** — added 16ms output batching via `enqueuePtyOutput()` / `flushPtyOutputs()` to coalesce rapid PTY data chunks before IPC broadcast
- **Preview cache thrashing** — batched `stripAnsi()` processing (7+ regex patterns) via RAF so all pending data is processed once per frame instead of per-chunk
- **Activity notification storm** — changed `updateTerminalActivity` from array recreation + 500ms throttle to in-place mutation + 2s throttle

#### Bug Fixes
- **defaultAgent persistence** — fixed `settings-store.ts` `load()` method that was stripping `defaultAgent` on every app start via `delete parsed.defaultAgent`
- **BUG-056 packaged NSIS installer missing `@kutalia/whisper-node-addon`** — squash-merging the EXP-GPUWHIS-001 experiment into main updated `package.json` / `package-lock.json` but did not sync the root repo's `node_modules/`, so the NSIS installer shipped without the native module and crashed at startup with `Cannot find module '@kutalia/whisper-node-addon'`. Fixed by reinstating `npm install` + native rebuild in the release flow; combined with the new build fail-fast guard above, this class of regression is blocked going forward.
- **BUG-057 voice transcription forcibly translated to English** — a default-value change inside `@kutalia/whisper-node-addon` (`translate` flipped from `false` to `true` without changelog notice) caused Traditional Chinese (and all other source-language) voice input to be translated to English output. Voice handler now passes `translate: false` explicitly (`electron/voice-handler.ts`) to preserve source-language transcription regardless of the addon's default.

### Changed
- **WorkspaceView** — unified `handleAddAgent()` handler replaces separate per-agent handlers; resolves agent command from registry
- **MainPanel** — capability-based rendering (shows Claude-specific UI only for integrated agents)
- **TerminalThumbnail** — falls back to agent registry for icon/color when preset not found (supports custom CLIs)
- **ThumbnailBar** — props interface expanded with `onSetSupervisor` / `onClearSupervisor` callbacks
- **workspace-store** — added `setSupervisor()`, `clearSupervisor()`, `getSupervisor()`, `getWorkers()` methods
- **pty-manager** — added `getLastOutput()`, `writeToTerminal()`, `isAlive()` methods for cross-terminal communication
- **README.md** — updated with multi-agent architecture docs, supervisor mode docs, custom CLI docs, and updated architecture tree
