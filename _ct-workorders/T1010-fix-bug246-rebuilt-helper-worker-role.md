---
schema_version: 1
schema_kind: workorder
id: T1010
title: "修 BUG-246：helper 派工的 Worker 分頁在 PTY 已不在而重建時不得拿塔台權杖（沿用 T1007 的再綁 / 受限機制；先實測重現）"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-29T23:19:03+08:00"
started_at: "2026-11-29T23:26:02+08:00"
updated_at: "2026-11-29T23:48:24+08:00"
completed_at: "2026-11-29T23:48:24+08:00"
session_ids:
  - "5cf0650f-4ef6-400b-bdde-16e92298b653"
target_version: "`0.8.1-pre.8`（U-107：A，D593）"
depends_on: [T1009]
related:
  - "BUG-246；BUG-245 / T1007（`electron/panel-worker-role.ts` `decideRebuiltPanelWorkerRole` / `applyPanelWorkerRole`、`restricted` 角色、`pty:create` 的 `panelWorker`、`panelWorkerCreateFields`；D590 Q-3：A）；T1003〈權杖角色〉①"
  - "T0575 / T0576（權杖存檔、PTY 仍在跑時沿用）、T0535 / T0537（Worker 歸屬 `withSavedWorkerOwnership`、`BAT_TOWER_TERMINAL_ID` 存在 `customEnv`）、T0578（Recovery）、T0704（server recovery 重建）、T1006（fresh-start）"
affects_files:
  - _ct-workorders/T1010-fix-bug246-rebuilt-helper-worker-role.md
  - _ct-workorders/BUG-246-rebuilt-helper-worker-gets-tower-token.md
  - electron/panel-worker-role.ts
  - electron/handlers/pty.ts
  - electron/pty-manager.ts
  - electron/main.ts
  - electron/worker-ownership.ts
  - electron/remote/helper-capability.ts
  - electron/remote/headless-entry.ts
  - electron/
  - src/lib/
  - src/stores/workspace-store.ts
  - src/components/WorkspaceView.tsx
  - src/types/
  - electron/__tests__/
  - electron/remote/__tests__/
  - src/**/__tests__/
  - e2e/
  - docs/agent-guide/
  - CLAUDE.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 開工時機：T1009（`ct/T1007` 合併）已進 `main` 才派；base = 派工當下的 `main`。只在 `ct/T1010` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-246（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。"
  - "🔴 先實測重現（隔離 BAT 實例 `--runtime=e2e-…`、隔離 userData；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime；從 Git Bash 啟動驅動前 `unset ORIGINAL_PATH`）：一個已宣告塔台（raw command 分頁跑 `--set-role tower --bat-contract 2`）以 helper 派工開 Worker（假 agent 即可）→ 記 log `[helper-cap] issued` 的角色 → 讓 Worker 的 PTY 結束後重建，至少三種：① 分頁內程式結束後按 ⏻（`pty.restart` / `restartOrCreatePty` 走 create 的情況）；② BAT 重開且 Terminal Server 已不在（還原時 `pty:create`）；③ Terminal Server 當機 recovery 重建（T0704，記錄現況即可）。每種記錄重建後的角色與 `BAT_TOWER_TERMINAL_ID`。沒重現的路徑寫證據。"
  - "🔴 修法：沿用 T1007 的 `decideRebuiltPanelWorkerRole` 規則（存的綁定塔台仍在執行、仍是已宣告塔台、同一工作區 → 再綁；否則 → `restricted`；🔴 絕不升成 tower）。helper Worker 的「是 Worker」與「綁哪個塔台」只來自 BAT 自己存的分頁資料（例如 T0537 已存的歸屬 / `customEnv.BAT_TOWER_TERMINAL_ID`、或與 T1007 `panelWorker` 同形的欄位），🔴 不接受 helper / renderer 請求參數宣告角色；判定唯一實作（與 T1007 共用或合併，不在呼叫點內聯）。🔴 PTY 仍在跑的接回（T0576 沿用存檔權杖）、T1007 的面板 Worker、一般分頁（tower）、helper 派工的首次建立都不變。若 ③ recovery 重建目前就保留角色，不改；若會變 tower，一併修。"
  - "🔴 一併處理 T1009 的觀察（D594）：`electron/handlers/pty.ts` `pty:create` 在 `whenCreatesReleased`（hold 放行）**之前**就以 `decideRebuiltPanelWorkerRole` 決定角色。View → Reload 後（T1006 從 `did-start-loading` 起 hold）已存的 panel Worker 分頁送 `pty:create` 時，`listDeclaredTowers` 讀到舊 server 上仍宣告中的塔台 → 判成綁 `<X>`；使用者選「重新開始」後所有 PTY 結束、塔台以同 id 重建但宣告不還原，Worker 卻已綁 `<X>`（依 D590 Q-3：A 應為 restricted）。把角色判定移到 hold 放行之後（panel Worker 與本單的 helper Worker 同一個時間點），加測試（reload →「重新開始」後再判定）；🔴 「絕不升成 tower」不變。"
  - "🔴 不變式：Terminal Server / PTY holder 預期不動（`electron/terminal-server/`、`scripts/pty-holder.cjs`、`build/installer.nsh`）；若必須動，停下問塔台（holder key → W6）。契約（PLAN-041 `--close-worker`、T0583、T0600、T0607、T0562、PLAN-068、PLAN-071）的 channel、參數、輸出、exit code 不得改；只做相加。重建後被再綁的 Worker 仍可被該塔台 `--close-worker`（歸屬不變）。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。新增測試：helper Worker 重建的角色表（塔台仍在 → 再綁；塔台不在 / 未宣告 / 別工作區 → restricted；從不 tower）、請求參數無法影響、存檔往返、舊存檔（沒有新欄位）行為。隔離實例實測修正前後對照（上面三種路徑）。e2e：跑 `e2e/t1006-reload-fresh-start.spec.ts` 與 Recovery 相關既有 spec（t0578 / t0580 / t0704）確認不回歸。"
  - "🔴 不回歸（R-G003）：T0575 / T0576 / T0535 / T0537 / T0578 / T0704 / T1006 / T1007 逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 BUG 單：重現並修好 → BUG-246 改 FIXED 並附 commit；沒重現 → 附證據、狀態留給塔台。`_bug-tracker.md` 由塔台更新。文件：`docs/agent-guide/remote-tower-notify.md`（權杖生命週期）、`worker-tab-recycle.md`（重建後的歸屬）；CLAUDE.md「遠端 Tower 通知」節補一句（T0595，標題不改；盡量精簡）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫帳號、email、權杖、家目錄真實路徑（寫 `<使用者資料夾>`）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1010 — 修 BUG-246：重建的 helper Worker 分頁不得拿塔台權杖

