---
schema_version: 1
schema_kind: workorder
id: T1027
title: "合併 `ct/T1025`（BUG-254）、`ct/T1026`（BUG-253）→ `main`，合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-30T12:11:05+08:00"
updated_at: "2026-11-30T12:16:21+08:00"
started_at: "2026-11-30T12:12:39+08:00"
completed_at: "2026-11-30T12:16:21+08:00"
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
session_ids:
  - "9b150db1-380d-4a2d-b72b-898cdcc4a364"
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

- [x] 樹比對：最終 commit 對 `base_main_sha` 的產品檔差異 = 兩分支變更檔聯集（列出）；`CLAUDE.md` 同時有 T1025 與 T1026 的改動
- [x] 範圍外檔案逐檔說明（預期 2 個）
- [x] 整合 worktree `npm ci`；`npm run test:unit` 完整執行（附數字；第一次不全綠時照實寫，偶發逾時單檔重跑附結果並說明是否已知偶發：BUG-251 / BUG-252、`docker-bundle-volume`、`headless-blocked-state-e2e`）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0；`npm run verify:helpers` OK
- [x] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

### 完成狀態

- **狀態**：DONE（模式 ② `conflict`；實際無衝突）
- **合併分支**：`ct-merge/T1027`（整合 worktree，開工前乾淨、分支原本不存在）
- **最終 merge commit（驗收 SHA）**：`6bf843ccf0ce7bac7dd0494398a5b0f9819ace88`；`validated_sha` = `head_sha` = 此 SHA
- **session_id**：9b150db1-380d-4a2d-b72b-898cdcc4a364

### 落點檢查

- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 下 → PASS
- C-3：`affects_files` 只有 `_ct-workorders/**` → 不適用
- C-2：無 `branch` 欄位 → 不適用
- `CT_HOME` 未設定（非 BAT 隔離 worktree）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- 結論：PASS

### 開工核對（任務指令 1）

- 整合 worktree `status --porcelain` 為空（原本 detached 在 `914a7ecd`）
- `ct/T1025` = `2eebb0bf677a386cbca568b83a87129566b65f2f` ✅；`ct/T1026` = `99f8796eb0823521c019fe4e6336b9245ee7cf50` ✅
- `main` = `364ad61e`；`989ae8b4..main` 只多 `_ct-workorders/T1027-…`、`_bug-tracker.md`、`_decision-log.md`、`_tower-state.md`（全在 `_ct-workorders/**`）✅

### merge commit

| 順序 | merge commit | parent1 | parent2 | 衝突 |
|---|---|---|---|---|
| ① T1025 | `f16fb7e62d674a5e90c019eec5c73a519b807cc4` | `989ae8b40a7bee1f8c5259d27598465b4cade261`（`base_main_sha`） | `2eebb0bf677a386cbca568b83a87129566b65f2f`（`ct/T1025`） | 無 |
| ② T1026 | `6bf843ccf0ce7bac7dd0494398a5b0f9819ace88` | `f16fb7e62d674a5e90c019eec5c73a519b807cc4` | `99f8796eb0823521c019fe4e6336b9245ee7cf50`（`ct/T1026`） | 無（`CLAUDE.md` 由 ort 自動合併，兩邊改不同節） |

衝突檔：無，所以沒有「雙方意圖 / 解法」可寫。

### 樹比對

- `git diff --name-only 989ae8b4 6bf843cc`（排除 `_ct-workorders/**`）與 `c702ad45..ct/T1025` ∪ `ba5f454d..ct/T1026` 的聯集**完全相同**（`diff` 無輸出），共 21 檔：
  - T1025（11）：`CLAUDE.md`、`docs/agent-guide/tower-tab-title.md`、`docs/agent-guide/upgrade-interruption.md`、`electron/__tests__/tower-role-restore.test.ts`、`electron/main.ts`、`electron/preload.ts`、`electron/terminal-role.ts`、`src/App.tsx`、`src/stores/__tests__/tower-role-resync.test.ts`、`src/stores/tower-role-resync.ts`、`src/types/electron.d.ts`
  - T1026（11）：`CLAUDE.md`、`docs/agent-guide/README.md`、`docs/agent-guide/terminal-stick-to-bottom.md`、`src/components/TerminalPanel.tsx`、`src/components/__tests__/terminal-scroll-to-bottom-button.test.tsx`、`src/lib/__tests__/terminal-stick-to-bottom.test.ts`、`src/lib/terminal-stick-to-bottom.ts`、`src/locales/en.json`、`src/locales/zh-CN.json`、`src/locales/zh-TW.json`、`src/styles/panels.css`
  - 兩邊共有只有 `CLAUDE.md`
