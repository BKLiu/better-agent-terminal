# Decision Log 封存（D426～D620）
> 從 _decision-log.md 搬出，索引仍在熱檔。

### D620 2026-11-30 09:09 — BUG-250（待辦分頁回答沒關掉塔台選單、回答排隊卡住）→ T1021

- **現象**（使用者截圖）：U-116 從待辦分頁送出（09:06，提示行顯示「會先關掉選單」，也按過「重新送出」），選單沒被代按 Esc；`U-116：A` 成為 claude 排隊訊息，使用者在選單自己選 A。塔台端：`menu_open` 09:06:36 寫入 → 驗證指令 → 開選單 → 選單答完同回合收到排隊回答 → commit 09:07:48。
- **判斷**：可能是 CT〈競態〉（選單開啟前送出、塔台 working 直接寫入），也可能是 BAT 判斷錯（提示行說會關、實際沒關；重新送出那次沒 Esc）。塔台不讀原始日誌 → 開 BUG-250（medium，FIXING）→ T1021（P2、M、worktree、yolo）：先以使用者安裝版日誌查證時間線，規則變更須先問塔台；若是 CT 端，證據轉 CT 塔台。
- **並行**：T1019 / T1020 執行中；T1021 不改 `InboxHooksHint.tsx`（T1019）與 headless 測試（T1020）。`src/components/inbox/` 目錄重疊、檔案不同，接受。
- **相關**：BUG-250 / BUG-236 / BUG-237 / T0964 / T0965 / T0968 / T0971 / U-116

---

### D619 2026-11-30 09:08 — 斷點 E U-116：A → `ct/T1017` 進 `main` `5bbb98c3`

- **五步**：① `base_main_sha` `192e52b0`；② `head_sha` `b2a5d5d4` = `validated_sha` = `ct/T1017`；③ `afc0b0e9` parent1 `192e52b0`、parent2 `b2a5d5d4`；⑤ `main` 期間前進到 `180fc000`，`192e52b0..main` 只有 `_ct-workorders/**` → 整合 worktree `merge --no-ff main` = `5bbb98c3`（parent1 `afc0b0e9`、parent2 `180fc000`，產品樹 = `ct/T1017`，不重跑驗收）；`git merge --ff-only ct-merge/T1017` → ④ `main` = `5bbb98c3`。
- **清理**：整合 worktree `switch --detach`；`.bat-worktrees/…/T1017` 乾淨 → `git worktree remove`（不加 `--force`）。分支 `ct/T1017`、`ct-merge/T1017` 保留到使用者同意刪除。不 push。
- **相關**：T1017 / T1018 / D617 / D618

---

### D618 2026-11-30 09:05 — BUG-248（agy plugin 安裝後無聲消失）→ T1019；T1018 PARTIAL 收成 DONE；BUG-249（偶發 `ERR_STREAM_PUSH_AFTER_EOF`）→ T1020；斷點 E U-116

- **BUG-248**：使用者回報 `v0.8.1-pre.9` agy 塔台分頁按 plugin「安裝」後提示行無聲消失、沒有「請重開塔台」，不知道已裝好 → 開 BUG-248（low，FIXING）→ T1019（P2、worktree、yolo）：先查原因（安裝後 hooks 狀態重算讓提示整個 return null／元件 state 遺失／action 變 null），結果一定看得到並留到 ⏻ 重開，塔台分頁文字寫明要重開塔台；不自動重開、不改 `hooks:` 契約。
- **T1018**：Worker 回 PARTIAL，只有「第一次完整 `test:unit` 即綠」沒過（1 個 unhandled error `ERR_STREAM_PUSH_AFTER_EOF`，`headless-helper-capability.test.ts`，與 T1017 的 12 個檔無關；第二次完整全綠、單檔 3 / 3）。塔台接受為既有偶發 → 收尾補記改 DONE（R-G003）。merge commit `afc0b0e9`（parent1 `192e52b0` = base、parent2 `b2a5d5d4` = `ct/T1017`），對 `ct/T1017` 只差 `_ct-workorders/**`。
- **BUG-249**：同一偶發已第三次出現（T0986、T1015、T1018），CI Test gate 遇到會擋發版 → 塔台決定現在開單（取代「日誌清查時觀察」）→ T1020（P3、worktree、yolo；不得吞錯 / 拉長 timeout / retry）。
- **斷點 E**：範圍外檔案 2 個（只有型別）→ 模式 ② yolo 規則要暫停 → U-116 問使用者是否 ff。`main` 已在 `_ct-workorders/**` 前進，ff 前照五步第 5 步在 `ct-merge/T1017` 再 `--no-ff` 合併 `main` 一次。
- **相關**：BUG-248 / BUG-249 / T1017 / T1018 / T1019 / T1020 / D617

---

### D617 2026-11-30 08:56 — T1017 收單 DONE（`ct/T1017` `b2a5d5d4`）→ 合併工單 T1018（模式 ②）

- **收單核對**：狀態 DONE；`validated_sha` = `head` = `b2a5d5d4`；完整 unit 10016 passed / 563 檔、`vite build` 0、typecheck 0 / 0；隔離實例以假 `agy` 重播（不耗配額）：helper agy Worker 預覽 = 畫面 34 / 36（重播結束後 100%）、raw 對照 0 / 36；〈相關通過案例〉T1013 / T1003 / T0639 / T0698 / T0553 全過。session id `65417555` 已在 `session_ids`。
- **做法**：主行程 `terminal:created-externally` 只對 PTY preset `antigravity-cli` 多帶 `ptyAgentPreset`；renderer 存 `TerminalInstance.previewAgentPreset`（不存檔），縮圖判斷 `screenPreviewPresetOf`。store `agentPreset` 不設（Worker 查證會改 ⏻ / 還原 / 存檔 / 標題）。
- **已知限制**：BAT 重開後還原的、detached 視窗內的 helper agy 分頁照舊 `outputPreview`；遠端視窗未實機。
- **合併判準**：`behind` 1（只有 `_ct-workorders/**`）、`conflicts: []`、`dirty: []`，但 `outOfScopeFiles` = `electron/preload.ts`、`src/types/electron.d.ts`（`onCreatedExternally` info 型別多選用欄位，只有型別）→ 第 3 條不成立 → 派 T1018 模式 ②；範圍外檔案非空 → T1018 回報後 ff 前斷點 E 問使用者。
- **回收**：`--close-worker T1017 --delay-ms 10000 --worktree keep` exit 0。
- **相關**：T1017 / T1018 / D616

---

### D615 2026-11-30 08:38 — A-33：完成 → BUG-247 CLOSED

- **依據**：使用者安裝交付版 `v0.8.1-pre.9`，實機開 agy 分頁送一則訊息，縮圖跟著 spinner / 回答更新、沒有重複行（A-33）。
- **處置**：BUG-247 FIXED → CLOSED（`closed_reason` 記交付版＋A-33）；`_bug-tracker.md` 移到〈已關閉〉；`user_actions` 移除 A-33。
- **仍未處理**：helper 派工的 agy Worker 分頁沒有 `agentPreset`，縮圖照舊 `outputPreview`（後續候選，未開單）。
- **相關**：BUG-247 / T1013 / T1014 / D614

---

### D614 2026-11-30 08:27 — 使用者「push 並發 0.8.1-pre.9」→ `v0.8.1-pre.9` 發佈

- **push 前**：`.private/` 去識別化樣式 9 組＋金鑰樣式（push 範圍新增行）皆 0；`git push origin main` `c8aa0a20..9a6327d2`。
- **發版**：`pre-release.yml -f version=0.8.1-pre.9` run `46326626595` success（typecheck、tests、server-bundle ×3＋manifest、build ×3、release）；GitHub Release `v0.8.1-pre.9`（prerelease，2026-11-30T00:25:40Z，資產 4 個）；`server-bundle-v0.8.1-pre.9` 已發。`gh release edit --notes-file` 換上更版重點（新增：agy plugin 一鍵安裝；修正：BUG-247；已知事項：遠端視窗無按鈕、BAT 早於 agy 開啟時 `agy-not-found`、helper 派工的 agy Worker 縮圖照舊等）。
- **repo 文件**：`CHANGELOG.md` `[0.8.1-pre.9]`、`release-note.md` 最上方、`README.md` 版本對照表新增一鍵安裝＋縮圖一列（`>= 0.8.1-pre.9`、CT 任何版本）；`package.json` / lock `0.8.1-pre.9`。
- **NSIS 重裝驗收**：本版未改安裝程式 / holder / quit 路徑（T1015 只加頂層 extraResources 附帶 plugin），不需要（D331）。
- **網站**：Pages run `46328997392`（`a0cd3f4b`）build / deploy / link-check 皆 success，lychee 1721 / 1721 成功、0 broken；首頁版號 `0.8.1-pre.9`。
- **BUG-247**：維持 FIXED，使用者實機開 agy 分頁送一則訊息看縮圖 → CLOSED。
- **版號線**：`0.8.1-pre.N` 已用到 pre.9（上限）；下一個預覽版前先與使用者確認新版號線（_local-rules〈版號線〉）。
- **相關**：T1013 / T1015 / D610 / D613

---

### D613 2026-11-30 08:02 — T1016 收單 DONE＋斷點 E U-115：A → `ct/T1015` 進 `main` `f0becfb7`

- **T1016**：模式 ①，merge commit `79ffc042`（parent1 `295070b0` = base、parent2 `68708c7b` = `ct/T1015`）；21 檔 = T1015 的變更檔（CLAUDE.md 為 `main` 版加上 T1015 那一行，T1013 / T1015 兩句都在）；`test:unit` 561 檔 / 10007 passed、兩個 typecheck 0、vite build 0、`verify:helpers` OK、build 後補跑 `asar-runtime-deps` / `no-elkjs-in-dist` 35 passed。
- **SHA 比對第 5 步**：`main` 期間只在 `_ct-workorders/**` 前進 → 整合分支 `merge --no-ff main`（`f0becfb7`），產品樹相同、不重跑。
- **斷點 E**：U-115：A → `git merge --ff-only ct-merge/T1015`，`main` = `f0becfb7`，對 ff 前只多 T1015 的 21 個檔。
- **清理**：`git worktree remove` T1015（乾淨）、整合 worktree `switch --detach`；分支 `ct/T1013`、`ct-merge/T1013`、`ct/T1015`、`ct-merge/T1015` 保留到使用者同意刪除。未 push。
- **相關**：T1015 / T1016 / D612

---

### D612 2026-11-30 07:56 — T1015 收單 DONE（`ct/T1015` `68708c7b`）→ 合併工單 T1016

- **結果**：plugin 以頂層 `build.extraResources` 附帶到 `<resources>/plugins/bat-agy`（不進 asar、不用平台層、不進 server bundle），`verify-packaged-native.js` 新增 `agy-plugin` 逐檔 SHA-256 檢查；`electron/agy-plugin-install.ts`（`execFile` 陣列參數、`shell: false`、60 s、同時只一個、Windows 只認 `agy.exe`、日誌只記結果 / exit / 耗時 / 版本）；本機 `ipcMain.handle('agy-plugin:install')` 拒 helper 與遠端視窗、不 proxied、不進 `HELPER_CHANNEL_ROLES`；`InboxHooksHint` 只在本機 × agy 分頁 × `agy-plugin-missing` / `plugin-outdated` 顯示「安裝」/「更新」，成功提示 ⏻、不自動重開；claude 提示不變；README 標題不變、docs / CLAUDE.md 一句。
- **驗證**：`test:unit` 559 檔 / 9994 passed、兩個 typecheck 0、vite build 0、`verify:helpers` OK、`build:dir` ＋ `verify-packaged-native --platform win` ✅；隔離打包版實機（測試家目錄）：`hooks: none (agy-plugin-missing)` → 按「安裝」→ `result=ok exit=0` → `agy plugin list` 有 `bat-agy (enabled, 1.0.0)` → ⏻＋使用者走首次啟動（A-32）→ `hooks: ok (plugin, set 1)`；清理完成、未碰真實家目錄。
- **偏差（接受）**：Q-1 題目以 heredoc 寫進工單（應用 Edit），內容無反斜線、自檢 PASS；偶發 `headless-orphan-pty.test.ts` `ERR_STREAM_PUSH_AFTER_EOF`（測試全過，與本單無關，同 `headless-helper-capability` 那類，列入日誌清查觀察）。
- **已知限制**：遠端視窗沒有按鈕；BAT 在安裝 agy 前就開著 → `agy-not-found`（要重開 BAT）。
- **合併**：直接合併判準第 1 條不成立（`main` 自 base 併入 T1013 產品檔），其餘成立、`conflicts: []` → 派 T1016（模式 ①，base `295070b0`）。分頁以 `--worktree keep` 回收。
- **相關**：T1015 / D609 / D611 / T1016

---

### D611 2026-11-30 07:46 — U-114：A → T1015 實機最後一步由使用者在隔離視窗走 agy 首次啟動（A-32）

- **背景**：T1015 Q-1（BAT 通道 `q-d8b59d80-7c60…`）：產品改動已 commit（`68708c7b`，`ct/T1015`）；隔離打包版實例已驗到 `agy-plugin-missing` → 「安裝」→ exit 0 → 隔離 home `agy plugin list` 列出 `bat-agy (enabled, 1.0.0)`、日誌無 agy 輸出。剩「⏻ 後 `hooks: ok (plugin, set 1)`」，隔離 home 首次啟動要同意服務條款，Worker 不得代同意。
- **使用者決定 A**（塔台推薦）：Worker 開好實例、按好安裝與 ⏻，停在首次啟動畫面後通知塔台「已就緒」並寫明視窗；塔台轉告使用者，使用者走完首次啟動並送 1 則短訊息（`user_actions` A-32），之後 Worker 收證據並清理。已 `--answer` exit 0。
- **不採用**：B（改列後續驗收）。
- **相關**：T1015 / D609 / T0988

---

### D610 2026-11-30 07:30 — T1014 收單 DONE＋斷點 E U-113：A → `ct/T1013` 進 `main` `58ba9e27`

- **T1014**：模式 ①，merge commit `99a8b1ce`（parent1 `99819348` = base、parent2 `a256a031` = `ct/T1013`）；樹比對 = T1013 的 9 個檔、`e2e/manual/` 保持 `main` 版本；`test:unit` 559 檔 / 9975 passed、typecheck / typecheck:electron 0、vite build 0。
- **SHA 比對第 5 步**：`main` 期間只在 `_ct-workorders/**` 前進（塔台記帳、T1014 / T1015 工單 commit）→ 整合分支再 `merge --no-ff main` 兩次（`c7e803dc`、最後 `58ba9e27`），產品樹與驗收時相同、不重跑。
- **斷點 E**（auto-session `on`，非 yolo 一律暫停）：U-113：A → `git merge --ff-only ct-merge/T1013`，`main` = `58ba9e27`；`main` 對 ff 前只多 T1013 的 9 個檔。
- **清理**：`git worktree remove` T1013（乾淨）、整合 worktree `switch --detach`；分支 `ct/T1013`、`ct-merge/T1013` 保留到使用者同意刪除。未 push。
- **BUG-247**：維持 FIXED，下一版發佈後實機開 agy 分頁送一則訊息看縮圖 → CLOSED。
- **相關**：T1013 / T1014 / BUG-247 / D608

---

### D609 2026-11-30 07:27 — U-112：B → BAT agy plugin 改為一鍵安裝（使用者按了才裝），T1015

- **問題**：使用者看到 agy 塔台「沒有 BAT agy plugin 的回報」提示，問能否像 claude 由 BAT 注入。查證：claude 有 `--settings=` / `--mcp-config=`；agy 1.5.20 `--help` 只有 `--settings`，T0985 已確認它不讀 hooks / MCP（hooks 鍵在 schema 標「Not read from settings.json」），agy 只從檔案（`~/.gemini/config/`、工作區 `.agents/`、plugin）載入 → 沒有命令列注入點，必須安裝 plugin。
- **使用者決定 B**（塔台推薦）：提示列加「安裝」/「更新」按鈕，按了才由主行程以 `execFile` 執行 `agy plugin install <附帶的 plugin>`；plugin 改為隨桌面安裝檔附帶（原規則「plugin 不進安裝檔」「BAT 不替使用者安裝」改為「只在使用者按下按鈕時安裝」）。不自動安裝、不自動重開分頁；只支援本機視窗；claude `bat-hooks` plugin 規則不變；契約（`hooks:` 行等）不變。
- **不採用**：A 維持現狀（使用者要更方便）；C 開分頁時自動安裝 / 更新（BAT 未經使用者同意寫入 agy 設定）。
- **相關**：T1015 / PLAN-071 / T0988 / T0985 / T0910

---

### D608 2026-11-30 07:22 — T1013 收單 DONE（BUG-247 FIXED，`ct/T1013` `a256a031`）→ 合併工單 T1014

- **結果**：新增 `src/lib/terminal-screen-preview.ts`（`usesScreenPreview` 只認 `antigravity-cli`、讀可見畫面最後 8 個非空白列、`registerTerminalScreen` 實例表、flush 後另掛一次性 `onWriteParsed` 補讀最後一幀，不加 timer）；`TerminalThumbnail.tsx` 非 agy 照舊 `outputPreview(raw)`；`TerminalPanel.tsx` 只註冊 / 解除；`thumbnail-preview.ts` 只多匯出 `capPreviewLine`，既有 34 項測試未改。CLAUDE.md 加 agy 例外一句、docs 新節。
- **驗證**：`test:unit` 559 檔 / 9974 passed、typecheck 0、vite build 0；真 xterm 重播實錄：每次 flush 狀態列 ≤ 1 份、無併行、含回答；隔離實例：一般分頁重播重現 BUG-247，agy 分頁 0 重複、預覽 = 畫面最後 8 列。
- **接受的偏差**：repo 沒有現成 xterm 實例表（補充 #1 的舉例不成立），新增 `registerTerminalScreen`（不經 React fiber），符合補充意旨；`onWriteParsed` 是事件不是輪詢，接受。
- **已知限制**：helper 派工的 agy Worker 分頁沒有 `agentPreset` → 照舊 `outputPreview`（後續候選）。副作用：隔離重播時 agy 在使用者自己的 agy `settings.json` 留下 2 筆已刪除暫存資料夾的 `trustedWorkspaces`（無害，告知使用者）。
- **合併**：直接合併判準第 1 條不成立（`main` 自 base 在 `e2e/manual/` 前進，T1012），其餘四條成立 → 派 T1014（模式 ①，base `99819348`）。分頁以 `--worktree keep` 回收。
- **待驗證**：合併、發版後實機開 agy 分頁送一則訊息看縮圖（BUG-247 → CLOSED 依據）。
- **相關**：T1013 / BUG-247 / D607 / T1014

---

### D607 2026-11-30 07:08 — U-111：D → T1013 只有 agy 分頁的縮圖預覽改讀 xterm 畫面

- **背景**：T1013 Q-1（BAT 通道 `q-d8b59d80…`）：實錄重播 48 次 flush 中 42 次有問題（314 行中 116 行重複）；agy 每幀以 `CSI row;1 H` 回到同幾列重畫，`outputPreview` 只會接在後面、不知道列號，在 CLAUDE.md 現行規則內修不了。Worker 建議 A（記成已知限制）。
- **使用者決定 D**（塔台推薦）：只有 `agentPreset === 'antigravity-cli'` 的分頁，預覽改讀該分頁 xterm 可見畫面最後 8 個非空白列（唯讀、沿用 150 ms flush、不新增輪詢；xterm 實例不存在時照舊 `outputPreview`）。claude / codex / shell 預覽、Claude 面板 `textPreview`、T0667 上限與既有測試期望值不變。CLAUDE.md「終端縮圖預覽」節的「不讀 xterm buffer」加 agy 例外。
- **不採用**：A（使用者要修）；B（跨 flush 留原始輸出，半個終端模擬、仍修不完全、影響所有分頁）；C（所有分頁改讀畫面，claude / codex 預覽改成顯示輸入框與狀態列）。
- **執行**：T1013 寫〈塔台補充（執行中 #1）〉、擴充 `affects_files`（`TerminalThumbnail.tsx`、`TerminalPanel.tsx`、`src/lib/`、元件測試），以 `--answer` 答覆 exit 0。
- **相關**：T1013 / BUG-247 / D605 / T0667 / T0714

---

### D606 2026-11-30 07:04 — T1012 收單 DONE：`locatorFor` 的 `exact` 進 `main`；塔台補 README op 表

- **結果**：產品 commit `eb54968c`（只含 `e2e/manual/ct610-driver.ts`、`ct610-ctl.mjs`，已核對）。`exact` 為整段文字錨定正則與 Playwright `:text-is()`（元素自己的文字節點）取聯集：子選單項目帶 `⌘` 圖示 span，只用整段文字比對不會命中（工單允許等效寫法，接受）。6 個用 `locatorFor` 的 op 都轉送；不帶 `exact` 的程式路徑不變。
- **實測**：交付版 `v0.8.1-pre.8` zip（SHA-256 與 Release 相符）隔離實例：不帶 `exact` → `pwsh.exe`（重現 T1004）；帶 `exact` → Git Bash `bash.exe --login -i`；`exact` + 「終端」命中父項目本身（預期）。清理完成、未碰安裝版。
- **塔台直接處理**：Worker 後續建議 1，`e2e/manual/README.md` op 表補 `exact`（`click` / `hover` / `fill` / `check` / `wheel` / `waitFor`），純文件。
- **相關**：T1012 / D604 / T1004 / BUG-243

---

### D605 2026-11-30 06:58 — 使用者「修 agy 縮圖預覽的原地重畫」→ 開 BUG-247（low）→ FIXING（T1013，隔離）

- **問題**：T0986 實機觀察到 agy 主畫面在一般 buffer 原地重畫，縮圖預覽併行、留下已消失的 `Generating …` 行（BUG-175 一類），沒有原始輸出實錄。
- **決定**：T1013 先在隔離實例收集實錄（最多 2 則短 agy 訊息，用的是使用者配額），寫出原因後在 `src/lib/thumbnail-preview.ts` 既有規則內修：T0667 上限與 150 ms flush 不改、線性、不做終端模擬、不讀 xterm buffer、以通用規則為主不依 preset 分支。會改到既有測試期望值或需要超出限制的做法 → 停下問塔台。
- **隔離**：`isolation: worktree`（T1012 同時在主 checkout 的 `main` 上改 `e2e/manual/`，檔案不重疊）。
- **相關**：BUG-247 / BUG-175 / T0667 / T0714 / T0986 / PLAN-071

---

### D604 2026-11-30 06:56 — 使用者「修 ct610-driver.ts 的 locatorFor」→ T1012：選用 `exact` 整段文字比對

- **問題**：T1004 查明驗收驅動的 `locatorFor`（`e2e/manual/ct610-driver.ts:132-135`）用 `filter({ hasText }).first()`，巢狀選單的父項目「終端 ▸」含子選單文字，先被命中（BUG-243 的原因）。
- **決定**：加選用參數 `exact`（op 欄位 `exact: true`），只命中整段文字（去頭尾空白）等於 `hasText` 的元素；不帶時行為不變，既有驗收腳本不受影響。不改選單 DOM / 產品程式。
- **不採用**：預設改成精確比對（會改變既有腳本的命中結果）；只在呼叫端改用子選單選擇器（每次驗收都要記得，T1004 已證明容易漏）。
- **派工**：T1012，不隔離（只動 `e2e/manual/` 兩個檔、無並行工單），隔離實例實測修正前後對照。
- **相關**：T1004 / BUG-243 / D584

---

### D603 2026-11-30 05:53 — CT 6.5.0 正式版發佈（CT D978）→ README 對照表改 `v6.5.0`；PLAN-071 DONE

- **CT**：`v6.5.0` 取代 6.4.0 成為穩定版；公開站 `gowerlin/Control-Tower` main `f5723a4`（2026-11-30 05:44 +0800，Pages 成功）；Release `ct-v6.5.0`（05:46:16 +0800，Latest，11 個 zip）；marketplace `ct` / `ct-guide` 6.5.0。CT 端 BUG-007（session id 讀到繼承的 `CLAUDE_CODE_SESSION_ID`）實跑 Codex / agy 通過已結案。
- **BAT README**：版本對照表 agy 四列的 CT 欄改為 `>= v6.5.0`（「▶ 執行」對齊列原為「任何版本」，依 CT 要求改為 `>= v6.5.0` 並補 CT 6.5.0 的說法：受限 Worker 不通知 / 手動訊息、面板不設 `CT_MODE` 照 ask、Worker 分頁開塔台時「分頁標題」顯示「未設定（Worker 分頁）」、`restricted` 只當診斷）。本機 `vitepress build` 成功後 push。
- **PLAN-071 → DONE**（`_backlog.md` 移到 Completed）。後續候選列在 PLAN 文末與塔台待辦。
- **相關**：PLAN-071 / D601 / CT D976 / CT D978

---

### D602 2026-11-30 05:04 — 使用者「刪除分支」→ 本 session 的 `ct/*`、`ct-merge/*` 已刪

- 27 個本機分支（`ct/T0986`～`ct/T1010`、`ct-merge/T0986`～`ct-merge/T1010`）都已是 `main` 的祖先，以 `git branch -d` 刪除；遠端沒有這些分支。保留 `ct/T0885`（D307，worktree 保留）、`ct/T0886`。
- **相關**：D601

---

### D601 2026-11-30 05:02 — U-110：A → BAT 以 `0.8.1-pre.8` 搭配 CT 6.5.0 正式版

- **使用者 U-110：A**：不另發 BAT 版本。CT 6.5.0 發佈當天，BAT 只把 README 版本對照表 agy 相關列的 CT 版號改成 `v6.5.0`（含面板對齊列）並推網站，之後 PLAN-071 結案。BAT 正式版另行評估。
- **通知 CT 塔台**：BAT 版本與做法；請 CT 定稿與發佈完成時告知版號 / 時間。
- **相關**：D600 / PLAN-071 / D957（CT）

---

### D600 2026-11-30 01:29 — CT 端重判完成（CT T0599 / CT D975）→ BUG-242 / 245 CLOSED；BAT 搭配版本交使用者（U-110）

- **CT 結果**：R8 沒有 FAIL；CT 6.5.0 可進正式版，搭 BAT `0.8.1-pre.8`（或同日發佈、含這些修正的正式版號）；CT 不需補跑。R8-W4b / BC / RC / CT 兩端 PASS；R8-BX 與 R8-CT 派工降級未觸發，不補跑；V652 自檢 11 檔 exit 0。W4b-2 最終結果改以 R8-W4b 為準。
- **三點觀察的 CT 判定**：面板「不支援（BAT 太舊）」→ CT 6.5.0 改顯示文字；`bat_contract` 先寫 → 符合條文、無影響；E-7 → D953 已知代價。
- **BUG-242 / BUG-245 → CLOSED**。熱區未結 BUG 剩 BUG-241（FIXED，下次跑 e2e t0787 時確認）。
- **CT 給 BAT（不急）→ 後續候選**：① `bat_whoami` 的 `restricted` 若要讓 CT 拿來驅動面板，BAT 要先確認為穩定契約欄位（名稱、值、起始版本）；② Worker 的 claude `/exit` 後使用者在同分頁手打 `claude`，get-state 的 `claudeSessionId` / `agentSessionId` / `hooksStatus` 仍是上一個 Worker 的值（低優先，CT 不受影響）；③ R8-BX（有 Codex 隔離環境時補跑，CT 不要求）。
- **交使用者 U-110**：BAT 搭配 CT 6.5.0 正式版的版本與發佈方式（塔台推薦 A：直接搭已發佈的 `0.8.1-pre.8`，CT 發佈當天 BAT 只更新 README 對照表的 CT 版號，不另發版）。
- **相關**：T1011 / BUG-242 / 245 / PLAN-071 / D957（CT）/ D599

---

### D599 2026-11-30 01:18 — T1011 收單（BAT 端 0 FAIL）→ BUG-244 / 246 CLOSED；交 CT 重判

- **T1011**：DONE（Worker 01:16；commit `fabb6a1b` / `b90b26a3`）。交付版 `v0.8.1-pre.8` win.zip SHA-256 與 Release digest 相符。BAT 端：R8-W4b PASS（受限 agy Worker：`agentKind: antigravity`、`agentSessionId` = conversation id = `session_ids`、`restricted (no-tower)`、手動訊息）、R8-BC PASS（綁塔台 claude：`worker tower=…`、`--name`、`hooksStatus: ok (injected, set 2)`、`scope=mine` 帶 `workorder`、bat-notify 0、`--close-worker` 0）、R8-BX 未觸發（無 Codex 登入）、R8-RC PASS（受限 claude）、R8-CT PASS（`--set-role` exit 1 Forbidden、開工不擋；派工降級未觸發）、R8-B246 PASS（t1010 對交付版）、R8-B244 PASS（t1006 對交付版 9 / 9）。偏差：BAT 自備 fixture T0021 / T0031；R8-BC 的 Enter 與關分頁由腳本代送（非條款 / 登入）；claude 資料夾信任對話框選 Yes。Worker 分頁 `--close-worker`（exit 0）。
- **BUG-244 / BUG-246 → CLOSED**（只涉 BAT 行為，交付版實測 PASS）。**BUG-242 / 245** BAT 端 PASS，牽涉 CT 判定 → 等 CT 重判再 CLOSED。
- **交 CT**：重判請求＋三項觀察（`--set-role` Forbidden 時面板仍印「不支援（BAT 太舊）」、宣告失敗前已寫 `bat_contract: 2`、E-7 `credential-user-scope` 照舊）。
- **後續候選**：R8-BX（需有 Codex 登入的隔離 home，使用者同意才做）。
- **相關**：T1011 / BUG-242 / 244 / 245 / 246 / D598

