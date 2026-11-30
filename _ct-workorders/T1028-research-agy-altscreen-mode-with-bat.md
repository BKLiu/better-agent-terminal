---
schema_version: 1
schema_kind: workorder
id: T1028
title: "實測：agy Rendering Mode 改成 `full screen (altscreen)` 後的 resize 行為與 BAT 的 agy 功能（含套用到使用者的 agy 設定）"
type: research
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T12:25:48+08:00"
started_at: "2026-11-30T12:26:57+08:00"
completed_at: "2026-11-30T12:46:46+08:00"
updated_at: "2026-11-30T12:46:46+08:00"
session_ids:
  - "a298cbe3-08d7-4978-ac8f-85d1733dbba4"
depends_on: []
related:
  - "D645（agy 1.5.20：`/config` Rendering Mode `full screen (altscreen)`、設定鍵 `altScreenMode`、`clearScrollbackOnResize`）；BUG-253 / T1024 / T1026（一般畫面跟到底＋按鈕，alt buffer 不動作）；T0988 / T0993（agy OSC 7501 狀態、`kind=question` 選單紀錄、Esc 交接）；T1013 / T1017（agy 縮圖讀畫面）；T1015 / T1019（BAT agy plugin）；T0568 / T0672（右鍵選單、滑鼠追蹤）；T1024 / T1015〈隔離實例〉做法；D646"
affects_files:
  - _ct-workorders/T1028-research-agy-altscreen-mode-with-bat.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
research_max_questions: 3
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 研究單：不改產品程式、不 commit 產品檔；探針、假 agy、截圖放 scratchpad 或 git 忽略的目錄。只寫本工單（主 checkout 用 `git -C \"$CT_HOME\" commit --only <本工單檔>`）。"
  - "🔴 使用者已授權（D646）：① 實測時可用真 agy；② 把**使用者自己的** agy 設定改成 `full screen (altscreen)`。"
  - "🔴 改使用者 agy 設定的做法：先在隔離實例的測試家目錄，用 agy 的 `/config` → Rendering Mode 選 `full screen (altscreen)`，讀它寫進 `settings.json` 的實際鍵與值（`altScreenMode` 的 JSON 值不要猜）。確認後才改使用者真實的 `%USERPROFILE%/.gemini/settings.json`（或實測確認的實際設定檔）：(a) 先複製成 `settings.json.bak-<系統時間戳>`；(b) 只改這一個鍵，其他內容逐字不動（以 JSON 解析後比對除該鍵外完全相同，保留原本換行與縮排）；(c) 回報區寫改前／改後的那一個鍵、備份路徑（路徑寫 `<使用者資料夾>`）。🔴 不改其他 agy 設定；`clearScrollbackOnResize` 只在測試家目錄試，不寫進使用者設定。使用者正在跑的 agy 分頁要重開才生效，回報區註明。"
  - "🔴 實測（隔離 BAT 實例 `--runtime=e2e-…`、隔離 userData、測試家目錄；🔴 不碰使用者的安裝版 BAT 與 userData；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）。以 worktree source build（含 T1026 的 `main`）。真 agy 最多送 2 則短訊息（例「列出 1 到 80，每行一個數字」、一則會觸發 `ask_question` 選單或權限詢問的短指示），不夠就回報，不多送。逐項記結果（PASS / FAIL / 觀察）＋證據（PTY 原始輸出片段、`buffer.active.type`、`viewportY` / `baseY`、BAT 日誌行、截圖）："
  - "  1. resize（最大化、還原、拉窄、拉寬、變矮、變高）：agy 全螢幕下是否保持在底部 / agy 自己的捲動提示；與一般模式（T1024 數據）對照。T1026 的「捲動至底部」按鈕不應出現（alt buffer）。"
  - "  2. BAT 的 agy 功能：OSC 7501 狀態（`working` / `idle`、`blocked` `permission` / `question`）照常；`kind=question` 選單紀錄與待辦分頁回答的 Esc 交接（T0965 / T0968 / T1021「選單將開」）；agy 塔台的 `--set-role` `agent-menu: ok`；縮圖預覽（T1013 讀可見畫面：全螢幕下內容是否合理）；BAT agy plugin 回報（`hooks: ok (plugin…)`，測試家目錄裝 plugin）。"
  - "  3. 滑鼠與選取：agy 全螢幕會開滑鼠追蹤——右鍵選單（T0568：追蹤中不開、Shift＋右鍵開）、Shift＋拖曳選取（T0571）、滾輪（agy 自己捲）、複製貼上、連結點擊（T0713）；有沒有和 BAT 衝突。"
  - "  4. （選做）一般模式＋`clearScrollbackOnResize: false`（只在測試家目錄）：resize 是否還送 `CSI 3J`、畫面是否還跳頂、scrollback 是否多出重複對話。"
  - "🔴 產出：回報區〈結果表〉〈發現的問題〉（BAT 端的問題列成 BUG 候選，附重現步驟；agy 端的問題列成上游回報候選）〈建議〉——是否建議 agy 使用者都用全螢幕模式、README〈Antigravity CLI〉/ `docs/agent-guide/antigravity-cli.md` 要補哪幾句（草稿寫在回報區，不改 repo 文件）。"
  - "🔴 公開 repo（D176）：帳號、email、家目錄真實路徑、權杖一律不寫。Git：不 commit 產品檔；禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；長內容用 Write / Edit（R-G005）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1028 — 實測 agy 全螢幕（altscreen）模式與 BAT

