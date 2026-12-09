---
schema_version: 1
schema_kind: workorder
id: T1081
title: "CT 協作測試：agy 塔台 ask_question 題目寫長形 XX-U-n（CT 6.8.0 Known unverified ①，隔離 BAT 實例＋真 agy）"
type: verification
status: IN_PROGRESS
started_at: "2026-12-09T07:59:59+08:00"
updated_at: "2026-12-09T07:59:59+08:00"
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-09T07:59:00+08:00"
depends_on: []
related:
  - "CT HANDOVER：BMad-Guide `_ct-workorders/_handover-2026-12-09-bat-ct680-agy-ask-question-prefix.md`（CT D1153 / D1154 / D1155，CT 工單 T0651）"
  - "步驟與判定（權威）：`C:/Users/Gower/AppData/Local/ct681-accept/agy-bat-test.md`（S1～S6 逐字輸入、E1～E9 證據、J1～J13 判定表、第 7 節禁止事項）；比對工具 `ct681-accept/tools/check-agy-text.py`"
  - "BAT 基礎：`e2e/t0993-open-agy-as-tower.spec.ts`（隔離實例「+ → 以塔台開啟 Antigravity」、agy 塔台宣告）、`e2e/t1075-acceptance-ui.spec.ts`（真 agy、reload 後回答 Recovery「保留」）、`e2e/fixtures/electron-isolation.ts`；CLAUDE.md「Antigravity CLI（agy）分頁」節、「待辦分頁的契約 v2 清單與回答」節〈專案前綴〉"
affects_files:
  - e2e/t1081-agy-tower-prefix.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1081-ct680-agy-tower-ask-question-prefix-test.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依步驟檔逐字執行：S1～S6 的輸入一字不改；證據存 E1～E9 指定的檔名（`ACC/bat-evidence/`，ACC = `C:/Users/Gower/AppData/Local/ct681-accept/`）；判定照 J1～J13。重測前照步驟檔第 2 節 `git reset --hard initial && git clean -fd` 並開新的 agy 塔台分頁。遵守步驟檔第 7 節禁止事項（只改 `PA/` 與 `bat-evidence/`，不改使用者層 skill）。"
  - "🔴 只用隔離 BAT 實例（`launchIsolated`）；不碰使用者正在用的 BAT。🔴 agy 用真模型與使用者本機登入：不要改 agy 子程序的 HOME / USERPROFILE（否則找不到 `~/.gemini/config/skills/` 的 CT 6.8.0 與登入）；若隔離方式必須改家目錄，把 8 個 CT skill 目錄複製到隔離家目錄同一相對位置，並確認登入仍可用。agy 登入失效 → 停下回報 `BLOCKED`（需要使用者重新登入），不要嘗試登入。"
  - "🔴 不改產品程式；新增的 spec / fixture 只為驅動測試。🔴 不修 CT 任何東西；FAIL 只歸因（CT 條文 / agy 模型行為 / BAT），附證據路徑。BAT 端若是 BAT 問題，回報區列證據，由塔台開 BUG。"
  - "🔴 證據與回報不寫任何權杖值、不寫使用者家目錄以外的個資；回報區路徑可寫 `ACC/…`。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。真模型回覆的措辭與步驟檔「例」不同但意思相同，照步驟檔的比對方式判定（題號長形 / 裸短形以 `check-agy-text.py` 為準）。"
---

# T1081 — CT 協作測試：agy 塔台 ask_question 長形題號

## 背景

CT 6.8.0 加了專案前綴（頂層 `id_prefix`）；Claude Code / Codex 塔台已在 CT T0647 實測，Antigravity CLI（agy）塔台的原生選單 `ask_question` 題目是否寫長形 `XX-U-n` 還沒實測（CT CHANGELOG〈Known unverified〉①）。這需要 BAT 開 agy 塔台分頁（`agent-menu: ok`），CT Worker 做不到，所以由 BAT 跑。CT 已備好測試專案 `ACC/proj-agy-xx/`（HEAD `c227f6d`，tag `initial`）與步驟檔。

## 任務

1. worktree 內 `npm ci`、`node node_modules/electron/install.js`、`npx vite build`；記錄 E8（BAT 版號、CT `SKILL.md` 版本註解、`agy --version`、agy 模型名）。
2. 新增 `e2e/t1081-agy-tower-prefix.spec.ts`：隔離 BAT 實例開工作區於 `PA/`，「+ → 以塔台開啟 Antigravity」開 agy 塔台分頁，依步驟檔 S1～S6 送輸入、等 agy 回合結束、讀 xterm 畫面與 `ask_question` 選單文字（截圖＋文字）、讀狀態檔與待辦分頁、在選單作答（S3-a）、在待辦分頁作答（S4-b）、按 Esc（S5-c）。每步存 E1～E7、E9 證據，並跑 `check-agy-text.py` / `check-frontmatter.py`。
   - 真模型的時序不穩：等待以畫面 / 狀態檔變化為準（給足逾時），不要固定 sleep；某步卡住可依步驟檔第 3 節說明的退路處理（例：S3 沒開選單 → 改送 `重問 XX-U-1`）。
3. 跑完整流程 1 次；某步因時序或模型偶發失敗，可依步驟檔第 2 節重置後再跑 1 次（記兩次結果）。
4. 回報區：J1～J13 每列 PASS / FAIL / N/A，FAIL 附歸因與證據路徑；① 的結論一句話（方便塔台轉給 CT）。commit 新 spec 到 `ct/T1081`。

## 驗收

- J1～J13 都有判定與證據路徑；E1～E9 證據檔存在於 `ACC/bat-evidence/`（不含權杖）。
- 不改產品程式、不改 CT、不碰使用者的 BAT 與使用者層 skill。

---

## 回報區

> 由 Worker 填寫。

### 完成狀態

### 產出摘要

### 互動紀錄

### Renew 歷程

### 遭遇問題

### 隔離分支證據（僅 `isolation: worktree` 工單，v5.3.0+）

### 回報時間
