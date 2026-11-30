---
schema_version: 1
schema_kind: workorder
id: T1028
title: "實測：agy Rendering Mode 改成 `full screen (altscreen)` 後的 resize 行為與 BAT 的 agy 功能（含套用到使用者的 agy 設定）"
type: research
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T12:25:48+08:00"
started_at: "2026-11-30T12:26:57+08:00"
updated_at: "2026-11-30T12:26:57+08:00"
session_ids: []
depends_on: []
related:
  - "D645（agy 1.5.20：`/config` Rendering Mode `full screen (altscreen)`、設定鍵 `altScreenMode`、`clearScrollbackOnResize`）；BUG-253 / T1024 / T1026（一般畫面跟到底＋按鈕，alt buffer 不動作）；T0988 / T0993（agy OSC 7501 狀態、`kind=question` 選單紀錄、Esc 交接）；T1013 / T1017（agy 縮圖讀畫面）；T1015 / T1019（BAT agy plugin）；T0568 / T0672（右鍵選單、滑鼠追蹤）；T1024 / T1015〈隔離實例〉做法；D646"
affects_files:
  - _ct-workorders/T1028-research-agy-altscreen-mode-with-bat.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
research_max_questions: 3
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 研究單：不改產品程式、不 commit 產品檔；探針、假 agy、截圖放 scratchpad 或 git 忽略的目錄。只寫本工單（主 checkout 用 `git -C \"$CT_HOME\" commit --only <本工單檔>`）。"
  - "🔴 使用者已授權（D646）：① 實測時可用真 agy；② 把**使用者自己的** agy 設定改成 `full screen (altscreen)`。"
  - "🔴 改使用者 agy 設定的做法：先在隔離實例的測試家目錄，用 agy 的 `/config` → Rendering Mode 選 `full screen (altscreen)`，讀它寫進 `settings.json` 的實際鍵與值（`altScreenMode` 的 JSON 值不要猜）。確認後才改使用者真實的 `%USERPROFILE%/.gemini/settings.json`（或實測確認的實際設定檔）：(a) 先複製成 `settings.json.bak-<系統時間戳>`；(b) 只改這一個鍵，其他內容逐字不動（以 JSON 解析後比對除該鍵外完全相同，保留原本換行與縮排）；(c) 回報區寫改前／改後的那一個鍵、備份路徑（路徑寫 `<使用者資料夾>`）。🔴 不改其他 agy 設定；`clearScrollbackOnResize` 只在測試家目錄試，不寫進使用者設定。使用者正在跑的 agy 分頁要重開才生效，回報區註明。"
  - "🔴 實測（隔離 BAT 實例 `--runtime=e2e-…`、隔離 userData、測試家目錄；🔴 不碰使用者的安裝版 BAT 與 userData；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）。以 worktree source build（含 T1026 的 `main`）。真 agy 最多送 2 則短訊息（例「列出 1 到 80，每行一個數字」、一則會觸發 `ask_question` 選單或權限詢問的短指示），不夠就回報，不多送。逐項記結果（PASS / FAIL / 觀察）＋證據（PTY 原始輸出片段、`buffer.active.type`、`viewportY` / `baseY`、BAT 日誌行、截圖）："
  - "  1. resize（最大化、還原、拉窄、拉寬、變矮、變高）：agy 全螢幕下是否保持在底部 / agy 自己的捲動提示；與一般模式（T1024 數據）對照。T1026 的「捲動至底部」按鈕不應出現（alt buffer）。"
  - "  2. BAT 的 agy 功能：OSC 7501 狀態（`working` / `idle`、`blocked` `permission` / `question`）照常；`kind=question` 選單紀錄與待辦分頁回答的 Esc 交接（T0965 / T0968 / T1021「選單將開」）；agy 塔台的 `--set-role` `agent-menu: ok`；縮圖預覽（T1013 讀可見畫面：全螢幕下內容是否合理）；BAT agy plugin 回報（`hooks: ok (plugin…)`，測試家目錄裝 plugin）。"
  - "  3. 滑鼠與選取：agy 全螢幕會開滑鼠追蹤——右鍵選單（T0568：追蹤中不開、Shift＋右鍵開）、Shift＋拖曳選取（T0571）、滾輪（agy 自己捲）、複製貼上、連結點擊（T0713）；有沒有和 BAT 衝突。"
  - "  4. （選做）一般模式＋`clearScrollbackOnResize: false`（只在測試家目錄）：resize 是否還送 `CSI 3J`、畫面是否還跳頂、scrollback 是否多出重複對話。"
  - "🔴 產出：回報區〈結果表〉〈發現的問題〉（BAT 端的問題列成 BUG 候選，附重現步驟；agy 端的問題列成上游回報候選）〈建議〉——是否建議 agy 使用者都用全螢幕模式、README〈Antigravity CLI〉/ `docs/agent-guide/antigravity-cli.md` 要補哪幾句（草稿寫在回報區，不改 repo 文件）。"
  - "🔴 公開 repo（D176）：帳號、email、家目錄真實路徑、權杖一律不寫。Git：不 commit 產品檔；禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；長內容用 Write / Edit（R-G005）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1028 — 實測 agy 全螢幕（altscreen）模式與 BAT

## 背景

D645 查到 agy 1.5.20 有 `/config` Rendering Mode `full screen (altscreen)`（設定鍵 `altScreenMode`，預設不是全螢幕）。使用者要求把 Rendering Mode 改成全螢幕並實測（D646）：確認 resize 不再跳頂（BUG-253 的根本迴避），以及 BAT 的 agy 功能在全螢幕下是否正常。

## 範圍

- 測試家目錄確認設定值 → 備份後套用到使用者的 agy 設定；隔離實例以真 agy 實測 resize、OSC / 選單 / 縮圖 / plugin、滑鼠選取；（選做）`clearScrollbackOnResize`。

## 不做

- 改產品程式或 repo 文件（只寫草稿）；改使用者其他 agy 設定；發版。

## 驗收

- [ ] 實際設定鍵與值；使用者設定已備份並只改該鍵（改前 / 改後、備份路徑）
- [ ] 〈結果表〉第 1–3 項（第 4 項選做）附證據
- [ ] 〈發現的問題〉（BAT BUG 候選 / agy 上游候選）與〈建議〉（含文件草稿）

---

## 回報區

