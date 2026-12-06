---
schema_version: 1
schema_kind: workorder
id: T1068
title: "修 BUG-263：接回存活 PTY 後，Worker 分頁的 agent preset 與 yolo 判定寫回主行程（codex / agy Worker、用量限制自動繼續、agy OSC / plugin 回報、recovery env）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-12-07T02:59:51+08:00"
started_at: "2026-12-07T03:01:15+08:00"
updated_at: "2026-12-07T03:15:16+08:00"
completed_at: "2026-12-07T03:15:16+08:00"
session_ids:
  - "12cae336-8a70-4fb6-b52d-60c4e874f6a1"
depends_on: [T1067]
related:
  - "BUG-263；T1067〈原因〉5、〈修法與理由〉、〈遭遇問題〉（本單的起點，必讀）；BUG-259；U-142：B（D738）"
  - "CLAUDE.md「Worker 分頁回收」（`withSavedWorkerOwnership`：歸屬只來自 BAT 視窗存的資料）、「遠端 Tower 通知」（BUG-246 / T1010 `rebuiltWorkerCreateOptions`；BUG-258 / T1039 面板 Worker 的 `CT_MODE` 由主行程依塔台宣告決定、面板傳來的不採信）、「塔台分頁標題」（`isYoloTerminal`：塔台宣告優先，否則 `customEnv.CT_MODE`）、「用量限制自動繼續」、「Antigravity CLI」P2 / T1017（`previewAgentPreset` 不存檔）、「Recovery 提示期間的 `pty:create`」、「Terminal Server 存活判定與 recovery」；`docs/agent-guide/helper-query-channels.md`（T1067 改過的〈已知限制〉）"
