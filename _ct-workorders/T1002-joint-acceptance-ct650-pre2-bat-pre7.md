---
schema_version: 1
schema_kind: workorder
id: T1002
title: "BAT ↔ CT 聯合驗收：BAT `v0.8.1-pre.7` × CT 6.5.0-pre.2（agy Worker W1～W9、agy 塔台 T1～T6、T7 探測、R-1、B-239 / B-240），BAT 主導自動化、BAT 端判定"
type: verification
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: L
created_at: "2026-11-29T19:04:48+08:00"
updated_at: "2026-11-29T19:09:56+08:00"
started_at: "2026-11-29T19:09:56+08:00"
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

- [ ] checklist 與工具 SHA-256 核對
- [ ] E-1～E-n 環境（含使用者完成的 E-5、plugin 安裝）
- [ ] S1～S4 全部情境有結果與判定（S5 選做）
- [ ] B-239 / B-240 判定，BUG 單補驗證紀錄
- [ ] 結果檔齊全、不含禁止附的檔；keyring LastWritten 前後紀錄
- [ ] 隔離實例收尾：程序結束、runtime userData 清除；使用者安裝版 BAT 未受影響

---

## 回報區

（Worker 填寫）
