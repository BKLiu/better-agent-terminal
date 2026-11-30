---
schema_version: 1
schema_kind: workorder
id: T1026
title: "修 BUG-253：終端分頁 resize / `CSI 3J` 後自動跟到底＋「回到最下面」浮動按鈕（所有終端分頁、只在一般畫面，U-119：A）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T11:36:58+08:00"
updated_at: "2026-11-30T12:10:25+08:00"
started_at: "2026-11-30T11:38:24+08:00"
completed_at: "2026-11-30T12:10:25+08:00"
session_ids:
  - "bd0a14ad-44c4-46e6-b2cf-b879e6d5f25b"
depends_on: [T1024]
related:
  - "BUG-253；T1024 回報區〈原因〉〈修法方案〉A＋B（隔離實例 probe、真 agy 80 行回答實錄、假 agy）；U-119：A（D639）；T0572 / T0741（`doResize` / `canFitTerminalContainer`）；T0698（滾輪回報）；T0571（Shift＋拖曳選取）；T0904 / T0917（`reading` 用 `viewportY < baseY`）；T1013（縮圖預覽）；`ClaudeAgentPanel.tsx` `.scroll-to-bottom-btn`"
affects_files:
  - src/lib/terminal-stick-to-bottom.ts
  - src/lib/
  - src/lib/__tests__/
  - src/components/TerminalPanel.tsx
  - src/components/__tests__/
  - src/styles/
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - docs/agent-guide/terminal-stick-to-bottom.md
  - docs/agent-guide/README.md
  - CLAUDE.md
  - _ct-workorders/T1026-fix-bug253-terminal-stick-to-bottom.md
  - _ct-workorders/BUG-253-agy-tab-resize-jumps-to-top.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1026` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-253（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1025（`electron/main.ts`、`src/stores/tower-contract-store.ts`、`App.tsx`、`InboxPanel.tsx`）同時在跑，不要改那些檔。"
  - "🔴 先讀 T1024 回報區〈原因〉〈修法方案〉（`_ct-workorders/T1024-research-bug253-agy-resize-scroll.md`），照方案 A＋B 實作；探針與假 agy 驅動若在 scratchpad 已不在，照 T1024〈重現步驟〉重做。"
  - "🔴 A（自動跟到底）：所有終端分頁、只在 normal buffer。以真的使用者捲動（wheel、Shift+PageUp/Down、拖捲軸 mousedown、鍵盤）更新「是否黏在底部」，🔴 不採信 resize 期間 / `CSI 3J` 造成的 DOM scroll；ResizeObserver 觸發時凍結當下狀態，fit 之後與 resize / `CSI 3J` 後一小段輸出內（常數寫在新模組、附理由）原本在底部就 `terminal.scrollToBottom()`；`CSI 3J` 以 `terminal.parser.registerCsiHandler({ final: 'J' })` 只讀偵測參數 3（回 `false`，🔴 不吃掉序列），該批 parse 完（`onWriteParsed`）再補。alt buffer（claude 全螢幕、codex）一律不動。"
  - "🔴 B（回到最下面按鈕）：所有終端分頁、只在 normal buffer 且 `viewportY < baseY` 時顯示；樣式比照 Agent 面板 `.scroll-to-bottom-btn`，點了 `terminal.scrollToBottom()`、焦點回 xterm；有 `aria-label` / tooltip（三語系）。🔴 不加鍵盤快捷鍵、不攔 Ctrl+End / Shift+End（claude / PSReadLine 用）。不得擋住捲軸、選取、T0571 的 Shift＋拖曳、右鍵選單（T0568）、連結 tooltip（T0713）。"
  - "🔴 不變：不寫 PTY、不改 PTY 輸出與 `onData`；`doResize` / `fitAddon.fit()` 的時機與 `canFitTerminalContainer`（T0572 / T0741）不改，新的 fit 路徑一律經 `doResize`；滾輪回報（T0698 `attachCustomWheelEventHandler`）、縮圖預覽（T1013 / T0667）、`reading` 判斷（T0904 / T0917）、xterm 版本與 `scrollback` 設定不改。使用者真的往上捲時絕不自動拉回底部。需要改這些 → 停下問塔台。"
  - "🔴 唯一實作：純模組 `src/lib/terminal-stick-to-bottom.ts`（以最小介面接 xterm，便於以真 xterm 實例測試；升級 xterm 時必跑），`TerminalPanel.tsx` 只接線。CLAUDE.md 新增一小節（3–6 行，T0595 規則：用途、🔴 必守、唯一實作、連到新 docs `docs/agent-guide/terminal-stick-to-bottom.md`，並加進 `docs/agent-guide/README.md` 索引）。"
  - "🔴 驗證：真 xterm 實例單元測試（resize 時 DOM scroll 被夾 0、`CSI 3J`＋整段重印、使用者真的往上捲後不拉回、alt buffer 不動、按鈕顯示條件）；worktree `npm ci`；`npm run test:unit` 在 head 完整執行（附數字；已知偶發照實寫、單檔重跑）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者安裝版與 userData；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）重跑 T1024 probe：假 agy 6 種 resize 全部停在底部、按鈕在往上捲時出現 / 回底後消失；pwsh 視窗變大不再偏 5 列；claude CLI 全螢幕不出現按鈕、行為不變。🔴 真 agy：本單不送訊息（T1024 已有實錄；需要時以 Q 問塔台）。"
  - "🔴 不回歸（R-G003）：T0572 / T0741 / T0698 / T0571 / T0568 / T0713 / T0904 / T0917 / T1013 的既有測試逐一核對，回報區列〈相關通過案例〉。BUG-253 修好 → FIXED 附 commit。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）：外部測試者寫「外部測試者B」。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1026 — 修 BUG-253：終端分頁跟到底＋回到最下面按鈕

## 背景

T1024 查明 agy 分頁 resize 後跑到最上方的原因（agy 每次 resize `CSI 2J`＋`3J`＋`H` 整段重印；xterm 5.5 把 `3J` 後被夾成 0 的非同步 DOM scroll 當成使用者往上捲），pwsh 等一般畫面分頁視窗變大時也偏 5 列；BAT 終端分頁沒有回到底部的入口。使用者 U-119：A——所有終端分頁（只在一般畫面）做自動跟到底＋「回到最下面」按鈕（D639）。

## 範圍

- 方案 A（跟到底）＋B（按鈕）；測試、隔離實例重跑 T1024 probe、文件。

## 不做

- 改 xterm 版本 / scrollback、PTY 輸出、fit 時機、滾輪回報、縮圖；快捷鍵；吃掉 `CSI 3J`；發版。

## 驗收

- [x] 真 xterm 單元測試（含 resize / `3J` / 使用者捲動 / alt buffer / 按鈕條件）
- [x] 隔離實例：假 agy 6 種 resize 都在底部；按鈕行為；pwsh 不再偏移；claude 全螢幕不變
- [x] unit / build / 兩個 typecheck；〈相關通過案例〉；CLAUDE.md 小節＋docs
- [x] BUG-253 狀態

---

## 回報區

### 完成狀態

- **狀態**：DONE（L177；BUG-253 改 FIXED，等使用者 / 外部測試者B 以真 agy 驗收）
- **session_id**：bd0a14ad-44c4-46e6-b2cf-b879e6d5f25b
- **一句話**：所有終端分頁在 normal buffer 都會記住「是否黏在底部」，只有使用者真的捲動（trusted 的 wheel／按鍵／按住捲軸／touch）才會改變這個狀態。ResizeObserver 通知、xterm `onResize`、`CSI 3J`，以及帶著新 viewport 高度的 DOM scroll 都會開啟守護；守護期間原本在底部的分頁會以 `terminal.scrollToBottom()` 拉回。捲離底部時右下角出現「捲動至底部」按鈕。alt buffer 不受影響。
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"`；C-1 工單在 `$CT_HOME/_ct-workorders/`；C-3 `src/lib/`、`src/components/TerminalPanel.tsx` 等都存在（PASS，僅供參考）；C-2 沒有 `branch` 欄位。`CT_HOME` 已設，`CT_WORKTREE_BRANCH` = `ct/T1026`；`BAT_WORKSPACE_ID` 有設（只記錄）；`BAT_REMOTE_TOKEN` 已設定。
- **branch** `ct/T1026`／**base_sha** `ba5f454de45d0ac58bc46e4b2d12555de0277b2e`／**validated_sha** = **head_sha** `99f8796eb0823521c019fe4e6336b9245ee7cf50`
- **產品 commit**：`a2395a0f`（主修正）、`99f8796e`（cleanup 順序，讓 T1013 的 source guard 維持通過，見〈遭遇問題〉）。worktree 的 `git status --porcelain` 為空。

