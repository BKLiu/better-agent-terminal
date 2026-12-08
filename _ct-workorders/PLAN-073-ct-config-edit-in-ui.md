---
schema_version: 1
schema_kind: plan
id: PLAN-073
title: "在指揮塔總覽直接調整 CT 設定（global / project 兩層），不必手改檔案或在塔台下 *config"
status: DONE
priority: medium
created_at: "2026-12-08T11:04:36+08:00"
updated_at: "2026-12-09T07:41:16+08:00"
completed_at: "2026-12-09T07:41:16+08:00"
links:
  source: "使用者 *plan（第一百五十三 session，附總覽 `*config` 表截圖）；U-144：B（D742）"
  related: [T0701, T0711, D184]
---

# PLAN-073 — 在指揮塔總覽直接調整 CT 設定

## 元資料

- **標題**：在指揮塔總覽直接調整 CT 設定（global / project 兩層）
- **狀態**：DONE（自動驗收 T1075 PASS（C1 改值 / 移除、C3 衝突、C4 本機 headless server 遠端寫入、BUG-264）；真 WSL / SSH 遠端無可拋棄環境、無法自動驗收，依使用者裁示 D776 結案（實機未驗，遇問題開 BUG）（D778））
- **優先級**：🟡 Medium（U-144：B，D742）
- **類型**：功能想法
- **建立時間**：2026-12-08 11:04 (UTC+8)

## 動機

「塔台 › 指揮塔 › 總覽」的 `*config` 表（T0701）列出每個鍵的生效值與來源（`project` / `global` / `預設`），但只能看。要改值得手動編輯 `_ct-workorders/_tower-config.yaml` 或 global config，或在塔台下 `*config <鍵> <值> --save project|global`。使用者希望直接在這張表上調整 global / project 兩層的值。

## 現況與限制（建立時查到的，研究時再核對）

- T0701 / D184 刻意規定總覽 🔴 唯讀（`docs/agent-guide/ct-tower-overview.md`）：不寫 `_tower-config.yaml`、global config 或任何 CT 檔案。這張 PLAN 會改掉這一條，CLAUDE.md「指揮塔總覽」節與 docs 要一起改。
- 值的檢查：CT 的有效值定義在已安裝 CT 的 `references/tower-config.md` § 可用選項（總覽已讀這份當預設層）；BAT 寫入前應以同一份定義檢查，不自己寫死清單。
- 寫入格式：CT `*config --save` 的行為是讀現有檔、合併修改項、寫回（`tower-config.md` § 寫入行為）。本專案的 `_tower-config.yaml` 有大量註解，BAT 寫入要保留註解與其他鍵。
- global 路徑：CT 寫 `${CLAUDE_CONFIG_DIR:-~/.claude}/control-tower-data/config.yaml`；BAT 的 `ct:read-config-sources` 目前固定在 `homeDir` 底下（新路徑 → 舊路徑 `~/.claude/control-tower-config.yaml`）。設了 `CLAUDE_CONFIG_DIR` 時兩邊可能讀寫不同檔，要先核對。
- 遠端工作區：project 層經既有 `fs:*` proxied 路徑；global 層由視窗綁定的主機回答，寫入同樣要走 proxied channel，舊 bat-server 沒有 handler 時要停用編輯。
- session 層（塔台 session 內 `*config` 不加 `--save` 的值）BAT 看不到，總覽顯示的生效值不含它。
- 執行中的塔台在開工時已讀過設定，BAT 改檔後它不會自動知道（U-146）。

## 待決定（U-145～U-147，可在待辦分頁或終端回答）

- ~~**U-145 編輯範圍**~~ → **已決定 A**（D743）：project 與 global 兩層都能改值，也能移除某層的設定、改回繼承下層的值（對應 CT `*config reset`）。
- ~~**U-146 生效方式**~~ → **已決定 A**（D744）：BAT 只寫檔、不通知執行中的塔台；儲存後畫面提示下次開工或重讀才生效。不需要和 CT 訂新契約。
- ~~**U-147 下一步**~~ → **已決定 A**（D745）：開研究單 T1069。

## 拆單

- 研究單：T1069（設計＋盤點限制，提出實作拆單）。
- 實作單（U-149：A，依序、各自 worktree）：W1 = **T1070**（含 BUG-264）；W2 待 T1070 合併後開單。W1 主機端寫入與檢查（`src/lib/ct-config-edit.ts`、`ct:update-config`，含 global 路徑跟著 `CLAUDE_CONFIG_DIR`）→ W2 畫面與文件（編輯 Dialog、CLAUDE.md / docs 唯讀規則改寫）。
- 用語更正：CT `*config reset` 只改 session；BAT 的「移除此層設定」是刪掉檔案中的鍵，畫面寫「移除此層設定（改用下層的值）」。

## 進度紀錄

| 日期 | 事件 |
|---|---|
| 2026-12-08 | 開 PLAN（IDEA，medium；U-144：B，D742） |
| 2026-12-08 | U-145：A（D743）：project＋global，可改值也可移除該層設定 |
| 2026-12-08 | U-146：A（D744）：只寫檔＋畫面提示生效時機 |
| 2026-12-08 | U-147：A（D745）→ IN_PROGRESS，研究單 T1069 派工 |
| 2026-12-08 | T1069 DONE（`cc4f23f2`，D746）：逐行改寫＋重新解析驗證、proxied `ct:update-config`、雜湊比對；拆 W1 / W2；發現 global 路徑未跟 `CLAUDE_CONFIG_DIR`（U-148） |
| 2026-12-08 | U-148：A（BUG-264 併入 W1，D747）、U-149：A（W1 T1070 派工，D748）、U-150：A（通知 CT，D749） |
| 2026-12-08 | CT 確認扁平設定檔正式支援（CT D1106，D751） |
| 2026-12-08 | T1070 DONE（`ct/T1070` `b3e490f1`，D753）：`src/lib/ct-config-edit.ts`、proxied `ct:update-config`、BUG-264 FIXED；待合併（U-153）後派 W2 |
| 2026-12-08 | T1071 DONE（`ct/T1071` `fad27fb4`，D755）：總覽編輯 Dialog、i18n、CLAUDE.md / docs 唯讀規則改寫；待合併（U-154） |
| 2026-12-08 | U-154：A → T1071 合併回 `main`（D756）；實作完成，待 `0.8.2-pre.7` 發佈後實機驗收 |
| 2026-12-09 | 自動驗收 T1075 PASS（C1 改值 / 移除、C3 衝突、C4 本機 headless server 遠端寫入、BUG-264）；真 WSL / SSH 遠端無可拋棄環境、無法自動驗收，依使用者裁示 D776 結案（實機未驗，遇問題開 BUG）（D778） |
