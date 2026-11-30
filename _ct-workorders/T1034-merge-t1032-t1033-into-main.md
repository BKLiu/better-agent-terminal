---
schema_version: 1
schema_kind: workorder
id: T1034
title: "合併 `ct/T1032`（BUG-251）、`ct/T1033`（BUG-252）→ `main`，合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T13:48:44+08:00"
started_at: "2026-11-30T13:49:55+08:00"
updated_at: "2026-11-30T13:53:37+08:00"
completed_at: "2026-11-30T13:53:37+08:00"
kind: merge
merges:
  - "ct/T1032"
  - "ct/T1033"
merge_mode: conflict
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 6b969212f5179bc265e67a4a4a0dc63f48602d32
merge_target: main
depends_on: [T1032, T1033]
related:
  - "D656。`ct/T1032` `86e6de72`（`electron/__tests__/exited-pty-release.test.ts`、`docs/agent-guide/pty-process-tree.md`）、`ct/T1033` `45df8748`（`electron/__tests__/pty-spawn-fd-guard-linux.test.ts`），base 皆 `e7f63c8f`；各自 `outOfScopeFiles: []`、`conflicts: []`、`dirty: []`，`main` 自 base 只多 `_ct-workorders/**`，兩兩 `merge-tree` 無衝突。兩條一起合，第二條的判準第 1 條不成立 → 本單合併並跑一次完整驗證。"
affects_files:
  - _ct-workorders/T1034-merge-t1032-t1033-into-main.md
