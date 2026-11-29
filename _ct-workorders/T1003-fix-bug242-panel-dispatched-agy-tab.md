---
schema_version: 1
schema_kind: workorder
id: T1003
title: "修 BUG-242：指揮塔面板「▶ 執行」開的 agy Worker 分頁要被當成 agy 分頁（`agentKind` / `agentSessionId`、OSC 7501 狀態、BAT agy plugin 回報），並查 claude 面板派工與分頁權杖角色"
type: bugfix
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T21:38:42+08:00"
updated_at: "2026-11-29T22:04:44+08:00"
started_at: "2026-11-29T21:42:08+08:00"
target_version: "`0.8.1-pre.8`（CT 6.5.0 正式版前，D583）"
depends_on: []
related:
  - "BUG-242（T1002 W4b-2 BAT 端 FAIL；證據在驗收目錄 `%LOCALAPPDATA%/ct650-accept/results-650/W4b.md`、`W4b/`，唯讀）"
  - "T0992（面板一鍵派工認得 agy、`buildAgyPromptCommand`）、T0988（agy 分頁判定、`agentKindOfPreset`、plugin 回報只收 agy 分頁、`AGY_CLI_OSC7501=on`、`createAgyOscVersionCheck`）、T0995 / BUG-240（`controlTowerDispatchEnv`）、T0993（「以塔台開啟 Antigravity」）、`_reply-2026-11-29-agy-ct-650-bat-requirements.md`（契約 H-1 / H-3 / H-4）"
affects_files:
  - _ct-workorders/T1003-fix-bug242-panel-dispatched-agy-tab.md
  - _ct-workorders/BUG-242-panel-dispatched-agy-tab-not-agy.md
  - src/App.tsx
  - src/components/WorkspaceView.tsx
  - src/utils/control-tower-launch.ts
  - src/lib/
  - src/stores/workspace-store.ts
  - electron/handlers/pty.ts
  - electron/pty-manager.ts
  - electron/terminal-command-handlers.ts
  - electron/preload.ts
  - src/types/
  - electron/__tests__/
  - src/**/__tests__/
  - docs/agent-guide/antigravity-cli.md
  - CLAUDE.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 分支：只在 `ct/T1003` 寫檔（base = 派工當下的 `main`）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-242（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。與 T1004（並行，新分頁選單的 shell 選擇）可能同動 `src/stores/workspace-store.ts`、`electron/pty-manager.ts`、CLAUDE.md：只改自己的段落。"
  - "🔴 先查原因再修：找出面板「▶ 執行」（`pty.createWithCommand` → `terminal:create-with-command`，`src/App.tsx` / `src/components/WorkspaceView.tsx` 各兩處）建立的分頁為什麼不是 agy 分頁（helper 派工的 agy 分頁 W2 是正常的）。修法：讓面板派工的 agy 分頁帶上與 helper 派工相同的 agy 判定來源（例如 `agentPreset` 或主行程既有的同等資訊），使 `agentKindOfPreset`、`agentSessionId`（plugin `session-start`）、Windows `AGY_CLI_OSC7501=on`（`agyOscEnv`，經 `buildPtyEnv`）、`agy --version` ≥ 1.4.0 啟動即 `osc`（`createAgyOscVersionCheck`）都成立。🔴 不放寬「plugin 回報（`origin: 'agy-plugin'`）只收 agy 分頁」的規則；🔴 不改契約 H-1 ~ H-9 的欄位與字串；🔴 不改面板派工的命令字串（`buildAgyPromptCommand`）與 T0995 的 `MSYS_NO_PATHCONV=1`。唯一實作原則：判定只放在一個函式，不在四個呼叫點各自內聯。"
  - "🔴 一併查證（只回報，除非明顯是同一個缺陷）：① claude 面板派工的分頁是否有 `agentKind: claude` / `claudeSessionId` / `agentSessionId`、`blockedDetection: hook`；若同樣缺，判斷是否同一個原因，同因就一起修，否則寫進回報區由塔台決定。② 面板派工分頁的 helper 權杖 `role=tower`（BUG-242〈同時觀察到〉）：查是設計如此還是缺陷（例如 renderer 建立的非 Worker 分頁一律是 tower 角色），只寫結論與依據、🔴 不改權杖角色規則（`HELPER_CHANNEL_ROLES` / `buildLocalHelperEnv`）。③ 分頁標題 `New Terminal`：若 helper 派工的 agy Worker 有 `Antigravity CLI · Worker · T####` 類標題而面板派工沒有，說明差異；改標題要用 `setAutoTitle`，不是本單必做。"
  - "🔴 不變式：本單預期不改 Terminal Server（`electron/terminal-server/`）與 PTY holder；若必須改，回報區明確寫出 holder key 是否改變（塔台據此排 W6；🔴 不得在開發機跑 W6 / 真的安裝程式）。"
  - "🔴 實測：交付版行為以隔離 BAT 實例確認（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime）。可用 `npx vite build` 後的開發版 + `e2e/manual/ct610-driver.ts` 或 T0995 的做法（同一套命令產生函式＋`pty.createWithCommand`）。🔴 若需執行真的 agy：照 CT D953 隔離規則（`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 轉到 `%LOCALAPPDATA%/ct650-accept/agy-home`（已完成首次畫面、已裝 BAT agy plugin），不轉 `APPDATA` / `LOCALAPPDATA`；出現登入提示 → 停下問塔台、🔴 不登入），每輪最多一則簡短訊息，列執行時間；keyring `gemini:antigravity` 前後只記 LastWritten。可以用假的 `agy`（記 argv、送 OSC 7501 / 呼叫 plugin hook）代替真的 agy 做大部分驗證，真的 agy 至少跑一次確認 `agentKind: antigravity` 與 `agentSessionId` = conversation id。從 Git Bash 啟動驅動時先 `unset ORIGINAL_PATH`（T1002〈偏差〉1）。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。新增測試：面板派工 agy 分頁帶 agy 判定（四個呼叫點都經同一個函式，可用 source guard）、plugin 回報被接受、非 agy 面板派工（claude / codex）不變、helper 派工不變。"
  - "🔴 不回歸（R-G003）：面板一鍵派工（T0710 / T0992 / T0995）、helper 派工 agy（T0992 W2：`agentKind` / `agentSessionId` / `--wait-started`）、agy plugin 回報只收 agy 分頁（T0988）、agy 塔台入口與 `agent-menu: ok`（T0993）、BUG-239 env 清單（T0995）逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 BUG 單：修好 → BUG-242 改 FIXED 並附 commit（主 checkout）；`_bug-tracker.md` 由塔台更新，Worker 不改。"
  - "🔴 文件：`docs/agent-guide/antigravity-cli.md` P3 段補一兩句；CLAUDE.md「Antigravity CLI（agy）分頁」節的 P3 那條補一句（T0595，標題不改；CLAUDE.md 已超過 100k，盡量精簡）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫真實 session id、帳號、email、權杖、家目錄真實路徑（寫 `<使用者資料夾>`）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1003 — 修 BUG-242：面板派工的 agy 分頁要是 agy 分頁

