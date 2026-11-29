---
schema_version: 1
schema_kind: workorder
id: T0997
title: "修 BUG-241：e2e `t0787-notify-into-blocked-tower.spec.ts` ⑤ 的日誌斷言排除 T0964 的 `draft set` 診斷行（只改 spec）"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P3
sizing: XS
created_at: "2026-11-29T17:07:58+08:00"
updated_at: "2026-11-29T17:21:20+08:00"
started_at: "2026-11-29T17:10:16+08:00"
completed_at: "2026-11-29T17:21:20+08:00"
session_ids:
  - "e5c21b90-f7f0-4d13-86db-a4c01578c92f"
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

- [x] base 重現失敗；改後整支 spec 全部 passed（隔離實例）
- [x] 仍守住 ⑤ 沒有保留 / 送出
- [x] BUG-241 更新

---

## 回報區

### 完成狀態

- **狀態**：DONE
- **完成時間**：2026-11-29T17:21:20+08:00
- **session_id**：e5c21b90-f7f0-4d13-86db-a4c01578c92f

### 結果摘要

`e2e/t0787-notify-into-blocked-tower.spec.ts` `assertTrial` 的 ⑤（`ask-no-pty-write`）分支：原本斷言 `linesSince(T, markDebug, /\[notify-hold\]/)` 為空；改成先濾掉 `/\[notify-hold\] draft set /`（T0964 的草稿診斷行，由測試自己在 `markDebug` 之後往塔台打 `[[T0727:…]] go` 產生）再斷言為空。其他所有 `[notify-hold]` 行（`held` / `sent` / `skipped` / `dropped` / `cancelled` / `answer` / `reading` / `menu esc` …）照舊讓 ⑤ 失敗，所以「⑤ 期間通知保護沒有保留 / 送出任何東西」仍守住，且比只列舉保留類事件更嚴。其他斷言、產品程式都沒改。

只排除 `draft set`、不連同 `draft kept` / `draft cleared`：base 實測失敗時只抓到 `draft set` 一行（送出的 `\r` 已結束草稿，claude 的 `user-prompt-submit` 到時沒有草稿可 kept / cleared），依工單範圍不多放寬。

### 修改檔案

| 檔案 | 位置 | 變更 |
|---|---|---|
| `e2e/t0787-notify-into-blocked-tower.spec.ts` | worktree `ct/T0997` | ⑤ 的日誌斷言排除 `draft set` 診斷行（+5 / −2，含註解） |
| `_ct-workorders/BUG-241-t0787-spec-draft-log-false-positive.md` | 主 checkout | `FIXING` → `FIXED`，補 `fixed_at` / `fixed_in` 與〈修正〉段 |
| `_ct-workorders/T0997-fix-bug241-t0787-spec.md` | 主 checkout | 本回報 |

### 驗證

| 項目 | 結果 |
|---|---|
| 依賴 | worktree `npm ci` exit 0（`electron-winstaller` install script 被擋屬預期，見 CLAUDE.md「npm 12 install scripts」）；`node node_modules/electron/install.js` 補 Electron binary |
| `npx vite build` | exit 0 |
| base 重現（`e20929cb`，隔離實例、fake API） | `npx playwright test e2e/t0787-notify-into-blocked-tower.spec.ts`：**1 failed / 1 passed**。失敗於 `⑤ t0787-perm-r1-x9316`，`spec.ts:380`，Received 只有一行 `[notify-hold] draft set terminal=… cause=printable bytes=32`；codex ⑤ passed |
| head 重跑（`f6d09883`，隔離實例、fake API） | 同一指令：**2 passed（6.7 m）**。主測試 `T0787_RUNS` 預設 2 輪 × 10 種 trial（①②①d②d③④p④a⑤⑥p⑥a）全部通過；codex ⑤（codex 0.172.0，fake Responses API）passed |
| 隔離 | 兩次都是 `launchIsolated` 的 runtime userData（主測試在 temp home 下、codex 測試 `BetterAgentTerminal-runtime-e2e-t0788c-…`，teardown 已移除）；未碰安裝版 BAT 與其 userData |
| 備註 | head 第 1 輪 ② 有一次 `late hook report kept (BUG-197)`，是 T0790 既有的預期行為（spec 記錄、不重試），不影響結果 |
| `npm run test:unit` | 未跑：本單只改 `e2e/`，不在 vitest `test.include` 內（工單明示不必跑） |
| typecheck | 未跑：`e2e/` 不在 `tsconfig.json` / `tsconfig.node.json` 範圍 |

### Worktree 證據

- **branch**：`ct/T0997`
- **base_sha**：`e20929cb170062c0fdcd1cf5ee161a77412f739d`
- **validated_sha**：`f6d09883dfdd5c6777e1f5c50b91a6bb23076ccd`
- **head_sha**：`f6d09883dfdd5c6777e1f5c50b91a6bb23076ccd`
- `git -C "$CT_WORKTREE" status --porcelain`：空（`node_modules` / `dist*` / `e2e-results` 皆 gitignored）

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`e2e/t0787-notify-into-blocked-tower.spec.ts` 存在 → PASS（C-0 已通過，僅供參考）
- C-2：工單無 `branch` 欄位，不適用
- `CT_HOME` = `D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`；`CT_WORKTREE_BRANCH` = `ct/T0997`；`CT_MODE` = `yolo`；`BAT_WORKSPACE_ID` 已設定（只記錄存在）；`BAT_REMOTE_TOKEN` 已設定

### Commit

- 產品：`ct/T0997` `f6d09883` `test(e2e): t0787 ⑤ ignores T0964 draft-set diagnostics (T0997, BUG-241)`
- 工單（主 checkout）：`bd74c517`（IN_PROGRESS）；收單 commit 只含本工單與 BUG-241（`--only`）
- 未 push、未觸發 workflow、未建 tag

### 遭遇問題

- 無。worktree 初始沒有 `node_modules` / build 產物，依專案慣例 `npm ci` ＋ `npx vite build` 補齊。

### 互動紀錄

- [17:10] 開工；yolo，無提問。

### 後續建議

- 塔台合併 `ct/T0997` 回 `main` 後更新 `_bug-tracker.md`（BUG-241 → FIXED／CLOSED）。
