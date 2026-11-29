---
schema_version: 1
schema_kind: bug
id: BUG-246
title: "helper 派工的 Worker 分頁在 PTY 已不在而重建時（BAT 重開還原、⏻ 時 PTY 已結束）拿到塔台權杖（BUG-245 同類，越權）"
status: FIXING
severity: medium
reproducibility: "程式推論（T1003〈權杖角色〉①、T1007〈後續建議〉）：`buildLocalHelperEnv` 只在 `customEnv.BAT_TOWER_TERMINAL_ID` 有值時發 worker 權杖；重建的分頁沒有這個值 → tower。未實測"
created_at: "2026-11-29T23:16:30+08:00"
updated_at: "2026-11-29T23:19:03+08:00"
impact:
  - helper-capability
  - worker-tabs
links:
  discovered_in: "T1003〈權杖角色〉①、T1007 回報區〈後續建議〉"
  related: [BUG-245, T1007, T0576, T0537, T0535]
---
# BUG-246 — 重建的 helper Worker 分頁拿到塔台權杖

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（與 BUG-245 同類：Worker 能派工、宣告塔台、回答；使用者裁示這類情形是越權） |
| 可重現 | ❓ 程式推論，待實測 |
| **狀態** | ⏳ FIXING（T1010，U-107：A，D593；T1009 合併後派工） |
| 回報者 | T1003 / T1007 Worker（2026-11-29） |
| 影響版本 | 既有（T0575 起） |

## 現象（推論）

- helper 派工的 Worker 分頁（`BAT_TOWER_TERMINAL_ID` 由 helper 注入）在 PTY 仍在跑時重開 BAT，沿用存檔的權杖紀錄（T0576，角色不變）；但 PTY 已不在而重建（BAT 重開時 Terminal Server 已死、⏻ 時 PTY 已結束）的分頁沒有 `BAT_TOWER_TERMINAL_ID` → `buildLocalHelperEnv` 發 tower 權杖。
- 預期：比照 T1007 的「▶ 執行」分頁（D590 Q-3：A）：存的綁定塔台仍有效才再綁，否則受限 Worker，絕不升成 tower。

## 處置

- 使用者 U-107：A → 併入 `0.8.1-pre.8`，T1010（先實測重現；T1009 合併後派工，D593）。可沿用 T1007 的 `decideRebuiltPanelWorkerRole` / `restricted` 角色與 T0537 已存的 Worker 歸屬。
