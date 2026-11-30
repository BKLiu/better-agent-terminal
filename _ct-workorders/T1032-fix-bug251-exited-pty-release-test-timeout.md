---
schema_version: 1
schema_kind: workorder
id: T1032
title: "修 BUG-251：`exited-pty-release.test.ts`「a process still attached to the console…」Windows 真 node-pty 測試偶發 20 s 逾時"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T13:24:35+08:00"
started_at: "2026-11-30T13:26:03+08:00"
updated_at: "2026-11-30T13:48:25+08:00"
completed_at: "2026-11-30T13:48:25+08:00"
session_ids:
  - "78045f6f-86c6-4699-82d8-844731c6e4dc"
depends_on: []
related:
  - "BUG-251；T1020 回報區〈遭遇問題〉（base 單檔 8 次 5 次失敗、head 6 次 1 次）；T0983 / BUG-238（`releaseExitedPty`、自然結束分頁保留 conhost）；T1020（`blockLateConoutConnect`）；BUG-249 / BUG-252（其他偶發）；D654"
affects_files:
  - electron/__tests__/exited-pty-release.test.ts
  - electron/__tests__/helpers/
  - electron/terminal-server/process-tree.ts
  - docs/agent-guide/pty-process-tree.md
  - _ct-workorders/T1032-fix-bug251-exited-pty-release-test-timeout.md
  - _ct-workorders/BUG-251-exited-pty-release-attached-process-test-timeout.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1032` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-251（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1033（BUG-252，Linux 測試）同時在跑，不要改它的檔。"
  - "🔴 先找原因（回報區〈原因〉，附證據）：測試寫入 `Start-Process ping …; exit` 後 20 s 內沒收到 `pty:exit` 的時候，卡在哪裡——powershell 啟動慢、`Start-Process` 本身、`exit` 前就被判定、PTY 結束事件沒發、還是測試的等待條件（輪詢 / 事件順序）有競態。先在單獨執行與完整平行負載下各重現（附次數，例：單檔 N 次 M 次失敗）。🔴 暫時診斷碼不 commit。"
  - "🔴 修法：優先修測試的等待條件或流程（例：等 shell 提示出現再寫指令、以事件而不是固定時間判斷、拆成更穩定的步驟），讓它驗證的仍是原本的產品行為（自然結束的分頁開著時，附著的背景程序繼續跑，按 ✕ 時一起結束，T0983 F4 選項 D）。🔴 不得以跳過測試、`retry`、只把逾時拉長、或吞掉錯誤的方式處理；若唯一合理的修法是調整逾時，附實測分佈（例：powershell 冷啟動時間）再以 Q 問塔台。若查出是產品端（`process-tree.ts` / `releaseExitedPty`）的真問題 → 停下問塔台。"
  - "🔴 驗證：修正前重現次數；修正後同條件（單檔 ≥ 10 次＋完整平行 `npm run test:unit` ≥ 3 次）0 次失敗（附數字）；worktree `npm ci`；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。"
  - "🔴 不回歸（R-G003）：T0983 / T1020 / T0889 / T0540 相關測試（`exited-pty-release*.test.ts`、`shared-conout.test.ts`、`process-tree*`）逐一核對，回報區列〈相關通過案例〉。BUG-251 修好 → FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1032 — 修 BUG-251：`exited-pty-release.test.ts` 偶發逾時

## 背景

T1020 發現 `exited-pty-release.test.ts`「a process still attached to the console runs while the exited tab is open and ends on ✕」（Windows 真 node-pty＋powershell）本機偶發 20 s 逾時，會讓完整 `test:unit` exit 1。使用者要求發下一版前先修掉（D654）。

## 範圍

- 查原因；修測試的等待條件或流程（產品端問題先問塔台）；重現前後對照。

## 不做

- 跳過、retry、單純拉長逾時；發版。

## 驗收

- [x] 回報區〈原因〉與修正前重現次數
- [x] 修正後單檔 ≥ 10 次＋完整 unit ≥ 3 次 0 失敗；build / 兩個 typecheck；〈相關通過案例〉
- [x] BUG-251 狀態

---

## 回報區

### 完成狀態

- **狀態**：DONE（BUG-251 → FIXED）
- **session_id**：78045f6f-86c6-4699-82d8-844731c6e4dc
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`、`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `affects_files` 皆存在（PASS）；C-2 無 `branch` 欄位。`CT_HOME` = 主 checkout、`CT_WORKTREE_BRANCH` = `ct/T1032`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。
- **branch**：`ct/T1032`
- **base_sha**：`e7f63c8ff64c8b5aed9d5d63752da16c854aa6b2`
- **validated_sha**：`86e6de72a7864c870236c2bdf87f0c5772a7c319`（閘門先在未提交的工作樹上跑完：12＋10 次單檔、3 次完整 unit、build、兩個 typecheck；commit 時工作樹與該 commit 完全相同，commit 後 `status --porcelain` 為空，並在此 SHA 上重跑 `exited-pty-release.test.ts` 22/22 通過）
- **head_sha**：`86e6de72a7864c870236c2bdf87f0c5772a7c319`

### 原因

測試寫入 `Start-Process -NoNewWindow ping.exe -n 60 …; Start-Sleep 800; exit` 後，**shell 本身約 1.3 s 就結束，但 `pty:exit` 晚 1–60 s 才發**，超過 20 s 就逾時。不是 powershell 啟動慢、不是 `Start-Process`、也不是測試輪詢的競態：

- node-pty 1.1.0 Windows（`node_modules/@lydell/node-pty/windowsPtyAgent.js` `_$onProcessExit` / `_flushDataAndCleanUp`）：shell 結束後先排 `FLUSH_DATA_INTERVAL` = 1000 ms 計時器，**conout 每收到一筆資料就重設**；計時器到期才 `destroy` out socket，`windowsTerminal.js` 在 socket `close` 時才 `emit('exit')`。
- 附著在同一主控台的 ping 每約 990 ms 輸出一行（每次兩段，間隔約 15 ms），所以計時器一直被重設，只有剛好某次間隔超過 1000 ms（抖動）時 exit 才會發出；運氣不好就要等 ping 60 次全部跑完（約 60 s）。
- 暫時診斷測試（未 commit，已刪除）量到的時間線（原指令，6 回合）：shell 結束於寫入後 1274–1358 ms；`pty:exit` 在 shell 結束後 **59669 / 11270 / 13262 / 59618 / 16251 / 1125 ms**；shell 結束後的輸出間隔 `[16, 991, 14, 991, 15, 991, …]`，全部 < 1000 ms。
- 同一個診斷改成 `-RedirectStandardOutput <檔案>`（6 回合）：`pty:exit` 在 shell 結束後 989–1011 ms，shell 結束後 0 筆輸出；ping 在 exit 時仍活著，✕（`pty:kill`）後 105–116 ms 結束 → ping 仍附著主控台，由 `releaseExitedPty` 關閉 pseudo console 時一起結束（該路徑不跑 taskkill）。
- 產品端 `process-tree.ts` / `releaseExitedPty` 沒有問題（逾時發生在釋放之前；`pty:exit` 一發出，後續保留 / ✕ 結束的行為都正確）。

### 修正前重現次數

- 單檔（`npx vitest run electron/__tests__/exited-pty-release.test.ts -t "still attached"`）**10 次 4 次失敗**（第 2、3、6、7 次，各約 21 s，`expected +0 to be 1`，即 20 s 內沒有 `pty:exit`）。本機當時有 T1033 並行。
- 診斷 6 回合中 4 回合 `pty:exit` 晚於 shell 結束 11 s 以上、2 回合約 60 s（完整平行負載下不另跑修正前：原因與負載無關，是 ping 的輸出間隔與 1000 ms 計時器的關係，單檔已穩定重現）。

### 修正內容

- `electron/__tests__/exited-pty-release.test.ts`「a process still attached to the console…」：ping 的 stdout 以 `-RedirectStandardOutput` 導到 `os.tmpdir()` 下的檔案（路徑以 PowerShell 單引號包住、`'` 加倍），仍用 `-NoNewWindow` 留在同一主控台，所以驗的仍是 T0983 F4 選項 D：自然結束的分頁開著時附著的背景程序繼續跑、✕ 時一起結束。等 `pty:exit` 移進 `try`，失敗時 `finally` 也會找出並結束 ping、刪掉輸出檔（原本等 exit 逾時會留下 ping 跑 60 s）。加註解說明原因。
- 沒有跳過、retry、拉長逾時或吞錯；斷言（exit 1 次、ping 1 個、1.5 s 後仍活著、✕ 後 15 s 內結束）不變。
- `docs/agent-guide/pty-process-tree.md` 驗證行補一句原因。

