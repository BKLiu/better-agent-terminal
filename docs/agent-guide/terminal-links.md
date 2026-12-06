# 終端連結：`file:///` 範圍與 OSC 8（T0713 / BUG-174）

> CLAUDE.md「終端連結：`file:///` 範圍與 OSC 8（T0713 / BUG-174）」節的完整說明。CLAUDE.md 該節保留用途、必守規則、唯一實作位置與本檔連結。滑鼠追蹤中的 Shift＋點擊（T1030 / BUG-255）見〈滑鼠追蹤中 Shift＋點擊開連結〉；連結列在按下與放開之間被重畫時的一般點擊（T1055）見〈連結列在按下與放開之間被重畫時的點擊（T1055）〉；OSC 8 連結底線設定（T1056）見〈OSC 8 連結底線樣式與深淺（T1056，D705）〉。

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

## 連結列在按下與放開之間被重畫時的點擊（T1055）

### 原因（T1052 查證、T1055 以真 xterm 重現）

- xterm 5.5 的 Linkifier 在 mouseup 只在「放開時滑過的連結物件 === 按下時滑過的連結物件」（`_mouseDownLink === _currentLink`）時開連結。連結所在列被重新 render（`onRenderedViewportChange`）時，它先 `leave` 舊物件、再向 link provider 要一次，得到**同一個連結的新物件**並 `hover`。
- 所以程式在按鈕按住期間重畫那一列，點擊就什麼都不開。Claude Code 全螢幕會在滑鼠移進連結時重畫該列（自己的 hover 底線）；PTY 往返延遲較大時（例：Windows＋PTY holder），重畫落在按下之後，移到連結上立刻點就不開。
- T1030 只處理「滑鼠追蹤中＋Shift」且連結留不住（agy）的情況；本節處理「重畫後連結還在、但物件換了」的一般左鍵點擊，追蹤中或沒有追蹤都適用。
- 對照（`src/lib/__tests__/terminal-link-click.test.ts` 第一個測試，真 xterm）：沒有本模組時，https、OSC 8、`file:///` 三種連結在按下與放開之間重畫該列 → 都不開；不重畫 → 照常開。

### 規則

- 以三種連結的**公開** `hover` / `leave` 回呼追蹤滑鼠下的連結：OSC 8 `linkHandler`（`followLinkHandler`）、`WebLinksAddon` 的 options（`webLinksOptions`）、`file:///` provider 的連結（`followLink`，回傳複本、`activate` 不變）。
- mousedown（`terminal.element` 的 capture 階段，早於 xterm）記下格子、當時滑過的連結與選取文字；mouseup（`terminal.element` 的冒泡階段，在 Linkifier 掛在 `.xterm-screen` 的 mouseup 之後）以下條件**全部**成立才呼叫目前滑過連結**原本的** activate 一次：
  - 🔴 按下與放開都是左鍵、`detail ≤ 1`（雙擊第二下不算）；
  - 🔴 按下與放開在**同一格**（`.xterm-screen` 方框換算，同 T1030 `cellAtPoint`）；
  - 🔴 沒有拖曳選取：放開時有選取，且和按下時的選取文字不同 → 不開；
  - 🔴 按下時有滑過的連結，放開時滑過的連結**目標相同**（重畫後換成別的目標、該列變空、按下時不在連結上 → 不開）；
  - 🔴 這個 mouseup 還沒有任何開啟路徑用過（`createLinkActivationGate()` 的 `seen`，只查不佔）：Linkifier 自己開了、T1030 Shift＋點擊開了、OSC 8 拒絕的 scheme（handler 先佔再拒）都不再開。
- 開啟一律經連結原本的 activate，它照舊先 `claimLinkActivation`，所以同一事件只開一次，OSC 8 仍只開 http / https / file（其他記 `refused`）、點擊即開不加確認。
- 🔴 只觀察：不 `preventDefault` / `stopPropagation`、不改事件、不寫 PTY、xterm 送給程式的滑鼠回報不變（T0568 / T0672 / T0698）；比對 regex、`WebLinksAddon` 的 http(s) 判定不改。不讀 xterm 內部結構（只用公開回呼、`.xterm-screen` 方框與 `hasSelection` / `getSelection`）。
- 滑鼠落在 `.xterm-hover`（OSC 8 tooltip）上的按下 / 放開不算（同 Linkifier）。
- 日誌只記 scheme 與長度：`[terminal-links] click after link redraw scheme=<scheme> length=<n> terminal=<id>`。

