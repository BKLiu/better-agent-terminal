---
schema_version: 1
schema_kind: workorder
id: T1048
title: "合併 `ct/T1045`（BUG-261 / 262）、`ct/T1044`（BUG-260）→ `main`，合併後跑完整驗證"
type: chore
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-12-03T17:32:21+08:00"
updated_at: "2026-12-03T17:32:21+08:00"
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
