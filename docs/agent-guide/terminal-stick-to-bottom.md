# 終端分頁跟到底與「捲動至底部」按鈕（T1026 / BUG-253）

> CLAUDE.md「終端分頁跟到底與「捲動至底部」按鈕（T1026 / BUG-253）」節的完整說明。CLAUDE.md 該節保留用途、必守規則、唯一實作位置與本檔連結。

## 用途與原因

- 外部測試者B 回報：agy 分頁在視窗最大化 / 還原 / 拖拉大小後，畫面跑到 session 最上方；終端分頁也沒有像 claude CLI 那樣「回到最下面」的入口（BUG-253）。
- T1024 查證（隔離 BAT 實例、真 agy 1.5.20、假 agy、pwsh、claude / codex）：
  - xterm 5.5 的 `Viewport._handleScroll` 把每一個不是自己造成的 `.xterm-viewport` DOM `scroll` 都當成使用者捲動：換算 `round(scrollTop / rowHeight) - ydisp` 呼叫 `scrollLines`，往上 → `isUserScrolling = true`，之後的輸出不再跟到底。這種捲動走 `ScrollSource.VIEWPORT`、`suppressScrollEvent`，**不會觸發公開的 `terminal.onScroll`**。
  - 路徑 1（所有 normal buffer 分頁）：容器先變大、200 ms debounce 的 fit 還沒做，瀏覽器把 scrollTop 夾小 → 停在底部上方約 5 列（pwsh 最大化後 `vy 270 → 265`）。
  - 路徑 2（送 `CSI 3J` 再重印超過一屏的程式）：`CSI 3J` 把 scroll 區縮成一屏，瀏覽器把 scrollTop 夾成 0，這個 DOM `scroll` 是非同步的；agy 每次 resize 都 `CSI 2J`＋`CSI 3J`＋`CSI H` 後重印整段對話，事件常在重印之後才到 → `scrollLines(-baseY)` → 停在對話第一列。真 agy 6 種 resize 中 4 次、假 agy 6 / 6。
  - claude CLI（全螢幕 alt screen）、codex 預設（alt screen）不受影響。
- 修正（U-119：A，D639）：方案 A（記住是否黏在底部，resize / `CSI 3J` 後補捲到底）＋方案 B（「捲動至底部」浮動按鈕），所有終端分頁、只在 normal buffer。

## 規則

- 🔴 「是否黏在底部」（`stuck`）只由**真的使用者捲動**改變：`.xterm` 元素上的 wheel / keydown / touchmove（之後 `USER_INTENT_GRACE_MS` = 300 ms 內的捲動算使用者的），以及 mousedown / touchstart 到 mouseup / touchend / touchcancel / 視窗 blur（拖捲軸、選取）。只認 `event.isTrusted` 的事件：BAT 的 `dispatchEnter` 合成 keydown 不算。
- 🔴 守護期間（guard）：
  - ResizeObserver 通知 → `RESIZE_GUARD_MS` = 1500 ms（從最後一次通知起算；涵蓋 200 ms debounce、PTY resize 到程式、agy 約 150–200 ms 後的 `CSI 3J` 與晚到的 DOM scroll）。
  - xterm `onResize`（任何 fit 路徑：切回分頁、設定變更、重繪鈕）→ `FIT_GUARD_MS` = 1000 ms。
  - 每個 `CSI 3J`（`registerCsiHandler({ final: 'J' })`，參數 3）→ `CLEAR_GUARD_MS` = 1000 ms。
  - `.xterm-viewport` 的 DOM `scroll` 帶著和上次不同的 `clientHeight` → 等同 ResizeObserver 通知（`RESIZE_GUARD_MS`）。T1026 隔離實例實測：瀏覽器夾住 scrollTop 的 scroll 事件有時在 ResizeObserver 回呼之前就到（最大化後 7 ms，回呼在 23 ms），沒有這條就會在守護外被當成「已離開底部」。
  - 守護期間不是使用者造成的捲動不改 `stuck`；原本黏在底部而 viewport 不在底部時，以 `terminal.scrollToBottom()` 拉回：DOM scroll 當下、xterm `onScroll` / `onResize` 之後（microtask）、每批輸出 parse 完（`onWriteParsed`）、守護結束時再查一次。`scrollToBottom()` 會把 xterm 的 `isUserScrolling` 設回 false，之後的輸出照常跟到底。
  - 守護期間使用者真的捲動，以使用者為準。
