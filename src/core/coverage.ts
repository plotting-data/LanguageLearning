import { glossKey, lookupAt, lookupParts, tokenizeLine, type GlossIndex, type TextToken } from './gloss';
import type { Day } from './types';

// 可理解度：一篇文章裡的字，有多少落在「已會字集」裡。全是純函式，日期由呼叫端傳進來。
// 對回 LEARNING.md 的「可理解輸入」。只用來在文章清單標三級，不當門檻、不拿來挑今天這一篇。
//
// 一個字先對到詞條，用的是點字註解的同一份索引（src/core/gloss.ts）：
//
//   對得到詞條（基礎字表、題庫的名詞動詞）：一開始算會。點過註解之後算不會，
//     直到之後又讀到它而沒有點。題庫那一題的狀態是「弱」時也算不會。
//   對不到（文章帶進來的新字）：一開始算不會。在兩個不同的日子讀到、都沒點，才算會。
//
// 「讀到」＝含這個字的任何一篇有讀的紀錄（core/reading.ts 的 readDays），而且那一天在最後一次點它之後。
// 人名、地名和阿拉伯數字不算。

/** 點字紀錄存在 packState：一個語言一筆。 */
export const GLOSS_LOG_KIND = 'gloss';
export const GLOSS_LOG_ID = 'main';

/** 點字紀錄：每個字最後一次點開註解是哪一天。鍵是 wordRefAt() 的 key。 */
export interface GlossLog {
  clicked: Record<string, Day>;
}

function isDayLike(value: unknown): value is Day {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** 存著的值不一定是對的形狀（匯入檔、舊版）：只留看得懂的。 */
export function readGlossLog(value: unknown): GlossLog {
  const raw = (value as { clicked?: unknown } | null | undefined)?.clicked;
  const clicked: Record<string, Day> = {};
  if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, day] of Object.entries(raw as Record<string, unknown>)) {
      if (key !== '' && isDayLike(day)) clicked[key] = day;
    }
  }
  return { clicked };
}

/** 記一次點字。同一個字只留較晚的那一天；沒有變就回傳原本那一份。 */
export function addGlossClick(log: GlossLog, key: string, day: Day): GlossLog {
  const have = log.clicked[key];
  if (key === '' || (have !== undefined && have >= day)) return log;
  return { clicked: { ...log.clicked, [key]: day } };
}

/** 合併兩份點字紀錄：每個字取較晚的那一天。 */
export function mergeGlossLogs(a: GlossLog, b: GlossLog): GlossLog {
  const clicked: Record<string, Day> = { ...a.clicked };
  for (const [key, day] of Object.entries(b.clicked)) {
    const mine = clicked[key];
    if (mine === undefined || day > mine) clicked[key] = day;
  }
  return { clicked };
}

export interface WordRef {
  /** 這個字是誰：對得到詞條就是第一個詞條的 id；對不到是「~」加字形。 */
  key: string;
  /** 對得到詞條。 */
  matched: boolean;
  /** 不算進可理解度：人名、地名、阿拉伯數字。 */
  skip: boolean;
}

/** 對不到詞條的字用的鍵。內容的 id 不會有「~」，所以不會撞。 */
export function formKey(word: string): string {
  return `~${glossKey(word)}`;
}

/** 一行裡第 at 個 token 是哪個字。不是字就沒有。 */
export function wordRefAt(index: GlossIndex, tokens: readonly TextToken[], at: number): WordRef | undefined {
  const token = tokens[at];
  if (token === undefined || !token.word) return undefined;
  // 沒有任何字母的是數字（7、50）。
  if (!/\p{L}/u.test(token.text)) return { key: formKey(token.text), matched: false, skip: true };
  // 拆開查的字（法文的 j'ai、l'ami）：每一段都對得到才算對到；
  // 它算是誰，看第一段不是縮寫的那一段（j'ai 算 avoir，l'ami 算 ami）。
  const parts = lookupParts(index, tokens, at);
  if (parts !== undefined) {
    const main = (parts.find((part) => !part.elided) ?? parts[0])?.hits[0];
    if (main === undefined || parts.some((part) => part.hits.length === 0)) return { key: formKey(token.text), matched: false, skip: false };
    return { key: main.itemId, matched: true, skip: main.proper === true };
  }
  const first = lookupAt(index, tokens, at)[0];
  if (first === undefined) return { key: formKey(token.text), matched: false, skip: false };
  return { key: first.itemId, matched: true, skip: first.proper === true };
}

export type CoverageLevel = 'easy' | 'some' | 'hard';

/** 級距（百分比）：到 easy 是「好讀」，到 some 是「有一點新」，再低是「偏難」。 */
export interface CoverageLevels {
  easy: number;
  some: number;
}

/** pack.json 沒寫 coverage 時用這個。 */
export const DEFAULT_COVERAGE_LEVELS: CoverageLevels = { easy: 95, some: 85 };

