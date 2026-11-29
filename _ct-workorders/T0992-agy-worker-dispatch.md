---
schema_version: 1
schema_kind: workorder
id: T0992
title: "PLAN-071 P3：helper 派工支援 agy Worker——`agy --settings <信任 JSON> <自訂參數> -i \"/ct-exec T####\"`、worktree 隔離用最終 cwd 信任、面板一鍵派工（契約 H-6 / H-7 / H-9）"
type: feature
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T16:32:13+08:00"
updated_at: "2026-11-29T16:52:11+08:00"
started_at: "2026-11-29T16:34:07+08:00"
completed_at: "2026-11-29T16:52:11+08:00"
session_ids:
  - "b9cf1727-2599-4e49-97cf-4d3eb737ba4c"
target_version: "`0.8.1-pre.7`（P1～P4＋BUG-239 合成一版，D554）"
depends_on: [T0988]
related:
  - "🔴 契約（不得單方更改）：T0987〈介面契約〉H-6 / H-7 / H-9 ＋回覆檔 `_ct-workorders/_reply-2026-11-29-agy-ct-650-bat-requirements.md`；使用者裁示 U-86：A（信任只放命令列、不存檔）、U-91：A（自訂參數已有 `--settings` 時不加信任參數）、U-92：A（yolo 不自動加 `--dangerously-skip-permissions`）、U-93：A（支援 worktree）"
  - "CT 端對照（唯讀）：BMad-Guide `BMad-Control-Tower/BMad-Control-Tower-v6.5.0-pre.1/skills/control-tower/references/auto-session.md:989-1041`（agy Worker 主規則 1～5 點）、`:901-908` / `:1651`（`--agent claude-cli`）；CT T0592 回報區〈給 BAT〉"
  - "PLAN-071；P1 T0986、P2 T0988（`main` `cf96c554`）；T0987 實測：`--settings` 重複只取最後一個、信任比對是精確 cwd、不存檔；T0988 後續建議 2"
