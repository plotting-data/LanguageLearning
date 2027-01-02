import { describe, expect, it } from 'vitest';
import type { Chunk, ChunkUse, PackMeta } from '../../content/schema/shared';
import { seededRng } from '../../core/rng';
import type { ItemState } from '../../core/types';
import { chunkLogic } from './chunk.logic';

// 說出口的純邏輯：出哪一個場合、判題、要念什麼、用第幾個聲音、結算列。

const META = { schemaVersion: 1, lang: 'en', name: '英文', themes: [], tags: {}, labels: {} } as PackMeta;

function chunk(n: number, text: string, zh: string, uses: ChunkUse[], extra: Partial<Chunk> = {}): Chunk {
  return { id: `k${String(n).padStart(3, '0')}`, type: 'chunk', text, zh, uses, order: n, addedOn: '2027-01-01', rev: 1, ...extra };
}

const FOLLOW = chunk(
  101,
  'what makes you say that',
  '請對方多說一點理由',
  [
    { cue: '學生說上週的會議很糟，就停住了。請他多說一點。', text: "Oh? *What makes you say that?*", zh: '喔？怎麼說？', plain: 'Why?' },
    {
      cue: '學生說了一句很籠統的評語。聽他說什麼，再請他多說一點理由。',
      heard: { text: "I think my manager doesn't trust me." },
      text: "That sounds hard. *What makes you say that?*",
      zh: '聽起來不好受。怎麼說呢？',
    },
    { cue: '學生說他覺得自己的英文沒有進步。', heard: { text: 'I read it last week.', say: 'I red it last week.' }, text: '*What makes you say that?*', zh: '怎麼說？', say: 'What makes you say that' },
  ],
  { note: '比 Why? 軟，不像在質問。', from: 'tx101', sets: ['teach'] },
);

const SINGLE = chunk(102, 'take your time', '不用急', [{ cue: '學生想不出那個字，開始緊張。', text: '*Take your time.*', zh: '慢慢來。' }], { sets: ['teach'] });

const logic = chunkLogic({ id: 'en.chunk', label: '說出口' });
const state = (variants: ItemState['variants']): ItemState => ({
  lang: 'en',
  itemId: 'k101',
  axis: 'say',
  status: 'known',
  reps: 1,
  due: '2027-01-10',
  lastSeen: '2027-01-03',
  statusSince: '2027-01-03',
  statusFrom: 'new',
  updatedAt: '2027-01-03T00:00:00.000Z',
  ...(variants ? { variants } : {}),
});
const build = (item: Chunk, variants?: ItemState['variants']) =>
  logic.build(item, { rng: seededRng(1), pack: META, ...(variants ? { state: state(variants) } : {}) });

