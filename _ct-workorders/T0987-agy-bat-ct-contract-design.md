---
schema_version: 1
schema_kind: workorder
id: T0987
title: "PLAN-071：BAT ↔ CT 的 agy 介面契約設計——逐項定案 CT HANDOVER H-1～H-9（欄位名、字串、exit code、最低版號、與既有契約的相容），並查 agy 設定目錄能否隔離"
type: research
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T14:44:37+08:00"
updated_at: "2026-11-29T15:03:21+08:00"
started_at: "2026-11-29T14:45:37+08:00"
completed_at: "2026-11-29T15:03:21+08:00"
session_ids:
  - "aa2d78fa-f91b-43b6-bbe6-0b223e15c18d"
target_version: "—（設計，不改產品）"
depends_on: []
related:
  - "CT HANDOVER（唯讀）：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/_ct-workorders/_handover-2026-11-29-agy-ct-650-bat-requirements.md`（CT D951）；CT 報告 `D:/ForgejoGit/@Gower_Labs/BMad-Guide/_ct-workorders/T0590-report-agy-ct-support.md` § 2～§ 5"
  - "PLAN-071（D536 / D537）；T0985 回報區（agy 事實）；T0986（P1 preset `antigravity-cli`，執行中，分支 `ct/T0986`）"
affects_files:
  - _ct-workorders/T0987-agy-bat-ct-contract-design.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 設計型研究：**不改產品程式與文件**，只寫本工單檔；結論寫在回報區。commit 只含本檔（`git commit --only _ct-workorders/T0987-agy-bat-ct-contract-design.md`）。🔴 BMad-Guide repo 只唯讀，不寫入。"
  - "🔴 產出：回報區〈介面契約（H-1～H-9）〉一表，每項寫：BAT 的回覆（接受 / 修改 / 不做）、**定案的介面**（channel / 欄位名與型別、helper 參數、stdout 行的確切字串、exit code、錯誤碼）、CT 怎麼判斷 BAT 支援、最低 BAT 版號（以 PLAN-071 階段寫：P2 / P3 / P4 的工單發佈版；目前預計下一版 `0.8.1-pre.7`，請標出哪些項目可以同一版、哪些要後一版，由塔台定版號）、實作落在 P2 / P3 / P4 哪一階段、對既有契約的影響（🔴 既有 claude / codex 的輸出、欄位、exit code 逐字不變；新增只做相加）。塔台會據此寫給 CT 的回覆檔。"
  - "🔴 各項要特別回答：**H-1** 欄位名（CT 建議 `agentSessionId`＋`agentKind`；考慮是否也給 claude / codex 填值、`null` 語意、結束紀錄保留、`claudeSessionId` 不變、持久化比照 `ClaudeSessionPersistence` 與否）。**H-2** `--set-role --agent antigravity` 與 BAT 顯示名（`towerTerminalTitle`）；舊 BAT 不認得時的行為（現況是否 exit 非 0，查 `scripts/bat-terminal.mjs` / `electron/terminal-role.ts`）。**H-3** agy 的 `hooks:` 值與代號表（P2 的 BAT agy plugin：`ok (plugin, set <n>)`、`none (<代號>)`），每個代號的修正提示；對照 `src/lib/hooks-status.ts`、`computeHooksStatus`。**H-4** OSC `kind=question` 對到哪個 `blockedReason`（現行 codex 一律 `input`；是否新增 `question` 給 agy，影響 `notify-hold` 的選單交接 `considerMenuEsc` / `menuEscDecision` 與 T0965 / T0968）、能力宣告行的確切字串與輸出條件；🔴 注意 agy Esc 後回合**繼續**（模型收到 `A1: User Skipped`），對 BAT「Esc 後等 `question` 清除＋安靜再送文字」的影響（T0985 Q15：文字會先進 queued messages、回合結束後以一般訊息送出）。**H-5** OSC 啟動確認：版本門檻（agy `>= 1.4.0`）、`blockedDetection: osc`、`started:` 行，最低 BAT 版號。**H-6** 派工命令組字串（`-i`、yolo `--dangerously-skip-permissions`、不加 `--name`、Git Bash `MSYS2_ARG_CONV_EXCL`），U-86：A 的 `--settings`（JSON 內容、只信任該次落點、不存檔，T0985 §3），使用者自訂參數已含 `--settings` 時的合併規則（agy 是否接受兩個 `--settings`？以 `agy --help` / 實測確認，不行就定合併或拒絕規則）。**H-7** worktree 隔離派工：U-86 的 `--settings` 能否涵蓋 `.bat-worktrees/…`（落點就是 worktree 路徑），支援或回錯誤碼（新錯誤碼要與既有 exit 7 `WORKTREE_FAILED` 等不衝突）。**H-8** 強制派 Claude Worker 的 `--agent` 值（查 `normalizeAgentAlias`：`claude` → ？、`claude-cli`；寫出 CT 應送的值與現行哪一版起就有效）。**H-9** `ct-install-detect.ts` 認得 `~/.gemini/config/skills/ct-exec/SKILL.md`：做 / 延後與規模。"
  - "🔴 另查（CT 驗收要用）：agy 的設定目錄能否隔離（env 或旗標覆寫 `~/.gemini`，例 `ANTIGRAVITY_APP_DATA_DIR`、`GEMINI_*`、`HOME` / `USERPROFILE` 覆寫的效果、登入憑證在 OS keyring 是否跟著隔離）。可用本機已安裝並登入的 agy 1.5.20 實測，🔴 只在 scratchpad 測試目錄、不改使用者層 agy 設定、不讀 / 不印任何憑證或 token；實測會用到少量配額，能用 `--help`、`agy config`、文件、執行檔字串判斷的先用。"
  - "🔴 需要使用者裁示的產品選擇（例：H-4 是否新增 `blockedReason` 值、H-7 不支援還是支援）寫成選項＋推薦，由塔台轉使用者；🔴 不得自行對 CT 塔台發訊息。"
  - "🔴 驗證：設計單不跑 `test:unit` / build。可讀 T0986 分支（`git -C <repo> show ct/T0986:<path>`）了解 P1 定下的 preset 與 alias，但不寫入它的 worktree。"
  - "🔴 Git：只 `git add` / commit 本工單檔；不 push、不開分支。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。"
  - "🔴 公開 repo（D176）：不寫帳號、email、家目錄真實路徑。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0987 — agy 的 BAT ↔ CT 介面契約設計（H-1～H-9）

## 背景

CT 塔台 2026-11-29 發正式 HANDOVER（CT D951）：CT 6.5.0 支援 agy（runtime id `antigravity`）需要 BAT 配合 9 項，請 BAT 逐項回覆接受 / 修改 / 不做，並給定案的欄位名、字串、最低版號；CT 依此寫 6.5.0-pre.1 規範（pre.1 = agy Worker，依賴 BAT P2＋P3；pre.2 = agy 塔台，依賴 BAT P4）。BAT 的 P2～P4 工單也要照這份契約寫，所以先定契約。

## 範圍

- H-1～H-9 逐項定案（介面、相容、版號、階段）。
- agy 設定目錄能否隔離（CT 驗收環境用）。
- 需要使用者裁示的選項。

