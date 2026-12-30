# ARCHITECTURE.md — 地圖

改任何東西之前先讀這份和要碰的模組。碰到模組邊界或介面，改完同步更新這份。

- 規格來源：[BRIEF.md](BRIEF.md)（硬規則與分期）、[LEARNING.md](LEARNING.md)（學習設計）。
- 加內容：[CONTENT.md](CONTENT.md)。

## 1. 進度

| 里程碑 | 內容 | 狀態 |
| --- | --- | --- |
| 1A 垂直切片 | 骨架、PWA、StorageAdapter、回合引擎、migrate-de、名詞性別 drill、部署 | 已驗收（2026-12-30） |
| 1B 德文補齊 | 六個練習（動詞反射、格填空、語序、時間、數字、句子）；五個檢視；text 第一批；舊進度匯入 | 實作完成（2026-12-30），等驗收 |
| 1C 首頁與打磨 | 週表、今天建議、幾天沒碰、可理解度、手機排版 | 未開始 |

網址：<https://plotting-data.github.io/LanguageLearning/>

Service Worker 在開發用的內建瀏覽器裡註冊不了，所以安裝、離線、更新只能在手機上驗。自動化測試只涵蓋更新時機的邏輯（`src/app/pwa.test.tsx`）。

1A 在 2026-12-30 驗收通過。當天在手機上確認過：部署、加入主畫面、離線打得開、答完會念、鍵盤不會每題收起來、重新部署後自己更新到新版。

1B 在開發用的內建瀏覽器（手機尺寸）操作過：六個新練習各一輪、跨類型的今天的複習、五個檢視、匯入舊進度後到期 28。內建瀏覽器的語音不會真的發聲，所以下面這些只有自動化測試，要在手機上確認：

- 句子練習按「看答案」的那一下會念出來。
- 文章的連播，以及念到哪一行的標示。
- 不同練習交替出現時，鍵盤不會收起來再打開（第 11 節的 `.round-keeper`）。

## 2. 目錄與依賴方向

```
content/<lang>/*.json      內容（純 JSON）
import/                    舊資料，不進 git；只有 scripts/ 讀
out/                       轉換產生的進度匯入檔，不進 git
scripts/                   migrate-de、migrate-de-progress、build-de-texts、validate-content、check-private、make-icons、seeds/
public/                    圖示（由 scripts/make-icons.ts 產生）
src/
  core/                    純邏輯：types、day、rng、normalize、srs、round、plan、drill、transfer、errors、gloss
  content/                 schema/（共用型態）、version.ts、load.ts
  packs/                   types.ts、registry.ts、schema.ts（驗證器登記）、field.tsx（打字題共用的輸入框）、drill.css
  packs/<lang>/            schema.ts、consts.ts、index.ts、lexicon.logic.ts、drills/*.logic.ts 加 *.view.tsx
  views/                   檢視：句子庫、文法卡、錯誤模式、週計畫、文章
  storage/                 adapter.ts（介面）、idb.ts、memory.ts、export-schema.ts
  speech/                  tts.ts
  app/                     main、App、router、context、hooks、speaker、pwa、services/、screens/
  ui/                      tokens.css、base.css
  test/                    測試用的假資料與假服務（fixtures 只有名詞；de-fixtures、de-pack 是七個練習都在的德文）
```

依賴只能往左指：

```
core ← content ← packs ← app
core ← content ← views ← app
core ← storage ← app
       speech  ← app
```

這些規則是會失敗的測試（`scripts/architecture.test.ts`），不只是約定：

- **依賴方向。** 每一層只能 import 允許的那幾層和套件。
- **純的部分由編譯器擋。** `tsconfig.pure.json` 不含 DOM lib，涵蓋 `src/core`、所有 schema、`consts.ts`、`*.logic.ts`、`storage/adapter.ts`、`storage/memory.ts`。這些檔一用到 `window`、`document`、`indexedDB` 就編不過。
- **只有 `storage/idb.ts` 碰 IndexedDB，只有 `speech/tts.ts` 碰 speechSynthesis。** 沒有任何地方用 localStorage。
- **zod 不進首頁的載入量。** 只有 schema 檔可以 import zod；其他檔拿它們的東西只能 `import type`。執行期要用的常數放在沒有 zod 的檔（`content/version.ts`、`packs/<lang>/consts.ts`）。匯入檔的驗證是用到才動態載入。
- **亂數、時間、id 都是注入的**（`Rng`、`Clock`、`newId`）。core 和 `*.logic.ts` 不直接呼叫 `Math.random()` 或 `new Date()`。
- **練習、回合、檢視裡沒有計時器。** core、packs、views、回合畫面與回合服務裡不能出現 `setTimeout`、`setInterval`、`Date.now` 這類東西。
- **檢視不出題、不寫作答紀錄。** `src/views/` 只能 import core 和 content（型別），碰不到 storage、speech、packs。整個 `src/app/` 裡只有 `services/round.ts` 寫作答紀錄與回合紀錄。
- **執行期不讀 `import/`，資源路徑不寫死。**

