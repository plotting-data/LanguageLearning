import { z } from 'zod';
import { ROUND_MAX } from '../../core/round';
import { LANG_IDS } from '../../core/types';
import { CONTENT_SCHEMA_VERSION } from '../version';
import { DaySchema, IdSchema, TextSchema, itemSchema, type Issue } from './base';
import { DrillLinkSchema, LinkSchema } from './link';

// 跨語言共用的型態：句子、小句子、文法卡、錯誤模式、文章、基礎字表、週計畫、語言包設定。
// 欄位名用語言中立的（text），不用 de／es。
//
// 這個檔和其他 schema 檔在執行期不載入（app 只 import type）。
// 執行期要用的常數放在沒有 zod 的檔裡。

// ───────── 句子 ─────────

export const SentenceSchema = itemSchema('sentence', {
  /** 這個語言的句子。 */
  text: TextSchema,
  zh: TextSchema,
  /** own 我寫的；textbook 課本或講義；claude 對話裡給的。 */
  source: z.enum(['own', 'textbook', 'claude']),
  /** 文法標籤。pack.json 的 tags 有顯示名的就用顯示名，沒有的原樣顯示。 */
  tags: z.array(TextSchema),
  /** 課本第幾課，例如 L4。 */
  lesson: TextSchema.optional(),
  /** 寫的日期。 */
  written: DaySchema.optional(),
  /** 我原本寫錯的句子。 */
  original: TextSchema.optional(),
  /** 為什麼這樣改。 */
  why: TextSchema.optional(),
  errorIds: z.array(IdSchema).min(1).optional(),
  /** 情境提示：用中文描述場合，不是翻譯。 */
  cue: TextSchema.optional(),
});
export type Sentence = z.infer<typeof SentenceSchema>;

// ───────── 小句子（phrase）─────────
//
// 聽得懂就好的說法：先播音再作答的練習用（src/packs/shared/listen.logic.ts）。
// 聲音先出來，按了才看到字和意思，自己判斷聽懂了沒。

export const PhraseSchema = itemSchema('phrase', {
  /**
   * 念出來、也是看答案時顯示的那一句。
   * 只是一個說法、單獨聽不出意思的（il y a、est-ce que），寫成一句很短的話，用 note 指出要認的是哪一段。
   */
  text: TextSchema,
  zh: TextSchema,
  /** 合成語音照 text 念不好時，另外寫要念的字。 */
  say: TextSchema.optional(),
  /** 口語裡實際聽到的樣子，一句說明：「常常只剩 y a」。 */
  spoken: TextSchema.optional(),
  /** 出自哪一篇文章。 */
  from: IdSchema.optional(),
});
export type Phrase = z.infer<typeof PhraseSchema>;

/** 一個小句子最多幾個字。再長就不是「一聽就要認得」的說法了。 */
export const PHRASE_MAX_WORDS = 8;

// ───────── 說法（chunk）─────────
//
// 要說得出口的說法：「說出口」的練習用（src/packs/shared/chunk.logic.ts）。
// 項目是說法本身，不是某一句話。它配幾個用得到的場合，一題出一個場合，輪著出：
// 複習的單位是說法，所以同一個說法下次遇到的是另一個情境。對回 LEARNING.md 的「語塊」「情境線索」。

/** 對方先說的那一句。有寫的場合是「先聽再接話」：題目是聲音。 */
export const ChunkHeardSchema = z.strictObject({
  /** 看答案時顯示的那一句。 */
  text: TextSchema,
  /** 合成語音照 text 念不對時，另外寫要念的字。 */
  say: TextSchema.optional(),
});

/** 一個說法用得到的一個場合。 */
export const ChunkUseSchema = z.strictObject({
  /** 情境：用中文寫場合和要做的事，不是翻譯。 */
  cue: TextSchema,
  /** 對方先說的那一句。沒寫就是只看情境。 */
  heard: ChunkHeardSchema.optional(),
  /**
   * 示範的那一句。要練的那一塊用星號標起來（src/core/mark.ts）：Sorry, *can I just jump in* here?
   * 畫面上那一塊加粗，自評只問那一塊說出來了沒。
   */
  text: TextSchema,
  zh: TextSchema,
  /** 合成語音照 text 念不對時，另外寫要念的字（不含星號）。 */
  say: TextSchema.optional(),
  /** 直白也可以的說法。示範是更到位的那一種，兩種都顯示。 */
  plain: TextSchema.optional(),
});

