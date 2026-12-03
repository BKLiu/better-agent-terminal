---
schema_version: 1
schema_kind: workorder
id: T1048
title: "合併 `ct/T1045`（BUG-261 / 262）、`ct/T1044`（BUG-260）→ `main`，合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-12-03T17:32:21+08:00"
updated_at: "2026-12-03T17:36:54+08:00"
started_at: "2026-12-03T17:33:37+08:00"
completed_at: "2026-12-03T17:36:54+08:00"
session_ids:
  - "ebbcbf3c-de2d-4365-9959-1db35a0cd225"
merge_branch: "ct-merge/T1048"
kind: merge
merges:
  - "ct/T1045"
  - "ct/T1044"
merge_mode: conflict
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 8a7881d243042b17cbc4d044f06856f8dd9edd23
merge_target: main
depends_on: [T1044, T1045]
related:
  - "D686。兩支 base 皆 `ad334ef6`；`main` 自 base 只多 `_ct-workorders/**`。`--worktree-status`：兩者 `conflicts: []`、`dirty: []`；T1045 範圍外 0；T1044 範圍外 `electron/__tests__/bat-terminal-close-worker.test.ts`（重試後原案例會等 90 s，只加縮短 preload 與一個斷言，塔台視為已授權）。`git merge-tree ct/T1044 ct/T1045` 無衝突；兩支都改 CLAUDE.md，但小節不同（「Logging」/「遠端 Tower 通知（PLAN-036 K）」）。直接合併判準第 3 條（T1044 範圍外）不成立，而且兩支合併後的結果沒有人驗證過 → 模式 ②。"
affects_files:
  - CLAUDE.md
  - _ct-workorders/T1048-merge-t1044-t1045-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ②（`conflict`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1048`（已存在就停下回報）。依序 `--no-ff` 合併 `ct/T1045`、`ct/T1044`（預期無衝突；有衝突就照模式 ② 解，回報雙方意圖、解法、理由；超出衝突解決 → `PARTIAL` 建議模式 ③，不自行移植）。"
  - "🔴 不做任何非合併改動（沒有文件補記）。合併後只在驗證失敗且原因明確屬兩支互相影響時才修，修法獨立 commit 並在回報說明；與合併無關的失敗照實寫、不修。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支、不刪 worktree；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔（`git commit --only`）。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6、不跑 `build:dir`、不跑 e2e。並行中：T1046 / T1047 在各自 worktree，不碰。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1048 — 合併 `ct/T1045`、`ct/T1044` → `main`

## 背景

T1045（BUG-261 日誌保留、BUG-262 重建 Worker 日誌）與 T1044（BUG-260 helper 連線被拒時重試）都完成（D683 / D686），兩支互不衝突但都改 CLAUDE.md，合併後要一起驗證。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached 在 `f24edddf`）。確認 `ct/T1045` = `46f973619d1504ba2db4dab39f112f1b13788f90`、`ct/T1044` = `faa12f8e908d553f976a5ff2796d5392ffb495ef`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1048 <base_main_sha>`。
3. 依序 `merge --no-ff`：`ct/T1045`、`ct/T1044`（commit 訊息 `merge(ct): T1045 …` / `merge(ct): T1044 …`）。

## 驗收（跑在最後一個 commit，回報 SHA 與每個 merge commit 的 parent1 / parent2）

- [ ] 衝突檔（若有）：雙方意圖、解法、理由；沒有就寫「無」
- [ ] 樹比對：合併結果相對 `base_main_sha` 的產品檔差異 = 兩支分支的聯集；範圍外檔案列出（預期只有 T1044 的 `electron/__tests__/bat-terminal-close-worker.test.ts`）
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 完整執行（附數字；第一次不全綠照實寫、偶發單檔重跑）；`npm run test:legacy`；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0；`npm run verify:helpers` OK（新 helper `_bat-connect-retry.mjs` 在打包清單內）
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE（模式 ②，兩次 `--no-ff` 合併皆無衝突，合併後完整驗證全綠）
- **session_id**：ebbcbf3c-de2d-4365-9959-1db35a0cd225