### 實作

- `src/lib/terminal-stick-to-bottom.ts`（新增，唯一實作）：
  - `TerminalStickToBottom` 負責規則。`attachTerminalStickToBottom` 接上 xterm 的 `onScroll`／`onWriteParsed`／`onResize`／`buffer.onBufferChange`／`parser.registerCsiHandler({ final: 'J' })`（參數 3、只讀、回 `false`），也接上 `.xterm-viewport` 的 DOM `scroll`，以及 `.xterm` 上的使用者事件（capture，只認 `isTrusted`）。
  - 常數與理由寫在模組裡：`RESIZE_GUARD_MS` 1500、`FIT_GUARD_MS` 1000、`CLEAR_GUARD_MS` 1000、`USER_INTENT_GRACE_MS` 300。
  - 讀 xterm 5.5 原始碼的發現：由 DOM scroll 驅動的捲動走 `ScrollSource.VIEWPORT` 且 `suppressScrollEvent`，**不會觸發公開的 `onScroll`**，所以要另外監聽 `.xterm-viewport` 的 `scroll`。
- `src/components/TerminalPanel.tsx`：只接線（attach、ResizeObserver 回呼在 debounce 之前呼叫 `noteResizeObserved()`、按鈕、cleanup）。`doResize`／fit 時機／`canFitTerminalContainer`、滾輪回報、縮圖、`reading` 都沒動。
- 按鈕：`.terminal-scroll-to-bottom-btn`（`src/styles/panels.css`，比照 `.scroll-to-bottom-btn`，`right: 22px` 避開 10 px 捲軸，`z-index: 15` 在連結 tooltip（20）之下）；`aria-label`／`title` = `terminal.scrollToBottom`（en「Scroll to bottom」、zh-TW「捲動至底部」、zh-CN「滚动至底部」，沿用面板的用詞）。mousedown `preventDefault`，點擊後焦點回 xterm。不加快捷鍵。
- 文件：CLAUDE.md 新增小節「終端分頁跟到底與「捲動至底部」按鈕（T1026 / BUG-253）」（4 行）；新增 `docs/agent-guide/terminal-stick-to-bottom.md`，並加進 `docs/agent-guide/README.md` 索引。

