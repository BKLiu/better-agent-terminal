---
schema_version: 1
schema_kind: workorder
id: T1052
title: "研究：外部 PR #26～#30（音效通知、連結點擊與底線、中鍵關分頁、空工作區與關分頁焦點、模型防呆）只當參考，逐一比對 BAT 現況，提出要不要做與拆單"
type: research
status: DONE
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-06T20:51:17+08:00"
started_at: "2026-12-06T20:53:19+0800"
updated_at: "2026-12-06T20:59:45+0800"
completed_at: "2026-12-06T20:59:45+0800"
session_ids:
  - "6cb88b6e-41f4-4ea3-a62c-a22ae065262b"
depends_on: []
related:
  - "外部 PR `gowerlin/better-agent-terminal` #26 `feat/worker-and-tower-alerts`（22 檔 +1396）、#27 `feat/terminal-links-rescue-and-underline`（12 檔 +979）、#28 `feat/thumbnail-middle-click-close`（4 檔 +111）、#29 `fix/empty-workspace-and-tab-focus`（8 檔 +262）、#30 `fix/provider-default-model-and-codex-flag`（7 檔 +132）；使用者裁示「參考作法，而不是直接合併」（D701）"
  - "候選文件：使用者本機 `D:/Downloads/2026-12-06-upstream-merge-candidates.md`（#2～#6 的原始描述）"
  - "CLAUDE.md 相關小節：「終端連結：`file:///` 範圍與 OSC 8」（含 T1030 / BUG-255 `terminal-tracking-links.ts`）、「Worker 分頁回收」（`closeTerminalNow`、`workspace-store.closeTerminalNow.test.ts` source guard）、「工作區層級 Agent / 啟動參數」、「Claude Agent SDK / CLI」（模型清單）、「Worker 問塔台」（`terminal:notify` 不寫 PTY）、「Dialog 不因點擊外部關閉」、「新 PTY 的初始尺寸」（`doResize`）"
affects_files:
  - _ct-workorders/T1052-research-pr26-30-reference-review.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀研究：只能寫本工單檔（`git commit --only _ct-workorders/T1052-research-pr26-30-reference-review.md`）。不改產品程式、不改 `_ct-workorders/_*` 檔。不切分支、不 checkout PR、不 merge / cherry-pick、不 push。"
  - "🔴 讀 PR 只用唯讀指令：`gh pr view <n> -R gowerlin/better-agent-terminal`、`gh pr diff <n> -R gowerlin/better-agent-terminal`（輸出寫到 session scratchpad 再讀）；`gh` 一律帶 `-R gowerlin/better-agent-terminal`。🔴 不在 PR 留言、不 review、不改 label、不關閉 PR（對外動作由使用者決定）。"
  - "🔴 不執行 PR 的程式碼（不 build、不跑它的測試）：只讀 diff。可以在 `main` 上跑既有測試或寫拋棄式重現腳本（放 scratchpad）確認 BAT 現在是否已有該問題。"
  - "🔴 隱私（公開 repo，D176）：回報區稱「外部作者」，不寫 GitHub 帳號；不貼權杖、env 值、家目錄（寫 `<使用者資料夾>`）。引用 PR 程式碼只引必要的幾行。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1052 — 研究：外部 PR #26～#30 只當參考

## 研究目標

外部作者把候選 #2～#6 各開成一個 PR（#26～#30）。使用者裁示：**參考 PR 的作法，不直接合併**（D701），要不要做由使用者逐一決定。本單逐一讀 diff，判斷 BAT 現在有沒有這個問題 / 需求、PR 的作法對不對、和 BAT 既有規則有沒有衝突，寫出每個 PR 的推薦與實作單草案。

每個 PR 都回答：

1. **它解決什麼**：BAT `main` 現在是否真的有這個問題（能重現就寫重現步驟或程式碼位置；已被 BAT 其他工單修掉的要指出是哪一張）。
2. **PR 的作法**摘要（改了哪些檔 / 函式、新增設定、新增 IPC）。
3. **和 BAT 不變式的衝突或風險**，逐條對 CLAUDE.md 小節。重點：
   - **#26 音效 / 系統通知**：新增 IPC 是否只在本機、不進 `HELPER_CHANNEL_ROLES`；`read-sound` 讀本機檔的白名單是否足夠（路徑走訪、大小）；`terminal:notified` 加欄位是否影響「`terminal:notify` 不得寫 PTY」與 T0716 守門；通知文字與日誌不含內容；遠端 / detached 視窗行為；預設關閉時是否零行為變化。
   - **#27 連結點擊補救＋OSC 8 底線設定**：和 T1030 / BUG-255（`src/lib/terminal-tracking-links.ts`，追蹤中 Shift＋點擊）、T0713（`terminal-file-links.ts`，`createLinkActivationGate`）是否重疊或重複開啟；讀 xterm 內部 `ExtendedAttrs` 的風險（升 xterm 時的守門）；「點擊即開、不加確認」與 OSC 8 只開 `http` / `https` / `file` 的規則是否維持。
   - **#28 縮圖中鍵關分頁**：是否走既有 `handleCloseTerminal` 的確認（agent / alt buffer / 待處理），和「Worker 分頁回收」的關閉路徑、批次關閉、`closeTerminalNow` source guard 的關係；Windows 中鍵自動捲動。
   - **#29 空工作區畫面＋關分頁後焦點**：改 `workspace-store.ts` 的焦點規則是否影響 `closeTerminalNow`、detached 視窗、T0774 焦點閘門、等待提示（`waitingForUser`）；e2e 是否放在 BAT 的位置規則內（新測試不放 `tests/`）。
   - **#30 跨供應商 `defaultModel` 防呆＋Codex `--model`**：拿掉 `DEFAULT_CODEX_MODEL` 對 Codex 面板的影響；`buildLaunchCommand` 加 `--model` 是否影響 `bat-mcp-launch.test.ts` source guard、helper 派工、agy 分支、`normalizeAgentAlias`；模型 id 比對規則和 `BAT_BUILTIN_MODELS` / `model-pricing.ts` 的關係。
