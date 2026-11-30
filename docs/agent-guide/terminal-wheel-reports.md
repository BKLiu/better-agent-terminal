# Codex 分頁的滾輪回報（T0698 / BUG-165）

> CLAUDE.md「Codex 分頁的滾輪回報（T0698 / BUG-165）」節的完整說明。CLAUDE.md 該節保留用途、必守規則、唯一實作位置與本檔連結。
> T1029 起同一套機制也涵蓋 Antigravity CLI（agy）的全螢幕模式，換算另有一組常數，見〈agy 的全螢幕（T1029）〉。

## 用途與原因

- 外部測試者A（macOS）回報：Claude CLI 分頁捲動順，Codex 分頁比較頓（BUG-165）。
- T0670 研究：codex 0.163 在 alt screen 開 `?1000h ?1002h ?1003h ?1006h` 自己接管滑鼠，每收到一個滾輪回報捲 `tui.mouse_scroll_speed` 行（預設 1）。xterm.js 5.5.0 在滑鼠追蹤模式下每個 `wheel` 事件**最多送 1 個**回報（`Terminal.bindMouse` 的 `sendEvent`：不論 `Viewport.getLinesScrolled` 算出幾行，只呼叫一次 `triggerMouseEvent`），觸控板高頻的 pixel delta 與慣性事件多出來的行數全部丟掉（實測 60 個 × 50 px 的快速滑動應捲 173 行，只送 60 個回報）。iTerm2 依累積行數送多個回報（每事件 ≤ 32）。
- 修正：條件成立時由 BAT 依累積行數送多個回報，xterm 不再送。

## 規則

- 🔴 **只在四個條件全部成立時接管**，其餘一律交回 xterm（handler 回 `true`），行為與 T0698 前**完全相同**：
  1. 分頁是 codex 或 agy：`TerminalInstance.agentPreset` 是 `'codex-cli'` 或 `'antigravity-cli'`（`wheelReportProfile` 回非 `null`；T1029 前只有 `'codex-cli'`）。
  2. 目前在 alt buffer：`terminal.buffer.active.type === 'alternate'`。
  3. 程式開了會回報滾輪的滑鼠追蹤：`terminal.modes.mouseTrackingMode` 為 `vt200` / `drag` / `any`（`x10` 只回報按下，不算）。
  4. SGR 編碼（`?1006h`）：`mouseReportEncoding(terminal) === 'SGR'`（`SGR_PIXELS` / `DEFAULT` 不算）。
  另外 Shift 按住或 `deltaY === 0`（xterm 此時不捲、不送）、`.xterm-screen` 還沒有尺寸時，也交回 xterm。
- 🔴 回報與 xterm 5.5.0 產生的 SGR 滾輪回報**逐位元相同**，送出路徑也相同（`terminal.input(report, true)` = xterm 自己用的 `CoreService.triggerDataEvent(report, true)` → `onData` → `pty.write`），T0672 的 `MouseReportEchoDetector` 與 `MouseReportSelectionKeeper` 照樣看得到。每個回報各送一次 `input`（與 xterm 相同，`isSgrMouseReport` 一次只認一個回報）。
- 🔴 不改：xterm 版本、`smoothScrollDuration` / `scrollSensitivity`（T0670 不建議）、PTY 寫入的其他路徑；BAT 不注入 codex 的 `-c tui.*`，也不注入 agy 的參數或設定。
- 🔴 codex 的換算與常數（每行 1 個、每事件上限 8）在 T1029 後逐字不變。
- 不加 Settings 開關。

## 唯一實作

- 純函式 `src/lib/terminal-wheel-reports.ts`（不 import DOM / xterm / electron）：
  - `wheelReportProfile` / `shouldSendWheelReports`：條件判斷。`WHEEL_REPORT_PROFILES` 以 `agentPreset` 為 key，每個 agent 一組 `{ linesPerReport, maxReportsPerEvent }`（T1029 表驅動）；不在表內的 preset 回 `null`。`isCodexTerminal` 保留（測試用）。
  - `mouseReportEncoding`：讀 xterm 目前的滑鼠編碼。公開 API 沒有這個欄位（`terminal.modes` 只有 protocol），所以讀 xterm 5.5.0 的 `_core.coreMouseService.activeEncoding`；結構不同（xterm 升版改了內部）時回 `undefined` → 條件 4 不成立 → 交回 xterm（功能關閉、不會亂送）。
  - `wheelLines`：delta → 行數（有正負、含小數）。
  - `WheelLineAccumulator(max, linesPerReport)`：行數先 ÷ `linesPerReport`（預設 1），再累積小數餘量、套上限。
  - `wheelReportCell`：游標所在的 cell（1 起算）。
  - `sgrWheelReport`：編碼。
  - `planWheelReports`：串起上面幾個，回傳這個事件要送的回報（`null` = 交回 xterm）。
