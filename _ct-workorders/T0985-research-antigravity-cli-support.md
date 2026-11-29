---
schema_version: 1
schema_kind: workorder
id: T0985
title: "研究：BAT 如何支援 Google Antigravity CLI（agy）——以官方文件與本機實測查證，逐一對照 BAT 整合點，提出分階段實作建議"
type: research
status: DONE
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-29T13:40:30+08:00"
started_at: "2026-11-29T13:41:40+08:00"
updated_at: "2026-11-29T14:20:49+08:00"
completed_at: "2026-11-29T14:20:49+08:00"
session_ids:
  - "45eef0cc-6798-4763-864a-00679ad7ac92"
target_version: "—（研究，不改產品）"
depends_on: []
related:
  - "D529（使用者對齊：只開研究工單、四類整合點全涵蓋、Worker 自行安裝 agy 實測）"
  - "既有 agent 支援的參照：claude（CLAUDE.md「Claude Agent SDK / CLI」「BAT MCP shim」「blocked 狀態偵測」「Worker 啟動確認」「Claude 分頁的 session 名稱」）、codex（T0621 OSC 7501、T0648 / T0651 daemon、T0698 滾輪、T0710 CT plugin skill 名稱）"
affects_files:
  - _ct-workorders/T0985-research-antigravity-cli-support.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 研究型工單：**不改產品程式**（`electron/`、`src/`、`scripts/`、`build/`、`plugins/`、`package.json`、`docs/` 都不動），只寫本工單檔；結論寫在回報區。commit 只含本檔（`git commit --only _ct-workorders/T0985-research-antigravity-cli-support.md`）。"
  - "🔴 查證優先：使用者貼來的是第三方整理（例：『Gemini CLI 個人用量 2026-06-18 移轉到 Antigravity CLI』『指令 `agy`』『2026-11-14 v1.5.9』『支援 Skills / Hooks / MCP / Plugins』『原生 Subagents、背景任務、獨立 git worktree』『Desktop 與 CLI 共用 Agent Harness』），**每一項都要以官方來源（Google 官方網站 / 文件 / Developers Blog / GitHub / changelog）或本機實測確認**，回報區附來源連結與查證日期；查不到或與官方不符的照實寫「未證實」或「不符」，不得照抄。"
  - "🔴 每個整合點都要回答（回報區一節一表＋總表）：agy 端的現況（有沒有對應機制、版本、證據）、BAT 現有實作位置（檔案 / 函式，取自 CLAUDE.md 標示的唯一實作）、可行做法（至少一案）、與 CLAUDE.md 不變式的衝突、要不要 CT 端配合、規模（XS/S/M/L）、建議（做 / 延後 / 不做）與理由。"
  - "🔴 整合點（使用者四類全選）：**① 分頁啟動與 preset**：agent preset 與顯示名、`agent-launch-settings.ts` 查找、工作區預設 agent、自訂啟動參數、`normalizeAgentAlias`（helper `--agent`）、外部分頁標題、縮圖預覽、滑鼠 / 滾輪（對照 codex T0698）、`/` 指令輸入是否撞到 shell 改寫（對照 T0946 `MSYS2_ARG_CONV_EXCL`）、session 名稱（對照 `claudeSessionName`）、被中斷後 resume（對照 `claudeResumeArgs` / `codexResumeArgs`）。**② BAT MCP 與狀態偵測**：MCP 設定注入方式（對照 `buildBatMcpLaunchArgs`：claude `--mcp-config=`、codex `-c mcp_servers.bat.*` 與 env 白名單；🔴 權杖值不得出現在命令列或日誌）、有沒有共用 daemon 讓 env 錯置（對照 codex T0648）、hooks 能否回報 blocked / session-start / stop（對照 `BAT_CLAUDE_HOOKS`、`bat-hook.mjs` 不得影響 agent 的規則）、有沒有 OSC 7501 或類似的狀態序列（對照 `codex-terminal-state.ts`）、`--wait-started` 啟動確認、用量限制訊息（對照 `usage-limit.ts`）、通知保護需要的 prompt reason（對照 `notify-hold.ts`）。**③ CT 塔台 / Worker**：agy 能否載入 CT 的 skills（`ct-exec` 等）與呼叫字串（`/ct-exec`、`$ct-exec` 或其他；對照 `ct-install-detect.ts`）、Worker 能否執行 `bat-notify.mjs` 回報、能否當塔台（`--set-role`、契約 v2 的回合訊息卡需要最後一則助理訊息）；需要 CT 端改的部分另列一節（CT 不在本 repo，由塔台轉給 CT 塔台）。**④ 遠端與打包**：WSL / SSH / Docker 視窗、headless bat-server、內嵌（像 `@openai/codex` 那樣隨安裝檔附）或只用系統安裝的 agy、授權條款是否允許再散佈、帳號登入方式（OAuth / API key）對遠端的影響。"
  - "🔴 實測（使用者同意 Worker 自行安裝）：只用官方安裝方式、裝在使用者層；回報區記安裝指令、版本、安裝位置、它在家目錄寫了哪些檔 / 目錄。🔴 不改 claude / codex / BAT 的任何設定檔，不動使用者正在用的 BAT 安裝版與它的 userData；實測在 BAT 一般分頁或隔離的 shell 進行。需要登入時：先做不需登入的部分（`--help`、`--version`、設定檔格式、離線可得的資訊），再以 ct-exec § Questions For Tower 問塔台（塔台轉給使用者），等不到就把需要登入的項目標「未實測」。🔴 登入憑證、API key、權杖一律不寫進工單、日誌或 commit。收尾時寫明 agy 是否保留安裝（保留，交使用者決定是否移除）與移除方式。"
  - "🔴 另列一節〈Gemini CLI〉：一句話說明 Gemini CLI 是否值得一起支援（依查證到的維護狀態），不展開實測。"
  - "🔴 驗證：研究單不跑 `test:unit` / build。"
  - "🔴 Git：只 `git add` / commit 本工單檔；不 push、不觸發 workflow、不建 tag、不開分支。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。"
  - "🔴 公開 repo（D176）：不寫真名、帳號、家目錄真實路徑（寫 `<使用者資料夾>`）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台；產品選擇寫成建議＋選項（含推薦）留給塔台。工單狀態寫 `DONE`（L177）。"
---

# T0985 — 研究：BAT 如何支援 Antigravity CLI（agy）

## 背景

使用者轉來一份第三方整理：Google 把 Gemini CLI 的個人使用轉移到新的 Antigravity CLI（指令 `agy`），新 CLI 支援 Skills、Hooks、MCP、Plugins、原生 Subagents 與背景任務。BAT 目前完整支援 claude 與 codex 兩種 agent（分頁 preset、BAT MCP、blocked 偵測、啟動確認、CT 派工、遠端）。使用者 2026-11-29 要求評估 BAT 如何支援 agy（D529：只開研究工單、四類整合點全涵蓋、Worker 自行安裝實測）。

## 範圍

- 以官方來源與本機實測查證 agy 的現況（版本、安裝、設定檔、MCP / hooks / skills / 狀態信號）。
- 四類整合點逐一對照 BAT 現有實作（見 frontmatter `memory_overrides` 第 4 點），各給可行做法、風險、規模、建議。
- 分階段實作建議（例：P1 只開分頁、P2 BAT MCP＋狀態偵測、P3 CT Worker），每階段列出可派的工單草案（標題、範圍、驗收）。
- 需要 CT 端配合的項目另列。
- 一句話評估 Gemini CLI。

## 不做

- 不改產品程式、不改文件、不發版。
- 不改 claude / codex / BAT 的設定；不碰使用者的 BAT 安裝版與 userData。
- 不替使用者決定要不要內嵌 agy 或做到哪個階段（寫成選項）。

## 驗收

- [ ] 查證表：貼文中的每項說法 → 官方來源 / 實測結果 / 判定（符合 / 不符 / 未證實）
- [ ] 四類整合點各一節＋總表（建議 / 規模 / 要不要 CT 配合）
- [ ] 分階段建議與工單草案
- [ ] CT 端需配合事項
- [ ] 實測紀錄（安裝指令、版本、家目錄寫入的檔案、未實測項目與原因）
- [ ] 需要使用者裁示的產品選擇（選項＋推薦）
- [ ] 〈CT 整合評估〉一節：CT 對 agy 的需求表（必要 / 建議 / 不需要）＋可直接轉給 CT 塔台的「CT 端事實清單」（塔台補充 執行中 #1）；含 CT 實測 Q1～Q15 表（執行中 #2 / #3）、對照 CT 假設 A1～A13

## 塔台補充（執行中 #1）

**時間**：2026-11-29T14:04:30+08:00
**補充內容**：
> 使用者 2026-11-29 14:0x：「再加上評估整合 CT，與 CT 塔台協作，看看 CT 需不需要對 agy 做特殊改寫支援」（D532）。塔台同時發 HANDOVER `_ct-workorders/_handover-2026-11-29-agy-ct-support.md` 給 CT 塔台（BMad-Guide · Tower），請 CT 端自評 CT 規則裡綁定 Claude Code / Codex 的假設；本單提供 agy 的實測事實。

**新指示**：
> 回報區新增一節〈CT 整合評估〉（原 ③ 只列「需要 CT 改的部分」，現在擴大成完整評估），逐項回答 agy 端的事實（官方來源或實測，附證據）與 CT 是否需要改：
> 1. **agy 當 CT Worker**：CT skills（`ct-exec` / `ct-done` / `ct-status` 等）放在哪裡 agy 才載得到（手動 skills 目錄、Antigravity Plugins、marketplace；能否沿用 `~/.claude/skills` 或 `~/.agents/skills`）；呼叫字串（`/ct-exec T####`、`$ct-exec`、其他）與 BAT `--skill` 組字串的對應；啟動參數帶 prompt；Worker 能否執行 `bat-notify.mjs`（shell 工具、權限 / 自動核准模式、`--submit`）；session id 的取得方式（CT 讀 `CLAUDE_CODE_SESSION_ID`，agy 有沒有對應的 env 或 hook 欄位）；session 紀錄檔格式與位置（CT `*insights sessions` 讀 Claude Code JSONL）。
> 2. **agy 當 CT 塔台**：`--set-role tower --agent <值>`（目前 CT 只寫 `claude` / `codex`）；契約 v2 的原生選單（CT 用 Claude Code `AskUserQuestion`，agy 有沒有等價的結構化提問工具）；跨 session 訊息（CT 用 ListAgents / SendMessage，agy 有沒有）；回合訊息卡需要的「最後一則助理訊息」（hook 或其他）；BAT MCP 唯讀 tool 能否使用。
> 3. **與 CT 既有機制重疊**：agy 原生 Subagents、背景任務、獨立 git worktree 與 CT 的派工 / worktree 隔離 / Workflow 的關係（衝突、可取代、可共存）；agy 的記憶 / 規則檔（例 `GEMINI.md` 或其他）會不會和 `CLAUDE.md` / `AGENTS.md` / CT 三區記憶重疊（對照使用者全域規則 R-G004 的精神，只陳述事實與風險，不建議安裝外掛）。
> 4. **總結表**：每項 → CT 需要的改動（必要 / 建議 / 不需要）、BAT 需要的改動、規模、建議先後；另寫一段「CT 端事實清單」（純事實、附證據，CT 塔台可直接引用）。
> 5. 可以**唯讀**參考使用者層已安裝的 CT skill（`<使用者資料夾>/.claude/skills/control-tower*`、`ct-*`）找出 CT 綁定 Claude Code / Codex 的地方；🔴 不得修改任何 CT 檔案，也不得寫入 BMad-Guide repo。CT 端怎麼改由 CT 塔台決定，本單只給事實與建議。

