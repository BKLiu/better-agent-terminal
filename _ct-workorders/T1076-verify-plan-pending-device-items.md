---
schema_version: 1
schema_kind: workorder
id: T1076
title: "自動驗收 C：IN_PROGRESS PLAN 的待實機項目盤點，能自動化的自動跑（PLAN-038 / 043 / 052 / 058 / 064 / 065）"
type: verification
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-09T07:20:09+08:00"
started_at: "2026-12-09T07:22:06+08:00"
updated_at: "2026-12-09T07:50:43+08:00"
completed_at: "2026-12-09T07:50:43+08:00"
session_ids:
  - "4a56c304-de6c-4c1e-9c9d-4654c17df736"
depends_on: []
related:
  - "使用者裁示（D776，2026-12-09）：安排自動驗收；無法自動驗收的舊項目結案；遇到問題再回報"
  - "待實機項目來源：PLAN-038（T0836 回報區〈待實機驗收〉6 項）、PLAN-043（T0830 真 WSL install-bundle 中止與 keep-alive 關閉後閒置關機、T0840 精靈對拋棄式發行版從頭跑、T0841「改用 Mirrored 並重試」）、PLAN-052（Docker Desktop Windows / macOS 走精靈）、PLAN-058（T0819 回報區手動確認清單）、PLAN-064（T0827 回報區〈待實機驗收〉4 項）、PLAN-065（per-machine 未提權互動升級 UAC）"
  - "CI 驗收 workflow（只 `workflow_dispatch`、不發佈）：`linux-acceptance.yml`、`docker-acceptance.yml`、`macos-acceptance.yml`；文件 `docs/agent-guide/linux-ci-acceptance.md`、`docs/agent-guide/docker-remote.md`、`docs/agent-guide/packaging-release-checks.md`"
affects_files:
  - e2e/
  - scripts/__tests__/
  - _ct-workorders/T1076-verify-plan-pending-device-items.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不改產品程式（`src/`、`electron/`、`scripts/*.mjs|js|cjs`、`build/`、`.github/workflows/`）；只可新增測試。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。"
  - "🔴 可觸發的 GitHub workflow 只限 `linux-acceptance.yml`、`docker-acceptance.yml`、`macos-acceptance.yml`，以已發佈的 `0.8.2-pre.9` 為對象（`-f version=0.8.2-pre.9` 或該 workflow 規定的參數），每個最多跑 1 次（失敗時可重跑 1 次確認是否偶發）；所有 `gh` 指令帶 `-R gowerlin/better-agent-terminal`。🔴 不觸發 `pre-release.yml` / `release.yml` / `desktop-build.yml` / `windows-upgrade-acceptance.yml`，不 push、不建 tag / release。"
  - "🔴 不碰使用者正在用的 BAT；不在使用者既有的 WSL 發行版、Docker、SSH 主機上安裝或改動東西。WSL 只能用本單自己建立、用完刪除的拋棄式發行版（名稱帶 `bat-t1076-` 前綴），且只在現有 e2e / 腳本已支援這種作法時才做；否則 SKIP。不跑 NSIS 安裝程式、不要求 UAC。"
  - "🔴 回報區不貼權杖、使用者家目錄完整路徑（寫成 `<使用者資料夾>`）。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的項目寫原因、標 SKIP，不卡整單；任一項目 FAIL 仍寫 `DONE`，在回報區標 FAIL。"
---

# T1076 — 自動驗收 C：PLAN 待實機項目

## 背景

使用者裁示（D776）：能自動驗收的自動驗收，無法自動驗收的由塔台結案，有問題才回報。六張 IN_PROGRESS 的 PLAN 實作早已完成，只剩實機驗收項目掛著。本單逐項盤點，能在本機隔離環境或 GitHub CI 自動跑的就跑，其餘標明「無法自動驗收」，塔台據此結案。T1074 / T1075 可能同時在本機跑隔離 e2e：本機案例失敗時先單獨重跑一次再判 FAIL。

## 任務

