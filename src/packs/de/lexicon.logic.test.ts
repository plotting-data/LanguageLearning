import { describe, expect, it } from 'vitest';
import type { Word } from '../../content/schema/shared';
import { buildGlossIndex, lookupAt, lookupWord, tokenizeLine } from '../../core/gloss';
import type { ItemBase } from '../../core/types';
import { NOUNS, VERBS, WORDS } from '../../test/de-fixtures';
import { CLAUSE_JOINERS, adjectiveForms, deLexicon } from './lexicon.logic';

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
    expect(look('entspanne', 'Am Wochenende entspanne ich mich.')).toEqual(['sich entspannen｜放鬆｜ich']);
    expect(look('entspannen', 'Ich möchte mich entspannen.')).toEqual(['sich entspannen｜放鬆｜原形、wir、sie']);
    expect(look('mich', 'Am Wochenende entspanne ich mich.')).toEqual([]);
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

describe('基礎字表的詞條', () => {
  const word = (id: string, text: string, pos: Word['pos'], extra: Partial<Word> = {}): Word => ({ id, type: 'word', text, zh: `${text} 的中文`, pos, order: 1, addedOn: '2026-01-01', rev: 1, ...extra });
  const withWords = (words: readonly Word[]) => deLexicon((type) => (type === 'word' ? (words as unknown as readonly ItemBase[]) : itemsOf(type)));

  it('一筆一個詞條：原形就是那個字，沒有冠詞', () => {
    const [nicht] = withWords([word('wd001', 'nicht', 'part')]);
    expect(nicht).toEqual({ itemId: 'wd001', type: 'word', lemma: 'nicht', zh: 'nicht 的中文', forms: [{ form: 'nicht' }] });
  });

  it('有寫 forms 就只用寫的那些，標成變化形', () => {
    const [immer] = withWords([word('wd002', 'gern', 'adv', { forms: ['gerne'] })]);
    expect(immer?.forms).toEqual([{ form: 'gern' }, { form: 'gerne', info: '變化形' }]);
  });

  it('冠詞和所有格（pos 是 art）的每個字形都標 leads：落在子句最後時排到別的意思後面', () => {
    const [mein, und] = withWords([word('wd002', 'mein', 'art', { forms: ['meine', 'meinen'] }), word('wd009', 'und', 'conj')]);
    expect(mein?.forms).toEqual([
      { form: 'mein', leads: true, joiners: CLAUSE_JOINERS },
      { form: 'meine', info: '變化形', leads: true, joiners: CLAUSE_JOINERS },
      { form: 'meinen', info: '變化形', leads: true, joiners: CLAUSE_JOINERS },
    ]);
    expect(und?.forms).toEqual([{ form: 'und' }]);
  });

  it('所有格的 sein 和動詞 sein 同形：後面接名詞時先列「他的」，在子句最後時先列動詞', () => {
    const sein = word('wd010', 'sein', 'art', { forms: ['seine', 'seinen'] });
    const idx = buildGlossIndex(withWords([sein]));
    const ids = (w: string, line: string) => lookupWord(idx, w, line).map((h) => h.itemId);
    expect(ids('sein', 'Das ist sein Tisch.')).toEqual(['wd010', 'v001']);
    expect(ids('sein', 'Das kann sein.')).toEqual(['v001', 'wd010']);
    expect(ids('sein', 'Er kann müde sein, aber er lacht.')).toEqual(['v001', 'wd010']);
    expect(ids('seine', 'Das ist seine Lampe.')).toEqual(['wd010']);
  });

  it('形容詞沒寫 forms：自動加名詞前面的字尾；本身以 e 結尾的只加 r、s、n、m', () => {
    expect(adjectiveForms('schön')).toEqual(['schöne', 'schöner', 'schönes', 'schönen', 'schönem']);
    expect(adjectiveForms('müde')).toEqual(['müder', 'müdes', 'müden', 'müdem']);
    const [gut, letzte] = withWords([word('wd003', 'gut', 'adj'), word('wd004', 'letzte', 'adj')]);
    expect(gut?.forms.map((f) => f.form)).toEqual(['gut', 'gute', 'guter', 'gutes', 'guten', 'gutem']);
    expect(letzte?.forms.map((f) => f.form)).toEqual(['letzte', 'letzter', 'letztes', 'letzten', 'letztem']);
  });

  it('不規則的形容詞自己寫 forms（teuer → teure），就不自動展開', () => {
    const [teuer] = withWords([word('wd005', 'teuer', 'adj', { forms: ['teure', 'teuren'] })]);
    expect(teuer?.forms.map((f) => f.form)).toEqual(['teuer', 'teure', 'teuren']);
  });

  it('形容詞以外的詞類不展開', () => {
    const [heute] = withWords([word('wd006', 'heute', 'adv')]);
    expect(heute?.forms).toEqual([{ form: 'heute' }]);
  });

  it('人名、地名標成 proper：查得到註解，但不算進可理解度', () => {
    const [name, other] = withWords([word('wd007', 'Lena', 'name'), word('wd008', 'und', 'conj')]);
    expect(name?.proper).toBe(true);
    expect(other).not.toHaveProperty('proper');
  });

  it('字表排在題庫前面：同一個字形兩邊都有時先列字表的', () => {
    const all = deLexicon((type) => (type === 'word' ? (WORDS as unknown as readonly ItemBase[]) : itemsOf(type)));
    expect(all).toHaveLength(WORDS.length + NOUNS.length + VERBS.length);
    expect(all.slice(0, WORDS.length).every((e) => e.type === 'word')).toBe(true);
    expect(all[WORDS.length]?.type).toBe('noun');
  });
});

