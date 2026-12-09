# 用你自己的 AI 檢查 BAT 日誌，再把分析結果回報給我們

> 適用：Better Agent Terminal（BAT）`0.8.x` 起，Windows / macOS / Linux。
> 用途：BAT 遇到當機、卡頓、CPU 或記憶體偏高、分頁異常時，你不必把完整日誌交給我們。
> 請用你自己的 AI（Claude、ChatGPT、Gemini、Copilot，或能讀本機檔案的 Claude Code、Codex）分析日誌，
> 檢查過報告內容後，只把**分析報告**貼到 GitHub issue。

---

## 一、整個流程（約 10～20 分鐘）

1. 找到日誌（第二節）。
2. 決定要分析的時間範圍：問題發生前後，或「上次更新 BAT 之後」。
3. （選用）記下 CPU / 記憶體數字（第三節）。
4. 把第四節的 prompt 和日誌一起交給你的 AI。
5. **自己看過一次 AI 的報告**，確定沒有你不想公開的內容（第五節）。
6. 到 <https://github.com/gowerlin/better-agent-terminal/issues/new/choose> 選「日誌分析回報 / Log analysis report」，貼上報告。

> ⚠️ 把日誌交給 AI，等於把日誌內容交給該 AI 服務。在意的話，請用公司核准的 AI 服務或本機模型，
> 或先刪掉不想送出的部分。BAT 刻意不把權杖、密碼、AI 對話內容與終端畫面內容寫進日誌，
> 但日誌裡仍可能出現：資料夾路徑（含你的使用者名稱）、工作區名稱、分頁標題、主機名稱、遠端連線的位址。
> `bat-scripts.log` 另外會記下輔助腳本的完整命令列，例如派工指令與通知文字。

---

## 二、日誌在哪裡