/** 一個說法最多配幾個場合。 */
export const CHUNK_MAX_USES = 4;

export const ChunkSchema = itemSchema('chunk', {
  /** 說法本身：can I just jump in、run it past。 */
  text: TextSchema,
  /** 它的意思或作用，一句中文。 */
  zh: TextSchema,
  /**
   * 用得到的場合。順序定了就不要改，只能往後加：每個場合上次說出來了沒，是照第幾個記的（src/core/variants.ts）。
   * 第一個通常是它出自的那一篇裡的場合。
   */
  uses: z.array(ChunkUseSchema).min(1).max(CHUNK_MAX_USES),
  /** 出自哪一篇文章。 */
  from: IdSchema.optional(),
});
export type Chunk = z.infer<typeof ChunkSchema>;
export type ChunkUse = z.infer<typeof ChunkUseSchema>;

// ───────── 文法卡 ─────────

export const GrammarSchema = itemSchema('grammar', {
  title: TextSchema,
  /** 一句規則，收起時也看得到。 */
  rule: TextSchema,
  /** 說明，可多行。 */
  body: TextSchema.optional(),
  examples: z.array(z.strictObject({ text: TextSchema, zh: TextSchema })),
  family: TextSchema,
  lesson: TextSchema.optional(),
  level: TextSchema.optional(),
  /** 去練或去看的連結。 */
  link: LinkSchema.optional(),
  errorIds: z.array(IdSchema).min(1).optional(),
});
export type Grammar = z.infer<typeof GrammarSchema>;

// ───────── 錯誤模式 ─────────

export const ErrorPatternSchema = itemSchema('error', {
  label: TextSchema,
  family: TextSchema,
  rule: TextSchema,
  tip: TextSchema.optional(),
  /** 次數就是這個陣列的長度，不另外存。 */
  examples: z.array(z.strictObject({ wrong: TextSchema, right: TextSchema, date: DaySchema })).min(1),
  grammarIds: z.array(IdSchema).min(1).optional(),
  /**
   * 比對規則：這個範圍裡的練習錯題歸到這個模式，同時也是這個模式的「去練」。
   * 形狀和去練連結一樣。打錯字、大小寫這類對不到練習的模式就不寫。
   */
  match: DrillLinkSchema.optional(),
});
export type ErrorPattern = z.infer<typeof ErrorPatternSchema>;

// ───────── 文章（text）─────────

export const TEXT_KINDS = ['dialogue', 'prose'] as const;

export const TextLineSchema = z.strictObject({
  /** 這個語言的一行。 */
  text: TextSchema,
  zh: TextSchema,
  /** 誰講的（A、B…）。有寫的行才算對話；dialogue 裡沒寫的是旁白或獨白。 */
  speaker: z.string().regex(/^\S{1,12}$/, '說話者寫短短的代號，例如 A').optional(),
  /** 來源句的 id。 */
  from: IdSchema.optional(),
  /** 點開這一行時顯示的備註。 */
  note: TextSchema.optional(),
  /** 口語裡實際聽到的樣子，一句說明：完整的寫法、講快時怎麼黏在一起。點這一行的字時顯示在整句中文下面。 */
  spoken: TextSchema.optional(),
  /**
   * 合成語音照 text 念不對時，另外寫要念的字（整行）。畫面上顯示的、查字用的還是 text。
   * 只在聽得出差別的時候寫：念錯會變成另一個意思的字（法文句尾的 plus）。
   */
  say: TextSchema.optional(),
  /**
   * 「你來說」輪到這一行時顯示的情境：用中文寫這一句要做什麼（「不同意，但要客氣，給一個理由」），不是翻譯。
   * 有寫就只顯示它，看答案才看到那一句和中文；沒寫的照舊顯示中文。
   */
  cue: TextSchema.optional(),
});

/** 大意的一行：沒有說話者。 */
export const TextIntroLineSchema = z.strictObject({
  text: TextSchema,
  zh: TextSchema,
  note: TextSchema.optional(),
  /** 合成語音照 text 念不對時，另外寫要念的字（整行）。 */
  say: TextSchema.optional(),
});

/** 大意最多幾行。 */
export const TEXT_MAX_INTRO = 5;

