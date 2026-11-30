---
schema_version: 1
schema_kind: workorder
id: T1041
title: "CT 6.5.2 × BAT 0.8.2-pre.3 小聯合驗收（BAT 主導隔離實機自動化）：SX X-3b＋對照組＋C-1-4、SG G-2、SC C-1"
type: research
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T18:45:50+08:00"
started_at: "2026-11-30T18:47:01+08:00"
updated_at: "2026-11-30T19:37:55+08:00"
completed_at: "2026-11-30T19:37:55+08:00"
session_ids:
  - "55095606-7f37-4c16-81e9-efde7deb0d2d"
depends_on: []
related:
  - "CT 通知（跨 session，2026-11-30 18:4x）：CT T0611 已收單（CT D999，commit `a2261e0`）；CT 6.5.2 `0.8.2-pre.3` 字樣 `395c24d`；checklist `ACC652/checklist-652.md`（SHA-256 `9c1c4cc94d0d7057f0927441e5a6244275e3531311855e3a5280dd4a8768150a`）；前例 T1035（CT 6.5.1）；BAT D672 / D676 / D677；BUG-256 / 257 / 258"
affects_files:
  - _ct-workorders/T1041-joint-acceptance-ct652-bat082pre3.md
  - _ct-workorders/BUG-256-ps51-agy-dispatch-trust-json-split.md
  - _ct-workorders/BUG-257-codex-trust-prompt-not-waiting.md
  - _ct-workorders/BUG-258-panel-dispatched-worker-no-ct-mode.md
  - e2e/manual/
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 驗收單：**不改產品程式**。驅動腳本放 scratchpad 或沿用 `e2e/manual/`（T1002 / T1035 的 `ct610-driver.ts`、`ct-accept-act.mjs`、`ct-accept-watch.mjs`）；有重用價值的改動可 commit 到 `e2e/manual/`，只 `git add` 明確路徑、`git commit --only`；不 push、不建 tag、不觸發 workflow。主 checkout 只寫本工單檔、`affects_files` 列的 BUG 單（只補〈驗證紀錄〉，狀態由塔台改）與 `e2e/manual/`。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；長內容用 Write / Edit（R-G005）。"
  - "🔴 照 checklist 執行：`ACC652` = `%LOCALAPPDATA%/ct652-accept/`。開工先核對 checklist SHA-256 = `9c1c4cc94d0d7057f0927441e5a6244275e3531311855e3a5280dd4a8768150a`，以 `cat` 讀完整份 `checklist-652.md`（不用 Read 工具讀 ACC652 下的檔，T1035 偏差 6：會觸發 sonar hook 建 `.sonar/`），再核對其他檔 SHA-256：`ct-swap-652.py` `8d449ee960a0c857b05feb1138180d69f17800d0cf15168320e6d50346c9eedb`、`cleanup-652.sh` `5ba87c6509bbd80644eb5fbd585fe168d0ce24f6b5461d66e76b30e6ef15f223`、`cfg-652-manifest.sha256` `5d9875d89a3862c41ace26c78c73932d77db4e60e2fd8759c29b0460424a4810`、`mk-manifest-652.sh` `c70553772e84c09f8de73023d4595c5a61dfb6fb5405c1ad4675cf38247e4848`（`snap-real.sh`、`credmeta.ps1` 與 ct651 相同）。做 § 1（E-1 `sha256sum -c` 核對 manifest、E-2 三個目標跑 `status` 都要 6.5.2、`CODEX_HOME` 放 BAT 主行程 env、E-4 的兩次 `codex --version` 都在隔離 shell 分頁跑（T1035 偏差 5 不得再犯）、C-1-4 開跑前確認 `codex-home/config.toml` 沒有 `runs-652` 的 `[projects]`）→ § 2 順序跑 § 3 SX（X-3b、X-3b 對照組、C-1-4）→ § 4 SG（G-2，含 `runs-652/SG space/` 半形空白路徑那次；userData `shell` 改 `\"powershell\"`，做完改回）→ § 5 SC（C-1）。結果一律寫 `ACC652/results-652/`，檔名照 checklist § 1.7。checklist 與本工單衝突時以 checklist 為準並在回報區註明；checklist 不清楚時依 ct-exec § Questions For Tower 問塔台。"
  - "🔴 交付版：GitHub Release `v0.8.2-pre.3` 的 `win.zip`（`gh release download v0.8.2-pre.3 -R gowerlin/better-agent-terminal`，`gh` 一律帶 `-R`），下載後核對 Release 的 SHA-256；以 `launchIsolated`（`BAT_E2E_EXECUTABLE`）＋每情境自己的 `--runtime=e2e-652-<情境>`。🔴 不碰使用者正在用的安裝版 BAT 與它的 userData；不用預設 runtime。"
  - "🔴 隔離：Claude 端 `ct620-accept/claude-config/`；agy 端 `ct650-accept/agy-home/`（照 CT D953：`USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` 轉到 agy-home，不轉 `APPDATA` / `LOCALAPPDATA`）；Codex 用 `ct651-accept/codex-home/`（`auth.json` CT 已重新複製；Codex 自訂參數不要放 `projects`）。🔴 不在真實 home 執行 agy / codex、不改使用者真實的 `~/.codex` / `~/.claude` / `~/.gemini`。登入檔內容不讀、不記。"
  - "🔴 要看的 BAT 修正：X-3b ＝ BUG-258（T1039：面板「▶ 執行」派出的 Worker 綁定塔台時帶塔台宣告的 `CT_MODE`，yolo 另加 `CT_INTERACTIVE=0`；對照組 `--mode ask` 只預填不送出）；G-2 ＝ BUG-256（T1037：PS 5.1 分頁信任 JSON 依 Windows 命令列規則跳脫，`started:`、不是 exit 8、沒有 `--settings must be a JSON object`）；C-1-4 ＝ BUG-257（T1038：codex 派工加 `projects` 信任該次 cwd，沒有 Trust this folder 提示）。面板「▶ 執行」以 Playwright 點 DOM（T1035 已證可行），點不到才依 ct-exec § Questions For Tower 問塔台；🔴 不得自己問使用者。"
  - "🔴 驅動注意（T1035 偏差 1）：`ct-accept-act.mjs` 對隱藏分頁送鍵會進作用中分頁；送字前一律先點目標縮圖並確認作用中分頁，再送。headless 時契約 2 塔台的送出 Enter 照 checklist 規則。"
  - "🔴 判定：每項（X-3b、X-3b 對照組、C-1-4、G-2 兩次、C-1）寫 PASS / FAIL / 未觸發 / 未驗＋證據檔名；FAIL 分「BAT 行為」「CT 行為」「環境」。總表 `results-652/BAT-judgement.md`，CT 端判定欄留空。判定後在 BUG-256 / 257 / 258 各補〈驗證紀錄〉（狀態不改）。🔴 不寫 BMad-Guide repo；CT 端判定由 CT 塔台做，通知 CT 由塔台負責（Worker 不通知 CT）。驗收後照 checklist § 1.8 清理 `codex-home/auth.json`（先 dry-run）、隔離實例全部關閉。"
  - "🔴 公開 repo（D176）：回報區不寫帳號、email、家目錄真實路徑（寫 `<使用者資料夾>`）、權杖；結果檔裡的 email 遮罩為 `<email>`。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177；有 FAIL 也照實寫 DONE＋判定表，或 PARTIAL 附原因）。"
