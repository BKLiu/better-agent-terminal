---
schema_version: 1
schema_kind: workorder
id: T1056
title: "終端連結：OSC 8 連結底線樣式與深淺設定（參考外部 PR #27 後半；預設 = xterm 原樣，不改外觀）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-12-06T21:05:41+08:00"
updated_at: "2026-12-06T21:59:45+08:00"
started_at: "2026-12-06T21:59:45+08:00"
depends_on:
  - T1055
related:
  - "研究 T1052〈PR #27〉單 B；D701 / D705（U-134：C，選項寫明「預設不改外觀」）"
  - "外部 PR `gowerlin/better-agent-terminal#27` 的 `src/lib/terminal-link-underline.ts` 部分（只當參考）"
  - "CLAUDE.md「終端連結」、「Codex 分頁的滾輪回報」「終端分頁跟到底」（讀 xterm 內部、升 xterm 必跑真 xterm 測試的前例）"
affects_files:
  - src/lib/terminal-link-underline.ts
  - src/components/TerminalPanel.tsx
  - src/components/SettingsPanel.tsx
  - src/stores/settings-store.ts
  - src/types/index.ts
  - src/locales/
  - src/lib/__tests__/
  - src/components/__tests__/
  - docs/agent-guide/terminal-links.md
  - CLAUDE.md
  - _ct-workorders/T1056-feat-osc8-link-underline-setting.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依賴：T1055 合併進 `main` 之後才開工（同改 `TerminalPanel.tsx`）。隔離：只在 `ct/T1056` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。"
  - "🔴 外部 PR #27 只當參考（D701）：不得 cherry-pick / merge / apply PR 的 patch，不在 PR 上做任何對外動作；不寫外部作者帳號（D176）；不留 `LocalTuning` 字樣。"
  - "🔴 範圍：Settings → 外觀新增「連結底線」：樣式（`default` = xterm 原樣 / `dotted` / `dashed` / `solid` / `none`）與深淺（10～100%，在終端背景色與前景色之間混色）。🔴 **預設 `default`**：沒改設定的使用者外觀與現在完全相同（U-134：C）。只影響沒有自己加底線的 OSC 8 連結（`ESC[4m` 不動）；滑過時 xterm 的實線底線與 tooltip 不變。設定變更即時套用到開著的終端（`terminal.refresh`，不另走 fit，T0741）。"
  - "🔴 讀 / 改 xterm 內部（PR 改 `ExtendedAttrs` 原型的 getter）：選 `default` 時**不安裝**任何 patch；改的是共用原型，同一 renderer 所有 xterm 都受影響，要寫明；找不到內部結構就跳過並記一行 debug log；升 xterm 必跑本單的真 xterm 測試（CLAUDE.md 寫明）。不改 xterm 版本、不加依賴、不碰 PTY 輸出 / `onData`。"
  - "🔴 設定：`AppSettings` 新鍵經 `settingsStore` `save()`；三語 locales（en / zh-TW / zh-CN）；Settings 區塊沿用既有元件樣式。Settings 四件組（`SettingsPanel.tsx`、`settings-store.ts`、`types/index.ts`、locales）可能和 T1053 / T1057 同時改，只在自己的區塊插入，衝突由塔台合併時處理。"
  - "🔴 驗證：真 xterm 單元測試（`default` 不 patch、各樣式與深淺、`ESC[4m` 不受影響、找不到內部結構時跳過）；Settings UI 測試；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；〈相關通過案例〉（`terminal-file-links`、`terminal-link-click`、`terminal-tracking-links`）。〈待實機驗收〉：canvas renderer 下三種樣式、hover 底線與 tooltip。"
  - "🔴 文件：`docs/agent-guide/terminal-links.md` 新增一節；CLAUDE.md「終端連結」節加一行（唯一實作、預設不改外觀、🔴 升 xterm 必跑；不改標題，T0595）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push。禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit。收單前 worktree `status --porcelain` 為空。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1056 — OSC 8 連結底線設定

## 背景

外部 PR #27 的後半：xterm 5.5 一律把 OSC 8 連結畫成文字色虛線，Claude Code 輸出大量連結時很顯眼。PR 加了樣式與深淺設定，但預設改成 `dotted 35%`，會改變所有使用者的外觀。U-134 選了 C，條件是預設不改外觀（D705）。

## 驗收

- [ ] 設定可選樣式與深淺，即時套用；預設 `default` 時不安裝 patch、外觀不變
- [ ] 讀 xterm 內部的守門（真 xterm 測試、找不到結構時跳過）
- [ ] 單元 / UI 測試、`test:unit`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉
- [ ] 三語文字、docs＋CLAUDE.md；〈待實機驗收〉

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）
