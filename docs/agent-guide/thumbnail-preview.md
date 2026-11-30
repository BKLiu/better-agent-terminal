# 終端縮圖預覽（T0667 / T0714 / T1013 / T1017，BUG-136 / BUG-175 / BUG-247）

> CLAUDE.md「終端縮圖預覽（T0667 / T0714，BUG-175）」節的完整說明。CLAUDE.md 該節保留用途、必守規則、唯一實作位置與本檔連結。

## 用途

縮圖列每個分頁的 `.thumbnail-preview` 顯示該分頁輸出的最後幾行。PTY 輸出在 `src/components/TerminalThumbnail.tsx` 以 150 ms 批次 flush：`appendPreviewInput` 累積，flush 時 `outputPreview(上一次的預覽 + 新的原始輸出)`。Claude 面板的訊息 / 串流走 `textPreview`（沒有 ANSI）。

## 歷史原因

- **T0667（BUG-136）**：codex 在 Linux / macOS PTY 以 `CSI row;col H` 重繪、幾乎不送 `\n`（T0666，WSL：145 KB 輸出、0 個 `\n`），預覽保留分頁全部輸出，每次 flush 對全部內容跑 stripAnsi、React 寫進一個 `white-space: pre` 文字節點。加上三個上限：`PREVIEW_INPUT_TAIL_CHARS` 16 Ki（stripAnsi 前的原始輸入）、`PREVIEW_LINES` 8、`PREVIEW_LINE_MAX_CHARS` 256。
- **T0714（BUG-175）**：有了上限，沒有 `\n` 的輸出仍然只是一條無限長的行，`capLine` 留的是開頭 256 字，所以預覽停在啟動畫面（外部測試者A macOS 截圖：shell 提示列、`>0q>4m`、`Claude Codev2.1.306`，之後不再更新）。另外 stripAnsi 的 CSI regex 只認 `[0-9;?]` 參數與英文字母結尾，`CSI > 0 q`（XTVERSION）、`CSI > 4 m`（modifyOtherKeys）被 `\x1b.` 只去掉 `\x1b[`，留下 `>0q>4m`。
  - T0714 實錄（WSL Ubuntu 24.04 的 `script`，claude 2.1.287，Linux PTY）：REPL 進 alt screen（`?1049h`）後**0 個 `\n`**，以 `\x1b[H` + `\r\x1b[nB`（相對下移）+ `\x1b[row;colH` 重繪，計時器 / 重試倒數只改寫一兩個字（`\x1b[H\r\x1b[81C\x1b[24B2`）。啟動送 `\x1b[>0q`。

## 規則

- 🔴 T0667 三個上限與 150 ms 批次 flush 不改；新增處理對輸入長度線性（regex 無巢狀量詞，一次掃描）。
- 🔴 不是終端模擬：不追蹤欄寬、不改寫已輸出的字、flush 之間不保留游標狀態；不用 headless xterm、不讀分頁的 xterm buffer、不碰 PTY 輸出與 `onData` 路徑。唯一例外是 agy 分頁，見下節〈agy 分頁：讀分頁的 xterm 畫面〉（T1013，D607）。
- stripAnsi 以 ECMA-48 完整語法移除 CSI：`\x1b[`、參數位元組 0x30–0x3F（`0-9 : ; < = > ?`）、中間位元組 0x20–0x2F、結束位元組 0x40–0x7E。
- `markScreenMoves`（stripAnsi 之前）掃一次原始輸入，追蹤列與欄（每次 flush 都從未知開始），留下三種標記（Unicode noncharacter U+FDD0–U+FDD2，輸出本身不會有）：

| 標記 | 何時 | flush 時的處理（`applyScreenMoves`） |
|---|---|---|
| `SOFT_BREAK` | 游標換到另一列（`CUP` / `HVP` / `VPA` / `CUU` / `CUD` / `CNL` / `CPL` / `ESC D` / `ESC E` / `ESC M`）之後第一段**看得到**的文字前 | 開新的一行（目前這行已是空的則不加） |
| `UPDATE_IN_PLACE` | 同上，但那段文字從第 2 欄以後開始、看得到的字少於 `IN_PLACE_UPDATE_MAX_CHARS`（8） | 丟掉到下一個標記或 `\n` 為止的文字（原地更新的計時器、計數、spinner，否則每跳一下就多一行） |
| `SCREEN_RESET` | `CSI 2 J`、`CSI ? 1049 / 1047 / 47 h` 或 `l` | 預覽從最後一個之後重新開始 |

