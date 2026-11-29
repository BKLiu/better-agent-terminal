---
schema_version: 1
schema_kind: workorder
id: T0994
title: "合併 `ct/T0992`（PLAN-071 P3：agy Worker 派工）→ `main`，合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T16:52:50+08:00"
started_at: "2026-11-29T16:53:51+08:00"
updated_at: "2026-11-29T16:56:07+08:00"
completed_at: "2026-11-29T16:56:07+08:00"
session_ids:
  - "5bee7aa6-2c82-4174-98b5-363c88de66b2"
target_version: "`0.8.1-pre.7`"
kind: merge
merges:
  - "ct/T0992"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: a44616d2ac822aaf20c6abc7f5d8a4db61c3d4b4
merge_target: main
waiting_user: "U-100"
depends_on: [T0992]
related:
  - "D562；T0992（`d5d1bfb2`，base `e307b65a`，16 檔）。BAT `--worktree-status`：`main` 自 base 只在 `_ct-workorders/**` 前進、`conflicts: []`、dirty 0，但 `outOfScopeFiles` = `src/App.tsx`、`src/types/ct-config-sources.ts`（H-9 (b)(c) 的呼叫點與型別，工單 `affects_files` 沒列）→ 判準 3 不成立，派本單"
affects_files:
  - _ct-workorders/T0994-merge-t0992-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T0992`（已存在就停下回報）。出現衝突 → `merge --abort`，回報 `PARTIAL`（建議改模式 ②），不自行解衝突。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔（`git -C <主 checkout> commit --only _ct-workorders/T0994-merge-t0992-into-main.md`）。Windows 的 git 指令一律加 `-c core.longpaths=true`。"
  - "🔴 範圍外檔案逐一說明：`src/App.tsx`、`src/types/ct-config-sources.ts` 的改動內容（diff 摘要）與是否只服務 H-9 (b)(c)（面板一鍵派工多傳 cwd、`CtInstalls.antigravity?` 選填鍵）；有其他改動照實回報。"
  - "🔴 不執行 agy、不跑任何實機（本單只驗合併後的樹）。公開 repo（D176）。yolo：不得問使用者，判讀問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0994 — 合併 `ct/T0992` → `main`

## 背景

T0992（PLAN-071 P3）完成（`d5d1bfb2`，base `e307b65a`）。`main` 只在 `_ct-workorders/**` 前進、無衝突，但改到工單 `affects_files` 沒列的 `src/App.tsx`、`src/types/ct-config-sources.ts`（H-9 的呼叫點與型別），塔台直接合併判準第 3 條不成立，依規則派本單合併、驗證並說明範圍外檔案。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T0992` = `d5d1bfb2c9f3c1d5815bd2c49b32460f090cec87`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T0992 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T0992 agy Worker dispatch (PLAN-071 P3)" ct/T0992`。
4. 出現任何衝突 → `git merge --abort`，停下回報 `PARTIAL`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對：`git diff --name-only <base_main_sha> <merge commit>` = T0992 的 16 檔；範圍外檔案逐一說明
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

### 完成狀態

- **狀態**：DONE（模式 ① `mechanical`，無衝突）
- **完成時間**：2026-11-29T16:56:07+08:00
- **session_id**：5bee7aa6-2c82-4174-98b5-363c88de66b2

### 落點檢查

- 結果：PASS
- C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS
- C-1：工單在主 checkout `_ct-workorders/` 下 → PASS
- C-3：`affects_files` 只有本工單檔（`_ct-workorders/**` 排除）→ 不適用
- C-2：工單無 `branch` 欄位；主 checkout 在 `main`
- `CT_HOME` 未設定（非 BAT worktree 派工）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 開工確認

- 整合 worktree `D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`：`status --porcelain` 為空，detached 於 `cf96c554`
- `ct/T0992` = `d5d1bfb2c9f3c1d5815bd2c49b32460f090cec87` ✅
- `main` = `57063574`，`git diff --name-only a44616d2..main` 只有 `_ct-workorders/**`（BUG-240、T0994、`_bug-tracker.md`、`_decision-log.md`、`_tower-state.md`）✅
- `ct-merge/T0992` 開工前不存在 ✅

### 合併結果

- 分支：`ct-merge/T0992`（從 `base_main_sha` `a44616d2ac822aaf20c6abc7f5d8a4db61c3d4b4` 開出）
- merge commit：`db0bcc38fb629e78bb2ef967fa268dd8bdd36d5d`（`merge(ct): T0992 agy Worker dispatch (PLAN-071 P3)`，ort，無衝突）
- parent1：`a44616d2ac822aaf20c6abc7f5d8a4db61c3d4b4`（= `base_main_sha`）
- parent2：`d5d1bfb2c9f3c1d5815bd2c49b32460f090cec87`（= `ct/T0992`）
- 驗收 SHA：`db0bcc38`（= merge commit；驗收後整合 worktree `status --porcelain` 仍為空）
- 未 ff `main`、未 push、未建 tag、未刪分支

### 驗收

| 項目 | 結果 | 證據 |
|---|---|---|
| 樹比對 | PASS | `git diff --name-only a44616d2 db0bcc38` = 16 檔，與 T0992 的 16 檔一致（616 insertions / 20 deletions） |
| `npm ci` | PASS | exit 0（結尾只有 npm 12 install-scripts 預期警告） |
| `npm run test:unit` | PASS（第一次完整執行即綠） | Test Files 544 passed / 3 skipped（547）；Tests 9801 passed / 41 skipped（9842）；65.22 s |
| `npm run typecheck` | PASS | 0 錯誤，exit 0 |
| `npm run typecheck:electron` | PASS | 0 錯誤，exit 0 |
| `npx vite build` | PASS | exit 0（在 unit test 之後執行，避免寫 `dist*` 時干擾測試） |
| 主 checkout 髒檔重疊 | PASS | 主 checkout `status --porcelain` 為空 → 無重疊 |

16 檔：`CLAUDE.md`、`README.md`、`docs/agent-guide/antigravity-cli.md`、`docs/agent-guide/ct-plugin-install.md`、`docs/agent-guide/worktree-isolated-dispatch.md`、`electron/__tests__/agy-worker-dispatch-p3.test.ts`（新）、`electron/__tests__/ct-config-sources.test.ts`、`electron/__tests__/ct-install-detect.test.ts`、`electron/ct-install-detect.ts`、`electron/handlers/ct-config.ts`、`electron/terminal-command-handlers.ts`、`src/App.tsx`、`src/components/WorkspaceView.tsx`、`src/lib/agy-dispatch-command.ts`（新）、`src/types/ct-config-sources.ts`、`src/utils/control-tower-launch.ts`

### 範圍外檔案

對照 T0992 `affects_files`（含目錄項 `src/lib/`、`src/components/`、`electron/__tests__/`、`docs/agent-guide/`），範圍外只有下列 2 檔，都只服務 H-9 (b)(c)，沒有其他改動：

1. **`src/App.tsx`**（+2 / −2）：面板一鍵派工的兩個呼叫點（`exec` 與 `done`）`resolveControlTowerWorkOrderCommand(runtime, …, mergedEnv)` 多傳兩個參數 `undefined, activeWorkspace.folderPath`。
   - 第 6 個參數 `host` 傳 `undefined` → JS 預設參數照舊套 `defaultControlTowerCommandHost()`，與改動前相同。
   - 第 7 個參數 `cwd` 是 T0992 在 `src/utils/control-tower-launch.ts` 新增的選填參數，只在 `runtime.command === 'agy'` 的分支（`resolveAgyWorkOrderCommand`，讓 agy 信任分頁 cwd）使用；claude / codex 路徑不讀它，行為不變。傳入值與同一呼叫隨後 `createWithCommand` 的 `cwd: activeWorkspace.folderPath` 相同。
   - 服務 H-9 (c)（面板一鍵派工多傳 cwd）。
2. **`src/types/ct-config-sources.ts`**（+5）：`CtInstalls` 介面新增選填鍵 `antigravity?: Pick<CtAgentInstalls, 'manual'>`（附註解：agy 只有手動安裝、沒有 CT plugin；T0992 之前的 bat-server 不送此鍵）。只加型別、選填，既有 `claude` / `codex` 欄位不變；`src/` 內目前只有型別宣告本身，值由 `electron/handlers/ct-config.ts`（範圍內）產生。
   - 服務 H-9 (b)（`CtInstalls.antigravity?` 選填鍵）。

### 互動紀錄

- [16:53] 開工；yolo，無提問。未執行 agy、未跑任何實機。

### 遭遇問題

- 無。

### 後續建議

- 塔台依 § 收單 SHA 比對五步確認後 `git -C <主 checkout> merge --ff-only ct-merge/T0992`。`main` 在合併期間已多出本工單的 `_ct-workorders/**` commit（`57063574` 之後還有本工單的狀態 commit），ff 前依第 5 步在整合分支再 `--no-ff` 合併 `main` 一次（產品樹相同，不需重跑驗收）。

### Commit

- 產品變更：只有整合分支 `ct-merge/T0992` 上的 merge commit `db0bcc38`（整合 worktree，非主 checkout）
- 工單：主 checkout `git commit --only _ct-workorders/T0994-merge-t0992-into-main.md`（IN_PROGRESS `c30d7209`；結案 commit 見 git log）
