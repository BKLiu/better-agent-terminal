---
schema_version: 1
schema_kind: workorder
id: T1076
title: "自動驗收 C：IN_PROGRESS PLAN 的待實機項目盤點，能自動化的自動跑（PLAN-038 / 043 / 052 / 058 / 064 / 065）"
type: verification
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
isolation: worktree
created_at: "2026-12-09T07:20:09+08:00"
started_at: "2026-12-09T07:22:06+08:00"
updated_at: "2026-12-09T07:22:06+08:00"
depends_on: []
related:
  - "使用者裁示（D776，2026-12-09）：安排自動驗收；無法自動驗收的舊項目結案；遇到問題再回報"
  - "待實機項目來源：PLAN-038（T0836 回報區〈待實機驗收〉6 項）、PLAN-043（T0830 真 WSL install-bundle 中止與 keep-alive 關閉後閒置關機、T0840 精靈對拋棄式發行版從頭跑、T0841「改用 Mirrored 並重試」）、PLAN-052（Docker Desktop Windows / macOS 走精靈）、PLAN-058（T0819 回報區手動確認清單）、PLAN-064（T0827 回報區〈待實機驗收〉4 項）、PLAN-065（per-machine 未提權互動升級 UAC）"
  - "CI 驗收 workflow（只 `workflow_dispatch`、不發佈）：`linux-acceptance.yml`、`docker-acceptance.yml`、`macos-acceptance.yml`；文件 `docs/agent-guide/linux-ci-acceptance.md`、`docs/agent-guide/docker-remote.md`、`docs/agent-guide/packaging-release-checks.md`"
affects_files:
  - e2e/
  - scripts/__tests__/
  - _ct-workorders/T1076-verify-plan-pending-device-items.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 不改產品程式（`src/`、`electron/`、`scripts/*.mjs|js|cjs`、`build/`、`.github/workflows/`）；只可新增測試。發現產品問題 → 不修，回報區列證據，由塔台開 BUG。"
  - "🔴 可觸發的 GitHub workflow 只限 `linux-acceptance.yml`、`docker-acceptance.yml`、`macos-acceptance.yml`，以已發佈的 `0.8.2-pre.9` 為對象（`-f version=0.8.2-pre.9` 或該 workflow 規定的參數），每個最多跑 1 次（失敗時可重跑 1 次確認是否偶發）；所有 `gh` 指令帶 `-R gowerlin/better-agent-terminal`。🔴 不觸發 `pre-release.yml` / `release.yml` / `desktop-build.yml` / `windows-upgrade-acceptance.yml`，不 push、不建 tag / release。"
  - "🔴 不碰使用者正在用的 BAT；不在使用者既有的 WSL 發行版、Docker、SSH 主機上安裝或改動東西。WSL 只能用本單自己建立、用完刪除的拋棄式發行版（名稱帶 `bat-t1076-` 前綴），且只在現有 e2e / 腳本已支援這種作法時才做；否則 SKIP。不跑 NSIS 安裝程式、不要求 UAC。"
  - "🔴 回報區不貼權杖、使用者家目錄完整路徑（寫成 `<使用者資料夾>`）。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。做不出來的項目寫原因、標 SKIP，不卡整單；任一項目 FAIL 仍寫 `DONE`，在回報區標 FAIL。"
---

# T1076 — 自動驗收 C：PLAN 待實機項目

## 背景

使用者裁示（D776）：能自動驗收的自動驗收，無法自動驗收的由塔台結案，有問題才回報。六張 IN_PROGRESS 的 PLAN 實作早已完成，只剩實機驗收項目掛著。本單逐項盤點，能在本機隔離環境或 GitHub CI 自動跑的就跑，其餘標明「無法自動驗收」，塔台據此結案。T1074 / T1075 可能同時在本機跑隔離 e2e：本機案例失敗時先單獨重跑一次再判 FAIL。

## 任務

1. 讀六張 PLAN 與 `related` 列出的工單回報區，列出每個待實機項目（一項一列）。
2. 逐項分類並執行：
   - **CI 可驗**：例如 PLAN-064 缺字型提示（`linux-acceptance.yml` 在 22.04 / 24.04 是否涵蓋或可由既有 spec 驗到）、PLAN-052 bundle volume / 精靈原語（`docker-acceptance.yml`，Linux Docker；Docker Desktop Windows / macOS 本身不在 CI）。觸發、等結果、記 run id 與結論。
   - **本機隔離可驗**：例如 PLAN-038 遠端附件上傳（隔離 BAT 連本機 headless bat-server 模擬遠端）、PLAN-058 T0819 清單中可用 fake API e2e 驗的項目、PLAN-043 中現有 e2e / 腳本已支援拋棄式發行版的項目。worktree 內 `npm ci`、`npx vite build` 後執行；需要的話新增測試並 commit 到 `ct/T1076`。
   - **無法自動驗收**：需要真人操作、UAC、Docker Desktop GUI、macOS 實機、使用者真環境的項目，寫一句原因。
3. 不必為了湊結果硬做：一項估計超過 1 小時才做得出來的自動化，標「無法自動驗收（成本）」並寫估計。

## 驗收

- 回報區一張表：`PLAN | 項目 | 分類（CI / 本機 / 無法自動） | 結果（PASS / FAIL / SKIP） | 證據（run id、spec、日誌摘要）`。
- 每張 PLAN 一行結論：全部可驗項目 PASS → 「可結案」；有 FAIL → 列出；只剩無法自動驗收項目 → 「只剩無法自動驗收」。
- 不改產品程式；沒有動到使用者的 BAT 與既有環境；只觸發允許的三個 workflow。

---

## 回報區

> 由 Worker 填寫。

### 完成狀態

### 產出摘要

### 互動紀錄

### Renew 歷程

### 遭遇問題

### 隔離分支證據（僅 `isolation: worktree` 工單，v5.3.0+）

### 回報時間
