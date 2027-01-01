import { z } from 'zod';
import { IdSchema, TextSchema, itemSchema, parseItems, parseObject, type Issue } from '../../content/schema/base';
import { PRIVATE_ID_PREFIX, PRIVATE_ORDER_START, PRIVATE_TYPES, type PrivateType } from '../../content/private';
import { isDrillLink, type Link } from '../../content/schema/link';
import { parsePrivatePack, type PrivatePack } from '../../content/schema/private';
import {
  ErrorPatternSchema,
  GrammarSchema,
  PackSchema,
  PlanSchema,
  SentenceSchema,
  TEXT_MAX_NEW_WORDS,
  TEXT_MAX_WORDS,
  TextItemSchema,
  WordSchema,
  resourceIssues,
  type ErrorPattern,
  type Grammar,
  type PackMeta,
  type Plan,
  type Sentence,
  type TextItem,
  type Word,
} from '../../content/schema/shared';
import { countWords, unmatchedWords } from '../../core/coverage';
import { matchesWhere } from '../../core/drill';
import { buildGlossIndex } from '../../core/gloss';
import { norm } from '../../core/normalize';
import type { ItemBase } from '../../core/types';
import { ART_TYPES, CASE_TYPES, DE_LEGACY_PRIVATE_IDS, GENDERS, VERB_KINDS } from './consts';
import { deLexicon } from './lexicon.logic';

// 德文專屬的內容型態，以及整個德文語言包的跨檔檢查。

// 這個檔在執行期不載入（drill 只 import type）。執行期要用的常數在 consts.ts。

// ───────── 名詞 ─────────

export const NounSchema = itemSchema('noun', {
  /** 單字，不含冠詞。 */
  de: TextSchema,
  /** pl 是只有複數的名詞（Eltern、Leute）。 */
  gender: z.enum(GENDERS),
  /** 複數寫完整形（Tische），不含 die。不可數或只有複數就不寫。 */
  plural: TextSchema.optional(),
  /** 女性形（職業）：Lehrerin。 */
  fem: TextSchema.optional(),
  /** IPA，不含斜線。 */
  ipa: TextSchema.optional(),
  zh: TextSchema,
  /** pack.json 裡 themes 的 id。 */
  theme: TextSchema,
  /** 出現這個字的句子，最多 8 個，我寫的優先。 */
  sentenceIds: z.array(IdSchema).min(1).optional(),
});
export type Noun = z.infer<typeof NounSchema>;

// ───────── 動詞 ─────────

export const VerbSchema = itemSchema('verb', {
  /** 原形。反身動詞寫 sich …。 */
  inf: TextSchema,
  /** 六個人稱。可分動詞寫「steige … ein」；反身動詞連代名詞一起寫。 */
  forms: z.strictObject({
    ich: TextSchema,
    du: TextSchema,
    er: TextSchema,
    wir: TextSchema,
    ihr: TextSchema,
    sie: TextSchema,
  }),
  kind: z.enum(VERB_KINDS),
  aux: z.enum(['hat', 'ist']).optional(),
  /** 過去分詞。 */
  pp: TextSchema.optional(),
  ipa: TextSchema.optional(),
  zh: TextSchema,
  sentenceIds: z.array(IdSchema).min(1).optional(),
});
export type Verb = z.infer<typeof VerbSchema>;

// ───────── 格填空 ─────────

export const CaseSchema = itemSchema('case', {
  /** 含一個 ___ 的句子。 */
  template: TextSchema,
  /** 正確的冠詞；contr 題是「介詞＋冠詞」整段（ins、in der、mit dem）。 */
  answer: TextSchema,
  artType: z.enum(ART_TYPES),
  caseType: z.enum(CASE_TYPES),
  gender: z.enum(GENDERS),
  /** 顯示用，例如 der Tisch。 */
  noun: TextSchema,
  /** 為什麼是這個格。 */
  trigger: TextSchema,
  zh: TextSchema,
  /** 這題的選項。沒寫就用 pack.json 裡 options 的預設；contr 題一定要寫。 */
  options: z.array(TextSchema).min(2).optional(),
});
export type CaseItem = z.infer<typeof CaseSchema>;

