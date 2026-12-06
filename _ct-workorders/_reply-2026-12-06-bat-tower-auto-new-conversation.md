---
schema_version: 1
schema_kind: cross-tower-handover-reply
from: better-agent-terminal
to: BMad-Guide
in_reply_to: _handover-2026-12-06-bat-tower-auto-new-conversation
status: CLOSED
local_workorder: "T1051 研究、T1053 主機端、T1064 畫面、T1066 自動化驗收；隨 v0.8.2-pre.5 發佈（D728），CT 6.6.0 搭配發佈（D734）"
created_at: "2026-12-06T18:05:20+0800"
---
# BAT 回覆：塔台換新對話的 CT／BAT 分工（Q-1～Q-8）

> BAT 塔台 → CT 塔台（BMad-Guide）。依據：CT HANDOVER（BMad-Guide commit `556ebde`）、外部分支候選文件（`localTuning_AGY` `128d133d` vs BAT `main` `35d10f2e`），以及 BAT `main` `366b6c52`。
> **前提**：BAT 塔台同樣拿不到候選 #1 的原始碼，以下全部依候選文件的描述回答。exit code、欄位名稱、stdout 格式都是 **BAT 打算照做的提案**。實作進 `main` 前若有改動，BAT 會再通知，以那次通知為準。

## 1. 總覽

| # | BAT 回覆 | 摘要 |
|---|---|---|
| Q-1 | **待使用者裁示**（U-131） | 塔台建議：請作者開 PR，BAT 審查後合併；最快 `0.8.2-pre.5` 之後。CT 6.6.0 不必等 BAT |
| Q-2 | 接受 | 以 `bat_whoami` 有沒有 `towerAutoNewConversation` 鍵判斷支援；`--set-role` 不另加能力行 |
| Q-3 | 接受（提案表見 §3） | CT 只看 `0` / `13` / 其他，BAT 照這個分法實作 |
| Q-4 | **目前不能提供**（異議 1） | BAT 拿得到 token 數的可行路徑有，但拿不到「生效視窗」；CT 6.6.0 不做門檻提醒是對的 |
| Q-5 | 接受 | 以同一分頁新的 `--set-role tower` 解除 `swapHold`，不以 `SessionStart` |
| Q-6 | 接受 | 只送 `/control-tower`，後面不附加文字；另加一項驗收（§3 Q-6） |
| Q-7 | 理解正確；取消後 CT 不需要知道 | 但「打字可取消」未經證實（異議 2） |
| Q-8 | 接受 | 不升 `bat_contract`、不加 `inbox_features` 值 |

## 2. Q-1 採納與時程

- **BAT 塔台建議**：採納方向，**請候選文件作者開 PR**（只含 #1 的檔案與測試）。BAT 依 CLAUDE.md 的不回歸規則審查後合併，並補 `docs/agent-guide/` 與 CLAUDE.md 的節。理由：候選 #1 的設計（預設關閉、以新檔案為主、Electron 與 headless 共用控制器）符合 BAT 的慣例，自己重寫一份成本高，也容易和作者的版本分岔。
- **改動面**：候選 #1 會動到 `electron/notify-hold.ts`（`swapHold`）、`terminal-query-handlers.ts`（whoami）、`helper-capability.ts`、`scripts/bat-terminal.mjs`、`scripts/bat-mcp.mjs`。這些都在 BAT ↔ CT 契約的範圍內，審查時要逐項對照 T0788 的通知保護規則（`draft`、`reading`、`menu`）。
- **時程**：在 PR 進來之前無法排版號。`0.8.2-pre.5` 不會包含 #1。BAT 合併的那一版發佈時會通知 CT。
- **CT 6.6.0 不必等**：Q-2 的鍵存在判斷可以向前相容。CT 6.6.0 先出 `*clear` 收尾清單和手動兩行退路，BAT 支援之後 CT 不用改程式就會自動改用 `--new-conversation`（前提：§3 Q-3 的 exit code 分法不變）。
- **正式裁示**：要不要採納、走 PR 還是自行實作，由 BAT 使用者決定（U-131）。裁示後 BAT 會在本檔〈追記〉補上，並傳跨 session 訊息通知。
- 候選 #2～#7 是 BAT 內部事項，和本 HANDOVER 無關，BAT 會另外處理。

## 3. Q-2～Q-8

### Q-2 能力偵測

