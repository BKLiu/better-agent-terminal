---
schema_version: 1
schema_kind: workorder
id: T1057
title: "Worker／塔台事件的音效與系統通知（參考外部 PR #26，改寫：yolo 判斷在 renderer、T0716 守門不改；預設關）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: L
created_at: "2026-12-06T21:05:41+08:00"
updated_at: "2026-12-06T22:20:35+08:00"
started_at: "2026-12-06T22:05:54+08:00"
completed_at: "2026-12-06T22:20:35+08:00"
session_ids:
  - "f3573551-df28-410f-af2a-62f44f9e0465"
depends_on:
  - T1053
related:
  - "研究 T1052〈PR #26〉單 C＋單 D；D701 / D705（U-134：D）"
  - "外部 PR `gowerlin/better-agent-terminal#26`（只當參考：`gh pr diff 26 -R gowerlin/better-agent-terminal`）"
  - "CLAUDE.md「Worker 分頁回收」（⚠️ / `?` / `✓` / `↻`、`workerAttention`、T0694 以 renderer 收到順序判斷）、「Worker 問塔台」（🔴 `terminal:notify` 不得寫 PTY，T0716 守門）、「塔台分頁標題」（`terminal:role-changed` 的 mode、T1025 `resend-tower-roles`）、「遠端 Tower 通知」（`HELPER_CHANNEL_ROLES`）"
affects_files:
  - src/lib/worker-alerts.ts
  - src/lib/alert-sound.ts
  - src/components/WorkerAlertsSection.tsx
  - src/components/SettingsPanel.tsx
  - src/stores/settings-store.ts
  - src/types/index.ts
  - src/types/electron.d.ts
  - src/locales/
  - src/App.tsx
  - electron/worker-alert-sound.ts
  - electron/main.ts
  - electron/preload.ts
  - electron/__tests__/
  - electron/remote/__tests__/
  - src/lib/__tests__/
  - src/components/__tests__/
  - docs/agent-guide/worker-alerts.md
  - docs/agent-guide/README.md
  - CLAUDE.md
  - _ct-workorders/T1057-feat-worker-tower-alerts.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依賴：T1053 合併進 `main` 之後才開工（同改 `electron/main.ts`、`src/types/index.ts`）。隔離：只在 `ct/T1057` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。"
  - "🔴 外部 PR #26 只當參考（D701）：不得 cherry-pick / merge / apply PR 的 patch，不在 PR 上做任何對外動作；不寫外部作者帳號（D176）；不留 `LocalTuning` 字樣。"
  - "🔴 功能（T1052）：三種提示各自可開關，**全部預設關**（關閉時使用者可見行為零變化）：① Worker 提問（等塔台 `?`，或自己分頁的 hook question / elicitation、codex input；不含 permission）；② 工單完成（ask：Worker 回報時；yolo：回報後塔台下一個回合結束時）；③ 塔台回覆（塔台回合結束，和 ② 的 yolo 驗證回合去重）。同類 2 s 內合併；yolo 等待 30 分鐘逾時。順序一律以 renderer 收到事件為準（T0694），🔴 不拿主行程時間比。內建 WebAudio 音（不加音檔資產）或自訂本機音檔、音量、試聽；「BAT 在前景時也提示」共用開關。只由持有該分頁的視窗提示（`ownsTerminalForCloseRequest`），detached 與主視窗不重複響。"
  - "🔴 改寫要點：yolo 判斷在 renderer 由 `terminal:role-changed` 的塔台宣告 mode（與 Worker 的 `CT_MODE` 對應資訊）取得；🔴 **不改** `terminal:notify` handler、不在 `terminal:notified` 加欄位、不改 `terminal-handlers.test.ts` 的 T0716 守門。不搬動 `App.tsx` 的 T1025 `resyncTowerRoles` effect。既有 Claude 面板通知（`notifyOnComplete` 等）不改行為，UI 說明兩套的差別。"
  - "🔴 主行程 IPC 只在本機：`ipcMain.handle`（不經 `registerHandler`、不進 `PROXIED_CHANNELS`、不進 `HELPER_CHANNEL_ROLES`），`proxied-channels-binding` 測試確認。讀音檔白名單：只讀 settings 裡存的路徑或經選檔對話框選過的路徑（存 `<userData>/` 下的清單，上限筆數），絕對路徑 `path.resolve` 後全等、副檔名 wav / mp3 / ogg / m4a、`isFile()`、≤ 5 MB（讀前讀後各檢一次）。模組不在 import 期取 userData。通知文字與日誌只含分頁 id、工單編號、塔台分頁標題，不含問題 / 回報內容（D155 / T0607）。"
  - "🔴 Settings 四件組可能和 T1056、#25 B 單同時改，只在自己的區塊插入。三語 locales；Settings → 通知新增區塊。"
  - "🔴 驗證：單元測試（tracker 三種事件、ask / yolo、去重、合併視窗、逾時、只由持有視窗提示、關閉時零動作；音效白名單與大小；Settings 區塊）；worktree `npm ci`；`npm run test:unit`（附數字，含 T0716 守門**不改**仍通過）、`npm run test:legacy`；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；〈相關通過案例〉。〈待實機驗收〉：本機、遠端視窗、detached 視窗各一次（ask / yolo 塔台、Worker 提問、塔台回合結束、前景 / 背景）。"
  - "🔴 文件：新增 `docs/agent-guide/worker-alerts.md`＋索引；CLAUDE.md 新小節（用途、預設關、IPC 只在本機且不進 `HELPER_CHANNEL_ROLES`、通知與日誌不含內容、T0716 不改、唯一實作位置；8～10 行，T0595）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push。禁止 `git stash` / `git reset` / `git checkout -- <path>` / `git restore`；維持 LF；長內容用 Write / Edit。收單前 worktree `status --porcelain` 為空。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`。"
