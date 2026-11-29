---
schema_version: 1
schema_kind: workorder
id: T0999
title: "合併 `ct/T0995`（BUG-239 不繼承 Claude session 身分 env、BUG-240 面板派工 `MSYS_NO_PATHCONV`）→ `main`，合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T17:20:34+08:00"
started_at: "2026-11-29T17:21:54+08:00"
updated_at: "2026-11-29T17:24:22+08:00"
completed_at: "2026-11-29T17:24:22+08:00"
session_ids:
  - "e029f8e6-b4d4-41d4-982e-09e47629bebd"
target_version: "`0.8.1-pre.7`"
kind: merge
merges:
  - "ct/T0995"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 5f7c41b009d3ceb14e9cd4039f2f9f146c5d35a3
merge_target: main
waiting_user: "U-102"
depends_on: [T0995]
related:
  - "D571；T0995（`2f156c5f`，base `726266fe`）。`main` 自 base 併入 P4（T0993 經 T0996），兩邊可能同動 `WorkspaceView.tsx`、`pty-manager.ts`、`main.ts`、`headless-entry.ts`、CLAUDE.md、`docs/agent-guide/antigravity-cli.md`；BAT `--worktree-status` `conflicts: []`；範圍外 `src/utils/__tests__/control-tower-dispatch-env-bug240.test.ts`（測試檔）"
affects_files:
  - _ct-workorders/T0999-merge-t0995-into-main.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T0995`（已存在就停下回報）。出現衝突 → `merge --abort`，回報 `PARTIAL`（建議改模式 ②），不自行解衝突。"
  - "🔴 合併後重點檢查兩邊同動的檔：`src/components/WorkspaceView.tsx`（T0995 四個面板派工呼叫點的 `controlTowerDispatchEnv`、T0993 的 agy 塔台入口都在）、`electron/pty-manager.ts`（T0995 `dropInheritedEnv` 與 T0993 的 agy OSC / 回合訊息都在）、`electron/main.ts` / `electron/remote/headless-entry.ts`、CLAUDE.md、`docs/agent-guide/antigravity-cli.md`。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔（`git -C <主 checkout> commit --only _ct-workorders/T0999-merge-t0995-into-main.md`）。Windows 的 git 指令一律加 `-c core.longpaths=true`。"
  - "🔴 不執行 claude / agy、不跑實機；🔴 不在開發機跑 W6 / 安裝程式（BUG-239 改到 Terminal Server，W6 由塔台在 GitHub runner 排）。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T0999 — 合併 `ct/T0995` → `main`

## 背景

T0995（BUG-239 / BUG-240）完成（`2f156c5f`，base `726266fe`）。期間 P4 已併入 `main`，產品檔前進；git 判定無衝突，依規則派本單合併並跑完整驗證。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T0995` = `2f156c5f5969c06514df17f0b2bab397384f04b0`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T0995 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T0995 BUG-239 / BUG-240" ct/T0995`。衝突 → `merge --abort`，回報 `PARTIAL`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對：`git diff --name-only <base_main_sha> <merge commit>` = T0995 的變更檔；範圍外檔案說明
- [ ] 同動檔重點檢查
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

### 完成狀態

- **狀態**：DONE（模式 ① `mechanical`，無衝突；驗收全綠）
- **完成時間**：2026-11-29T17:24:22+08:00
- **session_id**：e029f8e6-b4d4-41d4-982e-09e47629bebd

### 落點檢查

