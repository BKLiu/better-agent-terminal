---
schema_version: 1
schema_kind: workorder
id: T1069
title: "研究：PLAN-073 在指揮塔總覽直接調整 CT 設定（global / project 兩層、改值與移除該層設定、只寫檔），提出設計與拆單"
type: research
status: DONE
repo: better-agent-terminal
project: maintenance
priority: P2
sizing: M
created_at: "2026-12-08T11:07:04+08:00"
updated_at: "2026-12-08T11:14:01+08:00"
started_at: "2026-12-08T11:08:24+08:00"
completed_at: "2026-12-08T11:14:01+08:00"
session_ids:
  - "12808dd0-cfb7-42e6-a810-f3027e8f3199"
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

- **狀態**：DONE（研究完成，9 題皆有結論；沒有待塔台決策的問題）
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`、`basename(REPO_ROOT)` = `better-agent-terminal`；C-1 工單在 repo 內；C-3 `affects_files` 只有 `_ct-workorders/` 內的本工單 → 不適用；C-2 工單沒有 `branch` 欄位（目前 `main`）。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（僅記錄）
- **模式**：`CT_MODE=yolo`、`CT_INTERACTIVE=0`
- **改動檔案**：只有本工單檔。產品程式、PLAN／BUG、CT 設定檔與已安裝 CT 都沒改
- **實驗**：設定檔與 `tower-config.md` 複製到 session scratchpad 操作，做完已刪除
- **session_id**：12808dd0-cfb7-42e6-a810-f3027e8f3199

### 互動紀錄

- [11:08] 開工；yolo、不互動。研究過程沒有需要問塔台的判讀問題。

### 調查結論

#### 1. 現況盤點

- **三層的讀法**：
  - project 層：`ControlTowerPanel.loadTowerOverview` 以 `fs:readFile` 讀 `<工作區>/_ct-workorders/_tower-config.yaml`（沙盒＋遠端路徑轉換）。
  - global 與預設兩層：`loadConfigSources` → `ct:read-config-sources`（`electron/handlers/ct-config.ts`，不帶參數、路徑固定）。
    - global：依序找 `<home>/.claude/control-tower-data/config.yaml`、`<home>/.claude/control-tower-config.yaml`。
    - 預設：Claude 手動安裝 → Codex 手動安裝 → `CODEX_HOME` → agy → plugin 複本。
  - 解析都在 `src/lib/ct-tower-overview.ts`：
    - `parseTowerConfigYaml`：頂層鍵＋`control-tower:` map 的鍵，同名時 map 優先。
    - `parseTowerConfigDefaults`：只讀 § 可用選項的第一張表。
    - `mergeTowerConfig`：合併三層。
- **有效值目前取不到**：`parseTowerConfigDefaults` 先把 `validValues` 的反引號全部去掉（`stripTicks`），字面值的邊界跟著消失，所以只能當 tooltip 文字，不能拿來檢查。要檢查就得另寫一個讀**原始儲存格**的解析器。
- **實驗結果**：用已安裝 CT 6.6.0 的 `tower-config.md` 試了一個原型分類器（規則：反引號包住的是字面值；兩個整數之間的 `-` 是範圍；選項以 ` / ` 或 `，或` 分隔；全形括號的附註去掉；`<…>` 是佔位；`空` 是空值）。38 個鍵的分類：

  | 類別 | 數量 | 鍵 |
  |---|---|---|
  | 整數範圍 | 9 | `alignment-rounds`、`yolo_max_retries`、`worker_question_timeout`、`archive_days`、`bug_review_open_threshold`、`bug_review_stale_days`、`research_max_questions`、`worker_max_retries`、`worker_close_delay` |
  | 字面值＋範圍 | 1 | `clear_threshold_pct`（`0`，或 `5`–`95`） |
  | 兩值開關（`on`/`off` 或 `true`/`false`） | 9 | `interactive-prompts`、`verbose`、`enable_bug_tracking`、`enable_plan_tracking`、`enable_experiments`、`auto_archive_prompt`、`customer_acceptance_gate`、`research_interaction`、`user_inbox` |
  | 列舉 | 10 | `experience-level`、`auto-session`、`auto_commit`、`worker_strikeout_action`、`worker_commit`、`worker_auto_close`、`pending_reminder`、`workflow_integration`、`methodology_subagent_writes`、`methodology_guard` |
  | 列舉＋佔位（adapter id） | 6 | `methodology`、`methodology_planning`／`_execution`／`_review`／`_verification`、`methodology_delivery` |
  | **取不到，只能自由輸入** | 3 | `project-prefix`（`2-4 字元大寫英文` / 空：說明文字不是規則）、`auto_commit_format`（`字串模板`）、`methodology_adapters_path`（`路徑` / 空） |

  另外，`gp-prefix` 刻意不在表內（tower-config.md 的說明），會被當成「只在檔案出現的鍵」。

#### 2. 值的檢查

- **規則來源**：一律從**回答請求的主機**讀到的 `tower-config.md` 解析，不在 BAT 寫死清單。
  - 範圍一律當整數：表內所有範圍的預設值都是整數，有兩列另寫明「整數」。輸入要符合 `^-?\d+$` 且在範圍內。
  - 字面值要完全一致（區分大小寫）。
  - `methodology*`：哪些層不接受 `inherit`／`auto`，§ 可用選項的字面值已經表達了（`methodology` 沒有 `inherit`、各層沒有 `auto`、`methodology_delivery` 兩者都沒有）。`<adapter id>` 的格式從 § 方法論設定鍵 › 值的驗證 取 `[a-z0-9-]+`；取不到就只接受非空、不含空白的單行字串。adapter 找不到時照存，只顯示提示（與 CT「照存但警告」一致），BAT 不搜尋 adapter。
- **主機也要檢查一次**：主機用同一個純函式再檢查一次，不只靠 renderer。這樣遠端視窗、日後別的呼叫者都走同一套判斷。
- **退路**：

  | 情況 | 行為 |
  |---|---|
  | 該鍵有效值解析不出來（上表 3 鍵、CT 改了寫法） | 自由輸入：只限單行、≤ 200 字、不含控制字元；顯示「BAT 無法檢查這個值，以塔台判斷為準」 |
  | CT 沒裝（預設層 missing）或 § 可用選項 找不到 | 檔案裡已有的鍵仍可改值、可移除（自由輸入＋同一行提示）；**不能新增鍵**（沒有鍵清單可選） |
  | 舊版 CT（表裡沒有某個鍵） | 該鍵就是「只在檔案出現的鍵」，同下一列 |
  | 只在設定檔出現、預設表沒有的鍵 | 標「預設表沒有這個鍵」；可改值（自由輸入）、可移除；不從清單新增 |
  | 某層檔案 YAML 解析失敗 | 該層整層停用編輯（現有的層狀態列已會顯示錯誤），請使用者手動修檔 |

#### 3. 寫入格式

- **不要用 js-yaml 重新輸出**：`package.json` 只有 `js-yaml` ^4（另有 `@types/js-yaml`），`node_modules` 沒有 `yaml`（eemeli）。實驗：把本 repo 的 `_tower-config.yaml` 經 `yaml.dump(yaml.load(...))` 重新輸出，註解從 34 行剩 **0** 行，所以不可行。
- **另加 `yaml` 套件，不推薦**：它的 Document API 能保留註解，但會多一個執行期依賴。放在 main 要加進安裝檔白名單（CLAUDE.md「安裝檔瘦身」），也要評估 server bundle；而它對 CT 這種單層、單行值的檔案沒有多出必要的能力。
- **推薦：逐行改寫單層鍵＋寫回前重新解析驗證**（零依賴，純函式，主機與測試共用）。已用原型在拋棄式複本實測 14 個案例，全部 PASS：只有目標鍵的值改變，註解行數不變，CRLF 保留。
  - **定位**：頂層 `key: value`（扁平檔，本 repo 即是）與 `control-tower:` map 下第一層縮排的鍵（CT 正式格式）。兩處都有同一個鍵時，改值兩處都改，移除兩處都刪，否則刪了 map 的會露出扁平的值。
  - **改值**：只換 `key:` 後的值，保留縮排與行尾 `# 註解`（實測 `  methodology: bmad                  # auto / none / <adapter id>`）。
  - **新增**：
    - 檔案有 `control-tower:` map → 插在 map 最後一個鍵之後，用同樣縮排。
    - 檔案是扁平鍵 → 在檔尾加一個空行再加這一行。
    - 空檔或新檔 → 寫成 `control-tower:` map（CT 格式）。
    - 都不自動加註解。
  - **移除**：只刪鍵那一行，**上方的註解保留**。理由：註解常是變更歷史（本 repo 有「2026-04-20 調整：7 → 2…見 D072」這類行），自動判斷哪幾行註解屬於這個鍵容易刪錯；留著無害，使用者可自己清。
  - **值的寫法**（`scalarForConfig`）：
    - 空字串寫 `""`。
    - 純量能原樣寫出、而且以 `CORE_SCHEMA` 讀回來字串相同 → 不加引號（`on`、`off`、`true`、`14`、`D:\adapters\x` 都照寫，與 CT 範例一致）。
    - 其他情況：含 `\` → 單引號（`'` 寫成 `''`，對齊 CT memory-protocol 的「反斜線不放雙引號」）；否則雙引號（JSON 跳脫）。實測 `auto_commit_format: "chore: {description} [{scope}]"`。
  - **保留檔案原樣**：BOM、換行符（CRLF／LF）、檔尾換行照原檔。POSIX 上沿用原檔權限。
  - **安全網**（必做）：
    - 寫回前把新內容以 `CORE_SCHEMA` 解析一次，與原內容的解析結果比對：只有目標鍵改變（新增、移除、改值）才寫；否則拒絕，回 `UNSAFE_EDIT`。
    - 值不是單行純量（block `|` / `>`、flow `{}` / `[]`、下一行縮排續寫、anchor／alias）的鍵 → 這個鍵唯讀，顯示「請直接編輯檔案」。
    - 重複鍵：js-yaml 本來就會報錯 → 整層停用編輯。
