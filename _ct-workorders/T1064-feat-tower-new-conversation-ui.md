---
schema_version: 1
schema_kind: workorder
id: T1064
title: "塔台自動換新對話 B：畫面（Settings 區塊、倒數橫幅、縮圖倒數與標記、「📨 待送」原因與停滯時的立即送出、三語）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-06T22:04:20+08:00"
started_at: "2026-12-06T22:05:53+08:00"
updated_at: "2026-12-06T22:05:53+08:00"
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

- [ ] preload / 型別 / store；橫幅與縮圖倒數（單調時鐘）、取消鈕
- [ ] 「📨 待送」原因文字與停滯時的立即送出；系統通知只發一次
- [ ] Settings 區塊、範圍驗證、預設關時零變化；三語
- [ ] 主機端與 channel 形狀未改
- [ ] UI 測試、`test:unit`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉；docs＋CLAUDE.md

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）
