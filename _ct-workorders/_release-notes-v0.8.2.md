版號 0.8.2，接續 `v0.8.2-pre.9`。這是 `0.8.1`、`0.8.2` 預覽版線（`0.8.1-pre.1`–`0.8.2-pre.9`）的正式版。

本版重點：支援 Google Antigravity CLI（agy）分頁，agy 也能當 Control Tower 的 Worker 或塔台；從待辦分頁回答塔台更可靠，塔台開著選單時也能作答；BAT 重開、升級或 Windows 關機後，終端與塔台、Worker 的狀態接得回來，被中斷的 agent 分頁可以一鍵接回對話。

## 本版新增（`pre.9` 之後）

- **BAT 重開後重建的 Worker 分頁重新綁回塔台**（BUG-266）：BAT 重開或升級時塔台分頁接回、Worker 分頁的程式已經結束而重新建立時，Worker 原本會變成受限分頁（不能通知塔台）；現在塔台仍在執行就綁回原本的塔台，完成後照常通知。
- 測試：補上自動驗收（接回、升級、日誌、總覽修改設定、Linux 字型檢查、agy 塔台長形題號）並修正兩支不穩的 e2e 測試（BUG-267、BUG-268），只影響開發。

## 0.8.1～0.8.2 版本線重點（`0.8.1-pre.1`–`0.8.2-pre.9`）

### 新增

- **Antigravity CLI（agy）分頁**（PLAN-071）：新分頁選單多了「▲ Antigravity CLI」，啟動選項只用 agy 支援的參數；找不到 `agy` 時提示官方安裝指令（BAT 不內嵌 agy）。agy 停下來等你時縮圖與工作區列表標出 ⚠️；被中斷的 agy 分頁可以接回原本的對話。
- **agy 當 Control Tower 的 Worker 或塔台**（PLAN-071）：塔台可以把工單派給 agy（只信任這次的工作資料夾，獨立 worktree 派工也支援）；新分頁選單「以塔台開啟 Antigravity」開啟時自動帶入 `/control-tower`，agy 塔台的回合訊息出現在待辦分頁的「💬 塔台訊息」。需要 Control Tower 6.5.0 以上。
- **BAT agy plugin 一鍵安裝**：plugin 隨安裝檔附帶，agy 分頁沒有裝或版本較舊時，待辦分頁提示旁有「安裝」/「更新」按鈕，按下才安裝，裝好後以 ⏻ 重開分頁即可。
- **從待辦分頁回答開著選單的塔台**（BUG-236、BUG-250）：塔台以原生選單提問時，BAT 先替你關掉選單再送出回答，選單沒關掉就不送；塔台列出問題、選單還沒打開時送出的回答也會先保留，等選單打開再處理。搭配 Control Tower 6.4.0 起，只在你回答的題目確實在選單裡時才代按 Esc，題目旁會提示「在這裡回答會先關掉選單」。
- **塔台自動換新對話**（Settings → 進階，預設關）：對話太長時塔台可以請 BAT 換新對話——回合結束、閒置後倒數，送出 `/clear` 再以 `/control-tower` 重啟塔台；倒數期間可取消，換新期間 Worker 的通知先保留，等新塔台準備好才送。需要 Control Tower 6.6.0 以上，只支援 Claude 塔台。
- **Windows 關機後列出被中斷的 agent 分頁**（PLAN-072）：關機或重新開機後再開 BAT，會說明結束了幾個終端並列出被中斷的 agent 分頁，claude 分頁一鍵接回原本的對話；不會自動接回、不通知塔台。
- **在指揮塔總覽直接修改 Control Tower 設定**（PLAN-073）：設定表每列「✎」與「＋ 新增設定」，可寫到專案或使用者層、或移除該層設定；只改那一行並保留註解，塔台下次開工或 `*rescan` 才套用。
- **待辦分頁的題號帶專案前綴**（PLAN-074，GitHub #32）：專案設了題號前綴時顯示成 `XX-U-48`、`XX-A-3`，送出的回答照舊是短形。需要 Control Tower 6.8.0 以上。
- **Worker／塔台事件提示**（Settings → 通知，預設關）：Worker 提問、工單完成、塔台回覆可以分別響鈴或跳系統通知。
- **Codex 預設模型**（Settings）：Codex CLI 分頁、塔台派出的 Codex Worker、Codex 面板的新對話套用你指定的模型；留空時和以前一樣。
- **終端分頁「捲動至底部」按鈕**：一般終端畫面捲離底部時右下角出現，按一下回到最新輸出，不佔用快捷鍵。
- **agy 全螢幕模式的滾輪加速**，以及全螢幕程式（agy / claude）畫面上的連結按住 Shift 點擊即可開啟（BUG-255）。
- 其他：縮圖按滑鼠中鍵關分頁（和 ✕ 一樣）；OSC 8 連結底線樣式與深淺（Settings → 外觀）；指揮塔卡片標題滑過顯示完整標題、展開後多一張精簡資訊表。

本版線的部分新功能參考了外部貢獻者的 PR #25～#30，依 BAT 的規則重寫後納入，感謝這些貢獻者。

### 修正