- **對齊 CT `*config --save`**：CT 寫入行為是「讀現有檔 → 合併修改項 → 寫回」，而且只合併被改的那一個鍵（§ 方法論設定鍵 › 檢視與寫入：欄位級覆蓋）。上面的做法一致。
- **要澄清的差異**：CT 的 `*config reset <option>` **只改 session**（tower-config.md § 語法「重設單項設定為預設值（僅 session）」），CT 沒有「從某層檔案移除鍵」的命令。所以 BAT 的「移除此層設定」等同手動刪掉該行。CT 讀檔時自然改用下一層的值，不需要契約，但不是「對應 `*config reset`」。畫面用語建議寫「移除此層設定（改用下層的值）」，不要寫 reset。

#### 4. global 路徑

- **CT 的規則**（6.6.0 `tower-config.md` § 三層設定架構、§ 啟動時載入流程；`data-layer-architecture.md` § 路徑解析 P-3，自 v6.0.0-beta.1 起）：
  - Layer 2 是 `${CLAUDE_CONFIG_DIR:-~/.claude}/control-tower-data/config.yaml`。
  - 新路徑不存在時，降級讀**同一個目錄底下**的舊路徑 `${CLAUDE_CONFIG_DIR:-~/.claude}/control-tower-config.yaml`。
  - 寫入（`--save global`）一律寫新路徑。
