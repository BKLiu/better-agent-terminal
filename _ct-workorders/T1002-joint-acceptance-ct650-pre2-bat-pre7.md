---
schema_version: 1
schema_kind: workorder
id: T1002
title: "BAT ↔ CT 聯合驗收：BAT `v0.8.1-pre.7` × CT 6.5.0-pre.2（agy Worker W1～W9、agy 塔台 T1～T6、T7 探測、R-1、B-239 / B-240），BAT 主導自動化、BAT 端判定"
type: verification
status: DONE
repo: better-agent-terminal
priority: P2
sizing: L
created_at: "2026-11-29T19:04:48+08:00"
updated_at: "2026-11-29T21:37:19+08:00"
started_at: "2026-11-29T19:09:56+08:00"
completed_at: "2026-11-29T21:37:19+08:00"
session_ids:
  - "c367ca73-b15d-4c11-9868-48e315c25119"
target_version: "交付版 `v0.8.1-pre.7`（S5 另用 `v0.8.1-pre.6`）"
depends_on: []
related:
  - "🔴 驗收規格（唯讀，照做）：`%LOCALAPPDATA%/ct650-accept/checklist-650.md`（63,086 bytes，SHA-256 `cc7d0c958fee5703e0554ddabb847dc81d5a9e834f4d072e1819e155863003c2`）；CT T0594 回報區〈給塔台〉（BMad-Guide `_ct-workorders/T0594-ct-v650-pre2-joint-acceptance-prep.md`，CT D961）"
  - "PLAN-071（D554 合成一版、D580 發佈）；T0984（交付版隔離實例驗收的做法）；T0988 / T0992 / T0993 / T0995（實機做法、agy 隔離規則）"
affects_files:
  - _ct-workorders/T1002-joint-acceptance-ct650-pre2-bat-pre7.md
  - e2e/manual/
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 驗收單：**不改產品程式**。驗收驅動腳本放 scratchpad；有可重用價值的驅動可 commit 到 `e2e/manual/`（比照 T0984），只 `git add` 明確路徑、`git commit --only`；不 push、不建 tag、不觸發 workflow。主 checkout 只寫本工單檔與 `e2e/manual/`。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；長內容用 Write / Edit（R-G005）。"
  - "🔴 照 checklist 執行：先讀完整份 `checklist-650.md`（§ 1 環境 E-1～E-n、§ 1.5 實例 env 與工作區參數、§ 2 分組與用量順序、各情境步驟與判準、§ 結果與判定），依序做 S1 → S2 → S3 → S4 →（S5 選做）。W8c 本輪不驗。結果一律寫 `ACC650/results-650/`（ACC650 = `%LOCALAPPDATA%/ct650-accept/`），檔名照 checklist。開始前核對 checklist 與工具的 SHA-256（不符就停下問塔台）。"
  - "🔴 交付版：用 GitHub Release `v0.8.1-pre.7` 的 `win.zip`（S5 另用 `v0.8.1-pre.6`），下載後核對 Release 的 SHA-256；以 `launchIsolated`（`BAT_E2E_EXECUTABLE`）＋每情境自己的 `--runtime=e2e-650-<情境>`。🔴 不碰使用者正在用的安裝版 BAT 與它的 userData；不用預設 runtime。"
  - "🔴 agy 隔離（CT D953 / BAT D542）：🔴 不在真實 home 執行 agy；一律 E-3 環境（`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` → `ACC650/agy-home`，不轉 `APPDATA` / `LOCALAPPDATA`）。E-5 首次畫面由使用者親自走（塔台已請使用者執行 `ACC650/onboard-agy-e5.ps1`，完成紀錄在 `ACC650/results-650/env/e5-onboard-runs.txt`）；開工時確認 `AGYHOME/.gemini/antigravity-cli/cache/onboarding.json` 存在，不存在就問塔台。之後由本單在 `AGYHOME` 安裝 BAT agy plugin（`agy plugin install <BAT repo>/plugins/bat-agy`，以 `v0.8.1-pre.7` 的 repo 內容），確認 `agy plugin list` = `bat-agy (enabled, 1.0.0)`。🔴 出現登入提示（`Authentication required` 或 OAuth 網址）→ 停下、不要登入，問塔台。keyring `gemini:antigravity` 前後只記 LastWritten。不附 `AGYHOME/.gemini/antigravity-cli/` 的 `log/`、`brain/`、`conversations/` 與 `CFG/` 憑證。"
  - "🔴 使用者協助：S3 的塔台面板「執行」點擊沒有自動化（T0995）；若無法以腳本等價觸發（同一套命令產生函式＋`pty.createWithCommand`，T0995 的做法），依 ct-exec § Questions For Tower 問塔台，由塔台請使用者親手點一次，提問要寫清楚在哪個視窗點哪個按鈕。其他需要使用者的地方也一樣問塔台，🔴 不得代使用者同意任何條款或登入。"
  - "🔴 headless 時契約 2 塔台的送出 Enter 由視窗執行：每次待辦分頁作答後由腳本對塔台分頁送 `\\r`（checklist〈BAT 驗收前要做的事〉6）。agy 塔台沒有 `--dangerously-skip-permissions`，每次 MCP 呼叫都要核准；要拒絕時不能按 Enter。"
  - "🔴 用量：照 checklist § 2 的估計與「不夠時的順序」；每個 agy / claude 回合只送 checklist 指定的訊息。"
  - "🔴 BAT 端判定：每個情境 W1～W9、T1～T7、R-1、B-239、B-240 寫 PASS / FAIL / 未觸發 / 未驗（附證據檔名）；FAIL 時分「BAT 行為」「CT 行為」「環境」並附證據。判定完更新 BUG-239 / BUG-240 的驗證紀錄欄（狀態由塔台改）。🔴 不寫 BMad-Guide repo；CT 端判定由 CT 塔台做。"
  - "🔴 公開 repo（D176）：工單回報區不寫帳號、email、家目錄真實路徑（寫 `<使用者資料夾>`）、權杖；ACC650 在 repo 外，結果檔照 checklist 規則。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177；有 FAIL 也照實寫 DONE＋判定表，或 PARTIAL 附原因）。"
