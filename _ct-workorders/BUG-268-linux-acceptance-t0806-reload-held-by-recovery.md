---
schema_version: 1
schema_kind: bug
id: BUG-268
title: "Linux 驗收 t0806 穩定失敗：spec 以 `win.reload()` 開分頁 B，T1006 起 reload 後被 Recovery 提示 hold（spec 過時或 reload 後的提示是回歸）"
status: CLOSED
severity: low
reproducibility: "T1076：`linux-acceptance.yml` run `48186184181`，ubuntu-22.04 / 24.04 × attempt 1 / 2 共 4 次都失敗；最後一次 PASS 是 2026-11-27 run `46028798961`（T1006 之前）"
created_at: "2026-12-09T07:52:46+08:00"
updated_at: "2026-12-09T08:41:15+08:00"
closed_at: "2026-12-09T08:41:15+08:00"
closed_reason: "spec 修正 T1080 `ef35f9af`（經 T1082 併入 `main`）；linux-acceptance run `48196157351`（`0.8.2-pre.9`，`main` `c0d05cba`）ubuntu-22.04 / 24.04 皆 success，t0806 F1～F6 全 PASS（D790）"
impact:
  - tests
  - linux
  - recovery
links:
  discovered_in: "T1076〈遭遇問題〉1"
  related: [T1076, T1006, BUG-244, T0806, BUG-205]
---
# BUG-268 — Linux 驗收 t0806 被 reload 後的 Recovery hold 卡住

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（`linux-acceptance.yml` 只手動觸發、不擋發版；但這份驗收現在必定失敗） |
| 可重現 | 4 / 4（兩個 OS、兩次） |
| **狀態** | 🚫 CLOSED（spec 修正 T1080 `ef35f9af`（經 T1082 併入 `main`）；linux-acceptance run `48196157351`（`0.8.2-pre.9`，`main` `c0d05cba`）ubuntu-22.04 / 24.04 皆 success，t0806 F1～F6 全 PASS（D790）） |
| 回報者 | T1076 Worker（自動驗收） |

## 現象

- `e2e/linux/t0806-pty-fd-inheritance.spec.ts` › `Error: timed out waiting for shell of e2e-t0806-b`。
- debug log：`[BUG-146] pty:create id=e2e-t0806-b held until the Recovery prompt is answered`。
- spec 的 `save()` 以 `win.reload()` 讓分頁 B 出現（約第 157 行）；T1006（BUG-244，`bfa40ad2`，2026-11-29）起 reload 時有存活 PTY 會 hold 並等 Recovery 提示（CLAUDE.md「Recovery 提示期間的 `pty:create`」節，設計如此）。
- 推論：spec 沒跟上 T1006（應在 reload 後回答「保留」，同 t0993 / T1075 的作法），或 reload 後出現 Recovery 提示本身是回歸；需查證後決定。

## 相關觀察（同一次 run，不在本單範圍）

- ubuntu-24.04 的 t0797 L1 = PARTIAL：主行程命令列含 `--no-sandbox`（`started with --no-sandbox from the command line (not added by the AppImage launcher)`），22.04 PASS；runner kernel `7.0.0-1018-aws`，未查是否 runner 映像變動。

## 處置

- 2026-12-09 開單（OPEN，待查；D779）。
- 2026-12-09 07:56 U-163：A → FIXING（T1080，D780）。
- 2026-12-09 08:01 → FIXED（T1080 `ef35f9af`：spec 過時（reload 後 Recovery 提示在 T1006 前就存在，T1006 起 hold），t0806 reload 後回答「保留」，F1–F6 斷言不變；待合併、推送後跑 linux-acceptance 驗證）。

- 2026-12-09 08:41 第一百五十五 session：linux-acceptance 48196157351 兩版 t0806 F1～F6 PASS → CLOSED（D790）。
