---
schema_version: 1
schema_kind: workorder
id: T1082
title: "合併 T1078 ＋ T1079 ＋ T1080 → main（BUG-266 修正、BUG-267 / 268 spec 修正）"
type: chore
status: DONE
started_at: "2026-12-09T08:10:41+08:00"
updated_at: "2026-12-09T08:20:42+08:00"
completed_at: "2026-12-09T08:20:42+08:00"
session_ids:
  - "3d3b6f47-6b22-4055-b09a-f1a13f672b47"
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

- 合併分支：`ct-merge/T1078`（整合 worktree，從 `base_main_sha` `2ea82f1d` 開出；開工前 `status --porcelain` 為空、分支原本不存在；三個 `ct/T####` head 與工單所列相同）
- merge_commit（依序）：
  1. `264c6897a969cdb1a6e5034c056941dd00e85ebb`：`merge(ct): T1078 rebind rebuilt Worker to reattached Tower (BUG-266)`
  2. `87137e22ec494814eaa0e701fa43ee6f9342a341`：`merge(ct): T1079 panel fold lifecycle spec race (BUG-267)`
  3. `e801a3225be89e63f47a7fb2e99971eb0f856ede`：`merge(ct): T1080 t0806 answers Recovery after reload (BUG-268)`（最終 head）
- 合併 commit 的 parent1 / parent2：
  1. `264c6897`：parent1 `2ea82f1d97c81f956e29fe859668768ce705166c`（base_main_sha）／parent2 `2af62bbd866369809fc6ae461c6049a0f3437f96`（= `ct/T1078` head ✅）
  2. `87137e22`：parent1 `264c6897a969cdb1a6e5034c056941dd00e85ebb`／parent2 `6a72ff283518a17cf6d32e5e9e99e56f607c8121`（= `ct/T1079` head ✅）
  3. `e801a322`：parent1 `87137e22ec494814eaa0e701fa43ee6f9342a341`／parent2 `ef35f9af9cd5fc12bdb11f46776f168dcf64a5de`（= `ct/T1080` head ✅）
- 驗收結果（全部跑在 `e801a3225be89e63f47a7fb2e99971eb0f856ede`，= 最終 merge commit；`package-lock.json` 相對 worktree 原 HEAD 未變，沿用 T1077 的 `npm ci`）：
  - `npx vite build`：exit 0
  - `npm run typecheck`：exit 0（0 個 error）；`npm run typecheck:electron`：exit 0（0 個 error）
  - `npm run test:unit`：exit 0，Test Files 613 passed ｜ 2 skipped（615），Tests 10977 passed ｜ 44 skipped（11021），67.8 s
  - e2e（隔離實例，各 1 次，皆第一次就通過、未重跑）：
    - `e2e/t1074-reattach-worker-fields.spec.ts`：`1 passed`（1.2 m）；R1～R6 全有輸出且通過。R4 兩個 Worker 皆 `saved helper Worker → created=false`；R6 W3 PTY pid 40832 → 19356、重建後綁接回的塔台，`bat-notify` → 塔台 exit 0；R5 拒絕連線重試 exit 0（7103 ms，重試 3 次），accepted-then-closed exit 1、0 次重試
    - `e2e/v072-pre6-claude-panel.spec.ts`：`2 passed`（37.6 s）；① ② ③ ④ ⑤ ⑥ ⑥b ⑦ ⑦b ⑦c ⑦d ⑦e ⑦f ⑧ ⑨ ⑩ ⑪ ⑫ 全 PASS，⑥b lifecycle `["queued","started","completed"]`
    - `e2e/t1066-tower-new-conversation.spec.ts`：`1 passed`（5.4 m）；N1～N9、N10a、N10b 全 PASS
  - `e2e/linux/*.ts` 型別檢查（T1080 回報區指令 `npx tsc --noEmit --skipLibCheck --strict --target ES2022 --module esnext --moduleResolution bundler --types node --esModuleInterop e2e/linux/*.ts`，TypeScript 5.9.3）：exit 0
- 範圍外檔案：無（`git diff --name-only 2ea82f1d e801a322` 共 13 檔，全部在 `affects_files` 內；`_ct-workorders/**` 也沒有變更）
- 衝突檔逐一說明：無衝突（三次 `merge --no-ff` 都自動完成，沒有手動解衝突）
- 收尾狀態：整合 worktree 乾淨（`status --porcelain` 為空），停在 `ct-merge/T1078`；未 ff `main`、未 push、未動主 checkout 的產品檔與三個 `ct/T####` worktree。驗收輸出的暫存 log 放在整合 worktree 上層，已刪除

### 互動紀錄

- 無（yolo，沒有向塔台提問；執行中沒有讀到 `## 塔台補充（…）` 段落）

### 完成狀態

- **狀態**：DONE（三個分支合併完成，驗收全綠，沒有範圍外檔案）
- **session_id**：3d3b6f47-6b22-4055-b09a-f1a13f672b47
- **落點檢查**：PASS（C-0 `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 工單在主 checkout 之下；C-2 工單沒有 `branch` 欄位；C-3 `affects_files` 前 5 項皆存在）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`；`CT_HOME` 未設定（不是 worktree 派工，合併在工單指定的整合 worktree 進行）
- **commit**：開工 `568956f4`（只含本工單）；整合分支的三個 merge commit 見上方；本回報以一個只含本工單的 commit 提交到主 checkout

### 回報時間

- 2026-12-09T08:20:14+08:00
