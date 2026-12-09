---
schema_version: 1
schema_kind: workorder
id: T1079
title: "查修 BUG-267：Claude 面板併入同一回合的訊息只有 `queued` / `started`、沒有 `completed`（內嵌 CLI 2.1.331）"
type: bugfix
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-09T07:55:05+08:00"
started_at: "2026-12-09T07:56:44+08:00"
updated_at: "2026-12-09T07:56:44+08:00"
depends_on: []
related:
  - "BUG-267（T1076〈遭遇問題〉2）；T0815（主回合中送出排進同一個 query，D259）、T0819；T0891（內嵌 CLI 升到 2.1.331）"
  - "CLAUDE.md「Sub-agent / Active Tasks Tracking」節〈主回合中送出排進同一個 query〉；docs `docs/agent-guide/claude-agent-sdk-cli.md`「Claude 面板：主回合中送出排進同一個 query」"
  - "重現：`e2e/v072-pre6-claude-panel.spec.ts` ⑥b（約第 603 行）；單元測試 `electron/__tests__/claude-send-during-turn.test.ts`"
affects_files:
  - electron/claude-agent-manager.ts
  - electron/__tests__/claude-send-during-turn.test.ts
  - e2e/v072-pre6-claude-panel.spec.ts
  - docs/agent-guide/claude-agent-sdk-cli.md
  - _ct-workorders/T1079-fix-bug267-folded-message-lifecycle.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 先查清楚再改：CLI 2.1.331 對併入同一回合的訊息到底送哪些 `command_lifecycle`（有沒有 `completed`、是否在 `result` 之後才送），以及 `pendingSends` 在這種情況會不會殘留（下一則訊息、取消、Esc、resume 是否受影響）。回報區寫明證據。"
  - "🔴 依結論處理：產品真有殘留或錯誤 → 修 `electron/claude-agent-manager.ts`（`onCommandLifecycle` / `pendingSends` 的清除條件）並加單元測試；只是 spec 期望過時 → 只改 ⑥b 的斷言（改驗使用者可見行為與實際回執），寫明理由。🔴 T0815 的不變式不變：不 abort、不另開 query、同一則不送兩次（uuid 去重）、Esc 先取消待送再 interrupt。"
  - "🔴 只用 fake API 與隔離實例；不用真的 API 金鑰、不碰使用者正在用的 BAT。改 `electron/**` → `npm run typecheck:electron` = 0；`npm run test:unit` 全過。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1079 — 查修 BUG-267：併入訊息的 lifecycle 回執

## 背景

T1076 跑 `e2e/v072-pre6-claude-panel.spec.ts` ⑥b（權限卡等待時送出 → 按「是」→ 訊息併入同一回合）：使用者可見行為全部正確，但斷言該訊息的 `command_lifecycle` 含 `completed` 失敗（實際 `["queued","started"]`，2 / 2）。上次全綠是 CLI 2.1.316（T0815 / T0819）；T0891 升 2.1.331 後沒再跑。細節見 BUG-267。

## 任務

1. 以 fake API e2e（必要時加診斷）確認 2.1.331 對併入訊息的實際回執序列與時序；確認 `pendingSends` 是否殘留、是否影響後續送出 / 取消 / Esc。
2. 依結論修產品或改 spec（見 memory_overrides 第 2 點）。
3. 跑 `v072-pre6-claude-panel.spec.ts` 全部案例 2 次、`claude-send-during-turn.test.ts`，記結果。
4. 必要時更新 docs 對應段落；commit 到 `ct/T1079`。

## 驗收

- 回報區有：回執序列證據、`pendingSends` 是否殘留的結論、採取的處理與理由。
- ⑥b 通過，其他案例不回歸（2 次）；typecheck 0；`test:unit` 全過（記數量）。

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