接點：只有 `src/app/` 同時碰 storage 與 speech。drill 的 view 和檢視都只拿資料和 callback（包含播音）。

## 3. 內容

每個語言一個資料夾。德文有這些檔：

| 檔 | 型態 | schema |
| --- | --- | --- |
| `pack.json` | 語言包設定：主題、標籤顯示名、格填空預設選項 | `src/content/schema/shared.ts` |
| `nouns.json`、`verbs.json`、`cases.json`、`orders.json`、`times.json`、`numbers.json` | 德文專屬 | `src/packs/de/schema.ts` |
| `sentences.json`、`grammar.json`、`errors.json`、`texts.json`、`plan.json` | 跨語言共用 | `src/content/schema/shared.ts` |

- **命名原則：** 共用型態用語言中立的欄位名（`text`），專屬型態維持原欄位名（`de`、`inf`）。
- **id 原樣保留，只在語言內唯一。**
- **去練連結是結構化的：** `{"drill": "de.case", "where": {"caseType": "dat"}}` 或 `{"view": "grammar", "family": "語序"}`。
- **錯誤模式的比對規則和去練連結同一個形狀：** `errors.json` 的項目可以寫 `match`（`drill` 加 `where` 或 `ids`）。這個範圍裡的練習錯題就歸到這個模式，同一條規則也當這個模式的「去練」。驗證規則和連結共用。
- **text：** `{ id: "tx001", type: "text", title, kind: "dialogue" | "prose", level: 1 | 2, lines: [{ text, zh, speaker?, from?, note? }], keywords? }`。`from` 是來源句的 id。有 `speaker` 的行才算對話：`dialogue` 至少要有兩個說話者，`prose` 不能有 `speaker`。`dialogue` 裡沒寫 `speaker` 的行是旁白或獨白。
- **`pack.json` 的 `labels` 分組名和連結的條件欄位同名**（`kind`、`sets`、`caseType`、`artType`、`gender`），範圍的顯示名直接查表。
- **驗證：** `npm run validate:content` 對每個檔跑 zod（多寫的欄位會被擋），再跑跨檔檢查：id 不重複、前綴對、參照對得上、文法卡和錯誤模式互指一致、語序字塊拼得回答案、格題恰好一個 `___`、答案在選項裡、主題存在、連結的每個條件都對得到題目。同一套檢查掛在 `npm test`（`scripts/lib/scripts.test.ts`）和 `npm run build`。
- **公開的內容不放課本與講義的句子**（第 14 節第 15 點）：`validate:content` 另外擋 `source: "textbook"` 的句子（`scripts/lib/content-fs.ts` 的 `publicContentIssues`）。這條只管 `content/` 這個公開的資料夾；schema 仍然允許這個來源，留給之後不公開的內容用。
- **型別：** TS 型別全部由 schema 的 `z.infer` 產生。
- **載入：** `src/content/load.ts` 用 `BASE_URL + 'content/<lang>/<file>.json'` 取檔，只檢查 `pack.json` 的 `schemaVersion`。`ContentService`（`src/app/services/content.ts`）分兩步：
  - `load(lang)`：`pack`、`plan`，加上有 drill 在用的型態。語言首頁和回合只等這些。
  - `loadItems(lang, type)`：其他型態（文法卡、錯誤模式、text），檢視打開時才等。`load()` 完成後會在背景先把它們抓一次，Service Worker 就有離線的版本；背景抓失敗不報錯，用到時再試。
