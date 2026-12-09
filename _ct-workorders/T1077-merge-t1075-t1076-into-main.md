---
schema_version: 1
schema_kind: workorder
id: T1077
title: "合併 T1075 ＋ T1076 → main（只含 e2e 測試）"
type: chore
status: DONE
repo: better-agent-terminal
project: "D776 自動驗收"
created_at: "2026-12-09T07:53:07+08:00"
started_at: "2026-12-09T07:53:16+08:00"
updated_at: "2026-12-09T08:02:15+08:00"
completed_at: "2026-12-09T08:02:15+08:00"
session_ids:
  - "1791437f-30c7-4bab-9b0e-31380e14fe95"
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
  - T1075：`d44da1dac70cddc5daa473ef75e5535f26fdee31`（`merge(ct): T1075 auto-acceptance UI BUGs and PLAN-073 e2e`）
  - T1076：`cdfe94c41ec16604e015cbfbd723720f3643ce2e`（`merge(ct): T1076 font-check not-linux e2e`）＝ 合併分支 `ct-merge/T1075` 的 head
- 合併 commit 的 parent1 / parent2：
  - `d44da1da…`：parent1 `193bd052bf4352b1d57689f57a823e7312e99ac5`（= base_main_sha）／ parent2 `4f4e1a570ff3a61477001c34af3526742a643425`（= `ct/T1075` head，符合）
  - `cdfe94c4…`：parent1 `d44da1dac70cddc5daa473ef75e5535f26fdee31` ／ parent2 `32325b75a333100b115d33707cffa8745185256d`（= `ct/T1076` head，符合）
- 驗收結果（跑在哪個 SHA）：全部跑在 `cdfe94c41ec16604e015cbfbd723720f3643ce2e`（= 最終 merge commit，整合 worktree 驗收前後皆乾淨）
  - 前置：`npm ci` exit 0、`node node_modules/electron/install.js` exit 0、`npx vite build` exit 0
  - `npm run typecheck` = 0、`npm run typecheck:electron` = 0（基線 0 / 0）
  - e2e（各 1 次，全部第一次即通過，無重跑）：
    - `t1075-acceptance-ui`：3 passed（54.3s）；G0～G5 全 PASS
    - `t1076-font-check-not-linux`：1 passed（9.4s）；hint dialogs 0
    - `t1074-reattach-worker-fields`：1 passed（1.2m）；R1～R5 全 PASS
    - `t1066-tower-new-conversation`：1 passed（5.4m）；N1、N2、N3、N4、N5、N6、N7、N8、N9、N10a、N10b 全 PASS
  - 各 spec 結束時 Terminal Server 已結束、隔離 runtime userData 已刪除（spec 自己的 teardown 輸出）
- 範圍外檔案：無（`git diff --name-only 193bd052 cdfe94c4` 只有 `e2e/t1066-tower-new-conversation.spec.ts`、`e2e/t1075-acceptance-ui.spec.ts`、`e2e/t1076-font-check-not-linux.spec.ts`，皆在 `affects_files`）
- 衝突檔逐一說明：無衝突（兩次 `merge --no-ff` 皆由 ort 自動完成）。`main` 在派工 base 之後多出的 T1074 檔案（`e2e/fixtures/electron-isolation.ts`、`e2e/t1074-reattach-worker-fields.spec.ts`）已在 base_main_sha 內，合併結果上重跑 `t1074-reattach-worker-fields` 通過。

### 落點檢查

- 結果：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`；`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（`CT_HOME` 未設定，非 BAT worktree）
- C-1：工單位於 `REPO_ROOT/_ct-workorders/` 之下 → PASS
- C-3：三個 `affects_files` 的最近存在祖先為 `e2e/` → present，PASS
- C-2：工單沒有 `branch` 欄位，略過
- `BAT_WORKSPACE_ID`：已設定（僅記錄，不比對）；`BAT_REMOTE_TOKEN`：已設定

### 遭遇問題

- 工單 `created_at`（`2026-12-09T07:56:00+08:00`）晚於本 Worker 開工時取得的系統時間（`2026-12-09T07:53:16+08:00`），疑為塔台手打時間值（R-G001）；未修改該欄位，僅記錄。
- 第一次呼叫 `check-frontmatter.py` 用了 `~` 路徑，原生 Python 解析失敗；改以 `cygpath -m` 轉路徑後 PASS（R-G005 第 2 點）。

### 互動紀錄

- 無（yolo，未向塔台提問）

### 完成狀態

- **status**：DONE
- **整合分支**：`ct-merge/T1075`（整合 worktree，未 ff `main`、未 push）
- **最終 head**：`cdfe94c41ec16604e015cbfbd723720f3643ce2e`
- **給塔台**：驗收全綠且沒有範圍外檔案 → 符合模式 ② yolo 自動 `--ff-only` 條件（`git -C "<主 checkout>" -c core.longpaths=true merge --ff-only ct-merge/T1075`）
- **session_id**：1791437f-30c7-4bab-9b0e-31380e14fe95

### 回報時間

- 2026-12-09T08:02:15+0800
