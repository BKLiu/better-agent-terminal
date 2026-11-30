---
schema_version: 1
schema_kind: workorder
id: T1017
title: "helper 派工的 agy Worker 分頁縮圖也改讀 xterm 畫面（BUG-247 後續：renderer 認得主行程記錄的 agy preset）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-30T08:41:10+08:00"
started_at: "2026-11-30T08:42:39+08:00"
updated_at: "2026-11-30T08:55:20+08:00"
completed_at: "2026-11-30T08:55:20+08:00"
session_ids:
  - "65417555-28ee-45c8-8a3b-4f1c3b26694a"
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

- [x] 回報區〈查證〉（主行程記錄、傳到 renderer 的路徑、store `agentPreset` consumer 判讀）
- [x] helper 派工的 agy 分頁縮圖與畫面最後 8 個非空白列一致、沒有重複狀態列（隔離實例，假 `agy` 重播）
- [x] 非 agy 分頁與 helper Worker 分頁的其他行為不變；unit / build / 兩個 typecheck 全綠；〈相關通過案例〉
- [x] docs 更新；遠端視窗涵蓋或寫進〈已知限制〉

---

## 回報區

### 查證（動程式前，2026-11-30 08:44）

① **主行程有記**：helper agent 模式 `terminal:create-agent-command`（`electron/terminal-command-handlers.ts`）把 `--agent` 經 `unknownAgent` → `buildAgentPromptCommand` 解析成 `resolved.agentId`（agy = `antigravity-cli`），再 `createWithCommand(_ctx, commandOptions, landing, isolation, dispatchShell, resolved.agentId)`：第 6 個參數 `agentPreset` 只來自這裡（與面板派工 `panelDispatchAgentPreset`，T1003），`ptyManager.create({ …, agentPreset })` 記在 `PtyInstance.agentPreset`（`agentKindOfPreset` → `antigravity`，T0988 的 OSC / hooks 判斷讀它）。`deps.invokeHandler` 兩個 host 都不給（程式註解 BUG-155 / T0639），所以本機與 headless 都走直接呼叫，preset 都會記。raw command 模式（`terminal:create-with-command`）不記（BUG-155 / T0639）。→ 不需停下。

② **renderer 為什麼是空的**：`createWithCommand` 在 `created && !_ctx.windowId` 時送 `terminal:created-externally`，payload 只有 `id / cwd / command / agent / agentName / workspaceId / towerTerminalId / workorder / ctWorktree / workspaceResolved / dispatchedByHelper`。`agent` 是 `TerminalCommandOptions.agent`（T0553 只給標題用；型別註解寫明 create-with-command 的呼叫者也能送，所以不可信為 PTY 的 preset）。renderer `App.tsx` `onCreatedExternally` → `workspaceStore.addExternalTerminal(info)` 建 `TerminalInstance` 時不設 `agentPreset`（T0698 Q-1：helper 派工的 Worker 分頁沒有 `agentPreset`；刻意如此，因為 store `agentPreset` 會讓分頁被當成 BAT 自己啟動的 agent 分頁，見 ③）。遠端：headless 共用同一個 `registerTerminalCommandHandlers` / `createWithCommand`，事件經 `deps.emit` → client 端 `translateRemoteEventArgs`（`electron/remote/path-aware-channels.ts`）只改 `cwd`、加 `remote: true`、其餘欄位整個 spread 傳下去 → 新欄位同一條路就到得了 renderer。

