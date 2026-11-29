---
schema_version: 1
schema_kind: workorder
id: T1001
title: "合併 `ct/T0998`（指揮塔四頁籤標題 tooltip＋精簡 YAML 表格）→ `main`，合併後跑完整驗證"
type: chore
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T17:39:09+08:00"
updated_at: "2026-11-29T17:39:09+08:00"
target_version: "`0.8.1-pre.7`"
kind: merge
merges:
  - "ct/T0998"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: b4cf44988dd221b6371740ea76ea252ffca2417f
merge_target: main
depends_on: [T0998]
related:
  - "D578；T0998（`1daa0c8b`，base `e0c4559f`）。`main` 自 base 併入 P4 / BUG-239 / 240 / 241（產品前進）；兩邊可能同動語系檔、`src/types/control-tower.ts`、`ControlTowerPanel.tsx`；BAT `--worktree-status` `conflicts: []`、範圍外 0"
affects_files:
  - _ct-workorders/T1001-merge-t0998-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T0998`（已存在就停下回報）。衝突 → `merge --abort`，回報 `PARTIAL`（建議改模式 ②）。"
  - "🔴 合併後重點檢查：三個語系檔是合法 JSON、T0998 的 `controlTower.frontmatter.*` 與 P4 / 其他單的新 key 都在。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T1001 — 合併 `ct/T0998` → `main`

## 背景

T0998（四頁籤 tooltip＋精簡表格）完成（`1daa0c8b`，base `e0c4559f`）。期間 `main` 併入其他產品改動，依規則派本單合併並跑完整驗證。這是發 `0.8.1-pre.7` 前最後一張合併（D575）。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T0998` = `1daa0c8b9b92da1cf405c4c9a822efb70c3ed595`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T0998 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T0998 card title tooltip and short frontmatter table" ct/T0998`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對 = T0998 的變更檔；範圍外檔案說明
- [ ] 語系檔檢查
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

（Worker 填寫）
