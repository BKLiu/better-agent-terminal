---
schema_version: 1
schema_kind: workorder
id: T1061
title: "Codex 預設模型 W2：Codex 面板新對話採用設定的模型（留空仍 `gpt-5.5`），`gpt-5.5` 字面值收斂成一個常數"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-06T21:13:10+08:00"
updated_at: "2026-12-06T22:18:01+08:00"
started_at: "2026-12-06T22:05:47+08:00"
completed_at: "2026-12-06T22:18:01+08:00"
session_ids:
  - "35b273f3-5729-4b55-a00e-b0b3454c8146"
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
- **塔台答覆 Q-1**（2026-12-06 22:11）：A。新 session（走 `startSession`、非續接）在模型清單到時以 `codexEffortForModel` 校正一次，不看分頁有沒有存 effort；只在模型不支援目前 effort 時才改（與換模型時的 `autoCorrectCodexEffort` 一致）；續接不動。測試補一條：設定空（`gpt-5.5`）＋`high` → 不改（零變化）。docs 寫明 T1059〈2-6〉「沒有存 effort」的前提不成立與這個判斷。

### 完成狀態

- **狀態**：DONE
- **session_id**：35b273f3-5729-4b55-a00e-b0b3454c8146
- **branch**：`ct/T1061`
- **base_sha**：`3193d60e8ec9f58c863f4d116c7d2b10d1aa851f`（含 T1060 `80d06323`）
- **validated_sha**：`fceb93710bc5b1eecac910f467c56b20c379efcb`
- **head_sha**：`fceb93710bc5b1eecac910f467c56b20c379efcb`（= validated_sha）
- **產品 commit**（worktree，`ct/T1061`）：`b3e88f74`（面板模型＋常數＋提示，wip）→ `1f947c10`（Q-1 A、docs、CLAUDE.md）→ `fceb9371`（typecheck 修正，型別層、執行期不變）
- 收單前 `git -C "$CT_WORKTREE" status --porcelain` 為空。

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`；`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS；C-3：`affects_files` 皆存在 → PASS；C-2：工單沒有 `branch` 欄位 → 不適用
- `CT_HOME` = 主 checkout `better-agent-terminal/better-agent-terminal`；`CT_WORKTREE_BRANCH` = `ct/T1061`；`BAT_WORKSPACE_ID`：已設定（值只作證據，不比對）；`BAT_REMOTE_TOKEN`：已設定；`CT_MODE` = `yolo`

### 結果摘要

1. **一個函式決定面板模型**：`codexPanelModel(savedModel, setting, { resume })`（`src/lib/codex-model-args.ts`）＝ 分頁存的 `model` → 設定（`normalizeCodexModelSetting` 為 `valid`，只限新 session）→ `BAT_DEFAULT_CODEX_MODEL`。`CodexAgentPanel.tsx` 恰呼叫 2 次：`currentModel` 初值、mount effect 送給 `startSession` 的 `model`。續接（有 `sdkSessionId`）照舊把存的 `model` 給 `resumeSession`，🔴 不套設定。設定留空 → 新 session 仍 `gpt-5.5`（以前面板送空字串由主行程補 `gpt-5.5`，現在面板直接送 `gpt-5.5`；主行程結果相同）。
2. **`gpt-5.5` 預設值只剩一個常數**：`BAT_DEFAULT_CODEX_MODEL`（`src/lib/codex-model-args.ts`）；`electron/codex-agent-manager.ts` 的 `DEFAULT_CODEX_MODEL = BAT_DEFAULT_CODEX_MODEL`，`options.model || DEFAULT_CODEX_MODEL` fallback 保留。面板裡的 `'gpt-5.5'` 字面值移除。主行程內建清單 `CODEX_MODELS` 的 `gpt-5.5` 那筆是清單項目不是預設值，維持字面值（source guard 限定只剩這 1 處）。
3. **effort 校正一次（Q-1 A）**：`codexEffortForModel` 從面板移到 `codex-model-args.ts`（行為不變，換模型的 `autoCorrectCodexEffort` 改 import）；新增 `codexPanelStartEffort`。新 session 在 `getSupportedModels` 預取完成後，模型不支援目前 effort → 改成模型的 `defaultEffort`（或最接近 `medium`）、寫入分頁 `agentParams`、等 `startSession` IPC 完成後 `setEffort`（避免 session 尚未建立時 `setEffort` 回 false 而遺失）。不看分頁存的 effort；續接、支援、模型沒列 effort、使用者在清單到之前已換模型 → 不動。
4. **Settings 提示三語**：`settings.codexDefaultModelHint` 改為也涵蓋「Codex 面板的新對話」、續接面板對話沿用原模型、自訂參數優先只對 CLI 分頁與派工（`SettingsPanel.tsx` 的 `CodexDefaultModelField` 不需改程式，只改 locales）。
5. **docs / CLAUDE.md**：`docs/agent-guide/codex-default-model.md` 標題與開頭、UI 列、新增〈Codex 面板（T1061）〉一節（含 Q-1 的判斷與 T1059〈2-6〉前提不成立的說明）、〈已知限制〉第 1 點改寫並補一點、〈驗證〉補單元與實機；CLAUDE.md「Codex 預設模型（T1060，D708）」用途行補面板（標題不改）。

