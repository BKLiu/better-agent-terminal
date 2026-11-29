---
schema_version: 1
schema_kind: workorder
id: T1003
title: "修 BUG-242：指揮塔面板「▶ 執行」開的 agy Worker 分頁要被當成 agy 分頁（`agentKind` / `agentSessionId`、OSC 7501 狀態、BAT agy plugin 回報），並查 claude 面板派工與分頁權杖角色"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T21:38:42+08:00"
updated_at: "2026-11-29T22:24:24+08:00"
started_at: "2026-11-29T21:42:08+08:00"
completed_at: "2026-11-29T22:24:24+08:00"
session_ids:
  - "2596f0ff-8598-4bf8-a72e-c929a485127f"
target_version: "`0.8.1-pre.8`（CT 6.5.0 正式版前，D583）"
depends_on: []
related:
  - "BUG-242（T1002 W4b-2 BAT 端 FAIL；證據在驗收目錄 `%LOCALAPPDATA%/ct650-accept/results-650/W4b.md`、`W4b/`，唯讀）"
  - "T0992（面板一鍵派工認得 agy、`buildAgyPromptCommand`）、T0988（agy 分頁判定、`agentKindOfPreset`、plugin 回報只收 agy 分頁、`AGY_CLI_OSC7501=on`、`createAgyOscVersionCheck`）、T0995 / BUG-240（`controlTowerDispatchEnv`）、T0993（「以塔台開啟 Antigravity」）、`_reply-2026-11-29-agy-ct-650-bat-requirements.md`（契約 H-1 / H-3 / H-4）"
