---
schema_version: 1
schema_kind: workorder
id: T1077
title: "合併 T1075 ＋ T1076 → main（只含 e2e 測試）"
type: chore
status: PENDING
repo: better-agent-terminal
project: "D776 自動驗收"
created_at: "2026-12-09T07:56:00+08:00"
kind: merge
merges:
  - T1075
  - T1076
merge_mode: conflict
integration_worktree: "D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal"
base_main_sha: "193bd052bf4352b1d57689f57a823e7312e99ac5"
merge_target: main
affects_files:
  - e2e/t1066-tower-new-conversation.spec.ts
  - e2e/t1075-acceptance-ui.spec.ts
  - e2e/t1076-font-check-not-linux.spec.ts
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: decision-requiring
memory_overrides:
  - "🔴 只在整合 worktree 工作；不動主 checkout、不動 `ct/T1075` / `ct/T1076` 的 worktree；不 ff `main`、不 push、不 `--force` / `reset --hard` / rebase。Windows 的 git 一律加 `-c core.longpaths=true`。"
  - "🔴 不改產品程式；合併結果只應含上方三個 e2e 檔的變更（相對 `base_main_sha`）。有衝突或需要改測試以外的檔 → 停下回報 `PARTIAL`，不自行擴大範圍。"
  - "🔴 e2e 只用隔離實例（`launchIsolated`）與 fake API；不碰使用者正在用的 BAT；不觸發 GitHub workflow。"
---

# T1077 — 合併 T1075 ＋ T1076 → main

## 元資料

- **合併模式**：② 衝突解決（`merge-tree` 預測無衝突；不能直接合併的原因是 `main` 在派工 base 之後多了 T1074 的 `e2e/fixtures/electron-isolation.ts` 與 `e2e/t1074-reattach-worker-fields.spec.ts`，需要在合併結果上重跑受影響的 e2e）
- **整合 worktree**：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`（detached、乾淨；尚未 `npm ci`）
- **base_main_sha**：`193bd052bf4352b1d57689f57a823e7312e99ac5`

## 任務指令

依 control-tower `references/merge-workorder.md` 的 ② 規則與 § 共同護欄執行。兩個分支合在同一條合併分支：

1. 確認整合 worktree 乾淨 → `switch -c ct-merge/T1075 193bd052bf4352b1d57689f57a823e7312e99ac5`（分支已存在就停下回報）。
2. `merge --no-ff -m "merge(ct): T1075 auto-acceptance UI BUGs and PLAN-073 e2e" ct/T1075`（head 應為 `4f4e1a570ff3a61477001c34af3526742a643425`）。
3. `merge --no-ff -m "merge(ct): T1076 font-check not-linux e2e" ct/T1076`（head 應為 `32325b75a333100b115d33707cffa8745185256d`）。
4. 整合 worktree 內 `npm ci`、`node node_modules/electron/install.js`、`npx vite build`，跑驗收（全部在最終 merge commit 上）：
   - `npm run typecheck`、`npm run typecheck:electron`（基線 0 / 0）
   - e2e：`t1075-acceptance-ui`、`t1076-font-check-not-linux`、`t1074-reattach-worker-fields`、`t1066-tower-new-conversation`（N1～N10）各 1 次；失敗時單獨重跑 1 次再判定
5. 回報區填 merge_commit（兩個）、各自 parent1 / parent2、驗收結果與 SHA、範圍外檔案（相對 `base_main_sha`，`_ct-workorders/**` 不算）。

## 驗收條件

- 兩個 merge commit 的 parent2 分別等於上方兩個 head；最終 head 的變更相對 `base_main_sha` 只有 `affects_files` 三個檔。
- typecheck 0 / 0；四個 e2e 全部通過（或寫明失敗與原因）。

---

## 回報區

- merge_commit：
- 合併 commit 的 parent1 / parent2：
- 驗收結果（跑在哪個 SHA）：
- 範圍外檔案：
- 衝突檔逐一說明：

### 完成狀態

### 回報時間