## 背景

D645 查到 agy 1.5.20 有 `/config` Rendering Mode `full screen (altscreen)`（設定鍵 `altScreenMode`，預設不是全螢幕）。使用者要求把 Rendering Mode 改成全螢幕並實測（D646）：確認 resize 不再跳頂（BUG-253 的根本迴避），以及 BAT 的 agy 功能在全螢幕下是否正常。

## 範圍

- 測試家目錄確認設定值 → 備份後套用到使用者的 agy 設定；隔離實例以真 agy 實測 resize、OSC / 選單 / 縮圖 / plugin、滑鼠選取；（選做）`clearScrollbackOnResize`。

## 不做

- 改產品程式或 repo 文件（只寫草稿）；改使用者其他 agy 設定；發版。

## 驗收

- [ ] 實際設定鍵與值；使用者設定已備份並只改該鍵（改前 / 改後、備份路徑）
- [ ] 〈結果表〉第 1–3 項（第 4 項選做）附證據
- [ ] 〈發現的問題〉（BAT BUG 候選 / agy 上游候選）與〈建議〉（含文件草稿）
- [ ] （執行中 #1 追加）全螢幕下的滾輪速度量測與 T0698 套用評估

## 塔台補充（執行中 #1）

> 2026-11-30T12:33:47+08:00。使用者回報：agy 改全螢幕後跳頂解決，但旁邊沒有捲軸可以快速往上捲。範圍與其他驗收不變，第 3 項追加以下量測（仍不改程式）。

- **全螢幕的取捨**：alt screen 沒有 xterm scrollback、沒有捲軸，往上看只能靠 agy 自己處理滾輪（滑鼠追蹤回報）。xterm 5.5 每個 wheel 事件最多送 1 個回報，觸控板 / 快速滾動會覺得很慢——與 T0698（codex 分頁）同一個成因。
- **追加量測**：agy 全螢幕下，每個滾輪回報 agy 捲幾行；滑鼠滾輪一格、觸控板一次快速滑動、`Alt`＋滾輪（若 xterm / agy 有加速）各實際捲幾行；與 codex 分頁（T0698 已接管）對照。確認 agy 的滑鼠追蹤模式與編碼（`vt200` / `drag` / `any`、SGR）是否符合 T0698 的接管條件。
- **評估（只寫在回報區）**：把 T0698 的多行滾輪回報（`shouldSendWheelReports` / `planWheelReports`，`src/lib/terminal-wheel-reports.ts`）開放給 `antigravity-cli` 是否可行——換算是否相同（agy 每個回報捲的行數）、需改哪些 🔴 條目（CLAUDE.md「Codex 分頁的滾輪回報」：目前只限 `codex-cli`）、helper 派工的 agy Worker 分頁沒有 `agentPreset`（T0698 Q-1、T1017 的 `previewAgentPreset` 只供縮圖）要不要一起處理、不回歸風險。附建議。
- **背景**：一般模式（不開全螢幕）的跳頂問題已由 T1026 修正（跟到底＋「捲動至底部」按鈕，已在 `main`、下一版發佈）；一般模式保留 xterm 捲軸可快速拖拉。〈建議〉請比較兩種模式給使用者的取捨（一般模式＋T1026 vs 全螢幕＋可能的滾輪加速）。