③ **store `agentPreset` 的 consumer（判讀：直接設成 `antigravity-cli` 會改變行為，不採用）**：
- ⏻ 重啟 / 還原：`WorkspaceView.tsx`（約 1119–1167）`launchesAgent = !!terminal.agentPreset && …` → 重啟後 `agent.buildLaunchCommand(terminal.agentPreset …)` + `sendLaunchCommand(…withAgyTowerLaunchPrompt…)` 會在 helper Worker 分頁自己啟動 agy；還原（約 525–533）同樣依 preset 決定啟動命令；`restartOrCreatePty` 的 `agentPreset` / `holdInputUntilLaunch`。→ **改變**。
- 存檔：`workspace-store.ts` `save()` 的 `savedTerminals` 寫 `agentPreset`。→ **改變**。
- 標題 / 圖示：`TerminalThumbnail.tsx` / `MainPanel.tsx` / `ThumbnailBar.tsx` / `WorkerPanel.tsx` 的 `isAgent`、`getAgentPreset(...)` 圖示與名稱；`tower-terminal-title.ts` `presetLabel`。→ **改變**。
- App 分組與焦點：`App.tsx` 449–456 / 1033–1041（agent 分頁 vs 一般分頁）、`workspace-store.ts` 894 / 905（工作區的 agent / regular 分頁查找）。→ **改變**。
- 其他：`TerminalPanel.tsx` 929（滾輪回報 T0698 `shouldSendWheelReports`，只認 `codex-cli`，agy 不受影響但仍屬改動面）、`interrupted-agents-store.ts` `hasTabResumePreset`、`InterruptedAgentsDialog`、`agy-plugin-install.ts`、`codex-terminal-state.ts`、inbox / panel tower（`CLAUDE_PANEL_PRESETS`）、`closeTerminalNow`（`isIntegrated` / worktree 清理）、`retired-agent-presets.ts`。
- 結論：工單預設做法成立——主行程在 payload 加唯讀欄位（PTY 記錄的 preset），renderer 存成**不持久化、只供預覽判斷**的欄位，`usesScreenPreview` 改看「store `agentPreset` 或這個欄位」。不需問塔台（直接設 store `agentPreset` 明顯會改 ⏻ / 還原 / 存檔 / 標題，不是「更單純且不改行為」的情況）。

### 完成狀態

- **狀態**：DONE
- **session_id**：65417555-28ee-45c8-8a3b-4f1c3b26694a
- **完成時間**：2026-11-30T08:55:20+08:00

### 結果摘要

helper 派工（`bat-terminal.mjs --agent agy`）的 agy Worker 分頁縮圖改讀該分頁 xterm 畫面，與 BAT 自己開的 agy 分頁（T1013）相同；其他分頁與 helper Worker 分頁的其他行為不變。

- 主行程：`createWithCommand` 送 `terminal:created-externally` 時，只在 PTY 記錄的 preset 是 `antigravity-cli` 時多帶 `ptyAgentPreset`（`createdExternallyPreviewPreset`）；claude / codex / 其他 agent 與 raw command 模式的 payload 逐字不變（既有 `toEqual` 測試未改即通過）。
- renderer：`addExternalTerminal` 把它存成 `TerminalInstance.previewAgentPreset`（🔴 不是 `agentPreset`；`save()` 的欄位清單沒有它 → 不寫進存檔、還原後沒有）。
- 判斷：`TerminalThumbnail` 的 flush 改問 `screenPreviewPresetOf(tab)`（= `agentPreset || previewAgentPreset`），再交 `usesScreenPreview` / `refreshScreenPreview`（兩者未改）；預覽讀法、150 ms flush、T0667 三個上限、非 agy 分頁的 `outputPreview` 不變；沒有新增輪詢 / timer。
- 遠端：headless bat-server 共用 `createWithCommand`，`translateRemoteEventArgs` 只改 `cwd`、其餘欄位整個轉送 → 遠端視窗的 helper agy 分頁一併涵蓋（不改 bat-server 協定）；舊 bat-server 不帶欄位 → 照舊 `outputPreview`。

### 變更檔案（`ct/T1017`，commit `b2a5d5d4`）

- `src/lib/terminal-screen-preview.ts`：`screenPreviewPresetOf`、`createdExternallyPreviewPreset`
- `src/components/TerminalThumbnail.tsx`：flush 改問 `screenPreviewPresetOf`（呼叫形狀不變，T1013 source guard 照舊通過）
- `src/stores/workspace-store.ts`：`addExternalTerminal` 存 `previewAgentPreset`；info 型別加 `ptyAgentPreset`
- `src/types/index.ts`：`TerminalInstance.previewAgentPreset`（註明不存檔、只供預覽）；`src/types/electron.d.ts`、`electron/preload.ts`：事件 info 型別加 `ptyAgentPreset`
- `electron/terminal-command-handlers.ts`：payload 加 `ptyAgentPreset`
- 測試：`src/lib/__tests__/t1017-helper-agy-worker-preview.test.ts`（新）、`electron/__tests__/t1017-created-externally-pty-preset.test.ts`（新）、`src/components/__tests__/terminal-thumbnail-screen-preview.test.tsx`（加 1 個測試，既有測試未改）
- 文件：`docs/agent-guide/thumbnail-preview.md`（規則、helper Worker 段、唯一實作、已知限制、驗證清單）；`CLAUDE.md`「終端縮圖預覽」節改一句規則文字（例外條件加 `previewAgentPreset`，標題不改）

