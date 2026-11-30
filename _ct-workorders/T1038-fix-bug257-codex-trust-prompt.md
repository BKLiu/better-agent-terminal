---
schema_version: 1
schema_kind: workorder
id: T1038
title: "查修 BUG-257：Codex「Trust this folder?」畫面不被當成等使用者（先查 Codex 有沒有送狀態，再決定修法）"
type: implementation
status: DONE
repo: better-agent-terminal
priority: P3
sizing: M
created_at: "2026-11-30T17:16:39+08:00"
started_at: "2026-11-30T17:19:38+08:00"
updated_at: "2026-11-30T17:44:29+08:00"
completed_at: "2026-11-30T17:44:29+08:00"
session_ids:
  - "c02f1b64-0031-4367-87f8-6308ebc95968"
depends_on: []
related:
  - "BUG-257；T1035 X-3（`ct651-accept/results-651/X-3.md`）；T0621（codex OSC 7501 `blocked` → `input`）；T0600（`--wait-started`、`agentStarted`）；T0992 / H-6（agy 派工以命令列信任落點）；`createAgentPromptCommandBuilder`（`electron/terminal-command-handlers.ts`）；U-123：C（D662）"
affects_files:
  - src/lib/codex-terminal-state.ts
  - electron/terminal-command-handlers.ts
  - e2e/t0621-codex-osc-state.spec.ts
  - docs/agent-guide/bat-mcp-shim.md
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
- **塔台答覆**（BAT 通道 `q-48ae8fd9-e7425c4e2b570f5b`，2026-11-30T17:35:10+08:00）：1；`affects_files` 已加 e2e。3b 的路徑避開含「.」的資料夾或改用 inline table；其他案例期望值不改；跑 t0621 與 t0592 附結果。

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
- **塔台答覆**（BAT 通道 `q-48ae8fd9-01a4678e0c42c82b`，2026-11-30T17:38:15+08:00）：2；`affects_files` 已加 `bat-mcp-shim.md`，表格補一句；README 不改，留給發版時的文件同步。

### 完成狀態

- **狀態**：DONE（BUG-257 → FIXED，等使用者實機驗收）
- **完成時間**：2026-11-30T17:43:14+08:00
- **session_id**：c02f1b64-0031-4367-87f8-6308ebc95968
- **落點檢查**：PASS。C-0 `repo` = `better-agent-terminal`，`basename "$CT_HOME"` = `better-agent-terminal`；C-1 工單在 `$CT_HOME/_ct-workorders/` 下；C-3 `affects_files` 皆存在（新檔 `src/lib/codex-dispatch-trust.ts` 的上層存在）；C-2 無 `branch` 欄位。`CT_HOME` = 主 checkout、`CT_WORKTREE_BRANCH` = `ct/T1038`、`BAT_WORKSPACE_ID` 已設定（只記錄、不比對）。

### 原因（Codex 在信任畫面送了什麼）

| 來源 | 條件 | 結果 |
|---|---|---|
| T1035 X-3 原始輸出（`ct651-accept/results-651/X-3/worker-output-a.txt.raw`） | BAT 0.8.2-pre.2 隔離實例、codex 0.172.0、隔離 `CODEX_HOME`，信任畫面約 10 分鐘 | 信任畫面期間沒有 OSC 7501；第一個 `ESC ] 7501 ; state=working:app=codex` 出現在按 Trust 之後。BAT 當時 `idle`、`agentStarted: false`、`blockedDetection: osc`、`hooksStatus n/a (codex)`、沒有 ⚠️ |
| T1038 重測（node-pty＝ConPTY 直接起 BAT 內嵌 codex 0.172.0，scratchpad 的隔離 `CODEX_HOME`，以假 API key `codex login --with-api-key` 登入；不讀、不碰真實登入檔與 `~/.codex`） | 未信任的 git repo，錄 15 s 原始 PTY 輸出 | 信任畫面 159 ms 出現；整段**沒有任何 OSC 7501、也沒有其他 OSC**，只有 ConPTY 自己的標題 `OSC 0`（執行檔路徑）；模式切換只有 `?1049h`（alt screen）、`?2004h`、`?1004h`、`?1003;1006h`、`?2026` 同步輸出 |
| 同上 | 沒登入 | 先出「Welcome / Sign in」畫面，同樣沒有 OSC 7501 |
| 同上 | 一般資料夾（非 git）| 不出信任畫面，直接送 `state=idle` |
| 同上 | 自訂 `projects` 把 cwd 設成 `untrusted` | 出另一個「Open restricted」畫面，同樣沒有 OSC |

