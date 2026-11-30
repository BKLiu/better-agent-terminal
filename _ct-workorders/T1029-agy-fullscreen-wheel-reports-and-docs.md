---
schema_version: 1
schema_kind: workorder
id: T1029
title: "agy 全螢幕的多行滾輪回報（T0698 開放給 `antigravity-cli`，以真 agy 校準）＋ README / docs 補 agy 兩種渲染模式的取捨（U-121：A、C）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-30T12:48:07+08:00"
updated_at: "2026-11-30T13:12:57+08:00"
completed_at: "2026-11-30T13:12:57+08:00"
started_at: "2026-11-30T12:50:07+08:00"
session_ids:
  - "bc97692e-f989-4c15-8b68-580321889efb"
depends_on: [T1028]
related:
  - "T1028 回報區〈全螢幕的滾輪速度〉〈T0698 套用到 antigravity-cli 的評估〉〈建議〉〈文件草稿〉；T0698 / BUG-165（`src/lib/terminal-wheel-reports.ts` `shouldSendWheelReports` / `planWheelReports`、`TerminalPanel.tsx` `attachCustomWheelEventHandler`、CLAUDE.md「Codex 分頁的滾輪回報」）；T1017（`previewAgentPreset` 只供縮圖）；T1026（一般模式跟到底＋按鈕）；U-121（D649）"
affects_files:
  - src/lib/terminal-wheel-reports.ts
  - src/lib/__tests__/terminal-wheel-reports.test.ts
  - src/lib/__tests__/
  - src/components/TerminalPanel.tsx
  - src/components/__tests__/
  - docs/agent-guide/terminal-wheel-reports.md
  - docs/agent-guide/antigravity-cli.md
  - README.md
  - CLAUDE.md
  - _ct-workorders/T1029-agy-fullscreen-wheel-reports-and-docs.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1029` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。T1030（BUG-255 連結，也會動 `TerminalPanel.tsx` 的連結 / 滑鼠部分、`docs/agent-guide/terminal-links.md`）同時在跑：本單只動 `TerminalPanel.tsx` 的滾輪 handler 接線，不碰連結 / mousedown。"
  - "🔴 先讀 T1028 回報區〈全螢幕的滾輪速度〉與〈T0698 套用到 antigravity-cli 的評估〉。"
  - "🔴 A（滾輪）：`shouldSendWheelReports` 的接管條件從「`agentPreset === 'codex-cli'`」擴為「codex-cli 或 antigravity-cli」（建議表驅動：每個 preset 一組常數，含每事件上限），其餘三條件（alt buffer、`vt200` / `drag` / `any`、SGR）與 Shift 不接管完全不變。agy 對連續回報有自己的加速（T1028：5 個一次 → 8–10 行），所以 agy 的上限與換算以真 agy 校準：目標滑鼠一格約 5–6 行（接近一般模式）、觸控板快速滑動不暴衝；常數寫理由與實測數據。🔴 回報仍經 `terminal.input(report, true)`、與 xterm 產生的 SGR 逐位元相同；不改 xterm 版本、`scrollSensitivity` / `smoothScrollDuration`、不注入 agy 參數或設定。codex 的行為與常數逐字不變（既有測試期望值不改）。"
  - "🔴 範圍：第一版只涵蓋有 `agentPreset === 'antigravity-cli'` 的分頁（使用者自己開的 agy）；helper 派工的 agy Worker 分頁沒有 `agentPreset`，照舊不接管，寫進〈已知限制〉。🔴 不得拿 T1017 的 `previewAgentPreset` 判斷滾輪（它只供縮圖）。"
  - "🔴 校準：隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData＋測試家目錄，測試家目錄的 agy 設定 `\"altScreenMode\": \"always\"`；🔴 不碰使用者的安裝版 BAT、userData 與使用者 agy 設定；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）。真 agy 最多送 1 則短訊息（例「列出 1 到 120，每行一個數字」）產生長對話，之後的量測全用滾輪，不再送訊息。量：滑鼠一格、三格、觸控板快速滑動、Alt＋一格在修改前 / 後各捲幾行；codex 分頁對照不變。"
  - "🔴 C（文件）：依 T1028〈文件草稿〉更新 README〈BAT agy plugin〉所在的 agy 說明（`### BAT agy plugin` 標題不改；可在其前後加一段或小節）與 `docs/agent-guide/antigravity-cli.md`（新小節〈agy 的全螢幕模式（T1028）〉：設定方式 `/config` → Rendering Mode / `\"altScreenMode\": \"always\"`、兩種模式取捨表、BAT 功能實測、滾輪（本單結果）、連結點不開寫「見 BUG-255（另案處理）」、`clearScrollbackOnResize: false` 的副作用、plugin 首則訊息前 `hooks: none`）。README 的兩種模式取捨用使用者看得懂的話寫；不寫帳號或家目錄真實路徑（寫 `~/.gemini/antigravity-cli/settings.json`）。CLAUDE.md「Codex 分頁的滾輪回報」節改一句（涵蓋 agy、標題不改，T0595）。"
  - "🔴 驗證：`src/lib/__tests__/terminal-wheel-reports.test.ts`（真 xterm 實例）加 agy 條件與上限測試、codex 既有測試不改；worktree `npm ci`；`npm run test:unit` 在 head 完整執行（附數字；已知偶發照實寫、單檔重跑）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；隔離實例修改前 / 後行數對照表。"
  - "🔴 不回歸（R-G003）：T0698 / T1026 / T0571 / T0568 / T0917（`reading`）的既有測試逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1029 — agy 全螢幕滾輪加速＋兩種模式文件

