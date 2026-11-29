---
schema_version: 1
schema_kind: workorder
id: T0998
title: "指揮塔「工單」頁籤：卡片標題滑過顯示完整標題（tooltip）；展開後以表格列出工單 YAML frontmatter 的欄位"
type: feature
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-29T17:16:33+08:00"
started_at: "2026-11-29T17:17:25+08:00"
updated_at: "2026-11-29T17:27:45+08:00"
completed_at: "2026-11-29T17:27:45+08:00"
session_ids:
  - "a504cb84-1ebc-4d9d-9669-def8b37fb5ef"
target_version: "`0.8.1-pre.7`（與 PLAN-071 批次同版，發版前與使用者確認）"
depends_on: []
related:
  - "使用者 2026-11-29（附截圖）：「工單標題 Tooltip 可看完整標題，展開可檢視 yaml 資訊表格」（D568）。現況：卡片標題被截斷（例「T0996 合併 ct/T0993（PLAN-071 …」），展開只顯示 建立 / 開始 / 規模 三列"
affects_files:
  - _ct-workorders/T0998-workorder-card-title-tooltip-frontmatter-table.md
  - src/components/ControlTowerPanel.tsx
  - src/components/
  - src/lib/
  - src/types/
  - src/locales/
  - src/styles/
  - src/**/*.css
  - src/**/__tests__/
  - docs/agent-guide/
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 分支：只在 `ct/T0998` 寫檔（base = 派工當下的 `main`）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only _ct-workorders/<本檔>`）。"
  - "🔴 範圍（只限指揮塔「工單」頁籤的卡片，`src/components/ControlTowerPanel.tsx` 或它用的卡片元件；先找出實際元件）：① **標題 tooltip**：卡片標題（工單編號＋標題）滑過時顯示完整標題（工單編號＋完整 `title`），用專案既有的 tooltip 做法（原生 `title` 屬性或既有 tooltip 元件，擇一並說明）；標題文字照舊截斷。② **展開後的 frontmatter 表格**：展開區塊以兩欄表格（欄位 / 值）列出該工單 YAML frontmatter 的頂層欄位。陣列逐項列（或以換行分隔）、物件攤平成 `parent.child`；長值換行不截斷；空值顯示 `—`。順序：先放目前的三列（建立 / 開始 / 規模，沿用現有中文標籤），再依 frontmatter 原順序列其他欄位（欄位名照原樣顯示，常見欄位可沿用既有 i18n 標籤）；`memory_overrides` 這類很長的欄位預設收合成「N 項（展開）」，點了才顯示。③ 既有按鈕（補救收尾 / 瀏覽檔案）與狀態徽章、篩選、排序不變。"
  - "🔴 安全：值一律以 React 文字節點顯示（不解譯 HTML / Markdown），同待辦分頁規則；讀 frontmatter 沿用既有的解析（不新增 IPC / 讀檔 channel；若現有資料沒有完整 frontmatter，沿用既有讀檔路徑取得，說明做法）。解析失敗的工單照現狀顯示，不報錯。"
  - "🔴 不改：BUG / PLAN / 史詩 / 決策等其他頁籤（若它們共用同一卡片元件而自動受益，回報區說明，不刻意擴大）；工單檔內容；CT 檔案一律唯讀。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0。新增測試：tooltip 內容是完整標題、展開表格列出 frontmatter 欄位（含陣列、巢狀物件、空值、長欄位收合）、HTML 不被解譯、解析失敗不壞。實機：隔離實例（🔴 不碰使用者正在用的安裝版 BAT 與它的 userData）開一個含工單的測試工作區，截圖或文字描述。"
  - "🔴 不回歸（R-G003）：指揮塔工單頁籤（T0701 總覽、補救收尾、瀏覽檔案、篩選 / 計數）、待辦分頁連結（T0930 / T0980）逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0998 — 工單卡片：完整標題 tooltip＋frontmatter 表格

## 背景

使用者 2026-11-29 附截圖要求：指揮塔「工單」頁籤的卡片標題被截斷，希望滑過看得到完整標題；展開後目前只有 建立 / 開始 / 規模，希望看得到工單 YAML 的資訊表格（D568）。

## 範圍

- 標題 tooltip；展開區 frontmatter 表格；測試、隔離實機。

## 不做

- 其他頁籤；改工單檔；發版。

## 驗收

- [ ] 滑過標題顯示完整標題
- [ ] 展開後表格列出 frontmatter 欄位（陣列、巢狀、空值、長欄位收合）
- [ ] 值以文字節點顯示；解析失敗不壞；既有按鈕與篩選不變
- [ ] `npm run test:unit` head 第一次全綠；`npx vite build` exit 0；`npm run typecheck` = 0
- [ ] 隔離實機紀錄；〈相關通過案例〉
- [ ] （執行中 #1）「臭蟲」「待辦池」頁籤同樣有標題 tooltip＋精簡 YAML 表格
- [ ] （執行中 #2）「決策」頁籤標題 tooltip（不加表格）

## 塔台補充（執行中 #1）

**時間**：2026-11-29T17:19:23+08:00
**補充內容**：
> 使用者 2026-11-29：「臭蟲與待辦池也一樣，要 Tooltip + yaml 表格，不須完整資料，完整資料由 [瀏覽檔案] 查看」（D569）。

**新指示**：
> 1. **範圍擴大**：指揮塔「臭蟲」頁籤（`src/components/BugTrackerView.tsx`）與「待辦池」頁籤（`src/components/BacklogView.tsx`）的卡片 / 列，也要有 ① 標題 tooltip（編號＋完整標題）與 ② 展開後的 YAML 資訊表格；三個頁籤盡量共用同一個元件 / 函式（唯一實作）。
> 2. **表格改為精簡**（三個頁籤都適用，取代原指示「列出所有頂層欄位」）：只列 frontmatter 的**重點欄位**，不列完整資料；完整內容由既有的「瀏覽檔案」查看（表格下方可加一行提示，例「完整內容請按〔瀏覽檔案〕」）。建議欄位（以實際 frontmatter 有的為準，沒有就不列）：
>    - 工單：`id`、`status`、`type`、`priority`、`sizing`、建立 / 開始 / 完成時間、`target_version`、`depends_on`、`isolation`、`renew_count`（不列 `memory_overrides`、`related`、`affects_files` 這類長欄位）。
>    - 臭蟲：`id`、`status`、`severity`、建立 / 更新時間、`impact`、`links.discovered_in`（不列 `reproducibility` 等長文）。
>    - 待辦池（PLAN）：`id`、`status`、`priority`、建立 / 更新時間（不列 `links.related` 等長清單）。
>    單一值過長時截斷並以 tooltip 顯示全文（或直接截斷），不換成多行長文。欄位清單集中在一處常數，方便之後調整。
> 3. 原指示中「`memory_overrides` 這類很長的欄位預設收合」不再需要（直接不列）。其他規則（文字節點、不新增 IPC、既有按鈕 / 篩選不變、測試、隔離實機）照舊，並擴及兩個新頁籤。

**範圍與驗收**：`affects_files` 已含 `src/components/`（涵蓋兩個新檔）；驗收加最後一項（上方清單）。
**已完成部分**：若已實作「列出全部欄位 / 長欄位收合」，改成精簡欄位清單；其餘已完成的不必重做。

## 塔台補充（執行中 #2）

**時間**：2026-11-29T17:20:09+08:00
**補充內容**：
> 使用者 2026-11-29：「決策則只加 Tooltip」（D570）。

**新指示**：
> 指揮塔「決策」頁籤（`src/components/DecisionsView.tsx`）的每一筆決策標題，滑過時顯示完整標題（編號＋完整標題），沿用 T0998 的 tooltip 做法（同一處實作）。🔴 決策**不加**展開表格（決策沒有 YAML frontmatter）；其他行為不變。測試加一條決策 tooltip。

**範圍與驗收**：`affects_files` 已含 `src/components/`；驗收加「決策頁籤標題 tooltip」。
**已完成部分**：不影響。

---

## 回報區

### 完成狀態

- **狀態**：DONE（含塔台補充 #1 臭蟲 / 待辦池、精簡欄位；#2 決策只加 tooltip）
- **session_id**：a504cb84-1ebc-4d9d-9669-def8b37fb5ef
- **branch**：`ct/T0998`
- **base_sha**：`e0c4559fa9794e5181d37dec3145795ea3bef515`
- **validated_sha**：`1daa0c8b9b92da1cf405c4c9a822efb70c3ed595`
- **head_sha**：`1daa0c8b9b92da1cf405c4c9a822efb70c3ed595`（= validated_sha）
- **產品 commit**：`1daa0c8b` feat(ct): T0998 card title tooltip and short frontmatter table (D568/D569/D570)

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1：工單在 `$CT_HOME/_ct-workorders/` 下；C-3：`src/components/ControlTowerPanel.tsx` 等存在（資訊用）；C-2：工單沒有 `branch` 欄位。
- `CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T0998`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`，`CT_MODE` = `yolo`，`CT_INTERACTIVE` = `0`，`BAT_REMOTE_TOKEN` 已設定。

