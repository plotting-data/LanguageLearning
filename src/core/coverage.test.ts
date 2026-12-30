import { describe, expect, it } from 'vitest';
import {
  DEFAULT_COVERAGE_LEVELS,
  addGlossClick,
  countWords,
  coverageLevel,
  coverageOf,
  formKey,
  mergeGlossLogs,
  readGlossLog,
  unmatchedWords,
  wordRefAt,
  type CoverageInput,
} from './coverage';
import { buildGlossIndex, tokenizeLine, type LexEntry } from './gloss';
import type { Day } from './types';

const ENTRIES: LexEntry[] = [
  { itemId: 'wd01', type: 'word', lemma: 'ich', zh: '我', forms: [{ form: 'ich' }] },
  { itemId: 'wd02', type: 'word', lemma: 'der', zh: '定冠詞', forms: [{ form: 'der' }, { form: 'die' }, { form: 'das' }] },
  { itemId: 'wd03', type: 'word', lemma: 'schön', zh: '美', forms: [{ form: 'schön' }] },
  { itemId: 'wd04', type: 'word', lemma: 'Lena', zh: '人名', forms: [{ form: 'Lena' }], proper: true },
  { itemId: 'wd05', type: 'word', lemma: 'und', zh: '和', forms: [{ form: 'und' }] },
  { itemId: 'n001', type: 'noun', lemma: 'der Tisch', zh: '桌子', forms: [{ form: 'Tisch' }, { form: 'Tische', info: '複數' }] },
  { itemId: 'v001', type: 'verb', lemma: 'sein', zh: '是', forms: [{ form: 'ist', info: 'er' }, { form: 'sind', info: 'wir、sie' }] },
  { itemId: 'v002', type: 'verb', lemma: 'kosten', zh: '要價', forms: [{ form: 'kostet', info: 'er' }] },
];
const index = buildGlossIndex(ENTRIES);

const text = (id: string, ...lines: string[]) => ({ id, lines: lines.map((line) => ({ text: line })) });

function run(over: Partial<CoverageInput> & Pick<CoverageInput, 'texts'>) {
  return coverageOf({ index, readDays: new Map(), clicked: {}, weak: new Set(), ...over });
}
const days = (entries: Record<string, Day[]>) => new Map(Object.entries(entries));

describe('點字紀錄', () => {
  it('readGlossLog：只留看得懂的；壞掉的值當成空的', () => {
    expect(readGlossLog(undefined)).toEqual({ clicked: {} });
    expect(readGlossLog({ clicked: 'x' })).toEqual({ clicked: {} });
    expect(readGlossLog({ clicked: ['2026-12-30'] })).toEqual({ clicked: {} });
    expect(readGlossLog({ clicked: { n001: '2026-12-30', '~wetter': '2026-12-31', bad: 'gestern', '': '2026-12-30', n002: 5 } })).toEqual({
      clicked: { n001: '2026-12-30', '~wetter': '2026-12-31' },
    });
  });

  it('addGlossClick：記下哪一天；同一個字只留較晚的那一天，沒有變就回傳原本那一份', () => {
    const empty = { clicked: {} };
    const once = addGlossClick(empty, 'n001', '2026-12-30');
    expect(once).toEqual({ clicked: { n001: '2026-12-30' } });
    expect(empty).toEqual({ clicked: {} });
    expect(addGlossClick(once, 'n001', '2026-12-30')).toBe(once);
    expect(addGlossClick(once, 'n001', '2026-12-29')).toBe(once);
    expect(addGlossClick(once, 'n001', '2026-12-31')).toEqual({ clicked: { n001: '2026-12-31' } });
    expect(addGlossClick(once, '', '2026-12-31')).toBe(once);
  });

  it('mergeGlossLogs：每個字取較晚的那一天；順序不影響結果', () => {
    const phone = { clicked: { n001: '2026-12-30', '~wetter': '2026-12-28' } };
    const laptop = { clicked: { n001: '2026-12-29', wd03: '2026-12-31' } };
    const merged = { clicked: { n001: '2026-12-30', '~wetter': '2026-12-28', wd03: '2026-12-31' } };
    expect(mergeGlossLogs(phone, laptop)).toEqual(merged);
    expect(mergeGlossLogs(laptop, phone)).toEqual(merged);
    expect(mergeGlossLogs(merged, laptop)).toEqual(merged);
  });
});

