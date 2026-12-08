---
schema_version: 1
schema_kind: workorder
id: T1075
title: "自動驗收 B：BUG-265 換新等安靜、BUG-264 / PLAN-073 總覽改 CT 設定、BUG-248 agy plugin 安裝結果行"
type: verification
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-09T07:20:09+08:00"
started_at: "2026-12-09T07:22:04+08:00"
updated_at: "2026-12-09T07:40:10+08:00"
completed_at: "2026-12-09T07:40:10+08:00"
session_ids:
  - "991609bc-c1ae-4589-a578-86aaacdde900"
depends_on: []
related:
  - "使用者裁示（D776，2026-12-09）：安排自動驗收；無法自動驗收的舊項目結案；遇到問題再回報"
  - "BUG-265（T1072，`v0.8.2-pre.8`）；BUG-264（T1070）與 PLAN-073（T1069～T1071，`v0.8.2-pre.7`）；BUG-248（T1019 / T1036）"
  - "可沿用的 e2e：`e2e/t1066-tower-new-conversation.spec.ts`（含 T1072 的 N9）、`e2e/t1071-ct-config-edit.spec.ts`、`e2e/t0993-open-agy-as-tower.spec.ts`、`e2e/fixtures/electron-isolation.ts`；設計文件 `docs/agent-guide/tower-new-conversation.md`、`docs/agent-guide/ct-tower-overview.md`、`docs/agent-guide/antigravity-cli.md`"
affects_files:
  - e2e/t1075-acceptance-ui.spec.ts
  - e2e/t1066-tower-new-conversation.spec.ts
  - e2e/t1071-ct-config-edit.spec.ts
  - e2e/fixtures/
  - _ct-workorders/T1075-verify-ui-bugs-plan073.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只新增或相加式擴充測試（新 spec、既有 spec 加案例、`e2e/fixtures/` 相加）；既有案例與 fixture 行為不變。不改產品程式（`src/`、`electron/`、`scripts/`、`build/`）。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。"
  - "🔴 只用隔離實例與 fake API、temp home（`CLAUDE_CONFIG_DIR`、agy 設定目錄都指到 temp）。🔴 不碰使用者正在用的 BAT、使用者真的 `~/.claude` / CT global 設定 / agy 設定；不用真的 API 金鑰。"
  - "🔴 不 push、不觸發 GitHub workflow；不在使用者的 WSL 發行版或 SSH 主機安裝 / 改動任何東西。遠端寫入路徑改用本機 headless bat-server（與 WSL / SSH 同一個 proxied handler）驗；真 WSL / SSH 沒有可拋棄的環境 → SKIP 並註明「無法自動驗收」。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的案例寫原因、標 SKIP，不卡整單；任一案例 FAIL 仍寫 `DONE`，在回報區標 FAIL。"
---

# T1075 — 自動驗收 B：介面類 FIXED BUG 與 PLAN-073

## 背景

使用者裁示（D776）：能自動驗收的自動驗收，無法自動驗收的由塔台結案，有問題才回報。本單處理介面類的待驗項目；各項修正內容與原驗收條件見 BUG-265 / BUG-264 / BUG-248、PLAN-073 與對應工單回報區。T1074（接回 / 升級 / 日誌類）可能同時在另一個 worktree 跑隔離 e2e：本單任一案例失敗時，先單獨重跑一次再判 FAIL，回報區記重跑結果。

## 任務

worktree 內 `npm ci`、`npx vite build`，然後：