| 系統 | 日誌資料夾 |
|---|---|
| Windows | `%APPDATA%\BetterAgentTerminal\Logs\` |
| macOS | `~/Library/Application Support/BetterAgentTerminal/Logs/` |
| Linux | `~/.config/BetterAgentTerminal/Logs/` |

最快的方式：BAT 的 **設定 → 進階 → 📋 除錯日誌**，按「📂 開啟日誌資料夾」。

資料夾裡的檔案：

| 檔案 | 內容 | 要不要給 AI |
|---|---|---|
| `debug-<日期>-<時間>.log` | BAT 每次啟動一個檔，主要的診斷日誌。檔名的日期時間是你電腦的本機時間 | **要**：挑問題發生那幾次啟動的檔 |
| `debug-<日期>-<時間>.second-instance.log`、`debug-<日期>-<時間>.installer-quit.log` | 第二個 BAT 程序、安裝程式請 BAT 結束時留下的短日誌 | 跟升級或重開有關時才給 |
| `bat-scripts.log`（與輪替後的 `bat-scripts-<日期>-<時間>.log`） | 塔台派工、通知等輔助腳本的紀錄 | 問題跟派工、Worker、通知有關時才給 |
| `Crashes` 資料夾（在 `Logs` 旁邊，同一層） | 當機傾印檔（二進位） | **不要**交給 AI；只要在報告寫「有 / 沒有新的檔、幾個、日期」 |

- 磁碟日誌預設開啟。設定 → 進階 → 📋 除錯日誌 可以關閉或調整「日誌等級」（預設 `debug`，記得最完整）。
- BAT 保留 14 天內的全部日誌，另外至少留最近 10 次啟動的檔；總量超過 100 MiB 或 200 個檔時才從最舊的刪。
- 用 `--runtime=<N>` 開的 BAT，資料夾是 `BetterAgentTerminal-runtime-<N>`（與 `BetterAgentTerminal` 同一層）。
- 檔案很大時：只給問題發生前後各 10～30 分鐘的內容，或請能讀檔的 AI 先用搜尋找相關行。

---

## 三、（選用）記下 CPU 與記憶體

問題跟效能有關時，在 BAT **閒置**（視窗開著、沒有輸出）和**問題發生時**各記一次：

- **macOS**：活動監視器 → 搜尋 `BetterAgentTerminal`，記下每個程序的 %CPU 與記憶體：主程式 `BetterAgentTerminal`，以及名稱以 `BetterAgentTerminal Helper` 開頭的程序（括號裡標示類型，例如 `BetterAgentTerminal Helper (GPU)`、`BetterAgentTerminal Helper (Renderer)`）。
- **Windows**：工作管理員 → 詳細資料，記下所有 `BetterAgentTerminal.exe` 的 CPU 與記憶體（工作集）。
- **Linux**：在終端機執行 `ps -eo pid,pcpu,rss,comm | grep -i betteragent`（`rss` 的單位是 KB）。

另外記下：BAT 版本（選單 **Help → About** 的 `Version:`，或安裝檔的版號）、作業系統版本、電腦型號 / CPU / GPU、記憶體大小、開了幾個視窗與分頁。

---

## 四、給 AI 的 prompt

整段複製，後面附上日誌檔（上傳檔案，或貼上內容；能讀本機檔案的 AI 就給它資料夾路徑）。

````text
你是協助分析桌面應用程式日誌的工程師。這些日誌來自 Better Agent Terminal（BAT），
一個以 Electron 開發、內含多個終端分頁與 AI agent（Claude Code、Codex 等）的桌面程式。
請找出可能的問題，寫一份可以公開貼到 GitHub issue 的分析報告。

## 我遇到的狀況
（用一兩句話描述：發生了什麼、什麼時候、多常發生、做了什麼操作之後。沒有特定問題就寫「例行檢查」。）

## 我的環境
- BAT 版本：
- 作業系統與版本：
- 電腦型號 / CPU / GPU / 記憶體：
- （選用）CPU / 記憶體數字：

## 日誌格式說明
- `debug-<日期>-<時間>.log`：每次啟動一個檔，檔名是本機時間。每行格式是 `[<UTC 時間>] [<等級>] <訊息>`
  （行內時間是 UTC，等級有 ERROR / WARN / INFO / LOG / DEBUG），訊息前面常有方括號標籤，例如：
  `[startup]` 啟動流程、`[CRASH]` 程序崩潰或未處理的例外、`[console.error]` 啟動早期的錯誤、
  `[gpu]` 顯示卡與繪圖狀態、`[heartbeat]` 終端伺服器（Terminal Server）存活檢查、
  `[PtyManager]` / `[terminal-server]` 終端伺服器與分頁的建立、連線、重建、
  `[interrupted-agents]` 被中斷的 agent 分頁、
  `[upgrade-interruption]` / `[installer-quit]` / `[shutdown-interruption]` / `[session-end]` 升級與關機、
  `[pty-env]` 終端環境變數、`[helper-cap]` / `[helper-query]` 輔助腳本權限與查詢、
  `[notify-hold]` 通知保留、`[tower-new-conv]` 塔台換新對話、`[bat-scripts-log]` 輔助腳本日誌輪替、
  `[userdata-migration]` 資料夾搬移、`[sandbox]` Linux 沙箱、`[font-check]` Linux 字型檢查。
- `[CRASH]` 的種類：`uncaughtException`、`unhandledRejection`、`early …`（啟動早期）、
  `render-process-gone`（畫面程序結束）、`child-process-gone type=<種類>`（子程序結束，`type=GPU` 是 GPU 程序）。
- `[gpu] feature status: …` 的格式是 `<功能>=<狀態>`，以空白分隔。判讀：
  `gpu_compositing`、`rasterization`、`2d_canvas` 為 `enabled` 代表硬體繪圖；
  `disabled_software` / `unavailable_software` 代表退回 CPU 軟體繪圖（CPU 使用率會明顯偏高）；
  `disabled_off` / `unavailable_off` 代表該功能關閉。
  `[gpu] feature status changed: <功能>: <前> → <後> | …` 是狀態改變。
  `[gpu] feature status (no gpu-info-update yet): …` 可能是程式剛啟動時的暫時值，單獨這一行不能判定退回軟體繪圖。
  `[gpu] crash #N this session` 代表 GPU 程序崩潰，後面跟著 `feature status at crash:` 與 `changes since last logged:`；
  Chromium 在 GPU 反覆崩潰後會整個退回軟體繪圖。
- 每次啟動有一行 `[gpu] skia graphite: …`：macOS 預設是 `disabled (darwin default, --disable-skia-graphite; …)`；
  設了 `BAT_SKIA_GRAPHITE=1` 是 `not disabled (BAT_SKIA_GRAPHITE=1)`；其他平台是 `not disabled (platform=…)`。
- `[heartbeat] late pong` 只是終端伺服器回應較慢，單獨出現不算問題。
  `[heartbeat] … — server dead`、`[PtyManager] Terminal Server died — attempting recovery`、
  `[PtyManager] Terminal Server recovery complete` 才代表終端伺服器被判定死亡並重建（分頁會重開）；
  `… during shutdown — skip re-fork` 是正常結束時的紀錄。
- `*.second-instance.log` / `*.installer-quit.log` 是第二個 BAT 程序或安裝程式留下的短日誌，內容很少是正常的。

## 請你做的事
1. 列出這些日誌涵蓋的時間範圍與啟動次數（一個 `debug-*.log` 是一次啟動）；日誌裡看得到 BAT 版本或平台就列出，看不到就以「我的環境」為準。
2. 找出所有錯誤（ERROR）、警告（WARN）、`[CRASH]`、崩潰、重啟、逾時、重試、回退（fallback）的紀錄，
   依「同一種訊息」歸類，每一類寫：模組標籤、次數、第一次與最後一次時間、代表性的一行（照下面的隱私規則改寫後）。
3. 每一類給一個判斷，並寫出理由：
   - 「看起來正常」：例如啟動時一次性的提示、明確寫著會重試且之後成功。
   - 「可能有問題」：重複出現、跟我描述的狀況時間吻合、或之後沒有恢復。
   - 「無法判斷」：資訊不足，寫出還需要什麼資訊。
