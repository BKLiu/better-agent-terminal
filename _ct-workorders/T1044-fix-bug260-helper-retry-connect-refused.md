---
schema_version: 1
schema_kind: workorder
id: T1044
title: "修 BUG-260：升級空檔 helper 連線被拒時短暫重試（bat-notify 全部模式、bat-terminal `--close-worker` / `--answer`），exit code 與輸出契約不變"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-03T17:08:03+08:00"
started_at: "2026-12-03T17:10:21+08:00"
updated_at: "2026-12-03T17:31:07+08:00"
completed_at: "2026-12-03T17:31:07+08:00"
session_ids:
  - "69e1e40c-3245-4283-bf6e-96d532c4e74c"
depends_on: []
related:
  - "BUG-260；T1042〈調查結論〉5、〈改善計畫〉2；U-126：B（D681）"
  - "CLAUDE.md「遠端 Tower 通知」（helper 回應以 frame id 比對，BUG-114）、「Worker 問塔台」（`--ask` 失敗先 `question:cancel` 再 exit 1，T0716）、「Worker 分頁回收」（`--close-worker` exit code 契約）、「Windows PTY holder」；`docs/agent-guide/remote-tower-notify.md`、`docs/agent-guide/tower-questions.md`"
affects_files:
  - scripts/bat-notify.mjs
  - scripts/bat-terminal.mjs
  - scripts/_bat-connect-retry.mjs
  - scripts/build-server-bundle.mjs
  - package.json
  - scripts/__tests__/
  - tests/bat-notify-submit.test.mjs
  - docs/agent-guide/remote-tower-notify.md
  - docs/agent-guide/tower-questions.md
  - CLAUDE.md
  - _ct-workorders/T1044-fix-bug260-helper-retry-connect-refused.md
  - _ct-workorders/BUG-260-helper-connect-refused-during-upgrade.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1044` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-260（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1045 同時在跑（改 `electron/logger.ts` / `electron/main.ts` / `electron/handlers/pty.ts`），本單不改那些檔。"
  - "🔴 範圍：只在「TCP 連線沒建立起來」（`ECONNREFUSED` 等，T1042 實測 `durationMs` 4–8 ms）時重試；連上之後的任何失敗（auth 拒絕、invoke 回錯、逾時、`NOT_FOUND`…）照舊、**不重試**，確保同一則通知 / 答案不會送兩次。套用：`bat-notify.mjs` 全部模式（含 `--ask` / `--wait-answer` / `--cancel-question`）、`bat-terminal.mjs` 的 `--close-worker` 與 `--answer`。🔴 不套用：派工（create，BAT 重開後有 Recovery hold / `RECOVERY_PENDING` 規則）、`--set-role`、`--worktree-status`、查詢類、`bat-hook.mjs`（維持 1.8 s 時限與靜默失敗）、`bat-mcp.mjs`。"
  - "🔴 重試參數：總等待上限約 90 秒（涵蓋 T1042 實測最長 2.5 分鐘的大部分；超過照舊失敗），退避（例 1 → 2 → 4 → 8 s 封頂），常數集中在一處並註明 BUG-260；不新增環境變數、不新增命令列旗標（測試可經既有的測試注入方式縮短，不得為測試改產品常數的預設值以外的行為）。每次重試記一行到 helper 日誌（只記次數、等待、原因代碼，不記內容與權杖）。"
  - "🔴 契約不變：exit code、stdout、stderr 的最後判定行在「最後成功」與「最後仍連不上」兩種結果下都與現在逐字相同（例 `connect-failed` / `CONNECT_FAILED`）；`--ask` 失敗時先 `question:cancel` 再 exit 1 的規則不變；frame id 比對（BUG-114）不變。若需要共用模組（例 `scripts/_bat-connect-retry.mjs`），同步加進 `build.extraResources` 的 scripts filter 與 `serverBundleHelperScripts`（CLAUDE.md「Packaging / Release 前置檢查」helper bundle 規則），跑 `npm run verify:helpers`。"
  - "🔴 驗證：測試（新測試放 vitest 收得到的位置，D177）——假 server 先拒絕連線 N 次再接受 → 成功且只送一次；一直拒絕 → 在上限後以原本的輸出 / exit code 失敗；連上後 auth 拒絕 / invoke 錯誤 → 不重試；`--ask` 失敗路徑照舊。worktree `npm ci`；`npm run test:unit`（附數字）；`npm run test:legacy`（附數字，`tests/bat-*.test.mjs` 會跑到）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；`npm run verify:helpers`。🔴 不碰使用者的安裝版 BAT / userData；helper 測試設 `BAT_HELPER_LOG_DIR` / `BAT_USER_DATA` 到 temp。"
  - "🔴 不回歸（R-G003）：bat-notify / bat-terminal 既有測試（`bat-notify-questions`、`bat-terminal-answer`、`tests/bat-notify-*`、`tests/bat-terminal-*`、close-worker 相關）逐一核對，回報區列〈相關通過案例〉。docs 更新：`remote-tower-notify.md`（重試規則）、必要時 `tower-questions.md`；CLAUDE.md 若加一行，放在既有節內、不改 `##` 標題（T0595）。BUG-260 修好 → FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1044 — 修 BUG-260：升級空檔 helper 連線被拒時短暫重試