## 背景

聯合驗收 T1002 的 W4b-2 BAT 端 FAIL：指揮塔面板「▶ 執行」開的 agy Worker 分頁沒有 `agentKind` / `agentSessionId`，BAT agy plugin 回報被 `ignored`，也沒有 OSC 狀態。helper 派工（W2）正常。CT 6.5.0 正式版與 BAT 對應版本同日發佈，這張要先修好，`0.8.1-pre.8` 再重跑 W4b-2。

## 範圍

- 面板派工的 agy 分頁帶 agy 判定（`agentKind` / `agentSessionId` / OSC / plugin）。
- 查證 claude 面板派工、分頁權杖角色、標題（見 memory_overrides），回報結論。

## 不做

- 改契約欄位與字串、改權杖角色規則、改面板派工命令字串、Terminal Server / holder（除非必要並明確回報）、發版。

## 驗收

- [ ] 原因查證（附 `檔:行`）
- [ ] 面板派工 agy 分頁：`agentKind: antigravity`、`agentSessionId` = conversation id、`blockedDetection: osc`、plugin 回報被接受（隔離實例實測）
- [ ] claude / codex 面板派工、helper 派工不變
- [ ] 查證三項（claude 面板派工、`role=tower`、標題）有結論
- [ ] unit / build / 兩個 typecheck 全綠；〈相關通過案例〉
- [ ] BUG-242 FIXED；docs / CLAUDE.md 更新；是否改到 holder key

## 塔台補充（執行中 #1）

（2026-11-29 22:04，CT 端判定 CT T0597〈給 BAT 的事項〉轉來，BAT D585）

1. **權杖角色升為必交項（仍不實作）**：CT 指出面板「▶ 執行」開的 Worker 分頁拿到 `role=tower` 權杖（沒有 `BAT_TOWER_TERMINAL_ID`），Worker 因此能跑 `--set-role` / 派工 / `--answer`。請在回報區〈權杖角色〉寫清楚：① 角色在哪裡決定（`檔:行`），是否所有 renderer 建立的分頁（「+ 終端」、還原、面板派工）都是 tower；② claude 面板派工是否相同；③ 修法選項（例如面板派工分頁改發 worker 權杖並綁定工作區已宣告的塔台分頁、沒有塔台時給什麼；或維持現狀的理由），每個選項對既有流程（面板派工 Worker 收尾、使用者在該分頁再開 `/control-tower`、T0575 / D149 / D167）的影響與工作量。🔴 本單仍不改 `HELPER_CHANNEL_ROLES` / `buildLocalHelperEnv` / 權杖發放規則：會改權限模型，由塔台交使用者決定後另行處理。
2. **文件**：`docs/agent-guide/antigravity-cli.md`〈已知限制〉「agy 的 `ask_question` 多選交接未支援」一條與 T1002 T7 實測不符（BAT 依 `menu_open` 對 agy 多選選單也代按 Esc，之後送 `U-3：A、C`，塔台解析成功）。請核對程式（`menuEscDecision` 不分單選 / 多選）後改寫這條：BAT 端交接可用；CT 對 agy 多選的作答方式以 CT 規範為準。同步檢查 CLAUDE.md 有沒有同樣的說法。
3. 驗收對照：本單收單後 pre.8 會重跑 W4b-2，CT 只看 `T0003.md`、`get-state-worker.json`（收尾前取）、`conversations.txt`、`bat-log.txt`；本單實測時若方便，以同樣四項整理證據。

---

## 回報區

（Worker 填寫）
