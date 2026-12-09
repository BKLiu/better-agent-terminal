# Better Agent Terminal

<div align="center">

<img src="assets/icon.png" width="128" height="128" alt="Better Agent Terminal">

[![Version](https://img.shields.io/github/v/release/gowerlin/better-agent-terminal?include_prereleases&filter=v*&label=version)](https://github.com/gowerlin/better-agent-terminal/releases)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%28Apple%20Silicon%29%20%7C%20Linux-lightgrey.svg)
![Electron](https://img.shields.io/github/package-json/dependency-version/gowerlin/better-agent-terminal/dev/electron?color=47848F)
![License](https://img.shields.io/badge/license-MIT-green.svg)
[![Website](https://img.shields.io/badge/website-gowerlin.github.io-blue.svg)](https://gowerlin.github.io/better-agent-terminal/)

**跨平台終端機聚合器，支援多工作區管理與內建 AI Agent 整合**

在同一個視窗中管理多個專案終端機，內建支援 **Claude Code、Gemini CLI、GitHub Copilot CLI、Codex CLI** 及任意自訂 CLI 代理。附帶檔案瀏覽器、Git 檢視器、Snippet 管理器、遠端存取，以及可協調多個 AI Agent 的 **Supervisor 模式**。

[專案網站](https://gowerlin.github.io/better-agent-terminal/) · [下載最新版本](https://gowerlin.github.io/better-agent-terminal/#download)

</div>

---

## 擷圖

<div align="center">

**工作區與分頁** — 每個專案一個工作區；塔台分頁派出的 Worker，縮圖會標出 ✓ 已回報、? 在等塔台答覆、⚠️ 在等你；任何分頁（含 Claude Agent 面板）在等你時，工作區列表那一列也會出現 ⚠️，切到別的工作區、或工作區已分離成獨立視窗也不會漏掉
<img src="assets/screenshot-overview.png" alt="BAT 主視窗：左側三個工作區，demo-shop 開著塔台分頁，縮圖列有三個 Worker 分頁，分別標著 ✓、?、⚠️" width="800">

**Worker 問塔台** — 規格沒寫清楚的事，Worker 先問塔台，拿到答覆再繼續
<img src="assets/screenshot-question.png" alt="Worker 分頁 T1025：問塔台優惠碼要不要連運費一起折，收到塔台答覆「只折商品金額」後繼續實作" width="800">

**Git 檢視** — 不離開 BAT 看提交紀錄、未提交的變更與差異
<img src="assets/screenshot-git.png" alt="Git 分頁：提交紀錄、變更的檔案，以及 src/cart.js 的差異" width="800">

<sub>畫面中的專案 demo-shop 與 Demo Agent（自訂 CLI）為示範用。</sub>

</div>

---

## 功能特色

### 🖥️ 工作區管理
- 多工作區標籤頁，支援拖放排序與分組
- 每個工作區獨立的終端機實例、Agent 對話與環境變數
- 工作區封存與排序管理
- 跨重啟保存工作區狀態
- 可分離式視窗 — 將工作區拉出為獨立視窗

### 🤖 AI Agent 整合
- **Claude Code (SDK)** — 結構化事件、權限控制、對話續接
- **Claude Code (CLI)** — 完整 CLI 體驗
- **Gemini CLI** — Google AI 助手，支援沙箱模式
- **GitHub Copilot CLI** — GitHub AI 程式助手
- **Codex CLI** — OpenAI 程式代理，支援沙箱/YOLO 模式
- **自訂 CLI** — 從設定中新增任意 CLI 工具作為 Agent
- **用量限制自動繼續**（設定 > 進階，預設關閉）— yolo 分頁撞到 5 小時用量限制時，Codex 於解鎖後自動輸入續行文字；Claude CLI 自行續行，BAT 只標示

### ⭐ 指令自動完成
- `*` 前綴觸發星號指令（掃描 `ct-*`、`gsd-*` 等 Skill）
- AI 內建指令前綴依 runtime 決定，Claude Code 用 `/`，Codex 用 `$`
- Agent 面板與 PromptBox 均支援
- 鍵盤導航選取

### 🏗️ Control Tower 整合
- **看板檢視** — 視覺化管理工單狀態（待辦 / 進行中 / 已完成）
- **總覽** — 塔台狀態（最後更新、進行中工單；CT 寫了摘要時另有下一個編號與待辦）與 Control Tower 設定的生效值與來源（專案 / 使用者 / 預設），檔案改了自動更新；設定可直接在表上修改或移除某一層的值（塔台下次開工或 `*rescan` 時套用）；有 `sprint-status.yaml` 時另顯示 Sprint 進度
- **工單操作** — 一鍵執行 `ct-exec`、`ct-done`、`ct-sync`，並依 default agent 自動選擇 Claude `/` 或 Codex `$` 前綴
- **CtToast 通知** — 工單狀態變更即時通知
- **塔台 / Worker 分頁** — 派工分頁標題顯示 `Agent · Worker · T####`、回報後標示 ✓；塔台分頁標題 `Agent · Tower`；塔台可回收自己派出的 Worker 分頁（`bat-terminal.mjs --close-worker`），或右鍵批次關閉已回報的 Worker
- **BAT MCP** — BAT 啟動的 Claude CLI / Codex 分頁自動掛上唯讀 MCP 工具（`mcp__bat__*`：查身分、列分頁、查狀態、讀輸出、等待、worktree 狀態），範圍依分頁權杖限制；Settings → Advanced 可關閉
- **worktree 隔離派工** — `bat-terminal.mjs --isolation worktree` 讓 Worker 在 repo 外的獨立 worktree（分支 `ct/T####`）執行；`--worktree-status` 查合併前狀態，`--close-worker … --worktree keep|remove|archive` 回收

### 👁 Supervisor 模式
- 指定一個終端機為 Supervisor，監控其他 Worker 終端機
- Worker 面板顯示各 Worker 的代理類型、狀態與最近輸出
- 快速發送指令給任意 Worker
- 適用場景：TDD 工作流、Code Review 管線、平行任務分派

### 📡 遠端存取
- 內建 WebSocket 伺服器，供其他 BAT 實例或行動裝置連線
- Remote Profile 連線（BAT 對 BAT）
- QR Code 掃描連線（行動裝置）
- 自動偵測 Tailscale IP，建議用於跨網路連線

### 🌐 Remote dev support
- 在同一個 BAT 視窗中跨 **WSL / Docker / SSH (Linux/macOS)** 環境驅動 AI Agent
- 統一 setup wizard：安裝 server bundle → 啟動服務 → TLS fingerprint pinning → 連線驗證
- 跨環境 path translator 自動轉換 chat context 附件路徑（Windows ↔ Linux ↔ macOS）
- 遠端讀不到的本機檔案（SSH、Docker 掛載外、WSL 其他發行版）在送出或拖進終端時自動上傳到遠端主機再帶入路徑；SSH / Docker 視窗的 Ctrl+V 貼圖同樣先上傳（單檔 50 MiB、一次 100 MiB；遠端 bat-server 需 `v0.7.4-pre.7` 以上）
- WSL 設定精靈會檢查環境並在一次確認後自動修正（開啟 systemd、WSL 1 轉 WSL 2；NAT 下連線失敗可改用 Mirrored 並重試），每一步都可中止；每個 WSL profile 可關閉 keep-alive
- 可同時開啟多個遠端 profile 的視窗（最多 8 個連線）
- 遠端 AI 工具面板：偵測並一鍵安裝遠端的 claude / codex / Node.js（nvm）等工具
- 詳見 [Remote Dev Overview](docs/remote-dev-overview.md)
- Server bundle 分發機制（安裝檔不內建；第一次設定時從 GitHub Release 下載並快取，離線時可匯入本機 tarball）詳見 [Server Bundle Distribution](docs/server-bundle-distribution.md)

### 📊 狀態列
- 19 項可配置狀態顯示（模型、成本、Token、快取等）
- 自訂顏色、區域對齊與範本設定
- API 用量輪詢：Chrome Session Key（主要）→ OAuth（備用）

### 🔧 其他功能
- 終端機縮圖列 — 快速切換多終端機
- 內建檔案瀏覽器與 Git 檢視器
- Snippet 管理器 — 儲存與快速插入常用指令
- 可點擊的檔案路徑與 URL 連結
- 終端貼上依剪貼簿內容處理：檔案 → 加引號的路徑、圖片 → 送給 claude CLI 貼圖、文字 → 一般貼上
- 工作區設定（每工作區獨立）：環境變數、預設 Agent、各 Agent 的啟動參數
- Git Worktree 隔離 — 在獨立 worktree 中運行 Agent
- 自動更新檢查
- 多語系支援（繁體中文 / 英文 / 簡體中文）
- 深色主題 UI

---

## 與 BMad Control Tower 協作

BMad Control Tower（CT）是一套以檔案驅動的多 Agent 開發流程，以 skill 形式安裝在 Claude Code / Codex（`control-tower`、`ct-exec`、`ct-done`、`ct-status` 等；zip 手動安裝或 plugin `ct@control-tower` 皆可）。一個分頁當**塔台**（Tower）：負責對齊需求、開工單、派工、收單與決策；其他分頁當 **Worker**：各自執行一張工單，完成後回報塔台。

Control Tower 已公開（MIT 授權），取得與安裝方式見 [Control Tower 安裝頁](https://gowerlin.github.io/Control-Tower/install)。

BAT 與 CT 分工明確：**BAT 提供終端機、分頁與權限這些基礎設施，CT 提供流程規則**。兩邊以「BAT 定介面契約、CT 依契約撰寫」的方式同步演進——BAT 的 helper 參數、exit code、環境變數與 JSON 欄位是契約，CT 只看 exit code 判斷成敗。

### 協作流程

```
塔台分頁（/control-tower）
  ├─ 宣告自己是塔台 ── bat-terminal.mjs --set-role tower --mode <m> [--bat-contract 2]
  │                     → 分頁標題「Agent · Tower」；CT 6.1.0 帶 --bat-contract 2 時啟用待辦分頁
  ├─ 派工 ─────────── bat-terminal.mjs --skill ct-exec --workorder T#### --notify-id … --workspace …
  │                     （選用 --isolation worktree：在獨立 git worktree 執行）
  │        ↓
  │   Worker 分頁（標題「Agent · Worker · T####」，自動執行 /ct-exec T####）
  │        ├─ 依工單實作、驗證、commit
  │        ├─ （需要決定時）提問 ── bat-notify.mjs --ask … < question.json → 等答覆 bat_wait_question
  │        │                       塔台 bat_list_questions 讀題 → bat-terminal.mjs --answer <id> < answer.txt
  │        └─ 回報 ── bat-notify.mjs --target <塔台> --submit   → 塔台收到通知（yolo 自動送出）
  │        ↓
  ├─ 收單、更新狀態，決定下一步（下一張 / Renew / 合併工單）
  └─ 回收 ─────────── bat-terminal.mjs --close-worker T#### [--worktree keep|remove|archive]
```

### BAT 提供的整合點

| 功能 | BAT 介面 | CT 的用法 |
|---|---|---|
| 派工到正確的工作區 | `bat-terminal.mjs`（agent 模式 `--skill` / `--workorder`；落點以塔台所在工作區為準，cwd 不符時警告） | auto-session 派工（`on` / `ask` / `yolo`） |
| Worker 回報 | `bat-notify.mjs`（toast、徽章、預填、`--submit`） | ct-exec / ct-done 收尾通知塔台 |
| 分頁回收 | `--close-worker`（等輸出安靜後才關，使用者輸入即取消） | `worker_auto_close`（收單後回收） |
| 塔台分頁宣告 | `--set-role tower --mode <m>` | 塔台啟動時呼叫；BAT 以此判斷 yolo 分頁 |
| 每分頁權限 | 每個分頁的 `BAT_REMOTE_TOKEN` 是專屬 `batcap.` 權杖：塔台可派工 / 回收自己的 Worker，Worker 只能回報給自己的塔台 | 塔台須在一般分頁（不是 Worker 分頁）啟動 |
| worktree 隔離與合併前檢查 | `--isolation worktree`、`CT_HOME` 等環境變數、`--worktree-status`（Worker 分頁關閉後仍可查，回傳 `source`） | 工單 `isolation: worktree`；合併工單與塔台直接合併判準 |
| 唯讀查詢（MCP） | BAT 啟動的 claude / codex 分頁掛上 `mcp__bat__*` | 選用通道（MCP → helper → 檔案） |
| 等人回答偵測 | Claude CLI 分頁停在權限確認 / 提問 / MCP 表單時（hook），或 Codex CLI 0.163.0 以上停在核准 / 提問時（Codex 自己回報的 OSC 7501，`blockedDetection: osc`、`blockedReason: input`）；BAT `0.7.4-pre.5` 起，Linux / macOS 主機上關掉 hooks 的 Claude CLI 分頁也改用 claude 的 OSC 7501（BAT 回覆它的探詢；Windows 本機不支援），`bat_get_state` 等回 `blocked`（`blockedReason`、`blockedDetection`） | 斷點 D：告知使用者 Worker 在等人 |
| Worker 問塔台 | Worker `bat-notify.mjs --ask`（內容走 stdin；`--no-pty-write` 只登記與通知、不預填，`--submit` 才叫醒塔台）+ 唯讀 MCP `bat_wait_question`；塔台唯讀 MCP `bat_list_questions` + `bat-terminal.mjs --answer`；等答覆時 `blocked` / `tower`、`pendingQuestions`；問答只存在 BAT 記憶體 | yolo Worker 向塔台提問、塔台代決（取代工單檔往返） |
| 跨 session 辨識塔台 / Worker | BAT 開的 Claude CLI 分頁啟動即帶 session 名稱（Worker「工作區 · Worker · T####」、其他「工作區 · 短 ID」；縮圖列「+」選單「以塔台開啟 Claude」→「工作區 · Tower」，`0.8.0` 起啟動時自動帶入 `/control-tower`），顯示在 Claude Code 的跨 session 清單（ListAgents）；`bat_whoami` / `bat_list_terminals` / `bat_get_state` 回 `claudeSessionName` / `claudeSessionId`；已宣告的塔台以 `bat_list_terminals scope=towers` 列出同一台 BAT 所有工作區的塔台 | 跨專案傳訊時找到對方塔台、不把 Worker 當成塔台 |
| Worker 縮圖狀態 | 縮圖 ⚠️ 等使用者（Claude CLI 的 hook 與 Codex 的 `input`）/ `?` 等塔台答覆 / `✓` 已回報 / `↻` 回報後又在執行（例如塔台 Renew 後）；只有 `✓` 計入「關閉已回報的 Worker 分頁」。⚠️ 也出現在非 Worker 分頁（含塔台）與工作區列表，錯過的改灰色保留到看過（`0.7.2-pre.8` 起） | 不需改（舊 CT 的「T#### 提問」也顯示 `?`） |
| 用量限制自動繼續 | yolo 分頁撞到 5 小時限制後自動續行（設定預設關閉） | 塔台以 `--mode yolo` 宣告後適用 |
| 待辦分頁（契約 v2） | `--set-role tower --bat-contract 2`（stdout 多 `  bat-contract: 2` 與 `  hooks: …`）；右側欄「待辦」分頁讀 `_tower-state.md` 的 `awaiting_user` / `user_actions` / `reminders`，回答時對塔台送一行 `U-n：…` / `A-n：完成`；塔台回合訊息卡；送通知不搶捲動、不混進你打到一半的字 | CT 6.1.0 宣告契約、寫入清單、解析回答（見下方〈待辦分頁〉） |
| 工單看板與總覽 | 側欄塔台面板：總覽（塔台狀態、設定的生效值與來源）、看板、Sprint 進度、一鍵 `ct-exec` / `ct-done` | 讀取 `_ct-workorders/`；總覽的下一個編號與待辦讀 `_tower-state.md` 開頭的摘要（`schema_kind: tower-state`、`summary_version: 1`）；單檔上限 512 KB，超過時該頁顯示「無法讀取」（`>= 0.7.1-pre.9`）；總覽修改設定時只改 `_tower-config.yaml` 或使用者層設定檔（`${CLAUDE_CONFIG_DIR:-~/.claude}/control-tower-data/config.yaml`）裡的那一個鍵，保留原本的寫法（扁平或 `control-tower:` 底下）與註解，不通知執行中的塔台（`>= 0.8.2-pre.7`） |
| CT 的安裝方式（zip / plugin） | Codex Worker 的派工字串依分頁 `CODEX_HOME` 的實際安裝決定：有手動安裝 → `$ct-exec`，只有啟用中的 `ct@*` plugin → `$ct:ct-exec`，判斷不了 → `$ct-exec`（helper 派工與一鍵派工共用；遠端由遠端主機判斷）；總覽「預設」層與 Claude CLI 面板的 skill 清單認得 plugin；兩種都裝時總覽提示實際生效的是 zip 那份 | 派工命令不變（仍只傳 `--skill ct-exec`），前綴由 BAT 決定 |
| 遠端 | WSL / SSH / Docker 視窗裡的塔台與 Worker 用同一套 helper（`"${BAT_HELPER_NODE:-node}"`） | 遠端需另裝 CT skill |

完整契約（參數、exit code、環境變數、日誌）見 [docs/agent-guide/](docs/agent-guide/README.md) 的「Worker 分頁回收」「塔台分頁標題」「遠端 Tower 通知」「worktree 隔離派工」「worktree 狀態查詢」「helper 唯讀查詢 channel」「BAT MCP shim」「blocked 狀態偵測」「Worker 啟動確認」「Worker 問塔台」「Claude 分頁的 session 名稱」「CT plugin 安裝」「塔台待辦與訊息」各篇（[CLAUDE.md](CLAUDE.md) 只留摘要）。

### 待辦分頁（BAT ↔ CT 契約 v2）

塔台要你決定的事、要你親手做的事，不再只是一段會被捲走的對話。右側欄的「待辦」分頁（預設在「塔台」分頁左邊）把它們集中成一份清單，依序是：

| 區塊 | 內容 | 你可以 |
|---|---|---|
| ⏸ 待你決定 | 塔台寫進 `_tower-state.md` 的待決事項（`awaiting_user`） | 點選項或自由回答 → 送出一行 `U-3：B` 給塔台 |
| 🙋 待你執行 | 要你親手做的事（`user_actions`）與待驗收的 BUG | 「複製指令」（BAT 永遠不替你執行；指令欄就是一個檔案時改成「開啟」）、「完成」、「失敗…」→ `A-2：完成` / `A-2：失敗 <說明>` |
| ⏰ 到期提醒 | 已到期或 7 天內到期的提醒（`reminders`） | — |
| 👷 Worker 等你 | 停在權限確認 / 提問的分頁、有待送通知或被中斷的分頁 | 切到分頁、恢復 |
| 💬 塔台訊息 | 塔台每回合最後一則訊息一張卡片（只在 BAT 記憶體） | 展開（= 已讀）、📌 釘選、全部已讀、清除 |
| 📋 塔台待辦 / 📊 數量 | CT `todo`、BUG / PLAN / 工單數量 | 連到指揮塔 |

- CT 6.2.0 起：塔台寫了推薦項時，選項旁標「推薦」並預設選好；不適用時可「放棄」（待你決定）或「略過」（待你執行），單筆、勾選或「全部」都行，可附原因（送 `U-1、U-3：放棄 <原因>`；CT 6.2.x 會把附的文字當原因或新方向，CT 6.3.0 起只當原因）。「全部」只包含畫面上看到的項目。放棄後塔台不套用任何選項、相關工單維持暫停，等你給新方向；略過不算驗收失敗。BAT `0.8.0-pre.4` 起才有這些按鈕。
- BAT `0.8.0-pre.5` 起：項目裡提到的工單 / BUG / PLAN / 決策編號與檔案路徑（例 `` `docs/xxx.md` ``），檔案存在且在目前工作區內就顯示成連結，點了在主畫面「檔案」頁籤打開並在檔案樹選取；`0.8.0-pre.6` 起「💬 塔台訊息」卡片的加亮行與展開內文也適用；`0.8.0-pre.7` 起只寫檔名的（例 `_reply-….md`、`README.md`）也辨識，依序找工作區根目錄與 `_ct-workorders/`，找到才變成連結；`0.8.0-pre.8` 起「🙋 待你執行」的指令欄也適用，整段就是一個存在的檔案時顯示成連結、按鈕改成「開啟」；`0.8.1-pre.6` 起 `_ct-workorders/` 裡的檔案之後才建立、被歸檔或刪除時，連結會跟著更新。不需要特定 CT 版本。
- BAT `0.8.0-pre.8` 起：有選項的題目最後多一項「其他（自由回答）」，送出 `U-3：<你寫的文字>`（CT 6.1.0 起就接受）；「放棄…」的欄位只寫原因，要給新方向改用「其他」。
- BAT `0.8.0-pre.9` 起：送出後該筆顯示「✓ 已送出：<內容>（時間）」、保留你的選擇，鈕改「重新送出」（選錯可改選再送）；項目被塔台處理、從清單消失時標記一起消失。
- BAT `0.8.0-pre.8` ＋ CT 6.3.0 起：塔台標成可複選的題目（`multi: true`）改成勾選框，送出 `U-3：A、C`（依選項順序）；推薦可多個、預設勾好；「其他」與勾選二選一。
- 回答就是對塔台分頁送一行純文字，和你自己在塔台輸入完全相同；塔台正在等你回答對話框、或輸入框有你打到一半的字時，回答先排進「📨 待送」，處理完再送。
- BAT `0.8.1-pre.4` 起：塔台開著原生選單（AskUserQuestion）時，也可以從待辦分頁回答：BAT 先替你按 Esc 關掉選單，等塔台回到輸入框再送出回答（權限確認框不會代按）。搭配 CT 6.4.0 起，只在你回答的題目確實在這個選單裡時才代按，其他回答排進待送、等選單關掉，題目旁也會提示「在這裡回答會先關掉選單」（`0.8.1-pre.5` 起只在 BAT 確定會替你關掉選單時顯示）。排在待送的回答不再算進「👷 Worker 等你」與分頁標題的數字。
- BAT `0.8.2-pre.1` 起：塔台列出問題後、選單還沒打開時（塔台還在處理別的事）從待辦分頁送出的回答，會先排進待送，等選單打開後代按 Esc 再送出；塔台這回合結束都沒開選單、或超過 5 分鐘，就照一般方式送出（Claude Code 與 Antigravity CLI 塔台都適用）。
- 契約 v2 的塔台另有通知保護：Worker 的通知送進塔台時畫面不捲動、選取不清、焦點不跳；你在打字時通知不會混進去；你往上捲或選取時延後，停手 10 秒送出（最長 60 秒）。
- 塔台縮圖多 `⏸N`（待你決定）與 `💬N`（未讀訊息）；工作區列表也顯示 `⏸N`。
- **兩邊都要到版本**（見下方〈版本對照〉）：塔台以 CT 6.1.0 開工時宣告 `--bat-contract 2`。任一邊太舊時待辦分頁只顯示需要升級哪一邊，通知保護、回合訊息卡與清單都停用，其他功能照舊；「等你回答對話框時不送通知」（`0.7.3-pre.8` 起）不受影響。
- Codex 塔台沒有回合訊息卡（BAT 不讀 codex 的對話內容），其他區塊照常。Claude Agent 面板當塔台時，工作區沒有已宣告的塔台分頁且 `_tower-state.md` 是契約 v2 就算數。
- 塔台分頁建議用 claude `/tui fullscreen`，並在 `/config` 關掉 Auto-scroll（往上捲時不被拉回底部）；fullscreen 下的 `/focus` 只顯示你的輸入、摘要與回應，每回合的總結比較好找。BAT 不會替你改 claude 的設定。說明見網站的[待辦分頁與塔台設定](https://gowerlin.github.io/better-agent-terminal/tower-inbox)。

### BAT hooks 與 `bat-hooks` plugin（選用）

BAT 開的 Claude CLI 分頁（縮圖列「+」選單的 Claude CLI、「以塔台開啟 Claude」、塔台派工的 Worker）會自動帶入 BAT 的 claude hooks，不用做任何事。BAT 靠這些 hooks 知道分頁在等你回答（權限、提問、MCP 表單）、回合開始與結束、claude 已啟動；契約 v2 的塔台另靠它們做「塔台回合訊息卡」與「等你回答時不送通知」的保護。

下列情況 BAT 帶不進 hooks，塔台開工時 `--set-role` 會印 `  hooks: none (<原因>)`，契約 v2 的塔台縮圖出現 `🪝✕`、待辦分頁標頭多一行說明：

- 在一般 shell 分頁手打 `claude`（`not-launched-by-bat`），含遠端（WSL / SSH / Docker）手打
- 這個 agent 的自訂參數已有 `--settings`（`user-settings-arg`）
- Settings › 進階 › BAT MCP 已關閉（`settings-off`；hooks 跟著 BAT MCP 一起關）

這時可以安裝 BAT 的 Claude Code plugin `bat-hooks`。它只有一個小 launcher：在 BAT 分頁裡執行**該分頁所屬 BAT** 的 `bat-hook.mjs`（路徑取自分頁環境變數 `BAT_HELPER_DIR`，檔名固定），所以程式永遠與 BAT 同版；不在 BAT 裡（沒有 `BAT_*` 環境變數）就立即結束、什麼都不做。plugin 不含權杖，BAT 不會替你安裝、也不會改 claude 的設定。需要 `node` 在 PATH 上。

- **安裝**（在要用的那台主機的 claude 執行；遠端主機要在遠端執行）：
  ```
  claude plugin marketplace add gowerlin/better-agent-terminal
  claude plugin install bat-hooks@better-agent-terminal
  ```
- **升級**：BAT 升級不用動 plugin。新版 BAT 增加 hook 事件而 plugin 較舊時，`hooks:` 行會出現 `plugin-outdated`，執行 `claude plugin update bat-hooks@better-agent-terminal`。
- **移除**：`claude plugin uninstall bat-hooks@better-agent-terminal`。只解除安裝 BAT 時 plugin 會變成什麼都不做、不會報錯，建議一併移除。
- BAT 自動帶入的 hooks 與 plugin 同時存在時，以自動帶入的為準，每個事件只算一次。
- claude 自己的設定關掉 hooks（`disableAllHooks`、managed 的 `allowManagedHooksOnly`，或專案 `.claude/settings*.json` 關掉時的 `no-report`）時 plugin 一樣不會執行，請依提示處理自己的設定。

### BAT agy plugin

Antigravity CLI（`agy`）分頁不需要 plugin 也能用：BAT 從 agy 自己送的狀態序列（OSC 7501，agy `>= 1.4.0`；Windows 上 BAT 替 agy 分頁設 `AGY_CLI_OSC7501=on`）知道它在等你回答（權限 `permission`、提問選單 `question`、其他 `input`）、回合開始與結束、已啟動。agy 不能從命令列帶 MCP 或 hooks，所以 BAT MCP（`bat_whoami` 等唯讀工具）與 session id（`agentSessionId`，被中斷後以 `agy --conversation=<id>` 恢復）要另外安裝 BAT 的 agy plugin `bat-agy`。沒裝時塔台開工的 `--set-role` 印 `  hooks: none (agy-plugin-missing)`，被中斷的分頁改用 `agy -c`（接續這個資料夾最近的對話）。

plugin 只有一個小 launcher：在 BAT 分頁裡執行**該分頁所屬 BAT** 的 `bat-hook.mjs` / `bat-mcp.mjs`（路徑取自分頁環境變數 `BAT_HELPER_DIR`，檔名固定）；不在 BAT 裡（沒有 `BAT_*` 環境變數）就立即結束、什麼都不輸出。hooks 只註冊 `SessionStart` / `PreInvocation` / `Stop`（不註冊會影響工具執行的 `PreToolUse` / `PostToolUse`），一律不輸出任何東西；MCP 設定不寫權杖（MCP 子程序繼承分頁的環境變數）。BAT 只在你按下「安裝」/「更新」時安裝 plugin，不會自動安裝、也不會改 agy 的其他設定。需要 `node` 在 PATH 上。

- **一鍵安裝**（本機視窗）：BAT 安裝檔附帶這個 plugin。agy 塔台分頁沒有 plugin 時，右側欄「待辦」分頁標頭的提示行有「安裝」按鈕（plugin 較舊時是「更新」）；按下後 BAT 執行 `agy plugin install <BAT 安裝目錄>/resources/plugins/bat-agy`（找 PATH 上的 `agy`，最多 60 秒）。成功後以 ⏻ 重開這個塔台分頁才生效（用「以塔台開啟 Antigravity」開的分頁重開後會自動再執行 `/control-tower`，其他塔台分頁要自己再下一次），BAT 不會自動重開分頁；安裝結果會留在提示行，直到分頁重開或你按 ✕ 關掉。失敗時顯示 exit code 與一行原因。遠端視窗（WSL / SSH / Docker）沒有這個按鈕，請照下一點在遠端主機安裝。
- **手動安裝**（在要用的那台主機執行；遠端主機要在遠端執行）：取得 BAT repo（`git clone https://github.com/gowerlin/better-agent-terminal`，或下載 zip 解開），再執行
  ```
  agy plugin install <repo 路徑>/plugins/bat-agy
  ```
  agy 會把 plugin 複製到 `~/.gemini/config/plugins/bat-agy`。裝好後重開 agy 分頁（已開著的 agy 不會載入新 plugin）。
- **升級**：新版 BAT 增加 agy 的 hook 事件而 plugin 較舊時，`hooks:` 行會出現 `plugin-outdated`；按待辦分頁提示行的「更新」，或以新版 repo 重新執行上面的安裝指令。
- **移除**：`agy plugin uninstall bat-agy`。只解除安裝 BAT 時 plugin 會變成什麼都不做、不會報錯，建議一併移除。
- agy 讀 `AGENTS.md` / `GEMINI.md`，不讀 `CLAUDE.md`；這是 agy 的行為，BAT 不替你加檔。

### agy 的兩種畫面模式

agy 1.5.20 起可在 `/config` → Rendering Mode 選 `native terminal (inline)`（預設，下稱一般模式）或 `full screen (altscreen)`（全螢幕，等於在 `~/.gemini/antigravity-cli/settings.json` 寫 `"altScreenMode": "always"`）。BAT 兩種都支援，不會替你切換。

| | 一般模式（預設） | 全螢幕 |
|---|---|---|
| 縮放視窗 | agy 會重印整段對話；BAT 會把畫面拉回底部。啟動 agy 前的終端輸出會被 agy 清掉 | 畫面停在對話底部、不閃，終端輸出保留 |
| 往上看 | 可以拖右邊的捲軸；捲離底部時右下角有「捲動至底部」按鈕 | 沒有捲軸，用滑鼠滾輪讓 agy 自己捲（一格約 5 行，觸控板連續滑動會更快） |
| 選取文字 | 直接拖曳 | 按住 Shift 拖曳；右鍵選單要 Shift＋右鍵 |
| 點連結 | 可以 | 按住 Shift 點擊（BAT `0.8.2-pre.2` 起） |

- BAT 的狀態偵測、提問選單、縮圖、待辦分頁與 BAT agy plugin 在兩種模式下都能用。
- 長對話、常縮放視窗、在意畫面穩定，選全螢幕；常往上捲很遠、想用捲軸快速拖曳，留在一般模式。
- 改了設定檔後，已經開著的 agy 分頁要重開（⏻，或結束 agy 再執行一次）才保證生效；在 agy 裡用 `/config` 切換則立即生效。

### 版本對照

<!-- #region compatibility -->

新功能需要兩邊版本都到位；任一邊較舊時，該功能不啟用，其餘流程照舊。

| 功能 | BAT | CT |
|---|---|---|
| 收單後自動回收 Worker 分頁 | `>= 0.6.1-pre.4` | `>= v5.1.0` |
| 塔台分頁標題、yolo 塔台宣告 | `>= 0.6.1-pre.6` | `>= v5.2.0` |
| 每分頁範圍權杖（`batcap.`）的文件與失敗提示 | `>= 0.7.0-pre.1` | `>= v5.2.4`（舊 CT 仍可用） |
| worktree 隔離派工、合併工單 | `>= 0.7.0-pre.2` | `>= v5.3.0`（選用） |
| 唯讀查詢（MCP，`mcp__bat__*`） | `>= 0.7.0-pre.2`（Codex 分頁 `>= 0.7.0-pre.3`） | 不需要（CT `>= v5.3.0` 列為選用通道） |
| Worker 分頁關閉後查 worktree 狀態（`source`） | `>= 0.7.0-pre.4` | `>= v5.4.0`（舊 CT 照舊以 git 重算） |
| 等人回答偵測（`blocked`，Claude CLI 分頁） | `>= 0.7.0-pre.4`（AskUserQuestion 回報 `question`：`>= 0.7.0-pre.5`；MCP 表單回答後清除：`>= 0.7.0-pre.9`；權限請求結束後清除：`>= 0.7.1-pre.2`） | `>= v5.5.0`（斷點 D） |
| Worker 啟動確認（`--wait-started`、`agentStarted`，Claude CLI 分頁） | `>= 0.7.0-pre.6` | `>= v5.6.0`（舊 CT 不帶參數，照舊） |
| Codex CLI 分頁的等人回答偵測與啟動確認（`blockedDetection: osc`、`blockedReason: input`；需 codex `>= 0.163.0`） | `>= 0.7.0-pre.9`（codex `>= 0.166.0` 回合結束回到 `idle`：`>= 0.7.2-pre.5`，更舊的 BAT 會一直停在 `working`） | `>= v5.8.0`（舊 CT 對 Codex 照舊視為無法判斷） |
| Worker 問塔台（`--ask` / `--answer`、`bat_list_questions` / `bat_wait_question`、`blocked` / `tower`） | `>= 0.7.0-pre.7` | `>= v5.7.0`（舊 CT 照舊在工單裡往返） |
| 一批多題只叫醒塔台一次（前幾題 `--ask --no-pty-write`、最後一題 `--submit`） | 行為自 `>= 0.7.0-pre.7`；列為正式契約、守門測試：`>= 0.7.2-pre.4` | `>= v5.15.0`（舊 CT 照舊每題叫醒一次） |
| Claude 分頁的 session 名稱、`claudeSessionName` / `claudeSessionId`、`scope: towers`、以塔台開啟 Claude | `>= 0.7.1-pre.1` | 名稱不需要 CT 配合；依這些欄位找塔台：`>= v5.9.0`（舊 CT 照舊） |
| 「以塔台開啟 Claude」啟動時自動帶入 `/control-tower`（新開、⏻ 重啟、重新啟動；resume 不帶） | `>= 0.8.0`（Windows 分頁 shell 是 Git Bash 時：`>= 0.8.1-pre.1`） | 需已安裝 CT 的 `control-tower` skill（zip 或 plugin 皆可）；沒裝時 claude 顯示找不到指令 |
| BAT 重開、終端接回同一個程序時，還原塔台分頁的 `--set-role` 宣告（角色、模式、契約 v2） | `>= 0.8.1-pre.1`（從更早版本升上來的第一次接回仍需重新宣告） | 不需要（`--set-role` 參數、輸出、exit code 不變；舊 BAT 接回後在塔台分頁再執行一次 `/control-tower`） |
| Worker 縮圖 ⚠️ / `?` / `✓` / `↻` | `>= 0.7.0-pre.7`（提問答覆後恢復「執行中」：`>= 0.7.0-pre.8`；Codex 分頁 ⚠️：`>= 0.7.0-pre.9`；回報後又在執行 `↻`：`>= 0.7.1-pre.6`） | 不需要 |
| 「等待你回應」⚠️ 擴及所有 agent 分頁（含塔台），並顯示在工作區列表、「工作區」頁籤標題與收合側欄；錯過的提示改灰色保留到看過 | `>= 0.7.2-pre.8`（遠端 bat-server 重啟後依伺服器現況更正：`>= 0.7.3-pre.1`，遠端 server 也要升級；用滑鼠回答也清除、已分離視窗的工作區與 Claude Agent 面板也提示：`>= 0.7.3-pre.4`；點別的分頁讓 BAT 回到前景時保留原分頁的灰色提示：`>= 0.7.3-pre.5`） | 不需要（只用既有的 hook / OSC 等待狀態） |
| Terminal Server 意外重啟後列出被中斷的 agent 分頁（含塔台派工的 Worker），claude 分頁一鍵 `--resume`、codex 分頁開 `codex resume` 選單 | `>= 0.7.3-pre.4` | 不需要（恢復後 Worker 不會自動繼續；塔台可用 `bat_get_state` 的 `agentStarted` 判斷） |
| 塔台等你回答（權限對話框、AskUserQuestion、codex 審批）時保留 Worker 通知，答完再送；縮圖「📨 待送 N」可取消 | `>= 0.7.3-pre.8`（遠端 bat-server 也要升級；遠端 profile 視窗的「待送 N」：`>= 0.8.0-pre.3`） | 不需要（helper 參數、exit code、輸出不變；滿 8 筆時 `--ask` 照舊先取消題目再 exit 1） |
| 重派同一張工單前回收舊 Worker 分頁（避免回收時 `AMBIGUOUS`） | `>= 0.6.1-pre.4`（沿用 `--close-worker`） | `>= v5.12.0`（舊 CT 重派後舊分頁要手動關） |
| 指揮塔總覽：塔台狀態、設定生效值與來源、沒有 `sprint-status.yaml` 也能用 | `>= 0.7.1-pre.7` | 不需要；下一個編號與待辦需 CT 寫入 `_tower-state.md` 摘要：`>= v6.0.0-pre.1`（預覽版；舊 CT 只顯示最後更新與進行中工單） |
| CT 以 plugin 安裝（`ct@control-tower`）時 Codex Worker 派工、面板認得 plugin、兩種都裝的提示 | `>= 0.7.2-pre.1` | CT `>= v5.14.0` 提供 plugin；更舊的 BAT 搭配 Codex 請用 zip 手動安裝 |
| 待辦分頁（BAT ↔ CT 契約 v2：⏸ 待你決定、🙋 待你執行、⏰ 到期提醒、💬 回合訊息卡、塔台通知保護）；兩邊都要到版本，任一邊太舊時待辦分頁顯示需要的版本並停用 | `>= 0.8.0-pre.3` | `>= v6.1.0`（舊 CT 不宣告 `--bat-contract`，待辦分頁提示升級 CT，其餘照舊） |
| 待辦分頁的推薦標記（`awaiting_user[].recommended`）與放棄 / 略過 / 批次放棄（`inbox_features` 含 `dismiss`；送 `U-1、U-3：放棄 <原因>`、`A-2：略過`）；塔台暫停時開原生選單 | `>= 0.8.0-pre.4` | `>= v6.2.0`（契約仍是 v2；舊 CT 沒有這兩項，BAT 不顯示標記與放棄按鈕；舊 BAT 搭 CT 6.2.0 照常運作，只是看不到） |
| 待辦分頁「⏸ 待你決定」選項最後的「其他（自由回答）」（送 `U-n：<文字>`） | `>= 0.8.0-pre.8` | `>= v6.1.0`（自由文字回答本來就接受） |
| 放棄備註只當原因（新方向改用「其他」）與多選題（`inbox_features` 含 `multi`、`awaiting_user[].multi: true`；送 `U-n：A、C`） | `>= 0.8.0-pre.8` | `>= v6.3.0`（契約仍是 v2；舊 CT 沒有 `multi` 旗標，BAT 照單選畫；舊 BAT 搭 CT 6.3.0 照單選畫，送單一代號照樣接受） |
| 塔台開著原生選單時從待辦分頁回答（BAT 代按 Esc 關選單再送出）；選單紀錄開著時 Worker 通知也先保留 | `>= 0.8.1-pre.4` | 不需要（任何契約 v2 的 CT 都可） |
| 只在回答的題目確實在開著的選單裡時才代按 Esc、題目旁的「會先關掉選單」提示（`inbox_features` 含 `menu`、`menu_open`） | `>= 0.8.1-pre.4` | `>= v6.4.0`（契約仍是 v2；舊 CT 沒有 `menu_open`，BAT 照上一列處理；舊 BAT 搭 CT 6.4 不讀 `menu_open`，照常運作） |
| `bat-hooks` plugin（選用；手打 `claude`、自訂 `--settings`、關掉 BAT MCP 時才需要）與 `--set-role` 的 `hooks:` 行 | `>= 0.8.0-pre.3`；plugin `1.0.0` | `hooks:` 行：CT `>= v6.1.0` 解析（舊 CT 不帶 `--bat-contract`，不會出現這行） |
| Antigravity CLI（agy）分頁的等人回答偵測（`blockedReason: permission` / `question` / `input`、`source: osc`）與啟動確認（需 agy `>= 1.4.0`）、`agentKind` / `agentSessionId`、BAT agy plugin（選用，plugin `1.0.0`）與 `hooks:` 行的 `agy-plugin-missing`、被中斷後恢復 | `>= 0.8.1-pre.7` | `>= v6.5.0`（以 `agentSessionId` 鍵是否存在判斷 BAT 支援；舊 CT 照舊） |
| 塔台派 agy 當 CT Worker（`--agent antigravity-cli`）：`agy --settings <只信任該次落點的 JSON> <自訂參數> -i "/ct-exec T####"`，worktree 隔離派工信任 worktree 路徑；塔台面板「執行」在預設 agent 是 agy 的工作區開 agy。agy 的自訂參數不要放 `--settings`（放了 BAT 就不加信任，每個新資料夾都會跳信任對話框）；yolo Worker 要自己在 agy 啟動參數加 `--dangerously-skip-permissions` | `>= 0.8.1-pre.7` | `>= v6.5.0` |
| agy 當 CT 塔台：新分頁選單「以塔台開啟 Antigravity」（帶 `-i /control-tower` 啟動）、待辦分頁回答在 agy 選單開著時先關選單再送、`--set-role` 的 `  agent-menu: ok` 能力行、agy 塔台的回合訊息卡（取自 agy 回合結束的狀態序列，只在記憶體） | `>= 0.8.1-pre.7` | `>= v6.5.0`（舊 CT 不看能力行，agy 塔台用文字題目） |
| 指揮塔「▶ 執行」/「補結」與 helper 派工一致（claude / codex / agy 都帶 BAT hooks、BAT MCP、session 名稱、`agentKind`，標題 `<Agent> · Worker · T####`）；開出的 Worker 不拿塔台權杖：工作區恰好一個已宣告塔台時綁該塔台，否則為受限 Worker（沒有 `BAT_TOWER_TERMINAL_ID`，不能派工 / 宣告塔台 / 回答）；面板派 agy Worker 有 `agentKind` / `agentSessionId` | `>= 0.8.1-pre.8` | `>= v6.5.0`（CT 只看 `BAT_TOWER_TERMINAL_ID`：受限 Worker 不通知、收尾給手動訊息；面板不設 `CT_MODE`，Worker 照 ask 處理；在 Worker 分頁開塔台時面板「分頁標題」顯示「未設定（Worker 分頁）」；`bat_whoami` 的 `restricted` 只當診斷） |
| BAT agy plugin 一鍵安裝：本機視窗的 agy 分頁在 `hooks:` 為 `agy-plugin-missing` / `plugin-outdated` 時，待辦分頁提示行有「安裝」/「更新」按鈕（plugin 隨安裝檔附帶，按下才執行 `agy plugin install`）；agy 分頁的縮圖預覽改讀分頁畫面最後 8 個非空白列（BUG-247） | `>= 0.8.1-pre.9` | 任何版本（`hooks:` 行文法不變） |
| 選單將開時從待辦分頁回答：`menu_open` 已寫、選單還沒打開時的回答先保留，選單打開後代按 Esc 再送（BUG-250）；agy plugin 安裝結果留到 ⏻ 重開並說明要重開塔台分頁（BUG-248）；塔台派出的 agy Worker 分頁縮圖也讀分頁畫面 | `>= 0.8.2-pre.1` | `menu_open`：`>= v6.4.0`；CT 6.5.1 起建議寫完 `menu_open` 立刻開選單（空窗更短，不升級也可用） |
| 升級自動重開後畫面重新取得塔台宣告（BUG-254）；終端分頁縮放後跟到底＋「捲動至底部」按鈕（BUG-253）；agy 全螢幕滾輪加速、全螢幕程式 Shift＋點擊開連結（BUG-255） | `>= 0.8.2-pre.2` | 任何版本 |
| 面板「▶ 執行」派出的 Worker 依綁定塔台宣告的模式帶 `CT_MODE`（yolo 塔台收得到完成通知，BUG-258）；塔台派出的 Codex Worker 只信任該次工作資料夾、不再停在「Trust this folder?」（`-c projects={…}`，自訂參數已設 `projects` 時不加，BUG-257）；Windows PowerShell 5.1 分頁的 agy 派工信任 JSON 可正確傳遞（BUG-256） | `>= 0.8.2-pre.3` | 面板派工的 `CT_MODE` 說明與 PowerShell 5.1 的版號條件：`>= v6.5.2` |
| 升級空檔裡 Worker 的完成通知（`bat-notify`）、塔台的 `--close-worker` / `--answer` 連線被拒時自動重試約 90 秒，連上後不重送（BUG-260）；Windows 關機或重新開機後列出被中斷的 agent 分頁（含塔台派工的 Worker），不自動 resume、不通知塔台（PLAN-072） | `>= 0.8.2-pre.4` | 不需要（命令、輸出與結束碼不變） |
| 塔台自動換新對話：`bat-terminal.mjs --new-conversation [--now] [--countdown <秒>]`（Settings → 進階，預設關；送 `/clear` → `/control-tower`，換新期間保留 Worker 通知到新塔台 `--set-role tower`），`bat_whoami` 多 `towerAutoNewConversation`（含 `contextThresholdPct`）；Worker／塔台事件音效與系統通知、Codex 預設模型（codex-cli 分頁與派工帶 `-m`） | `>= 0.8.2-pre.5` | 自動換新對話與門檻提醒：`>= v6.6.0`（舊 CT 照舊手動換新）；其他不需要 |
| BAT 重開 / 升級接回仍在執行的分頁後，`bat_whoami` / `bat_list_terminals` / `bat_get_state` 的 `agent` / `agentKind` / `agentSessionId` 與 Worker 的 `workorder` 和接回前一致（BUG-259）；本版起派出的 Worker 接回後還原 agent 與 CT 模式（yolo 判定、用量限制自動繼續、agy 狀態信號，BUG-263） | `>= 0.8.2-pre.6` | 不需要（欄位與命令不變） |
| 指揮塔總覽直接修改 CT 設定（專案層與使用者層，改值或移除該層設定；只寫檔、塔台下次開工或 `*rescan` 才套用）；總覽的使用者層設定改跟著 `CLAUDE_CONFIG_DIR`（BUG-264） | `>= 0.8.2-pre.7` | 不需要（CT 照鍵名讀設定檔，扁平與 `control-tower:` 兩種寫法都支援） |
| 自動換新對話倒數結束時終端還有輸出（例如切回分頁、縮放視窗造成的重畫），先等輸出安靜（最多 30 秒）再重新檢查後送 `/clear`；被取消時橫幅與系統通知顯示原因（BUG-265） | `>= 0.8.2-pre.8` | 不需要（`--new-conversation` 命令與結束碼不變） |
| 待辦分頁與總覽的待決 / 待執行題號帶專案前綴（`_tower-state.md` 頂層 `id_prefix`＋`inbox_features` 含 `prefix` 才顯示 `XX-U-48`；送出的回答照舊短形 `U-48：A`，PLAN-074） | `>= 0.8.2-pre.9` | `>= v6.8.0`（舊 CT 或沒設前綴照舊顯示短形） |

<!-- #endregion compatibility -->

---

## 快速開始

### 方式一：直接下載

從[網站下載區](https://gowerlin.github.io/better-agent-terminal/#download)（自動指向最新版）或 [Releases](https://github.com/gowerlin/better-agent-terminal/releases) 下載對應平台安裝包：

| 平台 | 檔案格式 |
|------|---------|
| Windows | `.exe` 安裝檔 或 `.zip` 免安裝版 |
| macOS | `.dmg`（Apple Silicon / arm64；自 v0.6.0-pre.3 起不支援 Intel Mac，D136） |
| Linux | `.AppImage` |

> macOS 首次執行可能會被阻擋 — 前往 **系統設定 > 隱私與安全性**，下滑點選 **仍要打開**。

> ⚠️ **Windows 更新**：自 `v0.7.5-pre.1` 起，`.exe` 安裝版的終端由安裝目錄外的 PTY holder 持有，更新（或重新安裝同一版）時只結束 BAT 主程式，分頁裡的 shell 與執行中的指令會保留，重開 BAT 後自動接回；分頁裡從安裝目錄執行的程式（例如內嵌的 claude）會先被結束，可從「被中斷的 agent 分頁」恢復對話。這項保護從 `v0.7.5-pre.1` **再更新**時才生效：從 `v0.7.4-pre.9` 或更早的版本更新、降級到 `v0.7.4-pre.9` 或更早的版本、以及 `.zip` 免安裝版，仍會結束所有終端分頁，請先完成或保存工作再安裝（更新後重開 BAT 會提示安裝程式結束了幾個終端）。

> ⚠️ **Linux / WSL：介面中文或圖示顯示為方框**：Linux 版 BAT 只使用該 Linux 系統（fontconfig）裡的字型，**不會使用 Windows 的字型**，BAT 本身也不附字型。WSL 與精簡安裝的發行版預設沒有中文與 emoji 字型，介面的中文與多數圖示就會變成方框（不是編碼問題，`LANG` 不需要改）。Debian / Ubuntu（含 WSL）請安裝：
>
> ```bash
> sudo apt update
> sudo apt install -y fonts-noto-cjk fonts-noto-color-emoji
> ```
>
> 裝完後完全關閉 BAT 再重新開啟；可用 `fc-list :lang=zh | wc -l` 確認結果大於 0。終端分頁內的中文（例如 agent 的中文回覆）也會一併正常。其他發行版請安裝 Noto CJK 與 Noto Color Emoji 字型（套件名稱依發行版而不同）。`v0.7.4-pre.7` 起，BAT 啟動時偵測到缺字型會跳出一次提示（英文在前），附上安裝指令。

### 方式二：從原始碼建置

**前置需求：**
- [Node.js](https://nodejs.org/) 20.19+（Vite 7 的最低需求；CI 使用 Node 24）
- [Claude Code CLI](https://docs.anthropic.com/en/docs/claude-code) 或 [Codex CLI](https://developers.openai.com/codex/) 至少其一已安裝並驗證

```bash
git clone https://github.com/gowerlin/better-agent-terminal.git
cd better-agent-terminal
npm install
```

**開發模式：**
```bash
npm run dev
```

**建置正式版：**
```bash
npm run build
```

### 方式三：快速安裝腳本

```bash
curl -fsSL https://raw.githubusercontent.com/gowerlin/better-agent-terminal/main/install.sh | bash
```

---

## 鍵盤快速鍵

| 快速鍵 | 功能 |
|--------|------|
| `Ctrl+T` | 新增終端機 |
| `Ctrl+W` | 關閉目前終端機 |
| `Ctrl+Tab` | 切換下一個終端機 |
| `Ctrl+Shift+Tab` | 切換上一個終端機 |
| `Ctrl+1~9` | 切換至指定終端機 |
| `Ctrl+K` | 清除終端機 |
| `Ctrl+Shift+V` | 貼上到終端機 |
| `Ctrl+N` | 新增工作區 |
| `Ctrl+Shift+N` | 開啟新視窗 |

---

## 架構

```
better-agent-terminal/
├── electron/                          # 主程序 (Node.js)
│   ├── main.ts                        # 應用程式入口、IPC 處理、視窗管理
│   ├── preload.ts                     # Context Bridge (window.electronAPI)
│   ├── pty-manager.ts                 # PTY 程序生命週期、輸出批次、環形緩衝
│   ├── claude-agent-manager.ts        # Claude SDK 工作階段管理
│   ├── worktree-manager.ts            # Git worktree 生命週期
│   ├── agent-runtime/                 # 通用 Agent 運行層
│   ├── logger.ts                      # 磁碟日誌（預設開啟，Settings 可關）
│   ├── snippet-db.ts                  # Snippet 儲存（snippets.json）
│   ├── profile-manager.ts             # 設定檔 CRUD
│   ├── update-checker.ts              # GitHub Release 更新檢查
│   └── remote/                        # 遠端存取模組
├── src/                               # 渲染程序 (React)
│   ├── App.tsx                        # 根元件、佈局
│   ├── components/                    # UI 元件
│   ├── stores/                        # 狀態管理
│   ├── types/                         # 型別定義
│   └── styles/                        # 樣式表
└── package.json
```

### 技術堆疊

| 類別 | 技術 |
|------|------|
| 前端 | React 18 + TypeScript 5 |
| 終端機 | xterm.js 5（`@xterm/xterm`）+ node-pty（`@lydell/node-pty`） |
| 框架 | Electron 45 |
| AI | `@anthropic-ai/claude-agent-sdk`（內嵌 `@anthropic-ai/claude-code` CLI）+ `@openai/codex-sdk` |
| 建置 | Vite 7 + electron-builder 26 |
| 儲存 | JSON 檔（`settings.json`、`windows.json`、`profiles/`、`snippets.json` 等，位置見「設定」） |
| 遠端 | ws（WebSocket，`wss://` + `selfsigned` 自簽憑證）+ qrcode |
| Git | simple-git |
| Markdown 預覽 | marked + mermaid |
| 語法標示 | highlight.js |
| 語音輸入 | `@kutalia/whisper-node-addon`（whisper.cpp） |
| 多語系 | i18next + react-i18next |
| 測試 | Vitest + Playwright |

---

## 發行

### 版本格式

遵循語意化版號：`vMAJOR.MINOR.PATCH`（例如 `v0.7.0`）

預覽版使用 `-pre.N` 後綴（例如 `v0.7.0-pre.1`），GitHub Release 標記為 Pre-release。`-pre.N` 最多到 `pre.9`（兩位數在 GitHub Release 等字串排序列表中會錯位），需要更多預覽版時改升版號線。各版更版重點見 [release-note.md](release-note.md)，完整變更見 [CHANGELOG.md](CHANGELOG.md)。

### 預覽版（`pre-release.yml`）

只能以 `workflow_dispatch` 手動觸發（push tag 不會觸發）。版號必須顯式指定、不帶 `v`：

```bash
gh workflow run pre-release.yml -R gowerlin/better-agent-terminal -f version=X.Y.Z-pre.N
```

> 版號留空會走自動遞增，而 repo 內混有上游的 `v2.x` / `v4.x` tag，會遞增出與本 fork 主線（`v0.x`）脫節的版號。請以 `v0.x` 主線最新 tag 判定下一版。`gh` 請一律帶 `-R gowerlin/better-agent-terminal`。

### 正式版（`release.yml`）

推送 `vX.Y.Z` tag 觸發三平台建置與發行：

```bash
git tag v0.7.0
git push origin v0.7.0
```

兩條線都會同時發佈對應的 `server-bundle-v<版號>` release。

---

## 設定

BAT 的所有資料都在同一個目錄（打包版與 `npm run dev` 相同）：

| 平台 | 資料目錄 |
|------|------|
| Windows | `%APPDATA%\BetterAgentTerminal\` |
| macOS | `~/Library/Application Support/BetterAgentTerminal/` |
| Linux | `~/.config/BetterAgentTerminal/` |

其中包含 `settings.json`、`windows.json`（視窗與工作區）、`profiles/`、`server-cert.json` / `server-token.json`（遠端存取）、`whisper-models/`、`snippets.json`，以及 `Logs/`（除錯日誌）、`Crashes/`（crash dump）。

**多實例**：以 `--runtime=<N>` 或環境變數 `BAT_RUNTIME=<N>` 啟動，可另開一個資料獨立的實例（各自的單一實例鎖），所有資料（含 `snippets.json`、`Logs/`、`Crashes/`）都在 `BetterAgentTerminal-runtime-<N>/`（與上表同一個上層目錄，例如 Windows 的 `%APPDATA%\BetterAgentTerminal-runtime-<N>\`）。

#### 從舊版升級（v0.6.0-pre.3 以前）

舊版把一部分資料放在小寫的 `better-agent-terminal/`（與上表同一個上層目錄）：`Logs/`、`Crashes/`、`snippets.json`、`message-archives/` 與 `Local State`（Chromium 狀態檔；Windows 上用來解開遠端存取權杖的加密金鑰存在這裡）；`--runtime=<N>` 實例則整個在 `better-agent-terminal-runtime-<N>/`。新版第一次啟動時會自動整理，只執行一次（完成後在資料目錄寫入 `.userdata-migration.json`）：

| 項目 | 處理方式 |
|------|------|
| `Local State` | 資料目錄還沒有時才**複製**過來，遠端存取權杖不變、遠端 client 不需重新配對（macOS / Linux 的加密金鑰在系統 Keychain / libsecret，升級後權杖不變尚待實機確認）。若複製失敗，權杖會重新產生，遠端 client 需要重新配對（日誌中有 `[userdata-migration]` 紀錄） |
| `snippets.json` | 資料目錄沒有時**複製**；兩邊都有時合併（以資料目錄為主，舊檔中不重複的項目附加在後，合併前先備份成 `snippets.json.pre-merge-<時間>.bak`） |
| `message-archives/*.jsonl` | 資料目錄沒有同名檔時**移動**過來（這是對話訊息的快取） |
| `Logs/`、`Crashes/` | **不搬**。新日誌寫到資料目錄的 `Logs/`；舊日誌留在 `better-agent-terminal/Logs/` |
| `better-agent-terminal-runtime-<N>/` | 整個目錄**改名**為 `BetterAgentTerminal-runtime-<N>/`。若該實例的 terminal server 仍在執行或改名失敗，這次先沿用舊目錄，下次啟動再試。runtime 實例的 snippets 各自一份，不會從預設實例複製 |

舊的 `better-agent-terminal/` **保留不刪除、也不會自動清理**（舊日誌在那裡），確認不再需要降版後可自行刪除。

**降版回舊版**：

- 預設實例：舊版照舊讀寫 `better-agent-terminal/` 與 `BetterAgentTerminal/`，設定與遠端存取權杖都可沿用。但新版新增或修改的 snippets 舊版看不到；在舊版期間修改的 snippets，再次升級時**不會**重新搬移（只執行一次）
- runtime 實例：目錄已改名，舊版會建立一個全新的空目錄；資料仍在 `BetterAgentTerminal-runtime-<N>/`，可手動改名回 `better-agent-terminal-runtime-<N>/`

⚠️ **不要同時執行新舊兩個版本**：兩者的單一實例鎖在不同目錄、無法互斥，會同時寫入同一份 `settings.json`。

### 除錯日誌

除錯日誌**預設開啟**，不需要環境變數。日誌寫在資料目錄下的 `Logs/debug-<YYYYMMDD-HHMMSS>.log`，每次啟動一個檔案；14 天內的全部保留，另外至少保留最近 10 次正常啟動的日誌，總量超過 100 MiB 或 200 個檔時才從最舊的刪（重複開 BAT 或安裝程式請 BAT 結束時產生的小日誌另外標記，不佔這 10 個名額）。可在 BAT 的 **設定 > 進階 > 除錯日誌** 關閉、調整等級（預設 `debug`），或按「開啟日誌資料夾」直接開啟目錄；回報 bug 時請附上最新的日誌檔。

不方便提供完整日誌時，可以照 [用你自己的 AI 檢查 BAT 日誌](docs/log-self-check.md) 的步驟，用自己的 AI 分析日誌，只把分析報告貼到 GitHub issue（範本「日誌分析回報 / Log analysis report」）。

`BAT_DEBUG=1` 與磁碟日誌無關，它只開啟僅供除錯的 UI（debug 用 Agent preset、worktree 選項等）。

### 語音輸入 — 跨平台麥克風權限

#### macOS
- 首次使用語音輸入時會彈出系統權限對話框
- 拒絕後可至「系統設定 > 隱私與安全性 > 麥克風」重新授權
- 要求 macOS 13 (Ventura) 以上（Electron 44 起的最低需求）與 Apple Silicon
- App 的 Info.plist 已包含 `NSMicrophoneUsageDescription`，打包後可正常觸發系統權限提示

#### Windows
- 首次使用時 Chromium 觸發權限對話框
- 若系統層全域麥克風存取關閉，請至「設定 > 隱私 > 麥克風」開啟
- Windows 10/11 原生支援

#### Linux
- 依 PulseAudio / PipeWire 設定
- 首次使用時通常無需額外操作
- 若無法存取，請確認 `pactl` / `pipewire` 服務運作正常
- ⚠️ 已知限制：語音辨識模組需要 glibc 2.38 以上（Ubuntu 24.04 起）。**Ubuntu 22.04 等較舊的發行版無法使用語音輸入**，BAT 其他功能不受影響（BUG-203）。
- 語音辨識另需系統提供 `libgomp1` 與 `libvulkan1`（一般桌面版預設已安裝；精簡安裝的系統請先 `sudo apt install libgomp1 libvulkan1`）
- BAT 啟動幾秒後會自動檢查語音辨識模組能不能載入；無法使用時麥克風按鈕會停用，滑過顯示原因與建議的安裝指令（Settings › 語音輸入可看可用性並「重新檢查」）

---

## 授權

MIT License — 詳見 [LICENSE](LICENSE)。

---

## 致謝

本專案 fork 自以下優秀的開源專案：

- **原始專案** — [tony1223/better-agent-terminal](https://github.com/tony1223/better-agent-terminal) by **TonyQ** ([@tony1223](https://github.com/tony1223))
- **中間 fork** — [scandnavik/better-agent-terminal](https://github.com/scandnavik/better-agent-terminal)

### 原始貢獻者

- **lmanchu** ([@lmanchu](https://github.com/lmanchu)) — macOS/Linux 支援、工作區角色
- **bluewings1211** ([@bluewings1211](https://github.com/bluewings1211)) — Shift+Enter 換行、保留工作區狀態、可調整面板
- **Henry Hu** ([@ninedter](https://github.com/ninedter)) — Key API 發現與架構回饋
- **craze429** ([@craze429](https://github.com/craze429)) — Windows/Linux 憑證讀取、權限修正、Git 解析修正
- **Owen** ([@Owen0857](https://github.com/Owen0857)) — Windows 殭屍程序修正、終端機重設大小黑屏修正
- **MikeThai** ([@mikethai](https://github.com/mikethai)) — macOS .dmg spawn ENOENT 修正
- **Luke Chang** ([@lukeme117](https://github.com/lukeme117)) — Snippet 側邊欄與 UI 改進

---

<div align="center">

Built with Claude Code

</div>