- **BAT 現況**（`ctConfigCandidates`）：兩個候選都固定在 `<home>/.claude`，程式註解寫「CT does not move with CLAUDE_CONFIG_DIR」。`electron/__tests__/claude-config-dir.test.ts` 第 261 行與第 271 行的例外清單也把這個行為釘住了。
- **判定：既有 BUG**（只在此建議，不開單）。
  - 設了 `CLAUDE_CONFIG_DIR` 的主機上，總覽讀的 global 檔和 CT 實際用的不是同一個。
  - BUG-178／T0730（2026-11-01 結案）當時決定「global 層是 CT 自己的資料路徑，不動」，但 CT 在 v6.0.0-beta.1（2026-10-27）已經改成跟著 `CLAUDE_CONFIG_DIR`，所以那個判斷已經過時。
  - 本機現況：`CLAUDE_CONFIG_DIR` 未設，兩個 global 檔都不存在，所以畫面上看不出差異。
- **建議**（併入下面 W1）：
  - 兩個候選改成 `resolveClaudeConfigDir(env, homeDir)` 底下；同步改那兩處測試與程式註解。
  - 環境變數取回答請求的主機的 `process.env`（main 註冊時目前沒傳 `env`，handler 已 fallback 到 `process.env`）。
- **寫入目標**：

  | 狀況 | 寫哪裡 | 理由 |
  |---|---|---|
  | 新路徑存在 | 新路徑 | 同 CT |
  | 只有舊路徑存在 | **舊路徑**，並提示「global 設定仍在舊位置，可請塔台遷移」 | CT 是**整檔降級**（新檔存在就完全不讀舊檔）。如果 BAT 為了一個鍵建立新檔，舊檔其他鍵會全部失效 |
  | 兩個都不存在 | 建新路徑：`mkdir -p control-tower-data/`，寫 `control-tower:` map | 與 CT `--save global` 相同；Layer 2 是 CT 定義為可寫的區域 |

  已知限制：塔台分頁若以 `customEnv` 另設 `CLAUDE_CONFIG_DIR`，BAT 主機的 env 與該分頁不同，總覽無法知道。只在 docs 記為限制。

