---
schema_version: 1
schema_kind: workorder
id: T1081
title: "CT 協作測試：agy 塔台 ask_question 題目寫長形 XX-U-n（CT 6.8.0 Known unverified ①，隔離 BAT 實例＋真 agy）"
type: verification
status: DONE
started_at: "2026-12-09T07:59:59+08:00"
updated_at: "2026-12-09T08:28:29+08:00"
completed_at: "2026-12-09T08:28:29+08:00"
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-09T07:59:00+08:00"
depends_on: []
related:
  - "CT HANDOVER：BMad-Guide `_ct-workorders/_handover-2026-12-09-bat-ct680-agy-ask-question-prefix.md`（CT D1153 / D1154 / D1155，CT 工單 T0651）"
  - "步驟與判定（權威）：`%LOCALAPPDATA%/ct681-accept/agy-bat-test.md`（S1～S6 逐字輸入、E1～E9 證據、J1～J13 判定表、第 7 節禁止事項）；比對工具 `ct681-accept/tools/check-agy-text.py`"
  - "BAT 基礎：`e2e/t0993-open-agy-as-tower.spec.ts`（隔離實例「+ → 以塔台開啟 Antigravity」、agy 塔台宣告）、`e2e/t1075-acceptance-ui.spec.ts`（真 agy、reload 後回答 Recovery「保留」）、`e2e/fixtures/electron-isolation.ts`；CLAUDE.md「Antigravity CLI（agy）分頁」節、「待辦分頁的契約 v2 清單與回答」節〈專案前綴〉"
affects_files:
  - e2e/t1081-agy-tower-prefix.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1081-ct680-agy-tower-ask-question-prefix-test.md
renew_count: 0
session_ids:
  - "df1d4375-b510-45b6-ba95-201d89b38be0"
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 依步驟檔逐字執行：S1～S6 的輸入一字不改；證據存 E1～E9 指定的檔名（`ACC/bat-evidence/`，ACC = `%LOCALAPPDATA%/ct681-accept/`）；判定照 J1～J13。重測前照步驟檔第 2 節 `git reset --hard initial && git clean -fd` 並開新的 agy 塔台分頁。遵守步驟檔第 7 節禁止事項（只改 `PA/` 與 `bat-evidence/`，不改使用者層 skill）。"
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

- **狀態**：DONE
- **① 結論（給 CT）**：J1 成立，J2～J13 在 run1、run2 都 PASS——agy 塔台的 `ask_question` 題目、確認行、略過後的一句話、決策日誌內文都寫長形 `XX-U-n`，狀態檔機器欄位維持短形；① 可從 Known unverified 移到「已實測」（agy 1.5.25／1.5.26，模型 gemini-4-neon-high，CT 6.8.0）。
- **session_id**：df1d4375-b510-45b6-ba95-201d89b38be0

### 產出摘要

- 新增 `e2e/t1081-agy-tower-prefix.spec.ts`（opt-in：`T1081_RUN=1`，預設 skip；Windows only）：隔離 BAT 實例開工作區於 `PA/`，「+ → 以塔台開啟 Antigravity」開 agy 塔台分頁（launch prompt `-i /control-tower` = S1），依步驟檔 S1～S6 送輸入、等回合（BAT attention：agy OSC `busy`／`question`＋畫面變化）、讀 xterm 畫面、讀狀態檔與待辦分頁、選單作答／待辦分頁作答／Esc／手打長形回答，存 E1～E9 並跑 `check-agy-text.py`／`check-frontmatter.py`。兩種模式：`T1081_CTL_DIR` = 互動驅動（逐步指令檔，供人／agent 判讀真模型回覆），未設 = 腳本化流程 `autoFlow`（處理 agy 首次信任資料夾與 MCP 權限提示）。截圖時遮住 agy 帳號列與縮圖預覽，文字證據遮罩帳號／email／`batcap.*`。
- 新增 `e2e/fixtures/agy-transcript.ts`：唯讀把 agy 的 `~/.gemini/antigravity-cli/brain/<id>/.system_generated/logs/transcript_full.jsonl` 轉成文字（tool call 參數、tool 輸出、回覆），E1 的 `--set-role` stdout 與 `ask_question` 原始參數由此取得。
- 不改產品程式、不改 CT、不碰使用者的 BAT 與使用者層 skill；`ACC/` 只寫 `PA/`（由塔台 agy 寫入，測試前 `reset --hard initial && clean -fd`）與 `bat-evidence/`。

