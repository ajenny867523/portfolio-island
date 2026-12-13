# 🌍 地球保衛隊｜單元三：回收特務 MindAR WebAR

「地球保衛隊・單元三：回收特務」是一個結合 **WebAR 擴增實境互動觀察** 與 **Google Apps Script（GAS）＋ Google Sheets 學習歷程紀錄** 的國小環境教育互動網頁課程，引導學生針對複合材質垃圾（手搖飲塑膠杯、外帶紙便當盒）實作「**① 拆解 → ② 清洗 → ③ 分類**」三步驟。

---

## 🔗 線上體驗連結

- **WebAR 互動掃描頁（GitHub Pages）**：<https://ajenny867523.github.io/recycleai/>
- **完整課程活動頁（GAS 教學網頁）**：<https://script.google.com/macros/s/AKfycbzFdN05GRHTa9qTRbppQSr9a7aTsKvv6sg9SqKGLe_NpIFb2FVU3jWL4xRAPJ3qGZ77Hw/exec>

---

## ✨ 課程流程與核心功能

### 1. 雙目標 WebAR 互動任務（`index.html`）
使用手機或平板攝影機對準對應圖片（`assets/targets_recycle.mind`），即可在畫面上召喚 3D 垃圾模型並進行手動操作：

- **任務一：手搖飲塑膠杯**（`targetIndex: 0`，模型 `assets/drink.glb`）
  1. **撕除封膜**：將封膜（`Drink_Film`）拖曳至 `🗑️ 一般垃圾`
  2. **拔出吸管**：將吸管（`Drink_Straw`）拖曳至 `🗑️ 一般垃圾`
  3. **左右搖洗**：搖晃手機／平板（`DeviceMotionEvent` 感測）或左右滑動畫面沖洗杯身
  4. **正確分類**：將沖洗乾淨的杯身（`Drink_CupBody`）拖曳至 `♻️ 資源回收`

- **任務二：外帶紙便當盒**（`targetIndex: 1`，模型 `assets/bento.glb`）
  1. **拖曳廚餘**：將剩飯菜渣（`Bento_Food`）拖曳至 `🍲 廚餘回收`
  2. **左右搖洗**：搖晃裝置或左右滑動畫面沖去油漬
  3. **正確分類**：將沖洗乾淨的餐盒（`Bento_Box`）拖曳至 `♻️ 資源回收`

### 2. 雙徽章集滿解鎖與 GAS 進度回傳
- 透過 `sessionStorage`（`recycle_ar_badges_v1`）追蹤任務進度，頂部徽章列即時顯示收集狀態（`0／2` → `2／2`）。
- 集滿 **2/2 枚徽章**後解鎖「返回課程」按鈕，同時顯示 5 位數備用解鎖碼 `11512`。
- 返回 GAS 網頁時自動夾帶 `?arDone=2` 與學生識別參數（`stuClass`、`stuSeat`、`stuName`），自動銜接 **步驟 3：特務觀念評量（共 3 題）** 與 **步驟 4：回收特務結業認證**。

### 3. 雲端即時存檔與 Google Sheets 學習資料庫
搭配 GAS 網頁與 Google Sheets（試算表名稱：`地球保衛隊_單元三_學習紀錄`／工作表：`學習紀錄`）：
- 學生於頁首輸入「**班級、座號、姓名**」即可自動即時存檔，跨裝置也能點擊「讀取拿回」接續上次進度。
- 教師可於試算表即時檢視全班進度，包含以下 13 個欄位（`A1:M1`）：
  `識別碼`、`班級`、`座號`、`姓名`、`目前步驟`、`飲料杯徽章`、`便當盒徽章`、`第1題`、`第2題`、`第3題`、`認證狀態`、`認證時間`、`最後存檔時間`。

---

## 📁 檔案結構

```text
recycleai/
├── index.html                  # WebAR 主程式（MindAR + A-Frame 雙目標互動）
├── README.md                   # 專案說明文件
├── assets/
│   ├── targets_recycle.mind    # 合併後雙目標 MindAR 影像辨識檔
│   ├── drink.glb               # 手搖飲塑膠杯 3D 模型
│   └── bento.glb               # 外帶紙便當盒 3D 模型
├── targets.mind                # 前期／備份 MindAR 辨識檔
├── targets飲料.mind            # 飲料杯單目標辨識來源檔
├── targets便當盒.mind          # 便當盒單目標辨識來源檔
├── 飲料杯.glb                  # 飲料杯原始 3D 模型檔
└── 便當盒.glb                  # 便當盒原始 3D 模型檔
```

---

## 🛠️ 技術架構與裝置相容性

- **WebAR 引擎**：[A-Frame `1.6.0`](https://aframe.io/) + [MindAR `1.2.5`](https://hiukim.github.io/mind-ar-js-doc/)（`mindar-image-aframe.prod.js`）
- **介面樣式**：Tailwind CSS CDN
- **互動音效**：Web Audio API（`AudioContext` 即時合成水花沖洗聲、清潔提示音與徽章達成音效，支援右上角靜音切換）
- **行動裝置／iPad 優化**：
  - 需於 **HTTPS** 環境開啟（如 GitHub Pages）以啟用相機與動態感測器。
  - 若裝置未授權或無陀螺儀感測器（或桌面瀏覽器測試），可直接使用**手指／滑鼠左右滑動**完成「左右搖洗」步驟。
  - 已針對平板與手機螢幕隱藏 VR／XR 按鈕並修正攝影機與 Canvas 全螢幕比例，確保 3D 模型與拖曳目標對位準確。
