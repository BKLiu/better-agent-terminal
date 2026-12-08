---
schema_version: 1
schema_kind: workorder
id: T1071
title: "PLAN-073 W2：指揮塔總覽 `*config` 表的編輯畫面（✎ / ＋ 新增設定、編輯 Dialog、改值與移除此層設定、生效提示），並改寫 CLAUDE.md 與 docs 的總覽唯讀規則"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-12-08T11:37:30+08:00"
started_at: "2026-12-08T11:37:40+08:00"
updated_at: "2026-12-08T11:37:40+08:00"
session_ids: []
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

- [ ] ✎ / ＋ 新增設定入口與編輯 Dialog（控制項、層選擇與停用原因、移除此層設定、提示、錯誤碼文字、`CONFLICT` 重讀、舊 server 停用）
- [ ] 儲存後生效提示（下次開工或 `*rescan`；`auto-session` 另提示 `--set-role`）
- [ ] i18n 三個 locale、CSS；既有總覽畫面不變
- [ ] CLAUDE.md 該節、`docs/agent-guide/ct-tower-overview.md`、檔頭註解
- [ ] 元件測試、隔離實例 e2e、不回歸清單、unit / build / 兩個 typecheck

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

### 互動紀錄

### 實作內容

### 驗證

### 相關通過案例

### 遭遇問題
