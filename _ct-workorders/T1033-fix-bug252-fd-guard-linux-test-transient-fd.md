---
schema_version: 1
schema_kind: workorder
id: T1033
title: "修 BUG-252：`pty-spawn-fd-guard-linux.test.ts`「two shells…」把讀取當下已關閉的暫時 fd 算成繼承（CI 偶發）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T13:24:35+08:00"
updated_at: "2026-11-30T13:34:42+08:00"
completed_at: "2026-11-30T13:34:42+08:00"
started_at: "2026-11-30T13:26:18+08:00"
session_ids:
  - "da9e7ce9-4c4f-470f-abb7-d17605e0ebfe"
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

### 完成狀態

- **狀態**：DONE（BUG-252 → FIXED）
- **session_id**：da9e7ce9-4c4f-470f-abb7-d17605e0ebfe
- **branch**：`ct/T1033`
- **base_sha**：`e7f63c8ff64c8b5aed9d5d63752da16c854aa6b2`
- **validated_sha**：`45df8748a330b01f83f47d8ec259569b003bf8d6`
- **head_sha**：`45df8748a330b01f83f47d8ec259569b003bf8d6`（與 validated_sha 相同）
- **產品 commit**：`45df8748` test(T1033): BUG-252 fd guard Linux test ignores fds closed before readlink（只改 `electron/__tests__/pty-spawn-fd-guard-linux.test.ts`，+89 / −7）

### 落點檢查

- C-0：PASS（`repo: better-agent-terminal` = `basename "$CT_HOME"` = `better-agent-terminal`）
- C-1：PASS（工單在 `$CT_HOME/_ct-workorders/`）
- C-3：PASS（`electron/__tests__/pty-spawn-fd-guard-linux.test.ts` 存在）
- C-2：工單沒有 `branch` 欄位，不適用
- 證據：`CT_HOME` = 主 checkout、`CT_WORKTREE_BRANCH` = `ct/T1033`、`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`、`CT_MODE` = `yolo`、`CT_INTERACTIVE` = `0`、`BAT_REMOTE_TOKEN` 已設定

### 修正說明

原因：舊判斷 `extraOf()` 與錯誤訊息裡的 `fdsOf(pid)` 是兩次不同的取樣，而且 `readlinkSync` 失敗（fd 已關閉）時 `target` 記成 `''` 仍算進「多出來的 fd」。login shell（`bash -l -i`）讀 profile 時短暫開的 fd 3 剛好在 `extraOf()` 取樣時列得到、`readlink` 時已關閉 → CI 失敗訊息裡的清單只有 0–2、比對的清單卻有 `{ fd: 3, target: '' }`。

改法（只改測試）：

1. `fdsOf` 讀不到 `readlink` 時 `target` 記 `null`（= 讀到時已關閉）。
2. 新增 `persistentExtraFds(first, second, allowed)`：只回傳不在允許清單、兩次取樣都在、`target` 讀得到且相同的 fd。只出現在一次取樣、已關閉、或 fd 號碼被換成別的目標 → 都是暫時的，不算。
3. `sampleExtraFds(pid)`：隔 `FD_SAMPLE_GAP_MS` = 200 ms 取樣兩次；`expect` 與錯誤訊息用同一組取樣（`fds` 是第二次取樣，`extra` 由同兩次算出）。外層照舊最多等 5 s 讓暫時 fd 消失，逾時後再取一組取樣做斷言。
4. 繼承的 fd（pty master `/dev/ptmx`、主行程描述元）不會消失、`readlink` 讀得到 → 兩次取樣都在，照樣被抓到，判斷力不變。
5. 新增 `persistentExtraFds` 的純函式測試（所有平台都跑，4 個 case：CI 的 `target` 空 fd、只出現一次 / 換目標、真的繼承、允許清單），以及 Linux 正式負向測試「negative control (BUG-252)」：不經 guard 以 `child_process.spawn('/bin/sleep', …, { stdio: [..., fd] })` 讓子程序繼承一個長存 fd，斷言 `sampleExtraFds` 回報 `{ fd: 3, target: <檔案> }`。