結論：Codex 在啟動前畫面不送任何可辨識的信號（與 T0619 / docs 已知限制一致），方案 A（補解析）不可行；C（從輸出文字判斷）違反 BAT 規則。經 Q-1 → U-124：A（D666）採方案 B。

**方案 B 的命令列實測**（同一套 ConPTY 擷取，9 s）：

| 寫法 | 未信任 git repo | 路徑含 `.` 的 git repo | git worktree（`.wt/<repo>/T9999`）/ 其子資料夾 |
|---|---|---|---|
| 不加（對照） | 信任畫面 | 信任畫面 | 信任畫面 |
| `-c projects.<路徑>.trust_level="trusted"`（點號） | 略過 | ❌ 信任畫面（codex 以 `.` 切 key） | — |
| `-c projects={"<路徑>"={…}}`（basic string） | 略過 | 略過 | — |
| `-c projects={'<路徑>'={trust_level='trusted'}}`（literal string，採用） | 略過 | 略過 | 略過 / 略過 |
| 同上但路徑用 `/`（`C:/…`） | ❌ 信任畫面 | ❌ | ❌ |
| 只信任「別的路徑」 | 信任畫面 | — | — |
| BAT 的 `projects` 後面又有使用者的 `projects` | 信任畫面（後者整個取代） | — | — |

略過時照常送 `state=idle:app=codex`。

### 修法（方案 B，U-124：A，D666）