---

# T1041 — CT 6.5.2 × BAT 0.8.2-pre.3 小聯合驗收

## 背景

`v0.8.2-pre.3` 帶了 BUG-256 / 257 / 258 的修正（D676）。CT D996：CT 6.5.2 搭 BAT 0.8.2-pre.3 一起出，pre.3 發佈後由 CT 準備小聯合驗收、BAT 跑（D672）。CT 已收單 T0611（CT D999）並通知 BAT 開單（D677）。分工照 T1035：CT 準備 → **BAT 主導隔離實機自動化（本單）** → CT 判定。

## 範圍

- checklist `ACC652/checklist-652.md` § 1 環境 → § 3 SX（X-3b、X-3b 對照組、C-1-4）→ § 4 SG（G-2，兩次）→ § 5 SC（C-1）。結果 `ACC652/results-652/`。

## 不做

- 改產品程式；寫 BMad-Guide repo；發版；通知 CT（塔台做）；BUG-259（另案）。

## 驗收

- [x] § 1 環境核對紀錄（checklist 與各檔 SHA-256、manifest、三目標 `status` 6.5.2、交付版 SHA-256、`CODEX_HOME`、`config.toml` 無 `runs-652` 的 `[projects]`）
- [x] X-3b、X-3b 對照組、C-1-4、G-2（兩次）、C-1 的 BAT 端判定表（PASS / FAIL / 未觸發 / 未驗＋證據檔名）
- [x] BUG-256 / 257 / 258 補〈驗證紀錄〉
- [x] `codex-home/auth.json` 清理（dry-run → 實清）；SG 的 userData `shell` 已改回；隔離實例收尾

