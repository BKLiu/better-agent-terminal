---
schema_version: 1
schema_kind: workorder
id: T1014
title: "合併 `ct/T1013`（BUG-247：agy 分頁縮圖預覽改讀 xterm 畫面）→ `main`，合併後跑完整驗證"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T07:22:31+08:00"
started_at: "2026-11-30T07:23:40+08:00"
updated_at: "2026-11-30T07:23:40+08:00"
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
session_ids: []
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