---

# T1057 — Worker／塔台事件的音效與系統通知

## 背景

外部 PR #26：多分頁或離開 BAT 時，Worker 提問、工單完成、塔台回覆容易漏看。T1052 判定需求合理、PR 的事件模型與白名單讀檔可參考，但它為了判斷 yolo 改了 `terminal:notify` handler 與 T0716 守門測試，要改寫成 renderer 自己判斷。U-134 選了 D（D705）。

## 驗收

- [ ] 三種提示、預設全關、只由持有分頁的視窗提示
- [ ] `terminal:notify` 與 T0716 守門不改；IPC 只在本機；讀音檔白名單
- [ ] 單元測試、`test:unit` / `test:legacy`、`vite build`、兩個 typecheck = 0、〈相關通過案例〉
- [ ] 三語文字、docs＋CLAUDE.md；〈待實機驗收〉

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE（Worker 範圍的驗收全數通過；〈待實機驗收〉留給使用者）
- **session_id**：f3573551-df28-410f-af2a-62f44f9e0465
- **branch**：`ct/T1057`
- **base_sha**：`3193d60e8ec9f58c863f4d116c7d2b10d1aa851f`
- **validated_sha**：`eb2c86233881a8b9a1c7dd4999e5f2f6098353e3`
- **head_sha**：`eb2c86233881a8b9a1c7dd4999e5f2f6098353e3`（= validated_sha）
- **產品 commit**：`15fe461c` feat（功能本體）、`eb2c8623` style（還原 `src/types/index.ts` 一行註解的對齊空白，見〈偏差〉）

### 落點檢查

- 結果：**PASS**
- C-0：`repo` = `better-agent-terminal`；`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單位於 `$CT_HOME/_ct-workorders/` → PASS
- C-3：`affects_files` 前 5 筆可測項中新檔（`src/lib/worker-alerts.ts` 等）的上層 `src/lib/` 存在 → present（C-0 已 PASS，資訊性）
- C-2：工單沒有 `branch` 欄位 → 不適用；`CT_WORKTREE_BRANCH` = `ct/T1057`
- `CT_HOME` = 主 checkout（`…/better-agent-terminal/better-agent-terminal`）；`BAT_WORKSPACE_ID` 存在（只記錄）
- 依賴：T1053 已在 base（`git branch --contains` 含 `main` / `ct/T1057`）；worktree 依 CLAUDE.md 跑 `npm ci`（exit 0）

### 結果摘要

Settings → 通知新增「Worker／塔台提示」區塊，三種提示各自可設音效（關閉／雙音／單音（WebAudio 合成）／自訂音檔）、音量、試聽、系統通知，另有共用「BAT 在前景時也提示」。**全部預設關**：設定不存在或格式不對 → 全關；關閉的種類不呼叫任何 IPC、不寫日誌（`WorkerAlertController` 先看設定）。

| 種類 | 觸發 |
|---|---|
| ① Worker 提問 | Worker 分頁 attention 進入 `tower`／`pendingQuestions > 0`／hook `question`・`elicitation`／codex `input`（不含 `permission`）；舊 CT `T#### 提問` notify。結構化 `--ask` 的 notify 交給隨後的 attention 變化 |
| ② 工單完成 | 塔台沒宣告 yolo（B.1）：Worker 回報時；塔台宣告 yolo（B.2）：回報之後**開始**的塔台回合結束時（回報當下正在跑的回合不算），30 分鐘內沒有就放棄 |
| ③ 塔台回覆 | 塔台分頁回合結束（`busy` true → false），觸發 B.2 的那個回合不重複提示 |

