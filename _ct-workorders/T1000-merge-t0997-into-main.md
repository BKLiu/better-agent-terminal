---
schema_version: 1
schema_kind: workorder
id: T1000
title: "合併 `ct/T0997`（BUG-241：e2e t0787 ⑤ 日誌斷言，只改一個 spec 檔）→ `main`"
type: chore
status: DONE
repo: better-agent-terminal
priority: P3
sizing: XS
created_at: "2026-11-29T17:25:46+08:00"
started_at: "2026-11-29T17:26:39+08:00"
updated_at: "2026-11-29T17:35:13+08:00"
completed_at: "2026-11-29T17:35:13+08:00"
session_ids:
  - "7269371e-17b2-40f0-9a69-0fe2e469adda"
target_version: "`0.8.1-pre.7`"
kind: merge
merges:
  - "ct/T0997"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 6bc5eee70616abe6ac171d3c62fd388a4673d3b2
merge_target: main
waiting_user: "U-103"
depends_on: [T0997]
related:
  - "D574；T0997（`f6d09883`，base `e20929cb`，只改 `e2e/t0787-notify-into-blocked-tower.spec.ts`）。`main` 自 base 併入 P4 / BUG-239 / 240（產品前進）→ 判準 1 不成立；`conflicts: []`、範圍外 0"
affects_files:
  - _ct-workorders/T1000-merge-t0997-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T0997`（已存在就停下回報）。衝突 → `merge --abort`，回報 `PARTIAL`。"
  - "🔴 驗收：樹比對（`git diff --name-only <base_main_sha> <merge commit>` 只有 `e2e/t0787-notify-into-blocked-tower.spec.ts`）；整合 worktree 已有依賴就不必重裝（`package-lock.json` 自上次 `npm ci` 起沒變時寫明），否則 `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npx vite build` exit 0；再在隔離實例跑 `e2e/t0787-notify-into-blocked-tower.spec.ts` 全部 passed（fake API，🔴 不碰使用者正在用的安裝版 BAT 與它的 userData）。typecheck 可略（沒有改 `src/` / `electron/`），寫明。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T1000 — 合併 `ct/T0997` → `main`

## 背景

T0997（BUG-241）只改一個 e2e spec 檔。期間 `main` 併入其他產品改動，依規則派本單合併並驗證。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T0997` = `f6d09883dfdd5c6777e1f5c50b91a6bb23076ccd`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T0997 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T0997 BUG-241 t0787 spec log filter" ct/T0997`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對只有一個 spec 檔
- [ ] `npm run test:unit` 第一次完整執行即綠；`npx vite build` exit 0
- [ ] 隔離實例 `t0787` spec 全部 passed

---

## 回報區

### 完成狀態

- **狀態**：DONE（模式 ① `mechanical`，無衝突、範圍外檔案 0、驗收全綠）
- **完成時間**：2026-11-29T17:35:13+08:00
- **session_id**：7269371e-17b2-40f0-9a69-0fe2e469adda

### 落點檢查

- **結論**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（未設 `CT_HOME`，非 BAT worktree 派工）
- C-1：工單位於主 checkout `_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 只有 `_ct-workorders/**` → 不適用
- C-2：工單無 `branch` 欄位 → 不適用
- `BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）

### 開工檢查（任務指令 1）

- 整合 worktree `status --porcelain` 為空，detached 在 `6bc5eee70616abe6ac171d3c62fd388a4673d3b2`（= `base_main_sha`）
- `ct/T0997` = `f6d09883dfdd5c6777e1f5c50b91a6bb23076ccd` ✅
- `main` = `b1ea116dceb0ea3139fdd73ce8ffa6384f462516`；`git diff --name-only <base_main_sha> main` 扣掉 `_ct-workorders/**` 為空 ✅
- `ct-merge/T0997` 原本不存在 ✅

### 合併

- `switch -c ct-merge/T0997 6bc5eee7…` → `merge --no-ff -m "merge(ct): T0997 BUG-241 t0787 spec log filter" ct/T0997`（ort，無衝突）
- **merge commit**：`07111d5822c612c02beffb09a003c5ac952b742e`
- **parent1**：`6bc5eee70616abe6ac171d3c62fd388a4673d3b2`（`base_main_sha`）
- **parent2**：`f6d09883dfdd5c6777e1f5c50b91a6bb23076ccd`（`ct/T0997`）
- 合併後整合 worktree `status --porcelain` 為空

### 驗收（全部跑在 `07111d58`，驗收 SHA = merge commit）

| 項目 | 結果 | 證據 |
|---|---|---|
| 樹比對 | PASS | `git diff --name-only 6bc5eee7 07111d58` 只有 `e2e/t0787-notify-into-blocked-tower.spec.ts`（+5 / −2）；範圍外檔案：無 |
| 依賴 | 沿用，未重裝 | 整合 worktree `node_modules/.package-lock.json` 寫於 2026-11-29 17:22（上次 `npm ci`），`package.json` / `package-lock.json` 最後變更 commit `bf3cc79e`（2026-11-28）早於它 → 自上次 `npm ci` 起沒變 |
| `npx vite build` | PASS | exit 0 |
| `npm run test:unit` | PASS（第一次完整執行即綠） | Test Files 548 passed / 3 skipped（551）；Tests 9859 passed / 41 skipped（9900）；57.42 s |
| e2e `t0787` | PASS | `npx playwright test e2e/t0787-notify-into-blocked-tower.spec.ts`：**2 passed**（6.7 m），exit 0；隔離實例（`launchIsolated`，runtime `e2e-t0788c-…` 等，userData 在 `<使用者資料夾>` 下的 `BetterAgentTerminal-runtime-e2e-*`，結束後 `runtime userData removed: true`、Terminal Server 已結束）；fake Anthropic API / fake Responses API，未碰使用者正在用的安裝版 BAT 與其 userData |
| typecheck | 略過 | 本次合併沒有改 `src/` / `electron/`，只改一個 e2e spec |

### 變更檔案

- 整合 worktree（分支 `ct-merge/T0997`）：merge commit `07111d58`，內容 = `e2e/t0787-notify-into-blocked-tower.spec.ts`
- 主 checkout：只有本工單檔

### Commit 狀態

- merge commit `07111d58` 在 `ct-merge/T0997`（整合 worktree）；未 ff `main`、未 push、未建 tag、未觸發 workflow、未刪分支
- 本工單檔以 `git commit --only` 提交到主 checkout `main`

### 互動紀錄

- 無（yolo，未提問）

### 遭遇問題

- 無。unit tests 輸出中的 `error: No such remote 'origin'`（整合 worktree 沒有 `origin` remote 時某測試的 git 輸出）與 jsdom `HTMLCanvasElement.getContext` 未實作訊息為既有雜訊，不影響結果。

### 後續建議

- 塔台：五條判準在 ff 前再確認 → `git -C <主 checkout> -c core.longpaths=true merge --ff-only ct-merge/T0997`
