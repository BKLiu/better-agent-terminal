---
schema_version: 1
schema_kind: workorder
id: T1040
title: "合併 `ct/T1036`（BUG-248）、`ct/T1037`（BUG-256）、`ct/T1039`（BUG-258）、`ct/T1038`（BUG-257）→ `main`（含 T1038 × T1039 衝突解決與文件補記），合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T17:45:15+08:00"
updated_at: "2026-11-30T17:51:37+08:00"
started_at: "2026-11-30T17:46:36+08:00"
completed_at: "2026-11-30T17:51:37+08:00"
merge_branch: "ct-merge/T1040"
merge_head_sha: 4be9f0791734bf3bf84559a27072ed49759a6000
validated_sha: 4be9f0791734bf3bf84559a27072ed49759a6000
kind: merge
merges:
  - "ct/T1036"
  - "ct/T1037"
  - "ct/T1039"
  - "ct/T1038"
merge_mode: conflict
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: c93287f46e246690454e332f83a5ac15703d772a
merge_target: main
depends_on: [T1036, T1037, T1038, T1039]
related:
  - "D673。base 皆 `9499bdbe`；`main` 自 base 只多 `_ct-workorders/**`。各自 `conflicts: []`、`dirty: []`；T1037 範圍外 `src/types/ct-dispatch-prompt.ts`（塔台把路徑誤寫成 `src/lib/`，視為已授權）。兩兩 `merge-tree`：只有 `ct/T1038` × `ct/T1039` 在 `electron/terminal-command-handlers.ts` 衝突（T1039：面板派工 `CT_MODE` 注入；T1038：codex 命令改由 `buildCodexPromptCommand` 組、面板 / helper / worktree 三處接線）；`ct/T1037` 也改同檔（傳遞 `windowsPowerShell`）但與兩者都可自動合併。"
affects_files:
  - electron/terminal-command-handlers.ts
  - electron/__tests__/
  - CLAUDE.md
  - docs/agent-guide/new-pty-initial-size.md
  - docs/agent-guide/claude-session-name.md
  - docs/agent-guide/helper-query-channels.md
  - docs/agent-guide/antigravity-cli.md
  - _ct-workorders/T1040-merge-t1036-t1039-into-main.md
