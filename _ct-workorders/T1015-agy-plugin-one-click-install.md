---
schema_version: 1
schema_kind: workorder
id: T1015
title: "BAT agy plugin 一鍵安裝：`agy-plugin-missing` / `plugin-outdated` 提示加「安裝」按鈕，使用者按了才執行 `agy plugin install`（plugin 隨安裝檔附帶，U-112：B）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-30T07:27:32+08:00"
started_at: "2026-11-30T07:28:58+08:00"
updated_at: "2026-11-30T07:45:38+08:00"
session_ids: []
tower_question: open
depends_on: []
related:
  - "U-112：B（D609）；PLAN-071 P2（T0988：`plugins/bat-agy/`、`hooks:` 行、`hooksStatusHint`、README「BAT agy plugin」錨點 `AGY_PLUGIN_HELP_URL`）；T0985〈Q6 hooks〉〈MCP 注入方式〉（agy 沒有命令列注入點，`--settings` 不讀 hooks / MCP；agy 1.5.20 `--help` 塔台複查相同）；T0910（claude `bat-hooks` plugin 規則，本單不動）；`docs/agent-guide/antigravity-cli.md`〈P2〉〈BAT agy plugin〉"
affects_files:
  - plugins/bat-agy/
  - electron/
  - src/lib/
  - src/components/
  - src/stores/
  - src/locales/
  - src/types/
  - electron/__tests__/
  - src/**/__tests__/
  - scripts/verify-packaged-native.js
  - scripts/__tests__/
  - package.json
  - README.md
  - docs/agent-guide/antigravity-cli.md
  - docs/agent-guide/packaging-release-checks.md
  - CLAUDE.md
  - _ct-workorders/T1015-agy-plugin-one-click-install.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1015` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。同時有合併工單 T1014（`ct/T1013` → `main`，動 `TerminalThumbnail.tsx` / `TerminalPanel.tsx` / `src/lib/terminal-screen-preview.ts` / CLAUDE.md「終端縮圖預覽」節）在整合 worktree 跑，本單不要碰那些檔與節。"
  - "🔴 決定（U-112：B，D609）：agy 1.5.20 沒有命令列注入 hooks / MCP 的方式，唯一做法是安裝 plugin。改成「BAT 提供一鍵安裝、使用者按了才裝」。🔴 不自動安裝、不在開分頁時安裝、不改 agy 的其他設定、不寫進工作區 `.agents/`；claude 的 `bat-hooks` plugin 與它的規則（T0910）不動。"
  - "🔴 附帶 plugin：`plugins/bat-agy/` 隨桌面安裝檔附帶（例 `build.extraResources` → `resources/plugins/bat-agy`；開發模式用 repo 的 `plugins/bat-agy`）。🔴 不得用 `build.<platform>.files`（CLAUDE.md「Packaging / Release 前置檢查」）；打包後檢查 `verify-packaged-native.js` 加一項確認 plugin 檔都在。plugin 內容（launcher 在 `BAT_*` 不齊時立即 exit 0、不輸出；hook 不輸出；不寫權杖）與 `BAT_AGY_HOOK_SET` 不變，`scripts/__tests__/bat-agy-plugin.test.mjs` 原本的「不進安裝檔」斷言改成新規則並說明原因。server bundle（遠端）不附帶。"
  - "🔴 安裝動作：主行程本機 IPC（不是 helper channel，🔴 不進 `HELPER_CHANNEL_ROLES`、handler 拒 `ctx.helper`；不 proxied：遠端視窗的分頁 agy 在遠端主機，本單不支援，提示照舊指到 README），以 `execFile(<agy 執行檔>, ['plugin', 'install', <plugin 路徑>])`＋陣列參數＋ 60 s timeout，🔴 不經 shell（`.cmd` / `.bat` 也不行；agy 是原生執行檔，找法沿用 BAT 開 agy 分頁時的 PATH，找不到就回錯誤、顯示官方安裝提示）。只在使用者按下按鈕時執行；同時只能一個安裝在跑。結果：成功 → 提示「已安裝，請以 ⏻ 重開這個分頁（或開新 agy 分頁）後生效」，🔴 不自動重開分頁；失敗 → 顯示 exit code 與一行原因（不顯示整段輸出）。日誌只記結果、exit code、耗時、plugin 版本，🔴 不記 agy 的輸出內容（可能有帳號資訊）。"
  - "🔴 UI：`hooks: none (agy-plugin-missing)` 與 `ok (plugin, …, plugin-outdated)` 的提示（待辦分頁標頭那一行，與縮圖 `🪝✕` 的提示若有同一段文字）多一個「安裝」/「更新」按鈕；「怎麼修」連結照舊（README 錨點 🔴 不改名）。只有本機視窗、agy 分頁顯示按鈕。claude 的提示文字、連結與行為逐字不變。字串加進各語系檔。"
  - "🔴 契約不變：`hooks:` 行文法、`hooksStatus` 形狀與代號、`agentKind` / `agentSessionId`、`--set-role` 輸出（CT 6.5.0 依此撰寫）一律不改；本單只做相加。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；`npx vite build` exit 0。新增測試：IPC 拒 helper、`execFile` 參數為陣列且不經 shell、同時只一個、逾時 / 找不到 agy / 非 0 exit 的回報、日誌不含輸出、按鈕只在 agy 分頁＋本機視窗＋兩種狀態出現、claude 提示不變。打包：`npm run build:dir` 後確認 `resources/plugins/bat-agy` 檔案齊全並跑 `verify-packaged-native.js`（做不到時寫明原因）。"
  - "🔴 實機（隔離）：🔴 不在真實 home 執行 `agy plugin install`、不改使用者自己的 agy 設定（T1013 已在使用者的 `settings.json` 留下 2 筆，不要再增加）。照 T0988 的隔離規則：把 `USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 轉到 scratchpad 測試資料夾（只對 agy 子程序 / 隔離 BAT 實例），`AGY_CLI_DISABLE_AUTO_UPDATE=true`。隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰安裝版 BAT 與它的 userData、不用預設 runtime；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）：agy 分頁顯示 `agy-plugin-missing` → 按「安裝」→ 隔離 home 的 `.gemini/config/plugins/bat-agy` 出現、`agy plugin list` 列出 → ⏻ 重開後 `hooks: ok (plugin, set 1)`。若需要送訊息觸發 `SessionStart`，最多 1 則短訊息；隔離 home 首次啟動要同意服務條款 → 🔴 Worker 不得代同意，改問塔台。收尾清掉隔離 home 與 userData。"
  - "🔴 文件：README「BAT agy plugin」一節（🔴 標題不改）補一鍵安裝；`docs/agent-guide/antigravity-cli.md`〈BAT agy plugin〉改寫安裝規則與已知限制（遠端視窗不支援）；`packaging-release-checks.md` 補打包項；CLAUDE.md「Antigravity CLI」節 P2 那點的「BAT 不替使用者安裝」改成「只在使用者按下按鈕時安裝」（一句，T0595，標題不改，盡量不加字）。"
  - "🔴 不回歸（R-G003）：T0910（claude hooks 狀態 / plugin）、T0988（agy plugin 回報、`hooks:` 行）、T0986 找不到 agy 的提示（`agy-install-hint.ts`）、T0546 安裝檔白名單 / `asar-runtime-deps.test.mjs` 逐一核對，回報區列〈相關通過案例〉。安裝路徑（NSIS / holder / quit）不動 → 不需要 W6。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫帳號、email、權杖、家目錄真實路徑（寫 `<使用者資料夾>`）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1015 — BAT agy plugin 一鍵安裝