- 接線：`TerminalPanel.tsx` 的 `terminal.attachCustomWheelEventHandler`（每個分頁一個 `WheelLineAccumulator`，第一次接管時依該分頁的 profile 建立）。分頁的 `agentPreset` 每次事件從 `workspaceStore.getState()` 讀。🔴 不讀 T1017 的 `previewAgentPreset`（只供縮圖）。

## 換算（對照 xterm 5.5.0 原始碼）

| 項目 | BAT | xterm 出處 |
|---|---|---|
| 靈敏度 | `deltaY × scrollSensitivity`；`fastScrollModifier`（預設 Alt）按住時再 × `fastScrollSensitivity` | `Viewport._applyScrollModifier` |
| `DOM_DELTA_PIXEL` | ÷ 列高（`.xterm-screen` 高 ÷ rows） | `Viewport.getLinesScrolled`（÷ `_currentRowHeight`） |
| `DOM_DELTA_LINE` | 行數照用 | 同上 |
| `DOM_DELTA_PAGE` | × rows | 同上 |
| Shift / 無垂直 delta | 0 行 → 交回 xterm | `getLinesScrolled` 回 0 → `sendEvent` 不送 |
| 方向 | `deltaY < 0` = 上（action 0），否則下（action 1） | `sendEvent` 的 `wheel` 分支 |
| 座標 | `.xterm-screen` 內的偏移（扣 padding），夾在 `[0, 寬 − 1]` / `[0, 高 − 1]`，÷ cell 寬高取整，+ 1 | `MouseService.getMouseReportCoords`、`CoreMouseService.triggerMouseEvent`（`e.col++` / `e.row++`） |
| 編碼 | `ESC [ < Pb ; col ; row M`，Pb = 64 \| 方向 \| Ctrl 16 \| Alt 8 | `CoreMouseService` 的 `eventCode` 與 `DEFAULT_ENCODINGS.SGR` |

- cell 寬高 = `.xterm-screen` 的 `getBoundingClientRect()` ÷ cols / rows；xterm 的 `css.cell` = `css.canvas` ÷ cols / rows，`.xterm-screen` 的尺寸就是 `css.canvas`（`CanvasRenderer` / `DomRenderer`），所以相同。
- 列高的小差異：xterm 換算 pixel 用 `device.cell.height / dpr`，BAT 用 `css.cell.height`（`css.canvas.height` 經 `Math.round`），差在小數以下，只影響何時累積滿一行。
- Shift 位元（4）不會出現：Shift 按住時 xterm 不捲、不送，BAT 交回 xterm。

## 累積與上限

- 每個事件把行數（÷ `linesPerReport`）加進餘量，送 `trunc(累積)` 個回報，小數留到下一個事件。
- 方向改變時丟掉原本的餘量（反向立即反應；xterm 自己的 `_wheelPartialScroll` 是直接相加）。
- 單一事件超過上限（codex `MAX_WHEEL_REPORTS_PER_EVENT` = 8、agy `AGY_MAX_WHEEL_REPORTS_PER_EVENT` = 6）→ 只送上限個，超過的部分與餘量都丟掉，避免慣性事件堆積。
- 條件由成立變不成立（或反過來）時清掉餘量，並記一次日誌。

## agy 的全螢幕（T1029）

