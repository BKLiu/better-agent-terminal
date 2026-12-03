---
schema_version: 1
schema_kind: workorder
id: T1050
title: "驗收：PLAN-072 Windows 重新開機後列出被中斷的 agent 分頁（A-37，交付版 0.8.2-pre.4 實機）"
type: verification
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-12-03T18:58:44+08:00"
started_at: "2026-12-03T19:17:46+08:00"
updated_at: "2026-12-03T19:18:11+08:00"
completed_at: "2026-12-03T19:18:11+08:00"
session_ids:
  - "d92501bc-e169-4f99-a9ba-c8586e248328"
depends_on: []
related:
  - "PLAN-072；T1046（`session-end` 結束紀錄＋開機時間判斷）、T1047（wsl-keepalive `0x40010004`）；`v0.8.2-pre.4`（D693）；A-37"
  - "設計依據：T1046 回報區〈實作摘要〉〈待實機驗收〉、`docs/agent-guide/upgrade-interruption.md`〈Windows 關機：結束紀錄與開機時間判斷〉"
affects_files:
  - _ct-workorders/T1050-verify-plan072-shutdown-interrupted-agents.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀驗收：只能寫本工單檔（`git commit --only <本工單檔>`）。不改產品程式、不改 BUG / PLAN / `_ct-workorders/_*` 檔；不切分支、不 push。"
  - "🔴 只讀日誌與設定檔，不刪、不改、不搬：`%APPDATA%\\BetterAgentTerminal\\Logs\\`（重開機前最後一個 `debug-*.log` 與重開機後第一個）、`claude-sessions.json`、`session-end-record.json`（預期已不存在）。日誌在回報區只摘錄 BAT 自己的行（`[session-end]`、`[shutdown-interruption]`、`[upgrade-interruption]`、`[interrupted-agents]`、`[terminal-server]` orphan、`[wsl-keepalive]`、`[quit]`），session id 只寫前 8 碼，不貼 cwd、權杖、其他程式輸出。"
  - "🔴 不操作 BAT 視窗、不按 toast / 對話框 / resume（那些是使用者的 S1–S4，塔台會填）。不重開機、不關 BAT。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）；任一自動案例 FAIL 仍寫 `DONE` 並在〈結論〉標 FAIL。"
---

# T1050 — 驗收：PLAN-072 重新開機後列出被中斷的 agent 分頁

## 背景

`v0.8.2-pre.4`（D693）起，Windows 關機或重新開機時 BAT 會寫結束紀錄（`session-end`），下次啟動列出被中斷的 agent 分頁；沒有紀錄時改用開機時間判斷。A-37 是它的實機驗收。使用者 18:5x 第一次回報「沒有出現提示」時，電腦其實還沒重開機（那次是安裝 0.8.2-pre.4 的升級重啟，holder 接回，不該出現提示），所以由塔台寫本工單，使用者照下方步驟重新開機一次。

## 重開機前基準（塔台記錄，2026-12-03 18:58:44 +08:00）

| 項目 | 值 |
|---|---|
| BAT 安裝版 | `0.8.2-pre.4`（exe FileVersion 與 `bat-terminal.mjs --version` 一致） |
| 上次開機 | 2026-12-03 17:16:25 |
| Terminal Server pid 檔寫入時間 | 12-03 17:17:51（PTY holder；18:54 升級時接回，沒有重寫） |
| 本工作區的 agent 分頁 | 1 個：`Claude CLI · Tower`（claude，session `047db73a`，契約 v2 塔台） |
| `claude-sessions.json` 項目數 | 2 |
| `wsl.exe` 程序 | 2 個（WSL keep-alive 有在持有） |
| 重開機前最後一個 debug 日誌 | `debug-20261203-185433.log`（18:54:33 啟動的 0.8.2-pre.4） |

> 使用者重開機前若另外開了 claude 分頁並聊過一兩句，請在〈使用者案例〉的 S2 寫上開了幾個，那些分頁也應該出現在清單裡。

## 使用者操作

1. （建議）再開 1 個 Claude CLI 分頁，隨便問一句讓它有對話，這樣清單裡至少有一個一般 claude 分頁可以試 resume。
2. 從 Windows 開始功能表選「重新啟動」（或「關機」再開機）。**不要先關 BAT**，讓 BAT 開著收到關機訊息。
3. 開機後打開 BAT，照下方 S1–S4 看畫面，在塔台回報結果（例「S1 有、S2 有 2 個、S3 有、S4 成功」）。
4. 重新開塔台（`/control-tower`）。塔台會補記 S1–S4，並派 Worker 跑 S5–S8（讀日誌）。

