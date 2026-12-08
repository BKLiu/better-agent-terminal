---
schema_version: 1
schema_kind: workorder
id: T1071
title: "PLAN-073 W2：指揮塔總覽 `*config` 表的編輯畫面（✎ / ＋ 新增設定、編輯 Dialog、改值與移除此層設定、生效提示），並改寫 CLAUDE.md 與 docs 的總覽唯讀規則"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-08T11:37:30+08:00"
started_at: "2026-12-08T11:37:40+08:00"
updated_at: "2026-12-08T11:50:41+08:00"
completed_at: "2026-12-08T11:50:41+08:00"
session_ids:
  - "865a01a8-fcb8-4005-a4af-da11fd9fb180"
depends_on: [T1070]
related:
  - "PLAN-073；T1069 回報區〈調查結論〉7～8、〈推薦與拆單建議〉W2（畫面與文件的設計來源，必讀）；T1070 回報區〈實作內容〉〈遭遇問題〉的給 W2 備註與已知限制（必讀）；CT 回覆（CT D1106，D751）；U-145：A（D743）、U-146：A（D744）、U-149：A（D748）"
  - "CLAUDE.md「指揮塔總覽（T0701，D184）」、「Dialog 不因點擊外部關閉（T0563）、Esc 統一（T0567）」；`docs/agent-guide/ct-tower-overview.md`、`docs/agent-guide/dialog-close-and-escape.md`"
affects_files:
  - src/components/TowerOverview.tsx
  - src/components/TowerConfigEditDialog.tsx
  - src/components/ControlTowerPanel.tsx
  - src/lib/ct-tower-overview.ts
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/styles/control-tower.css
  - src/components/__tests__/
  - src/lib/__tests__/
  - electron/handlers/ct-config.ts
  - CLAUDE.md
  - docs/agent-guide/ct-tower-overview.md
  - e2e/
  - _ct-workorders/T1071-ct-config-edit-ui.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1071` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔（`git -C \"$CT_HOME\" commit --only <本工單檔>`）。先讀 T1069 與 T1070 回報區。"
  - "🔴 範圍：W2 = 畫面、i18n、CSS、CLAUDE.md / docs、檔頭註解。主機端（`ct:update-config`、`src/lib/ct-config-edit.ts`）已由 T1070 完成，原則上不改；確有必要（例如 W2 需要的小型匯出）改動要最小並在回報區說明，🔴 不改 channel 契約（參數、回傳、錯誤碼）、不改權限（不進 `HELPER_CHANNEL_ROLES`）、不改日誌格式。`electron/handlers/ct-config.ts` 只允許改檔頭註解。"
  - "🔴 使用者已決定的行為：project 與 global 兩層都能改值，也能「移除此層設定（改用下層的值）」（🔴 畫面不寫 reset：CT `*config reset` 只改 session，D746）；BAT 只寫檔、不通知執行中的塔台。儲存後提示照 CT 說明（D751）：執行中的塔台要到下次開工或 `*rescan` 才套用；改 `auto-session` 另提示要等塔台下次 `--set-role` 才會改變分頁模式。"
  - "🔴 畫面（照 T1069〈調查結論〉7，要偏離須寫理由）：每列「✎」與層狀態列下方「＋ 新增設定」（只在讀得到預設表時出現，從表內、所選層還沒有的鍵挑）；Dialog 顯示鍵名、說明與有效值原文、三層現值與目前生效層、寫到哪一層（預設 project；不可寫時停用並寫原因：解析錯誤、遠端舊版、找不到 global 位置、`inspectTowerConfigText` 判為唯讀的鍵等）、依 `parseConfigValueRules` 的 `kind` 選控制項（開關仍寫回原本那對字面值）、自由輸入提示「BAT 無法檢查這個值，以塔台判斷為準」、寫 global 但 project 已有時提示「不會生效」、值與下層相同時提示可改用移除。`methodology*` 一起開放，另寫一行「adapter 是否存在由塔台在派工時判斷」。既有的「不含 session 層」說明、「顯示被覆蓋的值」、來源徽章不變。"
  - "🔴 Dialog 規則：一律經 `ModalOverlay`、有 [X] 與取消、給 `onEscape`（= 取消）；不在遮罩掛 `onClick` / `onMouseDown`、不自己加 `keydown` listener；`dialog-escape.test.tsx` 與 `dialog-no-outside-close.test.tsx` 照過。"
  - "🔴 錯誤處理：以回傳的 `code` 對應 i18n 文字（不直接顯示 `message`）；`CONFLICT` → 顯示「檔案已被其他程式修改，已重新讀取，請再確認一次」並重讀；舊 bat-server（`No handler for channel`）→ 兩層都停用編輯（project 也不得退回本機寫）。雜湊用 `configContentSha256` 對**顯示時所讀內容**計算。project 層儲存後靠既有 watcher 更新，global 層儲存後主動重讀 `loadConfigSources`。"
  - "🔴 文件（T0595 撰寫規則）：CLAUDE.md「指揮塔總覽（T0701，D184）」節的唯讀那一點改寫成：唯讀，例外是 `*config` 表經 `ct:update-config` 只寫 project `_tower-config.yaml` 與 global config 的單一鍵（PLAN-073），並加必守規則（只寫一個鍵、逐行改寫＋重新解析驗證、雜湊比對、不進 `HELPER_CHANNEL_ROLES`、日誌不記值、只寫檔不通知塔台）與唯一實作位置；🔴 `##` 標題不改名、該節維持 3～12 行原則，細節寫進 `docs/agent-guide/ct-tower-overview.md`（必守規則、R2 表 global 路徑改 `${CLAUDE_CONFIG_DIR:-~/.claude}`、預設層順序補 agy / plugin、新增「編輯設定（PLAN-073）」一節含寫入格式、值的檢查、退路、channel、衝突、畫面、已知限制（雜湊到 rename 的競爭窗、塔台分頁另設 `CLAUDE_CONFIG_DIR` 時主機不知道）、遠端、驗證清單）。檔頭註解（`TowerOverview.tsx`、`ct-tower-overview.ts`、`ct-config.ts`）的 Read-only 敘述一併更新。"
  - "🔴 不回歸（R-G003）：總覽既有測試（`tower-overview.test.tsx`、`ct-tower-overview.test.ts`）、Dialog 兩個 source guard、i18n key 對齊測試（若有）、`ControlTowerPanel` 相關測試逐一核對，回報區列〈相關通過案例〉。總覽在不編輯時的畫面與行為不變。"
  - "🔴 驗證：元件測試（每種控制項、層的選擇與停用原因、移除按鈕出現條件、覆蓋提示、`CONFLICT` 重讀、unsupported 停用、Esc = 取消、點遮罩不關閉）；隔離實例 e2e（scratchpad 工作區改 project 值：檔案只改一行、註解保留、畫面更新；改 global 只寫到隔離 home / userData 下，🔴 不碰真實 home 與使用者的設定檔、不碰使用者正在用的 BAT）；worktree `npm ci`；`npm run test:unit`（附數字）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1071 — PLAN-073 W2：總覽設定表的編輯畫面與文件

