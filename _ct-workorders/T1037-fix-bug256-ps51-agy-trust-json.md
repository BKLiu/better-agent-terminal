---
schema_version: 1
schema_kind: workorder
id: T1037
title: "修 BUG-256：Windows PowerShell 5.1 分頁的 agy 派工信任 JSON 雙引號被拆掉"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T17:16:39+08:00"
started_at: "2026-11-30T17:18:39+08:00"
updated_at: "2026-11-30T17:31:06+08:00"
completed_at: "2026-11-30T17:31:06+08:00"
session_ids:
  - "c1fc190a-f56b-492c-a69a-406e27b5f9df"
depends_on: []
related:
  - "BUG-256；T1035 G-2（`ct651-accept/results-651/G-2.md`）；T0992 / H-6（`buildAgyPromptCommand`，`src/lib/agy-dispatch-command.ts`）；`quoteArgForShell`（`src/utils/shell-quote.ts`）；`resolveDispatchShell`（BUG-149 / BUG-151）；T1003 / T1007（面板派工共用 builder）；U-123：B（D662）"
affects_files:
  - src/lib/agy-dispatch-command.ts
  - src/utils/shell-quote.ts
  - electron/terminal-command-handlers.ts
  - src/utils/control-tower-launch.ts
  - src/lib/ct-dispatch-prompt.ts
  - src/lib/__tests__/
  - src/utils/__tests__/
  - electron/__tests__/
  - docs/agent-guide/antigravity-cli.md
  - _ct-workorders/T1037-fix-bug256-ps51-agy-trust-json.md
  - _ct-workorders/BUG-256-ps51-agy-dispatch-trust-json-split.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1037` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-256（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1036 / T1038 / T1039 同時在跑；T1039 會動 `electron/terminal-command-handlers.ts` 的面板派工，本單不改該檔。"
  - "🔴 先查證（回報區〈原因〉）：BAT 給 PowerShell 5.1 分頁組的 agy 命令字串（實際寫進 PTY 的內容）、5.1 把 `'{\"trustedWorkspaces\":[...]}'` 傳給原生 `agy.exe` 時的 argv（5.1 不會替內層雙引號加跳脫；pwsh 7.3+ 的 `PSNativeCommandArgumentPassing` 會），與 pwsh 7 對照。shell family 是怎麼判斷的（`resolveDispatchShell` / `quoteArgForShell` 是否區分 5.1 與 7）。"
  - "🔴 修法（擇一並說明理由）：(a) 5.1 family 時內層雙引號加 `\\\\\"` 跳脫（Windows 原生參數規則）；(b) 改用 agy `--settings <檔案路徑>`（agy 支援 inline 或檔案路徑），檔案放 BAT 的 dataDir、內容只有信任清單、🔴 不含權杖；(c) 其他。🔴 不變：H-6 的語意（信任只放命令列 / 只信任該次落點 cwd）、自訂參數已有 `--settings` 就不加、pwsh 7 / cmd / Git Bash 的命令逐字不變（既有測試期望值不改）；helper 派工與面板派工都經同一個 builder。"
  - "🔴 驗證：單元測試（5.1 family 的命令字串、pwsh 7 / cmd / bash 不變）；能在本機以真的 `powershell.exe`（5.1）執行一次 echo argv 的小程式，證明 JSON 完整到達（不用真 agy 也可：寫一個 node 腳本印 `process.argv`）；可行時隔離實例（`shell: \"powershell\"`、假 agy 印 argv）派一次 agy Worker。worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。🔴 不碰使用者的安裝版 BAT / userData / 真實 agy 設定。"
  - "🔴 不回歸（R-G003）：T0992 / T1003 / T1007 / T0946（MSYS 前綴）/ BUG-151 相關測試逐一核對，回報區列〈相關通過案例〉。BUG-256 修好 → FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005，含反斜線的內容寫完以 bytes 讀回驗證）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1037 — 修 BUG-256：PS 5.1 的 agy 派工信任 JSON

## 背景

聯合測試 T1035 G-2：分頁 shell 是 Windows PowerShell 5.1 時，agy 派工的 `--settings` 信任 JSON 雙引號被拆，agy 立即結束、派工 exit 8。使用者 U-123：B（D662）。

