# 指揮塔「總覽」：塔台狀態與 `*config`（T0701，D184）

> CLAUDE.md「指揮塔總覽（T0701，D184）」節的完整說明。CLAUDE.md 該節保留用途、必守規則、唯一實作位置與本檔連結。來源：BMad-Guide 塔台協作請求 `_request-2026-10-25-bat-overview-tower-state-config`（CT D338 / D340）。

## 用途

側欄「塔台 › 指揮塔 › 總覽」原本只認 `sprint-status.yaml`，沒有就只顯示「未找到 sprint-status.yaml」。CT v6 起只有 bmad 方法論的專案有這個檔。總覽改為依序顯示：

1. **塔台狀態**（R1）：最後更新、session、下一個編號、待辦（前 5 則）、進行中工單
2. **`*config` 參數**（R2）：每個鍵的生效值與來源層（`project` / `global` / `預設`）
3. **Sprint**（R3）：只有讀到 `sprint-status.yaml` 才顯示（內容沿用 `SprintDashboard`）；沒有時不顯示任何空狀態

## 必守規則

- 🔴 **唯讀**，例外只有一個：`*config` 表的 ✎ /「＋ 新增設定」經 `ct:update-config` 寫 project `_ct-workorders/_tower-config.yaml` 與 global config 的**單一鍵**（PLAN-073，見「編輯設定（PLAN-073）」）。`_tower-state.md`、其他 CT 檔、已安裝的 CT（預設層）一律不寫；不替 `_tower-state.md` 加摘要（由 CT 塔台寫）。
- 🔴 **編輯設定的必守規則**（PLAN-073）：
  - 一次只寫一個鍵（改值或移除）；不搬移鍵、不改檔案結構、不加註解。
  - 逐行改寫，寫回前以 js-yaml `CORE_SCHEMA` 重新解析，只有目標鍵改變才寫（否則 `UNSAFE_EDIT`）；js-yaml 只用來讀、不用來輸出（會刪掉所有註解）。
  - 雜湊比對：視窗送出它**顯示時所讀內容**的 SHA-256，主機寫入前重讀比對，不符回 `CONFLICT`，不自動合併。
  - `ct:update-config` 不進 `HELPER_CHANNEL_ROLES`（handler 另拒 `ctx.helper`），BAT MCP 不加 tool。
  - 日誌只記層、鍵、操作、結果碼，不記值、檔案內容與完整路徑。
  - BAT 只寫檔，不通知執行中的塔台（CT 在下次開工或 `*rescan` 才套用；`auto-session` 要等塔台下次 `--set-role`）。
  - 畫面用語是「移除此層設定（改用下層的值）」，不寫 reset（CT `*config reset` 只改 session，D746）。
- 🔴 **不切 Markdown 章節**（D184）：待辦與下一個編號只讀 frontmatter 摘要；沒有摘要就顯示提示，不用標題比對猜。「最後更新」是唯一的文字比對（見下）。
- 🔴 **遠端工作區不讀本機檔案冒充**：global / 預設兩層一律由視窗綁定的主機回答（`ct:read-config-sources` 是 proxied channel）；遠端 bat-server 沒有這個 handler 時顯示「遠端工作區無法讀取 global／預設」。
- 🔴 沒有 `status` 的工單檔不算 pending（R4，見下）。

## 唯一實作位置

| 項目 | 位置 |
|---|---|
| 解析（摘要、最後更新、預設表、config YAML、三層合併、工單分類） | `src/lib/ct-tower-overview.ts`（純函式，不讀檔） |
| 畫面 | `src/components/TowerOverview.tsx`（只在總覽分頁顯示時掛載） |
| 讀檔、監看、重新整理 | `src/components/ControlTowerPanel.tsx`（`loadTowerOverview`、`loadConfigSources`） |
| global / 預設兩層的讀檔 | `electron/handlers/ct-config.ts`（`ct:read-config-sources`，本機 main 與 headless 共用） |
| IPC 回傳型別 | `src/types/ct-config-sources.ts` |
| 設定編輯的純函式（有效值規則、值的檢查、逐行改寫、可編輯的鍵、雜湊） | `src/lib/ct-config-edit.ts`（`parseConfigValueRules`、`checkConfigValue`、`editTowerConfigText`、`inspectTowerConfigText`、`configContentSha256`；主機與 renderer 共用） |
| 設定寫入（主機端，權威檢查） | `electron/handlers/ct-config.ts`（`ct:update-config`，`updateCtConfig`；本機 main 與 headless 共用） |
| 編輯 Dialog | `src/components/TowerConfigEditDialog.tsx`；各層可否寫入 `configEditLayers`（`src/components/TowerOverview.tsx`）；寫入後的 toast 與重讀 `ControlTowerPanel.tsx`（`configEdit`） |
| 無狀態工單、`PAUSED`、`TODO` 別名、引用區塊狀態 | `src/types/control-tower.ts`（`WorkOrderStatus` 的 `UNKNOWN` / `PAUSED`、`FRONTMATTER_STATUS_ALIASES`、`extractQuotedField`） |

## R1 塔台狀態

### 摘要格式（契約 v1，CT 依此寫入）

`_ct-workorders/_tower-state.md` 開頭的 YAML frontmatter（檔案第一行是 `---`）：