---

# T1002 — BAT ↔ CT 聯合驗收（BAT pre.7 × CT 6.5.0-pre.2）

## 背景

PLAN-071 P1～P4、BUG-239 / 240 / 241 隨 `v0.8.1-pre.7` 發佈（D580）。使用者要求 BAT 與 CT 一起做、只跑一輪聯合驗收（D554）。CT 準備單 T0594 已完成 checklist、換版工具與測試專案範本（CT D961），CT 6.5.0-pre.2 已裝進驗收用的 Claude 設定與 agy 家目錄。本單依 checklist 以交付版隔離實例自動化執行，做 BAT 端判定，結果交 CT 塔台做 CT 端判定。

## 範圍

- S1～S4（S5 選做）的全部情境、R-1、B-239 / B-240；結果檔與 BAT 端判定表。

## 不做

- 改產品程式；W8c；CT 端判定；發版。

## 驗收

- [x] checklist 與工具 SHA-256 核對
- [x] E-1～E-n 環境（含使用者完成的 E-5、plugin 安裝）
- [x] S1～S4 全部情境有結果與判定（S5 選做：已做）
- [x] B-239 / B-240 判定，BUG 單補驗證紀錄
- [x] 結果檔齊全、不含禁止附的檔；keyring LastWritten 前後紀錄
- [x] 隔離實例收尾：程序結束、runtime userData 清除；使用者安裝版 BAT 未受影響

---

## 回報區

### 完成狀態
- **狀態**：DONE（全部情境跑完並判定；BAT 端 1 項 FAIL：W4b-2，照 L177 寫 DONE＋判定表）
- **開始**：2026-11-29T19:09:56+08:00；**完成**：2026-11-29T21:37:19+08:00
- **session_id**：c367ca73-b15d-4c11-9868-48e315c25119
- **commit**：`f24270c2`（`e2e/manual/ct610-driver.ts` 加 `CT610_EXTRA_ENV` / `CT610_RUNTIME_ID`＋README）、`e3cc6a11`（BUG-239 / BUG-240 驗收紀錄）、本工單收尾 commit；未 push、未建 tag、未觸發 workflow
- **結果檔**：`%LOCALAPPDATA%/ct650-accept/results-650/`（ACC650，repo 外）：`BAT-judgement.md`（總表）、`env.md`、`R-1.md`、`W2.md`（W2/W4a/W5/W8a）、`W3.md`、`W7.md`、`W1.md`、`W9.md`、`W6.md`、`W8b.md`、`B-239.md`、`B-240.md`、`W4b.md`、`T1.md`、`T5.md`、`T2.md`（T2/T3）、`T6.md`、`T4.md`、`T7.md`、`T1b.md`，附件在同名目錄與 `S1`～`S5/`；CT 端判定欄留空給 CT 塔台