1. 讀六張 PLAN 與 `related` 列出的工單回報區，列出每個待實機項目（一項一列）。
2. 逐項分類並執行：
   - **CI 可驗**：例如 PLAN-064 缺字型提示（`linux-acceptance.yml` 在 22.04 / 24.04 是否涵蓋或可由既有 spec 驗到）、PLAN-052 bundle volume / 精靈原語（`docker-acceptance.yml`，Linux Docker；Docker Desktop Windows / macOS 本身不在 CI）。觸發、等結果、記 run id 與結論。
   - **本機隔離可驗**：例如 PLAN-038 遠端附件上傳（隔離 BAT 連本機 headless bat-server 模擬遠端）、PLAN-058 T0819 清單中可用 fake API e2e 驗的項目、PLAN-043 中現有 e2e / 腳本已支援拋棄式發行版的項目。worktree 內 `npm ci`、`npx vite build` 後執行；需要的話新增測試並 commit 到 `ct/T1076`。
   - **無法自動驗收**：需要真人操作、UAC、Docker Desktop GUI、macOS 實機、使用者真環境的項目，寫一句原因。
3. 不必為了湊結果硬做：一項估計超過 1 小時才做得出來的自動化，標「無法自動驗收（成本）」並寫估計。

## 驗收

- 回報區一張表：`PLAN | 項目 | 分類（CI / 本機 / 無法自動） | 結果（PASS / FAIL / SKIP） | 證據（run id、spec、日誌摘要）`。
- 每張 PLAN 一行結論：全部可驗項目 PASS → 「可結案」；有 FAIL → 列出；只剩無法自動驗收項目 → 「只剩無法自動驗收」。
- 不改產品程式；沒有動到使用者的 BAT 與既有環境；只觸發允許的三個 workflow。

---

## 回報區

> 由 Worker 填寫。

### 完成狀態

- **狀態**：DONE（盤點 25 項：CI／本機可驗的全部跑完；本範圍內 1 項斷言 FAIL（PLAN-058 ⑥b 的 CLI lifecycle 斷言，使用者可見行為 PASS）；另有範圍外的 Linux CI 失敗 t0806，見〈遭遇問題〉）
- **落點檢查**：PASS。C-0 frontmatter `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/`；C-3 `e2e/`、`scripts/__tests__/` 存在；C-2 無 `branch` 欄位。`CT_HOME` 已設定，`CT_WORKTREE_BRANCH` = `ct/T1076`。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）
- **模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；沒有向塔台提問
- **產品 commit**：`32325b75`（只新增 `e2e/t1076-font-check-not-linux.spec.ts`；不改產品程式）
- **session_id**：4a56c304-de6c-4c1e-9c9d-4654c17df736

### 產出摘要

**執行環境**：worktree `npm ci` → `node node_modules/electron/install.js` → `npx vite build`（成功）。本機 e2e 一律 `launchIsolated` 隔離 runtime（自己的 userData、RemoteServer 隨機埠），結束後 userData 已刪、Terminal Server 已結束；使用者的 BAT（5 個程序）沒有被碰。對已安裝版的兩次執行用 `BAT_E2E_EXECUTABLE=C:\Program Files\BetterAgentTerminal\BetterAgentTerminal.exe`（`0.8.2-pre.9`），同樣是隔離 runtime。沒有動使用者的 WSL、Docker、SSH。

**CI run**（三個都以 `0.8.2-pre.9` 為對象，`-R gowerlin/better-agent-terminal`）：

| workflow | run id | 參數 | 結論 |
|---|---|---|---|
| `docker-acceptance.yml` | `48186196381` | `from_version=0.8.2-pre.8`、`to_version=0.8.2-pre.9`（workflow 要求兩版不同） | success：`docker-acceptance: PASS 28 → exit 0`（A1–A13、B1–B5、C1–C5、D1、Z1） |
| `macos-acceptance.yml` | `48186191371` | `version=0.8.2-pre.9` | success：P1–P5 PASS（BUG-128 / 130，不屬本單六張 PLAN，只記錄） |
| `linux-acceptance.yml` | `48186184181`（attempt 1、attempt 2 重跑失敗 job） | `version=0.8.2-pre.9` | failure（兩次都是）：t0797 / t0807 / t0816 / t0961 PASS，**t0806 FAIL**（不屬本單六張 PLAN，見〈遭遇問題〉1）；PLAN-064 用到的 debug log 證據完整 |

**驗收表**