#### 5. 寫入通道與安全

- **BAT 沒有任何通用的 `fs:*` 寫入 channel**（`electron/handlers/fs.ts` 只有 `watch` / `readdir` / `readFile` / `stat` / `search`），不應為了這個功能開一個。建議新增**一個** proxied channel `ct:update-config`，兩層都走它，放在 `electron/handlers/ct-config.ts`，本機 main 與 headless 共用。
  - **參數**：`{ layer: 'project' | 'global', workspaceFolder?: string, key: string, op: 'set' | 'remove', value?: string, expectedHash: string | null }`。
  - **project 層路徑**：`workspaceFolder` 是路徑參數，列進 path-aware 分類（像 `fs:readFile` 一樣做 `toServer` 轉換）。主機檢查 `pathGuard.isPathAllowed(workspaceFolder)`：Electron 是視窗 registry 的允許清單，headless 是 `SyncedWorkspaceRoots`。檔案路徑由主機固定組成 `<workspaceFolder>/_ct-workorders/_tower-config.yaml`；`_ct-workorders/` 不存在就拒絕，不建目錄。不接受任意檔案路徑。`registerCtConfigHandlers` 的 deps 要多傳 `pathGuard`，所以 main 與 headless 的註冊點都要改。
  - **global 層**：不吃路徑，主機依第 4 點自己決定。
  - **key**：必須符合 `^[A-Za-z0-9_-]+$`，而且不能是 `control-tower`。
  - **值**：單行、≤ 200 字、不含控制字元，再加第 2 點的檢查。
  - **回傳**：`{ ok: true, layer, created: boolean }`，或 `{ ok: false, code: 'CONFLICT' | 'INVALID_VALUE' | 'UNSAFE_EDIT' | 'NOT_ALLOWED' | 'PARSE_ERROR' | 'IO_ERROR', message? }`。回傳不帶檔案內容，路徑只給顯示用（global 列入 `SERVER_PATH_RESULT_CHANNELS`，同 `ct:read-config-sources`）。
- **遠端**：
  - 加進 `PROXIED_CHANNELS`，由視窗綁定的主機寫入。
  - 舊 bat-server 回 `No handler for channel`（沿用 `unsupportedRemoteChannel`）時，**兩層都停用編輯**：project 層也走新 channel，不能退回本機寫。
  - 沒有 live 連線時，照既有規則拒絕。
- **權限**：
  - 不加進 `HELPER_CHANNEL_ROLES`（helper 預設拒絕）。handler 另外在 `ctx.helper` 存在時回 `NOT_ALLOWED`（比照 `tower-inbox:answer`）。
  - BAT MCP 維持全唯讀，不加 tool。
  - detached 視窗可以照常使用：純檔案操作，不經 store。
- **日誌**：`[ct-config] update layer=<project|global> key=<鍵> op=<set|remove> result=<ok|代碼>`。
  - **值也不記**：`methodology_adapters_path` 可能含家目錄（公開 repo 的去識別化原則，D176），`auto_commit_format` 是使用者自訂文字。
  - 不記檔案內容與完整路徑；global 只記「new／legacy／created」。

#### 6. 同時修改