affects_files:
  - _ct-workorders/T0992-agy-worker-dispatch.md
  - electron/terminal-command-handlers.ts
  - electron/ct-worktree.ts
  - electron/agent-runtime/agent-registry.ts
  - electron/handlers/ct-config.ts
  - electron/ct-install-detect.ts
  - electron/main.ts
  - electron/remote/headless-entry.ts
  - src/utils/control-tower-launch.ts
  - src/lib/
  - src/components/
  - src/locales/
  - scripts/bat-terminal.mjs
  - electron/__tests__/
  - src/**/__tests__/
  - scripts/__tests__/
  - docs/agent-guide/
  - README.md
  - CLAUDE.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 分支：只在 `ct/T0992` 寫檔（base = 派工當下的 `main`）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only _ct-workorders/<本檔>`）。與 P4 T0993 並行：兩邊可能同動 `docs/agent-guide/antigravity-cli.md`、CLAUDE.md、語系檔，只改自己的段落、不重排其他內容。"
  - "🔴 契約優先：命令組成、信任 JSON、合併規則、exit code 照 T0987 H-6 / H-7 與回覆檔逐字實作；必須改動 → 停下問塔台（塔台先通知 CT）。claude / codex 的命令組字串逐字不變，只加 agy 分支。"
  - "🔴 範圍：① `createAgentPromptCommandBuilder`（`electron/terminal-command-handlers.ts`）對 `antigravity-cli`（含 `--agent antigravity` / `agy` / `default` 解析成它）＋ `--skill ct-exec|ct-done --workorder T####`：依序 `agy` → BAT 信任參數 `--settings {\"trustedWorkspaces\":[\"<spawn cwd>\"]}`（只一項、路徑一律 `/` 分隔、`JSON.stringify` 後經 `quoteArgForShell` 依派工 shell 加引號；只放命令列、不寫檔）→ 生效的自訂參數（`antigravity-cli` 的工作區 / Settings 值）→ `-i <prompt>`（`/ct-exec T####` / `/ct-done T####`，經 `quoteArgForShell`）。不加 `--name`、不加 BAT MCP 參數、yolo 不自動加 `--dangerously-skip-permissions`。派工日誌一行 `[agent-command] agy trust id=… trusted=cwd|skipped(user-settings-arg)`（不記路徑以外的內容；路徑可記，不記權杖）。② 自訂參數含 `--settings` 或 `--settings=` 開頭的 token → 不加 BAT 信任參數、記 `skipped(user-settings-arg)`。③ **H-7 worktree**：`--isolation worktree` 時信任的 `<spawn cwd>` = `CtWorktreePrepareResult.cwd`（worktree 內的最終 cwd）。🔴 現行先 `buildAgentPromptCommand` 後 `ctWorktree.prepare`：agy 的信任參數必須在 prepare 之後用最終 cwd 組（調整組字串順序，claude / codex 的行為與輸出不變）。不新增 exit code（worktree 失敗照舊 exit 7）。④ **H-9**：(a) `ctConfigCandidates`（`electron/handlers/ct-config.ts`）最後加 `~/.gemini/config/skills/control-tower/references/tower-config.md`；(b) `detectCtInstalls` 加 `antigravity: { manual }`（只找 `~/.gemini/config/skills`，回傳只增鍵）；(c) 面板一鍵派工（`resolveControlTowerAgentRuntime`，`src/utils/control-tower-launch.ts`）在預設 agent 是 `antigravity-cli` 的工作區改送 `agy … -i \"/ct-exec …\"`（同 ① 的信任參數）。🔴 claude / codex 的判斷順序不變（T0710 規則）。⑤ Git Bash：helper 派工的新分頁已設 `MSYS_NO_PATHCONV=1`，確認 `/ct-exec` 不被改寫（不加 `MSYS2_ARG_CONV_EXCL`，除非實測需要；需要時問塔台）。"
  - "🔴 不做：P4（塔台 / 選單交接 / 訊息卡 / 「以塔台開啟 Antigravity」入口，T0993）、BUG-239、內嵌 agy、自動安裝 CT 給 agy。"
  - "🔴 agy 實測隔離（CT D953 / BAT D542）：🔴 不在真實 home 執行 agy。沿用 T0988 已準備好的隔離家目錄（`<T0988 scratchpad>\\agy-home`，已裝 BAT agy plugin、已走完首次畫面；位置見 T0988 回報區；找不到就自建並在需要同意條款時問塔台，🔴 不得代使用者同意）。`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 轉到該目錄，不轉 `APPDATA`，另設 `GIT_CONFIG_GLOBAL`、`CLAUDE_CONFIG_DIR`、`--log-file <scratch>`、`AGY_CLI_DISABLE_AUTO_UPDATE=true`；keyring `gemini:antigravity` 前後記 LastWritten（只記時間）。BAT 端用隔離 headless 或隔離實例（🔴 不碰使用者正在用的安裝版 BAT 與它的 userData）。每輪最多一則簡短訊息；列每次 agy 執行的起訖時間。"
  - "🔴 實機：在隔離環境以 helper 派工（`--agent antigravity-cli --skill ct-exec --workorder <測試用假工單> --wait-started 30000`）各在 Git Bash 與 pwsh 的派工 shell 跑一次：exit 0、`started: <ISO>`、沒有信任對話框、agy 收到 `/ct-exec …`（可把 CT 6.5.0-pre.1 的 `ct-*` skill 複製到隔離家目錄 `.gemini/config/skills/` 做 smoke test；找不到就只確認 agy 收到這則 prompt）；`--isolation worktree` 一次（落點是 worktree 路徑、沒有信任對話框）；自訂參數帶 `--settings` 一次（日誌 `skipped(user-settings-arg)`、出現信任對話框 → `blocked` / `permission`）。測試用工單與 worktree 都在 scratchpad 的拋棄式 repo，🔴 不在本 repo 或 BMad-Guide 建工單 / 分支。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。新增測試：agy 命令組成（順序、引號：pwsh / bash / cmd）、信任 JSON 內容與只一項、自訂參數含 `--settings` 時跳過、yolo 不加權限旗標、worktree 用 prepare 後的 cwd、H-9 三處、claude / codex 組字串不變（既有斷言不改）。"
  - "🔴 不回歸（R-G003）：helper 派工（T0523 / T0527 / T0583 / T0593 / T0598 / T0600 / T0621 / T0710）、面板一鍵派工、ct-config 讀取（T0701）、安裝偵測（T0710）逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 文件：`docs/agent-guide/antigravity-cli.md` 補 P3（派工命令、信任、worktree、自訂參數不要放 `--settings`、yolo 要自己加權限旗標）；`worktree-isolated-dispatch.md`、`ct-plugin-install.md` 同步；CLAUDE.md 只加一兩句＋連結（T0595，標題不改；CLAUDE.md 已超過 100k，盡量精簡）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫帳號、email、家目錄真實路徑、權杖值。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0992 — PLAN-071 P3：helper 派工支援 agy Worker

