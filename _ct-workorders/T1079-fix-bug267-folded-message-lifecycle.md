---
schema_version: 1
schema_kind: workorder
id: T1079
title: "查修 BUG-267：Claude 面板併入同一回合的訊息只有 `queued` / `started`、沒有 `completed`（內嵌 CLI 2.1.331）"
type: bugfix
status: DONE
repo: better-agent-terminal
priority: P3
sizing: S
isolation: worktree
created_at: "2026-12-09T07:55:05+08:00"
started_at: "2026-12-09T07:56:44+08:00"
updated_at: "2026-12-09T08:09:19+08:00"
completed_at: "2026-12-09T08:09:19+08:00"
session_ids:
  - "1cd83819-ba3e-438a-b89f-64adc70ec6e6"
depends_on: []
related:
  - "BUG-267（T1076〈遭遇問題〉2）；T0815（主回合中送出排進同一個 query，D259）、T0819；T0891（內嵌 CLI 升到 2.1.331）"
  - "CLAUDE.md「Sub-agent / Active Tasks Tracking」節〈主回合中送出排進同一個 query〉；docs `docs/agent-guide/claude-agent-sdk-cli.md`「Claude 面板：主回合中送出排進同一個 query」"
  - "重現：`e2e/v072-pre6-claude-panel.spec.ts` ⑥b（約第 603 行）；單元測試 `electron/__tests__/claude-send-during-turn.test.ts`"
affects_files:
  - electron/claude-agent-manager.ts
  - electron/__tests__/claude-send-during-turn.test.ts
  - e2e/v072-pre6-claude-panel.spec.ts
  - docs/agent-guide/claude-agent-sdk-cli.md
  - _ct-workorders/T1079-fix-bug267-folded-message-lifecycle.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 先查清楚再改：CLI 2.1.331 對併入同一回合的訊息到底送哪些 `command_lifecycle`（有沒有 `completed`、是否在 `result` 之後才送），以及 `pendingSends` 在這種情況會不會殘留（下一則訊息、取消、Esc、resume 是否受影響）。回報區寫明證據。"
  - "🔴 依結論處理：產品真有殘留或錯誤 → 修 `electron/claude-agent-manager.ts`（`onCommandLifecycle` / `pendingSends` 的清除條件）並加單元測試；只是 spec 期望過時 → 只改 ⑥b 的斷言（改驗使用者可見行為與實際回執），寫明理由。🔴 T0815 的不變式不變：不 abort、不另開 query、同一則不送兩次（uuid 去重）、Esc 先取消待送再 interrupt。"
  - "🔴 只用 fake API 與隔離實例；不用真的 API 金鑰、不碰使用者正在用的 BAT。改 `electron/**` → `npm run typecheck:electron` = 0；`npm run test:unit` 全過。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1079 — 查修 BUG-267：併入訊息的 lifecycle 回執

## 背景

T1076 跑 `e2e/v072-pre6-claude-panel.spec.ts` ⑥b（權限卡等待時送出 → 按「是」→ 訊息併入同一回合）：使用者可見行為全部正確，但斷言該訊息的 `command_lifecycle` 含 `completed` 失敗（實際 `["queued","started"]`，2 / 2）。上次全綠是 CLI 2.1.316（T0815 / T0819）；T0891 升 2.1.331 後沒再跑。細節見 BUG-267。

## 任務

1. 以 fake API e2e（必要時加診斷）確認 2.1.331 對併入訊息的實際回執序列與時序；確認 `pendingSends` 是否殘留、是否影響後續送出 / 取消 / Esc。
2. 依結論修產品或改 spec（見 memory_overrides 第 2 點）。
3. 跑 `v072-pre6-claude-panel.spec.ts` 全部案例 2 次、`claude-send-during-turn.test.ts`，記結果。
4. 必要時更新 docs 對應段落；commit 到 `ct/T1079`。

## 驗收

