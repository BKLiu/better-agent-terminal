---
schema_version: 1
schema_kind: workorder
id: T1009
title: "合併 `ct/T1007`（「▶ 執行」改由主機組命令＋BUG-245 受限 / 綁塔台 Worker 權杖）→ `main`，合併後跑完整驗證與 e2e t1006"
type: chore
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-29T23:16:30+08:00"
started_at: "2026-11-29T23:17:57+08:00"
updated_at: "2026-11-29T23:24:12+08:00"
completed_at: "2026-11-29T23:24:12+08:00"
target_version: "`0.8.1-pre.8`"
kind: merge
merges:
  - "ct/T1007"
merge_mode: mechanical
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 5b695717a4da5558ec006ebf0af42f65bf0e5966
merge_target: main
depends_on: [T1007]
related:
  - "D592；T1007（`318be854`，base `2d750231`）。`main` 自 base 併入 T1006（`ct-merge/T1006` → `8e43cba0`：`electron/main.ts`、`electron/pty-manager.ts`、4 個測試、e2e、docs、CLAUDE.md）。兩邊都動 `electron/main.ts`、`electron/pty-manager.ts`、CLAUDE.md（可能還有 `electron/__tests__/helper-capability-persist.test.ts`）；BAT `--worktree-status` `conflicts: []`；`outOfScopeFiles` 3 個 `src/utils/__tests__/` 檔屬 `affects_files` 的 `src/**/__tests__/`（status 比對不認 `**`），塔台判在範圍內"
affects_files:
  - _ct-workorders/T1009-merge-t1007-into-main.md
renew_count: 0
session_ids:
  - "de671629-b645-4a35-8f4a-63ac66851807"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ①（`mechanical`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1007`（已存在就停下回報）。衝突 → `merge --abort`，回報 `PARTIAL`（建議改模式 ②）。"
  - "🔴 合併後重點檢查：`electron/pty-manager.ts` 同時有 T1006 的 `cutOffServer` / `releaseServerForFreshStart` 與 T1007 的 `helperRole: 'restricted'`（create / restart / recovery 都帶）、`listDeclaredTowers`；`electron/main.ts` 同時有 T1006 的 `pendingRecovery.serverPid` / `waitForServerPidExit` / reload hold 與 T1007 的 `helperEnv(id, customEnv, { restricted })` 接線；特別確認 T1006 的 `cutOffServer` 路徑（fresh-start 釋放的 PTY）與 T1007 在 recovery 重建時帶 `helperRole` 的程式沒有互相遺漏。CLAUDE.md 三邊補句（T1003 / T1006 / T1007）都在。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
  - "🔴 e2e：merge commit 上 `npx vite build` 後跑 `npx playwright test e2e/t1006-reload-fresh-start.spec.ts`（隔離實例；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）；收尾確認本實例程序與 userData 全清。"
---

# T1009 — 合併 `ct/T1007` → `main`

## 背景

T1007（U-105：B＋BUG-245）完成（`318be854`，base `2d750231`）。期間 `main` 併入 T1006（產品前進，兩邊同動 `main.ts` / `pty-manager.ts`），依規則派本單合併並跑完整驗證。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T1007` = `318be854bfdaa3e1236f5f4f48a4e17cdf885db2`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1007 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T1007 panel dispatch via host builder and restricted / bound Worker tokens (BUG-245)" ct/T1007`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對 = T1007 的變更檔（兩邊同動的檔說明合併結果）；範圍外檔案說明
- [ ] 重點檢查（上列 memory_overrides 第 2 點）
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] e2e `t1006-reload-fresh-start` 9 / 9；收尾乾淨
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

### 完成狀態

- **狀態**：DONE（模式 ① `mechanical`，無衝突；驗收全綠）
- **完成時間**：2026-11-29T23:23:10+08:00
- **session_id**：de671629-b645-4a35-8f4a-63ac66851807

### 落點檢查