affects_files:
  - electron/pty-manager.ts
  - electron/handlers/pty.ts
  - electron/terminal-query-handlers.ts
  - electron/terminal-command-handlers.ts
  - electron/main.ts
  - electron/preload.ts
  - electron/window-registry.ts
  - electron/__tests__/
  - src/types/
  - src/stores/workspace-store.ts
  - src/stores/__tests__/
  - src/lib/
  - src/components/WorkspaceView.tsx
  - docs/agent-guide/helper-query-channels.md
  - docs/agent-guide/terminal-server-recovery.md
  - docs/agent-guide/worker-tab-recycle.md
  - CLAUDE.md
  - _ct-workorders/T1068-fix-bug263-reattach-worker-preset-yolo.md
  - _ct-workorders/BUG-263-reattach-worker-yolo-and-preset-internal.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1068` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-263（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。先讀 T1067 回報區（查證結果與 Worker 建議的方向都在那裡）。"
  - "🔴 目標：BAT 重開 / 升級接回而 PTY 仍存活時，helper 與面板派出的 Worker 分頁在**主行程**（不只查詢）恢復接回前的 ① agent preset（`PtyInstance.agentPreset` 或等效，讓 `isAgyTerminal`、agy OSC / plugin 回報、`agentMenuReady`、recovery 重建 env、codex Worker 的 `agent` / `agentKind` 都恢復）與 ② yolo 判定（`isYoloTerminal`、`whoami` 的 `yolo`、用量限制自動繼續）。方向（Worker 在 T1067 的建議，可調整並說明理由）：Worker 分頁**另存**派工時的 PTY preset（與 CT 模式），🔴 新欄位不得讓還原時自動打啟動命令（不能沿用會觸發啟動的 `agentPreset` 存檔語意）、舊存檔沒有新欄位時照 T1067 的查詢 fallback；接回時由主行程以 BAT 自己存的資料寫回。"
  - "🔴 不變式：只補空的、不覆寫 PTY 現值；值只來自 BAT 視窗自己存的分頁資料（或主行程自己的持久化），🔴 不接受 helper / 遠端 / 面板請求參數宣告 preset、模式或身分（BUG-258：面板傳來的 `CT_MODE` / `CT_INTERACTIVE` 不採信，面板 Worker 的模式來自塔台宣告）；🔴 `--close-worker` 歸屬（`withSavedWorkerOwnership` / `getTowerTerminalId`）不得回歸——T1067 特別提醒把 workorder 寫進 instance 會讓歸屬改走 `customEnv`，若動到要有測試證明接回後 `--close-worker` 仍 exit 0 / NOT_OWNER 判斷不變；🔴 不改 PTY 生命週期、不 spawn、不改 `created` 回傳值、hold / `RECOVERY_PENDING`（T0578 / T0580）；🔴 不改 `TowerRolePersistence` 同 pid 規則與 `--set-role` 契約；🔴 不改 PTY holder 協定與 holder key；🔴 不改權杖、`HELPER_CHANNEL_ROLES`、`rebuiltWorkerCreateOptions` 的角色決定（BUG-245 / 246 / 258 測試期望值不改）；🔴 T1017 的 `previewAgentPreset` 判斷縮圖 / 滾輪的規則不改（滾輪回報不拿它判斷）；recovery 重建時新 shell 的 env 恢復到接回前會有的樣子即可，不新增 env。必須動到任何一項 → 停下，`PARTIAL` 回報〈待塔台決策〉。"
  - "🔴 yolo 的安全面：yolo 判定會讓 BAT 自動送文字（用量限制自動繼續，Settings 預設關）。恢復的依據必須是 BAT 派工當下自己決定並存下的模式（helper 派工的 `--mode`、面板 Worker 由塔台宣告決定的 `CT_MODE`），不是使用者可從外部改的值；說明存在哪裡、誰寫、接回時怎麼驗。claude 分頁照舊絕不送文字（D148）。"
  - "🔴 驗證：單元測試（接回後 helper claude / codex / agy Worker、面板 Worker 的 preset 與 yolo 恢復；agy Worker 接回後 OSC `app=antigravity` 與 plugin 回報照常處理；recovery 重建 env 含 preset 決定的部分；舊存檔（沒有新欄位）照 T1067 行為；新建 PTY、⏻ 重啟、非 Worker 分頁行為不變；還原時不會自動打啟動命令；`--close-worker` 歸屬不變；請求參數不被採信）；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。可以的話以隔離實例做一次「派 Worker → 關 BAT 主視窗留 Terminal Server → 重開選保留」實測；做不到寫明原因。🔴 不碰使用者的安裝版 BAT、userData、Terminal Server 與 holder。"
  - "🔴 不回歸（R-G003）：T1067 新測試 `reattach-agent-preset-t1067.test.ts`、recovery-create-hold、upgrade-interruption / holder 接回、tower-role 持久化、worker-ownership / close-worker、panel-worker-role（BUG-245 / 246 / 258）、usage-limit-continue、agy P2 / T1017、claude-session 持久化、terminal-query-handlers、workspace-store 存檔 / 還原相關測試逐一核對，回報區列〈相關通過案例〉。docs：`helper-query-channels.md`〈已知限制〉更新（T1067 寫的 codex Worker 限制）、`terminal-server-recovery.md` / `worker-tab-recycle.md` 視需要補一句；CLAUDE.md 只在必要時補一句（不改 `##` 標題，T0595）。BUG-263 修好 → FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1068 — 修 BUG-263：接回後 Worker 的 agent preset 與 yolo 判定寫回主行程

## 背景

T1067（BUG-259）讓接回存活 PTY 後的**查詢結果**補回 agent 資訊與 workorder，但 PtyManager 內部仍是空的：接回的 yolo Worker 失去 yolo 判定（用量限制自動繼續不作用、`whoami` `yolo: false`），codex Worker 查不到 agent，agy Worker 的 OSC 7501 / plugin 回報不處理，recovery 重建的 env 少了 preset 決定的部分（BUG-263）。原因是 Worker 分頁存檔刻意沒有會觸發啟動命令的 `agentPreset`，`CT_MODE` 也不在存檔裡。使用者 U-142：B 指示開單並修（D738）。

## 驗收

