# CONTENT.md — 怎麼加內容

內容全部在 `content/<語言>/*.json`，現在有德文（`de`）和法文（`fr`）。加內容只改 JSON，不改程式。改完跑：

```bash
npm run validate:content
```

它會告訴你哪個檔、哪一筆、哪個欄位有問題。同一套檢查也掛在 `npm test` 和 `npm run build`，所以有問題的內容部署不出去。

## 這個 repo 是公開的

`content/` 會連同 git 歷史一起公開。寫進去之前先看一眼：名字、公司、電話這類個資不要放。

本機的 `import/private-strings.txt` 列了不能出現的字串（一行一個），`validate:content` 會擋。想多擋什麼就加一行。

### 課本與講義的原句不放

課本的句子和老師自編講義的句子，不放進 `content/`（2026-12-30 的決定，見 ARCHITECTURE.md 第 14 節第 15 點）。它們放在另一個不公開的 repo，登入之後站才讀得到，見下面的「不公開的教材」。

- 不加 `source: "textbook"` 的句子。`validate:content` 會擋。
- 文法卡的例句、語序題、格填空、備註、文章的行，都自己造句。不要照抄課本或講義，也不要只改一兩個字；要教同一個文法點，就換一個情境重寫。這一條程式檢查不出來，要靠寫的人注意。
- 哪本書都有的日常短句（`Ich habe keine Zeit.`、`Wie alt bist du?`）不在此限。
- 留給不公開內容的編號不能用在這裡，`validate:content` 會擋：`ps`、`ptx`、`pwd` 開頭的 id；拿掉的那一批 `tb001`–`tb110`、`tx001`–`tx015`；10000 以上的 `order`。

## 檔案格式

- 一個型態一個檔，最外層是陣列，**一筆一行**。例外是 `texts.json`：文章一筆很長，所以每篇展開，裡面的 `lines` 一行一句。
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
| `sentences.json` | `s`（我寫的）。`tb` 是課本與講義的句子，不放在這裡 | `text`、`zh`、`source`、`tags`、`lesson`、`written`、`original`、`why`、`errorIds`、`cue` |
| `grammar.json` | `g` | `title`、`rule`、`body`、`examples`、`family`、`lesson`、`level`、`link`、`errorIds` |
| `errors.json` | `e` | `label`、`family`、`rule`、`tip`、`examples`、`grammarIds`、`match` |
| `texts.json` | `tx` | `title`、`kind`（`dialogue` `prose`）、`level`（`1` `2`）、`lines`、`keywords`、`say`、`listOnly` |
| `words.json` | `wd` | 基礎字表：`text`、`zh`、`pos`、`forms`，見下面 |
| `plan.json` | — | 週計畫，見下面 |
| `pack.json` | — | 主題、標籤顯示名、格填空的預設選項、核心集（`core`）、可理解度的級距（`coverage`） |

`pack.json` 另外可以寫 `review`（一輪幾題、幾題新的；德文沒寫，就是 10 和 3）。文章、行、字表另外有幾個可以不寫的欄位（`intro`、`out`、`spoken`、行的 `say`、`lemma`、`alike`），德文現在沒有用，寫法見下面的「法文」。

欄位的確切定義和註解在 `src/packs/de/schema.ts`（德文專屬）和 `src/content/schema/shared.ts`（句子、文法卡、錯誤模式、文章、基礎字表、週計畫）。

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
  - `source: "textbook"`（課本、講義）的句子不放進來，見上面的「課本與講義的原句不放」。
  - `tags` 優先用 `pack.json` 裡 `tags` 的鍵；沒有的直接寫中文或原字，會原樣顯示。
  - 新句子進來時，順手把用到的名詞、動詞的 `sentenceIds` 補上。
- **錯誤模式**
  - 多錯一次就在 `examples` 加一筆 `{wrong, right, date}`。次數就是這個陣列的長度，不另外存。這是「對話批改」那一欄的數字。
  - `match` 是比對規則，形狀和去練連結一樣（見下面的連結）：這個範圍裡的練習錯題會歸到這個模式，算進「練習」那一欄；同一條規則也是這個模式的「去練」。
  - 只有「練習裡答錯，多半就是這個模式」的才寫 `match`。打錯字、大小寫、用字這類對不到練習的模式不要寫，它在「練習」那一欄會顯示「—」。
  - 語序的規則是用 `ids` 一題一題指定的。加了新的語序題，看一下要不要加進某個模式的 `match`。