## 背景

PTY holder 保留（PLAN-065）讓 Worker 在升級時繼續跑；BAT 主行程停止到接回之間（約 25 秒～2.5 分鐘），RemoteServer 不在，helper 連線被拒。T1042：11-30 一個 Worker 的完成通知 `bat-notify` exit 1 `connect-failed`，塔台沒被叫醒。使用者 U-126：B（D681）。

## 驗收

- [ ] 連線被拒時重試（上限約 90 秒、退避），連上後的失敗不重試，同一則訊息不重送
- [ ] exit code / 輸出契約逐字不變；`--ask` 失敗路徑不變；派工 / `--set-role` / 查詢 / hook / MCP 不變
- [ ] 測試、unit / legacy / build / 兩個 typecheck / verify:helpers；〈相關通過案例〉；docs；BUG-260 狀態

## 塔台補充（執行中 #1）

> 2026-12-03 17:19（UTC+8）塔台補記。

- 第一次派工的 Worker 被**意外重開機**中斷（約 17:15）。worktree `ct/T1044` 保留了未提交的改動（8 個檔：`package.json`、`scripts/bat-notify.mjs`、`scripts/bat-terminal.mjs`、`scripts/build-server-bundle.mjs` 與 4 個 `scripts/__tests__/*`，共 +55 / −22），還沒有 commit。
- 重派的 Worker 先讀 `git diff` 判斷做到哪裡，從現場接著做；改動不合理就改，不必保留。`package.json` 的變更要確認是本單需要的（例如新 helper 檔加進打包清單），不是意外改到。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 待塔台決策

（無）

### 完成狀態

- **狀態**：DONE（BUG-260 → FIXED，附 commit）
- **落點檢查**：PASS — C-0 `repo: better-agent-terminal` = `basename "$CT_HOME"`（`better-agent-terminal`）；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `affects_files` 前 5 項（排除萬用字元與 `_ct-workorders/`）皆存在或祖先存在；C-2 無 `branch` 欄位。`CT_HOME` 已設定、`CT_WORKTREE_BRANCH` = `ct/T1044`、`BAT_WORKSPACE_ID` 已設定（只作證據）。
- **branch**：`ct/T1044`
- **base_sha**：`ad334ef654b0ea399f5bf6ae33c84f116250ce17`
- **validated_sha**：`faa12f8e908d553f976a5ff2796d5392ffb495ef`（commit 後在 HEAD 上重跑全部閘門；commit 前已以相同內容的工作樹跑過一次，結果相同）
- **head_sha**：`faa12f8e908d553f976a5ff2796d5392ffb495ef`
- **產品 commit**：`faa12f8e` fix(helpers): retry a refused RemoteServer connect for about 90 s (BUG-260, T1044)
- **session_id**：69e1e40c-3245-4283-bf6e-96d532c4e74c
- 這是重派（第一次派工的 Worker 被重開機中斷），從 worktree 留下的未提交改動接著做。

