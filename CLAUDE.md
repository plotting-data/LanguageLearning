# CLAUDE.md

個人語言學習 PWA：無後端，部署到 GitHub Pages，繁體中文介面，手機優先。

- 動手前先讀 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)（地圖）和要碰的模組，不要重讀整個專案。
- 學習設計的依據是 [docs/LEARNING.md](docs/LEARNING.md)。對不回它某一條的功能不做。
- 加內容的方法在 [docs/CONTENT.md](docs/CONTENT.md)。

## 驗收指令

改完一定要全綠：

```bash
npm run validate:content && npm test && npm run build
```

## 這個 repo 是公開的

- `import/`（四個語言的舊資料與個人進度）和 `out/` 絕不進 git。`git add` 一律指名檔案，不用 `-A` 或 `.`。
- 名字、公司這類個資不得出現在 `content/`、`dist/` 或 git 歷史。
  - 要改寫的項目記在 `scripts/seeds/de-overrides.json`，轉換時套用。
  - 不能出現的字串列在 `import/private-strings.txt`（只在本機）。`validate:content` 和 `build` 讀得到這份清單時會檢查。
- 使用者自己的事也不寫進公開的文字（文件、內容、註解、commit 訊息、PR 說明）：工作、教誰、對自己的評語、之後的打算。這些不在上面那份清單上，自動檢查不會擋。
  - 問使用者的題目如果講的是使用者自己，題目和回答只記在本機的 `out/`；公開的文字只留它們帶來的決定，也不重述拿掉的是什麼。拿不準的先問。
  - 寫進去過的分支不能推：PR 是用 merge commit 合併的，每一筆 commit 都會公開。從 `main` 重做成乾淨的 commit 再推（`docs/ARCHITECTURE.md` 第 14 節第 45 點）。
- 課本、講義、課堂對話的原句放在另一個不公開的 repo（`docs/CONTENT.md`「不公開的教材」），不要放進這個 repo，也不要貼進 commit 訊息或 PR。
- 影片字幕、歌詞、節目單這類別人的原文也不放。站外的東西只放連結，而且只連上傳者自己的官方來源（主機要列在那個語言 `pack.json` 的 `out.hosts`）。
- 登入用的鑰匙不進任何檔案，也不要請使用者貼在對話裡。
- 改 repo 可見度、開 Pages、push：每次都先問使用者。放東西上那個不公開的 repo 也一樣。

## 硬規則

1. **內容與程式分離。** `content/<lang>/` 是純 JSON，每個檔都有 zod schema。加內容只改 JSON。`import/` 只給 `scripts/migrate-<lang>.ts` 讀，執行期絕不讀。舊 id 原樣保留，而且只在語言內唯一：使用者資料的鍵一律帶語言。
2. **Drill 與 View 分開。** Drill 實作 pool／build／judge／say（純函式）加 render。引擎負責抽題、到期、寫紀錄、結算、重測、標記、念答案；題目是聲音的練習，題目也是引擎念。View 不出題、不寫作答紀錄。
3. **儲存只走 `StorageAdapter`。** 元件和 drill 不直接碰 IndexedDB。畫面不等雲端：讀的是這台裝置上次抓到的那一份，雲端只由 `services/cloud.ts` 在背景問。
4. **語音只走 `speech/tts.ts`。** 每次載入後的第一句必須在點擊的同步呼叫裡（`speakNow`）。
5. **三種時間互不引用：** 週表（`schedule`）、週計畫（`plan`）、複習到期（`srs`）。
6. **不做：** 計時器、倒數、速度評分、作答時間長度、streak、XP、排行。介面不出現「落後」「補」。

## 目錄約定

| 位置 | 放什麼 | 限制 |
| --- | --- | --- |
| `src/core/` | 純邏輯：日期、比對、SRS、回合、匯出合併 | 無 DOM、無 IndexedDB、無 Preact |
| `src/content/` | 共用型態的 schema、載入 | schema 是純的 |
| `src/packs/<lang>/` | 語言專屬 schema、drill（`*.logic.ts` 加 `*.view.tsx`） | `*.logic.ts` 無 DOM |
| `src/packs/shared/` | 跨語言共用的 drill（先播音再作答）。語言包只給 id、名字、語言代碼 | 同上；不寫死是哪個語言 |
| `src/views/` | 檢視：句子庫、文法卡、錯誤模式、週計畫、文章 | 只依賴 core 與 content 的型別；資料和 callback（包含播音）由 `src/app/` 傳進去；不分語言 |
| `src/storage/` | `StorageAdapter` 介面與實作 | 只依賴 core 的型別 |
| `src/speech/` | 語音 | 不依賴其他模組 |
| `src/cloud/` | 和雲端講話（不公開的教材） | 只依賴 core 的型別；`fetch` 是傳進來的，不碰儲存與畫面 |
| `src/app/` | 路由、畫面、services | 只有這一層同時碰 storage、speech 與 cloud；drill 和 view 不行 |
| `src/ui/` | CSS tokens 與共用樣式 | 純 CSS，不用 UI 框架 |
| `src/test/` | 測試用的假資料與假服務 | 不含任何真實的個人內容 |
| `scripts/` | 轉換與驗證 | 唯一可以讀 `import/` 的地方 |

「無 DOM」由編譯器擋：`tsconfig.pure.json` 不含 DOM lib，涵蓋 `src/core`、`src/cloud`、schema 和所有 `*.logic.ts`。其他邊界（依賴方向、zod 不進首頁、沒有計時器、不讀 `import/`）由 `scripts/architecture.test.ts` 擋。

schema 檔在執行期不載入：其他檔拿它們的東西只能 `import type`，執行期要用的常數放在沒有 zod 的檔（`content/version.ts`、`packs/<lang>/consts.ts`）。

## 工程紀律

- 一個功能要動到兩個以上模組，先在 ARCHITECTURE.md 寫清楚再動手。
- 碰到模組邊界或介面，同步更新 ARCHITECTURE.md。
- 所有資源、JSON、Service Worker、manifest 的路徑都走 `import.meta.env.BASE_URL`，不寫死。
- 測試分組：純邏輯跑 node；元件跑 jsdom；IndexedDB 用 fake-indexeddb；`speechSynthesis` 用 mock。
