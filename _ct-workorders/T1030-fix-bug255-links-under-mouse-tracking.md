---
schema_version: 1
schema_kind: workorder
id: T1030
title: "修 BUG-255：滑鼠追蹤中（agy / claude 全螢幕）終端連結點不開 → Shift＋點擊開連結（U-121：B）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-30T12:48:07+08:00"
started_at: "2026-11-30T12:50:08+08:00"
updated_at: "2026-11-30T13:16:18+08:00"
completed_at: "2026-11-30T13:16:18+08:00"
session_ids:
  - "5ef7d7f4-c2cb-4a45-9eb8-a7b8281b240a"
depends_on: [T1028]
related:
  - "BUG-255；T1028 回報區〈結果表〉第 3 項（連結點擊 FAIL）、〈發現的問題〉BAT 端 1；T0713（`src/lib/terminal-file-links.ts`、WebLinksAddon、OSC 8 `linkHandler`）；T0571 / T0573（追蹤中 Shift＋拖曳選取 `MouseReportSelectionKeeper`）；T0568（追蹤中右鍵、🔴 不改滑鼠回報）；U-121（D649）"
affects_files:
  - src/lib/terminal-file-links.ts
  - src/lib/terminal-context-menu.ts
  - src/lib/
  - src/lib/__tests__/
  - src/components/TerminalPanel.tsx
  - src/components/__tests__/
  - docs/agent-guide/terminal-links.md
  - docs/agent-guide/terminal-context-menu.md
  - CLAUDE.md
  - _ct-workorders/T1030-fix-bug255-links-under-mouse-tracking.md
  - _ct-workorders/BUG-255-links-not-clickable-under-mouse-tracking.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1030` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-255（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1029（滾輪 handler、`docs/agent-guide/antigravity-cli.md`、README）同時在跑：本單不碰滾輪 handler、README、`antigravity-cli.md`。"
  - "🔴 先查證（回報區〈原因〉）：滑鼠追蹤（`areMouseEventsActive`）時，xterm 5.5 的 mousedown / mousemove 走向——WebLinksAddon 的 link provider hover 與 activate 是否被滑鼠回報攔下；OSC 8 `linkHandler` 與 `findFileLinks`（`file:///`）是否同樣失效；Shift 時 xterm 是否已經把事件交給選取（T0571 的路徑）。以真 xterm 實例與隔離實例（假 alt screen 程式開 `?1000h ?1002h ?1003h ?1006h`、畫面印 `https://…` 與 `file:///…`）重現。"
  - "🔴 修法：滑鼠追蹤中，**Shift＋點擊**連結 → 開連結（沿用 T0713 的開啟路徑與 scheme 規則：http / https / file，經 `shell.openExternal`，log 只記 scheme 與長度）；hover 時游標與 tooltip 在按住 Shift 時顯示（可行範圍內）。🔴 不改寫、不吃掉送進 PTY 的滑鼠回報（T0568）：沒按 Shift 的點擊照舊送給程式；Shift＋拖曳選取（T0571）、Shift＋右鍵選單（T0568）行為不變；一般 buffer 的連結行為（直接點擊）不變。需要改這些 → 停下問塔台。"
  - "🔴 唯一實作：判斷放純模組（`src/lib/terminal-file-links.ts` 或新檔，最小介面接 xterm），`TerminalPanel.tsx` 只接線；不經 React fiber。CLAUDE.md「終端連結」節改一句（標題不改，T0595）；docs `terminal-links.md` 補規則與已知限制（BUG-255）。"
  - "🔴 驗證：真 xterm 單元測試（追蹤中 Shift＋點擊開 http / https / file、非 Shift 點擊照送回報、Shift＋拖曳仍選取、不支援的 scheme 不開）；worktree `npm ci`；`npm run test:unit` 在 head 完整執行（附數字；已知偶發照實寫、單檔重跑）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。隔離實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者的安裝版 BAT 與 userData；從 Git Bash 啟動前 `unset ORIGINAL_PATH`；`shell.openExternal` 先 stub、不真的開瀏覽器）走一次假 alt screen 程式；可用真 agy 全螢幕啟動畫面（不送訊息）確認。"
  - "🔴 不回歸（R-G003）：T0713 / T0571 / T0573 / T0568 / T0672 / T0698 的既有測試逐一核對，回報區列〈相關通過案例〉。BUG-255 修好 → FIXED 附 commit。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1030 — 修 BUG-255：滑鼠追蹤中連結點不開

## 背景

T1028 實測：agy 全螢幕（滑鼠追蹤 `any`＋SGR）畫面上的 `https://…` 一般點擊、Shift / Alt＋點擊都不開；一般畫面的連結正常（T0713）。使用者 U-121：B（D649）。

