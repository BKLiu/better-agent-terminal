---
schema_version: 1
schema_kind: workorder
id: T1035
title: "CT 6.5.1 × BAT 0.8.2-pre.2 聯合測試（BAT 主導隔離實機自動化）：A 選單交接 M-1～M-8、B agy G-1～G-3、C Codex X-1～X-4、D R-2＋BAT 端 R-3～R-7"
type: research
status: DONE
repo: better-agent-terminal
priority: P2
sizing: L
created_at: "2026-11-30T14:24:22+08:00"
updated_at: "2026-11-30T17:12:13+08:00"
started_at: "2026-11-30T14:25:12+08:00"
completed_at: "2026-11-30T17:12:13+08:00"
session_ids:
  - "2e098e0a-fd29-415a-a91e-50cd9606ca92"
depends_on: []
related:
  - "CT HANDOVER BMad-Guide `_ct-workorders/_handover-2026-11-30-ct651-bat082pre2-joint-test.md`（ACKNOWLEDGED，CT D990 / D991）；CT 準備單 T0608（CT D992，commit `ec615b9`）；checklist `ACC651/checklist-651.md`（SHA-256 `2b81ff164dcd1771369c12483b1ee33fa6a6824f6a30cc7726fe646732ec0035`）；前例 BAT T1002 / T1011（CT 6.5.0）；BAT D658 / D659；BUG-248 / 250 / 253 / 255、T1029"
