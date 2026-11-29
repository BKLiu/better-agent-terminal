---
schema_version: 1
schema_kind: plan
id: PLAN-071
title: "支援 Google Antigravity CLI（agy）：P1 分頁 preset → P2 BAT plugin＋OSC 7501 狀態 → P3 CT Worker 派工 → P4 agy 當 CT 塔台；不內嵌"
status: DONE
priority: medium
created_at: "2026-11-29T14:26:33+08:00"
updated_at: "2026-11-30T05:53:15+08:00"
links:
  source: "使用者 2026-11-29 第一百四十二 session「評估 BAT 如何支援 Antigravity CLI」；研究 T0985；D529～D536"
  related: [T0985, T0986, "_handover-2026-11-29-agy-ct-support.md", "BMad-Guide _reply-2026-11-29-agy-ct-support.md（CT D943 / D944）"]
---

# PLAN-071 — 支援 Google Antigravity CLI（agy）

## 元資料

- **標題**：BAT 支援 agy（分頁、狀態偵測、CT Worker、CT 塔台）
- **狀態**：DONE
- **優先級**：🟡 Medium
- **類型**：功能

## 動機

Google 把 Gemini CLI 的個人使用移到 Antigravity CLI（`agy`）。T0985 研究確認 BAT 可以支援：agy 送 OSC 7501（`app=antigravity`），MCP 子程序與 hooks 繼承 env（權杖不必入檔），注入只能走 agy plugin 檔。CT 塔台同步支援 agy 當 Worker 與塔台（CT U-14：B，CT D944）。

## 使用者裁示（D536）

| 題 | 決定 |
|---|---|
| U-85 階段 | **C**：一路做到 P4 |
| U-86 派工信任對話框（P3） | **A**：派工以 `--settings` 只信任該次落點資料夾、不存檔，派工紀錄寫明 |
| U-87 agy 塔台回合訊息卡（P4） | **A**：只對契約 v2 塔台分頁解碼 OSC `done` 的 `msg`，收件即 `redactTerminalSecrets`、只在記憶體 |
| U-88 規則入口 | **A**：BAT 文件說明 agy 讀 `AGENTS.md` / `GEMINI.md`，repo / 使用者層要不要加入口由使用者決定 |
| 內嵌 | 塔台決定不內嵌（閉源、無再散佈授權、+235 MiB；D535） |

## 階段

| 階段 | 內容 | 工單 | 依賴 |
|---|---|---|---|
| P1 | 分頁 preset `antigravity-cli`、`--agent` alias、外部分頁標題、找不到 `agy` 的提示；實機看縮圖 / 右鍵 / 滾輪 | T0986 | — |
| P2 | BAT agy plugin（MCP＋`SessionStart` / `PreInvocation` / `Stop` hooks，使用者自選安裝）、OSC 7501 白名單＋Windows `AGY_CLI_OSC7501=on`、`--wait-started`、resume（`--conversation=<id>`）、`hooksStatus`；契約 H-1 / H-3 / H-4 (a)(b) / H-5 | T0988 | P1 |
| P3 | helper 派工 agy Worker（`-i`、`--dangerously-skip-permissions`、Git Bash 前綴、U-86 信任） | 待開 | P2、CT 端 skill 安裝 / 派工表 |
| P4 | agy 當 CT 塔台（`--set-role --agent` 顯示名、選單交接改看 OSC `kind=question`、U-87 回合訊息卡）；**新分頁選單加「以塔台開啟 Antigravity」入口**（D558：緊接在「以塔台開啟 Claude」之後、不標「推薦」；開 `antigravity-cli` 分頁、記 `launchRole: 'tower'`、新 session 以 `-i "/control-tower"` 帶入（agy 不收位置參數；Git Bash 套 T0946 的 `MSYS2_ARG_CONV_EXCL` 前綴；resume / PTY 仍在跑時不帶，比照 T0944）） | 待開（P2 收單後與 P3 並行） | P2、CT 6.5.0-pre.2 HANDOVER |

## CT 協作

