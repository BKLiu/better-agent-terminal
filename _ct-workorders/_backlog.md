---
schema_version: 1
schema_kind: index
id: _backlog
index_kind: plans
generated_at: "2026-12-09T07:51:57+08:00"
generator: control-tower-sync
source_globs:
  - _ct-workorders/PLAN-*.md
exclude_globs:
  - _ct-workorders/_archive/**
  - _ct-workorders/examples/**
total: 39
breakdown:
  IDEA: 3
  PLANNED: 0
  IN_PROGRESS: 1
  DONE: 33
  DROPPED: 2
---

# Backlog

> ⚠️ 此文件由 `*sync` 自動生成，請勿手動編輯。
> 最後同步：2026-12-09 07:51 (UTC+8) — PLAN-038 / 043 / 052 / 058 / 064 / 065 DONE（自動驗收盤點 T1076，可驗項目 PASS、其餘無法自動驗收依 D776 結案；PLAN-043 Phase 3 延後，D779）。前次 2026-12-09 07:41 (UTC+8) — PLAN-073 DONE（自動驗收 T1075 PASS，WSL / SSH 依 D776 結案，D778）。前次 2026-12-08 18:04 (UTC+8) — PLAN-074 DONE（CT 6.8.0 正式版、聯合驗收 PASS、#32 已關，D775）。前次 2026-12-08 14:45 (UTC+8) — PLAN-074 → IN_PROGRESS（CT 6.8.0-pre.1 已出，實作 T1073，D769）。前次 2026-12-08 13:19 (UTC+8) — PLAN-074 → PLANNED（CT 6.8.0 格式已定，D763）。前次 2026-12-08 12:57 (UTC+8) — 開 PLAN-074（IDEA low，待決題號前綴，GitHub #32，U-157：A，D761）。前次 2026-12-08 11:07 (UTC+8) — PLAN-073 → IN_PROGRESS（研究 T1069，U-145：A / U-146：A / U-147：A，D743–D745）。前次 2026-12-08 11:04 (UTC+8) — 開 PLAN-073（IDEA medium，BAT UI 調整 CT global / project 設定，U-144：B，D742）；統計列與 frontmatter 對齊。前次 2026-12-03 19:19 (UTC+8) — PLAN-072 DONE（`v0.8.2-pre.4` 實機重開機驗收 T1050 PASS，D696）。前次 2026-12-03 17:06 (UTC+8) — 開 PLAN-072（IN_PROGRESS medium，研究 T1043，Windows 關機後被中斷的 agent 分頁，T1042，U-126：A，D681）；PLAN-067 第 2 次清查 T1042 完成。前次 2026-11-30 05:53 (UTC+8) — PLAN-071 DONE（CT 6.5.0 正式版發佈、搭 BAT `0.8.1-pre.8`，CT D978，D603）。前次 2026-11-29 14:26 (UTC+8) — 開 PLAN-071（IN_PROGRESS medium，支援 Antigravity CLI agy，T0985 研究、P1 T0986，D536）。前次 2026-11-27 15:30 (UTC+8) — PLAN-070 DONE（CT 6.3.0 雙方驗收判定 PASS，CT D920，D417）。前次 2026-11-27 11:25 (UTC+8) — 開 PLAN-070（IN_PROGRESS medium，待你決定「其他」／放棄只記原因／多選，T0937 ＋ CT 提案，D393）。前次 2026-11-26 01:01 (UTC+8) — PLAN-069 DONE（`v0.8.0-pre.4` 發佈，D364）。前次 2026-11-25 20:57 (UTC+8) — PLAN-069 → IN_PROGRESS（CT 6.2.0-pre.1 規範完成，實作 T0922）。前次 2026-11-25 20:28 (UTC+8) — 開 PLAN-069（PLANNED medium，待辦分頁推薦項與放棄 / 批次放棄，HANDOVER 給 CT，D346）。前次 2026-11-25 18:55 (UTC+8) — PLAN-068 DONE（使用者實機驗收完成，D345）。前次 2026-11-25 18:53 (UTC+8) — PLAN-066 DONE（`v0.8.x` 經 T0921 併回 main，D343）。前次 2026-11-25 03:05 (UTC+8) — 開 PLAN-068（IN_PROGRESS medium，GitHub #24 塔台訊息不被淹沒，T0901 ＋ CT HANDOVER，D326）。前次 2026-11-25 01:11 (UTC+8) — 開 PLAN-067（IN_PROGRESS medium，每週日誌清查＋塔台開工逾期提示，D323）。前次 2026-11-23 15:13 (UTC+8) — 開 PLAN-066（IN_PROGRESS high，評估 Rust 改寫，研究 T0885，D304）。前次 2026-11-04 15:06 (UTC+8) — PLAN-052 → IN_PROGRESS（研究 T0848，D282）。前次 2026-11-04 15:01 (UTC+8) — PLAN-063 DONE（`v0.7.4-pre.8` 驗收 PASS）；開 PLAN-065（IDEA low，holder 模型，由 PLAN-063 子項 4 移出，D281）。前次 2026-11-04 08:52 (UTC+8) — PLAN-038 / 043 / 064 → IN_PROGRESS（T0827–T0831，D271）。前次 2026-11-04 08:45 (UTC+8) — 開 PLAN-064（IDEA low，Linux 缺中文字型時的啟動提示，D270）；PLAN-063 列描述改為已隨 `v0.7.4-pre.6` 發佈。前次 2026-11-04 01:53 (UTC+8) — PLAN-063 → IN_PROGRESS（T0821 `710e4179` 子項 1＋2 DONE，待發版）。前次 2026-11-04 01:34 (UTC+8) — PLAN-059 DONE（Q4 由 T0820 回答，D266）；開 PLAN-063（PLANNED medium，NSIS 升級中斷終端的緩解，T0821）。前次 2026-11-04 01:09 (UTC+8) — PLAN-061 DONE（交付版 `v0.7.4-pre.5` AppImage WSL 驗收 T0818 PASS）。前次 2026-11-04 00:56 (UTC+8) — PLAN-062 DONE（交付版 `v0.7.4-pre.5` linux-acceptance `41676550640` K1–K5 PASS）。前次 2026-11-03 21:11 (UTC+8) — PLAN-058 / 061 / 062 → IN_PROGRESS（D258：T0811 實作、T0812 / T0813 研究）。前次 2026-11-03 16:27 (UTC+8) — 開 PLAN-062（IDEA low，T0804 觀察，D251）。前次 2026-11-02 19:05 (UTC+8) — PLAN-061 依 T0789 結論縮小範圍、改 low，維持 IDEA（D229）。前次 2026-11-02 18:24 (UTC+8) — 開 PLAN-061（IDEA，PLAN-059 子項 B，OSC 7501 白名單，D227；前置 T0789）。前次 2026-11-02 17:10 (UTC+8) — PLAN-053 DONE（T0785 safeStorage async 完成）。前次 2026-11-02 16:56 (UTC+8) — 開 PLAN-060（IDEA，macOS 簽章，D224）；PLAN-053 的 Electron 45 已合回 main（T0784，`9f2ed99c`）。前次 2026-11-02 14:46 (UTC+8) — PLAN-053 IN_PROGRESS（目標 Electron 45，T0783 / T0784 / T0785，D223）。前次 2026-11-02 14:16 (UTC+8) — PLAN-029 DONE（T0780 刪除 `git-poc`，`16a3a326`）。前次 2026-11-02 14:07 (UTC+8) — PLAN-053 調 high（開 T0779）；PLAN-029 開 T0780（R3 刪除 `git-poc`）；PLAN-015 / 038 / 043 / 051 / 052 核對後維持 IDEA（D221）。前次 2026-11-02 14:00 (UTC+8) — PLAN-054 DONE（B4 / B8 已交付；B6 等 CT 契約另開新 PLAN，D220）。前次 2026-11-02 13:23 (UTC+8) — 開 PLAN-059（PLANNED，主 PLAN，D219）。前次 2026-11-02 05:26 (UTC+8) — PLAN-055 DONE（交付版 `v0.7.3-pre.4` 安裝版自動化實測 T0773，D215）。前次 2026-11-02 04:59 (UTC+8) — 第一百零四 session 塔台重啟（三）`*sync`：區段與 23 張 PLAN 檔一致，只修正 frontmatter 統計（total 22 → 23、DONE 10 → 11）；PLAN-055 B1（T0766）/ B2（T0767）皆 DONE、已隨 `v0.7.3-pre.4` 發佈，維持 IN_PROGRESS 等實機驗收。前次 2026-11-02 03:49 (UTC+8) — PLAN-055 IN_PROGRESS（T0766 B1 DONE，T0767 B2 進行中）；開 PLAN-058（IDEA，D214）；PLAN-057 DONE

## 統計
- 💡 Ideas: 3 | 📋 Planned: 0 | 🔄 In Progress: 1 | ✅ Done: 33 | 🚫 Dropped: 2

## Active

| ID | 標題 | 優先級 | 狀態 | 連結 |
|----|------|--------|------|------|
| PLAN-015 | refactor-dual-render-path-shared-helper | 🟢 low | 💡 IDEA | [PLAN-015](PLAN-015-refactor-dual-render-path-shared-helper.md) |
| PLAN-051 | BAT 跨塔台傳訊通道：不同專案的塔台（含 codex 塔台）經 BAT 互相送訊息，不依賴 SendMessage | 🟢 low | 💡 IDEA | [PLAN-051](PLAN-051-cross-tower-messaging-channel.md) |
| PLAN-060 | macOS 安裝檔改用 Apple Developer ID 簽章與公證（Electron 42 起未簽章 app 不顯示系統通知；本 fork 目前全為 ad-hoc；D224） | 🟢 low | 💡 IDEA | [PLAN-060](PLAN-060-macos-developer-id-signing.md) |
| PLAN-067 | 每週日誌清查：每週檢查 BAT 日誌、程序記憶體與測試穩定度，提出問題與改善計畫；塔台開工時超過一週沒清查就提示（首次 T0892，D323；第 2 次 T1042） | 🟡 medium | 🔄 IN_PROGRESS | [PLAN-067](PLAN-067-weekly-log-review.md) |

## Completed

| ID | 標題 | 完成時間 | 連結 |
|----|------|---------|------|
| PLAN-065 | Windows 升級不中斷終端：PTY holder 模型（T0856～T0866，已發佈並多次實機升級接回）；per-machine 未提權 UAC 互動升級無法自動驗收，依 D776 結案（T1076，D779） | 2026-12-09 | [PLAN-065](PLAN-065-installer-upgrade-holder-model.md) |
| PLAN-064 | Linux 缺中文字型啟動提示（T0827）；linux-acceptance 有字型 → `ok`、Windows 不檢查 PASS；缺字型 UI 與 macOS 日誌無法自動驗收，依 D776 結案（T1076，D779） | 2026-12-09 | [PLAN-064](PLAN-064-linux-missing-cjk-font-hint.md) |
| PLAN-058 | Claude 面板主回合中送出排進同一個 query（T0815 / T0819）；假 API e2e 清單 1～4 使用者可見行為 PASS，⑥b lifecycle 斷言另開 BUG-267；提問卡情境與真實模型無法自動驗收，依 D776 結案（T1076，D779） | 2026-12-09 | [PLAN-058](PLAN-058-claude-panel-persistent-streaming-input.md) |
| PLAN-052 | Docker 遠端：基底映像＋bundle volume、選既有容器、重跑更新（T0849～T0855）；docker-acceptance `48186196381` 28 / 28 PASS、V4.a PASS；Docker Desktop 真機無法自動驗收，依 D776 結案（T1076，D779） | 2026-12-09 | [PLAN-052](PLAN-052-docker-remote-usability.md) |
| PLAN-043 | WSL 環境自動化：Phase 2 已發佈（T0838～T0841）；Phase 2 剩 4 項實機無法自動驗收，依 D776 結案；Phase 3（從零安裝＋重開機接續）未開單、延後，要做時另開 PLAN（T1076，D779） | 2026-12-09 | [PLAN-043](PLAN-043-wsl-automation-phase2-3.md) |
| PLAN-038 | 本機檔案上傳到遠端暫存目錄（T0832～T0836 已發佈）；剩 6 項實機（真模型、作業系統拖放、第二個 WSL、macOS client）無法自動驗收，依 D776 結案（T1076，D779） | 2026-12-09 | [PLAN-038](PLAN-038-remote-file-upload-staging.md) |
| PLAN-073 | 在指揮塔總覽直接調整 CT 設定（global / project 兩層，可改值也可移除該層設定，只寫檔）；T1069～T1071 隨 `v0.8.2-pre.7` 發佈；自動驗收 T1075 PASS（真 WSL / SSH 無法自動驗收，依 D776 結案，D778） | 2026-12-09 | [PLAN-073](PLAN-073-ct-config-edit-in-ui.md) |
| PLAN-074 | 待辦分頁與總覽顯示帶專案前綴的待決 / 待執行題號（GitHub #32）；T1073 隨 `v0.8.2-pre.9` 發佈，CT 6.8.0 正式版、聯合驗收 T0647 PASS，#32 已關（D761 / D769 / D774 / D775） | 2026-12-08 | [PLAN-074](PLAN-074-pending-ids-project-prefix.md) |
| PLAN-072 | Windows 關機後被中斷的 agent 分頁可一鍵恢復（`session-end` 結束紀錄＋開機時間判斷，T1046）、wsl-keepalive 不把關機記成錯誤（T1047）；`v0.8.2-pre.4` 發佈，實機重開機驗收 T1050 PASS（D696） | 2026-12-03 | [PLAN-072](PLAN-072-windows-shutdown-interrupted-agents.md) |
| PLAN-071 | 支援 Google Antigravity CLI（agy）：分頁 preset、BAT agy plugin＋OSC 7501、CT Worker、CT 塔台、「以塔台開啟 Antigravity」；`0.8.1-pre.7` 發佈、聯合驗收 T1002、修正與 `0.8.1-pre.8`、重跑 T1011；DONE：CT 6.5.0 正式版搭 BAT `0.8.1-pre.8`（CT D978，D603） | 2026-11-30 | [PLAN-071](PLAN-071-antigravity-cli-support.md) |
| PLAN-070 | 待你決定「其他」自由回答（T0937）、放棄附文字只當原因（CT）、多選（T0938，契約 v2 `multi`）；`v0.8.0-pre.8` 驗收（A-8）＋雙方驗收 T0939 / T0941 / T0943，CT 6.3.0 判定 PASS（D417） | 2026-11-27 | [PLAN-070](PLAN-070-inbox-other-and-multiselect.md) |
| PLAN-069 | 待辦分頁推薦標記與放棄 / 略過 / 批次放棄（`inbox_features`、`recommended`，CT 6.2.0）；T0922 實作、T0923 / T0928 驗收、BUG-223 / 224 修正；DONE：`v0.8.0-pre.4` 發佈（D364） | 2026-11-26 | [PLAN-069](PLAN-069-inbox-recommended-and-dismiss.md) |
| PLAN-068 | 塔台給使用者的總結與提問不被淹沒（GitHub #24）：每則訊息獨立、可回顧的清單（收件匣 / 訊息卡 / 分割檢視）與保留策略；BAT 研究 T0901＋ CT HANDOVER（D326）；DONE：`v0.8.0-pre.3` 發佈＋使用者實機驗收（D345） | 2026-11-25 | [PLAN-068](PLAN-068-tower-user-inbox-issue24.md) |
| PLAN-066 | 評估 BAT 改用 Rust 改寫：Tauri、全原生 Rust GUI、局部改寫三條路線的效能、記憶體、維護性比較（含最小 Tauri / Electron PoC）；先研究 T0885（D304）；DONE：`v0.8.x` 經 T0921 併回 main（D342 / D343） | 2026-11-25 | [PLAN-066](PLAN-066-rust-rewrite-evaluation.md) |
| PLAN-063 | Windows NSIS 升級會結束所有終端：升級前提示、升級後說明、安裝前請 BAT 正常結束、同版重裝也提示（T0821 / T0822 / T0823 / T0825 / T0846 / T0847；`v0.7.4-pre.8` 真實升級與 NSIS 驗收 PASS；holder 模型移到 PLAN-065，D281） | 2026-11-04 | [PLAN-063](PLAN-063-upgrade-interrupts-terminals-mitigation.md) |
| PLAN-059 | Herdr 對照研究的借鏡（主 PLAN）：A 送文字前先看目標狀態（BUG-196 / T0788）、B OSC 7501 不限 codex（PLAN-061）完成；C 不做（CT D568）；Q4 由 T0820 回答 → D 移到 PLAN-063；E / F 只記錄 | 2026-11-04 | [PLAN-059](PLAN-059-herdr-comparison-borrowings.md) |
| PLAN-061 | OSC 7501 白名單 `codex` / `claude-code`：非 Windows 主機上 hooks 關閉的 claude 分頁以 claude 的 7501 回報狀態（PLAN-059 子項 B；T0789 / T0811；交付版 `v0.7.4-pre.5` WSL 驗收 T0818：真 claude 權限對話框 `blocked`） | 2026-11-04 | [PLAN-061](PLAN-061-osc7501-allowlist.md) |
| PLAN-062 | Linux：Terminal Server 保留時主行程 stdio 不關閉（`out=$(…)`、管線接 tee 一直等）→ Terminal Server 的 fork 經 fd guard、不當 crashpad client、keepalive fd 4（T0812 / T0816 / T0817；交付版 `v0.7.4-pre.5` linux-acceptance `41676550640` K1–K5；Windows / macOS 只寫文件） | 2026-11-04 | [PLAN-062](PLAN-062-stdio-eof-wait-with-kept-terminal-server.md) |
| PLAN-053 | Electron 41.2.1 → 41.10.7 → 45.2.1（T0779 / T0781 / T0783 / T0784 / T0785；macOS 簽章另見 PLAN-060） | 2026-11-02 | [PLAN-053](PLAN-053-electron-42-upgrade.md) |
| PLAN-029 | Renderer hardening：R5 setup-wizard chunk（T0309）、R3 刪除未引用的 `git-poc` benchmark（T0780） | 2026-11-02 | [PLAN-029](PLAN-029-renderer-hardening-r3-r5-from-bug069-audit.md) |
| PLAN-054 | CT Workflow 智能的 BAT 側事項：B4 MCP 政策文件（T0687）、B8 試點（T0673）已交付；B6 等 CT 定義欄位與契約後另開新 PLAN（D220） | 2026-11-02 | [PLAN-054](PLAN-054-ct-workflow-intelligence-bat-side.md) |
| PLAN-055 | Terminal Server recovery 後列出被中斷的 agent 分頁、claude 一鍵 `--resume`、codex `resume` 選單（T0766 / T0767；`v0.7.3-pre.4` 安裝版 T0773 實測） | 2026-11-02 | [PLAN-055](PLAN-055-agent-tabs-after-terminal-server-recovery.md) |
| PLAN-057 | bat-server（headless）啟動時以登入 shell 取得 PATH（預設開、可關；T0754 量測、T0755 實作；`0.7.3-pre.3` WSL 實機 `applied`） | 2026-11-02 | [PLAN-057](PLAN-057-headless-server-login-shell-path.md) |
| PLAN-047 | BAT MCP Server 與 Worktree 合併（路線 [A]：本機範圍權杖、唯讀 MCP、blocked 偵測、worktree 隔離派工；M2 / M3 不續做，D171） | 2026-10-18 | [PLAN-047](PLAN-047-bat-mcp-server-and-worktree-merge.md) |
| PLAN-050 | 跨 session 傳訊時辨識塔台 / Worker（Claude 分頁 session 命名與對應查詢，CT D067 需求；T0641–T0644，0.7.1-pre.1 T0645 實機） | 2026-10-18 | [PLAN-050](PLAN-050-claude-session-identity-for-cross-session.md) |
| PLAN-048 | Worker 問塔台 / 塔台答覆的結構化通道（CT-to-BAT 需求，BMad-Guide D036） | 2026-10-18 | [PLAN-048](PLAN-048-worker-ask-tower-channel.md) |
| PLAN-036 | headless bat-server 功能 handler 層（終端 / Agent / git / fs），讓 WSL / SSH / Docker 遠端 profile 真正可用 | 2026-10-16 | [PLAN-036](PLAN-036-headless-server-functional-handlers.md) |
| PLAN-041 | 塔台收單後自動回收 Worker 分頁（BAT `--close-worker` + CT `*config`；T0535–T0538、T0545、CT-T011；pre.4 實機重驗 T0549） | 2026-10-16 | [PLAN-041](PLAN-041-auto-close-worker-terminal.md) |
| PLAN-035 | WSL 環境全自動化（從未安裝 WSL 到可用的 BAT 伺服器，含環境不符時自動修正） | 2026-10-16 | [PLAN-035](PLAN-035-wsl-environment-full-automation.md) |
| PLAN-031 | Server Bundle Distribution（含 ARM64 Linux 支援） | 2026-10-16 | [PLAN-031](PLAN-031-server-bundle-distribution.md) |
| PLAN-042 | T0534 衍生修正：已結束分頁 ⏻ 無效（BUG-137）、Windows 關閉分頁子程序樹、派工日誌欄位、CT 文件落差（T0539 / T0540 / CT-T012） | 2026-10-15 | [PLAN-042](PLAN-042-t0534-side-findings.md) |
| PLAN-040 | 工作區層級預設 Agent ＋ Agent 啟動參數設定（T0529） | 2026-10-14 | [PLAN-040](PLAN-040-workspace-default-agent-setting.md) |
| PLAN-032 | Setup Wizard Error UX Overhaul（Stepper awaiting-input + error mapping framework） | 2026-09-02 | [PLAN-032](PLAN-032-wizard-error-ux-overhaul.md) |

## Dropped

| ~~ID~~ | ~~標題~~ | 原因 | 連結 |
|--------|---------|------|------|
| ~~PLAN-056~~ | ~~一個塔台統籌多個獨立 repo 時，指揮塔面板看不到子 repo 的工單（GitHub #21）~~ | 2026-10-30 D189：不改程式，改走 CT 推薦的目錄配置（工單集中上層塔台 repo） | [PLAN-056](PLAN-056-multi-repo-tower-workorder-visibility.md) |
| ~~PLAN-014~~ | ~~evaluate-vscode-extension-vs-git-gui（2026-10-16 擱置；T0153 ABANDONED）~~ | 2026-10-16 使用者決定擱置 | [PLAN-014](PLAN-014-evaluate-vscode-extension-vs-git-gui.md) |
