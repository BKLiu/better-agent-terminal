---
schema_version: 1
schema_kind: bug
id: BUG-253
title: "agy 分頁在視窗大小改變（最大化 / 還原 / resize）重繪後，畫面跑到 session 最上方；也沒有像 claude 那樣「移到最下面」的按鈕"
status: CLOSED
severity: medium
reproducibility: "外部測試者B 回報 1 次（2026-11-30 11:13）；T1024 以隔離實例穩定重現（真 agy 4 / 6、假 agy 6 / 6）"
created_at: "2026-11-30T11:15:06+08:00"
updated_at: "2026-11-30T17:14:21+08:00"
closed_at: "2026-11-30T17:14:21+08:00"
closed_reason: "交付版 v0.8.2-pre.2 聯合測試 T1035 R-5 PASS：真 agy 6 / 6 resize 停在底部、按鈕正常（D661）"
impact:
  - antigravity-cli
  - terminal-scroll
links:
  discovered_in: "外部測試者B 回報（使用者轉述）"
  related: [PLAN-071, T0986, T1013, BUG-247]
---
# BUG-253 — agy 分頁 resize 後跑到最上方

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（長對話時每次調整視窗都要捲回最下面；agy 是新支援的 agent） |
| 可重現 | 外部測試者B 回報 1 次；是否只有他的環境待確認 |
| **狀態** | 🚫 CLOSED（交付版 v0.8.2-pre.2 聯合測試 T1035 R-5 PASS：真 agy 6 / 6 resize 停在底部、按鈕正常（D661）） |
| 回報者 | 外部測試者B（經使用者轉述，2026-11-30 11:13） |
| 影響版本 | 待查（agy preset 自 `0.8.1-pre.7` 起） |

## 現象

- agy 分頁在視窗大小改變（放到最大、縮小、拖拉調整大小）重新渲染時，畫面跳到 session 最上方（捲動位置不在最新輸出）。
- agy 分頁沒有像 claude 那樣可以「移到最下面」的按鈕。（BAT 的「移到最下面」按鈕目前只在 Claude / Codex Agent **面板**；claude CLI 分頁的按鈕可能是 claude 自己 TUI 的功能——待查證他指的是哪一個。）
- 預期：resize 後維持在最新輸出（或回到 resize 前的位置）；離開最下方時有辦法一鍵回到最下面。

## 背景

- T1013 實錄：agy 1.5.20 在一般 buffer（`?1049l` 之後）以游標定位原地重畫主畫面，不是 alt screen；resize 時 xterm reflow 與 agy 的重畫（可能含 `CSI 2 J` / `CSI H` / `CSI 3 J`）都可能改變捲動位置。先前列為後續候選「agy 長對話捲動手感」。

## 原因（T1024 查證，2026-11-30）

- **可穩定重現，不是外部測試者B 環境特有**：隔離 BAT 實例、真 agy 1.5.20、一則 80 行的回答，6 種 resize（最大化、還原、拉窄、拉寬、變矮、變高）中 4 次停在 agy 標題列（`viewportY = 0`、`baseY = 65`）；假 agy 6 / 6。
- **agy 端**：每次 resize 都送 `CSI 2J`＋`CSI 3J`＋`CSI H`，然後從頂端**重印整段對話**（標題＋全部回答＋輸入框）。`CSI 3J` 也會刪掉 agy 啟動前的 shell 輸出。
- **BAT / xterm 端**：`CSI 3J` 讓 xterm 的 scroll 區縮成一屏，瀏覽器把 `.xterm-viewport` 的 scrollTop 夾成 0，這個 DOM `scroll` 事件是非同步的，常在 agy 已重印完才到；xterm 5.5 `Viewport._handleScroll` 把它當成使用者捲到第 0 列（`isUserScrolling = true`），之後的輸出就不再跟到底。另一條較輕的路：視窗變大、fit 之前（ResizeObserver 200 ms debounce）scrollTop 被夾小，所有 normal buffer 分頁（含 pwsh）會停在底部上方約 5 列。
- **不受影響**：claude CLI 2.1.332（全螢幕 alt screen）、codex 預設（alt screen）。codex `--no-alt-screen` 送同樣序列，推論同型。
- **「移到最下面」按鈕**：是 claude CLI 自己 TUI 的 `Jump to bottom (ctrl+End)`；BAT 的按鈕只在 Claude / Codex Agent 面板，終端分頁目前沒有任何回到底部的入口；agy 自己也沒有。
- **修法方案**（T1024〈修法方案〉）：A. BAT 記住是否在最下方，resize 與 `CSI 3J` 後補捲到底（所有終端分頁、只 normal buffer）；B. 終端分頁「回到最下面」浮動按鈕；C. 升 xterm 6（未驗證、影響大）。Worker 建議 A＋B（待塔台裁示）。

## 處置

- 第一百四十四 session 開單 → T1024（查證＋重現，D634）。
- T1024 完成查證與重現（見〈原因〉），狀態留給塔台。
- U-119：A（D639）→ T1026 實作 A＋B（所有終端分頁、只在 normal buffer）：`src/lib/terminal-stick-to-bottom.ts`（resize / `CSI 3J` / 帶新 viewport 高度的 DOM scroll 開守護，原本在底部就拉回；只認使用者真的捲動）＋終端分頁「捲動至底部」按鈕。commit `a2395a0f`、`99f8796e`（分支 `ct/T1026`，未合併）。隔離實例：pwsh 12 / 12、假 agy 12 / 12 resize 停在底部，alt screen（假程式、真 claude 全螢幕）不動。→ FIXED；驗收：合併後以真 agy 長對話最大化／還原／拖拉，及往上捲時按鈕出現、點了回底部（2026-11-30T12:10:25+08:00）。

## 驗證紀錄（T1035 聯合驗收 R-5，2026-11-30）

- 交付版 `v0.8.2-pre.2`（win.zip，隔離實例 `e2e-651-s6`）、真 agy 1.5.20 一般模式（normal buffer），一則 80 行的回答。
- 6 種 resize（最大化、還原、拉窄、拉寬、變矮、變高）：6 / 6 `viewportY = baseY`（停在底部，最後一列是 agy 底部列）。
- 滾輪往上捲 → 右下出現「捲動至底部」（↓）→ 點了回到底部、按鈕消失。
- 判定：PASS。證據：`%LOCALAPPDATA%/ct651-accept/results-651/R-5.md`、`R-5/`（`resize-positions.txt`、`scroll-button.txt`、截圖）。狀態由塔台決定。

- 2026-11-30 17:12：交付版 v0.8.2-pre.2 聯合測試 T1035 R-5 PASS：真 agy 6 / 6 resize 停在底部、按鈕正常（D661） → CLOSED。