### 驗證

| 項目 | 結果 |
|---|---|
| worktree `npm ci` | exit 0 |
| `npm run test:unit`（完整，第一次） | **563 檔通過 / 3 skipped（566）；10016 測試通過 / 42 skipped（10058）**，exit 0 |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0（exit 0） |
| `npm run typecheck:electron` | 0（exit 0） |
| 相關檔逐一重跑（下表 12 檔） | 12 檔 / 145 測試通過 |
| 隔離實例（helper agent 模式＋假 `agy`） | PASS（見下） |

- `validated_sha` 說明：完整 unit test 在 08:49 對工作目錄啟動，產品 commit `b2a5d5d4` 在執行中做成（內容與受測內容相同，之後沒有改任何產品檔）；build 與兩個 typecheck 也是同一份內容。

**新增測試涵蓋**：helper 派工 agy 分頁走畫面預覽（store → `screenPreviewPresetOf` → `refreshScreenPreview`，以 T1013 實錄重播進真 xterm，預覽 = 畫面、狀態列 1 份）；helper claude / codex 分頁與一般 shell 照舊 `outputPreview`（同一份輸出）；經 `TerminalThumbnail` 150 ms flush 的元件層同樣三種；欄位不寫進存檔、save → load 後沒有；主行程 helper agy 派工帶 `ptyAgentPreset`、claude / codex / gemini 不帶、raw command 模式即使 payload 自帶 `agent` / `agentPreset` / `ptyAgentPreset` 也不帶且 PTY 不記 preset；source guard：`previewAgentPreset` 只出現在 `types/index.ts`、`workspace-store.ts`（`addExternalTerminal` 一處）、`terminal-screen-preview.ts`，`save()` 區段、`WorkspaceView.tsx`、`pty-replay.ts`、`TerminalPanel.tsx`、`terminal-wheel-reports.ts`、`tower-terminal-title.ts`、`external-terminal-title.ts` 都不含它；`ptyAgentPreset` 在 electron 只出現在 `terminal-command-handlers.ts`（一處）與 `preload.ts`。

**隔離實例實測**（2026-11-30 08:51–08:53）：worktree source build＋`launchIsolated('t1017')`（`--runtime=e2e-t1017-<ts>`、隔離 userData 與 Terminal Server、env 去掉 `BAT_*` / `CT_*`；從 Git Bash 以 `env -u ORIGINAL_PATH` 啟動）。PATH 最前面放假 `agy`（node 腳本：`--version` 印 `1.5.20`；否則記下 argv，依原始時間重播 `agy-1.5.20-conpty-redraw.json` 後閒置）。🔴 派工前先在塔台分頁的 shell 以 `where agy` 確認第一個是假 `agy`（是；真的 agy 排第 3），所以沒有啟動真的 agy、沒有耗使用者配額。塔台分頁 `--set-role tower --bat-contract 2` 後 `bat-terminal.mjs --notify-id … --workspace … --agent agy --skill ct-exec --workorder T9917`（exit 0，`agent: antigravity-cli (--agent agy: from --agent)`；分頁標題 `Antigravity CLI · Worker · T9917`；存檔沒有 `agentPreset` / `previewAgentPreset`）。同一實例另以 raw command 模式 `bat-terminal.mjs … agy`（主行程不記 preset）開對照分頁。兩個分頁都不是 active（helper 派工不搶焦點），每 500 ms 取樣 36 次縮圖 `.thumbnail-preview` 與該分頁 xterm 可見畫面最後 8 個非空白列：

| 分頁 | 預覽 = 畫面 | 有不在畫面上的行 | 狀態列份數多於畫面 |
|---|---|---|---|
| helper agy Worker（本單） | **34 / 36**（重播結束後 100%） | 2（播放中，預覽比取樣早一個 flush：`Generating` vs `Generating...`） | **0** |
| raw command 對照（修正前的行為） | 0 / 36 | 18 | 12 |

最後一次取樣 helper agy Worker 的預覽與畫面逐行相同。（附註：實錄以 137×35 的絕對定位重播進較小的 PTY，畫面本身就有兩組狀態列；比對以畫面為準。）收尾：Terminal Server 已結束、runtime userData 已刪、暫存資料夾已刪；使用者的安裝版 BAT 與 userData 未碰。暫時 spec（`e2e/t1017-tmp-…`）跑完已刪、沒有 commit（`e2e/` 不在 `affects_files`）；截圖留在 git 忽略的 `e2e-results/t1017/`。