affects_files:
  - _ct-workorders/T1003-fix-bug242-panel-dispatched-agy-tab.md
  - _ct-workorders/BUG-242-panel-dispatched-agy-tab-not-agy.md
  - src/App.tsx
  - src/components/WorkspaceView.tsx
  - src/utils/control-tower-launch.ts
  - src/lib/
  - src/stores/workspace-store.ts
  - electron/handlers/pty.ts
  - electron/pty-manager.ts
  - electron/terminal-command-handlers.ts
  - electron/preload.ts
  - src/types/
  - electron/__tests__/
  - src/**/__tests__/
  - docs/agent-guide/antigravity-cli.md
  - CLAUDE.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 分支：只在 `ct/T1003` 寫檔（base = 派工當下的 `main`）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-242（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。與 T1004（並行，新分頁選單的 shell 選擇）可能同動 `src/stores/workspace-store.ts`、`electron/pty-manager.ts`、CLAUDE.md：只改自己的段落。"
  - "🔴 先查原因再修：找出面板「▶ 執行」（`pty.createWithCommand` → `terminal:create-with-command`，`src/App.tsx` / `src/components/WorkspaceView.tsx` 各兩處）建立的分頁為什麼不是 agy 分頁（helper 派工的 agy 分頁 W2 是正常的）。修法：讓面板派工的 agy 分頁帶上與 helper 派工相同的 agy 判定來源（例如 `agentPreset` 或主行程既有的同等資訊），使 `agentKindOfPreset`、`agentSessionId`（plugin `session-start`）、Windows `AGY_CLI_OSC7501=on`（`agyOscEnv`，經 `buildPtyEnv`）、`agy --version` ≥ 1.4.0 啟動即 `osc`（`createAgyOscVersionCheck`）都成立。🔴 不放寬「plugin 回報（`origin: 'agy-plugin'`）只收 agy 分頁」的規則；🔴 不改契約 H-1 ~ H-9 的欄位與字串；🔴 不改面板派工的命令字串（`buildAgyPromptCommand`）與 T0995 的 `MSYS_NO_PATHCONV=1`。唯一實作原則：判定只放在一個函式，不在四個呼叫點各自內聯。"
  - "🔴 一併查證（只回報，除非明顯是同一個缺陷）：① claude 面板派工的分頁是否有 `agentKind: claude` / `claudeSessionId` / `agentSessionId`、`blockedDetection: hook`；若同樣缺，判斷是否同一個原因，同因就一起修，否則寫進回報區由塔台決定。② 面板派工分頁的 helper 權杖 `role=tower`（BUG-242〈同時觀察到〉）：查是設計如此還是缺陷（例如 renderer 建立的非 Worker 分頁一律是 tower 角色），只寫結論與依據、🔴 不改權杖角色規則（`HELPER_CHANNEL_ROLES` / `buildLocalHelperEnv`）。③ 分頁標題 `New Terminal`：若 helper 派工的 agy Worker 有 `Antigravity CLI · Worker · T####` 類標題而面板派工沒有，說明差異；改標題要用 `setAutoTitle`，不是本單必做。"
  - "🔴 不變式：本單預期不改 Terminal Server（`electron/terminal-server/`）與 PTY holder；若必須改，回報區明確寫出 holder key 是否改變（塔台據此排 W6；🔴 不得在開發機跑 W6 / 真的安裝程式）。"
  - "🔴 實測：交付版行為以隔離 BAT 實例確認（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime）。可用 `npx vite build` 後的開發版 + `e2e/manual/ct610-driver.ts` 或 T0995 的做法（同一套命令產生函式＋`pty.createWithCommand`）。🔴 若需執行真的 agy：照 CT D953 隔離規則（`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 轉到 `%LOCALAPPDATA%/ct650-accept/agy-home`（已完成首次畫面、已裝 BAT agy plugin），不轉 `APPDATA` / `LOCALAPPDATA`；出現登入提示 → 停下問塔台、🔴 不登入），每輪最多一則簡短訊息，列執行時間；keyring `gemini:antigravity` 前後只記 LastWritten。可以用假的 `agy`（記 argv、送 OSC 7501 / 呼叫 plugin hook）代替真的 agy 做大部分驗證，真的 agy 至少跑一次確認 `agentKind: antigravity` 與 `agentSessionId` = conversation id。從 Git Bash 啟動驅動時先 `unset ORIGINAL_PATH`（T1002〈偏差〉1）。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。新增測試：面板派工 agy 分頁帶 agy 判定（四個呼叫點都經同一個函式，可用 source guard）、plugin 回報被接受、非 agy 面板派工（claude / codex）不變、helper 派工不變。"
  - "🔴 不回歸（R-G003）：面板一鍵派工（T0710 / T0992 / T0995）、helper 派工 agy（T0992 W2：`agentKind` / `agentSessionId` / `--wait-started`）、agy plugin 回報只收 agy 分頁（T0988）、agy 塔台入口與 `agent-menu: ok`（T0993）、BUG-239 env 清單（T0995）逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 BUG 單：修好 → BUG-242 改 FIXED 並附 commit（主 checkout）；`_bug-tracker.md` 由塔台更新，Worker 不改。"
  - "🔴 文件：`docs/agent-guide/antigravity-cli.md` P3 段補一兩句；CLAUDE.md「Antigravity CLI（agy）分頁」節的 P3 那條補一句（T0595，標題不改；CLAUDE.md 已超過 100k，盡量精簡）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫真實 session id、帳號、email、權杖、家目錄真實路徑（寫 `<使用者資料夾>`）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1003 — 修 BUG-242：面板派工的 agy 分頁要是 agy 分頁

## 背景

聯合驗收 T1002 的 W4b-2 BAT 端 FAIL：指揮塔面板「▶ 執行」開的 agy Worker 分頁沒有 `agentKind` / `agentSessionId`，BAT agy plugin 回報被 `ignored`，也沒有 OSC 狀態。helper 派工（W2）正常。CT 6.5.0 正式版與 BAT 對應版本同日發佈，這張要先修好，`0.8.1-pre.8` 再重跑 W4b-2。

## 範圍

- 面板派工的 agy 分頁帶 agy 判定（`agentKind` / `agentSessionId` / OSC / plugin）。
- 查證 claude 面板派工、分頁權杖角色、標題（見 memory_overrides），回報結論。

## 不做

- 改契約欄位與字串、改權杖角色規則、改面板派工命令字串、Terminal Server / holder（除非必要並明確回報）、發版。

## 驗收

