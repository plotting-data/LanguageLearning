# ARCHITECTURE.md — 地圖

改任何東西之前先讀這份和要碰的模組。碰到模組邊界或介面，改完同步更新這份。

- 規格來源：[BRIEF.md](BRIEF.md)（硬規則與分期）、[LEARNING.md](LEARNING.md)（學習設計）。
- 加內容：[CONTENT.md](CONTENT.md)。

## 1. 進度

| 里程碑 | 內容 | 狀態 |
| --- | --- | --- |
| 1A 垂直切片 | 骨架、PWA、StorageAdapter、回合引擎、migrate-de、名詞性別 drill、部署 | 已部署（2026-12-30）。手機上確認過安裝、離線、語音；重新部署後的自動更新還沒確認 |
| 1B 德文補齊 | 動詞反射、格填空、語序、時間、數字；五個 View；text 第一批；舊進度匯入 | 未開始 |
| 1C 首頁與打磨 | 週表、今天建議、幾天沒碰、可理解度、手機排版 | 未開始 |

網址：<https://plotting-data.github.io/LanguageLearning/>

Service Worker 在開發用的內建瀏覽器裡註冊不了，所以安裝、離線、更新只能在手機上驗。自動化測試只涵蓋更新時機的邏輯（`src/app/pwa.test.tsx`）。

- 2026-12-30 在手機上確認過：加入主畫面、離線打得開、答完會念、鍵盤不會每題收起來。
- 還沒確認：重新部署後，手機會自己更新到新版。

## 2. 目錄與依賴方向

```
content/<lang>/*.json      內容（純 JSON）
import/                    舊資料，不進 git；只有 scripts/ 讀
scripts/                   migrate-de、validate-content、check-private、make-icons、seeds/
public/                    圖示（由 scripts/make-icons.ts 產生）
src/
  core/                    純邏輯：types、day、rng、normalize、srs、round、plan、drill、transfer
  content/                 schema/（共用型態）、version.ts、load.ts
  packs/                   types.ts、registry.ts、schema.ts（驗證器登記）
  packs/<lang>/            schema.ts、consts.ts、index.ts、drills/*.logic.ts 加 *.view.tsx
  storage/                 adapter.ts（介面）、idb.ts、memory.ts、export-schema.ts
  speech/                  tts.ts
  app/                     main、App、router、context、hooks、pwa、services/、screens/
  ui/                      tokens.css、base.css
  test/                    測試用的假資料與假服務
```

依賴只能往左指：

```
core ← content ← packs ← app
core ← storage ← app
       speech  ← app
```

這些規則是會失敗的測試（`scripts/architecture.test.ts`），不只是約定：

- **依賴方向。** 每一層只能 import 允許的那幾層和套件。
- **純的部分由編譯器擋。** `tsconfig.pure.json` 不含 DOM lib，涵蓋 `src/core`、所有 schema、`consts.ts`、`*.logic.ts`、`storage/adapter.ts`、`storage/memory.ts`。這些檔一用到 `window`、`document`、`indexedDB` 就編不過。
- **只有 `storage/idb.ts` 碰 IndexedDB，只有 `speech/tts.ts` 碰 speechSynthesis。** 沒有任何地方用 localStorage。
- **zod 不進首頁的載入量。** 只有 schema 檔可以 import zod；其他檔拿它們的東西只能 `import type`。執行期要用的常數放在沒有 zod 的檔（`content/version.ts`、`packs/<lang>/consts.ts`）。匯入檔的驗證是用到才動態載入。
- **亂數、時間、id 都是注入的**（`Rng`、`Clock`、`newId`）。core 和 `*.logic.ts` 不直接呼叫 `Math.random()` 或 `new Date()`。
- **練習和回合裡沒有計時器。** core、packs、回合畫面與回合服務裡不能出現 `setTimeout`、`setInterval`、`Date.now` 這類東西。
- **執行期不讀 `import/`，資源路徑不寫死。**

接點：只有 `src/app/` 同時碰 storage 與 speech。drill 的 view 只拿資料和 callback。

## 3. 內容

每個語言一個資料夾。德文有這些檔（`texts.json` 在 1B 加入）：

| 檔 | 型態 | schema |
| --- | --- | --- |
| `pack.json` | 語言包設定：主題、標籤顯示名、格填空預設選項 | `src/content/schema/shared.ts` |
| `nouns.json`、`verbs.json`、`cases.json`、`orders.json`、`times.json`、`numbers.json` | 德文專屬 | `src/packs/de/schema.ts` |
| `sentences.json`、`grammar.json`、`errors.json`、`plan.json` | 跨語言共用 | `src/content/schema/shared.ts` |

