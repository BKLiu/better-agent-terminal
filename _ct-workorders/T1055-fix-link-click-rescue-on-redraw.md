---
schema_version: 1
schema_kind: workorder
id: T1055
title: "終端連結：一般左鍵點擊時連結列被重畫而打不開的補救（參考外部 PR #27 前半，條件對齊 T1030）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-06T21:05:41+08:00"
started_at: "2026-12-06T21:08:04+08:00"
updated_at: "2026-12-06T21:18:47+08:00"
completed_at: "2026-12-06T21:18:47+08:00"
session_ids:
  - "614e7418-8fe4-42d5-b861-6d64d0f6091e"
depends_on: []
related:
  - "研究 T1052〈PR #27〉單 A；D701 / D705（U-134：B）"
  - "外部 PR `gowerlin/better-agent-terminal#27` 的 `src/lib/terminal-link-click.ts` 部分（只當參考：`gh pr diff 27 -R gowerlin/better-agent-terminal`）；底線設定是 T1056，本單不做"
  - "CLAUDE.md「終端連結：`file:///` 範圍與 OSC 8」（T0713 `terminal-file-links.ts` `createLinkActivationGate`、T1030 / BUG-255 `terminal-tracking-links.ts`）；`docs/agent-guide/terminal-links.md`〈滑鼠追蹤中 Shift＋點擊開連結〉重現表"
affects_files:
  - src/lib/terminal-link-click.ts
  - src/lib/terminal-file-links.ts
  - src/lib/terminal-tracking-links.ts
  - src/components/TerminalPanel.tsx
  - src/lib/__tests__/
  - e2e/
  - docs/agent-guide/terminal-links.md
  - CLAUDE.md
  - _ct-workorders/T1055-fix-link-click-rescue-on-redraw.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1055` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。並行中：T1053（主機端）、T1054（縮圖 / `WorkspaceView.tsx`）、T1058（`workspace-store.ts`）。T1056（OSC 8 底線設定，也改 `TerminalPanel.tsx`）在本單合併後才開工，本單不做底線。"
  - "🔴 外部 PR #27 只當參考（D701）：可讀 diff、照結構重寫，不得 cherry-pick / merge / apply PR 的 patch，不在 PR 上做任何對外動作；不寫外部作者帳號（D176）；不留 `LocalTuning` 字樣。"
  - "🔴 問題（T1052）：沒有滑鼠追蹤時，連結那一列在按下與放開之間被重畫（例 Claude Code 的 hover 底線），xterm 5.5 Linkifier 因連結物件換了而不開；T1030 只處理了「追蹤中＋Shift」。補救：以三種連結（OSC 8 `linkHandler`、`file:///` provider、`WebLinksAddon`）的公開 hover / leave 回呼追蹤滑鼠下的連結，mouseup 時若 xterm 沒有 activate，且條件全部成立才呼叫該連結原本的 activate 一次。🔴 條件對齊 T1030：按下與放開在**同一格**、`detail ≤ 1`（雙擊第二下不算）、沒有拖曳選取、左鍵、同一目標；任一不符不開。"
  - "🔴 不變式：所有開啟都經原本的 activate 與 `claimLinkActivation`（`createLinkActivationGate`），同一事件只開一次，和 T1030 `attachTrackingLinkClicks` 不重複開；OSC 8 只開 `http` / `https` / `file`（`isAllowedOsc8Uri`）、點擊即開不加確認、日誌只記 scheme 與長度；只觀察事件、不攔截、不 `preventDefault`、不寫 PTY、不改滑鼠回報（T0568 / T0672 / T0698）；比對 regex、WebLinksAddon 的 http(s) 判定不改。讀 xterm 內部的地方（若有）找不到結構就關閉並記一行，升 xterm 必跑本單測試（真 xterm）。"
  - "🔴 驗證：單元測試以真 xterm 實例＋假重畫（重畫換掉連結物件後點擊會開、拖曳選取不開、雙擊不開、不同格不開、xterm 自己開了就不再開、追蹤中 Shift＋點擊仍只開一次）；`terminal-file-links` / `terminal-tracking-links` 測試全過（〈相關通過案例〉）；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。e2e：可參考 PR 的重現 spec，可行就放 `e2e/`（隔離實例，🔴 不碰使用者正在用的 BAT），做不到寫原因。〈待實機驗收〉：Windows＋PTY holder 下 Claude Code 輸出的連結一般點擊。"
  - "🔴 文件：`docs/agent-guide/terminal-links.md` 新增一節（原因、條件、和 T1030 的分工、驗證）；CLAUDE.md「終端連結」節加一行（唯一實作位置、🔴 條件與升 xterm 必跑；不改標題，T0595）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push。禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit。收單前 worktree `status --porcelain` 為空。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1055 — 連結列被重畫時的點擊補救

