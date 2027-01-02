# ARCHITECTURE.md — 地圖

改任何東西之前先讀這份和要碰的模組。碰到模組邊界或介面，改完同步更新這份。

- 規格來源：[BRIEF.md](BRIEF.md)（硬規則與分期）、[LEARNING.md](LEARNING.md)（學習設計）。
- 加內容：[CONTENT.md](CONTENT.md)。

## 1. 進度

| 里程碑 | 內容 | 狀態 |
| --- | --- | --- |
| 1A 垂直切片 | 骨架、PWA、StorageAdapter、回合引擎、migrate-de、名詞性別 drill、部署 | 已驗收（2026-12-30） |
| 1B 德文補齊 | 六個練習（動詞反射、格填空、語序、時間、數字、句子）；五個檢視；text 第一批；舊進度匯入 | 已驗收（2026-12-30） |
| 1C 首頁與每天的三步 | 首頁一顆「開始」走三步、週表、另外三個語言、間隔往後延、核心集、可理解度分級、原創短文 10 篇、手機排版 | 已驗收（2026-12-31）。分兩次部署：第一次是 PR #4，第二次是 PR #5。設計在第 17 節 |
| 登入與雲端，第一步 | 登入之後，站從雲端讀得到不公開的教材，和公開的內容合在一起用；第一批是 2026-12-30 拿掉的 110 句和 15 篇，接著是每週課堂的對話 | 已驗收（2026-12-31，PR #7、#8、#9）。評估、設計、驗收在第 18 節 |
| 日文行前八天進站 | 日文的「雪場行前八天」（獨立的一頁）整頁放進站裡：週表排到日文的那天，首頁那顆按鈕在同一個視窗開它，沒有網路也打得開 | 已驗收（2027-01-01，PR #11、#12）。它不照硬規則 3、4 做，是刻意的例外；設計和驗收在第 19 節 |
| 法文進站與共用零件 | 法文是站上的第二個語言（複習是先聽再看、聽讀前面有大意、第三步是去看一段）；之後英文、日文也用的共用零件；法文第一批 6 個單元 | 已驗收（2027-01-01，PR #14）。使用者在手機上看過，回覆「手機上正常」；同一次對首頁的樣子和站外資源放在哪裡提了意見，另外一批處理。範圍、設計、驗收在第 20 節 |
| 首頁重做、站外資源集中、聲音 | 法文上線後使用者看了手機提的三件事：首頁改成一張週表加一排固定五個的語言小格；站外資源集中到每個語言首頁的「網路上的資源」（德文、法文各一份）；每個語言都挑自然的人聲 | 已驗收（2027-01-02，PR 15，`bfbab80`）。另一個 agent 獨立複核之後改過一輪（21.7）；部署成功、線上核對過；使用者在手機上看過，回覆「也正常」（沒有逐項）。設計和驗收在第 21 節 |
| 看表演之前的法文準備單元 | 五個單元（`tx007` 到 `tx011`）、20 個小句子、字表 89 筆；開新單元的順序和小句子進來的順序改成看 `order`；站外那一步可以關掉站的提示 | 已驗收（2027-01-02，PR 16，`12f8885`）。部署成功、線上核對過；使用者在手機上聽過，回覆「都正常」（沒有逐項）。設計和驗收在第 22 節 |
| 英文進站 | 英文是站上的第三個語言：複習是看情境說出口、或先聽對方講一句再接話；聽讀一段對話，每個人一個聲音；第三步是說一句。內容分類型，第一批是教課的 6 個單元、25 個說法 | 已驗收（2027-01-02，PR #17）。使用者當天在手機上看過，回覆「都正常」，沒有逐項回報；隔天才會出現的複習題那時候還看不到。設計、校對的經過、驗收在第 23 節 |
| 德文補 A1 後半的八篇短文 | 德文課停的時候用的八篇原創短文（`tx028` 到 `tx035`：過去式、命令式、比較），排在其他公開短文的前面先開；字表加一筆名字、三筆補上這一批用到的意思 | 已驗收（2027-01-02，PR 21，`3d073c5`）。部署成功、線上核對過；使用者在手機上聽過，回覆「都正常」（沒有逐項）。沒有母語者看過。設計和驗收在第 24 節 |
| 英文教課的第二批 | 六個新的教課單元（接話三個、糾正和講解兩個、功課和準時結束一個）、30 個說法，排在第一批還沒開始的單元前面；說法一半是短而正確的課堂用語，一半是比較道地的說法 | 已驗收（2027-01-02，PR #23）。使用者當天在手機上看過，回覆「看過了，正常」，沒有逐項回報；第二批的新說法要等新單元聽讀過的隔天才進複習，那時候還看不到。設計、校對、驗收在 23.12 |
| 每個語言的三步隨時可以做、計畫頁 | 把整個站當成使用者從頭走過一遍之後排的第一批：語言首頁最上面是這個語言今天可以做的三步（不看週表排到誰）；首頁的語言改成一個語言一列，寫下一步；三步寫明今天實際做什麼；每個語言一頁計畫（文章做到第幾次、複習哪一天到期幾題、穩了幾題）；零散的入口收成「自己挑著練」，原本的週計畫收進計畫頁；從哪裡進去就回哪裡。複習和聽讀怎麼排、使用者的資料都沒有動 | 寫好，驗收指令全過（2027-01-02）。還沒合併、還沒部署。設計在第 25 節 |

網址：<https://plotting-data.github.io/LanguageLearning/>

Service Worker 在開發用的內建瀏覽器裡註冊不了，所以安裝、離線、更新只能在手機上驗。自動化測試只涵蓋更新時機的邏輯（`src/app/pwa.test.tsx`）。

1A 在 2026-12-30 驗收通過。當天在手機上確認過：部署、加入主畫面、離線打得開、答完會念、鍵盤不會每題收起來、重新部署後自己更新到新版。

英文進站在 2027-01-02 部署（PR #17，合併成 `a9ab490`）。GitHub 上的驗證、測試、建置、發佈都成功；部署後抓線上的站核對過程式的版本、英文的內容和行前八天那一頁（第 23 節的 23.11）。使用者當天在手機上看過，回覆「都正常」，沒有逐項回報。推上去之前文件改成只留決定（第 14 節第 45 點）。

英文教課的第二批在 2027-01-02 部署（PR #23，合併成 `a2adc3c`）。GitHub 上的驗證、測試、建置、發佈都成功；部署後抓線上的站核對過程式的版本，和英文、德文、法文的內容、行前八天那一頁（第 23 節的 23.12）。這一批只有內容和文件，沒有改程式。使用者當天在手機上看過，回覆「看過了，正常」，沒有逐項回報。

法文進站與共用零件在 2027-01-01 部署（PR #14，合併成 `a1cfac1`）。GitHub 上的驗證、測試、建置、發佈都成功；部署後抓線上的站核對過程式的版本、法文的內容和行前八天那一頁（第 20 節的 20.11）。使用者當天在手機上看過，回覆「手機上正常」，法文的聲音是「人聲很好欸」；沒有逐項回報。同一次提的幾件要改的事記在 20.11 的最後。

1B 在 2026-12-30 部署（PR #2，合併成 `69ce636`）並驗收通過。

- 開發時在內建瀏覽器（手機尺寸）操作過：六個新練習各一輪、跨類型的今天的複習、五個檢視、匯入舊進度後到期 28。
- 內建瀏覽器的語音不會真的發聲，所以下面這些在開發時只有自動化測試，是部署後請使用者在手機上看的項目。使用者看過後回覆驗收通過，沒有回報問題（沒有逐項回報）：
  - 句子練習按「看答案」的那一下會念出來，按完對或錯直接下一題。
  - 不同練習交替出現時，鍵盤不會收起來再打開（第 11 節的 `.round-keeper`）。
  - 文章的連播、念到哪一行的標示、換模式會停；你來說時對方的台詞自動播。
  - 離線時打得開檢視。
  - 舊進度用「合併」匯入。
- 使用者另外回報：手機的設定頁顯示版本 `0.1.0 (69ce636)`，就是合併 PR #2 的那一筆，所以手機已經更新到這一版。

1B 驗收後做了一次學習設計複核（報告在本機的 `out/learning-review.md`，不進 git）。它帶來三件事：

- 課本與講義的句子當天從公開的內容拿掉（PR #3，合併成 `c4ca36d`，第 14 節第 15 點）。
- 幾個改掉原本規格的決定（第 14 節第 16–19 點），已經寫回 BRIEF.md 和 LEARNING.md，兩份的最後各有一段「修訂」。
- 1C 的範圍照報告的第一批重排（第 14 節第 20、21 點），分兩次部署。第一次的部分已經寫進第 2–13 節；第二次的設計在第 17 節。

1C 在 2026-12-31 驗收通過。兩次部署都在當天上線。使用者在手機上看過之後回覆「都正常」；再問 1C 能不能記成驗收通過（說明了這包含第一次部署的首頁三步與每一步的聲音），使用者選的是「記成驗收通過」。沒有回報問題，也沒有逐項回報。

1C 的第二次部署（字表、短文、可理解度）在 2026-12-31 部署（PR #5，合併成 `07cef85`）。

- 寫的時候：驗收指令全過；在內建瀏覽器走過文章清單的標示、點字註解、點字紀錄、「你來說」。德文和中文由另一個 agent 校對了兩輪，程式由另一個 agent 複核過（第 14 節第 22 點、17.3）。
- 部署：GitHub 上的驗證、測試、建置、發佈都成功。部署後抓線上的站核對過：程式是 `07cef85`，字表 189 筆、文章 12 篇、可理解度的級距都在，內容和 `main` 相同。
- 手機：內建瀏覽器不發聲、註冊不了 Service Worker，所以聲音和更新是部署後請使用者在手機上看的。請使用者看的項目是：清單的標示、點字註解、新的短文聽得到、對話可以「你來說」、點過字之後新字數會變、原本的資料還在。使用者當天回覆「都正常」，沒有回報問題（沒有逐項回報）。

1C 的第一次部署（首頁與引擎）在 2026-12-31 部署（PR #4，合併成 `c72f4a5`）。GitHub 上的驗證、測試、建置、發佈都成功；部署後抓線上的站核對過：程式是 `c72f4a5`，核心集 45 題和兩篇文章的 `say` 都在，內容和 `main` 相同。這一次的項目（首頁「開始」走三步、每一步的聲音）使用者沒有另外回報；第二次部署後請使用者一起看，回覆是「都正常」，之後確認整個 1C 驗收通過。

- 開發時在內建瀏覽器（手機尺寸、乾淨的資料、建好的站）走過一遍：
  - 首頁一開始是彈性日，只有「複習 3 題」一步；把今天那一格點成德文，三步就出來。
  - 「開始」出的是核心名單的前三題。新題按「不知道」：畫面說明第一次不算，題數從 3 變 4，最後再問同一題，輸入框是空的。
  - 結算頁寫「今天算數了」「新題 3 題」，一題一列，主要的按鈕是「接著聽今天這一篇」。
  - 今天這一篇：聽、說說大意、讀、再聽，然後說一句、結束畫面。回首頁三個點都滿，這週那一格和「今天碰過」跟著更新。
  - 設定頁的那一句和舊頁面的網址存得起來；不是 https 的網址不存、留在格子裡。今天排到英文時，首頁是「開舊頁面」。
- 舊進度的匯入檔（版本 1）在新的驗證下照樣匯得進來：28 筆狀態、6 筆回合。
- 請另一個沒看過這份改動的 agent 獨立複查過。引擎、儲存、匯出它實際跑過，沒有找到會弄壞或弄丟進度的問題。它找到四個畫面上的問題，都修了、補了測試：首頁隔天不會自己更新、自評的新題按錯沒有說明、週表連點會漏、跨過半夜按「說了」沒反應。另外照它的提醒，把首頁改成按鈕不等內容載入。
- 內建瀏覽器不發聲、註冊不了 Service Worker，所以聲音（聽一遍、每行播、聽這一句）、念到哪一行的標示、更新後原本的資料還在，要在手機上看。清單在 17.5。

登入與雲端的第一步在 2026-12-31 驗收通過。使用者在手機上看過之後回覆「都正常」，沒有回報問題，也沒有逐項回報。部署的經過、請使用者看的是哪幾項，寫在 18.7。

## 2. 目錄與依賴方向

```
content/<lang>/*.json      內容（純 JSON）
import/                    舊資料，不進 git；只有 scripts/ 讀
out/                       轉換產生的進度匯入檔，不進 git
scripts/                   migrate-de、migrate-de-progress、build-de-texts、validate-content、private-pack、check-private、make-icons、seeds/
public/                    圖示（由 scripts/make-icons.ts 產生）
src/
  core/                    純邏輯：types、day、rng、normalize、srs、round、plan、schedule、daily、path、reading、drill、transfer、errors、gloss、coverage、mark（星號標出的一段）、variants（同一題的幾種出法輪著出）
  content/                 schema/（共用型態、不公開的那一包、另外寫的念法的檢查 say.ts）、version.ts、load.ts、private.ts（兩邊怎麼合）
  packs/                   types.ts、registry.ts、schema.ts（驗證器登記）、field.tsx（打字題共用的輸入框）、drill.css
  packs/shared/            跨語言共用的練習：listen.logic.ts 加 listen.view.tsx（先播音再作答）、chunk.logic.ts 加 chunk.view.tsx（說出口）
  packs/<lang>/            schema.ts、consts.ts、index.ts、lexicon.logic.ts、drills/*.logic.ts 加 *.view.tsx（現在有 de、fr、en；法文和英文沒有自己的練習，用共用的）
  views/                   檢視：句子庫、文法卡、錯誤模式、週計畫、計畫做到哪裡（PlanProgress）、文章、今天這一篇（TextPath）、網路上的資源（Resources）
  storage/                 adapter.ts（介面）、idb.ts、memory.ts、export-schema.ts
  speech/                  tts.ts
  cloud/                   和雲端講話：types.ts、github.ts（不公開的教材放在哪裡只有這裡知道）
  app/                     main、App、router、context、hooks、speaker、pwa、services/、screens/
  ui/                      tokens.css、base.css
  test/                    測試用的假資料與假服務（fixtures 只有名詞；de-fixtures、de-pack 是七個練習都在的德文；fr-pack 是法文；en-pack 是英文；cloud-fixtures 是假的雲端）
```

依賴只能往左指：

```
core ← content ← packs ← app
core ← content ← views ← app
core ← storage ← app
       speech  ← app
core ← cloud   ← app
```

這些規則是會失敗的測試（`scripts/architecture.test.ts`），不只是約定：

- **依賴方向。** 每一層只能 import 允許的那幾層和套件。
- **純的部分由編譯器擋。** `tsconfig.pure.json` 不含 DOM lib，涵蓋 `src/core`、所有 schema、`consts.ts`、`*.logic.ts`、`storage/adapter.ts`、`storage/memory.ts`。這些檔一用到 `window`、`document`、`indexedDB` 就編不過。
- **只有 `storage/idb.ts` 碰 IndexedDB，只有 `speech/tts.ts` 碰 speechSynthesis。** 沒有任何地方用 localStorage。
- **雲端只有 `src/cloud/` 和 `app/services/cloud.ts` 知道。** `cloud/` 的 `fetch` 是傳進來的，不碰儲存、內容、畫面，也不用任何登入的 SDK。讀寫裝置專用的資料（`getLocal`、`setLocal`；鑰匙在裡面）的只有 `services/cloud.ts`，另外 `services/speech.ts` 用它記一個和鑰匙無關的鍵（`voiceChosen`：使用者在這台裝置自己選的聲音，第 10 節）；`scripts/architecture.test.ts` 會擋其他的檔。站只替有不公開教材的語言去問雲端（`packs/registry.ts` 的 `CLOUD_LANGS`，現在只有德文）。
- **不公開的東西進不了 repo。** 規則在 `scripts/lib/private.ts` 的 `scanMaterial`，看所有會進 git 的檔和 `dist/`：JSON 裡有不公開的那一包、不公開的 id（`ps`、`ptx`、`pwd`、`tb`）或課本來源的句子；任何文字檔裡有像 GitHub 鑰匙的字串；有另一個 git repo 放在這個資料夾裡。測試和 `npm run build` 都會跑，不需要本機的清單，所以 CI 上也擋得住。
- **zod 不進首頁的載入量。** 只有 schema 檔可以 import zod；其他檔拿它們的東西只能 `import type`。執行期要用的常數放在沒有 zod 的檔（`content/version.ts`、`packs/<lang>/consts.ts`）。匯入檔的驗證是用到才動態載入。
- **亂數、時間、id 都是注入的**（`Rng`、`Clock`、`newId`）。core 和 `*.logic.ts` 不直接呼叫 `Math.random()` 或 `new Date()`。
- **練習、回合、檢視裡沒有計時器。** core、packs、views、回合畫面與回合服務裡不能出現 `setTimeout`、`setInterval`、`Date.now` 這類東西。
- **檢視不出題、不寫作答紀錄。** `src/views/` 只能 import core 和 content（型別），碰不到 storage、speech、packs。整個 `src/app/` 裡只有 `services/round.ts` 寫作答紀錄與回合紀錄。檢視也不能寫死是哪個語言（`lang="de"`、`lang="fr"` 這種）。
- **執行期不讀 `import/`，資源路徑不寫死。**

接點：只有 `src/app/` 同時碰 storage、speech 與 cloud。drill 的 view 和檢視都只拿資料和 callback（包含播音）。畫面讀內容一律走 `content` 服務，不直接問雲端。

## 3. 內容

每個語言一個資料夾。法文、英文的檔在這一節的最後；德文有這些檔：

| 檔 | 型態 | schema |
| --- | --- | --- |
| `pack.json` | 語言包設定：主題、標籤顯示名、格填空預設選項 | `src/content/schema/shared.ts` |
| `nouns.json`、`verbs.json`、`cases.json`、`orders.json`、`times.json`、`numbers.json` | 德文專屬 | `src/packs/de/schema.ts` |
| `sentences.json`、`grammar.json`、`errors.json`、`texts.json`、`words.json`、`plan.json` | 跨語言共用 | `src/content/schema/shared.ts` |

- **命名原則：** 共用型態用語言中立的欄位名（`text`），專屬型態維持原欄位名（`de`、`inf`）。
- **id 原樣保留，只在語言內唯一。**
- **去練連結是結構化的：** `{"drill": "de.case", "where": {"caseType": "dat"}}` 或 `{"view": "grammar", "family": "語序"}`。
- **錯誤模式的比對規則和去練連結同一個形狀：** `errors.json` 的項目可以寫 `match`（`drill` 加 `where` 或 `ids`）。這個範圍裡的練習錯題就歸到這個模式，同一條規則也當這個模式的「去練」。驗證規則和連結共用。
- **text：** `{ id: "tx001", type: "text", title, kind: "dialogue" | "prose", level: 1 | 2, lines: [{ text, zh, speaker?, from?, note?, spoken?, say?, cue? }], keywords?, say?, listOnly?, intro?, out?, role? }`。
  - `intro: [{ text, zh, note?, say? }]`（最多 5 行）是那一段前面先讀的大意。有寫的話，今天的路第一次聽讀這一篇時先讀它。
  - `out: { title, url?, how?, hint? }` 是站外的那一步：這一篇配的是去看什麼。連結只收 https。`hint` 只能寫 `false`：不顯示站自己每一次換的那一行提示（影片沒有字幕時），這時候 `how` 一定要寫。
  - `order` 是今天的路開新單元的順序，也是文章清單和語言首頁列影片的順序；它可以和檔案裡的順序（照 id）不一樣（第 22 節）。德文的 `texts.json` 則是整個檔照 `order` 排：後來才寫、但要先開的篇，`order` 比較小，也就放在檔案前面（第 24 節）。
  - 行的 `spoken` 是口語實際聽到的樣子（一句說明），點那一行的字時顯示在整句中文下面。
  - 行的 `cue` 是「你來說」輪到自己時顯示的情境（一句中文，寫場合和要做的事）：有寫就只顯示它，看答案才看到那一句和中文；沒寫的照舊顯示中文。文章的 `role` 是「你來說」預設當哪一個說話者（沒寫照舊是第二個出現的）；每個人一個聲音的語言，這個人用主要的聲音（第 10 節）。英文的對話兩個都寫（第 23 節）。
  - 行的 `say`（大意的行也可以寫）是合成語音照 `text` 念不對時另外寫要念的字，寫整行；畫面上顯示的、查字用的還是 `text`（第 10 節）。和小句子的 `say` 同一個意思。別和文章這一層的 `say: { line, hint? }` 弄混，那是第三步說哪一句。
  - 其他的欄位：`say: { line, hint? }` 是今天的路第三步「說一句」用哪一行（從 1 算）和一句中文提示；沒寫就用第一行。`from` 是來源句的 id。有 `speaker` 的行才算對話：`dialogue` 至少要有兩個說話者，`prose` 不能有 `speaker`。`dialogue` 裡沒寫 `speaker` 的行是旁白或獨白。`listOnly: true` 的文章只放在清單，今天的路不會自己開它（第 11 節「今天這一篇」）。
- **phrase（小句子）：** `{ id: "ph001", type: "phrase", text, zh, say?, spoken?, from? }`。聽得懂就好的說法，給先播音再作答的練習用（第 7 節）。`text` 是念出來、也是看答案時顯示的那一句；`say` 是合成語音照 `text` 念不好時另外寫要念的字；`spoken` 是口語實際的樣子；`from` 是出自哪一篇文章；共通欄位的 `note` 在看答案時顯示。
- **chunk（說法）：** `{ id: "k101", type: "chunk", text, zh, uses: [{ cue, text, zh, heard?, plain?, say? }], from? }`。要說得出口的一個說法，給「說出口」的練習用（第 7 節）。項目是說法本身（`text`，幾個字），不是某一句話；`uses` 是一到四個用到它的場合，一題出一個，輪著出。每個場合：`cue` 是情境（中文）；`text` 是示範的那一句，要練的那一塊用星號包起來（`*Does that make sense* so far?`，`src/core/mark.ts`）；`heard: { text, say? }` 是對方先說的那一句，有寫的話這個場合的題目是聲音；`plain` 是直白也可以的說法；`say` 是念法。
- **word（基礎字表）：** `{ id: "wd001", type: "word", text, zh, pos, forms?, lemma?, alike? }`。題庫的名詞、動詞以外的常用字，加上文章裡的人名地名（`pos: "name"`）。不出題；用途是文章的點字註解和可理解度（第 11 節）。`lemma` 是註解上顯示的原形（le café），沒寫就用 `text`；`alike` 是和哪個英文字長得像。法文沒有名詞、動詞的題庫，所以法文的字表名詞和動詞都收（見這一節最後）。`text` 和 `forms` 的每一個都要是文章切得出來的一個字（字母或數字，中間可以有連字號或撇號）。`forms` 是其他會出現的字形；德文的形容詞沒寫 `forms` 時，字尾由語言包自動展開。
- **`pack.json` 的 `labels` 分組名和連結的條件欄位同名**（`kind`、`sets`、`caseType`、`artType`、`gender`），範圍的顯示名直接查表。
- **核心集在 `pack.json` 的 `core`：** `{ limit, ids }`。今天的複習先顧這些題；`ids` 的順序就是新題進來的順序。德文上限 60，先放 45 題（第 14 節第 21 點）。
- **可理解度的級距在 `pack.json` 的 `coverage`：** `{ easy, some }`，百分比。德文是 95 和 85；沒寫就用程式裡的預設（同樣是 95、85）。
- **複習的題數在 `pack.json` 的 `review`：** `{ size, newPerRound, afterText? }`，一輪最多幾題、一輪最多幾題新的。沒寫就是 10 和 3（德文沒寫）；法文是 12 和 2。`afterText: true`（英文）：新的題要等它出自的那一篇（`from`）在今天之前聽讀過，才進今天的複習（第 8 節）。
- **網路上的資源在 `pack.json` 的 `resources`：** `{ hosts, items: [{ title, url, note? }] }`，這個語言值得看的網站和頻道，列在語言首頁的最下面。只連官方的來源；連結要是 https、不帶帳號和埠號，主機要在 `hosts` 裡，同一頁只列一次（`resourceIssues()`；由共用的檢查入口 `scripts/lib/content-fs.ts` 替每個語言叫，不靠各語言的驗證器記得叫）。德文的這一份是手寫在 `pack.json` 的，重跑轉換時會帶過來（`KEPT_PACK_KEYS`）。
- **站外的那一步在 `pack.json` 的 `out`：** `{ title, how?, hosts? }`。`title`、`how` 給沒有自己寫 `out` 的文章用；`hosts` 是連結可以連到的主機。公開的內容只連官方的來源，清單寫在內容裡，`validate:content` 會擋清單外的。
- **驗證：** `npm run validate:content` 對每個檔跑 zod（多寫的欄位會被擋），再跑跨檔檢查：id 不重複、前綴對、參照對得上、文法卡和錯誤模式互指一致、語序字塊拼得回答案、格題恰好一個 `___`、答案在選項裡、主題存在、連結的每個條件都對得到題目、核心集的每個 id 都出得了題而且不超過上限、文章的 `say.line` 在範圍內、基礎字表同一個字只收一次而且不和題庫的名詞動詞重複（和題庫動詞同形、但不是動詞的字可以收，例如所有格的 sein）、每篇文章不超過 120 個字、每篇的新字（基礎字表和題庫都對不到的）不超過 5 個、新字出現的每一行都有 `note`、可理解度的級距 `easy` 比 `some` 大。同一套檢查掛在 `npm test`（`scripts/lib/scripts.test.ts`）和 `npm run build`。
- **公開的內容不放課本與講義的句子**（第 14 節第 15 點）：`validate:content` 另外擋 `source: "textbook"` 的句子（`scripts/lib/content-fs.ts` 的 `publicContentIssues`）。這條只管 `content/` 這個公開的資料夾；schema 仍然允許這個來源，不公開的那一包用的就是它。
- **留給不公開內容的編號，公開的 `content/` 不能用**：`ps`、`ptx`、`pwd` 開頭的 id，德文拿掉的那一批（`tb…`、`tx001`–`tx015`），以及 10000 以上的 `order`。公開的內容部署時看不到不公開的那一包，兩邊各用各的範圍才不會撞在一起（18.3）。同樣由 `publicContentIssues` 擋。
- **不公開的那一包**（登入後從雲端抓的教材）是另一個 repo 裡的一個 JSON，形狀在 `src/content/schema/private.ts`，合併的規則在 `src/content/private.ts`，放上雲端之前用 `npm run private:check` 檢查（`src/packs/de/schema.ts` 的 `validateDePrivate`）。格式和規則在 18.3，怎麼加在 CONTENT.md。
- **型別：** TS 型別全部由 schema 的 `z.infer` 產生。
- **載入：** `src/content/load.ts` 用 `BASE_URL + 'content/<lang>/<file>.json'` 取檔，只檢查 `pack.json` 的 `schemaVersion`。`ContentService`（`src/app/services/content.ts`）分兩步：
  - `load(lang)`：`pack`、`plan`，加上有 drill 在用的型態。語言首頁和回合只等這些。
  - `loadItems(lang, type)`：其他型態（文法卡、錯誤模式、text、基礎字表），檢視打開時才等。`load()` 完成後會在背景先把它們抓一次，Service Worker 就有離線的版本；背景抓失敗不報錯，用到時再試。
  - 兩個都會把這台裝置上那一包不公開的教材合進來（`PrivateSource.stored`，只讀儲存、不問雲端）。公開的檔抓一次就留著；不公開的那一份換過（記號不同）才重新合，沒換就回同一個物件。所以登入、登出、背景抓到新的之後，下一次載入就是新的，不用重新整理。
  - `LoadedPack.lead` 是這週的對話（今天的路先開它）；`meta.core` 已經把不公開那一包的核心名單合進來。
- **轉換：** `scripts/migrate-de.ts` 讀 `import/de`，套用 `scripts/seeds/` 的兩份表，驗證、檢查個資，然後寫入 `content/de`。`content/de` 已有檔案時要 `--force`。轉換只是起點，之後 `content/` 才是正本。沒有轉換規則的舊欄位會印出提醒，不會默默不見。
  - 它不產生、也不覆寫 `texts.json` 和 `words.json`（舊資料沒有文章和基礎字表）；驗證時會連已經存在的這兩個檔一起驗。
  - `pack.json` 裡不是從舊資料來的設定（`core`、`coverage`）只存在這個檔，重跑時從現有的檔帶過來（`keepPackSettings`）。
  - **重轉的結果要和 `content/de` 一模一樣**，連排版也一樣。做得到是因為站自己加的東西都記在轉換的規則裡：句子來源的顯示名在轉換的標籤表，錯誤模式的比對規則和週計畫的說明在 `de-overrides.json`。本機有 `import/` 時，`scripts/lib/migrate-de-core.test.ts` 會驗這一條（CI 上沒有 `import/`，會跳過）。
  - 以後直接在 JSON 改了東西卻沒記進規則，重轉就會把它蓋掉。所以寫檔之前會先列出現有的內容哪幾筆、哪些欄位會變（`describeOverwrite`；排版和鍵的順序不同不算）；`--dry-run` 也看得到這一段。
  - `de-exclude.json`：不帶過去的項目，寫法是「檔名 → 條件」，條件和去練連結的 `where` 同一種。現在只有一條：`source` 是 `textbook` 的句子。符合的項目不寫出去，其他項目指到它們的 `sentenceIds`（以及其他 `…Ids` 欄位）一併拿掉。少了這個檔，轉換會停下來。
  - `de-overrides.json`：要改寫的項目（含個資的；原本用講義句當例句的語序題、文法卡、動詞備註；站自己加的錯誤模式比對規則）。新加的欄位排在共通欄位（`note`、`order`、`rev`…）前面，和手寫的順序一樣。排除先做，所以改寫表還指到被排除的 id 會直接失敗。另外有一個不是 id 的鍵 `plan`，只能改週計畫最外層的 `notes`。
- **text 的組稿：** `scripts/build-de-texts.ts` 照手寫的組稿表（`scripts/seeds/de-texts.ts`：哪幾句、順序、誰講、標題、關鍵字，也可以寫 `order` 和 `addedOn`）從 `content/de/sentences.json` 帶入句子，寫出 `content/de/texts.json`，不動其他檔。一問一答的句子（中間有「 — 」）拆成兩行、兩個說話者。同樣只是起點：`texts.json` 已經存在時要 `--force`。組稿表現在只有我寫的兩篇（`tx016`、`tx017`）；不在組稿表上的篇（`tx018` 起的原創短文，直接寫在 JSON）重跑時原樣留著（`keepOtherTexts`）；寫出去的檔全部照 `order` 排，所以 `texts.json` 裡的順序就是 `order` 的順序。
- **舊進度：** `scripts/migrate-de-progress.ts` 把 `import/de/progress.json` 轉成站的匯入檔 `out/de-progress.import.json`，見第 6 節。

**法文（`content/fr/`）** 四個檔，型態都是共用的，沒有從舊資料轉換這回事：

| 檔 | 型態 | id 前綴 |
| --- | --- | --- |
| `pack.json` | 語言包設定：核心集（就是全部的小句子，照進來的順序）、`review`、`out` | — |
| `phrases.json` | 小句子：今天的複習出的題 | `ph` |
| `texts.json` | 文章：一個單元一篇，有大意和站外的那一步 | `tx` |
| `words.json` | 字表：點字註解用 | `wd` |

- 沒有週計畫、文法卡、錯誤模式、句子庫：法文不練產出。
- 字表名詞和動詞都收，動詞的變位寫在 `forms`。它是「點得到註解的字」的清單，不是「已經會的字」的清單，所以法文不標可理解度（第 11 節）。
- 驗證在 `src/packs/fr/schema.ts` 的 `validateFr`，登記在 `src/packs/schema.ts`：
  - 和德文一樣的：每個檔過 zod、id 不重複、前綴對、`order` 不重複、核心集的每個 id 出得了題而且不超過上限、字表同一個字只收一次、對話至少兩個說話者、`say.line` 在範圍內。
  - 法文自己的：每個小句子都要在核心名單上（新題是照名單進來的）；小句子最多 8 個字；對話最多 90 個字；大意三到五行；字表對不到的字（縮寫拆開查也對不到）最多 5 個，而且那一行要有 `note`；`?`、`!`、`;`、`:` 前面要是不換行的空白、撇號用直的；站外的連結要是 https，主機要在 `pack.json` 的 `out.hosts` 裡；`say` 只能把原文的一兩個字換個拼法（差很多的多半是原文改過、念法沒跟著改）；小句子不能重複、不能沒有字；一輪至少帶一題新的。
- 內容怎麼寫在 CONTENT.md「法文」。第一批 6 個單元的經過在 20.8。

**英文（`content/en/`）** 四個檔，型態都是共用的。舊英文頁的資料沒有轉換過來（23.6）：

| 檔 | 型態 | id 前綴 |
| --- | --- | --- |
| `pack.json` | 語言包設定：類型的名字（`labels.sets`）、核心集（全部的說法和小句子，照進來的順序）、`review`（有 `afterText`）、`resources` | — |
| `chunks.json` | 說法：今天的複習出的「說出口」 | `k` |
| `phrases.json` | 小句子：聽得懂就好的（第一批是空的） | `ph` |
| `texts.json` | 文章：一個單元一段對話，有 `role` 和每一行的 `cue` | `tx` |

- 沒有字表、週計畫、文法卡、錯誤模式、句子庫。沒有字表就沒有逐字的註解，文章清單不標可理解度（23.6）。
- 每一筆都用共通欄位 `sets` 標一種類型（`teach` 教課、`meet` 開會）。
- 驗證在 `src/packs/en/schema.ts` 的 `validateEn`，登記在 `src/packs/schema.ts`。英文自己的規格列在 23.6；整批的樣子（一個單元幾個說法、每個說法至少一個先聽再接話的場合、已知會念錯的字有沒有寫念法）另外由 `scripts/lib/content-en.test.ts` 看。
- 內容怎麼寫在 CONTENT.md「英文」。第一批 6 個單元的經過在 23.11，第二批 6 個在 23.12。

## 4. 使用者資料模型

定義在 `src/core/types.ts`。

```ts
type LangId = 'de' | 'es' | 'en' | 'ja' | 'fr';
type Day = string;                 // 本地日期 YYYY-MM-DD，分界是本地半夜
type Axis = 'say' | 'read';        // say：要會用（德文全是）；read：聽得懂、看得懂就好（法文的小句子）。兩軸的狀態分開記

interface ItemState {              // 每題狀態與到期
  lang: LangId; itemId: string; axis: Axis;
  status: 'weak' | 'known';        // 沒有紀錄＝未練（新題）
  reps: number;                    // 0–7：已通過幾個間隔
  due: Day;
  retired?: Day;                   // 畢業的那一天；有這個欄位就不再算到期
  lastCorrect?: Day;
  lastSeen: Day;
  statusSince: Day;
  statusFrom: 'new' | 'weak' | 'known';      // 給「弱→會幾個」
  variants?: Record<string, { at: Day; ok: boolean }>;   // 動詞各人稱上次的結果
  updatedAt: string;               // ISO 時間
}

interface Attempt {                // 對錯都寫
  id: string; lang: LangId; itemId: string; drill: string; variant?: string;
  ok: boolean; typed: string; expected: string;
  at: string; day: Day; roundId?: string;
  overridden?: 'weak' | 'known';   // 結算頁的覆寫
  fresh?: true;                    // 新題第一次見面就答錯的那一筆：不寫狀態、不算進錯誤模式
}

interface RoundRecord {
  id: string; lang: LangId; at: string; day: Day;
  source: 'due' | 'scope' | 'retest' | 'exam';   // exam 留給 Phase 2
  scopeLabel: string; drills: string[];
  total: number; correct: number; itemIds: string[];
  legacy?: true;                   // 從舊頁面匯入的
}
```

其餘：`Flag`（有疑問）、`PackState`（週計畫勾選、text 讀聽紀錄、點字紀錄、之後的單元過關）、`Touch`（今天碰過）、`Settings`（週表、voice、語速、開關、主題、首頁那一句 `anchor`、舊頁面的網址 `oldPages`）。

- **讀聽紀錄**是 `PackState`：`kind: 'text'`、`id` 是文章的 id、`value: { seen: [{ day, stage, mode?, said?, out? }] }`。`stage` 是 `first`、`again`、`retell`（今天的路記的）或 `free`（自己從文章清單打開、按了「讀完了」「聽完了」）。第三步做了記在那一天那一筆上，兩種記號互不相干：`said` 是說了一句，`out` 是站外的那一步（去看了一段）。規則在 `src/core/reading.ts`。
- **點字紀錄**也是 `PackState`：`kind: 'gloss'`、`id: 'main'`（一個語言一筆）、`value: { clicked: { 字: 哪一天 } }`，記每個字最後一次點開註解是哪一天。「字」對得到詞條時是詞條的 id（`n001`、`wd013`），對不到時是「~」加字形（`~wetter`）。規則在 `src/core/coverage.ts`。它不是作答紀錄，也不算「今天碰過」。
- **`Touch.how`**：`tick` 是使用者自己按的「今天碰過」；`open` 是站記的（聽讀了一篇）。
- **舊頁面的網址**只存在裝置上和使用者自己的匯出檔裡，不進 repo；只收 `https://` 開頭的。

**不記錄任何作答時間長度。**

## 5. IndexedDB

資料庫 `langapp`，版本 1。實作在 `src/storage/idb.ts`。1C、登入與雲端的第一步、法文進站都沒有加 store 或索引，所以不用改版，手機上的資料原樣沿用。法文的紀錄用的是同樣的鍵：語言在鍵的最前面。

| store | 鍵 | 索引 | 內容 |
| --- | --- | --- | --- |
| `itemState` | `[lang, itemId, axis]` | `byLang`、`byLangDue` | 每題狀態與到期 |
| `attempts` | `id` | `byLangAt`、`byItem` | 作答紀錄 |
| `rounds` | `id` | `byLangAt` | 回合紀錄 |
| `flags` | `[lang, itemId]` | `byLang` | 有疑問 |
| `packState` | `[lang, kind, id]` | `byLangKind` | 週計畫勾選等 |
| `touches` | `[lang, day]` | `byLang` | 今天碰過 |
| `settings` | `key` | — | 設定，一個欄位一列 |
| `meta` | `key` | — | 上次匯出時間、舊頁面的累計數字（legacy）；`local:` 開頭的是裝置專用的資料（第 6 節） |

- `attempts` 和 `rounds` 的 id 是 uuid，合併匯入和之後換後端才不會撞號。
- 多筆寫入走 `write()`：出錯就明確中止交易，要嘛全成、要嘛全不算。匯入中途失敗不會清掉原本的資料。

## 6. StorageAdapter

介面在 `src/storage/adapter.ts`。業務邏輯只透過它存取，之後可以換成 Supabase。兩個實作（IndexedDB、記憶體）跑同一組測試（`src/storage/contract.ts`），換後端時也拿這組來驗。

```ts
interface StorageAdapter {
  getItemStates(lang): Promise<ItemState[]>;
  recordAnswer(input: { attempt: Attempt; state?: ItemState }): Promise<void>;  // 原子寫入；新題第一次答錯不給 state
  markAnswer(input: { attemptId: string; overridden: 'weak' | 'known' | null; state: ItemState }): Promise<void>;
  setItemState(state: ItemState): Promise<void>;
  listAttempts(q: { lang; since?; itemId?; onlyWrong?; limit? }): Promise<Attempt[]>;
  lastActivity(): Promise<Partial<Record<LangId, Day>>>;
  saveRound(r: RoundRecord): Promise<void>;
  listRounds(lang, limit?): Promise<RoundRecord[]>;
  getFlags(lang): Promise<Flag[]>;
  setFlag(f: Flag): Promise<void>;
  clearFlag(lang, itemId): Promise<void>;
  getPackState(lang, kind, id): Promise<PackState | undefined>;
  listPackState(lang, kind): Promise<PackState[]>;
  setPackState(s: PackState): Promise<void>;
  touch(t: Touch): Promise<void>;
  listTouches(lang, since?): Promise<Touch[]>;
  getSettings(): Promise<Settings>;
  patchSettings(p: Partial<Settings>): Promise<void>;
  exportAll(info: { appVersion: string; now: string }): Promise<ExportFile>;
  importAll(file: ExportFile, mode: 'replace' | 'merge'): Promise<ImportReport>;
  getLocal(key: string): Promise<unknown>;                   // 裝置專用的資料
  setLocal(key: string, value: unknown): Promise<void>;      // undefined 是刪掉
  subscribe(fn: (change: StorageChange) => void): () => void;
}
```

**裝置專用的資料**（`getLocal`、`setLocal`）只屬於這台裝置：不進匯出檔，匯入（合併或覆蓋）也不動它。匯出檔裡還是會有練過的不公開句子，因為作答紀錄本來就記正解（`expected`）；那是使用者自己的紀錄。語音的服務另外記一筆「使用者在這台裝置的設定頁自己選的是哪個聲音」（`voiceChosen`，第 10 節）；其他的都是 `app/services/cloud.ts` 用的：

| 鍵 | 內容 |
| --- | --- |
| `cloud.session` | 登入用的東西：教材庫的名字、鑰匙 |
| `cloud.pack.<lang>` | 這個語言上次抓到的那一包，加上它的版本記號（ETag）和抓下來的時間 |
| `cloud.state` | 上次問到雲端的時間、遇到的狀況 |

### 匯出與匯入

- 匯出檔：`{ format: 'langapp.export', version: 2, exportedAt, appVersion, data, legacy? }`。`data` 裡少了的區塊當成空的，所以轉換腳本可以只產生部分資料。
- 匯入檔先過 `src/storage/export-schema.ts` 的 zod 驗證。版本比站新就拒絕，比站舊就升級。
- 版本 2（1C）：階數到 7、`retired`、`fresh`、設定的 `anchor` 與 `oldPages`。版本 1 的檔原樣就是合格的版本 2，沒有要轉的欄位；舊版的站遇到版本 2 的檔會請使用者先更新。
- 法文進站沒有改版本：語言多了 `fr`、讀聽紀錄多了 `out`，都沒有要轉的東西。新版匯出的檔如果有法文的紀錄，還沒更新的舊版會說內容不對，而不是請使用者更新；站會自己更新，所以不為這個改版本。
- 畫面先顯示各類筆數，再讓使用者選「合併」或「覆蓋」；覆蓋要再確認一次。
- 合併規則是純函式，在 `src/core/transfer.ts`：

| 資料 | 合併時 |
| --- | --- |
| 每題狀態 | `updatedAt` 較新的贏 |
| 作答紀錄、回合 | 以 id 聯集 |
| 有疑問 | `at` 較新的贏 |
| 週計畫勾選 | 聯集，同一項取較早的日期 |
| 文章的讀聽紀錄 | 聯集；同一筆只要有一邊說了（或去看了）就算 |
| 點字紀錄 | 每個字取較晚點的那一天 |
| 其他 packState | `updatedAt` 較新的贏 |
| 今天碰過 | 聯集 |
| 設定 | 保留本機 |
| `legacy` 區 | 本機已有的鍵不覆蓋 |

### 舊頁面的進度

`scripts/migrate-de-progress.ts`（邏輯在 `scripts/lib/progress-de-core.ts`）把舊德文頁的 `progress.json` 轉成一份匯入檔，使用者在設定頁用「合併」接回來。舊頁面只有「弱／會」的標記，沒有逐題的作答紀錄，所以：

| 舊的 | 匯入檔裡 |
| --- | --- |
| 標「弱」的題 | 狀態弱、第 0 階，到期日是進度檔的日期（匯入後立即到期） |
| 標「會」的題 | 狀態會、第 1 階，`lastCorrect` 是進度檔的日期，3 天後到期 |
| `drills.history` | 先合併相鄰完全相同的列（舊頁面的雙寫 bug），轉成 `legacy: true` 的回合紀錄。`kind` 對到新的 drill id，`scope` 文字原樣當 `scopeLabel`。id 由內容與順序決定（`legacy-de-01`…），重複匯入不會多出來 |
| 各練習的累計數字 | `legacy.de.drills`，不灌進作答紀錄 |
| 週計畫的勾選與目前第幾週 | 不帶：新站從第 1 段開始 |

每題狀態的 `updatedAt` 是進度檔的時間，所以合併時，匯入之後在新站練過的題不會被蓋掉。

## 7. Drill 介面

純邏輯的部分在 `src/core/drill.ts`，加上畫面的部分在 `src/packs/types.ts`。

```ts
interface Scope { drill: string; where?: Record<string, string | string[] | boolean>; ids?: string[] }
interface Question<P = unknown> { qid: string; itemId: string; drill: string; axis: Axis; variant?: string; payload: P }
interface Verdict { ok: boolean; expected: string; parts?: { label: string; ok: boolean }[]; note?: string }

interface DrillLogic<I, P, R, M> {
  id: string;                     // 'de.noun'
  itemType: string;
  label: string;
  axis: Axis;
  input: 'type' | 'arrange' | 'speak' | 'tap';   // arrange、tap 不用鍵盤；tap 是只用按的
  selfRated?: boolean;            // 自評：看了答案才按對錯，答完直接下一題
  pool(items: readonly I[], where?: Scope['where']): I[];
  build(item: I, ctx: { rng: Rng; state?: ItemState; pack: M }): Question<P>;
  judge(q: Question<P>, response: R): Verdict;
  say(q: Question<P>, when: 'prompt' | 'answer'): string | null;   // 只回要念的字，不發聲；prompt 不是 null＝題目是聲音
  voice?(q: Question<P>, when: 'prompt' | 'answer'): number;       // 這一句是對話裡第幾個說話者的聲音（0 是主要的）。沒寫就都是主要的聲音
  summarize(q: Question<P>): { prompt: string; answer: string };   // 結算列
  typed(response: R): string;     // 寫進作答紀錄的「我打的內容」
}

interface Drill<I, P, R> extends DrillLogic<I, P, R, PackMeta> {
  render: ComponentType<{
    q: Question<P>; phase: 'ask' | 'feedback'; verdict?: Verdict;
    onAnswer(r: R): void;
    onReveal?(): void;            // 自評題：答案已經顯示出來了
    onListen?(): boolean | void;  // 題目是聲音的練習：播這一題（引擎念）。回 false＝這一次沒有念出去
    promptPlayed?: boolean;       // 這一題的聲音引擎已經接著播過了
  }>;
  browseBy?: readonly string[];   // 語言首頁依哪些條件分組列出（名詞依 theme）
}
```

- **分工：** drill 管出題內容、判題、畫面；引擎管抽題、到期、寫紀錄、結算、重測、標記、念答案。
- **語言包**（`src/packs/<lang>/index.ts`）：`{ id, name, files, planFile?, drills, mainMode, speech, lexicon?, lexiconTypes?, glossRules?, coverage?, gist?, gate? }`。語言包是用到才載入的（`src/packs/registry.ts`）。
  - `mainMode` 對回 LEARNING 的「轉移」，它怎麼排今天的三步在下面的「主模式」。
  - `lexicon` 給文章的點字註解和可理解度（第 11 節），`lexiconTypes` 列出它會讀哪幾種內容，沒有練習在用的型態（基礎字表）app 才知道要先載。
  - `glossRules`：查字的規則，現在只有一條「整個字對不到時拆開查」（法文開了）。`coverage: false`：文章清單不標可理解度（法文）。
  - `gist: 'target'`：聽完說大意那一步改成用這個語言說（英文開了）；沒寫是用中文說。
  - `speech` 的線索多一個可以不寫的 `cast`：對話裡其他說話者用的聲音，照名字排先後。有寫的語言每個人一個聲音（第 10 節；英文寫了）。
  - 沒有 `lexicon` 的語言（英文）沒有逐字的註解：讀的時候點一行，看到的是那一行的中文和說明。
  - `gate` 留給之後的語言。
- **主模式**（`src/core/path.ts` 的 `pathPlan(mainMode)`，純函式）：

  | `mainMode` | 複習先顧哪一軸 | 聽讀那一篇要不要開口 | 第三步 |
  | --- | --- | --- | --- |
  | `type`、`speak`（德文是 `type`，英文是 `speak`） | `say` | 要（你來說、重述） | 說一句 |
  | `listen`、`read`（法文是 `listen`） | `read` | 不用 | 去看一段（站外） |

  - 「複習先顧哪一軸」：同一個項目有兩種出法時，今天的複習出主模式那一軸的（第 8 節）。現在沒有這種項目：英文要說出口的（說法）和聽得懂就好的（小句子）是兩種內容，各有一個練習。
  - 用到它的地方：`services/round.ts`（取題）、`services/today.ts`（把它放進今天的路）、`core/daily.ts` 和首頁（第三步叫什麼）、`views/textpath.logic.ts`（小步驟）、`screens/Today.tsx`（第三步的畫面）。
  - 文章前面的大意不看主模式，看內容：文章有寫 `intro` 才有那一步。
- **打字題共用一個輸入框元件**（`src/packs/field.tsx`）：關掉自動修正與拼字檢查、輸入法選字的 Enter 不送出、回饋時不能改、換題清空但沿用同一個 `<input>`。
- **`browseBy`** 的每個條件各列一組範圍。顯示名查 `pack.json` 的 `themes` 或 `labels[條件]`；查不到的（句子的 `lesson`）就列出題目裡實際出現的值。

**共用的練習：先播音再作答**（`src/packs/shared/listen.logic.ts` 加 `listen.view.tsx`）。聲音先出來，畫面上沒有字；按了才看到字和意思；自己按聽懂了沒。

- 語言包只給 id、名字和語言代碼：`listenDrill({ id: 'fr.listen', label: '聽懂', lang: 'fr' })`。名字也是畫面最上面那一行的開頭。出的是 `phrase`（可以換成別種內容）。之後日文（對方說的話）、英文（聽得懂就好的字）、德文（數字和時間）都用這一個。
- 它是自評的（`selfRated`）、只用按的（`input: 'tap'`），狀態記在 `read` 那一軸。回答是 `{ ok }`，`typed` 是空的，`expected` 是那一句。結算列和其他練習一樣：上面是中文，下面是那一句。
- 題目是聲音：`say(q, 'prompt')` 回要念的那一句（`say` 欄位，沒有就是 `text`），看答案時念同一句。**聲音由引擎播**，練習不碰語音（第 10 節）。
- 畫面是固定的三塊，手機上連點兩下才不會做出沒打算做的事：
  - 上面一塊固定高度（208px，是寫死的高度，不是最小高度）：還沒看答案是一行提示，看了是答案（字、中文、口語的樣子、備註）。答案比它長就在這一塊裡面捲，下面的按鈕不動。
  - 第一排：還沒看答案是「▶ 聽」，看了是「✗ 沒聽懂／✓ 聽懂了」。
  - 第二排：「看答案」，看了就沒有。
  - 所以按完「聽懂了」，下一題同一個位置是「▶ 再聽一次」，不是「看答案」：連點兩下最多再聽一次，不會把下一題翻開。在「看答案」上連點兩下，第二下落在空的地方，不會落在評分的按鈕上。
  - 這兩件事靠的是版面，jsdom 測不到；在瀏覽器量過（20.11）。
  - 引擎說這一次沒有念出去（`onListen` 回 false：沒有語音）時不算聽過，提示和主要的按鈕不變。
- 沒有回饋畫面、新題第一次不算、只重測錯題、結算頁改標，全部照自評練習現有的規則（第 8 節）。

**共用的練習：說出口**（`src/packs/shared/chunk.logic.ts` 加 `chunk.view.tsx`）。看一個情境（有的題是先聽對方講一句），先說出口，再看示範，自己按說出來了沒。設計和依據在 23.5。

- 語言包只給 id、名字和語言代碼：`chunkDrill({ id: 'en.chunk', label: '說出口', lang: 'en' })`。出的是 `chunk`（說法）。
- 自評（`selfRated`）、只用按的（`input: 'tap'`），狀態記在 `say` 那一軸。回答是 `{ ok }`，`typed` 是空的，`expected` 是示範的那一句（不含星號）。結算列上面是情境，下面是示範的那一句。
- **一題出一個場合，輪著出**（`src/core/variants.ts` 的 `pickVariant`，純函式）：上次沒說出來的那個場合先出，再來是還沒出過的（照內容的順序），都出過就出最久沒出的。哪個場合記在 `Question.variant`（`u1`、`u2`…）和 `ItemState.variants`，和德文動詞的人稱是同一套欄位。
- 題目是不是聲音看這個場合：有 `heard` 的，`say(q, 'prompt')` 回對方那一句；沒有的回 null，進來不出聲。看答案時念示範。`voice()`：對方那一句是第 1 個說話者，示範是第 0 個（主要的聲音）。
- 畫面和「聽懂」同一個做法，固定的三塊：上面一塊還沒看答案是情境，看了是對方那一句、示範（標出來的那一塊加粗加底線）、中文、直白的說法、這一塊的意思、說明；它的高度不看內容、只看螢幕（最少 264px，螢幕夠高就撐到最多 360px，`chunk.css`），所以同一台手機上每一題一樣高，比它長的在裡面捲；第一排還沒看答案是「▶ 聽」（只看情境的題是空的），看了是「✗ 還沒／✓ 說出來了」；第二排是「看答案」，看了換成一行字「只看粗體的那一塊：說出來了嗎？」。
- 沒有回饋畫面、新題第一次不算、只重測沒說出來的、結算頁改標，全部照自評練習現有的規則。重測出的是同一個場合。

英文有兩個練習，都是共用的：

| id | 名稱 | 出什麼、答什麼 | 範圍條件 | `browseBy` |
| --- | --- | --- | --- | --- |
| `en.chunk` | 說出口 | 看情境（或先聽對方講一句），把那個說法說出口，看示範，自己按說出來了沒 | `sets`、`from` | `sets` |
| `en.listen` | 聽懂 | 聽一句小句子，想意思，看答案，自己按聽懂了沒 | `sets`、`from` | `sets` |

法文只有這一個練習：

| id | 名稱 | 出什麼、答什麼 | 範圍條件 |
| --- | --- | --- | --- |
| `fr.listen` | 聽懂 | 聽一句小句子，想意思，看答案，自己按聽懂了沒 | `from`（出自哪一篇） |

德文有七個練習：

| id | 名稱 | 出什麼、答什麼 | 範圍條件 | `browseBy` |
| --- | --- | --- | --- | --- |
| `de.noun` | 名詞性別 | 看中文，打「冠詞 + 德文」，可加複數 | `theme`、`gender` | `theme` |
| `de.verb` | 動詞反射 | 看「人稱 + 原形」，打變化形 | `kind`、`sets` | `sets`、`kind` |
| `de.case` | 格填空 | 句子裡的 `___` 填冠詞；`contr` 題填介詞加冠詞整段 | `caseType`、`artType`、`gender` | `caseType`、`artType` |
| `de.order` | 語序 | 點字塊排成句子 | — | — |
| `de.time` | 時間 | 看 `display` 打德文說法 | — | — |
| `de.number` | 數字 | 看 `display` 打德文 | — | — |
| `de.sentence` | 句子 | 看中文句意（有 `cue` 就用 `cue`），說或打出德文，看答案，自己按對或錯 | `source`、`lesson` | `source`、`lesson` |

### 名詞性別的判題

打「冠詞 + 德文」，可加「, 複數」。沿用舊頁面的比對規則：

- 比對前統一小寫、去掉 `.,!?`、把「…」當空白；`ß` 可以打 `ss`；`ä ö ü` 不接受 `ae oe ue`。
- 冠詞要對、單字要對；有打複數才檢查複數，可以帶 `die`。逗號接受全形的。
- 只有複數的名詞（`gender: "pl"`）冠詞是 `die`，不檢查複數。不可數名詞打了複數也不算錯。
- 有女性形的職業：`der` + 男性形或 `die` + 女性形都算對。（舊頁面這裡只認 `der`，連 `der` + 女性形也算對，是它的 bug。）
- 「不知道」等於交空白，算錯。

### 其他練習的判題

沿用舊頁面的規則。每一條在 `*.logic.test.ts` 都有案例。

- **動詞反射（`verb.logic.ts`）**
  - SRS 的單位是動詞，一題出一個人稱，記在 `Question.variant`。挑人稱的順序：上次答錯的人稱先出；再來是還沒出過的；都出過就出最久沒出的。同分用注入的亂數挑。看的是 `ItemState.variants`。
  - 答案是 `forms[人稱]`，用 `normLoose` 比對。前面多打主詞也算對（`du bist`）。可分動詞的「…」當空白（`steige ein`）。反身動詞要連代名詞一起答（`entspanne mich`）。
  - `er` 這個人稱顯示成「er / sie / es」，所以主詞打 `er`、`sie`、`es` 都接受。（舊頁面只認 `er`。）
  - 念「人稱 + 變化形」，例如 `du bist`。
- **格填空（`case.logic.ts`）**
  - `norm(打的字) === norm(answer)`。`contr` 題要打整段（`im`、`in der`）。
  - 可以按「提示」看選項：`item.options`，沒有就用 `pack.json` 的 `options[artType]`。選項只是顯示，不能點來作答（不做選擇模式）。看過提示不影響判定。
  - 答完顯示 `trigger`、`note`、名詞與性別。念整句（`___` 換成答案）。
- **語序（`order.logic.ts`）**
  - 字塊的順序在 `build` 時用注入的亂數洗好，而且不會剛好等於正解。
  - 排好的字塊用空白接起來，和 `answer` 或任一個 `alt` 做 `norm` 比對。排完才能按「檢查」；「不知道」交出目前排的，算錯。
  - `hint` 顯示在題目下。答完顯示正解、其他也對的排法、`note`。念 `answer`。
- **時間、數字（`readout.logic.ts`，兩個練習共用）**
  - `answer` 或任一個 `alt` 用 `normLoose` 相等就對。
  - 時間的 `hint`（口語或正式）顯示在題目下。念 `say`，沒有就念 `answer`。
- **句子（`sentence.logic.ts`）**
  - 自評（`selfRated`）。回答是 `{ typed, ok }`：`typed` 是使用者打的字（沒打就是空字串），`ok` 是自己按的對或錯。`judge` 只是把它轉成 `Verdict`，`expected` 是句子本身。
  - 畫面：題目 → 輸入框（可以不打）→「看答案」→ 顯示正解，以及自己打的字 →「錯」或「對」。
  - 按「看答案」的那一下，view 在同一個點擊裡呼叫 `onReveal()`；引擎在這個呼叫裡念正解（設定開著「答完念一次正解」時），並在題目下方放「再念一次」。drill 自己不碰語音。
  - 按完對或錯，引擎寫紀錄後直接到下一題，沒有回饋畫面。

## 8. 回合

`src/core/round.ts`，純函式。

```ts
planRound(input: {
  mode: 'due' | 'scope';
  candidates: Candidate[];        // 範圍內可出的 (item, drill)
  core?: ItemId[];                // due 模式：核心集，照新題進來的順序
  fill?: Candidate[];             // due 模式：還有位置時，從這裡挑沒練過的加進來
  newLimit?: number;              // due 模式：一輪最多幾題沒練過的，預設 3
  states: ReadonlyMap<string, ItemState>;
  today: Day; rng: Rng;
  limit?: number;                 // 這個語言包一輪最多幾題；預設 10，最多 20
  size?: number;                  // 這一輪要幾題；沒給就是上限，給得比上限多也不會超過
  only?: ReadonlySet<string>;     // 只重測錯題
}): Candidate[];

reduceRound(state: RoundState, event: RoundEvent): RoundState;   // 作答 → 回饋 → … → 結算
```

取題規則：

1. **到期模式**（今天的複習）。上限 10，依序填：
   1. 核心集裡到期的，等最久的先。
   2. 核心集裡還沒練過的，照名單的順序。
   3. 其他到期的，等最久的先。
   4. 週計畫目前這一段裡還沒練過的。

   第 2 和第 4 合起來一輪最多 3 題（`NEW_PER_ROUND`）。沒有題可加就不加，一輪可以不滿 10 題。

   **題數由內容決定：** `pack.json` 的 `review: { size, newPerRound }` 可以換掉 10 和 3（`services/round.ts` 的 `roundLimits`）。法文是 12 和 2；德文沒寫。範圍模式和只重測錯題也用同一個上限。

   **新題可以等它出自的那一篇聽讀過：** `pack.json` 的 `review.afterText: true`（英文）。開了之後，第 2、第 4 兩種新題只收「沒寫 `from`」或「`from` 那一篇在今天之前有聽讀紀錄」的（`services/round.ts` 的 `newItemReady`，讀的是文章的聽讀紀錄）。已經有狀態的題照到期出，不看這一條；範圍模式和只重測錯題也不看。看「今天之前」是因為當天聽讀完那一篇，第一步的題數不能跟著變。沒開的語言取題和原本一模一樣（23.5）。

   **照主模式取題：** 候選的題（`allCandidates`）裡，主模式那一軸的練習排前面（第 7 節）。取題一個項目只留第一個候選，所以同一個項目有兩種出法時，出的是主模式那一種。同一軸的練習維持語言包列的順序，所以每種內容只有一個練習、都在 `say` 那一軸的德文，候選的順序和取題的結果都和原本一樣（有測試）。
2. **範圍模式**（語言首頁、清單或文法卡的「去練」）：到期的先出，再來是沒練過的，最後依「最久沒出」排。所以重複出現的一定是範圍裡最久沒出的那幾題；還有沒出過的題時，會先把它們出完。這就是「範圍內每題各出一次才重複」，跨回合也成立，不必另存抽籤桶。範圍模式不看核心集，新題也沒有 3 題的上限。
3. 上限 10（語言包可以另外設）。一輪內同一題不重複（唯一的例外是下面的「再問一次」）；同一個動詞一輪只出一個人稱，同一個說法一輪只出一個場合。
4. 照類型輪流發，相鄰兩題盡量不同類型。
5. 只重測錯題用同一個函式，把候選限制在錯的那幾題。

**新題和忘掉的題分開算**（到期模式和範圍模式都一樣）。新題＝開始這一輪時沒有狀態的題。

| 新題的作答 | 結果 |
| --- | --- |
| 第一次，答對 | 第 1 階，3 天後到期，狀態「會」 |
| 第一次，答錯 | 作答紀錄照寫，多記 `fresh: true`；不寫狀態，所以不是「弱」。這一輪多一題，排在最後再問同一題 |
| 再問一次，答對 | 第 0 階，明天到期，狀態「會」 |
| 再問一次，答錯 | 第 0 階，明天到期，狀態「弱」。看過答案之後還是錯，才算弱 |

- `RoundState` 記原本排了幾題（`base`）、加上再問的共幾題（`total`）、哪幾題要再問（`reasks`）。再問的那一次是同一題（動詞也是同一個人稱），只換一個 `qid`，畫面才會當成新的一題。
- 沒做到再問一次就離開，這一題仍然是新題。
- 畫面會說明：回饋時寫「這是新題，第一次不算。這一輪的最後會再問一次」。自評的練習沒有回饋畫面，所以說明放在下一題的上面。再問的那一題上面寫「剛剛的新題，再問一次」。
- 結算頁一題一列（`finalResults`），新題列的是最後一次作答。分數只算不是新題的（`roundScore`）；新題另外一行（`newItemScore`：幾題、第一次就會幾題、再問一次會了幾題）。
- 錯誤模式的統計不算 `fresh` 的那一筆：沒學過，不是哪一種錯。

寫入規則（`src/app/services/round.ts`）：

- 每答一題就寫一筆 attempt 並更新該題狀態，對錯都寫。新題第一次答錯只寫 attempt。
- 回合紀錄只在答完最後一題時寫一次（含再問的）；中途離開不留回合紀錄。回合紀錄一題算一次，看每一題最後一次作答。
- 結算頁的「標弱／標會」覆寫那一題的判定：以開始這一輪時的狀態重新套用規則，attempt 記 `overridden`，回合紀錄的答對數跟著改。標來標去結果都一致。新題第一次答錯的那一筆不能改，改的是它再問的那一次。
- 自評的練習（`selfRated`）：`RoundSession.answer()` 寫完紀錄就直接推到下一題，不停在回饋。結算頁照樣可以改標。
- 只重測錯題時題目會重新 `build`，動詞因此會再出剛剛答錯的那個人稱（它在 `variants` 裡是錯的）。
- `countDueRound()`：現在開一輪今天的複習會有幾題。首頁用它寫「複習 N 題」。

## 9. SRS

`src/core/srs.ts`，間隔 3／7／14／30／60／120／240 天，階數 0–7。

| 情況 | 結果 |
| --- | --- |
| 答對，新題 | 第 1 階，3 天後到期，狀態「會」 |
| 答對，新題的再問一次 | 第 0 階，明天到期，狀態「會」（第 8 節） |
| 答對，已到期 | 升一階，從今天起算，狀態「會」 |
| 答對，已到期，而且已經在第 7 階 | 畢業：記 `retired`（哪一天），不再算到期、不再進今天的複習 |
| 答對，還沒到期，狀態「會」 | 不升階，到期日從今天重新起算（第 0 階的不動） |
| 答對，還沒到期，狀態「弱」 | 不變。這是當天答錯後再答對（同一輪重測或另開一輪） |
| 答對，已經畢業 | 只記看過，還是畢業 |
| 答錯 | 回第 0 階，狀態「弱」，明天到期。畢業的題也一樣，畢業取消 |

- 一題一天最多升一階（升階後到期日在未來，自然成立）。
- 間隔往後延的理由是容量：到 30 天就不再拉長的話，一次 10 題顧得到的題數很快就滿了（LEARNING.md 的「間隔」）。1A、1B 留下的進度不用轉換：到期日照舊，下一次答對才用到新的階。
- 最早的畢業在一年多以後，所以這條規則現在只有測試跑得到。
- 「到期 N」＝到期日 ≤ 今天、沒有畢業、而且有 drill 可出的題數。不算逾期幾天，不累計。語言首頁顯示它；首頁不顯示（第 11 節）。
- 「弱變會幾個」數 `statusFrom === 'weak'`、狀態是「會」、而且 `statusSince` 在這週內的題。

## 10. 語音

`src/speech/tts.ts`。`speechSynthesis` 以參數注入，測試用 `src/speech/mock.ts`。

- `voices(locale)`：依語言列出裝置的 voice，完全相符的地區在前。處理 `voiceschanged`，並在開頭三秒輪詢補抓。
- **每個語言用哪個聲音**（`app/services/speech.ts`）。設定裡存的聲音有兩種來源，站對它們不一樣：
  - **使用者在這台裝置的設定頁自己選的**（`chooseVoice`）：站不動它。哪一個是自己選的，記在只屬於這台裝置的一筆紀錄（`getLocal('voiceChosen')`，一個語言一筆，不進匯出檔）：聲音的識別碼每台裝置不一樣，從別台匯入的設定裡選的那一個，在這台不算數。
  - **站照名字挑的預設**（`ensureDefaultVoice`）：只會換成更好的。機械聲換成人聲、別的地區換成對的地區、內建的換成下載的高品質版本；沒有更好的就留著，不會因為清單換了順序就換來換去。
  - **聲音的清單不可靠**（手機上有時晚到、有時不完整），所以有兩條：站挑的時候只存人聲，這個語言一時只看得到機械聲就這一次照念、不存；存著的聲音一時不在清單上不蓋掉它，這一次用挑到的念，等它回來。原本是「不在清單上就重猜並存下來」：清單有一次只看得到機械聲，存下來的就是機械聲，之後一直是它。
  - 兩個都是「讀設定、改一個語言、整份寫回去」，所以排著做（同一個佇列）：設定頁同時替每個語言挑一次，不排隊的話後寫的會把先寫的蓋掉；使用者剛好在這時候自己選，也是後面那一個算數。
- **怎麼挑**（`guessVoice`，線索在語言包的 `speech`）：一級一級看品質，同一級裡照偏好名單的順序；使用者自己下載的那兩級就算偏好名單沒列到、也不在迴避名單裡，就比內建的先；內建的只認偏好名單上的名字，都沒有才用不在迴避名單裡的第一個人聲。完全相符的地區有人聲就不看其他地區。
  - **品質看識別碼**（`voiceGrade`）：Safari 給的 `voiceURI` 就是系統的識別碼，中間那一段寫的就是哪一級（`com.apple.voice.compact.de-DE.Anna`）。看不出來才看名字：名字裡那幾個字是照系統的語言顯示的，每一版叫法不一樣。
  - **機械聲是共用的名單**（`ROBOTIC_VOICES`）：蘋果裝置的清單照字母排，每個語言最前面都是 Eddy、Flo、Grandma、Grandpa、Reed、Rocko、Sandy、Shelley 這一組（法文（法國）的那一組裡是 Jacques，不是 Reed）；英文（美國）另外有 19 個舊的合成聲音和搞笑的聲音。每個語言挑聲音時都排除它們，語言包不用各自再列；這個語言只剩機械聲時才用。名單怎麼對出來的在 21.3。
  - **設定頁**：選單顯示的是現在會用的那一個（`voiceInUse`：存著的在這台裝置上就是它，不然是站挑的），所以看到的永遠是按試聽會聽到的。機械聲排到清單後面、名字後面標「（機械聲）」；現在用的是機械聲時多一行說明。有語言用的是內建的一般版本時，語音那一塊最下面有一行收著的「想要更自然的聲音？」，寫是哪幾個語言、到手機的哪裡下載：站沒辦法替使用者下載。
  - **還沒存就要念的時候也照線索挑。** `SpeakOptions.hints`：指定的 voice 不能用時（設定裡還沒有、或不在這台裝置上），用同一套線索挑，不是用清單的第一個。`services/speech.ts` 的 `speakOptions` 會帶上語言包的線索。
- 語速 0.75／1／1.25。
- **對話裡每個說話者一個聲音**（只有語言包的 `speech` 寫了 `cast` 的語言；現在是英文。設計在 23.5）。
  - `SpeakOptions` 多兩個可以不給的欄位：`slot`（第幾個說話者，0 或沒給是主要的聲音）和 `cast`（其他說話者用的聲音，照名字排先後）。兩個都給、而且 `slot` 是 1 以上，才會換聲音。
  - 挑哪一個是純函式 `castVoices(voices, main, cast, count)`：第 0 個是主要的聲音；其他人先照 `cast` 的名字順序、再照清單的順序，從別的人聲裡挑。機械聲不挑；同一個人的另一個版本（一般的和下載的高品質版）不算第二個聲音；人聲不夠就輪著用，只有一個人聲時每個人都是它。聲音的清單還沒來時照念，讓瀏覽器依語言挑。
  - `services/speech.ts` 的 `speakOptions(settings, lang, hints, slot?)`：語言包沒有寫 `cast`、或 `slot` 是 0，回的東西和原本一模一樣，所以德文、法文交給語音的每一句都不變。
  - 誰是第幾個：文章裡使用者當的那個人（`role`）是第 0 個，其他人照出現的順序（`views/roleplay.logic.ts` 的 `voiceSlots`，純函式）；旁白用主要的聲音。檢視只多傳一個號碼（`ReaderCore.cast` 開著時），不知道是哪個聲音。練習用 `DrillLogic.voice()`：說出口的題，對方那一句是第 1 個，示範是第 0 個。
  - 其他人的聲音是當場挑的，不存進設定。設定頁在那個語言的聲音下面寫出現在是哪幾個（`otherVoicesInUse`）；這台裝置只有一個人聲時，寫明每個人都是同一個聲音。
- `speakNow()` 給點擊或按鍵的同步呼叫；`enqueue()` 給自動念與連播。iOS 每次載入後的第一句一定要走 `speakNow()`。
- 沒有該語言的 voice 時回傳 `no-voice`，畫面顯示提示，不報錯。voice 清單還沒載入時照念，讓瀏覽器依語言挑。
- 回合裡「答完念一次正解」：`onAnswer` 在同一個同步呼叫裡先判題、再 `speakNow()`，寫入 IndexedDB 放在後面，不先 `await`。自評的練習改在 `onReveal`（按「看答案」）的同一個呼叫裡念。
- **題目是聲音的練習**（`drill.say(q, 'prompt')` 回的不是 null；現在是先播音再作答）：題目由回合畫面播，練習不碰語音。
  - 練習的「▶ 聽」按了通知引擎（`onListen`），引擎在同一個點擊裡 `speakNow()`。
  - 換到下一題的那一下（上一題按完對錯，或按「下一題」），引擎在同一個點擊裡接著念下一題的題目，並告訴練習這一題已經播過（`promptPlayed`）。新題再問一次的那一題也一樣。
  - 所以一輪的第一題要自己按「▶ 聽」：每次載入後的第一句一定要在點擊裡，而進到回合的那一下還在載內容。重新開一輪（只重測錯題、再一輪）的第一題也一樣要自己按。
  - 題目的聲音不看「答完念一次正解」那個開關：它是題目，不是正解。看答案時要不要再念一次才看那個開關。
  - 做完最後一題進結算頁時不念任何東西。
  - 沒有這個語言的語音：畫面說明聽不到，照樣可以按「看答案」用看的。瀏覽器根本不能念（`unsupported`）時，題目是聲音的練習也說明；其他練習只是少念一次正解，照舊不說。
  - 沒念出去就不算播過：`onListen` 回 false，`promptPlayed` 不會是 true，畫面不會寫「聽到了什麼？」。
- **文章的一行念的是 `say ?? text`**（`views/textpath.logic.ts` 的 `spokenText`）。合成語音有些字照字面念不對：法文句尾的 plus 它常常猜錯，「沒有了」念成「還有更多」。那一行另外寫 `say`（把 plus 寫成 plu），每一個會念出一行的地方（今天的路的大意、聽、讀、對照、說一句；文章的讀、聽、你來說）都用同一個函式，畫面上的字不變。
- `SpeakOptions` 可以帶 `onStart`、`onEnd`（念完或出錯都算結束）。連播靠它標出現在念到哪一行；它們是瀏覽器的語音事件，不是計時器。
- 檢視的播音由 `src/app/speaker.ts` 的 `useSpeaker()` 提供：`speak(text, voice?)` 念一句、`playAll(texts, { line, done }, voices?)` 連播（第一句 `speakNow()`，其餘 `enqueue()`，都在同一個點擊裡排好）、`stop()`。檢視只拿到這三個 callback；`voice`、`voices` 是第幾個說話者，只有每個人一個聲音的語言才會給。
- 播音什麼時候停：
  - 按「■ 停止」，或開始念別的（`speakNow()` 會打斷正在念的）。
  - 離開畫面：`useSpeaker()` 卸載時停。
  - 文章裡會播音的那一塊從畫面上拿掉：換模式、重述時把原文蓋回去、換一篇。換模式只是網址的 `mode` 變了，畫面不會卸載，所以由 `TextReader` 在那一塊（行列表、你來說）卸載時呼叫 `onStop`。這樣不會有「聽得到、但畫面上沒有停止鍵」的時候。
  - `cancel()` 只在有東西在念或排隊時才去叫瀏覽器停；沒在念就不叫（理由和 `speakNow()` 一樣：有些 Safari 會連接下來那一句一起取消）。

## 11. 畫面與路由

hash 路由（GitHub Pages 沒有 SPA fallback，這樣 deep link 不會 404）。

| 路由 | 畫面 |
| --- | --- |
| `#/` | 首頁：今天是哪個語言、一顆按鈕、三步寫明今天做什麼；語言（一個語言一列，寫下一步）；這週（同一張也是週表） |
| `#/de` | 德文首頁：今天可以做的三步（不看週表）、計畫到哪裡、收著的「自己挑著練」（文章與檢視的入口、每個練習的範圍）、網路上的資源 |
| `#/de/round?src=due` | 今天的複習一輪 |
| `#/de/round?src=due&path=1` | 今天的路的第一步：同一輪，結算頁主要的按鈕是接第二步。多帶 `back=lang` 是從語言首頁開始的：離開、做完回語言首頁，而且不看週表（`back=plan` 是從計畫頁，回計畫頁） |
| `#/de/today` | 今天的路的第二、三步：聽讀今天這一篇、說一句、結束畫面。`back` 同上 |
| `#/de/round?drill=de.noun&theme=furniture,objects` | 指定範圍的一輪 |
| `#/de/texts` | 文章清單：課堂的對話在最上面，其他的分兩級 |
| `#/de/text/tx016?mode=listen` | 一篇文章。`mode`：`read`（預設）、`listen`、`retell`、`speak`。`back=plan` 是從計畫頁打開的：返回是計畫頁 |
| `#/de/sentences?source=own` | 句子庫。`source`：`own`、`textbook`，不寫是全部 |
| `#/de/grammar?family=語序` | 文法卡。`family` 篩家族，`ids` 指定幾張 |
| `#/de/errors` | 錯誤模式 |
| `#/de/plan` | 計畫：文章照順序、每一篇做到第幾次；複習哪一天到期幾題、穩了幾題；原本的週計畫收在最下面。每個有語言包的語言都有這一頁（第 25 節） |
| `#/settings` | 首頁（那一句、舊頁面的網址）、不公開的教材（登入）、語音（有語言包的語言各一列）、外觀、匯出匯入、版本 |

上面的 `de` 換成 `fr` 就是法文的：`#/fr`、`#/fr/round?src=due&path=1`、`#/fr/today`、`#/fr/texts`、`#/fr/text/tx001`、`#/fr/round?drill=fr.listen`。法文沒有句子庫、文法卡、錯誤模式、週計畫，語言首頁就不列那幾個入口，計畫頁也沒有最下面那一塊。英文也一樣換成 `en`：`#/en`、`#/en/round?src=due&path=1`、`#/en/today`、`#/en/texts`、`#/en/text/tx101?mode=speak`、`#/en/round?drill=en.chunk&sets=teach`。

### 首頁與今天的路

對回 LEARNING.md 第三節：每個語言都有同樣的三步，進去之後全程不用選。首頁最大的那一顆「開始」是週表排到的語言；別的語言的三步從它自己的語言首頁開始（下面「語言首頁與計畫頁」，設計在第 25 節）。

**今天是哪個語言**由週表決定（`src/core/schedule.ts`）：`Settings.schedule` 的 `'0'`–`'6'` → 語言或 `flex`。沒設定的日子是彈性日：德文，只有第一步。週表一開始是空的，使用者在首頁點格子設定（點一格換成下一個：德、法、英、日、西、彈性；有語言包的在前）；使用者的週表不寫進公開的程式。週表只回答首頁今天那張卡給哪個語言，不看幾天沒碰，也不引用 `plan` 和 `srs`；語言首頁上的三步不看它。

**三步做到哪**從既有的紀錄推導（`src/core/daily.ts`），不另外存「今天做到哪」：

| 步 | 內容 | 算做完 |
| --- | --- | --- |
| ① 複習 | 今天的複習一輪（第 8 節） | 今天有一筆 `source: 'due'` 的回合紀錄；或今天沒有題可出 |
| ② 聽讀 | 今天這一篇 | 今天這一篇的讀聽紀錄裡有今天的一筆 |
| ③ 說 | 拿那一篇的一句，換成自己的事說出來。站不錄音、不批改 | 那一筆標了 `said` |

- **第三步看語言的主模式**（第 7 節）。德文是「說一句」。聽和讀為主的語言（法文）是「去看一段」：開一段站外的影片，回來按「看了」，那一筆標 `out`。站不知道實際看了沒有，和「說了」一樣是自己按的。一個語言只會有其中一種。
- 首頁今天那張卡在彈性日只有第一步；這個語言沒有文章時也只有第一步。從語言首頁開始的一律是完整的三步。
- 只做第一步也算一天。第一步的結算頁先寫「今天算數了」，主要的按鈕是「接著聽今天這一篇」；「只重測錯題」和「今天先到這裡」是次要的。彈性日的主要按鈕是「今天先到這裡」，「接著聽一篇」是次要的。從語言首頁或計畫頁開始的（網址帶 `back`）不看週表，主要的按鈕一律是「接著聽今天這一篇」。
- 每個畫面只有一顆主要的按鈕。三步走完是一個結束畫面，只有一顆回去的按鈕：從首頁進來的是「回首頁」，從語言首頁進來的是回那個語言，從計畫頁進來的是「回計畫」。
- 把週表、到期數、讀聽紀錄合起來的是 `src/app/services/today.ts`（只讀不寫）。三種時間在這裡才碰在一起。它分兩份：
  - `loadHome()`：今天是哪個語言、今天的複習做了沒、這週、每個語言、週表。只讀使用者的資料，不等內容。
  - `loadLangToday()`：三步做到哪、今天幾題（其中到期的幾題、新的幾題）、今天這一篇、這個語言的三步怎麼排（`plan`，從主模式來）。要等內容載入。`flex` 給 `false` 就是完整的三步：語言首頁、首頁語言那幾列都這樣叫。
- **回到前景就重算今天**（`src/app/hooks.ts` 的 `useForeground()`）：手機上這個站常常整晚留在記憶體裡，隔天打開時畫面沒有重新載入。首頁和今天的畫面在頁面從背景回來、從上一頁回來、視窗重新拿到焦點時重算。靠的是瀏覽器的事件，不是計時器。

**首頁**（`src/app/screens/Home.tsx`）由上到下三塊：今天、語言、這週。下面照原本的編號寫，畫面上語言排在這週的上面（2027-01-02 起，25.4）。

1. **今天。** 「今天：德文」、一顆按鈕、三步（一步一列；做完的那一列塗色，前面的號碼換成勾）。
   - 三步寫明今天實際做什麼（`src/app/services/steps.ts`，25.2）：第二步寫是哪一篇、這一次做什麼（「聽讀〈…〉」「只聽〈…〉」「重述〈…〉」）；第三步是「說一句」或「去看一段」。
   - 第一步寫今天幾題：10 題以上寫「複習 10 題」，不到 10 題寫實際的數字（含會加進來的新題），沒有題可出就直接標成做完，寫「沒有到期」。不顯示累計的到期數。
   - 每一步固定一列、一行，一樣高；字太長就在最後截掉，不折行，下面的東西才不會跟著跳。當天另外有一篇要先重述時寫短的那一種（「重述一篇，再聽讀〈…〉」），兩篇的名字在語言首頁寫全。原本是三格排成一排，每一格只放得下六個字左右。
   - 三步下面固定是兩格（`Steps.tsx` 的 `PathFrame`）：一行狀態字、一格按鈕，高度都不變。內容晚一點才載入、或做到哪裡變了，這張卡都一樣高。
   - 按鈕的字跟著進度：「開始」→「接著聽今天這一篇」→「接著說一句」（法文是「接著去看一段」）。都做完就沒有按鈕，那一格換成一樣高的「今天做完了」。
   - 第一步做完、後面還有的時候，那一行狀態字寫「今天算數了」；沒有話要說的時候空著，位置照留。新題要等那一篇聽讀過的語言（`review.afterText`，英文）多一個條件：今天要真的做了什麼（做過一輪複習，或今天這一篇聽讀了）才寫。這種語言沒有題可複習是常態，第一天就是；什麼都還沒做就寫「今天算數了」，和下面「這週」那一格對不起來。德文、法文沒有開，照舊（沒有題可出的那一天一打開就寫）。
   - 第一步寫的題數到一輪的上限為止：德文是 10，法文是 12。
   - 按鈕下面顯示使用者在設定裡寫的那一句（`Settings.anchor`）；沒寫就不顯示。
   - 今天排到還沒有語言包的語言：按鈕是「開舊頁面」（開新分頁），下面一顆「記成今天碰過」。設定裡還沒貼網址時，主要的按鈕改成連到設定。
   - **「今天碰過」只在這張卡上記，記的是今天這個語言**（第 14 節第 38 點），每個語言都記得到：
     - 有語言包的語言：最下面安靜的一行「在別的地方練過了？記成今天碰過」，不是按鈕的樣子，不搶「開始」。上課、在對話裡練的那一天沒開站，也算這週碰過的一天。今天的複習做完了就不出現。按得到的範圍只有字那麼寬：記了沒有辦法取消，旁邊空白的地方不能一碰就記。
     - 還沒有語言包的語言：一顆看得到的按鈕，不等按過「開」才出現（練的地方在別的分頁或別的頁面，回來時站常常是重新載入的）。
     - 按了之後換成一樣高的一行「今天碰過了」，下面的東西不會動。
2. **這週，同一張也是週表。** 七格（週一到週日），每一格寫星期幾和那天排的語言（德、法、英、日、西；彈性日寫「彈」）；有作答、讀聽紀錄或「今天碰過」的那天塗色，今天那一格有框。七格下面永遠是一行小字：這週碰了幾天、聽讀幾篇、弱變會幾個。
   - 平常這七格不能按。右上角「改週表」按了才進入修改：每一格變成按鈕，點一下換成下一個語言，馬上存；下面那一行換成怎麼改；再按「改好了」回來。滑過去不會誤改。
   - **修改的時候，今天那張卡停在進入修改前的樣子**：不能按，顏色淡一點，按「改好了」才換成新的。今天是哪個語言一換，那張卡的高度就不一樣；跟著換的話，正在點的那七格會往上或往下跑，連點會點空，或按到「改好了」。
   - 整張都還沒設定、這週也還沒有任何紀錄時（剛開始用的裝置），七格下面那一行請使用者按「改週表」。
3. **語言。** 一個語言一列，永遠是同樣五個、同樣的順序（`src/packs/registry.ts` 的 `LANGS`：德、法、英、日、西）。整列是一個連結：有語言包的到語言首頁；日文開站裡的行前八天（第 19 節，同一個視窗）；其他的開貼過的舊頁面（新分頁），沒貼就到設定。
   - 一列兩行。第一行是語言的名字，後面小字寫上次碰是幾天前（今天碰過寫「今天碰過」，那一列塗色）。第二行：有語言包的寫這個語言今天的下一步（「下一步：複習 8 題」「下一步：只聽〈…〉」，三步都做完寫「今天做完了」；兩篇的那一天只寫接下來要做的那一篇）；沒有語言包的寫它開的是什麼（行前八天、舊頁面、到設定貼上舊頁面的網址）。右邊一個小標籤：「開始」、今天做過一部分是「接著」、做完是「做完了」；行前八天是「打開」。
   - 下一步照完整的三步算，不看週表（和語言首頁最上面那張卡同一份）。它要等那個語言的內容載入：整列不等它就可以按，那一行的位置先留著。
   - 不顯示累計的到期數：寫的題數一樣到一輪的上限為止。
   - 列裡沒有按鈕：「今天碰過」只在今天那張卡上記。
   - 這一塊不看週表：週表怎麼改，它都不會變長、變短或換順序（第 14 節第 38 點；原本照週表只列幾個、其他的收起來，使用者看過之後不要）。
   - 原本是一排五個小格，只寫上次碰是幾天前（第 21 節）。2027-01-02 改成一個語言一列，才放得下「下一步」（第 14 節第 48 點）。

點了什麼都不會讓別的東西移位：會換字的地方，換的都是一樣高的東西。唯一會動的一次，是按「改好了」而今天的語言換了。設計和量過的寬度在第 21 節；三步和語言改成一列一列之後量的在第 25 節。

最下面只有一種情況會多一行小字：不公開的教材登入失效，要重新登入（`CloudNote`）。它連到設定，不是按鈕。離線、雲端暫時連不上都不提，因為使用者不用做什麼。

首頁不放：練習的目錄、大的分數、累計的到期數、登入的入口。首頁只寫兩種東西：「今天碰過」和週表。

- **按鈕不等內容。** 「今天：德文」和那一顆按鈕只靠 `loadHome()` 就畫得出來；三步的細節等 `loadLangToday()`，在那之前三步那幾列的位置先留著（載入之後補上去時下面不會往下跳）。語言那幾列的「下一步」也一樣晚一點才補上。內容還沒載入（或載不到）時，按鈕先照「今天的複習做了沒」決定：還沒做是「開始」，做了是「接著今天的下一步」，彈性日做了就是做完了。內容載不到時在那一行狀態字裡說一聲，其他兩塊照常。
- **「今天碰過」記在按下去的那一天**，不是畫面上次算的那一天。
- **週表一格一格排隊寫**，每一次都從存著的那一張改。連點兩格、或同一格連點兩下，都不會有一下不見。

**今天這一篇**（`src/core/reading.ts` 的 `pickToday`）。同一篇在不同的日子遇到三次：

| 這一篇的狀況 | 今天做什麼 | 內容 |
| --- | --- | --- |
| 還沒在路上出現過 | `first` | 聽（原文遮住，連播一遍）→ 先用中文說說大意 → 讀（每行可播、點字看註解）→ 再聽一遍 |
| 上一次是 `first`，而且不是今天 | `again` | 只聽；是對話就接「你來說」 |
| 上一次是 `again`，已經過了 6 天 | `retell` | 重述：只給關鍵字，說完再打開原文 |

- **聽和讀為主的語言（法文）三次都不用開口**（`views/textpath.logic.ts` 的 `pathSteps`）：

  | 第幾次 | 要開口的語言（德文，就是上面那張表） | 聽和讀為主的語言（法文） |
  | --- | --- | --- |
  | `first` | 聽 → 說說大意 → 讀 → 再聽 | 一樣 |
  | `again` | 只聽；是對話就接「你來說」 | 只聽 |
  | `retell` | 重述 | 不看字再聽一遍 → 說說大意 → 打開原文對照 |

  - 「說說大意」一直是用中文說。紀錄上還是叫 `retell`，換的只是那一次做什麼。
  - **文章有寫大意（`intro`）的話，`first` 的最前面多一步「先讀大意」**：幾句很簡單的話，每一句可以聽、可以點字。這一條看內容，不看語言；德文的文章沒有寫，所以沒有。
- 不寫死星期幾，看的是這一篇上次做到哪。漏掉一天，下一次會接著做，不會跳過。
- 一天一篇：有等著做 `again` 的先做它，沒有才開新的一篇：課堂的對話先（不公開那一包的 `week`，新的在前，還沒開過的才開），再來是沒標 `listOnly` 的，照 `order`。德文補 A1 後半的八篇就是靠比較小的 `order` 排在其他公開短文前面（第 24 節）。有到了該重述的另一篇，排在當天那一篇的前面先做。照週表，大約一週用掉一篇新的。沒有新的可以開時，拿在路上開始過、最久沒碰的那一篇再重述一次。
- 標了 `listOnly` 的不會被開成新的一篇；但它只要在路上開始過（曾經是某一週的對話），之後的 `again`、`retell` 照樣會輪到，`week` 換成下一篇也不會斷掉。
- 先看「今天開始之前」每一篇做到哪來決定今天做什麼，再用今天的紀錄標出做完了沒。所以同一天不管打開幾次，挑到的都是同一篇；中途離開再回來，會接在還沒做的那一步。
- **同一天不換篇。** 內容可能在當天稍後才變（登入、在背景抓到新的一包）。今天已經有紀錄的那一篇就是今天這一篇；今天的畫面按過任何東西之後，內容就固定用那一份，讀到一半不會換掉。還沒按過的話就換成新的：隔天從背景回來時，畫面會比雲端快一步。
- 今天的畫面（`src/app/screens/Today.tsx`）的「今天」是進來時的那一天，回到前景時才重算；紀錄也記在那一天。做到一半跨過半夜，照原本那一天做完，不會按了沒反應，也不會做完馬上跳到隔天的下一次。
- 畫面是檢視 `src/views/TextPath.tsx`（小步驟在 `textpath.logic.ts`）：把文章檢視的讀、聽、重述、你來說接成一步一步，每一步一顆主要的按鈕。每一段聲音都由那一步的按鈕開始（第 10 節）。它只拿資料和 callback；紀錄由 `src/app/services/reading.ts` 寫，寫的同時記一筆「今天碰過」（`how: 'open'`）。
- **站外的那一步**是同一個檔的檢視 `OutStep`：
  - 顯示這一篇配的 `out`（要看什麼、一句怎麼看）；這一篇沒有寫就用 `pack.json` 的 `out`；都沒有就是一句通用的話。
  - 有連結：先是「開影片」（開新分頁），開過之後主要的按鈕換成「看了」。兩顆的位置不變。不開連結也按得了「看了」（在別的地方看了）。沒有連結就只有說明和「看了」。
  - 同一段會去看三次（跟著那一篇的三次），每一次的提示不一樣：先靠字幕看懂、再只看這個語言的字幕、最後先不看字幕（`outHint`）。依據是設計稿查到的：同一段看兩次比一次好，幾次之間換字幕的看法比每次都一樣好。
  - 這一篇的 `out` 寫了 `hint: false` 的話不顯示那一行，只顯示它自己寫的怎麼看：影片沒有字幕時，那三句不適用。
  - 連結只開 https 的（檢視自己再擋一次）；主機的清單由內容檢查擋（第 3 節）。
  - 按「看了」由 `services/reading.ts` 的 `recordOut` 記。它不是作答紀錄。

### 語言首頁與計畫頁

設計、數字的定義、為什麼在第 25 節；這裡只寫現在的樣子。

**語言首頁**（`src/app/screens/LangHome.tsx`）由上到下：

1. **今天可以做的**：這個語言今天的三步，一步一列，每一列兩行（做什麼、細節）；一顆主要的按鈕。不看週表，一律是完整的三步。從這裡開始的網址帶 `back=lang`，做完、離開回這一頁。今天做過一輪、還有到期的題時，多一顆次要的「再複習一輪」。
2. **計畫到哪裡**：文章走完幾篇、進行中幾篇、還沒開幾篇；題目穩了、正在記、還沒見過各幾題。連到計畫頁。
3. **自己挑著練**：收著的一列，展開是單獨開一輪複習、文章、句子庫、文法卡、錯誤模式的入口，和每個練習（「全部」一列，其他範圍收在「依範圍」裡）。展開過就維持展開，到重新載入為止。
4. **網路上的資源**（第 21 節）。

**計畫頁**（`src/app/screens/Plan.tsx`，檢視是 `src/views/PlanProgress.tsx`）：

- 文章：照走的順序一篇一列，三個圓點是三次做了幾次，狀態寫下一次做什麼、還要等幾天；標出現在這一篇和下一篇。點了開那一篇（今天要做、還沒做的那一篇開的是今天的路），返回是計畫頁。
- 複習：今天到期、明天、接下來一週各幾題；穩了、正在記、還沒見過各幾題；一輪怎麼出的說明。
- 原本的週計畫（`PlanChecklist`）：有週計畫的語言才有，收在最下面。
- 這一頁只讀。會寫的只有收著的那張週計畫的勾選（照舊）。

數字由 `src/app/services/progress.ts` 算（只讀）：讀聽紀錄經過 `core/reading.ts` 的 `textJourneys`，每題的狀態經過 `core/srs.ts` 的 `standingOf`、`dueForecast`。

### 回合畫面

- **鍵盤可以一路打下去：** 作答時 Enter 送出，回饋時 Enter 下一題。同一種練習連著出時沿用同一個輸入框，手機的鍵盤不會每題收起來再打開。
- **不同練習交替時的鍵盤：** 換到另一種要打字的練習時，舊的輸入框會被拿掉。回合畫面有一個看不見的輸入框（`.round-keeper`）；按「下一題」的那個呼叫裡先把焦點移給它，鍵盤就留著，新的輸入框出現後再把焦點接過去。下一題是排字塊（`input: 'arrange'`）就不接，鍵盤自然收起來。
- **色票與字型**沿用舊入口頁：IBM Plex Sans 加 Newsreader、灰白底、藍色重點，支援深色模式。德文的 der／die／das／複數四色是語意色（`--g-m`、`--g-f`、`--g-n`、`--g-pl`）。字型自架（`@fontsource`，只載 latin 子集），離線可用。tokens 在 `src/ui/tokens.css`。
- **介面文字不出現「落後」「補」「逾期」這類字**（有測試擋）。

### 檢視

`src/views/` 的元件只拿資料和 callback；資料的載入、連結的網址、播音、存檔都由 `src/app/screens/` 的同名畫面傳進去。檢視不出題、不寫作答紀錄。檢視不分語言：內容是哪個語言由 `lang` 傳進來，不寫死。

接點在 `src/app/services/`：`cloud.ts`（不公開的教材：登入、登出、背景更新，見下面）、`links.ts`（內容裡的連結 → 網址）、`errors.ts`（錯誤模式的統計）、`plan.ts`（週計畫的勾選與每日加練）、`reading.ts`（讀聽紀錄與點字紀錄的讀寫）、`coverage.ts`（詞條索引與每一篇的可理解度，只讀不寫）。

| 檢視 | 內容 | 會寫入的東西 |
| --- | --- | --- |
| 句子庫 `SentenceLibrary` | 我寫的／課本（依課分組）。每句可播音；展開看原句、為什麼改、錯誤分類、備註。每組有「去練」。課本句不公開，登入之後「課本」那一組才有東西；沒登入是 0 句 | 無 |
| 文法卡 `GrammarCards` | 依家族篩選。規則一直看得到；展開看說明、例句（可播音）、相關的錯誤模式。有連結的卡有「去練」 | 無 |
| 錯誤模式 `ErrorPatterns` | 一張表：每個模式在對話批改錯幾次、在練習錯幾次。歸不到模式的練習錯題依練習另外列 | 無 |
| 計畫做到哪裡 `PlanProgress` | 計畫頁上面兩塊：文章照走的順序、每一篇做到第幾次；複習哪一天到期幾題、穩了幾題（25.5） | 無 |
| 週計畫 `PlanChecklist` | 分段的打勾清單與每日加練。收在計畫頁的最下面 | `packState`（`kind: 'plan'`、`id: 'main'`、`value: { done }`） |
| 網路上的資源 `Resources` | 語言首頁的最下面：這個語言的網站和頻道（`pack.json` 的 `resources`），加上每個單元配的影片（文章的 `out`，收成一組）。都是連結，開新分頁 | 不寫任何東西 |
| 文章 `TextList`、`TextReader` | 清單：課堂的對話自己一組在最上面，照放上去的那一天分，最新的一組打開、舊的收成一行；其他的分兩級。每一篇標可理解度，這週的對話標「這週」。一篇裡面：讀、聽、重述、你來說 | 讀聽紀錄：在讀或聽的最下面按了「讀完了」「聽完了」才記一筆 `free`。點字紀錄：點開一個字的註解時記一筆。兩種都由畫面寫，檢視只通知（`onDone`、`onLookup`） |
| 今天這一篇 `TextPath`、`SayStep`、`OutStep` | 今天的路的第二、三步（見上面「首頁與今天的路」） | 讀聽紀錄、點字紀錄（同上，由畫面寫） |

- **錯誤模式的統計**（`src/core/errors.ts`，純函式）
  - 對話批改的次數是 `examples.length`。
  - 練習的次數：作答紀錄裡算錯的那些，題目落在模式 `match` 的範圍裡就算一次。範圍由該 drill 的 `pool()` 算，和「去練」同一套。一題可以同時落在不只一個模式裡。
  - 算不算錯看覆寫之後的結果：結算頁標成「會」的不算，猜對但標成「弱」的算。
  - 落不進任何模式的錯題，依練習列出次數和最近幾筆。
- **週計畫**（邏輯在 `src/core/plan.ts`）
  - 目前在哪一段由勾選推導：第一個驗收還沒勾的段。驗收勾了才進下一段。
  - 目前這一段和之前的段可以勾；之後的段只能看。
  - 不顯示「還有 N 項沒做」這類計數，也沒有日期。驗收文字裡的「2 秒內答」原樣顯示，由使用者自己判斷，站不計時。
  - 每日加練：今天的回合紀錄裡，`scopeLabel` 含有 `daily[].match` 的就標「今天做過」。
- **文章**
  - 讀：每行可播、可連播。點一個字看註解：基礎字表和題庫對得到的字帶出原形和中文，對不到的（這一篇的新字）只顯示整句中文與那一行的備註，所以新字的意思寫在那一行的 `note`。
    - 註解下面照順序是：整句中文、口語實際的樣子（那一行的 `spoken`）、備註（`note`）。
    - 字後面緊跟的標點和那個字包在不換行的一組裡，句號才不會自己掉到下一行。法文 `?`、`!`、`;`、`:` 前面的不換行空白也算進那一組：字是一顆按鈕，照規格瀏覽器可以在按鈕和不換行空白之間換行，不包進去的話問號會自己落到下一行行首（開發用的 Chromium 不會這樣斷，Safari 要在手機上看）。
    - 和英文長得像的字（詞條的 `alike`）：註解多一句「像英文的 …，念法不一樣」，旁邊可以單獨聽這個字。
    - 文章有寫大意的話，最上面多一塊收著的「大意」，點了才展開。這一篇配的站外影片不放在文章頁（原本每一篇最下面有一塊，使用者看過之後拿掉，第 14 節第 39 點）。
  - 聽：原文先遮住，連播時標出念到哪一行，每行可以個別打開。
  - 重述：隱藏原文，只給關鍵字；說完再打開原文對照。
  - 換模式、或把原文蓋回去，正在播的會停（見第 10 節）。
  - 你來說（`dialogue` 才有）：選自己是哪個說話者。對方的台詞和旁白自動播並顯示，我的台詞只給中文；按「看答案」顯示並念出來，再按「下一句」。流程在 `src/views/roleplay.logic.ts`。
  - 清單上每一篇標可理解度（見下面）。
- **點字註解**（`src/core/gloss.ts`，純函式）
  - 語言包的 `lexicon(itemsOf)` 回傳詞條：`{ itemId, type, lemma, zh, forms: [{ form, requires?, half?, joiners?, info? }], proper? }`。德文在 `src/packs/de/lexicon.logic.ts`：
    - 基礎字表：那個字本身加上 `forms`；形容詞沒寫 `forms` 就自動加字尾（schön → schöne、schöner、schönes、schönen、schönem）。人名地名標 `proper`。
    - 名詞：單數、複數、女性形。
    - 動詞：原形、六個人稱形、過去分詞。反身動詞只比對動詞本身。
  - 詞條索引由 `src/app/services/coverage.ts` 的 `loadGlossIndex` 建：語言包用 `lexiconTypes` 說它要讀哪幾種內容，基礎字表不是練習在用的型態，要另外載。同一份內容只建一次。
    - 回傳 `{ index, complete }`。某一種內容載不到（剛更新完就離線、基礎字表還沒抓過）不會讓整個索引失敗：用載到的建，標成不完整，下次再試。這時候題庫的名詞、動詞照樣有註解，但字表的字會被認成新字，所以**不記點字、也不標可理解度**。
    - 索引還在載的時候點的字先記著（`app/screens/Texts.tsx` 的 `useGloss`），載好了才寫點字紀錄：那時候才認得出這個字是誰。
  - 查的是「這一行的第幾個字」（`lookupAt(index, tokens, at)`），不是只看字形，因為同一個字在不同位置可以是不同的東西：
    - **大小寫。** 小寫的字對不到開頭大寫的字形：`morgen` 是「明天」，不是 `der Morgen`；`essen` 不是 `das Essen`。反過來不擋（句首的動詞是大寫）。
    - **可分動詞拆開的兩半。** 變位的那一半（`head`）配的是同一句裡、它後面最近的、在子句最後的那個前綴（`tail`）。一行可以有不只一句，句號、問號、驚嘆號、冒號、分號就是一句的結束。
      - 「在子句的最後」＝後面沒有東西了；或標點緊跟在它後面（句號、逗號、右引號）；或隔一個空白之後是破折號；或下一個字在 `joiners` 裡（德文是 und、oder、aber、denn、sondern，加上比較的 als、wie）。
      - 所以「Ich kaufe im Supermarkt ein.」的 `ein` 是 einkaufen 的前綴，「Ich kaufe ein Geschenk.」的 `ein` 是冠詞；句首的「Um acht …」不會因為後面有 `steige` 就變成 umsteigen；「Ich steige aus und steige dann ein.」的兩個 `steige` 各配各的。
      - 分不出來的一種：「Ich kaufe ein oder zwei Brote.」的 `ein` 後面是 oder，會被當成前綴。
    - **後面通常還接著別的字的字形**（`leads`；德文是 `pos: "art"` 的冠詞和所有格）落在子句最後時，排到其他意思後面：「Was darf es sein?」先列動詞 sein，「sein Bruder」先列「他的」。只影響順序，不會讓它查不到（「Nein, ich habe keine.」的 `keine` 照樣有註解）。
    - **順序。** 兩半都對上的排最前面；再來是上面那一條；不在句首的字，大小寫一樣的字形排前面（句中的 `Essen` 先列名詞、`Sie` 先列「您」）；其餘照詞條的順序，德文是基礎字表在前（`meine` 先列 mein，再列 meinen 的 ich）。
  - 一個字可以對到不只一個詞條，全部列出；同一個詞條只列一次。
  - **拆開查**（`GlossRules.split`，語言包用 `glossRules` 開；法文開了，德文沒有）。切字不變：`j'ai`、`l'ami`、`qu'est-ce`、`dis-moi` 在畫面上都是一個字、點一下。變的是查法：
    1. 先拿整個字去查。字表有收的（`c'est`、`est-ce`、`d'accord`、`dix-neuf`）就是一筆。
    2. 查不到，才在撇號和連字號的地方拆開，一段一段查（`lookupParts`）：`j'ai` 是 `j'`（je）和 `ai`（avoir）。撇號留在前面那一段；連字號連著的那一串本身是詞條的話不拆（`l'après-midi` 是 `l'` 和 `après-midi`）。註解照順序列出每一段，標出說的是哪一段。
    3. 每一段都對得到才算對到。有一段對不到，就是這一篇的新字：註解會說是哪一段沒有（照「段」比，`uncoveredPart`：查到的 la 不會把 laisse-la 的 laisse 削掉一塊），意思看那一行的 `note`。
    - 彎的撇號（’）一開始就換成直的再查，整個字和每一段都一樣；帶到畫面上的那一段的寫法也是直的。
    - 拆開會多列一筆不相干的詞條時，字表收整個字：`t'` 可以是 tu 也可以是 te，`s'` 可以是 se 也可以是 si，所以 `t'es`、`t'as`、`t'inquiète`、`s'il` 各收一筆，整個字查得到就不拆。
    - 還拆不好的（內容還沒用到）：撇號前面有連字號的 `va-t'en`；倒裝問句 `a-t-il` 中間那個沒有意思的 `t` 會讓整個字算新字。
    - 這個字算是誰（點字紀錄的鍵、內容檢查）：取第一段不是縮寫的那一段（`j'ai` 算 avoir，`l'ami` 算 ami）。
    - 沒開的語言完全走原本的路：德文的 `geht's`、`U-Bahn` 查到的和原本一模一樣。
  - **法文的詞條**（`src/packs/fr/lexicon.logic.ts`）：字表的每一筆是它本身加上 `forms`。會在母音前縮寫的字（je、me、te、tu、se、si、le、la、ne、de、que、ce…）自動多一個縮寫的字形（`j'`、`l'`、`qu'`…），字表裡不用另外寫。`t'` 同時對到 tu 和 te，兩個都列。`lemma`、`alike`、`note` 帶到註解上。
- **可理解度**（`src/core/coverage.ts`，純函式；對回 LEARNING.md 的「可理解輸入」）
  - 一篇文章裡的字，有多少落在已會字集裡。每個字先對到詞條，用的是點字註解的同一份索引和同一套查法：

    | 這個字 | 一開始 | 什麼時候變 |
    | --- | --- | --- |
    | 對得到基礎字表 | 會 | 點過註解之後算不會，直到之後又讀到它而沒有點 |
    | 對得到題庫的名詞、動詞 | 會 | 同上；另外，那一題的狀態是「弱」時算不會，答對就回來 |
    | 都對不到（文章帶進來的新字） | 不會 | 在兩個不同的日子讀到、都沒點，就算會 |

  - 「讀到」＝含這個字的任何一篇有讀的紀錄（`core/reading.ts` 的 `readDays`：`first`，或自己打開來讀的 `free`），而且那一天在最後一次點它之後。只聽不算。
  - 對得到詞條的字用詞條的 id 認，所以點了 `Tische`，`Tisch` 也跟著算不會。對不到的用字形認（`bezahle` 和 `bezahlen` 是兩個）。
  - 人名、地名和阿拉伯數字不算。每出現一次算一次；「新字 N 個」是不重複的個數。
  - 顯示（`views/TextList.tsx`）：每一篇標「好讀」（95% 以上）、「有一點新」（85% 以上）、「偏難」，還不會的字不是零個就加「新字 N 個」。不顯示百分比。「偏難」不上警告的顏色。
  - 只用來標示：不當門檻，也不拿來挑今天這一篇。一開始沒有任何紀錄也有結果，已會字集就是基礎字表加題庫。
  - **語言包可以說不標**（`LangPack.coverage: false`，法文）：法文的字表名詞、動詞都收，是「點得到註解的字」，不能當成「已經會的字」。這時候清單就不標；點字紀錄照記，之後要標再開。
  - `src/app/services/coverage.ts` 的 `loadCoverage` 把內容、點字紀錄、讀聽紀錄、每題的狀態合起來算；清單不等它，算好了標示才出現，紀錄變了會跟著重算。詞條不完整時沒有結果，清單就不標。點字紀錄由 `services/reading.ts` 的 `recordLookup` 寫，一筆一筆排著寫，連點幾個字不會互相蓋掉。

### 不公開的教材：登入與背景更新

`src/app/services/cloud.ts`，畫面是設定頁的 `screens/CloudSetting.tsx`。設計的理由在 18.3、18.4。

- **畫面不等雲端。** 內容服務讀的永遠是這台裝置上次抓到的那一份；問雲端是另外在背景做的。
- **什麼時候問：** 打開站、回到前景（`App.tsx` 的 `CloudRefresher`，靠瀏覽器的事件）、在設定頁按「現在更新」。沒登入就什麼都不送。帶著上次的版本記號問，沒變就不重抓。
  - `CloudRefresher` 是一個不畫東西的元件：回到前景時只有它重算。放在 `App` 裡的話整個畫面會重畫，設定頁打到一半的字就不見了。
  - 還在問的時候又回到前景：接同一個請求。那個請求失敗的話（鎖螢幕時斷了）再問一次，只多一次。
- **登入：** 先看貼上的像不像鑰匙（貼到中文之類的，瀏覽器根本不會送，看起來會像連不上），再拿它問教材本身，讀得到才存。鑰匙不對、教材庫讀不到、權限不夠、連不上，都當場說明，什麼都不存；原本已經登入的話維持原樣。
- **登出：** 刪掉鑰匙和這台裝置上的不公開教材，練習的進度不動。立刻生效：還在路上的更新回來也不算數。
- **先後順序：** 更新問完要寫之前，確認現在登入的還是當初拿去問的那一把（同一個教材庫、同一把鑰匙、中間沒有登出又登入），不是就不寫。沒登入的時候，裝置上就算留著一包也不拿來用，下次打開就清掉。
- **抓不到或驗不過都不動原本那一份。** 狀況分兩類：
  - 要使用者重新登入的（鑰匙失效、權限不夠、教材庫讀不到）：首頁多一行小字，設定頁就地可以重新登入；在那之前站不再自己去問，按「現在更新」才問。
  - 過一陣子自己會好的（連不上、雲端的內容壞了、格式比程式新）：只在設定頁說明，下次照常再問。
- 會跟著新的內容重畫的畫面：首頁、文章清單。正在做的那一輪、正在讀的那一篇、今天的畫面用的是開始時的內容。

## 12. PWA 與部署

- `base` 來自環境變數 `BASE_PATH`：GitHub Actions 設成 Pages 的子路徑，本機是 `/`。
- **更新：** `registerType: 'prompt'`，由 `src/app/pwa.ts` 接手。有新版就自動套用並重載；回合進行中先不重載，結算或離開回合才套用。回到前景時主動檢查更新。`cleanupOutdatedCaches` 清舊快取。設定頁顯示版本與建置時間，可以手動檢查更新。
- **precache：** 程式、樣式、字型、圖示、`index.html`、manifest。
- **content：** 由 `vite.config.ts` 裡的小外掛從 `content/` 送出（開發時）或複製進 `dist/content/`（建置時）。不放進 precache，執行期走 network-first，四秒沒回應就用上次存的。
- **不公開的教材不經過 Service Worker，也不留在瀏覽器的 HTTP 快取**（`cache: 'no-store'`）：只存在站自己的儲存。問雲端最多等 20 秒，逾時當成這次沒連上。
- **共用的儲存空間：** GitHub Pages 上同一個帳號的站都在同一個網域（`<帳號>.github.io`），瀏覽器讓它們共用 IndexedDB。所以帳號底下另外開的 Pages 站讀得到這個站存的鑰匙。2026-12-31 查過，現在只有這一個站；之後要在同一個帳號開別的站，先想到這一點。
- **部署：** `.github/workflows/deploy.yml`，push 到 `main` 時依序跑驗證、測試、建置，再發佈到 Pages。
- **個資檢查：** `scripts/check-private.ts` 讀 `import/private-strings.txt`（只在本機），檢查所有會進 git 的檔和 `dist/`。清單不存在就略過，所以 CI 上不會跑。

## 13. 測試

`vitest.config.ts` 分兩組：

| 組 | 環境 | 範圍 |
| --- | --- | --- |
| `node` | node | core、drill 邏輯、storage（fake-indexeddb）、speech（mock）、services、scripts |
| `dom` | jsdom | `*.test.tsx`：drill 的 view、檢視、回合畫面、檢視的畫面、設定頁、路由、更新時機 |

- 轉換腳本（內容、text 組稿、舊進度）的測試用照舊資料形狀編的小份假資料，不依賴 `import/`。
- `scripts/lib/scripts.test.ts` 會驗 repo 裡真正的 `content/`。
- `scripts/architecture.test.ts` 擋模組邊界與硬規則。
- 畫面測試共用 `src/test/harness.tsx`（記憶體儲存、假語音、固定時鐘與亂數）。
- **畫面測試的收尾**（`src/test/setup-dom.ts`、`src/test/dom-teardown.ts`）：一個測試結束時，Preact 不能留著還沒跑的 effect 或清理。
  - 為什麼：Preact 把 effect、還有卸載時 effect 的清理，排到「下一個畫面之後」才跑（等 rAF，另外放一個 35 毫秒的計時器）；測試用的函式庫卸載時又沒有包在 act 裡。一個測試檔跑完，環境會把 `document` 這些全域的東西收掉；最後一個測試排的清理如果落在那之後才跑，就是一個沒有人接的錯（`ReferenceError: document is not defined`），測試全過、`npm test` 卻失敗。會不會撞上要看誰先到，所以是偶發的。2027-01-02 一次只改文件的合併，部署就這樣失敗過（來源是 `Round.test.tsx`，回合畫面那個 keydown 的清理），重跑才過。
  - 做法：測試裡 Preact 不等畫面，排到下一輪事件迴圈就跑（`options.requestAnimationFrame`）；每個測試結束時在 act 裡卸載，再等一輪事件迴圈。站的程式沒有為了這個改。
  - `src/test/dom-teardown.test.tsx` 守著：卸載回來時清理已經跑完、下一個測試開始前上一個的清理已經跑完、不在 act 裡的更新不去叫 `requestAnimationFrame`、測試中途被拿掉的元件也清得到。改之前其中三條是失敗的。
  - 改的時候做過一個實驗（沒有留在 repo 裡）：每個測試檔跑完之後，把全域的 `document` 拿走 80 毫秒再放回去，當成環境被收掉。用原本的收尾，29 個畫面測試檔裡有 5 個冒出同一個錯，一共 6 個（`Cloud`、`views`、`Today`、`Round`、`Round.mixed`），所以不是回合畫面才有的問題；用新的收尾，一個都沒有。
  - 用假的計時器（`vi.useFakeTimers`）的測試要在結束前換回真的，不然收尾會等不到。現在沒有這種測試。
- 「不公開的東西進不了 repo」的規則用編出來的假資料試（`scripts/lib/scripts.test.ts`）：整包、單獨一篇對話、單獨一句、欄位換順序、像鑰匙的字串、把那個 repo 放進這個資料夾。
- **時區：** GitHub 上跑測試的電腦是 UTC。碰到時間的測試不能把換算好的 UTC 時間寫死，要從假時鐘算；改到這類測試時用 `TZ=UTC npm test` 再跑一次。
- 雲端用 `src/test/cloud-fixtures.ts` 的假服務：照 GitHub 實測過的樣子回應（401、403、404、304、ETag），可以隨時切成離線、鑰匙失效、卡住不回。`screens/Cloud.test.tsx` 用真的內容服務和雲端服務，把沒登入、離線、登入失效、卡住、內容壞掉五種情況的三步各走一遍。
- 假內容有三包：`src/test/fixtures.ts` 只有名詞（1A 的測試）；`src/test/de-fixtures.ts` 加 `de-pack.ts` 七個練習和檢視的內容都有（跨類型的回合、檢視），也有一小份基礎字表（可理解度、點字註解）；`src/test/fr-pack.ts` 是法文（語言包定義是真的那一份，內容是編的：16 個小句子、兩篇有大意的對話、一小份字表），`bothContent()` 是德文和法文都有的內容服務。
- 假語音有兩份清單：德文的，和照蘋果裝置的樣子排的法文（最前面是那一組機械聲）。
- 法文和這一批共用零件的測試：`core/path.test.ts`、`core/gloss.split.test.ts`、`core/reading.out.test.ts`、`packs/shared/listen.*.test.*`、`packs/fr/*.test.ts`、`app/services/french.test.ts`（題數、照主模式取題、站外那一步的紀錄、今天的路、首頁主要的語言）、`app/screens/French.test.tsx`（三步從畫面走一遍、首頁、設定的聲音；沒有語音和瀏覽器不能念時的畫面、進結算頁不出聲、重測的第一題不自己出聲）、`views/TextSay.test.tsx`（每一個念出一行的地方都用另外寫的念法；法文標點前面的不換行空白跟著字走）。
- 首頁重做、資源、聲音那一批（第 21 節）：`screens/Home.test.tsx`（一張週表、要按「改週表」才改得到、語言那一排不跟著週表變）、`views/Resources.test.tsx`、`content/schema/shared.test.ts`（資源的連結檢查）、`scripts/lib/content-resources.test.ts`（兩個語言真正的資源清單）、`speech/tts.test.ts` 和 `services/services.test.ts`（機械聲、高品質優先、存成機械聲的預設只換一次）。
- `scripts/lib/content-fr.test.ts` 看 repo 裡真正的 `content/fr` 整批的樣子：字數、每個字都點得到、口語的省略都有說明、句尾否定的 plus 有另外寫念法、小句子真的出現在那一篇裡、說明的長度放得進看答案的那一塊。
- 英文和這一批共用零件的測試（第 23 節）：`core/mark.test.ts`、`core/variants.test.ts`、`packs/shared/chunk.*.test.*`、`packs/en/schema.test.ts`、`views/TextCue.test.tsx`（你來說只給情境、預設的角色）、`views/TextKinds.test.tsx`（文章清單照類型分組、沒有逐字註解的語言）、`app/services/english.test.ts`（新題等那一篇聽讀過、場合輪著出、兩種題混著出）、`app/screens/English.test.tsx`（三步從畫面走一遍、每個人一個聲音、設定的聲音、首頁排到英文的那一天、英文首頁）。每個人一個聲音的規則另外在 `speech/tts.test.ts`（`castVoices`、`slot`）、`services/services.test.ts`（`speakOptions` 的號碼、`otherVoicesInUse`）、`views/roleplay.logic.test.ts`（`voiceSlots`）。
- 假內容多一包 `src/test/en-pack.ts`（語言包定義是真的那一份，內容是編的：三篇對話、六個說法、三個小句子），`threeContent()` 是德文、法文、英文都有的內容服務。
- `scripts/lib/content-en.test.ts` 看 repo 裡真正的 `content/en` 整批的樣子：一個單元一篇對話、字數、今天的路開新單元的順序（第二批排在第一批還沒開始的單元前面）、核心名單照那個順序、一個單元四五個說法、每個說法的場合數和至少一個先聽再接話的場合、說法真的出現在那一篇裡、已知會念錯的字有沒有另外寫念法。
- `scripts/lib/content-de.test.ts` 看 repo 裡真正的 `content/de` 的文章：原創短文的規格（80 到 120 個字、新字的備註寫到那個字、備註不寫「第幾行」）；開新的一篇的順序（拿真正的內容跑 `pickToday`：課堂的對話先，再來是補 A1 後半的八篇，走完才是原本的十二篇；已經開過的不受影響）；幾句實際的句子點字查到的是哪一筆。

## 14. 已定案的決定

2026-12-30 確認：

1. **部署：** repo 公開，GitHub Pages。`import/` 不進 git。
2. **個人內容：** 先改寫含個資的項目再放進 `content/`。
3. **色票字型：** 舊入口頁那組。
4. **週計畫：** 從第 1 段開始。目前在哪一段由勾選推導：第一個驗收還沒勾的段。
5. **動詞反射：** 一個動詞一題，每次抽一個人稱，答錯過的先出。
6. **弱／會：** 跟著最近一次作答走，結算頁可覆寫。當天答錯後再答對不改狀態。
7. **到期不滿 10 題：** 加進目前這一段範圍裡沒練過的。

2026-12-30 驗收 1A 之後、開始 1B 之前確認：

8. **句子練習：** 加一個，自己判對錯。看中文句意（之後有 `cue` 就用 `cue`）→ 說或打出德文 → 看答案 → 自己按對或錯。
9. **text 第一批：** 句組也收，17 篇，分兩級：課本 L1–L12 和我寫的兩篇是第一級，新一期講義是第二級。課本裡 14 句一問一答拆成兩個說話者的對話。（課本與講義的 15 篇後來從公開的內容拿掉，見第 15 點。）
10. **錯誤模式：** 在 `errors.json` 的模式上加比對規則（`match`），把練習錯題歸到模式。同一張表列出對話批改與練習各錯幾次；歸不到的依練習另外列。
11. **週計畫驗收文字裡的「2 秒內答」：** 原樣顯示，使用者自己判斷後打勾，站不計時。

2026-12-30 1B 實作完成後，使用者過目定稿：

12. **text 第一批的組稿：** 17 篇的分篇、標題、行的順序、說話者、關鍵字，照 `content/de/texts.json` 當時的樣子。說話者用 A、B、C 標，不用人名；除了那 14 句一問一答，其他行是誰講的是組稿時判斷的。「我的房間」照指定的範圍，留著 s012。（現在公開的只剩我寫的兩篇，見第 15 點。）
13. **錯誤模式第一批的比對規則：** 八條（e01、e03–e09），只寫「練習裡答錯，多半就是這個模式」的；其他 11 個模式不寫。語序的規則用 `ids` 指定題目，加新的語序題時要看要不要加進去。
14. **`plan.json` 的 `notes`：** 改寫成和「驗收勾完才進下一段」一致的說明，拿掉「不要連兩天完全沒碰」和「之前沒勾的會一直標出來」這兩句。

2026-12-30 學習設計複核時確認：

15. **課本與講義的句子不公開：** 課本的關鍵句和老師自編講義的句子，不放進公開的 `content/`。
    - 當天從 `content/de` 拿掉：110 句（`tb001`–`tb110`：課本 91 句、講義 19 句）、只由它們組成的 15 篇文章（`tx001`–`tx015`），以及名詞、動詞裡指到它們的 `sentenceIds`。
    - 語序題（`o038`–`o041`）、文法卡（`g48`–`g54`）、動詞備註（`v088`–`v090`、`v101`）裡沿用講義句的例句，換成自己編的，教同一個文法點。
    - 哪本書都有的日常短句（例如 `Ich habe keine Zeit.`），即使和課本句相同也留著。
    - 之後放進要登入的雲端，還沒做。拿掉的內容留在本機的 `out/de-private-pack.json`（`out/` 不進 git）。git 歷史沒有改寫。
    - 會擋住它們回來的地方：`validate:content`（第 3 節）、轉換的排除規則 `scripts/seeds/de-exclude.json`、只剩兩篇的組稿表。
    - 程式不動：schema 的 `source: "textbook"`、句子庫的「課本」篩選、句子練習的 `source`／`lesson` 範圍都留著，等內容從雲端回來時用。`tb001`–`tb110` 和 `tx001`–`tx015` 這些 id 不給別的內容用。
    - 使用者裝置上這些題的狀態與作答紀錄不動。內容裡沒有的題不算到期、不會被抽到，錯誤模式照樣統計得到（`src/app/services/round-mixed.test.ts`）；網址指到拿掉的文章會顯示「沒有這一篇文章」。
16. **時間照週表走。** 使用者選了照週表，而且希望照著做就好、不用自己決定。德文是週二、週三，一天一個語言。
    - 跟著拿掉：「德文超過 2 天沒碰就卡片變紅、當天先建議它」（`maxGapDays`）。它和週表互相蓋掉：照表走，週五到週一德文都會是紅的。這條規則只寫在文件裡，沒有寫成程式。
    - 「幾天沒碰」照樣顯示，只是不改變今天是哪個語言。
17. **彈性日預設「德文複習 10 題」。** 使用者選的是「要，預設德文」。取代 BRIEF 原本的彈性日顯示「自由」。
18. **登入與雲端要做，排在首頁做好之後。** 使用者選的是「要，排在首頁之後」。取代「第一版不做登入與後端」。
    - 理由是使用者的三個條件：課本和老師的教材不公開；東西都在網站或雲端；不被某一台裝置或某個檔案綁住。
    - 分兩步：先做登入後讀得到不公開的教材，再做進度同步。
    - 用哪一家服務還沒評估，也還沒開始做。1C 不含這一項。
19. **德文的進度跟著課堂。** 課堂已經改用老師每週發的對話文件，不照課本的下一課。這些文件不公開，要等第 18 點的第一步做好才進得了站。
20. **1C 的範圍照複核報告的第一批。** 使用者選的是「照報告的第一批」，選項的說明是「六項都做；先把改動寫進文件過目，再寫程式」。
    - 六項：首頁一顆「開始」走三步、另外三個語言列在首頁、複習間隔往後延、核心集 60 題、可理解度分三級、原創短文 10 篇。
    - 1C 開始前待定的兩件事一起定了：可理解度的已會字集照報告的建議 3，還沒有語言包的三個語言照建議 2。
    - 設計在第 17 節。
21. **1C 設計裡報告沒寫到的選擇，使用者逐題點選。** 十一題加上短文的主題：

    | 題目 | 使用者選的 |
    | --- | --- |
    | 分幾次部署 | 分兩次：先首頁與三步，再字表、短文、可理解度 |
    | 基礎字表做到哪裡 | 先做精簡版（德文、中文、詞類），例句之後再加 |
    | 核心集少了課堂的 15 句 | 核心先小一點：先放 45 題左右，位置留給之後的課堂句 |
    | 週表一開始填什麼 | 先空著，自己在首頁點。公開的程式裡不放使用者的週表 |
    | 核心到期之後的位置先給誰 | 核心的新題先，再來才是核心以外到期的題 |
    | 新題再問一次怎麼記 | 答對：不算弱，明天再出；答錯：記成弱 |
    | 第一步做完、有錯題時最大的按鈕 | 「接著聽今天這一篇」；「只重測錯題」放旁邊 |
    | 彈性日走到哪 | 只有複習 |
    | 同一篇三次怎麼排 | 接著這一篇上次做到哪，不寫死星期幾 |
    | 自己打開的文章怎麼算讀過 | 按「讀完了」才算 |
    | 「今天碰過」要不要選類型 | 不用選 |
    | 10 篇短文的主題 | 上班的一天、週末、點餐、買東西、約時間與搭車，各兩篇（一篇對話、一篇短文） |

22. **1C 第二次部署實作時定的細節**（和上面的決定不衝突；2026-12-31 隨 1C 驗收一併接受，使用者沒有個別評論）：
    - 基礎字表不收名詞和動詞：題庫沒有的名詞、動詞算那一篇的新字（理由在 17.2）。
    - 新字的意思寫在那一行的 `note`，不另外做每篇的生字表。
    - 點字註解改成看位置（大小寫、可分動詞的兩半），因為字表進來之後查錯的地方看得到了（17.2 的表）。
    - 清單不顯示可理解度的百分比；「偏難」不用警告的顏色。
    - 重跑 `migrate:de` 會保留 `pack.json` 的 `core` 和 `coverage`；重跑 `texts:de` 會保留不在組稿表上的篇。之前這兩支加 `--force` 會把它們無聲無息地蓋掉。
    - 順著這一條查到 1B 也有三樣東西只存在 `content/`、重轉會不見：錯誤模式的 8 條比對規則、句子來源的顯示名、週計畫的說明。都補進了轉換的規則，現在重轉的結果和 `content/de` 一模一樣（第 3 節「轉換」）。
    - 程式由另一個 agent 複核過，找到的四個問題都改了：這一條的轉換、可分動詞的兩半只在同一句裡配、所有格的 sein 收得進字表、字表載不到時註解不會整個消失。

2026-12-31 1C 驗收之後確認：

23. **不等兩週，現在就做登入與雲端的第一步。** BRIEF 原本寫 1C 做完先用兩週，再決定下一批。
    - 經過：使用者問是不是都做完了、要不要接著做別的（包含其他語言）。複核的那一邊建議照 BRIEF 先用兩週，另外三個語言先不搬。問到下一批什麼時候開始，使用者選的是「現在就開始」；問做哪一項，三個選項（登入與雲端第一步、西文搬進新站、日文行程用的先搬）裡選的是「登入與雲端第一步」。
    - 這一步只做「登入後讀得到不公開的教材」。進度同步仍然是第二步。
    - 英文、日文、西文照舊留在舊頁面，從首頁開。
    - 評估與設計在第 18 節。
24. **不公開的教材放在 GitHub 上一個不公開的 repo，每台裝置用一把只能讀的鑰匙登入。** 三種做法（GitHub 不公開的 repo、Firebase、Supabase）裡，使用者選的是「GitHub 不公開的 repo」。比較在 18.2。
    - 取代第 18 點的「用哪一家服務還沒評估」。
    - 選項的說明裡寫明了它的缺點：登入不是一般的帳號密碼，鑰匙只顯示一次。
    - 第二步（進度同步）用哪一家還沒定。18.2 寫的是用同一個 repo 做得到、但做法比較少見，到時候先試。
25. **舊的 15 篇課本文章只放文章清單，不排進每天的路。** 使用者選的是「只放文章清單」：這週課堂的對話最先，再來是現在排著的原創短文。另外兩個選項是「排在原創短文後面」和「照原本的順序」。
26. **每週的新對話交給 Claude 整理並放上雲端。** 使用者選的是「交給 Claude」，沒有選「另外加做站內貼上」。分工在 18.5；放上雲端之前每次問使用者一次。
27. **老師的樣本現在給。** 使用者選的是「現在給」。每週對話的格式（多長、要不要拆成兩篇、老師的講解放哪裡）等看到樣本再定；在那之前，不公開的文章照 18.3 的檢查。同一天看過樣本之後定了，見第 29 點。

28. **登入與雲端第一步實作時定的細節**（和上面的決定不衝突；2026-12-31 第一步驗收時，使用者沒有個別評論）：
    - 登入要讀得到教材本身才算成功。只看得到 repo、讀不到檔（開鑰匙時忘了給權限）會當場擋下來，不會變成「已登入、但什麼都沒有」。
    - 登出立刻生效，不等還在路上的更新；那個更新回來也不算數。
    - 今天的畫面按過任何東西之後就固定內容：讀到一半在背景抓到新的一包，不換篇；還沒開始就換成新的。
    - `week` 是一張排隊的名單：新的加在最前面，舊的留著。哪一週沒練，那一篇之後還是會輪到，排在原創短文前面。文章清單上只有第一個（這週的）標「這週」。
    - 公開的 `content/` 不能用留給不公開內容的編號，`validate:content` 會擋；會進 git 的 JSON 裡有不公開的那一包，測試會失敗。
    - 不公開的核心名單只用公開名單剩下的位置，公開的一題都不會少。
    - 匯出檔裡沒有鑰匙、沒有整份不公開的教材；練過的句子留在作答紀錄裡（正解本來就會記），設定頁這樣寫明。
    - 程式由另一個沒看過這份改動的 agent 複核過：沒有找到會弄丟進度或洩漏鑰匙的問題。它找到九個問題，改了八個，經過和沒改的那一個寫在 18.7。
29. **每週課堂對話的格式。** 使用者給了這一週的 8 份講義（大約 28 段對話，多半是 A2 到 B1、B2），看過之後逐題點選：

    | 題目 | 使用者選的 | 其他選項 |
    | --- | --- | --- |
    | 哪一段當這週的對話 | 超市買東西（建議的） | 辦公室閒聊；假期見聞；約同事去聖誕市集 |
    | 這週其他的對話要不要進文章清單 | 這週的全部放 | 先只放這一篇（建議的）；再多放兩篇 |
    | 太長的對話 | 拆成上下篇（建議的） | 只取最有用的一段；整篇放 |
    | 老師的單字和文法講解 | 每一行的備註（建議的） | 另外做成文法卡；不放 |

    - 「這週的全部放」問的是這一週。之後每週先照這樣做，使用者要改再改。
    - 今天的路不變：一週只有 `week` 的那一篇會自己開，其他的在文章清單裡，想練再點。
    - 不衝突的細節由我定：說話者寫 `A`、`B`、`C`（畫面只放得下一個字母，寫名字會疊到句子上），誰是誰寫在第一行的備註；每個新字都要在那一行的備註講到；講義打錯的字照對的寫。寫法在 CONTENT.md「一段對話怎麼寫」。
30. **課堂的對話排在文章清單最上面一組。** 第一週放上 31 篇之後，30 篇落在「第二級」的最後面，要往下滑大約三個畫面，而且每週還會再長。提議是加一組「課堂的對話」、新的一週在前、舊的收起來；使用者選的是「排到最上面」。對回 LEARNING.md：站擅長的是「把課堂和對話的東西收在一起」。
    - 哪些算課堂的對話：編號是 `ptx…` 的，也就是每週放上去的。2026-12-30 拿掉的舊課本（`tx001`–`tx015`）不算，照舊分在兩級裡。
    - 同一天放上去的（`addedOn`）是一組。最新的一組打開，其他的收成一行，點了才展開。同一週分兩次放的話，日期寫同一天就會在同一組。
    - 標「這週」的那一篇排在它那一組的第一個。
    - 沒登入就沒有這一組，清單和原本一樣。
    - 今天的路、可理解度、讀聽紀錄都不變：只改清單怎麼排。

2027-01-01 確認：

31. **日文的「雪場行前八天」整頁放進站裡。** 這一頁是出發去日本滑雪前練的，原本放在 claude.ai，只有使用者看得到，要另外開。使用者說：「你這樣我還要另外開行前頁欸 你可以連結放這個站裡嗎」「我就統一可以從這個站按」。問怎麼放的那一題寫明了：放進站裡的內容會跟站一起公開；這一頁沒有名字和公司，比較個人的只有兩句。

    | 使用者選的 | 其他選項 |
    | --- | --- |
    | 整頁放進站裡（建議的）。選項的說明是「首頁那顆按鈕直接開，留在同一個 app 裡；沒有網路也能用；不用另外登入。內容會公開。要改一點程式，做好後請妳同意上線」 | 放進站裡，那兩句先改掉；站裡只放連結；維持現在這樣 |

    - 所以內容原樣放，那兩句沒有改。
    - 接進站的時候才發現，題目漏了一句也算比較個人的台詞。放進站之前，那一句換成了一般的說法，並且告訴了使用者；公開的 repo 裡沒有出現過原本那一句。
    - 為了趕上行程，這一頁先以獨立頁的樣子放進站。它不照硬規則 3、4 做（進度存在它自己的 `localStorage`，聲音它自己叫裝置的語音），是刻意的例外；設計和例外的範圍寫在第 19 節。
    - **行前八天之後不拿掉。** 聽到「之後換成正式的日文練習」，使用者當天說：「這個我覺得不用這樣替換掉欸 不然以後正式的裡面就沒有行前的資料了？或是怎樣處理？」回覆的做法是下面三點，使用者之後沒有另外表示意見：
      - 行前八天留在站裡，當日文底下的一個入口；下一趟出發前可以再走一遍。
      - 之後做日文語言包時，這一頁的內容（句子、對話、標示、數字）整批搬進去當「旅行」那一組，不是丟掉。
      - 獨立的那一頁要不要收掉，等日文語言包裡已經有同樣的東西（八天的排法、現場用），而且使用者看過同意之後才決定。在那之前兩個並存。
    - 設計裡沒有做成選項、由我定的細節（和上面不衝突；使用者有意見再改）：站內的這一頁優先於貼過的日文舊頁面網址，設定頁日文那一格先收起來、網址留著；今天還沒碰過時「記成今天碰過」直接出現；連結寫到 `index.html` 這個檔。理由在 19.3。

2027-01-01 做了一次「其他語言怎麼設計」之後確認。使用者逐題點選或自己打；完整的問答、查到的研究、每個語言的建議在本機的 `out/languages-design.md`（不進 git）。和上面第 31 點是同一天定的，但是另外一批做的。

32. **法文是新的語言，排在西文前面。** 問到西文時，使用者的回答是「旅行 也可以先放下 我更想要法文能看懂影視或表演」。
    - 程度是「只會簡單的」。想看懂的是電影和影集、舞台表演、歌；現在在串流平台、電影院和影展、YouTube 和音樂平台看。
    - 所以法文練的是聽和讀：不考拼字、不要求造句、不打字。這一句是我從回答整理出來的，不是使用者的原話。
    - 取代 BRIEF 原本的分期（Phase 2 西文 → Phase 3 英文、日文）。
33. **西文先停。** 使用者說西文是旅行用的，可以先放下。舊資料原樣留在本機，不搬進站。首頁和週表上的西文怎麼處理，見第 36 點。
34. **英文不再只練對話教過的。** 問到「只練對話教過的」這條規則，使用者選的是「改成站自己帶新的」。
    - 取代 BRIEF 預留的 `taught` 閘門（第 15 節）。語言包的 `gate` 留著，英文不靠它。
    - 英文要練的是開會接得上話，加上聽得懂開會常出現的字。還沒進站。
35. **先後：法文先進站，而且現在就開始。** 兩題都是點選的；另一個選項是晚一點再開始。選的那一項的說明是：先寫設計，使用者回答一輪選擇題，之後再驗收。
    - 「現在就開始」沒有照建議：建議的是晚一點。
    - 法文之後是英文和日文，誰先還沒定（設計稿建議英文先）。日文眼前要用的行前頁是另外一批（上面說的第 31 點），不在這一批。
    - **週末比較長的那一次給誰。** 使用者沒有點選項，回的是兩個日期：德文課上到哪一天、法文那一場演出在哪一天（日期在本機的設計稿）。照日期排成「德文課還在上的時候給德文，課停了之後給法文，到那一場演出」，使用者確認了這一個；那一場演出之後換日文寫在那個選項的說明裡，到時候還可以改。問到德文課之後有沒有接著上，回答是「會休息一陣子」。
      - 站上沒有「長的一次」這種東西：週表上多排一天就是了。所以這個決定不用改程式，使用者自己在首頁點。
    - 範圍照設計稿的建議 26（法文的三步）和建議 30（共用零件）。設計在第 20 節。
36. **法文進站的設計，使用者逐題點選**（2027-01-01，寫程式之前問的一輪）：

    | 題目 | 使用者選的 | 其他選項 |
    | --- | --- | --- |
    | 西文先停之後，首頁和週表上的西文 | 自己打的：「留著 但你版面幫我設計一下 就顯示我現在主要的語言 其他要按下面其他語言或是什麼按鈕才會出來 這樣就不會太亂 反正你找個好方式」 | 收起來（建議的）；只從週表拿掉；留著 |
    | 「去看」的連結放什麼 | 我挑 YouTube 短片（建議的） | 連到 TV5MONDE 學法文的 App；不放連結 |
    | 怎麼上線 | 一次做完（建議的） | 分兩次，先聽聲音；先不做「去看」 |
    | 法文的三步照第 20 節這樣做 | 照這樣寫（建議的） | 先看文件再說 |

    - 第一題沒有照建議：西文留著，但首頁要重新排。照這個回答做的版面在 20.7：首頁只列週表上排到的語言，其他的收在「其他語言」裡，點了才展開。「主要的語言」用週表來認是我定的，使用者說的是「你找個好方式」。
    - 問第四題時一併說明了「對話裡每個人一個聲音這次不做，留到英文那一批」，使用者沒有另外評論。
37. **法文進站實作時定的細節**（和上面的決定不衝突；等驗收時一併看）：
    - 「主要的語言」用週表認，不另外存一個設定（第 36 點）。
    - 小句子照名單的順序進來，一次最多 2 個，不等那個單元的對話聽過。
    - 法文的字表名詞、動詞都收；文章清單先不標可理解度。
    - 一輪的上限和新題數寫在 `pack.json`（`review`），不寫死在程式。
    - 站外的連結只能連 `pack.json` 的 `out.hosts` 列的主機，現在只有 `www.youtube.com`。
    - 六個單元配的是 Easy French 的「Super Easy French」系列（20.8）。我查的是標題和上傳的頻道，沒有看影片的內容。
    - 同一段影片跟著那一篇去看三次，提示各不相同。
    - 聽懂題的版面固定成三塊，連點兩下不會把下一題翻開。這是在瀏覽器裡走的時候發現的。上面那一塊後來改成寫死的高度，答案太長就在裡面捲（程式複核指出只設最小高度的話，說明寫長了按鈕會移位）。
    - 合成語音念不對的字，那一行另外寫念法（`say`），不改句子：句尾否定的 plus 三個法文語音都念成「更多」，連完整的 il n'y en a plus 也一樣，所以改寫句子躲不掉；寫成 plu 在任何語音都只有一種念法（20.6）。
    - 字表替 `t'es`、`t'as`、`t'inquiète`、`s'il` 各收一筆整個字的詞條，註解才不會多列一筆不相干的。
    - 「在家吃什麼」那個單元換了一對人名：Hugo 和 Léa 在別的單元是路上巧遇、打電話約見面的朋友，不住在一起。
    - 站只替有不公開教材的語言（德文）去問雲端，法文不問。
    - **兩處會碰到德文的地方**，都是同一個方向的修正：
      - 還沒存預設的聲音就要念時，原本用清單的第一個，改成照語言包的名字線索挑（挑到的就是之後會存下來的那一個）。使用者的手機上德文的聲音早就存了，所以不會有差別。
      - 設定頁同時替每個語言猜預設的聲音，後寫的會蓋掉先寫的。以前只有一個語言所以沒發生過；改成排著做。

2027-01-01 法文上線、使用者在手機上看過之後確認（一輪三題，點選的）：

38. **首頁改成「一張週表，一排語言小格」。** 使用者看過之後說：「首頁太醜 爾且語言列表會一直變長變短」。第 36、37 點的做法（語言那幾列照週表決定列哪幾個）每點一次週表，列表的長度就變，下面的週表也跟著移。

    | 使用者選的 | 其他選項 |
    | --- | --- |
    | B：「這週」和「週表」合成一張，語言縮成一排五個小格 | A：合成一張，語言固定五列（建議的）；只把列表改成固定五列、其他不動 |

    - 沒有照建議。選項裡寫明了 B 的代價：「今天碰過」只能在今天那張卡上記，不是今天的語言當天記不了。
    - 第一次做出來的比選項寫的還少：有語言包的語言（德文、法文）排到的那一天，今天那張卡上沒有地方記；英文、西文要先按過「開舊頁面」才有。是獨立複核時發現的（21.7）。現在今天那張卡上每個語言都記得到；不是今天的語言當天記不了，這一點和選項寫的一樣。
    - 所以第 36 點「首頁只列現在主要的語言，其他的收起來」不做了：五個語言永遠都在，順序不變，只是很小。設計在第 21 節。
39. **站外的資源集中放在每個語言的首頁。** 使用者說：「其他語言也可以找網路的好資源呀 法文資源好像出現在每一頁欸也怪怪？」法文每一篇文章的最下面都有一塊「這一篇配的站外影片」。

    | 使用者選的 | 其他選項 |
    | --- | --- |
    | 集中放一處（建議的）：文章頁不再放那一塊；影片只在每天第三步出現；每個語言的首頁加一區「網路上的資源」，德文也先加一份 | 留著，縮成一行；維持現在 |

40. **每個語言的聲音都要是自然的人聲。** 使用者說：「人聲很好欸 其他語言也要人聲呀」。問哪一個現在聽起來不是人聲，三個都勾了：站裡的德文、日文的行前八天、英文或西文的舊頁面。
    - 德文為什麼不是人聲，這裡查不到原因：程式從第一版就照名字挑 Anna。可能是那支手機上存下來的不是 Anna，也可能是那支手機沒有自然的德文聲音。所以做三件事（21.3）：挑的時候高品質的優先；存成機械聲的預設自動換掉一次；設定頁把機械聲標出來，並說明沒有人聲時要到手機的設定下載。
    - 行前八天那一頁自己挑聲音，不歸站的設定管（第 19 節），這一批不動它。
    - 英文和西文的舊頁面不在站裡，要等那個語言進站。
41. **看表演之前的法文準備單元，做成站上的內容。** 這三題是「教材與學習內容規劃」那個對話裡用表單問的，使用者在那一邊回答，轉給做這一批的 session（我沒有直接看到表單，照轉來的內容記）：

    | 題目 | 使用者選的 | 其他選項 |
    | --- | --- | --- |
    | 原創的外語內容沒有真人校對，怎麼把關 | 兩輪 AI 校對、語音比對，再加查字典（建議的） | 再加母語老師抽看；維持現在；沒有真人看過不上線 |
    | 內容會出現作品和編舞家的名字（沒有日期和場地），放哪裡 | 公開放站上（建議的） | 放不公開的那一包；做成只有使用者看得到的獨立頁 |
    | 五個準備單元要不要排在首頁那一批合併之後，做成站上的內容 | 排進去 | — |

    - 由我定、沒有做成選項的三件事（22.2）：開新單元的順序可以和檔案的順序不一樣，準備單元排到第一批還沒開的三個單元前面；小句子進來的順序跟著單元；文章的站外那一步可以關掉站自己的那一行提示。使用者有意見再改。

2027-01-01 法文上線、使用者在手機上看過之後，關於英文：

42. **英文分成幾種類型。** 使用者要英文照用途分成幾種類型來做，不是一整包。
    - 連同第 34 點說的開會，整理成教課、開會，和另一種（增能；後來決定先不放進站，第 44 點）。分成這幾種、各叫什麼名字是我整理的。
    - 同一次使用者說每個語言的聲音都要是人聲（第 40 點）。英文舊頁面的聲音要等英文進站才處理，就是這一批。
    - 設計在第 23 節。使用者的原話只留在本機（`out/english-user-answers-2027-01-01.md`，不進 git）：裡面講的是使用者自己的事，公開的文件只留決定。
43. **英文進站的設計，使用者逐題點選**（2027-01-01，寫程式之前問的一輪，分兩次各四題）。

    先問的四題是寫內容要知道的事（教課那一類是哪一種情境、哪些地方要練、另一種類型包含什麼、哪一種每週用得到）。題目和回答只留在本機（同一個檔）。它們帶來的決定是：教課那一類寫的是一對一的課上老師要說的話，四種場合都收：對方講完之後接話、交代要做什麼、糾正和解釋、臨場的狀況。

    接著問的四題是要決定的事：

    | 題目 | 使用者選的 | 其他選項 |
    | --- | --- | --- |
    | 第一批大約 6 個單元怎麼分 | 先專心教課 | 教課和開會輪流（建議的）；先專心開會；三種都放 |
    | 英文每天的三步照 23.4 這樣做 | 照這樣做（建議的） | 說大意改用中文；第三步改成去聽一段；先看文件再說 |
    | 比較私人的內容放哪裡 | 一般的公開，具體的不公開（建議的）。選項的說明是：練習題寫成一般的說法，不登入就能用；比較私人的題目，之後放在登入才看得到的那一包；第一批先全部寫一般的 | 全部寫成一般的，都公開；英文全部不公開 |
    | 英文主要的聲音 | 英式（建議的） | 美式 |

    - 第一批怎麼分沒有照建議：6 個單元都是教課，開會排在後面的批次。
    - 教課那一類的情境之後可以照使用者自己的情況調整。要用到什麼資料、怎麼拿，記在本機，不進 repo；公開的練習題只用一般的說法。
    - 問第二題（每天的三步）時，題目裡寫明了：同一個說法每次換一個情境；說大意用英文說；新的說法先在對話裡出現、之後才進複習，所以第一天沒有複習題。
    - 「新的單元從哪一種來」原本要另外問（一次專心一種、輪流、在週表上分開排）。改成不做成設定：新的單元照內容的 `order` 開，哪一種先由內容排。使用者選了先專心教課，第一批就全部是教課；下一批寫開會時，再問怎麼和教課排在一起。
44. **英文的範圍，使用者同一天的補充。** 是在另一個 session 說的，由那個 session 轉過來；時間在第 43 點那一輪問完之後，所以兩邊說法不一樣的地方照後面這一次。原話只留在本機（同一個檔）。它帶來的決定：
    - **教課那一類的重心是老師自己開口**：接話，和把同一個意思講得自然、客氣、不生硬。不是教學法的內容。第 43 點的四種場合都還在，接話和「同一個意思講得更到位」排最前面。
    - **增能先不放進站。** 不另外做成一種類型；其中「把說法講得更到位」本來就是教課和開會兩類在練的。使用者之後要再說。
    - **開會的句子要做**，排在教課之後的下一批。
    - **可以有一些實際的句子和影片。** 句子：每個說法配的是整句、實際會用到的話（23.5）。影片：站外的東西只放連結、只連官方的來源；放在英文首頁的「網路上的資源」，單元有對題的官方影片就配在那個單元上（23.7 最後）。
    - 沒有再問一次：這一次沒有推翻第 43 點的任何選擇（先專心教課、三步、私人的內容、聲音）。

45. **公開的文件只留決定本身。** 英文那一批推上去之前，另一個 session 複核時指出：文件裡把問使用者的題目和回答也記進去了，其中有使用者自己的事。這些不在不能出現的字串清單上，所以自動檢查不會擋。於是先不推，問使用者（2027-01-02，選項）：

    | 題目 | 使用者的回答 | 其他選項 |
    | --- | --- | --- |
    | 英文這一批的設計紀錄要公開到什麼程度 | 自己打的：「只留決定但標程度 可以把紀錄放到不公開repo」 | 只留決定（建議的）；只留決定，但標程度；照原樣公開 |

    - **做法：** 公開的文件、內容、程式註解、commit 訊息、PR 說明，只寫站怎麼做和決定本身。使用者自己的狀況、對自己的評語、回答的原話不寫，也不在公開的文字裡重述被拿掉的是什麼。內容檔裡的程度標示（`pack.json` 的 `level`）留著。
    - 完整的紀錄留在本機的 `out/`（不進 git）。使用者同意它另外放進不公開的備份 repo。
    - **只改最後的檔不夠。** PR 是用 merge commit 合併的，分支上每一筆 commit 都會原樣公開。所以原本那個分支沒有推；另外從 `main` 開一個分支，把最後的內容放成乾淨的 commit，才推上去（PR #17）。原本的分支只留在本機，不能推。
    - **之後每一批都照這樣：** 問使用者的題目如果講的是使用者自己的事，題目和回答記在本機，公開的文件只留它們帶來的決定。拿不準的先問。使用者同意把這一條寫進 `CLAUDE.md`「這個 repo 是公開的」（同一天用選項問的），之後每個 session 一開始就會讀到。

2027-01-02 把德文補 A1 後半的八篇放進站的時候確認：

46. **德文課停的時候，用八篇新的原創短文補 A1 後半；這八篇排在其他公開短文的前面先開。** 兩題，不同的時候問的：

    | 題目 | 使用者選的 | 其他選項 |
    | --- | --- | --- |
    | 德文課停的時候，週表上給德文的那兩天怎麼用（2027-01-01，「教材與學習內容規劃」那個對話裡用表單問的；我沒有直接看到表單，照轉來的內容記） | 兩天都留德文，另外補 A1 後半還沒學到的 | 兩天都留德文，練還沒練過的課堂對話（建議的）；讓一天給法文；到時候再說 |
    | 這八篇怎麼在停課的時候先開（2027-01-02，點選的） | 排到舊短文前面（建議的）：現在就排好，之後不用再做任何事 | 停課那一週才由 Claude 列進不公開那一包的名單；照編號排在最後 |

    - 第一題沒有照建議。它同時回答了下面「還沒定」原本的一條（那兩天要不要讓一天給別的語言）。
    - 第二題的選項寫明了代價：還在上課的週，哪一天課堂的對話做完了、或那一週沒有放新的，開的會是這八篇，所以停課前可能先用掉幾篇。
    - 同一天另外定了一件內容寫法的事（推上去之前用選項問的）：`tx035`「新的工作」是用「我」寫的，第一句交代是故事裡的誰在講（Ich bin Tom.）。使用者選的是這個（建議的）；其他選項是照原樣放、這一篇先不放。之後用「我」寫、講工作這類事的短文都照這樣（CONTENT.md「原創短文」）。
    - 校對照第 41 點選的做法（兩輪 AI 校對、語音比對、查字典）。內容、順序怎麼排、驗收在第 24 節。

同一天，英文教課的第二批：

47. **英文教課的第二批：第一批留著，另外寫六個新單元排在前面；說法一半短而正確、一半比較道地。** 第一批上線之後，照 23.9 最後一段調整教課那一類。用到的資料、問的題目和回答只在本機（第 45 點），這裡只留決定（2027-01-02，選項，兩題）：

    | 決定的事 | 使用者選的 | 其他選項 |
    | --- | --- | --- |
    | 教課那一類怎麼調整 | 現在的六個單元留著，另外寫六個新的，排在前面先練 | 六個單元重寫（建議的）；只換話題 |
    | 要練的說法偏哪一種 | 一半一半：一半是短而正確的課堂用語，一半是比較道地的說法 | 短而正確的為主（建議的）；維持第一批那樣 |

    - 兩題都沒有照建議。
    - 怎麼排進去、六個單元是什麼、寫法和第一批哪裡不一樣，在 23.12。只改 `content/en` 的 JSON 和內容的測試；程式、內容格式、使用者的資料都不動。
48. **每個語言的三步隨時可以做；首頁和語言首頁照「今天可以做什麼、做到哪裡」重排。** 使用者用過之後提的：現成的計畫只有當天排到的語言開得到，想提早做沒有東西；進到語言首頁是一堆零散的小複習；要看得到計畫的內容和做到哪裡；要能先知道今天複習的是什麼，看過再考。要求是先把功能規劃、設計出來再做。
    - 先出了六張畫面的設計稿；使用者看過之後要再多研究流程和還缺的功能，所以另外做了一輪：把線上的站走兩週、看別的 app 怎麼做、查學習研究（25.1）。整理成三批的功能清單，使用者要從第一批開始做。

    | 批 | 內容 | 狀態 |
    | --- | --- | --- |
    | 第一批「找得到路」 | 語言首頁最上面是這個語言今天可以做的三步，不管週表排到誰；首頁每個語言一列，寫下一步；三步寫出今天實際要做什麼；計畫頁；零散的入口收成「自己挑著練」，原本的週計畫收進計畫頁；從哪裡進去就回哪裡 | 這一次做，第 25 節 |
    | 第二批「做得順」、第三批「更好用」 | 25.9 | 還沒做，做之前再問 |

    - **這一批改掉先前定的兩件事**，都在使用者看過的設計稿和清單上：
      - 第 38 點的語言小格改成一個語言一列：要寫「下一步」，小格放不下。那一點的另外幾條沒有變：五個永遠都在、順序不變、不看週表、「今天碰過」只在今天那張卡上記。
      - 三步從一排三格改成一步一列：要寫是哪一篇、這一次做什麼。
    - LEARNING.md 跟著改了三處（那一份的第七節）：每個語言的三步隨時可以開始、週表只決定首頁先給哪個語言、做到哪裡放在計畫頁。「哪 10 題、哪一篇由站決定」沒有動。
    - 我定的、沒有另外問的：
      - 首頁的順序改成今天、語言、這週（設計稿上就是這樣）。
      - 首頁的語言那幾列不寫累計的到期數，寫的是這一輪會出幾題（首頁不放累計的到期數是原本就定的）。實際到期幾題寫在語言首頁和計畫頁。
      - 「穩了」的門檻：隔了一週再考還答對，或已經畢業（25.5）。
      - 計畫頁最下面那一塊叫「原本的週計畫」，平常收著。它還在決定德文核心集以外的新題從哪裡來。
      - 名字很長的單元在三步上只寫冒號前面那一段（25.2）。
    - 不做：連續天數、每日目標、預估哪一天學完、把做過的題數做成大的統計頁、鎖住後面的單元。

沿用的預設：

- 不做：名詞翻卡、格填空的選擇模式、20 題或整個範圍一輪、作答計時。格題的 `options` 保留，只在開提示時顯示。
- 未校對（沒有 `checkedOn`）的項目照樣出題。
- 進度匯入檔不進 repo。

1B 實作時定的細節（和上面的決定不衝突；2026-12-30 隨 1B 驗收一併接受，使用者沒有個別評論）：

- 動詞反射的 `er` 人稱，主詞打 `er`、`sie`、`es` 都接受。
- 格填空的「提示」顯示選項，不顯示名詞的性別；看過提示不影響判定。
- 句子練習預設把游標放在輸入框（和其他打字題一致），不打字直接按「看答案」也可以。
- 週計畫：之後的段只能看，不能先勾。
- 文章還不記「讀過／聽過」；這個和可理解度一起在 1C 做。
- 德文首頁上，每個練習只列「全部」，其他範圍收在「依範圍」裡（七個練習全部攤開太長）。
- 比對前的正規化多整理一次空白：`steige ... ein`、`Hallo , du` 不會因為多一格而判錯。

還沒定：

- 老師每週的對話教材能不能放進公開的內容。使用者提到它們多半是老師從公開的 YouTube 影片整理成文字的，少數是課本。影片的連結可以放；文字要看影片的授權標示和老師同不同意，還沒查。在那之前維持第 15、19 點。
- 題庫裡有沒有哪些主題其實還沒學過。有的話，那些主題在已會字集裡改成預設不會（17.2）。
- 原創短文的最後一層校對由誰看：老師、母語者，或挑一兩篇帶去課堂問（17.3）。前兩層（自動檢查、另一個 agent 逐行校對）做完了。補 A1 後半的八篇也一樣沒有母語者看過（24.4），可以請老師抽看一兩篇。
- 基礎字表的例句（使用者選的是之後再加）。
- git 歷史裡的課本句要不要清。使用者沒有另外說就不動。
- 進度同步（登入與雲端的第二步）用哪一家：和教材同一個 repo，或另外選（第 24 點）。
- 1C 之後各批的先後：登入與雲端的第一步做完了（第 23 點），法文進站在做（第 35 點）。之後是英文和日文（誰先還沒定）；另外在排的有第二步（進度同步）、複核報告第二、三批的其他項目。
- LEARNING.md 還沒套用的修改建議：交錯、情境線索、語塊、輸出的管道、證據強弱那一節、每六週的站外檢查。（「轉移」在 2027-01-01 改了。）
- 英文和日文進站的先後。設計稿建議英文先：舊頁面的內容現成，而且每週都用得上。
- 德文課休息的那段時間那兩天怎麼用：定了，兩天都留德文，見第 46 點。休息多久還不知道：八篇大約夠八週，用不完的之後照樣會輪到。
- 法文內容的最後一層校對由誰看。前兩層和德文一樣（自動檢查、另一個沒看過草稿的 agent 逐行校對）；第三層要一個會法文的人，使用者還沒有人選（20.8）。
- 法文同一段影片的第三次（先不看字幕）要等很久才輪到：還有新單元可以開的那幾週，一篇的第三次聽讀是排在當天那一篇前面做的，那一次沒有它自己的「去看」；一週兩天的話，大約第 7 週起才會輪到。和 20.2 的表不衝突，是程式複核指出來的。要不要讓第三次聽讀也帶著它的影片，用過再看。

## 15. 預留，不實作

| 之後的需求 | 現在留的位置 |
| --- | --- |
| 西文（先停）：課程單元與過關（12 題 80%） | `PackState` 的 `kind: 'unit'`、`RoundRecord.source: 'exam'` |
| 英文、日文進站（排在法文後面） | 語言包登記在 `packs/registry.ts`；共用的先播音再作答（`packs/shared/listen`）、站外的那一步（文章的 `out`）、主模式（`core/path.ts`）已經做好。英文公司相關的內容走不公開的那一包：在 `AVAILABLE_LANGS` 標 `cloud`，並登記不公開那一包的檢查 |
| 英文：說出口、聽得懂兩種出法 | `ItemState.axis` 兩軸分開記；今天的複習出主模式那一軸（第 8 節）。兩軸都要複習的話，取題要再改 |
| 英文：只練教過的 | 不用了（第 14 節第 34 點）。語言包的 `gate(item, today)`、項目的 `taught` 還留著 |
| 日文：必背子集 | 項目的 `sets` |
| 日文、德文：聽完打數字 | 題目是聲音、`input` 是 `type` 的練習：引擎已經會播題目的聲音（第 10 節），差一個練習 |
| 對話裡每個說話者一個聲音 | 這次沒做（20.10）。要改的是檢視的播音 callback 多帶說話者、`app/speaker.ts` 照說話者換 voice、設定多一個聲音 |
| 法文：看表演之前的四週準備 | 內容。一個單元可以帶站外的連結（`out`）和生字（行的 `note`、字表），原文不放進站 |
| 法文：文章清單標可理解度 | `LangPack.coverage` 拿掉就會標；先要想清楚初學的語言哪些字算已經會 |
| AI 情境對話與批改 | `AiAdapter { available(); converse(); correct() }`，介面未建檔 |
| 進度同步到雲端（第 18 點的第二步） | 儲存只走 `StorageAdapter`；兩個實作共用的測試 `src/storage/contract.ts`；合併規則 `src/core/transfer.ts`。雲端那一層在 `src/cloud/`，現在只會讀 |
| 「這週的句子」：站收草稿、複製給對話、改好的貼回來進題庫（複核報告建議 13） | 1C 的第三步只做「說一句」，不存句子 |

## 16. 對回 LEARNING.md

| 原則 | 落在哪 |
| --- | --- |
| 提取 | 要會用的 drill 都是打字、排字塊或說出來；聽得懂就好的是先聽、先想意思，按了才看字（`packs/shared/listen`）；英文的說法是看情境先說出口再看示範（`packs/shared/chunk`）。沒有翻卡 |
| 提取（新題分開算） | `core/round.ts` 的再問一次；結算頁新題另外一行；文章第一次聽完先說大意（`views/textpath.logic.ts`）。英文的新說法先在對話裡遇到，那一篇聽讀過的隔天才進複習（`pack.json` 的 `review.afterText`、`services/round.ts` 的 `newItemReady`） |
| 間隔 | `core/srs.ts`：七階，之後畢業；核心集在 `pack.json` 的 `core`，`core/round.ts` 的到期模式先顧它，新題一輪最多 3 題 |
| 交錯 | `core/round.ts`：到期優先、類型輪流、每題一次、上限 10 |
| 情境線索 | 句子練習的題目：有 `cue` 就用 `cue`，沒有才用中文句意。英文的說法每個場合一個情境，輪著出（`core/variants.ts`）；有的場合是先聽對方講一句；「你來說」輪到自己時只給情境（文章那一行的 `cue`） |
| 語塊 | 句子是項目，有自己的練習（`de.sentence`）；名詞與動詞的 `sentenceIds` 指回句子。英文的項目是說法（`chunk`），示範裡用星號標出那一塊（`core/mark.ts`），自評只看它 |
| 可理解輸入 | `texts.json`（原創短文每篇最多 120 個字、新字最多 5 個，`validate:content` 會擋）、基礎字表 `words.json`、文章檢視、點字註解（`core/gloss.ts`）；今天這一篇先聽、再讀、再聽（`views/TextPath.tsx`）；有寫大意的先讀大意（文章的 `intro`）；文章清單的三級標示（`core/coverage.ts`）；站裡的文章量有限，更大量的只放連結：語言首頁最下面的「網路上的資源」（`pack.json` 的 `resources`、`views/Resources.tsx`），站不記錄點了沒有 |
| 輸出與注意差距 | 站不批改；句子庫顯示 `original`／`why`／`errorIds`，錯誤模式檢視把對話批改和練習的錯放在同一張表 |
| 流暢度 | 文章檢視的連播、重述、你來說（英文每個人一個聲音，`speech/tts.ts` 的 `castVoices`）；同一篇三次（`core/reading.ts`），聽和讀為主的語言三次都不用開口（`views/textpath.logic.ts`）；沒有計時 |
| 轉移 | 語言包的 `mainMode` 決定三件事（`core/path.ts`）：複習先出哪一軸、聽讀要不要開口、第三步是說一句還是去看一段（文章的 `out`、`views/TextPath.tsx` 的 `OutStep`） |
| 習慣 | 首頁一顆主要的按鈕；只做第一步也算一天；設定裡自己寫的那一句；首頁只記這週碰了幾天、聽讀幾篇、弱變會幾個，不顯示累計的到期數；做到哪裡放在每個語言的計畫頁（`views/PlanProgress.tsx`），只寫事實，不預估哪一天學完 |
| 每天的迴圈 | `core/daily.ts`（三步做到哪，第三步有兩種）、`app/services/today.ts`、`app/services/steps.ts`（三步寫明今天做什麼）、`app/screens/Home.tsx`、`app/screens/LangHome.tsx`（每個語言的三步隨時可以開始）、`app/screens/Today.tsx` |
| 三種時間 | `core/schedule.ts`、`core/plan.ts`、`core/srs.ts` 互不引用（`scripts/architecture.test.ts`）；合起來的地方是 `app/services/today.ts` 和 `app/services/progress.ts`，兩個都只讀 |

## 17. 1C：範圍、第二次部署的設計、驗收

1C 對回 LEARNING.md 第三節。使用者在 2026-12-30 確認過範圍，並逐題點選了報告沒寫到的選擇（第 14 節第 20、21 點）。

### 17.1 範圍與先後

六項，分兩次部署，1C 的驗收在第二次之後：

| 次 | 內容 | 狀態 | 寫在哪 |
| --- | --- | --- | --- |
| 第一次：首頁與引擎 | 週表、首頁、三步、另外三個語言、間隔往後延、核心集與新題的規則、讀聽紀錄。第二步先用現有的兩篇文章 | 2026-12-31 部署（PR #4），已驗收 | 第 4、6、8、9、11 節 |
| 第二次：字表、短文、可理解度 | 基礎字表、原創短文 10 篇、文章清單的三級標示、點字紀錄 | 2026-12-31 部署（PR #5），已驗收 | 第 11 節的「點字註解」「可理解度」、17.2、17.3 |

先做第一次的理由：使用者最大的問題是用得少，一顆按鈕的首頁越早到手機上越好；現有的兩篇文章照「同一篇三次」夠用兩週。

### 17.2 基礎字表與可理解度（第二次部署）

怎麼查字、怎麼算，寫在第 11 節的「點字註解」和「可理解度」；資料的形狀在第 3、4 節。這裡只記這一批定下來的範圍和取捨。

**基礎字表收什麼。** `content/de/words.json`，id 前綴 `wd`，第一版 189 筆，不含例句（使用者選的精簡版）。

- 收題庫沒有的詞類：冠詞與限定詞、所有格、代名詞、介詞與縮寫、連接詞、疑問詞、否定與回答與招呼、副詞、形容詞、數字的說法。封閉的幾類（人稱代名詞、所有格、介詞、零到二十和整十的數字）一次收齊；副詞和形容詞先收現有 12 篇文章用得到的，加上幾個成對的（billig、spät、wenig、lang、lieb）和比較級（mehr、besser、lieber）。
- 所有格的 `sein`（他的）和動詞 sein 同形，兩個都收：字表那一筆的 `pos` 是 `art`，查的時候靠位置排順序（第 11 節的 `leads`）。
- 還沒收：二十以上不是整十的數字，只收了用到的（achtundzwanzig）。
- 另外三小類：題庫動詞的過去式（`war`、`hatte`）、固定用法裡的名詞（`Hause`、`Dank`、`Wiedersehen`）和語言名（`Deutsch`、`Englisch`）、文章裡的人名地名（`pos: "name"`）。
- **名詞和動詞不收**：它們要嘛在題庫，要嘛就是某一篇的新字。這條線讓「新字」有意義：題庫是照課堂整理的，題庫沒有的名詞、動詞多半是真的沒學過；副詞、形容詞題庫本來就不收，沒辦法從題庫看出來學過沒有，所以先當成會，點了註解再改。`validate:content` 會擋和題庫重複的字。
- 複核報告把字表排在第二批（200 筆、含例句）。可理解度和短文的新字檢查都要靠它，所以提前做。

**這一批順手修的：點字註解查錯的幾種情況。** 字表進來之後，幾乎每個字都點得出註解，查錯的地方也就看得到了，所以一起改（第 11 節「點字註解」）：

| 句子 | 原本 | 現在 |
| --- | --- | --- |
| Sie hat **morgen** Geburtstag. | der Morgen（早上） | morgen（明天） |
| **Um** Viertel vor acht … ich steige ein. | umsteigen | um（在…點） |
| Für meine Kollegin kaufe ich noch **ein** Geschenk. | einkaufen 的前綴 | ein（冠詞） |
| Im Büro lese ich **meine** E-Mails. | meinen（認為） | mein（我的）在前 |
| Ich stehe um sieben auf. Wann stehst du **auf**? | aufstehen（ich） | aufstehen（du） |

檢視查字的介面跟著改成「這一行的第幾個字」（`ReaderCore.gloss(tokens, at)`），可理解度算每個字的時候用同一個函式，兩邊不會不一致。

**已會字集的取捨。**

- 對不到詞條的字用字形認，所以 `bezahlen` 和 `bezahle` 各算各的。要合在一起得替新字建詞條，那就等於把它收進題庫；這一批不做。
- 題庫的名詞、動詞一律先當成會，包含還沒練過的。題庫是照課堂整理的；有哪些主題其實還沒學過，等使用者說了再改（第 14 節「還沒定」）。
- 不顯示百分比，只顯示三級和新字數：數字會被當成分數看。

### 17.3 原創短文 10 篇（第二次部署）

`content/de/texts.json` 的 `tx018`–`tx027`，直接寫在 JSON（不經過組稿表）。五個主題是使用者選的，各兩篇：

| 主題 | 短文 | 對話 |
| --- | --- | --- |
| 上班的一天（第二級） | tx018 上班的一天 | tx019 午休前 |
| 週末 | tx020 我的週末 | tx021 週末要做什麼 |
| 點餐 | tx023 在餐廳 | tx022 在咖啡廳點餐 |
| 買東西 | tx025 去超市買東西 | tx024 買菜 |
| 約時間與搭車 | tx027 搭車上班 | tx026 約看電影 |

- 規格寫在 CONTENT.md「原創短文」：每篇 80 到 120 個字、新字最多 5 個、同一個主題的兩篇用同一批字、用題庫的單字和文法卡教過的句型、每篇有 `keywords` 和 `say`。
- 這 10 篇每篇 83 到 104 個字，新字 0 到 4 個。全部的新字：Wetter、Stück、Kilo、Fuß、bezahlen（各出現在兩篇）、Apfelkuchen、Schokoladenkuchen、stimmt、Bäcker、Einkaufszettel、Karten、Verspätung。每個新字的意思寫在它出現的每一行的 `note`（`validate:content` 會擋漏寫的）。
- 上班的那兩篇是第二級：用了新一期的東西（weil 子句、helfen 加第三格、工作的單字）。其他八篇是第一級。
- `order` 接在現有兩篇後面（18 到 27），今天的路照這個順序開新的一篇。
- 自己寫，不照抄也不改寫課本和講義（CONTENT.md「課本與講義的原句不放」）。人物用編的名字（Lena、Tom），不用使用者的個資。
- `validate:content` 擋上限（120 個字、5 個新字）。下限只寫在規格裡，不擋：現有的兩篇比 80 個字短。
- 校對三層：
  1. 自動檢查（上面那兩條，加上原本的 schema 與跨檔檢查）。
  2. 另一個沒看過草稿的 agent 逐行挑德文、中文對照、備註、字表的錯，改完才填 `checkedOn`。2026-12-31 做了兩輪：
     - 第一輪（118 行、175 筆字表）沒有找到德文或中文的錯。照它的建議改了：一個寫錯構詞的備註（Einkaufszettel）；一處情節不通（筆電壞了卻在寫郵件，改成印表機）；兩句換成比較自然的說法（Wie geht es dir heute?、wandern gehen）；上班那一篇兩行對調；幾句中文改得更貼原文（「你來說」時中文就是提示）；新字每次出現的那一行都補上備註；幾個固定說法加備註（Das macht …、Kommt sofort!、es gibt）；字表 11 筆的中文改得更合文章裡的用法。
     - 第二輪只看改過的地方和新增的字：都對，另外指出對調之後關鍵字的順序要跟著換，也改了。
     - 順手用本機的舊資料比過：10 篇沒有任何一句和課本、講義的句子相同。
  3. 使用者決定要不要請老師或母語者抽看（第 14 節「還沒定」）。

### 17.4 這次不做

- 登入與雲端、課堂的對話、週計畫跟著課堂（第 14 節第 18、19 點）。
- 「這週的句子」（第三步只說，不存）、句子題的情境提示與檢查點、對比題組、先聽再答的數字與時間、Perfekt 練習、站外聽讀清單。
- 站自己發提醒：沒有後端，站關著的時候發不了通知。每天的提醒用手機本身的提醒或鬧鐘。
- 「今天碰過」分類型（上課、對話、站外）。1C 只記有沒有碰。

### 17.5 驗收

1C 在 2026-12-31 驗收通過（第 1 節）。下面是當時請使用者在手機上看的項目，留著給之後改到這些地方時對照。

內建瀏覽器不發聲、註冊不了 Service Worker，所以下面這些要在手機上看。

第一次部署之後：

- 首頁寫今天是哪個語言。週表還沒設定時是彈性日，只有「複習」一步；在首頁把今天那一格點成德文，三步就出來。
- 「開始」→ 複習 → 結算頁「接著聽今天這一篇」→ 聽、讀、再聽都有聲音 → 說一句 → 結束畫面 → 回首頁三個點都滿。
- 只做第一步就離開，首頁顯示今天算數了，按鈕變成接第二步。
- 新題答錯：畫面說明這一題不算，這一輪最後再問一次。
- 隔天同一篇變成只聽。
- 另外三個語言在設定貼了網址之後開得到舊頁面，「今天碰過」記得住。
- 更新之後，原本的進度、到期日、設定都還在。

第二次部署之後：

- 文章清單有 12 篇，每一篇有三級標示；有新字的那幾篇寫「新字 N 個」。
- 點文章裡的字：冠詞、介詞、形容詞這些基礎字表的字也有註解；新字（例如 Wetter）顯示整句中文和備註。
- 點過的字會讓那一篇的新字數變多。要到之後的某一天又讀了含這個字的一篇（按「讀完了」，或今天的路第一次聽讀那一篇）而沒有點，它才回去；同一天讀完不算。
- 新的短文聽得到、讀得到，對話可以「你來說」。
- 今天的路照順序開到新的短文（現有兩篇之後是「上班的一天」）。
- 更新之後，原本的進度、讀聽紀錄都還在。

自動化測試涵蓋：間隔與畢業、取題順序、新題的規則與結算、挑今天這一篇、三步做到哪、週表、合併匯入、首頁與今天的畫面、設定頁的兩個新欄位；第二次部署加上查字的位置規則、基礎字表的詞條、已會字集與三級、點字紀錄的寫入與合併、清單的標示、字表載不到時的退路、內容檢查（字表重複、字數、新字數、新字的備註）、兩支腳本整支跑一次（重轉不會蓋掉手寫的內容）。

## 18. 登入與雲端的第一步：評估、設計、驗收

對回 LEARNING.md 第五節：登入只用來讀不公開的教材和同步進度，沒登入也能用公開的內容。決定的經過在第 14 節第 15、18、19、23 點。

18.1 到 18.6 是動手之前寫的，使用者確認過設計才寫程式；18.2 的比較和 18.6 的四題由使用者決定，答案記在第 14 節第 24 到 27 點。站現在的樣子寫在第 2 到 13 節（主要是第 11 節「不公開的教材：登入與背景更新」），這裡留著的是為什麼這樣做。18.7 是驗收。

### 18.1 範圍

| | |
| --- | --- |
| 做 | 登入之後，站從雲端讀得到不公開的教材，和公開的 `content/` 合在一起用。沒登入的人讀不到 |
| 做 | 登入過的裝置留一份上次抓到的。離線、登入失效、雲端連不上時，照樣用那一份走完今天的三步 |
| 做 | 第一批：2026-12-30 拿掉的 110 句（`tb001`–`tb110`）和 15 篇（`tx001`–`tx015`），id 原樣 |
| 做 | 一條每週加新對話的路，不經過公開的 repo |
| 不做 | 進度同步（第二步）、「這週的句子」、週計畫改成跟著課堂、其他語言、站內 AI、改寫 git 歷史 |

不變的：首頁仍然只有一顆主要的按鈕；登入的入口只在設定頁；新題一輪最多 3 題；裝置上原本的進度、到期日、讀聽紀錄、設定都不動（IndexedDB 不改版）。

### 18.2 評估：不公開的教材放在哪裡

2026-12-31 查的。每一條都讀了官方文件；標「實測」的是我自己打過服務確認的，其餘是文件寫的。

先解釋三個詞：

- **repo**：GitHub 上的一個專案資料夾。這個站的程式就放在一個公開的 repo 裡。不公開的 repo 只有擁有它的帳號看得到。
- **鑰匙**：GitHub 叫 fine-grained personal access token。一長串字，由妳的 GitHub 帳號發出來，可以指定它「只能讀某一個 repo」。
- **規則**：寫在服務那一邊、決定誰讀得到哪一筆資料的條件（Firebase 叫 Security Rules，Supabase 叫 Row Level Security）。擋人的是它，不是畫面。

| | 一、GitHub 上不公開的 repo，加一把只能讀的鑰匙 | 二、Firebase（Google 的雲端資料庫） | 三、Supabase（雲端資料庫） |
| --- | --- | --- | --- |
| 沒登入的人直接打服務的網址 | 讀不到，GitHub 回「找不到」（404）。實測：拿帳號底下一個現有的不公開 repo 試，不帶鑰匙時 repo 和裡面的檔都是 404；亂編的鑰匙是 401 | 讀不到，由規則擋 | 讀不到，由規則擋 |
| 別人自己註冊一個帳號之後 | 沒有「註冊」這回事：只有妳的帳號發出來、而且指定這個 repo 的鑰匙才讀得到。別人的 GitHub 帳號一樣是 404 | 要做兩件事才擋得住：關掉自行註冊，規則寫成只認妳那一個使用者 | 同左：關掉註冊，規則只認妳那一個使用者 |
| 免費方案 | 不公開的 repo 不限數量；每小時 5,000 次請求（實測看到這個額度），一次更新用 1 次 | 資料庫 1 GiB、每天讀 5 萬次，不用信用卡。「檔案儲存」那一塊從 2026 年 2 月起要綁信用卡，所以只能用資料庫 | 資料庫 500 MB、兩個專案 |
| 久沒用會不會暫停 | 不會 | 文件沒有寫會暫停，也沒有寫保證不會 | **會。7 天內的使用量太少就暫停**；暫停前大約一週會寄信；要妳自己進後台按「Resume」才恢復，一年內救得回來。妳一週排兩天德文，幾乎一定會遇到 |
| 登入方式 | 每台裝置貼一次鑰匙。沒有帳號密碼的畫面；鑰匙可以存在妳的密碼管理員裡自動帶出來 | email 加密碼，也可以用 Google 帳號 | email 加密碼。寄登入連結的方式內建一小時只寄 2 封 |
| 每台裝置多久要重新登入 | 鑰匙可以設成不會到期，就不用再登入。整整一年沒用過會被 GitHub 收回 | 不會過期，除非改密碼或帳號被停用 | 預設不會過期 |
| 第二步（進度同步）能不能用同一家 | 可以，做法不一樣：把現在的「匯出、合併匯入」自動化，進度存成那個 repo 裡的檔案，每一次同步都有紀錄，等於順便備份。到時候鑰匙要換成可以寫的。這個做法我還沒做過，第二步開始時要先試；不合用的話，進度另外選一家，教材不用搬 | 可以，一筆一筆存進資料庫 | 最順（BRIEF 原本寫的就是它），但暫停的時候同步會停，而且不會有人發現 |
| 每週放新的對話 | 這台電腦上已經登入的 GitHub 就能放，不用另外放金鑰；Claude 的雲端 session 也做得到 | 電腦上要另外放一把可以寫入的金鑰 | 同左 |
| 妳要做的事 | 不用申請新帳號。開一把鑰匙約 3 分鐘；每台裝置貼一次約 1 分鐘 | 用 Google 帳號開專案、開登入、建使用者、建資料庫、貼規則，約 20 分鐘 | 申請帳號、開專案、貼一段設定、建使用者、關註冊，約 15 分鐘；之後每次暫停都要去按恢復 |
| 多一家要顧的服務 | 沒有。站本來就放在 GitHub | 多一家 | 多一家 |

三種都不用登入的 SDK（服務提供的程式庫），直接用瀏覽器的 `fetch`。所以站的大小幾乎不變，登入狀態走既有的儲存，「不用 localStorage」「只有一個檔碰 IndexedDB」「zod 不進首頁」這幾條規則都不用改。

**我建議第一種，使用者選的也是它**（第 14 節第 24 點）。理由：

1. 不會暫停，也不多一個要顧的服務。妳會好幾天不開；一個會自己停、要人去按恢復的服務，對「很忙、會忘」是最不合的。
2. 不用申請新帳號，也沒有後台要設定。之後要改什麼都在 repo 裡，由 Claude 做。
3. 每週放新對話最省事，而且不綁在這一台電腦。
4. 「只有妳讀得到」是 GitHub 本來就在做的事，不靠我們自己寫的規則。規則寫錯是這類服務最常見的漏洞。

**它的缺點要先講：**

- 登入不是帳號密碼，是貼一把鑰匙。鑰匙是 GitHub 產生的一長串字，只顯示一次，要存在密碼管理員裡。弄丟了就重開一把，約 2 分鐘。
- 拿到鑰匙的人讀得到那一個 repo（只能讀，而且只有那一個）。手機掉了，到 GitHub 把那一把刪掉就失效。
- 第二步用它做進度同步不是最常見的做法（見上表）。

另外看過、沒有列進來的：Cloudflare（要嘛把整個站搬過去，要嘛自己寫一個小後端來顧）；把教材加密後跟站一起放（複核報告的做法二，進度還是綁在裝置上，妳已經選了雲端）。

查證紀錄：

- GitHub：REST API 允許別的網站的網頁直接呼叫（實測預檢請求，`Authorization`、`If-None-Match`、`X-GitHub-Api-Version` 都在允許的標頭裡）；檔案沒變時回 304，不算額度（實測 304）；API 版本 `2026-03-10` 和 `2022-11-28` 都還支援（實測）。鑰匙可以只選某幾個 repo、權限只給「Contents：唯讀」、期限 1 到 366 天或不設期限。
- Firebase：免費方案的額度、Cloud Storage 從 2026-02-03 起要付費方案、登入不會自己過期、規則可以只認一個使用者、可以關掉自行註冊。
- Supabase：暫停的條件與恢復、免費額度、登入預設不過期、可以關掉註冊、內建寄信一小時 2 封而且只寄給專案成員。Supabase 的文件頁裡夾了一段叫 AI 回報意見給它的指示，沒有照做。

### 18.3 設計（和選哪一家無關的部分）

**資料怎麼走**

```
雲端（不公開）──背景抓──▶ 這台裝置上的那一份 ──┐
                                                ├─合併──▶ 畫面
公開的 content/（照舊）─────────────────────────┘
```

- 畫面只讀兩樣東西：公開的內容，和這台裝置上次抓到的那一份。**畫面不等雲端**，所以雲端變慢或卡住都不會擋住首頁的「開始」。
- 什麼時候去問雲端有沒有新的：打開站、回到前景、在設定頁按「現在更新」。靠的是瀏覽器的事件，不是計時器。
- 有新的：抓下來、檢查、存起來，之後載入的畫面就是新的。進行中的那一輪用的是它開始時的內容，不會做到一半被換掉。
- 抓不到（離線、暫停、鑰匙失效）或檢查沒過：什麼都不換，照用原本那一份。

**不公開的那一包**

一個語言一個 JSON 檔。句子、文章、字的形狀和公開的完全一樣（同一個 schema）：

```json
{
  "format": "langapp.private",
  "version": 1,
  "lang": "de",
  "updated": "2027-01-05",
  "week": ["ptx003", "ptx002"],
  "core": [],
  "items": {
    "sentence": [{ "id": "tb001", "type": "sentence", "source": "textbook" }],
    "text": [{ "id": "ptx003", "type": "text", "listOnly": true }],
    "word": [{ "id": "pwd001", "type": "word" }]
  }
}
```

（例子裡每一筆只寫了幾個欄位。）

| 欄位 | 意思 |
| --- | --- |
| `items.sentence`、`items.text`、`items.word` | 不公開的句子、文章、字。和公開的走同一條路、同一組畫面：句子進句子庫與句子練習，文章進文章清單，字進點字註解和可理解度。登入只決定讀不讀得到，不多一個入口 |
| `week` | 課堂的對話，新的在前，第一個是這週的：今天的路要開新的一篇時，先開這裡還沒開過的。每週把新的加在最前面、舊的留著。老師一週發好幾份，只列要練的那一份，其他幾份只進文章清單 |
| `core` | 這一包自己帶的核心名單。公開的 `pack.json` 不能列不公開的題，所以由這一包帶 |
| `updated` | 這一包哪一天改的，只給人看 |

- 字也可以不公開，是為了每週的對話：對話裡題庫和字表都沒有的常用字、人名，放在這一包裡，就不用為了一個字去改公開的 repo。
- 文章多一個可以寫的欄位 `listOnly: true`（公開的文章也可以用）：只放在文章清單，今天的路不會自己開它。

**編號和順序分開兩邊，才不會撞在一起**

公開的內容部署時看不到不公開的那一包，所以兩邊各用各的範圍，兩邊的檢查都會擋：

| | 公開的 `content/` | 不公開的那一包 |
| --- | --- | --- |
| 句子的 id | `s…` | `tb…`（舊的 110 句）、`ps…`（之後的） |
| 文章的 id | `tx016` 以後 | `tx001`–`tx015`（舊的 15 篇）、`ptx…`（之後的） |
| 字的 id | `wd…` | `pwd…` |
| `order` | 小於 10000 | 10000 以上 |

舊的 110 句和 15 篇 id 不變，`order` 重排到 10000 以上。id 是進度靠的東西，`order` 只管排列。

**合在一起的規則**

- 同一個 id 兩邊都有（不該發生，檢查會擋）：用公開的那一筆。公開的內容不會被不公開的弄壞。
- 核心集＝這一包的 `core` 在前，公開的 `core.ids` 在後；合起來超過 `limit` 的不放。課堂正在教的先進來，這是我定的順序，要改只要換前後。
- 第一批的 `core` 是空的：核心集留的 15 個位置是給之後課堂的句子（第 14 節第 21 點），不是給舊的課本句。
- **每天的題數不會變多。** 今天的複習照樣最多 10 題、新題最多 3 題。課本句回來之後，只有三種情況會出現在今天的複習：它本來就有狀態而且到期了、它被放進核心集、妳自己從語言首頁挑「句子：課本」來練。
- 裝置上那些題原本的狀態會跟著接回來（拿掉的時候刻意沒有刪）。首頁照樣只寫今天做幾題。

**今天這一篇怎麼挑**（`src/core/reading.ts` 的 `pickToday`）

要開新的一篇時，候選的順序是：

1. `week` 列的那幾篇，照寫的順序。
2. 其他沒有標 `listOnly` 的文章，照 `order`。

- 標了 `listOnly` 的文章不會被開成新的一篇。但它只要在路上開始過（曾經是某一週的對話），之後的「只聽」和「重述」照樣會輪到，不會因為 `week` 換成下一篇就斷掉。
- 其他規則不變：有等著做「只聽」的先做它；到了該重述的另一篇排在前面；一天一篇。
- **同一天不換篇。** 今天已經在路上開始的那一篇就是今天這一篇，即使當天稍後才抓到新的 `week`。不然會出現「今天聽讀過了，回首頁卻說還沒」。
- 都開過了、要拿最久沒碰的再重述一次時，只看在路上開始過的文章。

舊的 15 篇全部標 `listOnly`：只在文章清單，不排進每天的路（使用者選的，第 14 節第 25 點）。

**檢查有兩道**

| 在哪裡 | 檢查什麼 |
| --- | --- |
| 放上雲端之前（`npm run private:check`） | 把這一包和公開的 `content/` 合起來，跑和公開內容同一套 schema 與跨檔檢查：id 不重複、參照對得上、文章的行與說話者、`say.line`、`core` 的每一題出得了題而且不超過上限、`week` 指得到文章。再加上面的編號範圍 |
| 裝置抓下來之後 | 同一個 schema 再驗一次形狀（用到才載入 zod）。沒過就不套用，留著上一份，設定頁說明。格式版本比程式新也一樣 |

公開的短文有兩條規定，不公開的文章不照辦：

- 「新字最多 5 個」不擋。那是寫原創短文的規格；課本和課堂的文章不是照這個規格寫的（舊的 15 篇有 10 篇超過，最多 20 個）。它們在清單上會照實標成「偏難」和新字幾個。
- 「有新字的那一行要有備註」只提醒、不擋。點到新字時照樣看得到整句中文。

「每篇最多 120 個字」照樣擋（舊的 15 篇最長 90 個字）。課堂的對話太長就拆成兩篇；等看到樣本再決定要不要放寬。

**這台裝置上存什麼**

- 存在既有的 `meta` 這張表（鍵以 `local:` 開頭），所以 IndexedDB 不用改版，手機上的資料原樣沿用。
- 三樣：登入用的東西、每個語言上次抓到的那一包、上次更新的結果（鍵在第 6 節）。
- 讀寫只走 `StorageAdapter` 新加的兩個方法（`getLocal`、`setLocal`）。這一類資料只屬於這台裝置：**不進匯出檔，匯入（合併或覆蓋）也不動它**。匯出檔可以照舊傳來傳去，裡面沒有鑰匙，也沒有整份不公開的教材（練過的句子會在作答紀錄裡，第 6 節）。
- 登出：刪掉登入用的東西和這台裝置上的不公開教材。練習的進度不動；之後再登入，那些題的狀態接得回來。
- 不公開的教材不進 Service Worker 的快取，只存在上面那一處。

**畫面**

- 設定頁多一張卡「不公開的教材」。沒登入時是登入的欄位；登入後寫這台裝置上有幾句、幾篇、上次什麼時候更新，以及「現在更新」「登出」。
- 首頁只有一種情況會多一行小字：登入失效，需要妳重新登入。它是一行字加一個到設定的連結，不是按鈕，不擋任何東西。
- 其他畫面不變。句子庫的「課本」那一組、句子練習的課本範圍本來就留著，內容回來就有東西。

**四種情況**

| 情況 | 站怎麼做 |
| --- | --- |
| 沒登入 | 只有公開的內容，和現在一樣。首頁不提登入 |
| 離線 | 用這台裝置上的那一份。不顯示錯誤；設定頁寫得出上次更新的時間 |
| 登入失效 | 照樣用裝置上的那一份走完三步。首頁最下面一行小字，設定頁說明怎麼重新登入。不跳登入頁。在妳重新登入之前，站不再自己去試 |
| 服務暫停、壞了、太慢 | 和離線一樣 |

**模組與邊界**

| 位置 | 放什麼 |
| --- | --- |
| `src/cloud/`（新的一層） | 和雲端講話的程式：只用傳進來的 `fetch`，不碰儲存、不碰畫面。只依賴 core 的型別。無 DOM，進 `tsconfig.pure.json` |
| `src/content/private.ts`、`src/content/schema/private.ts` | 那一包的型別與合併規則（純函式）；zod schema 另外一個檔，執行期用到才載入 |
| `src/storage/` | `getLocal`、`setLocal`，兩個實作和共用測試一起加 |
| `src/core/reading.ts` | `pickToday` 的候選順序、`listOnly`、同一天不換篇 |
| `src/app/services/cloud.ts` | 把雲端、儲存、內容接起來：登入、登出、背景更新、現在的狀態 |
| `src/app/services/content.ts` | 載入時把裝置上的那一包合進來 |
| `src/app/screens/` | 設定頁的卡、首頁那一行 |
| `scripts/` | `private:check`，以及把本機那份舊內容轉成這一包的一次性轉換 |

- 依賴方向多一條：`core ← cloud ← app`。`scripts/architecture.test.ts` 跟著加這一層，其他規則不變。
- 沒有新的套件。

### 18.4 用 GitHub 的做法（使用者選的那一種）

- 教材放在妳帳號底下一個不公開的 repo，一個語言一個檔：`de/pack.json`。
- 站讀它的方式：`GET https://api.github.com/repos/<帳號>/<repo>/contents/de/pack.json`，帶鑰匙，要求原始內容。帶上次的版本記號（ETag），沒變就回 304，不重抓。
- 公開的程式裡只有 `api.github.com` 這個網址。帳號和 repo 的名字是登入時填的，存在裝置上，不進程式。在 GitHub Pages 上，站會照自己的網址猜出預設值（`<帳號>/<站名>-private`），通常不用打。
- 鑰匙只存在妳的裝置上，只送給 `api.github.com`。不進網址、不進 repo、不印出來，也不要貼在對話裡。
- 鑰匙要怎麼開：「只選那一個 repo」、權限只給「Contents：唯讀」、期限選不到期。站上會放一個把表單填好大半的連結。
- 登入時站會分清楚四種失敗：鑰匙不對（401）、讀不到那個 repo（404）、開鑰匙時忘了給「Contents：唯讀」（403）、現在連不上。

妳要做的事：

| 什麼 | 多久 |
| --- | --- |
| 同意我建那個不公開的 repo、把第一批放上去（到時候會再問一次，寫明名字和內容） | 1 分鐘 |
| 開鑰匙，存進妳平常放密碼的地方 | 3 分鐘 |
| 每台裝置貼一次。手機上加到主畫面的那一個要在它裡面貼 | 每台 1 分鐘 |
| 驗收用：另外開一把讀不到那個 repo 的鑰匙，貼一次確認站會拒絕，然後刪掉 | 2 分鐘 |

### 18.5 每週加新的對話

| 誰 | 做什麼 |
| --- | --- |
| 妳 | 把老師這週的檔案交給 Claude（拖進對話，或放到說好的資料夾），說哪一份是這週要練的 |
| Claude | 整理成一行一句、標說話者、配中文；新字寫備註，題庫和字表都沒有的常用字加進這一包的字；把這週那一篇加在 `week` 的最前面 |
| Claude | 跑 `npm run private:check`，過了才放上雲端。放之前問妳一次 |
| 站 | 妳下次打開時自己抓到，今天的路開的就是這週的對話 |

- 不經過公開的 repo，也不用部署。
- 老師的原檔不放進站，站裡放的是整理過的文字。
- 每週對話的格式看過樣本之後定了：這週的全部放、太長的拆篇、講解寫成每一行的備註（第 14 節第 29 點）。寫法在 CONTENT.md「一段對話怎麼寫」。
- 緊急時妳也可以自己在 GitHub 的網頁上改那個檔。裝置抓下來會再驗一次，壞掉的不會套用。

### 18.6 使用者決定的

2026-12-31 逐題點選，四題選的都是建議的那一個（第 14 節第 24 到 27 點）：

| 題目 | 使用者選的 | 其他選項 |
| --- | --- | --- |
| 放在哪裡 | GitHub 不公開的 repo | Firebase；Supabase |
| 舊的 15 篇課本文章 | 只放文章清單 | 排在原創短文後面；照原本的順序排最前面 |
| 每週放新對話的路 | 交給 Claude 整理並放上去 | 另外加做站內貼上 |
| 老師的樣本 | 現在給 | 之後再給，先做登入和第一批 |

設計裡沒有做成選項、由我定的幾件事（和上面的決定不衝突；使用者有意見再改）：

- 核心集合併時，不公開那一包的 `core` 排在公開的前面；第一批的 `core` 是空的。
- 鑰匙只給讀的權限。第二步需要寫入時再換一把。
- 登出會把這台裝置上的不公開教材一起刪掉。
- 不公開的文章不擋「新字最多 5 個」，沒有備註的新字只提醒。

確認設計的那一題把前三點、「登入只在設定頁」「資料表不改版」「建 repo 和放第一批之前再問一次」一起列了出來；使用者選的是「開始寫」（另一個選項是「我先看第 18 節」）。

### 18.7 驗收

第一步在 2026-12-31 驗收通過：使用者在手機上看過，回覆「都正常」。看的是哪幾項，寫在這一節最後。

**寫程式時試過的**（2026-12-31；自動化測試，加上在內建瀏覽器用手機尺寸操作。雲端是在這台電腦上跑的假服務，照實測過的規則回應；教材用的是真的第一批）：

- 錯的鑰匙、別的教材庫、權限不夠、服務掛掉：四種都登入不了，說得出原因，裝置上什麼都沒多。
- 登入後句子庫 144 句（課本 110）、文章清單 27 篇，每一篇標得出可理解度。登出後回到 34 句、12 篇，練習的紀錄一筆沒少，資料庫版本還是 1。
- 雲端完全不回應：首頁的「開始」49 毫秒就出來，三步照常。
- 鑰匙失效：從「開始」走完三步，今天這一篇是指定的那一篇不公開文章；首頁只多一行小字；失效的鑰匙沒有再被拿去問。
- 還沒練過不公開的句子時，匯出檔裡沒有鑰匙、沒有教材庫的名字、沒有任何一行不公開的教材。（練過的句子會留在作答紀錄裡。）
- 更新不會動到原本的進度：先用線上那一版（`f56c0e3`）的正式版做出週表、設定、一輪作答、讀聽與點字紀錄，再加上兩筆「內容已經拿掉的課本句」的狀態，然後在同一個網址換成新版。八張表逐筆比對完全一樣，畫面接在原本停下的「說一句」。登入之後那一句到期的課本句接了回來，首頁沒有顯示累計的數字。
- 首頁一開始要載的程式從 41.8 KB 變 47.0 KB（gzip）；驗證用的 zod 只有真的抓到新的一包時才載。
- 把程式裡九個關鍵的地方各弄壞一次（例如登入失敗也照存、登出不清教材、匯入清掉登入、載入內容時去等雲端），測試每一個都抓得到。

**另一個 agent 的複核**（2026-12-31，沒看過這份改動，自己寫程式去弄壞它）。進度、匯出匯入、鑰匙、沒有登入時的今天這一篇（54 萬種狀態和舊版比）都弄不壞。找到九個問題，改了八個，每一個都補了會失敗的測試：

| 問題 | 改成 |
| --- | --- |
| 停在結束畫面過了一天，抓到的這週對話沒被用上；`week` 換掉之後就永遠不會開 | 還沒開始就換成新的內容；`week` 改成新的在前、舊的留著 |
| 說「匯出檔裡沒有不公開的教材」不完全對：練過的句子在作答紀錄裡 | 設定頁和這份文件改成照實寫 |
| 設定頁打到一半、還沒存的字，切出去再回來會不見（這次弄出來的） | 背景更新獨立成一個不畫東西的元件 |
| 重新登入的途中按「現在更新」，舊鑰匙的失敗會蓋掉新鑰匙；登出的同一刻開始的更新會把教材寫回來 | 寫之前確認還是同一把鑰匙。自己再用亂數跑 6,000 種先後順序：新的 0 個不對，舊的 75 個 |
| 鎖螢幕時斷掉的請求，回來後不會再試 | 失敗的話再問一次 |
| 「不公開的東西進不了 repo」的檢查有四個漏洞 | 見第 2 節；建置時也跑 |
| 新的一包少了上一版的文章，檢查沒有說 | `private:check` 和上一次 commit 的那一版比，提醒少了什麼 |
| 登入成功後焦點掉回最上面，讀螢幕的軟體念不到結果 | 焦點移到卡片標題，結果標成會念出來的 |

沒改的一個：所有文章都開過、當天做的是「重述」、還沒按「說了」就離開，這時剛好抓到新的一包，當天會變成要再做一篇。要等公開的 12 篇都開過才可能遇到，而且只差那一句，先不為它多存一種紀錄。

**用真的 GitHub 試過的**（2026-12-31；使用者同意之後建了 `LanguageLearning-private`，放上第一批）：

- 那個 repo 是不公開的，有權限的只有使用者一個人，沒有開 Pages。
- 沒有登入時每一條路都讀不到：API 的 repo、檔案、檔案清單、commit 紀錄，原始檔的網址，網頁，兩種下載壓縮檔的網址，猜的 Pages 網址，全部是 404；不帶登入 clone 失敗；公開的搜尋找不到。拿 471 個不公開的句子、標題、中文逐一比對過那些 404 頁，一個都沒有。
- 亂編的鑰匙：401。
- 站自己的程式（`src/cloud/github.ts`）接真的 GitHub：第一次拿到 110 句、15 篇而且驗證通過；帶著版本記號再問是「沒變」；還沒有教材的語言是「沒有」。

- 使用者自己開了一把只能讀那個 repo 的鑰匙，在內建瀏覽器貼上登入：句子庫的課本 110 句、文章清單 27 篇都在；之後每次打開和回到前景都是「沒變」，沒有重抓。
- 第一次貼的時候貼到的是中文，站卻說「連不上雲端」：瀏覽器不肯把中文送出去，程式把它當成網路問題。改成先看像不像鑰匙，不像就直接說。

- 有效、但沒有給這個 repo 權限的鑰匙：使用者另外開了一把去登入，GitHub 對那個檔和那個 repo 都回 404，站說「找不到這個教材庫，或這把鑰匙讀不到它」，裝置上什麼都沒有留下。別人的 GitHub 帳號沒有另外拿來試（沒有第二個帳號）；有權限的只有使用者一個人，GitHub 對沒有權限的人回的就是這個 404。

**部署**（2026-12-31）：第一次（PR #7，合併成 `34e64c3`）沒有發佈出去。四個新的測試把時間寫死成台灣時區換算的結果，GitHub 的電腦是 UTC，所以沒過；線上維持舊版，沒有東西壞掉。PR #8 改成從假時鐘算，用五個時區各跑過一遍，合併成 `1073a17`，部署成功。PR #9（每週對話的格式、文章清單的排法）合併成 `8db01a2`，也部署成功。這兩次都抓線上的站核對過：`content/de` 的 13 個檔和 `main` 一字不差，沒有任何不公開的編號，沒登入的清單是原本的 12 篇。

**第一週的對話**（2026-12-31；使用者看過要放的清單，選了「放上去」）：

- 老師這週的 8 份講義整理成 31 篇對話（228 行）、3 句複習、78 個小字和人名。這週的對話是超市買東西，其他 30 篇只在文章清單。第一批的 125 筆一筆沒變。
- 德文用程式逐字和講義比過：228 行裡 208 行一字不差，其餘是講義的排版把句子切開，或講義的筆誤照對的寫（改了什麼寫在那一篇自己的 `note`）。
- 兩個沒看過草稿的 agent 各校對一半。德文、說話者、冠詞、格位沒有錯；中文、備註、提示和字表有 12 處要改，都改了。
- 用內建瀏覽器的手機尺寸把 31 篇都打開、每一行都點開，沒有東西超出畫面。說話者寫成名字會疊到句子上，是這一步才看到的，所以 `private:check` 多了一條提醒。
- 放上去之後，用站自己的程式從真的 GitHub 讀回來，和校對完的檔一模一樣；沒登入的七個網址還是 404。
- 31 篇裡 26 篇標「偏難」。老師的教材多半是 A2 到 B2，放之前就說過，不擋。
- 之後把課堂的對話排到文章清單最上面（第 14 節第 30 點）。用內建瀏覽器的手機尺寸看過三種：沒登入（和原本一樣 10＋2 篇）、只有這一週（31 篇打開）、另外做的三週樣本（最新的打開，舊的各收成一行）。關鍵的地方各弄壞一次，七種測試都抓得到。

**在手機上看過的**（2026-12-31）。內建瀏覽器註冊不了 Service Worker，也不會真的發聲，所以 PR #9 部署之後請使用者在手機上看下面幾項。回覆是「都正常」，沒有回報問題（沒有逐項回報）。留著給之後改到這些地方時對照：

- 站更新到 `8db01a2`，原本的進度都還在：到期的題、讀過的文章、週表。
- 登入之後，文章清單最上面有「課堂的對話」，第一篇是這週的那一篇。
- 點那一篇，聽得到聲音，「你來說」可以用。
- 開飛航模式再打開站，三步走得完。

另外兩項是我在電腦上看的：沒登入的瀏覽器打開線上的站，只有公開的內容；用使用者自己的鑰匙登入同一版的測試站，抓到的是同一份（113 句、46 篇、78 個字）。

## 19. 日文「雪場行前八天」：站裡的一頁獨立靜態頁

這一頁是使用者出發去日本滑雪前練的，原本放在 claude.ai，要另外開；使用者要的是統一從這個站按，選的是整頁放進站裡（第 14 節第 31 點）。為了趕上行程，它先以獨立頁的樣子放進站，不照站的硬規則做（19.2）。19.1 到 19.6 是設計：動手之前寫的，之後照使用者的更正和複核的結果改過。19.7 是驗收。

它之後不拿掉。日文語言包做好時，內容整批搬進去；這一頁留在站裡當日文底下的一個入口，要不要收掉由使用者決定（19.6）。

前面幾節寫的是站本身，沒有跟著改。遇到日文，以這一節為準：

- 第 2 節的 `public/` 不只有圖示，多了 `trip/ja/index.html`；「沒有任何地方用 localStorage」說的是 `src/`。
- 第 11 節的首頁：日文那一列和今天那張卡標的是「行前八天」，不是「舊頁面」；設定頁沒有日文舊頁面那一格。
- 第 12 節的 precache 多了這一頁。

### 19.1 這一頁是什麼

- 檔案是 `public/trip/ja/index.html`：一個獨立的 HTML，八天的內容、樣式、程式都在這一個檔裡，不載任何外部資源。建置時 `public/` 原樣複製進 `dist/`，不經過打包。
- 它不是 `src/` 的一部分，也不是語言包：沒有 schema，不進 `content/`，不經過回合引擎。站對它只做一件事：給一個連結。
- 正本在本機的 `out/ja-trip/index.html`（不進 git），claude.ai 上還有同一份（只有使用者看得到）。repo 裡這一份是原樣複製的，一個位元組都沒有改。
- `.gitattributes` 把這個檔標成不做換行轉換，所以在哪一種系統上取出來都是同樣的位元組，指紋才對得上。
- 放進站之前，正本照 19.7 的三個發現改過一次（顏色的寫法、不給搜尋引擎收錄、一句台詞），claude.ai 上那一份同時更新；repo 裡沒有出現過改之前的版本。上線之後又換上一版，也在 19.7。
- **不要在 repo 裡改它的內容。** 日文由另一個 agent 逐句校對過，語音的念法用同一個語音合成比對過；要改就三份一起換，校對和比對重做。`scripts/site-pages.test.ts` 記著這一份的指紋（SHA-256），內容一變測試就失敗，失敗的訊息會講這件事。

### 19.2 刻意的例外

這一頁是趕在日文語言包之前放進來的，所以沒有照站的硬規則做。例外只限於這一個檔，`src/` 的規則一條都沒有放寬：

| 站的規則 | 這一頁 |
| --- | --- |
| 儲存只走 `StorageAdapter`（硬規則 3） | 進度存在它自己的 `localStorage`，只用 `ski8` 一個鍵 |
| 語音只走 `speech/tts.ts`（硬規則 4） | 自己叫裝置的 `speechSynthesis`，自己挑日文的聲音 |
| 內容與程式分離（硬規則 1） | 內容和程式在同一個檔 |
| 沒有計時器（硬規則 6） | 畫面上沒有計時、倒數、速度。程式裡有一個 `setTimeout`（按了播放三秒還沒出聲，就提醒看看是不是靜音）和一個 `Date.now()`（記存檔的時間），都不量作答 |

兩邊互不相干：

- 這一頁不寫站的資料：不碰 IndexedDB，`localStorage` 只寫 `ski8`。
- 站不讀它的 `localStorage`（`src/` 用不了 localStorage，`scripts/architecture.test.ts` 會擋）。所以站不知道使用者練了沒有，「今天碰過」由使用者自己按。
- 這一頁的進度不在站的匯出檔裡。站的設定（聲音、語速、深淺色）也管不到它：它跟著系統的深淺色，聲音和速度在它自己的首頁調。
- 在 claude.ai 裡它會用那邊的資料庫和聲音；在站裡沒有那些東西，只用上面表裡的兩樣。兩邊的進度不相通。
- 日文語言包做好時，搬進去的內容照站的規則走；獨立的這一頁只要還在，就維持上面的例外。
- 站的 `index.html` 標了不給搜尋引擎收錄（`noindex`），這一頁也標了。這個 repo 是公開的，內容本來就看得到；標了只是不讓搜尋引擎把這一頁列出來。

### 19.3 首頁與設定

哪個語言有站內的頁面，登記在 `src/packs/registry.ts` 的 `SITE_PAGES`（這個檔沒有 zod，首頁直接讀）：語言 → `{ path, label }`。現在只有日文一筆：`trip/ja/index.html`、「行前八天」。

一個語言在首頁開什麼，先後是：語言包 → 站內的頁面 → 使用者貼的舊頁面網址。先後在 `services/today.ts` 的 `outsidePack` 決定：

- 站內的頁面優先於舊頁面：有站內頁面的語言，首頁拿到的 `oldPage` 就是沒有。
- 語言包優先於站內的頁面：日文語言包登記之後，首頁那天的按鈕自動改走語言包，`SITE_PAGES` 的那一筆不用動。

下面寫的是現在（日文還沒有語言包）的樣子。

- **今天排到日文**（`Home.tsx` 的 `TodayCard`）：標籤寫「行前八天」，一顆主要的按鈕「開行前八天」，說明那一句跟著改。
  - 在同一個視窗開，不加 `target`。加到主畫面的 app 有自己的一份儲存和離線快取，和瀏覽器的不相通；開新視窗可能跳到瀏覽器那一邊，進度接不上，離線也打不開。
  - 今天還沒碰過時，按鈕下面直接有「記成今天碰過」，不等按過「開」：離開站再回來，畫面是重新載入的，記不得剛剛按過。碰過了就寫「今天碰過了」。
- **「這週」底下日文那一列**（`LangRowView`）連到同一頁、同一個視窗，標籤是「行前八天」。排到別的語言的日子從這一列開。
- **網址**是 `import.meta.env.BASE_URL` 加登記的路徑，不寫死。連到 `index.html` 這個檔，不連到資料夾：開發用的伺服器不會替 `public/` 底下的資料夾接上 `index.html`（實測，`/trip/ja/` 回的是站自己的首頁）。寫明檔名，開發、預覽、GitHub Pages、離線快取四個地方都是同一個結果。
- **回來**：這一頁的首頁右上角、和「第 N 天做完了」的畫面，有「回語言練習」，連到上兩層（`../../`）。所以它要放在站的根底下剛好兩層，測試會驗。加到主畫面的 app 沒有瀏覽器的上一頁按鈕，回站靠的就是這個連結。它是程式畫的；程式還沒跑、或在這台裝置上跑不起來時，`#app` 裡本來就有一個寫死的「回語言練習」，指到同一個地方。這一頁哪天換了層數，兩個要一起改。
- **設定頁**（`HomeSetting`）：日文沒有「舊頁面」那一格，改成一行字說明首頁直接開站裡的行前八天。貼了也用不到的格子留著，反而像是有用。之前存的日文網址不動，還在設定和匯出檔裡；存過的話，那一行說明後面有一個連結開得到它（開新分頁）。

德文的日子、英文和西文的舊頁面（照舊開新分頁、按過才出現「記成今天碰過」）都不變。首頁仍然只有一顆主要的按鈕。（這一句後來改了，見第 21 節：英文和西文也不等按過「開」；德文、法文的日子最下面多一行「記成今天碰過」。主要的按鈕還是只有一顆。）

### 19.4 PWA

- 這一頁在 precache 裡（`globPatterns` 本來就收 html）。站更新到這一版時它就跟著存進裝置，之後沒有網路也打得開；內容變了，precache 的版本記號跟著變，照站原本的方式更新。
- `navigateFallbackDenylist` 多一條 `<base>trip/`。Service Worker 遇到 precache 對不到的導覽，會回站的 `index.html`；這一條讓 `trip/` 底下的網址（例如後面帶了參數）改去問網路，不會被換成站的首頁。
- 更新的時機不動（`src/app/pwa.ts`）。這一頁自己不註冊 Service Worker，也不套用更新：停在這一頁時出了新版，回到站才會套用。
- **建置的最後一步看的是建出來的東西**（`npm run check:dist`，`scripts/check-dist.ts`）：登記的每一頁原樣在 `dist/`、在 `sw.js` 的 precache 清單裡、它的資料夾在 denylist 裡。少一樣建置就失敗，部署不會出去。這些從設定檔的文字看不出來：實測把 `globPatterns` 改窄，那一頁會悄悄從離線快取裡不見，而其他的測試照樣全過。

### 19.5 測試，和驗不了的

- `src/packs/registry.test.ts`（node）：登記表本身。登記的都是首頁列得出來的語言；路徑相對於站的根、寫到檔名、不帶斜線開頭。
- `src/app/services/today.test.ts`（node）：首頁開什麼的先後。有語言包就走語言包，即使站裡還留著它的頁面；沒有語言包才開站內的頁面；都沒有才看貼的舊頁面。
- `scripts/site-pages.test.ts`（node）。這個檔是 node 的型別環境，import 不了登記表（會把畫面的程式一起帶進來），所以登記的路徑是從原始碼讀的：
  - 登記表和檔案對得上：登記的每一頁都在 `public/`；`public/` 裡的每一個 html 都有登記。只留一邊，這一條會失敗。
  - 這一頁原樣：指紋對得上。
  - 這一頁守的線：沒有任何 `http://`、`https://`，也沒有會去抓東西的寫法（`src=`、`<link>`、`fetch` 等）；只用 `ski8` 這個鍵，不碰 IndexedDB、cookie、快取；介面文字沒有「落後」「逾期」這類字；碰到時間的只有 19.2 表裡的那兩處；標了 `noindex`；不用舊一點的 iPhone 讀不懂的寫法（顏色的 `light-dark()`、regex 的往回看）。
  - 把這一頁的程式跑起來（假的 DOM，沒有 claude.ai 的東西、沒有進度、沒有語音）：
    - 首頁畫得出第 1 天和「回語言練習」，而且從登記的位置算回去剛好是站的根。
    - 把第 1 天的四步從頭按到完：做完的畫面有「回語言練習」，整天下來 `localStorage` 只寫了 `ski8`。
    - 出狀況的時候回得來：`#app` 裡寫死的連結和程式畫的指到同一個地方；存的進度壞掉時照樣畫得出第 1 天，載入時什麼都不寫；首頁畫到一半出錯時有一句話和回站的連結。
    - 沒有聲音時的提示，在站裡不叫人改用別的瀏覽器（那邊的進度和離線快取是另一份）。
    - 八天的排法：八天各幾步、各幾張卡，沒有空的步驟；每一句至少出現在三個不同的日子；要說的和要聽的每一句在第 7 或第 8 天都會再出現；每段對話至少兩天；八天聽到 48 個不同的數字；每個漢字都有標音。
  - `vite.config.ts`：precache 收 html、沒有排除 `trip/`，`navigateFallbackDenylist` 有 `trip/`。
  - 建置結果的那個檢查本身（用假的建置結果試）：都在就沒有問題；不在 precache、資料夾不在 denylist、和 `public/` 的不一樣、沒有檔、沒有 `sw.js`，各擋得下來。
- `src/app/screens/Home.test.tsx`：今天是日文時按鈕的文字、連結的位置（跟著 `BASE_URL`）、沒有 `target`、「記成今天碰過」直接看得到而且記得成；日文那一列的連結；貼了日文舊頁面也還是開站內的頁面；排到德文的日子和原本一樣；英文、西文照舊。`Settings.test.tsx`：日文那一格不在、說明在、存著的網址沒有被動到，而且說明裡的連結開得到它。
- 驗不了的：內建瀏覽器註冊不了 Service Worker，也不會真的發聲。所以「沒有網路也打得開」「加到主畫面的 app 裡是不是留在同一個視窗」「這一頁的聲音」只能在手機上看（19.7）。

### 19.6 日文語言包做好時

行前八天不拿掉（第 14 節第 31 點）。到時候：

1. 這一頁的內容（要說的、對方會說的、標示、對話、數字）整批搬進日文語言包，當「旅行」那一組，照樣排複習。搬進去的照站的規則走：進度走 `StorageAdapter`，聲音走 `speech/tts.ts`。
2. 首頁排到日文的那天，按鈕走語言包。先後本來就是語言包在前（19.3），登記語言包之後自動如此。
3. 獨立的這一頁留在站裡，改從日文首頁進，下一趟出發前可以再走一遍。登記語言包的同一次改動裡要把這個入口加上：語言包一登記，首頁那一列就連到日文首頁，設定頁那一行說明也跟著不見，這一頁會沒有地方進得去。
4. 獨立的這一頁要不要收掉，等語言包裡已經有同樣的東西（八天的排法、現場用），而且使用者看過同意之後才決定。在那之前兩個並存。
5. 使用者同意收掉的話，才拿掉這些：
   - `SITE_PAGES` 的那一筆和 `public/trip/ja/`。要一起，`scripts/site-pages.test.ts` 會擋只留一邊的。
   - 那個測試檔裡只管這一頁的那一組測試。
   - 沒有別的站內頁面的話：`vite.config.ts` 的 `navigateFallbackDenylist` 裡 `trip/` 那一條，以及首頁、設定頁、`services/today.ts` 裡跟 `SITE_PAGES` 有關的分支和測試；這一節開頭列的那幾句補充也跟著不用了。
6. 使用者裝置上 `localStorage` 的 `ski8` 是那一頁的進度，兩個並存的時候照用。搬內容時要不要把這份進度帶進語言包，到時候問使用者。

### 19.7 驗收

**寫的時候驗過的**（2027-01-01）：

- 驗收指令全過，輸出有個資檢查那一行（清單 8 項）；`TZ=UTC` 再跑一次測試也過。測試從 1138 條變成 1184 條。
- repo 裡這一頁和正本逐位元組相同，`dist/` 裡的那一份也相同。第一次上線的那一版是 60,480 位元組（SHA-256 開頭 `41f23363`）；現在這一版是 61,712 位元組（開頭 `be493584`）。
- 建置結果：precache 從 20 個檔變 21 個，多的就是 `trip/ja/index.html`；不回站首頁的清單是 `content/` 和 `trip/`。用 Pages 的子路徑（`/LanguageLearning/`）再建一次，這兩條和首頁的連結都帶著子路徑。
- 把關鍵的地方各弄壞一次，共 53 項（首頁和開什麼的先後 10 項、設定頁 3 項、登記表 3 項、Service Worker 的設定 3 項、建置結果的檢查 3 項、行前頁本身 29 項、檔案和登記表不一致 2 項），測試每一項都抓得到。第一輪有兩項沒抓到（複習的間隔被改短、第 7 天漏掉一天的句子）：原本「至少三天」「第 7 或第 8 天出現」的條件太寬，加上「每天幾張卡」之後抓得到。
- Service Worker：內建瀏覽器註冊不了，所以另外用 Node 把建置出來的 `sw.js` 和 workbox 跑起來，只有快取、fetch、事件是假的。裝好之後斷網：
  - `trip/ja/index.html` 回的是行前八天，和原檔逐位元組相同；站的根回的是站的首頁。
  - `trip/` 底下 precache 對不到的網址（帶了別的參數、資料夾少了斜線）不處理，不會被換成站的首頁。
  - 沒有任何請求送出去。
  - 對照組是拿掉這次改動的 Service Worker，也就是線上現在那一版的行為：`trip/` 底下每個網址都被換成站的首頁。
  - 這不是瀏覽器；手機上還是要看。
- 在內建瀏覽器走過一遍（手機尺寸、乾淨的資料、用 Pages 的子路徑建好的站）：
  - 把今天那一格點成日文：首頁是「今天：日文」，標「行前八天」，一顆「開行前八天」，下面是「記成今天碰過」。
  - 按「開行前八天」：同一個分頁開到 `…/trip/ja/index.html`，分頁沒有變多。做完第 1 天的第一步，`localStorage` 只多了 `ski8`，站的資料庫沒有被碰。
  - 按「回語言練習」回到站的首頁，「記成今天碰過」還在；按下去之後寫「今天碰過了」，這週那一格和日文那一列跟著更新。
  - 從日文那一列再開一次：同一個分頁，那一頁接在第 2 步。按瀏覽器的上一頁也回得來。
  - 把今天那一格改回德文：三步和原本一樣。中間經過西文時，照舊是「到設定貼上舊頁面的網址」。
  - 設定頁只有英文、西文兩格，下面一行「日文不用貼」。
  - 主控台只有 Service Worker 註冊不了的那一條。
  - 這一遍用的是那一頁修正之前的版本（見下面）。換上修正後的版本之後，重跑了全部的測試（包含把第 1 天整天走完的那一條），並且在淺色、深色各看了一次那一頁的首頁：按鈕的底色和字都對。
- 走的時候改掉的一個地方：說明那一句原本開頭多寫了「日文」，在 375 寬的手機上會折出只有兩個字的第二行。標題已經寫了是哪個語言，所以拿掉，現在 360 寬以上是一行。

**接進站的時候發現、第一次 push 之前改掉的三件事。** 都在那一頁本身，由管正本的那一邊改，三份一起換；現在各有一條測試守著（19.5）：

- 顏色原本用 `light-dark()`，iOS 17.5 以前不認得，主要的按鈕會變成白底白字。改成每一版都認得的寫法。
- 沒有標不給搜尋引擎收錄。加上了，和站的首頁一樣。
- 問使用者要不要公開時，漏了一句也算比較個人的台詞（第 14 節第 31 點）。換成一般的說法，念法重新比對過。

**另一個 agent 的複核**（2027-01-01；沒看過這份改動，自己跑測試，也把建出來的 Service Worker 跑起來試）。五個改到的程式檔沒有找到會出錯的地方；德文、英文、西文的路、匯出匯入、儲存的格式都沒有變。它指出、照著改的：

| 問題 | 改成 |
| --- | --- |
| 「沒有網路也打得開」只檢查了設定檔的文字，建出來的 Service Worker 沒有人看 | 建置的最後一步多一個檢查（19.4） |
| 存過的日文舊頁面網址收起來之後，從站裡開不到 | 設定頁那一行說明後面加一個連結 |
| 在會轉換換行的系統上，那一頁的指紋會對不起來 | `.gitattributes` 標成不轉換 |
| 兩處斷言其實沒有驗到東西；「只有一顆主要的按鈕」只看了今天那張卡 | 改成真的比對；改成看整個首頁 |
| 設定檔的檢查要陣列寫在同一行，排版一換就失敗 | 換行排也讀得到 |

沒有照改的：

- 第 2、11、12 節沒有各加一行指到這一節。補充只列在這一節的開頭，前面的段落不動，之後合併別的分支比較不會撞在一起。
- 那一頁本身的兩點當時沒有動，交給管正本的那一邊：存的進度壞掉時首頁畫不出來，也就沒有回站的連結；沒有聲音時的提示會叫人改用瀏覽器開，那邊的進度和離線快取是另一份。上線之後換上的那一版改掉了（見下面）。

**部署**（2027-01-01）：PR #11 合併成 `a1ea9a2`。GitHub 上的驗證、測試、建置、發佈都成功。部署後抓線上的站核對過：

- 線上的 `trip/ja/index.html` 和 `main` 上的檔逐位元組相同。網址寫到資料夾也回得到它；少了最後那個斜線的會被轉過去。
- 線上的 `sw.js`：precache 有這一頁（共 21 個檔），版本記號對得上；不回站首頁的清單裡有 `trip/`。
- 線上的程式是 `a1ea9a2`；`content/de` 的 13 個檔和 `main` 一字不差，這次合併沒有動到內容。

**上線之後換上的一版**（2027-01-01）。那一頁的正本照複核留下的那兩點又改了一次，claude.ai 上那一份同時更新；repo 裡原樣換上，指紋跟著換。改了四處：

- 讀進度時只收認得的形狀：壞掉的那一塊當作沒有，其他照留。原本存的進度壞掉會整頁空白。
- 首頁畫不出來時，顯示一句話和「回語言練習」，什麼都不寫。
- `#app` 裡本來就放一個寫死的「回語言練習」：程式在這台裝置上跑不起來時看得到，畫面一畫出來就蓋掉。
- 沒有聲音時的提示，在站裡不再叫人改用別的瀏覽器。

四處各有一條測試（19.5）。換上之後重跑了整套驗收、弄壞檢查和離線的檢查；在瀏覽器裡淺色、深色各看了一次，也把程式弄壞看過那個寫死的連結。

這一版隨 PR #12 合併成 `5ddc449`，部署成功。部署後再抓線上的站核對：`trip/ja/index.html` 是 61,712 位元組，和 `main` 上的檔逐位元組相同；`sw.js` 的 precache 裡是這一版；程式是 `5ddc449`；`content/de` 的 13 個檔沒有變。

**在手機上看過的**（2027-01-01）。內建瀏覽器註冊不了 Service Worker，也不會真的發聲，所以第二次部署之後請使用者在手機上看下面五項。回覆是「都正常」，沒有回報問題（沒有逐項回報）。留著給之後改到這些地方時對照：

- 把今天那一格點成日文，首頁的按鈕開得到行前八天，而且還在同一個 app 裡。
- 按「試聽」有聲音。
- 「回語言練習」回得來。
- 開飛航模式，再從首頁按一次，照樣打得開。
- 德文的進度、週表、設定都還在。

請使用者看的時候一併說明了：站裡這一份的進度和 claude.ai 上那一份不相通，在那邊做過的天數，到站裡要從「八天」的清單點到要做的那一天。

## 20. 法文進站與共用零件：範圍、設計、驗收

對回 LEARNING.md 的「轉移」和第三節：每個語言都是同一顆按鈕、同樣三步，三步的內容照那個語言的主模式排。決定的經過在第 14 節第 32 到 35 點；背後的研究在本機的 `out/languages-design.md`（不進 git），這一節用的是它的建議 26（法文的三步）和建議 30（共用零件）。

20.1 到 20.10 是動手之前寫的（2027-01-01）。使用者當天回答了 20.9 的四題、確認照這樣寫，之後才寫程式；照回答改過的只有 20.7 的語言清單和 20.9。20.11 是驗收。站做好之後的樣子寫在第 2 到 13 節。

### 20.1 範圍

| | |
| --- | --- |
| 做 | 法文是站上的一個語言：週表排得到，首頁那顆按鈕進去走三步（複習、聽讀、去看） |
| 做 | 之後英文、日文、德文也要用的共用零件（20.3）：先播音再作答的練習、站外的那一步、語言包照主模式排三步、複習的題數由內容決定 |
| 做 | 點字註解認得法文的縮寫（`j'ai`、`l'ami`、`qu'est-ce`） |
| 做 | 法文第一批 6 個單元，全部原創（20.8） |
| 做 | 首頁只列週表上排到的語言，其他的收在「其他語言」裡（20.7；使用者回答西文那一題時要的） |
| 不做 | 英文和日文進站、看表演之前的四週準備、進度同步、「這週的句子」、每個說話者一個聲音（20.10） |

德文的每一步都不變。能不改的地方不改：資料庫的版本、匯出檔的版本、內容格式的版本都維持原樣（20.7）。

### 20.2 法文的三步

法文的目標是看懂、聽懂，所以整個語言沒有一個要打字的地方，也不要求開口。

| 步 | 做什麼 | 依據（LEARNING.md） |
| --- | --- | --- |
| ① 複習 | 聽一句，想意思。聲音先出來，畫面上沒有字；按「看答案」才看到法文、中文、口語實際的樣子；自己按「聽懂了」或「沒聽懂」。一次最多 12 題，新的一次最多 2 題 | 提取（先想再看）、間隔 |
| ② 聽讀 | 這個單元的那一段對話。第一次：先讀三到五句很簡單的法文大意 → 不看字聽一遍 → 用中文說說大意 → 讀（點字看註解）→ 再聽一遍 | 可理解輸入 |
| ③ 去看 | 開一段站外的影片，回來按「看了」。這個單元沒有連結時，是一句說明（例如重看正在追的那一部的三到五分鐘） | 轉移：真正的量來自本來就在看的東西 |

- **同一段在不同的日子遇到三次**，規則不變（`core/reading.ts`），但法文都不用開口：

  | 第幾次 | 德文（不變） | 法文 |
  | --- | --- | --- |
  | 第一次 | 聽 → 說說大意 → 讀 → 再聽 | 讀大意 → 聽 → 說說大意 → 讀 → 再聽 |
  | 第二次（隔天以後） | 只聽；是對話就接「你來說」 | 只聽 |
  | 第三次（再過 6 天以上） | 重述 | 不看字再聽一遍 → 說說大意 → 打開原文對照 |

- 「說說大意」一直都是用中文說，站不錄音、不批改；法文沿用。
- 第三步每一次去看的是同一段影片，畫面上的提示不一樣：第一次開中文或英文字幕，第二次開法文字幕，第三次先不看字幕。依據是設計稿查到的：同一段看兩次比一次好，幾次之間換字幕設定比每次都一樣好（這一條只讀到摘要）。
- 小句子照名單的順序進來，不等那個單元的對話聽過。一週兩天法文的話，一週最多新增 4 個，和「一週一個單元、每個單元三四個」對得上。
- 只做第一步也算一天，照舊。第一天還沒有到期的題，第一步出的就是 2 題新的。

### 20.3 共用零件

四個，都不寫死在法文裡。

**一、先播音再作答的練習。** 之後要用的有日文（對方說的話）、英文（聽得懂就好的字）、德文（數字和時間）。

- 新的共用內容型態 `phrase`（小句子），schema 在 `src/content/schema/shared.ts`：`{ id: "ph001", type: "phrase", text, zh, say?, spoken?, from? }`，加上共通欄位（`note` 在看答案時顯示）。
  - `text` 是念出來、也是看答案時顯示的那一句。只是一個說法、單獨聽不出意思的（il y a、est-ce que），寫成一句很短的話，用 `note` 指出要認的是哪一段。
  - `say`：合成語音照 `text` 念不好時，另外寫要念的字。
  - `spoken`：口語裡實際聽到的樣子，一句中文說明。
  - `from`：出自哪一篇文章。
- 練習放在 `src/packs/shared/`（`listen.logic.ts` 加 `listen.view.tsx`），用法是 `listenDrill({ id: 'fr.listen', label: '聽懂' })`：語言包給 id 和名字，其他都共用。
- 它是自評的練習（`selfRated`），狀態記在 `read` 那一軸（接收：聽得懂、看得懂）。德文的練習全在 `say` 那一軸，兩邊的狀態互不相干。
- `DrillLogic.input` 多一種 `tap`（只用按的，不用鍵盤）。`say(q, 'prompt')` 第一次真的用上：回傳的不是空的，就表示這一題的題目是聲音。
- 聲音由引擎播，練習不碰語音（硬規則 4）：
  - 練習的畫面有一顆「▶ 聽」，按了通知引擎（`onListen`），引擎在同一個點擊裡 `speakNow()`。
  - 按完「聽懂了」或「沒聽懂」，引擎在同一個點擊裡接著播下一題的聲音。所以一輪的第一題要自己按「▶ 聽」（iOS 每次載入後的第一句一定要在點擊裡），之後每一題是聲音先出來。
  - 題目的聲音不看「答完念一次正解」那個開關：它是題目，不是正解。
  - 這台裝置沒有這個語言的語音時，畫面說明，照樣可以按「看答案」用看的。
- 結算頁、新題第一次不算、只重測錯題、標弱標會，全部照現有的規則。

**二、站外的那一步。** 之後日文的站外課程也用。

- 文章多一個可以不寫的欄位 `out: { title, url?, how? }`：要看什麼、連結、一句怎麼看。`pack.json` 也可以寫一個 `out`，給沒有自己寫的文章用。
- 連結只收 `https://` 開頭的，而且主機要列在 `pack.json` 的 `out.hosts` 裡：公開的內容只連官方的來源，清單寫在內容裡，`validate:content` 會擋清單外的。
- 做完記在那一天那一筆讀聽紀錄上：`{ day, stage, out: true }`，和「說了」（`said`）同一個做法。它不是作答紀錄。
- 畫面是檢視 `OutStep`（`src/views/TextPath.tsx`）：先是「開影片」，開過之後主要的按鈕換成「看了」；沒有連結就只有說明和「看了」。站不知道實際看了沒有，和「說了」一樣是自己按的。

**三、語言包照主模式排三步。** `mainMode` 原本只是一個欄位，沒有任何地方用它。

- 新的純函式 `pathPlan(mainMode)`（`src/core/path.ts`）：

  | `mainMode` | 複習先顧哪一軸 | 聽讀那一篇要不要開口 | 第三步 |
  | --- | --- | --- | --- |
  | `type`、`speak`（德文是 `type`） | `say` | 要（你來說、重述） | 說一句 |
  | `listen`、`read`（法文是 `listen`） | `read` | 不用 | 去看一段 |

- 「複習先顧哪一軸」：同一個項目有兩種出法時（之後英文的「說出口」和「聽得懂」），今天的複習出主模式那一軸的。只有一種出法的照舊。
- 用到它的地方：今天的複習取題（`services/round.ts`）、三步的名字和按鈕（`core/daily.ts`、首頁）、今天這一篇的小步驟（`views/textpath.logic.ts`）、第三步的畫面（`screens/Today.tsx`）。
- 德文為什麼不變：德文是 `type`，表上那一列就是現在的行為；德文每一種內容只有一個練習，也都在 `say` 那一軸，所以取題的結果、連亂數抽出來的順序都一樣。現有的測試不改就要全過。
- 文章前面的大意不看主模式，看內容：文章有寫 `intro` 才有那一步。德文的文章沒有寫，所以沒有。

**四、複習的題數由內容決定。** `pack.json` 多一個可以不寫的 `review: { size, newPerRound }`。沒寫就是現在的 10 和 3；法文寫 12 和 2。

### 20.4 內容格式多了什麼

都是可以不寫的欄位，所以德文的內容一個字都不用改，內容格式的版本（`schemaVersion`）維持 1。

| 在哪裡 | 欄位 | 用途 |
| --- | --- | --- |
| 新型態 `phrase` | 見 20.3 | 先播音再作答的題目 |
| 文章 | `intro: [{ text, zh, note? }]`，最多 5 行 | 那一段前面的大意 |
| 文章 | `out: { title, url?, how? }` | 站外的那一步 |
| 文章的一行 | `spoken` | 口語實際的樣子（一句中文說明）。點那一行的字時，顯示在整句中文下面 |
| 文章的一行、大意的一行 | `say` | 合成語音照 `text` 念不對時，另外寫要念的字（整行）。畫面上還是 `text`。寫程式途中查語音時加的（20.6） |
| 基礎字表 | `lemma` | 註解上顯示的原形（le café、s'appeler）。沒寫就用 `text` |
| 基礎字表 | `alike` | 和哪個英文字長得像。註解會提醒念法不一樣，旁邊可以單獨聽這個字 |
| `pack.json` | `review`、`out`（含 `hosts`） | 見 20.3 |

法文的註解因此寫得出三樣東西：中文意思（行的 `zh`、字表的 `zh`）、口語實際的樣子（行和小句子的 `spoken`）、和英文長得像的字（字表的 `alike`）。

法文的內容檔：`content/fr/pack.json`、`phrases.json`（`ph`）、`texts.json`（`tx`）、`words.json`（`wd`）。沒有週計畫、文法卡、錯誤模式、句子庫。驗證在 `src/packs/fr/schema.ts`，登記在 `src/packs/schema.ts`。

### 20.5 點字註解：法文的縮寫

現在的切字把 `j'ai`、`l'ami`、`qu'est-ce`、`dis-moi` 各當成一個字（中間可以有撇號和連字號）。不處理的話，法文的每一個縮寫都對不到詞條，會被當成新字。

- 切字不變，畫面上還是一個字、點一下。變的是怎麼查（`core/gloss.ts`）：
  1. 先拿整個字去查。`aujourd'hui`、`peut-être`、`qu'est-ce` 這種字表有收的，就是一筆。
  2. 查不到，而且這個語言開了「拆開查」，才在撇號和連字號的地方拆開，一段一段查：`j'ai` → `j'`（je）、`ai`（avoir）；`dis-moi` → `dis`、`moi`。註解照順序列出每一段。
  3. 每一段都對得到才算對到；有一段對不到，就是這一篇的新字，照舊要在那一行的 `note` 寫意思。
- 「拆開查」是語言包開的（`LangPack.glossRules`）。德文沒有開，所以德文的 `geht's`、`U-Bahn` 查到的和原本一模一樣。
- `j'`、`l'`、`qu'`、`n'`、`d'`、`c'`、`s'`、`m'`、`t'` 這些縮寫的字形由法文的詞條自己加（`src/packs/fr/lexicon.logic.ts`）：字表裡有 je、le、que、ne 那一筆就好，不用另外寫。
- 這個字算是誰（點字紀錄的鍵）：拆開的字取第一段不是縮寫的那一段（`j'ai` 算 avoir，`l'ami` 算 ami）。
- 校對時發現拆開查會多列一筆：`T'es` 列出 tu 和 te，`s'il` 先列 se 才是 si。所以這幾個常見的縮寫（`t'es`、`t'as`、`t'inquiète`、`s'il`）字表各收一筆整個字的詞條。
- 法文沒有名詞、動詞的題庫，所以法文的字表名詞和動詞都收，動詞的變位寫在 `forms`。它是「點得到註解的字」的清單，不是「已經會的字」的清單，所以**法文的文章清單先不標可理解度**（語言包可以關）：還在初級，沒辦法先假設哪些字會。點字紀錄照記，之後要標再開。

### 20.6 語音

- 法文的語系是 `fr-FR`。
- 預設的聲音照名字挑。蘋果裝置的清單照字母排，法文最前面是 Eddy、Flo、Grandma、Grandpa、Rocko、Sandy、Shelley 這一組很機械的聲音（2027-01-01 在開發的 Mac 上列出來看的；站外那一頁日文一開始就是因此選錯）。
  - 偏好：下載過的高品質聲音（名字裡有 Premium、Enhanced）先，再來 Audrey、Aurélie、Marie、Thomas，其他平台的 Denise、Google français。（一開始把 Jacques 也列進來，以為它是人聲；它其實是法文（法國）那一組機械聲裡的一個，見 21.3，已經拿掉。）
  - 迴避：上面那一組，加上 Reed。偏好的都沒有時，挑第一個不在迴避名單裡的。
- 聲音可以在設定頁自己換：設定頁會多一列法文的聲音和試聽。
- 合成語音念的是字面上的樣子，口語的省略它念不出來。所以省略寫在註解裡（`spoken`），真人的聲音靠第三步去聽。
- 德文的語音線索不動。
- **語音把字念成什麼，寫內容時逐行查過**（2027-01-01）。我們聽不到聲音，做法是用開發的 Mac 上的 `say` 把那一行和幾個「故意照念法拼的版本」各合成一次，比聲音檔：取樣完全一樣就是同一個念法，不一樣的再比距離。用的是三個聲音：Thomas（法國）、Amélie（加拿大）這兩個人聲，加上 Jacques（法國；後來才知道它是那一組機械聲裡的一個，使用者不會聽到它，多查一個沒有壞處）。蘋果的手機上也有這幾個名字的聲音，但同名的聲音念出來是不是和電腦上完全一樣，這裡沒辦法確認。
  - **句尾的 plus 靠不住。** `Y en a plus.`（沒有了）三個聲音都念出 s，聽起來是「還有更多」，意思相反。寫成完整的 `Il n'y en a plus.` 放在句尾，Thomas 和 Amélie 還是念出 s，所以補 ne 躲不掉；`J'en veux plus.`、`Je travaille plus.` 也各有聲音念成另一個意思。做法是那一行另外寫念法：`say` 把 plus 寫成 plu，三個聲音都念對。之後句尾有 plus 的行一律寫 `say`（內容的測試會擋漏掉的）。
  - `Mon chef était pas content.` 的 content，Jacques 念成動詞的念法。加一個字變成 `pas très content` 之後三個聲音都念對，所以改的是句子，沒有另外寫念法。
  - **`Est-ce qu'il y a un bus ?`**（est-ce qu' 後面接母音）：Thomas 把句首的 Est 念成「este」，Jacques 多念一個音節，只有 Amélie 念對。沒縮寫的 `Est-ce que…` 三個聲音都對。那一行和它的小句子另外寫念法：`Esse qu'il…`，三個聲音都念對。
  - **拼出來的 `dix-neuf`**：Thomas、Jacques 念成「disse-neuf」，應該是「dize-neuf」。意思不會錯，但聽到的不是標準的念法。那三行另外寫念法，把它寫成數字 `19`：三個聲音念數字都是對的那一種。整行一起比的時候，放在句首的那一處比不出來（後半句的韻律把差別蓋掉了）；校對的 agent 改成只比那個數字所在的那一小段聲音，四個位置、三個聲音的比值都在 1.95 以上。
  - **`bus` 單獨念**時 Thomas、Amélie 少掉 s；放在句子裡三個聲音都對。單獨念只發生在註解旁邊「聽這個字」的按鈕（標了 `alike` 的字才有），所以 bus 不標 `alike`，改成一句說明。會被單獨念的 50 個字形都比過，只有這一個錯。
  - 後面三項是第二輪校對的 agent 查到的，我先前把它們寫成「念對」：當時查的是沒縮寫的 est-ce que、句子裡的 bus，dix-neuf 用的對照組分不出 s 和 z。重測之後才改。
  - 念對的（查過，不用處理）：句中的 `il n'y a plus de…`、`c'est plus rapide`（不念 s）、`en plus`（念 s）；`œufs`、`T'es`、`T'as`、`T'inquiète`、`monsieur`、`gentil`、`chef`、`euros`、`Bof`、`trop`、`d'habitude`、`Allô`、`vingt heures`、`cinq minutes`、`tout le monde`、人名 Hugo、Léa、Emma、Paul；`ils …-ent` 的動詞字尾不念；母音前的 `est` 連音念對。`?`、`!` 前面的不換行空白不影響念法。
  - 不算錯、但和真人不一樣的：`Y a` 三個聲音都念成兩個音節（i-a），真人講快時是一個音節；不會念成字母，意思不會錯，沒有處理。
  - 沒查到的：手機上的聲音是不是和 Mac 上同名的聲音念得一樣；下載的高品質聲音（Premium、Enhanced）；Android 和其他瀏覽器的聲音。所以部署之後要在手機上聽那幾句（20.11）。
  - 之後寫內容要留意的字和檢查的方法寫在 CONTENT.md「法文」。

### 20.7 語言清單、週表、使用者的資料

- `LANG_IDS` 加上 `fr`。首頁列語言的順序改成有語言包的在前：德文、法文、英文、日文、西文。
- 週表點一格的順序跟著是：德文、法文、英文、日文、西文、彈性。彈性日照舊是德文複習。
- 西文先停，但留在站上（第 14 節第 33、36 點）：週表照樣點得到，設定頁照樣有它的舊頁面那一格。
- （這一條上線之後改掉了：使用者看過，不要語言那幾列跟著週表變長變短。現在是一排固定五個小格，見第 21 節。以下是當時的做法。）**首頁只列現在主要的語言**（使用者要的：不要太亂）。「主要的」＝週表上排到的語言；週表上有彈性日（或還沒設定的日子）時，加上彈性日預設的德文。其他的語言收在下面的「其他語言」裡，點了才展開，每一列和原本一樣（幾天沒碰、今天碰過、連到語言首頁或舊頁面）。
  - 不另外存「哪些是主要的」：週表本來就是使用者說「我現在在練什麼」的地方，改週表，首頁就跟著變。
  - 今天是哪個語言一定在主要的那幾列裡，因為它就是從週表來的。
  - 五個語言都排到的話，就沒有「其他語言」那一行。
  - 日文那一列照第 19 節連到站裡的「行前八天」，不管它是列在上面還是收在「其他語言」裡；一個語言在首頁開什麼的先後不變（語言包 → 站裡的獨立頁 → 貼的舊頁面網址），法文有語言包，走第一條。一整週都排日文的話，上面只列日文，德文和法文在「其他語言」裡。
- **手機上的資料原樣沿用：**
  - IndexedDB 不加 store、不加索引，版本維持 1。法文的紀錄用的是同樣的鍵（語言在鍵的最前面）。
  - 多的只有兩樣可以不寫的東西：讀聽紀錄的 `out: true`；設定裡的 `voices.fr`。
  - 匯出檔的版本維持 2，沒有要轉的欄位。新版匯出的檔如果有法文的紀錄，還沒更新的舊版會說內容不對，而不是請使用者更新；站會自己更新，所以不為這個改版本。
  - 不公開的那一包格式不變，版本維持 1。法文沒有不公開的教材，站只替德文去問雲端，和現在一樣。
- 更新到一半（程式是舊的、內容是新的）不會壞：`content/de` 沒有用到任何新欄位；`content/fr` 舊版的程式根本不會去載。

### 20.8 內容：第一批 6 個單元

| 單元 | 主題 | 對話 | 小句子 | 配的影片（都是「Super Easy French」系列） |
| --- | --- | --- | --- | --- |
| 1 `tx001` | 打招呼和寒暄 | 11 行、74 個字 | Ça va ?、Quoi de neuf ?、Je sais pas.、Je dois y aller. | 199：French Greetings Every Beginner Should Learn |
| 2 `tx002` | 在咖啡館 | 12 行、70 個字 | Je vais prendre un café.、Y en a plus.、Ça marche.、Ça fait combien ? | 75：How to Order Coffee in a French Café |
| 3 `tx003` | 約時間 | 9 行、63 個字 | Tu fais quoi samedi ?、Pas de souci.、Ça te va ?、Du coup, à samedi ! | 175：Slow French Conversation: Making Plans |
| 4 `tx004` | 問路 | 8 行、63 個字 | Je cherche la gare.、C'est pas loin.、Est-ce qu'il y a un bus ?、Je vous en prie. | 147：French for Beginners: Asking & Giving Directions |
| 5 `tx005` | 在家吃什麼 | 10 行、76 個字 | J'ai faim.、On mange quoi ce soir ?、Y a quoi dans le frigo ?、Ça m'est égal. | 172：Making French Pancakes in Slow French |
| 6 `tx006` | 抱怨和安慰 | 11 行、80 個字 | J'en ai marre.、C'est pas grave.、T'inquiète pas.、On y va ! | 59：Feeling bad and recovering |

- 合計：6 篇對話、24 個小句子、字表 199 筆（其中 42 筆標了和英文長得像，12 筆的說明寫了和英文那個字意思哪裡不一樣）。對話和大意裡的每一個字都點得到註解，沒有留新字。另外寫念法（`say`）的有 7 處：句尾的 plus（單元二第 5 行和它的小句子）、est-ce qu'il（單元四第 5 行和它的小句子）、dix-neuf（單元三的大意第 3 句和第 3、4 行）（20.6）。
- 人物：Hugo 和 Léa 是朋友（單元一、三、六）；「在家吃什麼」是另一對，Paul 和 Emma；咖啡館和問路是不認識的人。
- 影片是 2027-01-01 從 Easy French 頻道自己的「Super Easy French - French for beginners」播放清單挑的，再用 YouTube 公開的查詢網址逐一查過標題和上傳的頻道：前五支在 Easy French 自己的頻道，第六支在它所屬的 Easy Languages 頻道。**我沒有看影片的內容**；「慢速、附法文和英文字幕」是頻道自己的說明。TV5MONDE 和 RFI 的網站從開發的電腦打不開，所以沒有用它們的。

- 一個單元是一篇文章（`tx001` 到 `tx006`）：三到五句大意、一段 60 到 80 個字的日常對話（A1 到 A2）、每行中文、註解、一個「去看」；加上三四個要進複習的小句子。
- 對話照口語寫：否定常常沒有 ne（`Je sais pas.`）、用 on 不用 nous、`t'as`、`y a`。完整的寫法和講快時的樣子寫在那一行的 `spoken`。合成語音念得出這種寫法。
- 全部自己寫。不放任何影片字幕、歌詞、節目單或教材的原文；站外的東西只放連結。人物用編的名字。
- 標點照法文的習慣：`?`、`!`、`:`、`;` 前面是不換行的空白。`validate:content` 會擋寫成一般空白的，不然問號會自己掉到下一行。
- 檢查會擋的：對話超過 90 個字；沒有大意，或大意不是三到五行；新字（字表對不到、拆開也對不到的）超過 5 個；新字那一行沒有 `note`；小句子超過 8 個字，或不在核心名單裡；「去看」的連結不是 https，或主機不在清單上。
- 校對三層，和德文一樣：
  1. 自動檢查（上面那些，加上 schema 與跨檔檢查）。
  2. 另一個沒看過草稿的 agent 逐行挑法文、中文、註解、字表的錯，改完才填 `checkedOn`。這一批做了兩輪，經過寫在 20.11。
  3. 會法文的人抽看。使用者還沒有人選（第 14 節「還沒定」）。
- 「去看」的每一個連結，我只查得到標題和上傳的頻道，看不到影片的內容。所以只放上傳者自己頻道的，程度照頻道自己的說明；使用者看了覺得不合適就換。打不開、查不到的不放。
- 內容新增的速度跟著用量走（LEARNING.md「習慣」）：先 6 個單元，用過再加。
- 下一批（看表演之前的四週準備）放得進來：一個單元可以帶站外的連結（`out`）和生字（行的 `note`、字表），原文不放進站。

### 20.9 使用者決定的

寫程式之前問了一輪（2027-01-01），四題的回答和其他選項記在第 14 節第 36 點：

- 西文留著；首頁重新排成只列現在主要的語言（20.7）。
- 「去看」的連結：我挑 YouTube 上給學法文的人看的短片，一個單元一支。
- 全部做完一次上線。
- 法文的三步照 20.2 寫。

### 20.10 這次不做

- 英文和日文進站；看表演之前的四週準備；進度同步；「這週的句子」。
- **每個說話者一個聲音。** 程式不大（連播和每行的播音多帶一個說話者，設定多一個聲音），但效果要靠裝置上有第二個自然的聲音：蘋果裝置預設的法文（法國）自然聲音只有一兩個，第二個很容易落到加拿大腔或那一組機械聲，而開發用的瀏覽器不發聲，沒辦法先聽。留到英文那一批：英文的自然聲音多，到時候一起做、一起在手機上聽。
- 法文的文章清單標可理解度（20.5）。
- 小句子等那個單元聽過才進複習：現在是照名單的順序進來。
- 設定頁把機械聲排到後面或標出來：預設挑對就好，清單照裝置給的順序。（後來做了：使用者要每個語言都是人聲，第 21 節。）
- 法文的文法卡、句子庫、錯誤模式、週計畫：法文不練產出，用不到。

### 20.11 驗收

2027-01-01 部署（PR #14，合併成 `a1cfac1`），使用者當天在手機上看過，回覆「手機上正常」。下面是寫的時候試過的、部署之後核對的、請使用者在手機上看的，和使用者看過之後說的。

**寫程式時試過的**（2027-01-01）：

- 驗收指令全過（把 `main` 合進來之後是 75 個測試檔、1374 題）。整套測試另外在 UTC、美西、太平洋最東邊三個時區各跑一遍。
- **德文的測試沒有為了讓它過而改。** 動到的舊測試只有「列舉語言」的那幾個：週表多一格法文、首頁是五個語言、設定頁多一列法文的聲音、內容檢查裡拿 `fr` 當「不認得的語言」的地方換成別的，以及 `speakOptions` 多帶名字的線索。
- **另一個 agent 複核程式**（沒有參與寫的；它不改檔，只回報）。它把線上那一版和新版各放一份，同一批測試在兩邊各跑一次、比輸出：
  - 德文今天的複習取的題和順序：64 組隨機狀態 × 12 種網址 × 2 個亂數種子，共 1,536 輪、14,248 題，完全一樣。答完、重測錯題、結算頁改標之後存下來的內容也一樣。
  - 今天的路 240 組隨機紀錄、選今天那一篇 3,000 組、點字註解和可理解度 1,819 個字：一樣。
  - 首頁、回合、今天的路、文章四種模式（每個字都點）、語言首頁、設定頁德文的部分：畫面的 HTML 一樣。
  - 差別只有預期中的：首頁語言列、週表下一格是法文、設定頁多一列，還有「還沒存預設聲音時」念的聲音從清單第一個換成照名字挑的那一個。
  - 資料：`src/storage/` 只動了測試檔；帶法文紀錄的匯出、覆蓋匯入、合併匯入一筆不少；線上那一版做的匯出檔新版讀得進來。
  - 語音：在瀏覽器裡把發聲換成記錄用的，每一次都是在點擊的同步呼叫裡；進結算頁、重測的第一題不出聲。
  - 它找到九件事，都在法文這一邊，修了八件：
    1. 讀的畫面上，法文標點前面的不換行空白沒有跟著字，Safari 可能把問號單獨換到下一行（第 11 節）。Chromium 不會這樣斷，所以開發時看不到；**要在手機上看**。
    2. 「哪一段沒有註解」從字串裡刪，會把 laisse-la 寫成 isse-la。改成照段比。
    3. 彎的撇號只處理了一半（整個字先查的那一步沒換）。法文的內容檢查本來就擋彎撇號，所以內容沒中。
    4. `va-t'en`、`a-t-il` 拆不好。內容沒有這種字，先不做，寫在 CONTENT.md。
    5. 沒有語音時聽懂題照樣寫「聽到了什麼？」；瀏覽器不能念時沒有說明。
    6. 內容檢查擋不到：一輪 0 題新的、沒有字的小句子、重複的小句子、短句上寫錯的 `say`。
    7. 聽懂題上面那一塊只設了最小高度，說明寫長了按鈕會移位。改成寫死的高度。
    8. 共用的聽懂畫面把「聽懂」寫死，之後日文用會顯示錯的名字。
    9. 少了兩條測試（進結算頁不出聲、重測第一題不自己出聲），補上。
  - 它沒查到的：手機上真的發聲、Safari 的換行、真的 IndexedDB（用的是假的和記憶體版）、Service Worker 更新、雲端（只讀了程式）。
- **語音把每一行念成什麼**：逐行用三個聲音查過，查到的和做法在 20.6。
- **內容的校對**：
  - 第一輪：另一個沒看過草稿的 agent 逐行讀完 6 個單元、24 個小句子、字表每一筆（當時 191 筆）。列了錯的 7 項、不自然或會誤導的 13 項、可以更好的 22 項。
    - 錯的：語音把「沒有了」念成相反的意思（它獨立測到的，和我查到的一樣）；兩個單元的大意和對話對不上（順序、內容）；Allô 說成只用在接電話；三個假朋友的說明會誤導，另外漏標了 pain、travail；四行口語的省略沒有說明。
    - 不自然的：先把東西遞出去才問能不能刷卡；已經說了不遠又問遠不遠；說在等朋友的人自己先走；把 Qu'est-ce que 說成「書面的寫法」；幾句中文是照字面譯的；`T'es` 拆開會多列一筆不相干的 te。
    - 全部改了。沒採用的是五項可改可不改的（把所有長得像英文、意思不同的字都標出來等）。問路那個單元的後半重寫，「在家吃什麼」換了一對人名。
    - 它的報告也指出我自己寫的檢查漏抓了那四行省略；`scripts/lib/content-fr.test.ts` 因此補強（句首的 Y a、`t'es`／`t'as`、完整的那一句裡要看得到 ne）。
  - 第二輪：改完之後，再一個沒看過的 agent 從頭逐行讀（大意 28 句、對話 61 行、小句子 24 句、字表 199 筆），另外用三個聲音比了 163 組「行×容易念錯的字」和 50 個會被單獨念的字形。
    - 法文和中文沒有找到寫錯或譯錯的；大意和對話都對得上；每一個省略都在那一行有說明；每個字都查得到註解。
    - 找到的都在語音和說明：兩個聲音把 `Est-ce qu'il` 念錯；`bus` 單獨念少掉 s；拼出來的 `dix-neuf` 念成「disse-neuf」；兩個假朋友的說明沒說英文那個字的意思；`à vingt heures` 寫成「在八點」。另外有十幾項可以更好的說明和中文。
    - 語音的三項我自己用三個聲音重測，都重現了，才改（20.6）。其他的照它的建議改了；沒採用的是四項可改可不改的（`Y a` 的念法不動、其他同形字只標了 retard 等）。
    - 改完請同一個 agent 複查改過的地方：每一項都對，沒有新造成的錯；另外寫念法的 7 處三個聲音都念對；每個字都還查得到註解。它另外提的兩處用字也改了。之後才替每一筆填 `checkedOn`。
  - 第三層（會法文的人）沒有做，使用者還沒有人選。
- **手機上的資料會不會被動到**：在內建瀏覽器用線上那一版（`9eaa92e`）的正式版放進 48 筆資料（每題的狀態含畢業的、有人稱紀錄的、內容已經拿掉的課本句；作答紀錄；回合；有疑問；週計畫、四篇的讀聽紀錄、點字紀錄；四個語言的今天碰過；週表、那一句、三個舊頁面的網址、聲音、語速、深色；上次匯出、舊頁面的累計、裝置專用的資料）。同一個網址換成新版之後：
  - 資料庫版本還是 1。
  - 把首頁、德文首頁、今天的複習、今天這一篇、文章清單、法文首頁都打開過，48 筆逐筆比對（含巢狀的內容）完全一樣。
  - 再打開設定頁，唯一變的一筆是設定裡的聲音：多了法文的預設（`Thomas`），德文的 `Anna` 還在。
  - 首頁照原本排的那一天、那一句話、深色模式；週表七格沒變；語言列出的是週表排到的四個，法文在「其他語言」裡。
  - 這一項是在後面那幾處修改之前做的；之後沒有再動儲存，複核的 agent 另外比過存下來的內容。
- **在內建瀏覽器用手機尺寸走過一遍**（乾淨的資料、開發伺服器；全部改完之後又走了一次，合併 `main` 之後看了首頁）：把週五點成法文 → 首頁「今天：法文」、三步是複習 2 題、聽讀一篇、去看一段，語言列出德文和法文、其他三個收著 → 複習第一題沒有字，只有「▶ 聽」和「看答案」→ 按聽、看答案（各念一次，用的是 Thomas）、按聽懂了 → 下一題的聲音自己出來 → 沒聽懂的新題在最後再問一次 → 結算頁（進來時沒有出聲）→ 今天這一篇：先讀大意（5 句）、先聽一遍（11 行都遮住）、說說大意、讀一遍（點 `T'es` 是一筆「tu es 的口語縮寫」，點 `J'attends` 列出 `J'` 和 `attends` 兩段和「像英文的 attend」，下面是口語的說明）、再聽一遍 → 去看一段：連結是配的那一支、開新分頁 → 按「看了」→ 結束畫面，首頁三步都做完。排到德文的那一天還是「聽、讀、再聽」四步。
  - 走的時候發現按完「聽懂了」連點兩下會把下一題翻開，改成固定的版面（第 7 節）。
  - 聽懂題的版面量過：寬 375 和 320，看答案前後「聽」和「沒聽懂／聽懂了」在同一個高度；塞一段很長的說明進去，上面那一塊還是 208px、在裡面捲，按鈕沒動。現在的 24 句在寬 360 以上最高 156px，寬 320 是 177px。
  - 另外寫念法的那一行：按播放時交給語音的是 `…y en a plu.`，畫面上是 `…y en a plus.`。
  - 六支影片的連結用 YouTube 公開的查詢網址再查了一次，標題和上傳的頻道和站上寫的一樣。
- **和「日文行前八天進站」那一批合在一起**（它先上線，這一批後來把 `main` 合進來）：兩邊都改了首頁、`services/today.ts`、語言的登記表和這份文件。合完之後整套驗收重跑；首頁的測試兩邊的都留著，另外加了兩條看合起來的樣子（日文收在「其他語言」裡時那一列照樣開行前八天；一整週都排日文時今天那張卡和那一列都開它）。`public/trip/ja/index.html` 沒有動，它的指紋測試照過。
- 首頁一開始要載的程式從 48.3 KB 變 51.2 KB（gzip）。法文語言包是另外一塊（1.7 KB），打開法文才載。德文那一塊的程式大小幾乎一樣；練習共用的樣式拆成自己的一小塊，德文和法文都載它。
- 內建瀏覽器不發聲、註冊不了 Service Worker，所以聲音、離線、更新要在手機上看。

**部署**（2027-01-01）：

- GitHub 上的驗證、測試、建置、發佈都成功。
- 部署後抓線上的站核對過：
  - 程式是 `a1cfac1`（設定頁最下面的版本也是）。
  - 法文的四個內容檔、德文的 `pack.json` 和字表，和 repo 裡的一個位元組都不差。線上的法文是 24 個小句子、6 篇、字表 199 筆，另外寫念法的 7 處都在，每一筆都有 `checkedOn`。
  - 行前八天那一頁和 repo 裡的一樣，指紋沒有變。
  - 離線快取的清單裡有法文那一塊程式和行前八天那一頁。
- 在內建瀏覽器開線上的站看過：法文的語言首頁；「問路」那一篇是 8 行，第 5 行畫面上是 `Est-ce qu'il y a un bus ?`，按播放交給語音的是另外寫的念法，問號和前面的字在同一組裡；設定頁有法文的聲音那一列。
- 內建瀏覽器不發聲、註冊不了 Service Worker，所以下面十項是請使用者在手機上看的。

**部署之後請使用者在手機上看的**（內建瀏覽器驗不了的）：

1. 設定頁最下面的版本換成新的；原本的進度都還在：德文到期的題、讀過的文章、週表、登入的課堂對話。
2. **法文的聲音。** 設定頁「法文的聲音」按試聽：是不是自然的人聲。不是的話在那一格換一個（清單裡 Thomas 是人聲；Eddy、Flo、Grandma 那一組是機械聲，Jacques 也是那一組的。這一項原本寫 Jacques 是自然的，寫錯了，見 21.3）。
3. 首頁把某一天點成法文：寫「今天：法文」，語言只列週表排到的，其他的在「其他語言」裡。
4. 複習：第一題按「▶ 聽」有聲音、畫面上沒有字；看答案時再念一次；按完「聽懂了」，下一題的聲音自己出來。答案還在念的時候就按「聽懂了」，下一題有沒有照樣出聲。
5. 聽讀：大意和對話每一行播得出來；「聽一遍」連播時標出念到哪一行；點字有註解。
6. **另外寫念法的那幾句**，手機上的聲音可能和 Mac 上的不一樣，要聽一下：
   - 「在咖啡館」第 5 行（Ah non, désolé, y en a plus.）和小句子「Y en a plus.」：最後一個字是「plu」，後面沒有 s 的聲音。
   - 「問路」第 5 行和小句子「Est-ce qu'il y a un bus ?」：開頭是「ès-kil」，不是「est」加一個停頓。
   - 「約時間」第 3、4 行的 dix-neuf heures：聽起來是「diz-neuf」，不是「dis-neuf」。
   - 有不對的就告訴我是哪一句、設定頁選的是哪個聲音，要換寫法。
7. 讀的時候，結尾是問號或驚嘆號的行：問號有沒有自己掉到下一行的最前面。
8. 去看：「開影片」開得到那一支 YouTube；回來按「看了」，首頁三個點都滿。影片的內容合不合適（我只查了標題和頻道）。
9. 排到德文的那一天和原本一樣：三步，第三步是說一句。
10. 有網路時打開過法文之後，開飛航模式，法文的複習和聽讀走得完。

**手機驗收**（2027-01-01）：

- 使用者在手機上看過之後回覆「手機上正常」，沒有回報問題，也沒有逐項回報。所以上面十項裡哪幾項實際看過，這裡不知道；第 6 項（另外寫念法的那幾句）和第 7 項（問號會不會自己掉到下一行）沒有個別的答覆。
- 法文的聲音：「人聲很好欸」。
- 同一次提了幾件要改的事：
  - 「其他語言也要人聲呀」：別的語言的聲音也要是自然的人聲。
  - 「首頁太醜 爾且語言列表會一直變長變短」：首頁的樣子要重做。列表會變長變短是這一批的做法造成的：語言那幾列照週表決定列哪幾個（20.7），所以每點一次週表，列表的長度就跟著變，下面的週表也跟著上下移。
  - 「其他語言也可以找網路的好資源呀 法文資源好像出現在每一頁欸也怪怪？」：站外的資源別的語言也要有；法文每一篇文章的最下面都有一塊「這一篇配的站外影片」，看起來像每一頁都出現同一樣東西。
  - 英文要分成幾種不同的類型。這是英文進站那一批的事，不在這一批。
- 這幾件事怎麼改還沒定，另外一批處理；定了之後記在第 14 節。

## 21. 首頁重做、站外資源集中、聲音：設計

法文上線之後使用者看了手機提的三件事（第 14 節第 38 到 40 點）。這一節寫怎麼做；做好之後第 2 到 13 節跟著改，這裡寫的是為什麼和驗收。

### 21.1 首頁：一張週表，一排語言小格

（2027-01-02 之後：三步改成一步一列，語言改成一個語言一列、排到這週的上面，見第 25 節。下面是當時的設計。沒有變的：點了什麼都不會讓別的東西移位、語言永遠五個而且不看週表、「今天碰過」只在今天那張卡上記。）

由上到下三塊。點了什麼都不會讓別的東西移位：會換字的地方，換的都是一樣高的東西。

1. **今天**：今天是哪個語言、三步、一顆主要的按鈕。
   - 三步固定一排三格。每一格的字都短到 320 寬的手機上也只有一行（沒有題可出寫「沒有到期」）；做完的那一格塗色，前面的號碼換成勾。
   - 內容還沒載入時，三步那一排的位置先留著：每次回首頁，下面的東西不會往下跳一下。
   - 最下面是「記成今天碰過」（見第 3 點）。
2. **這週**：原本的「這週」和「週表」合成一張。七格，每一格寫星期幾、那天排的語言（德、法、英、日、西，彈性日寫「彈」），那天碰過就塗色。今天那一格有框。下面永遠是一行字：「這週碰了幾天、聽讀幾篇、弱變會幾個」。
   - 平常這七格不能按。右上角「改週表」按了才進入修改：每一格變成按鈕，點一下換成下一個語言（順序照舊），每一下馬上存；下面那一行換成怎麼改；再按「改好了」回來。
   - **修改的時候，今天那張卡停在進入修改前的樣子**（不能按，顏色淡一點），按「改好了」才換。今天是哪個語言一換，那張卡的高度就不一樣；跟著換的話，正在點的那七格會往上或往下跑。
   - 週表整張還沒設定、這週也還沒有任何紀錄時（剛開始用的裝置），下面那一行請使用者按「改週表」。已經有紀錄就照樣寫數字。
3. **語言**：一排五個小格，永遠是德文、法文、英文、日文、西文這個順序。每一格是一個連結：有語言包的到語言首頁；日文開站裡的行前八天（第 19 節，同一個視窗）；其他的開貼過的舊頁面（新分頁），沒貼就到設定。
   - 格子裡兩行：語言的名字；下面一行小字，有語言包的寫上次碰是幾天前（「3 天前」；今天碰過就寫「今天碰過」），沒有語言包的寫它開的是什麼（行前八天、舊頁面）。今天碰過的那一格塗色。這一行最多四個中文字的寬度：一格在 320 寬的手機上只有 45px 左右。
   - 每一列一顆的「今天碰過」拿掉了。**只在今天那張卡上記，記的是今天這個語言，每個語言都記得到**：有語言包的語言是「開始」下面安靜的一行字（上課、在對話裡練的那天沒開站，也算一天；今天的複習做完了就不出現），還沒有語言包的是一顆按鈕。按了之後換成一樣高的一行。不是今天的語言當天記不了（使用者選這個排法時知道的代價，第 14 節第 38 點）。

不再用的：`LangRow.main`、`scheduledLangs()`、「其他語言」那一組。

### 21.2 站外的資源

- 文章頁最下面那一塊「這一篇配的站外影片」拿掉。每個單元配的影片照舊在今天的路第三步「去看一段」出現。
- 每個語言的首頁多一區「網路上的資源」，放在最下面：
  - 這個語言的文章有配影片的，列成一組「每個單元配的影片」（單元的名字加影片的名字）。
  - `pack.json` 新增可以不寫的 `resources: { hosts, items: [{ title, url, note? }] }`：這個語言其他值得看的網站或頻道。
  - 都是連結，開新分頁，整列都按得到。站不記錄點了沒有。
  - 為了列每個單元配的影片，語言首頁會載文章；載不到時當成沒有影片，那一頁照樣開得起來。
- 只連官方的來源（製作的人自己的網站或頻道）；主機要列在 `resources.hosts`，`validate:content` 會擋清單外的，和 `out.hosts` 同一個做法。放之前要實際打得開、看得到是誰的；這台電腦打不開的不放。
  - 檢查放在共用的入口（`scripts/lib/content-fs.ts` 的 `packResourceIssues`），每個語言都查，不靠各語言的驗證器記得叫。測試把 repo 裡的 `content/` 複製一份、改壞、照 `npm run validate:content` 走的那條路跑一次，每個語言資料夾都試。
  - 另外擋：帶帳號或埠號的網址（換一個埠就是另一個網站）、同一頁的不同寫法（主機的大小寫、最後多一個斜線、`#` 後面的）、只有空白的名字或說明。
- 德文先加一份，法文加頻道本身。英文、日文進站時各自加。

### 21.3 聲音

- **機械聲的名單是共用的**（`src/speech/tts.ts` 的 `ROBOTIC_VOICES`），每個語言挑聲音時都避開，不用各自在語言包再列一次。名單是用開發的 Mac 上每個聲音的系統識別碼對出來的（`AVSpeechSynthesisVoice.speechVoices()`；識別碼的前段就是它屬於哪一家）：
  - 每個語言都有的那一組（`com.apple.eloquence.…`）：Eddy、Flo、Grandma、Grandpa、Reed、Rocko、Sandy、Shelley。**法文（法國）沒有 Reed，那個位置是 Jacques**，所以 Jacques 也是機械聲。法文進站時把它當成人聲、放進偏好名單（有 Thomas 的裝置不會選到它），是英文進站那個 session 查識別碼時發現的；已經從偏好名單拿掉、放進這一份。
  - 英文（美國）另外有 19 個（`com.apple.speech.synthesis.voice.…`）：舊的合成聲音 Fred、Junior、Kathy、Ralph，和 15 個搞笑的聲音（Albert、Bad News、Bahh、Bells…）。只避開那八個的話，美式英文照字母排第一個挑到的是 Albert。英文還沒進站，先放進共用的名單。
  - 人聲（`com.apple.voice.compact.…`）在這台 Mac 上：德文只有 Anna，法文只有 Thomas（法國）和 Amélie（加拿大），日文只有 Kyoko。
  - 照名字的開頭比，後面不能再接字母（Florence、Morgan 不算）。識別碼裡有 `com.apple.eloquence` 的也算，名字沒列到的也擋得到；識別碼就是名字的瀏覽器照名字判斷。舊一點的系統上人聲的識別碼也是 `com.apple.speech.synthesis.voice` 開頭，所以不拿那一段來判斷。
- **在 Safari 的引擎上實測**（2027-01-01，開發的 Mac：用系統的 WebKit 開一個空白頁，列 `speechSynthesis.getVoices()`）：
  - 網頁拿到的 `voiceURI` 就是系統的識別碼（`com.apple.voice.compact.de-DE.Anna`），所以可以拿它判斷是哪一家、哪一級。
  - **這一版的 WebKit 根本不把機械聲那一組列給網頁**：68 個聲音裡沒有一個是 `com.apple.eloquence` 的；德文只有 Anna，法文只有 Thomas 和 Amélie。列出 Eddy、Flo 那一組的是內建瀏覽器（Chromium）。
  - 所以使用者的手機如果是同一代的系統，德文聽起來不像人聲就不是「選到機械聲」，而是內建的 Anna 一般版本身的音質；那要在手機下載品質比較高的版本才會更好。手機是哪一版的系統、存著的是哪一個聲音，這裡不知道，所以兩種情況都處理。
- **品質好的優先**（`voiceGrade`）：先看識別碼中間那一段（premium、enhanced、compact、super-compact），看不出來才看名字。名字裡那幾個字是照系統的語言顯示的，每一版的叫法不一樣（蘋果繁體中文的說明叫「提高品質」），只看名字會認不出來。使用者自己下載的那兩級，就算偏好名單沒列到也比內建的先。上面兩級的識別碼是照蘋果文件的寫法：這台 Mac 沒有下載那種聲音，沒辦法對。
- **站挑的預設，和使用者自己選的，分開看**（`app/services/speech.ts`）：
  - 使用者在這台裝置的設定頁自己選的：站不動它。記在只屬於這台裝置的一筆紀錄（`voiceChosen`）。
  - 站挑的預設：只會換成更好的（機械聲換成人聲、別的地區換成對的地區、內建的換成下載的高品質版本）。每次要念之前都看一次，不是只看一次。
  - 站挑的時候只存人聲；這個語言一時只看得到機械聲，就這一次照念、不存。存著的聲音一時不在清單上不蓋掉它。手機上聲音的清單有時晚到、有時不完整，這兩條是為了不會因為那一次就卡在機械聲上。
  - 原本寫的是「存成機械聲的預設自動換掉，只做一次」。複核時發現三個洞：換過一次之後清單有一次不完整，又會存成機械聲，而且不再修；第一次挑完使用者當場自己選，會被換回去一次；覆蓋匯入舊備份帶進來的機械聲不會修。改成上面這樣之後三個都沒有了（21.7）。
- **設定頁**：
  - 選單顯示的是現在會用的那一個，所以看到的永遠是按試聽會聽到的。
  - 機械聲排到後面，名字後面標「（機械聲）」。現在用的是機械聲時多一行說明：清單裡沒標的是人聲；一個都沒有的話，要到手機的設定裡下載這個語言的聲音，站沒辦法替使用者下載。
  - 有語言用的是內建的一般版本時，語音那一塊最下面有一行收著的「想要更自然的聲音？」：寫是哪幾個語言、到手機的哪裡下載。路徑照蘋果繁體中文的使用手冊寫（2027-01-01 查的）：新的系統是「設定」>「輔助使用」>「閱讀與朗讀」>「聲音」，iOS 18 以前那一層叫「語音內容」。下載好之後，站挑的預設會自己換過去；使用者自己選過的要回設定頁選。
- 這些都驗不到使用者的手機：這裡的瀏覽器不發聲，清單也和手機不一樣。部署之後請使用者到設定頁看德文選的是哪一個、按試聽。

### 21.4 內容：兩個語言的資源

放之前每一個都從開發的電腦實際打開過，看頁面自己寫的標題和說明（2027-01-01）：

| 語言 | 資源 | 頁面自己說的 |
| --- | --- | --- |
| 德文 | Nicos Weg（德國之聲 `learngerman.dw.com`） | 給初學者的影片課程，A1，有文法說明 |
| 德文 | Easy German（YouTube 頻道） | 真實的對話加字幕 |
| 德文 | tagesschau in Einfacher Sprache（`www.tagesschau.de`） | 只有標題：用簡單的德文播的 tagesschau |
| 德文 | Langsam gesprochene Nachrichten（德國之聲） | 慢速念的新聞，程度 B2，附文字和聲音 |
| 法文 | Super Easy French（Easy French 頻道的播放清單） | 給初學者的系列；六個單元配的影片出自這裡 |
| 法文 | Easy French（YouTube 頻道） | 在巴黎等地的街上訪問路人 |
| 法文 | alice ayel（YouTube 頻道） | 幫人自然地學會法文 |
| 法文 | Journal en français facile（法國國際廣播電台 `francaisfacile.rfi.fr`） | 週一到週五的新聞節目，網站上有逐字稿 |

- 我看的是頁面的標題和說明，沒有看裡面的內容。`note` 只寫來源自己說的。
- 歌德學院（`www.goethe.de`）和 TV5MONDE 的學法文網站從開發的電腦打不開（403），所以沒有放。TV5MONDE 隔天打得開，放進去了；法文這一份也在那一天改過順序、換掉一項（22.7）。

### 21.5 驗收

寫的時候試過的（2027-01-01 到 01-02；複核之後用最後的程式重新跑、重新量過，寫的是最後那一次的結果）：

- 驗收指令全過；整套測試另外在 UTC 和換日線另一邊的時區各跑一遍。
- 在內建瀏覽器用五種手機寬度量過位置（320、360、375、390、430；每一種都是重新載入之後量）：
  - 按「改週表」、連點十二下（今天那一格六下，繞一圈；另一格六下）、按「改好了」：今天那張卡、「改週表」那顆按鈕、七格、七格下面那一行、語言那一排，位置和大小一個數字都沒變。週表整張還沒設定的時候進入修改也一樣（複核時量到原本七格會上移 93px）。
  - 三步那一排都是 34px 高，一行。把最長的幾種字放進去量過：「複習 12 題」「沒有到期」「去看一段」，320、360、375 都是一行。
  - 語言小格下面那一行都在格子裡：「123 天前」「今天碰過」「行前八天」，320 寬也放得下。
  - 離開首頁再回來：週表那張卡的位置從頭到尾沒變（複核時量到原本內容載入後會往下跳 44px）。
  - 按「記成今天碰過」前後：有語言包的那一行、還沒有語言包的那顆按鈕，換成的那一行都在同一個位置、一樣高，下面沒有動。
  - 有語言包的語言那一行只有字那麼寬（211px），高 44px，離上面的「開始」10px；它左右空白的地方按下去不會記。記了沒有辦法取消，所以不讓旁邊也按得到。
  - 改了今天那一格再按「改好了」：今天那張卡換成新的語言，高度差幾個 px，下面跟著動這一次。
- 語言首頁「網路上的資源」：法文四個連結和六支單元的影片，每一列從左上、右邊中間、下緣三個點按下去都是那一列的連結；都開新分頁。文章頁的最下面不再有影片那一塊。
- 聲音：
  - 自動化測試，加上在內建瀏覽器用真的資料庫走過兩條路：在設定頁自己選機械聲，再開一輪複習，選的還在；把「自己選的」那一筆拿掉（等於以前存下來的機械聲），再開一輪複習，換成 Anna。
  - 用系統的 WebKit 列過網頁看得到的聲音（21.3）。
  - 這裡的瀏覽器不發聲，聲音的清單也和手機不一樣：實際聽起來怎樣驗不到。

**部署**（2027-01-02）：PR 15 合併成 `bfbab80`；部署那一次（`53169663292`）建置和部署都成功。線上核對：

- 首頁載入的腳本裡是 `bfbab80`，設定頁寫的版本是 `0.1.0 (bfbab80)`。
- `content/de` 的 `pack.json`、`words.json`、`texts.json` 和 `content/fr` 的四個檔，抓下來和 repo 逐位元一樣。
- 行前八天那一頁和 repo 一樣（SHA-256 沒變），`sw.js` 的離線清單裡有它。
- 離線清單上的檔都抓下來找過：新的都在（`voiceChosen`、「記成今天碰過」、「想要更自然的聲音」、「網路上的資源」），拿掉的不在（`voiceRepair`、「天沒碰」）。
- 在內建瀏覽器用 375 寬開線上的站：
  - 首頁三塊，一個畫面放得下。進入「改週表」、把今天那一格點一圈、按「改好了」：位置沒有變，修改時今天那張卡停住、不能按。
  - 法文語言首頁四個連結和六支影片，文章頁沒有影片那一塊；德文語言首頁四個連結。
  - 設定頁的聲音選單（德文是 Anna，法文是 Thomas），和那一行收著的「想要更自然的聲音？」。
  - 那個瀏覽器裡原本有上一版留下的資料（11 筆作答、11 題的狀態、1 輪、聲音的設定）：換成這一版、走完上面這些之後，筆數和設定都和原本一樣。
- 內建瀏覽器不能註冊 Service Worker，也不發聲：離線、更新提示、聲音都要在手機上看。

部署之後請使用者在手機上看的：

1. 首頁的樣子；按「改週表」改幾格，包含今天那一格：七格和語言那一排有沒有跟著動。今天那張卡這時候會變淡，按「改好了」才換。
2. 設定頁「德文的聲音」現在選的是哪一個、名字後面有沒有標「機械聲」；按試聽是不是人聲。
3. 設定頁語音那一塊最下面有沒有「想要更自然的聲音？」。覺得德文不夠自然的話，照它寫的到手機下載品質比較高的德文聲音，再回設定頁看清單裡有沒有、站有沒有自己換過去。蘋果那一頁實際叫什麼、那一級叫什麼，也請看一眼和說明寫的一不一樣。
4. 德文的複習和文章念出來是不是人聲。
5. 德文和法文的語言首頁最下面「網路上的資源」，連結打得開。
6. 法文的文章頁最下面沒有影片那一塊；每天第三步「去看一段」照舊。
7. 今天那張卡最下面有一行「在別的地方練過了？記成今天碰過」。按了會真的記一筆，站裡沒有取消；不想記的那天只要看它在不在。
8. 原本的進度都還在。

**結果**（2027-01-02）：問的是「首頁和德文的聲音，手機上也正常嗎」，使用者回覆「也正常」。沒有逐項回報。

- 德文的聲音現在使用者聽起來是正常的。當初為什麼不像人聲（設定裡存成了機械聲，還是內建的一般版本身的音質），沒有問到，所以不知道是這一批的哪一個修法起的作用。
- 其他幾項（資源的連結、法文文章頁、進度還在）這個回覆沒有一項一項說。

### 21.6 這次不做

- 行前八天那一頁的聲音（它自己挑，不歸站管；要改得三份一起換，第 19 節）。
- 英文、西文舊頁面的聲音（不在站裡）。
- 英文進站（另外一批；使用者說英文要分成幾種類型）。
- 首頁的配色和字型不換：改的是排法。使用者看過還覺得醜再說。

### 21.7 獨立複核之後改的

寫完之後請另一個 agent 複核（只給它程式和這一節，不給結論）。它看的是第一次寫完的那一筆：用線上那一版放進資料、再換成這一版，逐筆比過資料庫，沒有找到會弄壞或弄丟資料的地方。它找到的、和怎麼處理的：

| 它找到的 | 處理 |
| --- | --- |
| 改週表時改到今天那一格，今天那張卡的高度跟著變，七格和語言那一排會上下跑 51 到 66px，連點會點空 | 修改的時候今天那張卡停住（21.1） |
| 「今天碰過」能記的地方比問使用者時寫的少：德文、法文的日子沒有地方記；英文、西文要先按過「開舊頁面」 | 今天那張卡上每個語言都記得到（21.1） |
| 聲音「只修一次」：修過之後清單有一次不完整，又存成機械聲，不再修 | 改成分開看「站挑的」和「自己選的」（21.3） |
| 第一次挑完使用者當場自己選，會被換回去一次；先記「做過」才寫設定；覆蓋匯入的舊備份不會修 | 同上，三個都跟著沒有了 |
| 存著的是一般版的 Anna 時什麼都不會變；高品質只看名字，系統語言換一種寫法就認不出來 | 內建的會自己換成下載的；品質看識別碼；設定頁加一行說明（21.3） |
| 週表還沒設定時按「改週表」，說明消失，七格上移 93px；內容載入後整頁往下跳 44px；三步在 375 寬折成兩行；語言小格的字在 320、360、375 寬超出格子 | 七格下面固定一行；三步的位置先留著；字改短（21.1、21.5） |
| 「網路上的資源」只有字可以按（一行只有 32px 高） | 整列都按得到 |
| 「改週表」同時換字又標「已按下」；沒有語言包的小格聽不到今天碰過沒有 | 拿掉那個標記；小格的名字把碰過沒有也念出來 |
| 法文的語言首頁要等文章載入，載不到整頁變成錯誤 | 載不到當成沒有影片 |
| 沒有測試保證 `validate:content` 真的會擋 `resources`；幾種擋不到的寫法 | 檢查搬到共用的入口，測試照實際的路跑（21.2） |
| `:has()` 舊一點的 iOS 不認得 | 改用 class |
| 測試：一個迴圈裡的斷言都在畫面更新前跑，永遠成立；四種模式只測了一種；挑聲音的幾種情況沒測 | 都補了。另外把七個修法各自故意改壞一次，確認新的測試每一個都抓得到 |
| 文件：CONTENT.md 新的一節插在法文那一節中間；這一節沒寫「網路上的資源」對回 LEARNING.md 哪一條 | 改了（第 16 節） |

沒有改的：

- 修改週表時七格是按鈕，高 52px、寬只有 32 到 48px（看手機的寬度）。七格要排在一排，寬度就只有這麼多；排成兩排的話平常和修改時不一樣高，又會跳。
- `CLAUDE.md` 那一行還只寫連結的主機要列在 `out.hosts`，沒有提 `resources.hosts`。那個檔是給之後的 session 的規則，要改先問使用者。
- 不是這一批的：`today.ts`（算首頁的那一支）和 `idb.ts` 用到陣列的 `.at(-1)`，iOS 15.4 之前沒有這個方法，那些版本跑到那一行會出錯。沒有那種裝置可以實測；列為之後要做的。

## 22. 看表演之前的五個法文單元：設計與驗收

使用者要去看一場舞蹈表演，想在進場前看得懂編舞家怎麼講這個作品的大意。內容是「教材與學習內容規劃」那個 session 寫的草稿（五個單元），使用者在那一邊同意做成站上的內容、公開放（第 14 節第 41 點）。這一節是把草稿放進站的經過：設計、我定的三件事、驗收。

### 22.1 內容是什麼

- 五個單元 `tx007` 到 `tx011`：兩個編的人物（第一批的 Léa 和 Hugo）要去看一個真實的作品《Contre-nature》。每個單元先用很簡單的法文把官方影片那一集的大意和關鍵的字走過一遍，第三步再去看那一集。最後一個單元是看完之後聊感想。
- 小句子 `ph025` 到 `ph044`，挑的是別的影視也一直會聽到的說法（Ça parle de quoi ?、C'est-à-dire ?、Je comprends pas…、C'était comment ?），不是舞蹈的行話。
- 字表新增 `wd200` 到 `wd288`（89 筆；最後一筆 `c'était` 是校對之後加的）；另外 14 筆第一批的詞條補了說明（它們原本的說明是照第一批的句子寫的，在新的句子裡點了會看到不合用的解釋）。現在一共 11 篇、44 個小句子、字表 288 筆。
- 談到作品的地方只用劇院官網的作品頁和劇院自己上傳的影片上查得到的事；沒有引用字幕、節目單或任何人說的話。作品和編舞家的名字會出現；使用者哪一天、在哪裡看，不寫。
  - 劇院那一頁寫的：編舞家是這家劇院的總監、作品長一個小時、十位表演者是劇院自己的舞團、談的主題。
  - 官方影片的字幕裡的（寫草稿的那個 session 讀的）：也談記憶；有舞者也有馬戲出身的人；旋轉、托舉。
  - 故事裡編的：幾點開始、沒有中場休息、前一晚是最後一次排練。那是兩個人物去看的那一場的安排，不是在說哪一場真的演出。
- 第三步配的五支影片都是劇院自己的頻道上傳的（22.4）。法文首頁「網路上的資源」多一個連結：劇院官網介紹這個作品的那一頁。

### 22.2 由我定的三件事

1. **`order` 是開新單元的順序，可以和檔案的順序不一樣。** 五個準備單元的 `order` 是 4 到 8，第一批還沒開的三個單元（`tx004` 到 `tx006`）挪到 9 到 11。
   - 為什麼要挪：同一篇要隔天以後「只聽」過才開下一篇，法文一週只排到一兩天，一個單元要走一到兩週。照寫的先後接在最後面的話，站會先開第一批剩下的三個單元，準備單元來不及用上。
   - 為什麼不用另一個做法（替那三個單元暫時加 `listOnly`，之後再拿掉）：那樣 repo 裡會留著一件「到某一天要記得做」的事，忘了的話那三個單元永遠不會自己開。改 `order` 之後，準備單元走完站就自己接回那三個單元，沒有要記得的事。
   - 今天的路（`pickToday`）、文章清單、語言首頁列影片本來就是照 `order`，所以程式不用改；改的是測試原本「`order` 要和檔案順序一樣」的那一條。紀錄是照 id 記的，已經開始過的篇不受影響。
2. **核心名單跟著單元開的順序。** `core.ids` 的順序就是新的小句子進來的順序（一輪最多 2 個）。準備單元的 20 個排在第一批前三個單元的 12 個後面、後三個單元的 12 個前面。不這樣排的話，它們要等那 12 個都進來才開始出現。測試改成：名單要照「出自的那一篇的 `order`、同一篇照檔案順序」排。
3. **文章的 `out` 可以寫 `"hint": false`。** 站外那一步，站自己會照第幾次去看換一行提示（先靠字幕看懂、再只看法文字幕、最後不看字幕）。最後一個單元配的是劇院的預告，沒有字幕，那一行就和這一步自己寫的看法打架。寫了 `"hint": false`，站的那一行不顯示，只顯示這一篇自己寫的 `how`（所以這時候 `how` 一定要寫，內容檢查會擋沒寫的）。之後配沒有字幕的影片（預告、歌）都用得到。

### 22.3 校對分幾層

照使用者選的做法（第 14 節第 41 點）：自動檢查、寫的人自查、獨立校對兩輪、語音逐句比對、查字典。前兩層和第一輪獨立校對是寫草稿的那個 session 做的；放進站之後做的在 22.4。

### 22.4 驗收

放進站之後做的（2027-01-02）：

- **驗收指令**全過：79 個測試檔、1453 個測試，建置後的個資檢查和站內頁面檢查也過；整套測試另外在 UTC 和換日線另一邊的時區各跑一遍。
- **站自己的檢查**：`validate:content` 過；`scripts/lib/content-fr.test.ts` 對整批內容的要求都過（每一段對話 60 到 90 個字、大意三到五句、每一個字都點得到註解、省略都有說明、小句子原樣出現在它出自的那一篇）。順序的兩條測試照 22.2 改了。
- **五支影片是誰上傳的**：用 YouTube 公開的查詢網址（oEmbed）逐支查，上傳的都是「Chaillot - Théâtre national de la Danse」這個頻道；劇院官網的作品頁自己就連到其中四支（創作日誌 1 到 4）。另外讀了每一支的影片頁：長度和內容寫的一樣；創作日誌四支都有劇院放的法文和英文字幕，其中兩支另外有一條自動產生的法文字幕（`how` 裡提醒了選哪一條）；預告沒有任何字幕。
- **語音逐句比對**：132 處（每一行、每一句大意、每個小句子裡會念成兩種的字，加上標了像英文、會被單獨念的字形），Thomas 和 Amélie 兩個人聲各一遍。做法和第一批一樣，比的是原句和「只把那個字換成照念法拼的寫法」的聲音；這一次另外只取那個字前後半秒來比。
  - **念錯的一處：編舞家的姓。** `Ouramdane` 兩個聲音都把 am 念成鼻音，聲音和 `Ourandane` 一模一樣。照這個姓的來源，m 是要念出來的。那一行另外寫了念法（`say` 寫 `Ourammdane`）：拿一個確定不是鼻音的寫法和一個確定是鼻音的寫法當尺量過幾種改拼，這一個最靠近不是鼻音的那一邊。**念得像不像本人的念法，這裡沒有錄音可以對，要請使用者在手機上聽。**
  - 第一輪另外有十幾處標成「錯」，查下去是拿來對照的拼法選得不好（`è` 單獨一個字會被念成字母的名字，`jan`、`dan`、`von` 會被當成外來字）。換成真的法文字（`ait`、`gent`、`dans`、`vons`、`faim`）重比，全部是對的。
  - 分不出來的：`magnifique`，Amélie 的比值在 1 上下（Thomas 是對的）。這個字很常見，沒有另外處理。
  - 這一批沒有句尾的 plus、`est-ce qu'` 接母音、拼出來的 `dix-neuf`（第一批查到會念錯的三種）。
- **查字典**（使用者選的那一層；寫草稿的那個 session 查了大部分，剩五條這裡查完）：
  - jamais、fort：法文維基詞典的義項對得上字表寫的意思。
  - place：維基詞典有「座位」「廣場」；「（表演的）一張票」對的是 Larousse 的義項（看表演要付的錢）。
  - ne … que：沒有自己的詞條，在 que 底下（「只有。和 ne 一起用」）。
  - voilà：維基詞典的義項是「指剛剛說的那些」；拿來附和的「Voilà, c'est ça」是這個義項的用法，沒有自己的一條。
- **獨立校對，兩輪裡的第二輪**（第一輪是寫草稿的那個 session 在草稿階段做的）：一個沒看過草稿、也沒看過先前校對紀錄的 agent 逐一看了大意 25 句、對話 49 行、小句子 20 句、新的詞條 88 筆、13 筆改過說明的舊詞條（連同它們在全部十一篇裡被點到的每一處），另外把五篇每個字「點下去列出哪一筆」全部印出來對。
  - 法文沒有找到錯（拼字、重音、性數配合、動詞變位、冠詞、介詞），口語的說法自然；「你／妳」九處全對；每一個省略都有說明，沒有把不是省略的說成省略。
  - **一定要改的一項**：`de` 這一批補的說明把「de la、du＝一些」寫成了通則，同一批的 parler de la mémoire（在講記憶）就是反例。改了。
  - 建議的十一項採用了大部分，連上面那一項共改 19 處。比較要緊的：avant 原本寫「提早」，它是「之前、先」（對話和大意的中文跟著改）；Je connais pas 完整的寫法補上受詞；que 補上接關係子句的用法；comment 補上和英文那個字意思不一樣的提醒；répétition、répéter 的假朋友說明改成兩邊都說；`c'était` 收成一筆；順序調過之後提早出現的 Allez、On y va 補了備註；最後一個單元的說明不再寫「四週」，並補上創作日誌第一集去哪裡找。
  - 改完請同一個 agent 只看改過的地方：19 處都對，和上一輪的檔逐行比，沒有清單以外的變動；改過的舊詞條對第一批用到它們的句子都還合用。它另外提了三個小建議，照它的用字改了（這三處沒有再看一輪）。
  - 沒有照改的：monte 和 montre 容易弄混的提醒、même 的詞類（都不影響畫面）；`Moi aussi.` 和 `Bonne idée !` 它自己判斷不用改。
  - **它查不了的，也是這一批唯一沒有複核過的**：官方影片裡實際說了什麼。字幕的內容它抓不到，我這裡也抓不到。所以每個單元說明裡「聽得出這幾個字就算數」的那幾個字，和「也談記憶」「有馬戲出身的人」，是寫草稿的那個 session 讀字幕寫的，沒有第二個人對過。
  - 法文沒有母語者看過；自然不自然是 AI 的判斷。
- **畫面**（內建瀏覽器，手機寬度）：文章清單和語言首頁的影片清單都照新的順序列；把前三個單元記成走完了，今天的路開的是「去看一場舞」；最後一個單元的站外那一步只有它自己寫的那一句，沒有站的那一行提示；點 c'était、comment 看到的是新的說明，comment 旁邊有單獨聽的按鈕。

**部署**（2027-01-02）：PR 16 合併成 `12f8885`；部署那一次（`53177981402`）建置和部署都成功。線上核對：

- 首頁載入的腳本裡是 `12f8885`，設定頁寫的版本是 `0.1.0 (12f8885)`。
- `content/fr` 的四個檔和 `content/de` 的 `pack.json`、`words.json`、`texts.json`，抓下來和 repo 逐位元一樣。線上的法文是 11 篇、開新單元的順序是前三個單元、五個準備單元、後三個單元；核心名單 44 個，第 13 個是 `ph025`；編舞家那一行的念法、最後一個單元的 `hint` 都在。
- 行前八天那一頁和 repo 一樣（SHA-256 沒變），`sw.js` 的離線清單裡有它。
- 在內建瀏覽器用 375 寬開線上的站：文章清單和語言首頁的影片清單是新的順序（11 支）；資源五個連結；最後一個單元的站外那一步只有它自己寫的那一句，連到預告。
- 為了看最後那一步，在那個瀏覽器的資料裡暫時放了一筆讀聽紀錄，看完拿掉了；前後的筆數一樣。
- 內建瀏覽器不發聲：念得對不對要在手機上聽（下面）。

### 22.5 上線之後請使用者在手機上聽的

1. 「去看一場舞」對話第 9 行：編舞家的名字。另外寫過念法（Ouramdane 的 m 要念出來），念得像不像本人的念法這裡確認不了。
2. 五個單元各聽一兩行，尤其是「舞台上有什麼」的 paysages（比過是對的，寫草稿的那一邊原本沒有把握）。
3. 新的小句子進今天的複習之後，聲音和看到的是不是同一句。
4. 法文首頁最下面：影片清單的順序、劇院官網那一個連結打得開。
5. 最後一個單元的第三步：只有一句說明，沒有「靠字幕看懂」那一行。

**結果**（2027-01-02）：使用者回覆「都正常」。沒有逐項回報，所以下面兩件還是沒有確認到：

- 編舞家名字的念法和本人的念法像不像：使用者聽起來沒有問題，但沒有拿本人的錄音對過。
- 問的是這一批新的法文單元。上一批（第 21 節：首頁、站外資源、聲音）另外問了，回覆也是正常（21.5）。

### 22.6 這次沒有做的

- 規劃那一份另外列的五個法文資源（Easy French 的三張清單、法國國際廣播電台的聲音連續劇、TV5MONDE）沒有加進「網路上的資源」：這一批只加了準備單元用得到的那一頁。要加的話每一個都要從這台電腦實際打開過。**後來加了（22.7）。**
- `addedOn` 寫的是 2027-01-02；實際上線那天不一樣的話要改。
- 影片字幕的內容沒有人複核（22.4）。

### 22.7 後來加的：法文首頁「網路上的資源」（2027-01-02）

22.6 第一條的那五個，使用者說要加。實際打開比對之後：加了四個、換掉一個、一個不列。清單從五個變成八個，順序改成現在的程度就能用的在前、比較難的在後。

| 順序 | 資源 | 怎麼來的 |
| --- | --- | --- |
| 1 | Easy French：給初學者的清單（A1） | 新加。換掉原本的「Super Easy French」整個系列的清單 |
| 2 | Easy French：A2 到 B1 的清單 | 新加 |
| 3 | alice ayel（YouTube 頻道） | 原本就有 |
| 4 | Les voisins du 12 bis（法國國際廣播電台） | 新加。法文、中文雙語的聲音連續劇 |
| 5 | TV5MONDE：用影片學法文 | 新加。主機 `apprendre.tv5monde.com` 加進 `resources.hosts` |
| 6 | Easy French（YouTube 頻道） | 原本就有，往後移；說明補上頻道另外有 B1、B2 到 C1 的清單 |
| 7 | Journal en français facile（法國國際廣播電台） | 原本就有 |
| 8 | 夏佑國家舞蹈劇院的作品頁 | 原本就有 |

**為什麼這樣排：**

- **「慢速法文」那張清單不列。** Easy French 頻道的三張清單打開來比對每一支影片：A1 那張 46 支、A2 到 B1 那張 65 支、慢速那張 43 支；慢速那張只有 1 支不在另外兩張裡，列了等於同一批影片再列一次。A1 和 A2 到 B1 兩張有 24 支一樣，說明裡寫了。
- **「Super Easy French」整個系列的清單換掉。** 那張在 Easy Languages 的頻道上，206 支；A1 那張是 Easy French 頻道自己分出來的，清單的說明寫剛開始學就從這張看起、講得慢。前六個單元配的影片有四支在 A1 那張裡。整個系列從頻道那一項還是找得到。
- **TV5MONDE 連英文介面（`/en`）。** 網站的介面有法文、英文、日文、德文等十種，沒有中文；初學的時候先要看得懂練習的說明，所以連英文的，說明裡寫了。
- **順序不照來源排。** 照「現在就能用」排：兩張分級的清單、alice ayel、雙語的連續劇、分級的練習；再來才是整個 Easy French 頻道（街頭訪問）、真的新聞、寫給法國觀眾的作品頁。

**怎麼查的**（都是 2027-01-02 從開發的電腦）：

- 三張清單：用 YouTube 公開的查詢網址查標題和擁有的頻道（都是 Easy French）；再在內建瀏覽器打開清單的頁面，看支數、說明和每一支影片，拿來比對重複。頻道的清單頁上有八張清單，B1、B2 到 C1 各一張。
- Les voisins du 12 bis：頁面打得開，網站名稱是 Français Facile - RFI，頁面寫的是法文、中文雙語的系列；列了 13 集，頁面寫每集 7 分鐘（看得到長度的九集在 6 分 55 秒到 7 分 59 秒之間）；第一集的聲音檔抓得到。
- TV5MONDE：2027-01-01 從這台電腦打不開（21.4），這一天用指令和內建瀏覽器都打得開。首頁寫的：免費、用影片練聽懂法文、A1 到 B2、一個 14 題的聽力程度測驗。測驗那一頁打得開；給初學者的一組練習不登入也看得到，頁面寫登入是用來看做過哪些。第一次去會跳出 cookie 的同意視窗。
- 原本就有的幾項：Journal en français facile 重新抓過，打得開；alice ayel 和夏佑的那一頁這次沒有重開。
- 站上：語言首頁在 320、375、430 寬看過，八列都在、沒有超出畫面，每一列至少 67px 高，連結都開新分頁。

**沒有確認的：**

- 影片和聲音的內容都沒有看、沒有聽；說明只寫來源自己說的。
- Les voisins du 12 bis 裡法文和中文怎麼穿插不知道。
- TV5MONDE 的測驗和練習沒有實際做；裡面個別的影片在台灣能不能播沒有逐一查。
- 支數是這一天的數字，頻道之後會再加影片，所以說明裡不寫支數。

## 23. 英文進站：幾種類型、說出口與接話、每個人一個聲音

對回 LEARNING.md 的「轉移」「情境線索」「語塊」「提取」。決定的經過在第 14 節第 42 點起。背後的研究有兩批：開會的那一批在本機的 `out/languages-design.md`（建議 23 到 25，不進 git）；教課、接話、說法怎麼練、進階的自學是這一批另外查的，摘要在 23.2。

23.1 到 23.10 是動手之前寫的（2027-01-01）。使用者回答 23.9 的題目之後才寫程式；照回答改過的地方、做的時候改的地方都有註明。23.11 是第一批內容和驗收，做完才寫（2027-01-02）。23.12 是第二批教課內容（第 14 節第 47 點）。

### 23.1 範圍

| | |
| --- | --- |
| 做 | 英文是站上的一個語言：週表排得到，首頁那顆按鈕進去走三步（複習、聽讀、說一句） |
| 做 | 英文的內容分幾種類型（23.3）。第一批只寫使用者選的那一種：教課 |
| 做 | 共用的練習「說出口」（23.5）：看情境、或先聽對方講一句，說出口，看示範，自己按說出來了沒。一個說法配幾個情境，輪著出 |
| 做 | 對話裡每個說話者一個聲音（23.5；法文那一批留下來的） |
| 做 | 三個可以開的小東西（23.5），德文、法文都不開：「你來說」輪到自己時只給情境；聽完說大意改成用這個語言說；新的題等它出自的那一篇聽讀過才進複習 |
| 做 | 英文的語音：挑人聲，避開不是人聲的；念錯的字另外寫念法（23.7） |
| 不做 | 見 23.10 |

德文、法文的每一步都不變。資料庫、匯出檔、內容格式、不公開那一包的版本都維持原樣（23.8）。

### 23.2 調查研究

三件事各查了一次。完整的報告、工具和查不到的清單在本機（這一批的共用筆記資料夾，不進 git）；這裡只寫會改變設計的。強弱的標法：強是有整合分析或多個獨立研究，中是幾個研究方向一致，弱是一兩個小研究或質性研究。

**一、教課、接話、說法怎麼練**（另一個 agent 查的，讀到全文的 10 篇，其餘多半是摘要）

| 查到的 | 對設計的意思 | 強弱 | 來源 |
| --- | --- | --- | --- |
| 每一輪每題答對一次就夠，重點是隔開的輪數 | 引擎現在的做法不動：答錯的新題同一輪最後再問，之後隔幾天再來 | 強 | Dunlosky 等 2023；Karpicke & Roediger 2008；Nakata 2017；Kim & Webb 2022 |
| 片語、搭配這種形式說不出道理的東西：先學再提取，勝過先猜再看答案；猜錯的有四分之一在一週後原樣出現 | 新的說法先在對話裡聽到、讀到，那一篇聽讀過之後才進複習 | 中 | Strong & Boers 2019（兩個實驗）；Boers 等 2014 |
| 先自己說、再和示範比：自己卡住過的地方比較看得進去，也記得比較久 | 看答案之前先說出口；示範裡標出要練的那一塊 | 中（多半是寫作的研究） | Hanaoka 2007；Hanaoka & Izumi 2012 |
| 自己評分偏鬆，題目會太早離開練習 | 自評只問標出來的那一塊說出來了沒 | 中（一般學習研究，口說沒有直接的研究） | Dunlosky 等 2023 |
| 教互動的效果只出現在練過的情境，沒有帶到別的情境（199 人的對照實驗）；慣用的說法也只學到教過的那一組 | 情境取自使用者真的會遇到的場合；同一個說法配幾個不同的情境 | 中 | van Batenburg 等 2018；Bardovi-Harlig & Vellenga 2012 |
| 事先排練好的回應看起來像接話，其實不是臨場產生的。真正的接話是三種動作：重述對方的意思、說出同意或不同意的理由、替對方的點加例子 | 先聽再接話的題，對方那一句輪著換；提示寫的是要做哪一種回應，不是台詞 | 弱（個案），但概念清楚 | Lam 2018、2019 |
| 認得一個說法是說得出它的必要條件，不是充分條件 | 聽得懂就好的、要說出口的，分成兩種題；要會用的一定出「說出口」 | 中 | Bardovi-Harlig 2009 |
| 同一段內容重做兩三遍有用；不加時間壓力時準確度有進步；語速分不出中高級和高級的學習者 | 同一段對話在三個不同的日子各做一次，照舊；不計時 | 中 | de Jong & Perfetti 2011；Lambert 等 2017；Thai & Boers 2016；Tavakoli 等 2020 |
| 大人重述時幾乎不會自己從原文撿說法來用；聽完自己說一次再聽，比聽兩次學到的多 | 重述的關鍵字給整個說法；聽完用英文說大意 | 弱到中 | Hoang & Boers 2016；Nguyen & Boers 2019 |
| 中高級到高級（研究裡的 B2 到 C1）的差別主要在說法和搭配準不準，不在語速；受母語影響的搭配錯誤到進階還在；和母語對照著教有幫助 | 內容以「每個字都認得、合起來說不出口」和「和中文對不上」的說法為主；說明寫和中文哪裡不一樣 | 中 | Paquot 2019；Laufer & Waldman 2011；Laufer & Girsai 2008 |
| 教課用的英文是一組有邊界的用語，分三區：管理課堂、講解內容、給回饋。這種訓練有沒有效，沒有找到量過的資料 | 教課那一類照功能分；文件不寫成「已證實有效」 | 架構：中；成效：沒有資料 | Freeman 等 2015；Young 等 2014 |
| 糾正口語的錯：課堂研究的整合分析裡，讓學生自己改的提示，效果比老師直接換成對的說法大。但後來的研究不一致：華語母語的大學生、過去式，規則動詞是提示比較好，不規則動詞兩種差不多；2023 年在兩個地點重做，沒有分出高下。提示也只對學過的規則有用。有經驗的一對一老師多用提問和一步一步的提示；只說 very good、只問 Any questions? 會讓學生不再多說；英文很好的老師，指令照樣可以又長又繞 | 教課那一類收短的指令、請對方做一次來確認、開放式的追問、提示、稱讚加一句延伸。內容的說明不寫「研究證實提示比較有效」，只寫做法和適用的條件 | 中（整合分析支持提示，後來的研究不一致；後面這兩篇是校對時另一個 agent 查的，只讀了摘要）；中（一對一教學的研究，不是語言科目）；弱（課堂對話的分析） | Lyster & Saito 2010；Li 2010；Yang & Lyster 2010；Mifka-Profozic 等 2023；Chi 等 2001；Waring 2008、2012；Le & Renandya 2017 |
| 到期的複習晚一點做，對長期記得的影響不大；間隔怎麼拉長影響很小 | 一週只有一兩天也可以。到期的先做，還有位置才帶新的（引擎現在就是這樣） | 強／中 | Kim & Webb 2022；Bahrick 等 1993 |
| 往上一級（官方舉的是 B2 到 C1），劍橋的粗估是大約 200 個有人帶的學習小時；站上一年大約 9 到 17 小時 | 站推不動整體程度。它做得到的是讓練過的說法下次用得出來；聽力和字彙量靠站外的量。這一句是推論 | 弱（官方的估計，只讀到片段） | Cambridge English |

沒查到的：情境提示和翻譯提示哪個好；同時給直白和到位兩種示範有沒有用；只教追問或接話，過一陣子還留多少；非母語的老師覺得哪些課堂上的話最難；怎麼帶一對一的課；一週只有十幾分鐘的學習者能做到什麼。這幾項的設計是推論，不是照研究做的。

**二、英文的合成語音**（在開發的 Mac 上查的，細節在 23.7）：哪些是人聲不能只看名字；英文的人聲會把 live、過去式的 read、形容詞的 close、lead 念成另一個字。

**三、官方的網路資源**：見 23.7 的最後。

### 23.3 幾種類型

英文照用途分成幾種類型（第 14 節第 42 點）：教課，和先前說的開會（第 34 點）；另一種（增能）先不放進站（第 44 點）。所以現在要做的是兩種，教課先、開會後。

| 類型 | 代號 | 要說出口的 | 聽得懂就好的 | 對話 |
| --- | --- | --- | --- | --- |
| 教課 | `teach` | 一對一的課上，老師要說的話（第 14 節第 43、44 點）。重心是老師自己開口：對方講完之後接話和追問，還有把同一個意思講得自然、客氣、不生硬。另外三個地方也要：交代要做什麼並確認聽懂、給提示讓對方自己改和用簡單的話解釋、臨場的狀況（被問倒、冷場、爭取時間、收尾） | 學生會說、要聽得出重點的話（想說的說不出來、繞著講、夾著錯） | 老師和學生，兩個聲音 |
| 開會 | `meet` | 插話、重述來確認自己聽對了、針對一個點追問、不同意並講理由、爭取時間、把話說完、提出建議並講完整的理由、收尾時確認誰做什麼。直白而準確的說法 | 慣用語和開會常出現的字（同事會用，自己不一定要用） | 三個人的會議 |
| 增能 | `grow` | 先不做（第 44 點）。代號留著，之後要做再用 | — | — |

- **類型是內容的分組，不是三個語言。** 每一筆說法、小句子、對話用共通欄位 `sets` 標一種（`teach`、`meet`、`grow`），顯示名在 `pack.json` 的 `labels.sets`。德文的動詞已經在用同一個欄位。
- **複習不分類型混著出。** 到期的題一輪裡交錯（LEARNING「交錯」）。
- **新的單元從哪一種來由內容的順序決定**，不做成設定：今天的路照 `order` 開新的一篇，哪一種排前面就先開哪一種。使用者選了先專心教課（第 43 點），第一批 6 個單元全部是教課；第二批的 6 個也是教課，排在第一批還沒開始的單元前面（23.12）。寫開會那一批時，再問使用者要接在教課後面還是和教課輪流，照回答排 `order`。
- **英文首頁**：每個練習底下可以照類型挑範圍來練（現成的「依範圍」）；一題都沒有的練習不列。文章清單照類型分組：只有「每一篇公開的文章都標了類型」的語言才這樣分（`screens/Texts.tsx`），所以德文的清單不會因為 `labels.sets`（動詞的分組名）而變。
- 開會是下一批，只改 JSON。

### 23.4 英文的三步

英文的主模式是 `speak`：要會用，用說的。整個語言沒有要打字的地方。

| 步 | 做什麼 | 依據（LEARNING.md） |
| --- | --- | --- |
| ① 複習 | 兩種題混著出，最多 10 題。「說出口」：看一個情境（有些題是先聽對方講一句），先說出口，再看示範，自己按說出來了沒。「聽懂」：先聽一句，想意思，再看字 | 提取、間隔、交錯、情境線索、語塊 |
| ② 聽讀 | 這個單元的那一段對話，每個人一個聲音。第一次：不看字聽一遍 → 用英文說說大意 → 讀（每一行有中文和說明）→ 再聽一遍 | 可理解輸入 |
| ③ 說一句 | 拿那一段的一句，換成自己的事說出來。站不錄音、不批改 | 輸出、轉移 |

- **同一段在不同的日子遇到三次**，規則和德文一樣（`core/reading.ts`）：第二次是聽一遍再「你來說」，輪到自己時只給情境；第三次是重述，關鍵字給的是整個說法。
- **新的說法先在對話裡遇到。** 一個單元的說法和小句子，要等那一段對話在今天之前聽讀過，才會進今天的複習（23.5 第五項）。所以第一天沒有複習題，第一步直接算做完，從聽讀開始；下一次英文日，那個單元的說法才一個一個進來，一次最多 3 個。
- **照週表一週一天的話**，大約兩週開一個新的單元（同一段的第二次排在新的一段前面）。
- 預期要寫清楚：站上練的是「這些話下次用得出來」，量得到的只有說法叫不叫得出來。整體的聽力和字彙量靠站外的量（23.2 最後一列）。

### 23.5 共用零件

都放在共用的位置，不寫死是英文；德文、法文沒有用到的都不變。

**一、「說出口」的練習**（`src/packs/shared/chunk.logic.ts` 加 `chunk.view.tsx`）。用法和「聽懂」一樣：`chunkDrill({ id: 'en.chunk', label: '說出口', lang: 'en' })`。

- 新的共用內容型態 `chunk`（說法）：`{ id, type: "chunk", text, zh, uses: [{ cue, text, zh, heard?, say?, plain? }], from? }`。
  - 項目是說法本身（`text`，例如一個插話的開頭、一個搭配），不是某一句話。對回 LEARNING「語塊」。
  - `uses` 是兩到四個用到它的場合。每一個有：情境（`cue`，中文，寫場合，不是翻譯）、示範的那一句（`text`，要練的那一塊用星號標起來）、中文（`zh`）。
  - `heard`：對方先說的那一句。有寫的話，這個場合是「先聽再接話」：題目是聲音。
  - `plain`：直白也可以的說法。示範是更到位的那一種；兩種都顯示，差別在標出來的那一塊。
  - `say`：合成語音念不對時另外寫的念法（示範和對方那一句都可以寫）。
- **一題出一個場合，輪著出**：和德文動詞的人稱是同一套（`Question.variant`、`ItemState.variants`）：上次沒說出來的那個場合先出，再來是還沒出過的，都出過就出最久沒出的。複習的單位是說法，所以同一個說法下次遇到的是另一個情境、對方講的是另一句話。
- 自評（`selfRated`）、只用按的（`input: 'tap'`）、狀態記在 `say` 那一軸。
- 畫面和「聽懂」一樣是固定的三塊：上面一塊是情境，看了答案換成示範（標出來的那一塊加粗）、中文、直白的說法、說明；下面是「看答案」，看了之後是「還沒／說出來了」。按鈕的位置不變，連點兩下不會把下一題翻開。
- **自評問的是標出來的那一塊**說出來了沒，不是整句一不一樣（23.2）。
- 聲音由引擎播（硬規則 4）：先聽再接話的場合，對方那一句是題目，用第二個聲音；看答案時念示範，用主要的聲音。只有情境的場合沒有題目的聲音。
- 結算頁、新題第一次不算、只重測沒說出來的、標弱標會，全部照自評練習現有的規則。重測出的是同一個場合。結算頁改標的那一行照這一輪出的題寫：整輪都是聽懂的題和法文一樣（聽懂的標「會」），整輪都是說出口的寫「說出來的標『會』」，兩種都有就兩種都寫。
- 哪個場合練過是照「第幾個場合」記的（`u1`、`u2`…）。所以內容裡的場合只能加在最後面，不能重排、也不能刪中間的：那樣舊的紀錄會對到別的場合。

**二、每個說話者一個聲音。**

- 不新增設定。語言包的語音線索多一個可以不寫的 `cast`（其他說話者用的聲音，照名字排先後）。有寫的語言，對話裡使用者當的那個人（文章的 `role`；沒寫就是第一個出現的人）用設定裡選的那個聲音，其他人從這台裝置其他的人聲裡挑：先照 `cast` 的順序，再來是清單上其他的人聲；不是人聲的不挑。同一個人的另一個版本（一般的和下載的高品質版）不算第二個聲音。
- 人聲不夠就輪著用；只有一個人聲時所有人都用它，和現在一樣。
- 挑聲音的規則是 `src/speech/tts.ts` 裡的純函式；檢視只多傳一個「第幾個說話者」，不知道是哪個聲音（檢視不碰語音）。旁白（沒有寫說話者的行）用主要的聲音。
- 設定頁在那個語言的聲音下面多一行，寫出對話裡其他人現在用的是哪幾個；只有一個人聲時寫明每個人都是同一個聲音，以及到哪裡再下載一個。
- 「說出口」先聽再接話的題：對方那一句用第二個聲音，示範用主要的聲音（練習用 `DrillLogic.voice()` 告訴引擎）。
- 德文、法文沒有寫 `cast`，每一行還是同一個聲音：交給語音的東西和原本一模一樣（第 10 節）。
- 做的時候改的（2027-01-02）：原本寫「第一個出現的人用主要的聲音」。教課的對話是老師先開口，所以結果一樣；開會的對話先開口的常常是別人，使用者選的聲音應該跟著使用者當的那個人。

**三、「你來說」的情境提示和預設的角色。** 文章的一行多一個可以不寫的 `cue`：輪到自己的那一行有寫，就只顯示它（例如「不同意，但要客氣，給一個理由」），看答案才看到那一句和中文；沒寫的照舊顯示中文。文章多一個可以不寫的 `role`：「你來說」預設當哪一個說話者（沒寫照舊是第二個出現的）。上面那一行說明（只給情境／只給中文）看的是現在選的那個人有沒有寫情境：英文只替使用者當的那個人寫，換成當對方時看到的是中文。

**四、聽完說大意，用這個語言說。** 語言包可以開（`gist: 'target'`）。沒開的照舊是用中文說。英文開：這一批對話的程度，大意用英文說得出來，而且自己說一次再聽，學到的比聽兩次多（23.2）。

**五、新的題等它出自的那一篇聽讀過。** `pack.json` 的 `review` 多一個可以不寫的 `afterText: true`。開了之後，今天的複習只會帶進「出自的那一篇（`from`）在今天之前聽讀過」的新題；沒寫 `from` 的不受影響；已經練過的題照到期出，不看這一條。

- 看「今天之前」而不是「聽讀過」：當天聽讀完那一篇，第一步的題數不會變，首頁不會出現「第二步做完了，第一步又多出題目」。
- 自己從語言首頁挑範圍來練的那一種不看這一條。
- 德文、法文沒有開，取題和現在一模一樣。
- 開了的語言要讓人知道題目為什麼還沒出現：語言首頁「今天的複習」那一塊多一句「一篇聽讀過之後，隔天起那一篇的新題才會進來」；從語言首頁開一輪今天的複習而沒有題時，說的也是這一句。
- 第一天因此沒有複習題：首頁第一步照現有的規則直接算做完，寫「沒有到期」，那一顆按鈕帶去聽今天這一篇（第 11 節「首頁與今天的路」）。這種語言今天什麼都還沒做的時候，首頁不寫「今天算數了」；聽讀做了才寫。
- 出自的那一篇不能是只放在清單的文章（`listOnly`）：今天的路不會開它，那一題就永遠等不到。英文的內容檢查會擋。

### 23.6 內容格式多了什麼

都是可以不寫的欄位或新的型態，德文、法文的內容一個字都不用改，內容格式的版本（`schemaVersion`）維持 1。

| 在哪裡 | 欄位 | 用途 |
| --- | --- | --- |
| 新型態 `chunk` | 見 23.5 | 「說出口」的題目 |
| 文章的一行 | `cue` | 「你來說」輪到自己時顯示的情境 |
| 文章 | `role` | 「你來說」預設當哪一個說話者 |
| `pack.json` 的 `review` | `afterText` | 新的題等它出自的那一篇聽讀過 |
| 共通欄位 `sets` | 原本就有 | 英文拿來標類型 |

英文的內容檔：`content/en/pack.json`、`chunks.json`（id 前綴 `k`）、`phrases.json`（`ph`）、`texts.json`（`tx`）。沒有字表、週計畫、文法卡、錯誤模式。驗證在 `src/packs/en/schema.ts`，登記在 `src/packs/schema.ts`。

- **沒有字表，所以沒有逐字的註解。** 這一批要練的不是單字的意思，是整個說法怎麼用；說法是好幾個字，現在的點字註解一次只查一個字。讀的時候點一行，看到的是那一行的中文和說明（說法的意思、和中文哪裡不一樣、語氣）。文章清單不標可理解度。
- **舊頁面的 id 留著。** 舊英文頁的 51 個詞塊是 `k001` 到 `k051`，開會那一類寫到它們時用原本的 id；新寫的從 `k101` 起。舊頁面的進度檔是空的（沒有任何作答紀錄和標記），所以沒有進度要匯入。
- 檢查會擋的（英文自己的規格）：
  - 每一筆說法、小句子、對話都標了一種類型，而且是 `labels.sets` 列的。
  - 說法的每個場合：情境是中文；示範裡有標出來的那一塊；兩到四個場合。
  - 每一筆說法和小句子都在核心名單上、都寫了 `from`，而且那個說法真的出現在那一篇裡。
  - 對話：兩個以上的說話者；最多 140 個字；有關鍵字，而且關鍵字是那一篇裡的說法；有 `say`（第三步說哪一句）；`role` 是其中一個說話者，那個人的每一行都有 `cue`。
  - `say` 只能把原文的一兩個字換個拼法（和法文同一套檢查，搬到共用的位置）。
  - 撇號和引號用直的；站外的連結只能連 `pack.json` 列的主機。
  - 已知會念錯的寫法（23.7）漏寫念法的會被擋：規則在 `enSpeechPitfalls`，對話的行、每個場合的示範、對方那一句、小句子都查；`e.g.` 也擋。
  - `from` 指到的那一篇不能是 `listOnly`。

### 23.7 語音

- 語系是 `en-GB`：使用者選的是英式（23.9；BRIEF 硬規則 4 原本寫的也是英式）。聲音在設定頁可以換，清單裡其他地區的英文聲音也選得到。
- **哪些是人聲不能只看名字。** 2027-01-01 在開發的 Mac 上用系統的語音識別碼分：
  - 人聲：Daniel（英）、Samantha（美）、Karen（澳）、Moira（愛爾蘭）、Rishi（印度）、Tessa（南非）。另一份公開的清單（Readium Speech 的語音建議表）寫蘋果裝置預載的還有 Nicky、Aaron、Martha、Arthur、Catherine、Gordon，這台 Mac 沒有列出來，沒辦法確認。
  - 不是人聲的，除了每個語言都有的那八個，英文（美國）另外有 19 個：Fred、Junior、Kathy、Ralph 和 Albert、Bad News、Bahh、Bells、Boing、Bubbles、Cellos、Good News、Jester、Organ、Superstar、Trinoids、Whisper、Wobble、Zarvox。清單照字母排，只避開那八個的話，美式英文會先挑到 Albert。
  - 舊英文頁的設定是口音加性別。沒有下載過聲音的蘋果裝置上，英式的女聲只有那一組機械聲，很可能就是使用者說舊頁面不是人聲的原因。這是推測，沒辦法在使用者的手機上確認。
  - 同一次查到：法文的 Jacques 也屬於那一組機械聲（法文那一批把它當成人聲）。已經告訴正在改聲音的那一批（第 21 節），這一批不動法文。
- 英文的線索：偏好下載過的高品質聲音，再來是英式的人聲（Serena、Kate、Stephanie、Martha、Daniel、Oliver、Arthur、Jamie），再來是其他地區的人聲；上面那 19 個和那八個都不挑。`cast` 列的是其他說話者可以用的人聲，先挑和主要的聲音差別大的：Daniel 排最前面，所以主要的聲音是英式女聲時對方是英式男聲；主要的就是 Daniel 時對方是美式的 Samantha，第三個人是澳洲的 Karen。哪一種組合聽起來最好分，沒辦法在開發的電腦上聽，要在手機上聽了再調。
- **英文的人聲也會把字念錯。** 做法和法文一樣：用 Mac 的 `say` 把那一行和幾個「照念法拼的版本」各合成一次，比聲音檔，取樣完全一樣才算結論。六個人聲都查：

  | 字 | 哪裡錯 | 哪些聲音 | 另外寫的念法 |
  | --- | --- | --- | --- |
  | live（上線的那個音） | `go live`、`The site is live now` 念成動詞的 live | 六個都錯 | `lyve` |
  | read（過去式） | `I read the report yesterday` 念成現在式 | 六個都錯 | `red` |
  | close（形容詞） | `That was close`、`Take a close look` 念成動詞的 close | Daniel、Karen 錯，Samantha 對 | `cloce` |
  | lead（帶頭、lead time） | `The lead time is…`、`She will lead the meeting` 念成金屬的 lead | Daniel 錯，Samantha、Karen 對 | `leed` |

  - 念對的（查過）：`a live show`、`Have you read it yet?`、`Please read…`、`close to the deadline`、動詞的 close、`take the lead`、resume、minute、minutes、present 的兩種念法、use 的兩種念法、Q4、3:30 p.m.、15%、ETA、PM。
  - `e.g.` 有的聲音念成 for example，有的念字母：內容裡直接寫 for example。
  - 還沒查、寫到就要查的：重音會換位置的同形字（record、content、project、object、attribute、progress、increase…）、字尾 -ate 的字、人名、日期和金額。
  - 每一行內容都要拿一模一樣的那一句去查（法文那一批的教訓）。只在這台 Mac 上查過；手機上同名的聲音、下載的高品質聲音可能不一樣，部署後要在手機上聽有另外寫念法的那幾行。
- 每個人一個聲音要在手機上才聽得到：開發用的瀏覽器不發聲。一次排好幾句、每句換一個聲音，在 iPhone 的 Safari 上會不會照順序念完，也要在手機上看。

**網路上的資源**（另一個 agent 在 2027-01-01 逐一連線查的；完整的清單和每一筆的查證紀錄在本機）

- 放在英文首頁最下面的「網路上的資源」（第 21 節的做法，`pack.json` 的 `resources`）。
- 單元有對題的官方影片時可以配在那個單元的 `out` 上，會列在同一區的「每個單元配的影片」：`pack.json` 要寫 `out.hosts`，語言首頁看到 `pack.json` 有 `out` 才去載文章來列（德文沒有寫，照舊不載）。英文的第三步是說一句，所以今天的路不會去開它。第一批沒有配。
- 只連製作的人自己的網站或頻道。影片用 YouTube 公開的查詢網址對過標題和上傳的頻道，頻道再和那個機構自己的網站對過；網站實際抓過頁面。
- 查到可以用的：
  - 教課：British Council 的 TeachingEnglish（給英語老師的文章：一對一怎麼上、引導學生自己說出來、問問題、確認理解、糾錯）；BBC Learning English 的 The Teachers' Room（32 支短片，一支一個教學上的做法）。
  - 說話、接話：BBC Learning English 的 Better Speaking Podcast（8 集）；British Council 的 What to say（20 支短片，一支一個說話的場合）。
  - 開會：BBC Learning English 的 Office English（36 集，頁面標中高級，每一集有逐字稿）。十二種開會的動作裡，七種有直接對題的一集（插話、重述確認、不同意、提建議、收訊不好、收尾、談期限），四種只有部分相關，「被打斷時把話說完」沒有找到。另外有 Business Jargon（開會聽到卻不懂的說法）。
  - 自己聽：BBC Learning English 的 6 Minute English、Learning English from the News。
- **第一批放了六個**（2027-01-02）：Better Speaking Podcast、What to say、The Teachers' Room、TeachingEnglish 的 Teaching one-to-one、Office English（網站）和它前十集的影片版 Learning English for Work。增能先不放進站（第 14 節第 44 點），所以「自己聽」的那兩個沒有放。
  - 放之前在內建瀏覽器實際打開看過的：四個 YouTube 播放清單（清單的名字、上傳的頻道、集數和每一集的標題）和 TeachingEnglish 那一篇（British Council 的站用指令抓會被擋，在瀏覽器裡打得開）。每一筆的說明只寫從頁面上看得到的。
  - Office English 的網站那一頁是前一天用指令抓的（狀態 200、頁面標題、集數、逐字稿）；這一次內建瀏覽器不讓開這個網站，所以沒有再用眼睛看一次。說明裡的主題是從影片版那十集的標題來的。
- 要留意的：合不合適只看了標題和簡介，沒有聽完；VOA Learning English 已經不更新，不放。

### 23.8 語言清單、使用者的資料

- 英文原本就在 `LANG_IDS` 和週表的順序裡。語言包登記之後，首頁英文那一格自動連到英文首頁，排到英文的那一天按鈕走三步。
- 設定頁「英文的舊頁面」那一格不再顯示（只列還沒有語言包的語言）；貼過的網址留在設定裡，不刪。站不再連到舊英文頁。
- **手機上的資料原樣沿用：**
  - IndexedDB 不加 store、不加索引，版本維持 1。英文的紀錄用的是同樣的鍵（語言在鍵的最前面）。
  - 每題的狀態多用到一個原本就有的欄位 `variants`（德文動詞在用）：記每個場合上次說出來了沒。
  - 設定不加欄位：其他說話者的聲音是當場挑的，不存。
  - 匯出檔的版本維持 2，沒有要轉的欄位。新版匯出的檔如果有英文的紀錄，還沒更新的舊版照樣讀得進來（`en` 本來就是認得的語言）。
  - 不公開的那一包格式不變。英文這一批不問雲端；之後比較私人的內容要放不公開的那一包時（23.9），在 `AVAILABLE_LANGS` 標 `cloud`、登記那一包的檢查，並讓那一包認得 `chunk` 和 `phrase`。
- 更新到一半（程式是舊的、內容是新的）不會壞：`content/de`、`content/fr` 沒有用到任何新欄位；`content/en` 舊版的程式根本不會去載。
- 動到的舊測試只有「拿英文當還沒有語言包的語言」的那幾個，換成西文。

### 23.9 使用者決定的

寫程式之前問了一輪（2027-01-01），分兩次各四題。記在第 14 節第 43 點：

- 先問的四題是寫內容要知道的事。題目和回答只留在本機（`out/english-user-answers-2027-01-01.md`，不進 git），公開的文件只留它們帶來的決定：教課那一類寫的是一對一的課上老師要說的話，四種場合都要練（接話、交代要做什麼、糾正和解釋、臨場的狀況）。
- 第一批 6 個單元先專心教課（沒有照建議的「教課和開會輪流」）。
- 每天的三步照 23.4 寫。
- 比較私人的內容：公開的寫一般的說法，具體的之後放不公開的那一包；第一批全部寫一般的。
- 英文主要的聲音用英式。

同一天稍後使用者補充了範圍（第 44 點）：教課那一類的重心是老師自己開口接話、把話講得自然客氣；增能先不放進站；開會的句子要；可以有實際的句子和影片。

照回答改過的地方：23.3 的表和「新的單元從哪一種來」（原本打算問要不要做成設定，改成由內容的順序決定）；23.7 的語系定成 `en-GB`，最後加上網路上的資源；23.10。其他各小節是問之前寫的，沒有改。

教課那一類的情境之後可以照使用者自己的情況調整。要用到什麼資料、怎麼拿，記在本機，不進 repo；公開的內容只寫一般的說法。第二批就是這樣做的（23.12）。

### 23.10 這次不做

- 開會那一類的內容：下一批，只改 JSON。
- 增能那一類：使用者說先不用放進站（第 14 節第 44 點）。
- 「新的單元從哪一種來」的設定、在週表上把英文分成兩種來排：不做。照內容的順序開（23.3）。
- 比較私人的內容走不公開的那一包：等第一筆這種內容出現再接（23.8）。在那之前英文全部是公開的、寫成一般的說法。
- 把開會時記下來的字交給對話整理（設計稿的建議 25）：要不要做還沒定。
- 逐字的註解和可理解度（23.6）。
- 重述之後再聽一遍：研究支持（23.2），但重述那一步是德文也在用的，這一批不動它。
- 句子庫、文法卡、錯誤模式、週計畫：英文沒有這幾種內容。說法的清單（上課或開會前看一眼）之後再做。
- 聽完打字、站內的 AI 對話、計時：不做，照硬規則。
- 每個說話者的聲音讓使用者自己選：先自動挑；手機上聽了不合適再加設定。

### 23.11 第一批內容、驗收

2027-01-02 部署（PR #17，合併成 `a9ab490`），使用者當天在手機上看過，回覆「都正常」。下面是第一批內容、寫的時候試過的、部署之後核對的、請使用者在手機上看的，和使用者看過之後說的。

**第一批內容：教課，6 個單元**

| 單元 | 主題 | 對話 | 要說出口的說法 |
| --- | --- | --- | --- |
| 1 `tx101` | 開場：接住學生說的事 | 11 行、99 個字 | how did it go、that sounds、what was it like、tell me a bit more about |
| 2 `tx102` | 追問：請他說清楚、說下去 | 10 行、91 個字 | in what way、can you give me an example、what makes you say that、I see what you mean |
| 3 `tx103` | 把他的句子講得更好 | 11 行、100 個字 | you could also say、have another go、that's it、getting the hang of it |
| 4 `tx104` | 交代活動、確認聽懂 | 12 行、106 個字 | shall we move on to、what I'd like you to do is、does that make sense、talk me through it、there's no rush |
| 5 `tx105` | 解釋一個字、被問倒了 | 12 行、110 個字 | it's when、as far as I know、off the top of my head、get back to you |
| 6 `tx106` | 收尾：具體的稱讚、下次的功課 | 10 行、93 個字 | we're almost out of time、what I really liked … was、one thing to work on is、for next time, could you |

- 合計：6 段對話（66 行；使用者當的老師 34 行，每一行都有情境）、25 個說法、75 個場合（每個說法三個，其中一個是先聽對方講一句再接話）、24 個直白也可以的說法。聽得懂就好的小句子這一批沒有寫，所以英文首頁現在只列「說出口」。
- 另外寫念法的一處都沒有：這一批沒有用到已知會念錯的字（23.7）。
- 人物只有 A（老師）和 B（學生），不取名字。情境都是誰都會遇到的（簡報、想換工作、週末去山上、飯店改訂房），不是照任何真實的課寫的。之後要不要照使用者自己的情況調整，見 23.9。
- 全部自己寫，英式的拼法和說法。每一筆都填了 `checkedOn`（下面的兩輪校對和語音比對做完之後才填的）。
- 照週表一週一天的話，這 6 個單元大約用三個月（23.4）。

**寫的時候試過的**

- 驗收指令全過：`validate:content`（德文、英文、法文，個資檢查的清單 8 項）、`npm test`、`npm run build`（含不公開教材和個資的檢查）。整套測試另外用 UTC 跑了一遍。放在最新的 `main`（看表演之前的法文單元那一批，第 22 節）上面重跑，是 89 個測試檔、1666 題（另有 1 題跳過）。那一批先合併，用掉了第 22 節和第 14 節第 41 點，所以這一批是第 23 節和第 42 到 44 點。
- **德文、法文的測試沒有為了讓它過而改。** 動到的舊測試只有「拿英文當還沒有語言包的語言」的那幾個，換成西文：首頁、設定頁、首頁開什麼的順序、語言的登記。設定頁多了一列英文的聲音，所以原本「畫面上只有一個選單」的寫法改成照名字找德文那一列。另外加了三條把德文、法文現在的樣子釘住：德文的對話兩個人同一個聲音、德文首頁的兩段說明、德文沒有題可出的那一天照舊寫「今天算數了」。
- **另一個 agent 複核程式**（沒有參與寫的；它不改檔，只回報；看的是登記英文的那一筆 commit）。結論是沒有擋住上線的問題，也沒有任何地方會改變德文、法文：新的每一條路都要內容裡有英文才有的欄位才會走到。`src/storage/` 沒有任何改動，IndexedDB、匯出檔、內容格式的版本都沒變。它找到六件小事和四條太弱的測試，都處理了：
  1. 結算頁改標的那一行，整輪都是說出口的時候還寫「聽懂的標會」。改成照這一輪出的題寫。
  2. 英文第一天什麼都還沒做，首頁就寫「今天算數了」（沒有題可出算第一步做完，這條規則原本就有；新題要等那一篇聽讀過，讓它變成常態）。改成這種語言要今天真的做了什麼才寫；德文、法文照舊。
  3. 說法的 `from` 指到只放在清單的文章時，那一題永遠等不到。內容檢查多擋這一種。
  4. 「你來說」換成當對方時，說明還寫「只給情境」。改成看現在選的那個人。
  5. 單元配的影片在英文首頁列不出來（只有第三步是去看一段的語言才載文章）。改成 `pack.json` 有寫 `out` 的語言也載。
  6. 文章清單照類型分組用的是 `labels.sets`，德文也有這個欄位（動詞的分組名）。改成每一篇都標了類型的語言才這樣分。
  - 測試：四條會念錯的字的檢查原本在 repo 的內容上一條都沒有驗到（內容裡沒有那幾個字），改成函式、用壞的句子試，並且搬進內容檢查；重測同一個場合的測試原本用第一個場合，重測有沒有看紀錄都會過，改用第二個；另外兩條補上真的會失敗的寫法。
  - 它沒辦法判斷的：手機上每一句換一個聲音會不會照順序念完、語系是英式時美式的聲音會不會被用上。
  - 它複核之後才做的修改（兩輪校對的修改、上面這六件、看答案那一塊的高度）沒有再請人複核，靠的是測試和在瀏覽器裡看。
- **內容的校對**（使用者選的做法，第 14 節第 41 點：兩輪、語音比對、每個說法查字典）
  - 第一輪：另一個沒看過草稿的 agent 逐行讀完六段對話和 75 個場合，25 個說法都查了字典（主要是 Longman，不夠的用 Wiktionary；其他幾本字典擋自動讀取，沒有查到）。列了錯的 4 項、該改的 13 項、可以更好的 24 項。
    - 錯的：學生的一句多了一個不是設計好的錯（make a report）；老師回應了沒有人說過的事（學生沒提過星期六）；老師對一件她不在場的事說 It was!；中文把開放的問題翻成是非題。
    - 該改的：說明裡說得太滿或沒有依據的（「研究裡…比較有效」、「只說 Tell me more 像在下指令」、把稱讚要具體說成中英文的差別）；Good for you 沒有提醒語調；老師只評了句子、沒有接住內容；14 個情境太籠統，好幾種說法都符合；五個第一個場合的示範開頭在回應一句情境沒交代的話。
    - 全部改了。可以更好的大部分也改了（中文、直白的說法、說明裡補上口語和英式的標記、星號不包句尾的標點）。
    - 它另外查了糾錯的研究，23.2 那一列因此改寫，內容的說明不再寫「研究證實」。
  - 第二輪：改完之後，再一個沒看過的 agent 從頭逐行讀（它沒有看第一輪的報告）。錯的一項都沒有：66 行對話、75 句示範、25 句對方先說的話都是對的、自然的英文。列了該改的 7 項（一句中文不自然；兩個直白的說法和同一張卡的說明或情境互相打架；四個情境和示範對不上或太籠統）和可以更好的 9 組，都改了；其中兩句英文小修（Nice comparison、That's completely normal）。這一輪它的字典一本都沒查成，所以說明裡英式、美式、口語的標記，依據是第一輪查到的。
  - 第二輪之後的修改沒有第三個人再讀一遍：改的是情境、中文、直白的說法和說明，兩句英文是照它給的字改的，改完跑了內容檢查和語音比對。
  - 會英文的人抽看：沒有做。
- **語音把每一行念成什麼**（在開發的 Mac 上，六個英文人聲，比聲音檔）
  - 草稿的每一行查過容易出事的寫法：Hmm 不會被拼成字母、刪節號和引號不會念出來、OK 和 Okay 一樣、use／Perfect／project／contact／second 都念對。兩輪校對改過的每一句也查過：reads 念對；句首的 Nice 和小寫的一模一樣（這六個聲音連城市的 Nice 都念成形容詞）；`So I say, 'I went…'?` 加了逗號才有停頓。
  - 驚嘆號不會改變念法：`Good for you!` 和句號結尾的聲音檔一模一樣。語調只能在手機上聽。
  - 沒有對出來的：process、chokepoint 的重音。
  - 另一個 agent 在第一輪也獨立列了一份語音的風險，和我查到的沒有出入。
- **在內建瀏覽器用手機尺寸走過一遍**（乾淨的資料、開發伺服器）：把今天點成英文 → 首頁「今天：英文」、第一步「沒有到期」、按鈕「接著聽今天這一篇」→ 聽一遍、用英文說大意、讀（點一個字看到那一行的中文和說明）、再聽、說一句 → 回首頁兩步打勾、這週那一格和英文那一格都記到了。另外看了文章清單（教課 6 篇）、「你來說」（輪到自己只有情境，看答案才有那一句和中文，下一句自動播對方的）、說出口的兩種題、設定頁（英文的聲音那一列和「對話裡其他人的聲音：Samantha、Karen」）、英文首頁（沒有題的「聽懂」不列，最下面六個資源）。沒有任何錯誤訊息。
  - 把瀏覽器的發聲換成記錄用的看過：老師的每一行交給 Daniel，學生的每一行交給 Samantha；先聽再接話的題，對方那一句是 Samantha，示範是 Daniel。內建瀏覽器不會真的發聲。
  - **看答案的那一塊量過。** 原本寫死 264px，在 375 寬的手機上 75 個場合有 17 個放不下（最多差 84px），要在那一塊裡面捲。改成高度跟著螢幕（最多 360px）之後，375×647、375×667、360×740、390×844 四種尺寸 75 個場合都放得下。很矮的畫面（375×553，小的 iPhone 在 Safari 裡、工具列都在的時候）還有 12 個要捲；320 寬的有 34 個。
- **網路上的資源**：四個 YouTube 播放清單和 British Council 那一篇在內建瀏覽器實際打開看過；BBC 網站那一頁是前一天用指令抓的（23.7）。
- 首頁一開始要載的程式現在是 54.6 KB（gzip）。英文語言包是另外一塊（2.2 KB），打開英文才載。
- 內建瀏覽器不發聲、註冊不了 Service Worker，所以聲音、離線、更新要在手機上看。

**部署**（2027-01-02）

- 推上去之前，文件改成只留決定，分支從 `main` 重做成乾淨的 commit（第 14 節第 45 點）。另一個 session 獨立核對過新的分支（新增的每一行、commit 訊息、整棵樹，另外做一份複本跑整套驗收），才推。
- 這個 repo 的 PR 沒有自動檢查，驗證、測試、建置是 push 到 `main` 的那一次跑的。所以合併之前在本機同一筆 commit 上跑過整套驗收（含 UTC）。
- PR #17 合併成 `a9ab490`；部署那一次（`53250818174`）驗證、測試、建置、發佈都成功。線上核對：
  - 首頁載入的腳本裡是 `a9ab490`，設定頁寫的版本是 `0.1.0 (a9ab490)`。
  - `content/en` 的四個檔、`content/de` 的 `pack.json`、`content/fr` 的 `pack.json` 和 `texts.json`、行前八天那一頁，抓下來和 repo 逐位元一樣。線上的英文是 6 篇、25 個說法、75 個場合、6 個資源連結，每一筆都有 `checkedOn`。另一個 session 把線上 21 個內容檔全部比過，也都一樣。
  - `sw.js` 的離線清單裡有英文那一塊程式和行前八天那一頁。
  - 在內建瀏覽器用 375 寬開線上的站：英文首頁（今天的複習、讀與聽、說出口 25 題、六個資源）和設定頁（「英文的聲音」那一列，底下寫其他人的聲音）。
- 內建瀏覽器不發聲、註冊不了 Service Worker：聲音、離線、更新是請使用者在手機上看的。

**部署之後請使用者在手機上看的**（內建瀏覽器驗不了的）

1. 設定頁最下面的版本換成新的；原本的進度都還在：德文、法文到期的題、讀過的文章、週表、登入的課堂對話。
2. 首頁英文那一格點進去是英文首頁。設定頁多一列「英文的聲音」；「英文的舊頁面」那一格不見了（貼過的網址還留在資料裡）。
3. **英文的聲音。** 設定頁按試聽：是不是自然的人聲；底下那一行寫的是對話裡其他人用的聲音。
4. 把某一天點成英文：第一天第一步寫「沒有到期」，按鈕是「接著聽今天這一篇」；還沒做之前不寫「今天算數了」。
5. **聽一遍**：老師和學生是不是兩個聽得出不一樣的聲音；連播有沒有照順序念完；念到哪一行有沒有標出來。
6. 聽讀過的隔天，複習才有題。說出口的題：看情境的那一種進來不出聲；先聽再接話的那一種，對方那一句是另一個聲音。看答案的那一塊不用捲；連點兩下不會翻到下一題。
7. 語調：`Good for you!`、`That's it.`、句首的 `Right,`、`Hmm`、只有一個字的問句（`Boring?`）聽起來對不對。不對的話那幾行另外寫念法或換說法。
8. 「你來說」輪到自己時只有情境；看答案才有那一句。
9. 英文首頁最下面「網路上的資源」六個連結都打得開。

**結果**（2027-01-02）：問的是「手機上聽過英文了嗎？結果怎麼樣？」，使用者回覆「都正常」。沒有逐項回報，所以下面這些還是沒有一項一項確認到：

- 第 6 項當天還看不到：新的說法要等那一篇聽讀過的隔天才進複習。先聽再接話的題、看答案那一塊用不用捲，要等下一個英文日。
- 老師和學生聽起來分不分得出來、語調那幾句（第 5、7 項）：使用者聽起來沒有問題，但沒有一句一句說。

**還沒做、要知道的**

- 教課那一類照使用者自己的情況調整的那一步：第二批做了（23.12）。公開的內容還是一般的說法。
- 開會那一批還沒寫。寫之前要問：接在教課後面，還是和教課輪流。
- 德文、法文「沒有題可出的那一天一打開就寫今天算數了」沒有動（上面第 2 點只改了英文）。要不要三個語言都一樣，要問使用者。
- 設定頁第一次打開時，站替每個有語言包的語言各存一次預設的聲音；這幾下存的當中正在打的字會被重畫掉。原本就這樣（兩個語言時存兩次），現在是三次。沒有處理。

### 23.12 第二批：教課的六個新單元

決定在第 14 節第 47 點。設計是寫內容之前定的（2027-01-02）；「校對與驗收」是做完才寫的；「部署」和手機上看的結果是上線之後補的。

**範圍**

| | |
| --- | --- |
| 做 | `content/en` 多 6 個教課的單元（`tx107` 到 `tx112`）和 30 個說法（`k126` 到 `k155`），排在第一批還沒開始的單元前面 |
| 做 | 內容的測試（`scripts/lib/content-en.test.ts`）跟著新的排法改 |
| 不做 | 程式、內容格式、IndexedDB、匯出檔都不動。第一批的對話和說法一個字都不改，只有五個單元的 `order` 和 `rev` 變了 |
| 不做 | 開會那一批；比較私人的內容走不公開的那一包（23.10） |

**怎麼排進去**

- 今天的路照 `order` 開新的一篇（`core/reading.ts` 的 `pickToday`）。新的六個單元 `order` 是 102 到 107；第一批的 `tx102` 到 `tx106` 往後挪成 108 到 112，`rev` 加 1。`tx101` 不動。
- 已經在路上開始過的那一篇不看 `order`：它的第二次、第三次照紀錄接著做。所以使用者手機上聽讀過的那一篇照舊往下走，之後開的新單元才是第二批的第一個。
- 檔案裡照 id 排，新的接在最後面（和法文那一批一樣，CONTENT.md）：第一批的差異只有 `order` 和 `rev` 那兩行。德文的短文是另一種排法（整個檔照 `order` 排，第 24 節）；英文的單元要挪號碼，所以照法文的。
- 核心名單（`pack.json` 的 `core.ids`）照單元的順序重排：`tx101` 的 4 個、第二批的 30 個、第一批其餘的 21 個，一共 55 個（上限 60）。新的說法本來就要等它出自的那一篇聽讀過才進複習（23.5 第五項），名單的順序只決定同時等著的那幾個誰先。
- 使用者的資料不受影響：紀錄照 id 記，沒有任何 id 改變；`rev` 執行期不讀；說法自己的 `order` 沒有動（決定先後的只有文章的 `order` 和核心名單）。
- 照週表一週一天的話，十二個單元大約用半年（23.4）。開會那一批開始寫之前，核心集的上限要先決定怎麼辦（CONTENT.md）。

**六個單元**（照今天的路開的順序；前面是第一批的 `tx101`，後面是第一批其餘的五個）

| 單元 | 主題 | 對話 | 要說出口的說法 |
| --- | --- | --- | --- |
| 2 `tx107` | 接話：先反應，再問一句 | 12 行、106 個字 | lucky you、what did you think of、what happened next、I'm sorry to hear that、what a shame |
| 3 `tx108` | 他講得很長：聽著，把故事問完 | 12 行、125 個字 | go on、that must have been、I didn't catch、what happened in the end、have I got that right |
| 4 `tx109` | 聊下去：說一點自己的、被反問、想不到字 | 12 行、110 個字 | me neither、let me think、how do you say that、that reminds me、let me put it another way |
| 5 `tx110` | 聽出錯：用對的說法回一次；不確定就查 | 12 行、118 個字 | do you mean、easy to mix up、needs … after it、I'd say、let's check |
| 6 `tx111` | 一起改他寫的句子：講解只要一兩句 | 12 行、122 個字 | let's get started、there's a word missing、well spotted、fine as it is、we'd normally say |
| 7 `tx112` | 最後五分鐘：功課一次講完、準時結束 | 12 行、109 個字 | sorry to keep you waiting、five more minutes、for homework this week、let's stop here、same time next week |

- 前三個單元是接話，再來兩個是糾正和講解，最後一個是交代功課和準時結束：23.3 教課那一列的四種場合，重心照舊在接話。
- 合計：6 段對話（72 行；使用者當的老師 36 行，每一行都有情境）、30 個說法、90 個場合（每個說法三個，其中一個是先聽對方講一句再接話）、22 個直白也可以的說法。聽得懂就好的小句子這一批也沒有寫。
- 另外寫念法的有 7 處（第一批一處都沒有），見下面「語音」。
- 每一筆都填了 `checkedOn`（下面的兩輪校對和語音比對做完之後才填的）。

**寫法和第一批不一樣的地方**（CONTENT.md「英文」跟著改）

- **說法一半是短而正確的課堂用語，一半是比較道地的說法**（第 47 點）。短而正確的那一種挑的是：每堂課都要說、卻容易照中文直翻而說錯或說不出口的（`how do you say that`、`what did you think of`、`five more minutes`、`me neither`）。這種說法本身就是直白的講法，所以有幾個沒有附「直白也可以的說法」；說明寫它和直翻差在哪裡，而且只寫一般人都會犯的那種直翻。
- **老師的話更短**：一次只做一兩件事，一行最多問一題。
- **對話裡學生的句子短、用字簡單，話題是生活的**（週末、演唱會、旅行、做菜、看電影、咖啡店）。
- **學生句子裡的錯只出現在講糾正和講解的兩個單元**（`tx110`、`tx111`），每一個都在同一段裡改過來，那一行的說明寫了錯在哪裡。其他四個單元學生的句子是對的英文。理由：聽讀、你來說、重述的時候，整段對話是被照著聽、照著說的；沒有改過來的錯會跟著學進去。
- **「用對的說法把他的話回一次」是做法，不是固定的幾個字**，做不成說出口的題。它放在對話裡（`tx110`），由「你來說」和第三步「說一句」來練；「先聽再接話」的題裡，對方那一句帶著錯的時候，示範的那一句也是先這樣回。
- 其餘照第一批：每個說法三個場合、說明最多 70 個字、每個說法都出自它那一篇的對話。

**對回 23.2**：情境取自真的會遇到的場合、同一個說法配不同的情境；和母語對照著教，就是「短而正確」那一半的寫法；接話的幾種動作（回應、追問、重述對方的意思、說一點自己的）分在前三個單元；糾錯照那一列寫的，提示和直接給答案各有適用的情況，說明不寫哪一種比較有效。

**校對與驗收**（2027-01-02，合併之前做的）

- **驗收指令全過**：`validate:content`（德文、英文、法文，個資檢查的清單 8 項）、`npm test`（90 個測試檔、1685 題，另有 1 題跳過；用 UTC 再跑一遍相同）、`npm run build`（含不公開教材和個資的檢查、站內獨立頁面的檢查）。放在最新的 `main`（德文補 A1 後半那一批之後）上面跑的。
- **內容的測試多了四條**（`scripts/lib/content-en.test.ts`）：今天的路開新單元的順序；核心名單照那個順序；已經聽讀過 `tx101` 的人，下一個新單元是 `tx107`、不是 `tx102`（拿真正的內容去跑 `pickToday`）；句號在後引號裡面的句子另外寫了念法。
- **兩輪校對**（第 14 節第 41 點選的做法）
  - 第一輪：另一個沒看過草稿的 agent 逐行讀完六段對話和 90 個場合，30 個說法都查了字典（Longman、Oxford Learner's、Wiktionary；Cambridge、Collins、Merriam-Webster 擋自動讀取，沒有查成，也沒有繞過去）。英文本身沒有找到不是設計好的錯。列了一定要改的 4 項、該改的 11 項、可以更好的 19 項。
    - 一定要改的：兩條說明把用法說錯了（「at the end 後面要接 of」；「What a shame 只用在小事」，Longman 那一條的例句正好相反）；兩個先聽再接話的場合，對方那一句帶著錯，那一題裡卻看不到對的說法。
    - 該改的：「問看法不能用 how」說得太寬；相鄰兩個單元的說法（what happened next、go on）情境分不出來；四個查不到依據的標記（mix up 的「口語」、get started 的「比較口語」、Oh dear 和 well spotted 的「英式」）；學生問句裡的錯（he said me、in the weekend）那一行沒有說明，整段讀完會以為 in the weekend 是美式的說法；一句對方的話會把人帶到第一批的說法。
    - 全部改了。可以更好的也大部分改了：功課不再和第一批的重複；worksheet 譯成學習單；幾句老師的話改得比較像對成人學生說的。
  - 第二輪：改完之後，再一個沒看過草稿、也沒看第一輪報告的 agent 從頭逐行讀。214 句英文（192 句會念出來的、22 句直白的說法）沒有找到錯。列了一定要改的 1 項、該改的 8 項、可以更好的 20 項。
    - 一定要改的：第一輪改過的那條說明還是教了一條錯的規則（「覺得怎麼樣」別直翻成 how；How was it? 是對的）。
    - 該改的多半是同一種：只看情境，說出來的是另一個同樣自然的說法（You must have been… 對 That must have been…；How was…? 對 What did you think of…?；five minutes left 對 five more minutes）。情境都改到指得到要的那一個。這一條寫進了 CONTENT.md。
    - 它另外查到一件語音的事（下面）。
    - 它的獨立性有一個小缺口：暫存資料夾是共用的，它看到了前一輪留下的檔名和存下來的字典網頁（報告和筆記沒有打開）。
  - 兩輪之後，我把六段對話和 30 個說法從頭再讀了一遍。第二輪之後的修改沒有第三個人再讀：改的是情境、中文、說明和七句英文；其中六句是照它給的字改的，一句（票是姊姊幫「我們」弄到的，後面的「我們沒趕上車」才接得上）是我照它指出的問題自己改的。
  - **沒有照做的一項**：兩輪都指出新的 `k144`（I'd say）和第一批 `k119`（as far as I know）有兩個情境靠得近，要分開得改第一批的情境。使用者選的是第一批不動（第 47 點），所以沒有改；會不會真的分不出來，用過再看。
  - 會英文的人抽看：沒有做。
- **語音**（在開發的 Mac 上，六個英文人聲，比聲音檔；細節和寫法在 CONTENT.md）
  - 192 句都掃過容易出事的寫法（同形異音的字、感嘆詞、引號、冒號、連字號、刪節號），掃到的每一句都拿去比：concert、second、evening、house、August、number、minute(s)、現在式和祈使句的 read、dreamed／dreamt、cosy、ate、Hmm、Ha!、Ah、Oh dear、Uh-huh 都沒有念成別的字，也沒有被拼成字母。
  - 寫的時候換掉的：對方那一句裡的 `'learned'`，有兩個聲音對不出來，換成 `'dreamed' or 'dreamt'`。
  - **另外寫念法的 7 處，是兩種新的情況**：
    - 引號不會讓字變重。`'Wait' needs 'for' after it.`、`'Listen' needs 'to' after it.` 裡的 for、to 念出來和沒有引號時一模一樣，是弱讀，而那正是要聽清楚的字。念法換成同音的 `four`、`too`（2 處）。
    - 句號在後引號裡面、後面還有句子的（`'Spent the evening with my friends.' I'll change it.`），語音把句號念成逗號，兩句連在一起；第二輪的校對查到，我用六個聲音重比過。念法只把句號移到引號外面，字一個都不換，畫面上的寫法不變（5 處：`tx111` 三行、`tx112` 一行、`k147` 對方那一句）。
  - 只能在手機上聽的：Uh-huh 聽起來像不像一聲「嗯哼」；cosy（三個聲音只是最接近，沒有完全對上）；靠語調發問的句子（`The key was where?`、`Pass on?`、`Same time next week?`）；`'in the weekend' or 'at the weekend'` 兩個介系詞的對比。
- **在內建瀏覽器用手機尺寸看的**（乾淨的資料、開發伺服器；看完把測試用的資料庫刪掉了）
  - 文章清單：教課 12 篇，順序是 `tx101`、第二批的六個、第一批其餘的五個。
  - 新單元的閱讀：點一個字看到那一行的中文和說明，學生那幾行（故意寫錯的句子）的說明也看得到。「你來說」輪到自己只有情境，看答案才有那一句和中文。
  - **照使用者手機上的狀況走了一遍**（把今天點成英文，聽讀完 `tx101`；之後每次把測試資料庫裡的日期往前挪一週，當成下一個英文日）：
    - 下一個英文日：複習 3 題（how did it go、that sounds、what was it like）；聽讀是 `tx101` 的第二次（只聽，再「你來說」）。
    - 再下一個：複習 4 題（到期的三題，加 tell me a bit more about）；先重述 `tx101`，接著開的新單元是 `tx107`「接話：先反應，再問一句」。
    - 再下一個：複習 7 題，到期的四題加第二批的前三個（lucky you、what did you think of、what happened next）；聽讀是 `tx107` 的第二次。第一批後面的說法沒有搶在前面。
  - **看答案的那一塊**：165 個場合都量過。375×647、375×667、360×740、390×844 四種尺寸全部放得下（最高的一個 344px，和第一批最高的一樣）。375×553 有 24 個要在那一塊裡面捲（第一批 12 個、第二批 12 個）；320×568 有 69 個。
  - 內建瀏覽器不發聲、註冊不了 Service Worker：聲音、離線、更新要在手機上看。
- 這一批沒有改程式，首頁一開始要載的程式大小不變。

**部署**（2027-01-02）

- 推上去之前：新增的每一行和 commit 訊息都掃過有沒有使用者自己的事（第 14 節第 45 點）；這個 repo 的 PR 沒有自動檢查，所以在本機同一版上跑過整套驗收。推、開 PR、合併各問了使用者一次。
- PR #23 合併成 `a2adc3c`；部署那一次（`53304882900`）驗證、測試、建置、發佈都成功。線上核對：
  - 首頁載入的腳本裡，版本是 `0.1.0 (a2adc3c)`。
  - `content/en` 的四個檔、`content/de` 和 `content/fr` 的 `pack.json` 和 `texts.json`、行前八天那一頁，抓下來和 repo 逐位元一樣。
  - 線上的英文是 12 篇、55 個說法、165 個場合；開新單元的順序是 `tx101`、`tx107` 到 `tx112`、`tx102` 到 `tx106`；每一筆都有 `checkedOn`；另外寫念法 7 處。
  - `sw.js` 的離線清單裡有英文那一塊程式和行前八天那一頁。
- 內建瀏覽器不發聲、註冊不了 Service Worker：聲音、離線、更新是請使用者在手機上看的。

**上線之後請使用者在手機上看的**

1. 英文的文章清單變成 12 篇，第二個起是新的六個。原本的進度都還在。
2. 下一個英文日：複習是上次那一段的說法；聽讀是上次那一段的第二次。再下一次開的新單元是「接話：先反應，再問一句」。
3. 聽另外寫念法的那幾句：`tx111`「一起改他寫的句子」裡學生念句子的三行、`tx112` 學生念題目的那一行，引號裡的句子念完有沒有停一下；說出口的題 `'Wait' needs 'for' after it`、`'Listen' needs 'to' after it`，for 和 to 聽不聽得清楚。
4. `Uh-huh. Go on.` 聽起來自不自然；不自然的話換成 `I see. Go on.`。
5. 說出口的題，看答案的那一塊用不用捲。

**結果**（2027-01-02）：問的是「手機上看過英文的新單元了嗎？」，使用者回覆「看過了，正常」。沒有逐項回報，所以下面這些還是沒有一項一項確認到：

- 第 2、5 項當天看不到全部：第二批的新說法要等新單元聽讀過的隔天才進複習，照週表還要再過幾個英文日。
- 第 3、4 項（另外寫念法的那幾句、`Uh-huh. Go on.`）：使用者沒有說有問題，但沒有一句一句說。

**還沒做、要知道的**

- 這一批只有內容和文件。內容是連線時直接抓新的，部署之後下一次連線打開就看得到，不用等程式更新（第 12 節）。
- `k144` 和第一批 `k119` 的情境靠得近（上面「沒有照做的一項」）。
- 核心集 55 個，上限 60：開會那一批開始之前要先決定提高上限，還是把早就穩了的移出去。
- 開會那一批還沒寫。寫之前要問：接在教課後面，還是和教課輪流。

## 24. 德文補 A1 後半的八篇短文：設計與驗收

德文課會停一陣子。使用者決定停課的時候週表上那兩天都留給德文，用新的原創短文補 A1 後半還沒學到的（第 14 節第 46 點）。八篇的草稿是「教材與學習內容規劃」那個 session 寫的；這一節是把草稿放進站的經過：內容、順序怎麼排、校對、語音、驗收。

### 24.1 內容是什麼

八篇 `tx028` 到 `tx035`，四個主題各兩篇（一篇對話、一篇短文），直接寫在 `content/de/texts.json`：

| 篇 | 形式 | 帶的文法 | 字數 | 新字 |
| --- | --- | --- | --- | --- |
| `tx028` 上週末做了什麼 | 對話 | 過去式（Perfekt）：haben 加過去分詞 | 86 | 0 |
| `tx029` 昨天的一天 | 短文 | 同上；可分動詞和 -ieren 動詞的過去分詞 | 83 | 0 |
| `tx030` 出差回來 | 對話 | 過去式：移動、起床、停留用 sein | 97 | 1（erst） |
| `tx031` 去湖邊的一天 | 短文 | sein 和 haben 混著出現 | 85 | 1（kalt） |
| `tx032` 請問車站怎麼走 | 對話 | 對 Sie 的命令式；直走、左轉、右轉 | 93 | 4（geradeaus、links、rechts、Fuß） |
| `tx033` 留給室友的紙條 | 短文 | 對 du 的命令式 | 86 | 5（Mach、Kauf、Nimm、Iss、ruf） |
| `tx034` 挑生日禮物 | 對話 | gefallen 加第三格；比較級；am besten | 94 | 1（besten） |
| `tx035` 新的工作 | 短文 | 比較級加 als | 101 | 0 |

- 合計 86 行、725 個字、新字 12 個。前四篇是第一級，後四篇第二級。
- **幾乎不用新字。** 題庫 103 個動詞的過去分詞站都認得，所以過去式那四篇是在熟的字上練新的文法，不是兩樣一起新。站不認得的是對 du 的命令式短字（Mach、Kauf、Nimm、Iss、ruf）、方向的字、`erst`、`kalt`、`am besten` 的 `besten`；每一個在它出現的每一行都有備註。`tx033` 剛好用滿一篇 5 個新字的上限。
- **命令式和比較沒有文法卡**（過去式有 g37 到 g40）。這一批把說明寫在那一行的備註裡；要不要補卡，用過再看。
- 每一篇的「說一句」挑的是換幾個字就能講自己的事的那一句，提示裡寫了換字時最容易踩到的地方（助動詞、冠詞的格、要變音的比較級）。
- 字表：加一筆名字 Berlin（`wd190`）；三個原本就有的詞條補上這一批用到的意思（`denn`：問句裡的語氣詞；`doch`：建議裡的語氣詞；`gern`：回答謝謝的「不客氣」）。只加不減：先前的篇用到 gern 的五行都還合用，denn、doch 先前的篇沒有用到。
- 人物用字表裡已經有的名字（Lena、Tom），沒有任何真人的資料。Mia 不拿來當別人：它是「自我介紹」（`tx016`）那一篇的「我」，用「我」寫、沒說是誰的文章會被當成同一個人。`tx035` 用「我」講換工作，第一句先說是誰（Ich bin Tom.）：使用者選的（第 14 節第 46 點）。全部自己寫：拿每一句去比不公開那一包的句子和文章（458 句），一模一樣的只有 Hallo!、Und du?、Ja.、Vielen Dank! 這種招呼語，最接近的是「週末過得怎麼樣」「你們做了什麼」這兩句哪裡都有的問句。
- 沒有寫的主題：看病、衣服、天氣。題庫沒有這些字，在「一篇最多 5 個新字」之下寫不出自然的短文。所有格（sein／ihr）、序數、würde 也還沒排。

### 24.2 使用者決定的

使用者的決定和其他選項記在第 14 節第 46 點：

- 停課的時候那兩天都留給德文，補 A1 後半還沒學到的（沒有照建議；建議的是練還沒練過的課堂對話）。
- 這八篇排到其他公開短文的前面（建議的）。
- `tx035`「新的工作」開頭加一句，交代是故事裡的誰在講（建議的）。這一題是推上去之前問的：分支一推就公開，之後改不掉。

### 24.3 順序怎麼排

**今天的路怎麼挑新的一篇**（第 11 節）：上一篇還沒「只聽」過就不開新的；要開的時候，先開不公開那一包 `week` 名單上還沒開過的課堂對話，再來是公開的、沒標 `listOnly` 的，照 `order`。這八篇後來才寫，照寫的先後接在最後面（28 到 35）的話，要等原本十二篇裡還沒開過的都開過才輪得到；原本那十二篇在使用者的裝置上開過幾篇，這裡看不到。

問使用者之前，三個做法各自用站自己的 `pickToday` 跑過（假設幾種「還上課幾週、停課幾週、一週幾天德文」；工具不在 repo 裡）：

| 做法 | 還在上課的週 | 停課之後 | 要誰記得做什麼 |
| --- | --- | --- | --- |
| 八篇的 `order` 排到最前面（使用者選的） | 照舊先開課堂的對話。那一週課堂的對話做完了還有德文日、或那一週沒有放新的對話時，開的是這八篇，不是原本的短文：一週三個德文日的話，大約兩週用掉一篇 | 沒有新的課堂對話，站自己接著一週開一篇；八篇走完才回到原本還沒開過的短文 | 沒有 |
| 停課那一週把八篇列進不公開那一包的 `week` | 完全不變 | 從停課第一週準時開第一篇 | 停課那一週要有人記得放上去（每次放都要先問使用者）；只有登入過的裝置有效；忘了就和下一列一樣 |
| 什麼都不動 | 不變 | 先把原本還沒開過的短文一週一篇開完才輪到：還剩十篇的話，八篇要到第十一週才開始 | 沒有 |

- **為什麼建議第一個。** 站沒有辦法知道哪一天開始停課，那個日子也不寫進公開的內容；所以「準時」只能靠那一天有人去做一件事。排 `order` 的做法沒有要記得的事：課堂的對話不再有新的，站就自己接到這八篇。和法文準備單元用的是同一個理由（22.2）。
- **代價**（問的時候寫在選項裡）：停課前可能先用掉幾篇。八篇用完之後接的是原本的短文，所以不會沒有東西可以開。
- **怎麼做的。** 八篇的 `order` 是 8 到 15，原本十二篇的 16 到 27 不動。比 16 小的號碼沒有人用：2026-12-30 拿掉的那十五篇在不公開那一包裡排在 10000 以上。這樣原本的十二篇一個字都不用改（和上一版逐位元相同），組稿表也不用動。
  - `texts.json` 整個檔照 `order` 排，所以八篇在檔案的最前面：`texts:de` 重跑時本來就照 `order` 寫，檔案的順序和它一樣，重跑才不會動到檔案（有測試）。
  - 程式沒有改：今天的路、文章清單本來就照 `order`。文章清單上，這八篇排在各級的最前面。
  - 讀聽紀錄是照 id 記的：已經開過的舊短文照樣輪到只聽和重述，還沒開過的排到八篇後面（有測試）。
  - 沒登入的裝置也一樣：這個做法不靠不公開的那一包。
- 之後真的要某一篇馬上開，還是可以把它列進 `week`：`private:check` 對的是公開和不公開合起來的文章，列公開的 id 會過（試過）；列不存在的 id、重複的會被擋。

### 24.4 校對

照使用者選的做法（第 14 節第 41 點）：自動檢查、寫的人自查、獨立校對兩輪、語音逐句比對、查字典。前兩層和第一輪獨立校對是寫草稿的那個 session 做的（它的第一輪改掉了三處會教錯的文法說明和七處情節不順的句子）；放進站之後做的是下面這些。

- **第二輪獨立校對**：一個沒看過草稿、也沒看過先前校對紀錄的 agent 從頭逐行讀（只回報、不改檔）。除了德文、中文、備註、關鍵字、說一句，另外給它一份「每一個字在畫面上點下去列出哪一筆註解」的清單，請它整份逐字看。
  - **德文沒有找到錯。** 42 個動詞形（助動詞、過去分詞、命令式）逐一對過辭典；情節、問答、關鍵字都對得上。
  - **一定要改的兩項，都是註解會誤導、備註又沒補救**（這兩項我自己看那份清單時也各自抓到）：
    - `tx030` 的 zu einem Kunden：站把 Kunden 標成複數，其實是單數第三格（der Kunde 除了主格都加 -n）。
    - `tx034` 問句裡的 denn：站顯示「因為」，其實是語氣詞。
  - **建議的二十幾項，採用了大部分，連上面兩項一共改了 57 處**：
    - 備註 24 處（7 處新加、17 處改寫），補上那一行真正難的地方：frühstücken 不是可分動詞；對 Sie 的命令式 Sie 要留著；lade 為什麼有 -e；Iss 為什麼只去掉 -t；die Fenster 是複數；mit dem Essen warten；noch 加比較級；seit 配現在式；要變音的比較級；口語的 Die ist …；過去式的行裡 habe 不是「有」。
    - 中文 21 處：和先前十二篇同一句德文配同一句中文（Hallo＝哈囉、Vielen Dank＝非常感謝、Schönen Tag noch、Café＝咖啡廳、Chef＝老闆；「你來說」時中文就是提示）；幾句改得更貼德文（「去了一位客戶那裡」帶得出 zu einem Kunden；「去上班了」看得出是過去）。
    - 「說一句」的提示 7 處：換字時最容易踩的地方（搭飛機是 geflogen、Zum／Zur、einen、複數的 gefallen、要變音的比較級）。
    - 關鍵字 1 處（`tx034` 加上情節的錨點 zu einem Konzert）；字表 3 筆（24.1）。
    - **德文句子只改了一處**：`tx033` 原本是 … und bringt Obst.，照建議改成母語者比較常說的 mitbringen。寫成一句（… kommt meine Schwester und bringt Obst mit.）時，站會把前面的 kommt 也配到句尾的 mit，顯示成 mitkommen（一起來）；所以拆成兩句：Am Samstag kommt meine Schwester. Sie bringt Obst mit.
    - 備註原本寫的「字根」都換成「字幹」，和文法卡、動詞題庫的用字一致；原本寫「第 9 行」「第 6 行」的備註改成「這一句」「下一句」：閱讀的畫面不顯示行號。
  - 沒有照改的：標題「昨天的一天」留著（和「上班的一天」「去湖邊的一天」同一個句型）；`Gehen Sie dann links.`、`Das Geld ist in der Küche.`、`Iss bitte alles!` 它自己判斷不用動（更道地的說法會多一個新字）；`Uhr` 在「幾點」裡顯示「錶／鐘」、`meine` 多列一筆 meinen，是站原本的行為，要改得動題庫，這一批不做。
  - **改完請同一個 agent 只看改過的 57 處**：55 處對；2 處說明寫得太絕對、有反例，又改了一次。
    - `tx029` 的提示原本寫「整點才說 Uhr」：正式的說法非整點照樣有 Uhr，站自己的時間題就收 fünf Uhr dreißig。改成「七點半口語說 bis halb acht，halb 後面不加 Uhr」。
    - `tx035` 原本寫「seit 配現在式，不用過去式」：seit 也可以配完成式（從那時起就沒有再…）。改成「這份工作現在還在做，所以用現在式」，和文法卡 g53 一致。
    - 它另外提的六處用字也照改了（Kunden 的備註點破「字形和複數一樣」；nach 不接帶冠詞的國家，美國是 in die USA；口語的 Die ist … 只拿來指東西；lade「要有 -e」；一句中文）。這六處沒有再看一輪。
    - 唯一改到德文的那一句它看過：對、自然，中文跟上了，註解也對了。改後的註解清單沒有新出現的誤導。
  - 兩輪都看完之後又動了兩處德文，都沒有再請校對的 agent 看；站的檢查、點字註解、語音都重跑過：
    - `tx035` 照使用者選的在最前面加了一句 Ich bin Tom.（和 `tx016` 的 Ich bin Mia. 同一個句型）。
    - `tx031` 裡同行的朋友原本叫 Mia，換成 Lena（兩行，只換名字）。另一個 session 複核時指出：Mia 是「自我介紹」那一篇的「我」，在這一篇卻變成敘事者的朋友，兩篇對不起來。
- **查字典**（使用者選的那一層）：校對的 agent 把新字、固定說法、每一個命令式和過去分詞、兩個語氣詞拿去對 Duden、DWDS、德文維基詞典，寫明每一條讀到的是哪一部的哪個詞條。我另外自己抓了德文維基詞典的變位表，用程式把這八篇用到的 38 個題庫動詞逐一對過：題庫寫的過去分詞和助動詞全部一樣，八個命令式的字形也對。
  - 新字和說法都對得上：erst（才）、kalt、geradeaus、links、rechts、zu Fuß、am besten、zumachen（口語的「關上」）、Dienstreise、sich etwas nehmen、mit dem Essen warten、Gern（回答謝謝）。`Schönen Tag noch` 只有 DWDS 有詞條。
  - 字形都對：命令式 mach、kauf、nimm、iss、ruf an、warte、arbeite、lade ein；過去分詞和各自用 haben 還是 sein。`schwimmen` 兩種助動詞都有，文裡的 sind … geschwommen 沒錯。
  - 辭典說法不一的一處：命令句裡的 doch（強調、不耐，或把命令變成建議）。備註只說「在這裡」是建議，不寫成通則。
  - 整句找不到佐證的：`Gehen Sie dann links`、`Nimm dir bitte etwas!`、`Warte … nicht mit dem Essen`，辭典只收句型和搭配。
- **沒有母語者看過。** 自然不自然是 AI 的判斷；使用者可以請老師抽看一兩篇（第 14 節「還沒定」）。

### 24.5 語音

站用裝置的合成語音念每一行；德文沒有另外寫念法（`say`）的行，查的是照 `text` 念對不對。做法和法文一樣（20.6、22.4）：聽不到聲音，所以用開發的 Mac 上的 `say` 把那一行和「只把一個字換成照念法拼的寫法」的版本各合成一次，比聲音檔。這台 Mac 的德文人聲只有 Anna，就是站會挑的那一個（第 10 節）。

- **86 行每一行都合成過**，看長度和每個字母花多久：沒有哪一行特別慢（把字拼成字母念、把縮寫展開時會這樣）。
- **87 處、78 個字逐字比過**：交辦指名的命令式短字和 geradeaus，加上外來字、名字、複合字、有 st／sp 的字、母音長短會念錯的字。結果：
  - 34 處和一個照念法改拼的寫法**聲音完全一樣**（Chef＝Scheff、Lena＝Lehna、erst＝ehrst、links＝lingks、Geburtstag＝Geburtztag、später＝schpäter、billiger＝billigger…）。另外 10 處只確認了換大小寫（或同一個音的另一種寫法）聲音不變，不算查到念法。
  - **命令式的短字沒有念錯的跡象。** Mach、Kauf、ruf、Warte、arbeite、lade：放在句首大寫、或寫成小寫，聲音都一樣，和試過的幾種念錯的拼法（Maach、Match、Kaff、ruff、Wahrte、Latte）都不一樣；`Nimm` 和把 i 拉長的寫法（Nihm）差得很清楚；`Iss` 沒有被拼成字母念（離 ISS、I S S 最遠），和長音的 Ihs、和 Eis 都不一樣。
  - **geradeaus** 最接近拆開寫的 gerade aus，離「把 eau 當成法文念」的 gerados 最遠。
  - 其餘 43 處比不出完全一樣的，但也沒有一處和念錯的拼法一樣。它們都是很常見的字（Berlin、Museum、Büro、Musik、Bus…）。`Job` 不是照德文字母念（離 Jopp、Yob 都遠）；`E-Mails` 最接近照英文念的拼法。
- **沒有一行需要另外寫念法。**
- 這個方法在德文上的幾個坑（寫下一批的人要知道，細節在 CONTENT.md）：
  - 語音會先把 ß 當成 ss：Iß 和 Iss、Fuß 和 Fuss 的聲音一樣不能當證據。
  - 一行裡第二句開頭的字（句號後面）換成小寫，語音就不把它當成新的一句，整段的聲音都不一樣；對照的拼法要留著大寫。
  - 加連字號、拆成兩個字的拼法會動到語調，聲音不會完全一樣，比值只有 1 上下，不能當結論。只有「完全一樣」才算數。
  - 不存在的拼法有時會被語音當成別的字：Jobb 和 Job 的聲音一樣，因為它認得動詞 jobben 的字幹。
- 驗不到的：手機上同名的聲音是不是和 Mac 上念得一樣；下載的高品質聲音；使用者的手機上德文實際選的是哪一個聲音。所以上線之後請使用者聽 24.7 那幾句；使用者聽過，回覆「都正常」（沒有逐項）。

### 24.6 驗收

放進站之後、推上去之前做的（2027-01-02）：

- **驗收指令**全過（接在英文進站之後的 `main` 上跑的）：90 個測試檔、1681 個測試（另外 1 個本來就跳過）；建置後的個資檢查和站內頁面檢查也過；整套測試另外在 UTC 和換日線另一邊的時區各跑一遍。worktree 裡有個資清單，檢查確實有跑（清單 8 項）。
- **原本的內容沒有被動到**：原本十二篇和上一版逐位元相同；字表除了補說明的三筆和新加的一筆，其他 186 筆相同。重跑 `texts:de --force` 之後整個檔一個字都沒變（`scripts/lib/texts-de-core.test.ts`）。
- **新的測試**（`scripts/lib/content-de.test.ts`）看真正的內容：
  - 原創短文的規格：每篇 80 到 120 個字；新字出現的每一行備註裡都寫到那個字；備註和提示不寫「第幾行」。
  - 順序：拿真正的內容跑 `pickToday`。沒有課堂的對話可開時，照順序開八篇，走完才是原本的十二篇；課堂的對話還是最先；裝置上已經開過的舊短文不受影響。
  - 實際的句子點字查到的是哪一筆（`tx033` 拆成兩句之後 kommt 不再被配成 mitkommen）。
  - `tx035` 的第一句交代是誰在講；Mia 這個名字只出現在「自我介紹」那一篇。
  - 把關鍵的地方各弄壞一次，確認測試抓得到：把一篇的 `order` 改回 28、兩篇的 `order` 對調、替一篇加上 `listOnly`、把 `tx033` 那兩句併回一句、備註寫回「第 9 行」、新字的備註換成沒提到那個字的、字表的 denn 改回原本的意思、把一篇刪到剩三行、拿掉 `tx035` 開頭交代是誰的那一句、把 `tx031` 的朋友改回 Mia。十種測試都抓得到，而且都是 `validate:content` 自己不會擋的。
- **畫面**（內建瀏覽器，手機寬度，乾淨的資料）：文章清單上八篇排在各級的最前面，每一篇有可理解度的標示（命令式那兩篇是「有一點新」，其他「好讀」）；今天的路開的第一篇是「上週末做了什麼」，走到「說一句」，加長的提示放得下；點 Nimm 顯示整句中文和備註，點 kommt 是 kommen，點 denn 看得到補上的意思；最長的一條備註沒有超出畫面。
- 內建瀏覽器不發聲、註冊不了 Service Worker：聲音和更新要在手機上看。

**部署**（2027-01-02）：PR 21 合併成 `3d073c5`。

- 合併之前 `main` 又多了一筆（法文首頁的資源，PR 20）。這個 repo 的 PR 沒有自動檢查，所以先在本機把最新的 `main` 和這個分支試著合在一起：沒有衝突，整套驗收在合起來的結果上全過。合併之後 `main` 的內容和試合的那一份是同一棵樹。
- 部署那一次（`53262523876`）驗證、測試、建置、發佈都成功。
- 線上核對：
  - 首頁載入的腳本裡是 `3d073c5`，設定頁寫的版本是 `0.1.0 (3d073c5)`。
  - `content/` 的 21 個檔（德文 13、英文 4、法文 4）抓下來和 `main` 逐位元相同。
  - 線上的德文是 20 篇，最前面八篇是 `tx028` 到 `tx035`（`order` 8 到 15）；字表 190 筆，最後一筆是 Berlin。
  - 行前八天那一頁和 repo 一樣，`sw.js` 的離線清單 28 筆裡有它。
- 在內建瀏覽器用 375 寬開線上的站：文章清單第一級 14 篇、第二級 6 篇，八篇各排在最前面；「新的工作」的第一句是 Ich bin Tom.。
- 聲音要在手機上聽（24.7）。這一次動的是內容、測試和文件，站的程式沒有動，所以沒有另外請使用者看離線和更新。

### 24.7 上線之後請使用者在手機上聽的

1. 「留給室友的紙條」整篇：五個命令式的短字（Mach、Kauf、Nimm、Iss、ruf … an）聽起來是不是一個字，不是一個一個字母。
2. 「請問車站怎麼走」第 2、3 行的 geradeaus。
3. 「新的工作」第 2 行和最後一行的 Job；「昨天的一天」倒數第二行的 E-Mails；「出差回來」第 2 行的 Berlin。
4. 文章清單：八篇在第一級、第二級的最前面。
5. 排到德文、又沒有新的課堂對話的那一天，今天的路開的是不是「上週末做了什麼」（那一週的課堂對話還沒做的話，會先開它）。
6. 有不對的告訴我是哪一句、設定頁「德文的聲音」選的是哪一個。

**結果**（2027-01-02）：問的是「手機上聽過那幾句之後，結果怎麼樣？」，使用者回覆「都正常」。沒有逐項回報，所以下面這些還是沒有一項一項確認到：

- 第 1 到 3 項的那幾個字：使用者聽起來沒有問題，但沒有一個字一個字說。手機上德文選的是哪一個聲音沒有問（第 6 項是有不對的才要回報）。
- 第 5 項要等到排到德文、那一週的課堂對話又已經做完（或沒有新的）的那一天才看得到；回報的那一天是不是這樣的一天，這裡不知道。

### 24.8 這次沒有做的、還沒驗到的

- 沒有母語者或老師看過（24.4）。
- 手機上的聲音：使用者聽過，回覆「都正常」，沒有逐字確認（24.7）。
- 今天的路在手機上是不是先開這八篇：要到那一天才看得到（24.7 第 5 項）。
- `addedOn` 寫的是 2027-01-02，和上線是同一天，不用改。
- 站在點字註解上原本就有的幾個小毛病沒有動：`Uhr` 在「幾點」裡顯示「錶／鐘」；過去式的行點助動詞顯示「haben＝有」「sein＝是」（這一批用備註說明）；所有格前面的 `meine` 多列一筆動詞 meinen。
- 命令式和比較的文法卡。

## 25. 每個語言的三步隨時可以做、計畫頁：設計與驗收

把整個站當成使用者從頭走過一遍之後排的第一批（第 14 節第 48 點）。這一批只動「怎麼找到路」：複習怎麼排、聽讀怎麼排、使用者的資料都沒有動。

### 25.1 走過一遍看到的

在全新的裝置上把線上的站走了兩輪，各走到第 15 天（德文、法文、英文）。和這一批有關的：

1. 首頁只有週表排到的那個語言有三步。別的語言的三步用網址開得起來，畫面上沒有入口。
2. 語言首頁是十幾個並排的入口（複習一輪、文章、句子庫、文法卡、錯誤模式、週計畫、七種練習各自的範圍）。沒有「下一步」，也看不出走到哪裡。
3. 不是週表排到的語言、或彈性日，做完複習主要的按鈕是「今天先到這裡」，聽讀變成次要的。那些日子站給的只有一小輪複習。
4. 三步裡面左上角一律是「‹ 首頁」，從語言首頁進去也回不到語言首頁。
5. 文章清單看不出哪幾篇做過、做到第幾次、下一篇是哪篇。
6. 每天的量差很多，事前看不出來：同一個語言有的日子只有「聽一遍」，有的日子是複習 10 題、重述一篇、新的一篇聽讀四小段、說一句。首頁只寫「聽讀一篇」。
7. 到期的題超過一輪的上限時只出一輪的量，剩下的畫面上沒有交代。
8. 英文在全新的裝置上第一天沒有複習（新的說法要等那一篇聽讀過）。規則沒有錯，但三步上只寫「沒有到期」。

另外查了別的 app 怎麼排首頁、課程的地圖、到期的預告，和學習研究怎麼說進度的顯示、自己選和照排的。結論用在下面各小節；筆記只在本機。

### 25.2 三步寫明今天做什麼

字都從 `src/app/services/steps.ts` 來（純函式，吃 `loadLangToday()` 的結果），首頁和語言首頁用同一份。畫的是 `src/app/screens/Steps.tsx`。

| 步 | 寫什麼 | 語言首頁多的那一行小字 |
| --- | --- | --- |
| ① 複習 | 「複習 8 題」：現在開一輪會有幾題，到一輪的上限為止。做過了是「複習」，沒有題可出是「沒有到期」 | 「到期 5 題、新的 3 題」。到期的比這一輪出的多時寫「到期 23 題，這一輪做 10 題」。新題要等那一篇聽讀過的語言（英文）沒有題時寫「聽讀過一篇之後，隔天起才有題」 |
| ② 聽讀 | 哪一篇、這一次做什麼：「聽讀〈…〉」（第一次）、「只聽〈…〉」（第二次）、「重述〈…〉」（第三次；不用開口的語言是「重聽〈…〉」） | 這一次的內容：「第一次：聽、讀、再聽」「第二次：只聽，再換你說」「第三次：不看原文，用自己的話說一次」 |
| ③ 說／看 | 「說一句」或「去看一段」 | 「拿那一篇的一句，換成自己的事說出來」；「開一段站外的影片，看完回來按「看了」」 |

- **當天另外有一篇要先重述**（`pickToday` 的 `before`）：語言首頁寫兩篇的名字，「重述〈…〉，再聽讀〈…〉」，那一列不再放小字。首頁今天那張卡一列只有一行，寫短的：「重述一篇，再聽讀〈…〉」。這兩處一整天都寫同一句，做完只是打勾。首頁語言那一列更窄，只寫接下來要做的那一篇：先是「下一步：重述〈…〉」，重述做完換成「下一步：聽讀〈…〉」（`nextLine`）。
- **名字太長的寫短的**（`shortTitle`）：名字裡有全形冒號、冒號前面那一段不超過 8 個字的，三步和首頁那一列只寫冒號前面那一段（英文的單元是「接話：先反應，再問一句」這種寫法）。計畫頁和文章本身寫全名。
- 第一步的兩個數字（到期的、新的）是照現在會出的那一輪算的（`services/round.ts` 的 `dueRoundMix`，和 `countDueRound` 同一個排法、同一個固定的種子）。只是數，不改怎麼排。
- 三步還是從紀錄推導（`core/daily.ts`），這裡只多了字。

### 25.3 語言首頁

由上到下（`src/app/screens/LangHome.tsx`）：

1. **今天可以做的。** 這個語言今天的三步，一步一列，每一列兩行（25.2）。下面是同一顆主要的按鈕：「開始」→「接著聽今天這一篇」→「接著說一句」（或「接著去看一段」）；三步都做完寫「今天做完了」。
   - **不看週表**：不管今天排到誰、是不是彈性日，這裡都是完整的三步（`loadLangToday(…, flex: false)`）。週表只決定首頁今天那張卡。
   - 右上角照舊寫「到期 N」（到期、有練習可出的題數）。
   - 從這裡開始的網址帶 `back=lang`（25.6）。
   - **今天做過一輪、還有到期的題**：按鈕下面多一顆次要的「到期的還有 N 題，再複習一輪」，開的是不走三步的那一輪（`round?src=due`），做完可以「再一輪」。一輪的上限是建議的量，不是門檻（LEARNING.md 第四節「可手動繼續」）。
   - 回到前景就重算，和首頁一樣。
2. **計畫到哪裡。** 兩條：文章（走完幾篇、進行中幾篇、還沒開幾篇）、題目（穩了、正在記、還沒見過）。各一條橫的比例條加一行字，數字的定義在 25.5。下面一個連結「看整個計畫」。德文多一行：新的題目現在從週計畫的哪一段來。
3. **自己挑著練。** 原本攤在這一頁的入口都收在這裡，平常是收著的一列，點了才展開：文章、句子庫、文法卡、錯誤模式、每個練習（「全部」一列，其他範圍照舊收在「依範圍」裡）。
   - 展開過之後，這次打開站的期間都維持展開（記在記憶體裡，不存）：挑一個範圍練完回來，不用再點一次。記的只有最外面這一層；裡面每個練習的「依範圍」照舊每次都是收著的。
   - 原本最上面的「複習一輪」那顆按鈕搬進來了（「今天的複習」那一列）：平常第一張卡的「開始」就是它；想單獨多做幾輪時從這裡開，或用第一張卡上「再複習一輪」那一顆。
   - 原本「今天的複習」那張卡上的說明（一輪最多幾題、新題從哪裡來）搬到計畫頁的「複習」那一塊。
   - 「週計畫」那一列搬到計畫頁。
4. **網路上的資源**：照舊在最下面。

文章載不到的時候這一頁照樣開得起來：三步只剩第一步，計畫到哪裡只剩題目那一條，最下面少了每個單元配的影片。

### 25.4 首頁

由上到下改成：今天、語言、這週。

- **三步下面固定是兩格**：一行狀態字（20px）、一格按鈕（56px）。原本「今天算數了」是另外多出來的一塊，載入之後才知道今天沒有題可出的日子，它會把下面的東西往下推 50px 左右；語言那幾列現在就排在這張卡下面，會按錯。改成固定的兩格之後，載入前後、做到哪裡，這張卡都一樣高。內容載不到的說明也寫在那一行裡。
- **今天那張卡的三步**從一排三格改成一步一列（25.2），每一列一行、一樣高（36px）。內容還沒載入時先留三列的位置（彈性日一列）。窄一點的手機字小一號（380 寬以下 14px，340 以下 13px），最長的那一句才放得下。
- **語言**從一排五個小格改成一個語言一列（第 11 節）。五個永遠都在、順序不變、不看週表，這三點沒有變。每一列 56px 高，兩行都不折行，字太長就截掉。
  - 有語言包的三個語言各自去算今天的三步，所以首頁會在背景把三個語言的內容都載進來（原本只載今天那一個）。整列不等它就可以按；「下一步」那一行晚一點才出現，位置先留著。某個語言的內容載不到，那一行就空著，其他的照常。
  - 不寫累計的到期數（和今天那張卡同一條）。
  - 每一列有一句給讀螢幕的人聽的話，用逗號分開：「德文，3 天前，下一步：複習 3 題」。畫面上那幾段字直接接起來念不清楚。
- 「點了什麼都不會讓別的東西移位」照舊：改週表時今天那張卡停住；語言那幾列不看週表，所以修改時不會動；這週那張卡排在最下面，它上面的東西在修改時都不變。

### 25.5 計畫頁

`#/<lang>/plan`，每個有語言包的語言都有（原本只有德文有，內容是週計畫的打勾清單）。畫的是檢視 `src/views/PlanProgress.tsx`，資料由 `src/app/services/progress.ts` 算好傳進去（只讀）。由上到下：

1. **一句說明**：文章照順序一篇一篇來，每一篇在不同的日子做三次；學到的題目會排進複習。
2. **文章。** 照「走的順序」一篇一列：在路上開始過的在前，照第一次做的那一天排；還沒開的接在後面，照今天的路會開它們的順序（課堂的對話先，再照 `order`）。只放在文章清單、也沒在路上開始過的（`listOnly`）不列。
   - 每一列：三個小圓點（三次做了幾次）、名字、一行狀態、右邊的標記。
   - 狀態：「還沒開」「下一次：只聽」「下一次：重述，再 4 天」「可以重述了」「三次都做完了」。自己從文章清單打開讀過或聽過的，後面加「自己先看過」。
   - 標記：「現在」是今天這一篇（`pickToday` 的 `main`）；「今天先做」是排在它前面要重述的那一篇；「下一篇」是之後會開的第一篇。今天做完的那一篇狀態前面寫「今天做了」，不再掛標記。
   - 走完的（三次都做過）平常收成一列「走完的 N 篇」；還沒開的只列前三篇，其他收成「還有 N 篇」。進行中的都列出來。
   - 每一列點了開那一篇（`back=plan`，返回是計畫頁）。今天要做、還沒做的那一篇（掛著「現在」「今天先做」的）開的是今天的路（`today?back=plan`）：在那裡做完才算今天做了。其他的開文章本身，自己讀或聽不影響今天的路排到哪一篇。後面的文章不鎖。
3. **複習。**
   - 三列：今天到期、明天、接下來一週（後天起的六天）。今天那一列下面寫是哪幾種練習各幾題。
   - 一條比例條加一行字：穩了、正在記、還沒見過。
     - **穩了**：隔了一週再考還答對的（`core/srs.ts` 的 `STABLE_REPS`，第 3 階以上），加上已經畢業的。
     - **正在記**：其他練過的（包含弱的）。
     - **還沒見過**：新題會從那裡來的地方還沒出過的。每個語言都有核心集；德文另外加週計畫目前這一段（核心集之外的新題從那裡來，和 `services/round.ts` 取題用的是同一份 `fillCandidates`）。其他的題不會自己排進今天的複習，所以不算。這樣第一步寫「新的 3 題」的時候，這裡不會是 0。
   - 原本語言首頁上的說明搬到這裡：一輪最多幾題、新題一輪最多幾題、核心集的先出；德文多一句新題從週計畫哪一段來；英文多一句新題要等那一篇聽讀過。
   - 到期的數字是實際的題數（和語言首頁的「到期 N」同一個算法），不寫逾期幾天，也不和一輪的上限相減。
4. **原本的週計畫**（德文才有）：收成最下面的一列，點了展開，裡面是原本那張打勾清單（`PlanChecklist`，沒有改）。展開過就維持展開（同樣只記在記憶體裡）；清單上的「去練」「去看」帶 `back=plan`，做完回這張清單來勾。那一列上寫目前在哪一段。它還是決定德文核心集以外的新題從哪裡來（第 8 節），所以複習那一塊也寫了是哪一段。

不做：預估哪一天學完、和別的日子比、連續天數、把後面的文章鎖起來。

### 25.6 從哪裡進去就回哪裡

網址上多帶一個 `back`（`src/app/back.ts`）：`lang` 是回這個語言的首頁，`plan` 是回計畫頁。沒帶就是各畫面原本的預設。

| 從哪裡開始 | 網址 | 離開、做完回哪裡 | 複習做完之後主要的按鈕 |
| --- | --- | --- | --- |
| 首頁今天那張卡 | `round?src=due&path=1`、`today` | 首頁 | 週表排到這個語言：接著聽今天這一篇。彈性日：今天先到這裡（照舊） |
| 語言首頁「今天可以做的」 | `round?src=due&path=1&back=lang`、`today?back=lang` | 語言首頁 | 一律是接著聽今天這一篇 |
| 語言首頁「再複習一輪」、「自己挑著練」 | `round?src=due`、`round?drill=…` | 語言首頁（照舊） | 照舊（只重測錯題、再一輪） |
| 計畫頁「現在」那一篇 | `today?back=plan` | 計畫頁 | — |
| 計畫頁的其他文章 | `text/<id>?back=plan` | 計畫頁 | — |
| 計畫頁清單的「去練」 | `round?drill=…&back=plan` | 計畫頁 | 照舊 |
| 計畫頁清單的「去看」 | `grammar?…&back=plan`（句子庫、錯誤模式同） | 計畫頁；在那一頁換篩選也帶著 | — |
| 文章清單的一篇文章 | `text/<id>` | 文章清單（照舊） | — |

- `back` 只決定回哪裡、和結算頁哪一顆是主要的；出哪些題、記什麼都一樣。
- **參數叫 `back`，不叫 `from`。** `from` 是內容的欄位名（小句子、說法出自哪一篇），練習可以拿它當範圍條件（`round?drill=en.chunk&from=tx101`）。第一版用的是 `from`，複核時發現它會把那個條件吃掉：現在沒有畫面產生那種網址，但之後做「只練這一篇的題」就會出事。`services/round.ts` 的 `requestFromQuery` 跳過的是 `src`、`path`、`back`。
- 只記一層：從計畫頁開的文法卡，再從那裡點「去練」，那一輪做完回的是語言首頁。

### 25.7 動到的模組

| 檔 | 做什麼 |
| --- | --- |
| `core/reading.ts` | 多一個純函式 `textJourneys`：每一篇在路上做到哪、下一次是什麼、還要等幾天。`pickToday` 沒有動 |
| `core/srs.ts` | 多 `STABLE_REPS`、`standingOf`（穩了／正在記）、`dueForecast`（今天、明天、接下來一週各幾題）。`applyAnswer` 沒有動 |
| `app/services/steps.ts`（新） | 三步的字 |
| `app/services/progress.ts`（新） | 把讀聽紀錄、每題的狀態、核心集合成計畫頁和語言首頁要的數字。只讀 |
| `app/services/round.ts` | 多 `dueRoundMix`（這一輪到期的幾題、新的幾題）；`requestFromQuery` 跳過 `path`、`back` |
| `app/back.ts`（新） | 網址上的 `back`：認它、接到下一個網址、算出回去的連結 |
| `app/services/links.ts` | `hrefForLink`、`hrefForScope` 可以多帶參數（計畫頁帶 `back=plan`） |
| `app/services/today.ts` | `LangToday` 多 `reviewMix` |
| `app/screens/Steps.tsx`（新） | 三步那幾列、那一顆主要的按鈕；首頁和語言首頁共用 |
| `app/screens/Home.tsx`、`LangHome.tsx`、`Plan.tsx`、`Round.tsx`、`Today.tsx`、`Texts.tsx`、`Sentences.tsx`、`Grammar.tsx`、`Errors.tsx` | 上面各小節（後三個只多了 `back=plan`） |
| `views/PlanProgress.tsx`、`views/planprogress.logic.ts`（新） | 計畫頁的檢視和它的字。只拿資料和連結的網址 |

- 三種時間照舊互不引用：`core/reading.ts` 不看 `srs`，`core/srs.ts` 不看讀聽紀錄；合起來的地方多了 `app/services/progress.ts`，和 `today.ts` 一樣只讀不寫。
- 沒有新的儲存欄位，匯出檔的格式沒有變。
- 沒有計時器。首頁、語言首頁、計畫頁和這兩支新的 service 都在 `scripts/architecture.test.ts` 查計時器的那一組裡。

### 25.8 對回 LEARNING.md

- 第三節「每個語言都有同樣的三步…別的語言的三步，從它自己那一頁隨時可以開始」：25.3、25.4、25.6。
- 第三節「三步寫明今天實際要做什麼」：25.2。
- 第三節「每個語言有一頁計畫」、第二節「習慣」那一列（做到哪裡放在計畫頁，只寫事實）：25.5。
- 第三節「哪 10 題、哪一篇，由站決定」：沒有動。使用者選的是做哪個語言、什麼時候做；研究的結論也是這樣分（自己決定題目和順序時常常太早把題目放掉；有選擇提高意願，選項要少）。
- 第五節不做的：這一批沒有加連續天數、每日目標、排行、計時。

### 25.9 這一批沒有做的

使用者看過的清單分三批，這是第一批。之後的兩批還沒做，做之前再問：

| 批 | 內容 |
| --- | --- |
| 第二批「做得順」 | 聽讀做到一半離開，下次接著做；做完之後的回顧（今天錯的題，可以再試一次，不計分）；還想多做（再複習一輪、提早開下一篇、再聽以前的）；同一天有兩篇時可以先做新的；今天複習什麼（先看清單再考）；英文第一天三步直接從聽讀開始 |
| 第三批「更好用」 | 每一篇一頁的單元頁；搜尋學過的字、句子、文章；德文的新題各種類型混著進來；德文、英文聽之前給一句主題 |

第二批會碰到複習的規則（提早複習、先看再考算不算）。問使用者時我提的預設是：先看過答案的題這一次答對不往後排；提早複習答對不升階、答錯照常算；「今天錯的再試一次」不計分；同一天兩篇可以先做新的，重述留到下次。使用者沒有改，做的時候再確認一次。

### 25.10 驗收

寫完之後試過的（2027-01-02；複核之後用最後的程式重新跑、重新量過，寫的是最後那一次的結果）：

- 驗收指令全過：`validate:content`、測試、`build`、`check:private`（那份不公開的字串清單有讀到）。
- 測試：
  - 新的六個檔：`core/reading.journey.test.ts`、`core/srs.standing.test.ts`、`app/services/steps.test.ts`、`app/services/progress.test.ts`、`views/planprogress.logic.test.ts`、`app/screens/LangPath.test.tsx`（語言首頁、計畫頁、從哪裡進去就回哪裡，都從路由進去）。
  - 原本照舊畫面寫的 30 條（首頁 15、法文 7、英文 6、語言首頁 2）改成對新畫面的要求；首頁另外加了「每一列寫下一步而且不看週表」「做到哪裡跟著換」「不寫累計的到期數」「內容還沒載入時每一列就能按」「三步下面固定是兩格」。
  - `scripts/architecture.test.ts`：語言首頁、計畫頁、`Steps.tsx`、`steps.ts`、`progress.ts` 放進查計時器的那一組；`progress.ts`、`steps.ts` 只讀不寫。
- **實際畫面**：用系統的 WebKit（手機大小的視窗、每次都是全新的資料、不出聲）開建置出來的站，把時間往後撥，模擬走第 1、2、8 天，三個語言都走。首頁、三個語言的語言首頁和計畫頁、「自己挑著練」展開、原本的週計畫展開、從語言首頁開始的複習結算和聽讀，都截了圖，給使用者看過（圖只在本機）。整趟沒有錯誤。複核之後用最後的程式重新走了一趟、重截了圖；那一趟裡沒有「做過一輪還有到期的題」的日子，所以「再複習一輪」那一顆只在自動化測試裡驗。
- **位置有沒有跳**：在 320、360、375、390、430 寬各開一次首頁。把內容的請求先擋住，量一次；放行之後再量一次：
  - 每一種寬度，載入前後今天那張卡（高 325）、那一行狀態字（20）、按鈕那一格（56）、語言五列（每一列 56）、這週那張卡的位置都一模一樣。先留的位置 120 高，補上去的三步也是 120 高（三列各 36）。
  - 複核之前另外走到第八天量過（德文兩篇的那一天）：語言首頁的三步每一列 58 高，兩篇的名字折成兩行，還在列裡面；計畫頁每一列 65 到 66 高；每一頁的寬度都等於視窗的寬度，沒有左右捲動。
- **最長的字放不放得下**（把最長的幾句放進首頁量；截掉的時候那一列的高度不變，語言首頁折成兩行寫得完）：
  - 430 寬：都放得下。
  - 375、390 寬：只有「重述一篇，再聽讀〈十個字的英文單元名〉」截掉。
  - 360 寬：再多「重述一篇，再聽讀〈八個字的名字〉」，和語言那一列的「下一步：聽讀〈十個字的名字〉」。
  - 320 寬：兩篇的那一天，新開的那一篇名字七個字以上就會截掉。
- **從哪裡進去就回哪裡**：在截圖那一趟從德文的語言首頁按「開始」，做完一輪複習：結算頁左上角是「‹ 德文」，主要的按鈕是「接著聽今天這一篇」；按下去之後聽讀的畫面左上角也是「‹ 德文」。彈性日、計畫頁、清單的「去練」「去看」在自動化測試裡。

沒有驗到的：

- 手機上的樣子、聲音、離線、更新提示：這裡的瀏覽器驗不到。
- 用真的進度資料的樣子：截圖用的是全新的資料，自動化測試用假資料。這一批沒有改資料的格式，也沒有新的寫入。
- 首頁現在會在背景把三個語言的內容都載進來：網路慢的時候，語言那幾列的「下一步」要等多久才出現，沒有量。整列在那之前就可以按。
- 讀螢幕的軟體實際念出來的樣子：只在測試裡看了每一列的名字。

### 25.11 獨立複核之後改的

寫完之後請另一個 agent 複核（只給它程式和這一節，不給結論）。它把整套測試和型別檢查跑過，另外用真的 `content/` 把三個語言各走了 48 天。沒有找到會弄壞資料、改到排程或取題的地方：`dueRoundMix` 和實際開出來的一輪每一天都一樣，「到期 N」和計畫頁的今天到期每一天都一樣，`textJourneys` 標的「現在」「下一篇」和 `pickToday` 實際開的每一天都一樣。它找到的、和怎麼處理的：

| 它找到的 | 處理 |
| --- | --- |
| 做過一輪之後還有到期的題，畫面上沒有地方再開一輪（原本語言首頁有「複習一輪」，結算頁有「再一輪」）。法文走到第 35 天時到期 19 題，出 12 題，剩下的沒有地方做 | 語言首頁第一張卡多一顆次要的「再複習一輪」；「自己挑著練」裡也放回「複習一輪」（25.3） |
| 「還沒見過」只算核心集。德文核心集出完之後，第一步寫「新的 3 題」，下面卻寫「還沒見過 0」；文件說核心集以外的題不會自己進來，對德文不成立 | 加上週計畫目前這一段還沒出過的；語言首頁那一行字也改對（25.5） |
| 用來記從哪裡來的參數叫 `from`，和內容的欄位撞名：`round?drill=en.chunk&from=tx101` 的條件會被吃掉。現在沒有畫面產生那種網址，之後做單元頁就會出事 | 改叫 `back`（25.6） |
| 首頁今天那張卡在「載入之後才知道今天沒有題」的日子會多出一塊「今天算數了」，把下面往下推 50px 左右；下面現在是語言那幾列，會按錯。內容載不到的說明也一樣 | 三步下面固定兩格（25.4） |
| 語言那幾列給讀螢幕的人聽的名字是幾段字直接接起來的 | 每一列加一句用逗號分開的話 |
| 測試：一條永遠成立（兩個數加起來和它自己比）；一條的比對寫得太鬆；一條的註解說了但沒有驗；沒有測做完一輪之後還能不能再做、首頁那幾列隔天會不會重算、答完題之後的結算頁回哪裡 | 都改了、補了 |
| 文件：說展開過就維持展開，其實只有最外面那一層；說 360 寬以上都放得下，英文有八到十個字的單元名；LEARNING.md 說從哪裡進去就回哪裡，但計畫頁清單的「去練」做完回的是語言首頁 | 前兩條照實改寫；第三條做了：清單的「去練」「去看」都回計畫頁（25.6） |
| 計畫頁標著「現在」的那一篇點進去是自己讀的那一頁，在那裡讀完不算今天做了；做了的那一篇還掛著「今天先做」 | 「現在」「今天先做」而且還沒做的那一篇改開今天的路；做了就不掛標記（25.5） |

沒有改的：

- 文章載不到的時候，語言首頁做完複習就寫「今天做完了」。那時候三步只剩第一步，和沒有文章的語言一樣。
- 首頁在排到的那一天先留三列的位置；沒有文章的語言包只有一列，會差 84px。現在沒有這種語言包。
- 計畫頁裡「走完的」「還有」那兩列每次進來都是收著的。
