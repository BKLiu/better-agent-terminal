# 終端連結：`file:///` 範圍與 OSC 8（T0713 / BUG-174）

> CLAUDE.md「終端連結：`file:///` 範圍與 OSC 8（T0713 / BUG-174）」節的完整說明。CLAUDE.md 該節保留用途、必守規則、唯一實作位置與本檔連結。滑鼠追蹤中的 Shift＋點擊（T1030 / BUG-255）見〈滑鼠追蹤中 Shift＋點擊開連結〉。

## 用途與原因

GitHub issue #20（BAT 0.7.1-pre.9，macOS；Claude Code 在 BAT 分頁印出 `file:///` 連結）回報三件事：

1. **全形字**：路徑含全形字時，底線比網址短，少的格數 = 網址裡的全形字數，尾端點不到；網址前面有全形字時起點也偏移。原因：舊的 link provider 用 `line.translateToString()` 的**字串索引**當**格子欄位**（全形字佔 2 格、字串只佔 1 個字元）。
2. **跨行**：被換行的長路徑不再是連結。原因：只讀單一列，沒有串接 `isWrapped` 的續行。
3. **OSC 8**：Claude Code 把 Markdown 連結 `[text](file:///...)` 輸出成 OSC 8 超連結，點了沒反應。原因：`new Terminal({...})` 沒有 `linkHandler`，xterm 5.5 的 `OscLinkProvider` 在沒有 `linkHandler.allowNonHttpProtocols` 時直接丟掉非 http(s) 的 OSC 8 連結（http(s) 的則走 xterm 預設的 `confirm()` + `window.open`）。

## 規則

- 🔴 範圍一律以**格子欄位**計算：逐格讀 `line.getCell(x)` 的 `getChars()` / `getWidth()`，建「字串的每個 code unit → (列, 格, 寬度)」對照；寬度 0 的格子是寬字的後半，跳過；空格子當成空白。終點是含括的 1-based 欄位，寬字取它的第二格。
- 🔴 跨行：從被查詢的列往上（本列 `isWrapped` 時）、往下（下一列 `isWrapped` 時）串接，各最多 `MAX_WRAPPED_ROWS` = 20 列；整段文字跑一次比對，range 的 start / end 可在不同列。只回傳**碰到被查詢那一列**的連結（xterm 的 `_removeIntersectingLinks` 以被查詢的列計算佔用格，回傳別列的連結會誤刪）。從連結經過的任一列查詢都得到同一個 range。
- 寬字提早換行：寬字放不進一列最後一格時，xterm 讓那一格空著（`chars = ''`、寬度 1），寬字放到下一列第一格。這一格不算進文字，否則網址會在這裡斷掉（作法與 `@xterm/addon-web-links` 的 `_mapStrIdx` 修正相同）。
- 🔴 行為不變：純文字比對 regex 仍是 `/file:\/\/\/[^\s'"\])}>,;`]+/g`（`FILE_URL_REGEX`）、點擊即開（不需修飾鍵）、經 `window.electronAPI.shell.openExternal`；純 ASCII 單列的結果與修正前相同（測試逐案比對舊演算法）。`WebLinksAddon` 的 http(s) 連結不改。
- 🔴 OSC 8：`linkHandler`（`createOsc8LinkHandler`）設 `allowNonHttpProtocols: true` 讓 `file:` 通過 xterm 的過濾，真正的判斷在 `activate`：只開 `http:` / `https:` / `file:`（`OSC8_ALLOWED_PROTOCOLS`，原始字串也必須以該 scheme 開頭，同主行程 `isAllowedExternalUrl`）；其他 scheme（`javascript:`、`vbscript:`、`mailto:`、`data:`、自訂協定、解析失敗）不開，記 debug log `[terminal-links] refused OSC 8 link scheme=<scheme> length=<n>`，🔴 不記完整 URI。
- 🔴 OSC 8 的顯示文字可以和實際目標不同：滑過時以 tooltip 顯示實際目標（超過 `LINK_HOVER_MAX_CHARS` = 200 字元時保留頭尾、中間 `…`），以 `textContent` 寫入（不解析 HTML）。不加確認對話框。
- 主行程 `shell:open-external`（`electron/open-external-guard.ts` `handleOpenExternal`）照舊：`file:` 走 `openPath`（不存在 → 通知、可執行檔 → 先確認），其他只放行 `http:` / `https:` / `mailto:`。renderer 的 OSC 8 檢查比它嚴（不放 `mailto:`），沒有放寬主行程。
- 🔴 不改 xterm 版本、不加依賴、不碰 PTY 輸出與 `onData` 路徑（T0672 `MouseReportEchoDetector` / T0698 滾輪回報不受影響）。

## 唯一實作

- `src/lib/terminal-file-links.ts`（只用 xterm 的公開型別，不 import electron）：
  - `findFileLinks(buffer, bufferLineNumber)`：純文字 `file:///` 連結的 range（內部 `wrappedRunText` 串接續行、建對照）。
  - `createOsc8LinkHandler(deps)`：`ILinkHandler`；`isAllowedOsc8Uri` / `uriScheme` / `truncateLinkTarget`。
  - `createLinkHoverTooltip(host)`：tooltip DOM，放在 `terminal.element` 內、class `xterm-hover terminal-link-hover`（`xterm-hover` 讓滑鼠事件不落到終端，xterm `ILinkHandler.hover` 的約定），超出終端時往上 / 往左移。樣式在 `src/styles/panels.css` `.terminal-panel .terminal-link-hover`。
