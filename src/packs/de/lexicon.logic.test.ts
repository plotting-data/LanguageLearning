import { describe, expect, it } from 'vitest';
import { buildGlossIndex, lookupWord } from '../../core/gloss';
import type { ItemBase } from '../../core/types';
import { NOUNS, VERBS } from '../../test/de-fixtures';
import { deLexicon } from './lexicon.logic';

const itemsOf = (type: string): readonly ItemBase[] => (type === 'noun' ? NOUNS : type === 'verb' ? VERBS : []);
const entries = deLexicon(itemsOf);
const index = buildGlossIndex(entries);
const entry = (id: string) => entries.find((e) => e.itemId === id);
const look = (word: string, line: string) => lookupWord(index, word, line).map((h) => `${h.lemma}｜${h.zh}${h.info ? `｜${h.info}` : ''}`);

describe('deLexicon：題庫裡的名詞、動詞會以哪些字形出現', () => {
  it('名詞：原形帶冠詞；收單數、複數、女性形', () => {
    expect(entry('n001')).toEqual({ itemId: 'n001', type: 'noun', lemma: 'der Tisch', zh: '桌子', forms: [{ form: 'Tisch' }, { form: 'Tische', info: '複數' }] });
    expect(entry('n005')?.forms).toEqual([{ form: 'Lehrer' }, { form: 'Lehrerin', info: '女性形' }]); // 複數和單數同形就不重複收
    expect(entry('n004')?.forms).toEqual([{ form: 'Essen' }]);
  });

  it('動詞：收原形、每個人稱形、過去分詞；同形的人稱合成一筆', () => {
    const sein = entry('v001');
    expect(sein?.lemma).toBe('sein');
    expect(sein?.forms).toEqual([
      { form: 'sein', info: '原形' },
      { form: 'bin', info: 'ich' },
      { form: 'bist', info: 'du' },
      { form: 'ist', info: 'er' },
      { form: 'sind', info: 'wir、sie' },
      { form: 'seid', info: 'ihr' },
      { form: 'gewesen', info: '過去分詞' },
    ]);
  });

  it('只收名詞和動詞；別的型態不會跑進來', () => {
    expect(entries).toHaveLength(NOUNS.length + VERBS.length);
    expect(deLexicon(() => [])).toEqual([]);
  });
});

describe('拿真的句子來查', () => {
  it('名詞的單數、複數、女性形', () => {
    expect(look('Tisch', 'Der Tisch ist schön.')).toEqual(['der Tisch｜桌子']);
    expect(look('Lampen', 'Hast du Lampen?')).toEqual(['die Lampe｜燈｜複數']);
    expect(look('Lehrerin', 'Ja, ich bin Lehrerin.')).toEqual(['der Lehrer｜老師｜女性形']);
  });

  it('動詞的人稱形（句首大寫也可以）和過去分詞', () => {
    expect(look('bin', 'Ja, ich bin Lehrerin.')).toEqual(['sein｜是｜ich']);
    expect(look('Kannst', 'Kannst du schwimmen?')).toEqual(['können｜能／會｜du']);
    expect(look('gewesen', 'Ich bin dort gewesen.')).toEqual(['sein｜是｜過去分詞']);
  });

  it('可分動詞：動詞和前綴在同一行才算，兩半都點得到', () => {
    const line = 'Ich steige jetzt in die U-Bahn ein.';
    expect(look('steige', line)).toEqual(['einsteigen｜上車｜ich']);
    expect(look('ein', line)).toEqual(['einsteigen｜上車｜ich']);
    expect(look('U-Bahn', line)).toEqual(['die U-Bahn｜地鐵']);
    expect(look('ein', 'Das ist ein Tisch.')).toEqual([]);
  });

  it('可分動詞：原形、子句裡不拆的形、過去分詞', () => {
    // 原形和子句裡 wir／sie 的形是同一個字。
    expect(look('einsteigen', 'Bitte nicht einsteigen.')).toEqual(['einsteigen｜上車｜原形、wir、sie']);
    expect(look('einsteigt', 'weil er jetzt einsteigt')).toEqual(['einsteigen｜上車｜er、ihr']);
    expect(look('eingestiegen', 'Ich bin eingestiegen.')).toEqual(['einsteigen｜上車｜過去分詞']);
  });

  it('反身動詞：只比對動詞本身，原形顯示 sich …', () => {
    expect(look('entspanne', 'Nach der Arbeit entspanne ich mich.')).toEqual(['sich entspannen｜放鬆｜ich']);
    expect(look('entspannen', 'Ich möchte mich entspannen.')).toEqual(['sich entspannen｜放鬆｜原形、wir、sie']);
    expect(look('mich', 'Nach der Arbeit entspanne ich mich.')).toEqual([]);
  });

  it('反身又可分（sich vorstellen）：代名詞不算，前綴要在', () => {
    expect(look('stelle', 'Ich stelle mich kurz vor.')).toEqual(['sich vorstellen｜自我介紹｜ich']);
    expect(look('vor', 'Ich stelle mich kurz vor.')).toEqual(['sich vorstellen｜自我介紹｜ich']);
    expect(look('stelle', 'Ich stelle die Lampe hin.')).toEqual([]);
  });

  it('名詞和動詞同形（Essen／essen）兩個都列', () => {
    expect(look('Essen', 'Das Essen ist gut.').sort()).toEqual(['das Essen｜食物、一餐', 'essen｜吃｜原形、wir、sie'].sort());
  });

  it('題庫沒有的字查不到', () => {
    expect(look('schön', 'Der Tisch ist schön.')).toEqual([]);
    expect(look('jetzt', 'Ich steige jetzt ein.')).toEqual([]);
  });
});
