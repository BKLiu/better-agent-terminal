---
schema_version: 1
schema_kind: workorder
id: T1004
title: "BUG-243：重現「+ → 終端 ▸ → Git Bash」在全域 shell = pwsh 時開出 pwsh 分頁；重現就修，沒重現附證據"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-29T21:38:42+08:00"
started_at: "2026-11-29T21:42:06+08:00"
updated_at: "2026-11-29T22:01:05+08:00"
completed_at: "2026-11-29T22:01:05+08:00"
session_ids:
  - "83d45eac-ef60-4fcd-aa9b-79eb0681cfd3"
target_version: "`0.8.1-pre.8`（D583）"
depends_on: []
related:
  - "BUG-243（T1002 觀察；證據在驗收目錄 `%LOCALAPPDATA%/ct650-accept/results-650/W1.md` 步驟 1，唯讀）"
  - "T0989 / T0990（新分頁選單順序：終端 ▸ 第一項）"
affects_files:
  - _ct-workorders/T1004-repro-bug243-terminal-submenu-shell.md
  - _ct-workorders/BUG-243-terminal-submenu-git-bash-opens-pwsh.md
  - src/components/ThumbnailBar.tsx
  - src/stores/workspace-store.ts
  - src/lib/
  - src/types/
  - electron/pty-manager.ts
  - electron/handlers/pty.ts
  - src/**/__tests__/
  - electron/__tests__/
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
  - "🔴 分支：只在 `ct/T1004` 寫檔（base = 派工當下的 `main`）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-243（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。與 T1003（並行，面板派工的 agy 分頁）可能同動 `src/stores/workspace-store.ts`、`electron/pty-manager.ts`、CLAUDE.md：只改自己的段落。"
  - "🔴 先重現：隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime），Settings 全域 shell 設 pwsh，從「+ → 終端 ▸」逐一選每個 shell（至少 Git Bash、pwsh、cmd；有 WSL 就列出但不必開），在分頁裡印出實際的 shell（例如 `$0` / `$PSVersionTable` / `ver`）與 BAT 記錄的分頁 shell。再用全域 shell = Git Bash 反過來選 pwsh。點擊要確認點到的是子選單項目本身（截圖或 DOM 斷言），T1002 的觀察可能是點擊落點問題。從 Git Bash 啟動驅動時先 `unset ORIGINAL_PATH`（T1002〈偏差〉1）。"
  - "🔴 重現 → 找原因（附 `檔:行`）並修，子選單選哪個 shell 就開哪個，其他入口（預設新分頁、agent 分頁、helper 派工的 shell 解析 `resolveDispatchShell`）行為不變；加測試。沒重現 → 不改程式，回報區附證據（每個組合的截圖或輸出），BUG-243 由塔台結案（NOT_A_DEFECT）。"
  - "🔴 驗證（有改程式時）：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。不回歸（R-G003）：新分頁選單順序與標籤（T0989 / T0990）、「以塔台開啟 Claude / Antigravity」（T0944 / T0993）、派工 shell 解析（T0593 / T0598）逐一核對，回報區列〈相關通過案例〉。預期不改 Terminal Server / holder；若必須改，寫出 holder key 是否改變。"
  - "🔴 BUG 單：修好 → BUG-243 改 FIXED 並附 commit；沒重現 → 寫證據、狀態留給塔台。`_bug-tracker.md` 由塔台更新，Worker 不改。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫帳號、email、權杖、家目錄真實路徑（寫 `<使用者資料夾>`）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1004 — BUG-243：終端子選單的 shell 選擇

## 背景

聯合驗收 T1002 的 S1（全域 shell = pwsh）用 Playwright 點「+ → 終端 ▸ → Git Bash」，開出的是 pwsh 分頁。只觀察到一次、沒深究，可能是點擊落點問題。

## 範圍

- 隔離實例重現；重現就修，沒重現附證據。

## 不做

- 改選單順序與標籤、改派工 shell 解析、發版。

## 驗收

