---
schema_version: 1
schema_kind: workorder
id: T1019
title: "修 BUG-248：agy plugin「安裝」按下後提示行無聲消失 → 結果與「請重開塔台分頁」要看得到、留到使用者重開"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-30T09:03:39+08:00"
updated_at: "2026-11-30T09:29:52+08:00"
started_at: "2026-11-30T09:06:43+08:00"
completed_at: "2026-11-30T09:29:52+08:00"
session_ids:
  - "82a34b45-c749-4cc1-9430-0619558d9d5b"
depends_on: []
related:
  - "BUG-248；T1015（一鍵安裝，`InboxHooksHint.tsx`、`src/lib/agy-plugin-install.ts`、`electron/agy-plugin-install.ts`，回報區〈隔離實例〉做法）；T0910（hooks 狀態 / `hooksStatusHint`）；T0988（agy plugin 回報、`hooks:` 行）；T0993 / T0944（agy 塔台的啟動參數 `-i /control-tower`）；`docs/agent-guide/antigravity-cli.md`〈一鍵安裝（T1015）〉；D618"
affects_files:
  - src/components/inbox/InboxHooksHint.tsx
  - src/components/inbox/
  - src/components/InboxPanel.tsx
  - src/components/__tests__/
  - src/lib/agy-plugin-install.ts
  - src/lib/hooks-status.ts
  - src/lib/__tests__/
  - src/stores/hooks-status-store.ts
  - src/stores/
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/types/agy-plugin-install.ts
  - electron/agy-plugin-install.ts
  - electron/__tests__/
  - docs/agent-guide/antigravity-cli.md
  - README.md
  - _ct-workorders/T1019-fix-bug248-agy-plugin-install-feedback.md
  - _ct-workorders/BUG-248-agy-plugin-install-silent.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1019` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-248（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。"
  - "🔴 先找原因再改：使用者在交付版 `v0.8.1-pre.9` 的 agy 塔台分頁（`hooks: none (agy-plugin-missing)`）按「安裝」，整行無聲消失，看不到 T1015 的結果行「已安裝…請以 ⏻ 重開…」。T1015 隔離實例當時看得到結果行。逐一查證並寫進回報區〈原因〉：① 安裝後 hooks 狀態有沒有被重新計算（`refreshHooksStatus` / `hooks-status-store` / plugin 目錄偵測），讓 `hooksStatusHint` 回 null → `InboxHooksHint` 整個 return null；② 待辦分頁或選中的塔台切換 / 重新掛載讓元件內的 `install` state 遺失；③ `agyPluginInstallAction` 在安裝後變成 null（`action && resultLine` 才顯示結果）；④ 其他。重現用隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData 與測試家目錄，照 T1015〈隔離實例〉；🔴 不在真實 home 執行 `agy plugin install`、不改使用者的 agy 設定與安裝版 BAT / userData；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）。可用假 `agy`（模擬 `plugin install` 成功與失敗、`--version`）避免耗配額；需要真 agy 時只在測試家目錄、不送訊息。"
  - "🔴 修正要求：① 按下後一定有看得到的結果（成功 / 失敗），🔴 不得因安裝後的狀態變化而無聲消失；成功的結果留到該分頁 PTY 重開（⏻ / 新 PTY）或使用者關掉為止，不只活在元件 state（分頁切換、待辦分頁重新掛載後仍在；只在記憶體、不持久化）。② 成功文字要講清楚下一步：塔台分頁（已宣告塔台）寫「請以 ⏻ 重開這個塔台分頁才會生效」，並依查證寫明重開後是否會自動再執行 `/control-tower`（agy 塔台新 session 帶 `-i /control-tower` 的條件見 `towerLaunchPrompt` / `agyTowerLaunchCommand`；不會自動就寫要自己再下一次）；非塔台的 agy 分頁維持「⏻ 重開這個分頁或開新 agy 分頁」。三語系都改。③ 若查證是 hooks 狀態被重算成「已安裝但尚未生效」，可在提示行顯示這個中間狀態（例：🪝 已安裝、等重開），🔴 但 `hooksStatus` 契約形狀、代號、`--set-role` 的 `hooks:` 行文法（CT 解析）一律不改。"
  - "🔴 不變：🔴 不自動重開分頁、不自動安裝、不寫 PTY（T1015）；安裝 IPC `agy-plugin:install` 的參數 / 回傳形狀、不進 `HELPER_CHANNEL_ROLES`、拒 helper、不 proxied、`execFile` 陣列參數 / 60 s / 同時只一個；遠端視窗沒有按鈕；claude 的 hooks 提示（文字、連結、無按鈕）逐字不變；日誌不記 agy 輸出。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字；若只有已知的 `ERR_STREAM_PUSH_AFTER_EOF` 偶發 unhandled error，照實寫、單檔重跑附結果）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。新增測試：重現使用者情境（安裝後狀態變化）修正前會消失、修正後結果行還在；切換塔台 / 重新掛載後結果還在；⏻（新 PTY）後結果清掉；失敗路徑照舊顯示原因；塔台與非塔台分頁的文字。隔離實例實測一次（截圖存 git 忽略的目錄、證據寫回報區）。"
  - "🔴 不回歸（R-G003）：T1015 / T0910 / T0988 / T0986（`agy-install-hint.ts`）的既有測試逐一核對，回報區列〈相關通過案例〉。文件：`docs/agent-guide/antigravity-cli.md`〈一鍵安裝（T1015）〉補結果顯示規則；README「BAT agy plugin」節（標題不改）只在使用者看得到的步驟改變時改一句。CLAUDE.md 不改（除非規則改變；已超過 100k 目標）。"
  - "🔴 BUG 單：修好 → BUG-248 改 FIXED 並附 commit 與〈原因〉摘要；沒重現 → 附證據、狀態留給塔台。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）：不寫帳號、email、權杖、家目錄真實路徑。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1019 — 修 BUG-248：agy plugin 安裝後沒有結果提示

## 背景

使用者在 `v0.8.1-pre.9` 的 agy 塔台分頁，從待辦分頁按 agy plugin「安裝」，提示行直接消失，沒有「已安裝、請重開塔台」的說明，不知道裝好了沒有（BUG-248，D618）。T1015 設計是按下後留一行結果「已安裝 BAT agy plugin，請以 ⏻ 重開這個分頁…」。

## 範圍

- 查證消失原因；讓結果看得到並留到重開；成功文字說清楚要重開塔台分頁；測試、隔離實例實測、文件。

## 不做

- 自動重開 / 自動安裝；改 hooks 狀態契約或 `hooks:` 行；遠端視窗一鍵安裝；claude 提示；發版。

## 驗收

- [x] 回報區〈原因〉（附證據）
- [x] 按下後結果一定看得到，成功結果留到 ⏻ 重開；塔台分頁文字寫明要重開塔台（與是否要再下 `/control-tower`）
- [x] unit / build / 兩個 typecheck 全綠；〈相關通過案例〉；隔離實例證據
- [x] BUG-248 狀態；docs 更新

---

## 回報區

### 完成狀態

- **狀態**：DONE（驗收 4 項全部達成；unit 第一次完整執行不是全綠，見〈驗證〉與〈偏差〉）
- **branch**：`ct/T1019`
- **base_sha**：`6a9709957feee5c0fd8dc3b16824edee4abae191`
- **validated_sha**：`d3837b1ba87ffeaa9eda29157c822da4211e8d36`
- **head_sha**：`d3837b1ba87ffeaa9eda29157c822da4211e8d36`（= validated_sha）
- **session_id**：82a34b45-c749-4cc1-9430-0619558d9d5b
- **落點檢查**：PASS — C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"` `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/`；C-3 `affects_files` 皆存在或上層存在；C-2 無 `branch` 欄位。`CT_HOME` = 主 checkout、`CT_WORKTREE_BRANCH` = `ct/T1019`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`。

### 原因

證據：使用者安裝版 BAT（`v0.8.1-pre.9`）當天的 debug log（唯讀查看，只摘代號與時間，不抄路徑與內容）與程式碼。

| 時間（UTC） | 事件 |
|---|---|
| 00:30:23 | BAT 升級後接回 PTY holder；agy 塔台分頁還原為 tower contract=2，hooks `none:not-launched-by-bat` |
| 00:30:37 | 使用者 ⏻ 重開 agy 塔台分頁（`launch prompt added (tower)`）→ hooks `none:agy-plugin-missing`；00:30:38 起 agy 回合進行中（CT 開工） |
| 00:30:50 | `[agy-plugin] install result=ok exit=0 ms=150 plugin=1.0.0`（真實家目錄的 `plugin.json` 時間也是這一秒） |
| 00:30:50–00:35:19 | **沒有任何 `[hooks]` 狀態變化**；00:33:13 CT 的 `--set-role` 仍印 `hooks=none (agy-plugin-missing)`（等 2 s 無回報）；agy 回合 00:34:39 結束 |
| 00:35:19 | 使用者再 ⏻ → 00:35:22 plugin 第一次回報，`status=ok:plugin:1::antigravity` |

逐項查證：

1. ① 安裝後 hooks 狀態被重算 → **這次不成立**：main 每次狀態改變都會記 `[hooks] terminal=… status=…`（`PtyManager.refreshHooksStatus`），安裝後到 ⏻ 前 4.5 分鐘沒有任何一筆，`--set-role` 也還是 `agy-plugin-missing`。執行中的 agy session 沒有載入新裝的 plugin（回合進行中、每次呼叫模型都會跑的 `PreInvocation` 也沒有回報），plugin 回報只在 ⏻ 後的新 agy 出現。不過程式本身確實有這條路：`InboxHooksHint` 第一行 `if (!hint || !status) return null` 在結果之前，hooks 狀態一旦沒有提示（狀態離開 store、變 `ok`），整行連結果一起消失。
2. ② 元件重新掛載讓 `install` state 遺失 → **成立，且在隔離實例重現**：結果只存在 `InboxHooksHint` 的 `useState`。提示行不掛載的情況：待辦分頁顯示「讀取中」或閘門（P-1 / P-2 / P-3）、切到沒有已宣告塔台的工作區（隔離實例以「切到另一個工作區再切回來」重現）、待辦放在主區時切到別的頁籤（`WorkspaceView` 只畫目前的頁籤）。重新掛載後結果不見、「安裝」又出現（截圖 `e2e-results/t1019-before/3-after-remount.png`）。右側欄的面板是保留掛載的（`mountedRightPanels`），單純在右側欄切頁不會觸發。
3. ③ `agyPluginInstallAction` 在安裝後變 null → 程式上同屬第 1 點的條件（結果顯示條件是 `action && resultLine`，`action` 依 hooks 狀態），這次 main 狀態沒變，所以不是這次的觸發點；修正一併拿掉這個依賴。
4. ④ 其他：renderer 沒有任何關於提示行的日誌，無法從使用者的 log 斷定當下是哪一種卸載（log 只看得到使用者在 00:30:32 切過工作區、安裝期間 CT 開工在寫 `_ct-workorders/`）。修正後 renderer 會記 `[agy-plugin] install result kept|cleared …`，再發生時可直接判讀。

結論：結果的生命週期綁在元件 state 與「hooks 狀態仍有提示」上，任何卸載或狀態變化都讓它無聲消失；使用者情境符合「提示行在安裝後被卸載 / 重畫，結果遺失」。成功文字也只寫「重開這個分頁」，沒說明是塔台分頁、要不要再下 `/control-tower`。

### 結果摘要

1. **結果改存 store**：新增 `src/stores/agy-plugin-install-store.ts`（每個分頁一筆，只在記憶體、不持久化）。清掉的時機只有三個：`exit`（該分頁 `pty:exit`）、`hooks-status`（安裝結束後 main 再送一次該分頁的 `terminal:hooks-status`：已宣告塔台 ⏻ 重開 / Terminal Server recovery 時 `PtyManager.restart` 重新宣告塔台會再送；plugin 第一次回報也會送）、`dismissed`（使用者按結果行的 ✕，或再按一次按鈕換成新結果）。安裝執行中收到事件不清（新 PTY 若在 plugin 裝好前啟動，仍需 ⏻）。日誌只記分頁 id 前 8 碼與代號，不記 agy 輸出與 detail。
2. **提示行**（`InboxHooksHint.tsx`）：只要分頁有結果就畫（hooks 狀態沒有提示時只畫結果與 ✕，`data-inbox-hooks="agy-plugin-install"`）；結果不再依 `action`；已安裝時圖示 `🪝✕` → `🪝`（只是顯示，hooks 狀態與契約沒變）；結果行右側加 ✕（`aria-label` = `common.close`）。claude 的提示（文字、連結、無按鈕、不換行）不變。
3. **成功文字講清楚下一步**（`agyPluginInstallDoneVariant` / `agyPluginInstallMessage(result, variant)`，`src/lib/agy-plugin-install.ts`）：
   - 不是已宣告塔台 → `done`（T1015 原文：⏻ 重開這個分頁或開新 agy 分頁）
   - 已宣告塔台且 ⏻ 會帶 `-i /control-tower`（`launchRole: 'tower'`、生效的 `antigravity-cli` 自訂參數沒有選對話的旗標，直接沿用 `towerLaunchPrompt`）→ `doneTowerAuto`：「已安裝 BAT agy plugin。請以 ⏻ 重開這個塔台分頁才會生效；重開後會自動再執行 /control-tower。」
   - 其他已宣告塔台 → `doneTowerManual`：「…重開後請在分頁裡自己再下一次 /control-tower。」
   - 三語系都加（en / zh-TW / zh-CN）。
4. **不變**：安裝 IPC `agy-plugin:install` 的參數 / 回傳、不進 `HELPER_CHANNEL_ROLES`、拒 helper、不 proxied、`execFile` 陣列參數 / 60 s / 同時一個（`electron/agy-plugin-install.ts` 沒改）；不自動重開、不自動安裝、不寫 PTY；遠端視窗沒有按鈕；`hooksStatus` 形狀、代號、`hooks:` 行文法沒改。
5. **文件**：`docs/agent-guide/antigravity-cli.md`〈一鍵安裝（T1015）〉補「結果的顯示規則（T1019 / BUG-248）」（store、清除時機、文字分支、實測）；README「BAT agy plugin」（標題不變）一鍵安裝那一點改一句：重開的是塔台分頁、是否自動再執行 `/control-tower`、結果留到重開或按 ✕。CLAUDE.md 不改。

### 變更檔案（產品 commit `d3837b1b`）

- 新增：`src/stores/agy-plugin-install-store.ts`、`src/components/__tests__/agy-plugin-install-result-t1019.test.tsx`
- 修改：`src/components/inbox/InboxHooksHint.tsx`、`src/lib/agy-plugin-install.ts`、`src/locales/{en,zh-TW,zh-CN}.json`、`src/components/__tests__/agy-plugin-install-button.test.tsx`（`afterEach` 多重設新 store）、`electron/__tests__/agy-plugin-install.test.ts`（三語系鍵多兩個）、`docs/agent-guide/antigravity-cli.md`、`README.md`
- 全部 LF；`git diff --check` 無空白問題。

### 驗證

| 項目 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run test:unit`（head `d3837b1b`）第 1 次完整執行 | **未全綠**：Test Files 1 failed / 561 passed / 3 skipped；Tests 2 failed / 10019 passed / 42 skipped。失敗都在 `electron/remote/__tests__/headless-blocked-state-e2e.test.ts`（`headless harness: invoke terminal:wait timed out after 5000ms`，第 2 項是同一檔接著失敗） |
| 同檔單獨重跑 3 次 | 8/8、8/8、8/8 |
| 第 2 次完整執行 | 同一檔另 1 項逾時（`T0600: SessionStart inside the PTY …`）＋ 3 個已知的 `ERR_STREAM_PUSH_AFTER_EOF` unhandled error |
| 第 3 次完整執行 | **全綠**：Test Files 562 passed / 3 skipped（565）；Tests 10021 passed / 42 skipped（10063）；0 errors |
| `npm run typecheck`（head） | 0 |
| `npm run typecheck:electron`（head） | 0 |
| `npx vite build`（head） | exit 0 |
| 新增測試 `agy-plugin-install-result-t1019.test.tsx` | 15 項：文字分支（非塔台 / 塔台自動 / 塔台手動，5 種選對話旗標）、三語系字串；重新掛載後結果還在且沒有「安裝」；hooks 狀態離開 store 後整行仍在；切換塔台再切回各自保留；⏻（main 再送狀態）後清掉、狀態變 `ok` 後整行消失；`pty:exit` 清掉；✕ 關掉；安裝中收到事件不清；失敗原因在重新掛載後仍在、按鈕可再按；日誌只有代號 |
| 修正前對照 | 把元件換回 base 版本跑新測試：兩個 🔴 重現項（重新掛載、狀態離開 store）與其他依新行為的 5 項失敗（7 failed）；換回修正版後 15/15 |