- 接線：`src/components/TerminalPanel.tsx` 的 `new Terminal({ ..., linkHandler })` 與 `terminal.registerLinkProvider`（只把 `findFileLinks` 的結果加上 `activate`）；分頁卸載時 `linkHover.dispose()`。

## WebLinksAddon（http / https）的檢查結果

`@xterm/addon-web-links` 0.11.0 的 `LinkComputer` 本來就串接 `isWrapped` 續行（上限 2048 字元、遇到含空白的列停），並以 `_mapStrIdx` 逐格換算欄位、處理寬字提早換行。T0713 以真 xterm 實例確認：網址前與網址內有全形字時 range 正確；跨 3 列的網址從每一列查詢都得到同一個 range。不需修改（`src/lib/__tests__/terminal-file-links.test.ts` 的 `WebLinksAddon http(s)` 區塊留作回歸）。

## 滑鼠追蹤中 Shift＋點擊開連結（T1030 / BUG-255）

### 原因（T1030 查證）

- xterm 5.5 的 Linkifier（`src/browser/Linkifier.ts`）掛在 `.xterm-screen`，滑鼠追蹤中也照樣收到 mousemove / mousedown / mouseup（xterm 送滑鼠回報的監聽掛在外層 `.xterm` 與 `document`，事件先經過 `.xterm-screen`）。所以**不重畫畫面**的程式在追蹤中，連結本來就能點（一般點擊會同時送回報給程式，Shift＋點擊不送）。
- Linkifier 只在滑鼠移到**另一格**時、或連結所在列被重新 render 時才向 link provider 要連結；重新 render 那一刻該列若是空的（程式先清列、下一個畫格才寫回），連結就被清掉，而且滑鼠不換格就不會再要。滑鼠放開時 Linkifier 沒有目前的連結 → 什麼都不開。
- agy 全螢幕（`any` 追蹤＋SGR）會重畫畫面：每個滑鼠移動回報都可能觸發重畫，連結因此留不住 → 游標不變手指、一般 / Shift / Alt 點擊都不開（T1028）。
- 隔離實例重現（Windows ConPTY，假 alt screen 程式開 `?1000h ?1002h ?1003h ?1006h`，畫面印 `https://…`、`file:///…`、OSC 8）：

  | 假程式 | 一般點擊 | Shift＋點擊 | Alt＋點擊 | 手指游標 |
  |---|---|---|---|---|
  | 不重畫 | 開（同時送回報） | 開 | 開（同時送回報） | 有 |
  | 收到滑鼠回報就重畫（清列 15 ms 後寫回） | 不開 | 不開 | 不開 | 無 |
  | 每 120 ms 重畫 | 不開 | 不開 | 不開 | 無 |
  | 沒有追蹤、每 120 ms 重畫（對照） | 不開 | 不開 | 不開 | 無 |

  最後一列說明根本原因是「重畫丟掉 Linkifier 的連結」，不只發生在追蹤中；T1030 依 U-121：B 只處理追蹤中。

