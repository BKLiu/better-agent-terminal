---
schema_version: 1
schema_kind: workorder
id: T1023
title: "合併 `ct/T1019`（BUG-248）、`ct/T1020`（BUG-249）、`ct/T1022`（BUG-250，含 T1021）→ `main`，合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-30T10:03:50+08:00"
updated_at: "2026-11-30T10:09:19+08:00"
started_at: "2026-11-30T10:05:41+08:00"
completed_at: "2026-11-30T10:09:19+08:00"
head_sha: b74b0716f766db1d6b600daa4c1f9c2b7da40a45
validated_sha: b74b0716f766db1d6b600daa4c1f9c2b7da40a45
kind: merge
merges:
  - "ct/T1019"
  - "ct/T1020"
  - "ct/T1022"
merge_mode: conflict
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 17685974b3402223152f51d874f93565408a1d64
merge_target: main
depends_on: [T1019, T1020, T1021, T1022]
related:
  - "D628。`ct/T1019` `d3837b1b`（base `6a970995`）、`ct/T1020` `535e7d5e`（base `6a970995`）、`ct/T1022` `9bf71bfa`（base `ecf8ff0f`，已含 `ct/T1021` `4eb07f86`）。`main` 自 `6a970995` 已併入 T1017 產品檔（`5bbb98c3`）→ T1019 / T1020 判準第 1 條不成立；三條分支各自對 `main` `conflicts: []`、`outOfScopeFiles: []`、`dirty: []`，兩兩 `merge-tree` 也無衝突（T1019 與 T1022 都改 `docs/agent-guide/antigravity-cli.md`，git 可自動合併）。"
affects_files:
  - docs/agent-guide/notify-hold.md
  - docs/agent-guide/tower-inbox.md
  - electron/notify-hold.ts
  - electron/__tests__/notify-hold-menu-pending-t1021.test.ts
  - _ct-workorders/T1023-merge-t1019-t1020-t1022-into-main.md
renew_count: 0
session_ids:
  - "a8881a80-7639-49c6-a808-092d6a9da98d"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ②（`conflict`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1023`（已存在就停下回報）。依序 `--no-ff` 合併 `ct/T1019`、`ct/T1020`、`ct/T1022`；預期無衝突，有衝突照模式 ② 回報每個衝突檔的雙方意圖、解法、理由；超出衝突解決 → `PARTIAL`（建議模式 ③），不自行移植。"
  - "🔴 唯一允許的非合併改動（第 4 步，獨立 commit）：T1021 的程式註解與 docs 把塔台的 BAT 通道答覆誤寫成「U-117：A」（U-117 是待用的待辦編號，會混淆）。把下列 4 處的「U-117：A」改成「T1021 Q-1：A」，其他字不動：`docs/agent-guide/notify-hold.md`、`docs/agent-guide/tower-inbox.md`（新節標題那一處）、`electron/notify-hold.ts`、`electron/__tests__/notify-hold-menu-pending-t1021.test.ts`。改完 `git grep -n \"U-117\"` 在產品檔（`_ct-workorders/` 以外）應為 0。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支、不刪 worktree；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6、不跑 e2e、不跑 `build:dir`。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T1023 — 合併 `ct/T1019`、`ct/T1020`、`ct/T1022` → `main`

## 背景

本 session 三個修正都完成：T1019（BUG-248，agy plugin 安裝結果留到重開）、T1020（BUG-249，`releaseExitedPty` 擋晚到的 conout 連線）、T1022（BUG-250，含 T1021「選單將開」保留，涵蓋 claude / agy 塔台）。`main` 自 T1019 / T1020 開分支後已併入 T1017 產品檔，依規則派本單一起合併、跑一次完整驗證（D628）。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T1019` = `d3837b1ba87ffeaa9eda29157c822da4211e8d36`、`ct/T1020` = `535e7d5e440add3d9be332c5d84bea3c966d438b`、`ct/T1022` = `9bf71bfa7bc1f27e5ef189aca9a6f91a01d9bf3a`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1023 <base_main_sha>`。
3. 依序：
   - `merge --no-ff -m "merge(ct): T1019 agy plugin install result stays until restart" ct/T1019`
   - `merge --no-ff -m "merge(ct): T1020 block late conout connect on exited PTY release" ct/T1020`
   - `merge --no-ff -m "merge(ct): T1022 hold inbox answers while the tower menu is about to open (T1021, agy)" ct/T1022`
4. 獨立 commit：`docs: T1021 references the tower's Q-1 answer, not U-117 (T1023)`（見 memory_overrides 第 2 點）。