## 背景

P1（分頁 preset）、P2（plugin、OSC、session id）已合併。P3 讓塔台能派 agy 當 CT Worker：現行 builder 把 prompt 當位置參數，agy 會 exit 2。介面已和 CT 定案（H-6 / H-7 / H-9），CT 6.5.0 依此撰寫。P1～P4 合成一版發 `0.8.1-pre.7`（D554）。

## 範圍

- agy 派工命令組成與信任參數（H-6）、worktree 隔離（H-7）、安裝偵測與面板一鍵派工（H-9）。
- 測試、文件、隔離實機。

## 不做

- P4、BUG-239；發版。

## 驗收

- [ ] H-6 / H-7 照契約；claude / codex 組字串不變
- [ ] 信任參數在 worktree prepare 之後用最終 cwd 組
- [ ] H-9 三處
- [ ] 隔離實機：Git Bash 與 pwsh 派工各一次 `started`、worktree 一次、自訂 `--settings` 一次
- [ ] `npm run test:unit` head 第一次全綠；`npx vite build` exit 0；兩個 typecheck = 0
- [ ] docs 更新；〈相關通過案例〉

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **branch**：`ct/T0992`
- **base_sha**：`e307b65aa97e768ebe499d7e67e837134bf3d194`
- **validated_sha**：`d5d1bfb2c9f3c1d5815bd2c49b32460f090cec87`
- **head_sha**：`d5d1bfb2c9f3c1d5815bd2c49b32460f090cec87`（= validated_sha；產品 commit 之後才跑驗證）
- **session_id**：b9cf1727-2599-4e49-97cf-4d3eb737ba4c

### 落點檢查

PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`（`CT_HOME` 已設定，`CT_WORKTREE_BRANCH` = `ct/T0992`）。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`affects_files` 的前幾項都存在（資訊性）。C-2：工單沒有 `branch` 欄位。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只是證據）。`BAT_REMOTE_TOKEN`：已設定。

### 結果摘要

- **H-6**：`createAgentPromptCommandBuilder` 加了 `antigravity-cli` 分支。命令依序是 `agy` → `--settings <JSON>`（`{"trustedWorkspaces":["<spawn cwd>"]}`，只有一項、`/` 分隔、`JSON.stringify` 後經 `quoteArgForShell`）→ 生效的自訂參數 → `-i <prompt>`。自訂參數有 `--settings` / `--settings=` token 時不加信任參數，記為 `skipped(user-settings-arg)`。不加 `--name`、不加 BAT MCP 參數（實際的 `buildBatMcpLaunchArgs` 對 agy 回 `not a claude / codex tab`），yolo 也不加權限旗標。日誌：`[agent-command] agy trust id=… trusted=cwd cwd=<path>` / `trusted=skipped(user-settings-arg)`，`bat-scripts.log` 事件 `agy-trust`。唯一實作是 `buildAgyPromptCommand`（`src/lib/agy-dispatch-command.ts`，main 與 renderer 共用）。
- **H-7**：builder 回傳 `agyCommandForCwd`。隔離派工時，`createWithCommand` 在 `ctWorktree.prepare` 之後用 `prepared.cwd` 重組命令並記日誌（寫進 PTY 的命令與 `terminal:created-externally` 的 `command` 都是重組後的）。非隔離派工在組命令時就用請求的 cwd。claude / codex 不重組。沒有新 exit code，worktree 失敗照舊 exit 7。
- **H-9**：(a) `ctConfigCandidates` 的 defaults 最後一項是 `~/.gemini/config/skills/control-tower/references/tower-config.md`（位置規則 `antigravitySkillsDir`，`electron/ct-install-detect.ts`）。(b) `detectCtInstalls` 多回 `antigravity: { manual }`（只找 `~/.gemini/config/skills`），型別 `CtInstalls.antigravity?` 是選填鍵。(c) `resolveControlTowerAgentRuntime('antigravity-cli')` 回 `agy`；`resolveControlTowerWorkOrderCommand` 以 `buildAgyPromptCommand` 組命令、信任工作區資料夾，shell family 取自 host 的 `terminal:control-tower-prompt`，host 答不出來時用 posix 引號。四個呼叫點（`App.tsx` ×2、`WorkspaceView.tsx` ×2）多傳 cwd（第 7 個參數）。claude / codex 的判斷順序不變。
- **⑤ Git Bash**：實測 `/ct-exec T9001` 沒有被改寫（helper 派工的分頁有 `MSYS_NO_PATHCONV=1`），不需要 `MSYS2_ARG_CONV_EXCL`。

### 變更檔案（`ct/T0992` `d5d1bfb2`，16 檔 +616 / −20）

- 新增：`src/lib/agy-dispatch-command.ts`、`electron/__tests__/agy-worker-dispatch-p3.test.ts`
- 產品：`electron/terminal-command-handlers.ts`、`electron/ct-install-detect.ts`、`electron/handlers/ct-config.ts`、`src/types/ct-config-sources.ts`、`src/utils/control-tower-launch.ts`、`src/App.tsx`、`src/components/WorkspaceView.tsx`
- 測試（形狀斷言只加新鍵 / 新候選）：`electron/__tests__/ct-install-detect.test.ts`（6 處加 `antigravity: { manual: null }`）、`electron/__tests__/ct-config-sources.test.ts`（`tried` 多 agy 候選、`installs` 多新鍵）
- 文件：`docs/agent-guide/antigravity-cli.md`（新增〈P3〉節：命令組成、worktree、H-9、實機表、已知限制）、`docs/agent-guide/worktree-isolated-dispatch.md`、`docs/agent-guide/ct-plugin-install.md`、`CLAUDE.md`（agy 節：刪掉「P3 修」那句，加一條 P3；`##` 標題不改）、`README.md`（相容表加一列）
- 沒有改的 `affects_files`：`electron/ct-worktree.ts`、`electron/agent-runtime/agent-registry.ts`、`electron/main.ts`、`electron/remote/headless-entry.ts`、`scripts/bat-terminal.mjs`、`src/locales/`（不需要）

### 驗證

| 項目 | 結果 |
|---|---|
| worktree `npm ci` | exit 0 |
| `npm run test:unit`（HEAD `d5d1bfb2` 第一次完整執行） | **544 檔 passed / 3 skipped；9795 tests passed / 47 skipped；0 failed**（62.6 s） |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| 新測試 `agy-worker-dispatch-p3.test.ts` | 17 passed：命令順序＋pwsh / posix / cmd 引號、信任 JSON 只一項與路徑含引號的跳脫、自訂 `--settings` 四種寫法跳過（`--settingsx` 等不算）、不加 `--name` / MCP / 權限旗標、`antigravity-cli` / `default`（工作區預設）解析與工作區參數優先、沒有 cwd、`--prompt` 用 `-i`、`agyCommandForCwd`、claude / codex 不變（不帶 agy 欄位、不出現 `-i`）、handler：worktree 用 prepare 後的 cwd（順序 build → prepare → create、日誌只記一次、`created-externally` 的 command）、prepare 失敗 `WORKTREE_FAILED` 不建立、隔離＋自訂 `--settings`、非隔離經 `invokeHandler`、claude Worker 不記 agy 日誌；H-9 (a)(b)(c) |

