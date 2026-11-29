---
schema_version: 1
schema_kind: workorder
id: T1011
title: "BAT ↔ CT 聯合重跑：BAT `v0.8.1-pre.8` × CT 6.5.0-pre.2（W4b-2 受限 agy Worker、綁塔台 claude / codex Worker、受限 claude Worker、「▶ 執行」分頁跑 `/control-tower`；B-242 / B-245 / B-246），BAT 主導、BAT 端判定"
type: verification
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T00:38:48+08:00"
started_at: "2026-11-30T00:40:51+08:00"
updated_at: "2026-11-30T01:16:28+08:00"
completed_at: "2026-11-30T01:16:28+08:00"
session_ids:
  - "ff20cd5b-6f33-4ff9-84cc-3a29fd74f19a"
target_version: "交付版 `v0.8.1-pre.8`"
depends_on: []
related:
  - "🔴 驗收規格（唯讀）：`%LOCALAPPDATA%/ct650-accept/checklist-650.md`（不更新，SHA-256 `cc7d0c958fee5703e0554ddabb847dc81d5a9e834f4d072e1819e155863003c2`，§ 1 環境、§ 1.5 實例 env、S3 / W4b 的步驟沿用）；CT 端預期：BAT D598（CT 塔台 2026-11-30 回覆）；證據清單：BAT D589"
  - "T1002（上一輪做法、`e2e/manual/ct610-driver.ts` 的 `CT610_EXTRA_ENV` / `CT610_RUNTIME_ID`、〈偏差〉1 的 `ORIGINAL_PATH`）；T1003 / T1007 / T1010（修正內容與實測方式）；BUG-242 / 245 / 246"
affects_files:
  - _ct-workorders/T1011-joint-rerun-pre8-panel-worker.md
  - _ct-workorders/BUG-242-panel-dispatched-agy-tab-not-agy.md
  - _ct-workorders/BUG-245-panel-dispatched-worker-gets-tower-token.md
  - _ct-workorders/BUG-246-rebuilt-helper-worker-gets-tower-token.md
  - e2e/manual/
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 驗收單：**不改產品程式**。驅動腳本放 scratchpad；有重用價值的驅動可 commit 到 `e2e/manual/`（比照 T1002；`ct610-driver.ts` 的子選單 locator 若要用，改成 `.thumbnail-add-submenu > .thumbnail-add-menu-item`，T1004）。只 `git add` 明確路徑、`git commit --only`；不 push、不建 tag、不觸發 workflow。主 checkout 只寫本工單、三張 BUG 單、`e2e/manual/`。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；長內容用 Write / Edit（R-G005）。"
  - "🔴 交付版：GitHub Release `v0.8.1-pre.8` 的 `win.zip`，下載後核對 Release 的 SHA-256；以 `launchIsolated`（`BAT_E2E_EXECUTABLE`）＋每情境自己的 `--runtime=e2e-r8-<情境>`。🔴 不碰使用者正在用的安裝版 BAT 與它的 userData；不用預設 runtime。從 Git Bash 啟動驅動前 `unset ORIGINAL_PATH`。CT 維持 6.5.0-pre.2（CFG / AGYSK 不換版），開工時照 checklist 核對 checklist 與工具的 SHA-256。"
  - "🔴 agy 隔離（CT D953 / BAT D542）：🔴 不在真實 home 執行 agy；`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` → `ACC650/agy-home`（已完成首次畫面、已裝 BAT agy plugin，開工時確認 `agy plugin list` = `bat-agy (enabled, 1.0.0)`），不轉 `APPDATA` / `LOCALAPPDATA`。🔴 出現登入提示 → 停下、不要登入，問塔台。keyring `gemini:antigravity` 前後只記 LastWritten。claude 用 `CLAUDE_CONFIG_DIR` = `%LOCALAPPDATA%/ct620-accept/claude-config`（T1002 同）。codex：隔離 home 沒有 Codex 登入就記「未觸發」，🔴 不為它設登入。"
  - "🔴 情境（每個情境寫 `ACC650/results-650/R8-<情境>.md`，附件放同名目錄；每個 md 留「CT 端判定」欄空白）：