- 背景：agy 1.5.20 的全螢幕模式（`/config` → Rendering Mode → `full screen (altscreen)`，即 `~/.gemini/antigravity-cli/settings.json` 的 `"altScreenMode": "always"`）開 `?1049h ?1000h ?1002h ?1003h ?1006h`，xterm 是 alt buffer、`any`、SGR，符合四個條件（T1028）。T1029 前 preset 不符，xterm 每事件只送 1 個回報，agy 每個回報捲 1 行，所以滑鼠一格只捲 1 行。agy 一般模式（native，預設）在 normal buffer，不接管、照舊由 xterm 捲動（T1026 的跟到底與按鈕不受影響）。
- agy 與 codex 不同：**agy 對一起到達的回報會加速**。實測（隔離實例、真 agy 1.5.20、Windows 11、經 `terminal.input` 一次送 k 個，量畫面上 agy 捲了幾行，每項 2 次結果相同）：

  | 一次送 k 個 | 1 | 2 | 3 | 4 | 5 | 6 | 8 |
  |---|---|---|---|---|---|---|---|
  | agy 捲動行數 | 1 | 3 | 5 | 7 | 10 | 12 | 12 |

  - k ≥ 6 都是 12 行（agy 自己的上限），多送的回報沒有作用。
  - 間隔 ≥ 200 ms 的回報各捲 1 行（1 個 × 10 次、間隔 200 ms → 10 行）；間隔 16–100 ms 會加速（同條件 → 26 行）。
- 常數（`src/lib/terminal-wheel-reports.ts`）：
  - `AGY_WHEEL_LINES_PER_REPORT` = 2：每 2 行送 1 個回報。滑鼠一格（Chromium `DOM_DELTA_PIXEL` 100 px、列高 16 px = 6.25 行）→ 3 個 → agy 捲 5 行，接近一般模式一格約 6 行。若每行 1 個（codex 的換算），一格 6 個 → 12 行，是一般模式的兩倍。若每 3 行 1 個，一格 2 個 → 3 行，太慢。
  - `AGY_MAX_WHEEL_REPORTS_PER_EVENT` = 6：再多 agy 也不會捲更多（上表），超過的只會變成無效輸入。
- 修改前 / 後（同一個隔離實例的工作區、真 agy `agy -c` 接續同一段 1–120 的對話，列高 16 px、150 × 38；Playwright `mouse.wheel`）：

  | 輸入 | 修改前：送出 → agy 捲動 | 修改後：送出 → agy 捲動 | 參考：一般模式（xterm） |
  |---|---|---|---|
  | 滑鼠一格（-100 px） | 1 → **1 行**（3 / 3 次） | 3 → **5 行**（3 / 3 次） | 約 6 行 |
  | 三格（間隔 60 ms） | 3 → 5 行 | 9–10 → 22–26 行 | 約 19 行 |
  | 觸控板 10 × -40 px（間隔 16 ms） | 10 → 21 行 | 12–13 → 34–38 行 | 25 行 |
  | 觸控板 30 × -40 px（間隔 16 ms） | 30 → 捲到對話頂端（≥ 97 行） | 37–38 → 捲到對話頂端（≥ 101 行） | 75 行 |
  | Alt＋一格 | 1 → 1 行 | 6 → 10 行 | 約 31 行（fastScroll × 5） |

  - 連續滑動時 agy 的加速仍在，所以三格與觸控板比一般模式快約 1.2–1.5 倍；修改前觸控板就已經有加速（30 個回報捲 97 行以上）。慣性事件的上限 6 讓單一事件不會再多送。
  - 同一實例的 codex 分頁（假 codex，記錄收到的回報數）修改前 / 後相同：一格 6、三格 19、觸控板 30 × 40 px 75、10 × 40 px 25、Alt＋一格 8、往下一格 6。
  - agy 離開後（normal buffer）：BAT 不送回報、xterm 自己捲（一格 6 行），日誌 `[wheel-reports] off … preset=antigravity-cli buffer=normal`。
- 已知限制（agy）：
  - 只涵蓋有 `agentPreset === 'antigravity-cli'` 的分頁（使用者自己開的 agy）。helper 派工的 agy Worker 分頁沒有 `agentPreset`，照舊由 xterm 處理（每事件 1 個回報）；T1017 的 `previewAgentPreset` 只供縮圖，🔴 不拿來判斷滾輪。
  - 常數是 agy 1.5.20、Windows 量的；agy 改變加速曲線時一格的行數會跟著變。agy 改滑鼠協定（例如不再用 SGR）時條件不成立，自動交回 xterm。
  - macOS / Linux、實體觸控板與高解析度滑鼠沒有實測（實測用 Playwright 的合成 wheel 事件）。

## 日誌

- 只在接管狀態改變時記：`[wheel-reports] on|off terminal=<id> preset=<agentPreset|none> buffer=<normal|alternate> mode=<mouseTrackingMode> encoding=<DEFAULT|SGR|SGR_PIXELS|unknown>`（`preset=` 由 T1029 加入）。每個滾輪事件不記。

