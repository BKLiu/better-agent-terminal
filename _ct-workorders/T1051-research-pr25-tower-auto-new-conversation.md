---
schema_version: 1
schema_kind: workorder
id: T1051
title: "研究：外部 PR #25（塔台自動換新對話 `--new-conversation`）只當參考，比對 BAT 規則與給 CT 的提案，提出自行實作的設計與拆單"
type: research
status: TODO
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-06T20:51:17+08:00"
updated_at: "2026-12-06T20:51:17+08:00"
depends_on: []
related:
  - "外部 PR `gowerlin/better-agent-terminal#25`（branch `feat/tower-auto-new-conversation`，41 檔、+3981 / −24）；使用者裁示「參考作法，而不是直接合併」（D701）"
  - "CT HANDOVER：BMad-Guide `_ct-workorders/_handover-2026-12-06-bat-tower-auto-new-conversation.md`；BAT 回覆 `_ct-workorders/_reply-2026-12-06-bat-tower-auto-new-conversation.md`（§3 介面提案、異議 1～3、追記 18:11 / 18:34）；D697 / D698 / D699"
  - "CLAUDE.md「塔台等使用者回答時保留 Worker 通知」（`NotifyHoldController`）、「塔台分頁標題」（`--set-role`、契約 v2 閘門）、「blocked 狀態偵測」、「BAT hooks 狀態」、「helper 唯讀查詢 channel」、「遠端 Tower 通知」（`HELPER_CHANNEL_ROLES`）、「BAT MCP shim」（全唯讀）"
affects_files:
  - _ct-workorders/T1051-research-pr25-tower-auto-new-conversation.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀研究：只能寫本工單檔（`git commit --only _ct-workorders/T1051-research-pr25-tower-auto-new-conversation.md`）。不改產品程式、不改 `_ct-workorders/_*` 檔。不切分支、不 checkout PR、不 merge / cherry-pick、不 push。"
  - "🔴 讀 PR 只用唯讀指令：`gh pr view 25 -R gowerlin/better-agent-terminal`、`gh pr diff 25 -R gowerlin/better-agent-terminal`（輸出寫到 session scratchpad 再讀）；`gh` 一律帶 `-R gowerlin/better-agent-terminal`。🔴 不在 PR 留言、不 review、不改 label、不關閉 PR（對外動作由使用者決定）。"
  - "🔴 不執行 PR 的程式碼（不 build、不跑它的測試）：只讀 diff。"
  - "🔴 隱私（公開 repo，D176）：回報區稱「外部作者」，不寫 GitHub 帳號；不貼權杖、env 值、家目錄（寫 `<使用者資料夾>`）。引用 PR 程式碼只引必要的幾行。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1051 — 研究：外部 PR #25（塔台自動換新對話）只當參考

## 研究目標

外部作者依使用者要求，把候選 #1「塔台自動換新對話」開成 PR #25。使用者裁示：**參考 PR 的作法，不直接合併**（D701）。本單讀 PR 的 diff，對照 BAT 現有規則與 BAT 已回覆 CT 的提案，寫出 BAT 自己實作的設計與拆單建議。

要回答：

