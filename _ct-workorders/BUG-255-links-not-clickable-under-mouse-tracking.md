---
schema_version: 1
schema_kind: bug
id: BUG-255
title: "終端分頁在程式開了滑鼠追蹤（agy / claude 全螢幕等 alt screen）時，畫面上的 `https://…` 連結點不開（一般點擊、Shift / Alt＋點擊都沒反應）"
status: CLOSED
severity: low
reproducibility: "T1028 隔離實例實測：agy 1.5.20 全螢幕（`any`＋SGR）畫面上的純文字網址，3 種點擊都沒有呼叫 `shell.openExternal`；一般 buffer 的連結正常"
created_at: "2026-11-30T12:47:12+08:00"
updated_at: "2026-11-30T17:14:21+08:00"
closed_at: "2026-11-30T17:14:21+08:00"
closed_reason: "交付版 v0.8.2-pre.2 聯合測試 T1035 R-7 PASS：agy 全螢幕 Shift＋點擊開網址（D661）"
fixed_commit: "9150371d (ct/T1030)"
impact:
  - terminal-links
  - antigravity-cli
links:
  discovered_in: "T1028 回報區〈結果表〉第 3 項、〈發現的問題〉BAT 端 1"
  related: [T0713, T0571, T0568, T1028]
---
# BUG-255 — 滑鼠追蹤中終端連結點不開

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（網址可 Shift＋拖曳選取後複製） |
| 可重現 | T1028 實測（agy 全螢幕）；claude 全螢幕推論相同，未實測 |
| **狀態** | 🚫 CLOSED（交付版 v0.8.2-pre.2 聯合測試 T1035 R-7 PASS：agy 全螢幕 Shift＋點擊開網址（D661）） |
| 回報者 | T1028 Worker（2026-11-30） |

## 現象

- 程式開了滑鼠追蹤（agy 全螢幕 `?1000h ?1002h ?1003h ?1006h`）時，畫面上的純文字網址（agy 沒有用 OSC 8）：一般點擊、Shift＋點擊、Alt＋點擊都不開，游標也不變成手指。一般 buffer 的連結（T0713、WebLinksAddon）正常。
- 可能原因（未驗證）：xterm 在 `areMouseEventsActive` 時把 mousedown 當成滑鼠回報送給程式，WebLinksAddon 的 hover / 啟動沒有發生。
- 可能修法：仿 T0571（追蹤中 Shift＋拖曳選取），Shift＋點擊時讓 xterm 處理連結。🔴 不得改寫送進 PTY 的滑鼠回報（T0568）。

## 處置

- 第一百四十四 session 開單（D648），處理方式等 U-121。
- T1030（2026-11-30）：原因查證——xterm 5.5 的 Linkifier 在追蹤中照樣收到滑鼠事件（不重畫的程式下連結本來就能點）；問題是程式重畫時該列短暫空白，Linkifier 丟掉目前的連結、滑鼠不換格就不再查，所以 agy 全螢幕的連結留不住（沒有追蹤、會清列重畫的程式也一樣，不在本單範圍）。修法：追蹤中 Shift＋點擊放開時直接向 xterm 的 link provider 查該格連結、呼叫它自己的 `activate`（沿用 T0713 開啟路徑與 scheme 規則，同一事件只開一次），只觀察事件、不改送進 PTY 的回報。唯一實作 `src/lib/terminal-tracking-links.ts`。狀態 → FIXED（`9150371d`），細節見 T1030 回報區。
- 驗收方式：在 agy（或 claude）全螢幕畫面出現網址時，按住 Shift 滑過 → 游標變手指；Shift＋點擊 → 開啟；不按 Shift 的點擊照舊交給程式。

## 驗證紀錄（T1035 聯合驗收 R-7，2026-11-30）

- 交付版 `v0.8.2-pre.2`（win.zip，隔離實例 `e2e-651-s6`）、真 agy 1.5.20 全螢幕（`altScreenMode: always`、追蹤 `any`、SGR），回覆最後一行 `https://example.com/bat-r7-check`；主行程 `shell.openExternal` 先 stub。
- Shift＋點擊網址（`webContents.sendInputEvent`，modifiers `shift`）→ `[terminal-links] shift-click under mouse tracking scheme=https: length=32` → stub 收到 1 次。PASS。
- 觀察：一般點擊（無修飾鍵）也開了網址（agy 沒有重畫時 xterm Linkifier 原有的行為，T1030 已說明）；「Shift 滑過游標變手指」未驗。
- 證據：`%LOCALAPPDATA%/ct651-accept/results-651/R-7.md`、`R-7/`（`click-results.txt`、`bat-log.txt`、`url-position.json`）。狀態由塔台決定。

- 2026-11-30 17:12：交付版 v0.8.2-pre.2 聯合測試 T1035 R-7 PASS：agy 全螢幕 Shift＋點擊開網址（D661） → CLOSED。