- **結果**：PASS
- C-0：frontmatter `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（`CT_HOME` 未設，非 worktree 派工）
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 只有本工單（`_ct-workorders/**` 排除）→ not applicable
- C-2：工單沒有 `branch` 欄位；主 checkout 在 `main`
- `BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（證據）
- `CT_MODE=yolo`、`CT_INTERACTIVE=0`；`BAT_REMOTE_TOKEN` 已設定

### 開工前提（任務指令 1）

- 整合 worktree `status --porcelain` 為空（detached 在 `8e43cba0`）
- `ct/T1007` = `318be854bfdaa3e1236f5f4f48a4e17cdf885db2` ✅
- `main` 開工時 = `f409fb74`，`5b695717..main` 只有 `_ct-workorders/**`（BUG-246、T1009、`_bug-tracker.md`、`_decision-log.md`、`_tower-state.md`）✅
- `ct-merge/T1007` 原本不存在 ✅

### 合併結果

- 分支：`ct-merge/T1007`（從 `base_main_sha` `5b695717a4da5558ec006ebf0af42f65bf0e5966` 開出）
- **merge commit**：`625d6b20db1bf110b51d389b90630ef25cd47618`
  - parent1 = `5b695717a4da5558ec006ebf0af42f65bf0e5966`（`base_main_sha`）
  - parent2 = `318be854bfdaa3e1236f5f4f48a4e17cdf885db2`（`ct/T1007`）
- ort 自動合併 `CLAUDE.md`、`electron/main.ts`、`electron/pty-manager.ts`，無衝突
- **validated_sha** = `625d6b20`（所有驗收都跑在 merge commit；整合 worktree 驗收前後 `status --porcelain` 皆為空）
- 收單提醒（SHA 比對第 5 步）：本單執行期間 `main` 又前進到 `cb31e93d`（`81dd6d75` 本單開工、`cb31e93d` U-107 / T1010 / D593），`5b695717..main` 仍只有 `_ct-workorders/**` → 依 `merge-workorder.md` 在整合分支再 `--no-ff` 併 `main` 一次後 ff 即可（產品樹相同）

### 樹比對

- `git diff --name-only --no-renames 5b695717 625d6b20`（39 檔）與 `git diff --name-only --no-renames 2d750231 ct/T1007`（39 檔）**完全相同** → 合併結果相對 `main` 的變更 = T1007 的變更檔
- `git diff --name-only ct/T1007 625d6b20` = T1006 那邊的檔（`main` 側）：`CLAUDE.md`、`electron/main.ts`、`electron/pty-manager.ts`、`docs/agent-guide/recovery-create-hold.md`、`docs/agent-guide/terminal-server-recovery.md`、`e2e/t1006-reload-fresh-start.spec.ts`、`electron/__tests__/{helper-capability-persist,holder-reattach,pty-manager-fresh-start-release,recovery-create-hold}.test.ts`，以及 `_ct-workorders/**`
- 兩邊同動的檔：`CLAUDE.md`、`electron/main.ts`、`electron/pty-manager.ts`（`electron/__tests__/helper-capability-persist.test.ts` 只有 `main` 側改，T1007 沒動）。逐檔比對 `-U0` 的增刪行：`diff 2d750231..5b695717` = `diff ct/T1007..merge`（`main` 側完整保留），`diff 2d750231..ct/T1007` = `diff 5b695717..merge`（T1007 側完整保留），三檔皆成立
- **範圍外檔案**：無。T1007 `--worktree-status` 列的 3 個 `src/utils/__tests__/` 檔依塔台判定屬 `src/**/__tests__/`，範圍內

### 重點檢查（memory_overrides 第 2 點）

- `electron/pty-manager.ts`：
  - T1006：`cutOffServer()`（`handleServerDeath` 與 `releaseServerForFreshStart` 共用）、`releaseServerForFreshStart()` 都在 ✅
  - T1007：`helperRole: 'restricted'` 在 `createWithResult`（server 路徑、direct node-pty、`child_process` fallback 三處 `instances.set` 都帶）、restart（`helperEnvFor(id, customEnv, helperRole)`、`existing.helperRole` 補設）、recovery 重建（`buildPtyEnv(… helperRole …)` 與 `helperEnvFor(id, customEnv, inst.helperRole)`）都帶；`listDeclaredTowers(workspaceId)` 在 ✅
  - 交互：recovery 重建（`handleServerDeath` → `cutOffServer` 之後）帶 `inst.helperRole`；fresh start（`releaseServerForFreshStart`）把該 server 的 PTY 全部 `recordExit` / `instances.delete` / `notifyPtyExit`，不重建，之後由 renderer 的 `pty:create` 重建，角色經 T1007 的 `panelWorker` → `decideRebuiltPanelWorkerRole` 重新判定（不沿用舊 `helperRole`，也不會升成 tower）。兩邊沒有互相遺漏 ✅（時序上的一個觀察見〈後續建議〉）
- `electron/main.ts`：T1006 的 `pendingRecovery.serverPid`（L345 / L705 / L2530）、`waitForServerPidExit`（L532、L5126）、reload hold（`did-start-loading` 的 `reloadHold`，L2485–L2538）、fresh start 呼叫 `ptyManager.releaseServerForFreshStart()`（L5119）都在；T1007 的 `helperEnv: (id, customEnv, envOpts) => buildLocalHelperEnv({ …, ...(envOpts?.restricted ? { restricted: true } : {}) })`（L1464–L1471）在 ✅
- `CLAUDE.md`：T1003（「Antigravity CLI」節 P3 的 BUG-242 / T1003 補句）、T1006（「Recovery 提示期間的 `pty:create`」節的 BUG-244 / T1006 段）、T1007（P3 與「遠端 Tower 通知」節兩處）三邊補句都在 ✅

### 驗收結果（全部在 `625d6b20`）

| 項目 | 結果 |
|---|---|
| `npm ci`（整合 worktree） | exit 0，added 749 packages（`electron-winstaller` install script 被擋屬預期，見 CLAUDE.md「npm 12 install scripts」） |
| `npm run test:unit`（第一次完整執行） | ✅ exit 0：Test Files 556 passed / 3 skipped（559）；Tests 9956 passed / 41 skipped（9997）；64.36 s |
| `npm run typecheck` | ✅ 0（exit 0，無錯誤輸出） |
| `npm run typecheck:electron` | ✅ 0（exit 0，無錯誤輸出） |
| `npx vite build` | ✅ exit 0 |
| e2e `npx playwright test e2e/t1006-reload-fresh-start.spec.ts`（`unset ORIGINAL_PATH` 後從 Git Bash 啟動） | ✅ **9 / 9 passed**（1.8 m） |

- e2e 隔離：每輪 `launchIsolated` 以 `--runtime=e2e-t1006-<variant>-<round>-<ms>` 啟動（userData `BetterAgentTerminal-runtime-e2e-t1006-…`），不用預設 runtime、不碰安裝版 BAT
- 收尾：9 輪的 log 都有 `runtime userData removed: true` 與 `after teardown: servers [], shells []`，沒有 `alive after teardown: true`；事後 `%APPDATA%` 沒有 `*runtime-e2e-t1006*` 目錄，`Win32_Process` 沒有本實例的 electron / terminal-server 程序（只列到查詢指令自己的 bash / powershell）

### 主 checkout 髒檔

- 開工與收尾時 `git status --porcelain` 皆為空（只有本工單檔由本單 commit）→ 與合併檔（`changedFiles`）重疊為空 ✅

### 遭遇問題

- 無。合併無衝突，沒有修改任何產品檔。

### 後續建議

- **（觀察，未實測；建議併入 T1010 一起看）T1006 reload hold × T1007 `panelWorker` 判定時序**：`electron/handlers/pty.ts` `pty:create` 在進入 `whenCreatesReleased`（L134）**之前**就以 `decideRebuiltPanelWorkerRole` 決定角色（L112–L121）。View→Reload 後（T1006：從 `did-start-loading` 起 hold，PtyManager 仍連著舊 server、`instances` 還在），已存的 panel Worker 分頁送 `pty:create` 時，`listDeclaredTowers` 讀到的是舊 server 上仍宣告中的塔台 → 判成 `worker tower=<X>`；使用者若選「重新開始」，`releaseServerForFreshStart` 結束全部 PTY，塔台分頁以同 id 重建但宣告不還原（新 PTY），Worker 卻已用 hold 前的判定綁到 `<X>`。依 T1007 Q-3：A（「存的塔台仍在跑、仍是已宣告塔台才再綁」）此時應為 `restricted (tower-gone)`。🔴 不變式「絕不給塔台權杖」仍成立（拿到的是綁 `<X>` 的 worker 權杖），所以只是 Q-3 條件在這條路徑上判早了。可考慮把判定移進 `create`（hold 放行後才判）。T1010 會沿用 `decideRebuiltPanelWorkerRole` 並改到同一段，建議一併處理或另開 BUG。
- 塔台收單：`main` 已前進到 `cb31e93d`（只有 `_ct-workorders/**`），ff 前依 SHA 比對第 5 步在 `ct-merge/T1007` 再 `--no-ff` 併 `main`。

### 互動紀錄

- [23:17] 開工，`CT_MODE=yolo`、`CT_INTERACTIVE=0`；未向塔台或使用者提問。

### Commit 狀態

- 產品：本單不新增產品 commit；merge commit `625d6b20` 在整合 worktree 的 `ct-merge/T1007`（不 ff `main`、不 push、不建 tag、不刪分支）
- 工單：`81dd6d75`（開工）；收尾 commit 見本檔最後一次 commit（只含本工單檔）
