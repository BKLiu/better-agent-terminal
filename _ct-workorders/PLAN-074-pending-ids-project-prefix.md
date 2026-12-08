---
schema_version: 1
schema_kind: plan
id: PLAN-074
title: "待辦分頁支援帶專案前綴的待決題號與決策編號（例 XX-U48、XX-A3、XX-D978），等 CT 契約定案再做"
status: DONE
priority: low
created_at: "2026-12-08T12:57:57+08:00"
updated_at: "2026-12-08T18:04:22+08:00"
links:
  source: "GitHub issue #32（外部回報）；U-157：A（D761）"
  related: [PLAN-068, PLAN-069, PLAN-070, T0908, T0922, T0938]
---

# PLAN-074 — 待決題號與決策編號的專案前綴

## 元資料

- **標題**：待辦分頁支援帶專案前綴的待決題號與決策編號
- **狀態**：DONE（T1073 隨 `v0.8.2-pre.9` 發佈；CT 聯合驗收 T0647 PASS；CT 6.8.0 正式版發佈，#32 已關，D775）
- **優先級**：🟢 Low
- **類型**：功能想法（BAT ↔ CT 契約 v2 延伸）
- **建立時間**：2026-12-08 12:57 (UTC+8)

## 動機

GitHub #32：工單已能帶 `project-prefix`（例 `XX-T0508`），但 `_tower-state.md` 的 `awaiting_user` / `user_actions` 題號固定是 `U-n` / `A-n`、決策編號是 `D###`。同時開多個專案塔台時，待辦分頁與對話裡只看到 `U-48`，分不出是哪個專案的題。希望：題號帶前綴（`XX-U48`、`XX-A3`，沒設 prefix 的專案維持 `U-48`）、決策編號可帶前綴、回答格式支援 `XX-U48：A`；舊格式要繼續能讀，既有檔案不追改。

## 依賴

- 🔴 先由 CT 訂契約（題號格式、`menu_open.ids`、`next_ids`、回答格式、新舊混用規則、`check-frontmatter.py`）。已轉給 CT 塔台（`_handover-2026-12-08-github-issues-31-32.md`，D761）。BAT 不單方決定格式。

## CT 定案的格式（CT D1125～D1133，CT 6.8.0 MINOR，`bat_contract` 仍是 2）

正式紀錄：BMad-Guide `_ct-workorders/_reply-2026-12-08-bat-issue32-id-prefix.md`、研究 `research/T0643-pending-ids-project-prefix.md` § 3、§ 9。

1. `id` 欄位**不帶前綴**（避免舊 BAT 因 `^U-\d+$` 不符而丟題）；改為 `_tower-state.md` 頂層新欄位 `id_prefix`（`^[A-Z]{2,4}$`、選填，取自 `project-prefix`；不合法當作沒有前綴，不略過任何一筆）。
2. `inbox_features` 新值 `prefix`；BAT 只在有 `prefix` 時讀 `id_prefix`。
3. 不變：`awaiting_user[].id`、`user_actions[].id`、`menu_open.ids`、工單 `waiting_user`、`next_ids.*`、`_decision-log.md` → `parseTowerInboxLists` / `parseMenuOpen` / `checkInboxAnswer` / `menuEscDecision` / 決策頁不用改。
4. 顯示 `<id_prefix>-<id>`（例 `XX-U-48`、`XX-A-3`）；位置：待決 / 待執行列，可選 `⏸N`、工單 ⏸ 提示、總覽 `next_ids`。
5. 回答：BAT 照舊送短形 `U-48：A`（CT 6.8.0 另外接受使用者手打的長形）。
6. 決策編號儲存不變；`XX-D978` 只是跨專案引用寫法。
7. 相容：舊 BAT 讀新狀態檔照舊（顯示短形）；新 BAT 讀舊檔不變。

## BAT 端工作（等 CT 6.8.0-pre.1 正式條文與範例狀態檔再派工）

- 解析：`parseTowerStateInbox`（`ct-tower-overview.ts`）讀頂層 `id_prefix`、`parseInboxFeatures` 認得 `prefix`；只有兩者都成立且格式合法才用。
- 顯示：待決 / 待執行列（`InboxLists.tsx`）以 `<id_prefix>-<id>` 顯示；可選 `⏸N`（`InboxAwaitingBadge.tsx`）、總覽 `next_ids`。
- 不改：回答文字、`checkInboxAnswer`、選單交接、決策頁、已送出紀錄 key（仍以 id）。
- 工作量估計 S，一張實作單（worktree）。

## 拆單

- T1073：解析 `id_prefix` 與顯示（worktree 隔離，D769）。

## 進度紀錄

| 日期 | 事件 |
|---|---|
| 2026-12-08 | 開 PLAN（IDEA，low；GitHub #32，U-157：A，D761）；HANDOVER 給 CT 先訂契約 |
| 2026-12-08 | CT 決定先研究（CT D1123，CT T0643），格式與相容規則定案前不動工 |
| 2026-12-08 | CT 核定格式（CT D1125～D1133，6.8.0）：`id` 不變、頂層 `id_prefix`＋`inbox_features` `prefix`、顯示 `XX-U-48`、回答照舊短形；BAT 工作量 S；→ PLANNED，等 6.8.0-pre.1 再派工 |
| 2026-12-08 | CT 確認 BAT 解析條件與顯示範圍一致（CT D1134）；`id_prefix` 在頂層列入 6.8.0-pre.1 驗收項 |
| 2026-12-08 | CT 6.8.0-pre.1 已出（CT commit acb6d9a，正式條文＋兩份範例狀態檔）→ IN_PROGRESS，派 T1073（D769）；BAT 有支援版號或測試版時通知 CT 開聯合驗收單 |
| 2026-12-08 | T1073 實作完成（DONE）：`ct/T1073` `fbe857e3`（待辦分頁 / 總覽在 `prefix` 旗標＋合法 `id_prefix` 時顯示 `XX-U-48` / `XX-A-3`，送出仍短形；unit 10963、build、兩個 typecheck、t0913 e2e 通過），待塔台合併與發版 |
| 2026-12-08 | T1073 合併回 `main` `e2824abc`（U-162：A，D771）；待發版後通知 CT 開聯合驗收（設前綴／不設前綴 × 新舊 BAT，外加 Codex 塔台文字範本）、GitHub #32 補版號 |
| 2026-12-08 | 隨 `v0.8.2-pre.9` 發佈（D772）；#32 補版號（保持 open）、通知 CT 開聯合驗收；CT 開 T0647（D773） |
| 2026-12-08 | CT 聯合驗收 T0647 全部 PASS（CT D1145，D774）：CT 6.8.0-pre.1 測試塔台 R1～R7＋Codex 一次；BAT tag `v0.8.2-pre.9` / `v0.8.2-pre.8` 各 15/15（新版長形、送出短形；舊版全短形；壞樣本兩版都短形、不報錯）；T0643 § 5.3 版本組合矩陣 5 列 PASS。剩：CT 6.8.0 正式版發佈後關 #32、本 PLAN 結案 |
| 2026-12-08 | CT 6.8.0 正式版發佈（`ct-v6.8.0`，條文同 pre.1，正式寫明需 BAT `>= 0.8.2-pre.9`）；GitHub #32 留言並關閉；README / docs 拿掉「預覽版」字樣 → **DONE**（D775） |