4. **可直接參考 / 要改寫 / 不採用**的部分。
5. **推薦**：做 / 部分做 / 不做（附理由），以及實作單草案（範圍、`affects_files`、驗收含 `npm run typecheck` = 0、`npm run typecheck:electron` = 0、相關單元測試、要不要實機驗收、是否 worktree 隔離、CLAUDE.md / docs 要補什麼）。
6. **PR 之間與和 T1051（PR #25）的檔案重疊**：例如 `SettingsPanel.tsx`、`settings-store.ts`、`src/types/index.ts`、三語 locales、`TerminalThumbnail.tsx`、`WorkspaceView.tsx`、`electron/main.ts`、`preload.ts`；建議的實作順序與能否並行。

最後給一張總表：PR、問題是否存在、推薦、實作單數、預估大小、風險。

## 調查範圍

- PR #26～#30 的描述與 diff（唯讀）、候選文件、BAT 原始碼與 docs（只讀）、`main` 上的既有測試。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE（研究完成；五個 PR 都有結論、推薦與實作單草案）
- **完成時間**：2026-12-06T20:59:45+0800
- **session_id**：6cb88b6e-41f4-4ea3-a62c-a22ae065262b

### 落點檢查

- **結果**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 下 → PASS
- C-3：`affects_files` 只有本工單（`_ct-workorders/` 排除）→ 不適用
- C-2：工單沒有 `branch` 欄位 → 不適用
- `CT_HOME` 未設定（不是 worktree）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 調查方法與證據來源

- PR 描述與 diff：`gh pr view` / `gh pr diff <n> -R gowerlin/better-agent-terminal`（輸出放 session scratchpad）。五個 PR 的 base 都是 `origin/main` `35d10f2e`（2026-12-03），head 各領先 1 個 commit（`gh api …/compare` 唯讀查證）。本機 `main` 比 `35d10f2e` 多 8 個 commit，但五個 PR 碰到的產品檔在這 8 個 commit 內沒有變動（`WorkspaceView.tsx` blob 兩邊同為 `69875e38d`）。
- #30 的 source guard 衝突：用 `gh api` 取 PR head 的 `WorkspaceView.tsx` 原文到 scratchpad，以拋棄式腳本套用 `electron/__tests__/bat-mcp-launch.test.ts` 的三個 regex（只讀檔，不執行 PR 程式）。
- 在 `main` 跑既有測試作為基準：`bat-mcp-launch.test.ts`、`workspace-store.removeTerminal.test.ts`、`workspace-store.focusFallback.test.ts`、`terminal-tracking-links.test.ts`、`terminal-handlers.test.ts` → 5 檔 / 95 tests passed。
- 沒有 build、沒有跑 PR 的測試、沒有 checkout PR、沒有在 PR 上做任何對外動作。

---

### PR #28 — 縮圖中鍵關分頁（4 檔 +111）

