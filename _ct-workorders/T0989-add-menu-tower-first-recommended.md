---
schema_version: 1
schema_kind: workorder
id: T0989
title: "新分頁「+」選單：「以塔台開啟 Claude」移到第一項並標「推薦」，「終端 ▸」第二；其他項目不再顯示「建議」標籤"
type: feature
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: XS
created_at: "2026-11-29T15:25:53+08:00"
started_at: "2026-11-29T15:26:40+08:00"
updated_at: "2026-11-29T15:26:40+08:00"
session_ids:
  - "c766538f-a7aa-40a5-922c-a51f23cb1d97"
target_version: "`0.8.1-pre.7`（與 PLAN-071 P1～P3 同版，發版前與使用者確認）"
depends_on: []
related:
  - "使用者需求（經 CT 塔台轉達）：「以塔台開啟 Claude 放第一位，只有他標 [推薦]」；BAT 對齊：終端第二（D547）"
  - "T0644（「以塔台開啟 Claude」入口，原在 Claude CLI 下方）；T0660（選單字串 i18n，`t0660-english-strings.test.ts`）"
affects_files:
  - _ct-workorders/T0989-add-menu-tower-first-recommended.md
  - src/components/ThumbnailBar.tsx
  - src/components/__tests__/
  - src/locales/
  - src/styles/
  - src/**/*.css
  - docs/agent-guide/claude-session-name.md
  - CLAUDE.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 分支：只在 `ct/T0989` 寫檔（base = 派工當下的 `main`）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only _ct-workorders/<本檔>`）。"
  - "🔴 範圍（只限縮圖列「+」新分頁選單，`src/components/ThumbnailBar.tsx`）：① 順序改為：「以塔台開啟 Claude」第一 →「終端 ▸」第二 → 其餘項目維持目前相對順序（Claude Agent、Claude CLI、Codex…、Antigravity CLI 等，選單的兩條分支（registry 清單與 fallback）都要一致）。② 只有「以塔台開啟 Claude」顯示標籤，文字是「推薦」（新 i18n key，en `recommended` / zh-TW `推薦` / zh-CN `推荐`；樣式沿用現有 `.thumbnail-add-menu-suggested` 或新增同等樣式）。③ 其他項目都不再顯示「建議」標籤（含 `def.suggested` 與寫死的 Claude Agent / Claude CLI）。查證：「建議」是固定標籤，不代表偵測到已安裝。④ 「以塔台開啟 Claude」不可用時（沒有 `onAddClaudeCliAsTower`）就不顯示，其他項目照舊。"
  - "🔴 不改：選單項目的功能與點擊行為（T0644 `launchRole: 'tower'`、`/control-tower` 啟動參數 T0944 等）；遠端 profile 新增選單（`src/components/profiles/AddProfileMenu.tsx` 的 `addMenuSuggested`，不在本單範圍，維持原樣）；registry 的 `suggested` 欄位本身（其他地方可能用到，只是這個選單不再顯示；若確認無其他用途也不刪，回報區寫明）。`profiles.addMenuSuggested` key 保留（AddProfileMenu 仍用）。"
  - "🔴 測試：新增 / 更新 ThumbnailBar 測試：第一項是「以塔台開啟 Claude」且帶「推薦」、第二項是「終端」、其他項目沒有「建議」標籤、沒有 `onAddClaudeCliAsTower` 時第一項是「終端」。`t0660-english-strings.test.ts` 對 `profiles.addMenuSuggested` 出現 3 次的斷言因本需求而改變：可以更新該斷言（回報區列出改了哪條斷言與原因），其他既有斷言不改。i18n completeness 測試要涵蓋新 key。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0。實機（隔離實例，🔴 不碰使用者正在用的安裝版 BAT 與它的 userData）：截圖或文字描述選單順序與標籤。"
  - "🔴 不回歸（R-G003）：T0644 以塔台開啟、T0944 `/control-tower` 啟動參數、T0660 選單字串、P1 T0986 的 Antigravity CLI 項目，逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 文件：CLAUDE.md「Claude 分頁的 session 名稱」節「位置在 Claude CLI 下方」改成新位置（一句話，標題不改）；`docs/agent-guide/claude-session-name.md` 對應段落同步。"
  - "🔴 與 T0988（PLAN-071 P2，執行中）可能同動 `src/locales/`：只加自己的 key，不調整其他 key 的位置，降低合併衝突。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0989 — 新分頁選單：塔台第一、只有它標「推薦」

## 背景

使用者在 CT 塔台分頁提出（CT 塔台轉達）：「以塔台開啟 Claude 放第一位，只有他標 [推薦]」。BAT 塔台對齊後使用者決定「終端 ▸」排第二（D547）。

## 範圍

- 縮圖列「+」選單的順序與標籤；i18n、測試、文件。

## 不做

- 遠端 profile 新增選單；選單項目的功能；發版。

## 驗收

- [ ] 順序：以塔台開啟 Claude〔推薦〕→ 終端 ▸ → 其餘照舊
- [ ] 其他項目不再顯示「建議」
- [ ] 沒有塔台入口時第一項是「終端」
- [ ] `npm run test:unit` head 第一次全綠；`npx vite build` exit 0；`npm run typecheck` = 0
- [ ] 實機紀錄；文件同步；〈相關通過案例〉

---

## 回報區

（Worker 填寫）
