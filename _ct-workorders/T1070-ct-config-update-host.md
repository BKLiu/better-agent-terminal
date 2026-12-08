---
schema_version: 1
schema_kind: workorder
id: T1070
title: "PLAN-073 W1：CT 設定寫入的主機端（逐行改寫＋重新解析驗證、值檢查、proxied `ct:update-config`、雜湊比對與原子寫入），並修 BUG-264（global 路徑跟著 CLAUDE_CONFIG_DIR）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-08T11:16:29+08:00"
started_at: "2026-12-08T11:18:59+08:00"
updated_at: "2026-12-08T11:18:59+08:00"
session_ids: []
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

- [ ] 純函式 `src/lib/ct-config-edit.ts`（規則解析、值檢查、純量寫法、逐行改寫＋驗證）與單元測試
- [ ] `ct:update-config`（global 路徑、project 路徑與 pathGuard、雜湊、原子寫入、helper 拒絕、日誌）、preload、PROXIED / path-aware 分類、main 與 headless 註冊
- [ ] BUG-264：global 讀寫跟著 `CLAUDE_CONFIG_DIR`，測試與註解更新，BUG-264 FIXED
- [ ] 不回歸清單、unit / build / 兩個 typecheck

## 塔台補充（執行中 #1）

> 2026-12-08 11:20（UTC+8）塔台補記。範圍與驗收不變。

- **CT 已確認**（CT D1106）：扁平的 project 設定檔是正式支援的格式（CT 沒有腳本解析設定檔，塔台照鍵名套用；扁平與 `control-tower:` map 都可以），〈CT 端尚待確認〉結案，設計照原案：扁平檔維持扁平、有 map 放進 map、新檔寫 map。
- **同一個檔案兩種寫法混用時**：CT 建議不要自動改結構（不把扁平鍵搬進 map，也不反向），只照本單既有規則改既有的那一行 / 加在既有 map 之後。若現有測試或實作會改結構，請改掉並在回報區註明。
- 給 W2 的備註（本單不用做）：CT 說明執行中的塔台要到下次開工或 `*rescan` 才套用，`auto-session` 要等下次 `--set-role`。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

### 互動紀錄

### 實作內容

### 驗證

### 相關通過案例

### 遭遇問題