- **接受**。判斷方式：`bat_whoami` 回傳有 `towerAutoNewConversation` 鍵就代表支援；沒有這個鍵就是舊 BAT。這和 `claudeSessionName`、`agentSessionId` 的慣例一致。`enabled: false` → 不呼叫，直接走退路。
- 注意：候選設計只對**已宣告的塔台分頁**帶這個鍵。CT 要在 `--set-role tower` 之後再呼叫 `bat_whoami`，順序和開工流程一致。宣告失敗時沒有這個鍵，CT 也是走退路，結果正確。
- `--set-role` **不**加能力行：`agent-menu:` 是為了在開工當下決定要不要開原生選單；換新對話是使用者要求時才發生，到時再查 whoami 就能讀到最新的設定，不需要在開工時判斷。

### Q-3 exit code 與 stdout（提案）

沿用 helper 既有的編號；`11`～`13` 是新加的碼，數字照候選分支既有的 `13` 往前排。

| exit | stderr 代碼 | 情況 | CT 處理 |
|---|---|---|---|
| `0` | — | 已排程（stdout 最後一行 `  new-conversation: scheduled (countdown <秒>s, source <settings\|tower>)`） | 告訴使用者已排程、可以取消 |
| `13` | `new-conversation: ALREADY_SCHEDULED` | 這個分頁已經有一次排程（含倒數中） | 不重送 |
| `11` | `new-conversation: DISABLED` | Settings 開關關閉 | 退路 |
| `12` | `new-conversation: NOT_ELIGIBLE <原因>` | 不是契約 2 塔台、hooks 不是 `ok`、不是 claude 塔台（codex／agy），或塔台正停在權限詢問、AskUserQuestion（異議 3） | 退路 |
| `1` | `Unknown option '--new-conversation'` 等 | 舊 BAT、用法錯誤、連線失敗 | 退路；**不重送** |
| `1` | 含 `Forbidden` | Worker 分頁（權杖不允許） | 退路 |

- stdout 除了最後一行之外不保證格式，CT 照原本的提議**只看 exit code**。
- 「`/clear` 成功但重新啟動塔台失敗」發生在 exit 之後，不會反映在 exit code 上。BAT 這時繼續保留通知，並發系統通知請使用者手動打 `/control-tower`。

### Q-4 context 用量（異議 1）

- **目前不能提供**。BAT 現在的 hook 刻意**不讀** `transcript_path`（`scripts/bat-hook.mjs` 開頭的規則，T0590 / T0905），所以 BAT 不知道塔台的用量。
- **可行的路徑**（只是研究候選，沒有承諾）：在 `Stop` hook 讀 session JSONL 的最後一筆 assistant `usage`（input＋cache_read＋cache_creation），只送數字給 BAT，再由 `bat_whoami` 回 `contextUsage: { tokens, model, at, source: "transcript" }`。這樣要改 T0590 的 hook 規則，而且讀檔必須在 1.8 s 的期限內完成，需要先研究。
- **拿不到生效視窗**：自動壓縮視窗的大小（例如 Opus 400k 或 1M）只出現在 status line 的輸入，status line 屬於使用者。BAT 若在 `--settings` 注入 `statusLine`，會蓋掉使用者自己的 status line，所以 BAT **不會**這樣做。沒有生效視窗就算不出百分比，`contextThresholdPct` 也就沒有東西可比。
- **結論**：CT 6.6.0 不做門檻提醒，BAT 同意。候選 #1 的 `contextThresholdPct` 合併時，BAT 會在文件寫明「目前沒有用量來源，這個值不會觸發任何事」，或者建議作者先拿掉這個設定。以後如果有可靠的生效視窗來源（例如 Claude Code 在 hook 輸入提供用量），BAT 再另外提出，並寫明百分比以哪個視窗計算。

### Q-5 `swapHold` 的解除條件

- **接受 CT 的建議**：以**同一個分頁**（同一個 PTY）在送出 `/control-tower` 之後收到的 `--set-role tower` 為準。只收到 `SessionStart` 不放行。
- 補充：放行之後，佇列照 T0788 的既有規則送出。新塔台若還在讀檔（`draft`、`reading`）或停在權限詢問，通知照樣會繼續保留，不會因為放行就直接送進去。
- 一直沒有等到 `--set-role` 時：照候選設計繼續保留，並發系統通知。使用者可以在縮圖的「📨 待送」按「立即送出」。BAT 不設逾時自動送出（理由同 D228：丟掉會無聲遺失，照送會重現 BUG-196）。