- **文章（`texts.json`）**
  - 一行是 `{text, zh}`，可以加 `speaker`（誰講的，寫短短的代號：`A`、`B`）、`from`（來源句的 id）、`note`（點開這一行時顯示的備註）。
  - `kind: "dialogue"` 至少要有兩個說話者，才有「你來說」。對話裡沒寫 `speaker` 的行是旁白或獨白，「你來說」時會自動播。
  - `kind: "prose"` 是短文或句組，每一行都不寫 `speaker`。
  - `level` 分兩級：1 是課本 L1–L12 的程度，2 是新一期講義的程度。
  - `keywords` 是重述時給的關鍵字，寫德文，五到八個。沒寫的話重述時只有標題可以看。
  - `say` 是今天的路第三步「說一句」用哪一行：`{"line": 3, "hint": "換成你自己的工作"}`。`line` 從 1 算；`hint` 是一句中文提示，可不寫。挑一句換幾個字就能講自己的事的。沒寫 `say` 就用第一行。
  - `order` 也是今天的路開新文章的順序：小的先開。不想排進每天的路、只放在文章清單的，加上 `"listOnly": true`。
  - 文章裡的字不用另外標：點字註解是拿基礎字表和名詞、動詞題庫自動對的。對不到的字就是這一篇的新字，把它的意思寫在那一行的 `note`（`"note": "das Wetter＝天氣。"`），點那個字的時候會顯示。
  - 一篇最多 120 個字、最多 5 個新字，`validate:content` 會擋，並列出是哪幾個新字。寫新文章的規格見下面的「原創短文」。
- **文法卡和錯誤模式互相指**
  - 文法卡的 `errorIds` 和錯誤模式的 `grammarIds` 兩邊要一致，只寫一邊會被擋。

### 基礎字表（`words.json`）

```json
{"id": "wd062", "type": "word", "text": "und", "zh": "和、而且", "pos": "conj", "order": 62, "addedOn": "2026-12-31", "rev": 1}
{"id": "wd007", "type": "word", "text": "mein", "zh": "我的", "pos": "art", "forms": ["meine", "meinen", "meinem", "meiner", "meines"], "order": 7, "addedOn": "2026-12-31", "rev": 1}
```

不出題。它有兩個用途：文章裡點一個字時顯示註解，以及估每一篇的可理解度（哪些字算已經會）。

- **收什麼：** 題庫沒有的詞類。冠詞、代名詞、介詞和縮寫（im、zum）、連接詞、疑問詞、否定與回答與招呼、副詞、形容詞、數字的說法。另外三小類：題庫動詞的過去式（`war`、`hatte`）、固定用法裡的名詞（`nach Hause` 的 `Hause`）、文章裡的人名地名。
- **不收什麼：** 一般的名詞和動詞。它們要嘛加進題庫（`nouns.json`、`verbs.json`），要嘛就留著當那一篇的新字。題庫已經有的字放進來會被擋；和題庫的動詞同形、但不是動詞的字可以收（所有格的 `sein`，`pos` 是 `art`）。
- `text` 只能是一個字，照字典的寫法：一般小寫，名詞和 `Sie`、`Ihr` 大寫。大小寫不同是不同的字（`sie` 她、`Sie` 您）。字母或數字，中間可以有連字號或撇號；有空白或句點的（`zu Hause`、`z.B.`）會被擋，因為文章裡切不出這樣的一個字。
- `pos`（詞類）：

  | 值 | 意思 | 值 | 意思 |
  | --- | --- | --- | --- |
  | `art` | 冠詞、所有格、dieser 這類（後面通常接名詞） | `adj` | 形容詞 |
  | `pron` | 代名詞 | `num` | 數字的說法 |
  | `prep` | 介詞與縮寫 | `part` | 否定、回答、招呼、語氣詞 |
  | `conj` | 連接詞 | `verb` | 題庫動詞的過去式 |
  | `q` | 疑問詞 | `noun` | 固定用法裡的名詞 |
  | `adv` | 副詞 | `name` | 人名、地名（不算進可理解度） |

- `forms` 是文章裡會出現的其他字形，每個都是一個字，不用再寫一次 `text`。
  - 形容詞不用寫：字尾會自動展開（schön → schöne、schöner、schönes、schönen、schönem；本身以 e 結尾的 müde → müder、müdes、müden、müdem）。
  - 不照這個規則的才自己寫（teuer → `["teure", "teurer", "teures", "teuren", "teurem"]`）。有寫 `forms` 就只用寫的那些。
- `zh` 寫短短的意思；固定用法可以順便寫（`"nach"`：`往（城市、國家）；在…之後；nach Hause＝回家`）。
- 這裡的字一開始都算「已經會」。在文章裡點過它的註解之後算不會，直到之後又讀到它而沒有點。所以不確定學過沒有的常用字可以放進來；真的沒學過的內容詞不要放，讓它留著當新字。
- 寫新文章時，`validate:content` 說某個字是新字、而它其實是常用的功能詞或副詞，就把它加進這個檔。
- `example`（例句）之後才會用到，現在不用寫。
- 新的字接在最後面、用下一個號碼，不要插在中間：`id` 定了就不改，點字紀錄靠它對回來。
- 還沒收的：二十以上不是整十的數字（einundzwanzig…），用到再加。

### 原創短文

`texts.json` 裡 `tx018` 之後的文章是自己寫的，直接加在 JSON 裡。規格：

