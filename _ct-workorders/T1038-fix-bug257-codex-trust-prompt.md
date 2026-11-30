---
schema_version: 1
schema_kind: workorder
id: T1038
title: "查修 BUG-257：Codex「Trust this folder?」畫面不被當成等使用者（先查 Codex 有沒有送狀態，再決定修法）"
type: implementation
status: IN_PROGRESS
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-30T17:16:39+08:00"
started_at: "2026-11-30T17:19:38+08:00"
updated_at: "2026-11-30T17:37:41+08:00"
tower_question: open
session_ids: []
depends_on: []
related:
  - "BUG-257；T1035 X-3（`ct651-accept/results-651/X-3.md`）；T0621（codex OSC 7501 `blocked` → `input`）；T0600（`--wait-started`、`agentStarted`）；T0992 / H-6（agy 派工以命令列信任落點）；`createAgentPromptCommandBuilder`（`electron/terminal-command-handlers.ts`）；U-123：C（D662）"
affects_files:
  - src/lib/codex-terminal-state.ts
  - electron/terminal-command-handlers.ts
  - e2e/t0621-codex-osc-state.spec.ts
  - src/lib/
  - electron/terminal-blocked-state.ts
  - electron/agent-runtime/agent-registry.ts
  - electron/__tests__/
  - src/lib/__tests__/
  - docs/agent-guide/blocked-state.md
  - docs/agent-guide/worker-launch-confirmation.md
  - CLAUDE.md
  - _ct-workorders/T1038-fix-bug257-codex-trust-prompt.md
  - _ct-workorders/BUG-257-codex-trust-prompt-not-waiting.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1038` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-257（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。T1039 會動 `electron/terminal-command-handlers.ts` 的面板派工；本單若需改派工命令（方案 B），先問塔台，不要同時改該檔。"
  - "🔴 先查證（回報區〈原因〉）：以隔離實例＋隔離 `CODEX_HOME`（新建 scratchpad 資料夾，可從 T1035 的 `ACC651/codex-home` 參考做法；🔴 不讀登入檔內容、不改使用者真實 `~/.codex`）啟動 codex 0.172.0 進一個沒信任過的資料夾，記錄「Trust this folder?」畫面時的 PTY 原始輸出：有沒有 OSC 7501（`state=blocked` / `kind=…`）、有沒有其他可辨識的信號；BAT 目前的 `blockedDetection` / `agentStarted` / attention。若需要登入才能看到畫面而沒有登入檔，寫明並以 Q 問塔台。"
  - "🔴 修法候選（查證後擇一；需改既有規則或命令列 → 先以 Q 問塔台，附取捨）：A. Codex 有送 OSC 7501 但 BAT 沒處理該 kind → 補解析（`src/lib/codex-terminal-state.ts`，🔴 只讀不改輸出）；B. Codex 沒送 → 派工時讓 Codex 信任落點資料夾（例：codex 的 `-c` 設定或旗標，比照 agy H-6 只信任該次 cwd；🔴 不加 yolo / 略過權限旗標、不寫使用者 codex 設定檔）；C. 只能從輸出文字判斷 → 🔴 BAT 規則不從輸出猜狀態，先問塔台；D. 記成已知限制（docs）。"
  - "🔴 不變：T0621 / T0600 的契約（`blockedReason`、`agentStarted`、`--wait-started` exit code）、codex daemon 規則（T0648）、手動 codex 分頁的命令；不注入 codex hooks / `-c notify` / `-c tui.*`。"
  - "🔴 驗證：依修法加測試；worktree `npm ci`；`npm run test:unit`（附數字；已知偶發照實寫）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0；隔離實例實測一次修正前 / 後。codex 升版必跑的 e2e（`e2e/t0621-codex-osc-state.spec.ts`、`t0592-codex-tower-worker.spec.ts`）若本單改到 codex 派工或狀態解析則跑。"
  - "🔴 不回歸（R-G003）：T0621 / T0600 / T0648 / T0592 相關測試逐一核對，回報區列〈相關通過案例〉。BUG-257 修好 → FIXED 附 commit（或記成已知限制時狀態留給塔台）；`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1038 — 查修 BUG-257：Codex 信任資料夾畫面

## 背景

聯合測試 T1035 X-3：Codex 第一次進新資料夾顯示「Trust this folder?」，BAT 狀態是 `idle`、`agentStarted: false`、沒有 ⚠️，派工只回 `started: unconfirmed`。使用者 U-123：C（D662）。

## 驗收

- [ ] 〈原因〉（Codex 在該畫面送了什麼）
- [ ] 修法（或塔台裁示的已知限制）＋測試、unit / build / 兩個 typecheck；〈相關通過案例〉
- [ ] BUG-257 狀態