### 做了什麼

1. **標題 tooltip（四個頁籤）**：「工單」「臭蟲」「待辦池」「決策」卡片標頭（`.ct-order-header` / `.ct-bug-header` / `.ct-backlog-header` / `.ct-decision-header`）加原生 `title` 屬性 =「編號＋完整標題」；標題文字照舊 CSS 截斷。選原生 `title`：指揮塔既有按鈕與縮圖都用原生 `title`，沒有共用的 tooltip 元件。讀不到的工單 tooltip 是完整讀取錯誤。文字唯一實作 `ctItemTooltip`（`src/lib/ct-frontmatter-summary.ts`）。
2. **精簡 YAML 表格（工單 / 臭蟲 / 待辦池）**：共用元件 `CtFrontmatterTable`（`src/components/CtFrontmatterTable.tsx`），列由 `frontmatterSummaryRows` 產生；欄位清單只在常數 `CT_FRONTMATTER_SUMMARY_KEYS`（同 lib 檔）：
   - 工單：`id`、`status`、`type`、`priority`、`sizing`、`created_at`、`started_at`、`completed_at`、`target_version`、`depends_on`、`isolation`、`renew_count`
   - 臭蟲：`id`、`status`、`severity`、`created_at`、`updated_at`、`impact`、`links.discovered_in`
   - 待辦池：`id`、`status`、`priority`、`created_at`、`updated_at`
   - frontmatter 沒有的欄位不列；卡片原本已有的列不重複（工單：建立 / 開始 / 規模 仍在表格上方，`created_at` / `started_at` / `sizing` 在有該列時不進表格；臭蟲 / 待辦池：有「建立」列時不列 `created_at`）。
   - 值：空值 `—`；陣列一行 `a, b`；物件 `k: v; k2: v2`；換行折成空白；> 120 字（`CT_FRONTMATTER_VALUE_MAX_CHARS`）截斷加 `…`，儲存格 `title` = 全文；欄寬不夠時 CSS 再以 `…` 截斷（同樣滑過看全文）。一律 React 文字節點。
   - 工單表格下方一行「完整內容請按〔📄 瀏覽檔案〕」（i18n `controlTower.frontmatter.viewFileHint`）；臭蟲 / 待辦池展開後原本就有整份 Markdown，不加提示。
   - 表格內點擊不收合卡片（`stopPropagation`，可選取文字）。
   - 原指示的「長欄位收合成 N 項（展開）」依補充 #1 第 3 點不做（第一版草稿已在提交前改掉，沒有進 commit）。