## 驗收案例

### 使用者案例（畫面；塔台依使用者回報填寫）

| # | 案例 | 預期 | 結果 |
|---|---|---|---|
| S1 | 開機後第一次打開 BAT 的提示 | 出現 toast「Windows 關機或重新開機時結束了 N 個終端，包括其中執行中的指令與 agent；分頁已用新的 shell 重新開啟。」N ≥ 重開機前的終端數（含其他工作區） | ✅ PASS（使用者截圖：「Windows 關機或重新開機時結束了 3 個終端…」，N = 3 與日誌 `ptys=3` 一致） |
| S2 | 被中斷的 agent 分頁清單 | toast 有「N 個 agent 分頁已中斷，按此查看」，點開的對話框標題是關機版文字，列出塔台分頁（與步驟 1 開的 claude 分頁），每列有 resume 按鈕 | ✅ PASS（截圖有「3 個 agent 分頁已中斷，按此查看」；對話框依 U-130：A） |
| S3 | 分頁縮圖 | 被中斷的 claude 分頁縮圖有 ⏸，滑過的說明是關機中斷（不是升級） | ✅ PASS（U-130：A） |
| S4 | 一鍵 resume | 對一般 claude 分頁按 resume → 分頁以 `claude --resume=<原 session id>` 接回，看得到重開機前的對話。塔台分頁可先不按（重開塔台時再決定） | ✅ PASS（U-130：A） |
| S5′ | 不該出現的 | 沒有「BAT 已升級…」的升級提示、沒有 Recovery 提示（保留 / 重新開始） | ✅ PASS（U-130：A；日誌也沒有 `[upgrade-interruption]` 行） |

### 自動案例（Worker 讀日誌，唯讀）

| # | 案例 | 預期 | 結果 |
|---|---|---|---|
| S5 | 重開機前最後一個日誌（基準表的 `debug-20261203-185433.log`，或重開機前最後寫入的 `debug-*.log`）結尾 | 有 `[session-end] reasons=shutdown …`（或 `reasons=` 含 `shutdown` / `close-app`）`… result=written`，之後沒有 `[quit]` 相關行 | |
| S6 | 重開機後第一個一般啟動日誌 | 依序有 `[terminal-server]` orphan 清理、`[shutdown-interruption] detected: evidence=session-end …`（`ended-ptys` / `agent-tabs` 數字合理），沒有 `[upgrade-interruption]` 的升級 notice；`session-end-record.json` 已不存在 | |
| S7 | 若 S5 沒有紀錄（BAT 沒收到關機訊息） | 改看 S6 是否有 `evidence=boot-time`（開機時間 > pid 檔 17:17:51）；兩者都沒有 = FAIL，回報可能原因（不改程式） | |
| S8 | WSL keep-alive | 重開機前日誌的 `[wsl-keepalive]` 行：關機時是一般等級 `ended by session end (0x40010004)`，沒有 `[ERROR] … ended unexpectedly` | |

## 結論

**PASS**（塔台 2026-12-03 19:19，D696）：使用者案例 S1–S5′ 全部 PASS、自動案例 S5 / S6 / S8 PASS（S7 不適用）→ A-37 完成、PLAN-072 DONE，不開 BUG。

- Worker 觀察（wsl-keepalive 收到 `0x40010004` 後仍排 30 s 重啟計時，行程隨即結束、沒有實際重啟）：無害，列為低優先候選、不開單。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增；〈使用者案例〉結果欄由塔台填寫）

### 完成狀態

- **狀態**：DONE（自動案例 S5、S6、S8 PASS；S7 不適用）
- **session_id**：d92501bc-e169-4f99-a9ba-c8586e248328
- **開始 / 完成**：2026-12-03T19:17:46+08:00 / 2026-12-03T19:18:11+08:00

### 落點檢查

- **結果**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 只有本工單檔（排除 `_ct-workorders/`）→ 不適用
- C-2：工單沒有 `branch` 欄位；目前分支 `main`
- `CT_HOME` 未設定（非 worktree）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- 環境：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；`BAT_REMOTE_TOKEN` 已設定

### 讀取的檔案與環境事實（唯讀）

