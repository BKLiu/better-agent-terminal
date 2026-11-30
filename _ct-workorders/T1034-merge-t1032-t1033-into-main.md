---
schema_version: 1
schema_kind: workorder
id: T1034
title: "合併 `ct/T1032`（BUG-251）、`ct/T1033`（BUG-252）→ `main`，合併後跑完整驗證"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T13:48:44+08:00"
started_at: "2026-11-30T13:49:55+08:00"
updated_at: "2026-11-30T13:49:55+08:00"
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
session_ids: []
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