- 回報區有：回執序列證據、`pendingSends` 是否殘留的結論、採取的處理與理由。
- ⑥b 通過，其他案例不回歸（2 次）；typecheck 0；`test:unit` 全過（記數量）。

---

## 回報區

### 完成狀態

- **狀態**：DONE（BUG-267 → 可改 FIXED：原因是 spec 的讀取競態，不是 CLI 少送、也不是產品殘留；只改 ⑥b 的等待方式，產品程式不動）
- **session_id**：1cd83819-ba3e-438a-b89f-64adc70ec6e6
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/`；C-3 `affects_files` 4 個產品檔都存在；C-2 無 `branch` 欄位。`CT_HOME` = 主 checkout，`CT_WORKTREE_BRANCH` = `ct/T1079`，`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）。
- **環境**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；worktree 先 `npm ci`（exit 0）、`npx vite build`（exit 0）；內嵌 CLI `@anthropic-ai/claude-code` 2.1.331、SDK 0.3.331。

### 產出摘要

**1. 回執序列證據（任務 1）**

- CLI 2.1.331 二進位內的 `command_lifecycle` schema 說明（原文摘錄）：「`'completed'` means the consuming turn ended, not that the result frame was delivered. Ordering relative to the result frame is per-path: a command that starts a fresh turn emits 'completed' AFTER that turn's result frame (later still when the result is held back for background tasks); a command folded into an already-in-flight turn emits 'completed' BEFORE that turn's result frame.」另列例外：「a turn that fails by throwing can leave 'started' without a terminal state」。
- 假 API e2e 實測（隔離實例、暫存 HOME、不連外、不耗 token），⑥b 加暫時診斷，BAT 日誌時間戳：

  | 次 | `queued` | `started` | `completed` | `result` | ⑥b settled 條件首次成立 |
  |---|---|---|---|---|---|
  | 診斷 1（uuid `5db5096a`） | 00:02:53.749 | 00:02:54.230 | 00:02:54.342 | 00:02:54.343 | （未量） |
  | 診斷 2（uuid `dcd81604`） | 00:04:27.640 | 00:04:28.239 | 00:04:28.339 | 00:04:28.343 | **00:04:28.307**（10 ms 輪詢量測） |

  15 秒後再讀日誌，回執沒有再增加（沒有第二個 `completed`、沒有其他狀態）。2.1.331 對折入的訊息**有送** `completed`，而且在 `result` 之前，與 schema 一致。
- **根因**：⑥b 的 settled 條件是「面板出現串流的 `fold done` 文字＋待送提示消失」。提示在 `started` 時就消失、`fold done` 是 `result` 前的串流文字，兩者都早於 `completed` 寫進日誌；spec settled 後**立刻**讀日誌。診斷 2 量到 settled 成立比 `completed` 落盤早 32 ms；`expect.poll` 的檢查若落在這個空窗，就只讀到 `["queued","started"]`（T1076 兩次都落在空窗內，本單這幾次沒落到）。不是 2.1.316 → 2.1.331 的行為改變。

**2. `pendingSends` 是否殘留（任務 1）**：不殘留。`started` 的項目由下一個 `result` 刪除（`processMessage` 的 result 分支：`answered++` 迴圈），`completed` / `cancelled` 只是更早刪；`completed` 在 `result` 之後才到 → 找不到項目、忽略；沒有 `completed` → `result` 照樣刪；回合 throw 沒有 `result` → `runQuery` finally 刪掉該 generator 的所有項目。待送數（`waitingSendCount`）與 `turnIdle` 只看 `sending` / `queued` / `started`，下一則送出、取消、Esc 都不受影響。新增 2 個單元測試鎖住（見下）。