**範圍與驗收**：`affects_files` 不變（仍只寫本工單檔）；驗收加一條〈CT 整合評估〉（見上方驗收清單最後一項）。
**已完成部分**：不影響；原 ③「CT 塔台 / Worker」的內容可併入〈CT 整合評估〉，不必重寫。

## 塔台補充（執行中 #2）

**時間**：2026-11-29T14:07:29+08:00
**補充內容**：
> CT 塔台回覆 HANDOVER（跨 session 訊息；正式紀錄 BMad-Guide repo `D:/ForgejoGit/@Gower_Labs/BMad-Guide/_ct-workorders/_reply-2026-11-29-agy-ct-support.md`，DRAFT，CT D943）：列出請本單一起實測的 Q1～Q13，以及 CT 綁定 Claude Code / Codex 的初步假設清單 A1～A13（在回覆檔 § 1，可唯讀參考）。CT 支援政策等 CT 使用者決定（CT 的 U-14），CT 塔台建議先只支援 agy 當 Worker。CT 只要**事實＋證據**，修法由 CT 研究單另定。

**新指示**：
> 〈CT 整合評估〉裡加一張〈CT 實測 Q1～Q13〉表（每題：結果、證據〈指令 / 輸出摘要 / 官方連結〉、未實測原因），依下列重要程度做，時間不夠就從後面省略並註明：
> - **Q1 skill 探索**：從哪些目錄載入（使用者層 / 專案層 / plugin）、frontmatter `name` / `description` 怎麼用、會不會按需讀 `references/*.md`、能否讀 `~/.claude/skills` 或 Codex skills 目錄。
> - **Q2 呼叫字串**：`/`、`$`、`@`、自然語言；CLI 能否帶第一則訊息後仍留在互動模式。
> - **Q3 env**：shell 工具看不看得到 `BAT_*`（🔴 只列名稱，不印值）；有無 session id 環境變數或其他取得方法。
> - **Q4 核准模式**：有無 bypass / yolo 類模式、能否用啟動參數指定（沒有的話 yolo Worker 會卡住）。
> - **Q5 等待使用者**：BAT 怎麼偵測；有無類似 `AskUserQuestion` 的結構化提問（選項、多選、Esc）。
> - **Q6 hooks**：SessionStart / Stop / Notification 類事件有哪些、BAT 能否注入。
> - **Q7 Windows 工具面**：shell 種類、指令長度上限、精確取代的編輯工具、UTF-8 / 換行保留、能否跑 `node bat-notify.mjs` 並從檔案送 stdin（🔴 只在測試工作區對假目標測，不得對塔台分頁送通知）。
> - **Q8 規則檔**：讀哪些（`AGENTS.md` / `CLAUDE.md` / `GEMINI.md` / 使用者層），會不會讀 `~/.claude/CLAUDE.md`。
> - **Q9 自動寫記憶**：會不會自動在 repo 或使用者層寫記憶 / 規則檔、能否關閉（列出測試後新增的檔案）。
> - **Q10 Subagents / 背景任務 / worktree**：自動觸發還是要明確要求、能否關閉。
> - **Q11 session 紀錄**：位置、格式、有無 token 用量欄位。
> - **Q12 跨 session 訊息**：有無類似 ListAgents / SendMessage（最低優先）。
> - **Q13（選做）**：Q1～Q4 可行時，在 agy 裡**唯讀**跑 `ct-status`，目標 BMad-Guide `_ct-workorders/`（例 T0588），記錄是否照 skill 執行。🔴 規則：skill 只能從測試工作區（scratchpad）的專案層目錄載入（可複製使用者層 CT skill 到那裡），不得寫入 agy / claude / codex 的使用者層設定；agy 用需要核准或唯讀的模式跑；執行前後各記一次 `git -C D:/ForgejoGit/@Gower_Labs/BMad-Guide status --porcelain`，必須相同；🔴 不得寫入 BMad-Guide repo。
> 〈CT 端事實清單〉請對照 CT 回覆檔的 A1～A13 逐條標「agy 的對應事實」。

**範圍與驗收**：`affects_files` 不變；〈CT 整合評估〉驗收項加「含 Q1～Q13 表、對照 A1～A13」。
**已完成部分**：不影響；已測的項目直接填進表，不必重測。

## 塔台補充（執行中 #3）

**時間**：2026-11-29T14:09:25+08:00
**補充內容**：
> CT 使用者決定 CT 的 U-14：B——**agy 當 Worker 與當塔台都支援**（CT D944；BMad-Guide `_reply-2026-11-29-agy-ct-support.md` 改 ACCEPTED，§ 2 改寫：agy 做不到的地方比照 Codex 降級，不因缺一項就整個不支援）。塔台角色在範圍內，CT 塔台追加兩項實測並調整順序。

**新指示**：
> 〈CT 實測〉表新增兩題，並改成以下順序（時間不夠從後面省略並註明）：Q1～Q10 → **Q12** → **Q14** → **Q15** → Q11 → Q13。
> - **Q12（跨 session 訊息）**：提到 Q11 前面。
> - **Q14 session 命名**：啟動時能不能給 session 名稱（相當於 claude `--name`），讓 BAT 能列成 `<工作區> · Tower`、其他塔台找得到；名稱在哪裡看得到（session 清單、紀錄檔、env）。
> - **Q15 選單交接**：agy 的結構化提問（Q5）開著時，送 Esc（或等價按鍵）能不能關掉它，之後把一行文字（例 `U-1：A`）送進輸入框能否被當成一般訊息收到；關掉提問時 agy 回給模型的是什麼（取消、空答案、其他）。只在 scratchpad 測試工作區、對自己開的 agy 測，🔴 不得對塔台或其他分頁送按鍵。對照 BAT T0965 / T0968 與 CT 契約 v2 `menu_open`。
> 〈CT 整合評估〉的「agy 當塔台」部分以 Q5 / Q12 / Q14 / Q15 為主，寫出 BAT 要配合的事（例 `--set-role --agent` 新值、hooks 注入、選單交接）與做不到時比照 Codex 的降級方式。

**範圍與驗收**：`affects_files` 不變；〈CT 整合評估〉驗收項的 Q1～Q13 改為 Q1～Q15。
**已完成部分**：不影響。

---

## 回報區

### 待塔台決策

#### Q-1：agy 要不要登入 Google 帳號，讓 Worker 實測需要登入的項目？
- **提問時間**：2026-11-29 13:51 (+08:00)
- **現況**：agy 1.5.20 已用官方 `install.ps1` 裝在使用者層（`%LOCALAPPDATA%\agy\bin`）。不需登入的部分已測完（`--help`、子指令、changelog、設定檔位置、首次執行寫入的檔案）。未登入時 `agy -p` 只印登入網址並等 60 秒，工作區的 MCP server 與 hooks 都不會啟動。
- **需要登入才能測的項目**：OSC 7501 的實際序列（`app=` 名稱，BAT 白名單要不要加）、hooks 的實際 payload 與 BAT env 能否傳到 hook、MCP 子程序是否繼承 `BAT_*`（決定權杖能否不寫進設定檔）、skill 呼叫字串（`/ct-exec`）、啟動參數帶 prompt、resume、用量限制訊息。
- **選項**：
  - A（推薦）：使用者在 BAT 一般分頁執行 `& "$env:LOCALAPPDATA\agy\bin\agy.exe"`，在瀏覽器完成 Google 登入後輸入 `/quit` 離開，再回覆 Worker。憑證由 agy 存在 Windows Credential Manager，Worker 不經手。之後 Worker 只在 scratchpad 的測試工作區跑，會用到少量配額。
  - B：不登入。上列項目標「未實測」，改依官方文件與執行檔字串推論。
  - 其他：使用者指定。
- **推薦理由**：OSC 7501 與 MCP env 繼承是 P2（BAT MCP＋狀態偵測）可不可行的關鍵；只靠文件，可行性判斷會停在推論。
- **影響**：選 B 時研究仍能完成，但 P2 的建議會附「需另開實測工單」。
- **是否阻擋後續步驟**：不阻擋。等待期間 Worker 先寫不需登入的部分。
- **通道**：BAT（`question: q-d731c82d-…`），2026-11-29 13:53:05 答覆 A（U-84，D530），見〈互動紀錄〉。

### 完成狀態

- **狀態**：DONE（研究完成；驗收 8 項全部有對應章節）
- **session_id**：45eef0cc-6798-4763-864a-00679ad7ac92
- **commit**：只有本工單檔（產品程式、文件未動）
- **落點檢查**：PASS。C-0 `repo: better-agent-terminal` = `basename(REPO_ROOT)` `better-agent-terminal`；C-1 工單在 repo 內；C-3 `affects_files` 只有本工單檔 → 不適用；C-2 無 `branch` 欄位。`BAT_WORKSPACE_ID` = `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`（只記錄）。不是 worktree（`CT_HOME` 未設）。
- **驗證**：研究單，不跑 `test:unit` / build（工單規定）。實測證據見〈2. 實測紀錄〉。

### 結論摘要