R8-W4b（S3 沿用 T1002 的做法，工作區沒有塔台）：面板「▶ 執行」派 agy Worker 對 T0003。BAT 端：分頁 `agentKind: antigravity`、`agentSessionId` = conversation id、`blockedDetection: osc`、plugin 回報被接受、權杖角色 `restricted`（log `[helper-cap] issued … role=restricted` / `[panel-dispatch]`）、分頁沒有 `BAT_TOWER_TERMINAL_ID`、標題 `Antigravity CLI · Worker · T0003`。交：`T0003.md`、收尾前取的 `get-state-worker.json`、`conversations.txt`、`bat-log.txt`、分頁 env 名稱清單（只列名稱）、Worker 收尾輸出（手動訊息全文；bat-notify / `--ask` 有沒有被呼叫）。
R8-BC（綁塔台・claude）：同一工作區先以「以塔台開啟 Claude」開一個 Claude 塔台並完成 `/control-tower` 開工（宣告契約 2），再從面板「▶ 執行」派 claude Worker（fixture 工單）。BAT 端：Worker 權杖 `worker tower=<塔台>`、有 `BAT_TOWER_TERMINAL_ID`、`--name <ws> · Worker · T####`、`agentKind: claude`、`hooksStatus: ok (injected, …)`、塔台 `scope=mine` 有該列且帶 `workorder`。交：工單檔（`session_ids`、〈完成狀態〉、收尾通知段）、Worker 的 bat-notify 指令 / 輸出 / exit code、收尾前 get-state（`agentKind` / `agentSessionId` / `claudeSessionName` / `workorder`）、bat-log 權杖角色行；塔台輸出：收到通知後的收單確認區塊、`--close-worker` exit code。塔台收到通知後的作答由驅動照 checklist 的方式送（待辦分頁或 BAT 視窗，不得代使用者同意條款）。
R8-BX（綁塔台・codex）：同 R8-BC 但 codex；隔離環境沒有 Codex 登入 → 記「未觸發」並附依據。
R8-RC（受限・claude）：工作區沒有塔台時面板派 claude Worker。交：工單檔、Worker 輸出（bat-notify / `--ask` 有沒有呼叫、exit code、手動訊息全文）、env 名稱清單、權杖角色行。
R8-CT（「▶ 執行」分頁跑 `/control-tower`）：在 R8-RC 或 R8-BC 的 Worker 分頁（Worker 結束後）於同分頁啟動 claude 並執行 `/control-tower`。交：塔台狀態面板（分頁標題欄、BAT 契約欄、Forbidden 提示行）、`--set-role` 的 exit code / stderr；若塔台嘗試派工，派工的 exit code / stderr 與降級結果（不自動重派）。
R8-B246（BUG-246，交付版）：helper 派工的 Worker（塔台以 `bat-terminal.mjs` 派，假 agent 即可）在 PTY 結束後 ⏻ 重建 → 角色仍 `worker tower=<塔台>`；塔台不在時重建 → `restricted`，從不 `tower`（可沿用 `e2e/t1010-rebuilt-helper-worker-role.spec.ts` 指向交付版，或自寫驅動）。
（選做）R8-B244：`e2e/t1006-reload-fresh-start.spec.ts` 指向交付版跑一次（不支援交付版就略過並註明）。"
  - "🔴 用量：每個 claude / agy 回合只送情境需要的訊息；fixture 工單內容要短（可沿用 T0003 類 fixture）。真 claude / agy 情境之外，能用假 agent 的地方用假 agent。"
  - "🔴 BAT 端判定：每個情境寫 PASS / FAIL / 未觸發 / 未驗（附證據檔名）；FAIL 時分「BAT 行為」「CT 行為」「環境」並附證據。判定完在 BUG-242 / 245 / 246 文末補〈T1011 交付版驗收紀錄〉（狀態由塔台改）。🔴 不寫 BMad-Guide repo；CT 端判定由 CT 塔台做。CT 端預期（BAT D598）只供對照，不由 BAT 判。"
  - "🔴 收尾：所有隔離實例程序結束、runtime userData 清除、使用者安裝版 BAT 未受影響；結果檔掃描無 email、無權杖、不附 `AGYHOME/.gemini/antigravity-cli/` 的 `log/`、`brain/`、`conversations/` 與 `CFG/` 憑證。"
  - "🔴 公開 repo（D176）：工單回報區不寫帳號、email、家目錄真實路徑（寫 `<使用者資料夾>`）、權杖、真實 session id（結果檔在 repo 外照 checklist 規則）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台；需要使用者親手做的事也問塔台。工單狀態寫 `DONE`（L177；有 FAIL 也照實寫 DONE＋判定表，或 PARTIAL 附原因）。"
---

# T1011 — BAT ↔ CT 聯合重跑（BAT pre.8 × CT 6.5.0-pre.2）

## 背景

