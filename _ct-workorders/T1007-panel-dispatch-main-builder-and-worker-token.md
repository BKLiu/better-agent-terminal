---
schema_version: 1
schema_kind: workorder
id: T1007
title: "指揮塔「▶ 執行」派工改由主行程組命令（claude / codex / agy 與 helper 派工同一套：hooks、BAT MCP、session 名稱、agentKind、Worker 標題；U-105：B），並修 BUG-245：Worker 分頁不再拿塔台權杖（有唯一塔台時綁塔台，否則發受限 Worker 權杖；U-104：B）"
type: feature
status: DONE
repo: better-agent-terminal
priority: P2
sizing: L
created_at: "2026-11-29T22:34:24+08:00"
started_at: "2026-11-29T22:36:47+08:00"
updated_at: "2026-11-29T23:14:05+08:00"
completed_at: "2026-11-29T23:14:05+08:00"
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
session_ids:
  - "b25cf29d-e13b-43c1-b12c-895146d1cd02"
isolation: worktree
worker_question_timeout: 30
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

（三題都經 BAT 通道答覆，見〈互動紀錄〉。）

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-11-29T23:14:05+08:00
- **branch**：`ct/T1007`
- **base_sha**：`2d75023175a9d1b39d5bd99db5cd90e1498453c9`
- **validated_sha**：`318be854bfdaa3e1236f5f4f48a4e17cdf885db2`
- **head_sha**：`318be854bfdaa3e1236f5f4f48a4e17cdf885db2`（與 validated 相同）
- **commits**：`2c019c10`（產品＋新測試＋文件＋CLAUDE.md）、`318be854`（既有測試的角色表 / 接線 source guard 更新）
- **session_id**：b25cf29d-e13b-43c1-b12c-895146d1cd02
- **Terminal Server / PTY holder**：未改（`git diff --name-only 2d750231..HEAD` 不含 `electron/terminal-server/`、`scripts/pty-holder.cjs`、`build/installer.nsh`）→ holder key 不變，不需 W6。
- 改動：39 檔（+1364 / −111）。

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`src/App.tsx` 等存在。C-2：無 `branch` 欄位。
- `CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1007`；`BAT_WORKSPACE_ID` 有設定（僅記錄）。

### 修正內容

**A（U-105：B）面板派工改由主機組命令**
- 新 channel `terminal:panel-dispatch`（`PANEL_DISPATCH_CHANNEL`，`electron/terminal-command-handlers.ts` `registerTerminalCommandHandlers`，本機與 headless 共用）：proxied（`electron/remote/protocol.ts`、`path-aware-channels.ts` 只轉 `cwd`）；🔴 不在 `HELPER_CHANNEL_ROLES`，handler 另拒 `ctx.helper`（`FORBIDDEN`）。參數 `{ id, cwd, skill: ct-exec|ct-done, workorder, agent, agentArgs, customEnv?, workspaceId?, workspaceName? }`（`parsePanelDispatchRequest` 驗證；`agent` 只收 `claude-cli` / `codex-cli` / `antigravity-cli`）。
- 主機用 helper 派工同一個 `createAgentPromptCommandBuilder` 組命令；builder 多一個選用 `agentArgs`（有給就原樣用，不查工作區 / Settings；helper 派工不帶 = 行為不變）。所以面板選 agent 與參數的規則與修正前相同（renderer 的 `resolveControlTowerAgentRuntime` ＋ `getEffectiveAgentArgs`），命令改成 helper 派工的形式：claude `--mcp-config=` / `--settings=` hooks / `--name=<ws> · Worker · T####`、codex `-c mcp_servers.bat.*` ＋ `check_for_update_on_startup=false` ＋ `codexSkillName`、agy `buildAgyPromptCommand` 的信任 `--settings`。PTY 記 `agentPreset`（= helper 派工的 `resolved.agentId`）與 `workorder`。
- renderer：四個呼叫點改呼叫 `dispatchControlTowerWorkOrder`（`src/utils/control-tower-launch.ts`），它加 `controlTowerDispatchEnv`（BUG-240）後送 `pty.panelDispatch`；主機回 `No handler for channel`（舊 bat-server）→ 走修正前的路徑（T0710 命令、BUG-240 env、BUG-242 `controlTowerDispatchAgent`），其他錯誤 / 拒絕不另建。成功後 `applyPanelDispatchOutcome`（`src/lib/panel-worker.ts`）以 `setAutoTitle` 設 `<Agent 顯示名> · Worker · T####`（`panelWorkerTerminalTitle`，`src/lib/external-terminal-title.ts`；使用者改名照舊優先）並以 `workspaceStore.setPanelWorker` 存 `panelWorker` / `workorder` /（綁定時）`towerTerminalId`。
- 不設 `CT_MODE`；工作區 env 原樣（含 `CLAUDE_CODE_SESSION_ID`）；BUG-059 沿用 builder / `claudeCliUpdateGuardEnv`（system runtime 不加 `DISABLE_UPDATES`）；「補結」送 `ct-done`。
- T1003 的 `controlTowerDispatchAgent` / `panelDispatchAgentPreset` 保留給舊 bat-server 的 fallback（唯一呼叫點收斂到 `dispatchControlTowerWorkOrder`），source guard 改寫。