### 驗證（證據分道）

- **原始碼**：xterm 5.5.0 `Viewport._handleScroll`、`BufferService.scrollLines`（`isUserScrolling`）、`CoreTerminal.onScroll`、`InputHandler` ED 3。
- **單元測試**（真 xterm 5.5，jsdom 開啟）：`src/lib/__tests__/terminal-stick-to-bottom.test.ts` 21 項，涵蓋 xterm 行為對照 3 項、路徑 1（含夾住的 scroll 早於 RO 回呼）、路徑 2（`CSI 3J`＋整段重印、6 次連續 resize＋重印）、`CSI 3J` 照常清除、使用者往上捲後不拉回、守護期間使用者優先、只認 trusted 事件、alt buffer、按鈕條件、dispose。`src/components/__tests__/terminal-scroll-to-bottom-button.test.tsx` 6 項，涵蓋接線、按鈕、焦點、不寫 PTY 與 source guard。
- **完整單元測試（HEAD `99f8796e`）**：`npm run test:unit` exit 0，**569 files passed／3 skipped，10095 tests passed／42 skipped，0 failed**。第一次在 `a2395a0f` 跑：1 failed（T1013 source guard），修正後重跑全綠。
- `npm run typecheck` = 0、`npm run typecheck:electron` = 0（HEAD）；`npx vite build` exit 0（HEAD）；worktree 已 `npm ci`（exit 0）。
- **隔離 BAT 實例**（worktree source build，`launchIsolated` → `--runtime=e2e-t1026-probe*-<ts>`、隔離 userData，從 Git Bash `env -u ORIGINAL_PATH` 啟動）：
  - 視窗大小以主行程 `BrowserWindow.maximize()`／`unmaximize()`／`setBounds()` 改變；捲動用 Playwright 的真滾輪與點擊。xterm 的 `viewportY`／`baseY` 從 TerminalPanel 的 ref 讀（唯讀）。probe 腳本只放在 scratchpad、沒有 commit。
  - 收尾：每次 Terminal Server 都已結束、`runtime userData removed: true`。使用者的安裝版 BAT 與 userData 都沒碰。

  | 情境 | 結果 |
  |---|---|
  | pwsh（`PS …>` 提示確認）6 種 resize（最大化、還原、拉窄、拉寬、變矮、變高），跑 2 次 | 12 / 12 停在底部（`vy == by`）；另外 3 次最大化／還原也都在底部。T1024 修正前：最大化後停在底部上方 5 列 |
  | 假 agy（每次 resize 150 ms 後 `CSI 2J 3J H`＋重印 200 行；300 行 filler 之後），6 種 resize，跑 2 次 | 12 / 12 停在底部。T1024 修正前：6 / 6 停在最上方 |
  | 按鈕 | 真滾輪往上捲（`vy 95 / by 170`）→ 按鈕出現；之後 resize **沒有被拉回**（`vy 0 / by 173`，見〈已知限制〉）；按鈕 `aria-label`／`title`「捲動至底部」；點擊 → `vy 173 / by 173`、按鈕消失、焦點在 `.xterm-helper-textarea`；在 pwsh 按一個鍵（xterm `scrollOnUserInput`）→ 回到底部、按鈕消失 |
  | 按鈕位置 | 按鈕右緣 1228 px < 捲軸左緣 1240 px（viewport 右緣 1250），沒有擋到捲軸 |
  | 假 alt-screen 程式（`?1049h`＋`?1000h`／`?1006h`，resize 時重畫），6 種 resize | 6 / 6 都在 `alternate`、按鈕不出現、模組沒有動作 |
  | 真 claude CLI（只啟動、**不送訊息**；在已信任的主 checkout 資料夾） | `alternate`、`mouseTrackingMode: any`，最大化／滾輪／還原／再最大化，按鈕都不出現、模組沒有動作 |
  | 真 claude CLI 在新資料夾（「信任資料夾」提示是 **normal buffer**，不按「信任」以免改到使用者的 claude 設定），最大化 | 修正第二版之後 2 / 2 停在底部（第一版 1 / 2 沒有，見〈遭遇問題〉 2） |
  | debug log | `[stick-to-bottom] back to the bottom: scroll viewportY=… baseY=…` 每個守護期間只記一筆，不記輸出內容 |
