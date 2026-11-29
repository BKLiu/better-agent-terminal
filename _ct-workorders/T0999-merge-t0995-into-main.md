---
schema_version: 1
schema_kind: workorder
id: T0999
title: "合併 `ct/T0995`（BUG-239 不繼承 Claude session 身分 env、BUG-240 面板派工 `MSYS_NO_PATHCONV`）→ `main`，合併後跑完整驗證"
type: chore
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T17:20:34+08:00"
updated_at: "2026-11-29T17:20:34+08:00"
target_version: "`0.8.1-pre.7`"
kind: merge
merges:
  - "ct/T0995"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 5f7c41b009d3ceb14e9cd4039f2f9f146c5d35a3
merge_target: main
depends_on: [T0995]
related:
  - "D571；T0995（`2f156c5f`，base `726266fe`）。`main` 自 base 併入 P4（T0993 經 T0996），兩邊可能同動 `WorkspaceView.tsx`、`pty-manager.ts`、`main.ts`、`headless-entry.ts`、CLAUDE.md、`docs/agent-guide/antigravity-cli.md`；BAT `--worktree-status` `conflicts: []`；範圍外 `src/utils/__tests__/control-tower-dispatch-env-bug240.test.ts`（測試檔）"
affects_files:
  - _ct-workorders/T0999-merge-t0995-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T0995`（已存在就停下回報）。出現衝突 → `merge --abort`，回報 `PARTIAL`（建議改模式 ②），不自行解衝突。"
  - "🔴 合併後重點檢查兩邊同動的檔：`src/components/WorkspaceView.tsx`（T0995 四個面板派工呼叫點的 `controlTowerDispatchEnv`、T0993 的 agy 塔台入口都在）、`electron/pty-manager.ts`（T0995 `dropInheritedEnv` 與 T0993 的 agy OSC / 回合訊息都在）、`electron/main.ts` / `electron/remote/headless-entry.ts`、CLAUDE.md、`docs/agent-guide/antigravity-cli.md`。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔（`git -C <主 checkout> commit --only _ct-workorders/T0999-merge-t0995-into-main.md`）。Windows 的 git 指令一律加 `-c core.longpaths=true`。"
  - "🔴 不執行 claude / agy、不跑實機；🔴 不在開發機跑 W6 / 安裝程式（BUG-239 改到 Terminal Server，W6 由塔台在 GitHub runner 排）。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T0999 — 合併 `ct/T0995` → `main`

## 背景

T0995（BUG-239 / BUG-240）完成（`2f156c5f`，base `726266fe`）。期間 P4 已併入 `main`，產品檔前進；git 判定無衝突，依規則派本單合併並跑完整驗證。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T0995` = `2f156c5f5969c06514df17f0b2bab397384f04b0`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T0995 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T0995 BUG-239 / BUG-240" ct/T0995`。衝突 → `merge --abort`，回報 `PARTIAL`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對：`git diff --name-only <base_main_sha> <merge commit>` = T0995 的變更檔；範圍外檔案說明
- [ ] 同動檔重點檢查
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

（Worker 填寫）