- HANDOVER `_handover-2026-11-29-agy-ct-support.md`（ACKNOWLEDGED）；CT 依 T0985〈CT 端事實清單〉開研究單，需要 BAT 配合的項目另發 HANDOVER。
- CT 研究單 T0590 DONE（BMad-Guide `_ct-workorders/T0590-report-agy-ct-support.md`，CT commit 79ad4e9）；正式 HANDOVER 等 CT 使用者回答 7 題後發（D537）。預告要點：
  - H-1 agy session id 用 runtime 中立新欄位（例 `agentSessionId`＋`agentKind`），不放 `claudeSessionId` → **P2 設計時照此規劃，正式 HANDOVER 到後再定名**
  - H-2 `--set-role --agent antigravity`；H-3 `hooks:` 行對 agy 的值；H-4 OSC `kind=question` 對應可交接的選單狀態＋`--set-role` 輸出能力宣告；H-5 Worker 啟動確認與斷點 D
  - H-6 `-i` 派工參數、兩個 `--settings` 同時出現的合併；H-7 worktree 隔離派工的信任對話框；H-8 強制派 Claude Worker 的 `--agent` 值；H-9 安裝狀態偵測（選做；CT 6.5.0 不出 agy plugin 版，只偵測 zip 手動安裝）
  - CT 分期：6.5.0-pre.1 只做 Worker（依賴 BAT P2＋P3）；6.5.0-pre.2 做塔台（依賴 BAT P4）