- 換列後沒有寫字、只寫空白 / 框線（會被濾掉的字）、或接著就是 `\n`：不加行。所以只用 `\n` 換列的輸出（一般 shell）結果與修正前相同。
- 同一列（已知列號）的 `CUP` 不換行。**列號未知時**（每次 flush 的開頭）`CSI row;col H` 且欄 > 1：視為同一列內跳欄、不換行（ConPTY 重畫 PSReadLine 提示列就是這樣：`PS C:\Users\demo>\x1b[1C\x1b[30;19H> for …`），與修正前相同；欄 = 1 則換行。
- `ESC 8`（DECRC）只把列、欄設成未知，不換行。
- `textPreview`（Claude 面板）不受影響：只有 PTY 輸出走 `markScreenMoves`。

## agy 分頁：讀分頁的 xterm 畫面（T1013 / BUG-247，D607）

**現象**：agy（Antigravity CLI）主畫面在一般 buffer 原地重畫，`outputPreview` 的預覽裡同一組狀態列有 2～3 份、留下已經消失的 `Generating …` 行，偶爾兩列併成一行（`… 0% (1M)Auto mode: …`），回答那一列也會被擠出 8 行之外。

**實錄**（T1013，agy 1.5.20、Windows ConPTY、隔離實例、分頁 137×35，去識別化後存在 `src/lib/__tests__/fixtures/agy-1.5.20-conpty-redraw.json`）：

- 用到的序列：`CSI row;col H` 306 次、`CSI K` 476、`
` 360、`CSI n C` 22、`CSI n X` 10、`CSI 2 J` 2、`?1049h/l` 各 1（登入畫面在 alt screen，之後回一般 buffer）；沒有 `CSI n A/B/G/d`。
- 每一幀（約 30–110 ms）以 `CSI 11;1H> <輸入> CSI K 
 <spinner> CSI 17;1H 👤 <狀態列> CSI K 
 🎯 <狀態列> CSI K CSI 14;3H` 回到同幾列重畫；48 次 flush 中 42 次含 ≥ 2 幀。
- 重播（`TerminalThumbnail` 的批次：第一個 chunk 起算 150 ms）與實機 DOM 預覽 45 筆中 43 筆逐字相同。`outputPreview`：48 次 flush 有 42 次有問題，314 行中 116 行重複、18 行不在畫面上。

**原因**（`outputPreview` 規則內修不了）：

1. 換到另一列後寫的字一律開新行，沒有「同一列再寫一次就取代」；跨 flush 時上一次的預覽只剩純文字（沒有列號），新的一幀只能接在後面 → 重複與舊 spinner 行。
2. flush 邊界落在「游標已移到別列、還沒寫字」時，新 flush 開頭的字接在上一行後面；接著的「列號未知、欄 > 1」的 `CUP` 照 ConPTY PSReadLine 規則不換行 → 併行。
3. ConPTY 只送變動的格子（`CSI 14;6H nerati`），spinner 文字是片段。
4. 回答後 ConPTY 以 `
 CSI K` × 15 清掉下方（純 `
` 空行，規則不變），之後只重畫輸入列與狀態列，回答那一列不再寫出。

**規則**：

