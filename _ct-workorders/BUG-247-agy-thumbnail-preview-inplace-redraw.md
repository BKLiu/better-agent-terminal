---
schema_version: 1
schema_kind: bug
id: BUG-247
title: "agy 分頁的縮圖預覽：主畫面在一般 buffer 原地重畫，預覽的行被併成一行、或留下已消失的 `Generating …` 行（BUG-175 一類）"
status: CLOSED
severity: low
reproducibility: "T1013 實錄（agy 1.5.20、Windows ConPTY、隔離實例）：穩定重現，重播 48 次 flush 中 42 次有重複 / 不在畫面上的行"
created_at: "2026-11-30T06:58:05+08:00"
updated_at: "2026-11-30T08:38:57+08:00"
fixed_in: "ct/T1013 a256a031"
closed_at: "2026-11-30T08:38:57+08:00"
closed_reason: "交付版 v0.8.1-pre.9 使用者實機驗收（A-33，D615）"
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
| 可重現 | 穩定重現（T1013 實錄：48 次 flush 中 42 次有問題；fixture `src/lib/__tests__/fixtures/agy-1.5.20-conpty-redraw.json`） |
| **狀態** | 🚫 CLOSED（T1013 `a256a031`，經 T1014 合併進 `main` `58ba9e27`；交付版 `v0.8.1-pre.9` 使用者實機驗收 A-33，D615） |
| 回報者 | T0986 Worker（2026-11-29） |
| 影響版本 | `0.8.1-pre.7` 起（agy preset 加入後；`outputPreview` 規則本身是 T0667 / T0714 既有） |

## 現象

- agy 主畫面在一般 buffer（`?1049l` 之後）以游標移動原地重畫。縮圖預覽有內容，但重畫的行偶爾被併成一行（例：`Gemini 4 Neon · highAuto mode: edits…`），也會留下已經消失的 `Generating …` 行。
- 預期：預覽的每一行對應畫面上的一行；原地更新的 spinner / 狀態行不留下舊的內容。

## 處置

- 使用者第一百四十三 session 要求修正 → T1013（先收集 agy 原始輸出實錄，再在 `src/lib/thumbnail-preview.ts` 的既有規則內修，D605）。
- T1013：實錄與原因見 T1013 回報區〈實錄〉〈原因〉。`outputPreview` 只會把每一幀重畫的列接在後面（跨 flush 沒有列號），規則內修不了 → Q-1，使用者決定 D（U-111，D607）：只有 agy 分頁（`agentPreset === 'antigravity-cli'`）的縮圖改讀該分頁 xterm 可見畫面最後 8 個非空白列（`src/lib/terminal-screen-preview.ts`），其他分頁不變。修正 commit `a256a031`（`ct/T1013`）。
- 已知限制：helper 派工的 agy Worker 分頁沒有 `agentPreset` → 照舊 `outputPreview`。
- 2026-11-30 08:38：使用者安裝 `v0.8.1-pre.9` 後實機開 agy 分頁送訊息，縮圖跟著 spinner / 回答更新、沒有重複行（A-33：完成）→ CLOSED（D615）。
