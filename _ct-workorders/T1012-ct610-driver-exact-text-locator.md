---
schema_version: 1
schema_kind: workorder
id: T1012
title: "驗收驅動 `ct610-driver.ts` 的 `locatorFor` 加 `exact` 文字比對：巢狀選單不再命中父項目（T1004〈後續建議〉1）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T06:56:25+08:00"
started_at: "2026-11-30T06:57:38+08:00"
updated_at: "2026-11-30T07:02:55+08:00"
completed_at: "2026-11-30T07:02:55+08:00"
session_ids:
  - "7e915d5f-0f99-4ca2-952b-eab549dea77a"
depends_on: []
related:
  - "T1004 回報區第 85 行（原因分析）、〈後續建議〉1；BUG-243（NOT_A_DEFECT，D584）；T1002 / T1011（驅動的用法、隔離實例做法、`CT610_EXTRA_ENV` / `CT610_RUNTIME_ID`、從 Git Bash 啟動前 `unset ORIGINAL_PATH`）；D604"
affects_files:
  - e2e/manual/ct610-driver.ts
  - e2e/manual/ct610-ctl.mjs
  - _ct-workorders/T1012-ct610-driver-exact-text-locator.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不隔離：直接在主 checkout 的 `main` 上做，只 commit 本單 `affects_files`（`git add <明確路徑>`）；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。"
  - "🔴 修法（D604）：`locatorFor` 收新的選用參數 `exact`（op 欄位 `exact: true`）。`exact` 為真且有 `hasText` 時，只命中「元素自己的整段文字（去頭尾空白）等於 `hasText`」的元素（例：以頭尾錨定、允許前後空白的正則傳給 `filter({ hasText })`，`hasText` 先跳脫正則字元；或等效寫法）。父項目「終端 ▸」的文字含整個子選單，所以不再相符。🔴 沒帶 `exact` 時行為逐字不變（既有驗收腳本照舊）；所有呼叫 `locatorFor` 的 op（`driver.ts` 第 165–240 行一帶）都把 `op.exact` 傳進去。`ct610-ctl.mjs` 若有用法說明 / 參數轉送，一併補 `exact`。"
  - "🔴 驗證：① `ct610-driver.ts` 能被執行它的方式（`tsx` 等，照 T1002 / T1011 的啟動指令）載入、無語法錯誤；② 隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime）實測：開「+」選單 → 「終端 ▸」→ 以 `.thumbnail-add-menu-item` + `hasText: 'Git Bash'` 點擊，修正前（不帶 `exact`）重現 T1004 的行為（命中父項目、開全域 shell），帶 `exact: true` 開的是 Git Bash 分頁（看分頁標題或 shell）。主 checkout 的 node_modules 不完整，需要時先 `npm ci`、`npx vite build`。實測做不到時寫明原因，改以等效的 DOM 結構（父項目內含子選單）證明 `exact` 的命中結果，回報 PARTIAL 由塔台裁示。"
  - "🔴 不做：改產品程式（`src/`、`electron/`）、改選單 DOM / class、改其他 e2e spec、發版。e2e/manual 不在 vitest 收集範圍，本單不必新增 vitest 測試；`npm run typecheck` / `typecheck:electron` 不涵蓋 e2e/manual，不必跑。"
  - "🔴 公開 repo（D176）：不寫帳號、email、權杖、家目錄真實路徑（寫 `<使用者資料夾>`）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1012 — 驗收驅動 `locatorFor` 加 `exact` 文字比對

## 背景

T1004 查明 BUG-243（「終端 ▸ Git Bash」開成 pwsh）是驗收驅動的定位問題：`locatorFor`（`e2e/manual/ct610-driver.ts:132-135`）以 `filter({ hasText })` 加 `.first()` 定位，父項目 `.thumbnail-add-menu-item.has-submenu` 把子選單放在自己的 DOM 裡，文字也含「Git Bash」，所以先命中父項目。使用者要求修正（第一百四十三 session）。

## 範圍

- `locatorFor` 與所有呼叫它的 op 支援選用的 `exact`；`ct610-ctl.mjs` 的說明 / 轉送同步。
- 隔離實例實測修正前後對照。

## 不做

- 產品程式、選單 DOM、其他 spec、發版。

## 驗收

- [x] 不帶 `exact` 行為不變；帶 `exact: true` 只比對整段文字
- [x] 所有使用 `locatorFor` 的 op 都轉送 `exact`；ctl 說明同步
- [x] 隔離實例實測：不帶 `exact` 命中父項目、帶 `exact` 開 Git Bash 分頁（證據）
- [x] commit 只含 `affects_files`

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-11-30T07:02:55+08:00
- **session_id**：7e915d5f-0f99-4ca2-952b-eab549dea77a
- **產品 commit**：`eb54968c` test(e2e/manual): ct610-driver locatorFor exact text match (T1012)

### 結論