---

### D598 2026-11-30 00:40 — 網站修正；CT 回覆重跑預期（CT D973）→ 派聯合重跑 T1011

- **網站**：第一次 Pages `46285098583` build 失敗：release-note 裡裸寫的 `<Agent>` 被 VitePress 當成未閉合的 Vue 元素（`releases.md (11:171): Element is missing end tag`）→ 改成程式碼格式、本機 `vitepress build` 成功 → commit `77c2ea00`、同步 `gh release edit` → Pages `46285240190` build / link-check / deploy 全 success。教訓：更版重點裡的角括號占位一律放進反引號。
- **CT 回覆**（CT D973）：CT 6.5.0 的 `〔BAT-PRE8〕` 標記換成 `0.8.1-pre.8`；重跑不更新 checklist / fixture，CT 維持 6.5.0-pre.2。CT 端預期：W4b-2 → 受限 Worker、`session_ids` = conversation id = `agentSessionId`、不呼叫 bat-notify、印手動訊息；綁塔台 claude / codex → ask 模式 bat-notify 不帶 `--submit` exit 0、`session_ids` = claudeSessionId / `CODEX_THREAD_ID`、塔台收單確認 → `scope=mine` 快照 → `--close-worker` 0（codex 沒登入記未觸發）；受限 Worker 不呼叫 bat-notify / `--ask`；「▶ 執行」分頁跑 `/control-tower` 不擋開工、`--set-role` exit 1 Forbidden、提示行、不重試、派工降級不自動重派。
- **派 T1011**（非 worktree，驗收單）：R8-W4b / R8-BC / R8-BX / R8-RC / R8-CT / R8-B246（R8-B244 選做），交付版 `v0.8.1-pre.8` 隔離實例，結果 `ACC650/results-650/R8-*.md`，BAT 端判定後交 CT 重判。
- **相關**：T1011 / D589 / D597 / BUG-242 / 245 / 246

---

### D597 2026-11-30 00:37 — `v0.8.1-pre.8` 發佈

- **W6**：desktop-build A `46280706550`（`v0.8.1-pre.7`）、B `46280717609`（`main`）皆 success → `windows-upgrade-acceptance.yml` `46282306501`：prepare＋情境 1–9 全 success（holder key 未變；涵蓋 T1006 的啟動 / Recovery create hold 與 holder 接回，取代本機打包版 t0861）。
- **發版**：`pre-release.yml -f version=0.8.1-pre.8` run `46282852219` success（typecheck、tests、server-bundle ×3、build ×3、release）；GitHub Release `v0.8.1-pre.8`（prerelease，2026-11-29T16:36:13Z）資產 4 個；`server-bundle-v0.8.1-pre.8` 已發。`gh release edit --notes-file` 換上更版重點（更新：「▶ 執行」與 helper 派工一致；修正：BUG-245 / 246 / 242 / 244；已知事項：CT 6.5.0 同日正式版、遠端需 bat-server 更新、agy 既有事項）。
- **repo 文件**：`CHANGELOG.md` `[0.8.1-pre.8]`、`release-note.md` 最上方、`README.md` 版本對照表新增「▶ 執行」與 helper 派工一致＋Worker 不拿塔台權杖一列（`>= 0.8.1-pre.8`、CT 任何版本）；`package.json` / lock `0.8.1-pre.8`。
- **BUG-242 / 244 / 245 / 246**：維持 FIXED，隨交付版等驗收（BUG-242 / 245 / 246 由聯合重跑；BUG-244 可由 e2e t1006 對交付版或使用者實機）。
- **NSIS 重裝驗收**：holder / 安裝程式 / quit 路徑自 pre.7 沒變，不需提醒本機手動重裝驗收（D331）。
- **下一步**：通知 CT 塔台版號 → BAT 開 pre.8 聯合重跑單（W4b-2、綁塔台 claude / codex Worker、受限 Worker、「▶ 執行」分頁跑 `/control-tower`，證據清單 D589）→ CT 重判 → CT 6.5.0 正式版與 BAT 對應版本同日發佈。
- **相關**：PLAN-071 / D595 / D596

---

### D596 2026-11-29 23:51 — U-109：A → 去識別化 0 → push `main` → desktop-build ×2 → W6

- **使用者 U-109：A**（跑 W6 再發）。
- **去識別化掃描**（`origin/main..main` 51 個 commit，新增行 4,992＋訊息 221 行）：客戶、家目錄路徑、測試者、姓名、金鑰全部 0。
- **push** `main` → `origin/main` = `46268633`。
- **desktop-build**：A `46280706550`（ref `v0.8.1-pre.7`）、B `46280717609`（ref `main`）；兩者 success 後跑 `windows-upgrade-acceptance.yml`（`build_run_a` / `build_run_b`，情境 all），全 PASS 才發 `pre-release.yml -f version=0.8.1-pre.8`。
- **相關**：D595 / PLAN-071

---

### D595 2026-11-29 23:49 — T1010 收單、合併（模式 ①）→ BUG-246 FIXED；pre.8 修正全部進 `main`，發版方式交使用者（U-109）

- **T1010**：DONE（Worker 23:48；`ct/T1010` `0140248d`，base `6298f17d`）。實測修正前：① exit 後 ⏻、② 重開且 Terminal Server 已不在、④a 重新宣告後 ⏻、④ Reload →「重新開始」都變 **tower**；③ server recovery 本來就保留 worker。修法：renderer `panelWorkerCreateFields` 對有 T0537 歸屬的 helper Worker 帶 `helperWorker`，主行程與面板 Worker 同一個判定 `decideRebuiltPanelWorkerRole`（再綁 / `restricted`，絕不 tower），並把判定移到 Recovery hold 放行後（D594 的時序觀察）。修正後 ①④a 再綁、②④ `restricted (tower-gone)`，受限 Worker 仍可被塔台 `--close-worker`。unit 557 檔 / 9961 tests、build、兩個 typecheck 0；e2e t1010 PASS＋t1006 / t0578 / t0580 / t0704 / t0576 / t0537 / t0539 共 17 passed。Terminal Server / holder 未改。
- **合併**：`--worktree-status` behind 2（`main` 只多 `_ct-workorders/`）、dirty 0、conflicts 0、範圍外 0 → 模式 ①：整合 worktree `ct-merge/T1010`（自 `main`）`--no-ff` `b73a8463` → `main` `--ff-only`；`switch --detach`；`--close-worker T1010 --worktree remove`（exit 0）。**BUG-246 → FIXED**（已進 `main`）。
- **pre.8 內容**（`v0.8.1-pre.7..main`，57 檔 +3040 / −136，未 push 50 個 commit）：BUG-242（T1003）、BUG-244（T1006）、BUG-245＋「▶ 執行」對齊 helper 派工（T1007）、BUG-246（T1010）、agy 多選文件。`electron/terminal-server/`、`scripts/pty-holder.cjs`、`build/`、`pty-holder.ts`、`installer-quit-request.ts`、`upgrade-interruption.ts` 自 pre.7 **都沒變** → holder key 不變，W6 非必要；但 T1006 動了啟動 / Recovery 的 create hold，T1006 建議以打包版跑 t0861（holder 接回）。
- **交使用者 U-109**：發版方式（塔台推薦：去識別化掃描 → push → desktop-build ×2 → W6（GitHub runner 以真的安裝程式驗 holder 接回，取代本機 t0861）→ 全 PASS 才發 pre.8 → 更版重點與三份文件）。
- **相關**：T1010 / BUG-246 / D594 / PLAN-071

---

### D594 2026-11-29 23:25 — T1009 收單、U-108：A → `ct-merge/T1007` ff 進 `main`；派 T1010（含 T1009 的時序觀察）

- **T1009**：DONE（Worker 23:23）。`ct-merge/T1007` merge commit `625d6b20`（parent1 `5b695717` = base、parent2 `318be854` = `ct/T1007`），ort 自動合併 CLAUDE.md / `main.ts` / `pty-manager.ts` 無衝突；樹比對 = T1007 的 39 檔、兩邊同動的三檔逐行核對兩側都完整保留；T1006 × T1007 交會（recovery 重建帶 `helperRole`、fresh-start 不重建改由 `pty:create` 重新判定）沒有遺漏；unit 556 檔 / 9956 tests 全綠、兩個 typecheck 0、build、e2e t1006 9 / 9、收尾 0 殘留。
- **收單 SHA 比對**通過 → 第 5 步整合分支 `merge --no-ff main`（`886eb159`，只同步 `_ct-workorders/`）。
- **使用者 U-108：A** → `main` `--ff-only` 到 `886eb159`；整合 worktree `switch --detach`；`git worktree remove` T1007（exit 0）；`--close-worker T1009`（exit 0）。**BUG-245 已進 `main`**。
- **T1009 的觀察**：`pty:create` 在 hold 放行前就判 panel Worker 角色，reload →「重新開始」時可能綁到之後不再宣告的塔台（不會升 tower，只是 Q-3 判早了）→ 併入 T1010（同一段程式），改到 hold 放行後判定。
- **派 T1010**（worktree，base = `main` `886eb159` 之後的收單 commit）。
- **相關**：T1007 / T1009 / T1010 / BUG-245 / BUG-246 / D592 / D593

---

### D593 2026-11-29 23:19 — U-107：A → BUG-246 修正 T1010 併入 pre.8（T1009 合併後派工）

- **使用者 U-107：A**（併入 pre.8）。
- **T1010**（worktree，M）：先實測重現 helper Worker 的三種重建路徑（⏻ 時 PTY 已結束、BAT 重開且 Terminal Server 已不在、server recovery），再沿用 T1007 的 `decideRebuiltPanelWorkerRole` 規則（再綁原塔台 / `restricted`，絕不升 tower）。依賴 T1007 的程式 → T1009 合併進 `main` 後才派。
- **BUG-246 → FIXING**。已通知 CT 塔台 T1007 的實測資料（受限 / 綁塔台 env 名稱、helper 輸出）。
- **pre.8 剩**：T1009（合併 T1007）→ T1010 → 合併 → 發版前檢查（打包版 e2e t0861）→ 使用者同意發版。
- **相關**：T1009 / T1010 / BUG-246 / D592

---

### D592 2026-11-29 23:17 — T1007 收單 → 合併工單 T1009；BUG-245 FIXED；開 BUG-246（U-107）

- **T1007**：DONE（Worker 23:14；`ct/T1007` `2c019c10` / `318be854`，base `2d750231`，39 檔 +1364 / −111）。A：「▶ 執行」/「補結」改走新 proxied channel `terminal:panel-dispatch`（不在 helper 表、拒 `ctx.helper`），主機以 `createAgentPromptCommandBuilder` 組命令（多選用 `agentArgs`，helper 派工不帶 = 不變），claude / codex / agy 命令與 helper 派工相同，PTY 記 `agentPreset` / `workorder`，標題 `<Agent> · Worker · T####`；舊 bat-server → T1003 的舊路徑。B：`electron/panel-worker-role.ts` 決定角色（唯一塔台 → 綁；0 / 多個 → `restricted`；重建依 D590 Q-3：A，絕不升 tower），`restricted` 只允許 7 個 channel、範圍只有自己，whoami `role: worker`＋`restricted: true`，存檔往返；受限分頁連繼承的 `BAT_TOWER_TERMINAL_ID` 也刪。unit 555 檔 / 9945 tests 全綠（HEAD 第一次完整執行）、build、兩個 typecheck 0；隔離實例 claude / codex / agy × 綁塔台 / 受限 / 兩個塔台、真 agy 一次（D953 隔離、無登入提示、keyring 未變）。Terminal Server / holder 未改 → 不需 W6。Worker 分頁 `--close-worker --worktree keep`（exit 0）。
- **BUG-245 → FIXED**（待合併與 pre.8 驗收）。
- **合併**：`main` 自 base 併入 T1006（同動 `main.ts` / `pty-manager.ts` / CLAUDE.md）→ 合併工單 T1009（模式 ①，conflicts 0；`outOfScopeFiles` 3 個屬 `src/**/__tests__/`，判在範圍內），合併後完整驗證＋e2e t1006，重點核對 T1006 / T1007 在 `pty-manager.ts` 的交會。
- **給 CT 的資料**（T1007 回報區）：受限 Worker env = `BAT_HELPER_DIR` / `BAT_REMOTE_PORT` / `BAT_REMOTE_TOKEN` / `BAT_SESSION` / `BAT_TERMINAL_ID` / `BAT_USER_DATA` / `BAT_WORKSPACE_ID`（無 `BAT_TOWER_TERMINAL_ID`、無 `CT_*`）；綁塔台多 `BAT_TOWER_TERMINAL_ID`；`--set-role` / 派工 / `--close-worker` 在面板 Worker 分頁 exit 1 `Forbidden: role-not-allowed`；受限 bat-notify exit 1 `No target terminal ID`；綁塔台 bat-notify exit 0。→ 轉 CT 塔台。
- **開 BUG-246**（medium，OPEN）：helper 派工的 Worker 分頁在 PTY 已不在而重建時拿 tower 權杖（BUG-245 同類，程式推論）。使用者已表示這類是越權 → U-107 問是否併入 pre.8（塔台推薦併入：沿用 T1007 的機制，改動小）。
- **相關**：T1007 / T1009 / BUG-245 / BUG-246 / D588 / D589 / D590

---

### D591 2026-11-29 22:49 — T1008 收單、U-106：A → `ct-merge/T1006` ff 進 `main`（BUG-244 進 `main`）

- **T1008**：DONE（Worker 22:47）。`ct-merge/T1006` merge commit `3e83bfca`（parent1 `d1b16ad5` = base、parent2 `bfa40ad2` = `ct/T1006`），ort 無衝突（CLAUDE.md auto-merge，T1003 / T1006 兩邊補句都在）；樹比對 = T1006 變更 10 檔、範圍外 0；unit 553 檔 / 9894 tests 全綠、兩個 typecheck 0、build exit 0、e2e t1006 9 / 9、收尾 0 殘留。
- **收單 SHA 比對**：整合 worktree HEAD = `ct-merge/T1006` = `3e83bfca`、parent2 = `ct/T1006`、整合 worktree 與主 checkout 皆乾淨、`main` 自 base 只多 `_ct-workorders/**` ✅ → 第 5 步：整合分支 `merge --no-ff main`（`8e43cba0`，只同步 `_ct-workorders/`）。
- **使用者 U-106：A** → 主 checkout `merge --ff-only ct-merge/T1006` → `main` = `8e43cba0`；整合 worktree `switch --detach`；`git worktree remove` T1006（exit 0，無 `--force`）；`--close-worker T1008`（exit 0）。
- **BUG-244**：FIXED，已進 `main`（待 pre.8 發佈；發版前以打包版跑 e2e t0861）。
- **pre.8 剩**：T1007（BUG-245＋「▶ 執行」對齊 helper 派工）。
- **相關**：T1006 / T1008 / BUG-244 / D590

---

### D590 2026-11-29 22:41 — T1006 收單 → 合併工單 T1008；T1007 Q-1～Q-3 塔台代答 A

- **T1006**：DONE（Worker 22:39；`ct/T1006` `bfa40ad2`，base `9345705e`）。修法照 T1005 建議 1～3：`PtyManager.releaseServerForFreshStart()`（共用 `cutOffServer`）讓 fresh-start 的 shutdown 不被當成當機；`pendingRecovery.serverPid` 只等那個 pid；reload 從 `did-start-loading` 起 hold create（實測 create 在 re-probe 後約 110 ms 才到）。只動 `main.ts`＋`pty-manager.ts`，`electron/terminal-server/` / holder 未動 → 不需 W6。unit 551 檔 / 9883 tests 全綠、build、兩個 typecheck 0；e2e `t1006-reload-fresh-start` 修正前 6 failed / 3 passed、修正後 9 / 9；既有 e2e t0578 / t0580 / t0704 / t0738 / t0766 6 passed、t0861 skipped（需打包版）。`app.close()` 逾時一併消失。Worker 分頁 `--close-worker --worktree keep`（exit 0）。
- **合併**：`main` 自 base 併入 T1003（產品前進）→ 判準 1 不成立 → 合併工單 T1008（模式 ① mechanical，`--worktree-status` conflicts 0、範圍外 0；共同檔只有 CLAUDE.md 不同節），合併後跑完整驗證＋e2e t1006。
- **發版前**：T1006 建議以打包版跑 `e2e/t0861-holder-reattach.spec.ts` → 列入 pre.8 發版前檢查（desktop-build 產物或交付版驗收時跑）。
- **T1007 提問**（使用者轉達「T1007 提問」）：Q-1 受限 Worker 允許的 channel → A（`report-hook`＋只對自己的唯讀查詢：whoami / list mine 只列自己 / get-state / read-output / wait / worktree:terminal-status；問答與其他全拒）；Q-2 whoami `role` → A（`worker`＋相加欄位 `restricted: true`，值集合不變）；Q-3 PTY 已不在而重建時 → A（存的綁定塔台仍有效才再綁，否則受限，絕不升 tower）。塔台判斷：都在 U-104：B 的範圍內、不越權、只做相加，照 Worker 建議代答（斷點 C）。
- **相關**：T1005 / T1006 / T1007 / T1008 / BUG-244 / BUG-245 / D586 / D588

---

### D589 2026-11-29 22:38 — CT 回覆 T1007 的 3 點（CT D972）→ T1007 執行中補充 #1；pre.8 重跑證據清單

- **CT**：① 綁塔台後收到不是自己派的 `T#### 完成` 照一般收單，不用來源標記；要 BAT 配合：綁定分頁出現在該塔台 `scope=mine` 並帶 `workorder`、`--close-worker` 照常。② 受限 Worker 可以，CT 不改；CT 只看 `BAT_TOWER_TERMINAL_ID` 判斷角色 → 塔台選「不設」（CT 當使用者分頁，ct-exec 直接給手動訊息），實際變數名稱由 T1007 回報後轉 CT 補 6.5.0 角色表。③ `--set-role` 非 0 不擋開工，stderr 有 `Forbidden` 時印提示。面板派工不設 `CT_MODE` → CT 當 `ask`，幾乎不會送 `--ask`。
- **處置**：T1007 加〈塔台補充（執行中 #1）〉（1～5）。
- **pre.8 重跑 CT 端要的檔**：W4b-2 四個檔；綁塔台的 claude / codex Worker（工單檔、bat-notify 指令 / 輸出 / exit code、收尾前 get-state、權杖角色行、塔台收單確認與 `--close-worker` exit code）；受限 Worker（工單檔、bat-notify / `--ask` 是否呼叫與 exit code、手動訊息全文、env 名稱清單）；「▶ 執行」分頁跑 `/control-tower`（狀態面板分頁標題與 BAT 契約欄、Forbidden 提示行、`--set-role` exit code / stderr）。
- **相關**：T1007 / BUG-245 / D588

---

### D588 2026-11-29 22:36 — U-104：B、U-105：B → BUG-245＋T1007 併入 pre.8

- **使用者**：U-104 第一次回答「Worker 自己宣告自己是塔台是越權吧」、U-105 問「面板是指非 CLI 的 Agent SDK 面板嗎」→ 塔台說明（是右側欄「塔台 › 指揮塔」工單的「▶ 執行」，開一般終端分頁跑 CLI）並重新列選項 → **U-104：B（pre.8 一次修完）**、**U-105：B（現在開工單併入 pre.8）**。
- **開 BUG-245**（medium）：「▶ 執行」開的 Worker 拿 tower 權杖（`buildLocalHelperEnv` 只在有 `BAT_TOWER_TERMINAL_ID` 時發 worker）。
- **T1007**（worktree，L）：A「▶ 執行」改經新的 renderer IPC 由主行程以 `createAgentPromptCommandBuilder` 組命令（claude / codex / agy 與 helper 派工一致，Worker 標題，舊 bat-server fallback）；B 有唯一已宣告塔台 → 綁塔台的 worker 權杖，沒有 / 多個 → 新的受限 Worker 權杖（只留 `report-hook` 與對自己的唯讀查詢，其餘拒絕），角色只由主行程決定、⏻ / 重開維持、headless 同規則、一般分頁仍 tower。兩部分同一條路徑，合成一張避免衝突。
- **CT 對齊**（通知 CT 塔台）：① 綁塔台後，塔台會收到不是它派的 Worker 收尾通知；② 受限 Worker 的 `bat-notify` / `--ask` / `--set-role` 被拒時 CT 的處理；③ 在「▶ 執行」開的分頁裡開 `/control-tower` 會被拒（一般分頁不受影響）。
- **pre.8 範圍**：BUG-242（已進 `main`）、BUG-244（T1006）、BUG-245＋U-105（T1007）。T1007 動到權限模型，pre.8 重跑除 W4b-2 外再加「▶ 執行」的權杖與 claude / codex 情境（與 CT 確認）。
- **相關**：T1003 / T1007 / BUG-245 / D587

---

### D587 2026-11-29 22:26 — T1003 收單、合併（模式 ①）→ BUG-242 FIXED；權杖角色與 claude / codex 面板派工交使用者（U-104 / U-105）

- **T1003**：DONE（Worker 22:22；`ct/T1003` `82ecef53`＋docs `a4bcd32d`）。原因：面板派工走 `terminal:create-with-command`，主行程刻意不從這個 payload 記 `agentPreset`（BUG-155 / T0639），agy 判定全看 preset。修法：renderer 四個呼叫點經 `controlTowerDispatchAgent(runtime)` 帶 `agentPreset: 'antigravity-cli'`，主行程只經 `panelDispatchAgentPreset` 收（helper payload 一律不收、只收 agy）。隔離實例：面板 agy 分頁 `agentKind: antigravity`、`agentSessionId` = conversation id、`hooksStatus: ok (plugin, set 1)`、真 agy `blockedDetection=osc`；claude / codex 面板派工不變。unit 552 檔 / 9883 tests 全綠、build、兩個 typecheck 0。Terminal Server / holder 未改 → 不需 W6。docs 多選交接說法依 T7 改寫（補充 #1 第 2 點）。
- **合併**：`--worktree-status` behind 13（`main` 只多 `_ct-workorders/`）、dirty 0、conflicts 0；`outOfScopeFiles` 列出 `src/utils/__tests__/control-tower-dispatch-agent-bug242.test.ts`，但它符合 `affects_files` 的 `src/**/__tests__/`（status 的比對不認 `**`），塔台判在範圍內 → 模式 ①：整合 worktree `ct-merge/T1003`（自 `main` `2e0f0667`）`--no-ff` 合併 `d763dabf` → `main` `--ff-only`；整合 worktree `switch --detach`；`--close-worker T1003 --worktree remove`（exit 0）。
- **BUG-242 → FIXED**（待 pre.8 重跑 W4b-2）。
- **查證結果**：① claude / codex 面板派工同樣沒有 `agentKind` / hooks / MCP / session 名稱，原因不同（面板命令沒有 BAT 注入的參數，補 preset 反而對系統 claude 違反 BUG-059），要比照 helper 派工需由主行程組命令，另一張工單。② 權杖角色：所有 renderer 建立的分頁都發 tower 權杖（`buildLocalHelperEnv`，有 `BAT_TOWER_TERMINAL_ID` 才是 worker），面板派工 Worker 能派工 / `--set-role`；選項 A 維持（已寫進 docs〈已知限制〉）/ B1 有塔台時綁塔台（不改權杖規則，需先和 CT 對齊）/ B2 未綁定 worker / C 受限 tower（後兩者改權限模型）。③ 標題 `New Terminal`：面板派工不送 `terminal:created-externally`。
- **交使用者**：U-104 權杖角色、U-105 claude / codex 面板派工比照 helper 派工＋標題（塔台推薦：pre.8 不擋，A＋另開後續）。
- **T1006** 的 base 是 `9345705e`，`main` 已多產品檔 → 收單時判準 1 不成立，走合併工單或模式 ②。
- **相關**：T1003 / BUG-242 / T1006 / D583 / D585

---

### D586 2026-11-29 22:16 — T1005 收單：BUG-244 重現 6 / 6 → medium、修正 T1006 併入 pre.8

- **T1005**：DONE（Worker 22:14；commit `99301f76`）。reload →「重新開始」6 / 6 重現，對照組 3 / 3 乾淨。實際原因和 T1004 推測不同：舊 server 有結束，但 `PtyManager` 把 `server:shutdown` 後的 IPC `exit` 當成當機而 re-fork server A 並重建 PTY；fresh-start 依 pid 檔等到 5 s 逾時後刪掉 A 的檔、再 fork server B。分頁寫入送到 B、shell 在 A → 分頁沒反應（要 ⏻），A 殘留到 BAT 結束後 30 分鐘。BAT 重開後的 Recovery、reload 後選「保留」不受影響。Worker 分頁已 `--close-worker`（exit 0）。
- **BUG-244 → medium、FIXING**。
- **塔台判斷**（記憶「批次修正後一次發版」、斷點 C 塔台代決）：既有缺陷（不是 pre.7 帶進來的），但使用者看得到（View → Reload 後選「重新開始」分頁就壞掉），修法只動 `main.ts`＋`pty-manager.ts`、holder key 不變、不需 W6 → 開 T1006（worktree）併入 `0.8.1-pre.8`，T1005 的重現腳本整理成正式 e2e。與 T1003 可能同動 `pty-manager.ts`，各改自己的段落、合併時序列化。
- **pre.8 仍等**：T1003（BUG-242＋權杖角色查證）、T1006、使用者對權杖角色的決定、發版同意。
- **相關**：T1005 / T1006 / BUG-244 / T1003 / D584 / D585

---

### D584 2026-11-29 22:02 — T1004 收單 → BUG-243 結案（NOT_A_DEFECT）；開 BUG-244 → 查證 T1005

- **T1004**：DONE（Worker 22:00；commit `6ad447da` / `485e1251`，沒有產品 commit，`ct/T1004` 與 base 相同 → `--close-worker --worktree remove`，exit 0）。全域 shell = pwsh / Git Bash × 子選單 4 個 shell＋父項目共 10 個組合都正確；T1002 的觀察是驗收驅動 `e2e/manual/ct610-driver.ts:132-135` `locatorFor` 的 `hasText('Git Bash').first()` 命中父項目「終端 ▸」（DOM 包含子選單）→ 開全域 shell。
- **BUG-243 → CLOSED（NOT_A_DEFECT）**。驅動 locator 改進列入後續候選（pre.8 只重跑 W4b-2，用不到子選單）。
- **開 BUG-244**（low，OPEN 待查）：T1004 重現時，同一主行程 reload renderer → Recovery「重新開始」後第一輪 Terminal Server 與 8 個 shell 沒結束，`app.close()` 後仍在。→ 研究單 T1005（不改程式、非 worktree，與 T1003 並行）重現並查因。塔台判斷：發 pre.8 前先查清楚；若要修且動到 Terminal Server，holder key 會變 → 需 W6，修不修、併不併 pre.8 等 T1005 結果再定。
- **相關**：T1004 / T1005 / BUG-243 / BUG-244 / D583

---

### D583 2026-11-29 21:40 — T1002 收單（BAT 端 1 FAIL）→ BUG-239 / 240 CLOSED；開 BUG-242 / 243 → T1003 / T1004；交 CT 判定

- **T1002**：DONE（Worker 21:37:19；commit `f24270c2` / `e3cc6a11` / `95a03f8a`）。BAT 端判定：R-1、W2-1 / W4a / W5 / W8a、W3-1、W6-1/2、W8b-1、B-239-1、B-240-1、W4b-1、T1-1/3、T5-1、T2-1/2、T3-1、T6-1、T4-1、T1b-1 PASS；**W4b-2 FAIL（BAT 行為）**：面板「▶ 執行」開的 agy 分頁 `agentKind` / `agentSessionId` null、plugin 回報 `ignored`；W9-2 未觸發；T7-1 記錄；W7 `check-w7` 第 3 點與 E-7 兩列差異交 CT。結果檔在驗收目錄 `results-650/`（repo 外），CT 端判定欄留空。S3 面板點擊由 Playwright 自動化，未請使用者協助。Worker 分頁已 `--close-worker`（exit 0）。
- **BUG-239 / BUG-240 → CLOSED**：修正在交付版 `v0.8.1-pre.7`、聯合驗收 B-239-1 / B-240-1 PASS（BUG-239 另有 W6 `46250457587`）。BUG-241 維持 FIXED（下次跑 e2e t0787 時確認）。
- **開 BUG-242**（medium，W4b-2 根因）→ T1003（worktree）：面板派工的 agy 分頁帶 agy 判定；一併查 claude 面板派工、分頁權杖 `role=tower`、標題（只回報）。
- **開 BUG-243**（low，「+ → 終端 ▸ → Git Bash」在全域 shell = pwsh 開出 pwsh，只觀察一次）→ T1004（worktree）：先重現，沒重現就結案。
- **塔台判斷**（記憶「批次修正後一次發版」、斷點 C 塔台代決）：兩張在 PLAN-071 / 聯合驗收範圍內，直接派工、並行（`affects_files` 只有 `workspace-store.ts` / `pty-manager.ts` / CLAUDE.md 可能重疊，各改自己的段落）。修完一起發 `0.8.1-pre.8`（發版需使用者同意），聯合驗收只重跑 W4b-2（BAT 端）；CT 端判定與 CT 修正同時進行，結果到了再併批。
- **觀察（不開單）**：BAT 從 Git Bash 啟動時，Git Bash 分頁依繼承的 `ORIGINAL_PATH` 重建 PATH（Git `/etc/profile` 行為；從檔案總管啟動不受影響）→ 列入後續候選。
- **通知 CT 塔台**：結果檔路徑、BAT 端判定摘要、W4b-2 FAIL 與修正計畫、請 CT 做 CT 端判定。
- **相關**：T1002 / T1003 / T1004 / BUG-239 / BUG-240 / BUG-242 / BUG-243 / D581 / D582

