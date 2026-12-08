---
schema_version: 1
schema_kind: workorder
id: T1073
title: "PLAN-074：待辦分頁依 CT 6.8.0 `id_prefix` 顯示帶專案前綴的待決 / 待執行題號（XX-U-48、XX-A-3），回答與選單交接不變"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-08T14:44:51+08:00"
started_at: "2026-12-08T14:45:58+08:00"
updated_at: "2026-12-08T14:56:33+08:00"
completed_at: "2026-12-08T14:56:33+08:00"
session_ids:
  - "b11a7742-9a80-403d-83f1-8a091e340d20"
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

- **狀態**：DONE
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 前 5 筆 `affects_files` 皆存在；C-2 無 `branch` 欄位。`CT_HOME` = `D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/better-agent-terminal`，`CT_WORKTREE_BRANCH` = `ct/T1073`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE=yolo`、`CT_INTERACTIVE=0`。
- **branch**：`ct/T1073`
- **base_sha**：`a917dd5b4378b0a1d511c9dec8b1b450dd0f60b9`
- **validated_sha**：`fbe857e338d39fdba94f5759e18e8bd260d73eb0`（驗證在 commit 前的工作樹上跑，內容即此 commit：unit / build / 兩個 typecheck 跑完後只再改了 `CLAUDE.md` 與兩份 docs，t0913 e2e 在最終內容上跑；commit 後沒有再改產品檔）
- **head_sha**：`fbe857e338d39fdba94f5759e18e8bd260d73eb0`
- **產品 commit**：`fbe857e3 feat(inbox): show CT 6.8.0 project prefix on pending ids (T1073, PLAN-074)`（worktree `ct/T1073`；未 push、未 merge）
- **session_id**：b11a7742-9a80-403d-83f1-8a091e340d20

### 產出摘要

**做法**：依 CT 6.8.0-pre.1 `memory-protocol.md`〈專案前綴〉讀者規則第 4 點實作。只有 `inbox_features` 含 `prefix` 且頂層 `id_prefix` 是符合 `^[A-Z]{2,4}$` 的字串（不 trim）才顯示 `<id_prefix>-<id>`；其他情況一律短形、不報錯、不略過、不計入 `skipped`。

**改動檔案**

| 檔案 | 內容 |
|---|---|
| `src/lib/tower-inbox.ts` | 新增 `INBOX_PREFIX_FEATURE`、`ID_PREFIX`、`hasInboxPrefixFeature`、`inboxIdPrefix`（判定生效前綴）、`displayInboxId`、`displayNextIdValue`；`TowerInboxLists.idPrefix`，`parseTowerInboxLists` 設定它 |
| `src/lib/ct-tower-overview.ts` | `TowerStateSummary.idPrefix`（`parseTowerState` 以 `inboxIdPrefix` 讀頂層鍵）；`parseTowerStateInbox` 把整份 frontmatter 交給 `parseTowerInboxLists`，頂層鍵在那裡讀 |
| `src/components/inbox/useInboxModel.ts` | `InboxModel.idPrefix` |
| `src/components/inbox/InboxLists.tsx` | 各顯示點（見下表） |
| `src/components/InboxPanel.tsx` | 🔸 範圍補充（Q-1 塔台答覆 A）：只加 3 個 prop——`AwaitingList`、`ActionList`、`RecentlyClosedList` 各多 `idPrefix={model.idPrefix}`，沒有其他改動 |
| `src/components/TowerOverview.tsx` | 總覽「下一個編號」chip 經 `displayNextIdValue` |
| `src/lib/__tests__/tower-inbox-prefix-t1073.test.ts` | 新測試 20 個 |
| `src/components/__tests__/inbox-prefix-t1073.test.tsx` | 新測試 8 個（真 InboxPanel、TowerOverview） |
| `src/types/__tests__/fixtures/ct-tower-state-v680/` | CT 三份範例逐位元組複製（`tower-state-v680-prefix.md`、`-no-prefix.md`、`-prefix-ignored.md`，`cmp` 相同）＋ README（記 SHA-256） |
| `docs/agent-guide/tower-inbox.md` | 新小節「專案前綴（PLAN-074 / T1073）」（規則、唯一實作、顯示點表、相容、已知限制、驗證） |
| `docs/agent-guide/ct-tower-overview.md` | `next_ids` 顯示加一點 |
| `CLAUDE.md` | 「待辦分頁的契約 v2 清單與回答（PLAN-068 W5 / T0908）」節加一點（必守規則＋唯一實作＋連 docs），`##` 標題未改 |