| PLAN | 項目 | 分類 | 結果 | 證據 |
|---|---|---|---|---|
| PLAN-038 | T0836 待實機 1：SSH 終端 claude CLI 把貼上的 `.png` 路徑認成圖片 | 無法自動 | SKIP | 需要真的模型判斷是否變成 `[Image #1]` 並描述截圖；e2e 只能驗到路徑貼上（T0836 ②b 已 PASS） |
| PLAN-038 | 待實機 2：SSH 終端 codex CLI 讀上傳的路徑 | 無法自動 | SKIP | 需要真的 codex 模型與遠端 codex 憑證 |
| PLAN-038 | 待實機 3：WSL Alt+V 現況 | 無法自動 | SKIP | 要用使用者的 WSL 發行版與真的 Windows 剪貼簿、真的 claude（不得動使用者 WSL） |
| PLAN-038 | 待實機 4：WSL 其他 distro 的附件 | 無法自動（成本） | SKIP | 需要第二個 WSL 發行版＋連著 bat-server 的 WSL 視窗；現有 e2e 不支援拋棄式發行版（`e2e/` 沒有 `wsl --import` / `--unregister` 的支援），自建約 2–3 小時；另需真的 claude 讀檔 |
| PLAN-038 | 待實機 5：macOS Finder 複製檔案貼進遠端終端 | 無法自動 | SKIP | 需要 macOS client＋SSH 遠端；`macos-acceptance.yml` 只驗本機分頁（P1–P5） |
| PLAN-038 | 待實機 6：真實拖放＋真 agent 讀檔 | 無法自動 | SKIP | 需要作業系統層的檔案總管拖放與真的模型（e2e 用合成 DragEvent，T0836 ①c / ③ 已 PASS） |
| PLAN-043 | T0830：真 WSL install-bundle 中止（真 distro 的 `pkill tar`） | 無法自動（成本） | SKIP | 現有 e2e / 腳本不支援拋棄式發行版；自建拋棄式發行版＋真精靈流程估計 > 2 小時 |
| PLAN-043 | T0830：keep-alive 關閉後閒置關機 | 無法自動（成本） | SKIP | 同上，另要等 WSL 閒置逾時（約 1 分鐘以上）並觀察發行版停止 |
| PLAN-043 | T0840：精靈在真的 BAT 視窗對拋棄式發行版從頭跑 | 無法自動（成本） | SKIP | 同上；T0840 已在模組層對拋棄式發行版實測 PASS，缺的是 UI 全程，估計 > 2 小時 |
| PLAN-043 | T0841：「改用 Mirrored 並重試」 | 無法自動 | SKIP | 要改使用者的 `.wslconfig` 並執行兩次 `wsl --shutdown`（關閉使用者所有發行版），本單規定不得做 |
| PLAN-052 | T0854：`docker-acceptance.yml` 在 GitHub runner 上執行 | CI | PASS | run `48186196381`：28 / 28 PASS（bundle volume、建立容器無 `--token`、權杖檔 / 憑證 0600、升級保留 data、rollback、中止、musl 拒絕、清理）；另外 11-04、11-05、11-17 已跑過 3 次 success |
| PLAN-052 | T0854：`e2e/v071-pre2-acceptance.spec.ts` V4.a 新期望（沿用＋沒有容器） | 本機（已安裝版隔離） | PASS | `--grep "Docker wizard: title"`，`0.8.2-pre.9`：`V4.a-docker-no-containers: PASS`（說明「這台電腦上沒有任何 Docker 容器，請改由 BAT 建立新容器。」、按鈕只有「改用建立新容器」、錯誤框 0）、V3 / V4.e / V5 PASS、`SAFETY.wizard-no-write: PASS`（guard 3 次 stub、0 次 real、0 次 blocked）、`CLEANUP.wizard: PASS`。測試失敗只因 `ENV.file-version` / `ENV.app-version` 寫死期望 `0.7.1-pre.2`（spec 本來就是該版的驗收），不是產品問題 |
| PLAN-052 | T0854：Docker Desktop（Windows / macOS）真機走精靈 | 無法自動 | SKIP | Docker Desktop GUI／真機不在 CI；本機不得動使用者 Docker |
| PLAN-058 | T0819 清單 1：回合中送出 →「目前回合結束後送出」→ 同一段對話接著回答 | 本機（假 API） | PASS | `e2e/v072-pre6-claude-panel.spec.ts`（原始碼建置，內嵌 claude 2.1.331）：`⑦d PASS`（turn-b 只送一次、沒有「已中斷」、turn-a 沒重送），兩次執行都 PASS |
| PLAN-058 | 清單 2：按「取消」→ 待送消失、不送出 | 本機（假 API） | PASS | `⑦e PASS`（3 s 內沒有被取消訊息的請求），兩次都 PASS |
| PLAN-058 | 清單 3：Esc → 停回合、待送消失 | 本機（假 API） | PASS | `⑦f PASS`，兩次都 PASS |
| PLAN-058 | 清單 4：權限卡等待時送出 →「請先回答上方問題」→ 按「是」後只處理一次 | 本機（假 API） | **FAIL**（使用者可見行為 PASS） | ⑥b：提示「目前回合結束後送出」→ 權限卡出現時變「請先回答上方問題，回答後送出」、卡片保留、按「是」後 mkdir 執行、訊息併入同一回合（沒有另外的 `fold-extra` 請求、提示消失、回合結束、沒有「已中斷」）都成立；但 spec 第 603 行斷言併入的訊息 lifecycle 含 `completed`，實際只有 `["queued","started"]`，**兩次執行都一樣**（`message 13ad4121` / `efcd9835`）。見〈遭遇問題〉2 |
| PLAN-058 | 清單 5（選做）：提問卡（AskUserQuestion）等待時送出 | 無法自動（成本） | SKIP | 假 API e2e 沒有面板 AskUserQuestion 情境，新增估計 > 1 小時；單元測試 `electron/__tests__/claude-send-during-turn.test.ts`＋`src/__tests__/claude-panel-queued-message.test.tsx` 36 / 36 PASS（含卡片等待時的提示） |
| PLAN-058 | 真實模型 | 無法自動 | SKIP | 需要使用者的 Claude 登入與花 token（T0815 已以 Haiku 5.5 實測 PASS） |
| PLAN-064 | T0827 待實機 1：WSL 無字型、zh-TW：啟動約 5 s 出提示、Copy、Details、不再提示 | 無法自動 | SKIP | `linux-acceptance.yml` 為了中文介面可讀，安裝了 `fonts-noto-cjk` / `fonts-noto-color-emoji`，CI 無法產生缺字型情境；本機要動使用者 WSL。缺字型時的判斷由單元測試涵蓋（`linux-font-check` / `linux-font-hint` 3 檔 52 / 52 PASS） |
| PLAN-064 | 待實機 2：裝好字型後不出現（debug log `[font-check] ok …`） | CI | PASS | run `48186184181` artifact：ubuntu-22.04 的 5 份 debug log、ubuntu-24.04 的 5 份 debug log 都有 `[font-check] ok in … ms (cjk faces=15, emoji faces=1)`（例 `L1-debug-20261208-232546.log`：`ok in 2838 ms`），結果 ok → 不提示 |
| PLAN-064 | 待實機 3：英文介面＋缺中文不出現、缺 emoji 出英文提示 | 無法自動 | SKIP | 同 1，CI 有字型；語言 × 結果矩陣由 `src/lib/__tests__/linux-font-hint.test.ts` 涵蓋（PASS） |
| PLAN-064 | 待實機 4：Windows 啟動 debug log 沒有 `[font-check]` | 本機 | PASS | 新增 `e2e/t1076-font-check-not-linux.spec.ts`：原始碼建置與已安裝 `0.8.2-pre.9` 各跑一次都 `1 passed`：`font-check:get = {"state":"unknown","reason":"not-linux"}`、debug log `[font-check]` 0 行、提示 Dialog 0 個（等 8 s，超過 5 s 排程延遲） |
| PLAN-064 | 待實機 4：macOS 啟動 debug log 沒有 `[font-check]` | 無法自動 | SKIP | `macos-acceptance.yml` 只擷取貼上相關的日誌行（`debug-paste-lines.log`），看不到全文；darwin 不排程不記錄由 `electron/__tests__/linux-font-check.test.ts`「not Linux」涵蓋（PASS） |
| PLAN-065 | per-machine 未提權互動升級（UAC inner instance） | 無法自動 | SKIP | 需要 UAC 與 NSIS 安裝程式；本單禁止；GitHub runner 已提權走不到這條路（T0862） |