1. 貼文大致屬實：個人方案 2026-06-18 移轉、指令 `agy`、v1.5.9 = 2026-11-14、Skills / Hooks / MCP / Plugins / Subagents / 背景任務、Desktop 與 CLI 共用 harness 都有官方來源。兩點要修正：最新版已是 **1.5.20**（2026-11-29）；「獨立 git worktree」只用在 subagent／swarm worker，CLI 沒有讓整個 session 進 worktree 的旗標。另外 agy **閉源、沒有 LICENSE**；Gemini CLI **沒有停止維護**（企業版繼續發版）。
2. **BAT 可以支援 agy，而且比預期順**。實測確認了三件關鍵事實：
   - agy 送 **OSC 7501**：`state=idle|working|done|blocked:app=antigravity`，`blocked` 帶 `kind=permission|question`，`done` 帶 `msg=<base64>`（內容就是該回合最後一則助理訊息）。格式和 codex 同一家族。BAT 要改兩處：`PROGRAM_STATUS_APPS` 加 `antigravity`；Windows 上替 agy 分頁加 env `AGY_CLI_OSC7501=on`（ConPTY 會丟掉探詢回覆，實測回覆了也收不到狀態）。
   - **MCP 子程序與 hooks 繼承 agy 的完整 env**，含 `BAT_REMOTE_TOKEN`（只核對名稱，沒有讀值）。用工作區 `.agents/mcp_config.json` 指向 BAT 的 `bat-mcp.mjs`，設定裡不寫權杖，`bat_whoami` 也端到端成功。權杖不必出現在命令列或設定檔。
   - **注入點只有檔案**（全域 `~/.gemini/config/`、工作區 `.agents/`、plugin）。`--settings` 不收 hooks 與 MCP。所以 BAT 的注入要做成 **agy plugin**（比照 `bat-hooks` plugin：BAT 環境變數不齊時 launcher 直接結束、不輸出）。
3. 派工有兩個硬限制，現行 builder 照用會 100% 失敗：agy **不收位置參數 prompt**（exit 2，要用 `-i`）；**不認得的旗標一律 exit 2**，沒有 `--name`。新資料夾第一次開還會跳「Do you trust the contents of this project?」，會擋住無人值守的 Worker。
4. CT：agy 讀 `~/.agents/skills` 與工作區 `.agents/skills`，**不讀 `~/.claude/skills`**；`/ct-exec T####` 可用（`-i "/ct-status T0588"` 實測會把 skill 展開成 `<SKILL>`）。session id 可從 shell 工具 env `ANTIGRAVITY_CONVERSATION_ID` 或 hook `conversationId` 取得。結構化提問 `ask_question` 存在（可多選），Esc 時模型收到 `A1: User Skipped`。沒有跨 session 訊息機制。agy **不讀 `CLAUDE.md`**（讀 `AGENTS.md` / `GEMINI.md`），使用者層 `~/.claude/CLAUDE.md` 的 R-G001～R-G005 對 agy Worker 不生效。
5. 建議分四階段：P1 只開分頁 → P2 BAT plugin（MCP＋hooks）＋OSC 7501 → P3 CT Worker → P4 塔台。**不內嵌 agy**。

### 1. 查證表（貼文說法 → 官方來源／實測 → 判定）

查證日期：2026-11-29。來源代號見〈11. 來源〉。

| # | 貼文說法 | 官方來源／實測 | 判定 |
|---|---|---|---|
| V1 | Gemini CLI 的個人使用 2026-06-18 移轉到 Antigravity CLI | S1（Developers Blog，2026-05-19）：「On June 18, 2026, Gemini CLI … will stop serving requests for Google AI Pro and Ultra, as well as those using it free of charge」；S2 同；S10 Gemini CLI README：「Free individual access and Google AI Pro / Ultra … moved to Antigravity CLI on June 18, 2026」 | **符合** |
| V2 | 指令是 `agy` | S4 安裝頁、S6 install.ps1（安裝 `agy.exe`）；實測 `agy --version` → `1.5.20` | **符合**（S1 本文沒寫指令名，安裝頁與實測有） |
| V3 | 2026-11-14 v1.5.9 | S5 Releases：tag `1.5.9` released 14 Nov；S3 changelog 有 `rel-cli-1.5.9`；實測 `agy changelog` 有 1.5.9 段 | **符合**；但最新版是 **1.5.20**（2026-11-29 發佈，實測裝到這版） |
| V4 | 支援 Skills | S3 skills／customization-discovery；實測 `-i "/probe-skill"` 執行工作區 skill、`/skills` 列出 18 個 | **符合** |
| V5 | 支援 Hooks | S3 hooks；本機內建文件 `hooks.md`；實測 6 種事件都觸發 | **符合**（事件集合與 claude 不同：沒有權限詢問、使用者送出、Notification 事件） |
| V6 | 支援 MCP | S3 mcp；實測 `agy mcp …` 子指令、工作區 MCP server 啟動並被呼叫 | **符合**（S1 沒提 MCP，文件與實測有） |
| V7 | 支援 Plugins | S1：「Extensions (now as Antigravity plugins)」；實測 `agy plugin install/import/list/validate…`，`import` 可來自 `gemini` 或 `claude` | **符合** |
| V8 | 原生 Subagents | S1：「Agent Skills, Hooks, Subagents … are kept」；S3 subagents（`/agents`、`invoke_subagent`） | **符合** |
| V9 | 背景任務 | S1：「orchestrates multiple agents for complex tasks in the background」；changelog：`/tasks`、`Ctrl+B`、1.5.19 背景工作結束後自動續行 | **符合** |
| V10 | 獨立 git worktree | S3 subagents（App 分頁）：subagent workspace `branch` = isolated Git worktree；changelog 1.5.5：subagent／swarm worker 的 worktree 帶入未提交變更 | **部分符合**：只用在 subagent／swarm worker；`agy --help` 沒有 worktree 旗標 |
| V11 | Desktop 與 CLI 共用 Agent Harness | S1：「Antigravity CLI shares the same agent harness as Antigravity 2.0, the new Antigravity desktop application」 | **符合** |
| V12 | （延伸）Gemini CLI 停止維護 | S1／S2：企業客戶繼續支援並更新；S10 Releases 到 2026-11-24 仍發 v0.71.1 | **不符**：個人方案移走，企業版繼續維護 |
| V13 | （延伸）agy 開源 | S5 repo 只有 README / CHANGELOG / examples / issue 範本，**沒有 LICENSE、沒有原始碼**；S7 是 Google Antigravity Additional Terms | **不符**（閉源，依 Google 服務條款使用） |

### 2. 實測紀錄

**環境**：Windows 11，BAT 分頁內的 Git Bash / pwsh 7；agy 在 `@lydell/node-pty`（ConPTY，120x30）裡執行，用自寫擷取腳本記錄原始輸出與 OSC 序列。測試工作區在本 session 的 scratchpad（`<scratchpad>/agy/ws`，已 `git init`），所有 agy 專案層設定都放那裡的 `.agents/`。沒有改 claude / codex / BAT 的設定，也沒有改 agy 的使用者層設定（例外見下方「agy 自己的遷移」）。

**安裝**
- 指令：`irm https://antigravity.google/cli/install.ps1 | iex`（官方，S4 / S6；執行前先下載腳本讀過）。
- 版本：`agy --version` → `1.5.20`。
- 位置：`<使用者資料夾>\AppData\Local\agy\bin\agy.exe`（246,657,264 bytes）；暫存目錄 `…\Local\antigravity\staging`（安裝後只剩空資料夾）。
- 安裝程式另跑 `agy.exe install`，把 `…\Local\agy\bin` 加進**使用者 PATH**（HKCU，實測前後比對）。PowerShell profile、`.bashrc`、`.bash_profile` 的 hash 不變。
- 登入：使用者在 BAT 一般分頁自己完成 Google OAuth（Q-1 = A）；Worker 沒有經手憑證。

**agy 在家目錄寫的檔**（`~/.gemini` 在安裝前就存在，有 `antigravity/`、`antigravity-cli/`、`config/`、`GEMINI.md`、`settings.json`、`skills/`，日期是 2026-07～10）
- 新增 `~/.gemini/antigravity-cli/`：`brain/<conversationId>/`（含 `.system_generated/logs/transcript.jsonl`、`transcript_full.jsonl`）、`conversations/<id>.db`（SQLite）、`conversation_summaries.db`、`builtin/`（16 個內建 skill＋`swarm` plugin）、`cache/CHANGELOG.md`、`log/cli-<時間>.log`、`crashes/`、`implicit/*.pb`、`annotations/*.pbtxt`、`presence/*.lock`、`installation_id`、`jetski_state.pbtxt`、`updater/`。
- 新增 `~/.gemini/config/`：`config.json`（`swarm` plugin 啟用）、`mcp_config.json`、`projects/default-cli-project.json`、`.migrated`。
- 🔴 **agy 自己的遷移（首次執行就做，不是 Worker 改的）**：log `migrate.go` 記錄它把既有的 `~/.gemini/antigravity-cli/skills`（4 個 skill）**搬到** `~/.gemini/config/skills`，把 `~/.gemini/antigravity-cli/mcp_config.json` 搬到 `~/.gemini/config/mcp_config.json`，原位置都改成 symlink。內容沒有遺失，但位置變了。`~/.gemini/antigravity`（Desktop 的目錄）沒動。
- 🔴 **隱私**：`log/cli-*.log` 以明文記錄登入的 Google 帳號 email；登入時 agy 會在 OS keyring 存憑證（S3 troubleshooting）。
- 會自動背景更新：log「Spawned background update process」；`updater/update_status.json` = `Already on the latest version.`。

**實測輪次**（T1～T11；T2 起已登入，每輪 20～130 秒，配額用量很小）

