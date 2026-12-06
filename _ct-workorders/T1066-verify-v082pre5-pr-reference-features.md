---
schema_version: 1
schema_kind: workorder
id: T1066
title: "自動化驗收：v0.8.2-pre.5 塔台自動換新對話 e2e（#25 C，取代真人驗收）＋既有 e2e t0787 / t1055 / v072（BUG-241）"
type: verification
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-07T00:01:23+08:00"
started_at: "2026-12-07T00:13:55+08:00"
updated_at: "2026-12-07T00:36:47+08:00"
completed_at: "2026-12-07T00:36:47+08:00"
session_ids:
  - "5ada32df-4d89-4350-be98-0b8a971ab29b"
depends_on: []
related:
  - "T1051〈六〉拆單 C；T1053（主機端＋helper）、T1064（畫面）、T1055（連結點擊）；`v0.8.2-pre.5`（D728）；使用者裁示：略過真人驗收，能自動化的自動化，其他略過（D731）"
  - "設計依據：`docs/agent-guide/tower-new-conversation.md`〈介面契約〉〈狀態機〉〈取消來源〉〈swap hold 與放行、停滯出口〉〈畫面〉〈日誌〉〈驗證〉"
  - "可沿用的 e2e 基礎：`e2e/t0787-notify-into-blocked-tower.spec.ts`（隔離 BAT＋內嵌 claude＋`fixtures/fake-anthropic-api.ts`、真派工的 Worker PTY 跑 `bat-notify.mjs`）、`e2e/fixtures/electron-isolation.ts`、`helper-job-runner.mjs` / `notify-job-runner.mjs`；單元 / headless：`electron/remote/__tests__/headless-new-conversation-e2e.test.ts`"
  - "BUG-241（e2e t0787 ⑤ 斷言，T0997 `f6d09883` 已在 `main`）"
affects_files:
  - e2e/t1066-tower-new-conversation.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1066-verify-v082pre5-pr-reference-features.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增測試：新 spec `e2e/t1066-tower-new-conversation.spec.ts`，必要時在 `e2e/fixtures/` 加檔或做相加式擴充（🔴 不改既有 fixture 的行為，既有 spec 照跑要過）。不改產品程式（`src/`、`electron/`、`scripts/`）。發現產品問題 → 不修，回報區列證據（重現步驟、日誌摘錄），由塔台開 BUG。"
  - "🔴 只用隔離實例（`launchIsolated`）與 fake API（假金鑰、temp home、清掉繼承的 `ANTHROPIC_*` / `CLAUDE*` / `OPENAI_*` / `CODEX_*`，照 t0787）。🔴 不碰使用者正在用的 BAT、不呼叫使用者 BAT 的 helper、不用真的 API 金鑰、不跑 W6 / `build:dir`。"
  - "🔴 日誌與回報只記 BAT 自己的行與測試輸出摘要；不貼權杖、使用者路徑以外的個資。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。某案例做不出來（claude CLI 行為、時序無法控制）→ 寫明原因、標 SKIP，不卡整單；工單狀態寫 `DONE`，任一案例 FAIL 仍寫 `DONE` 並在回報區標 FAIL。"
---

# T1066 — 自動化驗收：塔台自動換新對話 e2e

## 背景

`v0.8.2-pre.5`（D728）已發佈。使用者裁示略過真人驗收（D731）：能自動化的自動化，做不到的略過。這張單把 #25 拆單 C 的實機項目改成隔離實例的 e2e，並跑既有 e2e。

CT 塔台在等「倒數中在塔台分頁打字會不會取消」的結果（N2），塔台收到回報後轉給 CT。

塔台已做：B1 2026-12-07 00:00 在使用者的 BAT 呼叫 `--new-conversation --now` → exit `11` `DISABLED`；`bat_whoami` `towerAutoNewConversation` = `enabled: false`、25 / 30 / 60（PASS）。

## 任務

1. worktree 內 `npm ci`、`npx vite build`。
2. 跑既有 e2e，各記通過 / 失敗 / skip：
   - `e2e/t0787-notify-into-blocked-tower.spec.ts`（BUG-241：⑤ 要過；codex 情境沒有可用 codex 時 skip，照實記）
   - `e2e/t1055-link-click-redraw.spec.ts`（T1065 時首跑偶發失敗一次；這次跑 3 次記結果）
   - `e2e/v072-pre6-terminal-links.spec.ts`
3. 新增 `e2e/t1066-tower-new-conversation.spec.ts`：隔離 BAT，塔台分頁是內嵌 claude（對 fake API），以 `--set-role tower --bat-contract 2` 宣告、hooks `ok`；helper 在塔台 PTY 內執行（塔台權杖）。案例：

