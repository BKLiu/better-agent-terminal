---
schema_version: 1
schema_kind: workorder
id: T1046
title: "PLAN-072 #1：Windows 關機時寫結束紀錄（session-end）＋開機時間判斷重開，下次啟動列出被中斷的 agent 分頁"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-03T17:30:04+08:00"
started_at: "2026-12-03T17:31:31+08:00"
updated_at: "2026-12-03T17:50:53+08:00"
completed_at: "2026-12-03T17:50:53+08:00"
session_ids:
  - "05b15537-7466-415f-94eb-00f65d9acbf8"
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

### 完成狀態

- **狀態**：DONE（(a)＋(b′) 實作完成；單元、build、兩個 typecheck、e2e 都通過；真實關機列〈待實機驗收〉）
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 抽查 `electron/session-end-record.ts`（新檔，上層 `electron/` 存在）、`electron/upgrade-interruption.ts`、`electron/interrupted-agents.ts`、`electron/main.ts`、`electron/__tests__/` 都 present；C-2 無 `branch` 欄位。`CT_HOME` 已設定（主 checkout），`CT_WORKTREE_BRANCH` = `ct/T1046`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。
- **模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；沒有向塔台提問。
- **branch**：`ct/T1046`
- **base_sha**：`8a7881d243042b17cbc4d044f06856f8dd9edd23`
- **validated_sha**：`c4c2719ff345206888c65765316a03c39615f393`
- **head_sha**：`c4c2719ff345206888c65765316a03c39615f393`（= validated_sha：commit 後在 HEAD 重跑全部驗證閘）
- **產品 commit**：`c4c2719f` feat: T1046 list agents ended by a Windows shutdown (PLAN-072 #1)（19 檔）
- **session_id**：05b15537-7466-415f-94eb-00f65d9acbf8

### 互動紀錄

- [17:31] 開工：讀工單、T1043 回報區（〈調查結論〉1–3、〈推薦與拆單建議〉#1）當設計依據；`_local-rules.md`、CLAUDE.md 相關節。
- [17:38] 跑既有相關測試發現 3 個失敗（我改了 App.tsx 日誌行的字面、在「同版只有孤兒」時多記一行）→ 改回不影響既有行為的寫法（升級日誌行逐字保留、無證據時不記日誌），既有測試期望值一個都沒改。
- 三個節點（驗證前、產品 commit 前、填回報前）的塔台補充檢查都沒有新的 `## 塔台補充` 段落。

### 實作摘要

**(a) 結束紀錄**（新模組 `electron/session-end-record.ts`，不 import electron、不在 import 期取 userData）
- `SessionEndRecorder`：win32 在 `main.ts` 以 `app.on('browser-window-created')` 為每個視窗掛 `win.on('session-end', (event) => sessionEndRecorder.record(event.reasons))`；一個行程只寫一次（guard），同步寫 `<userData>/session-end-record.json`（temp＋rename、0600），內容 = schema 1、版本、`at`、`reasons`（只收 `shutdown` / `close-app` / `critical` / `logoff`）、`ptys`（id / cwd）、`claudeSessions`（`collect` 與 `InstallerQuitController.collect` 相同：`ptyManager.listTerminalIds()`＋`claudeSessionPersistence.entries()` 中執行中的）。id / cwd / session 清理沿用 `buildInstallerQuitRecord`（import，不改 `installer-quit-request.ts`）。只在 `session-end`、不在 `query-session-end`、不 `preventDefault`、不 flush-save，`collect` / 寫檔 / logger 的例外都吞掉。
- 下次啟動：whenReady 在 `noteInstallerQuit(takeInstallerQuitRecord(…))` 之後、`startTerminalServer()` 之前 `upgradeInterruptionCheck.noteSessionEnd(takeSessionEndRecord(…))`（讀一次即刪，無效檔也刪並記一行）。

**(b′) 開機時間判斷**
- 孤兒清理區塊在 `noteOrphanCleanup` 之後、殺樹與刪 pid 檔之前（win32）：`noteOrphanBootEvidence(readServerStartedAt(<pid 檔>), bootTimeFromUptime(Date.now(), os.uptime()))`，`readServerStartedAt` 只 `statSync` 取 mtime。
- 純函式 `detectShutdownInterruption({ bootTimeMs, serverStartedAtMs, graceMs? })`：`bootTime > mtime + SHUTDOWN_BOOT_GRACE_MS`（30 s）才成立；任一未知 → false。

**判定**（`UpgradeInterruptionCheck.finish` 拆成 `finishUpgrade`（原本的程式碼，只把回傳改成 `{ noticed, detected, sources }`、callback 多傳 `'upgrade'`）＋`finishShutdown` / `skipShutdown`；`detectUpgradeInterruption` 不改）
1. 有升級 notice（偵測到升級或接回 holder）→ 升級 notice 逐字不變，紀錄不使用（`[shutdown-interruption] record not used: …`）。
2. 否則：這次沒跑孤兒清理 → 有紀錄就丟棄並記一行；有跑 → 證據 = 紀錄，否則 (b′)；N = 紀錄 PTY ∪ 孤兒 registry（依 id），claude session 紀錄優先；N ≥ 1 → notice `{ …, kind: 'shutdown' }`、sources 以 `cause: 'shutdown'` 進 `InterruptedAgentsStore`。
3. 沒有證據 → 不顯示、不記日誌（T0821 當機定義不變）。
- `noteOrphanCleanup` 只多一行設旗標 `orphanCleanupRan`（在原本的 guard 之前），其餘不變。

**使用者看到的**
- toast：`SHUTDOWN_INTERRUPTED_TOAST_KEY = 'app.shutdownInterrupted'`（`upgradeNoticeToastKey` 看 `kind`），加進可顯示「N 個 agent 分頁已中斷，按此查看」那一行的清單 → 有 agent 時點 toast 開清單。字串 en / zh-TW / zh-CN；zh-TW 用塔台 D684 的句子。
- `InterruptedAgent.cause` / renderer `InterruptedAgentInfo.cause` 加 `'shutdown'`；`InterruptedAgentsStore.record(…, 'shutdown')` 送 `update`（不自己開對話框）、日誌 `shutdown interrupted N`；`remove` 對 `session-start` 的忽略擴及 `shutdown`。對話框全部是 `shutdown` → `interruptedAgents.shutdownTitle` / `shutdownDesc`（`data-cause="shutdown"`），混合 → recovery 文字（同升級規則）；縮圖 ⏸ tooltip `badgeShutdownTooltip`。恢復路徑沿用既有（claude `--resume=<id>`、codex picker、agy）；不自動 resume、不通知塔台。
- App.tsx：`kind === 'shutdown'` 記 `[shutdown-interruption] notice shown: …`（只有數量），升級的日誌行逐字保留。

### 設計選擇與理由（工單要求寫明的）

- **升級與關機同時成立 → 以升級為準**（不合併）：升級判斷與 notice 必須逐字不變（`upgrade-interruption.test.ts` / `installer-quit-*.test.ts` 以 `toEqual` 比對 notice）；升級 notice 已說明結束了哪些終端與版本；合併成一則要改升級 notice 的形狀或文字。紀錄在這種情況記一行 `record not used: upgrade notice`。
- **`kind` 是選用欄位、只有 `'shutdown'`**（不帶 = 升級）：工單寫「notice 加 `kind`（`upgrade` / `shutdown`）」，但升級 notice 若加 `kind: 'upgrade'`，既有 4 處以 `toEqual` 逐字比對升級 notice 的測試要改期望值，違反不回歸條款；不帶 = 升級也與舊 main 的 notice 相容。型別匯出 `InterruptionKind = 'upgrade' | 'shutdown'`，finish 的 callback 第三參數帶它。
- **(b′) 只在 win32 取證據**：toast 文字寫「Windows」，且 T1043 只研究 Windows；macOS / Linux 的孤兒清理行為完全不變。
- **寬限 30 s**：開機時間由牆鐘減 uptime 推回，開機後校時可能差數秒到數十秒；BAT 放在啟動資料夾時 server 在開機後十幾秒就寫 pid 檔，30 s 避免把它看成「開機前」。真的重開，mtime 與開機時間至少差「server 執行時間＋關機＋開機」，遠大於 30 s。工單寫「數秒寬限」，取 30 s 偏保守，理由如上；常數集中在 `SHUTDOWN_BOOT_GRACE_MS`。
- **登出**：`reasons` 含 `logoff` 時文字仍是「關機或重新開機」（塔台的單一句子）；列進已知限制。

### 驗證

| 閘 | 結果 |
|---|---|
| worktree `npm ci` | exit 0（結尾 `install-scripts` 警告屬預期，同 CLAUDE.md） |
| `npm run typecheck` | 0 錯誤（HEAD `c4c2719f`） |
| `npm run typecheck:electron` | 0 錯誤（HEAD） |
| `npx vite build` | exit 0（HEAD） |
| `npm run test:unit` | 580 檔通過、2 skipped；10250 個測試通過、43 skipped（HEAD） |
| 新單元測試 | `electron/__tests__/session-end-record.test.ts` 24、`electron/__tests__/shutdown-interruption.test.ts` 14、`src/components/__tests__/shutdown-interruption.test.tsx` 15，全過 |
| e2e 新增 | `e2e/t1046-shutdown-interrupted-agents.spec.ts` 1 passed（4.4 s，HEAD）：隔離實例一個 shell 分頁 → PowerShell 以 `GetWindowThreadProcessId` 確認 HWND 屬於該實例 pid 後送 `WM_QUERYENDSESSION`（回 1）＋`WM_ENDSESSION(TRUE)` → Electron 自己結束、紀錄 `schema=1 reasons=shutdown ptys=1`、日誌 `[session-end] reasons=shutdown ptys=1 claude-sessions=0 result=written`、沒有 `[quit]` → 結束該實例的 Terminal Server 樹（命令列比對本 repo）→ 同 runtime 重開：`orphan PID … detected`、toast `app.shutdownInterrupted`（實際文字「Windows 關機或重新開機時結束了 1 個終端…」）、`[shutdown-interruption] detected: evidence=session-end reasons=shutdown ended-ptys=1 agent-tabs=0`、紀錄已刪；teardown 停掉 server、刪 runtime userData。沒有碰使用者的安裝版 BAT / userData / 其他視窗，沒有真的關機。 |
| e2e 不回歸 | `e2e/t0821-upgrade-interruption.spec.ts`、`e2e/t0578-recovery-no-direct-shell.spec.ts`＋本單 e2e：5 passed（2.1 min） |

### 相關通過案例

| 案例 | 判定 |
|---|---|
| `electron/__tests__/upgrade-interruption.test.ts`（含孤兒清理順序、begin/finish 位置、IPC 只給一次、模組不 import electron 的 source guard） | 不改，通過 |
| `electron/__tests__/installer-quit-request.test.ts`、`installer-quit-holder.test.ts`（含升級 notice `toEqual`、紀錄讀取位置 source guard） | 不改，通過 |
| `electron/__tests__/interrupted-agents.test.ts`、`interrupted-agents-codex.test.ts`、`pty-manager-interrupted-agents.test.ts` | 不改，通過 |
| `electron/__tests__/second-instance-startup.test.ts`、`app-paths-bootstrap-order.test.ts`、`upgrade-rollback-main.test.ts` | 不改，通過 |
| `src/components/__tests__/upgrade-interruption.test.tsx`、`upgrade-reattached-toast.test.tsx`（升級文字逐字、App.tsx 日誌行 source guard） | 不改，通過 |
| T0540 孤兒清理順序、T0578 Recovery hold、T0704 server recovery、T0861 升級接回、升級 notice | 程式路徑未動（孤兒區塊只多一段在 note 之後、殺樹之前的唯讀取證）；以上 source guard 與 e2e 通過 |
| W6：NSIS、holder、`before-quit` / `stopTerminalServerGracefully`、`installer-quit-request.ts` | 都沒有改（`installer-quit-request.ts` 只被 import） |

### 變更檔案

- 新增：`electron/session-end-record.ts`、`electron/__tests__/session-end-record.test.ts`、`electron/__tests__/shutdown-interruption.test.ts`、`src/components/__tests__/shutdown-interruption.test.tsx`、`e2e/t1046-shutdown-interrupted-agents.spec.ts`
- 修改：`electron/upgrade-interruption.ts`、`electron/interrupted-agents.ts`、`electron/main.ts`、`src/stores/interrupted-agents-store.ts`、`src/components/ServerStatusToast.tsx`、`src/components/InterruptedAgentsDialog.tsx`、`src/components/TerminalThumbnail.tsx`、`src/App.tsx`、`src/locales/{en,zh-TW,zh-CN}.json`
- 文件：`docs/agent-guide/upgrade-interruption.md` 新增〈Windows 關機：結束紀錄與開機時間判斷（PLAN-072 #1 / T1046，D685）〉一節（背景、(a)、(b′)、判定順序、使用者看到的、日誌表、已知限制、驗證）＋開頭指引一行；`docs/agent-guide/terminal-server-recovery.md` 孤兒清理不變式下加一條；CLAUDE.md「升級結束終端的提示與說明」加 2 條（約 4 行份量，`##` 標題未改）。
- 未改：`affects_files` 以外的檔案；T1044 / T1045 / T1047 的檔案與 CLAUDE.md「Logging」節。

### 已知限制

- 只有 Windows；BAT 沒有任何 BrowserWindow（只剩系統匣）時收不到 `session-end`，只剩 (b′)。
- direct 模式（沒有 Terminal Server）不走孤兒清理，不列。
- 快速啟動＋非有序結束（例：混合關機後又斷電）抓不到；(b′) 在「server 開機後 30 s 內啟動、之後單獨當掉、且牆鐘誤差 > 30 s」時會誤說成關機（agent 確實被中斷，只是原因說錯）。
- 登出、Restart Manager 連 holder 一起結束時，文字仍是「關機或重新開機」。
- 真實關機時 Windows 對 BAT 視窗送 `WM_ENDSESSION` 的行為只以「自己對自己的視窗送訊息」驗證（T1043 與本單 e2e）。

### 待實機驗收

- 使用者在有 claude 分頁時真的關機（或重新開機）一次後開 BAT：toast「Windows 關機或重新開機時結束了 N 個終端…」＋「N 個 agent 分頁已中斷」、清單列出 claude 分頁（session 前 8 碼）、一鍵 resume 成功；日誌有 `[session-end] reasons=shutdown … result=written`（上一次的 debug log 最後一行附近）與 `[shutdown-interruption] detected: evidence=session-end …`。可另外驗一次斷電類（自然發生時看 `evidence=boot-time`）。

### 遭遇問題

- Write 工具寫出的新檔是 CRLF；commit 前以位元組檢查發現並轉成 LF（19 個檔都已確認 0 個 CRLF、無 BOM）。Git Bash 的 `grep -c $'\r'` 在這台機器不可靠（樣式被吃掉、匹配所有行），改用 Python 位元組計數。
- CLAUDE.md 本單後約 107,925 字元，超過〈撰寫規則〉目標 100k（本單前已超過，本單加約 1.1k）；在 150k 上限內。

### 後續建議

- (c) wsl-keepalive 的 `0x40010004` 由 T1047 處理（並行中）；若要加「已收到 `query-session-end` → 不重啟」的補強，可讀 `SessionEndRecorder` 之外另加旗標，屬 T1047 或後續單。
- PLAN-072 由塔台更新。
