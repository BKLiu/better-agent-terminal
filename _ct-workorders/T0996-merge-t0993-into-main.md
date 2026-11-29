---
schema_version: 1
schema_kind: workorder
id: T0996
title: "合併 `ct/T0993`（PLAN-071 P4：agy 當 CT 塔台＋「以塔台開啟 Antigravity」）→ `main`：解 `CLAUDE.md` 與 `docs/agent-guide/antigravity-cli.md` 的衝突（與 P3 T0992 同改），合併後跑完整驗證"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T17:07:58+08:00"
started_at: "2026-11-29T17:09:27+08:00"
updated_at: "2026-11-29T17:09:27+08:00"
target_version: "`0.8.1-pre.7`"
kind: merge
merges:
  - "ct/T0993"
merge_mode: conflict
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 3bc36efaf5dfdbbf418140b393ccc61b71f3ebf0
merge_target: main
depends_on: [T0993]
related:
  - "D565；T0993（`8984fd4c`，base `e307b65a`，30 檔）。BAT `--worktree-status`：`main` 自 base 併入 P3 T0992（`fce3b506`），`conflicts` = `CLAUDE.md`、`docs/agent-guide/antigravity-cli.md`；`outOfScopeFiles` = `src/types/tower-cards.ts`（`source: 'osc'` 型別，U-87 需要）。兩邊都可能同動 `src/components/WorkspaceView.tsx`、語系檔"
affects_files:
  - _ct-workorders/T0996-merge-t0993-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ②（`conflict`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T0993`（已存在就停下回報）。`--no-ff` 合併 `ct/T0993`、解衝突、跑完整驗收。遇到超出衝突解決的情況（要改寫邏輯）→ 回報 `PARTIAL` 並建議改模式 ③，不自行升級。"
  - "🔴 解衝突原則：`CLAUDE.md` 與 `docs/agent-guide/antigravity-cli.md` 是兩張工單在同一節各自新增的段落 / 句子（P3 T0992：〈P3〉節、派工、H-9；P4 T0993：〈P4〉節、塔台、入口、U-87 規則例外）→ **兩邊內容都保留**，依階段順序（P1 → P2 → P3 → P4）排列，去掉重複句；CLAUDE.md 的 `##` 標題不改（T0595）、不重排其他節。其他自動合併的檔（`WorkspaceView.tsx`、語系檔等）合併後逐一確認兩邊改動都在（語系檔是合法 JSON、兩邊新 key 都在）。"
  - "🔴 回報（模式 ② 要求）：每個衝突檔寫雙方意圖、解法、理由；merge commit SHA 與 parent1 / parent2；驗收 SHA（應等於 merge commit）；範圍外檔案（相對 `base_main_sha` 的變更中不在 T0993 `affects_files` 的，`_ct-workorders/**` 不算）逐一說明，預期只有 `src/types/tower-cards.ts`（`source: 'osc'`）。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔（`git -C <主 checkout> commit --only _ct-workorders/T0996-merge-t0993-into-main.md`）。Windows 的 git 指令一律加 `-c core.longpaths=true`。"
  - "🔴 不執行真的 agy。可跑隔離實例 e2e（`t0993-open-agy-as-tower.spec.ts` 用假 agy、`t0644`），🔴 不碰使用者正在用的安裝版 BAT 與它的 userData。公開 repo（D176）。yolo：不得問使用者，判讀問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0996 — 合併 `ct/T0993` → `main`（解衝突）

## 背景

T0993（PLAN-071 P4）完成（`8984fd4c`，base `e307b65a`）。期間 P3 T0992 已併入 `main`，兩張都在 `CLAUDE.md`「Antigravity CLI」節與 `docs/agent-guide/antigravity-cli.md` 新增各自的段落，git 判定衝突，依規則派模式 ② 合併工單。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T0993` = `8984fd4c4394a2a0e6c04b3de258120b923bc398`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T0993 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T0993 agy as CT Tower and open-agy-as-tower entry (PLAN-071 P4)" ct/T0993`，依 memory_overrides 第 2 點解衝突後 commit。

## 驗收（跑在 merge commit）

- [ ] 衝突檔：雙方意圖、解法、理由；兩邊內容都在、無重複
- [ ] 自動合併的共同檔（`WorkspaceView.tsx`、語系檔等）兩邊改動都在
- [ ] 範圍外檔案逐一說明
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] 隔離 e2e：`t0993-open-agy-as-tower.spec.ts`、`t0644-open-claude-as-tower.spec.ts` passed
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

（Worker 填寫）