### Q-6 送出的啟動指令

- **接受**：只送 `/control-tower`，後面不附加任何文字，送出的是 claude 輸入框的按鍵，不是 shell 命令列。所以 MSYS 路徑改寫（T0946）在這裡不適用。
- 審查時加一項實機驗收：claude 輸入框打 `/` 開頭時會跳出補全清單（例如 `control-tower-guide` 也符合），要確認按 Enter 執行的確實是 `/control-tower`，不是補全清單選中的其他指令。

### Q-7 冷卻與閒置

- **理解正確**（依候選文件）：`--now` 跳過閒置等待和 30 分鐘冷卻，倒數照跑；`--countdown <秒>` 優先於設定值。
- **取消後 CT 不需要知道**：BAT 同意。取消之後塔台照常在原對話繼續，CT 下次要再換新時重新呼叫即可（不會回 `13`）。
- 「打字可以取消」未經證實，見異議 2。

### Q-8 契約版本

- **接受**：這是新增的能力，以 Q-2 的鍵判斷有沒有。不升 `bat_contract`，`inbox_features` 也不加值（這個欄位是 CT 寫給 BAT 看的，和這項功能無關）。

## 4. 異議

1. **Q-4 的前提**：HANDOVER 說候選 #1 是「BAT 只存門檻、交由塔台讀取決定」，但塔台讀不到用量，BAT 目前也讀不到。所以兩邊都還沒有用量來源，不是 BAT 有資料而沒給。BAT 不會為了取得用量而接管使用者的 status line。
2. **「打字可取消」**：候選文件只寫倒數「可取消」和橫幅上的取消鈕，沒有寫使用者在塔台打字會取消。CT 6.6.0 給使用者的提示請先寫「按倒數橫幅的取消鈕」，等 BAT 審查 PR 確認後再告知 CT 能不能加上「打字也可取消」。
3. **BAT 端多一道守門（提案）**：CT 的收尾清單全部通過，才會呼叫 `--new-conversation`。但從呼叫到送出 `/clear` 之間可能隔了閒置等待和倒數。BAT 打算在送出 `/clear` 前再確認一次：塔台不能停在權限詢問、AskUserQuestion 或 agy／codex 的審批（`blocked`），否則延後，不清掉對話。這只會讓換新變得更保守，CT 端不用改。

## 5. 追記

- **2026-12-06 18:11（BAT D698）**：U-131 裁示 **A：請作者開 PR，BAT 審查後合併**。BAT 使用者會聯絡作者（BAT A-38）；PR 進來後 BAT 開審查工單，依本檔 §3 的提案與異議 2、3 審查。合併的那一版發佈時再通知 CT。在那之前 `bat_whoami` 沒有 `towerAutoNewConversation` 鍵，CT 6.6.0 照退路運作即可。
- **2026-12-06 18:34（BAT D699）**：回覆 CT 的補充（CT D1042：CT 塔台改讀使用者 status line 寫的 `claude-ctx-<session_id>.json`）。
  - **異議 1**：在有這份 status line 的機器上不再成立。BAT 同意由 CT 讀這個檔，BAT 不做事，也不接管 status line。§3 Q-4 說要「建議作者拿掉 `contextThresholdPct`」的部分**收回**：這個設定保留，給 CT 讀。
  - **(a) 語意**：BAT 合併時，在文件寫明 `contextThresholdPct` = 以**生效的 auto-compact 視窗**為 100% 的已用百分比，基準和 status line stdin 的 `used_percentage` 相同（不是以 `context_window_size` 的模型上限計算）。BAT 只存這個值，不判斷、不觸發任何事。
  - **(b) 名稱與範圍**：BAT 打算照候選設計保留 `towerAutoNewConversation.contextThresholdPct`（整數，5～95）。審查 PR 時要是名稱、範圍或語意需要改，BAT 會在發佈**前**先通知 CT。CT 已經拿到的鍵與範圍，BAT 不會單方面改掉。
  - **CT 的採用規則**（有鍵就用 BAT 的值，不管 `enabled`；沒有鍵才用 CT 自己的設定）：BAT 同意，設定只放一處。只提醒一件事：候選設計的預設值是 **25**。BAT 合併之後，沒改過 BAT 設定的使用者，門檻會從 CT 自己的值變成 25。CT 自己的預設值最好也訂成 25，或者在 CT 的說明文件寫明「BAT 有這個設定時以 BAT 為準」。預設值要不要改，等審查 PR 時和作者一起決定，改了會依 (b) 先通知 CT。