4. 特別檢查：
   - GPU：是否退回軟體繪圖（`disabled_software`）、GPU 程序是否崩潰、崩潰前後的狀態變化。
   - 程序崩潰與未處理的例外（`[CRASH]`、`uncaughtException`、`unhandledRejection`、`render-process-gone`、`child-process-gone`）。
   - 終端伺服器是否被判定死亡並重建、分頁是否被中斷（`[interrupted-agents]`）。
   - 升級或關機後是否有分頁沒接回。
   - 同一則錯誤在短時間內大量重複（可能拖慢程式或塞滿日誌）。
   - 跟我描述的狀況時間點相近的所有紀錄（注意行內時間是 UTC）。
5. 依影響大小排序，列出最值得 BAT 開發者看的 1～5 個問題，以及你建議我再補充的資訊或可以做的實驗。

## 隱私規則（一定要遵守）
- 不要照抄整段日誌。每個問題最多引用 3 行，而且要先改寫：
  - 使用者名稱、家目錄 → `<使用者資料夾>`（例：`C:\Users\<使用者資料夾>\…`、`/Users/<使用者資料夾>/…`）
  - 專案資料夾、工作區名稱、分頁標題、檔名中的專案或公司名稱 → `<專案>`、`<工作區>`、`<分頁>`
  - 主機名稱、IP、網域、遠端連線位址、容器名稱 → `<主機>`、`<IP>`、`<容器>`
  - 任何看起來像權杖、金鑰、密碼、cookie 的字串（例如 `batcap.`、`sk-`、`ghp_`、`github_pat_`、長串亂碼）→ `<已移除>`
  - 環境變數只寫名稱，不寫值
- 不要寫出終端內容、指令內容、AI 對話內容、通知文字或檔案內容（日誌裡若出現，只描述「有一段某類內容」）。
- 拿不準要不要移除時，就移除。

## 報告格式（請用 Markdown，照這個結構）
### BAT 日誌分析回報
- **BAT 版本 / 平台**：
- **日誌範圍**：（日期時間範圍、幾次啟動、分析了哪些檔）
- **我遇到的狀況**：
- **CPU / 記憶體**（有的話）：
- **當機傾印檔**：（Crashes 資料夾有沒有新檔、幾個、日期）

#### 重點發現（依影響排序）
1. **<一句話標題>** — 判斷：可能有問題 / 無法判斷
   - 模組標籤：`[…]`；次數：N；時間：第一次 … 最後一次 …
   - 代表性紀錄（已改寫）：
     ```
     …
     ```
   - 理由：
   - 可能的原因（推測，請標明是推測）：

#### 看起來正常的紀錄
（表格：模組標籤 / 次數 / 為什麼判斷正常）

#### 建議補充的資訊或實驗

#### 分析限制
（例如日誌不完整、時間範圍太短、AI 無法確認的地方）

報告最後一行寫：「本報告由使用者的 AI 依 BAT 日誌自行分析產生，引用內容已去識別化。」
````

---

## 五、送出前請自己檢查

- [ ] 報告裡沒有你的使用者名稱、公司或客戶名稱、專案名稱、主機名稱、IP。
- [ ] 沒有任何像權杖、金鑰、密碼的字串。
- [ ] 沒有終端內容、指令內容、通知文字或 AI 對話內容。
- [ ] 引用的日誌行都已改寫，每個問題不超過 3 行。
- [ ] 「可能的原因」有標明是 AI 的推測。

不確定的地方直接刪掉即可；我們需要更多資訊時，會在 issue 裡再問你特定的幾行或特定的實驗。

---

## 六、範例：macOS CPU 偏高

> 以下是報告中「重點發現」的寫法示範，內容是假設的，不是真實的回報。

1. **GPU 合成退回軟體繪圖，GPU 程序持續高 CPU** — 判斷：可能有問題
   - 模組標籤：`[gpu]`；每次啟動都出現；時間：2026-12-08 09:12 起
   - 代表性紀錄（已改寫）：
     ```
     [gpu] skia graphite: disabled (darwin default, --disable-skia-graphite; BAT_SKIA_GRAPHITE=1 keeps it on)
     [gpu] feature status: 2d_canvas=disabled_software … gpu_compositing=disabled_software … rasterization=disabled_software …
     ```
   - 理由：`gpu_compositing` 為 `disabled_software`，畫面改由 CPU 合成；與活動監視器中 `BetterAgentTerminal Helper (GPU)` 閒置 76～100% 吻合。
   - 可能的原因（推測）：macOS 預設停用 Skia Graphite 的參數，在目前的 Electron 版本讓整個 GPU 加速停用。
   - 建議實驗：結束 BAT 後在終端機執行
     `BAT_SKIA_GRAPHITE=1 /Applications/BetterAgentTerminal.app/Contents/MacOS/BetterAgentTerminal`，
     確認日誌出現 `skia graphite: not disabled (BAT_SKIA_GRAPHITE=1)`，再比較 CPU。