**B（U-104：B，BUG-245）Worker 不拿塔台權杖**
- 角色決定唯一實作 `electron/panel-worker-role.ts`：`decidePanelWorkerRole`（工作區恰好一個執行中、已宣告的塔台 → `worker` 綁它；0 個 / 多個 → `restricted`）、`decideRebuiltPanelWorkerRole`（Q-3：A）、`applyPanelWorkerRole`（`BAT_TOWER_TERMINAL_ID` 一律由主行程設定或移除）。塔台清單 `PtyManager.listDeclaredTowers(workspaceId)`。
- 新角色 `restricted`（`electron/remote/helper-capability.ts`，Q-1：A）：`HELPER_CHANNEL_ROLES` 只在 `terminal:whoami` / `list` / `get-state` / `read-output` / `wait` / `worktree:terminal-status` / `terminal:report-hook` 加上它；範圍 `authorizeHelperQueryTarget` → 只有自己，`authorizeHelperListScope` → 只有 `mine`；`helperQueryRole` 回 `worker`，whoami 多 `restricted: true`、不帶 `towerTerminalId`（Q-2：A）。`issue(id, { restricted: true })`；存檔 / 還原（T0576）接受 `role: 'restricted'`（帶 `towerId` 的視為無效）；`isWorkerOf` / `hasWorkerCapability` 不算它。
- PtyManager：`helperRole: 'restricted'` 記在 PtyInstance，`create` / `restart` / Terminal Server recovery 都帶；`helperEnv(id, customEnv, { restricted })`（`buildLocalHelperEnv` / `buildHeadlessHelperEnv` 同規則，日誌 `[helper-cap] issued: terminal=<id> role=restricted`）；受限分頁連繼承來的 `BAT_TOWER_TERMINAL_ID` 也刪（BAT 在 Worker 分頁裡被啟動時會繼承；實測時本 session 就是這種環境）。
- 重建（Q-3：A）：已存分頁的 `pty:create` 帶 `panelWorker: { towerTerminalId? }`（renderer `panelWorkerCreateFields`，WorkspaceView 的還原與 ⏻ 兩處）；`pty:create` handler 依 `decideRebuiltPanelWorkerRole` 再綁或受限，payload 的 `helperRole` 一律丟掉；沒有 `panelWorker` 的分頁行為不變（tower）。
- 文件：`remote-tower-notify.md` 權杖範圍表加 `restricted` 列；`ct-plugin-install.md`〈面板一鍵派工〉；`antigravity-cli.md`〈已知限制〉兩條改寫；`claude-session-name.md`〈已知限制〉；`helper-query-channels.md` whoami 欄位；CLAUDE.md「遠端 Tower 通知」與「Antigravity CLI（agy）分頁」各補一句（標題未改，檔案 104,011 字）。

