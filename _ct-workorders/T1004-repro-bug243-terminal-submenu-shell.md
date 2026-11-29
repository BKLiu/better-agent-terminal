---
schema_version: 1
schema_kind: workorder
id: T1004
title: "BUG-243：重現「+ → 終端 ▸ → Git Bash」在全域 shell = pwsh 時開出 pwsh 分頁；重現就修，沒重現附證據"
type: bugfix
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-29T21:38:42+08:00"
started_at: "2026-11-29T21:42:06+08:00"
updated_at: "2026-11-29T21:42:06+08:00"
target_version: "`0.8.1-pre.8`（D583）"
depends_on: []
related:
  - "BUG-243（T1002 觀察；證據在驗收目錄 `%LOCALAPPDATA%/ct650-accept/results-650/W1.md` 步驟 1，唯讀）"
  - "T0989 / T0990（新分頁選單順序：終端 ▸ 第一項）"
affects_files:
  - _ct-workorders/T1004-repro-bug243-terminal-submenu-shell.md
  - _ct-workorders/BUG-243-terminal-submenu-git-bash-opens-pwsh.md
  - src/components/ThumbnailBar.tsx
  - src/stores/workspace-store.ts
  - src/lib/
  - src/types/
  - electron/pty-manager.ts
  - electron/handlers/pty.ts
  - src/**/__tests__/
  - electron/__tests__/
  - docs/agent-guide/
  - CLAUDE.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 分支：只在 `ct/T1004` 寫檔（base = 派工當下的 `main`）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-243（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。與 T1003（並行，面板派工的 agy 分頁）可能同動 `src/stores/workspace-store.ts`、`electron/pty-manager.ts`、CLAUDE.md：只改自己的段落。"
  - "🔴 先重現：隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime），Settings 全域 shell 設 pwsh，從「+ → 終端 ▸」逐一選每個 shell（至少 Git Bash、pwsh、cmd；有 WSL 就列出但不必開），在分頁裡印出實際的 shell（例如 `$0` / `$PSVersionTable` / `ver`）與 BAT 記錄的分頁 shell。再用全域 shell = Git Bash 反過來選 pwsh。點擊要確認點到的是子選單項目本身（截圖或 DOM 斷言），T1002 的觀察可能是點擊落點問題。從 Git Bash 啟動驅動時先 `unset ORIGINAL_PATH`（T1002〈偏差〉1）。"
  - "🔴 重現 → 找原因（附 `檔:行`）並修，子選單選哪個 shell 就開哪個，其他入口（預設新分頁、agent 分頁、helper 派工的 shell 解析 `resolveDispatchShell`）行為不變；加測試。沒重現 → 不改程式，回報區附證據（每個組合的截圖或輸出），BUG-243 由塔台結案（NOT_A_DEFECT）。"
  - "🔴 驗證（有改程式時）：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。不回歸（R-G003）：新分頁選單順序與標籤（T0989 / T0990）、「以塔台開啟 Claude / Antigravity」（T0944 / T0993）、派工 shell 解析（T0593 / T0598）逐一核對，回報區列〈相關通過案例〉。預期不改 Terminal Server / holder；若必須改，寫出 holder key 是否改變。"
  - "🔴 BUG 單：修好 → BUG-243 改 FIXED 並附 commit；沒重現 → 寫證據、狀態留給塔台。`_bug-tracker.md` 由塔台更新，Worker 不改。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫帳號、email、權杖、家目錄真實路徑（寫 `<使用者資料夾>`）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1004 — BUG-243：終端子選單的 shell 選擇

## 背景

聯合驗收 T1002 的 S1（全域 shell = pwsh）用 Playwright 點「+ → 終端 ▸ → Git Bash」，開出的是 pwsh 分頁。只觀察到一次、沒深究，可能是點擊落點問題。

## 範圍

- 隔離實例重現；重現就修，沒重現附證據。

## 不做

- 改選單順序與標籤、改派工 shell 解析、發版。

## 驗收

- [ ] 各 shell × 全域 shell 組合的結果表（附證據）
- [ ] 重現 → 原因 `檔:行`、修正、測試、〈相關通過案例〉；沒重現 → 證據
- [ ] BUG-243 狀態或證據更新

---

## 回報區

（Worker 填寫）