## 背景

T1028 實測：agy 全螢幕（`altScreenMode: always`）resize 不跳頂、BAT 的 agy 功能都正常，但沒有捲軸，滾輪一格只捲 1 行（與 T0698 的 codex 同成因；agy 符合 T0698 的四個條件、只差 preset）。使用者 U-121：A、B、C（D649）——本單做 A（滾輪）與 C（文件），B（BUG-255 連結）在 T1030。

## 範圍

- T0698 多行滾輪回報開放給 `antigravity-cli`（真 agy 校準上限）；README / docs / CLAUDE.md。

## 不做

- helper agy Worker 分頁的滾輪；連結點擊（T1030）；改 xterm、agy 設定；發版。

## 驗收

- [x] agy 全螢幕滑鼠一格約 5–6 行（附修改前 / 後對照）、codex 不變、一般模式不接管
- [x] 測試、unit / build / 兩個 typecheck；〈相關通過案例〉
- [x] README / `antigravity-cli.md` / `terminal-wheel-reports.md` / CLAUDE.md 一句

---

## 回報區

### 完成狀態

- **狀態**：DONE（L177）
- **session_id**：bc97692e-f989-4c15-8b68-580321889efb
- **結論一句話**：T0698 的多行滾輪回報改成表驅動（`WHEEL_REPORT_PROFILES`），開放給 `antigravity-cli`：每 2 行 1 個回報、每事件上限 6。這組數字用真 agy 1.5.20 校準。agy 全螢幕下滑鼠一格從 **1 行變 5 行**（3 / 3 次），codex 修改前後送出的回報數逐項相同，一般模式（normal buffer）不接管。README、`antigravity-cli.md`、`terminal-wheel-reports.md` 與 CLAUDE.md（一句）都已更新。
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"`；C-1 工單在 `$CT_HOME/_ct-workorders/`；C-3 前 5 筆可測的 `affects_files` 都存在；C-2 沒有 `branch`。`CT_HOME` 已設、`CT_WORKTREE_BRANCH` = `ct/T1029`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）；`BAT_REMOTE_TOKEN` 已設定。
- **branch** `ct/T1029`／**base_sha** `d95060d166f2e61491c6fc42e940bd1ded962b4c`／**validated_sha** = **head_sha** `64bbd5229160436ae3ccb8291642806a6ad45ef0`。unit 與兩個 typecheck 在 commit 前跑，當時工作樹內容與 commit 相同（之後沒有再改產品檔）；`npx vite build` 在 commit 後的 HEAD 重跑。`git -C "$CT_WORKTREE" status --porcelain` 為空。

### 變更檔案（commit `64bbd522`）

