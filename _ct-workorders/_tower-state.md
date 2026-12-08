---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
ct_version: "6.8.0"
inbox_features: ["recommended", "dismiss", "multi", "menu", "prefix"]
updated_at: "2026-12-09T07:13:23+08:00"
session: "2026-12-09 07:13 第一百五十五 session：清 worktree、自動驗收 T1074～T1076（D776）"
next_ids:
  workorder: "T1077"
  decision: "D779"
  bug: "BUG-267"
  plan: "PLAN-075"
  user: "U-163"
  action: "A-41"
todo:
  - "自動驗收（D776）：T1074 DONE → BUG-259 / 260 / 261 / 262 / 263 CLOSED、開 BUG-266（OPEN，待查，要不要修交使用者，D777）；T1075 DONE → BUG-265 / 264 / 248 CLOSED、PLAN-073 DONE，`ct/T1075` 待與 T1076 一起開合併工單（D778）；T1076 執行中。CT HANDOVER（BMad-Guide `_handover-2026-12-09-bat-ct680-agy-ask-question-prefix.md`，CT D1153 / T0651）：agy 塔台 ask_question 長形 XX-U-n，已回覆可自動化，CT 已 ACKNOWLEDGED（D1154），等 CT 通知檔案就緒後派 BAT Worker；工單須寫明：agy 子程序不改 HOME / USERPROFILE，或把 `~/.gemini/config/skills/control-tower`（6.8.0）複製到隔離家目錄同一位置"
  - "GitHub issue：#33 → BUG-265 隨 `v0.8.2-pre.8` 發佈、已補版號並關閉（D766），待實機驗收；#31 隨 CT 6.7.0 解決，已留言並關閉（D768）；#32 → PLAN-074 DONE：隨 `v0.8.2-pre.9` 發佈、CT 聯合驗收 T0647 PASS、CT 6.8.0 正式版已出，#32 已留言並關閉（D775）"
  - "PLAN-073（IN_PROGRESS）：已隨 `v0.8.2-pre.7` 發佈（D757）；待實機驗收：總覽改 project / global 值與移除、WSL / SSH 遠端寫入；BUG-264（設了 `CLAUDE_CONFIG_DIR` 時總覽讀寫正確檔）同時驗收"
  - "待驗收（FIXED）：BUG-259 / 263（`v0.8.2-pre.6`，下次升級或 Recovery「保留」接回時看 Worker 的 `agent` / `agentKind` / `workorder` / `yolo`，D741）；BUG-260（下次升級看 `connect-retry-end`）；BUG-261 / 262（12-10 週清查確認日誌保留與重建 Worker 日誌）；BUG-248（日常使用 agy plugin 安裝結果行）"
  - "低優先候選（未開單，第一百五十一 session 從已結的 todo 條目收斂）：wsl-keepalive 收到 `0x40010004` 後仍排 30 s 重啟計時（T1050）；`[notify-hold] held` text / enter 行 `workorder=` 來源不一致；`verify-server-bundle.js` tarball 抽查清單補 `_bat-connect-retry.mjs` / `bat-hook.mjs`（T1044）；塔台重新宣告後自動再綁重建的 Worker 分頁（T1010 延伸）；W6 spec 加「升級後畫面有塔台宣告」斷言（T1025 後續）；T1017 限制：BAT 重開還原 / detached 視窗內的 helper agy 分頁縮圖照舊；Windows 分頁 shell 結束後附著程序持續輸出時晚顯示已結束（D656）；`headless-blocked-state-e2e` / `docker-bundle-volume` 負載下逾時觀察；CLAUDE.md「關閉分頁時的程序樹」可補一句 T1020；`ct-accept-act.mjs` 對非作用中分頁先切換或報錯；agy 上游候選：全螢幕無可點 Jump to bottom、一般模式 resize 整段重印、ask_question Esc = Skip"
  - "後續候選（未開單）：`headless-helper-capability.test.ts` 平行偶發（日誌清查觀察）；BUG-239 未列入的 `AI_AGENT` / `TRACEPARENT` / `CLAUDE_CODE_STARTER_MAY_HOLD_CONNECTOR_FILE` / `CLAUDE_PLUGIN_ROOT`；Codex 面板 SDK env；registry `suggested` 欄位已無讀者；未加引號的時間值被讀成 Date；CLAUDE.md 約 103k 超過 100k 目標（T0595 瘦身）；PowerShell 5.1 信任 JSON 引號；BAT 從 Git Bash 啟動時 Git Bash 分頁依繼承的 `ORIGINAL_PATH` 重建 PATH（T1002 觀察）；`bat_whoami` `restricted` 是否升為穩定契約欄位（CT D975）；Worker claude `/exit` 後同分頁手打 claude，get-state 仍是上一個 Worker 的 session 欄位（CT D975，低優先）；R8-BX codex 情境補跑（需 Codex 隔離環境）"
  - "PLAN-066 後續延後（D521）：`pty:create` 只送 env 差異（省約 3 MB 有上限高水位；之後有其他工單要改協定 / holder 時一起做）；由 BAT 關閉的分頁仍約 1 handle／分頁（node-pty 原生層，未查明）。分支：`ct/T0885`（Rust 評估，D307 保留不合併，worktree 保留）、`ct/T0886`（node-pty Worker 研究，worktree 已移除）"
  - "PLAN-065 剩餘：per-machine 未提權互動升級（UAC）手動驗收（無法自動化）；降級到 `0.7.4-pre.9` 會結束所有終端且沒有說明（已寫在更版重點〈已知事項〉）"
  - "PLAN-052（IN_PROGRESS）：待 Docker Desktop（Windows / macOS）實機走精靈；後續候選（未開單）：fetch-fingerprint Docker 分支比對憑證指紋、`scripts/docker-acceptance.mjs` 純函式單元測試"
  - "PLAN-058：T0819 安裝版 pre.5 假 API e2e PASS，待使用者手動確認（清單在 T0819 回報區）；可選後續：卡片等待時讓輸入框可送出（T0815〈遭遇問題〉1，未開單）"
  - "待實機驗收：T0827 Linux AppImage 缺字型提示（回報區〈待實機驗收〉4 項）；T0830 真 WSL 的 install-bundle 中止與 keep-alive 關閉後閒置關機；PLAN-038 實機 6 項（T0836 回報區〈待實機驗收〉）；T0840 精靈在真的 BAT 視窗對拋棄式發行版從頭跑一次；T0841「改用 Mirrored 並重試」實機"
  - "候選（未開單，D303 暫不安排）：T0830 後續 SSH / Docker 精靈長呼叫接 operation id；PLAN-052 fetch-fingerprint Docker 分支、docker-acceptance 純函式測試；PLAN-058 卡片等待時可送出（只涉 Claude Agent 面板，需實機操作確認）"
  - "MSRC 回報 microsoft/node-pty（使用者自行處理，D255）"
  - "觀察：語音可用性檢查 macOS 未實機（`unknown(timeout)` 出現可把逾時提到 30 s，T0802）；t0757 偶發失敗再發生才開 BUG（D218）；PLAN-060（IDEA）macOS Developer ID 簽章"
  - "版號線：`0.8.2-pre.N`（D631）；`0.8.2-pre.7` 已發佈（D757）；`0.8.2-pre.8` 已發佈（D766）；`0.8.2-pre.9` 已發佈（D772），這條線用完；下一版要換版號線，先問使用者"