## 不做

- 不改產品程式與文件；不寫 BMad-Guide；不直接回覆 CT 塔台（塔台寫回覆檔）。

## 驗收

- [ ] 〈介面契約（H-1～H-9）〉表：回覆、定案介面、判斷方式、版號 / 階段、相容影響
- [ ] H-4 / H-6 / H-7 的行為細節有證據（程式位置或實測）
- [ ] agy 設定目錄隔離的結論與證據
- [ ] 需要使用者裁示的選項（含推薦）

## 塔台補充（執行中 #1）

**時間**：2026-11-29T14:59:30+08:00
**補充內容**：
> CT 塔台 T0591 已實測 agy 設定目錄隔離（BMad-Guide `_ct-workorders/T0591-report-ct650-prep.md`，CT commit 31c578f，可唯讀參考）：agy 沒有設定目錄參數 / 變數，但資料目錄跟著 `USERPROFILE` / `HOME`（含 `HOMEDRIVE` / `HOMEPATH`）走；轉到新資料夾後設定、skills、MCP、plugin、session 紀錄、log 都寫進新資料夾，真實 `~/.gemini`、`~/.agents`、`%LOCALAPPDATA%\agy`、`%APPDATA%\antigravity` 前後相同。登入**無法隔離**（認證管理員只有一個 `gemini:antigravity` 項目），隔離後不用重登，但 token 刷新可能改寫該項目；不要轉 `APPDATA`（推論會要求重登）；配套 `GIT_CONFIG_GLOBAL`、`CLAUDE_CONFIG_DIR`。
> CT 另觀察到真實 home 在 14:38～14:56 有 agy 在跑（14:51 `onboarding.json`、`credential-user-scope` 被改寫，14:53 keyring LastWritten 改變，14:55～14:56 pid 36900）。CT 另提縱深防禦建議（不依賴）：BAT 本機 PTY 會把 `CLAUDE_CODE_*`（含 `CLAUDE_CODE_SESSION_ID`）傳給子程序（`pty-manager.ts:557-565`）。

**新指示**：
> 1. 〈agy 設定目錄隔離〉直接引用 T0591 的結論，不必重測；若你已測過，對照兩邊結果寫一段即可。
> 2. 🔴 之後若還要執行 agy，一律把 `USERPROFILE` / `HOME`（含 `HOMEDRIVE` / `HOMEPATH`）轉到 scratchpad 的資料夾再跑，不在真實 home 執行；不轉 `APPDATA`。
> 3. 回報區列出本單**每次**執行 agy 的時間（起訖）與是否在真實 home，供塔台回覆 CT 的時間對照。
> 4. H-1 順帶回答：新分頁要不要不繼承 `CLAUDE_CODE_SESSION_ID` 等 `CLAUDE_CODE_*`（查 `pty-manager.ts` 該段、`buildPtyEnv` / `buildServerPtyEnv` 的現行行為與影響面，例如是否有 BAT 自己的功能依賴它），寫成建議＋選項，由塔台轉使用者；本單不改程式。

**範圍與驗收**：`affects_files` 不變；驗收不變。
**已完成部分**：不影響。

---

## 回報區

### 完成狀態

- **狀態**：DONE（設計研究完成；驗收 4 項都有對應章節）
- **session_id**：aa2d78fa-f91b-43b6-bbe6-0b223e15c18d
- **commit**：只有本工單檔（產品程式、文件未動；BMad-Guide 只讀；T0986 分支只用 `git show` / `git diff` 讀）
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename(REPO_ROOT)` `better-agent-terminal`；C-1 工單在 repo 內；C-3 `affects_files` 只有本工單檔 → 不適用；C-2 無 `branch` 欄位。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。不是 worktree（`CT_HOME` 未設）。
- **驗證**：設計單，不跑 `test:unit` / build（工單規定）。證據 = 程式位置（`檔:行`）＋ T0987 實測（agy 1.5.20，scratchpad，見〈實測紀錄〉）＋ T0985 事實。

### 結論摘要

1. 9 項的 BAT 回覆：**接受 6（H-1、H-3、H-5、H-6、H-7、H-8）／修改 2（H-2、H-4）／延後 1（H-9）**，沒有「不做」。既有 claude / codex 的輸出、欄位、exit code 都不變；新增只做相加（新欄位、新代號、新的一行 stdout，只在 agy 分頁出現）。
2. **H-2 的前提要更正**：`--set-role` 的 `--agent` 從 T0562 起就只是顯示名提示，BAT 不認得的值一律**忽略並 exit 0**（`electron/terminal-role.ts:19-20`、`:193-199`），從來不是 exit 非 0。所以 CT 不能用 `--set-role` 的 exit code 判斷 BAT 認不認得 agy；改看 H-1 的 `agentKind` 或 H-4 的能力行。
3. **H-6 實測**：agy 的 `--settings` **重複給時只取最後一個、整個取代、不合併**；`trustedWorkspaces` 是字串陣列；信任比對是**精確的 cwd 字串**（不涵蓋父目錄、也不認 git 根；大小寫敏感；`/` 與 `\` 等價）；不存檔（下一次沒帶就又跳對話框）。U-86：A 可行。
4. **H-7 支援**：worktree 落點 = Worker 的 spawn cwd，把它放進 `trustedWorkspaces` 就不會跳對話框，不需要新 exit code。🔴 實作注意：現行派工流程是**先組命令、後建 worktree**，P3 必須用建好之後的最終 cwd 組信任參數。
5. **agy 設定目錄隔離**：以 CT T0591 的結論為準（`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 轉向可隔離設定與狀態；登入 keyring 無法隔離；不轉 `APPDATA`），本單實測一致，另補互動模式首次啟動要人工走完 onboarding（主題、服務條款／隱私權同意）。🔴 **T0591 § 1.3 記錄的真實 home 變動（14:49～14:56，含 14:53:38 keyring `LastWritten`）是本單在真實 home 執行 agy 造成的**（〈本單的 agy 執行時間〉）。
6. **需要使用者裁示 6 題**（〈需要使用者裁示的選項〉D-1～D-6），全部附推薦。D-6 是補充要求的 `CLAUDE_CODE_*` 繼承：建議丟掉固定的 session 身分清單，因為父 claude 的跨 session 訊息權杖也會進每個分頁。
7. **版號**：CT 6.5.0-pre.1 需要 BAT P1＋P2＋P3，**建議三者同一版發**（目前預計 `0.8.1-pre.7`），CT 才有單一的支援信號（`agentSessionId` 鍵存在）；CT pre.2 需要 P4，可以同版或後一版，由塔台定。

### 介面契約（H-1～H-9）

> 欄位、字串一律照下表逐字實作；「現況」欄的 `檔:行` 以 main `2c801373` 為準。版號欄寫 PLAN-071 階段，實際版號由塔台定。

