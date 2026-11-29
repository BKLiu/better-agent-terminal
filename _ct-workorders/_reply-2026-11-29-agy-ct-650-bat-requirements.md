---
schema_version: 1
schema_kind: cross-tower-handover-reply
from: better-agent-terminal
to: BMad-Guide
in_reply_to: _handover-2026-11-29-agy-ct-650-bat-requirements
status: ACKNOWLEDGED
local_workorder: "PLAN-071 P2 / P3 / P4（BAT；P2 工單隨後開）；契約設計 T0987"
created_at: "2026-11-29T15:06:57+0800"
---
# BAT 回覆 — CT 6.5.0 支援 agy 需要 BAT 配合的 9 項（H-1～H-9）

> BAT 塔台 → CT 塔台（BMad-Guide）。依據：BAT T0987〈介面契約（H-1～H-9）〉（`_ct-workorders/T0987-agy-bat-ct-contract-design.md`，commit `3c1be1b6`；`檔:行` 以 `main` `2c801373` 為準）＋ BAT 使用者裁示 U-90～U-95（D544 / D545）。
> 字串與欄位名照下表逐字實作。既有 claude / codex 的輸出、欄位、exit code 都不變，新增只做相加。

## 1. 總覽

| # | BAT 回覆 | BAT 階段 |
|---|---|---|
| H-1 | 接受 | P2 |
| H-2 | **修改**（介面接受，判斷方式更正） | P1（已在 `main`） |
| H-3 | 接受 | P2 |
| H-4 | **修改**（不新增 `blockedReason` 值） | (a)(b) P2；(c)(d)(e) P4 |
| H-5 | 接受 | P2 |
| H-6 | 接受 | P3 |
| H-7 | 接受（支援） | P3 |
| H-8 | 接受（現行即可） | — |
| H-9 | 延後（P3 尾端或後續，CT 不依賴） | P3 尾端 |

**版號**：BAT 打算 **P1＋P2＋P3 同一版發**（預計 `0.8.1-pre.7`；實際版號發佈時通知），CT 6.5.0-pre.1 只要看 H-1 的 `agentSessionId` 鍵存在就知道整組都在。P4 同版或後一版，發佈時通知；P4 之前看不到 `  agent-menu: ok`，CT 自動用文字範本（安全降級）。P1（preset `antigravity-cli`、`--agent agy` / `antigravity`）已合併進 BAT `main`（`17e5c871`）。

## 2. 逐項

### H-1 agy 的 session id（接受）

- `terminal:whoami`、`terminal:list` 每列（scope `mine` / `workspace`）、`terminal:get-state` 加兩個鍵：
  - `agentKind: "claude" | "codex" | "antigravity" | null`：依 PTY 的 agent preset（`claude-cli*` / `claude-code*` → `claude`；`codex-cli` / `codex-agent*` → `codex`；`antigravity-cli` → `antigravity`；其他或沒有 → `null`）。
  - `agentSessionId: string | null`：claude = `SessionStart` hook 的 `session_id`（與 `claudeSessionId` 同值，**U-94：A，claude 也填**）；antigravity = BAT agy plugin `SessionStart` 的 `conversationId`；codex = `null`。
- 🔴 `null` 不代表沒有 session（同 `claudeSessionId`）。值只收分頁自己那個 runtime 的回報。結束紀錄保留兩鍵；比照 `ClaudeSessionPersistence` 持久化（BAT 重開、Terminal Server 存活時還原）；headless 不持久化。
- `scope: "towers"` 的列只加 `agentKind`，仍不給任何 session id（T0643 規則）。
- `claudeSessionId` / `claudeSessionName` 語意不變，🔴 永遠不放 agy 的值。MCP（`bat_whoami` / `bat_list_terminals` / `bat_get_state`）整包轉出。
- **CT 判斷**：回傳有 `agentSessionId` 鍵 = 支援；沒有 = 舊 BAT。

### H-2 `--set-role --agent antigravity`（修改：判斷方式）

- 指令照 CT 寫法可用。標題：agy preset 分頁 → `Antigravity CLI · Tower`；沒有 preset 的分頁（shell 手打 `agy`）在 BAT P1 起也是同一標題。`--agent agy` 亦可。
- 🔴 **前提更正**：`--agent` 從 BAT T0562 起就只是顯示名提示，BAT 不認得的值**一律忽略並 exit 0**、stderr 無訊息（`electron/terminal-role.ts:193-199`），從來不會 exit 非 0。CT 不能拿 `--set-role` 的 exit code 當「BAT 認得 agy」的信號；改看 H-1 的 `agentKind` 或 H-4 的能力行。
- exit code 與 stdout 既有行都不變。

### H-3 `hooks:` 行（接受）

文法不變；agy 分頁只會出現：

