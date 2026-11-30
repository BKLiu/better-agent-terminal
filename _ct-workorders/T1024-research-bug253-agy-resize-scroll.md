---
schema_version: 1
schema_kind: workorder
id: T1024
title: "研究 BUG-253：agy 分頁 resize 後跑到 session 最上方、沒有「移到最下面」按鈕——查證原因、重現、提出修法（先不改程式）"
type: research
status: IN_PROGRESS
repo: better-agent-terminal
priority: P2
sizing: M
created_at: "2026-11-30T11:15:06+08:00"
updated_at: "2026-11-30T11:29:29+08:00"
tower_question: open
started_at: "2026-11-30T11:16:42+08:00"
session_ids: []
depends_on: []
related:
  - "BUG-253；PLAN-071 / T0986（agy preset、實機紀錄）；T1013（agy 原地重畫實錄 `src/lib/__tests__/fixtures/agy-1.5.20-conpty-redraw.json`）；T0572 / T0741（resize / fit 規則，`canFitTerminalContainer`、`doResize`）；T0698（codex 滾輪）；`ClaudeAgentPanel.tsx` / `CodexAgentPanel.tsx` 的 scroll-to-bottom；D634"
affects_files:
  - _ct-workorders/T1024-research-bug253-agy-resize-scroll.md
  - _ct-workorders/BUG-253-agy-tab-resize-jumps-to-top.md
renew_count: 0
isolation: worktree
worker_question_timeout: 30
research_max_questions: 3
interaction:
  mode_hint: yolo
  interactive: false
  intervention_type: context-dependent
memory_overrides:
  - "🔴 研究單：不改產品程式、不 commit 產品檔；暫時的重現腳本放 scratchpad 或 worktree 的 git 忽略目錄，不進 repo。只在 `ct/T1024` 寫本工單與 BUG-253（主 checkout 用 `git -C \"$CT_HOME\" commit --only <這兩個檔>`）。"
  - "🔴 外部測試者以代稱「外部測試者B」稱呼（D176），工單 / BUG / commit 不寫真名、不寫他的路徑或帳號。"
  - "🔴 查證（回報區〈原因〉，附證據）：① resize（最大化、還原、拖拉）時 BAT 這邊發生什麼：`doResize` → `fitAddon.fit()` → xterm reflow → `pty:resize`；xterm 的 viewport（`buffer.active.viewportY` / `baseY`）在 reflow 前後怎麼變；BAT 有沒有任何「resize 後捲到底」或保留捲動位置的程式。② agy 收到 SIGWINCH（ConPTY resize）後送了什麼：以隔離實例記錄 resize 前後的 PTY 原始輸出（`CSI 2 J`、`CSI 3 J`、`CSI H`、`?1049`、大量 `\\r\\n` 等），判斷是 agy 的重畫把 viewport 推到頂端、還是 xterm reflow / BAT 造成。③ 對照：同樣 resize 時 claude CLI 分頁、codex 分頁、一般 pwsh 分頁的行為。④「移到最下面的按鈕」：確認使用者說的 claude 按鈕是 BAT 的（只有 Claude / Codex Agent 面板有，`ClaudeAgentPanel.tsx`）還是 claude CLI 自己 TUI 的；BAT 終端分頁目前有沒有任何回到底部的入口（快捷鍵、右鍵、縮圖）。⑤ 是否只在 Windows ConPTY、只在一般 buffer、或與 `scrollback` 長度有關。"
  - "🔴 重現：隔離 BAT 實例（`--runtime=e2e-…`、隔離 userData；🔴 不碰使用者的安裝版 BAT 與 userData；從 Git Bash 啟動前 `unset ORIGINAL_PATH`）。先用假 agy（重播 T1013 實錄，並在收到 resize 時重送一次真實 agy 的 resize 輸出——若沒有真實 resize 實錄，就先記錄一次）。需要真 agy 時：只在測試家目錄、不登入就能看到的畫面優先；若必須用到模型回答，最多送 1 則短訊息，且先以 Q 問塔台。截圖存 git 忽略的目錄。"
  - "🔴 產出：回報區〈原因〉〈重現步驟〉〈修法方案〉——2～3 個方案（例：BAT 在 resize 前記住是否在最下方、reflow / 重畫後恢復；agy 分頁限定或所有終端分頁的「回到最下面」浮動按鈕；只在 agy 分頁處理 `CSI 3 J` 類序列），各寫影響範圍（只 agy / 所有分頁）、對 claude / codex / shell 的不回歸風險、需要改的唯一實作位置與 CLAUDE.md 規則（T0572 / T0741 / T0698 / T1013 的 🔴 條目）。附塔台建議。不實作。"
  - "🔴 Git：worktree 不 commit 產品檔；禁止 `git stash`（含 list）/ `git reset` / `git checkout -- <path>` / `git restore`（L138）；長內容用 Write / Edit（R-G005）。公開 repo（D176）。yolo：不得問使用者，問題依 ct-exec § Questions For Tower 問塔台。工單狀態寫 `DONE`（L177）。"