## 背景

PLAN-073 W1（T1070，已合併 `main` `5d524203`）完成了主機端：純函式 `src/lib/ct-config-edit.ts`（`parseConfigValueRules`、`checkConfigValue`、`editTowerConfigText`、`inspectTowerConfigText`、`configContentSha256`）與 proxied `ct:update-config`（preload `ctConfig.update`），並修了 BUG-264（global 路徑跟著 `CLAUDE_CONFIG_DIR`）。本單把它接到「塔台 › 指揮塔 › 總覽」的 `*config` 表上，並改寫 CLAUDE.md 與 docs 裡「總覽唯讀」的規則。

CT 已確認扁平與 `control-tower:` map 兩種設定檔都正式支援（CT D1106）。

## 驗收

- [x] ✎ / ＋ 新增設定入口與編輯 Dialog（控制項、層選擇與停用原因、移除此層設定、提示、錯誤碼文字、`CONFLICT` 重讀、舊 server 停用）
- [x] 儲存後生效提示（下次開工或 `*rescan`；`auto-session` 另提示 `--set-role`）
- [x] i18n 三個 locale、CSS；既有總覽畫面不變
- [x] CLAUDE.md 該節、`docs/agent-guide/ct-tower-overview.md`、檔頭註解
- [x] 元件測試、隔離實例 e2e、不回歸清單、unit / build / 兩個 typecheck

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