1. **BUG-265**（倒數最後幾秒切回分頁 / 縮放仍完成換新）：跑 `t1066` 的 N9（T1072 新增）連 2 次；再加一個案例 N10：倒數結束前塔台分頁持續有少量輸出、在 30 s 上限內停止 → 完成換新；持續輸出超過 30 s → `ended … output-active`，持有分頁的視窗顯示原因橫幅。全部 N1～N10 跑一次確認未回歸。
2. **BUG-264 / PLAN-073**：跑 `t1071-ct-config-edit.spec.ts`；補案例（新 spec 或擴充 t1071）：
   - C1：總覽改 project 值、改 global 值、「移除此層設定」各一次，檔案只改目標鍵、其他行逐位元不變，畫面重讀後生效值與來源正確。
   - C2（BUG-264）：隔離實例設 `CLAUDE_CONFIG_DIR=<temp>`，global 層讀寫的是 `<temp>` 下的 CT global 設定，不是 `<home>/.claude`。
   - C3：衝突（顯示後外部改檔）→ `CONFLICT`、重讀，不覆寫。
   - C4：遠端路徑：隔離 BAT 連本機 headless bat-server 的遠端工作區，總覽改 project / global 值寫在 server 端；server 沒有 handler（舊版模擬可略）→ 兩層停用。真 WSL / SSH → 有可拋棄環境才做，否則 SKIP。
3. **BUG-248**（待辦分頁 agy plugin「安裝」結果行不會無聲消失）：系統有 `agy` 時，以 temp agy 設定目錄開 agy 塔台分頁（`hooks: none (agy-plugin-missing)`），按待辦分頁「安裝」→ 結果行出現並保留，直到 ⏻ / PTY 結束 / ✕ 才清除；plugin 安裝在 temp 目錄。沒有 `agy` 或無法隔離 agy 設定目錄 → SKIP「無法自動驗收」。
4. commit 新增 / 擴充的 spec 到 `ct/T1075`。

## 驗收

- BUG-265 / BUG-264 / BUG-248 / PLAN-073 各有一行結論：`PASS`（附案例與次數）、`FAIL`（附證據）、`SKIP — 無法自動驗收`（附原因）；PLAN-073 另列哪些子項無法自動驗收。
- 不改產品程式；既有案例與 fixture 行為不變；沒有動到使用者的 BAT 與設定。

---

## 回報區

> 由 Worker 填寫。

### 完成狀態

- **DONE**（驗收工單；四項結論都在下表，沒有 FAIL）
- **session_id**：991609bc-c1ae-4589-a578-86aaacdde900

| 項目 | 結論 |
|---|---|
| **BUG-265** | **PASS** — t1066 N9 連 2 次 PASS（兩次都是 `waiting-quiet` → `result=quiet waitedMs≈6.1 s` → 完整換新）；新增 N10a（持續輸出 10 s 後停止）2 次 PASS、N10b（持續輸出 > 30 s）1 次 PASS；N1～N10 全部在第 2 次執行一次跑完都 PASS。 |
| **BUG-264** | **PASS** — C2-read / C2-write（以及 C1-project-remove 的退回值）各 2 次 PASS：設 `CLAUDE_CONFIG_DIR=<temp>` 時 global 層讀寫 `<temp>/control-tower-data/config.yaml`，`<temp home>/.claude/control-tower-data/config.yaml` 誘餌（值 on / 99 / off）從未出現在畫面、內容與 mtime 不變。C4 遠端端也讀寫 server 的 `CLAUDE_CONFIG_DIR`。 |
| **PLAN-073** | **PASS**（C1 / C3 各 2 次、C4 2 次）。無法自動驗收的子項：① 舊版 bat-server 沒有 `ct:update-config` → 兩層停用：未模擬（工單允許略過；單元測試 `src/components/__tests__/tower-config-edit-dialog.test.tsx` 已涵蓋 `No handler for channel`）；② 真 WSL / SSH 遠端：沒有可拋棄的環境 → **SKIP — 無法自動驗收**（改以本機 headless bat-server 驗同一組 proxied handler）。 |
| **BUG-248** | **PASS**（G0～G5 各 2 次）— 真 agy 1.5.25 的 `agy plugin install` 裝進 temp agy 家目錄；結果行出現、切右側欄面板＋15 s 仍在；plugin hooks 回報（hooks 轉 `ok:plugin:1`，即 T1035 R-3 的 FAIL 路徑）後 10 s 仍在；只在 ⏻（`cause=new-pty`）、PTY 結束（`cause=exit`）、✕（`cause=dismissed`）時清除。 |

