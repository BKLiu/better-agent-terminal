---
schema_version: 1
schema_kind: workorder
id: T1008
title: "合併 `ct/T1006`（BUG-244：reload 後「重新開始」不再 fork 兩個 Terminal Server）→ `main`，合併後跑完整驗證與 e2e t1006"
type: chore
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T22:40:34+08:00"
started_at: "2026-11-29T22:42:28+08:00"
updated_at: "2026-11-29T22:47:16+08:00"
completed_at: "2026-11-29T22:47:16+08:00"
session_ids:
  - "4b6b222c-8da5-4b85-b15e-8915d07ebaf2"
target_version: "`0.8.1-pre.8`"
kind: merge
merges:
  - "ct/T1006"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: d1b16ad53f6b721e37994e1e910740427de9273b
merge_target: main
depends_on: [T1006]
related:
  - "D590；T1006（`bfa40ad2`，base `9345705e`）。`main` 自 base 併入 T1003（`ct-merge/T1003` `d763dabf`：`terminal-command-handlers.ts`、`App.tsx`、`WorkspaceView.tsx`、`preload.ts`、`control-tower-launch.ts`、docs、CLAUDE.md）；兩邊共同的檔只有 CLAUDE.md（不同節）；BAT `--worktree-status` `conflicts: []`、範圍外 0"
affects_files:
  - _ct-workorders/T1008-merge-t1006-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1006`（已存在就停下回報）。衝突 → `merge --abort`，回報 `PARTIAL`（建議改模式 ②）。"
  - "🔴 合併後重點檢查：CLAUDE.md 同時有 T1003 的「Antigravity CLI（agy）分頁」P3 補句與 T1006 的「Recovery 提示期間的 `pty:create`」補句；`electron/main.ts` / `electron/pty-manager.ts` 與 `ct/T1006` 相同（`main` 自 base 沒動這兩檔）。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6；並行的 T1007（worktree `ct/T1007`）程序不碰。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
  - "🔴 e2e：merge commit 上 `npx vite build` 後跑 `npx playwright test e2e/t1006-reload-fresh-start.spec.ts`（隔離實例，T1006 已寫好；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）；收尾確認本實例程序與 userData 全清。"
---

# T1008 — 合併 `ct/T1006` → `main`

## 背景

T1006（BUG-244）完成（`bfa40ad2`，base `9345705e`）。期間 `main` 併入 T1003（產品前進），依規則派本單合併並跑完整驗證。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T1006` = `bfa40ad26a058f054216246bee681b029544d842`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1006 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T1006 fresh start after reload no longer forks two servers (BUG-244)" ct/T1006`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對 = T1006 的變更檔；範圍外檔案說明
- [ ] CLAUDE.md 兩邊補句都在
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] e2e `t1006-reload-fresh-start` 9 / 9；收尾乾淨
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

### 完成狀態