- [x] 〈原因〉補充（T1067 之外需要的查證：存檔欄位、寫入點、接回時機與 registry 快取載入）
- [x] 接回後 helper / 面板 Worker 的 preset 與 yolo 在主行程恢復；codex / agy Worker 查詢有 `agent` / `agentKind`；agy OSC / plugin 回報照常
- [x] 舊存檔、新建 PTY、⏻ 重啟、非 Worker 分頁行為不變；還原不自動打啟動命令；`--close-worker` 歸屬不變；不採信請求參數
- [x] 測試、unit / build / 兩個 typecheck；〈相關通過案例〉；docs；BUG-263 狀態

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 待塔台決策

（無）

### 完成狀態

- **狀態**：DONE（Worker 範圍全部完成；BUG-263 → FIXED，`_bug-tracker.md` 由塔台更新）
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"`（`better-agent-terminal`）；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 抽查 `electron/pty-manager.ts` 等皆存在；C-2 無 `branch` 欄位。`CT_HOME` = 主 checkout、`CT_WORKTREE_BRANCH` = `ct/T1068`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）
- **branch**：`ct/T1068`
- **base_sha**：`b0f7fef2ee6f86f675df1c3306d8754410bff7d2`
- **validated_sha**：`377d54035be67d314ca8bf24b451f170c32ca546`（提交後在 HEAD 上重跑全部閘門）
- **head_sha**：`377d54035be67d314ca8bf24b451f170c32ca546`
- **產品 commit**：`377d5403` fix(pty): T1068 reattached Workers get their preset and CT mode back in main (BUG-263)
- **改動檔案**：`electron/worker-launch-persistence.ts`（新，見〈遭遇問題〉偏離說明）、`electron/pty-manager.ts`、`electron/terminal-command-handlers.ts`、`electron/main.ts`、`electron/__tests__/reattach-worker-launch-t1068.test.ts`（新）、`docs/agent-guide/helper-query-channels.md`、`docs/agent-guide/terminal-server-recovery.md`、`docs/agent-guide/worker-tab-recycle.md`、`CLAUDE.md`（「helper 唯讀查詢 channel」節同一行補一句，`##` 標題不變）。未動 `handlers/pty.ts`、`preload.ts`、`window-registry.ts`、`src/**`、`WorkspaceView.tsx`（方向改為主行程自己持久化，見〈修法與理由〉）
- **session_id**：12cae336-8a70-4fb6-b52d-60c4e874f6a1

### 原因

T1067〈原因〉1–5 之外補查（程式碼追查，🔴 未讀使用者 userData / 日誌）：

1. **存檔欄位**：helper 派工的分頁由 `terminal:created-externally`（`createWithCommand`，`electron/terminal-command-handlers.ts`）建立，payload 只有 `workorder` / `towerTerminalId` / `ctWorktree` / T1017 的 `ptyAgentPreset`（只給縮圖、不存檔），沒有 `CT_MODE`；面板 Worker 由 renderer `setPanelWorker` 存 `panelWorker` / `workorder` / `towerTerminalId`。所以 Worker 分頁存檔裡沒有任何可還原 preset 或 CT 模式的欄位。
2. **寫入點與真正的來源**：派工當下 `PtyInstance.customEnv.CT_MODE` 的來源只有兩個——helper 的 `--mode`（bat-terminal.mjs 放進 `customEnv`）與面板的 `applyPanelWorkerCtMode`（綁定塔台宣告的模式，BUG-258）；preset 是 `createWithCommand` 的 `agentPreset` 參數（T0639 / T1007）。三者都在主行程決定、記在 `PtyInstance`，主行程結束就沒了。
3. **接回時機**：`handleReplayList` 註冊 → `pty:getBuffer` → `notifySurvivingPtys`（main 的 `onSurvivingPtys`：T0576 權杖、T0642 claude session、T0949 塔台宣告在此 settle）→ `releaseCreates`。renderer 的 `pty:create` 在 hold 放行後才到，buffer 回覆是之後的非同步訊息——所以在 `onSurvivingPtys` 同步寫回，agy 的 replay 補掃（`handleReplayBuffer` 讀 `isAgyTerminal`）就看得到 preset。
4. **registry 快取載入**：`windowRegistry.getCachedEntries()` 在 holder 接回（`startTerminalServer()` 內）時不保證已載入（T1067 已指出），而 `onSurvivingPtys` 是同步的；若走「分頁另存欄位」方案，要在這裡改成非同步讀 registry，會晚於 buffer replay。主行程自己的檔在 whenReady 同步載入（`loadTowerRoles` 同一時刻），沒有這個問題。
5. **分頁另存欄位的額外風險**（決定不採用的理由之一）：Worker PTY 若在某次 BAT 重開時已不在、以 `created: true` 重建成空 shell，分頁存檔仍留著舊的 preset / `yolo`；下一次重開接回這個空 shell 時會被誤判為 yolo Worker。要避免得讓 renderer 在 `created: true` 時清欄位，牽動 store / preload / WorkspaceView。以 pid 綁定的主行程紀錄天然避開（新 shell 的 pid 不同）。

