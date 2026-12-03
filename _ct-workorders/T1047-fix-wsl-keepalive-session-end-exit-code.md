---
schema_version: 1
schema_kind: workorder
id: T1047
title: "PLAN-072 #2：wsl-keepalive 遇關機結束碼 0x40010004 改記 LOG 並延後重啟，不再記 ERROR"
type: implementation
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-12-03T17:30:04+08:00"
updated_at: "2026-12-03T17:30:04+08:00"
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
