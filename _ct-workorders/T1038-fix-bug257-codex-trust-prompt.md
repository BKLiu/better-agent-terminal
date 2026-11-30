---
schema_version: 1
schema_kind: workorder
id: T1038
title: "查修 BUG-257：Codex「Trust this folder?」畫面不被當成等使用者（先查 Codex 有沒有送狀態，再決定修法）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-30T17:16:39+08:00"
started_at: "2026-11-30T17:19:38+08:00"
updated_at: "2026-11-30T17:19:38+08:00"
session_ids: []
depends_on: []
related:
  - "BUG-257；T1035 X-3（`ct651-accept/results-651/X-3.md`）；T0621（codex OSC 7501 `blocked` → `input`）；T0600（`--wait-started`、`agentStarted`）；T0992 / H-6（agy 派工以命令列信任落點）；`createAgentPromptCommandBuilder`（`electron/terminal-command-handlers.ts`）；U-123：C（D662）"
affects_files:
  - src/lib/codex-terminal-state.ts
  - electron/terminal-blocked-state.ts
  - electron/agent-runtime/agent-registry.ts
  - electron/__tests__/
  - src/lib/__tests__/
  - docs/agent-guide/blocked-state.md
  - docs/agent-guide/worker-launch-confirmation.md
  - CLAUDE.md
  - _ct-workorders/T1038-fix-bug257-codex-trust-prompt.md
  - _ct-workorders/BUG-257-codex-trust-prompt-not-waiting.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1038` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-257（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1039 會動 `electron/terminal-command-handlers.ts` 的面板派工；本單若需改派工命令（方案 B），先問塔台，不要同時改該檔。"
  - "🔴 先查證（回報區〈原因〉）：以隔離實例＋隔離 `CODEX_HOME`（新建 scratchpad 資料夾，可從 T1035 的 `ACC651/codex-home` 參考做法；🔴 不讀登入檔內容、不改使用者真實 `~/.codex`）啟動 codex 0.172.0 進一個沒信任過的資料夾，記錄「Trust this folder?」畫面時的 PTY 原始輸出：有沒有 OSC 7501（`state=blocked` / `kind=…`）、有沒有其他可辨識的信號；BAT 目前的 `blockedDetection` / `agentStarted` / attention。若需要登入才能看到畫面而沒有登入檔，寫明並以 Q 問塔台。"
  - "🔴 修法候選（查證後擇一；需改既有規則或命令列 → 先以 Q 問塔台，附取捨）：A. Codex 有送 OSC 7501 但 BAT 沒處理該 kind → 補解析（`src/lib/codex-terminal-state.ts`，🔴 只讀不改輸出）；B. Codex 沒送 → 派工時讓 Codex 信任落點資料夾（例：codex 的 `-c` 設定或旗標，比照 agy H-6 只信任該次 cwd；🔴 不加 yolo / 略過權限旗標、不寫使用者 codex 設定檔）；C. 只能從輸出文字判斷 → 🔴 BAT 規則不從輸出猜狀態，先問塔台；D. 記成已知限制（docs）。"
  - "🔴 不變：T0621 / T0600 的契約（`blockedReason`、`agentStarted`、`--wait-started` exit code）、codex daemon 規則（T0648）、手動 codex 分頁的命令；不注入 codex hooks / `-c notify` / `-c tui.*`。"
  - "🔴 驗證：依修法加測試；worktree `npm ci`；`npm run test:unit`（附數字；已知偶發照實寫）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；隔離實例實測一次修正前 / 後。codex 升版必跑的 e2e（`e2e/t0621-codex-osc-state.spec.ts`、`t0592-codex-tower-worker.spec.ts`）若本單改到 codex 派工或狀態解析則跑。"
  - "🔴 不回歸（R-G003）：T0621 / T0600 / T0648 / T0592 相關測試逐一核對，回報區列〈相關通過案例〉。BUG-257 修好 → FIXED 附 commit（或記成已知限制時狀態留給塔台）；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1038 — 查修 BUG-257：Codex 信任資料夾畫面

## 背景

聯合測試 T1035 X-3：Codex 第一次進新資料夾顯示「Trust this folder?」，BAT 狀態是 `idle`、`agentStarted: false`、沒有 ⚠️，派工只回 `started: unconfirmed`。使用者 U-123：C（D662）。

## 驗收

- [ ] 〈原因〉（Codex 在該畫面送了什麼）
- [ ] 修法（或塔台裁示的已知限制）＋測試、unit / build / 兩個 typecheck；〈相關通過案例〉
- [ ] BUG-257 狀態

---

## 回報區