| 檔案 | 內容 |
|---|---|
| `src/lib/terminal-wheel-reports.ts` | 新增 `WheelReportProfile`、`WHEEL_REPORT_PROFILES`、`wheelReportProfile`；常數 `AGY_WHEEL_LINES_PER_REPORT = 2`、`AGY_MAX_WHEEL_REPORTS_PER_EVENT = 6`，註解寫明理由與實測數據。`shouldSendWheelReports` 改用 profile 判斷，其餘三個條件與 Shift 不變。`WheelLineAccumulator(max, linesPerReport = 1)` 先 ÷ `linesPerReport` 再累積；`linesPerReport === 1` 時不做除法，codex 的算式與原本逐字相同。`isCodexTerminal` 保留。 |
| `src/components/TerminalPanel.tsx` | 只動滾輪 handler 的接線：第一次接管時依分頁的 profile 建立 accumulator，日誌多 `preset=`。沒有碰連結 / mousedown（T1030 的範圍）。 |
| `src/lib/__tests__/terminal-wheel-reports.test.ts` | 新增「agy (T1029)」7 個測試，內容見〈驗證〉。codex 既有測試與期望值都沒改。 |
| `src/components/__tests__/terminal-wheel-reports-agy-t1029.test.tsx`（新） | agy 分頁的 TerminalPanel handler 6 個測試，內容見〈驗證〉。 |
| `docs/agent-guide/terminal-wheel-reports.md` | 條件 1 改成 codex 或 agy；更新唯一實作、累積與上限、日誌格式；新小節〈agy 的全螢幕（T1029）〉（校準表、常數理由、修改前 / 後對照、codex 對照、已知限制）；已知限制與驗證兩節同步更新。 |
| `docs/agent-guide/antigravity-cli.md` | 新小節〈agy 的全螢幕模式（T1028）〉：設定方式（`/config` → Rendering Mode / `"altScreenMode": "always"`）、兩種模式取捨表、BAT 功能實測、滾輪（本單結果）、連結點不開寫「見 BUG-255（另案處理）」、`clearScrollbackOnResize: false` 的副作用、plugin 在第一則訊息前是 `hooks: none`。 |
| `README.md` | `### BAT agy plugin` 之後新增 `### agy 的兩種畫面模式`：用一般使用者看得懂的話寫的取捨表與建議，路徑寫 `~/.gemini/antigravity-cli/settings.json`。`### BAT agy plugin` 標題沒改。 |
| `CLAUDE.md` | 「Codex 分頁的滾輪回報」節只改第二點那一句（涵蓋 agy、`WHEEL_REPORT_PROFILES`、不拿 `previewAgentPreset` 判斷）；標題沒改。 |

### 校準（隔離實例、真 agy）

- **環境**：worktree source build、`--runtime=e2e-t1029-<A|B>-<ts>`，userData 在測試家目錄底下。測試家目錄的 agy 設定只有 `"altScreenMode": "always"` 與信任測試資料夾。env 去掉 `BAT_*` / `CT_*` / `CLAUDE*` / `CODEX_*` / `ANTIGRAVITY_*` / `ORIGINAL_PATH`，從 Git Bash 以 `unset ORIGINAL_PATH` 啟動。使用者的安裝版 BAT、userData 與 agy 設定都沒有碰。兩次執行結束時都記錄了 `Terminal Server … alive after teardown: false` 與 `runtime userData removed: true`。
- **工作區**：一個 `agentPreset: 'antigravity-cli'` 分頁（BAT 自動啟動 agy；phase B 的自訂參數是 `-c`，接續同一段對話）；一個 `agentPreset: 'codex-cli'` 分頁，用 PATH 上的假 `codex`（node 腳本：開 `?1049h ?1000h ?1002h ?1003h ?1006h`，記錄收到的 SGR 滾輪回報數）。
- **真 agy 只送了 1 則訊息**：「列出 1 到 120，每行一個數字，不要做其他事」，在 phase A 修改前的 build 送出。之後的量測都只用滾輪與回報。
- **量法**：Playwright 驅動。行數 = agy 畫面上最後一個數字列的變化。BAT / xterm 送出的回報數以該分頁 xterm 的 `onData` 計數。每項量測前先送下行回報捲回底部。agy 全螢幕的狀態：`alternate` / `any` / `SGR`，150 × 38，列高 16 px。
- **一次送 k 個回報**（經 `terminal.input`，與 BAT 的送法相同；每項 2 次結果相同）：

  | k | 1 | 2 | 3 | 4 | 5 | 6 | 8 |
  |---|---|---|---|---|---|---|---|
  | agy 捲動行數 | 1 | 3 | 5 | 7 | 10 | 12 | 12 |

  另量間隔：1 個 × 10 次，間隔 16 ms → 26 行、100 ms → 26 行、200 ms → 10 行；2 個 × 3 次，間隔 60 ms → 13 行、400 ms → 10 行；3 個 × 3 次，間隔 60 ms → 22 行、400 ms → 15 行。agy 對一起或接連到達的回報會加速，k ≥ 6 時封頂 12 行。
- **常數的取捨**：每行 1 個（沿用 codex）時，一格送 6 個 → 12 行，是一般模式的兩倍；每 3 行 1 個時，一格送 2 個 → 3 行，太慢。每 2 行 1 個時一格送 3 個 → 5 行，最接近目標 5–6 行。上限 6 是因為再多 agy 也不會捲更多。

