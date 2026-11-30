---
schema_version: 1
schema_kind: workorder
id: T1031
title: "合併 `ct/T1029`（agy 全螢幕滾輪＋文件）、`ct/T1030`（BUG-255 Shift＋點擊開連結）→ `main`，合併後跑完整驗證"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T13:16:54+08:00"
updated_at: "2026-11-30T13:18:23+08:00"
started_at: "2026-11-30T13:18:23+08:00"
kind: merge
merges:
  - "ct/T1029"
  - "ct/T1030"
merge_mode: conflict
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 0106d6caef2b46323dab3f37d1e1a50eeb5b8e49
merge_target: main
depends_on: [T1029, T1030]
related:
  - "D651。`ct/T1029` `64bbd522`、`ct/T1030` `9150371d`（base 皆 `d95060d1`）。各自 `outOfScopeFiles: []`、`conflicts: []`、`dirty: []`，`main` 自 base 只多 `_ct-workorders/**`；兩單都動 `src/components/TerminalPanel.tsx`（滾輪 handler vs 連結接線）與 CLAUDE.md 不同節，兩兩 `merge-tree` 無衝突。合在一起的產品樹沒有一起驗過 → 本單合併後跑一次完整驗證。"
affects_files:
  - _ct-workorders/T1031-merge-t1029-t1030-into-main.md
renew_count: 0
session_ids: []
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ②（`conflict`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1031`（已存在就停下回報）。依序 `--no-ff` 合併 `ct/T1029`、`ct/T1030`；預期無衝突，有衝突照模式 ② 回報每個衝突檔的雙方意圖、解法、理由；超出衝突解決 → `PARTIAL`（建議模式 ③），不自行移植。"
  - "🔴 合併後重點檢查：`TerminalPanel.tsx` 同時有 T1029 的滾輪 profile 接線與 T1030 的 `attachTrackingLinkClicks` / gate 接線；CLAUDE.md「Codex 分頁的滾輪回報」與「終端連結」兩節各有一句新內容。範圍外檔案（相對 `base_main_sha`、不在兩單 `affects_files`、`_ct-workorders/**` 除外）列出，預期無。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支、不刪 worktree；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6、不跑 e2e、不跑 `build:dir`。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T1031 — 合併 `ct/T1029`、`ct/T1030` → `main`

## 背景

T1029（agy 全螢幕多行滾輪回報＋兩種模式文件）與 T1030（BUG-255：滑鼠追蹤中 Shift＋點擊開連結）完成，各自判準都成立，但兩單都動 `TerminalPanel.tsx` 與 CLAUDE.md，合在一起的產品樹沒有一起驗過，派本單一起合併並跑完整驗證（D651）。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T1029` = `64bbd5229160436ae3ccb8291642806a6ad45ef0`、`ct/T1030` = `9150371d173c726c14cf470fe5c1b73bbcba607c`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1031 <base_main_sha>`。
3. 依序：
   - `merge --no-ff -m "merge(ct): T1029 agy full-screen wheel reports and rendering mode docs" ct/T1029`
   - `merge --no-ff -m "merge(ct): T1030 Shift + click opens links under mouse tracking" ct/T1030`

## 驗收（跑在最後一個 merge commit，回報 SHA 與兩個 merge commit 的 parent1 / parent2）

- [ ] 樹比對：最終 commit 對 `base_main_sha` 的產品檔差異 = 兩分支變更檔聯集（列出）；`TerminalPanel.tsx` / CLAUDE.md 兩邊的改動都在
- [ ] 範圍外檔案（預期無）
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 完整執行（附數字；第一次不全綠時照實寫，偶發逾時單檔重跑並說明是否已知：BUG-251 / BUG-252、`docker-bundle-volume`、`headless-blocked-state-e2e`）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0；`npm run verify:helpers` OK
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