- **狀態**：DONE（W2 範圍全部完成：畫面、i18n、CSS、CLAUDE.md / docs、檔頭註解、元件測試、隔離實例 e2e）
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`、`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 前 5 個可測項目（`src/components/TowerOverview.tsx` 等）都存在，PASS；C-2 工單沒有 `branch` 欄位。`CT_HOME` 已設，`CT_WORKTREE_BRANCH` = `ct/T1071`。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）
- **模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`；沒有問塔台的問題
- **branch**：`ct/T1071`
- **base_sha**：`07708eca336cb0ac433e44e4cc1bb8b57631cd6c`
- **validated_sha**：`fad27fb4856ea9bf5e47e7c571ea2490567f24f9`（驗證跑在提交前的工作樹，內容與這個 commit 完全相同；驗證後沒有再改產品檔）
- **head_sha**：`fad27fb4856ea9bf5e47e7c571ea2490567f24f9`
- **產品 commit**：`fad27fb4` feat(ct-overview): *config edit dialog (T1071, PLAN-073 W2)
- **worktree**：`git -C "$CT_WORKTREE" status --porcelain` 為空
- **session_id**：865a01a8-fcb8-4005-a4af-da11fd9fb180

### 互動紀錄

- [11:37] 開工；yolo、不互動。先讀 T1069 回報區〈調查結論〉1～8、〈推薦與拆單建議〉W2，T1070 回報區〈實作內容〉〈遭遇問題〉與〈塔台補充（執行中 #1）〉的給 W2 備註。worktree `npm ci` exit 0。
- 三個節點（驗證前、產品 commit 前、填回報前）的塔台補充檢查都沒有新段落。

### 實作內容

**新元件 `src/components/TowerConfigEditDialog.tsx`**
- 一律經 `ModalOverlay`（`dialog-overlay`），有 [X]（`aria-label` = `common.close`）與「取消」，`onEscape` = 取消；遮罩不掛點擊、不加 `keydown` listener。
- 標頭：鍵名（新增模式為下拉，只列預設表內、所選層還沒有的鍵）、說明與有效值原文（`rule.validValuesRaw`，預設表原始儲存格）、「預設表沒有這個鍵」。
- 三層現值（project / global / 預設，沒有寫「—」），標出生效中的層。
- 寫到哪一層：單選 project / global，預設 project（project 整層不可寫而 global 可寫時預設 global，見〈遭遇問題〉）。停用原因：讀取中、無法讀取、YAML 錯誤、主機 BAT 較舊、找不到 global 位置；鍵層級原因（`inspectTowerConfigText` 判為唯讀的鍵、預設表沒有的鍵不能新增到該層）只停用儲存 / 移除。global 是舊路徑時提示 BAT 寫在舊檔、可請塔台遷移。
- 控制項依 `parseConfigValueRules` 的 `kind`：`toggle` 開關（寫回原本那對字面值，`true`/`false` 不變 `on`/`off`）、`enum` 下拉、`range` 數字輸入（min / max）、`literal-range` 下拉＋「數字…」、`enum-placeholder` 下拉＋「其他（adapter id）…」文字欄、`free` 文字欄＋「BAT 無法檢查這個值，以塔台判斷為準」。`methodology*`（`adapterId` 規則）另一行「adapter 是否存在由塔台在派工時判斷」。
- 值以 `checkConfigValue` 即時檢查，不合法顯示原因並停用儲存；值與該層現值相同也停用。
- 提示：寫 global 但 project 有這個鍵 →「project 層有設定，這個值不會生效」；所選層有這個鍵且值與下層相同 →「與下層相同，可改用『移除此層設定』」。
- 「移除此層設定（改用下層的值）」只在所選層有這個鍵時出現（`op: 'remove'`、不送值）。畫面不寫 reset。
- 儲存：`expectedHash` = `configContentSha256(顯示時所讀內容)`（檔案不存在送 `null`）；project 帶 `workspaceFolder`。結果以 `code` 對應 i18n（不顯示主機 `message`）；`CONFLICT` 顯示「檔案已被其他程式修改，已重新讀取，請再確認一次」並重讀，Dialog 保持開著、輸入保留；呼叫被拒且是 `No handler for channel` → 兩層停用（project 不退回本機寫）。

**`src/components/TowerOverview.tsx`**
- 每列「✎」（`.ct-overview-config-edit`），層狀態列下方「＋ 新增設定」（只在讀得到預設表時）；只有 `ControlTowerPanel` 傳 `configEdit` 時出現，沒傳時表格與原本相同（待辦分頁測試直接掛 `TowerOverview` 不受影響）。
- `configEditLayers`：project / global 各層可否寫入、要雜湊的內容、各鍵可否編輯；`ct:read-config-sources` 或 `ct:update-config` 不支援 → 兩層 `unsupported`。
- 檔頭註解改寫（唯讀，例外是設定編輯）。

**`src/components/ControlTowerPanel.tsx`**：`configEdit` 綁定——儲存後 toast（「已把 <鍵> 寫入 <層>。執行中的塔台要到下次開工或 *rescan 才會套用。」／移除版；`auto-session` 另加「要等塔台下次 --set-role 才會改變分頁模式」）；global 儲存後 `loadConfigSources`，project 靠既有 watcher；`CONFLICT` 重讀該層；舊 server 旗標每個工作區一份（切換工作區重設）。

**i18n**：`controlTower.overview.edit.*`（en / zh-TW / zh-CN，key 一致）。**CSS**：`control-tower.css` 新增 Dialog 與 ✎ 樣式；可編輯的列另用 `.ct-overview-config-row-editable` 多一欄，原 `.ct-overview-config-row` 規則不動。

**文件**
- CLAUDE.md「指揮塔總覽（T0701，D184）」節：唯讀那點改成「唯讀，例外是 `*config` 表經 `ct:update-config` 只寫 project `_tower-config.yaml` 與 global config 的單一鍵（PLAN-073）」；新增一點列必守規則（只寫一個鍵、逐行改寫＋重新解析驗證、雜湊比對、不進 `HELPER_CHANNEL_ROLES`、日誌不記值、只寫檔不通知塔台、舊 server 兩層停用）與唯一實作位置。`##` 標題不變，該節 7 行。
- `docs/agent-guide/ct-tower-overview.md`：必守規則、唯一實作位置表、R2 表（global 改 `${CLAUDE_CONFIG_DIR:-~/.claude}`、預設層補 `CODEX_HOME` / agy / plugin）、新節「編輯設定（PLAN-073）」（寫入格式、值的檢查與退路、channel、衝突、畫面）、遠端工作區、已知限制（雜湊到 rename 的競爭窗、塔台分頁另設 `CLAUDE_CONFIG_DIR`、舊路徑不遷移、舊 server 第一次儲存才知道等）、驗證清單。
- 檔頭註解：`TowerOverview.tsx`、`src/lib/ct-tower-overview.ts`、`electron/handlers/ct-config.ts`（只改檔頭註解）。

