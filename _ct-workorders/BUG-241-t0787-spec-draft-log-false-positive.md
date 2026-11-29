---
schema_version: 1
schema_kind: bug
id: BUG-241
title: "e2e `t0787-notify-into-blocked-tower.spec.ts` ⑤ 失敗：斷言「這段期間沒有任何 `[notify-hold]` 行」，抓到測試自己打字造成的 T0964 診斷日誌 `[notify-hold] draft set … cause=printable`"
status: FIXING
severity: low
reproducibility: "T0993 Worker 實測（隔離實例，fake API）：主測試 1 failed；原因在測試自己往塔台打 `[[T0727:…]] go` 後檢查日誌，T0964 起多了草稿診斷日誌"
created_at: "2026-11-29T17:07:58+08:00"
updated_at: "2026-11-29T17:07:58+08:00"
impact:
  - e2e
links:
  discovered_in: "T0993（PLAN-071 P4 回報區〈驗證〉、〈後續建議〉2）"
  related: [T0993, T0787, T0964, T0716]
---
# BUG-241 — e2e t0787 ⑤ 斷言被 T0964 的草稿日誌誤中

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只影響 e2e spec，不影響產品；不在發版 Test gate 內） |
| 可重現 | T0993 實測必定重現 |
| **狀態** | 🔧 FIXING（T0997，D565） |
| 回報者 | T0993 Worker（2026-11-29） |
| 影響版本 | T0964 起（BUG-235 修正加了 `draft set` 診斷日誌） |

## 現象（預期 vs 實際）

- 預期：⑤（`--ask --no-pty-write`）期間通知保護沒有保留任何東西 → 斷言通過。
- 實際：測試在 `mark.debug` 之後往塔台打 32 字元，T0964 的 `[notify-hold] draft set … cause=printable bytes=32` 被「沒有任何 `[notify-hold]` 行」的斷言抓到。

## 處置

- 修 spec 的過濾：只檢查 `held` / `sent` 等保留類事件，或排除 `draft set` 診斷行。不改產品程式。與 PLAN-071 批次同版。