affects_files:
  - _ct-workorders/T1035-joint-acceptance-ct651-bat082pre2.md
  - _ct-workorders/BUG-248-agy-plugin-install-silent.md
  - _ct-workorders/BUG-250-inbox-answer-queued-menu-not-closed.md
  - _ct-workorders/BUG-253-agy-tab-resize-jumps-to-top.md
  - _ct-workorders/BUG-255-links-not-clickable-under-mouse-tracking.md
  - e2e/manual/
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 驗收單：**不改產品程式**。驅動腳本放 scratchpad；有重用價值的可 commit 到 `e2e/manual/`（比照 T1002 的 `ct610-driver.ts`），只 `git add` 明確路徑、`git commit --only`；不 push、不建 tag、不觸發 workflow。主 checkout 只寫本工單檔、`affects_files` 列的 BUG 單（只補〈驗證紀錄〉，狀態由塔台改）與 `e2e/manual/`。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；長內容用 Write / Edit（R-G005）。"
  - "🔴 照 checklist 執行：`ACC651` = `%LOCALAPPDATA%/ct651-accept/`。開工先核對 checklist SHA-256 = `2b81ff164dcd1771369c12483b1ee33fa6a6824f6a30cc7726fe646732ec0035`，讀完整份 `checklist-651.md`，做 § 1（E-1 核對 `cfg-651-manifest.sha256` 與各檔 SHA-256、E-2 三個目標跑 `status`、E-3 隔離實例主行程 env 帶 `CODEX_HOME` = `ACC651/codex-home`、E-5 先開一次 Codex 分頁確認不要求登入、準備 elicitation MCP 與 S2 副本 `.mcp.json`、G-2 userData `shell: \"powershell\"`、S1 `_tower-state.md` 檔案監看（檔名帶毫秒））→ 依 § 3 S1 → § 4 S2 → § 5 S3 → § 6 S4（§ 7 R-2 穿插）→ § 8 S6（BAT 端 R-3～R-7）。§ 9 R-1 不做（使用者實機，BAT A-36）。結果一律寫 `ACC651/results-651/`，檔名照 checklist。checklist 與本工單衝突時以 checklist 為準並在回報區註明；checklist 不清楚時依 ct-exec § Questions For Tower 問塔台。"
  - "🔴 交付版：GitHub Release `v0.8.2-pre.2` 的 `win.zip`，下載後核對 Release 的 SHA-256；以 `launchIsolated`（`BAT_E2E_EXECUTABLE`）＋每情境自己的 `--runtime=e2e-651-<情境>`。🔴 不碰使用者正在用的安裝版 BAT 與它的 userData；不用預設 runtime。"
  - "🔴 隔離：Claude 端用 `ct620-accept/claude-config/`；agy 端用 `ct650-accept/agy-home/`（agy 隔離照 CT D953：`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 轉到 agy-home，不轉 `APPDATA` / `LOCALAPPDATA`）；Codex 用 `ACC651/codex-home/`（`CODEX_HOME` 放 BAT 主行程 env，skill 在 `codex-home/skills/`，`config.toml` 沒有 ct plugin → BAT 送 `$ct-exec`）。🔴 不在真實 home 執行 agy、不改使用者真實的 `~/.codex` / `~/.claude` / `~/.gemini` 設定；使用者的 Codex 桌面程式正在寫真實 `~/.codex`，E-7 差異照 checklist § 10 第 6 點判讀。登入檔內容不讀、不記。"
  - "🔴 M-3：塔台以 claude 預設權限模式啟動（不帶略過權限的參數），請它跑需核准的 Bash → `permission`；elicitation 用 `e2e/t0757-mouse-answer-clears-waiting.spec.ts` 第 78–93 行的零相依 stdio MCP，複製到 ACC651、以 S2 副本的 `.mcp.json` 掛上（不改 BAT 注入的 `--mcp-config`）。"
  - "🔴 BAT 端 S6（R-3～R-7，BAT 判定；CT 判定欄寫「不適用」）：R-3 BUG-248 agy 塔台按待辦分頁 plugin「安裝」→ 結果行留到 ⏻ 且說明要重開塔台分頁（若 agy-home 已裝 plugin，先在 S6 副本的測試家目錄移除 plugin 再測，不動 ct650 的 agy-home 原狀；做法寫進回報）；R-4 BUG-250 agy 塔台 `menu_open` 已寫、選單未開時從待辦分頁回答 → 已排入待送 → 開選單後代按 Esc → 送達；R-5 BUG-253 真 agy 一般模式長對話 6 種 resize 都停在底部、「捲動至底部」按鈕；R-6 T1029 agy 全螢幕滑鼠一格約 5 行；R-7 BUG-255 agy 全螢幕回覆含網址時 Shift＋點擊開啟（`shell.openExternal` 先 stub）。判定後在各 BUG 單補〈驗證紀錄〉。"
  - "🔴 使用者協助：塔台面板「▶ 執行」（X-3）若無法以腳本等價觸發，依 ct-exec § Questions For Tower 問塔台，由塔台請使用者親手點一次（寫清楚哪個視窗、哪個按鈕）。其他需要使用者的地方也一樣問塔台，🔴 不得自己問使用者。"
  - "🔴 headless 時契約 2 塔台的送出 Enter：照 checklist 規則（每次待辦分頁作答後由腳本對塔台分頁送 `\\r` 等）。agy 塔台每次 MCP 呼叫都要核准；要拒絕時不能按 Enter。"
  - "🔴 用量：照 checklist 的估計與「不夠時的順序」；每個 agy / claude / codex 回合只送 checklist 指定的訊息。M-2 的空窗可能只有幾秒，兩次都來不及就判「未觸發」。"
  - "🔴 判定：每項 M-1～M-8、G-1～G-3、X-1～X-4、R-2～R-7 寫 PASS / FAIL / 未觸發 / 未驗（附證據檔名）；FAIL 分「BAT 行為」「CT 行為」「環境」並附證據。🔴 不寫 BMad-Guide repo；CT 端判定由 CT 塔台做。驗收後照 checklist § 1.8 清理 `codex-home`（先 dry-run）。"
  - "🔴 公開 repo（D176）：回報區不寫帳號、email、家目錄真實路徑（寫 `<使用者資料夾>`）、權杖；外部測試者寫代稱。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177；有 FAIL 也照實寫 DONE＋判定表，或 PARTIAL 附原因）。"
---

# T1035 — CT 6.5.1 × BAT 0.8.2-pre.2 聯合測試

## 背景

使用者要在 BAT `0.8.2-pre.2` 發佈後，和 CT 6.5.1 做一輪聯合測試，補驗雙方還沒實測的路徑（CT D990、PLAN-024）。分工照 6.5.0：CT 準備（T0608，已收單 CT D992）→ **BAT 主導隔離實機自動化（本單）** → CT 判定。BAT 另加 R-3～R-7（D658），取代 D637 的「下一版自動驗收」。

## 範圍

- checklist `ACC651/checklist-651.md` § 1 環境 → S1（M-1、M-2、M-5、M-4、M-6、M-8、M-7）→ S2（M-3）→ S3（G-1、G-3、G-2）→ S4（X-1～X-4）→ R-2 穿插 → S6（R-3～R-7）。結果 `ACC651/results-651/`。

## 不做

- R-1（使用者實機升級，A-36）；改產品程式；寫 BMad-Guide repo；發版。

## 驗收

- [x] § 1 環境核對紀錄（manifest、SHA-256、`status`、CODEX_HOME、Codex 不要求登入、elicitation MCP、PS 5.1）
- [x] 每項 M / G / X / R 的 BAT 端判定表（PASS / FAIL / 未觸發 / 未驗＋證據檔名）
- [x] S6 R-3～R-7 判定，BUG-248 / 250 / 253 / 255 補〈驗證紀錄〉
- [x] `codex-home` 清理（dry-run → 實清）；隔離實例收尾

