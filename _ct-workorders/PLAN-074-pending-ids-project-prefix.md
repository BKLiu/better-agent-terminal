---
schema_version: 1
schema_kind: plan
id: PLAN-074
title: "待辦分頁支援帶專案前綴的待決題號與決策編號（例 XX-U48、XX-A3、XX-D978），等 CT 契約定案再做"
status: IDEA
priority: low
created_at: "2026-12-08T12:57:57+08:00"
updated_at: "2026-12-08T12:57:57+08:00"
links:
  source: "GitHub issue #32（外部回報）；U-157：A（D761）"
  related: [PLAN-068, PLAN-069, PLAN-070, T0908, T0922, T0938]
---

# PLAN-074 — 待決題號與決策編號的專案前綴

## 元資料

- **標題**：待辦分頁支援帶專案前綴的待決題號與決策編號
- **狀態**：IDEA（等 CT 契約）
- **優先級**：🟢 Low
- **類型**：功能想法（BAT ↔ CT 契約 v2 延伸）
- **建立時間**：2026-12-08 12:57 (UTC+8)

## 動機

GitHub #32：工單已能帶 `project-prefix`（例 `XX-T0508`），但 `_tower-state.md` 的 `awaiting_user` / `user_actions` 題號固定是 `U-n` / `A-n`、決策編號是 `D###`。同時開多個專案塔台時，待辦分頁與對話裡只看到 `U-48`，分不出是哪個專案的題。希望：題號帶前綴（`XX-U48`、`XX-A3`，沒設 prefix 的專案維持 `U-48`）、決策編號可帶前綴、回答格式支援 `XX-U48：A`；舊格式要繼續能讀，既有檔案不追改。

## 依賴

- 🔴 先由 CT 訂契約（題號格式、`menu_open.ids`、`next_ids`、回答格式、新舊混用規則、`check-frontmatter.py`）。已轉給 CT 塔台（`_handover-2026-12-08-github-issues-31-32.md`，D761）。BAT 不單方決定格式。

## BAT 端預計影響（契約定案後再研究）

- 待辦分頁解析：`src/lib/tower-inbox.ts`（`parseTowerInboxLists`、`parseMenuOpen`、回答格式）、`ct-tower-overview.ts`（`parseTowerStateInbox`）。
- 回答 IPC：`checkInboxAnswer`（`electron/notify-hold.ts`，目前只收 `^[UA]-\d+[：:]` 開頭）、批次放棄 / 多選的回答文字、選單交接（`menuEscDecision` 比對 `menu_open.ids`）。
- 畫面：`InboxLists.tsx`、`InboxAwaitingBadge.tsx`（`⏸N`）、已送出紀錄 key、參考檔案連結的 `D###` 辨識（`inbox-file-refs.ts`）。
- 決策頁與總覽：`D###` 的解析與連結。

## 拆單

- 未拆（等 CT 契約）。

## 進度紀錄

| 日期 | 事件 |
|---|---|
| 2026-12-08 | 開 PLAN（IDEA，low；GitHub #32，U-157：A，D761）；HANDOVER 給 CT 先訂契約 |
| 2026-12-08 | CT 決定先研究（CT D1123，CT T0643），格式與相容規則定案前不動工 |
