import { describe, expect, it } from 'vitest';
import { buildGlossIndex, glossKey, lineWords, lookupWord, tokenizeLine, type LexEntry } from './gloss';

const ENTRIES: LexEntry[] = [
  { itemId: 'n001', type: 'noun', lemma: 'der Tisch', zh: '桌子', forms: [{ form: 'Tisch' }, { form: 'Tische', info: '複數' }] },
  { itemId: 'n004', type: 'noun', lemma: 'das Essen', zh: '食物', forms: [{ form: 'Essen' }] },
  { itemId: 'n006', type: 'noun', lemma: 'die U-Bahn', zh: '地鐵', forms: [{ form: 'U-Bahn' }] },
  { itemId: 'v015', type: 'verb', lemma: 'essen', zh: '吃', forms: [{ form: 'essen', info: '原形' }, { form: 'isst', info: 'du、er' }] },
  {
    itemId: 'v020',
    type: 'verb',
    lemma: 'einsteigen',
    zh: '上車',
    forms: [
      { form: 'einsteigen', info: '原形' },
      { form: 'steige', requires: 'ein', info: 'ich' },
      { form: 'ein', requires: 'steige', info: 'ich' },
      { form: 'einsteige', info: 'ich' },
    ],
  },
  { itemId: 'v030', type: 'verb', lemma: 'steigen', zh: '爬、上升', forms: [{ form: 'steige', info: 'ich' }] },
];

const index = buildGlossIndex(ENTRIES);
const ids = (word: string, line: string) => lookupWord(index, word, line).map((h) => h.itemId);

describe('tokenizeLine：把一行切成可以點的字', () => {
  it('字和標點、空白分開；接起來等於原本那一行', () => {
    const line = 'Hallo! Ich heiße Paco, und du?';
    const tokens = tokenizeLine(line);
    expect(tokens.filter((t) => t.word).map((t) => t.text)).toEqual(['Hallo', 'Ich', 'heiße', 'Paco', 'und', 'du']);
    expect(tokens.map((t) => t.text).join('')).toBe(line);
  });

  it('連字號和撇號留在字裡面：U-Bahn、geht\'s', () => {
    expect(lineWords("Wie geht's? Ich nehme die U-Bahn.")).toEqual(['wie', "geht's", 'ich', 'nehme', 'die', 'u-bahn']);
  });

  it('字尾的連字號不算字的一部分：zwei- bis dreimal', () => {
    expect(tokenizeLine('zwei- bis dreimal').filter((t) => t.word).map((t) => t.text)).toEqual(['zwei', 'bis', 'dreimal']);
  });

  it('數字也算一個字；變音符和 ß 不會把字切開', () => {
    expect(lineWords('Der Tisch kostet 1478 Euro. Schön, groß, Äpfel.')).toEqual(['der', 'tisch', 'kostet', '1478', 'euro', 'schön', 'groß', 'äpfel']);
  });

  it('空的一行', () => {
    expect(tokenizeLine('')).toEqual([]);
    expect(tokenizeLine('…')).toEqual([{ text: '…', word: false }]);
  });
});

describe('lookupWord：查題庫', () => {
  it('對得到的字帶出原形和中文', () => {
    expect(lookupWord(index, 'Tisch', 'Der Tisch ist schön.')).toEqual([{ itemId: 'n001', type: 'noun', lemma: 'der Tisch', zh: '桌子' }]);
  });

  it('變化過的字形也對得到，並說明是哪一種', () => {
    expect(lookupWord(index, 'Tische', 'Sie hat zwei Tische.')).toEqual([{ itemId: 'n001', type: 'noun', lemma: 'der Tisch', zh: '桌子', info: '複數' }]);
    expect(lookupWord(index, 'isst', 'Er isst Brot.')[0]).toMatchObject({ lemma: 'essen', info: 'du、er' });
  });

  it('不分大小寫（句首的動詞是大寫）；拆開的變音符也對得到', () => {
    expect(ids('Isst', 'Isst du Brot?')).toEqual(['v015']);
    expect(ids('tisch', 'tisch')).toEqual(['n001']);
    expect(glossKey('Stu\u0308hle')).toBe(glossKey('Stühle'));
  });

  it('一個字對到不只一個項目就全部列出（Essen 和 essen）', () => {
    expect(ids('Essen', 'Wir essen. Das Essen ist gut.').sort()).toEqual(['n004', 'v015']);
  });

  it('可分動詞：同一行裡也有前綴才算；另一半也在的排前面', () => {
    expect(ids('steige', 'Ich steige jetzt in die U-Bahn ein.')).toEqual(['v020', 'v030']);
    expect(ids('steige', 'Ich steige auf den Berg.')).toEqual(['v030']);
  });

  it('可分動詞：點句尾的前綴也查得到，但動詞不在就不算', () => {
    expect(ids('ein', 'Ich steige jetzt ein.')).toEqual(['v020']);
    expect(ids('ein', 'Das ist ein Tisch.')).toEqual([]);
  });

  it('可分動詞在子句裡不拆（einsteige）也查得到', () => {
    expect(ids('einsteige', 'weil ich jetzt einsteige')).toEqual(['v020']);
  });

  it('有連字號的字整個查', () => {
    expect(ids('U-Bahn', 'Ich nehme die U-Bahn.')).toEqual(['n006']);
  });

  it('題庫裡沒有的字：什麼都沒有（畫面就只顯示整句中文與備註）', () => {
    expect(lookupWord(index, 'schön', 'Der Tisch ist schön.')).toEqual([]);
    expect(lookupWord(index, '', '')).toEqual([]);
  });

  it('同一個項目只回一次', () => {
    const twice: LexEntry[] = [{ itemId: 'v001', type: 'verb', lemma: 'sein', zh: '是', forms: [{ form: 'sind', info: 'wir' }, { form: 'sind', info: 'sie' }] }];
    expect(lookupWord(buildGlossIndex(twice), 'sind', 'Wir sind müde.')).toHaveLength(1);
  });

  it('含空白的字形不收（一次只查一個字）', () => {
    const odd: LexEntry[] = [{ itemId: 'x1', type: 'noun', lemma: 'x', zh: 'x', forms: [{ form: 'zu Hause' }, { form: '' }] }];
    expect(buildGlossIndex(odd).size).toBe(0);
  });
});
