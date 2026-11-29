---
schema_version: 1
schema_kind: workorder
id: T1014
title: "合併 `ct/T1013`（BUG-247：agy 分頁縮圖預覽改讀 xterm 畫面）→ `main`，合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T07:22:31+08:00"
started_at: "2026-11-30T07:23:40+08:00"
updated_at: "2026-11-30T07:26:27+08:00"
completed_at: "2026-11-30T07:26:27+08:00"
kind: merge
merges:
  - "ct/T1013"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 998193488a6d467995e47cf185e720b6bbba23e5
merge_target: main
depends_on: [T1013]
related:
  - "D608；T1013（`a256a031`，base `08e8ddaa`）。`main` 自 base 只在 `e2e/manual/`（T1012：`ct610-driver.ts`、`ct610-ctl.mjs`、`README.md`）與 `_ct-workorders/**` 前進，和 T1013 的 9 個變更檔不重疊，所以塔台直接合併判準第 1 條不成立；BAT `--worktree-status` `conflicts: []`、`outOfScopeFiles: []`、`dirty: []`"
affects_files:
  - _ct-workorders/T1014-merge-t1013-into-main.md
renew_count: 0
session_ids:
  - "13517712-af8d-4d1b-a63e-ee9bf260287b"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1013`（已存在就停下回報）。衝突 → `merge --abort`，回報 `PARTIAL`（建議改模式 ②）。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6、不跑 e2e。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T1014 — 合併 `ct/T1013` → `main`

## 背景

T1013（BUG-247，U-111：D）完成（`a256a031`，base `08e8ddaa`）。期間 `main` 併入 T1012 的 `e2e/manual/` 改動（產品檔前進，與 T1013 不重疊），依規則派本單合併並跑完整驗證（D608）。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T1013` = `a256a031a506bc4c824f1b2c288e900061c249dd`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1013 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T1013 agy tabs preview their xterm screen (BUG-247)" ct/T1013`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對：merge commit 對 `base_main_sha` 的差異 = T1013 的 9 個變更檔；`e2e/manual/` 三個檔保持 `main` 的版本
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **模式**：① `mechanical`（無衝突）
- **merge commit**：`99a8b1ce475cbebf5b98e5c4aeb51a6b60be3b6e`（分支 `ct-merge/T1013`，整合 worktree）
- **parent1**：`998193488a6d467995e47cf185e720b6bbba23e5`（= `base_main_sha`）
- **parent2**：`a256a031a506bc4c824f1b2c288e900061c249dd`（= `ct/T1013`）
- **驗收 SHA**：`99a8b1ce`（= merge commit；驗收後 `HEAD` 未變、worktree 乾淨）
- **session_id**：13517712-af8d-4d1b-a63e-ee9bf260287b

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`。C-1：工單在 `REPO_ROOT` 下。C-3：`affects_files` 只有 `_ct-workorders/**` → 不適用。C-2：無 `branch` 欄位。
- `CT_HOME` 未設（非隔離派工）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。

### 開工檢查

- 整合 worktree `git status --porcelain` 為空（原本 detached 在 `b73a8463`）。
- `ct/T1013` = `a256a031a506bc4c824f1b2c288e900061c249dd` ✅
- `main` = `bb4ceb2f`，`998193488..main` 只有 `_ct-workorders/**`（`T1014-…md`、`_bug-tracker.md`、`_decision-log.md`、`_insights/session-stats/2026-11.json`、`_tower-state.md`）✅
- `ct-merge/T1013` 不存在 ✅

### 驗收結果

- [x] 樹比對：`git diff --name-only 998193488 99a8b1ce` = 9 個檔，與 `git diff --name-only 08e8ddaa ct/T1013` 完全相同（`CLAUDE.md`、`docs/agent-guide/thumbnail-preview.md`、`src/components/TerminalPanel.tsx`、`src/components/TerminalThumbnail.tsx`、`src/components/__tests__/terminal-thumbnail-screen-preview.test.tsx`、`src/lib/__tests__/fixtures/agy-1.5.20-conpty-redraw.json`、`src/lib/__tests__/terminal-screen-preview.test.ts`、`src/lib/terminal-screen-preview.ts`、`src/lib/thumbnail-preview.ts`）；`git diff main 99a8b1ce -- e2e/manual/` 為空（三個檔保持 `main` 版本）。
- [x] `npm ci` exit 0（結尾 `electron-winstaller` install script 被擋的警告屬預期，CLAUDE.md「npm 12 install scripts」）。
- [x] `npm run test:unit` 第一次完整執行即綠：Test Files 559 passed | 3 skipped (562)；Tests 9975 passed | 41 skipped (10016)；64.12 s。
- [x] `npm run typecheck` exit 0，`error TS` 0 筆。
- [x] `npm run typecheck:electron` exit 0，`error TS` 0 筆。
- [x] `npx vite build` exit 0。
- [x] 主 checkout `git status --porcelain` 為空，沒有與合併檔重疊的髒檔。`main` 目前 = `00f9951d`（本工單 IN_PROGRESS commit），`998193488..main` 仍只有 `_ct-workorders/**` → 塔台 ff 前需依收單 SHA 比對第 5 步在整合分支再 `merge --no-ff main` 一次（產品樹相同）。

### 範圍外檔案

- 無（合併結果相對 `base_main_sha` 的變更 = T1013 的 9 個檔）。

### 遵守的護欄

- 只在整合 worktree 做合併；未 ff `main`、未 push、未建 tag、未觸發 workflow、未刪分支；未用 `--force` / `reset --hard` / rebase / stash / `checkout --` / `restore`。主 checkout 只寫本工單檔。git 指令皆帶 `-c core.longpaths=true`。未執行 claude / agy、未跑 W6、未跑 e2e。

### Commit

- `00f9951d`：工單 IN_PROGRESS（主 checkout）。
- `99a8b1ce`：merge commit（整合 worktree，分支 `ct-merge/T1013`）。
- 收尾：本工單回報 commit（主 checkout）。

### 遭遇問題

- 無。

### 互動紀錄

- 無（yolo，未提問）。