- 🔴 守護以外，不是使用者造成的捲動照 xterm 的結果更新 `stuck`（與 T1026 前相同），不拉回。
- 🔴 使用者真的往上捲（`stuck = false`）時，resize、`CSI 3J`、重印都不會把畫面拉回底部；畫面停在 xterm 自己放的位置（與 T1026 前相同）。
- 🔴 只在 normal buffer：alt buffer（claude 全螢幕、codex 預設）不拉回、不開守護、按鈕不出現。
- 🔴 `CSI 3J` handler 只讀、回 `false`：xterm 照常清掉 scrollback（不吃掉序列）。
- 🔴 不寫 PTY、不改 PTY 輸出與 `onData`；`doResize` / `fitAddon.fit()` 的時機與 `canFitTerminalContainer`（T0572 / T0741）不變（模組只聽 ResizeObserver 通知與 xterm 的 `onResize`）；不改滾輪回報（T0698）、縮圖預覽（T1013 / T0667）、`reading` 判斷（T0904 / T0917，它照舊看 `viewportY < baseY`）、xterm 版本與 `scrollback`。
- 按鈕（方案 B）：所有終端分頁，`normal buffer 且 viewportY < baseY` 時顯示（`isScrolledUp`）。樣式比照 Agent 面板 `.scroll-to-bottom-btn`（圓形 ↓），位置右下（`right: 22px`，避開 10 px 捲軸；`z-index: 15`，在連結 tooltip 之下）；點了 `scrollToBottom()`（同時 `stuck = true`）、焦點回 xterm；mousedown `preventDefault`，焦點與選取不動。`aria-label` / `title` = `terminal.scrollToBottom`（三語系）。🔴 不加鍵盤快捷鍵、不攔 Ctrl+End / Shift+End（claude CLI 的 `Jump to bottom (ctrl+End)`、PSReadLine 的選到行尾都要原樣送到程式）。
- 與 claude CLI 自己的 `Jump to bottom` pill：claude 全螢幕在 alt buffer，BAT 的按鈕不會出現，不重複。

## 唯一實作

- 純模組 `src/lib/terminal-stick-to-bottom.ts`（不 import electron / React）：
  - `TerminalStickToBottom`：狀態與規則（`noteUserIntent` / `notePointerDown` / `notePointerUp`、`noteResizeObserved`、`noteTerminalResized`、`noteEraseScrollback`、`noteWriteParsed`、`noteScroll('xterm' | 'dom')`、`scrollToBottom`、`stuck` / `scrolledUp` / `guarding`）。時鐘、計時器、microtask 可注入（測試用）。
  - `attachTerminalStickToBottom(terminal, options)`：接 xterm 的 `onScroll` / `onWriteParsed` / `onResize` / `buffer.onBufferChange` / `parser.registerCsiHandler({ final: 'J' })`、`.xterm-viewport` 的 DOM `scroll`（在 xterm 自己的 listener 之後，讀到的已是移動後的 buffer），以及 `.xterm` 元素上的使用者事件（capture）。
  - `isScrolledUp`、`isEraseScrollback`、常數 `RESIZE_GUARD_MS` / `FIT_GUARD_MS` / `CLEAR_GUARD_MS` / `USER_INTENT_GRACE_MS`。
- `TerminalPanel.tsx` 只接線：`terminal.open` 後 `attachTerminalStickToBottom`、ResizeObserver 回呼裡 `noteResizeObserved()`（在 debounce 之前）、按鈕（`scrolledUp` state、`handleScrollToBottom`）、cleanup 時 `dispose()`。
- 樣式 `src/styles/panels.css` `.terminal-panel .terminal-scroll-to-bottom-btn`。

## 日誌

- `[stick-to-bottom] back to the bottom: <scroll|write|deferred|settle> viewportY=<n> baseY=<n> terminal=<id>`：每個守護期間只記第一次拉回（debug log，不記輸出內容）。

## 已知限制

- 使用者在守護期間（resize 後 ≤ 1.5 s、`CSI 3J` 後 ≤ 1 s）用模組看不到的方式捲動（例如 Chromium 的中鍵自動捲動、沒有 touch 事件的觸控捲動），會被當成不是使用者的捲動而拉回底部；守護以外不受影響。
- 使用者已經往上捲時，agy 的 `CSI 3J`＋整段重印照 xterm 的結果停在重印的第一列（`viewportY = 0`，與 T1026 前相同；原本讀的位置已被 `CSI 3J` 清掉），按鈕會出現。
- `CSI 3J` 仍會刪掉 agy 啟動前的 shell 輸出（agy 的行為，BAT 不改）。
- agy 自己的 TUI 沒有 `Jump to bottom` 提示（功能差異，可回報上游）。

## 驗證

- 真 xterm 5.5 單元測試 `src/lib/__tests__/terminal-stick-to-bottom.test.ts`（jsdom 開啟 xterm；以 `scrollLines(diff, true, ScrollSource.VIEWPORT)`＋`.xterm-viewport` 的 `scroll` 事件重現瀏覽器夾住的 DOM scroll）：xterm 行為對照（DOM scroll 讓輸出不再跟到底、`CSI 3J`＋重印後停在頂端、`scrollToBottom` 重設 `isUserScrolling`）、路徑 1（含夾住的 scroll 早於 ResizeObserver 回呼）、路徑 2（含 6 次連續 resize＋重印）、`CSI 3J` 照常清除、使用者往上捲後不拉回、守護期間使用者優先（wheel / Shift+PageUp / 按住捲軸）、只認 trusted 事件、alt buffer 不動、按鈕條件、dispose。🔴 升 xterm 必跑。
- `src/components/__tests__/terminal-scroll-to-bottom-button.test.tsx`：TerminalPanel 的接線（按鈕顯示 / 隱藏、`aria-label` / `title`、點擊、焦點、不寫 PTY、ResizeObserver 通知、dispose）與 source guard。
- 隔離 BAT 實例（T1026 回報區）：pwsh 與假 agy 各 6 種 resize、按鈕（滾輪往上捲出現、resize 不拉回、點擊回底部且焦點回 xterm、不擋捲軸）、假 alt-screen 程式 6 種 resize、真 claude CLI 全螢幕（只啟動、不送訊息）與信任資料夾提示（normal buffer）。