## 驗收（跑在第 4 步的 commit，回報 SHA 與三個 merge commit 的 parent1 / parent2）

- [ ] 樹比對：最終 commit 對 `base_main_sha` 的產品檔差異 = 三條分支變更檔的聯集（22 個左右，列出）＋第 4 步的 4 個檔；`docs/agent-guide/antigravity-cli.md` 同時有 T1019 與 T1022 的段落
- [ ] `git grep -n "U-117"`（`_ct-workorders/` 以外）= 0
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 完整執行（附數字；第一次不全綠時照實寫，偶發逾時單檔重跑附結果，並說明是否為已知偶發：`exited-pty-release.test.ts`「a process still attached…」、`docker-bundle-volume`、`headless-blocked-state-e2e`）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0；`npm run verify:helpers` OK
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

### 完成狀態

- **狀態**：DONE（L177）
- **完成時間**：2026-11-30T10:09:19+08:00
- **session_id**：a8881a80-7639-49c6-a808-092d6a9da98d
- **模式**：② `conflict`；實際三次合併都沒有衝突（`ort` 自動合併，`docs/agent-guide/antigravity-cli.md` 由 git 自動合併）

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（REPO_ROOT = `D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/better-agent-terminal`）
- C-1：工單在 REPO_ROOT 之下 → PASS
- C-3：前 3 項存在；`electron/__tests__/notify-hold-menu-pending-t1021.test.ts` 主 checkout 沒有（在 `ct/T1022` 上，合併後才進來），祖先 `electron/__tests__/` 存在 → present
- C-2：工單沒有 `branch` 欄位 → 不適用
- `CT_HOME` 未設定（非 BAT worktree 派工）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 開工確認（第 1 步）

- 整合 worktree `status --porcelain` 為空（原本 detached 在 `5bbb98c3`）
- `ct/T1019` = `d3837b1ba87ffeaa9eda29157c822da4211e8d36` ✔、`ct/T1020` = `535e7d5e440add3d9be332c5d84bea3c966d438b` ✔、`ct/T1022` = `9bf71bfa7bc1f27e5ef189aca9a6f91a01d9bf3a` ✔
- `main` = `9d8d0b25`（開工時）；`git diff --name-only 17685974..main` 只有 `_ct-workorders/**`（BUG-251、本工單、`_bug-tracker.md`、`_decision-log.md`、`_tower-state.md`）✔
- `ct-merge/T1023` 開工前不存在 ✔

### 合併結果

整合分支 `ct-merge/T1023`（從 `base_main_sha` `17685974b3402223152f51d874f93565408a1d64` 開出）：

| commit | SHA | parent1 | parent2 |
|---|---|---|---|
| merge T1019 | `5cdd0db73a704e1dc918c2c78cd76b7936a1d974` | `17685974b3402223152f51d874f93565408a1d64`（base） | `d3837b1ba87ffeaa9eda29157c822da4211e8d36`（`ct/T1019`） |
| merge T1020 | `b7abdb443eb1f67812e9ab589f678fa0d17c7baa` | `5cdd0db73a704e1dc918c2c78cd76b7936a1d974` | `535e7d5e440add3d9be332c5d84bea3c966d438b`（`ct/T1020`） |
| merge T1022 | `63c6956c2f6f465d9558f40a6a90dbc322920907` | `b7abdb443eb1f67812e9ab589f678fa0d17c7baa` | `9bf71bfa7bc1f27e5ef189aca9a6f91a01d9bf3a`（`ct/T1022`） |
| 第 4 步 docs | `b74b0716f766db1d6b600daa4c1f9c2b7da40a45` | `63c6956c2f6f465d9558f40a6a90dbc322920907` | — |

- **head_sha**：`b74b0716f766db1d6b600daa4c1f9c2b7da40a45`
- **validated_sha**：`b74b0716f766db1d6b600daa4c1f9c2b7da40a45`（= head_sha；驗收全部跑在第 4 步 commit 上，跑完後整合 worktree 仍乾淨）
- **衝突檔**：無

### 第 4 步：`U-117：A` → `T1021 Q-1：A`

一個 commit 改 4 檔、各 1 行，其他字不動：

- `docs/agent-guide/notify-hold.md:57`
- `docs/agent-guide/tower-inbox.md:595`（新節標題）
- `electron/notify-hold.ts:93`（註解）
- `electron/__tests__/notify-hold-menu-pending-t1021.test.ts:3`（註解）

沒有任何 Markdown 連結或錨點指到舊標題文字（替換後 `git grep -n "U-117"` = 0）。