renew_count: 0
session_ids:
  - "733846be-5273-4860-a731-d1fd1dba75ad"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ②（`conflict`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1040`（已存在就停下回報）。依序 `--no-ff` 合併 `ct/T1036`、`ct/T1037`、`ct/T1039`、`ct/T1038`（最後一步預期在 `electron/terminal-command-handlers.ts` 衝突）。"
  - "🔴 衝突解決：兩邊的意圖都要保留——T1039：`terminal:panel-dispatch` 在 `applyPanelWorkerRole` 之後套 `panelWorkerCtMode` / `applyPanelWorkerCtMode`，日誌 `mode=`；T1038：codex-cli 非 resume 改由 `buildCodexPromptCommand` 組命令（信任 `-c`），回傳 `codexTrust` / `codexCommandForCwd`，面板 / helper / worktree 三處記 `codex trust` 日誌；T1037：`windowsPowerShell` 傳遞。回報每個衝突區塊的雙方意圖、解法、理由。解完以 T1036～T1039 各自新增的測試（`pty-spawned-t1036`、`agy-dispatch-ps51-bug256`、`agy-ps51-dispatch-bug256`、`codex-dispatch-trust`、`panel-dispatch-t1007`）與完整 unit 證明兩邊行為都在。超出衝突解決（需要重寫某一邊的邏輯）→ `PARTIAL`（建議模式 ③），不自行移植。"
  - "🔴 允許的非合併改動（獨立 commit，只限文件）：① `docs/agent-guide/new-pty-initial-size.md` 補一句 T1036 新增的 `onPtySpawned`（`src/lib/pty-replay.ts`，`requestPtySizeSync` 兩個呼叫點旁通知；不改既有行為），CLAUDE.md「新 PTY 的初始尺寸」節加半句（標題不改）；② CLAUDE.md「Antigravity CLI（agy）分頁」P3 那點補一句：Windows PowerShell 5.1 分頁的信任 JSON 依 Windows 命令列規則跳脫（`isWindowsPowerShell`，T1037 / BUG-256）；③ 過時文件更正（CT T0609 指出）：`docs/agent-guide/claude-session-name.md:171` 與 `docs/agent-guide/helper-query-channels.md:24` 仍寫「角色不持久化、接回要重新 `--set-role`」/ 類似敘述，改成與 BUG-230（T0949 同 pid 接回還原）/ BUG-254（T1025 renderer 就緒重送）一致，只改那幾句。CLAUDE.md 總長維持現況（T0595，盡量不加字）。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支、不刪 worktree；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6、不跑 `build:dir`；e2e 只跑 `e2e/t0621-codex-osc-state.spec.ts` 與 `e2e/t0592-codex-tower-worker.spec.ts`（codex 派工改了，需先 `npx vite build`，真 codex＋假模型、不耗 token、隔離 `CODEX_HOME`）。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T1040 — 合併 `ct/T1036`～`ct/T1039` → `main`

## 背景

T1036（BUG-248 結果行清除條件）、T1037（BUG-256 PS 5.1 agy 信任 JSON）、T1039（BUG-258 面板 Worker `CT_MODE`）、T1038（BUG-257 派工時信任 codex 落點）都完成；T1038 × T1039 在 `electron/terminal-command-handlers.ts` 衝突，另有幾處文件要補（D673）。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T1036` = `711ab4b84cd33c7eaee514d8f6431c15405b3ac1`、`ct/T1037` = `a995c88c5b80818fcd136a8389bf064c49001646`、`ct/T1039` = `df23c8ff1c6f4dd6d09845fb14f445eaed8b6604`、`ct/T1038` = `51c7bf8152740729d5541597ba14eeddb3f514e7`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1040 <base_main_sha>`。
3. 依序 `merge --no-ff`：`ct/T1036`、`ct/T1037`、`ct/T1039`、`ct/T1038`（解衝突後 commit）。
4. 獨立 commit：文件補記（memory_overrides 第 3 點①②③）。

## 驗收（跑在最後一個 commit，回報 SHA 與每個 merge commit 的 parent1 / parent2）

- [x] 衝突檔：雙方意圖、解法、理由
- [x] 樹比對：產品檔差異 = 四分支聯集＋第 4 步文件；範圍外檔案列出（預期只有 T1037 的 `src/types/ct-dispatch-prompt.ts`）
- [x] 整合 worktree `npm ci`；`npm run test:unit` 完整執行（附數字；第一次不全綠照實寫、偶發單檔重跑）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0；`npm run verify:helpers` OK；e2e `t0621-codex-osc-state` 與 `t0592-codex-tower-worker` 通過
- [x] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

### 完成狀態

- **狀態**：DONE（模式 ② 衝突解決完成；驗收全綠；範圍外檔案只有預期的 `src/types/ct-dispatch-prompt.ts`）
- **session_id**：733846be-5273-4860-a731-d1fd1dba75ad
- 開工 2026-11-30T17:46:36+08:00，完成 2026-11-30T17:51:37+08:00（系統時間）

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（`CT_HOME` 未設，非 BAT worktree 派工）
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 下 → PASS
- C-3：`affects_files` 前 5 項（排除萬用字元與 `_ct-workorders/`）皆存在 → PASS
- C-2：工單沒有 `branch` 欄位，不適用
- `BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 開工檢查（任務指令 1）

- 整合 worktree `status --porcelain` 為空，開工前 detached 於 `c1984d53`（T1034 的合併分支 head）。
- `ct/T1036` = `711ab4b8…`、`ct/T1037` = `a995c88c…`、`ct/T1039` = `df23c8ff…`、`ct/T1038` = `51c7bf81…`，四個皆與工單一致。
- `main` 開工時 = `9c39cd1d`，`git diff --name-only <base_main_sha>..main` 只有 `_ct-workorders/**`。`ct-merge/T1040` 原本不存在。
- 之後 `main` 又多了本工單的開工 commit `c9a683dd`（只改本工單檔）。

### 合併分支與 merge commit

- 分支：`ct-merge/T1040`，從 `base_main_sha` `c93287f46e246690454e332f83a5ac15703d772a` 開出
- **head_sha / validated_sha**：`4be9f0791734bf3bf84559a27072ed49759a6000`（兩者相同；所有驗收都在這個 commit 上跑）

| 順序 | merge commit | parent1 | parent2 | 結果 |
|---|---|---|---|---|
| 1 `ct/T1036` | `4a702bb0aed98916b8428aa8dc8f1fb3f03cd76f` | `c93287f46e246690454e332f83a5ac15703d772a` | `711ab4b84cd33c7eaee514d8f6431c15405b3ac1` | 自動合併 |
| 2 `ct/T1037` | `97e280bbbf2e6cb2c119cd0a12d211450be5731a` | `4a702bb0aed98916b8428aa8dc8f1fb3f03cd76f` | `a995c88c5b80818fcd136a8389bf064c49001646` | 自動合併（`docs/agent-guide/antigravity-cli.md`） |
| 3 `ct/T1039` | `19628f799c21592e8dd96bd4d27544550f11f91e` | `97e280bbbf2e6cb2c119cd0a12d211450be5731a` | `df23c8ff1c6f4dd6d09845fb14f445eaed8b6604` | 自動合併（`electron/terminal-command-handlers.ts`） |
| 4 `ct/T1038` | `565593e45c8ac1191765efb6a6b9f17cf71d1918` | `19628f799c21592e8dd96bd4d27544550f11f91e` | `51c7bf8152740729d5541597ba14eeddb3f514e7` | 1 個衝突區塊，手動解決 |
| 文件 commit | `4be9f0791734bf3bf84559a27072ed49759a6000` | `565593e4…` | — | 只改文件（memory_overrides 第 3 點①②③） |

