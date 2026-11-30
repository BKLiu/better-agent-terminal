---
schema_version: 1
schema_kind: workorder
id: T1037
title: "修 BUG-256：Windows PowerShell 5.1 分頁的 agy 派工信任 JSON 雙引號被拆掉"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T17:16:39+08:00"
started_at: "2026-11-30T17:18:39+08:00"
updated_at: "2026-11-30T17:21:20+08:00"
tower_question: open
session_ids: []
depends_on: []
related:
  - "BUG-256；T1035 G-2（`ct651-accept/results-651/G-2.md`）；T0992 / H-6（`buildAgyPromptCommand`，`src/lib/agy-dispatch-command.ts`）；`quoteArgForShell`（`src/utils/shell-quote.ts`）；`resolveDispatchShell`（BUG-149 / BUG-151）；T1003 / T1007（面板派工共用 builder）；U-123：B（D662）"
affects_files:
  - src/lib/agy-dispatch-command.ts
  - src/utils/shell-quote.ts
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

- [ ] 〈原因〉（5.1 實際 argv 與 pwsh 7 對照）
- [ ] 5.1 分頁 JSON 完整到達；pwsh 7 / cmd / bash 命令不變
- [ ] 測試、unit / build / 兩個 typecheck；〈相關通過案例〉；BUG-256 狀態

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