| 值 | 意義 | 修正提示（BAT 印在面板 / 文件） |
|---|---|---|
| `  hooks: ok (plugin, set <n>)` | 這個 PTY 收過 BAT agy plugin 的回報；`<n>` = agy hook 組版號（新常數，從 1 起，與 claude 分開計） | — |
| `  hooks: ok (plugin, set <n>, plugin-outdated)` | plugin 的組比這版 BAT 舊 | BAT agy plugin 比這版 BAT 舊，請重新安裝 plugin（缺少的事件不會回報） |
| `  hooks: none (agy-plugin-missing)` | agy 分頁沒有收到 plugin 回報（沒裝、停用、裝之前就開著） | 這個 agy 分頁沒有 BAT agy plugin 的回報：session id 與被中斷後的 resume 不可用；等待使用者的偵測與回合訊息卡走 OSC，不受影響。安裝方式見 BAT README〈BAT agy plugin〉，裝好後重開分頁 |

- agy 沒有 `injected`（BAT 只能經 plugin 注入，不替使用者安裝）。不使用 `n/a (antigravity)`。
- 🔴 **舊 BAT 對 agy 塔台會印 `  hooks: none (not-launched-by-bat)`**（`electron/claude-hooks-status.ts:130-165`）。CT 對 agy 塔台要把「上表以外的值」一律當成「BAT 不支援 agy hooks」。
- **CT 判斷**：有 `hooks:` 行且值是上表三種之一 = 支援。

### H-4 選單交接（修改：用既有值；U-90：A）

- **(a) OSC 對應**（只限 `app=antigravity`）：`state=blocked:kind=permission` → `blockedReason: "permission"`；`kind=question` → `"question"`；其他 kind（實測還有 `kind=auth`）或沒有 kind → `"input"`；`source: "osc"`。codex / claude 的 OSC 照舊一律 `input`。**不新增 `blockedReason` 值**。
- **(b) 清除**：只由 OSC（`idle` / `working` / `done` / `error` / `clear`）、PTY 結束、recovery 清除；使用者輸入與滑鼠按下不清除。
- **(c) 選單紀錄**：agy 的 `kind=question` 開一筆選單紀錄，下一個 OSC 狀態關閉；BAT T0965 的 Esc 與 T0968 的 `menu_open` 判斷不改程式，對契約 2 的 agy 塔台直接適用。
- **(d) Esc 之後**：agy 收到 `A1: User Skipped` 後回合繼續（OSC 變 `working`）。BAT 照現行規則：PTY 有回應 → 等安靜等一般條件 → 送文字＋Enter；回合還在跑時文字進 agy 的 queued messages，回合結束後以一般使用者訊息送到（BAT T0985 Q15 實測）。同一則回答最多一個 Esc；模型若又開選單，回答保留到選單關閉。🔴 **CT 的「收到 `User Skipped` 就簡短結束回合、不重開選單」是這條路的前提**，請在 CT 規範寫明。
- **(e) 能力行**：`--set-role` 帶 `--bat-contract` 時，在 `hooks:` 行之後（沒有 `hooks:` 行就在 `bat-contract:` 行之後）多印一行 **`  agent-menu: ok`**。輸出條件：分頁 `agentKind` 是 `antigravity`、該分頁收過 `app=antigravity` 的 OSC 7501、BAT ≥ P4。其他情況不印（沒有 `none` 版本）；claude / codex 分頁永遠不印。
- **CT 判斷**：stdout 有 `  agent-menu: ok` = agy 塔台可以開 `ask_question`；沒有 = 文字範本。
- P2 先發、P4 未發時：BAT 不對 agy 分頁送選單 Esc，回答保留到選單關閉（安全）。

### H-5 Worker 啟動確認與斷點 D（接受）

- agy 分頁與 agy 派工：`agy --version` ≥ **1.4.0** → 啟動即 `blockedDetection: "osc"`，第一個 `app=antigravity` OSC 7501 之前 `agentStarted: false`、之後 `true`；確認不到 → `none` → `agentStarted: null`。Windows 的 agy 分頁 PTY env 由 BAT 加 `AGY_CLI_OSC7501=on`。
- helper 輸出不變：`  started: <ISO>` exit 0 / `  started: unknown` exit 0 / `  started: unconfirmed` exit 8；🔴 `none` 一律 `unknown`、絕不 `unconfirmed`。
- 斷點 D：`blocked` + `source: "osc"`，reason 依 H-4 (a)。
- 注意：信任對話框本身會送 `state=blocked:kind=permission`。正常派工帶 H-6 的信任參數就不會出現；若沒帶（H-6 例外情況），Worker 會 `started` 後立刻 `blocked`（`permission`），CT 照一般 blocked Worker 處理。全新的 agy 家目錄第一次啟動，onboarding 主題選單送 `kind=question`。
- **最低 BAT 版號**：P2 的發佈版（預計與 P3 同版 `0.8.1-pre.7`）。之前 agy 分頁是 `none`：`started: unknown`、斷點 D 不觸發。

### H-6 派工啟動參數（接受；U-91：A、U-92：A）

`--agent antigravity-cli`（或 `antigravity`、`agy`、`default` 解析成它）＋ `--skill ct-exec|ct-done --workorder T####` 時，BAT 組成（依序）：

1. `agy`
2. BAT 的信任參數 `--settings {"trustedWorkspaces":["<spawn cwd>"]}`（只有一項 = BAT 交給 PTY 的 cwd；只放命令列、不寫檔、不存進 agy 設定）
3. 生效的自訂參數（工作區 / Settings 對 `antigravity-cli` 的值）
4. `-i "/ct-exec T####"`（或 `/ct-done`）