/** 站外的連結：只收 https，中間不能有空白。 */
const HttpsUrl = z.string().regex(/^https:\/\/[^\s/?#]+\.[^\s/?#]+(?:[/?#]\S*)?$/, '連結要以 https:// 開頭，中間不能有空白');

/** 站外的那一步：去看什麼。 */
export const TextOutSchema = z.strictObject({
  /** 要看的是什麼，一句話。 */
  title: TextSchema,
  /** 連結。沒有就只顯示說明。主機要列在 pack.json 的 out.hosts。 */
  url: HttpsUrl.optional(),
  /** 怎麼看，一句話。 */
  how: TextSchema.optional(),
  /**
   * 站自己會照第幾次去看換一行提示（先靠字幕看懂、再只看這個語言的字幕、最後不看字幕）。
   * 那一行不適用時寫 false：影片沒有字幕，或這一步要照 how 寫的看法。那一行就不顯示，所以 how 一定要寫。
   */
  hint: z.literal(false).optional(),
});

export const TextItemSchema = itemSchema('text', {
  title: TextSchema,
  /** dialogue 對話（可以「你來說」）；prose 短文或句組。 */
  kind: z.enum(TEXT_KINDS),
  /** 難度分兩級。 */
  level: z.union([z.literal(1), z.literal(2)]),
  lines: z.array(TextLineSchema).min(1),
  /** 重述時給的關鍵字。 */
  keywords: z.array(TextSchema).min(1).optional(),
  /**
   * 今天的路第三步「說一句」用哪一行：line 是第幾行（從 1 算），hint 是一句中文提示（例如「換成你自己的工作」）。
   * 沒寫就用第一行。
   */
  say: z.strictObject({ line: z.number().int().min(1), hint: TextSchema.optional() }).optional(),
  /**
   * 只放在文章清單：今天的路不會自己開這一篇。不寫就是照 order 排進去。
   * 不公開的那一包裡，被列成「這週的對話」的那一篇照樣會開（src/core/reading.ts 的 pickToday）。
   */
  listOnly: z.literal(true).optional(),
  /**
   * 那一段前面先讀的大意：幾句很簡單的話，照順序講接下來在發生什麼。
   * 有寫的話，第一次聽讀這一篇時先讀它（今天的路）。
   */
  intro: z.array(TextIntroLineSchema).min(1).max(TEXT_MAX_INTRO).optional(),
  /** 站外的那一步：這一篇配的是去看什麼。第三步是「去看一段」的語言才用得到。 */
  out: TextOutSchema.optional(),
  /** 「你來說」預設當哪一個說話者（A、B…）。沒寫就是第二個出現的那一個，讓對方先開口。 */
  role: z.string().regex(/^\S{1,12}$/, '說話者寫短短的代號，例如 A').optional(),
});
export type TextItem = z.infer<typeof TextItemSchema>;
export type TextLine = z.infer<typeof TextLineSchema>;
export type TextIntroLine = z.infer<typeof TextIntroLineSchema>;
export type TextOut = z.infer<typeof TextOutSchema>;

/** 一篇文章最多幾個字（每出現一次算一次，數字不算）。超過就拆成兩篇。 */
export const TEXT_MAX_WORDS = 120;
/** 一篇文章最多帶進幾個新字：基礎字表和題庫都對不到的字。對回 LEARNING.md 的「可理解輸入」。 */
export const TEXT_MAX_NEW_WORDS = 5;

// ───────── 基礎字表（word）─────────
//
// 題庫的名詞、動詞以外的常用字：冠詞、代名詞、介詞、連接詞、副詞、形容詞、數字的說法，
// 以及文章裡用到的人名地名。不出題；用途是文章的點字註解和可理解度。

export const WORD_POS = ['art', 'pron', 'prep', 'conj', 'adv', 'adj', 'num', 'part', 'q', 'verb', 'noun', 'name'] as const;

// 和文章切字的規則一樣（src/core/gloss.ts 的 tokenizeLine）：字母或數字，中間可以有連字號或撇號。
// 寫成別的樣子（z.B.、zu Hause）的話，文章裡永遠不會切出這個字，等於白寫。
const OneWord = z.string().regex(/^[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*$/u, '只能是一個字：字母或數字，中間可以有連字號或撇號，不能有空白或句點');

export const WordSchema = itemSchema('word', {
  /** 詞條：一個字。schön、nicht、im */
  text: OneWord,
  zh: TextSchema,
  /** 詞類。name 是人名、地名，不算進可理解度。 */
  pos: z.enum(WORD_POS),
  /**
   * 文章裡會出現的其他字形（meine、meinen…）。每個都是一個字。
   * 有寫就只用寫的這些；沒寫的話，語言包可以照詞類自己展開（德文的形容詞字尾）。
   */
  forms: z.array(OneWord).min(1).optional(),
  /** 例句。精簡版先不寫。 */
  example: z.strictObject({ text: TextSchema, zh: TextSchema }).optional(),
  /** 註解上顯示的原形：le café、s'appeler。沒寫就用 text。 */
  lemma: TextSchema.optional(),
  /** 和哪個英文字長得像。註解會提醒念法不一樣。 */
  alike: TextSchema.optional(),
});
export type Word = z.infer<typeof WordSchema>;

// ───────── 週計畫 ─────────

export const PLAN_TASK_KINDS = ['verbs', 'nouns', 'grammar', 'output', 'check'] as const;

export const PlanTaskSchema = z.strictObject({
  /** 段的 id 加一點再加代號，例如 w1.v1。勾選紀錄靠它對回來，定了就不要改。 */
  id: z.string().regex(/^[a-z0-9]+\.[a-z0-9]+$/, '任務 id 要寫成「段.代號」，例如 w1.v1'),
  /** check 是驗收：驗收勾完才進下一段。 */
  kind: z.enum(PLAN_TASK_KINDS),
  label: TextSchema,
  link: LinkSchema.optional(),
  note: TextSchema.optional(),
});

export const PlanSegmentSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+$/, '段的 id 只能用小寫字母和數字，例如 w1'),
  title: TextSchema,
  /** 這一段涵蓋的主題。 */
  themes: z.array(TextSchema).min(1).optional(),
  note: TextSchema.optional(),
  tasks: z.array(PlanTaskSchema).min(1),
});