**每張 PLAN 結論**

- **PLAN-038**：只剩無法自動驗收（6 項都要真模型、作業系統層拖放、第二個 WSL 發行版或 macOS client）。
- **PLAN-043**：只剩無法自動驗收（3 項因現有 e2e 不支援拋棄式發行版且自建成本 > 2 小時、1 項會關閉使用者所有 WSL）。
- **PLAN-052**：可驗項目全部 PASS（docker-acceptance 28 / 28、V4.a PASS）；只剩無法自動驗收（Docker Desktop 真機）。
- **PLAN-058**：有 FAIL：⑥b 的 CLI lifecycle `completed` 斷言（使用者可見行為全部成立，疑為內嵌 CLI 2.1.331 的回執差異或 spec 期望過時）；其他可驗項目 PASS；另剩無法自動驗收（提問卡情境、真實模型）。
- **PLAN-064**：可驗項目全部 PASS（Linux 有字型 → `ok`、Windows 不檢查）；只剩無法自動驗收（缺字型 UI、英文介面矩陣、macOS 日誌全文）。
- **PLAN-065**：只剩無法自動驗收（per-machine 未提權 UAC 升級）。

### 互動紀錄

- [07:22] 開工；yolo、未提問。
- [07:23] 觸發 linux / macos / docker 三個驗收 workflow（各 1 次）。
- [07:25] PLAN-058 假 API e2e 第 1 次：⑥b 斷言失敗；依工單背景「本機失敗先單獨重跑一次」重跑，第 2 次同樣失敗（同一行），判 FAIL。
- [07:40 前後] Linux 驗收 t0806 兩個 OS 都失敗；依 `memory_overrides` 允許的「失敗時可重跑 1 次」以 `gh run rerun --failed` 重跑，attempt 2 兩個 OS 仍失敗（同一錯誤）。