renew_count: 0
session_ids:
  - "87e6a93a-2d0b-4f67-a1a8-a00a155bc707"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ②（`conflict`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1034`（已存在就停下回報）。依序 `--no-ff` 合併 `ct/T1032`、`ct/T1033`；預期無衝突，有衝突照模式 ② 回報；超出衝突解決 → `PARTIAL`（建議模式 ③），不自行移植。範圍外檔案（相對 `base_main_sha`、不在兩單 `affects_files`、`_ct-workorders/**` 除外）列出，預期無。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支、不刪 worktree；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6、不跑 e2e、不跑 `build:dir`。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T1034 — 合併 `ct/T1032`、`ct/T1033` → `main`

## 背景

發 `0.8.2-pre.2` 前先修的兩個測試偶發（BUG-251：ping 輸出讓 node-pty 晚發 `pty:exit`；BUG-252：Linux fd 測試把暫時 fd 算成繼承）都完成，派本單一起合併並跑一次完整驗證（D656）。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T1032` = `86e6de72a7864c870236c2bdf87f0c5772a7c319`、`ct/T1033` = `45df8748a330b01f83f47d8ec259569b003bf8d6`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1034 <base_main_sha>`。
3. 依序：
   - `merge --no-ff -m "merge(ct): T1032 exited-pty-release test no longer waits on ping output" ct/T1032`
   - `merge --no-ff -m "merge(ct): T1033 fd guard Linux test ignores fds closed before readlink" ct/T1033`

## 驗收（跑在最後一個 merge commit，回報 SHA 與兩個 merge commit 的 parent1 / parent2）

- [ ] 樹比對：最終 commit 對 `base_main_sha` 的產品檔差異 = 兩分支變更檔聯集（3 檔）
- [ ] 範圍外檔案（預期無）
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 完整執行（附數字；第一次不全綠時照實寫，偶發逾時單檔重跑並說明是否已知：`docker-bundle-volume`、`headless-blocked-state-e2e`）；`npx vitest run electron/__tests__/exited-pty-release.test.ts` 再單獨跑 3 次；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0；`npm run verify:helpers` OK
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

### 完成狀態

- **狀態**：DONE（合併完成、無衝突、無範圍外檔案、驗收全綠）
- **session_id**：87e6a93a-2d0b-4f67-a1a8-a00a155bc707

### 落點檢查

- 結果：PASS
- C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（主 checkout，`CT_HOME` 未設）
- C-1：工單在主 checkout `_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 只有 `_ct-workorders/**` → not applicable
- C-2：工單無 `branch` 欄位 → 略過
- `BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 開工確認（任務指令 1）

- 整合 worktree `status --porcelain` 為空，原本 detached 在 `f7d24f2f`（上次 T1031 合併留下）；`ct-merge/T1034` 不存在
- `ct/T1032` = `86e6de72a7864c870236c2bdf87f0c5772a7c319` ✅、`ct/T1033` = `45df8748a330b01f83f47d8ec259569b003bf8d6` ✅，兩者 merge-base 與 `main` 皆 `e7f63c8f`
- `main` = `2bf3e7d3`，相對 `base_main_sha` `6b969212` 只多 `_ct-workorders/`（`T1034-…`、`_bug-tracker.md`、`_decision-log.md`、`_tower-state.md`）✅

### 合併結果

| 合併 | merge commit | parent1 | parent2 | 衝突 |
|---|---|---|---|---|
| `ct/T1032` | `3a80568d6ce82474f3fd591d6649dc60afb24b7e` | `6b969212f5179bc265e67a4a4a0dc63f48602d32` | `86e6de72a7864c870236c2bdf87f0c5772a7c319` | 無 |
| `ct/T1033` | `45c42d230cb2bd6fb658c06b9227ff2656339310` | `3a80568d6ce82474f3fd591d6649dc60afb24b7e` | `45df8748a330b01f83f47d8ec259569b003bf8d6` | 無 |

- 合併分支：`ct-merge/T1034`（整合 worktree `D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`），head = `45c42d230cb2bd6fb658c06b9227ff2656339310`
- 衝突檔：無（兩次皆 ort 策略直接完成）
- 驗收 SHA：`45c42d230cb2bd6fb658c06b9227ff2656339310` = 最後一個 merge commit
- 驗收後整合 worktree `status --porcelain` 為空

### 驗收

- [x] 樹比對：`git diff --name-only 6b969212 45c42d23` = `docs/agent-guide/pty-process-tree.md`、`electron/__tests__/exited-pty-release.test.ts`、`electron/__tests__/pty-spawn-fd-guard-linux.test.ts`（3 檔）= 兩分支相對 base `e7f63c8f` 變更檔聯集
- [x] 範圍外檔案：無（3 檔皆在 T1032 / T1033 `affects_files` 內）
- [x] `npm ci`：exit 0（749 packages；`electron-winstaller` install script 未放行屬預期）
- [x] `npm run test:unit`（第一次完整執行即全綠）：Test Files 573 passed | 2 skipped (575)；Tests 10143 passed | 42 skipped (10185)；70.10 s；exit 0。`docker-bundle-volume`、`headless-blocked-state-e2e` 未逾時，無需重跑
- [x] `npx vitest run electron/__tests__/exited-pty-release.test.ts` 單獨 3 次：22 / 22 passed ×3（18.03 s / 17.79 s / 17.80 s），exit 0
- [x] `npm run typecheck` = 0（exit 0、無錯誤）
- [x] `npm run typecheck:electron` = 0（exit 0、無錯誤）
- [x] `npx vite build` exit 0
- [x] `npm run verify:helpers` OK（6 個 helper，與 server bundle 同一組）
- [x] 主 checkout 沒有髒檔（`status --porcelain` 為空），與合併檔無重疊

### 異動檔案

- 主 checkout：只有本工單檔
- 整合 worktree：分支 `ct-merge/T1034` 兩個 merge commit；未 ff `main`、未 push、未建 tag、未刪分支 / worktree

### 遭遇問題

- 無

### 後續建議

- yolo：驗收全綠且沒有範圍外檔案 → 符合模式 ② 塔台自動 `git -C <主 checkout> merge --ff-only ct-merge/T1034` 的條件（`main` 目前多出的 `_ct-workorders/**` commit 需塔台依 § 收單 SHA 比對處理，例：先把 `main` 併入合併分支或以塔台慣用方式處理）

### 互動紀錄

- 無（yolo，未向塔台提問）

