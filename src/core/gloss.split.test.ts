import { describe, expect, it } from 'vitest';
import { countWords, unmatchedWords, wordRefAt } from './coverage';
import { buildGlossIndex, lookupAt, lookupParts, splitWord, tokenizeLine, type LexEntry } from './gloss';

// 整個字對不到時拆開查（GlossRules.split）：法文的 j'ai、l'ami、qu'est-ce、dis-moi。
// 詞條是編的；縮寫的字形（j'、l'…）在真的語言包裡由 lexicon 自己加。

const ENTRIES: LexEntry[] = [
  { itemId: 'wd001', type: 'word', lemma: 'je', zh: '我', forms: [{ form: 'je' }, { form: "j'", info: '母音前的縮寫' }] },
  { itemId: 'wd002', type: 'word', lemma: 'le', zh: '定冠詞', forms: [{ form: 'le' }, { form: 'la' }, { form: "l'", info: '母音前的縮寫' }] },
  { itemId: 'wd003', type: 'word', lemma: 'que', zh: '（連接句子）', forms: [{ form: 'que' }, { form: "qu'", info: '母音前的縮寫' }] },
  { itemId: 'wd004', type: 'word', lemma: 'avoir', zh: '有', forms: [{ form: 'avoir' }, { form: 'ai', info: '變化形' }, { form: 'a', info: '變化形' }] },
  { itemId: 'wd005', type: 'word', lemma: 'être', zh: '是', forms: [{ form: 'être' }, { form: 'est', info: '變化形' }] },
  { itemId: 'wd006', type: 'word', lemma: 'un ami／une amie', zh: '朋友', forms: [{ form: 'ami' }, { form: 'amie' }] },
  { itemId: 'wd007', type: 'word', lemma: "aujourd'hui", zh: '今天', forms: [{ form: "aujourd'hui" }] },
  { itemId: 'wd008', type: 'word', lemma: 'après-midi', zh: '下午', forms: [{ form: 'après-midi' }] },
  { itemId: 'wd009', type: 'word', lemma: 'dire', zh: '說', forms: [{ form: 'dire' }, { form: 'dis', info: '變化形' }] },
  { itemId: 'wd010', type: 'word', lemma: 'moi', zh: '我（強調）', forms: [{ form: 'moi' }] },
  { itemId: 'wd011', type: 'word', lemma: 'il', zh: '他', forms: [{ form: 'il' }] },
  { itemId: 'wd012', type: 'word', lemma: 'ce', zh: '這個', forms: [{ form: 'ce' }, { form: "c'", info: '母音前的縮寫' }] },
  { itemId: 'wd013', type: 'word', lemma: 'Léa', zh: '人名', forms: [{ form: 'Léa' }], proper: true },
  { itemId: 'wd014', type: 'word', lemma: 'le cinéma', zh: '電影院', forms: [{ form: 'cinéma' }], alike: 'cinema', note: '重音在最後。' },
];

const split = buildGlossIndex(ENTRIES, { split: true });
const whole = buildGlossIndex(ENTRIES);

function at(line: string, word: string): { tokens: ReturnType<typeof tokenizeLine>; index: number } {
  const tokens = tokenizeLine(line);
  return { tokens, index: tokens.findIndex((t) => t.word && t.text === word) };
}
const hitsOf = (line: string, word: string, index = split) => {
  const where = at(line, word);
  return lookupAt(index, where.tokens, where.index);
};

describe('splitWord：在撇號和連字號的地方拆開', () => {
  it('撇號留在前面那一段；連字號不留', () => {
    expect(splitWord("j'ai")).toEqual([
      { text: "j'", elided: true },
      { text: 'ai', elided: false },
    ]);
    expect(splitWord('dis-moi').map((p) => p.text)).toEqual(['dis', 'moi']);
    expect(splitWord("qu'est-ce").map((p) => p.text)).toEqual(["qu'", 'est', 'ce']);
    expect(splitWord('a-t-il').map((p) => p.text)).toEqual(['a', 't', 'il']);
  });

  it('彎的撇號也算', () => {
    expect(splitWord('j’ai').map((p) => p.text)).toEqual(['j’', 'ai']);
  });

  it('連字號連著的那一串本身是一個字，就不拆', () => {
    const keep = (piece: string) => piece === 'après-midi';
    expect(splitWord("l'après-midi", keep).map((p) => p.text)).toEqual(["l'", 'après-midi']);
    expect(splitWord("l'après-midi").map((p) => p.text)).toEqual(["l'", 'après', 'midi']);
  });

  it('沒有地方可以拆就是原本那一個', () => {
    expect(splitWord('bonjour')).toEqual([{ text: 'bonjour', elided: false }]);
  });
});

