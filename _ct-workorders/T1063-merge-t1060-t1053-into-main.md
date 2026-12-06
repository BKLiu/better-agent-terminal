---
schema_version: 1
schema_kind: workorder
id: T1063
title: "合併 `ct/T1060`（Codex 預設模型 W1）、`ct/T1053`（塔台自動換新對話 A：主機端＋helper）→ `main`，合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-12-06T21:59:22+08:00"
updated_at: "2026-12-06T22:03:15+08:00"
started_at: "2026-12-06T21:59:53+08:00"
completed_at: "2026-12-06T22:03:15+08:00"
session_ids:
  - "b7650cc8-c346-4c41-8b00-a04046b70b6f"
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

### 完成狀態

- **status**：DONE（模式 ②，兩次合併皆無衝突，驗收全綠，範圍外檔案：無）
- **session_id**：b7650cc8-c346-4c41-8b00-a04046b70b6f

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（REPO_ROOT `D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/better-agent-terminal`）
- C-1：工單在 REPO_ROOT 之下 → PASS；C-3：`affects_files` 皆存在 → PASS；C-2：工單沒有 `branch` 欄位（主 checkout 在 `main`）
- `CT_HOME` 未設定（本工單不是 worktree 派工，合併在 `integration_worktree` 進行）；`CT_MODE=yolo`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`

### 開工檢查

- 整合 worktree `status --porcelain` 為空，HEAD detached 在 `22e91a13`（= `base_main_sha`）
- `ct/T1060` = `99f9e5c8b775a6c995c58d19bec5b679ad1c2821` ✅、`ct/T1053` = `bbe0fbb1c21f4d4654dcb83c87124ef14a948717` ✅
- `main`（開工時 `14520fab`）相對 `base_main_sha` 只多了 `_ct-workorders/T1063-…md`、`_decision-log.md`、`_tower-state.md` ✅
- `ct-merge/T1063` 原本不存在，已從 `base_main_sha` 開出

### 合併結果

| commit | SHA | parent1 | parent2 |
|---|---|---|---|
| `merge(ct): T1060 Codex default model W1 …` | `ed0f5ac213a103e92a33c4a3e1f80c9af00e46fe` | `22e91a13378aff655eb77f12cbc83032ec78e648`（base_main_sha） | `99f9e5c8b775a6c995c58d19bec5b679ad1c2821`（ct/T1060） |
| `merge(ct): T1053 tower auto new conversation A …` | `73a8e8e2a4b980d2aad308de01de605900ab762e` | `ed0f5ac213a103e92a33c4a3e1f80c9af00e46fe` | `bbe0fbb1c21f4d4654dcb83c87124ef14a948717`（ct/T1053） |

- `ct-merge/T1063` head = `73a8e8e2a4b980d2aad308de01de605900ab762e`；所有驗收都跑在這個 SHA（= 最後一個 merge commit）。
- **衝突檔**：無（ort 自動合併 `CLAUDE.md`、`src/components/WorkspaceView.tsx`（T1060）；`CLAUDE.md`、`docs/agent-guide/README.md`、`electron/remote/headless-entry.ts`、`src/types/index.ts`（T1053））。

### 樹比對

- 合併結果相對 `base_main_sha` 的產品檔（排除 `_ct-workorders/**`）共 47 檔 = T1060（相對其 merge-base `7788adc2`）20 檔 ∪ T1053（相對 `10256ed6`）31 檔，檔案集合完全相同；`_ct-workorders/**` 沒有變更。
- 兩支共同改的 4 檔：`CLAUDE.md`、`docs/agent-guide/README.md`、`electron/remote/headless-entry.ts`、`src/types/index.ts`。
- 內容：兩支各自的 patch（merge-base..分支）在合併結果上 `git apply -R --check` 皆成功 → 兩邊的每個 hunk 都在（含上列 4 個共同檔）。
- 只有單一分支改的檔：T1053 27 / 27 與分支 blob 相同；T1060 15 / 16 相同，唯一不同的是 `src/components/WorkspaceView.tsx`（`main` 在 T1060 開分支後也改過它，T1054；T1060 的 hunk 已確認在），屬預期。
- **範圍外檔案**（相對各自工單 `affects_files`，含目錄項目 `src/locales/`、`electron/__tests__/` 等）：無。

### 驗證（SHA `73a8e8e2`）

| 項目 | 結果 |
|---|---|
| `npm ci` | exit 0（結尾 `electron-winstaller` install script 未放行的警告屬預期） |
| `npm run test:unit` | exit 0，第一次即全綠：Test Files 595 passed / 2 skipped（597）；Tests 10470 passed / 42 skipped（10512） |
| build 後補跑 `scripts/__tests__/asar-runtime-deps.test.mjs`、`no-elkjs-in-dist.test.mjs` | 2 檔 35 / 35 passed（unit 是在 build 前跑的，這兩支需 `dist-electron`） |
| `npm run test:legacy` | exit 0：files 33 passed / 0 failed；tests 472 passed / 0 failed（not run 11 檔為腳本 `EXCLUDED` 清單） |
| `npm run typecheck` | 0（exit 0） |
| `npm run typecheck:electron` | 0（exit 0） |
| `npx vite build` | exit 0 |
| e2e `e2e/t0787-notify-into-blocked-tower.spec.ts` | **未跑**：spec 以內嵌真 `claude.exe`（`node_modules/@anthropic-ai/claude-code/bin/claude.exe`）當塔台（對假 API、隔離實例），第二個測試另用真的 codex TUI；工單規定「不執行 claude / agy / codex」，屬「需要真的 claude」→ 不跑。BUG-241 因此未在本單確認。 |

- 驗證後整合 worktree `status --porcelain` 仍為空（build 產物被 ignore）。

### 主 checkout 髒檔

- 檢查時主 checkout `status --porcelain` 為空，與 47 個合併檔無重疊。
- 注意：`main` 目前 = `9015e00e`（本單開工 commit，只改本工單檔），相對 `parent1`（`22e91a13`）只多 `_ct-workorders/**` → 依 § 收單 SHA 比對五步第 5 步，ff 前需在整合分支再 `merge --no-ff main` 一次（產品樹相同，不需重跑驗收）。本單依護欄未做。

### 遭遇問題

- 無。（自己的 `affects_files` 比對腳本第一次沒處理目錄前綴，誤列一批測試檔為範圍外，修正比對後為 0；不影響產物。）

### 互動紀錄

- 無（yolo，未提問塔台）。

### 後續

- 塔台：ff 前處理 `main` 多出的 `_ct-workorders/**` commit（見上）；e2e t0787 / BUG-241 需要另以允許執行 claude 的單子跑。
