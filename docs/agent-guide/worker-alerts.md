# Worker／塔台事件的音效與系統通知（T1057）

> 對應 CLAUDE.md「Worker／塔台提示（T1057）」節。需求與取捨：研究 T1052〈PR #26〉單 C＋單 D、D701 / D705（U-134：D）。外部 PR #26 只當參考，本功能是改寫，不含它的任何 patch。

## 用途

多個分頁或離開 BAT 時，Worker 提問、工單完成、塔台回覆容易漏看。Settings → 通知 →「Worker／塔台提示」有三種提示，各自可開關：

| 種類 | key | 什麼時候提示 | 訊號 |
|---|---|---|---|
| ① Worker 提問 | `question` | Worker 問塔台（`?`），或在自己的分頁等使用者回答（hook `question` / `elicitation`、codex `input`）。**不含** `permission` | `terminal:attention-changed`：`blockedReason: tower`、`pendingQuestions > 0`、hook reason；舊 CT 的 `T#### 提問` notify |
| ② 工單完成 | `complete` | 塔台 ask：Worker 回報（B.1）。塔台 yolo：回報之後開始的那個塔台回合結束（B.2，塔台處理／驗證完回報） | `terminal:notified`；B.2 另看塔台的 attention `busy` true → false |
| ③ 塔台回覆 | `towerReply` | 塔台分頁結束任一回合（回答了使用者，或派完工單在等）；**不含**觸發 B.2 的那個回合 | 塔台的 attention `busy` true → false |

每種提示：音效（關閉 / 雙音 / 單音（WebAudio 合成，不帶音檔資產）/ 自訂音檔）、音量 0–100、試聽、系統通知。共用開關「BAT 在前景時也提示」（預設關：任何 BAT 視窗有焦點時不提示）。

🔴 **全部預設關**：`workerAlerts` 不存在或格式不對 → 三種都關、`alsoWhenFocused` 關。關閉的種類不呼叫任何 IPC、不寫日誌（`WorkerAlertController` 先看設定）。

## 規則

- **yolo 在 renderer 判斷**：塔台 `--set-role tower --mode yolo` 的宣告經 `terminal:role-changed` 的 `mode` 到每個視窗（主行程記錄、`did-finish-load` 與 T1025 `terminal:resend-tower-roles` 重送）；`WorkerAlertTracker.onRoleChanged` 記下。這也是面板派工 Worker 拿到的 `CT_MODE`（T1039 `panelWorkerCtMode`）。沒有宣告、宣告 `ask` / `on` / `off`、或之後的宣告不帶 mode → B.1。
- 🔴 **`terminal:notify` handler 與 `terminal:notified` payload 不改**（`{ targetId, message, source, questionId? }`），`terminal-handlers.test.ts` 的 T0716 守門不改且照常通過（`worker-alert-sound.test.ts` 另以 source guard 確認 `electron/handlers/terminal.ts` 沒有相關欄位）。PR #26 在 payload 加 `towerYolo` 並放寬 T0716 守門，本單不採用。
- **順序以本視窗收到事件為準**（T0694）：B.2 是「回報 → 塔台開始回合 → 回合結束」三個事件依收到順序；🔴 不拿主行程或遠端主機的時間比。renderer 自己的單調時鐘只用來量兩個時間窗：
  - `WORKER_ALERT_COALESCE_MS` = 2 s：同一種提示 2 s 內只提示一次（多個 Worker 同時回報）。
  - `WORKER_ALERT_ARM_TTL_MS` = 30 分鐘：B.2 回報後 30 分鐘內沒有塔台回合結束就放棄（沒有回合訊號的塔台，`blockedDetection: none`，永遠不會結束回合）；日誌記一行 `yolo arm expired`。
- **只由持有該分頁的視窗提示**：與 `--close-worker` 同一條規則 `ownsTerminalForCloseRequest`（detached 視窗只管自己的工作區，主視窗不管已分離的工作區），所以 detached 與主視窗不重複響。①、B.1 看 Worker 分頁，B.2、③ 看塔台分頁。每個視窗都追蹤事件（狀態一致），只有持有的視窗執行。
- **塔台分頁**：「以塔台開啟 Claude」（`launchRole: 'tower'`）、有 Worker 的 `towerTerminalId` 指向它、`terminal:role-changed` 宣告過、或收過 Worker 的 notify；PTY 結束（`pty:exit`）就忘記。
- **Worker 分頁**：有 `towerTerminalId` 的分頁（helper 派工或綁定塔台的面板派工）；回報對應用 `findReportingWorkers`（與 T0538 標記同一套）。受限（restricted）面板 Worker 沒有塔台，不提示。
- 🔴 **通知文字與日誌不含內容**：通知標題 = 工單編號，內文 = 塔台分頁標題；日誌 `[worker-alert] …` 只記種類、mode、分頁 id、工單編號、音效種類、原因代碼。不含回報訊息、問題、選項、答案（D155 / T0607）。
- 既有 Claude 面板通知（`notifyOnComplete` / `notifySound` / `notifyOnlyBackground`）行為不變；兩套分開設定，新區塊的說明文字寫明差別。