## 行為變化（使用者看得到的）

- macOS 觸控板：捲動行數接近 claude 分頁 / iTerm2（T0670 的 60 × 50 px 例：60 → 173 行）。
- Windows / Linux 滑鼠滾輪（推估，未實測）：Chromium 在 Windows 一格常見是 `DOM_DELTA_PIXEL` 約 100 px，列高約 17 px 時一格約 5 行（T0698 前 codex 一格 1 行），接近同一分頁 normal buffer 的捲動量。實際值隨平台與系統的捲動設定而不同，列在需實機驗證。使用者若嫌太快，可調 codex 的 `tui.mouse_scroll_speed`（BAT 不注入）。
- 先前建議的使用者端暫解 `mouse_scroll_speed = 3`，在 T0698 後會變成「每行 3 行」，可能過快，更版重點要提醒可以改回預設。

## 已知限制

- 只認使用者自己開的 Codex CLI 分頁（`agentPreset === 'codex-cli'`）與 Antigravity CLI 分頁（`'antigravity-cli'`，T1029，限制見上一節）。helper 派工的 codex Worker 分頁（`addExternalTerminal`）沒有存 `agentPreset`（`terminal:created-externally` 的 `agent` 沒進 store，BAT 重開後也沒有），維持 xterm 預設（T0698 Q-1，塔台決定）。不能直接把 `agent` 寫進 `agentPreset`：還原與 ⏻ 重啟會依 `agentPreset` 重打啟動命令。要涵蓋 Worker 需另開工單，在 `TerminalInstance` 加只供判斷用的欄位。
- 其他開了滑鼠追蹤的 TUI（claude fullscreen、vim、tmux）不受影響，仍是每事件 1 個回報。
- 依賴 xterm 5.5.0 的內部欄位 `_core.coreMouseService.activeEncoding`；升級 xterm 時要跑 `src/lib/__tests__/terminal-wheel-reports.test.ts`（以真的 xterm 實例檢查讀值與編碼），讀不到時功能自動關閉。
- 每事件上限 8（agy 6；iTerm2 為 32）：極快的單一事件會少捲，T0670 實測觸控板單一事件很少超過數行。

## 驗證

- `src/lib/__tests__/terminal-wheel-reports.test.ts`：條件（每個不成立都交回）、pixel / line / page 換算、靈敏度與 fast-scroll、餘量累積、反向、上限 8、座標（含夾邊、padding）、修飾鍵、方向；以 jsdom 內真的 xterm 5.5.0 實例（寫入 codex 的 DECSET 後呼叫 `coreMouseService.triggerMouseEvent`）逐位元比對 BAT 的回報；T0670 的 60 × 50 px 例送 173 個。
- `src/__tests__/terminal-wheel-reports.test.tsx`：TerminalPanel 的 handler 回傳值、回報經 `terminal.input(…, true)` → `onData` → `pty.write`、各條件不成立時不送、離開 alt screen 時清餘量、日誌。
- `src/lib/__tests__/terminal-wheel-reports.test.ts`「agy (T1029)」：profile 表（codex 照 T0698、agy 2 / 6、其他 preset 含 `__proto__` / 大小寫不同都是 `null`）、agy 的四個條件、真 xterm 寫入 agy 全螢幕的 DECSET 後判斷為接管（一般模式不接管）、每 2 行 1 個與餘量、上限 6、T1028 的輸入（一格 3、三格 9、觸控板 30 × 40 px 37、Alt 一格 6）、回報與真 xterm 逐位元相同。
- `src/components/__tests__/terminal-wheel-reports-agy-t1029.test.tsx`：agy 分頁的 TerminalPanel handler（每 2 行 1 個、經 `terminal.input(…, true)` → `pty.write`、上限 6、日誌 `preset=antigravity-cli`）、codex 分頁照舊（一格 6、上限 8）、normal buffer / 無追蹤 / X10 / 非 SGR / Shift / 只有 `previewAgentPreset` 的 Worker 都交回 xterm。
- e2e：T0698 未做（工單選做）；T1029 的修改前 / 後對照以隔離實例的探測腳本量（不在 repo）。
- 需實機驗證：macOS 觸控板手感（外部測試者A）、Windows / Linux 滑鼠滾輪一格的行數、慣性尾段是否仍會過捲。
