---
schema_version: 1
schema_kind: workorder
id: T1063
title: "合併 `ct/T1060`（Codex 預設模型 W1）、`ct/T1053`（塔台自動換新對話 A：主機端＋helper）→ `main`，合併後跑完整驗證"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-12-06T21:59:22+08:00"
updated_at: "2026-12-06T21:59:53+08:00"
started_at: "2026-12-06T21:59:53+08:00"
merge_branch: "ct-merge/T1063"
kind: merge
merges:
  - "ct/T1060"
  - "ct/T1053"
merge_mode: conflict
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 22e91a13378aff655eb77f12cbc83032ec78e648
merge_target: main
depends_on: [T1053, T1060]
related:
  - "D712 / D713 / D714。`ct/T1060` base `7788adc2`、`ct/T1053` base `10256ed6`；`main` 之後經 T1062 多了 T1054 / T1055 / T1058（`22e91a13`）。塔台 `git merge-tree`：`ct-merge/T1062`（= 現在的 `main` 產品樹）× T1060、× T1053、T1060 × T1053 皆無衝突。兩支都改 `src/types/index.ts`（`AppSettings` 不同鍵）、`electron/remote/headless-entry.ts`（T1060 只改 `readHeadlessTerminalSettings`；T1053 改接線區塊）、CLAUDE.md（各自新小節）、`docs/agent-guide/README.md`（各加一列）。"
affects_files:
  - CLAUDE.md
  - src/types/index.ts
  - electron/remote/headless-entry.ts
  - docs/agent-guide/README.md
  - _ct-workorders/T1063-merge-t1060-t1053-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ②（`conflict`）與 § 共同護欄：只在整合 worktree 工作（目前 detached 在 `22e91a13`），合併分支 `ct-merge/T1063`（已存在就停下回報）。依序 `--no-ff` 合併 `ct/T1060`、`ct/T1053`（預期無衝突；有衝突照模式 ② 解並回報雙方意圖、解法、理由；超出衝突解決 → `PARTIAL` 建議模式 ③）。"
  - "🔴 不做任何非合併改動。合併後只在驗證失敗且原因明確屬兩支（或與 `main` 上 T1054 / T1055 / T1058）互相影響時才修，修法獨立 commit 並說明；與合併無關的失敗照實寫、不修（偶發的單檔重跑確認）。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支、不刪 worktree；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`。主 checkout 只能寫本工單檔（`git commit --only`）。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy / codex、不跑 W6、不跑 `build:dir`。e2e 只跑 `e2e/t0787-notify-into-blocked-tower.spec.ts`（T1053 改了 `notify-hold.ts`；也順便確認 BUG-241）：先看 spec 需要什麼，需要真的 claude、網路或會碰使用者的 BAT / userData 就不跑並寫原因；能跑就在隔離實例跑（需先 `npx vite build`）。並行中：T1056（自己的 worktree），不碰。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1063 — 合併 `ct/T1060`、`ct/T1053` → `main`

## 背景

T1060（Codex 預設模型 W1：Settings＋codex-cli 分頁與派工帶 `-m`，`99f9e5c8`，D712）與 T1053（塔台自動換新對話 A：控制器、swap hold、helper `--new-conversation`、權限、`bat_whoami` 欄位，`bbe0fbb1`，D713）都完成。`main` 已有 T1062 的三支（`22e91a13`）。這次合併後：T1061（Codex 面板）、#25 B（畫面）、T1057（音效通知）才能開工，並把介面定稿通知 CT。

## 任務指令

1. 開工：整合 worktree 必須乾淨。確認 `ct/T1060` = `99f9e5c8b775a6c995c58d19bec5b679ad1c2821`、`ct/T1053` = `bbe0fbb1c21f4d4654dcb83c87124ef14a948717`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1063 <base_main_sha>`。
3. 依序 `merge --no-ff`：`ct/T1060`、`ct/T1053`（commit 訊息 `merge(ct): T1060 …` / `merge(ct): T1053 …`）。

## 驗收（跑在最後一個 commit，回報 SHA 與每個 merge commit 的 parent1 / parent2）

- [ ] 衝突檔（若有）：雙方意圖、解法、理由；沒有就寫「無」
- [ ] 樹比對：合併結果相對 `base_main_sha` 的產品檔差異 = 兩支分支的聯集；`src/types/index.ts`、`electron/remote/headless-entry.ts`、CLAUDE.md、`docs/agent-guide/README.md` 兩邊的改動都在；範圍外檔案（相對各自工單 `affects_files`）列出，沒有寫「無」
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 完整執行（附數字；第一次不全綠照實寫、偶發單檔重跑）；`npm run test:legacy`；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0；e2e t0787 結果或不跑的原因
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）