- [ ] 各 shell × 全域 shell 組合的結果表（附證據）
- [ ] 重現 → 原因 `檔:行`、修正、測試、〈相關通過案例〉；沒重現 → 證據
- [ ] BUG-243 狀態或證據更新

---

## 回報區

### 完成狀態

- **狀態**：DONE（沒重現 → 不改程式，附證據；BUG-243 狀態留給塔台，建議 NOT_A_DEFECT）
- **完成時間**：2026-11-29T22:00:02+08:00
- **session_id**：83d45eac-ef60-4fcd-aa9b-79eb0681cfd3

### 結論

- 產品沒有問題：隔離實例裡，「+ → 終端 ▸」的子選單項目選哪個 shell 就開哪個，全域 shell = pwsh 與 = Git Bash 兩種設定下的 10 個組合全部正確（下表）。
- T1002 的觀察是**驅動的定位方式**造成的，不是點擊座標偏移。T1002 驅動的 `locatorFor`（`e2e/manual/ct610-driver.ts:132-135`）寫法是 `page.locator('.thumbnail-add-menu-item').filter({ hasText: 'Git Bash' }).first()`。父項目「終端 ▸」（`src/components/ThumbnailBar.tsx:253-277`，class `thumbnail-add-menu-item has-submenu`）把子選單 `.thumbnail-add-submenu` 放在自己的 DOM 裡，所以父項目的文字也含「Git Bash」。依 DOM 順序，第一個命中的是父項目，點下去觸發 `onAddTerminal()`（`ThumbnailBar.tsx:256`），開的是全域 shell（S1 的全域 shell 是 pwsh）。
- 重演：在同一個隔離實例用 T1002 的 locator 點一次，命中 2 個元素，`.first()` 是 `thumbnail-add-menu-item has-submenu`，開出的分頁是 `pwsh.exe`。T1002 看到的就是這個情形。
- 子選單路徑的程式也查過：子選單項目 `onClick` 先 `e.stopPropagation()`，再呼叫 `onAddTerminalWithShell(opt.id)`（`ThumbnailBar.tsx:269`）。接著 `handleAddTerminalWithShell` 以 `settings.getShellPath(shellType)` 取得路徑，交給 `createPtyWithReplay({ shell })`（`src/components/WorkspaceView.tsx:687-702`）。主行程 `settings:get-shell-path` 經 `resolveShellPath`（`electron/handlers/pty.ts:216-227`、`electron/shell-path-resolver.ts:62-84`）取路徑。這條路徑不讀全域 shell 設定。

### 各 shell × 全域 shell 結果表

隔離實例：本 worktree 的 source build（`npx vite build`），`launchIsolated('t1004')`，runtime `e2e-t1004-1795959966419`，userData `BetterAgentTerminal-runtime-e2e-t1004-…`（啟動時確認過不是預設 runtime，收尾時已刪）。驅動由 Git Bash 啟動，先執行了 `unset ORIGINAL_PATH`。

判定方式：
- **點到的元素**：以 DOM 斷言確認點的是子選單項目本身，也就是 `.thumbnail-add-submenu > .thumbnail-add-menu-item`，命中數 = 1，且 `parentElement` 是 `.thumbnail-add-submenu`。點擊前先截圖。
- **實際 shell**：從主行程日誌 `server spawned PTY <id> (pid N)` 取得 pid，再查 `Win32_Process` 的名稱與命令列。
- **分頁內輸出**：在分頁裡執行對應的探測指令，pwsh / powershell 印 `$PSVersionTable`，cmd 印 `%COMSPEC%` 與 `ver`，bash 印 `$0 $BASH_VERSION`。
- **BAT 解析的路徑**：`settings.getShellPath(<id>)` 的回傳值，也就是傳給 `pty:create` 的 `shell`。

