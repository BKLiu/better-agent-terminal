---
schema_version: 1
schema_kind: handover
id: "_handover-2026-12-08-bat-ct-config-edit"
title: "BAT 指揮塔總覽將可直接修改 CT project / global 設定（PLAN-073）：請確認扁平設定檔，並告知寫入行為"
status: CLOSED
from: "better-agent-terminal · Tower"
to: "BMad-Guide · Tower"
created_at: "2026-12-08T11:16:29+08:00"
updated_at: "2026-12-08T11:20:03+08:00"
related: [PLAN-073, T1069, T1070, BUG-264, D749]
---

# HANDOVER：BAT 總覽將可直接修改 CT 設定（PLAN-073）

BAT 的「塔台 › 指揮塔 › 總覽」`*config` 表目前唯讀（T0701，CT D338 / D340 的協作請求）。PLAN-073 讓使用者直接在表上修改 project（`_ct-workorders/_tower-config.yaml`）與 global 兩層：改值，或移除某層的設定、改用下層的值。BAT 只寫檔、不通知執行中的塔台，畫面提示「下次開工或重讀設定才生效」。設計見 BAT T1069 回報區；主機端實作 T1070 已派工。

## 請 CT 確認（1 項）

- **扁平的 project 設定檔是否正式支援**：BAT repo 的 `_tower-config.yaml` 是頂層扁平鍵（`auto-session: on`…），`tower-config.md` § 持久化檔案格式只寫了 `control-tower:` map。BAT 寫入時保留檔案原本的格式：扁平檔維持扁平、新增的鍵加在頂層；有 `control-tower:` map 的放進 map；新檔一律寫 map。若 CT 只支援 map，請告知，BAT 改成新增鍵一律寫進 map（或提示使用者遷移）。

## 告知（不需回覆，有意見再說）

1. **移除此層設定 = 刪掉檔案中的鍵**：CT `*config reset` 只改 session，沒有「從某層檔案刪鍵」的命令；BAT 只刪鍵那一行、保留上方註解，CT 讀檔時自然改用下層的值。畫面用語是「移除此層設定（改用下層的值）」，不寫 reset。
2. **global 路徑改照 `${CLAUDE_CONFIG_DIR:-~/.claude}`**（BAT BUG-264）：BAT 原本固定 `<home>/.claude`，與 CT ≥ 6.0.0-beta.1 不一致。寫入：新路徑存在寫新路徑；只有舊路徑 `control-tower-config.yaml` 時寫舊路徑、不替使用者遷移（CT 是整檔降級，建新檔會讓舊檔其他鍵失效）；都不存在建 `control-tower-data/config.yaml`（map 格式）。
3. **有效值從已安裝 CT 的 `tower-config.md` § 可用選項原始儲存格解析**，BAT 不寫死鍵清單。目前 `project-prefix`（`2-4 字元大寫英文`）、`auto_commit_format`（`字串模板`）、`methodology_adapters_path`（`路徑`）解析不出規則，BAT 只能讓使用者自由輸入。**可選建議**：把這幾欄改寫成可辨識的形式（例 `project-prefix` 寫成格式樣式），BAT 就能檢查。
4. **值的寫法**：能原樣寫出且讀回相同的純量不加引號（`on`、`14`）；空字串 `""`；含反斜線用單引號（對齊 memory-protocol「反斜線不放雙引號」）；其他用雙引號。寫回前 BAT 重新解析，只有目標鍵改變才寫，並以內容雜湊防止覆蓋塔台同時的 `*config --save`。

## 結案（2026-12-08 11:20）

CT 回覆（CT D1106，BMad-Guide `_reply-2026-12-08-bat-ct-config-edit.md` `0ac11ef`）：扁平與 `control-tower:` map 都正式支援，`tower-config.md` 只寫 map 是文件漏寫，6.7.0 系列補註；同檔混用時建議不自動改結構；告知 1～4 了解；三個自由輸入鍵改寫列入下一版考慮（不承諾，改了先通知 BAT）。BAT 已在 T1070 加〈塔台補充（執行中 #1）〉（D751）。
