---
schema_version: 1
schema_kind: workorder
id: T1072
title: "修 BUG-265：塔台自動換新倒數結束遇到輸出（例如切回分頁的重畫）時先等安靜再送 /clear，仍不安靜才取消並在畫面留原因"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-08T12:57:57+08:00"
started_at: "2026-12-08T13:00:01+08:00"
updated_at: "2026-12-08T13:18:07+08:00"
completed_at: "2026-12-08T13:18:07+08:00"
session_ids:
  - "36cfbd84-e8b9-4ed7-b8d1-c875b33f982e"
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

- **狀態**：DONE（驗收五項全部完成；BUG-265 → FIXED，待部署實機驗證）
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`、`basename $CT_HOME` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `affects_files` 皆存在（PASS）；C-2 工單無 `branch` 欄位（不適用）。`CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1072`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）。`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`。
- **branch**：`ct/T1072`
- **base_sha**：`81e8ef70fae80ded7ad031922aa5ce61f70107e7`
- **validated_sha**：`e36118840434da70d1320cf0ce1bb18cc7debefd`（驗證閘門在未提交的工作樹上跑；跑完後沒有任何修改，該工作樹原封不動提交成此 commit，`git diff --quiet e3611884` 確認一致）
- **head_sha**：`e36118840434da70d1320cf0ce1bb18cc7debefd`
- **產品 commit**：`e3611884` fix(tower-new-conv): wait for quiet output before /clear instead of cancelling (BUG-265, T1072)
- **worktree**：`git status --porcelain` 為空
- **session_id**：36cfbd84-e8b9-4ed7-b8d1-c875b33f982e

### 互動紀錄

- [13:00] 開工；讀 GitHub #33（只讀）、BUG-265、CLAUDE.md「塔台自動換新對話（T1053）」、docs。無提問、無塔台補充段落。
- [13:12] e2e 第一次跑：N1～N8 PASS，新加的 N9 FAIL——換新行為正確（`waiting-quiet` → `result=quiet` → `completed`），失敗的是我把橫幅文字斷言寫成英文、隔離實例介面是繁中；改成斷言 phase 屬性與取消鈕後重跑，N1～N9 全 PASS。

### 實作內容

**主機端（`electron/tower-new-conversation.ts`、`src/types/tower-new-conversation.ts`）**
- 新階段 `waiting-quiet`：倒數結束時守門**只有**「PTY 已安靜 5 s」不符 → 進入等待；計時器排在「最後輸出＋5 s」（期間又有輸出就再往後排），到時**整個守門重跑**，全過才送 `/clear`；其他項不符 → 立即取消；到上限仍有輸出 → 取消 `output-active`。
- 守門順序把「有視窗」移到「PTY 安靜」之前，讓輸出成為唯一會等的那一項（同時有輸出又沒視窗 → 立即 `no-window`，以前回報 `output-active`）。
- 新常數 `TOWER_NEW_CONV_QUIET_WAIT_MAX_MS` = 30 s。理由：重畫一兩秒內結束，加 5 s 安靜約 6～7 s 就能送（e2e 實測 `waitedMs=6128`）；連續輸出 30 s 的分頁是真的在做事，不該在它底下 `/clear`。
- `waiting-quiet` 列在 `PRE_CLEAR`：使用者輸入、取消鈕、新回合（`user-prompt-submit` 或回合開始）、session 改變、PTY 結束 / 重建、recovery 都照倒數規則取消；`onBlockedChange` 在等待中重跑守門（提示 / 選單打開立即取消）。`13 ALREADY_SCHEDULED` 在等待中照常回。swap hold 照舊從 `/clear` 起。
- 狀態事件在 `waiting-quiet` 帶 `remainingMs`（到上限還剩多少，主機單調時鐘量）。
- 日誌：`[tower-new-conv] waiting-quiet terminal=<id> maxMs=30000 untilQuietMs=<n>`、`[tower-new-conv] waiting-quiet ended terminal=<id> result=quiet|cancelled|timeout [reason=<代號>] waitedMs=<n>`；`bat-scripts.log` 多 `waiting-quiet` / `waiting-quiet-ended`。只有 id、階段、原因、毫秒數。
- 型別新增 `TOWER_NEW_CONV_GUARD_CANCEL_REASONS`（`not-eligible`、`turn-active`、`prompt`、`menu`、`draft`、`output-active`、`no-window`）與 `TOWER_NEW_CONV_CANCEL_NOTICE_MS` = 30 s（renderer 用）。

**畫面（store、橫幅、縮圖、三語）**
- `waiting-quiet` 橫幅：「倒數結束：等分頁輸出停止後送 /clear（最多再等 N 秒）」＋「取消」；秒數 = 事件 `remainingMs`＋本視窗 `performance.now()`（沿用倒數的 hook）。縮圖 `🔄` 加 tooltip `thumbWaitingQuiet`；秒數覆蓋層只在 `countdown`（`pointer-events: none` 不變、`.thumbnail` 的 class 不變）。
- 被守門取消（上列原因）時，store 對本視窗看過的那次換新留通知 30 s（本視窗計時器，同分頁新的換新事件取代它）；橫幅改警告樣式顯示「自動換新對話已取消（原因），對話沒有被清掉：仍要換新請自己輸入 /clear」＋「關閉」（只清本視窗，不呼叫主機）；並發一次 `cancelled` 系統通知，沿用 T1064 的 `deliverTowerNewConversationAlert`（只在持有分頁的視窗；`App.tsx` 不用改）。
- 使用者自己取消 / 打字、關閉設定、新回合、session 改變、PTY 結束、recovery、完成：不留通知、不發系統通知。
- 橫幅仍沒有鍵盤 listener，按鈕 `tabIndex=-1`＋`onMouseDown` preventDefault。
- i18n：en / zh-TW / zh-CN 各新增 12 個 key（`bannerWaitingQuiet`、`bannerCancelled`、`thumbWaitingQuiet`、`cancelReason*` ×7、`alertCancelledTitle` / `Body`），三語 key 一致（既有測試守住）。

**文件**：CLAUDE.md「塔台自動換新對話（T1053）」節的守門那一點改寫為新規則（`##` 標題不動）；`docs/agent-guide/tower-new-conversation.md` 新增「輸出未安靜：先等再送」小節、狀態機列、事件形狀、畫面、日誌、已知限制、驗證。

