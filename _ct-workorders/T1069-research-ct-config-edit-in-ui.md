---
schema_version: 1
schema_kind: workorder
id: T1069
title: "研究：PLAN-073 在指揮塔總覽直接調整 CT 設定（global / project 兩層、改值與移除該層設定、只寫檔），提出設計與拆單"
type: research
status: PENDING
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-08T11:07:04+08:00"
updated_at: "2026-12-08T11:07:04+08:00"
session_ids: []
depends_on: []
related:
  - "PLAN-073；U-144：B（D742）、U-145：A（D743）、U-146：A（D744）、U-147：A"
  - "CLAUDE.md「指揮塔總覽（T0701，D184）」、「CT plugin 安裝（T0710）」；`docs/agent-guide/ct-tower-overview.md`、`docs/agent-guide/ct-plugin-install.md`"
  - "程式：`src/lib/ct-tower-overview.ts`、`src/components/TowerOverview.tsx`、`src/components/ControlTowerPanel.tsx`（`loadConfigSources`）、`electron/handlers/ct-config.ts`（`ct:read-config-sources`）、`electron/ct-install-detect.ts`"
  - "CT 定義：已安裝 CT 的 `references/tower-config.md`（§ 可用選項、§ 方法論設定鍵、§ 作用域與持久化、§ 寫入行為、§ 驗證規則）"
affects_files:
  - _ct-workorders/T1069-research-ct-config-edit-in-ui.md
renew_count: 0
互動模式: disabled
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 唯讀研究：只能寫本工單檔（`git commit --only _ct-workorders/T1069-research-ct-config-edit-in-ui.md`）。不改產品程式、不改 PLAN / BUG / `_ct-workorders/_*` 檔、不改任何 CT 設定檔（含本機 global config 與已安裝 CT 的檔案）。不切分支、不 push。"
  - "🔴 實驗只用拋棄式複本：要試寫入或解析，把設定檔複製到 session scratchpad 再操作，做完刪掉；不碰使用者正在用的 BAT 視窗與真實設定檔。"
  - "🔴 隱私（公開 repo，D176）：回報區不得貼權杖、env 值、家目錄（寫 `<使用者資料夾>`）、客戶 / 專案真名；引用設定檔內容只寫鍵名與範例值。"
  - "🔴 yolo：不得問使用者；判讀問題依 ct-exec § Questions For Tower 問塔台。"
---

# T1069 — 研究：在指揮塔總覽直接調整 CT 設定

## 研究目標

「塔台 › 指揮塔 › 總覽」的 `*config` 表（T0701）目前只能看。PLAN-073 要讓使用者直接在這張表上調整 CT 設定。使用者已決定：

- **範圍**（U-145：A，D743）：project（`<工作區>/_ct-workorders/_tower-config.yaml`）與 global 兩層都能改值，也能**移除某一層的設定**、改回繼承下層的值（對應 CT `*config reset`）。
- **生效方式**（U-146：A，D744）：BAT 只寫檔，不通知執行中的塔台；儲存後畫面提示「執行中的塔台下次開工或重讀設定才生效」。不和 CT 訂新契約。

請研究並回答：

