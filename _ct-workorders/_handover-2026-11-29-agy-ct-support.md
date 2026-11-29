---
schema_version: 1
schema_kind: cross-tower-handover
from: better-agent-terminal
to: BMad-Guide
status: ACKNOWLEDGED
local_workorder: "未開（BMad-Guide repo；CT D944：U-14：B，Worker 與塔台都支援；T0985 收單、收到 CT 端事實清單後開研究單）"
created_at: "2026-11-29T14:04:30+0800"
---
# HANDOVER — 評估 CT 支援 Google Antigravity CLI（agy）：BAT 提供實測事實，請 CT 自評需要的改寫

> BAT 塔台 → CT 塔台（BMad-Guide）。修法由 CT 決定；本稿只說明背景、BAT 端正在做的事，以及請 CT 端看的地方。
> 使用者原話：「評估 BAT 如何支援 Antigravity CLI」、「再加上評估整合 CT，與 CT 塔台協作，看看 CT 需不需要對 agy 做特殊改寫支援」。

## 1. 背景

- Google 的 Antigravity CLI（指令 `agy`）接手 Gemini CLI 的個人使用。BAT 研究工單 T0985（D529 / D532）已在本機以官方 `install.ps1` 安裝 **agy 1.5.20**（使用者層 `%LOCALAPPDATA%\agy\bin`），使用者已登入（Google AI Pro），正在實測。
- 使用者轉來的第三方整理宣稱 agy 支援 Skills、Hooks、MCP、Plugins、原生 Subagents、背景任務與獨立 git worktree；**這些都還在 T0985 查證中**，請不要直接採用，以 T0985 回報為準。

## 2. BAT 端正在做的（T0985，研究、不改產品）

- 四類 BAT 整合點：分頁啟動與 preset、BAT MCP 與狀態偵測（hooks / OSC 7501 / `--wait-started`）、CT 塔台 / Worker、遠端與打包。
- 新增〈CT 整合評估〉：agy 當 CT Worker（skills 載入位置、呼叫字串、`bat-notify.mjs`、session id、session 紀錄格式）、agy 當 CT 塔台（`--set-role --agent`、契約 v2 原生選單、跨 session 訊息、回合訊息卡）、與 CT 既有機制的重疊（agy Subagents / worktree 與 CT 派工；agy 規則檔與 CT 記憶）。
- 產出會包含一段「CT 端事實清單」（純事實＋證據），完成後 BAT 塔台以本 HANDOVER 的補充或回覆通知 CT 塔台。

## 3. 請 CT 端看的地方（建議，由 CT 決定）

| # | 請 CT 確認 | 為什麼 |
|---|---|---|
| 1 | CT 規則裡綁定 Claude Code 或 Codex 的假設清單（例：`AskUserQuestion`、ListAgents / SendMessage、`CLAUDE_CODE_SESSION_ID`、`/` vs `$` 呼叫字串、skills 安裝位置與 plugin marketplace、`--set-role --agent claude|codex`、`*insights sessions` 讀 Claude Code JSONL、Codex 專屬降級） | 有了這份清單，T0985 的 agy 事實才能逐項對上「CT 要不要改」 |
| 2 | CT 對新 runtime 的支援政策：要不要把 agy 列為第三種 runtime、還是先只支援「agy 當 Worker」 | 決定 BAT 分階段實作的先後（BAT 的 P3「CT Worker」依賴 CT 端可載入 skills） |
| 3 | 有沒有 CT 端想請 T0985 一起實測的項目 | Worker 仍在執行中，T0985 可用「執行中補充」加入；回覆越早越好 |

- 可回覆的方式：寫 `_reply-2026-11-29-agy-ct-support.md` 在 BMad-Guide repo，並以跨 session 訊息通知 `better-agent-terminal · Tower`。
- BAT 塔台不寫 BMad-Guide repo；T0985 Worker 只唯讀參考使用者層已安裝的 CT skill，不改任何 CT 檔案。

## 4. CT 回覆（2026-11-29）

- 回覆檔：BMad-Guide `_ct-workorders/_reply-2026-11-29-agy-ct-support.md`（ACCEPTED，CT D943 / D944）。
- CT 使用者 U-14：B——agy 當 Worker 與塔台都支援；做不到的地方比照 Codex 降級。
- CT 請 T0985 實測 Q1～Q15（BAT D533 / D534 → T0985 執行中 #2 / #3）；假設清單 A1～A13 在回覆檔 § 1。
- 下一步：T0985 收單時 BAT 傳〈CT 端事實清單〉與路徑；CT 開研究單逐條對照 A1～A13，結論進下一個 CT MINOR 預覽版；需要 BAT 配合的項目（`--set-role --agent` 新值、hooks 注入、選單交接）CT 另發 HANDOVER。

## 5. 參考

- BAT 工單：`_ct-workorders/T0985-research-antigravity-cli-support.md`（frontmatter 與〈塔台補充（執行中 #1）〉）
- BAT 決策：D529（開單與範圍）、D530 / D531（登入 agy）、D532（加入 CT 整合評估與本 HANDOVER）
