---
schema_version: 1
schema_kind: workorder
id: T1039
title: "修 BUG-258：指揮塔面板「▶ 執行」派出的 Worker 沒有 `CT_MODE`，yolo 塔台收不到完成通知"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T17:16:39+08:00"
updated_at: "2026-11-30T17:31:47+08:00"
completed_at: "2026-11-30T17:31:47+08:00"
started_at: "2026-11-30T17:19:02+08:00"
session_ids:
  - "431746e4-4146-4af9-9f67-50ee01e102a3"
depends_on: []
related:
  - "BUG-258；T1035 X-3b（`ct651-accept/results-651/X-3.md`）；T1007 / BUG-245（`terminal:panel-dispatch`、`decidePanelWorkerRole`，`electron/panel-worker-role.ts`）；T0562（塔台 `--set-role --mode` 記在 `PtyInstance.towerMode`）；`electron/ct-mode.ts`；helper 派工 `--mode` → `customEnv.CT_MODE`；U-123：D（D662）"
affects_files:
  - electron/terminal-command-handlers.ts
  - electron/panel-worker-role.ts
  - electron/ct-mode.ts
  - src/utils/control-tower-launch.ts
  - src/components/ControlTowerPanel.tsx
  - electron/__tests__/
  - src/utils/__tests__/
  - src/components/__tests__/
  - docs/agent-guide/remote-tower-notify.md
  - docs/agent-guide/tower-tab-title.md
  - CLAUDE.md
  - _ct-workorders/T1039-fix-bug258-panel-worker-ct-mode.md
  - _ct-workorders/BUG-258-panel-dispatched-worker-no-ct-mode.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1039` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-258（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1036 / T1037 / T1038 同時在跑；T1037 改 `src/lib/agy-dispatch-command.ts`、T1038 可能改 codex 狀態解析，本單只動面板派工的 `CT_MODE` 注入。"
  - "🔴 先查證（回報區〈原因〉）：helper 派工怎麼把 `--mode` 變成 Worker 的 `CT_MODE` / `CT_INTERACTIVE`；面板「▶ 執行」（`terminal:panel-dispatch`）目前帶了哪些 env；Worker（ct-exec）依 `CT_MODE` 決定 `bat-notify --submit` 與否。"
  - "🔴 修法：面板派工時，若 Worker 綁定到一個已宣告的塔台（`decidePanelWorkerRole` 選中的那個），以該塔台 `--set-role --mode` 宣告的模式（`PtyInstance.towerMode`，經 `normalizeCtMode` / `electron/ct-mode.ts`）注入 `CT_MODE`（只接受 `yolo` / `ask` / `off` / `on`）；`CT_INTERACTIVE` 比照 helper 的預設。沒有綁定塔台（`restricted`）或塔台沒宣告模式 → 不注入（行為與現在相同）。🔴 由主行程決定，renderer 傳來的值一律不採信（同 BUG-245 的權杖規則）；不改 helper 派工、權杖角色、`HELPER_CHANNEL_ROLES`。需要其他取值來源（例：面板讓使用者選模式）→ 先以 Q 問塔台。"
  - "🔴 驗證：單元測試（綁定 yolo 塔台 → `CT_MODE=yolo`；ask / on / off 照塔台；restricted / 未宣告 → 不注入；renderer 傳的 `CT_MODE` 被忽略）；worktree `npm ci`；`npm run test:unit`（附數字；已知偶發照實寫）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；隔離實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者的安裝版 BAT 與 userData）以 Playwright 點面板「▶ 執行」（T1035 的做法）派一個假 Worker（印 env），確認 `CT_MODE` 正確。不送真實模型訊息。"
  - "🔴 不回歸（R-G003）：T1007 / BUG-245 / BUG-246 / T1003 / T0562 相關測試逐一核對，回報區列〈相關通過案例〉；docs 與 CLAUDE.md「遠端 Tower 通知」節（BUG-245 那句）補一句（標題不改）。BUG-258 修好 → FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1039 — 修 BUG-258：面板「▶ 執行」Worker 的 `CT_MODE`

## 背景

聯合測試 T1035 X-3b：面板「▶ 執行」派出的 Worker 沒有 `CT_MODE`，Worker 以非 yolo 收尾（只預填不送出），yolo 塔台收不到完成通知。使用者 U-123：D（D662）。

## 驗收

- [x] 〈原因〉
- [x] 綁定塔台時依塔台宣告的模式注入 `CT_MODE`；restricted / 未宣告不注入；renderer 值不採信
- [x] 測試、unit / build / 兩個 typecheck；隔離實例面板派工 env 驗證；〈相關通過案例〉；BUG-258 狀態

---

## 回報區

### 完成狀態

- **狀態**：DONE（BUG-258 → FIXED）
- **branch**：`ct/T1039`
- **base_sha**：`9499bdbea76f56b2f15f443c67a84fa4c2fd7301`
- **validated_sha**：`df23c8ff1c6f4dd6d09845fb14f445eaed8b6604`（驗證跑在 base＋未提交的工作樹上，內容與這個 commit 相同；驗證後只多了這個 commit，沒有再改產品檔）
- **head_sha**：`df23c8ff1c6f4dd6d09845fb14f445eaed8b6604`
- **session_id**：431746e4-4146-4af9-9f67-50ee01e102a3

### 落點檢查

- PASS。C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`。C-1：工單在 `$CT_HOME/_ct-workorders/` 下。C-3：`affects_files` 抽查皆存在（資訊性）。C-2：工單沒有 `branch` 欄位。
- `CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1039`；`BAT_WORKSPACE_ID` 已設定（只記錄、不比對）。