### 變更檔案

- `src/lib/codex-model-args.ts`（`BAT_DEFAULT_CODEX_MODEL`、`codexPanelModel`、`codexEffortForModel`（移入）、`codexPanelStartEffort`）
- `src/components/CodexAgentPanel.tsx`（初值、`startSession` 模型、一次性 effort 校正 effect、移除本地 `codexEffortForModel`）
- `electron/codex-agent-manager.ts`（`DEFAULT_CODEX_MODEL` 引用常數）
- `src/locales/en.json`、`zh-CN.json`、`zh-TW.json`（`codexDefaultModelHint`）
- `src/lib/__tests__/codex-panel-model.test.ts`（新）、`src/components/__tests__/codex-panel-default-model.test.tsx`（新）
- `docs/agent-guide/codex-default-model.md`、`CLAUDE.md`
- 未改：`src/components/SettingsPanel.tsx`（提示只在 locales）、`electron/__tests__/`

### 驗證

| 項目 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0（結尾 `electron-winstaller` install script 被擋，屬預期，見 CLAUDE.md「npm 12 install scripts」） |
| 新單元測試 | `codex-panel-model.test.ts` + `codex-panel-default-model.test.tsx`：21 / 21 PASS（空設定 → `gpt-5.5`；有值 → 用設定；存的 `model` 優先；續接用存的、不換、不帶設定；effort 不支援 → 校正一次且在 start IPC 之後；存的 effort 不支援也校正；空設定＋`high` 零變化；續接不校正；三語提示；source guard） |
| `npm run test:unit`（validated_sha） | exit 0：Test Files 597 passed / 2 skipped（599）；Tests 10490 passed / 43 skipped（10533） |
| `npx vite build`（validated_sha） | exit 0 |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |

- 第一輪 `test:unit`（`1f947c10`，與 typecheck 修正前）有 2 個逾時失敗：`src/__tests__/terminal-context-menu.test.tsx`（5015 ms）、`electron/__tests__/shared-conout.test.ts`（26188 ms）；與本單無關，單獨重跑 82 / 82 PASS，最終 HEAD 的全量重跑也全綠 ⇒ 判定為同時跑 build／typecheck 時的負載逾時。

### 相關通過案例判定

- 工單未列〈相關通過案例〉表；依 memory_overrides 指名的既有測試核對：`electron/__tests__/codex-models.test.ts`、`electron/__tests__/codex-default-model.test.ts`（T1060 派工 / 空設定逐字不變 / source guard）、`src/lib/__tests__/codex-model-args.test.ts`、`src/lib/__tests__/bat-mcp-launch-codex-model.test.ts`、`src/components/__tests__/settings-codex-default-model.test.tsx`（三語提示仍含「留空」「填寫後」「啟動參數為準」）、面板相關既有測試（`fork-pending-images-budget`、`remote-upload-panels`、`dialog-escape` 等）——全量測試皆 PASS，無改變。
- 面板既有行為：設定留空時新 session 模型仍 `gpt-5.5`、續接模型不變、換模型時的 effort 校正行為不變。唯一可見差異：新 session 的模型不支援起始 effort 時多一次校正（含一則「Codex reasoning effort updated to …」系統訊息），設定留空＋`high` 時不會發生。

### 待實機驗收

1. Codex 面板新開兩次：設定空 → 模型按鈕 `gpt-5.5`；設定填其他模型（例 `gpt-5.4`）→ 模型按鈕為該模型，送一則訊息確認回覆正常。
2. 還原一個已有對話的舊 Codex 面板分頁（重開 BAT）：模型不變（不被設定拉走）。
3. 設定填只支援較低 effort 的模型（例本機清單中 effort 只到 `medium` 的模型）時，新面板 effort 選單變成模型支援的值。

### 遭遇問題

- T1059〈2-6〉「新 session 且沒有分頁存的 effort」的前提不成立（`addTerminal` 一律預填 `effortLevel: 'high'`），以 Q-1 問塔台，答覆 A 後實作；docs 已記錄。
- 面板 effort / sandbox / approval 三個下拉共用 class `claude-effort-select`；測試以「有 `low` 選項」辨識 effort 下拉。
- 已知限制（已寫進 docs）：面板只有新對話採用設定、已開著的面板不因改設定換模型；面板不讀 Agent 啟動參數；校正那次 `setEffort` 會留一則系統訊息。

### 互動紀錄

- [22:11] Q-1: effort 校正的「沒有分頁存的 effort」條件永遠不成立，怎麼判斷？（BAT 通道 `--ask --submit`，`q-9c271361-c58d99d272dc2fb9`）→ A（塔台）: A，新 session 只在模型不支援時校正一次、不看存的 effort，補「空設定＋high 零變化」測試、docs 寫明前提不成立 → Action: 移除 `savedEffort` 條件、補測試與 docs。

### 後續建議

- 無必要的後續工單。若之後要讓面板的新分頁真正走到全域 `defaultEffort`，需要改 `addTerminal` 預填 `agentParams` 的方式（影響所有 agent preset，範圍外）。
