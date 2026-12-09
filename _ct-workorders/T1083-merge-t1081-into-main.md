---
schema_version: 1
schema_kind: workorder
id: T1083
title: "合併 T1081 → main（agy 塔台長形題號 opt-in e2e）"
type: chore
status: DONE
repo: better-agent-terminal
project: "CT 協作測試（CT D1153）"
created_at: "2026-12-09T08:29:31+08:00"
started_at: "2026-12-09T08:29:55+08:00"
updated_at: "2026-12-09T08:31:14+08:00"
completed_at: "2026-12-09T08:31:14+08:00"
session_ids:
  - "599fb142-3888-4a4a-a421-83f180de59c6"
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

- merge_commit：`e0a64b39036bcf08cce4b2ea6f196c023c69a2f7`（分支 `ct-merge/T1081`，整合 worktree；訊息 `merge(ct): T1081 agy tower long-form ids opt-in e2e`）
- 合併 commit 的 parent1 / parent2：`4df006b9f03e16b5662ef67a2d43ac1f54a2a82a`（= `base_main_sha`）/ `a1540d9a1031b7ba2a5b16784876c63ebd081595`（= `ct/T1081` head）
- 驗收結果（跑在哪個 SHA）：全部跑在 `e0a64b39036bcf08cce4b2ea6f196c023c69a2f7`（= merge commit），全綠：
  - `npm run typecheck` = 0、`npm run typecheck:electron` = 0（exit 0）
  - spec＋fixture 嚴格型別檢查 exit 0、無錯。T1081 回報區的旗標以「…」省略，本單實際用：
    `npx tsc --noEmit --strict --target ES2022 --module esnext --moduleResolution bundler --esModuleInterop --skipLibCheck --types node e2e/t1081-agy-tower-prefix.spec.ts e2e/fixtures/agy-transcript.ts`
  - `npx playwright test e2e/t1081-agy-tower-prefix.spec.ts`（未設 `T1081_RUN`，以 `env -u T1081_RUN` 確保）= `1 skipped`、exit 0
  - `npx playwright test --list` exit 0，`Total: 241 tests in 132 files`，無載入錯誤（輸出中的 `error` 字樣都是測試標題）
- 範圍外檔案：無（`git diff --name-status 4df006b9 e0a64b39` 只有 `A e2e/fixtures/agy-transcript.ts`、`A e2e/t1081-agy-tower-prefix.spec.ts`，皆在 `affects_files`）
- 衝突檔逐一說明：無衝突（ort 策略自動合併；`merge-tree --write-tree` 事前亦 exit 0）

### 開工檢查與環境

- 落點檢查：PASS。C-0 `repo`=`better-agent-terminal` vs `basename(REPO_ROOT)`=`better-agent-terminal`；C-1 工單在 `REPO_ROOT` 下；C-3 兩個檔在主 checkout 皆不存在、祖先 `e2e/` 存在 → present（且 C-0 已 PASS）；工單無 `branch` 欄位，C-2 不適用。
- `CT_HOME` 未設（非隔離 Worker，工單在主 checkout）；`CT_MODE=yolo`、`CT_INTERACTIVE=0`；`BAT_WORKSPACE_ID`=`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`；`BAT_REMOTE_TOKEN` 已設定。
- 整合 worktree 開工前 `status --porcelain` 為空、原本 detached 在 `8d2a6ecb`；`ct-merge/T1081` 事前不存在；`ct/T1081` = `a1540d9a…`（符合工單）。
- 依賴：`package.json` / `package-lock.json` 相對整合 worktree 原 HEAD `8d2a6ecb` 無變更 → 未重跑 `npm ci`。
- 收尾時整合 worktree `status --porcelain` 為空，HEAD = `e0a64b39`。
- 護欄：未動主 checkout 的產品檔、未動 `ct/T1081` 的 worktree；未 ff `main`、未 push、未 `--force` / `reset --hard` / rebase；git 一律帶 `-c core.longpaths=true`；未設 `T1081_RUN`、未碰 BAT、未觸發 GitHub workflow。

### 互動紀錄

- 無（無提問、無塔台補充）。

### 完成狀態

- **狀態**：DONE（合併完成、驗收全綠、無範圍外檔案 → 依 merge-workorder ② yolo 規則可由塔台 `--ff-only`）
- **commit**：merge commit `e0a64b39` 在整合 worktree 的 `ct-merge/T1081`；工單檔另於主 checkout 以 `git commit --only` 提交
- **session_id**：599fb142-3888-4a4a-a421-83f180de59c6

### 回報時間

- 2026-12-09T08:30:55+08:00