3. **資料來源（不新增 IPC / 讀檔 channel）**：
   - 工單：`parseWorkOrder` 的 frontmatter 路徑把解析好的物件放進新欄位 `WorkOrder.frontmatter`（`src/types/control-tower.ts`）；legacy 檔與解析失敗的 frontmatter 沒有此欄位 → 不顯示表格。
   - 臭蟲 / 待辦池：展開時既有的 `fs.readFile`（`detailCache`）內容，以 `parseCtFrontmatterObject`（`extractFrontmatterBlock` + `parseFrontmatterYaml`，`schema_kind` 須相符）解析；沒有 / 壞掉 / 讀不到 → 不顯示表格，其他照舊。
4. i18n 三個 locale 加 `controlTower.frontmatter.field` / `value` / `viewFileHint`；CSS `.ct-fm-*`（`src/styles/control-tower.css`）；文件 `docs/agent-guide/ct-tower-overview.md` 新增〈卡片標題 tooltip 與 YAML 表格（T0998…）〉一節與驗證清單一條。

### 變更檔案

- 新增：`src/lib/ct-frontmatter-summary.ts`、`src/components/CtFrontmatterTable.tsx`、`src/lib/__tests__/ct-frontmatter-summary.test.ts`、`src/components/__tests__/ct-card-tooltip-frontmatter-t0998.test.tsx`
- 修改：`src/components/ControlTowerPanel.tsx`、`src/components/BugTrackerView.tsx`、`src/components/BacklogView.tsx`、`src/components/DecisionsView.tsx`、`src/types/control-tower.ts`、`src/locales/{en,zh-TW,zh-CN}.json`、`src/styles/control-tower.css`、`docs/agent-guide/ct-tower-overview.md`

