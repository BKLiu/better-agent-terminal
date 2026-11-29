---
schema_version: 1
schema_kind: workorder
id: T1008
title: "合併 `ct/T1006`（BUG-244：reload 後「重新開始」不再 fork 兩個 Terminal Server）→ `main`，合併後跑完整驗證與 e2e t1006"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T22:40:34+08:00"
started_at: "2026-11-29T22:42:28+08:00"
updated_at: "2026-11-29T22:42:28+08:00"
target_version: "`0.8.1-pre.8`"
kind: merge
merges:
  - "ct/T1006"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: d1b16ad53f6b721e37994e1e910740427de9273b
merge_target: main
depends_on: [T1006]
related:
  - "D590；T1006（`bfa40ad2`，base `9345705e`）。`main` 自 base 併入 T1003（`ct-merge/T1003` `d763dabf`：`terminal-command-handlers.ts`、`App.tsx`、`WorkspaceView.tsx`、`preload.ts`、`control-tower-launch.ts`、docs、CLAUDE.md）；兩邊共同的檔只有 CLAUDE.md（不同節）；BAT `--worktree-status` `conflicts: []`、範圍外 0"
affects_files:
  - _ct-workorders/T1008-merge-t1006-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1006`（已存在就停下回報）。衝突 → `merge --abort`，回報 `PARTIAL`（建議改模式 ②）。"
  - "🔴 合併後重點檢查：CLAUDE.md 同時有 T1003 的「Antigravity CLI（agy）分頁」P3 補句與 T1006 的「Recovery 提示期間的 `pty:create`」補句；`electron/main.ts` / `electron/pty-manager.ts` 與 `ct/T1006` 相同（`main` 自 base 沒動這兩檔）。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6；並行的 T1007（worktree `ct/T1007`）程序不碰。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
  - "🔴 e2e：merge commit 上 `npx vite build` 後跑 `npx playwright test e2e/t1006-reload-fresh-start.spec.ts`（隔離實例，T1006 已寫好；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）；收尾確認本實例程序與 userData 全清。"
---

# T1008 — 合併 `ct/T1006` → `main`

## 背景

T1006（BUG-244）完成（`bfa40ad2`，base `9345705e`）。期間 `main` 併入 T1003（產品前進），依規則派本單合併並跑完整驗證。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T1006` = `bfa40ad26a058f054216246bee681b029544d842`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1006 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T1006 fresh start after reload no longer forks two servers (BUG-244)" ct/T1006`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對 = T1006 的變更檔；範圍外檔案說明
- [ ] CLAUDE.md 兩邊補句都在
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] e2e `t1006-reload-fresh-start` 9 / 9；收尾乾淨
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

（Worker 填寫）