```yaml
---
schema_kind: tower-state
summary_version: 1
updated_at: "2026-10-25T19:17:48+0800"   # ISO 8601，含時區
session: "第九十二 session"               # 選填，自由文字
next_ids:                                 # 選填，開放 map：鍵與值都照原樣顯示
  workorder: T0701
  decision: D184
  bug: BUG-171
todo:                                     # 選填，字串陣列，顯示前 5 則
  - "外部測試者A 驗收 BUG-165"
---
```

- 只在 `schema_kind == tower-state` 且 `summary_version` 是整數 ≥ 1 時採用。`summary_version` > 1 照樣讀認得的欄位（向前相容）。
- 未知鍵忽略；欄位缺少就不顯示那一項；`next_ids` 只收純量值（物件略過），`todo` 只收純量項目（空字串與物件略過）。
- YAML 以 `CORE_SCHEMA` 解析：不把未加引號的時間轉成 Date，`updated_at` 照原文顯示。
- 允許 UTF-8 BOM 與 CRLF。
- YAML 解析失敗或不符條件 → 當作沒有摘要，不丟例外。renderer 日誌記一行 `[ct-overview] _tower-state.md summary ignored: <原因>`：YAML 錯誤只寫 js-yaml 的 reason 與檔案行列（`YAML parse error: <reason> at line L, column C`，`describeYamlError`），🔴 不寫 js-yaml 的原文片段、檔案內容與路徑；`schema_kind` / `summary_version` 的值只在是短純量（字串 ≤ 40 字）時寫出，其他只寫型別。同一工作區的同一錯誤＋同一內容（FNV-1a 雜湊）只記一次，`_ct-workorders/` watcher 再觸發也不重記；內容或錯誤改變才再記，記過錯誤後恢復時記一行 `… summary error cleared`。去重狀態只在記憶體（`towerStateSummaryLog`，`src/lib/ct-tower-overview.ts`；T0894 / BUG-217）。
- CT 慣例：`next_ids` 是「下一個可用編號」，`todo` 一律字串。
- `bat_contract`（PLAN-068 W4 / T0906，BAT ↔ CT 契約 v2）：整數 ≥ 1 才採用（`TowerStateSummary.batContract`），缺少 / 非整數 / 小於 1 = 契約 v1；`towerStateBatContract` 取值。不升 `summary_version`、總覽不顯示這個欄位；用途是右側欄「待辦」分頁的版本判定，見 [tower-inbox.md](tower-inbox.md)。
- 專案前綴（PLAN-074 / T1073，CT 6.8.0）：`inbox_features` 含 `prefix` 且頂層 `id_prefix` 符合 `^[A-Z]{2,4}$` 時（`TowerStateSummary.idPrefix`，`inboxIdPrefix`），「下一個編號」的 `user` / `action` 顯示成 `XX-U-50` / `XX-A-4`（`displayNextIdValue`，只在值是 `U-n` / `A-n` 時）；其他鍵照原樣（`workorder` 的前綴是 CT 自己寫的），沒有前綴時全部照原樣。規則與各顯示點見 [tower-inbox.md](tower-inbox.md)「專案前綴（PLAN-074 / T1073）」。
- `todo` 的顯示（R6，T0906）：待辦分頁對這個工作區啟用（§6′ 相符）時，總覽的 `todo` 只顯示「N 則 → 在待辦分頁查看」，完整清單在待辦分頁；不相符、沒有傳 `workspaceId`、或狀態檔沒讀到時，照舊顯示前 5 則。判斷在 `ControlTowerPanel`（`useInboxVerdict`），`TowerOverview` 的 `todoInInbox` prop 只決定畫法。

### 沒有摘要時

- 「最後更新」：檔案內第一個符合 `最後更新\s*[:：]\s*(.+)` 的行，取出原文（含 markdown 符號）；取不到 → 顯示檔案修改時間並加註「（檔案修改時間）」。
- 不顯示待辦與編號，改顯示「塔台狀態檔沒有機器可讀摘要，待辦與編號請開檔查看。」與「📄 瀏覽檔案」（`openFileInFilesTab`，同工單卡片的開檔行為）。
- 沒有 `_tower-state.md` → 「沒有塔台狀態檔」。讀不到（例如 > 512 KiB，`fs:readFile` 上限）→ 顯示讀取錯誤。

### 進行中工單

沿用面板已載入的 `workOrders`（與上方計數同一份資料，不另外掃描）。分類唯一實作 `workOrderPhase`：

| 狀態 | 分類 | 總覽列出 |
|---|---|---|
| `PENDING` `URGENT` `IN_PROGRESS` `BLOCKED` `PARTIAL` `INTERRUPTED` `PAUSED` `FAILED` | open | ✅ |
| `DONE` `FIXED` `ABANDONED` | closed（= 面板既有「完成」toast 的三種） | — |
| `INVALID`（frontmatter 狀態不認得，例 `CLOSED`） | unknown | ✅（不默默藏起來） |
| `UNKNOWN`（完全沒有狀態，報告檔） | unknown | —（只在上方計數顯示 `N no status`） |