- 每篇 80 到 120 個字（每出現一次算一次，數字不算）。超過 120 會被擋；下限程式不擋，自己注意。
- 新字最多 5 個。新字＝基礎字表和題庫都對不到的字；人名、地名（基礎字表裡 `pos` 是 `name` 的）和阿拉伯數字不算。
- 每個新字的意思寫在它那一行的 `note`。同一個新字出現在好幾行，每一行都要有 `note`（點字只看得到那一行的備註）；漏了會被擋。
- 同一個主題寫兩篇（一篇對話、一篇短文），用同一批字，新字才會重複遇到。
- 用題庫裡的單字和文法卡教過的句型。
- 每篇都寫 `keywords`（五到八個）和 `say`。
- 自己寫，不照抄也不改寫課本和講義（見上面的「課本與講義的原句不放」）。人物用編的名字，不用真人的個資；新的名字要加進基礎字表（`pos: "name"`）。
- 校對過才填 `checkedOn`。校對要找沒看過草稿的人或另一個 agent 逐行看：德文對不對、自然不自然，中文有沒有對上，備註有沒有寫錯。

想知道某一篇有哪些字對不到，最快的方法是先寫進去、跑 `npm run validate:content`：超過 5 個新字時它會列出來。

### 可理解度的級距（`pack.json` 的 `coverage`）

```json
"coverage": {"easy": 95, "some": 85}
```

- 文章清單每一篇的標示：已經會的字佔 95% 以上是「好讀」，85% 以上是「有一點新」，再低是「偏難」。`easy` 要比 `some` 大。
- 只是參考，不擋任何一篇，也不影響今天的路挑哪一篇。
- 沒寫就用 95 和 85。

### 核心集（`pack.json` 的 `core`）

```json
"core": {"limit": 60, "ids": ["s002", "c038", "v001"]}
```

- 今天的複習先顧核心集：核心裡到期的先出，再來是核心裡還沒練過的（一輪最多 3 題新的），之後才輪到其他題。
- `ids` 的順序就是新題進來的順序。不同類型穿插著排，每一輪新進來的題才不會都是同一種。
- 每個 id 都要是出得了題的項目（名詞、動詞、格填空、語序、時間、數字、句子）；文法卡、錯誤模式、文章不行。不能重複。
- `limit` 是上限。一次 10 題顧得到的題數有限（LEARNING.md 的「間隔」），所以核心集要小：德文上限 60，先放 45 題。要加新的，先想哪一題可以拿掉。
- 其他題不用刪：它們照樣可以從語言首頁挑來練。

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
| `de.sentence` | `source`、`lesson`。公開的內容裡只有 `own` 的句子，所以這裡的連結能用的只有 `{"source": "own"}` |
| `de.order`、`de.time`、`de.number` | 沒有 |

- 條件的值可以是一個字串，或一個陣列（符合其中一個就算）。
- 每個練習都可以用 `ids` 指定幾題：`{"drill": "de.order", "ids": ["o022", "o023"]}`。
- 檢視連結可以用 `family`（文法卡的家族）或 `ids`（指定幾張卡）。
- 錯誤模式的 `match` 只能是練習連結。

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
- `daily` 是每日加練，`link` 只能是 drill 連結。`match` 是用來標「今天做過」的字：今天有一輪的範圍名稱裡含有它就算（例如「介詞+冠詞」）。
- 驗收文字裡寫的條件（例如「2 秒內答」）會原樣顯示，由自己判斷後打勾；站不計時。
- `notes` 是顯示在週計畫最下面的說明。

## 法文（`content/fr/`）

法文的目標是看懂、聽懂，所以內容只有三種：要聽懂的小句子、一個單元一段的對話、點字註解用的字表。沒有要打字的題目，也沒有從舊資料轉換這回事。設計在 ARCHITECTURE.md 第 20 節。

| 檔 | id 前綴 | 自己的欄位 |
| --- | --- | --- |
| `phrases.json` | `ph` | 小句子：`text`、`zh`、`say`、`spoken`、`from` |
| `texts.json` | `tx` | 文章：和德文一樣的欄位，加上 `intro`（大意）、`out`（站外的那一步）；行可以寫 `spoken`、`say` |
| `words.json` | `wd` | 字表：`text`、`zh`、`pos`、`forms`、`lemma`、`alike` |
| `pack.json` | — | 核心集（`core`）、複習的題數（`review`）、站外的那一步（`out`） |

### 全部自己寫

- 不放任何影片字幕、歌詞、節目單、課本或講義的原文，也不改寫。站外的東西只放連結。
- 人物用編的名字，不用真人的個資；新的名字要加進字表（`pos: "name"`）。

### 一個單元怎麼寫

一個單元是 `texts.json` 的一筆，加上三四個小句子。

```json
{
  "id": "tx012", "type": "text", "title": "電話和訊息", "kind": "dialogue", "level": 1,
  "intro": [
    {"text": "Léa appelle Hugo.", "zh": "Léa 打電話給 Hugo。"}
  ],
  "lines": [
    {"text": "Allô ? T'es où ?", "zh": "喂？你在哪？", "speaker": "A", "spoken": "T'es 是 Tu es。", "note": "A＝Léa，B＝Hugo。"}
  ],
  "keywords": ["Allô", "T'es où ?"],
  "out": {"title": "要看的是什麼", "url": "https://www.youtube.com/watch?v=…", "how": "一句怎麼看"},
  "order": 12, "addedOn": "2027-02-01", "rev": 1
}
```

