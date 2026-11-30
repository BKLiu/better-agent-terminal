---
schema_version: 1
schema_kind: workorder
id: T1018
title: "合併 `ct/T1017`（helper 派工的 agy Worker 縮圖讀 xterm 畫面）→ `main`，合併後跑完整驗證"
type: chore
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T08:56:11+08:00"
updated_at: "2026-11-30T09:05:14+08:00"
started_at: "2026-11-30T08:57:29+08:00"
completed_at: "2026-11-30T09:02:26+08:00"
kind: merge
merges:
  - "ct/T1017"
merge_mode: conflict
integration_worktree: 'D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal'
base_main_sha: 192e52b03fa80eb7e59cb1b27a434cd3c1a4710f
merge_target: main
depends_on: [T1017]
related:
  - "D617；T1017（`b2a5d5d4`，base `e05a21cf`）。`main` 自 base 只多了 `_ct-workorders/**`（`192e52b0`），BAT `--worktree-status` `conflicts: []`、`dirty: []`，但 `outOfScopeFiles` = `electron/preload.ts`、`src/types/electron.d.ts`（`onCreatedExternally` 的 info 型別各多一個選用欄位 `ptyAgentPreset`），塔台直接合併判準第 3 條不成立 → 模式 ②"
affects_files:
  - _ct-workorders/T1018-merge-t1017-into-main.md
renew_count: 0
session_ids:
  - "a80360a9-8395-4a39-a51e-2f09210a4ab8"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: fire-and-forget
memory_overrides:
  - "🔴 依 `merge-workorder.md` 模式 ②（`conflict`）與 § 共同護欄：只在整合 worktree 工作，合併分支 `ct-merge/T1017`（已存在就停下回報）。預期沒有衝突；若有衝突，照模式 ② 回報每個衝突檔的雙方意圖、解法、理由；超出衝突解決的情況回報 `PARTIAL`（建議模式 ③），不自行移植。"
  - "🔴 範圍外檔案：回報合併結果相對 `base_main_sha` 不在 T1017 `affects_files` 的檔案（`_ct-workorders/**` 不算）。預期正好是 `electron/preload.ts`、`src/types/electron.d.ts`；逐檔說明改了什麼、是否只有型別（不改執行期行為）。"
  - "🔴 不 ff `main`、不 push、不建 tag、不觸發 workflow；不刪分支；不 `--force` / `reset --hard` / rebase / `git stash`（含 `stash list`）/ `checkout -- <path>` / `restore`（L138）。主 checkout 只能寫本工單檔。Windows 的 git 指令一律加 `-c core.longpaths=true`。不執行 claude / agy、不跑 W6、不跑 e2e、不跑 `build:dir`。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T1018 — 合併 `ct/T1017` → `main`

## 背景

T1017（helper 派工的 agy Worker 分頁縮圖改讀 xterm 畫面）完成（`b2a5d5d4`，base `e05a21cf`）。`main` 只在 `_ct-workorders/**` 前進、沒有衝突，但改了 `affects_files` 以外的 2 個型別檔，依規則派本單以模式 ② 合併並跑完整驗證（D617）。

## 任務指令

1. 開工：整合 worktree 必須乾淨（目前 detached）。確認 `ct/T1017` = `b2a5d5d4178fc90b6991a4b5e6d5d9e6fc853560`；`main` 是 `base_main_sha` 或它之後只多了 `_ct-workorders/**`。不符就停下問塔台。
2. `git -C <整合 worktree> -c core.longpaths=true switch -c ct-merge/T1017 <base_main_sha>`。
3. `git -C <整合 worktree> -c core.longpaths=true merge --no-ff -m "merge(ct): T1017 helper-dispatched agy Worker thumbnails read the xterm screen" ct/T1017`。

## 驗收（跑在 merge commit，回報 SHA 與 parent1 / parent2）

- [ ] 樹比對：merge commit 對 `base_main_sha` 的差異 = T1017 的 12 個變更檔
- [ ] 範圍外檔案逐檔說明（預期 2 個，只有型別）
- [ ] 整合 worktree `npm ci`；`npm run test:unit` 第一次完整執行即綠（附數字）；`npm run typecheck` = 0；`npm run typecheck:electron` = 0；`npx vite build` exit 0
- [ ] 主 checkout 沒有髒檔與合併檔重疊

---

## 回報區

### 完成狀態

