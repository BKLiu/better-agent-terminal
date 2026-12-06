---
schema_version: 1
schema_kind: workorder
id: T1054
title: "縮圖中鍵關分頁（參考外部 PR #28，自行實作）：中鍵 = ✕，走既有 `handleCloseTerminal`"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-06T21:05:41+08:00"
started_at: "2026-12-06T21:08:07+08:00"
updated_at: "2026-12-06T21:12:05+08:00"
completed_at: "2026-12-06T21:12:05+08:00"
session_ids:
  - "12c8cac5-e910-430b-91c4-a92131e522f2"
depends_on: []
related:
  - "研究 T1052〈PR #28〉；D701 / D705（U-134：A、B、C、D）"
  - "外部 PR `gowerlin/better-agent-terminal#28`（只當參考：`gh pr diff 28 -R gowerlin/better-agent-terminal`）"
  - "CLAUDE.md「Worker 分頁回收」（關閉路徑 `closeTerminalNow`、批次關閉 T0538）；`docs/agent-guide/worker-tab-recycle.md`"
affects_files:
  - src/components/TerminalThumbnail.tsx
  - src/components/ThumbnailBar.tsx
  - src/components/WorkspaceView.tsx
  - src/components/__tests__/
  - docs/agent-guide/worker-tab-recycle.md
  - CLAUDE.md
  - _ct-workorders/T1054-feat-thumbnail-middle-click-close.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1054` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。並行中：T1053（主機端 electron / scripts）、T1055（`TerminalPanel.tsx` / 連結）、T1058（`workspace-store.ts`），本單不改那些檔。"
  - "🔴 外部 PR #28 只當參考（D701）：可讀 diff、照結構重寫，不得 cherry-pick / merge / apply PR 的 patch，不在 PR 上做任何對外動作；不寫外部作者帳號（D176）。"
  - "🔴 範圍：縮圖中鍵放開 = 該分頁的 ✕，一律經 `WorkspaceView` 既有的 `handleCloseTerminal`（agent / alt buffer / 待處理動作照舊跳確認，否則 `closeTerminalNow`）。中鍵按下 `preventDefault` 只在有關閉 callback 時（避免 Windows 自動捲動）；左鍵、右鍵、拖曳、終端內容區的中鍵行為不變。不改 `closeTerminalNow`、批次關閉、`workspace-store.closeTerminalNow.test.ts` 的 source guard。detached 視窗同一元件，行為一致。"
  - "🔴 驗證：單元測試（中鍵關閉、左鍵不關、沒有 callback 時中鍵不 `preventDefault`、走 `handleCloseTerminal`）；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；〈相關通過案例〉列出 `workspace-store.closeTerminalNow.test.ts` 等。實機（待驗收清單）：Windows 中鍵不進自動捲動、agent 分頁中鍵跳確認。"
  - "🔴 文件：`docs/agent-guide/worker-tab-recycle.md` 關閉路徑補一個入口；CLAUDE.md「Worker 分頁回收」節的關閉路徑那行補「縮圖中鍵同 ✕」（不改標題，T0595）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push。禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit。收單前 worktree `status --porcelain` 為空。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1054 — 縮圖中鍵關分頁

## 背景

外部 PR #28 提出「在縮圖上按中鍵關分頁」（瀏覽器分頁慣例）。T1052 判定：BAT 沒有這個功能，PR 走的關閉路徑正確，可幾乎照結構重寫。U-134 選了 A（D705）。

## 驗收

- [x] 縮圖中鍵 = ✕，確認規則不變；其他滑鼠行為不變
- [x] 單元測試、`test:unit`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉
- [x] docs＋CLAUDE.md 一行；〈待實機驗收〉

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-12-06T21:12:05+08:00
- **session_id**：12c8cac5-e910-430b-91c4-a92131e522f2

### 落點檢查

- **結果**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`affects_files` 前 5 項（不含萬用字元與 `_ct-workorders/`）在 worktree 都存在 → PASS
- C-2：工單沒有 `branch` 欄位，不比對；目前分支 `ct/T1054`
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`，`CT_WORKTREE_BRANCH` = `ct/T1054`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 結果摘要

縮圖列的分頁按中鍵（放開時）= 該分頁的 ✕：一律經 `WorkspaceView` 既有的 `handleCloseTerminal`（agent 分頁、alt buffer、待處理動作照舊跳確認框，否則 `closeTerminalNow`），不切換焦點。

