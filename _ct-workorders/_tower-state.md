---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
ct_version: "6.5.0"
inbox_features: ["recommended", "dismiss", "multi", "menu"]
updated_at: "2026-11-30T17:52:29+08:00"
session: "2026-11-30 08:38 第一百四十四 session 開工（CT v6.5.0）；前 session T1012–T1016 DONE，v0.8.1-pre.9 發佈（D614）"
next_ids:
  workorder: "T1041"
  decision: "D675"
  bug: "BUG-260"
  plan: "PLAN-072"
  user: "U-126"
  action: "A-37"
todo:
  - "✅ PLAN-071 支援 agy DONE（D603）：BAT `0.8.1-pre.7`（P1～P4）＋`0.8.1-pre.8`（BUG-242 / 244 / 245 / 246、「▶ 執行」對齊 helper 派工）；聯合驗收 T1002、重跑 T1011 兩端 PASS；CT 6.5.0 正式版 2026-11-30 05:46 發佈搭 BAT `0.8.1-pre.8`（CT D978）；README 對照表 CT 欄改 `>= v6.5.0`"
  - "BUG-239 / 240 CLOSED（T1002 PASS，D583）；BUG-241 FIXED（下次跑 e2e t0787 時確認）；BUG-242 CLOSED（D600）；BUG-243 CLOSED（NOT_A_DEFECT，D584）；BUG-244 CLOSED（D599）；BUG-245 CLOSED（D600）；BUG-246 CLOSED（D599）"
  - "✅ T1013 DONE（D608，`ct/T1013` `a256a031`）：BUG-247 FIXED，agy 分頁縮圖改讀 xterm 畫面（U-111：D）；T1014 合併進 `main` `58ba9e27`（U-113：A，D610）；交付版 `v0.8.1-pre.9` 實機 A-33 PASS → BUG-247 CLOSED（D615）。後續：helper 派工的 agy Worker 分頁縮圖 → T1017 DONE（`ct/T1017` `b2a5d5d4`，D617）→ 合併工單 T1018 DONE（PARTIAL 收尾，D618）→ U-116：A，`main` ff 到 `5bbb98c3`（D619）；下次發版更版重點寫「塔台派出的 agy Worker 分頁縮圖不再重複」。T1017 剩下限制：BAT 重開還原 / detached 視窗內的 helper agy 分頁照舊"
  - "✅ `v0.8.2-pre.1` 發佈（2026-11-30 11:07，D633；W6 `46341427480` 九情境 PASS）：T1017（塔台派出的 agy Worker 縮圖）、BUG-248（T1019）、BUG-249（T1020）、BUG-250（T1021 / T1022，claude＋agy）→ 皆 FIXED，待驗收：A-34 / A-35 實機；BUG-249 看下次發版第一次 Test gate。CT 已通知版號與〈競態〉四個條件 → CT 6.5.1 已發佈、HANDOVER CLOSED（D641）。OPEN：BUG-251（`exited-pty-release.test.ts` 本機偶發逾時）、BUG-252（`pty-spawn-fd-guard-linux.test.ts` 暫時 fd，CI 偶發，pre.1 首跑因此失敗）→ 下一批。觀察：`docker-bundle-volume`、`headless-blocked-state-e2e` 負載下逾時。CLAUDE.md「關閉分頁時的程序樹」可補一句 T1020。分支待刪（使用者同意後）：`ct/T1017`、`ct/T1019`–`T1022`、`ct-merge/T1017`、`ct-merge/T1023`"
  - "BUG-253（medium，agy 分頁 resize 後跑到最上方）→ T1024 研究（D638）→ U-119：A → T1026 DONE（`ct/T1026` `99f8796e`，所有終端分頁跟到底＋捲動至底部按鈕，BUG-253 FIXED，D642）；合併工單 T1027 DONE（`ct-merge/T1027` `6bf843cc`，D643）→ U-120：A，`main` ff 到 `cb860e66`（D644）"
  - "T1028 DONE（D648）：使用者 agy 已改全螢幕 `altScreenMode: always`（備份 `settings.json.bak-20261130-123130`）；全螢幕 resize 不跳頂、BAT 的 agy 功能都正常；滾輪一格 1 行、連結點不開（BUG-255 OPEN）；U-121：A、B、C → T1029 DONE（`ct/T1029` `64bbd522`，agy 全螢幕一格 1 → 5 行＋文件，D650）、T1030 DONE（`ct/T1030` `9150371d`，BUG-255 FIXED，D651）→ 合併工單 T1031 DONE（`ct-merge/T1031` `e1c00b65`，D652）→ U-122：A，`main` ff 到 `f7d24f2f`（D653）；agy 上游候選：全螢幕無可點 Jump to bottom、一般模式 resize 整段重印、ask_question Esc = Skip"
  - "✅ `v0.8.2-pre.2` 發佈（2026-11-30 14:20，D659；W6 不需要）：BUG-253 / 254 / 255、T1029、BUG-251 / 252；CI Test gate 一次全綠 → BUG-249 / 251 / 252 CLOSED；Pages 綠、link-check 1730 成功、首頁版號 `0.8.2-pre.2`；CT 已通知。FIXED 待驗：BUG-248 / 250 / 253 / 255（聯合測試 T1035）、BUG-254（A-36）、BUG-241（e2e t0787）。觀察：`headless-blocked-state-e2e.test.ts` 高負載逾時兩次；產品候選：Windows 分頁 shell 結束後附著程序持續輸出時晚顯示已結束（D656）"
  - "BUG-254（medium，升級接回後畫面沒有塔台宣告：React 監聽晚 23 ms 註冊）→ T1025 DONE（`ct/T1025` `2eebb0bf`，renderer 就緒後 `terminal:resend-tower-roles`，BUG-254 FIXED，D640）；經 T1027 進 `main` `cb860e66`（D644）；後續：W6 spec 加「升級後畫面有塔台宣告」斷言（下一批）"
  - "聯合測試 T1035 DONE（D661）：BAT 端除 R-3 外全 PASS；BUG-250 / 253 / 255 CLOSED；BUG-248 退回 FIXING；開 BUG-256 / 257 / 258；結果 `ACC651/results-651/BAT-judgement.md`，已通知 CT 開判定單；R-1（BUG-254）A-36 完成 → CLOSED（D665）；U-123：A、B、C、D → T1036 DONE（`ct/T1036` `711ab4b8`，BUG-248 FIXED，D666）、T1037 DONE（`ct/T1037` `a995c88c`，BUG-256 FIXED，D667）、T1038（BUG-257，U-124：A 派工時信任該次資料夾）、T1039 DONE（`ct/T1039` `df23c8ff`，BUG-258 FIXED，D668）；T1038 DONE（`ct/T1038` `51c7bf81`，BUG-257 FIXED，D673）→ 合併工單 T1040 DONE（`ct-merge/T1040` `4be9f079`，D674）→ ff＋發 pre.3 等 U-125，完成後一張合併工單"
  - "BUG-259（low，OPEN，待查，D666）：CT 回報升級接回後 CT 塔台分頁 `agent` / `agentKind` / `agentSessionId` 變空（BAT 塔台分頁正常）；合併工單另補 docs `new-pty-initial-size.md` / CLAUDE.md 一句（T1036 漏列）；合併工單另補 CLAUDE.md「Antigravity CLI」P3 一句（5.1 分流，T1037）；合併工單另改過時文件 `claude-session-name.md:171`、`helper-query-channels.md:24`（角色接回後已還原）；🔔 pre.3 發佈時通知 CT：版號＋BUG-256 的 5.1 實測輸出＋BUG-258（CT T0609 / D671）；CT D996：CT 6.5.2 搭 BAT 0.8.2-pre.3 一起出，pre.3 發佈後 CT 準備小聯合驗收（X-3b、G-2、Codex 塔台決策日誌），BAT 跑（D672）"
  - "✅ T1015 DONE（D612，`ct/T1015` `68708c7b`）：BAT agy plugin 一鍵安裝（U-112：B）；T1016 合併進 `main` `f0becfb7`（U-115：A，D613）；更版重點寫「agy 分頁的 BAT plugin 可在待辦分頁一鍵安裝」"
  - "後續候選（未開單）：`headless-helper-capability.test.ts` 平行偶發（日誌清查觀察）；BUG-239 未列入的 `AI_AGENT` / `TRACEPARENT` / `CLAUDE_CODE_STARTER_MAY_HOLD_CONNECTOR_FILE` / `CLAUDE_PLUGIN_ROOT`；Codex 面板 SDK env；registry `suggested` 欄位已無讀者；未加引號的時間值被讀成 Date；CLAUDE.md 約 103k 超過 100k 目標（T0595 瘦身）；PowerShell 5.1 信任 JSON 引號；BAT 從 Git Bash 啟動時 Git Bash 分頁依繼承的 `ORIGINAL_PATH` 重建 PATH（T1002 觀察）；`bat_whoami` `restricted` 是否升為穩定契約欄位（CT D975）；Worker claude `/exit` 後同分頁手打 claude，get-state 仍是上一個 Worker 的 session 欄位（CT D975，低優先）；R8-BX codex 情境補跑（需 Codex 隔離環境）"
  - "✅ T1012 DONE（D606，`eb54968c`）：`ct610-driver.ts` `locatorFor` 加選用 `exact`，子選單用 `hasText: Git Bash` 加 `exact: true`"
  - "PLAN-066 後續延後（D521）：`pty:create` 只送 env 差異（省約 3 MB 有上限高水位；之後有其他工單要改協定 / holder 時一起做）；由 BAT 關閉的分頁仍約 1 handle／分頁（node-pty 原生層，未查明）。分支：`ct/T0885`（Rust 評估，D307 保留不合併，worktree 保留）、`ct/T0886`（node-pty Worker 研究，worktree 已移除）"
  - "PLAN-065 剩餘：per-machine 未提權互動升級（UAC）手動驗收（無法自動化）；降級到 `0.7.4-pre.9` 會結束所有終端且沒有說明（已寫在更版重點〈已知事項〉）"
  - "PLAN-052（IN_PROGRESS）：待 Docker Desktop（Windows / macOS）實機走精靈；後續候選（未開單）：fetch-fingerprint Docker 分支比對憑證指紋、`scripts/docker-acceptance.mjs` 純函式單元測試"
  - "PLAN-058：T0819 安裝版 pre.5 假 API e2e PASS，待使用者手動確認（清單在 T0819 回報區）；可選後續：卡片等待時讓輸入框可送出（T0815〈遭遇問題〉1，未開單）"
  - "待實機驗收：T0827 Linux AppImage 缺字型提示（回報區〈待實機驗收〉4 項）；T0830 真 WSL 的 install-bundle 中止與 keep-alive 關閉後閒置關機；PLAN-038 實機 6 項（T0836 回報區〈待實機驗收〉）；T0840 精靈在真的 BAT 視窗對拋棄式發行版從頭跑一次；T0841「改用 Mirrored 並重試」實機"
  - "候選（未開單，D303 暫不安排）：T0830 後續 SSH / Docker 精靈長呼叫接 operation id；PLAN-052 fetch-fingerprint Docker 分支、docker-acceptance 純函式測試；PLAN-058 卡片等待時可送出（只涉 Claude Agent 面板，需實機操作確認）"
  - "MSRC 回報 microsoft/node-pty（使用者自行處理，D255）"
  - "觀察：語音可用性檢查 macOS 未實機（`unknown(timeout)` 出現可把逾時提到 30 s，T0802）；t0757 偶發失敗再發生才開 BUG（D218）；PLAN-060（IDEA）macOS Developer ID 簽章"
  - "版號線：`0.8.2-pre.N`（D631）；`0.8.2-pre.2` 已發佈（D659）；下一版 `0.8.2-pre.3`"