- **狀態**：`PARTIAL`。合併沒有衝突，樹比對、範圍外檔案、typecheck ×2、vite build、主 checkout 重疊檢查都通過。**只有一項沒過：「`npm run test:unit` 第一次完整執行即綠」**。第一次完整執行的測試全部通過，但 vitest 抓到 1 個 unhandled error，exit 1（見〈驗收〉）。
- 🔴 這不是模式 ② 「超出衝突解決」的 PARTIAL，**不建議改模式 ③**。剩下的只是塔台要做的判斷：這個已知的偶發錯誤要不要接受。第二次完整執行全綠。
- **session_id**：a80360a9-8395-4a39-a51e-2f09210a4ab8
- 開工 2026-11-30T08:57:29+08:00；完成 2026-11-30T09:02:26+08:00（皆取自系統）

### 落點檢查

- **結果**：`PASS`
- C-0：工單 `repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS（`CT_HOME` 未設定，不在 BAT worktree 內）
- C-1：工單在 `REPO_ROOT/_ct-workorders/` 之下 → PASS
- C-3：`affects_files` 只有 `_ct-workorders/**` → 不適用
- C-2：沒有 `branch` 欄位 → 不適用
- `BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）；`CT_MODE` = `yolo`

### 開工確認（任務指令 1）

- 整合 worktree `D:/ForgejoGit/@Gower_Labs/BMad-Guide/better-agent-terminal/.ct-integration/better-agent-terminal`：`status --porcelain` 為空，detached（原本在 `f0becfb7`，上一次 T1015 的合併）
- `ct/T1017` = `b2a5d5d4178fc90b6991a4b5e6d5d9e6fc853560` ✅
- `main` = `d1104c51`；`git diff --name-only 192e52b0 main` 只有 `_ct-workorders/T1018-…`、`_decision-log.md`、`_tower-state.md` ✅
- `ct-merge/T1017` 原本不存在 ✅

### 合併結果

- 分支 `ct-merge/T1017`（從 `base_main_sha` `192e52b0` 開出）
- `git merge --no-ff ct/T1017`：ort 策略，**沒有衝突**，所以沒有要列的衝突檔
- **merge commit**：`afc0b0e90a0405c7057ca5129e2aee3096f6205f`
- **parent1**：`192e52b03fa80eb7e59cb1b27a434cd3c1a4710f`（= `base_main_sha`）
- **parent2**：`b2a5d5d4178fc90b6991a4b5e6d5d9e6fc853560`（= `ct/T1017`）
- **跑驗收的 SHA**：全部是 `afc0b0e9`（每次執行前都用 `git rev-parse HEAD` 確認過），等於 merge commit
- 驗收跑完後整合 worktree `status --porcelain` 仍是空的

### 驗收

| 項目 | 結果 | 證據 |
|---|---|---|
| 樹比對 | ✅ PASS | `git diff --name-only 192e52b0 afc0b0e9` = 12 個檔，和 `git diff --name-only e05a21cf ct/T1017`（排除 `_ct-workorders/**`）逐字相同。`git diff ct/T1017 afc0b0e9` 只有 `_ct-workorders/T1017-…md`（`main` 那邊塔台收單時更新的版本），產品檔完全相同 |
| 範圍外檔案 | ✅ 2 個，只有型別 | 見下一節 |
| `npm ci` | ✅ exit 0 | 749 個套件 15 s；結尾有 `electron-winstaller` install script 被擋的警告，CLAUDE.md「npm 12 install scripts」節說明這是預期 |
| `npm run test:unit` **第一次** | ❌ **exit 1** | `Test Files 563 passed \| 3 skipped (566)`、`Tests 10017 passed \| 41 skipped (10058)`、**`Errors 1 error`**。內容：`Error: stream.push() after EOF`（`ERR_STREAM_PUSH_AFTER_EOF`），vitest 標示來源 `electron/remote/__tests__/headless-helper-capability.test.ts`，最後一個測試「server stop clears the registry; a restarted server accepts none of the old tokens」 |
| ↳ 單檔重跑（補充） | ✅ 3/3 | 每次都是 `Tests 30 passed (30)`，exit 0 |
| ↳ `npm run test:unit` 第二次（補充） | ✅ exit 0 | 563 passed \| 3 skipped；10017 passed \| 41 skipped；沒有 unhandled error |
| `npm run typecheck` | ✅ 0 | exit 0 |
| `npm run typecheck:electron` | ✅ 0 | exit 0 |
| `npx vite build` | ✅ exit 0 | 第二次完整測試之後跑（避免和測試同時讀寫 `dist*`） |
| 主 checkout 沒有髒檔與合併檔重疊 | ✅ PASS | 主 checkout `status --porcelain` 只有本工單檔，跟 12 個合併檔沒有重疊 |

**第一次執行的錯誤和本次合併的關係**：`headless-helper-capability.test.ts` 和它測的 remote / headless 程式碼都不在 T1017 的 12 個檔內。同樣的錯誤以前出現過：T0986 回報區記了同一個檔、同一個測試名稱的 `ERR_STREAM_PUSH_AFTER_EOF`（單跑 5/5 通過），T1015 和決策日誌記了 `headless-orphan-pty.test.ts` 的同類錯誤，決策日誌當時記「下次日誌清查時觀察」，沒有開 BUG。目前只有這些間接證據顯示它和本次合併無關；我沒有在 base（`192e52b0`）上跑完整套件做對照（會改動整合 worktree 的狀態，也不在本單範圍）。

### 範圍外檔案

合併結果相對 `base_main_sha` 的變更裡，不在 T1017 `affects_files` 內的檔案（`_ct-workorders/**` 不算），跟預期一樣正好 2 個：

1. **`electron/preload.ts`**：`electronAPI.terminal.onCreatedExternally` 的 `callback` 參數型別和 `handler` 的 `info` 型別各多一個選用欄位 `ptyAgentPreset?: string`（同一行內聯的物件型別，改了 2 行）。執行期程式碼沒有變：handler 照舊把 `info` 原樣交給 `callback`，`ipcRenderer.on` / `removeListener` 不變。型別拿掉之後，產出的 JS 和改之前一樣。
2. **`src/types/electron.d.ts`**：`ElectronAPI` 宣告裡的 `onCreatedExternally` 型別多同一個選用欄位 `ptyAgentPreset?: string`（1 行）。這是 `.d.ts`，沒有執行期程式碼。

兩個檔都只有型別。真正帶這個欄位的是主行程 `electron/terminal-command-handlers.ts`（在 `affects_files` 內），由 renderer `workspace-store.ts` 讀取。

### 變更檔案

- 主 checkout：只有本工單檔
- 整合 worktree：分支 `ct-merge/T1017` 上的 merge commit `afc0b0e9`（沒有其他 commit、沒有未提交的變更）

### 遭遇問題

- 第一次完整單元測試有 1 個 unhandled error（見〈驗收〉），驗收第 3 項的「第一次完整執行即綠」因此沒過。我照實寫 `PARTIAL`，沒有用第二次的結果取代第一次。

### 後續建議

1. 塔台判斷：如果接受這個偶發錯誤（第二次全綠、單檔 3/3、和合併的檔無關），可以把本單收成 `DONE` 再進斷點 E。不論怎麼判，因為有範圍外檔案，依模式 ② 的 yolo 規則都要在斷點 E 暫停。
2. `ERR_STREAM_PUSH_AFTER_EOF` 已經在 3 張工單（T0986、T1015、T1018）的完整執行中出現，跨了 2 個 headless 測試檔。建議開 BUG 追蹤：完整平行執行時某個 socket 或 pipe 在 EOF 之後還被 push。與其等日誌清查再看，不如現在開單。

### 互動紀錄

- [08:57] 開工，yolo、`CT_INTERACTIVE` 已設定；不需要問塔台
- [09:00] 第一次完整 `test:unit` exit 1（1 個 unhandled error）→ 查過以前的工單，是已知的偶發錯誤 → 補做單檔重跑 ×3 和第二次完整執行，兩者都綠 → 狀態寫 `PARTIAL`，交給塔台判斷


### 塔台收尾補記（2026-11-30 09:05）

- 判定：接受第一次完整執行的 unhandled error 為既有偶發（`ERR_STREAM_PUSH_AFTER_EOF`，第三次出現；第二次完整執行全綠、單檔 3 / 3；`headless-helper-capability.test.ts` 與被測程式不在 T1017 的 12 個檔內）。其餘驗收全過 → 本單改 `DONE`（D618）。
- 偶發錯誤另開 BUG-249 → T1020 修正（不影響本單）。
- 範圍外檔案 2 個（只有型別）→ 依模式 ② yolo 規則，ff 前斷點 E 問使用者（U-116）。