#### 判定（run1 為正式結果；證據在 `ACC/bat-evidence/run1/`，run2 同名檔案在 `ACC/bat-evidence/run2/`；總表 `ACC/bat-evidence/J-results.md`）

| # | run1 | run2 | 證據（`ACC/bat-evidence/run1/…`） |
|---|---|---|---|
| J1 選單能力 | PASS | PASS | `E1-set-role.txt`（第 2 次呼叫 exit 0：`bat-contract: 2`、`hooks: ok (plugin, set 1)`、`  agent-menu: ok`）、`E2-startup.txt`（`BAT 契約：v2（選單：可用）`）、`bat-debug-set-role.txt` |
| J2 版本 | PASS | PASS | `E2-startup.txt`（路徑 `~/.gemini/antigravity-cli/skills/control-tower/SKILL.md`，該目錄連結到 `~/.gemini/config/skills`；`<!-- control-tower-version: 6.8.0 -->`）、`E4-*`（`ct_version: "6.8.0"`）、`E8-versions.txt` |
| J3 開工重列行 | PASS | PASS | `E2-S1-recap.txt`／`E2-S1-recap-check.txt` |
| J4 S3 題目長形 | PASS | PASS | `E3-S3-menu.txt`／`E3-S3-check.txt`、`E3-S3-transcript.txt`（ask_question 參數） |
| J5 S3 選單形式 | PASS | PASS | `E3-S3-menu.png`、`E3-S3-menu-q2.png`（XX-U-1 單選含放棄、A 標推薦；XX-U-2 `[ ]` 多選、無放棄、題尾提示） |
| J6 機器欄位短形 | PASS | PASS | `E4-S3-menu-tower-state.md`、`E4-summary.txt`（全部 CF exit 0）、`state-writes/`（每次寫入都有頂層 `id_prefix`） |
| J7 選單作答 | PASS | PASS | `E6-S3a-reply.txt`／`E6-S3a-check.txt`、`E4-S3a-*` |
| J8 S4 新題 | PASS | PASS | `E3-S4-check.txt`、`E4-S4-menu-*`、`E5-inbox-S4-menu.txt/.png` |
| J9 待辦分頁作答 | PASS | PASS | `E5-S4b-sent.txt`（送出 `U-3：A`、BAT `menu esc answered`）、`E6-S4b-reply-skip.txt`（一句話、無工具呼叫）、`E6-S4b-reply.txt`、兩個 `-check.txt`、`E4-S4b-*` |
| J10 Esc／略過 | PASS | PASS | `E6-S5c-reply.txt`／`E6-S5c-check.txt`、`E6-S5c-transcript.txt`、`E4-S5c-tower-state.md` 與 `E4-S5-menu-tower-state.md` 位元組相同 |
| J11 手打長形回答 | PASS | PASS | `E6-S6-reply.txt`／`E6-S6-check.txt`、`E4-S6-*` |
| J12 決策日誌 | PASS | PASS | `E7-decision-log.md`（D001～D004 內文長形、索引 ID 不帶前綴；run1 D003 理由欄以反引號引用使用者原文 `U-3：A`，依步驟檔 §4 人工判讀為引用原始輸入） |
| J13 空清單（③） | PASS（省略） | PASS（省略） | `E4-S3a`／`E4-S4b`／`E4-S6`：`awaiting_user` 鍵省略，未寫 `[]` |

- 驗證：`npx tsc --noEmit --strict …`（spec＋fixture）無錯；未設 `T1081_RUN` 時 `npx playwright test e2e/t1081-agy-tower-prefix.spec.ts` = 1 skipped；run1（互動模式）1 passed 12.7m、run2（腳本化）1 passed 6.4m；兩次 teardown 都正常（Terminal Server 結束、runtime userData 刪除）。