- **真 agy**：依工單不送訊息（T1024 已有實錄）；假 agy 重現的是同一組序列。
- 說明：隔離實例的 probe 跑在 `99f8796e` 之前的 build（含第二版的高度檢查）；`99f8796e` 只調換 unmount 時兩個 dispose 的順序，不影響執行期行為。

### 相關通過案例判定

R-G003 第 3 點（不回歸）。本專案沒有客戶驗收案例表，以既有測試與工單列出的功能逐一核對：

| 案例 | 測試（HEAD） | 判定 |
|---|---|---|
| T0572 / T0741 新 PTY 尺寸、隱藏分頁不 fit | `terminal-pty-size-sync.test.tsx` 10、`terminal-fit-guard.test.ts` 2 | 通過。`doResize`／fit 時機沒改，模組只聽 RO 通知與 `onResize` |
| T0698 codex 滾輪回報 | `terminal-wheel-reports.test.ts` 25、`terminal-wheel-reports.test.tsx` 9 | 通過。`attachCustomWheelEventHandler` 沒動；模組的 wheel listener 只記錄（passive） |
| T0568 / T0571 右鍵選單、Shift＋拖曳選取 | `terminal-context-menu.test.tsx` 59 | 通過。按鈕只在捲離底部時出現；mousedown `preventDefault` 不影響選取 |
| T0713 連結與 tooltip | `terminal-file-links.test.ts` 19 | 通過。按鈕 `z-index` 15 在 tooltip（20）之下 |
| T0904 / T0917 `reading` | `tower-reading-state.test.ts` 24、`tower-reading-wiring.test.ts` 3、`tower-submit-enter.test.ts` 7 | 通過。判斷沒改；拉回底部只是讓錯誤的「捲離底部」消失 |
| T1013 / T0667 縮圖預覽 | `terminal-screen-preview.test.ts` 12、`t1017-…` 6、`terminal-thumbnail-screen-preview.test.tsx` 2、`thumbnail-preview.test.ts` 34 | 通過（`99f8796e` 修好 cleanup 順序後） |

