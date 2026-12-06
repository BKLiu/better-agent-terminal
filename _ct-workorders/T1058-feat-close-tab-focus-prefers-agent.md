---
schema_version: 1
schema_kind: workorder
id: T1058
title: "關掉目前焦點的分頁後，焦點優先回同工作區的 Agent 分頁（外部 PR #29 剩下的部分）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-06T21:05:41+08:00"
started_at: "2026-12-06T21:08:06+08:00"
updated_at: "2026-12-06T21:11:53+08:00"
completed_at: "2026-12-06T21:11:53+08:00"
session_ids:
  - "3d3f9717-52bf-4651-9b62-723a946ed901"
depends_on: []
related:
  - "研究 T1052〈PR #29〉第 5 點；D701 / D705（U-135：B）"
  - "外部 PR `gowerlin/better-agent-terminal#29` 的 `removeTerminal` 部分（只當參考）；空工作區畫面、CSS、locales 已由 T0531 / T0532 完成，不做"
  - "CLAUDE.md「Worker 分頁回收」（`closeTerminalNow` 最後走 `removeTerminal`）；`workspace-store.removeTerminal.test.ts`、`workspace-store.focusFallback.test.ts`"
affects_files:
  - src/stores/workspace-store.ts
  - src/stores/__tests__/
  - _ct-workorders/T1058-feat-close-tab-focus-prefers-agent.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1058` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。並行中：T1053、T1054（`WorkspaceView.tsx`）、T1055（`TerminalPanel.tsx`），本單只改 `workspace-store.ts` 與測試。"
  - "🔴 外部 PR #29 只當參考（D701）：只取「Agent 優先」的想法；🔴 不加第二個空狀態、不改 `layout.css`、不加 locale key（T0531 / T0532 已有，照收會重新引入 BUG-135）；`addTerminal` 跨工作區搶焦點那部分不做（T1052：現行沒有觸發路徑）。"
  - "🔴 範圍：`removeTerminal` 只在被關的分頁**正是焦點**時換焦點（條件不變）；候選改成：同工作區的 Agent 分頁（claude / codex / agy，含 CLI 與面板；判斷沿用既有的 agent 判斷，不另寫一份）優先，沒有就照現行規則（同工作區第一個分頁）。不跨工作區。`closeTerminalNow`（含 `--close-worker`、批次關閉）同樣套用，這是使用者選的行為改變（U-135：B），回報區寫明。T0774 焦點閘門、`waitingForUser`、detached adopt 路徑不改。"
  - "🔴 驗證：單元測試新增「shell, shell, agent 關掉焦點 shell → agent」「沒有 agent → 照舊第一個」「被關的不是焦點 → 焦點不動」「Worker 回收（`closeTerminalNow`）也套用」；既有 `workspace-store.*.test.ts` 全過（〈相關通過案例〉，既有斷言不改）；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；`e2e/t0531-*`、`t0532-*` 如可在隔離實例跑就跑，否則寫原因。docs 不需更新（若 `worker-tab-recycle.md` 有寫關閉後焦點規則，補一行）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push。禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit。收單前 worktree `status --porcelain` 為空。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1058 — 關分頁後焦點優先回 Agent 分頁

## 背景

外部 PR #29 的空工作區畫面與焦點修正，BAT 已由 T0531 / T0532 完成；剩下一個 UX 選擇：關掉目前所在的 shell 分頁後，焦點要不要優先跳到同工作區的 Agent 分頁（現在是跳到第一個分頁）。U-135 選了 B（D705）。

## 驗收

- [x] 焦點優先回同工作區 Agent 分頁，沒有就照舊；只在關掉的是焦點分頁時
- [x] 既有測試斷言不改、全過；新測試
- [x] `test:unit`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE
- **session_id**：3d3f9717-52bf-4651-9b62-723a946ed901

### 結果摘要

`removeTerminal`（`src/stores/workspace-store.ts`）在被關的分頁**正是焦點**時換焦點的條件不變；候選改成：同工作區的第一個 Agent 分頁（`agentKindOfPreset(t.agentPreset) !== null`，即 claude / codex / agy 的 CLI 與面板：`claude-cli*`、`claude-code*`、`codex-cli`、`codex-agent*`、`antigravity-cli`），沒有就照舊取同工作區第一個分頁，再沒有就 `null`。不跨工作區。

**行為改變（U-135：B，D705）**：`closeTerminalNow` 最後走 `removeTerminal`，所以 ✕、`--close-worker` 回收、批次關閉都套用：關掉目前焦點的 Worker / shell 分頁後，焦點跳到同工作區的 Agent 分頁（通常是塔台），不再跳到第一個分頁。

- Agent 判斷沿用既有 `agentKindOfPreset`（`src/lib/agent-kind.ts`），沒有另寫一份。
- 不算 Agent：`none`、自訂 CLI、`gemini-cli`、`copilot-cli`（不是 claude / codex / agy，照工單範圍）；helper 派工的 Worker 分頁沒有 `agentPreset`（T0698 Q-1），也不算 Agent（不拿 `previewAgentPreset` 判斷）。
- 多個 Agent 分頁時取分頁順序的第一個。
- 未動：`addTerminal` / `addExternalTerminal` 的焦點、T0774 焦點閘門、`waitingForUser`、detached adopt 路徑（`adoptDetachedWorkspaceTerminals` 有自己的 fallback，未改）、`WorkspaceView.tsx`、`layout.css`、locales。外部 PR #29 只取「Agent 優先」的想法，沒有照收其程式。

### 變更檔案

- `src/stores/workspace-store.ts`：`removeTerminal` 焦點候選（+6 / −1 行）、import `agentKindOfPreset`
- `src/stores/__tests__/workspace-store.closeFocusAgent.test.ts`（新增）：
  - shell, shell, agent 關掉焦點 shell → agent
  - 沒有 agent → 照舊第一個
  - 被關的不是焦點 → 焦點不動
  - 別的工作區的 agent 不取
  - 多個 agent 取分頁順序第一個
  - 8 個 preset 算 Agent（claude-cli / -worktree、claude-code / -worktree、codex-cli、codex-agent / -worktree、antigravity-cli）；`none` / `gemini-cli` / `copilot-cli` 不算
  - `closeTerminalNow` Worker 回收（focused Worker → 塔台 Agent 分頁，不是第一個 shell）；`closeTerminalNow` 關的不是焦點 → 焦點不動
- docs：`docs/agent-guide/worker-tab-recycle.md` 沒有寫關閉後的焦點規則，依工單不更新。

### 驗證

| 關卡 | 結果 |
|---|---|
| worktree `npm ci` | exit 0（749 packages；`electron-winstaller` install script 被擋屬預期） |
| `npx vitest run src/stores/__tests__/workspace-store*` | 17 檔 / 182 項全過 |
| `npm run test:unit` | exit 0：Test Files 585 passed / 2 skipped（587）；Tests 10315 passed / 48 skipped（10363） |
| `npm run typecheck` | 0（exit 0） |
| `npm run typecheck:electron` | 0（exit 0） |
| `npx vite build` | exit 0 |
| e2e `t0531-empty-workspace-view.spec.ts`、`t0532-default-terminal-no-empty-flash.spec.ts`（隔離實例、source build） | 2 passed（18.1 s），Terminal Server 收乾淨、runtime userData 已刪 |

### 相關通過案例判定

工單沒有 `### 相關通過案例` 段；以工單〈驗證〉要求的既有 `workspace-store.*.test.ts` 判定：