---

### D582 2026-11-29 19:08 — A-31 完成 → 派 T1002

- **使用者**：`A-31：完成`。
- **證據**：`ACC650/agy-home/.gemini/antigravity-cli/cache/onboarding.json` 19:08:41、`settings.json` 19:08:44 建立。當時仍有 1 個 agy 程序（推測使用者那次還沒 `/quit`，`e5-onboard-runs.txt` 尚未寫入），不影響驗收（plugin 下次啟動才載入）。
- **處置**：A-31 移除；派 T1002。
- **相關**：T1002 / D581

---

### D581 2026-11-29 19:04 — CT T0594 收單 → 開聯合驗收 T1002；A-31（使用者走 agy 首次畫面）

- **CT 塔台**（CT D961）：checklist `ACC650/checklist-650.md`（SHA-256 `cc7d0c95…`，塔台已核對相符）、換版工具 `ct-swap-650.py`（`961c845d…`）、manifest（`46d91d7a…`）；CT 6.5.0-pre.2 已裝進 `ct620-accept/claude-config/` 與 `ACC650/agy-home/`。分組 S1 Claude 塔台 yolo × agy Worker、S2 on 模式、S3 B-239 → W4b＋B-240、S4 agy 塔台、S5 舊 BAT（選做）；W8c 不驗。
- **處置**：開 T1002（verification，交付版 zip 隔離實例，BAT 主導、BAT 端判定）；先請使用者做 E-5：塔台寫 `ACC650/onboard-agy-e5.ps1`（E-3 環境、移除 `BAT_*` / `CT_*`、在 `onboard-ws` 開 agy；不送訊息、出現登入提示就關掉）→ A-31。使用者完成後再派 T1002。S3 面板點擊若無法等價觸發，Worker 會問塔台，由塔台請使用者點。
- **相關**：PLAN-071 / T1002 / D580

---

### D580 2026-11-29 18:34 — `v0.8.1-pre.7` 發佈

- **W6**：desktop-build A `46248856629`（`v0.8.1-pre.6`）、B `46248859582`（`main`）皆 success → `windows-upgrade-acceptance.yml` `46250457587`：prepare＋情境 1–9 全 success（BUG-239 改到 Terminal Server，holder key 變）。
- **發版**：`pre-release.yml -f version=0.8.1-pre.7` run `46250911883` success（typecheck、tests、server-bundle ×3、build ×3、release）；GitHub Release `v0.8.1-pre.7`（prerelease，2026-11-29 10:33:28Z）資產 4 個；`server-bundle-v0.8.1-pre.7` 已發。`gh release edit --notes-file` 換上更版重點（新增：agy 分頁 / plugin / 狀態 / Worker / 塔台、指揮塔卡片 tooltip 與表格；修正：BUG-239 / 240 / 241；更新：新分頁選單；已知事項：agy 當 CT Worker / 塔台需 CT 6.5.0（聯合驗收中）、agy 不讀 CLAUDE.md、PowerShell 5.1、macOS / Linux 未實測、PTY holder）。
- **repo 文件**：`CHANGELOG.md` `[0.8.1-pre.7]`、`release-note.md` 最上方、`README.md` 版本對照表（P2 / P3 兩列改 `>= 0.8.1-pre.7`、新增 agy 塔台列 CT `>= v6.5.0-pre.2`）；`package.json` / lock `0.8.1-pre.7`。
- **BUG-239 / 240 / 241**：維持 FIXED，隨交付版等驗收（BUG-239 / 240 可由聯合驗收或使用者實機確認；BUG-241 只影響 e2e，CI 不含 → 下次跑 t0787 時確認）。
- **NSIS 重裝驗收**：本版改了 PTY holder（`terminal-server.js`）→ 屬需要提醒的範圍（D331）；W6 已在 GitHub runner 以真的安裝程式驗過，本機手動 `nsis-reinstall-acceptance.ps1` 由使用者決定。
- **網站**：三文件 push `973185de` → Pages `46253075069` build / deploy / link-check 全 success（lychee 1,711 連結、0 錯誤）；首頁版號 `0.8.1-pre.7`。
- **下一步**：通知 CT 塔台版號（已送）→ CT 開 6.5.0-pre.2 聯合驗收準備單（W1～W9＋T1～T6），BAT 主導自動化。
- **相關**：PLAN-071 / D575 / D579

---

### D579 2026-11-29 17:43 — T1001 收單、T0998 合併進 `main`；開始發 pre.7（去識別化 → push）

- **收單**：T1001 DONE（模式 ①，無衝突）。merge commit `adfe75d9`（parent1 `b4cf4498` = `base_main_sha`、parent2 `1daa0c8b` = `ct/T0998`，SHA 比對 ①～③ 通過）；14 檔 = T0998、範圍外 0；語系檔三檔合法、新 key 都在；test:unit 第一次 550 files / 9874 passed、typecheck 0 / 0、vite build。
- **合併**：使用者 D575「合併 T0998 再一起發版」即為本次斷點 E 的確認 → 第 ⑤ 步 → `--ff-only`：`main` = `20bd2de2`；整合 worktree detach；T0998 worktree 移除。
- **去識別化**（`.private/` 檢查樣式＋金鑰樣式，掃 `origin/main..main` 新增行 10,208 行與 commit 訊息 467 行）：客戶 / 測試者 / 帳號 / claude-mem / 金鑰 0；家目錄路徑 1 筆（T0998 回報區截圖路徑）→ 改成 `<使用者資料夾>\…` 後重掃。注意：該路徑仍在 T0998 的收單 commit 歷史中（未改寫歷史，淨差異已清除）。
- **下一步**：push `main` → desktop-build A（`v0.8.1-pre.6`）/ B（`main`）→ W6 → `pre-release.yml -f version=0.8.1-pre.7`。
- **相關**：T0998 / T1001 / D575

---

### D578 2026-11-29 17:39 — U-103：A → T0997 合併進 `main`；派 T1001（合併 T0998）

- **使用者**：`U-103：A`。
- **合併**：第 ⑤ 步 → `--ff-only`：`main` = `b4cf4498`；整合 worktree detach；T0997 worktree 移除。分支保留到使用者同意刪除。未 push。
- **派工**：T1001（模式 ①，合併 `ct/T0998`，完整驗證）；之後照 D575 發 pre.7。
- **相關**：T0997 / T1000 / T0998 / T1001 / D575

---

### D577 2026-11-29 17:35 — T1000 收單：`ct-merge/T0997` 驗收全綠，待斷點 E

- **收單**：T1000 DONE（模式 ①，無衝突）。merge commit `07111d58`（parent1 `6bc5eee7` = `base_main_sha`、parent2 `f6d09883` = `ct/T0997`，SHA 比對 ①～③ 通過）；樹比對只有 t0787 spec；test:unit 第一次 548 files / 9859 passed、vite build；隔離 e2e t0787 2 passed。`--close-worker T1000` exit 0。
- **斷點 E**：交使用者（U-103）；ff 後派 T1001（合併 T0998）。
- **相關**：T0997 / T1000 / BUG-241

---

### D576 2026-11-29 17:28 — T0998 收單；合併工單排在 T1000 之後

- **收單**：T0998 DONE（`1daa0c8b`，`ct/T0998`）。四個頁籤標題原生 `title` tooltip（`ctItemTooltip`）；工單 / 臭蟲 / 待辦池展開精簡表格（共用 `CtFrontmatterTable`，欄位清單唯一在 `CT_FRONTMATTER_SUMMARY_KEYS`，值 > 120 字截斷、滑過看全文、文字節點）；決策只有 tooltip；工單表格下方提示「完整內容請按〔瀏覽檔案〕」；不新增 IPC（工單用 `parseWorkOrder` 的 frontmatter、臭蟲 / 待辦池用展開時既有的讀檔）。驗證：test:unit head 第一次 548 files / 9848 passed、typecheck 0、vite build；隔離實例實機四頁籤符合。`--close-worker --worktree keep` exit 0。
- **記錄**：Worker 發現既有問題（非本單）：未加引號的時間值被 js-yaml 讀成 `Date`，舊的「建立 / 開始」列理論上會出錯；CT 範本一律加引號，暫不處理。
- **合併**：`main` 產品前進、`conflicts: []`、範圍外 0 → 合併工單 T1001，排在 T1000（整合 worktree 使用中）之後。之後發 pre.7（D575）。
- **相關**：T0998 / T1000 / D568～D570 / D575

---

### D575 2026-11-29 17:27 — 使用者：T0998 合併後再一起發 pre.7

- **使用者**：「合併 T0998 再一起發版」。
- **決定**：`0.8.1-pre.7` 等 T0998（四個頁籤 tooltip / 精簡表格，執行中）與 T1000（合併 T0997）都進 `main` 後才發。發版流程（使用者此句視為授權推送與發版）：push 前去識別化檢查 → push `main` → `desktop-build.yml`（A：`v0.8.1-pre.6` 交付版、B：`main`）→ W6 `windows-upgrade-acceptance.yml`（BUG-239 改到 Terminal Server，必跑）→ 綠燈後 `pre-release.yml -f version=0.8.1-pre.7` → 更版重點、CHANGELOG / release-note / README（含 BAT ↔ CT 版本對照：agy 需 CT ≥ 6.5.0）、Pages / link-check → 通知 CT 版號開聯合驗收。W6 或 CI 失敗就停下回報，不發版。
- **相關**：PLAN-071 / T0998 / T1000 / D554

---

### D574 2026-11-29 17:25 — U-102：A → T0995 合併進 `main`；派 T1000（合併 T0997）

- **使用者**：`U-102：A`。
- **合併**：第 ⑤ 步 → `--ff-only`：`main` = `6bc5eee7`；整合 worktree detach；T0995 worktree 移除。分支保留到使用者同意刪除。未 push。
- **派工**：T1000（模式 ①，合併 `ct/T0997`；驗收 test:unit＋build＋隔離 t0787 spec）。
- **相關**：T0995 / T0999 / T0997 / T1000 / BUG-239 / BUG-240 / BUG-241

---

### D573 2026-11-29 17:25 — T0999 收單：`ct-merge/T0995` 驗收全綠，待斷點 E

- **收單**：T0999 DONE（模式 ①，無衝突）。merge commit `62b950d3`（parent1 `5f7c41b0` = `base_main_sha`、parent2 `2f156c5f` = `ct/T0995`，SHA 比對 ①～③ 通過）；ort 自動合併 6 個同動檔；17 檔 = T0995；範圍外 1 個測試檔（接受）；test:unit 第一次 548 files / 9859 passed、typecheck 0 / 0、vite build。`--close-worker T0999` exit 0。
- **斷點 E**：交使用者（U-102）；ff 後派 T1000（合併 T0997）。
- **相關**：T0995 / T0999 / D571

---

### D572 2026-11-29 17:22 — T0997 收單（BUG-241 FIXED）；合併排在 T0999 之後

- **收單**：T0997 DONE（`f6d09883`，`ct/T0997`，只改 `e2e/t0787-notify-into-blocked-tower.spec.ts`：⑤ 先濾掉 `[notify-hold] draft set` 再斷言為空，其他 notify-hold 行照舊讓 ⑤ 失敗）。驗證：base `e20929cb` 重現 1 failed；head 整支 spec 2 passed（含 ⑤、codex ⑤）。產品未改。BUG-241 → FIXED（Worker 已改單）。`--close-worker --worktree keep` exit 0。
- **合併**：`main` 已併入 P4（產品前進）→ 判準 1 不成立；`conflicts: []`、範圍外 0。整合 worktree 正被 T0999 使用（同時只能一張合併）→ T0999 ff 之後再派合併工單 T1000（只改一個 e2e 檔，驗收以 test:unit＋樹比對為主）。
- **相關**：BUG-241 / T0997 / T0999

---

### D570 2026-11-29 17:20 — T0998 再擴及決策頁籤（只加 tooltip）

- **使用者**：「決策則只加 Tooltip」。
- **處置**：T0998〈塔台補充（執行中 #2）〉：`DecisionsView.tsx` 決策標題滑過顯示完整標題，共用 T0998 的 tooltip 實作；不加表格（決策沒有 frontmatter）。驗收加一項；提醒 Worker 重讀。
- **相關**：T0998 / D568 / D569

---

### D569 2026-11-29 17:19 — T0998 擴及臭蟲與待辦池、表格改精簡

- **使用者**：「臭蟲與待辦池也一樣，要 Tooltip + yaml 表格，不須完整資料，完整資料由 [瀏覽檔案] 查看」。
- **處置**：T0998 仍 IN_PROGRESS → 〈塔台補充（執行中 #1）〉：`BugTrackerView.tsx`、`BacklogView.tsx` 同樣加標題 tooltip＋展開表格，三頁籤共用一處實作；表格改為只列重點欄位（工單 / 臭蟲 / PLAN 各一份清單，集中在一個常數），長欄位不列，完整內容由「瀏覽檔案」看；取代 D568「列出全部欄位、長欄位收合」。驗收加一項。提醒 Worker 重讀。
- **相關**：T0998 / D568

---

### D568 2026-11-29 17:16 — 工單卡片標題 tooltip＋frontmatter 表格 → T0998

- **使用者**（附截圖）：「工單標題 Tooltip 可看完整標題，展開可檢視 yaml 資訊表格」。
- **決定**（塔台定細節）：開 T0998（S，isolation worktree）只改指揮塔「工單」頁籤卡片：標題滑過顯示完整標題；展開以兩欄表格列 frontmatter 頂層欄位（先放既有 建立 / 開始 / 規模，再依原順序；陣列逐項、物件攤平、空值 `—`、`memory_overrides` 等長欄位預設收合）；值只以文字節點顯示；不新增 IPC；其他頁籤不刻意擴大。與 T0995 / T0997 並行（不同檔）；與 pre.7 同版。
- **相關**：T0998

---

### D567 2026-11-29 17:15 — U-101：A → T0993 合併進 `main`；PLAN-071 P1～P4 全在 `main`

- **使用者**：`U-101：A`。
- **合併**：第 ⑤ 步 → `--ff-only`：`main` = `f9ff5707`；整合 worktree detach；T0993 worktree 移除。分支保留到使用者同意刪除。未 push。
- **狀態**：PLAN-071 P1～P4 都已在 `main`；剩 T0995（BUG-239 / 240）、T0997（BUG-241）→ 視 T0995 決定 W6 → 發 `0.8.1-pre.7`。
- **相關**：PLAN-071 / T0993 / T0996

---

### D566 2026-11-29 17:14 — T0996 收單：`ct-merge/T0993` 衝突已解、驗收全綠，待斷點 E

- **收單**：T0996 DONE（模式 ②）。merge commit `8eacd2ea`（parent1 `3bc36efa` = `base_main_sha`、parent2 `8984fd4c` = `ct/T0993`，SHA 比對 ①～③ 通過）。衝突 2 檔：`CLAUDE.md`「Antigravity CLI」節（兩邊各刪自己階段過時的句子都保留、P4 行排在 P3 後）、`docs/agent-guide/antigravity-cli.md`（〈P3〉〈P4〉兩節都保留；〈後續階段〉P3 取 main、P4 取 T0993；標題補「P4 / T0993」）；共同自動合併檔 `WorkspaceView.tsx` 兩邊改動都在；範圍外只有 `src/types/tower-cards.ts`（`'osc'` 型別成員，接受）。test:unit 第一次 546 files / 9838 passed、typecheck 0 / 0、vite build；隔離 e2e t0993 / t0644 passed。`--close-worker T0996` exit 0。
- **斷點 E**：模式 ② 有範圍外檔 → 交使用者（U-101）。
- **相關**：T0993 / T0996 / D565

---

### D565 2026-11-29 17:07 — T0993 收單（PLAN-071 P4）；派合併工單 T0996（模式 ②）；開 BUG-241 → T0997

- **收單**：T0993 DONE（`8984fd4c`，`ct/T0993`，30 檔）。H-4 (c)(d)：agy `kind=question` 開選單紀錄，拿掉 P2 的 `questionFromOsc`，T0965 / T0968 / T0971 程式不變直接適用；H-4 (e)：`  agent-menu: ok`（`agentMenuReady`）；H-3 / H-2 已在 P2 / P1，補測試；U-87：只對 `antigravity-cli`＋契約 match 解碼 OSC `done` msg（`AgyTurnMessageGate` 一回合一張、`source: 'osc'`、遮罩只在記憶體）；入口「以塔台開啟 Antigravity」第 3 項、`-i /control-tower`。驗證：test:unit head 第一次 545 files / 9820 passed、typecheck 0 / 0、vite build；e2e t0993（假 agy）、t0644 passed；隔離實機三輪（`agent-menu: ok`、`/control-tower` 送達、Esc 交接 1 次、3 張 osc 卡）。keyring 第 ③ 輪後 17:04:24 被 agy 自己更新權杖（無法隔離，依 CT D953 只記錄）。
- **注意**：OSC payload 上限 4096（T0811），更長的 agy `done` 整個被丟（docs 已知限制）；headless 驗收時契約 2 塔台的送出 Enter 由視窗執行，要代送。
- **BUG-241**（OPEN，low）：e2e t0787 ⑤ 斷言被 T0964 的 `draft set` 診斷日誌誤中（既有，只影響 spec）→ T0997（只改 spec）。
- **合併**：`main` 已併入 P3，`conflicts` = `CLAUDE.md`、`docs/agent-guide/antigravity-cli.md`；範圍外 `src/types/tower-cards.ts`（U-87 型別，接受）→ 派 T0996（模式 ②，兩邊段落都保留、依 P1～P4 排序）。`--close-worker --worktree keep` exit 0。
- **通知 CT**：入口已提供（CT 已在 D959 預定寫進 6.5.0 正式版）。
- **相關**：PLAN-071 / T0993 / T0996 / T0997 / BUG-241

---

### D563 2026-11-29 16:56 — T0994 收單：`ct-merge/T0992` 驗收全綠，待斷點 E

- **收單**：T0994 DONE。merge commit `db0bcc38`（parent1 `a44616d2` = `base_main_sha`、parent2 `d5d1bfb2` = `ct/T0992`，SHA 比對 ①～③ 通過）；無衝突；16 檔 = T0992；範圍外 2 檔只服務 H-9（`src/App.tsx` 面板派工多傳 cwd、`src/types/ct-config-sources.ts` 選填鍵 `antigravity?`）——塔台接受；test:unit 第一次 544 files / 9801 passed、typecheck 0 / 0、vite build。`--close-worker T0994` exit 0。
- **斷點 E**：交使用者（U-100）。
- **相關**：T0992 / T0994 / D562

---

### D562 2026-11-29 16:52 — T0992 收單（PLAN-071 P3）；派合併工單 T0994；開 BUG-240

- **收單**：T0992 DONE（`d5d1bfb2`，`ct/T0992`，16 檔）。H-6：`buildAgyPromptCommand`（`src/lib/agy-dispatch-command.ts`，main 與 renderer 共用）組 `agy --settings <信任 JSON> <自訂參數> -i <prompt>`；自訂 `--settings` 跳過信任、日誌 `skipped(user-settings-arg)`；不加 `--name` / MCP / 權限旗標。H-7：隔離派工在 `ctWorktree.prepare` 後用 `prepared.cwd` 重組（claude / codex 不重組）。H-9 (a)(b)(c) 都做。驗證：test:unit head 第一次 544 files / 9795 passed、typecheck 0 / 0、vite build。隔離實機（T0988 的隔離家目錄＋in-process headless）：Git Bash / pwsh / worktree 皆 `started` 且無信任對話框；自訂 `--settings` → `blocked` / `permission`（符合 U-91：A）；keyring 未變。
- **塔台接受的偏離**：① helper `--prompt` 模式派 agy 也改成 `-i`＋信任參數（位置參數必定 exit 2，同一路徑最少分歧）；② 沒有 cwd 時記 `skipped(no-cwd)`（命令組成不變）。兩者都不改契約，告知 CT。
- **已知限制**：PowerShell 5.1（沒有 pwsh 7 時的預設 shell）把含雙引號的參數交給原生程式不跳脫，信任 JSON 會被拆壞（未實測，寫在 docs）。
- **BUG-240**（OPEN，low）：面板一鍵派工的分頁沒有 `MSYS_NO_PATHCONV`，Git Bash 可能改寫 `/ct-exec`（claude / agy 共同，推論）——依「批次修完再發版」排入 pre.7 評估。
- **合併**：`--worktree-status` `outOfScopeFiles` = `src/App.tsx`、`src/types/ct-config-sources.ts`（H-9 呼叫點與型別，`affects_files` 沒列）→ 判準 3 不成立 → 派 T0994（模式 ① 在 Worker、說明範圍外檔、完整驗證）。`--close-worker --worktree keep` exit 0。session 快照略過。
- **相關**：PLAN-071 / T0992 / T0994 / BUG-240 / D561

---

### D561 2026-11-29 16:32 — U-99：A → T0988 合併進 `main`；派 P3 T0992、P4 T0993 並行

- **使用者**：`U-99：A`（使用者在選單出現時中斷，以文字回答）。
- **合併**：第 ⑤ 步（`main` 只在 `_ct-workorders/**` 前進）→ 整合分支併入 `main` → `--ff-only`：`main` = `cf96c554`；整合 worktree detach；T0988 worktree 移除。分支 `ct/T0988`、`ct-merge/T0988` 保留到使用者同意刪除。未 push。
- **派工**（D554 排程）：P3 T0992（agy 派工 H-6 / H-7 / H-9）與 P4 T0993（H-4 (c)(d)(e)、H-3 提示、H-2、U-87 訊息卡、「以塔台開啟 Antigravity」入口）並行，皆 isolation worktree；兩張可能同動 docs / CLAUDE.md / 語系檔，合併時處理。兩張都寫明 agy 隔離規則與 CT 對照位置。BUG-239 在 T0992 收單後開。
- **相關**：PLAN-071 / T0988 / T0991 / T0992 / T0993 / D554 / D558

---

### D560 2026-11-29 16:31 — T0991 收單：`ct-merge/T0988` 驗收全綠，待斷點 E

- **收單**：T0991 DONE。merge commit `e9ec27f6`（parent1 `5afae377` = `base_main_sha`、parent2 `590e2cfd` = `ct/T0988`，SHA 比對 ①～③ 通過）；無衝突；樹比對 49 檔 = T0988 變更檔、範圍外 0；語系檔、CLAUDE.md、`claude-session-name.md` 兩邊改動都在；test:unit 第一次 543 files / 9784 passed、typecheck 0 / 0、vite build exit 0；主 checkout 無重疊髒檔。`--close-worker T0991` exit 0。
- **斷點 E**：交使用者（U-99）；ff 前 `main` 只在 `_ct-workorders/**` 前進 → 第 ⑤ 步再併一次後 ff。
- **相關**：T0988 / T0991 / D559

---

### D559 2026-11-29 16:26 — T0988 收單（PLAN-071 P2）；派合併工單 T0991

- **收單**：T0988 DONE（`4d6cac65` 主體＋`590e2cfd` 實機修正，`ct/T0988`，49 檔 +2156 / −91）。H-1 / H-3 / H-4 (a)(b) / H-5 照契約；`plugins/bat-agy/`（`validate --strict` 通過、README「BAT agy plugin」）；resume `agyResumeArgs`。驗證：test:unit head 第一次 542 files / 9774 passed、typecheck 0 / 0、vite build。既有測試只補契約增鍵（8 處完整比對＋代號清單＋P1 範圍柵欄改為 resume）。隔離實機兩部分完成（agy 只在隔離 home；keyring 只在使用者 onboarding 時改寫一次）；`--wait-started` helper 本身留 P3（派工），非 Windows 未實測。
- **實機發現（契約不變，轉告 CT）**：① `--conversation=<id>` 恢復不跑 `SessionStart` → `agentSessionId` 也取 `PreInvocation` 的 `conversationId`；② agy `SessionStart` 在第一則訊息時才跑 → 啟動後到第一則訊息前 `agentSessionId` null、`hooks: none (agy-plugin-missing)`；CT 不應在 agy 啟動當下判讀（塔台在開工第一回合宣告時已有回報）；③ Esc 取消的回合沒有 `Stop`（BAT 回合信號以 OSC 為準）；④ shim 對 `server/discover` 回完整結果（T0584 起），agy 握手正常，未改；⑤ agy `accept-edits` / `auto` 下 BAT MCP 工具要核准。
- **合併**：`main` 自 base 併入 T0989 / T0990，同動語系檔 / CLAUDE.md / `claude-session-name.md` → 判準 1 不成立（`conflicts: []`）→ 派 T0991（模式 ① 在 Worker、合併後完整驗證）。`--close-worker --worktree keep` exit 0。session 快照略過。T0991 合併後再派 P3 / P4（以合併後 `main` 為 base）。
- **後續**：README 版本對照表在發版時改實際版號；聯合驗收可沿用 `<scratchpad>\agy-home`。
- **相關**：PLAN-071 / T0988 / T0991 / D546 / D555 / D556

---

### D558 2026-11-29 16:19 — 加「以塔台開啟 Antigravity」入口，併入 P4、放進 pre.7

- **使用者**：「加入『以塔台開啟 Antigravity』入口，一起放進 pre.7」。
- **決定**（塔台定細節，使用者可再調）：併入 P4 工單（同屬 agy 塔台）。位置緊接在「以塔台開啟 Claude」之後（終端 → 以塔台開啟 Claude〔推薦〕→ 以塔台開啟 Antigravity → 其餘），**不標「推薦」**（D547 / D550：只有 Claude 塔台標）；Antigravity CLI 不可用時停用。行為比照 T0644 / T0944：開 `antigravity-cli` 分頁、記 `launchRole: 'tower'`（持久化，⏻ / 還原沿用）、新 session 以 `-i "/control-tower"` 帶入（agy 不收位置參數）、Git Bash 套 T0946 前綴、resume 與 PTY 仍在跑時不帶、不做 `--set-role`、標題經 `setAutoTitle`；不注入 `--name`（agy 沒有）。通知 CT 塔台：agy 塔台開法多了這個入口。
- **相關**：PLAN-071 / D557 / T0644 / T0944 / T0946 / T0990

---

### D557 2026-11-29 16:15 — CT 6.5.0-pre.2 定稿；確認 CT 補的判斷與 P4 一致

- **CT 塔台**（CT D958，HANDOVER `_handover-2026-11-29-agy-ct-650-pre2-tower.md` DRAFT）：pre.2 規範定稿，§ 1 列 P4 對照位置；請確認 4 點判斷與「沒有 BAT MCP 時以 `hooks:` 值代替 `agentSessionId`」。
- **BAT 確認**：① 能力行只看開工那次：一致（BAT 印 `agent-menu: ok` 的條件含「分頁已收過 `app=antigravity` OSC」；agy 啟動約 0.2 s 就送 `idle`，塔台第一回合才宣告，所以開工那次會有；模式變更再宣告時 CT 不重判也安全）。② 只在契約 v2 算數：一致（BAT 只在帶 `--bat-contract` 時印）。③ `plugin-outdated` 印 agy plugin 提示：一致（H-3）。④ agy 塔台開法：BAT 目前沒有 agy 的「以塔台開啟」入口，照 CT 寫法（開 Antigravity CLI 分頁、輸入 `/control-tower`）；要不要加入口是使用者的產品選擇，未排入 PLAN-071。⑤ `hooks:` 代替 `agentSessionId`：成立（三種 agy 值與 `agentSessionId` 都在 P2、同版 `0.8.1-pre.7`；更舊的 BAT 對 agy 塔台只會印 `none (not-launched-by-bat)`）。注意：shell 手打 `agy`、沒有走 preset 的分頁在 Windows 沒有 `AGY_CLI_OSC7501`，不會有能力行，CT 走文字範本（安全）。P4 實作時以 HANDOVER § 1 對照，有出入先通知 CT。
- **相關**：PLAN-071 / D553 / D554

---

### D556 2026-11-29 16:10 — A-30 完成：隔離 home 的 agy 首次畫面已走完

- **使用者**：`A-30：完成`（另又送一次 `U-98：A`，已結，不重複處理）。
- **證據**：隔離 home `agy-home/.gemini/antigravity-cli/cache/onboarding.json` 16:09:36、`settings.json` 16:09:38 建立；onboard log `onboard-20261129-160924.log`；agy 程序 0 個。腳本結尾寫進 `agy-runs.txt` 的那行沒有出現（推測視窗直接關閉），以上檔案為準。
- **處置**：A-30 移除；跨 session 訊息通知 T0988 Worker 跑實機第二部分。
- **相關**：T0988 / D555

---

### D555 2026-11-29 16:05 — U-98：A → 使用者親自走 agy 首次畫面（隔離 home），A-30

- **背景**：T0988 Q-1（`q-d731c82d-80980bd8…`）：P2 程式 / 測試 / 文件完成（`ct/T0988` `4d6cac65`，unit 9769 passed、typecheck 0 / 0、build），隔離實機第一部分完成（osc 啟動判定、`question`、`hooks: none (agy-plugin-missing)`、plugin validate / install；keyring 未變）。第二部分需同意服務條款，Worker 不得代為同意 → 升級使用者。塔台先讀過 `agy-onboard.ps1`：只移除 `BAT_*` / `CT_*`、把 `USERPROFILE` / `HOME` / `HOMEDRIVE` / `HOMEPATH` / `GIT_CONFIG_GLOBAL` / `CLAUDE_CONFIG_DIR` 轉到 scratchpad、關自動更新、帶 `--log-file`，不碰真實設定。
- **使用者**：`U-98：A`。
- **處置**：`--answer` exit 0；寫 A-30（`manual`）；使用者完成後塔台以跨 session 訊息通知 Worker；收單前仍未完成 → 第二部分標未實測。
- **相關**：T0988 / D542