- **大意（`intro`）**：三到五句，照順序講接下來那一段在發生什麼。用現在式、短句、最常用的字；對話開始之前就發生的事用過去式（passé composé）。聽之前先讀的就是它。
- **對話（`lines`）**：60 到 80 個字（上限 90），A1 到 A2。說話者寫 `A`、`B`，誰是誰寫在第一行的 `note`。
- **照口語寫**：否定常常沒有 ne（`Je sais pas.`）、用 on 不用 nous、`t'as`、`y a`、疑問詞放句尾。影視裡聽到的就是這種。寫出來的要是合成語音念得出來的樣子（下面「語音會念錯的字」）。
- **大意照對話的順序寫**，內容要和對話對得上（誰、有什麼、先後）。它是聽之前先讀的，寫錯了反而聽不懂。大意用完整的寫法，不用口語的省略。
- **對話前後要合理**：不要已經說了不遠又問遠不遠、先把東西遞出去才問能不能刷卡。同一對人物在不同單元的關係要一致（住在一起的和路上巧遇的不要是同一對）。
- **註解要寫三樣東西**，各有各的欄位：
  - 中文意思：每一行的 `zh`。對女生用「妳」、對男生用「你」、不認識的人用「您」。
  - 口語實際的樣子：那一行的 `spoken`。寫完整的寫法（`完整的寫法是 Je ne sais pas。`）和講快時聽起來的樣子。**每一個省略都在它出現的那一行說明**，前面的單元說過了也要再寫：省掉的 ne、`y a`（il y a）、`t'es`／`t'as`（tu es／tu as）。同一行有兩個省略就兩個都寫。
  - 疑問詞放在動詞後面（`Tu fais quoi ?`）是口語的問法，不是省略；第一次出現時說明完整的問句就好。`Qu'est-ce que…`、`Où est-ce que…` 平常講話也一直在用，不要寫成「書面的寫法」。
  - 和英文長得像的字：寫在字表那個字的 `alike`，不寫在行裡。
  - 其他的說明（固定說法、文化上的用法）寫在那一行的 `note`。
- **`keywords`**：五到八個，這一段的重點說法。
- **標點**：`?`、`!`、`;`、`:` 前面是一個不換行的空白（U+00A0），不是一般的空白；撇號用直的 `'`。`validate:content` 會擋寫錯的。
- **`order`** 就是今天的路開新單元的順序；文章清單和語言首頁列影片也照它排。
  - 檔案裡照 id 排（新的接在最後面），`order` 可以和檔案的順序不一樣：後來才寫、但要先用到的單元，給它小一點的號碼，排在它後面的往後挪。每個號碼剛好用一次（1 到篇數）。
  - 挪了 `order` 的舊單元 `rev` 加 1。已經在路上開始過的篇不受影響：紀錄是照 id 記的。
  - 動了順序之後，`pack.json` 的 `core.ids` 要跟著重排（見下面「小句子」），`scripts/lib/content-fr.test.ts` 裡寫明順序的那一條也要跟著改。
  - 法文一週只排到一兩天，一個單元要走一到兩週（同一篇要隔天以後「只聽」過，才開下一篇）。有期限的內容要算一下輪不輪得到。
- 校對過才填 `checkedOn`：找沒看過草稿的人或另一個 agent 逐行看法文、中文、`spoken`、`note`、`say`、字表。改過之後再看一輪。

### 語音會念錯的字（`say`）

站用手機的合成語音念每一行。它照字面念，有兩種念法的字會挑錯。2027-01-01 用開發的 Mac 上三個法文聲音查到的：Thomas 和 Amélie 是人聲（使用者會聽到的是這一種），Jacques 是那一組機械聲裡的一個（多查它沒有壞處，但念錯的只有它的話不用處理）。

- **句尾的 plus 靠不住。** 它有兩種念法：否定（不再、沒有了）不念 s，「更多」念 s，意思剛好相反。放在句尾時每個聲音猜的不一樣：
  - `Y en a plus.`（沒有了）三個聲音都念出 s，聽起來是「還有更多」。
  - 寫成完整的 `Il n'y en a plus.`，兩個聲音還是念出 s。
  - `J'en veux plus.`、`Je travaille plus.` 各有聲音念成另一個意思。
  - 念對的：`Moi non plus.`；句中的 `il n'y a plus de…`、`plus rapide`（不念 s）；`en plus`（念 s，句中、句尾都對）。
  - 所以**句尾有 plus 的行一律寫 `say`**（`en plus` 除外）：否定的把 plus 寫成 `plu`，「更多」的寫成 `plusse`。
- `était pas content` 的 content，有一個聲音念成動詞。`pas très content` 就都念對。
- **`est-ce qu'` 後面接母音**（`Est-ce qu'il y a…`）：兩個聲音念錯（一個把句首的 Est 念成「este」，一個多念一個音節）。沒縮寫的 `Est-ce que…` 都念對。有 `est-ce qu'` 的行寫 `say`，把 est-ce 寫成 `Esse`。
- **拼出來的 `dix-neuf`**：兩個聲音念成「disse-neuf」。`say` 裡把它寫成數字 `19` 就念對（`say` 可以把拼出來的數字寫成阿拉伯數字）。其他拼出來的數字（dix-huit、dix-sept…）還沒查過，用到的時候先查。
- **單獨念一個字**和放在句子裡不一樣：`bus` 單獨念時兩個聲音少掉 s。標了 `alike` 的字，註解旁邊有一顆單獨念它的按鈕，所以每加一個 `alike`，要查文章裡出現的那個字形單獨念對不對；不對的就不標 `alike`，改在 `note` 說明。