`FAILED` / `PARTIAL` / `BLOCKED` 列為 open：CT 的封存最終態雖含 `FAILED` / `PARTIAL`，但它們仍需塔台覆核（重派或補正為 `DONE`），總覽的用途是提醒，所以列出。

### 狀態的讀法（T0702，D185）

唯一實作 `parseWorkOrder`（`src/types/control-tower.ts`）。

- **`PAUSED`**：CT `*pause` 把進行中的工單改成 `⏸ PAUSED`（`interrupt-protocol.md`），`*resume` 改回 `IN_PROGRESS`。BAT 列舉有這個狀態：徽章 `⏸ Paused`（`ct-status-paused`，與 `INTERRUPTED` 同色）、open、總覽列出；工單卡片有「🔧 補救結案」、沒有「▶ 執行」（同 `INTERRUPTED`）；看板歸 `BLOCKED` 欄；排序同 `INTERRUPTED`。上方計數**不算** `active` / `pending`（`active` 只算 `IN_PROGRESS` / `URGENT`，`pending` 只算 `PENDING`）：暫停的工單在等緊急工單做完，不是待派、也不是正在跑，與 `INTERRUPTED` / `BLOCKED` 一樣只出現在總覽與 `N total`。
- **`TODO` = `PENDING`**：frontmatter `status: TODO`（不分大小寫）讀成 `PENDING`，顯示、計數、「▶ 執行」都與 `PENDING` 相同，沒有 `unknown_status` 警告；body 寫 `PENDING` 不算 drift。別名表 `FRONTMATTER_STATUS_ALIASES`，只為相容已經寫成 `TODO` 的舊單，CT 範本與塔台開單一律寫 `PENDING`。legacy（無 frontmatter）檔不套用別名。
- **引用區塊形式的狀態**（legacy parser）：`> 狀態:✅ DONE`、`> 狀態：DONE`（行首一個或多個 `>`、半形 / 全形冒號、值前的 emoji 照舊由 `extractStatusKeyword` 略過）。實作 `extractQuotedField`，**只用於狀態**（工單編號、標題、時間欄位不讀引用區塊）。順序：列表 / 表格 / 粗體三種讀到的值有狀態關鍵字就用它；沒有（含被 `| AC | 狀態 | 落地位置 |` 這類表頭搶先匹配）才試引用區塊，再來才是 `status:` 行。`> 本報告的狀態:…`（`狀態` 不在引號後第一個字）、`> 狀態:草稿`（沒有關鍵字）、沒有 `>` 的 `狀態:DONE` 都不採用，所以報告檔維持 `UNKNOWN`。
- 盤點（2026-10-25，唯讀）：BAT `_ct-workorders/` 223 檔全部有 frontmatter；BMad-Guide `_ct-workorders/` 188 檔中 12 檔沒有 frontmatter，狀態寫法只有 `- **狀態**：✅ DONE`（既有支援）與 `> 狀態:✅ DONE`（`T0098`）；兩邊 frontmatter 都沒有 `TODO` / `PAUSED`。BMad-Guide 封存區另有 11 檔：10 檔 `> 狀態:✅ DONE`、1 檔 `> 狀態：DONE`（全形冒號）。

## R2 `*config` 三層

| 層 | 來源（依序找第一個存在的檔） | 讀取方式 |
|---|---|---|
| 預設（Layer 1） | `${CLAUDE_CONFIG_DIR:-~/.claude}/skills/control-tower/references/tower-config.md` → `~/.codex/skills/…` → `$CODEX_HOME/skills/…`（與前一個不同時）→ agy 的 `~/.gemini/config/skills/control-tower/…`（T0992）→ 沒有手動安裝時 CT plugin 的複本（Claude，再 Codex，T0710）；讀 § 可用選項 表 | `ct:read-config-sources` |
| global（Layer 2） | `${CLAUDE_CONFIG_DIR:-~/.claude}/control-tower-data/config.yaml` → 舊路徑 `${CLAUDE_CONFIG_DIR:-~/.claude}/control-tower-config.yaml`（新路徑優先；BUG-264 / T1070 起跟著回答主機的 `CLAUDE_CONFIG_DIR`，同 CT ≥ 6.0.0-beta.1） | `ct:read-config-sources` |
| project（Layer 3） | `<工作區>/_ct-workorders/_tower-config.yaml` | `fs:readFile`（既有沙盒與遠端路徑） |

- 疊加順序 預設 → global → project（後者覆蓋前者）；列出三層讀到的**所有鍵的聯集**（不寫死清單）。排序：預設表的順序，再接只在檔案出現的鍵（字母序）。每列：鍵、生效值、來源；勾「顯示被覆蓋的值」另列下層的值。滑鼠移到列上顯示預設表的說明與有效值。
- 預設表：只讀 `可用選項` 標題之後的第一張表，到下一個標題為止；鍵與值去掉反引號（`` `"chore: …"` `` → `"chore: …"`，`空` 照原文）。
- config YAML：CT 格式把鍵放在 `control-tower:` map 底下（`tower-config.md` § 持久化檔案格式），本 repo 的舊檔是平的。兩種都讀：先頂層鍵，再 `control-tower` map 的鍵（同名時 map 優先）。值的顯示：字串照原文、空字串 `""`、布林 / 數字照字面、map / list 以 JSON。
- 某層的檔案 YAML 錯誤 → 該層略過並在層狀態列顯示錯誤。
- 畫面註明「不含塔台本次對話裡的臨時設定（session 層）」：session 層只在塔台對話裡，磁碟上看不到。
- `ct:read-config-sources` 回傳 `{ homeDir, global, defaults }`，每層 `found`（`path` + `content`）/ `missing`（`tried`）/ `error`（`path` + `error`）。檔案不存在 → 試下一個；存在但讀不了（> 512 KiB、權限）→ 回 `error`，不退到下一個候選。不帶參數，路徑固定在 `homeDir` 底下，無法被指到別處。