### 原因

1. **helper 派工**：`scripts/bat-terminal.mjs` 只在帶 `--mode <m>` 時把 `customEnv.CT_MODE = m` 放進請求；`--interactive` / `--no-interactive` 才放 `CT_INTERACTIVE=1` / `0`，沒帶就不放（`bat-terminal.mjs:1314-1323`）。yolo 塔台依 CT `auto-session.md` 一律 `--mode yolo --no-interactive`。
2. **面板「▶ 執行」**（`terminal:panel-dispatch`，`electron/terminal-command-handlers.ts`）：env = renderer 傳來的 `controlTowerDispatchEnv(mergeEnvVars(global, workspace))`（只多 `MSYS_NO_PATHCONV`），主行程只經 `applyPanelWorkerRole` 換掉 / 去掉 `BAT_TOWER_TERMINAL_ID`，從來沒有 `CT_MODE` 的來源（T1007 的測試甚至斷言「sets no CT_MODE」）。
3. **Worker 端**：ct-exec 依 `CT_MODE` 決定收尾：`yolo` → `bat-notify --submit`；缺少 / 無效視為 `ask` → 不加 `--submit`，只預填。所以面板派出的 Worker 綁到 yolo 塔台時也只預填，塔台收不到「完成」。
4. 塔台自己的模式其實已經記在主行程：`--set-role tower --mode` → `PtyInstance.towerMode`（`PtyManager.getTowerMode`，T0562 / T0565），只是面板派工沒讀。

### 修法

- `electron/panel-worker-role.ts`：`PanelWorkerRoleContext` 多 `getTowerMode?`；新增 `panelWorkerCtMode(ctx, role)`（綁定 → `normalizeCtMode(getTowerMode(塔台))`，受限 / 沒宣告 → `null`）與 `applyPanelWorkerCtMode(env, mode)`（先刪掉請求帶來的 `CT_MODE` / `CT_INTERACTIVE`，有 mode 才放 `CT_MODE`，`yolo` 另放 `CT_INTERACTIVE=0`）。
- `electron/terminal-command-handlers.ts`：`terminal:panel-dispatch` 在 `applyPanelWorkerRole` 之後套用上面兩個函式；日誌 `[panel-dispatch] … role=… mode=<m|none>`、`bat-scripts.log` 的 `panel-dispatch` 事件多 `mode`。PtyManager 介面多選填 `getTowerMode?`（本機與 headless 是同一個 `PtyManager`，已有此方法）。
- **`CT_INTERACTIVE` 的取值**（「比照 helper 的預設」的解讀）：`yolo` → `0`（yolo 塔台派工固定 `--no-interactive`，helper 據此注入 `0`）；`ask` / `on` / `off` → 不注入（塔台是否帶 `--interactive` 是逐張研究型工單決定，面板無從得知；不注入時 Worker 依工單元資料，與 helper 沒帶旗標相同）。`CT_MODE=yolo` 下 Worker 本來就不問使用者，所以這個值對 yolo 只是一致性。
- **不採信 renderer**：面板請求的 `CT_MODE` / `CT_INTERACTIVE`（工作區 / 全域環境變數）一律丟掉，含受限與塔台沒宣告模式的情況（此時兩者都不在 env）。⚠️ 這是唯一的行為差異：使用者若在工作區環境變數裡手動設了 `CT_MODE` / `CT_INTERACTIVE`，面板 Worker 不再收到（依工單 🔴 規則）。
- 不變：helper 派工、權杖角色（`applyPanelWorkerRole`、`HelperCapabilityRegistry`）、`HELPER_CHANNEL_ROLES`、PTY 已不在而重建的 Worker 分頁（`rebuiltWorkerCreateOptions` 不呼叫新函式，保留給它的 env；helper Worker 存的 `CT_MODE` 照舊）、⏻ 重啟（沿用 PTY 的 `customEnv`，`CT_MODE` 保留）、舊 bat-server 的 renderer fallback 路徑。
- 附帶效果（與 helper `--mode yolo` 派工相同）：綁到 yolo 塔台的面板 Worker `PtyManager.isYoloTerminal` 為真（用量限制自動繼續等 yolo 分頁行為適用）。

### 變更檔案

- `electron/panel-worker-role.ts`、`electron/terminal-command-handlers.ts`
- `electron/__tests__/panel-dispatch-t1007.test.ts`（測試 helper `tower()` 可帶 mode；新增 describe「BUG-258 / T1039」9 個測試；檔頭說明更新）
- `docs/agent-guide/remote-tower-notify.md`（`restricted` 列 BUG-245 那段後補一句）、`docs/agent-guide/tower-tab-title.md`（`getTowerMode` 補一句）、`CLAUDE.md`「遠端 Tower 通知（PLAN-036 K）」節 BUG-245 那句後補一句（標題不改）
- 主 checkout：本工單、`BUG-258`（FIXED）