### 修改前 / 後對照

| 輸入 | 修改前（`d95060d1`）：送出 → agy 捲動 | 修改後（`64bbd522`）：送出 → agy 捲動 | 參考：一般模式 |
|---|---|---|---|
| 滑鼠一格（-100 px） | 1 → **1 行**（3 / 3 次） | 3 → **5 行**（3 / 3 次） | 約 6 行 |
| 三格（間隔 60 ms） | 3 → 5 行（2 / 2 次） | 9 / 10 → 22 / 26 行 | 約 19 行 |
| 觸控板 10 × -40 px（間隔 16 ms） | 10 → 21 行 | 12 / 13 → 34 / 38 行 | 25 行 |
| 觸控板 30 × -40 px（間隔 16 ms） | 30 → 捲到對話頂端（≥ 97 行，2 / 2 次） | 37 / 38 → 捲到對話頂端（≥ 101 行，2 / 2 次） | 75 行 |
| Alt＋一格 | 1 → 1 行（2 / 2 次） | 6 → 10 行（2 / 2 次） | 約 31 行 |

- **codex 分頁**（假 codex，數 BAT 送出的回報）修改前 / 後逐項相同：一格 6、三格 19、觸控板 30 × 40 px 75、10 × 40 px 25、Alt＋一格 8、往下一格 6。數字也和 T1028 一致。
- **一般模式不接管**：agy 結束後（normal buffer）滑鼠一格 BAT 送 0 個回報，xterm 自己捲 6 行（`viewportY` 168 → 162）。日誌依序為 `[wheel-reports] on terminal=t1029-agy preset=antigravity-cli buffer=alternate mode=any encoding=SGR` → `on … t1029-codex preset=codex-cli` → `off terminal=t1029-agy preset=antigravity-cli buffer=normal mode=none encoding=DEFAULT`。
- **觸控板會比一般模式快**：連續滑動時 agy 自己的加速還在，三格與觸控板約是一般模式的 1.2–1.5 倍。修改前觸控板就已經有這個加速（30 個回報捲 97 行以上）。慣性造成的大事件受上限 6 限制，不會累積。已寫進 docs。

### 驗證

| 閘 | 結果 |
|---|---|
| worktree `npm ci` | exit 0（`electron-winstaller` 的 install script 被擋，屬 CLAUDE.md 記載的預期） |
| `npm run test:unit`（完整，在 commit 前的工作樹跑，內容與 `64bbd522` 相同） | **exit 0**：Test Files 571 passed / 3 skipped（574）；Tests 10116 passed / 42 skipped（10158）。沒有偶發失敗 |
| `npx vite build` | exit 0（HEAD `64bbd522`；修改前 `d95060d1` 的 build 也是 exit 0） |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| 新測試（`src/lib/__tests__/terminal-wheel-reports.test.ts`，真 xterm 實例） | 新增 7 個，該檔共 32 個全過，內容如下： |
| | ① profile 表：codex 是 `{1, 8}`、agy 是 `{2, 6}`；其他 preset（含 `agy`、`Antigravity-CLI`、`__proto__`、`toString`）都回 `null` |
| | ② agy 的四個條件：三種追蹤模式成立；normal buffer、無追蹤、x10、非 SGR 都不成立 |
| | ③ 真 xterm 寫入 agy 全螢幕的 DECSET 後判斷為接管；inline 模式不接管 |
| | ④ 每 2 行 1 個、餘量帶到下一事件、反向時丟掉餘量 |
| | ⑤ 上限 6 |
| | ⑥ T1028 的輸入：一格 3 個、三格 9 個、觸控板 37 個、Alt 一格 6 個 |
| | ⑦ 送出的回報與真 xterm 產生的逐位元相同 |
| 新測試（`src/components/__tests__/terminal-wheel-reports-agy-t1029.test.tsx`） | 6 個全過：agy 分頁每 2 行 1 個、經 `terminal.input(…, true)` → `pty.write`、上限 6、日誌有 `preset=antigravity-cli`；codex 分頁照舊（一格 6 個、上限 8）；normal buffer、無追蹤、X10、`DEFAULT` 編碼、Shift，以及只有 `previewAgentPreset` 的 Worker，都交回 xterm |

### 相關通過案例判定（R-G003 不回歸）

