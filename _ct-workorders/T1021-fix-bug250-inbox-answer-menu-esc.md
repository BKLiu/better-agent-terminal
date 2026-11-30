---
schema_version: 1
schema_kind: workorder
id: T1021
title: "查修 BUG-250：待辦分頁回答沒關掉塔台 AskUserQuestion 選單，回答變成 claude 排隊訊息（先以日誌查證，再修）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T09:09:27+08:00"
updated_at: "2026-11-30T09:11:09+08:00"
started_at: "2026-11-30T09:11:09+08:00"
session_ids:
  - "ffcf5b57-b575-43ef-9ddb-9f4dabde5c27"
depends_on: []
related:
  - "BUG-250；BUG-235 / T0964（`user-prompt-submit` 清草稿、去重）；BUG-236 / T0965（選單開著時代按 Esc）；T0968（`menu_open`、`menuEscDecision`）；BUG-237 / T0971（提示行 `menuEscPreview`）；T0904（契約 2 草稿 / reading 保留）；`docs/agent-guide/tower-inbox.md`「選單開著時的回答」「選單交接」、`docs/agent-guide/notify-hold.md`；D620"
affects_files:
  - electron/notify-hold.ts
  - electron/terminal-blocked-state.ts
  - electron/pty-manager.ts
  - electron/handlers/
  - electron/__tests__/
  - src/lib/tower-inbox.ts
  - src/lib/inbox-answer.ts
  - src/lib/inbox-model.ts
  - src/lib/tower-input-draft.ts
  - src/lib/__tests__/
  - src/components/inbox/InboxLists.tsx
  - src/components/inbox/useInboxMenuHint.ts
  - src/components/__tests__/
  - src/stores/inbox-sent-store.ts
  - docs/agent-guide/tower-inbox.md
  - docs/agent-guide/notify-hold.md
  - _ct-workorders/T1021-fix-bug250-inbox-answer-menu-esc.md
  - _ct-workorders/BUG-250-inbox-answer-queued-menu-not-closed.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1021` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-250（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。同時有 T1019（`src/components/inbox/InboxHooksHint.tsx` 等 agy plugin 安裝提示）與 T1020（headless 測試）在跑，不要改它們的檔。"
  - "🔴 先查證（寫回報區〈時間線〉〈原因〉再改程式）：讀使用者安裝版 BAT 的日誌（唯讀）`%APPDATA%/BetterAgentTerminal/Logs/debug-20261130-083022.log`（2026-11-30 09:05:30–09:09:00 之間；若已輪替就找同時段的檔）與 `bat-scripts.log`，只看塔台分頁 `f32bfa46-1945-4ebe-ad66-4fa864fd2046` 的 `[notify-hold]`、`[tower-inbox]`、hook（`ask-user-question` / `permission-request` / `user-prompt-submit` / `stop`）、`blocked` / 選單紀錄、`draft` 相關行。回答以下問題並附日誌行（🔴 回報區只引用必要的行，去掉權杖、家目錄真實路徑；不複製整段日誌、不 commit 日誌檔）：① 第一次 `tower-inbox:answer`（U-116：A）的時間與結果（`sent` / `held`、原因）——是在選單紀錄開始（`ask-user-question` hook）之前還是之後；② 若之前：塔台 working、沒有 prompt / 草稿時直接寫入 → claude 排隊，這是 CT 文件〈競態〉的情況還是 BAT 應該擋的情況；③ 「重新送出」那次走了哪條路（去重？保留？`menu esc skipped … (<原因>)`？Esc 送了但 PTY 沒回應？）；④ 提示行顯示「會先關掉選單」而實際沒關，`menuEscPreview` 與 `considerMenuEsc` 的判斷為何不一致；⑤ 是否為 `0.8.1-pre.5`（BUG-235 / 237 CLOSED）之後的回歸。"
  - "🔴 停止條件：查證後若修法需要改變既有規則（例：契約 2 塔台 working 時也保留待辦分頁回答直到回合結束 / prompt 出現；改 `NOTIFY_HOLD_*` 常數或容差；改 `menuEscDecision` 判斷；改 `checkInboxAnswer`；跟 CT 的〈競態〉約定有關），停下問塔台：附〈原因〉、2–3 個方案與取捨（含對 Worker 通知、T0788 / T0904 / T0964 / T0965 / T0968 / T0971 既有行為的影響）。單純的實作錯誤（判斷與文件不一致、狀態沒更新等）可直接修。"
  - "🔴 不變（除非塔台答覆放寬）：`tower-inbox:answer` 不進 `HELPER_CHANNEL_ROLES`、拒 helper；Worker 通知不送 Esc；`permission` / `elicitation` / `input` 不送 Esc；Esc 只送一次、3 s 沒回應就留在待送；`menu_open` 部分無效 → 整個無效（T0971 B-2）；renderer 不比時間；日誌不記回答內容。"
  - "🔴 驗證：重現測試（以時間線做出的情境：選單開啟前 / 後送出、重新送出）修正前失敗、修正後通過；worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字；若只有 BUG-249 的已知偶發 `ERR_STREAM_PUSH_AFTER_EOF`，照實寫、單檔重跑附結果）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。可行時以隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者的安裝版 BAT 與 userData；不送真實模型訊息，用假 claude / fixture 或既有 e2e 驅動）走一次選單開著時從待辦分頁回答。"
  - "🔴 不回歸（R-G003）：T0964 / T0965 / T0968 / T0971 / T0904 / T0788 / T0940 的既有測試逐一核對，回報區列〈相關通過案例〉；docs `tower-inbox.md` / `notify-hold.md` 補規則與〈已知限制〉。CLAUDE.md 只在規則改變時改一句（標題不改；已超過 100k 目標）。"
  - "🔴 BUG 單：修好 → BUG-250 改 FIXED 並附 commit 與〈原因〉摘要；查證是 CT 端競態、BAT 不需改 → 附證據，狀態留給塔台（塔台會轉給 CT 塔台）。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1021 — 查修 BUG-250：待辦分頁回答沒關掉塔台選單

## 背景

使用者在待辦分頁回答 U-116（09:06），塔台的 AskUserQuestion 選單沒被代按 Esc 關掉，回答變成 claude 的排隊訊息，使用者只好在選單裡自己作答（BUG-250，D620）。塔台這邊的時間：`menu_open` 寫入 09:06:36（`opened_at` 同值）→ 跑一個驗證指令 → 開選單（約 09:06:40 之後）→ 使用者在選單選 A → 塔台同一回合收到排隊的 `U-116：A` → 下一個 commit 09:07:48。

## 範圍

- 以日誌查證時間線與原因；修 BAT 端的錯（或提出規則變更方案問塔台）；測試、文件。

## 不做

- 改 CT 的行為（若是 CT 端問題，塔台轉 CT 塔台）；Worker 通知規則；發版。

## 驗收

- [ ] 回報區〈時間線〉〈原因〉（附必要日誌行）
- [ ] 重現測試修正前失敗、修正後通過（或〈原因〉證明 BAT 不需改）
- [ ] unit / build / 兩個 typecheck 全綠；〈相關通過案例〉；docs
- [ ] BUG-250 狀態

---

## 回報區