### 落點檢查
- C-0 PASS：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 PASS；C-3 PASS（`e2e/manual/` 存在）；C-2 無 branch 欄位（`main`）
- `BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`；`CT_HOME` 未設（非 worktree）

### BAT 端判定（摘要；完整表在 `results-650/BAT-judgement.md`）
| 項目 | BAT 端 | 備註 |
|---|---|---|
| R-1-1、R-1-2 | PASS | 實際編號 `U-1`；BAT 一次 Esc → 送字＋Enter |
| W2-1、W4a、W5、W8a | PASS | agy 命令 `--settings {"trustedWorkspaces":["<落點>"]} … -i '/ct-exec T0001'`；`agentSessionId` ＝ conversation id ＝ `session_ids` |
| W3-1 | PASS | `pending` → `answered`，無 `expired`；`check-w3` A～E PASS |
| W6-1、W6-2 | PASS | `blocked`／`permission`／`osc`；Esc 後 `idle`；沒有寫入 Worker 分頁 |
| W8b-1 | PASS | 一般 agy 分頁 `agy` 無 `--settings` → 信任對話框 → No 結束 |
| B-239-1、B-240-1、W4b-1 | PASS | 12 個名稱不在；agy 收到 `-i "/ct-exec T0003"`、`MSYS_NO_PATHCONV=1`；customEnv `…0007` 保留 |
| **W4b-2** | **FAIL（BAT 行為）** | 面板「執行」開的 agy 分頁 `agentKind`／`agentSessionId` = `null`；agy plugin 的 `session-start` 被 `ignored`（不被當成 agy 分頁；另 `blockedDetection: none`、標題 `New Terminal`、helper 權杖 `role=tower`） |
| T1-1、T1-3、T5-1 | PASS | `--set-role … --agent antigravity` exit 0、`hooks: ok (plugin, set 1)`、`agent-menu: ok`、面板「選單：可用」 |
| T2-1、T2-2、T3-1 | PASS | 一次 Esc → agy 略過 → 送字；使用者 Esc 後回答直接送、不送 Esc |
| T6-1 | PASS | 通知 `held` → 離開 blocked 後正好 1.0 s 送出；清單原句 `git log` 被 agy auto 模式自動核准未觸發，改用 BAT MCP 呼叫觸發 |
| T4-1 | PASS | `scope=towers` 兩列、agy 列 `claudeSessionName: null`；peer 分頁沒收到任何東西 |
| T1b-1（S5，pre.6） | PASS | `hooks: none (not-launched-by-bat)`、沒有 `agent-menu` |
| W9-2 | 未觸發 | 塔台改走自由文字並派 agy（CT 判） |
| W2-2、W3-2/3、W7-1、W1-1、W9-1、T1-2、T2-3、T1b-2 | —（BAT 不判） | W7 `check-w7` 第 3 點 FAIL：本文元資料「開始時間／完成時間」兩行被 Worker 填入（範本佔位），交 CT |
| T7-1 | 記錄 | 塔台照例外開 `ask_question` 多選；BAT 依 `menu_open` 代按 Esc 後送 `U-3：A、C`，塔台解析 A、C |
| E-7 | 交 CT（環境） | 期間內差異：真實 `~/.gemini/...docs/.sonar`（本機 Sonar 工具建立，同時段 ACC650 多處出現 `.sonar`）、`%APPDATA%/antigravity/credential-user-scope` 在 S5 agy 啟動時被寫（E-3 不轉 APPDATA 的結果）；keyring LastWritten 11:08:35Z → 12:58:45Z 只記錄 |