- **雜湊比對**：renderer 送出它**顯示時所讀內容**的 SHA-256（renderer 用 `crypto.subtle.digest`；檔案不存在送 `null`）。主機寫入前重讀並計算同一個雜湊（UTF-8 字串，BOM 也算進去）。
  - 不符（含「原本不存在、現在存在」）→ 回 `CONFLICT`。畫面顯示「檔案已被其他程式修改，已重新讀取，請再確認一次」並重讀（project 層 watcher 也會觸發）。
  - 不自動合併。
- **原子寫入**：同目錄暫存檔（例 `_tower-config.yaml.bat-tmp-<rand>`，POSIX 先套原檔 mode）→ `rename` 覆蓋。
  - Windows 若因其他程式開著檔而 `EPERM` / `EBUSY`：短退避重試最多 3 次，仍失敗就回 `IO_ERROR`，不退成就地覆寫。
  - 失敗時刪掉暫存檔。
  - 暫存檔會觸發 `_ct-workorders/` 的 recursive watcher 多重讀一次，無害（各 loader 只認自己的檔名）。
- **殘餘風險**：比對雜湊到 rename 之間仍有極短的競爭窗。塔台的 `*config --save` 是 LLM 以 Edit／Write 改檔，Claude Code 的 Edit 會發現檔案被改過、要求重讀，所以反方向也有保護。可接受，記在 docs 的已知限制。

#### 7. 畫面

- **入口**：設定表每列右側加「✎」按鈕；層狀態列下方加「＋ 新增設定」（只在讀得到預設表時顯示，從預設表裡、該層還沒有的鍵挑）。
- **Dialog**（一律經 `ModalOverlay`，有 [X]／取消，給 `onEscape` = 取消，遵守 T0563／T0567；不改 `NO_ESCAPE_DIALOGS`）：
  - **標頭**：鍵名、說明（預設表原文）、有效值原文。
  - **三層現值**：預設／global／project 各一列，沒有的寫「—」，標出目前生效的是哪一層。
  - **寫到哪一層**：單選 project／global，預設 project。該層不可寫時停用，並寫明原因（解析錯誤、遠端舊版、找不到 global 位置等）。
  - **值的控制項**（依第 1 點分類）：
    - 兩值開關：開關。仍寫回原本那對字面值，`on`/`off` 不會變成 `true`/`false`。
    - 列舉：下拉。
    - 整數範圍：數字輸入，加 min／max。
    - 字面值＋範圍：下拉選 `0` 或數字。
    - 列舉＋佔位：下拉加一個「其他（adapter id）」文字欄。
    - 自由輸入：文字欄，加「BAT 無法檢查」提示。
  - **即時提示**：
    - 寫 global 但 project 已有這個鍵：「project 層有設定，這個值不會生效」。
    - 值與下層相同：「與下層相同，可改用『移除此層設定』」。
  - **按鈕**：「儲存」；「移除此層設定（改用下層的值）」只在所選層有這個鍵時出現；「取消」。
- **儲存後**：toast 寫「已寫入 <層>。執行中的塔台要下次開工或重讀設定才會套用」（U-146：A）。
  - `auto-session` 另加一句「塔台套用後會重新宣告分頁模式」：CT 規定改了要重新 `--set-role --mode`，BAT 的 yolo 判斷看的是宣告，不看檔案。
  - project 層靠 watcher 自動更新；global 層儲存後主動呼叫 `loadConfigSources`。
- **既有顯示保留**：「不含 session 層」說明、「顯示被覆蓋的值」勾選、來源徽章都不變。被覆蓋的值仍在勾選後列出。
- **i18n**：`controlTower.overview.edit.*` 等，`en` / `zh-TW` / `zh-CN` 三個 locale。
- **`methodology*`**：建議**第一版就開放**。
  - 合法值都能從表格推出來（只差 adapter id 的格式），CT 也是「照存但警告」，不擋。
  - Dialog 多一行「adapter 是否存在由塔台在派工時判斷」。
  - 不做 CT `*config methodology` 那欄「解析結果」：BAT 不偵測 adapter。
- **可選的第二張單**：只在預設表、目前都沒設的鍵，也可以在表上直接列出「＋」。第一版用「＋ 新增設定」已經夠用。

#### 8. 需要改的規則與文件