## 編輯設定（PLAN-073）

PLAN-073：W1 主機端（T1070）、W2 畫面與文件（T1071）；設計來源 T1069 回報區〈調查結論〉。使用者決定：project 與 global 兩層都能改值、也能「移除此層設定」（U-145：A、U-146：A、U-149：A）；BAT 只寫檔、不通知塔台；CT 確認扁平與 `control-tower:` map 兩種檔案都正式支援（CT D1106，D751）。

### 寫入格式（`editTowerConfigText`）

- 只改目標鍵那一行：保留 BOM、每行原本的 CRLF / LF、檔尾有無換行、縮排、行尾 `# 註解`（盡量維持註解欄位）。
- 鍵的位置：頂層 `key: value`（扁平檔，本 repo 即是）與 `control-tower:` map 的第一層。兩處都有同一個鍵 → 改值兩處都改、移除兩處都刪（否則刪了 map 的會露出扁平的值）。
- 新增：有 `control-tower:` map → 放在 map 最後一個條目之後（同縮排）；扁平檔 → 檔尾空一行加頂層一行；空檔或只有註解 → 寫成 `control-tower:` map。不加註解、不把扁平鍵搬進 map（也不反向）。
- 移除：只刪鍵那一行，上方註解保留（常是變更歷史）。例外：移除讓 `control-tower:` map 變成沒有條目時，標頭一起刪（否則讀成 `control-tower: null`）。
- 值的寫法（`scalarForConfig`）：空字串 `""`；以 `CORE_SCHEMA` 讀回字串相同就不加引號（`on`、`true`、`14`、`D:\adapters\x`）；否則含 `\` 用單引號（`'` 寫成 `''`），其餘雙引號（JSON 跳脫）。
- 安全網：寫回前以 `CORE_SCHEMA` 重新解析，與「原解析只改目標鍵」的預期結果比對，不同就拒絕（`UNSAFE_EDIT`）。值不是單行純量（block `|` / `>`、flow `{}` / `[]`、續行、anchor / alias / tag）的鍵 → 這個鍵在該層唯讀（`inspectTowerConfigText` 的 `editable: false`，畫面寫「這個值不是單行值，請直接編輯檔案」）；YAML 錯誤或重複鍵 → 整層唯讀。

### 值的檢查（`parseConfigValueRules` / `checkConfigValue`）

- 規則一律從回答請求的主機讀到的 `tower-config.md` § 可用選項 第一張表的**原始儲存格**解析，不在 BAT 寫死清單。renderer 用同一個純函式先檢查（即時提示、停用儲存），主機再檢查一次（權威）。
- 分類（`kind`）與控制項：

  | `kind` | 例 | 控制項 |
  |---|---|---|
  | `toggle` | `` `on` / `off` ``、`` `true` / `false` `` | 開關；寫回原本那對字面值（`on`/`off` 不會變成 `true`/`false`） |
  | `enum` | `auto-session` | 下拉（字面值，區分大小寫）；檔案裡的未知值照樣列出、標為不合法 |
  | `range` | `` `0` - `365` `` | 數字輸入（min / max）；只收正規整數（`05`、`3.0` 不收） |
  | `literal-range` | `` `0`，或 `5` - `95` `` | 下拉選字面值或「數字…」→ 數字輸入 |
  | `enum-placeholder` | `` `auto` / `none` / `<adapter id>` `` | 下拉加「其他（adapter id）…」→ 文字欄；格式取 § 方法論設定鍵 › 值的驗證（CT 6.6.0 `[a-z0-9-]+`），保留字（`auto` / `none` / `inherit`）不是 id；另寫「adapter 是否存在由塔台在派工時判斷」 |
  | `free` | `project-prefix`、`auto_commit_format`、`methodology_adapters_path` | 文字欄；寫「BAT 無法檢查這個值，以塔台判斷為準」 |

- 所有值的基本檢查：單行、≤ 200 字、不含控制字元（含 U+2028 / U+2029）。
- 退路：

  | 情況 | 行為 |
  |---|---|
  | 鍵的有效值解析不出來 | 自由輸入＋「BAT 無法檢查」 |
  | CT 沒裝（預設層 missing）或 § 可用選項找不到 | 檔案裡已有的鍵仍可改值、移除（自由輸入）；沒有「＋ 新增設定」 |
  | 只在設定檔出現、預設表沒有的鍵（含舊版 CT 沒有的鍵、刻意不在表內的 `gp-prefix`） | 標「預設表沒有這個鍵」；有這個鍵的層可改值 / 移除，其他層停用（「預設表沒有這個鍵，不能新增到這一層」） |
  | 某層 YAML 錯誤 | 該層整層停用（層狀態列原本就顯示錯誤），請手動修檔 |

