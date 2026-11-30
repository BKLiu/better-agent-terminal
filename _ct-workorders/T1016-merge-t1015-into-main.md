---
schema_version: 1
schema_kind: workorder
id: T1016
title: "合併 `ct/T1015`（BAT agy plugin 一鍵安裝，U-112：B）→ `main`，合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T07:56:28+08:00"
started_at: "2026-11-30T07:57:44+08:00"
updated_at: "2026-11-30T08:01:02+08:00"
completed_at: "2026-11-30T08:01:02+08:00"
kind: merge
merges:
  - "ct/T1015"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 295070b0c636151d370b03152a391946008abda1
merge_target: main
depends_on: [T1015]
related:
  - "D612；T1015（`68708c7b`，base `5c62a9ab`）。`main` 自 base 併入 T1013（`58ba9e27`：`TerminalPanel.tsx`、`TerminalThumbnail.tsx`、`src/lib/terminal-screen-preview.ts`、`thumbnail-preview.ts`、測試、docs、CLAUDE.md「終端縮圖預覽」節），所以塔台直接合併判準第 1 條不成立。兩邊都動 CLAUDE.md（不同節：T1013「終端縮圖預覽」、T1015「Antigravity CLI」）；BAT `--worktree-status` `conflicts: []`、`outOfScopeFiles: []`、`dirty: []`"
affects_files:
  - _ct-workorders/T1016-merge-t1015-into-main.md
renew_count: 0
session_ids:
  - "80806aab-e23c-4903-aa16-7ea532e74e6c"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1015`（已存在就停下回報）。衝突 → `merge --abort`，回報 `PARTIAL`（建議改模式 ②）。"
  - "🔴 合併後重點檢查：CLAUDE.md 同時有 T1013 的 agy 例外句（「終端縮圖預覽」節）與 T1015 的一鍵安裝句（「Antigravity CLI」節 P2 那點）。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6、不跑 e2e、不跑 `build:dir`。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T1016 — 合併 `ct/T1015` → `main`

## 背景

T1015（U-112：B，agy plugin 一鍵安裝）完成（`68708c7b`，base `5c62a9ab`）。期間 `main` 併入 T1013（產品前進，兩邊都動 CLAUDE.md 的不同節），依規則派本單合併並跑完整驗證（D612）。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T1015` = `68708c7bb52eef65c0abdf8fe763561a59236466`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1015 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T1015 one-click install of the BAT agy plugin" ct/T1015`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [x] 樹比對：merge commit 對 `base_main_sha` 的差異 = T1015 的 21 個變更檔；CLAUDE.md 兩句都在（說明合併結果）
- [x] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0；`npm run verify:helpers` OK
- [x] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

### 完成狀態

- **狀態**：DONE（模式 ① `mechanical`，無衝突；三項驗收全過）
- **session_id**：80806aab-e23c-4903-aa16-7ea532e74e6c
- **合併分支**：`ct-merge/T1015`（整合 worktree `D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`）
- **merge commit**：`79ffc042afababb95545439d499cc99be892ecda`
  - parent1：`295070b0c636151d370b03152a391946008abda1`（= `base_main_sha`）
  - parent2：`68708c7bb52eef65c0abdf8fe763561a59236466`（= `ct/T1015`）
- **驗收時的 SHA**：`79ffc042`（= merge commit；之後沒有新 commit）
- **範圍外檔案**：無（合併結果對 `base_main_sha` 的 21 個變更檔 = T1015 對它自己 base `5c62a9ab` 的 21 個變更檔）

### 落點檢查

- 結果：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（未設 `CT_HOME`，非 worktree 派工）
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 只有本工單檔（`_ct-workorders/` 排除）→ 不適用
- C-2：工單沒有 `branch` 欄位；主 checkout 在 `main`
- `BAT_WORKSPACE_ID`：已設定（僅記錄；`BAT_REMOTE_TOKEN` 已設定）

### 開工檢查（任務指令 1）

- 整合 worktree `status --porcelain` 為空，HEAD detached 在 `58ba9e27`（T1013 的合併）
- `ct/T1015` = `68708c7bb52eef65c0abdf8fe763561a59236466` ✅
- `main` = `3cb60c52`，`295070b0..main` 只有 `3cb60c52`，變更檔全部在 `_ct-workorders/**`（`T1016-…md`、`_decision-log.md`、`_insights/session-stats/2026-11.json`、`_tower-state.md`）✅
- `ct-merge/T1015` 原本不存在 ✅

### 合併結果