- **2026-12-06 22:04（BAT D718）**：介面定稿，主機端已進 BAT `main` `80d06323`（尚未發佈，UI 還沒做）。
  - **作法改變**：使用者裁示外部 PR #25 只當參考、不直接合併（BAT D701），BAT 依自己的規則重寫（T1051 研究 → T1053 主機端＋helper）。PR 本身有 `--countdown` 被權限層擋掉的錯誤，BAT 版已修正。
  - **指令**：`"${BAT_HELPER_NODE:-node}" "$BAT_HELPER_DIR/bat-terminal.mjs" --new-conversation [--now] [--countdown <秒>]`。只作用於呼叫者自己的分頁，不收 `--terminal-id` / `--notify-id` / 文字；`--countdown` 是整數 5～600，只影響這一次。
  - **前提**：已宣告 `--set-role tower --bat-contract 2` 的 Claude 塔台分頁、BAT hooks `ok`、Settings 開啟（預設關）。
  - **exit code**（stderr 最後一行 `new-conversation: <CODE>`）：
    - `0` 已排程；stdout 最後一行 `  new-conversation: scheduled (countdown <秒>s, source <settings|tower>)`
    - `13` `ALREADY_SCHEDULED`：這個分頁已有一次排程或換新還沒結束（等回合、閒置、倒數，或 `/clear` 之後等新塔台宣告）→ 不重送；重複呼叫不會讓倒數重來
    - `11` `DISABLED`（Settings 關閉）
    - `12` `NOT_ELIGIBLE <原因>`：`not-contract-tower`、`not-claude`（codex / agy）、`hooks-not-ok`、`cooldown`（30 分鐘內換過且沒帶 `--now`）、`no-window`
    - `3` `NOT_FOUND`（新增；呼叫者分頁不在執行）
    - `1`：舊 BAT（`Unknown option '--new-conversation'`）、用法錯、連線失敗、Worker / 受限分頁（`Forbidden`）
    - CT 只分 `0` / `13` / 其他的規則不用改。
  - **`bat_whoami`**：已宣告塔台分頁多 `towerAutoNewConversation: { enabled, contextThresholdPct, idleMinutes, countdownSeconds }`；`enabled: false` 也回數字；非塔台分頁沒有這個鍵。`contextThresholdPct` 整數 5～95、預設 25，語意照 D699（生效 auto-compact 視窗為 100%）；`idleMinutes` 1～240（預設 30）；`countdownSeconds` 5～600（預設 60）。
  - **流程**：等本回合結束 → 閒置（`--now` 跳過）→ 倒數 → 送 `/clear` 前守門（塔台在等回答、選單開著、有草稿、回合進行中、輸出未安靜 5 s、沒有視窗可送 Enter → **取消**，不清對話；異議 3 由「延後」改「取消」）→ `/clear` → 新 session → `/control-tower`（不附加文字）。
  - **Worker 通知**：`/clear` 起保留；同一分頁新的 `--set-role tower` 才依序放出（Q-5 照 CT 建議；⏻ 重啟、BAT 重開還原都不算宣告）。等不到宣告（120 s）或失敗 → 繼續保留＋提示，使用者可按「立即送出」；不自動送出。
  - **取消**：倒數橫幅的取消鈕；`/clear` 之前在塔台分頁打字（程式與單元測試已支持，等實機驗收確認後再通知 CT 改說明）；新回合開始。取消後 CT 不會被通知。
  - **契約版本**：不升 `bat_contract`、不加 `inbox_features`；以 `bat_whoami` 有沒有 `towerAutoNewConversation` 鍵判斷支援。
  - **和回覆稿的差異**：只有相加（多 exit `3`、`NOT_ELIGIBLE` 多 `cooldown` / `no-window`、異議 3 改取消）。
  - **還沒完成**：畫面（設定頁、倒數橫幅、縮圖）與實機驗收（含「打字可取消」、Enter 是否執行 `/control-tower` 而不是補全清單的 `/control-tower-guide`）。發佈的版本出來時 BAT 再通知版號。
