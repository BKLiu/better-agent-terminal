---
schema_version: 1
schema_kind: workorder
id: T1084
title: "發 `v0.8.2` 正式版：更版重點草稿＋CHANGELOG / release-note / README / package.json 版號"
type: docs
status: DONE
repo: better-agent-terminal
priority: P1
sizing: S
created_at: "2026-12-09T09:13:37+08:00"
started_at: "2026-12-09T09:14:22+08:00"
updated_at: "2026-12-09T09:17:27+08:00"
completed_at: "2026-12-09T09:17:27+08:00"
session_ids:
  - "ac31ddd9-ab83-4d0a-82be-d2af0aeda945"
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

- **狀態**：DONE（六項任務全部完成；驗收兩項 PASS）
- **落點檢查**：PASS —— C-0 `repo` = `better-agent-terminal` = `basename(REPO_ROOT)`；C-1 工單在 repo 內；C-3 `affects_files` 皆存在；C-2 工單無 `branch` 欄位（目前 `main`）；不在 worktree（`CT_HOME` 未設）。
- **commit**：單一 commit `docs: release notes for v0.8.2 (ct)`（含本工單、草稿與四個文件）；未 push、未建 tag、未呼叫 `gh release create/edit`。
- **session_id**：ac31ddd9-ab83-4d0a-82be-d2af0aeda945

### 產出摘要

1. **更版重點草稿** `_ct-workorders/_release-notes-v0.8.2.md`（只有 body）：第一行＋本版重點三句；〈本版新增（`pre.9` 之後）〉BUG-266 一條＋測試一句（BUG-267 / BUG-268 與自動驗收 e2e）；〈0.8.1～0.8.2 版本線重點〉新增 13 條（含外部貢獻者 PR #25～#30 致謝一句）/ 修正 10 條（同類合併，附 BUG / PLAN 編號）/ 更新 5 條；〈已知事項〉12 條；結尾 `macOS 仍只提供…` 與 `**Full Changelog**: …/compare/v0.8.2-pre.9...v0.8.2`。本版有 codex 變更（BUG-257、Codex 預設模型）但都在預覽版線內已各自寫過〈歡迎協助測試〉；`pre.9` 之後沒有 codex 變更，依 v0.8.0 範本與 memory_overrides 第 3 點不寫〈歡迎協助測試〉。
   - 已知事項取捨：保留仍成立的（`0.8.0` 升上來第一次接回要重新宣告、`pre.5` 以前派出的 Worker 接回不還原 yolo、`0.8.0` 舊 Terminal Server 要完全重開才套用、降級到 `0.7.4-pre.9` 結束終端、agy 限制合併一條、PowerShell 5.1 單引號路徑與手動 Codex 分頁信任、關機提示只支援 Windows、換新卡住時沒有「立即送出」、舊位置使用者層設定檔、遠端 bat-server 要更新、CT 版本需求一條、macOS 沒有公證）。剔除已修掉或已驗收的（BUG-259 查證中、BUG-235 信任對話框後按鍵（T0978 已修）、各版「待你驗收」清單：PLAN-072 / PLAN-073 / PLAN-074 / BUG-259～265 皆已 DONE / CLOSED，CT 6.8.0 已發佈）。
2. **CHANGELOG.md**：`## [Unreleased]` 之後新增 `## [0.8.2] — 2026-12-09`（說明句、`Added` / `Fixed` / `Changed` 版本線摘要附 BUG / PLAN / T 編號、`Fixed` 第一條 BUG-266 附 T1078、`Tests` 列 `pre.9` 之後的 e2e 與 BUG-267 / BUG-268）。`[Unreleased]` 原本是空的，沒有要移入的項目。
3. **release-note.md**：最上面新增 `## v0.8.2（2026-12-09）`，內容 = 草稿（標題依檔案慣例降一級，與 `v0.8.0` 段相同）。
4. **README.md：無需更新**。理由：功能、安裝、平台支援描述與本版相符（macOS arm64、Windows PTY holder 說明不變）；版號範例是通用格式（`v0.7.0`、`X.Y.Z-pre.N`）不隨版更動；「與 BMad Control Tower 協作」版本對照表已逐列寫到 `>= 0.8.2-pre.9`（題號前綴列 CT `>= v6.8.0`），CT 6.8.1 的 BAT 需求與 6.8.0 相同，最低版號不變；BUG-266 是不涉及 CT 契約的修正（命令、輸出、欄位不變），不需要新列。
5. **版號**：`npm version --no-git-tag-version --allow-same-version 0.8.2` → `package.json` 與 `package-lock.json`（兩處）由 `0.8.2-pre.9` 改為 `0.8.2`。

**驗收**
- 草稿存在、格式符合 `_local-rules.md`〈更版重點必寫〉；release-note 段落由草稿以腳本插入（內容逐行相同，只降標題層級）；CHANGELOG 與草稿同一組項目與編號：PASS。
- 去識別：對本次 diff 的新增行與草稿全文跑 `.private/` 的檢查樣式 9 組（真名 / 機構、`台電(?!腦)`、家目錄路徑、`<claude-mem-context>`、`SCB`、帳號、`gower` 單字、另兩組代稱樣式）與金鑰樣式（`sk-ant-`、`ghp_`、`github_pat_`、`AKIA`、`AIza`、`PRIVATE KEY`、`batcap.`）：全部 0 命中，PASS。

### 互動紀錄

- [09:14] 以 yolo（`CT_MODE=yolo`）執行，沒有需要問塔台的問題；無塔台補充段落。

### Renew 歷程

（無）

### 遭遇問題

- 工單〈任務〉第 1 點要寫的草稿檔 `_ct-workorders/_release-notes-v0.8.2.md` 不在 `affects_files`；依〈任務〉明文產出並納入同一 commit。
- `_local-rules.md` 的 `git log … | grep -v "(ct)$"` 過濾不掉 `(ct, D###)` 結尾的記帳 commit；本單以 CHANGELOG 與各預覽版 Release body 為來源，不受影響。

### 回報時間

2026-12-09T09:17:00+08:00