### 驗收

- [x] **樹比對**：`git diff --name-only 17685974..b74b0716`（`_ct-workorders/` 以外）= 21 檔，和三條分支各自從 merge-base 起的變更檔聯集，加上第 4 步那 4 檔，逐字相同（`diff` 無差異）。第 4 步的 4 檔本來就在 `ct/T1022` 的變更內，所以聯集是 21 檔，不是「約 22 檔＋4 檔」：
  `CLAUDE.md`、`README.md`、`docs/agent-guide/antigravity-cli.md`、`docs/agent-guide/notify-hold.md`、`docs/agent-guide/pty-process-tree.md`、`docs/agent-guide/tower-inbox.md`、`electron/__tests__/agy-plugin-install.test.ts`、`electron/__tests__/exited-pty-release.test.ts`、`electron/__tests__/exited-pty-release-late-conout.test.ts`、`electron/__tests__/notify-hold-menu-pending-agy-t1022.test.ts`、`electron/__tests__/notify-hold-menu-pending-t1021.test.ts`、`electron/notify-hold.ts`、`electron/terminal-server/process-tree.ts`、`src/components/__tests__/agy-plugin-install-button.test.tsx`、`src/components/__tests__/agy-plugin-install-result-t1019.test.tsx`、`src/components/inbox/InboxHooksHint.tsx`、`src/lib/agy-plugin-install.ts`、`src/locales/en.json`、`src/locales/zh-CN.json`、`src/locales/zh-TW.json`、`src/stores/agy-plugin-install-store.ts`
  - `docs/agent-guide/antigravity-cli.md`：T1019 的段落（第 114–119 行「結果的顯示規則（T1019 / BUG-248）」）和 T1022 的段落（第 211 行「選單將開（T1021 / T1022，BUG-250）」、第 246 行）都在 ✔
- [x] **`git grep -n "U-117" -- ':(exclude)_ct-workorders'`** = 0
- [x] **`npm ci`**（整合 worktree，Node v26.13.1 / npm 12.2.3）：exit 0，裝了 749 個套件；結尾只有 `electron-winstaller` 的 install script 被擋，屬預期（CLAUDE.md「npm 12 install scripts」）
- [x] **`npm run test:unit`**：第一次就全綠：**567 檔通過 / 3 檔略過（570）；10069 測試通過 / 41 略過（10110）**，67.82 s，exit 0。三個已知偶發（`exited-pty-release.test.ts`「a process still attached…」、`docker-bundle-volume`、`headless-blocked-state-e2e`）這次都沒出現，沒有重跑
- [x] **`npm run typecheck`** = 0（exit 0）
- [x] **`npm run typecheck:electron`** = 0（exit 0）
- [x] **`npx vite build`**：exit 0
- [x] **`npm run verify:helpers`**：OK（6 個執行期 helper，和 server bundle 同一組；沒有 baseline，D146）
- [x] **主 checkout 髒檔**：`git status --porcelain` 為空（開工 commit 後、收尾前都檢查過），沒有和合併檔重疊的髒檔

### 範圍外檔案

無：21 個變更檔都在 T1019 / T1020 / T1021 / T1022 / T1023 的 `affects_files` 裡（目錄項目如 `electron/__tests__/`、`src/stores/`、`src/components/__tests__/` 以前綴比對）。

### 給塔台

- 驗收全綠、沒有範圍外檔案 → 符合模式 ② yolo 自動 `--ff-only` 的條件。
- 收單 SHA 比對第 5 步：開工後 `main` 又前進了：本工單的開工 commit `cee5e97a` 與收尾 commit 都只動 `_ct-workorders/**`。ff 前要先在整合分支 `merge --no-ff main` 一次（產品樹相同，不用重跑驗收）。
- 本單沒有 ff `main`、push、建 tag、觸發 workflow，也沒有刪分支或 worktree。

### 遭遇問題

- 第一次 `git grep` 用 `':!_ct-workorders'`，被 git 判成不認得的 pathspec magic，改用 `':(exclude)_ct-workorders'` 後正常。
- § Tower Addenda Check 的節點 1（驗證前）和節點 2（product commit 前）漏跑了，在節點 3（填回報前）補跑：工單裡沒有 `## 塔台補充（` 段落，不影響結果。

### 互動紀錄

- 無（yolo；沒有提問）

### Commit

- 整合 worktree（`ct-merge/T1023`）：3 個 merge commit 加上 `b74b0716`（見上表）
- 主 checkout：`cee5e97a chore: T1023 start (ct)`；收尾 commit 只動本工單

