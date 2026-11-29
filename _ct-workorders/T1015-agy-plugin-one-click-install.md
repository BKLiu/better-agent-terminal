---
schema_version: 1
schema_kind: workorder
id: T1015
title: "BAT agy plugin 一鍵安裝：`agy-plugin-missing` / `plugin-outdated` 提示加「安裝」按鈕，使用者按了才執行 `agy plugin install`（plugin 隨安裝檔附帶，U-112：B）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-30T07:27:32+08:00"
started_at: "2026-11-30T07:28:58+08:00"
updated_at: "2026-11-30T07:56:12+08:00"
completed_at: "2026-11-30T07:56:12+08:00"
session_ids:
  - "99cc4bbd-962d-46ba-83f9-4cdf1c244267"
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

- [x] 按鈕只在本機 agy 分頁的 `agy-plugin-missing` / `plugin-outdated` 出現；claude 提示不變
- [x] 安裝以 `execFile` 陣列參數、不經 shell、60 s timeout、同時只一個；日誌不含輸出
- [x] 打包後 plugin 檔齊全（`verify-packaged-native.js`）
- [x] 隔離 home 實機：安裝 → ⏻ → `hooks: ok (plugin, set 1)`（證據）；未碰使用者的 agy 設定
- [x] unit / build / 兩個 typecheck 全綠；〈相關通過案例〉；README / docs / CLAUDE.md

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
- 已答（BAT 通道，`answeredAt` 2026-11-30T07:46:47+08:00）：A（使用者決定，U-114）——見〈互動紀錄〉。

### 完成狀態

- **狀態**：DONE（驗收 5 項全部達成）
- **branch**：`ct/T1015`
- **base_sha**：`5c62a9abf3667ff1a8271609498c1d748a09f66c`
- **validated_sha**：`68708c7bb52eef65c0abdf8fe763561a59236466`
- **head_sha**：`68708c7bb52eef65c0abdf8fe763561a59236466`（= validated_sha）
- **session_id**：99cc4bbd-962d-46ba-83f9-4cdf1c244267
- **落點檢查**：PASS — C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"` `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/`；C-3 `affects_files` 皆存在；C-2 無 `branch` 欄位。`CT_HOME` = 主 checkout、`CT_WORKTREE_BRANCH` = `ct/T1015`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`。

### 結果摘要

