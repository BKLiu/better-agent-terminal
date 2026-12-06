---
schema_version: 1
schema_kind: workorder
id: T1056
title: "終端連結：OSC 8 連結底線樣式與深淺設定（參考外部 PR #27 後半；預設 = xterm 原樣，不改外觀）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-12-06T21:05:41+08:00"
updated_at: "2026-12-06T22:09:19+08:00"
started_at: "2026-12-06T21:59:45+08:00"
completed_at: "2026-12-06T22:09:19+08:00"
session_ids:
  - "bf7cd178-d1cb-4af9-b519-a7eea406792a"
depends_on:
  - T1055
related:
  - "研究 T1052〈PR #27〉單 B；D701 / D705（U-134：C，選項寫明「預設不改外觀」）"
  - "外部 PR `gowerlin/better-agent-terminal#27` 的 `src/lib/terminal-link-underline.ts` 部分（只當參考）"
  - "CLAUDE.md「終端連結」、「Codex 分頁的滾輪回報」「終端分頁跟到底」（讀 xterm 內部、升 xterm 必跑真 xterm 測試的前例）"
affects_files:
  - src/lib/terminal-link-underline.ts
  - src/components/TerminalPanel.tsx
  - src/components/SettingsPanel.tsx
  - src/stores/settings-store.ts
  - src/types/index.ts
  - src/locales/
  - src/lib/__tests__/
  - src/components/__tests__/
  - docs/agent-guide/terminal-links.md
  - CLAUDE.md
  - _ct-workorders/T1056-feat-osc8-link-underline-setting.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依賴：T1055 合併進 `main` 之後才開工（同改 `TerminalPanel.tsx`）。隔離：只在 `ct/T1056` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。"
  - "🔴 外部 PR #27 只當參考（D701）：不得 cherry-pick / merge / apply PR 的 patch，不在 PR 上做任何對外動作；不寫外部作者帳號（D176）；不留 `LocalTuning` 字樣。"
  - "🔴 範圍：Settings → 外觀新增「連結底線」：樣式（`default` = xterm 原樣 / `dotted` / `dashed` / `solid` / `none`）與深淺（10～100%，在終端背景色與前景色之間混色）。🔴 **預設 `default`**：沒改設定的使用者外觀與現在完全相同（U-134：C）。只影響沒有自己加底線的 OSC 8 連結（`ESC[4m` 不動）；滑過時 xterm 的實線底線與 tooltip 不變。設定變更即時套用到開著的終端（`terminal.refresh`，不另走 fit，T0741）。"
  - "🔴 讀 / 改 xterm 內部（PR 改 `ExtendedAttrs` 原型的 getter）：選 `default` 時**不安裝**任何 patch；改的是共用原型，同一 renderer 所有 xterm 都受影響，要寫明；找不到內部結構就跳過並記一行 debug log；升 xterm 必跑本單的真 xterm 測試（CLAUDE.md 寫明）。不改 xterm 版本、不加依賴、不碰 PTY 輸出 / `onData`。"
  - "🔴 設定：`AppSettings` 新鍵經 `settingsStore` `save()`；三語 locales（en / zh-TW / zh-CN）；Settings 區塊沿用既有元件樣式。Settings 四件組（`SettingsPanel.tsx`、`settings-store.ts`、`types/index.ts`、locales）可能和 T1053 / T1057 同時改，只在自己的區塊插入，衝突由塔台合併時處理。"
  - "🔴 驗證：真 xterm 單元測試（`default` 不 patch、各樣式與深淺、`ESC[4m` 不受影響、找不到內部結構時跳過）；Settings UI 測試；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；〈相關通過案例〉（`terminal-file-links`、`terminal-link-click`、`terminal-tracking-links`）。〈待實機驗收〉：canvas renderer 下三種樣式、hover 底線與 tooltip。"
  - "🔴 文件：`docs/agent-guide/terminal-links.md` 新增一節；CLAUDE.md「終端連結」節加一行（唯一實作、預設不改外觀、🔴 升 xterm 必跑；不改標題，T0595）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push。禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit。收單前 worktree `status --porcelain` 為空。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1056 — OSC 8 連結底線設定

## 背景

