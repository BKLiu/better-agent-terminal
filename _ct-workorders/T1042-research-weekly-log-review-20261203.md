---
schema_version: 1
schema_kind: workorder
id: T1042
title: "研究：每週日誌清查（PLAN-067 第 2 次）：2026-11-25 之後的 BAT 日誌、程序記憶體與 CI 失敗紀錄（唯讀）"
type: research
status: DONE
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: S
created_at: "2026-12-03T16:47:40+08:00"
started_at: "2026-12-03T16:48:50+08:00"
updated_at: "2026-12-03T16:56:07+08:00"
completed_at: "2026-12-03T16:56:07+08:00"
waiting_user: "U-126"
session_ids:
  - "e971489d-8dc1-493a-87e0-54763d608919"
depends_on: []
related:
  - "PLAN-067（每週日誌清查；D323）；上一次清查 T0892（範本，2026-11-25）"
  - "已知、不算新問題：BUG-214（延後，反覆開關分頁的 V8 高水位）、BUG-259（OPEN low，升級自動接回後部分塔台分頁 agent / agentKind / agentSessionId 變空）；T0892 的兩個既有問題已修：BUG-216（剪貼簿大圖，T0893 / T0895）、BUG-217（指揮塔總覽 YAML 錯誤日誌重複且含原文，T0894）"
  - "CLAUDE.md「Logging」「Terminal Server 存活判定與 recovery」「Windows PTY holder」「Antigravity CLI（agy）分頁」各節；`docs/agent-guide/logging.md`、`docs/agent-guide/pty-holder.md`、`docs/agent-guide/terminal-server-recovery.md`"
affects_files:
  - _ct-workorders/T1042-research-weekly-log-review-20261203.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀：只能寫本工單檔（`git commit --only _ct-workorders/T1042-research-weekly-log-review-20261203.md`）。不改產品程式、不開 BUG / PLAN 檔、不改任何 `_ct-workorders/_*` 檔與 PLAN-067（BUG / PLAN 與清查紀錄由塔台依本單結論處理）。不切分支、不 push。"
  - "🔴 不干擾使用者正在用的 BAT：不結束、不重啟、不附加 debugger 到任何 BAT / Terminal Server / `bat-pty-holder` / shell 程序；不安裝 / 解除安裝；不改 Settings（含 Debug Logging 等級）；不呼叫會改變狀態的 helper（只允許 `bat-terminal.mjs --version` 與 BAT MCP 唯讀 tool）。程序資訊只用唯讀查詢（PowerShell `Get-Process` / `Get-CimInstance Win32_Process` 讀 WorkingSet / PrivateMemorySize / 執行緒 / handle / 執行檔路徑 / 命令列中的旗標）。"
  - "🔴 讀日誌：`%APPDATA%\\BetterAgentTerminal\\Logs\\` 下 2026-11-25 00:37:30（+08:00，= 2026-11-24 16:37:30Z；日誌內時間是 UTC）之後的紀錄。塔台開單時（2026-12-03 16:47）列出的檔：`debug-20261130-065323.log`、`debug-20261130-083022.log`、`debug-20261130-111233.log`、`debug-20261130-111259.log`、`debug-20261130-172402.log`、`debug-20261130-172631.log`、`debug-20261130-184152.log`、`debug-20261130-184217.log`、`debug-20261201-134634.log`、`debug-20261202-095719.log`、`debug-20261202-164924.log`（目前這次啟動，仍在寫入）；`bat-scripts-20261126-211517.log`（11.4 MB，只看截止時間之後）、`bat-scripts-20261130-172631.log`（10.1 MB）、`bat-scripts.log`（3.6 MB，仍在寫入）。`debug-*.log` 只保留最近 10 個，2026-11-25～11-29 的 debug 日誌已輪替掉，回報區註明這段沒有覆蓋。`Crashes\\` 在 2026-11-25 之後只有 `settings.dat`、沒有 dump（開單時查過，再確認一次）。大檔用 `Select-String` / 分段讀，不要整檔載入。比對基準：T0892 回報區〈調查結論〉。"
  - "🔴 CI（可選，唯讀）：`gh run list -R gowerlin/better-agent-terminal --status failure --created '>=2026-11-25'`，失敗的 run 用 `gh run view <id> -R gowerlin/better-agent-terminal --log-failed` 看原因；🔴 每個 `gh` 都帶 `-R gowerlin/better-agent-terminal`，不得 rerun / cancel / dispatch 任何 workflow。"
  - "🔴 隱私（公開 repo，D176）：回報區不得貼權杖（`batcap.`、server token）、env 值、PTY 輸出內容、claude / codex / agy 對話內容、完整 session id（只寫前 8 碼）、使用者家目錄（寫 `<使用者資料夾>`）、客戶 / 專案真名（工作區名稱一律寫「工作區A / B …」）、網址中的客戶網域。引用日誌只摘訊息類別與必要欄位（時間、模組 tag、錯誤碼、數量），每類最多 3 行樣本並去識別。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。不開會耗 token 的 claude / codex / agy turn。"