PR #26 的改寫要點：

- **yolo 在 renderer 判斷**：`WorkerAlertTracker.onRoleChanged` 記下 `terminal:role-changed` 的 `mode`（主行程記錄的塔台宣告，T1025 resync 也會重送）。🔴 `terminal:notify` handler、`terminal:notified` payload、`terminal-handlers.test.ts` 的 T0716 守門**都沒改**（`git diff 3193d60e..HEAD -- electron/handlers/terminal.ts electron/__tests__/terminal-handlers.test.ts electron/terminal-command-handlers.ts electron/remote/path-aware-channels.ts` 為空），另以 source guard 確認 `electron/handlers/terminal.ts` 沒有 `towerYolo`。
- 順序以本視窗收到事件為準（T0694），只用 renderer 自己的單調時鐘量 2 s 合併與 30 分鐘逾時；不拿主行程時間比。
- 只由持有分頁的視窗提示（`ownsTerminalForCloseRequest`）：①、B.1 看 Worker 分頁，B.2、③ 看塔台分頁；每個視窗都追蹤事件、只有持有的視窗執行，detached 與主視窗不重複響。
- T1025 `resyncTowerRoles` effect 沒有搬動；新 effect 放在它**之前**（自己的監聽，既有 handler 不改）。
- 主行程 IPC `worker-alert:select-sound` / `read-sound` / `notify` / `has-focused-window` 全部 `ipcMain.handle`，不經 `registerHandler`、不進 `PROXIED_CHANNELS`、不進 `HELPER_CHANNEL_ROLES`（`proxied-channels-binding.test.ts` 新測試）。
- 讀音檔白名單（`electron/worker-alert-sound.ts`）：只認本機 settings.json 的 `customSoundPath` 或選檔對話框選過的路徑（`<userData>/worker-alert-sounds.json`，最多 20 筆）；`path.resolve` 後**完全相等**（PR 在 Windows 不分大小寫，本單改成全等）；wav / mp3 / ogg / m4a；`isFile()`；≤ 5 MB，`stat` 時與讀完後各檢一次；失敗都是回傳值，日誌只記原因代碼。模組不 import electron、不在 import 期取 userData。
- 通知標題＝工單編號、內文＝塔台分頁標題；日誌 `[worker-alert] …` 只記種類、mode、分頁 id、工單編號、音效種類。PR 的 `LocalTuning` 字樣、外部作者帳號都沒有帶進來；沒有 cherry-pick / apply PR patch，沒有對 PR 做任何動作（只以 `gh pr diff 26 -R gowerlin/better-agent-terminal` 唯讀參考）。
- 既有 Claude 面板通知（`notifyOnComplete` / `notifySound` / `notifyOnlyBackground`）程式與字串都沒改；新區塊的說明寫明「與上方 Agent 通知分開，上方只作用於 Claude Agent 面板」。

### 變更檔案

新增：
- `src/lib/worker-alerts.ts`（設定正規化、`WorkerAlertTracker`、`WorkerAlertController`；純函式）
- `src/lib/alert-sound.ts`（`runWorkerAlert`、`playWorkerAlertSound`，WebAudio 內建音、自訂音以 Blob URL 播）
- `electron/worker-alert-sound.ts`（白名單讀檔、`PickedWorkerAlertSounds`）
- `src/components/WorkerAlertsSection.tsx`
- `docs/agent-guide/worker-alerts.md`
- 測試：`src/lib/__tests__/worker-alerts.test.ts`、`src/lib/__tests__/alert-sound.test.ts`、`electron/__tests__/worker-alert-sound.test.ts`、`src/components/__tests__/worker-alerts-section.test.tsx`