- [ ] 原因查證（附 `檔:行`）
- [ ] 面板派工 agy 分頁：`agentKind: antigravity`、`agentSessionId` = conversation id、`blockedDetection: osc`、plugin 回報被接受（隔離實例實測）
- [ ] claude / codex 面板派工、helper 派工不變
- [ ] 查證三項（claude 面板派工、`role=tower`、標題）有結論
- [ ] unit / build / 兩個 typecheck 全綠；〈相關通過案例〉
- [ ] BUG-242 FIXED；docs / CLAUDE.md 更新；是否改到 holder key

## 塔台補充（執行中 #1）

（2026-11-29 22:04，CT 端判定 CT T0597〈給 BAT 的事項〉轉來，BAT D585）

1. **權杖角色升為必交項（仍不實作）**：CT 指出面板「▶ 執行」開的 Worker 分頁拿到 `role=tower` 權杖（沒有 `BAT_TOWER_TERMINAL_ID`），Worker 因此能跑 `--set-role` / 派工 / `--answer`。請在回報區〈權杖角色〉寫清楚：① 角色在哪裡決定（`檔:行`），是否所有 renderer 建立的分頁（「+ 終端」、還原、面板派工）都是 tower；② claude 面板派工是否相同；③ 修法選項（例如面板派工分頁改發 worker 權杖並綁定工作區已宣告的塔台分頁、沒有塔台時給什麼；或維持現狀的理由），每個選項對既有流程（面板派工 Worker 收尾、使用者在該分頁再開 `/control-tower`、T0575 / D149 / D167）的影響與工作量。🔴 本單仍不改 `HELPER_CHANNEL_ROLES` / `buildLocalHelperEnv` / 權杖發放規則：會改權限模型，由塔台交使用者決定後另行處理。
2. **文件**：`docs/agent-guide/antigravity-cli.md`〈已知限制〉「agy 的 `ask_question` 多選交接未支援」一條與 T1002 T7 實測不符（BAT 依 `menu_open` 對 agy 多選選單也代按 Esc，之後送 `U-3：A、C`，塔台解析成功）。請核對程式（`menuEscDecision` 不分單選 / 多選）後改寫這條：BAT 端交接可用；CT 對 agy 多選的作答方式以 CT 規範為準。同步檢查 CLAUDE.md 有沒有同樣的說法。
3. 驗收對照：本單收單後 pre.8 會重跑 W4b-2，CT 只看 `T0003.md`、`get-state-worker.json`（收尾前取）、`conversations.txt`、`bat-log.txt`；本單實測時若方便，以同樣四項整理證據。

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-11-29T22:22:50+08:00
- **branch**：`ct/T1003`
- **base_sha**：`45cda1ee645c0699166547db9400352ce369e9fd`
- **validated_sha**：`82ecef53dc271289400ea793cdfd57e1e90c2c74`
- **head_sha**：`a4bcd32d27348523d2915c3c1fed4aae96018353`（validated 之後只多一個純文件 commit：`docs/agent-guide/antigravity-cli.md` 改寫 agy 多選限制，塔台補充 #1 第 2 點；不影響程式與測試，未重跑關卡）
- **session_id**：2596f0ff-8598-4bf8-a72e-c929a485127f
- **Terminal Server / PTY holder**：未改（`electron/terminal-server/`、`scripts/pty-holder.cjs`、`build/installer.nsh` 都沒動）→ holder key 不變，不需 W6。

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`src/App.tsx` 等存在。C-2：無 `branch` 欄位。
- `CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1003`；`BAT_WORKSPACE_ID` 有設定（僅記錄）。

### 原因查證

1. 面板「▶ 執行」/「補結」四個呼叫點（`src/App.tsx:1112`、`:1133`；`src/components/WorkspaceView.tsx:713`、`:735`，修正前行號）以 `workspaceStore.addTerminal(id)`（沒有 preset）建分頁，再 `pty.createWithCommand` → `terminal:create-with-command`。
2. 該 handler 呼叫 `createWithCommand(ctx, opts)` 不帶 `agentPreset`（`electron/terminal-command-handlers.ts:814`，修正前）；`agentPreset` 只由 `terminal:create-agent-command`（helper 派工）以第 6 個參數傳入（同檔 `:934`），註解明說 raw command mode 不記 agent（BUG-155 / T0639，`:566-570`）。
3. agy 的所有判定都看 PTY 的 `agentPreset`：`PtyManager.isAgyTerminal` / `getAgentKind`（`electron/pty-manager.ts:1720-1727`）、Windows env `agyOscEnv(agentPreset, …)`（`:653`）、啟動即 `osc` 的 `noteAgyLaunch`（`:1664-1679`）、plugin 回報 `reportAgyHookEvent` 對非 agy 分頁回 null → `ignored`（`:1750`）。
4. 結論：面板派工的 agy 分頁沒有 preset → BUG-242 的四個現象（`agentKind` / `agentSessionId` null、`blockedDetection: none`、plugin `ignored`）。helper 派工（W2）走 `create-agent-command`，有 preset，所以正常。

