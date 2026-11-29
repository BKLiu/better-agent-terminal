---
schema_version: 1
schema_kind: workorder
id: T1005
title: "BUG-244 重現與查因：同一個主行程內 renderer reload →  Recovery「重新開始」後，舊 Terminal Server 與它的 shell 是否結束（只查不修）"
type: research
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-29T22:01:42+08:00"
updated_at: "2026-11-29T22:03:05+08:00"
started_at: "2026-11-29T22:03:05+08:00"
target_version: "查證結果決定是否併入 `0.8.1-pre.8`（D584）"
depends_on: []
related:
  - "BUG-244（T1004〈遭遇問題〉2）；T0578（Recovery「重新開始」：`waitForTerminalServerExit` 後才刪檔、fork 新 server）；T0704（recovery、`endReplacedServer`）；T0540（程序樹先殺）；T0861（接回）"
affects_files:
  - _ct-workorders/T1005-repro-bug244-recovery-restart-old-server.md
  - _ct-workorders/BUG-244-recovery-restart-after-reload-leaves-old-server.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 研究單：**不改產品程式**、不 commit 產品檔。重現腳本放 scratchpad；主 checkout 只寫本工單檔與 BUG-244（`git add` 明確路徑、`git commit --only`）。不 push、不建 tag、不觸發 workflow。與並行的 T1003（worktree `ct/T1003`，面板派工的 agy 分頁）不衝突；🔴 不碰 T1003 的程序（查程序時以本單實例的 pid / userData 篩選）。"
  - "🔴 隔離實例：source build（主 checkout 目前的 `main`，`npx vite build`）或 `v0.8.1-pre.7` 交付版 zip，`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime。從 Git Bash 啟動驅動時先 `unset ORIGINAL_PATH`。可參考 T1004 的重現腳本做法（`launchIsolated`、Recovery 提示選「重新開始」）。"
  - "🔴 重現步驟：開 2～3 個 shell 分頁 → 記下 Terminal Server pid 與 shell pid（主行程日誌 `server spawned PTY`、`Win32_Process`）→ reload renderer（不改任何設定；另做一輪「改全域 shell 後 reload」比照 T1004）→ Recovery 選「重新開始」→ 等 10 s → 檢查舊 server pid 與舊 shell 是否還在、新 server pid、pid / port / registry 檔。各跑至少 3 次。再測對照組：不 reload、直接正常關閉實例，舊 server 是否結束。收尾一律確認本單實例的程序全部結束（殘留時記錄後以 `taskkill /T /F` 結束）、runtime userData 刪除。"
  - "🔴 重現 → 查原因（附 `檔:行`，看 `main.ts` Recovery「重新開始」路徑、`waitForTerminalServerExit`、renderer reload 時 `did-finish-load` re-probe、`PtyManager` 連線）並寫建議修法，註明會不會改到 `electron/terminal-server/`（holder key → W6）；🔴 不實作。沒重現 → 附證據，建議塔台結案；並說明 T1004 的殘留可能來自哪裡（例如 e2e `closeIsolated` 強制結束 Electron）。"
  - "🔴 BUG 單：在 BUG-244 文末加〈T1005 查證〉，狀態留給塔台。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git / 指令：禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；長內容用 Write / Edit（R-G005）。公開 repo（D176）：不寫帳號、email、權杖、家目錄真實路徑（寫 `<使用者資料夾>`）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1005 — BUG-244 重現與查因

## 背景

T1004 的重現腳本在同一個隔離實例內 reload renderer 後選 Recovery「重新開始」，收尾時第一輪 Terminal Server 和 8 個 shell 還在。不確定是 BAT 行為還是 e2e 收尾問題。發 `0.8.1-pre.8` 前先查清楚。

## 範圍

- 隔離實例重現（reload →「重新開始」、改設定後 reload、正常關閉對照）；重現就查原因並寫建議修法。

## 不做

- 改產品程式、發版。

## 驗收

- [ ] 各組合 × 3 次的結果表（舊 server / shell pid 是否還在）
- [ ] 重現 → 原因 `檔:行`＋建議修法（是否動 Terminal Server）；沒重現 → 證據與 T1004 殘留的可能來源
- [ ] BUG-244〈T1005 查證〉；本單實例程序與 userData 收尾

---

## 回報區

（Worker 填寫）