---

## 回報區

### 完成狀態

- **狀態**：DONE（研究單，不改產品程式；L177）
- **session_id**：a298cbe3-08d7-4978-ac8f-85d1733dbba4
- **結論一句話**：agy 1.5.20 的 Rendering Mode「full screen (altscreen)」= `settings.json` 的 `"altScreenMode": "always"`（切回 native 時 agy 刪掉這個鍵）。已備份並只改這一鍵寫進使用者的 agy 設定。全螢幕下 resize 12 / 12 都停在對話底部，沒有 `CSI 3J`，「捲動至底部」按鈕不出現。BAT 的 agy 功能（OSC 狀態、選單紀錄與 Esc 交接、`agent-menu: ok`、縮圖、plugin、回合訊息卡）都正常。代價是沒有 xterm 捲軸，滾輪由 agy 自己處理：xterm 每個 wheel 事件只送 1 個回報，agy 每個回報捲約 1 行，所以滑鼠一格只捲 1 行（codex 分頁經 T0698 一格送 6 個回報）。
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"`；C-1 工單在 `$CT_HOME/_ct-workorders/`；C-3 唯一的 `affects_files` 在 `_ct-workorders/`，不適用；C-2 沒有 `branch`。`CT_HOME` 已設、`CT_WORKTREE_BRANCH` = `ct/T1028`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）；`BAT_REMOTE_TOKEN` 已設定。
- **branch** `ct/T1028`／**base_sha** `1c7e875babc5acf0f6805fcaa17b5eb3564e8cda`／**validated_sha** = **head_sha** `1c7e875babc5acf0f6805fcaa17b5eb3564e8cda`。worktree 沒有任何產品 commit，`git -C "$CT_WORKTREE" status --porcelain` 為空；`node_modules` 與 `dist-electron` 是 git 忽略的建置產物。
- **驗證閘**：研究單沒有 build / test 閘。為了跑隔離實例，worktree 跑了 `npm ci` 與 `npx vite build`，兩者都 exit 0。

### agy 設定：實際鍵與值、套用到使用者設定

- **設定檔位置**：`<使用者資料夾>/.gemini/antigravity-cli/settings.json`。另有一個 `<使用者資料夾>/.gemini/settings.json`，agy 不讀它，本單沒有改。
- **測試家目錄實測**（scratchpad，`USERPROFILE` / `HOME` 指向測試資料夾，以 node-pty＋headless xterm 驅動 agy）：
  - `/config` → 搜尋 `rendering` → `Rendering Mode` 只有兩個選項：`native terminal (inline)`（預設）與 `full screen (altscreen)`。說明文字：「Full screen: flicker-free long chats (Shift/Option for native selection). Native terminal: preserves terminal behavior, but may flicker or truncate.」
  - 選 `full screen (altscreen)`：`settings.json` 立即變成 `{"altScreenMode": "always"}`，畫面也立即切到 alt buffer、滑鼠追蹤 `any`。
  - 切回 `native terminal (inline)`：agy 刪掉這個鍵（`{}`），不寫 `"never"`。
  - `/config` 搜尋 `scroll` 找不到任何設定，所以 `clearScrollbackOnResize` 只能手寫在 `settings.json`。
