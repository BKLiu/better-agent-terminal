---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
ct_version: "6.8.0-pre.1"
inbox_features: ["recommended", "dismiss", "multi", "menu", "prefix"]
updated_at: "2026-12-08T14:30:12+0800"
session: "2026-12-08 13:58 塔台 session（CT v6.8.0-pre.1）"
next_ids:
  workorder: "T0131"
  decision: "D046"
  user: "U-50"
  action: "A-4"
todo:
  - "T0129 完成後派 T0130"
awaiting_user:
  - id: "U-48"
    workorder: "T0128"
    kind: "decision"
    source: "breakpoint-A"
    summary: "T0128 回報字串不符規格，要怎麼收單"
    options: ["A 接受為 DONE，續派下一張（推薦）", "B 接受為 FAILED", "C 退回 ask 模式"]
    recommended: "A"
    created_at: "2026-12-08T14:28:40+08:00"
  - id: "U-49"
    workorder: "T0129"
    kind: "decision"
    source: "worker-question"
    summary: "T0129 匯出功能要支援哪些格式（可複選）"
    options: ["A CSV（推薦）", "B JSON（推薦）", "C PDF", "D XLSX"]
    recommended: "A、B"
    multi: true
    created_at: "2026-12-08T14:30:05+08:00"
menu_open:
  ids: ["U-48", "U-49"]
  opened_at: "2026-12-08T14:30:12+08:00"
user_actions:
  - id: "A-3"
    title: "安裝新版後做一次完整重裝驗收"
    ref: "T0127"
    kind: "verify"
    command: "pwsh -NoProfile -File e2e/manual/reinstall-acceptance.ps1"
    created_at: "2026-12-08T14:10:00+08:00"
---

# 塔台狀態快照 _tower-state.md

給外部讀者（例：BAT 待辦分頁）對照的範例狀態檔：與 `tower-state-v680-prefix.md` 同樣的內容，但專案**沒設** `project-prefix`（CT 6.8.0-pre.1 起）。
規則的權威是 `control-tower/references/memory-protocol.md` § 契約 v2 欄位〈專案前綴〉。

- 沒有 `id_prefix` 這個鍵（沒設前綴時不寫）；`inbox_features` 照樣有 `prefix`。
- 讀者照短形顯示：`U-48`、`U-49`、`A-3`，和 CT 6.7.0 相同。
- 塔台回覆的最後一行：`⏸ 待你決定：U-48（T0128）、U-49（T0129）；🙋 待你執行：A-3（安裝新版後做一次完整重裝驗收）——回覆「U-n：選項」或「A-n：完成」`
- 回答只收短形；帶前綴的回答（例 `XX-U-48：A`）塔台不處理，回一行說明。
