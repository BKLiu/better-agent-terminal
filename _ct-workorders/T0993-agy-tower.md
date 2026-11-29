---
schema_version: 1
schema_kind: workorder
id: T0993
title: "PLAN-071 P4：agy 當 CT 塔台——選單紀錄與 Esc 交接（H-4 (c)(d)）、`  agent-menu: ok` 能力行（H-4 (e)）、`hooks:` 提示（H-3）、塔台標題（H-2）、回合訊息卡解碼 OSC `done` msg（U-87）、新分頁選單「以塔台開啟 Antigravity」入口"
type: feature
status: IN_PROGRESS
started_at: "2026-11-29T16:34:08+08:00"
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-29T16:32:13+08:00"
updated_at: "2026-11-29T16:34:08+08:00"
target_version: "`0.8.1-pre.7`（P1～P4＋BUG-239 合成一版，D554）"
depends_on: [T0988]
related:
  - "🔴 契約（不得單方更改）：T0987〈介面契約〉H-2 / H-3 / H-4 (c)(d)(e)＋回覆檔 `_ct-workorders/_reply-2026-11-29-agy-ct-650-bat-requirements.md`；使用者裁示 U-87：A（訊息卡只對契約 2 塔台分頁解碼 OSC `done` 的 `msg`）、D558（入口）"
  - "🔴 CT 端對照（唯讀）：BMad-Guide `_ct-workorders/_handover-2026-11-29-agy-ct-650-pre2-tower.md` § 1（P4 實作與聯合驗收要對照的 `檔:行`，相對 `BMad-Control-Tower/BMad-Control-Tower-v6.5.0-pre.2/`）；CT 已確認的判斷（BAT D557）：能力行只看開工那次 `--set-role --bat-contract 2`、`agent-menu: ok` 只在契約 v2 算數、agy 多選先走文字範本、收到 `A1: User Skipped` 簡短結束回合不重開選單"
  - "PLAN-071；P1 T0986、P2 T0988（`main` `cf96c554`；P2 的 `NotifyHoldController.questionFromOsc` 讓 agy 的 OSC `question` 不送 Esc——本單解除）；T0965 / T0968（選單交接）、T0905 / T0909（回合訊息卡）、T0644 / T0944 / T0946（以塔台開啟 Claude）、T0989 / T0990（選單順序）"