---

# T1042 — 研究：每週日誌清查（PLAN-067 第 2 次）

## 研究目標

PLAN-067 每週清查一次 BAT 日誌，找出平常沒人看到的問題並提出改善計畫。上一次是 T0892（2026-11-25 00:37）。這段期間 BAT 發過多個預覽版（目前 helper `0.8.2-pre.3`），加入 Antigravity CLI（agy）分頁（PLAN-071）、終端跟到底（T1026）、追蹤中 Shift＋點擊開連結（T1030）、派工信任設定（T1037 / T1038）、面板 Worker 的 `CT_MODE`（T1039）等。

要回答：

1. 日誌中有沒有 **錯誤 / 例外 / 非預期警告**（依類別彙總：次數、第一次與最後一次時間、模組 tag、出現在哪個版本），哪些是 T0892 之前就有的、哪些是新出現的。
2. **期間新功能相關**的紀錄是否正常：agy 分頁（OSC 7501 `app=antigravity`、`agy-plugin` 回報、`agyOscVersionCheck`、派工信任）、升級接回 PTY holder（`[upgrade-interruption]`、`reattached`，對照 BUG-259）、塔台宣告還原（T0949 / T1025）、heartbeat / recovery、`[notify-hold]`、`[tower-question]`、`[helper-query]`。有沒有 recovery、孤兒清理、hello 協商失敗、Worker 回收失敗。
3. **版本與啟動**：每次啟動的版本號、啟動 / 結束方式（正常結束、升級、當機），升級是否都接回成功。
4. **記憶體**：目前 BAT 主行程、renderer、GPU、Terminal Server / holder 等程序的 WorkingSet / Private（唯讀，兩次取樣相隔幾分鐘）、holder 下的分頁數與 conhost 數；與 T0892 的數字比較，有沒有持續成長的跡象。
5. `bat-scripts.log`（含兩個輪替檔）：helper 派工 / notify / close-worker / answer 的失敗紀錄（exit 非 0、`RECOVERY_PENDING`、`WORKTREE_FAILED`、`LAUNCH_UNCONFIRMED`、`held-full`、逾時、`NOT_OWNER`），依 helper 與錯誤碼分組。
6. （可選）2026-11-25 之後 GitHub Actions 的失敗 run：哪個 workflow、原因類別、是否已由後續 run 修好、是否像偶發測試（BUG-249 / BUG-251 / BUG-252 一類）。

## 已知資訊

- 已知限制 / 已知問題不要當成新問題：BUG-214、BUG-259（見 `related`）；但幅度或頻率明顯變大要寫出來。
- T0892 判定為預期的：`[program-status] … probe seen, no reply (win32 ConPTY drops OSC replies)`、`[BUG-129] dispatch cwd outside the landing workspace` WARN、共用 conout Worker 的日誌在 Windows 看不到（server stderr 是 `ignore`）。
- 日誌位置與格式見 CLAUDE.md「Logging」與 `docs/agent-guide/logging.md`。

## 調查範圍

- 日誌檔（見 `memory_overrides` 第 3 條）。
- 程序唯讀查詢。
- 必要時讀 main 的原始碼判斷某條日誌是否預期（`git grep` / 讀檔，不改檔）。
- CI 失敗紀錄（可選，見 `memory_overrides` 第 4 條）。