### 驗證

- `npm ci`（worktree）：exit 0。
- `npm run test:unit`（HEAD `318be854`）：**exit 0，Test Files 555 passed / 3 skipped（558），Tests 9945 passed / 42 skipped（9987）**。同一張單先前在 `2c019c10` 的完整執行有 5 個既有測試失敗（角色表 / 接線的 source guard：`helper-capability` 之外的 `local-helper-capability`、`terminal-blocked-state`、`terminal-handlers`、`terminal-query-handlers`、`worktree-status-handlers`），更新後 commit `318be854`，這次是 HEAD 的第一次完整執行。
- `npx vite build`：exit 0（`2c019c10`；`318be854` 只改測試檔）。
- `npm run typecheck`：0。`npm run typecheck:electron`：0（皆在 `318be854` 跑）。
- 新測試：
  - `electron/__tests__/panel-dispatch-t1007.test.ts`（19）：三種 agent 面板命令 = helper 派工命令（同一個 builder、同工單）、PTY `agentPreset` / `workorder`；env（`MSYS_NO_PATHCONV`、工作區 `CLAUDE_CODE_SESSION_ID`、無 `CT_MODE`）、`ct-done`、面板參數原樣；BUG-059（system 無 `DISABLE_UPDATES`、embedded 有）；helper 呼叫 `FORBIDDEN`、無效參數；proxied 且不在 helper 表；角色表（一個塔台 → 綁定、塔台 `scope=mine` 有 `workorder`、`findWorkerTerminals`；沒有 / 兩個 → 受限、工作區 env 的偽造 `BAT_TOWER_TERMINAL_ID` 與繼承的都不在）；受限 whoami / list；⏻ 重啟維持；已存分頁 `pty:create` 再綁 / 受限（塔台不在、別工作區、未宣告分頁）；一般分頁仍 tower、payload `helperRole` 被忽略；純函式。
  - `electron/remote/__tests__/helper-capability-restricted.test.ts`（30）：受限角色 channel 表 19 個 helper channel 逐一（允許 7、拒絕 12）＋表外 channel；範圍（自己 / 塔台 / 他人、mine / workspace / towers）；registry（`towerId` 被忽略、不算 worker）；存檔往返（不含權杖）、帶 `towerId` 的紀錄略過；`buildLocalHelperEnv` / `buildHeadlessHelperEnv` 同規則、一般分頁 tower、日誌不含權杖。
  - `src/utils/__tests__/control-tower-panel-dispatch-t1007.test.ts`（9）：送給主機的參數（四種 workspace agent 對應）、`ct-done`、舊主機 fallback（claude 命令、agy preset＋BUG-240 env）、沒有 API 也 fallback、拒絕 / 其他錯誤不另建；標題與角色寫入、save → load 往返、`panelWorkerCreateFields`。
  - 既有測試更新：`helper-capability.test.ts`（白名單）、`path-aware-channels-coverage.test.ts`（fixture）、`control-tower-dispatch-agent-bug242.test.ts` / `control-tower-dispatch-env-bug240.test.ts`（source guard 改到 `dispatchControlTowerWorkOrder`）、上列 5 個。