**各顯示點處置**（原則：顯示「這一題是誰」加前綴，顯示「送出的文字」維持短形）

| 位置 | 處置 |
|---|---|
| ⏸ / 🙋 列的題號 `.inbox-item-id` | 長形 `XX-U-48` / `XX-A-3` |
| 列勾選框 `aria-label`（`inbox.dismiss.check`）、選項群組 radiogroup / group 的 `aria-label` | 長形 |
| 批次「放棄勾選」/「全部放棄」確認句的編號 | 長形；送出那行仍 `U-48、U-49：放棄` |
| 最近已結的編號 | 長形（用目前前綴） |
| 總覽 `next_ids` 的 `user` / `action` | 長形 `XX-U-50` / `XX-A-4`；`workorder` / `decision` 照原樣 |
| 「✓ 已送出：<整行>」、狀態行、「其他」輸入框、放棄備註欄、自由回答欄 | 不變（送出的文字） |
| `⏸N` 徽章（`InboxAwaitingBadge.tsx`） | 不動：只有數字，tooltip 也只有數字（檔案未改） |
| 工單 `waiting_user` 的「⏸ T#### 暫停中」 | 不動：顯示的是工單編號 |
| 所有 `data-inbox-*` 屬性、已送出紀錄 key（`inbox-sent-store`） | 不變（短形） |

**不變（核對過）**：`awaiting_user[].id` / `user_actions[].id` / `menu_open.ids` / 工單 `waiting_user` / `next_ids` 短形解析；`checkInboxAnswer`、`awaitingAnswerText`、`multiAnswerText`、`dismissAnswerText`、`actionAnswerText` 未改；`parseMenuOpen` / `menuEscDecision` / `tower-inbox:menu-hint` 未改；未新增 IPC / channel；`bat_contract` / `summary_version` 判定未改。

**與工單字面的差異**：工單寫「`parseInboxFeatures` 認得 `prefix`」。實作比照 T0968 的 `menu`，`prefix` 另以 `hasInboxPrefixFeature` 讀，`INBOX_FEATURES` 與 `TowerInboxLists.features` 不變。理由：既有 `tower-inbox-plan069.test.ts:71`、`tower-inbox-menu-open-t0968.test.ts:112` 斷言 `INBOX_FEATURES` 固定為三值（T0968 刻意守住），把 `prefix` 加進去要改既有通過測試；另讀不影響任何行為，判定仍唯一實作在 `tower-inbox.ts`。

**驗證**

| 項目 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0（結尾 install-scripts 警告為預期） |
| `npm run test:unit` | exit 0：Test Files 612 passed / 2 skipped（614）；Tests 10963 passed / 44 skipped（11007） |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| e2e `e2e/t0913-tower-inbox-integration.spec.ts`（line 505 斷言 `.inbox-recent-item .inbox-item-id` 含 `U-1`，涉及顯示題號字串） | 1 passed（1.5m）；隔離 runtime `e2e-t0913-…`，結束後 Terminal Server 已結束、runtime userData 已刪；未碰使用者的 BAT / userData / Terminal Server / 真實塔台 |

新測試涵蓋：旗標＋合法值 → `XX-U-48` / `XX-A-3` 且送出仍 `U-48：A`、`U-49：A、B`、`A-3：完成`、`U-48、U-49：放棄`（`menu_open` 參數仍短形 `["U-48","U-49"]`）；沒旗標有鍵 / 有旗標沒鍵 / 小寫 / 1、5 字母 / 含數字 / 數字值 / 陣列值 / 寫在 `next_ids` 下 → 短形、筆數不變、`skipped` 0；已送出紀錄 key 為 `U-48` / `U-49` / `A-3`；CT 三份範例各跑解析與 InboxPanel 渲染；總覽 chip 有 / 無前綴。