### 衝突檔：`electron/terminal-command-handlers.ts`

只有 1 個衝突區塊，在 `terminal:panel-dispatch` handler 裡、`logAgyTrust` 那行之後（合併前約第 1090 行）。其餘部分都是 git 自動合併。

- **HEAD（T1036＋T1037＋T1039）的意圖**：T1039（BUG-258）在 `[panel-dispatch]` 日誌行尾加了 `mode=${ctMode ?? 'none'}`，記下面板 Worker 拿到的 `CT_MODE`。`panelWorkerCtMode` / `applyPanelWorkerCtMode` 在 `applyPanelWorkerRole` 之後套用；這段在衝突區塊上方，已經自動合併。
- **`ct/T1038`（BUG-257）的意圖**：在同一行日誌之前加 `if (resolved.codexTrust) logCodexTrust(request.id, resolved.codexTrust, request.cwd)`，讓面板派工也記 `codex trust` 日誌。日誌行本身沿用 base（沒有 `mode=`）。
- **解法**：兩邊都保留。先放 T1038 的 `logCodexTrust` 那行，再放 T1039 帶 `mode=` 的 `[panel-dispatch]` 日誌行。
- **理由**：雙方改的是相鄰的兩行，語意互不相依。T1038 沒有改 `[panel-dispatch]` 那行的內容，只是 git 把相鄰的修改視為衝突。這次解法不必改寫任何一邊的邏輯。
- **自動合併部分的核對**（同檔 grep）：
  - T1037：`windowsPowerShell` 在 helper 派工、面板派工、面板 prompt 三處都在（合併後第 957、1080、1151 行）。
  - T1038：`buildCodexPromptCommand` / `codexCommandForCwd` / `codexTrust` 都在。helper 派工在沒有隔離時記 trust 日誌（第 1030–1031 行）；worktree 派工在 `ctWorktree.prepare` 之後重組命令並記 trust 日誌（第 765–769 行）；面板派工同上。
  - T1039：`panelWorkerCtMode` / `applyPanelWorkerCtMode` 與 `mirrorToBatScripts` 的 `mode` 都在。
- **跨分支語意核對**：T1038 的 codex 信任參數沒有接 T1037 的 `windowsPowerShell`。這是 T1038 原本的設計：`src/lib/codex-dispatch-trust.ts` 用 TOML 字面字串，參數內不含 `"`，PS 5.1 不會剝掉，所以不需要 T1037 的跳脫。只有路徑裡有 `'` 時才改用帶 `"` 的 basic string，見〈後續建議〉。

### 樹比對

- 合併結果相對 `base_main_sha` 的產品檔（不含 `_ct-workorders/**`）共 34 個，等於四個分支（各自相對 merge-base `9499bdbe`）的聯集，再加上第 4 步的 3 個文件：`docs/agent-guide/claude-session-name.md`、`docs/agent-guide/helper-query-channels.md`、`docs/agent-guide/new-pty-initial-size.md`。`CLAUDE.md` 本來就在聯集內。
- 聯集裡的檔案全部都在合併結果中，沒有遺漏。
- 只被一個分支改過的檔案，與該分支的 blob 逐一比對：0 個不同。被多個分支改過的檔案有 4 個，是真正合併的結果：`docs/agent-guide/antigravity-cli.md`、`electron/terminal-command-handlers.ts`、`CLAUDE.md`、`electron/__tests__/panel-dispatch-t1007.test.ts`。
- **範圍外檔案**：`src/types/ct-dispatch-prompt.ts`（T1037；塔台把路徑誤寫成 `src/lib/`，D673 視為已授權）。T1036、T1038、T1039 都在各自的 `affects_files` 內。用聯集加上本工單 `affects_files` 比對，範圍外也只有這一個檔。
- 比對方式：scratchpad 的 Python 腳本讀各工單 frontmatter 的 `affects_files`，再以 `git diff --name-only --no-renames` 與 `rev-parse <rev>:<path>` 比對。

