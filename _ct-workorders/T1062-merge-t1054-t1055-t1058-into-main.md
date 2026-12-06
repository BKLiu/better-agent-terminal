---
schema_version: 1
schema_kind: workorder
id: T1062
title: "合併 `ct/T1058`（關分頁焦點優先回 Agent）、`ct/T1054`（縮圖中鍵關分頁）、`ct/T1055`（連結重畫點擊補救）→ `main`，合併後跑完整驗證與相關 e2e"
type: chore
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-12-06T21:19:48+08:00"
started_at: "2026-12-06T21:20:47+08:00"
updated_at: "2026-12-06T21:26:32+08:00"
completed_at: "2026-12-06T21:26:32+08:00"
session_ids:
  - "1e05bf09-e6d8-41a9-85d0-a2d8c5dbb0ba"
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

### 完成狀態

- **狀態**：DONE（模式 ② `conflict`；實際無衝突）
- **合併分支**：`ct-merge/T1062`（整合 worktree `D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`）
- **head / 驗收 SHA**：`277da1248ea4260cd233d780aa54a65e41b47ebc`（所有驗收都跑在這個 commit，= 最後一個 merge commit）
- **session_id**：1e05bf09-e6d8-41a9-85d0-a2d8c5dbb0ba

### 落點檢查

- **結果**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 下 → PASS；C-3：`CLAUDE.md` 存在 → PASS；C-2：工單無 `branch` 欄位，不比對
- `CT_HOME` 未設定（非 worktree 派工；合併在 `integration_worktree` 做，工單寫在主 checkout）；`BAT_WORKSPACE_ID` 已設定（只記錄存在）；`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`

### 開工確認（步驟 1）

- 整合 worktree `status --porcelain` 為空，原本 detached 在 `8c7f0961`
- `ct/T1058` = `379856fb37fb17b2077380fe55900ffb54c799e5`、`ct/T1054` = `4e4076d4512bba19b4193239ebe564c8f3f38b2a`、`ct/T1055` = `dd9362b1e98ae84735625dce291289661be86277`（皆符合）；三支 merge-base 皆 `4fa97846`
- `main` 開工時 = `99bafa73`；`git diff --name-only cc732067..main` 只有 `_ct-workorders/T1062-…md`、`_decision-log.md`、`_tower-state.md`（全在 `_ct-workorders/**`）
- `4fa97846..cc732067` 沒有任何 `_ct-workorders/**` 以外的變更
- `ct-merge/T1062` 開工前不存在，從 `base_main_sha` `cc732067` 建立

### Merge commits

| 順序 | 分支 | merge commit | parent1 | parent2 | 衝突 |
|---|---|---|---|---|---|
| 1 | `ct/T1058` | `d08b73d5c6f2c7c72e6b7aaab50c57ceb8e9aedc` | `cc732067d0b4e3767c0103cc8b9f19dfc9555cfe` | `379856fb37fb17b2077380fe55900ffb54c799e5` | 無 |
| 2 | `ct/T1054` | `c1b009f3530b9d95beafc2f00da39a8b8e4c7a44` | `d08b73d5c6f2c7c72e6b7aaab50c57ceb8e9aedc` | `4e4076d4512bba19b4193239ebe564c8f3f38b2a` | 無 |
| 3 | `ct/T1055` | `277da1248ea4260cd233d780aa54a65e41b47ebc` | `c1b009f3530b9d95beafc2f00da39a8b8e4c7a44` | `dd9362b1e98ae84735625dce291289661be86277` | 無（`CLAUDE.md` ort 自動合併） |

commit 訊息：`merge(ct): T1058 focus an agent tab of the same workspace after closing the focused tab` / `merge(ct): T1054 middle-click a thumbnail tab to close it, same as ✕` / `merge(ct): T1055 open a link whose row is redrawn between press and release`。

### 驗收結果

