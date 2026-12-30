import { describe, expect, it } from 'vitest';
import type { PackMeta } from '../../../content/schema/shared';
import { seededRng } from '../../../core/rng';
import type { Noun } from '../schema';
import { judgeNoun, nounAnswer, nounLogic, parseNounAnswer, type NounPayload } from './noun.logic';

const pack: PackMeta = {
  schemaVersion: 1,
  lang: 'de',
  name: '德文',
  themes: [
    { id: 'furniture', label: '家具' },
    { id: 'jobs', label: '職業' },
    { id: 'family', label: '家庭' },
  ],
  tags: {},
  labels: {},
};

function noun(over: Partial<Noun> & Pick<Noun, 'id' | 'de' | 'gender' | 'zh'>): Noun {
  return { type: 'noun', theme: 'furniture', order: 1, addedOn: '2026-09-24', rev: 1, ...over };
}

const tisch = noun({ id: 'n001', de: 'Tisch', gender: 'm', plural: 'Tische', zh: '桌子', ipa: 'tɪʃ' });
const lampe = noun({ id: 'n007', de: 'Lampe', gender: 'f', plural: 'Lampen', zh: '燈' });
const bett = noun({ id: 'n009', de: 'Bett', gender: 'n', plural: 'Betten', zh: '床' });
const eltern = noun({ id: 'n088', de: 'Eltern', gender: 'pl', zh: '父母', theme: 'family' });
const milch = noun({ id: 'n050', de: 'Milch', gender: 'f', zh: '牛奶' });
const strasse = noun({ id: 'n140', de: 'Straße', gender: 'f', plural: 'Straßen', zh: '街' });
const stuhl = noun({ id: 'n002', de: 'Stuhl', gender: 'm', plural: 'Stühle', zh: '椅子', note: '複數變音 ü' });
const lehrer = noun({ id: 'n100', de: 'Lehrer', gender: 'm', plural: 'Lehrer', fem: 'Lehrerin', zh: '老師', theme: 'jobs' });

function payload(n: Noun): NounPayload {
  return nounLogic.build(n, { rng: seededRng(1), pack }).payload;
}

function judge(n: Noun, typed: string) {
  return judgeNoun(payload(n), typed);
}

function labels(n: Noun, typed: string): string {
  return (judge(n, typed).parts ?? []).map((p) => `${p.label}${p.ok ? '✓' : '✗'}`).join(' ');
}

describe('parseNounAnswer', () => {
  it('冠詞、單字、複數', () => {
    expect(parseNounAnswer('der Tisch, Tische')).toEqual({ article: 'der', word: 'tisch', plural: 'tische' });
  });

  it('複數可以帶 die', () => {
    expect(parseNounAnswer('der Tisch, die Tische').plural).toBe('tische');
  });

  it('沒打複數是 undefined', () => {
    expect(parseNounAnswer('der Tisch').plural).toBeUndefined();
  });

  it('只打一個字：那是單字，冠詞沒打', () => {
    expect(parseNounAnswer('Tisch')).toEqual({ article: '', word: 'tisch', plural: undefined });
  });

  it('只打冠詞', () => {
    expect(parseNounAnswer('der')).toEqual({ article: 'der', word: '', plural: undefined });
  });

  it('第一個字不是冠詞但後面還有字：照樣當冠詞（會判成性別錯）', () => {
    expect(parseNounAnswer('ein Tisch')).toMatchObject({ article: 'ein', word: 'tisch' });
  });

  it('全形逗號、頓號也可以分隔', () => {
    expect(parseNounAnswer('der Tisch，Tische').plural).toBe('tische');
    expect(parseNounAnswer('der Tisch、Tische').plural).toBe('tische');
  });

  it('空的', () => {
    expect(parseNounAnswer('')).toEqual({ article: '', word: '', plural: undefined });
    expect(parseNounAnswer('   ')).toEqual({ article: '', word: '', plural: undefined });
  });
});

