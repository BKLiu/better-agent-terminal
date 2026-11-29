---
schema_version: 1
schema_kind: workorder
id: T0987
title: "PLAN-071：BAT ↔ CT 的 agy 介面契約設計——逐項定案 CT HANDOVER H-1～H-9（欄位名、字串、exit code、最低版號、與既有契約的相容），並查 agy 設定目錄能否隔離"
type: research
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T14:44:37+08:00"
updated_at: "2026-11-29T14:45:37+08:00"
started_at: "2026-11-29T14:45:37+08:00"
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

（Worker 填寫）
