import { z } from 'zod';
import { LANG_IDS } from '../../core/types';
import { CONTENT_SCHEMA_VERSION } from '../version';
import { DaySchema, IdSchema, TextSchema, itemSchema } from './base';
import { DrillLinkSchema, LinkSchema } from './link';

// 跨語言共用的型態：句子、文法卡、錯誤模式、文章、週計畫、語言包設定。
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
});
export type TextItem = z.infer<typeof TextItemSchema>;
export type TextLine = z.infer<typeof TextLineSchema>;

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
});
export type PackMeta = z.infer<typeof PackSchema>;