不做：沒改 `electron/pty-spawn-fd-guard.ts` / `pty-manager.ts`；`ALLOWED_FDS` 不變；沒有 skip / retry。

### 負向對照（仍抓得到真的繼承 fd）

- 正式測試（已 commit）：上面第 5 點的 Linux 負向測試，WSL 每次都通過（= 抓得到）。
- 未提交對照（只在 WSL 副本，跑完還原並以 `cmp` 確認與 worktree 原檔相同）：把 `guardPtySpawnFds` 第 99 行改成一律不包裝 → 「two shells…」失敗：
  `AssertionError: shell b (pid …) fds: [{"fd":0,…},{"fd":1,…},{"fd":2,…},{"fd":22,"target":"/dev/ptmx"},{"fd":255,…}]: expected [ { fd: 22, target: '/dev/ptmx' } ] to deeply equal []`
  （錯誤訊息的 `fds` 與比對清單一致；修正後的判斷仍抓到 shell b 拿到 shell a 的 pty master。）

### 驗證

| 項目 | 環境 | 結果 |
|---|---|---|
| `pty-spawn-fd-guard-linux.test.ts` × 25 次 | WSL Ubuntu-24.04（Linux 檔案系統 `/home/<使用者>/t1033`，`npm ci`，node v26.13.0） | **25 / 25 通過**（每次 6 tests） |
| 完整 `npm run test:unit` × 1 | WSL | exit 0；Test Files 573 passed / 2 skipped；Tests **10122 passed** / 63 skipped |
| 完整 `npm run test:unit` 第 1 次 | Windows worktree | exit 1：`electron/remote/__tests__/headless-blocked-state-e2e.test.ts` 3 個失敗（與本單無關的檔；當時 WSL 完整 unit 與 `vite build` 同時在跑）。單獨重跑該檔 2 次皆 8 / 8 通過 |
| 完整 `npm run test:unit` 第 2 次（無並行負載） | Windows worktree | exit 0；Test Files 573 passed / 2 skipped；Tests **10142 passed** / 43 skipped |
| 該檔 | Windows | 4 passed / 2 skipped（純函式測試跑、Linux 測試略過） |
| `npx vite build` | Windows | exit 0 |
| `npm run typecheck` | Windows | 0 |
| `npm run typecheck:electron` | Windows | 0 |

WSL 複製資料夾與 log 已刪除（`~/t1033`、`~/t1033-*.log`），scratchpad 的 tar 也已刪。

### 相關通過案例

T0806 / T0807 / T0816 的 Linux 測試在 WSL 一起跑（`validated_sha` 內容）：

| 檔案 | 結果 | 判定 |
|---|---|---|
| `electron/__tests__/pty-spawn-fd-guard-linux.test.ts`（T0806） | 6 / 6 | 不變（原 1 個 case 判斷改寫、仍通過；新增 5 個） |
| `electron/__tests__/pty-spawn-fd-guard.test.ts`（T0806） | 18 / 18 | 不變（未改） |
| `electron/__tests__/child-process-fd-guard-linux.test.ts`（T0807） | 11 / 11 | 不變（未改） |
| `electron/__tests__/child-process-fd-guard.test.ts`（T0807） | 31 / 31 | 不變（未改） |
| `electron/__tests__/appimage-keepalive.test.ts`（T0816） | 12 / 12 | 不變（未改） |

產品程式沒有改動，沒有任何通過案例的預期結果改變。

### 遭遇問題

- Windows 第一次完整 unit 有 3 個 `headless-blocked-state-e2e.test.ts` 失敗（見驗證表）。該檔與本單改動無關，單獨重跑與無負載重跑皆通過，判斷為並行負載下的時間敏感偶發；不是 BUG-251（`exited-pty-release.test.ts`）。建議塔台留意是否要另開 BUG 追蹤（本單不處理）。

### 後續建議

- 合併後以 CI `tests.yml`（ubuntu）再確認一次。
- `_bug-tracker.md` 由塔台更新（BUG-252 → FIXED）。

### 互動紀錄

- [13:26] 開工（yolo、`CT_INTERACTIVE=0`），沒有向塔台提問。