- `workspace-store.removeTerminal.test.ts`（BUG-134）：「最後一個分頁 → null」「同工作區另一個分頁」「關的不是焦點 → 不動」—— 三案都沒有 Agent 分頁，結果不變，斷言未改、通過。
- `workspace-store.focusFallback.test.ts`（BUG-135）：adopt / removeWorkspace / archiveWorkspace / addExternalTerminal / reload 路徑沒有改，斷言未改、通過。
- `workspace-store.closeTerminalNow.test.ts`（T0535 / T0814）：只比對呼叫序列，不看焦點，斷言未改、通過。
- e2e t0531 / t0532 通過（空工作區畫面、預設分頁不閃空狀態）。
- 結論：沒有已通過案例的預期結果改變；唯一改變是上述「有 Agent 分頁時」的新行為（U-135：B）。

### Git

- branch：`ct/T1058`
- base_sha：`4fa978461801c7010fdd5046cae704ee7e45717c`
- validated_sha：`379856fb37fb17b2077380fe55900ffb54c799e5`（驗證在 commit 前的工作樹上執行，該工作樹內容即此 commit，驗證後到 commit 之間沒有任何修改）
- head_sha：`379856fb37fb17b2077380fe55900ffb54c799e5`
- 產品 commit：`379856fb` feat(workspace): focus an agent tab of the same workspace after closing the focused tab (T1058)
- 未 push、未 merge；worktree `status --porcelain` 為空

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` → PASS
- C-3：`src/stores/workspace-store.ts`、`src/stores/__tests__/` 存在 → PASS
- C-2：工單沒有 `branch` 欄位；目前分支 `ct/T1058`
- `CT_HOME`：`D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`；`CT_WORKTREE_BRANCH`：`ct/T1058`
- `BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- `CT_MODE`：`yolo`；`CT_INTERACTIVE`：`0`

### 遭遇問題

無。

### 互動紀錄

無（yolo，沒有提問；執行中沒有塔台補充段）。

### 後續建議

- 若日後要讓 helper 派工的 Worker 分頁（沒有 `agentPreset`）也算 Agent，需另開單決定（本單照工單只用 `agentPreset`）。
