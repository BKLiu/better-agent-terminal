---
schema_version: 1
schema_kind: workorder
id: T1001
title: "合併 `ct/T0998`（指揮塔四頁籤標題 tooltip＋精簡 YAML 表格）→ `main`，合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T17:39:09+08:00"
updated_at: "2026-11-29T17:42:29+08:00"
started_at: "2026-11-29T17:40:01+08:00"
completed_at: "2026-11-29T17:42:29+08:00"
session_ids:
  - "a2404c24-da27-4c3c-a4e8-ce6f85b516b5"
target_version: "`0.8.1-pre.7`"
kind: merge
merges:
  - "ct/T0998"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: b4cf44988dd221b6371740ea76ea252ffca2417f
merge_target: main
depends_on: [T0998]
related:
  - "D578；T0998（`1daa0c8b`，base `e0c4559f`）。`main` 自 base 併入 P4 / BUG-239 / 240 / 241（產品前進）；兩邊可能同動語系檔、`src/types/control-tower.ts`、`ControlTowerPanel.tsx`；BAT `--worktree-status` `conflicts: []`、範圍外 0"
affects_files:
  - _ct-workorders/T1001-merge-t0998-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T0998`（已存在就停下回報）。衝突 → `merge --abort`，回報 `PARTIAL`（建議改模式 ②）。"
  - "🔴 合併後重點檢查：三個語系檔是合法 JSON、T0998 的 `controlTower.frontmatter.*` 與 P4 / 其他單的新 key 都在。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T1001 — 合併 `ct/T0998` → `main`

## 背景

T0998（四頁籤 tooltip＋精簡表格）完成（`1daa0c8b`，base `e0c4559f`）。期間 `main` 併入其他產品改動，依規則派本單合併並跑完整驗證。這是發 `0.8.1-pre.7` 前最後一張合併（D575）。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T0998` = `1daa0c8b9b92da1cf405c4c9a822efb70c3ed595`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T0998 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T0998 card title tooltip and short frontmatter table" ct/T0998`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對 = T0998 的變更檔；範圍外檔案說明
- [ ] 語系檔檢查
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

### 完成狀態

- **狀態**：`DONE`（模式 ① `mechanical`，無衝突；驗收全綠；範圍外檔案 無）
- **完成時間**：2026-11-29T17:42:29+08:00
- **session_id**：a2404c24-da27-4c3c-a4e8-ce6f85b516b5

### 落點檢查

