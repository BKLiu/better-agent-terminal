---
schema_version: 1
schema_kind: workorder
id: T1057
title: "Worker／塔台事件的音效與系統通知（參考外部 PR #26，改寫：yolo 判斷在 renderer、T0716 守門不改；預設關）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: L
created_at: "2026-12-06T21:05:41+08:00"
updated_at: "2026-12-06T22:05:54+08:00"
started_at: "2026-12-06T22:05:54+08:00"
depends_on:
  - T1053
related:
  - "研究 T1052〈PR #26〉單 C＋單 D；D701 / D705（U-134：D）"
  - "外部 PR `gowerlin/better-agent-terminal#26`（只當參考：`gh pr diff 26 -R gowerlin/better-agent-terminal`）"
  - "CLAUDE.md「Worker 分頁回收」（⚠️ / `?` / `✓` / `↻`、`workerAttention`、T0694 以 renderer 收到順序判斷）、「Worker 問塔台」（🔴 `terminal:notify` 不得寫 PTY，T0716 守門）、「塔台分頁標題」（`terminal:role-changed` 的 mode、T1025 `resend-tower-roles`）、「遠端 Tower 通知」（`HELPER_CHANNEL_ROLES`）"
affects_files:
  - src/lib/worker-alerts.ts
  - src/lib/alert-sound.ts
  - src/components/WorkerAlertsSection.tsx
  - src/components/SettingsPanel.tsx
  - src/stores/settings-store.ts
  - src/types/index.ts
  - src/types/electron.d.ts
  - src/locales/
  - src/App.tsx
  - electron/worker-alert-sound.ts
  - electron/main.ts
  - electron/preload.ts
  - electron/__tests__/
  - electron/remote/__tests__/
  - src/lib/__tests__/
  - src/components/__tests__/
  - docs/agent-guide/worker-alerts.md
  - docs/agent-guide/README.md
  - CLAUDE.md
  - _ct-workorders/T1057-feat-worker-tower-alerts.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依賴：T1053 合併進 `main` 之後才開工（同改 `electron/main.ts`、`src/types/index.ts`）。隔離：只在 `ct/T1057` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。"
  - "🔴 外部 PR #26 只當參考（D701）：不得 cherry-pick / merge / apply PR 的 patch，不在 PR 上做任何對外動作；不寫外部作者帳號（D176）；不留 `LocalTuning` 字樣。"
  - "🔴 功能（T1052）：三種提示各自可開關，**全部預設關**（關閉時使用者可見行為零變化）：① Worker 提問（等塔台 `?`，或自己分頁的 hook question / elicitation、codex input；不含 permission）；② 工單完成（ask：Worker 回報時；yolo：回報後塔台下一個回合結束時）；③ 塔台回覆（塔台回合結束，和 ② 的 yolo 驗證回合去重）。同類 2 s 內合併；yolo 等待 30 分鐘逾時。順序一律以 renderer 收到事件為準（T0694），🔴 不拿主行程時間比。內建 WebAudio 音（不加音檔資產）或自訂本機音檔、音量、試聽；「BAT 在前景時也提示」共用開關。只由持有該分頁的視窗提示（`ownsTerminalForCloseRequest`），detached 與主視窗不重複響。"
  - "🔴 改寫要點：yolo 判斷在 renderer 由 `terminal:role-changed` 的塔台宣告 mode（與 Worker 的 `CT_MODE` 對應資訊）取得；🔴 **不改** `terminal:notify` handler、不在 `terminal:notified` 加欄位、不改 `terminal-handlers.test.ts` 的 T0716 守門。不搬動 `App.tsx` 的 T1025 `resyncTowerRoles` effect。既有 Claude 面板通知（`notifyOnComplete` 等）不改行為，UI 說明兩套的差別。"
  - "🔴 主行程 IPC 只在本機：`ipcMain.handle`（不經 `registerHandler`、不進 `PROXIED_CHANNELS`、不進 `HELPER_CHANNEL_ROLES`），`proxied-channels-binding` 測試確認。讀音檔白名單：只讀 settings 裡存的路徑或經選檔對話框選過的路徑（存 `<userData>/` 下的清單，上限筆數），絕對路徑 `path.resolve` 後全等、副檔名 wav / mp3 / ogg / m4a、`isFile()`、≤ 5 MB（讀前讀後各檢一次）。模組不在 import 期取 userData。通知文字與日誌只含分頁 id、工單編號、塔台分頁標題，不含問題 / 回報內容（D155 / T0607）。"
  - "🔴 Settings 四件組可能和 T1056、#25 B 單同時改，只在自己的區塊插入。三語 locales；Settings → 通知新增區塊。"
  - "🔴 驗證：單元測試（tracker 三種事件、ask / yolo、去重、合併視窗、逾時、只由持有視窗提示、關閉時零動作；音效白名單與大小；Settings 區塊）；worktree `npm ci`；`npm run test:unit`（附數字，含 T0716 守門**不改**仍通過）、`npm run test:legacy`；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；〈相關通過案例〉。〈待實機驗收〉：本機、遠端視窗、detached 視窗各一次（ask / yolo 塔台、Worker 提問、塔台回合結束、前景 / 背景）。"
  - "🔴 文件：新增 `docs/agent-guide/worker-alerts.md`＋索引；CLAUDE.md 新小節（用途、預設關、IPC 只在本機且不進 `HELPER_CHANNEL_ROLES`、通知與日誌不含內容、T0716 不改、唯一實作位置；8～10 行，T0595）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push。禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit。收單前 worktree `status --porcelain` 為空。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1057 — Worker／塔台事件的音效與系統通知

## 背景

外部 PR #26：多分頁或離開 BAT 時，Worker 提問、工單完成、塔台回覆容易漏看。T1052 判定需求合理、PR 的事件模型與白名單讀檔可參考，但它為了判斷 yolo 改了 `terminal:notify` handler 與 T0716 守門測試，要改寫成 renderer 自己判斷。U-134 選了 D（D705）。

## 驗收

- [ ] 三種提示、預設全關、只由持有分頁的視窗提示
- [ ] `terminal:notify` 與 T0716 守門不改；IPC 只在本機；讀音檔白名單
- [ ] 單元測試、`test:unit` / `test:legacy`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉
- [ ] 三語文字、docs＋CLAUDE.md；〈待實機驗收〉

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）
