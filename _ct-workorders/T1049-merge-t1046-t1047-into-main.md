---
schema_version: 1
schema_kind: workorder
id: T1049
title: "合併 `ct/T1047`（wsl-keepalive 關機結束碼）、`ct/T1046`（關機結束紀錄＋開機時間判斷）→ `main`，合併後跑完整驗證與相關 e2e"
type: chore
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-12-03T17:51:24+08:00"
updated_at: "2026-12-03T17:57:58+08:00"
started_at: "2026-12-03T17:52:38+08:00"
completed_at: "2026-12-03T17:57:58+08:00"
session_ids:
  - "e6663932-c92a-4072-86a5-bafec12f1287"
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

### 完成狀態

- **狀態**：DONE（模式 ② `conflict`，實際無衝突）
- **合併分支**：`ct-merge/T1049`（整合 worktree，從 `base_main_sha` `92526691` 開出）
- **最後 commit（= 跑驗收時的 SHA）**：`36d68b3c301699c5166f02ef52e7a3d206a4947e`
- **session_id**：e6663932-c92a-4072-86a5-bafec12f1287

### 落點檢查

- 結果：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`（REPO_ROOT = 主 checkout）→ PASS
- C-1：工單在 REPO_ROOT 下 → PASS；C-3：`CLAUDE.md`、`electron/main.ts` 存在 → PASS；C-2：工單無 `branch` 欄位，不適用
- `CT_HOME` 未設定（非 BAT worktree 派工，§ Worktree Isolation 不適用）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 開工條件（任務指令 1）

- 整合 worktree `status --porcelain` 空，detached 在 `9daa5f57`
- `ct/T1047` = `f92db4e7be552ea9ea1ed0380c8ec2206c62614b` ✅；`ct/T1046` = `c4c2719ff345206888c65765316a03c39615f393` ✅
- `main` = `59c95f2d`；`92526691..main` 只有 `_ct-workorders/**`（PLAN-072、本工單、`_decision-log.md`、`_insights/session-stats/2026-12.json`、`_tower-state.md`）✅
- `ct-merge/T1049` 事先不存在 ✅

### Merge commits

| commit | 說明 | parent1 | parent2 |
|---|---|---|---|
| `89cb1699440e2addd295952ca9d82fc5816ca6e4` | `merge(ct): T1047 wsl-keepalive 關機結束碼 0x40010004 改一般 LOG＋30 s 後重啟` | `92526691024a7beeecf220a056cb00ffc4a2ba6d`（`base_main_sha`） | `f92db4e7be552ea9ea1ed0380c8ec2206c62614b`（`ct/T1047`） |
| `36d68b3c301699c5166f02ef52e7a3d206a4947e` | `merge(ct): T1046 關機結束紀錄＋開機時間判斷，列出被中斷的 agent 分頁` | `89cb1699440e2addd295952ca9d82fc5816ca6e4` | `c4c2719ff345206888c65765316a03c39615f393`（`ct/T1046`） |

### 驗收

- [x] **衝突檔**：無。兩次 `merge --no-ff` 都由 ort 自動完成；`CLAUDE.md`、`electron/main.ts` 為 auto-merge。
- [x] **樹比對**：
  - 兩支 merge-base 都是 `8a7881d2`。`git diff --name-only --no-renames 92526691 36d68b3c`（排除 `_ct-workorders/**`）共 22 個檔，與 `8a7881d2..ct/T1047` ∪ `8a7881d2..ct/T1046` 逐行相同。
  - 只有一支改的 20 個檔：合併結果的 blob 與該分支相同。
  - 兩邊都改的 `electron/main.ts`、`CLAUDE.md`：`8a7881d2..ct/T1046` 的 ±行 = `92526691..36d68b3c` 的 ±行（T1046 改動完整進來）；`8a7881d2..92526691` 的 ±行 = `ct/T1046..36d68b3c` 的 ±行（T1044 / T1045 改動完整保留）。抽查：`main.ts` 有 `markAuxiliaryInstance`（T1045）與 `session-end` 相關程式（T1046）；`CLAUDE.md` 有「Logging」節的 `BUG-261 / T1045` 與「升級結束終端的提示與說明」節的 T1046 內容。
  - **範圍外檔案**：無。T1047 的 3 個檔都在它的 `affects_files` 內（`electron/wsl-keepalive.ts`、`electron/__tests__/`、`docs/agent-guide/multi-remote-profiles.md`）；T1046 的 19 個檔都在它的 `affects_files` 內（含 `src/components/__tests__/` → `src/**/__tests__/`、`e2e/`、`src/locales/`）。
- [x] **整合 worktree 驗證**（全部在 `36d68b3c`）：
  - `npm ci`：exit 0（結尾列出 `electron-winstaller` 被擋，屬預期，見 CLAUDE.md「npm 12 install scripts」）
  - `npx vite build`：exit 0
  - `npm run test:unit`：exit 0；**Test Files 584 passed | 2 skipped (586)；Tests 10303 passed | 42 skipped (10345)**；65.29 s。第一次即全綠，沒有重跑。
  - `npm run typecheck`：0 錯誤（exit 0）
  - `npm run typecheck:electron`：0 錯誤（exit 0）
  - e2e（`npx playwright test` 三支，**5 passed，2.1 m**）：
    - `t0578-recovery-no-direct-shell`：recover ✓、fresh start ✓
    - `t0821-upgrade-interruption`：upgrade ✓、control（同版無 toast）✓
    - `t1046-shutdown-interrupted-agents`：WM_ENDSESSION → session-end 紀錄 → 下次啟動列出 ✓（腳本確認 HWND 屬於隔離實例 pid 後才送；紀錄 `schema=1 reasons=shutdown ptys=1`；toast N = 1；teardown 後隔離 Terminal Server 不在、runtime userData 已刪）
- [x] **主 checkout 髒檔**：只有本工單檔 `_ct-workorders/T1049-merge-t1046-t1047-into-main.md`，與合併的 22 個產品檔無重疊。整合 worktree 驗證後 `status --porcelain` 為空。

### 修改檔案

- 整合 worktree：只有兩個 merge commit，沒有任何非合併改動、沒有修正 commit。
- 主 checkout：只有本工單檔。

### 遭遇問題

無。

### 互動紀錄

- [17:52] 開工，yolo，無提問。
- 塔台補充檢查（驗證前、回報前）：無新段落。

### Commit 狀態

- 產品：merge commits 見上表（在 `ct-merge/T1049`，整合 worktree）
- 工單：本檔在主 checkout 以 `git commit --only` 提交
- 未 ff `main`、未 push、未建 tag、未觸發 workflow、未刪分支或 worktree

### 後續建議

- 驗收全綠，也沒有範圍外檔案 → 符合模式 ② 的 yolo 自動 `--ff-only` 條件（斷點 E）。ff 前請照 § 收單 SHA 比對五步 確認 `main` 仍是 `59c95f2d`，或之後只多了 `_ct-workorders/**`。