awaiting_user:
  - id: "U-125"
    workorder: "T1040"
    kind: "decision"
    source: "breakpoint-E"
    summary: "BUG-248 / 256 / 257 / 258 四個修正（ct-merge/T1040 4be9f079，完整驗證一次全綠、e2e 3 passed）合併進 main，並發 0.8.2-pre.3（CT 6.5.2 搭配）"
    options: ["A 合併並發 0.8.2-pre.3（推薦）", "B 只合併進 main，先不發版"]
    recommended: "A"
    created_at: "2026-11-30T17:52:29+08:00"
user_actions: []
reminders:
  - id: "weekly-log-review"
    title: "每週日誌清查（PLAN-067；到期時塔台開工會提示，只提示不派工）"
    ref: "PLAN-067"
    last_at: "2026-11-25"
    due_at: "2026-12-02"
---
# Tower State — better-agent-terminal

> 🌅 **第一百四十四 session 開工**（2026-11-30 08:38 (UTC+8)，CT v6.5.0；塔台 session `ad8a82aa-fa71-4e30-bdba-481ba278ced6`）。
>
> 🌅 **第一百四十三 session 開工**（2026-11-30 06:54 (UTC+8)，CT v6.5.0；塔台 session `cb7f4927-d690-46bb-add4-0eec1afb9618`）。
>
> 🌅 **第一百四十二 session 開工**（2026-11-29 13:37 (UTC+8)，CT v6.4.0；塔台 session `94cab624-f8db-4f4a-8c35-bc058f9f37dc`）。
>
> 🛏 **第一百四十一 session 收工**（2026-11-28 21:07 (UTC+8)，CT v6.4.0；塔台 session `67eb2a67-e716-48a5-b7c9-eae3d465406a`）。開工紀錄與第一百三十九 session 收工快照已搬到 [`_archive/state-snapshots/2026-Q4-d.md`](_archive/state-snapshots/2026-Q4-d.md)。

