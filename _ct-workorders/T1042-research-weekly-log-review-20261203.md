---
schema_version: 1
schema_kind: workorder
id: T1042
title: "研究：每週日誌清查（PLAN-067 第 2 次）：2026-11-25 之後的 BAT 日誌、程序記憶體與 CI 失敗紀錄（唯讀）"
type: research
status: PENDING
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: S
created_at: "2026-12-03T16:47:40+08:00"
updated_at: "2026-12-03T16:47:40+08:00"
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

### 互動紀錄

### 調查結論

### 改善計畫