- 隔離實例實測（開發版 `dist-electron`、`--runtime=e2e-t1007-…`、隔離 userData，每輪結束 userData 已刪；未碰安裝版 BAT 與其 userData、未用預設 runtime；驅動前 `unset ORIGINAL_PATH`）。走真 UI：工作區預設 agent → 右側「塔台」→ T9003 → `button.ct-exec-btn`（App.tsx 呼叫點）。假 agent（PATH 上的 `claude` / `codex` / `agy`，記 argv、`BAT_*` / `CT_*` 名稱；claude 跑 BAT 的 SessionStart hook、agy 送 OSC＋BAT agy plugin；再以分頁自己的權杖呼叫 BAT MCP 與 helper）。假塔台 = 一個 raw command 分頁（tower 權杖）跑 `--set-role tower --bat-contract 2`、從 `scope=mine` 找 T9003、等 Worker 通知後 `--close-worker T9003 --delay-ms 500`。claude 以 system runtime（customPath = 假 `.cmd`，版本讀不到 → router 退回 PATH 上的 `claude`），所以沒有啟動 embedded 或真的 claude。

  | 情境 | 角色（log `[panel-dispatch]` / `[helper-cap] issued`） | 命令 / whoami | helper 呼叫（exit） |
  |---|---|---|---|
  | 綁塔台・claude | `role=worker tower=<塔台>` / `role=worker tower=…` | argv `--mcp-config=… --settings=…claude-settings.json /ct-exec T9003`；`agentKind: claude`、`agentSessionId` = 假 session id、`hooksStatus: ok (injected, set 2)`、`blockedDetection: hook`、`workorder: T9003`；標題 `Claude CLI · Worker · T9003` | `bat-notify --source T9003 --target <塔台> "T9003 完成"` → 0（`✓ Notified …`）；塔台 `scope=mine` 有該列（`role: worker`、`workorder: T9003`）、`--close-worker` → 0 |
  | 綁塔台・codex | 同上 | argv `-c features.daemon_auto_start=false -c mcp_servers.bat.* … -c check_for_update_on_startup=false $ct-exec T9003`；`agentKind: codex`、`hooksStatus: n/a (codex)` | notify 0；塔台 mine 列、close 0 |
  | 綁塔台・agy | 同上 | argv `--settings <信任 JSON> -i /ct-exec T9003`；`agentKind: antigravity`、`agentSessionId` 有、`hooksStatus: ok (plugin, set 1)`、`blockedDetection: osc` | notify 0；塔台 mine 列、close 0 |
  | 受限・claude / codex / agy | `role=restricted (no-tower)` / `role=restricted`；⏻ `pty.restart` 後再一次 `role=restricted` | 命令同上；whoami `role: worker`、`restricted: true`、無 `towerTerminalId`；`workorder: T9003`；存檔 `panelWorker: restricted` | 見下表 |
  | 兩個塔台・claude | `role=restricted (several-towers)` | 同受限 | 同受限 |
  | 一般分頁 | 假塔台（raw command 分頁）與各工作區的預設 agent 分頁 `role=tower` | 第一輪 codex / agy 的預設分頁也宣告成塔台，面板 Worker 因此依規則變成 `several-towers` → 受限、或「一個塔台」→ 綁該分頁（判定都符合規則；第二輪讓預設分頁不宣告，表上是第二輪） | — |
  | 真 agy（1.5.x，D953 隔離） | `role=restricted (no-tower)` | 經 `pty.panelDispatch`（工作區預設 claude-code，避免 agy 預設分頁）：`[agent-start] … started (osc idle)`、plugin `session-start` → `started`、`agy session=c0a9b27a`；`agy conversations list` 有一筆 23:13 `T9003 Execution`（id 前 8 碼相同，完整值依 D176 不寫）；session-start 後約 6 s 關閉分頁 | — |

  - 真 agy 那輪：`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` → `%LOCALAPPDATA%/ct650-accept/agy-home`（`APPDATA` / `LOCALAPPDATA` 未轉），沒有登入提示；keyring `gemini:antigravity` LastWritten 前後都是 `2026-11-29T14:21:01Z`（size 583，內容未讀）。prompt 是固定的 `/ct-exec T9003`（面板派工不能換 prompt），agy 只跑到第一個回合開頭就被關掉。
  - 真 claude 沒有跑：隔離的 `ct620-accept/claude-config` 裝了 CT，`/ct-exec T9003` 會變成一整輪 Worker，不是「一則短訊息」；改以假 claude＋單元測試涵蓋。
  - 證據（本機，不進 repo）：`%LOCALAPPDATA%/bat-t1007-evidence/`（`out-<情境>/worker-*.json`、`tower-*.json`、`bat-log.txt`、`saved-tabs.json`、`after-exec.png`、`accept.log`；`out-real-antigravity-cli/conversations.txt`；驅動 `accept.mts`、`fake-agent.mjs`、`tower-fake.mjs`）。
  - 偏差：① 假 claude 的 `claudeSessionName` 是 null：system runtime 讀不到假 claude 的版本 → `version-unknown` 不注入 `--name`（既有安全規則，helper 派工相同）；名稱由單元測試確認（`'--name=Repo · Worker · T0003'`）。② 假 agy 經 `.cmd` 轉手，JSON 的雙引號被 cmd 吃掉（argv 顯示 `{trustedWorkspaces:[…]}`）；真 agy 那輪是 `agy.exe`，信任與 session 都正常。③ 第一輪 codex / agy 的情境被預設分頁的宣告干擾（見上表），已重跑。④ 真 agy 那輪 BAT userData 落在 agy-home 底下（`USERPROFILE` 轉向），而我在 beforeLaunch 寫的設定檔落在實際 `%APPDATA%\BetterAgentTerminal-runtime-e2e-t1007-real-…`，確認只有 `settings.json` 後已刪除。