- 只有 agy 分頁（`usesScreenPreview(screenPreviewPresetOf(tab))` 為真）：分頁自己的 `agentPreset === 'antigravity-cli'`（面板派工的 agy 分頁也記這個值，T1003），或 helper 派工的 agy Worker 分頁的 `previewAgentPreset`（T1017，見下）；🔴 不從輸出內容猜 agent。其他分頁、Claude 面板 `textPreview`、T0667 三個上限、150 ms flush、`outputPreview` 的規則與測試期望值都不變。
- 150 ms flush 時，該分頁的 xterm 有註冊（TerminalPanel 掛載中）→ 預覽 = 目前 active buffer **可見畫面**（`viewportY` 起 `rows` 列，`translateToString(true)`）最後 `PREVIEW_LINES` 個非空白列，每列以 `PREVIEW_LINE_MAX_CHARS` 截斷；`stripAnsi` 會濾掉的字元（Powerline / Nerd Font 圖示、braille、框線）一樣濾掉，所以只有 `─` 的分隔列算空白。沒有註冊的 xterm → 照舊 `outputPreview`。
- xterm 在之後的 task（`setTimeout`）才解析寫入的資料，flush 前一刻到的輸出可能還不在畫面上：讀完後掛一個一次性的 `onWriteParsed`，xterm 下一次解析完再讀一次（每個分頁最多一個；🔴 不新增 timer、不輪詢）。
- 🔴 唯讀：不寫 xterm、不寫 PTY、不改 `onData` / 輸出路徑；取得 xterm 實例只經 TerminalPanel 註冊（`registerTerminalScreen`，在 `terminal.dispose()` 前解除），🔴 不經 React fiber。
- helper 派工的 agy Worker 分頁（T1017）：塔台以 `bat-terminal.mjs --agent agy` 派出的分頁在 store 沒有 `agentPreset`（T0698 Q-1；設了會讓 ⏻ 重啟 / 還原自己啟動 agy、改存檔與標題），但主行程已把 PTY 記成 `antigravity-cli`（`createWithCommand` 的 `agentPreset`，BUG-155 / T0639）。`terminal:created-externally` 只在這個 preset 是 agy 時多帶 `ptyAgentPreset`（`createdExternallyPreviewPreset`；其他 agent 與 raw command 模式的 payload 不變），`addExternalTerminal` 存成 `previewAgentPreset`。🔴 這個欄位不寫進存檔、不是 `agentPreset`，只有 `screenPreviewPresetOf` 讀它（還原、⏻、啟動命令、標題、滾輪回報 T0698、hooks / OSC 判斷、權杖角色都不讀；`t1017-helper-agy-worker-preview.test.ts` source guard）。遠端視窗：headless bat-server 共用同一個 `createWithCommand`，事件欄位整個轉送（`translateRemoteEventArgs` 只改 `cwd`），所以一併涵蓋；舊 bat-server 不帶 → 照舊 `outputPreview`。
- 唯一實作 `src/lib/terminal-screen-preview.ts`（`usesScreenPreview`、`screenPreviewPresetOf`、`createdExternallyPreviewPreset`、`screenPreview`、`registerTerminalScreen`、`refreshScreenPreview`）；`TerminalThumbnail.tsx` 的 flush 只接線（`refreshScreenPreview` 回 false 才 `outputPreview(raw)`），`TerminalPanel.tsx` 只註冊 / 解除。

**修正前 / 後**（同一段實錄）：

| 比對 | 修正前（`outputPreview`） | 修正後（畫面） |
|---|---|---|
| 真 xterm 重播 26 次 flush（`terminal-screen-preview.test.ts`） | 狀態列 ≥ 2 份的 flush > 10 次、有 3 份與併行行、最後沒有回答 `ok` | 每次 flush 每組狀態列 ≤ 1 份、沒有併行、最後 8 行 = 畫面最後 8 個非空白列（含 `  ok`） |
| 隔離實例：一般分頁以 node 依原始時間重播實錄（經 ConPTY），每 500 ms 取樣 35 次 | 18 次有重複狀態列、31 次有不在畫面上的行 | — |
| 隔離實例：agy 分頁（`antigravity-cli`，真的 agy 啟動後的主畫面）取樣 36＋35 次 | — | 0 次重複、0 行不在畫面上 |

**已知限制**：

- helper 派工的 agy Worker 分頁（T1017）只在建立時從事件拿到 `previewAgentPreset`：BAT 重開後還原的分頁、分離到 detached 視窗後在那個視窗裡的分頁（都從存檔載入）沒有這個欄位 → 照舊 `outputPreview`；主行程重開後也不記得這個 PTY 是 agy。舊版 bat-server 建立的遠端分頁同樣照舊。
- 同一個 helper agy 分頁在 agy 結束後 ⏻ 重啟（只開 shell，不啟動 agy）仍讀畫面（主行程 `pty:restart` 也保留 PTY 的 preset），顯示的是 shell 畫面最後 8 個非空白列。
- 預覽是可見畫面：使用者往上捲時縮圖跟著顯示捲到的那幾列；畫面最下面若是空白就顯示較少行。
- agy 長對話捲動（另一個候選）沒有實測；預覽讀的是畫面，與捲動方式無關。
- 只在有 PTY 輸出時更新（沿用 flush），xterm 自己改變畫面（例如 resize 重排）但沒有新輸出時，預覽等到下一次輸出。

## 唯一實作

- `src/lib/thumbnail-preview.ts`：`stripAnsi`、`markScreenMoves`、`applyScreenMoves`、`outputPreview`、`IN_PLACE_UPDATE_MAX_CHARS`。不 import electron / DOM。
- `src/lib/terminal-screen-preview.ts`（T1013）：agy 分頁的畫面預覽，見上節。
- 呼叫端 `src/components/TerminalThumbnail.tsx`（T0714 未改；T1013 加 agy 分頁的分支；T1017 改問 `screenPreviewPresetOf`）；helper agy Worker 的 preset：主行程 `createWithCommand`（`electron/terminal-command-handlers.ts`，`ptyAgentPreset`）→ `workspaceStore.addExternalTerminal`（`previewAgentPreset`，T1017）；xterm 註冊在 `src/components/TerminalPanel.tsx`（T1013）。

## 行為變化（Windows ConPTY）

