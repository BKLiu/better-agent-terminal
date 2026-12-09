---
schema_version: 1
schema_kind: workorder
id: T1080
title: "查修 BUG-268：Linux 驗收 t0806 在 reload 後被 Recovery 提示 hold（spec 跟上 T1006 或修回歸）"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-09T07:55:05+08:00"
started_at: "2026-12-09T07:56:47+08:00"
updated_at: "2026-12-09T08:01:06+08:00"
completed_at: "2026-12-09T08:01:06+08:00"
session_ids:
  - "966b7d15-c38e-462f-887d-688be4703e88"
depends_on: []
related:
  - "BUG-268（T1076〈遭遇問題〉1，linux-acceptance run `48186184181`）；T1006 / BUG-244（reload 從 `did-start-loading` 起 hold，re-probe 沒有 PTY 才放行）；T0806 / BUG-205（fd 繼承驗收 F1–F6）"
  - "CLAUDE.md「Recovery 提示期間的 `pty:create`」節〈View→Reload 後的「重新開始」〉；docs `docs/agent-guide/recovery-create-hold.md`、`docs/agent-guide/terminal-server-recovery.md`、`docs/agent-guide/linux-ci-acceptance.md`"
  - "reload 後回答 Recovery「保留」的寫法可參考 `e2e/t0993-open-agy-as-tower.spec.ts`、`e2e/t1075-acceptance-ui.spec.ts`"
affects_files:
  - e2e/linux/t0806-pty-fd-inheritance.spec.ts
  - e2e/linux/
  - docs/agent-guide/linux-ci-acceptance.md
  - _ct-workorders/T1080-fix-bug268-t0806-reload-recovery-hold.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 先判斷是「spec 沒跟上 T1006 的設計」還是「reload 後出現 Recovery 提示是回歸」：對照 T1006 的設計（reload 時有存活 PTY → hold 並提示，設計如此）與 t0806 的步驟。是設計如此 → 只改 spec（reload 後回答「保留」，或改用不需 reload 的方式讓分頁 B 出現），🔴 不改 t0806 F1–F6 的驗證內容。若判斷是產品回歸 → 不修產品，回報 `PARTIAL` 附證據，由塔台另開單。"
  - "🔴 不 push、不觸發 GitHub workflow（新 spec 要在 `linux-acceptance.yml` 跑需要推送，推送由塔台另問使用者）。本機能做的驗證：TypeScript 檢查 spec（若專案有涵蓋 e2e 的檢查方式）、在 Windows 上確認同一段 reload＋「保留」寫法在其他 spec 可行；不得動使用者的 WSL。回報區寫明：要在 CI 驗證需要哪個 workflow、哪些參數、是否支援指定 ref。"
  - "🔴 不改產品程式；不碰使用者正在用的 BAT。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1080 — 查修 BUG-268：t0806 的 reload 被 Recovery hold

## 背景

T1076 觸發 `linux-acceptance.yml`（`0.8.2-pre.9`）：t0806 在 ubuntu-22.04 / 24.04 × 2 次全部失敗，`timed out waiting for shell of e2e-t0806-b`，日誌 `[BUG-146] pty:create id=e2e-t0806-b held until the Recovery prompt is answered`。spec 以 `win.reload()` 讓分頁 B 出現；T1006（2026-11-29）起 reload 時有存活 PTY 會 hold 並等 Recovery 提示。t0806 最後一次 PASS 是 2026-11-27（T1006 之前）。細節見 BUG-268。

## 任務

1. 判斷 spec 過時或產品回歸（見 memory_overrides 第 1 點），寫明證據。
2. spec 過時 → 修 spec（reload 後回答「保留」或改不需 reload 的作法），F1–F6 驗證內容不變；順便檢查 `e2e/linux/` 其他 spec 是否也以 reload 開分頁、有同樣問題（列出，必要時一起修）。
3. 回報 CI 驗證方式（workflow、參數、能否指定 ref / 分支）。
4. commit 到 `ct/T1080`。

## 驗收

- 回報區有判斷與證據；修改只在 `e2e/linux/`（與必要的 docs）；F1–F6 斷言不變。
- 列出 CI 驗證需要的步驟，供塔台問使用者是否推送。

---

## 回報區

### 完成狀態