**主機端**：`ct:update-config`、`src/lib/ct-config-edit.ts` 未改（channel 契約、權限、日誌格式不變）。

**改動檔案**（皆在 `affects_files` 內）：新增 `src/components/TowerConfigEditDialog.tsx`、`src/components/__tests__/tower-config-edit-dialog.test.tsx`、`e2e/t1071-ct-config-edit.spec.ts`；修改 `src/components/TowerOverview.tsx`、`src/components/ControlTowerPanel.tsx`、`src/lib/ct-tower-overview.ts`（檔頭註解）、`src/locales/en.json`、`src/locales/zh-TW.json`、`src/locales/zh-CN.json`、`src/styles/control-tower.css`、`electron/handlers/ct-config.ts`（檔頭註解）、`CLAUDE.md`、`docs/agent-guide/ct-tower-overview.md`。

### 驗證

| 關卡 | 結果 |
|---|---|
| worktree `npm ci` | exit 0 |
| `npm run test:unit` | **PASS**：Test Files 610 passed / 2 skipped（612）；Tests 10896 passed / 44 skipped（10940） |
| `npx vite build` | exit 0 |
| `npm run typecheck` | 0 |
| `npm run typecheck:electron` | 0 |
| 元件測試 `tower-config-edit-dialog.test.tsx` | 27 passed |
| e2e `e2e/t1071-ct-config-edit.spec.ts`（隔離實例） | 1 passed（E1–E4 全 PASS） |

