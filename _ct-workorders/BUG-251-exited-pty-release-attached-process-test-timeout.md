---
schema_version: 1
schema_kind: bug
id: BUG-251
title: "`exited-pty-release.test.ts`「a process still attached to the console…」Windows 真 node-pty 測試在本機偶發 20 s 逾時，讓完整 `test:unit` exit 1"
status: FIXING
severity: low
reproducibility: "T1020 實測：本機單檔 base 8 次 5 次失敗、head 6 次 1 次失敗（當時有其他 Worker 並行，負載高）"
created_at: "2026-11-30T10:03:50+08:00"
updated_at: "2026-11-30T13:25:38+08:00"
impact:
  - unit-tests
links:
  discovered_in: "T1020 回報區〈遭遇問題〉、〈後續建議〉1"
  related: [T0983, T1020, BUG-249]
---
# BUG-251 — `exited-pty-release.test.ts` Windows 測試偶發逾時

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只影響本機 Windows 的完整測試；產品行為無已知問題） |
| 可重現 | 偶發；T1020 本機單檔 base 8 次 5 次失敗 |
| **狀態** | 🔧 FIXING（T1032，使用者要求發版前修，D654） |
| 回報者 | T1020 Worker（2026-11-30） |

## 現象

- 測試「a process still attached to the console runs while the exited tab is open and ends on ✕」（真 node-pty＋powershell）：寫入 `Start-Process ping …; exit` 後 20 s 內沒收到 `pty:exit` → 逾時。逾時發生在釋放之前，與 T1020 的改動無關（base 版本也失敗）。
- 待查：是否只在高負載（多個 Worker 並行）時出現；CI 的 Windows runner 是否也會；測試等待條件是否太依賴 powershell 啟動時間。

## 處置

- 第一百四十四 session 開單（D628），先列 OPEN，下一批修正時開工單。