### 和 T1030 的分工

| 情況 | 由誰開 |
|---|---|
| 不重畫的程式、沒有追蹤或追蹤中的一般點擊 | xterm Linkifier（不變） |
| 按下與放開之間重畫、重畫後連結仍在（Claude Code hover 底線） | 本模組（追蹤中或沒有追蹤都一樣） |
| 追蹤中＋Shift，連結留不住或還在 | T1030 `attachTrackingLinkClicks`（capture 階段，早於本模組；本模組看到 gate 已用過就不動作） |
| 追蹤中、不按 Shift、連結留不住（agy 全螢幕） | 不開（放開時沒有滑過的連結；維持 T1030 的已知限制） |

### 唯一實作

- `src/lib/terminal-link-click.ts`：`createRedrawnLinkClicks({ log, claimed })` → `followLinkHandler` / `followLink` / `webLinksOptions` / `attach(terminal)`。
- `src/lib/terminal-tracking-links.ts`：`createLinkActivationGate()` 回傳 `LinkActivationGate`（呼叫 = 佔用，`seen(event)` = 只查）。
- 接線：`TerminalPanel.tsx` 建 gate 與 `redrawnLinkClicks`，OSC 8 handler、WebLinksAddon 的 options、`file:///` provider 的連結都經它；`terminal.open` 後在 T1030 之後 `attach`，卸載時 `dispose()`。
- 🔴 升級 xterm 必跑 `src/lib/__tests__/terminal-link-click.test.ts`（真 xterm：第一個測試釘住 Linkifier「重畫後物件換了就不開」的行為）。

### 驗證

- `npx vitest run src/lib/__tests__/terminal-link-click.test.ts`（真 xterm，測試格子與 T1030 相同）：重畫後 https / `file:///` / OSC 8 https / OSC 8 file 點擊各開一次、日誌只有 scheme 與長度；追蹤中不按 Shift 開一次且回報照送；`javascript:` 仍被拒；按住期間重畫多次仍一次；放開在同連結的另一格 / 別列、雙擊第二下、右鍵 / 中鍵、拖曳選取、按下時不在連結上、換成別的目標、放開時該列是空的 → 都不開；不重畫時由 xterm 開、本模組不動作；追蹤中 Shift＋點擊（有 / 沒有重畫）只開一次；事件的 `preventDefault` / `stopPropagation` 次數與沒有本模組時相同、不寫 PTY。
- e2e `e2e/t1055-link-click-redraw.spec.ts`（隔離實例、Windows ConPTY 的 pwsh 分頁；node 假程式開 `?1000h ?1002h ?1003h ?1006h`、印 OSC 8 `id=` 連結，hover 模式在滑鼠進出連結時重畫該列；主行程 `shell:open-external` 換成記錄器）：static / hover 兩種模式各 3 次「停一下再點」與 3 次「移上去立刻按」都只開一次、按在連結上放開在別處不開、日誌有 `click after link redraw` 且不含目標文字。需先 `npx vite build`。
- 待實機：Windows＋PTY holder 下 Claude Code 輸出的連結一般點擊。

## OSC 8 連結底線樣式與深淺（T1056，D705）

### 原因

xterm 5.5 把每個 OSC 8 連結畫成文字色的虛線：`ExtendedAttrs` 只要格子有 `urlId`，`underlineStyle` 一律回 `UnderlineStyle.DASHED`，沒有選項可改。Claude Code 輸出大量檔案連結時虛線很顯眼。外部 PR #27 加了設定，但把預設改成點線 35%，會改變所有使用者的外觀；U-134 選 C，條件是預設不改外觀（D705）。本單參考 PR 的做法重寫，沒有套用 PR 的 patch。

### 規則