### 驗證

| 項目 | 結果 |
|---|---|
| 修正後單一測試（同修正前條件）10 次 | 10/10 通過（每次 5–6 s，原本 11–22 s） |
| 修正後整個檔案 12 次 | 12/12 通過（22 passed） |
| 完整 `npm run test:unit` 3 次（平行負載） | 3/3 exit 0：572 files passed / 3 skipped、10133 tests passed / 47 skipped |
| worktree `npm ci` | 完成（只有既有的 `electron-winstaller` install-scripts 警告） |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |

### 相關通過案例

逐檔核對（`npx vitest run … --reporter=verbose`，6 檔 93 tests 全通過），本單只改上述一個測試的指令與清理，產品碼未動：

| 案例 | 判定 |
|---|---|
| `exited-pty-release.test.ts`（T0983：釋放順序 / 冪等 / 形狀、server 與主行程自然結束、endPty、source guard、Windows 真 node-pty 4 個） | 22/22 通過；其他 21 個測試未改 |
| `exited-pty-release-late-conout.test.ts`（T1020 `blockLateConoutConnect`） | 10/10 通過，未改 |
| `shared-conout.test.ts`（T0887 / T0889） | 23/23 通過，未改 |
| `shared-conout-release.test.ts`（T0889 conin 釋放） | 8/8 通過，未改 |
| `terminal-server-kill-tree.test.ts`（T0540 先殺樹） | 25/25 通過，未改 |
| `terminal-server-stale-exit.test.ts` | 5/5 通過，未改 |