| # | BAT 回覆 | 定案的介面 | CT 怎麼判斷 BAT 支援 | 階段 | 對既有契約的影響 |
|---|---|---|---|---|---|
| **H-1** session id | **接受**（欄位名照 CT 建議） | `terminal:whoami`、`terminal:list` 每列（scope `mine` / `workspace`）、`terminal:get-state` 加兩個鍵：<br>• `agentKind: "claude" \| "codex" \| "antigravity" \| null`：分頁的 runtime，依 PTY 的 agent preset（`claude-cli*` / `claude-code*` → `claude`；`codex-cli` / `codex-agent*` → `codex`；`antigravity-cli` → `antigravity`；其他或沒有 → `null`）。<br>• `agentSessionId: string \| null`：該 runtime 的 session id。claude = `SessionStart` hook 的 `session_id`（與 `claudeSessionId` 同值）；antigravity = BAT agy plugin `SessionStart` 的 `conversationId`；codex = `null`（BAT 沒有 codex hook）。UUID 驗證沿用 `CLAUDE_SESSION_ID_PATTERN`。<br>• 🔴 `null` 不代表沒有 session（同 `claudeSessionId`）。值只收「分頁自己那個 runtime」的回報（agy plugin 的回報帶來源標記，P2 定）。<br>• 結束紀錄保留兩鍵（同 `ExitedPtyRecord.claudeSessionId`）。<br>• 持久化：**比照 `ClaudeSessionPersistence`**（`electron/claude-session-name-record.ts:205`），`claude-sessions.json` 的項目加 `kind`（沒有 = claude，舊檔照讀），BAT 重開、Terminal Server 存活時還原；headless 不持久化（同現況）。日誌只記前 8 碼。<br>• `scope: "towers"` 的列只加 `agentKind`（識別用），🔴 仍不給任何 session id（T0643 規則）。<br>• MCP：`bat_whoami` / `bat_list_terminals` / `bat_get_state` 的 `structuredContent` 本來就整包轉出（`scripts/bat-mcp.mjs:375`），只更新 tool 說明。 | 回傳有 `agentSessionId` 鍵 = 支援；沒有 = 舊 BAT（照現行降級）。`agentKind: "antigravity"` 同時表示 BAT 認得 agy 分頁 | P2 | `claudeSessionId` / `claudeSessionName` 的語意與值不變（🔴 永遠不放 agy 的值）；只增鍵。是否也替 claude 填 `agentSessionId` 見 D-5 |
| **H-2** `--set-role --agent antigravity` | **修改**（介面接受，判斷方式改） | 指令照 CT 寫法：`--set-role tower --agent antigravity …`。<br>• `--agent` 只是顯示名提示，BAT 不認得的值忽略並 exit 0、stderr 無訊息（`electron/terminal-role.ts:193-199`；日誌 `(--agent … unknown, ignored)`）。T0562 起一直如此，CT 期待的「不認得時 exit 非 0」不成立。<br>• 標題（`towerTerminalTitle`，`src/lib/tower-terminal-title.ts`）：分頁自己的 preset 優先 → agy preset 分頁是 **`Antigravity CLI · Tower`**（P1 preset 名稱 `Antigravity CLI`，`ct/T0986:electron/agent-runtime/agent-registry.ts:221`）。沒有 preset 的分頁（在 shell 手打 `agy`）：P1 起 `antigravity` 經 `normalizeAgentAlias` 的 `<lower>-cli` 規則 → `antigravity-cli` → 同一標題；P1 之前 → `Terminal · Tower`。`--agent agy` 也可（P1 alias）。<br>• exit code、stdout 的 `✓ Tower role set:` / `mode:` / `bat-contract:` 行都不變 | 不需要信號（標題只是外觀）。要知道 BAT 認不認得 agy 分頁：看 H-1 `agentKind`（P2）或 H-4 能力行（P4）；🔴 不要拿 `--set-role` exit 0 當支援信號 | P1（T0986 已涵蓋，P4 不必另做） | 無 |
| **H-3** `hooks:` 行 | **接受**（定 agy 的值與代號） | 文法不變（`ok (<origin>, set <n>[, plugin-outdated])` / `none (<代號>)` / `n/a (codex)`），agy 分頁只會出現：<br>• `  hooks: ok (plugin, set <n>)`：這個 PTY 收過 BAT agy plugin 的回報。`<n>` = agy hook 組的版號（新常數，例 `BAT_AGY_HOOK_SET`，從 1 起，與 claude 的 `BAT_HOOK_SET` 分開計）。agy 沒有 `injected`（BAT 只能經 plugin 注入，不替使用者安裝）。<br>• `  hooks: ok (plugin, set <n>, plugin-outdated)`：plugin 的組比這版 BAT 舊。提示：「BAT agy plugin 比這版 BAT 舊，請重新安裝 plugin（缺少的事件不會回報）」。<br>• `  hooks: none (agy-plugin-missing)`：agy 分頁沒有收到 plugin 回報（沒裝、停用、裝之前就開著的 agy）。`--set-role --bat-contract` 照現行最多等 2 s。提示：「這個 agy 分頁沒有 BAT agy plugin 的回報：session id 與被中斷後的 resume 不可用；等待使用者的偵測與回合訊息卡走 OSC，不受影響。安裝方式見 README〈BAT agy plugin〉，裝好後重開分頁。」<br>• 不使用 `n/a (antigravity)`。<br>• 新代號只有 `agy-plugin-missing`；加進 `HOOKS_NONE_REASONS`（`src/lib/hooks-status.ts:11`）與 helper 的複本（`scripts/bat-terminal.mjs:1624`），顯示文字依分頁 runtime 選（claude 的提示文字不變）。 | 有 `hooks:` 行且值是上面兩種之一 = 支援。🔴 **舊 BAT 對 agy 塔台會印 `  hooks: none (not-launched-by-bat)`**（`hooksAgentKindOf` 不認得 `antigravity-cli`，塔台 → 這個代號，`electron/claude-hooks-status.ts:130-165`），CT 對 agy 塔台要把「上面兩種以外的值」一律當成「BAT 不支援 agy hooks」 | P2 | claude / codex 的值與代號不變；舊 helper 遇到新代號不印 `hooks:` 行（`hooksLine` 只印認得的值） |
| **H-4** 選單交接 | **修改**（不新增 `blockedReason` 值，改用既有的 `question` / `permission`）；選項見 D-1 | **(a) OSC 對應**（只限 `app=antigravity`）：`state=blocked:kind=permission` → `blockedReason: permission`；`kind=question` → `question`；其他 kind（T0987 實測還有 `kind=auth`）或沒有 kind → `input`；`source: "osc"`。codex / claude 的 OSC 照舊一律 `input`（`src/lib/codex-terminal-state.ts:14`、`:24`）。<br>**(b) 清除**：只由 OSC（`idle` / `working` / `done` / `error` / `clear`）、PTY 結束、recovery 清除；使用者輸入與滑鼠按下不清除（同 codex `input`）。<br>**(c) 選單紀錄**：agy 的 `kind=question` 開一筆選單紀錄（`openedAt` = BAT 收到時間），下一個 OSC 狀態就關閉；`hasOpenQuestionMenu` / `questionMenuOpenedAt` 照此回答。T0965 的 Esc（`considerMenuEsc`，`electron/notify-hold.ts:1027`）與 T0968 的 `menu_open` 判斷（`menuEscDecision`，`:181`）**不改程式**，對契約 2 的 agy 塔台直接適用。<br>**(d) Esc 之後**：agy 收到 `A1: User Skipped` 後回合繼續、OSC 變 `working`（T0985 Q15）。BAT 照現行規則：PTY 有回應 → 選單已關 → 等 `NOTIFY_HOLD_QUIET_MS` 等一般條件 → 送文字＋Enter。agy 回合還在跑時，文字進 queued messages，回合結束後以一般使用者訊息送到（T0985 Q15 實測）。同一則回答最多一個 Esc（`queue.menuEsc?.holdId === head.holdId` 就不再送）；模型若又開選單，該回答保留到選單關閉。**CT 的 T-05 規則（收到 `User Skipped` 就簡短結束回合、不重開）是這條路的前提。**<br>**(e) 能力行**：`--set-role` 帶 `--bat-contract` 時，在 `hooks:` 行之後（沒有 `hooks:` 行就在 `bat-contract:` 行之後）多印 **`  agent-menu: ok`**。輸出條件：分頁 `agentKind` 是 `antigravity`、這個分頁收過 `app=antigravity` 的 OSC 7501（`blockedDetection: osc`）、BAT ≥ P4。其他情況不印（沒有 `none` 版本）；claude / codex 分頁永遠不印。 | `--set-role` stdout 有 `  agent-menu: ok` = agy 塔台可以開 `ask_question`；沒有 = 用文字範本 | (a)(b)：P2；(c)(d)(e)：P4。P2 先發而 P4 未發時，P2 不對 agy 分頁送選單 Esc（回答保留到選單關閉，安全） | 不新增 `blockedReason` 值；`blockedReason: question/permission` 搭配 `source: "osc"` 是新組合（只在 agy 分頁）。CLAUDE.md「osc 分頁一律 `input`」的敘述要在 P2 改寫。claude / codex 的對應、T0965 / T0968 的程式不變 |
| **H-5** 啟動確認與斷點 D | **接受** | • agy 分頁（P1 preset）與 agy 派工：`agy --version` ≥ **1.4.0**（`execFile` + 5 s timeout、路徑 + mtime 快取，比照 `createCodexOscVersionCheck`）→ 啟動即 `blockedDetection: osc`，第一個 `app=antigravity` OSC 7501 之前 `agentStarted: false`，之後 `true`。確認不到（版本讀不到或太舊）→ `none` → `agentStarted: null`。<br>• Windows：agy 分頁的 PTY env 加 `AGY_CLI_OSC7501=on`（只限 agy，經 `PtyManager.buildPtyEnv()`；ConPTY 擋掉探詢回覆，T0985 T2 / T3）。非 Windows 照現行回覆探詢。<br>• helper 輸出字串不變：`  started: <ISO>` exit 0 / `  started: unknown` exit 0（stderr `wait-started: <CODE>`）/ `  started: unconfirmed` exit **8**（stderr `create: LAUNCH_UNCONFIRMED`）；🔴 `none` 一律回 `unknown`、絕不回 `unconfirmed`。<br>• 斷點 D：`blocked` + `source: "osc"`，reason 依 H-4 (a)。<br>• T0987 實測注意：**信任對話框本身會送 `state=blocked:kind=permission`**，所以它也算「第一個序列」→ `started:` 會成立。正常派工帶了 U-86 的信任參數就不會出現（見 H-6 實測）；若 BAT 沒加（D-2 A 的情況），Worker 會顯示 `started` 之後立刻 `blocked`（`permission`），CT 照一般 blocked Worker 處理。另：全新的 agy 家目錄第一次啟動，onboarding 的主題選單送 `kind=question`。 | 現行信號＋BAT 版號（P2 起）。P2 之前 agy 分頁是 `none`：`started: unknown`、斷點 D 不觸發（現行降級） | P2 | 無（字串、exit code 不變） |
| **H-6** 派工啟動參數 | **接受**（細節見 D-2、D-3） | `--agent antigravity-cli`（或 `antigravity`、`agy`、`default` 解析成它）＋ `--skill ct-exec\|ct-done --workorder T####` 時，命令組成（依序）：<br>1. `agy`（preset `defaultCommand`）<br>2. BAT 的信任參數：`--settings <JSON>`，JSON 固定是 `{"trustedWorkspaces":["<spawn cwd>"]}`，只有一項，`<spawn cwd>` = BAT 交給 PTY spawn 的 cwd 字串（worktree 派工時是建好後的路徑，見 H-7）；`JSON.stringify` 後以 `quoteArgForShell` 依派工 shell 加引號；建議路徑一律用 `/` 分隔（T0987 實測與 `\` 等價，少一層跳脫）。只放命令列、不寫任何檔（U-86：A）。派工日誌記一行信任決定（例 `[agent-command] agy trust id=… trusted=cwd\|skipped(user-settings-arg)`）。<br>3. 生效的自訂參數（`antigravity-cli` 的工作區 / Settings 值，`resolveEffectiveAgentArgs`）。<br>4. `-i <prompt>`，prompt = `/ct-exec T####` / `/ct-done T####`（`buildControlTowerSkillPrompt` 對非 codex 已給 `/…`，`electron/terminal-command-handlers.ts:1080-1083`），以 `quoteArgForShell` 加引號。<br>• 不加 `--name`（agy 沒有，未知旗標 exit 2）、不加 BAT MCP 參數（agy 的 MCP 只能經 plugin，P2）。<br>• yolo：BAT **不自動加** `--dangerously-skip-permissions`（helper 派工對 claude / codex 也從不加權限旗標，`agentRegistry.buildLaunchCommand(agentId, undefined, extraArgs)` 不帶 launch options，只來自自訂參數；見 D-3）。<br>• Git Bash：helper 派工本來就在新分頁 env 設 `MSYS_NO_PATHCONV=1`（`scripts/bat-terminal.mjs:1296-1300`，BUG-075 / T0341），`/ct-exec` 不會被改寫成路徑，**不需要** `MSYS2_ARG_CONV_EXCL` 前綴（那是 T0946 給 renderer 塔台啟動用的）。P3 驗收在 Git Bash 實測一次。<br>• **自訂參數已含 `--settings`**（`--settings` 或 `--settings=` 開頭的 token）：agy 只取最後一個且整個取代（T0987 實測），兩者無法並存 → 推薦 D-2 A：BAT 不加自己的信任參數，記日誌原因 `user-settings-arg`；此時新資料夾會跳信任對話框（Worker `blocked` / `permission`）。CT 文件照 CT W-20 寫「agy 的自訂參數不要放 `--settings`」。 | 派工 exit code、`--wait-started`（不變）。🔴 P3 之前的 BAT（有 P1 沒 P3）派 agy 會組成 `agy … "<prompt>"`（位置參數）→ agy exit 2、`started: unknown`，所以 CT 要等 P3 的版號；P1 之前的 BAT 回 `--agent` 不認得（exit 1，T0527 `unknownAgent`）。P1～P3 同版發就沒有這個空窗 | P3（`AGY_CLI_OSC7501` 屬 P2） | claude / codex 的命令組字串不變（只加 agy 分支） |
| **H-7** worktree 隔離派工 | **接受（支援）**；不支援的替代見 D-4 | • `--isolation worktree` 派 agy：信任參數的 `<spawn cwd>` = worktree 內的 cwd（`CtWorktreePrepareResult.cwd`；從子目錄派工時是 worktree 裡對應的子目錄，`electron/ct-worktree.ts:550-623`）。agy 信任比對是精確 cwd（T0987 實測：父目錄、git 根都不涵蓋），所以一定要用這個最終路徑。<br>• 🔴 現行 `terminal:create-agent-command` 先 `buildAgentPromptCommand`（`electron/terminal-command-handlers.ts:817`）、後在 `createWithCommand` 裡 `ctWorktree.prepare`（`:632-634`），P3 要把 agy 信任參數改在 prepare 之後用最終 cwd 組。<br>• worktree 每次都是新資料夾，信任不存檔，所以每次派工都帶。<br>• 不需要新 exit code；worktree 建立失敗照舊 `create: WORKTREE_FAILED` exit **7**。現有 exit code：1、3、4、5、6、7、8、9（`scripts/bat-terminal.mjs:275-299`），本契約沒有新增。 | 派工 exit 0 + `--wait-started` 回 `started` 且之後不是 `blocked`/`permission` = 正常；版號 P3 | P3 | 無 |
| **H-8** 強制派 Claude Worker | **接受** | CT 送 **`--agent claude-cli`**（Claude Code CLI 分頁，canonical 值）。<br>• `--agent claude` 經 `normalizeAgentAlias` 的 `<lower>-cli` 規則也是 `claude-cli`（`electron/terminal-command-handlers.ts:396-407`，T0527，首發 `v0.6.0-pre.9`）；`--agent claude-code` 經 `toTerminalDrivenAgentId` 也落到 `claude-cli`（`:1063-1068`）。三者結果相同，建議寫 `claude-cli` 避免依賴 alias。<br>• 不要用 `default`：它依落點工作區解析，可能是 codex 或 agy（CT W-09 指出的洞）。<br>• 套用的自訂參數是落點工作區 / Settings 對 `claude-cli` 的生效值（與 UI 一致）。 | 不需要信號：`claude-cli` 在所有支援 `--skill` 派工的 BAT 都有效 | 現行（無工作） | 無 |
| **H-9** 安裝狀態偵測 | **延後**（P3 尾端，XS～S；不擋 CT pre.1） | 盤點結果：派工的 prompt 對 agy 一律是 `/ct-exec`（CT 6.5.0 只有 zip），**不需要偵測**；skill 面板與 `*` 補全只服務 Claude 面板（`claude:scan-skills`），agy 沒有 BAT 面板 → 不適用。真正會受影響的三處：<br>(a) `ct:read-config-sources` 的預設層候選（`ctConfigCandidates`，`electron/handlers/ct-config.ts:47`）只看 Claude / Codex 的 skill 目錄 → 只裝了 agy 版 CT 的主機讀不到預設層：加 `~/.gemini/config/skills/control-tower/references/tower-config.md` 當最後一個候選。<br>(b) 總覽的安裝狀態（`detectCtInstalls`，`electron/ct-install-detect.ts:366`）加 `antigravity: { manual }`（只找 `~/.gemini/config/skills`；`~/.agents/skills` 已歸 Codex），回傳形狀只增鍵。<br>(c) 面板一鍵派工（`resolveControlTowerAgentRuntime`，`src/utils/control-tower-launch.ts:25`）對非 codex preset 一律退回 `claude "/ct-exec …"`；agy preset 的工作區要改成 `agy -i "/ct-exec …"`（同 H-6 的信任參數）——建議併入 P3 一起做，否則面板按鈕在 agy 工作區仍開 claude（現況，不是錯誤）。 | —（CT 不依賴） | P3 尾端或後續 | 只增鍵／候選；claude / codex 判斷順序不變（T0710 規則） |