### 驗證（於 `1daa0c8b`）

- `npm ci`：exit 0（worktree）。
- `npm run test:unit`：head 第一次完整執行全綠 —— **548 檔通過 / 3 略過；9848 測試通過 / 46 略過**（62 s）。
- 新測試（15 條）：`ct-frontmatter-summary.test.ts`（欄位清單與順序、長欄位不列、空值 / 陣列 / 巢狀物件 / 數字、截斷與全文、換行、點號欄位、`skipKeys`、Date、非物件、`parseCtFrontmatterObject` 無 frontmatter / 解析失敗 / kind 不符、tooltip 文字）；`ct-card-tooltip-frontmatter-t0998.test.tsx`（工單 tooltip＝完整標題、表格內容、`memory_overrides` / `related` 不列、`<b>` 不解譯、提示行、既有按鈕仍在、表格內點擊不收合、標頭點擊收合；解析失敗工單不顯示表格仍可展開；臭蟲 tooltip＋表格＋`<i>` 不解譯＋Markdown / 瀏覽檔案仍在；臭蟲檔讀不到不顯示表格；待辦池 tooltip＋表格；決策 tooltip 且沒有表格）。
- `npm run typecheck`：0。
- `npx vite build`：exit 0。
- **隔離實機**：Playwright 以原始碼建置、`--runtime=e2e-t0998-live-<ts>` 獨立 userData 與 Terminal Server（`e2e/fixtures/electron-isolation.ts`；不碰安裝版 BAT 與它的 userData；結束後 Terminal Server 不在、runtime userData 已刪）。臨時工作區複製主 checkout 的 `_bug-tracker.md`、`_backlog.md`、`_decision-log.md`、T0996、T0998、BUG-241、PLAN-071（只讀副本，跑完刪除）。腳本暫放 `e2e/zz-t0998-live-check.spec.ts`，未提交、跑完已刪。結果（1 passed）：
  - 工單 T0996：tooltip =「T0996 合併 `ct/T0993`（PLAN-071 P4：…），合併後跑完整驗證」（完整）；展開：建立 / 開始 / 規模 三列在上，表格 `id`、`status = DONE`、`type = chore`、`priority = P2`、`completed_at`、`target_version`、`depends_on = T0993`、`renew_count = 0`；提示行在；按鈕〔瀏覽檔案〕在；點表格內不收合；篩選按鈕 8 個照舊。
  - 臭蟲 BUG-241：tooltip 完整；表格 `id`、`status = FIXED`、`severity = low`、`created_at`、`updated_at`、`impact = e2e`、`links.discovered_in`；工作流程指示與 Markdown 內容照舊。
  - 待辦池 PLAN-071：tooltip 完整；表格 `id`、`status`、`priority = medium`、`created_at`、`updated_at`。
  - 決策：tooltip =「D528 T0984 收單：…」完整；展開後沒有表格。
  - 截圖（本機 scratchpad，未提交）：`C:\Users\Gower\AppData\Local\Temp\claude\aaf799ebb8dd9b9e\a504cb84-1ebc-4d9d-9669-def8b37fb5ef\scratchpad\shots\t0998-orders.png`、`…\shots\t0998-bug.png`、`…\shots\t0998-plan.png`。

