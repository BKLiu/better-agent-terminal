---
schema_version: 1
schema_kind: workorder
id: T1074
title: "自動驗收 A：接回／升級／日誌類 FIXED BUG（BUG-259 / 263 / 260 / 261 / 262）"
type: verification
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-09T07:20:09+08:00"
started_at: "2026-12-09T07:22:03+08:00"
updated_at: "2026-12-09T07:34:51+08:00"
completed_at: "2026-12-09T07:34:51+08:00"
session_ids:
  - "cc585aa3-9282-4e94-8031-93c5e0da8de6"
depends_on: []
related:
  - "使用者裁示（D776，2026-12-09）：安排自動驗收；無法自動驗收的舊項目結案；遇到問題再回報"
  - "BUG-259（T1067）、BUG-263（T1068）：接回存活 PTY 後的 agent / workorder / yolo；BUG-260（T1044）：helper ECONNREFUSED 重試；BUG-261 / 262（T1045）：debug 日誌保留、重建 Worker 角色日誌"
  - "可沿用的 e2e：`e2e/t0578-recovery-no-direct-shell.spec.ts`、`e2e/t0580-recovery-helper-dispatch.spec.ts`、`e2e/t0738-recovery-keeps-env.spec.ts`、`e2e/t0766-interrupted-agents-recovery.spec.ts`、`e2e/t0861-holder-reattach.spec.ts`、`e2e/t1066-tower-new-conversation.spec.ts`（fake API、塔台宣告）、`e2e/fixtures/electron-isolation.ts`"
affects_files:
  - e2e/t1074-reattach-worker-fields.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1074-verify-reattach-upgrade-log-bugs.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增測試：新 spec 與 `e2e/fixtures/` 的相加式擴充（不改既有 fixture 行為）。不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。發現產品問題 → 不修，回報區列證據（重現步驟、日誌摘錄），由塔台開 BUG。"
  - "🔴 只用隔離實例（`launchIsolated`）與 fake API（照 t0787 / t1066 清掉繼承的 `ANTHROPIC_*` / `CLAUDE*` / `OPENAI_*` / `CODEX_*`）。🔴 不關閉、不重開、不 reload 使用者正在用的 BAT 與它的 Terminal Server / PTY holder（塔台就跑在裡面），不呼叫使用者 BAT 的寫入型 helper。"
  - "🔴 不在本機跑 W6 / NSIS 安裝程式 / `windows-upgrade-acceptance.yml` 的 spec（CLAUDE.md：不得在開發機執行）；不 push、不觸發 GitHub workflow（真實升級證據改讀使用者既有日誌，見任務 1）。"
  - "🔴 使用者日誌只讀不改；回報區只記 BAT 自己的行摘要、檔名、數量與時間，不貼權杖、不貼含使用者家目錄的完整路徑（寫成 `<使用者資料夾>`）。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的案例寫原因、標 SKIP（並註明「無法自動驗收」），不卡整單；任一案例 FAIL 仍寫 `DONE`，在回報區標 FAIL。"
---

# T1074 — 自動驗收 A：接回／升級／日誌類 FIXED BUG

## 背景

使用者裁示（D776）：FIXED 待驗收的 BUG 能自動驗收的就自動驗收，無法自動驗收的由塔台結案，有問題才回報。本單處理五張與「BAT 重開接回存活 PTY」「升級」「日誌」有關的 BUG。使用者這幾天實機從 `0.8.2-pre.5` 一路升到 `0.8.2-pre.9`（NSIS＋PTY holder 自動接回），真實升級的證據在使用者既有日誌裡。

每張 BUG 的修正內容與原本的驗收條件見各 BUG 檔與對應工單回報區（T1067 / T1068 / T1044 / T1045）。

## 任務

