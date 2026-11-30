---
schema_version: 1
schema_kind: bug
id: BUG-250
title: "待辦分頁回答 U-116 後塔台的 AskUserQuestion 選單沒被關掉，回答變成 claude 的排隊訊息、卡住（代按 Esc 沒發生）"
status: FIXING
severity: medium
reproducibility: "使用者實機 1 次（安裝版 `0.8.1-pre.9`，claude-cli 塔台、契約 2、CT 6.5.0，2026-11-30 09:06）"
created_at: "2026-11-30T09:09:27+08:00"
updated_at: "2026-11-30T09:31:39+08:00"
fixed_in: "ct/T1021 4eb07f86"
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
| **狀態** | 🔧 FIXING（claude 塔台：T1021 `4eb07f86` 已修、待合併；agy 塔台同樣問題 → T1022，D626） |
| 回報者 | 使用者（2026-11-30） |
| 影響版本 | `0.8.1-pre.9`（T0965 / T0968 / T0971 之後；不是回歸：這個空窗從未處理） |

## 現象

- 塔台（claude-cli，`Claude CLI · Tower`，terminal `f32bfa46…`）寫 `_tower-state.md`：`awaiting_user` U-116 ＋ `menu_open { ids: [U-116], opened_at: 2026-11-30T09:06:36+08:00 }`，之後跑一個驗證指令，再開 AskUserQuestion 選單（約 09:06:40 之後；塔台下一個 commit 09:07:48）。
- 使用者在待辦分頁選 A 送出（「✓ 已送出：U-116：A（09:06）」；畫面上有「塔台正以選單詢問此題：在這裡回答會先關掉選單」提示；之後也按過「重新送出」）。
- 實際：選單沒被關掉（沒有代按 Esc）；`U-116：A` 出現在 claude 的排隊訊息（截圖選單上方灰底 `❯ U-116：A`），使用者只好在選單裡自己選 A。選單答完後，塔台才在同一回合收到排隊的 `U-116：A`。
- 預期（T0965 / T0968）：回答保留在「待送」，選單開著且 `menu_open` 對得上時 BAT 代按 Esc，PTY 有回應後才送文字。

## 待查

- 第一次送出是在選單開啟前（塔台 working，沒有 prompt / 草稿 → 直接寫入，claude 排隊）還是開啟後？「重新送出」那次走了哪條路（`held`、去重、Esc 判斷結果）？
- 時間比對：`opened_at` 09:06:36 早於選單紀錄（hook）幾秒，應在 `NOTIFY_HOLD_MENU_OPENED_*` 容差內。

## 原因（T1021 查證，詳見 T1021 回報區〈時間線〉〈原因〉）

- 回答 09:06:55.381 `sent`（`reason=none`），比 `ask-user-question` hook（09:06:55.947，選單紀錄開始）早 566 ms；CT 09:06:36 寫 `menu_open` 後又跑兩個 tool batch，19 s 後才開選單。claude 回合中收到「文字＋Enter」→ 排隊訊息（`user-prompt-submit` `unchanged` 09:06:55.745）。
- BAT 的 T0965 / T0968 / T0971 都以選單紀錄為前提，`menu` 資訊只決定 Esc；「`menu_open` 已寫、選單還沒開」的空窗沒有規則（判斷與文件一致，不是實作錯誤）。
- 「重新送出」：日誌中沒有第二次 `tower-inbox:answer`（main 與 renderer 都沒有），那次點擊沒有進入送出路徑。
- 提示行：選單開出來之後才顯示，描述「現在送出」的行為，與 `considerMenuEsc` 一致。

## 處置

- 第一百四十四 session 開單 → T1021（D620）。
- T1021 Q-1 塔台答覆 A（BAT 通道，D621）：BAT 新增「選單將開」保留（`menuPendingFor`，`electron/notify-hold.ts`）：回答的 `U-n` 在 `menu_open.ids`、`menuEscDecision` 以現在時間 = `esc`、尚無選單紀錄、塔台回合進行中 → 保留；選單開了走 T0968 Esc、回合結束 / `opened_at` 超過 5 分鐘 /「立即送出」照常送出。修正 commit `4eb07f86`（`ct/T1021`）。
- CT 端寫完 `menu_open` 又跑工具的寫法偏差由塔台轉 CT 塔台（不影響 BAT 修法）。
- 待：合併 `ct/T1021`、發版後實機驗證 → `CLOSED`。
- 2026-11-30 09:31：使用者回報 agy 塔台也有同樣問題，並問為何驗收過的功能會回歸 → 退回 FIXING，T1022（以 T1021 為基礎補 agy、查證是否回歸，D626）。
