---
schema_version: 1
schema_kind: workorder
id: T1036
title: "修 BUG-248（續）：agy 熱載入 plugin hooks 後，「已安裝、請 ⏻ 重開」結果行在 ⏻ 前被 hooks 狀態清掉"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T17:16:39+08:00"
updated_at: "2026-11-30T17:27:40+08:00"
completed_at: "2026-11-30T17:27:40+08:00"
started_at: "2026-11-30T17:18:46+08:00"
session_ids:
  - "69b9da53-9fe1-44f6-8959-d89d4daceece"
depends_on: []
related:
  - "BUG-248；T1019（`src/stores/agy-plugin-install-store.ts`，清除條件：PTY 結束 / ⏻ / recovery 後 main 再送 hooks 狀態 / ✕）；T1035 R-3（`ct651-accept/results-651/R-3.md`）；T1015 / T0988（agy plugin 回報、`hooks:`）；U-123：A（D662）"
affects_files:
  - src/stores/agy-plugin-install-store.ts
  - src/lib/pty-replay.ts
  - src/components/inbox/InboxHooksHint.tsx
  - src/lib/agy-plugin-install.ts
  - src/components/__tests__/
  - src/stores/__tests__/
  - src/lib/__tests__/
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - docs/agent-guide/antigravity-cli.md
  - _ct-workorders/T1036-fix-bug248-install-result-cleared-by-hot-reload.md
  - _ct-workorders/BUG-248-agy-plugin-install-silent.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1036` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-248（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1037 / T1038 / T1039 同時在跑，不要改它們的檔。"
  - "🔴 先讀 T1035 的 `R-3.md`（`%LOCALAPPDATA%/ct651-accept/results-651/`）確認時序：安裝成功 → 結果行 → 執行中的 agy 熱載入 plugin hooks → `[hooks] agy plugin reports` → hooks 狀態 `ok:plugin` → 結果行 `cleared cause=hooks-status`，但 BAT MCP 仍要 ⏻ 才生效。"
  - "🔴 修法：結果行只在「該分頁真的換了 PTY（⏻ / recovery / 新 PTY）」、PTY 結束、或使用者按 ✕ 時清除；同一個 PTY 的 hooks 狀態變化（含熱載入後變 `ok`）🔴 不再清除。判斷「換了 PTY」不得靠 hooks 狀態，改用既有的可靠信號（例：主行程的 PTY pid / generation、`pty:exit`、T0572 的 `requestPtySizeSync` 新 PTY 已 spawn 時機，或 T1019 回報〈後續建議〉提到的訂閱點），選一個並說明理由。hooks 已 ok 時結果行文字可改成「hooks 已生效；BAT MCP 等功能仍需 ⏻ 重開」之類（三語系）。🔴 不自動重開、不自動安裝、不寫 PTY；`hooksStatus` 契約與 `hooks:` 行不變；claude 提示不變。"
  - "🔴 驗證：重現測試（同一 PTY 安裝後 hooks 狀態變 ok → 修正前清除、修正後保留；⏻ / 新 PTY 後清除；✕ 清除；PTY 結束清除）；worktree `npm ci`；`npm run test:unit`（附數字；已知偶發照實寫、單檔重跑）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。隔離實例（`--runtime=e2e-…`、隔離 userData＋測試家目錄；🔴 不碰使用者的安裝版 BAT、userData、真實 agy 設定；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）可用真 agy 啟動（不送訊息）或假 agy 模擬 plugin 熱載入回報。"
  - "🔴 不回歸（R-G003）：T1019 / T1015 / T0910 / T0988 測試逐一核對，回報區列〈相關通過案例〉。BUG-248 修好 → FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1036 — 修 BUG-248（續）：結果行被 agy 熱載入清掉

## 背景

聯合測試 T1035 R-3：安裝 agy plugin 後結果行出現、切頁籤仍在；但執行中的 agy 會熱載入 plugin hooks，hooks 狀態變 ok 後結果行在 ⏻ 前被清掉，而 BAT MCP 仍要 ⏻ 才生效。使用者 U-123：A（D662）。

## 驗收

- [ ] 同一 PTY 的 hooks 狀態變化不清除結果行；換 PTY / PTY 結束 / ✕ 才清除
- [ ] 測試、unit / build / 兩個 typecheck；〈相關通過案例〉
- [ ] BUG-248 狀態

## 塔台補充（執行中 #1）

> 2026-11-30T17:20:42+08:00。Q-1 塔台答 **A**（D663，BAT 通道答覆同內容）。`affects_files` 加 `src/lib/pty-replay.ts`。

- 只新增 `onPtySpawned(listener)`（回傳取消函式），在 `requestPtySizeSync` 的兩個呼叫點旁通知：`createPtyWithReplay` 的 `{ ok, created: true }`、`restartOrCreatePty` 的 restart 成功。listener 例外吞掉並記一行，🔴 不改兩個函式既有的回傳值、步驟順序與 `requestPtySizeSync` 的行為（T0572 / T0741 / T0947 / T0950 / T0957 的測試期望值不改）。
- store 改訂閱 `onPtySpawned`＋`pty:exit`＋Terminal Server recovering＋✕，不再訂閱 hooks 狀態。
- 若 `CLAUDE.md`「新 PTY 的初始尺寸」節需要提到這個訂閱點，只加半句（標題不改）；docs `new-pty-initial-size.md` 補一句。

---

## 回報區

### 待塔台決策

#### Q-1：「換了 PTY」的信號要用 `src/lib/pty-replay.ts`（不在 `affects_files`），可以把它加進範圍嗎？
- **提問時間**：2026-11-30T17:20:02+08:00
- **現況**：⏻ 走 `pty:restart`（kill＋create 同 id），主行程把舊程序的 exit 當成過期丟掉、**不送 `pty:exit`**；renderer 唯一知道「新 PTY 已 spawn」的地方是 `src/lib/pty-replay.ts` 的 `restartOrCreatePty`（restart 成功）與 `createPtyWithReplay`（`created: true`）——就是 T0572 呼叫 `requestPtySizeSync` 的兩個點，也是 T1019〈後續建議〉提的訂閱點。renderer 沒有查 PTY pid / generation 的 API；`registerPtySizeSyncSink` 每個 id 只有一個 sink（TerminalPanel 用），不能共用。Terminal Server recovery 另有 `terminal-server:status` `recovering`（store 可直接訂閱，在範圍內）；PTY 結束有 `pty:exit`；✕ 走 kill → `pty:exit`。
- **選項**：
  - **A（推薦）**：把 `src/lib/pty-replay.ts` 加進範圍，只新增 `onPtySpawned(listener)`（回傳取消函式），在 `requestPtySizeSync` 的兩個呼叫點旁通知；listener 例外吞掉、不影響回傳值與既有步驟。store 訂閱它（＋ `pty:exit`、`recovering`、✕），不再訂閱 hooks 狀態。測試放 `src/lib/__tests__/`（已在範圍）。
  - **B**：不擴範圍：只靠 `pty:exit`＋`recovering`＋✕；⏻ 後結果行不會自動清，要使用者按 ✕（⏻ 後仍顯示「請 ⏻」的舊結果，不建議）。
  - **其他**：塔台指定別的信號。
- **推薦理由**：A 是「新 PTY 已 spawn」唯一的 renderer 時機，且 CLAUDE.md 規定新建 PTY 一律經這兩個函式；只加通知、不改既有行為。
- **影響**：A 多改 1 個檔（只加一段 listener 註冊與兩行通知）；B 的 ⏻ 驗收項不成立。
- **是否阻塞**：是（決定 store 的清除條件）；等待期間先寫不依賴此題的部分（文案、測試骨架）。
- **通道**：BAT（`q-ebdf31df-1f729ffc513be33e`，`answered` choice 1 = A，2026-11-30T17:21:00+08:00；塔台同步寫了〈塔台補充（執行中 #1）〉，D663）

### 完成狀態

- **狀態**：DONE
- **結果摘要**：結果行改成只在「該分頁換了 PTY（⏻ / 新 PTY）」、Terminal Server recovery、PTY 結束、或使用者按 ✕ 時清除；同一個 PTY 的 hooks 狀態變化（含 agy 熱載入 plugin 後變 `ok`）不再清除。hooks 已是 agy plugin 的 `ok` 時，成功文字改成「hooks 已在這個 agy 生效；BAT MCP 等功能仍需以 ⏻ 重開…」（三語系、保留塔台的 auto / manual `/control-tower` 變化）。
- **session_id**：69b9da53-9fe1-44f6-8959-d89d4daceece

### 落點檢查

- 結論：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`affects_files` 前 5 項皆存在（資訊性，C-0 已 PASS）
- C-2：工單沒有 `branch` 欄位，不適用
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`；`CT_WORKTREE_BRANCH` = `ct/T1036`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 原因與修法