元件測試涵蓋：✎ / ＋ 出現條件（CT 沒裝時沒有 ＋、既有鍵自由輸入）；說明、有效值原文、三層與生效層；每種控制項（toggle on/off 與 true/false、range 超出範圍停用、literal-range「數字…」、enum、enum＋adapter id 的保留字 / 格式拒絕與提示、free＋「BAT 無法檢查」、基本檢查）；層：global 不帶 `workspaceFolder`、`expectedHash` = 所讀內容的 SHA-256、檔案不存在送 `null`、global 儲存後重讀、project YAML 錯誤停用並預設 global、非單行值的鍵、舊路徑提示、預設表沒有的鍵不能新增到另一層；移除按鈕出現條件與 `op: 'remove'`；覆蓋提示、與下層相同提示；儲存後 toast（含 `auto-session`）；`CONFLICT` 重讀並以新內容雜湊再送；其他錯誤碼顯示 i18n、不顯示 `message`；舊 server（`ct:update-config` 或 `ct:read-config-sources` 沒有 handler）兩層停用且重開仍停用；新增設定的鍵清單隨層變化；Esc = 取消、點遮罩不關閉、[X] 關閉、都不寫入。

e2e（隔離 runtime、暫存工作區、暫存 HOME、暫存 `CLAUDE_CONFIG_DIR`，丟掉繼承的 `CLAUDE*` / `ANTHROPIC*`；需先 `npx vite build`）：
- E1 project 改值：`verbose` 開關 → 儲存 → 檔案只改第 3 行（`verbose: on        # trailing comment` → `verbose: off       # trailing comment`，行尾註解欄位保留），其他註解不變；不按重新整理，列即顯示 `off`（project）；toast 為生效提示。
- E2 global 改值：`auto-session` → global → `on` → 在暫存 `CLAUDE_CONFIG_DIR` 下建立 `control-tower-data/config.yaml`，內容 `control-tower:\n  auto-session: on\n`；列顯示 `on`（global）。
- E3 project 移除：`archive_days` → 移除此層設定 → 只刪那一行、上方歷史註解保留；列回到預設 `14`。
- E4 暫存 HOME 下沒有任何 CT 設定檔；真實家目錄的兩個 CT global 設定檔前後 stat 相同（只 stat，不讀不寫）。沒有碰使用者正在用的 BAT。

### 相關通過案例

本專案沒有客戶驗收案例表（`customer_acceptance_gate` 未開），以工單列的不回歸清單逐一核對：

| 案例 | 判定 |
|---|---|
| `tower-overview.test.tsx`（總覽各狀態、R2 三層與被覆蓋值、遠端不支援、R5 自動更新） | 未改動、全過；`configRow` 讀的 `.ct-overview-config-value` / `.ct-overview-source` 不變 |
| `ct-tower-overview.test.ts`、`ct-config-edit.test.ts` | 未改動、全過 |
| `dialog-escape.test.tsx`（每個 Dialog 有 `onEscape`、不加 keydown listener） | 全過；新 Dialog 給 `onEscape`，`NO_ESCAPE_DIALOGS` 不變 |
| `dialog-no-outside-close.test.tsx`（遮罩經 `ModalOverlay`、無點擊 handler） | 全過 |
| `i18n-completeness.test.ts` | 全過（三個 locale 的 `edit.*` key 一致） |
| `inbox-panel.test.tsx`（直接掛 `TowerOverview`）、`control-tower-panel-read-errors` / `-toasts`、`ct-card-tooltip-frontmatter-t0998` | 全過；沒傳 `configEdit` 時表格與原本相同 |
| e2e `v072-pre7-claude-panel-ui.spec.ts` B3 讀的 `.ct-overview-layer` / `.ct-overview-config-row` | 結構不變（「＋ 新增設定」放在 `.ct-overview-layers` 之外）；本單未重跑該 spec（需內嵌 claude 與假 API） |

### 遭遇問題

- 無阻斷問題。
- 偏離 / 補充設計（理由）：
  - 層的預設：照設計預設 project；只有 project 整層不可寫（YAML 錯誤、讀取失敗）而 global 可寫時預設 global，避免一打開就選在停用的選項上。
  - 鍵層級的停用原因（非單行值、預設表沒有的鍵）不停用單選，只停用儲存 / 移除，讓使用者仍能切換查看各層狀態。
  - 「與下層相同」提示只在所選層已有這個鍵時出現（沒有這個鍵時沒有可移除的東西）。
  - `bad-adapter-id` 的文字不寫死 adapter id 格式與保留字，改說「格式依已安裝的 Control Tower」（規則來自主機的 `tower-config.md`）。
  - 舊 bat-server（有 `ct:read-config-sources`、沒有 `ct:update-config`）沒有探測 channel，要第一次儲存被拒才知道，之後該工作區兩層停用；已寫進 docs 已知限制。
- 塔台驗收建議（Tower 步驟，本單未做）：實機 WSL / SSH 遠端工作區寫入 project 與 global。
