---
schema_version: 1
schema_kind: workorder
id: T1083
title: "合併 T1081 → main（agy 塔台長形題號 opt-in e2e）"
type: chore
status: PENDING
repo: better-agent-terminal
project: "CT 協作測試（CT D1153）"
created_at: "2026-12-09T08:29:31+08:00"
kind: merge
merges:
  - T1081
merge_mode: conflict
integration_worktree: "D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal"
base_main_sha: "4df006b9f03e16b5662ef67a2d43ac1f54a2a82a"
merge_target: main
affects_files:
  - e2e/t1081-agy-tower-prefix.spec.ts
  - e2e/fixtures/agy-transcript.ts
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: decision-requiring
memory_overrides:
  - "🔴 只在整合 worktree 工作；不動主 checkout、不動 `ct/T1081` 的 worktree；不 ff `main`、不 push、不 `--force` / `reset --hard` / rebase。Windows 的 git 一律加 `-c core.longpaths=true`。"
  - "🔴 不改程式；有衝突或需要改 `affects_files` 以外的檔 → 停下回報 `PARTIAL`。"
  - "🔴 不要設 `T1081_RUN`（不跑真 agy、不動 `ct681-accept/`）；不碰使用者正在用的 BAT；不觸發 GitHub workflow。"
---

# T1083 — 合併 T1081 → main

## 元資料

- **合併模式**：② 衝突解決（只新增兩個檔、`merge-tree` 無衝突；不能直接合併是因 `main` 在派工 base `15e8b5ff` 之後有 e2e 與產品變更）
- **整合 worktree**：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`（detached、乾淨；已 `npm ci`，`package-lock.json` 變了才重跑）
- **base_main_sha**：`4df006b9f03e16b5662ef67a2d43ac1f54a2a82a`

## 任務指令

依 control-tower `references/merge-workorder.md` 的 ② 規則與 § 共同護欄：

1. 確認整合 worktree 乾淨 → `switch -c ct-merge/T1081 4df006b9f03e16b5662ef67a2d43ac1f54a2a82a`（分支已存在就停下回報）。
2. `merge --no-ff -m "merge(ct): T1081 agy tower long-form ids opt-in e2e" ct/T1081`（head 應為 `a1540d9a1031b7ba2a5b16784876c63ebd081595`）。
3. 在 merge commit 上驗收：`npm run typecheck`、`npm run typecheck:electron`（0 / 0）；T1081 回報區的 `npx tsc --noEmit --strict …`（spec＋fixture）無錯；`npx playwright test e2e/t1081-agy-tower-prefix.spec.ts`（未設 `T1081_RUN`）= 1 skipped；`npx playwright test --list` 不報錯。
4. 回報區填 merge commit、parent1 / parent2、驗收結果與 SHA、範圍外檔案。

## 驗收條件

- parent2 = `ct/T1081` head；變更相對 `base_main_sha` 只有 `affects_files` 兩個檔。
- typecheck 0 / 0；spec 型別檢查無錯；預設 skip。

---

## 回報區

- merge_commit：
- 合併 commit 的 parent1 / parent2：
- 驗收結果（跑在哪個 SHA）：
- 範圍外檔案：
- 衝突檔逐一說明：

### 完成狀態

### 回報時間