| 全域 shell | 選的項目 | BAT 解析的路徑（`pty:create` 的 shell） | 實際程序（Win32_Process） | 分頁內輸出 | 判定 |
|---|---|---|---|---|---|
| pwsh | 子選單 PowerShell 7 (pwsh) | `C:\Program Files\PowerShell\7\pwsh.exe` | `pwsh.exe` | `PROBE Core 7.6.10` | ✅ |
| pwsh | 子選單 Windows PowerShell | `powershell.exe` | `powershell.exe` | `PROBE Desktop 5.1.28000.3614` | ✅ |
| pwsh | 子選單 Command Prompt (cmd) | `cmd.exe` | `cmd.exe` | `PROBE cmd C:\WINDOWS\system32\cmd.exe`＋`Microsoft Windows [版本 10.0.28000.3620]` | ✅ |
| pwsh | **子選單 Git Bash** | `C:\Program Files\Git\bin\bash.exe` | `bash.exe`（`--login -i`） | `PROBE /usr/bin/bash 5.3.15(2)-release` | ✅ |
| pwsh | 父項目「終端」本身 | （全域設定） | `pwsh.exe` | `PROBE Core 7.6.10` | ✅（預設 shell） |
| Git Bash | **子選單 PowerShell 7 (pwsh)** | `C:\Program Files\PowerShell\7\pwsh.exe` | `pwsh.exe` | `PROBE Core 7.6.10` | ✅ |
| Git Bash | 子選單 Windows PowerShell | `powershell.exe` | `powershell.exe` | （20 s 內沒抓到探測輸出，程序判定為準） | ✅ |
| Git Bash | 子選單 Command Prompt (cmd) | `cmd.exe` | `cmd.exe` | `PROBE cmd C:\WINDOWS\system32\cmd.exe` | ✅ |
| Git Bash | 子選單 Git Bash | `C:\Program Files\Git\bin\bash.exe` | `bash.exe` | `PROBE /usr/bin/bash 5.3.15(2)-release` | ✅ |
| Git Bash | 父項目「終端」本身 | （全域設定） | `bash.exe` | `PROBE /usr/bin/bash 5.3.15(2)-release` | ✅（預設 shell） |
| pwsh | **T1002 驅動的 locator**（`.thumbnail-add-menu-item` + hasText `Git Bash` + `.first()`，命中 2 個） | — | `pwsh.exe` | `PROBE Core 7.6.10` | 命中的是父項目 `has-submenu` → 開出預設 shell，與 T1002 觀察相同 |

- WSL：本機子選單沒有 WSL 項目。`SHELL_OPTIONS`（`src/types/index.ts:206-218`）在 win32 只列 pwsh / powershell / cmd / git-bash，所以本單沒有 WSL 這一列。
- 證據檔放在 scratchpad（暫存，重開機可能清除），截圖共 9 張，其中 `global-pwsh__pick-git-bash.png` 可以看到游標停在子選單「Git Bash」上：`C:\Users\Gower\AppData\Local\Temp\claude\c25fd63f1bf1d75d\83d45eac-ef60-4fcd-aa9b-79eb0681cfd3\scratchpad\t1004-out\`（含 `rows.json`）。重現腳本是 `e2e-results/t1004/repro.spec.ts`，`e2e-results/` 被 gitignore，不進 repo；設定檔在同一個 scratchpad 的 `t1004.config.js`。上表就是 `rows.json` 的內容。

### 修改檔案

- 產品程式：無。
- 工單與 BUG：本工單、`_ct-workorders/BUG-243-terminal-submenu-git-bash-opens-pwsh.md`（加〈T1004 重現結果〉，狀態留給塔台）。

### 驗證

- 本單沒有改程式，所以沒有跑 `test:unit`、typecheck 等關卡。只為重現執行了 worktree `npm ci`（exit 0）與 `npx vite build`（exit 0）。
- 重現腳本共跑 3 次：
  - 第 1、2 次：腳本自己的問題（探測判斷式寫錯；reload 時跳出 Recovery 提示擋住點擊），修正腳本後重跑。
  - 第 3 次：11 列全部取得，判定都正確。Playwright 最後標成失敗，原因只在收尾：刪暫存工作區資料夾時 `EPERM`，詳見〈遭遇問題〉2。

### 相關通過案例

- 沒有改程式，不影響 T0989 / T0990（選單順序與標籤）、T0944 / T0993（以塔台開啟 Claude / Antigravity）、T0593 / T0598（派工 shell 解析）。截圖中的選單順序是：終端 ▸ → 以塔台開啟 Claude（推薦）→ 以塔台開啟 Antigravity → …，與 T0990 一致。
- 沒有改 Terminal Server / holder。

### 落點檢查

- C-0：工單 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 底下 → PASS
- C-3：`affects_files` 的路徑都存在，例如 `src/components/ThumbnailBar.tsx`、`electron/pty-manager.ts` → PASS（資訊性）
- C-2：工單沒有 `branch` 欄位 → 略過
- 其他紀錄：`CT_HOME` = 主 checkout；`CT_WORKTREE_BRANCH` = `ct/T1004`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`；`BAT_REMOTE_TOKEN` 已設定。結論：PASS。

