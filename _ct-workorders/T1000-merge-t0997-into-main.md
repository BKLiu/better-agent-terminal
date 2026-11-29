---
schema_version: 1
schema_kind: workorder
id: T1000
title: "合併 `ct/T0997`（BUG-241：e2e t0787 ⑤ 日誌斷言，只改一個 spec 檔）→ `main`"
type: chore
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: XS
created_at: "2026-11-29T17:25:46+08:00"
updated_at: "2026-11-29T17:25:46+08:00"
target_version: "`0.8.1-pre.7`"
kind: merge
merges:
  - "ct/T0997"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 6bc5eee70616abe6ac171d3c62fd388a4673d3b2
merge_target: main
depends_on: [T0997]
related:
  - "D574；T0997（`f6d09883`，base `e20929cb`，只改 `e2e/t0787-notify-into-blocked-tower.spec.ts`）。`main` 自 base 併入 P4 / BUG-239 / 240（產品前進）→ 判準 1 不成立；`conflicts: []`、範圍外 0"
affects_files:
  - _ct-workorders/T1000-merge-t0997-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T0997`（已存在就停下回報）。衝突 → `merge --abort`，回報 `PARTIAL`。"
  - "🔴 驗收：樹比對（`git diff --name-only <base_main_sha> <merge commit>` 只有 `e2e/t0787-notify-into-blocked-tower.spec.ts`）；整合 worktree 已有依賴就不必重裝（`package-lock.json` 自上次 `npm ci` 起沒變時寫明），否則 `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npx vite build` exit 0；再在隔離實例跑 `e2e/t0787-notify-into-blocked-tower.spec.ts` 全部 passed（fake API，🔴 不碰使用者正在用的安裝版 BAT 與它的 userData）。typecheck 可略（沒有改 `src/` / `electron/`），寫明。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T1000 — 合併 `ct/T0997` → `main`

## 背景

T0997（BUG-241）只改一個 e2e spec 檔。期間 `main` 併入其他產品改動，依規則派本單合併並驗證。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T0997` = `f6d09883dfdd5c6777e1f5c50b91a6bb23076ccd`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T0997 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T0997 BUG-241 t0787 spec log filter" ct/T0997`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對只有一個 spec 檔
- [ ] `npm run test:unit` 第一次完整執行即綠；`npx vite build` exit 0
- [ ] 隔離實例 `t0787` spec 全部 passed

---

## 回報區

（Worker 填寫）
