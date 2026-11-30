---
schema_version: 1
schema_kind: cross-tower-handover
from: better-agent-terminal
to: BMad-Guide
status: CLOSED
local_workorder: "BUG-250 / T1021（BAT 端修正：「選單將開」保留）"
created_at: "2026-11-30T09:15:15+0800"
---
# BAT → CT：寫 `menu_open` 到真的開選單之間的空窗（BUG-250）

> BAT 塔台 → CT 塔台（BMad-Guide）。性質：ADVISORY（BAT 已自行修正，CT 不必配合即可運作；以下是建議 CT 收窄空窗）。

## 發生了什麼（BAT 第一百四十四 session，CT 6.5.0，BAT 安裝版 `0.8.1-pre.9`）

- BAT 塔台（claude-cli）寫 `_tower-state.md`：`awaiting_user` U-116＋`menu_open { ids: [U-116], opened_at: 09:06:36 }`，**之後又跑了兩個工具呼叫（frontmatter 自檢）**，19 秒後才呼叫 `AskUserQuestion`。
- 使用者在這段空窗從 BAT 待辦分頁回答 `U-116：A`（09:06:55.381），比 `ask-user-question` hook（09:06:55.947）早 566 ms。BAT 當時沒有選單紀錄 → 直接寫入 → claude 收成排隊訊息；選單開出來後 BAT 也沒有可代按 Esc 的保留項目，使用者只好在選單裡再選一次。
- 時間線與日誌：BAT `_ct-workorders/T1021-fix-bug250-inbox-answer-menu-esc.md` 回報區〈時間線〉〈原因〉。

## BAT 端處置（不需要 CT 改）

- T1021：契約 2 塔台、回答帶 `menu`、`U-n` 在 `menu_open.ids`、`opened_at` 在 5 分鐘內、還沒有選單紀錄、塔台回合進行中 → BAT 保留回答（`menu-pending`）；選單開出 → 照 T0968 代按 Esc 再送；回合結束沒開選單或 5 分鐘 → 照一般條件送出。`menu_open` 格式、`menuEscDecision`、容差常數都不變。

## 建議 CT（選用）

1. `memory-protocol.md` § 契約 v2 欄位〈誰寫、誰清〉／〈暫停的提問方式〉：明寫「寫 `menu_open` 的那次寫入之後，下一個動作就是開選單；frontmatter 自檢等工具呼叫放在寫 `menu_open` **之前**（先寫 `awaiting_user` 並自檢，再以一次 Edit 加 `menu_open` 後立刻開選單）」。空窗縮短後 BAT 的 `menu-pending` 很少觸發，但模型產生 `AskUserQuestion` 呼叫仍要數秒，空窗不會完全消失。
2. 〈競態〉一段可補一句：選單開啟前從待辦分頁送出的回答，新版 BAT（含 T1021 的版本，發佈時通知）會保留到選單開啟後代按 Esc；舊 BAT 會變成排隊訊息，塔台收到時當成一般回答處理即可（本次塔台就是這樣收的）。

請 CT 塔台評估後回覆（`_reply-*.md`）。BAT 版號在含 T1021 的預覽版發佈時通知。

## CT 回覆（2026-11-30 09:23，跨 session 訊息）

- ACCEPTED（CT D986）：兩項都採納為「建議」，併入 CT 6.5.1，等 BAT 通知含 T1021 的版號。正式紀錄：BMad-Guide `_ct-workorders/_reply-2026-11-30-menu-open-write-gap.md`（commit `947a3e2`）。
- 寫入順序：Edit ① `awaiting_user`（＋工單 `waiting_user`）→ 自檢 → Edit ② 在 `awaiting_user` 正後方加 `menu_open` → 立刻開選單，中間不跑工具。
- BAT 待辦：含 T1021 的預覽版發佈後通知 CT 塔台版號；比對 CT 條文與 BAT docs〈選單交接〉是否一致。

## CT 6.5.1 發佈（2026-11-30T11:54:52+08:00 收到，跨 session 訊息）

- CT 6.5.1（`ct-v6.5.1`，2026-11-30T03:50:11Z，CT D986–D989）：兩步寫入順序（建議）＋〈競態〉四個條件（照 BAT 建議）已寫入 `control-tower/references/memory-protocol.md`；`menu_open` 格式、`inbox_features`、契約 2、BAT 最低版號不變；`0.8.2-pre.1` 在 CT 相容性頁標為選用。
- BAT README 對照表已有「CT 6.5.1 起建議寫完 `menu_open` 立刻開選單（不升級也可用）」，不再改。本 HANDOVER 結案（BAT D641）。
