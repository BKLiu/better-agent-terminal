---
schema_version: 1
schema_kind: workorder
id: T0993
title: "PLAN-071 P4：agy 當 CT 塔台——選單紀錄與 Esc 交接（H-4 (c)(d)）、`  agent-menu: ok` 能力行（H-4 (e)）、`hooks:` 提示（H-3）、塔台標題（H-2）、回合訊息卡解碼 OSC `done` msg（U-87）、新分頁選單「以塔台開啟 Antigravity」入口"
type: feature
status: DONE
started_at: "2026-11-29T16:34:08+08:00"
completed_at: "2026-11-29T17:06:23+08:00"
session_ids:
  - "1e41f014-0936-44c7-bd8c-a7812e5bcc99"
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-29T16:32:13+08:00"
updated_at: "2026-11-29T17:06:23+08:00"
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

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-11-29T17:06:23+08:00
- **branch**：`ct/T0993`
- **base_sha**：`e307b65aa97e768ebe499d7e67e837134bf3d194`
- **validated_sha**：`8984fd4c4394a2a0e6c04b3de258120b923bc398`
- **head_sha**：`8984fd4c4394a2a0e6c04b3de258120b923bc398`（= validated_sha）
- **產品 commit**：`8984fd4c` feat(agy): T0993 PLAN-071 P4 — agy as CT Tower（1 個 commit，30 個檔）
- **session_id**：1e41f014-0936-44c7-bd8c-a7812e5bcc99

### 落點檢查

