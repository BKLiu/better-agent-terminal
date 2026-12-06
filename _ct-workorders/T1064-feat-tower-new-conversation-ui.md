---
schema_version: 1
schema_kind: workorder
id: T1064
title: "塔台自動換新對話 B：畫面（Settings 區塊、倒數橫幅、縮圖倒數與標記、「📨 待送」原因與停滯時的立即送出、三語）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-06T22:04:20+08:00"
started_at: "2026-12-06T22:05:53+08:00"
updated_at: "2026-12-06T22:16:35+08:00"
completed_at: "2026-12-06T22:16:35+08:00"
session_ids:
  - "c9fd576d-cb90-4893-a2e6-8dda8f432dbb"
depends_on:
  - T1053
related:
  - "T1053 回報區〈給 B 單用的型別、channel、事件形狀〉、`docs/agent-guide/tower-new-conversation.md`〈給 B 單的型別與事件形狀〉；研究 T1051〈三〉（遠端時鐘、detached 重複通知）〈四〉〈五〉拆單 B；D713 / D717 / D718"
  - "外部 PR `gowerlin/better-agent-terminal#25` 的 UI 部分（`TowerNewConversationBanner.tsx`、`TowerNewConversationThumbnailOverlay.tsx`、`TowerNewConversationSettingsSection.tsx`、store、i18n）只當參考（D701）"
  - "CLAUDE.md「塔台自動換新對話（T1053）」「塔台等使用者回答時保留 Worker 通知」（「📨 待送」`notify-hold-store.ts`、`TerminalThumbnail.tsx`）「Dialog 不因點擊外部關閉」「Worker 分頁回收」（`ownsTerminalForCloseRequest`）「Detached workspace 視窗」"