- **轉換：** `scripts/migrate-de.ts` 讀 `import/de`，套用 `scripts/seeds/` 的兩份表，驗證、檢查個資，然後寫入 `content/de`。`content/de` 已有檔案時要 `--force`。轉換只是起點，之後 `content/` 才是正本。沒有轉換規則的舊欄位會印出提醒，不會默默不見。它不產生、也不覆寫 `texts.json`（舊資料沒有文章）；驗證時會連已經存在的 `texts.json` 一起驗。
  - `de-exclude.json`：不帶過去的項目，寫法是「檔名 → 條件」，條件和去練連結的 `where` 同一種。現在只有一條：`source` 是 `textbook` 的句子。符合的項目不寫出去，其他項目指到它們的 `sentenceIds`（以及其他 `…Ids` 欄位）一併拿掉。少了這個檔，轉換會停下來。
  - `de-overrides.json`：要改寫的項目（含個資的，以及原本用講義句當例句的語序題、文法卡、動詞備註）。排除先做，所以改寫表還指到被排除的 id 會直接失敗。
- **text 的組稿：** `scripts/build-de-texts.ts` 照手寫的組稿表（`scripts/seeds/de-texts.ts`：哪幾句、順序、誰講、標題、關鍵字，也可以寫 `order` 和 `addedOn`）從 `content/de/sentences.json` 帶入句子，寫出 `content/de/texts.json`，不動其他檔。一問一答的句子（中間有「 — 」）拆成兩行、兩個說話者。同樣只是起點：`texts.json` 已經存在時要 `--force`。組稿表現在只有我寫的兩篇（`tx016`、`tx017`），重跑的結果和 `texts.json` 相同。
- **舊進度：** `scripts/migrate-de-progress.ts` 把 `import/de/progress.json` 轉成站的匯入檔 `out/de-progress.import.json`，見第 6 節。

## 4. 使用者資料模型

定義在 `src/core/types.ts`。

```ts
type LangId = 'de' | 'es' | 'en' | 'ja';
type Day = string;                 // 本地日期 YYYY-MM-DD，分界是本地半夜
type Axis = 'say' | 'read';        // 德文全是 say；read 留給 Phase 3 的兩軸

interface ItemState {              // 每題狀態與到期
  lang: LangId; itemId: string; axis: Axis;
  status: 'weak' | 'known';        // 沒有紀錄＝未練
  reps: number;                    // 0–4：已通過幾個間隔
  due: Day;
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
}

interface RoundRecord {
  id: string; lang: LangId; at: string; day: Day;
  source: 'due' | 'scope' | 'retest' | 'exam';   // exam 留給 Phase 2
  scopeLabel: string; drills: string[];
  total: number; correct: number; itemIds: string[];
  legacy?: true;                   // 從舊頁面匯入的
}
```

其餘：`Flag`（有疑問）、`PackState`（週計畫勾選、text 讀聽紀錄、之後的單元過關）、`Touch`（今天碰過）、`Settings`（週表、voice、語速、開關、主題）。

**不記錄任何作答時間長度。**

## 5. IndexedDB

資料庫 `langapp`，版本 1。實作在 `src/storage/idb.ts`。

| store | 鍵 | 索引 | 內容 |
| --- | --- | --- | --- |
| `itemState` | `[lang, itemId, axis]` | `byLang`、`byLangDue` | 每題狀態與到期 |
| `attempts` | `id` | `byLangAt`、`byItem` | 作答紀錄 |
| `rounds` | `id` | `byLangAt` | 回合紀錄 |
| `flags` | `[lang, itemId]` | `byLang` | 有疑問 |
| `packState` | `[lang, kind, id]` | `byLangKind` | 週計畫勾選等 |
| `touches` | `[lang, day]` | `byLang` | 今天碰過 |
| `settings` | `key` | — | 設定，一個欄位一列 |
| `meta` | `key` | — | 上次匯出時間、舊頁面的累計數字（legacy） |

- `attempts` 和 `rounds` 的 id 是 uuid，合併匯入和之後換後端才不會撞號。
- 多筆寫入走 `write()`：出錯就明確中止交易，要嘛全成、要嘛全不算。匯入中途失敗不會清掉原本的資料。

## 6. StorageAdapter

介面在 `src/storage/adapter.ts`。業務邏輯只透過它存取，之後可以換成 Supabase。兩個實作（IndexedDB、記憶體）跑同一組測試（`src/storage/contract.ts`），換後端時也拿這組來驗。

```ts
interface StorageAdapter {
  getItemStates(lang): Promise<ItemState[]>;
  recordAnswer(input: { attempt: Attempt; state: ItemState }): Promise<void>;   // 原子寫入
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
  subscribe(fn: (change: StorageChange) => void): () => void;
}
```

### 匯出與匯入

