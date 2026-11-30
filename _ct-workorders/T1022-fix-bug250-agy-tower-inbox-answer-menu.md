---
schema_version: 1
schema_kind: workorder
id: T1022
title: "BUG-250 延伸：agy 塔台從待辦分頁回答也沒關掉選單 → 查證 agy 情境（以 T1021 為基礎）並修；說明是否回歸"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T09:31:39+08:00"
updated_at: "2026-11-30T09:33:17+08:00"
started_at: "2026-11-30T09:33:17+08:00"
session_ids: []
depends_on: [T1021]
related:
  - "BUG-250；T1021（`ct/T1021` `4eb07f86`：claude 塔台的「選單將開」保留 `menuPendingFor`，條件含 `closeQuestionMenu`、`isAgentTurnActive`）；T0993（agy OSC `kind=question` 開選單紀錄、T0965 / T0968 Esc 適用契約 2 agy 塔台、`agent-menu: ok`）；T0988（agy OSC 7501 狀態）；T0965 / T0968 / T0971；T0969（CT 6.4.0-pre.1 雙方驗收）、T1002 / T1011（agy 聯合驗收）；D626"
affects_files:
  - electron/notify-hold.ts
  - electron/terminal-blocked-state.ts
  - electron/pty-manager.ts
  - src/lib/codex-terminal-state.ts
  - electron/__tests__/
  - src/lib/__tests__/
  - docs/agent-guide/tower-inbox.md
  - docs/agent-guide/notify-hold.md
  - docs/agent-guide/antigravity-cli.md
  - CLAUDE.md
  - _ct-workorders/T1022-fix-bug250-agy-tower-inbox-answer-menu.md
  - _ct-workorders/BUG-250-inbox-answer-queued-menu-not-closed.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1022` 寫檔，不 rebase / push、不動 `main`。🔴 開工第一步：在 worktree `git -c core.longpaths=true merge --no-ff -m \"merge(ct): T1021 into ct/T1022 (base for agy)\" ct/T1021`（`ct/T1021` = `4eb07f866d9fda75b9b8bc41cce0b201c5b9e713`；不符就停下問塔台），本單在 T1021 之上改。主 checkout 只寫本工單檔與 BUG-250（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1020 仍在跑（`electron/terminal-server/process-tree.ts`、headless 測試），不要改它的檔。"
  - "🔴 先查證（回報區〈時間線〉〈原因〉，再改程式）：使用者回報 agy 塔台（Antigravity CLI · Tower，契約 2）從待辦分頁回答也出現同樣問題（回答沒關掉選單、卡住）。讀使用者安裝版 BAT（`0.8.1-pre.9`）今天的日誌（唯讀）`%APPDATA%/BetterAgentTerminal/Logs/` 最新的 `debug-*.log` 與 `bat-scripts.log`，找最近一次 agy 塔台分頁的 `tower-inbox:answer` 前後：OSC 7501（`app=antigravity` 的 `state` / `kind=question`）、選單紀錄、`[notify-hold]`（`sent` / `held` / `menu esc …` / `menu esc skipped … (<原因>)` / Esc 後 PTY 有沒有回應）、`agent-menu`。🔴 回報區只引用必要的行（去掉權杖、家目錄真實路徑），不 commit 日誌。回答：① 是「選單將開」空窗（同 T1021）還是選單已開時 Esc 沒送 / 送了沒用 / agy 不認 Esc；② T1021 的 `menuPendingFor` 對 agy 是否成立（`isAgentTurnActive` 對 agy 是否有回合訊號、`closeQuestionMenu` 對 agy 的選單紀錄是否有效）；③ agy 的 `ask_question` 選單對 Esc 的反應（`A1: User Skipped`）、BAT 送 Esc 後是否等得到 PTY 回應；④ 找不到 agy 的事件 → 寫明找了哪些檔與時段，用隔離實例＋假 agy（送 OSC 7501 `kind=question` / `working` / `idle` 序列）重現。"
  - "🔴 回答「為什麼回歸」（回報區〈是否回歸〉，附證據）：使用者記得這個功能之前驗收正常。逐一查 T0969（CT 6.4.0-pre.1 雙方驗收，claude 塔台）、T0970 / T0974 / T0984、T1002 / T1011（agy 聯合驗收）實際驗了哪些情境（選單已開時回答？選單將開時回答？agy 塔台？），對照 `v0.8.1-pre.5..main` 改到 `electron/notify-hold.ts` / `terminal-blocked-state.ts` / agy OSC 的 commit，判定：是程式回歸（哪個 commit）、還是當初沒驗到的情境（哪一格沒驗）、還是環境 / CT 寫法改變（例：寫 `menu_open` 後又跑工具，空窗變長）。不得推測，查不到就寫查不到。"
  - "🔴 修法：只限契約 2 agy 塔台（`agentPreset === 'antigravity-cli'`、收過 `app=antigravity` OSC）與 T1021 的「選單將開」/ T0965 / T0968 Esc 流程對 agy 的缺口。🔴 claude / codex 塔台行為、T1021 對 claude 的行為、`menuEscDecision`、`checkInboxAnswer`、`NOTIFY_HOLD_*` 常數、Worker 通知與 `permission` / `elicitation` / `input` 規則不改；不從輸出內容猜選單；不寫 PTY 以外的動作。需要改既有規則（例：agy 沒有回合訊號要另找訊號、Esc 對 agy 無效要改成別的按鍵）→ 停下問塔台，附方案與取捨。"
  - "🔴 驗證：重現測試修正前失敗、修正後通過；worktree `npm ci`；`npm run test:unit` 在 head 完整執行（附數字；負載偶發逾時照實寫、單檔重跑附結果）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者的安裝版 BAT 與 userData、不跑真 agy 模型；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）以假 agy 走一次：塔台宣告 → `menu_open` → 選單將開時回答 → OSC `kind=question` → BAT 代按 Esc → 回答送達。"
  - "🔴 不回歸（R-G003）：T1021 新測試 20 個、T0965 / T0968 / T0971 / T0993 / T0988 的既有測試逐一核對，回報區列〈相關通過案例〉；docs（`tower-inbox.md`、`notify-hold.md`、`antigravity-cli.md`）補 agy 規則；CLAUDE.md 只在規則改變時改一句（標題不改）。"
  - "🔴 BUG 單：BUG-250 塔台已退回 FIXING（agy 情境）；修好 → FIXED 附 commit 與 agy〈原因〉摘要。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1022 — BUG-250 延伸：agy 塔台

## 背景

T1021 修了 claude 塔台「選單將開」時從待辦分頁回答的問題（`ct/T1021`，尚未合併）。使用者回報 agy 塔台也有同樣問題，並問：這個功能之前驗收正常，為何會回歸（D626）。

## 範圍

- 以日誌查證 agy 情境的時間線與原因；回答是否回歸（附證據）；在 T1021 之上補 agy 的缺口；測試、隔離實例、文件。

## 不做

- 改 claude / codex 塔台行為、CT 行為、Worker 通知規則；發版。

## 驗收

- [ ] 回報區〈時間線〉〈原因〉〈是否回歸〉（附證據）
- [ ] 重現測試修正前失敗、修正後通過；隔離實例假 agy 走一次
- [ ] unit / build / 兩個 typecheck；〈相關通過案例〉；docs
- [ ] BUG-250 狀態

---

## 回報區

