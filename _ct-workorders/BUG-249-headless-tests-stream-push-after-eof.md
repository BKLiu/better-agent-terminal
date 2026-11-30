---
schema_version: 1
schema_kind: bug
id: BUG-249
title: "完整平行 `test:unit` 偶發 unhandled error `ERR_STREAM_PUSH_AFTER_EOF`（headless 測試檔），exit 1、測試本身全過"
status: FIXING
severity: low
reproducibility: "偶發：完整平行執行 3 次出現（T0986、T1015、T1018），單檔重跑皆通過"
created_at: "2026-11-30T09:03:39+08:00"
updated_at: "2026-11-30T09:03:39+08:00"
impact:
  - unit-tests
  - ci-test-gate
links:
  discovered_in: "T1018 回報區〈驗收〉、〈後續建議〉2"
  related: [T0986, T1015, T1018, T1020]
---
# BUG-249 — headless 測試偶發 `ERR_STREAM_PUSH_AFTER_EOF`

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（測試全過，但 vitest 回報 1 個 unhandled error → exit 1；CI Test gate 遇到會擋發版） |
| 可重現 | 偶發；完整平行執行才出現，單檔重跑皆通過 |
| **狀態** | 🔧 FIXING（T1020） |
| 回報者 | T1018 Worker（2026-11-30） |

## 現象

- `Error: stream.push() after EOF`（`ERR_STREAM_PUSH_AFTER_EOF`），vitest 歸到：
  - `electron/remote/__tests__/headless-helper-capability.test.ts`「server stop clears the registry; a restarted server accepts none of the old tokens」（T0986、T1018）
  - `electron/remote/__tests__/headless-orphan-pty.test.ts`（T1015）
- 預期：完整平行執行沒有 unhandled error。

## 處置

- 第一百四十四 session 開單 → T1020（D618；原本 D 決策記「日誌清查時觀察」，T1018 第三次出現後改為現在修）。