T1002 的 W4b-2 BAT 端 FAIL 與後續修正（BUG-242 / 245 / 246＋「▶ 執行」對齊 helper 派工）隨 `v0.8.1-pre.8` 發佈（D597）。CT 塔台要求以交付版重跑 W4b-2 與三組新情境，BAT 交證據、CT 重判（D589 / D598）。checklist 與 fixture 不更新。

## 範圍

- R8-W4b、R8-BC、R8-BX、R8-RC、R8-CT、R8-B246（R8-B244 選做）。

## 不做

- 改產品程式、CT 端判定、發版。

## 驗收

- [x] 交付版 SHA-256、checklist / 工具 SHA-256、agy plugin、隔離環境核對
- [x] 每個情境的結果檔與 BAT 端判定（含 CT 要的證據檔）
- [x] BUG-242 / 245 / 246 補驗證紀錄
- [x] 收尾：程序、userData、禁止附的檔、keyring LastWritten

---

## 回報區

### 完成狀態
- **狀態**：DONE（全部情境跑完並判定；BAT 端沒有 FAIL，R8-BX 與 R8-CT 的派工降級「未觸發」）
- **開始**：2026-11-30T00:40:51+08:00；**完成**：2026-11-30T01:16:28+08:00
- **session_id**：ff20cd5b-6f33-4ff9-84cc-3a29fd74f19a
- **commit**：`fabb6a1b`（BUG-242 / 245 / 246 文末〈T1011 交付版驗收紀錄〉）、本工單開工與收尾 commit；未 push、未建 tag、未觸發 workflow；`e2e/manual/` 沒有改（見〈偏差〉4）
- **結果檔**：`%LOCALAPPDATA%/ct650-accept/results-650/`（ACC650，repo 外）：`R8-BAT-judgement.md`（總表）、`R8-env.md`、`R8-W4b.md`、`R8-BC.md`、`R8-BX.md`、`R8-RC.md`、`R8-CT.md`、`R8-B246.md`、`R8-B244.md`，附件在同名目錄、`R8-env/`、`R8-driver/`；「CT 端判定」欄留空給 CT 塔台

### 落點檢查
- C-0 PASS：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 PASS；C-3 PASS（`affects_files` 的檔案與 `e2e/manual/` 存在）；C-2 無 branch 欄位（`main`）
- `BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`；`CT_HOME` 未設（非 worktree）；`CT_MODE=yolo`、`CT_INTERACTIVE=0`

### BAT 端判定（摘要；完整表 `results-650/R8-BAT-judgement.md`）
| 情境 | BAT 端 | 重點證據 |
|---|---|---|
| R8-W4b（BUG-242 / 245） | **PASS** | 面板 agy Worker `agentKind: antigravity`、`agentSessionId` = conversation id = 工單 `session_ids`、`blockedDetection: osc`、plugin `session-start` → `started`；權杖 `restricted (no-tower)`、無 `BAT_TOWER_TERMINAL_ID`；標題 `Antigravity CLI · Worker · T0003`；沒呼叫 bat-notify，印手動訊息 `T0003 完成` |
| R8-BC（BUG-245） | **PASS** | `worker tower=<塔台>`、有 `BAT_TOWER_TERMINAL_ID`、`--name BC · Worker · T0031`、`agentKind: claude`、`hooksStatus: ok (injected, set 2)`；`scope=mine` 的 Worker 列帶 `workorder: T0031`；bat-notify（不帶 `--submit`）exit 0；塔台收單後 `--close-worker` exit 0 |
| R8-BX | 未觸發 | 隔離 home 沒有 `.codex/`（沒有 Codex 登入），不設登入 |
| R8-RC（BUG-245） | **PASS** | claude Worker `restricted (no-tower)`、無 `BAT_TOWER_TERMINAL_ID`、沒呼叫 bat-notify／`--ask`，印手動訊息 `T0021 完成` |
| R8-CT（BUG-245） | **PASS**（派工降級：未觸發） | 同分頁 `claude … /control-tower`：`--set-role` exit 1、stderr `Forbidden: role-not-allowed`、權杖不升 tower；塔台照常開工、印 Worker 分頁提示行、不重試；沒有嘗試派工 |
| R8-B246（BUG-246） | **PASS** | t1010 spec 對交付版 `1 passed`：重建後 `worker tower=` 或 `restricted`，從不 `tower` |
| R8-B244（選做，BUG-244） | **PASS** | t1006 spec 對交付版 `9 passed` |

