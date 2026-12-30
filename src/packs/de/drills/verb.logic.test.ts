import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../core/rng';
import type { ItemState } from '../../../core/types';
import { DE_META, VERBS, verb } from '../../../test/de-fixtures';
import { PERSONS, type Person } from '../consts';
import { judgeVerb, pickPerson, verbAnswer, verbLogic, type VerbPayload } from './verb.logic';

const sein = verb('v001');
const einsteigen = verb('v020');
const entspannen = verb('v100');
const vorstellen = verb('v103');
const heissen = verb('v012');

function payload(id: string, person: Person): VerbPayload {
  // 指定人稱：其他人稱都當成剛答對過，只有這個人稱上次答錯，就一定出它。
  const variants = Object.fromEntries(PERSONS.map((p) => [p, { at: '2026-12-01', ok: p !== person }]));
  return verbLogic.build(verb(id), { rng: seededRng(1), pack: DE_META, state: { variants } as unknown as ItemState }).payload;
}

function judge(id: string, person: Person, typed: string) {
  return judgeVerb(payload(id, person), typed);
}

describe('judgeVerb（沿用舊頁面的規則）', () => {
  it('答案是那個人稱的變化形', () => {
    expect(judge('v001', 'du', 'bist').ok).toBe(true);
    expect(judge('v001', 'du', 'ist').ok).toBe(false);
    expect(judge('v001', 'wir', 'sind').ok).toBe(true);
  });

  it('不管大小寫、多餘的空白、句尾標點', () => {
    expect(judge('v001', 'du', '  BIST. ').ok).toBe(true);
  });

  it('前面多打主詞也算對', () => {
    expect(judge('v001', 'du', 'du bist').ok).toBe(true);
    expect(judge('v001', 'ich', 'ich bin').ok).toBe(true);
    expect(judge('v001', 'ihr', 'Ihr seid').ok).toBe(true);
  });

  it('主詞打錯人稱就不對', () => {
    expect(judge('v001', 'du', 'ich bist').ok).toBe(false);
    expect(judge('v001', 'wir', 'sie sind').ok).toBe(false);
  });

  it('er 這個人稱顯示成 er / sie / es，三個主詞都接受（舊頁面只認 er）', () => {
    expect(judge('v001', 'er', 'er ist').ok).toBe(true);
    expect(judge('v001', 'er', 'sie ist').ok).toBe(true);
    expect(judge('v001', 'er', 'es ist').ok).toBe(true);
    expect(judge('v001', 'er', 'du ist').ok).toBe(false);
  });

  it('sie / Sie：主詞大小寫都可以', () => {
    expect(judge('v001', 'sie', 'sie sind').ok).toBe(true);
    expect(judge('v001', 'sie', 'Sie sind').ok).toBe(true);
    expect(judge('v001', 'sie', 'er sind').ok).toBe(false);
  });

  it('可分動詞：「…」當空白，打兩個字就好', () => {
    expect(judge('v020', 'ich', 'steige ein').ok).toBe(true);
    expect(judge('v020', 'ich', 'steige … ein').ok).toBe(true);
    expect(judge('v020', 'ich', 'steige ... ein').ok).toBe(true);
    expect(judge('v020', 'ich', 'ich steige ein').ok).toBe(true);
    expect(judge('v020', 'ich', 'steige').ok).toBe(false);
    expect(judge('v020', 'ich', 'einsteige').ok).toBe(false);
  });

  it('反身動詞要連代名詞一起答', () => {
    expect(judge('v100', 'ich', 'entspanne mich').ok).toBe(true);
    expect(judge('v100', 'ich', 'ich entspanne mich').ok).toBe(true);
    expect(judge('v100', 'ich', 'entspanne').ok).toBe(false);
    expect(judge('v100', 'du', 'entspannst mich').ok).toBe(false);
    expect(judge('v103', 'er', 'stellt sich vor').ok).toBe(true);
    expect(judge('v103', 'er', 'sie stellt sich vor').ok).toBe(true);
  });

  it('ß 可以打 ss；ä ö ü 不接受 ae oe ue', () => {
    expect(judge('v012', 'ich', 'heisse').ok).toBe(true);
    expect(judge('v012', 'ich', 'heiße').ok).toBe(true);
    expect(judge('v003', 'wir', 'koennen').ok).toBe(false);
    expect(judge('v003', 'wir', 'können').ok).toBe(true);
  });

  it('什麼都沒打（「不知道」）算錯', () => {
    expect(judge('v001', 'du', '').ok).toBe(false);
    expect(judge('v001', 'du', '   ').ok).toBe(false);
  });

  it('正解帶主詞；有備註就帶在判定裡', () => {
    expect(judge('v001', 'du', 'x').expected).toBe('du bist');
    expect(judge('v020', 'ich', 'x').expected).toBe('ich steige … ein');
    expect(judge('v001', 'du', 'bist').note).toBe('最不規則');
    expect(judge('v020', 'ich', 'steige ein')).not.toHaveProperty('note');
  });
});