1. **它解決什麼**：需求，不是缺陷。BAT `main` 的縮圖（`TerminalThumbnail.tsx`）只有左鍵切換、右鍵選單，沒有中鍵處理（`src/` 內只有 `CodexAgentPanel.tsx:434` 用到 `button === 1`，與縮圖無關）。瀏覽器分頁慣例，屬小幅 UX 改善。
2. **作法**：`TerminalThumbnail` 加 `onMouseDown`（中鍵 `preventDefault`，避免 Windows 自動捲動）與 `onAuxClick`（中鍵放開時 `onCloseTerminal(id)`）；`ThumbnailBar` 傳遞；`WorkspaceView` 接 `onCloseTerminal={handleCloseTerminal}`；新增 `src/components/__tests__/thumbnail-middle-click-close.test.tsx`（4 tests，含 source guard）。
3. **和不變式的對照**：
   - 「Worker 分頁回收」：走既有 `handleCloseTerminal`（`WorkspaceView.tsx:1059`）→ agent / alt buffer / `hasPendingAction` 跳確認，否則 `workspaceStore.closeTerminalNow(id)`，和 ✕、右鍵「關閉 Worker」（`onCloseWorker={handleCloseTerminal}`）同一條路。不碰 `closeTerminalNow`，`workspace-store.closeTerminalNow.test.ts` 的 source guard 不受影響；批次關閉（T0538）不受影響。
   - 中鍵 `preventDefault` 只在有 `onCloseTerminal` 時，左鍵 / 右鍵 / 拖曳不變；終端內容區沒動。
   - 小風險：閒置 shell 分頁（無 agent、無 alt buffer）中鍵一按即關、不確認——與 ✕ 相同，屬既有規則，不是新增風險。
   - detached 視窗也用 `WorkspaceView`，行為一致。
4. **可直接參考**：幾乎全部（程式小、路徑正確、測試合理）。
5. **推薦：做**。實作單草案：
   - 範圍：縮圖中鍵 = ✕；只接 `handleCloseTerminal`。
   - `affects_files`：`src/components/TerminalThumbnail.tsx`、`src/components/ThumbnailBar.tsx`、`src/components/WorkspaceView.tsx`、`src/components/__tests__/thumbnail-middle-click-close.test.tsx`、`docs/agent-guide/worker-tab-recycle.md`（關閉路徑多一個入口）。
   - 驗收：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、新測試＋`workspace-store.closeTerminalNow.test.ts` 通過、`npx vite build`；實機：Windows 中鍵不進自動捲動、agent 分頁中鍵跳確認。
   - 不需 worktree 隔離（S）；CLAUDE.md「Worker 分頁回收」節的「關閉路徑」一行補「縮圖中鍵同 ✕」。

---

### PR #29 — 空工作區畫面＋關分頁後焦點（8 檔 +262）

1. **它解決什麼**：大部分**已被 BAT 修掉**：
   - 空工作區畫面：T0531 / BUG-134（`d41280ae`）已有 `.terminals-empty-state`（`WorkspaceView.tsx:1284`）與「新增終端」按鈕；T0532 / BUG-135（`8b5251a8`）加了 `awaitingDefaultTerminals` 時的 `terminals-pending-state`，避免空狀態閃一下。
   - 隱藏工作區透出：T0531 已有 `.workspace-container.hidden .workspace-tab-panel.active { visibility: hidden }`（`layout.css:491`）。
   - 關分頁焦點留在同工作區：T0531 已改 `removeTerminal`（`workspace-store.ts:640`）；T0532 再補 adopt-detached / removeWorkspace / archiveWorkspace / addExternalTerminal / reload 的焦點；`setActiveWorkspace` 清空焦點（`workspace-store.ts:324`）。
   - 剩下的新行為只有兩項：① `removeTerminal` 優先選同工作區的 **Agent 分頁**（現行選同工作區第一個分頁）；② `addTerminal` 在「目前焦點在別的工作區」時也搶焦點，以及 `WorkspaceView` 預設焦點 effect 以 `focusedTerminal`（本工作區）判斷。②的情境在現行程式中找不到觸發路徑（切工作區即清焦點、外部建立的分頁不跨工作區搶焦點），PR 的單元測試是以 `setFocusedTerminal` 人工造出跨工作區焦點。
2. **作法**：`WorkspaceView` 在 `terminals-container` 內**再加一個**空狀態（沒有 `awaitingDefaultTerminals` 判斷）；`layout.css` 把 `.workspace-tab-panel.active` 改 `visibility: inherit`；三語 locales 新增 `terminal.emptyWorkspace` / `terminal.addTerminal`；`workspace-store.ts` 改 `addTerminal` / `removeTerminal`；新增單元測試與 `e2e/terminal-focus-after-close.spec.ts`。
3. **和不變式的衝突或風險**：
   - 🔴 **重複空狀態**：PR 的空狀態與 T0531 的並存，同時出現兩個；而且 PR 的沒有 `!awaitingDefaultTerminals` 條件，建立預設終端期間會閃出空狀態 → **重新引入 BUG-135**（T0532 的 e2e `t0532-default-terminal-no-empty-flash.spec.ts` 守的就是這個）。
   - 🔴 **locale 重複 key**：`terminal.emptyWorkspace` / `terminal.addTerminal` 在三語檔已存在（`zh-TW.json:486-487`），PR 在同一個 `terminal` 物件再加一次 → 同物件重複 key（JSON.parse 取後者，PR 的文字被覆蓋，但檔案品質下降）。
   - CSS `visibility: inherit` 與 T0531 的規則重疊，功能上多餘。
   - `removeTerminal` 的 Agent 優先：既有 `workspace-store.removeTerminal.test.ts`「falls back to another terminal of the same workspace」只有 shell，PR 不會讓它失敗；但屬行為改變（關 shell 後跳到 Agent 而非下一個 shell），需要使用者決定要不要。
   - 「Worker 分頁回收」：`closeTerminalNow` 最後走 `removeTerminal`，所以 Agent 優先也套用到 `--close-worker`。只在被關的分頁**正是焦點**時才換焦點（條件與現行相同）；換到的是同工作區第一個 agent 分頁（常是塔台），而不是下一個分頁——屬行為改變，要列進該單的驗收。T0774 焦點閘門（`createFocusRegainGate`）與 `waitingForUser` 只讀 attention，不受影響；detached 視窗走 T0532 的 adopt 路徑，PR 未改。
   - e2e 放在 `e2e/`（Playwright），符合位置規則（D177 只禁新單元測試放 `tests/`）；但 e2e 以 `t0531-` 為 logger 名稱，會和 BAT 既有 `t0531-empty-workspace-view.spec.ts` 混淆。