合計 13 檔 212 項通過；完整 suite 0 failed。

### 已知限制

- 使用者已經往上捲時，agy 的 `CSI 3J`＋整段重印會照 xterm 的結果停在重印的第一列（`viewportY = 0`）。這和修正前相同：原本在讀的位置已被 `CSI 3J` 清掉。依「使用者往上捲時絕不拉回」不做處理，按鈕會出現。
- 守護期間（resize 後 ≤ 1.5 s、`CSI 3J` 後 ≤ 1 s），模組看不到的使用者捲動（Chromium 中鍵自動捲動等）會被拉回底部；守護以外不受影響。
- `CSI 3J` 仍會刪掉 agy 啟動前的 shell 輸出（agy 的行為）。macOS／Linux 未實測（判斷邏輯與平台無關）。

### 互動紀錄

- 無（yolo，沒有提問）。

### 遭遇問題

1. 第一次完整 `npm run test:unit`（`a2395a0f`）有 1 項失敗：`terminal-screen-preview.test.ts` 的 T1013 source guard 要求 `unregisterScreen()` 緊接 `terminal.dispose()`，我在兩者之間插了 `stickToBottom.dispose()`。已把它移到 `unregisterScreen()` 之前（`99f8796e`），T1013 的測試沒有修改，重跑全綠。
2. 隔離實例發現第一版的漏洞：瀏覽器夾住 scrollTop 的 DOM scroll 事件**有時早於** ResizeObserver 回呼（逐幀取樣：最大化後 7 ms 已被夾住，`guarding=false`，RO 在 23 ms 才到），於是在守護外被當成離開底部（真 claude 的信任提示，normal buffer，停在 `270 / 277`）。修法：DOM scroll 帶著和上次不同的 `.xterm-viewport` `clientHeight` 時，當場開守護。補了單元測試，重跑 probe 4 次全部在底部。
3. 撰寫 probe 時有一次用 heredoc 夾帶反斜線，把 `\r` 寫成真的 CR，導致 probe 語法錯誤（R-G005 第 1、3 點）。之後改用 Write／Edit。這只影響 scratchpad 的 probe，不影響產品檔。

### 後續

- 塔台：更新 `_bug-tracker.md`（BUG-253 → FIXED）；下一版預覽版的「待驗收」列入 BUG-253（真 agy 長對話 resize、按鈕）。
- （選用）回報 agy 上游：agy 沒有 Jump to bottom 提示、每次 resize 都以 `CSI 3J` 整段重印。
- 長期候選：升 xterm 6 時重跑 `terminal-stick-to-bottom.test.ts`（對照測試會指出 xterm 行為是否改變）。