- **使用者設定**（Python 腳本：解析 JSON 後比對，除新鍵外內容與鍵順序逐字相同，寫完以 bytes 讀回驗證）：
  - 改前：沒有 `altScreenMode` 鍵（原本只有 `statusLine`、`trustedWorkspaces`）。
  - 改後：`"altScreenMode": "always"`，加在最後一個鍵之後；703 → 732 bytes，LF 換行、2 格縮排、沒有 BOM，維持原樣。`diff` 只多兩行：`],` 與新鍵。
  - 備份：`<使用者資料夾>/.gemini/antigravity-cli/settings.json.bak-20261130-123130`，與原檔 bytes 相同。
  - 🔴 沒有改其他 agy 設定；`clearScrollbackOnResize` 只在測試家目錄試過。
  - **使用者正在跑的 agy 分頁要重開（⏻ 或結束後再執行 `agy`）才保證生效**。`/config` 會即時切換，但外部改檔時執行中的 agy 是否重讀沒有驗證。
  - 還原方式：用備份檔蓋回，或在 agy `/config` 把 Rendering Mode 切回 `native terminal (inline)`（agy 會自己刪掉這個鍵）。

### 實測方法

- **隔離 BAT 實例**：worktree source build（`main` 已含 T1026）、`--runtime=e2e-t1028-probe-<ts>`。`USERPROFILE` / `HOME` 指向 scratchpad 的測試家目錄，所以 userData 也在測試家目錄底下（`launchIsolated` 的 T0736 規則）。env 去掉 `BAT_*` / `CT_*` / `CLAUDE*` / `CODEX_*` / `ANTIGRAVITY_*`，從 Git Bash 以 `env -u ORIGINAL_PATH` 啟動。3 次執行結束時都記錄了 `Terminal Server … alive after teardown: false` 與 `runtime userData removed: true`。使用者的安裝版 BAT 與 userData 都沒有碰。
- **測試家目錄**：`altScreenMode: "always"`，信任只放測試資料夾；以 `agy plugin install <worktree>/plugins/bat-agy` 安裝 BAT agy plugin（`bat-agy (enabled, 1.0.0)`）；`_ct-workorders/_tower-state.md` 設 `bat_contract: 2`。測試家目錄裡的 agy 已登入（帳號狀態不在 `USERPROFILE` 底下），所以真 agy 可以直接用。
- **工作區**：一個 `agentPreset: 'antigravity-cli'` 分頁，由 BAT 自動以 `agy` 啟動。先在分頁內離開 agy，在該分頁的 pwsh 執行 `bat-terminal.mjs --set-role tower --mode yolo --bat-contract 2 --agent antigravity-cli`，再手動啟動 `agy`。base 階段另加一個 `codex-cli` 分頁做 T0698 對照。
- **真 agy 送了 2 則訊息**（上限 2 則）：
  - ① 「先列出 1 到 80，每行一個數字，最後一行寫 https://example.com/t1028 ，然後用 ask_question 工具問我「選 A 還是 B」，不要做其他事」。
  - ② 待辦分頁回答 `U-1：A`（經 `tower-inbox:answer`）。
  - 另一輪用 `agy -c` 接續同一個對話（不送訊息）補量滾輪與連結。
- **證據**：
  - Playwright probe 與 headless driver 在 scratchpad（`e2e/t1028-probe.spec.ts`、`drv/driver.cjs`）。
  - 每次執行的 `out-*/result.json`、`raw.json`（PTY 原始輸出）、`bat-log-filtered.txt`、截圖在 scratchpad 的 `out-base/`、`out-msg/`、`out-resume/`。
  - 截圖含帳號（agy 標題列），只留在 scratchpad，沒有 commit。

### 結果表

