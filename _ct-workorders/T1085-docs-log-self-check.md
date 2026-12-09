---
schema_version: 1
schema_kind: workorder
id: T1085
title: "使用者自行用 AI 分析 BAT 日誌的回報文件：`docs/log-self-check.md`＋GitHub issue 範本＋README 連結"
type: docs
status: DONE
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-12-09T12:19:22+08:00"
started_at: "2026-12-09T12:20:38+08:00"
updated_at: "2026-12-09T12:24:25+08:00"
completed_at: "2026-12-09T12:24:25+08:00"
session_ids:
  - "75fe49d8-2812-427a-bbc7-967c138ddcfc"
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

### 完成狀態

- **狀態**：DONE
- **摘要**：塔台草稿已放進 `docs/log-self-check.md` 並逐項核對修正；新增 issue 範本 `.github/ISSUE_TEMPLATE/log-analysis-report.yml`；README〈除錯日誌〉加一段連結。
- **product commit**：`4dcbbc2d` `docs: add log self-check guide and issue template (T1085)`（原 `c33b8bc9`，D800 改寫未推送歷史後的 SHA）
- **session_id**：75fe49d8-2812-427a-bbc7-967c138ddcfc

### 落點檢查

- C-0：`repo` = `better-agent-terminal`，`basename(REPO_ROOT)` = `better-agent-terminal` → PASS
- C-1：工單在 REPO_ROOT 之下 → PASS
- C-3：`docs/`、`.github/`、`README.md` 存在 → PASS（`.github/ISSUE_TEMPLATE/` 原本不存在，祖先 `.github/` 存在）
- C-2：工單無 `branch` 欄位，目前 `main`
- `BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）；`CT_MODE=yolo`、`CT_INTERACTIVE=0`；`CT_HOME` 未設（非 worktree）

### 修改的檔案

| 檔案 | 變更 |
|---|---|
| `docs/log-self-check.md` | 新增（以塔台草稿為底稿，修正見下） |
| `.github/ISSUE_TEMPLATE/log-analysis-report.yml` | 新增（沒有加 `config.yml`） |
| `README.md` | 〈設定 › 除錯日誌〉末尾加一段（+2 行），其他段落不動 |

### 標籤 → 程式依據對照

草稿列出的 17 個標籤全部存在，且都經主行程 `logger` 寫進 `debug-*.log`：

| 標籤 | 依據 |
|---|---|
| `[startup]` | `electron/logger.ts:322`、`electron/app-paths-bootstrap.ts:65` |
| `[CRASH]` | `electron/main.ts:174`（uncaughtException）、`:177`（unhandledRejection）、`:2310`（render-process-gone）、`:2314`（child-process-gone）、`electron/early-crash-log.ts:37`（early） |
| `[console.error]` | `electron/logger.ts:375`（啟動期鏡像，到 whenReady 為止） |
| `[gpu]` | `electron/gpu-status-log.ts:134/140/148/154/157/160`、`:193-197`（skia graphite）；`electron/main.ts:201` |
| `[heartbeat]` | `electron/pty-manager.ts:2642`（server dead）、`:2650`（late pong） |
| `[upgrade-interruption]` | `electron/upgrade-interruption.ts:370`、`electron/main.ts:1021` |
| `[installer-quit]` | `electron/installer-quit-request.ts:291/294` |
| `[shutdown-interruption]` | `electron/upgrade-interruption.ts:491/513` |
| `[pty-env]` | `electron/claude-session-env.ts:61` |
| `[helper-cap]` | `electron/main.ts:936/1047/1048` |
| `[helper-query]` | `electron/terminal-query-handlers.ts:391` |
| `[notify-hold]` | `electron/notify-hold.ts`（`:372` 的日誌行組裝） |
| `[tower-new-conv]` | `electron/tower-new-conversation.ts:197/254` |
| `[bat-scripts-log]` | `electron/bat-scripts-log-rotation.ts:31/120`；main 以 `logger.log` 接（`electron/main.ts:2279`） |
| `[userdata-migration]` | `electron/main.ts:2267/2290` |
| `[sandbox]` | `electron/linux-sandbox-fallback.ts:49` |
| `[font-check]` | `electron/linux-font-check.ts:161`、`src/lib/linux-font-hint.ts:105` |

補上的標籤（對使用者判斷有用）：

| 標籤 / 字樣 | 依據 |
|---|---|
| `[PtyManager] Terminal Server died — attempting recovery` | `electron/pty-manager.ts:2743` |
| `[PtyManager] Terminal Server recovery complete` | `electron/pty-manager.ts:2845` |
| `… during shutdown — skip re-fork`（正常） | `electron/pty-manager.ts:2737`（另 `:767`、`:827` 同類） |
| `[terminal-server]` | `electron/main.ts:450/465/497/688/703/723` |
| `[interrupted-agents]` | `electron/interrupted-agents.ts:208/210`（`main.ts:958` 以主 logger 建立） |
| `[session-end]` | `electron/session-end-record.ts:159/162` |
| `[CRASH] render-process-gone` / `child-process-gone type=…` | `electron/main.ts:2310/2314` |

沒有刪除任何標籤。

### 相對草稿的修正

1. **`[gpu] feature status` 的格式**：草稿寫 `gpu_compositing: disabled_software | rasterization: …`；實際是 `<功能>=<狀態>` 以空白分隔、key 依字碼排序（`formatGpuFeatureStatus`，`gpu-status-log.ts:40-44`）。prompt 與第六節範例都已改正；另補 `feature status changed: <功能>: <前> → <後> | …`、`disabled_off` / `unavailable_off`，以及 `feature status (no gpu-info-update yet)` 可能是暫時值、不能單獨判定（依 `docs/agent-guide/logging.md` 的佔位值說明）。
2. **skia graphite 行**：草稿寫「macOS 會多一行」；實際每個平台每次啟動都寫一行（`main.ts:201`），三種字樣照 `formatSkiaGraphiteDecision` 列出。
3. **recovery 字樣**：草稿只寫「出現 recovery、re-fork」；改成實際字樣（`server dead`、`Terminal Server died — attempting recovery`、`recovery complete`），並註明 `during shutdown — skip re-fork` 是正常結束。
4. **時間**：補「檔名是本機時間（`toFileStamp` 用 `getHours`）、行內是 UTC（`toISOString`）」，並在特別檢查提醒 AI 換算。
5. **Settings 名稱**：中文介面是 **設定 → 進階 → 📋 除錯日誌**（`zh-TW.json` `settings.title` / `settings.tab.advanced` / `settings.debugLogging`；區塊在 `SettingsPanel.tsx:1301`，位於 advanced 分頁）；補「📂 開啟日誌資料夾」按鈕與「日誌等級」預設 `debug`（`logger.ts:60`）。
6. **版本**：「說明 → 關於」不存在中文選單；實際是英文選單 **Help → About**，對話框顯示 `Version:`（`main.ts:1743-1762`）。`src/components/AboutPanel.tsx` 沒有任何地方使用，未採用。
7. **macOS 程序名稱**：依 electron-builder（`app-builder-lib/out/electron/electronMac.js:100/114`，`${appFilename} Helper (GPU)` 等）與 `productName` = `BetterAgentTerminal`，寫成 `BetterAgentTerminal Helper (GPU)` / `(Renderer)`，並說明「名稱以 `BetterAgentTerminal Helper` 開頭」。
8. **保留規則**：補「總量超過 100 MiB 或 200 個檔才從最舊的刪」（`LOG_RETENTION`，`logger.ts:38-42`）；輔助實例檔名改寫完整（`debug-<日期>-<時間>.second-instance.log`，`logger.ts:109-110`）；輪替檔名 `bat-scripts-<日期>-<時間>.log`（`bat-scripts-log-rotation.ts:101`）。
9. **隱私說明**：草稿寫「日誌**不會**記錄…」；改成「BAT 刻意不寫進日誌」，並補 `bat-scripts.log` 會記錄輔助腳本完整命令列（派工指令、通知文字；`scripts/_bat-logger.mjs` 檔頭與 `bat-notify.mjs:77`），隱私規則與第五節檢查清單同步加入「通知文字」。
10. **開 issue 的連結**：第一節第 6 步改成 `/issues/new/choose` 並指名範本名稱。
11. 第六節範例加註「不是真實的回報」；不含任何測試者身分。

### 驗證

- **issue 範本 YAML**：`node -e` 以 `js-yaml` 解析 → `OK name= 日誌分析回報 / Log analysis report body= markdown:-,input:bat-version,input:os,textarea:situation,textarea:report,checkboxes:privacy-check checkbox options= 5`。分析報告 textarea 沒有 `render`。
- **連結**：README 的 `docs/log-self-check.md` 相對連結存在；`docs/log-self-check.md` 只有一個絕對連結 `https://github.com/gowerlin/better-agent-terminal/issues/new/choose`（repo 的 issue 頁）；範本說明欄的 `…/blob/main/docs/log-self-check.md` 在 push 後存在（目前只在本機 commit）。範本也要 push 到 `main` 後才會出現在 GitHub 的範本選單。
- **去識別**：三個新增 / 修改內容依 `.private/` 的檢查樣式掃描 → 0 筆；另掃家目錄樣式與常見金鑰樣式（`sk-ant-`、`ghp_`、`github_pat_`、`AKIA`、`AIza`、真的 `batcap.` 權杖）→ 0 筆。文件中的 `batcap.`、`sk-`、`ghp_`、`github_pat_` 只出現在「要移除的字串樣式」說明裡。
- **換行**：三個檔皆 LF（與 repo 原本一致，README 原為 LF）。
- 純文件工單，未跑 build / test。

### 遭遇問題

無。

### 後續建議（給塔台）

- 範本與文件要 push 到 `main` 後，issue 選單與範本說明欄的連結才會生效。
- 中文介面的設定說的是「除錯日誌」，README 原有段落也用這個名稱；文件已統一。英文版（U-168）若要做，可沿用本文件的標籤對照表。

### 互動紀錄

- [12:20] 開工；yolo，無提問。草稿可讀。
