---
schema_version: 1
schema_kind: workorder
id: T0996
title: "合併 `ct/T0993`（PLAN-071 P4：agy 當 CT 塔台＋「以塔台開啟 Antigravity」）→ `main`：解 `CLAUDE.md` 與 `docs/agent-guide/antigravity-cli.md` 的衝突（與 P3 T0992 同改），合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T17:07:58+08:00"
started_at: "2026-11-29T17:09:27+08:00"
updated_at: "2026-11-29T17:13:30+08:00"
completed_at: "2026-11-29T17:13:30+08:00"
session_ids:
  - "438a055e-ca05-41cc-a580-d8852aea06e8"
target_version: "`0.8.1-pre.7`"
kind: merge
merges:
  - "ct/T0993"
merge_mode: conflict
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 3bc36efaf5dfdbbf418140b393ccc61b71f3ebf0
merge_target: main
waiting_user: "U-101"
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

### 完成狀態

- **狀態**：DONE（模式 ② 衝突解決；不 ff `main`）
- **完成時間**：2026-11-29T17:13:30+08:00
- **session_id**：438a055e-ca05-41cc-a580-d8852aea06e8

### 落點檢查

- 結果：PASS。C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS。C-1：工單在主 checkout 之下 → PASS。C-3：`affects_files` 只有本工單（`_ct-workorders/**` 排除）→ 不適用。C-2：沒有 `branch` 欄位。
- `CT_HOME` 未設定（非 worktree 派工）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`；`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`。

### 開工前確認

- 整合 worktree 開工時乾淨（detached 在 `fce3b506`）。
- `ct/T0993` = `8984fd4c4394a2a0e6c04b3de258120b923bc398`（相符）。
- `main` = `e20929cb`，`git diff --name-only 3bc36efa..main` 只有 `_ct-workorders/**`（BUG-241、T0996、T0997、`_bug-tracker.md`、`_decision-log.md`、`_tower-state.md`）→ 符合。
- `ct-merge/T0993` 開工前不存在，從 `base_main_sha` 開出。

### 合併結果

- merge commit：`8eacd2eadfb60d6aed40a065dabdba8687d7db55`（分支 `ct-merge/T0993`）
- parent1：`3bc36efaf5dfdbbf418140b393ccc61b71f3ebf0`（= `base_main_sha`）
- parent2：`8984fd4c4394a2a0e6c04b3de258120b923bc398`（= `ct/T0993`）
- 驗收 SHA：`8eacd2eadfb60d6aed40a065dabdba8687d7db55`（= merge commit；驗收期間沒有新 commit）
- 合併後整合 worktree `git status --porcelain` 為空（`dist-electron/` 等建置產物在 `.gitignore`）。

### 衝突檔

#### `CLAUDE.md`（「Antigravity CLI（agy）分頁」節，1 處）

- **main（P3 T0992）意圖**：P3 已修好 helper 派工，所以刪掉 `--agent agy` 行結尾的「helper 派工目前送 `agy <prompt>` 會 exit 2（P3 修）。」；P3 行本身在衝突區外（「找不到 agy」行之後）。
- **ct/T0993（P4）意圖**：P4 讓 T0965 / T0968 的 Esc 直接適用 agy 塔台，所以刪掉 P2 行結尾的「P2 不對 agy 送選單 Esc。」；新增 P4 行。
- **解法**：`--agent agy` 行取 main 版、P2 行取 T0993 版（兩邊的刪除都保留），P4 行移到 P3 行之後。結果順序：別名 → P2 → 找不到 agy → P3 → P4 → 規則檔 → docs 連結。
- **理由**：兩邊刪的都是已被自己那一階段改掉、不再成立的句子，只取一邊就會留下過時的說法；依工單指示照 P1 → P2 → P3 → P4 排。`##` 標題沒改，其他節沒動。沒有重複句。

#### `docs/agent-guide/antigravity-cli.md`（2 處）

1. **`## P3` / `## P4` 節**：main 新增整個〈P3：helper 派工與面板一鍵派工〉節，T0993 在同一位置新增〈P4：agy 當 CT 塔台〉節。解法：兩節都保留，P3 在前、P4 在後，中間補一行空行。理由：兩節各自獨立、沒有重疊內容。
2. **〈後續階段（PLAN-071）〉**：main 把 P3 行改成「（T0992，見上方〈P3〉）…」、P4 行仍是舊的「P4：塔台（`--set-role`、回合訊息卡）。」；T0993 的 P3 行是舊的、P4 行改成「（T0993，見上方〈P4〉）…」。解法：P3 行取 main 版、P4 行取 T0993 版。理由：各取已完成那一階段的更新版本，舊的預告句去掉（避免 P3／P4 各出現兩次）。
- **衝突區以外的一處小改**：文件標題（auto-merge 結果是 main 的「…P3 / T0992）」）補上「、P4 / T0993」，與內文一致。兩邊都沒有這個字串，是我加的；只動標題，沒改內容。
- 檢查：`P2 不送選單 Esc` 只剩在 P2〈OSC 7501〉的歷史說明裡，該行在 T0993 已附「P4（T0993）起…送 Esc」（auto-merge 取 T0993 版），沒有互相矛盾的句子。

### 自動合併的共同檔

- `src/components/WorkspaceView.tsx`（兩邊都改了）：main 的兩處 `resolveControlTowerWorkOrderCommand(…, undefined, workspace.folderPath)`（exec / done）都在；T0993 新增的 40 行逐行比對都在合併結果中（missing = 0）。
- 語系檔 `src/locales/en.json` / `zh-CN.json` / `zh-TW.json`：自 base 起只有 T0993 改過（main 沒動），三個檔都是合法 JSON，`terminal.openAgyAsTower` / `terminal.openAgyAsTowerHint` 都在。
- 兩邊都改的檔總共只有上面 3 個（`CLAUDE.md`、`antigravity-cli.md`、`WorkspaceView.tsx`）。

### 範圍外檔案

- 合併結果相對 `base_main_sha` 共 30 個非 `_ct-workorders/**` 檔，以 T0993 `affects_files`（含目錄前綴 `src/lib/`、`src/components/`、`docs/agent-guide/`、`e2e/` 等）比對後，範圍外的只有：
  - `src/types/tower-cards.ts`：`TowerCardSource` 從 `'hook' | 'panel'` 加上 `'osc'`，並更新註解（agy 塔台 OSC `state=done` 的 `msg`，U-87 需要）。只多一個型別成員，與預期一致。

### 驗收（全部跑在 `8eacd2ea`）

| 項目 | 結果 |
|---|---|
| 整合 worktree `npm ci` | 完成（只有既有的 `electron-winstaller` install script 被擋的提示，屬預期） |
| `npm run test:unit` | 第一次完整執行即綠：Test Files 546 passed / 3 skipped（549）；Tests 9838 passed / 41 skipped（9879）；65.03 s；exit 0 |
| `npm run typecheck` | exit 0（0 個錯誤） |
| `npm run typecheck:electron` | exit 0（0 個 `error TS`） |
| `npx vite build` | exit 0 |
| 隔離 e2e `e2e/t0993-open-agy-as-tower.spec.ts`、`e2e/t0644-open-claude-as-tower.spec.ts` | 2 passed（13.6 s）；隔離實例自己的 userData 與 Terminal Server，結束後 server 已停止、runtime userData 已刪除；用假 agy，沒有執行真的 agy |
| 主 checkout 髒檔 | `git status --porcelain` 為空 → 沒有與合併檔重疊的髒檔 |

### 遵守事項

- 沒有 ff `main`、push、建 tag、觸發 workflow、刪分支；沒有用 `--force` / `reset --hard` / rebase / `stash` / `checkout --` / `restore`。git 指令都帶 `-c core.longpaths=true`。
- 主 checkout 只寫本工單檔。
- 沒有遇到需要改寫邏輯的情況，不需要建議改用模式 ③。

### 互動紀錄

- [17:09] 開工；yolo，沒有問題要問塔台。
- [17:13] 三個檢查點都看過了，沒有塔台補充段落。

### 遭遇問題

- 無。

### 後續

- 交給塔台：做收單 SHA 比對五步、斷點 E 之後 `git -C <主 checkout> merge --ff-only ct-merge/T0993`（`main` 自 parent1 起只多了 `_ct-workorders/**`，見 § 收單 SHA 比對五步 第 5 步）。有範圍外檔案（`src/types/tower-cards.ts`），依模式 ② 規則 yolo 會停在斷點 E。