| 輪 | 內容 | 結果 |
|---|---|---|
| 未登入 | `mcp list` / `plugin list` / `conversations list` / `agents` | 都正常回「沒有」，exit 0 |
| 未登入 | `agy -p "…"` | stderr 印 `Authentication required. Please visit the URL to log in:`＋網址＋`paste the authorization code here`，等 60 s；`--print-timeout 20s` 在登入等待期間無效。工作區的 MCP / hooks 不啟動 |
| 未登入 | `agy "hello there"`、`--name x`、`--no-such-flag` | 都是 exit 2：`unexpected argument … Prompts are read only from -p/--print, -i/--prompt-interactive, or stdin`；`flags provided but not defined: -name` |
| T1 | 互動，不回覆探詢 | 送 3 次 `ESC]7501;?BEL`；沒有狀態序列。新資料夾先跳 **`Do you trust the contents of this project?`**（`> Yes, I trust this folder` / `No, exit`），之後才進入 TUI |
| T2 | 回覆探詢（`ESC]7501;?BEL`） | 仍**沒有**狀態序列（Windows ConPTY 擋掉回覆，與 BAT `replyToProgramStatusProbes` 的 win32 判斷一致）。hooks 與 MCP 都啟動，env 名稱見 Q3 |
| T3 | `AGY_CLI_OSC7501=on` | `state=idle:app=antigravity` → `state=working:app=antigravity` → `state=done:app=antigravity:msg=<base64>`；每個序列送兩次 |
| T4 | `/mcp` 面板 | `✓ probe Tools: probe_ping` |
| T5 | PreToolUse hook 輸出 `{}` | 🔴 工具全被擋：`tool call denied by pre-tool hook`（`{}` 沒有 `decision` = 拒絕） |
| T6 | PreToolUse hook **不輸出** | 放行；`--mode accept-edits` 跑 curl 時出現 `Run this command?`，OSC `state=blocked:kind=permission:app=antigravity:msg=<base64>`；Esc → `state=idle` |
| T7 | `-i "/probe-skill"` | 執行 skill，回 `PROBE-SKILL-OK`；`-i` 執行完留在互動模式 |
| T8 | `--dangerously-skip-permissions`；shell 工具跑 `node check.mjs`；呼叫 BAT MCP `bat_whoami`；`/skills` | 指令免核准；env 名稱見 Q3；`TCP connect ok`（連到 `127.0.0.1:$BAT_REMOTE_PORT`）；`bat_whoami` 回 `role: worker`、`agent: claude-cli`（擷取腳本繼承本 Worker 分頁的 env，所以是本分頁身分）；`/skills` 18 個，沒有 `ct-*` |
| T9 | 規則檔、shell 種類、`bat-notify` 對假目標、`ask_question`、`$probe-skill` | 見 Q2 / Q5 / Q7 / Q8；`bat-notify` 對全 0 的假 id：exit 1、`Warning: UI notify failed: Forbidden: target-not-bound`（Worker 權杖只能通知綁定的塔台，BAT 權限照常生效） |
| T10 | `/rename`、`ask_question` → Esc → 輸入 `U-1：A` | 見 Q14 / Q15 |
| T11 | Q13：plan 模式＋`--add-dir` BMad-Guide，`/ct-status T0588` | 見 Q13 |

**未實測與原因**
- BAT 分頁內的實際畫面（縮圖預覽、右鍵選單、滾輪）：本單只在獨立 ConPTY 擷取，沒有在 BAT 分頁開 agy preset（還沒有 preset）。ConPTY 擷取只看到 `?2004h` / `?1004h` / `?9001h`，**沒有**滑鼠追蹤的 DECSET（`?1000/1002/1003/1006`），T1 有一次 `?1049h`。BAT 分頁的實際行為列為 P1 驗收項。
- 用量限制訊息：沒有碰到額度上限；執行檔字串有 `You have exhausted your quota on this model.`、`Your organization's prepaid balance is insufficient. …`；changelog 1.5.11 寫明 per-minute 限制會自動等待重試（最長 4 分鐘），spend-cap / weekly quota 會結束回合。
- macOS / Linux、遠端（WSL / SSH / Docker）的 OSC 7501 探詢回覆：沒有環境；依 BAT 現行邏輯，非 Windows 主機會回覆探詢，應該不需要 `AGY_CLI_OSC7501=on`，列為 P2 驗收項。
- `remote-control` daemon：沒有啟動（會向 Google 註冊機器）。

### 3. 整合點 ①：分頁啟動與 preset

| 項目 | agy 現況（證據） | BAT 現有實作 | 可行做法 | 與不變式衝突 | CT 配合 | 規模 | 建議 |
|---|---|---|---|---|---|---|---|
| preset 與顯示名 | 指令 `agy`（Windows `agy.exe`） | `AGENT_PRESETS`（`src/types/agent-presets.ts`）與 `AGENT_DEFINITIONS`（`electron/agent-runtime/agent-registry.ts`）**已有** `gemini-cli`（`command: 'gemini'`，launch option `--sandbox` / `--yolo`） | 新增 `antigravity-cli`（`Antigravity CLI`，`defaultCommand: 'agy'`）；launch option：yolo = `--dangerously-skip-permissions`、`--sandbox`、`--mode accept-edits\|auto\|plan`。🔴 不要把 `gemini-cli` 改指 `agy`：agy 沒有 `--yolo`，未知旗標一律 exit 2（實測） | 無 | 無 | S | 做（P1） |
| 查找 / 工作區預設 / 自訂參數 | — | `src/lib/agent-launch-settings.ts`（以 preset 為單位） | 新 preset 自動適用 | 🔴 consumer 一律經 `getEffectiveDefaultAgent()` / `getEffectiveAgentArgs()`：不需例外 | 無 | XS | 做（隨 P1） |
| helper `--agent` | — | `normalizeAgentAlias`（`<lower>-cli`） | `--agent antigravity` → `antigravity-cli` 自動成立；要 `--agent agy` 再加 alias | 無 | CT 派工表寫 `antigravity-cli` | XS | 做（隨 P1） |
| 外部分頁標題 | — | `externalTerminalTitle`（`src/lib/external-terminal-title.ts`，已有 `gemini: 'gemini-cli'`） | 加 `agy: 'antigravity-cli'` | 無 | 無 | XS | 做（隨 P1） |
| 初次信任對話框 | 新資料夾跳 `Do you trust the contents of this project?`（T1）；settings 有 `trustedWorkspaces` 鍵（schema），`--settings` 可在單次 session 給值、不存檔（`--help`） | — | 人開的分頁：不處理（使用者自己按）。派工（P3）：`--settings '{"trustedWorkspaces":[…]}'` 預先信任落點，或塔台先提示使用者開一次。T1 證實的事實：對話框開著時打進去的字會被吃掉 | 🔴 信任與否是安全決定，BAT 不得自動按「Yes」；用 `--settings` 是把決定交給派工的塔台設定，要塔台決策 | 要（派工前提） | S | P3 決策 |
| 縮圖預覽 | 全螢幕 TUI（T1 有 `?1049h`） | `outputPreview`（`src/lib/thumbnail-preview.ts`） | 沿用；P1 驗收看 8 行預覽 | 🔴 不得改用 headless xterm | 無 | XS | 做（隨 P1 驗收） |
| 滑鼠 / 滾輪 | changelog 1.5.17 / 1.3.0 / 1.2.12 有滑鼠選取與滾輪；ConPTY 擷取**沒有**看到滑鼠追蹤 DECSET | `shouldShowTerminalContextMenu`、T0698 只對 `codex-cli` | 先不接管滾輪；P1 實機看右鍵選單與觸控板捲動，有問題再開單 | 🔴 T0698 不擴大到其他 preset，除非另開單 | 無 | — | 延後（看實測） |
| `/` 指令撞 shell 改寫 | slash command 由 agy 處理；BAT 把 `/ct-exec …` 放進 `-i` 參數時，Git Bash 會把它改寫成路徑 | `msysArgConvExclusionPrefix`（T0946，`src/utils/shell-quote.ts`） | agy 也套同一個前綴 | 無 | 無 | XS | 做（隨 P3） |
| session 名稱 | **沒有** `--name`（exit 2）；互動中 `/rename <名稱>`（1.5.19 起第一則訊息前也能用；T10 實測 `Conversation renamed to: …`，出現在 `agy conversations list` 的 TITLE） | `claudeSessionName` / `buildBatMcpLaunchArgs` 的 `--name=` 段（只對 claude） | 不注入；BAT 想辨識時改用 hook 回報的 `conversationId`（見 ②） | 無 | 見 Q14 | — | 不做（以 id 代替） |
| 被中斷後 resume | `-c` / `--continue`（這個工作區最近一個）、`--conversation <id>`（別名 `-r` / `--resume`）；結束時 agy 自己印 `agy --conversation=<id>`（T2）；1.5.20 起 headless 給未知 id 會非 0 結束 | `claudeResumeArgs` / `codexResumeArgs`、`InterruptedAgentsStore`、`terminal:resume-interrupted-agent` | 有 id → `--conversation=<id>`；沒有 → `-c`。照 claude 另寫 `agyResumeArgs` | 🔴 不自動 resume、不猜 id（T0766 / T0767） | 無 | S | 做（P2，id 來自 hook） |

### 4. 整合點 ②：BAT MCP 與狀態偵測

