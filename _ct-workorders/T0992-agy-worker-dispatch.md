---
schema_version: 1
schema_kind: workorder
id: T0992
title: "PLAN-071 P3：helper 派工支援 agy Worker——`agy --settings <信任 JSON> <自訂參數> -i \"/ct-exec T####\"`、worktree 隔離用最終 cwd 信任、面板一鍵派工（契約 H-6 / H-7 / H-9）"
type: feature
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T16:32:13+08:00"
updated_at: "2026-11-29T16:34:07+08:00"
started_at: "2026-11-29T16:34:07+08:00"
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

（Worker 填寫）