### 驗證證據分道
- source／docs：checklist SHA-256 相符；manifest `sha256sum -c` exit 0；E-2 兩個目標 6.5.0-pre.2
- 交付版：Release `v0.8.1-pre.7` win.zip SHA-256 `57955b0c…d7267` 與 Release digest 相符；S5 `v0.8.1-pre.6` `4c60af90…ab5b` 相符
- runtime：5 個隔離實例（`e2e-650-s1`～`s5`）＋真的 claude／agy，逐項證據見結果檔
- build／tests：本單沒有改產品程式；`ct610-driver.ts` 的改動以實際執行驗證（5 個情境、共 9 次啟動）

### 偏差與遇到的問題
1. **驗收環境**：驅動程序（從本 session 的 Git Bash 啟動）PATH 沒有 agy（agy 在本 session 之後才安裝）→ 補在 PATH 末尾；又繼承了 `ORIGINAL_PATH`，Git Bash 分頁登入時以它重建 PATH 而找不到 agy → S3 前兩次面板派工 `agy: command not found`，第 3 次 `unset ORIGINAL_PATH` 後正常（W1 以完整路徑執行 agy 繞過）。從檔案總管啟動的 BAT 不受影響。S3 副本前兩次沒被改動（git clean），沿用（fixture `repo: S3` 需要資料夾名 S3）。
2. S1 第 1 次啟動 agy 不在 PATH、Claude 塔台第 1 次少了 `--dangerously-skip-permissions`：都在沒送訊息前重來，記在 `results-650/driver/`。
3. W9a 第 1 次送字時作用中的分頁是 W1 的 Git Bash 分頁，文字送進了它（只有 `command not found`，無副作用）；之後一律先點塔台縮圖再送。
4. W2 的 Worker 前 60 秒沒有即時另存（id 正則漏 32 碼），`w8-output.txt` 取自完整擷取的開頭；`get-state-worker.json` 在收尾後取。
5. E-3 的 `$env:USERPROFILE` 在同實例的 shell 分頁印（agy／Claude 分頁跑的是 agent），env 為整個實例共用。E-5 的 `e5-onboard-runs.txt` 不存在（推測使用者直接關視窗），但 `onboarding.json` 在、agy log 無登入提示，照常進行。S1 的 agy Worker 啟動時沒有逐次跑 `credmeta -Filter`（W1 之後才逐段跑）。
6. T6 原句（`git log`）被 agy auto 模式當安全指令自動核准，改送「用 BAT MCP `bat_whoami`」觸發權限詢問（Worker 尚未通知，沿用 T0011）。
7. S3 面板「執行」由 Playwright 直接點 DOM 按鈕（等同使用者點擊），不需請使用者協助，所以沒有向塔台提問。
8. 本單 frontmatter 的 `affects_files` 只列工單與 `e2e/manual/`，但驗收項目與 memory_overrides 要求補 BUG-239／BUG-240 驗證紀錄：照做，只在兩張 BUG 單文末加〈T1002 聯合驗收紀錄〉，狀態未改。
9. 分頁擷取中 agy 顯示的帳號 email 已一律遮罩為 `<email>`；結果檔掃描無 email、無權杖、未附 `AGYHOME` 的 `log/`／`brain/`／`conversations/`。

### 給塔台的後續建議
- 開 BUG：面板「執行」（`terminal:create-with-command`）開的 agy Worker 分頁不被當成 agy 分頁（`agentKind`／`agentSessionId`／OSC 狀態／hooks 都沒有，plugin 回報被 ignored）—— W4b-2 FAIL 的根因。
- 觀察（待查）：S1（全域 shell = pwsh）「＋ → 終端 ▸ → Git Bash」開出 pwsh 分頁。
- 結果檔交 CT 塔台填 CT 端判定（`results-650/*.md` 的「CT 端判定」欄）；W7 `check-w7` 第 3 點與 E-7 兩列差異需要 CT 判斷。

### 互動紀錄
- [19:09] 啟動：CT_MODE=yolo、CT_INTERACTIVE=0；無提問；全程未向塔台提問（S3 面板點擊可自動化，未觸發需使用者協助的情況）。