| # | 項目 | 結果 | 證據 |
|---|---|---|---|
| 1 | resize：全螢幕、只有啟動畫面（最大化 / 還原 / 拉窄 / 拉寬 / 變矮 / 變高） | **PASS** 6 / 6 | 每次只有 `CSI 2J` ×1、`CSI 3J` ×0、沒有再切 `?1049`；每一幀都是 `alternate`（`viewportY 0 / baseY 0`）；「捲動至底部」按鈕 0 幀出現；尺寸 177×37 / 125×32 / 87×32 / 125×16 都重畫正確 |
| 1 | resize：全螢幕、長對話（80 行回答＋ask_question 選單開著） | **PASS** 6 / 6 | 結束時可見區頂端是 `59` / `64` / `64` / `64` / `80`（變矮，只剩 16 列）/ `64`，底部都是選單（`1. A / 2. B / 3. Write-in…`、`esc Skip`），也就是停在對話底部；`CSI 3J` 0 次；按鈕 0 幀；resize 後選單仍開著。對照 T1024 一般模式：4 / 6 跳到對話頂端 |
| 1 | agy 自己的捲動提示 | 觀察 | 往上捲後 agy 在輸入框上方顯示 `↓ 58 lines · 1 turn`（離底部的行數）；agy 把使用者提示固定在畫面頂端 |
| 2 | OSC 7501 狀態 | **PASS** | `state=working` → `[turn] started (osc working)`；`state=blocked;kind=question` → `[blocked] → blocked reason=question (osc)`、attention `blockedReason: question`；`state=done` → `[turn] ended (osc idle)`，並產生 `[tower-cards] card added source=osc`（回合訊息卡 2 張）。`permission` 沒有觸發（auto 模式下這則指示不需要權限），未測 |
| 2 | `kind=question` 選單紀錄＋待辦回答的 Esc 交接（T0965 路徑） | **PASS**（機制）／觀察（語意） | `tower-inbox:answer` → `{ ok: true, held: true }`，hold `reason: question`；日誌依序為 `menu esc` → `question menu closed (osc working)` → `menu esc answered (the menu closed)` → 1 s 後送出文字與 Enter；待送 60 s 內清空。語意：agy 把 Esc 當成「Skip」，畫面記 `(skipped)` 並回「已跳過選擇」，之後 `U-1：A` 以新訊息送達（agy 先排成 queued message，回合結束後處理，回「收到，已選擇 A」）。這是 T0965 的既有設計，與全螢幕無關。T0968（`menu_open`）與 T1021（選單將開）沒有測，狀態檔沒有寫 `menu_open` |
| 2 | `--set-role … --bat-contract 2` 的 `agent-menu: ok` | **PASS** | 輸出 `bat-contract: 2` / `hooks: none (agy-plugin-missing)` / `agent-menu: ok`、exit 0；`[tower-contract] contract=2 status=match` |
| 2 | BAT agy plugin（`hooks: ok (plugin…)`） | **PASS**（有時機條件） | 宣告時是 `none (agy-plugin-missing)`：plugin 的 `SessionStart` 在新對話第一則訊息才跑（T0988 已知）。送出第一則訊息時 `[hooks] agy plugin reports set=1` → `status=ok:plugin:1::antigravity`，`terminal:hooks-status` 事件 `{state: ok, origin: plugin, set: 1, agent: antigravity}`。`agy -c` 接續的對話在送訊息前一直是 `none`（縮圖 `🪝✕`），與全螢幕無關 |
| 2 | 縮圖預覽（T1013 讀可見畫面） | **PASS** | 啟動畫面、選單開著時（`? 選 A 還是 B` / `> 1. A` / `2. B` / `3. Write-in...` / `esc Skip`）、回答後（`收到，已選擇 A…` / `>` / `? for shortcuts`）都是合理的最後 8 列 |
| 3 | 右鍵（滑鼠追蹤中，T0568） | **PASS** | `mouseTrackingMode: any`、編碼 `SGR`；一般右鍵不開 BAT 選單；Shift＋右鍵開選單（`貼上` / `Reset mouse mode` / `Leave alternate screen`，有選取時多 `複製`）；Esc 關閉、不送進 agy |
| 3 | Shift＋拖曳選取（T0571） | **PASS** | 選取 132–133 字；Shift＋右鍵後選取還在（選單出現 `複製`）；`複製` 後剪貼簿長度 = 選取長度（133）。agy 自己的說明也寫「Shift/Option for native selection」，兩者一致 |
| 3 | 貼上 | **PASS** | 選單 `貼上` → 文字出現在 agy 輸入框（`[terminal-paste] context-menu Paste → text`），沒有送出；20 個 Backspace 後清掉。剪貼簿在測完後還原成測試前的內容 |
| 3 | 滾輪（agy 自己捲） | **PASS**（功能）／慢 | xterm 送 SGR 回報（`64` 上 / `65` 下），agy 捲動自己的對話，xterm 的 alt viewport 不動、T0917 `reading` 正常切換（`reading=true` → `false`）。速度見下一節 |
| 3 | 連結點擊（T0713） | **FAIL**（全螢幕下點不開） | 畫面上的 `https://example.com/t1028`（agy 頂端固定的提示列）：一般點擊、Shift＋點擊、Alt＋點擊都沒有呼叫 `shell.openExternal`（probe 先 stub 這個函式，不會真的開瀏覽器），游標也沒有變成手指。agy 以純文字輸出網址（沒有 OSC 8）。claude 全螢幕下推論相同，沒有實測 |
| 4 | （選做）一般模式＋`clearScrollbackOnResize: false`（`agy -c` 重印同一對話，先印 300 行 shell 輸出） | 觀察 | 6 次 resize 都是 `CSI 2J` ×1、`CSI 3J` ×0，結束時都在底部（`viewportY = baseY`：458 / 546 / 631 / 710 / 821 / 902；T1026 也在作用）；shell 的 300 行 filler 都保留（預設值會被 `3J` 清掉，T1024）；但每次 resize agy 把對話重印進 scrollback，buffer 從 417 列長到 934 列，`80` 這一列在 scrollback 出現 3 次，同一段對話重複 |