**隔離實例**（Windows、worktree 的 source build `dist-electron`、Playwright 腳本在 scratchpad，不進 repo）：

- 隔離：`--runtime=e2e-t1019-<時間戳>`；`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 指到 scratchpad 的測試家目錄（userData 也在其下）；`AGY_CLI_DISABLE_AUTO_UPDATE=true`；拿掉 `ORIGINAL_PATH`、`CT_*`、`CLAUDE*`；PATH 最前面放假的 `agy.cmd`（印 argv、以 `bat-terminal.mjs --set-role tower --bat-contract 2 --agent antigravity` 宣告塔台後停住，不跑模型）。「安裝」只認 `agy.exe`，所以按下時跑的是真的 agy，只裝進測試家目錄。工作區有 `_tower-state.md`（`bat_contract: 2`）。
- 修正前（元件換回 base 版本重建）：以「以塔台開啟 Antigravity」開塔台分頁 → 待辦提示行「安裝」→ 按下 → 結果行出現 → 切到另一個工作區再切回 → **結果行不見、「安裝」又出現**（`e2e-results/t1019-before/3-after-remount.png`，結果數 0）。
- 修正後：同樣流程 → 結果「已安裝 BAT agy plugin。請以 ⏻ 重開這個塔台分頁才會生效；重開後會自動再執行 /control-tower。」（`e2e-results/t1019/2-installed.png`）→ 切工作區再切回結果仍在、沒有「安裝」（`3-after-remount.png`）→ ⏻ 重開塔台分頁 → 結果清掉、因假 agy 不回報所以提示行與「安裝」回來（`4-after-restart.png`）。debug log：`[agy-plugin] install result=ok exit=0 ms=131 plugin=1.0.0` → `[RENDERER] [agy-plugin] install result kept terminal=<8 碼> result=ok` → ⏻ 後 `[hooks] … status=none:agy-plugin-missing` → `[RENDERER] [agy-plugin] install result cleared terminal=<8 碼> cause=hooks-status`；不含 agy 輸出。
- 測試家目錄出現 `.gemini/config/plugins/bat-agy/plugin.json`；真實家目錄的 `plugin.json` 修改時間仍是使用者自己安裝的 08:30:50（+0800），沒被動到。截圖在 git 忽略的 `e2e-results/`（含本機路徑，不 commit）。
- 清理：兩次 Terminal Server 都已結束（`alive after teardown: false`）、runtime userData 已刪、測試家目錄（scratchpad `t1019-live/run`）已刪。

### 相關通過案例

| 案例 | 判定 |
|---|---|
| T1015 一鍵安裝（`agy-plugin-install-button.test.tsx` 10 項、`agy-plugin-install.test.ts` 17 項） | 綠。按鈕條件、按下才安裝、執行中停用、非塔台成功文字（T1015 原文）、失敗原因 / exit code、遠端視窗無按鈕、claude 提示不變都沒改；只在 `afterEach` 多重設 store、三語系鍵清單多兩個 |
| T0910 hooks 狀態 / 提示（`claude-hooks-status.test.ts`、`hooks-status-hint.test.tsx`） | 綠；`hooksStatus` 形狀、代號、`hooksStatusLine`、`hooksStatusHint` 沒改 |
| T0988 agy plugin 回報、`hooks:` 行（`agy-tab-p2.test.ts`、`bat-agy-plugin.test.mjs`） | 綠；plugin 與 `BAT_AGY_HOOK_SET` 沒動 |
| T0986 找不到 agy 的提示（`agy-install-hint.test.ts`） | 綠；只重用 `agyInstallCommand` |
| T0993 / T0944 塔台啟動參數（`agy-tower-entry-t0993.test.tsx`、`tower-launch-prompt.test.ts`） | 綠；只呼叫 `towerLaunchPrompt` 判斷，沒改它 |
| 以上 10 檔另外單獨跑 | 10 files / 165 tests passed |

### 偏差 / 遭遇問題

- unit 第一次完整執行不是全綠（工單要求第一次全綠）：失敗在 `headless-blocked-state-e2e.test.ts` 的 5 s harness 逾時，本單沒有碰這個檔與它測的程式（`electron/terminal-blocked-state.ts`、helper 腳本），單獨重跑 3 次全過，第 3 次完整執行全綠。當時本機有約 50 個 node 程序（其他 session 同時在跑），判斷是負載造成的偶發逾時。若塔台要求嚴格的「第一次全綠」，可在負載低時重跑一次 `npm run test:unit`。
- 修正前對照的第一次重跑因為 `NODE_PATH` 給了 POSIX 路徑而沒跑起來（R-G005），改成 `C:/` 形式後重跑成功；產品檔每次都換回修正版並重建，`git status` 乾淨。
- 塔台補充：〈驗證前〉〈產品 commit 前〉〈寫回報前〉三個時點檢查都沒有新段落。

### 後續建議

- 「新 PTY」目前靠「安裝後 main 再送一次 hooks 狀態」判斷（T0910 文件寫明 ⏻ / recovery 會再送）。若之後要更直接的訊號，可在 `src/lib/pty-replay.ts` 的 `requestPtySizeSync` 兩個呼叫點加一個「新 PTY 已 spawn」的訂閱（本單 `affects_files` 不含該檔，沒做）。
- 下次預覽版更版重點可寫「agy plugin 一鍵安裝後，結果會留在待辦提示行直到重開，並說明要重開塔台分頁」。

### 互動紀錄

- 無（yolo；沒有向塔台提問）。

