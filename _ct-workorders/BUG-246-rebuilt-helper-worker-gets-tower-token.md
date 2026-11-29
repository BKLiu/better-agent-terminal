---
schema_version: 1
schema_kind: bug
id: BUG-246
title: "helper 派工的 Worker 分頁在 PTY 已不在而重建時（BAT 重開還原、⏻ 時 PTY 已結束）拿到塔台權杖（BUG-245 同類，越權）"
status: CLOSED
severity: medium
reproducibility: "已重現（T1010 隔離實例 e2e `e2e/t1010-rebuilt-helper-worker-role.spec.ts`）：⏻ 時 shell 已結束、BAT 重開時 Terminal Server 已不在、View → Reload 後「重新開始」三條都發 `role=tower`；Terminal Server recovery 保留角色（不受影響）"
created_at: "2026-11-29T23:16:30+08:00"
updated_at: "2026-11-30T01:18:19+08:00"
fixed_in: "0140248d（ct/T1010）"
closed_at: "2026-11-30T01:18:19+08:00"
closed_reason: "交付版 `v0.8.1-pre.8`：T1011 R8-B246 e2e t1010 對交付版 PASS，重建後從不 tower（D599）"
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
| 可重現 | ✅ 100%（T1010 e2e，三條重建路徑） |
| **狀態** | 🚫 CLOSED（交付版 `v0.8.1-pre.8`：T1011 R8-B246 e2e t1010 對交付版 PASS，重建後從不 tower（D599）） |
| 回報者 | T1003 / T1007 Worker（2026-11-29） |
| 影響版本 | 既有（T0575 起） |

## 現象（推論）

- helper 派工的 Worker 分頁（`BAT_TOWER_TERMINAL_ID` 由 helper 注入）在 PTY 仍在跑時重開 BAT，沿用存檔的權杖紀錄（T0576，角色不變）；但 PTY 已不在而重建（BAT 重開時 Terminal Server 已死、⏻ 時 PTY 已結束）的分頁沒有 `BAT_TOWER_TERMINAL_ID` → `buildLocalHelperEnv` 發 tower 權杖。
- 預期：比照 T1007 的「▶ 執行」分頁（D590 Q-3：A）：存的綁定塔台仍有效才再綁，否則受限 Worker，絕不升成 tower。

## 處置

- 使用者 U-107：A → 併入 `0.8.1-pre.8`，T1010（先實測重現；T1009 合併後派工，D593）。可沿用 T1007 的 `decideRebuiltPanelWorkerRole` / `restricted` 角色與 T0537 已存的 Worker 歸屬。

## 修正（T1010，2026-11-29）

- 實測（隔離實例，修正前 → 修正後，`[helper-cap] issued` 的角色）：

  | 路徑 | 修正前 | 修正後 |
  |---|---|---|
  | ③ Terminal Server 當機 recovery（T0704，以原 env 重建） | `worker tower=<塔台>`（本來就保留） | 同左（未改） |
  | ① shell 結束後 ⏻（`pty:restart` 找不到 instance → `pty:create`），塔台仍宣告中 | `tower` | `worker tower=<塔台>` |
  | ② 退出時停 Terminal Server、重開（還原的 `pty:create`，塔台新 PTY 未宣告） | `tower` | `restricted` |
  | ④ 重新宣告、⏻ 再綁後 View → Reload →「重新開始」（D594） | `tower` | `restricted` |

- 修法：renderer 對有 T0537 歸屬（`towerTerminalId` + `workorder`）的分頁在 `pty:create` 帶 `helperWorker: { towerTerminalId }`；主行程沿用 T1007 的 `decideRebuiltPanelWorkerRole`（`takeSavedWorkerFields` / `rebuiltWorkerCreateOptions`，`electron/panel-worker-role.ts`），在 Recovery hold 放行之後才判定（D594，面板 Worker 一併）。絕不升成 tower；重建後塔台仍可 `--close-worker`。
- 已知限制：比 T1010 舊的 bat-server 忽略 `helperWorker`（遠端重建照舊拿 tower）。

## T1011 交付版驗收紀錄（2026-11-30）

- 版本：GitHub Release `v0.8.1-pre.8` 的 win.zip（SHA-256 與 Release digest 相符）；以 `e2e/t1010-rebuilt-helper-worker-role.spec.ts` 指向交付版（`BAT_E2E_EXECUTABLE`）執行，假 agent。
- 結果 `1 passed`：派工 / ③ recovery / ① ⏻ / ④a 再宣告後 ⏻ → `worker tower=<塔台>`；② 停 Terminal Server 後重開、④ View → Reload →「重新開始」→ `restricted (tower-gone)`；任何路徑都不是 `tower`；之後塔台 `--close-worker` exit 0。
- 另以 `e2e/t1006-reload-fresh-start.spec.ts` 對交付版跑 BUG-244（選做）：9 passed。
- BAT 端判定：**PASS**（`ACC650/results-650/R8-B246.md`）。狀態由塔台改。

## 塔台結案（2026-11-30 01:18）

- 交付版 `v0.8.1-pre.8`：T1011 R8-B246 e2e t1010 對交付版 PASS，重建後從不 tower（D599）。依 R-G003「修正已進入交付版並實測」改 CLOSED。