## 範圍

- 查證原因；滑鼠追蹤中 Shift＋點擊開連結；測試、隔離實例、文件。

## 不做

- 改送給程式的滑鼠回報、一般畫面的連結行為、滾輪（T1029）；發版。

## 驗收

- [x] 回報區〈原因〉
- [x] 追蹤中 Shift＋點擊開連結（http / https / file）；非 Shift 點擊與 Shift＋拖曳 / 右鍵不變
- [x] unit / build / 兩個 typecheck；〈相關通過案例〉；CLAUDE.md 一句＋docs
- [x] BUG-255 狀態

---

## 回報區

### 完成狀態

- **狀態**：DONE（BUG-255 → FIXED，等使用者實機驗收）
- **完成時間**：2026-11-30T13:15:28+08:00
- **session_id**：5ef7d7f4-c2cb-4a45-9eb8-a7b8281b240a
- **branch**：`ct/T1030`
- **base_sha**：`d95060d166f2e61491c6fc42e940bd1ded962b4c`
- **validated_sha**：`9150371d173c726c14cf470fe5c1b73bbcba607c`
- **head_sha**：`9150371d173c726c14cf470fe5c1b73bbcba607c`（= validated_sha）
- **產品 commit**：`9150371d` fix(terminal): Shift + click opens links under mouse tracking (T1030, BUG-255)

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`affects_files` 都存在（PASS）。C-2：工單沒有 `branch` 欄位，不適用。
- `CT_HOME` 已設定（主 checkout），`CT_WORKTREE_BRANCH` = `ct/T1030`，`CT_MODE` = `yolo`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只是紀錄）。

### 原因

1. xterm 5.5 的 Linkifier（`src/browser/Linkifier.ts`）掛在 `.xterm-screen`，滑鼠追蹤中也照樣收到 mousemove / mousedown / mouseup（xterm 送回報的監聽在外層 `.xterm` 與 `document`）。所以**不重畫畫面**的程式在追蹤中，連結本來就能點，WebLinksAddon、`file:///`、OSC 8 都一樣（一般點擊還會同時送回報給程式）。不是「滑鼠回報攔下連結」。
2. Linkifier 只在滑鼠換到**另一格**時、或連結那一列被重新 render 時向 provider 要連結。重新 render 那一刻若該列是空的（程式清列、下個畫格才寫回），連結被清掉，而且滑鼠不換格就不會再要；放開時 Linkifier 沒有目前的連結 → 什麼都不開，游標也不變手指。
3. agy 全螢幕（`any`＋SGR）會重畫：每個滑鼠移動回報都可能觸發重畫，所以連結留不住 → T1028 看到的一般 / Shift / Alt 點擊都不開、游標不變。
4. Shift 時 xterm 走 `shouldForceSelection` → 不送按下 / 放開回報、交給選取（T0571 的路徑）；Linkifier 仍會收到事件，問題只在它的連結已被清掉。
5. 隔離實例重現（Windows ConPTY，pwsh 分頁裡的 node 假 alt screen 程式開 `?1000h ?1002h ?1003h ?1006h`，畫面印 `https://…`、`file:///…`、OSC 8 https、OSC 8 `javascript:`；`shell:open-external` 換成記錄器）。修正前：

   | 假程式 | 一般點擊 | Shift＋點擊 | Alt＋點擊 | 手指游標 |
   |---|---|---|---|---|
   | 不重畫 | 開（並送 `ESC[<0;…M/m`） | 開（不送回報） | 開（並送 `ESC[<8;…`） | 有 |
   | 收到滑鼠回報就重畫（清列、15 ms 後寫回） | 不開 | 不開 | 不開 | 無 |
   | 每 120 ms 重畫 | 不開 | 不開 | 不開 | 無 |
   | 沒有追蹤＋每 120 ms 重畫（對照） | 不開 | 不開 | 不開 | 無 |

   後兩種重畫程式與 T1028 的 agy 現象一致。最後一列表示根本原因是「重畫丟掉 Linkifier 的連結」，不限於追蹤中；依 U-121：B 本單只處理追蹤中（寫進 docs 已知限制）。

### 修法