- **CLAUDE.md「指揮塔總覽（T0701，D184）」節**：
  - 第二點「🔴 唯讀：不寫 `_tower-state.md`、`_tower-config.yaml`…」改成：唯讀，例外是 `*config` 表經 `ct:update-config` 只寫 project `_tower-config.yaml` 與 global config 的單一鍵（PLAN-073）。
  - 其餘照舊不寫：`_tower-state.md`、其他 CT 檔、已安裝 CT。
  - 加入必守規則：只寫一個鍵、逐行改寫加重新解析驗證、雜湊比對、不進 `HELPER_CHANNEL_ROLES`、日誌不記值、只寫檔不通知塔台。
  - 唯一實作位置與 docs 連結。
- **`docs/agent-guide/ct-tower-overview.md`**：
  - § 必守規則：唯讀那條。
  - § R2 表格：global 候選改為 `${CLAUDE_CONFIG_DIR:-~/.claude}`；預設層順序補上 agy、plugin。這是現況文件落後，順便改。
  - 新增「編輯設定（PLAN-073）」一節：寫入格式、值的檢查、退路、channel、衝突、畫面、已知限制。
  - § 遠端工作區、§ 驗證清單。
- **程式註解**：
  - `electron/handlers/ct-config.ts` 檔頭（"Read-only…Nothing is written"）與 `ctConfigCandidates` 註解。
  - `src/components/TowerOverview.tsx` 檔頭（"Read-only"）。
  - `src/lib/ct-tower-overview.ts` 檔頭。
- **測試**：
  - **沒有** source guard 或測試在守「總覽不寫入」。已核對 `tower-overview.test.tsx`、`ct-config-sources.test.ts`、`ct-tower-overview.test.ts`，都沒有。
  - 要改的只有兩處 global 路徑斷言：`claude-config-dir.test.ts` 第 261 行、第 271 行的例外清單。
  - 新 channel 會被 `electron/remote/__tests__/path-aware-channels-coverage.test.ts` 與 `headless-parity.test.ts` 要求分類與註冊，這是預期中的修改。

### 推薦與拆單建議

**推薦**：
- 寫入：零依賴的逐行改寫，寫回前重新解析驗證。
- channel：新增一個 proxied `ct:update-config`，主機端是權威檢查。
- 規則：值的規則從已安裝 CT 的 `tower-config.md` 原始儲存格解析，3 個解析不出來的鍵改自由輸入。
- global 路徑：先修正為跟著 `CLAUDE_CONFIG_DIR`。
- 移除：只刪鍵那一行、保留註解。
- `methodology*`：一起開放。

**拆單**（依序，**不需要 worktree 隔離**：兩張是先後關係、檔案重疊少，循序派即可）：

1. **（塔台先決定是否另開 BUG）global 路徑跟著 `CLAUDE_CONFIG_DIR`**
   - 建議塔台開一張 BUG 記錄，修正併入 W1，不另派單。修正很小，而且 W1 的寫入必須寫到 CT 讀的那個檔。
2. **W1：主機端寫入與檢查**
   - **範圍**：
     - 純函式 `src/lib/ct-config-edit.ts`：`parseConfigValueRules`（原始儲存格分類＋adapter id 格式）、`checkConfigValue`、`scalarForConfig`、`editTowerConfigText`（逐行改寫＋重新解析驗證，保留 BOM／EOL）。
     - `ct:update-config` handler（含 global 路徑修正、project 路徑與 `pathGuard`、雜湊、原子寫入、helper 拒絕、日誌）。
     - preload `ctConfig.update`、`PROXIED_CHANNELS`、path-aware 分類、main 與 headless 註冊。
   - **`affects_files`**：
     - 新增：`src/lib/ct-config-edit.ts`、`src/lib/__tests__/ct-config-edit.test.ts`、`electron/__tests__/ct-config-update.test.ts`。
     - 修改：`src/types/ct-config-sources.ts`、`electron/handlers/ct-config.ts`、`electron/preload.ts`、`electron/main.ts`、`electron/remote/headless-entry.ts`、`electron/remote/protocol.ts`、`electron/remote/path-aware-channels.ts`、`electron/__tests__/ct-config-sources.test.ts`、`electron/__tests__/claude-config-dir.test.ts`、`src/types/electron.d.ts`（或專案實際的 preload 型別檔）。
   - **驗收**：
     - 單元測試：扁平／巢狀／空檔／CRLF／BOM，加引號、反斜線、行尾註解，新增、移除、兩處重複，block／flow 值拒絕、解析失敗拒絕；本 repo `_tower-config.yaml` 與 CT 範例的原文 fixture 跑每個鍵改值與移除，驗證「只有目標鍵改變、註解行數不變」。
     - global 路徑：新路徑、只有舊路徑（寫舊檔）、都沒有（建立）、`CLAUDE_CONFIG_DIR`。
     - `CONFLICT`、`NOT_ALLOWED`（helper、沙盒外）、`INVALID_VALUE`（含每個分類）。
     - `path-aware-channels-coverage`、`headless-parity`。
     - `npm run typecheck` = 0、`npm run typecheck:electron` = 0、`npx vite build`。
