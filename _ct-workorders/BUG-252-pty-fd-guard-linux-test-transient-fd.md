---
schema_version: 1
schema_kind: bug
id: BUG-252
title: "`pty-spawn-fd-guard-linux.test.ts`「two shells…」把讀取當下才關掉的暫時 fd 算成繼承的 fd，CI 偶發失敗（擋發版）"
status: CLOSED
severity: low
reproducibility: "CI `pre-release.yml` run `46342010826` attempt 1（ubuntu，`v0.8.2-pre.1`）1 次；本版沒有改 Linux PTY 程式"
created_at: "2026-11-30T10:42:54+08:00"
updated_at: "2026-11-30T14:22:56+08:00"
closed_at: "2026-11-30T14:22:56+08:00"
closed_reason: "交付版 v0.8.2-pre.2 pre-release run 46362735876 的 CI Test gate 第一次即全綠（D659）"
impact:
  - unit-tests
  - ci-test-gate
links:
  discovered_in: "pre-release `46342010826` tests / unit-tests"
  related: [T0806, BUG-205, BUG-251]
---
# BUG-252 — Linux fd 守門測試偶發把暫時 fd 當成繼承

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟢 low（測試判斷問題；產品行為無已知問題，但 CI Test gate 遇到會擋發版） |
| 可重現 | CI 偶發 1 次 |
| **狀態** | 🚫 CLOSED（交付版 v0.8.2-pre.2 pre-release run 46362735876 的 CI Test gate 第一次即全綠（D659）） |
| 回報者 | 塔台（2026-11-30 發 `0.8.2-pre.1` 時） |

## 現象

- `electron/__tests__/pty-spawn-fd-guard-linux.test.ts`「two shells: neither holds a pty master or any other inherited fd; pid and argv are the shell」：`AssertionError: shell b … fds: [0,1,2 → /dev/pts/1]: expected [ { fd: 3, target: '' } ] to deeply equal []`。
- 同一個訊息裡先算的 `fdsOf(pid)` 只有 0–2，緊接著的 `extraOf()` 卻多了 `fd 3`，`target` 為空（`fdsOf` 的 `readlinkSync` 失敗 = 讀到時已關閉，見 `fdsOf` 註解 `closed meanwhile`）。也就是 login shell（`bash -l -i`）讀 profile 時短暫開的 fd，不是繼承的 fd（繼承的不會消失、`readlink` 也讀得到）。
- 預期：測試只把 `readlink` 讀得到、而且持續存在的 fd 當成繼承；已關閉的暫時 fd 不算。

## 修正（T1033）

- `45df8748`（`ct/T1033`，待塔台合併）：只改 `electron/__tests__/pty-spawn-fd-guard-linux.test.ts`。`readlink` 失敗的 fd 記 `null` 不算；只把隔 200 ms 兩次取樣都在、目標讀得到且相同的 fd 當成多出來的 fd；斷言與錯誤訊息用同一組取樣。新增純函式測試與 Linux 負向測試（子程序真的繼承的 fd 仍會被回報）。產品 fd guard、`ALLOWED_FDS` 不變。
- 驗證：WSL Ubuntu-24.04 該檔 25 / 25、完整 unit exit 0；未提交對照（guard 改成不包裝）時仍抓到 shell b 的 `fd 22 → /dev/ptmx`。細節見 T1033 回報區。

## 處置

- 塔台判定與本版無關（`v0.8.1-pre.9..main` 沒有改 `electron/pty-spawn-fd-guard.ts` / `pty-manager.ts` 的 Linux 路徑）→ `gh run rerun --failed`（attempt 2）；開本單，下一批修正時與 BUG-251 一起開工單（D632）。

- 2026-11-30 14:22：交付版 v0.8.2-pre.2 pre-release run 46362735876 的 CI Test gate 第一次即全綠（D659） → CLOSED。