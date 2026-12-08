---
schema_version: 1
schema_kind: bug
id: BUG-264
title: "指揮塔總覽讀 CT global 設定時固定在 <home>/.claude，沒有跟著 CLAUDE_CONFIG_DIR（CT 6.0.0-beta.1 起已改）"
status: CLOSED
severity: low
reproducibility: "程式碼追查（T1069〈調查結論〉4）；只在設了 CLAUDE_CONFIG_DIR 的主機發生，本機目前未設"
created_at: "2026-12-08T11:16:29+08:00"
updated_at: "2026-12-09T07:40:47+08:00"
closed_at: "2026-12-09T07:40:47+08:00"
closed_reason: "0.8.2-pre.9 程式碼自動驗收 T1075 PASS：設 CLAUDE_CONFIG_DIR 時總覽 global 層讀寫該目錄、不碰 <home>/.claude 的誘餌檔（C2 各 2 次）；遠端 headless server 端同（C4）（D778）"
impact:
  - ct-tower-overview
links:
  discovered_in: "T1069（PLAN-073 研究）"
  related: [PLAN-073, T1069, T1070, BUG-178, T0730, T0701]
---
# BUG-264 — 總覽讀 CT global 設定沒有跟著 `CLAUDE_CONFIG_DIR`

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只在設了 `CLAUDE_CONFIG_DIR` 的主機發生） |
| 可重現 | 程式碼追查 |
| **狀態** | 🚫 CLOSED（0.8.2-pre.9 程式碼自動驗收 T1075 PASS：設 CLAUDE_CONFIG_DIR 時總覽 global 層讀寫該目錄、不碰 <home>/.claude 的誘餌檔（C2 各 2 次）；遠端 headless server 端同（C4）（D778）） |
| 回報者 | T1069 Worker（2026-12-08） |

## 現象

- 預期：總覽的 global 層讀 CT 實際使用的檔案。CT ≥ 6.0.0-beta.1 的 Layer 2 是 `${CLAUDE_CONFIG_DIR:-~/.claude}/control-tower-data/config.yaml`，新檔不存在時降級讀同目錄的 `control-tower-config.yaml`。
- 實際：`ctConfigCandidates`（`electron/handlers/ct-config.ts`）兩個候選固定在 `<home>/.claude`，註解寫「CT does not move with CLAUDE_CONFIG_DIR」；`electron/__tests__/claude-config-dir.test.ts` 的例外清單把這個行為釘住。設了 `CLAUDE_CONFIG_DIR` 時，總覽顯示的 global 值和塔台用的不同。
- 原因：BUG-178 / T0730（2026-11-01）決定「global 層是 CT 自己的資料路徑，不動」，但 CT 在 v6.0.0-beta.1（2026-10-27）已改成跟著 `CLAUDE_CONFIG_DIR`，那個判斷已過時。

## 處置

- 2026-12-08 第一百五十三 session：U-148：A → 開單，修正併入 PLAN-073 W1（T1070），因為 W1 的寫入必須寫到 CT 讀的那個檔（D747）。
- 2026-12-08 T1070 Worker：FIXED。`ctGlobalConfigPaths`（`electron/handlers/ct-config.ts`）把兩個 global 候選放到 `resolveClaudeConfigDir(env, homeDir)` 底下（env = 回答主機的 `process.env`），讀取（`ct:read-config-sources`，回傳形狀不變）與寫入（`ct:update-config`：新路徑存在寫新、只有舊路徑寫舊、都沒有建新）共用。`claude-config-dir.test.ts` 的斷言與例外清單、`ct-config-sources.test.ts` 已更新。commit `b3e490f1`（`ct/T1070`，尚未合併）。`_bug-tracker.md` 由塔台更新。

- 2026-12-09 07:40 第一百五十五 session：自動驗收 T1075 PASS → CLOSED（D778）。