- T1035 R-3 時序（`results-651/R-3.md` 已讀）：安裝成功 → 結果行 → 對同一個執行中的 agy 塔台送訊息 → agy 1.5.20 熱載入 plugin hooks → `[hooks] … agy plugin reports set=1` → main `terminal:hooks-status` `ok:plugin:1` → store `cleared cause=hooks-status`；BAT MCP 要 ⏻ 才載入，使用者失去「要 ⏻」的提醒。T1019 把「main 再送一次 hooks 狀態」當成「換了 PTY」的代理信號，熱載入讓這個假設不成立。
- 「換了 PTY」選用的信號（Q-1 → A）：`src/lib/pty-replay.ts` 新增 `onPtySpawned(listener)`，在 `requestPtySizeSync` 的兩個呼叫點旁通知（`createPtyWithReplay` 的 `{ ok, created: true }`、`restartOrCreatePty` 的 restart 成功）。理由：⏻ 是 `PtyManager.restart` 的 kill＋create 同 id，主行程把舊程序 exit 當過期丟掉（`handleDirectExit` / `awaitingCreated`），renderer 收不到 `pty:exit`；renderer 沒有 PTY pid / generation 查詢 API；`registerPtySizeSyncSink` 每 id 只有一個 sink（TerminalPanel 用）不能共用；CLAUDE.md 規定新建 PTY 一律經這兩個函式。listener 例外吞掉並記一行（只記 id 前 8 碼與錯誤名稱）；兩個函式的回傳值、步驟順序、`requestPtySizeSync` 行為不變（新 log 在 size sync 之後，測試守住順序）。
- store（`src/stores/agy-plugin-install-store.ts`）清除原因：`exit`（`pty:exit`，✕ 關分頁也是）、`new-pty`（`onPtySpawned`）、`recovery`（`terminalServer.onStatusChange` 的 `recovering`，清掉全部已結束的結果；`recovered` / `failed` 不動）、`dismissed`（結果行 ✕）。🔴 不再訂閱 `terminal:hooks-status`（source guard）。安裝中收到事件不清（T1019 規則不變）。`resetAgyPluginInstallStore` 會解除訂閱（測試用）；沒有 preload API 時只訂閱 `onPtySpawned`。
- 文案：`agyPluginHooksLive(status)`（`src/lib/agy-plugin-install.ts`；agy plugin 的 `ok` 且非 `plugin-outdated`——更新後舊 hooks 仍在跑不算）只決定成功文字用 `doneHooksLive` / `doneTowerAutoHooksLive` / `doneTowerManualHooksLive`，不決定是否顯示。`InboxHooksHint` 只多傳一個參數。
- 🔴 不自動重開、不自動安裝、不寫 PTY；`hooksStatus` 契約、`hooks:` 行、claude 提示（無按鈕）不變。

