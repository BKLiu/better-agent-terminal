---
schema_version: 1
schema_kind: plan
id: PLAN-071
title: "支援 Google Antigravity CLI（agy）：P1 分頁 preset → P2 BAT plugin＋OSC 7501 狀態 → P3 CT Worker 派工 → P4 agy 當 CT 塔台；不內嵌"
status: IN_PROGRESS
priority: medium
created_at: "2026-11-29T14:26:33+08:00"
updated_at: "2026-11-29T14:26:33+08:00"
links:
  source: "使用者 2026-11-29 第一百四十二 session「評估 BAT 如何支援 Antigravity CLI」；研究 T0985；D529～D536"
  related: [T0985, T0986, "_handover-2026-11-29-agy-ct-support.md", "BMad-Guide _reply-2026-11-29-agy-ct-support.md（CT D943 / D944）"]
---

# PLAN-071 — 支援 Google Antigravity CLI（agy）

## 元資料

- **標題**：BAT 支援 agy（分頁、狀態偵測、CT Worker、CT 塔台）
- **狀態**：IN_PROGRESS
- **優先級**：🟡 Medium
- **類型**：功能

## 動機

Google 把 Gemini CLI 的個人使用移到 Antigravity CLI（`agy`）。T0985 研究確認 BAT 可以支援：agy 送 OSC 7501（`app=antigravity`），MCP 子程序與 hooks 繼承 env（權杖不必入檔），注入只能走 agy plugin 檔。CT 塔台同步支援 agy 當 Worker 與塔台（CT U-14：B，CT D944）。

## 使用者裁示（D536）

| 題 | 決定 |
|---|---|
| U-85 階段 | **C**：一路做到 P4 |
| U-86 派工信任對話框（P3） | **A**：派工以 `--settings` 只信任該次落點資料夾、不存檔，派工紀錄寫明 |
| U-87 agy 塔台回合訊息卡（P4） | **A**：只對契約 v2 塔台分頁解碼 OSC `done` 的 `msg`，收件即 `redactTerminalSecrets`、只在記憶體 |
| U-88 規則入口 | **A**：BAT 文件說明 agy 讀 `AGENTS.md` / `GEMINI.md`，repo / 使用者層要不要加入口由使用者決定 |
| 內嵌 | 塔台決定不內嵌（閉源、無再散佈授權、+235 MiB；D535） |

## 階段

| 階段 | 內容 | 工單 | 依賴 |
|---|---|---|---|
| P1 | 分頁 preset `antigravity-cli`、`--agent` alias、外部分頁標題、找不到 `agy` 的提示；實機看縮圖 / 右鍵 / 滾輪 | T0986 | — |
| P2 | BAT agy plugin（MCP＋`SessionStart` / `PreInvocation` / `Stop` hooks，使用者自選安裝）、OSC 7501 白名單＋Windows `AGY_CLI_OSC7501=on`、`--wait-started`、resume（`--conversation=<id>`）、`hooksStatus` | 待開（P1 後） | P1 |
| P3 | helper 派工 agy Worker（`-i`、`--dangerously-skip-permissions`、Git Bash 前綴、U-86 信任） | 待開 | P2、CT 端 skill 安裝 / 派工表 |
| P4 | agy 當 CT 塔台（`--set-role --agent` 顯示名、選單交接改看 OSC `kind=question`、U-87 回合訊息卡） | 待開 | P3、CT 研究單結論 |

## CT 協作

- HANDOVER `_handover-2026-11-29-agy-ct-support.md`（ACKNOWLEDGED）；CT 依 T0985〈CT 端事實清單〉開研究單，需要 BAT 配合的項目另發 HANDOVER。