### 規則

- 🔴 只在滑鼠追蹤開著時（`isMouseTrackingOn(terminal.modes.mouseTrackingMode)`：`x10` / `vt200` / `drag` / `any`）、左鍵、按下時有 Shift、按下與放開在同一格、`detail ≤ 1`（雙擊的第二下不算）才開。
- 放開時直接向 xterm 已註冊的 link provider（OSC 8、WebLinksAddon、`file:///`，依 Linkifier 的順序）查**那一格**的連結並呼叫該連結自己的 `activate`，所以開啟路徑與 scheme 規則都沿用上節（OSC 8 只開 http / https / file，其他記 `refused` 日誌）。放開時那一列剛好是空的（重畫中），改用按下時查到的連結，再不行用 Shift 滑過時顯示的連結。
- Shift 按住滑過連結：`.xterm-screen` 的游標改成手指（inline `style.cursor`，離開 / 放開 Shift / 不在連結上時還原），並呼叫連結自己的 `hover` / `leave`（OSC 8 的目標 tooltip）。查不到時（重畫中）在下一次 `onRender` 再查一次。
- 🔴 只觀察：所有監聽都不 `preventDefault` / `stopPropagation`、不改事件，xterm 寫進 PTY 的滑鼠回報一律不變（T0568）。沒按 Shift 的點擊照舊送給程式；Shift＋拖曳選取（T0571 / T0573）、Shift＋右鍵選單（T0568）不變；沒有追蹤時這段程式完全不動作。
- 🔴 同一個滑鼠事件只開一次：Linkifier 在連結還留著時（不重畫的程式）也會在同一個 mouseup 開它。三條開啟路徑（WebLinksAddon 的 handler、`file:///` provider 的 `activate`、OSC 8 `linkHandler.activate`）都先問 `createLinkActivationGate()`（以事件物件去重）；`createOsc8LinkHandler` 的 `claim` 參數沒給時行為與 T0713 相同。
- 日誌只記 scheme 與長度：`[terminal-links] shift-click under mouse tracking scheme=<scheme> length=<n> terminal=<id>`；讀不到 provider 時記一次 `[terminal-links] shift-click links off: xterm link providers not readable`。

### 唯一實作

- `src/lib/terminal-tracking-links.ts`：`attachTrackingLinkClicks(terminal, deps)`（監聽掛在 `terminal.element` 的 capture 階段）、`terminalLinkProviders`（讀 xterm 內部 `_core._linkProviderService.linkProviders`，形狀不對 → 功能關閉）、`linkAt` / `rangeContains`（同 Linkifier 的 `_linkAtPosition`）、`cellAtPoint`（以 `.xterm-screen` 的方框換算格子：xterm 把它設成剛好 `cols × rows` 格）、`createLinkActivationGate`。
- 接線：`TerminalPanel.tsx` 建 gate、傳給三條開啟路徑，`terminal.open` 與 provider 註冊之後 `attachTrackingLinkClicks`，卸載時 `dispose()`。
- 🔴 升級 xterm 必跑 `src/lib/__tests__/terminal-tracking-links.test.ts`（真 xterm：provider 清單的形狀與順序、Linkifier 與本模組同一事件只開一次）。

## 已知限制

