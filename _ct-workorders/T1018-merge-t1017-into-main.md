---
schema_version: 1
schema_kind: workorder
id: T1018
title: "合併 `ct/T1017`（helper 派工的 agy Worker 縮圖讀 xterm 畫面）→ `main`，合併後跑完整驗證"
type: chore
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T08:56:11+08:00"
updated_at: "2026-11-30T08:56:11+08:00"
kind: merge
merges:
  - "ct/T1017"
merge_mode: conflict
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 192e52b03fa80eb7e59cb1b27a434cd3c1a4710f
merge_target: main
depends_on: [T1017]
related:
  - "D617；T1017（`b2a5d5d4`，base `e05a21cf`）。`main` 自 base 只多了 `_ct-workorders/**`（`192e52b0`），BAT `--worktree-status` `conflicts: []`、`dirty: []`，但 `outOfScopeFiles` = `electron/preload.ts`、`src/types/electron.d.ts`（`onCreatedExternally` 的 info 型別各多一個選用欄位 `ptyAgentPreset`），塔台直接合併判準第 3 條不成立 → 模式 ②"
affects_files:
  - _ct-workorders/T1018-merge-t1017-into-main.md
renew_count: 0
session_ids: []
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ②（`conflict`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1017`（已存在就停下回報）。預期沒有衝突；若有衝突，照模式 ② 回報每個衝突檔的雙方意圖、解法、理由；超出衝突解決的情況回報 `PARTIAL`（建議模式 ③），不自行移植。"
  - "🔴 範圍外檔案：回報合併結果相對 `base_main_sha` 不在 T1017 `affects_files` 的檔案（`_ct-workorders/**` 不算）。預期正好是 `electron/preload.ts`、`src/types/electron.d.ts`；逐檔說明改了什麼、是否只有型別（不改執行期行為）。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6、不跑 e2e、不跑 `build:dir`。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T1018 — 合併 `ct/T1017` → `main`

## 背景

T1017（helper 派工的 agy Worker 分頁縮圖改讀 xterm 畫面）完成（`b2a5d5d4`，base `e05a21cf`）。`main` 只在 `_ct-workorders/**` 前進、沒有衝突，但改了 `affects_files` 以外的 2 個型別檔，依規則派本單以模式 ② 合併並跑完整驗證（D617）。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T1017` = `b2a5d5d4178fc90b6991a4b5e6d5d9e6fc853560`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1017 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T1017 helper-dispatched agy Worker thumbnails read the xterm screen" ct/T1017`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對：merge commit 對 `base_main_sha` 的差異 = T1017 的 12 個變更檔
- [ ] 範圍外檔案逐檔說明（預期 2 個，只有型別）
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