## 塔台補充（執行中 #1）

> 2026-11-30T17:28:15+08:00。Q-1：使用者 U-124 選 **A（= 你的選項 1，方案 B）**（D666）。`affects_files` 加 `electron/terminal-command-handlers.ts`、`src/lib/`；本段取代 memory_overrides 第 1 點「需改派工命令先問塔台、不要同時改該檔」與第 3 點方案 B 的「需問塔台」。

- 照你的選項 1 實作：helper 派工與面板「▶ 執行」（同一個 `createAgentPromptCommandBuilder`）的 codex 命令在 `check_for_update_on_startup` 旁加 `-c 'projects={"<spawn cwd>"={trust_level="trusted"}}'`（inline table、只信任該次 cwd；🔴 不用點號寫法）；worktree 派工在 `ctWorktree.prepare` 後以最終 cwd 重組（同 agy H-7）；自訂參數已含 `projects` 時不加；手動 codex 分頁、resume 不加；引號一律經 `quoteArgForShell`（pwsh 7 / 5.1 / cmd / bash 各實測或單元測試）。
- 🔴 不寫使用者 codex 設定檔、不加 yolo / 略過權限旗標；codex 其他命令列逐字不變（既有測試期望值不改，除了新增的 `-c`）。
- 同檔衝突：T1039（面板派工 `CT_MODE`）與 T1037（傳遞 5.1 欄位）也在改 `terminal-command-handlers.ts` 的其他段落；本單只改 codex 命令組裝那幾行，🔴 不重排、不格式化其他段落，衝突交合併工單。
- docs：`worker-launch-confirmation.md` codex 節、`blocked-state.md` 已知限制改寫（派工的 codex 不再卡信任畫面；手動分頁仍會）、`docs/agent-guide/bat-mcp-shim.md` 若列 codex 命令也補；CLAUDE.md「Worker 啟動確認」或「BAT MCP shim」codex 那句補一行（標題不改）。README 若有使用者看得到的說明（派工會替該次資料夾信任 Codex 專案設定）補一句。
- 收單時 `#### Q-1` 下補「- **塔台答覆**」紀錄（本段即答覆）。

---

## 回報區

### 待塔台決策

#### Q-1：Codex 在信任畫面什麼都不送（方案 A 不可行），改走哪個修法？
- **提問時間**：2026-11-30T17:25:23+08:00
- **查證摘要**（細節見〈原因〉）：codex 0.172.0（BAT 內嵌）＋隔離 `CODEX_HOME`（scratchpad，假 API key 以 `codex login --with-api-key` 登入，不碰真實登入檔）在 ConPTY 下開進未信任的 git repo：信任畫面 15 s 內**沒有任何 OSC 7501、也沒有其他 OSC**（只有 ConPTY 自己的標題 OSC 0）；X-3 原始輸出也一樣，第一個 `7501` 出現在按 Trust 之後。docs 已記載這是 T0619 實測的已知限制（`blocked-state.md`「已知限制」：啟動前畫面不送任何序列 → 只表現為未啟動 / exit 8）。
- **方案 B 可行性實測**：派工時加 `-c 'projects={"<spawn cwd>"={trust_level="trusted"}}'`（inline table，只信任該次 cwd）→ 信任畫面不出現、照常送 `state=idle`；git worktree（`.wt/<repo>/T9999`）、worktree 子資料夾、路徑含 `.` 都成立。🔴 點號寫法 `-c projects.<路徑>.trust_level=…` 在路徑含 `.` 時失效（codex 以 `.` 切 key；BAT worktree 路徑 `.bat-worktrees` 就含點），所以只能用 inline table。
- **選項**：
  1. **本單改做 B**：helper 派工與面板「▶ 執行」（同一個 `createAgentPromptCommandBuilder`）的 codex 命令在 `check_for_update_on_startup` 旁加上述 `-c`；worktree 派工在 `ctWorktree.prepare` 後以最終 cwd 重組（同 agy H-7 的 `commandForCwd`）；自訂參數已含 `projects` 時不加；手動 codex 分頁、resume 不加。純函式放 `src/lib/`、測試＋docs（`worker-launch-confirmation.md` codex 節、`blocked-state.md` 已知限制）＋ CLAUDE.md 一行。需塔台把 `electron/terminal-command-handlers.ts` 加進 `affects_files`，並裁示與 T1039（同檔）的先後。
  2. **本單只做 D**（docs 補 BUG-257 / X-3 證據與塔台處置：exit 8 → `bat_read_output` 判讀、請使用者按 Trust），B 另開工單排在 T1039 之後。
  3. **只做 D、不做 B**（信任一律交給使用者）。
  4. 其他。