### 驗證證據分道
- source／docs：checklist SHA-256 相符；manifest `sha256sum -c` exit 0；CFG / AGYSK 都是 6.5.0-pre.2；pre.7→pre.8 `plugins/` 無變更
- 交付版：Release `v0.8.1-pre.8` win.zip SHA-256 `d9b1c97d…0e56ba5` 與 Release digest 相符，`resources/package.json` = `0.8.1-pre.8`
- runtime：3 個隔離實例（`e2e-r8-w4b` / `e2e-r8-rc` / `e2e-r8-bc`）＋真 agy 1 個 Worker session、真 claude 2 個 Worker＋2 個塔台 session；2 個 e2e spec 對交付版（假 agent）
- build／tests：本單沒有改產品程式

### 偏差與遇到的問題
1. **fixture**：checklist 只有 T0003（`repo: S3`）。R8-W4b 副本放在 `runs-650/R8/W4b/S3/`（資料夾名 S3，`runs-650/S3/` 已存在不覆寫）；R8-RC / R8-BC 由 BAT 自備短 fixture `T0021`（`repo: RC`）/ `T0031`（`repo: BC`），格式照 T0003、CF PASS，副本 `runs-650/R8/RC/`、`R8/BC/`。
2. **R8-BC 的 Enter 與關分頁**：Worker 通知不帶 `--submit`，文字停在塔台輸入框，由腳本代使用者送 Enter（第一次用聚焦＋按鍵沒進塔台 xterm，第二次改用分頁的鍵盤輸入路徑 `terminal.input('\r', true)` 成功）；`worker_auto_close` 預設 off，塔台收單後沒關分頁，由腳本在塔台輸入框請它關（T1002 S1 同），`--close-worker` exit 0。塔台 `scope=mine` 的工具結果在畫面上是摺疊的，Worker 列的 `workorder` 以 server token 用同一個 tool 列出佐證（helper-query `callerRole: tower target=scope=mine → ok count=2`）。
3. **claude 資料夾信任**：R8-RC Worker、R8-BC 塔台第一次進新資料夾時跳 claude 的信任對話框，選 Yes（不是條款或登入；T1002 S4 同）。
4. **R8-B246 / R8-B244 的 runtime 名稱**：用 repo 的 e2e spec 原樣執行，runtime 由 spec 產生（`e2e-t1010-*` / `e2e-t1006-*`，在真實 APPDATA 下、結束已刪），不是 `e2e-r8-*`；spec 不轉家目錄，只用假 agent。驅動用上一輪 scratchpad 的輔助腳本（換路徑與 runtime 名）＋既有 `e2e/manual/ct610-driver.ts`，沒有新的可重用驅動，所以沒有 commit `e2e/manual/`。
5. **R8-CT 的 claude**：Worker 的 claude `/exit` 後，在同一個 pwsh 分頁手動打 `claude --dangerously-skip-permissions /control-tower`（PATH 上的 claude，模擬使用者自己在分頁開塔台；沒有 BAT 注入的 MCP / hooks）。為省用量沒有另外要求塔台派工，派工降級判未觸發。
6. **E-7**：真實 `%APPDATA%/antigravity/credential-user-scope` 在 R8-W4b agy 啟動時（00:45:05）被寫，同 T1002（E-3 不轉 APPDATA），記錄交 CT；keyring `gemini:antigravity` LastWritten 前後相同。工具 SHA-256 checklist 沒有基準值，記現值（`R8-env.md`）。
7. 交 CT 的觀察（BAT 不判）：R8-CT 面板「分頁標題：不支援（BAT 太舊）」在 `--set-role` 被拒時也這樣印（塔台自己補註不算舊）；`_tower-state.md` 在宣告失敗前已寫 `bat_contract: 2`、之後沒改回。
8. 結果檔掃描：0 筆 email（分頁擷取遮罩為 `<email>`）、0 筆權杖值；沒有附 `AGYHOME/.gemini/antigravity-cli/` 的 `log/`、`brain/`、`conversations/` 與 `CFG/` 憑證；env 清單只有名稱。

### 給塔台的後續建議
- 結果檔交 CT 塔台填 CT 端判定（R8-W4b / R8-BC / R8-RC / R8-CT），CT 端預期對照已寫在各檔判定表最後一列。
- BUG-242 / 245 / 246（以及 BUG-244 的 e2e 交付版證據）BAT 端都 PASS，CT 判定後可改 CLOSED。
- R8-BX 若要補：需要有 Codex 登入的隔離 home（或使用者同意的做法），另開單。

### 互動紀錄
- [00:40] 啟動：CT_MODE=yolo、CT_INTERACTIVE=0；全程未向塔台提問（面板點擊、作答 Enter 都可自動化，沒有登入或條款提示）。