> 最後更新:2026-11-28 21:07 (UTC+8) — **第一百四十一 session 收工**：四個候選全開單（D516）→ T0977 / T0978 / T0980 進 `main`、T0979 研究 → F4＋BUG-238 實作 T0983；W6 九情境 PASS → 發 `v0.8.1-pre.6`；A-28 由自動化驗收 T0984 判完成；`main` = `origin/main`。
>
> **下次起手**:熱區無進行中工單、無未結 BUG、無待你決定 / 待你執行。PLAN-067 週清查 2026-12-02 到期。本 session 的 `ct/*`、`ct-merge/*` 分支已刪（只留 `ct/T0885`、`ct/T0886`）。下一版 `0.8.1-pre.7`。

---

## 🛏 本 Session 收工快照 (第一百四十一 session, 2026-11-28 17:13 - 2026-11-28 21:07)

### 主軸：四個未開單候選全數處理（含 PLAN-066 後續研究）、發 `v0.8.1-pre.6`

#### 重點（時間取自系統 / git）

1. 17:13 以 CT 6.4.0 開工（`ct_version` / `inbox_features` 加 `menu`）；使用者請塔台評估四個候選 → 塔台建議 A 做、B / D 不做、C 延後；使用者 `U-72：A、B、C、D` 全做（D516）
2. T0977（asar 讀不足判失敗）、T0978（啟動參數回合不套 2 s Enter 窗，推翻 T0972 Q-2 不放寬）、T0979（研究）並行；T0980（檔案連結跟 `fs:changed` 重查）等 T0978 合併後派；T0978 / T0979 判準 1 因並行合併不成立 → 合併工單 T0981 / T0982
3. T0979 結論：① env 差異延後（約 3 MB 有上限高水位，塔台決定）；② direct conin 併入 F4；③ F4 使用者 `U-76：D`（✕ / ⏻ / 同 id 重建時收 conhost）；node-pty `kill()` 舊 pid 風險開 BUG-238 併入（`U-77：A`）→ T0983（holder key 變）
4. 使用者 `U-81：A`：去識別化檢查 → push → desktop-build A（`v0.8.1-pre.5`）/ B（`main`）→ W6 `46142714419` 九情境 PASS（舊 key → 新 key 接回）→ 發 `v0.8.1-pre.6`（`46143214386`）：更版重點、CHANGELOG / release-note / README、Pages 綠燈（link-check 0 錯）；BUG-238 CLOSED（D526）
5. 使用者「派單自動驗收 A-28」→ T0984（交付版 zip 隔離實例）S1–S5 PASS、pre.5 對照重現 → A-28 完成（D528）
6. 使用者 `U-82：A` / 收尾：刪除本 session `ct/*`、`ct-merge/*`（只留 `ct/T0885`、`ct/T0886`）；21:05 push `main` `bf3cc79e..5fd2456f`