1. **PR 的作法摘要**：流程（`--new-conversation` → 等閒置 / 冷卻 → 倒數橫幅 → 送 `/clear` → 等 `SessionStart` 新 session id → 送 `/control-tower`）、`swapHold`（或同等機制）怎麼保留 Worker 通知、何時放出；設定項、IPC / helper channel、MCP 變更、UI 元件；新增模組 `electron/tower-new-conversation.ts` 的狀態機。
2. **和 BAT 給 CT 的提案的差異**（回覆稿 §3、異議、追記）逐項列表，每項寫「採用 PR / 採用提案 / 另議」與理由。至少涵蓋：
   - exit code：PR 是 `0` / `3` NOT_FOUND / `10` DISABLED / `11` UNSUPPORTED / `12` COOLDOWN / `13` IN_PROGRESS / `1`；提案是 `0` / `13` ALREADY_SCHEDULED / `11` DISABLED / `12` NOT_ELIGIBLE / `1`。CT 只分 `0`、`13`、其他（`13` 一律「已在排程、不重送」）——PR 的 `13` 語意是否相容、要不要改成提案。
   - stdout 契約（提案：最後一行 `  new-conversation: scheduled (countdown <秒>s, source <settings|tower>)`）。
   - `bat_whoami` 的 `towerAutoNewConversation: { enabled, contextThresholdPct, idleMinutes, countdownSeconds }`（D699 承諾：`contextThresholdPct` 以生效 auto-compact 視窗為 100%、名稱與整數 5～95 範圍不變）。
   - 通知保留的解除條件（Q-5：以同分頁新的 `--set-role tower` 為準，不是只看 `SessionStart`）。
   - 異議 2（「打字可取消」未證實 → 倒數橫幅的取消鈕）、異議 3（送 `/clear` 前另確認塔台不是 `blocked`）。
   - Q-6（只送 `/control-tower`、不附加文字）、Q-7（`--now` 跳過閒置與冷卻、倒數照跑）、Q-8（不升 `bat_contract`）。
3. **和 BAT 不變式的衝突或風險**（逐條對 CLAUDE.md 小節）：`NotifyHoldController` 既有規則（T0788 / T0904 / T0965 / T0968 / T1021，`notify-hold.test.ts` 不改）、`HELPER_CHANNEL_ROLES` 權限預設拒絕、BAT MCP 全唯讀（`bat-mcp.mjs` 的改動是否只加唯讀欄位）、`registerHandler` 執行期不驗參數、`pty:write` `{ auto: true }`、使用者輸入取消的判斷（`isTerminalAutoReply`）、headless parity、proxied channel、`Dialog` / Esc 規則（若有對話框）、i18n 三語、`settings.json` 整份 `save()`、detached 視窗。PR 改到的既有測試（`terminal-attention.test.ts`、`terminal-blocked-state.test.ts`、`tower-role-restore.test.ts`、`helper-capability*.test.ts`、`headless-parity.test.ts`、`proxied-channels-binding.test.ts`）各改了什麼、是否放寬既有守門。
4. **可直接參考 / 要改寫 / 不採用**的部分（以檔案或函式為單位）。
5. **推薦設計與拆單**：每張實作單的範圍、`affects_files`、驗收（含 `npm run typecheck` = 0、`npm run typecheck:electron` = 0、相關單元測試、要不要實機驗收）、是否 worktree 隔離、是否要先通知 CT（介面若和回覆稿不同）。附 CLAUDE.md 與 `docs/agent-guide/` 要新增的小節大綱（CLAUDE.md 只寫 3～12 行，T0595）。
6. **給 CT 的介面定稿草案**：一張表（指令、參數、exit code、stdout 最後一行、`bat_whoami` 鍵），塔台會拿去通知 BMad-Guide 塔台。

## 已知資訊

- PR 描述：預設關閉；設定 context 門檻 25（5～95，只存不判斷）、閒置等待 30 分（1～240）、倒數 60 秒（5～600），超出範圍在 UI / store / config reader / IPC 各層拒絕；只對已宣告契約 v2、hooks 正常的 Claude 塔台分頁本身；拒絕 Codex / Antigravity / Worker / shell 分頁；送 `/clear` 前檢查設定仍開啟、資格、沒有進行中回合 / 提示 / 選單 / 草稿、視窗可送 Enter、PTY 連續安靜 5 s；等待與倒數期間任何使用者輸入或橫幅取消鈕會取消。
- 候選文件（使用者本機 `D:/Downloads/2026-12-06-upstream-merge-candidates.md`）有候選 #1 的原始描述，可對照。

## 調查範圍

- PR #25 的描述與 diff（唯讀）、BAT 原始碼與 docs（只讀）、上列 HANDOVER / 回覆稿。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）