### channel `ct:update-config`

- 參數 `{ layer: 'project' | 'global', workspaceFolder?, key, op: 'set' | 'remove', value?, expectedHash: string | null }`；回傳 `{ ok: true, layer, created }` 或 `{ ok: false, code, message? }`，`code` = `CONFLICT` / `INVALID_VALUE` / `UNSAFE_EDIT` / `NOT_ALLOWED` / `PARSE_ERROR` / `IO_ERROR`。🔴 參數、回傳、錯誤碼是 T1070 的契約，不得單方更改。
- project：`workspaceFolder` 是工作區根目錄（path-aware 分類，遠端做 `toServer` 轉換）；主機以 `pathGuard`（Electron：視窗 registry；headless：`SyncedWorkspaceRoots`）檢查，自己組 `<workspaceFolder>/_ct-workorders/_tower-config.yaml`，`_ct-workorders/` 不存在就拒絕、不建目錄。
- global：不吃路徑。新路徑存在 → 寫新路徑；只有舊路徑 → 寫**舊路徑**（CT 整檔降級，新檔存在就完全不讀舊檔；BAT 不遷移，畫面提示可請塔台遷移）；都沒有 → `mkdir -p control-tower-data` 建新檔（`control-tower:` map）。
- 新增鍵只限表內的鍵；key 須符合 `^[A-Za-z0-9_-]+$` 且不是 `control-tower`。
- 原子寫入：同目錄暫存檔 `<file>.bat-tmp-<12 hex>` → POSIX 套用原檔權限 → `rename`；Windows `EPERM` / `EBUSY` 退避重試最多 3 次，仍失敗回 `IO_ERROR`，不退成就地覆寫。
- 權限與日誌：不進 `HELPER_CHANNEL_ROLES`、`ctx.helper` → `NOT_ALLOWED`；日誌一行 `[ct-config] update layer=<project|global> key=<鍵> op=<set|remove> result=<ok|代碼>`（global 另加 `target=<new|legacy|created>`），不記值、內容、路徑。
- 分類：`PROXIED_CHANNELS`、`PATH_ARG_SCHEMA`（`workspaceFolder`）；回傳不含路徑。

### 衝突

- 視窗送 `expectedHash` = 顯示時所讀內容的 SHA-256（UTF-8，BOM 算進去；檔案不存在送 `null`，`configContentSha256`）。主機重讀算同一個雜湊，不符（含「原本不存在、現在存在」與反向）→ `CONFLICT`。
- 畫面：顯示「檔案已被其他程式修改，已重新讀取，請再確認一次」，重讀該層（project `loadTowerOverview`、global `loadConfigSources`），Dialog 保持開著、使用者輸入的值保留，再按儲存時用新內容的雜湊。不自動合併。

### 畫面

- 入口：每列右側「✎」（`.ct-overview-config-edit`，`aria-label` =「編輯 <鍵>」）；層狀態列下方「＋ 新增設定」（`.ct-overview-config-add`），只在讀得到預設表時出現，從表內、所選層還沒有的鍵挑。`TowerOverview` 沒有收到 `configEdit`（例如待辦分頁測試直接掛 `TowerOverview`）時兩者都不出現，表格與 T0701 相同。
- Dialog（`TowerConfigEditDialog`）：
  - 標頭：鍵名（新增時是下拉）、說明與有效值原文（預設表）、「預設表沒有這個鍵」。
  - 三層現值：project / global / 預設各一列，沒有的寫「—」，標出生效中的層。
  - 寫到哪一層：單選 project / global，預設 project（project 整層不可寫而 global 可寫時預設 global）。不可寫的層停用並寫原因：讀取中、無法讀取、YAML 錯誤、主機 BAT 較舊（`No handler for channel`）、找不到 global 位置（`ct:read-config-sources` 失敗）；鍵層級的原因（單行以外的值、預設表沒有的鍵）只停用儲存 / 移除，單選仍可切換查看。global 是舊路徑時提示 BAT 寫在舊檔、可請塔台遷移。
  - 值的控制項依 `kind`（上表）；不合法時在下方顯示原因並停用「儲存」；值與該層現值相同也停用。
  - 即時提示：寫 global 但 project 有這個鍵 →「project 層有設定，這個值不會生效」；所選層有這個鍵且值與下層相同 →「與下層相同，可改用『移除此層設定』」。
  - 按鈕：「移除此層設定（改用下層的值）」只在所選層有這個鍵時出現（`op: 'remove'`，不送值）；「取消」；「儲存」。
  - 🔴 T0563 / T0567：`ModalOverlay`、[X] 與取消、`onEscape` = 取消；遮罩不掛點擊；不自己加 `keydown` listener。
