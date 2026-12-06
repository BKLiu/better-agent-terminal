---
schema_version: 1
schema_kind: workorder
id: T1052
title: "研究：外部 PR #26～#30（音效通知、連結點擊與底線、中鍵關分頁、空工作區與關分頁焦點、模型防呆）只當參考，逐一比對 BAT 現況，提出要不要做與拆單"
type: research
status: IN_PROGRESS
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-06T20:51:17+08:00"
started_at: "2026-12-06T20:53:19+0800"
updated_at: "2026-12-06T20:53:19+0800"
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
