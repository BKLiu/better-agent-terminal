---
schema_version: 1
schema_kind: workorder
id: T1046
title: "PLAN-072 #1：Windows 關機時寫結束紀錄（session-end）＋開機時間判斷重開，下次啟動列出被中斷的 agent 分頁"
type: implementation
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-03T17:30:04+08:00"
updated_at: "2026-12-03T17:30:04+08:00"
depends_on: []
related:
  - "PLAN-072；研究 T1043〈調查結論〉〈推薦與拆單建議〉#1（`c850ab35`）；U-127：A（D685）"
  - "CLAUDE.md「升級結束終端的提示與說明」（T0821 / T0823 / T0860 / T0861）、「Terminal Server 存活判定與 recovery」（被中斷的 agent 分頁 T0766 / T0767）、「Recovery 提示期間的 `pty:create`」（T0578）、「關閉分頁時的程序樹」（T0540）；`docs/agent-guide/upgrade-interruption.md`、`docs/agent-guide/terminal-server-recovery.md`"
affects_files:
  - electron/session-end-record.ts
  - electron/upgrade-interruption.ts
  - electron/interrupted-agents.ts
  - electron/main.ts
  - electron/__tests__/
  - src/stores/interrupted-agents-store.ts
  - src/components/ServerStatusToast.tsx
  - src/components/InterruptedAgentsDialog.tsx
  - src/components/TerminalThumbnail.tsx
  - src/App.tsx
  - src/locales/
  - src/**/__tests__/
  - e2e/
  - docs/agent-guide/upgrade-interruption.md
  - docs/agent-guide/terminal-server-recovery.md
  - CLAUDE.md
  - _ct-workorders/T1046-feat-shutdown-interrupted-agents-record.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1046` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。並行中：T1044（`scripts/bat-notify.mjs` / `bat-terminal.mjs`）、T1047（`electron/wsl-keepalive.ts`），本單不改那些檔。`ct/T1045`（已完成、待合併）改過 `electron/main.ts` lock 檢查附近、`electron/logger.ts`、CLAUDE.md「Logging」：本單不改這些位置，合併由塔台另開合併工單。"
  - "🔴 先讀 T1043 回報區（〈調查結論〉1–3、〈推薦與拆單建議〉#1）當設計依據，照它做：(a) win32 以 `app.on('browser-window-created')` 為每個視窗掛 `session-end`，一個行程只寫一次（guard），**只在 `session-end` 寫、不在 `query-session-end` 寫**，同步寫 `<userData>/session-end-record.json`（temp＋rename，比照 `installer-quit-request.ts` 的 `writeInstallerQuitRecord` / `takeInstallerQuitRecord`），內容 = 版本、時間、`reasons`、PTY（id / cwd）、claude session（同 `InstallerQuitController.collect`）；例外一律吞掉、不得擋關機、🔴 不呼叫 `preventDefault`、不做 flush-save。(b′) 沒有紀錄時：孤兒清理路徑在刪 pid 檔前取舊 pid 檔 mtime（只讀），開機時間（`Date.now() - os.uptime()*1000`）晚於它（加數秒寬限）⇒ 判定重開過。新判斷寫成純函式（例 `detectShutdownInterruption`），`detectUpgradeInterruption` 的既有判斷不改。"
  - "🔴 紀錄只在**孤兒清理**路徑採用、讀一次即刪；Terminal Server 存活（接回 / Recovery 提示）時丟棄紀錄並記一行。不變式（`upgrade-interruption.test.ts` 等 source guard 不得改期望值）：孤兒清理順序（T0540 先殺樹）、Recovery hold（T0578）、server recovery（T0704）、升級接回（T0861）、升級 notice 行為逐字不變；不自動 resume、不通知塔台（T0766）；模組不 import electron、不在 import 期取 userData。"
  - "🔴 使用者看到的：沿用 `terminal-server:query-upgrade-interruption` → `ServerStatusToast` / `InterruptedAgentsDialog` / 縮圖 ⏸ 的管道，notice 加 `kind`（`upgrade` / `shutdown`），新 toast key；🔴 不共用升級文字。塔台裁量（D684）：有序關機與 (b′) 判定的重開共用一句，例「Windows 關機或重新開機時結束了 N 個終端，包括其中執行中的指令與 agent；分頁已用新的 shell 重新開啟。」有 agent 時附查看被中斷 agent 的入口。`InterruptedAgent.cause` 加 `'shutdown'`，`InterruptedAgentsStore.remove` 對 `session-start` 的忽略規則比照 `upgrade`；renderer 認得新 cause（`interrupted-agents-store.ts`、`TerminalThumbnail.tsx` tooltip、`InterruptedAgentsDialog.tsx` 說明）。字串 en / zh-TW / zh-CN 都加。同一次啟動同時符合升級與關機時，以升級為準或合併成一則，在回報區寫明選擇與理由。"
  - "🔴 日誌：`[session-end] …` / `[shutdown-interruption] …` 只記數量、`reasons`、結果，不記 cwd、session id 全值（最多前 8 碼）、權杖。"
  - "🔴 驗證：單元測試（寫 / 讀 / 刪、guard 只寫一次、例外吞掉、只在孤兒路徑採用、server 存活時丟棄、`reasons` 對應、(b′) 判斷函式邊界含寬限、notice `kind`、cause `shutdown` 的 remove 規則、renderer 文字）；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。e2e（建議、可行就做）：隔離實例對 BAT 自己的視窗送 `WM_ENDSESSION`（T1043 實驗手法，送前以 `GetWindowThreadProcessId` 確認 HWND 屬於該實例 pid）→ 紀錄檔存在 → 重開（模擬孤兒）→ toast＋清單；🔴 只對自己啟動的隔離實例送訊息，不碰使用者的安裝版 BAT / userData / 其他視窗，不真的關機。做不到 e2e 就寫原因。真實關機列為待實機驗收。"
  - "🔴 不回歸（R-G003）：`upgrade-interruption*`、`interrupted-agents*`、`installer-quit-*`、`second-instance-startup`、`app-paths-bootstrap-order`、`pty-manager-interrupted-agents` 等相關測試逐一核對，回報區列〈相關通過案例〉。W6：不改 NSIS、holder、`before-quit` / `stopTerminalServerGracefully`、`installer-quit-request.ts`；若不得不改，停下問塔台。docs：`upgrade-interruption.md` 新增一節、`terminal-server-recovery.md` 孤兒清理段落、CLAUDE.md「升級結束終端的提示與說明」加 3–5 行（不改 `##` 標題，T0595）。PLAN-072 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1046 — PLAN-072 #1：Windows 關機結束紀錄＋開機時間判斷

## 背景

T1042 / T1043：Windows 關機（每晚關機、電源鍵、Windows Update）時 BAT 沒有走 quit，PTY holder 與 shell 被系統結束；下次同版啟動只做孤兒清理，claude session id 被丟掉，也不列進「被中斷的 agent 分頁」。T1043 實測 Electron 45 的 `session-end` 會廣播給所有 BAT 視窗、handler 內同步寫檔可完成。使用者 U-127：A（D685）。

## 驗收

- [ ] (a) 關機時寫結束紀錄、下次啟動只在孤兒清理路徑讀一次即刪；server 存活時丟棄
- [ ] (b′) 沒有紀錄時以開機時間判斷重開，純函式有邊界測試
- [ ] toast / 對話框 / 縮圖顯示關機中斷（三種語言），claude 一鍵 resume 沿用既有路徑；不自動 resume、不通知塔台
- [ ] 既有升級 / Recovery / 接回 / 孤兒清理行為不變；〈相關通過案例〉
- [ ] 測試、unit / build / 兩個 typecheck；e2e 或不做的原因；docs＋CLAUDE.md；〈待實機驗收〉（真實關機一次）

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）