- 匯出檔：`{ format: 'langapp.export', version: 1, exportedAt, appVersion, data, legacy? }`。`data` 裡少了的區塊當成空的，所以轉換腳本可以只產生部分資料。
- 匯入檔先過 `src/storage/export-schema.ts` 的 zod 驗證。版本比站新就拒絕，比站舊就升級。
- 畫面先顯示各類筆數，再讓使用者選「合併」或「覆蓋」；覆蓋要再確認一次。
- 合併規則是純函式，在 `src/core/transfer.ts`：

| 資料 | 合併時 |
| --- | --- |
| 每題狀態 | `updatedAt` 較新的贏 |
| 作答紀錄、回合 | 以 id 聯集 |
| 有疑問 | `at` 較新的贏 |
| 週計畫勾選 | 聯集，同一項取較早的日期 |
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
- **語言包**（`src/packs/<lang>/index.ts`）：`{ id, name, files, planFile, drills, mainMode, speech, lexicon?, gate? }`。`mainMode` 對回 LEARNING 的「轉移」；`lexicon` 給文章的點字註解（第 11 節）；`gate` 留給 Phase 3。語言包是用到才載入的（`src/packs/registry.ts`）。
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
  fill?: Candidate[];             // due 模式：到期不滿時，從這裡挑沒練過的加進來
  states: ReadonlyMap<string, ItemState>;
  today: Day; rng: Rng;
  size?: number;                  // 預設 10，也是上限
  only?: ReadonlySet<string>;     // 只重測錯題
}): Candidate[];

reduceRound(state: RoundState, event: RoundEvent): RoundState;   // 作答 → 回饋 → … → 結算
```

取題規則：

1. **到期模式**（今天的複習）：先取到期的，等最久的先出。不滿 10 題時，從週計畫目前這一段的範圍挑沒練過的加進來；範圍內沒有新題就不加，一輪可以不滿 10 題。
2. **範圍模式**（語言首頁、清單或文法卡的「去練」）：到期的先出，再來是沒練過的，最後依「最久沒出」排。所以重複出現的一定是範圍裡最久沒出的那幾題；還有沒出過的題時，會先把它們出完。這就是「範圍內每題各出一次才重複」，跨回合也成立，不必另存抽籤桶。
3. 上限 10。一輪內同一題不重複；同一個動詞一輪只出一個人稱。
4. 照類型輪流發，相鄰兩題盡量不同類型。
5. 只重測錯題用同一個函式，把候選限制在錯的那幾題。

寫入規則（`src/app/services/round.ts`）：

- 每答一題就寫一筆 attempt 並更新該題狀態，對錯都寫。
- 回合紀錄只在答完最後一題時寫一次；中途離開不留回合紀錄。
- 結算頁的「標弱／標會」覆寫那一題的判定：以開始這一輪時的狀態重新套用規則，attempt 記 `overridden`，回合紀錄的答對數跟著改。標來標去結果都一致。
- 自評的練習（`selfRated`）：`RoundSession.answer()` 寫完紀錄就直接推到下一題，不停在回饋。結算頁照樣可以改標。
- 只重測錯題時題目會重新 `build`，動詞因此會再出剛剛答錯的那個人稱（它在 `variants` 裡是錯的）。

## 9. SRS

`src/core/srs.ts`，間隔 3／7／14／30 天。

| 情況 | 結果 |
| --- | --- |
| 答對，新題 | 第 1 階，3 天後到期，狀態「會」 |
| 答對，已到期 | 升一階（上限第 4 階），從今天起算，狀態「會」 |
| 答對，還沒到期，狀態「會」 | 不升階，到期日從今天重新起算 |
| 答對，還沒到期，狀態「弱」 | 不變。這是當天答錯後再答對（同一輪重測或另開一輪） |
| 答錯 | 回第 0 階，狀態「弱」，明天到期 |

- 一題一天最多升一階（升階後到期日在未來，自然成立）。
- 「到期 N」＝到期日 ≤ 今天、而且有 drill 可出的題數。不算逾期幾天，不累計。
- 「弱→會幾個」數 `statusFrom === 'weak'` 而且 `statusSince` 在這週內的題（1C）。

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
| `#/` | 首頁（目前只有語言卡片與到期數；完整首頁在 1C） |
| `#/de` | 德文首頁：今天的複習、文章與檢視的入口、每個練習（「全部」一列，其他範圍收在「依範圍」裡） |
| `#/de/round?src=due` | 今天的複習一輪 |
| `#/de/round?drill=de.noun&theme=furniture,objects` | 指定範圍的一輪 |
| `#/de/texts` | 文章清單，分兩級 |
| `#/de/text/tx016?mode=listen` | 一篇文章。`mode`：`read`（預設）、`listen`、`retell`、`speak` |
| `#/de/sentences?source=own` | 句子庫。`source`：`own`、`textbook`，不寫是全部 |
| `#/de/grammar?family=語序` | 文法卡。`family` 篩家族，`ids` 指定幾張 |
| `#/de/errors` | 錯誤模式 |
| `#/de/plan` | 週計畫 |
| `#/settings` | 語音、外觀、匯出匯入、版本 |