- **結果**：PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`（REPO_ROOT = worktree `.bat-worktrees/better-agent-terminal/T0993`）。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`affects_files` 抽查的檔都在（資訊用）。C-2：無 `branch` 欄位。
- `CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T0993`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（證據，不比對）；`CT_MODE` = yolo；`BAT_REMOTE_TOKEN` 已設定。

### 結論摘要

1. **H-4 (c)(d) 選單交接**：agy 的 OSC `kind=question` 開選單紀錄（`openedAt` = BAT 收到時間；agy 送兩次的同一序列不重設），下一個其他 OSC 狀態關閉（`TerminalBlockedTracker.observeCodexState`）。`NotifyHoldController` 拿掉 P2 的 `questionFromOsc`（兩處），T0965 `considerMenuEsc` / T0968 `menuEscDecision` / T0971 `menuEscPreview` 程式不變，直接適用契約 2 agy 塔台。claude / codex 的 OSC 永遠是 `input`，不開紀錄。
2. **H-4 (e) 能力行**：`PtyManager.agentMenuReady`（agy preset 分頁＋這個 PTY 收過 `app=antigravity` OSC，含 BAT 重開後 replay）→ `setTerminalRole` 只在帶 `--bat-contract` 時回 `agentMenu: 'ok'`（在 `hooksStatus` 的 2 s 等待後讀）→ helper 在 `hooks:` 行之後（沒有就在 `bat-contract:` 行之後）印 `  agent-menu: ok`。沒有 `none` 版本；claude / codex 永不印；舊呼叫逐字不變。
3. **H-3 / H-2**：P2 已涵蓋（agy 的 `plugin-outdated` / `agy-plugin-missing` 提示鍵與連結；`Antigravity CLI · Tower` 標題），本單只補測試。
4. **U-87 回合訊息卡**：只對 `antigravity-cli`＋`towerContractStatus === 'match'` 的分頁，scanner 才讀 `state=done` 的 `msg`（`agyDoneMessages`），PtyManager 解碼（`decodeAgyTurnMessage`）、一回合一張（`AgyTurnMessageGate`：上一張後有 `working` 或內容不同才算）→ `onAgyTurnMessage` → `TowerCardStore.offerAgyTurnMessage`（`source: 'osc'`，遮罩、截斷、只在記憶體同 T0905）。其他分頁連原始 base64 都不經手、不記日誌。
5. **D558 入口**：「+」選單「以塔台開啟 Antigravity」在「以塔台開啟 Claude」之後、不標推薦（registry 與舊選單兩條分支），registry 列出 Antigravity CLI 且不可用時停用並顯示原因；開 `antigravity-cli` 分頁、`launchRole: 'tower'`、`setAutoTitle('Antigravity CLI · Tower')`；新 session（新開、⏻、還原且 PTY 已不在）命令最後加 `-i /control-tower`（`towerLaunchPrompt({ agent: 'antigravity' })` / `agyTowerLaunchCommand`，經 `quoteArgForShell`：`/control-tower` 不需引號，與 claude 相同；Git Bash 前綴 T0946）；PTY 仍在跑 / resume / 自訂參數含 `--conversation` / `-r` / `--resume` / `-c` / `--continue` 不帶；不做 `--set-role`、不注入 `--name`。
6. 隔離實機（headless BAT＋T0988 隔離 agy 家目錄）三段全部成立：`agent-menu: ok`＋`hooks: ok (plugin, set 1)`、`/control-tower` 送達（stub skill 回固定字）、`ask_question` → 待辦回答 → BAT 送 1 次 Esc → OSC `working` → 回答以一般訊息送到、每回合一張 `osc` 卡。隔離 Electron e2e 驗入口（假的 `agy`，不執行真 agy）。

### 介面對照（契約 H-2 / H-3 / H-4 (c)(d)(e)＋CT pre.2 HANDOVER § 1 / § 2）

| 項目 | 契約要求 | 實作 | 一致 |
|---|---|---|---|
| H-4 (c) 選單紀錄 | agy `kind=question` 開紀錄（`openedAt` = 收到時間），下一個 OSC 狀態關閉；T0965 / T0968 不改程式 | `observeCodexState`；notify-hold 只刪 `questionFromOsc` | ✅ |
| H-4 (d) Esc 之後 | `A1: User Skipped` → `working` → 一般條件 → 文字＋Enter；同一則最多一個 Esc；又開選單 → 保留 | 單元測試＋實機（Esc 1 次、`working` 清 `question`、回答送出、第 3 回合有卡） | ✅ |
| H-4 (e) 能力行 | 帶 `--bat-contract`；`hooks:` 後（無則 `bat-contract:` 後）；agy kind＋收過 agy OSC；無 `none`；claude / codex 不印 | `agentMenuReady` / `agentMenu` / `AGENT_MENU_LINE` | ✅ |
| H-3 | `plugin-outdated` 印 agy 提示（HANDOVER § 2 第 3 點） | P2 已有，補 UI 測試 | ✅ |
| H-2 | `Antigravity CLI · Tower` | P1 已有，補測試 | ✅ |
| HANDOVER § 2 第 1、2 點 | 能力行只看開工那次、只在契約 v2 算數 | BAT 端：開工那次（agy 啟動後約 0.2 s 已送 OSC）就印；實機第一次 `--set-role` 即 `agentMenu: ok` | ✅（CT 端判斷） |
| HANDOVER § 2 第 4 點 | 「BAT 若要提供 agy 的塔台入口，請告知」 | 本單提供「以塔台開啟 Antigravity」（D558）→ **需由塔台通知 CT 改文件**（見〈後續建議〉1） | ⚠️ 待通知 |
| U-87 | 只對契約 2 塔台分頁解碼 OSC `done` `msg`，收件即遮罩、只在記憶體 | 見結論 4 | ✅ |

### 變更檔案（`8984fd4c`）

- 產品：`src/lib/codex-terminal-state.ts`（`ProgramStatusScanOptions` / `AgyOscRecord` / `hasAgyProgramStatus`；events 形狀不變）、`src/lib/agy-turn-message.ts`（新）、`electron/terminal-blocked-state.ts`、`electron/pty-manager.ts`、`electron/notify-hold.ts`、`electron/terminal-role.ts`、`electron/tower-cards.ts`、`src/types/tower-cards.ts`（`source: 'osc'`）、`electron/main.ts`、`electron/remote/headless-entry.ts`、`scripts/bat-terminal.mjs`、`src/lib/tower-launch-prompt.ts`、`src/lib/agy-install-hint.ts`（找不到 agy 提示跳過 MSYS 前綴）、`src/components/ThumbnailBar.tsx`、`src/components/WorkspaceView.tsx`、`src/locales/{en,zh-TW,zh-CN}.json`。
- 測試：`electron/__tests__/agy-tower-p4.test.ts`（新，23）、`src/components/__tests__/agy-tower-entry-t0993.test.tsx`（新，10）、`electron/__tests__/bat-terminal-set-role.test.ts`（追加 4）、`e2e/t0993-open-agy-as-tower.spec.ts`（新）。
- 文件：`docs/agent-guide/antigravity-cli.md`（新增〈P4〉節）、`tower-inbox.md`、`blocked-state.md`、`tower-tab-title.md`、`claude-session-name.md`、`CLAUDE.md`（「Antigravity CLI」加一條 P4、「blocked 狀態偵測」與「塔台回合訊息卡」各改一句 U-87 例外；標題未改）。

### 既有斷言的修改（只在需求改變處）

1. `electron/__tests__/agy-tab-p2.test.ts`〈notify hold〉：P2「agy OSC question 不送 Esc、`menuEscPreview` 回 `via: null`」→ P4「`via: 'question'`、送 1 次 Esc、OSC 清掉後回答送出、Esc 只有一個」（H-4 (c)(d) 需求改變）。
2. `electron/__tests__/codex-osc-state.test.ts` source guard：`/this\.codexStates\.scan\(id, data\)/` → `/this\.codexStates\.scan\(id, data[,)]/`（`scan` 多了選用的 agy 參數；仍守住「tap 只讀、不改 data」）。
- 其他既有斷言未改：T0989 / T0990 / T0644 的選單順序測試不傳 `onAddAgyCliAsTower`，順序照舊；新順序在新測試檔驗（兩條分支）。

### 驗證

| 關卡 | 結果 |
|---|---|
| worktree `npm ci` | exit 0 |
| `npm run test:unit`（HEAD `8984fd4c` 第一次完整執行） | **545 files passed / 3 skipped；9820 tests passed / 42 skipped；exit 0** |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| `npx vite build` | exit 0 |
| e2e `t0993-open-agy-as-tower.spec.ts`（新，隔離實例、假 `agy`） | 1 passed：選單第 3 項、無推薦標籤；分頁 `antigravity-cli` / `launchRole: tower` / `Antigravity CLI · Tower`；agy argv = `["--mode","plan","-i","/control-tower"]`；⏻ 再帶一次；一般 Antigravity CLI argv 只有自訂參數；reload（Recovery「保留」）不再送啟動命令、`launchRole` 保留。截圖 `e2e-results/t0993/`（不入版控） |
| e2e `t0644-open-claude-as-tower.spec.ts`（不回歸） | 1 passed |
| e2e `t0787-notify-into-blocked-tower.spec.ts`（不回歸，fake API） | ⑤ codex 1 passed；主測試 1 failed，**既有問題、與本單無關**：⑤（`--ask --no-pty-write`）斷言「這段期間沒有任何 `[notify-hold]` 行」，但測試自己在 `mark.debug` 之後往塔台打 `[[T0727:…]] go`（32 字元），T0964 加的 `[notify-hold] draft set … cause=printable bytes=32` 診斷日誌就被抓到。本單沒有改草稿追蹤；建議另開單修 spec 的過濾（見〈後續建議〉2） |

### 隔離實機（Windows、agy 1.5.20、pwsh 7；headless BAT＋隔離 agy 家目錄）

- 隔離：沿用 T0988 的隔離家目錄（T0988 session scratchpad 的 `agy-home`，已裝 BAT agy plugin、已走完首次畫面）；每次 agy 都以 `USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 轉向，另設 `GIT_CONFIG_GLOBAL`、`CLAUDE_CONFIG_DIR`、`--log-file <scratchpad>`、`AGY_CLI_DISABLE_AUTO_UPDATE=true`；不轉 `APPDATA`。BAT 端是本 worktree 程式的 in-process headless server（暫存 dataDir），🔴 沒有碰使用者的 BAT 與 userData。agy log（含帳號）收尾時未讀內容即刪除。隔離家目錄放的 stub skill `.gemini/config/skills/control-tower/SKILL.md`（只要求回一個固定字）每輪結束即刪除（已確認不存在）。
- agy 執行起訖（+08:00）：① 16:58:38 ~ 16:59:24、② 17:00:07 ~ 17:02:49、③ 17:03:43 ~ 17:04:29。每輪 3 則簡短訊息（啟動 prompt、ask_question 要求、回答 `U-1：A`）。
- keyring（`gemini:antigravity*`，只讀 LastWritten）：前 `count=1 lastWritten=2026-11-29T16:09:24+08:00`（本單開始前即是此值）；第 ①、② 輪後不變；**第 ③ 輪後變成 `2026-11-29T17:04:24+08:00`**（該輪結束時，agy 自己更新登入權杖；keyring 依 CT T0591 無法隔離，內容未讀）。
- 結果（第 ③ 輪；①② 輪除第 3 張卡外相同）：