### 修正內容

- `src/utils/control-tower-launch.ts`：新增 `controlTowerDispatchAgent(runtime)`（唯一判定：agy → `{ agentPreset: 'antigravity-cli' }`，其他 `{}`）與 `PANEL_DISPATCH_AGY_PRESET`。
- `src/App.tsx`、`src/components/WorkspaceView.tsx`：四個 payload 各加 `...controlTowerDispatchAgent(runtime)`；`customEnv: controlTowerDispatchEnv(...)`（T0995）與命令字串不動。
- `electron/preload.ts`、`src/types/electron.d.ts`：`createWithCommand` 型別多 `agentPreset?`。
- `electron/terminal-command-handlers.ts`：新增 `panelDispatchAgentPreset(ctx, opts)` / `PANEL_DISPATCH_AGENT_PRESETS`（唯一實作）：`ctx.helper` 存在 → 不收（`ignored (helper)`，BUG-155 / T0639 不變）；只收 `antigravity-cli`（claude / codex → `ignored (not-allowed)`：面板命令沒有 BAT hooks / MCP 參數，且 `claude-cli` preset 會加 embedded 專用的 `DISABLE_UPDATES`，對系統 claude 違反 BUG-059）。handler 把結果交 `createWithCommand` 的既有 `agentPreset` 參數；日誌 `[agent-command] panel dispatch id=… agentPreset=…`。
- 新測試：`electron/__tests__/panel-dispatch-agy-preset.test.ts`（6 個：判定函式；面板 agy 分頁 preset / `AGY_CLI_OSC7501=on` / 啟動即 `osc` / plugin `session-start` → `started` / whoami `agentKind` `agentSessionId` / hooksStatus ok；沒帶欄位 = 修正前行為、plugin `ignored`；helper 帶欄位不收；claude / codex 不收、無 `DISABLE_UPDATES`；helper agy 派工照舊記 preset）、`src/utils/__tests__/control-tower-dispatch-agent-bug242.test.ts`（判定函式＋source guard：兩檔各 2 個 payload 都展開 `controlTowerDispatchAgent(runtime)`、都不自己寫 `agentPreset:`、renderer 只有這三個檔用到）。
- 文件：`docs/agent-guide/antigravity-cli.md`〈P3〉(d)、〈已知限制〉兩條（面板派工分頁的 preset；權杖 / 通知 / 標題）；CLAUDE.md「Antigravity CLI（agy）分頁」節 P3 那條補一句（標題未改）。
- 改動檔：10 個（+368 / −9），commit `82ecef53`、`a4bcd32d`（皆在 `ct/T1003`）。

### 驗證