affects_files:
  - src/components/TowerNewConversationBanner.tsx
  - src/components/TowerNewConversationThumbnailOverlay.tsx
  - src/components/TowerNewConversationSettingsSection.tsx
  - src/stores/tower-new-conversation-store.ts
  - src/components/TerminalPanel.tsx
  - src/components/TerminalThumbnail.tsx
  - src/components/SettingsPanel.tsx
  - src/stores/settings-store.ts
  - src/stores/notify-hold-store.ts
  - src/types/notify-hold.ts
  - src/types/index.ts
  - src/types/electron.d.ts
  - electron/preload.ts
  - src/App.tsx
  - src/styles/panels.css
  - src/locales/
  - src/components/__tests__/
  - src/stores/__tests__/
  - src/lib/__tests__/
  - docs/agent-guide/tower-new-conversation.md
  - CLAUDE.md
  - _ct-workorders/T1064-feat-tower-new-conversation-ui.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1064` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。並行中：T1056（`TerminalPanel.tsx` 連結底線、Settings 外觀）、T1057（音效通知：`App.tsx`、preload、Settings 通知）、T1061（Codex 面板、Settings 的 Codex 提示文字）。都在 Settings 四件組（`SettingsPanel.tsx`、`settings-store.ts`、`types/index.ts`、locales）各自插入；本單只在自己的區塊插入，衝突由塔台合併工單處理。"
  - "🔴 外部 PR #25 只當參考（D701）：不得 cherry-pick / apply PR 的 patch，不在 PR 上做任何對外動作；不寫外部作者帳號（D176）；不留外部決策編號、`LocalTuning` 字樣。"
  - "🔴 主機端已在 `main`（T1053）：型別 `src/types/tower-new-conversation.ts`、channel `terminal:new-conversation-list` / `-cancel`、事件 `terminal:new-conversation-status`（`remainingMs`、`stalled`、`phase: null`＋`endReason` = 結束）。🔴 本單**不改**主機端行為、channel 形狀、helper、`notify-hold.ts` 的保留規則；只做 renderer 與 preload。需要主機端改動時停下問塔台。"
  - "🔴 範圍：① preload / `electron.d.ts`：`-list`、`-cancel`、狀態事件訂閱。② renderer store（訂閱事件＋掛載時拉一次 list；遠端視窗經 proxied channel）。③ 倒數橫幅（分頁上方，倒數與取消鈕；文字照定稿：倒數期間打字或按取消鈕都會取消、換新中保留 Worker 通知、等新塔台宣告）與縮圖倒數覆蓋層（不擋點擊切換）＋縮圖標記；🔴 剩餘秒數用事件的 `remainingMs`＋renderer 自己的單調時鐘（`performance.now()`），不拿主機時間比（T1051〈三〉）。④ 「📨 待送」原因文字 `new-conversation`（`notifyHoldReasonKey`，目前落到 `reasonPrompt`）；事件 `stalled: true` 時在該清單顯示「立即送出」（主機端已允許），其他階段不顯示。⑤ 失敗 / 停滯的系統通知只由持有該分頁的視窗發一次（比照 `ownsTerminalForCloseRequest`；主視窗與 detached 不重複）。⑥ Settings → 進階新增區塊：開關（預設關）、門檻 %（5～95，說明照 D699：以生效 auto-compact 視窗為 100%、BAT 只存、由塔台讀）、閒置分鐘（1～240）、倒數秒（5～600）；範圍外或非整數不存並提示；設定鍵已在 `AppSettings`（T1053）。⑦ 三語（en / zh-TW / zh-CN）。"
  - "🔴 UI 規則：沒有 Dialog（若真的需要 Dialog，用 `ModalOverlay`＋[X]＋`onEscape`）；文字只用 React 文字節點；預設關時整個功能不顯示任何東西（零變化）；橫幅不搶焦點、不攔 xterm 鍵盤事件。"
  - "🔴 驗證：UI 單元測試（store 訂閱與初始 list、橫幅倒數以單調時鐘遞減、取消鈕呼叫 `-cancel`、縮圖覆蓋層不擋點擊、停滯時「立即送出」出現、只在持有視窗發通知一次、Settings 範圍驗證與預設關）；worktree `npm ci`；`npm run test:unit`（附數字）、`npx vite build` exit 0、`npm run typecheck` = 0、`npm run typecheck:electron` = 0；〈相關通過案例〉（`notify-hold*` renderer 測試、`TerminalThumbnail` / `ThumbnailBar` 相關、`dialog-escape.test.tsx`、Settings 相關）。實機屬 C 單。"
  - "🔴 文件：`docs/agent-guide/tower-new-conversation.md` 補〈畫面〉一節；CLAUDE.md「塔台自動換新對話（T1053）」小節補一行唯一實作位置（不改標題，T0595）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push。禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit。收單前 worktree `status --porcelain` 為空。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1064 — 塔台自動換新對話 B：畫面

## 背景

T1053 完成主機端與 helper，已進 `main` `80d06323`（D717）。本單是 T1051 拆單 B：讓使用者能在 Settings 開啟、看到倒數並取消、在「📨 待送」看到原因並在停滯時手動放行。之後 C 單做實機驗收。

## 驗收

- [x] preload / 型別 / store；橫幅與縮圖倒數（單調時鐘）、取消鈕
- [x] 「📨 待送」原因文字與停滯時的立即送出；系統通知只發一次
- [x] Settings 區塊、範圍驗證、預設關時零變化；三語
- [x] 主機端與 channel 形狀未改
- [x] UI 測試、`test:unit`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉；docs＋CLAUDE.md

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE（驗收五項全部完成；實機屬 C 單）
- **session_id**：c9fd576d-cb90-4893-a2e6-8dda8f432dbb
- **branch**：`ct/T1064`
- **base_sha**：`3193d60e8ec9f58c863f4d116c7d2b10d1aa851f`
- **validated_sha**：`835e9f2bb9456c9697bf0630dedf2f046fbec2b6`（驗證在提交前的工作樹上執行，驗證後沒有再改任何檔，內容與此 commit 相同）
- **head_sha**：`835e9f2bb9456c9697bf0630dedf2f046fbec2b6`
- **產品 commit**：`835e9f2b feat(tower-new-conv): UI — … (T1064)`（只在 `ct/T1064`，未 push、未 merge）
- worktree `git status --porcelain`：空

### 落點檢查

- C-0：PASS（frontmatter `repo` = `better-agent-terminal`；`basename "$CT_HOME"` = `better-agent-terminal`）
- C-1：PASS（工單在 `$CT_HOME/_ct-workorders/` 下）
- C-3：PASS（`src/components/TerminalPanel.tsx` 等既有檔存在；新檔的上層目錄存在）
- C-2：工單無 `branch` 欄位，不適用；目前分支 `ct/T1064`
- 證據：`CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`、`CT_WORKTREE_BRANCH` = `ct/T1064`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`、`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`、`BAT_REMOTE_TOKEN` 已設定

