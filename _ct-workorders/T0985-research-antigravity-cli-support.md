---
schema_version: 1
schema_kind: workorder
id: T0985
title: "研究：BAT 如何支援 Google Antigravity CLI（agy）——以官方文件與本機實測查證，逐一對照 BAT 整合點，提出分階段實作建議"
type: research
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-29T13:40:30+08:00"
started_at: "2026-11-29T13:41:40+08:00"
updated_at: "2026-11-29T13:51:31+08:00"
tower_question: open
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

（Worker 填寫）
