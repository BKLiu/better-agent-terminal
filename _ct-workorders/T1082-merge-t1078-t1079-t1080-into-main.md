---
schema_version: 1
schema_kind: workorder
id: T1082
title: "合併 T1078 ＋ T1079 ＋ T1080 → main（BUG-266 修正、BUG-267 / 268 spec 修正）"
type: chore
status: IN_PROGRESS
started_at: "2026-12-09T08:10:41+08:00"
updated_at: "2026-12-09T08:10:41+08:00"
repo: better-agent-terminal
project: "BUG-266 / 267 / 268"
created_at: "2026-12-09T08:09:47+08:00"
kind: merge
merges:
  - T1078
  - T1079
  - T1080
merge_mode: conflict
integration_worktree: "D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal"
base_main_sha: "2ea82f1d97c81f956e29fe859668768ce705166c"
merge_target: main
affects_files:
  - CLAUDE.md
  - docs/agent-guide/remote-tower-notify.md
  - docs/agent-guide/claude-agent-sdk-cli.md
  - docs/agent-guide/linux-ci-acceptance.md
  - e2e/t1074-reattach-worker-fields.spec.ts
  - e2e/v072-pre6-claude-panel.spec.ts
  - e2e/linux/t0806-pty-fd-inheritance.spec.ts
  - electron/__tests__/rebuilt-worker-reattached-tower.test.ts
  - electron/__tests__/claude-send-during-turn.test.ts
  - electron/handlers/pty.ts
  - electron/main.ts
  - electron/panel-worker-role.ts
  - electron/pty-manager.ts
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: decision-requiring
memory_overrides:
  - "🔴 只在整合 worktree 工作；不動主 checkout、不動 `ct/T1078` / `ct/T1079` / `ct/T1080` 的 worktree；不 ff `main`、不 push、不 `--force` / `reset --hard` / rebase。Windows 的 git 一律加 `-c core.longpaths=true`。"
  - "🔴 不改程式；有衝突或需要改 `affects_files` 以外的檔 → 停下回報 `PARTIAL`，不自行擴大範圍。"
  - "🔴 e2e 只用隔離實例與 fake API；不碰使用者正在用的 BAT；不觸發 GitHub workflow。"
---

# T1082 — 合併 T1078 ＋ T1079 ＋ T1080 → main

## 元資料

- **合併模式**：② 衝突解決（三個分支檔案互不重疊，各自與 `main` 的 `merge-tree` 無衝突；不能直接合併是因 `main` 在派工 base `08bb6a15` 之後多了 T1075 / T1076 的 e2e，要在合併結果上重跑驗收）
- **整合 worktree**：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`（detached、乾淨；T1077 已 `npm ci`，`package-lock.json` 未變可沿用，變了就重跑 `npm ci`）
- **base_main_sha**：`2ea82f1d97c81f956e29fe859668768ce705166c`

## 任務指令

依 control-tower `references/merge-workorder.md` 的 ② 規則與 § 共同護欄執行，三個分支合在同一條合併分支：

1. 確認整合 worktree 乾淨 → `switch -c ct-merge/T1078 2ea82f1d97c81f956e29fe859668768ce705166c`（分支已存在就停下回報）。
2. 依序 `merge --no-ff`：
   - `ct/T1078`（head 應為 `2af62bbd866369809fc6ae461c6049a0f3437f96`）：`merge(ct): T1078 rebind rebuilt Worker to reattached Tower (BUG-266)`
   - `ct/T1079`（head 應為 `6a72ff283518a17cf6d32e5e9e99e56f607c8121`）：`merge(ct): T1079 panel fold lifecycle spec race (BUG-267)`
   - `ct/T1080`（head 應為 `ef35f9af9cd5fc12bdb11f46776f168dcf64a5de`）：`merge(ct): T1080 t0806 answers Recovery after reload (BUG-268)`
3. `npx vite build` 後在最終 merge commit 上跑驗收：
   - `npm run typecheck`、`npm run typecheck:electron`（基線 0 / 0）
   - `npm run test:unit`（全過，記數量）
   - e2e（隔離實例）：`t1074-reattach-worker-fields`（R1～R6）、`v072-pre6-claude-panel`（全部案例）、`t1066-tower-new-conversation`（N1～N10，T1078 改了 pty handler）各 1 次；失敗時單獨重跑 1 次再判定
   - `e2e/linux/*.ts` 型別檢查（T1080 回報區的 `npx tsc --noEmit … e2e/linux/*.ts` 指令）
4. 回報區填三個 merge commit 與各自 parent1 / parent2、驗收結果與 SHA、範圍外檔案（相對 `base_main_sha`，`_ct-workorders/**` 不算）。

## 驗收條件

- 三個 merge commit 的 parent2 分別等於上方三個 head；最終 head 的變更相對 `base_main_sha` 只在 `affects_files` 內。
- typecheck 0 / 0；`test:unit` 全過；三個 e2e 與 e2e/linux 型別檢查通過（或寫明失敗與原因）。

---

## 回報區

- merge_commit：
- 合併 commit 的 parent1 / parent2：
- 驗收結果（跑在哪個 SHA）：
- 範圍外檔案：
- 衝突檔逐一說明：

### 完成狀態

### 回報時間
