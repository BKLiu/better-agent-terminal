---
schema_version: 1
schema_kind: workorder
id: T0994
title: "合併 `ct/T0992`（PLAN-071 P3：agy Worker 派工）→ `main`，合併後跑完整驗證"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T16:52:50+08:00"
started_at: "2026-11-29T16:53:51+08:00"
updated_at: "2026-11-29T16:53:51+08:00"
target_version: "`0.8.1-pre.7`"
kind: merge
merges:
  - "ct/T0992"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: a44616d2ac822aaf20c6abc7f5d8a4db61c3d4b4
merge_target: main
depends_on: [T0992]
related:
  - "D562；T0992（`d5d1bfb2`，base `e307b65a`，16 檔）。BAT `--worktree-status`：`main` 自 base 只在 `_ct-workorders/**` 前進、`conflicts: []`、dirty 0，但 `outOfScopeFiles` = `src/App.tsx`、`src/types/ct-config-sources.ts`（H-9 (b)(c) 的呼叫點與型別，工單 `affects_files` 沒列）→ 判準 3 不成立，派本單"
affects_files:
  - _ct-workorders/T0994-merge-t0992-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T0992`（已存在就停下回報）。出現衝突 → `merge --abort`，回報 `PARTIAL`（建議改模式 ②），不自行解衝突。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔（`git -C <主 checkout> commit --only _ct-workorders/T0994-merge-t0992-into-main.md`）。Windows 的 git 指令一律加 `-c core.longpaths=true`。"
  - "🔴 範圍外檔案逐一說明：`src/App.tsx`、`src/types/ct-config-sources.ts` 的改動內容（diff 摘要）與是否只服務 H-9 (b)(c)（面板一鍵派工多傳 cwd、`CtInstalls.antigravity?` 選填鍵）；有其他改動照實回報。"
  - "🔴 不執行 agy、不跑任何實機（本單只驗合併後的樹）。公開 repo（D176）。yolo：不得問使用者，判讀問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0994 — 合併 `ct/T0992` → `main`

## 背景

T0992（PLAN-071 P3）完成（`d5d1bfb2`，base `e307b65a`）。`main` 只在 `_ct-workorders/**` 前進、無衝突，但改到工單 `affects_files` 沒列的 `src/App.tsx`、`src/types/ct-config-sources.ts`（H-9 的呼叫點與型別），塔台直接合併判準第 3 條不成立，依規則派本單合併、驗證並說明範圍外檔案。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T0992` = `d5d1bfb2c9f3c1d5815bd2c49b32460f090cec87`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T0992 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T0992 agy Worker dispatch (PLAN-071 P3)" ct/T0992`。
4. 出現任何衝突 → `git merge --abort`，停下回報 `PARTIAL`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對：`git diff --name-only <base_main_sha> <merge commit>` = T0992 的 16 檔；範圍外檔案逐一說明
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

（Worker 填寫）
