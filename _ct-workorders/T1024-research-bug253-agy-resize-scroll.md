---
schema_version: 1
schema_kind: workorder
id: T1024
title: "研究 BUG-253：agy 分頁 resize 後跑到 session 最上方、沒有「移到最下面」按鈕——查證原因、重現、提出修法（先不改程式）"
type: research
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T11:15:06+08:00"
updated_at: "2026-11-30T11:35:09+08:00"
started_at: "2026-11-30T11:16:42+08:00"
completed_at: "2026-11-30T11:35:09+08:00"
session_ids:
  - "b020adb5-0cf2-4637-9a42-8fa716ea1b59"
depends_on: []
related:
  - "BUG-253；PLAN-071 / T0986（agy preset、實機紀錄）；T1013（agy 原地重畫實錄 `src/lib/__tests__/fixtures/agy-1.5.20-conpty-redraw.json`）；T0572 / T0741（resize / fit 規則，`canFitTerminalContainer`、`doResize`）；T0698（codex 滾輪）；`ClaudeAgentPanel.tsx` / `CodexAgentPanel.tsx` 的 scroll-to-bottom；D634"
affects_files:
  - _ct-workorders/T1024-research-bug253-agy-resize-scroll.md
  - _ct-workorders/BUG-253-agy-tab-resize-jumps-to-top.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
research_max_questions: 3
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 研究單：不改產品程式、不 commit 產品檔；暫時的重現腳本放 scratchpad 或 worktree 的 git 忽略目錄，不進 repo。只在 `ct/T1024` 寫本工單與 BUG-253（主 checkout 用 `git -C \"$CT_HOME\" commit --only <這兩個檔>`）。"
  - "🔴 外部測試者以代稱「外部測試者B」稱呼（D176），工單 / BUG / commit 不寫真名、不寫他的路徑或帳號。"
  - "🔴 查證（回報區〈原因〉，附證據）：① resize（最大化、還原、拖拉）時 BAT 這邊發生什麼：`doResize` → `fitAddon.fit()` → xterm reflow → `pty:resize`；xterm 的 viewport（`buffer.active.viewportY` / `baseY`）在 reflow 前後怎麼變；BAT 有沒有任何「resize 後捲到底」或保留捲動位置的程式。② agy 收到 SIGWINCH（ConPTY resize）後送了什麼：以隔離實例記錄 resize 前後的 PTY 原始輸出（`CSI 2 J`、`CSI 3 J`、`CSI H`、`?1049`、大量 `\\r\\n` 等），判斷是 agy 的重畫把 viewport 推到頂端、還是 xterm reflow / BAT 造成。③ 對照：同樣 resize 時 claude CLI 分頁、codex 分頁、一般 pwsh 分頁的行為。④「移到最下面的按鈕」：確認使用者說的 claude 按鈕是 BAT 的（只有 Claude / Codex Agent 面板有，`ClaudeAgentPanel.tsx`）還是 claude CLI 自己 TUI 的；BAT 終端分頁目前有沒有任何回到底部的入口（快捷鍵、右鍵、縮圖）。⑤ 是否只在 Windows ConPTY、只在一般 buffer、或與 `scrollback` 長度有關。"
  - "🔴 重現：隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者的安裝版 BAT 與 userData；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）。先用假 agy（重播 T1013 實錄，並在收到 resize 時重送一次真實 agy 的 resize 輸出——若沒有真實 resize 實錄，就先記錄一次）。需要真 agy 時：只在測試家目錄、不登入就能看到的畫面優先；若必須用到模型回答，最多送 1 則短訊息，且先以 Q 問塔台。截圖存 git 忽略的目錄。"
  - "🔴 產出：回報區〈原因〉〈重現步驟〉〈修法方案〉——2～3 個方案（例：BAT 在 resize 前記住是否在最下方、reflow / 重畫後恢復；agy 分頁限定或所有終端分頁的「回到最下面」浮動按鈕；只在 agy 分頁處理 `CSI 3 J` 類序列），各寫影響範圍（只 agy / 所有分頁）、對 claude / codex / shell 的不回歸風險、需要改的唯一實作位置與 CLAUDE.md 規則（T0572 / T0741 / T0698 / T1013 的 🔴 條目）。附塔台建議。不實作。"
  - "🔴 Git：worktree 不 commit 產品檔；禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；長內容用 Write / Edit（R-G005）。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1024 — 研究 BUG-253：agy 分頁 resize 後跑到最上方

## 背景