- `npm ci`（worktree）：exit 0。
- `npm run test:unit`（head 內容 = `82ecef53`，第一次完整執行）：**exit 0，Test Files 552 passed / 3 skipped（555），Tests 9883 passed / 42 skipped（9925）**。
- `npx vite build`：exit 0。
- `npm run typecheck`：0。`npm run typecheck:electron`：0（第一次 = 2，新測試檔少 `dataDir`，補上後 0；commit 前已修）。
- 隔離實例實測（開發版 `dist-electron`、`--runtime=e2e-t1003-…`、隔離 userData，結束後 userData 已刪；未碰安裝版 BAT 與其 userData、未用預設 runtime；驅動前 `unset ORIGINAL_PATH`）。走真 UI：工作區預設 agent 設為該 agent → 右側「塔台」→ 點 T9003 → `button.ct-exec-btn`（App.tsx 呼叫點）。假 agent（記 argv / env、agy 版送 OSC `idle` 並以 BAT agy plugin launcher 跑 `session-start`、再以分頁自己的權杖呼叫 BAT MCP `bat_whoami`）：

  | 情境 | 時間 | 面板分頁的結果 |
  |---|---|---|
  | agy（假） | 22:17:30 點擊 | log `panel dispatch … agentPreset=antigravity-cli`；env `AGY_CLI_OSC7501=on`、`MSYS_NO_PATHCONV=1`；argv `--settings <信任 JSON> -i /ct-exec T9003`；plugin `session-start` → **`started`**（修正前 `ignored`）；`bat_whoami`：`agent: antigravity-cli`、**`agentKind: antigravity`**、**`agentSessionId` = 假 conversation id（完整 UUID）**、`hooksStatus: ok (plugin, set 1)` |
  | claude（假） | 22:18:09 點擊 | argv `/ct-exec T9003`、`MSYS_NO_PATHCONV=1`、無 `DISABLE_UPDATES`；`agentKind: null`、`hooksStatus: null`（與修正前相同） |
  | codex（假） | 22:20:22 點擊 | argv `$ct-exec T9003`、`MSYS_NO_PATHCONV=1`；`agentKind: null`（與修正前相同） |
  | agy（真，1.5.20） | 22:21:00 建立、22:21:23 關閉 | 以面板 agy 派工的同一個 payload（`createWithCommand` ＋ `agentPreset: 'antigravity-cli'`，一則短訊息 `Reply with the single word OK.`，pwsh）：log `panel dispatch … agentPreset=antigravity-cli`、**`blockedDetection=osc (agy >= 1.4.0)`**（啟動 0.1 s）、`→ started (osc blocked)`、plugin `session-start` → **`started`**、`pre-invocation` / `stop` 也收下；BAT 日誌的 session 前 8 碼 = `agy conversations list` 中該次對話（狀態 `active`、22:21）的 id 前 8 碼（BAT 日誌只記前 8 碼，完整值一致由假 agy 那輪的 whoami 證明；真實 id 依 D176 不寫入工單，見本機證據） |

  - 真 agy 那輪：`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 轉到 `%LOCALAPPDATA%/ct650-accept/agy-home`（`APPDATA` / `LOCALAPPDATA` 未轉），沒有登入提示。keyring `gemini:antigravity` LastWritten：前 `2026-11-29T12:58:45Z` → 後 `2026-11-29T14:21:01Z`（agy 啟動時更新，size 583 不變，內容未讀）。同一清單另有一筆對話也在 22:21 更新（`idle`），id 與 BAT 日誌的 session 不同，不是本輪。
  - 證據（本機，不進 repo）：`%LOCALAPPDATA%/bat-t1003-evidence/`（`out-fake-<agent>/whoami.json`、`bat-log.txt`、截圖；`out-real/conversations.txt`、`bat-log.txt`；`cred-before/after.txt`；驅動腳本 `accept.mts`、`fake-agent.mjs`）。對照塔台補充 #1 第 3 點的四項：`bat-log.txt`、`conversations.txt` 有；`get-state-worker.json` 改以分頁自己權杖的 `bat_whoami`（含 `agentKind` / `agentSessionId` / `hooksStatus`）代替；`T0003.md` 無（本單沒有讓 agy 真的執行 `/ct-exec`，避免一整輪 Worker）。
  - 偏差：驅動腳本以 server-token client 在主行程內呼叫 `bat_get_state`（T1002 的做法）時 evaluate 一直沒有回應，未查出原因（屬驅動腳本，與產品無關），改用上面兩種證據。

### 相關通過案例（不回歸，R-G003）

| 案例 | 判定 | 依據 |
|---|---|---|
| 面板一鍵派工命令（T0710 claude / codex、T0992 agy） | 不變 | 命令字串程式未動；實測 argv（上表）；`control-tower-dispatch-env-bug240.test.ts` 的命令斷言通過 |
| BUG-240 / T0995 `MSYS_NO_PATHCONV=1` | 不變 | 四處 `customEnv: controlTowerDispatchEnv(...)` 原樣（BUG-240 source guard 通過）；實測三種 agent 都有 |
| helper 派工 agy（T0992 W2：`agentKind` / `agentSessionId` / `--wait-started`） | 不變 | `create-agent-command` 路徑未改；新測試「helper agy dispatch still records its preset」＋ `agy-tab-p2.test.ts` 通過 |
| plugin 回報只收 agy 分頁（T0988） | 不變 | `reportAgyHookEvent` 未改；新測試「without agentPreset … ignored」＋ `agy-tab-p2.test.ts` 的 claude 分頁 `ignored` 通過 |
| raw command mode 不記 agent（BUG-155 / T0639） | 不變（helper） | helper ctx 的 payload 一律不收；`helper-dispatch-agent-preset.test.ts` 原測試（payload 帶 `agentPreset: 'claude-cli'` 不記）通過 |
| agy 塔台入口與 `agent-menu: ok`（T0993） | 不變 | 程式未動；`agy-tower-p4.test.ts` 在全套測試中通過 |
| BUG-239 env 清單（T0995） | 不變 | `claude-session-env.ts` 等未動；全套測試通過 |

### 查證三項

1. **claude 面板派工**：與 agy 同一條路（沒有 preset），所以 `agentKind` / `claudeSessionId` / `agentSessionId` 都是 null、`blockedDetection: none`（實測 `agentKind: null`、`hooksStatus: null`）。但不是同一個缺陷：claude 的 hooks / 名稱 / MCP 都靠 BAT 在命令列注入（`buildBatMcpLaunchArgs` 的 `--settings=` / `--mcp-config=` / `--name=`），面板命令 `claude "/ct-exec T####"` 沒有這些參數，只補 preset 也拿不到 `SessionStart` hook；而 `claude-cli` preset 會讓 `buildPtyEnv` 加 `DISABLE_UPDATES=1`（`claudeCliUpdateGuardEnv`），對系統 claude 違反 BUG-059。要讓 claude 面板派工等同 helper 派工，需改由主行程組命令（例如面板改走 `create-agent-command` 的同等路徑），屬另一張工單，**未修**，交塔台決定。codex 面板派工同理（缺 `-c mcp_servers.bat.*`，`agentKind: null`）。
2. **權杖角色 `role=tower`**：見下方〈權杖角色〉。
3. **標題 `New Terminal`**：helper 派工由主行程送 `terminal:created-externally`（帶 `agent` / `agentName` / `workorder`，`electron/terminal-command-handlers.ts` `createWithCommand` 內 `if (created && !_ctx.windowId)`），renderer 以 `externalTerminalTitle` 取 `<agent> · Worker · T####`；面板派工是 renderer 自己 `addTerminal`（預設標題），且有 `windowId` 不送那個事件，所以是 `New Terminal`。要改可在四個呼叫點以 `setAutoTitle` 設標題，本單未做。