### 本輪戰績
- 工單 8（T0977–T0984，含合併工單 T0981 / T0982、研究 T0979、驗收 T0984）；BUG 1（BUG-238，CLOSED）；決策 D516–D528；發版 1（`v0.8.1-pre.6`）；W6 1（九情境 PASS）；塔台提問 U-72～U-83（使用者多數從待辦分頁或文字回答）；Worker 結構化提問 0

### 編號起始（下 session）
- **T0985** / **BUG-239** / **PLAN-071** / **D529** / **U-84** / **A-29**

---

## 🛏 前 Session 收工快照 (第一百四十 session, 2026-11-28 11:04 - 2026-11-28 17:10)

### 主軸：BUG-234 修正、待辦分頁回答（BUG-235 / 236 / 237）、與 CT 塔台協調選單交接（CT 6.4.0）

#### 重點（時間取自系統 / git）

1. 11:09 使用者回報 pre.2 新開 agent 分頁鍵盤打不了字 → BUG-234 / T0963（原因在 T0951 `writeLaunchCommand` 沒刪空保留清單，pre.1 也有）→ 發 `v0.8.1-pre.3`；A-25 實機 → CLOSED
2. 待辦分頁回答卡在「待送」→ BUG-235 / T0964（`user-prompt-submit` 清草稿＋診斷日誌＋去重）；選單開著時回答被打進選單、結果變「放棄」→ BUG-236 / T0965（選單紀錄＋BAT 代按 Esc，U-59：A）；「Worker 等你」不算回答 T0966（U-58：A）
3. 使用者「可協調 CT 塔台配合」→ HANDOVER `_handover-2026-11-28-inbox-menu-handoff.md`（ACKNOWLEDGED）：CT 6.4.0 寫 `menu_open`＋`inbox_features: menu`；BAT T0968 讀取（只對選單內的題代按 Esc、選單紀錄開著時 Worker 通知也保留）→ 發 `v0.8.1-pre.4`
4. CT 6.4.0-pre.1 雙方驗收 T0969（BAT 端 20 PASS / 0 FAIL，BUG-236 CLOSED）、CT 判定 T0584；BUG-237（提示行不看 `opened_at`）＋CT B-1 / B-2 → T0971；CT 6.4.0-pre.2 補跑 HR-1＋fixture T0974（CT 判定全 PASS）
5. pre.4 交付版自動化驗收 T0970：R2 FAIL（開工回合送出早於契約宣告）→ BUG-235 退回 FIXING → 重修 T0972（Q-1 / Q-2）；合併工單 T0967 / T0973 / T0975 / T0976（判準 1 因並行工單不成立）
6. 15:31 待辦分頁 P-3：塔台腳本切錯範圍造成 `_tower-state.md` 重複 `user_actions` 鍵（js-yaml 整份無效）→ 修正、通知 CT（CT BUG-006，6.4.0 自檢已擋），寫檔後加 js-yaml 驗證（D500，記憶 `tower-state-yaml-duplicate-keys`）
7. 發 `v0.8.1-pre.5`（U-71：B，等 CT 判定 PASS 後發）；A-27 實機 → BUG-235 / 237 CLOSED；決策日誌收斂 D186～D425（D515）；CT 6.4.0 正式版上線 → README 對照表 `>= v6.4.0`
8. 17:11 使用者「刪除分支」→ `git branch -d` 刪除 `ct/T0963`–`T0976`、`ct-merge/T0963`–`T0974` 共 20 條（全部成功）；只留 `ct/T0885`、`ct/T0886`
9. 17:12 使用者「已刪除 T0971 資料夾」：塔台查證目錄仍在（`_ct-workorders/`、`node_modules/`、`package*.json`、`PLAN.md`）→ 依使用者意圖以 `rm -rf` 刪除，確認已不存在

### 本輪戰績
- 工單 14（T0963–T0976）；BUG 4（234–237，全 CLOSED）；決策 D471–D515；發版 3（`v0.8.1-pre.3`、`pre.4`、`pre.5`）；結構化提問 8（T0964 Q-1 / Q-2、T0966 Q-1、T0968 Q-1～Q-3、T0972 Q-1 / Q-2，皆塔台答）；跨塔台 HANDOVER 1、雙方驗收 2（T0969、T0974）