### 全螢幕的滾輪速度（塔台補充 #1）

量測條件：Windows 11、Chromium 的 `WheelEvent`（Playwright `mouse.wheel`，`DOM_DELTA_PIXEL`）、列高 16 px、agy 全螢幕。行數是用畫面內容比對 agy 捲了幾列（排除底部 8 列）。

| 輸入 | xterm 送出的回報（agy 分頁） | agy 捲動 | 同樣輸入，codex 分頁 BAT 送出（T0698） |
|---|---|---|---|
| 單一 SGR 回報（直接寫入） | 1 | **1 行**（3 / 3 次，兩輪執行相同） | — |
| 5 個回報一次送出 | 5 | 8–10 行（agy 對連續回報有加速） | — |
| 滑鼠一格（-100 px） | **1** | **1 行** | **6** |
| 三格（間隔 60 ms） | 3 | 5 行 | 19 |
| 觸控板快速滑動（30 × -40 px，間隔 16 ms，約 75 行） | 30 | 超出比對範圍（捲到對話頂端，agy 顯示 `↓ 71 lines`） | 75 |
| Alt＋一格 | 1（修飾碼 `72`） | 1 行（agy 沒有 Alt 加速） | 8（xterm fastScroll × 5，上限 8） |

- 滑鼠追蹤模式與編碼：agy 開 `?1000h ?1002h ?1003h ?1006h`，xterm 的 `mouseTrackingMode: any`、`activeEncoding: SGR`、alt buffer，**符合 T0698 的四個條件，只差 `agentPreset` 是 `antigravity-cli` 而不是 `codex-cli`**。
- 結論：成因與 T0698 相同。xterm 5.5 每個 wheel 事件最多送 1 個回報，所以滑鼠一格只捲 1 行，一般模式（normal buffer）一格約 6 行。觸控板因為事件多、加上 agy 自己的加速，比滑鼠滾輪好一些。

**T0698 套用到 `antigravity-cli` 的評估**
- **可行性**：條件判斷只差 preset。換算可沿用（`planWheelReports` 依累積行數送回報，agy 每個回報 1 行，與 codex 預設 `mouse_scroll_speed = 1` 相同）。
- **差異：agy 對連續回報有自己的加速**（5 個一次送 → 8–10 行；3 個 / 60 ms → 5 行）。BAT 一格送 6 個時，agy 可能捲 10 行以上，比一般模式（一格約 6 行）快。實作時要用真 agy 量一格的實際行數，必要時降低 agy 的每事件上限（例如另設常數），不能只沿用 codex 的 8。
- **要改的 🔴 條目**：
  - CLAUDE.md「Codex 分頁的滾輪回報」與 docs `terminal-wheel-reports.md` 的「🔴 只在 `agentPreset === 'codex-cli'` …時接管」改成 codex 或 agy。
  - `shouldSendWheelReports`（`isCodexTerminal`）加 agy 判斷，或改成表驅動，每個 preset 有自己的上限。
  - `src/lib/__tests__/terminal-wheel-reports.test.ts` 加 agy 的條件測試；「升級 xterm 必跑」的規則不變。