- 結果：**PASS**
- C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（`CT_HOME` 未設定，非 BAT worktree 派工）
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 下 → PASS
- C-3：`affects_files` 只有本工單（`_ct-workorders/**` 排除）→ not applicable
- C-2：工單無 `branch` 欄位；主 checkout 在 `main`
- `BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）；`BAT_REMOTE_TOKEN` 已設定；`CT_MODE=yolo`、`CT_INTERACTIVE=0`

### 開工檢查（任務指令 1）

- 整合 worktree（`D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`）`status --porcelain` 為空，detached 於 `f9ff5707`（上一次合併 T0993 的分支頭）。
- `ct/T0995` = `2f156c5f5969c06514df17f0b2bab397384f04b0` ✅
- `main` = `0baa6be6`；`git diff --name-only 5f7c41b0 main` 只有 `_ct-workorders/T0999-…`、`_bug-tracker.md`、`_decision-log.md`、`_tower-state.md`（全在 `_ct-workorders/**`）✅
- `ct-merge/T0995` 原本不存在 ✅

### 合併結果

- `git switch -c ct-merge/T0995 5f7c41b0…` → `git merge --no-ff -m "merge(ct): T0995 BUG-239 / BUG-240" ct/T0995`：exit 0，ort 自動合併 6 個同動檔（`CLAUDE.md`、`docs/agent-guide/antigravity-cli.md`、`electron/main.ts`、`electron/pty-manager.ts`、`electron/remote/headless-entry.ts`、`src/components/WorkspaceView.tsx`），**無衝突**。
- **merge commit**：`62b950d3c813343adda2e4d4378c214e37343a06`
- **parent1**：`5f7c41b009d3ceb14e9cd4039f2f9f146c5d35a3`（= `base_main_sha`）
- **parent2**：`2f156c5f5969c06514df17f0b2bab397384f04b0`（= `ct/T0995`）
- **validated_sha**：`62b950d3`（所有驗收都在 merge commit 上跑，跑之前 `git rev-parse HEAD` 已確認）
- 整合 worktree 停在 `ct-merge/T0995`（等塔台 ff；未 detach）。

### 驗收

| 項目 | 結果 | 證據 |
|---|---|---|
| 樹比對 | PASS | `git diff --name-only 5f7c41b0 62b950d3`（17 檔）與 `git diff --name-only 726266fe ct/T0995`（T0995 自己的變更，17 檔）逐行相同（`diff` exit 0）；T0995 分支沒有改 `_ct-workorders/**` |
| 範圍外檔案 | 1 檔，屬測試 | `src/utils/__tests__/control-tower-dispatch-env-bug240.test.ts`：T0995 `affects_files` 有 `src/**/__tests__/`，語意上涵蓋；BAT 的比對把它算成範圍外（工單 `related` 已記載）。純測試檔、不進產物，BUG-240 的 source guard 與 argv 測試 |
| 同動檔重點檢查 | PASS | 見下 |
| `npm ci` | PASS | exit 0，749 packages；`electron-winstaller` 的 install script 被擋（CLAUDE.md 記載的預期） |
| `npm run test:unit`（第一次完整執行） | PASS | Test Files 548 passed / 3 skipped（551）；Tests 9859 passed / 41 skipped（9900）；64.78 s；exit 0 |
| `npm run typecheck` | 0 | exit 0，無錯誤輸出 |
| `npm run typecheck:electron` | 0 | exit 0，無錯誤輸出 |
| `npx vite build` | PASS | exit 0 |
| 整合 worktree 驗收後乾淨 | PASS | `status --porcelain` 為空 |
| 主 checkout 髒檔與合併檔重疊 | 無重疊 | 主 checkout 只有本工單檔（`_ct-workorders/T0999-…`）是髒的，不在 17 個合併檔內 |

**同動檔重點檢查**（在 `62b950d3` 上 grep）：

- `src/components/WorkspaceView.tsx`：T0995 的 `controlTowerDispatchEnv(customEnv)` 兩處（L717、L739）在；T0993 的 agy 塔台入口（`agyTowerLaunchCommand` / `towerLaunchPrompt({ … agent: 'antigravity' })`，L28、L183–193、L967 `launchRole: 'tower'`）在。工單寫的「四個面板派工呼叫點」= `src/App.tsx` L1116、L1137（`controlTowerDispatchEnv(mergedEnv)`）＋ WorkspaceView 兩處，四處都在，與 `ct/T0995` 相同（測試檔的 source guard 數 App 2 / View 2）。
- `electron/pty-manager.ts`：T0995 `dropInheritedEnv`（deps L278、使用 L586）在；T0993 的 `agyOscEnv`（L653）、`AgyTurnMessageGate` / `decodeAgyTurnMessage`（L21、L518、L1698）、`agentMenuReady`（L1715）在。
- `electron/main.ts`：T0995 `claude-session-env` import（L94）、Terminal Server 啟動 env 去掉身分（L520–526）、`dropInheritedEnv: isClaudeSessionIdentityEnvKey`（L1371）在；T0993 的 `onAgyTurnMessage` → `offerAgyTurnMessage`（L1379）、`agyWritesOsc`（L1179、L1368）在。
- `electron/remote/headless-entry.ts`：T0995 `isClaudeSessionIdentityEnvKey` import（L84）與 `dropInheritedEnv: isHeadlessScrubbedEnvKey`（L408）在；T0993 `onAgyTurnMessage`（L1162）在。
- `CLAUDE.md`：相對 base 只多 T0995 的一句（「PTY env 唯一組裝點」那行補 BUG-239）；T0993 的 Antigravity P4 內容未動。
- `docs/agent-guide/antigravity-cli.md`：相對 base 只改〈已知限制〉的面板派工一行（刪除線＋BUG-240 已修），其他未動。

### 變更檔案

- 主 checkout：只有本工單檔。
- 整合 worktree：分支 `ct-merge/T0995` 新增 merge commit `62b950d3`（產品樹 = base + T0995 的 17 檔）。

### Commit 狀態

- 產品：merge commit `62b950d3`（整合 worktree，`ct-merge/T0995`）。
- 工單：`git commit --only _ct-workorders/T0999-merge-t0995-into-main.md`（主 checkout）。
- 未 ff `main`、未 push、未建 tag、未觸發 workflow、未刪分支；未執行 claude / agy、未跑實機或 W6。

### 偏差 / 遭遇問題

- 無。`test:unit` 執行時 stderr 有 `fatal: not a git repository`、`No such remote 'origin'`、jsdom canvas 未實作等訊息，屬既有測試雜訊，不影響結果（exit 0、無失敗）。

### 給塔台的後續

- 收單 SHA 比對：parent1 = `base_main_sha`；目前 `main`（`0baa6be6`）相對 parent1 只多 `_ct-workorders/**`，ff 前依 § 收單 SHA 比對五步第 5 步在整合分支再 `merge --no-ff main` 一次後 `--ff-only`。
- BUG-239 改到 Terminal Server / holder 啟動 env：W6（`windows-upgrade-acceptance.yml`）由塔台排 GitHub runner。

### 互動紀錄

- 無（yolo，未提問）。