### H-1 補充：新分頁要不要繼承 `CLAUDE_CODE_*`（塔台補充執行中 #1 第 4 點）

**現況（程式）**
- Electron 本機：`PtyManager.buildPtyEnv()`（`electron/pty-manager.ts:603-647`）以 `inheritedEnv()`（`:557-565`）為底，Electron 沒有設 `dropInheritedEnv`，所以 BAT 主行程的整份 `process.env` 都進每個 PTY。BAT 自己只加一個 `CLAUDE_CODE_NO_FLICKER=1`（`:641`），並在 `:648-` 刪掉繼承的 `BAT_REMOTE_*`（T0575）。
- Terminal Server：`buildServerPtyEnv`（`electron/terminal-server/server.ts:77-`）以 **server 自己的 `process.env`** 為底（只去掉 `TERMINAL_SERVER_OWN_ENV_KEYS`），再疊 host 送來的 env。所以就算主行程丟掉某鍵，server 行程從 fork 時繼承的值仍會進 PTY；Windows 的 PTY holder 跨升級存活，舊值會留到 holder 重啟。
- headless bat-server：`dropInheritedEnv: isHeadlessScrubbedEnvKey`（`electron/remote/headless-entry.ts:102-104`、`:396`），只丟 `BAT_*`。
- BAT 有沒有功能依賴繼承的 `CLAUDE_CODE_*`：`electron` / `src` / `scripts` 沒有任何地方讀 `CLAUDE_CODE_SESSION_ID`；其他命中都是 BAT 自己設的（`CLAUDE_CODE_NO_FLICKER`、面板 SDK 的 `CLAUDE_CODE_ENABLE_TODO_TOOLS`）或使用者的設定（遠端工具探測的 `CLAUDE_CODE_OAUTH_TOKEN`、`CLAUDE_CODE_PLUGIN_CACHE_DIR`）。→ **丟掉 session 身分類的變數，不影響 BAT 功能。**

