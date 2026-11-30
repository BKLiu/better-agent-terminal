---
schema_version: 1
schema_kind: workorder
id: T1027
title: "合併 `ct/T1025`（BUG-254）、`ct/T1026`（BUG-253）→ `main`，合併後跑完整驗證"
type: chore
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-30T12:11:05+08:00"
updated_at: "2026-11-30T12:11:05+08:00"
kind: merge
merges:
  - "ct/T1025"
  - "ct/T1026"
merge_mode: conflict
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 989ae8b40a7bee1f8c5259d27598465b4cade261
merge_target: main
depends_on: [T1025, T1026]
related:
  - "D642。`ct/T1025` `2eebb0bf`（base `c702ad45`）：範圍外 `electron/preload.ts`、`src/types/electron.d.ts`（新本機 IPC `terminal:resend-tower-roles` 必要的一個方法）→ 判準第 3 條不成立；`ct/T1026` `99f8796e`（base `ba5f454d`）：判準全成立，但與 T1025 一起合、只跑一次完整驗證。`main` 自兩個 base 只多 `_ct-workorders/**`；兩分支各自 `conflicts: []`、`dirty: []`，兩兩 `merge-tree` 無衝突（兩邊都改 `CLAUDE.md` 不同節）。"
affects_files:
  - _ct-workorders/T1027-merge-t1025-t1026-into-main.md
renew_count: 0
session_ids: []
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ②（`conflict`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1027`（已存在就停下回報）。依序 `--no-ff` 合併 `ct/T1025`、`ct/T1026`；預期無衝突，有衝突照模式 ② 回報每個衝突檔的雙方意圖、解法、理由；超出衝突解決 → `PARTIAL`（建議模式 ③），不自行移植。"
  - "🔴 範圍外檔案：回報合併結果相對 `base_main_sha` 不在 T1025 / T1026 `affects_files` 的檔案（`_ct-workorders/**` 不算）。預期正好是 `electron/preload.ts`、`src/types/electron.d.ts`；逐檔說明改了什麼、是否只有型別 / 一個 preload 方法。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支、不刪 worktree；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6、不跑 e2e、不跑 `build:dir`。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T1027 — 合併 `ct/T1025`、`ct/T1026` → `main`

## 背景

T1025（BUG-254：升級接回後 renderer 就緒時重送塔台宣告）與 T1026（BUG-253：終端分頁跟到底＋回到最下面按鈕）完成。T1025 有 2 個範圍外檔案，依規則派本單一起合併、跑一次完整驗證（D642）。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T1025` = `2eebb0bf677a386cbca568b83a87129566b65f2f`、`ct/T1026` = `99f8796eb0823521c019fe4e6336b9245ee7cf50`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1027 <base_main_sha>`。
3. 依序：
   - `merge --no-ff -m "merge(ct): T1025 resend Tower declarations when the window is ready" ct/T1025`
   - `merge --no-ff -m "merge(ct): T1026 terminal tabs stick to the bottom and get a scroll-to-bottom button" ct/T1026`

## 驗收（跑在最後一個 merge commit，回報 SHA 與兩個 merge commit 的 parent1 / parent2）

- [ ] 樹比對：最終 commit 對 `base_main_sha` 的產品檔差異 = 兩分支變更檔聯集（列出）；`CLAUDE.md` 同時有 T1025 與 T1026 的改動
- [ ] 範圍外檔案逐檔說明（預期 2 個）
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 完整執行（附數字；第一次不全綠時照實寫，偶發逾時單檔重跑附結果並說明是否已知偶發：BUG-251 / BUG-252、`docker-bundle-volume`、`headless-blocked-state-e2e`）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0；`npm run verify:helpers` OK
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