### 產出摘要

**新增 / 擴充的測試**（commit `4f4e1a57`，`ct/T1075`；未改產品程式、未改 fixture）

- `e2e/t1066-tower-new-conversation.spec.ts`：只加 N10a / N10b（排在 N9 之後、N8 之前），N1～N9 不變；標題改為 N1–N10。持續輸出的來源：每約 1.2 s 縮放一次視窗（claude 重畫 → 真的 PTY 輸出、不算使用者輸入）。
  - N10a：倒數剩 ≤ 4 s 開始輸出，`waiting-quiet` 後再持續 10 s（期間沒有 `/clear`、橫幅 `waiting-quiet`），停止後 → `waiting-quiet ended result=quiet waitedMs=15937`（第 2 次；第 1 次 15986）→ `sending /clear` → `clear confirmed` → `launch command taken` → `ended reason=completed`；斷言 `waitedMs` 在 10～30 s 間。
  - N10b：持續輸出 35 s（29 次縮放）→ `waiting-quiet ended result=timeout reason=output-active waitedMs=30001` → `ended phase=waiting-quiet reason=output-active`；持有分頁的視窗橫幅 `data-tower-new-conv-notice="output-active"`、warning 樣式、文字「自動換新對話已取消（分頁仍在輸出），對話沒有被清掉：仍要換新請自己輸入 /clear。」＋「關閉」；沒有 `/clear`、沒有 launch、此後 fake API 沒有新請求。
- `e2e/t1075-acceptance-ui.spec.ts`（新）三個測試：
  - **C1–C3**（隔離實例、temp HOME、temp `CLAUDE_CONFIG_DIR`）：project 設值（`verbose` on→off，只第 2 行變）、global 設值（`auto-session` off→on，只第 3 行變、行尾註解保留）、global 移除（只刪該行，其餘位元組相同）、project 移除（只刪 `archive_days: 7`，上方註解保留；生效值退回 global 的 30，不是誘餌的 99）；中文註解、map 內註解都逐位元組保留。視窗 reload（Recovery「保留」）後重開總覽：`verbose off (project)`、`auto-session ask (default)`、`archive_days 30 (global)`。C3：對話框選 global 填 45，送出前外部把檔改成 `archive_days: 31` → 對話框顯示 CONFLICT 文字「檔案已被其他程式修改，已重新讀取，請再確認一次。」、檔案維持外部內容、總覽重讀為 `31 (global)`、對話框保持開啟。
  - **C4**：以本樹 esbuild 出 headless entry，`node scripts/bat-server.mjs`（`BAT_SERVER_ENTRY`、temp dataDir、localhost、隨機權杖）在本機起 server，server 端 HOME / `CLAUDE_CONFIG_DIR` / 工作區都在 temp；隔離 BAT 建 remote profile 開遠端視窗。總覽 global 層顯示 server 的路徑；project `verbose` 與 global `auto-session` 的寫入落在 server 的檔案（只改目標行；server 日誌 `[ct-config] update layer=project … result=ok`、`layer=global … result=ok target=new`）；視窗端自己的 global 檔與 temp HOME 不變。結束時 `taskkill /T` 收掉 server。
  - **G**（BUG-248）：tab 的 agy 是 PATH 上的替身 `agy.cmd`（node 腳本：以自己分頁的權杖 `--set-role tower --bat-contract 2`，輸出 `hooks: none (agy-plugin-missing)`；收到觸發檔時以 cwd = 已安裝的 plugin 目錄執行 `bat-agy-launcher.mjs hook session-start`，等同 agy 熱載入 plugin hooks）；BAT 的安裝與版本檢查只找 `.exe`，因此用的是真 `agy.exe`。家目錄轉向 `USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH`、`AGY_CLI_DISABLE_AUTO_UPDATE=true`；事前以 `agy plugin list` 確認 temp 家目錄回 `No plugins installed.`（使用者本機已有 `bat-agy`）。

