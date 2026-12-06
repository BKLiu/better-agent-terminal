---
schema_version: 1
schema_kind: workorder
id: T1061
title: "Codex 預設模型 W2：Codex 面板新對話採用設定的模型（留空仍 `gpt-5.5`），`gpt-5.5` 字面值收斂成一個常數"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-06T21:13:10+08:00"
updated_at: "2026-12-06T22:05:47+08:00"
started_at: "2026-12-06T22:05:47+08:00"
depends_on:
  - T1060
related:
  - "研究 T1059〈2-3〉〈2-6〉〈4〉W2；D708；T1060（W1，`src/lib/codex-model-args.ts`）"
  - "CLAUDE.md「Claude Agent SDK / CLI」（模型清單）；`electron/codex-agent-manager.ts` `DEFAULT_CODEX_MODEL`、`codexEffortForModel`、`syncModelFromSessionLog`"
affects_files:
  - src/components/CodexAgentPanel.tsx
  - electron/codex-agent-manager.ts
  - src/lib/codex-model-args.ts
  - src/components/__tests__/
  - src/lib/__tests__/
  - electron/__tests__/
  - docs/agent-guide/codex-default-model.md
  - src/components/SettingsPanel.tsx
  - src/locales/
  - CLAUDE.md
  - _ct-workorders/T1061-feat-codex-panel-default-model.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
tower_question: open
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依賴：T1060 合併進 `main` 之後才開工。隔離：只在 `ct/T1061` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。"
  - "🔴 範圍（T1059 W2，塔台定案 D708）：面板 UI 初值與 `startSession` 的模型改由同一個函式決定（`t?.model || 設定的 codexDefaultModel（經 normalizeCodexModelSetting） || BAT fallback`）；`'gpt-5.5'` 字面值收斂成 `src/lib/codex-model-args.ts` 匯出的常數，`codex-agent-manager.ts` 的 `DEFAULT_CODEX_MODEL` 改引用它（主行程 fallback 保留）；續接（`resumeSession`）不套設定、用分頁存的模型；新 session 且沒有分頁存的 effort 時，模型清單預取完成後以 `codexEffortForModel` 校正一次（續接不動）。不做 Codex 獨立 effort 設定（決策 5 A）。🔴 設定為空時面板行為逐字不變（新 session 仍 `gpt-5.5`）。"
  - "🔴 T1060 已進 `main`（`80d06323`，D712 / D717）。T1060 的 Settings「Codex 預設模型」提示文字目前只寫 CLI 分頁與派工：本單同時把提示（三語，`SettingsPanel.tsx` 的 `CodexDefaultModelField` 與 locales）改成也涵蓋「Codex 面板的新對話」，並更新 `docs/agent-guide/codex-default-model.md`〈已知限制〉第 1 點與 CLAUDE.md「Codex 預設模型（T1060，D708）」小節（不改標題）。並行中：T1056 / T1057 / T1064 也改 Settings 與 locales，只在自己的區塊改，衝突由塔台合併工單處理。"
  - "🔴 驗證：單元測試（空設定 → 新 session `gpt-5.5`；有值 → 用設定；分頁存的 `model` 優先；續接用存的、不換；effort 不支援時校正一次）；worktree `npm ci`；`npm run test:unit`（附數字）、`npx vite build` exit 0、`npm run typecheck` = 0、`npm run typecheck:electron` = 0；〈相關通過案例〉（`codex-models.test.ts` 等）。〈待實機驗收〉：Codex 面板新開兩次（設定空 / 有值）、還原舊面板分頁確認模型不變。docs：`codex-default-model.md` 補面板一節。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push。禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit。收單前 worktree `status --porcelain` 為空。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1061 — Codex 預設模型 W2：Codex 面板

## 背景

T1060 加了全域「Codex 預設模型」並套用到 codex-cli 分頁與派工。本單讓 Codex 面板的新對話也採用它；留空時面板照舊用 `gpt-5.5`（D708 決策 1 A）。

## 驗收

- [ ] 面板新 session 採用設定；留空仍 `gpt-5.5`；續接不換模型
- [ ] `gpt-5.5` 只剩一個常數；effort 不支援時新 session 校正一次
- [ ] 單元測試、`test:unit`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉；docs；〈待實機驗收〉

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 待塔台決策

#### Q-1：effort 校正的「沒有分頁存的 effort」條件實際上永遠不成立，要怎麼判斷？
- **提問時間**：2026-12-06T22:11:15+08:00
- **事實**：`workspaceStore.addTerminal`（`src/stores/workspace-store.ts:523`）建立分頁時一律寫入 `agentParams: normalizeAgentParams(agentPreset)`；codex-agent 的 `effortLevel` 定義預設值是 `'high'`（`src/types/agent-profiles.ts:48`）。所以每個新開的 Codex 面板分頁一開始就「存了」`effortLevel: 'high'`，與使用者自己選 `high` 無法區分（面板初值因此也從不走到全域 `defaultEffort`，T1059〈2-6〉表格的假設不成立）。照字面實作（有存就不校正），新分頁永遠不會校正，例：設定填只支援 low / medium 的模型，新 session 仍以 `high` 開始。
- **選項**：
  - A（推薦）：新 session（走 `startSession`、不是續接）一律在模型清單到時以 `codexEffortForModel` 校正一次，不看分頁有沒有存 effort；續接不動。理由：只在「該模型不支援目前 effort」時才改，不支援的 effort 對這個模型本來就用不了；與換模型時的 `autoCorrectCodexEffort`（也不看是否為使用者所選）一致。
  - B：照字面——只看原始 `agentParams.effortLevel` 有沒有值；實際上只對沒有 `agentParams` 的舊分頁生效（新分頁不校正），回報區列為已知限制。
  - C：把「存的值等於定義預設 `high`」當成沒存；使用者明確選 `high` 時也會被校正（但只在模型不支援 `high` 時）。
  - 其他。
- **影響**：只影響 `CodexAgentPanel.tsx` 校正 effect 的一個條件與 `codexPanelStartEffort` 的 `savedEffort` 參數、對應測試與 docs；模型部分（`codexPanelModel`、常數）不受影響。
- **是否阻擋後續步驟**：只阻擋 effort 校正的定案；docs / CLAUDE.md / 驗證先做，答覆後再收尾。
