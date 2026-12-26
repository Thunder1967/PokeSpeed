# PokéSpeed

> **專為 Pokémon Champions 對戰設計的現代化速度線查詢與實時基準對抗分析工具**  
> A high-performance, modern Pokémon VGC Speed Tier Calculator & Live Benchmark Suite.

線上網站 -> https://thunder1967.github.io/PokeSpeed/

[![Version](https://img.shields.io/badge/Version-v1.2.0-informational)](./package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue?logo=typescript)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?logo=vite)](https://vitejs.dev/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.x-38B2AC?logo=tailwind-css)](https://tailwindcss.com/)
[![Vitest](https://img.shields.io/badge/Vitest-5.x-729B1B?logo=vitest)](https://vitest.dev/)

---

## Features

### 完整速線表
收錄 Pokémon Champions 環境主流賽季（Regulation M-D / M-C / M-B）合法寶可夢之速度種族值與常用型態：
- 依種族值列出各寶可夢在極速、準速、無速、慢速、圍巾、降速一階等 8 種常用情況的速度實數。
- 搜尋框可用寶可夢中文名、英文名、速度種族值進行即時查詢並自動捲動聚焦。
- 依螢幕寬度與省流量模式 (`saveData`) 自動調整顯示隻數，並提供一鍵展開全部同速寶可夢。

### 速線比較器、動態圖釘與手動列標色
可在「對戰設定」中設置敵方基準狀態，並自由新增多個我方比較槽位進行同步分析：
- 敵方狀態會套用至所有種族值，計算出對應的速度實數（即「敵方實數」欄）。
- **比較槽位與單雙打分離**：頂部「單打 / 雙打」切換僅調整使用率排名排序（速線表同種族值排序與搜尋建議排序）；比較槽位預設 1 槽、最少保留 1 槽、不設上限，並支援一鍵新增與刪除。
- 完整支援努力值 (0~32)、性格修正、能力階級 (-6~+6)、順風、講究圍巾、特性加速 (1.5x / 2.0x) 與麻痺等 Lv.50 逐步向下取整算式。
- 各比較槽位透過專屬色動態向量圖釘分割線標定速線分水嶺（多人同速自動合併，4 隻以上自動折疊為 `+N` 徽章並提供可捲動詳情 Tooltip）。
- **整列點擊標色**：點擊速線表任一列可將該列（附基準下邊框）與其上方較快列標記為柔和紅，再次點擊同一基準列即可取消。

### 雙語切換與狀態資訊
- 支援繁體中文 (`zh-TW`) 與英文 (`en`) 即時切換。
- 頁尾與關於頁面即時顯示目前程式版本號、所選賽季與該賽季上一次排名更新日期。

---

## Project Structure

```text
PokeSpeed/
├── .github/
│   └── workflows/          # GitHub Actions (deploy.yml 自動部署, update-rankings.yml 每週排程更新排名)
├── public/                 # 靜態資源檔案 (favicon.png, favicon.svg)
├── scripts/
│   ├── fetch-season.ts     # 下載新賽季合法寶可夢名單並自動註冊
│   ├── update-rankings.ts  # 獨立自 Smogon Stats 更新單雙打天梯排名與 metadata.json
│   ├── lib/                # Showdown/Smogon/PokeAPI 解析與本地快取模組
│   └── rosters/            # 賽季合法精靈名冊快照 (champion-m-b/c/d.json)
├── src/
│   ├── assets/
│   │   └── icons/          # 自繪向量 SVG 圖示集中庫
│   ├── components/
│   │   ├── AboutPage.ts    # 關於本站 / 獨立佈告欄畫面 (#/about)
│   │   ├── Drawer.ts       # 對戰設定側邊抽屜
│   │   ├── Footer.ts       # 頁尾狀態列 (版本號、當前賽季與排名更新日期)
│   │   ├── Header.ts       # 頂部吸附導航列
│   │   ├── PinDivider.ts   # 速線表動態插入之圖釘分割線
│   │   └── SpeedTable.ts   # 核心四段式凍結速線表
│   ├── config/
│   │   └── appConfig.ts    # 全域設定常數 (預設賽季、自適應斷點、Smogon 設定)
│   ├── data/
│   │   ├── aboutInfo.ts    # 佈告欄自訂文字區塊與超連結資訊
│   │   └── formats/        # 賽季速線資料庫 (champion-m-b/c/d.json, metadata.json, index.ts)
│   ├── i18n/               # 多語系字典 (zh-TW, en) 與語系狀態訂閱器
│   ├── store/
│   │   └── battleState.ts  # 對戰設定狀態 Store (賽季代號、單雙打、各 Slot 配置)
│   ├── styles/
│   │   ├── main.css        # 全域樣式、動畫與吸附導航設定
│   │   └── table.css       # 速線表格網格佈局、凍結定位與霓虹捲動軸
│   ├── types/
│   │   └── pokemon.ts      # 寶可夢、速線、Slot 型別定義
│   ├── utils/
│   │   ├── imageFallback.ts    # 圖片破損自動替換為替身頭像
│   │   ├── pinDividerCalc.ts   # 圖釘分割線相對排序與多人同速合併邏輯
│   │   ├── pokemonSearch.ts    # 寶可夢搜尋、快取與下拉選單渲染器
│   │   ├── security.ts         # escapeHtml, sanitizeUrl, clamp 安全防護
│   │   ├── slotColors.ts       # 無上限比較槽位色票系統（前 8 組精選色 + 黃金角 HSL）
│   │   ├── speedCalc.ts        # 寶可夢 Lv.50 速度實數核心計算公式
│   │   └── timing.ts           # 防抖動 (debounce + cancel) 工具
│   ├── main.ts             # 應用程式入口點與 SPA 路由掛載
│   └── vite-env.d.ts       # Vite 全域常數型別宣告 (__APP_VERSION__)
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig.json
└── vite.config.ts
```

---

## 快速開始

### 前置需求 (Prerequisites)
- [Node.js](https://nodejs.org/) (建議 v22.0.0 以上版本)
- npm

### 安裝步驟 (Installation)

1. **複製儲存庫 (Clone Repository)**：
   ```bash
   git clone https://github.com/Thunder1967/PokeSpeed.git
   cd PokeSpeed
   ```

2. **安裝依賴套件 (Install Dependencies)**：
   ```bash
   npm install
   ```

3. **啟動本機開發伺服器 (Start Dev Server)**：
   ```bash
   npm run dev
   ```
   瀏覽器造訪 `http://localhost:5173/` 即可開始使用。

---

## 賽季名冊下載與天梯數據更新

### 1. 下載指定（新）賽季可用寶可夢 (`npm run fetch:season`)
當官方公布新賽季規則時，可手動執行以下指令下載該賽季之合法寶可夢名單：
```bash
# 預設下載 AppConfig 當前賽季名冊
npm run fetch:season

# 下載指定新賽季 (如 Regulation M-D)
npm run fetch:season -- --format=m-d

# 強制略過快取重新下載
npm run fetch:season -- --format=m-d --force
```
- 指令會自動產生 `src/data/formats/champion-<reg>.json` 與 `scripts/rosters/champion-<reg>.json`，並自動註冊至 `src/config/appConfig.ts`、`src/data/formats/index.ts` 與 `src/data/formats/metadata.json`。

### 2. 獨立更新單雙打天梯排名 (`npm run update:rankings`)
自 **Smogon Stats (1500+)** 抓取單雙打天梯資料（Smogon 每月初發布上一個完整月份的統計資料），更新既有名冊中寶可夢的單打 (BSS) 與雙打 (VGC) 排名與使用率數值，同步記錄更新日期至 `src/data/formats/metadata.json`，並將同速階層重新按雙打排名排列：
```bash
# 預設執行：自動更新 appConfig.ts 當前賽季最新可用天梯排名
npm run update:rankings

# 手動指定更新特定賽季
npm run update:rankings -- --format=m-c

# 手動指定特定天梯月份與分段門檻
npm run update:rankings -- --format=m-c --month=2026-11 --cutoff=1500 --force
```

#### 自動化排程與部署 (CI/CD)
- **每週天梯排程** (`.github/workflows/update-rankings.yml`)：每週日 UTC 00:00 自動執行 `npm run update:rankings`，若偵測到 `src/data/formats/` 有數據更新，將自動提交並呼叫 `deploy.yml` 重新部署至 GitHub Pages。
- **推送自動部署** (`.github/workflows/deploy.yml`)：推送至 `main` 分支時自動執行單元測試、TypeScript 型別檢驗、Production 依賴安全稽核與打包部署。

#### 手動微調特定精靈數據與中文譯名
- 個別微調排名或使用率可直接編輯對應賽季檔（如 `src/data/formats/champion-m-d.json`）。
- 強制指定特定型態或新寶可夢之繁體中文譯名，可編輯 `scripts/lib/name-override.json`。

---

## 測試與品質檢查 (Testing & Quality)

```bash
# 執行所有單元測試 (Vitest)
npm test

# 執行 TypeScript 靜態型別檢驗 (No Emit)
npm run lint

# 執行正式環境 Production 建置與打包
npm run build
```

### 測試覆蓋範疇 (Test Suites)
專案涵蓋 17 個測試檔案，確保核心算式、狀態連動與介面穩定：
- **速度計算公式** (`speedCalc.test.ts`)：性格修正、努力值換算、特性加成、能力階級、順風與圍巾疊加。
- **圖釘分割線與色票演算法** (`pinDividerCalc.test.ts`, `slotColors.test.ts`)：超越最高速、低於最低速、區間定位、多人同速合併、8 組精選色與無上限黃金角 HSL 色彩生成。
- **安全防護與工具** (`security.test.ts`, `timing.test.ts`)：XSS 防禦、跳脫字元、非法 URL 攔截、值域 clamp 與可取消 debounce。
- **搜尋引擎與多語系** (`pokemonSearch.test.ts`, `i18n.test.ts`)：中英文雙向模糊匹配、語系切換與動態渲染。
- **UI 元件渲染** (`SpeedTable.test.ts`, `Drawer.test.ts`, `PinDivider.test.ts`, `AboutPage.test.ts`, `Header.test.ts`, `Footer.test.ts`)：DOM 渲染、動態槽位增刪與重編、手動整列點擊標色、同速圖釘釘選與溢位徽章、折疊展開、賽季下拉選單與版本號連動。
- **狀態管理與全域配置** (`battleState.test.ts`, `appConfig.test.ts`)：對戰設定 Store、無上限動態槽位、rAF 批次通知與視口/省流量自適應。
- **賽季速線資料庫與爬蟲** (`formats.test.ts`, `smogon-stats.test.ts`)：多賽季載入、metadata 查詢、fallback 容錯與 Smogon 報表解析。

---

## 授權與聲明

### 數據與圖資致謝
- 本站對戰數據與部分寶可夢圖示引用自 [Pokémon Showdown](https://play.pokemonshowdown.com)
- 部分寶可夢圖示引用自 [PokeAPI](https://github.com/PokeAPI/sprites/)
- 排位天梯統計引用自 [Smogon University](https://www.smogon.com/)

### 免責聲明
PokéSpeed 為非官方、免費的粉絲自製工具，與 [Nintendo](https://www.nintendo.com/)、[Game Freak](https://www.gamefreak.co.jp/) 及 [Creatures Inc. / The Pokémon Company](https://www.pokemon.co.jp/) 無任何關聯，亦未獲得其授權或背書。寶可夢（Pokémon）、寶可夢圖示及所有相關名稱之商標與著作權均屬各原權利人所有。本工具僅供非營利之玩家對戰競技參考使用。

### 專案授權
本專案原始碼採用 [CC BY-NC 4.0 (姓名標示-非商業性)](https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hant) 授權開源。

> **注意**：本專案僅供非營利之個人學習與玩家對戰競技參考使用，嚴禁任何形式之商業獲利行為。專案中所引用之 Pokémon 名稱、商標、外觀圖示等第三方資產**絕不屬於**此授權範疇，其商標與著作權均歸原權利人所有。

## 問題回報
若在對戰計算或使用上有任何建議、錯誤回報，歡迎填寫 [意見回饋表單](https://docs.google.com/forms/d/e/1FAIpQLSecYgH3X76K7zKufvV6WSz6BzuUEddqg50dCHFEB6EVYcTrdw/viewform?usp=publish-editor)。