## 驗收

- [x] 〈原因〉（5.1 實際 argv 與 pwsh 7 對照）
- [x] 5.1 分頁 JSON 完整到達；pwsh 7 / cmd / bash 命令不變
- [x] 測試、unit / build / 兩個 typecheck；〈相關通過案例〉；BUG-256 狀態

## 塔台補充（執行中 #1）

> 2026-11-30T17:22:06+08:00。Q-1 塔台答 **A**（D664，BAT 通道答覆同內容）。`affects_files` 加 `electron/terminal-command-handlers.ts`、`src/utils/control-tower-launch.ts`、`src/lib/ct-dispatch-prompt.ts`；本段取代 memory_overrides 第 1 點「本單不改 `terminal-command-handlers.ts`」。

- builder 多一個選用欄位（例 `windowsPowerShell: true`），呼叫端只加欄位傳遞；判斷來源一律是 `resolveDispatchShell` 已解析出的 shell（🔴 不在 consumer 另行推導，BUG-151 / T0598），以執行檔名區分 Windows PowerShell 5.1（`powershell.exe`）與 pwsh 7。不帶欄位 = 行為逐字不變。
- `terminal-command-handlers.ts` 只改傳遞欄位的那幾行；T1039 同時在改該檔的面板派工段落，🔴 不重排、不格式化其他段落，衝突留給合併工單處理。
- 5.1 的跳脫採你實測可行的寫法（內層 `\"`＋空白寫成 ` `），寫進 docs 並附 5.1 / pwsh 7 實測證據；含反斜線的內容寫完以 bytes 讀回驗證（R-G005）。

---

## 回報區

### 待塔台決策

#### Q-1：要讓 builder 知道「分頁 shell 是 Windows PowerShell 5.1」，必須改 `electron/terminal-command-handlers.ts`（與 `src/utils/control-tower-launch.ts`），這兩個檔在 T1039 的範圍、本單 memory_overrides 禁改。怎麼處理？

- **提問時間**：2026-11-30T17:21:20+08:00
- **已查證**：`detectShellFamily` 對 `pwsh` 與 `powershell` 都回 `'pwsh'`；三個呼叫點（helper 派工 L910、面板派工 L1029、面板 prompt handler L1097）只把 family 傳進 `buildAgyPromptCommand`，shell 路徑沒進 builder。pwsh 7 的命令要逐字不變，所以 builder 只憑 `'pwsh'` 無法替 5.1 產出不同字串。實測（本機 5.1.28000 / pwsh 7.6.10，node 印 argv）：現行 `'{"trustedWorkspaces":[…]}'` 在 5.1 到達成 `{trustedWorkspaces:[D:/x/T1037]}`；改成 `'{\"trustedWorkspaces\":[\"D:/a\u0020b/T1037\"]}'`（內層 `\"`、JSON 字串裡的空白寫成 `\u0020`）在 5.1 完整到達且 JSON.parse 正確（含空白、`'`、中文路徑），但同字串給 pwsh 7.3+ 會壞 —— 一定要分流。
- **選項**：
  - A：builder 輸入多一個選用欄位 `windowsPowerShell?: boolean`（判斷函式 `isWindowsPowerShell(shellPath)` 放 `shell-quote.ts`）；呼叫端小改：`terminal-command-handlers.ts` 的 builder opts 多此欄位、L910 / L1029 以 `dispatchShell.quoting` 算出傳入、L1458 轉給 builder、L1097 回傳值多此欄位；`control-tower-launch.ts`（舊 host fallback 路徑）讀它轉給 builder；`src/types/ct-dispatch-prompt.ts` 多選用欄位。約 10 行，與 T1039 同檔不同段落，合併時可能小衝突。
  - B：同 A，但本單先只交 builder＋`shell-quote.ts`＋測試（新欄位預設不帶 = 行為不變），呼叫端接線等 T1039 合併後另開單。
  - C：`detectShellFamily` 新增 family `'powershell'`：不需改呼叫端，但 `ShellFamily` 的所有 consumer（`bat-mcp-launch.ts` `narrowShellFamily`、preload / `electron.d.ts` 型別、`terminal-drop`、`claude-login-guide`、`tower-launch-prompt`、`resolve-claude-base-command`…）都要處理，5.1 分頁的其他命令有回歸風險，範圍更大。
  - 其他