---

### D554 2026-11-29 15:48 — 使用者（經 CT 轉達）：BAT 與 CT 一起做、減少發版 → P1～P4 合成一版、一輪聯合驗收

- **使用者指示**（CT 塔台轉達）：「與 BAT 協調，一起做，減少發版次數。」CT 提議：BAT P4 現在就和 P2 / P3 並行；P1～P4＋BUG-239＋T0989 / T0990 合成一版（`0.8.1-pre.7`）；CT 不單獨驗收 6.5.0-pre.1，直接做 6.5.0-pre.2（Worker＋塔台）；聯合驗收一輪（W1～W9＋T1～T6，照 6.4.0 模式、D953 隔離）；通過後 CT 6.5.0 正式版與 BAT 對應版本同日發佈。取代 D553 的「pre.7 之後才開 P4」。
- **BAT 決定**（符合使用者「批次修完再發一版」的既有偏好）：接受。排程：P2（T0988，15:11 開工，執行中）收單合併後，**P3 與 P4 並行**（P4 與 P2 同動 `terminal-blocked-state` / `hooks-status` / OSC 對應，P2 合併前開 P4 會衝突；P3 主要動派工組字串，與 P4 重疊少）→ BUG-239（動 `pty-manager.ts` env，排在 P3 後）→ 合併版 `0.8.1-pre.7`（不先發 P2 / P3）。P4 工單在 P2 收單後寫（依 P2 實際實作的 OSC / 選單紀錄介面），介面照回覆檔；CT pre.2 草稿到了就對照，有出入先對齊。
- **相關**：PLAN-071 / T0988 / BUG-239 / T0989 / T0990 / D546 / D553

---

### D553 2026-11-29 15:44 — CT 6.5.0-pre.1 定稿；提議 P4 協作方式

- **CT 塔台**：CT T0592 DONE（CT D955，commit d3ace25）：6.5.0-pre.1（agy 當 Worker）定稿，11 個 zip 只打包；〈給 BAT〉列出 P2 / P3 驗收要對照的 CT 規範位置（記在 PLAN-071）。塔台端（`--set-role --agent`、`hooks:`、`agent-menu: ok`、Esc / User Skipped）留 pre.2。請 BAT 發 `0.8.1-pre.7` 時通知版號；問 pre.2 與 BAT P4 怎麼協作。
- **BAT 提議**：① CT 依 T0590 T 類＋H-2 / H-4 寫 pre.2 規範，完成草稿就發 HANDOVER（或通知草稿位置）；② BAT 在 P1～P3＋BUG-239 發佈後開 P4，介面照回覆檔 H-2（標題）、H-3（hints）、H-4 (c)(d)(e)，加上 BAT 使用者 U-87：A（agy 塔台回合訊息卡＝只對契約 2 塔台分頁解碼 OSC `done` 的 `msg`），規範有出入時先對齊再實作；③ 聯合驗收照 6.4.0 模式（CT 準備單 → BAT 主導自動化 → CT 判定），agy 一律照 D953 隔離規則；④ P2 / P3 收單時，BAT 會對照 CT 〈給 BAT〉列的位置確認一致。
- **相關**：PLAN-071 / T0988 / D545

---

### D552 2026-11-29 15:40 — U-97：A → T0990 合併進 `main`

- **使用者**：`U-97：A`。
- **合併**：ff 前 `main` 只在 `_ct-workorders/**` 前進 → 整合分支併入 `main` → `--ff-only`：`main` = `94c2feee`；整合 worktree detach；T0990 worktree 移除。分支保留到使用者同意刪除。未 push。通知 CT 塔台轉告使用者。
- **相關**：T0990 / D551

---

### D551 2026-11-29 15:39 — T0990 收單；模式 ① 合併待斷點 E

- **收單**：T0990 DONE（`7c8427d4`，`ct/T0990`）：選單 終端 ▸ → 以塔台開啟 Claude〔推薦〕→ 其餘照 T0989；只改順序斷言（原因＝使用者更正）。驗證：test:unit head 第一次 539 files / 9729 passed、typecheck 0、vite build；隔離實例 e2e `t0644` 1 passed，實機選單順序符合。
- **合併**：五條判準全通過 → 模式 ① `ct-merge/T0990` = `1fe96a7c`（parent1 `9b3cc45a` = `main`、parent2 `7c8427d4`）。`--close-worker --worktree keep` exit 0。斷點 E 交使用者（U-97）。
- **相關**：T0990 / D550

---

### D550 2026-11-29 15:35 — 使用者更正：終端仍放第一、塔台第二 → T0990

- **使用者**：「再更正 終端仍放第一項：1. 終端 ▸ 2. 以塔台開啟 Claude〔推薦〕」（取代 D547 對齊時選的「塔台第一、終端第二」）。
- **決定**：開 T0990（XS，isolation worktree，base 含 T0989）只對調前兩項，其他規則照 T0989；更新順序斷言與文件。與 pre.7 同版；做完再通知 CT 塔台轉告。
- **相關**：T0990 / T0989 / D547 / D549

---

### D549 2026-11-29 15:32 — U-96：A → T0989 合併進 `main`

- **使用者**：`U-96：A`。
- **合併**：ff 前 `main` 只在 `_ct-workorders/**` 前進（第 ⑤ 步）→ 整合分支併入 `main` → `--ff-only`：`main` = `7e8b292c`（第 ④ 步確認）；整合 worktree detach；T0989 worktree 以 `git worktree remove` 移除。分支 `ct/T0989`、`ct-merge/T0989` 保留到使用者同意刪除。未 push。通知 CT 塔台轉告使用者。
- **相關**：T0989 / D548

---

### D548 2026-11-29 15:32 — T0989 收單；模式 ① 合併待斷點 E

- **收單**：T0989 DONE（`767866f3`，`ct/T0989`）：選單 塔台〔推薦〕→ 終端 → 其餘照舊（registry 與舊選單兩條分支一致）；其他項目不顯示「建議」；新 key `terminal.addMenuRecommended`；Claude CLI 不可用時塔台項目停用且不帶標籤。更新兩條既有斷言（T0644 位置、T0660 `addMenuSuggested` 次數），原因為本需求。驗證：test:unit head 第一次 539 files / 9728 passed、typecheck 0、vite build；隔離實例 e2e `t0644` 1 passed，實機選單順序符合。registry `suggested` 欄位保留未刪（已無讀者，未開單）。
- **合併**：`--worktree-status` 五條判準全通過（main 只在 `_ct-workorders/**` 前進）→ 模式 ① `ct-merge/T0989` = `de0516af`（parent1 `362e592c` = `main`、parent2 `767866f3`）。`--close-worker --worktree keep` exit 0。斷點 E 交使用者（U-96）。
- **相關**：T0989 / D547

---

### D547 2026-11-29 15:25 — 新分頁選單：塔台第一、只有它標「推薦」→ T0989

- **使用者**（經 CT 塔台轉達）：「以塔台開啟 Claude 放第一位，只有他標 [推薦]」。BAT 對齊（原生選單）：「塔台第一、終端第二（推薦）」。查證：選單的「建議」是固定標籤（`def.suggested` 與寫死的 Claude Agent / CLI），不代表偵測到已安裝，拿掉不影響功能。
- **決定**：開 T0989（XS，isolation worktree）：順序 塔台〔推薦〕→ 終端 → 其餘照舊；其他項目不顯示「建議」；遠端 profile 新增選單不動。與 T0988 可能同動 `src/locales/`（各加各的 key），並行派工、合併時處理。做完告訴 CT 塔台轉告使用者。與 PLAN-071 P1～P3 同版發。
- **相關**：T0989 / T0644 / T0660

---

### D546 2026-11-29 15:10 — 依建議順序陸續派工：P2 T0988

- **使用者**：「依建議順序陸續派工（需等 CT 就一起協作）」。
- **決定**：順序 P2（T0988）→ P3 → BUG-239（與 P2 / P3 同動 `pty-manager.ts` / 派工組字串，排在之後）→ 發 `0.8.1-pre.7`（P1～P3＋BUG-239）→ 通知 CT 版號、配合 CT 6.5.0-pre.1 聯合驗收 → P4（等 CT 6.5.0-pre.2 規範時一起協作）。每張收單後才開下一張（避免同檔衝突）；遇到需要 CT 的地方（契約要改、聯合驗收）先跟 CT 塔台協調。
- **處置**：開 T0988（P2，isolation worktree）並派工；工單寫明 agy 隔離規則（CT D953）。
- **相關**：PLAN-071 / T0988 / BUG-239 / D545

---

### D545 2026-11-29 15:06 — U-94：A、U-95：A → 開 BUG-239、寫 CT 回覆檔

- **使用者**（原生選單）：U-94：A（`agentSessionId` 也替 claude 填值，與 `claudeSessionId` 同值，codex 為 `null`）；U-95：A（新分頁丟掉繼承的 Claude session 身分固定清單，主行程、Terminal Server、headless 三處都做，獨立 BUG）。
- **處置**：開 BUG-239（OPEN，medium）。寫 `_reply-2026-11-29-agy-ct-650-bat-requirements.md`（ACKNOWLEDGED）：H-1～H-9 依 T0987 契約與 U-90～U-95 定案；版號 P1＋P2＋P3 同版（預計 `0.8.1-pre.7`）、P4 同版或後一版；告知 T0591 § 1.3 的真實 home 變動來自 BAT T0987 / T0986。以跨 session 訊息通知 CT 塔台。下一步開 P2 工單；BUG-239 與 P2 都動 `pty-manager.ts` 的 env 組裝，排在 P2 之後。
- **相關**：PLAN-071 / T0987 / BUG-239 / D543 / D544

---

### D544 2026-11-29 15:05 — U-90：A、U-91：A、U-92：A、U-93：A

- **使用者**（原生選單）：U-90：A（H-4：agy OSC `kind=permission` → `permission`、`kind=question` → `question`、其他 → `input`，不新增值）；U-91：A（H-6：自訂參數已含 `--settings` 時 BAT 不加信任參數、記日誌）；U-92：A（yolo 不自動加 `--dangerously-skip-permissions`）；U-93：A（H-7：支援 worktree 隔離派 agy，信任參數用 prepare 後的最終 cwd）。
- **處置**：四筆移出 `awaiting_user`；U-94、U-95 接著問。
- **相關**：T0987 / D543

---

### D542 2026-11-29 15:01 — CT U-22：A：agy 聯合驗收的隔離規則

- **CT 塔台**（CT D953）：6.5.0 agy 聯合驗收在本機把 `USERPROFILE` / `HOME` 轉到新資料夾；不轉 `APPDATA`；配套 `GIT_CONFIG_GLOBAL`、`CLAUDE_CONFIG_DIR`；登入 keyring 共用，驗收前後記 LastWritten，變了只記錄、不判 FAIL；驗收期間不在真實 home 執行 agy。
- **處置**：記入 PLAN-071〈CT 協作〉，BAT P2～P4 工單照此寫。T0986 在真實 home 的 agy 信任清單留下一個已刪除暫存資料夾的項目：要不要清由使用者決定（不影響功能，未列入待決清單）。
- **相關**：PLAN-071 / D541

---

### D541 2026-11-29 14:59 — CT T0591 回報 agy 隔離結果與真實 home 的 agy 活動 → T0987 執行中 #1

- **CT 塔台**（CT T0591，commit 31c578f）：① agy 資料目錄跟 `USERPROFILE` / `HOME` 走、登入無法隔離（keyring 單一項目）、不轉 `APPDATA`；② 真實 home 14:38～14:56 有不是 CT 跑的 agy（14:51 `onboarding.json`、`credential-user-scope` 改寫，14:53 keyring，14:55～14:56 pid 36900），問是誰；③ 縱深防禦建議：BAT 本機 PTY 傳 `CLAUDE_CODE_*` 給子程序。
- **塔台判斷**（②）：14:38～14:44 對得上 T0986 實機（隔離 BAT 實例，但 agy 用真實 home；回報區寫明有記下信任資料夾）；14:45 之後對得上 T0987（派工 14:45，工單要查設定目錄隔離、可實測），以 T0987 回報的 agy 執行時間確認。使用者本人 13:55 登入（A-29）。
- **處置**：T0987〈塔台補充（執行中 #1）〉：引用 T0591 隔離結論不重測；之後執行 agy 一律轉 `USERPROFILE` / `HOME` 到 scratchpad；列出每次 agy 執行時間；③ 寫成建議＋選項。回覆 CT：②依上述判斷，聯合驗收期間接受「不在真實 home 執行 agy」規定，BAT 的 P2～P4 工單照此寫。
- **相關**：PLAN-071 / T0986 / T0987

---

### D540 2026-11-29 14:55 — U-89：A → T0986 合併進 `main`

- **使用者**：`U-89：A`。
- **合併**：ff 前 `main` 前進到 `099b484b`（只有 `_ct-workorders/**`，收單 SHA 比對第 ⑤ 步）→ 整合分支 `--no-ff` 併入 `main`（`17e5c871`）→ `git merge --ff-only ct-merge/T0986`：`main` = `17e5c871`（第 ④ 步確認）。整合 worktree detach；`--close-worker --worktree remove` exit 3（分頁已關）→ 手動 `git worktree remove`（exit 0）。分支 `ct/T0986`、`ct-merge/T0986` 保留到使用者同意刪除。未 push。
- **相關**：T0986 / D539 / PLAN-071

---

### D539 2026-11-29 14:47 — T0986 收單（PLAN-071 P1）；模式 ① 合併待斷點 E

- **收單**：T0986 DONE（`16ac744b`，`ct/T0986`）：preset `antigravity-cli`（`▲ Antigravity CLI`，`agy`；options 只有 `--mode` / `--sandbox` / `--dangerously-skip-permissions`）、`--agent agy` alias、外部標題、找不到 agy 的 toast（新 `src/lib/agy-install-hint.ts`＋`setLaunchCommandObserver`，唯讀）、i18n 三語、docs `antigravity-cli.md`、CLAUDE.md 新節。驗證：test:unit head 第一次 538 files / 9724 passed、vite build、兩個 typecheck = 0。實機（隔離實例）：選單、找不到 agy、工作區預設＋自訂參數、啟動、⏻、BAT 重開 PASS；agy 無滑鼠追蹤、右鍵選單照常、滾輪捲 xterm scrollback。
- **Worker 後續建議**（塔台記錄，未開單）：① agy 原地重畫讓縮圖預覽併行（BUG-175 類，要實錄）；② 長對話捲動手感未測（P2 實機順看）；③ `headless-helper-capability.test.ts` 平行時偶發 `ERR_STREAM_PUSH_AFTER_EOF`（單跑 5/5 過）→ 下次日誌清查觀察；④ 遠端提示固定 macOS / Linux 指令；⑤ CLAUDE.md 101,280 字元，超過 100k 目標（T0595）→ 建議安排瘦身。
- **合併**：`--worktree-status` 五條判準全通過（main 只在 `_ct-workorders/**` 前進、validated = head、範圍外 0、衝突 0、dirty 0；主 checkout 髒檔只有 T0987 工單檔）→ 模式 ① `ct-merge/T0986` = `bb4d58ac`（parent1 `328a06fe` = `main`、parent2 `16ac744b`）。`--close-worker --worktree keep` exit 0。session 快照略過。斷點 E 交使用者（U-89）。
- **相關**：PLAN-071 / T0986 / D536

---

### D538 2026-11-29 14:44 — CT 正式 HANDOVER（H-1～H-9）→ 開 T0987 定契約

- **CT 塔台**：正式 HANDOVER `BMad-Guide/_ct-workorders/_handover-2026-11-29-agy-ct-650-bat-requirements.md`（DRAFT，CT D951）。CT 已定案：runtime id `antigravity`；agy 端 CT 裝在 `~/.gemini/config/skills/`、只出 zip；6.5.0-pre.1 Worker（依賴 BAT P2＋P3）、pre.2 塔台（依賴 BAT P4）；`*insights` 不統計 agy。請 BAT 逐項回覆並寫 `_reply-2026-11-29-agy-ct-650-bat-requirements.md`。
- **決定**：介面細節（欄位名、stdout 字串、exit code、版號）要對照 BAT 程式與 T0985 事實，開設計型研究 T0987（不改產品、只寫工單檔、不隔離；與 T0986 無檔案重疊，並行）。另查 agy 設定目錄能否隔離（CT T0591 驗收用）。回覆檔由塔台依 T0987 結論寫；需要使用者裁示的項目轉使用者。
- **相關**：PLAN-071 / T0987 / T0986 / D537

---

### D537 2026-11-29 14:33 — CT 研究單 T0590 完成：預告 HANDOVER 要點 H-1～H-9

- **CT 塔台**（跨 session 訊息）：CT T0590 DONE（BMad-Guide `T0590-report-agy-ct-support.md`，CT commit 79ad4e9）；正式 HANDOVER 等 CT 使用者回答 7 題後發。預告 H-1～H-9（摘要記在 PLAN-071〈CT 協作〉）；CT 分期 6.5.0-pre.1 Worker（依賴 BAT P2＋P3）、6.5.0-pre.2 塔台（依賴 BAT P4）。另兩點事實：BAT 不過濾 `CLAUDE_CODE_SESSION_ID`（推論、CT 6.5.0 改成先判定 runtime 再讀變數，BAT 不必改）；CT 6.5.0 不出 agy plugin 版。
- **處置**：記入 PLAN-071；不改 T0986（P1 不涉及 session id）。P2 開單時依 H-1 預留 runtime 中立欄位，正式 HANDOVER 到後定名。
- **相關**：PLAN-071 / T0985 / T0986

---

### D536 2026-11-29 14:26 — U-85：C、U-86：A、U-87：A、U-88：A → 開 PLAN-071、派 P1 T0986

- **使用者**（原生選單）：U-85：C（一路做到 P4）；U-86：A（派工以 `--settings` 只信任該次落點、不存檔）；U-87：A（只對契約 v2 塔台分頁解碼 OSC `done` 的 `msg`，收件即遮罩、只在記憶體——修改現行「`msg` 不解碼」規則，P4 實作時寫進 CLAUDE.md 與 docs）；U-88：A（只寫說明，入口由使用者決定）。
- **處置**：開 PLAN-071（IN_PROGRESS medium）記四階段與裁示；P1 開 T0986（分頁 preset `antigravity-cli`，isolation worktree）並派工。P2 等 P1 合併後開（依 P1 定下的 preset id）；P3 / P4 另需 CT 端研究單結論。整批完成後發 `0.8.1-pre.7`（批次發版）。
- **相關**：PLAN-071 / T0985 / T0986 / D535

---

### D535 2026-11-29 14:21 — T0985 收單：BAT 可支援 agy，建議 P1～P4；不內嵌

- **收單**：T0985 DONE（`2a3d1c2f`，只改工單檔）。查證：貼文大致屬實，最新版 1.5.20；worktree 只在 subagent 層；agy 閉源無 LICENSE；Gemini CLI 企業版仍維護。關鍵實測：OSC 7501 `app=antigravity`（Windows 需 `AGY_CLI_OSC7501=on`）、MCP 子程序與 hooks 繼承完整 env（權杖不必入檔）、注入只能走檔案（plugin）、派工要 `-i`（位置參數 exit 2）、沒有 `--name`、新資料夾有信任對話框、hook `PreToolUse` 輸出 `{}` = 拒絕。CT：Q1～Q15 全做、A1～A13 對照完成，已傳 CT 塔台。
- **塔台決定**：不內嵌 agy（閉源、Terms 無再散佈授權、+235 MiB；T0985 §9 U-5 推薦）。Gemini CLI preset 保留不動。
- **交使用者**：做到哪個階段、派工信任對話框、回合訊息卡來源、規則入口 → U-85～U-88。
- **其他**：session id 由 Worker 寫入；session 快照略過（本 session 未跑統計腳本）；`--close-worker T0985 --delay-ms 10000` exit 0。Worker 註記：agy 首次執行把 `~/.gemini/antigravity-cli/skills`、`mcp_config.json` 搬到 `~/.gemini/config/` 並留 symlink；agy log 明文記帳號 email；擷取腳本的 `/quit`＋Enter 誤核准一個唯讀指令（BMad-Guide `git status` 前後相同）。
- **相關**：T0985 / D529～D534

---

### D534 2026-11-29 14:09 — CT U-14：B（agy Worker＋塔台都支援）→ HANDOVER ACKNOWLEDGED、T0985 執行中 #3

- **CT 塔台**（跨 session 訊息）：回覆檔改 ACCEPTED；CT 使用者 U-14：B，Worker 與塔台都支援（CT D944，CT commit a04e0d6）；agy 做不到的比照 Codex 降級。追加實測 Q14（session 命名，相當於 `--name`）、Q15（選單交接：Esc 關結構化提問後送文字），Q12 提前。
- **處置**：`_handover-2026-11-29-agy-ct-support.md` 改 ACKNOWLEDGED（`local_workorder` 註明 CT 研究單待 T0985 收單後開）、加〈CT 回覆〉節；T0985〈塔台補充（執行中 #3）〉：順序 Q1～Q10 → Q12 → Q14 → Q15 → Q11 → Q13，Q15 只對自己開的 agy 送按鍵；「agy 當塔台」寫出 BAT 配合事項與降級。提醒 Worker 重讀。
- **相關**：T0985 / D533

---

### D533 2026-11-29 14:07 — CT 塔台回覆 agy HANDOVER → T0985 執行中 #2

- **CT 回覆**（跨 session 訊息；BMad-Guide `_reply-2026-11-29-agy-ct-support.md`，DRAFT，CT D943）：請 T0985 實測 Q1～Q13（skill 探索、呼叫字串、env / session id、核准模式、結構化提問、hooks、Windows 工具面、規則檔、自動寫記憶、Subagents、session 紀錄、跨 session 訊息、選做唯讀跑 ct-status）；附初步假設 A1～A13；支援政策待 CT 使用者 U-14（CT 建議先只支援 agy 當 Worker）。
- **處置**：T0985〈塔台補充（執行中 #2）〉照列 Q1～Q13（含重要程度、Q13 唯讀與 BMad-Guide `git status` 前後相同的規則），〈CT 端事實清單〉對照 A1～A13；驗收項更新；提醒 Worker 重讀。本 HANDOVER 維持 DRAFT，等 CT 改 ACCEPTED / DECLINED。
- **相關**：T0985 / D532

---

### D532 2026-11-29 14:04 — T0985 加入 CT 整合評估；HANDOVER 給 CT 塔台

- **使用者**：「再加上評估整合 CT，與 CT 塔台協作，看看 CT 需不需要對 agy 做特殊改寫支援」。
- **決定**：T0985 仍 IN_PROGRESS → 寫〈塔台補充（執行中 #1）〉：回報區加〈CT 整合評估〉（agy 當 Worker / 塔台、與 CT 機制重疊、總結表、CT 端事實清單），只唯讀參考使用者層 CT skill、不寫 BMad-Guide；`affects_files` 不變、驗收加一條。另寫 `_handover-2026-11-29-agy-ct-support.md`（DRAFT），請 CT 塔台自評 CT 綁定 Claude Code / Codex 的假設、runtime 支援政策、想加入的實測項目；以跨 session 訊息通知 `BMad-Guide · Tower`、並提醒 T0985 Worker 重讀工單。
- **相關**：T0985 / D529

---

### D531 2026-11-29 13:57 — A-29 完成：agy 已登入

- **證據**：使用者截圖：Git Bash 分頁執行 `"$LOCALAPPDATA/agy/bin/agy.exe"` 後顯示 Antigravity CLI 1.5.20 已登入（Google AI Pro）。前兩次失敗是塔台給了 PowerShell 寫法（`&`、`$env:`），分頁是 Git Bash。
- **處置**：A-29 從 `user_actions` 移除；以跨 session 訊息通知 T0985 Worker 可開始需登入的實測。
- **相關**：T0985 / D530

---

### D530 2026-11-29 13:53 — U-84：A → 使用者登入 agy 供 T0985 實測

- **背景**：T0985 Q-1（`q-d731c82d-…`，BAT 通道）：agy 1.5.20 已裝在使用者層；OSC 狀態序列、hooks payload、MCP 子程序是否繼承 `BAT_*`、`/ct-exec` 呼叫字串、resume、用量訊息需登入才能測。涉及使用者帳號 → 升級給使用者（U-84，`worker-question`）。
- **使用者**：`U-84：A`（使用者在選單出現時中斷，直接以文字回答）。
- **處置**：`--answer` exit 0（答案：使用者自行登入；Worker 先做不需登入部分，實測前以不經手憑證的方式確認已登入；收尾前仍未登入 → 標未實測、P2 附另開實測工單，不再提問）。登入動作寫成 A-29（`manual`）。
- **相關**：T0985 / D529

---

### D529 2026-11-29 13:40 — 評估 BAT 支援 Antigravity CLI：開研究工單 T0985

- **使用者**：貼來一份第三方整理（Gemini CLI 個人用量轉到 Antigravity CLI `agy`），要求「評估 BAT 如何支援 Antigravity CLI」。
- **對齊**（原生選單，需求對齊、不寫 `awaiting_user`）：範圍＝只開研究工單（推薦）；整合點＝分頁啟動與 preset、BAT MCP 與狀態偵測、CT 塔台 / Worker、遠端與打包（全選）；實測＝Worker 自行安裝 agy 試用。
- **決定**：開 T0985（research，不改產品，只寫工單檔，不隔離）：貼文每項說法先以官方來源或實測查證；四類整合點逐一對照 BAT 唯一實作與不變式，給做法 / 規模 / 建議；分階段工單草案；CT 端配合事項另列；需要登入時問塔台轉使用者，等不到標未實測；憑證不入檔。
- **相關**：T0985

---

### D528 2026-11-28 21:03 — T0984 收單；A-28 判完成

- **收單**：T0984 DONE（`5e955fa3`，只改 `e2e/manual/ct-accept-act.mjs`（新增 `trustkey`、`launchkey`）與 `e2e/manual/README.md`；產品未改）。交付版 zip 隔離實例（pre.6 / pre.5，SHA-256 與 Release 相符）＋ACC claude（skills CT 6.4.0-pre.2）。
- **結果**：S1（A-28）pre.6 PASS——信任 Enter→F12 154 ms、Enter→hook 742 ms、F12→hook 588 ms，日誌 `launch-prompt turn pending` → `draft cleared … launch-prompt turn, Enter 742 ms before not guarded` → 回答 `sent … reason=none`，塔台收到 `U-1：A` 一次；pre.5 對照（492 / 341 ms）重現 `draft kept` → `held … reason=draft`。S2（已信任，T0972）PASS、S3（真草稿保留）PASS、S4（日誌無內容 / 權杖）PASS、S5（選用：F4 交付版 ✕ 後 conhost ≤ 4.3 s 結束）PASS。安裝版 BAT pid 前後相同、使用者層 1,202 檔雜湊相同、隔離程序與 runtime 清除。
- **處置**：A-28 由自動化驗收判完成（使用者 D527 授權改派自動驗收），從 `user_actions` 移除。驅動合併：五條判準全通過 → 模式 ① `ct-merge/T0984` → `b4e6a1f9`（parent1 `af65465c` = `main`、parent2 `5e955fa3`），斷點 E 交使用者（U-83）。session id 由 Worker 寫入；session 快照已寫；`--close-worker --worktree keep` exit 0。
- **合併**：使用者 `U-83：A` → `--ff-only`，`main` = `b4e6a1f9`；整合 worktree detach、T0984 worktree 移除；`ct/T0984`、`ct-merge/T0984` 以 `-d` 刪除（依 U-82 對本 session 分支的授權）。未 push。
- **相關**：D527 / T0978 / T0983

---

### D527 2026-11-28 20:39 — A-28 改派自動化驗收 T0984

- **使用者**：「已更版 v0.8.1-pre.6，派單自動驗收 A-28」。
- **決定**：開 T0984（verification，比照 T0970）：zip 隔離實例（pre.6 / pre.5，Release SHA-256 核對）＋ACC 隔離 claude；S1 每輪新路徑的未信任資料夾重現 T0970 B3（信任 Enter 後約 150 ms 按 F12，距 hook ≥ 300 ms），pre.6 預期立即送出、pre.5 預期 `held … reason=draft`；S2 已信任資料夾（T0972 不回歸）、S3 真草稿仍保留、S4 日誌不含內容；S5 選用 F4 交付版煙霧測試（不影響 A-28 判定）。不碰安裝版 BAT（塔台所在）。A-28 留在 `user_actions` 到 T0984 收單判定。
- **相關**：D526 / T0978 / T0970

---

### D526 2026-11-28 20:33 — `v0.8.1-pre.6` 發佈

- **W6**：desktop-build A `46141343330`（`v0.8.1-pre.5`，`0.0.0-exp.24`）、B `46141357941`（`main`，`0.0.0-exp.25`）皆 success → `windows-upgrade-acceptance.yml` `46142714419`：prepare＋情境 1–9 全 success。情境 1 報告：A 的 holder key `24.22.2-7a21c053bf76`、B 的 `24.22.2-4d3d0986a50c`（不同，customInstall 把新 key 複製到執行中的旁邊）；重開 `app.upgradeReattached`（v0.0.0-exp.24 → v0.0.0-exp.25），1 個終端接回。
- **發版**：`pre-release.yml -f version=0.8.1-pre.6` run `46143214386` success（`46fc3c74`）；GitHub Release `v0.8.1-pre.6`（prerelease，2026-11-28 12:31:09Z）資產 4 個（dmg / win.zip / AppImage / Setup.exe）；`server-bundle-v0.8.1-pre.6` 已發。`gh release edit --notes-file` 換上更版重點（修正：F4、BUG-238、T0978、T0977；更新：T0980；已知事項：從 pre.5 升級接回舊 holder 時該 server 的分頁照舊殘留到它結束、每個關閉分頁仍約 1 handle）。
- **repo 文件**：`CHANGELOG.md` `[0.8.1-pre.6]`、`release-note.md` 最上方、`README.md` 待辦分頁檔案連結一句（T0980）；`package.json` / lock 同步 `0.8.1-pre.6`。
- **BUG-238** → CLOSED（交付版＋W6）。熱區未結 BUG 0。
- **NSIS 重裝驗收**：本版改了 PTY holder（`terminal-server.js`，holder key 變）→ 屬需要提醒的範圍（D331）；W6 已在 GitHub runner 以真的安裝程式驗過升級 / 降級 / 解除安裝，本機手動 `nsis-reinstall-acceptance.ps1` 由使用者決定是否跑。
- **待使用者**：A-28（pre.6 實機：未信任資料夾的 B3）。
- **相關**：D525 / D522 / T0983 / T0978