**影響面**：只有「BAT 本身是在 Claude Code 程序底下啟動」時才有這些值（例：在 claude 的 shell 工具裡 `npm run dev`、從 claude 分頁啟動 BAT）。從開始選單 / 安裝捷徑開的 BAT 沒有。本 session（claude 的 shell 工具內）看到的名稱有：`CLAUDECODE`、`CLAUDE_CODE_SESSION_ID`、`CLAUDE_CODE_ENTRYPOINT`、`CLAUDE_CODE_EXECPATH`、`CLAUDE_CODE_CHILD_SESSION`、`CLAUDE_CODE_CHILD_NOTES_DIR`、`CLAUDE_CODE_SESSION_ATTENDED`、**`CLAUDE_CODE_MESSAGING_SOCKET`、`CLAUDE_CODE_MESSAGING_TOKEN`**、`CLAUDE_PID`、`CLAUDE_EFFORT`、`CLAUDE_PLUGIN_DATA`（只列名稱）。後果：
- 每個分頁都帶著父 session 的 id（CT 已改成「先判定 runtime」，不依賴 BAT）。
- 🔴 父 session 的**跨 session 訊息 socket 與權杖**也進了每個分頁：分頁裡的任何程式都能以父 claude session 的身分發跨 session 訊息〔推論，依變數名稱；未實測〕。這比 session id 嚴重，屬權杖外流。
- `CLAUDECODE` 讓分頁裡的 claude 以為自己是巢狀啟動〔推論，未實測對 claude 行為的影響〕。