| 項目 | agy 現況（證據） | BAT 現有實作 | 可行做法 | 與不變式衝突 | CT 配合 | 規模 | 建議 |
|---|---|---|---|---|---|---|---|
| MCP 注入方式 | 只讀檔：`~/.gemini/config/mcp_config.json`、工作區 `.agents/mcp_config.json`、plugin 的 `mcp_config.json`（S3 mcp、本機 `mcp_servers.md`）。`--settings` 只收 settings.json 的鍵；schema 沒有 MCP 鍵 | `buildBatMcpLaunchArgs`（claude `--mcp-config=`、codex `-c mcp_servers.bat.*`） | **BAT plugin**：`~/.gemini/config/plugins/bat/`（`plugin.json`＋`mcp_config.json`＋`hooks.json`），stdio `command` = launcher，`BAT_*` 不齊時立即 exit 0、不輸出（比照 `plugins/bat-hooks` 的 launcher）。或由使用者自己用 `agy plugin install <BAT repo 路徑>` 安裝 | 🔴 BAT 不替使用者裝 plugin、不改 agy 設定（T0910 同規則）→ 要使用者自選安裝；🔴 不得寫進工作區 `.agents/`（那是使用者的 repo） | 無 | M | 做（P2） |
| 權杖傳遞 | 🟢 MCP 子程序與 hooks **繼承 agy 的完整 env**：T2 MCP 子程序看得到 `BAT_HELPER_DIR`、`BAT_REMOTE_PORT`、`BAT_REMOTE_TOKEN`、`BAT_TERMINAL_ID`、`BAT_TOWER_TERMINAL_ID`、`CT_MODE`…，設定的 `env` 會合併進去（`PROBE_MARK=from-config`）；T8 `bat-mcp.mjs` 設定不寫權杖，`bat_whoami` 成功 | shim 讀 env（`scripts/bat-mcp.mjs`） | plugin 的 `mcp_config.json` 只寫 `command` / `args`，**不寫 `env`**，權杖靠繼承 | 🔴 權杖值不在命令列、設定檔、日誌：**符合** | 無 | 隨上 | 做 |
| MCP 握手 | 先送 `server/discover`（protocol `2026-07-28`），再送 `initialize`（`2025-11-25`）（T4 原始 RPC）。第一版探針對 `server/discover` 回空結果時工具清單異常；改回 `-32601` 後正常 | `scripts/bat-mcp.mjs`（零依賴 stdio server） | P2 驗收要確認 shim 對 `server/discover` 回 method-not-found（T8 用現行 shim 時 `bat_whoami` 成功 → 現況應已如此） | 無 | 無 | XS | P2 驗收 |
| 共用 daemon（對照 codex T0648） | 一般 session 是獨立程序；`-p` 結束後沒有殘留程序（實測）。`remote-control` daemon 只在使用者自己 `agy remote-control start` 時存在 | `codexNoDaemonDecision` | 不需要 `--no-daemon`；文件註明「從 Remote Control 開的對話不是 BAT 分頁」 | 無 | 無 | XS | 只寫說明 |
| hooks 能回報什麼 | 事件只有 `SessionStart`、`PreInvocation`（≈使用者送出）、`PostInvocation`、`PreToolUse`、`PostToolUse`、`Stop`；**沒有**權限詢問、提問、Notification 事件。stdin 共通欄位：`conversationId`、`workspacePaths`、`transcriptPath`、`artifactDirectoryPath`、`modelName`、`lastUserInput`、`hookEventName`、`cwd`；`Stop` 另有 `terminationReason`（實測 `NO_TOOL_CALL`）、`fullyIdle`、`continuationActive`、`executionNum`、`error`；hook 的 cwd = `hooks.json` 所在目錄。**沒有** `last_assistant_message` | `BAT_CLAUDE_HOOKS`、`bat-hook.mjs`、`TerminalBlockedTracker` | `session-start` ← `SessionStart`（帶 `conversationId`）；`user-prompt-submit` ← `PreInvocation`（`invocationNum`=0 才算新回合，要再實測）；`stop` ← `Stop`。blocked **不靠 hook**，改由 OSC 7501（下一列） | 🔴 **不得影響 agent**：agy 的 `PreToolUse` stdout `{}` = **拒絕**（T5），不輸出 = 放行（T6）；`Stop` stdout `{"decision":"continue"}` 會讓 agent 繼續。BAT hook 一律**不輸出任何東西**、exit 0，且**不註冊** `PreToolUse` / `PostToolUse`。agy 沒有 `disableAllHooks` 類的總開關（只有每組 `"enabled": false`） | 無 | S | 做（P2） |
| OSC 7501 狀態 | 🟢 1.4.0 起支援（changelog）；實測：`state=idle\|working\|done:app=antigravity`、`state=blocked:kind=permission\|question:app=antigravity:msg=<base64>`。agy 先送探詢 `ESC]7501;?BEL`，沒收到回覆就不送狀態。**Windows ConPTY 下回覆收不到**（T2），要 `AGY_CLI_OSC7501=on`（T3）。每個序列送兩次；回合結束後在輸入框打字，每個字都送一組 `done`→`idle`（T5）；`/quit` 時只送 `idle`，沒看到 `clear` | `src/lib/codex-terminal-state.ts`（`PROGRAM_STATUS_APPS` = `codex`、`claude-code`；`done` / `error` 讀成 `idle`；`kind` 不讀）、`PtyManager.replyToProgramStatusProbes`（win32 不回） | ① `PROGRAM_STATUS_APPS` 加 `antigravity`；② agy 分頁的 PTY env 加 `AGY_CLI_OSC7501=on`（只對這個 preset，經 `PtyManager.buildPtyEnv()`）；③ `blocked` → `blockedReason: input`（同 codex）；④ `msg` 照現行規則不解碼、不存 | 🔴 `title` / `msg` 不解碼、不存、不記日誌：照舊；🔴 env 只加給 agy 分頁 | 無 | S | 做（P2，效益最大） |
| `--wait-started` 啟動確認 | 第一個 OSC 7501（`state=idle`）在啟動 0.2 s 就送（T3） | `agentStartedFields`、`runWaitStarted`；codex 以 OSC 版本判定 | 比照 codex：agy 分頁啟動即 `blockedDetection: osc`，第一個序列 = 啟動。版本門檻 `>= 1.4.0`（`agy --version`，比照 `createCodexOscVersionCheck`） | 🔴 確認不到 → `none`、回 `unknown`，絕不回 `unconfirmed` | CT 判讀不變 | S | 做（P2） |
| 用量限制自動繼續 | 字串 `You have exhausted your quota on this model.`；per-minute 限制 agy 自己重試；weekly / spend-cap 結束回合（changelog 1.5.11、1.5.17）。重置時間格式未知 | `src/lib/usage-limit.ts`、`UsageLimitContinueScheduler` | 先不做；等拿到實際畫面樣本再開單 | 🔴 句型沒有樣本不得猜（現行檔案的做法） | 無 | — | 延後 |
| 通知保護的 prompt reason | 權限詢問 → `kind=permission`；`ask_question` → `kind=question`（T6 / T9）；回合進行中打字會進 **queued messages**（`▸ … (alt+m to send immediately)`、`Press up to edit queued messages`，T9 / T10） | `NotifyHoldController`（`electron/notify-hold.ts`，reason `permission` / `question` / `elicitation` / `input`） | OSC 進來後 reason = `input`（同 codex），通知保護自動生效 | 🔴 Enter 會答掉權限詢問：T11 實證，擷取腳本送的 `/quit`＋Enter 剛好核准了一個唯讀指令（BUG-196 同型）→ P2 之前不要讓塔台派 agy Worker | 無 | 隨 OSC | 做（P2） |

### 5. 〈CT 整合評估〉（塔台補充 執行中 #1～#3；原整合點 ③ 併入本節）

#### 5-1. CT 實測 Q1～Q15（依補充 #3 的順序：Q1～Q10 → Q12 → Q14 → Q15 → Q11 → Q13，全部做完）

| Q | 結果 | 證據 | 未實測 |
|---|---|---|---|
| Q1 skill 探索 | 讀：工作區 `.agents/skills/<name>/SKILL.md`（往上到 repo 根）、`~/.agents/skills`（1.5.16+）、`~/.gemini/skills`、`~/.gemini/config/skills`、`~/.gemini/antigravity-cli/skills`、plugin 的 `skills/`。**不讀** `~/.claude/skills` 與 `~/.codex/skills`：T8 `/skills` 列出 18 個，裡面沒有 `ct-*`（這兩處都有 CT）。只掃 `skills/` 下一層。frontmatter：`description` 必填（模型據此判斷要不要用），`name` 選填、預設資料夾名。`/<name>` 呼叫時整份 SKILL.md 以 `<SKILL>` 注入（T11 transcript）；`references/*.md` 按需讀（T11 模型照 ct-status 指示自己去讀檔、找 `ct-exec/SKILL.md`） | S3 customization-discovery / skills、changelog 1.5.16、T8 / T11 | 「按需讀 references」只看到模型去找檔，沒有逐一確認每份 reference |
| Q2 呼叫字串 | `/<name>` = 原生 slash command（T7 `-i "/probe-skill"` → `PROBE-SKILL-OK`）。`$probe-skill` **不是**原生語法：模型自己讀 SKILL.md 照做（T9 `● Explored 1 file (SKILL.md)`，結果一樣但靠模型判斷）。`@` 用來提及檔案 / 對話（`@conversation:`）。啟動參數帶第一則訊息：`-i "<prompt>"`，執行完留在互動模式（T7）；**位置參數不收**（exit 2） | T7 / T9、`--help`、未登入測試 | — |
| Q3 env | shell 工具看得到 `BAT_HELPER_DIR`、`BAT_REMOTE_PORT`、`BAT_REMOTE_TOKEN`、`BAT_SESSION`、`BAT_TERMINAL_ID`、`BAT_TOWER_TERMINAL_ID`、`BAT_USER_DATA`、`BAT_WORKSPACE_ID`、`CT_MODE`、`CT_INTERACTIVE`（只列名稱）。agy 自己加：`ANTIGRAVITY_CONVERSATION_ID`（**= session id**）、`ANTIGRAVITY_TRAJECTORY_ID`、`ANTIGRAVITY_AGENT`、`ANTIGRAVITY_PROJECT_ID`、`ANTIGRAVITY_APP_DATA_DIR`、`ANTIGRAVITY_LS_ADDRESS`、`ANTIGRAVITY_LS_VERSION`、`ANTIGRAVITY_AGENTAPI_EXE`、`ANTIGRAVITY_SOURCE_METADATA`、`ANTIGRAVITY_CSRF_TOKEN`（🔴 疑似權杖，不得讀值、不得寫進工單）。🔴 父程序的 `CLAUDE_CODE_SESSION_ID` 也會被繼承（T8 是從 claude 分頁起的 agy）：CT 在 agy 裡**不能**用 `CLAUDE_CODE_SESSION_ID` 判斷自己是誰 | T8 / T9 `check.mjs` 輸出的名稱清單 | — |
| Q4 核准模式 | `--dangerously-skip-permissions`（所有工具免核准，T8 / T9 實測）；`--mode accept-edits\|auto\|plan`（預設 auto：編輯與「安全」指令自動核准、指令在 terminal sandbox 跑）；`--sandbox`。yolo Worker = `--dangerously-skip-permissions`，不會卡在核准 | `--help`、T6 / T8 | auto mode 下 sandbox 能否連 BAT 埠：T8 是 skip-permissions；auto 未測 |
| Q5 等待使用者 | BAT 用 OSC 7501 偵測：權限詢問 `state=blocked:kind=permission`、結構化提問 `state=blocked:kind=question`。有 `ask_question` 工具（hook 看到 `tool=ask_question argKeys=questions`）：選項清單、**可多選**（`[ ] Red / [ ] Green / [ ] Blue`）、Esc = 略過 | T6 / T9 / T10 | 單選 / 多選的參數格式沒有逐欄確認 |
| Q6 hooks | 事件 `SessionStart` / `PreInvocation` / `PostInvocation` / `PreToolUse` / `PostToolUse` / `Stop`，**沒有** Notification、權限、提問類事件。BAT 能注入的地方：全域 `~/.gemini/config/hooks.json`、工作區 `.agents/hooks.json`、plugin `hooks.json`；不能從命令列注入（`--settings` 的 `hooks` 鍵 schema 標 deprecated「Not read from settings.json」）。hook 繼承 BAT env（T2） | 本機 `hooks.md`、settings schema、T2 / T5 / T6 | — |
| Q7 Windows 工具面 | shell = **PowerShell 7**（`$PSVersionTable.PSVersion` → 7.6.10，T9）；shell 工具 `run_command`（參數 `CommandLine`、`WaitMsBeforeAsync`、`toolSummary`）；讀檔 `read_file`（`Path`）。可執行 `node "<BAT_HELPER_DIR>/bat-notify.mjs" …`：對假目標 exit 1、`Forbidden: target-not-bound`（BAT 權限照常生效；🔴 沒有對塔台分頁送通知） | T9 | 指令長度上限、精確取代的編輯工具名稱、UTF-8 / 換行保留、從檔案送 stdin（`< 檔` 在 pwsh 不能用，要 `Get-Content -Raw … \|`）：未測 |
| Q8 規則檔 | 讀 `AGENTS.md` 與 `GEMINI.md`（從 cwd 往上到 repo 根），**不讀 `CLAUDE.md`**（T9：同目錄三檔只回報 AGENTS / GEMINI 的暗號）；**不讀** `~/.claude/CLAUDE.md`（問「有沒有 R-G001」→ No）。單檔上限 24 KB、規則總預算 20,000 tokens（超過改成檔案指標） | T9、本機 `rules.md` | 使用者層 `~/.gemini/GEMINI.md`（使用者已有這個檔）是否載入：未測 |
| Q9 自動寫記憶 | 測試期間工作區沒有新增規則 / 記憶檔（只有測試腳本自己的輸出）。agy 寫在自己的目錄：`brain/`、`implicit/*.pb`、`annotations/*.pbtxt`、`presence/*.lock`、`conversation_summaries.db`。`/learn` 會改 `GEMINI.md` / `AGENTS.md`，但要使用者下指令（changelog）。settings schema 沒有記憶開關 | T9 前後檔案清單比對、changelog | `implicit/*.pb` 的用途不明 |
| Q10 Subagents / 背景 / worktree | 模型可以自己呼叫 `invoke_subagent` / `define_subagent` / `manage_task`（S3 subagents）；swarm 只在使用者下 `/swarm` 時啟動（1.5.14 改成模型不能自己開）。subagent 的 worktree 是 App 的選項；CLI 沒有旗標。關閉方式：沒有找到總開關，可用 `permissions` 的 deny 規則擋工具（未測） | S3 subagents、changelog | 本單的測試回合沒有觸發 subagent |
| Q12 跨 session 訊息 | **沒有** ListAgents / SendMessage 類機制。`send_message` 只給同一 conversation 的 subagent（`@<name>:<id> message`）；Remote Control 是瀏覽器遠端操作，不是 session 之間的訊息 | S3 subagents、`--help` | — |
| Q14 session 命名 | 啟動時**不能**給名稱（`--name` exit 2）。互動中 `/rename <名稱>` 可以（1.5.19 起第一則訊息前也能），名稱出現在 `agy conversations list` 的 TITLE 欄（T10：`d5ca01d7-… idle T0985-test Tower`）、`/resume` 選單，也會進 statusLine / title 指令的 `conversation_title` 欄位（S3 statusline）。env 沒有名稱，只有 `ANTIGRAVITY_CONVERSATION_ID` | T10、S3 | — |
| Q15 選單交接 | `ask_question` 開著時送 Esc → 關閉，OSC 變 `working`；模型收到的工具結果是 `A1: User Skipped`（transcript step 2）。之後送 `U-1：A`＋Enter：回合還在進行就先進 queued messages，回合結束後**以一般使用者訊息原樣送出**（transcript：`<USER_REQUEST> U-1：A`，全形冒號保留），模型回「Here is exactly what I received from you: U-1：A」。🔴 只對自己開的 agy 測，沒有對其他分頁送按鍵 | T10 擷取＋`brain/<id>/…/transcript.jsonl` | — |
| Q11 session 紀錄 | `~/.gemini/antigravity-cli/brain/<conversationId>/.system_generated/logs/transcript.jsonl`（另有 `transcript_full.jsonl`、`chunks/`）：每行 `step_index`、`source`（`USER_EXPLICIT` / `MODEL`）、`type`（`USER_INPUT` / `PLANNER_RESPONSE` / `GENERIC`）、`status`、`created_at`、`content`；模型那幾行有 **`input_tokens`、`output_tokens`、`cache_read_tokens`、`model`**。另有 `conversations/<id>.db`（SQLite）。hook 的 `transcriptPath` 指向這裡。格式未公開，可能會變 | T10 / T11 檔案 | — |
| Q13（選做）唯讀跑 `ct-status` | 把使用者層 `ct-status` 複製到測試工作區 `.agents/skills/`；`agy --mode plan --add-dir <BMad-Guide>`，`/ct-status T0588 …`。結果：skill 被展開注入；模型讀了 `T0588-portal-release-v640.md`，並照 skill 去找 `ct-exec/SKILL.md`（只複製 ct-status，相對路徑 `../ct-exec`、`../control-tower` 找不到）。過程中跑了一個唯讀 PowerShell 指令（`Get-ChildItem`、`git rev-parse` / `remote get-url` / `branch --show-current`）。🔴 這個指令是擷取腳本送的 `/quit`＋Enter **誤答權限詢問**而核准的（見〈遭遇問題〉）；第二個唯讀指令停在權限詢問時結束。BMad-Guide `git status --porcelain` 前後相同（md5 `ebdda546…` 兩次一致），沒有寫入 | T11、transcript、git status 比對 | 跑到結論之前就結束（被權限詢問擋住＋時間上限），沒有確認輸出格式是否完全照 skill |

