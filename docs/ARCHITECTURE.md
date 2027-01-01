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

網址：<https://plotting-data.github.io/LanguageLearning/>

Service Worker 在開發用的內建瀏覽器裡註冊不了，所以安裝、離線、更新只能在手機上驗。自動化測試只涵蓋更新時機的邏輯（`src/app/pwa.test.tsx`）。

1A 在 2026-12-30 驗收通過。當天在手機上確認過：部署、加入主畫面、離線打得開、答完會念、鍵盤不會每題收起來、重新部署後自己更新到新版。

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
  core/                    純邏輯：types、day、rng、normalize、srs、round、plan、schedule、daily、reading、drill、transfer、errors、gloss、coverage
  content/                 schema/（共用型態、不公開的那一包）、version.ts、load.ts、private.ts（兩邊怎麼合）
  packs/                   types.ts、registry.ts、schema.ts（驗證器登記）、field.tsx（打字題共用的輸入框）、drill.css
  packs/<lang>/            schema.ts、consts.ts、index.ts、lexicon.logic.ts、drills/*.logic.ts 加 *.view.tsx
  views/                   檢視：句子庫、文法卡、錯誤模式、週計畫、文章、今天這一篇（TextPath）
  storage/                 adapter.ts（介面）、idb.ts、memory.ts、export-schema.ts
  speech/                  tts.ts
  cloud/                   和雲端講話：types.ts、github.ts（不公開的教材放在哪裡只有這裡知道）
  app/                     main、App、router、context、hooks、speaker、pwa、services/、screens/
  ui/                      tokens.css、base.css
  test/                    測試用的假資料與假服務（fixtures 只有名詞；de-fixtures、de-pack 是七個練習都在的德文；cloud-fixtures 是假的雲端）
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
- **雲端只有 `src/cloud/` 和 `app/services/cloud.ts` 知道。** `cloud/` 的 `fetch` 是傳進來的，不碰儲存、內容、畫面，也不用任何登入的 SDK。只有 `services/cloud.ts` 可以讀寫裝置專用的資料（`getLocal`、`setLocal`；鑰匙在裡面）。
- **不公開的東西進不了 repo。** 規則在 `scripts/lib/private.ts` 的 `scanMaterial`，看所有會進 git 的檔和 `dist/`：JSON 裡有不公開的那一包、不公開的 id（`ps`、`ptx`、`pwd`、`tb`）或課本來源的句子；任何文字檔裡有像 GitHub 鑰匙的字串；有另一個 git repo 放在這個資料夾裡。測試和 `npm run build` 都會跑，不需要本機的清單，所以 CI 上也擋得住。
- **zod 不進首頁的載入量。** 只有 schema 檔可以 import zod；其他檔拿它們的東西只能 `import type`。執行期要用的常數放在沒有 zod 的檔（`content/version.ts`、`packs/<lang>/consts.ts`）。匯入檔的驗證是用到才動態載入。
- **亂數、時間、id 都是注入的**（`Rng`、`Clock`、`newId`）。core 和 `*.logic.ts` 不直接呼叫 `Math.random()` 或 `new Date()`。
- **練習、回合、檢視裡沒有計時器。** core、packs、views、回合畫面與回合服務裡不能出現 `setTimeout`、`setInterval`、`Date.now` 這類東西。
- **檢視不出題、不寫作答紀錄。** `src/views/` 只能 import core 和 content（型別），碰不到 storage、speech、packs。整個 `src/app/` 裡只有 `services/round.ts` 寫作答紀錄與回合紀錄。
- **執行期不讀 `import/`，資源路徑不寫死。**

接點：只有 `src/app/` 同時碰 storage、speech 與 cloud。drill 的 view 和檢視都只拿資料和 callback（包含播音）。畫面讀內容一律走 `content` 服務，不直接問雲端。

## 3. 內容

每個語言一個資料夾。德文有這些檔：

| 檔 | 型態 | schema |
| --- | --- | --- |
| `pack.json` | 語言包設定：主題、標籤顯示名、格填空預設選項 | `src/content/schema/shared.ts` |
| `nouns.json`、`verbs.json`、`cases.json`、`orders.json`、`times.json`、`numbers.json` | 德文專屬 | `src/packs/de/schema.ts` |
| `sentences.json`、`grammar.json`、`errors.json`、`texts.json`、`words.json`、`plan.json` | 跨語言共用 | `src/content/schema/shared.ts` |

- **命名原則：** 共用型態用語言中立的欄位名（`text`），專屬型態維持原欄位名（`de`、`inf`）。
- **id 原樣保留，只在語言內唯一。**
- **去練連結是結構化的：** `{"drill": "de.case", "where": {"caseType": "dat"}}` 或 `{"view": "grammar", "family": "語序"}`。
- **錯誤模式的比對規則和去練連結同一個形狀：** `errors.json` 的項目可以寫 `match`（`drill` 加 `where` 或 `ids`）。這個範圍裡的練習錯題就歸到這個模式，同一條規則也當這個模式的「去練」。驗證規則和連結共用。
- **text：** `{ id: "tx001", type: "text", title, kind: "dialogue" | "prose", level: 1 | 2, lines: [{ text, zh, speaker?, from?, note? }], keywords?, say?, listOnly? }`。`say: { line, hint? }` 是今天的路第三步「說一句」用哪一行（從 1 算）和一句中文提示；沒寫就用第一行。`from` 是來源句的 id。有 `speaker` 的行才算對話：`dialogue` 至少要有兩個說話者，`prose` 不能有 `speaker`。`dialogue` 裡沒寫 `speaker` 的行是旁白或獨白。`listOnly: true` 的文章只放在清單，今天的路不會自己開它（第 11 節「今天這一篇」）。
- **word（基礎字表）：** `{ id: "wd001", type: "word", text, zh, pos, forms? }`。題庫的名詞、動詞以外的常用字，加上文章裡的人名地名（`pos: "name"`）。不出題；用途是文章的點字註解和可理解度（第 11 節）。`text` 和 `forms` 的每一個都要是文章切得出來的一個字（字母或數字，中間可以有連字號或撇號）。`forms` 是其他會出現的字形；德文的形容詞沒寫 `forms` 時，字尾由語言包自動展開。
- **`pack.json` 的 `labels` 分組名和連結的條件欄位同名**（`kind`、`sets`、`caseType`、`artType`、`gender`），範圍的顯示名直接查表。
- **核心集在 `pack.json` 的 `core`：** `{ limit, ids }`。今天的複習先顧這些題；`ids` 的順序就是新題進來的順序。德文上限 60，先放 45 題（第 14 節第 21 點）。
- **可理解度的級距在 `pack.json` 的 `coverage`：** `{ easy, some }`，百分比。德文是 95 和 85；沒寫就用程式裡的預設（同樣是 95、85）。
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
- **text 的組稿：** `scripts/build-de-texts.ts` 照手寫的組稿表（`scripts/seeds/de-texts.ts`：哪幾句、順序、誰講、標題、關鍵字，也可以寫 `order` 和 `addedOn`）從 `content/de/sentences.json` 帶入句子，寫出 `content/de/texts.json`，不動其他檔。一問一答的句子（中間有「 — 」）拆成兩行、兩個說話者。同樣只是起點：`texts.json` 已經存在時要 `--force`。組稿表現在只有我寫的兩篇（`tx016`、`tx017`）；不在組稿表上的篇（`tx018` 起的原創短文，直接寫在 JSON）重跑時原樣留著（`keepOtherTexts`）。
- **舊進度：** `scripts/migrate-de-progress.ts` 把 `import/de/progress.json` 轉成站的匯入檔 `out/de-progress.import.json`，見第 6 節。

## 4. 使用者資料模型

定義在 `src/core/types.ts`。

```ts
type LangId = 'de' | 'es' | 'en' | 'ja';
type Day = string;                 // 本地日期 YYYY-MM-DD，分界是本地半夜
type Axis = 'say' | 'read';        // 德文全是 say；read 留給 Phase 3 的兩軸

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

- **讀聽紀錄**是 `PackState`：`kind: 'text'`、`id` 是文章的 id、`value: { seen: [{ day, stage, mode?, said? }] }`。`stage` 是 `first`、`again`、`retell`（今天的路記的）或 `free`（自己從文章清單打開、按了「讀完了」「聽完了」）。規則在 `src/core/reading.ts`。
- **點字紀錄**也是 `PackState`：`kind: 'gloss'`、`id: 'main'`（一個語言一筆）、`value: { clicked: { 字: 哪一天 } }`，記每個字最後一次點開註解是哪一天。「字」對得到詞條時是詞條的 id（`n001`、`wd013`），對不到時是「~」加字形（`~wetter`）。規則在 `src/core/coverage.ts`。它不是作答紀錄，也不算「今天碰過」。
- **`Touch.how`**：`tick` 是使用者自己按的「今天碰過」；`open` 是站記的（聽讀了一篇）。
- **舊頁面的網址**只存在裝置上和使用者自己的匯出檔裡，不進 repo；只收 `https://` 開頭的。

**不記錄任何作答時間長度。**

## 5. IndexedDB

資料庫 `langapp`，版本 1。實作在 `src/storage/idb.ts`。1C、登入與雲端的第一步都沒有加 store 或索引，所以不用改版，手機上的資料原樣沿用。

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

**裝置專用的資料**（`getLocal`、`setLocal`）只屬於這台裝置：不進匯出檔，匯入（合併或覆蓋）也不動它。匯出檔裡還是會有練過的不公開句子，因為作答紀錄本來就記正解（`expected`）；那是使用者自己的紀錄。現在只有 `app/services/cloud.ts` 用：

| 鍵 | 內容 |
| --- | --- |
| `cloud.session` | 登入用的東西：教材庫的名字、鑰匙 |
| `cloud.pack.<lang>` | 這個語言上次抓到的那一包，加上它的版本記號（ETag）和抓下來的時間 |
| `cloud.state` | 上次問到雲端的時間、遇到的狀況 |

### 匯出與匯入

- 匯出檔：`{ format: 'langapp.export', version: 2, exportedAt, appVersion, data, legacy? }`。`data` 裡少了的區塊當成空的，所以轉換腳本可以只產生部分資料。
- 匯入檔先過 `src/storage/export-schema.ts` 的 zod 驗證。版本比站新就拒絕，比站舊就升級。
- 版本 2（1C）：階數到 7、`retired`、`fresh`、設定的 `anchor` 與 `oldPages`。版本 1 的檔原樣就是合格的版本 2，沒有要轉的欄位；舊版的站遇到版本 2 的檔會請使用者先更新。
- 畫面先顯示各類筆數，再讓使用者選「合併」或「覆蓋」；覆蓋要再確認一次。
- 合併規則是純函式，在 `src/core/transfer.ts`：

| 資料 | 合併時 |
| --- | --- |
| 每題狀態 | `updatedAt` 較新的贏 |
| 作答紀錄、回合 | 以 id 聯集 |
| 有疑問 | `at` 較新的贏 |
| 週計畫勾選 | 聯集，同一項取較早的日期 |
| 文章的讀聽紀錄 | 聯集；同一筆只要有一邊說了就算說了 |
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
  input: 'type' | 'arrange' | 'speak';   // arrange 不用鍵盤
  selfRated?: boolean;            // 自評：看了答案才按對錯，答完直接下一題
  pool(items: readonly I[], where?: Scope['where']): I[];
  build(item: I, ctx: { rng: Rng; state?: ItemState; pack: M }): Question<P>;
  judge(q: Question<P>, response: R): Verdict;
  say(q: Question<P>, when: 'prompt' | 'answer'): string | null;   // 只回要念的字，不發聲
  summarize(q: Question<P>): { prompt: string; answer: string };   // 結算列
  typed(response: R): string;     // 寫進作答紀錄的「我打的內容」
}

interface Drill<I, P, R> extends DrillLogic<I, P, R, PackMeta> {
  render: ComponentType<{
    q: Question<P>; phase: 'ask' | 'feedback'; verdict?: Verdict;
    onAnswer(r: R): void;
    onReveal?(): void;            // 自評題：答案已經顯示出來了
  }>;
  browseBy?: readonly string[];   // 語言首頁依哪些條件分組列出（名詞依 theme）
}
```

- **分工：** drill 管出題內容、判題、畫面；引擎管抽題、到期、寫紀錄、結算、重測、標記、念答案。
- **語言包**（`src/packs/<lang>/index.ts`）：`{ id, name, files, planFile, drills, mainMode, speech, lexicon?, lexiconTypes?, gate? }`。`mainMode` 對回 LEARNING 的「轉移」；`lexicon` 給文章的點字註解和可理解度（第 11 節），`lexiconTypes` 列出它會讀哪幾種內容，沒有練習在用的型態（基礎字表）app 才知道要先載；`gate` 留給 Phase 3。語言包是用到才載入的（`src/packs/registry.ts`）。
- **打字題共用一個輸入框元件**（`src/packs/field.tsx`）：關掉自動修正與拼字檢查、輸入法選字的 Enter 不送出、回饋時不能改、換題清空但沿用同一個 `<input>`。
- **`browseBy`** 的每個條件各列一組範圍。顯示名查 `pack.json` 的 `themes` 或 `labels[條件]`；查不到的（句子的 `lesson`）就列出題目裡實際出現的值。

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
  size?: number;                  // 預設 10，也是上限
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
2. **範圍模式**（語言首頁、清單或文法卡的「去練」）：到期的先出，再來是沒練過的，最後依「最久沒出」排。所以重複出現的一定是範圍裡最久沒出的那幾題；還有沒出過的題時，會先把它們出完。這就是「範圍內每題各出一次才重複」，跨回合也成立，不必另存抽籤桶。範圍模式不看核心集，新題也沒有 3 題的上限。
3. 上限 10。一輪內同一題不重複（唯一的例外是下面的「再問一次」）；同一個動詞一輪只出一個人稱。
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
- 預設 voice 用名字猜一次，存進設定；之後只用存下來的。存的 voice 不在這台裝置上就重猜。猜不到用該語言第一個。線索在語言包的 `speech`。
- 語速 0.75／1／1.25。
- `speakNow()` 給點擊或按鍵的同步呼叫；`enqueue()` 給自動念與連播。iOS 每次載入後的第一句一定要走 `speakNow()`。
- 沒有該語言的 voice 時回傳 `no-voice`，畫面顯示提示，不報錯。voice 清單還沒載入時照念，讓瀏覽器依語言挑。
- 回合裡「答完念一次正解」：`onAnswer` 在同一個同步呼叫裡先判題、再 `speakNow()`，寫入 IndexedDB 放在後面，不先 `await`。自評的練習改在 `onReveal`（按「看答案」）的同一個呼叫裡念。
- `SpeakOptions` 可以帶 `onStart`、`onEnd`（念完或出錯都算結束）。連播靠它標出現在念到哪一行；它們是瀏覽器的語音事件，不是計時器。
- 檢視的播音由 `src/app/speaker.ts` 的 `useSpeaker()` 提供：`speak(text)` 念一句、`playAll(texts, { line, done })` 連播（第一句 `speakNow()`，其餘 `enqueue()`，都在同一個點擊裡排好）、`stop()`。檢視只拿到這三個 callback。
- 播音什麼時候停：
  - 按「■ 停止」，或開始念別的（`speakNow()` 會打斷正在念的）。
  - 離開畫面：`useSpeaker()` 卸載時停。
  - 文章裡會播音的那一塊從畫面上拿掉：換模式、重述時把原文蓋回去、換一篇。換模式只是網址的 `mode` 變了，畫面不會卸載，所以由 `TextReader` 在那一塊（行列表、你來說）卸載時呼叫 `onStop`。這樣不會有「聽得到、但畫面上沒有停止鍵」的時候。
  - `cancel()` 只在有東西在念或排隊時才去叫瀏覽器停；沒在念就不叫（理由和 `speakNow()` 一樣：有些 Safari 會連接下來那一句一起取消）。

## 11. 畫面與路由

hash 路由（GitHub Pages 沒有 SPA fallback，這樣 deep link 不會 404）。

| 路由 | 畫面 |
| --- | --- |
| `#/` | 首頁：今天是哪個語言、一顆按鈕、三步做到哪；這週；四個語言；週表 |
| `#/de` | 德文首頁：今天的複習、文章與檢視的入口、每個練習（「全部」一列，其他範圍收在「依範圍」裡） |
| `#/de/round?src=due` | 今天的複習一輪 |
| `#/de/round?src=due&path=1` | 今天的路的第一步：同一輪，結算頁主要的按鈕是接第二步 |
| `#/de/today` | 今天的路的第二、三步：聽讀今天這一篇、說一句、結束畫面 |
| `#/de/round?drill=de.noun&theme=furniture,objects` | 指定範圍的一輪 |
| `#/de/texts` | 文章清單：課堂的對話在最上面，其他的分兩級 |
| `#/de/text/tx016?mode=listen` | 一篇文章。`mode`：`read`（預設）、`listen`、`retell`、`speak` |
| `#/de/sentences?source=own` | 句子庫。`source`：`own`、`textbook`，不寫是全部 |
| `#/de/grammar?family=語序` | 文法卡。`family` 篩家族，`ids` 指定幾張 |
| `#/de/errors` | 錯誤模式 |
| `#/de/plan` | 週計畫 |
| `#/settings` | 首頁（那一句、舊頁面的網址）、不公開的教材（登入）、語音、外觀、匯出匯入、版本 |

### 首頁與今天的路

對回 LEARNING.md 第三節：首頁一顆「開始」，進去是固定的三步，全程不用選。

**今天是哪個語言**由週表決定（`src/core/schedule.ts`）：`Settings.schedule` 的 `'0'`–`'6'` → 語言或 `flex`。沒設定的日子是彈性日：德文，只有第一步。週表一開始是空的，使用者在首頁點格子設定（點一格換成下一個：德、英、日、西、彈性）；使用者的週表不寫進公開的程式。週表只回答今天是哪個語言，不看幾天沒碰，也不引用 `plan` 和 `srs`。

**三步做到哪**從既有的紀錄推導（`src/core/daily.ts`），不另外存「今天做到哪」：

| 步 | 內容 | 算做完 |
| --- | --- | --- |
| ① 複習 | 今天的複習一輪（第 8 節） | 今天有一筆 `source: 'due'` 的回合紀錄；或今天沒有題可出 |
| ② 聽讀 | 今天這一篇 | 今天這一篇的讀聽紀錄裡有今天的一筆 |
| ③ 說 | 拿那一篇的一句，換成自己的事說出來。站不錄音、不批改 | 那一筆標了 `said` |

- 彈性日、或這個語言沒有文章時，只有第一步。
- 只做第一步也算一天。第一步的結算頁先寫「今天算數了」，主要的按鈕是「接著聽今天這一篇」；「只重測錯題」和「今天先到這裡」是次要的。彈性日的主要按鈕是「今天先到這裡」，「接著聽一篇」是次要的。
- 每個畫面只有一顆主要的按鈕。三步走完是一個結束畫面，只有「回首頁」。
- 把週表、到期數、讀聽紀錄合起來的是 `src/app/services/today.ts`（只讀不寫）。三種時間在這裡才碰在一起。它分兩份：
  - `loadHome()`：今天是哪個語言、今天的複習做了沒、這週、四個語言、週表。只讀使用者的資料，不等內容。
  - `loadLangToday()`：三步做到哪、今天幾題、今天這一篇。要等內容載入。
- **回到前景就重算今天**（`src/app/hooks.ts` 的 `useForeground()`）：手機上這個站常常整晚留在記憶體裡，隔天打開時畫面沒有重新載入。首頁和今天的畫面在頁面從背景回來、從上一頁回來、視窗重新拿到焦點時重算。靠的是瀏覽器的事件，不是計時器。

**首頁**（`src/app/screens/Home.tsx`）由上到下三塊：

1. **今天。** 「今天：德文」、一顆按鈕、一行三步和三個點（做完的填滿）。
   - 第一步寫今天幾題：10 題以上寫「複習 10 題」，不到 10 題寫實際的數字（含會加進來的新題），沒有題可出就直接標成做完。不顯示累計的到期數。
   - 按鈕的字跟著進度：「開始」→「接著聽今天這一篇」→「接著說一句」。都做完就沒有按鈕，只寫「今天做完了」。
   - 按鈕下面顯示使用者在設定裡寫的那一句（`Settings.anchor`）；沒寫就不顯示。
   - 今天排到還沒有語言包的語言：按鈕是「開舊頁面」（開新分頁）。按過之後多一顆「記成今天碰過」。設定裡還沒貼網址時，按鈕改成連到設定。
2. **這週。** 七格（週一到週日），有作答、讀聽紀錄或「今天碰過」的那天標起來；一行小字：這週碰了幾天、聽讀幾篇、弱變會幾個。接著四個語言各一列（`src/packs/registry.ts` 的 `LANGS`）：語言名、幾天沒碰、「今天碰過」。德文那一列連到德文首頁；另外三列標「舊頁面」，連到舊頁面。不顯示它們的到期數和任何統計。語言包做好、登記之後，那一列自動變成和德文一樣。
3. **週表。** 七格。整張都還沒設定時，上面有一行字說明。

最下面只有一種情況會多一行小字：不公開的教材登入失效，要重新登入（`CloudNote`）。它連到設定，不是按鈕。離線、雲端暫時連不上都不提，因為使用者不用做什麼。

首頁不放：練習的目錄、大的分數、累計的到期數、登入的入口。首頁只寫兩種東西：「今天碰過」和週表。

- **按鈕不等內容。** 「今天：德文」和那一顆按鈕只靠 `loadHome()` 就畫得出來；三步的細節等 `loadLangToday()`。內容還沒載入（或載不到）時，按鈕先照「今天的複習做了沒」決定：還沒做是「開始」，做了是「接著今天的下一步」，彈性日做了就是做完了。內容載不到時說一聲，其他兩塊照常。
- **「今天碰過」記在按下去的那一天**，不是畫面上次算的那一天。
- **週表一格一格排隊寫**，每一次都從存著的那一張改。連點兩格、或同一格連點兩下，都不會有一下不見。

**今天這一篇**（`src/core/reading.ts` 的 `pickToday`）。同一篇在不同的日子遇到三次：

| 這一篇的狀況 | 今天做什麼 | 內容 |
| --- | --- | --- |
| 還沒在路上出現過 | `first` | 聽（原文遮住，連播一遍）→ 先用中文說說大意 → 讀（每行可播、點字看註解）→ 再聽一遍 |
| 上一次是 `first`，而且不是今天 | `again` | 只聽；是對話就接「你來說」 |
| 上一次是 `again`，已經過了 6 天 | `retell` | 重述：只給關鍵字，說完再打開原文 |

- 不寫死星期幾，看的是這一篇上次做到哪。漏掉一天，下一次會接著做，不會跳過。
- 一天一篇：有等著做 `again` 的先做它，沒有才開新的一篇：課堂的對話先（不公開那一包的 `week`，新的在前，還沒開過的才開），再來是沒標 `listOnly` 的，照 `order`。有到了該重述的另一篇，排在當天那一篇的前面先做。照週表，大約一週用掉一篇新的。沒有新的可以開時，拿在路上開始過、最久沒碰的那一篇再重述一次。
- 標了 `listOnly` 的不會被開成新的一篇；但它只要在路上開始過（曾經是某一週的對話），之後的 `again`、`retell` 照樣會輪到，`week` 換成下一篇也不會斷掉。
- 先看「今天開始之前」每一篇做到哪來決定今天做什麼，再用今天的紀錄標出做完了沒。所以同一天不管打開幾次，挑到的都是同一篇；中途離開再回來，會接在還沒做的那一步。
- **同一天不換篇。** 內容可能在當天稍後才變（登入、在背景抓到新的一包）。今天已經有紀錄的那一篇就是今天這一篇；今天的畫面按過任何東西之後，內容就固定用那一份，讀到一半不會換掉。還沒按過的話就換成新的：隔天從背景回來時，畫面會比雲端快一步。
- 今天的畫面（`src/app/screens/Today.tsx`）的「今天」是進來時的那一天，回到前景時才重算；紀錄也記在那一天。做到一半跨過半夜，照原本那一天做完，不會按了沒反應，也不會做完馬上跳到隔天的下一次。
- 畫面是檢視 `src/views/TextPath.tsx`（小步驟在 `textpath.logic.ts`）：把文章檢視的讀、聽、重述、你來說接成一步一步，每一步一顆主要的按鈕。每一段聲音都由那一步的按鈕開始（第 10 節）。它只拿資料和 callback；紀錄由 `src/app/services/reading.ts` 寫，寫的同時記一筆「今天碰過」（`how: 'open'`）。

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
| 週計畫 `PlanChecklist` | 分段的打勾清單與每日加練 | `packState`（`kind: 'plan'`、`id: 'main'`、`value: { done }`） |
| 文章 `TextList`、`TextReader` | 清單：課堂的對話自己一組在最上面，照放上去的那一天分，最新的一組打開、舊的收成一行；其他的分兩級。每一篇標可理解度，這週的對話標「這週」。一篇裡面：讀、聽、重述、你來說 | 讀聽紀錄：在讀或聽的最下面按了「讀完了」「聽完了」才記一筆 `free`。點字紀錄：點開一個字的註解時記一筆。兩種都由畫面寫，檢視只通知（`onDone`、`onLookup`） |
| 今天這一篇 `TextPath`、`SayStep` | 今天的路的第二、三步（見上面「首頁與今天的路」） | 讀聽紀錄、點字紀錄（同上，由畫面寫） |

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
- 「不公開的東西進不了 repo」的規則用編出來的假資料試（`scripts/lib/scripts.test.ts`）：整包、單獨一篇對話、單獨一句、欄位換順序、像鑰匙的字串、把那個 repo 放進這個資料夾。
- **時區：** GitHub 上跑測試的電腦是 UTC。碰到時間的測試不能把換算好的 UTC 時間寫死，要從假時鐘算；改到這類測試時用 `TZ=UTC npm test` 再跑一次。
- 雲端用 `src/test/cloud-fixtures.ts` 的假服務：照 GitHub 實測過的樣子回應（401、403、404、304、ETag），可以隨時切成離線、鑰匙失效、卡住不回。`screens/Cloud.test.tsx` 用真的內容服務和雲端服務，把沒登入、離線、登入失效、卡住、內容壞掉五種情況的三步各走一遍。
- 假內容有兩包：`src/test/fixtures.ts` 只有名詞（1A 的測試）；`src/test/de-fixtures.ts` 加 `de-pack.ts` 七個練習和檢視的內容都有（跨類型的回合、檢視），也有一小份基礎字表（可理解度、點字註解）。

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
- 原創短文的最後一層校對由誰看：老師、母語者，或挑一兩篇帶去課堂問（17.3）。前兩層（自動檢查、另一個 agent 逐行校對）做完了。
- 基礎字表的例句（使用者選的是之後再加）。
- git 歷史裡的課本句要不要清。使用者沒有另外說就不動。
- 進度同步（登入與雲端的第二步）用哪一家：和教材同一個 repo，或另外選（第 24 點）。
- 1C 之後各批的先後：登入與雲端的第一步做完了（第 23 點），接下來做哪一項還沒定。在排的有第二步（進度同步）、複核報告第二、三批的其他項目、Phase 2 和 3 的語言。
- LEARNING.md 還沒套用的修改建議：交錯、情境線索、語塊、輸出的管道、轉移、證據強弱那一節、每六週的站外檢查。

## 15. 預留，不實作

| 之後的需求 | 現在留的位置 |
| --- | --- |
| Phase 2 西文：課程單元與過關（12 題 80%） | `PackState` 的 `kind: 'unit'`、`RoundRecord.source: 'exam'` |
| Phase 3 英文：只練教過的 | 語言包的 `gate(item, today)`、項目的 `taught` 日期 |
| Phase 3 英文：看懂／會說兩軸 | `ItemState.axis` |
| Phase 3 日文：必背子集 | 項目的 `sets` |
| Phase 3 日文：數字聽力反應題 | `DrillLogic.input`、`say(q, 'prompt')` |
| AI 情境對話與批改 | `AiAdapter { available(); converse(); correct() }`，介面未建檔 |
| 進度同步到雲端（第 18 點的第二步） | 儲存只走 `StorageAdapter`；兩個實作共用的測試 `src/storage/contract.ts`；合併規則 `src/core/transfer.ts`。雲端那一層在 `src/cloud/`，現在只會讀 |
| 「這週的句子」：站收草稿、複製給對話、改好的貼回來進題庫（複核報告建議 13） | 1C 的第三步只做「說一句」，不存句子 |

## 16. 對回 LEARNING.md

| 原則 | 落在哪 |
| --- | --- |
| 提取 | 所有 drill 都是打字、排字塊或說出來；沒有翻卡 |
| 提取（新題分開算） | `core/round.ts` 的再問一次；結算頁新題另外一行；文章第一次聽完先說大意（`views/textpath.logic.ts`） |
| 間隔 | `core/srs.ts`：七階，之後畢業；核心集在 `pack.json` 的 `core`，`core/round.ts` 的到期模式先顧它，新題一輪最多 3 題 |
| 交錯 | `core/round.ts`：到期優先、類型輪流、每題一次、上限 10 |
| 情境線索 | 句子練習的題目：有 `cue` 就用 `cue`，沒有才用中文句意 |
| 語塊 | 句子是項目，有自己的練習（`de.sentence`）；名詞與動詞的 `sentenceIds` 指回句子 |
| 可理解輸入 | `texts.json`（原創短文每篇最多 120 個字、新字最多 5 個，`validate:content` 會擋）、基礎字表 `words.json`、文章檢視、點字註解（`core/gloss.ts`）；今天這一篇先聽、再讀、再聽（`views/TextPath.tsx`）；文章清單的三級標示（`core/coverage.ts`） |
| 輸出與注意差距 | 站不批改；句子庫顯示 `original`／`why`／`errorIds`，錯誤模式檢視把對話批改和練習的錯放在同一張表 |
| 流暢度 | 文章檢視的連播、重述、你來說；同一篇三次（`core/reading.ts`）；沒有計時 |
| 轉移 | 語言包的 `mainMode`、drill 的 `input` |
| 習慣 | 首頁一顆按鈕；只做第一步也算一天；設定裡自己寫的那一句；只記這週碰了幾天、聽讀幾篇、弱變會幾個；不顯示累計的到期數 |
| 每天的迴圈 | `core/daily.ts`（三步做到哪）、`app/services/today.ts`、`app/screens/Home.tsx`、`app/screens/Today.tsx` |
| 三種時間 | `core/schedule.ts`、`core/plan.ts`、`core/srs.ts` 互不引用（`scripts/architecture.test.ts`）；合起來的地方是 `app/services/today.ts` |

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

德文的日子、英文和西文的舊頁面（照舊開新分頁、按過才出現「記成今天碰過」）都不變。首頁仍然只有一顆主要的按鈕。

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
