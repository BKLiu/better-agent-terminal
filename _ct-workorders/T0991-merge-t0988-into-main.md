---
schema_version: 1
schema_kind: workorder
id: T0991
title: "合併 `ct/T0988`（PLAN-071 P2：agy plugin、OSC 狀態、session id）→ `main`，合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T16:26:52+08:00"
updated_at: "2026-11-29T16:30:38+08:00"
started_at: "2026-11-29T16:27:55+08:00"
completed_at: "2026-11-29T16:30:38+08:00"
session_ids:
  - "f7d255ee-9782-4796-9c25-db541c8f113d"
target_version: "`0.8.1-pre.7`"
kind: merge
merges:
  - "ct/T0988"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 5afae377c88044be40b2b91c1c999e70be84a514
merge_target: main
waiting_user: "U-99"
depends_on: [T0988]
related:
  - "D559；T0988（`590e2cfd`，base `b111d678`，49 檔）；`main` 自 base 起併入 T0989 / T0990（新分頁選單：`ThumbnailBar.tsx`、三個語系檔、`CLAUDE.md`、`docs/agent-guide/claude-session-name.md`、選單測試），與 T0988 同動語系檔、CLAUDE.md、`claude-session-name.md` → 判準 1 不成立，派本單。BAT `--worktree-status` `conflicts: []`（git merge-tree 無衝突）"
affects_files:
  - _ct-workorders/T0991-merge-t0988-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T0988`（已存在就停下回報）。出現衝突 → `merge --abort`，回報 `PARTIAL`（建議改模式 ②），不自行解衝突。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔（`git -C <主 checkout> commit --only _ct-workorders/T0991-merge-t0988-into-main.md`）。Windows 的 git 指令一律加 `-c core.longpaths=true`。"
  - "🔴 合併後重點檢查（兩邊同動的檔）：三個語系檔是合法 JSON、T0989 的 `terminal.addMenuRecommended` 與 T0988 新增的 key 都在；`CLAUDE.md` 的「Claude 分頁的 session 名稱」節同時有 T0990 的入口位置描述與 T0988 新增的句子；`docs/agent-guide/claude-session-name.md` 同理。"
  - "🔴 不執行 agy、不跑任何實機（本單只驗合併後的樹）。公開 repo（D176）。yolo：不得問使用者，判讀問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0991 — 合併 `ct/T0988` → `main`

## 背景

T0988（PLAN-071 P2）完成（`590e2cfd`，base `b111d678`）。期間 `main` 併入 T0989 / T0990（新分頁選單），兩邊同動語系檔、`CLAUDE.md`、`docs/agent-guide/claude-session-name.md`；git merge-tree 判定無衝突，但產品檔已前進，塔台直接合併判準第 1 條不成立，依規則派本單在整合 worktree 合併並跑完整驗證。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T0988` = `590e2cfd9190655dbd6050d603da8eabbde76265`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T0988 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T0988 agy plugin, OSC state, session id (PLAN-071 P2)" ct/T0988`。
4. 出現任何衝突 → `git merge --abort`，停下回報 `PARTIAL`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對：`git diff --name-only <base_main_sha> <merge commit>` = T0988 的變更檔（49 檔）；其他檔算範圍外，照實回報
- [ ] 同動檔重點檢查（見 memory_overrides 第 3 點）
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

### 完成狀態

- **狀態**：`DONE`（合併無衝突，驗收全綠；未 ff `main`，留給塔台斷點 E）
- **session_id**：f7d255ee-9782-4796-9c25-db541c8f113d
- **開工**：2026-11-29T16:27:55+08:00；**完成**：2026-11-29T16:30:38+08:00

### 落點檢查

- **結果**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（`REPO_ROOT` = 主 checkout）
- C-1：工單在主 checkout `_ct-workorders/` 下 → PASS
- C-3：`affects_files` 只有本工單檔（排除 `_ct-workorders/`）→ 不適用
- C-2：工單無 `branch` 欄位 → 不適用
- 未設 `CT_HOME`（非隔離派工，合併在 `integration_worktree` 做）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 開工檢查（任務指令 1）

- 整合 worktree `status --porcelain` 為空（開工前 detached 在 `94c2feee`）
- `ct/T0988` = `590e2cfd9190655dbd6050d603da8eabbde76265` ✅
- `main`（開工時 `c61610d7`）相對 `base_main_sha` `5afae377` 只多 `_ct-workorders/**`（`T0991-…md`、`_decision-log.md`、`_tower-state.md`）✅
- `ct-merge/T0988` 原本不存在 ✅