affects_files:
  - _ct-workorders/T0993-agy-tower.md
  - electron/notify-hold.ts
  - electron/terminal-blocked-state.ts
  - electron/terminal-role.ts
  - electron/tower-cards.ts
  - electron/pty-manager.ts
  - electron/claude-hooks-status.ts
  - electron/terminal-query-handlers.ts
  - electron/main.ts
  - electron/remote/
  - src/lib/codex-terminal-state.ts
  - src/lib/tower-terminal-title.ts
  - src/lib/tower-launch-prompt.ts
  - src/lib/hooks-status.ts
  - src/lib/
  - src/stores/
  - src/components/ThumbnailBar.tsx
  - src/components/
  - src/utils/shell-quote.ts
  - src/locales/
  - scripts/bat-terminal.mjs
  - electron/__tests__/
  - src/**/__tests__/
  - scripts/__tests__/
  - e2e/
  - docs/agent-guide/
  - CLAUDE.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 分支：只在 `ct/T0993` 寫檔（base = 派工當下的 `main`）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only _ct-workorders/<本檔>`）。與 P3 T0992 並行：可能同動 `docs/agent-guide/antigravity-cli.md`、CLAUDE.md、語系檔，只改自己的段落、不重排其他內容。"
  - "🔴 契約優先：H-2 / H-3 / H-4 (c)(d)(e) 的字串、條件照 T0987 與回覆檔逐字實作，並逐條對照 CT pre.2 HANDOVER § 1；不一致或必須改動 → 停下問塔台（塔台先通知 CT）。claude / codex 塔台的輸出、選單交接、訊息卡行為逐字不變。"
  - "🔴 範圍：① **H-4 (c)(d) 選單交接**：agy（`app=antigravity`）的 OSC `kind=question` 開一筆選單紀錄（`openedAt` = BAT 收到時間），下一個 OSC 狀態關閉；`hasOpenQuestionMenu` / `questionMenuOpenedAt` 照此回答；解除 P2 的 `questionFromOsc` 不送 Esc 限制，讓 T0965 `considerMenuEsc` / T0968 `menuEscDecision` 對契約 2 的 agy 塔台適用（不改這兩個函式的判斷，只讓 agy 的紀錄進得去）。Esc 後 agy 回合繼續（OSC `working`，模型收到 `A1: User Skipped`），照現行「PTY 有回應 → 等安靜等一般條件 → 送文字＋Enter」；同一則回答最多一個 Esc；模型又開選單 → 回答保留到選單關閉。② **H-4 (e) 能力行**：`--set-role` 帶 `--bat-contract` 時，在 `hooks:` 行之後（沒有就在 `bat-contract:` 行之後）多印 `  agent-menu: ok`；條件：分頁 `agentKind` = `antigravity`、該分頁收過 `app=antigravity` OSC 7501、本版 BAT。其他情況不印（沒有 none 版本）；claude / codex 永遠不印；不帶 `--bat-contract` 的舊呼叫逐字不變。helper 複本（`scripts/bat-terminal.mjs`）同步。③ **H-3 提示**：agy 塔台的 `hooks:` 三種值（P2 已實作）在待辦分頁標頭 / 縮圖的提示文字確認走 agy 版（`plugin-outdated` 提示「BAT agy plugin 比這版 BAT 舊…」）；P2 已做的不重做，只補缺的。④ **H-2 標題**：確認 agy 塔台分頁標題 `Antigravity CLI · Tower`（`towerTerminalTitle`），P1 已涵蓋則只補測試。⑤ **U-87 回合訊息卡**：只對 `towerContractStatus === 'match'` 的 agy 塔台分頁，把 OSC `state=done` 的 `msg`（base64）解碼成該回合最後一則助理訊息，送進 `TowerCardStore`（同 claude `Stop` hook 的路徑）；收件即 `redactTerminalSecrets`、上限與只在記憶體照 T0905；🔴 其他分頁（含 codex、非契約 2 的 agy、Worker）照舊**不解碼、不存、不記日誌**；長訊息被截成第一段（T0985）照實顯示；重複的 `done`（agy 每個序列送兩次、打字時重送）去重，不產生多張卡。CLAUDE.md「blocked 狀態偵測」與「塔台回合訊息卡」節把「`msg` 不解碼」規則改寫成「除了契約 2 agy 塔台的 `done`」並註明 U-87。⑥ **「以塔台開啟 Antigravity」入口**（D558）：新分頁「+」選單 終端 ▸ → 以塔台開啟 Claude〔推薦〕→ **以塔台開啟 Antigravity**（不標推薦）→ 其餘；`antigravity-cli` 不可用時停用（同 Claude 塔台的規則）。行為比照 T0644 / T0944：開 `antigravity-cli` 分頁、記 `launchRole: 'tower'`（持久化，⏻ / 還原沿用）、新 session 以 `-i \"/control-tower\"` 帶入（放在自訂參數之後，經 `quoteArgForShell`；agy 不收位置參數）、Windows Git Bash 套 T0946 `msysArgConvExclusionPrefix`、resume / PTY 仍在跑時不帶、自訂參數含 resume 類旗標（`--conversation` / `-r` / `--resume` / `-c` / `--continue`）不帶；不做 `--set-role`；標題經 `setAutoTitle`（`Antigravity CLI · Tower`）；不注入 `--name`。唯一實作沿用 / 擴充 `towerLaunchPrompt`（`src/lib/tower-launch-prompt.ts`），不在 consumer 內聯。i18n 三語系。"
  - "🔴 不做：P3 派工組字串（T0992）、BUG-239、agy 的 `ask_question` 多選交接（CT 多選先走文字範本）、用量限制、縮圖預覽改善。"
  - "🔴 agy 實測隔離（CT D953 / BAT D542）：🔴 不在真實 home 執行 agy。沿用 T0988 的隔離家目錄（已裝 plugin、已走完首次畫面；位置見 T0988 回報區；找不到就自建，需要同意條款時問塔台，🔴 不得代使用者同意）；`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 轉向，不轉 `APPDATA`；`GIT_CONFIG_GLOBAL`、`CLAUDE_CONFIG_DIR`、`--log-file <scratch>`、`AGY_CLI_DISABLE_AUTO_UPDATE=true`；keyring 前後記 LastWritten；每輪最多一則簡短訊息；列每次 agy 執行起訖。BAT 端用隔離實例（🔴 不碰使用者正在用的安裝版 BAT 與它的 userData）。"
  - "🔴 實機（隔離）：在隔離 BAT 實例以「以塔台開啟 Antigravity」開 agy 塔台（agy 收到 `/control-tower`；隔離家目錄可放 CT 6.5.0-pre.2 skills 的複本到 `.gemini/config/skills/` 做 smoke test，否則只確認 prompt 送達），以 helper `--set-role tower --bat-contract 2 --mode on --agent antigravity` 驗 `agent-menu: ok`、`hooks:`、標題；模型用 `ask_question` 時從待辦分頁送一個回答 → BAT 送 Esc → agy 收到 `A1: User Skipped` 後文字以一般訊息送到；回合結束 → 待辦分頁「💬 塔台訊息」出現一張卡。全部以一般 claude 塔台對照不回歸（隔離實例）。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；有改 e2e 就跑相關 spec（`t0644`、`t0787` 等需要的）。新增測試涵蓋 ①～⑥，含：codex / claude 的 OSC `msg` 仍不解碼、非契約 2 agy 不解碼、重複 `done` 去重、能力行條件與位置、舊呼叫輸出不變、選單順序（registry 與舊選單兩條分支）、入口停用、`/control-tower` 只在新 session 帶。🔴 既有斷言只在需求改變處更新（例：T0989 / T0990 的選單順序斷言加入新項），回報區逐條列出。"
  - "🔴 不回歸（R-G003）：通知保護 T0788 / T0904 / T0917 / T0940 / T0964 / T0965 / T0968、回合訊息卡 T0905 / T0909 / T0931 / T0934、塔台標題與契約閘門 T0562 / T0903 / T0949、hooks 狀態 T0910、以塔台開啟 Claude T0644 / T0944 / T0946 / T0978、選單順序 T0989 / T0990 逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 文件：`docs/agent-guide/antigravity-cli.md` 補 P4；`tower-inbox.md`（選單交接、訊息卡）、`blocked-state.md`（msg 規則例外）、`tower-tab-title.md`（能力行）、`claude-session-name.md`（入口）同步；CLAUDE.md 只在相關節加一兩句（T0595，標題不改；CLAUDE.md 已超過 100k，盡量精簡）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫帳號、email、家目錄真實路徑、權杖值；訊息卡實測內容只記長度與是否顯示，不記內容。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0993 — PLAN-071 P4：agy 當 CT 塔台＋「以塔台開啟 Antigravity」