### 驗證

| 項目 | 結果 |
|---|---|
| 單元測試（新）`electron/__tests__/panel-dispatch-t1007.test.ts` | 31 / 31 PASS：綁定 yolo / ask / on / off 塔台 → 同值 `CT_MODE`（yolo 另 `CT_INTERACTIVE=0`、其餘無）；無塔台 / 塔台沒宣告 / 兩個塔台 → 無；面板 env 偽造的 `CT_MODE=yolo`、`CT_INTERACTIVE=1` 被換掉或丟掉；派工當下的塔台模式；⏻ 保留；helper 派工不受影響；重建路徑不注入；純函式 |
| worktree `npm ci` | exit 0（照舊列出 `electron-winstaller` install script 被擋，預期） |
| `npm run test:unit` | exit 0：Test Files 573 passed / 2 skipped（575）；Tests 10145 passed / 48 skipped（10193）；本次無偶發失敗 |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| 隔離實例（Playwright，`--runtime=e2e-t1039-…`、隔離 userData，build 來自本 worktree） | PASS（1 passed，26 s）。工作區 agent = `codex-cli`，`codex` 解析到假 `codex.ps1`（工作區 env PATH，只把 env 寫成 JSON；另設空的 `CODEX_HOME` 當保險）→ 沒有啟動任何模型。工作區 env 偽造 `CT_MODE=off` / `CT_INTERACTIVE=1`。點右側指揮塔面板工單卡片的「▶ Execute」三次：① 塔台 `--set-role tower --mode yolo` → Worker `CT_MODE=yolo`、`CT_INTERACTIVE=0`、`BAT_TOWER_TERMINAL_ID`=塔台；② 同一塔台改 `--mode ask` → `CT_MODE=ask`、無 `CT_INTERACTIVE`；③ 再宣告第二個塔台 → 受限，`CT_MODE` / `CT_INTERACTIVE` / `BAT_TOWER_TERMINAL_ID` 皆無。主行程日誌 `[panel-dispatch] … role=worker tower=e2e-t1039-tower mode=yolo` / `mode=ask` / `role=restricted (several-towers) mode=none`。spec 是臨時檔（`e2e/` 不在 `affects_files`），跑完已刪除、未提交；不碰使用者的安裝版 BAT 與 userData |

### 相關通過案例

逐一核對（皆在本次 `npm run test:unit` 內通過；判定：改動後預期結果不變）：

- T1007 / BUG-245：`electron/__tests__/panel-dispatch-t1007.test.ts` A / B 段（命令與 helper 相同、env 保留、角色判定、受限權杖、whoami、⏻、`pty:create` 重建）；原「sets no CT_MODE」案例（無塔台）仍成立。`src/utils/__tests__/control-tower-panel-dispatch-t1007.test.ts`（renderer 不變）。
- BUG-246 / T1010：同檔 BUG-246 段（`rebuiltWorkerCreateOptions` 未改）；e2e `t1010-rebuilt-helper-worker-role.spec.ts` 走的重建路徑沒有改動，未重跑。
- T1003 / BUG-242：`src/utils/__tests__/control-tower-dispatch-agent-bug242.test.ts`；BUG-240：`control-tower-dispatch-env-bug240.test.ts`（`MSYS_NO_PATHCONV` 仍在，隔離實例亦見）。
- T0562 / T0565：`terminal-role-mode.test.ts`、`terminal-role.test.ts`、`bat-terminal-set-role.test.ts`（`getTowerMode` / `isYoloTerminal` 未改）。

### 偏差 / 遭遇問題

- Tower Addenda 檢查的「驗證前」節點漏做，在 commit 前補跑（沒有塔台補充段落，結果不受影響）。
- 一次 Bash 指令誤加 `cat > /dev/null` 卡在 stdin 而逾時，停掉重跑（沒有改到檔案）。

### 已知限制 / 後續建議

- 面板 Worker 分頁在 PTY 已不在而重建時（BAT 重開且 Terminal Server 已不在等）不重新注入 `CT_MODE`（重建路徑保留給它的 env，工單範圍只到派工）。若要涵蓋，需另開單決定是否在 `rebuiltWorkerCreateOptions` 依當下塔台模式補上。
- 舊 bat-server（沒有 `terminal:panel-dispatch`）的 renderer fallback 路徑仍沒有 `CT_MODE`。
- BUG-258 驗收：合併後以 yolo 塔台在面板「▶ 執行」派真實 Worker，確認收尾自動 `--submit`。

### 互動紀錄

- [17:18] 啟動：CT_MODE=yolo、CT_INTERACTIVE=0；全程未向塔台提問（`CT_INTERACTIVE` 取值依工單「比照 helper 的預設」自行判定，理由見〈修法〉）。

### Commit

- 產品：`df23c8ff`（`ct/T1039`，worktree）
- 工單 / BUG：主 checkout `git commit --only`（本次收尾）

