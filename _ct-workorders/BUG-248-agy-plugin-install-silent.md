---
schema_version: 1
schema_kind: bug
id: BUG-248
title: "待辦分頁按下 agy plugin「安裝」後提示行直接消失，沒有「已安裝、請重開塔台」的結果，使用者不知道裝好了"
status: CLOSED
severity: low
reproducibility: "使用者實機（交付版 `v0.8.1-pre.9`，agy 塔台分頁，`hooks: none (agy-plugin-missing)`）：按「安裝」後整行無聲消失"
created_at: "2026-11-30T09:03:39+08:00"
updated_at: "2026-12-09T07:40:47+08:00"
closed_at: "2026-12-09T07:40:47+08:00"
closed_reason: "0.8.2-pre.9 程式碼自動驗收 T1075 G0～G5 各 2 次 PASS：真 agy 1.5.25 plugin install 裝進 temp 家目錄，結果行在 hooks 轉 ok 後仍保留，只在 ⏻ / PTY 結束 / ✕ 清除（D778）"
impact:
  - inbox
  - antigravity-cli
links:
  discovered_in: "使用者第一百四十四 session 回報"
  related: [T1015, PLAN-071, T1019, T1036]
---
# BUG-248 — agy plugin 一鍵安裝後沒有結果提示

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（安裝本身可能已成功；缺的是回饋與下一步說明） |
| 可重現 | 使用者實機回報 1 次（`v0.8.1-pre.9`） |
| **狀態** | 🚫 CLOSED（0.8.2-pre.9 程式碼自動驗收 T1075 G0～G5 各 2 次 PASS：真 agy 1.5.25 plugin install 裝進 temp 家目錄，結果行在 hooks 轉 ok 後仍保留，只在 ⏻ / PTY 結束 / ✕ 清除（D778）） |
| 回報者 | 使用者（2026-11-30） |
| 影響版本 | `0.8.1-pre.9`（T1015 一鍵安裝加入） |

## 現象

- 預期（T1015 設計）：按「安裝」→「安裝中…」→ 結果行「已安裝 BAT agy plugin，請以 ⏻ 重開這個分頁（或開新 agy 分頁）後生效。」留在提示行。
- 實際：按下後整行（含按鈕與結果）無聲消失，沒有任何提示要重開塔台；使用者無法判斷有沒有裝好、下一步要做什麼。
- T1015 隔離實例實測時結果行有出現（`shots/2-…`），所以差異可能在交付版或真實 agy 塔台的情境（例如 hooks 狀態在安裝後被重新計算、提示行條件不成立而整個元件 return null；或待辦分頁重新掛載時元件內的安裝狀態遺失）。原因待 T1019 查證。

## 處置

- 第一百四十四 session 開單 → T1019（D618）。
- T1019 修好（2026-11-30，`ct/T1019` `d3837b1b`）→ FIXED。
- T1035 R-3 部分 FAIL → FIXING（D661 / U-123：A / D662）→ T1036 修好（2026-11-30，`ct/T1036` `711ab4b8`）→ FIXED：清除改看 `pty:exit` / `onPtySpawned`（`src/lib/pty-replay.ts`，⏻ / 新 PTY）/ Terminal Server `recovering` / ✕，不再看 hooks 狀態（Q-1 → A，D663）。待下次聯合驗收 R-3 重跑。

## 原因（T1019 摘要）

- 使用者的 log：安裝成功（00:30:50Z）後到 ⏻（00:35:19Z）之間 main 的 hooks 狀態沒有任何變化，plugin 回報只在 ⏻ 後的新 agy 出現；所以不是「安裝後狀態被重算」。
- 結果只存在 `InboxHooksHint` 的元件 state，而且整行在 hooks 狀態沒有提示時 `return null`：提示行被卸載（待辦「讀取中」/ 閘門、切到沒有塔台的工作區再切回、待辦放在主區時切頁）後結果消失、「安裝」又出現；T1019 隔離實例以「切工作區再切回」重現。
- 修正：結果改存 `src/stores/agy-plugin-install-store.ts`（記憶體），留到該分頁 PTY 結束、⏻ / recovery 後 main 再送 hooks 狀態、或使用者按 ✕；塔台分頁的成功文字寫明要 ⏻ 重開塔台分頁，以及重開後是否自動再執行 `/control-tower`。細節見 T1019 回報區〈原因〉。

## 驗證紀錄（T1035 聯合驗收 R-3，2026-11-30）

- 交付版 `v0.8.2-pre.2`（win.zip，隔離實例 `e2e-651-s6`）、真 agy 1.5.20；測試家目錄是 AGYHOME 的複本並移除 `bat-agy`（`agy plugin list` → `No plugins installed.`）。
- PASS 的部分：agy 塔台 `hooks: none (agy-plugin-missing)` → 待辦分頁按「安裝」→ `[agy-plugin] install result=ok` → 結果行「已安裝 BAT agy plugin。請以 ⏻ 重開這個塔台分頁才會生效；重開後會自動再執行 /control-tower。」＋ ✕；右側欄切到「塔台」再切回，結果行仍在（T1019 的修正路徑成立）。⏻ 後 `hooks: ok (plugin, set 1)`。
- FAIL 的部分（BAT 行為）：安裝後對**同一個**執行中的 agy 塔台送任何一則訊息，agy 1.5.20 會熱載入剛裝的 plugin hooks → `agy plugin reports set=1` → hooks 狀態變 ok → `[agy-plugin] install result cleared … cause=hooks-status`，結果行在 ⏻ 之前就消失；此時 BAT MCP 仍未載入（要 ⏻ 才有），使用者看不到「要 ⏻」的提醒。
- 判定：R-3 BAT 端 FAIL（部分）；建議清除條件只限 ⏻ / recovery（PTY 換新）之後，或結果文字說明「hooks 已生效、MCP 仍需 ⏻」。狀態由塔台決定。
- 證據：`%LOCALAPPDATA%/ct651-accept/results-651/R-3.md`、`R-3/`（`bat-log-r3.txt`、截圖、`result-line-*.txt`）。

- 2026-11-30 17:12：交付版 v0.8.2-pre.2 聯合測試 T1035 R-3 FAIL（BAT 行為，部分）：結果行出現、說明要 ⏻、切頁籤仍在；但執行中的 agy 熱載入 plugin 的 hooks，hooks 狀態變 ok 後結果行被 `cause=hooks-status` 清掉，而 BAT MCP 仍要 ⏻ 才生效（T1019 的清除條件太寬）→ 退回 FIXING（D661）。

- 2026-12-09 07:40 第一百五十五 session：自動驗收 T1075 PASS → CLOSED（D778）。