- **建議**：A。改動小、語意清楚（只 agy 信任參數在 5.1 分流，其他命令與 pwsh 7 / cmd / bash 逐字不變），helper 與面板都經同一個 builder；與 T1039 的衝突由合併順序處理（本單只加欄位傳遞，不碰 T1039 的角色 / CT_MODE 邏輯）。
- **影響**：選 A 需要擴大 `affects_files`（加 `electron/terminal-command-handlers.ts`、`src/utils/control-tower-launch.ts`、`src/types/ct-dispatch-prompt.ts`）。
- **是否阻擋後續步驟**：是（實作方式取決於答覆；builder / shell-quote 與測試可先寫）。
- **塔台答覆 Q-1**：A（BAT 通道 `q-ebdf31df-68b5e29eb05042a1`，choice 1，D664；詳見〈塔台補充（執行中 #1）〉）。

### 完成狀態

- **狀態**：DONE（BUG-256 → FIXED）
- **session_id**：c1fc190a-f56b-492c-a69a-406e27b5f9df
- **落點檢查**：PASS。C-0：`repo` = `better-agent-terminal`、`basename "$CT_HOME"` = `better-agent-terminal`；C-1：工單在 `$CT_HOME/_ct-workorders/` 下；C-3：`affects_files` 的檔案都存在（PASS）；C-2：工單沒有 `branch` 欄位。`CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1037`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。
- **SHA**：
  - `branch`：`ct/T1037`
  - `base_sha`：`9499bdbea76f56b2f15f443c67a84fa4c2fd7301`
  - `validated_sha`：`a995c88c5b80818fcd136a8389bf064c49001646`（unit / build 在這個 commit 上跑；兩個 typecheck 在提交前同一份工作樹上跑，之後沒有再改檔）
  - `head_sha`：`a995c88c5b80818fcd136a8389bf064c49001646`
- **產品 commit**：`a995c88c` T1037: BUG-256 agy trust JSON for Windows PowerShell 5.1 dispatch tabs（`ct/T1037`，未 push）

### 原因

- **shell family 怎麼判斷**：`detectShellFamily`（`src/utils/shell-quote.ts`）把 `pwsh` 與 `powershell` 都回 `'pwsh'`，三個呼叫點（`terminal-command-handlers.ts` 的 helper 派工、面板派工、面板 prompt handler）都是 `detectShellFamily(resolveDispatchShell(...).quoting)`，只把 family 交給 `buildAgyPromptCommand`；`quoteArgForShell(…, 'pwsh')` 對兩者產生同一個單引號字串。也就是 BAT 不區分 5.1 與 7。
- **寫進 PTY 的命令**（5.1 與 pwsh 7 相同）：`agy --settings '{"trustedWorkspaces":["<cwd>"]}' <自訂參數> -i '/ct-exec T####'`。
- **實測 argv**（本機 Windows PowerShell 5.1.28000、pwsh 7.6.10 `PSNativeCommandArgumentPassing=Windows`；原生程式以 node 印 `process.argv` 並 `JSON.parse` `--settings` 值，未用真 agy）：

  | shell | 送出 | 程式收到的 `--settings` 值 | JSON |
  |---|---|---|---|
  | 5.1 | `'{"trustedWorkspaces":["D:/x/T1037"]}'` | `{trustedWorkspaces:[D:/x/T1037]}` | ✕ |
  | 5.1 | 同上、路徑有空白 | `{trustedWorkspaces:[D:/a b/T1037]}` | ✕ |
  | 5.1 | 只加 `\"`、路徑有空白 | 在空白處切成兩個 argv | ✕（5.1 數引號不管反斜線，不會自己包 `"`） |
  | 5.1 | `\"`＋空白寫成 JSON 反斜線 u 跳脫（本單寫法） | 完整 JSON（空白、`'`、中文路徑都對） | ✓ |
  | pwsh 7 | T0992 寫法（含空白 / 中文路徑） | 完整 JSON | ✓ |
  | pwsh 7 | 本單寫法 | 反斜線原樣到達 | ✕（所以必須依 shell 分流） |

  5.1 把參數值原樣放上命令列、不跳脫內層 `"`，被 `CommandLineToArgvW` 吃掉；pwsh 7.3+ 會跳脫。這就是 T1035 G-2 的 `--settings must be a JSON object`。

