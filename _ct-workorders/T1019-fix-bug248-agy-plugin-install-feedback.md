---
schema_version: 1
schema_kind: workorder
id: T1019
title: "修 BUG-248：agy plugin「安裝」按下後提示行無聲消失 → 結果與「請重開塔台分頁」要看得到、留到使用者重開"
type: implementation
status: PENDING
repo: better-agent-terminal
priority: P2
sizing: S
created_at: "2026-11-30T09:03:39+08:00"
updated_at: "2026-11-30T09:03:39+08:00"
session_ids: []
depends_on: []
related:
  - "BUG-248；T1015（一鍵安裝，`InboxHooksHint.tsx`、`src/lib/agy-plugin-install.ts`、`electron/agy-plugin-install.ts`，回報區〈隔離實例〉做法）；T0910（hooks 狀態 / `hooksStatusHint`）；T0988（agy plugin 回報、`hooks:` 行）；T0993 / T0944（agy 塔台的啟動參數 `-i /control-tower`）；`docs/agent-guide/antigravity-cli.md`〈一鍵安裝（T1015）〉；D618"
affects_files:
  - src/components/inbox/InboxHooksHint.tsx
  - src/components/inbox/
  - src/components/InboxPanel.tsx
  - src/components/__tests__/
  - src/lib/agy-plugin-install.ts
  - src/lib/hooks-status.ts
  - src/lib/__tests__/
  - src/stores/hooks-status-store.ts
  - src/stores/
  - src/locales/en.json
  - src/locales/zh-TW.json
  - src/locales/zh-CN.json
  - src/types/agy-plugin-install.ts
  - electron/agy-plugin-install.ts
  - electron/__tests__/
  - docs/agent-guide/antigravity-cli.md
  - README.md
  - _ct-workorders/T1019-fix-bug248-agy-plugin-install-feedback.md
  - _ct-workorders/BUG-248-agy-plugin-install-silent.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 隔離：只在 `ct/T1019` 寫檔，不 merge / rebase / push、不動 `main`。主 checkout 只寫本工單檔與 BUG-248（`git -C \"$CT_HOME\" commit --only <這兩個檔>`）。"
  - "🔴 先找原因再改：使用者在交付版 `v0.8.1-pre.9` 的 agy 塔台分頁（`hooks: none (agy-plugin-missing)`）按「安裝」，整行無聲消失，看不到 T1015 的結果行「已安裝…請以 ⏻ 重開…」。T1015 隔離實例當時看得到結果行。逐一查證並寫進回報區〈原因〉：① 安裝後 hooks 狀態有沒有被重新計算（`refreshHooksStatus` / `hooks-status-store` / plugin 目錄偵測），讓 `hooksStatusHint` 回 null → `InboxHooksHint` 整個 return null；② 待辦分頁或選中的塔台切換 / 重新掛載讓元件內的 `install` state 遺失；③ `agyPluginInstallAction` 在安裝後變成 null（`action && resultLine` 才顯示結果）；④ 其他。重現用隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData 與測試家目錄，照 T1015〈隔離實例〉；🔴 不在真實 home 執行 `agy plugin install`、不改使用者的 agy 設定與安裝版 BAT / userData；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）。可用假 `agy`（模擬 `plugin install` 成功與失敗、`--version`）避免耗配額；需要真 agy 時只在測試家目錄、不送訊息。"
  - "🔴 修正要求：① 按下後一定有看得到的結果（成功 / 失敗），🔴 不得因安裝後的狀態變化而無聲消失；成功的結果留到該分頁 PTY 重開（⏻ / 新 PTY）或使用者關掉為止，不只活在元件 state（分頁切換、待辦分頁重新掛載後仍在；只在記憶體、不持久化）。② 成功文字要講清楚下一步：塔台分頁（已宣告塔台）寫「請以 ⏻ 重開這個塔台分頁才會生效」，並依查證寫明重開後是否會自動再執行 `/control-tower`（agy 塔台新 session 帶 `-i /control-tower` 的條件見 `towerLaunchPrompt` / `agyTowerLaunchCommand`；不會自動就寫要自己再下一次）；非塔台的 agy 分頁維持「⏻ 重開這個分頁或開新 agy 分頁」。三語系都改。③ 若查證是 hooks 狀態被重算成「已安裝但尚未生效」，可在提示行顯示這個中間狀態（例：🪝 已安裝、等重開），🔴 但 `hooksStatus` 契約形狀、代號、`--set-role` 的 `hooks:` 行文法（CT 解析）一律不改。"
  - "🔴 不變：🔴 不自動重開分頁、不自動安裝、不寫 PTY（T1015）；安裝 IPC `agy-plugin:install` 的參數 / 回傳形狀、不進 `HELPER_CHANNEL_ROLES`、拒 helper、不 proxied、`execFile` 陣列參數 / 60 s / 同時只一個；遠端視窗沒有按鈕；claude 的 hooks 提示（文字、連結、無按鈕）逐字不變；日誌不記 agy 輸出。"
  - "🔴 驗證：worktree `npm ci`；`npm run test:unit` 在 head 第一次完整執行全綠（附數字；若只有已知的 `ERR_STREAM_PUSH_AFTER_EOF` 偶發 unhandled error，照實寫、單檔重跑附結果）；`npx vite build` exit 0；`npm run typecheck` = 0、`npm run typecheck:electron` = 0。新增測試：重現使用者情境（安裝後狀態變化）修正前會消失、修正後結果行還在；切換塔台 / 重新掛載後結果還在；⏻（新 PTY）後結果清掉；失敗路徑照舊顯示原因；塔台與非塔台分頁的文字。隔離實例實測一次（截圖存 git 忽略的目錄、證據寫回報區）。"
  - "🔴 不回歸（R-G003）：T1015 / T0910 / T0988 / T0986（`agy-install-hint.ts`）的既有測試逐一核對，回報區列〈相關通過案例〉。文件：`docs/agent-guide/antigravity-cli.md`〈一鍵安裝（T1015）〉補結果顯示規則；README「BAT agy plugin」節（標題不改）只在使用者看得到的步驟改變時改一句。CLAUDE.md 不改（除非規則改變；已超過 100k 目標）。"
  - "🔴 BUG 單：修好 → BUG-248 改 FIXED 並附 commit 與〈原因〉摘要；沒重現 → 附證據、狀態留給塔台。`_bug-tracker.md` 由塔台更新。"
  - "🔴 Git：worktree 用 `git add <明確路徑>`；不 push、不觸發 workflow、不建 tag。禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；維持 LF；長內容用 Write / Edit（R-G005）。收單前 worktree `status --porcelain` 為空。公開 repo（D176）：不寫帳號、email、權杖、家目錄真實路徑。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1019 — 修 BUG-248：agy plugin 安裝後沒有結果提示

## 背景

使用者在 `v0.8.1-pre.9` 的 agy 塔台分頁，從待辦分頁按 agy plugin「安裝」，提示行直接消失，沒有「已安裝、請重開塔台」的說明，不知道裝好了沒有（BUG-248，D618）。T1015 設計是按下後留一行結果「已安裝 BAT agy plugin，請以 ⏻ 重開這個分頁…」。

## 範圍

- 查證消失原因；讓結果看得到並留到重開；成功文字說清楚要重開塔台分頁；測試、隔離實例實測、文件。

## 不做

- 自動重開 / 自動安裝；改 hooks 狀態契約或 `hooks:` 行；遠端視窗一鍵安裝；claude 提示；發版。

## 驗收

- [ ] 回報區〈原因〉（附證據）
- [ ] 按下後結果一定看得到，成功結果留到 ⏻ 重開；塔台分頁文字寫明要重開塔台（與是否要再下 `/control-tower`）
- [ ] unit / build / 兩個 typecheck 全綠；〈相關通過案例〉；隔離實例證據
- [ ] BUG-248 狀態；docs 更新

---

## 回報區