- 錯誤：以回傳的 `code` 對應 i18n（`controlTower.overview.edit.error.<code>`），🔴 不顯示主機的 `message`。呼叫被拒（`No handler for channel`，舊 bat-server）→ 記在 `ControlTowerPanel`（每個工作區，切換工作區重設），兩層都停用，🔴 project 層也不退回本機寫；`ct:read-config-sources` 也沒有的主機一開始就兩層停用。
- 儲存後：Dialog 關閉，toast「已把 <鍵> 寫入 <層>。執行中的塔台要到下次開工或 *rescan 才會套用。」（移除另一句）；鍵是 `auto-session` 另加「auto-session 要等塔台下次 --set-role 才會改變分頁模式」（BAT 的 yolo 判斷看塔台宣告，不看檔案）。project 層靠既有 `_ct-workorders/` watcher 重讀；global 層儲存後主動 `loadConfigSources`。
- 既有顯示不變：「不含 session 層」說明、「顯示被覆蓋的值」、來源徽章、tooltip。可編輯時列的格線多一欄（`.ct-overview-config-row-editable`）。
- i18n：`controlTower.overview.edit.*`（en / zh-TW / zh-CN）。

## R3 sprint-status.yaml

`loadSprintStatus` 照舊（`getSprintYamlPaths` 的五個位置）。讀到 → 總覽最後一區顯示 `📊 Sprint` + `SprintDashboard`；讀不到 → 不顯示。Kanban / Epics / Workflow 分頁不變。

## R4 pending 計數

- 原因（查證屬實）：legacy parser（沒有 frontmatter 的檔）找不到任何狀態欄位時預設回 `PENDING`，報告檔（`T0022-research-report.md` 等）因此被算成 pending。
- 修正：找不到狀態 → `UNKNOWN`（`❔ No status`），上方計數另列 `N no status`，`pending` 只算 `PENDING`。工單卡片沒有「▶ 執行」按鈕（只給 `PENDING` / `URGENT`）。
- 同編號去重：`T0177-report-….md` 與 `T0177-….md` 同時存在時，既有去重保留檔名排序在前的檔，報告可能把真正的工單藏起來。修正：同 ID 時有狀態的檔優先於 `UNKNOWN`。
- BMad-Guide 實測（2026-10-25，唯讀）：修正前 `9 pending`（報告檔；另有 5 張工單被同編號報告藏起來）；修正後 `0 pending`、`9 no status` → 去重修正後 `4 no status`，`done` 多 5。
- T0702 實測（2026-10-25，唯讀，以面板同一套 parser + 去重計數）：BMad-Guide `_ct-workorders/` `done 171 / no status 4` → `done 172 / no status 3`（`T0098` `UNKNOWN` → `DONE`，其餘 `active 3`、`pending 0` 不變）；BAT `_ct-workorders/` 前後相同（`active 1`、`done 215`、`inactive 2`）。封存區（勾「含封存」時）BMad-Guide `done 129 / no status 11` → `done 140 / no status 0`；BAT 封存區不變。改變的只有寫成引用區塊狀態的 12 檔，報告檔全部維持 `UNKNOWN`。

## R5 自動更新

| 來源 | 什麼時候重讀 |
|---|---|
| `_tower-state.md`、`_tower-config.yaml`、`T*.md`、`sprint-status.yaml`（`_ct-workorders/` 內） | 既有 `fs.watch(ctDirPath)`（recursive，500 ms debounce）觸發的 `reloadAll`；`.git` 監看觸發的 `reloadAll`；↻ 重新整理 |
| global config、已安裝 CT 的 `tower-config.md`（`_ct-workorders/` 外） | 總覽變成可見時（切到總覽分頁、面板顯示、切換工作區）與 ↻ 重新整理。不另外監看、不輪詢、不監看整個 `~/.claude/` |

切換工作區時清空上一個工作區的總覽資料；非同步讀取結果屬於已離開的工作區時丟棄（`isStale`，同 BUG-127）。

`_ct-workorders/` 的監看自 T0906 起經 `acquireDirWatch`（`src/stores/ct-dir-watch.ts`）：同一視窗內指揮塔與待辦分頁的資料來源共用一個 `fs:watch`，最後一個使用者離開才 `fs:unwatch`（主行程的 watcher 沒有計數，兩邊各自 unwatch 會互相關掉自動更新）。`_bmad-output/` 與 `.git` 的監看不變。

## 遠端工作區（WSL / SSH / Docker）

- project 層：既有 `fs:readFile` proxied 路徑（遠端主機的檔案）。
- global / 預設：`ct:read-config-sources` proxied 到視窗綁定的 bat-server，讀**遠端使用者**的家目錄（headless `createHeadlessCtConfigModule`，`host.homeDir` = `os.homedir()`）。遠端沒有安裝 CT → 「找不到已安裝的 Control Tower，預設值未知」。
- 遠端 bat-server 早於 T0701（沒有 handler，`No handler for channel: ct:read-config-sources`）→ 兩層都顯示「遠端工作區無法讀取 global／預設（遠端主機的 BAT 版本較舊）」，不 fallback 本機。沒有 live 連線 → proxied IPC 照既有規則拒絕，顯示讀取錯誤。
- 編輯設定（PLAN-073）：`ct:update-config` 也是 proxied，兩層都由視窗綁定的主機寫入（project 經 `toServer` 轉換、headless 以 `SyncedWorkspaceRoots` 檢查；global 是遠端使用者的 `${CLAUDE_CONFIG_DIR:-~/.claude}`）。遠端 bat-server 早於 T1070 → `No handler for channel` → 兩層停用，不 fallback 本機；沒有 live 連線 → proxied IPC 拒絕，顯示「儲存失敗」。實機 WSL 寫入列為塔台驗收步驟。
- T0711：回傳另有選填的 `installs`（`{ claude, codex }`，每個 agent `manual: { version } | null`、`plugin: { version, marketplace } | null`，偵測規則見 [ct-plugin-install.md](ct-plugin-install.md)「3-4」）。既有三個欄位的名稱、型別、語意不變。