- [x] **衝突檔**：無。三次 `merge --no-ff` 都由 ort 策略直接完成；`CLAUDE.md` 被 T1054 與 T1055 改到不同小節，自動合併。
- [x] **樹比對**：`git diff --name-only cc732067 277da124`（排除 `_ct-workorders/**`）與三支分支各自 `4fa97846..ct/T####` 的檔案聯集完全相同（14 檔）。只被一支分支改到的 13 個檔，合併結果的 blob 與該分支逐一相同。兩支都改到的只有 `CLAUDE.md`：「Worker 分頁回收」節的「關閉路徑」行（T1054，加「縮圖中鍵同 ✕」）與「終端連結」節新增的「連結列在按下與放開之間被重畫」行（T1055）都在。
  - T1058：`src/stores/workspace-store.ts`、`src/stores/__tests__/workspace-store.closeFocusAgent.test.ts`
  - T1054：`CLAUDE.md`、`docs/agent-guide/worker-tab-recycle.md`、`src/components/TerminalThumbnail.tsx`、`src/components/ThumbnailBar.tsx`、`src/components/WorkspaceView.tsx`、`src/components/__tests__/thumbnail-middle-click-close.test.tsx`
  - T1055：`CLAUDE.md`、`docs/agent-guide/terminal-links.md`、`e2e/t1055-link-click-redraw.spec.ts`、`src/components/TerminalPanel.tsx`、`src/lib/__tests__/terminal-link-click.test.ts`、`src/lib/terminal-link-click.ts`、`src/lib/terminal-tracking-links.ts`
  - **範圍外檔案**（對照各自工單 `affects_files`）：無
- [x] **`npm ci`**（整合 worktree）：exit 0；結尾 `electron-winstaller` install script 被擋，屬預期（CLAUDE.md「npm 12 install scripts」）
- [x] **`npm run test:unit`**：第一次完整執行 Test Files 1 failed / 586 passed / 2 skipped（589），Tests 1 failed / 10350 passed / 42 skipped（10393），Errors 1（同一案例的 unhandled rejection）。失敗的是 `electron/remote/__tests__/headless-blocked-state-e2e.test.ts` 的 T0600 案例：`headless harness: invoke terminal:wait timed out after 5000ms`。這個檔與三支分支的改動無關（三支都沒碰 `electron/**`），判定為全套並行負載下的偶發逾時。單檔重跑 `npx vitest run electron/remote/__tests__/headless-blocked-state-e2e.test.ts`：1 file / 8 tests 全部通過。
- [x] **`npm run typecheck`** = 0（exit 0）
- [x] **`npm run typecheck:electron`** = 0（exit 0）
- [x] **`npx vite build`**：exit 0
- [x] **e2e 四支**（`npx playwright test … --reporter=list`，都是 `launchIsolated` 隔離實例＋ `mkdtemp`，沒碰使用者的 BAT 與 userData）：4 passed（1.1 m）
  - `t0531-empty-workspace-view.spec.ts` ok（1.6 s）
  - `t0532-default-terminal-no-empty-flash.spec.ts` ok（1.4 s）
  - `t1055-link-click-redraw.spec.ts` ok（31.8 s）
  - `v072-pre6-terminal-links.spec.ts` ok（32.5 s）
- [x] **主 checkout 髒檔與合併檔重疊**：無。主 checkout 只有 `_ct-workorders/T1060-feat-codex-default-model-cli-dispatch.md` 是髒的（T1060 的工單，不是本單造成，未碰）；合併檔沒有任何 `_ct-workorders/**` 檔。
- 收尾時整合 worktree `status --porcelain` 為空（`npm ci` / build / e2e 產物都在 `.gitignore` 內）

### 變更檔案

- 產品檔：無新增改動（只有三個 merge commit，沒有修補 commit）
- 主 checkout：只改本工單檔（開工 commit `c9b69afb`＋收尾 commit）

### 遭遇問題

- `test:unit` 第一次有 1 個與合併無關的偶發逾時（見上），單檔重跑通過；沒有修任何程式。

### 給塔台

- 模式 ② 的 yolo 自動 ff 條件看起來都成立：驗收全綠（unit 的那一筆是偶發、單檔重跑通過）、範圍外檔案無。ff 指令：`git -C "<主 checkout>" -c core.longpaths=true merge --ff-only ct-merge/T1062`。
- 依工單規定：沒有 ff `main`、沒有 push、沒有刪分支或 worktree；整合 worktree 現在在 `ct-merge/T1062`（不是 detached）。
- T1056 可以在 `ct-merge/T1062` 進 `main` 後開工。

### 互動紀錄

- 無（yolo，沒有向塔台提問；執行期間沒有讀到塔台補充）
