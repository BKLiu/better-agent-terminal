---
schema_version: 1
schema_kind: workorder
id: T0990
title: "新分頁「+」選單更正：「終端 ▸」第一、「以塔台開啟 Claude」〔推薦〕第二（T0989 的順序對調）"
type: feature
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: XS
created_at: "2026-11-29T15:35:32+08:00"
started_at: "2026-11-29T15:36:07+08:00"
updated_at: "2026-11-29T15:36:07+08:00"
target_version: "`0.8.1-pre.7`（與 PLAN-071 P1～P3、T0989 同版）"
depends_on: [T0989]
related:
  - "使用者更正（D550）：「終端仍放第一項：1. 終端 ▸ 2. 以塔台開啟 Claude〔推薦〕」；T0989（`main` `7e8b292c`，D547～D549）"
affects_files:
  - _ct-workorders/T0990-add-menu-terminal-first.md
  - src/components/ThumbnailBar.tsx
  - src/components/__tests__/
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
  - "🔴 分支：只在 `ct/T0990` 寫檔（base = 派工當下的 `main`，已含 T0989）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only _ct-workorders/<本檔>`）。"
  - "🔴 範圍：只對調 T0989 的前兩項：「終端 ▸」第一、「以塔台開啟 Claude」〔推薦〕第二，其餘維持 T0989 的順序與標籤規則（只有塔台項目標「推薦」、其他不標「建議」、停用時不帶標籤、registry 與舊選單兩條分支一致）。沒有 `onAddClaudeCliAsTower` 時「終端」第一、接著其餘項目。🔴 不改點擊行為、不改 i18n key、不改 AddProfileMenu。"
  - "🔴 測試：更新 T0989 的 `add-menu-tower-first-t0989.test.tsx` 與 T0644 `open-claude-as-tower-menu.test.tsx` 的順序斷言（回報區列出改了哪幾條、原因＝使用者更正）；其他斷言不改。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0。實機：隔離實例跑 `e2e/t0644-open-claude-as-tower.spec.ts`（🔴 不碰使用者正在用的安裝版 BAT 與它的 userData），記錄選單順序。"
  - "🔴 文件：CLAUDE.md「Claude 分頁的 session 名稱」節與 `docs/agent-guide/claude-session-name.md` 的位置描述改成「終端之後的第二項」（一句話，標題不改）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0990 — 新分頁選單：終端第一、塔台第二

## 背景

T0989 依使用者需求把「以塔台開啟 Claude」〔推薦〕放第一、「終端 ▸」第二。使用者 2026-11-29 更正：終端仍放第一項，塔台第二（D550）。

## 範圍

- 對調前兩項；測試、文件。

## 不做

- 其他順序、標籤規則、點擊行為；發版。

## 驗收

- [ ] 順序：終端 ▸ → 以塔台開啟 Claude〔推薦〕→ 其餘照 T0989
- [ ] 沒有塔台入口時「終端」第一
- [ ] `npm run test:unit` head 第一次全綠；`npx vite build` exit 0；`npm run typecheck` = 0
- [ ] 隔離實例 e2e 與選單順序紀錄；文件同步

---

## 回報區

（Worker 填寫）