#### 5-2. agy 當 CT Worker

| 項目 | 事實 | CT 需要的改動 | BAT 需要的改動 | 規模 |
|---|---|---|---|---|
| skill 位置 | 不讀 `~/.claude/skills` / `~/.codex/skills`；讀 `~/.agents/skills`（Q1） | **必要**：CT 安裝 / 升級加 agy 目標（`~/.agents/skills`，codex 也讀，可共用一份），或發一個 agy plugin（`plugin.json`＋`skills/`；`agy plugin import claude` 可轉 Claude plugin）。CT skills 互相用相對路徑參照（`../control-tower/…`），要整組裝在同一層 | `ct-install-detect.ts` 加 agy 判斷（只在要顯示安裝狀態時） | S |
| 呼叫字串 | `/ct-exec T####`（Q2） | 不需要（與 Claude 同） | `buildControlTowerSkillPrompt` 已對非 codex 給 `/…`；但 **prompt 要放 `-i`**，不能放位置參數 | S |
| 派工啟動參數 | `-i "<prompt>"`、yolo `--dangerously-skip-permissions`、沒有 `--name`、新資料夾有信任對話框 | **必要**：`auto-session.md` 的 agent 啟動參數表加 agy 一列 | `createAgentPromptCommandBuilder` 加 agy 分支（`-i`、Git Bash 前綴、不加 `--name`）；信任對話框的處理要塔台決策（見 §9 U-2） | S |
| `bat-notify.mjs` | 可執行（Q7）；shell 是 PowerShell 7 | **建議**：`ct-exec` 的「Long Content Via Files」與 stdin 寫法補 pwsh 版（`Get-Content -Raw 檔 \| …`，已有）；說明 agy 沒有 Write / Edit 工具名，改寫成「用檔案編輯工具」 | 無 | XS |
| session id | `ANTIGRAVITY_CONVERSATION_ID` env（UUID）；hook `conversationId`；`CLAUDE_CODE_SESSION_ID` 可能從父程序繼承而**錯誤**（Q3） | **必要**：`ct-exec` § Session id 加 agy 來源；agy 下不得採信 `CLAUDE_CODE_SESSION_ID`（判斷條件見 §5-5 A6） | P2 的 hook 回報 `conversationId` → `claudeSessionId` 類欄位（或新欄位）給 `bat_whoami` | S |
| session 紀錄 / insights | `brain/<id>/…/transcript.jsonl`，有 token 欄位（Q11） | **建議**：`*insights sessions` 加 agy 讀取（格式未公開，標實驗性） | 無 | M |
| 規則檔 | 讀 `AGENTS.md` / `GEMINI.md`，不讀 `CLAUDE.md`（Q8） | **建議**：CT 寫給 Worker 的規則若放在 `CLAUDE.md`，agy 看不到；專案層可加 `AGENTS.md` 指向 `CLAUDE.md`（使用者決定），使用者層 R-G001～R-G005 要另外放 `~/.gemini/GEMINI.md` 或 `~/.agents`（使用者決定） | 本 repo：`AGENTS.md` 已被 `.gitignore` 擋（claude-mem 殘留，D176）→ 要不要給 agy 一份規則入口是產品決策（§9 U-4） | — |

#### 5-3. agy 當 CT 塔台

| 項目 | 事實 | CT 需要的改動 | BAT 需要的改動 | 做不到時比照 Codex 的降級 |
|---|---|---|---|---|
| `--set-role tower --agent <值>` | — | **必要**：`--agent` 加 `antigravity`（或 `agy`），只是顯示名 | `towerTerminalTitle` 的 Agent 顯示名表加一筆；`--set-role` 契約不變 | — |
| 原生選單（契約 v2） | `ask_question` 存在、可多選、Esc = `A1: User Skipped`（Q5 / Q15） | **建議**：契約 v2 的「暫停的提問方式」加 agy：可用結構化提問；`interactive-prompts` 的判斷不要只綁 Claude Code | `menu_open` 交接（T0965 / T0968）可以沿用：OSC `kind=question` = 選單開著；Esc 關掉後送 `U-n：…` 會被當成一般訊息（Q15）。但 BAT 的選單紀錄來自 claude hook，agy 要改從 OSC 判斷 | 文字範本（同 Codex） |
| 跨 session 訊息 | 沒有（Q12） | **必要**：§ 跨 session 選收件人對 agy 塔台走「寫 `_reply-*.md` 請使用者轉交」 | 無（BAT 不提供訊息通道） | 寫檔轉交（現行降級） |
| 找得到塔台（名稱） | 不能啟動時命名（Q14） | **建議**：agy 塔台以 BAT `bat_list_terminals scope=towers` 的分頁 id / 標題辨識，不靠 session 名稱 | `claudeSessionName` 對 agy 回 null（現況即如此）；`towers` 清單照常列出 agy 塔台分頁 | 以 BAT 分頁 id 辨識 |
| 回合訊息卡（最後一則助理訊息） | hook 沒有這欄；**OSC `done` 的 `msg` = base64 的最後一則助理訊息**（T3 / T7 / T10 解碼確認，長訊息會截成第一段） | 不需要 | 兩條路：① 讀 OSC `msg`（🔴 與現行「`msg` 不解碼、不存」規則衝突，要塔台決策、只限契約 v2 塔台分頁、收件即 `redactTerminalSecrets`、只在記憶體）；② `Stop` hook 讀 `transcriptPath` 最後一行（讀對話全文，格式會變）。推薦 ①（§9 U-3） | 不顯示卡片（現行 codex 塔台即如此） |
| BAT MCP 唯讀 tool | 可用（T8 `bat_whoami` 成功） | 不需要 | P2 plugin | — |

#### 5-4. 與 CT 既有機制重疊（只陳述事實與風險）