### 做了什麼

1. **preload / 型別**（`electron/preload.ts`、`src/types/electron.d.ts`）：`pty.newConversationList()`、`pty.newConversationCancel(terminalId)`、`pty.onNewConversationStatus(cb)`，channel 名稱照 T1053（都已在 `PROXIED_CHANNELS` / `PROXIED_EVENTS`），型別為選用欄位。
2. **store**（新 `src/stores/tower-new-conversation-store.ts`）：第一次使用時訂閱事件＋拉一次 list；list 不蓋過先到的即時事件、不發提醒；`phase: null` 刪除。剩餘時間 = `remainingMs` −（本視窗 `performance.now()` − 收到時間），不比主機時間。提醒 `towerNewConversationAlertOf`（變成 `stalled`／進入 `failed`／進入 `clear-timeout` 各只在轉換時一次），`deliverTowerNewConversationAlert` 以 `ownsTerminalForCloseRequest` 只在持有分頁的視窗發 `Notification`（`App.tsx` 接線）。
3. **橫幅**（新 `TowerNewConversationBanner.tsx`，掛在 `TerminalPanel`）：`waiting-turn` / `waiting-idle` 不顯示；`countdown` 顯示秒數＋「取消」；換新中說明 Worker 通知保留、等新塔台宣告；`stalled` / `failed` / `clear-timeout` 警告樣式，hold 已放的 `failed` 與 `clear-timeout` 有「關閉」（同一個 `-cancel` = dismissed）。沒有鍵盤 listener，按鈕 `tabIndex=-1`＋`onMouseDown` preventDefault。
4. **縮圖**（新 `TowerNewConversationThumbnailOverlay.tsx`）：標題列 `🔄` / `🔄!`（只有 tooltip），倒數時預覽區中央秒數覆蓋層 `pointer-events: none`；`.thumbnail` 只在倒數時加 class（`position: relative`），沒有換新時 DOM / class 不變。
5. **「📨 待送」**：`notifyHoldReasonKey('new-conversation')` → `notifyHold.reasonNewConversation`；「立即送出」只在原因 `new-conversation` 且事件 `stalled: true` 時出現（另一個 tooltip）；`NOTIFY_HOLD_SKIPPABLE_REASONS` 不變。
6. **Settings → 進階**（新 `TowerNewConversationSettingsSection.tsx`，放在用量限制區塊後）：開關預設關（關閉時數字欄停用）、門檻 %（5～95，D699 說明）、閒置分鐘（1～240）、倒數秒（5～600）；範圍外 / 非整數不存並顯示提示，不夾值。`settings-store.ts` 新增 `setTowerAutoNewConversation`、`setTowerAutoNewConversationNumber`（再驗一次，不合法回 `false`、不存）。
7. **三語**：`towerNewConversation.*` 40 鍵（en / zh-TW / zh-CN 同鍵）＋`notifyHold.reasonNewConversation`、`notifyHold.sendNowNewConversationTooltip`；zh-CN 用「待发 / 立即发送」對齊既有字樣。
8. **CSS**：`src/styles/panels.css` 新增 `.tower-new-conv-*` 規則。
9. **文件**：`docs/agent-guide/tower-new-conversation.md` 補〈畫面〉一節（並更新開頭說明）；CLAUDE.md「塔台自動換新對話（T1053）」小節補一行畫面的唯一實作位置（標題不改）。