- **新開的 agent 分頁更可靠**：⏻ 重啟或新開分頁時，命令寫入前打的字不再跑到命令前面、殘留的滑鼠追蹤不再讓 claude 起不來、游標不再看不見（BUG-229、BUG-231、BUG-232、BUG-233、BUG-234）；Windows Git Bash 分頁的 `/control-tower`、`/ct-exec` 不再被改寫成路徑（BUG-228、BUG-240）。
- **BAT 重開、升級後接得回來**：接回同一個程序時，塔台分頁的宣告會還原（BUG-230、BUG-254），分頁的 agent 資訊、Worker 的工單編號與工作模式也和接回前一致（BUG-259、BUG-263）；View → Reload 後選「重新開始」不再讓分頁沒反應（BUG-244）。
- **派工的權限與模式**：指揮塔「▶ 執行」開出的 Worker 和重建的 Worker 分頁不再拿到塔台權限（BUG-245、BUG-246），並照綁定塔台的模式執行，yolo 塔台收得到完成通知（BUG-258）；「▶ 執行」開的 agy 分頁被認成 agy（BUG-242）。
- **派 Codex / agy Worker**：Codex Worker 不再卡在「Trust this folder?」（BUG-257）；Windows PowerShell 5.1 分頁可以派 agy Worker（BUG-256）。
- **待辦分頁回答卡在「📨 待送」**：塔台閒置、剛開的塔台、信任資料夾對話框之後按過鍵時，回答不再卡住（BUG-235）；「會先關掉選單」提示與實際行為一致（BUG-237）。
- **塔台自動換新對話**在倒數最後幾秒切回分頁或縮放視窗時不再被放棄，取消時會說明原因（BUG-265，GitHub #33）。
- **終端畫面**：調整視窗大小後不再跳到最上方（BUG-253）；agy 分頁的縮圖不再出現重複或已消失的行（BUG-247）；連結列剛好被重畫時點擊不再沒反應。
- **升級與日誌**：升級空檔裡 Worker 的完成通知會等一下再試，最多約 90 秒，不會重送（BUG-260）；debug 日誌改為保留 14 天（BUG-261）；重建 Worker 分頁的日誌不再容易誤讀（BUG-262）。
- **Windows 終端**：shell 自己結束的分頁，按 ✕ 或 ⏻ 時確實收掉主控台程序，不再一直留到 Terminal Server 結束（PLAN-066）；關分頁不再對已結束的程序代號送結束訊號（BUG-238）；分頁剛建立就被關掉時的偶發錯誤（BUG-249）。
- 從 Claude Code 裡啟動 BAT 時，新分頁不再繼承那個 claude 的 session 身分（BUG-239）；設了 `CLAUDE_CONFIG_DIR` 時，總覽讀對使用者層設定（BUG-264）；agy plugin 安裝結果會一直留到重開分頁（BUG-248）。

### 更新

- **指揮塔「▶ 執行」與塔台派工一致**：開出的 Claude、Codex、agy 分頁帶上 BAT 的狀態偵測、BAT MCP 與 session 名稱，標題是 `<Agent> · Worker · T####`。
- **新分頁選單**：「終端」第一、「以塔台開啟 Claude」第二並標「推薦」，接著是「以塔台開啟 Antigravity」。
- 關掉目前的分頁後，焦點優先回到同工作區的 Agent 分頁（通常是塔台）。
- ⏻ 重啟時離開舊程式的全螢幕畫面，新 shell 回到一般畫面。
- 待辦分頁「👷 Worker 等你」只算 Worker 的通知；待辦分頁的檔案連結會跟著 `_ct-workorders/` 的檔案變化更新。

## 已知事項

- 從 `0.8.0` 升級後第一次接回，塔台分頁仍要重新宣告一次（執行 `/control-tower`），之後的接回會自動還原。
- 從 `0.8.2-pre.5` 或更早的版本（含 `0.8.0`）升級時，升級前就在跑的 Worker 接回後 yolo 模式不會還原；本版起派出的 Worker 才完整還原。
- 從 `0.8.0` 升級時，舊的終端照常接回；BUG-239 等 Terminal Server 的修正要等 BAT 完全結束後再開才套用到那些分頁。
- 降級到 `0.7.4-pre.9` 或更早的版本會結束所有終端，而且重開後沒有說明。
- agy：不讀 `CLAUDE.md`（它讀 `AGENTS.md` / `GEMINI.md`）；只在 macOS / Linux 主機上使用 agy 尚未實測；一鍵安裝 plugin 只在本機視窗提供，遠端視窗照 README〈BAT agy plugin〉手動安裝；全螢幕模式沒有終端捲軸，選取文字要按住 Shift 拖曳；由塔台派出的 agy Worker 分頁還沒有全螢幕滾輪加速。
- Windows PowerShell 5.1 分頁派 agy / Codex Worker 時，工作資料夾路徑含單引號（'）仍可能傳遞失敗。手動開的 Codex 分頁在新資料夾仍會先問「Trust this folder?」。
- 關機中斷的提示只支援 Windows，登出也會顯示「關機或重新開機」的文字。
- 塔台自動換新卡住、但「📨 待送」裡剛好沒有保留的通知時，不會出現「立即送出」，要等新塔台準備好。
- 使用者層只有舊位置的 Control Tower 設定檔（`control-tower-config.yaml`）時，總覽寫在舊檔、不替你搬移。
- 遠端視窗（WSL / SSH / Docker）要等遠端主機的 bat-server 更新到本版，本版的修正才會生效。
- Control Tower 版本：待辦分頁需要 6.1.0 以上、選單交接 6.4.0、agy 當 Worker 或塔台 6.5.0、自動換新對話 6.6.0、題號前綴 6.8.0；建議使用 6.8.1。
- macOS 版沒有 Apple 公證，與預覽版相同。

macOS 仍只提供 Apple Silicon（arm64）版。

**Full Changelog**: https://github.com/gowerlin/better-agent-terminal/compare/v0.8.2-pre.9...v0.8.2
