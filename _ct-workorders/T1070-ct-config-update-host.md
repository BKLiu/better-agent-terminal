---
schema_version: 1
schema_kind: workorder
id: T1070
title: "PLAN-073 W1：CT 設定寫入的主機端（逐行改寫＋重新解析驗證、值檢查、proxied `ct:update-config`、雜湊比對與原子寫入），並修 BUG-264（global 路徑跟著 CLAUDE_CONFIG_DIR）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-08T11:16:29+08:00"
started_at: "2026-12-08T11:18:59+08:00"
updated_at: "2026-12-08T11:34:00+08:00"
completed_at: "2026-12-08T11:34:00+08:00"
session_ids:
  - "efa3597e-7574-4071-8c3d-8bd39f618c28"
depends_on: [T1069]
related:
  - "PLAN-073；T1069 回報區〈調查結論〉1～6、〈推薦與拆單建議〉W1（本單的設計來源，必讀）；BUG-264；U-145：A（D743）、U-146：A（D744）、U-148：A（D747）、U-149：A（D748）"
  - "CLAUDE.md「指揮塔總覽（T0701，D184）」、「Claude Agent SDK / CLI」的 Claude 設定目錄（`resolveClaudeConfigDir`）、「遠端 Tower 通知」（`HELPER_CHANNEL_ROLES` 預設拒絕）、「安裝檔瘦身」；`docs/agent-guide/ct-tower-overview.md`"
