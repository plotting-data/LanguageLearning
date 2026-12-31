# BRIEF.md — 給 Claude Code 的開案指令

（在 Claude Code 裡第一句話：「讀 docs/BRIEF.md、docs/LEARNING.md、import/README.md，照 BRIEF 做。」）

## 工作模式：先盤點與設計，不寫程式

我要建一個獨立的個人語言學習 PWA，部署到 GitHub Pages，取代我放在 claude.ai artifact 上的四個練習頁（德／西／英／日）和入口頁。第一版沒有後端；登入與雲端在首頁做好之後才做（見分期與最後的修訂）。繁體中文介面，手機優先。學習設計的依據在 docs/LEARNING.md，每個功能都要能對回它的某一條。

這次對話只做盤點與設計。先讀 import/README.md、import/de/meta.json 的 schema、docs/LEARNING.md，然後輸出：

1. import/de 的結構分析，以及轉成 content/de/*.json 的轉換方案（哪些欄位保留、改名、合併、丟掉；text 型從哪裡來——課本句子 tb、對話、我寫的句子可以先組成第一批）。
2. 架構草案：目錄結構、模組邊界、資料模型、IndexedDB schema、StorageAdapter 介面、Drill 介面、回合產生器。
3. 疑問清單。

在我回覆「確認架構」之前，不建立、不修改任何程式碼檔案。

## 技術棧與部署

- Vite + Preact + TypeScript；純 CSS（CSS variables，不用 UI 框架）。字型與色票沿用 import/ 裡 HTML 的設定（IBM Plex Sans／Newsreader、同一組色票、深色模式）。
- 測試 Vitest：pool／build／judge 等純邏輯跑 node 環境；元件跑 jsdom；IndexedDB 用 fake-indexeddb；speechSynthesis 用 mock。
- 內容驗證：zod schema 同時產生 TS 型別；`npm run validate:content` 驗證 content/**/*.json。
- 部署：GitHub Pages 子路徑。`base` 不寫死，GitHub Actions 依 repo 名設定（`/<repo>/`），本機用 `/`；所有資源、JSON、Service Worker scope、manifest 都走 import.meta.env.BASE_URL。
- PWA：vite-plugin-pwa（Workbox）。重新部署後手機要能更新、不卡舊版；content JSON 用 network-first。

## 硬規則（確認架構後沉澱進 CLAUDE.md）

### 1 內容與程式分離
- 每個語言一個 content pack：content/{de,es,en,ja}/，純 JSON，每個檔有 zod schema。
- import/ 只是舊資料來源，執行期絕不讀它；scripts/migrate-<lang>.ts 一次性轉換、驗證、寫入 content/<lang>/。
- 加內容只改 JSON，不改程式；schema 驗證掛在 test 與 build。
- 保留舊 id（n001、v001、c001、o001、tm001、nm001、s001／tb001、e01、g01…），我的進度和錯題紀錄靠它們對回去。

### 2 練習（Drill）與檢視（View）分開
- Drill registry：每個 drill 一個物件，實作 pool／build／judge（純函式，無 DOM）＋ render／say。
- 回合制：一輪＝指定範圍內每題各出一次才重複，順序隨機、跨類型交錯、到期優先、上限 10；輪末結算，可「只重測錯題」，每題可標弱／標會；每次答錯寫入 attempts log（itemId、drill、我打的內容、時間）。
- 今天的複習先出核心集裡到期的；新題一次最多 3 題。新題和忘掉的題分開算：第一次見面答不出來不記成弱、不算進分數，同一輪的最後再問一次（這是「每題各出一次」唯一的例外）。
- 禁止計時器、倒數、速度評分。
- View 模組獨立：句子庫、文法卡、錯誤模式、週計畫 checklist、文章（text）閱讀與聆聽。錯誤模式從 attempts log 與 content/de/errors.json 兩邊統計，不出題。

### 3 儲存
- 每題狀態與到期、attempts log、標記、有疑問、回合紀錄、設定、週表，全存 IndexedDB。
- 業務邏輯只透過 StorageAdapter 介面存取，之後可換 Supabase。
- 匯出整份 JSON；匯入含版本檢查與「覆蓋或合併」確認。遷移腳本也把 import/<lang>/progress.json 轉成匯入格式，舊頁面的進度用「匯入」接回來。

### 4 語音
- 瀏覽器 speechSynthesis。不做性別切換；依語言列出裝置可用的 voice（處理 voiceschanged 非同步），使用者自選並記住；語速 0.75／1／1.25。
- 預設 voice 用名字猜一次（ja：Flo、Eddy；es-ES：Mónica、Jorge；en-GB 女聲；de-DE 女聲），猜不到用該語言第一個。
- iOS：每次載入後的第一次發聲必須在點擊的同步呼叫裡；之後的「看答案自動念」「連播」可以接著排隊。沒有該語言的 voice 時顯示提示，不報錯。
- 設定：「答完念一次正解」開關。

