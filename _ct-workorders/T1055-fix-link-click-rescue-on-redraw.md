---
schema_version: 1
schema_kind: workorder
id: T1055
title: "終端連結：一般左鍵點擊時連結列被重畫而打不開的補救（參考外部 PR #27 前半，條件對齊 T1030）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-06T21:05:41+08:00"
started_at: "2026-12-06T21:08:04+08:00"
updated_at: "2026-12-06T21:08:04+08:00"
depends_on: []
related:
  - "研究 T1052〈PR #27〉單 A；D701 / D705（U-134：B）"
  - "外部 PR `gowerlin/better-agent-terminal#27` 的 `src/lib/terminal-link-click.ts` 部分（只當參考：`gh pr diff 27 -R gowerlin/better-agent-terminal`）；底線設定是 T1056，本單不做"
  - "CLAUDE.md「終端連結：`file:///` 範圍與 OSC 8」（T0713 `terminal-file-links.ts` `createLinkActivationGate`、T1030 / BUG-255 `terminal-tracking-links.ts`）；`docs/agent-guide/terminal-links.md`〈滑鼠追蹤中 Shift＋點擊開連結〉重現表"
affects_files:
  - src/lib/terminal-link-click.ts
  - src/lib/terminal-file-links.ts
  - src/lib/terminal-tracking-links.ts
  - src/components/TerminalPanel.tsx
  - src/lib/__tests__/
  - e2e/
  - docs/agent-guide/terminal-links.md
  - CLAUDE.md
  - _ct-workorders/T1055-fix-link-click-rescue-on-redraw.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1055` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。並行中：T1053（主機端）、T1054（縮圖 / `WorkspaceView.tsx`）、T1058（`workspace-store.ts`）。T1056（OSC 8 底線設定，也改 `TerminalPanel.tsx`）在本單合併後才開工，本單不做底線。"
  - "🔴 外部 PR #27 只當參考（D701）：可讀 diff、照結構重寫，不得 cherry-pick / merge / apply PR 的 patch，不在 PR 上做任何對外動作；不寫外部作者帳號（D176）；不留 `LocalTuning` 字樣。"
  - "🔴 問題（T1052）：沒有滑鼠追蹤時，連結那一列在按下與放開之間被重畫（例 Claude Code 的 hover 底線），xterm 5.5 Linkifier 因連結物件換了而不開；T1030 只處理了「追蹤中＋Shift」。補救：以三種連結（OSC 8 `linkHandler`、`file:///` provider、`WebLinksAddon`）的公開 hover / leave 回呼追蹤滑鼠下的連結，mouseup 時若 xterm 沒有 activate，且條件全部成立才呼叫該連結原本的 activate 一次。🔴 條件對齊 T1030：按下與放開在**同一格**、`detail ≤ 1`（雙擊第二下不算）、沒有拖曳選取、左鍵、同一目標；任一不符不開。"
  - "🔴 不變式：所有開啟都經原本的 activate 與 `claimLinkActivation`（`createLinkActivationGate`），同一事件只開一次，和 T1030 `attachTrackingLinkClicks` 不重複開；OSC 8 只開 `http` / `https` / `file`（`isAllowedOsc8Uri`）、點擊即開不加確認、日誌只記 scheme 與長度；只觀察事件、不攔截、不 `preventDefault`、不寫 PTY、不改滑鼠回報（T0568 / T0672 / T0698）；比對 regex、WebLinksAddon 的 http(s) 判定不改。讀 xterm 內部的地方（若有）找不到結構就關閉並記一行，升 xterm 必跑本單測試（真 xterm）。"
  - "🔴 驗證：單元測試以真 xterm 實例＋假重畫（重畫換掉連結物件後點擊會開、拖曳選取不開、雙擊不開、不同格不開、xterm 自己開了就不再開、追蹤中 Shift＋點擊仍只開一次）；`terminal-file-links` / `terminal-tracking-links` 測試全過（〈相關通過案例〉）；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。e2e：可參考 PR 的重現 spec，可行就放 `e2e/`（隔離實例，🔴 不碰使用者正在用的 BAT），做不到寫原因。〈待實機驗收〉：Windows＋PTY holder 下 Claude Code 輸出的連結一般點擊。"
  - "🔴 文件：`docs/agent-guide/terminal-links.md` 新增一節（原因、條件、和 T1030 的分工、驗證）；CLAUDE.md「終端連結」節加一行（唯一實作位置、🔴 條件與升 xterm 必跑；不改標題，T0595）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push。禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit。收單前 worktree `status --porcelain` 為空。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1055 — 連結列被重畫時的點擊補救

## 背景

外部 PR #27 的前半：一般左鍵點擊連結時，那一列在按下與放開之間被程式重畫，xterm 就不開。T1030 的查證表已記錄這個現象，但當時只修了滑鼠追蹤中的 Shift＋點擊。T1052 判定問題存在、PR 的作法可參考，但觸發條件比 T1030 寬（拖曳選取、雙擊也會開），要收緊。U-134 選了 B（D705）。

## 驗收

- [ ] 重畫後的一般點擊會開，條件對齊 T1030；不重複開
- [ ] OSC 8 scheme 規則、點擊即開、只觀察不攔截都不變
- [ ] 真 xterm 單元測試、`test:unit`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉
- [ ] e2e 或原因；docs＋CLAUDE.md；〈待實機驗收〉

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）