---

## 回報區

### 完成狀態
- **狀態**：DONE（全部情境 S1～S4、S6 跑完並判定；BAT 端 1 項 FAIL：R-3（BUG-248，部分），照 L177 寫 DONE＋判定表）
- **開始**：2026-11-30T14:25:12+08:00；**完成**：2026-11-30T17:12:13+08:00
- **session_id**：2e098e0a-fd29-415a-a91e-50cd9606ca92
- **commit**：`563ad5df`（`e2e/manual/ct-accept-watch.mjs` 加 `--ms`＋README、BUG-248／250／253／255 補〈驗證紀錄〉）、本工單收尾 commit；未 push、未建 tag、未觸發 workflow
- **結果檔**：`%LOCALAPPDATA%/ct651-accept/results-651/`（ACC651，repo 外）：`BAT-judgement.md`（總表）、`env.md`、`M-1`～`M-8.md`、`G-1`～`G-3.md`、`X-1`～`X-4.md`、`R-2`～`R-7.md`，附件在同名目錄與 `S1`／`S2`／`S3`／`S3c`／`S4`／`S4c`／`S6`／`*-writes`／`driver`／`env`；CT 端判定欄留空給 CT 塔台（S6 填「不適用」）

### 落點檢查
- C-0 PASS：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 PASS；C-3 PASS（`affects_files` 的 BUG 單與 `e2e/manual/` 都存在）；C-2 無 branch 欄位（`main`）
- `BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`；`CT_HOME` 未設（非 worktree）；`CT_MODE=yolo`、`CT_INTERACTIVE=0`

### 驗收勾選
- [x] § 1 環境核對紀錄（manifest、SHA-256、`status`、CODEX_HOME、Codex 不要求登入、elicitation MCP、PS 5.1）→ `env.md`
- [x] 每項 M / G / X / R 的 BAT 端判定表 → `BAT-judgement.md`
- [x] S6 R-3～R-7 判定，BUG-248 / 250 / 253 / 255 補〈驗證紀錄〉（`563ad5df`；狀態未改，由塔台決定）
- [x] `codex-home` 清理（dry-run → 實清：已刪 36 項、保留 `skills/`、`config.toml`、`.ct651-cxhome`）；隔離實例全部 `closeIsolated`、無殘留程序

### BAT 端判定（摘要；完整表在 `results-651/BAT-judgement.md`）
| 項目 | BAT 端 | 備註 |
|---|---|---|
| M-1-1 | PASS | M-1-2 記錄：①→② 3.712 s、②→選單 1.255 s |
| M-2-1～3 | PASS | 選單開前 0.66 s 從待辦分頁送出 → `held reason=menu-pending` → 一次 Esc → 送一次 |
| M-5-1 | PASS | S1 全程 112 份 `check-menu-order` PASS |
| M-4-1、M-4-3 | PASS | |
| M-6-1 | PASS | |
| M-8-1、M-8-2 | PASS | 4 筆時題目在選單與待辦分頁都完整 |
| M-7-1～3 | PASS | A-1 不在 `menu_open.ids` → 不代按 Esc、選單關後才送 |
| M-3-1、M-3-2 | PASS | `permission`／`elicitation` 保留、不 Esc、回合後送一次 |
| G-1-1 | PASS | G-1-2 記錄：agy 多選回傳 `A CSV, C PDF` |
| G-3-1、G-3-2 | PASS | worktree 派 agy、`--worktree keep` exit 0 |
| G-2-1 | 記錄 | PS 5.1：信任 JSON 被拆壞 → agy 立即結束、派工 exit 8 |
| X-1～X-4 | PASS | Codex `agentKind: codex`／`agentSessionId: null`；`session_ids` ＝ rollout uuid；agy ＝ `agentSessionId` |
| R-2-1 | PASS | |
| **R-3（BUG-248）** | **FAIL（BAT 行為，部分）** | 結果行出現、切頁籤仍在；但 agy 熱載入 plugin 後 hooks 回報使結果行在 ⏻ 前被清掉 |
| R-4、R-5、R-6、R-7 | PASS | BUG-250 agy／BUG-253 6／6／T1029 一格 5 行／BUG-255 Shift＋點擊 |
| E-7 | 交 CT（環境） | `~/.codex` 差異：使用者 Codex＋E-4「之後」在真實環境跑 `codex --version`（偏差） |