## 研究指引

- 先用 `Select-String` 抓 `error|exception|fail|warn|uncaught|unhandled|crash|ENOENT|EPIPE|ECONNRESET|timeout|recovery|restart|exit code` 等關鍵字，依模組 tag 分組計數，再逐類判讀。
- 每一類給判定：**預期**（附依據：原始碼位置或 docs）／**既有問題**（T0892 之前就有，或已有 BUG 單）／**新問題**（需塔台決定是否開 BUG）。
- 新問題要寫：現象、出現次數與時間、可能影響、建議的下一步（開 BUG / 開 PLAN / 再觀察 / 補日誌）。
- 回報區照 T0892 的結構：〈調查結論〉（各問題一節）＋〈改善計畫〉（依影響排序，每項一個建議）。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態
DONE —— 六個研究問題都有答案。**沒有找到期間新功能（agy 分頁、派工信任、塔台宣告還原、終端跟到底、追蹤中開連結、面板 Worker `CT_MODE`）帶來的錯誤**；升級 4 次全部自動接回 holder。找到 2 項值得塔台決定是否開單的既有行為（不是回歸）與 3 項小問題。
- **session_id**：e971489d-8dc1-493a-87e0-54763d608919

**落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 PASS；C-3 不適用（`affects_files` 只有本工單）；C-2 工單沒有 `branch` 欄位（目前 `main`）。`CT_HOME` 未設（非 worktree）。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。`CT_MODE=yolo`。

### 互動紀錄
- 無提問（判讀都能由原始碼 / docs / Windows 事件記錄決定）。
- 唯讀遵守：只讀日誌（Python 逐行串流，不整檔載入）、`Get-Process` / `Get-CimInstance Win32_Process`（WorkingSet / Private / 執行緒 / handle / 執行檔目錄 / 命令列旗標）、`Get-WinEvent`（System 記錄的開關機事件 1074 / 6005 / 6006 / 6008 / 41）、`git grep` / 讀檔、`gh run list` / `gh run view --log-failed`（都帶 `-R gowerlin/better-agent-terminal`）。沒有結束 / 重啟 / 附加任何程序，沒改 Settings，沒呼叫 helper，沒 rerun / cancel / dispatch 任何 workflow。
- 暫存腳本放在 session scratchpad（不在 repo）。

### 調查結論

