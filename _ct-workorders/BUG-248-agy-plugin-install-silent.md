---
schema_version: 1
schema_kind: bug
id: BUG-248
title: "待辦分頁按下 agy plugin「安裝」後提示行直接消失，沒有「已安裝、請重開塔台」的結果，使用者不知道裝好了"
status: FIXED
severity: low
reproducibility: "使用者實機（交付版 `v0.8.1-pre.9`，agy 塔台分頁，`hooks: none (agy-plugin-missing)`）：按「安裝」後整行無聲消失"
created_at: "2026-11-30T09:03:39+08:00"
updated_at: "2026-11-30T09:29:52+08:00"
impact:
  - inbox
  - antigravity-cli
links:
  discovered_in: "使用者第一百四十四 session 回報"
  related: [T1015, PLAN-071, T1019]
---
# BUG-248 — agy plugin 一鍵安裝後沒有結果提示

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（安裝本身可能已成功；缺的是回饋與下一步說明） |
| 可重現 | 使用者實機回報 1 次（`v0.8.1-pre.9`） |
| **狀態** | ✅ FIXED（T1019，`ct/T1019` `d3837b1b`，待合併與驗收） |
| 回報者 | 使用者（2026-11-30） |
| 影響版本 | `0.8.1-pre.9`（T1015 一鍵安裝加入） |

## 現象

- 預期（T1015 設計）：按「安裝」→「安裝中…」→ 結果行「已安裝 BAT agy plugin，請以 ⏻ 重開這個分頁（或開新 agy 分頁）後生效。」留在提示行。
- 實際：按下後整行（含按鈕與結果）無聲消失，沒有任何提示要重開塔台；使用者無法判斷有沒有裝好、下一步要做什麼。
- T1015 隔離實例實測時結果行有出現（`shots/2-…`），所以差異可能在交付版或真實 agy 塔台的情境（例如 hooks 狀態在安裝後被重新計算、提示行條件不成立而整個元件 return null；或待辦分頁重新掛載時元件內的安裝狀態遺失）。原因待 T1019 查證。

## 處置

- 第一百四十四 session 開單 → T1019（D618）。
- T1019 修好（2026-11-30，`ct/T1019` `d3837b1b`）→ FIXED。

## 原因（T1019 摘要）

- 使用者的 log：安裝成功（00:30:50Z）後到 ⏻（00:35:19Z）之間 main 的 hooks 狀態沒有任何變化，plugin 回報只在 ⏻ 後的新 agy 出現；所以不是「安裝後狀態被重算」。
- 結果只存在 `InboxHooksHint` 的元件 state，而且整行在 hooks 狀態沒有提示時 `return null`：提示行被卸載（待辦「讀取中」/ 閘門、切到沒有塔台的工作區再切回、待辦放在主區時切頁）後結果消失、「安裝」又出現；T1019 隔離實例以「切工作區再切回」重現。
- 修正：結果改存 `src/stores/agy-plugin-install-store.ts`（記憶體），留到該分頁 PTY 結束、⏻ / recovery 後 main 再送 hooks 狀態、或使用者按 ✕；塔台分頁的成功文字寫明要 ⏻ 重開塔台分頁，以及重開後是否自動再執行 `/control-tower`。細節見 T1019 回報區〈原因〉。