export const PlanSchema = z.strictObject({
  notes: TextSchema.optional(),
  /** 每日加練。match 是回合範圍裡要出現的字，用來標「今天做過」。 */
  daily: z.array(
    z.strictObject({
      label: TextSchema,
      match: TextSchema.optional(),
      note: TextSchema.optional(),
      link: DrillLinkSchema,
    }),
  ),
  segments: z.array(PlanSegmentSchema).min(1),
});
export type Plan = z.infer<typeof PlanSchema>;
export type PlanSegment = z.infer<typeof PlanSegmentSchema>;
export type PlanTask = z.infer<typeof PlanTaskSchema>;

// ───────── 語言包設定 ─────────

export const PackSchema = z.strictObject({
  schemaVersion: z.literal(CONTENT_SCHEMA_VERSION),
  lang: z.enum(LANG_IDS),
  name: TextSchema,
  level: TextSchema.optional(),
  /** 主題，照這個順序顯示。 */
  themes: z.array(z.strictObject({ id: z.string().regex(/^[a-z0-9]+$/), label: TextSchema })),
  /** 句子標籤的顯示名。 */
  tags: z.record(z.string(), TextSchema),
  /** 其他代碼的顯示名，分組存放，例如 labels.verbKind.modal。 */
  labels: z.record(z.string(), z.record(z.string(), TextSchema)),
  /** 題型的預設選項，例如德文格填空各種冠詞的五個選項。 */
  options: z.record(z.string(), z.array(TextSchema).min(2)).optional(),
  /**
   * 核心集：今天的複習先顧這些題。ids 的順序就是新題進來的順序；limit 是上限。
   * 每個 id 都要是出得了題的項目（validate:content 會查）。
   */
  core: z.strictObject({ limit: z.number().int().min(1), ids: z.array(IdSchema) }).optional(),
  /**
   * 可理解度的級距（百分比）：到 easy 以上是「好讀」，到 some 以上是「有一點新」，再低是「偏難」。
   * 沒寫就用程式裡的預設（95、85）。只用來標示，不當門檻。
   */
  coverage: z.strictObject({ easy: z.number().min(1).max(100), some: z.number().min(0).max(100) }).optional(),
  /**
   * 複習一輪最多幾題、一輪最多幾題新的。沒寫就是程式裡的預設（10 和 3）。
   * afterText：新的題要等它出自的那一篇（from）在今天之前聽讀過，才會進今天的複習。
   * 先在對話裡遇到、之後才提取（docs/ARCHITECTURE.md 23.5）。沒寫 from 的題不受影響。
   */
  review: z
    .strictObject({
      size: z.number().int().min(1).max(ROUND_MAX),
      newPerRound: z.number().int().min(0).max(ROUND_MAX),
      afterText: z.literal(true).optional(),
    })
    .optional(),
  /**
   * 站外的那一步：title、how 給沒有自己寫 out 的文章用；
   * hosts 是連結可以連到的主機（公開的內容只連官方的來源，清單寫在這裡）。
   */
  out: z
    .strictObject({
      title: TextSchema,
      how: TextSchema.optional(),
      hosts: z.array(z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, '只寫主機，例如 www.youtube.com')).min(1).optional(),
    })
    .optional(),
  /**
   * 網路上的資源：這個語言值得看的網站或頻道，列在語言首頁的最下面。只是連結，站不記錄點了沒有。
   * 只連官方的來源（製作的人自己的網站或頻道）；hosts 是可以連到的主機，清單外的 validate:content 會擋。
   */
  resources: z
    .strictObject({
      hosts: z.array(z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, '只寫主機，例如 www.youtube.com')).min(1),
      items: z.array(z.strictObject({ title: TextSchema, url: HttpsUrl, note: TextSchema.optional() })).min(1),
    })
    .optional(),
});
export type PackMeta = z.infer<typeof PackSchema>;

