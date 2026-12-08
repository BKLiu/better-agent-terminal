---
schema_version: 1
schema_kind: workorder
id: T1072
title: "修 BUG-265：塔台自動換新倒數結束遇到輸出（例如切回分頁的重畫）時先等安靜再送 /clear，仍不安靜才取消並在畫面留原因"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-08T12:57:57+08:00"
started_at: "2026-12-08T13:00:01+08:00"
updated_at: "2026-12-08T13:00:01+08:00"
session_ids: []
depends_on: []
related:
  - "BUG-265；GitHub issue #33（外部回報：現象、log、debug log 對照、期望 1～3）；U-155：A（D759）"
  - "CLAUDE.md「塔台自動換新對話（T1053）」（🔴 規則必讀）；`docs/agent-guide/tower-new-conversation.md`；T1051〈六〉契約、T1053 主機端、T1064 畫面、T1066 e2e"
affects_files:
  - electron/tower-new-conversation.ts
  - src/types/tower-new-conversation.ts
  - src/stores/tower-new-conversation-store.ts
  - src/components/TowerNewConversationBanner.tsx
  - src/components/TowerNewConversationThumbnailOverlay.tsx
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - electron/__tests__/
  - src/stores/__tests__/
  - src/components/__tests__/
  - src/lib/__tests__/
  - e2e/t1066-tower-new-conversation.spec.ts
  - docs/agent-guide/tower-new-conversation.md
  - CLAUDE.md
  - _ct-workorders/T1072-fix-bug265-new-conversation-output-quiet.md
  - _ct-workorders/BUG-265-new-conversation-abandoned-on-redraw.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1072` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-265（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。先讀 GitHub issue #33（`gh issue view 33 -R gowerlin/better-agent-terminal`，🔴 一律帶 `-R`；只讀，不留言、不改 issue）與 CLAUDE.md「塔台自動換新對話（T1053）」節、`docs/agent-guide/tower-new-conversation.md`。"
  - "🔴 方向（U-155：A）：倒數結束時守門若只因 `output-active`（最近 `TOWER_NEW_CONV_OUTPUT_QUIET_MS` 內有 PTY 輸出）不符，不要立即取消，改成進入等待：等到連續安靜 `TOWER_NEW_CONV_OUTPUT_QUIET_MS`，再把**全部**守門（設定、資格、回合、`blocked`、選單、草稿、PTY 安靜、有視窗）重新檢查一次才送 `/clear`；等待有上限（新常數，放在 `src/types/tower-new-conversation.ts` 與其他常數一起，值與理由寫在回報區與 docs；建議 30 s 左右），到上限仍不安靜才取消，原因維持 `output-active`。其他守門不符照舊立即取消，不等待。"
  - "🔴 不變式：`/clear` 之前的取消來源照舊只有使用者輸入（`fromUser && !isTerminalAutoReply`）、取消鈕、新回合、session 改變、PTY 結束 / 重建、recovery——等待期間這些都要能取消，而且取消鈕與「使用者輸入」在等待期間照常可用；新回合開始（使用者或塔台開始工作）一定取消，不得把真的回合輸出等過去後送 `/clear`。🔴 不改 T1051〈六〉契約（helper 參數、exit code、stdout / stderr 字串）、`authorizeHelperInvoke`、`HELPER_CHANNEL_ROLES`、`NotifyHoldController` 的 `emitKeypress` / swap hold 規則、`notify-hold.test.ts`；`/clear` 與 `/control-tower` 仍由 `sendSystemLine` 寫、Enter `{ auto: true }`。等待期間 Worker 通知的保留規則與倒數期間相同（swap hold 仍從 `/clear` 起）。"
  - "🔴 畫面（U-155：A 第二部分）：換新被取消時，在持有分頁的視窗留一行原因讓使用者知道要手動 `/clear`（橫幅短暫顯示原因、或 toast / 系統通知沿用 T1064 既有機制；至少涵蓋 `output-active`，其他取消原因有合適文字可一併涵蓋，但使用者自己按取消 / 自己輸入造成的取消不需要提示）。等待安靜期間橫幅要顯示「等待分頁輸出停止」之類狀態，不要看起來像卡住。🔴 倒數 / 狀態時間只用事件 `remainingMs`＋本視窗 `performance.now()`，不比主機時間；橫幅不搶焦點、不攔 xterm 鍵盤；縮圖覆蓋層 `pointer-events: none`。i18n 三個 locale key 一致。"
  - "🔴 日誌：沿用 `[tower-new-conv]` 格式，新增等待開始 / 結束的紀錄只記 id、階段、原因、毫秒數，不記輸出內容。"
  - "🔴 不回歸（R-G003）：T1053 / T1064 / T1066 相關測試（controller、store、banner、overlay、Settings、e2e `t1066-tower-new-conversation.spec.ts` N1～N8）、notify-hold、tower-role、terminal-attention 相關測試逐一核對，回報區列〈相關通過案例〉。新增測試：倒數結束時有輸出 → 等到安靜後送出；等待中使用者輸入 / 取消鈕 / 新回合 / 選單打開 / 草稿 → 取消；超過上限 → 取消且原因 `output-active`、畫面有原因；其他守門不符 → 照舊立即取消。e2e 可的話加一個「倒數結束前幾秒觸發 resize（或模擬重畫輸出）仍會送出」情境。"
  - "🔴 文件：CLAUDE.md「塔台自動換新對話（T1053）」節的「送 `/clear` 前守門…任一不符一律**取消**」改成反映新規則（只有輸出未安靜時先等、有上限）；`##` 標題不改（T0595），細節寫 docs。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；e2e `t1066` 跑一次（需先 `npx vite build`，隔離實例，🔴 不碰使用者的 BAT、userData、Terminal Server、真實塔台）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）：回報區不引用 issue 裡的專案代號、路徑或主機資訊以外的個人資訊。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。BUG-265 修好 → FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
---

# T1072 — 修 BUG-265：自動換新倒數結束遇到輸出時先等安靜

## 背景

GitHub #33（外部回報）：塔台自動換新對話（`--new-conversation`，T1053 / T1064）倒數的最後幾秒把塔台分頁切回前景，TerminalPanel `doResize` 讓 Claude Code 重畫畫面、PTY 有輸出；倒數結束時 `/clear` 前守門判 `output-active`（5 s 內有輸出），換新直接結束、橫幅消失、沒有說明。倒數期間沒切分頁的幾次都成功。

使用者決定（U-155：A）：倒數結束遇到輸出時先等輸出安靜（有上限），重新檢查全部守門才送 `/clear`；仍不安靜才取消，並在畫面留原因。

## 驗收

- [ ] 倒數結束只因輸出未安靜時進入等待（有上限的新常數），安靜後重新檢查全部守門再送；超過上限取消（`output-active`）
- [ ] 等待期間使用者輸入、取消鈕、新回合、session 改變、PTY 結束 / 重建、recovery 都能取消；其他守門不符照舊立即取消
- [ ] 畫面：等待中狀態、取消原因（至少 `output-active`）；i18n 三語
- [ ] 契約、權限、notify-hold、swap hold 不變；CLAUDE.md / docs 更新
- [ ] 新測試、不回歸清單、e2e t1066、unit / build / 兩個 typecheck；BUG-265 FIXED

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

### 互動紀錄

### 實作內容

### 驗證

### 相關通過案例

### 遭遇問題
