---
schema_version: 1
schema_kind: plan
id: PLAN-072
title: "Windows 關機後被中斷的 agent 分頁可一鍵恢復（關機時寫結束紀錄或啟動時由孤兒清理列出），並讓 wsl-keepalive 不把關機當成錯誤"
status: DONE
priority: medium
created_at: "2026-12-03T17:06:09+08:00"
updated_at: "2026-12-03T19:19:06+08:00"
completed_at: "2026-12-03T19:19:06+08:00"
links:
  source: "T1042 每週日誌清查〈改善計畫〉1＋4；使用者 U-126：A（D681）"
  related: [T1042, PLAN-067, PLAN-055, PLAN-063, PLAN-065, T0766, T0767, T0823, T0861]
---

# PLAN-072 — Windows 關機後被中斷的 agent 分頁可一鍵恢復

## 元資料

- **標題**：Windows 關機後被中斷的 agent 分頁可一鍵恢復
- **狀態**：DONE（`v0.8.2-pre.4` 實機重開機驗收 T1050 PASS，D696）
- **優先級**：🟡 Medium
- **類型**：功能／可靠度

## 動機

T1042（2026-12-03）發現：使用者每晚關機，BAT 沒有走 quit（沒有 flush-save、沒有 `[quit]` 紀錄），PTY holder 與所有 shell 跟著被系統結束。下次啟動同版本 → 只做孤兒清理，`[claude-session] dropped restored … (no surviving Terminal Server)`，claude session id 被丟掉；`detectUpgradeInterruption` 依設計把「同版只有孤兒」當成當機、不觸發，所以不顯示說明、也不列進「被中斷的 agent 分頁」（T0766 / T0767 的一鍵 resume 用不到）。11-25～12-02 每晚一次，是每天都走的路徑。原始碼沒有處理 Windows `session-end` / `WM_QUERYENDSESSION`（`git grep` 0 筆）。

同一路徑上：`[wsl-keepalive] holder … ended unexpectedly (exit code=1073807364)`（`0x40010004`，關機 / 登出時系統結束主控台程序）被記成 ERROR 並排程重啟（`electron/wsl-keepalive.ts:250`），讓日誌清查誤判。

## 方向（研究後擇一或組合）

- (a) 處理 Windows `session-end`（或 `WM_QUERYENDSESSION`），比照 `--installer-quit-request`（T0823）先寫一份結束紀錄（結束的 PTY、claude session id），下次啟動經 `InterruptedAgentsStore` 列出（新 `cause`，例如 `shutdown`）；也可順便 flush-save。需實機確認 Electron 45 在 Windows 關機時有沒有足夠時間寫檔。
- (b) 不處理關機訊息：啟動時孤兒清理若有上一個行程 `claude-sessions.json` 的項目，就列進被中斷清單（不再丟掉）。
- (c) wsl-keepalive：結束碼 `0x40010004` 降為一般紀錄、寫明 session ending、不排程重啟。

## 不變式（研究與實作都要守）

- 🔴 不自動 resume、不通知塔台（T0766 / T0823 原則）；恢復一律走既有一鍵路徑。
- 🔴 孤兒清理的順序（T0540 先殺樹）、Recovery（T0578）、server recovery（T0704）、升級接回（T0861）行為不變。
- session id 只在 main 記憶體與 `claude-sessions.json`，日誌只記前 8 碼。

## 拆單

- 研究單：T1043（方向評估＋ Electron 45 Windows 關機事件實測，唯讀＋隔離實例）。
- 實作單：T1046（(a)＋(b′)）、T1047（(c)），U-127：A（D685）。

## 進度紀錄

| 日期 | 事件 |
|---|---|
| 2026-12-03 | 開 PLAN（U-126：A，D681）；研究單 T1043 |
| 2026-12-03 | T1043 DONE（`c850ab35`，D684）：Electron 45 的 `session-end` 會廣播給所有視窗、handler 內同步寫檔可完成、之後程序立刻結束（flush-save 做不到）；holder / Terminal Server 收不到任何關機通知。推薦 (a) 關機結束紀錄＋(b′) 開機時間判斷＋(c) wsl-keepalive 結束碼，兩張實作單；12-03 17:15 的「意外重開」查證為電源鍵觸發的有序關機。拆單待使用者決定（U-127） |
| 2026-12-03 | U-127：A（D685）→ 實作單 T1046（(a) 關機結束紀錄＋(b′) 開機時間判斷，worktree）、T1047（(c) wsl-keepalive `0x40010004`，worktree），並行派工 |
| 2026-12-03 | T1047 DONE（`ct/T1047` `f92db4e7`，D687）：`0x40010004` → 一般 LOG＋30 s 後重啟；等 T1046 完成後一起合併 |
| 2026-12-03 | T1046 DONE（`ct/T1046` `c4c2719f`，D689）：`session-end` 結束紀錄＋開機時間判斷，toast / 對話框 / 縮圖顯示關機中斷（`cause: 'shutdown'`）；e2e 隔離實例送 `WM_ENDSESSION` 通過。合併工單 T1049（`ct/T1047`＋`ct/T1046`）；真實關機待下一版實機驗收 |
| 2026-12-03 | T1049 DONE → U-129：A，`main` ff 到 `8c7f0961`（D691）：#1 / #2 全部進 `main`；待下一版發佈後真實關機驗收，通過即 DONE |
| 2026-12-03 | `v0.8.2-pre.4` 發佈（D693）；交付版真實重開機驗收 T1050（A-37）：使用者案例 S1–S5′ 全部符合（toast 結束 3 個終端、3 個 agent 分頁、resume 接回，D695），日誌案例 S5 / S6 / S8 PASS（`[session-end] reasons=shutdown … result=written` → `[shutdown-interruption] detected: evidence=session-end ended-ptys=3 agent-tabs=3`，wsl-keepalive 一般等級 `0x40010004`）→ **DONE**（D696） |