affects_files:
  - src/lib/ct-config-edit.ts
  - src/lib/__tests__/ct-config-edit.test.ts
  - src/types/ct-config-sources.ts
  - src/types/electron.d.ts
  - electron/handlers/ct-config.ts
  - electron/preload.ts
  - electron/main.ts
  - electron/remote/headless-entry.ts
  - electron/remote/protocol.ts
  - electron/remote/path-aware-channels.ts
  - electron/__tests__/ct-config-update.test.ts
  - electron/__tests__/ct-config-sources.test.ts
  - electron/__tests__/claude-config-dir.test.ts
  - electron/remote/__tests__/
  - _ct-workorders/T1070-ct-config-update-host.md
  - _ct-workorders/BUG-264-ct-global-config-ignores-claude-config-dir.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1070` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-264（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。先讀 T1069 回報區。"
  - "🔴 範圍：只做主機端與純函式（W1）。畫面、i18n、CLAUDE.md / docs 的唯讀規則改寫屬 W2（另一張單），本單不做；檔頭註解中與 global 路徑相關的錯誤敘述可順手改。preload 只加 `ctConfig.update`（或專案慣例的等效命名）與型別，不接畫面。"
  - "🔴 設計（照 T1069 推薦，要偏離須在回報區寫理由）：零依賴逐行改寫單層鍵（頂層扁平鍵＋`control-tower:` map 第一層，兩處同鍵一起改 / 刪）＋寫回前以 js-yaml `CORE_SCHEMA` 重新解析、與原內容比對只有目標鍵變動，否則 `UNSAFE_EDIT`；🔴 不新增執行期依賴（不加 `yaml` 套件）。保留 BOM、CRLF / LF、檔尾換行、行尾註解、POSIX 權限。新增鍵：有 map 放 map 最後、扁平檔加頂層、空檔 / 新檔寫 `control-tower:` map，不自動加註解。移除：只刪鍵那一行、上方註解保留。值不是單行純量（block / flow / 續行 / anchor / alias）的鍵唯讀。"
  - "🔴 值檢查：規則一律從回答請求的主機讀到的已安裝 CT `tower-config.md` 原始儲存格解析（不在 BAT 寫死鍵清單），主機端是權威檢查、renderer 可共用同一個純函式；解析不出的鍵自由輸入（單行、≤ 200 字、無控制字元）；CT 沒裝時可改 / 刪檔案已有的鍵、不能新增；YAML 解析失敗的層整層拒絕寫入。以 CT 6.6.0 的 `tower-config.md` 原文做 fixture。"
  - "🔴 BUG-264：global 候選改到 `resolveClaudeConfigDir(env, homeDir)` 底下（新 `control-tower-data/config.yaml` → 舊 `control-tower-config.yaml`），env 取回答主機的 `process.env`；同步改 `claude-config-dir.test.ts` 的例外清單與程式註解。寫入目標：新路徑存在寫新路徑；只有舊路徑寫舊路徑（不遷移）；都不存在建新路徑（`mkdir -p control-tower-data`）。讀取行為（`ct:read-config-sources` 回傳形狀）除了路徑外不變。修好 → BUG-264 改 FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 channel：新增一個 proxied `ct:update-config`（參數 `{ layer, workspaceFolder?, key, op: 'set' | 'remove', value?, expectedHash }`，回傳 `{ ok: true, layer, created }` 或 `{ ok: false, code: CONFLICT | INVALID_VALUE | UNSAFE_EDIT | NOT_ALLOWED | PARSE_ERROR | IO_ERROR }`，不回檔案內容）；本機 main 與 headless 共用註冊；project 路徑由主機固定組成 `<workspaceFolder>/_ct-workorders/_tower-config.yaml`、`workspaceFolder` 列進 path-aware 分類並經 `pathGuard.isPathAllowed`，`_ct-workorders/` 不存在就拒絕；global 不吃路徑。key `^[A-Za-z0-9_-]+$` 且不是 `control-tower`。🔴 不加進 `HELPER_CHANNEL_ROLES`，handler 另在 `ctx.helper` 存在時回 `NOT_ALLOWED`；BAT MCP 不加 tool。雜湊：SHA-256 of UTF-8 字串（含 BOM），不符（含原本不存在現在存在）→ `CONFLICT`；寫入用同目錄暫存檔＋`rename`，Windows `EPERM` / `EBUSY` 短退避最多 3 次，失敗刪暫存檔、回 `IO_ERROR`，🔴 不退成就地覆寫。"
  - "🔴 日誌：`[ct-config] update layer=<project|global> key=<鍵> op=<set|remove> result=<ok|代碼>`；🔴 不記值、檔案內容、完整路徑（global 只記 new / legacy / created）。"
  - "🔴 不回歸（R-G003）：`ct:read-config-sources` 讀取、總覽現有測試（`ct-tower-overview.test.ts`、`tower-overview.test.tsx`、`ct-config-sources.test.ts`）、`path-aware-channels-coverage`、`headless-parity`、`proxied-channels-binding`、helper-capability 權限測試逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 驗證：T1069〈推薦與拆單建議〉W1 驗收全部（含本 repo `_tower-config.yaml` 與 CT 範例原文 fixture 逐鍵改值 / 移除，只有目標鍵改變、註解行數不變）；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。🔴 不寫使用者真實的 global config、project config，測試一律用暫存目錄。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1070 — PLAN-073 W1：CT 設定寫入的主機端＋BUG-264

## 背景

PLAN-073 要讓「塔台 › 指揮塔 › 總覽」的 `*config` 表能直接修改 CT 設定：project 與 global 兩層都能改值或移除該層設定（U-145：A），BAT 只寫檔、不通知執行中的塔台（U-146：A）。研究 T1069 已定出設計：逐行改寫＋重新解析驗證、從已安裝 CT 的 `tower-config.md` 解析有效值、一個 proxied `ct:update-config`、雜湊比對與原子寫入。本單只做主機端與純函式（W1），畫面與文件是 W2。

研究同時發現 BUG-264：總覽讀 global 設定固定在 `<home>/.claude`，CT ≥ 6.0.0-beta.1 已改成跟著 `CLAUDE_CONFIG_DIR`。寫入必須寫到 CT 讀的檔，所以在本單一起修（U-148：A）。

## CT 端尚待確認

塔台已通知 CT 塔台（U-150：A），請 CT 確認「扁平的 project 設定檔（本 repo 即是）是正式支援的格式」。設計是保留檔案原本的格式，不受確認結果影響；若 CT 回覆要改，塔台會在本單加〈塔台補充（執行中）〉。

## 驗收

- [x] 純函式 `src/lib/ct-config-edit.ts`（規則解析、值檢查、純量寫法、逐行改寫＋驗證）與單元測試
- [x] `ct:update-config`（global 路徑、project 路徑與 pathGuard、雜湊、原子寫入、helper 拒絕、日誌）、preload、PROXIED / path-aware 分類、main 與 headless 註冊
- [x] BUG-264：global 讀寫跟著 `CLAUDE_CONFIG_DIR`，測試與註解更新，BUG-264 FIXED
- [x] 不回歸清單、unit / build / 兩個 typecheck

## 塔台補充（執行中 #1）

> 2026-12-08 11:20（UTC+8）塔台補記。範圍與驗收不變。

- **CT 已確認**（CT D1106）：扁平的 project 設定檔是正式支援的格式（CT 沒有腳本解析設定檔，塔台照鍵名套用；扁平與 `control-tower:` map 都可以），〈CT 端尚待確認〉結案，設計照原案：扁平檔維持扁平、有 map 放進 map、新檔寫 map。
- **同一個檔案兩種寫法混用時**：CT 建議不要自動改結構（不把扁平鍵搬進 map，也不反向），只照本單既有規則改既有的那一行 / 加在既有 map 之後。若現有測試或實作會改結構，請改掉並在回報區註明。
- 給 W2 的備註（本單不用做）：CT 說明執行中的塔台要到下次開工或 `*rescan` 才套用，`auto-session` 要等下次 `--set-role`。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE（W1 範圍全部完成；畫面、i18n、CLAUDE.md / docs 屬 W2，未動）
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`、`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 前 5 個可測項目都有既有祖先（`src/lib/`、`src/types/`、`electron/handlers/` 等），PASS；C-2 工單沒有 `branch` 欄位。`CT_HOME` 已設，`CT_WORKTREE_BRANCH` = `ct/T1070`。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）
- **模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；沒有問塔台的問題
- **branch**：`ct/T1070`
- **base_sha**：`fbabce367e8c4e8b916299ce29b8f70637c469a6`
- **validated_sha**：`b3e490f1edf6cccabffffa22729d0c474b1b1778`（驗證跑在提交前的工作樹，內容與這個 commit 完全相同；驗證後沒有再改產品檔）
- **head_sha**：`b3e490f1edf6cccabffffa22729d0c474b1b1778`
- **產品 commit**：`b3e490f1` feat(ct-config): ct:update-config host side + BUG-264 global path (T1070)
- **worktree**：`git -C "$CT_WORKTREE" status --porcelain` 為空
- **session_id**：efa3597e-7574-4071-8c3d-8bd39f618c28

### 互動紀錄

- [11:18] 開工；yolo、不互動。先讀 T1069 回報區〈調查結論〉1～6、〈推薦與拆單建議〉W1。worktree `npm ci` exit 0。
- [11:20–11:26] 📥 塔台補充（執行中 #1）於〈跨 session 通知〉讀到（當下未取系統時間；範圍取自塔台 commit `f7cfed4f` 11:20:51 與本 session 下一次測試開始 11:26:08）→ CT 確認扁平檔是正式格式、混用時不改結構。核對實作：本來就只改既有那一行、新鍵放進既有 map（混用檔也是）、扁平檔加頂層、不搬移鍵；不需修改。唯一的結構相關行為見〈實作內容〉「移除後 map 變空」一點。

### 實作內容

**純函式 `src/lib/ct-config-edit.ts`**（主機與 renderer 共用，不 import electron / DOM / fs）
- `parseConfigValueRules(markdown)`：讀已安裝 CT `tower-config.md` § 可用選項 第一張表的**原始儲存格**。反引號字面值（限 `^[A-Za-z0-9][A-Za-z0-9_.-]*$`）、兩個反引號整數之間的 `-` 是範圍、`<adapter id>` 佔位、`空`；選項以 ` / ` 或 `，或` 分隔，全形括號附註去掉；任何一段看不懂 → 整個鍵 `free`。分類 `range` / `literal-range` / `toggle` / `enum` / `enum-placeholder` / `free`（給 W2 選控制項用）。adapter id 格式取 § 方法論設定鍵 › 值的驗證 的 `[a-z0-9-]+`（只接受單一字元類的形狀才轉成 RegExp）；保留字取同節「保留字」那一行的字面值＋接受 `<adapter id>` 的列的字面值（`auto` / `none` / `inherit`）。沒有寫死任何鍵。
- `checkConfigValue(rules, key, value)`：基本檢查（字串、單行、≤ 200 字、無控制字元含 U+2028/2029）後依規則判斷；範圍只收正規整數（`05`、`3.0` 拒絕，避免寫成 YAML 數字後讀回不同）；沒有規則 / 鍵不在表 / CT 沒裝 → `{ ok: true, checked: false }`（自由輸入）。
- `scalarForConfig(value)`：空字串 `""`；以 `CORE_SCHEMA` 讀回字串相同才不加引號（`on`、`true`、`14`、`D:\adapters\x`）；否則含 `\` 用單引號（`'` → `''`），其餘雙引號（JSON 跳脫）。
- `editTowerConfigText(text, { key, op, value, allowAdd })`：逐行改寫，保留 BOM、每行原本的 CRLF / LF、檔尾有無換行、縮排、行尾註解（盡量維持註解欄位）。頂層鍵＋`control-tower:` map 第一層，兩處同鍵一起改 / 刪；新鍵：有 map 放 map 最後一個條目之後（同縮排）、扁平檔在檔尾空一行加頂層、空檔或只有註解寫 `control-tower:` map；不加註解、不搬移鍵。值不是單行純量（block / flow / 續行 / anchor / alias / tag / 巢狀）→ `UNSAFE_EDIT`；寫回前用 `CORE_SCHEMA` 重新解析，與「原解析只改目標鍵」的預期結果比對（鍵順序無關），不符 → `UNSAFE_EDIT`；解析失敗 / 重複鍵 / 非 map → `PARSE_ERROR`。
- 移除後 map 變空：`control-tower:` 標頭一起刪（否則讀成 `control-tower: null`，總覽會多一列 `control-tower`）；map 內的註解保留。這是唯一與「只刪鍵那一行」不同的地方，只在本次移除讓 map 從有條目變成沒有條目時發生，不搬移任何鍵。
- `inspectTowerConfigText(text)`：給 W2 標示哪些鍵唯讀；`configContentSha256(text)`：renderer 用的 SHA-256（`crypto.subtle`），與主機 `node:crypto` 結果相同（有測試）。

