---
schema_version: 1
schema_kind: workorder
id: T1010
title: "修 BUG-246：helper 派工的 Worker 分頁在 PTY 已不在而重建時不得拿塔台權杖（沿用 T1007 的再綁 / 受限機制；先實測重現）"
type: bugfix
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-29T23:19:03+08:00"
started_at: "2026-11-29T23:26:02+08:00"
updated_at: "2026-11-29T23:26:02+08:00"
target_version: "`0.8.1-pre.8`（U-107：A，D593）"
depends_on: [T1009]
related:
  - "BUG-246；BUG-245 / T1007（`electron/panel-worker-role.ts` `decideRebuiltPanelWorkerRole` / `applyPanelWorkerRole`、`restricted` 角色、`pty:create` 的 `panelWorker`、`panelWorkerCreateFields`；D590 Q-3：A）；T1003〈權杖角色〉①"
  - "T0575 / T0576（權杖存檔、PTY 仍在跑時沿用）、T0535 / T0537（Worker 歸屬 `withSavedWorkerOwnership`、`BAT_TOWER_TERMINAL_ID` 存在 `customEnv`）、T0578（Recovery）、T0704（server recovery 重建）、T1006（fresh-start）"
affects_files:
  - _ct-workorders/T1010-fix-bug246-rebuilt-helper-worker-role.md
  - _ct-workorders/BUG-246-rebuilt-helper-worker-gets-tower-token.md
  - electron/panel-worker-role.ts
  - electron/handlers/pty.ts
  - electron/pty-manager.ts
  - electron/main.ts
  - electron/worker-ownership.ts
  - electron/remote/helper-capability.ts
  - electron/remote/headless-entry.ts
  - electron/
  - src/lib/
  - src/stores/workspace-store.ts
  - src/components/WorkspaceView.tsx
  - src/types/
  - electron/__tests__/
  - electron/remote/__tests__/
  - src/**/__tests__/
  - e2e/
  - docs/agent-guide/
  - CLAUDE.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 開工時機：T1009（`ct/T1007` 合併）已進 `main` 才派；base = 派工當下的 `main`。只在 `ct/T1010` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-246（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。"
  - "🔴 先實測重現（隔離 BAT 實例 `--runtime=e2e-…`、隔離 userData；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime；從 Git Bash 啟動驅動前 `unset ORIGINAL_PATH`）：一個已宣告塔台（raw command 分頁跑 `--set-role tower --bat-contract 2`）以 helper 派工開 Worker（假 agent 即可）→ 記 log `[helper-cap] issued` 的角色 → 讓 Worker 的 PTY 結束後重建，至少三種：① 分頁內程式結束後按 ⏻（`pty.restart` / `restartOrCreatePty` 走 create 的情況）；② BAT 重開且 Terminal Server 已不在（還原時 `pty:create`）；③ Terminal Server 當機 recovery 重建（T0704，記錄現況即可）。每種記錄重建後的角色與 `BAT_TOWER_TERMINAL_ID`。沒重現的路徑寫證據。"
  - "🔴 修法：沿用 T1007 的 `decideRebuiltPanelWorkerRole` 規則（存的綁定塔台仍在執行、仍是已宣告塔台、同一工作區 → 再綁；否則 → `restricted`；🔴 絕不升成 tower）。helper Worker 的「是 Worker」與「綁哪個塔台」只來自 BAT 自己存的分頁資料（例如 T0537 已存的歸屬 / `customEnv.BAT_TOWER_TERMINAL_ID`、或與 T1007 `panelWorker` 同形的欄位），🔴 不接受 helper / renderer 請求參數宣告角色；判定唯一實作（與 T1007 共用或合併，不在呼叫點內聯）。🔴 PTY 仍在跑的接回（T0576 沿用存檔權杖）、T1007 的面板 Worker、一般分頁（tower）、helper 派工的首次建立都不變。若 ③ recovery 重建目前就保留角色，不改；若會變 tower，一併修。"
  - "🔴 一併處理 T1009 的觀察（D594）：`electron/handlers/pty.ts` `pty:create` 在 `whenCreatesReleased`（hold 放行）**之前**就以 `decideRebuiltPanelWorkerRole` 決定角色。View → Reload 後（T1006 從 `did-start-loading` 起 hold）已存的 panel Worker 分頁送 `pty:create` 時，`listDeclaredTowers` 讀到舊 server 上仍宣告中的塔台 → 判成綁 `<X>`；使用者選「重新開始」後所有 PTY 結束、塔台以同 id 重建但宣告不還原，Worker 卻已綁 `<X>`（依 D590 Q-3：A 應為 restricted）。把角色判定移到 hold 放行之後（panel Worker 與本單的 helper Worker 同一個時間點），加測試（reload →「重新開始」後再判定）；🔴 「絕不升成 tower」不變。"
  - "🔴 不變式：Terminal Server / PTY holder 預期不動（`electron/terminal-server/`、`scripts/pty-holder.cjs`、`build/installer.nsh`）；若必須動，停下問塔台（holder key → W6）。契約（PLAN-041 `--close-worker`、T0583、T0600、T0607、T0562、PLAN-068、PLAN-071）的 channel、參數、輸出、exit code 不得改；只做相加。重建後被再綁的 Worker 仍可被該塔台 `--close-worker`（歸屬不變）。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。新增測試：helper Worker 重建的角色表（塔台仍在 → 再綁；塔台不在 / 未宣告 / 別工作區 → restricted；從不 tower）、請求參數無法影響、存檔往返、舊存檔（沒有新欄位）行為。隔離實例實測修正前後對照（上面三種路徑）。e2e：跑 `e2e/t1006-reload-fresh-start.spec.ts` 與 Recovery 相關既有 spec（t0578 / t0580 / t0704）確認不回歸。"
  - "🔴 不回歸（R-G003）：T0575 / T0576 / T0535 / T0537 / T0578 / T0704 / T1006 / T1007 逐一核對，回報區列〈相關通過案例〉。"
  - "🔴 BUG 單：重現並修好 → BUG-246 改 FIXED 並附 commit；沒重現 → 附證據、狀態留給塔台。`_bug-tracker.md` 由塔台更新。文件：`docs/agent-guide/remote-tower-notify.md`（權杖生命週期）、`worker-tab-recycle.md`（重建後的歸屬）；CLAUDE.md「遠端 Tower 通知」節補一句（T0595，標題不改；盡量精簡）。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。"
  - "🔴 公開 repo（D176）：不寫帳號、email、權杖、家目錄真實路徑（寫 `<使用者資料夾>`）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1010 — 修 BUG-246：重建的 helper Worker 分頁不得拿塔台權杖

## 背景

T1007 修了「▶ 執行」開的 Worker 拿塔台權杖（BUG-245），並為面板 Worker 的重建定了規則（D590 Q-3：A）。helper 派工的 Worker 在 PTY 已不在而重建時，`BAT_TOWER_TERMINAL_ID` 不見 → 發 tower 權杖（BUG-246，程式推論）。使用者 U-107：A，併入 `0.8.1-pre.8`。

## 範圍

- 實測重現三種重建路徑；沿用 T1007 規則修正；測試與文件。

## 不做

- 改 T1007 的面板 Worker 規則、一般分頁、PTY 仍在跑的接回、Terminal Server / holder、發版。

## 驗收

- [ ] 三種重建路徑修正前 / 後的角色對照（證據）
- [ ] 判定唯一實作、請求參數無法影響、絕不升 tower
- [ ] unit / build / 兩個 typecheck 全綠；e2e t1006 / Recovery 既有 spec；〈相關通過案例〉
- [ ] BUG-246 狀態；docs / CLAUDE.md；確認沒動 Terminal Server / holder

---

## 回報區

（Worker 填寫）