- **Subagents / 背景任務 / swarm**：agy 原生支援，模型可以自己開 subagent（Q10）。CT 的 Workflow 授權與「子代理要在回報區記錄」規則對 agy 也適用，但 agy 沒有 CT 認得的 Agent / Workflow 工具名。風險：Worker 自行開 subagent 而回報沒寫；swarm 消耗配額大（changelog 1.5.14 已改成只有 `/swarm` 能開）。共存、不取代。
- **worktree**：agy 的 worktree 只在 subagent 層（App 選項）；CT 的 worktree 隔離是 BAT `--isolation worktree`（整個 Worker 分頁）。不衝突；agy subagent 在 CT worktree 裡再開 worktree 的行為未實測。
- **記憶 / 規則**：agy 有自己的 `brain/`、`implicit/`、`conversation_summaries.db`，以及 `/learn` 改 `GEMINI.md` / `AGENTS.md`（需使用者下指令）。與 CT 三區記憶、決策日誌是兩套；風險是同一 repo 的 `AGENTS.md` / `GEMINI.md` 被 agy 寫入後，其他 runtime（codex 讀 `AGENTS.md`）也會載入，這和 R-G004 提到的 claude-mem 殘留是同一類風險。
- **plugin 生態**：agy 的 marketplace（`antigravity-plugins-official` / `partners`）與 CT 的方法論轉接無關。依 R-G004 的精神，本單不建議安裝任何外掛。

#### 5-5. CT 端事實清單（對照 CT 回覆檔 A1～A13，可直接引用）

| # | CT 假設 | agy 的對應事實（證據） |
|---|---|---|
| A1 | 呼叫字串只有 `/name` 與 `$name` | agy 用 `/name`（原生 slash command，T7）；`$name` 不是原生語法，只是模型自己讀 SKILL.md（T9）。不需要第三種字串，但 BAT 要把它放在 `-i` 參數 |
| A2 | skill 安裝位置是 Claude / Codex / Claude plugin | agy 讀 `~/.agents/skills`、`~/.gemini/{skills,config/skills,antigravity-cli/skills}`、工作區 `.agents/skills`、`~/.gemini/config/plugins/<p>/skills`；不讀 `~/.claude/skills`、`~/.codex/skills`（T8 `/skills`，S3）。Layer 1 寫入禁區要加這些路徑 |
| A3 | `--set-role --agent claude\|codex` | 需要第三個值（例 `antigravity`）；純顯示 |
| A4 | 原生選單 = `AskUserQuestion` | agy 有 `ask_question`（選項、多選、Esc = `A1: User Skipped`；T9 / T10）；OSC `state=blocked:kind=question` 表示選單開著 |
| A5 | 跨 session 訊息 = ListAgents / SendMessage | agy 沒有（Q12）→ 走現行降級（寫 `_reply-*.md`） |
| A6 | session id 只讀 `CLAUDE_CODE_SESSION_ID` / `claudeSessionId` | agy 的是 `ANTIGRAVITY_CONVERSATION_ID`（UUID，T8 / T9）與 hook `conversationId`。🔴 在 BAT 的 claude 分頁內起 agy 時，`CLAUDE_CODE_SESSION_ID` 會被繼承（T8）→ 有 `ANTIGRAVITY_CONVERSATION_ID` 時應以它為準 |
| A7 | insights 只讀 Claude JSONL | agy 的 `brain/<id>/.system_generated/logs/transcript.jsonl` 有 `input_tokens` / `output_tokens` / `cache_read_tokens` / `model`（Q11）；工具清單槓桿：agy 的 `permissions`（allow / ask / deny）與 plugin enable / disable |
| A8 | `--wait-started`、斷點 D、session id 靠 Claude hooks 或 codex OSC | agy 走 **codex 那條路**：OSC 7501（`app=antigravity`，Windows 要 `AGY_CLI_OSC7501=on`）。BAT P2 之前 `started: unknown`、斷點 D 不觸發（現行降級） |
| A9 | Claude 啟動參數不得放 `--settings` | agy 也有 `--settings`（單次 session 的 settings.json 鍵），但 **hooks 與 MCP 都不從 settings 讀**；BAT 的注入走 plugin，不受 `--settings` 影響 |
| A10 | 長內容用 Edit / Write 工具、Python 旗標 | agy 的工具名不同（`run_command`、`read_file`…；寫檔工具名未逐一確認），shell 是 PowerShell 7（T9）。規則以「檔案編輯工具」描述即可；`< 檔` 在 pwsh 要改 `Get-Content -Raw 檔 \|` |
| A11 | Workflow 與 Agent tool 只在 Claude Code | agy 有自己的 subagent（`invoke_subagent`）、`run_workflow`（1.5.9，Python workflow 腳本分派給 subagent）、`/swarm`；與 CT 的 Workflow 授權規則不相容，比照 Codex「不授權」 |
| A12 | 方法論注入靠 SessionStart hook | agy 有 `SessionStart` hook，可 `injectSteps` 注入系統訊息（本機 `hooks.md`）；任何安裝在 agy 的 plugin 都可能注入，`methodology_ambient` 自檢要涵蓋 |
| A13 | 使用者層規則由各 runtime 自己載入 | agy **不讀 `~/.claude/CLAUDE.md`**（T9 問 R-G001 → No），也不讀專案 `CLAUDE.md`；讀 `AGENTS.md` / `GEMINI.md`。R-G001～R-G005 在 agy Worker 上**不生效**，除非另放一份到 agy 會讀的地方 |

### 6. 整合點 ④：遠端與打包

| 項目 | agy 現況（證據） | BAT 現有實作 | 可行做法 | 衝突 | CT 配合 | 規模 | 建議 |
|---|---|---|---|---|---|---|---|
| 平台 | install.sh：`darwin_amd64/arm64`、`linux_amd64/arm64`、musl、Android；install.ps1：`windows_amd64/arm64`（S6）。glibc 下限未公開 | — | 遠端 host 自己裝 | 無 | 無 | — | — |
| 內嵌 | 🔴 閉源、沒有 LICENSE（S5）；Terms（S7）沒有允許再散佈的條款；Windows 單檔 246,657,264 bytes；會自動背景更新（關閉：`AGY_CLI_DISABLE_AUTO_UPDATE=true`） | 內嵌 `@openai/codex`（Apache-2.0）、`@anthropic-ai/claude-code` | **不內嵌**，只用系統安裝；分頁啟動找不到 `agy` 時提示官方安裝指令 | 🔴 安裝檔 +235 MiB，違背安裝檔瘦身（T0546）；沒有再散佈授權 | 無 | — | 不內嵌 |
| 系統安裝位置 | Windows `%LOCALAPPDATA%\agy\bin`，`agy install` 加進使用者 PATH（實測）；macOS / Linux `~/.local/bin` | `early-path-fix.ts`、`applyHeadlessLoginShellPath` | 本機：在 PATH 就直接用；BAT 安裝前就開著時要重開 BAT 才看得到新 PATH（同其他工具）。headless：登入 shell PATH 已含 `~/.local/bin`（T0755） | 無 | 無 | XS | 做 |
| 登入與遠端 | 本機：瀏覽器 OAuth，憑證存 OS keyring。SSH / headless：印網址，在別台開，**貼回授權碼**（實測 `-p` 未登入時的提示）；macOS SSH 1.5.16 起沿用已解鎖的 Keychain。API key：`GEMINI_API_KEY`＋`"modelProvider": "gemini"`（Remote Control / `--remote-agent` / `/usage` 會停用） | 遠端視窗的分頁是遠端 host 的 PTY | 遠端分頁第一次在分頁內貼授權碼即可；沒有 Secret Service 的 Linux（容器、精簡 WSL）怎麼存憑證：未實測 | 🔴 BAT 不碰憑證：不轉送授權碼、不把 `GEMINI_API_KEY` 放到 PTY env 以外的地方 | 無 | — | 只寫說明 |
| WSL / SSH / Docker 視窗 | 同上；`buildpack-deps` 映像可用 install.sh 裝到 `~/.local/bin`，musl 映像有對應版 | `buildHeadlessHelperEnv`、`buildBatMcpLaunchArgs`（headless 共用） | P2 plugin 裝在遠端 host 的 `~/.gemini/config/plugins/`；OSC 7501 在非 Windows host 走探詢回覆 | 無 | 無 | 隨 P2 | 做（隨 P2） |
| headless bat-server | agy 是一般子程序 | `scripts/bat-server.mjs` | 不需特別處理 | 無 | 無 | — | — |

### 7. 總表

| 整合點 | 建議 | 規模 | 需要 CT 配合 | 階段 |
|---|---|---|---|---|
| ① preset `antigravity-cli`、alias、外部標題 | 做 | S | 否 | P1 |
| ① 信任對話框（派工） | 塔台決策 | S | 是 | P3 |
| ① 縮圖 / 右鍵 / 滾輪 | 驗收時實機看，有問題再開單 | — | 否 | P1 驗收 |
| ① session 名稱 | 不做（改用 conversationId） | — | 是（A5 / Q14） | — |
| ① resume（`--conversation=<id>` / `-c`） | 做 | S | 否 | P2 |
| ② BAT plugin（MCP＋hooks，使用者自選安裝） | 做 | M | 否 | P2 |
| ② OSC 7501（`antigravity` 白名單、Windows `AGY_CLI_OSC7501=on`） | 做（效益最大） | S | 否 | P2 |
| ② `--wait-started` | 做 | S | 否（判讀不變） | P2 |
| ② 通知保護 reason | 隨 OSC 自動生效 | — | 否 | P2 |
| ② 用量限制自動繼續 | 延後（沒有樣本） | — | 否 | — |
| ③ CT Worker（`-i`、yolo 旗標、skill 安裝、session id） | 做 | S（BAT）＋S（CT） | 是 | P3 |
| ③ CT 塔台（`--agent` 值、選單、回合訊息卡） | 做，回合訊息卡要決策 | M | 是 | P4 |
| ④ 內嵌 | 不做 | — | 否 | — |
| ④ 系統安裝偵測與提示 | 做 | XS | 否 | P1 |

### 8. 分階段建議與工單草案

- **P1 開分頁（約 S）**：〈新增 Antigravity CLI（agy）分頁 preset〉
  - 範圍：`AGENT_PRESETS` / `AGENT_DEFINITIONS` 加 `antigravity-cli`（`agy`；launch options：`--dangerously-skip-permissions`、`--sandbox`、`--mode`）；`externalTerminalTitle` 加 `agy`；找不到 `agy` 時提示官方安裝指令；`gemini-cli` 不動。
  - 驗收：新增 / 還原 / ⏻ 重啟 agy 分頁正常；自訂參數套用；Windows BAT 分頁實機記錄縮圖預覽、右鍵選單、觸控板捲動；`npm run typecheck` = 0、`test:unit` 綠。