### 編號起始（下 session）
- **T0977** / **BUG-238** / **PLAN-071** / **D516** / **U-72** / **A-28**

---

## 🌅 起手式（Quick Recovery）

> 最後更新：2026-11-28 21:07 UTC+8（第一百四十一 session 收工）

### 近期完成
- **`v0.8.1-pre.6`**（D526）：F4 自然結束分頁在 ✕ / ⏻ 時收 conhost、BUG-238、啟動參數回合不套 2 s Enter 窗（T0978）、asar 讀不足判失敗（T0977）、檔案連結跟 `fs:changed`（T0980）；W6 九情境 PASS；A-28 由 T0984 自動化驗收完成（D528）
- **`v0.8.1-pre.5`**（D513）：BUG-235 重修、BUG-237、配合 CT 6.4.0
- **`v0.8.1-pre.4`**（D494）：選單開著時從待辦分頁作答、Worker 等你不算回答
- **CT 6.4.0 正式版**（CT D939）：第一百四十一 session 起塔台以 6.4.0 運作

### 待辦（依優先序；完整內容見 frontmatter `todo`）
1. PLAN-067 週清查 2026-12-02 到期
2. PLAN-065 per-machine UAC 互動升級手動驗收；PLAN-052 Docker Desktop 實機精靈；PLAN-058 手動確認；其他待實機項
3. 延後：PLAN-066「`pty:create` 只送 env 差異」（D521，有其他協定 / holder 工單時一起做）

### ⚠️ 鐵則
- **所有 `gh` 指令必須帶 `-R gowerlin/better-agent-terminal`**（L122）
- 版本驗證用 diff / 雜湊，不用 grep（L127）；每次發版：`gh release edit --notes-file` 更版重點 → 更新 `CHANGELOG.md` / `release-note.md` / `README.md` 並 push → Pages 綠燈、首頁版號、`link-check`，才回報已發佈（L150）
- 公開 repo（D176）：工單 / commit / BUG 不寫真名、客戶名、家目錄路徑；push 前跑 `.private/` 的檢查樣式
- 改 `_bug-tracker.md` / `_backlog.md` 不用全檔 `sed`，改完跑 parser 測試（L179）
- 網站驗證用最新 portal-layout `layout-check.mjs`（目前 v1.1.7）；網站改動 push 才會上線
- 產品改動回到 `main`（D344）：新工單從 `main` 開分支、合併回 `main`，從 `main` 發版
- 時間戳一律取系統時間（R-G001）；frontmatter 檢查與 commit 串接時以 `PASS` 判斷再 commit（L186）

### 快速連結
- Bug Tracker → [_bug-tracker.md](_bug-tracker.md)（熱區：Open 0 / Fixing 0 / Fixed 0 / Closed 101 / WONTFIX 1）｜ Backlog → [_backlog.md](_backlog.md)（IN_PROGRESS 7 / DONE 23）
- Decision Log → [_decision-log.md](_decision-log.md)（最大 D528；D001～D185、D186～D425 封存在 `_archive/decisions/`）｜ Learnings → [_learnings.md](_learnings.md)（最大 L187）
- PLAN-068 網頁版使用說明 → https://claude.ai/artifact/8mepgGP16ghS3m9hsu2Wst（私人）
- 網站 → https://gowerlin.github.io/better-agent-terminal/
- 歷史 sessions → [_archive/state-snapshots/INDEX.md](_archive/state-snapshots/INDEX.md)（161 entries；最新 `2026-Q4-d.md`）

### 編號起始
- **T0985** / **BUG-239** / **PLAN-071** / **D529** / **U-84** / **A-29** / **EXP-WFMINE-002**（其他 TOPIC 從 001） / **L188** / **CT-T023**

---


## 📦 基本資訊

| 欄位 | 內容 |
|------|------|
| **專案** | better-agent-terminal |
| **Fork 上游** | tony1223/better-agent-terminal（另有 `scandnavik` remote；⚠️ gh 預設解析到 upstream，見 L122） |
| **目前版號** | `main` `package.json` **0.8.1-pre.6**；下一版 **`0.8.1-pre.7`**（從 `main` 發，D344） |
| **最新 release** | `v0.8.1-pre.6`（2026-11-28 20:31 (UTC+8)，Pre-Release `46143214386`，`46fc3c74`，D526；F4、BUG-238、T0978、T0977、T0980；W6 `46142714419` PASS）；前一 tag `v0.8.1-pre.5`；最新正式版 `v0.8.0`（D425） |
| **目前主軸** | 無派工中工單；無未結 BUG |
| **工單最大編號** | **T0984** DONE；熱區全部終態 |
| **BUG 最大編號** | **BUG-238** CLOSED；熱區 Open 0 / Fixing 0 / Fixed 0 / Closed 101 / WONTFIX 1 |
| **PLAN 最大編號** | **PLAN-068** DONE；IN_PROGRESS 7（038 / 043 / 052 / 058 / 064 / 065 / 067）；IDEA 3 |
| **決策最大編號** | **D528**（T0984 收單，第一百四十一 session） |
| **EXP 最大編號** | **EXP-WFMINE-001**（📊 CONCLUDED 2026-10-20）；EXP-GPUWHIS-001（CONCLUDED，已歸檔） |
| **塔台版本** | Control Tower **v6.4.0**（BAT ↔ CT 契約 v2 ＋ `inbox_features` 含 `recommended` / `dismiss` / `multi` / `menu`） |
| **unit test 基線** | `main`：**9689 passed / 536 files**（T0983 `89327c0a`）；typecheck 0 / 0 |
| **舊值** | 瘦身前的長版本見 [`_archive/state-snapshots/2026-Q4-b.md`](_archive/state-snapshots/2026-Q4-b.md)〈基本資訊舊值〉 |

