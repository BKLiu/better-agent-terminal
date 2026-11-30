---
schema_version: 1
schema_kind: workorder
id: T1017
title: "helper 派工的 agy Worker 分頁縮圖也改讀 xterm 畫面（BUG-247 後續：renderer 認得主行程記錄的 agy preset）"
type: implementation
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-30T08:41:10+08:00"
updated_at: "2026-11-30T08:41:10+08:00"
session_ids: []
depends_on: []
related:
  - "BUG-247 / T1013 / T1014（agy 分頁縮圖改讀 xterm 畫面，`src/lib/terminal-screen-preview.ts` `usesScreenPreview`）；BUG-242 / T1003（面板派工記 `agentPreset: 'antigravity-cli'`）；BUG-155 / T0639（raw command 模式不記 agent）；T0698 Q-1（helper 派工的 codex Worker 分頁沒有 `agentPreset`）；`docs/agent-guide/thumbnail-preview.md`；D615 / D616"
affects_files:
  - src/lib/terminal-screen-preview.ts
  - src/lib/
  - src/lib/__tests__/
  - src/components/TerminalThumbnail.tsx
  - src/components/__tests__/
  - src/stores/workspace-store.ts
  - src/stores/__tests__/
  - src/App.tsx
  - src/types/index.ts
  - src/__tests__/
  - electron/pty-manager.ts
  - electron/terminal-command-handlers.ts
  - electron/__tests__/
  - docs/agent-guide/thumbnail-preview.md
  - CLAUDE.md
  - _ct-workorders/T1017-helper-agy-worker-thumbnail-preview.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1017` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。"
  - "🔴 先查證再改：寫回報區〈查證〉後才動程式。① helper agent 模式（`terminal:create-agent-command`，`--agent` 解析成 `antigravity-cli`）建立的 PTY，主行程 `PtyInstance.agentPreset` 是否記成 `antigravity-cli`（`createWithCommand` 的 `agentPreset` 參數、`agentKindOfPreset`）；② 這類分頁進 renderer store 的路徑（外部建立分頁事件 / `App.tsx` / `workspace-store.ts`），payload 目前帶了哪些欄位、為什麼 store 的 `agentPreset` 是空的（T0698 Q-1、BUG-155 / T0639 的理由）；③ store `agentPreset` 的所有 consumer（還原、⏻ 重啟、`startClaudeCliPty` / agent 啟動命令、標題、滾輪回報 T0698、存檔、遠端視窗）。若 ① 主行程根本沒記 → 停下問塔台。"
  - "🔴 修法限制：只改縮圖預覽要不要讀 xterm 畫面的判斷。🔴 不得讓 helper Worker 分頁的還原、⏻ 重啟、啟動命令、存檔內容、標題、滾輪回報（T0698 只涵蓋有 `agentPreset` 的 codex 分頁）、hooks / OSC 判斷、權杖角色有任何改變。預設做法：主行程送給 renderer 的資料已含（或加一個唯讀欄位）PTY 的 agent preset，renderer 存成**不持久化、只供預覽判斷**的欄位，`usesScreenPreview` 的唯一判斷改看「store `agentPreset` 或這個欄位」為 `antigravity-cli`。若查證發現直接把 store `agentPreset` 設成 `antigravity-cli` 不會改變上列任何行為而且更單純，先問塔台（附 consumer 逐一判讀），不要自己改。🔴 不從輸出內容猜 agent；預覽讀法、150 ms flush、T0667 三個上限、非 agy 分頁的 `outputPreview` 逐字不變；不新增輪詢 / timer。"
  - "🔴 遠端：遠端視窗（headless bat-server）由 helper 建立的 agy 分頁若同一條資料就到得了 renderer，一併涵蓋；到不了或需要改 bat-server 協定 → 不做，寫進〈已知限制〉。🔴 舊 bat-server 沒有新欄位時照舊 `outputPreview`。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。新增測試：helper 派工的 agy 分頁走畫面預覽、helper 派工的 claude / codex 分頁與一般 shell 照舊 `outputPreview`、欄位不寫進存檔、還原 / ⏻ 路徑不讀這個欄位（source guard 或行為測試）。隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者的安裝版 BAT 與 userData、不用預設 runtime；從 Git Bash 啟動驅動前 `unset ORIGINAL_PATH`）以 helper agent 模式建立 agy 分頁實測一次縮圖：🔴 不耗使用者 agy 配額——在隔離實例 PATH 前面放一個假 `agy`（重播 `src/lib/__tests__/fixtures/agy-1.5.20-conpty-redraw.json` 的輸出），做不到再改用真 agy 且最多 1 則短訊息。"
  - "🔴 不回歸（R-G003）：T1013 / T1003 / T0698 / T0639 的既有測試逐一核對，回報區列〈相關通過案例〉。文件：`docs/agent-guide/thumbnail-preview.md` 更新 agy 規則與〈已知限制〉（拿掉「helper 派工的 agy Worker 分頁照舊」或改寫成實際剩下的限制）；CLAUDE.md「終端縮圖預覽」節只在規則文字改變時改一句（T0595，標題不改；CLAUDE.md 已超過 100k 目標，盡量不加字）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫帳號、email、權杖、家目錄真實路徑。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1017 — helper 派工的 agy Worker 分頁縮圖也改讀 xterm 畫面

## 背景

T1013（BUG-247）讓 agy 分頁的縮圖改讀該分頁 xterm 可見畫面最後 8 個非空白列，判斷是 renderer store 的 `agentPreset === 'antigravity-cli'`。塔台以 helper（`bat-terminal.mjs --skill ct-exec --agent …`）派出的 agy Worker 分頁在 store 沒有 `agentPreset`，縮圖照舊 `outputPreview`，所以仍會出現重複的狀態列與舊 spinner 行（T1013〈已知限制〉、`v0.8.1-pre.9` 更版重點〈已知事項〉）。使用者第一百四十四 session 要求開單（D616）。

## 範圍

- 查證主行程與 renderer 對 helper 派工 agy 分頁的 preset 記錄與傳遞。
- 讓縮圖預覽的判斷也認得這類分頁；測試、隔離實例實測、文件。

## 不做

- 改 helper Worker 分頁的還原 / ⏻ / 啟動命令 / 標題 / 滾輪回報 / 存檔；codex helper Worker 的滾輪回報（T0698 Q-1）；改預覽讀法或上限；agy 長對話捲動（另一個候選）；發版。

## 驗收

- [ ] 回報區〈查證〉（主行程記錄、傳到 renderer 的路徑、store `agentPreset` consumer 判讀）
- [ ] helper 派工的 agy 分頁縮圖與畫面最後 8 個非空白列一致、沒有重複狀態列（隔離實例，假 `agy` 重播）
- [ ] 非 agy 分頁與 helper Worker 分頁的其他行為不變；unit / build / 兩個 typecheck 全綠；〈相關通過案例〉
- [ ] docs 更新；遠端視窗涵蓋或寫進〈已知限制〉

---

## 回報區

