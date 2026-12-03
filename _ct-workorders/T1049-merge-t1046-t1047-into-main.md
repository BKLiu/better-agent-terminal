---
schema_version: 1
schema_kind: workorder
id: T1049
title: "合併 `ct/T1047`（wsl-keepalive 關機結束碼）、`ct/T1046`（關機結束紀錄＋開機時間判斷）→ `main`，合併後跑完整驗證與相關 e2e"
type: chore
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-12-03T17:51:24+08:00"
updated_at: "2026-12-03T17:51:24+08:00"
merge_branch: "ct-merge/T1049"
kind: merge
merges:
  - "ct/T1047"
  - "ct/T1046"
merge_mode: conflict
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 92526691024a7beeecf220a056cb00ffc4a2ba6d
merge_target: main
depends_on: [T1046, T1047]
related:
  - "D689。兩支 base 皆 `8a7881d2`；之後 `main` 經 T1048 多了 T1045＋T1044 的 22 個產品檔（`9daa5f57`），其中 `electron/main.ts`、CLAUDE.md 也被 T1046 改（T1045：lock 檢查後 `logger.markAuxiliaryInstance`、「Logging」節；T1046：`browser-window-created` 掛 `session-end`、whenReady 讀紀錄、孤兒清理取證、「升級結束終端的提示與說明」節）。`git merge-tree`：main × T1046、main × T1047、T1046 × T1047 皆無衝突。T1047 只改 `electron/wsl-keepalive.ts`＋新測試＋docs 一行。"
affects_files:
  - CLAUDE.md
  - electron/main.ts
  - _ct-workorders/T1049-merge-t1046-t1047-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ②（`conflict`）與 § 共同護欄：只在整合 worktree 工作（目前 detached 在 `9daa5f57`），合併分支 `ct-merge/T1049`（已存在就停下回報）。依序 `--no-ff` 合併 `ct/T1047`、`ct/T1046`（預期無衝突；有衝突照模式 ② 解並回報雙方意圖、解法、理由；超出衝突解決 → `PARTIAL` 建議模式 ③）。"
  - "🔴 不做任何非合併改動。合併後只在驗證失敗且原因明確屬兩支（或與 `main` 上 T1044 / T1045）互相影響時才修，修法獨立 commit 並說明；與合併無關的失敗照實寫、不修。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支、不刪 worktree；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔（`git commit --only`）。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6、不跑 `build:dir`。e2e 只跑 `e2e/t1046-shutdown-interrupted-agents.spec.ts`、`e2e/t0821-upgrade-interruption.spec.ts`、`e2e/t0578-recovery-no-direct-shell.spec.ts`（需先 `npx vite build`；都是隔離實例，不碰使用者的安裝版 BAT / userData，🔴 不真的關機；t1046 只對它自己啟動的實例視窗送訊息）。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1049 — 合併 `ct/T1047`、`ct/T1046` → `main`

## 背景

PLAN-072 兩張實作單都完成：T1047（wsl-keepalive `0x40010004` 一般 LOG＋30 s 後重啟，D687）、T1046（關機結束紀錄＋開機時間判斷，列出被中斷的 agent 分頁，D689）。`main` 已有 T1044 / T1045（`9daa5f57`），T1046 與 T1045 都改 `electron/main.ts`、CLAUDE.md，合併後要一起驗證。

## 任務指令

1. 開工：整合 worktree 必須乾淨。確認 `ct/T1047` = `f92db4e7be552ea9ea1ed0380c8ec2206c62614b`、`ct/T1046` = `c4c2719ff345206888c65765316a03c39615f393`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1049 <base_main_sha>`。
3. 依序 `merge --no-ff`：`ct/T1047`、`ct/T1046`（commit 訊息 `merge(ct): T1047 …` / `merge(ct): T1046 …`）。

## 驗收（跑在最後一個 commit，回報 SHA 與每個 merge commit 的 parent1 / parent2）

- [ ] 衝突檔（若有）：雙方意圖、解法、理由；沒有就寫「無」
- [ ] 樹比對：合併結果相對 `base_main_sha` 的產品檔差異 = 兩支分支的聯集；`electron/main.ts`、CLAUDE.md 確認 T1045 與 T1046 的改動都在；範圍外檔案（相對各自工單 `affects_files`）列出，沒有寫「無」
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 完整執行（附數字；第一次不全綠照實寫、偶發單檔重跑）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0；e2e 三支通過
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）