| # | 案例 | 預期 |
|---|---|---|
| N1 | 設定關 | `--new-conversation --now` → exit `11`、stderr `new-conversation: DISABLED`；`bat_whoami` 有 `towerAutoNewConversation`（`enabled: false`、預設值） |
| N2 | 倒數中打字取消（CT 在等） | 開啟設定（Settings UI 或隔離 userData 的 `settings.json`）；`--now --countdown 30` → exit `0`、stdout 最後一行 `  new-conversation: scheduled (countdown 30s, source tower)`；再呼叫一次 → exit `13` `ALREADY_SCHEDULED`；回合結束後倒數橫幅出現（秒數遞減、有取消鈕）、縮圖 🔄 與秒數覆蓋層；在塔台 xterm 打一個可見字元 → 橫幅消失、日誌 `[tower-new-conv] ended … user-input`、沒有送 `/clear`（fake API 沒收到 `/clear` 後的新 session；PTY 沒出現 `/clear`） |
| N3 | 取消鈕 | 排程後點橫幅「取消」→ `ended … user-cancel`；焦點仍在原處 |
| N4 | 完整換新 | 隔離的 claude 設定目錄放兩個最小指令 / skill：`control-tower` 與 `control-tower-guide`（補全清單會同時列出）；`--now --countdown 5` → 依序 `sending /clear` → `clear confirmed`（新 session id）→ `sending launch command` → `launch command taken`；🔴 claude 實際執行的是 `control-tower`（fake API 收到的是 `control-tower` 內容的標記，不是 `-guide` 的）；fake API 對該回合回一個 Bash tool_use 執行 `--set-role tower --bat-contract 2` → `tower declared`、`[notify-hold] swap-hold on` → `off` |
| N5 | 換新期間 Worker 通知被保留 | N4 的同類流程中，在新塔台宣告前（fake API 延後回應）由真派工的 Worker PTY 送一則 `bat-notify --submit`：宣告前不送進塔台（「📨 待送」顯示原因「換新」）、宣告後才送出，fake API 收到該文字 |
| N6 | 停滯與「立即送出」 | 新塔台不宣告（fake API 回應不含 `--set-role`）：約 120 s 後 `stalled`、縮圖 `🔄!`、橫幅警告樣式；保留中的 Worker 通知旁出現「立即送出」，點下去後送出 |
| N7 | Worker 不能要求換新 | Worker PTY 執行 `--new-conversation --now` → exit `1`、stderr 含 `Forbidden` |
| N8 | 門檻設定（CT 的 T4） | 設定改 `contextThresholdPct` 40 → `bat_whoami` 回 40；填 `3`（範圍外）時 Settings 不存（有 UI 就驗 UI，否則驗主機讀到預設值） |

   - 新 spec 至少連跑 2 次，記每次結果與耗時。
   - 實作不了的部分（例如 claude 補全行為無法在隔離環境重現）寫原因、標 SKIP。
4. commit 新 spec（與 fixture 變更）到 `ct/T1066`；回報區列每個案例的結果與證據摘要。

## 驗收

- 既有三個 e2e 結果都記錄；t0787 ⑤ 通過 → 塔台把 BUG-241 結案。
- N1～N8 各有 PASS / FAIL / SKIP 與理由；N2 的結果寫成一句話，方便塔台轉給 CT。
- 不改產品程式；既有 fixture 行為不變。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE（N1～N8 全部 PASS；既有三個 e2e 全部通過）
- **session_id**：5ada32df-4d89-4350-be98-0b8a971ab29b
- **N2 一句話（轉 CT）**：倒數中在塔台 xterm 打一個可見字元會取消換新——橫幅在 7 ms 內消失、日誌 `[tower-new-conv] ended … phase=countdown reason=user-input`，過了原本 30 s 的期限也沒有送 `/clear`（沒有 `sending /clear`、PTY 畫面沒有 `/clear`、fake API 沒收到 `control-tower` 內容），3 次都一樣。

### 落點檢查