外部 PR #27 的後半：xterm 5.5 一律把 OSC 8 連結畫成文字色虛線，Claude Code 輸出大量連結時很顯眼。PR 加了樣式與深淺設定，但預設改成 `dotted 35%`，會改變所有使用者的外觀。U-134 選了 C，條件是預設不改外觀（D705）。

## 驗收

- [ ] 設定可選樣式與深淺，即時套用；預設 `default` 時不安裝 patch、外觀不變
- [ ] 讀 xterm 內部的守門（真 xterm 測試、找不到結構時跳過）
- [ ] 單元 / UI 測試、`test:unit`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉
- [ ] 三語文字、docs＋CLAUDE.md；〈待實機驗收〉

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE（Worker 範圍驗收全部通過；〈待實機驗收〉留給使用者）
- **session_id**：bf7cd178-d1cb-4af9-b519-a7eea406792a

### 落點檢查

- **結果**：PASS
- C-0：工單 `repo` = `better-agent-terminal`；`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 前 5 項（`src/lib/terminal-link-underline.ts` 的祖先 `src/lib/` 存在，其餘皆存在）→ PASS
- C-2：工單沒有 `branch` 欄位 → 不適用
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`、`CT_WORKTREE_BRANCH` = `ct/T1056`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- 依賴 T1055：`main` 已含 `277da124 merge(ct): T1055 …`（base 之內），符合開工條件

### 結果摘要

- Settings → 外觀新增「連結底線」：樣式 `default`（xterm 原樣：虛線、文字色）/ `dotted` / `dashed` / `solid` / `none`，深淺 10～100%（底線顏色在終端背景色與前景色之間混色；`default` / `none` 時不顯示深淺滑桿），附即時預覽與說明文字。設定鍵 `terminalLinkUnderline`，經 `settingsStore.setTerminalLinkUnderline` 正規化後 `save()`。
- 🔴 預設 `default`：不安裝任何 patch、不讀 xterm 內部（測試以「讀 `_core` 就丟例外」的假 terminal 釘住）；從其他樣式切回 `default` 時把 xterm 原本的三個 getter 還原（不是留著一個「透傳」的 patch）。
- patch 範圍：只有「有 `urlId`、格子自己沒有底線樣式」的格子改樣式與顏色；其他格子（`ESC[4m` 連結、`ESC[4m` / `ESC[4:3m` 一般文字、沒有連結的格子）一律呼叫 xterm 原本的 getter。這點比 PR #27 更保守：PR 對「有 `ESC[4m` 的連結」改回傳程式自己的樣式，本單維持 xterm 原樣（虛線）。程式以 `SGR 58` 指定的底線顏色保留。setter 不動（寫進緩衝區的資料與沒有 patch 時逐欄相同，測試驗證）。
- 讀 xterm 內部：`_core._inputHandler._curAttrData.extended` 的原型與其上三個可設定 accessor（`underlineStyle` / `underlineColor` / `ext`）；找不到 → 回 `unavailable`、不 patch、每個終端只記一行 debug log。改的是共用原型，同一 renderer 所有終端一起套用（docs、CLAUDE.md、模組註解都寫明）。
- 即時套用：`TerminalPanel` 在 `CanvasAddon` 之後套用一次；既有 `settingsStore.subscribe` 內重新套用，狀態（結果＋樣式＋深淺＋背景／前景色）有變才 `terminal.refresh(0, rows - 1)`；沒有新增 fit（原本對 active 分頁的 `doResize` 照舊，T0741）。
- 外部 PR #27 只用 `gh pr diff` 唯讀閱讀當參考，沒有 cherry-pick / apply / 留言；程式自行重寫，無 `LocalTuning` 字樣、未寫外部作者帳號。

### 修改檔案

- 新增 `src/lib/terminal-link-underline.ts`（唯一實作：`normalizeLinkUnderlineSettings`、`applyLinkUnderline`、`linkUnderlineKey`、`blendTerminalColor` / `linkUnderlineCssColor` / `linkUnderlineCssDecoration`）
- 新增 `src/lib/__tests__/terminal-link-underline.test.ts`（真 xterm，26 tests）
- 新增 `src/components/__tests__/settings-link-underline.test.tsx`（Settings UI，5 tests）
- `src/components/TerminalPanel.tsx`（接線）、`src/components/SettingsPanel.tsx`（外觀分頁「連結底線」區塊，插在色彩主題與預覽之間）、`src/stores/settings-store.ts`（get / set）、`src/types/index.ts`（`LinkUnderlineStyle`、`TerminalLinkUnderlineSettings`、`AppSettings.terminalLinkUnderline`）
- `src/locales/en.json` / `zh-TW.json` / `zh-CN.json`（`settings.linkUnderline*`，插在 `cursorColor` 之後）
- `docs/agent-guide/terminal-links.md` 新增〈OSC 8 連結底線樣式與深淺（T1056，D705）〉一節；`CLAUDE.md`「終端連結」節加一行（標題未改）