- `switch -c ct-merge/T1015 295070b0…` → `merge --no-ff -m "merge(ct): T1015 one-click install of the BAT agy plugin" ct/T1015`：`Auto-merging CLAUDE.md`、`Merge made by the 'ort' strategy`，21 files changed, 1064 insertions(+), 17 deletions(-)，沒有衝突。
- **樹比對**：
  - `git diff --name-only 295070b0 79ffc042` 與 `git diff --name-only 5c62a9ab ct/T1015` 逐行相同（21 檔）。
  - 21 檔中 20 檔的 blob 與 `ct/T1015` 完全相同；只有 `CLAUDE.md` 不同，原因是 `main` 這邊已有 T1013 的修改。
  - `CLAUDE.md`：`base_main_sha → merge` 的 patch（只取 `+`／`-` 行）與 `5c62a9ab → ct/T1015` 的 patch 逐位元相同（各 1 行改動），即合併結果 = `main` 的 CLAUDE.md 加上 T1015 原封不動的那一行改動。
- **CLAUDE.md 兩句都在**：
  - 「終端縮圖預覽」節：`唯一例外：agy 分頁（\`agentPreset === 'antigravity-cli'\`）唯讀取該分頁 xterm 可見畫面最後 8 個非空白列（T1013 / BUG-247，\`src/lib/terminal-screen-preview.ts\`）`
  - 「Antigravity CLI」節 P2 那點：`` `plugins/bat-agy/`（隨安裝檔附帶，只在使用者按待辦分頁的「安裝」時安裝，`electron/agy-plugin-install.ts`，T1015 ``…

### 驗證（整合 worktree，HEAD `79ffc042`）

| 項目 | 結果 |
|---|---|
| `npm ci` | exit 0（749 packages；結尾 `electron-winstaller` install script 被擋，屬 CLAUDE.md 所述預期） |
| `npm run test:unit`（第一次完整執行） | exit 0：Test Files **561 passed \| 3 skipped (564)**；Tests **10007 passed \| 41 skipped (10048)**；65.13 s |
| `npm run typecheck` | exit 0（= 0 錯誤） |
| `npm run typecheck:electron` | exit 0（= 0 錯誤） |
| `npx vite build` | exit 0 |
| `npm run verify:helpers` | exit 0：`OK — the installer ships 6 runtime helper(s) listed by name, the same set as the server bundle, with a closed import set` |
| 補跑（build 後）`scripts/__tests__/asar-runtime-deps.test.mjs`、`no-elkjs-in-dist.test.mjs` | exit 0：2 files / 35 tests passed（第一次完整執行時 `dist-electron` 尚未建置，這類測試依設計跳過部分項目，故 build 後補跑一次） |

- unit 日誌另有一行 `error: No such remote 'origin'`（整合 worktree 的測試查 remote 時印出，不影響結果，exit 0）與 jsdom `HTMLCanvasElement.getContext` 未實作訊息，皆為既有雜訊。
- 驗證後整合 worktree `status --porcelain` 仍為空（`dist-electron` 等產物被 `.gitignore` 擋住）。

### 主 checkout 髒檔檢查

- 主 checkout `status --porcelain` 為空 → 沒有任何髒檔與合併檔重疊 ✅
- 主 checkout 只寫了本工單檔（開工 commit `21f18220` 與收尾 commit）。

### 給塔台的備註（不影響本單結果）

- 本單開工後 `main` 已多了兩個只動 `_ct-workorders/**` 的塔台 / 工單 commit（`3cb60c52` 與本單的 `21f18220`、以及收尾 commit），所以 `main` 不是 `ct-merge/T1015` 的祖先，直接 `merge --ff-only ct-merge/T1015` 會被拒絕；需依 T1013 的做法（`merge(ct): main into ct-merge/T1013 (tower bookkeeping only)`）先把 `main` 併進合併分支，或由塔台依 `merge-workorder.md` 處理。本單依護欄沒有做這一步，也沒有 ff `main`。

### 遭遇問題

- 無（`check-frontmatter.py` 第一次以 `~` 路徑呼叫時找不到檔，改用 `cygpath -m` 轉換後 PASS，屬 R-G005 第 2 點的已知環境情況）。

### 互動紀錄

- 無（yolo，未向塔台提問）。

### Commit 狀態

- 產品：merge commit `79ffc042` 在整合 worktree 的 `ct-merge/T1015`（本單的交付物，未 ff、未 push）。
- 工單：主 checkout `21f18220`（IN_PROGRESS）＋收尾 commit（本回報）。
- 沒有 push、tag、workflow、刪分支、stash、reset、rebase。