- 唯一實作 `src/lib/codex-dispatch-trust.ts`：`codexTrustArg` → `-c <quoteArgForShell("projects={'<cwd>'={trust_level='trusted'}}")>`；inline table＋TOML literal string（參數裡沒有 `"`，PowerShell 5.1 不會剝掉；路徑含 `'` 或控制字元時退回 basic string，與 BAT MCP 的 `tomlString` 逐字相同，測試比對）；Windows 磁碟 / UNC 路徑轉成 `\`；自訂參數已含 `projects`（`userArgsSetCodexProjects`）→ `skipped(user-projects-arg)`、沒有 cwd → `skipped(no-cwd)`。
- `electron/terminal-command-handlers.ts`：`createAgentPromptCommandBuilder` 的 codex-cli 非 resume 路徑改由 `buildCodexPromptCommand` 組命令（`<codex＋BAT MCP -c＋check_for_update_on_startup> <信任 -c> <自訂參數> <prompt>`），回傳 `codexTrust` / `codexCommandForCwd`；`terminal:create-agent-command` 的 worktree 派工在 `ctWorktree.prepare` 後以最終 cwd 重組（`DispatchIsolation.codexCommandForCwd`，與 agy 的 `commandForCwd` 並列），非隔離與面板「▶ 執行」（`terminal:panel-dispatch`）記一次日誌 `[agent-command] codex trust id=… trusted=…[ cwd=…]`、`bat-scripts.log` 事件 `codex-trust`。只改 codex 命令組裝與這三處接線，其他段落未重排（T1037 / T1039 同檔）。
- 不變：resume（`codex resume`）、手動 codex 分頁、claude / agy 命令；T0621 / T0600 契約（`blockedReason`、`agentStarted`、`--wait-started` exit code）、T0648 daemon 規則（新的 `-c` 也是非 `features.*`，維持 embedded）；不注入 hooks / `-c notify` / `-c tui.*`；不加 yolo / 沙箱 / 核准旗標；不寫使用者 codex 設定檔。
- docs：`worker-launch-confirmation.md`（codex 節新增「信任派工落點」、信號段與驗證段）、`blocked-state.md`（codex 節與已知限制）、`bat-mcp-shim.md`（codex daemon 表格，Q-3）、CLAUDE.md「Worker 啟動確認」codex 那行補一句（標題不改）。README 依 Q-3 不改。

### 驗證

- **branch**：`ct/T1038`
- **base_sha**：`9499bdbea76f56b2f15f443c67a84fa4c2fd7301`
- **validated_sha**：`51c7bf8152740729d5541597ba14eeddb3f514e7`（`test:unit` 與兩個 typecheck 在提交前的同一棵樹上跑完，提交後 `git status` 乾淨、內容相同；`npx vite build` 在這個 HEAD 上再跑一次）
- **head_sha**：`51c7bf8152740729d5541597ba14eeddb3f514e7`
- worktree `npm ci`：exit 0（npm 12 結尾照常列出 `electron-winstaller` 的 install script 警告，屬預期）。
- `npm run test:unit`：**574 檔通過、2 檔略過；10,158 個測試通過、43 個略過、0 失敗**（60.5 s）。第一次全跑時 `dispatch-shell-family.test.ts`（10）與 `workspace-agent-launch-dispatch.test.ts`（2）共 12 個失敗＝帶 cwd 的 codex 派工命令期望值少了新的 `-c`，已補（只加新的 `-c`，其他期望值不變）後全過。本次沒有遇到偶發失敗。
- `npx vite build`：exit 0（提交前一次、HEAD 上一次）。
- `npm run typecheck` = 0、`npm run typecheck:electron` = 0（開工基線也都是 0）。
- 新測試 `electron/__tests__/codex-dispatch-trust.test.ts`（16 個）：override 形狀（inline table、literal string、不用點號、沒有 `"`）、路徑分隔、與 `tomlString` 一致、`userArgsSetCodexProjects`、posix / pwsh / cmd 引號、命令順序、no-cwd / user-projects / resume / claude / agy、`codexCommandForCwd`；handler：worktree 派工以 prepare 後的 cwd 重組並只記一次日誌、prepare 失敗 `WORKTREE_FAILED` 不建立、非隔離經 `invokeHandler`、claude 不記；**實跑 shell 傳參**：bash、pwsh 7、PowerShell 5.1（`powershell.exe`）、cmd 各兩個路徑（含空白與 `.`），node 收到的 argv 逐字等於 `-c <override>`。
- 既有測試只改期望值的新 `-c`：`panel-dispatch-t1007.test.ts`（codex 面板＝helper 派工，依派工 shell 的引號）、`agent-prompt-command.test.ts`（T0431 對照把新欄位 `codexTrust` / `codexCommandForCwd` 視同 `agentSource` 等觀測欄位剔除；命令不變，因為該矩陣沒有 cwd）、`dispatch-shell-family.test.ts`、`workspace-agent-launch-dispatch.test.ts`。
- **隔離實例實測（修正前 / 後）**：
  - 修正前：T1035 X-3（BAT 0.8.2-pre.2 隔離實例，helper 派工 → exit 8 `started: unconfirmed`、`idle`、`agentStarted: false`），以及本單 ConPTY 重測（上表）。
  - 修正後：`e2e/t0621-codex-osc-state.spec.ts`（隔離實例＋隔離 `CODEX_HOME`＋真 codex 0.172.0 TUI＋本機假 Responses API，不呼叫模型）**1 passed（26.9 s）**：案例 1 信任資料夾 `started` 1380 ms；案例 2 核准提示 `blocked/input/osc` → `y` 清除；**3a 未信任 git repo → BAT 信任 → exit 0 `started: 2026-11-30T09:37:48.108Z`（1072 ms）、畫面沒有信任畫面、日誌 `codex trust … trusted=cwd`**；**3b 工作區自訂參數自帶 `-c "projects={'<別的資料夾>'={trust_level='untrusted'}}"` → `trusted=skipped(user-projects-arg)` → 信任畫面、exit 8 `started: unconfirmed`、分頁保留**；案例 4 日誌（不含輸出與權杖）照舊。
  - `e2e/t0592-codex-tower-worker.spec.ts`：**2 passed（20.7 s）**。
  - e2e 實跑的是 pwsh 7 分頁（BAT 實際派工路徑）。

### 相關通過案例

| 案例 | 判定 | 證據 |
|---|---|---|
| T0621 codex OSC 7501（狀態解析、`blockedReason: input`、C-5 版本判定、C-6 `check_for_update_on_startup`） | 不變，通過 | `codex-osc-state.test.ts` 全過；e2e t0621 案例 1 / 2 / 4 期望值未改、通過 |
| T0600 `--wait-started` / `agentStarted` 契約（exit 0 `started` / exit 8 `unconfirmed` / `unknown`） | 不變，通過 | 契約與 helper 未改；e2e 3a 走 `started`、3b 仍是 exit 8 `unconfirmed`＋`LAUNCH_UNCONFIRMED`；`bat-terminal-wait-started.test.ts`、`terminal-blocked-state.test.ts` 全過 |
| T0648 / T0651 codex daemon（派工不加 `--no-daemon`、非 `features.*` 的 `-c` 走 embedded） | 不變，通過 | `codex-no-daemon-launch.test.ts` 全過；新的 `-c projects` 也是非 `features.*` |
| T0592 codex 塔台 / Worker | 通過 | e2e t0592 2 passed |
| T0767 codex resume（`codex resume` 不加信任） | 不變，通過 | `interrupted-agents-codex.test.ts` 全過；新測試斷言 resume 沒有 `projects=` |
| T0992 agy H-6 / H-7 | 不變，通過 | `agy-worker-dispatch-p3.test.ts` 全過（codex 案例無 agy 欄位、命令結尾不變） |
| T1007 面板「▶ 執行」＝helper 派工 | 通過（兩者都多同一個 `-c`） | `panel-dispatch-t1007.test.ts` 全過 |
| T0710 Codex skill 名稱（`$ct-exec` / `$ct:ct-exec`） | 不變，通過 | `ct-plugin-dispatch-prefix.test.ts` 全過 |