### 受限 Worker 的 env（塔台補充 #1 第 2 點）

- 受限 Worker 分頁的 `BAT_*` / `CT_*` 名稱（三種 agent 相同）：`BAT_HELPER_DIR`、`BAT_REMOTE_PORT`、`BAT_REMOTE_TOKEN`、`BAT_SESSION`、`BAT_TERMINAL_ID`、`BAT_USER_DATA`、`BAT_WORKSPACE_ID`。沒有 `BAT_TOWER_TERMINAL_ID`、沒有任何 `CT_*`；受限標記不在 env（只在主行程的權杖與 PtyInstance）。
- 綁塔台 Worker 對照：上述 7 個＋`BAT_TOWER_TERMINAL_ID`（= 塔台分頁 id）；同樣沒有 `CT_*`（面板派工不設 `CT_MODE`，第 4 點）。
- （遠端 headless 分頁另有 `BAT_SERVER_CERT_PATH` / `BAT_HELPER_LOG_DIR` / `BAT_HELPER_NODE`，規則不變。）

### 受限 / 綁定 Worker 下 CT 會碰到的 helper 呼叫（實際輸出，給 CT）

| 呼叫 | 受限 Worker | 綁塔台 Worker |
|---|---|---|
| `bat-terminal.mjs --set-role tower --bat-contract 2`（在該分頁跑 `/control-tower`） | exit **1**；stderr `Error: Not allowed to set the role of terminal <id>: Forbidden: role-not-allowed` ＋ `set-role: FORBIDDEN` | 同左（worker 本來就不能 set-role） |
| 派工 `bat-terminal.mjs --skill ct-exec --workorder T#### --notify-id <自己> --workspace …` | exit **1**；stderr `Error: Failed to create terminal: Forbidden: role-not-allowed` | 同左 |
| `bat-terminal.mjs --close-worker T#### --notify-id <自己>` | exit **1**；stderr `Error: Failed to close the Worker: Forbidden: role-not-allowed` ＋ `close-worker: ERROR` | 同左 |
| 收尾 `bat-notify.mjs --source T#### "T#### 完成"`（ask 模式，不 `--submit`） | 沒有 `BAT_TOWER_TERMINAL_ID` → exit **1**，stderr `Error: No target terminal ID (set BAT_TOWER_TERMINAL_ID or use --target)`（既有行為，未改；CT 依第 2 點根本不會呼叫） | `--target <塔台>` → exit **0**，stdout `✓ Notified <塔台前 8 碼>…: T#### 完成`（只預填） |
| `bat-notify.mjs --ask …`（CT ask 模式不走；僅確認） | exit **1**，stderr 同上＋`ask: USAGE`，不登記題目 | 未測（ask 模式不走） |
| BAT MCP `bat_whoami` | `role: worker`、`restricted: true`、無 `towerTerminalId`、`workorder` 有 | `role: worker`、`towerTerminalId` = 塔台 |
| BAT MCP `bat_get_state`（自己） | 正常（`agentKind` / `agentSessionId` / `hooksStatus` / `blockedDetection`） | 正常 |
| BAT MCP `bat_list_terminals scope=towers` | `NOT_OWNER`（`scope=towers needs a declared tower (--set-role tower)`） | 同左 |