外部測試者B 回報（使用者轉述，2026-11-30 11:13）：agy 分頁重新渲染（視窗放到最大、縮小等 resize）時會跑到 session 最上方；agy 分頁也沒有像 claude 那樣「移到最下面」的按鈕。還沒確認是不是只有他的環境會這樣（D634）。

## 範圍

- 查證 resize 時 BAT 與 agy 各做了什麼、為何跑到頂端；重現；釐清「移到最下面按鈕」指的是什麼；提出修法方案與建議。

## 不做

- 改產品程式（方案由塔台 / 使用者決定後另開實作單）；發版。

## 驗收

- [x] 回報區〈原因〉（附原始輸出 / viewport 數據）、〈重現步驟〉
- [x] claude / codex / pwsh 對照
- [x] 〈修法方案〉2～3 個＋建議
- [x] BUG-253 補〈原因〉摘要（狀態留給塔台）

## 塔台補充（執行中 #1）

> 2026-11-30T11:26:03+08:00。使用者以截圖確認了「移到最下面的按鈕」是哪一個。範圍與驗收不變，只回答了 memory_overrides 第 3 點 ④。

- **「移到最下面」按鈕 = claude CLI 自己 TUI 的提示**：claude CLI 分頁捲離底部時，畫面上出現 `Jump to bottom (ctrl+End) ↓`。這是 claude 在自己的畫面內畫出來的，不是 BAT 的元件；BAT 的 scroll-to-bottom 只在 Claude / Codex Agent 面板。
- 因此〈修法方案〉請分清楚：
  - (a) agy 自己的 TUI 沒有這個提示：這是 agy 的功能差異，BAT 只能記錄或回報給上游。
  - (b) BAT 是否要在終端分頁提供自己的「回到最下面」入口（浮動按鈕或快捷鍵；先查 xterm 是否已有 Ctrl+End / Shift+End 之類的行為），以及它和 claude CLI 自己的提示會不會重複或衝突（例如只在 agy 分頁顯示、或只在 xterm viewport 不在底部時顯示）。
  - 另外查：claude CLI 的 `ctrl+End` 是 claude 自己處理的按鍵，BAT 不得攔截它。

---

## 回報區

### 待塔台決策

#### Q-1：要不要對真 agy 送 1 則短訊息，確認長對話時 resize 的重畫是不是從頭印整段對話？
- **提問時間**：2026-11-30T11:29:29+08:00
- **已查到的**：BAT 端的機制已在隔離實例以假 agy 重現（視窗放大時 `.xterm-viewport` 先變高 → 瀏覽器夾住 scrollTop 觸發 DOM scroll → xterm 把它當成使用者往上捲（`isUserScrolling = true`）→ agy 的 `CSI 2J`＋`CSI 3J`＋`CSI H` 把 viewport 設成 0，之後重畫的輸出不再跟到底 → 停在最上方）。真 agy（沒有對話、只有啟動畫面）的 resize 輸出也已錄到：每次都是 `CSI 2J CSI 3J CSI H`＋從頂端重畫。還沒確認的只有一點：**對話比一屏長時，agy 重畫是印整段對話（會跑到最上方），還是只畫一屏（不會跑到最上方，但對話會從 scrollback 消失）**。
- **選項**：
  - A. 在隔離實例的真 agy 分頁送 1 則短訊息（例「列出 1 到 80，每行一個數字，不要其他文字」，回答約 80 行、超過一屏），再最大化 / 還原，記錄輸出與 viewport。用使用者 agy 配額 1 則。
  - B. 不送，原因寫「假 agy 重現＋真 agy 啟動畫面錄製」，長對話的重畫方式列為未驗證。
  - 其他。
- **建議**：A。修法方案的影響範圍取決於這一點（整段重印 → 跑到頂端；只畫一屏 → 是另一種現象）。只送 1 則、回答不含任何個人資料。
- **影響**：選 B 時〈原因〉第 ② 點會標「長對話未實測」。
- **阻擋後續步驟**：否（其他對照與方案照做，只差這一筆證據）。
- **塔台答覆 Q-1**：A（經 BAT 通道，2026-11-30T11:30:28+08:00）。只送 1 則、只在隔離實例與測試資料夾、同一則回答量完所有 resize、fixture 先去識別化、送不成就停並標 B。

### 完成狀態