## 主行程 IPC（只在本機）

| channel | 作用 |
|---|---|
| `worker-alert:select-sound` | 開檔對話框（wav / mp3 / ogg / m4a），選到的絕對路徑加入信任清單並回傳；取消 → `null` |
| `worker-alert:read-sound` | 讀信任的音檔，回 `{ ok, mime, data, mtimeMs }` 或 `{ ok: false, reason }` |
| `worker-alert:notify` | 顯示系統通知（`silent: true`，音效由 renderer 自己播），點擊聚焦發出的視窗；標題 ≤ 200、內文 ≤ 300 字 |
| `worker-alert:has-focused-window` | 任一 BAT 視窗有焦點 |

🔴 四個都是 `ipcMain.handle`：不經 `registerHandler`、不進 `PROXIED_CHANNELS`、不進 `HELPER_CHANNEL_ROLES`（`proxied-channels-binding.test.ts` 確認）。音檔與通知屬於使用者面前這台機器，遠端視窗也一樣。

### 讀音檔白名單（`electron/worker-alert-sound.ts`）

1. 路徑是字串、≤ 4096 字、絕對路徑。
2. `path.resolve` 後與下列任一路徑 `path.resolve` 後**完全相等**（不轉大小寫）：本機 settings.json 的 `workerAlerts.<kind>.customSoundPath`，或選檔對話框選過的路徑（`<userData>/worker-alert-sounds.json`，最新 `WORKER_ALERT_PICKED_MAX` = 20 筆）。否則 `not-allowed`。
3. 副檔名 wav / mp3 / ogg / m4a（不分大小寫），否則 `bad-extension`。
4. `stat`：不存在 / 不是檔案 → `not-found`；> 5 MB（`WORKER_ALERT_SOUND_MAX_BYTES`）→ `too-large`，不讀。
5. 讀完再檢一次位元組數，> 5 MB → `too-large`；讀失敗 → `read-failed`。

所有失敗都是回傳值、不丟例外；日誌只記原因代碼。模組不 import electron、不在 import 期取 userData（信任清單的檔案路徑是 getter）。遠端視窗的設定存在遠端主機，所以本機信任清單讓它選的本機音檔在重開後仍可播。

renderer 以 Blob URL 播放（不用 `file://`，dev server 的 origin 讀不到），同一路徑只讀一次；重新選檔時先丟掉舊的。

## 唯一實作位置

- 設定正規化、事件追蹤、控制器：`src/lib/worker-alerts.ts`（`normalizeWorkerAlertSettings`、`WorkerAlertTracker`、`WorkerAlertController`；純函式，不 import DOM / electron）
- 播放 / 通知：`src/lib/alert-sound.ts`（`runWorkerAlert`、`playWorkerAlertSound`）
- 主行程讀檔：`electron/worker-alert-sound.ts`；IPC 接線在 `electron/main.ts` `registerLocalHandlers`
- 接線：`src/App.tsx`（獨立的 effect，自己的 `onTerminalNotified` / `onAttentionChanged` / `onRoleChanged` / `onExit` 監聽；既有 handler 與 T1025 `resyncTowerRoles` effect 不動）
- 設定 UI：`src/components/WorkerAlertsSection.tsx`（Settings → 通知），store `settingsStore.getWorkerAlerts` / `setWorkerAlertConfig` / `setWorkerAlertsAlsoWhenFocused`；字串 `settings.workerAlerts.*`（三語）

## 已知限制

- 塔台沒有回合訊號（`blockedDetection: none`）時沒有 B.2、也沒有 ③；yolo 回報在 30 分鐘後放棄。
- yolo 只看塔台宣告：塔台沒有宣告 mode 但 Worker 是以 `--mode yolo` 派出時，renderer 不知道 Worker 的 `CT_MODE`，視為 B.1（回報時就提示）。
- 「BAT 在前景」判斷的是任何 BAT 視窗，不是持有分頁的那個視窗。
- 內建音由 WebAudio 合成，第一次播放時 `AudioContext` 可能被 Chromium 的 autoplay 政策延遲；設定頁的「試聽」是使用者操作，不受影響。
- 系統通知受作業系統設定影響（Windows 專注模式、macOS 未簽章時 `failed`，見 `createElectronNotifier`）。

## 驗證

- 單元測試：`src/lib/__tests__/worker-alerts.test.ts`（設定、三種事件、ask / yolo 由 role-changed 決定、去重、2 s 合併、30 分鐘逾時、只由持有視窗提示、關閉時零動作）、`src/lib/__tests__/alert-sound.test.ts`、`electron/__tests__/worker-alert-sound.test.ts`（白名單、大小前後檢查、source guard）、`src/components/__tests__/worker-alerts-section.test.tsx`（Settings 區塊、三語 key 一致）、`electron/remote/__tests__/proxied-channels-binding.test.ts`（只在本機）；`electron/__tests__/terminal-handlers.test.ts` 的 T0716 守門不改。
- 待實機驗收：本機、遠端視窗、detached 視窗各一次 —— ask / yolo 塔台、Worker 提問、塔台回合結束、BAT 在前景 / 背景、自訂音檔試聽與播放。
