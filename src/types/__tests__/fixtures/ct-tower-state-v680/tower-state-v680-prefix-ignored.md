---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
ct_version: "6.8.0-pre.1"
inbox_features: ["recommended", "dismiss", "multi", "menu"]
id_prefix: "XX"
updated_at: "2026-12-08T14:30:00+0800"
next_ids:
  workorder: "XX-T0131"
  decision: "D046"
  user: "U-50"
  action: "A-4"
awaiting_user:
  - id: "U-49"
    workorder: ""
    kind: "decision"
    source: "tower-question"
    summary: "原文標記QZX 第 49 題（專案前綴測試）"
    options: ["A 先做 原文標記QZX（推薦）", "B 之後再做"]
    recommended: "A"
    created_at: "2026-12-08T14:30:00+08:00"
---

# 本文 原文標記QZX

6.8.0 範例：有 id_prefix 但 inbox_features 沒有 prefix（只提示 v2-id-prefix-ignored）。