修改：
- `electron/main.ts`（`registerLocalHandlers` 內 4 個 `ipcMain.handle`＋import）
- `electron/preload.ts`、`src/types/electron.d.ts`（`workerAlert` namespace）
- `src/types/index.ts`（`AppSettings.workerAlerts`）、`src/stores/settings-store.ts`（`getWorkerAlerts` / `setWorkerAlertConfig` / `setWorkerAlertsAlsoWhenFocused`）
- `src/components/SettingsPanel.tsx`（通知區塊最後插入 `<WorkerAlertsSection>`，只在自己的位置插入）
- `src/locales/en.json` / `zh-TW.json` / `zh-CN.json`（`settings.workerAlerts.*`，只新增）
- `src/App.tsx`（import＋新 effect）
- `electron/remote/__tests__/proxied-channels-binding.test.ts`（新增 worker-alert 只在本機的測試）
- `electron/__tests__/tower-role-restore.test.ts`（T1025 source guard 的 `onRoleChanged` 數量 2 → 3，見〈偏差〉）
- `docs/agent-guide/README.md`（索引一列）、`CLAUDE.md`（新節「Worker／塔台提示（T1057）」5 行，放在「塔台等使用者回答時保留 Worker 通知」之前）

### 驗證

全部在 `eb2c8623`（= head）執行：

| 閘門 | 結果 |
|---|---|
| `npm ci`（worktree） | exit 0 |
| `npm run test:unit` | exit 0；Test Files 599 passed / 2 skipped（601）；Tests 10515 passed / 43 skipped（10558）；0 failed。含 `electron/__tests__/terminal-handlers.test.ts`（T0716 守門，**未改**）通過 |
| `npm run test:legacy` | exit 0；files 33 passed, 0 failed / 33；tests 472 passed, 0 failed |
| `npx vite build` | exit 0 |
| `npm run typecheck` | exit 0，error TS 0 |
| `npm run typecheck:electron` | exit 0，error TS 0 |

新測試（6 檔、85 個，與既有守門一起單獨跑也全過）涵蓋：設定正規化與預設全關；① 進入等待才提示、permission 不算、舊 CT `提問`、`--ask` 交給 attention；② B.1、yolo 由 role-changed `mode` 決定（ask／無 mode／非 tower／exit 都是 B.1）、B.2 只算回報後開始的回合、多份回報合成一則、30 分鐘逾時、塔台結束丟棄；③ 與 B.2 去重；2 s 合併；控制器只由持有視窗執行（主視窗＋detached 不重複）、關閉時零 run 零日誌、日誌不含訊息文字；`runWorkerAlert` 關閉時連焦點查詢都不做、前景略過、通知失敗不丟例外；白名單（其他路徑、相對路徑、`..`、大小寫不同、過長、設定讀不到 → `not-allowed`；副檔名；不存在／非檔案；讀前讀後超過 5 MB；讀失敗）；信任清單上限與失敗儲存的日誌不含路徑；Settings 區塊（預設全關、各控制項經 store、選檔／取消、store 正規化）；三語 key 一致；`worker-alert:*` 只在本機。

第一次完整 `test:unit`（未提交時）另有 `tests/bat-terminal-msys.test.mjs`、`electron/__tests__/shared-conout.test.ts` 失敗，單獨重跑通過，之後兩次完整執行都 0 failed（判定為整套並行負載下的偶發，與本單無關）。

### 相關通過案例判定

本專案沒有客戶驗收案例表；改以與改動範圍相關、已驗收的既有行為逐項核對：