describe('judgeNoun', () => {
  it('冠詞和單字都對就算對', () => {
    expect(judge(tisch, 'der Tisch').ok).toBe(true);
    expect(judge(lampe, 'die Lampe').ok).toBe(true);
    expect(judge(bett, 'das Bett').ok).toBe(true);
  });

  it('不管大小寫、多餘的空白、句尾標點', () => {
    expect(judge(tisch, '  DER   tisch. ').ok).toBe(true);
  });

  it('性別錯', () => {
    const v = judge(tisch, 'die Tisch');
    expect(v.ok).toBe(false);
    expect(labels(tisch, 'die Tisch')).toBe('性別✗ 單字✓');
    expect(v.expected).toBe('der Tisch, die Tische');
  });

  it('單字錯', () => {
    expect(labels(tisch, 'der Tich')).toBe('性別✓ 單字✗');
    expect(judge(tisch, 'der Tich').ok).toBe(false);
  });

  it('沒打冠詞算錯，而且指出是少了冠詞', () => {
    expect(judge(tisch, 'Tisch').ok).toBe(false);
    expect(labels(tisch, 'Tisch')).toBe('少了冠詞✗ 單字✓');
  });

  it('有打複數才檢查複數', () => {
    expect(labels(tisch, 'der Tisch')).toBe('性別✓ 單字✓');
    expect(labels(tisch, 'der Tisch, Tische')).toBe('性別✓ 單字✓ 複數✓');
    expect(judge(tisch, 'der Tisch, die Tische').ok).toBe(true);
    expect(judge(tisch, 'der Tisch, Tischen').ok).toBe(false);
    expect(labels(tisch, 'der Tisch, Tischen')).toBe('性別✓ 單字✓ 複數✗');
  });

  it('複數的變音要打對：ü 不能打成 u 或 ue', () => {
    expect(judge(stuhl, 'der Stuhl, Stühle').ok).toBe(true);
    expect(judge(stuhl, 'der Stuhl, Stuhle').ok).toBe(false);
    expect(judge(stuhl, 'der Stuhl, Stuehle').ok).toBe(false);
  });

  it('ß 可以打 ss', () => {
    expect(judge(strasse, 'die Strasse').ok).toBe(true);
    expect(judge(strasse, 'die Straße, Strassen').ok).toBe(true);
  });

  it('只有複數的名詞：冠詞是 die，不檢查複數', () => {
    expect(judge(eltern, 'die Eltern').ok).toBe(true);
    expect(judge(eltern, 'der Eltern').ok).toBe(false);
    expect(labels(eltern, 'die Eltern, Eltern')).toBe('性別✓ 單字✓');
    expect(judge(eltern, 'die Eltern').expected).toBe('die Eltern');
  });

  it('不可數名詞：打了複數也不算錯', () => {
    expect(judge(milch, 'die Milch, Milche').ok).toBe(true);
    expect(judge(milch, 'die Milch').expected).toBe('die Milch');
  });

  it('有女性形的職業：der 配男性形、die 配女性形都對', () => {
    expect(judge(lehrer, 'der Lehrer').ok).toBe(true);
    expect(judge(lehrer, 'die Lehrerin').ok).toBe(true);
  });

  it('女性形配 der、男性形配 die 都算性別錯（舊頁面這裡會誤判）', () => {
    expect(labels(lehrer, 'der Lehrerin')).toBe('性別✗ 單字✓');
    expect(labels(lehrer, 'die Lehrer')).toBe('性別✗ 單字✓');
  });

  it('什麼都沒打（「不知道」）算錯', () => {
    const v = judge(tisch, '');
    expect(v.ok).toBe(false);
    expect(labels(tisch, '')).toBe('少了冠詞✗ 單字✗');
  });

  it('有備註就帶在判定裡', () => {
    expect(judge(stuhl, 'der Stuhl').note).toBe('複數變音 ü');
    expect(judge(tisch, 'der Tisch')).not.toHaveProperty('note');
  });
});

describe('nounLogic', () => {
  const all = [tisch, lampe, bett, eltern, milch, lehrer];

  it('pool：依主題、性別篩', () => {
    expect(nounLogic.pool(all).map((n) => n.id)).toEqual(all.map((n) => n.id));
    expect(nounLogic.pool(all, { theme: 'jobs' }).map((n) => n.id)).toEqual(['n100']);
    expect(nounLogic.pool(all, { theme: ['jobs', 'family'] }).map((n) => n.id)).toEqual(['n088', 'n100']);
    expect(nounLogic.pool(all, { theme: 'furniture', gender: 'f' }).map((n) => n.id)).toEqual(['n007', 'n050']);
  });

  it('build：題目帶中文、主題顯示名和判題要用的資料', () => {
    const q = nounLogic.build(tisch, { rng: seededRng(1), pack });
    expect(q).toEqual({
      qid: 'de.noun:n001',
      itemId: 'n001',
      drill: 'de.noun',
      axis: 'say',
      payload: { zh: '桌子', themeLabel: '家具', de: 'Tisch', gender: 'm', plural: 'Tische', ipa: 'tɪʃ' },
    });
  });

  it('build：pack 裡沒有的主題就顯示 id', () => {
    const q = nounLogic.build(noun({ id: 'n999', de: 'X', gender: 'm', zh: 'x', theme: 'mystery' }), { rng: seededRng(1), pack });
    expect(q.payload.themeLabel).toBe('mystery');
  });

  it('say：題目不念，答完念完整的正解', () => {
    const q = nounLogic.build(tisch, { rng: seededRng(1), pack });
    expect(nounLogic.say(q, 'prompt')).toBeNull();
    expect(nounLogic.say(q, 'answer')).toBe('der Tisch, die Tische');
    expect(nounLogic.say(nounLogic.build(eltern, { rng: seededRng(1), pack }), 'answer')).toBe('die Eltern');
  });

  it('summarize 和 typed', () => {
    const q = nounLogic.build(lampe, { rng: seededRng(1), pack });
    expect(nounLogic.summarize(q)).toEqual({ prompt: '燈', answer: 'die Lampe, die Lampen' });
    expect(nounLogic.typed('die lampe')).toBe('die lampe');
    expect(nounAnswer({ de: 'Milch', gender: 'f' })).toBe('die Milch');
  });

  it('是打字題，沒有任何計時欄位', () => {
    expect(nounLogic.input).toBe('type');
    const q = nounLogic.build(tisch, { rng: seededRng(1), pack });
    expect(JSON.stringify(q)).not.toMatch(/time|elapsed|startedAt|duration/i);
  });
});
