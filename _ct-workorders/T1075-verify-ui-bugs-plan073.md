---
schema_version: 1
schema_kind: workorder
id: T1075
title: "自動驗收 B：BUG-265 換新等安靜、BUG-264 / PLAN-073 總覽改 CT 設定、BUG-248 agy plugin 安裝結果行"
type: verification
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-09T07:20:09+08:00"
started_at: "2026-12-09T07:22:04+08:00"
updated_at: "2026-12-09T07:22:04+08:00"
depends_on: []
related:
  - "使用者裁示（D776，2026-12-09）：安排自動驗收；無法自動驗收的舊項目結案；遇到問題再回報"
  - "BUG-265（T1072，`v0.8.2-pre.8`）；BUG-264（T1070）與 PLAN-073（T1069～T1071，`v0.8.2-pre.7`）；BUG-248（T1019 / T1036）"
  - "可沿用的 e2e：`e2e/t1066-tower-new-conversation.spec.ts`（含 T1072 的 N9）、`e2e/t1071-ct-config-edit.spec.ts`、`e2e/t0993-open-agy-as-tower.spec.ts`、`e2e/fixtures/electron-isolation.ts`；設計文件 `docs/agent-guide/tower-new-conversation.md`、`docs/agent-guide/ct-tower-overview.md`、`docs/agent-guide/antigravity-cli.md`"
affects_files:
  - e2e/t1075-acceptance-ui.spec.ts
  - e2e/t1066-tower-new-conversation.spec.ts
  - e2e/t1071-ct-config-edit.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1075-verify-ui-bugs-plan073.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增或相加式擴充測試（新 spec、既有 spec 加案例、`e2e/fixtures/` 相加）；既有案例與 fixture 行為不變。不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。"
  - "🔴 只用隔離實例與 fake API、temp home（`CLAUDE_CONFIG_DIR`、agy 設定目錄都指到 temp）。🔴 不碰使用者正在用的 BAT、使用者真的 `~/.claude` / CT global 設定 / agy 設定；不用真的 API 金鑰。"
  - "🔴 不 push、不觸發 GitHub workflow；不在使用者的 WSL 發行版或 SSH 主機安裝 / 改動任何東西。遠端寫入路徑改用本機 headless bat-server（與 WSL / SSH 同一個 proxied handler）驗；真 WSL / SSH 沒有可拋棄的環境 → SKIP 並註明「無法自動驗收」。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的案例寫原因、標 SKIP，不卡整單；任一案例 FAIL 仍寫 `DONE`，在回報區標 FAIL。"
---

# T1075 — 自動驗收 B：介面類 FIXED BUG 與 PLAN-073

## 背景

使用者裁示（D776）：能自動驗收的自動驗收，無法自動驗收的由塔台結案，有問題才回報。本單處理介面類的待驗項目；各項修正內容與原驗收條件見 BUG-265 / BUG-264 / BUG-248、PLAN-073 與對應工單回報區。T1074（接回 / 升級 / 日誌類）可能同時在另一個 worktree 跑隔離 e2e：本單任一案例失敗時，先單獨重跑一次再判 FAIL，回報區記重跑結果。

## 任務

worktree 內 `npm ci`、`npx vite build`，然後：

1. **BUG-265**（倒數最後幾秒切回分頁 / 縮放仍完成換新）：跑 `t1066` 的 N9（T1072 新增）連 2 次；再加一個案例 N10：倒數結束前塔台分頁持續有少量輸出、在 30 s 上限內停止 → 完成換新；持續輸出超過 30 s → `ended … output-active`，持有分頁的視窗顯示原因橫幅。全部 N1～N10 跑一次確認未回歸。
2. **BUG-264 / PLAN-073**：跑 `t1071-ct-config-edit.spec.ts`；補案例（新 spec 或擴充 t1071）：
   - C1：總覽改 project 值、改 global 值、「移除此層設定」各一次，檔案只改目標鍵、其他行逐位元不變，畫面重讀後生效值與來源正確。
   - C2（BUG-264）：隔離實例設 `CLAUDE_CONFIG_DIR=<temp>`，global 層讀寫的是 `<temp>` 下的 CT global 設定，不是 `<home>/.claude`。
   - C3：衝突（顯示後外部改檔）→ `CONFLICT`、重讀，不覆寫。
   - C4：遠端路徑：隔離 BAT 連本機 headless bat-server 的遠端工作區，總覽改 project / global 值寫在 server 端；server 沒有 handler（舊版模擬可略）→ 兩層停用。真 WSL / SSH → 有可拋棄環境才做，否則 SKIP。
3. **BUG-248**（待辦分頁 agy plugin「安裝」結果行不會無聲消失）：系統有 `agy` 時，以 temp agy 設定目錄開 agy 塔台分頁（`hooks: none (agy-plugin-missing)`），按待辦分頁「安裝」→ 結果行出現並保留，直到 ⏻ / PTY 結束 / ✕ 才清除；plugin 安裝在 temp 目錄。沒有 `agy` 或無法隔離 agy 設定目錄 → SKIP「無法自動驗收」。
4. commit 新增 / 擴充的 spec 到 `ct/T1075`。

## 驗收

- BUG-265 / BUG-264 / BUG-248 / PLAN-073 各有一行結論：`PASS`（附案例與次數）、`FAIL`（附證據）、`SKIP — 無法自動驗收`（附原因）；PLAN-073 另列哪些子項無法自動驗收。
- 不改產品程式；既有案例與 fixture 行為不變；沒有動到使用者的 BAT 與設定。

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