**主機 `ct:update-config`（`electron/handlers/ct-config.ts` `updateCtConfig`）**
- 順序：`ctx.helper` 存在 → `NOT_ALLOWED`；請求形狀（layer / op / key `^[A-Za-z0-9_-]+$` 且非 `control-tower` / `expectedHash` 為 `null` 或 64 位 hex）→ `NOT_ALLOWED`；值基本檢查 → `INVALID_VALUE`。
- project：`workspaceFolder` 須為絕對路徑，`pathGuard.isPathAllowed` 同時檢查資料夾與組出的 `<folder>/_ct-workorders/_tower-config.yaml`；沒有 pathGuard 一律拒絕；`_ct-workorders/` 不是目錄 → `NOT_ALLOWED`，不建目錄。
- global（BUG-264）：`ctGlobalConfigPaths` = `resolveClaudeConfigDir(env, homeDir)` 底下的新路徑、舊路徑；寫入目標：新路徑存在 → 新；只有舊 → 舊（不遷移）；都沒有 → `mkdir -p control-tower-data` 建新檔。env 取回答主機的 `process.env`。
- 雜湊：重讀檔案（> 512 KiB / 非一般檔 → `IO_ERROR`），SHA-256 of UTF-8 字串（含 BOM），與 `expectedHash` 不符（含原本不存在現在存在、反之）→ `CONFLICT`。
- 規則：讀本主機預設層（與 `ct:read-config-sources` 同一個 `readDefaults`）解析；`set` 依規則檢查 → `INVALID_VALUE`；新增鍵只限表內的鍵（CT 沒裝 → 不能新增，可改 / 刪既有鍵）。
- 原子寫入：同目錄 `<file>.bat-tmp-<12 hex>`（`wx`）→ POSIX 套用原檔權限 → `rename`；`EPERM` / `EBUSY` 退避 50 / 150 / 400 ms 最多重試 3 次，其他錯誤不重試；失敗刪暫存檔、回 `IO_ERROR`，不退成就地覆寫。
- 回傳 `{ ok: true, layer, created }` 或 `{ ok: false, code, message }`；message 只有原因代碼 / 短句，不含值、內容、路徑。
- 日誌一行：`[ct-config] update layer=<project|global> key=<鍵> op=<set|remove> result=<ok|代碼>`，global 另加 ` target=<new|legacy|created>`；鍵 / 層 / op 不合法時記 `?`。不記值、內容、路徑。
- 註冊：`registerCtConfigHandlers` 多 `pathGuard`；main 傳 window-registry 的 `isPathAllowed`；headless `createHeadlessCtConfigModule({ getPathGuard })` 取 fs 模組的 `SyncedWorkspaceRoots`（未同步前一律拒絕）。
- 分類：`PROXIED_CHANNELS` 加 `ct:update-config`；`PATH_ARG_SCHEMA` `{ kind: 'object-fields', index: 0, fields: ['workspaceFolder'] }`；不加 `HELPER_CHANNEL_ROLES`、不加 BAT MCP tool；回傳沒有路徑所以不需進 `SERVER_PATH_RESULT_CHANNELS`。
- preload `ctConfig.update(request)`、`electron.d.ts` 型別；型別 `CtConfigUpdateRequest` / `CtConfigUpdateResult` / `CtConfigUpdateErrorCode` 在 `src/types/ct-config-sources.ts`。不接畫面。