describe('wordRefAt：這個字在可理解度裡是誰', () => {
  const ref = (line: string, word: string) => {
    const tokens = tokenizeLine(line);
    return wordRefAt(index, tokens, tokens.findIndex((t) => t.word && t.text === word));
  };

  it('對得到詞條：鍵是詞條的 id，所以同一個字的不同字形算同一個', () => {
    expect(ref('Der Tisch ist schön.', 'Tisch')).toEqual({ key: 'n001', matched: true, skip: false });
    expect(ref('Zwei Tische sind schön.', 'Tische')).toEqual({ key: 'n001', matched: true, skip: false });
  });

  it('對不到：鍵是「~」加字形（不分大小寫）', () => {
    expect(ref('Das Wetter ist schön.', 'Wetter')).toEqual({ key: '~wetter', matched: false, skip: false });
    expect(formKey('Wetter')).toBe('~wetter');
  });

  it('人名、地名和阿拉伯數字不算', () => {
    expect(ref('Hallo Lena!', 'Lena')).toEqual({ key: 'wd04', matched: true, skip: true });
    expect(ref('Der Tisch kostet 50 Euro.', '50')?.skip).toBe(true);
    // 寫成字的數字是字，照樣算。
    expect(ref('Der Tisch kostet fünfzig Euro.', 'fünfzig')).toEqual({ key: '~fünfzig', matched: false, skip: false });
  });

  it('不是字的位置沒有', () => {
    const tokens = tokenizeLine('Der Tisch.');
    expect(wordRefAt(index, tokens, 1)).toBeUndefined();
    expect(wordRefAt(index, tokens, 99)).toBeUndefined();
  });
});

describe('coverageLevel：三級', () => {
  it('95 以上好讀、85 以上有一點新、再低偏難；剛好在線上算比較好讀的那一級', () => {
    expect(DEFAULT_COVERAGE_LEVELS).toEqual({ easy: 95, some: 85 });
    expect(coverageLevel(100, 100)).toBe('easy');
    expect(coverageLevel(95, 100)).toBe('easy');
    expect(coverageLevel(19, 20)).toBe('easy');
    expect(coverageLevel(94, 100)).toBe('some');
    expect(coverageLevel(85, 100)).toBe('some');
    expect(coverageLevel(17, 20)).toBe('some');
    expect(coverageLevel(84, 100)).toBe('hard');
    expect(coverageLevel(0, 3)).toBe('hard');
  });

  it('沒有可以算的字就是好讀；級距可以換', () => {
    expect(coverageLevel(0, 0)).toBe('easy');
    expect(coverageLevel(90, 100, { easy: 90, some: 50 })).toBe('easy');
    expect(coverageLevel(60, 100, { easy: 90, some: 50 })).toBe('some');
  });
});

