---
schema_version: 1
schema_kind: workorder
id: T1025
title: "查修 BUG-254：升級自動接回 PTY holder 後，畫面沒收到主行程還原的塔台宣告（先以日誌查證時序，再修）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T11:28:29+08:00"
started_at: "2026-11-30T11:29:47+08:00"
updated_at: "2026-11-30T11:29:47+08:00"
session_ids: []
depends_on: []
related:
  - "BUG-254；BUG-230 / T0949（`TowerRolePersistence` / `decideTowerRoleRestore`、`did-finish-load` 重送，`electron/terminal-role.ts`、`electron/main.ts` `browser-window-created` 段）；T0861（升級自動接回 `reconnectKeptTerminalServer`、`terminalServerReattachedAtStartup`、第一次 `did-finish-load` 不 re-probe）；T0903 / T0906（renderer `tower-contract-store`、待辦分頁塔台選擇器）；D635"
affects_files:
  - electron/main.ts
  - electron/terminal-role.ts
  - electron/upgrade-interruption.ts
  - electron/__tests__/
  - src/stores/tower-contract-store.ts
  - src/stores/
  - src/App.tsx
  - src/components/InboxPanel.tsx
  - src/lib/inbox-model.ts
  - src/__tests__/
  - src/stores/__tests__/
  - docs/agent-guide/tower-tab-title.md
  - docs/agent-guide/upgrade-interruption.md
  - CLAUDE.md
  - _ct-workorders/T1025-fix-bug254-reattach-tower-role-renderer.md
  - _ct-workorders/BUG-254-upgrade-reattach-tower-role-not-in-renderer.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1025` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-254（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1024（研究，不改程式）同時在跑。"
  - "🔴 先查證（回報區〈時間線〉〈原因〉，再改程式）：唯讀讀使用者安裝版的日誌 `%APPDATA%/BetterAgentTerminal/Logs/debug-20261130-111259.log`（`v0.8.2-pre.1` 升級後第一次啟動）與 `bat-scripts.log`，看塔台分頁 `f32bfa46-1945-4ebe-ad66-4fa864fd2046`：`[tower-role]`（load / restored / settle / `window loaded: sent N`）、`[startup] did-finish-load`、holder 接回（`[upgrade-interruption]`、`reattach`、`reconnectKeptTerminalServer`）、`role-changed` 相關行的先後。🔴 回報區只引用必要的行（去掉權杖、家目錄真實路徑），不 commit 日誌。11:28 之後會有塔台重新宣告的行（塔台為了讓使用者驗收，派工後重新 `--set-role`），那不屬於現場。"
  - "🔴 判定原因：① 升級接回路徑中 `towerRolePersistence.settle` / 還原是否發生在第一次 `did-finish-load` 之後（當時 `roleChanges()` 為空、沒送）；② 或有送但 renderer 監聽 `terminal:role-changed` 的時機晚於送出（`App.tsx` / `tower-contract-store` 的訂閱在 React 掛載後才註冊）；③ 或其他。附證據，不推測。並說明為何 T0949 的驗收（BUG-230）沒抓到：是否只驗了 Terminal Server 存活的「保留」路徑、沒驗 holder 自動接回路徑。"
  - "🔴 修法：只補「主行程已還原的塔台宣告一定會到 renderer」。可行方向（擇一或組合，先在回報區說明選擇理由）：(a) 還原 / settle 發生時，對已載入的視窗補送 `terminal:role-changed`；(b) renderer 掛載後主動查詢目前的塔台宣告（新增唯讀本機 IPC，🔴 不進 `HELPER_CHANNEL_ROLES`，遠端視窗走既有 proxied 的話先問塔台）。🔴 不變：`--set-role` 契約與輸出、`TowerRolePersistence` 的還原條件（同 pid 才還原，⏻ / recovery / 新 PTY 不還原）、hooks 狀態不還原、宣告只來自主行程自己的存檔；Recovery「保留」路徑與 View→Reload 的既有行為。需要改這些 → 停下問塔台。"
  - "🔴 驗證：重現測試（以日誌時序做出的情境：holder 接回、還原晚於第一次 did-finish-load / 監聽晚於送出）修正前失敗、修正後通過；worktree `npm ci`；`npm run test:unit` 在 head 完整執行（附數字；已知偶發照實寫、單檔重跑）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。真 NSIS 升級只能在 W6（GitHub Windows runner）跑，🔴 不得在開發機跑安裝程式；若 W6 spec 能加一個「升級後畫面有塔台宣告」的斷言，在回報區寫建議（本單不改 `e2e/` 時說明）。"
  - "🔴 不回歸（R-G003）：T0949 / T0861 / T0903 / T0906 的既有測試逐一核對，回報區列〈相關通過案例〉；docs `tower-tab-title.md`「接回後還原宣告」與 `upgrade-interruption.md` 補說明；CLAUDE.md「塔台分頁標題」節只在規則改變時改一句（標題不改）。"
  - "🔴 BUG 單：修好 → BUG-254 改 FIXED 附 commit 與〈原因〉摘要。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1025 — 查修 BUG-254：升級接回後畫面沒有塔台宣告

## 背景

使用者安裝 `v0.8.2-pre.1`、自動重啟接回 PTY holder 後，主行程的塔台宣告有還原（`bat_whoami` `role: tower`、`towerContract: 2`），但待辦分頁顯示「沒有已宣告的塔台分頁」（BUG-254，D635）。T0949 原本規定視窗 `did-finish-load` 時重送目前的塔台。

## 範圍

- 以日誌查證時序與原因；修正讓還原的宣告一定到 renderer；測試、文件。

## 不做

- 改 `--set-role` 契約、還原條件、hooks 狀態；跑真的安裝程式；發版。

## 驗收

- [ ] 回報區〈時間線〉〈原因〉（附必要日誌行）、為何 T0949 驗收沒抓到
- [ ] 重現測試修正前失敗、修正後通過
- [ ] unit / build / 兩個 typecheck；〈相關通過案例〉；docs
- [ ] BUG-254 狀態

---

## 回報區