// ───────── 語序 ─────────

export const OrderSchema = itemSchema('order', {
  /** 字塊，可以是多字（am Samstag）。要能拼回 answer。 */
  tokens: z.array(TextSchema).min(2),
  answer: TextSchema,
  /** 其他也算對的排法。 */
  alt: z.array(TextSchema).min(1).optional(),
  /** 顯示在題目下面。 */
  hint: TextSchema.optional(),
  zh: TextSchema,
  grammarIds: z.array(IdSchema).min(1).optional(),
});
export type OrderItem = z.infer<typeof OrderSchema>;

// ───────── 時間、數字 ─────────

export const TimeSchema = itemSchema('time', {
  /** 顯示的時間，例如 5:30。 */
  display: TextSchema,
  answer: TextSchema,
  /** 其他也對的說法。 */
  alt: z.array(TextSchema).min(1).optional(),
  /** 口語或正式。 */
  hint: TextSchema.optional(),
  /** 念的字和 answer 不同時才寫。 */
  say: TextSchema.optional(),
});
export type TimeItem = z.infer<typeof TimeSchema>;

export const NumberSchema = itemSchema('number', {
  /** 顯示的數字，例如 52。 */
  display: TextSchema,
  answer: TextSchema,
  alt: z.array(TextSchema).min(1).optional(),
  say: TextSchema.optional(),
});
export type NumberItem = z.infer<typeof NumberSchema>;

// ───────── 語言包 ─────────

export interface DeContent {
  pack: PackMeta;
  plan: Plan;
  nouns: Noun[];
  verbs: Verb[];
  cases: CaseItem[];
  orders: OrderItem[];
  times: TimeItem[];
  numbers: NumberItem[];
  sentences: Sentence[];
  grammar: Grammar[];
  errors: ErrorPattern[];
  texts: TextItem[];
  words: Word[];
}

/** content/de/ 裡的檔名（不含 .json），照這個順序載入與檢查。 */
export const DE_ITEM_FILES = [
  'nouns',
  'verbs',
  'cases',
  'orders',
  'times',
  'numbers',
  'sentences',
  'grammar',
  'errors',
  'texts',
  'words',
] as const;
export type DeItemFile = (typeof DE_ITEM_FILES)[number];
/** 有練習會出題的檔。核心集只能列這些檔裡的項目。 */
const DE_DRILL_FILES: readonly DeItemFile[] = ['nouns', 'verbs', 'cases', 'orders', 'times', 'numbers', 'sentences'];
export const DE_OBJECT_FILES = ['pack', 'plan'] as const;

/**
 * 每種型態的 id 前綴。
 * tb 是課本與講義的句子：schema 認得，但公開的 content/ 不能放（validate:content 另外擋，
 * 見 scripts/lib/content-fs.ts 的 publicContentIssues）。
 */
const ID_PREFIX: Record<DeItemFile, readonly string[]> = {
  nouns: ['n'],
  verbs: ['v'],
  cases: ['c'],
  orders: ['o'],
  times: ['tm'],
  numbers: ['nm'],
  sentences: ['s', 'tb'],
  grammar: ['g'],
  errors: ['e'],
  texts: ['tx'],
  words: ['wd'],
};

/** 可以不公開的型態放在德文語言包的哪個檔。 */
const DE_PRIVATE_FILE: Record<PrivateType, DeItemFile> = { sentence: 'sentences', text: 'texts', word: 'words' };

/** 不公開的那一包多出來的 id 前綴（ps、ptx、pwd）。和公開的合起來檢查時才認得。 */
const PRIVATE_EXTRA_PREFIX: Partial<Record<DeItemFile, string>> = Object.fromEntries(
  PRIVATE_TYPES.map((type) => [DE_PRIVATE_FILE[type], PRIVATE_ID_PREFIX[type]]),
);