### 落點檢查

- **結果**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（本工單不是 worktree 派工，`CT_HOME` 未設定）
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 下 → PASS
- C-3：`affects_files` 的 `CLAUDE.md` 存在 → PASS
- C-2：工單沒有 `branch` 欄位 → 不適用
- `BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- `CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`

### 開工核對（步驟 1）

- 整合 worktree `D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`：`status --porcelain` 空、detached 在 `f24edddfe1f2440a666a7dd6afd39213ee135c3c` ✅
- `ct/T1045` = `46f973619d1504ba2db4dab39f112f1b13788f90` ✅；`ct/T1044` = `faa12f8e908d553f976a5ff2796d5392ffb495ef` ✅（兩支 merge-base 皆 `ad334ef654b0ea399f5bf6ae33c84f116250ce17`）
- `main` = `2bf301b6771b59e66bccac3518dc493b22099331`；`8a7881d2..main` 只多 `_ct-workorders/**`（T1048 工單、`_bug-tracker.md`、`_decision-log.md`、`_insights/session-stats/2026-12.json`、`_tower-state.md`）✅
- `ct-merge/T1048` 原本不存在 ✅

### 合併結果

- 合併分支：`ct-merge/T1048`（從 `base_main_sha` `8a7881d243042b17cbc4d044f06856f8dd9edd23` 開出）

| 順序 | merge commit | parent1 | parent2 | 訊息 |
|---|---|---|---|---|
| 1 | `348ed18b19366ff5bdd9583bbf2bfe43989d6a43` | `8a7881d243042b17cbc4d044f06856f8dd9edd23`（base_main_sha） | `46f973619d1504ba2db4dab39f112f1b13788f90`（`ct/T1045`） | `merge(ct): T1045 BUG-261 log retention by age, auxiliary logs; BUG-262 rebuilt Worker log` |
| 2 | `3fef43ecfb46ba16470fcc9d6222135cb9e81795` | `348ed18b19366ff5bdd9583bbf2bfe43989d6a43` | `faa12f8e908d553f976a5ff2796d5392ffb495ef`（`ct/T1044`） | `merge(ct): T1044 BUG-260 helper retry on refused RemoteServer connect` |

- **head_sha**：`3fef43ecfb46ba16470fcc9d6222135cb9e81795`
- **validated_sha**：`3fef43ecfb46ba16470fcc9d6222135cb9e81795`（= head_sha；合併後沒有任何修正 commit）

### 衝突檔

- 無。兩次都是 `ort` 自動合併；唯一兩邊都改的 `CLAUDE.md`：T1045 改「Logging」節的 Log file location 一行、T1044 在「遠端 Tower 通知（PLAN-036 K）」節加一行，hunk 不相鄰，合併結果兩個改動都在。

### 樹比對

- 合併結果相對 `base_main_sha` 的產品檔（排除 `_ct-workorders/**`）共 22 個，與 `ad334ef6..ct/T1045` ∪ `ad334ef6..ct/T1044` 的檔案清單完全相同（`diff` 無輸出）。
- 只被一支改的 21 個檔，合併結果與該分支內容逐檔相同（`git diff --quiet <分支> HEAD -- <檔>` 全部 0）；兩支都改的只有 `CLAUDE.md`（見上）。
- T1045 的 7 檔：`CLAUDE.md`、`docs/agent-guide/logging.md`、`electron/__tests__/logger-retention.test.ts`、`electron/__tests__/rebuilt-worker-create-log.test.ts`、`electron/handlers/pty.ts`、`electron/logger.ts`、`electron/main.ts`
- T1044 的 16 檔：`CLAUDE.md`、`docs/agent-guide/remote-tower-notify.md`、`docs/agent-guide/tower-questions.md`、`electron/__tests__/bat-terminal-close-worker.test.ts`、`package.json`、`scripts/__tests__/_fast-connect-retry-preload.mjs`、`scripts/__tests__/_fast-connect-retry-shim.mjs`、`scripts/__tests__/_question-mock-remote.mjs`、`scripts/__tests__/bat-connect-retry.test.mjs`、`scripts/__tests__/dev-deploy-headless.test.mjs`、`scripts/__tests__/server-bundle-helpers.test.mjs`、`scripts/__tests__/verify-packaged-native.test.mjs`、`scripts/_bat-connect-retry.mjs`、`scripts/bat-notify.mjs`、`scripts/bat-terminal.mjs`、`scripts/build-server-bundle.mjs`
- **範圍外檔案**：`electron/__tests__/bat-terminal-close-worker.test.ts`（由 T1044 改，不在 T1044 的 `affects_files`；落在 T1045 的 `electron/__tests__/` 範圍內，但 T1045 沒有改它）。與塔台預期一致（D686 已視為授權）。其他 21 檔都在各自工單的 `affects_files` 內。

### 驗證（全部跑在 `3fef43ec`）

| 項目 | 結果 |
|---|---|
| `npm ci` | exit 0（結尾列出 `electron-winstaller` install script 被擋，屬預期） |
| `npm run test:unit` | exit 0；第一次即全綠：Test Files 580 passed / 2 skipped（582）、Tests 10243 passed / 42 skipped（10285），68.21 s |
| `npm run test:legacy` | exit 0；files 33 passed / 0 failed、tests 472 passed / 0 failed（不跑 11 檔，原因皆為腳本 `EXCLUDED` 既有清單） |
| `npm run typecheck` | exit 0（0 錯誤） |
| `npm run typecheck:electron` | exit 0（0 錯誤） |
| `npx vite build` | exit 0 |
| `npm run verify:helpers` | exit 0，`OK — the installer ships 7 runtime helper(s) listed by name, the same set as the server bundle, with a closed import set`；`_bat-connect-retry.mjs` 在 `package.json` `build.extraResources` filter（第 202 行）與 `scripts/build-server-bundle.mjs` `serverBundleHelperScripts`（第 47 行） |

- 驗證後整合 worktree `status --porcelain` 為空（`dist-electron` 等產物在 ignore 內）。

### 主 checkout 髒檔

- 主 checkout 開工時只有 `_ct-workorders/T1046-feat-shutdown-interrupted-agents-record.md`、`_ct-workorders/T1047-fix-wsl-keepalive-session-end-exit-code.md` 兩個髒檔（T1046 / T1047 並行中，未碰），與 22 個合併檔沒有重疊 → `--ff-only` 不會被擋。

### 遵守的護欄

- 只在整合 worktree 合併；沒有 ff `main`、push、tag、workflow；沒有刪分支 / worktree；沒有 `--force` / `reset --hard` / rebase / stash / `checkout --` / `restore`；git 指令皆帶 `-c core.longpaths=true`；沒有任何非合併 commit；沒有執行 claude / agy、W6、`build:dir`、e2e。
- 主 checkout 只寫本工單檔（`git commit --only`）。

### 遭遇問題

- 無。

### 互動紀錄

- [17:33] 開工（yolo，未向塔台或使用者提問）。

### 後續建議

- 塔台照 `merge-workorder.md` § 收單 SHA 比對五步：模式 ② yolo 條件「驗收全綠且沒有範圍外檔案」中「範圍外檔案」有 1 個（已在 D686 視為授權），是否自動 `--ff-only` 由塔台依斷點 E 決定。
- `main` 自 `base_main_sha` 之後多了 `_ct-workorders/**` commit（含本工單），ff 前需照第 5 步在整合分支再 `merge --no-ff main` 一次（產品樹相同，不必重跑驗收）。
