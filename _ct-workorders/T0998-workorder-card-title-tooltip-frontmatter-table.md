---
schema_version: 1
schema_kind: workorder
id: T0998
title: "指揮塔「工單」頁籤：卡片標題滑過顯示完整標題（tooltip）；展開後以表格列出工單 YAML frontmatter 的欄位"
type: feature
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-29T17:16:33+08:00"
started_at: "2026-11-29T17:17:25+08:00"
updated_at: "2026-11-29T17:17:25+08:00"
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

---

## 回報區

（Worker 填寫）