| 既有行為 | 判定 | 依據 |
|---|---|---|
| T0716：`terminal:notify` 不寫 PTY、不碰 PtyManager | 不變 | handler 與測試零 diff；`terminal-handlers.test.ts` 通過 |
| T0133／T0538／T0609／T0613：notify toast、Worker ✓ / `?` 標示 | 不變 | App.tsx 既有 `onTerminalNotified` handler 零 diff；新 effect 另掛監聽、只讀 store |
| T0562／T0903：塔台標題、契約徽章 | 不變 | 兩個既有 `onRoleChanged` effect 零 diff |
| T1025：視窗就緒後重送塔台宣告 | 不變 | effect 零 diff、仍在所有 role 監聽之後（source guard 通過） |
| T0609 / T0735 attention 顯示 | 不變 | 既有 attention effect 零 diff |
| Claude 面板完成通知（`notifyOnComplete` 等） | 不變 | 程式與字串零 diff |
| T0563 / T0567 Dialog 規則 | 不適用 | 未新增 Dialog（選檔是系統對話框） |

### 偏差

1. **T1025 source guard 數量 2 → 3**（`electron/__tests__/tower-role-restore.test.ts`）：守門要求 App.tsx 恰好 2 個 `onRoleChanged` 且都在 resync 之前。本單需要第三個監聽取得塔台宣告 mode；把新 effect 放在 T1025 effect 之前（T1025 effect 本身未動），守門的排序斷言照舊、只把數量改成 3 並註明三個監聽各自的用途。T1025 effect 的註解仍寫「two role listeners」，因為工單要求不動該 effect，沒有改。
2. **yolo 只看塔台宣告**：renderer 沒有 Worker 的 `CT_MODE`（helper 派工的 Worker 分頁不帶 env 到 renderer），工單「與 Worker 的 `CT_MODE` 對應資訊」解讀為「同一個宣告 mode」（面板派工 Worker 的 `CT_MODE` 就是塔台宣告，T1039）。塔台沒宣告 mode 而 Worker 以 `--mode yolo` 派出時，視為 B.1（回報時就提示）；寫進 docs〈已知限制〉。若要涵蓋，需在 `terminal:created-externally` 帶 mode（另開單，會動派工 payload）。
3. **路徑比對改為全等**：PR 在 Windows 不分大小寫比對；依工單「`path.resolve` 後全等」改為完全相等。選檔與設定存的是同一字串，實務上不影響。
4. **style commit `eb2c8623`**：`15fe461c` 的編輯讓 `src/types/index.ts` 的 `loggingEnabled` 行少一個對齊空白，另以一個 commit 還原（只有空白）；所有驗證在還原後的 head 重跑。
5. 既有 `notifyOnCompleteHint` 字串沒有照 PR 改寫（工單要求既有通知不改行為、Settings 只在自己區塊插入）；兩套的差別寫在新區塊的說明。

### 待實機驗收

本機、遠端視窗、detached 視窗各一次（先在 Settings 打開要測的種類）：

- ask 塔台：Worker 回報 → ② 提示（標題「✅ Worker 完成：T####」、內文塔台分頁標題）
- yolo 塔台（`--set-role tower --mode yolo`）：Worker 回報當下不響，塔台處理回報的回合結束 →「✅ 塔台完成驗證」；同一回合不再響 ③
- Worker 提問：`bat-notify --ask` 與在 Worker 分頁等使用者回答（AskUserQuestion / codex input）→ ①；權限確認不響
- 塔台回合結束 → ③
- BAT 在前景不響、切到其他程式才響；勾「BAT 在前景時也提示」後前景也響
- 自訂音檔：選檔、試聽、重開 BAT 後仍可播（遠端視窗也要）；> 5 MB 或非白名單副檔名不播
- detached 視窗：分離工作區的提示只由 detached 視窗發出一次，主視窗不重複

### 遭遇問題

- 第一次完整 `test:unit` 有兩個與本單無關的偶發失敗（見〈驗證〉），重跑通過。

### 互動紀錄

- [22:05] 開工（yolo，`CT_INTERACTIVE=0`）；沒有問題需要問塔台。
- [22:14] T1025 source guard 因第三個 `onRoleChanged` 失敗 → 新 effect 移到 T1025 effect 之前、守門數量改 3（範圍內，`electron/__tests__/` 在 `affects_files`），記於〈偏差〉1。

### 後續建議

- 若要讓「塔台沒宣告 mode、Worker 以 yolo 派出」也走 B.2：另開單評估在 `terminal:created-externally` 帶 Worker 的 mode（會動派工 payload 與 T0130 監聽）。