- **狀態**：DONE（研究單，不改程式；L177）
- **session_id**：b020adb5-0cf2-4637-9a42-8fa716ea1b59
- **結論一句話**：BUG-253 可穩定重現，不是外部測試者B 環境特有。agy 1.5.20 每次 resize 都送 `CSI 2J`＋`CSI 3J`＋`CSI H`，然後**從頂端重印整段對話**；xterm 5.5 在瀏覽器裡把「scroll 區縮短、scrollTop 被夾住」產生的非同步 DOM `scroll` 事件當成使用者往上捲（`isUserScrolling = true`），之後的輸出不再跟到底，畫面就停在對話最上方。BAT 的終端分頁沒有任何「回到最下面」入口；使用者說的按鈕是 claude CLI 自己 TUI 的 `Jump to bottom (ctrl+End)`。
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"`；C-1 工單在 `$CT_HOME/_ct-workorders/`；C-3 兩個 `affects_files` 都在 `_ct-workorders/`（不適用）；C-2 無 `branch`。`CT_HOME` 已設、`CT_WORKTREE_BRANCH` = `ct/T1024`；`BAT_WORKSPACE_ID` 有設（只記錄）；`BAT_REMOTE_TOKEN` 已設定。
- **branch** `ct/T1024`／**base_sha** `f1ef1d15164406782e872cee4261c6228dc6f225`／**validated_sha** = **head_sha** `f1ef1d15164406782e872cee4261c6228dc6f225`（worktree 沒有任何產品 commit；`git -C "$CT_WORKTREE" status --porcelain` 為空，`node_modules` / `dist-electron` 是 git 忽略的建置產物）。
- **驗證閘**：研究單沒有 build / test 閘；證據分道見下。worktree 有 `npm ci` 與 `npx vite build`（exit 0），只為了跑隔離實例。

### 原因

**證據分道**：(S) 原始碼閱讀；(R) node-pty（ConPTY）直接錄製原始輸出；(E) 隔離 BAT 實例（worktree source build、`--runtime=e2e-t1024-probe-<ts>`、隔離 userData，env 去掉 `BAT_*` / `CT_*` / `CLAUDE*` / `CODEX_*` / `ANTIGRAVITY_*`，從 Git Bash 以 `env -u ORIGINAL_PATH` 啟動），每個動畫幀與每個 `onScroll` / DOM `scroll` 事件記錄 xterm `buffer.active.viewportY` / `baseY` / `length`、`.xterm-viewport` 的 `scrollTop` / `scrollHeight` / `clientHeight` 與 xterm 內部 `isUserScrolling`。視窗大小以主行程 `BrowserWindow.maximize()` / `unmaximize()` / `setBounds()` 改變（= 真的最大化、還原、拖拉）。

**① BAT 在 resize 時做了什麼（S＋E）**
- `TerminalPanel.tsx` 的 `ResizeObserver` 以 200 ms debounce 呼叫 `doResize` → `canFitTerminalContainer` → `fitAddon.fit()` → 尺寸有變才 `pty.resize`。BAT **沒有**任何「resize 後捲到底」或保留捲動位置的程式；`scrollback: 10000`；沒有設 xterm 的 `windowsPty`（所以 Windows 上 xterm 自己也會 reflow，ConPTY 再重印一次可見區；與本 BUG 無直接關係）。
- xterm 5.5 `Viewport._handleScroll`（`src/browser/Viewport.ts`）只要 DOM `scroll` 事件不是 xterm 自己設 scrollTop 造成的，就換算 `round(scrollTop / rowHeight) - ydisp` 呼叫 `scrollLines`；往上 → `isUserScrolling = true`。`BufferService.scroll` 在 `isUserScrolling` 時新行不移動 `ydisp`。
- 實測有兩條路會讓 xterm 誤以為使用者往上捲：
  - **路徑 1（所有分頁）**：容器先變大（debounce 200 ms 內還沒 fit），`.xterm-viewport` 的 `clientHeight` 變大、`scrollHeight` 不變 → 瀏覽器把 scrollTop 夾小 → DOM scroll → `ydisp` 少 5 列、`isUserScrolling = true`。pwsh 分頁最大化：`vy 270 → 265`（21–29 ms，dom-scroll），之後一直停在底部上方 5 列（`vy 260 / by 265`），要使用者自己捲回去。
  - **路徑 2（送 `CSI 3J` 再重印超過一屏的程式）**：`CSI 3J` 把 scrollback 清掉（`ydisp = ybase = 0`），scroll 區變成一屏高 → 瀏覽器把 scrollTop 夾成 0，**但這個 scroll 事件是非同步的**；同一批輸出裡 agy 已重印整段對話、`ybase` 長到 64，事件這時才到 → `diff = 0 - 64` → `scrollLines(-64)` → `ydisp = 0`、`isUserScrolling = true` → 畫面停在對話第一列（agy 標題）。
  - 真 agy「還原」那次的時間線（E，`agylong-restore`）：`0 ms vy=60 by=60` → `223 ms dom-scroll`（fit）→ `386 ms onScroll vy=0 by=0 len=32`（`CSI 3J`）→ `402 ms vy 1…11` 跟著輸出 → **`406 ms dom-scroll vy=0 by=64 st=0 us=true`** → 最後 `vy=0 by=65`。最大化那次 DOM scroll 剛好在 `ybase` 還是 0 時到（`421 ms dom-scroll vy=0 by=0 us=false`），所以停在底部——**結果取決於事件與輸出的先後，是間歇性的**。

