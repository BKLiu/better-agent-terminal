---
schema_version: 1
schema_kind: workorder
id: T1053
title: "塔台自動換新對話 A：主機端控制器、swapHold、helper `--new-conversation`、權限、`bat_whoami` 欄位（參考外部 PR #25，自行實作）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: L
created_at: "2026-12-06T21:04:26+08:00"
started_at: "2026-12-06T21:05:48+08:00"
updated_at: "2026-12-06T21:05:48+08:00"
depends_on: []
related:
  - "研究 T1051（PR #25 參考審查）〈二〉差異表、〈三〉不變式、〈四〉可參考清單、〈五〉設計要點與拆單 A、〈六〉介面定稿；D701 / D702 / D704（U-133：A）"
  - "CT HANDOVER 回覆稿 `_ct-workorders/_reply-2026-12-06-bat-tower-auto-new-conversation.md`（§3 提案、異議、追記 D699）"
  - "外部 PR `gowerlin/better-agent-terminal#25`（只當參考：`gh pr diff 25 -R gowerlin/better-agent-terminal`）"
  - "CLAUDE.md「塔台等使用者回答時保留 Worker 通知」「塔台分頁標題」「blocked 狀態偵測」「BAT hooks 狀態」「helper 唯讀查詢 channel」「遠端 Tower 通知」「BAT MCP shim」「用量限制自動繼續」（設定讀取與 `pty:write` `{ auto: true }` 範本）"
affects_files:
  - electron/tower-new-conversation.ts
  - src/types/tower-new-conversation.ts
  - electron/notify-hold.ts
  - src/types/notify-hold.ts
  - electron/handlers/pty.ts
  - electron/pty-manager.ts
  - electron/main.ts
  - electron/remote/headless-entry.ts
  - electron/remote/helper-capability.ts
  - electron/remote/protocol.ts
  - electron/remote/path-aware-channels.ts
  - electron/terminal-query-handlers.ts
  - scripts/bat-terminal.mjs
  - scripts/bat-mcp.mjs
  - src/types/index.ts
  - electron/__tests__/
  - electron/remote/__tests__/
  - scripts/__tests__/
  - docs/agent-guide/tower-new-conversation.md
  - docs/agent-guide/README.md
  - CLAUDE.md
  - _ct-workorders/T1053-feat-tower-new-conversation-host.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1053` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。合併由塔台另開合併工單。"
  - "🔴 外部 PR #25 只當參考（D701）：可以讀 diff、照它的結構重寫，**不得** cherry-pick / merge / apply PR 的 patch，也不在 PR 上留言或做任何對外動作。程式裡不留外部分支的決策編號（PR 的 `D1287` 等）與 `LocalTuning` 字樣。"
  - "🔴 先讀 T1051 回報區〈二〉〈三〉〈四〉〈五〉〈六〉當設計依據。介面以〈六〉為準（= 回覆稿提案＋相加差異），CT 依它撰寫，不得單方更改：exit `0` 已排程（stdout 最後一行 `  new-conversation: scheduled (countdown <秒>s, source <settings|tower>)`）/ `13` `ALREADY_SCHEDULED`（該分頁已有任何未結束的排程或換新，含倒數中；不重設倒數；`clear-timeout` 與 hold 已放的 `failed` 不算）/ `11` `DISABLED` / `12` `NOT_ELIGIBLE <原因>`（`not-contract-tower`、`not-claude`、`hooks-not-ok`、`cooldown`、`no-window`）/ `3` `NOT_FOUND` / `1`（舊 BAT、用法錯、連線失敗、Worker / 受限分頁 `Forbidden`）；stderr `new-conversation: <CODE>`。`bat_whoami` 的 `towerAutoNewConversation: { enabled, contextThresholdPct, idleMinutes, countdownSeconds }` 只給已宣告塔台，`enabled: false` 也回數字；`contextThresholdPct` 整數 5～95、預設 25，語意 = 生效 auto-compact 視窗為 100%、和 status line `used_percentage` 同基準、BAT 只存不判斷（D699，MCP 工具描述與 docs 寫明）。"
  - "🔴 狀態機（T1051〈五〉）：`waiting-turn` → `waiting-idle`（`--now` 跳過）→ `countdown` → 送 `/clear` 前守門（設定仍開、資格、無回合、非 `blocked`、選單沒開、沒有草稿、PTY 安靜 5 s、有視窗可送 Enter；任一不符 → **取消**）→ `clearing`（開 swap hold）→ `waiting-draft` → `starting`（送 `/control-tower`，不附加文字）→ `waiting-declare`（收到 `user-prompt-submit` 只推進，hold 不放）→ **同一 PTY 新的 `--set-role tower`** 才放行、記冷卻起點（Q-5）。`clearing` 逾時 30 s → `clear-timeout`（放 hold，**不做**晚到 session 變化的自動補送）；`/clear` 成功後的失敗保留 hold。停滯出口：`waiting-declare` 超過 120 s 或 `failed` 且 hold 還在 → 發一次事件（給 B 單的橫幅 / 系統通知），此時「📨 待送」的「立即送出」可結束 swap hold；其他階段不可跳過；不設自動送出（D228）。冷卻與控制器自己的計時用單調時鐘；狀態事件帶 `remainingMs`，不讓 renderer 拿主機時間比。"
  - "🔴 不變式：`electron/main.ts` 的 `NotifyHoldController` `emitKeypress` **不改**（PR 改了回傳值，不採用）；新功能的送出檢查用控制器的 `canDeliver`。`notify-hold.test.ts` 既有斷言不改（只能新增測試）。`swapHold` 在 `reasonFor` 與 `headHold` 的順序一致（都排在提示原因之後）。`authorizeHelperInvoke` 的 `terminal:new-conversation` 白名單要包含 `now` 與 `countdownSeconds`（整數 5～600；PR 漏了 → `--countdown` 被擋），並加一個「helper 實際送出的 payload 經過 `authorizeHelperInvoke`」的整合測試。`terminal:new-conversation` 只給 `tower`；`-list` / `-cancel` 不進 `HELPER_CHANNEL_ROLES`、handler 另拒 `ctx.helper`。`tower-role-restore.test.ts` 的 source guard 維持**逐字**比對（更新成新區塊，不改成寬鬆正則）。BAT MCP 維持全唯讀（只多 `bat_whoami` 欄位與描述）。`/clear`、`/control-tower` 的文字由主行程寫、Enter 走 `{ auto: true }`，都不算使用者輸入；取消只看真的使用者輸入（`fromUser && !isTerminalAutoReply`）、取消鈕、新回合、session 改變、PTY 結束 / 重建、recovery。headless 與本機共用控制器；設定每次要求與送 `/clear` 前重讀（比照用量限制自動繼續），範圍外的值用預設。日誌 `[tower-new-conv]` / `[notify-hold] swap-hold` 只記 id、階段、原因、秒數，不記輸入內容。"
  - "🔴 本單只做主機端與 helper（T1051 拆單 A）。畫面（Settings 區塊、倒數橫幅、縮圖、renderer store、三語文字、「📨 待送」原因文字）是 B 單，本單不做；但 B 需要的型別、channel（`-list` / `-cancel` / 狀態事件）、preload 不需要的部分不要先寫。設定鍵與預設值寫在 `src/types/index.ts`（`AppSettings`）與主機讀取函式，讓 A 單合併後可用手改 `settings.json` 開啟測試。"
  - "🔴 驗證：新增 / 更新單元測試（控制器各階段與取消來源、`13` 語意、`waiting-declare` 只被同 PTY 新 `--set-role tower` 放行、停滯出口、權限層整合、helper exit code 與 stdout / stderr、whoami 欄位、headless parity、proxied 例外表）；worktree `npm ci`；`npm run test:unit`（附數字）、`npm run test:legacy`；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。🔴 不回歸（R-G003）：`notify-hold*`、`terminal-blocked-state*`、`terminal-attention*`、`tower-role-restore*`、`helper-capability*`、`headless-parity`、`proxied-channels-binding`、`bat-mcp*`、`bat-terminal*` 相關測試逐一核對，回報區列〈相關通過案例〉。e2e 不必做（C 單實機驗收）；可行時以隔離實例跑一次 `--new-conversation --now --countdown 5` 的 exit code 檢查（🔴 不碰使用者正在用的 BAT 與塔台分頁）。"
  - "🔴 文件（T0595）：新增 `docs/agent-guide/tower-new-conversation.md`（大綱照 T1051〈五〉，畫面一節留給 B 單補）、`docs/agent-guide/README.md` 索引、CLAUDE.md 新小節「塔台自動換新對話（T1053）」8～10 行（契約、只對自己分頁、swapHold 放行條件、不自動送出、`emitKeypress` 與 `notify-hold.test.ts` 不改、唯一實作位置、連到 docs）；不改既有 `##` 標題。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）：不寫外部作者帳號。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1053 — 塔台自動換新對話 A：主機端與 helper