| 項目 | 結果 |
|---|---|
| 啟動命令 | `agyTowerLaunchCommand` 組出，以 `-i /control-tower` 結尾 |
| `/control-tower` 送達 | 第一張卡（13 bytes）內容等於 stub skill 要求的固定字（只比對布林） |
| `--set-role tower --bat-contract 2 --mode on --agent antigravity`（agy 起來後立即） | `towerContract 2`、`hooksStatus ok (plugin, set 1)`、**`agentMenu: 'ok'`**；回合後再宣告一次相同 |
| `ask_question` | `blocked` / `question` / `source: osc`；待辦回答 `U-1：A` → `held`（reason question） |
| Esc 交接 | `menu esc waits (output)` → `menu esc … (question)`（1 次）→ OSC `working`：`question menu closed (osc working)`、`cleared (osc working)` → `menu esc answered` → `sent … part=text` / `part=enter` |
| 回答送達 | 文字在 agy 輸入框；Enter 由視窗執行（契約 2 塔台的 B0 路徑，headless 沒有視窗，測試腳本代視窗寫 `\r`）→ 模型第 ③ 回合回覆（第 3 張卡內容等於要求的固定字）。①② 輪沒有代送 Enter，文字停在輸入框（預期） |
| 回合訊息卡 | 3 張、`source: osc`、13 / 7 / 8 bytes、皆未截斷，依序等於三個要求的固定字；同回合重複 `done` 沒有多出卡片；PTY 結束清空 |
| claude 塔台對照（不回歸） | 以隔離實例 e2e：t0644 passed、t0787（fake API claude 塔台的通知保護）除既有 ⑤ 斷言問題外通過；單元測試全綠 |