describe('拆開查', () => {
  it("j'ai：照順序列出每一段，標出說的是哪一段", () => {
    expect(hitsOf("J'ai un ami.", "J'ai")).toEqual([
      { itemId: 'wd001', type: 'word', lemma: 'je', zh: '我', info: '母音前的縮寫', part: "J'" },
      { itemId: 'wd004', type: 'word', lemma: 'avoir', zh: '有', info: '變化形', part: 'ai' },
    ]);
  });

  it("l'ami、dis-moi、qu'il 都查得到", () => {
    expect(hitsOf("C'est l'ami de Léa.", "l'ami").map((h) => h.lemma)).toEqual(['le', 'un ami／une amie']);
    expect(hitsOf('Dis-moi !', 'Dis-moi').map((h) => `${h.part}:${h.lemma}`)).toEqual(['Dis:dire', 'moi:moi']);
    expect(hitsOf("Est-ce qu'il a un ami ?", "qu'il").map((h) => h.lemma)).toEqual(['que', 'il']);
  });

  it('整個字就查得到的不拆：字表有收的 aujourd\'hui 是一筆，沒有 part', () => {
    const hits = hitsOf("Aujourd'hui, j'ai un ami.", "Aujourd'hui");
    expect(hits).toEqual([{ itemId: 'wd007', type: 'word', lemma: "aujourd'hui", zh: '今天' }]);
  });

  it("連字號連著的那一串本身是詞條：l'après-midi 是 l' 和 après-midi", () => {
    expect(hitsOf("L'après-midi, j'ai un ami.", "L'après-midi").map((h) => `${h.part}:${h.lemma}`)).toEqual(["L':le", 'après-midi:après-midi']);
  });

  it('彎的撇號當成直的查', () => {
    expect(hitsOf('J’ai un ami.', 'J’ai').map((h) => h.lemma)).toEqual(['je', 'avoir']);
  });

  it('彎的撇號：字表收了整個字的照樣是一筆；拆開的每一段寫成直的', () => {
    // 整個字先查的那一步也要換成直的，不然字表有的 aujourd'hui 會被拆開、兩段都對不到。
    expect(hitsOf('Aujourd’hui, j’ai un ami.', 'Aujourd’hui')).toEqual([{ itemId: 'wd007', type: 'word', lemma: "aujourd'hui", zh: '今天' }]);
    // 畫面拿每一段的寫法去找「哪一段沒有註解」，所以帶出來的一律是直的。
    expect(hitsOf('J’ai un ami.', 'J’ai').map((h) => h.part)).toEqual(["J'", 'ai']);
    const curly = at('C’est l’addition.', 'l’addition');
    expect(lookupParts(split, curly.tokens, curly.index)?.map((p) => [p.text, p.hits.length])).toEqual([
      ["l'", 1],
      ['addition', 0],
    ]);
    // 沒開「拆開查」的語言不動：彎撇號的字照原樣查。
    expect(hitsOf('J’ai un ami.', 'J’ai', whole)).toEqual([]);
  });

  it('有一段查不到：只列查到的那幾段', () => {
    expect(hitsOf("C'est l'addition.", "l'addition")).toEqual([{ itemId: 'wd002', type: 'word', lemma: 'le', zh: '定冠詞', info: '母音前的縮寫', part: "l'" }]);
  });

  it('和英文長得像、補充說明：跟著詞條帶出來', () => {
    expect(hitsOf('Le cinéma est ici.', 'cinéma')).toEqual([{ itemId: 'wd014', type: 'word', lemma: 'le cinéma', zh: '電影院', alike: 'cinema', note: '重音在最後。' }]);
  });

  it('語言包沒有開「拆開查」：整個字對不到就是對不到，和原本一樣', () => {
    expect(hitsOf("J'ai un ami.", "J'ai", whole)).toEqual([]);
    expect(hitsOf('Dis-moi !', 'Dis-moi', whole)).toEqual([]);
    const where = at("J'ai un ami.", "J'ai");
    expect(lookupParts(whole, where.tokens, where.index)).toBeUndefined();
  });

  it('lookupParts：不用拆的回 undefined；要拆的每一段各有自己的結果', () => {
    const plain = at('Un ami.', 'ami');
    expect(lookupParts(split, plain.tokens, plain.index)).toBeUndefined();
    const partial = at("C'est l'addition.", "l'addition");
    expect(lookupParts(split, partial.tokens, partial.index)?.map((p) => [p.text, p.elided, p.hits.length])).toEqual([
      ["l'", true, 1],
      ['addition', false, 0],
    ]);
  });
});

describe('拆開查的字在可理解度和內容檢查裡算是誰', () => {
  const ref = (line: string, word: string) => {
    const where = at(line, word);
    return wordRefAt(split, where.tokens, where.index);
  };

  it("每一段都對得到才算對到；算是誰看第一段不是縮寫的：j'ai 算 avoir，l'ami 算 ami", () => {
    expect(ref("J'ai un ami.", "J'ai")).toEqual({ key: 'wd004', matched: true, skip: false });
    expect(ref("C'est l'ami de Léa.", "l'ami")).toEqual({ key: 'wd006', matched: true, skip: false });
    expect(ref('Dis-moi !', 'Dis-moi')).toEqual({ key: 'wd009', matched: true, skip: false });
  });

  it('有一段對不到：整個字算新字，鍵是字形', () => {
    expect(ref("C'est l'addition.", "l'addition")).toEqual({ key: "~l'addition", matched: false, skip: false });
  });

  it('主要的那一段是人名：不算進可理解度', () => {
    expect(ref("C'est l'ami de Léa.", 'Léa')).toEqual({ key: 'wd013', matched: true, skip: true });
  });

  it('內容檢查列出的新字：只有真的對不到的', () => {
    // C'est 拆成 c' 和 est，兩段都對得到，所以不是新字。
    expect(unmatchedWords(split, [{ text: "J'ai un ami. C'est l'addition, dis-moi." }])).toEqual(['un', "l'addition"]);
    // 沒開拆開查的話，每個縮寫都會被當成新字。
    expect(unmatchedWords(whole, [{ text: "J'ai un ami." }])).toEqual(["J'ai", 'un']);
  });

  it('字數：一個縮寫算一個字', () => {
    expect(countWords([{ text: "J'ai un ami. Qu'est-ce que c'est ?" }])).toBe(6);
  });
});
