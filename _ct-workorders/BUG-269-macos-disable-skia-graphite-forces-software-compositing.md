---
schema_version: 1
schema_kind: bug
id: BUG-269
title: "macOS 預設的 `--disable-skia-graphite` 在 Electron 45 讓 GPU 合成整個退回軟體繪圖，視窗開著時 GPU 程序持續 76～100% CPU"
status: OPEN
severity: medium
reproducibility: "外部測試者A 的 MacBook Pro 16 吋（M2 Pro、16 GB、macOS 27.2.1）每次啟動都是；其他機型未驗"
created_at: "2026-12-09T12:20:57+08:00"
updated_at: "2026-12-09T12:20:57+08:00"
impact:
  - macos
  - gpu
  - performance
links:
  discovered_in: "外部測試者A 回報（2026-12-09，經使用者轉述；D797）"
  related: [BUG-164, T0669, T0533, BUG-136, T0784, PLAN-053]
---
# BUG-269 — macOS 預設停用 Skia Graphite 讓 GPU 合成退回軟體繪圖

| 欄位 | 內容 |
|------|------|
| 嚴重度 | 🟡 medium（所有 macOS 使用者可能都受影響：視窗開著就持續耗 CPU；功能本身正常） |
| 可重現 | 回報者的機器每次啟動都是；其他 Apple Silicon 機型、Intel 不支援（D136） |
| **狀態** | 📂 OPEN（等回報者實測與 GitHub issue，再決定改預設或在設定頁加開關；目前不派工，D797） |
| 回報者 | 外部測試者A |

## 現象（回報者實測）

- macOS 啟動時 BAT 預設加 `--disable-skia-graphite`（T0669 / BUG-164，為了避開 Electron 41 / Chromium 146 的 Graphite `graphite_shared_context.cc:291` CHECK 當機）。
- 在目前的 Electron 45.2.1（Chromium 156，T0784）上，這個參數讓 GPU 整個停用：`[gpu] feature status` 的 `gpu_compositing=disabled_software`，GPU 程序命令列帶 `--use-gl=disabled`，畫面合成全部由 CPU 做。
- 視窗開著時 GPU 程序 CPU 一直在 76～100%。
- 以逃生口 `BAT_SKIA_GRAPHITE=1` 啟動（不加這個參數）：GPU 合成恢復正常，閒置時降到 12～14% 左右。
- 回報者正在以 `BAT_SKIA_GRAPHITE=1` 實際使用半天，觀察 BUG-164 的當機是否再出現；沒問題的話會開 GitHub issue 討論改預設或在設定頁加開關。

## 推論（未查證）

- T0669 的判斷是「停用 Graphite → 改走 Ganesh / ANGLE Metal」；Chromium 156 可能已移除 macOS 的 Ganesh 路徑或改了 `--disable-skia-graphite` 的效果，所以停用 Graphite 等於沒有可用的 GPU 繪圖後端。需查 Chromium 版本變更並在 macOS 實機（或 `macos-acceptance.yml` runner）確認 `[gpu] feature status`。
- Electron 41 的 Graphite CHECK 在 Chromium 156 是否已修好，未查。

## 可能的處置（待決定）

1. 改預設：Electron 45 起 macOS 不再加 `--disable-skia-graphite`（`decideSkiaGraphite`，`electron/gpu-status-log.ts`；source guard `electron/__tests__/skia-graphite-switch.test.ts`），保留反向逃生口。
2. 設定頁加開關（需要重開 BAT 才生效，因為 switch 必須在 app ready 前加）。
3. 兩者都做。

## 處置

- 2026-12-09 12:20 開單（OPEN，medium；U-169：A，D797）。等回報者實測結果與 issue 後再派工。