**3. 處置與理由（任務 2）**：依 memory_overrides 第 2 點走「只改 spec」：產品沒有殘留或錯誤，CLI 回執也正確，問題只是 spec 讀太早。⑥b 改成 `expect.poll` 等日誌出現該訊息的 `completed`（15 s 上限）再斷言 `['queued','started','completed']`，**保留**原斷言的嚴格度（2.1.331 真的不送時仍會失敗）；lifecycle log 行移到等待之後。T0815 不變式未動（產品程式 0 行變更）。

**4. 變更檔案**（commit `6a72ff28`，分支 `ct/T1079`）
- `e2e/v072-pre6-claude-panel.spec.ts`：⑥b 等 `completed` 再斷言（附原因註解）。
- `electron/__tests__/claude-send-during-turn.test.ts`：折入情境既有測試加 `pendingSends.size === 0`；新增 2 項（`completed` 在 `result` 之後 / 完全沒有 `completed`）：`result` 後 `pendingSends` 為空、待送清單為空，下一則送出照常以新 uuid 追蹤、不 abort、不另開 query。
- `docs/agent-guide/claude-agent-sdk-cli.md`「Claude 面板：主回合中送出排進同一個 query」：補 2.1.331 的終止回執時序、「不依賴 `completed`」不變式、實測時序；驗證段改 30 項並說明 ⑥b 的等待。
- `electron/claude-agent-manager.ts`：**未修改**（列在 affects_files，查證後不需改）。

**5. 驗證（任務 3）**（以 `head_sha` 執行）
- `e2e/v072-pre6-claude-panel.spec.ts` 全部案例 × 2：兩次都 `2 passed`（37.6–38.1 s），① ② ③ ④ ⑤ ⑥ ⑥b ⑦ ⑦b ⑦c ⑦d ⑦e ⑦f ⑧ ⑨ ⑩ ⑪ ⑫ 全 PASS；⑥b lifecycle 兩次皆 `["queued","started","completed"]`（uuid `7e2f4f49` / `fc4bbeb8`）。
- `electron/__tests__/claude-send-during-turn.test.ts`：30 / 30 passed。
- `npm run typecheck:electron` = 0（改前基線也是 0）。
- `npm run test:unit`：Test Files 612 passed / 2 skipped（614）；Tests 10965 passed / 44 skipped（11009）；exit 0。
- 證據分道：原始碼（CLI schema）＋ e2e 假 API 實測 ＋ 單元測試；未做真實模型、安裝版驗證（本單不需要）。

### 互動紀錄

- [07:56] 開工；yolo、`CT_INTERACTIVE=0`；未向塔台提問（範圍內可依工單 memory_overrides 第 2 點自行判定）。
- [08:02] 診斷 1：⑥b 通過，`completed` 在 `result` 前 1 ms → 懷疑讀取時機。
- [08:04] 診斷 2：10 ms 輪詢量到 settled 條件比 `completed` 落盤早 32 ms，確認競態；移除暫時診斷，改 spec。

### Renew 歷程

（無）

### 遭遇問題

- 本機（本單 4 次執行）沒有重現 T1076 的失敗：空窗只有約 30–100 ms（`started` → `completed`），能否落入取決於 `expect.poll` 的檢查時點與機器負載；以時間戳量測證明空窗存在，未刻意製造失敗。修正後的等待不依賴時點。
- 建議塔台：BUG-267 可依 R-G003 改 `FIXED`（修正 commit `6a72ff28`），合併回 `main` 後下次跑這份 spec 即可 `CLOSED`；產品無變更，不影響任何已驗收功能。

### 隔離分支證據（僅 `isolation: worktree` 工單，v5.3.0+）

- **branch**：`ct/T1079`
- **base_sha**：`08bb6a159e072f66c60df67322ea56dc1f3ad97d`
- **validated_sha**：`6a72ff283518a17cf6d32e5e9e99e56f607c8121`
- **head_sha**：`6a72ff283518a17cf6d32e5e9e99e56f607c8121`
- 收尾時 `git -C "$CT_WORKTREE" status --porcelain` 為空。

### 回報時間

- 2026-12-09T08:08:45+08:00