**未改（不變式）**：T1051〈六〉契約（helper 參數、exit code、stdout / stderr 字串）、`authorizeHelperInvoke`、`HELPER_CHANNEL_ROLES`、`NotifyHoldController` 的 `emitKeypress` / swap hold、`notify-hold.test.ts`、`sendSystemLine` 與 `{ auto: true }` Enter、`App.tsx`、`TerminalThumbnail.tsx`、`panels.css`。

**檔案**：`electron/tower-new-conversation.ts`、`src/types/tower-new-conversation.ts`、`src/stores/tower-new-conversation-store.ts`、`src/components/TowerNewConversationBanner.tsx`、`src/components/TowerNewConversationThumbnailOverlay.tsx`、`src/locales/{en,zh-TW,zh-CN}.json`、`electron/__tests__/tower-new-conversation.test.ts`、`src/components/__tests__/tower-new-conversation-ui.test.tsx`、`e2e/t1066-tower-new-conversation.spec.ts`、`docs/agent-guide/tower-new-conversation.md`、`CLAUDE.md`。

### 驗證

- `npm ci`（worktree）：exit 0。
- `npm run test:unit`：**610 files passed / 2 skipped；10,935 tests passed / 44 skipped**，exit 0。
- `npx vite build`：exit 0。
- `npm run typecheck` = 0；`npm run typecheck:electron` = 0。
- 新增單元測試：
  - controller（`tower-new-conversation.test.ts`，「waiting-quiet」區塊 22 個）：重畫後等安靜再送（4 s 後 `/clear`，等待中沒開 hold）；持續輸出 20 s 後安靜仍在上限內送出；到上限仍輸出 → `output-active`、什麼都沒寫、可再要求；等待中 `13`；等待中使用者輸入 / 取消鈕 / 新回合（兩種）/ session 改變 / PTY 結束 / recovery / 提示 / 選單 → 立即取消；重跑守門時草稿 / 設定關閉 / 資格改變 / 沒視窗 → 取消；倒數結束同時有輸出＋其他守門不符（提示、選單、草稿、回合、沒視窗）→ 立即取消、不進等待。
  - UI（`tower-new-conversation-ui.test.tsx`，「BUG-265」區塊 18 個）：等待橫幅與單調時鐘秒數、取消鈕；縮圖 tooltip 且無秒數覆蓋層；`output-active` 取消通知、`cancelled` 提醒一次、30 s 後消失；「關閉」只清本視窗、不搶焦點；新換新取代通知；10 種不該提示的結束原因不提示；本視窗沒看過的換新不提示；每個守門原因都有文字、通知文字與只在持有視窗發；繁中文字。
  - 原守門表格的 `output-active` 列是本單刻意改變的行為，改由上述新測試涵蓋（其他守門列不變）。