---

## 📊 進度快照

**Phase 1 語音功能**：✅ 實作完成
- 工單 T0001~T0062 執行完畢
- BUG-001~015 全部處理（1 個上游追蹤，1 個關閉，13 個已修復）
- 語音辨識：Whisper CPU + macOS Metal GPU 已啟用
- npm 安全：漏洞從 27 個降至 17 個（減少 48%）

**近期完成**：
- T0060：Metal GPU 加速（macOS）+ npm 安全修復
- T0061：文件結構設計
- T0062：_tower-state.md 瘦身 + 文件系統遷移

**塔台語氣校準**：
- 使用繁體中文
- 偏好決策速度快（選項式回答）
- 務實路線（先求有再求好，接受分階段交付）
- 重視細節，會主動回報 bug

---

## 📝 管理筆記

**2026-04-13 16:20 T0094 批次結案**：
- 所有 FIXED 狀態 BUG 人工驗收通過，批次更新為 CLOSED
- 共 20 筆：BUG-003~006, 008~011, 013~022, 023, 024
- BUG-023（右鍵選單智慧定位，T0092）驗收通過
- BUG-024（CT 面板不監聽索引文件，T0095）驗收通過
- T0091（BUG Detail 工作流 UI）驗收通過
- T0092（右鍵選單智慧定位實作）驗收通過
- Bug Tracker 統計：Open 0 / Fixed 0 / Closed 24

**2026-04-13 13:43 T0086 結案**：
- BUG-002 CLOSED（人工驗收通過）
- BUG-012 CLOSED（人工驗收通過，v0.0.9-pre.1 確認修復）
- Worktree 檢查：無 bug012 worktree 存在（已自行清理或未建立）
- Bug Tracker 統計：Open 0 / Verify 1 / Fixed 18 / Closed 3

**2026-04-13 13:14 Session 結束筆記**：
- 本輪 21 張工單（T0065~T0085），生產力高
- **BUG-012 重大突破**：EXP-BUG012-001 實驗確認根因為 `convertEol: true`，5 輪排除法，2 行修復
- 新功能：VS Code 開啟工作區（T0078~T0082）、BMad Workflow/Epics 頁籤（T0072~T0073）
- 新規範：`_local-rules.md` 加入 EXP-/跨專案工單前綴規範
- v0.0.9-pre.1 pre-release 已推出，BUG-012 待 runtime 驗收後 CLOSED
- worktree `../better-agent-terminal-bug012` 待清理

**2026-04-12 21:43 Session 結束筆記**：
- 本輪 20 張工單，生產力極高
- 新單據系統（BUG/PLAN/Decision 獨立檔 + 歸檔原則）是本專案實驗，成功後推回 BMad-Control-Tower
- `_local-rules.md` 教塔台認識新單據，下輪 session 驗證是否有效
- 4 commits 待使用者 push

---

## 🗂️ 歸檔索引

歷史 Checkpoint（2026-04-11 至 2026-04-12）：
→ [_archive/checkpoint-2026-04.md](_archive/checkpoint-2026-04.md)（2016 行，完整保留）

---

## 🔍 環境快照
> 最後掃描:2026-11-24 03:37 (UTC+8) 第一百二十九 session **Full Scan 精簡版**（git / BAT / 計數 / 大小；CI 與 node_modules 沿用前次）；前次 Full Scan 2026-11-16 19:14 第一百二十五 session

