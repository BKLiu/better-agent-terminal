---
schema_version: 1
schema_kind: workorder
id: T1033
title: "修 BUG-252：`pty-spawn-fd-guard-linux.test.ts`「two shells…」把讀取當下已關閉的暫時 fd 算成繼承（CI 偶發）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T13:24:35+08:00"
updated_at: "2026-11-30T13:26:18+08:00"
started_at: "2026-11-30T13:26:18+08:00"
session_ids: []
depends_on: []
related:
  - "BUG-252；pre-release `46342010826` attempt 1 失敗紀錄（`shell b … fds: [0,1,2]: expected [ { fd: 3, target: '' } ] to deeply equal []`）；T0806 / BUG-205（Linux PTY 只保留 fd 0–2、`guardPtySpawnFds`）；D632 / D654"
affects_files:
  - electron/__tests__/pty-spawn-fd-guard-linux.test.ts
  - electron/__tests__/helpers/
  - _ct-workorders/T1033-fix-bug252-fd-guard-linux-test-transient-fd.md
  - _ct-workorders/BUG-252-pty-fd-guard-linux-test-transient-fd.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1033` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-252（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1032（BUG-251，Windows 測試）同時在跑，不要改它的檔。"
  - "🔴 修法（只改測試判斷，不改產品）：`fdsOf` 的 `readlinkSync` 失敗代表讀到時 fd 已關閉（login shell 讀 profile 的暫時 fd），不是繼承的 fd。改成：只把 `readlink` 讀得到、而且在短時間內（例：再讀一次 / 多次取樣）仍然存在的 fd 當成「多出來的 fd」；繼承的 fd（pty master `/dev/ptmx`、主行程 / Terminal Server 的描述元）不會消失、`readlink` 一定讀得到，判斷力不能減弱。`expect` 的錯誤訊息要用同一次取樣的資料（失敗訊息裡 `fds` 與比對的清單一致）。🔴 不改 `electron/pty-spawn-fd-guard.ts` / `pty-manager.ts`；不放寬 `ALLOWED_FDS`、不跳過、不 retry 整個測試。"
  - "🔴 驗證：這是 Linux 測試（`describe.runIf(RUN)`），Windows 上會略過。在本機 WSL（`Ubuntu-24.04` 已安裝）實際跑：把 worktree 複製或以 git 取到 WSL 的 Linux 檔案系統（例 `~/t1033`，不要直接在 `/mnt/d` 上 `npm ci`），`npm ci` 後跑該檔 ≥ 20 次＋完整 `npm run test:unit` 1 次（附數字）；並用一個故意留下繼承 fd 的負向對照（例：測試內暫時以不經 guard 的方式 spawn，或注入一個長存的 fd）證明修正後仍會抓到真的繼承 fd（對照碼不 commit，或寫成正式的負向測試）。WSL 跑完刪掉複製的資料夾。若 WSL 不能用（例：沒有 node / 編不了 node-pty）→ 寫明原因，改以 Windows 上的純函式單元測試覆蓋判斷邏輯，並在回報區建議以 CI `tests.yml` 驗證，狀態照實寫。Windows worktree 另跑：`npm ci`、完整 `npm run test:unit`（附數字）、`npx vite build` exit 0、`npm run typecheck` = 0、`npm run typecheck:electron` = 0。"
  - "🔴 不回歸（R-G003）：T0806 / T0807 / T0816 的 Linux 測試（`pty-spawn-fd-guard*.test.ts`、`child-process-fd-guard-linux.test.ts`）在 WSL 一起跑、逐一核對，回報區列〈相關通過案例〉。BUG-252 修好 → FIXED 附 commit；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）：WSL 路徑寫 `/home/<使用者>`。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1033 — 修 BUG-252：Linux fd 守門測試把暫時 fd 算成繼承

## 背景

`v0.8.2-pre.1` 發版時 CI 測試關卡第一次失敗：`pty-spawn-fd-guard-linux.test.ts` 把 `readlink` 失敗（讀到時已關閉）的暫時 `fd 3` 算成繼承的 fd（同一則訊息裡先算的清單只有 0–2）。使用者要求發下一版前先修掉（D654）。

## 範圍

- 只改測試判斷：忽略讀取當下已關閉的暫時 fd、保持抓真繼承 fd 的能力；WSL 實測。

## 不做

- 改產品的 fd guard；放寬允許清單；跳過 / retry；發版。

## 驗收

- [ ] 修正說明與負向對照（仍抓得到真的繼承 fd）
- [ ] WSL：該檔 ≥ 20 次＋完整 unit 1 次（或寫明 WSL 不可行與替代驗證）；Windows：unit / build / 兩個 typecheck；〈相關通過案例〉
- [ ] BUG-252 狀態

---

## 回報區