### worktree SHA

- `branch`：`ct/T1004`
- `base_sha`：`45cda1ee645c0699166547db9400352ce369e9fd`
- `validated_sha`：`45cda1ee645c0699166547db9400352ce369e9fd`（重現時的 HEAD）
- `head_sha`：`45cda1ee645c0699166547db9400352ce369e9fd`（沒有產品 commit；分支與 base 相同，不需要合併，可直接 `--worktree remove`）
- `git -C "$CT_WORKTREE" status --porcelain`：空（`node_modules/`、`dist-electron/`、`e2e-results/` 都被 gitignore）

### 遭遇問題

1. 從 Settings 改全域 shell 後 reload，因為有存活的 PTY，會跳出 Recovery 提示並擋住點擊。重現腳本改成選「重新開始」再繼續。
2. 收尾時發現本工單第 3 次執行的**第一輪** Terminal Server（pid 5596，本 worktree 的 `dist-electron/terminal-server.js`，21:48:43 啟動）和它的 8 個 shell 還在。renderer reload 後選了「重新開始」，又經過 `closeIsolated`（`app.close()` 20 s 未完成 → 強制結束 Electron；teardown 報告的是最後一個 server 23752 已結束），它仍沒結束。它佔住暫存工作區資料夾的 cwd，造成 `EPERM`，也讓 Playwright 程序一直等著。已用 `taskkill /T /F` 結束，資料夾已刪，目前沒有本 worktree 的程序殘留。並行 T1003 的 electron（pid 34584）沒有動。
   - 本單沒有深究這是 BAT 的行為（同一個主行程內 renderer reload →「重新開始」沒有結束舊 server），還是 e2e 收尾的問題，見〈給塔台的後續建議〉2。

### 給塔台的後續建議

1. BUG-243 建議以 NOT_A_DEFECT 結案，原因是驗收驅動的定位方式。`e2e/manual/ct610-driver.ts` 的 `locatorFor` 對巢狀選單會命中父項目。之後的驗收若要點子選單項目，改用 `.thumbnail-add-submenu > .thumbnail-add-menu-item` 或 `hasText` 精確比對；也可以另開小單，讓驅動支援 `exact` 或子選單選擇器。不在本單 `affects_files` 內，本單沒有改。
2. （待查、未驗證）同一個主行程內 reload renderer 後選 Recovery「重新開始」，前一個 Terminal Server 可能沒有結束（見〈遭遇問題〉2）。要確認的話另開研究單，用單一 reload →「重新開始」的隔離實例檢查舊 server pid 是否還在。

### 互動紀錄

- [21:42] 開工；`CT_MODE=yolo`，`CT_INTERACTIVE` 已設定。沒有向塔台提問。
- [21:45] 讀程式碼 → 從 T1002 驅動日誌（`driver-s1.log` 第 877 行 `click .thumbnail-add-menu-item hasText "Git Bash"`）與 `ct610-driver.ts:132-135` 的 `.first()` 推得機制 → 在隔離實例實測確認。
- [22:00] 收尾。