- `TerminalThumbnail`：新 prop `onCloseTerminal`；`onMouseDown` 只在有 callback、且是中鍵時 `preventDefault`（Windows 不進自動捲動）；`onAuxClick` 中鍵 → `onCloseTerminal(terminal.id)`。
- `ThumbnailBar`：`onCloseTerminal` 往下傳；`WorkspaceView`：`onCloseTerminal={handleCloseTerminal}`。detached 視窗用同一個 `WorkspaceView` / `ThumbnailBar`，行為一致。
- **和 PR #28 不同的一點（修正）**：右鍵選單與「📨 待送」清單是 `createPortal` 到 `document.body`，React 合成事件沿元件樹冒泡，PR 的寫法在選單項目上按中鍵也會關掉分頁。本單以 `isMiddleButtonOnTab`（事件目標要在縮圖 DOM 內）限制；測試「middle-click on an item of the tab context menu (portal) does not close the tab」守住，且把限制拿掉後該測試失敗（突變檢查，已還原）。
- 外部 PR #28 只當參考：讀 diff 後照結構重寫，沒有 cherry-pick / apply，沒有在 PR 上做任何動作。

### 修改檔案

- `src/components/TerminalThumbnail.tsx`
- `src/components/ThumbnailBar.tsx`
- `src/components/WorkspaceView.tsx`
- `src/components/__tests__/thumbnail-middle-click-close.test.tsx`（新增，6 項）
- `docs/agent-guide/worker-tab-recycle.md`（關閉路徑後補「縮圖中鍵 = ✕（T1054）」一條）
- `CLAUDE.md`（「Worker 分頁回收」節關閉路徑那行補「縮圖中鍵同 ✕」，標題不改）

### 驗證

| 項目 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| 新測試 `thumbnail-middle-click-close.test.tsx` | 6 / 6 通過：中鍵關該分頁且不切焦點、中鍵按在縮圖內元素也關、左鍵 / 右鍵不關（右鍵照舊開選單）、沒有 callback 時中鍵 `mousedown` / `auxclick` 都不 `preventDefault`、portal 選單項目上中鍵不關、source guard（`onCloseTerminal={handleCloseTerminal}` 與 `handleCloseTerminal` 的確認條件） |
| `npm run test:unit` | exit 0：Test Files 585 passed / 2 skipped（587）；Tests 10304 passed / 47 skipped（10351） |
| build 後重跑需要 `dist-electron` 的 `asar-runtime-deps` / `no-elkjs-in-dist` | 2 檔 35 項通過（完整跑時 build 還沒做，這兩檔先跳過部分項目） |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |

### 相關通過案例判定

工單沒有〈相關通過案例〉節；依 memory_overrides 列出與改動範圍相關的既有測試，全部在 `test:unit` 中通過、行為不變：

- `src/stores/__tests__/workspace-store.closeTerminalNow.test.ts`：`closeTerminalNow` 與其 source guard 未改 → 通過
- `src/components/__tests__/worker-tab-marker.test.tsx`：右鍵「關閉此 Worker」= ✕、批次關閉 source guard（`onCloseWorker={handleCloseTerminal}`）→ 通過
- `worker-tab-attention` / `worker-tab-resumed` / `worker-tab-title` / `add-menu-tower-first-t0989` / `open-claude-as-tower-menu` 等 `ThumbnailBar` / `TerminalThumbnail` 測試 → 通過（新 prop 是選用，沒傳時中鍵行為與修改前相同）

### 待實機驗收

- Windows：縮圖上按中鍵不進自動捲動（滾動游標不出現），分頁直接關閉（閒置 shell）
- agent 分頁（例 Claude CLI）與 alt buffer 分頁按中鍵 → 跳關閉確認框，取消後分頁保留
- 右鍵選單開著時，在選單項目上按中鍵不關分頁；左鍵切換、右鍵選單、拖曳排序照舊
- detached 視窗的縮圖同樣可中鍵關閉

### Git

- `branch`：`ct/T1054`
- `base_sha`：`4fa978461801c7010fdd5046cae704ee7e45717c`
- `validated_sha`：`4e4076d4512bba19b4193239ebe564c8f3f38b2a`
- `head_sha`：`4e4076d4512bba19b4193239ebe564c8f3f38b2a`
- 產品 commit：`4e4076d4 feat(thumbnail): middle-click a tab to close it, same as ✕ (T1054)`；未 push

### 遭遇問題

- 無阻擋。`vite build` 在 `test:unit` 還在跑時啟動（我的順序疏失）；完整跑全數通過，build 完成後另重跑兩個需要 `dist-electron` 的測試檔確認通過。

### 互動紀錄

- [21:08] 開工，CT_MODE=yolo，沒有提問塔台。
- [21:10] 突變檢查：拿掉 `isMiddleButtonOnTab` 的 DOM 限制 → portal 測試失敗，已還原檔案（以 scratchpad 備份覆寫回去，非 git 指令）。

### 後續建議

- 無。
