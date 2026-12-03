---
schema_version: 1
schema_kind: workorder
id: T1047
title: "PLAN-072 #2：wsl-keepalive 遇關機結束碼 0x40010004 改記 LOG 並延後重啟，不再記 ERROR"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-03T17:30:04+08:00"
updated_at: "2026-12-03T17:37:04+08:00"
started_at: "2026-12-03T17:31:35+08:00"
completed_at: "2026-12-03T17:37:04+08:00"
session_ids:
  - "a6d612ad-4ceb-4a66-89b2-50151ce0e9b0"
depends_on: []
related:
  - "PLAN-072；研究 T1043〈調查結論〉2 (c) 與〈推薦與拆單建議〉#2（`c850ab35`）；T1042〈改善計畫〉4；U-127：A（D685）"
  - "CLAUDE.md「多 remote profile 同時連線」（WSL keep-alive 開關 T0830、`keepAliveProfileDistros`）；`docs/agent-guide/multi-remote-profiles.md`"
affects_files:
  - electron/wsl-keepalive.ts
  - electron/__tests__/
  - docs/agent-guide/multi-remote-profiles.md
  - _ct-workorders/T1047-fix-wsl-keepalive-session-end-exit-code.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1047` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。並行中：T1044（`scripts/*`）、T1046（`electron/main.ts`、`upgrade-interruption.ts` 等），本單只改 `electron/wsl-keepalive.ts`、它的測試與 docs 一行。"
  - "🔴 範圍：`electron/wsl-keepalive.ts` `handleEnd`（約 :250）：結束碼 `0x40010004`（1073807364，`DBG_TERMINATE_PROCESS`，Windows 關機時系統結束主控台程式）→ 記一般等級 LOG（例 `holder for <distro> ended by session end (0x40010004)`），**延後** 30 s 重啟（常數放模組頂），不是立即重試＋ERROR。延後而不是不重啟：30 s 後 BAT 還活著就照舊恢復 keep-alive。其他結束碼的行為（日誌等級、重啟延遲、次數）逐字不變。不依賴 T1046 的 `session-end` 旗標（T1043：wsl.exe 可能比 BAT 先收到結束）。"
  - "🔴 不變：T0830 的 keep-alive 開關與 `keepAliveProfileDistros`、精靈的 `pin()`、`stopAll`、forced-kill 行為；日誌不記 distro 以外的資訊（distro 名照既有寫法）。"
  - "🔴 驗證：`wsl-keepalive` 既有測試加案（假 child 以 `0x40010004` 結束 → 日誌等級與 30 s 延遲；延遲期間 `stopAll` / 開關關閉 → 不重啟；其他碼行為不變）；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck:electron` = 0、`npm run typecheck` = 0。〈相關通過案例〉：`wsl-keepalive*.test.ts` 三檔期望值不改。docs：`multi-remote-profiles.md` keep-alive 段加一行。PLAN-072 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1047 — PLAN-072 #2：wsl-keepalive 關機結束碼

## 背景

T1042 / T1043：每次 Windows 關機（含 12-03 17:15 電源鍵）時，wsl.exe 被系統以 `0x40010004` 結束，BAT 記 `[ERROR] [wsl-keepalive] holder … ended unexpectedly` 並排 2 s 後重啟；這不是錯誤，卻讓每週日誌清查每次都看到 ERROR。使用者 U-127：A（D685）。

## 驗收

- [ ] `0x40010004` → 一般 LOG＋延後 30 s 重啟；延遲中停用 / `stopAll` 不重啟
- [ ] 其他結束碼行為不變；〈相關通過案例〉
- [ ] 測試、unit / build / 兩個 typecheck；docs 一行

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE
- **session_id**：a6d612ad-4ceb-4a66-89b2-50151ce0e9b0
- **branch**：`ct/T1047`
- **base_sha**：`8a7881d243042b17cbc4d044f06856f8dd9edd23`
- **validated_sha**：`f92db4e7be552ea9ea1ed0380c8ec2206c62614b`
- **head_sha**：`f92db4e7be552ea9ea1ed0380c8ec2206c62614b`（= validated_sha；閘門先在未提交的工作樹跑過一次，提交後在 HEAD 全部重跑）

### 落點檢查

- **結果**：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 下 → PASS
- C-3：`electron/wsl-keepalive.ts`、`electron/__tests__/`、`docs/agent-guide/multi-remote-profiles.md` 皆存在 → PASS
- C-2：工單無 `branch` 欄位，略過
- `CT_HOME`：`D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`；`CT_WORKTREE_BRANCH`：`ct/T1047`；`BAT_WORKSPACE_ID`：`cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`
- `CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`；`BAT_REMOTE_TOKEN` 已設定

### 結果摘要

- `electron/wsl-keepalive.ts`：模組頂新增 `SESSION_END_EXIT_CODE = 0x40010004`、`SESSION_END_RESTART_DELAY_MS = 30_000`（皆 export，附說明）。`exit` 事件把結束碼傳給 `handleEnd`；結束碼 = `0x40010004` 且 distro 仍要持有時，記一般等級 `[wsl-keepalive] holder for <distro> ended by session end (0x40010004)`，呼叫 `scheduleRestart(distro, holder, SESSION_END_RESTART_DELAY_MS)`，不記 ERROR。
- `scheduleRestart` 多一個選用參數 `delayOverride`，只換掉延遲秒數；次數、穩定重設（`stableMs`）、放棄上限照舊套用（理由：連續、執行時間很短的 `0x40010004` 不是關機情境，仍需上限避免每 30 s 一次的無限迴圈）。重啟 timer 內原有的 `holders.get(distro) !== holder || !enabled || !wanted(distro)` 檢查不動，所以延遲期間 `stopAll`、開關關閉、刪 profile 都不重啟。
- 其他結束碼、`error` 事件、spawn 例外：日誌等級、文字、延遲、次數逐字不變（`error` 事件結束碼為 `null`，不會走新分支）。
- 只看結束碼，不依賴 T1046 的 `session-end` 旗標。`holderSpawn`、`keepAliveProfileDistros`、`pin()`、`stopAll`、forced-kill 相關程式碼未改；日誌只多 distro 名與固定字串。
- docs：`docs/agent-guide/multi-remote-profiles.md` keep-alive 開關那一條之後加一行〈keep-alive holder 遇關機結束〉。

### 修改檔案

- `electron/wsl-keepalive.ts`（+27 / −6）
- `electron/__tests__/wsl-keepalive-session-end.test.ts`（新增，6 案）
- `docs/agent-guide/multi-remote-profiles.md`（+1 行）

### 驗證

- `npm ci`（worktree）：完成；結尾 `electron-winstaller` install script 被擋屬預期（CLAUDE.md「npm 12 install scripts」）。
- 新測試 `wsl-keepalive-session-end.test.ts` 6 案：常數值；`0x40010004` → 無 ERROR、一般 LOG、`restarting … in 30000ms`、100 ms（原第一步退避）時未重啟、30 s 時重啟；延遲期間 `stopAll` → 不重啟；延遲期間開關關閉（`keepAliveProfileDistros` 的 `wslKeepAlive: false` 再 `sync`）→ 不重啟；結束碼 `1` → 照舊 ERROR 原文＋100 ms 重啟；執行 ≥ `stableMs` 後的 session end 重設次數（連 5 次不放棄）；立即的 session end 仍在上限放棄。
- `npx vitest run electron/__tests__/wsl-keepalive`：Test Files 3 passed | 1 skipped，Tests 32 passed | 1 skipped。
- `npm run test:unit`（HEAD `f92db4e7`）：exit 0，Test Files 578 passed | 2 skipped (580)，Tests 10204 passed | 43 skipped (10247)。（提交前同內容的工作樹跑一次為 10199 passed | 48 skipped；skip 數隨環境條件型測試變動，無失敗。）
- `npx vite build`：exit 0。
- `npm run typecheck`：exit 0（= 0）；`npm run typecheck:electron`：exit 0（= 0）。

### 相關通過案例判定

- `wsl-keepalive.test.ts`、`wsl-keepalive-forced-kill.test.ts`、`wsl-keepalive-profile-toggle.test.ts` 三檔未修改，期望值不變，全數通過（forced-kill 實機案依原條件 skip）。既有案例都以結束碼 `1` 或 `error` 事件結束，不受新分支影響。

### 提交

- 產品：`f92db4e7` on `ct/T1047`（`git add` 明確路徑）；未 push、未建 tag、未觸發 workflow。
- 工單：本檔以 `git -C "$CT_HOME" commit --only` 提交。
- 收單前 `git -C "$CT_WORKTREE" status --porcelain` 為空。

### 遭遇問題

- 無。

### 互動紀錄

- 無（未向塔台提問；未讀到塔台補充段落）。

### 後續建議

- PLAN-072 由塔台更新（工單指示）。