### 相關通過案例判定（R-G003 不回歸）

| 案例 | 判定 |
|---|---|
| 通知保護 T0788 / T0904 / T0917 / T0940 / T0964 | 不變：只刪 agy 專用的 `questionFromOsc`；claude / codex 分頁 `source` 不是 osc+question，路徑同前；`notify-hold*.test.ts` 全綠、t0787 除既有 ⑤ 外通過 |
| T0965 / T0968 / T0971 選單交接 | 程式不變；hook 分頁選單紀錄仍只由 hook 結束（新測試守住 `observeCodexState` 對 hook 分頁 `ignored`）；`notify-hold-question-menu` / `-menu-open-t0968` / `-menu-hint-t0971` 全綠 |
| 回合訊息卡 T0905 / T0909 / T0931 / T0934 | `offerHookStop` / `offerPanelMessage` 不變；新增 `source: 'osc'` 只多一個值，UI 不依 source 分支；`tower-cards*.test.ts` 全綠 |
| 塔台標題與契約閘門 T0562 / T0903 / T0949 | `setTerminalRole` 只在 `agentMenuReady` 為真時多一個鍵；`terminal-role*.test.ts`（`toEqual` 回應形狀）全綠；helper 舊呼叫逐字不變（新測試） |
| hooks 狀態 T0910 | `hooks:` 行與等待不變（`bat-terminal-set-role.test.ts` T0910 段全綠） |
| 以塔台開啟 Claude T0644 / T0944 / T0946 / T0978 | claude 分支 `towerLaunchPrompt` 不帶 `agent` 時逐字不變（新測試）；`startClaudeCliPty` 未改；t0644 e2e passed；`tower-launch-prompt.test.ts` 全綠 |
| 選單順序 T0989 / T0990 | 既有測試未改且全綠（不傳新 callback）；新項只在傳入 `onAddAgyCliAsTower` 時出現於第 3 項 |

### 子代理與 Workflow 使用

無（未使用子代理或 Workflow）。

### 互動紀錄

- [16:34] 開工：落點 PASS，工單改 IN_PROGRESS（`769f47a2`）。
- [16:58–17:04] 隔離實機三輪；第 ① 輪發現以輸出比對字串會誤中自己打的提示 → 改成比對卡片內容（只記布林）；第 ② 輪發現第 3 回合不會發生（headless 沒有視窗執行契約 2 塔台的送出 Enter）→ 第 ③ 輪由腳本代視窗寫 `\r`。
- 無塔台提問（yolo，沒有需要塔台裁示的範圍內選擇）。

### 遭遇問題

- 本機 Bash 的 heredoc 會把 `\\` 收成 `\`：數次以 heredoc 組 Python 改檔失敗（原子性斷言擋下，未寫壞檔），改用 Edit / Write。
- `CLAUDE.md` 102,902 字元（本單前約 102.2k，已超過 T0595 的 100k 目標、未到 150k 上限）；本單只加三處短句。
- OSC payload 上限 4096（T0811）：比這長的 agy `done` 序列整個被丟（狀態也看不到）；實測 agy 會先把長訊息截短，記入 docs 已知限制。

### 後續建議（給塔台）

1. **通知 CT**：BAT 已提供「以塔台開啟 Antigravity」入口（D558；CT pre.2 HANDOVER § 2 第 4 點請 BAT 告知），CT 文件「開 Antigravity CLI 分頁後輸入 `/control-tower`」可改寫成使用此入口（啟動參數 `-i /control-tower`，不必手打）。
2. 開單修 `e2e/t0787-notify-into-blocked-tower.spec.ts` ⑤ 的斷言：排除測試自己打字造成的 `[notify-hold] draft set …`（T0964 起的既有失敗；本單未改此 spec）。
3. 聯合驗收（D554 / D957）可直接沿用 T0988 隔離家目錄（已裝 plugin）與本單的實機腳本流程；記得契約 2 塔台的送出 Enter 由視窗執行，headless 驗收要代送。
4. 與 P3 T0992 合併時，`CLAUDE.md`「Antigravity CLI」節、`docs/agent-guide/antigravity-cli.md`、語系檔可能衝突：本單只新增段落與句子，未重排其他內容。
