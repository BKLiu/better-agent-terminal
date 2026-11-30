---
schema_version: 1
schema_kind: workorder
id: T1039
title: "修 BUG-258：指揮塔面板「▶ 執行」派出的 Worker 沒有 `CT_MODE`，yolo 塔台收不到完成通知"
type: implementation
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T17:16:39+08:00"
updated_at: "2026-11-30T17:16:39+08:00"
session_ids: []
depends_on: []
related:
  - "BUG-258；T1035 X-3b（`ct651-accept/results-651/X-3.md`）；T1007 / BUG-245（`terminal:panel-dispatch`、`decidePanelWorkerRole`，`electron/panel-worker-role.ts`）；T0562（塔台 `--set-role --mode` 記在 `PtyInstance.towerMode`）；`electron/ct-mode.ts`；helper 派工 `--mode` → `customEnv.CT_MODE`；U-123：D（D662）"
affects_files:
  - electron/terminal-command-handlers.ts
  - electron/panel-worker-role.ts
  - electron/ct-mode.ts
  - src/utils/control-tower-launch.ts
  - src/components/ControlTowerPanel.tsx
  - electron/__tests__/
  - src/utils/__tests__/
  - src/components/__tests__/
  - docs/agent-guide/remote-tower-notify.md
  - docs/agent-guide/tower-tab-title.md
  - CLAUDE.md
  - _ct-workorders/T1039-fix-bug258-panel-worker-ct-mode.md
  - _ct-workorders/BUG-258-panel-dispatched-worker-no-ct-mode.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1039` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-258（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1036 / T1037 / T1038 同時在跑；T1037 改 `src/lib/agy-dispatch-command.ts`、T1038 可能改 codex 狀態解析，本單只動面板派工的 `CT_MODE` 注入。"
  - "🔴 先查證（回報區〈原因〉）：helper 派工怎麼把 `--mode` 變成 Worker 的 `CT_MODE` / `CT_INTERACTIVE`；面板「▶ 執行」（`terminal:panel-dispatch`）目前帶了哪些 env；Worker（ct-exec）依 `CT_MODE` 決定 `bat-notify --submit` 與否。"
  - "🔴 修法：面板派工時，若 Worker 綁定到一個已宣告的塔台（`decidePanelWorkerRole` 選中的那個），以該塔台 `--set-role --mode` 宣告的模式（`PtyInstance.towerMode`，經 `normalizeCtMode` / `electron/ct-mode.ts`）注入 `CT_MODE`（只接受 `yolo` / `ask` / `off` / `on`）；`CT_INTERACTIVE` 比照 helper 的預設。沒有綁定塔台（`restricted`）或塔台沒宣告模式 → 不注入（行為與現在相同）。🔴 由主行程決定，renderer 傳來的值一律不採信（同 BUG-245 的權杖規則）；不改 helper 派工、權杖角色、`HELPER_CHANNEL_ROLES`。需要其他取值來源（例：面板讓使用者選模式）→ 先以 Q 問塔台。"
  - "🔴 驗證：單元測試（綁定 yolo 塔台 → `CT_MODE=yolo`；ask / on / off 照塔台；restricted / 未宣告 → 不注入；renderer 傳的 `CT_MODE` 被忽略）；worktree `npm ci`；`npm run test:unit`（附數字；已知偶發照實寫）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；隔離實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者的安裝版 BAT 與 userData）以 Playwright 點面板「▶ 執行」（T1035 的做法）派一個假 Worker（印 env），確認 `CT_MODE` 正確。不送真實模型訊息。"
  - "🔴 不回歸（R-G003）：T1007 / BUG-245 / BUG-246 / T1003 / T0562 相關測試逐一核對，回報區列〈相關通過案例〉；docs 與 CLAUDE.md「遠端 Tower 通知」節（BUG-245 那句）補一句（標題不改）。BUG-258 修好 → FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1039 — 修 BUG-258：面板「▶ 執行」Worker 的 `CT_MODE`

## 背景

聯合測試 T1035 X-3b：面板「▶ 執行」派出的 Worker 沒有 `CT_MODE`，Worker 以非 yolo 收尾（只預填不送出），yolo 塔台收不到完成通知。使用者 U-123：D（D662）。

## 驗收

- [ ] 〈原因〉
- [ ] 綁定塔台時依塔台宣告的模式注入 `CT_MODE`；restricted / 未宣告不注入；renderer 值不採信
- [ ] 測試、unit / build / 兩個 typecheck；隔離實例面板派工 env 驗證；〈相關通過案例〉；BUG-258 狀態

---

## 回報區