**② agy 收到 resize 後送了什麼（R＋E）**
- agy 1.5.20（Windows、ConPTY，`AGY_CLI_OSC7501=on`）每次 resize：先是 ConPTY 自己的重印（`CSI 8;rows;cols t`、`CSI H`＋可見列），約 150–200 ms 後 agy 送 `CSI 2J` `CSI 3J` `CSI H`，再**從頂端重畫整個 UI**。6 種 resize（最大化、還原、拉窄、拉寬、變矮、變高）每次都是 `CSI 2J:1 CSI 3J:1`，沒有 `?1049h/l`、沒有 `CSI r`。
- 長對話（Q-1 答 A，送 1 則「列出 1 到 80，每行一個數字，不要其他文字」，agy 回 80 行）：6 次 resize 每次在 `CSI 3J` 之後都重印 **標題＋全部 80 行回答＋輸入框**（`1..80` 全在、含 `Antigravity CLI` 標題），重印完的 buffer 是 97 列。所以「跑到 session 最上方」= 停在 agy 重印的第一列（標題）。
- 隔離實例結果（真 agy、同一則回答）：

  | resize | 結束時 viewportY / baseY | 停在 |
  |---|---|---|
  | 最大化 | 60 / 60 | 底部 |
  | 還原 | **0 / 65** | **最上方** |
  | 拉窄 | **0 / 65** | **最上方** |
  | 拉寬 | **0 / 65** | **最上方** |
  | 變矮 | 81 / 81 | 底部 |
  | 變高 | **0 / 65** | **最上方** |

- 副作用（照實記錄）：`CSI 3J` 也把 agy 啟動前的 shell 輸出（本次 300 行 filler）從 scrollback 刪掉；agy 只畫一屏時（沒有長對話）沒有 scrollback，不會跑到上方。
- 判斷：「把 viewport 推到頂端」是 **xterm（瀏覽器端）處理 `CSI 3J` 之後的 DOM scroll 競態**，觸發條件是 agy 的「`CSI 3J`＋整段重印」；不是 BAT 主行程、不是 ConPTY、也不是 xterm reflow 本身（pwsh 只有 ConPTY 重印時不會跑到頂端）。

**③ 對照（R＋E）**

| 分頁 | resize 時的輸出 | xterm 的 buffer | 結果 |
|---|---|---|---|
| agy 1.5.20 | `CSI 2J`＋`CSI 3J`＋`CSI H`＋整段重印 | normal | 間歇跑到最上方（上表 4 / 6） |
| 假 agy `full`（同樣序列、200 行對話） | 同上 | normal | 6 / 6 停在最上方（`vy=0 by=173~194`） |
| 假 agy `screen`（`CSI 3J` 後只畫一屏） | `CSI 2J`＋`CSI 3J`＋一屏 | normal | 不會跑到上方（沒有 scrollback 了） |
| 假 agy `noclear3`（`CSI 2J`＋`CSI H`，不送 `3J`） | 整段重印 | normal | 不會到最上方，但停在舊位置（`vy 445~460`、`by` 長到 1547，scrollback 每次多一份對話） |
| 假 agy `none`（不重畫，只有 ConPTY 重印） | ConPTY | normal | 停在底部上方 5 列（路徑 1） |
| pwsh | ConPTY 重印（`CSI H`＋可見列），沒有 `2J/3J` | normal | 最大化後停在底部上方 5 列，之後的 resize 維持（路徑 1） |
| claude CLI 2.1.332 | 啟動即 `?1049h`（全螢幕 alt screen＋滑鼠追蹤 1000/1002/1003/1006），resize 時在 alt screen 內 `CSI 2J`＋重畫 | alt | xterm 沒有 scrollback，捲動由 claude 自己處理，不受影響 |
| codex 0.172.0（預設） | `?1049h` alt screen，resize 只重畫可見列 | alt | 不受影響 |
| codex `--no-alt-screen` | `CSI 2J`＋`CSI 3J`＋`CSI H`＋重畫（只錄製，未在 BAT 量） | normal | 推論與 agy 同型 |