/** pack.json 的 resources 那一塊自己的 schema：共用的檢查入口用它單獨看這一塊（scripts/lib/content-fs.ts）。 */
export const ResourcesSchema = PackSchema.shape.resources;

/**
 * 連結的主機（小寫）。不是 https 的網址、帶帳號密碼的、寫了埠號的，都當成看不懂：
 * 同一個主機換一個埠是另一個網站，清單上的主機只管預設的那一個。
 */
export function hostOf(url: string): string | undefined {
  const match = /^https:\/\/([^/?#@\s:]+)(?:[/?#]|$)/i.exec(url);
  return match?.[1]?.toLowerCase();
}

/** 同一頁的不同寫法當成同一個：主機不分大小寫，不看最後的斜線和 # 後面的。 */
function linkKey(url: string): string {
  const bare = url.trim().replace(/#.*$/, '').replace(/\/+$/, '');
  const match = /^(https:\/\/[^/?#]+)(.*)$/i.exec(bare);
  return match ? `${(match[1] ?? '').toLowerCase()}${match[2] ?? ''}` : bare;
}

/**
 * pack.json 的 resources：每個連結的主機要在 hosts 裡，同一頁只列一次，名字和說明不能只有空白。
 * 每個語言都查：由共用的檢查入口叫（scripts/lib/content-fs.ts），不靠各語言的驗證器記得叫。
 */
export function resourceIssues(pack: Pick<PackMeta, 'resources'>): Issue[] {
  const issues: Issue[] = [];
  if (pack.resources === undefined) return issues;
  const hosts = new Set(pack.resources.hosts.map((host) => host.toLowerCase()));
  const seen = new Set<string>();
  pack.resources.items.forEach((item, i) => {
    const at = `resources.items.${i}`;
    const path = `${at}.url`;
    if (item.title.trim() === '') issues.push({ file: 'pack.json', path: `${at}.title`, message: '名字不能只有空白' });
    if (item.note !== undefined && item.note.trim() === '') {
      issues.push({ file: 'pack.json', path: `${at}.note`, message: '說明不能只有空白；沒有就不要寫這一欄' });
    }
    const host = hostOf(item.url);
    if (host === undefined) issues.push({ file: 'pack.json', path, message: '看不懂這個連結；要是 https:// 開頭的網址，不帶帳號和埠號' });
    else if (!hosts.has(host)) issues.push({ file: 'pack.json', path, message: `${host} 不在 resources.hosts 裡；只連列出來的官方來源` });
    const key = linkKey(item.url);
    if (seen.has(key)) issues.push({ file: 'pack.json', path, message: '這個連結重複了' });
    seen.add(key);
  });
  return issues;
}
