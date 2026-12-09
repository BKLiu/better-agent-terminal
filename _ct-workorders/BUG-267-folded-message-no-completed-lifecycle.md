---
schema_version: 1
schema_kind: bug
id: BUG-267
title: "Claude 面板：權限卡等待時送出、併入同一回合的訊息，內嵌 CLI 2.1.331 只回 `queued` / `started`、沒有 `completed`（e2e ⑥b 斷言失敗）"
status: CLOSED
severity: low
reproducibility: "T1076：`e2e/v072-pre6-claude-panel.spec.ts` ⑥b 原始碼建置連跑 2 次都失敗（同一行，第 603 行）；使用者可見行為全部正確"
created_at: "2026-12-09T07:52:46+08:00"
updated_at: "2026-12-09T09:40:05+08:00"
closed_at: "2026-12-09T09:40:05+08:00"
closed_reason: "spec 修正 T1079 `6a72ff28`（經 T1082 併入 `main`）隨 `v0.8.2` 發佈；合併結果上 v072-pre6 ⑥b lifecycle `queued` / `started` / `completed` 通過，產品不變（D793）"
impact:
  - claude-panel
  - tests
links:
  discovered_in: "T1076〈遭遇問題〉2（PLAN-058 T0819 清單 4）"
  related: [T1076, T0815, T0819, T0891, PLAN-058]
---
# BUG-267 — 併入同一回合的訊息沒有 `completed` 回執

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（畫面行為正確；可能只是 spec 期望過時） |
| 可重現 | T1076 原始碼建置 2 / 2 |
| **狀態** | 🚫 CLOSED（spec 修正 T1079 `6a72ff28`（經 T1082 併入 `main`）隨 `v0.8.2` 發佈；合併結果上 v072-pre6 ⑥b lifecycle `queued` / `started` / `completed` 通過，產品不變（D793）） |
| 回報者 | T1076 Worker（自動驗收） |

## 現象

- 步驟：Claude 面板主回合進行中送出一則訊息 → 權限卡出現（提示改成「請先回答上方問題，回答後送出」）→ 按「是」→ 訊息併入同一回合。
- 使用者可見行為都正確：卡片保留、mkdir 執行、沒有另外的請求、提示消失、回合結束、沒有「已中斷」。
- spec 斷言該訊息的 `command_lifecycle` 含 `completed`，實際只有 `["queued","started"]`。

## 推測（T1076，未驗證）

- 上次這份 spec 全綠是 T0815 / T0819（CLI 2.1.316）；T0891 把內嵌 CLI 升到 2.1.331 之後沒跑過。可能 2.1.331 對併入的訊息不再送 `completed`，或在 `result` 之後才送、spec 讀日誌時還沒到。
- 產品端 `onCommandLifecycle` 只在 `completed` / `cancelled` 時從 `pendingSends` 刪除；畫面的待送數只算 `sending` / `queued`，所以不受影響，該項在下一個 `result` 時視為已回答（T0815 設計）。要查的是 `pendingSends` 會不會殘留項目。

## 處置

- 2026-12-09 開單（OPEN，待查；D779）。
- 2026-12-09 07:56 U-163：A → FIXING（T1079，D780）。
- 2026-12-09 08:09 → FIXED（T1079 `6a72ff28`：spec 讀取競態（CLI 2.1.331 有送 `completed`、在 `result` 前，⑥b 讀日誌太早）；只改 ⑥b 等 `completed` 再斷言，產品不變、`pendingSends` 不殘留（單元測試 30 / 30）；待合併）。

- 2026-12-09 09:40 隨 `v0.8.2` 正式版發佈 → CLOSED（D793）。