### 修法與理由

- **接手判斷**：第一次的 Worker 已完成：共用模組 `scripts/_bat-connect-retry.mjs`、兩支 helper 的接線、打包清單（`package.json` `build.extraResources` scripts filter、`serverBundleHelperScripts`）與 4 個既有測試的 helper 清單 6 → 7、mock 加 `port` / `authError` / `connections`。逐項核對後保留：`package.json` 的唯一變更就是 scripts filter 多 `_bat-connect-retry.mjs`（本單規定要加），不是意外改到。還沒做的：新測試、會因重試超時的既有測試、文件。
- **共用模組** `connectWithRetry(attempt, { delays, sleep, onRetry, onDone })`：每次嘗試都是新的 `MinimalWS` 連線；只有錯誤碼 `ECONNREFUSED`（TCP 沒建立，什麼都沒送）才等待後重試；其他錯誤（TLS / 指紋 / upgrade 被拒、連線逾時、`ECONNRESET`…）立即丟出。等待 1 → 2 → 4 → 8 s（封頂），總 90 s（15 次嘗試，常數 `CONNECT_RETRY_*` 集中在檔頭並註明 BUG-260）；用完後丟出**最後一次的原錯誤**，所以 helper 的 catch 區塊照舊印同一段 stderr、同一行 `<mode>: CONNECT_FAILED`、同一個 exit code 與 `exit` 日誌。不新增環境變數或命令列旗標。
- **套用範圍**：`bat-notify.mjs` 全部模式（main() 只有一個連線點，`--ask` / `--wait-answer` / `--cancel-question` / 一般通知共用）；`bat-terminal.mjs` 只有 `--close-worker` / `--answer` 帶預設等待，其他模式傳 `{ delays: [] }` = 只試一次，行為與修改前相同。`bat-hook.mjs`、`bat-mcp.mjs` 沒改。
- **為什麼不會重送**：重試只發生在 `connect()` 階段，auth 與 invoke 都在連線成功之後；連上後的任何失敗走原本的路徑，不回到重試。`--ask` 連上後 notify 失敗先 `question:cancel` 再 exit 1（T0716）不變；frame id 比對（BUG-114）不變。
- **日誌**：每次等待前 `connect-retry`（`mode` / `attempt` / `waitMs` / `code`），有重試時結束時一行 `connect-retry-end`（`attempts` / `waitedMs` / `result`）；不含內容與權杖（測試逐鍵檢查欄位）。
- **測試的縮短方式**：helper 是獨立程序、沒有測試注入點，又不得新增環境變數。新增測試專用 preload `scripts/__tests__/_fast-connect-retry-preload.mjs`（`node --import`，以 `module.registerHooks` 只把兩支 helper 的 `./_bat-connect-retry.mjs` 換成 shim，shim 重新匯出真模組、預設等待改 50 ms → 400 ms 封頂、總 3 s，呼叫端明確給的 `delays` 保留）。helper 與產品常數完全不動。`module.register()` 在 Node 26 會印 DEP0205 警告改變 stderr，所以用 `registerHooks`（Node ≥ 22.15；CI 是 Node 24）。

### 驗證

證據分道：source / 建置與測試。未做：實機升級（holder 保留）期間的端到端驗收（需要真的升級，見〈遭遇問題〉的後續）。

| 閘門 | 結果 |
|---|---|
| worktree `npm ci` | exit 0（只有既有的 `electron-winstaller` install script 被 `allowScripts` 擋的預期警告） |
| `npm run test:unit` | exit 0：578 files passed / 2 skipped；10220 tests passed / 43 skipped（HEAD `faa12f8e`，`dist-electron` 已建置；建置前那次 10215 passed / 48 skipped，差的 5 項是需要 dist 的打包測試） |
| `npm run test:legacy` | exit 0：33 files、472 tests passed、0 failed（`tests/bat-*.test.mjs` 5 檔由 vitest 收，已在 test:unit 跑過） |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0 errors |
| `npm run typecheck:electron` | 0 errors |
| `npm run verify:helpers` | exit 0：「the installer ships 7 runtime helper(s) listed by name, the same set as the server bundle, with a closed import set」 |
| 新測試 `scripts/__tests__/bat-connect-retry.test.mjs` | 23 / 23 passed（約 18 s） |

