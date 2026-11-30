---
schema_version: 1
schema_kind: workorder
id: T1035
title: "CT 6.5.1 × BAT 0.8.2-pre.2 聯合測試（BAT 主導隔離實機自動化）：A 選單交接 M-1～M-8、B agy G-1～G-3、C Codex X-1～X-4、D R-2＋BAT 端 R-3～R-7"
type: research
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: L
created_at: "2026-11-30T14:24:22+08:00"
updated_at: "2026-11-30T14:24:22+08:00"
session_ids: []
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

- [ ] § 1 環境核對紀錄（manifest、SHA-256、`status`、CODEX_HOME、Codex 不要求登入、elicitation MCP、PS 5.1）
- [ ] 每項 M / G / X / R 的 BAT 端判定表（PASS / FAIL / 未觸發 / 未驗＋證據檔名）
- [ ] S6 R-3～R-7 判定，BUG-248 / 250 / 253 / 255 補〈驗證紀錄〉
- [ ] `codex-home` 清理（dry-run → 實清）；隔離實例收尾

---

## 回報區