- 結果：`PASS`
- C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（`CT_HOME` 未設，非 worktree Worker）
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 只有 `_ct-workorders/**` → 不適用
- C-2：工單沒有 `branch` 欄位 → 不適用（主 checkout 在 `main`）
- `BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 開工前提（任務指令 1）

| 項目 | 結果 |
|---|---|
| 整合 worktree `status --porcelain` | 空（detached at `b4cf44988dd221b6371740ea76ea252ffca2417f`） |
| `ct/T0998` | `1daa0c8b9b92da1cf405c4c9a822efb70c3ed595` ✅ |
| `main` | `3b471d6e5b36bd0f6089ca5e5968de64c131df7c`；`base_main_sha` 是其祖先，`git diff --name-only b4cf4498..main` 只有 `_ct-workorders/`（T1000、T1001、`_decision-log.md`、`_tower-state.md`）✅ |
| `ct-merge/T0998` | 不存在 ✅ |
| merge-base(`ct/T0998`, base) | `e0c4559fa9794e5181d37dec3145795ea3bef515`（= T0998 base） |

### 合併結果

- 合併分支：`ct-merge/T0998`（整合 worktree `D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`）
- merge commit：`adfe75d9299d9bf2afa1d7dd5e97482e2f4385da`（`merge(ct): T0998 card title tooltip and short frontmatter table`，`--no-ff`，ort，無衝突）
- parent1：`b4cf44988dd221b6371740ea76ea252ffca2417f`（= `base_main_sha`）
- parent2：`1daa0c8b9b92da1cf405c4c9a822efb70c3ed595`（= `ct/T0998`）
- 跑驗收時的 SHA：`adfe75d9299d9bf2afa1d7dd5e97482e2f4385da`（驗收前後相同，= merge commit）

### 驗收

- [x] **樹比對**：`git diff --name-only HEAD^1 HEAD`（排除 `_ct-workorders/**`）與 `git diff --name-only e0c4559f ct/T0998` 完全相同，14 檔；逐檔比對 merge commit 與 `ct/T0998` 的 blob，14 檔全部相同（`main` 自 T0998 base 之後沒有動到這 14 檔）。檔案：`docs/agent-guide/ct-tower-overview.md`、`src/components/{BacklogView,BugTrackerView,ControlTowerPanel,CtFrontmatterTable,DecisionsView}.tsx`、`src/components/__tests__/ct-card-tooltip-frontmatter-t0998.test.tsx`、`src/lib/ct-frontmatter-summary.ts`、`src/lib/__tests__/ct-frontmatter-summary.test.ts`、`src/locales/{en,zh-CN,zh-TW}.json`、`src/styles/control-tower.css`、`src/types/control-tower.ts`。
  - **範圍外檔案**：無（全部落在 T0998 `affects_files` 的 `src/components/`、`src/lib/`、`src/types/`、`src/locales/`、`src/styles/`、`src/**/__tests__/`、`docs/agent-guide/` 之內）。
- [x] **語系檔**：三檔皆為合法 JSON；parent1 與 parent2 的 key 在合併結果中全部存在（缺 0）；T0998 新增 3 個 key 三檔都有：`controlTower.frontmatter.field` / `.value` / `.viewFileHint`。`main` 自 T0998 base（`e0c4559f`）以來沒有新增語系 key（0），所以沒有 P4 / 其他單的 key 需要保留。key 數：en 1512、zh-CN 1511、zh-TW 1511（en 多 1 個是 base 既有差異：base 為 1509 / 1508 / 1508）。
- [x] **整合 worktree 驗證**（2026-11-29T17:40:42+08:00 → 17:42:18+08:00，SHA `adfe75d9`）：
  - `npm ci` exit 0（結尾 `electron-winstaller` install script 被擋的警告屬預期，見 CLAUDE.md「本機開發：npm 12 install scripts」）
  - `npm run test:unit` 第一次完整執行即綠：Test Files 550 passed | 3 skipped (553)；Tests 9874 passed | 41 skipped (9915)；63.60 s
  - `npm run typecheck` = 0
  - `npm run typecheck:electron` = 0
  - `npx vite build` exit 0
  - 驗證後整合 worktree `status --porcelain` 為空
- [x] **主 checkout 髒檔**：只有本工單檔 `_ct-workorders/T1001-merge-t0998-into-main.md`，與合併檔不重疊（主 checkout 在 `main`）。

### 變更檔案

- 主 checkout：只有本工單檔。
- 整合 worktree：新分支 `ct-merge/T0998` 與 merge commit `adfe75d9`（沒有其他 commit）。

### Commit 狀態

- 產品：merge commit `adfe75d9299d9bf2afa1d7dd5e97482e2f4385da`（在 `ct-merge/T0998`）；沒有其他產品 commit。
- 工單：本檔以 `git commit --only` 提交於主 checkout `main`。
- 未 ff `main`、未 push、未建 tag、未觸發 workflow、未刪分支；未使用 stash / reset / rebase / restore / checkout -- <path>。

### 給塔台（收單 SHA 比對）

- 第 1 步：`base_main_sha` = `b4cf4498`；目前 `main` = `3b471d6e`，兩者之間只有 `_ct-workorders/**` → 依 § 收單 SHA 比對五步 第 5 步，ff 前需在 `ct-merge/T0998` 再 `merge --no-ff main` 一次（產品樹相同，不必重跑驗收）。
- 第 2 / 3 步：parent2 = `1daa0c8b` = `ct/T0998`；parent1 = `b4cf4498`。

### 遭遇問題

- 無。

### 互動紀錄

- 無（yolo，沒有向塔台提問；執行期間沒有 `## 塔台補充（…）` 段落）。

### 後續建議

- 無。