**驗證執行（validated_sha = head_sha = `4f4e1a57`）**

| 執行 | 結果 |
|---|---|
| t1066 第 1 次（N10 初版） | N1～N9、N10a PASS；N10b FAIL — 原因是**測試斷言寫錯**（「含 `/control-tower` skill 內文的請求數不變」：換新後同一對話的每個請求都帶 skill 內文）；產品行為（`output-active`、橫幅）當次已正確。改成「沒有 `/clear` / launch、沒有新的模型請求」。 |
| t1066 第 2 次（修正後） | N1～N10 全部 PASS（5.4 min） |
| t1075 C1–C3 第 1 次 | C1-reload / C3 FAIL — 測試沒處理 reload 後的 Recovery 提示（擋住點擊；C3 連帶失敗）；補上「保留」（同 e2e/t0993）。 |
| t1075 C1–C3 第 2 次、C4、G 各單獨 1 次 | 全部 PASS（C4 兩個 SKIP 見上） |
| t1075 整檔（在 `4f4e1a57`） | 3 passed（C1–C3、C4、G 全 PASS／同兩個 SKIP） |

- t1066 第 2 次執行時的檔案內容即 `4f4e1a57` 的內容（第 2 次之後沒有再改 t1066）。
- 兩個 FAIL 都在同一次修正後重跑 PASS，屬測試本身的錯誤，不是產品問題；本單沒有發現產品問題。

**隔離與未觸碰項目**：只用隔離實例（`--runtime=e2e-*`）、fake Anthropic API＋封鎖 proxy（t1066）、temp HOME / `CLAUDE_CONFIG_DIR` / agy 家目錄；沒有 API 金鑰。使用者 `~/.claude` 的 CT global 設定兩個候選（本機皆不存在）stat 前後相同；使用者 `~/.gemini/config/plugins` 4 個檔 stat 前後相同。沒有動使用者的 BAT、WSL、SSH；沒有 push、沒有觸發 workflow。結束後無殘留程序、temp 目錄（`bat-e2e-t1075*`、`bat-t1066-*`、`%ProgramData%\bat-e2e-t1066-*`）皆已刪除。

### 互動紀錄

- [07:22] 開工：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；落點 C-0 `repo=better-agent-terminal` = `basename "$CT_HOME"` → PASS；C-1 工單在 `$CT_HOME` 下 → PASS；C-3 `affects_files` 皆有現存檔案或上層目錄 → PASS；`BAT_WORKSPACE_ID` 已設定（只記存在）。
- [07:24] worktree `npm ci`（exit 0）、`node node_modules/electron/install.js`、`npx vite build`（exit 0）。
- 沒有向塔台提問。

### Renew 歷程

（無）

### 遭遇問題

- `npm ci` 結尾列出 `electron-winstaller` 的 install script 被擋，屬 CLAUDE.md 記載的預期。
- 上述兩個測試錯誤（N10b 斷言、reload 的 Recovery 提示）已在本單修正，見〈產出摘要〉驗證執行表。
- 我第一次把 `npm ci` 日誌寫到 worktree 上層（`.bat-worktrees/better-agent-terminal/T1075-npmci.log`），已立即刪除。

### 隔離分支證據（僅 `isolation: worktree` 工單，v5.3.0+）

- `CT_HOME`：`D:\ForgejoGit\@Gower_Labs\BMad-Guide\better-agent-terminal\better-agent-terminal`
- `branch`：`ct/T1075`
- `base_sha`：`50bb18c24d2ff8d41ba2a387f4f3516baafe14b1`
- `validated_sha`：`4f4e1a570ff3a61477001c34af3526742a643425`
- `head_sha`：`4f4e1a570ff3a61477001c34af3526742a643425`
- `git -C "$CT_WORKTREE" status --porcelain`：空
- 依賴：worktree 內 `npm ci`（CLAUDE.md「Packaging / Release 前置檢查」）

### 回報時間

- 2026-12-09T07:39:26+08:00