---

### D525 2026-11-28 19:45 — U-81：A、U-82：A → push、desktop-build ×2、W6 後發 `0.8.1-pre.6`

- **使用者**：`U-81：A`（授權整串：去識別化檢查後 push `main` → desktop-build ×2 → W6 全情境；全 PASS 才發 `0.8.1-pre.6`，含更版重點與三文件）；`U-82：A`（刪本 session 已併入的分支）。
- **分支**：`git branch -d` 刪除 `ct/T0977`、`T0978`、`T0979`、`T0980`、`T0983` 與 `ct-merge/T0977`、`T0978`、`T0979`、`T0980`、`T0983`（全部成功）；只留 `ct/T0885`、`ct/T0886`。
- **去識別化**：`.private/` 對照表的檢查樣式＋金鑰樣式掃 `origin/main..main` 新增行與 commit 訊息（4,209 行）：客戶 / 測試者 / 家目錄 / 帳號名 / 公司 / claude-mem 0 筆；金鑰樣式 2 筆都在 T0982 工單裡列出的「檢查樣式名稱」（不是金鑰）→ 0 筆真實命中。
- **push**：`main` `48894be4..346c0116`（`origin/main` 0 / 0）。
- **W6 準備**：desktop-build A `46141343330`（`-f ref=v0.8.1-pre.5 -f checks=false`，舊 holder key = 使用者從 pre.5 升級的實際路徑）、B `46141357941`（`-f ref=main -f checks=false`，T0983 新 key）。docs 範例是兩次都 `ref=main`；改用 pre.5 當 A 是為了涵蓋 key 改變的升級（spec 情境 1 本來就記錄兩個 key）。兩個 build 完成後跑 `windows-upgrade-acceptance.yml -f build_run_a=46141343330 -f build_run_b=46141357941`。
- **相關**：D524 / T0983

---

### D524 2026-11-28 19:42 — T0983 收單；U-80：A → ff 進 `main`；BUG-238 FIXED

- **收單**：T0983 DONE（`validated_sha` = `head` = `89327c0a`）。`releaseExitedPty`（`electron/terminal-server/process-tree.ts`，win32＋node-pty 1.1.0 形狀檢查；`_close` → ClosePseudoConsole → destroy conin → dispose conout，每物件一次）；server `exitedPtys`（自然結束保留，`pty:kill` / 同 id `createPty` / `shutdown` 釋放）；Windows `endPty` 在 `killProcessTree` 後釋放、不呼叫 `pty.kill()`（BUG-238）；主行程 Windows 對自然結束的 id 照樣送 `pty:kill`（`serverExitedIds`），direct 模式同等處理（解決 T0979 ②）。macOS / Linux 不變；協定不新增訊息。
- **偏離（塔台接受）**：① 函式放 `process-tree.ts` 而非 `shared-conout.ts`（守住既有「`pty-manager.ts` 不出現 `shared-conout`」source guard，不改斷言）；② 形狀不符時退回 `pty.kill()` 並記一行（避免形狀變了每個 ✕ 都殘留 conhost；釘版下不發生）；③ 主行程只對本行程看過自然結束的 id 送 `pty:kill`。
- **量測**：Terminal Server 20 個自然結束後 ✕ → conhost 20 → 0（修正前 20）；BAT 關閉 1 s 後 conhost 修正前 14（等 node-pty 5 s 逾時）、修正後 0；direct 100 次 kill `PipeWrap` 102 → 2。T0888 e2e C2 / C3 / C5 / C7（原始碼建置）4 passed。test:unit 9689 passed、test:legacy 472 passed、兩個 typecheck = 0、vite build 通過；既有斷言未改。
- **holder key**：`terminal-server.js` sha256 改變（`shared-conout-worker.cjs` 未改）→ 發版前跑 W6。
- **合併**：五條判準全通過 → 模式 ①：`ct-merge/T0983` `--no-ff` → `f53c938c`（parent1 `b869f0ef` = `main`、parent2 `89327c0a`）；斷點 E → 使用者 `U-80：A` → `--ff-only`，`main` = `f53c938c`；整合 worktree detach、T0983 worktree 移除。BUG-238 → FIXED（待發版）。session id 由 Worker 寫入；session 快照已寫；`--close-worker --worktree keep` exit 0。
- **已知殘留**（非本單）：由 BAT 關閉的分頁仍約 1 handle／分頁（node-pty 原生層，未查明）。
- **下一步**：U-81（push → desktop-build ×2 → W6 → `0.8.1-pre.6`）、U-82（刪本 session 分支）。`main` 比 `origin/main` 多 36 commit。
- **相關**：D522 / T0979 / BUG-238 / PLAN-066

---

### D523 2026-11-28 19:10 — T0982 收單；U-79：A → ff 進 `main`；派 T0983

- **收單**：T0982 DONE（模式 ①，無衝突）。merge commit `b5a12b63`：parent1 `d2c9e980` = `base_main_sha`、parent2 `e882e120` = `ct/T0979`；樹比對 7 檔全在 `experiments/node-pty-worker/`；結果檔無 env 內容與權杖樣式（唯一命中是腳本以 `randomBytes` 產生的假 `batcap.` 樣板）；test:unit 9668 passed，`experiments/` 未被收集。
- **SHA 第 5 步**：`main` 合併期間只多 `_ct-workorders/**` → 整合分支再 `--no-ff` 併 `main`（`11d33816`）。
- **合併**：斷點 E → 使用者 `U-79：A` → `--ff-only`，`main` = `11d33816`；整合 worktree detach、T0979 worktree 移除；分支 `ct/T0979`、`ct-merge/T0979` 保留。T0982 分頁 `--close-worker` exit 0；session 快照已寫。
- **下一步**：派 T0983（base 含量測腳本）。
- **相關**：D522

---

### D522 2026-11-28 19:04 — U-76：D、U-77：A、U-78：A

- **使用者**：`U-76：D`（F4：分頁開著時保留，✕ / ⏻ / 同 id 重建時收掉 conhost；附著同一主控台的背景程序屆時一起結束）、`U-77：A`（node-pty `kill()` 舊 pid 風險開 BUG-238、併入 F4 實作單）、`U-78：A`（`ct/T0979` 量測腳本併進 `main`）。
- **處置**：開 BUG-238（low）→ FIXING；合併工單 T0982（`ct/T0979`，`mechanical`，base `d2c9e980`，只有 `experiments/`）；實作單 T0983（F4 選項 D＋BUG-238＋direct 模式 conin，`isolation: worktree`，`depends_on: [T0982]`，派工時 base 含量測腳本）。
- **發版影響**：T0983 改 `terminal-server.js`（holder key 改變）→ `0.8.1-pre.6` 發版前要跑 W6 `windows-upgrade-acceptance.yml`（GitHub Windows runner）；①「只送 env 差異」延後（D521）。
- **相關**：D521 / T0979 / PLAN-066

---

### D521 2026-11-28 19:02 — T0979 研究收單

- **收單**：T0979 DONE（研究，產品未改；`ct/T0979` `e882e120` 只新增 `experiments/node-pty-worker/t0979/` 3 支腳本＋執行器與 `results/t0979-*` 3 個結果檔）。量測只驅動自己 fork 的 Terminal Server 與自己載入的 node-pty，未碰使用者的 BAT / holder、未跑 W6；收尾殘留檢查乾淨。
- **結論與塔台處置**：
  - ① `pty:create` 只送 env 差異：300 次開關高水位 Electron node full +6.7 MB → diff +3.4 MB（省約 3.3 MB，有上限、不累積）；修法要協定相加＋改 `terminal-server.js`（holder key 變）＋W6，規模 M。**塔台決定延後**（Worker 建議；之後有其他工單要改協定 / holder 時一起做）。
  - ② direct 模式 conin 殘留：每關一分頁 +1 socket / 約 2 handle、記憶體可忽略；使用者近 11 份日誌 direct 建立 0 次。修法 XS（`handleDirectExit` 沿用 `releaseEndedPtyInput`）。**併入 F4 實作單**；F4 不做則延後。
  - ③ F4：Terminal Server 模式每個自然結束的分頁留 1 個 conhost（約 1.6 MB private）＋約 13 handle 到 server 結束，Recovery「保留」或 holder 保留 24 h 時跨 BAT 重開累積；之後關分頁也不釋放（host 已刪 instance、不送 `pty:kill`）。推薦選項 D（✕ / ⏻ / 同 id 重建時以 ClosePseudoConsole＋釋放 conin＋停轉送收掉，不呼叫 node-pty `kill()`），規模 S–M，改 `terminal-server.js` → 發版前要跑 W6。產品選擇交使用者（U-76）。
  - 其他發現：node-pty `WindowsPtyAgent.kill()` 在 shell 已結束時主控台清單查詢失敗、5 s 逾時後對舊 pid `process.kill`，`endPty`（T0540）與 direct 模式都會走到 → pid 被重用時可能結束無關程序（依原始碼＋查詢失敗實測推論，未實測到重用）。處置交使用者（U-77）。
- **合併**：`--worktree-status` `outOfScopeFiles: []`、`conflicts: []`、`dirty: []`，但 `main` 自 base 起有 T0977 / T0978 / T0980 產品檔 → 判準 1 不成立；要不要併進 `main` 交使用者（U-78）。
- **其他**：session id 由 Worker 寫入；session 快照已寫；`--close-worker --worktree keep` exit 0。
- **相關**：D516 / PLAN-066 / T0888 / T0889

---

### D520 2026-11-28 18:27 — T0980 收單；U-75：A → ff 進 `main`

- **收單**：T0980 DONE（`validated_sha` = `head` = `887d49c8`）。`useInboxFileRefs` 有參照時經 `acquireDirWatch` 加入 `_ct-workorders/` 的共用監看（計數共用，主行程仍一個 watcher、帶 `recreate`），只認該目錄的 `fs:changed`，以 `INBOX_FILE_REF_RECHECK_DEBOUNCE_MS` = 300 ms 合併後重查；重查期間保留上次結果；卸載釋放；不輪詢、不新增 IPC、不記日誌。test:unit 9662 passed、兩個 typecheck = 0、vite build 通過；新增 6 測試，既有斷言未改。已知限制：`_ct-workorders/` 以外的檔不另外監看；實機未操作（只有單元測試）。
- **合併**：五條判準全通過（`main` 自 base 起只多本工單檔）→ 模式 ①：`ct-merge/T0980` `--no-ff` → `12dce91b`（parent1 `9ec430cc` = `main`、parent2 `887d49c8`）；斷點 E → 使用者 `U-75：A` → `--ff-only`，`main` = `12dce91b`；整合 worktree detach、T0980 worktree 移除；分支 `ct/T0980`、`ct-merge/T0980` 保留。session id 由 Worker 寫入；session 快照已寫；`--close-worker --worktree keep` exit 0。
- **相關**：D516

---

### D519 2026-11-28 18:20 — T0981 收單；U-74：A → ff 進 `main`；派 T0980

- **收單**：T0981 DONE（模式 ①，無衝突）。merge commit `d1c3c32e`：parent1 `f679dfde` = `base_main_sha`、parent2 `f9738360` = T0978 `validated_sha`；樹比對正好 T0978 的 8 檔、無範圍外檔案；在 merge commit 上 test:unit 9662 passed、兩個 typecheck = 0、vite build 通過。
- **SHA 第 5 步**：`main` 在合併期間前進到 `2e4dc33b`，`git diff --name-only f679dfde..main` 只有 `_ct-workorders/**` → 整合分支再 `--no-ff` 併 `main` 一次（`84f96834`，產品樹不變、不重跑驗收）。
- **合併**：斷點 E → 使用者 `U-74：A` → `--ff-only`，`main` = `84f96834`；整合 worktree detach、T0978 worktree 移除；分支 `ct/T0978`、`ct-merge/T0978` 保留。T0981 分頁 `--close-worker` exit 0；session 快照已寫。
- **下一步**：派 T0980（等 T0978 合併的理由已解除）。
- **相關**：D518

---

### D518 2026-11-28 18:15 — T0978 收單；派合併工單 T0981

- **收單**：T0978 DONE（`validated_sha` = `head` = `f9738360`）。主行程在 `writeLaunchCommand` 以 `launchCommandEndsWithPrompt` 辨識啟動命令以 `/control-tower` 結尾 → 該 PTY 第一個 `user-prompt-submit` 不套 2 s Enter 窗（300 ms 輸入窗、括號貼上、第二個以後的 submit 不變）；不新增 / 不改 IPC。⏻ 重啟、Recovery 重建、BAT 重開接回各自清除或不記。test:unit 9651 passed、兩個 typecheck = 0、vite build 通過；修正前 8 個新案例失敗；T0964 / T0972 既有斷言未改（Q-2 刻意保留案例依 D516 改寫）。
- **範圍判斷**：helper 派工（`writeDispatchCommand`）不納入——要加主行程旗標得改 `terminal:create-with-command` payload，且 Worker 分頁不是契約 2 塔台、草稿沒有讀者。塔台接受（之後有派工產生的契約 2 塔台再評估，Worker〈後續建議〉）。殘留風險（啟動命令沒啟動 claude、使用者自己打 `claude` 送出）已寫進 docs 已知限制。
- **合併**：`--worktree-status` `outOfScopeFiles: []`、`conflicts: []`、`dirty: []`，但 `main` 自 base 起併入 T0977 的產品檔（不重疊）→ 判準 1 不成立 → 合併工單 T0981（`merge_mode: mechanical`，base `f679dfde`）；塔台 `merge-tree` 試合併無衝突。
- **待使用者**：A-28（下一個預覽版，未信任資料夾的 B3 實機）。
- **其他**：session id 已由 Worker 寫入；session 快照已寫；`--close-worker --worktree keep` exit 0。
- **相關**：D516 / T0972 Q-2

---

### D517 2026-11-28 18:10 — T0977 收單；U-73：A → ff 進 `main`

- **收單**：T0977 DONE（`validated_sha` = `head` = `8c728d16`）。`readExactSync` 讓 `readAsar` / `readAsarFile` 讀不足時拋出含期望 / 實際位元組數的錯誤；`verifyPackagedLayout` 另以 `asarReadProblem` 接住 C4 掃描與 app 版本讀取的錯誤（原本會讓 CLI 以未捕捉例外結束，現在其他檢查照跑、exit 1，屬檢查變嚴）。test:unit 9638 passed、test:legacy 472 passed、兩個 typecheck = 0、vite build 通過；既有斷言未改；舊打包產物修正前後輸出相同。
- **合併**：`--worktree-status` 五條判準全通過（`main` 只在 `_ct-workorders/**` 前進、`outOfScopeFiles: []`、`conflicts: []`、`dirty: []`）→ 模式 ①：整合分支 `ct-merge/T0977` `--no-ff` → `1ae19702`（parent1 `e460f42d` = `main`、parent2 `8c728d16`）；斷點 E → 使用者 `U-73：A` → `--ff-only`，`main` = `1ae19702`；整合 worktree detach、T0977 worktree 移除；分支 `ct/T0977`、`ct-merge/T0977` 保留。
- **其他**：session id 已由 Worker 寫入；session 快照已寫；Worker 分頁 `--close-worker --worktree keep` exit 0。
- **相關**：D516

---

### D516 2026-11-28 18:01 — U-72：A、B、C、D → 四個候選全部開單

- **背景**：使用者請塔台評估四個未開單候選是否還要處理。塔台讀 T0924 / T0930 / T0972 / T0888 / T0889 回報後建議：A 做（S、檢查變嚴、不影響執行期）；B 不做（只在首次開未信任資料夾、信任 Enter 後 2 s 內按鍵時發生，回答進「待送」仍可手動送出，T0972 Q-2 已裁示不放寬並寫成已知限制）；C 延後（C2① 是可 GC 的高水位、F4 conhost 在 server 結束時清掉、direct 模式少用；修法要改協定或程序結束規則並跑 W6）；D 不做（影響小）。
- **使用者**：`U-72：A、B、C、D`（選單以 Esc 關閉後以文字回答）。
- **決定**：四項全部開單。T0977（A，bugfix S）、T0978（B，bugfix S：只對啟動參數回合——以啟動參數 prompt 啟動的 PTY 的第一個 `user-prompt-submit`——不套 2 s Enter 窗，300 ms 輸入窗與其他回合不變；先查證「啟動參數 prompt」的判斷來源，需改 IPC / 契約則停下問塔台）、T0979（C，研究 M：三項量測、修法、不變式對照、W6 需求，F4 的產品選擇整理成選項，實作工單依結論另開）、T0980（D，feature S：沿用 `acquireDirWatch`，debounce、不輪詢、不新增 IPC）。
- **排程**：T0977 / T0978 / T0979 並行派工（`affects_files` 不重疊）；T0980 與 T0978 都改 `docs/agent-guide/tower-inbox.md`，等 T0978 合併後再派。
- **相關**：T0924 / T0930 / T0972 Q-2 / PLAN-066 / D503

---

### D514 2026-11-28 16:50 — A-27：完成

- **使用者**：`A-27：完成`（`v0.8.1-pre.5` 實機：剛開的塔台在開工回合前按鍵後回答立即送出、選單開著時從待辦分頁回答會先關選單且提示正確）。A-27 移除。
- **處置**：BUG-235、BUG-237 → CLOSED（交付版使用者實機）。熱區未結 BUG 0（CLOSED 100 / WONTFIX 1）。
- **相關**：D513 / T0964 / T0971 / T0972

---

### D513 2026-11-28 16:45 — `v0.8.1-pre.5` 發佈

- **CI**：`pre-release.yml -f version=0.8.1-pre.5` run `46125573705` success（`458a903c`）；GitHub Release `v0.8.1-pre.5`（prerelease，2026-11-28 08:43:29Z）資產 4 個（dmg / win.zip / AppImage / Setup.exe）；`server-bundle-v0.8.1-pre.5` 已發。
- **更版重點**：`gh release edit --notes-file` 改寫（修正 BUG-235 重修、BUG-237；更新配合 CT 6.4.0；已知事項：未信任資料夾的信任 Enter 後 2 s 內按鍵仍保留、CT ≥ 6.4.0 才有精確代按、遠端 bat-server 要更新），確認已不是自動內容。
- **文件**：CHANGELOG（`[0.8.1-pre.5] — 2026-11-28`）、release-note.md、README（待辦分頁說明補一句提示只在 BAT 確定會關選單時顯示）、package.json / lock 版號。NSIS 重裝驗收：本版不需要（未改安裝程式路徑）。
- **待你執行**：A-27（BUG-235 / BUG-237 實機）。通知 CT 塔台版號。
- **相關**：T0971 / T0972 / T0974 / BUG-235 / BUG-237 / D511 / D512

---

### D512 2026-11-28 16:23 — A-26 略過；觸發 pre.5

- **使用者**：「A-26：略過 等 0.8.1-pre.5 一起驗」→ A-26 移除（略過不算驗收失敗）；pre.5 發佈後另開驗收項（BUG-235 R2 以已信任工作區、BUG-237 提示行）。
- **發版**：推送範圍 63 commits 去識別（`.private/` 9 組）＋金鑰樣式 0 命中 → push `main` `458a903c` → `pre-release.yml -f version=0.8.1-pre.5` run `46125573705`。
- **CT**：CT 6.4.0 正式版發布中（CT U-12：A、CT D937，T0587 → T0588），版本對照會寫選單交接需要 BAT ≥ 0.8.1-pre.4；上線後通知，屆時更新 BAT README 對照表。
- **相關**：D511 / BUG-235 / BUG-237

---

### D511 2026-11-28 16:22 — U-70：A；U-71：B → CT 判定 PASS 後發 pre.5

- **使用者**：U-70：A、U-71：B「等 CT 判定再發」（原生選單）。U-70、U-71 移除。
- **合併**：`main` 自 parent1 `804b04c0` 起只多 `_ct-workorders/**` → 整合分支再合併 `main` 後 ff；`main` = `ct-merge/T0974` = `9c4ca30e`，產品樹 = `7cadec9d`；整合 worktree detach；T0974 worktree 移除；分支保留。
- **CT 判定**（跨 session，CT T0586 / CT D936）：HR-1-1～-4 CT 端全部 PASS；22 份快照 = 15 次寫入＋7 份相同複本；3 點觀察都符合條文、CT 不改；正式版前規範小項無，CT PLAN-022 P2 完成；**BAT 不需改任何東西**；CT 正式版發布方式待 CT U-12。
- **發版**：U-71：B 的條件（CT 判定回來、確定不用再改 BAT）已成立 → 發 `0.8.1-pre.5`（BUG-235 重修、BUG-237、CT 6.4.0-pre.2 配合、e2e 驅動與測試；未改安裝程式路徑，不需 NSIS 重裝驗收）。
- **相關**：T0974 / T0976 / D510 / D484

---

### D510 2026-11-28 16:16 — T0976 收單；U-70、U-71

- **回報**：DONE，模式 ① 無衝突；merge `7cadec9d`（parent1 `804b04c0` = `base_main_sha`、parent2 `5410c597` = T0974 `validated_sha`）；樹比對只有 T0974 的 9 檔；test:unit 9634 passed / 533 files（T0974 測試 9 / 9）、兩個 typecheck 0、build 0。SHA 比對 ①–③ 成立 → 斷點 E **U-70**。
- **發版**：`main` 已有 T0969 / T0970 驅動、T0971（BUG-237＋B-1 / B-2）、T0972（BUG-235 重修），加上 T0974 fixture 即為 `0.8.1-pre.5` 的完整內容 → **U-71**（推薦 A：BAT 端已齊，CT T0586 判定只涉 CT 條文；若 CT 再要 BAT 配合就進 pre.6）。本版未改安裝程式路徑 → 不需 NSIS 重裝驗收。
- **相關**：T0974 / T0976 / D509 / D491

---

### D509 2026-11-28 16:11 — T0974 收單；派 T0976

- **A. HR-1 補跑**（S5，BAT `v0.8.1-pre.4` × CT 6.4.0-pre.2，`install-642` exit 0）：HR-1-1 Esc 後 U-1 留在待辦分頁 PASS；HR-1-2 選單第一題依序含 U-1 提醒、U-2（文字範本）、U-3 PASS；HR-1-3 22 份快照 CT 6.4.0-pre.2 自檢全部 exit 0、js-yaml 0 失敗，`menu_open` 都是 `awaiting_user` 的下一個頂層鍵，塔台用一個 Edit 同時寫 → PASS（依 CT 判法）；HR-1-4 回答後 U-4 消失、之後寫入沒有 `menu_open` PASS。CT 判定欄留空。給 CT 的觀察 3 點（Esc 後未寫檔所以 `menu_open` 留著、③ 回覆提到「清掉開選單時寫的欄位」、③ 第一個寫入同時移除 U-4 與 `menu_open`）。
- **B. fixture**：CT `71b8406` 的 `tower-state-v642.md` 與 5 份 `dup-key-*.md` 逐位元組複製（`cmp` 相同、無真名與家目錄路徑）；9 個測試：v642 解析成功（`menu_open.ids` = `["U-61"]`）、4 份 tower-state 重複鍵 → `no-summary`、工單樣本 → `invalid_frontmatter` 警告不丟例外。test:unit 9622 passed / 533 files、兩個 typecheck 0、build 0。隔離環境、使用者層、安裝版 BAT 未被碰。
- **合併**：T0974 只新增測試與 fixture，但 `main` 自 base 起已併入 T0972 → 判準 1 不成立 → 合併工單 **T0976**（mechanical，`merge-tree` 無衝突）。
- **CT**：通知 CT 塔台開判定單。
- **相關**：T0974 / T0976 / D505 / D500

---

### D508 2026-11-28 16:06 — U-69：A → T0972 ff

- **使用者**：`U-69：A`（原生選單）。U-69 移除。
- **合併**：`main` 自 parent1 `e54da6ff` 起只多 `_ct-workorders/**` → 整合分支再合併 `main` 後 ff；`main` = `ct-merge/T0972` = `7d2e571d`，產品樹 = `b04ed2e9`；整合 worktree detach；T0972 worktree 移除；分支保留。未 push。
- **BUG-235** → FIXED（發 `0.8.1-pre.5` 後以已信任工作區重跑 R2 / A-26 確認後 CLOSED）。
- **相關**：T0972 / T0975 / BUG-235 / D507

---

### D507 2026-11-28 16:05 — T0975 收單；U-69

- **回報**：DONE，模式 ① 無衝突；merge `b04ed2e9`（parent1 `e54da6ff` = `base_main_sha`、parent2 `c1abe148` = `ct/T0972` head）；樹比對只有 T0972 的 5 檔；在 merge commit 上 test:unit 9625 passed / 532 files、兩個 typecheck 0、build 0；`notify-hold-prompt-submit.test.ts` 29 / 29（含 T0972 全部段落）。這次驗收涵蓋了 T0972 validated 之後的純文件 commit（判準 2 已補）。
- **SHA 比對**：①–③ 成立 → 斷點 E **U-69**。
- **相關**：T0972 / T0975 / BUG-235 / D506

---

### D506 2026-11-28 16:00 — T0972 收單；派 T0975

- **Q-2**（15:57）：T0970 B3 實錄在 hook 前 517 ms 有 claude 信任對話框的 Enter，① 修正後仍被 2 s Enter 保護窗保留。塔台答 A：不放寬（Enter 之後、hook 之前打的鍵是否已被 claude 取走無法確定）；BUG-235 原始情境是已信任工作區，① 已涵蓋；加刻意保留測試；「信任 Enter 後立刻按鍵」記候選。
- **回報**：DONE，方案 ①（`draft` 讀者核對：會改變行為的讀者都先判契約 2，非契約 2 分頁清草稿無可見影響）；`onPromptSubmitted` 不再以契約為前提，只對契約 2 塔台重新排程；非契約 2 的日誌註明 `not a contract-2 Tower yet`。測試 5 條修正前失敗；test:unit 9624 passed / 532 files、兩個 typecheck 0、build 0。`validated_sha` `abcff41d`，head `c1abe148`（多一筆 `tower-inbox.md` 純文件）。隔離實例重跑 R2 未做（列待實機，做法寫在回報區）。
- **合併**：`--worktree-status` 無範圍外、無衝突、不髒，但判準 1（`main` 已有 T0970 `e2e/manual/`）與 2（validated ≠ head）不成立 → 合併工單 **T0975**（mechanical，在合併結果重跑完整驗收）。BUG-235 合併後 → FIXED，發 pre.5 後以已信任工作區重跑 R2（A-26）再 CLOSED。
- **相關**：BUG-235 / T0964 / T0970 / T0972 / D503 / D504

---

### D505 2026-11-28 15:55 — U-68：A；開 T0974

- **U-68：A**（原生選單）：`main` 自 parent1 `8a0ae680` 起只多 `_ct-workorders/**` → 整合分支再合併 `main` 後 ff；`main` = `ct-merge/T0970` = `8de1e2d1`，產品樹 = `b933cdd1`；整合 worktree detach；T0970 worktree 移除；分支保留。未 push。
- **CT 6.4.0-pre.2**（跨 session 訊息，CT T0585 收單，CT D934）：R1 `menu_open` 移到 `awaiting_user` 正後方、R2 選單題與文字範本混用、R4 回覆不提 `menu_open`、R6 `check-frontmatter.py` 抓重複鍵（CT BUG-006 FIXED `05b63a0`）。補跑清單 `checklist-rerun-640.md`（`416662a4…`）、`ct-swap-640.py`（`d4d92ead…`，新增 `install-642`），塔台核對雜湊相符。HR-1-3 判法更正：每份快照 CT 自檢 exit 0 即 PASS，位置不緊接只記錄。另提供 v642 正式範例（CT `71b8406`）與 5 份重複鍵樣本。
- **T0974**：A 補跑 HR-1（S5，BAT pre.4，每次寫入擷取快照，另以 js-yaml 解析）；B 把 CT v642 範例與重複鍵樣本複製進 BAT fixture，測試「解析成功」與「重複鍵 → 整份無效」。不改產品程式。收單後通知 CT 開判定單。
- **相關**：T0969 / T0971 / T0973 / D500 / D504

---

### D504 2026-11-28 15:47 — T0973 收單；U-68；T0972 Q-1

- **T0972 Q-1**（15:46）：方案 ① 要改 T0964 斷言 `notify-hold-prompt-submit.test.ts:149-159`（非契約 2 分頁 submit 後草稿仍在）。Worker 核對 `draft` 讀者：會改變行為的 `holdReason` / `headHold` / `considerMenuEsc` 都先判 `isContractTower`，`onUserInput` 只影響下一狀態與日誌，renderer 無讀者，`hasDraft` 只有測試用 → ① 成立。塔台答 A：採 ①、只改這一條並註明，其餘斷言不動。
- **T0973**：DONE，模式 ① 無衝突；merge `b933cdd1`（parent1 `8a0ae680` = `base_main_sha`、parent2 `30e3c240` = T0970 `validated_sha`）；樹比對只有 `e2e/manual/` 2 檔；test:unit 9619 passed / 532 files、兩個 typecheck 0、build 0、`node --check` 0。SHA 比對 ①–③ 成立 → 斷點 E **U-68**。
- **相關**：T0970 / T0972 / T0973 / D503

