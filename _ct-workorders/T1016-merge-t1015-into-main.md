---
schema_version: 1
schema_kind: workorder
id: T1016
title: "合併 `ct/T1015`（BAT agy plugin 一鍵安裝，U-112：B）→ `main`，合併後跑完整驗證"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T07:56:28+08:00"
started_at: "2026-11-30T07:57:44+08:00"
updated_at: "2026-11-30T07:57:44+08:00"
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
session_ids: []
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

- [ ] 樹比對：merge commit 對 `base_main_sha` 的差異 = T1015 的 21 個變更檔；CLAUDE.md 兩句都在（說明合併結果）
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0；`npm run verify:helpers` OK
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區
