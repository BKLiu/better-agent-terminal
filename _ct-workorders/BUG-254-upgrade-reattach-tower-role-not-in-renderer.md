---
schema_version: 1
schema_kind: bug
id: BUG-254
title: "安裝新版、自動重啟接回 PTY holder 後，主行程還原了塔台宣告，但畫面沒收到 → 待辦分頁顯示「沒有已宣告的塔台分頁」"
status: CLOSED
severity: medium
reproducibility: "使用者實機 1 次：安裝 `v0.8.2-pre.1`（從 `0.8.1-pre.9`）自動重啟後（2026-11-30 11:12）"
created_at: "2026-11-30T11:28:29+08:00"
updated_at: "2026-11-30T17:26:55+08:00"
closed_at: "2026-11-30T17:26:55+08:00"
closed_reason: "使用者實機從 v0.8.2-pre.1 升級到 v0.8.2-pre.2（NSIS＋PTY holder 自動接回）後，待辦分頁看得到塔台（A-36；CT 聯合測試 R-1 / CT A-5，D665）"
impact:
  - tower-role
  - inbox
  - pty-holder
links:
  discovered_in: "使用者截圖（第一百四十四 session，2026-11-30 11:2x）"
  related: [BUG-230, T0949, T0861, T0904, T0906, T1025]
---
# BUG-254 — 升級自動接回後，畫面不知道塔台宣告

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（待辦分頁回答的目標、塔台縮圖 / 標題、契約 2 相關畫面依畫面這邊的塔台清單；升級後要重新宣告才恢復） |
| 可重現 | 使用者實機 1 次 |
| **狀態** | 🚫 CLOSED（使用者實機從 v0.8.2-pre.1 升級到 v0.8.2-pre.2（NSIS＋PTY holder 自動接回）後，待辦分頁看得到塔台（A-36；CT 聯合測試 R-1 / CT A-5，D665）） |
| 回報者 | 使用者（2026-11-30） |
| 影響版本 | 待查（T0861 自動接回＋T0949 還原宣告之後） |

## 現象

- 塔台分頁 `f32bfa46…`（claude-cli）08:38 以 `--set-role tower --bat-contract 2 --mode on` 宣告。使用者安裝 `v0.8.2-pre.1`，安裝程式結束主行程、保留 PTY holder，新版自動重啟並接回（新日誌 `debug-20261130-111259.log`）。
- 11:26 `bat_whoami`：`role: tower`、`towerContract: 2`、`hooksStatus ok` → 主行程已還原宣告（T0949）。
- 畫面：右側待辦分頁的塔台欄顯示「沒有已宣告的塔台分頁（以 `_tower-state.md` 判定）」，「契約 v2 ✓」來自狀態檔；分頁標題仍是 `Claude CLI · Tower`（存檔的標題）。
- 預期：接回後畫面也收到塔台宣告（T0949：「視窗 `did-finish-load` 時重送目前的塔台」）。

## 待查

- 日誌有沒有 `[tower-role] window loaded: sent N Tower declaration(s)`、`restored` 等行，順序與 `did-finish-load`、holder 接回（`reconnectKeptTerminalServer`、`terminalServerReattachedAtStartup`）、`towerRolePersistence.settle` 的先後。
- 可能：升級接回路徑在 `did-finish-load` 之後才 settle（當時 `roleChanges()` 為空）；或重送時 renderer 的監聽還沒註冊。

## 處置

- 第一百四十四 session 開單 → T1025（D635）。塔台在派工後重新宣告一次，讓使用者能做 A-34 / A-35 驗收（日誌已保留現場）。

## 原因（T1025 查證）

- 日誌 `debug-20261130-111259.log`：holder 接回在視窗建立前就還原 4 個塔台（03:13:00.114–.117 UTC）；視窗 `did-finish-load` 重送確實送出（.304 `[tower-role] window loaded: sent 4`），但 React 的 `App useEffect fired` 在 .327，`terminal:role-changed` 監聽晚 23 ms 才註冊 → 那次重送沒人收（工單判定 ②；① 還原晚於 did-finish-load 不成立）。
- T0949 實機驗收只走 Recovery「保留」：那條路要等使用者回答提示後才還原，renderer 早已在聽；holder 自動接回沒有提示，`did-finish-load` 重送是唯一送達路徑，而它只有主行程端的測試。

## 修正（T1025）

- renderer 在工作區載入後（`profileReady`）呼叫本機 IPC `terminal:resend-tower-roles`，主行程把目前所有塔台的 `terminal:role-changed` 只送回該視窗，由既有監聽冪等套用。不是 helper channel、不 proxied；`--set-role` 契約、還原條件、hooks 狀態不變。
- commit：`ct/T1025` `572abc29`（修正）、`2eebb0bf`（BUG-095 guard：改字面值註冊）。
- 驗收：安裝含修正的版本、升級自動重啟接回後，待辦分頁看得到塔台；日誌有 `[tower-role] window ready: sent N Tower declaration(s)`。
- 2026-11-30 17:26：使用者實機從 v0.8.2-pre.1 升級到 v0.8.2-pre.2（NSIS＋PTY holder 自動接回）後，待辦分頁看得到塔台（A-36；CT 聯合測試 R-1 / CT A-5，D665） → CLOSED。
