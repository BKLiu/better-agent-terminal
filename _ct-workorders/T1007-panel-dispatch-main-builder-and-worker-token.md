---
schema_version: 1
schema_kind: workorder
id: T1007
title: "指揮塔「▶ 執行」派工改由主行程組命令（claude / codex / agy 與 helper 派工同一套：hooks、BAT MCP、session 名稱、agentKind、Worker 標題；U-105：B），並修 BUG-245：Worker 分頁不再拿塔台權杖（有唯一塔台時綁塔台，否則發受限 Worker 權杖；U-104：B）"
type: feature
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: L
created_at: "2026-11-29T22:34:24+08:00"
started_at: "2026-11-29T22:36:47+08:00"
updated_at: "2026-11-29T22:38:21+08:00"
target_version: "`0.8.1-pre.8`（D588）"
depends_on: []
related:
  - "BUG-245（U-104：B）；U-105：B；T1003 回報區〈查證三項〉〈權杖角色〉（原因 `檔:行`、選項 B1 / B2 的影響表）；BUG-242 / T1003（`controlTowerDispatchAgent` / `panelDispatchAgentPreset`）"
  - "T0710（面板 codex skill 名稱 `terminal:control-tower-prompt`）、T0992（agy 面板派工）、T0995 / BUG-240（`controlTowerDispatchEnv`）、T0641 / T0642（`claudeSessionName`）、T0590 / T0600（hooks、`agentStarted`）、T0584（BAT MCP 注入）、T0575 / T0576 / D149 / D167（範圍權杖、存檔、`scope: towers`）、T0607 / T0608（問答 channel）、T0535 / T0537（Worker 歸屬、`--close-worker`）、T0529（工作區啟動參數）、BUG-059（system claude 不注入 `DISABLE_UPDATES`）、BUG-155 / T0639（helper payload 不記 preset）"
affects_files:
  - _ct-workorders/T1007-panel-dispatch-main-builder-and-worker-token.md
  - _ct-workorders/BUG-245-panel-dispatched-worker-gets-tower-token.md
  - src/App.tsx
  - src/components/WorkspaceView.tsx
  - src/utils/control-tower-launch.ts
  - src/lib/
  - src/stores/workspace-store.ts
  - src/types/
  - electron/preload.ts
  - electron/main.ts
  - electron/terminal-command-handlers.ts
  - electron/pty-manager.ts
  - electron/remote/helper-capability.ts
  - electron/remote/headless-entry.ts
  - electron/remote/
  - electron/handlers/
  - electron/
  - scripts/bat-terminal.mjs
  - scripts/bat-notify.mjs
  - electron/__tests__/
  - electron/remote/__tests__/
  - src/**/__tests__/
  - scripts/__tests__/
  - e2e/
  - docs/agent-guide/
  - CLAUDE.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