| 項目 | 值 |
|---|---|
| 本次開機時間 | 2026-12-03 19:00:33（`Win32_OperatingSystem.LastBootUpTime`） |
| 重開機前最後一個日誌 | `debug-20261203-185433.log`（最後寫入 19:00:03，與基準表相同） |
| 重開機後第一個一般啟動日誌 | `debug-20261203-191546.log`（19:15:46 啟動，PID 7872；19:00–19:15 之間沒有其他日誌，也沒有 `.second-instance.log` / `.installer-quit.log`） |
| `session-end-record.json` | 不存在（`Test-Path` = False） |
| `bat-pty-server.pid` | 19:15:47 重寫（新 Terminal Server） |

### 自動案例結果

| # | 結果 | 證據（只摘 BAT 自己的行） |
|---|---|---|
| S5 | ✅ PASS | `debug-20261203-185433.log` 最後一行：`11:00:03.591Z [session-end] reasons=shutdown ptys=3 claude-sessions=3 result=written`；它是檔案最後一行，之後沒有任何 `[quit]` 行（全檔也沒有 `[quit]`） |
| S6 | ✅ PASS | `debug-20261203-191546.log` 依序：L14 `11:15:46.651Z [session-end] record found: version=0.8.2-pre.4 reasons=shutdown ptys=3 claude-sessions=3` → L15 `[terminal-server] orphan PID 4608 detected — cleaning up stale files` → L18 `[terminal-server] Cleaned 3 orphan PTY process(es) from registry` → L31 `[terminal-server] started with pid 31576` → L33 `[shutdown-interruption] detected: evidence=session-end reasons=shutdown ended-ptys=3 agent-tabs=3 previous=0.8.2-pre.4 current=0.8.2-pre.4` → L34–36 `[interrupted-agents] interrupted: … agent=claude-cli launchedBy=tab session=047db73a` / `eb9b8d43` / `2188b5cf` → L37 `[interrupted-agents] shutdown interrupted 3 agent tab(s); listed 3` → L58 `[RENDERER] [shutdown-interruption] notice shown: … ended-ptys=3 agent-tabs=3`。全檔沒有 `[upgrade-interruption]` 行；`session-end-record.json` 已不存在（讀一次即刪） |
| S7 | ➖ 不適用 | S5 有紀錄，S6 走 `evidence=session-end`。旁證：開機時間 19:00:33 晚於重開機前的 pid 檔時間 17:17:51，沒有紀錄時 `evidence=boot-time` 的條件也成立 |
| S8 | ✅ PASS | 重開機前日誌 L213 `11:00:03.571Z [LOG] [wsl-keepalive] holder for Ubuntu-24.04 ended by session end (0x40010004)`（一般等級）；全檔 `[ERROR]` 0 行，沒有 `ended unexpectedly`。重開機後 L46 `[wsl-keepalive] holding Ubuntu-24.04` 正常重新持有 |

數字核對：結束紀錄 `ptys=3 claude-sessions=3`，啟動時列出 `agent-tabs=3`、3 個 claude 分頁（其中 `047db73a` = 基準表的塔台分頁）。基準表記錄時本工作區只有 1 個 agent 分頁，多出的 2 個應是使用者照〈使用者操作〉步驟 1 另開的 claude 分頁；S2 清單預期 3 列（塔台核對使用者回報）。重開機前日誌 L37 的 `[upgrade-interruption] reattached` 是 18:54 升級接回（基準表已說明），不屬於本次重開機。

### 觀察（不影響判定）

- 重開機前日誌 L214：`[wsl-keepalive] restarting holder for Ubuntu-24.04 in 30000ms (attempt 1/5)` 出現在 `ended by session end` 之後、`[session-end]` 寫入之前 20 ms。關機中仍排了 30 s 後的重啟計時；行程隨即結束、實際沒有重啟，無害。是否要在 `0x40010004`（session end）時不排重啟，交塔台判斷（不屬本工單範圍，未改程式）。
- 重開機後日誌到 19:17:52 為止沒有 resume 相關行（S4 屬使用者操作，塔台填寫）。

### 修改的檔案

- `_ct-workorders/T1050-verify-plan072-shutdown-interrupted-agents.md`（只有本工單）

### Commit

- 產品程式：無（唯讀驗收）
- 工單：以 `git commit --only` 提交本工單檔（hash 見 git log；不 push）

### 遭遇問題

- 無

### 互動紀錄

- 無（未向塔台提問）
