---
schema_version: 1
schema_kind: workorder
id: T0991
title: "合併 `ct/T0988`（PLAN-071 P2：agy plugin、OSC 狀態、session id）→ `main`，合併後跑完整驗證"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T16:26:52+08:00"
updated_at: "2026-11-29T16:27:55+08:00"
started_at: "2026-11-29T16:27:55+08:00"
target_version: "`0.8.1-pre.7`"
kind: merge
merges:
  - "ct/T0988"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 5afae377c88044be40b2b91c1c999e70be84a514
merge_target: main
depends_on: [T0988]
related:
  - "D559；T0988（`590e2cfd`，base `b111d678`，49 檔）；`main` 自 base 起併入 T0989 / T0990（新分頁選單：`ThumbnailBar.tsx`、三個語系檔、`CLAUDE.md`、`docs/agent-guide/claude-session-name.md`、選單測試），與 T0988 同動語系檔、CLAUDE.md、`claude-session-name.md` → 判準 1 不成立，派本單。BAT `--worktree-status` `conflicts: []`（git merge-tree 無衝突）"
affects_files:
  - _ct-workorders/T0991-merge-t0988-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T0988`（已存在就停下回報）。出現衝突 → `merge --abort`，回報 `PARTIAL`（建議改模式 ②），不自行解衝突。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔（`git -C <主 checkout> commit --only _ct-workorders/T0991-merge-t0988-into-main.md`）。Windows 的 git 指令一律加 `-c core.longpaths=true`。"
  - "🔴 合併後重點檢查（兩邊同動的檔）：三個語系檔是合法 JSON、T0989 的 `terminal.addMenuRecommended` 與 T0988 新增的 key 都在；`CLAUDE.md` 的「Claude 分頁的 session 名稱」節同時有 T0990 的入口位置描述與 T0988 新增的句子；`docs/agent-guide/claude-session-name.md` 同理。"
  - "🔴 不執行 agy、不跑任何實機（本單只驗合併後的樹）。公開 repo（D176）。yolo：不得問使用者，判讀問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0991 — 合併 `ct/T0988` → `main`

## 背景

T0988（PLAN-071 P2）完成（`590e2cfd`，base `b111d678`）。期間 `main` 併入 T0989 / T0990（新分頁選單），兩邊同動語系檔、`CLAUDE.md`、`docs/agent-guide/claude-session-name.md`；git merge-tree 判定無衝突，但產品檔已前進，塔台直接合併判準第 1 條不成立，依規則派本單在整合 worktree 合併並跑完整驗證。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T0988` = `590e2cfd9190655dbd6050d603da8eabbde76265`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T0988 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T0988 agy plugin, OSC state, session id (PLAN-071 P2)" ct/T0988`。
4. 出現任何衝突 → `git merge --abort`，停下回報 `PARTIAL`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對：`git diff --name-only <base_main_sha> <merge commit>` = T0988 的變更檔（49 檔）；其他檔算範圍外，照實回報
- [ ] 同動檔重點檢查（見 memory_overrides 第 3 點）
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

（Worker 填寫）