- 新檔 `src/lib/terminal-tracking-links.ts`（純模組，最小介面接 xterm）：追蹤中（`isMouseTrackingOn`）、左鍵、按下時有 Shift、按下與放開同一格、`detail ≤ 1` → 放開時向 xterm 已註冊的 link provider（讀 `_core._linkProviderService.linkProviders`，依 Linkifier 順序：OSC 8 → WebLinksAddon → `file:///`）查該格連結，呼叫**連結自己的 `activate`**，所以開啟路徑與 scheme 規則完全沿用 T0713（`shell.openExternal`；OSC 8 只開 http / https / file，其他記 `refused`）。放開時該列剛好空白（重畫中）→ 用按下時查到的連結，再不行用 Shift 滑過時顯示的連結。
- Shift 按住滑過連結：`.xterm-screen` 游標改手指（inline style），並呼叫連結自己的 `hover` / `leave`（OSC 8 目標 tooltip）；查不到時在下一次 `onRender` 再查。按下 / 放開 Shift（滑鼠不動）也會更新。
- 同一事件只開一次：不重畫的程式下 Linkifier 也會在同一個 mouseup 開連結。`createLinkActivationGate()`（以事件物件去重）由 TerminalPanel 的三條開啟路徑共用（WebLinksAddon handler、`file:///` provider `activate`、`createOsc8LinkHandler` 新增的選用 `claim`；沒給 `claim` 時行為同 T0713）。
- 🔴 只觀察：所有監聽掛在 `terminal.element` capture 階段，不 `preventDefault` / `stopPropagation`、不改事件；送進 PTY 的滑鼠回報不變；沒有追蹤時完全不動作。讀不到 provider 清單 → 功能關閉、記一行。
- 日誌只記 scheme 與長度：`[terminal-links] shift-click under mouse tracking scheme=<scheme> length=<n> terminal=<id>`。
- `TerminalPanel.tsx` 只接線（gate、`attachTrackingLinkClicks`、卸載 `dispose()`）。不經 React fiber。

### 修改檔案

| 檔案 | 內容 |
|---|---|
| `src/lib/terminal-tracking-links.ts` | 新增：`attachTrackingLinkClicks`、`terminalLinkProviders`、`linkAt`、`rangeContains`、`cellAtPoint`、`createLinkActivationGate` |
| `src/lib/terminal-file-links.ts` | `Osc8LinkHandlerDeps.claim?`（選用），`activate` 先問它 |
| `src/components/TerminalPanel.tsx` | 接線（gate 傳給三條開啟路徑、attach、dispose） |
| `src/lib/__tests__/terminal-tracking-links.test.ts` | 新增 22 個測試（真 xterm） |
| `docs/agent-guide/terminal-links.md` | 新節〈滑鼠追蹤中 Shift＋點擊開連結〉（原因、重現表、規則、唯一實作）、已知限制、驗證清單 |
| `docs/agent-guide/terminal-context-menu.md` | T0571 段落加一行交叉參照 |
| `CLAUDE.md` | 「終端連結」節加一句（標題不改） |

### 驗證

- **單元測試（新）**：`src/lib/__tests__/terminal-tracking-links.test.ts` 22/22。真 xterm 5.5.0（jsdom 沒有版面，測試給 xterm 的 mouse service 固定格子大小，xterm 因此真的送回報、真的 Shift＋拖曳選取、Linkifier 真的 hover）。涵蓋：追蹤中 Shift＋點擊開 https / `file:///` / OSC 8 https / OSC 8 file、`javascript:` 不開且 log 只有 scheme＋長度；放開時或按下時該列空白仍開；非 Shift 點擊送出 `ESC[<0;…M` / `m` 回報且模組不動作；Alt＋點擊回報照送；Shift＋拖曳選取且不開；沒有追蹤時模組不動作；Linkifier 與模組同一事件只開一次；Shift 滑過的手指游標與 OSC 8 tooltip、按下 / 放開 Shift；不呼叫 `preventDefault` / `stopPropagation` / `stopImmediatePropagation`；`x10` / `vt200` / `drag` / `any` 都算追蹤、`none` 不算；provider 讀不到只記一行；雙擊第二下不再開；xterm 內部 provider 清單的形狀與順序（升級 xterm 必跑）。
- **`npm run test:unit`（head `9150371d`）**：Test Files 571 passed | 3 skipped (574)；Tests 10125 passed | 42 skipped (10167)；exit 0。沒有偶發失敗。
- **`npx vite build`**：exit 0（head）。
- **`npm run typecheck`** = 0、**`npm run typecheck:electron`** = 0（head）。
- **worktree `npm ci`**：exit 0。
- **隔離實例**（`--runtime=e2e-t1030-probe-<ts>` / `e2e-t1030-agy-<ts>`、隔離 userData；從 Git Bash 以 `env -u ORIGINAL_PATH` 啟動；`shell:open-external` 與 `shell.openExternal` 換成記錄器，沒有真的開瀏覽器；每次結束 `Terminal Server … alive after teardown: false`、`runtime userData removed: true`；使用者的安裝版 BAT 與 userData 沒有碰）。修正後同一假程式：

  | 假程式 | 一般點擊 | Shift＋點擊（http / file / OSC 8 / `javascript:`） | Alt＋點擊 | Shift 滑過游標 | Shift＋拖曳＋Shift＋右鍵 |
  |---|---|---|---|---|---|
  | 不重畫 | 開＋送回報（同修正前） | 各開 1 次 / `javascript:` 拒絕（沒有重複開） | 同修正前 | 手指 | 選單有「複製」（同修正前） |
  | 收到回報就重畫 | 不開＋送回報（同修正前） | 4/4 正確 | 同修正前 | 手指 | 有「複製」（同修正前） |
  | 每 120 ms 重畫 | 不開＋送回報（同修正前） | 4/4 正確 | 同修正前 | 手指 | 只有「貼上」——修正前同一假程式也是如此，不是回歸 |
  | 沒有追蹤、不重畫 | 開（同修正前） | 開（同修正前） | 開 | 手指 | 有「複製」 |

  修正前第一版（只在放開時查）在「每 120 ms 重畫」下有 1/4 落在空白畫格沒開、游標不穩，因此加了「按下時也查」與「`onRender` 再查」，之後 4/4。