reminders:
  - id: "weekly-log-review"
    title: "每週日誌清查（PLAN-067；到期時塔台開工會提示，只提示不派工）"
    ref: "PLAN-067"
    last_at: "2026-12-03"
    due_at: "2026-12-10"
---
# Tower State — better-agent-terminal

> 🚀 **第一百五十五 session 開工**（2026-12-09 07:13 (UTC+8)，CT v6.8.0；塔台 session `2015f825-eb67-4321-b4f9-8f8c137d14d0`）：`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；BAT helper `0.8.2-pre.9`；熱區無進行中工單、無待你決定 / 待你執行；PLAN-067 上次清查 12-03（未滿 7 天，12-10 到期）。
>
> 🚀 **第一百五十四 session 開工**（2026-12-08 13:31 (UTC+8)，CT v6.6.0；塔台 session `15023c2f-2619-4fc5-8aa0-2640cceace18`）：`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；BAT helper `0.8.2-pre.6`；熱區無進行中工單、無待你決定 / 待你執行；PLAN-067 上次清查 12-03（未滿 7 天，12-10 到期）。
>
> 🚀 **第一百五十三 session 開工**（2026-12-08 11:02 (UTC+8)，CT v6.6.0；塔台 session `b29e15a0-796e-4391-9c08-87295b9f576e`）：`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；BAT helper `0.8.2-pre.6`；熱區無進行中工單、無待你決定 / 待你執行；PLAN-067 上次清查 12-03（未滿 7 天，12-10 到期）。
>
> 🚀 **第一百五十二 session 開工**（2026-12-07 18:24 (UTC+8)，CT v6.6.0；塔台 session `e1f00a0c-40ab-43b5-88c7-5ff574643ed5`）：`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；BAT helper `0.8.2-pre.6`；熱區無進行中工單、無待你決定 / 待你執行；PLAN-067 上次清查 12-03（未滿 7 天）。
>
> 🚀 **第一百五十一 session 開工**（2026-12-07 02:27 (UTC+8)，CT v6.6.0；塔台 session `706010db-56f1-40f7-9af7-9994795a2173`）：`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；BAT helper `0.8.2-pre.5`；熱區無進行中工單、無待你決定 / 待你執行；PLAN-067 上次清查 12-03（未滿 7 天）；todo 第一則（HANDOVER 長文，已結案）收斂成一句。
>
> 🛏 **第一百五十三 session 收工**（2026-12-08 13:29 (UTC+8)，CT v6.6.0）。第一百五十 session 開工紀錄與第一百四十五 session 收工快照已搬到 [`_archive/state-snapshots/2026-Q4-d.md`](_archive/state-snapshots/2026-Q4-d.md)。

> 最後更新:2026-12-08 13:29 (UTC+8) — **第一百五十三 session 收工**：PLAN-073 總覽直接修改 CT 設定與 BUG-264 隨 `v0.8.2-pre.7` 發佈（D742～D757）；PR #25～#30 關閉；issue #33 → BUG-265 已修、已合併 `main` 待發版；#31 / #32 轉 CT 已定案（D758～D765）。
>
> **下次起手**:熱區無進行中工單、無待你決定 / 待你執行；GitHub #31 / #32 / #33 都已關。實機驗收：BUG-265（`0.8.2-pre.8`）、PLAN-073 / BUG-264（`0.8.2-pre.7`）。`0.8.2-pre.N` 版號線已用完，下次發版先問使用者新版號線。PLAN-067 週清查 2026-12-10 到期。`ct/T1073` worktree 待清理。

---

## 🛏 本 Session 收工快照 (第一百五十三 session, 2026-12-08 11:02 - 2026-12-08 13:29)

### 主軸：PLAN-073 總覽直接修改 CT 設定（發 `v0.8.2-pre.7`）、外部 PR #25～#30 結案、GitHub issue #31～#33 分流

#### 重點（時間取自系統 / git）

1. 11:02 以 CT 6.6.0 開工；`--set-role` exit 0、契約 v2、hooks ok
2. 11:04～11:07 `*plan` → PLAN-073（U-144～U-147，D742～D745），研究 T1069 派工；11:15 收單（D746）
3. 11:16 U-148～U-151：開 BUG-264、W1 T1070 派工、HANDOVER 給 CT（CT D1106 確認扁平設定檔正式支援，D751）、PR #25～#30 留言致謝後關閉（U-152，D752）
4. 11:34 T1070 DONE → 合併 `main`（D753 / D754）；11:51 W2 T1071 DONE → 合併（D755 / D756）
5. 12:20 `v0.8.2-pre.7` 發佈（run `47982553758`，更版重點、三文件 `07608e79`、Pages 綠、link-check 1759 成功 0 錯，D757）；CT 收到（CT D1116）
6. 12:41 CT HANDOVER（agy `bat_whoami` 的 `agentSessionId`）查證後回覆：一律帶鍵、未知為 null，不修改（D758）
7. 12:57 GitHub #33 → BUG-265 / T1072（D759）；#31、#32 轉 CT（D760 / D761）；13:02 三則 issue 留言（D762）；CT 定案 #31（6.7.0 非 git 專案 C6 例外）、#32（6.8.0 頂層 `id_prefix`，PLAN-074 PLANNED，D763）
8. 13:19 T1072 DONE → 合併 `main` `0a52c8d7`（D764 / D765）；#32 補留言轉述 CT 定案
9. 13:29 `*clear` 收尾：歸檔第一百四十五 session 收工快照與第一百五十 session 開工紀錄

### 本輪戰績
- 工單 4（T1069 研究、T1070 / T1071 / T1072 皆 worktree 隔離、一次完成、無提問）；PLAN 新開 2（073 IN_PROGRESS、074 PLANNED）；BUG 新開 2、FIXED 2（264 已發佈、265 待發版）；決策 D742～D765；發版 1（`v0.8.2-pre.7`）；GitHub PR 關閉 6、issue 留言 4；跨 session 與 CT 往返 8 則

### 編號起始（下 session）
- **T1073** / **BUG-266** / **PLAN-075** / **D766** / **U-161** / **A-41**

---

## 🛏 前 Session 收工快照 (第一百五十一 session, 2026-12-07 02:26 - 2026-12-07 04:28)

### 主軸：BUG-259 / BUG-263（接回存活 PTY 後的 agent 資訊、workorder、yolo），發 `v0.8.2-pre.6`

#### 重點（時間取自系統 / git）

1. 02:27 以 CT 6.6.0 開工；`--set-role` exit 0、契約 v2、hooks ok；todo 第一則 HANDOVER 長文收斂
2. 02:36 使用者選 BUG-259 → T1067 派工（D735）；02:48 DONE（查詢時從已存分頁補值）→ U-141：A，`main` ff 到 `fa824790`（D736 / D737）
3. U-142：B → 開 BUG-263、T1068 派工（D738）；03:15 DONE（主行程 `worker-launches.json` 綁 pid 寫回 preset / CT 模式，塔台接受方向調整）→ U-143：A，`main` ff 到 `994ae6db`（D739 / D740）
4. 03:50 `v0.8.2-pre.6` 發佈（run `47691678520`）：更版重點、三文件 `af9cfa21`、Pages 綠、link-check 1754 成功 0 錯；已通知 CT（D741）
5. 04:28 `*clear` 收尾：todo 已結條目移到 archive、低優先候選收成一則；歸檔第一百四十一 session 收工快照與第一百四十六～一百四十九開工紀錄

### 本輪戰績
- 工單 2（T1067、T1068，皆 worktree 隔離、一次完成、無提問）；BUG 新開 1（BUG-263），FIXED 2（259 / 263）；決策 D735–D741；發版 1（`v0.8.2-pre.6`）；跨 session 送 CT 1

### 編號起始（下 session）
- **T1069** / **BUG-264** / **PLAN-073** / **D742** / **U-144** / **A-41**

---

## 🌅 起手式（Quick Recovery）

> 最後更新：2026-12-08 13:29 UTC+8（第一百五十三 session 收工）

### 近期完成
- **`v0.8.2-pre.7`**（D757）：PLAN-073 指揮塔總覽直接修改 CT 設定（T1069～T1071）、BUG-264 global 路徑跟著 `CLAUDE_CONFIG_DIR`
- **`v0.8.2-pre.8`**（D766）：BUG-265（T1072）自動換新倒數遇輸出先等安靜；GitHub #33 已關
- **`v0.8.2-pre.6`**（D741）：BUG-259（T1067）/ BUG-263（T1068），接回存活 PTY 後的 agent 資訊、workorder、yolo
- **`v0.8.2-pre.5`**（D728）：外部 PR #25～#30 參考實作（塔台自動換新對話、事件提示、Codex 預設模型等）；T1066 e2e N1～N8 PASS（D732）
- **CT 6.6.0 正式版**（D734）：塔台換新對話 HANDOVER CLOSED

### 待辦（依優先序；完整內容見 frontmatter `todo`）
1. PLAN-074（題號前綴）DONE：CT 6.8.0 正式版已出、聯合驗收 PASS，#31 / #32 / #33 都已關（D775）
2. 實機驗收：BUG-265（`0.8.2-pre.8`）、PLAN-073 / BUG-264（`0.8.2-pre.7`）；FIXED 待驗 BUG-259 / 263 / 260 / 261 / 262 / 248
3. PLAN-067 週清查 2026-12-10 到期（開工提示，使用者同意才派）
4. 低優先候選（未開單）見 `todo`；PLAN-065 / 052 / 058 等待實機項；延後 PLAN-066 env 差異（D521）

### ⚠️ 鐵則
- **所有 `gh` 指令必須帶 `-R gowerlin/better-agent-terminal`**（L122）
- 版本驗證用 diff / 雜湊，不用 grep（L127）；每次發版：`gh release edit --notes-file` 更版重點 → 更新 `CHANGELOG.md` / `release-note.md` / `README.md` 並 push → Pages 綠燈、首頁版號、`link-check`，才回報已發佈（L150）
- 公開 repo（D176）：工單 / commit / BUG 不寫真名、客戶名、家目錄路徑；push 前跑 `.private/` 的檢查樣式
- 改 `_bug-tracker.md` / `_backlog.md` 不用全檔 `sed`，改完跑 parser 測試（L179）
- 網站驗證用最新 portal-layout `layout-check.mjs`（目前 v1.1.7）；網站改動 push 才會上線
- 產品改動回到 `main`（D344）：新工單從 `main` 開分支、合併回 `main`，從 `main` 發版
- 時間戳一律取系統時間（R-G001）；frontmatter 檢查與 commit 串接時以 `PASS` 判斷再 commit（L186）

### 快速連結
- Bug Tracker → [_bug-tracker.md](_bug-tracker.md)（熱區：Open 0 / Fixing 0 / Fixed 8 / Closed 120 / WONTFIX 1）｜ Backlog → [_backlog.md](_backlog.md)（IDEA 3 / PLANNED 1 / IN_PROGRESS 8 / DONE 25 / DROPPED 2）
- Decision Log → [_decision-log.md](_decision-log.md)（最大 D765；D001～D185、D186～D425 封存在 `_archive/decisions/`）｜ Learnings → [_learnings.md](_learnings.md)（最大 L187）
- PLAN-068 網頁版使用說明 → https://claude.ai/artifact/8mepgGP16ghS3m9hsu2Wst（私人）
- 網站 → https://gowerlin.github.io/better-agent-terminal/
- 歷史 sessions → [_archive/state-snapshots/INDEX.md](_archive/state-snapshots/INDEX.md)（172 entries；最新 `2026-Q4-d.md`）

### 編號起始
- **T1074** / **BUG-266** / **PLAN-075** / **D776** / **U-163** / **A-41** / **EXP-WFMINE-002**（其他 TOPIC 從 001） / **L188** / **CT-T023**

---


## 📦 基本資訊

| 欄位 | 內容 |
|------|------|
| **專案** | better-agent-terminal |
| **Fork 上游** | tony1223/better-agent-terminal（另有 `scandnavik` remote；⚠️ gh 預設解析到 upstream，見 L122） |
| **目前版號** | `main` `package.json` **0.8.2-pre.9**；`0.8.2-pre.N` 線已用完，下一版要換版號線（先問使用者，從 `main` 發，D344） |
| **最新 release** | `v0.8.2-pre.9`（2026-12-08 15:28 (UTC+8)，Pre-Release `48007332703`，D772；PLAN-074 題號前綴）；前一 tag `v0.8.2-pre.8`；最新正式版 `v0.8.0`（D425） |
| **目前主軸** | 無派工中工單；BUG-265 / PLAN-073 / BUG-264 待實機驗收；PLAN-067 週清查 12-10 |
| **工單最大編號** | **T1072** DONE；熱區全部終態 |
| **BUG 最大編號** | **BUG-265** FIXED（T1072，已合併、待發版）；熱區 Open 0 / Fixing 0 / Fixed 8 / Closed 120 / WONTFIX 1 |
| **PLAN 最大編號** | **PLAN-074** DONE（題號前綴，D775）；PLAN-073 IN_PROGRESS（待實機驗收）；IN_PROGRESS 8；PLANNED 0；IDEA 3 |
| **決策最大編號** | **D775**（CT 6.8.0 正式版、#32 關閉、PLAN-074 DONE） |
| **EXP 最大編號** | **EXP-WFMINE-001**（📊 CONCLUDED 2026-10-20）；EXP-GPUWHIS-001（CONCLUDED，已歸檔） |
| **塔台版本** | Control Tower **v6.6.0**（BAT ↔ CT 契約 v2 ＋ `inbox_features` 含 `recommended` / `dismiss` / `multi` / `menu`） |
| **unit test 基線** | `main`：**10935 passed / 610 files**（T1072 `e3611884`；T1071 後 10896）；typecheck 0 / 0 |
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

- 2026-12-08 第一百五十三 session：auto-session on，per-dispatch `--mode yolo --no-interactive`（T1070～T1072 加 `--isolation worktree`）；T1069～T1072 全部 `started:`、DONE、無提問；`worker_auto_close` 回收 4 次；執行中補充 1 次（T1070 #1，CT 確認）；`v0.8.2-pre.7` 發佈
- 2026-12-07 第一百五十一 session：auto-session on，per-dispatch `--mode yolo --no-interactive --isolation worktree`；T1067 / T1068 `started:`、DONE、無提問；`worker_auto_close` 回收 2 次；`v0.8.2-pre.6` 發佈
- 2026-11-30 第一百四十五 session：auto-session on，per-dispatch `--mode yolo --no-interactive`；T1041 `started:`、DONE、無提問；`worker_auto_close` 回收 1 次；無發版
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