### 驗證證據分道
- source／docs：checklist SHA-256 相符；manifest `sha256sum -c` exit 0（結束時只有 `CXHOME/config.toml` 被 Codex 寫入，預期）；三目標 `status` 都 6.5.1；使用者層 `status` 6.5.1
- 交付版：Release `v0.8.2-pre.2` win.zip SHA-256 `6521a231…bd3d` ＝ Release digest
- runtime：8 個隔離實例（`e2e-651-env`、`s1`、`s2`、`s3`、`s3c`、`s4`、`s4c`、`s6`）＋真的 claude／agy 1.5.20／codex 0.172.0
- build／tests：本單沒有改產品程式；`ct-accept-watch.mjs --ms` 以兩種模式實跑驗證（有／無 `--ms` 的檔名），並用於全部情境

### 偏差與遇到的問題
1. **送字到錯的分頁**（驅動限制）：`ct-accept-act.mjs` 的 `focus` 對隱藏分頁無效，鍵盤輸入會進作用中分頁。發生 3 次：S4c 一次 Enter 與一句 X-3b 提示詞進了 shell 分頁（只有 command not found）；S6 一句 `agy plugin list` 進了 agy 塔台（塔台跑了一次，因此觸發 R-3 的發現）。之後都先點目標縮圖再送。
2. **M-3**：CFG 的 claude 預設 auto mode 自動核准 `git commit`（第一次空 commit `f12d2e1` 留在 S2 副本），改 Shift+Tab 切 manual mode 才觸發 `permission`。
3. **G-3**：checklist 的 `*config worker_auto_close on` 不合法，改 `done`；塔台沒問合併、自行模式 ①（不是合併工單，R-G002 不適用）。
4. **X-3a**：Codex Worker 卡在 S4c 資料夾的「Trust this folder?」→ exit 8；塔台開 A-1，驅動在 Worker 分頁按 Trust（第一次按鍵進錯分頁，A-1 早於真正按下 → 塔台改發 U-1，D001）。X-3b 面板派出的 Worker 沒有 `CT_MODE`，驅動代使用者在塔台送「T0002 完成」。面板「▶ 執行」由 Playwright 點 DOM，不需請使用者協助，所以沒有向塔台提問。
5. **E-4／E-7**：E-4「之後」在真實環境跑 `codex --version`，造成真實 `~/.codex/tmp/arg0-windows/` 一次寫入（17:05:18）。
6. 本 session 在 14:25 以 Read 讀 ACC651 的 checklist，使用者層 sonar hook 建了 `ACC651/.sonar/`；之後改用 `cat`。
7. agy 標題列顯示帳號 email：結果檔已全部遮罩為 `<email>`；未附 `AGYHOME` 的 `log/`／`brain/`／`conversations/`、`CXHOME/auth.json`、rollout 內容。
8. R-3 用 `ACC651/runs-651/S6-home/`（AGYHOME 部分複本、移除 `bat-agy`）當家目錄，不動 ct650 的 agy-home；S6-home 之後加了 `altScreenMode: always`（R-6／R-7）。

### 給塔台的後續建議
- 開 BUG（BAT）：R-3——安裝 agy plugin 後，執行中的 agy 熱載入 hooks，結果行在 ⏻ 前被 `cause=hooks-status` 清掉，MCP 仍要 ⏻（BUG-248 修法的清除條件太寬）。
- 開 BUG 或評估（BAT）：G-2——Windows PowerShell 5.1 分頁的 agy 派工必失敗（信任 JSON 雙引號被拆）；X-3——Codex 信任畫面不算「等你」；X-3——面板「▶ 執行」的 Worker 沒有 `CT_MODE`，yolo 塔台收不到完成通知。
- 觀察（BAT）：M-3 elicitation 對話框的第一個按鍵就清除 `elicitation`，保留靠殘留 `menu_open` 撐到回合結束。
- 交 CT 塔台（`BAT-judgement.md`〈交 CT 塔台的發現〉）：V651 `check-frontmatter.py` 放過壞 YAML（`S1-writes/050-144241.659.md`）、`worker_auto_close on` 不合法、合併後 `--worktree remove` 走不通、Codex 塔台沒建決策日誌、M-8 選單帶入前一則的 U-22；結果檔交 CT 塔台填 CT 端判定。
- 驅動改善（低優先）：`ct-accept-act.mjs` 的 `send`／`key` 在目標分頁隱藏時應先切到該分頁或報錯，避免送錯分頁。

### 互動紀錄
- [14:25] 啟動：CT_MODE=yolo、CT_INTERACTIVE=0；全程未向塔台提問（面板「▶ 執行」可由 Playwright 點擊，未觸發需使用者協助的情況）。
