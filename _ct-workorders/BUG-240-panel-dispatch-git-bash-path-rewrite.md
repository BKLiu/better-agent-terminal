---
schema_version: 1
schema_kind: bug
id: BUG-240
title: "指揮塔面板一鍵派工的分頁沒有 `MSYS_NO_PATHCONV`：預設 shell 是 Git Bash 時，`/ct-exec T####` 可能被改寫成路徑（claude / agy 共同）"
status: CLOSED
severity: low
reproducibility: "實測重現（T0995 隔離 BAT、預設 shell Git Bash、面板派工的命令與 env 經 `pty.createWithCommand`）：claude 收到 `C:/Program Files/Git/ct-exec T0995`，agy 的 `-i` 也一樣"
created_at: "2026-11-29T16:52:50+08:00"
updated_at: "2026-11-29T21:40:48+08:00"
fixed_at: "2026-11-29T17:17:30+08:00"
fix_commit: "2f156c5f（ct/T0995，待塔台合併）"
closed_at: "2026-11-29T21:40:48+08:00"
closed_reason: "交付版 `v0.8.1-pre.7` 聯合驗收 T1002 BAT 端 PASS（D583）"
impact:
  - control-tower-panel
links:
  discovered_in: "T0992（PLAN-071 P3 回報區〈已知限制與後續建議〉）"
  related: [T0992, T0946, BUG-228, BUG-075, PLAN-071]
---
# BUG-240 — 面板一鍵派工在 Git Bash 可能把 `/ct-exec` 改寫成路徑

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（只在預設 shell 是 Windows Git Bash、從指揮塔面板一鍵派工時；helper 派工不受影響） |
| 可重現 | ✅ T0995 實測重現（見下方〈T0995 實測與修正〉） |
| **狀態** | 🚫 CLOSED（交付版 `v0.8.1-pre.7` 聯合驗收 T1002 BAT 端 PASS（D583）） |
| 回報者 | T0992 Worker（2026-11-29） |
| 影響版本 | 既有（claude 面板派工同樣路徑；T0992 起 agy 也走這條） |

## 現象（預期 vs 實際）

- 預期：從指揮塔面板一鍵派工時，Worker 收到 `/ct-exec T####`。
- 推論的實際：面板派工的分頁沒有 `MSYS_NO_PATHCONV`（helper 派工有），也沒有 T0946 的 `MSYS2_ARG_CONV_EXCL` 前綴；Git Bash（MSYS）會把以 `/` 開頭的參數改寫成 Windows 路徑（同 BUG-228 的機制）。

## 處置

- 待塔台排入：實測重現後，比照 T0946（`msysArgConvExclusionPrefix`）或分頁 env 處理，claude / agy 一併修。與 PLAN-071 批次同版（`0.8.1-pre.7`）評估。

## T0995 實測與修正（2026-11-29）

- 重現：隔離 BAT（`--runtime=e2e-…`）、Settings shell = `git-bash`、以面板派工的命令（`buildControlTowerWorkOrderCommand` / `terminal:control-tower-prompt` + `buildAgyPromptCommand`）與呼叫點的 env 經 `pty.createWithCommand` 建立分頁，假的 `claude` / `agy` 記錄 argv：修正前 claude `["C:/Program Files/Git/ct-exec T0995"]`、agy `[… "-i", "C:/Program Files/Git/ct-exec T0995"]`；修正後兩者都是 `/ct-exec T0995`。
- 修法：面板派工分頁 env 加 `MSYS_NO_PATHCONV=1`（`controlTowerDispatchEnv`，`src/utils/control-tower-launch.ts`，四個呼叫點），與 helper 派工相同；不用 `msysArgConvExclusionPrefix`（理由見 T0995 回報區）。命令字串不變。

## T1002 聯合驗收紀錄（2026-11-29，交付版 `v0.8.1-pre.7`）

- 驗收項目 B-240-1：**BAT 端 PASS**。隔離實例 `--runtime=e2e-650-s3`、shell = Git Bash，從右側「塔台」面板對 T0003 按「▶ 執行」（Playwright DOM 點擊）：分頁回顯 `agy --settings '{"trustedWorkspaces":["<落點>"]}' --dangerously-skip-permissions -i '/ct-exec T0003'`，agy.exe 程序命令列 `-i "/ct-exec T0003"`（沒有被改寫成 `C:/Program Files/Git/ct-exec T0003`）；分頁 env `MSYS_NO_PATHCONV=1`；Worker 開工並完成（T0003 `DONE`）。
- 同一次派工的觀察（另案，不屬 BUG-240）：面板「執行」開的 agy 分頁 `bat_get_state` 的 `agentKind`／`agentSessionId` 為 null，agy plugin 回報被 `ignored`（W4b-2 BAT 端 FAIL，見 T1002 回報區）。
- 證據在驗收目錄（repo 外）的 `results-650/B-240.md`、`W4b.md`。狀態由塔台改。

## 塔台結案（2026-11-29 21:40）

- 交付版 `v0.8.1-pre.7` 聯合驗收 T1002 BAT 端 PASS（D583）。依 R-G003「修正已進入交付版並實測」改 CLOSED。