## 背景

外部 PR #27 的前半：一般左鍵點擊連結時，那一列在按下與放開之間被程式重畫，xterm 就不開。T1030 的查證表已記錄這個現象，但當時只修了滑鼠追蹤中的 Shift＋點擊。T1052 判定問題存在、PR 的作法可參考，但觸發條件比 T1030 寬（拖曳選取、雙擊也會開），要收緊。U-134 選了 B（D705）。

## 驗收

- [ ] 重畫後的一般點擊會開，條件對齊 T1030；不重複開
- [ ] OSC 8 scheme 規則、點擊即開、只觀察不攔截都不變
- [ ] 真 xterm 單元測試、`test:unit`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉
- [ ] e2e 或原因；docs＋CLAUDE.md；〈待實機驗收〉

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-06T21:18:47+08:00
- **session_id**：614e7418-8fe4-42d5-b861-6d64d0f6091e
- **branch**：`ct/T1055`
- **base_sha**：`4fa978461801c7010fdd5046cae704ee7e45717c`
- **validated_sha**：`dd9362b1e98ae84735625dce291289661be86277`
- **head_sha**：`dd9362b1e98ae84735625dce291289661be86277`
- 驗證先在未提交的工作樹跑（完整 `test:unit`、兩支 e2e），提交後內容未再變；commit 後在 HEAD 重跑 typecheck ×2、三個相關測試檔、`vite build`，故 `validated_sha` = `head_sha`。

### 落點檢查

- **結果**：PASS
- C-0：工單 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單位於 `$CT_HOME/_ct-workorders/` → PASS
- C-3：`affects_files` 前 5 筆（排除萬用字元與 `_ct-workorders/`）在 worktree 皆存在或祖先存在 → PASS
- C-2：工單無 `branch` 欄位，略過
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`、`CT_WORKTREE_BRANCH` = `ct/T1055`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）、`CT_MODE` = `yolo`

### 結果摘要

- 新模組 `src/lib/terminal-link-click.ts`（`createRedrawnLinkClicks`）：以 OSC 8 `linkHandler`、`WebLinksAddon` options、`file:///` provider 連結的**公開** hover / leave 追蹤滑鼠下的連結；mousedown（`.xterm` capture，早於 xterm）記格子、連結、選取文字；mouseup（`.xterm` 冒泡，晚於 Linkifier 在 `.xterm-screen` 的 mouseup）在左鍵、`detail ≤ 1`、同一格、沒有新的拖曳選取、同一目標、且 gate 尚未被這個事件用過時，呼叫該連結**原本的** activate 一次（它照舊先 `claimLinkActivation`）。任一條件不符不開。
- `createLinkActivationGate()`（`terminal-tracking-links.ts`）改回傳 `LinkActivationGate`：呼叫照舊是「佔用」，新增 `seen(event)` 只查不佔，讓本模組在 Linkifier / T1030 Shift＋點擊 / OSC 8 拒絕 scheme 已處理時不動作也不記 log。既有呼叫端行為不變。
- `TerminalPanel.tsx` 接線：OSC 8 handler 經 `followLinkHandler`、WebLinksAddon 第二參數 `webLinksOptions(openWebLink)`、`file:///` provider 連結經 `followLink`；`terminal.open` 後在 T1030 之後 `attach`，卸載時 `dispose()`。
- 與 PR #27 的差異（照結構重寫、未套用 patch）：條件收緊為 T1030 的同一格 / `detail ≤ 1` / 無拖曳選取；不另加 `activated()` 旗標，改用既有 gate 的 `seen`（單一去重來源）；不讀 xterm 內部；日誌用既有 `uriScheme`；不含底線設定（T1056）。
- 解讀：工單〈問題〉寫「沒有滑鼠追蹤時」，PR 與 〈待實機驗收〉的實際情境（Claude Code 全螢幕）是滑鼠追蹤中的一般點擊；補救不看追蹤模式，兩者都適用，追蹤中＋Shift 仍由 T1030 先處理（capture 階段），gate 保證只開一次。

### 修改檔案

