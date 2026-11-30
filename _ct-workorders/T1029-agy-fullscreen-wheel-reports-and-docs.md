---
schema_version: 1
schema_kind: workorder
id: T1029
title: "agy 全螢幕的多行滾輪回報（T0698 開放給 `antigravity-cli`，以真 agy 校準）＋ README / docs 補 agy 兩種渲染模式的取捨（U-121：A、C）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-30T12:48:07+08:00"
updated_at: "2026-11-30T12:50:07+08:00"
started_at: "2026-11-30T12:50:07+08:00"
session_ids: []
depends_on: [T1028]
related:
  - "T1028 回報區〈全螢幕的滾輪速度〉〈T0698 套用到 antigravity-cli 的評估〉〈建議〉〈文件草稿〉；T0698 / BUG-165（`src/lib/terminal-wheel-reports.ts` `shouldSendWheelReports` / `planWheelReports`、`TerminalPanel.tsx` `attachCustomWheelEventHandler`、CLAUDE.md「Codex 分頁的滾輪回報」）；T1017（`previewAgentPreset` 只供縮圖）；T1026（一般模式跟到底＋按鈕）；U-121（D649）"
affects_files:
  - src/lib/terminal-wheel-reports.ts
  - src/lib/__tests__/terminal-wheel-reports.test.ts
  - src/lib/__tests__/
  - src/components/TerminalPanel.tsx
  - src/components/__tests__/
  - docs/agent-guide/terminal-wheel-reports.md
  - docs/agent-guide/antigravity-cli.md
  - README.md
  - CLAUDE.md
  - _ct-workorders/T1029-agy-fullscreen-wheel-reports-and-docs.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1029` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。T1030（BUG-255 連結，也會動 `TerminalPanel.tsx` 的連結 / 滑鼠部分、`docs/agent-guide/terminal-links.md`）同時在跑：本單只動 `TerminalPanel.tsx` 的滾輪 handler 接線，不碰連結 / mousedown。"
  - "🔴 先讀 T1028 回報區〈全螢幕的滾輪速度〉與〈T0698 套用到 antigravity-cli 的評估〉。"
  - "🔴 A（滾輪）：`shouldSendWheelReports` 的接管條件從「`agentPreset === 'codex-cli'`」擴為「codex-cli 或 antigravity-cli」（建議表驅動：每個 preset 一組常數，含每事件上限），其餘三條件（alt buffer、`vt200` / `drag` / `any`、SGR）與 Shift 不接管完全不變。agy 對連續回報有自己的加速（T1028：5 個一次 → 8–10 行），所以 agy 的上限與換算以真 agy 校準：目標滑鼠一格約 5–6 行（接近一般模式）、觸控板快速滑動不暴衝；常數寫理由與實測數據。🔴 回報仍經 `terminal.input(report, true)`、與 xterm 產生的 SGR 逐位元相同；不改 xterm 版本、`scrollSensitivity` / `smoothScrollDuration`、不注入 agy 參數或設定。codex 的行為與常數逐字不變（既有測試期望值不改）。"
  - "🔴 範圍：第一版只涵蓋有 `agentPreset === 'antigravity-cli'` 的分頁（使用者自己開的 agy）；helper 派工的 agy Worker 分頁沒有 `agentPreset`，照舊不接管，寫進〈已知限制〉。🔴 不得拿 T1017 的 `previewAgentPreset` 判斷滾輪（它只供縮圖）。"
  - "🔴 校準：隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData＋測試家目錄，測試家目錄的 agy 設定 `\"altScreenMode\": \"always\"`；🔴 不碰使用者的安裝版 BAT、userData 與使用者 agy 設定；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）。真 agy 最多送 1 則短訊息（例「列出 1 到 120，每行一個數字」）產生長對話，之後的量測全用滾輪，不再送訊息。量：滑鼠一格、三格、觸控板快速滑動、Alt＋一格在修改前 / 後各捲幾行；codex 分頁對照不變。"
  - "🔴 C（文件）：依 T1028〈文件草稿〉更新 README〈BAT agy plugin〉所在的 agy 說明（`### BAT agy plugin` 標題不改；可在其前後加一段或小節）與 `docs/agent-guide/antigravity-cli.md`（新小節〈agy 的全螢幕模式（T1028）〉：設定方式 `/config` → Rendering Mode / `\"altScreenMode\": \"always\"`、兩種模式取捨表、BAT 功能實測、滾輪（本單結果）、連結點不開寫「見 BUG-255（另案處理）」、`clearScrollbackOnResize: false` 的副作用、plugin 首則訊息前 `hooks: none`）。README 的兩種模式取捨用使用者看得懂的話寫；不寫帳號或家目錄真實路徑（寫 `~/.gemini/antigravity-cli/settings.json`）。CLAUDE.md「Codex 分頁的滾輪回報」節改一句（涵蓋 agy、標題不改，T0595）。"
  - "🔴 驗證：`src/lib/__tests__/terminal-wheel-reports.test.ts`（真 xterm 實例）加 agy 條件與上限測試、codex 既有測試不改；worktree `npm ci`；`npm run test:unit` 在 head 完整執行（附數字；已知偶發照實寫、單檔重跑）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；隔離實例修改前 / 後行數對照表。"
  - "🔴 不回歸（R-G003）：T0698 / T1026 / T0571 / T0568 / T0917（`reading`）的既有測試逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1029 — agy 全螢幕滾輪加速＋兩種模式文件

## 背景

T1028 實測：agy 全螢幕（`altScreenMode: always`）resize 不跳頂、BAT 的 agy 功能都正常，但沒有捲軸，滾輪一格只捲 1 行（與 T0698 的 codex 同成因；agy 符合 T0698 的四個條件、只差 preset）。使用者 U-121：A、B、C（D649）——本單做 A（滾輪）與 C（文件），B（BUG-255 連結）在 T1030。

## 範圍

- T0698 多行滾輪回報開放給 `antigravity-cli`（真 agy 校準上限）；README / docs / CLAUDE.md。

## 不做

- helper agy Worker 分頁的滾輪；連結點擊（T1030）；改 xterm、agy 設定；發版。

## 驗收

- [ ] agy 全螢幕滑鼠一格約 5–6 行（附修改前 / 後對照）、codex 不變、一般模式不接管
- [ ] 測試、unit / build / 兩個 typecheck；〈相關通過案例〉
- [ ] README / `antigravity-cli.md` / `terminal-wheel-reports.md` / CLAUDE.md 一句

---

## 回報區