1. **現況盤點**：總覽怎麼讀三層（預設 / global / project）、怎麼從已安裝 CT 的 `tower-config.md` 取得預設表與說明；目前能不能取得每個鍵的**有效值**（列舉值、布林、數字範圍、自由字串），取不到的鍵有哪些。
2. **值的檢查**：寫入前怎麼依已安裝 CT 的 `tower-config.md` § 可用選項 / § 方法論設定鍵 / § 驗證規則檢查（不在 BAT 寫死清單）；CT 沒裝、版本較舊、文件格式變了時怎麼退（例如改成唯讀或只允許自由輸入）；只在設定檔出現、預設表沒有的鍵怎麼處理。
3. **寫入格式**：`_tower-config.yaml` 有大量註解（本 repo 即是），寫回要保留註解、順序與其他鍵。比較可行做法（例：`package.json` 已有的 YAML 套件能否保留註解、逐行改寫扁平鍵、只支援扁平鍵），以及巢狀鍵、值需要引號（`auto_commit_format`、`project-prefix: ""`）、鍵不存在時新增、移除鍵（連同它的註解要不要移除）的規則。CT `*config --save` 的寫入行為（讀現有檔 → 合併 → 寫回）要對齊。
4. **global 路徑**：CT 寫 `${CLAUDE_CONFIG_DIR:-~/.claude}/control-tower-data/config.yaml`；BAT `ct:read-config-sources` 目前固定在 `homeDir` 底下，另有舊路徑 `~/.claude/control-tower-config.yaml`。核對兩邊在設了 `CLAUDE_CONFIG_DIR` 時是否讀寫不同檔（BAT 已有 `resolveClaudeConfigDir`，CLAUDE.md「Claude Agent SDK / CLI」節）；只有舊路徑時寫哪裡；檔案或目錄不存在時要不要建立。讀取端若有偏差，判斷是否屬既有 BUG（只在回報區寫建議，不開單）。
5. **寫入通道與安全**：project 與 global 各走哪條 IPC（既有 `fs:*` 沙盒 vs 新的 `ct:*` 寫入 channel）；遠端工作區（WSL / SSH / Docker）由視窗綁定的主機寫、舊 bat-server 沒有 handler 時停用編輯；路徑固定、不接受任意路徑參數；不進 `HELPER_CHANNEL_ROLES`（helper / PTY 權杖不能改 CT 設定）；日誌只記鍵名與層、不記值或檔案內容（評估值是否也該遮）。
6. **同時修改**：BAT 讀到之後、寫入之前，檔案被塔台 `*config --save` 或使用者手動改了怎麼辦（例：比對讀取時的內容雜湊，不符就拒絕並重讀）；寫入是否用暫存檔＋改名。
7. **畫面**：每列怎麼編輯（下拉 / 開關 / 數字 / 文字）、選擇寫到哪一層、移除該層設定的入口、被覆蓋的值與來源怎麼呈現、儲存後的生效提示；若用 Dialog，遵守 CLAUDE.md「Dialog 不因點擊外部關閉、Esc 統一」；i18n 字串；`methodology*` 鍵是否要特別處理或先不開放編輯。
8. **需要改的規則與文件**：T0701 / D184 的「總覽唯讀」改寫範圍（CLAUDE.md 該節、`docs/agent-guide/ct-tower-overview.md`、source guard 或測試若有守唯讀）。
9. **推薦**與**拆單建議**：每張實作單的範圍、`affects_files`、驗收（單元測試、隔離實例 e2e、遠端行為）、是否 worktree 隔離、建議順序；並列出需要告知 CT 塔台的事項（例如 BAT 寫入格式與 CT 讀取的相容性），沒有就寫「無」。

## 已知資訊

- 截圖（使用者提供）：總覽表欄位為鍵、生效值、來源徽章（`project` / `預設`），上方有「顯示被覆蓋的值」勾選框；預設層路徑顯示已安裝 CT 的 `references/tower-config.md`。
- 總覽目前 🔴 唯讀（CLAUDE.md「指揮塔總覽」節）：不寫 `_tower-config.yaml`、global config 或任何 CT 檔案。
- `_ct-workorders/` 已有 recursive `fs.watch`，project 層檔案變動會自動重讀；global / 預設兩層只在總覽變成可見與按 ↻ 時重讀。
- session 層（塔台 session 內 `*config` 不加 `--save` 的值）BAT 看不到，總覽的生效值不含它。

## 調查範圍

- BAT 原始碼與 docs（只讀）、已安裝 CT 的 `references/tower-config.md`（只讀）、拋棄式複本實驗（session scratchpad）。

---

## 回報區

> 以下由 sub-session 填寫，請勿在指揮塔 session 中編輯（唯一例外：`### 待塔台決策` 的 `塔台答覆 Q-n` 行由塔台新增）

### 完成狀態

### 互動紀錄

### 調查結論

### 推薦與拆單建議

### 遭遇問題
