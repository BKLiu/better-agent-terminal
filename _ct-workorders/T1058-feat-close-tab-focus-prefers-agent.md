---
schema_version: 1
schema_kind: workorder
id: T1058
title: "關掉目前焦點的分頁後，焦點優先回同工作區的 Agent 分頁（外部 PR #29 剩下的部分）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-06T21:05:41+08:00"
started_at: "2026-12-06T21:08:06+08:00"
updated_at: "2026-12-06T21:08:06+08:00"
depends_on: []
related:
  - "研究 T1052〈PR #29〉第 5 點；D701 / D705（U-135：B）"
  - "外部 PR `gowerlin/better-agent-terminal#29` 的 `removeTerminal` 部分（只當參考）；空工作區畫面、CSS、locales 已由 T0531 / T0532 完成，不做"
  - "CLAUDE.md「Worker 分頁回收」（`closeTerminalNow` 最後走 `removeTerminal`）；`workspace-store.removeTerminal.test.ts`、`workspace-store.focusFallback.test.ts`"
affects_files:
  - src/stores/workspace-store.ts
  - src/stores/__tests__/
  - _ct-workorders/T1058-feat-close-tab-focus-prefers-agent.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1058` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。並行中：T1053、T1054（`WorkspaceView.tsx`）、T1055（`TerminalPanel.tsx`），本單只改 `workspace-store.ts` 與測試。"
  - "🔴 外部 PR #29 只當參考（D701）：只取「Agent 優先」的想法；🔴 不加第二個空狀態、不改 `layout.css`、不加 locale key（T0531 / T0532 已有，照收會重新引入 BUG-135）；`addTerminal` 跨工作區搶焦點那部分不做（T1052：現行沒有觸發路徑）。"
  - "🔴 範圍：`removeTerminal` 只在被關的分頁**正是焦點**時換焦點（條件不變）；候選改成：同工作區的 Agent 分頁（claude / codex / agy，含 CLI 與面板；判斷沿用既有的 agent 判斷，不另寫一份）優先，沒有就照現行規則（同工作區第一個分頁）。不跨工作區。`closeTerminalNow`（含 `--close-worker`、批次關閉）同樣套用，這是使用者選的行為改變（U-135：B），回報區寫明。T0774 焦點閘門、`waitingForUser`、detached adopt 路徑不改。"
  - "🔴 驗證：單元測試新增「shell, shell, agent 關掉焦點 shell → agent」「沒有 agent → 照舊第一個」「被關的不是焦點 → 焦點不動」「Worker 回收（`closeTerminalNow`）也套用」；既有 `workspace-store.*.test.ts` 全過（〈相關通過案例〉，既有斷言不改）；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；`e2e/t0531-*`、`t0532-*` 如可在隔離實例跑就跑，否則寫原因。docs 不需更新（若 `worker-tab-recycle.md` 有寫關閉後焦點規則，補一行）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push。禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit。收單前 worktree `status --porcelain` 為空。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1058 — 關分頁後焦點優先回 Agent 分頁

## 背景

外部 PR #29 的空工作區畫面與焦點修正，BAT 已由 T0531 / T0532 完成；剩下一個 UX 選擇：關掉目前所在的 shell 分頁後，焦點要不要優先跳到同工作區的 Agent 分頁（現在是跳到第一個分頁）。U-135 選了 B（D705）。

## 驗收

- [ ] 焦點優先回同工作區 Agent 分頁，沒有就照舊；只在關掉的是焦點分頁時
- [ ] 既有測試斷言不改、全過；新測試
- [ ] `test:unit`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）
