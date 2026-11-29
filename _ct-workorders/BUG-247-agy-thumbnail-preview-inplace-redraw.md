---
schema_version: 1
schema_kind: bug
id: BUG-247
title: "agy 分頁的縮圖預覽：主畫面在一般 buffer 原地重畫，預覽的行被併成一行、或留下已消失的 `Generating …` 行（BUG-175 一類）"
status: FIXING
severity: low
reproducibility: "T0986 實機觀察（agy 1.5.20、Windows、隔離實例）：偶發；尚無原始輸出實錄"
created_at: "2026-11-30T06:58:05+08:00"
updated_at: "2026-11-30T06:58:05+08:00"
impact:
  - thumbnail-preview
  - antigravity-cli
links:
  discovered_in: "T0986 回報區〈實機紀錄〉縮圖預覽列、〈後續建議〉1"
  related: [BUG-175, T0667, T0714, T0986, PLAN-071, T1013]
---
# BUG-247 — agy 分頁的縮圖預覽併行、留下舊的 spinner 行

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只影響縮圖列 `.thumbnail-preview` 的 8 行預覽；分頁本身的畫面正常） |
| 可重現 | 偶發（T0986 實機觀察），尚無原始輸出實錄 |
| **狀態** | ⏳ FIXING（T1013） |
| 回報者 | T0986 Worker（2026-11-29） |
| 影響版本 | `0.8.1-pre.7` 起（agy preset 加入後；`outputPreview` 規則本身是 T0667 / T0714 既有） |

## 現象

- agy 主畫面在一般 buffer（`?1049l` 之後）以游標移動原地重畫。縮圖預覽有內容，但重畫的行偶爾被併成一行（例：`Gemini 4 Neon · highAuto mode: edits…`），也會留下已經消失的 `Generating …` 行。
- 預期：預覽的每一行對應畫面上的一行；原地更新的 spinner / 狀態行不留下舊的內容。

## 處置

- 使用者第一百四十三 session 要求修正 → T1013（先收集 agy 原始輸出實錄，再在 `src/lib/thumbnail-preview.ts` 的既有規則內修，D605）。
