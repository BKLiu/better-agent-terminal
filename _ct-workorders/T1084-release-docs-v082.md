---
schema_version: 1
schema_kind: workorder
id: T1084
title: "發 `v0.8.2` 正式版：更版重點草稿＋CHANGELOG / release-note / README / package.json 版號"
type: docs
status: PENDING
repo: better-agent-terminal
priority: P1
sizing: S
created_at: "2026-12-09T09:13:37+08:00"
depends_on: []
related:
  - "D792（U-166：C，發 `0.8.2` 正式版）；release run `48202941534`（tag `v0.8.2` = `main` `b9687151`，塔台在等 CI）"
  - "格式範本：`v0.8.0` 的 GitHub Release body（`gh release view v0.8.0 -R gowerlin/better-agent-terminal --json body`）；CHANGELOG `## [0.8.0]` 段；`_ct-workorders/_local-rules.md`〈更版重點（Release notes）必寫〉〈發佈後同步 repo 文件〉"
  - "本版新增（`pre.9` 之後）：BUG-266（T1078，重建的 Worker 再綁接回的塔台）；測試修正 BUG-267（T1079）/ BUG-268（T1080）與 T1074～T1076 / T1081 新增的 e2e（不必逐條寫給使用者，可一句帶過）"
affects_files:
  - CHANGELOG.md
  - release-note.md
  - README.md
  - package.json
  - package-lock.json
  - _ct-workorders/T1084-release-docs-v082.md
renew_count: 0
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 只寫文件與版號：不改產品程式、不 push、不建 tag、不呼叫 `gh release create/edit`（GitHub Release 由塔台在 CI 綠後以你的草稿 `gh release edit --notes-file`）。所有 `gh` 指令帶 `-R gowerlin/better-agent-terminal`，只用唯讀指令。"
  - "🔴 公開 repo 去識別（D176，`_local-rules.md`〈公開 repo 去識別化〉）：客戶 / 外部專案 / 測試者用代稱，家目錄寫 `<使用者資料夾>`；不寫真名。"
  - "🔴 更版重點寫給使用者看：繁體中文、以使用者看得到的行為描述、附 BUG / PLAN 編號，不寫內部實作細節；本版沒有 codex 相關變更時不寫〈歡迎協助測試〉。結尾 `macOS 仍只提供 Apple Silicon（arm64）版。` 與 `**Full Changelog**: https://github.com/gowerlin/better-agent-terminal/compare/v0.8.2-pre.9...v0.8.2`。"
  - "🔴 yolo：問題依 ct-exec § Questions For Tower 問塔台，不問使用者。"
---

# T1084 — `v0.8.2` 正式版的更版重點與 repo 文件

## 背景

使用者決定把 `0.8.2` 預覽版線轉正式版（D792）。tag `v0.8.2` 已推送，`release.yml`（run `48202941534`）正在跑。塔台在 CI 綠後用你寫的草稿改寫 GitHub Release body，再 push 你的文件 commit。

## 任務

1. **更版重點草稿**：寫到 `_ct-workorders/_release-notes-v0.8.2.md`（只放 body，不含 frontmatter），格式照 `v0.8.0`：
   - 第一行：「版號 0.8.2，接續 `v0.8.2-pre.9`。這是 `0.8.1`、`0.8.2` 預覽版線（`0.8.1-pre.1`–`0.8.2-pre.9`）的正式版。」＋一段本版重點（2～3 句）。
   - `## 本版新增（`pre.9` 之後）`：BUG-266 一條（使用者看得到的行為），測試改善一句。
   - `## 0.8.1～0.8.2 版本線重點（`0.8.1-pre.1`–`0.8.2-pre.9`）`：`### 新增` / `### 修正` / `### 更新`，從 CHANGELOG `[0.8.1-pre.1]`～`[0.8.2-pre.9]` 濃縮（重要的使用者可見項目；同類合併；附編號）。
   - `## 已知事項`：從各預覽版〈已知事項〉挑仍成立的（例：降級到 `0.7.4-pre.9` 會結束終端、macOS 沒有公證、Antigravity 相關限制、CT 版本需求等；已被後續版本修掉的不要寫）。
   - 結尾兩行（見 memory_overrides 第 3 點）。
2. **CHANGELOG.md**：在 `## [Unreleased]` 之後新增 `## [0.8.2] — 2026-12-09`（`Added` / `Fixed` / `Changed`，內容與草稿一致；BUG-266 列在 `Fixed`，附 T1078）；`[Unreleased]` 有已發佈的項目就移入。
3. **release-note.md**：最上面新增 `## v0.8.2（2026-12-09）`，內容 = 草稿。
4. **README.md**：檢查功能、安裝、平台支援、版號範例；「與 BMad Control Tower 協作」章節的整合點表與版本對照表（CT 6.8.1 已發布，BAT 需求與 6.8.0 相同：長形題號 `>= 0.8.2-pre.9`）是否需要改。需要才改，不需要在回報寫「README 無需更新」與理由。
5. `npm version --no-git-tag-version --allow-same-version 0.8.2`（同步 `package.json` 與 `package-lock.json`）。
6. 一個 commit：`docs: release notes for v0.8.2 (ct)`（含上述檔案與草稿檔）；不 push。

## 驗收

- 草稿檔存在、格式符合〈更版重點必寫〉；CHANGELOG / release-note 與草稿一致；`package.json` 版號 `0.8.2`。
- 去識別：對本次 commit 的新增行跑 `.private/` 的檢查樣式與金鑰樣式，0 命中。

---

## 回報區

> 由 Worker 填寫。

### 完成狀態

### 產出摘要

### 互動紀錄

### Renew 歷程

### 遭遇問題

### 回報時間
