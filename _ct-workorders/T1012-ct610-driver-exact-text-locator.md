---
schema_version: 1
schema_kind: workorder
id: T1012
title: "驗收驅動 `ct610-driver.ts` 的 `locatorFor` 加 `exact` 文字比對：巢狀選單不再命中父項目（T1004〈後續建議〉1）"
type: implementation
status: PENDING
repo: better-agent-terminal
priority: P3
sizing: S
created_at: "2026-11-30T06:56:25+08:00"
updated_at: "2026-11-30T06:56:25+08:00"
session_ids: []
depends_on: []
related:
  - "T1004 回報區第 85 行（原因分析）、〈後續建議〉1；BUG-243（NOT_A_DEFECT，D584）；T1002 / T1011（驅動的用法、隔離實例做法、`CT610_EXTRA_ENV` / `CT610_RUNTIME_ID`、從 Git Bash 啟動前 `unset ORIGINAL_PATH`）；D604"
affects_files:
  - e2e/manual/ct610-driver.ts
  - e2e/manual/ct610-ctl.mjs
  - _ct-workorders/T1012-ct610-driver-exact-text-locator.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不隔離：直接在主 checkout 的 `main` 上做，只 commit 本單 `affects_files`（`git add <明確路徑>`）；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。"
  - "🔴 修法（D604）：`locatorFor` 收新的選用參數 `exact`（op 欄位 `exact: true`）。`exact` 為真且有 `hasText` 時，只命中「元素自己的整段文字（去頭尾空白）等於 `hasText`」的元素（例：以頭尾錨定、允許前後空白的正則傳給 `filter({ hasText })`，`hasText` 先跳脫正則字元；或等效寫法）。父項目「終端 ▸」的文字含整個子選單，所以不再相符。🔴 沒帶 `exact` 時行為逐字不變（既有驗收腳本照舊）；所有呼叫 `locatorFor` 的 op（`driver.ts` 第 165–240 行一帶）都把 `op.exact` 傳進去。`ct610-ctl.mjs` 若有用法說明 / 參數轉送，一併補 `exact`。"
  - "🔴 驗證：① `ct610-driver.ts` 能被執行它的方式（`tsx` 等，照 T1002 / T1011 的啟動指令）載入、無語法錯誤；② 隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者正在用的安裝版 BAT 與它的 userData、不用預設 runtime）實測：開「+」選單 → 「終端 ▸」→ 以 `.thumbnail-add-menu-item` + `hasText: 'Git Bash'` 點擊，修正前（不帶 `exact`）重現 T1004 的行為（命中父項目、開全域 shell），帶 `exact: true` 開的是 Git Bash 分頁（看分頁標題或 shell）。主 checkout 的 node_modules 不完整，需要時先 `npm ci`、`npx vite build`。實測做不到時寫明原因，改以等效的 DOM 結構（父項目內含子選單）證明 `exact` 的命中結果，回報 PARTIAL 由塔台裁示。"
  - "🔴 不做：改產品程式（`src/`、`electron/`）、改選單 DOM / class、改其他 e2e spec、發版。e2e/manual 不在 vitest 收集範圍，本單不必新增 vitest 測試；`npm run typecheck` / `typecheck:electron` 不涵蓋 e2e/manual，不必跑。"
  - "🔴 公開 repo（D176）：不寫帳號、email、權杖、家目錄真實路徑（寫 `<使用者資料夾>`）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1012 — 驗收驅動 `locatorFor` 加 `exact` 文字比對

## 背景

T1004 查明 BUG-243（「終端 ▸ Git Bash」開成 pwsh）是驗收驅動的定位問題：`locatorFor`（`e2e/manual/ct610-driver.ts:132-135`）以 `filter({ hasText })` 加 `.first()` 定位，父項目 `.thumbnail-add-menu-item.has-submenu` 把子選單放在自己的 DOM 裡，文字也含「Git Bash」，所以先命中父項目。使用者要求修正（第一百四十三 session）。

## 範圍

- `locatorFor` 與所有呼叫它的 op 支援選用的 `exact`；`ct610-ctl.mjs` 的說明 / 轉送同步。
- 隔離實例實測修正前後對照。

## 不做

- 產品程式、選單 DOM、其他 spec、發版。

## 驗收

- [ ] 不帶 `exact` 行為不變；帶 `exact: true` 只比對整段文字
- [ ] 所有使用 `locatorFor` 的 op 都轉送 `exact`；ctl 說明同步
- [ ] 隔離實例實測：不帶 `exact` 命中父項目、帶 `exact` 開 Git Bash 分頁（證據）
- [ ] commit 只含 `affects_files`

---

## 回報區