---

### D503 2026-11-28 15:42 — T0970 收單；BUG-235 退回 FIXING

- **回報**：DONE（15:15–15:40），交付版 `v0.8.1-pre.4` 隔離實例＋ ACC 真 claude。R1 閒置時回答立即送出 PASS；R3 真草稿保留、相同回答去重、只送一次 PASS；R4 Worker 等你不列、標題不增 PASS（pre.3 對照會列，T0966 有效）；R5 日誌只有類別 PASS；**R2 FAIL**：「以塔台開啟 Claude」後、啟動參數回合送出前按鍵（F12 `csi~:24`）→ 回合結束後第一筆回答 `held … reason=draft`，pre.3 相同。
- **原因**（Worker 查證）：`onPromptSubmitted` 以 `isContractTower` 為前提；啟動參數回合的 `user-prompt-submit` 比同回合的 `--set-role --bat-contract 2` 早約 64–65 s（BUG-235 原始日誌 03:59:16.9 vs 03:59:37），當下不是契約 2 → 不清。正好是 BUG-235 原始時段 → T0964 修正不完整。
- **處置**：依 `_local-rules.md`〈驗收失敗處理〉「原問題未解」→ BUG-235 退回 FIXING，派重修 **T0972**（塔台裁示：① 若 `draft` 只有契約 2 的讀者，清除不再以契約為前提；② 否則 submit 時記下、宣告契約 2 時若之後無新輸入就清；300 ms / 2 s / 括號貼上條件不放寬；B3 時序回歸測試）。A-26 不判完成，待 pre.5 再驗。
- **合併**：T0970 只改 `e2e/manual/` 2 檔（`30e3c240`），但 `main` 自 base 起已併入 T0971 產品改動 → 判準 1 不成立 → 合併工單 **T0973**（mechanical，`merge-tree` 無衝突）。
- **另記**：B2 試行中有一筆非驅動送出的按鍵（判定為桌面上測試視窗被人按到），已作廢重跑。
- **相關**：BUG-235 / T0964 / T0966 / T0970 / A-26 / D476

---

### D502 2026-11-28 15:35 — U-67：A → T0971 ff

- **使用者**：`U-67：A`（原生選單）。U-67 移除。
- **合併**：`main` 自 parent1 `8deb2b25` 起只多 `_ct-workorders/**` → 整合分支再合併 `main` 後 ff；`main` = `ct-merge/T0971` = `6a7b90e8`，產品樹 = `e7804e1d`；整合 worktree detach。`git worktree remove` 已解除註冊，但目錄刪除回 `Invalid argument`（殘留 `node_modules/` 等，疑似仍有程序持有），塔台沙箱不允許遞迴刪除 → 待使用者或之後手動刪。分支保留。未 push。
- **BUG-237** → FIXED（隨 `0.8.1-pre.5` 實機確認）。
- **相關**：T0971 / BUG-237 / D501

---

### D501 2026-11-28 15:34 — T0971 收單；U-67

- **回報**：DONE，`validated_sha` = `head` = `e7804e1d`；test:unit 9613 passed / 532 files、vite build、兩個 typecheck 皆 0；新測試 51 項；既有斷言未改。
- **BUG-237**：提示行改由主行程 `menuEscPreview`（`menuEscDecision` 同一套、去掉等待條件、不改狀態）判斷，經新 proxied 唯讀 channel `tower-inbox:menu-hint`（不進 `HELPER_CHANNEL_ROLES`、拒 `ctx.helper`）；舊 host / 舊 preload → T0968 規則。T0968 Q-2 限制（只剩選單紀錄時不顯示）一併解除：只靠選單紀錄顯示期間每 2 s 再問一次。沒有改 attention。
- **B-1**：解析本來就不受鍵位置影響，加 BAT 自製 fixture `ct-tower-state-v642/`。**B-2**：文件＋測試鎖住「部分 ids 無效 → 整個無效」、CT 6.3.x 相容說明。
- **範圍**：Worker 為註冊 channel 改了 `electron/main.ts`、`remote/headless-entry.ts`、`remote/protocol.ts`、`remote/path-aware-channels.ts`（與 T0908 同位置的接線），塔台確認屬範圍內並補進 `affects_files`；`--worktree-status` 五條全成立 → 模式 ①：`ct-merge/T0971` `4e07b9d2`（parent1 `8deb2b25`、parent2 `e7804e1d`）。`--close-worker --worktree keep` exit 0。斷點 E → **U-67**。BUG-237 合併後 → FIXED。
- **相關**：BUG-237 / T0968 / D499

---

### D500 2026-11-28 15:31 — 待辦分頁 P-3：狀態檔重複鍵

- **現象**（使用者截圖）：待辦分頁只顯示 P-3「塔台分頁已宣告契約 v2，但這個工作區的 _tower-state.md 還是 v1」；`*sync` 後仍是。
- **原因**：15:10 `4666c2c3` 塔台用腳本移除 `awaiting_user` 時，以 `index('awaiting_user:')` 到 `index('user_actions:')` 切片，但當時 `user_actions` 在 `awaiting_user` 之前，切片反而把 `user_actions` 區塊重複了一份、已答的 U-65 / U-66 也留著。BAT 以 js-yaml（CORE_SCHEMA）解析 → `duplicated mapping key` → 沒有摘要 → `bat_contract` 視為缺 → P-3。CT `check-frontmatter.py` 不檢查重複鍵（PASS），`*sync` 只比對單據與索引，也沒抓到。15:10–15:31 期間待辦分頁不可用。
- **處置**：刪除重複的 `user_actions` 與殘留的 `awaiting_user`（U-65 / U-66 已於 D497 處理）；以 BAT 同款 js-yaml CORE_SCHEMA 解析驗證 OK（`bat_contract = 2`）。本 session 之後每次寫狀態檔除了 `check-frontmatter.py`，也跑 js-yaml 驗證；改 frontmatter 區塊不再用 `index()` 切片，改用 Edit。
- **CT**：通知 CT 塔台 `check-frontmatter.py` 對重複頂層鍵不報錯（建議列 FAIL）。
- **相關**：D497 / BUG-235 / A-26

---

### D499 2026-11-28 15:22 — CT 判定回來；開 T0971

- **來源**：跨 session 訊息（`BMad-Guide · Tower`）：CT T0584 判定完成（CT D932）：CT 端 PASS 29、FAIL 1（H-14b-1：同一則回覆的文字範本題沒出現，CT 條文缺漏，BAT 不用改）、未觸發 1（H-14c）；BAT 端判定欄未動。4 份 `CF` exit 1 歸因觀察 ①（範例把 `menu_open` 放在 `updated_at` 後，模型拆成兩個 Edit），實際風險 0（BAT 讀到中間狀態當作沒有 `menu_open`）。CT T0585（6.4.0-pre.2）：R1 `menu_open` 移到 `awaiting_user` 正後方、最後寫最先清；R2 文字範本題寫進第一題；ct-help / Guide 寫 BAT ≥ 0.8.1-pre.4；產出補跑清單與 `install-642`。
- **BAT 配合**：B-1（鍵位置不影響解析＋fixture）、B-2（文件：分次寫入時 ids 不在 `awaiting_user` → 當作沒有 `menu_open`，保留、不改成部分有效）。依 D497 與 BUG-237 合成 **T0971**（BUG-237 → FIXING；提示行改由主行程以 `menuEscDecision` 同一套判斷；要改 attention 推送就問塔台），進 `0.8.1-pre.5`。
- **之後**：CT T0585 收單會傳補跑清單、換版指令、SHA-256 與 6.4.0-pre.2 範例檔 → BAT 開補跑單（新 BAT pre.4，約 1 個塔台 session）；範例檔可補進 T0971 的 fixture。
- **相關**：BUG-237 / D496 / D497 / T0969 / T0968

---

### D498 2026-11-28 15:14 — 開 T0970（pre.4 自動化驗收）

- **使用者**：「已更版 v0.8.1-pre.4 請派單自動驗收」。
- **T0970**：比照 T0955 / T0959 以交付版 zip 隔離實例驗收，claude 用 T0969 的 ACC 隔離設定（BUG-235 的修正靠真 claude 的 `user-prompt-submit` hook）。R1 閒置時回答立即送出；R2 啟動參數回合送出前按鍵 → 草稿被清除（pre.3 對照）；R3 真草稿保留＋相同回答去重；R4 Worker 等你不算回答；R5 診斷日誌不含內容。BUG-236 已由 T0969 CLOSED，不重驗。不碰使用者剛裝的安裝版。結果決定 A-26 與 BUG-235 是否 CLOSED。
- **相關**：A-26 / BUG-235 / T0964 / T0966 / T0969

---

### D497 2026-11-28 15:09 — U-65：A、U-66：A

- **使用者**：`U-65：A`、`U-66：A`（終端文字）。U-65、U-66 移除。
- **合併**：`main` 自 parent1 `68884995` 起只多 `_ct-workorders/**` → 整合分支再合併 `main` 後 ff；`main` = `ct-merge/T0969` = `59e4fbeb`，產品樹 = `6d171c6e`（只有 `e2e/manual/` 3 檔）；整合 worktree detach；T0969 worktree 移除；分支保留。未 push（下次發版一起）。
- **BUG-237**：開單修、放進 `0.8.1-pre.5`；CT T0584 的觀察 ① 可能要 BAT 把「`menu_open.ids` 不在 `awaiting_user`」也當 stale，兩者都是改 `menu_open` 的有效性判斷 → 等 CT 判定回來合成一張工單。
- **相關**：T0969 / BUG-237 / D496

---

### D496 2026-11-28 15:05 — T0969 收單；BUG-236 CLOSED；BUG-237

- **回報**：DONE（14:20–15:04），S1 → S3 → S4 → S2 全跑完；BAT 端 20 PASS、0 FAIL、2 未觸發（H-11-2 permission / elicitation、H-14c Codex，清單事先指定）、1 不適用（H-10-1）；CT 項判定欄留空。前置條件四項 PASS；使用者層 1,199 檔前後雜湊相同；安裝版 BAT 未碰；隔離 skills 結束時 6.4.0-pre.1。只新增 / 擴充 `e2e/manual/`（`ct-accept-watch.mjs`、`ct-accept-act.mjs`、README），`6d171c6e`，build / 兩個 typecheck / `node --check` 皆 0。
- **BAT 端重點**：選單開著時從待辦分頁回答 → 一次 Esc → 約 1 s 後送出，Esc 後 claude 輸入框為空；選單開著時只短暫 `waits (output)` ~0.9 s；不在選單的回答（`stale`）保留到選單關閉；提示行正確出現 / 消失；Worker 通知在選單開著時保留；舊 BAT pre.3 / 舊 CT 6.3.0 降級正確（pre.3 也沒出現 BUG-235）。
- **BUG-236** → CLOSED（交付版隔離實例雙方驗收，比照 D451）。**BUG-235** 維持 FIXED（觸發來源未確定，A-26 縮為只驗 BUG-235）。
- **BUG-237**（low，OPEN）：提示行不看 `opened_at`，殘留 `menu_open` 遇別的選單時文字與行為不一致 → **U-66**。
- **合併**：五條全成立 → 模式 ①：`ct-merge/T0969` `4867b219`（parent1 `68884995`、parent2 `6d171c6e`）→ **U-65**。
- **CT**：通知 CT 塔台開判定單，附回報區〈給 CT 的觀察〉6 項（`menu_open` 與 `awaiting_user` 未同一次寫入 4 份快照 `CF` exit 1 等）。
- **相關**：T0969 / BUG-236 / BUG-237 / D495

---

### D495 2026-11-28 14:19 — 開 T0969（CT 6.4.0-pre.1 雙方驗收）

- **來源**：跨 session 訊息（`BMad-Guide · Tower`）：CT T0583 收單（CT D930），驗收環境與清單備妥：`ACC/checklist-640.md`（50592 bytes，SHA-256 `9c7dd279…`）、`ct-swap-640.py`（`d2d7798d…`）、CFG manifest、分組 S1–S4、注意事項（menu 開著時擷取狀態檔、不點塔台終端、Esc 一次、pre.3 的 BUG-235 卡 60 s 按立即送出）。塔台核對兩檔雜湊相符；Release digest：pre.4 `a475808e…`、pre.3 `992e9c78…`、0.8.0-pre.8 `b0cbfd13…`。
- **T0969**：照 T0939 格式；順序 S1 → S3 → S4 → S2；BAT 端另列 T0965 / T0968〈待實機〉對照（Esc 後輸入框、選單開著時的輸出、不在 ids 的保留、提示行、降級）。CT 判定欄留空，收單後通知 CT 塔台開判定單。
- **相關**：D494 / BUG-236 / T0965 / T0968 / T0939

---

### D494 2026-11-28 14:01 — U-63：A、U-64：A → `v0.8.1-pre.4` 發佈

- **使用者**：`U-63：A、U-64：A`（終端文字）。U-63、U-64 移除。
- **合併**：第 5 步 `main` 自 parent1 `1372e23d` 起只多 `_ct-workorders/**` → 整合分支再合併 `main` 後 ff；`main` = `ct-merge/T0968` = `b2edf438`，產品樹 = `4dea180c`；整合 worktree detach；T0968 worktree 移除；`ct/T0968`、`ct-merge/T0968` 保留。
- **發版**：推送範圍 56 commits 去識別（`.private/` 9 組）＋金鑰樣式 0 命中 → push `main` → `pre-release.yml -f version=0.8.1-pre.4` run `46112814137` success（`b2edf438`）；GitHub Release `v0.8.1-pre.4`（prerelease，2026-11-28 06:00:40Z）資產 4 個，`server-bundle-v0.8.1-pre.4` 已發；`gh release edit --notes-file` 改寫更版重點。CHANGELOG（`[0.8.1-pre.4] — 2026-11-28`）、release-note.md、README（待辦分頁說明一條＋版本對照兩列：選單作答 BAT `0.8.1-pre.4`；`menu_open` 需 CT ≥ 6.4.0-pre.1）、package.json / lock 版號。NSIS 重裝驗收：本版不需要（未改安裝程式路徑），直接以 .exe 安裝。
- **待你執行**：A-26（BUG-235 / 236 實機；T0964 / T0965 / T0968〈待實機〉）。通知 CT 塔台版號。
- **相關**：T0964 / T0965 / T0966 / T0968 / BUG-235 / BUG-236 / D491 / D493

---

### D493 2026-11-28 13:33 — T0968 收單；U-63（ff）、U-64（發版）

- **回報**：DONE，`validated_sha` = `head` = `4dea180c`；test:unit 9567 passed / 529 files、vite build、兩個 typecheck 皆 0；新測試 62 項；唯一改的既有斷言是 Q-3 核准的 `notify-hold-question-menu.test.ts:228`。
- **內容**：renderer 解析 `menu_open`（`inbox_features` 含 `menu` 才用，格式規則比照 CT `check_menu_open`），經 preload 相加參數帶給 `tower-inbox:answer`；主行程只在回答的 U-n 在 `ids` 且 `opened_at` 落在選單紀錄開始 −5 分鐘～+5 s 時走 T0965 Esc，其他（`no-menu-open` / `not-in-menu` 含 A-n / `stale` / `not-this-menu` / `no-record`）保留到選單關閉；沒有 `menu` 資訊 = T0965。契約 2 塔台只剩選單紀錄時 Worker 通知也保留（最壞到該回合結束，風險低、不加逾時；「立即送出」可放行）。提示行只看 `question`（Q-2）。CT fixture 逐位元組複製（`cmp` 相同）。H-1～H-14 對照表在回報區。
- **合併**：五條全成立 → 模式 ①：`ct-merge/T0968` `8b3e9ec9`（parent1 `1372e23d`、parent2 `4dea180c`）。斷點 E → **U-63**；發版 → **U-64**（依 D491：BUG-235 / 236、T0966、T0968 一起發 `0.8.1-pre.4`；README 補 BAT ↔ CT 版本對照：`menu` 需本版＋ CT ≥ 6.4.0-pre.1）。
- **相關**：T0968 / BUG-236 / D491 / D492

---

### D492 2026-11-28 13:14 — CT 6.4.0-pre.1 定稿，開 T0968

- **來源**：跨 session 訊息（`BMad-Guide · Tower`）：CT T0582 DONE（CT D927），CT 6.4.0-pre.1 只打包不安裝；傳 `memory-protocol.md` / `check-frontmatter.py` 各項行號（CT `7fee085`）、4 個範例狀態檔、CT 補定三點（新選單第一題開頭寫「選單已關閉，仍待決」；`ids` 只列開進選單的題；下一個選單前的寫入只寫新選單 `ids`）、H-1～H-14 驗收建議。
- **T0968**：renderer 解析 `menu_open`（`inbox_features` 含 `menu` 才用）並以選用參數帶給 `tower-inbox:answer`；主行程只對「在 `ids` 且 `opened_at` 對得上選單紀錄」的 U-n 走 T0965 Esc 流程，其他保留到選單關閉；舊 renderer / 舊 CT = T0965。同單處理 T0965 建議：選單紀錄開著時 Worker 通知也保留（殘留風險評估，需逾時就問塔台）。待辦分頁該題旁加提示行。CT fixture 複製進 BAT 測試 fixture。
- **發版**：T0968 合併後依 D491 問發 `0.8.1-pre.4`；README 的 BAT ↔ CT 版本對照發版時處理。
- **相關**：D484 / D487 / D491 / BUG-236 / T0965

---

### D491 2026-11-28 12:55 — U-62：A，等 CT 一起發版

- **使用者**：「等配合CT修改的版本完成再一起發版」（視為 U-62：A）。U-62 移除。
- **後續**：CT T0582（6.4.0-pre.1）收單後 CT 塔台傳規範「檔:行」與範例狀態檔 → 開 BAT `menu_open` 讀取單（一併評估只剩選單紀錄時的 Worker 通知）→ 合併後再問發 `0.8.1-pre.4`（含 BUG-235 / 236、T0966）。`main` 目前未 push。
- **相關**：D487 / D490

---

### D490 2026-11-28 12:53 — U-62 改問發版時機

- **使用者**：「U-62：本版會配合 CT 修改嗎?」（自由回答，當成提問）。
- **答覆**：不會。`main` `8a1c1318` 的 T0965 不依賴 CT（舊 CT 與 6.4.0 都能用，`menu_open` 是 CT 新增欄位，BAT 現在不讀也不受影響）；讀 `menu_open` 的 BAT 工單要等 CT T0582（6.4.0-pre.1）收單、傳規範位置後才開。
- **U-62 改問**：A 等 CT 6.4.0-pre.1 與 BAT `menu_open` 讀取單完成後一起發 pre.4（推薦，照「一批修正一次發版」）／B 現在先發 pre.4，`menu_open` 留到 pre.5。
- **相關**：D484 / D487 / D489

---

### D489 2026-11-28 12:53 — U-61：A → T0965 ff

- **使用者**：`U-61：A`（終端文字）。U-61 移除，U-62 仍待。
- **合併**：第 5 步 `main` 自 parent1 `ee76629f` 起只多 `_ct-workorders/**` → 整合分支再 `--no-ff` 合併 `main` 後 ff；`main` = `ct-merge/T0965` = `8a1c1318`，產品樹 = T0967 驗收的 `84f8c900`；整合 worktree detach；T0965 worktree 手動移除（乾淨，分頁收單時已關）；`ct/T0965`、`ct-merge/T0965` 保留。未 push。
- **BUG-236** → FIXED（發版後實機確認才 CLOSED）。
- **相關**：T0967 / T0965 / BUG-236 / D488

---

### D488 2026-11-28 12:52 — T0967 收單；U-61（ff）、U-62（發版）

- **回報**：DONE，模式 ① 無衝突（只有 `docs/agent-guide/tower-inbox.md` auto-merge，T0966 / T0965 兩節都在）；merge `84f8c900`（parent1 `ee76629f` = `base_main_sha`、parent2 `e5a0ad16` = T0965 `validated_sha`）；樹比對只有 T0965 的 9 檔；在 merge commit 上 test:unit 9500 passed / 526 files（含 T0965 28 項、T0966 15 項）、typecheck 0 / 0、build 0。
- **SHA 比對**：①–③ 成立；`main` 之後只多 `_ct-workorders/**` → ff 前依第 5 步再合併 `main` 一次。
- **斷點 E**：U-61。**發版**：U-62（`0.8.1-pre.4`：BUG-235 / T0964、BUG-236 / T0965、T0966；本版未改安裝程式路徑）。
- **相關**：T0967 / T0965 / BUG-236 / D486

---

### D487 2026-11-28 12:49 — CT 核定選單 HANDOVER

- **來源**：跨 session 訊息（`BMad-Guide · Tower`）：CT 使用者 12:47 核定 U-10：A（CT D926），回覆稿定案、內容與草案相同（CT `b96f235`，〈回覆紀錄〉補記 BAT D484 的讀取條件）。CT 開 PLAN-022（CT 6.4.0）、T0582（6.4.0-pre.1：規範、`check-frontmatter.py`、Guide、zip，只打包不安裝）12:48 派工。
- **BAT 端**：`_handover-2026-11-28-inbox-menu-handoff.md` → ACKNOWLEDGED（`local_workorder` 記 CT T0582）。CT T0582 收單後會傳規範「檔:行」與 6.4.0 範例狀態檔路徑 → BAT 開 `menu_open` 讀取工單（`inbox_features` 含 `menu` 才用；回答的 U-n 在 `menu_open.ids` 且 `opened_at` 對得上 `question` 開始時間才送 Esc；一併評估 T0965 建議的「只剩選單紀錄時 Worker 通知」）。
- **相關**：D482 / D484 / BUG-236 / T0965

---

### D486 2026-11-28 12:48 — T0965 收單；派合併工單 T0967

- **回報**：DONE，`validated_sha` = `head` = `e5a0ad16`；test:unit 9479 passed / 524 files、vite build、兩個 typecheck 皆 0；新測試 28 項修正前 17 失敗；既有斷言未改。
- **原因**：日誌顯示 hook 準時（04:24:16 `question`），04:24:20 分頁內一次滑鼠按下依 T0757 清掉 `question`，選單仍開著；BAT 沒有「選單還開著」的紀錄，04:24:25 回答 `reason=none` 直接寫入選單。
- **修正**：tracker 另記 AskUserQuestion 選單紀錄（與 `blocked`、⚠️、查詢回傳分開；由 done / stop / submit / post-tool-batch / 使用者 Esc 或 Ctrl+C / BAT 的 Esc / PTY 結束 / recovery 關閉）；契約 2 塔台的回答在 `question` 或只剩選單紀錄時保留，沒有 draft、2 s 內無輸入或點擊、1 s 內無輸出時 BAT 送 Esc，Esc 後有輸出才送文字，3 s 無效果則留在待送；Worker 通知、`permission` / `elicitation` / `input`、非契約 2 不變。沒有新增保留原因值。
- **合併**：`--worktree-status` `outOfScopeFiles` / `conflicts` / `dirty` 空，但 `main` 自 base 起已併入 T0966 產品改動 → 判準 1 不成立 → 合併工單 **T0967**（模式 ① mechanical；塔台 `git merge-tree` 無衝突，只有 `docs/agent-guide/tower-inbox.md` 兩邊改不同段落）。
- **待實機**：T0965〈待實機〉5 項（Esc 後 claude 輸入框是否為空、選單開著時有無定時輸出最關鍵）。
- **後續候選**：只剩選單紀錄時 Worker 通知仍可能打進選單 → 與 CT `menu_open`（D484）工單一起評估；面板塔台不受影響。
- **相關**：T0965 / T0967 / BUG-236 / D481 / D485

---

### D485 2026-11-28 12:46 — U-60：A → T0966 ff

- **使用者**：`U-60：A`（終端文字）。U-60 移除。
- **合併**：`main` 自 parent1 `6031a363` 起只多 `_ct-workorders/**` → 整合分支再 `--no-ff` 合併 `main` 後 ff；`main` = `ct-merge/T0966` = `64b39176`，產品樹 = `validated_sha` `737a378c`；整合 worktree detach；`--close-worker --worktree remove` exit 3（分頁已關）→ 手動 `worktree remove`（乾淨）；`ct/T0966`、`ct-merge/T0966` 保留。未 push。
- **後續**：T0965 進行中；收單時 `main` 已有 T0966 的產品改動，依 `--worktree-status` 第 1 條判斷，多半派合併工單（模式 ②）。
- **相關**：T0966 / D483

---

### D484 2026-11-28 12:45 — CT 塔台回覆選單 HANDOVER

- **來源**：跨 session 訊息（`BMad-Guide · Tower`）；回覆稿 `BMad-Guide/_ct-workorders/_reply-2026-11-28-inbox-menu-handoff.md`（CT `cc5a8dd`、CT D925），DRAFT，待 CT 使用者核定（CT U-10），核定後改 ACCEPTED 再通知。
- **內容**：C-1 採用：頂層 `menu_open: { ids: [...], opened_at: "<+08:00>" }`，只在選單含 ≥ 1 筆 U-n 時、與 `awaiting_user` 同一次寫入；需求對齊選單不寫。C-2 採用、定為**不重開**：被關掉的選單裡沒答的題留在 `awaiting_user`，使用者說「重問 U-n」才重開。C-3：`inbox_features` 加 `menu`。C-4 放寬：`menu_open` 只出現在開選單前那一次寫入，之後任何寫入（含開工）都不寫。建議 BAT 以 `opened_at` 對 `question` blocked 開始時間比對防殘留。前提無誤；CT 改自己的〈競態〉說明。CT 6.4.0（先 6.4.0-pre.1），不升 `bat_contract`。
- **BAT 端**：本機 HANDOVER 維持 DRAFT 到 CT 通知 ACCEPTED；T0965 照原設計。ACCEPTED 後開 BAT 工單：`inbox_features` 含 `menu` 時，Esc 流程加條件「回答的 U-n 在 `menu_open.ids` 且 `opened_at` 與 blocked 開始時間相符」，否則保留；待辦分頁可提示「在這裡回答會關掉選單」。
- **相關**：D482 / BUG-236 / T0965

---

### D483 2026-11-28 12:43 — T0966 收單；斷點 E（U-60）

- **回報**：DONE，`validated_sha` = `head` = `737a378c`；test:unit 9471 passed / 525 files、vite build、兩個 typecheck 皆 0；新增測試 15 項；既有斷言未改。回答不再列進「👷 Worker 等你」、不計入標題數字（`heldWorkerNotifications`），用語改「待送 N 則 Worker 通知」，「已排入待送」旁顯示保留原因（Q-1：A）。
- **合併**：`--worktree-status` 五條全成立 → 模式 ①：`ct-merge/T0966` `d76ec16e`（parent1 `6031a363`、parent2 `737a378c`，產品樹 = head）；`--close-worker --worktree keep` exit 0。斷點 E → **U-60**。
- **T0965**：加〈塔台補充（執行中 #1）〉：若新增保留原因值，允許補 `notifyHoldReasonKey`（`TerminalThumbnail.tsx`、locales），已補進 `affects_files`；跨 session 提示 Worker 重讀。T0966 ff 後 `main` 會有產品改動，T0965 收單時依 `--worktree-status` 判斷，多半派合併工單。
- **提問方式**：BUG-236 修好前，斷點 E 仍不開原生選單（D479 的一次性例外延續到 T0965 合併）。
- **相關**：T0966 / T0965 / BUG-236 / D481

---

### D482 2026-11-28 12:42 — 協調 CT 塔台：選單與待辦分頁作答

- **使用者**：「如果 CT 配合修改，可以更好控制，可協調 CT 塔台配合」。
- **做法**：HANDOVER `_handover-2026-11-28-inbox-menu-handoff.md`（修法由 CT 決定）：C-1 開選單前在 frontmatter 寫「此選單含哪些 U-n」、選單回來時移除（BAT 只在回答的 U-n 在其中且 `question` blocked 時按 Esc）；C-2 選單被中斷＋文字回答後剩下的題怎麼處理（避免每答一題就重開選單的循環）；C-3 `inbox_features` 宣告；C-4 開工清殘留。收件人 ListAgents `BMad-Guide · Tower`，SendMessage 已送達。
- **T0965 不改範圍**：維持不靠 CT 的預設（`question` blocked → Esc → 送文字），舊 CT 也能用；CT 回覆後另開 BAT 工單讀 C-1 欄位（加嚴條件，不改預設）。
- **相關**：BUG-236 / T0965 / D479 / D481

---

### D481 2026-11-28 12:32 — U-58：A、U-59：A → T0965 / T0966

- **使用者**：`U-58：A`、`U-59：A`（終端文字）。U-58、U-59 移除。
- **T0965**（BUG-236 → FIXING）：先查證這次回答為何沒被保留；新行為只限契約 2 塔台＋`question` reason＋待辦分頁的回答：BAT 送 Esc（`auto`）關選單 → 等 `question` 清除＋安靜 → 送 `U-n：…`；Esc 後仍開著就不送文字。`permission` / `elicitation` / codex `input`、Worker 通知、有 draft、非契約 2 一律照舊保留。CT 不改（Esc 後本來就接受文字回答）。
- **T0966**：renderer 只改分類、計數與三語系用語：回答不列進「👷 Worker 等你」、不計入標題數字，保留原因顯示在原筆「已排入待送」標記旁；主行程與 IPC 不動。
- **並行**：`affects_files` 只在 `docs/agent-guide/tower-inbox.md` 重疊（不同段落）→ 接受並行，合併時若衝突改派模式 ②。
- **發版**：兩張合併後發 `0.8.1-pre.4`（含 T0964），發版前問使用者。
- **相關**：BUG-236 / BUG-235 / T0964 / D479 / D480