tower_question: open
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 分支：只在 `ct/T1007` 寫檔（base = 派工當下的 `main`，已含 T1003）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-245（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。與並行的 T1006（worktree `ct/T1006`，BUG-244 改 `electron/main.ts` Recovery「重新開始」與 `electron/pty-manager.ts` server 替換）可能同動這兩檔與 CLAUDE.md：只改自己的段落；🔴 不碰 T1006 的程序。"
  - "🔴 先讀 T1003 回報區〈查證三項〉與〈權杖角色〉、BUG-245，再動手。範圍分兩部分，同一條「▶ 執行」路徑一起做；先做 A 再做 B。"
  - "🔴 A（U-105：B）「▶ 執行」/「補結」四個呼叫點（`src/App.tsx` 兩處、`src/components/WorkspaceView.tsx` 兩處）改經一個新的 renderer IPC（proxied，遠端視窗送到 bat-server；🔴 不加進 `HELPER_CHANNEL_ROLES`，handler 另拒 `ctx.helper`）由主行程組命令，與 helper 派工共用 `createAgentPromptCommandBuilder`（claude：`--settings=` hooks、`--mcp-config=`、`--name=<ws> · Worker · T####`；codex：`-c mcp_servers.bat.*`、skill 名稱 `codexSkillName`；agy：`buildAgyPromptCommand` 的信任 `--settings`、`agentPreset: 'antigravity-cli'`），讓 `agentKind` / `agentSessionId` / `claudeSessionName` / `claudeSessionId` / `hooksStatus` / `blockedDetection` 和 helper 派工一致。🔴 保留：面板目前選 agent 與參數的規則（工作區生效值 `getEffectiveDefaultAgent` / `getEffectiveAgentArgs` 或等同的 main 端 `findWorkspaceAgentSettings`，結果須與現在相同）、`controlTowerDispatchEnv`（`MSYS_NO_PATHCONV=1`，BUG-240）、工作區環境變數（W4b-1：工作區設的 `CLAUDE_CODE_SESSION_ID` 照留）、BUG-059（system claude 不加 `DISABLE_UPDATES`；runtime 判斷沿用 builder）、BUG-239 env 清單、面板派工不設 `CT_MODE`（照舊手動收尾）、「補結」的 skill（`ct-done`）。分頁標題用 `setAutoTitle` 顯示 `<Agent 顯示名> · Worker · T####`（`externalTerminalTitle` 同格式；使用者改名優先）。舊 bat-server 沒有新 handler → 照現在的路徑（含 T1003 的 agy preset），不報錯。T1003 的 `controlTowerDispatchAgent` / `panelDispatchAgentPreset` 若被新路徑取代，移除或收斂成唯一實作，source guard 一併更新。"
  - "🔴 B（U-104：B，BUG-245）「▶ 執行」開的 Worker 分頁不得拿到 tower 權杖：① 同一工作區恰好有一個執行中、已宣告（`--set-role tower`）的塔台分頁 → 該 Worker 的 `customEnv.BAT_TOWER_TERMINAL_ID` = 那個塔台 → 既有的 worker 權杖（綁該塔台，`bat-notify` 通知、`--ask`、該塔台可 `--close-worker` 它，與 helper 派工相同）；② 沒有塔台或有多個 → 新的「受限 Worker」權杖：不綁塔台，🔴 不能派工（`create-agent-command` / raw 派工）、`--set-role`、`--close-worker`、`question:answer`、`question:ask`、`terminal:notify` / `pty:write` / `terminal:keypress` 到任何分頁；🔴 必須保留自己需要的：`terminal:report-hook`（hooks / agy plugin 回報，目標永遠是自己）、對自己的唯讀查詢（`whoami` / `get-state` / BAT MCP 對自己）；其他一律拒絕（預設拒絕）。實作在 `electron/remote/helper-capability.ts`（`HelperCapabilityRegistry` 型別、`HELPER_CHANNEL_ROLES` / `authorizeHelperInvoke` / `authorizeHelperQueryTarget` / `authorizeHelperListScope`）與 `buildLocalHelperEnv` / `buildHeadlessHelperEnv`（本機與 headless 同規則）。🔴 角色只由主行程決定：受限標記只由這個新的面板派工 IPC（非 helper ctx）設定，存在 BAT 自己存的分頁資料裡；helper 請求不得宣告或移除它；⏻ 重啟、BAT 重開（T0576 存檔、T0537 `withSavedWorkerOwnership`、PTY 已不在而重建）都維持同一角色。舊存檔（沒有新欄位）的分頁行為不變。🔴 其他 renderer 建立的分頁（「+ 終端」、agent 分頁、還原、「以塔台開啟 Claude / Antigravity」）照舊 tower 權杖（使用者仍可在一般分頁開 `/control-tower`）。🔴 不改權杖格式（`batcap.`）、digest 存檔不存權杖、權杖不寫日誌 / 不進命令列；日誌只記角色與 id。"
  - "🔴 helper 輸出與 exit code：受限 Worker 呼叫被拒時沿用既有的 `Forbidden` 錯誤與 exit code（不新增 exit code，CT 依 exit code 判斷）；`bat-notify` 在沒有 `BAT_TOWER_TERMINAL_ID` 時的現行行為不變。回報區列出受限 Worker 下 CT 會碰到的每個 helper 呼叫（`--set-role`、`--ask`、`bat-notify` 收尾、BAT MCP）的實際輸出與 exit code，交塔台轉 CT。"
  - "🔴 不變式：Terminal Server / PTY holder 預期不動（`electron/terminal-server/`、`scripts/pty-holder.cjs`、`build/installer.nsh`）；若必須動，停下問塔台（holder key → W6）。契約（PLAN-041、T0583、T0585、T0600、T0607、T0562、PLAN-068、PLAN-071 H-1～H-9）的 channel 名稱、參數、輸出字串、exit code 不得單方更改；新增只做相加。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。新增測試：A 三種 agent 的面板命令與 helper 派工相同（BAT 參數、名稱、preset）、工作區參數 / env 保留、BUG-059 / BUG-240 / BUG-242、舊 bat-server fallback；B 角色決定表（一個塔台 / 沒有 / 多個 / helper ctx 不能設）、受限角色 channel 表（允許與拒絕逐一）、存檔往返、⏻ / 重開維持、headless 同規則、一般分頁仍 tower。隔離實例實測（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime；從 Git Bash 啟動驅動前 `unset ORIGINAL_PATH`）：三種 agent 可用假 agent（記 argv / env、送 OSC、跑 hook / plugin、以分頁權杖呼叫 helper / MCP），🔴 真的 agy 至少一次照 CT D953 隔離規則（`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` → `%LOCALAPPDATA%/ct650-accept/agy-home`，不轉 `APPDATA` / `LOCALAPPDATA`；登入提示 → 停下問塔台、🔴 不登入；一則短訊息；keyring 只記 LastWritten）；真的 claude 若要跑，用隔離 `CLAUDE_CONFIG_DIR`（`%LOCALAPPDATA%/ct620-accept/claude-config`）、一則短訊息。每種情境記下：命令列、標題、`whoami`（`agentKind` / `agentSessionId` / `claudeSessionName` / `hooksStatus`）、權杖角色（log `[helper-cap] issued`）、被拒呼叫的輸出。"
  - "🔴 不回歸（R-G003）：上列 related 的每一項逐一核對，回報區列〈相關通過案例〉；另核對 PLAN-071 聯合驗收 T1002 PASS 的 W2 / W4a / W5 / W6 / W8a / B-239 / B-240 / W4b-1 / T1 / T2 / T4 / T6 不受影響（helper 派工路徑與塔台路徑不變）。"
  - "🔴 BUG 單：修好 → BUG-245 改 FIXED 並附 commit；`_bug-tracker.md` 由塔台更新。文件：`docs/agent-guide/remote-tower-notify.md`（權杖範圍表加受限 Worker）、`ct-plugin-install.md`〈面板一鍵派工〉、`antigravity-cli.md`（T1003 寫的〈已知限制〉兩條改寫）、`claude-session-name.md`（面板派工的名稱）；CLAUDE.md「遠端 Tower 通知」與「Antigravity CLI（agy）分頁」節各補一兩句（T0595，標題不改；CLAUDE.md 已超過 100k，盡量精簡）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫帳號、email、真實 session id、權杖、家目錄真實路徑（寫 `<使用者資料夾>`）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台（設計上的取捨，例如多個塔台時的規則、受限角色是否允許某個 channel，先問塔台再做）。工單狀態寫 `DONE`（L177）。"