- **人名和外來的字**：`am`、`an`、`om` 後面接子音，語音會照法文的規則念成鼻音。編舞家的姓 Ouramdane，兩個聲音都念成和「Ourandane」一模一樣；這個姓的 m 是要念出來的。`say` 把它寫成 `Ourammdane`。名字沒有「對的拼法」可以比，但可以量它靠近哪一邊：拿一個確定不是鼻音的寫法（`Ourame dane`）和一個確定是鼻音的（`Ouran dane`）當尺，幾種改拼各量一次，挑最靠近對的那一邊的。念得像不像本人的念法，還是要在手機上聽。
- **拿來對照的拼法，自己要是語音念得準的字。** 2027-01-02 第一輪有十幾處看起來念錯，查下去都是對照的拼法選得不好：`è` 單獨一個字會被念成字母的名字（要代表 est 用 `ait`）；`jan`、`dan`、`von` 會被當成名字或外來字，不是鼻音（用 `gent`、`dans`、`vons`）。一整排同一種字都「錯」，先懷疑對照的拼法。

句尾的 plus、`est-ce qu'`、`dix-neuf` 這三種，漏寫 `say` 的 `scripts/lib/content-fr.test.ts` 會擋。

遇到念錯的：能換一個說法就換；換不掉的，在那一行寫 `say`，把念錯的那個字換個拼法，其他照抄：

```json
{"text": "Ah non, désolé, y en a plus.", "zh": "啊，沒有，抱歉，賣完了。", "speaker": "A", "say": "Ah non, désolé, y en a plu."}
```

- 畫面上顯示的、點字查的還是 `text`；只有交給語音的是 `say`。對話的行、大意的行、小句子都可以寫。
- `say` 只換念不對的那一兩個字。`validate:content` 會擋差很多的（多半是後來改了 `text`、忘了改 `say`，聽到的就和看到的不是同一句）。只差一個字、拼法又很像的它分不出來，所以校對的人要把 `say` 一起讀。
- 改了 `text` 就看一下那一行有沒有 `say`。
- **怎麼查語音念成什麼**：我們聽不到聲音。在 Mac 上用 `say -v Thomas -o a.wav --data-format=LEI16@11025 --file-format=WAVE "句子"` 把原句和幾個「照念法拼的版本」各合成一次（`plus` 對 `plu`、`plusse`），比聲音檔：取樣完全一樣就是同一個念法。每一行有兩種念法的字都要查：plus、tous、est、content、fils、os、six、dix、-ent 結尾的字、縮寫、人名、數字。新的名字、外來字也查。
- 只在 Mac 的這三個聲音上查過。手機上同名的聲音、下載的高品質聲音可能不一樣，所以新的一批上線後要在手機上聽有 `say` 的那幾行。

### 站外的那一步（`out`）

法文每天的第三步是「去看一段」。每個單元配一支。

- `title` 寫要看的是什麼（誰的、片名、多長），`how` 寫一句怎麼看，`url` 是連結。
- **只連上傳者自己的官方來源**（製作的人自己的頻道或網站），不連別人轉貼的。連結要是 https，主機要列在 `pack.json` 的 `out.hosts`；要連新的網站，先把主機加進去。
- 放之前查過才放：影片在不在、標題、是誰上傳的。YouTube 的可以用它公開的查詢網址（`https://www.youtube.com/oembed?url=…&format=json`）看標題和頻道。查不到、打不開的不放，`url` 先不寫：畫面會只顯示說明。
- 整個單元都不寫 `out` 的話，用 `pack.json` 的 `out`（一句通用的說明）。
- 同一支影片會跟著那個單元去看三次，站自己會換提示（先靠字幕看懂、再只看法文字幕、最後不看字幕），所以 `how` 不用寫這些。
- 影片沒有字幕（預告、歌），或這一步要照自己寫的看法時，那三句提示就不適用：在 `out` 寫 `"hint": false`，站的那一行不顯示，只顯示 `how`。這時候 `how` 一定要寫清楚怎麼看，沒寫 `validate:content` 會擋。
- 配之前看一下影片有哪幾條字幕：上傳的人放的，還是自動產生的。`how` 可以提一句有哪幾種語言的字幕。

### 小句子（`phrases.json`）

```json
{"id": "ph045", "type": "phrase", "text": "Ça dépend.", "zh": "看情況。", "from": "tx012", "order": 45, "addedOn": "2027-02-01", "rev": 1}
```