**BUG-264**：`ctConfigCandidates().global` 改用 `ctGlobalConfigPaths`；檔頭與函式註解更新；`claude-config-dir.test.ts` 的斷言改成跟著 `CLAUDE_CONFIG_DIR`、例外清單刪掉 `electron/handlers/ct-config.ts`、原「ct-config 例外只限 global 兩行」改為「ct-config 不再自組 `<home>/.claude`」；`ct-config-sources.test.ts` 加 `CLAUDE_CONFIG_DIR` 讀取案例。`ct:read-config-sources` 回傳形狀不變。

**依賴**：不新增。js-yaml 原本就在 `dependencies`；main 與 server bundle 都把它 bundle 進去（`dist-electron/main.js` 無 `require('js-yaml')`，`asar-runtime-deps` 測試通過）。

**改動檔案**（皆在 `affects_files` 內）：新增 `src/lib/ct-config-edit.ts`、`src/lib/__tests__/ct-config-edit.test.ts`、`electron/__tests__/ct-config-update.test.ts`、`electron/remote/__tests__/headless-ct-config-update.test.ts`；修改 `src/types/ct-config-sources.ts`、`src/types/electron.d.ts`、`electron/handlers/ct-config.ts`、`electron/preload.ts`、`electron/main.ts`、`electron/remote/headless-entry.ts`、`electron/remote/protocol.ts`、`electron/remote/path-aware-channels.ts`、`electron/__tests__/ct-config-sources.test.ts`、`electron/__tests__/claude-config-dir.test.ts`、`electron/remote/__tests__/path-aware-channels-coverage.test.ts`。