3. **W2：畫面與文件**（依賴 W1）
   - **範圍**：
     - `TowerOverview.tsx` 的 ✎／＋ 入口與編輯 Dialog（可拆 `src/components/TowerConfigEditDialog.tsx`）。
     - `ControlTowerPanel.tsx` 接線：寫入後重讀、unsupported 時停用。
     - i18n 三個 locale、CSS。
     - CLAUDE.md 該節、`docs/agent-guide/ct-tower-overview.md`、各檔頭註解。
   - **`affects_files`**：`src/components/TowerOverview.tsx`、`src/components/TowerConfigEditDialog.tsx`、`src/components/ControlTowerPanel.tsx`、`src/locales/en.json`、`src/locales/zh-TW.json`、`src/locales/zh-CN.json`、相關 CSS 檔、`src/components/__tests__/tower-overview.test.tsx`、`src/components/__tests__/tower-config-edit-dialog.test.tsx`、`CLAUDE.md`、`docs/agent-guide/ct-tower-overview.md`、`e2e/<新 spec>.spec.ts`。
   - **驗收**：
     - 元件測試：每種控制項、層的選擇與停用原因、移除按鈕出現條件、覆蓋提示、`CONFLICT` 重讀、unsupported 停用、Esc = 取消、遮罩點擊不關閉；`dialog-escape.test.tsx` 照過。
     - 隔離實例 e2e：在 scratchpad 工作區改 project 值，確認檔案只改一行、註解保留、畫面更新；改 global 只寫到隔離 userData／home 下的設定，不碰真實 home。
     - 遠端：headless 單元測試（`ct:update-config` 經 `SyncedWorkspaceRoots`）。實機 WSL 寫入可列 Tower 驗收步驟。
     - 兩個 typecheck、`npx vite build`、`npm run test:unit`。

**需要告知 CT 塔台的事項**（只是通知，D744 不訂新契約）：
- BAT 改 project／global 檔時**保留檔案原本的格式**：扁平檔維持扁平；新增的鍵放進既有的 `control-tower:` map，沒有 map 的扁平檔加在頂層；新檔用 `control-tower:` map。
  - 請 CT 確認讀扁平檔是正式支援的行為：本 repo 的 project 檔就是扁平的，CT § 持久化檔案格式只寫了巢狀。
- BAT 的「移除此層設定」會刪掉檔案中的鍵（CT `*config reset` 只改 session，沒有對應命令），CT 讀檔時自然改用下層的值。
- BAT 讀寫 global 會改照 `${CLAUDE_CONFIG_DIR:-~/.claude}`；只有舊路徑時 BAT 寫舊路徑，不替使用者遷移。
- 可選建議：把 § 可用選項「有效值」欄全部寫成可解析的形式。目前 `project-prefix`（`2-4 字元大寫英文`）、`auto_commit_format`（`字串模板`）、`methodology_adapters_path`（`路徑`）BAT 只能讓使用者自由輸入。例如 `project-prefix` 可寫成可辨識的格式；目前沒有形式規範。

### 遭遇問題

- 無阻斷問題。
- 發現一個既有落差（建議塔台評估開 BUG，本單不開）：BAT 的 global 層候選固定在 `<home>/.claude`，CT ≥ 6.0.0-beta.1 已改成 `${CLAUDE_CONFIG_DIR:-~/.claude}`；BUG-178／T0730 的「global 不動」判斷已經過時。見〈調查結論〉第 4 點。
- 工單第 3 題寫「對應 CT `*config reset`」，但 CT 的 reset 只改 session。BAT 的移除是檔案層級的刪鍵，見〈調查結論〉第 3 點。
