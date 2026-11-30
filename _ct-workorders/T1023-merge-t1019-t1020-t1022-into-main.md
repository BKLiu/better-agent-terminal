---
schema_version: 1
schema_kind: workorder
id: T1023
title: "合併 `ct/T1019`（BUG-248）、`ct/T1020`（BUG-249）、`ct/T1022`（BUG-250，含 T1021）→ `main`，合併後跑完整驗證"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-30T10:03:50+08:00"
updated_at: "2026-11-30T10:05:41+08:00"
started_at: "2026-11-30T10:05:41+08:00"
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
session_ids: []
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