### 權杖角色（塔台補充 #1 第 1 點；未實作）

- ① **在哪裡決定**：每個 PTY 建立時 `PtyManager.buildPtyEnv` 呼叫 host 的 `helperEnv(id, customEnv)`；本機是 `buildLocalHelperEnv`（`electron/main.ts:1438`）：`customEnv.BAT_TOWER_TERMINAL_ID` 有值 → `worker`（綁該塔台），否則 → `tower`（`electron/remote/helper-capability.ts:830`、`:840` 日誌、`HelperCapabilityRegistry.issue` `:190-192`）；headless 同規則（`electron/remote/headless-entry.ts:410`）。`BAT_TOWER_TERMINAL_ID` 只由 helper 派工 `--notify-id` 注入（`scripts/bat-terminal.mjs:1305-1306`）。所以**所有 renderer 建立的分頁都是 tower**：「+ 終端」、各 agent 分頁、面板派工、以塔台開啟；BAT 重開時 PTY 仍在跑的分頁沿用存檔的權杖紀錄（T0576，角色不變），PTY 已不在而重建的分頁（含原本的 Worker）沒有 `BAT_TOWER_TERMINAL_ID` → tower。
- ② **claude 面板派工**：相同（同一條路、同樣沒有 `BAT_TOWER_TERMINAL_ID`）；codex、agy 也相同。T1003 實測三種面板分頁的 log 都是 `[helper-cap] issued: … role=tower`。
- 後果：面板派工的 Worker 能跑 tower 的 helper channel（`--set-role`、`create-agent-command` / raw 派工、`--close-worker`（只限自己派的 Worker）、`--answer`（只限送給自己的問題）），而 `bat-notify` 因為沒有 `BAT_TOWER_TERMINAL_ID` 不能通知任何塔台（CT 收尾走手動訊息）。
- ③ **修法選項**：

  | 選項 | 做法 | 影響 | 工作量 |
  |---|---|---|---|
  | A. 維持現狀 | 不改 | 面板派工 Worker 收尾照舊手動訊息；使用者可在該分頁再開 `/control-tower` 當塔台（`--set-role tower` 需要 tower 權杖）；T0575 / D149 / D167 不變。風險：Worker 程序可派工 / 宣告塔台（但 `close-worker` / `answer` 範圍本來就綁自己） | 0（文件說明，T1003 已在 docs〈已知限制〉寫一條） |
  | B1. 有塔台時綁塔台 | 四個呼叫點（同一個判定函式）找工作區內已宣告的塔台分頁（`launchRole`/`role: tower`），有 → `customEnv.BAT_TOWER_TERMINAL_ID = <塔台 id>` → worker 權杖；沒有 → 照舊 tower | Worker 收尾會自動通知那個塔台（塔台收到一張不是它派的單完成：CT 需能處理，要先和 CT 對齊）；`--close-worker` 歸屬變成該塔台（可被回收）；該分頁再開 `/control-tower` 的 `--set-role` 會被拒（worker 不能 set-role）；多個塔台時要定規則；權杖規則本身不改（只改 renderer 給的 env） | 小～中（renderer 判定＋測試＋CT 端對齊；不碰 `HELPER_CHANNEL_ROLES`） |
  | B2. 沒有塔台時給「未綁定的 worker」 | 新增一種只能 notify 不到任何人、只有唯讀查詢的角色 | 需改 `HelperCapabilityRegistry` 型別（worker 現在必有 `towerId`）、`HELPER_CHANNEL_ROLES`、存檔格式（T0576）與 headless；D149 / D167 的範圍規則要重審 | 中～大（改權限模型） |
  | C. 面板派工用受限 tower | 新角色：不能派工 / `--answer`，可 `--set-role` | 同 B2 的改動面，且「受限」清單要另定 | 中～大 |

  建議：短期 A（已文件化）；若要讓面板派工 Worker 能通知塔台，B1 是不動權杖規則的最小步，但需先和 CT 確認「收到非自己派的 Worker 回報」的處理。

