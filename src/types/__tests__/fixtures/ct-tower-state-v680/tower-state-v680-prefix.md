---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
ct_version: "6.8.0-pre.1"
inbox_features: ["recommended", "dismiss", "multi", "menu", "prefix"]
id_prefix: "XX"
updated_at: "2026-12-08T14:30:12+0800"
session: "2026-12-08 13:58 塔台 session（CT v6.8.0-pre.1）"
next_ids:
  workorder: "XX-T0131"
  decision: "D046"
  user: "U-50"
  action: "A-4"
todo:
  - "XX-T0129 完成後派 XX-T0130"
awaiting_user:
  - id: "U-48"
    workorder: "XX-T0128"
    kind: "decision"
    source: "breakpoint-A"
    summary: "XX-T0128 回報字串不符規格，要怎麼收單"
    options: ["A 接受為 DONE，續派下一張（推薦）", "B 接受為 FAILED", "C 退回 ask 模式"]
    recommended: "A"
    created_at: "2026-12-08T14:28:40+08:00"
  - id: "U-49"
    workorder: "XX-T0129"
    kind: "decision"
    source: "worker-question"
    summary: "XX-T0129 匯出功能要支援哪些格式（可複選）"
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
    ref: "XX-T0127"
    kind: "verify"
    command: "pwsh -NoProfile -File e2e/manual/reinstall-acceptance.ps1"
    created_at: "2026-12-08T14:10:00+08:00"
---

# 塔台狀態快照 _tower-state.md

給外部讀者（例：BAT 待辦分頁）對照的範例狀態檔：專案設了 `project-prefix: XX`（CT 6.8.0-pre.1 起）。
規則的權威是 `control-tower/references/memory-protocol.md` § 契約 v2 欄位〈專案前綴〉。

- `id_prefix` 是 frontmatter **頂層**的鍵，與 `inbox_features` 同層，不在 `next_ids` 底下。
- `inbox_features` 有 `prefix`、`id_prefix` 符合 `^[A-Z]{2,4}$` → 讀者把編號顯示成 `<id_prefix>-<id>`：`XX-U-48`、`XX-U-49`、`XX-A-3`。
- 機器欄位照舊短形：`awaiting_user[].id`、`user_actions[].id`、`menu_open.ids`、`next_ids.user`／`action`、工單 `waiting_user`。
- `next_ids.workorder` 與各筆 `workorder` 帶前綴，是工單 ID 的既有規則（不是本功能新加的）。
- 這份是塔台正要開原生選單、問 U-48 和 U-49 時寫的，所以有 `menu_open`；下一次寫入就不再有這個鍵。
- 塔台回覆的最後一行：`⏸ 待你決定：XX-U-48（XX-T0128）、XX-U-49（XX-T0129）；🙋 待你執行：XX-A-3（安裝新版後做一次完整重裝驗收）——回覆「XX-U-n：選項」或「XX-A-n：完成」`
- 回答：BAT 照舊送短形 `U-48：A`、`U-49：A、B`、`A-3：完成`；使用者手打 `XX-U-48：A`、`XX-U48：A` 塔台也收。
