---
schema_kind: tower-state
summary_version: 1
bat_contract: 2
ct_version: "6.5.2"
inbox_features: ["recommended", "dismiss", "multi", "menu"]
updated_at: "2026-12-07T01:13:00+08:00"
session: "2026-12-06 18:00 第一百五十 session 開工（CT v6.5.2）"
next_ids:
  workorder: "T1067"
  decision: "D735"
  bug: "BUG-263"
  plan: "PLAN-073"
  user: "U-141"
  action: "A-41"
todo:
  - "CT HANDOVER 塔台換新對話（外部分支候選 #1 `--new-conversation`）：回覆 `_reply-2026-12-06-bat-tower-auto-new-conversation.md` 已寫、已通知 BMad-Guide 塔台（D697）；U-131：A 請作者開 PR（D698，A-38）→ PR 到了再開審查工單。18:17 BMad-Guide 塔台轉述：使用者已請作者「每個功能一個 PR」，#1～#6 都可能各來一個 PR（#7 不合併），使用者逐一評估要合併哪些；#1 依回覆稿 §3＋異議 2、3 審查，另守住 `contextThresholdPct` 語意（生效 auto-compact 視窗為 100%）、名稱、5～95 範圍，要改先通知 CT（D699）。A-38 使用者 20:37 確認完成（D700）。20:51 作者 PR #25～#30 已到（#25 = 候選 #1）；使用者裁示「參考作法，而不是直接合併」（D701）→ 研究 T1051（#25）、T1052（#26～#30）並行派工。✅ T1051 DONE（`d24f4744`，D702）：PR #25 方向可大量參考，但有確定錯誤（`--countdown` 被權限層擋掉）與範圍外改動（`emitKeypress` 回傳值），exit code / `13` 語意 / stdout / 通知放行時機採用提案；推薦拆 A 主機端＋helper → B 畫面 → C 實機驗收，介面和回覆稿只有相加差異，A 合併後依 T1051〈六〉通知 CT；U-132：C 暫緩、等 T1052 一起排（D703）。✅ T1052 DONE（D703）：#28 中鍵關分頁 做（S）；#27 部分做（點擊補救對齊 T1030 條件、底線設定預設不改外觀）；#26 音效通知 做（改寫，yolo 判斷改在 renderer、T0716 守門不改）；#29 不做（T0531 / T0532 已修，照收會重新引入 BUG-135）；#30 不做（前提不成立，照收會讓 source guard 失敗）。U-133：A（D704，原生選單被使用者關掉、改從文字回答）→ ✅ T1053 DONE（`ct/T1053` `bbe0fbb1`，D713；和 `ct-merge/T1062`、`ct/T1060` 皆無衝突）→ U-136 之後和 T1060 一起開合併工單；合併後通知 CT〈六〉定稿、開 B 畫面（T1057 也等它）。U-134：A、B、C、D、U-135：B、C（D705）→ 第一批並行派工（各自 worktree）：T1054（#28 中鍵關分頁）、T1055（#27 點擊補救）、T1058（關分頁焦點優先回 Agent）、研究 T1059（Codex 預設模型設計，唯讀）；等前置：T1056（#27 底線設定，等 T1055 合併）、T1057（#26 音效通知，等 T1053 合併）、#25 B 畫面 / C 驗收（等 T1053）。Settings 四件組（T1053 / T1056 / T1057 / #25 B）依序合併。✅ T1058 DONE（`ct/T1058` `379856fb`，D706；worktree 保留，無衝突）；✅ T1054 DONE（`ct/T1054` `4e4076d4`，D707）；✅ T1055 DONE（`ct/T1055` `dd9362b1`，D710）→ 合併工單 T1062（T1058 → T1054 → T1055，merge-tree 兩兩無衝突）✅ DONE（`ct-merge/T1062` `277da124`，無衝突，驗收全綠；塔台已把 `main` 的工單紀錄併入 `bee833d5`，D711）→ U-136：A → `main` ff 到 `22e91a13`（D715；worktree T1054 / T1055 / T1058 已移除，分支 `ct/T1054`、`ct/T1055`、`ct/T1058`、`ct-merge/T1062` 待使用者同意後刪）→ T1056 派工；合併工單 T1063（T1060＋T1053）✅ DONE（`ct-merge/T1063` `73a8e8e2`，無衝突、驗收全綠，D716）→ U-137：A → `main` ff 到 `80d06323`（D718；worktree T1053 / T1060 已移除，分支 `ct/T1053`、`ct/T1060`、`ct-merge/T1063` 待使用者同意後刪）；回覆稿〈追記〉寫介面定稿並通知 CT。派工：T1064（#25 B 畫面）、T1057（#26）、T1061（Codex 面板＋Settings 提示三語），與 T1056 並行（各自 worktree，Settings 四件組合併時依序處理）；✅ T1056 DONE（`ct/T1056` `b3976030`，D719；和現在的 `main` 在 `settings-store.ts` 有衝突，等 T1057 / T1061 / T1064 一起開合併工單（模式 ② 解衝突））；✅ T1064 DONE（`ct/T1064` `835e9f2b`，D721；和 `main` 無衝突、和 T1056 有衝突）；✅ T1061 DONE（`ct/T1061` `fceb9371`，D722；和 `main` 無衝突）；✅ T1057 DONE（`ct/T1057` `eb2c8623`，D723）→ 合併工單 T1065（T1061 → T1064 → T1056 → T1057，模式 ② 解 Settings / locales 插入點衝突）✅ DONE（`ct-merge/T1065` `2b52d315`，只有 `settings-store.ts` 真衝突、兩邊保留，驗收全綠；t1055 e2e 首跑偶發一次、重跑 2 / 2 通過，D724）→ U-138：A → `main` ff 到 `e730488b`（D726；worktree T1056 / T1057 / T1061 / T1064 已移除；分支 `ct/T1053`～`ct/T1064`（除 T1059 研究單）與 `ct-merge/T1062`、`T1063`、`T1065` 待使用者同意後刪）。外部 PR #25～#30 參考實作全部進 `main`；U-139：A（D727）→ 去識別化 0 筆、push `main` `549a4c0f`、`pre-release.yml -f version=0.8.2-pre.5` run `47661406467` 全綠 → ✅ `v0.8.2-pre.5` 發佈（2026-12-06 22:58，D728；W6 不需要）；更版重點、三文件已 push `17995a01`，Pages `47664254114` 綠、首頁版號 `0.8.2-pre.5`、link-check 1748 成功 0 錯；已通知 CT 版號；✅ A-39 完成、已合併分支 12 支已刪（D730）；使用者裁示略過真人驗收（D731）→ ✅ **T1066** DONE（D732）：N1～N8 全 PASS、既有 e2e 全過、BUG-241 CLOSED、N2 已轉 CT、不發 pre.6；U-140：A → `main` ff 到 `c8e09147`、worktree 與分支已清、docs 補驗證（D733）；CT D1056 已照 N2 改 6.6.0 取消提示；✅ CT 6.6.0 正式版 2026-12-07 01:07 發佈（CT D1059），README 對照表相符、HANDOVER 回覆 CLOSED（D734）；低優先觀察：`[notify-hold] held` 的 text / enter 行 `workorder=` 來源不一致（不開單）。CT 已收定稿（CT D1049，CT 行為不改、6.6.0 GA 文件跟上）；還欠 CT：① ~~發佈版號~~ CT 已核對（D729）；S7／T4 的 BAT 端改由 T1066 e2e 涵蓋、BAT 不做真人驗收（D731，已通知 CT）；② ✅ 「打字可取消」結果已傳（T1066 N2，D732）：CT 已取消 S7／T4 準備單（CT D1053／D1054），6.6.0 GA 不等 N2，GA 定稿前送到就一併改取消提示、趕不上下一版改；發 0.8.2-pre.6 照舊通知 CT；✅ T1059 DONE（D708）：Codex 預設模型決策 1～5 塔台全採推薦 A（留空 = 現況、只做全域、resume 不帶、白名單收 `:`、不做獨立 effort）→ ✅ T1060 DONE（`ct/T1060` `99f9e5c8`，D712；和 `ct-merge/T1062` 無衝突）→ U-136 之後開合併工單；T1061（W2 面板，另要改 Settings 提示三語）等 T1060 合併"
  - "✅ A-37 完成 = T1050 PASS（D694～D696）：使用者案例 S1–S5′（toast 結束 3 個終端、3 個 agent 分頁、resume 接回，U-130：A）＋日誌 S5 / S6 / S8 全 PASS → PLAN-072 DONE。候選（low，未開單）：wsl-keepalive 收到 `0x40010004`（session end）後仍排 30 s 重啟計時，行程隨即結束、無害（T1050 觀察）"
  - "✅ `v0.8.2-pre.4` 發佈（2026-12-03 18:47，D693；W6 `47085268124` 九情境 PASS）：PLAN-072 關機中斷列表、BUG-260 / 261 / 262、wsl-keepalive 關機結束碼；三文件已 push `3aefb809`，Pages `47090113523` 綠、首頁版號 `0.8.2-pre.4`、link-check 1740 成功 0 錯。待驗收：BUG-260（下次升級看 `connect-retry-end`）、BUG-261 / 262（12-10 週清查）；A-37 已 PASS（D696）"
  - "✅ T1049 DONE → U-129：A，`main` ff 到 `8c7f0961`（T1047＋T1046，D691）；worktree 已移除；18:02 使用者同意刪除已合併分支 → 本機 33 支 `ct/*`、`ct-merge/*`（T1013～T1049）以 `git branch -d` 刪除，只留未合併的 `ct/T0885`、`ct/T0886`（D307）；熱區無進行中工單。✅ T1046 DONE（`ct/T1046` `c4c2719f`，PLAN-072 #1，D689）、✅ T1047 DONE（`ct/T1047` `f92db4e7`，PLAN-072 #2，D687）。下一版發佈後加 `user_actions`：有 claude 分頁時真的關機一次，確認提示與一鍵 resume（T1046〈待實機驗收〉）"
  - "✅ T1048 DONE → U-128：A，`main` ff 到 `9daa5f57`（T1045＋T1044，BUG-260 / 261 / 262 待下一版，D688）；T1044 / T1045 worktree 已移除，分支 `ct/T1044`、`ct/T1045`、`ct-merge/T1048` 待使用者同意後刪"
  - "✅ T1043 DONE（`c850ab35`，D684）：PLAN-072 推薦 (a) `session-end` 結束紀錄＋(b′) 開機時間判斷＋(c) wsl-keepalive `0x40010004`；U-127：A → T1046（(a)＋(b′)，worktree）、T1047（(c)，worktree）並行派工（D685）。候選（未開單）：塔台重新宣告後自動再綁重建的 Worker 分頁（T1010 延伸）"
  - "✅ T1044 DONE（`ct/T1044` `faa12f8e`，D686）：BUG-260 FIXED（helper 連線被拒重試約 90 s）；✅ T1045 DONE（`ct/T1045` `46f97361`，D683）：BUG-261 / 262 FIXED。17:15 意外重開機（電源鍵觸發的有序關機）中斷後 17:20 原地重派（D682）。候選（low）：`verify-server-bundle.js` tarball 抽查清單補 `_bat-connect-retry.mjs` / `bat-hook.mjs`；BUG-260 等下次升級實機看 `connect-retry-end`"
  - "✅ T1042 DONE（`d53c1654`）：每週日誌清查第 2 次，沒有新功能回歸、4 次升級全接回 holder；PLAN-067 `last_review_at` 已更新。U-126：A、B、C、D（D681）→ PLAN-072＋研究 T1043、BUG-260 → T1044、BUG-261 / 262 → T1045（三單並行派工，T1044 / T1045 worktree 隔離）；決策日誌已收斂（D680，D426～D620 封存，熱檔約 200 KB；索引表 D529～D679 缺列，收斂前就有）；給 CT 的提醒：塔台不能用 `bat-notify` 寫 Worker 分頁、Pages 的 release notes 避開 Vue 會當成標籤的文字"
  - "✅ PLAN-071 支援 agy DONE（D603）：BAT `0.8.1-pre.7`（P1～P4）＋`0.8.1-pre.8`（BUG-242 / 244 / 245 / 246、「▶ 執行」對齊 helper 派工）；聯合驗收 T1002、重跑 T1011 兩端 PASS；CT 6.5.0 正式版 2026-11-30 05:46 發佈搭 BAT `0.8.1-pre.8`（CT D978）；README 對照表 CT 欄改 `>= v6.5.0`"
  - "BUG-239 / 240 CLOSED（T1002 PASS，D583）；BUG-241 FIXED（下次跑 e2e t0787 時確認）；BUG-242 CLOSED（D600）；BUG-243 CLOSED（NOT_A_DEFECT，D584）；BUG-244 CLOSED（D599）；BUG-245 CLOSED（D600）；BUG-246 CLOSED（D599）"
  - "✅ T1013 DONE（D608，`ct/T1013` `a256a031`）：BUG-247 FIXED，agy 分頁縮圖改讀 xterm 畫面（U-111：D）；T1014 合併進 `main` `58ba9e27`（U-113：A，D610）；交付版 `v0.8.1-pre.9` 實機 A-33 PASS → BUG-247 CLOSED（D615）。後續：helper 派工的 agy Worker 分頁縮圖 → T1017 DONE（`ct/T1017` `b2a5d5d4`，D617）→ 合併工單 T1018 DONE（PARTIAL 收尾，D618）→ U-116：A，`main` ff 到 `5bbb98c3`（D619）；下次發版更版重點寫「塔台派出的 agy Worker 分頁縮圖不再重複」。T1017 剩下限制：BAT 重開還原 / detached 視窗內的 helper agy 分頁照舊"
  - "✅ `v0.8.2-pre.1` 發佈（2026-11-30 11:07，D633；W6 `46341427480` 九情境 PASS）：T1017（塔台派出的 agy Worker 縮圖）、BUG-248（T1019）、BUG-249（T1020）、BUG-250（T1021 / T1022，claude＋agy）→ 皆 FIXED，待驗收：A-34 / A-35 實機；BUG-249 看下次發版第一次 Test gate。CT 已通知版號與〈競態〉四個條件 → CT 6.5.1 已發佈、HANDOVER CLOSED（D641）。OPEN：BUG-251（`exited-pty-release.test.ts` 本機偶發逾時）、BUG-252（`pty-spawn-fd-guard-linux.test.ts` 暫時 fd，CI 偶發，pre.1 首跑因此失敗）→ 下一批。觀察：`docker-bundle-volume`、`headless-blocked-state-e2e` 負載下逾時。CLAUDE.md「關閉分頁時的程序樹」可補一句 T1020。分支 `ct/T1017`、`ct/T1019`–`T1022`、`ct-merge/T1017`、`ct-merge/T1023` 已於 2026-12-03 18:02 刪除"
  - "BUG-253（medium，agy 分頁 resize 後跑到最上方）→ T1024 研究（D638）→ U-119：A → T1026 DONE（`ct/T1026` `99f8796e`，所有終端分頁跟到底＋捲動至底部按鈕，BUG-253 FIXED，D642）；合併工單 T1027 DONE（`ct-merge/T1027` `6bf843cc`，D643）→ U-120：A，`main` ff 到 `cb860e66`（D644）"
  - "T1028 DONE（D648）：使用者 agy 已改全螢幕 `altScreenMode: always`（備份 `settings.json.bak-20261130-123130`）；全螢幕 resize 不跳頂、BAT 的 agy 功能都正常；滾輪一格 1 行、連結點不開（BUG-255 OPEN）；U-121：A、B、C → T1029 DONE（`ct/T1029` `64bbd522`，agy 全螢幕一格 1 → 5 行＋文件，D650）、T1030 DONE（`ct/T1030` `9150371d`，BUG-255 FIXED，D651）→ 合併工單 T1031 DONE（`ct-merge/T1031` `e1c00b65`，D652）→ U-122：A，`main` ff 到 `f7d24f2f`（D653）；agy 上游候選：全螢幕無可點 Jump to bottom、一般模式 resize 整段重印、ask_question Esc = Skip"
  - "✅ `v0.8.2-pre.2` 發佈（2026-11-30 14:20，D659；W6 不需要）：BUG-253 / 254 / 255、T1029、BUG-251 / 252；CI Test gate 一次全綠 → BUG-249 / 251 / 252 CLOSED；Pages 綠、link-check 1730 成功、首頁版號 `0.8.2-pre.2`；CT 已通知。FIXED 待驗：BUG-248 / 250 / 253 / 255（聯合測試 T1035）、BUG-254（A-36）、BUG-241（e2e t0787）。觀察：`headless-blocked-state-e2e.test.ts` 高負載逾時兩次；產品候選：Windows 分頁 shell 結束後附著程序持續輸出時晚顯示已結束（D656）"
  - "BUG-254（medium，升級接回後畫面沒有塔台宣告：React 監聽晚 23 ms 註冊）→ T1025 DONE（`ct/T1025` `2eebb0bf`，renderer 就緒後 `terminal:resend-tower-roles`，BUG-254 FIXED，D640）；經 T1027 進 `main` `cb860e66`（D644）；後續：W6 spec 加「升級後畫面有塔台宣告」斷言（下一批）"
  - "✅ 聯合測試 T1035（D661）→ T1036～T1039 經合併工單 T1040 進 `main`（含 docs 補句，D675）→ `v0.8.2-pre.3`（D676）→ 小聯合驗收 T1041 BAT 端 0 FAIL（D678）、CT T0612 判定 0 FAIL → BUG-256 / 257 / 258 CLOSED（D679）。仍 FIXED：BUG-248（T1036，日常使用後結案）、BUG-241（下次跑 e2e t0787 時確認）。低優先：`ct-accept-act.mjs` 對非作用中分頁先切換或報錯；CT 6.5.2 已發布（Release `ct-v6.5.2` Latest，2026-11-30 20:11，CT D1003）；README 對照表已是 `>= v6.5.2`、兩處過時文件 T1040 已改，皆不必再動"
  - "BUG-259（low，OPEN，待查，D666 / D677）：升級接回後 helper Worker 與 CT 塔台分頁的 `agent` / `agentKind` / `agentSessionId` 變空，helper Worker 還少 `workorder` 鍵（`helper-query-channels.md`〈已知限制〉已記 T0108 replay 的 PTY 沒有 `customEnv` / workorder）；CT 建議從持久化的 `agentPreset` 還原，對 CT 影響小、不擋發版"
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
  - "版號線：`0.8.2-pre.N`（D631）；`0.8.2-pre.5` 已發佈（D728）；下一版 `0.8.2-pre.6`"
