---
schema_version: 1
schema_kind: bug
id: BUG-243
title: "「+ → 終端 ▸ → Git Bash」在全域 shell = pwsh 時開出 pwsh 分頁（T1002 觀察，待重現）"
status: CLOSED
severity: low
reproducibility: "觀察一次（T1002 S1：交付版 `v0.8.1-pre.7` 隔離實例、Settings shell = pwsh、Playwright 點子選單 Git Bash → 分頁是 pwsh）；未深究，可能是點擊落點問題，待 T1004 重現"
created_at: "2026-11-29T21:38:42+08:00"
updated_at: "2026-11-29T22:02:55+08:00"
closed_at: "2026-11-29T22:02:55+08:00"
closed_reason: "NOT_A_DEFECT：T1004 沒重現（10 個組合正確），T1002 觀察是驗收驅動 locator 命中父項目「終端 ▸」（D584）"
impact:
  - new-tab-menu
links:
  discovered_in: "T1002（回報區〈給塔台的後續建議〉、驗收目錄 `results-650/W1.md` 步驟 1）"
  related: [T1002, T0989, T0990]
---
# BUG-243 — 終端子選單選 Git Bash 開出 pwsh

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（有替代：在分頁裡手動執行 bash；只影響子選單的 shell 選擇） |
| 可重現 | ❓ 觀察一次，待 T1004 重現 |
| **狀態** | 🚫 CLOSED（NOT_A_DEFECT：T1004 沒重現（10 個組合正確），T1002 觀察是驗收驅動 locator 命中父項目「終端 ▸」（D584）） |
| 回報者 | T1002 Worker（2026-11-29） |
| 影響版本 | 待查（T0989 / T0990 改過新分頁選單順序） |

## 現象（預期 vs 實際）

- 預期：「+ → 終端 ▸ → Git Bash」開 Git Bash 分頁，不管 Settings 的全域 shell 是什麼。
- 實際（觀察）：S1（全域 shell = pwsh）開出 pwsh 分頁。

## 處置

- T1004（D583）：隔離實例重現。重現 → 修並隨 `0.8.1-pre.8` 發佈；沒重現 → 附證據，塔台結案（NOT_A_DEFECT）。

## T1004 重現結果（2026-11-29，Worker；狀態留給塔台）

- **沒重現**：在隔離實例（source build，runtime `e2e-t1004-…`）中，以 DOM 斷言確認點擊的是子選單項目本身（`.thumbnail-add-submenu > .thumbnail-add-menu-item`），選哪個 shell 就開哪個。全域 shell = pwsh、= Git Bash 兩種設定下，pwsh / Windows PowerShell / cmd / Git Bash 加上父項目「終端」共 10 個組合全部正確。判定以 `Win32_Process` 的程序名稱與分頁內的探測輸出為準。
- **T1002 觀察的原因**：驗收驅動的定位方式。`e2e/manual/ct610-driver.ts:132-135` 的 `locatorFor` 是 `.thumbnail-add-menu-item` 加上 `filter({ hasText: 'Git Bash' }).first()`，而父項目「終端 ▸」（`src/components/ThumbnailBar.tsx:253-277`，`has-submenu`）的 DOM 包含子選單，文字也含「Git Bash」，依 DOM 順序第一個命中的是父項目。點父項目會開全域 shell（S1 = pwsh）。在同一個實例用這個 locator 重演：命中 2 個，`.first()` 是父項目，開出 `pwsh.exe`。
- 結果表與證據：T1004 回報區〈各 shell × 全域 shell 結果表〉。
- 建議：NOT_A_DEFECT（前提錯誤：驅動點到的是父項目）。

## 塔台結案（2026-11-29 22:02）

- NOT_A_DEFECT：T1004 沒重現（10 個組合正確），T1002 觀察是驗收驅動 locator 命中父項目「終端 ▸」（D584）。看板工具不認 `NOT_A_DEFECT`，依 R-G003 改 `CLOSED` 並註明原判。驅動 locator 的改進列入後續候選（下次驗收要點子選單時再做）。