### 修法與理由

選 (a) 的變形（跳脫），不選 (b)（檔案路徑）：(b) 要在 dataDir 寫檔並改 H-6「信任只放命令列」的語意，且 pwsh 7 / cmd / bash 要逐字不變，仍得分流；跳脫只動 5.1 的字串、不寫檔。

- `src/utils/shell-quote.ts`：新增 `isWindowsPowerShell(shellPath)`（執行檔名 `powershell.exe`，或 Windows 路徑下的 `powershell`；`pwsh`、cmd、POSIX shell、單獨的 `powershell`、`/snap/bin/powershell` 等 POSIX 路徑都不是）與 `escapeQuotesForWindowsPowerShellNativeArg`（Windows 命令列規則：n 個反斜線接 `"` → 2n+1 個反斜線＋`"`）。
- `src/lib/agy-dispatch-command.ts`：`AgyPromptCommandInput.windowsPowerShell?`、`agyTrustArg(..., windowsPowerShell?)`、`agyTrustSettingsArgForWindowsPowerShell`：JSON 字串內的空白字元（`\s` 與 U+0085）改成 JSON 反斜線 u 跳脫（參數沒有空白 → 5.1 不自己加引號），再跳脫 `"`，最後照舊 `quoteArgForShell(…, 'pwsh')`。只在 `pwsh` family 且 `windowsPowerShell === true` 時生效。
- 呼叫端只加傳遞（塔台答覆 A）：`electron/terminal-command-handlers.ts` 的 helper 派工（L926）、面板派工（L1040）以 `isWindowsPowerShell(dispatchShell.quoting)` 帶 `windowsPowerShell: true`（不是 5.1 時這個鍵不出現，options 物件與修改前相同）；面板 prompt handler（L1109）回傳值同樣加；`AgentPromptCommandOptions.windowsPowerShell?`；agy 分支把它交給 builder（L1464）。`src/utils/control-tower-launch.ts`（舊 host fallback）讀回傳值轉給 builder；`src/types/ct-dispatch-prompt.ts` 加 `windowsPowerShell?: true`。未重排其他段落。
- 不變：H-6 語意（只放命令列、只信任 spawn cwd）、自訂 `--settings` 就不加、沒有 cwd 不加、`-i <prompt>`、claude / codex 命令、所有日誌字串。

### 驗證

| 關卡 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run test:unit`（`a995c88c`） | exit 0：Test Files 575 passed / 2 skipped（577）；Tests 10151 passed / 47 skipped（10198） |
| `npx vite build`（`a995c88c`） | exit 0 |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| 新增單元測試 | `src/lib/__tests__/agy-dispatch-ps51-bug256.test.ts` 8 項、`electron/__tests__/agy-ps51-dispatch-bug256.test.ts` 5 項，全過 |
| 真 shell 實測（PTY） | 以 node-pty 開真的 `powershell.exe`（5.1）與 `pwsh.exe`（7.6.10）分頁，把 builder（`isWindowsPowerShell(shell)` 決定欄位）產出的命令寫進 PTY（同 BAT 寫入），假 agy（`node argv.js`）印 argv：2 shell × 3 種 cwd（含空白的 scratchpad 路徑、本 worktree 路徑、`D:\專案 資料\O'Neil\T1037`）共 6 組都 `settings parse: OK`，JSON 等於 `{"trustedWorkspaces":["<cwd 以 / 分隔>"]}` |
| 隔離實例派一次 agy Worker | 未做：需要另起隔離 BAT 實例＋假 agy；builder 輸出與 PTY 寫入路徑已由上列單元測試＋真 shell PTY 實測涵蓋。建議塔台在下次 agy 聯合測試（T1035 G-2 重跑）以 5.1 分頁驗收 |
| 真 agy 是否接受反斜線 u 跳脫 | 未以 agy 實測：`agy --version` 不讀 `--settings`（壞的 JSON 也 exit 0），不跑會改動 agy 狀態的指令。這是標準 JSON 語法，agy 用 JSON 解析 `--settings`（錯誤訊息 `must be a JSON object`）。列入 G-2 重跑驗收 |