新測試涵蓋（對應〈驗證〉要求）：
- 模組：預設等待 `[1,2,4,8×10,3] s` = 90 s；只認 `ECONNREFUSED`；拒絕 2 次後成功（等待 2 次、回呼內容）；一直拒絕 → 用完所有等待後丟出**最後**一個原錯誤；其他錯誤（第一次或拒絕後）不重試；`delays: []` = 一次；回呼丟例外被吞掉。
- 假 server 先拒絕再接受（helper 記下第一筆 `connect-retry` 後才在同一埠啟動 mock）→ 成功、**只有 1 條連線、請求只送一次**：`bat-notify` 一般通知（`--submit`：`terminal:notify` / `pty:write` / `terminal:keypress` 各一次）、`--ask`、`--wait-answer`、`bat-terminal --close-worker`、`--answer`。
- 一直拒絕 → stderr 以正規式比對**整段**（`Error: Cannot connect to BAT RemoteServer (port N): connect ECONNREFUSED 127.0.0.1:N` ＋ `<mode>: CONNECT_FAILED`，一般通知沒有 mode 行）、stdout 空、exit 1、`exit` 日誌 `reason: connect-failed`、`connect-retry-end result: gave-up`：一般通知、`--ask`、`--cancel-question`、`--close-worker`、`--answer`。
- 連上後失敗不重試：auth 拒絕（bat-notify 與 close-worker 各 1 條連線、沒有 invoke、沒有 `connect-retry`）；invoke 回錯（close-worker / answer 各送一次）；`--ask` 重試成功後 notify 回 `false` → `question:ask` → `terminal:notify` → `question:cancel`、stderr 最後兩行 `ask: NOTIFY_STEP notify` / `ask: NOTIFY_FAILED`（T0716 不變）。
- 不重試的模式：`--set-role`、`--worktree-status`、派工（`--skill ct-exec --workorder`）對關閉的埠（且載入縮短 preload）→ exit 1、沒有任何 `connect-retry`、< 2.9 s。

### 相關通過案例

本單沒有客戶驗收案例表（〈相關通過案例〉段未列案例）；依 R-G003 逐一核對 bat-notify / bat-terminal 既有測試（全部在 test:unit / test:legacy 內通過，測試本身除下列 1 處外未改斷言）：

| 既有測試 | 判定 |
|---|---|
| `scripts/__tests__/bat-notify-questions.test.mjs`（--ask / --wait-answer / --cancel-question / usage） | 通過，未改 |
| `scripts/__tests__/bat-terminal-answer.test.mjs` | 通過，未改 |
| `tests/bat-notify-submit.test.mjs`、`tests/bat-notify-auth-reject.test.mjs` | 通過，未改 |
| `tests/bat-terminal-msys` / `-response-correlation` / `-workorder-id.test.mjs` | 通過，未改 |
| `electron/__tests__/bat-terminal-close-worker.test.ts` | 通過；「cannot connect → exit 1 CONNECT_FAILED」改以縮短 preload 執行（否則要等 90 s 而超過 20 s 時限），斷言不變並多驗 `connect-retry-end result: gave-up`；其餘案例未改 |
| `electron/__tests__/bat-terminal-set-role.test.ts`（含 no server → CONNECT_FAILED）、`bat-terminal-worktree-status.test.ts`、`bat-terminal-worktree.test.ts` | 通過，未改（這些模式不重試，仍一次就失敗） |
| `scripts/__tests__/bat-hook*.test.mjs`、`bat-mcp.test.mjs`、`bat-agy-plugin.test.mjs`、`bat-hooks-plugin.test.mjs` | 通過，未改（hook / MCP 沒改） |
| helper 清單相關：`server-bundle-helpers`、`verify-packaged-native`、`dev-deploy-headless`、`asar-runtime-deps` | 通過；前三個的清單 6 → 7 支（新 helper 列入打包，本單規定） |