- 結果：PASS
- C-0：`repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal` → PASS
- C-1：工單在 `$CT_HOME/_ct-workorders/` 之下 → PASS
- C-3：`e2e/` 存在 → present（C-0 已 PASS，僅記錄）
- C-2：工單沒有 `branch` 欄位，不適用
- `CT_HOME` = 主 checkout（已設定）；`CT_WORKTREE_BRANCH` = `ct/T1066`；`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）

### 環境與準備

- worktree 內 `npm ci`（exit 0，結尾 install-scripts 警告屬預期）、`npx vite build`（exit 0）。
- 內嵌 claude `2.1.331`；隔離實例（`launchIsolated`）＋ fake API ＋擋外連 proxy、temp home、清掉繼承的 `ANTHROPIC_*` / `CLAUDE*` / `OPENAI_*` / `CODEX_*`（照 t0787）。沒有碰使用者的 BAT、沒有呼叫使用者 BAT 的 helper、沒有真金鑰、沒有跑 W6 / `build:dir`。每次結尾檢查：debug log 沒有 `batcap.` 權杖、proxy 沒有任何 `api.anthropic.com` 連線。

### 既有 e2e

| spec | 結果 | 耗時 | 備註 |
|---|---|---|---|
| `e2e/t0787-notify-into-blocked-tower.spec.ts` | 2 passed | 6.9 m | claude 情境 2 輪 × 10 個試驗＋徽章；⑤（`--ask --no-pty-write`）斷言通過 → BUG-241 可結案。T0788 ⑤ codex 情境**有找到** codex（≥ 0.163.0）並通過，沒有 skip |
| `e2e/t1055-link-click-redraw.spec.ts` 第 1 / 2 / 3 次 | 1 passed ×3 | 32.1 s / 32.0 s / 31.9 s | 3 次都過，這次沒有重現首跑偶發失敗 |
| `e2e/v072-pre6-terminal-links.spec.ts` | 1 passed | 19.0 s | |

### 新 spec：`e2e/t1066-tower-new-conversation.spec.ts`

做法：塔台是「+」選單開的 Claude CLI 分頁（內嵌 claude → fake API）。fake API 對帶標記的提示回一個 Bash tool_use，在 claude 的 Bash 工具裡執行測試寫的一次性 job runner，所以 `bat-terminal.mjs --set-role tower --bat-contract 2` / `--new-conversation` 與 `bat-mcp.mjs`（`bat_whoami`）都用**塔台 PTY 自己的權杖**。Worker 以 `bat-terminal.mjs --notify-id <塔台>` 真派工（測試的 server token，同 t0787），它的 agent 是 node job runner，在 Worker PTY 內跑 `bat-notify.mjs` / `bat-terminal.mjs`。隔離 claude 家目錄放兩個 user skill `control-tower` 與 `control-tower-guide`，各自內文有不同的 fake API 標記，用來判斷 claude 實際執行哪一個。設定經 Settings UI（進階 →「塔台自動換新對話」）開啟。每個案例獨立記 PASS / FAIL，任一 FAIL 時整個 test 最後失敗。

執行紀錄：

| 次 | 結果 | 耗時 | 說明 |
|---|---|---|---|
| 1 | N5 FAIL、其餘 PASS（test failed） | 4.0 m | N5 失敗在**測試自己**關選單的步驟：「📨 待送」選單開著時蓋住徽章，第二次點徽章逾時。產品行為（held、原因、沒有「立即送出」）在失敗前都已觀察到。改成在 renderer 對 `document.body` 送 click（選單的外部點擊關閉）後重跑 |
| 2 | N1～N8 全部 PASS（1 passed） | 3.5 m | 修正後 |
| 3 | N1～N8 全部 PASS（1 passed） | 3.7 m | 修正後 |

| # | 結果 | 證據摘要（第 2、3 次；第 1 次除 N5 外相同） |
|---|---|---|
| N1 | PASS | `--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；`--new-conversation --now` exit `11`、stderr 最後一行 `new-conversation: DISABLED`；`bat_whoami` `towerAutoNewConversation` = `{"enabled":false,"contextThresholdPct":25,"idleMinutes":30,"countdownSeconds":60}`、`towerContract` 2、hooks ok |
| N2 | PASS | 設定開啟後 `--now --countdown 30` exit `0`、stdout 最後一行 `  new-conversation: scheduled (countdown 30s, source tower)`；再呼叫 exit `13`、`new-conversation: ALREADY_SCHEDULED`（phase `waiting-turn`）；回合結束後橫幅 `countdown`、文字「28 秒後換新對話…」→ 2.5 s 後「25 秒後…」、有取消鈕；縮圖 `🔄`、覆蓋層秒數 28 → 25；鍵盤在塔台 xterm 打 `x` → 橫幅 7 ms 內消失、`ended … phase=countdown reason=user-input`；等過原期限 33 s：沒有 `sending /clear` / `clear confirmed` / `sending launch command`、PTY 畫面沒有 `/clear`、fake API 沒收到 `control-tower` 內容 |
| N3 | PASS | 排程 → 橫幅「取消」→ `ended … phase=countdown reason=user-cancel`；點擊前焦點在塔台 `xterm-helper-textarea`，點擊後 `document.activeElement` 是同一個元素 |
| N4 | PASS | `--now --countdown 5` 最後一行 `  new-conversation: scheduled (countdown 5s, source tower)`；日誌依序 `sending /clear` → `clear confirmed … session=<新 id>`（例：`3f8bd7f6` → `e77c8b6b`）→ `sending launch command` → `launch command taken`；fake API 收到 `control-tower` 內文的請求 1 次、`control-tower-guide` 內文 0 次（🔴 補全清單同時有兩者，Enter 執行的是 `control-tower`；docs〈已知限制〉最後一點可結案）；新塔台 Bash 執行 `--set-role` exit 0、`hooks: ok (injected, set 2)`；`swap-hold on` → `tower declared … phase=waiting-declare` → `swap-hold off` → `ended … reason=completed`；橫幅消失 |
| N5 | PASS（第 2、3 次） | 在 N4 的同一次換新中：fake API 延後新塔台第一個回合（gate）；Worker `bat-notify --submit "T9066 完成"` exit 0、`✓ Notified`；`[notify-hold] held … reason=new-conversation`（text 與 enter 各一行）；縮圖 `data-notify-hold="1"`、`data-notify-hold-reason="new-conversation"`，選單原因「塔台正在換新對話：Worker 通知先保留，等新塔台宣告（--set-role tower）後依序送出。」、沒有「立即送出」；宣告前 3 s fake API 沒收到、沒有 `[notify-hold] sent`；放行後 `tower declared` → `swap-hold off` → `[notify-hold] sent … part=text`，fake API 收到「T9066 完成」 |
| N6 | PASS | 新塔台不宣告（`control-tower` 情境只回文字）；Worker 通知 held（`reason=new-conversation`）；`launch command taken` 後約 121 s `stalled … phase=waiting-declare sec=120`、`alert shown … kind=stalled held=true`；縮圖 `🔄!`、橫幅 class `tower-new-conv-banner warning`、`data-tower-new-conv-stalled="true"`、文字「新塔台 2 分鐘內沒有宣告，Worker 通知仍保留：可在縮圖「📨 待送」按「立即送出」。」；選單出現「立即送出」，點下 → `swap-hold released … (send-now)` → `ended … reason=released-by-user` → `[notify-hold] sent`，fake API 收到「T9067 完成」；橫幅消失 |
| N7 | PASS | Worker PTY 的 `--new-conversation --now` exit `1`、stderr `… Forbidden: role-not-allowed` / `new-conversation: FORBIDDEN` |
| N8 | PASS | Settings UI：門檻填 40 → `settings.json` 存 40、沒有錯誤提示；填 3 → 提示「未儲存：請輸入 5～95 的整數。」，存的值仍是 40；`bat_whoami` `towerAutoNewConversation` = `{"enabled":true,"contextThresholdPct":40,"idleMinutes":30,"countdownSeconds":60}` |

