---
schema_version: 1
schema_kind: workorder
id: T0997
title: "修 BUG-241：e2e `t0787-notify-into-blocked-tower.spec.ts` ⑤ 的日誌斷言排除 T0964 的 `draft set` 診斷行（只改 spec）"
type: bugfix
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: XS
created_at: "2026-11-29T17:07:58+08:00"
updated_at: "2026-11-29T17:10:16+08:00"
started_at: "2026-11-29T17:10:16+08:00"
target_version: "`0.8.1-pre.7`（PLAN-071 批次）"
depends_on: []
related:
  - "BUG-241；T0993〈驗證〉；T0787 / T0716（⑤ `--ask --no-pty-write`）；T0964（`draft set` 診斷日誌）"
affects_files:
  - _ct-workorders/T0997-fix-bug241-t0787-spec.md
  - _ct-workorders/BUG-241-t0787-spec-draft-log-false-positive.md
  - e2e/t0787-notify-into-blocked-tower.spec.ts
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 分支：只在 `ct/T0997` 寫檔（base = 派工當下的 `main`）。不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-241（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。"
  - "🔴 範圍：只改 `e2e/t0787-notify-into-blocked-tower.spec.ts` ⑤ 的日誌斷言：仍要守住「⑤ 期間通知保護沒有保留 / 送出任何東西」（`held` / `sent` / `dropped` / `cancelled` 等保留類事件為 0），但排除測試自己打字造成的 `[notify-hold] draft set …` 診斷行（T0964）。🔴 不改產品程式、不放寬其他斷言。"
  - "🔴 驗證：先在 base 重現失敗（記錄），改後在隔離實例（fake API）跑整支 spec 全部 passed（含 ⑤ codex）；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData。需要時先 `npx vite build`。`npm run test:unit` 不必跑（沒有改 vitest 收的檔），寫明。"
  - "🔴 BUG-241 在主 checkout 改 FIXED 並附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者。工單狀態寫 `DONE`（L177）。"
---

# T0997 — 修 BUG-241（t0787 spec ⑤ 誤中草稿日誌）

## 背景

T0993 跑不回歸時發現：t0787 ⑤ 斷言「這段期間沒有任何 `[notify-hold]` 行」，但測試自己打字會產生 T0964 的 `draft set` 診斷日誌，於是必定失敗（既有問題，與產品行為無關）。依「批次修完再發版」，排進 pre.7。

## 範圍

- 只改 spec 的日誌過濾。

## 驗收

- [ ] base 重現失敗；改後整支 spec 全部 passed（隔離實例）
- [ ] 仍守住 ⑤ 沒有保留 / 送出
- [ ] BUG-241 更新

---

## 回報區

（Worker 填寫）