- **狀態**：DONE（模式 ① `mechanical`：無衝突，驗收全綠，沒有範圍外檔案；沒有 ff `main`，留給塔台）
- **session_id**：4b6b222c-8da5-4b85-b15e-8915d07ebaf2
- **started_at**：2026-11-29T22:42:28+08:00；**completed_at**：2026-11-29T22:47:16+08:00

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`、`basename(REPO_ROOT)` = `better-agent-terminal`（REPO_ROOT = `D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/better-agent-terminal`）。C-1 PASS。C-3 不適用（`affects_files` 只有 `_ct-workorders/**`）。C-2 沒有 `branch` 欄位。
- `CT_HOME` 未設定（非隔離派工）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`；`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`。

### 開工前置（任務指令 1）

- 整合 worktree `status --porcelain` 為空，原本 detached 在 `d763dabf`。
- `ct/T1006` = `bfa40ad26a058f054216246bee681b029544d842` ✅
- `main` = `5326fe4b`，自 `base_main_sha` `d1b16ad5` 只多了 1 個 commit，只改 `_ct-workorders/**`（`T1008-…`、`_bug-tracker.md`、`_decision-log.md`、`_tower-state.md`）✅
- `ct-merge/T1006` 原本不存在 ✅

### 合併

- `switch -c ct-merge/T1006 d1b16ad5` → `merge --no-ff ct/T1006`：ort 自動合併，只有 `CLAUDE.md` 是 auto-merge，沒有衝突。
- **merge commit**：`3e83bfca8083da782923e55b79e2e5f56d7d356d`
  - parent1 = `d1b16ad53f6b721e37994e1e910740427de9273b`（`base_main_sha`）
  - parent2 = `bfa40ad26a058f054216246bee681b029544d842`（`ct/T1006`）
- 驗收都跑在 `3e83bfca`（驗收期間整合 worktree 沒有新 commit，`status --porcelain` 為空）。

### 驗收

- [x] **樹比對**：`git diff --name-only d1b16ad5..3e83bfca` 與 `git diff --name-only 9345705e..bfa40ad2`（T1006 的變更）完全相同，共 10 檔。除了 `CLAUDE.md`，9 個檔與 `ct/T1006` 逐字相同，包括 `electron/main.ts`、`electron/pty-manager.ts`。`CLAUDE.md` 與 `ct/T1006` 只差 1 行，就是 T1003 的 P3 補句。**範圍外檔案：無**（10 檔都在 T1006 的 `affects_files` 內）。
- [x] **CLAUDE.md 兩邊補句都在**：「Antigravity CLI（agy）分頁」P3 的 `BUG-242 / T1003` 補句（1 處），以及「Recovery 提示期間的 `pty:create`」節的「View→Reload 後的「重新開始」（BUG-244 / T1006）」（第 220 行）。
- [x] `npm ci`：exit 0。結尾列出 `electron-winstaller` 的 install script 被擋，屬於預期，見 CLAUDE.md「npm 12 install scripts」。
- [x] `npm run test:unit`：第一次完整執行就全綠。Test Files 553 passed | 3 skipped (556)；Tests 9894 passed | 41 skipped (9935)；64.92 s。
- [x] `npm run typecheck`：0 個錯誤（exit 0）；`npm run typecheck:electron`：0 個錯誤（exit 0）。
- [x] `npx vite build`：exit 0。
- [x] **e2e** `npx playwright test e2e/t1006-reload-fresh-start.spec.ts`（從 Git Bash 執行，先 `unset ORIGINAL_PATH`；隔離 runtime `e2e-t1006-*`）：**9 passed（1.8 min）**。9 輪的紀錄都是 `after teardown: servers [], shells []` 與 `runtime userData removed: true`。結束後 `%APPDATA%\BetterAgentTerminal-runtime-e2e-t1006*` 有 0 個；命令列含整合 worktree `terminal-server` 的程序也是 0 個（查到的只有查詢指令自己的 bash / powershell）。沒有碰到安裝版 BAT 與它的 userData。
- [x] **主 checkout**：`git status --porcelain` 為空，沒有髒檔，所以不會擋到合併檔。

### 變更檔案

- 主 checkout：只動了本工單檔。
- 整合 worktree：新增分支 `ct-merge/T1006`（merge commit `3e83bfca`）。`dist/` 與 `dist-electron/` 是 build 產物，被 gitignore，`status` 為空。

### Commit

- `88f23d61`：chore: T1008 in progress (ct)
- 結案 commit：本工單檔（回報區＋最終 metadata）

### 塔台接手（不屬於 Worker）

- 收單 SHA 比對五步 → 斷點 E → `git -C <主 checkout> -c core.longpaths=true merge --ff-only ct-merge/T1006`。注意：`main` 目前在 `d1b16ad5` 之後又多了 `_ct-workorders/**` commit（`5326fe4b`、`88f23d61`、本單結案 commit），所以要先做第 5 步：在整合分支再 `merge --no-ff main` 一次，再 ff。
- ff 之後 `switch --detach` 整合 worktree，並回收 T1006 worktree。

### 遭遇問題

- 第一次跑 frontmatter 自檢時，用了 `~/…` 路徑交給原生 python，路徑被讀成 `D:\c\…`，找不到檔案（R-G005 第 2 點）。那一次的 commit `88f23d61` 已經先送出，之後改用 `C:/…` 路徑重跑，結果 PASS。frontmatter 內容沒有問題。

### 互動紀錄

- 無（yolo，沒有提問）。
