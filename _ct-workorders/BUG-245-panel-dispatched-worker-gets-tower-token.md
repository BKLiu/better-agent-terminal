---
schema_version: 1
schema_kind: bug
id: BUG-245
title: "指揮塔「▶ 執行」開的 Worker 分頁拿到塔台權杖（`role=tower`）：Worker 能派工、`--set-role tower`、`--answer`，越權"
status: CLOSED
severity: medium
reproducibility: "實測（T1002 S3 log `[helper-cap] issued: … role=tower`；T1003 隔離實例 claude / codex / agy 面板派工三種都是 `role=tower`）；原因見 T1003〈權杖角色〉"
created_at: "2026-11-29T22:34:24+08:00"
updated_at: "2026-11-30T01:29:51+08:00"
closed_at: "2026-11-30T01:29:51+08:00"
closed_reason: "交付版 `v0.8.1-pre.8` 聯合重跑 T1011 R8-W4b / BC / RC / CT 兩端 PASS（CT T0599 / CT D975，D600）"
impact:
  - helper-capability
  - control-tower-panel
links:
  discovered_in: "T1002（W4b BAT log）、CT T0597〈給 BAT 的事項〉1、T1003〈權杖角色〉"
  related: [T1003, T1002, T0575, T0576, T0607, BUG-242, PLAN-071]
---
# BUG-245 — 「▶ 執行」開的 Worker 拿到塔台權杖

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（Worker 程序能做塔台才能做的事：派工、宣告塔台、回答問題；使用者裁示「越權」） |
| 可重現 | ✅ T1002 / T1003 實測 |
| **狀態** | 🚫 CLOSED（交付版 `v0.8.1-pre.8` 聯合重跑 T1011 R8-W4b / BC / RC / CT 兩端 PASS（CT T0599 / CT D975，D600）） |
| 回報者 | CT 塔台（CT T0597）／T1003 Worker（2026-11-29） |
| 影響版本 | 既有（T0575 起 renderer 建立的分頁一律 tower；面板派工一直走這條） |

## 現象

- 預期：從指揮塔「▶ 執行」開的 Worker 分頁和 helper 派工的 Worker 一樣，只有 Worker 的權限（不能派工、不能 `--set-role`、不能 `--answer`）。
- 實際：`buildLocalHelperEnv`（`electron/main.ts:1438` → `electron/remote/helper-capability.ts:818` 起）只在 `customEnv.BAT_TOWER_TERMINAL_ID` 有值時發 worker 權杖，否則 tower；`BAT_TOWER_TERMINAL_ID` 只由 helper 派工注入。所有 renderer 建立的分頁都是 tower，「▶ 執行」開的 Worker 也是。

## 處置

- 使用者 U-104：B（pre.8 一次修完）：工作區有（唯一）已宣告塔台時綁該塔台、拿 worker 權杖；沒有塔台（或無法唯一決定）時發新的受限 Worker 權杖（不能派工 / 宣告塔台 / 回答；不綁塔台）。→ T1007（與 U-105：B「▶ 執行」改由主行程組命令同單）。

## 修正（T1007）

- 「▶ 執行」/「補結」改走 `terminal:panel-dispatch`（主機組命令並決定角色，`electron/panel-worker-role.ts`）：工作區恰好一個已宣告塔台 → Worker 綁它（worker 權杖）；沒有或多個 → 新的 `restricted` 權杖（只有 `terminal:report-hook` 與對自己的唯讀查詢；不能派工 / `--set-role` / `--close-worker` / 問答 / 通知；分頁沒有 `BAT_TOWER_TERMINAL_ID`）。重建的分頁只能再綁同一個仍在執行的已宣告塔台，否則受限，絕不升成 tower（D590）。其他 renderer 建立的分頁仍是 tower。
- 舊 bat-server（沒有該 handler）仍是修正前的行為。
- 證據與 CT 會碰到的 helper 輸出：T1007 回報區。

## 塔台合併（2026-11-29 23:25）

- T1009 合併驗收全綠 → 使用者 U-108：A → `ct-merge/T1007` `--ff-only` 進 `main`（`886eb159`，D594）。待 `0.8.1-pre.8` 發佈後交付版驗證再 CLOSED。

## T1011 交付版驗收紀錄（2026-11-30）

- 版本：GitHub Release `v0.8.1-pre.8` 的 win.zip（SHA-256 與 Release digest 相符），隔離實例 `e2e-r8-w4b` / `e2e-r8-rc` / `e2e-r8-bc`，CT 6.5.0-pre.2。
- 沒有塔台的工作區，「▶ 執行」派 agy（R8-W4b）與 claude（R8-RC）Worker：log `[panel-dispatch] … role=restricted (no-tower)`、`[helper-cap] issued: … role=restricted`；分頁沒有 `BAT_TOWER_TERMINAL_ID`；Worker 沒有呼叫 bat-notify / `--ask`，只印手動訊息。
- 同一分頁在 Worker 結束後手動跑 `claude … /control-tower`（R8-CT）：`--set-role tower --bat-contract 2 …` exit 1、stderr `Forbidden: role-not-allowed`，主行程 `Helper invoke denied: channel=terminal:set-role role=restricted`；`towerContract` 仍是 `null`、標題不變。塔台照常開工、印 Worker 分頁提示行、沒重試；沒有嘗試派工（派工降級未觸發）。
- 工作區有一個已宣告的 Claude 塔台（契約 2）時派 claude Worker（R8-BC）：`role=worker tower=<塔台>`、有 `BAT_TOWER_TERMINAL_ID`、`--name <ws> · Worker · T0031`、`agentKind: claude`、`hooksStatus: ok (injected, set 2)`；`scope=mine` 的 Worker 列帶 `workorder: T0031`、`towerTerminalId`；bat-notify（不帶 `--submit`）exit 0；塔台收單後 `--close-worker` exit 0。
- codex 綁塔台（R8-BX）：隔離 home 沒有 Codex 登入 → 未觸發。
- BAT 端判定：**PASS**（R8-W4b / R8-RC / R8-CT / R8-BC 的權杖項）。CT 端判定交 CT 塔台（`ACC650/results-650/R8-*.md`）。狀態由塔台改。

## 塔台結案（2026-11-30 01:29）

- 交付版 `v0.8.1-pre.8` 聯合重跑 T1011 R8-W4b / BC / RC / CT 兩端 PASS（CT T0599 / CT D975，D600）。依 R-G003「修正已進入交付版並實測」改 CLOSED。