## 背景

T1007 修了「▶ 執行」開的 Worker 拿塔台權杖（BUG-245），並為面板 Worker 的重建定了規則（D590 Q-3：A）。helper 派工的 Worker 在 PTY 已不在而重建時，`BAT_TOWER_TERMINAL_ID` 不見 → 發 tower 權杖（BUG-246，程式推論）。使用者 U-107：A，併入 `0.8.1-pre.8`。

## 範圍

- 實測重現三種重建路徑；沿用 T1007 規則修正；測試與文件。

## 不做

- 改 T1007 的面板 Worker 規則、一般分頁、PTY 仍在跑的接回、Terminal Server / holder、發版。

## 驗收

- [ ] 三種重建路徑修正前 / 後的角色對照（證據）
- [ ] 判定唯一實作、請求參數無法影響、絕不升 tower
- [ ] unit / build / 兩個 typecheck 全綠；e2e t1006 / Recovery 既有 spec；〈相關通過案例〉
- [ ] BUG-246 狀態；docs / CLAUDE.md；確認沒動 Terminal Server / holder

---

## 回報區

### 完成狀態

- **狀態**：DONE（BUG-246 改 FIXED）
- **完成時間**：2026-11-29T23:48:24+08:00
- **session_id**：5cf0650f-4ef6-400b-bdde-16e92298b653
- `branch`：`ct/T1010`
- `base_sha`：`6298f17dac57cd6f15afaabf43bd29b14c32db8b`
- `validated_sha`：`0140248d765428e4be11f01a3ecb2d548f8c16e9`
- `head_sha`：`0140248d765428e4be11f01a3ecb2d548f8c16e9`（= validated_sha）

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/`。C-3：`affects_files` 抽查路徑皆存在。C-2：無 `branch` 欄位。`CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1010`；`CT_MODE` = yolo。

### 實測重現（隔離實例，修正前 → 修正後）

新 e2e `e2e/t1010-rebuilt-helper-worker-role.spec.ts`（`--runtime=e2e-t1010-*`、隔離 userData，從 Git Bash 先 `unset ORIGINAL_PATH`；未碰安裝版 BAT 與它的 userData）。塔台是 raw 分頁跑 `--set-role tower --bat-contract 2`，以 `bat-terminal.mjs --notify-id … --skill ct-exec --workorder T1010` 派 Worker（自訂 CLI，不跑 LLM）。每條路徑記 `[helper-cap] issued: terminal=<worker> role=…` 與新 shell 的 `BAT_TOWER_TERMINAL_ID`：

| 路徑 | 修正前（base `6298f17d`，`T1010_EXPECT=bug`） | 修正後（`0140248d`） |
|---|---|---|
| 派工（首次建立） | `worker tower=<塔台>` | 同左（不變） |
| ③ 只殺 Terminal Server → T0704 recovery 重建 | `worker tower=<塔台>`，env 有塔台 id | 同左（本來就保留，未改） |
| ① shell `exit` 後 ⏻（`pty:restart` 找不到 instance → `pty:create`），塔台仍宣告中 | **`tower`**，env 沒有塔台 id | `worker tower=<塔台>`，env 有 |
| ② 退出時勾「同時停止 Terminal Server」、重開（還原分頁 `pty:create`；塔台新 PTY 未宣告） | **`tower`** | `restricted (tower-gone)`，env 沒有 |
| ④a 重開後重新宣告、Worker `exit` 後 ⏻ | **`tower`** | `worker tower=<塔台>` |
| ④ View → Reload → Recovery「重新開始」（D594） | **`tower`** | `restricted (tower-gone)`；日誌先 `[BUG-146] pty:create id=<worker> held…`，放行後才 `saved helper Worker → restricted (tower-gone)` |
| 最後塔台 `--close-worker T1010`（受限 Worker） | — | exit 0、`✓ Worker close scheduled`、分頁關閉（歸屬不變） |

- 修正前 ③ 第一次量測是排在 ① 之後（那時 Worker 已因 ① 變 tower，recovery 照樣保留 tower），所以把 ③ 移到 ① 之前重量：recovery 保留原本的 worker 角色，不是 bug 路徑。
- 證據日誌在本機 `%TEMP%\t1010-evidence\before.log` / `after.log`（e2e 輸出，不含權杖：runner 只記 `hasToken`）。

### 修法

- renderer：`panelWorkerCreateFields`（`src/lib/panel-worker.ts`）對有 T0537 歸屬（`towerTerminalId` + `workorder`）、不是面板 Worker 的分頁回 `helperWorker: { towerTerminalId }`；兩個既有呼叫點（還原 `createPtyWithReplay`、⏻ `restartOrCreatePty`）不用改。面板 Worker 照舊只帶 `panelWorker`。
- 主行程：`takeSavedWorkerFields` / `rebuiltWorkerCreateOptions`（`electron/panel-worker-role.ts`）——`panelWorker` 與 `helperWorker` 是同一個請求，同一個判定 `decideRebuiltPanelWorkerRole`（存的塔台仍在執行、仍已宣告、同工作區 → 再綁；否則 `restricted`）；`panelWorker` 兩者都帶時優先；`helperRole` 一律不收；`customEnv.BAT_TOWER_TERMINAL_ID` 一律被取代 / 移除。請求只能讓角色變小（不帶欄位 = 一般分頁 = 照舊），🔴 絕不升成 tower。
- D594：`electron/handlers/pty.ts` `pty:create` 改在 `create()` 裡（Recovery hold 放行之後）才判定，面板 Worker 與 helper Worker 同一個時間點。
- 不變：PTY 仍在跑的 ⏻（`pty:restart` 沿用 `customEnv` / `helperRole`）、T0576 接回、T0704 recovery、一般分頁、helper 派工首次建立、T1007 面板規則；channel / 參數 / 輸出 / exit code 沒改，只多一個選用欄位。
- 🔴 沒動 `electron/terminal-server/`、`scripts/pty-holder.cjs`、`build/installer.nsh`（`git diff --name-only base..head` 已確認）。

### 變更檔案

- `electron/panel-worker-role.ts`、`electron/handlers/pty.ts`、`src/lib/panel-worker.ts`、`src/types/index.ts`（`CreatePtyOptions.helperWorker`）
- 測試：`electron/__tests__/panel-dispatch-t1007.test.ts`（新 describe「BUG-246 / T1010」4 例）、`src/lib/__tests__/panel-worker-helper-t1010.test.ts`（新，2 例）、`e2e/t1010-rebuilt-helper-worker-role.spec.ts`（新）
- 文件：`docs/agent-guide/remote-tower-notify.md`（角色表 restricted 列、權杖生命週期）、`docs/agent-guide/worker-tab-recycle.md`（新條目「重建後的權杖角色」）、`CLAUDE.md`「遠端 Tower 通知」節補一句（104,346 → 104,503 字，標題不改）
- 主 checkout：本工單、`BUG-246`（→ FIXED，附 commit 與實測表）

### 驗證

- `npm ci`（worktree）exit 0。
- `npm run test:unit` 在 head `0140248d` 第一次完整執行：**557 files passed / 3 skipped；9961 tests passed / 42 skipped**，exit 0。
- `npx vite build` exit 0；`npm run typecheck` = 0；`npm run typecheck:electron` = 0（都在 head）。
- 新單元測試涵蓋：角色表（塔台仍在 → 再綁；不在 / 未宣告 / 別工作區 / 空欄位 / 指向自己 → restricted；全部不是 tower；`isWorkerOf` 成立；執行中 ⏻ 沿用）、請求參數無法影響（env 塔台 id 被取代 / 移除、`helperRole` 不收、`panelWorker` 優先、非物件欄位 = 一般分頁）、D594（hold 中送出、放行前塔台結束 → restricted；放行前才宣告 → 綁定）、存檔往返（`addExternalTerminal` → save → load 仍帶 `helperWorker`）、舊存檔（沒有歸屬、只有工單號 → 不帶欄位）。
- e2e（隔離實例，需先 `npx vite build`）：`t1010-rebuilt-helper-worker-role` 修正後 1 passed（含 `--close-worker`）；不回歸 `t1006-reload-fresh-start`、`t0578-recovery-no-direct-shell`、`t0580-recovery-helper-dispatch`、`t0704-heartbeat-recovery`、`t0576-capability-persist-restart`、`t0537-worker-ownership-persistence`、`t0539-restart-exited-terminal` 一起跑 **17 passed**（6.4 分；t0576 control 情境的 `Invalid token` 是該測試預期）。注意：這批 e2e 在 commit 前的工作樹（內容與 `0140248d` 相同）上跑，同時段也跑了一次 unit。

### 相關通過案例判定（R-G003）

| 案例 | 判定 |
|---|---|
| T0575 / T0576 權杖存檔、Terminal Server 存活時接回沿用 | 不變：PTY 在跑時 `pty:create` 走冪等 SKIP，執行中程序的權杖不動；`t0576` e2e 2 例通過 |
| T0535 / T0537 `--close-worker`、已存歸屬 | 不變：歸屬仍來自已存分頁；`t0537` e2e 通過；T1010 e2e 受限 Worker 仍可被塔台 `--close-worker` |
| T0578 / T0580 Recovery hold、`RECOVERY_PENDING` | 不變：hold / 放行順序沒改，只把角色判定移進放行後的 `create()`；`t0578` / `t0580` e2e 通過 |
| T0704 server recovery 重建 | 不變（實測修正前後都保留角色）；`t0704` e2e 通過 |
| T1006 Reload →「重新開始」 | 不變：`t1006` e2e 通過；④ 確認 Worker 重建在 hold 放行之後 |
| T1007 面板 Worker（Q-3：A） | 規則不變；判定時間點改到 hold 放行後（D594，本單要求）；T1007 既有測試全數通過 |
| T0539 ⏻ 重啟已結束分頁 | 不變：`t0539` e2e 通過 |

### 行為差異與已知限制

- Terminal Server 存活時 BAT 重開（T0108 replay 重新註冊、instance 沒有 `customEnv`）：還原的 `pty:create` 現在會把判定結果（綁定的塔台 id 或 `helperRole: 'restricted'`）補進該 instance（T1007 的 SKIP 分支既有行為），執行中的程序不受影響；之後若在 PTY 仍在跑時 ⏻，新 PTY 用判定結果，而不是 T1010 前的 tower。
- 比 T1010 舊的 bat-server 忽略 `helperWorker`：遠端 Worker 重建照舊拿 tower（新 client + 新 server 才修正）。
- `_bug-tracker.md` 未改（留給塔台）。

### 遭遇問題

- 第一次 e2e 找不到 ⏻：隔離實例沿用系統語言，比照 T0539 在 spec 內設 `language: 'en'`。
- 〈塔台補充〉檢查只在填報前跑了一次（驗證前、產品 commit 前兩個節點漏跑）；那時工單沒有任何 `## 塔台補充（…）` 段落，不影響結果。
- Phase 1 的 IN_PROGRESS commit（`33481cc1`）在 frontmatter 檢查前送出（第一次檢查路徑寫錯）；之後以正確路徑檢查 PASS，內容未改。

### 互動紀錄

- 無塔台提問；無使用者介入。

### 後續建議

- 遠端：新 client 搭舊 bat-server 時 `helperWorker` 無效，發版說明可一句帶過；不需另開工單。