reminders:
  - id: "weekly-log-review"
    title: "每週日誌清查（PLAN-067；到期時塔台開工會提示，只提示不派工）"
    ref: "PLAN-067"
    last_at: "2026-12-03"
    due_at: "2026-12-10"
---
# Tower State — better-agent-terminal

> 🚀 **第一百五十 session 開工**（2026-12-06 18:00 (UTC+8)，CT v6.5.2；塔台 session `5a777c16-8556-4fb3-bd3b-c28f543c20bd`）：`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；BAT helper `0.8.2-pre.4`；熱區無進行中工單、無待你決定 / 待你執行；PLAN-067 上次清查 12-03（未滿 7 天）。
>
> 🚀 **第一百四十九 session 開工**（2026-12-03 19:16 (UTC+8)，CT v6.5.2；塔台 session `dfebd193-f417-466d-a34f-eb979ff46b56`）：使用者照 T1050 重開機；開工時傳來 toast 截圖（S1）。`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`。19:17 派 T1050 Worker（`started:`），U-130 問 S2–S5′。
>
> 🚀 **第一百四十八 session 開工**（2026-12-03 17:18 (UTC+8)，CT v6.5.2；塔台 session `047db73a-e0cb-49ec-93ca-7b2f98819964`）：約 17:15 意外重新開機，BAT 17:17:50 重開走孤兒清理（8 個 PTY），第一百四十七 session 與三個 Worker 一起中斷。`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；BAT helper `0.8.2-pre.3`。使用者「三張工單請檢查狀態並重派」→ 補〈塔台補充（執行中 #1）〉、重派 T1043 / T1044 / T1045（D682）。
>
> 🚀 **第一百四十七 session 開工**（2026-12-03 06:01 (UTC+8)，CT v6.5.2；塔台 session `b0f57b6f-ab54-42ca-982e-25b8623b08c5`）：`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；BAT helper `0.8.2-pre.3`；熱區無進行中工單；PLAN-067 週清查已 8 天未做。12:3x 使用者同意後替 agy 加上 chrome-live MCP（`~/.gemini/config/mcp_config.json`，agy 分頁實測 PASS）；走場 Worker 照設定用預設 agent。16:48 使用者同意開本週清查 → T1042 派工（`--agent default` 解析為 claude-cli）→ 16:56 DONE，改善計畫待 U-126 → 使用者 A、B、C、D；決策日誌收斂 D680、D681；派 T1043 / T1044 / T1045。
>
> 🚀 **第一百四十六 session 開工**（2026-12-01 14:04 (UTC+8)，CT v6.5.2；塔台 session `9e32aced-c1a5-48e4-a92a-66e033d6d5b3`）：`--set-role` exit 0、`bat-contract: 2`、`hooks: ok (injected, set 2)`；熱區無進行中工單；開工後無其他動作（開工紀錄未 commit，由第一百四十七 session 一併提交）。
>
> 🛏 **第一百四十五 session 收工**（2026-11-30 22:47 (UTC+8)，CT v6.5.1；塔台 session `4910c37b-251f-457e-9f7c-326c960bef2a`）。第一百四十二～一百四十四 session 開工紀錄與第一百四十 session 收工快照已搬到 [`_archive/state-snapshots/2026-Q4-d.md`](_archive/state-snapshots/2026-Q4-d.md)。

> 最後更新:2026-11-30 22:47 (UTC+8) — **第一百四十五 session 收工**：CT 6.5.2 × BAT `0.8.2-pre.3` 小聯合驗收 T1041（BAT 端 0 FAIL）＋ CT T0612（0 FAIL）→ BUG-256 / 257 / 258 CLOSED（D677–D679）；CT 6.5.2 正式版發布；`main` push 到 `origin/main`。
>
> **下次起手**:熱區無進行中工單、無待你決定 / 待你執行。未結 BUG：BUG-259（OPEN，low，下一批）、BUG-248 / 241（FIXED 待驗）。`_decision-log.md` 約 397 KB（預算 97%）→ 下次寫決策前先收斂。PLAN-067 週清查 2026-12-02 到期。下一版 `0.8.2-pre.4`。

---

## 🛏 本 Session 收工快照 (第一百四十五 session, 2026-11-30 18:43 - 2026-11-30 22:47)

### 主軸：CT 6.5.2 × BAT `0.8.2-pre.3` 小聯合驗收，BUG-256 / 257 / 258 結案

#### 重點（時間取自系統 / git）

1. 18:43 以 CT 6.5.1 開工（`ct_version` 6.5.1）；`--set-role` exit 0、契約 v2、hooks ok
2. 18:45 CT 通知小聯合驗收備妥（CT T0611 / D999）→ 開 T1041 並派工（`started:`，D677）；BUG-259 補 CT 新資料（helper Worker 接回後缺 `workorder` 鍵）
3. 19:38 T1041 DONE：BAT 端 0 FAIL（X-3b、C-1-4、G-2 兩次、C-1）→ 收單、回收分頁、通知 CT（D678；D678 時間先手打後更正為系統時間，R-G001）
4. 19:55 CT T0612 判定 0 FAIL → BUG-256 / 257 / 258 CLOSED，tracker 以 `parseBugTracker` 讀真實檔驗證（D679）；更正 D678：docs 補句已在 T1040 完成，不再開合併工單
5. 20:11 CT 6.5.2 正式版發布（CT D1003）；README 對照表與兩處文件已一致，不改
6. 22:47 收工：歸檔第一百四十 session 收工快照與第一百四十二～一百四十四開工紀錄；去識別化檢查後 push `main`

### 本輪戰績
- 工單 1（T1041，驗收）；BUG 結案 3（256 / 257 / 258），BUG-259 補資料；決策 D677–D679；發版 0；Worker 結構化提問 0；跨 session 收 CT 通知 3、送 1

### 編號起始（下 session）
- **T1042** / **BUG-260** / **PLAN-072** / **D680** / **U-126** / **A-37**

---

## 🛏 前 Session 收工快照 (第一百四十一 session, 2026-11-28 17:13 - 2026-11-28 21:07)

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

## 🌅 起手式（Quick Recovery）

> 最後更新：2026-11-30 22:47 UTC+8（第一百四十五 session 收工）

### 近期完成
- **小聯合驗收**（D677–D679）：T1041 BAT 端 0 FAIL、CT T0612 0 FAIL → BUG-256 / 257 / 258 CLOSED；CT 6.5.2 正式版（CT D1003）
- **`v0.8.2-pre.3`**（D676）：面板 Worker 帶塔台模式、PS 5.1 派 agy、Codex Worker 不問信任、agy plugin 結果行
- **`v0.8.2-pre.2`**（D659）：BUG-249 / 251–255、T1029
- **`v0.8.2-pre.1`**（D633）：塔台派出的 agy Worker 縮圖、BUG-248–250

### 待辦（依優先序；完整內容見 frontmatter `todo`）
1. BUG-259（low，OPEN）：升級接回後 `agentKind` / `agentSessionId` / `workorder` 遺失，下一批
2. FIXED 待驗：BUG-248（日常使用）、BUG-241（下次跑 e2e t0787）
3. `_decision-log.md` 約 397 KB（400 KB 預算 97%）→ 下次寫決策前收斂
4. PLAN-067 週清查 2026-12-02 到期；PLAN-065 / 052 / 058 等待實機項
5. 延後：PLAN-066 env 差異（D521）；已合併的 `ct/*`、`ct-merge/*` 分支待使用者同意後刪

### ⚠️ 鐵則
- **所有 `gh` 指令必須帶 `-R gowerlin/better-agent-terminal`**（L122）
- 版本驗證用 diff / 雜湊，不用 grep（L127）；每次發版：`gh release edit --notes-file` 更版重點 → 更新 `CHANGELOG.md` / `release-note.md` / `README.md` 並 push → Pages 綠燈、首頁版號、`link-check`，才回報已發佈（L150）
- 公開 repo（D176）：工單 / commit / BUG 不寫真名、客戶名、家目錄路徑；push 前跑 `.private/` 的檢查樣式
- 改 `_bug-tracker.md` / `_backlog.md` 不用全檔 `sed`，改完跑 parser 測試（L179）
- 網站驗證用最新 portal-layout `layout-check.mjs`（目前 v1.1.7）；網站改動 push 才會上線
- 產品改動回到 `main`（D344）：新工單從 `main` 開分支、合併回 `main`，從 `main` 發版
- 時間戳一律取系統時間（R-G001）；frontmatter 檢查與 commit 串接時以 `PASS` 判斷再 commit（L186）

### 快速連結
- Bug Tracker → [_bug-tracker.md](_bug-tracker.md)（熱區：Open 1 / Fixing 0 / Fixed 2 / Closed 119 / WONTFIX 1）｜ Backlog → [_backlog.md](_backlog.md)（IN_PROGRESS 7 / DONE 23）
- Decision Log → [_decision-log.md](_decision-log.md)（最大 D679；D001～D185、D186～D425 封存在 `_archive/decisions/`）｜ Learnings → [_learnings.md](_learnings.md)（最大 L187）
- PLAN-068 網頁版使用說明 → https://claude.ai/artifact/8mepgGP16ghS3m9hsu2Wst（私人）
- 網站 → https://gowerlin.github.io/better-agent-terminal/
- 歷史 sessions → [_archive/state-snapshots/INDEX.md](_archive/state-snapshots/INDEX.md)（164 entries；最新 `2026-Q4-d.md`）

### 編號起始
- **T1042** / **BUG-260** / **PLAN-072** / **D680** / **U-126** / **A-37** / **EXP-WFMINE-002**（其他 TOPIC 從 001） / **L188** / **CT-T023**

---


## 📦 基本資訊

| 欄位 | 內容 |
|------|------|
| **專案** | better-agent-terminal |
| **Fork 上游** | tony1223/better-agent-terminal（另有 `scandnavik` remote；⚠️ gh 預設解析到 upstream，見 L122） |
| **目前版號** | `main` `package.json` **0.8.2-pre.4**；下一版 **`0.8.2-pre.5`**（從 `main` 發，D344） |
| **最新 release** | `v0.8.2-pre.4`（2026-12-03 18:47 (UTC+8)，Pre-Release `47086385419`，W6 `47085268124`，D693；PLAN-072、BUG-260 / 261 / 262）；前一 tag `v0.8.2-pre.3`；最新正式版 `v0.8.0`（D425） |
| **目前主軸** | 無派工中工單；BUG-259 OPEN（low）；BUG-260 / 261 / 262 / 248 / 241 FIXED 待驗；A-37 關機實機驗收 |
| **工單最大編號** | **T1041** DONE；熱區全部終態 |
| **BUG 最大編號** | **BUG-259** OPEN；熱區 Open 1 / Fixing 0 / Fixed 2 / Closed 119 / WONTFIX 1 |
| **PLAN 最大編號** | **PLAN-071** DONE；IN_PROGRESS 7（038 / 043 / 052 / 058 / 064 / 065 / 067）；IDEA 3 |
| **決策最大編號** | **D679**（BUG-256 / 257 / 258 結案，第一百四十五 session） |
| **EXP 最大編號** | **EXP-WFMINE-001**（📊 CONCLUDED 2026-10-20）；EXP-GPUWHIS-001（CONCLUDED，已歸檔） |
| **塔台版本** | Control Tower **v6.5.1**（本 session；已發布 6.5.2，下次開工生效；BAT ↔ CT 契約 v2 ＋ `inbox_features` 含 `recommended` / `dismiss` / `multi` / `menu`） |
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