- `locatorFor`（`e2e/manual/ct610-driver.ts`）多一個選用參數 `exact`（op 欄位 `"exact": true`）。帶 `exact` 且有 `hasText` 時，只命中「自己的文字」等於 `hasText`（去頭尾空白）的元素，父項目「終端 ▸」不再命中。
- 沒帶 `exact`：程式路徑與修改前相同（`loc.filter({ hasText })` → `nth` / `first()`），既有驗收腳本照舊。
- 隔離實例實測：不帶 `exact` 命中父項目、開出 `pwsh.exe`（重現 T1004）；帶 `exact: true` 開出 `bash.exe --login -i`（Git Bash）。

### 修法說明（與工單建議寫法的差異）

- 工單建議「以頭尾錨定的正則傳給 `filter({ hasText })`」，或等效寫法。只用整段文字的錨定正則**不夠**：子選單項目的 DOM 是 `<span class="thumbnail-add-menu-icon">⌘</span>Git Bash`（`src/components/ThumbnailBar.tsx:271-272`），整段文字是「⌘Git Bash」，用「Git Bash」比對不會相等，點擊會逾時。
- 實際寫法是兩者取聯集（`or`），兩者都是 Playwright locator，自動等待照舊：
  1. **整段文字**：`filter({ hasText: /^\s*<跳脫後的 hasText>\s*$/ })`。`hasText` 先經 `escapeRegExp` 跳脫，適用於文字都在子元素內的按鈕這類元素。
  2. **元素自己的文字節點**：`loc.and(locator(':text-is("<hasText>")'))`。Playwright 的 `:text-is()` 會正規化空白後，比對元素自己的文字節點（`immediate`），子元素裡的文字（例如 `⌘` 圖示 span、子選單）不算。查證位置：`node_modules/playwright-core` 1.59.1 的 `lib/generated/injectedScriptSource.js`，`text-is` 引擎與 `elementText().immediate`。
- 父項目的整段文字是「⌘終端◂⌘PowerShell 7 (pwsh)…⌘Git Bash」，自己的文字節點是「終端」，所以兩個條件都不符合。
- `:text-is` 是「自己的文字」，所以 `exact` + `終端` 會命中父項目本身（下表情境 C）。這是預期行為。
- `ct610-driver.ts` 共 6 個 op 呼叫 `locatorFor`，都改成傳入 `op.exact`：`click`、`hover`、`fill`、`check`、`wheel`、`waitFor`。`count`、`text`、`attrs` 沒有用 `locatorFor`，維持原樣。
- `ct610-ctl.mjs` 本身不轉送個別參數，op JSON 原樣送出。本單只在檔頭說明補了 `exact` 的用法與範例。

### 實測（隔離實例）

- 交付版：從 GitHub Release `v0.8.1-pre.8` 下載 `BetterAgentTerminal-0.8.1-pre.8-win.zip`，下載後核對 SHA-256 `d9b1c97d…0e56ba5`，與 Release digest 相符；`resources/package.json` = `0.8.1-pre.8`。解壓到本 session 的 scratchpad，`BAT_E2E_EXECUTABLE` 指向該處。
- 啟動方式：驅動由 Git Bash 啟動，先 `unset ORIGINAL_PATH`。`CT610_NAME=t1012`，runtime `e2e-t1012-1795993261162`，userData `BetterAgentTerminal-runtime-e2e-t1012-…`，不是預設 runtime。`CT610_CONFIG_DIR` 用 scratchpad 內的空目錄。啟動後的 app env check：沒有 `CLAUDECODE` / `CLAUDE_CODE_*`，也沒有 `CT_*`。
- 工作區建立方式：以 `evalMain` 把主行程的 `dialog.showOpenDialog` 換成回傳 scratchpad 內的 `ws1` 資料夾，再點「+ 新增工作區」。全域 shell 是預設的 PowerShell。
- 每個情境的步驟：`click .thumbnail-add-btn` → `hover .thumbnail-add-menu-item.has-submenu` → `waitFor .thumbnail-add-submenu` → 執行該情境的 click op。實際 shell 的判定方式：
  1. 從主行程日誌 `server spawned PTY <id> (pid N)` 取得 pid。
  2. 以 `Win32_Process` 查該 pid 的程序名稱。
  3. 對照縮圖預覽：PS 提示列或 bash 的 `UCRT64` 提示列。
- 點擊前的 DOM：文字含「Git Bash」的 `.thumbnail-add-menu-item` 有 2 個，依 DOM 順序：
  1. `thumbnail-add-menu-item has-submenu`（不在 submenu 內），文字「⌘終端◂⌘PowerShell 7 (pwsh)⌘Windows PowerShell⌘Command Prompt (cmd)⌘Git Bash」。
  2. `thumbnail-add-menu-item`（parent 是 `.thumbnail-add-submenu`），文字「⌘Git Bash」。

