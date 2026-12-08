---
schema_version: 1
schema_kind: workorder
id: T1080
title: "查修 BUG-268：Linux 驗收 t0806 在 reload 後被 Recovery 提示 hold（spec 跟上 T1006 或修回歸）"
type: bugfix
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-09T07:55:05+08:00"
depends_on: []
related:
  - "BUG-268（T1076〈遭遇問題〉1，linux-acceptance run `48186184181`）；T1006 / BUG-244（reload 從 `did-start-loading` 起 hold，re-probe 沒有 PTY 才放行）；T0806 / BUG-205（fd 繼承驗收 F1–F6）"
  - "CLAUDE.md「Recovery 提示期間的 `pty:create`」節〈View→Reload 後的「重新開始」〉；docs `docs/agent-guide/recovery-create-hold.md`、`docs/agent-guide/terminal-server-recovery.md`、`docs/agent-guide/linux-ci-acceptance.md`"
  - "reload 後回答 Recovery「保留」的寫法可參考 `e2e/t0993-open-agy-as-tower.spec.ts`、`e2e/t1075-acceptance-ui.spec.ts`"
affects_files:
  - e2e/linux/t0806-pty-fd-inheritance.spec.ts
  - e2e/linux/
  - docs/agent-guide/linux-ci-acceptance.md
  - _ct-workorders/T1080-fix-bug268-t0806-reload-recovery-hold.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 先判斷是「spec 沒跟上 T1006 的設計」還是「reload 後出現 Recovery 提示是回歸」：對照 T1006 的設計（reload 時有存活 PTY → hold 並提示，設計如此）與 t0806 的步驟。是設計如此 → 只改 spec（reload 後回答「保留」，或改用不需 reload 的方式讓分頁 B 出現），🔴 不改 t0806 F1–F6 的驗證內容。若判斷是產品回歸 → 不修產品，回報 `PARTIAL` 附證據，由塔台另開單。"
  - "🔴 不 push、不觸發 GitHub workflow（新 spec 要在 `linux-acceptance.yml` 跑需要推送，推送由塔台另問使用者）。本機能做的驗證：TypeScript 檢查 spec（若專案有涵蓋 e2e 的檢查方式）、在 Windows 上確認同一段 reload＋「保留」寫法在其他 spec 可行；不得動使用者的 WSL。回報區寫明：要在 CI 驗證需要哪個 workflow、哪些參數、是否支援指定 ref。"
  - "🔴 不改產品程式；不碰使用者正在用的 BAT。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1080 — 查修 BUG-268：t0806 的 reload 被 Recovery hold

## 背景

T1076 觸發 `linux-acceptance.yml`（`0.8.2-pre.9`）：t0806 在 ubuntu-22.04 / 24.04 × 2 次全部失敗，`timed out waiting for shell of e2e-t0806-b`，日誌 `[BUG-146] pty:create id=e2e-t0806-b held until the Recovery prompt is answered`。spec 以 `win.reload()` 讓分頁 B 出現；T1006（2026-11-29）起 reload 時有存活 PTY 會 hold 並等 Recovery 提示。t0806 最後一次 PASS 是 2026-11-27（T1006 之前）。細節見 BUG-268。

## 任務

1. 判斷 spec 過時或產品回歸（見 memory_overrides 第 1 點），寫明證據。
2. spec 過時 → 修 spec（reload 後回答「保留」或改不需 reload 的作法），F1–F6 驗證內容不變；順便檢查 `e2e/linux/` 其他 spec 是否也以 reload 開分頁、有同樣問題（列出，必要時一起修）。
3. 回報 CI 驗證方式（workflow、參數、能否指定 ref / 分支）。
4. commit 到 `ct/T1080`。

## 驗收

- 回報區有判斷與證據；修改只在 `e2e/linux/`（與必要的 docs）；F1–F6 斷言不變。
- 列出 CI 驗證需要的步驟，供塔台問使用者是否推送。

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