- **真 agy**：以 `agy --settings <暫存檔>`（`altScreenMode: always`、信任暫存工作區；只作用於該 session，**沒有改使用者的 agy 設定**）在隔離實例開全螢幕（`enable-mouse-events` 確認）。agy 1.5.20 的啟動畫面與 `/help`（本機 slash 指令，不是送給模型的訊息）都**沒有網址**，Shift 掃描整個畫面找不到連結，所以無法在不送訊息的前提下以真 agy 點連結；以重現 T1028 現象的假程式為準。副作用：agy 在使用者的 `~/.gemini/antigravity-cli/log/` 留下 2 份啟動 log（agy 自己寫的）。
- **既有 e2e（不回歸）**：`v072-pre6-terminal-links.spec.ts`（T0728 / T0713）、`t0571-shift-right-click-copy.spec.ts`（T0571 / T0573）、`t0568-context-menu-mouse-tracking.spec.ts`（T0568 / T0569）、`t0672-mouse-tracking-reset.spec.ts`（T0672）4 passed（修正後的 build）。

### 相關通過案例

| 案例 | 判定 | 依據 |
|---|---|---|
| T0713 連結範圍 / OSC 8 / tooltip / `javascript:` 拒絕 | 不變 | `terminal-file-links.test.ts` 19/19、e2e T0728 passed；`claim` 沒給時 `createOsc8LinkHandler` 行為與原本相同 |
| T0568 追蹤中右鍵不開選單、Shift＋右鍵開 | 不變 | 模組只看左鍵；e2e t0568 passed；`src/__tests__/terminal-context-menu.test.tsx` 在完整單元測試內通過 |
| T0571 / T0573 Shift＋拖曳選取、keeper、`resume()` | 不變 | 模組不攔事件；新測試「Shift＋拖曳選取且不開」；e2e t0571 passed（含步驟 6 / 7） |
| T0672 回顯偵測、重設滑鼠模式 | 不變 | 不碰 `onData` / PTY；`mouse-tracking-reset.test.ts` 通過、e2e t0672 passed |
| T0698 codex 滾輪回報 | 不變 | 不碰 wheel；`terminal-wheel-reports.test.ts` 在完整單元測試內通過 |
| 一般 buffer（沒有追蹤）直接點擊開連結 | 不變 | 模組在沒追蹤時不動作（測試＋隔離實例 plain 模式與修正前逐項相同） |

### 遭遇問題

- 本機 heredoc 把 probe 腳本裡的反斜線收掉（R-G005 已知），probe 腳本改用 Write / 位元組替換修正；只影響暫時 probe，不影響產品檔（產品檔都用 Write / Edit 寫）。
- 隔離實例拖曳測試發現 xterm 自己的行為：拖曳起點與終點都在**同一個連結內**時，Linkifier 會開該連結（修正前、沒有追蹤時也一樣）。不是本單造成，測試改為拖曳到連結外並註明。

### 互動紀錄

- 無（yolo，沒有向塔台提問）。

### 後續建議（由塔台決定）

- 沒有追蹤、但會清列重畫的程式，連結同樣留不住（重現表最後一列）；若要處理，可把本模組的「點擊時查 provider」擴到一般模式（需另開單，會改變一般畫面的點擊路徑，要先評估）。
- macOS 未實測：xterm 在 mac 以 Option 繞過回報，Shift＋點擊在 mac 會同時把點擊送給程式（已寫進 docs 已知限制）。
- 真 agy 驗收：使用者實機在 agy 全螢幕畫面出現網址時（例如回覆含連結），按住 Shift 點擊應開啟、游標變手指。
- 暫時 probe（`t1030-probe.spec.ts`、`t1030-agy-probe.spec.ts`）留在 Worker scratchpad，沒有進 repo。