- **命名原則：** 共用型態用語言中立的欄位名（`text`），專屬型態維持原欄位名（`de`、`inf`）。
- **id 原樣保留，只在語言內唯一。**
- **去練連結是結構化的：** `{"drill": "de.case", "where": {"caseType": "dat"}}` 或 `{"view": "grammar", "family": "語序"}`。
- **`pack.json` 的 `labels` 分組名和連結的條件欄位同名**（`kind`、`sets`、`caseType`、`artType`、`gender`），範圍的顯示名直接查表。
- **驗證：** `npm run validate:content` 對每個檔跑 zod（多寫的欄位會被擋），再跑跨檔檢查：id 不重複、前綴對、參照對得上、文法卡和錯誤模式互指一致、語序字塊拼得回答案、格題恰好一個 `___`、答案在選項裡、主題存在、連結的每個條件都對得到題目。同一套檢查掛在 `npm test`（`scripts/lib/scripts.test.ts`）和 `npm run build`。
- **型別：** TS 型別全部由 schema 的 `z.infer` 產生。
- **載入：** `src/content/load.ts` 用 `BASE_URL + 'content/<lang>/<file>.json'` 取檔，只檢查 `pack.json` 的 `schemaVersion`。目前只載有 drill 在用的型態（1A 是 `pack`、`plan`、`nouns`）；其他型態等對應的檢視做出來再載。
- **轉換：** `scripts/migrate-de.ts` 讀 `import/de`，套用 `scripts/seeds/de-overrides.json`，驗證、檢查個資，然後寫入 `content/de`。`content/de` 已有檔案時要 `--force`。轉換只是起點，之後 `content/` 才是正本。沒有轉換規則的舊欄位會印出提醒，不會默默不見。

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
  input: 'type' | 'arrange' | 'speak';
  pool(items: readonly I[], where?: Scope['where']): I[];
  build(item: I, ctx: { rng: Rng; state?: ItemState; pack: M }): Question<P>;
  judge(q: Question<P>, response: R): Verdict;
  say(q: Question<P>, when: 'prompt' | 'answer'): string | null;   // 只回要念的字，不發聲
  summarize(q: Question<P>): { prompt: string; answer: string };   // 結算列
  typed(response: R): string;     // 寫進作答紀錄的「我打的內容」
}

interface Drill<I, P, R> extends DrillLogic<I, P, R, PackMeta> {
  render: ComponentType<{ q: Question<P>; phase: 'ask' | 'feedback'; verdict?: Verdict; onAnswer(r: R): void }>;
  browseBy?: string;              // 語言首頁依哪個條件分組列出（名詞依 theme）
}
```

- **分工：** drill 管出題內容、判題、畫面；引擎管抽題、到期、寫紀錄、結算、重測、標記、念答案。
- **語言包**（`src/packs/<lang>/index.ts`）：`{ id, name, files, planFile, drills, mainMode, speech, gate? }`。`mainMode` 對回 LEARNING 的「轉移」；`gate` 留給 Phase 3。語言包是用到才載入的（`src/packs/registry.ts`）。
- **已實作：** `de.noun` 名詞性別。1B 加 `de.verb`、`de.case`、`de.order`、`de.time`、`de.number`。

### 名詞性別的判題

打「冠詞 + 德文」，可加「, 複數」。沿用舊頁面的比對規則：

- 比對前統一小寫、去掉 `.,!?`、把「…」當空白；`ß` 可以打 `ss`；`ä ö ü` 不接受 `ae oe ue`。
- 冠詞要對、單字要對；有打複數才檢查複數，可以帶 `die`。逗號接受全形的。
- 只有複數的名詞（`gender: "pl"`）冠詞是 `die`，不檢查複數。不可數名詞打了複數也不算錯。
- 有女性形的職業：`der` + 男性形或 `die` + 女性形都算對。（舊頁面這裡只認 `der`，連 `der` + 女性形也算對，是它的 bug。）
- 「不知道」等於交空白，算錯。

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
- 回合裡「答完念一次正解」：`onAnswer` 在同一個同步呼叫裡先判題、再 `speakNow()`，寫入 IndexedDB 放在後面，不先 `await`。

## 11. 畫面與路由

hash 路由（GitHub Pages 沒有 SPA fallback，這樣 deep link 不會 404）。

| 路由 | 畫面 |
| --- | --- |
| `#/` | 首頁（1A 只有語言卡片與到期數；完整首頁在 1C） |
| `#/de` | 德文首頁：今天的複習、每個練習依範圍列出 |
| `#/de/round?src=due` | 今天的複習一輪 |
| `#/de/round?drill=de.noun&theme=furniture,objects` | 指定範圍的一輪 |
| `#/settings` | 語音、外觀、匯出匯入、版本 |

