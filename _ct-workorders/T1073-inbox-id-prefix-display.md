---
schema_version: 1
schema_kind: workorder
id: T1073
title: "PLAN-074：待辦分頁依 CT 6.8.0 `id_prefix` 顯示帶專案前綴的待決 / 待執行題號（XX-U-48、XX-A-3），回答與選單交接不變"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-08T14:44:51+08:00"
started_at: "2026-12-08T14:45:58+08:00"
updated_at: "2026-12-08T14:54:53+08:00"
tower_question: open
session_ids: []
depends_on: []
related:
  - "PLAN-074；GitHub issue #32；CT D1125～D1134；CT 6.8.0-pre.1（CT commit acb6d9a）；D763 / D769"
  - "CLAUDE.md「右側欄「待辦」分頁（PLAN-068 W4 / T0906）」「待辦分頁的契約 v2 清單與回答（PLAN-068 W5 / T0908）」「指揮塔總覽（T0701，D184）」；`docs/agent-guide/tower-inbox.md`、`docs/agent-guide/ct-tower-overview.md`"
affects_files:
  - src/lib/tower-inbox.ts
  - src/lib/ct-tower-overview.ts
  - src/lib/inbox-model.ts
  - src/components/inbox/InboxLists.tsx
  - src/components/inbox/InboxAwaitingBadge.tsx
  - src/components/inbox/useInboxModel.ts
  - src/components/TowerOverview.tsx
  - src/lib/__tests__/
  - src/components/__tests__/
  - src/types/__tests__/fixtures/
  - docs/agent-guide/tower-inbox.md
  - docs/agent-guide/ct-tower-overview.md
  - CLAUDE.md
  - _ct-workorders/T1073-inbox-id-prefix-display.md
  - _ct-workorders/PLAN-074-pending-ids-project-prefix.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1073` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 PLAN-074（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。"
  - "🔴 契約來源（唯一權威，只讀、不改 CT repo）：`D:/ForgejoGit/@Gower_Labs/BMad-Guide/BMad-Control-Tower/BMad-Control-Tower-v6.8.0-pre.1/skills/control-tower/references/memory-protocol.md` § 契約 v2 欄位〈專案前綴〉（約 :303～:351）、頂層欄位表 `id_prefix`（:242）與 `inbox_features` `prefix`（:241）、〈回答格式與解析〉〈前綴〉（:433～:444）、相容規則（:61～:67）。範例狀態檔：同版本目錄 `skills/control-tower/scripts/tests/fixtures/frontmatter/good/tower-state-v680-prefix.md`、`tower-state-v680-no-prefix.md`（複製成 BAT 測試 fixture，不從測試讀 CT repo 路徑）。行號以實際檔案為準。"
  - "🔴 讀法（不得單方更改）：`id_prefix` 是 frontmatter **頂層**字串鍵（與 `inbox_features` 同層，不在 `next_ids` 底下）。只有 `inbox_features` 含 `prefix` **且** `id_prefix` 是符合 `^[A-Z]{2,4}$` 的字串時，才顯示 `<id_prefix>-<id>`（`XX-U-48`、`XX-A-3`）；其他情況（沒旗標、沒鍵、不合法、寫在 `next_ids` 下、非字串）一律當作沒有前綴：照短形顯示、不報錯、不略過任何一筆、不計入解析錯誤。解析唯一實作放在 `src/lib/tower-inbox.ts`（`parseInboxFeatures` 認得 `prefix`，另加一個純函式判定生效前綴與組顯示字串），`parseTowerStateInbox`（`ct-tower-overview.ts`）讀頂層鍵。"
  - "🔴 不變：`awaiting_user[].id` / `user_actions[].id` / `menu_open.ids` / 工單 `waiting_user` / `next_ids` 照舊短形解析；回答文字照舊送短形 `U-48：A`（`checkInboxAnswer`、`dismissAnswerText`、`multiAnswerText` 等不改）；選單交接（`parseMenuOpen` / `menuEscDecision` / `tower-inbox:menu-hint`）、已送出紀錄 key（`inbox-sent-store`，仍以短形 id）、決策頁、`bat_contract` / `summary_version` 判定都不改。不新增 IPC / channel。"
  - "🔴 顯示範圍：待決 / 待執行列的題號（`InboxLists.tsx`）一定要；`⏸N` 徽章（`InboxAwaitingBadge.tsx`）只是數字則不動，若有顯示題號的 tooltip / 文字則一致套用；工單 ⏸ 提示與總覽 `next_ids`（`TowerOverview.tsx`）若顯示 `U-n` / `A-n` 編號則一併套用，否則不動。「其他」輸入框、批次放棄工具列、已送出那行（「✓ 已送出：<整行>」顯示的是實際送出的短形文字，照舊）——判斷原則：顯示「這一題是誰」的地方加前綴，顯示「送出的文字」的地方維持短形。回報區列出每個顯示點的處置。"
  - "🔴 不回歸（R-G003）：PLAN-068 W4 / W5、PLAN-069（T0922 推薦 / 放棄）、T0937 其他、T0938 多選、T0942 已送出、T0965 / T0968 / T0971 選單、T1021 選單將開、T0930 / T0935 / T0936 參考連結相關測試逐一核對，回報區列〈相關通過案例〉。新增測試：有 `prefix` 旗標＋合法 `id_prefix` → 顯示 `XX-U-48` / `XX-A-3` 且送出文字仍是 `U-48：A`；沒旗標有鍵 / 有旗標沒鍵 / 值不合法（小寫、5 字、數字、非字串）/ 寫在 `next_ids` 下 → 短形且不報錯、筆數不變；`menu_open` 與已送出紀錄不受前綴影響；兩份 CT 範例狀態檔（複製為 fixture）各跑一次解析。"
  - "🔴 文件：CLAUDE.md「待辦分頁的契約 v2 清單與回答（PLAN-068 W5 / T0908）」節加一點（3～4 行，唯一實作位置＋必守規則：只在旗標＋合法值時顯示、送出文字不變），`##` 標題不改（T0595）；細節寫 `docs/agent-guide/tower-inbox.md` 新小節「專案前綴（PLAN-074）」。CLAUDE.md 已約 103k 超過 100k 目標，新增文字精簡。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。e2e 不必新增；若既有 inbox e2e 涉及顯示題號字串則跑一次（隔離實例，🔴 不碰使用者的 BAT、userData、Terminal Server、真實塔台）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）：範例前綴用 `XX` 之類，不寫真實專案代號。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。PLAN-074 進度紀錄加一列（實作完成、commit）；`_backlog.md` 由塔台更新。"
