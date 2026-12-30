# CONTENT.md — 怎麼加內容

內容全部在 `content/<語言>/*.json`。加內容只改 JSON，不改程式。改完跑：

```bash
npm run validate:content
```

它會告訴你哪個檔、哪一筆、哪個欄位有問題。同一套檢查也掛在 `npm test` 和 `npm run build`，所以有問題的內容部署不出去。

## 這個 repo 是公開的

`content/` 會連同 git 歷史一起公開。寫進去之前先看一眼：名字、公司、電話這類個資不要放。

本機的 `import/private-strings.txt` 列了不能出現的字串（一行一個），`validate:content` 會擋。想多擋什麼就加一行。

## 檔案格式

- 一個型態一個檔，最外層是陣列，**一筆一行**。
- 沒有值的欄位整個不要寫，不要寫空字串。
- 多寫了 schema 沒有的欄位會被擋下來（通常是打錯欄位名）。

每一筆都有這些共通欄位：

| 欄位 | 說明 |
| --- | --- |
| `id` | 前綴加數字，接著目前最大的號碼往下編。**定了就不要改**，進度和錯題靠它對回來。 |
| `type` | 型態名，和檔案對應。 |
| `order` | 同型態裡的排序，不能重複。新的一筆用目前最大的加 1。 |
| `addedOn` | 加入的日期，`YYYY-MM-DD`。 |
| `rev` | 改過幾次。新的一筆寫 1，之後每修一次加 1。 |
| `checkedOn` | 校對過的日期。還沒校對就不寫；沒校對的照樣會出題。 |
| `note` | 補充說明，答完或展開時顯示。可不寫。 |

## 德文（`content/de/`）

| 檔 | id 前綴 | 自己的欄位 |
| --- | --- | --- |
| `nouns.json` | `n` | `de`、`gender`（`m` `f` `n` `pl`）、`plural`、`fem`、`ipa`、`zh`、`theme`、`sentenceIds` |
| `verbs.json` | `v` | `inf`、`forms`（六個人稱）、`kind`、`aux`、`pp`、`ipa`、`zh`、`sentenceIds`、`sets` |
| `cases.json` | `c` | `template`、`answer`、`artType`、`caseType`、`gender`、`noun`、`trigger`、`zh`、`options` |
| `orders.json` | `o` | `tokens`、`answer`、`alt`、`hint`、`zh`、`grammarIds` |
| `times.json` | `tm` | `display`、`answer`、`alt`、`hint`、`say` |
| `numbers.json` | `nm` | `display`、`answer`、`alt`、`say` |
| `sentences.json` | `s`（我寫的）、`tb`（課本） | `text`、`zh`、`source`、`tags`、`lesson`、`written`、`original`、`why`、`errorIds`、`cue` |
| `grammar.json` | `g` | `title`、`rule`、`body`、`examples`、`family`、`lesson`、`level`、`link`、`errorIds` |
| `errors.json` | `e` | `label`、`family`、`rule`、`tip`、`examples`、`grammarIds` |
| `plan.json` | — | 週計畫，見下面 |
| `pack.json` | — | 主題、標籤顯示名、格填空的預設選項 |

欄位的確切定義和註解在 `src/packs/de/schema.ts`（德文專屬）和 `src/content/schema/shared.ts`（句子、文法卡、錯誤模式、週計畫）。

### 各型態要注意的

- **名詞**
  - `plural` 寫完整形（`Tische`、`Länder`），不含 `die`，不用作業本的縮寫（`-e`）。不可數就不寫。
  - 只有複數的名詞（Eltern、Leute）`gender` 寫 `pl`，不寫 `plural`。
  - `theme` 要是 `pack.json` 裡 `themes` 的 id。新主題先加到 `pack.json`。
- **動詞**
  - 可分動詞的人稱形寫 `steige … ein`。
  - 反身動詞 `inf` 寫 `sich …`，人稱形連代名詞一起寫（`entspanne mich`）。
  - `sets: ["core"]` 是五個核心動詞。
- **格填空**
  - `template` 要恰好一個 `___`。
  - 介詞＋冠詞題（`artType: "contr"`）的 `___` 取代整段，`answer` 寫標準形（該縮就縮），一定要寫 `options`，而且要有不縮寫的陷阱。
  - 其他題沒寫 `options` 就用 `pack.json` 的預設五個。