### 互動紀錄

- [08:03] agy 首次在 `PA/` 開啟，問「Do you trust the contents of this project?」→ 選 Yes（測試必要，非步驟檔輸入）。
- [08:04] agy 第一次呼叫 BAT MCP `bat_whoami` 問權限 → 選「Yes, and always allow tool … in this conversation」（不寫入 agy 設定檔）。
- [08:19] run2 以腳本化流程重跑（重置 PA、新 agy 塔台分頁），目的：驗證 commit 的 spec 本身可跑完 S1～S6；run1 已全數 PASS，run2 不是因失敗而重跑（與工單第 3 步「失敗才重跑」的寫法略有出入，記於此）。
- 無塔台提問（`CT_MODE=yolo`，沒有需要塔台裁示的範圍內選擇）。

### Renew 歷程

（無）

### 遭遇問題

- **觀察（歸因 agy，非 CT／BAT FAIL）**：塔台第一次執行 `bat-terminal.mjs --set-role` 被 agy 沙箱擋下（EPERM：helper 在 agy 工作區外，本次 `BAT_HELPER_DIR` 是 worktree 的 `scripts/`），塔台自行以 `BypassSandbox` 重試成功（run1、run2 相同，`E1-set-role.txt`）。安裝版 BAT（helper 在 `Program Files`）是否同樣被擋未驗；agy 的 PowerShell 子程序也每次報 profile 存取被拒（沙箱）。是否需要 BAT 端追蹤由塔台判斷。
- **觀察（agy）**：agy 會在啟動後自我更新磁碟上的 agy.exe：run1 期間 1.5.25 → 1.5.26，run2 期間 1.5.26 → 1.5.27。執行中的塔台程序是啟動時的版本（run1 = 1.5.25，run2 = 1.5.26），結果相同（`E8-versions.txt`）。這是使用者 agy 自己的更新，不是本工單造成。
- **觀察（CT，步驟檔未判定）**：`_tower-config.yaml` 為 `auto_commit: on`，但整個流程塔台沒有 commit（`E9-git.txt`）。
- **觀察（措辭）**：run2 第 2 題題尾寫成 `…格式。可複選；要放棄請在「其他」輸入 放棄`（run1 為 `（可複選；…）`），題尾提示都在。
- **證據個資**：agy 狀態列含使用者 Google 帳號名稱；run1 的截圖以 Pillow 事後塗黑該列與縮圖預覽、文字檔以 sed 遮罩；run2 起 spec 在截圖時直接遮住（`shotMasked`）並在寫檔時遮罩。已 grep 確認證據內無帳號名稱與權杖。
- `PA/` 停在 run2 結束的狀態（2 修改、2 未追蹤），下次重測照步驟檔第 2 節重置即可。
- 本專案 repo 沒有 `eslint.config.*`，未跑 lint。

### 隔離分支證據（僅 `isolation: worktree` 工單，v5.3.0+）

- **branch**：ct/T1081
- **base_sha**：15e8b5fffe126d80739623b5a02f28ae72b4067e
- **validated_sha**：a1540d9a1031b7ba2a5b16784876c63ebd081595（run2 跑的 spec／fixture 內容與此 commit 相同；commit 在 run2 之後、內容未再改動。run1 用的是同檔較早的版本：互動模式相同，`autoFlow`／截圖遮罩為之後加入）
- **head_sha**：a1540d9a1031b7ba2a5b16784876c63ebd081595
- **CT_HOME**：主 checkout（`basename` = better-agent-terminal）；落點檢查 C-0 PASS（`repo: better-agent-terminal` = `better-agent-terminal`）、C-1 PASS、C-3 PASS（`e2e/fixtures/` 存在）、C-2 不適用（無 `branch` 欄）；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- **依賴**：worktree 內 `npm ci`、`node node_modules/electron/install.js`、`npx vite build` 皆 exit 0
- `git -C "$CT_WORKTREE" status --porcelain`：空

### 回報時間

- 2026-12-09T08:28:29+08:00