### 相關通過案例

| 案例（既有測試） | 改動後判定 |
|---|---|
| T1013：`src/lib/__tests__/terminal-screen-preview.test.ts`（實錄、只有 `antigravity-cli`、接線 source guard `refreshScreenPreview(tid, agentPreset, …)`、唯讀） | 未改，通過（`usesScreenPreview` / `refreshScreenPreview` 未改；flush 呼叫形狀未改） |
| T1013：`src/components/__tests__/terminal-thumbnail-screen-preview.test.tsx` 原有測試 | 未改，通過 |
| T0667 / T0714：`thumbnail-preview.test.ts`、`terminal-thumbnail-preview.test.tsx` | 通過（`outputPreview` 未改） |
| T1003 / BUG-242：`electron/__tests__/panel-dispatch-agy-preset.test.ts`、`src/utils/__tests__/control-tower-dispatch-agent-bug242.test.ts`、`control-tower-panel-dispatch-t1007.test.ts` | 通過（面板派工有 `windowId`，不送 created-externally，行為不變） |
| T0639 / BUG-155：`electron/__tests__/helper-dispatch-agent-preset.test.ts`、`terminal-handlers.test.ts`（payload `toEqual`、raw 模式不記 preset） | 未改，通過（非 agy 的 payload 逐字不變） |
| T0698：`src/lib/__tests__/terminal-wheel-reports.test.ts` | 通過（滾輪回報讀 store `agentPreset`，未動） |
| T0553 / T0431：`workspace-store.externalTitle.test.ts`、`workspace-store-remote-external-terminal.test.ts` | 通過（標題、遠端落點不變） |

### 已知限制

- `previewAgentPreset` 只在建立時從事件拿到：BAT 重開後還原的 helper agy 分頁、分離到 detached 視窗後在那個視窗裡的分頁（從存檔載入）沒有 → 照舊 `outputPreview`（主行程重開後同樣不記得這個 PTY 是 agy）。
- 同一個分頁 agy 結束後 ⏻ 重啟（只開 shell）仍讀畫面（與主行程 `pty:restart` 保留 PTY preset 一致），顯示 shell 畫面最後 8 個非空白列。
- 舊版 bat-server 建立的遠端分頁沒有 `ptyAgentPreset` → 照舊 `outputPreview`。遠端視窗本身未實機測（同一條事件路徑、欄位整個轉送，見〈查證〉②）。
- 文件已同步寫進 `docs/agent-guide/thumbnail-preview.md`〈已知限制〉（取代原本「helper 派工的 agy Worker 分頁照舊」那一點）。

### 遭遇問題

- 第一次隔離實例以「預覽沒有重複狀態列」為判準失敗：實錄以 137×35 的絕對游標定位重播進實際 PTY 尺寸，畫面本身就有兩組狀態列；改以「預覽 = 畫面」判定並加 raw 對照組後通過。
- 以 heredoc 包 Python 改 spec 時 `\\n` 被收成換行（R-G005 第 3 點），改用 Edit 修正（只影響暫時 spec，未 commit）。

### 互動紀錄

- [08:42] 開工；CT_MODE=yolo、CT_INTERACTIVE=0；沒有向塔台提問（查證結果符合工單預設做法，直接設 store `agentPreset` 會改行為，不屬於需要問的情況）。
- 塔台補充段落檢查（驗證前、產品 commit 前、填回報前）：沒有新段落。

### 落點檢查

- C-0：PASS（`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`）；C-1：PASS（工單在 `$CT_HOME/_ct-workorders/`）；C-3：PASS（`affects_files` 前 5 個可測項目都存在）；C-2：工單無 `branch` 欄位，不適用。
- `CT_HOME`：主 checkout；`CT_WORKTREE_BRANCH`：`ct/T1017`；`BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`。

### worktree SHA

- `branch`：`ct/T1017`
- `base_sha`：`e05a21cf4c106edec1c10f67061beddf1edc21ec`
- `validated_sha`：`b2a5d5d4178fc90b6991a4b5e6d5d9e6fc853560`（見〈驗證〉說明）
- `head_sha`：`b2a5d5d4178fc90b6991a4b5e6d5d9e6fc853560`
- worktree `git status --porcelain`：空

### 後續建議

- 若要 BAT 重開後還原的 helper agy 分頁也讀畫面，需要把 PTY preset 存起來或讓主行程在重新接回時告知 renderer；牽涉存檔與 Terminal Server 接回流程，建議另開單評估。