### 修法與理由

採「**主行程自己持久化、綁 pid**」（T0949 `TowerRolePersistence` 的同一模式），不採工單建議的「Worker 分頁另存欄位」：

- `PtyInstance` 多兩個欄位：`dispatchedWorker`（`createWithCommand` 建立的 helper / 面板 Worker）、`launchCtEnv`（接回時寫回的 `CT_MODE` / `CT_INTERACTIVE`）。
- `createWithCommand`：PTY 建立成功、不是沿用執行中的 id、且是 helper（`_ctx.helper`）或面板派工（新參數 `panelDispatch`）→ `ptyManager.markDispatchedWorker(id)`。🔴 window 的 `terminal:create-with-command`（env 來自請求）、renderer 的 `pty:create` 都不標記；`pty:create` payload 帶 `dispatchedWorker` / `launchCtEnv` 不會被採用（`create` 只取既有欄位，有測試）。
- `PtyManager.getWorkerLaunch(id)`：標記過、pid 已知的 PTY → `{ pid, agentPreset, ctMode, ctInteractive }`（CT 值先取 `launchCtEnv`，否則 `customEnv`；`CT_MODE` 必須已是四個小寫模式之一，與 `isYoloTerminal` 的比對一致）。pid 變了（`pty:created`）或標記時呼叫新 dep `onWorkerLaunchChange`。
- `electron/worker-launch-persistence.ts`（新）：`WorkerLaunchPersistence` 把上述值寫進 `<userData>/worker-launches.json`（版本 1；只有 terminal id / pid / preset id / 兩個旗標，無權杖；temp＋rename、POSIX 0600；讀取逐筆驗證）。main.ts：whenReady 與 `loadTowerRoles` 同時 `load`；`onSurvivingPtys` 與「沒有存活 server」各 `settle`；`onPtyExit`、`onServerRecovery`、`onWorkerLaunchChange` `persist`。headless 不接線（沒有 Terminal Server 可接回）。
- 接回判斷 `decideWorkerLaunchRestore`：PTY 在清單上、`isReattached`、pid 已知且等於紀錄 → `restoreWorkerLaunch`：🔴 只補空值（PTY 沒有 preset 才補；`customEnv.CT_MODE` 與 `launchCtEnv` 都沒有才補 `launchCtEnv`）。不符一律丟掉並記 `[worker-launch] not restored: terminal=<前 8 碼> (<原因>)`。
- `isYoloTerminal`：塔台宣告優先（不變）→ `launchCtEnv` → `customEnv.CT_MODE`（不變）。`launchCtEnv` 排在之後重送的 `customEnv` 前面，因為它才是程序實際的 env；重送的 `customEnv` 是 workspace 環境變數，從沒套用到這個程序（且是使用者可改的值）。
- ⏻ 重啟與 recovery 重建：`respawnCustomEnv` 把 `launchCtEnv` 疊到 `customEnv`（沒有 `launchCtEnv` 時原物件不變）；preset 照舊由 `agentPreset` 帶（`claudeCliUpdateGuardEnv` / `agyOscEnv` 因此回來）。restart 後新 instance 仍 `markDispatchedWorker`，新 pid 再記。