- 正式 HANDOVER：BMad-Guide `_handover-2026-11-29-agy-ct-650-bat-requirements.md`（CT D951）→ BAT 契約設計 T0987 → 回覆檔 `_reply-2026-11-29-agy-ct-650-bat-requirements.md`（BAT repo，待寫）。
- BAT 回覆檔 `_reply-2026-11-29-agy-ct-650-bat-requirements.md`（D545）→ CT HANDOVER 改 ACKNOWLEDGED；CT 開 T0592（6.5.0-pre.1，agy 當 Worker，CT D954）：以 `agentSessionId` 鍵判斷支援、強制 Claude 派 `--agent claude-cli`；H-2 / H-4 的塔台端修改放 6.5.0-pre.2。BAT 發 P1～P3 版號時通知 CT，CT 開 pre.1 聯合驗收準備單。
- CT 6.5.0-pre.1（agy 當 Worker）定稿（CT T0592 DONE，CT D955，規範 commit d3ace25，zip 只打包未安裝）。BAT 驗收 P2 / P3 時對照 BMad-Guide `_ct-workorders/T0592-ct-guide-v650-pre1-antigravity-worker.md`〈給 BAT〉（路徑相對 `BMad-Control-Tower/BMad-Control-Tower-v6.5.0-pre.1/`）：`auto-session.md:989-1041`（agy Worker 主規則 1～5 點）、`:1165-1171`（agentKind / agentSessionId 讀法）、`ct-exec/SKILL.md:671-676`、`work-order-system.md:395-401`、`auto-session.md:901-908` / `:1651`（`--agent claude-cli`）、`yolo-mode.md:418-420`（斷點 D 對 agy permission / question / input）。
- P4 協作（D553 提議，CT 塔台三點都同意；CT 規範對 agy 塔台訊息卡只寫「BAT 提供，CT 不依賴」；CT pre.2 規範單等 pre.1 聯合驗收準備單開了之後才開，屆時通知 BAT）：CT 依 T0590 T 類＋H-2 / H-4 修改寫 6.5.0-pre.2 規範 → 以 HANDOVER 或草稿通知 BAT → BAT 照回覆檔 H-2 / H-3 / H-4 (c)(d)(e)＋U-87 開 P4 工單 → 聯合驗收（CT 準備單 → BAT 主導自動化 → CT 判定）。
- 🔴 **合成一版**（D554，取代上一點「pre.7 之後才開 P4」）：使用者經 CT 轉達「一起做、減少發版」→ P2 收單後 P3 / P4 並行、BUG-239 在 P3 後；P1～P4＋BUG-239＋T0989 / T0990 一起發 `0.8.1-pre.7`；CT 不單獨驗收 6.5.0-pre.1，直接做 pre.2（Worker＋塔台）；一輪聯合驗收（W1～W9＋T1～T6）；CT 6.5.0 正式版與 BAT 對應版本同日發佈。
- CT 確認合成一版（CT D957）：CT 6.5.0-pre.2 塔台規範單 CT T0593 已派工（T0590 T 類、H-2、H-3、H-4：有 `  agent-menu: ok` 才開 `ask_question`、`A1: User Skipped` 就簡短結束回合不重開、**agy 多選先走文字範本**；U-87 寫「BAT 提供，CT 不依賴」）。CT T0593 收單後把〈給 BAT〉的 `檔:行` 整理成 HANDOVER 給 P4 對照。BAT 在 P2 收單、估好時間後通知 CT。
- CT 6.5.0-pre.2（agy 當塔台）定稿（CT D958）：HANDOVER BMad-Guide `_ct-workorders/_handover-2026-11-29-agy-ct-650-pre2-tower.md` § 1 是 P4 實作與聯合驗收要對照的 `檔:行`。CT 補的判斷（BAT D557 確認一致）：能力行只看開工那次 `--set-role --bat-contract 2`；`agent-menu: ok` 只在契約 v2 算數；agy 塔台的 `plugin-outdated` 印 BAT agy plugin 提示；agy 塔台開法＝開 Antigravity CLI 分頁後輸入 `/control-tower`（BAT 目前沒有 agy 的「以塔台開啟」入口）；沒有 BAT MCP 時以同一次 `--set-role` 的 `hooks:` 值是否為三種 agy 值之一代替 `agentSessionId` 判斷（兩者同在 P2、同版 pre.7 發佈，推論成立）。
- CT 收到 agy 塔台入口（CT D959）：不出 pre.3，開法說明併進 CT 6.5.0 正式版（BAT ≥ 0.8.1-pre.7 用「以塔台開啟 Antigravity」或手動開分頁輸入 `/control-tower`）；聯合驗收 T1 加測這個入口。
- `v0.8.1-pre.7` 發佈（D580）→ CT 聯合驗收準備單 CT T0594（CT D960）：產出在 `<使用者資料夾>/AppData/Local/ct650-accept/`（`checklist-650.md`、換版腳本、檢查腳本）；涵蓋 W1～W9、T1～T6、T7 多選探測、R-1 Claude 塔台選單回歸、B-239 / B-240、分組 S1～S5。agy 隔離家目錄建議用 `ct650-accept/agy-home/`（BAT 裝 plugin；首次畫面要使用者親自同意）。CT T0594 收單後傳 checklist 路徑、SHA-256、換版指令，BAT 再開驗收單。
- 🔴 實測 / 驗收時的 agy 隔離規則（CT T0591、CT D953、BAT D541 / D542）：不在真實 home 執行 agy；把 `USERPROFILE` / `HOME`（含 `HOMEDRIVE` / `HOMEPATH`）轉到測試資料夾，不轉 `APPDATA`；配套 `GIT_CONFIG_GLOBAL`、`CLAUDE_CONFIG_DIR`；登入 keyring（`gemini:antigravity`）無法隔離，前後記 LastWritten，變了只記錄。P2～P4 工單一律寫進這條。
- 聯合驗收 T1002（BAT D583）：BAT 端除 W4b-2 外全 PASS；W4b-2 FAIL（面板「▶ 執行」開的 agy 分頁不是 agy 分頁）→ BUG-242 / T1003；BUG-243（終端子選單 shell）→ T1004；修完發 `0.8.1-pre.8` 重跑 W4b-2；CT 端判定交 CT 塔台。
- CT 端判定（CT T0597 / CT D969，BAT D585）：CT 6.5.0-pre.2 無擋正式版問題；CT 定稿只改文件。BAT 待辦：T1003（含面板派工 Worker 權杖角色查證、多選文件）、T1005（BUG-244 查證）→ `0.8.1-pre.8` → 重跑 W4b-2 → 雙方同日發正式版。

## 結案（2026-11-30 05:53，D603）

- CT 6.5.0 正式版發佈（CT D978，2026-11-30 05:46 +0800，Release `ct-v6.5.0`，marketplace `ct` / `ct-guide` 6.5.0），搭 BAT `0.8.1-pre.8`（U-110：A）。
- BAT 交付：P1～P4（`0.8.1-pre.7`）＋聯合驗收 T1002 後的修正 BUG-242 / 244 / 245 / 246 與「▶ 執行」對齊 helper 派工（`0.8.1-pre.8`）；聯合重跑 T1011 兩端 PASS（CT D975）。README 對照表 agy 各列 CT 版號改為 `>= v6.5.0`。
- 未做 / 後續候選（不擋結案）：只在 macOS / Linux 主機使用 agy 未實測；PowerShell 5.1 信任 JSON 引號；agy 縮圖預覽原地重畫；agy 長對話捲動；R8-BX codex 情境；`bat_whoami` `restricted` 是否升為穩定契約欄位；Worker `/exit` 後同分頁手打 claude 的 session 欄位沿用。