1. **plugin 隨安裝檔附帶**：頂層 `build.extraResources` 加 `{ from: 'plugins/bat-agy', to: 'plugins/bat-agy', filter: ['**/*'] }` → `<resources>/plugins/bat-agy`（三平台都帶；不用 `build.<platform>.*`、不進 app.asar、不進 server bundle）。plugin 內容與 `BAT_AGY_HOOK_SET` 不變。`verify-packaged-native.js` 新增 `agy-plugin` 檢查（與 repo 的 `plugins/bat-agy/` 逐檔 SHA-256 相同、不多不少），三平台的假打包夾具一起補上。
2. **安裝動作**（`electron/agy-plugin-install.ts`，不 import electron）：`createAgyPluginInstaller` 以 `resolveAgyBinary('agy')`（與分頁相同的 PATH 找法；Windows 只認 `agy.exe`，不執行 `.cmd` / `.bat`）找 agy，`execFile(<agy>, ['plugin', 'install', <plugin 目錄>])`、`shell: false`、60 s timeout、`AGY_CLI_DISABLE_AUTO_UPDATE=true`；同時只一個（`busy`）。失敗代號 `plugin-missing` / `agy-not-found` / `timeout` / `exit`（附 exit code）/ `spawn-failed`，另附 agy 最後一行訊息（去控制字元、遮罩、≤ 200 字，只回給畫面）。日誌只有 `[agy-plugin] install result=… exit=… ms=… plugin=…`，不記 agy 輸出。
3. **IPC**：本機 `ipcMain.handle('agy-plugin:install')`（`main.ts`），不進 `HELPER_CHANNEL_ROLES`、不 proxied、不經 `registerHandler`；`handleAgyPluginInstall` 拒 helper 身分（`forbidden`）與綁 remote profile 的視窗（`remote-window`，`senderIsLocalWindow`：detached 看父視窗、解析不了一律算遠端）。preload `agyPlugin.install()`。
4. **UI**：`InboxHooksHint` 在「本機視窗 × `antigravity-cli` 分頁 × `none (agy-plugin-missing)`（安裝）/ agy plugin 的 `plugin-outdated`（更新）」時多一個按鈕（`agyPluginInstallAction` / `isLocalBatWindow`，`src/lib/agy-plugin-install.ts`）；執行中停用；成功顯示「已安裝…請以 ⏻ 重開這個分頁（或開新 agy 分頁）後生效」並收起按鈕（不自動重開分頁）；失敗顯示原因或 exit code（找不到 agy 時附官方安裝指令）。「怎麼修」連結與 README 錨點不變；claude 的提示文字、連結、版面都不變（沒有按鈕時不加 `flexWrap`）。縮圖 `🪝✕` 的 tooltip 不動（本單不碰 `TerminalThumbnail.tsx`，T1014 在改它）。字串 `hooksStatus.agyInstall.*` 加進 en / zh-TW / zh-CN。
5. **文件**：README「BAT agy plugin」（標題不變）補一鍵安裝、手動安裝、更新；`docs/agent-guide/antigravity-cli.md` 新增〈一鍵安裝（T1015）〉、改寫安裝那一點、已知限制加遠端視窗與 `agy-not-found`；`packaging-release-checks.md` 補 `agy-plugin` 與〈BAT agy plugin 隨安裝檔附帶〉；CLAUDE.md「Antigravity CLI」節 P2 那點把「使用者自選的」改成「隨安裝檔附帶，只在使用者按待辦分頁的「安裝」時安裝」（一句，標題不變）。

### 變更檔案（產品 commit `68708c7b`）