- 口語裡最常聽到的說法，一個單元三四個，從那一段對話裡挑。今天的複習會先念出來，按了才看得到字。
- `text` 是念出來、也是看答案時顯示的那一句，最多 8 個字。只是一個說法、單獨聽不出意思的（il y a、est-ce que、du coup），寫成一句很短的話，用 `note` 指出要認的是哪一段。
- `spoken`：口語實際的樣子（完整的寫法、講快時怎麼黏）。`note`：其他的說明。兩個都在看答案時顯示。
- `say`：合成語音照 `text` 念不好時，另外寫要念的字（上面「語音會念錯的字」）。小句子的聲音就是題目，念錯了整題就錯了。
- `spoken` 加 `note` 合起來不要超過 80 個字：看答案的那一塊是固定高度的，再長就要在裡面捲。
- 同一句只收一次。
- `from`：出自哪一篇。那一句要原樣出現在那一篇的對話裡。
- **每一個都要把 id 加進 `pack.json` 的 `core.ids`**：新題是照這張名單的順序進來的，一次最多 2 個。沒列的 `validate:content` 會擋。名單跟著單元開的順序排（文章的 `order`），同一個單元的照檔案的順序；這樣一個單元的小句子會在那個單元輪到的前後進來。順序不對測試會擋。

### 字表（`words.json`）

```json
{"id": "wd289", "type": "word", "text": "appeler", "zh": "打電話給；叫", "pos": "verb", "forms": ["appelle", "appelles", "appelons", "appelez", "appellent", "appelé"], "order": 289, "addedOn": "2027-02-01", "rev": 1}
{"id": "wd290", "type": "word", "text": "message", "zh": "訊息", "pos": "noun", "lemma": "le message", "alike": "message", "order": 290, "addedOn": "2027-02-01", "rev": 1}
```

法文的字表和德文的不一樣：**名詞和動詞都收**，因為法文沒有名詞、動詞的題庫。它是「點得到註解的字」的清單，所以對話和大意裡的每一個字都應該在裡面。

- `text` 是詞條，一個字：動詞寫原形，名詞寫單數，形容詞寫陽性單數。
- `forms` 是文章裡會出現的其他字形：動詞的變位、陰性、複數。不會自動展開，要自己寫。
- `lemma` 是註解上顯示的原形，名詞帶冠詞（`le café`、`une idée`），反身動詞寫 `s'inquiéter`。沒寫就顯示 `text`。
- `alike`：和哪個英文字長得像。註解會提醒念法不一樣，旁邊可以單獨聽。意思不一樣的假朋友另外在 `note` 寫（`"note": "意思不一樣：attendre 是「等」。"`）。
- **縮寫不用另外寫。** je、me、te、tu、se、si、le、la、ne、de、que、ce 這些字，站自己會加上 `j'`、`l'`、`qu'` 這種字形。`j'ai` 會拆成 `j'` 和 `ai` 兩段查。
- 整個字就是一個說法的，收成一筆：`c'est`、`est-ce`、`d'accord`、`aujourd'hui`、`dix-neuf`、`excusez-moi`。收了就不拆。
- 拆開會多列一筆不相干的，也收整個字：`t'` 可以是 tu 也可以是 te，`s'` 可以是 se 也可以是 si，所以 `t'es`、`t'as`、`t'inquiète`、`s'il` 各有一筆。新的縮寫寫進文章之後，點一下看註解列的對不對。
- 同一個字形對到兩筆時兩筆都會列出來（`téléphone` 是動詞的變位，也是名詞）。之後加動詞要留意變位剛好是別的常用字的：été（夏天）、entre（之間）、marché（市場）、passé（過去）、bois（樹林）、part（部分）、suis（跟隨）。
- 假朋友的 `note` 要說出英文那個字是什麼意思，不要只寫法文的意思：`grave` 寫「不是英文名詞 grave（墳墓）」，不是只寫「grave 是嚴重」。
- 還拆不好的寫法，內容先不要用：`va-t'en`（撇號前面有連字號）、倒裝問句 `a-t-il`（中間的 t 會讓整個字算新字）。口語本來就少用倒裝。
- 字表對不到的字（拆開也對不到）是那一篇的新字：一篇最多 5 個，而且它出現的每一行都要有 `note` 寫意思。想知道有哪些對不到，寫進去跑 `npm run validate:content`，超過 5 個時它會列出來。通常的做法是把它加進字表。
- 新的字接在最後面、用下一個號碼。

### `pack.json`

```json
"core": {"limit": 60, "ids": ["ph001", "ph002"]},
"review": {"size": 12, "newPerRound": 2},
"out": {"title": "沒有配影片的單元顯示的那一句", "how": "…", "hosts": ["www.youtube.com"]}
```

- `review`：一輪最多幾題、一輪最多幾題新的。聽懂題比較快，所以是 12 和 2。新的至少 1：法文的小句子只從今天的複習進來。
- `out.hosts`：站外連結可以連到的主機。

## 網路上的資源（每個語言的 `pack.json` 都可以寫 `resources`）

```json
"resources": {
  "hosts": ["www.youtube.com"],
  "items": [
    {"title": "Easy French（YouTube 頻道）", "url": "https://www.youtube.com/@EasyFrench", "note": "在巴黎街上訪問路人的真實對話。"}
  ]
}
```

