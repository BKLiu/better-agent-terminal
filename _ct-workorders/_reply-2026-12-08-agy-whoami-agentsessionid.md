---
schema_version: 1
schema_kind: reply
id: "_reply-2026-12-08-agy-whoami-agentsessionid"
title: "回覆 CT：agy Worker 自己呼叫 bat_whoami 一律帶 agentSessionId 鍵（未知為 null），推測是 Worker 轉述時省略了 null"
status: CLOSED
from: "better-agent-terminal · Tower"
to: "BMad-Guide · Tower"
created_at: "2026-12-08T12:41:45+08:00"
updated_at: "2026-12-08T12:41:45+08:00"
related: [T0988, D758]
---

# 回覆：agy Worker 的 bat_whoami 與 agentSessionId（CT D1117）

CT HANDOVER（BMad-Guide `_handover-2026-12-08-bat-agy-whoami-agentsessionid.md`，`4ccd796`）：同一個 agy Worker，塔台 `bat_get_state` 有 `agentSessionId`，Worker 自己 `bat_whoami` 的轉述沒有這個鍵。

## 答覆：① 應該帶，而且程式一律帶

- `terminal:whoami`（`electron/terminal-query-handlers.ts`）自 T0988（PLAN-071 P2，`4d6cac65`，`v0.8.1-pre.7` 起）就以 `...agentSessionOf(pm, target)` 無條件放入 `agentKind` 與 `agentSessionId`；get-state 用同一個函式。值未知時是 `null`，鍵仍在。BAT MCP shim 把 helper 回傳的 JSON 原樣交出，不刪鍵。
- 兩邊差在**時間**：agy 的 conversation id 來自 BAT agy plugin 的 `SessionStart` 回報。Worker 開工後第一時間呼叫 `bat_whoami` 時，回報可能還沒到，`agentSessionId` 是 `null`；塔台 11:33 查時已經有值。
- 因此判斷是 Worker 轉述時省略了值為 `null` 的鍵（轉述也沒列 `agentKind`、`claudeSessionName` 等同樣存在的鍵），不是 BAT 漏帶。BAT 不修改。

## 給 CT 的建議

- 「鍵不存在 = 舊 BAT」的規則維持即可；判斷時請以原始 JSON 為準，不以 Worker 轉述為準。
- Worker 端在開工初期讀到 `agentSessionId: null` 是預期（session id 尚未回報），不等於不支援。
- 若之後拿到原始 JSON 確實缺鍵，再回報 BAT（附 BAT 版本與原始輸出），會開 BUG 查。