### 兩種安裝並存的提示（T0711）

- 同一個 agent（Claude 或 Codex）**同時有**手動與 plugin 安裝時，在層狀態列「預設」那一行底下加一行（`.ct-overview-dual-install`，Claude 在前）；只裝一種、都沒裝、`installs` 不存在（早於 T0711 的 bat-server）或格式不對 → 不顯示任何東西、不報錯。
- 兩邊版號都讀得到且不同 → 警示（`⚠️`，`data-level="warn"`）；相同或任一讀不到 → 資訊（`ℹ️`，`data-level="info"`）。讀不到的版號從文字省略。
- 文字（i18n `controlTower.overview.dualInstall` / `dualInstallVersion`，三個 locale）：「Claude：CT 同時以 zip（v5.13.2）與 plugin（v5.14.0）安裝；/ct-exec 使用的是 zip 那份。要改用 plugin，請移除手動安裝的 ct-* skill 目錄。」Codex 那行寫 `$ct-exec`。
- 🔴 只提示：不改、不刪任何安裝檔或設定檔，不加移除按鈕。整理唯一實作 `dualInstallNotices`（`src/lib/ct-tower-overview.ts`，純函式，對遠端回傳做防禦）、畫面 `DualInstallRow`（`src/components/TowerOverview.tsx`）。
- 樣式沿用既有 class（`.ct-overview-hint` 底色框；警示文字用 `.ct-validation-warn` 的橘色），沒有新增 CSS。

- channel 分類：`PROXIED_CHANNELS`、`PATH_FREE_CHANNELS`（無參數）、`SERVER_PATH_RESULT_CHANNELS`（回傳的檔案路徑只供顯示，維持 server 形式）。

## 卡片標題 tooltip 與 YAML 表格（T0998，D568 / D569 / D570）

- 標題 tooltip：「工單」「臭蟲」「待辦池」「決策」四個頁籤的卡片標頭（`.ct-order-header` / `.ct-bug-header` / `.ct-backlog-header` / `.ct-decision-header`）以原生 `title` 屬性顯示「編號＋完整標題」，標題文字照舊以 CSS 截斷；讀不到的工單顯示完整的讀取錯誤。文字唯一實作 `ctItemTooltip`（`src/lib/ct-frontmatter-summary.ts`）。
- YAML 表格：「工單」「臭蟲」「待辦池」展開後以兩欄表格（欄位 / 值，元件 `CtFrontmatterTable`）只列重點欄位；🔴 欄位清單只在 `CT_FRONTMATTER_SUMMARY_KEYS`（同檔）改。工單：`id`、`status`、`type`、`priority`、`sizing`、`created_at`、`started_at`、`completed_at`、`target_version`、`depends_on`、`isolation`、`renew_count`；臭蟲：`id`、`status`、`severity`、`created_at`、`updated_at`、`impact`、`links.discovered_in`；待辦池：`id`、`status`、`priority`、`created_at`、`updated_at`。frontmatter 沒有的欄位不列；卡片自己已有的列（工單的 建立 / 開始 / 規模，臭蟲 / 待辦池的 建立）不重複。完整內容由既有〔瀏覽檔案〕查看（工單表格下方一行提示）。決策沒有 frontmatter，只有 tooltip。
- 值：空值（null、空字串、`[]`、`{}`）顯示 `—`；陣列一行以 `, ` 連接；物件 `k: v; k2: v2`；換行折成空白；超過 `CT_FRONTMATTER_VALUE_MAX_CHARS` = 120 字截斷加 `…`，滑過儲存格顯示全文；欄寬不足時 CSS 再以 `…` 截斷。🔴 一律 React 文字節點（不解譯 HTML / Markdown）。
- 資料來源（🔴 不新增 IPC / 讀檔 channel）：工單沿用既有讀檔，`parseWorkOrder` 的 frontmatter 路徑把解析後的物件放在 `WorkOrder.frontmatter`；臭蟲 / 待辦池用展開時既有的 `fs.readFile`（`detailCache`）內容，以 `parseCtFrontmatterObject` 解析（`parseFrontmatterYaml`，`schema_kind` 不符或解析失敗 → 不顯示表格）。legacy 檔（沒有 frontmatter）不顯示表格，其他照舊。
- 表格內的點擊不收合卡片（可選取文字）；按鈕、篩選、計數、臭蟲 / 待辦池展開後的 Markdown 內容不變。

## 已知限制