## 背景

P2 讓 BAT 看得懂 agy 的狀態與 session id。P4 讓 agy 能當 CT 塔台：待辦分頁從選單交接回答、塔台宣告的能力行、回合訊息卡（使用者 U-87：A，解碼 OSC `done` 的 msg）、以及新分頁選單的「以塔台開啟 Antigravity」入口（D558）。CT 6.5.0-pre.2（agy 當塔台）已定稿並發 HANDOVER；P1～P4 合成一版發 `0.8.1-pre.7`，之後和 CT 一輪聯合驗收（D554）。

## 範圍

- H-4 (c)(d)(e)、H-3 提示補齊、H-2 標題確認、U-87 訊息卡、入口。
- 測試、文件、隔離實機。

## 不做

- P3 派工、BUG-239、agy 多選交接；發版。

## 驗收

- [ ] 選單紀錄與 Esc 交接對契約 2 agy 塔台適用；claude 不變
- [ ] `  agent-menu: ok` 條件與位置照契約；舊呼叫輸出不變
- [ ] 訊息卡只對契約 2 agy 塔台解碼，去重、遮罩、只在記憶體；其他分頁不解碼
- [ ] 「以塔台開啟 Antigravity」入口：位置、停用、`launchRole`、`-i "/control-tower"` 規則
- [ ] 對照 CT pre.2 HANDOVER § 1
- [ ] 隔離實機；`npm run test:unit` head 第一次全綠；`npx vite build` exit 0；兩個 typecheck = 0
- [ ] docs、CLAUDE.md 規則例外更新；〈相關通過案例〉

---

## 回報區

（Worker 填寫）