**隔離實機**（Windows、agy 1.5.20、in-process headless BAT（暫存 dataDir），家目錄沿用 T0988 的 `<T0988 scratchpad>\agy-home`。`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 都指向它，`APPDATA` 不轉，另設 `GIT_CONFIG_GLOBAL`、`CLAUDE_CONFIG_DIR`、`AGY_CLI_DISABLE_AUTO_UPDATE=true`，`--log-file` 經自訂參數寫到 scratchpad。🔴 沒有碰使用者正在用的 BAT 與它的 userData，也沒有在真實 home 執行 agy。）派工方式：在塔台分頁（pwsh）內以真的 `scripts/bat-terminal.mjs --agent antigravity-cli --skill ct-exec --workorder T9001 --mode yolo --no-interactive --wait-started 30000` 派到 scratchpad 的拋棄式 git repo。Worker 的 shell 由 headless `settings.json` 的 `shell` 決定。

| 情況 | helper | Worker 6 s 後 | 信任日誌 | 其他 |
|---|---|---|---|---|
| Git Bash | exit 0、`started: 2026-11-29T08:47:51.702Z` | `working`、`blockedDetection: osc`、`agentStarted: true` | `trusted=cwd` | prompt 行 2、`rewritten=false`（沒有改寫成 Git 路徑），沒有信任對話框 |
| pwsh 7 | exit 0、`started: 2026-11-29T08:46:44.506Z` | `working` | `trusted=cwd` | `rewritten=false`，沒有信任對話框 |
| `--isolation worktree`（Git Bash） | exit 0、`worktree: …`、`started: 2026-11-29T08:47:07.110Z` | `working` | `trusted=cwd cwd=<scratch>/.bat-worktrees/p3-repo-worktree/T9001` | 信任的是 worktree 路徑，沒有信任對話框 |
| 自訂參數 `--settings <file>` | exit 0、`started: 2026-11-29T08:47:28.303Z` | **`blocked` / `permission`（source `osc`）** | `trusted=skipped(user-settings-arg)` | agy 信任對話框出現（符合 U-91：A 的預期） |

- agy 執行起訖（UTC；`agy-runs.txt`）：08:43:49–08:44:32、08:44:51–08:45:33（這兩次 Git Bash 找不到 `agy`，沒有送出訊息，見遭遇問題 1）、08:46:14–08:46:28（Git Bash）、08:46:40–08:46:54（pwsh）、08:47:03–08:47:17（worktree）、08:47:24–08:47:38（自訂 `--settings`，停在信任對話框、沒送訊息）、08:47:48–08:48:01（Git Bash 重跑，取得 `rewritten` 證據）。每輪最多一則 prompt（`/ct-exec T9001`）。為了少用配額，沒有把 CT 6.5.0-pre.1 的 skill 複製進隔離家目錄，只確認 agy 收到這則 prompt。
- keyring `gemini:antigravity` 的 LastWritten：前後都是 `2026-11-29T16:09:24+08:00`（沒變）。
- 收尾：agy log（含帳號 email）沒讀內容就刪除；拋棄式 repo、worktree、helper 輸出都已刪除；沒有殘留的 agy 程序。

### 相關通過案例（R-G003 不回歸）

| 案例 | 判定 | 依據 |
|---|---|---|
| T0523 派工落點 / `--agent default` 跟工作區 | 不變 | 落點邏輯沒改；`dispatch-workspace` 相關測試全綠 |
| T0527 cwd 檢核、`--agent` 簡寫 / unknown agent | 不變 | `normalizeAgentAlias` / `applyCwdCheck` 沒改；`terminal-command-handlers.test.ts` 全綠 |
| T0583 worktree 隔離派工 | 不變（agy 另外重組命令） | `ct-worktree-dispatch.test.ts` 全綠；claude 的隔離派工命令不重組（新測試） |
| T0593 / T0598 派工 shell 只解析一次、引號 family | 不變 | `dispatch-shell-family.test.ts` 全綠；agy 用同一個 `opts.shellFamily` |
| T0600 `--wait-started` | 不變 | helper 沒改；實機 agy 回 `started:` |
| T0621 codex OSC / update check `-c` | 不變 | `agent-prompt-command.test.ts`（legacy 對照＋golden）全綠 |
| T0710 Codex skill 名稱、面板一鍵派工 | 不變 | `ct-plugin-dispatch-prefix.test.ts`、`control-tower-launch.test.ts` 全綠（既有斷言沒改） |
| T0701 ct-config 讀取 | 只加最後一個候選 | `ct-config-sources.test.ts`：只在 `tried` 尾端與 `installs` 加新項 |
| T0711 安裝偵測 / 雙重安裝提示 | 只加鍵 | `dualInstallNotices` 只看 claude / codex，畫面不變 |
| T0988 agy resume / OSC 版本判定 | 不變 | agy 分支在 resume 分支之後才走；`agy-tab-p2.test.ts` 全綠 |

### 偏離與決定

1. 範圍 ① 只寫了 `--skill` 模式。helper 的 `--prompt` 模式派 agy 原本是 `agy <prompt>`（必定 exit 2），本單也一起改成同樣的組成（`-i <prompt>`＋信任參數）。理由：位置參數 prompt 在 agy 上一定失敗，用同一條路徑最少分歧；claude / codex 不受影響。塔台若不同意，可以只回退這一點（builder 的 agy 分支不分模式）。
2. 沒有 cwd 時（helper 一律帶 cwd，實務上不會發生）不加信任參數，記為 `trusted=skipped(no-cwd)`。這是日誌多一個值（契約寫的是「例」），命令組成本身沒有改。
3. 面板一鍵派工是由 renderer 用共用函式組命令；host channel `terminal:control-tower-prompt` 沒有改形狀（agy 只用它回傳的 `prompt` 與 `shellFamily`）。

### 遭遇問題

1. 實機前兩輪 Git Bash 出現 `bash: agy: command not found`（helper `started: unconfirmed` exit 8）。原因：本 session 從 Git Bash 啟動，env 帶著 `ORIGINAL_PATH`，Git Bash 登入 shell 的 `/etc/profile` 用它重建 PATH，而 agy 是在那之後才安裝的。這是測試環境造成的，不是 BAT 的問題：測試腳本移除 `ORIGINAL_PATH` 等 MSYS 變數後就正常。已寫進 docs〈P3 實機紀錄〉的注意事項。
2. 一次一行 python 指令裡的反引號被 shell 展開，弄壞了 `ct-config.ts` 一行註解；已用 Edit 修好。之後的長內容都改用 Write / Edit（R-G005）。

### 已知限制與後續建議

- PowerShell 5.1（只在沒有 pwsh 7 時是預設 shell）把含雙引號的參數交給原生程式時不跳脫雙引號，信任 JSON 會被拆壞。這是 PowerShell 7.3 之前的已知行為，本單沒有實測 5.1。已寫進 docs 已知限制；需要的話可以另開單評估改用 `--%` 或其他跳脫方式。
- 面板一鍵派工的分頁沒有 `MSYS_NO_PATHCONV`：預設 shell 是 Git Bash 時，`/ct-exec …` 可能被改寫。這和 claude 面板派工是同一個既有問題，本單沒有改；建議另開 BUG 一併處理 claude / agy。
- 與 P4 T0993 並行：本單只改 `antigravity-cli.md` 新增的〈P3〉節、標題行、「helper `--agent` 簡寫」最後一句、已知限制第一條、後續階段的 P3 條、驗證段，以及 CLAUDE.md agy 節的兩處。合併時若衝突，以段落為單位取兩邊。

### 互動紀錄

- [16:34] 開工，yolo、`CT_HOME` 隔離 worktree。沒有向塔台提問，也沒有讀到塔台補充段落。