- 滑鼠追蹤中的連結要按 Shift 點（BUG-255 的處理方式，U-121：B）；沒按 Shift 的點擊屬於程式，只有不重畫畫面的程式才會被 xterm 的 Linkifier 順便開啟（T1030 前就是如此，未改）。
- macOS：xterm 在 mac 不以 Shift 繞過滑鼠回報（改用 Option＋`macOptionClickForcesSelection`），所以 mac 上追蹤中的 Shift＋點擊會開連結，程式也會收到那次點擊（含 Shift 位元）。T1030 未在 macOS 實測。
- 沒有追蹤、但會定時清列重畫的程式（上表最後一列）：連結一樣留不住，T1030 未處理（不在 U-121：B 範圍）。
- Shift 滑過時的 OSC 8 tooltip 與 Linkifier 共用同一個 tooltip：Linkifier 在重畫時呼叫 `leave` 會把它收掉，手指游標仍保留（本模組自己的 inline 樣式）。
- 真 agy 確認：agy 1.5.20 的啟動畫面與 `/help` 畫面都沒有網址，不送訊息就無從點擊；T1030 以假程式重現 T1028 的現象並驗證修正。
- 往上 / 往下各只串 20 列：從距離網址開頭超過 20 列的位置查詢時，串到的文字裡沒有 `file:///`，那幾列不是連結；從前 20 列查詢時 range 的終點最多到「被查詢列 + 20」。一般路徑遠低於這個長度。
- 純文字比對沿用舊 regex：路徑含空白、`'`、`"`、`]`、`)`、`}`、`>`、`,`、`;`、`` ` `` 時在該字元結束（舊行為）。
- OSC 8 跨行：xterm 5.5 的 `OscLinkProvider` 逐列產生連結（同一個 OSC 8 連結在每一列各是一個 range），每一列都可點、滑過都顯示同一個目標；底線只畫滑鼠所在那一列（xterm 原始碼的 TODO）。
- 遠端工作區（WSL / SSH / Docker）：`file://` 指向遠端主機的路徑，`shell:open-external` 在本機以 `openPath` 開，檔案不存在時顯示找不到（既有限制，T0713 不處理）。

## 驗證清單

- `npx vitest run src/lib/__tests__/terminal-file-links.test.ts`：真 xterm 5.5.0 + Unicode 11 寬度（同 TerminalPanel）。
  - issue 範例路徑（10 個全形字）整段 range、尾端格子正確；舊演算法少 10 格的對照。
  - 網址前有全形字、網址以全形字結尾、同一行兩個連結、emoji / 組合字元。
  - 純 ASCII 多個案例與舊演算法逐一相同。
  - 跨 3 列的長路徑（從每一列查得到同一 range）、寬字提早換行、只回傳碰到該列的連結、20 列上限。
  - OSC 8：http / https / file 呼叫 `openExternal`；`javascript:` 等不呼叫、log 只含 scheme 與長度；hover / leave；經 xterm 真的 `OscLinkProvider`（顯示文字 `README`、目標 `file:///…`）；沒有 `linkHandler` 時 file 連結被丟掉的對照；tooltip DOM。
  - `WebLinksAddon` http(s)：全形字、跨行。
- e2e `e2e/v072-pre6-terminal-links.spec.ts`（T0728；隔離實例、Windows ConPTY 的 pwsh 分頁，node 腳本在固定列印出內容，主行程 `shell:open-external` 換成只記錄參數）：① 含全形字的路徑第一格 / 最後一格是連結、前後一格不是，點最後一格送出完整路徑；② 超過終端寬度而換行的路徑，點第二列（含最後一格）送出同一個完整路徑；③ OSC 8（顯示 `README`、目標 `file:///…`）滑過 tooltip 顯示目標、點下送出目標、離開後 tooltip 消失；④ OSC 8 `javascript:` 不送出、日誌只有 scheme 與長度；⑤ `https://`（WebLinksAddon）照舊。需先 `npx vite build`。
- `npx vitest run src/lib/__tests__/terminal-tracking-links.test.ts`（T1030）：真 xterm（jsdom 沒有版面，測試給 xterm 的 mouse service 固定 10 × 20 px 的格子，xterm 因此真的送出回報、Shift＋拖曳真的選取、Linkifier 真的 hover）。追蹤中 Shift＋點擊開 https / `file:///` / OSC 8 https / OSC 8 file、`javascript:` 拒絕；放開或按下時該列是空的仍開；沒按 Shift 與 Alt＋點擊的回報照送、本模組不動作；Shift＋拖曳選取不開；沒有追蹤時不動作；Linkifier 與本模組同一事件只開一次；Shift 滑過的手指游標與 OSC 8 tooltip、按下 / 放開 Shift；不攔任何事件；`x10` / `vt200` / `drag` / `any` 都算追蹤；provider 讀不到時只記一行；雙擊第二下不再開。
- 實機：在 BAT 分頁 `printf` 含全形字的 `file:///` 路徑（窄視窗讓它換行）、Claude Code 輸出 Markdown 檔案連結（OSC 8），滑過看底線 / tooltip、點擊開檔。
