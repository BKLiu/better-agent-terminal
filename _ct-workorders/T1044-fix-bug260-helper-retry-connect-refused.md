---
schema_version: 1
schema_kind: workorder
id: T1044
title: "修 BUG-260：升級空檔 helper 連線被拒時短暫重試（bat-notify 全部模式、bat-terminal `--close-worker` / `--answer`），exit code 與輸出契約不變"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-03T17:08:03+08:00"
started_at: "2026-12-03T17:10:21+08:00"
updated_at: "2026-12-03T17:10:21+08:00"
depends_on: []
related:
  - "BUG-260；T1042〈調查結論〉5、〈改善計畫〉2；U-126：B（D681）"
  - "CLAUDE.md「遠端 Tower 通知」（helper 回應以 frame id 比對，BUG-114）、「Worker 問塔台」（`--ask` 失敗先 `question:cancel` 再 exit 1，T0716）、「Worker 分頁回收」（`--close-worker` exit code 契約）、「Windows PTY holder」；`docs/agent-guide/remote-tower-notify.md`、`docs/agent-guide/tower-questions.md`"
affects_files:
  - scripts/bat-notify.mjs
  - scripts/bat-terminal.mjs
  - scripts/_bat-connect-retry.mjs
  - scripts/build-server-bundle.mjs
  - package.json
  - scripts/__tests__/
  - tests/bat-notify-submit.test.mjs
  - docs/agent-guide/remote-tower-notify.md
  - docs/agent-guide/tower-questions.md
  - CLAUDE.md
  - _ct-workorders/T1044-fix-bug260-helper-retry-connect-refused.md
  - _ct-workorders/BUG-260-helper-connect-refused-during-upgrade.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1044` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-260（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1045 同時在跑（改 `electron/logger.ts` / `electron/main.ts` / `electron/handlers/pty.ts`），本單不改那些檔。"
  - "🔴 範圍：只在「TCP 連線沒建立起來」（`ECONNREFUSED` 等，T1042 實測 `durationMs` 4–8 ms）時重試；連上之後的任何失敗（auth 拒絕、invoke 回錯、逾時、`NOT_FOUND`…）照舊、**不重試**，確保同一則通知 / 答案不會送兩次。套用：`bat-notify.mjs` 全部模式（含 `--ask` / `--wait-answer` / `--cancel-question`）、`bat-terminal.mjs` 的 `--close-worker` 與 `--answer`。🔴 不套用：派工（create，BAT 重開後有 Recovery hold / `RECOVERY_PENDING` 規則）、`--set-role`、`--worktree-status`、查詢類、`bat-hook.mjs`（維持 1.8 s 時限與靜默失敗）、`bat-mcp.mjs`。"
  - "🔴 重試參數：總等待上限約 90 秒（涵蓋 T1042 實測最長 2.5 分鐘的大部分；超過照舊失敗），退避（例 1 → 2 → 4 → 8 s 封頂），常數集中在一處並註明 BUG-260；不新增環境變數、不新增命令列旗標（測試可經既有的測試注入方式縮短，不得為測試改產品常數的預設值以外的行為）。每次重試記一行到 helper 日誌（只記次數、等待、原因代碼，不記內容與權杖）。"
  - "🔴 契約不變：exit code、stdout、stderr 的最後判定行在「最後成功」與「最後仍連不上」兩種結果下都與現在逐字相同（例 `connect-failed` / `CONNECT_FAILED`）；`--ask` 失敗時先 `question:cancel` 再 exit 1 的規則不變；frame id 比對（BUG-114）不變。若需要共用模組（例 `scripts/_bat-connect-retry.mjs`），同步加進 `build.extraResources` 的 scripts filter 與 `serverBundleHelperScripts`（CLAUDE.md「Packaging / Release 前置檢查」helper bundle 規則），跑 `npm run verify:helpers`。"
  - "🔴 驗證：測試（新測試放 vitest 收得到的位置，D177）——假 server 先拒絕連線 N 次再接受 → 成功且只送一次；一直拒絕 → 在上限後以原本的輸出 / exit code 失敗；連上後 auth 拒絕 / invoke 錯誤 → 不重試；`--ask` 失敗路徑照舊。worktree `npm ci`；`npm run test:unit`（附數字）；`npm run test:legacy`（附數字，`tests/bat-*.test.mjs` 會跑到）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；`npm run verify:helpers`。🔴 不碰使用者的安裝版 BAT / userData；helper 測試設 `BAT_HELPER_LOG_DIR` / `BAT_USER_DATA` 到 temp。"
  - "🔴 不回歸（R-G003）：bat-notify / bat-terminal 既有測試（`bat-notify-questions`、`bat-terminal-answer`、`tests/bat-notify-*`、`tests/bat-terminal-*`、close-worker 相關）逐一核對，回報區列〈相關通過案例〉。docs 更新：`remote-tower-notify.md`（重試規則）、必要時 `tower-questions.md`；CLAUDE.md 若加一行，放在既有節內、不改 `##` 標題（T0595）。BUG-260 修好 → FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1044 — 修 BUG-260：升級空檔 helper 連線被拒時短暫重試

## 背景

PTY holder 保留（PLAN-065）讓 Worker 在升級時繼續跑；BAT 主行程停止到接回之間（約 25 秒～2.5 分鐘），RemoteServer 不在，helper 連線被拒。T1042：11-30 一個 Worker 的完成通知 `bat-notify` exit 1 `connect-failed`，塔台沒被叫醒。使用者 U-126：B（D681）。

## 驗收

- [ ] 連線被拒時重試（上限約 90 秒、退避），連上後的失敗不重試，同一則訊息不重送
- [ ] exit code / 輸出契約逐字不變；`--ask` 失敗路徑不變；派工 / `--set-role` / 查詢 / hook / MCP 不變
- [ ] 測試、unit / legacy / build / 兩個 typecheck / verify:helpers；〈相關通過案例〉；docs；BUG-260 狀態

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 待塔台決策

### 完成狀態

### 修法與理由

### 驗證

### 相關通過案例

### 檔案變更

### 遭遇問題

### 互動紀錄