- **P2 BAT plugin＋狀態偵測（約 M）**：〈agy 的 BAT MCP、hooks 與 OSC 7501 狀態〉
  - 範圍：① `plugins/bat-agy/`（`plugin.json`、`mcp_config.json` 不含 env、`hooks.json` 只有 `SessionStart` / `PreInvocation` / `Stop`，launcher 在 `BAT_*` 不齊時 exit 0、不輸出）；② `PROGRAM_STATUS_APPS` 加 `antigravity`、agy 分頁 PTY env 加 `AGY_CLI_OSC7501=on`（只限這個 preset）；③ `blockedDetection: osc`、`--wait-started` 以第一個序列為啟動（版本門檻 `>= 1.4.0`）；④ hook 回報 `conversationId` → resume 與 `bat_whoami`；⑤ `hooksStatus` 對 agy 的代號。
  - 🔴 不變式：hook 不輸出任何東西、不註冊 `PreToolUse` / `PostToolUse`；權杖只靠 env 繼承；BAT 不替使用者安裝 plugin；`msg` 不解碼。
  - 驗收：Windows 與一台 Linux / macOS host 各跑：權限詢問 → `blocked`（`input`），Esc → `idle`；`bat_whoami` 成功；`--wait-started` 回 `started`；BAT 未開時 agy 照常（launcher 靜默）；shim 對 `server/discover` 回 method-not-found。
- **P3 CT Worker（BAT 約 S＋CT 端）**：〈helper 派工支援 agy Worker〉
  - 範圍：`createAgentPromptCommandBuilder` 加 agy 分支（`-i <prompt>`、Git Bash `MSYS2_ARG_CONV_EXCL`、不加 `--name`、yolo 加 `--dangerously-skip-permissions`）；信任對話框依 §9 U-2；CT 端同步（skill 安裝、派工表、session id 來源）。
  - 驗收：塔台派一張小工單給 agy Worker → `/ct-exec` 執行 → `bat-notify --submit` 回到塔台 → `--close-worker` 回收；Worker 等使用者時 ⚠️ 正確。
- **P4 CT 塔台（約 M）**：〈agy 當 CT 塔台〉
  - 範圍：`--set-role --agent antigravity` 顯示名；選單交接改由 OSC `kind=question` 判斷；回合訊息卡依 §9 U-3。
  - 驗收：契約 v2 塔台的待辦分頁、`⏸N`、回答送出、選單開著時的保留與 Esc 交接（比照 T0965 / T0968）。

### 9. 需要使用者裁示的產品選擇

- **U-1 做到哪個階段**：A 只做 P1；**B（推薦）P1＋P2**（狀態偵測與 BAT MCP 是 agy 分頁最有感的部分，也是 P3 / P4 的前提）；C 一路做到 P4。
- **U-2 派工時的信任對話框**：**A（推薦）派工時以 `--settings` 只信任該次的落點資料夾（不存檔），並在派工紀錄寫明**；B 不處理，塔台派工前提示使用者先在該資料夾手動開一次 agy；C 不支援 agy 派工到從沒開過的資料夾。
- **U-3 契約 v2 回合訊息卡的來源**：**A（推薦）只對契約 v2 塔台分頁解碼 OSC `done` 的 `msg`**（收件即遮罩、只在記憶體，修改「`msg` 不解碼」規則）；B `Stop` hook 讀 `transcriptPath` 最後一行；C agy 塔台不顯示卡片（比照 codex）。
- **U-4 規則入口**：agy 不讀 `CLAUDE.md`。A（推薦）BAT 文件說明「agy 讀 `AGENTS.md` / `GEMINI.md`」，由使用者自己決定要不要給 repo 加入口；B 本 repo 加 `GEMINI.md` 指向 `CLAUDE.md`（注意本 repo `.gitignore` 擋 `AGENTS.md`）。
- **U-5 內嵌**：建議不內嵌（閉源、無再散佈授權、+235 MiB）。

### 10. Gemini CLI

Gemini CLI 仍在維護（Apache-2.0，2026-11-24 發 v0.71.1），但個人方案已經移到 agy，README 也寫「Not optimized for Gemini 4+」。BAT 現有的 `gemini-cli` preset 保留即可，不值得投入整合，資源放在 agy。

### 11. 來源（查證日期 2026-11-29）

- S1 Google Developers Blog〈An important update: Transitioning Gemini CLI to Antigravity CLI〉（2026-05-19）：https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/
- S2 google-gemini/gemini-cli Discussion #27274：https://github.com/google-gemini/gemini-cli/discussions/27274
- S3 Antigravity 官方文件：https://antigravity.google/docs/plugins?tab=cli 、https://antigravity.google/docs/customization-discovery/ 、https://antigravity.google/docs/build-plugins/ 、https://antigravity.google/docs/hooks/ 、https://antigravity.google/docs/mcp/ 、https://antigravity.google/docs/skills/ 、https://antigravity.google/docs/subagents?tab=cli 、https://antigravity.google/docs/cli/reference/ 、https://antigravity.google/docs/cli/headless/ 、https://antigravity.google/docs/cli/troubleshooting/ 、https://antigravity.google/docs/cli/statusline 、https://antigravity.google/docs/cli/title 、https://antigravity.google/docs/changelog/ ；settings schema https://antigravity.google/schemas/v1/settings.json ；另有 agy 內建的同一套說明（`builtin/skills/agy-customizations/docs/*.md`）
- S4 安裝說明：https://antigravity.google/docs/getting-started?tab=cli 、https://antigravity.google/docs/install/
- S5 google-antigravity/antigravity-cli（README、CHANGELOG、Releases；沒有 LICENSE）：https://github.com/google-antigravity/antigravity-cli 、https://github.com/google-antigravity/antigravity-cli/releases
- S6 安裝腳本：https://antigravity.google/cli/install.ps1 、https://antigravity.google/cli/install.sh
- S7 Google Antigravity Additional Terms of Service：https://antigravity.google/terms
- S10 Gemini CLI repo / Releases：https://github.com/google-gemini/gemini-cli 、https://github.com/google-gemini/gemini-cli/releases
- 第三方（只用來找線索，結論都以上列官方來源或實測為準）：tecadmin、varelaia.github.io、agentpedia、dev.to、medium、layer3labs、clawdocx、botmonster、gradually.ai 等搜尋結果

### 互動紀錄

- [13:51] Q-1: agy 要不要登入？ → 以 BAT 通道 `--ask --submit` 送出（`q-d731c82d-…`），`bat_wait_question` 等待
- [13:53] Q-1 → A（塔台）: A（使用者 U-84：A，D530），使用者自己登入；Worker 先確認已登入再實測，不經手憑證；收尾前仍未登入就標未實測 → Action: 寫不需登入的部分，等 agy log 出現登入成功後開始 T1～T11
- [13:56 後] 收到塔台跨 session 訊息「使用者已完成 agy 登入」→ 與 agy log 的 OAuth 成功一致，開始實測
- [14:06 前（T8 開始前）] 📥 塔台補充（執行中 #1）於〈塔台補充提示（使用者重讀觸發）〉讀到 → 新增〈CT 整合評估〉，原 ③ 併入；唯讀參考 CT skill
- [14:08 後（T8 結束後）] 📥 塔台補充（執行中 #2）於〈塔台補充提示〉讀到 → 加 Q1～Q13 實測、對照 CT 回覆檔 A1～A13（唯讀讀取 BMad-Guide `_reply-2026-11-29-agy-ct-support.md`）
- [14:11 後（T9 結束後）] 📥 塔台補充（執行中 #3）於〈塔台補充提示〉讀到 → 加 Q14 / Q15、改順序、塔台角色以 Q5 / Q12 / Q14 / Q15 為主；T10 / T11 依此執行
- 塔台在 frontmatter 加的 `waiting_user: "U-84"` 是塔台欄位，Worker 不動

### 子代理與 Workflow 使用

| 種類 | 數量 | 用途 | 唯讀（怎麼保證） | tokens | 備註 |
|---|---|---|---|---|---|
| 子代理（web-fetch） | 4 | 讀官方網頁：Developers Blog＋Discussion、Antigravity 文件、GitHub repo＋安裝腳本、Terms＋Gemini CLI releases＋statusline | 是（web-fetch 只有 WebFetch 工具） | 約 465k（工具回報：32k＋280k＋91k＋62k） | 主 agent 以本機 `agy changelog`、內建文件、settings schema、實測複核版本號、hooks 事件、MCP 位置；子代理有一處把最新版誤報成 1.5.16（文件頁落後），以 Releases 與實測的 1.5.20 為準 |
| Workflow | 0 | — | — | — | — |

### 遭遇問題

- **擷取腳本誤答權限詢問（T11）**：腳本到時間送 `/quit`＋Enter 結束 agy，當時 agy 正停在 `Run this command?`，Enter 選了預設的「Yes, run command」，核准了一個唯讀 PowerShell 指令（`Get-ChildItem` 與 `git rev-parse` 類，transcript 可查）。BMad-Guide `git status` 前後相同，沒有寫入。這同時是 §4「Enter 會答掉權限詢問」的實證。
- **agy 首次執行搬動既有檔**：`~/.gemini/antigravity-cli/skills` 與 `mcp_config.json` 被 agy 搬到 `~/.gemini/config/` 並留 symlink（agy 內建遷移，見〈2. 實測紀錄〉）。Worker 沒有改回，交使用者決定。
- **第一版 MCP 探針**對 `server/discover` 回空結果，第一輪模型說工具不存在；改回 `-32601` 後正常。現行 `bat-mcp.mjs` 在 T8 成功，P2 驗收仍要確認。
- inline Python 的 regex 在 Bash 跳脫下兩次失敗，之後改寫成腳本檔（R-G005）。

### 收尾：agy 安裝保留與移除方式

- **保留安裝**（工單規定）：`agy` 1.5.20 仍在 `%LOCALAPPDATA%\agy\bin`，已登入，會自動背景更新。測試工作區與擷取檔都在本 session 的 scratchpad，沒有寫進任何 repo。
- **移除方式**（使用者決定要不要做）：
  1. 在 agy 裡 `/logout`（清除 keyring 裡的憑證），或到 Windows「認證管理員」刪除 agy 的項目。
  2. 刪除 `%LOCALAPPDATA%\agy\` 與 `%LOCALAPPDATA%\antigravity\`。
  3. 從使用者環境變數 PATH 移除 `%LOCALAPPDATA%\agy\bin`。
  4. 視需要刪除 `~/.gemini/antigravity-cli/` 裡本次新增的內容（`brain/`、`conversations/`、`log/` 等；`log/` 內含帳號 email）。🔴 `~/.gemini/antigravity-cli/skills` 與 `mcp_config.json` 現在是指向 `~/.gemini/config/` 的 symlink：要還原時先刪 symlink，再把 `~/.gemini/config/skills`、`~/.gemini/config/mcp_config.json` 搬回原位，不要直接刪 `~/.gemini/config/`。
- 本 session 的 agy 程序都已結束（`Get-Process agy` = 0）。