- **鍵盤可以一路打下去：** 作答時 Enter 送出，回饋時 Enter 下一題。同一種練習連著出時沿用同一個輸入框，手機的鍵盤不會每題收起來再打開。
- **色票與字型**沿用舊入口頁：IBM Plex Sans 加 Newsreader、灰白底、藍色重點，支援深色模式。德文的 der／die／das／複數四色是語意色（`--g-m`、`--g-f`、`--g-n`、`--g-pl`）。字型自架（`@fontsource`，只載 latin 子集），離線可用。tokens 在 `src/ui/tokens.css`。
- **介面文字不出現「落後」「補」「逾期」這類字**（有測試擋）。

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
| `dom` | jsdom | `*.test.tsx`：drill 的 view、回合畫面、設定頁、路由、更新時機 |

- 轉換腳本的測試用照舊資料形狀編的小份假資料，不依賴 `import/`。
- `scripts/lib/scripts.test.ts` 會驗 repo 裡真正的 `content/`。
- `scripts/architecture.test.ts` 擋模組邊界與硬規則。
- 畫面測試共用 `src/test/harness.tsx`（記憶體儲存、假語音、固定時鐘與亂數）。

## 14. 已定案的決定

2026-12-30 確認：

1. **部署：** repo 公開，GitHub Pages。`import/` 不進 git。
2. **個人內容：** 先改寫含個資的項目再放進 `content/`。
3. **色票字型：** 舊入口頁那組。
4. **週計畫：** 從第 1 段開始。目前在哪一段由勾選推導：第一個驗收還沒勾的段。
5. **動詞反射：** 一個動詞一題，每次抽一個人稱，答錯過的先出。
6. **弱／會：** 跟著最近一次作答走，結算頁可覆寫。當天答錯後再答對不改狀態。
7. **到期不滿 10 題：** 加進目前這一段範圍裡沒練過的。

沿用的預設：

- 不做：名詞翻卡、格填空的選擇模式、20 題或整個範圍一輪、作答計時。格題的 `options` 保留，只在開提示時顯示。
- 紅卡條件：距上次碰 ≥ `maxGapDays` 天（德文 2）。
- 未校對（沒有 `checkedOn`）的項目照樣出題。
- 進度匯入檔不進 repo。

還沒定（1B／1C 開始前要定）：

- 句子要不要有 drill（看提示 → 說或打 → 看答案 → 自評）。
- 可理解度的「已會字集」怎麼算，以及冷啟動。
- text 第一批的組法，「兩個難度」的意思。
- 錯誤模式怎麼把練習錯題歸到 `errors.json` 的模式。
- 驗收文字裡的「2 秒內答」怎麼顯示。
- 首頁上還沒有 pack 的三個語言怎麼呈現。
- `plan.json` 的 `notes` 是舊頁面的說明（「想往下也可以先走」），和現在「驗收勾完才進下一段」不一致，做週計畫檢視時要改寫。

## 15. 預留，不實作

| 之後的需求 | 現在留的位置 |
| --- | --- |
| Phase 2 西文：課程單元與過關（12 題 80%） | `PackState` 的 `kind: 'unit'`、`RoundRecord.source: 'exam'` |
| Phase 3 英文：只練教過的 | 語言包的 `gate(item, today)`、項目的 `taught` 日期 |
| Phase 3 英文：看懂／會說兩軸 | `ItemState.axis` |
| Phase 3 日文：必背子集 | 項目的 `sets` |
| Phase 3 日文：數字聽力反應題 | `DrillLogic.input`、`say(q, 'prompt')` |
| AI 情境對話與批改 | `AiAdapter { available(); converse(); correct() }`，介面未建檔 |

## 16. 對回 LEARNING.md

| 原則 | 落在哪 |
| --- | --- |
| 提取 | 所有 drill 都是打字、排字塊或說出來；沒有翻卡 |
| 間隔 | `core/srs.ts` |
| 交錯 | `core/round.ts`：到期優先、類型輪流、每題一次、上限 10 |
| 情境線索 | sentence 的 `cue` 欄位（1B） |
| 語塊 | 句子是項目；名詞與動詞的 `sentenceIds` 指回句子 |
| 可理解輸入 | `texts.json`、TextReader、`core/coverage.ts`（1B、1C） |
| 輸出與注意差距 | 站不批改；sentence 的 `original`／`why`／`errorIds` 加錯誤模式檢視（1B） |
| 流暢度 | TextReader 的連播、重述、你來說（1B）；沒有計時 |
| 轉移 | 語言包的 `mainMode`、drill 的 `input` |
| 習慣 | 只顯示到期 N、幾天沒碰、這週碰了幾天、弱→會幾個（1C） |
| 三種時間 | `schedule`、`plan`、`srs` 三個模組互不引用 |