export interface ValidateDeOptions {
  /**
   * 這幾篇文章不照原創短文的規格擋：不擋「新字最多幾個」，有新字卻沒有備註的行只列成提醒。
   * 給不公開的文章用：課本和課堂的文章不是照那個規格寫的。字數的上限照樣擋。
   */
  lenientTexts?: ReadonlySet<string>;
  /** 認得不公開內容的 id 前綴。只有把不公開的那一包和公開的合起來檢查時才開。 */
  privateIds?: boolean;
}

/** 德文的 drill、它出哪個檔的題、「去練」連結可以用哪些條件。 */
export const DE_DRILLS: Record<string, { file: DeItemFile; where: readonly string[] }> = {
  'de.noun': { file: 'nouns', where: ['theme', 'gender'] },
  'de.verb': { file: 'verbs', where: ['kind', 'sets'] },
  'de.case': { file: 'cases', where: ['caseType', 'artType', 'gender'] },
  'de.order': { file: 'orders', where: [] },
  'de.time': { file: 'times', where: [] },
  'de.number': { file: 'numbers', where: [] },
  'de.sentence': { file: 'sentences', where: ['source', 'lesson'] },
};

/** 檢視連結指到哪個檔。 */
const VIEW_FILE: Record<string, DeItemFile | undefined> = {
  grammar: 'grammar',
  sentences: 'sentences',
  errors: 'errors',
  texts: 'texts',
};

/** 字塊排一排能不能拼出這個句子。比對前先正規化（不管大小寫與標點）。 */
export function tokensCanSpell(tokens: readonly string[], sentence: string): boolean {
  const target = norm(sentence);
  const parts = tokens.map((t) => norm(t));
  const used = parts.map(() => false);
  const go = (pos: number, count: number): boolean => {
    if (count === parts.length) return pos >= target.length;
    const tried = new Set<string>();
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i] as string;
      if (used[i] || tried.has(part)) continue;
      tried.add(part);
      if (!target.startsWith(part, pos)) continue;
      const end = pos + part.length;
      if (end !== target.length && target[end] !== ' ') continue;
      used[i] = true;
      if (go(end === target.length ? end : end + 1, count + 1)) return true;
      used[i] = false;
    }
    return false;
  };
  return go(0, 0);
}

function sameArticle(a: string, b: string): boolean {
  return norm(a) === norm(b);
}

/**
 * 驗證整個德文語言包。files 的鍵是檔名（不含 .json），值是 JSON.parse 的結果。
 * 每個檔先過 zod，再做跨檔檢查。
 */