**yolo 安全面**（工單要求說明）：
- **存在哪**：`<userData>/worker-launches.json`（與 `tower-roles.json`、`claude-sessions.json` 同目錄）。
- **誰寫**：只有 Electron 主行程，值只取自 `createWithCommand` 建立、`markDispatchedWorker` 標記的 `PtyInstance`（helper 的 `--mode`；面板 = 主行程依塔台宣告決定的 `CT_MODE`）。renderer、分頁存檔、`pty:create`、helper 查詢、workspace 環境變數都進不來；renderer 也看不到，還原時不可能因此打啟動命令。
- **接回時怎麼驗**：同一程序才採用（清單上的 pid = 紀錄的 pid、由清單註冊、⏻ 重啟 / recovery / 新 PTY 都是別的 pid）；每筆格式驗證（id 白名單、preset id 文法、`CT_MODE` 精確值、`CT_INTERACTIVE` 只能 0/1 且需有模式）；只補空值。claude 分頁仍絕不送文字（用量限制排程本身的 D148 規則未改）。

🔴 未動：PTY 生命週期 / spawn / `created` 回傳 / hold / `RECOVERY_PENDING`、`TowerRolePersistence` 與 `--set-role`、holder 協定與 key、權杖 / `HELPER_CHANNEL_ROLES`、`rebuiltWorkerCreateOptions` 角色決定、T1017 `previewAgentPreset` 與滾輪規則、`customEnv` / `workorder`（所以 `withSavedWorkerOwnership` 的 `--close-worker` 歸屬路徑完全不變）；未新增 env（recovery / restart 只恢復接回前就有的 `CT_MODE` / `CT_INTERACTIVE` 與 preset 決定的部分）。T1067 的查詢 fallback 保留：舊版 BAT 派出的 Worker（沒有這個檔）照舊。

### 驗證

- **新測試** `electron/__tests__/reattach-worker-launch-t1068.test.ts`（15 例；兩個真 PtyManager 共用 temp userData：A 以真 `registerTerminalCommandHandlers` 派 helper claude（yolo）/ codex（ask）/ agy（yolo）與面板 Worker，B 以假 Terminal Server `pty:list` 接回）：
  - 檔案內容：四筆含 pid / preset / 旗標；window create-with-command 與 renderer 分頁不寫；不含權杖 / env 名稱；PTY 結束移除、⏻ 重啟以新 pid 再記
  - 接回後：`isYoloTerminal`（wk / ag / pw true、cx false）、`whoami` `yolo` / `agent` / `agentKind`（claude / codex）、`get-state` codex `agentKind`；`customEnv` / `workorder` 仍空、`isReattached` 仍 true；塔台不受影響
  - agy：OSC `app=antigravity` `kind=permission` → `blocked permission (osc)`；`reportAgyHookEvent` 不再回 null
  - recovery 重建（win32 主機）env：claude Worker 有 `CT_MODE=yolo` / `CT_INTERACTIVE=0` / `DISABLE_AUTOUPDATER=1`；agy 有 `AGY_CLI_OSC7501=on`
  - ⏻ 重啟：env 有 `CT_MODE`、preset 保留、仍 yolo、新 pid 再記
  - 🔴 pid 不同 / 沒有存活 server → 不寫回且清掉紀錄；只補空值（重送先到則保留 PTY 值；寫回後重送的 `customEnv` 不改變判斷）；本行程建立的 PTY 不寫回；`pty:create` payload 帶內部欄位不採信；舊 userData 照 T1067（查詢 fallback、`yolo: false`）；`withSavedWorkerOwnership` 的 `findWorkerTerminals` / `getTowerTerminalId` 結果不變
  - 檔案驗證（9 種無效筆數、corrupt、missing、寫讀往返）、`decideWorkerLaunchRestore` 全表、source guard（只有 `createWithCommand` 標記、main.ts 兩個 settle、`handlers/pty.ts` 不碰新欄位）