### 相關通過案例判定

工單沒有 `### 相關通過案例` 節（客戶 UAT 案例不適用）；依 memory_overrides 列不回歸核對，全部在本次 `test:unit` 全量中通過：

| 功能 | 測試檔 | 判定 |
|---|---|---|
| PLAN-068 W4 / W5（待辦分頁、清單與回答） | `inbox-panel.test.tsx`、`inbox-w5.test.tsx`、`inbox-layout-t0929.test.tsx`（`.inbox-item-id` = `U-3`，無前綴 fixture）、`tower-inbox.test.ts`、`inbox-model.test.ts`、`electron/__tests__/tower-inbox-answer.test.ts` | 不變、通過 |
| PLAN-069 / T0922 推薦 / 放棄 | `inbox-plan069.test.tsx`、`tower-inbox-plan069.test.ts`（`INBOX_FEATURES` 斷言未動） | 不變、通過 |
| T0937 其他 | `inbox-other-t0937.test.tsx` | 不變、通過 |
| T0938 多選 | `inbox-multi-t0938.test.tsx`、`tower-inbox-multi-t0938.test.ts` | 不變、通過 |
| T0942 已送出 | `inbox-sent-t0942.test.tsx` | 不變、通過 |
| T0965 / T0968 / T0971 選單 | `inbox-menu-open-t0968.test.tsx`、`inbox-menu-hint-t0971.test.tsx`、`tower-inbox-menu-open-t0968.test.ts`（`features` 斷言未動）、`tower-inbox-menu-open-t0971.test.ts`、`electron/__tests__/notify-hold-menu-open-t0968.test.ts`、`notify-hold-menu-hint-t0971.test.ts`、`tower-state-ct642-fixtures-t0974.test.ts` | 不變、通過 |
| T1021 / T1022 選單將開 | `electron/__tests__/notify-hold-menu-pending-t1021.test.ts`、`notify-hold-menu-pending-agy-t1022.test.ts` | 不變、通過 |
| T0930 / T0935 / T0936 參考連結 | `inbox-file-refs-t0930.test.tsx`、`inbox-bare-filename-refs-t0935.test.tsx`、`inbox-command-file-t0936.test.tsx`、`inbox-file-refs.test.ts` | 不變、通過 |
| PLAN-068 整合 | e2e `t0913-tower-inbox-integration.spec.ts` | 通過 |

沒有前綴（CT 6.7.x 以前、或專案沒設 `project-prefix`）時畫面與行為與修改前完全相同，既有測試一個都沒改。

### 互動紀錄

- [14:54] Q-1: `src/components/InboxPanel.tsx` 不在 `affects_files`，可否只加 3 個 prop 傳 `idPrefix`？ → A（塔台，BAT 問答通道 `q-8a1ef1cb-178e83d291a7767e`，14:55 答覆）: 同意，視為範圍內，只加這 3 個 prop，回報區〈產出摘要〉列出 → Action: 維持已 commit 的 3 行，列於〈產出摘要〉改動檔案表。

### 遭遇問題

- 工單 `affects_files` 未列 `src/components/InboxPanel.tsx`，已經 Q-1 取得塔台同意（範圍補充，只 3 個 prop）。
- 與工單「`parseInboxFeatures` 認得 `prefix`」的字面差異（改為比照 `menu` 另讀），理由見〈產出摘要〉。
- 已知限制（寫進 docs）：前綴只出現在待辦分頁與總覽；縮圖、💬 塔台訊息卡內文照 CT 寫的文字。
- 建議後續（塔台）：依 PLAN-074 進度紀錄，BAT 出支援版號或測試版時通知 CT 開聯合驗收單（設前綴／不設前綴 × 新舊 BAT）；本單未 push、未合併。

### 回報時間

- 完成：2026-12-08T14:56:33+0800