### 驗證

| 關卡 | 結果 |
|---|---|
| worktree `npm ci` | exit 0 |
| `npm run test:unit` | **PASS**：Test Files 609 passed / 2 skipped（611）；Tests 10864 passed / 49 skipped（10913） |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| 打包產物相關（build 後）`asar-runtime-deps.test.mjs`、`no-elkjs-in-dist.test.mjs` | 35 passed |

T1069 W1 驗收對照：
- 單元測試（`ct-config-edit.test.ts`，201 項）：扁平／巢狀／空檔／只有註解／CRLF／BOM／檔尾無換行，加引號、反斜線、行尾註解（欄位保留），新增（map / 扁平 / 空 map / 新檔）、移除（保留上方註解、兩處同鍵、map 清空）、兩處重複改值；block / folded / flow list / flow map / anchor / alias / 續行 / 巢狀 / 多行引號 → `UNSAFE_EDIT`；無效 YAML / 重複鍵 / 非 map → `PARSE_ERROR`。
- 原文 fixture 逐鍵：CT 6.6.0 `tower-config.md` 原文（標題、§ 可用選項、§ 方法論設定鍵至〈檢視與寫入〉前、§ 持久化檔案格式，逐行收在測試檔）的範例 YAML，與本 repo `_ct-workorders/_tower-config.yaml`（測試時唯讀讀取）：每個鍵改值、每個鍵移除，都驗證「只有目標鍵改變、其他鍵值相同、註解行數不變、變動的行只有該鍵那一行」；並把表內缺的鍵逐一新增；CRLF＋BOM 複本結果與 LF 版本一致。
- 規則分類與 T1069 實驗結果完全一致（38 鍵：範圍 9、字面值＋範圍 1、開關 9、列舉 10、列舉＋佔位 6、自由輸入 3）；`INVALID_VALUE` 每個分類都有案例。
- handler（`ct-config-update.test.ts`，暫存 home / 工作區）：global 新路徑、只有舊路徑（寫舊檔、不建新目錄）、都沒有（建立）、`CLAUDE_CONFIG_DIR`（不碰 `<home>/.claude`）；`CONFLICT`（舊雜湊、null 但存在、有雜湊但已刪）；`NOT_ALLOWED`（三種 helper 角色、沙盒外、`..`、相對路徑、沒有 pathGuard、沒有 `_ct-workorders/`、不合法請求 7 種）；BOM / CRLF 經 handler 保留；rename `EPERM`→`EBUSY`→成功、一直 `EPERM`（4 次後 `IO_ERROR`、原檔不變、無暫存檔殘留）、`EACCES` 不重試；日誌格式與「不含值 / 路徑」。POSIX 權限保留案例在 Windows 跳過（`runIf`）。
- headless（`headless-ct-config-update.test.ts`，真 wss）：同步 roots 前 `NOT_ALLOWED`、同步後寫入、工作區外 `NOT_ALLOWED`。
- `path-aware-channels-coverage`、`headless-parity`、`proxied-channels-binding` 通過。
- 測試一律用暫存目錄；沒有寫使用者真實的 global / project config（headless 測試只讀伺服器 home 的 `tower-config.md` 規則、不寫 global）。