## 背景

CT HANDOVER（D697）：CT 判斷能不能換新對話，BAT 負責怎麼換。外部作者把候選 #1 開成 PR #25；使用者裁示只參考、不直接合併（D701）。T1051 審查 PR：架構可大量參考，但 `--countdown` 被權限層擋掉、改到既有 Worker 通知的 `emitKeypress`、exit code 與通知放行時機和已交給 CT 的提案不一致。U-133：A（D704）→ 依 T1051 拆三張單，本單是 A（主機端＋helper），之後 B 畫面、C 實機驗收。

## 驗收

- [ ] 控制器與狀態機照 T1051〈五〉；送 `/clear` 前守門不符一律取消；swap hold 只由同 PTY 新的 `--set-role tower` 放行，停滯出口可「立即送出」，不自動送出
- [ ] helper `--new-conversation [--now] [--countdown <秒>]` 的 exit code / stdout / stderr 照 T1051〈六〉；`--countdown` 經過權限層可用（整合測試）
- [ ] `bat_whoami` 的 `towerAutoNewConversation` 欄位與 D699 語意；MCP 仍全唯讀
- [ ] `emitKeypress`、`notify-hold.test.ts` 既有斷言、`tower-role-restore` 逐字 source guard 都沒有放寬；〈相關通過案例〉
- [ ] 單元測試、`test:unit` / `test:legacy`、`vite build`、兩個 typecheck = 0
- [ ] docs 新檔＋索引＋CLAUDE.md 新小節；回報區列出給 B 單用的型別、channel、事件形狀

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）
