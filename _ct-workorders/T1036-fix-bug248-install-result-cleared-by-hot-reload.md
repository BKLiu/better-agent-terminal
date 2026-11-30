---
schema_version: 1
schema_kind: workorder
id: T1036
title: "修 BUG-248（續）：agy 熱載入 plugin hooks 後，「已安裝、請 ⏻ 重開」結果行在 ⏻ 前被 hooks 狀態清掉"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T17:16:39+08:00"
updated_at: "2026-11-30T17:20:02+08:00"
tower_question: open
started_at: "2026-11-30T17:18:46+08:00"
session_ids: []
depends_on: []
related:
  - "BUG-248；T1019（`src/stores/agy-plugin-install-store.ts`，清除條件：PTY 結束 / ⏻ / recovery 後 main 再送 hooks 狀態 / ✕）；T1035 R-3（`ct651-accept/results-651/R-3.md`）；T1015 / T0988（agy plugin 回報、`hooks:`）；U-123：A（D662）"
affects_files:
  - src/stores/agy-plugin-install-store.ts
  - src/components/inbox/InboxHooksHint.tsx
  - src/lib/agy-plugin-install.ts
  - src/components/__tests__/
  - src/stores/__tests__/
  - src/lib/__tests__/
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - docs/agent-guide/antigravity-cli.md
  - _ct-workorders/T1036-fix-bug248-install-result-cleared-by-hot-reload.md
  - _ct-workorders/BUG-248-agy-plugin-install-silent.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1036` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-248（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1037 / T1038 / T1039 同時在跑，不要改它們的檔。"
  - "🔴 先讀 T1035 的 `R-3.md`（`%LOCALAPPDATA%/ct651-accept/results-651/`）確認時序：安裝成功 → 結果行 → 執行中的 agy 熱載入 plugin hooks → `[hooks] agy plugin reports` → hooks 狀態 `ok:plugin` → 結果行 `cleared cause=hooks-status`，但 BAT MCP 仍要 ⏻ 才生效。"
  - "🔴 修法：結果行只在「該分頁真的換了 PTY（⏻ / recovery / 新 PTY）」、PTY 結束、或使用者按 ✕ 時清除；同一個 PTY 的 hooks 狀態變化（含熱載入後變 `ok`）🔴 不再清除。判斷「換了 PTY」不得靠 hooks 狀態，改用既有的可靠信號（例：主行程的 PTY pid / generation、`pty:exit`、T0572 的 `requestPtySizeSync` 新 PTY 已 spawn 時機，或 T1019 回報〈後續建議〉提到的訂閱點），選一個並說明理由。hooks 已 ok 時結果行文字可改成「hooks 已生效；BAT MCP 等功能仍需 ⏻ 重開」之類（三語系）。🔴 不自動重開、不自動安裝、不寫 PTY；`hooksStatus` 契約與 `hooks:` 行不變；claude 提示不變。"
  - "🔴 驗證：重現測試（同一 PTY 安裝後 hooks 狀態變 ok → 修正前清除、修正後保留；⏻ / 新 PTY 後清除；✕ 清除；PTY 結束清除）；worktree `npm ci`；`npm run test:unit`（附數字；已知偶發照實寫、單檔重跑）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。隔離實例（`--runtime=e2e-…`、隔離 userData＋測試家目錄；🔴 不碰使用者的安裝版 BAT、userData、真實 agy 設定；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）可用真 agy 啟動（不送訊息）或假 agy 模擬 plugin 熱載入回報。"
  - "🔴 不回歸（R-G003）：T1019 / T1015 / T0910 / T0988 測試逐一核對，回報區列〈相關通過案例〉。BUG-248 修好 → FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1036 — 修 BUG-248（續）：結果行被 agy 熱載入清掉

## 背景

聯合測試 T1035 R-3：安裝 agy plugin 後結果行出現、切頁籤仍在；但執行中的 agy 會熱載入 plugin hooks，hooks 狀態變 ok 後結果行在 ⏻ 前被清掉，而 BAT MCP 仍要 ⏻ 才生效。使用者 U-123：A（D662）。

## 驗收

- [ ] 同一 PTY 的 hooks 狀態變化不清除結果行；換 PTY / PTY 結束 / ✕ 才清除
- [ ] 測試、unit / build / 兩個 typecheck；〈相關通過案例〉
- [ ] BUG-248 狀態

---

## 回報區

### 待塔台決策

#### Q-1：「換了 PTY」的信號要用 `src/lib/pty-replay.ts`（不在 `affects_files`），可以把它加進範圍嗎？
- **提問時間**：2026-11-30T17:20:02+08:00
- **現況**：⏻ 走 `pty:restart`（kill＋create 同 id），主行程把舊程序的 exit 當成過期丟掉、**不送 `pty:exit`**；renderer 唯一知道「新 PTY 已 spawn」的地方是 `src/lib/pty-replay.ts` 的 `restartOrCreatePty`（restart 成功）與 `createPtyWithReplay`（`created: true`）——就是 T0572 呼叫 `requestPtySizeSync` 的兩個點，也是 T1019〈後續建議〉提的訂閱點。renderer 沒有查 PTY pid / generation 的 API；`registerPtySizeSyncSink` 每個 id 只有一個 sink（TerminalPanel 用），不能共用。Terminal Server recovery 另有 `terminal-server:status` `recovering`（store 可直接訂閱，在範圍內）；PTY 結束有 `pty:exit`；✕ 走 kill → `pty:exit`。
- **選項**：
  - **A（推薦）**：把 `src/lib/pty-replay.ts` 加進範圍，只新增 `onPtySpawned(listener)`（回傳取消函式），在 `requestPtySizeSync` 的兩個呼叫點旁通知；listener 例外吞掉、不影響回傳值與既有步驟。store 訂閱它（＋ `pty:exit`、`recovering`、✕），不再訂閱 hooks 狀態。測試放 `src/lib/__tests__/`（已在範圍）。
  - **B**：不擴範圍：只靠 `pty:exit`＋`recovering`＋✕；⏻ 後結果行不會自動清，要使用者按 ✕（⏻ 後仍顯示「請 ⏻」的舊結果，不建議）。
  - **其他**：塔台指定別的信號。
- **推薦理由**：A 是「新 PTY 已 spawn」唯一的 renderer 時機，且 CLAUDE.md 規定新建 PTY 一律經這兩個函式；只加通知、不改既有行為。
- **影響**：A 多改 1 個檔（只加一段 listener 註冊與兩行通知）；B 的 ⏻ 驗收項不成立。
- **是否阻塞**：是（決定 store 的清除條件）；等待期間先寫不依賴此題的部分（文案、測試骨架）。