- **helper 派工的 agy Worker 分頁**：沒有 `agentPreset`（T0698 Q-1）。T1017 的 `previewAgentPreset`（🔴 只供縮圖、不存檔）不能直接拿來用：規則寫明它不影響滾輪回報。要涵蓋 Worker，需要比照 T0698 Q-1 的建議另加只供判斷用的欄位，或塔台決定放寬 `previewAgentPreset` 的用途（要改 T1017 的 🔴 條目）。建議第一版只涵蓋使用者自己開的 agy 分頁，Worker 分頁通常不需要手動往上捲很遠。
- **不回歸風險**：只影響「agy 分頁＋alt buffer＋追蹤＋SGR」，其他分頁的 handler 照舊回 `true`。agy 一般模式（normal buffer）不接管，捲動照舊由 xterm 處理，T1026 不受影響。agy 未來改滑鼠協定時，條件不成立就自動交回 xterm。
- **建議**：可以開實作單（P3），但先決定兩件事：① 是否要做（見〈建議〉的模式取捨）；② agy 一格的目標行數（建議接近一般模式的 5–6 行，用真 agy 實測校準上限）。

### 發現的問題

**BAT 端（BUG 候選）**
1. **滑鼠追蹤中終端連結點不開**（P3）
   - 重現：agy 全螢幕（或任何開了滑鼠追蹤的 alt screen 程式）畫面上有 `https://…` 純文字；一般點擊、Shift＋點擊、Alt＋點擊都不開。一般 buffer 的連結（T0713）正常。
   - 可能原因（未驗證）：xterm 在 `areMouseEventsActive` 時把 mousedown 當成滑鼠回報送出，WebLinksAddon 的 hover / 啟動沒有發生。
   - 影響：agy 全螢幕、claude 全螢幕（推論）的網址都要手動複製。
   - 可能的修法：仿 T0571，Shift＋點擊時讓 xterm 處理連結。
2. **全螢幕 agy 的滾輪很慢**（P3，與 T0698 同成因）：一格 1 行。修法候選見上一節。

**agy 端（上游回報候選）**
1. 全螢幕模式沒有像 claude 那樣可點的「Jump to bottom」，只有 `↓ N lines · M turn` 提示（沒有實測能不能點）。
2. 一般模式每次 resize 都以 `CSI 2J`＋`CSI 3J` 從頭重印整段對話（T1024）。`clearScrollbackOnResize: false` 雖然不清 scrollback，但每次 resize 會把對話重複印進 scrollback。
3. `ask_question` 選單按 Esc 是「Skip」，之後送來的回答只能當新訊息處理（BAT 的 T0965 交接因此會出現「已跳過選擇」）。如果 agy 提供不跳過、只關閉選單的按鍵，或接受以文字回答開著的選單，BAT 的交接可以更自然。

### 建議

**兩種模式的取捨**

| | 一般模式（native，預設）＋ T1026 | 全螢幕（`altScreenMode: "always"`） |
|---|---|---|
| resize | T1026 拉回底部；scrollback 每次被 `CSI 3J` 清掉，啟動 agy 前的 shell 輸出也一起不見 | 永遠在底部，畫面不閃，不清 shell 輸出（離開 agy 後 normal buffer 還在） |
| 往上看 | xterm 捲軸可以拖、滾輪一格約 6 行、「捲動至底部」按鈕 | 沒有捲軸，滾輪一格 1 行（觸控板稍好），agy 有 `↓ N lines` 提示 |
| 選取 / 複製 | 直接拖曳 | 要 Shift＋拖曳、Shift＋右鍵選單 |
| 連結 | 可點 | 點不開（BUG 候選 1） |
| BAT 功能 | 都正常 | 都正常（本單實測） |

- **建議**：BAT 不替使用者改模式，兩種都支援，文件說明取捨。長對話、常 resize、在意畫面穩定的人選全螢幕；常往上捲、要點連結的人留在一般模式。如果要讓全螢幕更好用，優先做「agy 分頁套用 T0698 多行滾輪回報」（先實測校準上限），其次做 BUG 候選 1（Shift＋點擊開連結）。