describe('coverageOf：每一篇的可理解度', () => {
  const A = text('a', 'Der Tisch ist schön.', 'Das Wetter ist schön.');

  it('一開始什麼紀錄都沒有：字表和題庫的字算會，對不到的算新字', () => {
    const a = run({ texts: [A] }).get('a');
    // Der Tisch ist schön Das Wetter ist schön：8 個字，只有 Wetter 不會。
    expect(a).toEqual({ total: 8, known: 7, level: 'some', newWords: ['Wetter'] });
  });

  it('人名和數字不算進分母，也不算新字', () => {
    const b = run({ texts: [text('b', 'Lena und ich.', 'Der Tisch kostet 50.')] }).get('b');
    expect(b).toEqual({ total: 5, known: 5, level: 'easy', newWords: [] });
  });

  it('同一個新字出現幾次，分子每次都扣，新字只列一次；順序照出現的先後', () => {
    const c = run({ texts: [text('c', 'Kilo und Stück.', 'Ein Kilo, ein Stück, ein Kilo.')] }).get('c');
    expect(c?.newWords).toEqual(['Kilo', 'Stück', 'Ein']);
    expect(c).toMatchObject({ total: 9, known: 1 });
  });

  it('點過註解的字算不會，直到之後又讀到它（點的同一天讀完不算）', () => {
    const clicked = { n001: '2026-12-30' };
    expect(run({ texts: [A], clicked }).get('a')?.newWords).toEqual(['Tisch', 'Wetter']);
    expect(run({ texts: [A], clicked, readDays: days({ a: ['2026-12-30'] }) }).get('a')?.newWords).toEqual(['Tisch', 'Wetter']);
    expect(run({ texts: [A], clicked, readDays: days({ a: ['2026-12-29'] }) }).get('a')?.newWords).toEqual(['Tisch', 'Wetter']);
    expect(run({ texts: [A], clicked, readDays: days({ a: ['2026-12-31'] }) }).get('a')?.newWords).toEqual(['Wetter']);
  });

  it('點的是變化形，原形也跟著算不會（同一個詞條）', () => {
    const texts = [text('p', 'Zwei Tische.'), text('q', 'Der Tisch.')];
    const out = run({ texts, clicked: { n001: '2026-12-30' } });
    expect(out.get('p')?.newWords).toEqual(['Zwei', 'Tische']);
    expect(out.get('q')?.newWords).toEqual(['Tisch']);
  });

  it('題庫那一題是弱的：算不會，讀過也一樣；答對（不再是弱）就回來', () => {
    const weak = new Set(['n001']);
    expect(run({ texts: [A], weak }).get('a')?.newWords).toEqual(['Tisch', 'Wetter']);
    expect(run({ texts: [A], weak, readDays: days({ a: ['2026-12-30', '2026-12-31'] }) }).get('a')?.newWords).toEqual(['Tisch']);
    expect(run({ texts: [A], weak: new Set(), readDays: days({ a: ['2026-12-30', '2026-12-31'] }) }).get('a')?.newWords).toEqual([]);
  });

  it('文章帶進來的新字：在兩個不同的日子讀到、都沒點，才算會', () => {
    expect(run({ texts: [A], readDays: days({ a: ['2026-12-30'] }) }).get('a')?.newWords).toEqual(['Wetter']);
    const twice = run({ texts: [A], readDays: days({ a: ['2026-12-30', '2026-12-31'] }) }).get('a');
    expect(twice).toEqual({ total: 8, known: 8, level: 'easy', newWords: [] });
  });

  it('新字被點過：要在點的那天之後再讀到兩個不同的日子', () => {
    const clicked = { '~wetter': '2026-12-30' };
    expect(run({ texts: [A], clicked, readDays: days({ a: ['2026-12-29', '2026-12-30', '2026-12-31'] }) }).get('a')?.newWords).toEqual(['Wetter']);
    expect(run({ texts: [A], clicked, readDays: days({ a: ['2026-12-31', '2027-01-02'] }) }).get('a')?.newWords).toEqual([]);
  });

  it('在別篇讀到同一個字也算；兩篇同一天讀只算一天', () => {
    const B = text('b', 'Das Wetter ist schön.');
    const C = text('c', 'Der Tisch und das Wetter.');
    const sameDay = run({ texts: [B, C], readDays: days({ b: ['2026-12-30'], c: ['2026-12-30'] }) });
    expect(sameDay.get('b')?.newWords).toEqual(['Wetter']);
    const twoDays = run({ texts: [B, C], readDays: days({ b: ['2026-12-30'], c: ['2026-12-31'] }) });
    expect(twoDays.get('b')?.newWords).toEqual([]);
    expect(twoDays.get('c')?.newWords).toEqual([]);
  });

  it('只讀過別篇、那一篇沒有這個字：不算讀到它', () => {
    const B = text('b', 'Das Wetter ist schön.');
    const D = text('d', 'Der Tisch ist schön.');
    const out = run({ texts: [B, D], readDays: days({ d: ['2026-12-30', '2026-12-31'] }) });
    expect(out.get('b')?.newWords).toEqual(['Wetter']);
  });

  it('級距用語言包給的；沒有字的文章是好讀', () => {
    expect(run({ texts: [A], levels: { easy: 80, some: 50 } }).get('a')?.level).toBe('easy');
    expect(run({ texts: [text('e', '…')] }).get('e')).toEqual({ total: 0, known: 0, level: 'easy', newWords: [] });
  });

  it('每一篇都有結果，鍵是文章的 id', () => {
    const out = run({ texts: [A, text('z', 'Ich.')] });
    expect([...out.keys()]).toEqual(['a', 'z']);
  });
});

describe('內容檢查用的兩個數', () => {
  it('countWords：每出現一次算一次；數字不算，人名算', () => {
    expect(countWords([{ text: 'Der Tisch kostet 50 Euro.' }, { text: 'Hallo Lena!' }])).toBe(6);
    expect(countWords([])).toBe(0);
  });

  it('unmatchedWords：對不到詞條的字，不重複，照出現的順序；人名和數字不算', () => {
    expect(unmatchedWords(index, [{ text: 'Das Wetter ist schön, Lena.' }, { text: 'Ein Kilo kostet 2 Euro. Das Wetter!' }])).toEqual(['Wetter', 'Ein', 'Kilo', 'Euro']);
    expect(unmatchedWords(index, [{ text: 'Der Tisch ist schön.' }])).toEqual([]);
  });
});