- **鍵盤可以一路打下去：** 作答時 Enter 送出，回饋時 Enter 下一題。同一種練習連著出時沿用同一個輸入框，手機的鍵盤不會每題收起來再打開。
- **不同練習交替時的鍵盤：** 換到另一種要打字的練習時，舊的輸入框會被拿掉。回合畫面有一個看不見的輸入框（`.round-keeper`）；按「下一題」的那個呼叫裡先把焦點移給它，鍵盤就留著，新的輸入框出現後再把焦點接過去。下一題是排字塊（`input: 'arrange'`）就不接，鍵盤自然收起來。
- **色票與字型**沿用舊入口頁：IBM Plex Sans 加 Newsreader、灰白底、藍色重點，支援深色模式。德文的 der／die／das／複數四色是語意色（`--g-m`、`--g-f`、`--g-n`、`--g-pl`）。字型自架（`@fontsource`，只載 latin 子集），離線可用。tokens 在 `src/ui/tokens.css`。
- **介面文字不出現「落後」「補」「逾期」這類字**（有測試擋）。

### 檢視

`src/views/` 的元件只拿資料和 callback；資料的載入、連結的網址、播音、存檔都由 `src/app/screens/` 的同名畫面傳進去。檢視不出題、不寫作答紀錄。檢視不分語言：內容是哪個語言由 `lang` 傳進來，不寫死。

接點在 `src/app/services/`：`links.ts`（內容裡的連結 → 網址）、`errors.ts`（錯誤模式的統計）、`plan.ts`（週計畫的勾選與每日加練）。

| 檢視 | 內容 | 會寫入的東西 |
| --- | --- | --- |
| 句子庫 `SentenceLibrary` | 我寫的／課本（依課分組）。每句可播音；展開看原句、為什麼改、錯誤分類、備註。每組有「去練」。公開的內容裡現在沒有課本句（第 14 節第 15 點），「課本」那一組是空的 | 無 |
| 文法卡 `GrammarCards` | 依家族篩選。規則一直看得到；展開看說明、例句（可播音）、相關的錯誤模式。有連結的卡有「去練」 | 無 |
| 錯誤模式 `ErrorPatterns` | 一張表：每個模式在對話批改錯幾次、在練習錯幾次。歸不到模式的練習錯題依練習另外列 | 無 |
| 週計畫 `PlanChecklist` | 分段的打勾清單與每日加練 | `packState`（`kind: 'plan'`、`id: 'main'`、`value: { done }`） |
| 文章 `TextList`、`TextReader` | 分兩級的清單；讀、聽、重述、你來說 | 無 |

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
  - 讀：每行可播、可連播。點一個字看註解：題庫對得到的名詞、動詞詞形帶出原形和中文，對不到的只顯示整句中文與備註。
  - 聽：原文先遮住，連播時標出念到哪一行，每行可以個別打開。
  - 重述：隱藏原文，只給關鍵字；說完再打開原文對照。
  - 換模式、或把原文蓋回去，正在播的會停（見第 10 節）。
  - 你來說（`dialogue` 才有）：選自己是哪個說話者。對方的台詞和旁白自動播並顯示，我的台詞只給中文；按「看答案」顯示並念出來，再按「下一句」。流程在 `src/views/roleplay.logic.ts`。
  - 可理解度百分比是 1C 的事。
- **點字註解**（`src/core/gloss.ts`，純函式）
  - 語言包的 `lexicon(itemsOf)` 回傳詞條：`{ itemId, lemma, zh, forms: [{ form, requires?, info? }] }`。德文在 `src/packs/de/lexicon.logic.ts`：名詞收單數、複數、女性形；動詞收原形、六個人稱形、過去分詞。
  - 可分動詞的人稱形拆成兩個字：`steige` 要同一行裡也有 `ein` 才算 einsteigen，反過來點 `ein` 也一樣。反身動詞只比對動詞本身。
  - 比對不分大小寫。一個字可以對到不只一個詞條（`Essen`／`essen`），全部列出。

## 12. PWA 與部署

