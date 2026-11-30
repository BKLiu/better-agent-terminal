---
schema_version: 1
schema_kind: workorder
id: T1040
title: "合併 `ct/T1036`（BUG-248）、`ct/T1037`（BUG-256）、`ct/T1039`（BUG-258）、`ct/T1038`（BUG-257）→ `main`（含 T1038 × T1039 衝突解決與文件補記），合併後跑完整驗證"
type: chore
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T17:45:15+08:00"
updated_at: "2026-11-30T17:46:36+08:00"
started_at: "2026-11-30T17:46:36+08:00"
kind: merge
merges:
  - "ct/T1036"
  - "ct/T1037"
  - "ct/T1039"
  - "ct/T1038"
merge_mode: conflict
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: c93287f46e246690454e332f83a5ac15703d772a
merge_target: main
depends_on: [T1036, T1037, T1038, T1039]
related:
  - "D673。base 皆 `9499bdbe`；`main` 自 base 只多 `_ct-workorders/**`。各自 `conflicts: []`、`dirty: []`；T1037 範圍外 `src/types/ct-dispatch-prompt.ts`（塔台把路徑誤寫成 `src/lib/`，視為已授權）。兩兩 `merge-tree`：只有 `ct/T1038` × `ct/T1039` 在 `electron/terminal-command-handlers.ts` 衝突（T1039：面板派工 `CT_MODE` 注入；T1038：codex 命令改由 `buildCodexPromptCommand` 組、面板 / helper / worktree 三處接線）；`ct/T1037` 也改同檔（傳遞 `windowsPowerShell`）但與兩者都可自動合併。"
affects_files:
  - electron/terminal-command-handlers.ts
  - electron/__tests__/
  - CLAUDE.md
  - docs/agent-guide/new-pty-initial-size.md
  - docs/agent-guide/claude-session-name.md
  - docs/agent-guide/helper-query-channels.md
  - docs/agent-guide/antigravity-cli.md
  - _ct-workorders/T1040-merge-t1036-t1039-into-main.md
renew_count: 0
session_ids: []
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ②（`conflict`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1040`（已存在就停下回報）。依序 `--no-ff` 合併 `ct/T1036`、`ct/T1037`、`ct/T1039`、`ct/T1038`（最後一步預期在 `electron/terminal-command-handlers.ts` 衝突）。"
  - "🔴 衝突解決：兩邊的意圖都要保留——T1039：`terminal:panel-dispatch` 在 `applyPanelWorkerRole` 之後套 `panelWorkerCtMode` / `applyPanelWorkerCtMode`，日誌 `mode=`；T1038：codex-cli 非 resume 改由 `buildCodexPromptCommand` 組命令（信任 `-c`），回傳 `codexTrust` / `codexCommandForCwd`，面板 / helper / worktree 三處記 `codex trust` 日誌；T1037：`windowsPowerShell` 傳遞。回報每個衝突區塊的雙方意圖、解法、理由。解完以 T1036～T1039 各自新增的測試（`pty-spawned-t1036`、`agy-dispatch-ps51-bug256`、`agy-ps51-dispatch-bug256`、`codex-dispatch-trust`、`panel-dispatch-t1007`）與完整 unit 證明兩邊行為都在。超出衝突解決（需要重寫某一邊的邏輯）→ `PARTIAL`（建議模式 ③），不自行移植。"
  - "🔴 允許的非合併改動（獨立 commit，只限文件）：① `docs/agent-guide/new-pty-initial-size.md` 補一句 T1036 新增的 `onPtySpawned`（`src/lib/pty-replay.ts`，`requestPtySizeSync` 兩個呼叫點旁通知；不改既有行為），CLAUDE.md「新 PTY 的初始尺寸」節加半句（標題不改）；② CLAUDE.md「Antigravity CLI（agy）分頁」P3 那點補一句：Windows PowerShell 5.1 分頁的信任 JSON 依 Windows 命令列規則跳脫（`isWindowsPowerShell`，T1037 / BUG-256）；③ 過時文件更正（CT T0609 指出）：`docs/agent-guide/claude-session-name.md:171` 與 `docs/agent-guide/helper-query-channels.md:24` 仍寫「角色不持久化、接回要重新 `--set-role`」/ 類似敘述，改成與 BUG-230（T0949 同 pid 接回還原）/ BUG-254（T1025 renderer 就緒重送）一致，只改那幾句。CLAUDE.md 總長維持現況（T0595，盡量不加字）。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支、不刪 worktree；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6、不跑 `build:dir`；e2e 只跑 `e2e/t0621-codex-osc-state.spec.ts` 與 `e2e/t0592-codex-tower-worker.spec.ts`（codex 派工改了，需先 `npx vite build`，真 codex＋假模型、不耗 token、隔離 `CODEX_HOME`）。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T1040 — 合併 `ct/T1036`～`ct/T1039` → `main`

## 背景

T1036（BUG-248 結果行清除條件）、T1037（BUG-256 PS 5.1 agy 信任 JSON）、T1039（BUG-258 面板 Worker `CT_MODE`）、T1038（BUG-257 派工時信任 codex 落點）都完成；T1038 × T1039 在 `electron/terminal-command-handlers.ts` 衝突，另有幾處文件要補（D673）。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T1036` = `711ab4b84cd33c7eaee514d8f6431c15405b3ac1`、`ct/T1037` = `a995c88c5b80818fcd136a8389bf064c49001646`、`ct/T1039` = `df23c8ff1c6f4dd6d09845fb14f445eaed8b6604`、`ct/T1038` = `51c7bf8152740729d5541597ba14eeddb3f514e7`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1040 <base_main_sha>`。
3. 依序 `merge --no-ff`：`ct/T1036`、`ct/T1037`、`ct/T1039`、`ct/T1038`（解衝突後 commit）。
4. 獨立 commit：文件補記（memory_overrides 第 3 點①②③）。

## 驗收（跑在最後一個 commit，回報 SHA 與每個 merge commit 的 parent1 / parent2）

- [ ] 衝突檔：雙方意圖、解法、理由
- [ ] 樹比對：產品檔差異 = 四分支聯集＋第 4 步文件；範圍外檔案列出（預期只有 T1037 的 `src/types/ct-dispatch-prompt.ts`）
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 完整執行（附數字；第一次不全綠照實寫、偶發單檔重跑）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0；`npm run verify:helpers` OK；e2e `t0621-codex-osc-state` 與 `t0592-codex-tower-worker` 通過
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