### 文件補記（獨立 commit `4be9f079`）

- ① `docs/agent-guide/new-pty-initial-size.md`〈行為不變〉T0572 那點補 T1036 的 `onPtySpawned`（`src/lib/pty-replay.ts`）：在 `requestPtySizeSync` 的兩個呼叫點旁通知、只通知不等待、尺寸同步不變。CLAUDE.md「新 PTY 的初始尺寸」節加半句：「兩處另通知 `onPtySpawned`（T1036，只通知）」。
- ② CLAUDE.md「Antigravity CLI（agy）分頁」P3 那點補：「Windows PowerShell 5.1 分頁的信任 JSON 依 Windows 命令列規則跳脫，`isWindowsPowerShell`，T1037 / BUG-256」。`docs/agent-guide/antigravity-cli.md` 已有 T1037 寫的〈Windows PowerShell 5.1 的信任參數〉，不再改。
- ③ 過時文件更正：
  - `docs/agent-guide/claude-session-name.md:171`：「要重新 `--set-role tower`（角色不持久化，T0562）」改成：同一個 PTY 程序接回會還原（T0949 / BUG-230；renderer 就緒後重送，T1025 / BUG-254），⏻ 重啟、recovery 重建、新 PTY 才要重新宣告。
  - `docs/agent-guide/helper-query-channels.md:24`：「沒有 `customEnv` / role / workorder…宣告 tower 要再 `--set-role`」中的 role 部分改成同樣敘述。worker 的 `customEnv` / workorder 缺失敘述不變。
  - 只改這幾句。
- 兩個 `##` 標題都沒改。CLAUDE.md 字數 106,989 → 107,111（+122 字）。四個分支合併本身已從 106,503 增加到 106,989，本 commit 沒有刪其他內容。

### 驗證（全部在 `4be9f079` 上執行）

| 項目 | 結果 |
|---|---|
| `npm ci`（整合 worktree） | exit 0（749 packages；`electron-winstaller` install script 被擋，屬預期） |
| `npm run test:unit`（完整） | exit 0：Test Files **577 passed / 2 skipped**（579）、Tests **10198 passed / 42 skipped**（10240），72.9 s，第一次就全綠 |
| 指名的五個測試檔（`pty-spawned-t1036`、`agy-dispatch-ps51-bug256`、`agy-ps51-dispatch-bug256`、`codex-dispatch-trust`、`panel-dispatch-t1007`） | 單獨再跑一次：5 files / **67 tests passed** |
| `npm run typecheck` | **0**（exit 0） |
| `npm run typecheck:electron` | **0**（exit 0） |
| `npx vite build` | exit 0 |
| `npm run verify:helpers` | OK（6 個 runtime helper，與 server bundle 同組） |
| e2e `t0592-codex-tower-worker.spec.ts`（2 個）＋ `t0621-codex-osc-state.spec.ts`（1 個） | **3 passed**（45.8 s，`--workers=1`；真 codex＋假模型、隔離 `CODEX_HOME`，不耗 token） |

- 主 checkout `git status --porcelain` 為空，沒有髒檔與合併檔重疊。`main` 目前是 `c9a683dd`，比 `base_main_sha` 多了塔台的 `9c39cd1d` 與本工單開工 `c9a683dd`，兩者都只改 `_ct-workorders/**`。所以 ff 前需依收單 SHA 比對第 5 步，在整合分支再 `--no-ff` 合併一次 `main`（產品樹相同）。
- 整合 worktree `status --porcelain` 為空，仍在 `ct-merge/T1040` 上（沒有 ff，所以不 detach）。

### 遵守的禁止事項

- 沒有 ff `main`、push、建 tag、觸發 workflow，也沒有刪分支或 worktree。
- 沒有 `--force`、`reset --hard`、rebase、`stash`、`checkout --`、`restore`。
- 沒有執行 claude / agy，沒有跑 W6 或 `build:dir`。
- 所有 git 指令都帶 `-c core.longpaths=true`。
- 主 checkout 只寫了本工單檔。

### 遭遇問題

- 無。

### 後續建議

- （低優先、非本單範圍）T1038 的 codex 信任參數在路徑含 `'` 或控制字元時改用 TOML basic string（含 `"`）。若這時派到 Windows PowerShell 5.1 分頁，可能遇到與 BUG-256 同類的引號剝除。T1038 沒有對此做 5.1 跳脫，只有這種罕見路徑會受影響。要處理的話可比照 T1037，把 `windowsPowerShell` 傳給 `buildCodexPromptCommand`。

### 互動紀錄

- [17:46] 開工；`CT_MODE=yolo`、`CT_INTERACTIVE=0`；沒有提問。

