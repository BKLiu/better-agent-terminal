---
schema_version: 1
schema_kind: workorder
id: T0989
title: "新分頁「+」選單：「以塔台開啟 Claude」移到第一項並標「推薦」，「終端 ▸」第二；其他項目不再顯示「建議」標籤"
type: feature
status: DONE
repo: better-agent-terminal
priority: P3
sizing: XS
created_at: "2026-11-29T15:25:53+08:00"
started_at: "2026-11-29T15:26:40+08:00"
updated_at: "2026-11-29T15:31:19+08:00"
completed_at: "2026-11-29T15:31:19+08:00"
session_ids:
  - "c766538f-a7aa-40a5-922c-a51f23cb1d97"
target_version: "`0.8.1-pre.7`（與 PLAN-071 P1～P3 同版，發版前與使用者確認）"
depends_on: []
related:
  - "使用者需求（經 CT 塔台轉達）：「以塔台開啟 Claude 放第一位，只有他標 [推薦]」；BAT 對齊：終端第二（D547）"
  - "T0644（「以塔台開啟 Claude」入口，原在 Claude CLI 下方）；T0660（選單字串 i18n，`t0660-english-strings.test.ts`）"
affects_files:
  - _ct-workorders/T0989-add-menu-tower-first-recommended.md
  - src/components/ThumbnailBar.tsx
  - src/components/__tests__/
  - src/locales/
  - src/styles/
  - src/**/*.css
  - docs/agent-guide/claude-session-name.md
  - CLAUDE.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