### 相關通過案例

| 案例 / 測試 | 判定 |
|---|---|
| T0992 H-6 / H-7 / H-9（`electron/__tests__/agy-worker-dispatch-p3.test.ts`，pwsh / posix / cmd 命令期望值未改） | 通過、不變（未帶 `windowsPowerShell` 時命令逐字相同；新測試另以 pwsh / cmd / sh 實際走 handler 比對 T0992 命令） |
| T1003 / BUG-242（`panel-dispatch-agy-preset.test.ts`、`control-tower-dispatch-agent-bug242.test.ts`） | 通過、不變 |
| T1007 / BUG-245（`panel-dispatch-t1007.test.ts`、`control-tower-panel-dispatch-t1007.test.ts`） | 通過；面板派工的 builder options 只在 5.1 多一個鍵 |
| T0946 / BUG-228 MSYS 前綴（`shell-quote-msys.test.ts`、`tower-launch-prompt.test.ts`） | 通過、不變（未改 `msysArgConvExclusionPrefix` / `isWindowsMsysShell`） |
| BUG-151 / T0598 派工 shell 只解析一次（`dispatch-shell-family.test.ts`、`dispatch-input-before-command.test.ts`） | 通過、不變（`windowsPowerShell` 取自同一個 `resolveDispatchShell` 結果，沒有另行推導；5.1 的 family 仍是 `pwsh`） |
| T0710 面板 prompt（`terminal-handlers.test.ts`、`control-tower-launch.test.ts`） | 通過；pwsh 時回傳值與修改前相同（新測試以 `toEqual` 斷言沒有多餘鍵） |

### 檔案變更

- `src/utils/shell-quote.ts`、`src/lib/agy-dispatch-command.ts`、`electron/terminal-command-handlers.ts`、`src/utils/control-tower-launch.ts`、`src/types/ct-dispatch-prompt.ts`
- 新增 `src/lib/__tests__/agy-dispatch-ps51-bug256.test.ts`、`electron/__tests__/agy-ps51-dispatch-bug256.test.ts`
- `docs/agent-guide/antigravity-cli.md`：新節〈Windows PowerShell 5.1 的信任參數（BUG-256 / T1037，D664）〉（原因、修法、不變式、實測表、已知限制）、〈已知限制〉改寫、〈驗證〉加測試檔
- 含反斜線的檔寫完以 bytes 讀回驗證（`'\\u'` 原始碼、docs 的 `\"`）；全部 LF、無 BOM

### 遭遇問題

- frontmatter `affects_files` 寫 `src/lib/ct-dispatch-prompt.ts`，該檔不存在；實際型別在 `src/types/ct-dispatch-prompt.ts`（Q-1 選項 A 所列）。依塔台答覆原意改了 `src/types/ct-dispatch-prompt.ts`，frontmatter 未改，請塔台更正。
- `CLAUDE.md`〈Antigravity CLI（agy）分頁〉P3 一點沒提 5.1 分流，`CLAUDE.md` 不在 `affects_files`，未改（建議塔台補一句或另開單）。
- PTY 實測腳本收尾時 node-pty 印出 `AttachConsole failed`（shell 已結束後的清理程序），不影響結果。

### 互動紀錄

- [17:21] Q-1：builder 拿不到「是不是 5.1」，需改 T1039 範圍的檔 → A（塔台）：選 A、擴大 `affects_files`、只加傳遞 → Action：依〈塔台補充（執行中 #1）〉實作。
- [17:23] 📥 塔台補充（執行中 #1）於〈Q-1 答覆後重讀〉讀到 → 依其三點實作（呼叫端只加傳遞、判斷來源為 `resolveDispatchShell` 結果、docs 附實測）。

### 後續建議

- T1035 G-2 重跑時以 5.1 分頁派一次真 agy Worker（驗證 agy 接受反斜線 u 跳脫、`--wait-started` exit 0）。
- 合併時與 T1039 同檔（`terminal-command-handlers.ts` 面板派工段、`control-tower-launch.ts`）可能有小衝突：本單在這兩檔只有加欄位傳遞的 1–3 行。