| 偵測項 | 狀態 | 備註 |
|--------|------|------|
| 終端環境 | BAT | `BAT_SESSION=1`, workspace `cc0afc4a-57e9-4f41-b2ed-a2d8bac9e36b`, terminal `3a9b5550…`；無 `BAT_TOWER_TERMINAL_ID` |
| BAT 派發 | ✅ | 五項 dispatch env 齊備（PowerShell 只列名稱確認）；另有 `BAT_USER_DATA` |
| BAT 安裝版 | ✅ `0.8.0-pre.1` | exe FileVersion 與 `bat-terminal.mjs --version` 皆 `0.8.0-pre.1`（2026-11-24 NSIS 重裝驗收時安裝）；`--set-role tower --mode on` exit 0 |
| BAT_HELPER_DIR | ✅ | `C:\Program Files\BetterAgentTerminal\resources\scripts` |
| BAT debug log | ✅ | `%APPDATA%\BetterAgentTerminal\Logs\debug-20261124-033706.log`（最新） |
| 平台 | Windows 11 | PowerShell 主，Bash tool 並存；node `v26.13.1` / npm `12.2.2` |
| node_modules | ⚠️ 不完整 | 主 checkout 只剩 26 個套件（2026-11-06 變動）；vite / vitest / react 不在 → 本機測試 / build 前需 `npm ci` |
| gh CLI | ✅ | **必須帶 `-R gowerlin/better-agent-terminal`**（L122） |
| git remote | 3 個 | `origin`=gowerlin / `upstream`=tony1223 / `scandnavik` |
| git 同步 | ✅ | `main` = `origin/main` @ `97d02625`、`v0.8.x` = `origin/v0.8.x` @ `bcb4bbe0`（fetch 後皆 0 / 0）；worktree：`.bat-worktrees/…/T0885`–`T0890`（保留）、`../.ct-integration/better-agent-terminal`（detached `83597e8e`）；無 stash |
| 最新 CI / release | ✅ | Pre-Release `45244996161` success → `v0.8.0-pre.1`（2026-11-24 03:24 (UTC+8)） |
| GitHub open issues | 0 | |
| Control Tower skills | ✅ v6.0.0 | 正式版（前次 session 為 v6.0.0-rc.1） |
| 熱區單據 | **T:286 / BUG:79 / PLAN:31 / EXP:1** | BUG：FIXED 0 / CLOSED 78 / WONTFIX 1（BUG-215 於 03:41 CLOSED）（與 `_bug-tracker.md` 一致）；PLAN：IN_PROGRESS 7（含 PLAN-066） |
| 非終態工單 | 無 | |
| 最大編號 | **T0890 / BUG-215 / PLAN-066 / D315** | 下張：T0891 / BUG-216 / PLAN-067 / D316 |
| unit test / typecheck | 未重跑 | 最近：8355 passed / 456 files、typecheck 0 / 0（T0869 @ `6269139c`） |
| 檔案大小 | ⚠️ | `_tower-state.md` 約 46 KB（> 30 KB 軟警告）；`_decision-log.md` 391,191（400 KB 預算的 95.5%）；`_learnings.md` 224,244；`_bug-tracker.md` 32,824；`_backlog.md` 11,321 |
| 設定來源 | project | `_tower-config.yaml`（auto-session **on**，`yolo_max_retries: 1`，`auto_commit: on`，`worker_auto_close: done`，`worker_close_delay: 10`） |

> **Drift / 注意事項**:
> 1. ✅ ~~D094 mac installer 280 MB cap 長期超標（L130）~~ → D146 取代（每平台 ≤ 320 MiB、zip ≤ 450；pre.4 全數符合）
> 2. ⚠️ `_ct-workorders/_archive/workorders/T0293-review-report.md` 含 2 個 NUL 位元組（既有；2026-10-16 隨 L132 處置搬入歸檔）
> 3. ✅ ~~**L132**：`T0292/T0293/T0298/T0302-*-report.md` 命名越界~~ → 2026-10-16 使用者決定搬入 `_archive/workorders/`
> 4. ⚠️ **L129**：含反斜線的內容一律走 Write 工具
> 5. ⚠️ **L136**：VS Code Insiders 可能鎖 `release\win-unpacked\resources\app.asar`
> 6. ⚠️ **發版綁定**：T0435 ↔ T0437、T0453 ↔ T0458（皆已同在 pre.2 之後的版本內）

---

## YOLO 歷程

> 本區段依 `references/yolo-mode.md` § 「`_tower-state.md` 新增 `## YOLO 歷程` 區段」規格產生。逐筆紀錄已歸檔至 `_archive/state-snapshots/2026-Q4.md`（INDEX 69 / 70 / 72）。

### 計數器（第五十六 session，已收工）

- 連續 FAILED: 0 / 1
- 本 session yolo 派發：5（T0462-T0466 全 DONE，皆一次啟動成功）
- 斷點觸發：A×0, B×0, C×8（scope 內，塔台直接裁決）、使用者中斷×0

### 計數器（第五十五 session，已收工）

- 連續 FAILED: 0 / 1
- 本 session yolo 派發：45 張完成（另重派 2、ct-done 補救 1）
- 斷點觸發：A×0, B×0, **C×17**（scope 內，05:55 起依使用者授權由塔台直接裁決）、使用者中斷×0
- 使用者修正：1（Worker 啟動檢查 30 秒 → ≥ 3 分鐘）

### 歷史 Session（摘要）