| 情境 | click op | 新 PTY pid | 程序（Win32_Process） | 縮圖預覽 | 判定 |
|---|---|---|---|---|---|
| A 修正前寫法 | `{"selector":".thumbnail-add-menu-item","hasText":"Git Bash"}` | 37380 | `pwsh.exe` | `PS C:\…` | 命中父項目 → 開全域 shell，重現 T1004 |
| B `exact` | `{…,"hasText":"Git Bash","exact":true}` | 7556 | `bash.exe`（`--login -i`） | `…@… UCRT64 /tmp/…` | ✅ 開的是 Git Bash |
| C `exact` 父項目標籤 | `{…,"hasText":"終端","exact":true}` | 32244 | `pwsh.exe` | `PS C:\…` | ✅ 命中父項目本身（預設 shell） |

- 收尾：以 `quit` op 結束。driver 日誌記錄：Terminal Server pid 37244 已結束（`alive after teardown: false`）、`runtime userData removed: true`、`driver exit 0`。之後查 `Win32_Process`：4 個 shell pid、server pid、解壓目錄下的程序都不存在。
- 證據放在 scratchpad（暫存，重開機可能清除）：`<使用者資料夾>\AppData\Local\Temp\claude\<…>\scratchpad\t1012\`。
  - 截圖：`shots/A-no-exact-before-click.png`、`B-exact-before-click.png`、`C-exact-parent-before-click.png` 與對應的 `*-after.png`。
  - 日誌：`driver.log`、`driver.stdout`。
  - 情境腳本：`scenario.sh`、`ctl.sh`。
- 沒有碰使用者正在用的安裝版 BAT 與它的 userData。

### 修改檔案

- `e2e/manual/ct610-driver.ts`：
  - 新增 `escapeRegExp`。
  - `locatorFor` 加 `exact` 參數，並補上說明註解。
  - 6 個 op 都傳入 `op.exact`。
- `e2e/manual/ct610-ctl.mjs`：檔頭說明補上 `exact`（不改程式）。
- `_ct-workorders/T1012-ct610-driver-exact-text-locator.md`：本工單。

### 驗證

| 關卡 | 結果 |
|---|---|
| ① 驅動能載入 | ✅ `node node_modules/tsx/dist/cli.mjs e2e/manual/ct610-driver.ts`：不設 `BAT_E2E_EXECUTABLE` 時，tsx 能編譯並載入模組，跑到 `requireEnv` 印 `missing env BAT_E2E_EXECUTABLE` exit 2，沒有語法錯誤。之後以同一方式實際啟動成功（上表）。`node --check e2e/manual/ct610-ctl.mjs` 通過 |
| ② 隔離實例實測 | ✅ 見上表 A / B / C |
| 沒帶 `exact` 行為不變 | ✅ 程式路徑與修改前逐字相同（diff），情境 A 的結果也與 T1004 相同 |
| commit 範圍 | ✅ `eb54968c` 只含 `e2e/manual/ct610-driver.ts`、`e2e/manual/ct610-ctl.mjs`；工單另外 commit |

- 依工單規定，沒有跑 typecheck / vitest：e2e/manual 不在兩者的涵蓋範圍內。
- 主 checkout 已有 `node_modules`（含 tsx、playwright-core 1.59.1）。本單用交付版 exe，不需要 `npm ci` / `npx vite build`，所以都沒有執行。

### 落點檢查

- C-0：工單 `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 底下 → PASS
- C-3：`affects_files` 的路徑都存在 → PASS（資訊性）
- C-2：工單沒有 `branch` 欄位 → 略過
- 其他紀錄：不隔離（沒有 `CT_HOME`），直接在 `main` 上做；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`；`BAT_REMOTE_TOKEN` 已設定。結論：PASS

### 遭遇問題

- 無阻礙。唯一要說明的是上面〈修法說明〉提到的差異：子選單項目有 `⌘` 圖示 span，只用整段文字的錨定正則無法命中，所以加上 `:text-is` 比對元素自己的文字節點。

### 給塔台的後續建議

1. `e2e/manual/README.md` 的 op 表（第 129 行）仍只列 `nth`、`hasText`、`position`，可補上 `exact`。這個檔不在本單 `affects_files` 內，本單沒有改，用法已寫在 `ct610-ctl.mjs` 檔頭。
2. T1011 的 memory_overrides 曾建議子選單改用 `.thumbnail-add-submenu > .thumbnail-add-menu-item`。之後的驗收也可以直接用 `"hasText":"Git Bash","exact":true`。

### 互動紀錄

- [06:57] 開工；`CT_MODE=yolo`、`CT_INTERACTIVE=0`。沒有向塔台提問。
- [06:59] 讀 `ThumbnailBar.tsx` 發現子項目帶 `⌘` 圖示 span，只用錨定正則不會命中 → 查 Playwright `:text-is` 實作 → 決定兩者取聯集（工單允許「等效寫法」）。
- [07:00] 主 checkout 沒有 0.8.1 的打包版 → 下載 Release `v0.8.1-pre.8` win.zip，核對 SHA-256 後解壓。
- [07:01–07:02] 隔離實例跑情境 A / B / C，quit 後清理完成。
- [07:02] product commit `eb54968c`，收尾。
