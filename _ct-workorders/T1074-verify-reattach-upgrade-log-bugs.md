---
schema_version: 1
schema_kind: workorder
id: T1074
title: "自動驗收 A：接回／升級／日誌類 FIXED BUG（BUG-259 / 263 / 260 / 261 / 262）"
type: verification
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-09T07:20:09+08:00"
started_at: "2026-12-09T07:22:03+08:00"
updated_at: "2026-12-09T07:22:03+08:00"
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

### 產出摘要

### 互動紀錄

### Renew 歷程

### 遭遇問題

### 隔離分支證據（僅 `isolation: worktree` 工單，v5.3.0+）

### 回報時間
