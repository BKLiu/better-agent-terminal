---
schema_version: 1
schema_kind: workorder
id: T1009
title: "合併 `ct/T1007`（「▶ 執行」改由主機組命令＋BUG-245 受限 / 綁塔台 Worker 權杖）→ `main`，合併後跑完整驗證與 e2e t1006"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T23:16:30+08:00"
started_at: "2026-11-29T23:17:57+08:00"
updated_at: "2026-11-29T23:17:57+08:00"
target_version: "`0.8.1-pre.8`"
kind: merge
merges:
  - "ct/T1007"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 5b695717a4da5558ec006ebf0af42f65bf0e5966
merge_target: main
depends_on: [T1007]
related:
  - "D592；T1007（`318be854`，base `2d750231`）。`main` 自 base 併入 T1006（`ct-merge/T1006` → `8e43cba0`：`electron/main.ts`、`electron/pty-manager.ts`、4 個測試、e2e、docs、CLAUDE.md）。兩邊都動 `electron/main.ts`、`electron/pty-manager.ts`、CLAUDE.md（可能還有 `electron/__tests__/helper-capability-persist.test.ts`）；BAT `--worktree-status` `conflicts: []`；`outOfScopeFiles` 3 個 `src/utils/__tests__/` 檔屬 `affects_files` 的 `src/**/__tests__/`（status 比對不認 `**`），塔台判在範圍內"
affects_files:
  - _ct-workorders/T1009-merge-t1007-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1007`（已存在就停下回報）。衝突 → `merge --abort`，回報 `PARTIAL`（建議改模式 ②）。"
  - "🔴 合併後重點檢查：`electron/pty-manager.ts` 同時有 T1006 的 `cutOffServer` / `releaseServerForFreshStart` 與 T1007 的 `helperRole: 'restricted'`（create / restart / recovery 都帶）、`listDeclaredTowers`；`electron/main.ts` 同時有 T1006 的 `pendingRecovery.serverPid` / `waitForServerPidExit` / reload hold 與 T1007 的 `helperEnv(id, customEnv, { restricted })` 接線；特別確認 T1006 的 `cutOffServer` 路徑（fresh-start 釋放的 PTY）與 T1007 在 recovery 重建時帶 `helperRole` 的程式沒有互相遺漏。CLAUDE.md 三邊補句（T1003 / T1006 / T1007）都在。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
  - "🔴 e2e：merge commit 上 `npx vite build` 後跑 `npx playwright test e2e/t1006-reload-fresh-start.spec.ts`（隔離實例；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）；收尾確認本實例程序與 userData 全清。"
---

# T1009 — 合併 `ct/T1007` → `main`

## 背景

T1007（U-105：B＋BUG-245）完成（`318be854`，base `2d750231`）。期間 `main` 併入 T1006（產品前進，兩邊同動 `main.ts` / `pty-manager.ts`），依規則派本單合併並跑完整驗證。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T1007` = `318be854bfdaa3e1236f5f4f48a4e17cdf885db2`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1007 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T1007 panel dispatch via host builder and restricted / bound Worker tokens (BUG-245)" ct/T1007`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對 = T1007 的變更檔（兩邊同動的檔說明合併結果）；範圍外檔案說明
- [ ] 重點檢查（上列 memory_overrides 第 2 點）
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] e2e `t1006-reload-fresh-start` 9 / 9；收尾乾淨
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

（Worker 填寫）
