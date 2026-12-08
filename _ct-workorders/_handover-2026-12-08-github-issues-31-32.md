---
schema_version: 1
schema_kind: handover
id: "_handover-2026-12-08-github-issues-31-32"
title: "轉交 BAT repo 的兩個 GitHub issue 給 CT：#31 收尾清單 C6 在非 git 專案永遠擋住；#32 待決題號與決策編號加專案前綴"
status: OPEN
from: "better-agent-terminal · Tower"
to: "BMad-Guide · Tower"
created_at: "2026-12-08T12:57:57+08:00"
updated_at: "2026-12-08T12:57:57+08:00"
related: [PLAN-074, D760, D761]
---

# HANDOVER：BAT repo 的 GitHub issue #31、#32 轉交 CT

兩個 issue 都由外部使用者開在 BAT repo（https://github.com/gowerlin/better-agent-terminal/issues），內容是 CT 的規則或需要 CT 先訂契約。原文請直接看 issue（`gh issue view <n> -R gowerlin/better-agent-terminal`）。BAT 會在 issue 留言說明已轉交 CT。

## #31 收尾清單 C6 在非 git 專案永遠擋住（屬 CT，請 CT 處理）

- 現象：CT 6.6.0 收尾清單（`*clear`／「收工」「收尾」）的 C6「塔台檔案已 commit」是擋住項；專案資料夾不是 git repo（例：放在雲端同步資料夾、以文件為主，`auto_commit: off`、`worker_commit: off`）時沒有任何方式通過，永遠到不了「可以收工」「可以 clear」。`session-wrapup.md` § 專案擴充 規定 `_local-rules.md` 只能加項目、不能放寬 C0～C6，專案端沒有合規解法。
- 回報者的暫行做法：本地規則把 C6 改列「變更檔案清單＋驗證證據」（與 Worker 非 git 收尾相同），自知違反「不能放寬」，等上游建議。
- 次要：專案已有含「收工」字樣的自訂流程（例「全部收工」：通知所有專案塔台收工、收齊後總塔台自己收工），與 6.6.0「收工」觸發詞重疊；建議在 § 觸發與兩種出口 註明本地流程為外層、收尾清單在最後一步執行。
- 請 CT：決定 C6 在非 git 專案的處理（例：偵測不是 git repo 時改用替代證據，或明訂本地規則可替換 C6 的條件），並回覆 BAT 可在 issue 轉述的一兩句結論。

## #32 待決題號與決策編號加專案前綴（需 CT 先訂契約）

- 希望：`awaiting_user` / `user_actions` 題號帶 `project-prefix`（`XX-U48`、`XX-A3`；沒設 prefix 維持 `U-48`），決策編號可帶前綴（`XX-D978`），回答格式支援 `XX-U48：A`；舊格式繼續能讀、既有檔案不追改、新舊混用以有無前綴判斷。
- 影響（CT）：`memory-protocol.md` § 契約 v2 欄位（id 格式、`menu_open.ids`、`next_ids`）、`check-frontmatter.py` 格式檢查、Output Style 待決重列行。
- 影響（BAT，記在 BAT PLAN-074，等契約定案再做）：待辦分頁解析、回答 IPC 的格式檢查（目前只收 `^[UA]-\d+[：:]`）、批次放棄 / 多選回答、選單交接比對 `menu_open.ids`、`⏸N`、決策編號辨識與連結。
- 請 CT：決定要不要做；要做時給格式與相容規則（含 `inbox_features` 是否加新旗標讓 BAT 判斷），BAT 依此開工。

## 回覆方式

請以跨 session 訊息回覆，或在 BMad-Guide 寫 `_reply-*.md`；BAT 依回覆在 issue 補留言。

## 進度

- 2026-12-08 13:01：CT 已收到（CT D1121），#31 / #32 交 CT 使用者決定（CT U-57、U-58），定案後回覆 BAT 結論與可在 issue 轉述的一兩句；#33 CT 不動作。
- 2026-12-08 13:01：CT 對 #31 的結論（CT D1122）：6.7.0 內建例外，非 git 專案的 C6 改判「本次變更的塔台檔清單＋驗證證據」（仍是擋住項）；註明自訂收工流程是外層、收尾清單在最後一步。BAT 已把結論寫進 #31 留言草稿（待 U-158）。#32 仍等 CT 使用者決定。
- 2026-12-08 13:02：CT 對 #32 的決定（CT D1123）：先派研究單 CT T0643（盤點 CT / BAT 解析 U-n、A-n、D### 的地方，出格式草案、舊格式相容規則、是否加 `inbox_features` 旗標、影響與版本建議），使用者定案後把格式交給 BAT；在那之前 BAT PLAN-074 不動工。