---

# T1007 —「▶ 執行」改由主行程組命令＋Worker 不拿塔台權杖

## 背景

T1002 / T1003 發現兩件事，使用者都要併入 `0.8.1-pre.8`：
- U-105：B。右側欄「塔台 › 指揮塔」工單的「▶ 執行」開的 claude / codex 分頁沒有 BAT hooks、BAT MCP、session 名稱與 `agentKind`，標題是 `New Terminal`（agy 已由 T1003 補 preset）。要和 helper 派工一樣，改由主行程組命令。
- U-104：B（BUG-245）。這樣開的 Worker 拿到塔台權杖，能派工、宣告塔台、回答問題（使用者：越權）。有唯一塔台時綁塔台；沒有時發受限的 Worker 權杖。

## 範圍

- A：新的面板派工 IPC、主行程共用 helper 派工的命令產生器、Worker 標題、舊 bat-server fallback。
- B：角色決定（綁塔台 / 受限 Worker）、受限角色的 channel 表、存檔與重開、headless 同規則。

## 不做

- 改 helper 派工路徑與輸出、改既有契約字串與 exit code、Terminal Server / holder、發版。

## 驗收

- [ ] A：三種 agent 的「▶ 執行」與 helper 派工結果一致（命令、名稱、`agentKind`、hooks / MCP、標題）；工作區參數與 env 保留；舊 bat-server fallback
- [ ] B：一個塔台 → 綁塔台的 worker 權杖；沒有 / 多個 → 受限 Worker；被拒呼叫輸出；一般分頁仍 tower；⏻ / 重開維持
- [ ] unit / build / 兩個 typecheck 全綠；隔離實例實測表；〈相關通過案例〉
- [ ] BUG-245 FIXED；docs / CLAUDE.md；確認沒動 Terminal Server / holder

## 塔台補充（執行中 #1）

（2026-11-29 22:37，CT 塔台依 CT 6.5.0 定稿條文回覆，CT D972；BAT D589）