SKIP：無。

### 觀察（非缺陷，供塔台參考）

- 同一則被保留通知的兩行 `[notify-hold] held` 中，text 那行的 `workorder=` 是 Worker 派工時的工單（`T1066`），enter 那行是 `--source`（`T9066`）；之後的 `sent` 行是 `T9066`。只是日誌欄位來源不同，行為正確；不確定是否刻意，列給塔台判斷。

### 產品問題

- 無。沒有改產品程式（`src/`、`electron/`、`scripts/`）、沒有改 `e2e/fixtures/`。

### 修改檔案

- 新增 `e2e/t1066-tower-new-conversation.spec.ts`（`ct/T1066`）
- 本工單

### Commit

- `branch`：`ct/T1066`
- `base_sha`：`bc68dabadce6b2e00f9cfb60fe104d2cf67fbfd4`
- `validated_sha`：`bc68dabadce6b2e00f9cfb60fe104d2cf67fbfd4`（第 2、3 次跑的是 base 上未提交的 spec，內容與下一行 commit 的檔案相同）
- `head_sha`：`a727898402937bf907bab55c2fb33466a9565e03`（只多了這個 spec 檔：`test(e2e): T1066 tower auto new conversation end to end (N1-N8)`）；驗證後沒有再改它，所以沒有重跑
- `git -C "$CT_WORKTREE" status --porcelain`：空

### 遭遇問題

- 第 1 次 N5 的測試寫法問題（見上）；修正後 2 次全過。
- 一次用 heredoc 寫 Python 修補腳本時反斜線被吃掉（R-G005），沒有寫入任何檔案，改用 Edit 工具。

### 互動紀錄

- 無（yolo，沒有向塔台提問；沒有讀到塔台補充段落）。