- 被拒的呼叫沿用既有 `Forbidden: role-not-allowed` 與 exit code 1（未新增 exit code）；主行程日誌 `[RemoteServer] Helper invoke denied: channel=… role=restricted terminal=… reason=role-not-allowed`。
- 手動訊息全文：受限 Worker 沒有可通知的塔台，ct-exec 依 CT 規則顯示的收尾訊息就是 `T#### 完成`（BAT 不產生這段文字）。

### 相關通過案例（不回歸，R-G003）

| 案例 | 判定 | 依據 |
|---|---|---|
| 面板一鍵派工命令（T0710 codex skill 名稱、T0992 agy） | 改變（U-105：B 的目的）：改成 helper 派工的命令；舊 bat-server 仍是原命令 | panel = helper 命令測試；codex `$ct:ct-exec`（resolver）實測 `$ct-exec`（無 plugin）；fallback 測試 |
| BUG-240 / T0995 `MSYS_NO_PATHCONV=1` | 不變 | 新路徑與 fallback 都經 `controlTowerDispatchEnv`（source guard 改寫）；實測三種 agent 都有 |
| BUG-242 / T1003 agy preset | 不變（新路徑由主機記 preset；fallback 照舊） | 實測 agy `agentKind: antigravity`、plugin `started`；`panel-dispatch-agy-preset.test.ts` 通過 |
| BUG-239 env 清單（T0995） | 不變 | `claude-session-env` / `buildPtyEnv` 的清理未改；工作區 env 照傳（W4b-1 要保留） |
| BUG-059 | 不變 | system 無 `DISABLE_UPDATES`、embedded 有（測試＋實測 system） |
| BUG-155 / T0639（helper raw command 不記 preset） | 不變 | `panelDispatchAgentPreset` 與 helper 測試通過；新 channel 拒 helper |
| T0575 / T0576 / D149 / D167 權杖與 `scope=towers` | 一般分頁不變（tower）；面板 Worker 改 worker / restricted | 實測假塔台與預設分頁 `role=tower`；存檔往返測試；`terminal-list-towers` 測試通過 |
| T0607 / T0608 問答 | 綁定 Worker 同 helper Worker；受限 Worker 全拒 | channel 表測試；實測 `--ask` exit 1 |
| T0535 / T0537 `--close-worker`、歸屬 | 綁定 Worker 可被該塔台回收 | 實測 close exit 0；分頁存 `towerTerminalId` / `workorder`（`savedWorkerOwnership` 可用） |
| T0641 / T0642 session 名稱 | 面板 Worker 新增名稱（相加） | 測試 `--name=<ws> · Worker · T0003` |
| T0590 / T0600 hooks、`agentStarted` | 面板 claude 新增 hooks（相加） | 實測 `hooksStatus: ok (injected, set 2)`、`agentStarted: true` |
| T0584 BAT MCP | 面板 claude / codex 新增（相加） | 實測 argv |
| T0529 工作區啟動參數 | 不變（面板生效參數原樣傳） | 測試 `agentArgs` 原樣 |
| PLAN-071 T1002 W2 / W4a / W5 / W8a（helper agy 派工） | 不變 | helper 路徑只多一個不帶的選用參數；全套測試通過 |
| W6（osc blocked） / T1 / T2 / T4 / T6（塔台路徑） | 不變 | 塔台權杖、set-role、notify-hold、`scope=towers` 程式未改；全套測試通過 |
| W4b-1（面板 agy：`-i "/ct-exec T0003"`、`MSYS_NO_PATHCONV`、customEnv 保留） | 命令仍是 `-i '/ct-exec T####'`（引號依主機 shell）、env 保留 | 實測 agy argv、`FOO_WS`、測試 `CLAUDE_CODE_SESSION_ID` |
| B-239 / B-240 | 不變 | 同上兩列 |