---

### D480 2026-11-28 12:31 — U-57：A → T0964 ff

- **使用者**：`U-57：A`（在終端以文字回答）。U-57 移除。
- **合併**：第 5 步 `main` 自 parent1 `77b7567e` 起只多 `_ct-workorders/**` → 整合分支 `ct-merge/T0964` 再 `--no-ff` 合併 `main` 後 ff；`main` = `ct-merge/T0964` = `ee5d364f`，產品樹 = `validated_sha` `511b547e`；整合 worktree detach；`--close-worker --worktree remove` exit 3（分頁已關）→ 手動 `worktree remove`（乾淨）；`ct/T0964`、`ct-merge/T0964` 保留到使用者同意刪除。未 push。
- **BUG-235** → FIXED（發 `0.8.1-pre.4` 後實機與診斷日誌確認才 CLOSED）。
- **仍待**：U-58、U-59。
- **相關**：T0964 / BUG-235 / D477 / D479

---

### D479 2026-11-28 12:27 — D478 作廢；BUG-236；U-59

- **使用者**：截圖＋「兩邊都呈現選單時，似乎只能由終端輸入，能否能任由哪邊輸入都可」。截圖：待辦分頁 U-57 顯示「✓ 已送出：U-57：A（12:24）」，終端選單 U-57 已打勾、游標在 U-58。
- **判斷**：選單開著時待辦分頁的回答應保留（T0788 / T0908），實際卻 `sent` 進選單；塔台 12:25 收到的「U-57 放棄、U-58 放棄」很可能是按鍵被選單誤讀，不是使用者本意 → **D478 作廢**，U-57 / U-58 重新列進待辦（同 ID）。
- **BUG-236**：medium、OPEN；修法與「兩邊都能答」綁在一起，方向交 **U-59**（推薦 A：BAT 收到待辦分頁回答而塔台開著選單時，先送 Esc 關選單、等回到輸入框再送文字；CT 端 Esc 後本來就接受文字回答）。
- **本次提問方式**：不開原生選單（原生選單正是本 BUG 的觸發條件），只寫進待辦分頁＋回覆結尾待決行；屬一次性例外。
- **相關**：BUG-236 / BUG-235 / BUG-196 / T0964 / D478

---

### D478 2026-11-28 12:25 — U-57：放棄、U-58：放棄（D479 作廢）

- **使用者**：原生選單兩題都選「放棄（停下等新方向）」，未附原因。
- **處置**：U-57、U-58 移除。T0964 不 ff：`ct-merge/T0964` `3837c663` 與 `ct/T0964` 保留，整合 worktree 停在 `ct-merge/T0964`（不 detach），T0964 worktree 保留；BUG-235 維持 FIXING。「Worker 等你」措辭不開單。兩項暫停，等使用者給新方向。
- **相關**：T0964 / BUG-235 / D477

---

### D477 2026-11-28 12:23 — T0964 收單；斷點 E（U-57）、後續單（U-58）

- **回報**：DONE，`validated_sha` = `head` = `511b547e`；test:unit 9452 passed / 523 files、vite build、兩個 typecheck 皆 0；回歸測試 23 項修正前 22 失敗。觸發來源**未確定**（日誌與實驗排除焦點 / 滑鼠 / 滾輪回報、launch 保留、`/control-tower` 啟動參數，剩使用者實際按鍵如 ↑↓ / Tab / Alt / 功能鍵 / 輸入法）。修正依 Q-1 = B、Q-2 = A：契約 2 claude 塔台收到 `user-prompt-submit` 時清掉送出前的草稿（hook 前 300 ms 有輸入或 2 s 內有 Enter 則保留）、`draft set … cause=<類別>` 診斷日誌、待送佇列相同回答去重（送出後重送照 D412 不攔）。
- **合併**：`--worktree-status` 五條全成立 → 模式 ①：`ct-merge/T0964` `3837c663`（parent1 `77b7567e`、parent2 `511b547e`，產品樹 = head）；`--close-worker --worktree keep` exit 0。斷點 E → **U-57**。
- **後續建議**：「👷 Worker 等你」把使用者自己的回答算成「待送 N 則通知」、也算進標題數字（設計如此但誤導）→ **U-58**（要不要開單、同批進 `0.8.1-pre.4`）。
- **BUG-235**：維持 FIXING，ff 進 `main` 後 → FIXED；實機（T0964〈待實機〉）與診斷日誌確認後 CLOSED。
- **相關**：T0964 / BUG-235 / D476 / D412

---

### D476 2026-11-28 12:02 — BUG-235 開單，派 T0964

- **使用者**：「鍵盤可輸入了, 但是 [截圖]」＋「無法送出」。截圖：待辦分頁 A-25 按「完成」後顯示「✓ 已排入待送：A-25：完成（12:00）」、「👷 Worker 等你：Claude CLI · Tower：待送 2 則通知」；兩則 `A-25：完成` 直到使用者自己送出下一則訊息後才在塔台回合中送到。
- **判斷**：`enqueueAnswer` 只受 prompt reason 與 `draft` 擋，塔台當時閒置、沒有對話框 → 最可疑是塔台被誤判成有草稿（候選：焦點回報 `ESC[I` / `ESC[O`、滑鼠 / 滾輪回報等，未查證）。契約 v2 的主要回答路徑失效 → medium。
- **工單**：T0964（isolation worktree，yolo `--no-interactive`）：讀日誌確認 reason → 重現 → 修正（不放寬真正的草稿保護；要改 `enqueueAnswer` 規則就問塔台）；同單做待送佇列相同回答去重（D412 的「已送出後重新送出不攔」不變）；「Worker 等你」列出塔台分頁只判斷、回報建議。
- **相關**：BUG-235 / T0904 / T0908 / T0940 / T0942 / D412

---

### D475 2026-11-28 12:02 — A-25：完成 → BUG-234 CLOSED

- **使用者**：「鍵盤可輸入了」；`A-25：完成`（經待辦分頁送出，因 BUG-235 延後送達、送了兩次，視為同一個回答）。
- **處置**：A-25 移除；BUG-234 → CLOSED（交付版 `v0.8.1-pre.3` 實機）。熱區未結 BUG 只剩 BUG-235。
- **相關**：T0963 / BUG-234 / D474

---

### D474 2026-11-28 11:54 — `v0.8.1-pre.3` 發佈

- **CI**：`pre-release.yml -f version=0.8.1-pre.3` run `46103078102` success（`ba010838`）；GitHub Release `v0.8.1-pre.3`（prerelease，2026-11-28 03:52:34Z）資產 4 個（dmg / win.zip / AppImage / Setup.exe，大小與 pre.2 相近）；`server-bundle-v0.8.1-pre.3` 已發。
- **更版重點**：`gh release edit --notes-file` 改寫（修正 BUG-234、已知事項、歡迎協助測試（Codex CLI 分頁受影響）），`gh release view --json body` 確認已不是自動內容。
- **文件**：CHANGELOG（`[0.8.1-pre.3] — 2026-11-28`）、release-note.md、package.json / lock 版號；README 無需更新（功能、安裝、平台、BAT ↔ CT 契約都沒變）。
- **NSIS 重裝驗收**：本版不需要（只改 `electron/pty-manager.ts`，未改安裝程式路徑），直接以 .exe 安裝。
- **待你執行**：A-25（T0963〈待實機〉）。
- **相關**：T0963 / BUG-234 / D473

---

### D473 2026-11-28 11:28 — U-55：A → T0963 ff；U-56：A → 發 `0.8.1-pre.3`

- **使用者**：`U-55：A`、`U-56：A`（原生選單）。U-55、U-56 移除，T0963 `waiting_user` 清掉。
- **合併**：第 5 步 `main` 自 parent1 `f8429161` 起只多 `_ct-workorders/**` → 整合分支再合併 `main` 後 ff；`main` = `ct-merge/T0963` = `6fd50e00`，產品樹 = `validated_sha` `45a9427c`；整合 worktree detach；T0963 worktree 手動 `worktree remove`（`--close-worker --worktree remove` exit 3 NOT_FOUND：分頁已關）；`ct/T0963`、`ct-merge/T0963` 保留到使用者同意刪除。
- **BUG-234** → FIXED。
- **發版**：push 前去識別檢查（`.private/` 樣式＋金鑰樣式）0 命中 → push `main` → `pre-release.yml -f version=0.8.1-pre.3`。NSIS 重裝驗收：本版不需要（只改 `electron/pty-manager.ts`，未動安裝程式路徑）。
- **相關**：T0963 / BUG-234 / D472

---

### D472 2026-11-28 11:26 — T0963 收單、模式 ① 合併、斷點 E（U-55）、發版（U-56）

- **回報**：T0963 DONE（`validated_sha` = `head` = `45a9427c`）。原因：T0951 的 `PtyManager.writeLaunchCommand` 在啟動命令前沒打字時，空的保留清單沒從 `dispatchInputHolds` 刪掉 → 新開 agent 分頁之後的按鍵、Enter、貼上全被保留。pre.1 與 pre.2 隔離實例都重現（工單「pre.1 不重現」前提不成立，Worker 依證據處理）；使用者退回 pre.1 能用是因為分頁都是接回（`created: false`，不保留）。修正只改 `writeLaunchCommand`（T0956 / T0957 未動）；回歸測試修正前 FAIL；本分支打包隔離實例 T0963 4/4、T0955 全 PASS、T0959 可判定項全 PASS；`test:unit` 9428 passed / 522 files、typecheck 0 / 0、build:dir exit 0；〈相關通過案例〉沒有預期改變。
- **合併**：`--worktree-status` 五條全成立（`main` 只多 `_ct-workorders/**`、`outOfScopeFiles` / `conflicts` / `dirty` 皆空）→ 模式 ①：`ct-merge/T0963` `da4f8067`（parent1 `f8429161`、parent2 `45a9427c`，產品樹 = head）。收單 `--close-worker T0963 --delay-ms 10000 --worktree keep` exit 0。斷點 E → U-55；BUG-234 影響已發佈的 pre.1 / pre.2，問是否立刻發 `0.8.1-pre.3` → U-56。
- **BUG-234**：影響版本改為 `0.8.1-pre.1` / `pre.2`（`v0.8.0` 不受影響）；ff 後改 FIXED，發版驗收後 CLOSED。
- **後續（Worker 建議）**：交付版驗收補「命令後打字」（T0963 重現工具）；pre.1 / pre.2 更版重點補已知問題。
- **相關**：T0963 / BUG-234 / T0951 / D471

---

### D471 2026-11-28 11:09 — BUG-234 開單、派 T0963

- **使用者回報**：「0.8.1-pre.2 塔台自動恢復後，鍵盤似乎無法輸入（滑鼠可剪貼簿貼上，但鍵盤 Enter 一樣無反應）；開一個新的 Codex CLI，狀況一樣；目前這則訊息是我退回 -pre.1 才能用」。
- **判斷**：pre.1 → pre.2 的產品改動只有 T0956（BUG-232）與 T0957（BUG-233），屬回歸 → BUG-234 high、FIXING；T0963（worktree 隔離、yolo）先讀本機日誌與差異、以隔離實例 pre.1 / pre.2 對照重現，再修正並保留 BUG-232 / 233 的修正；重現不了或需拿掉 T0956 / T0957 功能時問塔台。
- **相關**：T0963 / BUG-234 / T0956 / T0957

---

### D470 2026-11-28 00:13 — U-54：A → T0962 ff

- **使用者**：`U-54：A`。U-54 移除。
- **合併**：第 5 步 `main` 只多 `_ct-workorders/**` → 整合分支再合併後 ff；`main` = `7ee0b8d2`；整合 worktree detach；T0961 worktree 移除；`ct/T0961`、`ct-merge/T0962` `-d` 刪除。
- **相關**：T0962 / T0961 / D469

---

### D469 2026-11-28 00:12 — T0962 收單、斷點 E（U-54）

- **回報**：T0962 DONE。`ct-merge/T0962` merge commit `69f4e1cc`（parent1 `c411a668` = base、parent2 `e05999d3` = `ct/T0961`），無衝突；樹比對只有 `e2e/linux/t0961-restart-hidden-cursor.spec.ts`、範圍外無。驗收在 merge commit：typecheck 0、vite build 0、`test:unit` 9432 passed / 41 skipped（525 files，Linux spec 未被 vitest 收到）、新 spec tsc exit 0。
- **SHA 比對**：第 1–3 步成立；第 5 步：`main` 自 base 起只多 `_ct-workorders/**`。
- **收單**：`--close-worker T0962 --delay-ms 10000` exit 0。非 yolo → 斷點 E，發 U-54。
- **相關**：T0962 / T0961 / BUG-233

---

### D468 2026-11-28 00:08 — T0961 收單、BUG-233 CLOSED、派 T0962

- **回報**：T0961 DONE（`ct/T0961` `e05999d3`，只新增 `e2e/linux/t0961-restart-hidden-cursor.spec.ts`）。`linux-acceptance --ref ct/T0961`：run `46028794605`（`0.8.1-pre.1`，failure 屬預期）22.04 / 24.04 B1 FAIL（⏻ 後 `cursorHidden: true`）、B3 無 log；run `46028798961`（`0.8.1-pre.2`，success）B1–B4 全 PASS（`cursor shown: new-pty-spawned`）。N1：Linux bash 新 shell 輸出沒有 `ESC[?25h`（不同於 ConPTY）。既有 spec 兩個 run 全 ✓。各版只觸發一次；遠端 `ct/T0961` 已刪（`ls-remote` 0 筆）。塔台核對兩個 run 的 conclusion 與 headSha = `e05999d3`。
- **處置**：BUG-233 → CLOSED（交付版 AppImage 驗收、原 bug 重現＋修正驗證）；熱區未結 BUG 0。`--close-worker T0961 --worktree keep` exit 0。
- **合併**：`main` 自 base `acb4f4cf` 起併入 T0960（`src/lib/__tests__/launch-command.test.ts`），判準 1 不成立 → 派合併工單 T0962（base `c411a668`；檔案不重疊，`merge-tree` 無衝突）。
- **相關**：T0961 / T0962 / BUG-233 / D465

---

### D467 2026-11-27 23:50 — U-53：A → T0960 ff

- **使用者**：`U-53：A`。U-53 移除。
- **合併**：第 5 步 `main` 只多 `_ct-workorders/**` → 整合分支再合併後 ff；`main` = `178862f1`；整合 worktree detach；T0960 worktree 移除；`ct/T0960`、`ct-merge/T0960` `-d` 刪除。
- **相關**：T0960 / D466

---

### D466 2026-11-27 23:49 — T0960 收單、模式 ① 合併、斷點 E（U-53）

- **回報**：T0960 DONE，`ct/T0960` `ff8cd791`（= validated_sha），base `043a50ad`。`launch-command.test.ts` 只改 1 行 `it` 名稱 →「WorkspaceView does not inline the hold flag for the login terminal (claude-login-guide decides it) and plain shell tabs do not ask for the hold」；斷言、regex、其他測試未改。該檔 12 / 12、`test:unit` 9426 passed / 47 skipped（525 files）、typecheck 0。
- **收單**：`--close-worker T0960 --delay-ms 10000 --worktree keep` exit 0。
- **合併**：五條判準成立 → `ct-merge/T0960` `--no-ff` → `f2608c48`（parent1 `acb4f4cf` = 當下 `main`、parent2 `ff8cd791`），產品樹與 validated head 相同。非 yolo → 斷點 E，發 U-53。
- **相關**：T0960 / T0956 / D464

---

### D464 2026-11-27 23:46 — 過時測試名稱改名：T0960

- **使用者**：「測試名稱改名開單」。
- **T0960**（chore，XS，worktree、yolo）：`src/lib/__tests__/launch-command.test.ts` 的 `it('the login terminal (typed, not submitted) and plain shell tabs do not ask for the hold')` 在 T0956 後名稱過時（登入導引分頁會要求保留，旗標由 `claude-login-guide.ts` 決定），斷言仍成立 → 只改名稱（與同一 `it` 內註解），斷言與其他一字不改。
- **相關**：T0956 / BUG-232

---

### D463 2026-11-27 23:43 — U-50：A → BUG-232 CLOSED、BUG-233 發 A-24；U-51：A → T0959 驅動合併

- **使用者**：`U-50：A`、`U-51：A`。兩筆移除。
- **BUG-232**：FIXED → CLOSED（交付版登入導引 PASS＋pre.1 對照 FAIL；遠端工具安裝同一機制，依 T0956 真 `PtyManager` 端到端單元測試）。
- **BUG-233**：維持 FIXED；發 A-24（下次用 WSL / SSH 遠端 profile 視窗時，bat-server ≥ `0.8.1-pre.2`，全螢幕程式開著時 ⏻，新 shell 看得到游標）。
- **合併（模式 ①）**：整合 worktree `ct-merge/T0959` 自 `006b8dd8` `--no-ff`（parent2 `405da25a`），產品樹與 validated head 相同 → `main` ff 到 `b9793204`；整合 worktree detach；T0959 worktree 移除；`ct/T0959`、`ct-merge/T0959` `-d` 刪除。
- **相關**：T0959 / BUG-232 / BUG-233 / D462

---

### D462 2026-11-27 23:42 — T0959 收單；BUG-232 / 233 結案方式（U-50）、驅動合併（U-51）

- **回報**：T0959 DONE（`ct/T0959` `405da25a`，新增 `e2e/manual/t0959-v081-pre2-acceptance.ts`、假 claude 加選用的「未登入」`auth status`、README）。受測 `v0.8.1-pre.2` win zip（digest `b11fafc0…` 相符）。R0（T0955 全套 8 項）PASS；B233（Shell = `wsl.exe`，`?1049h ?25l` 後 ⏻）PASS：`cursor shown: new-pty-spawned` log、`isCursorHidden=false`，對照組不回歸；B232-login PASS：「未登入」導引開的分頁，命令前鍵入 `abc` → 輸入列 `… auth loginabc`、沒送出、有保留 log；B232-install **未判定**（需要遠端 profile，會改動使用者 WSL / systemd / bat-server）。對照組 pre.1：B232-login FAIL（`abc` 在命令前）→ 驅動分得出修正前後。
- **限制**：Windows 上 WSL 分頁仍經 ConPTY，新 ConPTY 自己送 `?25h`，pre.1 游標也看得到 → B233 只證明修正路徑有執行、沒回歸，沒有重現原 bug（原 bug 在 PTY 位於非 Windows 主機：遠端 WSL / SSH bat-server、Linux / macOS）。
- **隔離**：安裝版 BAT 核心 pid 前後相同、使用者層 1195 檔雜湊相同、WSL 未被安裝或寫入、自己的程序全清。`--close-worker T0959 --worktree keep` exit 0。
- **待決**：U-50（BUG-232 / 233 怎麼結；塔台推薦 BUG-232 結案〔登入路徑交付版 PASS＋對照，安裝路徑同一機制、有真 `PtyManager` 端到端單元測試〕、BUG-233 維持 FIXED 發 A-24 到遠端視窗實機）；U-51（驅動合併，五條判準成立）。
- **相關**：T0959 / BUG-232 / BUG-233 / D461

---

### D461 2026-11-27 23:24 — `v0.8.1-pre.2` 已發佈、派自動化驗收 T0959

- **CI**：`pre-release.yml -f version=0.8.1-pre.2` run `46020314119`，12 個 job 全綠。Release `v0.8.1-pre.2`（prerelease，2026-11-27 15:22:35Z，target `450174a5`）：exe 369 / zip 548 / AppImage 365 / dmg 394 MiB；`server-bundle-v0.8.1-pre.2` 7 assets。
- **更版重點**：`gh release edit --notes-file` 寫入並比對（只差結尾空行）；本版沒有 codex 相關變更，省略〈歡迎協助測試〉。
- **文件**：`CHANGELOG.md`（`[0.8.1-pre.2]`）、`release-note.md`；`README.md` 無需更新（整合點與版本對照表不變）；`package.json` / lock 版號同步。NSIS 重裝驗收：不需要。
- **驗收**：派 T0959（沿用 T0955 驅動；R0 回歸、B233 WSL、B232-login、B232-install 可行時）。BUG-232 / 233 依結果結案。
- **相關**：D460 / BUG-232 / BUG-233 / T0959

---

### D460 2026-11-27 22:55 — U-48：A → T0958 ff、BUG-232 FIXED；U-49：A → 發 `0.8.1-pre.2`

- **使用者**：`U-48：A`、`U-49：A`。兩筆移除。
- **合併**：第 5 步 `main` 只多 `_ct-workorders/**` → 整合分支再合併後 ff；`main` = `8ed38794`；整合 worktree detach；T0956 worktree 移除；`ct/T0956`、`ct-merge/T0958` `-d` 刪除。
- **BUG-232**：FIXING → FIXED。
- **發版**：`0.8.1-pre.2`（顯式指定）；內容 BUG-232（T0956）、BUG-233（T0957）。發佈後以 T0955 驅動（`e2e/manual/t0955-v081-acceptance.ts`）自動化驗收，視需要擴充情境。
- **相關**：T0958 / T0956 / T0957 / BUG-232 / BUG-233 / D459

---

### D459 2026-11-27 22:54 — T0958 收單、斷點 E（U-48）、發版（U-49）

- **回報**：T0958 DONE。`ct-merge/T0958` merge commit `011899a1`（parent1 `aef9678b` = base、parent2 `137e7b6e` = `ct/T0956`），`CLAUDE.md` 自動合併、T0956 / T0957 兩處都在；樹比對 8 檔與 T0956 相同、範圍外無。驗收在 merge commit：typecheck 0 / 0、vite build 0、`test:unit` 9432 passed / 41 skipped（525 files）。
- **SHA 比對**：第 1–3 步成立；第 5 步：`main` 自 base 起只多 `_ct-workorders/**`。
- **收單**：`--close-worker T0958 --delay-ms 10000` exit 0。非 yolo → 斷點 E，發 U-48；BUG-232 / 233 都合併後 → 發 U-49（push 並發 `0.8.1-pre.2`，以 T0955 驅動驗收）。NSIS 重裝驗收：本批未改安裝程式路徑，不需要。
- **相關**：T0958 / T0956 / BUG-232 / BUG-233

---

### D458 2026-11-27 22:50 — T0956 收單、派合併工單 T0958

- **回報**：T0956 DONE，`ct/T0956` `137e7b6e`（= validated_sha），base `39557f4a`。查證成立：登入導引分頁（`openClaudeLoginTerminal`，不送 Enter）與遠端工具安裝（`runRemoteToolInstall`）都在 `pty:create` 後 500 ms 寫命令。做法：兩個模組的 deps 多選填 `sendLaunchCommand`，有給時建立帶 `holdInputUntilLaunch`、命令經它送；`writeLaunchCommand` 原樣寫出、不加字元，登入命令照舊沒有 Enter，T0951 共用實作與 `electron/**` 產品碼都沒改；舊 bat-server fallback 不變。端到端測試依 Q-1（D455）放 `electron/__tests__/`。`test:unit` 9408 passed / 42 skipped（524 files）、typecheck 0 / 0、vite build 0。
- **後續建議（未開單）**：`launch-command.test.ts` 一個 `it` 名稱「登入分頁不要求保留」與現況不符（斷言仍成立：旗標在 `claude-login-guide.ts`，WorkspaceView 只展開），可改名。
- **收單**：`--close-worker T0956 --delay-ms 10000 --worktree keep` exit 0。
- **合併**：`main` 自 base 起併入 T0957 產品檔（`CLAUDE.md` 兩邊都改、不同節），判準 1 不成立 → 派合併工單 T0958（base `aef9678b`；`merge-tree` 無衝突）。
- **相關**：T0956 / T0958 / BUG-232 / D455

---

### D457 2026-11-27 22:48 — U-47：A → T0957 ff、BUG-233 FIXED

- **使用者**：`U-47：A`。U-47 移除。
- **SHA 比對**：第 5 步 `main` 只多 `_ct-workorders/**` → 整合分支再合併後 ff；`main` = `0f818244`；整合 worktree detach。
- **清理**：T0957 worktree 移除；`ct/T0957`、`ct-merge/T0957` `-d` 刪除（依 U-46 / D454 的清理方針，合併後即刪）。
- **BUG-233**：FIXING → FIXED（待發版實機驗收）。T0956 base `39557f4a`，`main` 已多 T0957 產品檔（`CLAUDE.md` 等）→ 收單時走合併工單。
- **相關**：T0957 / BUG-233 / D456

---

### D456 2026-11-27 22:47 — T0957 收單、模式 ① 合併、斷點 E（U-47）

- **回報**：T0957 DONE，`ct/T0957` `165057fc`（= validated_sha），base `39557f4a`。推測成立：真 xterm 5.5.0 重現；WSL Ubuntu-24.04 實測 `bash -i` / `-l -i` × 兩種 TERM 都不送 `?25h`。做法：`showLeftoverHiddenCursor`（`src/lib/mouse-tracking-reset.ts`，讀內部 `_core.coreService.isCursorHidden`，讀不到不動並記一行）接在 `pty-replay.ts` 兩處 `leaveLeftoverAltScreen` 之後，只寫本機 xterm `?25h`；與 T0950 分開（兩種殘留獨立）。`test:unit` 9414 passed / 47 skipped（523 files）、typecheck 0、vite build 0。
- **收單**：`--close-worker T0957 --delay-ms 10000 --worktree keep` exit 0。
- **合併**：五條判準成立（`main` 自 base 只多 `_ct-workorders/**`、validated = head、7 檔都在 `affects_files`、`merge-tree` 無衝突、皆乾淨）→ 整合 worktree `ct-merge/T0957` `--no-ff` → `36d5e658`（parent1 `3195925f` = 當下 `main`、parent2 `165057fc`），產品樹與 validated head 相同。非 yolo → 斷點 E，發 U-47。
- **相關**：T0957 / BUG-233 / T0950

---

### D455 2026-11-27 22:47 — T0956 Q-1：A（端到端測試放 `electron/__tests__/`）

- **提問**（結構化通道，`q-5b432d62…`，blocking）：T0956 兩條路徑已改好（`ct/T0956` `0bfbb6bb`），用真 `PtyManager`＋handlers 的端到端測試放在 `src/lib/__tests__/` 會讓 `npm run typecheck` 報 TS6305（`src` 不得 import `electron/**`）；`electron/__tests__/` 不在 `affects_files`。
- **塔台答**：A —— 移到 `electron/__tests__/launch-hold-login-install.test.ts`（內容不變，`typecheck:electron` 涵蓋，與 T0951 同類測試同位置），視為 `affects_files` 的延伸、只新增測試檔，回報區寫明；最終 head 跑兩個 typecheck = 0、`test:unit` 全綠。`--answer --choice 1` exit 0。
- **相關**：T0956 / BUG-232 / T0951

---

### D454 2026-11-27 22:40 — 刪除更早的 `ct/T0940`–`T0945` 與 `ct-merge/*`