export function validateDe(
  files: Record<string, unknown>,
  options: ValidateDeOptions = {},
): { issues: Issue[]; warnings: Issue[]; content: DeContent | undefined } {
  const issues: Issue[] = [];
  /** 不擋、但值得看一眼的。 */
  const warnings: Issue[] = [];
  const known = new Set<string>([...DE_ITEM_FILES, ...DE_OBJECT_FILES]);
  for (const name of Object.keys(files)) {
    if (!known.has(name)) issues.push({ file: `${name}.json`, message: '德文語言包沒有這個檔；檔名打錯了？' });
  }
  for (const name of known) {
    if (!(name in files)) issues.push({ file: `${name}.json`, message: '少了這個檔' });
  }

  const take = <T>(name: DeItemFile, schema: z.ZodType<T>): T[] => {
    if (!(name in files)) return [];
    const parsed = parseItems(`${name}.json`, files[name], schema);
    issues.push(...parsed.issues);
    return parsed.items;
  };

  const packParsed = 'pack' in files ? parseObject('pack.json', files.pack, PackSchema) : undefined;
  const planParsed = 'plan' in files ? parseObject('plan.json', files.plan, PlanSchema) : undefined;
  if (packParsed) issues.push(...packParsed.issues);
  if (planParsed) issues.push(...planParsed.issues);

  const nouns = take('nouns', NounSchema);
  const verbs = take('verbs', VerbSchema);
  const cases = take('cases', CaseSchema);
  const orders = take('orders', OrderSchema);
  const times = take('times', TimeSchema);
  const numbers = take('numbers', NumberSchema);
  const sentences = take('sentences', SentenceSchema);
  const grammar = take('grammar', GrammarSchema);
  const errors = take('errors', ErrorPatternSchema);
  const texts = take('texts', TextItemSchema);
  const words = take('words', WordSchema);

  const byFile: Record<DeItemFile, readonly { id: string; order: number }[]> = {
    nouns,
    verbs,
    cases,
    orders,
    times,
    numbers,
    sentences,
    grammar,
    errors,
    texts,
    words,
  };

  // id 不重複、前綴對、同型態的 order 不重複
  const idFile = new Map<string, DeItemFile>();
  for (const name of DE_ITEM_FILES) {
    const file = `${name}.json`;
    const orders_ = new Map<number, string>();
    for (const item of byFile[name]) {
      const prev = idFile.get(item.id);
      if (prev) issues.push({ file, id: item.id, message: `id 重複（${prev}.json 也有）` });
      else idFile.set(item.id, name);

      const prefix = item.id.replace(/\d+$/, '');
      const privatePrefix = options.privateIds === true ? PRIVATE_EXTRA_PREFIX[name] : undefined;
      if (!ID_PREFIX[name].includes(prefix) && prefix !== privatePrefix) {
        issues.push({ file, id: item.id, message: `這個檔的 id 前綴要是 ${ID_PREFIX[name].join(' 或 ')}` });
      }
      const sameOrder = orders_.get(item.order);
      if (sameOrder) issues.push({ file, id: item.id, path: 'order', message: `order 和 ${sameOrder} 重複` });
      else orders_.set(item.order, item.id);
    }
  }

  const refs = (file: string, id: string, path: string, ids: readonly string[] | undefined, target: DeItemFile) => {
    for (const ref of ids ?? []) {
      if (idFile.get(ref) !== target) {
        issues.push({ file, id, path, message: `${ref} 不在 ${target}.json 裡` });
      }
    }
  };

  const pack = packParsed?.value;
  const themeIds = new Set(pack?.themes.map((t) => t.id) ?? []);
  if (pack) {
    if (pack.lang !== 'de') issues.push({ file: 'pack.json', path: 'lang', message: '這是德文語言包，lang 要是 de' });
    issues.push(...resourceIssues(pack));
    if (themeIds.size !== pack.themes.length) issues.push({ file: 'pack.json', path: 'themes', message: '主題 id 重複' });
    for (const art of ['def', 'indef', 'neg']) {
      if (!pack.options?.[art]) {
        issues.push({ file: 'pack.json', path: `options.${art}`, message: '格填空需要這一組預設選項' });
      }
    }
    // 核心集：每個 id 都要是出得了題的項目，不重複，不超過上限。
    if (pack.core) {
      const seen = new Set<string>();
      pack.core.ids.forEach((id, i) => {
        const path = `core.ids.${i}`;
        const file = idFile.get(id);
        if (!file) issues.push({ file: 'pack.json', path, message: `${id} 不在內容裡` });
        else if (!DE_DRILL_FILES.includes(file)) {
          issues.push({ file: 'pack.json', path, message: `${id} 是 ${file}.json 的項目，沒有練習會出它` });
        }
        if (seen.has(id)) issues.push({ file: 'pack.json', path, message: `${id} 重複` });
        seen.add(id);
      });
      if (pack.core.ids.length > pack.core.limit) {
        issues.push({
          file: 'pack.json',
          path: 'core',
          message: `核心集有 ${pack.core.ids.length} 題，超過上限 ${pack.core.limit}。一次 10 題顧得到的題數有限（LEARNING.md）。`,
        });
      }
    }
  }

  for (const n of nouns) {
    if (pack && !themeIds.has(n.theme)) {
      issues.push({ file: 'nouns.json', id: n.id, path: 'theme', message: `pack.json 的 themes 沒有 ${n.theme}` });
    }
    if (n.gender === 'pl' && n.plural !== undefined) {
      issues.push({ file: 'nouns.json', id: n.id, path: 'plural', message: '只有複數的名詞（gender pl）不寫 plural' });
    }
    refs('nouns.json', n.id, 'sentenceIds', n.sentenceIds, 'sentences');
  }

  for (const v of verbs) refs('verbs.json', v.id, 'sentenceIds', v.sentenceIds, 'sentences');

  for (const c of cases) {
    const blanks = c.template.match(/_{3,}/g)?.length ?? 0;
    if (blanks !== 1) {
      issues.push({ file: 'cases.json', id: c.id, path: 'template', message: `要恰好一個 ___，現在有 ${blanks} 個` });
    }
    const options = c.options ?? pack?.options?.[c.artType];
    if (c.artType === 'contr' && !c.options) {
      issues.push({ file: 'cases.json', id: c.id, path: 'options', message: '介詞＋冠詞題一定要寫 options' });
    } else if (options && !options.some((o) => sameArticle(o, c.answer))) {
      issues.push({ file: 'cases.json', id: c.id, path: 'answer', message: `答案 ${c.answer} 不在選項裡` });
    }
    if (c.options && new Set(c.options.map((o) => norm(o))).size !== c.options.length) {
      issues.push({ file: 'cases.json', id: c.id, path: 'options', message: '選項重複' });
    }
  }

  for (const o of orders) {
    if (!tokensCanSpell(o.tokens, o.answer)) {
      issues.push({ file: 'orders.json', id: o.id, path: 'tokens', message: '字塊拼不回 answer' });
    }
    (o.alt ?? []).forEach((alt, i) => {
      if (!tokensCanSpell(o.tokens, alt)) {
        issues.push({ file: 'orders.json', id: o.id, path: `alt.${i}`, message: '字塊拼不回這個 alt' });
      }
    });
    refs('orders.json', o.id, 'grammarIds', o.grammarIds, 'grammar');
  }

  for (const s of sentences) refs('sentences.json', s.id, 'errorIds', s.errorIds, 'errors');

  // 文法卡和錯誤模式互相指，兩邊要一致。
  const grammarToErrors = new Map(grammar.map((g) => [g.id, new Set(g.errorIds ?? [])]));
  const errorToGrammar = new Map(errors.map((e) => [e.id, new Set(e.grammarIds ?? [])]));
  for (const e of errors) {
    refs('errors.json', e.id, 'grammarIds', e.grammarIds, 'grammar');
    for (const g of e.grammarIds ?? []) {
      if (grammarToErrors.has(g) && !grammarToErrors.get(g)?.has(e.id)) {
        issues.push({ file: 'errors.json', id: e.id, path: 'grammarIds', message: `${g} 的 errorIds 沒有指回 ${e.id}` });
      }
    }
  }
  const families = new Set(grammar.map((g) => g.family));
  const items: Record<DeItemFile, readonly object[]> = byFile;

  const checkLink = (file: string, id: string, path: string, link: Link | undefined) => {
    if (!link) return;
    if (isDrillLink(link)) {
      const drill = DE_DRILLS[link.drill];
      if (!drill) {
        issues.push({ file, id, path: `${path}.drill`, message: `沒有 ${link.drill} 這個練習` });
        return;
      }
      for (const key of Object.keys(link.where ?? {})) {
        if (!drill.where.includes(key)) {
          issues.push({
            file,
            id,
            path: `${path}.where.${key}`,
            message: `${link.drill} 不能用 ${key} 當條件${drill.where.length ? `；可以用 ${drill.where.join('、')}` : ''}`,
          });
        }
      }
      refs(file, id, `${path}.ids`, link.ids, drill.file);
      // 條件的每個值都要對得到題目，打錯字的主題或種類才抓得到。
      for (const [key, want] of Object.entries(link.where ?? {})) {
        if (typeof want === 'boolean' || !drill.where.includes(key)) continue;
        for (const value of Array.isArray(want) ? want : [want]) {
          if (!items[drill.file].some((it) => matchesWhere(it, { [key]: value }))) {
            issues.push({ file, id, path: `${path}.where.${key}`, message: `沒有任何題目符合 ${key}＝${value}` });
          }
        }
      }
      return;
    }
    const target = VIEW_FILE[link.view];
    if (link.view === 'grammar' && link.family !== undefined && !families.has(link.family)) {
      issues.push({ file, id, path: `${path}.family`, message: `文法卡沒有 ${link.family} 這個家族` });
    }
    if (target) refs(file, id, `${path}.ids`, link.ids, target);
  };

  // 錯誤模式的比對規則和去練連結同一個形狀，檢查也一樣。
  for (const e of errors) checkLink('errors.json', e.id, 'match', e.match);

  // 基礎字表：同一個字只收一次；題庫已經有的名詞、動詞不重複收。
  // 和題庫的動詞同形、但不是動詞的字可以收（所有格的 sein 和動詞 sein）。
  const wordByText = new Map<string, string>();
  const nounByText = new Map(nouns.map((n) => [n.de, n.id]));
  const verbByText = new Map(verbs.map((v) => [v.inf.replace(/^sich\s+/, ''), v.id]));
  for (const w of words) {
    const same = wordByText.get(w.text);
    if (same !== undefined) issues.push({ file: 'words.json', id: w.id, path: 'text', message: `「${w.text}」和 ${same} 重複` });
    else wordByText.set(w.text, w.id);
    const inBank = nounByText.get(w.text) ?? (w.pos === 'verb' ? verbByText.get(w.text) : undefined);
    if (inBank !== undefined) {
      issues.push({ file: 'words.json', id: w.id, path: 'text', message: `題庫已經有「${w.text}」（${inBank}）；基礎字表只收題庫沒有的字` });
    }
    const forms = w.forms ?? [];
    if (forms.includes(w.text) || new Set(forms).size !== forms.length) {
      issues.push({ file: 'words.json', id: w.id, path: 'forms', message: 'forms 不要重複，也不用再寫一次 text' });
    }
  }

  // 可理解度的級距：好讀的門檻要比有一點新的高。
  if (pack?.coverage !== undefined && pack.coverage.easy <= pack.coverage.some) {
    issues.push({ file: 'pack.json', path: 'coverage', message: 'easy 要比 some 大（例如 95 和 85）' });
  }

  // 文章的長度與新字：對照的是點字註解的同一份詞條（題庫的名詞、動詞，加上基礎字表）。
  const lexItems: Record<string, readonly ItemBase[]> = { noun: nouns, verb: verbs, word: words };
  const glossIndex = buildGlossIndex(deLexicon((type) => lexItems[type] ?? []));
  for (const t of texts) {
    const count = countWords(t.lines);
    if (count > TEXT_MAX_WORDS) {
      issues.push({ file: 'texts.json', id: t.id, path: 'lines', message: `這一篇有 ${count} 個字，上限是 ${TEXT_MAX_WORDS}；拆成兩篇` });
    }
    const lenient = options.lenientTexts?.has(t.id) === true;
    const fresh = unmatchedWords(glossIndex, t.lines);
    if (!lenient && fresh.length > TEXT_MAX_NEW_WORDS) {
      issues.push({
        file: 'texts.json',
        id: t.id,
        path: 'lines',
        message: `新字有 ${fresh.length} 個（${fresh.join('、')}），上限是 ${TEXT_MAX_NEW_WORDS}。常用字加進 words.json，不然換一個題庫有的字`,
      });
      continue;
    }
    // 新字點了沒有個別的註解，只會顯示那一行的中文和備註，所以它出現的每一行都要有備註。
    t.lines.forEach((line, i) => {
      if (line.note !== undefined) return;
      const here = unmatchedWords(glossIndex, [line]);
      if (here.length > 0) {
        (lenient ? warnings : issues).push({
          file: 'texts.json',
          id: t.id,
          path: `lines.${i}.note`,
          message: `這一行有新字（${here.join('、')}）卻沒有備註；把它的意思寫在這一行的 note`,
        });
      }
    });
  }

  // 文章：來源句要存在；有沒有說話者要和 kind 一致。
  for (const t of texts) {
    if (t.say !== undefined && t.say.line > t.lines.length) {
      issues.push({ file: 'texts.json', id: t.id, path: 'say.line', message: `這一篇只有 ${t.lines.length} 行，沒有第 ${t.say.line} 行` });
    }
    t.lines.forEach((line, i) => {
      if (line.from !== undefined) refs('texts.json', t.id, `lines.${i}.from`, [line.from], 'sentences');
    });
    const speakers = new Set(t.lines.flatMap((line) => (line.speaker !== undefined ? [line.speaker] : [])));
    if (t.kind === 'dialogue' && speakers.size < 2) {
      issues.push({ file: 'texts.json', id: t.id, path: 'lines', message: '對話（dialogue）至少要有兩個說話者；沒有說話者的話 kind 寫 prose' });
    }
    if (t.kind === 'prose' && speakers.size > 0) {
      issues.push({ file: 'texts.json', id: t.id, path: 'lines', message: '短文（prose）的行不寫 speaker；有人對話的話 kind 寫 dialogue' });
    }
  }

  for (const g of grammar) {
    refs('grammar.json', g.id, 'errorIds', g.errorIds, 'errors');
    for (const e of g.errorIds ?? []) {
      if (errorToGrammar.has(e) && !errorToGrammar.get(e)?.has(g.id)) {
        issues.push({ file: 'grammar.json', id: g.id, path: 'errorIds', message: `${e} 的 grammarIds 沒有指回 ${g.id}` });
      }
    }
    checkLink('grammar.json', g.id, 'link', g.link);
  }

  const plan = planParsed?.value;
  if (plan) {
    const segmentIds = new Set<string>();
    const taskIds = new Set<string>();
    plan.daily.forEach((d, i) => checkLink('plan.json', `daily[${i}]`, 'link', d.link));
    for (const segment of plan.segments) {
      if (segmentIds.has(segment.id)) issues.push({ file: 'plan.json', id: segment.id, message: '段的 id 重複' });
      segmentIds.add(segment.id);
      for (const theme of segment.themes ?? []) {
        if (pack && !themeIds.has(theme)) {
          issues.push({ file: 'plan.json', id: segment.id, path: 'themes', message: `pack.json 的 themes 沒有 ${theme}` });
        }
      }
      for (const task of segment.tasks) {
        if (taskIds.has(task.id)) issues.push({ file: 'plan.json', id: task.id, message: '任務 id 重複' });
        taskIds.add(task.id);
        if (!task.id.startsWith(`${segment.id}.`)) {
          issues.push({ file: 'plan.json', id: task.id, message: `任務 id 要以所屬的段開頭：${segment.id}.` });
        }
        checkLink('plan.json', task.id, 'link', task.link);
      }
    }
  }

  const complete = issues.length === 0 && pack !== undefined && plan !== undefined;
  return {
    issues,
    warnings,
    content: complete
      ? { pack, plan, nouns, verbs, cases, orders, times, numbers, sentences, grammar, errors, texts, words }
      : undefined,
  };
}