未改：主機端（`electron/` 只有 `preload.ts`）、channel 形狀、helper、`notify-hold.ts`；`src/types/index.ts`、`src/types/notify-hold.ts`、`src/stores/notify-hold-store.ts` 不需要改（設定鍵與原因值 T1053 已加）。沒有新增 Dialog。

### 驗證

| 關卡 | 結果 |
|---|---|
| worktree `npm ci` | exit 0（結尾 `electron-winstaller` install script 被擋，屬預期） |
| 新 UI 測試 `src/components/__tests__/tower-new-conversation-ui.test.tsx` | 28 passed |
| `npm run test:unit` | 595 files passed / 1 failed / 2 skipped；10491 tests passed / 1 failed / 48 skipped。失敗的是 `tests/bat-terminal-msys.test.mjs`（`Test timed out in 5000ms`，全套並行負載下逾時，與本單無關）；單獨重跑 2/2 passed |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |

新測試涵蓋：store 訂閱與初始 list（不發提醒、不蓋過即時事件）、`phase: null`、單調時鐘倒數（含時鐘倒退不加時）、橫幅倒數遞減、取消鈕呼叫 `-cancel` 且 mousedown 被 preventDefault、各階段文字與「關閉」、橫幅沒有鍵盤 listener（source guard）、縮圖沒有換新時零變化、覆蓋層點擊照樣觸發縮圖 onClick＋CSS `pointer-events: none`、`🔄!`、「📨 待送」原因文字、非停滯不顯示 / 停滯顯示「立即送出」並呼叫 sendNow、提醒只在轉換時一次、只在持有視窗發（主視窗 vs detached）、Settings 預設關 / 開關儲存 / 範圍外不存並提示 / 合法值儲存、store setter 不夾值、三語鍵一致。

### 相關通過案例判定

本單沒有客戶驗收案例表；以既有測試當不回歸依據，重跑 9 檔 98 tests 全過：`dialog-escape.test.tsx`（沒有新 Dialog，`NO_ESCAPE_DIALOGS` 不變）、`notify-hold-reason-menu.test.tsx`（7 個既有原因的文字與「立即送出」規則不變）、`settings-codex-default-model.test.tsx`、`settings-headless-login-path.test.tsx`、`settings-store.checkForUpdates.test.ts`、`terminal-thumbnail-preview.test.tsx`、`terminal-thumbnail-screen-preview.test.tsx`、`thumbnail-middle-click-close.test.tsx`、本單新測試。判定：沒有既有通過案例的預期結果或畫面改變（沒有換新事件時縮圖、橫幅、選單都與改動前相同）。

### 遭遇問題

- `check-frontmatter.py` 第一次以 `~/...` 路徑呼叫時被原生 python 讀成 `D:\c\...`（R-G005 第 2 點），改用 `cygpath -m` 後 PASS。
- 全套測試中 `tests/bat-terminal-msys.test.mjs` 逾時一次（見驗證表），單獨重跑通過，未改。

### 已知限制 / 後續

- 換新停滯但「📨 待送」沒有保留項目時沒有「立即送出」可按（主機 `sendNow` 需要佇列存在），只能等新塔台宣告或 PTY 結束——主機端行為，已寫進 docs〈畫面〉；需要的話另開主機端單。
- 遠端視窗重連後不重拉 list（下一個事件才更新），與「📨 待送」相同。
- 實機（本機與遠端視窗、detached 視窗只發一次通知）屬 C 單。
- 與 T1056 / T1057 / T1061 並行：本單在 `SettingsPanel.tsx`、`settings-store.ts`、locales、`App.tsx`、`TerminalPanel.tsx` 都只在自己的區塊插入；locales 的新段落 `towerNewConversation` 緊接在 `notifyHold` 之後。合併衝突由塔台合併工單處理。

### 互動紀錄

- 無（yolo，沒有向塔台提問）。
