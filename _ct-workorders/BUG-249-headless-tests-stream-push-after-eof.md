---
schema_version: 1
schema_kind: bug
id: BUG-249
title: "完整平行 `test:unit` 偶發 unhandled error `ERR_STREAM_PUSH_AFTER_EOF`（headless 測試檔），exit 1、測試本身全過"
status: CLOSED
severity: low
reproducibility: "偶發：完整平行執行 3 次出現（T0986、T1015、T1018），單檔重跑皆通過"
created_at: "2026-11-30T09:03:39+08:00"
updated_at: "2026-11-30T14:22:56+08:00"
closed_at: "2026-11-30T14:22:56+08:00"
closed_reason: "交付版 v0.8.2-pre.2 pre-release run 46362735876 的 CI Test gate 第一次即全綠（D659）"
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
| **狀態** | 🚫 CLOSED（交付版 v0.8.2-pre.2 pre-release run 46362735876 的 CI Test gate 第一次即全綠（D659）） |
| 回報者 | T1018 Worker（2026-11-30） |

## 現象

- `Error: stream.push() after EOF`（`ERR_STREAM_PUSH_AFTER_EOF`），vitest 歸到：
  - `electron/remote/__tests__/headless-helper-capability.test.ts`「server stop clears the registry; a restarted server accepts none of the old tokens」（T0986、T1018）
  - `electron/remote/__tests__/headless-orphan-pty.test.ts`（T1015）
- 預期：完整平行執行沒有 unhandled error。

## 處置

- 第一百四十四 session 開單 → T1020（D618；原本 D 決策記「日誌清查時觀察」，T1018 第三次出現後改為現在修）。

## 原因（T1020）

- 產品端競態，不是測試收尾：Windows PTY 在 node-pty 1.1.0 的 conout 轉送回報 READY 之前就被 `releaseExitedPty`（T0983）釋放。node-pty 之後把 `_outSocket` 設成 `readable = false`、掛 `data` listener、1 s 後 destroy；晚到的 READY 對已 destroy 的 socket `connect()`，Node 的 `_undestroy()` 依 `readable === false` 把它標成已結束，ConPTY 的第一個畫面 push 進來 → `ERR_STREAM_PUSH_AFTER_EOF`（node-pty rethrow → uncaught；node-pty 自己的 Worker 另有 `write EPIPE`）。測試裡是「建立後立刻 dispose / 回收」的 PTY 中招。
- 證據：remote 測試目錄連跑 8 次自然重現 1 次；負載下壓力測試 60 輪 11 個、7 個 uncaught；最小 Node 腳本每次重現。

## 修正（T1020，FIXED）

- `electron/terminal-server/process-tree.ts` `releaseExitedPty` 第一步 `blockLateConoutConnect`：conout socket 還沒連線 → 只把這個 PTY 的轉送物件 `connectSocket` 改成 no-op；形狀不符 → 照舊釋放並回 `released:late-connect-unguarded`。新測試 `electron/__tests__/exited-pty-release-late-conout.test.ts`（10 項，含共用 conout 與 node-pty 自己的 Worker）。
- 修正後：同樣負載下壓力測試 180 輪 0 個 uncaught（EPIPE 也 0）；remote 目錄 8/8 全過；完整 `test:unit` 連續 3 次全綠、0 個 unhandled error。
- 產品影響（修正前）：Terminal Server 與 direct 模式主行程只記一行、不結束；Windows 上的 headless bat-server 會 stop、exit 1。細節見 T1020 回報區〈產品影響〉。

- 2026-11-30 14:22：交付版 v0.8.2-pre.2 pre-release run 46362735876 的 CI Test gate 第一次即全綠（D659） → CLOSED。