### Renew 歷程

（無）

### 遭遇問題

1. **（範圍外，給塔台）Linux 驗收 t0806 穩定失敗**：`e2e/linux/t0806-pty-fd-inheritance.spec.ts` › `Error: timed out waiting for shell of e2e-t0806-b`，ubuntu-22.04 / 24.04 × attempt 1 / 2 共 4 次都一樣。t0806 debug log 有 `[BUG-146] pty:create id=e2e-t0806-b held until the Recovery prompt is answered`。spec 的 `save()` 以 `win.reload()` 讓分頁 B 出現（第 157 行），而 T1006（BUG-244，`bfa40ad2`，2026-11-29）起 reload 時有存活 PTY 會 hold 並等 Recovery 提示；t0806 最後一次 PASS 是 2026-11-27（run `46028798961`，T1006 之前）。推論：spec 沒跟上 T1006 的設計（或是 reload 後的 Recovery 提示本身是回歸），由塔台判斷開 BUG 或改 spec。本單不屬這張 PLAN，未修改。
2. **PLAN-058 ⑥b 的 lifecycle 斷言**：併入同一回合的訊息只收到 `queued` / `started` 兩個 `command_lifecycle`，沒有 `completed`（2 / 2）。產品端：`onCommandLifecycle` 只在 `completed` / `cancelled` 時從 `pendingSends` 刪除；`waitingSendCount` 只算 `sending` / `queued`，所以畫面（待送提示、「執行中」）不受影響，該項目在下一個 `result` 時視為已回答（T0815 設計）。上次這份 spec 全綠是 T0815 / T0819（CLI 2.1.316）；T0891 把內嵌 CLI 升到 2.1.331 後沒有跑過這份 spec。推論是 CLI 2.1.331 不再對併入的訊息送 `completed`（或在 `result` 之後才送、spec 讀日誌時還沒到）。是否開 BUG（產品是否需要處理 `started` 而無 `completed` 的項目）或改 spec 期望，由塔台判斷。
3. **Linux 驗收 ubuntu-24.04 的 t0797 L1 = PARTIAL**（不影響 job 結論）：主行程命令列含 `--no-sandbox`，日誌 `[sandbox] started with --no-sandbox from the command line (not added by the AppImage launcher)`，renderer 沒有 sandbox；22.04 為 PASS（sandbox 開著）。runner kernel `7.0.0-1018-aws`。是否與 runner 映像變動有關未查（範圍外），只記錄。
4. `e2e/v071-pre2-acceptance.spec.ts` 的版本檢查寫死 `0.7.1-pre.2`，對新版跑一定有 2 筆 `ENV.*` FAIL；之後若要拿它當回歸，需要塔台決定是否改成讀參數（本單只新增測試、未改它）。
5. 時間戳：互動紀錄 [07:40 前後] 一行是依 CI 時間推估的大約時刻（當下沒有另外取系統時間），其他時間都取自系統。

### 隔離分支證據（僅 `isolation: worktree` 工單，v5.3.0+）

- **branch**：`ct/T1076`
- **base_sha**：`50bb18c24d2ff8d41ba2a387f4f3516baafe14b1`
- **validated_sha**：`32325b75a333100b115d33707cffa8745185256d`（新 spec 在 commit 前以同一內容跑過兩次，commit 後內容未變；其餘驗證不依賴本分支的變更）
- **head_sha**：`32325b75a333100b115d33707cffa8745185256d`
- `git -C "$CT_WORKTREE" status --porcelain`：空（`e2e-results/` 被 `.gitignore` 忽略）

### 回報時間

2026-12-09T07:49:38+0800