### 相關通過案例

| 案例 | 判定 |
|---|---|
| T0701 指揮塔總覽（`TowerOverview`、`tower-overview.test.tsx`） | 不受影響：總覽不用卡片元件；`WorkOrder` 只多一個選填欄位；測試全綠 |
| 補救收尾 / 執行按鈕（`.ct-done-btn` / `.ct-exec-btn`） | 不變：條件與位置未動；新測試斷言 `.ct-done-btn` 仍在 |
| 瀏覽檔案（三個頁籤） | 不變：按鈕與路徑未動；實機三個頁籤都看到 |
| 工單篩選 / 計數、臭蟲狀態 / 嚴重度篩選、待辦池篩選 | 不變：未改篩選與計數程式；實機篩選列照舊；`control-tower-panel-read-errors` / `-toasts` 測試全綠 |
| 讀不到的工單（T0708 / BUG-172） | 照舊顯示錯誤；tooltip 改為完整錯誤文字；`control-tower-panel-read-errors.test.tsx` 全綠 |
| 待辦分頁連結（T0930 / T0980，`openFileInFilesTab`） | 未改：沒有動 inbox 元件與 `inbox-file-refs`；`InboxDataSource` 的 `parseWorkOrder` 只多選填欄位；相關測試全綠 |
| 臭蟲 / 待辦池展開後的 Markdown 內容與 BUG 工作流程指示 | 照舊（表格加在上方）；新測試斷言 `.ct-bug-markdown` / `.ct-plan-markdown` 仍在 |

### 偏離與說明

- 工單卡片原本有 5 個可能的列（建立 / 開始 / 規模 / 風險 / 子專案），全部保留在表格上方；工單說的「三列」是常見情況。`project`（子專案）不在精簡清單內。
- 解析失敗的工單：既有程式在 YAML 解析失敗時改走 legacy 路徑（照現狀顯示），沒有 `frontmatter` → 不顯示表格、不報錯。
- 既有（非本單引入）：frontmatter 未加引號的時間值會被 js-yaml 讀成 `Date`，原本「建立 / 開始」列直接把它當 React 子節點，理論上會出錯；CT 範本一律加引號，本單未改那兩列。表格本身已處理 `Date`。
- CLAUDE.md 不在 `affects_files`，沒有加小節；細節寫在 `docs/agent-guide/ct-tower-overview.md`。

### 遭遇問題

- 無阻擋。實機第一次失敗是我腳本的側欄按鈕選擇器寫錯（語言設成 zh-TW，按鈕標題是「塔台」），修正後通過。

### 後續建議

- 窄側欄時日期等值會被 CSS 截斷（滑過看全文）；若使用者希望整行可見，可再調欄寬比例（目前欄位欄 34%）。
- 若 CLAUDE.md 要記這個功能，另由塔台決定（一行即可，指向 docs 該節）。

### 互動紀錄

- [17:19] 📥 塔台補充（執行中 #1）於〈跨 session 訊息〉讀到 → 範圍擴到臭蟲 / 待辦池，表格改為精簡重點欄位；已刪除尚未提交的「全部欄位＋長欄位收合」草稿，改寫成 `ct-frontmatter-summary.ts` / `CtFrontmatterTable.tsx`。
- [17:20] 📥 塔台補充（執行中 #2）於〈跨 session 訊息〉讀到 → 決策頁籤只加標題 tooltip（同一個 `ctItemTooltip`），不加表格；測試加一條。