---

# T1073 — PLAN-074：待辦分頁顯示帶專案前綴的題號

## 背景

GitHub #32：同時開多個專案塔台時，待辦分頁只看到 `U-48`，分不出是哪個專案的題。CT 6.8.0 定案（CT D1125～D1134）：`_tower-state.md` frontmatter 頂層新增選填 `id_prefix`（`^[A-Z]{2,4}$`），並在 `inbox_features` 加 `prefix`；`id` 欄位本身照舊短形，BAT 只負責顯示 `<id_prefix>-<id>`，回答照舊送短形。CT 6.8.0-pre.1 已出正式條文與兩份範例狀態檔（見 frontmatter 契約來源），CT 等 BAT 實作後開聯合驗收單（設前綴／不設前綴 × 新舊 BAT）。

PLAN-074 估計 S，一張實作單。

## 驗收

- [ ] 旗標 `prefix`＋合法頂層 `id_prefix` → 待決 / 待執行列顯示 `XX-U-48` / `XX-A-3`；其他所有情況照短形、不報錯、不少筆
- [ ] 送出的回答文字、選單交接、已送出紀錄 key、決策頁不變
- [ ] 各顯示點的處置列在回報區
- [ ] 新測試（含兩份 CT 範例 fixture）、不回歸清單、unit / build / 兩個 typecheck
- [ ] CLAUDE.md（精簡）與 docs `tower-inbox.md` 更新；PLAN-074 進度紀錄

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 待塔台決策

#### Q-1：`src/components/InboxPanel.tsx` 不在 `affects_files`，可以改它的 3 個 prop 嗎？
- **提問時間**：2026-12-08T14:54:53+0800
- **背景**：前綴判定與顯示已完成（`tower-inbox.ts` / `ct-tower-overview.ts` / `useInboxModel.ts` 帶出 `idPrefix`、`InboxLists.tsx` 各顯示點、`TowerOverview.tsx` chip）。`useInboxModel` 的結果只經 `InboxPanel.tsx` 傳給 `AwaitingList` / `ActionList` / `RecentlyClosedList`，所以要在 `InboxPanel.tsx` 的這三個元件各多傳一個 `idPrefix={model.idPrefix}`（共 3 行，不動其他邏輯）。unit 10963 / build / 兩個 typecheck / t0913 e2e 都已在含這 3 行的狀態下通過。
- **選項**：
  - A（推薦）：同意，把 `src/components/InboxPanel.tsx` 視為範圍內（只加這 3 個 prop），回報區列為範圍補充。理由：唯一的接線點，改動最小、型別檢查可守住。
  - B：不准改 `InboxPanel.tsx`；改由 `InboxLists.tsx` 自己以 `folder` 從 inbox store 讀前綴（`getInboxStateLists` ＋ store 版本訂閱）。缺點：與 model 讀的不是同一份資料、多一條讀取路徑，較難維護。
  - 其他：請說明。
- **影響**：只影響前綴從 model 到清單的傳遞方式，顯示結果相同。
- **是否擋住後續**：是（commit 與收單要等答覆）。

### 完成狀態

### 產出摘要

### 互動紀錄

### 遭遇問題

### 回報時間