| 案例 | 測試（本單完成後重跑） | 判定 |
|---|---|---|
| T0698 codex 滾輪回報 | `src/__tests__/terminal-wheel-reports.test.tsx` 9 / 9、`src/lib/__tests__/terminal-wheel-reports.test.ts` 原有 25 個全過（期望值沒改）；隔離實例的 codex 回報數修改前後相同 | 不變 |
| T1026 跟到底與「捲動至底部」按鈕 | `src/lib/__tests__/terminal-stick-to-bottom.test.ts` 21 / 21；本單只在 alt buffer 接管，normal buffer 交回 xterm（實測一格 6 行） | 不變 |
| T0571 / T0568 右鍵選單與 Shift＋拖曳選取 | `src/__tests__/terminal-context-menu.test.tsx` 59 / 59；`src/lib/__tests__/mouse-tracking-reset.test.ts` 17 / 17、`mouse-tracking-restart.test.ts` 17 / 17（T0672 / T0947）；回報仍經 `terminal.input(…, true)`，`MouseReportEchoDetector` 看得到 | 不變 |
| T0917 `reading` | `src/lib/__tests__/tower-reading-state.test.ts` 24 / 24、`src/__tests__/tower-reading-wiring.test.ts` 3 / 3；`reading` 由容器 capture 階段的 `wheel` 監聽器依 delta 換算（`wheelRows`），和送出的回報數無關 | 不變 |
| T1017 `previewAgentPreset` 只供縮圖 | `src/lib/__tests__/t1017-helper-agy-worker-preview.test.ts` 6 / 6（source guard 涵蓋 `terminal-wheel-reports.ts` 與 `TerminalPanel.tsx`），本單沒有用到 `previewAgentPreset` | 不變 |

### 已知限制

- 只涵蓋有 `agentPreset === 'antigravity-cli'` 的分頁（使用者自己開的 agy）。helper 派工的 agy Worker 分頁沒有 `agentPreset`，照舊每事件 1 個回報（一格 1 行）。本單沒有拿 T1017 的 `previewAgentPreset` 判斷滾輪。
- 常數是在 agy 1.5.20、Windows 上、用 Playwright 合成的 `WheelEvent` 量的。macOS / Linux、實體觸控板與高解析度滑鼠沒有實測。agy 改變加速曲線時，一格的行數會跟著變。
- 連續滑動比一般模式快約 1.2–1.5 倍（agy 自己的加速），見〈修改前 / 後對照〉。

### 發現的問題

- 沒有發現 BAT 的新問題。

### 子代理與 Workflow 使用

沒有使用。

### 互動紀錄

- [12:55] 真 agy 訊息用量：只送 1 則（列出 1 到 120），其餘量測都只用滾輪與回報（phase B 用 `agy -c` 接續同一段對話，沒有送訊息）。
- [phase A 量 codex 時；時間未取系統值] 跨 session（塔台）：轉來使用者回報，隔離實例畫面上 ↺ / ⏻ / ✕ 左邊出現「往上還原」提示。我查證後的結果是：BAT 語系字串沒有這段文字，BAT 視窗用原生框線（`frame: true`），所以那是 Windows 的系統提示，不是本單或 T1026 加的。
- [phase B 量測後；時間未取系統值] 跨 session（塔台）：更正，那是 LINE.exe 的系統提示（MicrosoftWindowsTooltip）。依指示不寫進回報區（只留這一行紀錄），也不回覆。

### 遭遇問題

- 測試家目錄第一次啟動 agy 時出現 onboarding：配色選預設；服務條款頁**取消資料收集勾選**後按 Done。只發生在測試家目錄。
- 假 codex 的第一版在 raw mode 之前就送出 DECSET，ConPTY 沒有轉給 xterm（`mode: none`）。改成先 `setRawMode` 再開滑鼠模式後就正常。這是探測工具的問題，不是產品問題。
- 修改前的 phase A 中間 BAT 視窗被放大（150 × 38 → 177 × 37）。codex 的量測在放大後、agy 的量測在放大前。phase B 一律在 150 × 38 量，兩邊的 agy 數字可以直接比。
- 收尾：phase A / B 的 Terminal Server 都已結束，runtime userData 都已刪除；測試家目錄（含 agy 測試對話）已刪除；scratchpad 的 `node_modules` junction 只拿掉連結，worktree 的 `node_modules` 還在。探測腳本、量測紀錄與截圖留在 scratchpad，沒有 commit（截圖可能含帳號）。

### 後續

- （選用）在 macOS / 實體觸控板實測 agy 的手感。如果嫌連續滑動太快，可以把 `AGY_WHEEL_LINES_PER_REPORT` 調成依事件間隔變化，但現在沒有必要。
- helper agy Worker 分頁的滾輪：需要另開工單，加一個只供判斷用的欄位（同 T0698 Q-1）。