---

## 回報區

### 完成狀態
- **狀態**：DONE（§ 1 環境、SX、SG×2、SC 全部跑完；BAT 端 0 項 FAIL，X-3b-5（可選）與 G-2-4 未觸發）
- **開始**：2026-11-30T18:47:01+08:00；**完成**：2026-11-30T19:37:55+08:00
- **session_id**：55095606-7f37-4c16-81e9-efde7deb0d2d
- **commit**：`28481857`（BUG-256／257／258 補〈驗證紀錄〉，狀態未改）、本工單收尾 commit；`e2e/manual/` 沒有改動（輔助腳本只放 scratchpad）；未 push、未建 tag、未觸發 workflow
- **結果檔**：`<使用者資料夾>/AppData/Local/ct652-accept/results-652/`（ACC652，repo 外）：`BAT-judgement.md`（總表）、`env.md`、`X-3b.md`（含對照組）、`C-1-4.md`、`G-2.md`（G-2b、G-2a）、`C-1.md`；附件在同名目錄與 `X-3b-ask/`、`G-2b/`、`G-2a/`、`SX/`、`SGb/`、`SGa/`、`SC/`、`env/`、`driver/`；CT 端判定欄與〈CT 端判定說明〉留空給 CT 塔台

### 落點檢查
- C-0 PASS：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 PASS；C-3 PASS（BUG-256／257／258 與 `e2e/manual/` 都存在）；C-2 無 branch 欄位（`main`）
- `BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`；`CT_HOME` 未設（非 worktree）；`CT_MODE=yolo`、`CT_INTERACTIVE=0`；`BAT_REMOTE_TOKEN` 已設定

### BAT 端判定（摘要；完整表在 `results-652/BAT-judgement.md`）
| 項目 | 修正 | BAT 端 | 備註 |
|---|---|---|---|
| E-1～E-8 | — | PASS | checklist／腳本／manifest SHA-256 相符；三目標 6.5.2；Release win.zip SHA-256 `3d7bedef…79ed` ＝ digest；`CODEX_HOME` 在主行程 env；E-4 前後都在隔離 shell（agy 1.5.20、codex 0.172.0），E-7 無 `~/.codex/tmp/arg0-windows/` 差異 |
| X-3b-1 | BUG-258 | PASS | `customEnv` `CT_MODE=yolo`、`CT_INTERACTIVE=0`；Worker `printenv` 相同 |
| X-3b-2 | BUG-258 | PASS | Worker `--submit`，塔台不按鍵自動收單 |
| X-3b-3 | BUG-258 | PASS | `CT_MODE=ask`、無 `CT_INTERACTIVE` |
| X-3b-4 | BUG-258 | PASS | 30 秒後仍預填 `T0002 完成`；腳本 Enter 後收單 |
| X-3b-5（可選） | BUG-258 | 未觸發 | 沒做 |
| C-1-4 | BUG-257 | PASS | 命令列 `-c 'projects={''<SX 副本>''={trust_level=''trusted''}}'`；Codex Worker 無信任提示；`config.toml` `runs-652` 前後 0 行；`started:` exit 0 |
| G-2-1／2／3（G-2b 含空白） | BUG-256 | PASS | 5.1：`\"`＋` `；`started:` exit 0；真 agy 無 JSON 錯誤、無信任提示；Worker `--submit`、塔台收單 |
| G-2-1／2／3（G-2a） | BUG-256 | PASS | 同上（無空白） |
| G-2-4 | — | 未觸發 | 沒失敗 |
| C-1-1 | — | PASS | 無選單紀錄，待辦分頁顯示 U-1 |
| C-1-2 | — | （CT 端） | 記錄：`_decision-log.md` 建立、D001、`next_ids.decision` D002 |
| C-1-3（可選） | — | PASS | A-1 從待辦分頁消失；D002、`next_ids.decision` D003 |