- **狀態**：DONE（判定 spec 過時、已修 spec；F1–F6 斷言不變；CI 實跑待塔台問使用者是否推送）
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/`；C-3 `affects_files` 皆存在；C-2 工單無 `branch` 欄。`CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1080`，`BAT_WORKSPACE_ID` 已設定（僅記錄）。
- **模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；未向塔台提問。
- **session_id**：966b7d15-c38e-462f-887d-688be4703e88

### 產出摘要

**1. 判斷：spec 過時（沒跟上 T1006 的設計），不是產品回歸。**

證據：
- `electron/main.ts` 第一個視窗的 `did-finish-load`：reload 後（`pendingRecovery` 為空、非 holder 接回的第一次載入）re-probe Terminal Server，有存活 PTY 就設 `pendingRecovery` 並送 `terminal-server:recovery-available`。註解標 T0110 / T0111：**reload 後跳 Recovery 提示在 T1006 之前就存在**，t0806 一直沒回答它。
- T1006（`bfa40ad2`）新增的是 `did-start-loading` 起的 `holdCreates('reload: probing …')`，re-probe 有 PTY 就保持 hold 直到提示回答（`docs/agent-guide/terminal-server-recovery.md`〈Recovery「重新開始」不是當機〉第 3 點、`recovery-create-hold.md`〈View→Reload 後的提示〉、CLAUDE.md「Recovery 提示期間的 `pty:create`」節）。這是刻意設計：不 hold 時「重新開始」後分頁沒有 shell（BUG-244）。
- T1006 前 B 的 `pty:create` 約在 re-probe 後 110 ms 到、沒被擋 → B 照樣建立、提示留在畫面上沒人管；T1006 後 B 被 hold → `timed out waiting for shell of e2e-t0806-b`，與 BUG-268 日誌 `[BUG-146] pty:create id=e2e-t0806-b held until the Recovery prompt is answered` 一致。t0806 最後一次 PASS（2026-11-27）在 T1006（2026-11-29）之前。
- Windows 隔離實例實跑（暫時 spec，未 commit，見〈驗證〉）：與 t0806 相同的 save＋reload 流程，不回答 → B 15 s 內沒建立且記 `held`（重現 BUG-268）；回答「保留」→ A `pty:create SKIP (idempotent)`、同一 pid，B `server spawned PTY` 在同一個 server 上。產品行為符合 T1006 文件。

**2. 修改（只在 `e2e/linux/` 與 docs）**

- `e2e/linux/t0806-pty-fd-inheritance.spec.ts`：`save(terminals, running?)` 多一個參數；已有分頁在跑時，reload 後等 `.recovery-prompt-dialog` 出現（30 s）、按 `.recovery-prompt-actions .btn-primary`（「保留」，與 F6 開頭及 `e2e/t0993-open-agy-as-tower.spec.ts` 同一個按鈕）、等 overlay 消失，回傳一行證據。呼叫點：F1 加分頁 B、F6 加分頁 C 都傳 `TERM_A`，證據行加進該列的 evidence。F1 第一次 save（尚無分頁）不變。檔頭註解補一行說明。🔴 F1–F6 的判定式、`judgeShell` / `settledShell`、最後的 `toEqual([...PASS])` 都沒改。
- `docs/agent-guide/linux-ci-acceptance.md`〈已知限制與陷阱〉：新增一條「以 `win.reload()` 讓新分頁出現且已有分頁在跑時要回答 Recovery 提示」。
- 盤點 `e2e/linux/` 其他 reload：`t0797`（298 行）、`t0807`（142 行）、`t0816`（262 行，launch 1）、`t0961`（135 行）都是剛啟動、還沒有任何分頁時的第一次 reload → re-probe 沒有 PTY → `releaseCreates('reload: no Recovery prompt')`，不受影響，不需修改（T1076 那次 run 也只有 t0806 失敗）。

**3. 驗證**

| 證據分道 | 結果 |
|---|---|
| 型別檢查（docs 驗證清單第 1 點）`npx tsc --noEmit --skipLibCheck --strict --target ES2022 --module esnext --moduleResolution bundler --types node --esModuleInterop e2e/linux/*.ts`（TypeScript 5.9.3） | exit 0（修改後、commit 前一次；commit 後在 `ef35f9af` 再跑一次，exit 0） |
| `npx playwright test e2e/linux/ --list` | `Total: 5 tests in 5 files`，exit 0（Windows 上執行時 spec 本身 skip） |
| Windows 執行期（`npx vite build` 後，隔離實例 `launchIsolated`，暫時 spec `e2e/zz-t1080-scratch.spec.ts`，跑完刪除） | 2 passed（19.3 s）。unanswered：提示出現、15 s 後 B 無 PTY、日誌有 `pty:create id=e2e-t1080-b held`；keep：`[BUG-146] pty:create released (Terminal Server PTY list): 2 held create(s) [a, b]`、`pty:create SKIP (idempotent) id=e2e-t1080-a`、`server spawned PTY e2e-t1080-b`，A pid 24896 不變。兩次的 Terminal Server 與 runtime userData 都已清掉 |
| Linux 實跑（t0806 本身） | 未跑：不得 push / 觸發 workflow、不得動使用者的 WSL（memory_overrides 第 2 點） |

本機 worktree 沒有 `node_modules`：驗證時以 junction 暫時指向主 checkout 的 `node_modules`（只讀，不安裝、不改），跑完以 `rmdir` 移除 junction；`dist/`、`dist-electron/`、`e2e-results/` 也已刪除，worktree `git status --porcelain --ignored` 為空。

**4. CI 驗證方式（供塔台問使用者是否推送）**

- workflow：`.github/workflows/linux-acceptance.yml`，只有 `workflow_dispatch`；輸入 `version`（必填，release tag `v<version>` 的 AppImage）或 `build_run_id`（desktop-build run 的 AppImage，有值時忽略 `version`）。
- checkout 不指定 ref → 用 dispatch 的 ref，所以**可以指定分支**：`--ref <分支>`（workflow 檔要已在預設分支上；T0798 以 `ct/T0798` 驗過）。本單沒改產品，AppImage 用現有 release 即可。
- 選項 A（合併前驗）：推送 `ct/T1080` 後
  `gh workflow run linux-acceptance.yml -R gowerlin/better-agent-terminal --ref ct/T1080 -f version=0.8.2-pre.9`
- 選項 B（合併後驗）：合併到 `main` 並推送後
  `gh workflow run linux-acceptance.yml -R gowerlin/better-agent-terminal -f version=0.8.2-pre.9`
- 看結果：`gh run list -R gowerlin/better-agent-terminal --workflow linux-acceptance.yml -L 3`；`t0806-report.md` 應為 F1–F6 全 PASS，F1 / F6 的證據各有一行 `reload with e2e-t0806-a running: Recovery prompt answered "keep" …`。22.04 / 24.04 各一個 job（`fail-fast: false`）。t0797 在 24.04 的 L1 PARTIAL（BUG-268〈相關觀察〉）與本單無關。

### 互動紀錄

- [07:56] 開工：讀工單、`_local-rules.md`、BUG-268；落點檢查 PASS。
- 讀 `electron/main.ts` reload 的 hold / re-probe 與 `terminal-server:recover`：判定 spec 過時（設計如此）。
- Windows 隔離實例暫時 spec 2 passed（重現 + 修正寫法；debug log 時間 2026-12-08T23:59:42Z）。
- [08:00] commit `ef35f9af`，在該 commit 重跑 tsc = 0（系統時間 08:00:25）。
- 塔台補充檢查（驗證前、commit 前、填報告前）：無新段落。

### Renew 歷程

（無）

### 遭遇問題

- 第一次在 commit 後重跑 tsc 時，PowerShell 把檔案清單當成一個參數（TS6053），改用 bash；另一次 `cmd //c mklink` 沒建立 junction，`npx tsc` 跑到全域較新的 TypeScript（TS5112）。以 PowerShell 建 junction、確認版本 5.9.3 後重跑 = 0。都是驗證指令本身的問題，與修改無關。
- F6 的 reload 發生在 PtyManager 以 TCP 接回 server 之後（非 IPC）：「保留」走 `reconnectKeptTerminalServer` → `connectToServer` 會先 destroy 舊 socket 再連（T0111，舊 socket 的 close 不觸發 recovery）。只以讀程式確認，Windows 實跑涵蓋的是 IPC 路徑；Linux CI 實跑時 F6 會驗到 TCP 路徑。

### 隔離分支證據（僅 `isolation: worktree` 工單，v5.3.0+）

- **branch**：`ct/T1080`
- **base_sha**：`08bb6a159e072f66c60df67322ea56dc1f3ad97d`
- **validated_sha**：`ef35f9af9cd5fc12bdb11f46776f168dcf64a5de`（tsc 在此 commit 重跑；Windows 執行期驗證與 `--list` 在 commit 前的同一份工作樹內容上執行）
- **head_sha**：`ef35f9af9cd5fc12bdb11f46776f168dcf64a5de`
- 產品 commit：`ef35f9af` test(e2e): t0806 answers the Recovery prompt after a reload with a running tab (T1080, BUG-268)
- worktree `git status --porcelain` 為空

### 回報時間

- 2026-12-09T08:01:06+08:00