describe('可分動詞拆開的兩半', () => {
  it('變位的那一半是 head、前綴是 tail，各自記著另一半和可以接在後面的連接詞', () => {
    const forms = entry('v020')?.forms ?? [];
    expect(forms.find((f) => f.form === 'steige' && f.requires === 'ein')).toEqual({ form: 'steige', info: 'ich', requires: 'ein', half: 'head', joiners: CLAUSE_JOINERS });
    expect(forms.find((f) => f.form === 'ein' && f.requires === 'steige')).toEqual({ form: 'ein', info: 'ich', requires: 'steige', half: 'tail', joiners: CLAUSE_JOINERS });
    // 不拆的形沒有這些。
    expect(forms.find((f) => f.form === 'einsteige')).toEqual({ form: 'einsteige', info: 'ich' });
    expect(CLAUSE_JOINERS).toEqual(['und', 'oder', 'aber', 'denn', 'sondern', 'als', 'wie']);
  });

  it('一行有兩句：每一半只配同一句裡的另一半，人稱也就對了', () => {
    const line = 'Ich steige jetzt ein. Steigst du auch ein?';
    expect(look('ein', line)).toEqual(['einsteigen｜上車｜ich']);
    const tokens = tokenizeLine(line);
    const last = tokens.map((t) => t.text).lastIndexOf('ein');
    expect(lookupAt(index, tokens, last).map((h) => h.info)).toEqual(['du']);
  });

  it('配上字表：句尾的 ein 是前綴（前綴的意思排前面），名詞前面的 ein 是冠詞', () => {
    const ein: Word = { id: 'wd900', type: 'word', text: 'ein', zh: '一個', pos: 'art', forms: ['eine', 'einen'], order: 900, addedOn: '2026-01-01', rev: 1 };
    const idx = buildGlossIndex(deLexicon((type) => (type === 'word' ? ([ein] as unknown as readonly ItemBase[]) : itemsOf(type))));
    const ids = (w: string, line: string) => lookupWord(idx, w, line).map((h) => h.itemId);
    expect(ids('ein', 'Ich steige jetzt in die U-Bahn ein.')).toEqual(['v020', 'wd900']);
    expect(ids('ein', 'Ich steige in ein Taxi.')).toEqual(['wd900']);
    expect(ids('steige', 'Ich steige in ein Taxi.')).toEqual([]);
    expect(ids('ein', 'Ich steige ein und du kommst.')).toEqual(['v020', 'wd900']);
  });
});