### 互動紀錄

- [17:19] 開工；`CT_MODE=yolo`、`CT_INTERACTIVE=0`；worktree `npm ci` 背景執行。
- [17:25] Q-1 寫入工單並提交；`--ask` 失敗（`ask: CONNECT_FAILED`：BAT 正在跑 0.8.2-pre.2 安裝程式，主程式已結束、9876 沒有監聽）→ Q-1 加「通道：工單」標記並提交。
- [17:26] BAT 重新監聽 9876 後送一般 `T1038 提問`（exit 0），開始以工單等待答覆行。
- [17:28 之後、17:34 之前] 📥 塔台補充（執行中 #1）於〈塔台跨 session 訊息〉額外節點讀到 → Q-1 答覆＝U-124：A（D666），`affects_files` 加 `terminal-command-handlers.ts` / `src/lib/`；停止工單等待、照選項 1 實作。（這一行的時間沒有即時取系統時間，以前後兩筆已取的時間界定）
- [17:34] Q-2（e2e t0621 案例 3）經 BAT 通道 → [17:35] 塔台答覆 1：加 e2e 進範圍、拆 3a / 3b、3b 避開點號寫法 → Action：3b 用 inline table 指向另一個資料夾。
- [17:37] Q-3（bat-mcp-shim.md / README 範圍）經 BAT 通道 → [17:38] 塔台答覆 2：只改 `bat-mcp-shim.md`，README 留給發版 → Action：照做。

### 遭遇問題

- 送 Q-1 時 BAT 正在重新安裝（17:23:54 起的安裝程式），RemoteServer 不在，BAT 通道與 MCP 都連不上；依規則改走工單通道。這不是 R-G002 的 `RECOVERY_PENDING`（本單沒有派工）。
- 3b 的設計中途實測出：把自訂參數的 `projects` 指向 cwd 本身並設 `untrusted`，codex 改顯示「Open restricted」（同樣不送 OSC，但不是信任畫面），所以 3b 改指向另一個資料夾。
- `-c` 寫在 PowerShell 5.1 的派工 shell 時：路徑含 `'` 會退回 basic string（含 `"`），5.1 可能拆壞（與 agy H-6 的已知限制相同），已寫進 docs。

### 後續事項（給塔台）

- README「與 BMad Control Tower 協作」對照表：發版時補一列（派工的 codex 只信任該次落點、不再停在 Trust this folder?；自訂參數有 `projects` 時不加），依 Q-3 由塔台處理。
- 手動開的 codex 分頁、Hooks need review、Open restricted 等啟動前畫面仍然不送信號、不算「等你」（docs 已記為已知限制）；若要 ⚠️ 只能從輸出判斷，需另行決策。
- 舊 bat-server 的面板 fallback（`resolveControlTowerWorkOrderCommand`，renderer 自組命令）不加信任 `-c`；遠端視窗要等 bat-server 更新。

### 修改的檔案（`ct/T1038`，commit `51c7bf81`）

- 新增：`src/lib/codex-dispatch-trust.ts`、`electron/__tests__/codex-dispatch-trust.test.ts`
- 修改：`electron/terminal-command-handlers.ts`、`e2e/t0621-codex-osc-state.spec.ts`、`electron/__tests__/agent-prompt-command.test.ts`、`electron/__tests__/dispatch-shell-family.test.ts`、`electron/__tests__/panel-dispatch-t1007.test.ts`、`electron/__tests__/workspace-agent-launch-dispatch.test.ts`、`docs/agent-guide/worker-launch-confirmation.md`、`docs/agent-guide/blocked-state.md`、`docs/agent-guide/bat-mcp-shim.md`、`CLAUDE.md`
- 主 checkout：本工單、`BUG-257`（→ FIXED）
- 子代理 / Workflow：未使用。