### 檔案變更

產品（`ct/T1044`，commit `faa12f8e`）：
- `scripts/_bat-connect-retry.mjs`（新）：`connectWithRetry` / `connectRetryDelays` / `isConnectRefused`、常數 `CONNECT_RETRY_*`
- `scripts/bat-notify.mjs`：連線改經 `connectWithRetry`，`connect-retry` / `connect-retry-end` 日誌
- `scripts/bat-terminal.mjs`：同上，只有 `--close-worker` / `--answer` 重試，其他模式 `{ delays: [] }`
- `scripts/build-server-bundle.mjs`、`package.json`：`serverBundleHelperScripts` 與 `build.extraResources` scripts filter 加 `_bat-connect-retry.mjs`
- `scripts/__tests__/bat-connect-retry.test.mjs`（新）、`_fast-connect-retry-preload.mjs`（新）、`_fast-connect-retry-shim.mjs`（新）
- `scripts/__tests__/_question-mock-remote.mjs`：mock 的 `port` / `authError` / `connections`、`runHelper` 的 `nodeArgs`、`FAST_CONNECT_RETRY_NODE_ARGS`
- `scripts/__tests__/server-bundle-helpers.test.mjs`、`verify-packaged-native.test.mjs`、`dev-deploy-headless.test.mjs`：helper 清單 7 支
- `electron/__tests__/bat-terminal-close-worker.test.ts`：見〈相關通過案例〉（不在 `affects_files`，見〈遭遇問題〉）
- `docs/agent-guide/remote-tower-notify.md`：新增「連線被拒時短暫重試」條目（規則、範圍、日誌、唯一實作、測試方式）
- `docs/agent-guide/tower-questions.md`：helper 共通段落加一句重試說明（BAT 重開後問題照常 `lost`）
- `CLAUDE.md`：「遠端 Tower 通知（PLAN-036 K）」節內加一行（`##` 標題不動）

主 checkout：本工單、`BUG-260-helper-connect-refused-during-upgrade.md`（FIXED＋commit＋實機驗收方式）。`_bug-tracker.md` 未動（塔台更新）。

### 遭遇問題

- **範圍外的 1 個測試檔**：`electron/__tests__/bat-terminal-close-worker.test.ts` 不在 `affects_files`，但其「cannot connect」案例在重試後要等 90 s，必定超過 20 s 時限而失敗。本單〈驗證〉要求 test:unit 通過且 close-worker 相關測試逐一核對，因此只做最小改動（該案例加縮短 preload、多一個斷言），未改其他案例。
- **Node 26 `module.register()` 棄用警告**：第一版 preload 用 `module.register()`，Node 26 會在 stderr 印 DEP0205，讓「stderr 逐字相同」的測試失敗；改用 `module.registerHooks`（同步、在主執行緒）後解決。
- **後續（給塔台，未做）**：
  1. `scripts/verify-server-bundle.js` 對 tarball 的 helper 抽查清單（`bat-terminal` / `bat-notify` / `bat-mcp` / `_bat-cert` / `_bat-logger`）沒有 `_bat-connect-retry.mjs`（也沒有 `bat-hook.mjs`）；`verify-helper-bundle.js` 已對 `serverBundleHelperScripts` 做封閉 import 檢查，所以漏打包仍會在建置前被擋下，此處只是 tarball 層的第二道抽查，不在本單 `affects_files`。
  2. 實機驗收：下次升級（holder 保留）時，空檔內送通知的 Worker 的 `bat-scripts.log` 應有 `connect-retry` 與 `connect-retry-end result: connected`，塔台被叫醒。
  3. Windows 上被拒的連線本身可能耗時（T1042 實測本機 4–8 ms，所以總等待約 90 s；若某環境每次被拒要 1–2 s，總時間會多約 15–30 s）。

### 互動紀錄

- [17:20] 重派接手：讀到 `## 塔台補充（執行中 #1）`（開工時已在工單內，列為基準），依其指示先讀 `git diff` 判斷進度，保留第一次 Worker 的改動、確認 `package.json` 變更是本單需要的打包清單。