**範圍**：`debug-*.log` 11 個（2026-11-29 22:53Z → 2026-12-03 08:49Z，共 61,025 行）；`bat-scripts-20261126-211517.log`（截止時間之後）、`bat-scripts-20261130-172631.log`、`bat-scripts.log`，截止後合計 95,909 筆 JSON。日誌時間為 UTC。
- **覆蓋缺口**：2026-11-25 00:37 ～ 11-30 06:53（本地）的 debug 日誌已輪替掉（只保留最近 10 個檔，其中 3 個是升級時 `--installer-quit-request` 第二實例留下的 4 行檔），這段只有 `bat-scripts` 可看。見〈改善計畫〉3。
- `Crashes\`：2026-11-20 之後只有 `settings.dat`（12-02 寫入），**沒有 dump**。

#### 1. 錯誤 / 例外 / 警告（`[ERROR]` / `[WARN]` 全部，加關鍵字掃描）

| 類別（模組 tag） | 次數 | 時間（UTC） | 判定 |
|---|---|---|---|
| `[ERROR] [wsl-keepalive] holder for <distro> ended unexpectedly (exit code=1073807364 signal=null)` → `restarting holder … in 2000ms (attempt 1/5)` | 3 | 11-30 14:51:32、12-01 20:12:44、12-02 05:52:33 | **預期（但層級誤導）**：三次都是該檔最後兩行，時間與 Windows 事件 1074「使用者經 Explorer 啟動電源關閉」差 1–2 秒（本地 11-30 22:51:31、12-02 04:12:42、12-02 13:52:30）。`1073807364` = `0x40010004`（`DBG_TERMINATE_PROCESS`，關機 / 登出時系統結束主控台程序的結束碼）。`wsl.exe` 先被關機結束、BAT 隨後也被結束，重啟排程根本沒機會執行。來源 `electron/wsl-keepalive.ts:250`。見〈改善計畫〉4。 |
| `[WARN] [window-open] blocked file: URL` | 4（同一毫秒內） | 12-02 09:51:40 | **預期（守門擋下），來源未定**：`electron/navigation-guard.ts:92`（T0458，`window.open` 只放行 http(s)）。當時作用中分頁是 agy 塔台（滑鼠追蹤 `any`）。renderer 的 `window.open` 呼叫點只有 Settings 的退回路徑，終端連結都走 `shell.openExternal`，所以這 4 次應是某處 `<a target="_blank">`／Ctrl+點擊 `file:` 連結觸發的；使用者那次點擊沒有任何效果。只出現一次，列再觀察。 |
| `[WARN] [RemoteServer] Helper invoke denied: channel=terminal:notify / pty:write role=tower … reason=role-not-allowed` | 2＋2 | 12-02 14:01:50 | **預期（權限設計）**：agy 塔台分頁對兩個 Worker 分頁各跑一次 `bat-notify --submit "繼續"`，`bat-scripts.log` 同時刻 exit 1 `pty-write-Forbidden: role-not-allowed`。塔台權杖本來就不能寫 Worker 的 PTY（`electron/remote/helper-capability.ts:595`，`HELPER_CHANNEL_ROLES`）。屬 CT／agy 塔台的用法，BAT 擋下是對的。可提醒 CT：塔台不能用 `bat-notify` 推 Worker。 |

- 沒有：`uncaught` / `unhandled` / `crash` / `render-process-gone` / `unresponsive` / `did-fail-load` / `EPIPE` / `ECONNRESET` / GPU 掉線 / 剪貼簿錯誤（`paste failed`、`clipboardReadFailed`、`Image too large` 都是 0）。
- **T0892 的兩個既有問題確認已修**：BUG-217（`[ct-overview]` YAML 錯誤）本期只有 1 行、單行、不含原文（12-03 05:01:21 `… unknown escape sequence at line 26, column 80`），4 秒後 `summary error cleared`；BUG-216（剪貼簿大圖）本期 `[clipboard] has-image` 只看 MIME 類型，沒有大圖錯誤。
- 仍在、判定預期：`[program-status] … probe seen, no reply (win32 ConPTY drops OSC replies)` 123 行（T0811）。`[BUG-129] dispatch cwd outside the landing workspace` 本期 0 行。

#### 2. 期間新功能相關紀錄

| 項目 | 觀察 | 判定 |
|---|---|---|
| agy 分頁 | `[agy-version] … (probed / cached)` 29 行；agy 塔台 `set-role … ptyAgent=antigravity-cli agent=antigravity-cli` 9 次、`hooks=ok (plugin, set 1)`、`agent-menu=ok`、`tower-contract … status=match`；`[tower-cards] … card added source=osc` 有出現 | 正常 |
| agy plugin | 11-29 23:21 起某 agy 分頁 `hooks=none (agy-plugin-missing)`；11-30 00:30:50 `[agy-plugin] install result=ok exit=0`；之後同一分頁仍 `none`（2 次） | 預期：plugin 要在 agy 新 session 才載入（T1015） |
| agy 派工信任（T1037） | `[agent-command] agy trust id=… trusted=cwd` 20 次，無錯誤 | 正常 |
| codex 派工信任（T1038） | 本期沒有 codex 派工紀錄 | 無資料 |
| 升級接回 PTY holder | 4 次升級（11-30：`0.8.1-pre.8→pre.9`、`pre.9→0.8.2-pre.1`、`pre.1→pre.2`、`pre.2→pre.3`）全部 `[installer-quit] … PTY holder kept` → `[terminal-server] N live PTYs on the PTY holder the installer kept — reconnecting without the Recovery prompt` → `[upgrade-interruption] reattached: … reattached-ptys=2 / 5 / 10 / 6 holder-version=0.8.1-pre.8`；`ended-ptys=0 agent-tabs=0` | 正常。holder 一直是 `0.8.1-pre.8` 那個（設計如此，升級不換 holder）。 |
| 塔台宣告還原（T0949 / T1025） | 每次接回：`[tower-role] restored: … (Terminal Server PTY list)` 4 / 5 / 5 個 → `window loaded: sent N` → `window ready: sent N` → renderer `resync: main sent N` → 每個塔台 `role=tower → unchanged title=…` | 正常（T1025 的 resync 有生效） |
| BUG-259 | 本期 `set-role … agent=none` 6 次，但那是塔台呼叫 `--set-role` 時沒帶 `--agent`（`electron/terminal-role.ts:250` 記的是 hint），不是 BUG-259 的現象；日誌看不出 BUG-259 是否再發生 | 無新資料 |
| 重建的 Worker 分頁（T1010） | `[panel-dispatch] pty:create id=… saved helper Worker → restricted (tower-gone)` 7 次，都在升級接回後 | **預期（無作用）**：其中至少 2 個 id 同時在 `helper-cap kept restored` 清單裡（PTY 還活著），`pty:create` 回 `created: false`，新 env 不會套用；`electron/handlers/pty.ts:124` 在建立前就記決定，所以日誌看起來像把活著的 Worker 降級。見〈改善計畫〉5。 |
| heartbeat / recovery | `late pong` / `handleServerDeath` / `re-fork` / `recovery` / `interrupted` 全部 0 | 正常 |
| hello 協商 | 0 行（本機走 IPC；接回走 TCP port 但沒有失敗訊息） | 預期 |
| `[notify-hold]` | 879 行：`held` 48、`sent` 147、`atomic closed` 18（`cause=enter` 17、`cause=timeout kept=0` 1）、`dropped` / `held-full` 0 | 正常 |
| `[tower-question]` / `[helper-query]` | 138 / 202 行，`NOT_OWNER` 0 | 正常 |
| `[close-worker]` | 排程成功 389（bat-scripts）；`NOT_FOUND` 15，都是塔台對已回收的 Worker 重送 | 預期 |

#### 3. 版本與啟動

| debug 檔 | 啟動（UTC） | 版本 | 啟動方式 | 結束方式 |
|---|---|---|---|---|
| `20261130-065323` | 11-29 22:53 | `0.8.1-pre.8`（上次 `pre.6`，`upgrade-interruption none`） | 新 holder | 安裝程式（holder 保留） |
| `20261130-083022` | 11-30 00:30 | `0.8.1-pre.9` | 接回 2 PTY | 安裝程式（holder 保留） |
| `20261130-111259` | 03:12 | `0.8.2-pre.1` | 接回 5 PTY | 安裝程式（holder 保留） |
| `20261130-172631` | 09:26 | `0.8.2-pre.2` | 接回 10 PTY | 安裝程式（holder 保留） |
| `20261130-184217` | 10:42 | `0.8.2-pre.3` | 接回 6 PTY | **Windows 關機**（14:51） |
| `20261201-134634` | 12-01 05:46 | `0.8.2-pre.3` | 孤兒清理（5 PTY）＋新 holder | **Windows 關機**（20:12） |
| `20261202-095719` | 12-02 01:57 | `0.8.2-pre.3` | 孤兒清理（4 PTY）＋新 holder | **Windows 關機**（05:52） |
| `20261202-164924` | 08:49 | `0.8.2-pre.3`（`update-check latest=v0.8.2-pre.3`） | 孤兒清理（4 PTY）＋新 holder | 執行中 |

- 另 3 個 4 行檔：升級時的 `--installer-quit-request` 第二實例（`second instance: handed off to the running BAT, skipping startup`），預期。
- 升級時主行程停約 25 秒（例 09:24:03 → 09:26:31 是 2.5 分鐘，含安裝），接回都成功。
- **Windows 關機（新觀察，既有行為）**：本期最後 3 次結束都是使用者關機，BAT 沒有走 quit（沒有 `[quit] flushed` / `saved profile snapshot`），holder 與所有 shell 一起被系統結束。下次啟動同版 → 只做孤兒清理：`[claude-session] dropped restored … (no surviving Terminal Server)` 5 / 4 / 4 筆、`[helper-cap] dropped restored` 同數，**不顯示升級說明、也不把 agent 分頁列進「被中斷的 agent 分頁」**（符合 `detectUpgradeInterruption` 的設計：同版只有孤兒 = 當機，不觸發）。Windows 事件記錄 11-25 ～ 12-02 每晚都有一次關機（共 8 次），所以這是每天發生的路徑。原始碼沒有處理 Windows 的 `session-end`／`WM_ENDSESSION`（`git grep` 0 筆）。見〈改善計畫〉1。

#### 4. 記憶體（唯讀查詢，2026-12-03 16:52:32–16:55:53 本地，4 次取樣；本次啟動 12-02 16:49 起約 24 小時）

| 程序 | 取樣 1（16:52:32） | 取樣 3（16:54:12） | Peak WS | 執行緒 / handle | T0892（14.3 h） |
|---|---|---|---|---|---|
| 主行程 | WS 190.6 / Private 115.3 MB | 191.5 / 116.5 MB | 222.1 MB | 42 / 1275 | 172–183 / 110–120 MB，Peak 671 MB |
| renderer | 375.3 / 315.5 MB | 358.3 / 299.7 MB | 430.6 MB | 33 / 452–456 | 349–352 / 288–292 MB，Peak 389 MB |
| GPU | 153.2 / 521.9 MB | 147.3 / 532.4 MB | 159.7 MB | 41 / 678–683 | 152–154 / 658–692 MB |
| network utility | 50.8 / 11.7 MB | 同 | 51.0 MB | 17 / 326 | 50.7 / 11.7 MB |
| crashpad | 41.9 / 9.1 MB | 同 | 42.0 MB | 6 / 169 | 41.9 / 9.1 MB |
| **holder**（`bat-pty-holder.exe`，目錄 `24.22.2-64051e19a13b`，命令列含 `--max-semi-space-size=1`） | 98.6 / **67.6 MB** | 99.0 / 67.9 MB | 108.5 MB | 15–16 / 399 | 112–115 / 82–85 MB（8 分頁） |
| holder 子程序 | 6 × `bash.exe` ＋ 6 × `conhost.exe`，WS 合計 90.2 MB | 90.5 MB | | | 8 ＋ 8，120.2 MB |

取樣 4（16:55:53，距取樣 1 約 3.3 分鐘）：主行程 188.4 / 113.6 MB；renderer 296.1 / **238.7 MB**（GC 後回落約 77 MB）；GPU 147.3 / 532.4 MB；holder 99.5 / 68.2 MB、執行緒 17、handle 418，子程序變成 7 × `bash.exe` ＋ 7 × `conhost.exe`（期間多開了 1 個分頁，WS 合計 105.0 MB）。三個量化程序在 3 分鐘內沒有單向成長；renderer 的 Private 在 239–316 MB 間隨 GC 擺動。

- 本次啟動共建立 37 個 PTY（`pty:create … → Terminal Server`），26 個 helper 派工的 Worker，存活 6 個 shell；conhost 數 = shell 數，結束的 PTY 都有釋放（T0889 / T0983 照常）。
- **與 T0892 比較**：holder 6 分頁 67.6 MB Private（每分頁約 11 MB），T0892 8 分頁 82–85 MB（約 10.5 MB／分頁），同一量級；Peak WS 108.5 MB 對 24 小時、37 次開關分頁。主行程 Peak WS 從 671 MB 降到 222 MB（BUG-216 修正後沒有大圖解碼）。renderer 比 T0892 多約 +25 MB Private（執行時間長 10 小時、工作區與分頁數不同，無法直接比）。GPU Private 比 T0892 低。**沒有持續成長的跡象**，但同樣只有幾個取樣點，算不出斜率（T0892 建議 3 未做）。

#### 5. `bat-scripts.log`（截止後 95,909 筆）

| 類別 | 次數 | 時間（UTC） | 判定 |
|---|---|---|---|
| `bat-hook report-hook` `failed` `CONNECT_FAILED`（`post-tool-batch` 61、`user-prompt-submit` 2、`stop` 1） | 64 | 49 筆在 11-30 09:24–09:26、2 筆 03:12、1 筆 10:41（**都在升級時主行程停止的空檔**，`durationMs` 4–8 = 連線被拒）；3 筆 11-25 07:44–07:45（`durationMs` ≈ 1000，連線逾時，同 T0892 的主行程忙碌型）；9 筆 11-27 04:40 ～ 11-28 07:11（4–5 ms 被拒，debug 日誌已輪替，推測同為升級空檔：期間發了 `0.8.0-pre.8` ～ `0.8.1-pre.6` 共 9 版） | **預期（設計如此）**：holder 保留時 claude 繼續跑，主行程不在就收不到 hook；hook 靜默失敗。影響：空檔內的 blocked／回合狀態遺失，接回後的狀態可能不準，直到下一個 hook。比 T0892（2 筆）多是因為本期升級 4 次以上。 |
| `bat-notify` exit 1 `connect-failed` | 1 | 11-30 09:25 | **值得注意**：一個 Worker 在升級空檔內送完成通知，失敗（塔台沒被叫醒）。見〈改善計畫〉2。 |
| `bat-mcp tool-call` `CONNECT_FAILED` | 7 | 6 筆 11-29 13:56–14:12（`bat_list_terminals`）、1 筆 11-30 09:26（升級空檔） | 11-29 那 6 筆無法判讀（debug 日誌已輪替；連線被拒 6–7 ms，表示當時沒有 BAT 在聽） |
| `bat-terminal --close-worker` exit 3 `NOT_FOUND` | 15 | 11-24 → 12-02 | 預期：對已回收的 Worker 重送 |
| `bat-terminal` exit 1 `close-worker-without-notify-id` | 4 | | 預期：呼叫端漏帶參數 |
| `bat-notify` exit 1 `ask-invalid-input`（stdin 不是 JSON） | 10 | 11-26 → 12-03 | 預期：Worker 用法錯誤，之後重送成功（`tower-question` answered 正常） |
| `bat-notify` exit 1 `no-message` | 4 | | 預期：用法錯誤 |
| `bat-notify` exit 1 `pty-write-Forbidden: role-not-allowed` | 2 | 12-02 14:01:50 | 預期（見 1.） |
| `bat-notify` exit 1 `pty-write-Forbidden: target-not-bound` | 1 | 11-29 06:10 | 預期：目標不是綁定的塔台 |
| `bat-notify` exit 1 `pty-write-pty-not-found` | 1 | 11-27 12:52 | 預期：目標分頁已關 |
| `remote-server report-hook NOT_FOUND`、`bat-mcp bat_get_state NOT_OWNER` | 各 1 | 11-27 | 預期 |
| `RECOVERY_PENDING` / `WORKTREE_FAILED` / `LAUNCH_UNCONFIRMED` / `held-full` / helper 逾時 | 0 | | — |
| 派工 | `terminal-created` 404、`wait-started` 404 全部 `agentStarted=true`；`worktree-status` 61 全部 OK | | 正常 |

- `bat-scripts.log` 的 `invoke` 事件只記 env 的名稱與非機密值（`BAT_REMOTE_PORT`、終端 id、`BAT_USER_DATA` 等），**沒有權杖**（`batcap.` 0 筆）。
- 日誌量：debug 日誌最大宗仍是 `[RemoteServer] Helper authenticated / disconnected`（authenticated 13,492 行，約 22%；兩者合計約 44%，T0892 為 42%）。

#### 6. GitHub Actions（2026-11-25 之後失敗的 run，共 3 個）

| run | workflow | 原因 | 判定 |
|---|---|---|---|
| 45621864786（11-25 13:16Z） | Desktop build (no release) | `verify-packaged-native.test.mjs`〈reads an app.asar written by @electron/asar〉 | 既有、已結案：BUG-223（偶發讀到全 NUL，T0924 修正，CLOSED）；之後 desktop build 都成功 |
| 46028794605（11-27 15:52Z） | Linux acceptance (manual)，`ct/T0961` | `t0961-restart-hidden-cursor` B1 / B3 FAIL | 預期：T0961 刻意對 `0.8.1-pre.1`（沒有 T0957 的版本）跑的基準，T0961 回報區記為「failure，預期」；同一秒另一個 run 成功 |
| 46285098583（11-29 16:37Z） | Pages | `releases.md (11:171): Element is missing end tag`（VitePress／Vue 編譯） | 已修好：下一次 Pages（11-30 03:09Z）起都成功；`v0.8.1-pre.8` 更版重點的網站更新晚了約 10.5 小時。不像偶發測試，是內容格式問題（release notes 裡有 Vue 會當成標籤的文字） |

- 沒有新的偶發測試（BUG-249 / 251 / 252 型）失敗；`tests.yml`（發版 Test gate）本期沒有失敗紀錄。

### 改善計畫
（依影響排序，每項一個建議；都不是本期新功能的回歸）

1. **Windows 關機後 agent 分頁無法一鍵恢復（建議開 PLAN 或 BUG，中）**：每晚關機都會走這條路，claude session id 在下次啟動被丟掉（`dropped restored … no surviving Terminal Server`），同版不觸發升級說明、也不列「被中斷的 agent 分頁」，使用者要自己找 session。建議方向擇一，交塔台裁示：(a) 處理 Windows `BrowserWindow` 的 `session-end`（或 `WM_QUERYENDSESSION`），比照 `--installer-quit-request` 先寫一份結束紀錄（結束的 PTY、claude session），下次啟動經 `InterruptedAgentsStore` 列出（新 `cause`，例如 `shutdown`）；(b) 不處理關機訊息，改為啟動時孤兒清理若有 `claude-sessions.json` 的項目，就列進被中斷清單。(a) 也能讓關機時做 flush-save。需先實機確認 Electron 45 在 Windows 關機時 `session-end` 有沒有足夠時間寫檔。
2. **升級空檔的 helper 連線失敗（建議開 BUG，低～中）**：holder 保留讓 Worker 在主行程重啟的 25 秒～2.5 分鐘內繼續跑，這段時間 `bat-notify` 完成通知（本期 1 筆）與 hook 回報（本期約 52 筆）都直接失敗。建議 `bat-notify`（以及 `bat-terminal` 的寫入類呼叫）在 `CONNECT_FAILED`（連線被拒）時短暫重試（例如最多 60–90 秒、指數退避），hook 維持靜默失敗但可考慮接回後補一次狀態查詢。注意 helper 的 exit code 契約不能變。
3. **debug 日誌保留不到一週（建議小修，低）**：只留 10 個檔，升級頻繁時（11-30 一天 4 次升級 = 4 個正常檔＋3 個 4 行的第二實例檔）一週清查就有 5 天看不到。建議：第二實例 / `--installer-quit-request` 不開新的 debug 檔（或寫進 `bat-scripts.log`），或改成依天數 / 總大小保留（例如 14 天或 50 MB）。
4. **`[wsl-keepalive]` 關機時記 ERROR（小修，低）**：exit code `0x40010004` 是關機 / 登出結束程序，記成 ERROR 並排程重啟會讓清查誤判；建議這個結束碼降為 LOG 並寫出「session ending」。可併入 1。
5. **重建 Worker 的決策日誌（小修，低）**：`[panel-dispatch] … → restricted (tower-gone)` 在 PTY 仍存活（`created: false`）時也會記，看起來像把活著的 Worker 降級。建議在 `createWithResult` 之後補記 `created=false (unchanged)`，或只在真的建立時記決定。可併入其他單。
- 再觀察（不開單）：`[window-open] blocked file: URL`（本期 1 次 4 行，來源未定，再出現時查當時開著的面板）；記憶體趨勢仍缺定時取樣（T0892 建議 3），如要回答「會不會隨時間成長」，可開小型觀察單每小時唯讀取樣 holder / renderer / GPU 的 Private。
- 給 CT 的提醒（非 BAT 問題）：塔台不能用 `bat-notify` 寫 Worker 分頁（12-02 agy 塔台試了 2 次被擋）；Pages 的 release notes 要避開 Vue 會當成標籤的文字。

### 遭遇問題
- debug 日誌 2026-11-25 ～ 11-29 已輪替，11-27 ～ 11-29 的 `bat-scripts` 失敗只能推測（見 5.）。
- BAT 日誌沒有記憶體紀錄，只能用幾個當下取樣比較。
- 本單是唯讀研究，沒有建置 / 測試關卡；沒有產品 commit。

### 回報時間
2026-12-03T16:56:07+08:00