4. **可參考**：`removeTerminal` 的 Agent 優先邏輯（若使用者要）；其餘（空狀態、CSS、locales）**不採用**（已存在）。
5. **推薦：不做**（主體已由 T0531 / T0532 完成）。若使用者想要「關 shell 後焦點優先回 Agent」，另開 **S** 單：只改 `removeTerminal` 的候選順序＋單元測試（沿用 `workspace-store.removeTerminal.test.ts`，加「shell, shell, agent 關掉焦點 shell → agent」案例），驗收 `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`workspace-store.*.test.ts` 全過、`t0531` / `t0532` e2e 照舊通過；不需 worktree；docs 無需更新（CLAUDE.md 無此節）。

---

### PR #30 — 跨供應商 `defaultModel` 防呆＋Codex `--model`（7 檔 +132）

1. **它解決什麼**：前提**大多不成立**：
   - 「Claude 的預設模型送到 Codex」：Codex 面板的 codex session 現在不讀全域 `defaultModel`，固定 `t?.model || 'gpt-5.5'`（`CodexAgentPanel.tsx:189`），還原時 `savedModel || ''`（`:1122`）→ 主行程再補 `DEFAULT_CODEX_MODEL`。**沒有洩漏**。
   - 反向（Codex id 進 Claude 面板）只在使用者把 OpenAI 模型 id 填進 Settings「預設模型」時發生；該欄位文案是 Claude 專用（placeholder `claude-sonnet-…`、hint「新 Agent 對話使用的模型 ID」）。屬使用者輸入錯誤，影響小。
   - Codex CLI 分頁指定模型：BAT 已有工作區 / 全域「Agent 啟動參數」（PLAN-040，`getEffectiveAgentArgs`），使用者可直接填 `--model gpt-…`。
2. **作法**：`src/types/agent-runtime.ts` 新增 `normalizeCodexModelId` / `normalizeClaudeModelId`（allow-list regex＋小寫化）；Claude / Codex 面板以它們過濾 `defaultModel`；刪 `DEFAULT_CODEX_MODEL`，Codex 沒指定模型時用 Codex 自己的 config 預設；`agent-registry.ts` `buildLaunchCommand` 在 `codex-cli` 有 `options.model` 時加 `--model`；`WorkspaceView.tsx` 把 4 處 `buildLaunchCommand(…).then(withBatMcpLaunchArgs)` 改成新 helper `buildAgentLaunchCommand`，raw command fallback 以 `appendCodexDefaultModel` 補 `--model`。
3. **和不變式的衝突或風險**：
   - 🔴 **source guard 會失敗**：`electron/__tests__/bat-mcp-launch.test.ts`「every renderer launch … goes through withBatMcpLaunchArgs」要求 `WorkspaceView.tsx` 有 5 個 `buildLaunchCommand(`、4 個包好的呼叫。實測 PR 版本：launches **2**、wrapped **0**、codexResume 1（`main`：5 / 4 / 1）。PR 的驗證只跑了指定的 4 個測試檔，沒跑全部 `test:unit`，所以沒發現。CLAUDE.md「BAT MCP shim」節明定「新增 claude / codex 啟動路徑時一律經這兩者之一（source guard 數 `buildLaunchCommand(` 次數）」。
   - 🔴 `normalizeClaudeModelId` 是 allow-list：`sonnet[1m]` / `opus[1m]`（CLI 有效別名）、Bedrock（`us.anthropic.claude-…`）、Vertex（`claude-…@…`）等合法 id 會被**靜默丟掉**，使用者的預設模型失效 → 回歸。若要防呆，應改成「看起來是 OpenAI 模型才擋」（deny-list），而不是只放行已知 Claude 樣式；且不應小寫化使用者的 id。
   - 刪 `DEFAULT_CODEX_MODEL`：Codex 面板預設模型從 `gpt-5.5`（T0366 / T0370 為 ChatGPT 帳號挑的）變成 Codex config 預設，對既有使用者是可見的行為改變（模型、effort 選項 `codexEffortForModel`），需要使用者決策，不屬防呆。
   - `--model` 從 Claude 用途的全域 `defaultModel` 推導給 `codex-cli`：語意混用；沒檢查自訂參數已含 `--model` / `-m`（會重複）；只涵蓋 renderer 新開 / ⏻ 路徑，codex resume（`resumeCodexCliTab`）、helper 派工（`createAgentPromptCommandBuilder`）不加 → 同一工作區的 codex 分頁模型不一致。`agy` 分支、`normalizeAgentAlias` 不受影響。
   - 模型 id 規則和 `BAT_BUILTIN_MODELS`（`electron/claude-agent-manager.ts:33`）/ `model-pricing.ts`（`includes` 比對）沒有連動，新增一套第三份規則。
4. **可參考**：「Codex 面板不要沿用 Claude 預設模型」的想法已是現況；`--model` 的 regex 白名單（`/^[a-z0-9][a-z0-9._-]*$/i`）可當安全參考。**不採用**：allow-list 正規化、刪 `DEFAULT_CODEX_MODEL`、`buildAgentLaunchCommand` 重構、`appendCodexDefaultModel`。
5. **推薦：不做**。若使用者希望 Codex 有獨立的預設模型設定，另開設計單（新增 Settings「Codex 預設模型」欄位、面板與 `codex-cli` 啟動 / resume / helper 派工一致套用、自訂參數已含 `--model`/`-m` 時不加、啟動路徑維持經 `withBatMcpLaunchArgs` 且 source guard 計數同步更新），先由使用者決定要不要、以及 Codex 預設是否改為「沿用 Codex config」。估 M。

---

### PR #27 — 連結點擊補救＋OSC 8 底線樣式設定（12 檔 +979）

1. **它解決什麼**：
   - **點擊補救**：問題**存在**。T1030 查證（`docs/agent-guide/terminal-links.md`〈滑鼠追蹤中 Shift＋點擊開連結〉的重現表）已確認根本原因是「重畫讓 xterm Linkifier 丟掉連結」，且最後一列「沒有追蹤、每 120 ms 重畫 → 一般點擊不開」；T1030 依 U-121：B **只處理追蹤中＋Shift**。PR 處理的是另一半：一般左鍵點擊時連結列在按下與放開之間被重畫（Claude Code 的 hover 底線），xterm 因連結物件換了而不開。本研究未實機重現 PR 描述的 Claude Code 情境（需真 claude＋PTY holder 延遲）；PR 附的 e2e `e2e/local-osc8-click-redraw.spec.ts` 是重現腳本。
   - **底線樣式**：需求。xterm 5.5 對 OSC 8 連結一律畫文字色虛線（Claude Code `FORCE_HYPERLINK=1` 時大量出現），沒有選項。
2. **作法**：
   - `src/lib/terminal-link-click.ts`：以三種連結的公開 `hover` / `leave` 回呼追蹤滑鼠所在連結；capture 階段記按下時的連結，冒泡階段的 mouseup 若 xterm 沒有 activate、且滑鼠仍在**同目標**的連結上 → 呼叫該連結的 open 一次。包裝 `linkHandler`（`rescueLinkHandler`）、`file:///` provider（`rescueLink`）、`WebLinksAddon`（`rescueWebLinks`）。
   - `src/lib/terminal-link-underline.ts`：改寫 xterm 內部 `ExtendedAttrs` 原型的 `underlineStyle` / `underlineColor` / `ext` getter（經 `_core._inputHandler._curAttrData.extended` 取原型），讓「有 `urlId`、程式沒自己加底線」的格子用設定的樣式與混色。Settings → 外觀新增「連結底線」（`dotted` / `dashed` / `solid` / `none` / `default`，強度 10–100%），**預設 `dotted` 35%**。
3. **和不變式的對照**：
   - 與 T1030 / T0713 重複開啟：所有補救路徑最後都經原本的 `activate`，裡面都有 `claimLinkActivation`（`createLinkActivationGate`，同一事件只開一次）；T1030 的 `attachTrackingLinkClicks` 呼叫的 provider 連結也被 `rescueLink` 包過，會先標記 `activated()`。⇒ 同一次 mouseup 不會開兩次。PR 正確沿用 T1030 的閘門。
   - 「點擊即開、不加確認」「OSC 8 只開 http / https / file」：補救走原 handler，scheme 檢查（`isAllowedOsc8Uri`）不變；日誌只記 scheme 與長度，符合 T0713 規則。
   - 🔴 觸發條件比 T1030 寬：補救只比「同目標」，沒有 T1030 的「同一格」「`detail ≤ 1`（雙擊第二下不算）」「沒有拖曳選取」條件 → 在長網址內拖曳選取、或雙擊選字，放開時仍在同一連結上就會開啟。建議改寫時對齊 T1030 的條件。
   - 🔴 底線**預設不是零變化**：預設 `dotted 35%` 會改變所有使用者的 OSC 8 外觀；且是改 xterm **共用類別原型**（同一 renderer 內所有 xterm 都受影響）。CLAUDE.md 對讀 xterm 內部的功能都要求「升 xterm 必跑真 xterm 測試」（T0698 / T1026 / T1030 前例），PR 有附 `terminal-link-underline.test.ts`（真 xterm），找不到內部結構時跳過並記一行 log，作法與 BAT 既有慣例一致。
   - 不改 xterm 版本、不加依賴、不碰 PTY 輸出 / `onData`、不攔事件（mouseup 監聽只觀察）→ 符合 T0568 / T0672 / T0698 的不變式。
   - 新設定值 `terminalLinkUnderline` 只在 renderer；設定變更時 `terminal.refresh(0, rows-1)`，不經 `doResize` 以外的 fit 路徑（T0741 不受影響）。
   - 程式中有作者 fork 專用的 `LocalTuning` 字樣，改寫時移除。
4. **可直接參考**：補救的追蹤模型（hover / leave＋按下時目標比對）與包裝三種連結的位置；底線的 getter 改寫手法與真 xterm 測試。**要改寫**：補救條件對齊 T1030（同格、`detail ≤ 1`、無選取）；底線預設改 `default`（xterm 原樣，零變化），由使用者決定是否要改預設。
5. **推薦：部分做（拆兩張）**：
   - **單 A — 一般點擊的重畫補救**（M）：`affects_files`：`src/lib/terminal-link-click.ts`（新）、`src/components/TerminalPanel.tsx`、`src/lib/__tests__/terminal-link-click.test.ts`（真 xterm＋假重畫）、`docs/agent-guide/terminal-links.md`、CLAUDE.md「終端連結」節加一行。驗收：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、`terminal-link-click` / `terminal-file-links` / `terminal-tracking-links` 測試全過；實機（Windows＋PTY holder，Claude Code 連結一般點擊、拖曳選取不誤開、雙擊不誤開、追蹤中 Shift＋點擊仍只開一次）。不必 worktree。
   - **單 B — OSC 8 底線樣式設定**（M）：`affects_files`：`src/lib/terminal-link-underline.ts`（新）、`TerminalPanel.tsx`、`SettingsPanel.tsx`、`settings-store.ts`、`src/types/index.ts`、三語 locales、真 xterm 測試、`docs/agent-guide/terminal-links.md`、CLAUDE.md 同節（🔴 讀 xterm 內部、升 xterm 必跑）。預設值由使用者決定（建議 `default`）。驗收同上＋實機看 canvas renderer 下三種樣式、hover 底線與 tooltip 不變。
   - A、B 都改 `TerminalPanel.tsx`，建議 A → B 依序，或同一張單。

---

### PR #26 — Worker / 塔台事件音效與系統通知（22 檔 +1396）

1. **它解決什麼**：新功能需求，不是缺陷。BAT 現有：Claude 面板的「Agent 完成時系統通知 / 音效 / 只在背景」（`notifyOnComplete` 預設開，`SettingsPanel.tsx:748`）、Worker 縮圖 ⚠️ / `?` / `✓` / `↻`（T0609 / T0694）、工作區等待提示（T0735）。**沒有**：Worker 提問 / 回報、塔台回合結束的音效或系統通知。在多分頁 / 離開 BAT 時會漏看，需求合理。
2. **作法**：
   - 純邏輯 `src/lib/worker-alerts.ts`（`WorkerAlertTracker`）：question（attention `tower` / `pendingQuestions` / hook reason，不含 `permission`）、complete（ask：Worker 回報；yolo：回報後塔台下一個回合 `busy` true→false）、towerReply（塔台回合結束，與 yolo 驗證回合去重）；同類 2 s 內合併；yolo arm 30 分鐘逾時。順序以 renderer 收到事件為準（同 T0694）。
   - `src/lib/alert-sound.ts`：WebAudio 合成兩種內建音、自訂音檔經主行程讀取後以 Blob URL 播放；BAT 在前景且未勾「前景也提示」則不動作。
   - 主行程：4 個本機 `ipcMain.handle`（`worker-alert:select-sound` / `read-sound` / `notify` / `has-focused-window`），`electron/worker-alert-sound.ts` 白名單；`terminal:notify` handler 新增 `notifyTowerYolo`，在 `terminal:notified` 加 `towerYolo`。
   - App.tsx 每視窗一個 tracker，只有持有該分頁的視窗提示（`ownsTerminalForCloseRequest`，與 `--close-worker` 同規則）。Settings → 通知新增 `WorkerAlertsSection`；全部預設關。
3. **和不變式的對照**：
   - IPC 只在本機：四個 handler 都是 `ipcMain.handle`（不經 `registerHandler`，不在 `PROXIED_CHANNELS`），也沒進 `HELPER_CHANNEL_ROLES` ✅。遠端視窗的音效 / 通知在本機，事件來自 proxied `terminal:notified` / `attention-changed` ✅。
   - `read-sound` 白名單：只讀「settings.json 裡的 `customSoundPath`」或「本次 / 曾經由選檔對話框選過的路徑」（`<userData>/worker-alert-sounds.json`，最多 20 筆），絕對路徑＋`path.resolve` 後全等比對（無路徑走訪問題）、副檔名 wav/mp3/ogg/m4a、`stat.isFile()`、≤ 5 MB（stat 與讀後各檢一次）✅。殘餘：不檢 symlink；renderer 能寫 settings.json 就能指定任意同副檔名檔案——renderer 本來就有 `fs:*` 讀檔能力，不構成新的提權，可接受。
   - 🔴 `terminal:notify` 不得寫 PTY：PR 沒寫 PTY，但為了算 `towerYolo` 讓 handler 呼叫 `getPtyManager().getTerminalInfo`，並**改寫 T0716 守門測試**（`getPtyManager` 呼叫次數由 0 改 2、允許讀 `getTerminalInfo`）。守門的實質（不寫 PTY、只發 `terminal:notified`）仍在，但改 🔴 守門測試需要塔台決策。替代作法：renderer 從 `terminal:role-changed` 的 `mode`（塔台 `--set-role --mode` 宣告）自行判斷 yolo，就不必動 notify handler 與 T0716 測試。
   - `terminal:notified` 加欄位：只在 true 時帶 `towerYolo`，舊 renderer 忽略、`PATH_FREE_EVENTS` 說明同步更新 ✅；不影響 CT 批次提問（`--ask --no-pty-write`）。
   - 通知文字與日誌：只含 tab id / 工單編號 / 塔台分頁標題，不含回報或問題內容（符合 D155 / T0607）✅。
   - 預設關閉：`normalizeWorkerAlertSettings` 任何缺漏 → off；關閉時 tracker 仍收事件但 `runWorkerAlert` 立即 `off` → 使用者可見行為零變化 ✅（唯一非零變化是 notify handler 多一次 PtyManager 讀取）。
   - detached 視窗：每視窗各自 tracker，以 `ownsTerminalForCloseRequest` 決定由誰提示，不會兩個視窗都響 ✅。
   - 其他：App.tsx 把 T1025 的 `resyncTowerRoles` effect 搬到新 effect 之後（只移位置，邏輯不變，但會動到 🔴 T1025 區塊，改寫時不要搬）；文案改了既有 `notifyOnCompleteHint`；`terminal-handlers.test.ts` 有作者 fork 的 `LocalTuning: upstream asserts…` 註解。
   - 與既有 Claude 面板通知（`notifyOnComplete` / `notifySound` / `notifyOnlyBackground`）是兩套並存的設定，UI 上要說清楚（PR 已改 hint）。
4. **可直接參考**：`WorkerAlertTracker` 的事件模型（question / complete ask・yolo / towerReply、以 renderer 收到順序判斷、arm 逾時、合併視窗）、`worker-alert-sound.ts` 的白名單讀檔、WebAudio 內建音、只由持有分頁的視窗提示。**要改寫**：yolo 判斷改在 renderer（不動 `terminal:notify` handler 與 T0716 守門）；不搬 T1025 effect；去掉 `LocalTuning` 註解。
5. **推薦：做（改寫，P3）**——前提是使用者要這個功能。實作單草案（M～L，建議拆兩張）：
   - **單 C — 邏輯與設定**：`src/lib/worker-alerts.ts`、`src/lib/alert-sound.ts`、`src/components/WorkerAlertsSection.tsx`、`SettingsPanel.tsx`、`settings-store.ts`、`src/types/index.ts`、三語 locales、`App.tsx`（接線）、單元測試（tracker、sound、section）。
   - **單 D — 主行程本機 IPC**：`electron/worker-alert-sound.ts`、`electron/main.ts`（4 個 `ipcMain.handle`）、`electron/preload.ts`、`src/types/electron.d.ts`、`electron/__tests__/worker-alert-sound.test.ts`、`proxied-channels-binding` 確認不被 proxied。
   - 驗收：`npm run typecheck` = 0、`npm run typecheck:electron` = 0、全部 `npm run test:unit`（含 `terminal-handlers.test.ts` T0716 守門**不改**）、`npm run test:legacy`；實機：本機＋遠端視窗＋detached 視窗各一次（ask / yolo 塔台、Worker 提問、塔台回合結束、前景 / 背景）。
   - 不必 worktree（產品檔多但不碰 PTY 生命週期）。docs：新增 `docs/agent-guide/worker-alerts.md`；CLAUDE.md 新節（用途、預設關、IPC 只在本機且不進 `HELPER_CHANNEL_ROLES`、通知與日誌不含內容、唯一實作位置）。

---

### PR 之間與 T1051（PR #25）的檔案重疊

| 檔案 | #25 (T1051) | #26 | #27 | #28 | #29 | #30 |
|---|---|---|---|---|---|---|
| `src/components/SettingsPanel.tsx` | ● | ● | ● | | | |
| `src/stores/settings-store.ts` | ● | ● | ● | | | |
| `src/types/index.ts`（`AppSettings`） | ● | ● | ● | | | |
| 三語 locales | ● | ● | ● | | ●（重複 key） | |
| `src/components/TerminalThumbnail.tsx` | ● | | | ● | | |
| `src/components/TerminalPanel.tsx` | ● | | ● | | | |
| `src/components/WorkspaceView.tsx` | | | | ● | ● | ● |
| `electron/main.ts` | ● | ● | | | | |
| `electron/preload.ts` / `src/types/electron.d.ts` | ● | ● | | | | |
| `electron/remote/path-aware-channels.ts` | ● | ● | | | | |

建議順序（只列推薦要做的）：
1. **#28 中鍵關分頁**（S，獨立，可立即做；只和 T1051 共用 `TerminalThumbnail.tsx`，不同區塊）。
2. **#27 單 A 點擊補救** → **#27 單 B 底線設定**（都改 `TerminalPanel.tsx`，依序；單 B 與 #26、T1051 共用 Settings / store / types / locales）。
3. **#26 單 C / 單 D**（與 T1051 共用 `main.ts` / `preload.ts` / Settings 一組檔案）。

可並行：#28 與 #27 單 A 可並行（檔案不重疊）。#27 單 B、#26、T1051 的實作單都改 Settings 四件組（`SettingsPanel.tsx`、`settings-store.ts`、`types/index.ts`、locales），建議**依序**或用 worktree 隔離後依序合併，衝突多半是同區塊插入、容易解。

### 總表

| PR | 主題 | BAT `main` 問題是否存在 | 推薦 | 實作單數 | 預估大小 | 風險 |
|---|---|---|---|---|---|---|
| #26 | Worker / 塔台音效與系統通知 | 需求（無此功能） | 做（改寫；使用者要才做） | 2（C、D） | M～L | 中：改 T0716 守門（改寫可避免）、多視窗 / 遠端行為需實機 |
| #27 | 連結點擊補救＋OSC 8 底線 | 點擊：存在（T1030 查證、只修了追蹤＋Shift）；底線：需求 | 部分做（條件對齊 T1030；底線預設改 `default`） | 2（A、B） | M＋M | 中：讀 / 改 xterm 內部，升 xterm 守門；預設外觀改變 |
| #28 | 縮圖中鍵關分頁 | 需求（無此功能） | 做（幾乎照抄） | 1 | S | 低 |
| #29 | 空工作區＋關分頁焦點 | 已由 T0531 / T0532 修掉；只剩 Agent 優先（UX 選擇） | 不做（Agent 優先另議） | 0（選用 1，S） | — | PR 照收會重新引入 BUG-135、locale 重複 key |
| #30 | `defaultModel` 防呆＋Codex `--model` | 前提不成立（Codex 面板沒有洩漏） | 不做（Codex 預設模型另開設計單由使用者決定） | 0（選用 1，M） | — | PR 照收會讓 `bat-mcp-launch.test.ts` source guard 失敗、合法 Claude 模型 id 被靜默丟掉 |

### 給使用者的決策點（塔台轉交）

- #26：要不要做 Worker / 塔台音效與系統通知。
- #27：底線設定的預設值（建議 `default` = 不改外觀；PR 是 `dotted 35%`）。
- #29：關 shell 後焦點要不要優先回 Agent。
- #30：要不要做 Codex 獨立預設模型；Codex 面板預設要不要從 `gpt-5.5` 改成沿用 Codex config。
- 是否回覆外部作者（例如 #29 / #30 已由 BAT 處理或前提不成立）——對外動作由使用者決定，本單未做。

### 遭遇問題

- 無阻塞。#27 點擊補救的 Claude Code 情境未實機重現（需真 claude 與 PTY holder 延遲），以 T1030 既有查證表與程式碼閱讀判斷問題存在；已寫入單 A 的實機驗收。

### 互動紀錄

- [20:53] 開工，`CT_MODE=yolo`、`CT_INTERACTIVE=0`；狀態 `TODO` → `IN_PROGRESS`（工單原狀態是 `TODO` 而非 `PENDING`，照常開工）。
- 沒有向塔台提問；沒有讀到 `## 塔台補充（…）` 段落。

### Commit 狀態

- 本單只改工單檔：開工 commit `2f615b74`。收單內容（回報區與 `DONE` metadata）在 Worker 要 commit 前，已被塔台的 commit `28e2861f`（`chore: fix D702 / U-132 timestamps…`，同時改 `_decision-log.md` / `_tower-state.md`）一併提交；本行補記另以一個 commit 提交。
- 沒有產品變更；沒有 push。