**文件草稿（不改 repo，給實作單或發版時用）**
- README〈Antigravity CLI〉加一段：
  > agy 1.5.20 起可在 `/config` → Rendering Mode 選 `full screen (altscreen)`（`~/.gemini/antigravity-cli/settings.json` 的 `"altScreenMode": "always"`）。全螢幕下視窗縮放不會跳到對話頂端，畫面也不閃，但沒有終端捲軸：往上看要用滾輪（目前一格只捲 1 行），選取文字要按住 Shift 拖曳，右鍵選單要 Shift＋右鍵。一般模式下 BAT 會在縮放後拉回底部，捲離底部時右下角有「捲動至底部」按鈕。BAT 的狀態、選單、縮圖與 agy plugin 在兩種模式下都能用。
- `docs/agent-guide/antigravity-cli.md` 的〈已知限制〉或新小節〈agy 的全螢幕模式（T1028）〉：
  - 設定鍵是 `altScreenMode: "always"`，切回 native 時 agy 刪掉這個鍵。
  - 全螢幕：alt buffer、`?1000/1002/1003/1006`（`any`＋SGR）；resize 只有 `CSI 2J`、沒有 `3J`。
  - BAT 功能實測表（本單〈結果表〉第 2 項）。
  - 滾輪每回報 1 行，T0698 只限 codex。
  - 連結點不開（BUG 候選）。
  - `clearScrollbackOnResize: false`（一般模式）：不清 scrollback，但會重複印對話。
  - plugin 的 `SessionStart` 在第一則訊息才跑，所以剛啟動時 `hooks: none`（T0988 已有，可在這裡交叉引用）。

### 相關通過案例判定

本單不改程式，無。

### 子代理與 Workflow 使用

沒有使用。

### 互動紀錄

- [12:36] 📥 塔台補充（執行中 #1）於〈跨 session 通知〉讀到 → 隔離實例 probe 追加全螢幕滾輪量測（單一回報 / 一格 / 觸控板快速滑動 / Alt＋滾輪捲幾行、滑鼠追蹤模式與編碼）與 codex-cli 分頁的回報數對照；回報區加 T0698 套用評估與兩種模式取捨。
- [12:37] 回覆塔台（跨 session）：已讀補充 #1，滾輪量測已加進 probe。
- [12:39–12:40] 真 agy 訊息用量：送了 ① 列出 1 到 80＋ask_question 指示、② 待辦回答 `U-1：A`，共 2 則（上限 2 則）；其餘量測都沒有送訊息（啟動畫面、`agy -c` 接續）。

### 遭遇問題

- 測試家目錄第一次啟動 agy 時出現 onboarding（配色、服務條款）：選預設配色，**取消資料收集勾選**後按 Done。這只發生在測試家目錄。
- `--set-role` 只能宣告分頁自己（helper 權杖規則），所以 probe 先在 agy 分頁內離開 agy、在 pwsh 執行宣告，再手動重新啟動 agy。分頁的 PTY 與 OSC 紀錄不變，`agent-menu: ok` 照常。
- probe 第一版的滾輪往下判定（`wheelDownBackToStart: false`）有誤：agy 把使用者提示固定在畫面頂端，我拿頂端列比對。截圖顯示往下捲有作用（`↓ 58 lines`），往下也送出 10 個 `65` 回報。表中的行數改用整個畫面比對（排除底部 8 列）。
- 觸控板快速滑動一次捲到對話頂端，超出比對範圍，所以只記「超出」，沒有精確行數。
- 收尾：3 次隔離實例的 Terminal Server 都已結束，runtime userData 都已刪除；測試家目錄（含 agy 測試對話與 plugin）在回報後刪除。使用者的安裝版 BAT 沒有碰。

### 後續

- 由塔台決定：是否開「agy 分頁套用 T0698 多行滾輪回報」實作單（先用真 agy 校準一格的行數與上限）、「滑鼠追蹤中 Shift＋點擊開連結」BUG 單、README / docs 補全螢幕說明（草稿在〈建議〉）。
- （選用）向 agy 上游回報〈發現的問題〉agy 端第 1–3 點。