- **使用者**：「更早的 ct/T0940～T0945 和幾個 ct-merge/* 刪除」。
- **檢查**：10 個分支皆為 `main` 的祖先（已合併）；`ct/T0940`–`T0945` 各掛一個 worktree，`status --porcelain` 皆空 → `git worktree remove`（未加 `--force`）6 個成功。
- **刪除**：`git branch -d` `ct/T0940`–`T0945`、`ct-merge/T0940` / `T0942` / `T0944` / `T0945`，全部成功。
- **追加**（22:42，使用者「T0936～T0939 也刪除」）：`ct/T0936`–`T0939` 皆已合併、worktree 乾淨 → 4 個 worktree 移除、`ct/T0936`–`T0939`＋`ct-merge/T0936`–`T0939` `-d` 刪除。
- **仍保留**：`ct/T0885`（D307 保留）、`ct/T0886`（未合併）、進行中的 `ct/T0956` / `T0957`。
- **相關**：D452

---

### D453 2026-11-27 22:38 — 兩項後續建議開單：BUG-232 / T0956、BUG-233 / T0957

- **使用者**：「兩件事開單」。
- **BUG-232**（low，FIXING）／**T0956**：登入導引分頁（`openClaudeLoginTerminal`，只打字不送 Enter）與遠端工具安裝（`useRemoteToolInstall`）也在 create 後寫命令 → 沿用 T0951 的 `holdInputUntilLaunch` / `sendLaunchCommand`，不另寫一套；登入導引維持不送 Enter（必要時共用實作加最小參數）；舊 host fallback 不變。
- **BUG-233**（low，FIXING）／**T0957**：`?1049l` 不還原 DECTCEM，非 Windows 的 shell 不送 `?25h` → 與 T0950 同時機（`new-pty-spawned`）游標隱藏時只在本機 xterm 寫 `?25h`；先真 xterm 重現、有 WSL 時實測。
- **派工**：兩張 worktree、yolo 並行；檔案大致不重疊（T0956：`WorkspaceView.tsx` / 登入導引 / 遠端工具安裝 / `launch-command.ts`；T0957：`mouse-tracking-reset.ts` / `pty-replay.ts` / `TerminalPanel.tsx`），`CLAUDE.md` 可能都動 → 依完成順序合併。
- **相關**：T0951 / T0950 / T0955 / BUG-231

---

### D452 2026-11-27 22:37 — U-45：A → T0955 驅動合併；U-46：A → 刪除已合併分支

- **使用者**：`U-45：A`、`U-46：A`。兩筆移除。
- **合併（模式 ①，塔台直接做）**：五條判準成立 → 整合 worktree `ct-merge/T0955` 自 `4ab9a8b1` `--no-ff` → `dd0898c3`（parent1 `4ab9a8b1` = 當下 `main`、parent2 `7b8c9f0c` = validated head），產品樹與 validated head 相同 → `main` ff 到 `dd0898c3`；整合 worktree detach；T0955 worktree 移除。
- **分支清理**：`git branch -d` 刪除 `ct/T0946`、`T0947`、`T0949`、`T0950`、`T0951`、`T0955`、`ct-merge/T0946`、`T0948`、`T0952`、`T0953`、`T0954`、`T0955`（全部已合併，沒有被拒）。更早的 `ct/T0940`–`T0945`、`ct-merge/T0940` / `T0942` / `T0944` / `T0945` 不在本次範圍，保留。
- **相關**：T0955 / D451

---

### D451 2026-11-27 22:35 — T0955 全 PASS → A-19–A-23 結案、BUG-228–231 CLOSED

- **回報**：T0955 DONE（`ct/T0955` `7b8c9f0c`，只新增 `e2e/manual/t0955-v081-acceptance.ts`、`t0955-fake-claude.cs`、`t0955-fake-claude.mjs` 與 README 一節）。受測：`v0.8.1-pre.1` win zip（release digest `695a2003…` 相符、版號相符）；隔離實例＋Settings system runtime 指向編譯的假 `claude.exe`、Shell `git-bash`。正式執行 `run-20261127-223159`（另 2 次重跑同樣全 PASS）：A-19 PASS（argv 最後 `/control-tower`、`MSYS2_ARG_CONV_EXCL` 前置、`[T0946]` log）；A-20 PASS（alt＋`any` 追蹤下 ⏻ 期間移動滑鼠＋鍵入 `abc`：新 claude argv 完整、stdin = `abc`、無 `35;…M`，`reset: before-new-pty` 與 `input before the launch command … sent after it` log）；A-23 PASS（`alt screen left` log、normal buffer、標記行捲得到、游標看得到）；A-21 PASS（保留 Terminal Server 重開「保留」：同一假 claude pid、`[tower-role] restored`、`bat_whoami` role=tower / 契約 2）；A-22 PASS（「重新開始」新 claude 帶 `/control-tower`、`not restored` log）；反例兩項 PASS。隔離：安裝版 BAT 相關 pid 集合前後相同、`~/.claude` / `~/.codex` 1195 檔合併雜湊相同、自己的程序與 runtime userData 全清。
- **處置**：A-19–A-23 移除（自動化驗收取代實機，使用者 D450 指示）；BUG-228 / 229 / 230 / 231 → CLOSED（交付版已驗，R-G003）；T0950 PASS；熱區未結 BUG 0。`--close-worker T0955 --worktree keep` exit 0。
- **後續**：T0955 驅動判準五條成立（`main` 只多 `_ct-workorders/**`、validated = head、4 檔都在 `e2e/manual/`、無衝突、乾淨）→ 合併等 U-45（斷點 E）；已合併分支清理等 U-46。
- **相關**：T0955 / D450 / BUG-228–231 / T0950

---

### D449 2026-11-27 22:03 — `v0.8.1-pre.1` 已發佈、發 A-19–A-23

- **CI**：`pre-release.yml -f version=0.8.1-pre.1` run `46009069879`，12 個 job 全綠（prepare / typecheck / tests / 3 server-bundle / manifest / 3 build / release）。Release `v0.8.1-pre.1`（prerelease，2026-11-27 14:01:35Z，target `da669499`）：exe 369 / zip 548 / AppImage 365 / dmg 394 MiB；`server-bundle-v0.8.1-pre.1` 7 assets。
- **更版重點**：`gh release edit --notes-file` 寫入並比對（只差結尾空行）；含〈歡迎協助測試〉（BUG-231 改了 codex 等 agent 分頁的啟動命令寫入）。
- **三文件**：`CHANGELOG.md`（`[0.8.1-pre.1]`）、`release-note.md`（最上方）、`README.md`（版本對照表：Git Bash 註記、新增「接回後還原塔台宣告」一列）；`package.json` / lock 版號同步 `0.8.1-pre.1`。
- **NSIS 重裝驗收**：本版不需要（未改安裝程式路徑），直接以 .exe 安裝即可。
- **待驗收**：A-19（BUG-228）、A-20（BUG-229 / 231）、A-21（BUG-230）、A-22（可選，重新開始）、A-23（T0950）。
- **相關**：D448 / BUG-228–231 / T0950

---

### D448 2026-11-27 21:39 — U-43：A → T0954 ff、BUG-231 FIXED；U-44：A → push、發 `0.8.1-pre.1`

- **使用者**：`U-43：A`、`U-44：A`。兩筆移除。
- **合併**：第 5 步 `main` 只多 `_ct-workorders/**` → 整合分支再合併後 ff；`main` = `14ae45a9`；整合 worktree detach；T0951 worktree 移除；分支 `ct/T0946`–`ct/T0951`、`ct-merge/T0946` / `T0948` / `T0952` / `T0953` / `T0954` 保留到使用者同意刪除。
- **BUG-231**：FIXING → FIXED（待發版實機驗收）。
- **發版前檢查**：`.private/` 去識別化 9 組全部 0 筆（含推送範圍的 commit 訊息）；金鑰樣式在推送範圍新增行 0 筆（全樹命中的都是已推送的既有測試假值 `batcap.*` 與舊紀錄裡的 T0811 測試假值）。NSIS 重裝驗收：本批未改安裝程式 / holder / quit 路徑，不需要。
- **版號**：D425 後的版號線 `0.8.1-pre.N` → `0.8.1-pre.1`（顯式指定，L123）。
- **本版內容**：BUG-228（T0946）、BUG-229（T0947）、BUG-230（T0949）、BUG-231（T0951）、T0950。
- **相關**：T0954 / T0951 / BUG-228–231 / T0950 / D447

---

### D447 2026-11-27 21:37 — T0954 收單、斷點 E（U-43）、發版（U-44）

- **回報**：T0954 DONE。`ct-merge/T0954` merge commit `5661128d`（parent1 `a86b2325` = base、parent2 `f975ef45` = `ct/T0951`）；`CLAUDE.md`、`electron/pty-manager.ts`、`src/lib/pty-replay.ts` 自動合併無衝突、各方改動都在；樹比對 17 檔與 T0951 逐行相同、範圍外無。驗收在 merge commit：typecheck 0 / 0、vite build 0、`test:unit` 9397 passed / 41 skipped（522 files）。
- **SHA 比對**：第 1–3 步成立；第 5 步：`main` 自 base 起只多 `_ct-workorders/**`。
- **收單**：`--close-worker T0954 --delay-ms 10000` exit 0。非 yolo → 斷點 E，發 U-43；本批合併完 → 發 U-44（push `main` 並發 `0.8.1-pre.1`）。NSIS 重裝驗收判斷：本批未改安裝程式 / holder / quit 路徑，不需要。
- **相關**：T0954 / T0951 / BUG-231

---

### D446 2026-11-27 21:33 — U-42：A → T0953 ff；派 T0954

- **使用者**：`U-42：A`。U-42 移除。
- **SHA 比對**：第 5 步：`main` 自 base 起只多 `_ct-workorders/**` → 整合分支再合併 `main` 後 ff；`main` = `a86b2325`（第 4 步）；整合 worktree 已 detach。
- **清理**：`git worktree remove` T0950 成功；分支 `ct/T0950`、`ct-merge/T0953` 保留到使用者同意刪除。T0950 是 feature（無 BUG），待發版實機驗收。
- **T0954**：T0951 合併工單（判準 1 不成立：`main` 多了 T0949 / T0950，`pty-manager.ts`、`pty-replay.ts`、`CLAUDE.md` 兩邊都改；`merge-tree` 無衝突），base `a86b2325`。本批最後一張合併。
- **相關**：T0953 / T0950 / T0951 / T0954 / D445

---

### D445 2026-11-27 21:31 — T0953 收單、斷點 E（U-42）

- **回報**：T0953 DONE。`ct-merge/T0953` merge commit `d0430668`（parent1 `2059de7e` = base、parent2 `cbc3175c` = `ct/T0950`），無衝突；樹比對正好 T0950 的 7 檔、範圍外無。驗收在 merge commit：typecheck 0 / 0、vite build 0、`test:unit` 9368 passed / 41 skipped（520 files）。
- **SHA 比對**：第 1–3 步成立；第 5 步：`main` 自 base 起只多 `_ct-workorders/**`。
- **預檢**：`merge-tree ct-merge/T0953 ct/T0951` 無衝突（兩邊都改 `pty-replay.ts`）。
- **收單**：`--close-worker T0953 --delay-ms 10000` exit 0。非 yolo → 斷點 E，發 U-42。
- **相關**：T0953 / T0950 / T0951

---

### D444 2026-11-27 21:30 — T0951 收單、合併排在 T0953 之後

- **回報**：T0951 DONE，`ct/T0951` `f975ef45`（= validated_sha），base `18d0a229`。查證：renderer 有 11 處「create 後 500 ms 寫啟動命令」，6 條路徑（claude-cli 新開 / ⏻ / 還原 / 恢復、codex 等還原、預設 agent、「+」新增、其他 agent ⏻、codex 恢復）。做法：共用 BUG-151 的主行程保留（`PtyManager.holdInputForLaunch` / `writeLaunchCommand` / `releaseLaunchHold`，同一個 `dispatchInputHolds`）；`pty:create` / `pty:restart` 帶 `holdInputUntilLaunch` 在同一 tick 開始保留；renderer `sendLaunchCommand`（`src/lib/launch-command.ts`）經新 proxied channel `pty:launch-command`（不進 `HELPER_CHANNEL_ROLES`、拒 `ctx.helper`；舊 bat-server fallback `pty:write`）；逾時 15 s、上限 64 KiB，到了照原樣依序寫出不丟。`test:unit` 9357 passed / 47 skipped（520 files）、vite build 0、typecheck 0 / 0。
- **塔台判讀**：`affects_files` 外的 `electron/remote/protocol.ts`、`path-aware-channels.ts`、兩個型別檔是新 channel 的必要登記與宣告、無邏輯，工單已預期可能新增 IPC → 接受。第一次完整 `test:unit` 在 `50528bf9` 有 2 個 source guard 失敗，修正後最終 head 第一次全綠，據實記錄。
- **後續建議（未開單）**：登入導引分頁（`openClaudeLoginTerminal`）與遠端工具安裝（`useRemoteToolInstall`）同一時間窗。
- **收單**：`--close-worker T0951 --delay-ms 10000 --worktree keep` exit 0。
- **合併**：整合 worktree 正由 T0953 使用 → 等 T0953 ff 後派合併工單（與 T0950 都改 `pty-replay.ts`，屆時先試合併）。對目前 `main`（含 T0949 的 `pty-manager.ts`）`merge-tree` 無衝突。
- **相關**：T0951 / BUG-231 / BUG-151 / T0953

---

### D443 2026-11-27 21:28 — T0951 Q-1：A（改 T0944 source guard 的兩個斷言）

- **提問**（結構化通道，`q-efd3628e…`，blocking）：T0951 把 11 處 renderer 啟動命令寫入改經共用的 `sendLaunchCommand`，與 T0944 的 source guard（`tower-launch-prompt.test.ts`「one launch write only」，數 `pty.write(` = 1、比對字面值）必然衝突；完整 `test:unit` 只剩這 1 個失敗。
- **塔台答**：A —— 計數改成 `sendLaunchCommand(` = 1、字面值改成 `sendLaunchCommand(terminalId, cmd + '\r')`；第三個斷言（prompt 不另外打字）不動。理由：guard 的意圖是「啟動命令只寫一次、`/control-tower` 不分開打」，換寫入函式不改意圖，屬範圍內；B 只為保留字面值而多一個 fallback 參數。`bat-terminal.mjs --answer --choice 1` exit 0；回報區寫明改了這個測試與理由。
- **相關**：T0951 / BUG-231 / T0944 / T0953（同時派工）

---

### D442 2026-11-27 21:26 — U-41：A → T0952 ff、BUG-230 FIXED；派 T0953

- **使用者**：`U-41：A`。U-41 移除。
- **SHA 比對**：第 5 步：`main` 自 base 起只多 `_ct-workorders/**` → 整合分支再合併 `main` 後 ff；`main` = `2059de7e`（第 4 步）；整合 worktree 已 detach。
- **清理**：`git worktree remove` T0949 成功（未加 `--force`）；分支 `ct/T0949`、`ct-merge/T0952` 保留到使用者同意刪除。
- **BUG-230**：FIXING → FIXED（待發版實機驗收）。
- **T0953**：T0950 合併工單（判準 1 不成立：`main` 多了 T0949 的 `CLAUDE.md` 等；`merge-tree` 無衝突），base `2059de7e`。
- **相關**：T0952 / T0949 / BUG-230 / T0950 / T0953 / D441

---

### D441 2026-11-27 21:24 — T0952 收單、斷點 E（U-41）

- **回報**：T0952 DONE。`ct-merge/T0952` merge commit `23d124dc`（parent1 `5e2e58b6` = base、parent2 `073dbaa1` = `ct/T0949`），`CLAUDE.md` 自動合併無衝突、T0946 / T0947 / T0949 三處都在；樹比對正好 T0949 的 6 檔、範圍外無。驗收在 merge commit：typecheck 0 / 0、vite build 0、`test:unit` 9350 passed / 41 skipped（519 files）。
- **SHA 比對**：第 1–3 步成立；第 5 步：`main` 自 base 起只多 `_ct-workorders/**`。
- **收單**：`--close-worker T0952 --delay-ms 10000` exit 0。非 yolo → 斷點 E，發 U-41。
- **相關**：T0952 / T0949 / BUG-230

---

### D440 2026-11-27 21:22 — T0950 收單、合併排在 T0952 之後

- **回報**：T0950 DONE，`ct/T0950` `cbc3175c`（= validated_sha），base `18d0a229`（已含 T0947）。⏻ / 恢復時新 PTY spawn 後（`new-pty-spawned`，不在 `before-new-pty`：那時舊程式還在畫）若 xterm 仍在 alt buffer，就在本機 xterm 寫 `?1049l`；唯一實作 `leaveLeftoverAltScreen`（`src/lib/mouse-tracking-reset.ts`），接在 `pty-replay.ts` 兩處；CLAUDE.md T0672「不自動離開 alt screen」補例外。`test:unit` 9346 passed / 47 skipped（519 files）、vite build 0、typecheck 0；未改 `electron/**`。
- **後續建議（未開單）**：`?1049l` 不還原 DECTCEM，⏻ 後游標可能仍隱藏（WSL / SSH / macOS / Linux 較可能），待實機確認再決定；bracketed paste / focus 回報 / DECCKM 殘留影響小，不處理。
- **收單**：`--close-worker T0950 --delay-ms 10000 --worktree keep` exit 0。
- **合併**：此刻判準 1 成立（base 之後 `main` 只多 `_ct-workorders/**`），但整合 worktree 正由 T0952 使用（`ct-merge/T0952`），不能同時做 → 等 T0952 ff 後再判斷（屆時 `main` 多了 T0949 的 `CLAUDE.md` 等，判準 1 不成立 → 合併工單）。
- **相關**：T0950 / T0952 / T0947 / D438

---

### D439 2026-11-27 21:20 — T0949 收單、派合併工單 T0952

- **回報**：T0949 DONE，`ct/T0949` `073dbaa1`（= validated_sha），base `451bbba9`。根因成立（宣告只在 `PtyInstance`，接回時 `handleReplayList` 建的 instance 沒有宣告欄位；「保留」與 holder 自動接回同一路徑）。做法：主行程存檔 `<userData>/tower-roles.json`（比照 `claude-sessions.json`，不含權杖），存宣告時的 pid；接回時 Terminal Server 清單的 pid 等於存檔 pid 且本行程未再宣告才還原，並送 `role-changed`；視窗 `did-finish-load` 時補送（附帶：View→Reload 後也拿得回塔台）。唯一實作 `decideTowerRoleRestore` / `TowerRolePersistence`（`electron/terminal-role.ts`）。`--set-role` 契約不變、hooks 不還原、headless 不存檔。`test:unit` 9325 passed / 46 skipped（518 files）、vite build 0、typecheck 0 / 0。
- **塔台判讀**：Worker 指出工單寫「⏻ / recovery 一律照舊清除」與既有行為（同一行程內 ⏻ / recovery 保留宣告，T0565 / T0903）不同，依「照舊」沒改既有行為、只確保這些不在 BAT 重開時還原 —— 判定正確，不另開單。已知限制：從 `v0.8.0` 升上來的第一次接回沒有存檔。
- **收單**：`--close-worker T0949 --delay-ms 10000 --worktree keep` exit 0。
- **合併**：`main` 自 base 起併入 T0947 產品檔（`CLAUDE.md` 兩邊都改），判準 1 不成立 → 派合併工單 T0952（base `5e2e58b6`；`merge-tree` 試合併無衝突）。
- **相關**：T0949 / T0952 / BUG-230

---

### D438 2026-11-27 21:13 — T0947 兩項後續建議開單：T0950、BUG-231 / T0951

- **使用者**：「建議了兩件事開單」。
- **T0950**（feature，P3）：⏻ / 恢復時，新 PTY 開始前若 xterm 仍在 alt buffer 就在本機 xterm 離開（只寫 xterm、不寫 PTY）；T0672「不自動離開 alt screen」的規則在 ⏻ 時加例外（舊程式已結束，理由不成立），CLAUDE.md 同步。
- **BUG-231**（low，直接 FIXING）／**T0951**：⏻ 後啟動命令寫入前（約 500 ms）使用者打的字移到命令之後，語意比照 BUG-151 `holdInputForDispatch`，盡量共用既有實作；輸入不得遺失、順序不變。
- **派工**：兩張都 worktree、yolo，與 T0949 並行；`affects_files` 重疊（`pty-replay.ts`、`WorkspaceView.tsx`、`CLAUDE.md`；T0951 與 T0949 可能都動 `electron/pty-manager.ts`）→ 依完成順序逐張合併，後到的走合併工單。
- **相關**：T0947 / T0950 / T0951 / BUG-231 / BUG-229 / BUG-151 / T0672

---

### D437 2026-11-27 21:09 — U-40：A → T0948 ff 進 `main`、BUG-229 FIXED

- **使用者**：`U-40：A`。U-40 移除。
- **SHA 比對**：第 5 步：`main` 自 base 起只多 `_ct-workorders/**` → 整合分支再 `--no-ff` 合併 `main` 後 ff；`main` = `ct-merge/T0948` = `dc37842c`（第 4 步）；整合 worktree 已 `switch --detach`。
- **清理**：`git worktree remove` T0947 成功（乾淨、未加 `--force`）；分支 `ct/T0947`、`ct-merge/T0948` 保留到使用者同意刪除。
- **BUG-229**：FIXING → FIXED（待發版實機驗收）。
- **相關**：T0948 / T0947 / BUG-229 / D436

---

### D436 2026-11-27 21:08 — T0948 收單、斷點 E（U-40）

- **回報**：T0948 DONE。`ct-merge/T0948` merge commit `9f5cc1ee`（parent1 `e1c1476e` = base、parent2 `6e58f168` = `ct/T0947`），`CLAUDE.md` / `WorkspaceView.tsx` 自動合併無衝突、T0946 與 T0947 改動都在；樹比對正好 T0947 的 8 檔、範圍外無。驗收在 merge commit：typecheck 0 / 0、vite build 0、`test:unit` 9334 passed / 41 skipped（518 files）。
- **SHA 比對**：第 1–3 步成立；第 5 步：`main` 自 base 起只多 `_ct-workorders/**`，ff 前在整合分支再合併 `main` 一次。
- **收單**：`--close-worker T0948 --delay-ms 10000` exit 0。非 yolo → 斷點 E，發 U-40。
- **相關**：T0948 / T0947 / BUG-229

---

### D435 2026-11-27 21:05 — U-39：A → BUG-230 FIXING、T0949

- **使用者**：`U-39：A`（現在派，併進這一批一起發版）。U-39 移除。
- **BUG-230**：OPEN → FIXING。
- **T0949**：worktree、yolo。同一個 PTY 程序接回時，還原最後一次 `--set-role` 宣告（角色、模式、契約）並送 `role-changed`；⏻ / 新 PTY / 重新開始 / recovery / 關分頁照舊清除；宣告只來自 BAT 自己存的資料；`--set-role` 契約逐字不變；hooks 狀態不還原；headless 不變。存放位置由 Worker 查證後選。
- **相關**：BUG-230 / T0949 / D434

---

### D434 2026-11-27 21:04 — A-18 回報 → BUG-230、U-39

- **使用者**：BAT 重開後終端分頁有接回，但待辦分頁顯示「沒有已宣告的塔台分頁」、回答送不出去，必須自己再執行 `/control-tower`（截圖）。
- **判讀**：A-18 的「保留／接回時不重送任何東西」符合預期（claude 程序存活、對話不中斷）；「重新開始」那條路這次沒走到。新發現：`--set-role` 的宣告（角色、模式、契約 v2）不持久化，接回後消失 → 開 BUG-230（medium，OPEN）。塔台 21:03 重送 `--set-role tower --bat-contract 2 --mode on` exit 0，宣告恢復。
- **處置**：A-18 移除；「重新開始」與「保留」兩條路併入發版後的重驗 A-n。發 U-39（BUG-230 要不要併進這一批）。
- **相關**：BUG-230 / T0944 / T0562 / T0903 / PLAN-065

---

### D433 2026-11-27 21:03 — T0947 收單、派合併工單 T0948

- **回報**：T0947 DONE，`ct/T0947` `6e58f168`（= validated_sha），base `48f4dc98`。三點根因皆查證：① ⏻ 不重新掛載 xterm、被強制結束的 claude 沒送 DECRST，追蹤殘留；② `createPtyThenLaunch` 在 `pty:create` 後 500 ms 才寫命令，期間的回報進了新 bash 的輸入列（ConPTY＋Git Bash 實測重現）；③ `MouseReportEchoDetector` 沒壞，是 shell 啟動中回顯晚於 500 ms 時間窗。做法：新 PTY 在同一 xterm 開始前後，追蹤還開著就只在本機 xterm 寫重設（`resetLeftoverMouseTracking`，`src/lib/mouse-tracking-reset.ts`），不寫 PTY、執行中的回報逐位元不變。`test:unit` 9293 passed / 42 skipped（517 files）、vite build 0、typecheck 0；未改 `electron/**`。
- **後續建議（未開單）**：⏻ 時一併離開 claude 留下的 alt screen；⏻ 期間使用者自己打的字仍在命令前面（比照 BUG-151 `holdInputForDispatch`）。
- **收單**：`--close-worker T0947 --delay-ms 10000 --worktree keep` exit 0。
- **合併**：`main` 自 base 起併入 T0946 產品檔（`CLAUDE.md`、`WorkspaceView.tsx` 兩邊都改），判準 1 不成立 → 派合併工單 T0948（模式 ① 由 Worker 在整合 worktree 做、重跑完整驗收；塔台 `merge-tree` 試合併無衝突），base `e1c1476e`。
- **相關**：T0947 / T0948 / BUG-229 / T0946

---

### D432 2026-11-27 21:00 — U-38：A → T0946 ff 進 `main`、BUG-228 FIXED

- **使用者**：`U-38：A`。U-38 移除、T0946 `waiting_user` 清掉。
- **SHA 比對**：第 5 步：ff 前 `main` 又前進一個塔台記帳 commit（`4afe27f6`，只有 `_ct-workorders/**`）→ 整合分支再 `--no-ff` 合併 `main` 一次後 ff；`main` = `ct-merge/T0946` = `773fe35c`（第 4 步）。整合 worktree 已 `switch --detach`。
- **清理**：`git worktree remove` T0946（未加 `--force`，乾淨）成功；分支 `ct/T0946`、`ct-merge/T0946` 保留到使用者同意刪除。Worker 分頁 `fc4c1c73…` 由使用者手動關（`--close-worker` NOT_FOUND）。
- **BUG-228**：FIXING → FIXED（合併進 `main`，待發版實機驗收，A-15 / A-16 重驗）。
- **相關**：T0946 / BUG-228 / D431

---

### D431 2026-11-27 20:59 — T0946 收單、模式 ① 合併、斷點 E（U-38）

- **回報**：T0946 DONE，`ct/T0946` `75525d6a`（= validated_sha），base `ef1cb828`。根因實測成立（Git Bash／MSYS 把以 `/` 開頭的參數改寫成 Windows 路徑，與引號無關）；做法：Git Bash 塔台分頁的啟動命令前加只對該次命令生效的 `MSYS2_ARG_CONV_EXCL="/control-tower${MSYS2_ARG_CONV_EXCL:+;…}"`（`isWindowsMsysShell` / `msysArgConvExclusionPrefix` / `towerLaunchCommandPrefix`），不改 PTY env；helper 派工不受影響（`bat-terminal.mjs` 一律在 `customEnv` 帶 `MSYS_NO_PATHCONV=1`，BUG-075 / T0341），所以過去 Worker 正常。`test:unit` 9308 passed / 47 skipped（517 files）、vite build 0、typecheck 0 / 0。
- **通知**：Worker `bat-notify` → `pty-not-found`（派工時的塔台分頁 `82f1e7f0…` 已不在），使用者轉告「T0946 完成」。`--close-worker T0946` exit 3 NOT_FOUND（擁有者塔台已不在）→ Worker 分頁請使用者手動關。
- **合併**：五條判準成立（`main` 只在 `_ct-workorders/**` 前進、validated = head、7 個變更檔都在 `affects_files`、`merge-tree` 無衝突、worktree 與主 checkout 乾淨）→ 模式 ①：整合 worktree `ct-merge/T0946` `--no-ff` → `8595cfd8`（parent1 `aa26f154` = 當下 `main`、parent2 `75525d6a`），產品樹與 validated head 相同。非 yolo → 斷點 E，發 U-38。
- **相關**：T0946 / BUG-228 / D428

---

### D429 2026-11-27 20:47 — A-16 失敗 → BUG-229、U-37

- **使用者**：`A-16 失敗`，附截圖。A-16 移除。
- **截圖**（塔台分頁 `82f1e7f0…`，Git Bash／UCRT64）：⏻ 後新 shell 的第一行是 `35;77;25M…;22M` 接著 claude 啟動命令（命令本身含 `/control-tower`），bash 以 `;` 切開逐段 `command not found`，最後 `22MC:\…\claude.exe: No such file or directory`，claude 沒有啟動；之後提示列仍持續出現 `35;x;yM`。判斷為 SGR 滑鼠移動回報：舊 claude 的滑鼠追蹤在 ⏻ 後沒關，回報在命令寫入前進了 bash 輸入列（推測，待 Worker 確認）。這是 BUG-228 之外的另一個問題：就算 BUG-228 修好，這次 claude 也沒啟動。
- **處置**：開 BUG-229（medium，OPEN）；發 U-37（何時派修正單）。A-18 保留（BAT 重開後是新的 xterm，預期不受 BUG-229 影響，仍受 BUG-228 影響）。
- **附帶**：T0946 Worker 的塔台仍是 `82f1e7f0…`（現為 bash），完成通知會打進那個 bash；本 session（`c2f1a2e3…`）請使用者轉告完成。
- **相關**：BUG-229 / BUG-228 / T0944 / T0946 / BUG-166（T0672 `MouseReportEchoDetector`）/ BUG-151（`holdInputForDispatch`）

---

### D427 2026-11-27 20:41 — A-15 / A-17 回報

- **A-17：完成**：一般「Claude CLI」分頁不帶 `/control-tower`，回歸通過，移除。
- **A-15：完成**，但塔台複查與回報不符：本 session（「以塔台開啟 Claude」開的分頁，`bat_whoami` `claudeSessionName` = `better-agent-terminal · Tower`）收到的第一則使用者訊息是 `C:/Program Files/Git/control-tower`，不是 `/control-tower`。`C:/Program Files/Git/` 是 Git Bash（MSYS）的根目錄，判斷是分頁 shell 為 Git Bash 時，MSYS 把以 `/` 開頭的參數當成 POSIX 路徑轉成 Windows 路徑後才交給 `claude.exe`（推測，待 Worker 確認）。claude 因此沒有執行 slash command，只是把它當一般文字；本次塔台能進入，是模型從路徑字尾猜出意圖、自己載入 skill。
- **處置**：依 CT v6.1.1 規則（回報與實況不符）移除 A-15，發 U-36（`tower-question`：開 BUG 追查 / 只重驗 / 不處理）。A-16（⏻ 重啟）與 A-18 走同一段參數組裝，預期同樣受影響，保留待驗。
- **未查**：helper 派工的 `/ct-exec`（同樣經 `quoteArgForShell`）在 Git Bash 分頁是否也被改寫；以前的 Worker 都正常，可能是派工落點的 shell 不同。
- **相關**：T0944 / D421 / D426

---

### D426 2026-11-27 20:39 — `v0.8.0` 驗收案例

- **使用者**：「已更版，產生驗收案例」（BAT `0.8.0`）。
- **案例**（`user_actions`，ref T0944，取自 T0944〈待實機〉）：A-15 新開塔台分頁自動進入塔台；A-16 ⏻ 重啟同樣帶入；A-17 一般 Claude CLI 不帶（回歸）；A-18（可選）BAT 重開「重新開始」帶入、「保留」不重送。
- **注意**：A-15 會在該工作區啟動一個真的塔台（宣告角色、寫 `_tower-state.md`），請用測試用工作區，不要在本專案開第二個塔台。resume 不帶（T0944〈待實機〉4）需要 Terminal Server recovery，無法刻意重現，不列案例。
- **相關**：T0944 / D425

---