**④「移到最下面」按鈕（S＋塔台補充 #1）**
- claude CLI 的按鈕是 claude 自己 TUI 畫的 `Jump to bottom (ctrl+End)` pill（claude 二進位內有 `"Jump to bottom"` 字串與「Auto-scroll the conversation view to bottom (fullscreen mode only)」設定說明），只在 claude 的全螢幕模式；BAT 的 `.scroll-to-bottom-btn` 只在 `ClaudeAgentPanel.tsx` / `CodexAgentPanel.tsx`。
- BAT 終端分頁目前回到底部的入口：沒有按鈕、沒有右鍵選單項（選單只有 複製 / 貼上 / 重設滑鼠模式 / 離開替代畫面）、縮圖也沒有。只能滾輪 / 拖捲軸、xterm 內建的 Shift+PageDown（一次一頁），或打任何字（xterm `scrollOnUserInput` 預設 true；在 agy 會打進輸入框）。xterm 5.5 的 Home / End / Ctrl+End / Shift+End 都送進 PTY，不捲動 viewport；BAT 沒有攔截這些鍵（claude 的 `ctrl+End` 要原樣送到 claude）。
- agy 1.5.20 自己的 TUI 沒有類似提示（它在 normal buffer，捲動交給終端）。

**⑤ 平台 / buffer / scrollback**
- 只在 **normal buffer**；alt screen 的程式（claude 全螢幕、codex 預設）不受影響。
- 與 `scrollback` 長度無關（10000 固定）；條件是重印內容比一屏長。
- 競態在 renderer（xterm＋Chromium），與 ConPTY 無關；ConPTY 只是把 agy 的 `CSI 3J` 原樣轉出。macOS / Linux 未實測：agy 若在這些平台送同樣序列，推論同樣會發生（未驗證）。

### 重現步驟

1. 任一平台（本次 Windows 11、BAT worktree source build）開一般終端分頁，執行 `agy`（agy 1.5.20），讓對話比一屏長（本次：一則 80 行的回答）。
2. 停在最下面，把 BAT 視窗最大化、還原、或拖拉改變大小，重複幾次。
3. 結果：多數次數畫面停在 agy 的標題列（`viewportY = 0`，`baseY` > 0）。本次 6 次中 4 次。
4. 不耗配額的重現：在一般分頁先印 300 行，再執行假 agy（每次 `process.stdout` `resize` 時送 `CSI 2J CSI 3J CSI H` 再印 200 行），6 / 6 停在最上方。錄製 / 探測腳本是暫時檔，放在 session scratchpad，沒有 commit；含帳號的原始錄製只在 scratchpad、沒有存成 fixture（實作單要 fixture 時需先去識別化：帳號、email、家目錄路徑）。

### 修法方案

前提：🔴 都不寫 PTY、不改 PTY 輸出、不改 `doResize` / `fitAddon.fit()` 的時機與 `canFitTerminalContainer` 的判斷（T0572 / T0741），不碰 xterm 的滾輪回報（T0698）、不改縮圖預覽（T1013）。

- **A. BAT 自己記住「是否在最下方」，resize 與 `CSI 3J` 之後補捲到底（建議，所有終端分頁、只在 normal buffer）**
  - 做法：以「真的使用者捲動」（wheel、Shift+PageUp/Down、拖捲軸的 mousedown、鍵盤）更新 `stickToBottom`，**不採信 resize 期間的 DOM scroll**；ResizeObserver 一觸發就凍結當下的 `stickToBottom`，fit 之後與之後一小段輸出（例：最後一次 resize / `CSI 3J` 後 1 s 內、或到輸出安靜）若原本在最下方就 `terminal.scrollToBottom()`；另以 `terminal.parser.registerCsiHandler({ final: 'J' })`（只讀、回 `false`）偵測參數 3，該批輸出 parse 完（`onWriteParsed`）再依 `stickToBottom` 捲到底。
  - 影響：所有終端分頁。agy（本 BUG）、codex `--no-alt-screen`、pwsh 的 5 列偏移（路徑 1）一起修好。
  - 不回歸：alt buffer（claude 全螢幕、codex）`scrollToBottom` 是 no-op，條件寫明只在 normal buffer；使用者真的往上捲時不動（T0904 / T0917 的 `reading` 判斷用的 `viewportY < baseY` 不受影響）。風險在「使用者正好在 resize 那一刻往上捲」的判定，需要單元測試（真 xterm 實例）＋隔離實例重跑本單的 probe。
  - 唯一實作：新增純模組（例 `src/lib/terminal-stick-to-bottom.ts`），`TerminalPanel.tsx` 只接線（ResizeObserver 回呼、`doResize` 之後、CSI handler、`onWriteParsed`）。CLAUDE.md 加一小節（3–6 行），連到新 docs。