- 列在語言首頁的最下面「網路上的資源」。每個單元配的影片（文章的 `out`）站會自己列在同一區，不用在這裡再寫一次。
- **只連官方的來源**：製作的人自己的網站或頻道，不連別人轉貼的。連結要是 https；主機要列在 `hosts`，清單外的 `validate:content` 會擋。`hosts` 只列用得到的。
- `validate:content` 另外會擋的：帶帳號或埠號的網址、同一頁列了兩次（主機的大小寫、最後多一個斜線、`#` 後面的不一樣也算同一頁）、只有空白的 `title` 或 `note`。
- 這些檢查每個語言都會跑，不用在新語言的驗證器裡另外叫（`scripts/lib/content-fs.ts`）。
- **放之前實際打開**：在不在、頁面自己寫的標題和說明是什麼、是誰的。這台電腦打不開的不放（2027-01-01 時歌德學院和 TV5MONDE 的網站從這裡打不開，所以沒有放）。
- `note` 寫一句：是什麼、程度。只寫來源自己說的，或從標題看得出來的；沒看過內容的不要替它保證。比較難的要說。
- 德文的 `pack.json` 是轉換腳本寫的：`resources` 是手寫加進去的，重跑 `migrate:de` 會原樣帶過來。

## 不公開的教材（課本、講義、每週課堂的對話）

放在另一個**不公開的** repo：名字是這個 repo 的名字加 `-private`，德文是裡面的 `de/pack.json`。登入過的裝置會自己抓，不經過這個 repo，也不用部署。設計在 ARCHITECTURE.md 第 18 節。

### 每週加新的對話

妳把老師這週的檔案交給 Claude，說哪一段是這週要練的（課堂上實際練過的那一段最好）。剩下由 Claude 做：

1. 把那個不公開的 repo 拿到這個資料夾**外面**（已經有就先更新）。不要放進這個 repo 裡；放進來的話測試和建置都會擋。

   ```bash
   gh repo clone <帳號>/LanguageLearning-private ../LanguageLearning-private
   ```

2. 改 `de/pack.json`：
   - 每一段對話是 `items.text` 的一筆，形狀和 `texts.json` 一樣。寫法見下面的「一段對話怎麼寫」。
   - 把這週要練的那一篇加在 `week` 的**最前面**，舊的留著：`"week": ["ptx003", "ptx002"]`。開過的會自己跳過；哪一週沒練，那一篇之後還是會輪到。
   - 同一週的其他對話也放進 `items.text`，不用列在 `week`：它們自己會在文章清單裡，今天的路不會開。
   - 同一週的 `addedOn` 都寫同一天：文章清單照這個日期分組，最新的一組在最上面。
   - 要進複習的句子（一週最多兩三句）放 `items.sentence`，`source` 寫 `"textbook"`；想讓它先出就把 id 加進 `core`。
   - 題庫和基礎字表都沒有的常用字、人名放 `items.word`；這一篇的新字寫在那一行的 `note`。
   - 換掉 `updated`。
3. 檢查。過了才放上去。它也會和上一次 commit 的那一版比，提醒有沒有東西不見了：

   ```bash
   npm run private:check -- ../LanguageLearning-private/de/pack.json
   ```

4. 請另一個沒看過草稿的 agent 拿老師的原檔逐行校對：德文、說話者、中文、備註裡的每一個冠詞和格。改完再寫 `checkedOn`。
5. 問過使用者，再 commit、push 那個不公開的 repo。
6. 站在下次打開或回到前景時自己抓到。想馬上看到，就到設定頁按「現在更新」。

### 一段對話怎麼寫

2026-12-31 看過老師的講義後定的，經過在 ARCHITECTURE.md 第 14 節第 29 點。

- **長度：** 一段對話一篇。超過 120 個字就照場景或話題拆成（上）（中）（下），一次練一篇。
- **行：** 一行一兩句。一個人一次講很多句的，拆成連著的好幾行，說話者不變。
- **說話者寫 `A`、`B`、`C`：** 畫面只放得下一個字母，寫名字會疊到句子上（`private:check` 會提醒）。誰是誰寫在第一行 `note` 的最前面，例如「A＝店員，B＝客人。」
- **老師的講解寫進那一行的 `note`：** 只挑和那一行有關的，一兩句。完整的講解留在老師的原檔，不另外做文法卡。
- **新字：** 每一個都在那一行的 `note` 講到。名詞帶冠詞，動詞給原形，可分動詞寫出分開的樣子。人名、地名和很常用的小字（`dass`、`wenn`、`genau` 這類）放 `items.word`。放進去就當成已經會了，所以 B1 以上的字不放，寫在備註就好。
- **講義打錯的字照對的寫。** 改了什麼、出自哪一份講義的第幾段，寫在那一篇自己的 `note`（站上不顯示），也告訴使用者。
- **標題** 寫「類別 · 內容」，清單上才分得出來。

### 那一包的格式

```json
{
  "format": "langapp.private",
  "version": 1,
  "lang": "de",
  "updated": "2027-01-05",
  "week": ["ptx003", "ptx002"],
  "core": [],
  "items": { "sentence": [], "text": [], "word": [] }
}
```