## 背景

使用者問 agy 的 BAT plugin 能不能像 claude 一樣由 BAT 直接注入。claude 有 `--settings=` / `--mcp-config=` 可在啟動時帶入；agy 1.5.20 只有 `--settings`，而且不讀 hooks 與 MCP，agy 只從檔案（全域、工作區 `.agents/`、plugin）載入，所以必須安裝一次 plugin。使用者決定 B（U-112，D609）：BAT 提供一鍵安裝，使用者按了才裝。

## 範圍

- plugin 隨桌面安裝檔附帶；本機主行程 IPC 以 `execFile` 執行 `agy plugin install`。
- 待辦分頁的 hooks 提示加「安裝」/「更新」按鈕；結果提示；測試、文件。

## 不做

- 自動安裝、開分頁時安裝、自動重開分頁；遠端視窗；claude `bat-hooks` plugin；改契約；發版。

## 驗收

- [ ] 按鈕只在本機 agy 分頁的 `agy-plugin-missing` / `plugin-outdated` 出現；claude 提示不變
- [ ] 安裝以 `execFile` 陣列參數、不經 shell、60 s timeout、同時只一個；日誌不含輸出
- [ ] 打包後 plugin 檔齊全（`verify-packaged-native.js`）
- [ ] 隔離 home 實機：安裝 → ⏻ → `hooks: ok (plugin, set 1)`（證據）；未碰使用者的 agy 設定
- [ ] unit / build / 兩個 typecheck 全綠；〈相關通過案例〉；README / docs / CLAUDE.md

---

## 回報區

### 待塔台決策

#### Q-1：隔離家目錄的 agy 首次啟動（主題／服務條款／登入）要由誰走完，才能驗收「⏻ 後 `hooks: ok (plugin, set 1)`」？
- 提問時間：2026-11-30T07:45:27+0800
- 選項：[A] 使用者在隔離 BAT 實例的 agy 分頁自己走完首次啟動並送 1 則短訊息（Worker 先開好實例、按好「安裝」與 ⏻，等使用者回報後收證據）／[B] 本單實機只驗到「按鈕 → 安裝 → `agy plugin list` 列出」，⏻ 後 `hooks: ok (plugin, set 1)` 改列塔台／使用者後續驗收（步驟與腳本寫進回報區）／[C] 其他
- Worker 建議：[A]，工單驗收要這項證據；使用者只需約 2 分鐘操作。使用者這時不在就 [B]。
- 目前進度：產品改動已 commit（`68708c7b`）；隔離實例（打包版、隔離家目錄）已驗：agy 分頁 `hooks: none (agy-plugin-missing)` → 待辦提示有「安裝」→ 按下 → `[agy-plugin] install result=ok exit=0 ms=128 plugin=1.0.0` → 隔離家目錄出現 `bat-agy`、`agy plugin list` 列出 `bat-agy (enabled, 1.0.0)`、日誌沒有 agy 輸出。卡在：⏻ 後 agy 在隔離家目錄要走首次啟動，工單規定 Worker 不得代同意服務條款。
- 影響範圍：驗收第 4 項（實機 ⏻ 後的證據）；其他驗收不受影響。
- 阻塞：是（收單前要等答覆）