- **B. 終端分頁的「回到最下面」浮動按鈕（可與 A 合併，所有分頁、只在 normal buffer 且 `viewportY < baseY`）**
  - 做法：比照 Agent 面板的 `.scroll-to-bottom-btn` 樣式，點了 `terminal.scrollToBottom()`；不加鍵盤快捷鍵（Shift+End 在 PSReadLine 是「選到行尾」、Ctrl+End 屬於 claude，🔴 都不得攔截）。
  - 與 claude 的 pill：claude 全螢幕在 alt buffer，按鈕不會出現，不重複；agy 分頁最需要（agy 自己沒有）。也可限定 agy 分頁，但 shell 長輸出往上捲時同樣有用，建議所有分頁。
  - 不回歸：只加 DOM 元素，不改 xterm 行為；要確認不擋住 xterm 右下角的捲軸、選取與 T0571 的 Shift+拖曳。
- **C. 升級 xterm 到 6.0.0（目前 latest，本單沒有實測是否修好）**
  - xterm 6 改寫了 viewport（是否消除這個 DOM scroll 競態未驗證）；影響全部終端，且 CLAUDE.md 有多條「升 xterm 必跑」的 🔴（T0698 讀 `_core.coreMouseService`、T0957 讀游標內部欄位、T0713 連結、T0672 / T0947 滑鼠追蹤），canvas addon 等相依也要重新評估。不建議當成本 BUG 的修法，可列為長期候選。
- **不採用：只在 agy 分頁吃掉 `CSI 3J`**——實測（假 agy `noclear3`）不送 `3J` 時仍停在舊位置（路徑 1），而且每次 resize scrollback 多一份整段對話；又要改 PTY 輸出路徑。

**塔台建議**：A＋B 開一張實作單（所有終端分頁、只在 normal buffer），驗收用本單的隔離實例 probe（真 agy 長回答 6 種 resize、pwsh、claude / codex alt screen 不變）。另可選擇把「agy 沒有 Jump to bottom、每次 resize 以 `CSI 3J` 整段重印」記成給 agy 上游的回報（BAT 只能記錄）。

### 相關通過案例判定

本單不改程式，無。

### 互動紀錄

- [11:2x] 📥 塔台補充（執行中 #1，段落時間 11:26:03；讀取時間當下未取系統時間，介於 11:26 與 11:29 之間）於〈跨 session 通知〉讀到 → 確認 ④ 是 claude CLI 自己的 `Jump to bottom (ctrl+End)`，〈修法方案〉分開 agy 功能差異與 BAT 入口，不攔截 `ctrl+End`。
- [11:29 提問／11:30 答覆] Q-1: 要不要對真 agy 送 1 則訊息驗證長對話重畫 → A（塔台，BAT 通道）: 只送 1 則、同一則量完、fixture 去識別化 → Action: 隔離實例送「列出 1 到 80，每行一個數字，不要其他文字」，agy 回 80 行，量 6 種 resize，未送第二則。

### 遭遇問題

- node-pty 錄製腳本結束時 `taskkill` 後 `conpty_console_list_agent` 印出 `AttachConsole failed`（程序已結束，無害）。
- agy 配額：送了 1 則（上限 1 則），啟動本身會連線取帳號 / 用量資訊。agy 一律以 `--settings` 把暫存資料夾的信任放在命令列，沒有改使用者的 agy 設定。
- 收尾：隔離實例 Terminal Server 已結束、runtime userData 已刪（log `runtime userData removed: true`，共 3 次）、暫存資料夾已刪；使用者的安裝版 BAT 未碰。

### 後續

- 依〈塔台建議〉開實作單（A＋B）。
- （選用）回報 agy 上游。