- 2026-11-03 第一百一十 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0800 `started:`、DONE、無提問；授權 push `ct/T0800` 在 GitHub 驗證；`worker_auto_close` 回收 1 次；`v0.7.4-pre.2` 發佈
- 2026-11-03 第一百零九 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0797–T0799 共 3 張全部 `started:`、DONE、無提問；T0798 / T0799 授權 push `ct/*` 分支在 GitHub 迭代；`worker_auto_close` 回收 3 次；無發版
- 2026-11-02 第一百零八 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0792–T0796 共 5 張全部 `started:`、DONE、無提問；T0792 / T0793 並行；`worker_auto_close` 回收 5 次；`v0.7.4-pre.1` 發佈
- 2026-11-02 第一百零六 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0787–T0790 共 4 張全部 `started:`、DONE；T0788 / T0789 並行；結構化提問 1 次（T0790 Q-1 `--answer`）；T0788 Renew #1（CT 回覆）；`worker_auto_close` 回收 4 次；`v0.7.3-pre.8` 發佈
- 2026-11-02 第一百零四 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0750–T0778 共 29 張全部 `started:`、DONE；T0770–T0773 四張並行；`worker_auto_close` 回收；`v0.7.3-pre.2`–`pre.5` 發佈
- 2026-11-01 第一百零一 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0720–T0726 全部 `started:`、無提問，T0720 / T0721 / T0722 並行；`worker_auto_close` 回收 7 次；`v0.7.2-pre.6` 發佈
- 2026-11-01 第一百 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0717–T0719 全部 `started:`、依序執行；結構化提問 2 次（T0717 Q-1 / Q-2，`--answer` exit 0 ×2，D192）；`worker_auto_close` 回收 3 次；`v0.7.2-pre.5` 發佈（首發 CI 打包失敗 → BUG-176 / T0719 → 重發）
- 2026-11-01 第九十九 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0715 / T0716 `started:`、無提問；`worker_auto_close` 回收 2 次；`v0.7.2-pre.4` 發佈
- 2026-10-30 第九十八 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0714 `started:`、無提問；`worker_auto_close` 回收 1 次；`v0.7.2-pre.3` 發佈
- 2026-10-30 第九十七 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0710–T0713 全部 `started:`、無提問，T0711 / T0712 並行；`worker_auto_close` 回收 4 次；`v0.7.2-pre.1` / `pre.2` 發佈
- 2026-10-26 第九十五 session：auto-session on；無派工；`*sync` / `*archive` 138 張；無發版
- 2026-10-25 第九十四 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0703–T0707 全部 `started:`、無提問，T0704 / T0705 並行；`worker_auto_close` 回收 5 次（T0704 / T0705 先改 FIXED → DONE，L177）；`v0.7.1-pre.8` 發佈
- 2026-10-23 第九十一 session：無派工；跨 session 回覆 BMad-Guide 塔台 2 件；無發版
- 2026-10-23 第九十 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0699 `started:`、無提問；`worker_auto_close` 回收 1 次；無發版
- 2026-10-22 第八十九 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0695–T0698 全部 `started:`（T0695 / T0696 各重派 1 次，CT-T022 驗收）；結構化提問：T0695 / T0696 走備援（`worker_question_timeout: 0`）、T0698 Q-1 `--answer`；`--close-worker` 重派前 2 次（exit 0 / 3）、收單 4 次；`v0.7.1-pre.6` 發佈
- 2026-10-20 第八十七 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0673 `started:`（Worker 內跑 Workflow，39 agents）；結構化提問 1 次（Q-1，塔台漏接、使用者在 Worker 分頁直接答）；`worker_auto_close` 回收 1 次；無發版
- 2026-10-19 第八十六 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0670–T0672 全部 `started:`，T0670 / T0671 並行；結構化提問 1 次（T0672 Q-1 `--answer`，D174）；`worker_auto_close` 回收 3 次；`v0.7.1-pre.4` 發佈
- 2026-10-19 第八十五 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0666–T0669 全部 `started:`，無並行、無提問；`worker_auto_close` 回收 4 次；`v0.7.1-pre.3` 發佈
- 2026-10-18 第八十四 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0663–T0665 全部 `started:`，T0663 / T0664 並行；無提問；`worker_auto_close` 回收 3 次；無發版
- 2026-10-18 第八十三 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0646–T0662 共 17 張全部 `started:`，最多 3 張並行；結構化提問 1 次（T0657 Q-1 `--answer`）；`worker_auto_close` 回收 17 次；`v0.7.1-pre.2` 發佈
- 2026-10-18 第八十一 session：auto-session on，per-dispatch `--mode yolo --no-interactive`（T0637 `--agent codex`）；T0637–T0644 全部 `started:`（codex 首次 `started: <時間>`）；T0642 / T0644 並行、T0644 結構化提問 1 次；`worker_auto_close` 回收 8 次；`v0.7.1-pre.1` 發佈
- 2026-10-18 第八十 session：auto-session on，per-dispatch `--mode yolo --no-interactive`（T0629 `--agent codex`）；T0624–T0636 全 DONE、claude 皆一次啟動（`started:`），codex T0629 `unknown`（pre.8 預期）；T0630 首派被使用者停掉後依 D162 重派；`worker_auto_close` 回收 12 次（T0627 / T0630 首派分頁使用者手動關）；`v0.7.0-pre.9` 發佈
- 2026-10-18 第七十九 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0614–T0623 皆一次啟動（T0617 / T0618 探針設計 Renew 各 1 次、T0618 以 ct-done 補結）；最多 2 張並行；`worker_auto_close` 回收 12 次；無發版
- 2026-10-18 第七十八 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0612（探針，使用者目視）/ T0613 皆一次完成；`worker_auto_close` 回收 2 次；`v0.7.0-pre.8` 發佈
- 2026-10-18 第七十七 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0601–T0611 皆一次啟動；`v0.7.0-pre.7` 發佈
- 2026-10-18 第七十六 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T0596–T0600 皆一次完成（T0597 首派 `create-rate-limited` 重派 1 次），最多 2 張並行；`worker_auto_close` 回收 5 次；`v0.7.0-pre.5` / `pre.6` 發佈
- （更早的摘要已移入 `_archive/state-snapshots/`，見 INDEX）