（repo 內沒有 `process-tree*.test.ts`；`process-tree.ts` 的測試在上表的 kill-tree 與 exited-pty-release 檔。）

### 變更檔案

- `electron/__tests__/exited-pty-release.test.ts`
- `docs/agent-guide/pty-process-tree.md`
- 主 checkout：本工單、`_ct-workorders/BUG-251-exited-pty-release-attached-process-test-timeout.md`

### Commit

- worktree `ct/T1032`：`86e6de72` test(T1032): redirect the attached ping's stdout so pty:exit is not delayed (BUG-251)
- 主 checkout：`254555f3` T1032 IN_PROGRESS；收單 commit（本工單＋BUG-251）
- 未 push、未觸發 workflow、未建 tag。

### 遭遇問題

- vitest 設定吞掉測試內的 `console.log`，診斷改寫到 `os.tmpdir()` 的 jsonl 檔（暫時檔，已刪）。
- 無其他。

### 互動紀錄

- [13:26] 開工，yolo，無提問。
- 無塔台補充段落（三個節點檢查皆無新段落）。

### 後續建議

1. （觀察，非本單範圍、未修）同一機制在產品上也成立：Windows 分頁的 shell 自己結束後，若仍附著的背景程序持續在 1 s 內輸出，分頁要等它安靜 1 s（或結束）才顯示已結束。這是 node-pty 上游行為，不在 `process-tree.ts` / `releaseExitedPty`；目前沒有使用者回報，是否開單由塔台決定。
