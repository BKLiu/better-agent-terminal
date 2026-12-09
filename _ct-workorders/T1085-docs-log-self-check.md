---
schema_version: 1
schema_kind: workorder
id: T1085
title: "使用者自行用 AI 分析 BAT 日誌的回報文件：`docs/log-self-check.md`＋GitHub issue 範本＋README 連結"
type: docs
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-12-09T12:19:22+08:00"
started_at: ""
updated_at: "2026-12-09T12:19:22+08:00"
completed_at: ""
session_ids: []
depends_on: []
related:
  - "D795（U-167：A）；PLAN-067（內部每週日誌清查，本文件是給外部使用者的對應做法）"
  - "塔台草稿：`<使用者資料夾>/AppData/Local/Temp/…/scratchpad/log-self-check.md`（讀不到就回報 BLOCKED，不要自己重寫一份）"
  - "日誌說明的依據：`docs/agent-guide/logging.md`、CLAUDE.md 各節的日誌標籤、`electron/logger.ts`（行格式 `[<ISO UTC>] [<LEVEL>] <訊息>`，等級 error / warn / info / log / debug）"
affects_files:
  - docs/log-self-check.md
  - .github/ISSUE_TEMPLATE/log-analysis-report.yml
  - README.md
  - _ct-workorders/T1085-docs-log-self-check.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只寫文件：不改產品程式、不 push、不呼叫任何寫入型 `gh` 指令。所有 `gh` 指令帶 `-R gowerlin/better-agent-terminal`。"
  - "🔴 公開 repo 去識別（D176，`_local-rules.md`〈公開 repo 去識別化〉）：不寫真名、客戶名、測試者名稱、家目錄；文件裡的範例路徑用 `<使用者資料夾>`。回報區也不要列出 `.private/` 的檢查字詞。"
  - "🔴 文件寫給一般使用者看：繁體中文、短句、以使用者看得到的東西描述（檔名、選單、畫面），不寫內部工單編號以外的實作細節；prompt 本身要能直接整段複製給任何 AI。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1085 — 使用者自行用 AI 分析 BAT 日誌的回報文件

## 背景

外部使用者遇到問題時，不一定方便把完整日誌交給我們。使用者決定（D795）提供一份文件：使用者用自己的 AI 依固定 prompt 分析日誌，檢查過隱私後，只把分析報告貼到 GitHub issue。塔台已在 scratchpad 寫好草稿（見 `related`），內容有：日誌位置、各檔要不要給 AI、選用的 CPU / 記憶體記錄、可直接複製的 prompt（含日誌標籤說明、要 AI 做的檢查、隱私改寫規則、報告格式）、送出前檢查清單、macOS CPU 偏高的範例。

## 任務

1. **`docs/log-self-check.md`**：以塔台草稿為底稿放進 repo，並逐項核對：
   - prompt〈日誌格式說明〉列出的每個方括號標籤（`[startup]`、`[CRASH]`、`[console.error]`、`[gpu]`、`[heartbeat]`、`[upgrade-interruption]`、`[installer-quit]`、`[shutdown-interruption]`、`[pty-env]`、`[helper-cap]`、`[helper-query]`、`[notify-hold]`、`[tower-new-conv]`、`[bat-scripts-log]`、`[userdata-migration]`、`[sandbox]`、`[font-check]`）在程式裡確實會寫進 `debug-*.log`；不存在或寫法不同的改正或刪掉。若有對使用者判斷很有用、草稿沒列的標籤（例如 Terminal Server recovery / re-fork 的實際字樣、`child-process-gone`），補上。
   - 〈判讀〉段落（`gpu_compositing` 的值、`[heartbeat] late pong`、recovery 的字樣、輔助實例檔名、`skia graphite` 三種字樣）與 `docs/agent-guide/logging.md`、程式一致。
   - 日誌資料夾路徑、保留規則（14 天、至少 10 次啟動）、`Crashes` 的位置、`--runtime=<N>` 資料夾、Settings 中 Debug Logging 的實際選單名稱（中文介面顯示的文字）、「說明 → 關於」是否存在（不存在就改成實際看版本的地方）。
   - macOS 程序名稱（`Helper (GPU)` 等）以 Electron 打包後的實際名稱為準；不確定就改成「名稱含 GPU 的 Helper 程序」這類不會錯的寫法。
   - 第六節範例標明是假設內容，數字可保留；不得出現測試者身分。
2. **GitHub issue 範本** `.github/ISSUE_TEMPLATE/log-analysis-report.yml`（目前 repo 沒有 `ISSUE_TEMPLATE` 目錄）：名稱「日誌分析回報 / Log analysis report」，說明欄連到 `docs/log-self-check.md`（用 `https://github.com/gowerlin/better-agent-terminal/blob/main/docs/log-self-check.md`），欄位：BAT 版本、作業系統、狀況描述、分析報告（textarea，`render: markdown` 不要用，讓 Markdown 照常顯示）、送出前檢查（checkboxes，對應文件第五節）。只新增這一個檔；**不要**加 `config.yml`（不改變空白 issue 的行為）。
3. **README.md**：找到回報問題 / 意見回饋的位置（沒有就在合適處加一小段），加一句說明與 `docs/log-self-check.md` 連結。其他段落不動。
4. 一個 commit：`docs: add log self-check guide and issue template (T1085)`；不 push。

## 驗收

- 三個檔案存在；prompt 的每個標籤都有程式依據（回報區列「標籤 → 檔案:行」對照，刪改的列出原因）。
- issue 範本是合法 YAML（用 Node 或 Python 解析一次，附結果）。
- `docs/log-self-check.md` 的相對 / 絕對連結都指向存在的位置。
- 去識別：新增與修改的檔不含真名、家目錄、權杖樣式字串。

## 不在範圍

- 英文版（U-168 未決；決定要做時塔台另以執行中補充或新工單加入）。
- macOS `--disable-skia-graphite` 預設值的修改（U-169 未決）。
- 網站（Pages）頁面。

---

## 回報區

（Worker 填寫）