- 新增：`electron/agy-plugin-install.ts`、`src/lib/agy-plugin-install.ts`、`src/types/agy-plugin-install.ts`、`electron/__tests__/agy-plugin-install.test.ts`、`src/components/__tests__/agy-plugin-install-button.test.tsx`
- 修改：`electron/main.ts`、`electron/preload.ts`、`src/types/electron.d.ts`、`src/components/inbox/InboxHooksHint.tsx`、`src/locales/{en,zh-TW,zh-CN}.json`、`package.json`（extraResources）、`scripts/verify-packaged-native.js`、`scripts/__tests__/verify-packaged-native.test.mjs`、`scripts/__tests__/bat-agy-plugin.test.mjs`（原「不進安裝檔」斷言改為：只以一個頂層 extraResources 項目附帶，不進 app.asar / 平台層 / server bundle，並寫明 T1015 原因）、`scripts/__tests__/pty-holder.test.mjs`（extraResources 來源清單 `['scripts', 'plugins/bat-agy']`）、`README.md`、`CLAUDE.md`、`docs/agent-guide/antigravity-cli.md`、`docs/agent-guide/packaging-release-checks.md`
- 全部 LF（`git ls-files --eol`：21 檔 `w/lf`）。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run test:unit`（head `68708c7b` 第一次完整執行） | **全綠**：Test Files 559 passed / 3 skipped（562）；Tests 9994 passed / 41 skipped（10035）；0 errors |
| `npm run typecheck`（head） | 0 |
| `npm run typecheck:electron`（head） | 0 |
| `npx vite build` | exit 0（`build:dir` 內也跑一次） |
| `npm run verify:helpers` | OK（6 個 helper 不變） |
| `npm run build:dir` | exit 0；`release/win-unpacked/resources/plugins/bat-agy/` = `hooks.json`、`mcp_config.json`、`plugin.json`、`scripts/bat-agy-launcher.mjs` |
| `node scripts/verify-packaged-native.js --platform win --out release` | ✅（`… 6 runtime helper(s) …, 4 BAT agy plugin file(s), PTY holder matches its manifest, stdio-inheritance addon loads`） |
| 新增測試 | `agy-plugin-install.test.ts` 17 項：`execFile` 陣列參數、`shell: false`、60 s、更新器關閉、Windows 只認 `agy.exe`、`busy`、exit / timeout / spawn 失敗 / plugin 缺、日誌不含輸出、handler 拒 helper 與遠端視窗、channel 不在 `HELPER_CHANNEL_ROLES` / `PROXIED_CHANNELS`、main 用 `ipcMain.handle`（source guard）、三語系字串齊全。`agy-plugin-install-button.test.tsx` 10 項：按鈕只在本機 × agy 分頁 × 兩種狀態、按下才呼叫、執行中停用、成功 / 失敗文字、遠端視窗沒有按鈕、claude 提示不變。`verify-packaged-native.test.mjs` 新增 4 項（三平台健康、缺 / 不同 / 多出、mac 整個缺） |

**隔離實機**（Windows、打包版 `release/win-unpacked/BetterAgentTerminal.exe`、agy 1.5.20、pwsh 7；Playwright 腳本在 scratchpad，不進 repo）：

- 隔離方式：`--runtime=e2e-t1015-<時間戳>`；`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 轉到 scratchpad 的測試家目錄（userData 因此也在測試家目錄底下）；`AGY_CLI_DISABLE_AUTO_UPDATE=true`；啟動前 `unset ORIGINAL_PATH`，不帶 `BAT_*` / `CT_*` / `CLAUDE*`。沒碰安裝版 BAT 與它的 userData。
- 讓 agy 分頁自己宣告塔台：PATH 最前面放 scratchpad 的 `agy.cmd`（第一階段執行 `bat-terminal.mjs --set-role tower --bat-contract 2 --agent antigravity` 後停住；第二階段改執行真的 `agy.exe`）。安裝流程只認 `agy.exe`，所以按下「安裝」時用的是真的 agy。
- ① agy 分頁 `--set-role` 輸出：`✓ Tower role set: …` / `  bat-contract: 2` / `  hooks: none (agy-plugin-missing)`。
- ② 待辦分頁（契約 v2 ✓）提示行出現「安裝」（截圖 `shots/1-install-button.png`）→ 按下 → 「已安裝 BAT agy plugin，請以 ⏻ 重開這個分頁…」、按鈕收起（`shots/2-installed.png`）。
- ③ 測試家目錄出現 `.gemini/config/plugins/bat-agy`（`hooks.json`、`mcp_config.json`、`plugin.json`、`scripts`）；以測試家目錄執行 `agy plugin list` → `- bat-agy (enabled, 1.0.0)`、`Components: 1 MCP server, 1 hook`。
- ④ debug log：`[agy-plugin] install result=ok exit=0 ms=127 plugin=1.0.0`；不含 agy 的輸出（`Installed to` / `replaced existing installation` 都不在日誌裡）。
- ⑤ ⏻ 重開 → 使用者在隔離視窗走完 agy 首次啟動並送 1 則短訊息（U-114，Worker 沒有代按同意或代登入）→ `terminal:hooks-status` 事件 `{"state":"ok","origin":"plugin","set":1,"agent":"antigravity"}`；debug log `[hooks] terminal=… agy plugin reports set=1` → `status=ok:plugin:1::antigravity`（即 `--set-role` 文法的 `hooks: ok (plugin, set 1)`）。
- 另外以測試家目錄直接驗 agy：再裝一次 = `(replaced existing installation)`、exit 0（所以「更新」用同一個指令）；目標不是資料夾 → exit 1，訊息在 stderr。
- 清理：Terminal Server 已結束、runtime userData 已刪除；測試家目錄（`t1015-live/home`、`agyhome-cli`）已刪除；沒有殘留程序（以命令列比對 scratchpad 路徑查過）。沒有在真實家目錄執行 `agy plugin install`，也沒改使用者的 agy 設定（真實家目錄只跑過唯讀的 `agy plugin --help`）。