### 驗證

在 `validated_sha` 上執行（worktree `npm ci` 後）：

| 閘門 | 結果 |
|---|---|
| `npm ci` | exit 0（結尾 `electron-winstaller` install-scripts 警告屬預期） |
| `npm run test:unit` | exit 0：Test Files 589 passed / 2 skipped（591）；Tests 10381 passed / 43 skipped（10424） |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| 新增 `terminal-link-underline.test.ts`（真 xterm 5.5.0） | 26 / 26 |
| 新增 `settings-link-underline.test.tsx` | 5 / 5 |

真 xterm 測試涵蓋：`default` 不改原型 getter、不讀內部；`dotted` / `dashed` / `solid` 樣式值與混色、`none` 時 `isUnderline() = 0`；深淺與色彩即時改變；非 hex 色用文字色；canvas 路徑（打包 `ext` 複製到新的 `ExtendedAttrs`）；`ESC[4m` 連結、`ESC[4m` / `ESC[4:3m` 一般文字、一般格子在四種樣式下與 patch 前逐欄相同；`SGR 58` 顏色保留；patch 期間寫入的資料與無 patch 相同；切回 `default` 還原 getter；兩個終端共用原型；找不到內部 / accessor 時跳過且只記一行；jsdom 開啟的 DOM renderer 重繪後 class `xterm-underline-5` → `-4`（`rgb(128, 128, 128)`）→ 無底線。

### 相關通過案例判定

工單沒有 `### 相關通過案例` 段；依 memory_overrides 列出的三個既有測試檔判定：

| 案例 | 判定 | 證據 |
|---|---|---|
| `terminal-file-links`（T0713：`file:///` 範圍、OSC 8 handler / tooltip） | 不受影響：本單不改連結偵測、handler、tooltip | 19 / 19 |
| `terminal-link-click`（T1055：重畫後點擊） | 不受影響：未改點擊路徑；預設 `default` 不 patch | 24 / 24 |
| `terminal-tracking-links`（T1030：追蹤中 Shift＋點擊） | 不受影響：未改事件與 PTY 回報 | 22 / 22 |

（五個相關檔一起跑：96 / 96。）

### 待實機驗收

- canvas renderer 下 `dotted` / `dashed` / `solid` / `none` 與不同深淺的實際外觀（Claude Code 輸出的檔案連結）
- 滑過連結時 xterm 的實線底線與 BAT tooltip 照常；`ESC[4m` 文字不變
- 切回 `default` 後與 T1056 前外觀相同；多個分頁同時即時套用

### Git

- **branch**：`ct/T1056`
- **base_sha**：`14520fabd926272cec1d85df5f3f5509fab73e77`
- **validated_sha**：`b39760309c9ecc2f13a5d3e67eba267204ab9d49`
- **head_sha**：`b39760309c9ecc2f13a5d3e67eba267204ab9d49`（= validated_sha；提交前在相同內容的工作樹已跑過一次，提交後在 HEAD 上全部閘門重跑一次）
- 產品 commit：`b3976030 feat(terminal-links): OSC 8 link underline style and strength setting (T1056)`
- 收單前 `git -C "$CT_WORKTREE" status --porcelain` 為空；未 push、未 merge / rebase

### 偏離與遭遇問題

- 工單開單時 `status: TODO`（ct-exec 預期 `PENDING`），直接改為 `IN_PROGRESS`。
- 與 PR #27 的差異（刻意）：預設 `default`（PR 為 `dotted 35%`）；`ESC[4m` 連結維持 xterm 原樣（PR 改用程式自己的樣式）；切回 `default` 時還原原 getter（PR 保留 patch 透傳）。
- 無塔台提問。

### 後續建議

- 無。

### 互動紀錄

- [21:59] 開工；CT_MODE=yolo、CT_INTERACTIVE=0；無塔台補充段落