ConPTY 以 `CSI row;1 H` 跳過空白列時（cmd 啟動訊息後、`dir` 的「目錄:」與表頭之間），修正前兩列被黏成一行（`… 權利。C:\Users\demo>`），修正後分成兩行，與實際畫面相同。其餘 ConPTY 輸出結果不變。

T0714 以 node-pty（ConPTY）實錄 pwsh / cmd，逐 chunk flush，與修正前比較，並以 xterm 實例算出的實際畫面為基準（預覽每行出現在畫面某列的比例 / 畫面最後一列有沒有出現在預覽）：

| 錄製 | flush 數 | 結果與修正前不同 | 修正前 | 修正後 |
|---|---|---|---|---|
| pwsh：指令一次寫入（`dir`、40 行輸出、`Write-Progress`、`cls`） | 3638 | 0 | 67.9% / 68.1% | 67.9% / 68.1% |
| pwsh：逐字輸入（PSReadLine 預測） | 373 | 172（全是被黏住的列分開） | 54.1% / 21.4% | 56.8% / 21.4% |
| cmd：逐字輸入 | 194 | 192（同上，啟動訊息後的提示列） | 38.2% / 100% | 100% / 100% |
| claude 2.1.287 REPL（Linux PTY，依畫面更新切塊） | 56 | — | 0% / 3.6% | 51.2% / 87.5% |

ConPTY 錄製的 chunk 沒有一個停在跳脫序列中間（pwsh 3638 / 373、cmd 194 個 chunk 都是 0）。

## 已知限制

- 原地更新的判斷只看第一段文字的起始欄與長度：從第 2 欄以後寫入、少於 8 個字的新內容（例如很短的縮排行）會被丟掉；8 個字以上的原地更新（例如 `… · Retrying in 10`）會變成一行。
- 跨 flush 不保留游標：flush 開頭的第一個絕對移動列號未知；列號未知、欄 > 1 的 `CUP` 不換行，所以 codex 這類 diff 輸出在 flush 開頭的那一段可能接在上一行後面（上一行仍以前 256 字為準）。
- 不量欄寬：全形字、組合字只影響原地更新的判斷，不影響文字內容。
- 跳脫序列被切在兩次 flush 之間時（Linux PTY 讀取恰好切在序列中間，且 flush 恰好在那時），後半段會變成文字（T0714 之前就是如此，未改）。
- 預覽是「最近寫出的列」，不是畫面最下面幾列：全螢幕 TUI 的最後幾行通常是輸入框、狀態列等固定區域。

## 驗證清單

- `src/lib/__tests__/thumbnail-preview.test.ts`：BUG-175 兩個原因（以修正前的實作重現：停在啟動畫面、`>0q>4m`）、各標記規則、claude 形態的 session（transcript 行、原地計時器）、codex 形態畫面的每個切點、1 MiB 無 `\n` 輸入的耗時上限、ConPTY 樣本與修正前相同、ConPTY 跳列的行為變化。
- `src/components/__tests__/terminal-thumbnail-preview.test.tsx`：經 TerminalThumbnail 的 150 ms flush，claude 形態輸出跟著最新行更新、沒有 `>0q`。
- `src/lib/__tests__/terminal-screen-preview.test.ts`（T1013，真 xterm 實例，🔴 升級 xterm 必跑）：agy 實錄修正前的重複 / 併行 / 回答被擠掉、修正後與畫面一致；可見畫面、截斷、分隔列；只有 `antigravity-cli`；一次性 `onWriteParsed` 重讀；接線與唯讀的 source guard。`src/components/__tests__/terminal-thumbnail-screen-preview.test.tsx`：經 flush，agy 分頁讀畫面、claude 分頁與沒有 xterm 的 agy 分頁照舊 `outputPreview`；T1017：helper agy Worker（`previewAgentPreset`）讀畫面、helper codex Worker 與 shell 照舊。
- T1017：`src/lib/__tests__/t1017-helper-agy-worker-preview.test.ts`（store 存 `previewAgentPreset` 不存 `agentPreset`、實錄重播後 helper agy 分頁 = 畫面、claude / codex / shell = `outputPreview`、不寫進存檔、只有預覽讀它的 source guard）、`electron/__tests__/t1017-created-externally-pty-preset.test.ts`（helper agy 派工帶 `ptyAgentPreset`、claude / codex / gemini 不帶、raw command 模式不論 payload 都不帶）。
- 實機：macOS / Linux 上開 claude / codex Worker，縮圖跟著對話更新、沒有 `>0q>4m`；Windows 上 pwsh / cmd 分頁的縮圖與修正前相同（除了上表的跳列）；agy 分頁的縮圖與分頁畫面最後 8 個非空白列相同（T1013）。