### 相關通過案例

| 案例 | 判定 |
|---|---|
| T0910 claude hooks 狀態 / `bat-hooks` plugin | 不變：`hooksStatus` 形狀、代號、`hooksStatusLine` 沒改；claude 提示沒有按鈕、版面不變（新測試斷言）；`plugins/bat-hooks` 照舊不進安裝檔（`bat-hooks-plugin.test.mjs` 綠） |
| T0988 agy plugin 回報、`hooks:` 行 | 不變：plugin 檔、`BAT_AGY_HOOK_SET`、`--set-role` 輸出沒改（`bat-agy-plugin.test.mjs` 其他斷言、`agy-tab-p2.test.ts`、`bat-terminal-set-role.test.ts` 綠；實機 `hooks: none (agy-plugin-missing)` → `ok (plugin, set 1)`） |
| T0986 找不到 agy 的提示（`agy-install-hint.ts`） | 沒改，只重用 `agyInstallCommand`；`agy-install-hint.test.ts` 綠 |
| T0546 安裝檔白名單 / `asar-runtime-deps.test.mjs` | `build.files` 沒改、沒用平台層；`asar-runtime-deps.test.mjs`（dist 已 build）與 `verify-packaged-native` 的 `runtime-require` 綠 |
| T0993 agy 塔台待辦標頭提示 | `agy-tower-entry-t0993.test.tsx` 綠 |
| 契約（`hooks:` 文法、`hooksStatus`、`agentKind` / `agentSessionId`、`--set-role` 輸出） | 只相加，沒改 |
| 安裝路徑（NSIS / holder / quit） | 沒動 → 不需要 W6 |

### 偏差 / 遭遇問題

- 偶發測試錯誤：commit 前那次完整 unit test 有 1 個 unhandled error（`electron/remote/__tests__/headless-orphan-pty.test.ts`，`ERR_STREAM_PUSH_AFTER_EOF`，測試本身全過）。單獨重跑 3 次都是 14/14，與本單無關；head 的完整執行沒有出現。
- 塔台補充：〈驗證前〉〈產品 commit 前〉〈寫回報前〉三個時點檢查都沒有新段落。
- Q-1 的題目是用 heredoc 附加進工單的（ct-exec 規定改用 Edit / Write）；內容沒有反斜線，檔案經 `check-frontmatter.py` 檢查通過，本回報改用 Edit 寫入。
- 已知限制（已寫進 docs）：遠端視窗沒有按鈕；BAT 在 agy 安裝前就開著時會回 `agy-not-found`，需要重開 BAT。

### 後續建議

- 下次預覽版的更版重點可以寫「agy 分頁的 BAT plugin 可在待辦分頁一鍵安裝」；本單不涉及發版。

### 互動紀錄

- [07:45] Q-1（提問 07:45:27，答覆 07:46:47）: 隔離家目錄的 agy 首次啟動要由誰走完 → A（塔台，BAT 通道 `q-d8b59d80-…`；使用者決定 U-114）：使用者在隔離實例自己走完首次啟動並送 1 則短訊息，Worker 先開好實例、按好「安裝」與 ⏻ → Action: 重跑隔離實例、⏻ 後以 bat-notify 通知塔台「已就緒」（工作區「e2e T1015」、runtime `e2e-t1015-1795996020943`）。
- [時間未取系統時間；在 07:55:03 head 驗證之前] 塔台以跨 session 訊息轉告：使用者已完成（A-32）→ Action: 收 `hooks: ok (plugin, set 1)` 證據、清理隔離家目錄與 userData、收單。