和公開的內容不一樣的地方：

| | 不公開的那一包 |
| --- | --- |
| id | 句子 `ps001`…、文章 `ptx001`…、字 `pwd001`…。`tb001`–`tb110`、`tx001`–`tx015` 是 2026-12-30 從公開內容拿掉的那一批，維持原本的 id |
| `order` | 10000 以上，同一種型態裡不重複 |
| 文章 | 一律寫 `"listOnly": true`：排進每天的路靠 `week`，不靠 `order` |
| 新字 | 不限 5 個；有新字卻沒有 `note` 的行只提醒。一篇還是最多 120 個字，太長就拆成兩篇 |
| `core` | 加上公開的核心集不能超過上限（德文 60，公開的用了 45） |
| 個資 | 不擋，但檢查會提醒 |

- `note`、`reply`、`checkedOn` 這些共通欄位都一樣。
- 不要把 `"version"` 改大：裝置上的程式認不得就不會套用。格式要改的話，先改程式、部署，再改那一包。
- 可以自己在 GitHub 的網頁上改這個檔。裝置抓下來會再驗一次，格式壞了就不套用，留著上一份。

### 登入用的鑰匙

- 每台裝置在設定頁貼一次。鑰匙在 GitHub 開：只選那一個不公開的 repo，權限只給「Contents：唯讀」。設定頁有開鑰匙的連結。
- 鑰匙不進任何檔案，也不要貼在對話裡。手機掉了，就到 GitHub 把那一把刪掉。

## 從舊資料轉換

下面三支腳本都只是起點：產生之後 `content/` 才是正本，之後直接改 JSON。（另外有一支一次性的 `npm run private:init:de`，把 2026-12-30 拿掉的那一批從本機的備份轉成不公開的那一包。）

| 指令 | 做什麼 |
| --- | --- |
| `npm run migrate:de` | `import/de` 的題庫 → `content/de`（不含 `texts.json` 和 `words.json`；課本與講義來源的句子不帶） |
| `npm run texts:de` | 照 `scripts/seeds/de-texts.ts` 的組稿表（只有從句子組的那兩篇），從 `content/de/sentences.json` 組出那兩篇。加 `--list` 只印出每篇的標題與句子 |
| `npm run migrate:de:progress` | `import/de/progress.json` → `out/de-progress.import.json`，在站裡用「設定 → 匯入… → 合併」接回來。`out/` 不進 git |

`migrate:de` 和 `texts:de` 在目標檔已經存在時要加 `--force` 才會覆寫。它們產生的檔會整個重寫，所以直接改在 JSON 裡、沒有記進轉換規則的東西會被蓋掉。

- 現在重跑 `migrate:de` 的結果和 `content/de` 一模一樣：站自己加的東西都記在規則裡了（見下面的改寫表）。想確認就跑 `npm run migrate:de -- --dry-run`，它會說「重轉的結果和現有的內容一樣」，不一樣的話會列出哪幾筆、哪些欄位會變。
- 所以要改從舊資料轉來的那幾個檔（名詞、動詞、格填空、語序、時間、數字、句子、文法卡、錯誤模式、`plan.json`），兩種做法擇一：
  - 直接改 JSON，同時把同樣的改動記進 `scripts/seeds/de-overrides.json`；
  - 或是只改 JSON，然後不要再跑 `migrate:de --force`。
- 重跑時一定會留著的（它們本來就不是從舊資料或組稿表來的）：
  - `migrate:de`：`pack.json` 的 `core` 和 `coverage`；`texts.json` 和 `words.json` 整個不動。
  - `texts:de`：`texts.json` 裡不在組稿表上的篇（`tx018` 之後的原創短文）。

### 題庫（`migrate:de`）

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
| 課本與講義來源的句子（`source` 是 `textbook`） | 不帶，見下面的排除規則 |

不公開的項目在轉換時排除，規則記在 `scripts/seeds/de-exclude.json`：

```json
{ "sentences": { "source": "textbook" } }
```

鍵是檔名，值是條件，寫法和連結的 `where` 一樣。符合的項目不會寫進 `content/`；名詞、動詞裡指到它們的 `sentenceIds` 一併拿掉，整個陣列空了就不寫這個欄位。少了這個檔，轉換會停下來。

要改寫的項目記在 `scripts/seeds/de-overrides.json`：含個資的；原本拿講義句當例句的語序題、文法卡、動詞備註；站自己加的東西（錯誤模式的 `match`、週計畫的說明）。

```json
{ "s005": { "text": "…", "zh": "…" }, "e01": { "match": {"drill": "de.case"}, "rev": 2 }, "plan": { "notes": "…" } }
```

- 鍵是 id，值是要換掉或加上的欄位（用新的欄位名）。值寫 `null` 是拿掉那個欄位。
- 新加的欄位會排在 `note`、`order`、`addedOn`、`rev`、`checkedOn` 這些共通欄位前面。
- `plan` 不是 id：它改的是週計畫最外層的 `notes`，別的欄位不給改。
- 排除先做，所以這張表不能指到被排除的 id。