- **語序**
  - `tokens` 要能拼回 `answer`，大小寫不管，標點附在字尾。
  - 倒裝有多解就放 `alt`，每個 `alt` 也要拼得回來。
- **時間、數字**
  - 念的字和 `answer` 一樣就不寫 `say`。
- **句子**
  - 對話批改後的句子：`source: "own"`，`text` 是改好的，`original` 是我原本寫的，`why` 是為什麼改，`errorIds` 指到錯誤模式。
  - `tags` 優先用 `pack.json` 裡 `tags` 的鍵；沒有的直接寫中文或原字，會原樣顯示。
  - 新句子進來時，順手把用到的名詞、動詞的 `sentenceIds` 補上。
- **錯誤模式**
  - 多錯一次就在 `examples` 加一筆 `{wrong, right, date}`。次數就是這個陣列的長度，不另外存。
- **文法卡和錯誤模式互相指**
  - 文法卡的 `errorIds` 和錯誤模式的 `grammarIds` 兩邊要一致，只寫一邊會被擋。

### 連結

文法卡的 `link`、週計畫任務的 `link` 有兩種：

```json
{"drill": "de.case", "where": {"caseType": "dat"}}
{"view": "grammar", "family": "語序"}
```

| `drill` | `where` 可以用的條件 |
| --- | --- |
| `de.noun` | `theme`、`gender` |
| `de.verb` | `kind`、`sets` |
| `de.case` | `caseType`、`artType`、`gender` |
| `de.order`、`de.time`、`de.number` | 沒有 |

- 條件的值可以是一個字串，或一個陣列（符合其中一個就算）。
- 檢視連結可以用 `family`（文法卡的家族）或 `ids`（指定幾張卡）。

### 週計畫（`plan.json`）

```json
{
  "segments": [
    {"id": "w1", "title": "動詞衝刺", "themes": ["furniture"], "tasks": [
      {"id": "w1.v1", "kind": "verbs", "label": "…", "link": {"drill": "de.verb", "where": {"sets": "core"}}},
      {"id": "w1.check", "kind": "check", "label": "驗收：…"}
    ]}
  ]
}
```

- 進度制，不寫日期。
- `kind: "check"` 是驗收。**驗收勾完才進下一段。**
- 任務的 `id` 要以所屬的段開頭（`w1.`）。勾選紀錄靠它，定了就不要改。
- `daily` 是每日加練，`link` 只能是 drill 連結。

## 從舊資料轉換

`npm run migrate:de` 把 `import/de` 轉成 `content/de`。這只是起點：轉完之後 `content/` 才是正本，之後直接改 JSON。`content/de` 已經有檔案時要加 `--force` 才會覆寫，而且會蓋掉你手改的內容。

轉換做的事：

| 舊的 | 新的 |
| --- | --- |
| 名詞 `tips`、動詞 `notes` | `note` |
| 名詞 `themeLabel` | 搬到 `pack.json` 的 `themes` |
| 語序 `points` | `grammarIds` |
| 句子 `de`、`fix`、`points` | `text`、`why`、`tags` |
| 文法卡例句的 `de` | `text` |
| 去練碼（`cases:dat`） | 結構化的 `link` |
| 搜尋字的去練碼（`grammar:括弧`） | 轉換當下搜到的那幾張卡的 `ids` |
| 錯誤模式 `count`、`lastSeen` | 不帶，由 `examples` 算 |
| 時間、數字的 `say` | 和 `answer` 一樣就不帶 |
| 週計畫的日期、目前第幾週、每週摘要字串 | 不帶 |
| `_version`、`_updatedAt` | 不帶 |
| 頁面裡寫死的標籤顯示名、格填空預設選項、五個核心動詞 | `pack.json`，以及動詞的 `sets` |

含個資的項目在轉換時改寫，規則記在 `scripts/seeds/de-overrides.json`：

```json
{ "s005": { "text": "…", "zh": "…" } }
```

鍵是 id，值是要換掉的欄位（用新的欄位名）。值寫 `null` 是拿掉那個欄位。