waiting_user: "U-96"
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 分支：只在 `ct/T0989` 寫檔（base = 派工當下的 `main`）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only _ct-workorders/<本檔>`）。"
  - "🔴 範圍（只限縮圖列「+」新分頁選單，`src/components/ThumbnailBar.tsx`）：① 順序改為：「以塔台開啟 Claude」第一 →「終端 ▸」第二 → 其餘項目維持目前相對順序（Claude Agent、Claude CLI、Codex…、Antigravity CLI 等，選單的兩條分支（registry 清單與 fallback）都要一致）。② 只有「以塔台開啟 Claude」顯示標籤，文字是「推薦」（新 i18n key，en `recommended` / zh-TW `推薦` / zh-CN `推荐`；樣式沿用現有 `.thumbnail-add-menu-suggested` 或新增同等樣式）。③ 其他項目都不再顯示「建議」標籤（含 `def.suggested` 與寫死的 Claude Agent / Claude CLI）。查證：「建議」是固定標籤，不代表偵測到已安裝。④ 「以塔台開啟 Claude」不可用時（沒有 `onAddClaudeCliAsTower`）就不顯示，其他項目照舊。"
  - "🔴 不改：選單項目的功能與點擊行為（T0644 `launchRole: 'tower'`、`/control-tower` 啟動參數 T0944 等）；遠端 profile 新增選單（`src/components/profiles/AddProfileMenu.tsx` 的 `addMenuSuggested`，不在本單範圍，維持原樣）；registry 的 `suggested` 欄位本身（其他地方可能用到，只是這個選單不再顯示；若確認無其他用途也不刪，回報區寫明）。`profiles.addMenuSuggested` key 保留（AddProfileMenu 仍用）。"
  - "🔴 測試：新增 / 更新 ThumbnailBar 測試：第一項是「以塔台開啟 Claude」且帶「推薦」、第二項是「終端」、其他項目沒有「建議」標籤、沒有 `onAddClaudeCliAsTower` 時第一項是「終端」。`t0660-english-strings.test.ts` 對 `profiles.addMenuSuggested` 出現 3 次的斷言因本需求而改變：可以更新該斷言（回報區列出改了哪條斷言與原因），其他既有斷言不改。i18n completeness 測試要涵蓋新 key。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0。實機（隔離實例，🔴 不碰使用者正在用的安裝版 BAT 與它的 userData）：截圖或文字描述選單順序與標籤。"
  - "🔴 不回歸（R-G003）：T0644 以塔台開啟、T0944 `/control-tower` 啟動參數、T0660 選單字串、P1 T0986 的 Antigravity CLI 項目，逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 文件：CLAUDE.md「Claude 分頁的 session 名稱」節「位置在 Claude CLI 下方」改成新位置（一句話，標題不改）；`docs/agent-guide/claude-session-name.md` 對應段落同步。"
  - "🔴 與 T0988（PLAN-071 P2，執行中）可能同動 `src/locales/`：只加自己的 key，不調整其他 key 的位置，降低合併衝突。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0989 — 新分頁選單：塔台第一、只有它標「推薦」

## 背景

使用者在 CT 塔台分頁提出（CT 塔台轉達）：「以塔台開啟 Claude 放第一位，只有他標 [推薦]」。BAT 塔台對齊後使用者決定「終端 ▸」排第二（D547）。

## 範圍

- 縮圖列「+」選單的順序與標籤；i18n、測試、文件。

## 不做

- 遠端 profile 新增選單；選單項目的功能；發版。

## 驗收

- [x] 順序：以塔台開啟 Claude〔推薦〕→ 終端 ▸ → 其餘照舊
- [x] 其他項目不再顯示「建議」
- [x] 沒有塔台入口時第一項是「終端」
- [x] `npm run test:unit` head 第一次全綠；`npx vite build` exit 0；`npm run typecheck` = 0
- [x] 實機紀錄；文件同步；〈相關通過案例〉

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-11-29T15:31:19+08:00
- **session_id**：c766538f-a7aa-40a5-922c-a51f23cb1d97

### 結果摘要

縮圖列「+」選單改為：「以塔台開啟 Claude」〔推薦〕→「終端 ▸」→ 其餘項目維持原本相對順序（registry 清單與沒有 registry 的舊選單兩條分支一致）。只有「以塔台開啟 Claude」（可用時）帶標籤「推薦」，其他項目都不再顯示「建議」（含 `def.suggested` 與寫死的 Claude Agent / Claude CLI）。沒有 `onAddClaudeCliAsTower` 時第一項是「終端」。

- 標籤：新 i18n key `terminal.addMenuRecommended`（en `recommended` / zh-TW `推薦` / zh-CN `推荐`），三個語系都只在 `openClaudeAsTowerHint` 後面插一行，沒調整其他 key 的位置（降低與 T0988 的合併衝突）；樣式沿用 `.thumbnail-add-menu-suggested`，CSS 沒改。
- 停用：registry 清單有 Claude CLI 且列為不可用時，塔台項目照舊以同一個原因停用（現在在第一項）。停用時顯示原因、**不帶**「推薦」標籤（與停用的 agent 項目一樣，不顯示標籤）。Claude CLI 不在 registry 清單時，`unavailableAgents['claude-cli']` 不影響塔台項目（與 T0644 原本的行為相同）。
- registry 的 `suggested` 欄位（`electron/agent-runtime/agent-registry.ts`、`src/types/agent-presets.ts`、`src/types/agent-runtime.ts`、`electron/agent-runtime/types.ts`）**保留沒刪**：查證後 `src/` 裡讀 `def.suggested` 的只有這個選單，現在這個選單不再讀；依工單不刪。`ProfilePanel` / `AddProfileMenu` 是自己的 `suggested` 選項，跟 registry 無關，沒動；`profiles.addMenuSuggested` key 保留。
- 選單項目的點擊行為沒改（`onAddClaudeCliAsTower` / `onAddTerminal` / `onAddAgent` 等呼叫不變）。

### 變更檔案

- `src/components/ThumbnailBar.tsx`：塔台項目移到最前面，接著「終端」；拿掉 `pushTowerAfter` 和三處「建議」標籤；塔台項目加「推薦」標籤
- `src/locales/en.json` / `zh-TW.json` / `zh-CN.json`：`terminal.addMenuRecommended`
- `src/components/__tests__/add-menu-tower-first-t0989.test.tsx`（新增，9 個測試）：registry 與舊選單的順序、只有一個標籤、沒有塔台 callback 時「終端」第一、Claude CLI 不可用時停用且沒有標籤、Claude CLI 不在清單時不受影響、第二項的「終端」照舊可點、zh-TW 顯示「推薦」、三個語系的值
- `src/components/__tests__/open-claude-as-tower-menu.test.tsx`（T0644）：位置斷言因需求改變而更新：「緊接在 Claude CLI 後」→「第一項」（`['Claude Agent','Claude CLI',LABEL,'Codex CLI']` → `[LABEL,'Claude Agent','Claude CLI','Codex CLI']`）、「Claude CLI 不在清單 → 排最後」→「仍是第一項」（`['Codex CLI',LABEL]` → `[LABEL,'Codex CLI']`）、舊選單測試名稱改成「第一項」（斷言內容不變）；點擊、停用、沒有 callback、語系的斷言不變
- `src/components/__tests__/t0660-english-strings.test.ts`：只改「ThumbnailBar 有 3 個 `t('profiles.addMenuSuggested')`」那條斷言，因為本需求把三處標籤都拿掉了。改成：0 個 `profiles.addMenuSuggested`、1 個 `t('terminal.addMenuRecommended')`，另外加 `not.toMatch(/>recommended</)`（同一個「標籤要經 i18n」的守門）。原本的 `not.toMatch(/>suggested</)` 與檔內其他斷言不變
- `CLAUDE.md`「Claude 分頁的 session 名稱」節：「位置在 Claude CLI 下方」改成新位置（一句話，標題沒改）
- `docs/agent-guide/claude-session-name.md`「以塔台開啟 Claude（T0644）」節：入口位置、停用規則，再加一段「順序與標籤（T0989 / D547）」

### 驗證

| 項目 | 結果 |
|---|---|
| worktree `npm ci` | exit 0（749 個套件；`electron-winstaller` install script 被擋是預期，見 CLAUDE.md「npm 12 install scripts」） |
| `npm run test:unit`（head `767866f3` 第一次完整執行） | **全綠**：Test Files 539 passed / 3 skipped（542）；Tests 9728 passed / 47 skipped（9775）；62.04 s |
| `npm run typecheck` | exit 0（= 0） |
| `npx vite build` | exit 0 |
| 實機（隔離實例） | `npx playwright test e2e/t0644-open-claude-as-tower.spec.ts`：1 passed（source build、`--runtime=e2e-t0644-…` 獨立 userData，結束時刪除；Terminal Server 結束後確認已不在）。沒碰使用者正在用的安裝版 BAT 和它的 userData |

實機選單（spec 的截圖 `e2e-results/t0644/add-menu.png`，不進版控；介面語言 zh-TW），由上到下：

1. ▶ 以塔台開啟 Claude〔推薦〕（綠色標籤）
2. ⌘ 終端 ▸
3. ✦ Claude Agent
4. ▶ Claude CLI
5. ⬡ Codex Agent
6. ▶ Codex CLI
7. ◇ Gemini CLI
8. ▲ Antigravity CLI
9. ⬢ GitHub Copilot CLI

只有第 1 項有標籤，其他項目都沒有「建議」。

### 相關通過案例

| 案例 | 判定 | 依據 |
|---|---|---|
| T0644 以塔台開啟 Claude | 通過（只有位置改變，是本需求） | 隔離實例 e2e：塔台分頁 `launchRole: 'tower'`、`--name=<ws> · Tower`、⏻ 重啟與重開後還原仍是 `<ws> · Tower`；一般 Claude CLI 仍是 `<ws> · <短 ID>`。單元測試：點擊呼叫 `onAddClaudeCliAsTower`、不呼叫 `onAddAgent`；Claude CLI 不可用時停用；沒有 callback 時不顯示 |
| T0944 `/control-tower` 啟動參數 | 通過（沒改） | 實作在 `towerLaunchPrompt` / `startClaudeCliPty`，本單沒動；`src/lib/__tests__/tower-launch-prompt.test.ts` 在完整測試中通過 |
| T0660 選單字串 i18n | 通過（改了一條斷言，見〈變更檔案〉） | 新標籤經 `t('terminal.addMenuRecommended')`，不寫死字串；`i18n-completeness.test.ts` 涵蓋新 key，三個語系都有 |
| P1 T0986 Antigravity CLI 項目 | 通過 | 實機選單第 8 項，在 Gemini CLI 之後（相對順序不變）；registry 沒動；單元測試 registry 清單含 `antigravity-cli` 的順序 |
| 遠端 profile 新增選單（AddProfileMenu） | 不受影響 | 沒改檔，仍用 `profiles.addMenuSuggested` |

### Git 證據

- **branch**：`ct/T0989`
- **base_sha**：`524bf7549da16d428fbab2d04cb6800b07332ea6`
- **validated_sha**：`767866f32972d6f44ec6d3da9524a072ef8826ef`
- **head_sha**：`767866f32972d6f44ec6d3da9524a072ef8826ef`（與 validated_sha 相同）
- 產品 commit：`767866f3 feat: T0989 add menu - tower first with recommended tag, terminal second (D547)`
- worktree `git status --porcelain`：空。檔案都是 LF。沒有 push、tag、workflow，也沒用 stash / reset / restore

### 落點檢查

- **結果**：PASS
- C-0：工單 `repo` = `better-agent-terminal`；`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 底下 → PASS
- C-3：`src/components/ThumbnailBar.tsx`、`src/components/__tests__/`、`src/locales/`、`src/styles/` 都存在 → PASS
- C-2：工單沒有 `branch` 欄位，不適用；目前分支 `ct/T0989`
- `CT_HOME` 已設定；`CT_WORKTREE_BRANCH` = `ct/T0989`；`BAT_WORKSPACE_ID` 已設定（只做紀錄）；`BAT_REMOTE_TOKEN` 已設定
- 模式：`CT_MODE=yolo`、`CT_INTERACTIVE=0`

### 遭遇問題

- 第一次跑新測試時 zh-TW 那條失敗：「+」按鈕的 title 已經切成中文，測試卻用英文 title 找按鈕。改成用該語系的 title 後通過（只改測試，產品碼沒動）。

### 互動紀錄

- 沒有問塔台。範圍內的小決定自己定，記在〈結果摘要〉：停用時不帶「推薦」標籤；Claude CLI 不在 registry 時沿用 T0644 的判斷，塔台項目不受影響。

### 後續建議

- registry 的 `suggested` 欄位現在沒有人讀（只剩 `ProfilePanel` 自己的選項）。要不要刪，由塔台另外決定，本單依工單保留。