- `base` 來自環境變數 `BASE_PATH`：GitHub Actions 設成 Pages 的子路徑，本機是 `/`。
- **更新：** `registerType: 'prompt'`，由 `src/app/pwa.ts` 接手。有新版就自動套用並重載；回合進行中先不重載，結算或離開回合才套用。回到前景時主動檢查更新。`cleanupOutdatedCaches` 清舊快取。設定頁顯示版本與建置時間，可以手動檢查更新。
- **precache：** 程式、樣式、字型、圖示、`index.html`、manifest。
- **content：** 由 `vite.config.ts` 裡的小外掛從 `content/` 送出（開發時）或複製進 `dist/content/`（建置時）。不放進 precache，執行期走 network-first，四秒沒回應就用上次存的。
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
- 假內容有兩包：`src/test/fixtures.ts` 只有名詞（1A 的測試）；`src/test/de-fixtures.ts` 加 `de-pack.ts` 七個練習和檢視的內容都有（跨類型的回合、檢視）。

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

沿用的預設：

- 不做：名詞翻卡、格填空的選擇模式、20 題或整個範圍一輪、作答計時。格題的 `options` 保留，只在開提示時顯示。
- 紅卡條件：距上次碰 ≥ `maxGapDays` 天（德文 2）。
- 未校對（沒有 `checkedOn`）的項目照樣出題。
- 進度匯入檔不進 repo。

1B 實作時定的細節（和上面的決定不衝突，驗收時一起看）：

- 動詞反射的 `er` 人稱，主詞打 `er`、`sie`、`es` 都接受。
- 格填空的「提示」顯示選項，不顯示名詞的性別；看過提示不影響判定。
- 句子練習預設把游標放在輸入框（和其他打字題一致），不打字直接按「看答案」也可以。
- 週計畫：之後的段只能看，不能先勾。
- 文章還不記「讀過／聽過」；這個和可理解度一起在 1C 做。
- 德文首頁上，每個練習只列「全部」，其他範圍收在「依範圍」裡（七個練習全部攤開太長）。
- 比對前的正規化多整理一次空白：`steige ... ein`、`Hallo , du` 不會因為多一格而判錯。

還沒定（1C 開始前要定）：

- 可理解度的「已會字集」怎麼算，以及冷啟動。
- 首頁上還沒有 pack 的三個語言怎麼呈現。

## 15. 預留，不實作

| 之後的需求 | 現在留的位置 |
| --- | --- |
| Phase 2 西文：課程單元與過關（12 題 80%） | `PackState` 的 `kind: 'unit'`、`RoundRecord.source: 'exam'` |
| Phase 3 英文：只練教過的 | 語言包的 `gate(item, today)`、項目的 `taught` 日期 |
| Phase 3 英文：看懂／會說兩軸 | `ItemState.axis` |
| Phase 3 日文：必背子集 | 項目的 `sets` |
| Phase 3 日文：數字聽力反應題 | `DrillLogic.input`、`say(q, 'prompt')` |
| AI 情境對話與批改 | `AiAdapter { available(); converse(); correct() }`，介面未建檔 |
| 不公開的內容（課本、講義的句子與文章）登入後從雲端載入 | 句子的 `source: "textbook"`、句子庫的來源篩選；`tb001`–`tb110`、`tx001`–`tx015` 的 id 保留 |

## 16. 對回 LEARNING.md

| 原則 | 落在哪 |
| --- | --- |
| 提取 | 所有 drill 都是打字、排字塊或說出來；沒有翻卡 |
| 間隔 | `core/srs.ts` |
| 交錯 | `core/round.ts`：到期優先、類型輪流、每題一次、上限 10 |
| 情境線索 | 句子練習的題目：有 `cue` 就用 `cue`，沒有才用中文句意 |
| 語塊 | 句子是項目，有自己的練習（`de.sentence`）；名詞與動詞的 `sentenceIds` 指回句子 |
| 可理解輸入 | `texts.json`、文章檢視、點字註解（`core/gloss.ts`）；可理解度百分比在 1C |
| 輸出與注意差距 | 站不批改；句子庫顯示 `original`／`why`／`errorIds`，錯誤模式檢視把對話批改和練習的錯放在同一張表 |
| 流暢度 | 文章檢視的連播、重述、你來說；沒有計時 |
| 轉移 | 語言包的 `mainMode`、drill 的 `input` |
| 習慣 | 只顯示到期 N、幾天沒碰、這週碰了幾天、弱→會幾個（1C） |
| 三種時間 | `schedule`、`plan`、`srs` 三個模組互不引用 |