- e2e `e2e/t1066-tower-new-conversation.spec.ts`（先 `npx vite build`，隔離實例＋內嵌 claude 2.1.331＋fake API，未碰使用者的 BAT / userData / Terminal Server / 真實塔台）：**N1～N9 全 PASS**（4.0 min）。新增 N9：倒數 20 s，剩 ≤ 4 s 時切到 shell 分頁再切回塔台、視窗寬度 1401 → 1321 → 實測序列 `countdown` → `waiting-quiet untilQuietMs=2019` → `waiting-quiet ended result=quiet waitedMs=6128` → `sending /clear` → `clear confirmed` → `launch command taken` → `ended reason=completed`；等待中橫幅 `phase=waiting-quiet`、有取消鈕。

### 相關通過案例

逐一核對（全部仍通過，無案例因本單改變預期，除下列「刻意改變」一項）：
- T1053 controller（`tower-new-conversation.test.ts` 原 38 項）：全過；唯一改變的是「the PTY wrote output < 5 s ago」守門列——原本立即取消，現在依 U-155：A 改為等安靜（改由新測試涵蓋）。
- T1064 畫面（`tower-new-conversation-ui.test.tsx` 原 28 項：store、倒數、取消鈕、縮圖不擋點擊、停滯「立即送出」、只在持有視窗提醒、Settings、三語）：全過。
- T1066 e2e N1～N8：全過（同次執行）。
- notify-hold（含 `notify-hold.test.ts` 未改、swap hold、menu、prompt-submit 等 14 檔）、tower-role（restore / resync）、terminal-attention（6 檔）、helper-capability、headless-parity、proxied-channels-binding、bat-terminal-new-conversation、headless-new-conversation-e2e：32 檔 788 項全過，另含於完整 unit。

### 遭遇問題

- e2e N9 第一次因我寫的英文文字斷言失敗（隔離實例介面為繁中），換新行為本身正確；已改斷言、重跑通過（見互動紀錄）。
- 已知限制（寫入 docs）：主機分不出重畫與真的輸出，沒有回合卻連續輸出 30 s 以上的分頁仍會取消 `output-active`（畫面會提示手動 `/clear`）；取消通知只在視窗記憶體，視窗重載或遠端斷線期間的取消不補顯示；被取消後 CT 不會收到通知（同既有取消）。
- 後續：無必要後續工單。BUG-265 標 FIXED（commit `e3611884`），`_bug-tracker.md` 由塔台更新。