### 5 三種「時間」分開定義
- 週表（排班偏好）：星期幾 → 語言或彈性，首頁可點改，存在使用者資料；只決定「今天是哪個語言」。彈性日預設是「德文複習 10 題」，想換別的語言再換。
- 週計畫（進度制）：每個語言的分段 checklist，驗收勾完才進下一段，不看日曆。
- 複習（SRS）：每個練過的項目自上次答對起 3／7／14／30／60／120／240 天到期，最後一階答對就畢業、不再排到期，答錯回第一階。首頁寫今天要做幾題：到期 10 題以上寫「今天 10 題」，不到 10 題寫實際的數字；每日建議上限 10 題（可手動繼續）。逾期不累計成欠債，介面上不出現「落後」「補」這類字。
- 「幾天沒碰」：每個語言取最後一次作答、讀聽或「今天碰過」的日子；另有「今天碰過」按鈕（在對話裡練的也算）。只顯示，不改變今天是哪個語言。

### 6 工程紀律
- CLAUDE.md 精簡：核心約束、目錄約定、驗收指令 `npm run validate:content && npm test && npm run build`。
- docs/ARCHITECTURE.md 是地圖：改任何東西之前先讀它和要碰的模組，不重讀整個專案；改完跑驗收指令全綠；碰到模組邊界或介面就同步更新它。docs/CONTENT.md 寫怎麼加內容。
- 一個功能要動到兩個以上模組，先在 ARCHITECTURE.md 寫清楚再動手。

## 分期

整體：Phase 1 共用核心＋首頁＋德文 → Phase 2 西文 → Phase 3 英文、日文。現在只做 Phase 1，拆三個里程碑，每個驗收通過才下一個：

- **1A 垂直切片**：專案骨架、PWA、StorageAdapter（IndexedDB＋匯出匯入）、Drill engine 與回合產生器、migrate-de 與 schema 驗證、一個完整的德文 drill（名詞性別）含測試、GitHub Actions 部署後能在手機上開。
- **1B 德文補齊**：動詞反射、格填空、語序、時間、數字；View：句子庫（我寫的／課本）、文法卡、錯誤模式、週計畫 checklist、text 閱讀與聆聽（第一批從課本句子和對話組）；舊進度匯入。
- **1C 首頁與每天的三步**：
  - 首頁一顆「開始」，進去是固定的三步（複習、聽讀、說），全程不用選；卡片上印一行進去後的步驟，並標出今天做到哪一步。
  - 週表列（可點改）；每個語言幾天沒碰與「今天碰過」；還沒有語言包的三個語言照樣列在首頁、照樣進週表，按下去開舊頁面。
  - 複習間隔往後延；核心集（上限 60 題，先放 45 題左右）；新題分開算。
  - 可理解度分三級顯示（靠一份基礎字表）；原創短文 10 篇。
  - 手機排版。

1C 做完原本要先用兩週，再決定下一批加什麼。2026-12-31 我改成不等兩週，直接開始登入與雲端的第一步：「登入後讀得到不公開的教材」。進度同步是第二步，之後再做。其餘的先後還沒定。

架構要預留但不實作：Phase 2 西文的課程單元與過關門檻（12 題 80%，import/es/meta.json 的 course 已有結構）；Phase 3 英文的「只練教過的」閘門（item.taught 日期）與 看懂／會說 兩軸狀態、日文的必背子集與數字聽力反應題；一個 AI adapter 介面（之後接自己的 API key 做情境對話與批改）。

## 修訂

這份原本是開案時寫的。之後的決定直接改在上面的條文裡，這裡記改了什麼；每個決定的經過在 docs/ARCHITECTURE.md 第 14 節。

**2026-12-30**（1B 驗收後做了一次學習設計複核，照我當天的決定改）

- 最前面：原本寫「無後端」。改成第一版沒有後端，登入與雲端在首頁做好之後才做。
- 硬規則 2：加上核心集、新題一次最多 3 題、新題和忘掉的題分開算。
- 硬規則 5：
  - 週表：拿掉「每個語言可設 maxGapDays（德文＝2），超過就卡片變紅、當天先建議它；彈性日沒有紅卡就寫『自由』」。彈性日改成預設「德文複習 10 題」。
  - 複習：間隔從 3／7／14／30 天延長到 240 天，之後畢業。首頁原本「只顯示到期 N」，改成寫今天要做幾題。
  - 「幾天沒碰」：只顯示，不改變今天是哪個語言。
- 分期：1C 的範圍照複核報告的第一批重寫。原本是「週表列、今天建議的語言與開始按鈕、幾天沒碰與今天碰過、到期數、可理解度百分比、手機排版」。
- 1B 的句子庫和 text 第一批原本含課本句；課本與講義的句子後來從公開的內容拿掉，之後放進要登入的雲端。

**2026-12-31**（1C 驗收之後）

- 分期：原本寫 1C 做完先用兩週，再決定下一批。改成不等兩週，直接開始登入與雲端的第一步（登入後讀得到不公開的教材）。進度同步仍然是第二步；另外三個語言照舊留在舊頁面。