- global / 預設兩層不監看：在 BAT 外改 global config 或升級 CT 後，要切回總覽或按 ↻ 才會更新。
- 編輯設定（PLAN-073）：
  - 雜湊比對到 `rename` 之間仍有極短的競爭窗。反方向有保護：塔台的 `*config --save` 是 LLM 以 Edit / Write 改檔，Claude Code 的 Edit 會發現檔案被改過、要求重讀。
  - 塔台分頁以 `customEnv` 另設 `CLAUDE_CONFIG_DIR` 時，BAT 主機的 env 與該分頁不同，總覽讀 / 寫的 global 檔可能不是該塔台用的那個，BAT 無從得知。
  - global 只有舊路徑時寫舊檔，不替使用者遷移。
  - 不偵測 adapter 是否存在（不做 CT `*config methodology` 的「解析結果」欄）。
  - 舊 bat-server（有 `ct:read-config-sources`、沒有 `ct:update-config`）要等第一次儲存被拒才知道，之後兩層停用。
  - 寫入後不通知塔台；畫面上的生效值是磁碟上的值，執行中的塔台可能還在用舊值（session 層也不顯示）。
- 引用區塊狀態（T0702）只支援盤點到的格式：引號後直接是 `狀態`（不含粗體，粗體 `> **狀態**：` 原本就由粗體規則讀到）；legacy 檔的其他欄位（工單編號、時間）寫在引用區塊時仍讀不到。
- 不在 BAT frontmatter 列舉內、也不是別名的狀態（例 BAT 封存區 3 檔的 `CLOSED`）仍顯示為 `⚠️ Invalid`（列在進行中工單，勾「含封存」才會看到封存的）。
- BAT 介面目前只有深色主題（`settings.theme` 沒有 UI 效果），沒有淺色畫面可驗。

## 驗證清單

- 單元測試：`src/lib/__tests__/ct-tower-overview.test.ts`（摘要有 / 無 / 壞掉、`summary_version` 2、各種不合格的版本與 kind、最後更新 fallback、預設表、config 平 / 巢狀 / 壞掉、三層缺任一層、只在上層出現的鍵、工單分類、無 `status` 的工單檔；T0702：BMad-Guide `T0098` / `T0099-audit-report` 檔頭原文、引用區塊各寫法、報告檔仍 `UNKNOWN`、表頭搶先匹配、`PAUSED`、`TODO` 別名與 drift）；`src/components/__tests__/tower-overview.test.tsx`（畫面各狀態、R4 計數與同編號去重、T0702 計數 / 徽章 / 按鈕 / 總覽列出、R2 來源與被覆蓋值、遠端不支援、R3 sprint 區塊、R5 監看觸發更新與可見 / 重新整理重讀）；`electron/__tests__/ct-config-sources.test.ts`（候選順序、新路徑優先、過大檔案、註冊；T0711 `installs`）；T0711 兩種安裝並存的提示：`ct-tower-overview.test.ts` 的 `dualInstallNotices`、`tower-overview.test.tsx` 的「CT installed both as a zip and as a plugin」；`electron/remote/__tests__/path-aware-channels-coverage.test.ts`、`headless-parity.test.ts`（channel 分類與 headless 註冊）。
- T0998：`src/lib/__tests__/ct-frontmatter-summary.test.ts`（欄位清單與順序、空值 / 陣列 / 物件 / 數字、截斷與全文、點號欄位、`skipKeys`、Date、非物件、`parseCtFrontmatterObject` 失敗與 kind 不符、tooltip 文字）；`src/components/__tests__/ct-card-tooltip-frontmatter-t0998.test.tsx`（四個頁籤的 tooltip、三個頁籤的表格、HTML 不解譯、解析失敗不顯示表格、表格內點擊不收合、既有按鈕仍在、決策沒有表格）。
- 編輯設定（PLAN-073）：`src/lib/__tests__/ct-config-edit.test.ts`（規則分類、值的檢查、逐行改寫的各種格式與拒絕、CT 6.6.0 原文與本 repo `_tower-config.yaml` 逐鍵改值 / 移除 / 新增）；`electron/__tests__/ct-config-update.test.ts`（global 新 / 舊 / 建立、`CLAUDE_CONFIG_DIR`、`CONFLICT`、`NOT_ALLOWED`、原子寫入重試、日誌）；`electron/remote/__tests__/headless-ct-config-update.test.ts`（headless 經 `SyncedWorkspaceRoots`）；`src/components/__tests__/tower-config-edit-dialog.test.tsx`（每種控制項、層的選擇與停用原因、移除按鈕、覆蓋 / 與下層相同 / 舊路徑提示、`expectedHash`、`CONFLICT` 重讀、錯誤碼文字、舊 server 停用、新增設定、Esc = 取消、點遮罩不關閉、儲存後 toast 與 global 重讀）；`dialog-escape.test.tsx` / `dialog-no-outside-close.test.tsx` 的 source guard；e2e `e2e/t1071-ct-config-edit.spec.ts`（隔離實例：scratchpad 工作區改 project 值，檔案只改一行、註解保留、畫面更新；改 global 只寫到隔離 home 的 `CLAUDE_CONFIG_DIR`）。
- 實機（T0701 以隔離實例執行，見工單回報區）：BAT 工作區（沒有摘要）、BMad-Guide（有摘要、沒有 sprint-status.yaml）、scratchpad 工作區（摘要 + 巢狀 config）；外部改 `_tower-config.yaml` / 摘要 `todo` → 不按按鈕約 0.6 s 內更新 → 改回原值，`git diff` 乾淨。