---

# T1024 — 研究 BUG-253：agy 分頁 resize 後跑到最上方

## 背景

外部測試者B 回報（使用者轉述，2026-11-30 11:13）：agy 分頁重新渲染（視窗放到最大、縮小等 resize）時會跑到 session 最上方；agy 分頁也沒有像 claude 那樣「移到最下面」的按鈕。還沒確認是不是只有他的環境會這樣（D634）。

## 範圍

- 查證 resize 時 BAT 與 agy 各做了什麼、為何跑到頂端；重現；釐清「移到最下面按鈕」指的是什麼；提出修法方案與建議。

## 不做

- 改產品程式（方案由塔台 / 使用者決定後另開實作單）；發版。

## 驗收

- [ ] 回報區〈原因〉（附原始輸出 / viewport 數據）、〈重現步驟〉
- [ ] claude / codex / pwsh 對照
- [ ] 〈修法方案〉2～3 個＋建議
- [ ] BUG-253 補〈原因〉摘要（狀態留給塔台）

## 塔台補充（執行中 #1）

> 2026-11-30T11:26:03+08:00。使用者以截圖確認了「移到最下面的按鈕」是哪一個。範圍與驗收不變，只回答了 memory_overrides 第 3 點 ④。

- **「移到最下面」按鈕 = claude CLI 自己 TUI 的提示**：claude CLI 分頁捲離底部時，畫面上出現 `Jump to bottom (ctrl+End) ↓`。這是 claude 在自己的畫面內畫出來的，不是 BAT 的元件；BAT 的 scroll-to-bottom 只在 Claude / Codex Agent 面板。
- 因此〈修法方案〉請分清楚：
  - (a) agy 自己的 TUI 沒有這個提示：這是 agy 的功能差異，BAT 只能記錄或回報給上游。
  - (b) BAT 是否要在終端分頁提供自己的「回到最下面」入口（浮動按鈕或快捷鍵；先查 xterm 是否已有 Ctrl+End / Shift+End 之類的行為），以及它和 claude CLI 自己的提示會不會重複或衝突（例如只在 agy 分頁顯示、或只在 xterm viewport 不在底部時顯示）。
  - 另外查：claude CLI 的 `ctrl+End` 是 claude 自己處理的按鍵，BAT 不得攔截它。

---

## 回報區

### 待塔台決策

#### Q-1：要不要對真 agy 送 1 則短訊息，確認長對話時 resize 的重畫是不是從頭印整段對話？
- **提問時間**：2026-11-30T11:29:29+08:00
- **已查到的**：BAT 端的機制已在隔離實例以假 agy 重現（視窗放大時 `.xterm-viewport` 先變高 → 瀏覽器夾住 scrollTop 觸發 DOM scroll → xterm 把它當成使用者往上捲（`isUserScrolling = true`）→ agy 的 `CSI 2J`＋`CSI 3J`＋`CSI H` 把 viewport 設成 0，之後重畫的輸出不再跟到底 → 停在最上方）。真 agy（沒有對話、只有啟動畫面）的 resize 輸出也已錄到：每次都是 `CSI 2J CSI 3J CSI H`＋從頂端重畫。還沒確認的只有一點：**對話比一屏長時，agy 重畫是印整段對話（會跑到最上方），還是只畫一屏（不會跑到最上方，但對話會從 scrollback 消失）**。
- **選項**：
  - A. 在隔離實例的真 agy 分頁送 1 則短訊息（例「列出 1 到 80，每行一個數字，不要其他文字」，回答約 80 行、超過一屏），再最大化 / 還原，記錄輸出與 viewport。用使用者 agy 配額 1 則。
  - B. 不送，原因寫「假 agy 重現＋真 agy 啟動畫面錄製」，長對話的重畫方式列為未驗證。
  - 其他。
- **建議**：A。修法方案的影響範圍取決於這一點（整段重印 → 跑到頂端；只畫一屏 → 是另一種現象）。只送 1 則、回答不含任何個人資料。
- **影響**：選 B 時〈原因〉第 ② 點會標「長對話未實測」。
- **阻擋後續步驟**：否（其他對照與方案照做，只差這一筆證據）。