### 變更檔案（`ct/T1036`）

- `src/lib/pty-replay.ts`（`onPtySpawned` ＋兩行通知）
- `src/stores/agy-plugin-install-store.ts`（清除條件）
- `src/lib/agy-plugin-install.ts`（`agyPluginHooksLive`、`agyPluginInstallMessage` 第 3 參數）
- `src/components/inbox/InboxHooksHint.tsx`（傳 `agyPluginHooksLive(status)`、註解）
- `src/locales/en.json` / `zh-TW.json` / `zh-CN.json`（各 3 個 `*HooksLive` 鍵）
- `src/components/__tests__/agy-plugin-install-result-t1019.test.tsx`（T1036 區塊 11 個測試；T1019 兩個測試依新規則改寫，見下）
- `src/lib/__tests__/pty-spawned-t1036.test.ts`（新增 7 個測試）
- `docs/agent-guide/antigravity-cli.md`（清除時機改四個、熱載入說明、已知限制、R-3 實測對照）

### 驗證

| 項目 | 結果 | 證據 |
|---|---|---|
| 重現測試（修正前失敗） | PASS | `🔴 repro: same PTY, the hooks status turns ok…`：暫換回 base 版 store 跑 → `AssertionError: expected undefined to be 'done'`（1 failed）；修正後通過 |
| 同 PTY hooks 變化保留（ok → none → ok） | PASS | `any number of same-PTY hooks status changes keep it` |
| ⏻ / 新 PTY 後清除 | PASS | `⏻ (a new PTY of the tab, onPtySpawned)…`、`⏻ after the hot load → cleared (new-pty)`（經真的 `restartOrCreatePty`）；他分頁新 PTY 不影響 |
| PTY 結束清除 | PASS | `the PTY ends (pty:exit) after the hot load → cleared` |
| ✕ 清除 | PASS | `✕ on the line after the hot load → cleared` |
| recovery 清除 | PASS | `recovering` 清、`recovered` / `failed` 不清 |
| `onPtySpawned` 契約 | PASS | `pty-spawned-t1036.test.ts` 7/7（restart / create / created:false 不通知 / 失敗不通知 / listener 例外 / 取消訂閱） |
| worktree `npm ci` | PASS | exit 0 |
| `npm run test:unit` | PASS | Test Files 574 passed / 2 skipped（576）；Tests 10155 passed / 48 skipped（10203）；0 failed；本次沒有偶發失敗 |
| `npx vite build` | PASS | exit 0 |
| `npm run typecheck` | 0 | 無錯誤輸出 |
| `npm run typecheck:electron` | 0 | 無錯誤輸出 |
| 隔離實例實機 | 未跑 | 工單寫「可用」；本單只改 renderer，⏻ 路徑以元件測試經真的 `restartOrCreatePty` 覆蓋。建議下一次聯合驗收的 R-3 重跑（安裝後對塔台送一則訊息 → 結果行仍在、文字改為 hooks 已生效 → ⏻ 後消失） |

