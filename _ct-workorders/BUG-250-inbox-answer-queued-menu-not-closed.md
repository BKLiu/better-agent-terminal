---
schema_version: 1
schema_kind: bug
id: BUG-250
title: "待辦分頁回答 U-116 後塔台的 AskUserQuestion 選單沒被關掉，回答變成 claude 的排隊訊息、卡住（代按 Esc 沒發生）"
status: FIXING
severity: medium
reproducibility: "使用者實機 1 次（安裝版 `0.8.1-pre.9`，claude-cli 塔台、契約 2、CT 6.5.0，2026-11-30 09:06）"
created_at: "2026-11-30T09:09:27+08:00"
updated_at: "2026-11-30T09:09:27+08:00"
impact:
  - inbox
  - notify-hold
links:
  discovered_in: "使用者第一百四十四 session 回報（截圖）"
  related: [BUG-236, BUG-237, T0965, T0968, T0971, T0964, T1021]
---
# BUG-250 — 待辦分頁回答沒有關掉塔台選單，回答排隊卡住

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（待辦分頁回答是主要作答路徑；卡住時使用者要自己在選單作答） |
| 可重現 | 使用者實機 1 次 |
| **狀態** | 🔧 FIXING（T1021，先查證） |
| 回報者 | 使用者（2026-11-30） |
| 影響版本 | `0.8.1-pre.9`（T0965 / T0968 / T0971 之後；是否回歸待查） |

## 現象

- 塔台（claude-cli，`Claude CLI · Tower`，terminal `f32bfa46…`）寫 `_tower-state.md`：`awaiting_user` U-116 ＋ `menu_open { ids: [U-116], opened_at: 2026-11-30T09:06:36+08:00 }`，之後跑一個驗證指令，再開 AskUserQuestion 選單（約 09:06:40 之後；塔台下一個 commit 09:07:48）。
- 使用者在待辦分頁選 A 送出（「✓ 已送出：U-116：A（09:06）」；畫面上有「塔台正以選單詢問此題：在這裡回答會先關掉選單」提示；之後也按過「重新送出」）。
- 實際：選單沒被關掉（沒有代按 Esc）；`U-116：A` 出現在 claude 的排隊訊息（截圖選單上方灰底 `❯ U-116：A`），使用者只好在選單裡自己選 A。選單答完後，塔台才在同一回合收到排隊的 `U-116：A`。
- 預期（T0965 / T0968）：回答保留在「待送」，選單開著且 `menu_open` 對得上時 BAT 代按 Esc，PTY 有回應後才送文字。

## 待查

- 第一次送出是在選單開啟前（塔台 working，沒有 prompt / 草稿 → 直接寫入，claude 排隊）還是開啟後？「重新送出」那次走了哪條路（`held`、去重、Esc 判斷結果）？
- 時間比對：`opened_at` 09:06:36 早於選單紀錄（hook）幾秒，應在 `NOTIFY_HOLD_MENU_OPENED_*` 容差內。

## 處置

- 第一百四十四 session 開單 → T1021（D620）。