- `src/lib/terminal-link-click.ts`（新增）
- `src/lib/terminal-tracking-links.ts`（`LinkActivationGate` / `seen`、檔頭註解指向 T1055）
- `src/components/TerminalPanel.tsx`（接線）
- `src/lib/__tests__/terminal-link-click.test.ts`（新增，24 tests，真 xterm）
- `e2e/t1055-link-click-redraw.spec.ts`（新增，隔離實例）
- `docs/agent-guide/terminal-links.md`（新節〈連結列在按下與放開之間被重畫時的點擊（T1055）〉：原因、規則、和 T1030 的分工表、唯一實作、驗證；開頭導覽與〈已知限制〉第一點同步）
- `CLAUDE.md`「終端連結：`file:///` 範圍與 OSC 8（T0713 / BUG-174）」節加一行（標題未改）
- `src/lib/terminal-file-links.ts`：未修改（OSC 8 handler 與 `isAllowedOsc8Uri` 原樣使用）

### 驗證證據

- worktree `npm ci`：exit 0（結尾 `install-scripts` 警告列出 electron-winstaller 等，屬 CLAUDE.md 記載的預期）
- `npx vitest run src/lib/__tests__/terminal-link-click.test.ts`：24 passed。含對照測試：**沒有本模組時** https / OSC 8 / `file:///` 在按下與放開之間重畫 → 都不開、不重畫 → 開（釘住 Linkifier 行為，升 xterm 必跑）；有本模組：重畫後 4 種連結各開一次、日誌只有 scheme 與長度；追蹤中不按 Shift 開一次且 press / release 回報照送；`javascript:` 仍 refused；按住期間重畫 3 次仍一次；放開在同連結另一格 / 別列、雙擊第二下、右鍵 / 中鍵、拖曳選取、按下時不在連結上、換成別的目標、放開時該列是空的 → 都不開；不重畫時由 xterm 開、本模組不記 log；追蹤中 Shift＋點擊（有 / 無重畫）只開一次；事件的 `preventDefault` / `stopPropagation` / `stopImmediatePropagation` 次數與無本模組相同、`onData` 無寫入。
- 〈相關通過案例〉：`terminal-file-links.test.ts`＋`terminal-tracking-links.test.ts`＋新測試 = 3 files / 65 tests passed（HEAD `dd9362b1`）
- `npm run test:unit`：585 files passed / 2 skipped；10321 tests passed / 48 skipped；exit 0
- `npx vite build`：exit 0（工作樹與 HEAD 各一次）
- `npm run typecheck` = 0、`npm run typecheck:electron` = 0（HEAD）
- e2e `npx playwright test e2e/t1055-link-click-redraw.spec.ts`：1 passed（32.1 s，隔離 runtime `e2e-t1055-link-click-*`、獨立 userData 與 remote port，teardown 後 Terminal Server 不在、userData 已刪）。static / hover 兩模式各 3 次 settled、3 次 quick 都只開一次；按在連結上、放開在別處不開；debug log `click after link redraw` 3 行（= hover quick 3 次走本模組）、log 不含目標文字、沒有呼叫到真的 shell。
- 既有 e2e `e2e/v072-pre6-terminal-links.spec.ts`（T0728）：1 passed（不回歸）

### 相關通過案例判定

- 工單無 `### 相關通過案例` 段（客戶驗收閘門未啟用）；工單點名的 `terminal-file-links` / `terminal-tracking-links` 測試全過，T0728 連結 e2e 通過，見上。

### 待實機驗收

- Windows＋PTY holder 下，Claude Code 全螢幕輸出的檔案連結（OSC 8）：滑鼠移上去立刻一般左鍵點 → 開一次；停一下再點 → 開一次；按住拖到別處放開 → 不開；雙擊 → 不多開。順帶確認 Claude Code 本身收到點擊時不會自己也開一次（若會，改成兩次開啟屬 Claude Code 行為，需回報）。

### 遭遇問題

- 第一版測試的 `redraw` helper 先訂 `onRender` 再寫入，等到的是寫入前排定的 render，Linkifier 重新 hover 到的仍是舊內容（「換成別的目標」案例誤開）。改為寫入完成後再等下一次 render（`writeAndRender`），產品程式未改。
- 讀 PR diff 時一度寫到 `%TEMP%\pr27.diff`，隨即移到 scratchpad，收單時刪除。

### 互動紀錄

- 無（yolo，未向塔台提問；執行期間無塔台補充段落）。

### 後續建議

- T1056（OSC 8 底線設定）合併時，`TerminalPanel.tsx` 的 `linkHandler` 已包一層 `redrawnLinkClicks.followLinkHandler(...)`，接底線設定時沿用這個包裝即可。

### Commit

- 產品：`dd9362b1`（`ct/T1055`，worktree）
- 工單：開工 `37c1aee4`；收單 commit 見主 checkout `git log -- _ct-workorders/T1055-fix-link-click-rescue-on-redraw.md`