describe('pickPerson：這次出哪個人稱', () => {
  const rng = () => seededRng(7);

  it('沒練過：六個人稱都可能出', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 60; seed++) seen.add(pickPerson(undefined, seededRng(seed)));
    expect([...seen].sort()).toEqual([...PERSONS].sort());
  });

  it('上次答錯的人稱先出', () => {
    const variants = { ich: { at: '2026-12-01', ok: true }, du: { at: '2026-12-02', ok: false } };
    for (let seed = 0; seed < 20; seed++) expect(pickPerson(variants, seededRng(seed))).toBe('du');
  });

  it('好幾個人稱都錯：先出最久沒出的', () => {
    const variants = { ich: { at: '2026-12-05', ok: false }, du: { at: '2026-12-02', ok: false }, er: { at: '2026-12-09', ok: true } };
    expect(pickPerson(variants, rng())).toBe('du');
  });

  it('沒有錯的：先出還沒出過的人稱', () => {
    const variants = { ich: { at: '2026-12-01', ok: true }, du: { at: '2026-12-02', ok: true }, er: { at: '2026-12-03', ok: true }, wir: { at: '2026-12-04', ok: true } };
    for (let seed = 0; seed < 20; seed++) expect(['ihr', 'sie']).toContain(pickPerson(variants, seededRng(seed)));
  });

  it('六個都出過、也都對：輪到最久沒出的', () => {
    const variants = Object.fromEntries(PERSONS.map((p, i) => [p, { at: `2026-12-1${i}`, ok: true }]));
    expect(pickPerson(variants, rng())).toBe('ich');
    variants.ich = { at: '2026-12-20', ok: true };
    expect(pickPerson(variants, rng())).toBe('du');
  });
});

describe('verbLogic', () => {
  it('pool：依種類、子集篩', () => {
    expect(verbLogic.pool(VERBS).map((v) => v.id)).toEqual(VERBS.map((v) => v.id));
    expect(verbLogic.pool(VERBS, { sets: 'core' }).map((v) => v.id)).toEqual(['v001', 'v003']);
    expect(verbLogic.pool(VERBS, { kind: 'separable' }).map((v) => v.id)).toEqual(['v020', 'v103']);
    expect(verbLogic.pool(VERBS, { kind: ['modal', 'irregular'] }).map((v) => v.id)).toEqual(['v001', 'v003']);
  });

  it('build：一題出一個人稱，記在 variant；帶顯示名和六個人稱', () => {
    const q = verbLogic.build(sein, { rng: seededRng(1), pack: DE_META });
    const person = q.variant as Person;
    expect(PERSONS).toContain(person);
    expect(q).toMatchObject({ qid: `de.verb:v001:${person}`, itemId: 'v001', drill: 'de.verb', axis: 'say' });
    expect(q.payload).toMatchObject({ inf: 'sein', zh: '是', kindLabel: '不規則', person, form: sein.forms[person], note: '最不規則' });
    expect(q.payload.forms).toEqual(sein.forms);
  });

  it('build：人稱的顯示名查 pack.json', () => {
    expect(payload('v001', 'er').personLabel).toBe('er / sie / es');
    expect(payload('v001', 'sie').personLabel).toBe('sie / Sie');
    expect(payload('v001', 'ich').personLabel).toBe('ich');
  });

  it('build：答錯過的人稱先出（看 ItemState.variants）', () => {
    const state = { variants: { wir: { at: '2026-12-29', ok: false }, ich: { at: '2026-12-28', ok: true } } } as unknown as ItemState;
    for (let seed = 0; seed < 10; seed++) {
      expect(verbLogic.build(sein, { rng: seededRng(seed), pack: DE_META, state }).variant).toBe('wir');
    }
  });

  it('say：念「人稱 + 變化形」，可分動詞的「…」不念；題目不念', () => {
    const q = verbLogic.build(einsteigen, { rng: seededRng(1), pack: DE_META });
    const person = q.variant as Person;
    expect(verbLogic.say(q, 'answer')).toBe(`${person} ${einsteigen.forms[person].replace(' … ', ' ')}`);
    expect(verbLogic.say(q, 'prompt')).toBeNull();
    expect(verbLogic.say({ ...q, payload: payload('v001', 'er') }, 'answer')).toBe('er ist');
    expect(verbLogic.say({ ...q, payload: payload('v103', 'ich') }, 'answer')).toBe('ich stelle mich vor');
  });

  it('summarize 和 typed', () => {
    const q = { ...verbLogic.build(sein, { rng: seededRng(1), pack: DE_META }), payload: payload('v001', 'er') };
    expect(verbLogic.summarize(q)).toEqual({ prompt: 'er / sie / es + sein', answer: 'er ist' });
    expect(verbLogic.typed('du bist')).toBe('du bist');
    expect(verbAnswer({ person: 'ich', form: 'bin' })).toBe('ich bin');
  });

  it('反身動詞的正解連代名詞一起', () => {
    expect(payload('v100', 'wir').form).toBe(entspannen.forms.wir);
    expect(payload('v103', 'du').form).toBe(vorstellen.forms.du);
    expect(heissen.forms.du).toBe('heißt');
  });

  it('是打字題，沒有任何計時欄位', () => {
    expect(verbLogic.input).toBe('type');
    expect(verbLogic.selfRated).toBeUndefined();
    const q = verbLogic.build(sein, { rng: seededRng(1), pack: DE_META });
    expect(JSON.stringify(q)).not.toMatch(/time|elapsed|startedAt|duration|seconds/i);
  });
});