/** 文章帶進來的新字要在幾個不同的日子讀到（都沒點）才算會。 */
export const NEW_WORD_READS = 2;

export interface CoverageText {
  id: string;
  lines: readonly { text: string }[];
}

export interface CoverageInput {
  index: GlossIndex;
  texts: readonly CoverageText[];
  /** 每一篇讀過的日子（core/reading.ts 的 readDays）。沒讀過的不用給。 */
  readDays: ReadonlyMap<string, readonly Day[]>;
  /** 點字紀錄。 */
  clicked: Readonly<Record<string, Day>>;
  /** 狀態是「弱」的題庫項目。 */
  weak: ReadonlySet<string>;
  levels?: CoverageLevels | undefined;
}

export interface TextCoverage {
  /** 算進去的字數（每出現一次算一次；不含人名、地名、數字）。 */
  total: number;
  /** 其中落在已會字集裡的。 */
  known: number;
  level: CoverageLevel;
  /** 還不會的字，不重複，照出現的順序，寫法照文章裡第一次出現的樣子。 */
  newWords: string[];
}

export function coverageLevel(known: number, total: number, levels: CoverageLevels = DEFAULT_COVERAGE_LEVELS): CoverageLevel {
  if (total === 0) return 'easy';
  // 用乘的比，不用除的：95% 剛好在線上時不會被浮點數誤差推到另一邊。
  if (known * 100 >= levels.easy * total) return 'easy';
  if (known * 100 >= levels.some * total) return 'some';
  return 'hard';
}

/** 每一篇的可理解度。鍵是文章的 id。 */
export function coverageOf(input: CoverageInput): Map<string, TextCoverage> {
  // 每一篇算進去的字。
  const refsOf = new Map<string, { key: string; matched: boolean; surface: string }[]>();
  /** 這個字出現在哪幾篇。 */
  const textsOf = new Map<string, Set<string>>();
  for (const text of input.texts) {
    const refs: { key: string; matched: boolean; surface: string }[] = [];
    for (const line of text.lines) {
      const tokens = tokenizeLine(line.text);
      tokens.forEach((token, at) => {
        const ref = wordRefAt(input.index, tokens, at);
        if (!ref || ref.skip) return;
        refs.push({ key: ref.key, matched: ref.matched, surface: token.text });
        const where = textsOf.get(ref.key);
        if (where) where.add(text.id);
        else textsOf.set(ref.key, new Set([text.id]));
      });
    }
    refsOf.set(text.id, refs);
  }

  const knownCache = new Map<string, boolean>();
  const isKnown = (key: string, matched: boolean): boolean => {
    const cached = knownCache.get(key);
    if (cached !== undefined) return cached;
    const clickedOn = input.clicked[key];
    // 最後一次點它之後，在幾個不同的日子讀到。
    const days = new Set<Day>();
    for (const textId of textsOf.get(key) ?? []) {
      for (const day of input.readDays.get(textId) ?? []) {
        if (clickedOn === undefined || day > clickedOn) days.add(day);
      }
    }
    let known: boolean;
    if (!matched) known = days.size >= NEW_WORD_READS;
    else if (input.weak.has(key)) known = false;
    else known = clickedOn === undefined || days.size >= 1;
    knownCache.set(key, known);
    return known;
  };

  const out = new Map<string, TextCoverage>();
  for (const text of input.texts) {
    const refs = refsOf.get(text.id) ?? [];
    let known = 0;
    const newWords: string[] = [];
    const listed = new Set<string>();
    for (const ref of refs) {
      if (isKnown(ref.key, ref.matched)) {
        known += 1;
        continue;
      }
      if (listed.has(ref.key)) continue;
      listed.add(ref.key);
      newWords.push(ref.surface);
    }
    out.set(text.id, { total: refs.length, known, level: coverageLevel(known, refs.length, input.levels), newWords });
  }
  return out;
}

/** 一篇文章的字數：每出現一次算一次；數字不算，人名地名算。內容檢查用。 */
export function countWords(lines: readonly { text: string }[]): number {
  let n = 0;
  for (const line of lines) {
    for (const token of tokenizeLine(line.text)) if (token.word && /\p{L}/u.test(token.text)) n += 1;
  }
  return n;
}

/** 一篇文章裡對不到詞條的字（不重複，照出現的順序）：這一篇帶進來的新字。內容檢查用。 */
export function unmatchedWords(index: GlossIndex, lines: readonly { text: string }[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of lines) {
    const tokens = tokenizeLine(line.text);
    tokens.forEach((token, at) => {
      const ref = wordRefAt(index, tokens, at);
      if (!ref || ref.skip || ref.matched || seen.has(ref.key)) return;
      seen.add(ref.key);
      out.push(token.text);
    });
  }
  return out;
}
