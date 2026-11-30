---
schema_version: 1
schema_kind: workorder
id: T1020
title: "修 BUG-249：完整平行 `test:unit` 偶發 `ERR_STREAM_PUSH_AFTER_EOF`（headless 測試）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T09:03:39+08:00"
updated_at: "2026-11-30T09:06:39+08:00"
started_at: "2026-11-30T09:06:39+08:00"
session_ids:
  - "790d6b52-ee71-4275-8485-b89b1dff23f2"
depends_on: []
related:
  - "BUG-249；T1018 回報區〈驗收〉（`headless-helper-capability.test.ts` 最後一個測試）；T1015 回報區〈遭遇問題〉（`headless-orphan-pty.test.ts`）；T0986 回報區〈後續建議〉3；BUG-195 / T0786、BUG-199 / T0793（以前的測試逾時修法）；D618"
affects_files:
  - electron/remote/__tests__/
  - electron/__tests__/helpers/
  - electron/remote/
  - scripts/bat-server.mjs
  - vitest.setup.ts
  - _ct-workorders/T1020-fix-bug249-headless-test-push-after-eof.md
  - _ct-workorders/BUG-249-headless-tests-stream-push-after-eof.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1020` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-249（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。"
  - "🔴 先找原因：找出是哪個 stream 在 EOF 後被 `push`（測試裡起的 bat-server / headless server 子程序 stdout / stderr、socket、helper 程序的 pipe），寫進回報區〈原因〉並附證據（例：加暫時的 `process.on('uncaughtException')` 堆疊、`NODE_DEBUG=stream`、反覆跑完整套件或只跑 `electron/remote/__tests__/` 平行數次）。🔴 暫時診斷碼不得 commit。"
  - "🔴 修法：優先改測試的收尾（等子程序 / socket 真的關閉再結束、移除 listener、停止讀取後不再 push）；若原因在產品程式碼（`electron/remote/**` 或 `scripts/bat-server.mjs` 在 stop 之後仍 push），修產品端並說明影響。🔴 不得以吞掉錯誤、`dangerouslyIgnoreUnhandledErrors`、拉長 timeout、`retry` 或跳過測試的方式處理；不改其他測試的期望值。產品端若要改到 `affects_files` 以外的檔案，或改變 server stop / token registry 的行為 → 停下問塔台。"
  - "🔴 驗證：worktree `npm ci`；修正前先重現（附次數，例：完整套件 N 次中 M 次）；修正後同樣條件 0 次（完整 `npm run test:unit` 至少連跑 3 次全綠且沒有 unhandled error，附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。重現不了就照實回報證據與次數，BUG-249 狀態留給塔台。"
  - "🔴 不回歸（R-G003）：`headless-helper-capability.test.ts`、`headless-orphan-pty.test.ts` 與同目錄其他 headless 測試全部照舊通過；回報區列〈相關通過案例〉。"
  - "🔴 BUG 單：修好 → BUG-249 改 FIXED 並附 commit 與〈原因〉摘要（CI Test gate 綠後由塔台改 CLOSED）。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1020 — 修 BUG-249：headless 測試偶發 `ERR_STREAM_PUSH_AFTER_EOF`

## 背景

完整平行 `npm run test:unit` 已三次（T0986、T1015、T1018）出現 1 個 unhandled error `ERR_STREAM_PUSH_AFTER_EOF`，測試全過但 exit 1；單檔重跑皆通過。CI Test gate 遇到會擋發版。T1018 建議現在開單（D618）。

## 範圍

- 找出在 EOF 後被 push 的 stream；修測試收尾（必要時修產品端）；重現前後對照。

## 不做

- 吞錯誤、拉長 timeout、retry、跳過測試；其他測試；發版。

## 驗收

- [ ] 回報區〈原因〉（附證據）與修正前重現次數
- [ ] 修正後完整 `test:unit` 連跑 ≥ 3 次全綠、無 unhandled error；build / 兩個 typecheck 全綠；〈相關通過案例〉
- [ ] BUG-249 狀態

---

## 回報區