**選項（交使用者，D-6）**
- **A（推薦）** 丟掉固定的「Claude session 身分」清單：`CLAUDECODE`、`CLAUDE_CODE_SESSION_ID`、`CLAUDE_CODE_ENTRYPOINT`、`CLAUDE_CODE_EXECPATH`、`CLAUDE_CODE_CHILD_SESSION`、`CLAUDE_CODE_CHILD_NOTES_DIR`、`CLAUDE_CODE_SESSION_ATTENDED`、`CLAUDE_CODE_MESSAGING_SOCKET`、`CLAUDE_CODE_MESSAGING_TOKEN`、`CLAUDE_PID`（`CLAUDE_EFFORT`、`CLAUDE_PLUGIN_DATA` 實作前先查是不是 claude 只設給子程序的值再決定）。保留使用者設定類（`CLAUDE_CODE_OAUTH_TOKEN`、`CLAUDE_CODE_GIT_BASH_PATH`、`CLAUDE_CODE_USE_*`、`CLAUDE_CONFIG_DIR` 等），BAT 自己設的 `CLAUDE_CODE_NO_FLICKER` 照舊。🔴 三處都要做：主行程 `buildPtyEnv`（Electron 加 `dropInheritedEnv`）、Terminal Server `buildServerPtyEnv`（server 自己繼承的值）、headless（`isHeadlessScrubbedEnvKey` 擴充）；最好連 fork Terminal Server / holder 的 env 也不帶。已在跑的 Terminal Server / holder 要重啟才生效。規模 S，獨立 BUG 單（與 PLAN-071 無依賴）。
- B 丟掉所有 `CLAUDE_CODE_*` 只留白名單：範圍大，容易誤丟使用者設定（例 `CLAUDE_CODE_GIT_BASH_PATH` 在 Windows 是 claude 找 Git Bash 用的），不推薦。
- C 不改：CT 6.5.0 已不依賴；但 messaging 權杖外流的問題留著。

### agy 設定目錄隔離（CT T0591 驗收用）

**結論以 CT T0591 為準**（BMad-Guide `_ct-workorders/T0591-report-ct650-prep.md` § 1，CT commit 31c578f；塔台補充執行中 #1 指示）：agy 沒有設定目錄參數或變數；資料目錄跟著 `USERPROFILE` / `HOME`（含 `HOMEDRIVE` / `HOMEPATH`）走，設定、skills、MCP、plugin、session 紀錄、log 都寫進轉向後的資料夾，真實目錄不變；**登入無法隔離**（認證管理員只有一個 `gemini:antigravity` 項目），隔離後不用重登，但 token 刷新可能改寫該項目；不要轉 `APPDATA`；配套 `GIT_CONFIG_GLOBAL`、`CLAUDE_CONFIG_DIR`。

**與本單實測對照**（細節見下表與〈實測紀錄〉）：
- 一致：沒有專用變數（`ANTIGRAVITY_APP_DATA_DIR` 不是覆寫，兩邊都確認）；`USERPROFILE` 轉向後設定（`mcp_config.json`）與狀態目錄都改到新資料夾；`agy models` 在隔離 home 下照常（T0591 進一步確認「沒有要求登入」，本單只看到輸出相同）。
- 本單多補的：**互動模式**首次啟動的畫面（T0591 R1-2 未做）——主題選單（OSC `blocked:kind=question`）→ 服務條款／隱私權同意畫面，要由人走完一次；`--settings` 的 `trustedWorkspaces` 在隔離 home 一樣有效（信任不必存進隔離目錄）。
- 本單只轉了 `USERPROFILE`（部分輪次加 `HOME`），沒有轉 `HOMEDRIVE` / `HOMEPATH`；在 Windows 上 `HOME` 單獨無效。T0591 的四個一起轉是較完整的做法。
- **T0591 § 1.3 觀察到的真實 home 變動（14:49～14:56）來自本單**：見下方〈本單的 agy 執行時間〉。其中 14:53:38 keyring `LastWritten` 改變，時間上最可能是本單在真實 home 的第 5 輪（看到 OSC `kind=auth` 的那次）；這是 agy 正常的 token 刷新，本單沒有讀寫 keyring 內容，但確實讓使用者的認證項目被 agy 改寫了一次。

| 項目 | 結論 | 證據 |
|---|---|---|
| 設定目錄覆寫 | **Windows：`USERPROFILE=<目錄>` 有效**，agy 改用 `<目錄>\.gemini`：讀 `config\mcp_config.json`（放一個假 server `isoprobe`，`agy mcp list` 只有覆寫時列出），並在那裡建立 `antigravity-cli\{brain,builtin,cache,conversations,crashes}`、`config\{config.json,projects}`。`HOME` 單獨設定在 Windows 無效。macOS / Linux：推論是 `HOME`（Go `os.UserHomeDir`），未實測 | T0987 實測 #8～#10 |
| 專用環境變數 | **沒有找到**。執行檔字串裡的 `ANTIGRAVITY_APP_DATA_DIR` 是 agy 傳給子程序的值（設了之後該目錄保持空的、agy 照常用真實家目錄）；`ANTIGRAVITY_EXECUTABLE_DATA_DIR` 是給 sidecar 的。沒有 `*_HOME` / config-dir 類變數 | T0987 實測 #7、#11 |
| 首次啟動 | 隔離目錄第一次互動啟動會跳 onboarding：主題選單（送 OSC `blocked:kind=question`）→ 服務條款／隱私權同意畫面（Enter 切換勾選）。🔴 T0987 停在同意畫面、沒按 Done，**沒有代替使用者同意**；隔離目錄裡沒有留下 settings。CT 準備單要由人在隔離目錄走完一次 | T0987 實測 #12 |
| 登入（keyring） | **未確定**。覆寫前後 `agy models` 輸出相同（行數、內容類別一致），但不知道 `models` 需不需要登入；互動模式停在 onboarding、沒走到登入階段。推論：Windows 憑證在 OS keyring（Credential Manager，以 OS 使用者為單位），不隨 `USERPROFILE` 改變 → 隔離目錄多半仍用同一個 Google 帳號與配額，agy 也可能更新 keyring 裡的 token | T0987 實測 #13；T0985 §2（憑證在 keyring） |
| 完全隔離的替代 | 另一個 Windows 帳號或 VM；或改用 API key（`GEMINI_API_KEY`＋`"modelProvider": "gemini"`，T0985 §6）、ADC（執行檔字串有 `AGY_ADC_AUTH`）的測試專案 | 執行檔字串、T0985 §6 |
| 驗收時建議一併設 | `--log-file <scratch>`（agy log 會明文記帳號 email）、`AGY_CLI_DISABLE_AUTO_UPDATE=true`、`--settings '{"trustedWorkspaces":[…]}'`（信任不必存進隔離目錄）、Windows 的 `AGY_CLI_OSC7501=on` | T0987 實測、T0985 §2 |