### 相關通過案例

本專案沒有客戶驗收案例表（`customer_acceptance_gate` 未開），以工單列的不回歸清單逐一核對：

| 案例 | 判定 |
|---|---|
| `ct:read-config-sources` 讀取 | 回傳形狀不變；只有 global 候選改到 `CLAUDE_CONFIG_DIR` 底下（未設時路徑與原本相同）。`ct-config-sources.test.ts` 原有案例全過 |
| `ct-tower-overview.test.ts`、`tower-overview.test.tsx` | 未改動、全過 |
| `path-aware-channels-coverage`、`headless-parity`、`proxied-channels-binding` | 新 channel 已分類 / 註冊，全過 |
| helper-capability 權限（`helper-capability.test.ts`、`headless-helper-*`） | `HELPER_CHANNEL_ROLES` 未改，全過；新 handler 另拒 `ctx.helper` |
| `claude-config-dir.test.ts` source guard | 依 BUG-264 改斷言，其餘守門不變、全過 |

### 遭遇問題

- 無阻斷問題。
- 偏離 / 補充設計（理由）：
  - 移除最後一個 map 條目時一併刪 `control-tower:` 標頭（見〈實作內容〉），避免讀成 `control-tower: null`；不搬移鍵，符合〈塔台補充（執行中 #1）〉。
  - 保留字除了接受 `<adapter id>` 的列，也讀 § 值的驗證 的「保留字」行：只靠同表字面值時，若 CT 只列 `methodology_delivery` 一列會讓 `inherit` 被當成合法 adapter id。
  - 範圍只收正規整數（拒絕 `05`）：`05` 寫入後 YAML 讀成 5，與輸入不同。
  - `key: `（空值）且下一行沒有更深縮排的鍵視為可改的單行空值。
- 給 W2 的備註：`parseConfigValueRules` 的 `kind`、`inspectTowerConfigText` 的 `editable`、`configContentSha256` 可直接用；`message` 是原因代碼（例 `not-valid`、`bad-adapter-id`、`path not allowed`），畫面文字請用 `code` 對應 i18n。
- 已知限制（給 W2 寫 docs）：雜湊比對到 rename 之間仍有極短競爭窗；塔台分頁以 `customEnv` 另設 `CLAUDE_CONFIG_DIR` 時主機 env 不同，BAT 無從得知。