### 遭遇問題

- 第一次完整 unit tests 有 5 個既有測試失敗（角色表與 main.ts `helperEnv` 簽章的 source guard），已更新並在新 HEAD 重跑全綠。
- 新測試在本 session（BAT Worker 分頁）裡跑時，PTY 繼承了外層的 `BAT_TOWER_TERMINAL_ID` / `CT_MODE`；因此受限 Worker 改成連繼承的 `BAT_TOWER_TERMINAL_ID` 也刪（產品修正），測試以 beforeEach 模擬繼承值並清掉 `CT_MODE`。
- 實測驅動的問題（偏差 ①～④）見〈驗證〉。

### 互動紀錄

- [22:40] Q-1／Q-2／Q-3 以 BAT 通道 `--ask` 送出（前兩題 `--no-pty-write`、第三題 `--submit`，exit 皆 0）。
- [22:41] Q-1: 受限 Worker 的 channel 表 → A（塔台）: A（BAT 塔台 D590）→ Action: 照 A 實作 `restricted` 角色表與範圍。
- [22:41] Q-2: whoami 的 `role` → A（塔台）: A，`role: 'worker'`＋`restricted: true`（D590）→ Action: `helperQueryRole` 回 worker、whoami 加相加欄位，文件說明。
- [22:41] Q-3: PTY 不在而重建的角色 → A（塔台）: A，絕不升成 tower、加測試涵蓋重開（D590）→ Action: `decideRebuiltPanelWorkerRole` ＋ `pty:create` 的 `panelWorker`。
- [塔台跨 session 通知到達時：22:37 補充之後、22:40 提問之前] 📥 塔台補充（執行中 #1）於〈額外節點：塔台跨 session 通知〉讀到 → 第 1 點：面板 Worker 記 `workorder`、綁定時出現在塔台 `scope=mine`（測試＋實測）；第 2 點：受限 Worker 不設 `BAT_TOWER_TERMINAL_ID`（連繼承的也刪），env 名稱列在〈受限 Worker 的 env〉；第 3 點：`--set-role` / 派工的 stderr 與 exit code 列在上表；第 4 點：不設 `CT_MODE`（確認）；第 5 點：實測證據依格式整理（本單沒有讓假 Worker 改寫工單檔，`session_ids` / 〈完成狀態〉不適用）。

### 後續建議（交塔台）

- CT 6.5.0 角色表：受限 Worker = 沒有 `BAT_TOWER_TERMINAL_ID` 的面板分頁；`/control-tower` 在面板 Worker 分頁 `--set-role` 會 `Forbidden` exit 1（綁定與受限皆是）。
- 遠端視窗要等 bat-server 更新到含 `terminal:panel-dispatch` 的版本才生效；舊 bat-server 是 T1003 的行為（tower 權杖）。
- helper 派工的 Worker 在 PTY 已不在而重建時仍會變 tower（T1003〈權杖角色〉①，本單只處理面板派工的分頁）；要不要比照 `panelWorker` 處理，交塔台決定。
- `_bug-tracker.md` 由塔台更新（BUG-245 → FIXED）。