### 遭遇問題

- 驅動腳本：tsx 的 `__name` 注入讓 `app.evaluate` 內的具名箭頭函式失效（改用字串程式）；server-token client 的 MCP 查詢在主行程內無回應（未查明，改用分頁自己權杖的 `bat_whoami` 與 debug log）；reload 後右側欄狀態不同導致點擊逾時（改為每個 agent 各開一個隔離實例）。都只影響驅動腳本。
- 一輪驅動逾時被中止時留下一個 `BetterAgentTerminal-runtime-e2e-t1003-fake-…` userData（程序已結束），已確認名稱後刪除。

### 互動紀錄

- [塔台跨 session 通知到達時（22:04:44 工單更新之後）] 📥 塔台補充（執行中 #1）於〈額外節點：塔台通知〉讀到 → 第 1 點寫進〈權杖角色〉（不改權杖規則）；第 2 點核對 `menuEscDecision`（不分單選 / 多選）後改寫 docs〈已知限制〉那條（CLAUDE.md 無相同說法）；第 3 點證據對照寫在〈驗證〉。
- 其後兩個節點（產品 commit 前、回報前）檢查：沒有新段落。

### 後續建議（交塔台）

- claude / codex 面板派工要不要比照 helper 派工（hooks / MCP / session 名稱 / `agentKind`）：需另開工單（見〈查證三項〉1）。
- 權杖角色：選 A / B1 / B2 / C（見上）。
- 面板派工分頁標題（`setAutoTitle`）：可併入上述任一張。
- `_bug-tracker.md` 由塔台更新（BUG-242 → FIXED）。