- 除 `CLAUDE.md` 外，每個檔在最終 commit 的 blob 都等於其來源分支的 blob（逐檔 `rev-parse HEAD:<f>` 對 `ct/T####:<f>`，無差異）
- `CLAUDE.md`（`989ae8b4..6bf843cc`，+8 / −1）同時有兩邊的改動：
  - T1025：第 121 行「塔台分頁標題（T0562，D147）」節的 yolo 判定那一點改寫（−1 / +1）
  - T1026：第 160–166 行新增「## 終端分頁跟到底與「捲動至底部」按鈕（T1026 / BUG-253）」節（+7）

### 範圍外檔案

相對 `base_main_sha`、不在 T1025 / T1026 `affects_files` 的檔案正好 2 個，都來自 T1025，與預期相同：

| 檔案 | 改了什麼 | 是否只有型別 / 一個 preload 方法 |
|---|---|---|
| `electron/preload.ts` | `electronAPI.terminal` 在 `onRoleChanged` 之後新增一個方法 `resendTowerRoles: (): Promise<number> => ipcRenderer.invoke('terminal:resend-tower-roles')`，加一行註解（+2） | 是：只有這一個 preload 方法，沒有其他改動 |
| `src/types/electron.d.ts` | `ElectronAPI.terminal` 介面新增 `resendTowerRoles: () => Promise<number>` 與 JSDoc（+2） | 是：只有型別宣告 |

### 驗證（全部跑在 `6bf843cc`，整合 worktree）

| 項目 | 結果 |
|---|---|
| `npm ci` | exit 0（結尾 `electron-winstaller` install script 被擋的警告屬預期，見 CLAUDE.md「本機開發：npm 12 install scripts」） |
| `npm run test:unit` | exit 0，第一次即全綠：Test Files 570 passed / 3 skipped（573）；Tests 10104 passed / 41 skipped（10145）；Duration 68.76 s。沒有需要重跑的偶發逾時 |
| `npm run typecheck` | exit 0，`error TS` 0 |
| `npm run typecheck:electron` | exit 0，`error TS` 0 |
| `npx vite build` | exit 0 |
| `npm run verify:helpers` | OK（6 個 runtime helper，與 server bundle 同一組） |
| build 後補跑讀 dist 的測試 | `test:unit` 在 build 之前跑，dist 可能是整合 worktree 上次留下的舊產物，所以 build 後補跑 `scripts/__tests__/asar-runtime-deps.test.mjs`、`scripts/__tests__/no-elkjs-in-dist.test.mjs`：2 檔 / 35 測試全過 |
| 整合 worktree 驗證後 `status --porcelain` | 空 |

### 主 checkout 髒檔

- `git status --porcelain` 只有本工單檔 `_ct-workorders/T1027-merge-t1025-t1026-into-main.md`，與合併檔沒有重疊 → `--ff-only` 不會被擋

### 遵守事項

- 沒有 ff `main`、沒有 push / tag / workflow；沒有刪分支或 worktree；沒有 `--force` / `reset --hard` / rebase / stash / `checkout --` / `restore`
- 所有 git 指令帶 `-c core.longpaths=true`；沒有執行 claude / agy、W6、e2e、`build:dir`
- 主 checkout 只寫本工單檔

### 給塔台

- 驗收全綠，但有 2 個範圍外檔案（D642 已知、內容如上表，都只是新 IPC 的 preload 方法與型別）→ 依模式 ② 規則屬斷點 E 暫停，由塔台判斷後 `git -C <主 checkout> merge --ff-only ct-merge/T1027`。
- 收單第 5 步：派單後 `main` 已前進到 `364ad61e`（只多 `_ct-workorders/**`），ff 前需在整合分支再 `merge --no-ff main` 一次（產品樹不變，不用重跑驗收）。

### 遭遇問題

- 無。

### 互動紀錄

- [12:12] 開工；yolo，沒有提問。