describe('說出口', () => {
  it('是自評的練習、只用按的，狀態記在「要會用」那一軸', () => {
    expect(logic).toMatchObject({ id: 'en.chunk', itemType: 'chunk', label: '說出口', axis: 'say', input: 'tap', selfRated: true });
  });

  it('語言包只給 id 和名字；也可以換成別種內容', () => {
    expect(chunkLogic({ id: 'ja.chunk', label: '開口', itemType: 'saying' })).toMatchObject({ id: 'ja.chunk', itemType: 'saying', label: '開口' });
  });

  it('第一次出的是第一個場合；看答案時要顯示的東西都在題目裡', () => {
    expect(build(FOLLOW)).toEqual({
      qid: 'en.chunk:k101:u1',
      itemId: 'k101',
      drill: 'en.chunk',
      axis: 'say',
      variant: 'u1',
      payload: {
        chunk: 'what makes you say that',
        chunkZh: '請對方多說一點理由',
        cue: '學生說上週的會議很糟，就停住了。請他多說一點。',
        parts: [
          { text: 'Oh? ', marked: false },
          { text: 'What makes you say that?', marked: true },
        ],
        text: 'Oh? What makes you say that?',
        say: 'Oh? What makes you say that?',
        zh: '喔？怎麼說？',
        plain: 'Why?',
        note: '比 Why? 軟，不像在質問。',
      },
    });
  });

  it('下一次出的是另一個場合：出過的不再先出', () => {
    const q = build(FOLLOW, { u1: { at: '2027-01-03', ok: true } });
    expect(q.variant).toBe('u2');
    expect(q.qid).toBe('en.chunk:k101:u2');
    expect(q.payload.cue).toBe('學生說了一句很籠統的評語。聽他說什麼，再請他多說一點理由。');
  });

  it('上次沒說出來的那個場合先出', () => {
    const q = build(FOLLOW, { u1: { at: '2027-01-03', ok: true }, u2: { at: '2027-01-10', ok: false } });
    expect(q.variant).toBe('u2');
  });

  it('只有一個場合的說法每次都是它', () => {
    expect(build(SINGLE).variant).toBe('u1');
    expect(build(SINGLE, { u1: { at: '2027-01-03', ok: true } }).variant).toBe('u1');
  });

  it('只看情境的場合：題目不是聲音；看答案時念示範（星號不念）', () => {
    const q = build(FOLLOW);
    expect(logic.say(q, 'prompt')).toBeNull();
    expect(logic.say(q, 'answer')).toBe('Oh? What makes you say that?');
  });

  it('有「對方先說的那一句」的場合：題目是聲音，念的是那一句', () => {
    const q = build(FOLLOW, { u1: { at: '2027-01-03', ok: true } });
    expect(q.payload.heard).toEqual({ text: "I think my manager doesn't trust me.", say: "I think my manager doesn't trust me." });
    expect(logic.say(q, 'prompt')).toBe("I think my manager doesn't trust me.");
    expect(logic.say(q, 'answer')).toBe('That sounds hard. What makes you say that?');
  });

  it('合成語音念不好時另外寫 say：念的是 say，顯示的還是原本那一句', () => {
    const q = build(FOLLOW, { u1: { at: '2027-01-03', ok: true }, u2: { at: '2027-01-10', ok: true } });
    expect(q.variant).toBe('u3');
    expect(q.payload.heard).toEqual({ text: 'I read it last week.', say: 'I red it last week.' });
    expect(logic.say(q, 'prompt')).toBe('I red it last week.');
    expect(q.payload.text).toBe('What makes you say that?');
    expect(logic.say(q, 'answer')).toBe('What makes you say that');
  });

  it('對方那一句用第二個聲音，示範用主要的聲音', () => {
    const q = build(FOLLOW, { u1: { at: '2027-01-03', ok: true } });
    expect(logic.voice?.(q, 'prompt')).toBe(1);
    expect(logic.voice?.(q, 'answer')).toBe(0);
  });

  it('對錯是使用者自己按的；正解記的是示範的那一句，沒有星號', () => {
    const q = build(FOLLOW);
    expect(logic.judge(q, { ok: true })).toEqual({ ok: true, expected: 'Oh? What makes you say that?' });
    expect(logic.judge(q, { ok: false })).toEqual({ ok: false, expected: 'Oh? What makes you say that?' });
  });

  it('不打字：寫進作答紀錄的「我打的內容」是空的', () => {
    expect(logic.typed({ ok: true })).toBe('');
  });

  it('結算列：上面是情境，下面是示範的那一句', () => {
    expect(logic.summarize(build(SINGLE))).toEqual({ prompt: '學生想不出那個字，開始緊張。', answer: 'Take your time.' });
  });

  it('範圍：沒給就是全部；可以照類型或出自哪一篇篩', () => {
    const items = [FOLLOW, SINGLE, chunk(103, 'circle back', '之後回頭再談', [{ cue: '現在沒時間談這個。', text: "Let's *circle back* to that.", zh: '這個之後再談。' }], { sets: ['meet'] })];
    expect(logic.pool(items)).toHaveLength(3);
    expect(logic.pool(items, { sets: 'teach' }).map((c) => c.id)).toEqual(['k101', 'k102']);
    expect(logic.pool(items, { sets: 'meet' }).map((c) => c.id)).toEqual(['k103']);
    expect(logic.pool(items, { from: 'tx101' }).map((c) => c.id)).toEqual(['k101']);
  });
});
