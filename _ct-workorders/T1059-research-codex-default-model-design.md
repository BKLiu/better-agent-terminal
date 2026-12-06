---
schema_version: 1
schema_kind: workorder
id: T1059
title: "研究／設計：Codex 獨立的預設模型設定（外部 PR #30 的想法），面板、CLI 分頁、resume、helper 派工一致套用，提出設計與拆單"
type: research
status: IN_PROGRESS
repo: better-agent-terminal
project: maintenance
priority: P3
sizing: M
created_at: "2026-12-06T21:05:41+08:00"
started_at: "2026-12-06T21:08:06+08:00"
updated_at: "2026-12-06T21:08:06+08:00"
depends_on: []
related:
  - "研究 T1052〈PR #30〉；D701 / D705（U-135：C）"
  - "外部 PR `gowerlin/better-agent-terminal#30`（只當參考；T1052：照收會讓 `bat-mcp-launch.test.ts` source guard 失敗、合法 Claude 模型 id 被靜默丟掉）"
  - "CLAUDE.md「BAT MCP shim」（啟動路徑一律經 `withBatMcpLaunchArgs` / `createAgentPromptCommandBuilder`、source guard 計數）、「工作區層級 Agent / 啟動參數」（`getEffectiveAgentArgs`）、「Claude Agent SDK / CLI」（模型清單、計價）、「Worker 啟動確認」（codex 派工參數）"
affects_files:
  - _ct-workorders/T1059-research-codex-default-model-design.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀研究：只能寫本工單檔（`git commit --only _ct-workorders/T1059-research-codex-default-model-design.md`）。不改產品程式、不改 `_ct-workorders/_*` 檔。不切分支、不 push。並行中：T1053～T1055、T1058（各自 worktree）。"
  - "🔴 外部 PR #30 只當參考（D701）：只讀 diff（`gh pr diff 30 -R gowerlin/better-agent-terminal`），不在 PR 上做任何對外動作；不寫外部作者帳號（D176）。"
  - "🔴 不執行 PR 的程式碼；可以在 `main` 跑既有測試、在本機讀 `codex --help` / codex config 的結構（只讀，不改使用者的 `~/.codex/config.toml`，不貼其中內容）。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1059 — 研究／設計：Codex 獨立預設模型設定

## 研究目標

外部 PR #30 想避免 Claude 的預設模型被送到 Codex，並讓 Codex CLI 分頁能指定模型。T1052 判定前提不成立（Codex 面板本來就沒有沿用 Claude 預設模型），PR 的作法也有回歸。使用者仍想要「Codex 有獨立的預設模型設定」（U-135：C，D705）。本單只做設計，不寫產品程式。

要回答：

1. **現況盤點**：Codex 的模型目前從哪裡來（Codex 面板 `CodexAgentPanel.tsx`、主行程 `DEFAULT_CODEX_MODEL`、`codexEffortForModel`、codex-cli 分頁的啟動命令、⏻ 重啟、`resumeCodexCliTab`、`codex resume`（T0767）、helper 派工 `createAgentPromptCommandBuilder`、面板「▶ 執行」、工作區 / 全域 Agent 啟動參數）；各路徑使用者現在怎麼指定模型。
2. **設計**：新增 Settings「Codex 預設模型」（全域；要不要工作區層級，比照 PLAN-040 的查找順序）；空值的意思（建議：沿用 Codex 自己的 config 預設，或維持 `gpt-5.5`——列出兩者對既有使用者的影響，推薦一個）；各路徑如何一致套用；自訂參數已含 `--model` / `-m` / `-c model=…` 時不加；resume 是否帶模型；模型 id 的驗證（只擋明顯不合法的字元，比照 `--model` 參數白名單 `/^[a-z0-9][a-z0-9._-]*$/i`，不做 allow-list、不小寫化）；Claude 的 `defaultModel` 不受影響。
3. **不變式與守門**：啟動路徑維持經 `withBatMcpLaunchArgs` / `createAgentPromptCommandBuilder`，`bat-mcp-launch.test.ts` source guard 計數若要改要怎麼改；codex 共用 daemon（T0648）、`--no-daemon`、`check_for_update_on_startup`、`projects` 信任（T1038）等既有派工參數的順序與互動；Codex 面板的 effort 選項。
4. **推薦與拆單**：每張實作單的範圍、`affects_files`、驗收（`npm run typecheck` = 0、`npm run typecheck:electron` = 0、相關測試、實機）、是否 worktree；需要使用者決定的點列成〈待塔台決策〉。

## 調查範圍

- BAT 原始碼與 docs（只讀）、PR #30 diff（唯讀）、本機 `codex --help`（只讀）。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）