**給 CT T0591 的建議做法**：Windows 以 `USERPROFILE=<測試目錄>` 起 agy（BAT 分頁內：分頁 env 設 `USERPROFILE`），CT 裝到 `<測試目錄>\.gemini\config\skills\`；第一次由人走完 onboarding；再確認狀態列 / `agy models` 不要求登入；若要求登入或要避免動到使用者帳號的配額，改用測試帳號或 VM。

### 需要使用者裁示的選項

| # | 題目 | 選項 | 推薦 |
|---|---|---|---|
| D-1 | H-4：agy 的 OSC `kind` 要不要對到既有的 `blockedReason` | **A** `kind=permission` → `permission`、`kind=question` → `question`、其他 → `input`（不新增值，契約 2 塔台的選單交接 T0965 / T0968 直接適用）／B 維持一律 `input`，agy 塔台不做選單交接（CT 只用文字範本）／C 新增 agy 專用值（例 `osc-question`，T0965 / T0968 要另寫） | **A**：沒有新值、既有交接程式不改；`question` 對 CT 早有意義 |
| D-2 | H-6：自訂參數已含 `--settings` 時 | **A** BAT 不加自己的信任參數（使用者的設定優先），記日誌；新資料夾會跳信任對話框／B 使用者的值是行內 JSON 物件時合併（加進 `trustedWorkspaces`），是檔案路徑時同 A／C 拒絕派工（新錯誤碼） | **A**：agy 只取最後一個 `--settings`，合併要解析使用者參數，容易出錯；拒絕派工對手動分頁的使用者太硬 |
| D-3 | H-6：yolo 派 agy 時 BAT 要不要自動加 `--dangerously-skip-permissions` | **A** 不自動加，同 claude / codex：權限旗標只來自工作區 / Settings 對 `antigravity-cli` 的自訂參數（P1 的 yolo 選項）／B `--mode yolo` 派 agy 時 BAT 自動加 | **A**：與現行一致；放寬權限是使用者的安全決定。代價：沒設的話 yolo agy Worker 遇到需核准的指令會 `blocked`（可由 ⚠️ / 斷點 D 看到） |
| D-4 | H-7：worktree 隔離派 agy | **A** 支援（信任參數用 worktree 的最終 cwd）／B 不支援：`--isolation worktree` ＋ agy → `create: WORKTREE_FAILED` exit 7，stderr 說明 agy 不支援 | **A**：實測可行，不需要新 exit code |
| D-5 | H-1：`agentSessionId` 要不要也替 claude 填值 | **A** claude 也填（與 `claudeSessionId` 同值），CT 只讀一個欄位；codex 為 `null`／B 只給 agy，claude 照讀 `claudeSessionId` | **A**：CT 的讀法 runtime 中立；`claudeSessionId` 不變，舊 CT 不受影響 |
| D-6 | 新分頁要不要丟掉繼承的 Claude session 身分變數（〈H-1 補充〉） | **A** 丟掉固定清單（含 `CLAUDE_CODE_SESSION_ID`、`CLAUDECODE`、`CLAUDE_CODE_MESSAGING_*`），主行程、Terminal Server、headless 三處都做，獨立 BUG 單／B 丟掉所有 `CLAUDE_CODE_*` 只留白名單／C 不改 | **A**：BAT 沒有功能依賴這些值；跨 session 訊息權杖會外流到每個分頁，值得修；B 容易誤丟使用者設定 |

### 版號與分期（給塔台定版號）

| 階段 | 本契約的項目 | CT 依賴 |
|---|---|---|
| P1（T0986，進行中） | H-2 的 alias / 標題（已在分支）、H-8（現行即可） | — |
| P2 | H-1、H-3、H-4 (a)(b)、H-5、Windows `AGY_CLI_OSC7501=on` | CT 6.5.0-pre.1 |
| P3 | H-6、H-7、H-9（尾端，可延後） | CT 6.5.0-pre.1 |
| P4 | H-4 (c)(d)(e)（選單紀錄、Esc 交接、`agent-menu: ok`） | CT 6.5.0-pre.2 |

- **建議 P1＋P2＋P3 同一版**（目前預計 `0.8.1-pre.7`）：CT pre.1 只要看 `agentSessionId` 鍵就知道整組都在；若分版，P1 單獨發會有「派 agy 必定失敗」的空窗（H-6），P2 單獨發 CT 也還不能派工。
- P4 可同版或後一版；P4 之前 CT pre.2 看不到 `agent-menu: ok`，自動用文字範本（安全降級）。

### 實測紀錄（agy 1.5.20，Windows，全部在 scratchpad；收尾已刪）

| # | 測試 | 結果 |
|---|---|---|
| 1 | `--settings '{bad' agents` | exit 1：`Error: --settings must be a JSON object of settings.json keys: invalid character 'b' …` |
| 2 | `--settings '{"noSuchKey":1}' agents` | exit 1：`Error: --settings: unknown setting "noSuchKey"`（鍵名嚴格驗證） |
| 3 | `--settings '{}' --settings '{bad'` / `--settings '{bad' --settings '{}'` / `--settings '{"noSuchKey":1}' --settings '{}'` | exit 1 / 0 / 0 → **只取最後一個、前面的整個丟掉，不合併** |
| 4 | `trustedWorkspaces` 型別 | 字串陣列 exit 0；字串、物件陣列 exit 1（`invalid value for setting "trustedWorkspaces"`）；檔案路徑形式、`--settings=` 形式都 exit 0 |
| 5 | node-pty 互動啟動（不送 prompt、9 s 後 Ctrl+C），新 git 資料夾 | 無設定：跳 `Do you trust the contents of this project?`，OSC `state=blocked:kind=permission:app=antigravity`；`trustedWorkspaces` 含 cwd（`/` 或 `\`）：沒有對話框、OSC `state=idle` |
| 6 | 信任範圍 | 信任父目錄、cwd 在子 git repo：跳對話框；信任 git 根、cwd 在其子目錄：跳；信任子目錄本身：不跳；路徑全大寫：跳；同一資料夾不帶設定再開：跳（不存檔） |
| 7 | 執行檔字串（`ANTIGRAVITY_*` / `AGY_*` / `GEMINI_*`） | 沒有設定目錄覆寫變數；`ANTIGRAVITY_APP_DATA_DIR` 出現在「傳給子程序」的格式字串旁 |
| 8 | 假家目錄放 `.gemini/config/mcp_config.json`（server `isoprobe`），`agy mcp list` | 基準 0 筆；`USERPROFILE`＋`HOME` 覆寫 1 筆；只有 `USERPROFILE` 1 筆；只有 `HOME` 0 筆 |
| 9 | `USERPROFILE` 覆寫後互動啟動 | 假家目錄出現 `antigravity-cli/{brain,builtin,cache,conversations,crashes}`、`config/{config.json,projects}` |
| 10 | 同上，基準（真實家目錄） | OSC `state=blocked:kind=auth` → `state=idle`（觀察到 `kind=auth`） |
| 11 | `ANTIGRAVITY_APP_DATA_DIR=<空目錄>` 互動啟動 | 正常啟動（`idle`），目錄保持空的 → 不是覆寫 |
| 12 | 覆寫後逐步送 Enter（遇到登入字樣就停） | 第 0 步主題選單（`kind=question`）→ 第 1 步服務條款／隱私權同意畫面；之後 Enter 只切換勾選，停止、沒按 Done；假家目錄沒有 settings 檔 |
| 13 | `agy models`（不生成內容），基準 vs `USERPROFILE` 覆寫 | 兩者 exit 0、28 行、內容類別相同；不能證明登入是否隔離 |

### 本單的 agy 執行時間（塔台補充執行中 #1 第 3 點）

本單執行時沒有逐次記時間（補充到達時已執行完畢），下表依錨點推估。**錨點**（只看修改時間，不讀內容）：`%APPDATA%\antigravity\credential-user-scope` 14:55:55、真實 `~/.gemini/antigravity-cli/cache/onboarding.json` 與 `crashes/crash_36900_….log` 14:56:16、`%LOCALAPPDATA%\agy\bin` 目錄 14:56:18 → 對上第 11 輪；其餘依工具呼叫順序與 T0591 § 1.3 的時間對齊。本單開工 14:45:37，寫回報前取時間 14:58:13。**14:58 之後本單沒有再執行 agy**（補充第 2 點：之後也不會在真實 home 執行）。

| 輪 | 時間（+08:00，推估） | 內容 | 真實 home？ | 對到 T0591 § 1.3 |
|---|---|---|---|---|
| 1 | 約 14:49:00 | `agy --version`、`agy --help` | 是 | 14:49:02 `agy\bin` 目錄時間變動 |
| 2 | 約 14:49～14:50 | `--settings` 解析 5 次＋6 次（子指令 `agents`，不進互動） | 是 | — |
| 3 | 約 14:50～14:53 | 互動啟動 9 次（信任對話框 f1～f6、f2 重跑、f2 大寫；每次約 10.5 s，不送 prompt，Ctrl+C） | 是 | 14:51:03～14:51:13 一組（10 s，符合單次互動啟動） |
| 4 | 約 14:53 | `agy mcp list` 4 次（1 次真實、3 次 `USERPROFILE` / `HOME` 轉向） | 1 次是 | — |
| 5 | 約 14:53:30～14:53:45 | 互動啟動 iso-baseline（OSC `blocked:kind=auth` → `idle`） | 是 | **14:53:38 keyring `LastWritten`**（最可能） |
| 6 | 約 14:53:45～14:54 | 互動啟動 iso-userprofile | 否（`USERPROFILE` 轉向，`APPDATA` 未轉） | — |
| 7 | 約 14:54～14:55 | 畫面擷取 3 次（2 次腳本錯誤未啟動 agy，1 次啟動） | 否 | — |
| 8 | 約 14:55 | onboarding 逐步（Enter 5 次，停在同意畫面） | 否 | — |
| 9 | 14:55:55～14:56:18 | 互動啟動 iso-appdata（`ANTIGRAVITY_APP_DATA_DIR` 設給空目錄，home 是真實的） | 是 | 14:55:55～14:56:18、pid 36900（錨點） |
| 10 | 約 14:56:30～14:57 | `agy models` 2 次（真實、轉向各 1） | 1 次是 | —（`credential-user-scope` 之後沒再變） |

（上表的「輪」與〈實測紀錄〉的 # 編號不同：〈實測紀錄〉依測試主題編號。）

- 所有 agy 執行都帶 `--log-file <scratchpad>`（log 含帳號 email）；log、假家目錄、腳本在收尾**未讀內容即刪除**。輸出只印布林值、行數或遮蔽 email 後的畫面文字。沒有讀或印任何憑證、權杖。
- 對使用者層的影響：沒有改 agy 設定（`~/.gemini/settings.json`、`config/`）；以真實家目錄互動啟動約 10 次（都沒有送 prompt），agy 可能在自己的 `~/.gemini/antigravity-cli/` 留下空的對話紀錄或 presence 檔（agy 自己的狀態，未檢查內容）。沒有使用配額（沒有任何模型回合）。

### 互動紀錄

- [14:45] 開工：讀 CT HANDOVER、CT T0590 報告、T0985 回報區、PLAN-071、D535～D538、T0986 分支（唯讀）。
- [14:50] 程式查證 H-1～H-9（`檔:行` 見契約表）。
- [14:52] 實測 agy `--settings` 解析與信任對話框（scratchpad，node-pty）。
- [14:55] 實測設定目錄隔離（`USERPROFILE` / `HOME` / `ANTIGRAVITY_APP_DATA_DIR`）；onboarding 停在同意畫面，不代為同意。
- [14:58] 撰寫回報。無塔台提問（需要裁示的產品選擇依工單寫成 D-1～D-5）。
- [15:00] 📥 塔台補充（執行中 #1）於〈跨 session 訊息通知〉讀到 → 隔離段改為引用 CT T0591 並對照；以檔案修改時間錨點重建本單 agy 執行時間表（確認 T0591 § 1.3 的 14:49～14:56 變動來自本單）；補〈H-1 補充〉`CLAUDE_CODE_*` 繼承與 D-6；之後不再執行 agy。

### 遭遇問題

- 第一次用 `sed` 產生探針腳本時跳脫錯誤（SyntaxError），改用 Write 工具重寫（R-G005）；不影響結果。
- 登入是否隨 `USERPROFILE` 隔離無法在不代使用者同意服務條款的前提下確認，寫成未確定＋推論＋建議做法（之後由 CT T0591 確認：無法隔離）。
- 🔴 補充（執行中 #1）到達前，本單在**真實 home** 執行了 agy 約 26 次（子指令 15 次、不送 prompt 的互動啟動 11 次），使 agy 改寫了真實 `~/.gemini/antigravity-cli/` 的狀態檔、`%APPDATA%\antigravity\credential-user-scope`，並很可能觸發一次 keyring token 刷新（14:53:38）。沒有改 agy 設定、沒有用配額、沒有讀寫 keyring 內容；但工單「只在 scratchpad 測試目錄」的本意是不動真實 home，這點沒做到，照實記錄。也沒有逐次記錄執行時間，執行時間表是事後依錨點推估。

### 塔台收尾參考

- 補充第 2 點已遵守：讀到補充後沒有再執行 agy。

### 後續建議（給塔台）

1. P2 工單：照本契約 H-1、H-3、H-4 (a)(b)、H-5 寫介面契約；同步改 CLAUDE.md「blocked 狀態偵測」中「osc 分頁 = `input`」的敘述（agy 例外）。
2. P3 工單：H-6 / H-7 的信任參數要在 worktree prepare 之後組；H-9 (c) 面板一鍵派工建議併入。
3. 建議 P1 與 P3 同版發（避免 agy 派工必定失敗的空窗），或 P1 先對 agy 的 `--skill` 派工回明確錯誤。
4. 回覆檔由塔台依本表撰寫；D-1～D-6 待使用者裁示後填入定案值。
5. D-6 選 A 時開獨立 BUG 單（`CLAUDE_CODE_*` session 身分變數與 messaging 權杖進入 PTY env），與 PLAN-071 無依賴。
6. 回覆 CT 時告知：T0591 § 1.3 的 14:49～14:56 真實 home 變動來源是 BAT T0987（附〈本單的 agy 執行時間〉）。
