---
schema_version: 1
schema_kind: workorder
id: T0990
title: "新分頁「+」選單更正：「終端 ▸」第一、「以塔台開啟 Claude」〔推薦〕第二（T0989 的順序對調）"
type: feature
status: DONE
repo: better-agent-terminal
priority: P3
sizing: XS
created_at: "2026-11-29T15:35:32+08:00"
started_at: "2026-11-29T15:36:07+08:00"
updated_at: "2026-11-29T15:39:15+08:00"
completed_at: "2026-11-29T15:39:15+08:00"
session_ids:
  - "63368ca4-7c65-4480-9b03-79261a7d5029"
target_version: "`0.8.1-pre.7`（與 PLAN-071 P1～P3、T0989 同版）"
depends_on: [T0989]
waiting_user: "U-97"
related:
  - "使用者更正（D550）：「終端仍放第一項：1. 終端 ▸ 2. 以塔台開啟 Claude〔推薦〕」；T0989（`main` `7e8b292c`，D547～D549）"
affects_files:
  - _ct-workorders/T0990-add-menu-terminal-first.md
  - src/components/ThumbnailBar.tsx
  - src/components/__tests__/
  - docs/agent-guide/claude-session-name.md
  - CLAUDE.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 分支：只在 `ct/T0990` 寫檔（base = 派工當下的 `main`，已含 T0989）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only _ct-workorders/<本檔>`）。"
  - "🔴 範圍：只對調 T0989 的前兩項：「終端 ▸」第一、「以塔台開啟 Claude」〔推薦〕第二，其餘維持 T0989 的順序與標籤規則（只有塔台項目標「推薦」、其他不標「建議」、停用時不帶標籤、registry 與舊選單兩條分支一致）。沒有 `onAddClaudeCliAsTower` 時「終端」第一、接著其餘項目。🔴 不改點擊行為、不改 i18n key、不改 AddProfileMenu。"
  - "🔴 測試：更新 T0989 的 `add-menu-tower-first-t0989.test.tsx` 與 T0644 `open-claude-as-tower-menu.test.tsx` 的順序斷言（回報區列出改了哪幾條、原因＝使用者更正）；其他斷言不改。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0。實機：隔離實例跑 `e2e/t0644-open-claude-as-tower.spec.ts`（🔴 不碰使用者正在用的安裝版 BAT 與它的 userData），記錄選單順序。"
  - "🔴 文件：CLAUDE.md「Claude 分頁的 session 名稱」節與 `docs/agent-guide/claude-session-name.md` 的位置描述改成「終端之後的第二項」（一句話，標題不改）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T0990 — 新分頁選單：終端第一、塔台第二

## 背景

T0989 依使用者需求把「以塔台開啟 Claude」〔推薦〕放第一、「終端 ▸」第二。使用者 2026-11-29 更正：終端仍放第一項，塔台第二（D550）。

## 範圍

- 對調前兩項；測試、文件。

## 不做

- 其他順序、標籤規則、點擊行為；發版。

## 驗收

- [ ] 順序：終端 ▸ → 以塔台開啟 Claude〔推薦〕→ 其餘照 T0989
- [ ] 沒有塔台入口時「終端」第一
- [ ] `npm run test:unit` head 第一次全綠；`npx vite build` exit 0；`npm run typecheck` = 0
- [ ] 隔離實例 e2e 與選單順序紀錄；文件同步

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-11-29T15:39:15+08:00
- **session_id**：63368ca4-7c65-4480-9b03-79261a7d5029
- **branch**：`ct/T0990`
- **base_sha**：`fe967f9dedea6fc1cd4036c14d70d463d9a9a93f`
- **validated_sha**：`7c8427d44e544c415235e5b4d8497c4d67c22d2c`
- **head_sha**：`7c8427d44e544c415235e5b4d8497c4d67c22d2c`（與 validated_sha 相同；產品提交只有一個 `7c8427d4`）

### 落點檢查

- **結果**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`src/components/ThumbnailBar.tsx`、`src/components/__tests__/`、`docs/agent-guide/claude-session-name.md`、`CLAUDE.md` 都存在 → PASS
- C-2：工單沒有 `branch` 欄位，略過
- 證據：`CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T0990`、`BAT_WORKSPACE_ID` 已設定（只記證據）、`BAT_REMOTE_TOKEN` 已設定

### 結果摘要

新分頁「+」選單順序改為「終端 ▸」→「以塔台開啟 Claude」〔推薦〕→ 其餘項目（registry 清單與舊選單兩條分支一樣，因為兩條分支共用同一個 `items` 陣列的開頭）。沒有 `onAddClaudeCliAsTower` 時，塔台項目不加入，「終端」仍是第一項。標籤規則（只有塔台項目標「推薦」、停用時顯示原因不帶標籤、其他項目不標「建議」）、點擊行為、i18n key、AddProfileMenu 都沒有改。

### 修改檔案

- `src/components/ThumbnailBar.tsx`：塔台項目的 `items.push` 從「終端」前面移到後面，註解補上 T0990 / D550；`towerItem` 的內容沒有改。
- `src/components/__tests__/add-menu-tower-first-t0989.test.tsx`：只改順序斷言（原因：使用者更正 D550）：
  - registry 選單：`[TOWER, TERMINAL, …]` → `[TERMINAL, TOWER, …]`，推薦標籤改看 `menuItems()[1]`
  - 舊選單：`[TOWER, TERMINAL, …]` → `[TERMINAL, TOWER, …]`，推薦標籤改看 `menuItems()[1]`
  - Claude CLI 不可用：塔台項目從 `[0]` 改為 `[1]`（停用、原因、沒有標籤的斷言不變）
  - registry 沒有 Claude CLI：塔台項目從 `[0]` 改為 `[1]`（不停用、1 個標籤的斷言不變）
  - 終端項目點擊：從 `menuItems()[1]` 改為 `[0]`
  - 檔頭註解、`describe` 與上述各 test 的名稱改成新順序；「沒有塔台入口時終端第一」兩條測試、zh-TW 標籤、三語系測試不變
- `src/components/__tests__/open-claude-as-tower-menu.test.tsx`：只改順序（原因：使用者更正 D550）：
  - 「第一項」測試：`itemOrder` 加入 `TERMINAL`，預期 `[TERMINAL, LABEL, 'Claude Agent', 'Claude CLI', 'Codex CLI']`（原本的清單不含終端，所以舊斷言改程式後也會過，加入終端才驗得到新順序）
  - 「Claude CLI 不在清單」測試：預期 `[TERMINAL, LABEL, 'Codex CLI']`
  - 舊選單測試只改名稱（第一 → 第二，只驗點擊，沒有順序斷言）；檔頭註解改成第二項；其他斷言不變
- `CLAUDE.md`「Claude 分頁的 session 名稱」節：「第一項」改為「終端之後的第二項」，並註明 T0990 / D550（標題不改）
- `docs/agent-guide/claude-session-name.md`：入口改為「終端之後的第二項」、停用時「仍在第二項」、順序改為「終端 ▸」→「以塔台開啟 Claude」→ 其餘，並補「沒有 `onAddClaudeCliAsTower` 時終端第一」

### 驗證

| 項目 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| 兩個選單測試（先單跑） | 2 檔 15 項全過 |
| `npm run test:unit`（head `7c8427d4`，第一次完整執行） | **全綠**：Test Files 539 passed / 3 skipped（542）；Tests 9729 passed / 46 skipped（9775）；62.11 s |
| `npm run typecheck` | exit 0（0 個錯誤） |
| `npx vite build` | exit 0 |
| e2e `e2e/t0644-open-claude-as-tower.spec.ts`（隔離實例 `--runtime=e2e-t0644-<時間戳>`，原始碼建置，沒有碰安裝版 BAT 與它的 userData） | 1 passed（4.5 s）；Terminal Server 結束後不存活、runtime userData 已刪除 |

**實機選單順序**（e2e 截圖 `e2e-results/t0644/add-menu.png`，不進版控；介面語言 zh-TW）：
1. ⌘ 終端 ▸
2. ▶ 以塔台開啟 Claude〔推薦〕
3. Claude Agent
4. Claude CLI
5. Codex Agent
6. Codex CLI
7. Gemini CLI
8. Antigravity CLI
9. GitHub Copilot CLI

只有第 2 項帶「推薦」，其他項目沒有標籤。

### 驗收對照

- [x] 順序：終端 ▸ → 以塔台開啟 Claude〔推薦〕→ 其餘照 T0989
- [x] 沒有塔台入口時「終端」第一（`add-menu-tower-first-t0989.test.tsx` 的兩條測試，registry 與舊選單）
- [x] `npm run test:unit` head 第一次全綠；`npx vite build` exit 0；`npm run typecheck` = 0
- [x] 隔離實例 e2e 與選單順序紀錄；文件同步

### 提交

- 產品（worktree `ct/T0990`）：`7c8427d4` feat: T0990 add menu - terminal first, tower second (D550)
- 工單（主 checkout）：開工 `eb3df158`；收單提交在本回報之後
- 沒有 push、沒有觸發 workflow、沒有建 tag

### 偏差與遭遇問題

- 無。README / CHANGELOG / release-note / site 沒有描述這個選單的順序（已 grep），不需要同步。
- 選單順序測試的 PASS 是在改程式之後才跑的，沒有先在 base 上確認新斷言會失敗；`open-claude-as-tower-menu.test.tsx` 原本的斷言不含終端，所以加入了 `TERMINAL` 讓斷言驗得到新順序。

### 後續建議

- 無。

### 互動紀錄

- 無（yolo，沒有向塔台提問；執行期間沒有讀到塔台補充段落）。