- **建議**：1（T1039 若沒改 builder 的 codex 區段，兩單衝突很小；有改就選 2）。理由：yolo Worker 不再卡在信任畫面、`--wait-started` 可回 `started`；做法與 agy H-6 一致（只信任該次 cwd、只放命令列、不寫使用者設定檔）。
- **取捨 / 風險**：codex 的信任畫面原文寫「Folder settings can run code automatically, even without a model request」——B 等於 BAT 替使用者信任派工資料夾裡的 codex 專案設定（agy H-6 的同類決定，但 codex 明講會自動執行）；使用者在該資料夾設過 `untrusted` 也會被這次 session 蓋掉；inline table 取代整個 `projects` 表（只在該 session，不影響 cwd 的判斷，也不寫檔）。C（從輸出文字判斷）不建議：違反 BAT「不從輸出猜狀態」。
- **影響**：決定本單的 `affects_files` 與 BUG-257 的結案方式。
- **是否阻擋後續**：是（修法與測試都等這題）。
- **通道**：工單
- **塔台答覆**：U-124 選 A（＝選項 1，方案 B），D666；見〈塔台補充（執行中 #1）〉（2026-11-30T17:28:15+08:00）。

#### Q-2：e2e `t0621-codex-osc-state.spec.ts` 案例 3 依賴「未信任 repo → 信任畫面 → exit 8」，本修正後會變成 `started`；可以改這個 e2e 嗎？
- **提問時間**：2026-11-30T17:34:30+08:00
- **背景**：案例 3（第 337–349 行）派工進未信任的 git repo，期望 exit 8、`started: unconfirmed`、畫面含 trust。B 實作後派工命令會信任 spawn cwd，該案例改回 `started`。工單要求「改到 codex 派工則跑 t0621 / t0592 e2e」，但 `e2e/` 不在 `affects_files`。
- **選項**：
  1. **把 `e2e/t0621-codex-osc-state.spec.ts` 加進 `affects_files`**，案例 3 拆兩段：3a 未信任 repo 用預設派工 → `started`（BUG-257 修正，畫面不含 trust、日誌 `codex trust … trusted=cwd`）；3b 工作區自訂參數帶 `-c projects.<x>.trust_level=untrusted`（BAT 不加信任 → `skipped(user-projects-arg)`）→ 仍出現信任畫面、exit 8 `unconfirmed`（保留 T0600 契約的實跑驗證）。然後本單跑 t0621 與 t0592。
  2. 不改 e2e，本單不跑 t0621（回報區記為「需另開單更新期望值」），只跑 t0592。
  3. 其他。
- **建議**：1。理由：codex 升版必跑的 e2e 不能留一個已知會失敗的案例；拆段後新舊兩條路都有實跑證據。
- **影響**：`affects_files` 多一個 e2e 檔；e2e 需先 `npx vite build`、真 codex＋假模型，不耗 token。
- **是否阻擋後續**：否（docs、單元測試、build、typecheck 先做；只有 e2e 這一步等答覆）。

#### Q-3：〈塔台補充（執行中 #1）〉提到的 `docs/agent-guide/bat-mcp-shim.md` 與 README 不在 `affects_files`，要改嗎？
- **提問時間**：2026-11-30T17:37:41+08:00
- **背景**：`bat-mcp-shim.md`「codex 共用 daemon」節的表格列出「helper 派工的 codex Worker：`-c check_for_update_on_startup=false`」，新的 `-c projects=…` 也是非 `features.*` 的 `-c`（不影響 embedded 判斷），表格應補上。README 只有「與 BMad Control Tower 協作」的版本對照表（agy 那列有「只信任該次落點」的說明），codex 派工沒有對應說明；新增一列需要版號（下一版由塔台定）。frontmatter 只加了 `terminal-command-handlers.ts` / `src/lib/` / e2e，依規則以 frontmatter 為準。
- **選項**：
  1. 兩個都加進 `affects_files`：`bat-mcp-shim.md` 表格補一句；README 對照表新增一列「塔台派 codex 當 CT Worker 時只信任該次落點（不再停在 Trust this folder?；自訂參數有 `projects` 時不加）」，BAT 版號欄寫 `>= <下一版>` 由塔台發版時填。
  2. 只加 `bat-mcp-shim.md`；README 留給塔台發版時的 release docs 同步。
  3. 都不改（記在回報區後續事項）。
- **建議**：2（README 對照表的版號要等發版；docs 事實表格本單一起改比較不會漏）。
- **影響**：只是文件。
- **是否阻擋後續**：否（收單前需要答覆）。

### 原因

- 見 Q-1〈查證摘要〉；收單時補完整證據表。