### 合併（任務指令 2–3）

- `switch -c ct-merge/T0988 5afae377…` → `merge --no-ff … ct/T0988`：ort 自動合併 `CLAUDE.md`、`docs/agent-guide/claude-session-name.md`、三個語系檔，**無衝突**
- **merge commit**：`e9ec27f6592a7007522961c08d365f62b41e87cc`
- **parent1**：`5afae377c88044be40b2b91c1c999e70be84a514`（= `base_main_sha`）
- **parent2**：`590e2cfd9190655dbd6050d603da8eabbde76265`（= `ct/T0988`）
- **驗收時的 SHA**：`e9ec27f6…`（= merge commit；驗收後整合 worktree 仍乾淨、HEAD 未變）

### 驗收

| 項目 | 結果 | 證據 |
|---|---|---|
| 樹比對 | PASS | `git diff --name-only 5afae377 e9ec27f6` 49 檔，與 `git diff --name-only b111d678 590e2cfd`（T0988 變更檔）逐行相同；範圍外檔案：無 |
| 語系檔 | PASS | `en` / `zh-CN` / `zh-TW` 合併後皆為合法 JSON（鍵數 1507 / 1506 / 1506）；T0989 的 `terminal.addMenuRecommended` 在（`recommended` / `推荐` / `推薦`）；T0988 新增的 5 鍵（`agy-plugin-missing`、`agy-plugin-outdated`、`agyContinue`、`resumeContinue`、`resumedAgyContinue`）與 main 新增的 1 鍵在合併結果中值皆相同、無應刪未刪的鍵 |
| `CLAUDE.md` | PASS | 兩邊相對 `b111d678` 的新增行全在合併結果、刪除行都已不在（T0988 +3/-2：「Antigravity CLI」節 P2 句與「blocked 狀態偵測」節 codex 句；main +1/-1：「Claude 分頁的 session 名稱」節的 T0989 / T0990 入口位置描述）。註：T0988 沒有改「Claude 分頁的 session 名稱」節，它的新句在上述兩節 |
| `docs/agent-guide/claude-session-name.md` | PASS | 同法比對：T0988 +6（新小節「runtime 中立的 `agentKind` / `agentSessionId`」）、main +3/-1（「以塔台開啟 Claude」入口與順序）皆在 |
| `npm ci` | PASS | exit 0，added 749 packages（`electron-winstaller` install script 被擋屬預期，見 CLAUDE.md） |
| `npm run test:unit` | PASS（第一次完整執行） | Test Files 543 passed / 3 skipped（546）；Tests 9784 passed / 41 skipped（9825）；0 失敗；63.66 s |
| `npm run typecheck` | 0 | exit 0，`error TS` 0 筆 |
| `npm run typecheck:electron` | 0 | exit 0，`error TS` 0 筆 |
| `npx vite build` | PASS | exit 0 |
| 主 checkout 髒檔重疊 | PASS | 主 checkout `status --porcelain` 為空（0 筆），與合併檔無重疊 |

檢查用的兩個腳本只放在 session scratchpad（語系檔鍵比對、兩邊新增／刪除行比對），沒有放進 repo。

### 給塔台（收單 SHA 比對）

- 驗收期間 `main` 前進到 `31d15c8a`（本單 `IN_PROGRESS` 記帳 commit），相對 parent1 只多 `_ct-workorders/**` → 依 `merge-workorder.md` § 收單 SHA 比對五步 第 5 步，在整合分支再 `merge --no-ff main` 一次後 ff 即可（產品樹相同，不必重跑驗收）。本單收單 commit 會再讓 `main` 前進，同樣只動 `_ct-workorders/**`。
- 本單沒有 ff `main`、沒有 push / tag / workflow、沒有刪分支；整合 worktree 停在 `ct-merge/T0988`（未 detach，留給 ff）。

### 遭遇問題

- 無。`test:unit` 輸出中的 `fatal: not a git repository`、`No such remote 'origin'`、`HTMLCanvasElement's getContext()` 為既有測試的雜訊（測試在暫存目錄跑 git／jsdom 無 canvas），不影響結果。

### 互動紀錄

- 無（yolo，未向塔台提問）。

### Commit

- 產品：merge commit `e9ec27f6`（整合 worktree 的 `ct-merge/T0988`）
- 工單：`31d15c8a`（`IN_PROGRESS`）；收單 commit 見本檔下一個 commit
