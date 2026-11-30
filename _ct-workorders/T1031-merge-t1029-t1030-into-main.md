---
schema_version: 1
schema_kind: workorder
id: T1031
title: "合併 `ct/T1029`（agy 全螢幕滾輪＋文件）、`ct/T1030`（BUG-255 Shift＋點擊開連結）→ `main`，合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T13:16:54+08:00"
updated_at: "2026-11-30T13:21:40+08:00"
started_at: "2026-11-30T13:18:23+08:00"
completed_at: "2026-11-30T13:21:40+08:00"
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
session_ids:
  - "8efe2ed9-a59d-46e6-a747-b83245a0ea35"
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

### 完成狀態
- **狀態**：DONE（模式 ② `conflict`；實際無衝突）
- **session_id**：8efe2ed9-a59d-46e6-a747-b83245a0ea35

### 落點檢查
- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS；C-1 PASS；C-3 只有本工單檔（`_ct-workorders/**` 排除）→ not applicable；C-2 無 `branch` 欄位。
- `CT_HOME` 未設定（非 BAT worktree 派工；合併在 `integration_worktree` 進行）。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。

### 開工檢查（任務指令 1）
- 整合 worktree `status --porcelain` 為空（原為 detached `cb860e66`）。
- `ct/T1029` = `64bbd5229160436ae3ccb8291642806a6ad45ef0`、`ct/T1030` = `9150371d173c726c14cf470fe5c1b73bbcba607c`，與工單相符。
- `main` = `7da8e0d4`（開工時），`base_main_sha..main` 只有 `_ct-workorders/**`（`T1031-…`、`_bug-tracker.md`、`_decision-log.md`、`_tower-state.md`）。`ct-merge/T1031` 原本不存在。

### 合併結果
| merge commit | 訊息 | parent1 | parent2 |
|---|---|---|---|
| `860d81a9fcc4fdf33ae196ca88537b1d5b114447` | `merge(ct): T1029 agy full-screen wheel reports and rendering mode docs` | `0106d6caef2b46323dab3f37d1e1a50eeb5b8e49`（`base_main_sha`） | `64bbd5229160436ae3ccb8291642806a6ad45ef0`（`ct/T1029`） |
| `e1c00b6562ef7f05363dd00751cd31544deb8abf` | `merge(ct): T1030 Shift + click opens links under mouse tracking` | `860d81a9fcc4fdf33ae196ca88537b1d5b114447` | `9150371d173c726c14cf470fe5c1b73bbcba607c`（`ct/T1030`） |

- 分支：`ct-merge/T1031`，head = `e1c00b6562ef7f05363dd00751cd31544deb8abf`；驗收跑在同一個 SHA（`validated_sha` = head）。
- 衝突：**無**。兩次 `--no-ff` 都由 ort 自動完成（第二次 `Auto-merging CLAUDE.md`、`src/components/TerminalPanel.tsx`，無衝突標記）。

### 驗收
- [x] 樹比對：`git diff --name-only 0106d6ca e1c00b65`（排除 `_ct-workorders/**`）= `d95060d1..ct/T1029` ∪ `d95060d1..ct/T1030` 的聯集，`diff` 完全相同（13 檔）：
  `CLAUDE.md`、`README.md`、`docs/agent-guide/antigravity-cli.md`、`docs/agent-guide/terminal-context-menu.md`、`docs/agent-guide/terminal-links.md`、`docs/agent-guide/terminal-wheel-reports.md`、`src/components/TerminalPanel.tsx`、`src/components/__tests__/terminal-wheel-reports-agy-t1029.test.tsx`、`src/lib/__tests__/terminal-tracking-links.test.ts`、`src/lib/__tests__/terminal-wheel-reports.test.ts`、`src/lib/terminal-file-links.ts`、`src/lib/terminal-tracking-links.ts`、`src/lib/terminal-wheel-reports.ts`。`d95060d1..base_main_sha` 沒有產品檔。
  - `TerminalPanel.tsx`：T1029 的 `wheelReportProfile` / `WheelReportProfile` import、`wheelProfile` 與依 profile 重建 `WheelLineAccumulator`、`[wheel-reports]` 日誌多 `preset=`；T1030 的 `attachTrackingLinkClicks` / `createLinkActivationGate` import、`claimLinkActivation`（WebLinksAddon 與 file link `activate`）、`trackingLinkClicks` 接線與 `dispose()`，兩邊都在。
  - `CLAUDE.md`：「Codex 分頁的滾輪回報」節的接管條件改為含 `antigravity-cli`（T1029）；「終端連結」節新增 Shift＋點擊一行（T1030），兩句都在。
- [x] 範圍外檔案：**無**（13 檔都在 T1029 或 T1030 的 `affects_files` 內；`src/lib/terminal-tracking-links.ts` 屬 T1030 的 `src/lib/`）。
- [x] 整合 worktree：`npm ci` exit 0（結尾 `electron-winstaller` install-scripts 警告，屬 CLAUDE.md 所述預期）；`npm run test:unit` 第一次即全綠：**Test Files 572 passed | 3 skipped (575)、Tests 10139 passed | 41 skipped (10180)**，exit 0，無偶發逾時需重跑；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0；`npm run verify:helpers` OK（6 個 helper，與 server bundle 同組）。
- [x] 主 checkout：`git status --porcelain` 為空（本工單檔已 commit），沒有與合併檔重疊的髒檔。

### 遭遇問題
- 無。

### 未執行（依工單）
- 未 ff `main`、未 push、未建 tag、未觸發 workflow；未刪分支 / worktree；未執行 claude / agy、W6、e2e、`build:dir`。整合 worktree 停在 `ct-merge/T1031`、工作樹乾淨。

### 互動紀錄
- 無（yolo，未提問）。

### Commit
- 產品：合併 commit 在整合 worktree 分支 `ct-merge/T1031`（見上表）；主 checkout 只 commit 本工單檔。