1. **綁塔台的 Worker 要出現在該塔台的 `scope=mine`**：CT 收單前以 `bat_list_terminals scope=mine` 找 `workorder` = 該工單的列取 session id 快照。綁定後的「▶ 執行」分頁必須出現在綁定塔台的 `terminal:list { scope: 'mine' }`，且帶 `workorder` 欄位（與 helper 派工的 Worker 列相同）；該塔台 `--close-worker T####` 照常可用（exit code 表不變）。加測試。
2. **受限 Worker 不設 `BAT_TOWER_TERMINAL_ID`**（CT 判斷分頁角色只看這個變數；不設 = CT 當成使用者自己開的分頁，ct-exec 不呼叫 bat-notify、直接給手動訊息，最乾淨）。🔴 受限標記不得放在 `BAT_TOWER_TERMINAL_ID`，也不要用會被 CT 誤讀成 Worker 的變數。回報區〈受限 Worker 的 env〉列出受限 Worker 分頁實際的 `BAT_*` / `CT_*` 變數**名稱**（不列值），綁塔台的 Worker 也列一份對照；塔台轉給 CT 補 6.5.0 的角色表。
3. **在「▶ 執行」分頁跑 `/control-tower`**：`--set-role tower` 被拒時 stderr 要含 `Forbidden`（CT 依此印「此分頁是 Worker 分頁…」提示）、exit 1；從那個分頁派工也是 exit 1。照現有 helper 錯誤輸出即可，確認並在回報區附實際 stderr。
4. 面板派工不設 `CT_MODE` 不變（CT 當成 `ask`：收尾只預填不 `--submit`、不走 `--ask`）。
5. 實測證據盡量依 CT 重跑要的格式整理（pre.8 重跑時照做，本單能做多少做多少）：綁塔台的 claude / codex Worker：工單檔（`session_ids`、〈完成狀態〉、收尾通知段）、Worker 的 bat-notify 指令 / 輸出 / exit code、收尾前 `get-state`（`agentKind` / `agentSessionId` / `claudeSessionName` / `workorder`）、bat-log 權杖角色行、塔台收到通知後的 `--close-worker` exit code；受限 Worker：bat-notify / `--ask` 有沒有呼叫、exit code、手動訊息全文、env 名稱清單；`/control-tower`：`--set-role` 的 exit code / stderr。

---

## 回報區

### 待塔台決策

#### Q-1：受限 Worker 權杖允許哪些 channel？
- 提問時間：2026-11-29T22:40:06+0800
- 選項：[A] 允許 `terminal:report-hook`，以及只對自己的唯讀查詢 `terminal:whoami` / `terminal:list`（`scope=mine`，只會列出自己；`workspace` / `towers` → NOT_OWNER）/ `terminal:get-state` / `terminal:read-output` / `terminal:wait` / `worktree:terminal-status`；`question:list` / `question:wait` 與其他全部拒絕 / [B] 同 A，但只留 `whoami` / `get-state`（`list` / `read-output` / `wait` / `worktree:terminal-status` 也拒絕） / [C] 其他：________
- Worker 建議：[A]，BAT MCP 8 個 tool 不帶 terminalId 時都問自己，對自己的輸出 / 等待不是越權（PTY 本來就是它自己的）；受限 Worker 不能 `--ask`，沒有題目可列，所以 `question:list` / `wait` 拒絕也不影響它。
- 影響範圍：`electron/remote/helper-capability.ts`（`HELPER_CHANNEL_ROLES`、`authorizeHelperQueryTarget`、`authorizeHelperListScope`）、測試、`docs/agent-guide/remote-tower-notify.md` 權杖範圍表
- 阻塞：否（先做 A 部分與 B 的角色決定；channel 表等答覆）

#### Q-2：受限 Worker 呼叫 `terminal:whoami` 時 `role` 回什麼？
- 提問時間：2026-11-29T22:40:06+0800
- 選項：[A] `role: 'worker'`、不帶 `towerTerminalId`，另加相加欄位 `restricted: true` / [B] 新值 `role: 'restricted'` / [C] `role: 'shell'`（與一般分頁相同） / [D] 其他：________
- Worker 建議：[A]，`role` 的值集合（`tower` / `worker` / `shell`）不變，只做相加；CT 依塔台補充 #1 第 2 點只看 `BAT_TOWER_TERMINAL_ID`，`role` 只影響 BAT MCP 讀者。
- 影響範圍：`electron/remote/helper-capability.ts` `helperQueryRole`、`electron/terminal-query-handlers.ts` whoami、`docs/agent-guide/helper-query-channels.md`
- 阻塞：否

#### Q-3：「▶ 執行」分頁的 PTY 已不在而重建（BAT 重開後還原、⏻ 時 PTY 已結束）時給什麼角色？
- 提問時間：2026-11-29T22:40:06+0800
- 選項：[A] 分頁存的綁定塔台仍在執行、仍是已宣告塔台、在同一工作區 → 再綁該塔台（worker 權杖）；否則（含原本就是受限）→ 受限 Worker / [B] 一律受限 Worker / [C] 照 helper 派工 Worker 現況變 tower 權杖 / [D] 其他：________
- Worker 建議：[A]，維持原角色而且絕不升成 tower（C 會讓 BUG-245 在重開後重現）；角色由主行程依 BAT 自己存的分頁欄位與目前 PTY 狀態決定，不收 helper 參數。PTY 仍在跑（Terminal Server 存活）時照 T0576 沿用存檔權杖紀錄（受限角色一起存）、⏻ 重啟沿用 PTY 紀錄，這兩種不受本題影響。
- 影響範圍：`electron/handlers/pty.ts`（`pty:create`）、`src/lib/pty-replay.ts`、分頁存檔欄位、測試
- 阻塞：否