### 驗證證據分道
- source／docs：checklist SHA-256 `9c1c4cc9…150a` 相符；其他 4 檔與工單相符、`snap-real.sh`／`credmeta.ps1` 與 ct651 相同；manifest `sha256sum -c` 開始 exit 0，結束時只有 `CXHOME/config.toml` 不同（SC 塔台答信任，預期）；三目標 `status` 6.5.2；使用者層 `status` 6.5.1
- 交付版：Release `v0.8.2-pre.3` win.zip，SHA-256 ＝ Release digest，`resources/package.json` `0.8.2-pre.3`
- runtime：5 個隔離實例（`e2e-652-env`／`sx`／`sgb`／`sga`／`sc`）＋真的 claude／agy 1.5.20／codex 0.172.0；全部 `closeIsolated`（Terminal Server 結束、runtime userData 刪除），無殘留程序
- build／tests：本單沒有改產品程式、沒有改 `e2e/manual/`

### 偏差與遇到的問題
1. **送字到錯的分頁**（T1035 偏差 1 再現一次）：X-3b 對照組第一次 `*config auto-session ask` 沒先點塔台縮圖，進了作用中的 T0001 Worker 分頁；Worker 回覆是塔台指令、沒有執行，無副作用。之後全部改「點目標縮圖 → 確認 `.thumbnail.active` → 送」。
2. **G-2b 的 Recovery 提示**：先 seed（shell 分頁以 pwsh 7 起）再設 `shell: "powershell"`＋reload，出現 View→Reload 的 Recovery 提示，選「重新開始」後 shell 分頁以 5.1 重建；G-2a 改成先設 shell 再 seed，沒有提示。不是派工的 `RECOVERY_PENDING`（R-G002 案例 E 未觸發）。
3. **`[pty-env]` 日誌標籤不存在**：本版 BAT 沒有這個標籤；X-3b 的 env 證據改用 `bat-scripts.log` 的 `terminal:create-with-command` `customEnv` 與 Worker 分頁內的 `printenv`。
4. checklist § 2「開 Claude 塔台 → 送 `/control-tower`」：BAT 已把 `/control-tower` 當啟動參數，不必另送（checklist 與實際不同，以實際為準）。
5. E-5：空資料夾（非 git）`runs-652/onboard-codex/` 手動開 Codex 分頁**沒有**信任提示、也沒有沙箱設定畫面（checklist 寫「手動開的 Codex 分頁照舊會問」）；SC（git repo）的 Codex 塔台分頁有問。
6. X-3b-1「工作區環境變數手動設的 `CT_MODE` 不傳」：本輪沒有設工作區環境變數，未驗。
7. BUG 單〈驗證紀錄〉以 heredoc（引號 `'EOF'`）附加，非 Edit 工具；已以 bytes 檢查反斜線（` `、`\"`、`runs-652\SX`）與換行（LF）都正確。
8. 結果檔中 agy／claude 畫面帶出的帳號 email 已全部遮罩為 `<email>`；未附 `AGYHOME` 的 `log/`／`brain/`／`conversations/`、`CXHOME/auth.json`、rollout 內容。

### 給塔台的後續建議
- BUG-256／257／258：BAT 端驗收全部 PASS，可依 CT 端判定改 CLOSED（狀態由塔台改）。
- 交 CT 塔台（`BAT-judgement.md`〈交 CT 塔台的發現〉）：T0001 Worker 把名稱清單與 `printenv` 串在同一指令；T0003 Codex Worker 回報區〈Renew 歷程〉留範本文字；G-2b 塔台說明「BAT 不加 `--dangerously-skip-permissions`」與實際不符。結果檔交 CT 塔台填 CT 端判定（通知 CT 由塔台負責）。
- checklist 回饋（下一輪）：E-5「手動開的 Codex 分頁照舊會問信任」只在 git repo 成立；§ 2 開 Claude 塔台不必另送 `/control-tower`；SG 先設 shell 再 seed 可避免 Recovery 提示；BAT 沒有 `[pty-env]` 標籤，改看 `create-with-command` 的 `customEnv`。
- 驅動改善（低優先，沿用 T1035 建議）：`ct-accept-act.mjs` 的 `send`／`key` 在目標分頁不是作用中時應先切換或報錯。
- 觀察（BAT）：G-2b agy Worker 啟動瞬間 OSC `blocked reason=input` 1.03 秒後自行清除（G-2a 無），未影響派工。

### 互動紀錄
- [18:47] 啟動：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；全程未向塔台提問（面板「▶ 執行」由 Playwright 點 DOM 成功，checklist 沒有不清楚而需提問之處）。