1. **讀使用者既有日誌（唯讀）**：`%APPDATA%\BetterAgentTerminal\Logs\`（`debug-*.log`、`bat-scripts.log` 與輪替檔）。
   - BUG-261：列出目前檔案數、最舊 / 最新檔日期、總大小、`.second-instance.log` / `.installer-quit.log` 檔數，對照規則（14 天內全留＋至少 10 個一般啟動檔＋100 MiB / 200 檔上限，CLAUDE.md「Logging」節）。符合 → PASS。
   - BUG-262：搜尋重建 Worker 的角色決定日誌（T1045 的格式，例 `created=false (unchanged…)`）；有出現且格式符合 → PASS；這段期間沒有重建 Worker 事件 → 改用任務 2 的隔離實例重現。
   - BUG-260：搜尋 `connect-retry` / `connect-retry-end`；升級空檔有出現且結果 `connected` → PASS；沒有出現（升級時沒有 helper 撞到空檔）→ 用任務 2 在隔離環境驗（helper 指向一個先關閉、幾秒後才開的埠，確認重試後成功、輸出與 exit code 不變；只重試 `ECONNREFUSED`）。
   - BUG-259 / 263：找最近幾次升級（pre.6 起）的接回紀錄（holder reattach、`worker-launches` / `restoreWorkerLaunch` 相關行）；有接回的 Worker 或塔台分頁就記下接回後查詢到的欄位證據（若日誌有）。
2. **隔離實例 e2e**（worktree 內 `npm ci`、`npx vite build`）：新增 `e2e/t1074-reattach-worker-fields.spec.ts`，以既有 Recovery「保留」路徑（t0578 / t0738 的作法：關 BAT 主行程、Terminal Server 存活、重開後選「保留」）驗：
   - R1（BUG-259）：塔台分頁（宣告 `--set-role tower --bat-contract 2`）在**非作用中工作區**時重開接回 → 不切換工作區就查 `whoami` / `list`，`agent` / `agentKind` / `agentSessionId` 不是 null。
   - R2（BUG-259）：helper 派出的 Worker 接回後 `workorder` 鍵存在、值正確。
   - R3（BUG-263）：以 `--mode yolo` 派出的 Worker 接回後 `whoami` `yolo: true`、preset 正確；`<userData>/worker-launches.json` 有紀錄且不含權杖。
   - R4（BUG-262）：Worker 分頁重建（PTY 仍存活）時日誌記 `created=false (unchanged…)`。
   - R5（BUG-260，任務 1 沒有實機證據時）：connect-retry 隔離驗證。
   - 新 spec 至少連跑 2 次，記結果與耗時；既有 `t0578` / `t0738` / `t0861` 各跑 1 次確認未回歸（`t0861` 若需要 NSIS 安裝路徑而無法在本機跑 → SKIP 並註明）。
3. commit 新 spec（與 fixture 變更）到 `ct/T1074`。

## 驗收

- 五張 BUG 各有一行結論：`PASS`（附證據來源：實機日誌 / 隔離 e2e）、`FAIL`（附證據）、`SKIP — 無法自動驗收`（附原因）。
- 不改產品程式；既有 fixture 行為不變；沒有動到使用者的 BAT。

---

## 回報區

> 由 Worker 填寫。

### 完成狀態

- **狀態**：DONE（五張 BUG 全部 PASS，沒有 FAIL / SKIP）
- **session_id**：cc585aa3-9282-4e94-8031-93c5e0da8de6
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `e2e/fixtures/` 存在；`CT_WORKTREE_BRANCH` = `ct/T1074`；`BAT_WORKSPACE_ID` 有設定（只記錄、不比對）。

| BUG | 結論 | 證據來源 |
|---|---|---|
| BUG-261（日誌保留） | **PASS** | 實機日誌（見下） |
| BUG-262（重建 Worker 角色日誌） | **PASS** | 實機日誌＋隔離 e2e R4 |
| BUG-260（helper ECONNREFUSED 重試） | **PASS** | 隔離 e2e R5（實機日誌沒有發生過，見下） |
| BUG-259（接回後 agent / agentKind / agentSessionId / workorder） | **PASS** | 隔離 e2e R1、R2（實機日誌只有還原行、沒有欄位值） |
| BUG-263（接回後 yolo / preset、`worker-launches.json`） | **PASS** | 隔離 e2e R3＋實機日誌的還原行 |

### 產出摘要

**任務 1：使用者既有日誌（`<使用者資料夾>\AppData\Roaming\BetterAgentTerminal\Logs\`，唯讀）**

- **BUG-261 → PASS**。目前 36 個檔、共 55,566,901 bytes（約 53 MiB，< 100 MiB）：
  - `debug-*.log` 32 個（12,793,934 bytes）：一般啟動 24 個、`.second-instance.log` 3 個、`.installer-quit.log` 5 個。最舊一般啟動檔 `debug-20261130-083022.log`（mtime 2026-11-30），最新 `debug-20261209-064552.log`（2026-12-09）。全部在 14 天內（截止約 2026-11-25）；一般啟動檔 24 個 > 10，舊規則「只留最新 10 個」已不在作用；32 < 200 檔。
  - 輔助實例檔名生效：第一個 `.second-instance.log` 是 2026-12-04，`.installer-quit.log` 2026-12-06 起每次升級一個（不佔 10 個名額）。
  - 另：`bat-scripts.log` 與 3 份輪替檔（`bat-scripts-20261120/1126/1130-*.log`，各約 10–12 MB）符合 T0732「> 10 MiB 改名、只留最近 3 份」。
- **BUG-262 → PASS（實機）**。共 13 行 `[panel-dispatch] pty:create id=<id> saved helper Worker → …`：接回存活 PTY 的兩次都是新格式
  `→ created=false (unchanged: PTY still running; not applied: restricted (tower-gone))`（2026-12-08T05:38:38Z，pre.7；2026-12-08T22:45:52Z，pre.9 升級接回）；真正新建的是 `→ restricted (tower-gone)`。
- **BUG-260 → 實機沒有證據**：`bat-scripts.log` 與 3 份輪替檔、全部 `debug-*.log` 都沒有 `connect-retry`。日誌中 6 次 holder 升級（pre.3→4、4→5、5→6、6→6 同版、6→7、7→9），`installer-quit request received` 到 `upgrade-interruption reattached` 的空檔各約 25–33 s，期間沒有 helper 撞到 → 改由任務 2 R5 驗。
- **BUG-259 / 263（實機，僅還原行）**：pre.6→pre.7（2026-12-08T05:32:27Z）`[worker-launch] loaded 1 entry from worker-launches.json`、`[worker-launch] restored: terminal=e7607003 preset=claude-cli mode=yolo (Terminal Server PTY list)`、3 個 `[tower-role] restored … contract=2`、`reattached-ptys=4`。之後的 `[helper-query]` 稽核行只有 channel / 結果、不含欄位值，所以實機無法確認查詢結果 → 以任務 2 R1–R3 為準。
- pre.7→pre.9（2026-12-08T22:45:52Z）沒有 `[tower-role]` / `[worker-launch]` 還原行：前一次啟動（22:42:59Z）是 Windows 關機後重開（`session-end record found … reasons=shutdown`，孤兒清理、4 筆宣告 `not restored`），之後的 2 個新 PTY 在升級前沒有宣告紀錄可還原，屬正常。

**任務 2：隔離實例 e2e `e2e/t1074-reattach-worker-fields.spec.ts`（新增）**

做法：隔離 BAT（`launchIsolated`）＋ fake Anthropic API＋阻擋外連 proxy（清掉繼承的 `ANTHROPIC_*` / `CLAUDE*` / `OPENAI_*` / `CODEX_*`，比照 t1066）。塔台 = 內嵌 claude 的 Claude CLI 分頁，在自己的 Bash 工具以自己的權杖跑 helper：`--set-role tower --bat-contract 2`，再派兩個 Worker（自訂 CLI 的 node job runner；`T9741` 一般、`T9742` `--mode yolo`）。接著切到另一個工作區、結束 BAT（保留 Terminal Server）、以**同一個 RemoteServer port** 重開同一 runtime、Recovery「保留」，**不切換工作區**就查詢；最後才顯示塔台工作區驗 R4。

| 案例 | 結果 | 證據（R1–R4 取自第 2 次、R5 數字取自第 3 次執行；兩次結果相同） |
|---|---|---|
| R1（BUG-259） | PASS | 查詢時作用中工作區 = `e2e-t1074-a`（塔台在 `e2e-t1074-t`）。塔台自己的 `bat_whoami` 接回前後相同：`agent: claude-cli`、`agentKind: claude`、`agentSessionId` 同一個 UUID、`role: tower`、`towerContract: 2`；`bat_list_terminals` 的塔台列同值 |
| R2（BUG-259） | PASS | 兩個 Worker 自己的 `bat_whoami` 有 `workorder` 鍵：`T9741` / `T9742`；塔台 `list mine` 的 Worker 列同值；查詢期間日誌沒有任何 `saved … Worker` 的 `pty:create`（證明分頁未被重建） |
| R3（BUG-263） | PASS | yolo Worker 接回後 `yolo: true`、`agent: e2e-t1074-worker`；一般 Worker `yolo: false`、同 preset。`worker-launches.json`：`version 1`，每筆只有 `terminalId` / `pid` / `agentPreset` / `ctMode`（yolo 那筆有 `ctMode: yolo`），不含 server token、不含 `batcap.`。日誌 `[worker-launch] restored: terminal=e65a6bdc preset=e2e-t1074-worker mode=yolo (Terminal Server PTY list)` |
| R4（BUG-262） | PASS | 顯示塔台工作區後兩個 Worker 都記 `[panel-dispatch] pty:create id=<W> saved helper Worker → created=false (unchanged: PTY still running; not applied: restricted (tower-gone))`；塔台與兩個 Worker 的 PTY pid 接回前後相同 |
| R5（BUG-260） | PASS | 對照（BAT 在線）exit 0、stdout `✓ Notified e2e-t107…: T1074 R5 notify`。BAT 結束後才啟動的同一呼叫：4 s 後仍在重試（已 3 次），重開後 exit 0、7,088 ms，stdout 與對照逐字相同、stderr 空；事件 `connect-retry` ×3（1000 / 2000 / 4000 ms，全是 `ECONNREFUSED`）＋`connect-retry-end attempts=4 result=connected`。反例：接受後立即關閉的 TCP 埠 → exit 1、59 ms、`read ECONNRESET`、0 個重試事件 |

另驗：debug log 不含 `batcap.` 權杖樣式與 server token；proxy 沒有任何 `api.anthropic.com` 連線。R5 的 notify 用測試持有的 server token＋`--no-pty-write`（只發 UI 通知），結果不受 Recovery 提示時機影響。

**執行紀錄**

| 執行 | 結果 | 耗時 |
|---|---|---|
| t1074 第 1 次 | FAIL（測試寫法：同一個 job 連派兩個 Worker 被 `create-rate-limited` 擋，塔台建立分頁間隔 ≥ 1 s 是 `HELPER_TOWER_CREATE_INTERVAL_MS` 的設計）→ 改成兩個 job | 17.1 s |
| t1074 第 2 次 | PASS（R1–R5 全 PASS） | 1.2 m |
| t1074 第 3 次 | PASS（R1–R5 全 PASS） | 1.2 m |
| `t0578-recovery-no-direct-shell` | 2 passed | 1.1 m |
| `t0738-recovery-keeps-env` | 1 passed | 2.8 s（recovery 約 0.1 s 完成，日誌時間線完整，非跳過） |
| `t0861-holder-reattach` | 1 passed（`BAT_E2E_EXECUTABLE` = worktree 的 `release\win-unpacked\BetterAgentTerminal.exe`，`npm run build:dir` 打包；沒有跑 NSIS 安裝程式、holder 放 temp 目錄） | 10.8 s |

**變更檔案**（commit `1634cadd` on `ct/T1074`）

- `e2e/t1074-reattach-worker-fields.spec.ts`（新增）
- `e2e/fixtures/electron-isolation.ts`：`launchIsolated` 新增選用 `opts.remotePort`（重開時沿用同一個 port，模擬安裝版；不給時照舊 `freePort()`，並拒絕 9876 / 9877 與非法值）。既有 fixture 行為不變（t0578 / t0738 / t0861 皆用此 fixture 且通過）。
- 未改 `src/`、`electron/`、`scripts/`、`build/`。

**觀察事項（不是本單 BUG 的 FAIL，交塔台判斷是否開單）**

- R4 與實機日誌中，塔台**仍在執行且已還原宣告**時，重建的 Worker 分頁決定仍是 `restricted (tower-gone)`。推測原因：`decideRebuiltPanelWorkerRole`（`electron/panel-worker-role.ts:53`）以 `listDeclaredTowers(workspaceId)` 找同工作區的已宣告塔台，而接回的塔台 PTY 在 renderer 重送它的 `pty:create` 之前沒有工作區資訊（推測，未驗證）。本次 `created=false` 不套用、沒有影響；只有「Worker PTY 已不在、塔台 PTY 接回但其分頁尚未重建」時，Worker 會被建成 restricted 而不是重新綁定塔台。依本單規則不修。

### 互動紀錄

- [07:22] 開工，CT_MODE=yolo、CT_INTERACTIVE=0；落點檢查 PASS；未向塔台提問。
- 第 1 次執行因測試寫法（塔台建立分頁間隔）失敗，屬測試問題、非產品問題，修正後重跑。
- [07:34] 驗證完成、提交 spec，開始回報。

### Renew 歷程

（無）

### 遭遇問題

- `npm ci` 結尾列出 `electron-winstaller` 的 install script 未放行，屬 CLAUDE.md 記載的預期。
- worktree 的 `release/`（`npm run build:dir` 產物）與 `dist-electron/` 未進版控（`.gitignore`），`git status` 乾淨。

### 隔離分支證據（僅 `isolation: worktree` 工單，v5.3.0+）

- **branch**：`ct/T1074`
- **base_sha**：`50bb18c24d2ff8d41ba2a387f4f3516baafe14b1`
- **validated_sha**：`1634cadd9037dbc2d9a2dac3b0663d4d38539030`（驗證在提交前的工作樹上跑，內容與此 commit 相同；第 2、3 次 t1074 與三個既有 spec 都在最終內容上執行）
- **head_sha**：`1634cadd9037dbc2d9a2dac3b0663d4d38539030`
- `git -C "$CT_WORKTREE" status --porcelain`：空

### 回報時間

2026-12-09T07:34:05+08:00