- Settings → 外觀 →「連結底線」：樣式 `default`（xterm 原樣：虛線、文字色）/ `dotted` / `dashed` / `solid` / `none`，以及深淺 10～100%（底線顏色在終端背景色與前景色之間混色；`default` / `none` 不顯示深淺）。設定鍵 `terminalLinkUnderline`（`{ style, strength }`），讀取一律經 `normalizeLinkUnderlineSettings`，沒有或格式不對 = `{ style: 'default', strength: 35 }`。
- 🔴 預設 `default`：不安裝任何 patch、不讀 xterm 內部；從其他樣式切回 `default` 時還原 xterm 原本的 getter。沒改設定的使用者外觀與 T1056 前完全相同。
- 🔴 只改「有 `urlId`、而且格子自己沒有底線樣式」的格子；其他格子（`ESC[4m` / `ESC[4:3m` 等程式自己加的底線，不論是不是連結；沒有連結的格子）一律呼叫 xterm 原本的 getter，畫法不變。程式用 `SGR 58` 指定的底線顏色保留。setter 不動，寫進緩衝區的資料與沒有 patch 時相同。
- 🔴 滑過連結時 xterm 的實線底線（renderer 另外畫）、手指游標、BAT 的 tooltip 不變；不碰 PTY 輸出、`onData`、連結偵測與點擊（T0713 / T1030 / T1055）。
- 改的是 xterm 共用的 `ExtendedAttrs` 原型：同一個 renderer 的所有終端一起套用（設定本來就是全域）。設定或終端色彩改變時，每個 TerminalPanel 在自己的 `settingsStore.subscribe` 裡重新套用，狀態有變才 `terminal.refresh(0, rows - 1)`；不另外 fit（T0741，原本 subscribe 對 active 分頁的 `doResize` 照舊）。
- canvas renderer 把 `cell.extended.ext`（打包值）複製到自己的 `ExtendedAttrs`（沒有 `urlId`）再讀樣式與顏色；DOM renderer 讀 `underlineStyle` / `underlineColor`。三個 getter（`underlineStyle`、`underlineColor`、`ext`）都換。
- 🔴 讀 xterm 內部：`_core._inputHandler._curAttrData.extended` 的原型，以及原型上三個可設定的 accessor。找不到 → 不 patch、每個終端只記一行 `[terminal-links] link underline style not applied: xterm … not found`，xterm 照舊畫虛線。

### 唯一實作

- `src/lib/terminal-link-underline.ts`：`normalizeLinkUnderlineSettings`、`applyLinkUnderline(terminal, settings, colors, log)`（回 `default` / `applied` / `unavailable`）、`linkUnderlineKey`、`blendTerminalColor` / `linkUnderlineCssColor` / `linkUnderlineCssDecoration`（Settings 預覽）。
- 型別 `LinkUnderlineStyle` / `TerminalLinkUnderlineSettings`、`AppSettings.terminalLinkUnderline`（`src/types/index.ts`）；store `getTerminalLinkUnderline` / `setTerminalLinkUnderline`（正規化後 `save()`）。
- 接線：`TerminalPanel.tsx` 在 `CanvasAddon` 之後套用一次、settings subscribe 內重新套用；`SettingsPanel.tsx` 外觀分頁「連結底線」區塊（select＋range＋預覽）；字串 `settings.linkUnderline*`（三語）。
- 🔴 升級 xterm 必跑 `src/lib/__tests__/terminal-link-underline.test.ts`（真 xterm）。

### 驗證

- `npx vitest run src/lib/__tests__/terminal-link-underline.test.ts`（真 xterm 5.5.0）：`default` 不改原型 getter、不讀內部（`_core` 讀到即丟例外的假 terminal）；`dotted` / `dashed` / `solid` 的樣式值與混色、`none` 沒有底線（`isUnderline() = 0`）；深淺與色彩即時改變；顏色不是 hex 時用文字色；canvas 路徑（打包值複製到新的 `ExtendedAttrs`）；`ESC[4m` 連結、`ESC[4m` / `ESC[4:3m` 一般文字、一般格子在四種樣式下與 patch 前逐欄相同；`SGR 58` 顏色保留；patch 期間寫入的資料與沒有 patch 時相同；切回 `default` 還原 getter；共用原型（兩個終端）；找不到內部 / accessor 時跳過、只記一行；jsdom 開啟的 DOM renderer 重繪後 class `xterm-underline-5` → `-4`（`rgb(128, 128, 128)`）→ 沒有底線。
- `npx vitest run src/components/__tests__/settings-link-underline.test.tsx`：預設 `default`、沒有深淺滑桿；選樣式 / 深淺經 `save()` 存檔；`none` 隱藏滑桿；store 正規化；三語字串。
- 待實機：canvas renderer 下 `dotted` / `dashed` / `solid` / `none` 與深淺的實際外觀（Claude Code 的檔案連結）；滑過時的實線底線與 tooltip；切回 `default` 與 T1056 前相同。

## 已知限制

- 滑鼠追蹤中、連結留不住的程式（agy 全螢幕）要按 Shift 點（BUG-255 的處理方式，U-121：B）；重畫後連結還在的程式（Claude Code 的 hover 底線），一般點擊由上節 T1055 開。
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