// ───────── 不公開的那一包 ─────────

export interface PrivateReport {
  issues: Issue[];
  /** 不擋、但值得看一眼的（有新字卻沒有備註的行）。 */
  warnings: Issue[];
  /** 形狀對的話就有，即使還有別的問題。 */
  pack: PrivatePack | undefined;
}

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/**
 * 檢查德文不公開的那一包（登入後從雲端抓的教材），放上雲端之前跑。
 *
 * publicFiles 是公開的 content/de（檔名 → JSON.parse 的結果），raw 是那一包。
 * 做三件事：
 * 1. 那一包自己的形狀（和公開內容同一個 schema）。
 * 2. 編號與順序用的是不公開的範圍，才不會和之後公開的內容撞在一起。
 * 3. 和公開的合起來，跑 validateDe 的同一套跨檔檢查：id 不重複、參照對得上、
 *    核心集的每一題出得了題而且不超過上限、文章的行與說話者……
 */
export function validateDePrivate(publicFiles: Record<string, unknown>, raw: unknown, file = 'pack.json'): PrivateReport {
  const parsed = parsePrivatePack(raw, file);
  if (!parsed.ok) return { issues: parsed.issues, warnings: [], pack: undefined };
  const pack = parsed.pack;
  const issues: Issue[] = [];
  if (pack.lang !== 'de') issues.push({ file, path: 'lang', message: '這是德文的檢查，lang 要是 de' });

  for (const type of PRIVATE_TYPES) {
    const prefix = PRIVATE_ID_PREFIX[type];
    const legacy = DE_LEGACY_PRIVATE_IDS[type];
    (pack.items[type] ?? []).forEach((item, i) => {
      const path = `items.${type}.${i}`;
      if (!new RegExp(`^${prefix}\\d+$`).test(item.id) && legacy?.test(item.id) !== true) {
        issues.push({
          file,
          id: item.id,
          path: `${path}.id`,
          message: `不公開的${type === 'sentence' ? '句子' : type === 'text' ? '文章' : '字'}，id 要以 ${prefix} 開頭${
            legacy ? '（舊的那一批維持原本的 id）' : ''
          }`,
        });
      }
      if (item.order < PRIVATE_ORDER_START) {
        issues.push({ file, id: item.id, path: `${path}.order`, message: `不公開內容的 order 要在 ${PRIVATE_ORDER_START} 以上，公開的才不會撞到` });
      }
    });
  }

  // 不公開的文章一律只放清單；要排進今天的路，就列在 week（第 14 節第 25 點）。
  for (const text of pack.items.text ?? []) {
    if (text.listOnly !== true) {
      issues.push({ file, id: text.id, path: 'listOnly', message: '不公開的文章要寫 "listOnly": true；要當這週的對話就把 id 列在 week' });
    }
  }

  // 合起來跑和公開內容同一套檢查。核心集照原樣接起來（不公開的在前），重複和超過上限才看得出來。
  const privateTextIds = new Set((pack.items.text ?? []).map((t) => t.id));
  const merged: Record<string, unknown> = { ...publicFiles };
  for (const type of PRIVATE_TYPES) {
    const name = DE_PRIVATE_FILE[type];
    merged[name] = [...asArray(publicFiles[name]), ...(pack.items[type] ?? [])];
  }
  const core = pack.core ?? [];
  if (core.length > 0) {
    const publicPack = publicFiles.pack as { core?: { limit: number; ids: string[] } } | undefined;
    if (!publicPack?.core) {
      issues.push({ file, path: 'core', message: '公開的 pack.json 沒有核心集，這一包不能自己帶核心名單' });
    } else {
      merged.pack = { ...publicPack, core: { ...publicPack.core, ids: [...core, ...publicPack.core.ids] } };
    }
  }
  const result = validateDe(merged, { lenientTexts: privateTextIds, privateIds: true });
  issues.push(...result.issues);

  // 這週的對話：每一個都要是內容裡有的文章。
  const textIds = new Set(asArray(merged.texts).map((t) => (t as { id?: unknown }).id));
  const seenWeek = new Set<string>();
  (pack.week ?? []).forEach((id, i) => {
    if (!textIds.has(id)) issues.push({ file, path: `week.${i}`, message: `${id} 不是內容裡的文章` });
    if (seenWeek.has(id)) issues.push({ file, path: `week.${i}`, message: `${id} 重複` });
    seenWeek.add(id);
  });

  return { issues, warnings: result.warnings, pack };
}
