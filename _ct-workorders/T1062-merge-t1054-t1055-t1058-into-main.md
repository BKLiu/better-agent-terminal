---
schema_version: 1
schema_kind: workorder
id: T1062
title: "合併 `ct/T1058`（關分頁焦點優先回 Agent）、`ct/T1054`（縮圖中鍵關分頁）、`ct/T1055`（連結重畫點擊補救）→ `main`，合併後跑完整驗證與相關 e2e"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-12-06T21:19:48+08:00"
started_at: "2026-12-06T21:20:47+08:00"
updated_at: "2026-12-06T21:20:47+08:00"
merge_branch: "ct-merge/T1062"
kind: merge
merges:
  - "ct/T1058"
  - "ct/T1054"
  - "ct/T1055"
merge_mode: conflict
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: cc732067d0b4e3767c0103cc8b9f19dfc9555cfe
merge_target: main
depends_on: [T1054, T1055, T1058]
related:
  - "D706 / D707 / D710。三支 base 皆 `4fa97846`；之後 `main` 只多了 `_ct-workorders/**`。塔台 `git merge-tree`：T1054 × T1055、T1054 × T1058、T1055 × T1058 皆無衝突。T1054 與 T1055 都改 CLAUDE.md（「Worker 分頁回收」「終端連結」兩個不同小節）。"
affects_files:
  - CLAUDE.md
  - _ct-workorders/T1062-merge-t1054-t1055-t1058-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ②（`conflict`）與 § 共同護欄：只在整合 worktree 工作（目前 detached 在 `8c7f0961`），合併分支 `ct-merge/T1062`（已存在就停下回報）。依序 `--no-ff` 合併 `ct/T1058`、`ct/T1054`、`ct/T1055`（預期無衝突；有衝突照模式 ② 解並回報雙方意圖、解法、理由；超出衝突解決 → `PARTIAL` 建議模式 ③）。"
  - "🔴 不做任何非合併改動。合併後只在驗證失敗且原因明確屬三支互相影響時才修，修法獨立 commit 並說明；與合併無關的失敗照實寫、不修。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支、不刪 worktree；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`。主 checkout 只能寫本工單檔（`git commit --only`）。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6、不跑 `build:dir`。e2e 只跑 `e2e/t1055-link-click-redraw.spec.ts`、`e2e/v072-pre6-terminal-links.spec.ts`、`e2e/t0531-empty-workspace-view.spec.ts`、`e2e/t0532-default-terminal-no-empty-flash.spec.ts`（需先 `npx vite build`；都是隔離實例，🔴 不碰使用者正在用的 BAT 與 userData）。並行中：T1053、T1060（各自 worktree），不碰它們。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1062 — 合併 `ct/T1058`、`ct/T1054`、`ct/T1055` → `main`

## 背景

外部 PR 參考實作的第一批三張完成：T1058（關掉焦點分頁後焦點優先回同工作區 Agent 分頁，`379856fb`，D706）、T1054（縮圖中鍵 = ✕，`4e4076d4`，D707）、T1055（連結列在按下與放開之間被重畫時的點擊補救，`dd9362b1`，D710）。T1056（OSC 8 底線設定）要等 T1055 進 `main` 才開工。

## 任務指令

1. 開工：整合 worktree 必須乾淨。確認 `ct/T1058` = `379856fb37fb17b2077380fe55900ffb54c799e5`、`ct/T1054` = `4e4076d4512bba19b4193239ebe564c8f3f38b2a`、`ct/T1055` = `dd9362b1e98ae84735625dce291289661be86277`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1062 <base_main_sha>`。
3. 依序 `merge --no-ff`：`ct/T1058`、`ct/T1054`、`ct/T1055`（commit 訊息 `merge(ct): T1058 …` / `merge(ct): T1054 …` / `merge(ct): T1055 …`）。

## 驗收（跑在最後一個 commit，回報 SHA 與每個 merge commit 的 parent1 / parent2）

- [ ] 衝突檔（若有）：雙方意圖、解法、理由；沒有就寫「無」
- [ ] 樹比對：合併結果相對 `base_main_sha` 的產品檔差異 = 三支分支的聯集；CLAUDE.md 兩個小節的改動都在；範圍外檔案（相對各自工單 `affects_files`）列出，沒有寫「無」
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 完整執行（附數字；第一次不全綠照實寫、偶發單檔重跑）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0；e2e 四支通過
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）
