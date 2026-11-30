---
schema_version: 1
schema_kind: bug
id: BUG-255
title: "終端分頁在程式開了滑鼠追蹤（agy / claude 全螢幕等 alt screen）時，畫面上的 `https://…` 連結點不開（一般點擊、Shift / Alt＋點擊都沒反應）"
status: FIXING
severity: low
reproducibility: "T1028 隔離實例實測：agy 1.5.20 全螢幕（`any`＋SGR）畫面上的純文字網址，3 種點擊都沒有呼叫 `shell.openExternal`；一般 buffer 的連結正常"
created_at: "2026-11-30T12:47:12+08:00"
updated_at: "2026-11-30T12:49:16+08:00"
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
| **狀態** | 🔧 FIXING（T1030：滑鼠追蹤中 Shift＋點擊開連結，U-121：B，D649） |
| 回報者 | T1028 Worker（2026-11-30） |

## 現象

- 程式開了滑鼠追蹤（agy 全螢幕 `?1000h ?1002h ?1003h ?1006h`）時，畫面上的純文字網址（agy 沒有用 OSC 8）：一般點擊、Shift＋點擊、Alt＋點擊都不開，游標也不變成手指。一般 buffer 的連結（T0713、WebLinksAddon）正常。
- 可能原因（未驗證）：xterm 在 `areMouseEventsActive` 時把 mousedown 當成滑鼠回報送給程式，WebLinksAddon 的 hover / 啟動沒有發生。
- 可能修法：仿 T0571（追蹤中 Shift＋拖曳選取），Shift＋點擊時讓 xterm 處理連結。🔴 不得改寫送進 PTY 的滑鼠回報（T0568）。

## 處置

- 第一百四十四 session 開單（D648），處理方式等 U-121。
