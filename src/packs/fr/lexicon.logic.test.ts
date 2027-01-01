import { describe, expect, it } from 'vitest';
import type { Word } from '../../content/schema/shared';
import { wordRefAt } from '../../core/coverage';
import { buildGlossIndex, lookupAt, tokenizeLine } from '../../core/gloss';
import type { ItemBase } from '../../core/types';
import { ELISIONS, FR_GLOSS_RULES, frLexicon } from './lexicon.logic';

// 法文的詞條：字表的字會以哪些字形出現，特別是母音前的縮寫。字表是編的小份假資料。

function word(n: number, text: string, pos: Word['pos'], zh: string, extra: Partial<Word> = {}): Word {
  return { id: `wd${String(n).padStart(3, '0')}`, type: 'word', text, zh, pos, order: n, addedOn: '2027-01-01', rev: 1, ...extra };
}

const WORDS: Word[] = [
  word(1, 'je', 'pron', '我'),
  word(2, 'tu', 'pron', '你'),
  word(3, 'te', 'pron', '你（受詞）'),
  word(4, 'le', 'art', '定冠詞', { forms: ['la', 'les'] }),
  word(5, 'ne', 'part', '否定的前半'),
  word(6, 'que', 'conj', '（連接句子）'),
  word(7, 'avoir', 'verb', '有', { forms: ['ai', 'as', 'a'] }),
  word(8, 'être', 'verb', '是', { forms: ['suis', 'es', 'est'] }),
  word(9, 'café', 'noun', '咖啡', { lemma: 'le café' }),
  word(10, 'hôtel', 'noun', '飯店', { lemma: "l'hôtel", alike: 'hotel', note: 'h 不發音。' }),
  word(11, 'Léa', 'name', '人名'),
  word(12, 'inquiéter', 'verb', '擔心', { forms: ['inquiète'], lemma: "s'inquiéter" }),
  word(13, 'pas', 'part', '不'),
];

const entries = frLexicon((type) => (type === 'word' ? (WORDS as unknown as ItemBase[]) : []));
const index = buildGlossIndex(entries, FR_GLOSS_RULES);
const entry = (id: string) => entries.find((e) => e.itemId === id);

function hits(line: string, word: string) {
  const tokens = tokenizeLine(line);
  const at = tokens.findIndex((t) => t.word && t.text === word);
  return lookupAt(index, tokens, at);
}

describe('法文的詞條', () => {
  it('法文要拆開查', () => {
    expect(FR_GLOSS_RULES).toEqual({ split: true });
  });

  it('字表的字本身、forms 寫的字形都查得到', () => {
    expect(entry('wd007')?.forms.map((f) => f.form)).toEqual(['avoir', 'ai', 'as', 'a']);
    expect(hits('Tu as un café.', 'as')).toEqual([{ itemId: 'wd007', type: 'word', lemma: 'avoir', zh: '有', info: '變化形' }]);
  });

  it('會縮寫的字自動加上母音前的字形，不用在字表裡另外寫', () => {
    expect(entry('wd001')?.forms).toEqual([{ form: 'je' }, { form: "j'", info: '母音前的縮寫' }]);
    expect(entry('wd005')?.forms.map((f) => f.form)).toEqual(['ne', "n'"]);
    expect(entry('wd006')?.forms.map((f) => f.form)).toEqual(['que', "qu'"]);
    // le 和它的 forms 裡的 la 都縮成 l'，只加一次。
    expect(entry('wd004')?.forms.map((f) => f.form)).toEqual(['le', 'la', 'les', "l'"]);
    // 不會縮寫的字不加。
    expect(entry('wd009')?.forms).toEqual([{ form: 'café' }]);
  });

  it("口語的 t'：tu 和 te 都會縮成它，兩個都列出來", () => {
    expect(ELISIONS.tu).toBe("t'");
    expect(hits("T'as un café ?", "T'as").map((h) => `${h.part}:${h.lemma}`)).toEqual(["T':tu", "T':te", 'as:avoir']);
  });

  it("縮寫的句子查得到：j'ai、n'est、qu'est", () => {
    expect(hits("J'ai un café.", "J'ai").map((h) => h.lemma)).toEqual(['je', 'avoir']);
    expect(hits("Ce n'est pas le café.", "n'est").map((h) => h.lemma)).toEqual(['ne', 'être']);
    expect(hits("Qu'est le café ?", "Qu'est").map((h) => h.lemma)).toEqual(['que', 'être']);
  });

  it('註解上顯示的原形：有寫 lemma 就用它，沒寫用 text', () => {
    expect(entry('wd009')?.lemma).toBe('le café');
    expect(entry('wd012')?.lemma).toBe("s'inquiéter");
    expect(entry('wd001')?.lemma).toBe('je');
  });

  it('和英文長得像的字、補充說明：帶到註解上', () => {
    expect(hits("C'est l'hôtel.", "l'hôtel")).toEqual([
      { itemId: 'wd004', type: 'word', lemma: 'le', zh: '定冠詞', info: '母音前的縮寫', part: "l'" },
      { itemId: 'wd010', type: 'word', lemma: "l'hôtel", zh: '飯店', alike: 'hotel', note: 'h 不發音。', part: 'hôtel' },
    ]);
  });

  it('人名查得到，但標成人名', () => {
    expect(entry('wd011')?.proper).toBe(true);
    const tokens = tokenizeLine("T'inquiète pas, Léa !");
    expect(wordRefAt(index, tokens, tokens.findIndex((t) => t.text === 'Léa'))).toEqual({ key: 'wd011', matched: true, skip: true });
    // t'inquiète 算是 inquiéter 這個字。
    expect(wordRefAt(index, tokens, tokens.findIndex((t) => t.text === "T'inquiète"))).toEqual({ key: 'wd012', matched: true, skip: false });
  });

  it('只讀字表：別的型態不管', () => {
    expect(frLexicon(() => [])).toEqual([]);
  });
});