- `branch`：`ct/T1036`
- `base_sha`：`9499bdbea76f56b2f15f443c67a84fa4c2fd7301`
- `validated_sha`：`711ab4b84cd33c7eaee514d8f6431c15405b3ac1`（驗證在 base＋未提交變更上執行，之後未再改任何檔就原樣提交成這個 commit）
- `head_sha`：`711ab4b84cd33c7eaee514d8f6431c15405b3ac1`

### 相關通過案例

| 案例 | 判定 |
|---|---|
| T1019：結果跨卸載保留、hooks 狀態不給提示仍保留、分頁各自保留、PTY 結束清除、結果行 ✕、安裝中不清、失敗保留、日誌只記代號、塔台成功文字三種變化 | 成立，測試期望不變、通過 |
| T1019：「⏻ → main 再送 hooks 狀態 → 清除」 | 依本單設計改寫：⏻ 改以 `onPtySpawned` 判斷（`cause=new-pty`），清除結果與畫面相同；「hooks 狀態再送即清除」正是 BUG-248 續的錯誤行為，不再成立 |
| T1019：「安裝中收到事件不清」 | 規則不變；事件改成 ⏻（新 PTY）＋ `recovering`，仍保留 `running` |
| T1015：按鈕出現條件（本機視窗 × agy × missing / outdated）、主行程安裝 | 未改（`agy-plugin-install-button.test.tsx`、`electron/__tests__/agy-plugin-install.test.ts` 通過） |
| T0910：hooks 狀態 store、`🪝✕` 提示、`hooks:` 行、claude 提示無按鈕 | 未改（`hooks-status-hint.test.tsx`、`claude-hooks-status.test.ts`、`bat-terminal-set-role.test.ts` 通過） |
| T0988：agy plugin 回報、`hooks: none (agy-plugin-missing)` / `ok (plugin…)` | 未改（`agy-tab-p2.test.ts`、`scripts/__tests__/bat-agy-plugin.test.mjs` 通過） |
| T0572 / T0741 / T0947 / T0950 / T0957：新 PTY 尺寸同步、殘留滑鼠追蹤 / alt screen / 游標 | `pty-replay.ts` 只多通知；`pty-replay.test.ts`、`pty-restart-or-create.test.ts`、`terminal-pty-size-sync.test.tsx` 等期望值未改、通過 |

### 遭遇問題

- 塔台補充提到「docs `new-pty-initial-size.md` 補一句」與 CLAUDE.md「新 PTY 的初始尺寸」節（若需要）：這兩個檔不在 frontmatter `affects_files`，依 ct-exec 規則（範圍以 frontmatter 為準）沒有改；`onPtySpawned` 的說明寫在 `src/lib/pty-replay.ts` 註解與 `docs/agent-guide/antigravity-cli.md`。如要補，可在收單時由塔台加或另開小單。

### 後續建議

- 下次聯合驗收 R-3 重跑（見驗證表）。
- 已知限制（已寫進 docs）：`new-pty` 只在呼叫 `restartOrCreatePty` / `createPtyWithReplay` 的那個視窗通知；⏻ 由持有分頁的視窗發起，待辦分頁也在同一視窗，實務上一致。

### 互動紀錄

- [17:20] Q-1: 「換了 PTY」信號需要 `src/lib/pty-replay.ts`（不在 `affects_files`），是否加入範圍 → A（塔台，BAT 通道 17:21，D663）: 加入範圍，只新增 `onPtySpawned` → Action: 照 A 實作，store 改訂閱 `onPtySpawned`＋`pty:exit`＋`recovering`＋✕
- [17:21] 📥 塔台補充（執行中 #1）於〈Q-1 答覆後〉讀到 → 照做；CLAUDE.md / `new-pty-initial-size.md` 不在 frontmatter 範圍，未改（見〈遭遇問題〉）

### Commit

- 產品：`711ab4b8`（`ct/T1036`，worktree）
- 工單：主 checkout `e36fad5c`（開工）、`e42547cb`（Q-1）、本次收單 commit（工單＋BUG-248）
- 完成時間：2026-11-30T17:27:40+08:00

