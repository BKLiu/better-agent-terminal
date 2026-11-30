---
schema_version: 1
schema_kind: bug
id: BUG-253
title: "agy 分頁在視窗大小改變（最大化 / 還原 / resize）重繪後，畫面跑到 session 最上方；也沒有像 claude 那樣「移到最下面」的按鈕"
status: FIXING
severity: medium
reproducibility: "外部測試者B 回報 1 次（2026-11-30 11:13），尚未確認是否只有他的環境會發生"
created_at: "2026-11-30T11:15:06+08:00"
updated_at: "2026-11-30T11:15:06+08:00"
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
| **狀態** | 🔧 FIXING（T1024 先查證與重現，D634） |
| 回報者 | 外部測試者B（經使用者轉述，2026-11-30 11:13） |
| 影響版本 | 待查（agy preset 自 `0.8.1-pre.7` 起） |

## 現象

- agy 分頁在視窗大小改變（放到最大、縮小、拖拉調整大小）重新渲染時，畫面跳到 session 最上方（捲動位置不在最新輸出）。
- agy 分頁沒有像 claude 那樣可以「移到最下面」的按鈕。（BAT 的「移到最下面」按鈕目前只在 Claude / Codex Agent **面板**；claude CLI 分頁的按鈕可能是 claude 自己 TUI 的功能——待查證他指的是哪一個。）
- 預期：resize 後維持在最新輸出（或回到 resize 前的位置）；離開最下方時有辦法一鍵回到最下面。

## 背景

- T1013 實錄：agy 1.5.20 在一般 buffer（`?1049l` 之後）以游標定位原地重畫主畫面，不是 alt screen；resize 時 xterm reflow 與 agy 的重畫（可能含 `CSI 2 J` / `CSI H` / `CSI 3 J`）都可能改變捲動位置。先前列為後續候選「agy 長對話捲動手感」。

## 處置

- 第一百四十四 session 開單 → T1024（查證＋重現，D634）。