- **worktree `npm ci`**：exit 0。
- **`npm run test:unit`**（HEAD `377d5403`）：606 檔 passed / 2 skipped；10623 tests passed / 43 skipped（58.88 s）。
- **`npx vite build`**：exit 0。
- **`npm run typecheck`** = 0；**`npm run typecheck:electron`** = 0。
- **隔離實例實測**（派 Worker → 關主視窗留 Terminal Server → 重開選保留）：**未做**。原因同 T1067：要在隔離 userData 起打包外的 Electron 實例、讓 Terminal Server 跨主行程存活並在 GUI 回答 Recovery 提示，本 Worker 沒有不碰使用者 Terminal Server / holder 的現成腳本；接回路徑（`pty:list` → `handleReplayList` → `onSurvivingPtys` → settle → 查詢 / recovery）以兩個真 PtyManager＋真派工 handler 的單元測試覆蓋。建議塔台在下一個預覽版以實機確認：yolo helper Worker 接回後 `bat_whoami` 的 `yolo: true` / `agent`，與 log 的 `[worker-launch] restored: …`。

### 相關通過案例

逐檔核對（下列既有測試未改期望值，全部通過；本單另跑全套 606 檔）：

| 範圍 | 測試檔 | 結果 |
|---|---|---|
| T1067 接回查詢 fallback | `reattach-agent-preset-t1067.test.ts` | PASS |
| recovery-create-hold（T0578 / T0580） | `recovery-create-hold.test.ts` | PASS |
| upgrade-interruption / holder 接回（T0821 / T0861） | `upgrade-interruption.test.ts`、`holder-reattach.test.ts` | PASS |
| tower-role 持久化（T0949 / T1025） | `tower-role-restore.test.ts`、`src/stores/__tests__/tower-role-resync.test.ts` | PASS |
| worker-ownership / close-worker（T0537） | `worker-ownership.test.ts`、`close-worker.test.ts` | PASS |
| panel-worker-role（BUG-245 / 246 / 258） | `panel-dispatch-t1007.test.ts`、`rebuilt-worker-create-log.test.ts`、`src/lib/__tests__/panel-worker-helper-t1010.test.ts` | PASS（期望值未改） |
| usage-limit-continue（T0566） | `usage-limit-continue.test.ts` | PASS（全套內） |
| agy P2 / T1017 | `agy-tab-p2.test.ts`、`t1017-created-externally-pty-preset.test.ts` | PASS |
| claude-session 持久化（T0642） | `claude-session-query.test.ts` | PASS |
| terminal-query-handlers（T0582 / T0643） | `terminal-query-handlers.test.ts`、`terminal-list-towers.test.ts` | PASS |
| workspace-store 存檔 / 還原 | 全套內的 `src/stores/__tests__/*`（本單未改 renderer） | PASS |

判定：沒有任何已通過案例的預期結果改變。

### 互動紀錄

- [03:01] 開工：CT_MODE=yolo、CT_INTERACTIVE=0，worktree 隔離；未向塔台提問（方向調整在工單「可調整並說明理由」授權內，理由見〈修法與理由〉）。

### 遭遇問題

- **方向調整（未提問、事後回報）**：工單建議「Worker 分頁另存 preset / CT 模式」，改為「主行程自己的 `worker-launches.json`、綁 pid」。理由：① 值完全不經 renderer（還原不可能打啟動命令、不是使用者可改的值）；② pid 綁定排除「PTY 已換成空 shell、分頁欄位仍是舊值」的誤判（〈原因〉5）；③ 在 `onSurvivingPtys` 同步寫回，不受 registry 快取載入時機影響、早於 agy buffer replay（〈原因〉3、4）；④ 與塔台 yolo 宣告的還原（T0949）同一套規則。代價：舊版 BAT 派出、升級前就在跑的 Worker 第一次接回仍沒有紀錄（照 T1067 fallback；分頁另存方案同樣補不回舊分頁）。
- **affects_files 偏離**：新增 `electron/worker-launch-persistence.ts`（不在 `affects_files`，屬上述方向調整的實作檔，比照 `terminal-role.ts` 的 `TowerRolePersistence` 獨立成模組、不 import electron）。`affects_files` 中的 `handlers/pty.ts`、`preload.ts`、`window-registry.ts`、`src/**`、`WorkspaceView.tsx` 因方向調整而未改。
- 流程備註：Phase 3 的塔台補充檢查節點 1 在第一輪驗證之後才做（提交後重跑閘門前、提交前、填回報前各一次，皆無新段落，不影響）。