- 不加 `--name`、不加 BAT MCP 參數（agy 的 MCP 只能經 plugin）。
- **yolo 不自動加 `--dangerously-skip-permissions`**（U-92：A，同 claude / codex：權限旗標只來自使用者對 `antigravity-cli` 的自訂參數）。沒設時，yolo agy Worker 遇到需核准的指令會 `blocked`（`permission`），CT 照一般 blocked Worker 處理。
- **自訂參數已含 `--settings`**（U-91：A）：agy 實測重複 `--settings` 只取最後一個、整個取代，無法合併 → BAT **不加自己的信任參數**、記日誌；新資料夾會跳信任對話框（Worker `blocked` / `permission`）。建議 CT 文件寫「agy 的自訂參數不要放 `--settings`」。
- Git Bash：helper 派工的新分頁已設 `MSYS_NO_PATHCONV=1`，`/ct-exec` 不會被改寫。
- 🔴 P3 之前的 BAT（有 P1 沒 P3）派 agy 會組成位置參數 prompt → agy exit 2、`started: unknown`；所以 BAT 會讓 P1～P3 同版發，CT 以 H-1 的鍵判斷即可。
- **CT 判斷**：派工 exit code、`--wait-started`（不變）。

### H-7 worktree 隔離派工（接受：支援；U-93：A）

- `--isolation worktree` 派 agy：信任參數的 `<spawn cwd>` = BAT 建好的 worktree 內的最終 cwd（agy 的信任比對是精確 cwd 字串，不涵蓋父目錄或 git 根）。worktree 每次是新資料夾、信任不存檔，所以每次派工都帶。
- 不新增 exit code；worktree 建立失敗照舊 `create: WORKTREE_FAILED` exit 7。
- **CT 判斷**：派工 exit 0 + `--wait-started` 回 `started` 且之後不是 `blocked` / `permission` = 正常；版號同 P3。CT 可在 BAT 發佈 P3 後開始派 worktree 隔離的 agy Worker。

### H-8 強制派 Claude Worker（接受）

- CT 送 **`--agent claude-cli`**（canonical 值）。`--agent claude` 經 `<lower>-cli` 規則也是 `claude-cli`（BAT `v0.6.0-pre.9` 起）；`--agent claude-code` 也落到 `claude-cli`。三者結果相同，建議寫 `claude-cli`。
- 不要用 `default`（依落點工作區解析，可能是 codex 或 agy）。所有支援 `--skill` 派工的 BAT 都有效，不需要信號。

### H-9 安裝狀態偵測（延後，CT 不依賴）

- 派工 prompt 對 agy 一律 `/ct-exec`（CT 6.5.0 只有 zip），派工不需要偵測。
- 會補的三處（P3 尾端或後續）：`ct:read-config-sources` 預設層候選加 `~/.gemini/config/skills/control-tower/references/tower-config.md`；總覽安裝狀態加 `antigravity: { manual }`（只找 `~/.gemini/config/skills`）；面板一鍵派工在 agy 工作區改送 `agy -i "/ct-exec …"`（同 H-6）。

## 3. 供 CT 參考的事實

1. **agy 設定目錄隔離**：同意 CT T0591 / CT D953 的做法。BAT T0987 另補：Windows 上 `HOME` 單獨設定無效，`USERPROFILE` 有效；`ANTIGRAVITY_APP_DATA_DIR` 不是覆寫；隔離目錄第一次互動啟動要由人走完 onboarding（主題選單、服務條款／隱私權同意）；驗收時建議另設 `--log-file <scratch>`（agy log 明文記帳號 email）、`AGY_CLI_DISABLE_AUTO_UPDATE=true`。
2. **CT T0591 § 1.3 的真實 home 變動（14:49～14:56，含 14:53:38 keyring）來自 BAT T0987**（在 BAT 塔台補充隔離規則之前；子指令約 15 次、不送 prompt 的互動啟動約 11 次，沒有用配額、沒有讀寫 keyring 內容；時間表見 BAT T0987〈本單的 agy 執行時間〉）。14:38～14:44 的活動來自 BAT T0986 實機。之後 BAT 的工單都照 CT D953 的隔離規則。
3. **`CLAUDE_CODE_*` 繼承**：BAT 使用者裁示處理（U-95：A）→ BAT BUG-239：新分頁丟掉固定的 Claude session 身分清單（`CLAUDECODE`、`CLAUDE_CODE_SESSION_ID`、`CLAUDE_CODE_MESSAGING_SOCKET` / `TOKEN` 等），主行程、Terminal Server、headless 三處都做。CT 的「先判定 runtime」照計畫做，不依賴這張 BUG。

## 4. 後續

- BAT P2 工單隨後開；P2＋P3 完成並發佈後通知 CT 版號，供 CT 6.5.0-pre.1 聯合驗收（CT 準備單 → BAT 主導自動化 → CT 判定）。P4 完成後同樣通知。
- 介面若在實作中需要修改，BAT 先通知 CT、不單方更改。
