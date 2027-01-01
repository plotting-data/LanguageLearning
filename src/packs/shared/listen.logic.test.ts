import { describe, expect, it } from 'vitest';
import type { PackMeta, Phrase } from '../../content/schema/shared';
import { seededRng } from '../../core/rng';
import { listenLogic } from './listen.logic';

// 先播音再作答的純邏輯：出題、判題、要念什麼、結算列。

const META = { schemaVersion: 1, lang: 'fr', name: '法文', themes: [], tags: {}, labels: {} } as PackMeta;

function phrase(n: number, text: string, zh: string, extra: Partial<Phrase> = {}): Phrase {
  return { id: `ph${String(n).padStart(3, '0')}`, type: 'phrase', text, zh, order: n, addedOn: '2027-01-01', rev: 1, ...extra };
}

const ITEMS = [
  phrase(1, 'On y va !', '走吧！', { from: 'tx001' }),
  phrase(2, 'Je sais pas.', '我不知道。', { spoken: '完整的寫法是 Je ne sais pas。', note: 'ne 常常不說。', from: 'tx002' }),
  phrase(3, 'Y a plus de pain.', '沒有麵包了。', { say: 'Il y a plus de pain.' }),
];

const logic = listenLogic({ id: 'fr.listen', label: '聽懂' });
const build = (item: Phrase) => logic.build(item, { rng: seededRng(1), pack: META });

describe('聽懂（先播音再作答）', () => {
  it('是自評的練習、只用按的，狀態記在「聽得懂就好」那一軸', () => {
    expect(logic).toMatchObject({ id: 'fr.listen', itemType: 'phrase', label: '聽懂', axis: 'read', input: 'tap', selfRated: true });
  });

  it('語言包只給 id 和名字；也可以換成別種內容', () => {
    expect(listenLogic({ id: 'ja.listen', label: '對方說的話', itemType: 'line' })).toMatchObject({ id: 'ja.listen', itemType: 'line', label: '對方說的話' });
  });

  it('題目是聲音：prompt 回要念的那一句；看答案時再念同一句', () => {
    const q = build(ITEMS[0] as Phrase);
    expect(logic.say(q, 'prompt')).toBe('On y va !');
    expect(logic.say(q, 'answer')).toBe('On y va !');
  });

  it('合成語音念不好時另外寫 say：念的是 say，顯示的還是 text', () => {
    const q = build(ITEMS[2] as Phrase);
    expect(logic.say(q, 'prompt')).toBe('Il y a plus de pain.');
    expect(q.payload.text).toBe('Y a plus de pain.');
  });

  it('看答案時要顯示的東西都在題目裡：字、意思、口語的樣子、備註', () => {
    expect(build(ITEMS[1] as Phrase)).toEqual({
      qid: 'fr.listen:ph002',
      itemId: 'ph002',
      drill: 'fr.listen',
      axis: 'read',
      payload: { say: 'Je sais pas.', text: 'Je sais pas.', zh: '我不知道。', spoken: '完整的寫法是 Je ne sais pas。', note: 'ne 常常不說。' },
    });
    expect(build(ITEMS[0] as Phrase).payload).toEqual({ say: 'On y va !', text: 'On y va !', zh: '走吧！' });
  });

  it('對錯是使用者自己按的；正解記的是那一句', () => {
    const q = build(ITEMS[0] as Phrase);
    expect(logic.judge(q, { ok: true })).toEqual({ ok: true, expected: 'On y va !' });
    expect(logic.judge(q, { ok: false })).toEqual({ ok: false, expected: 'On y va !' });
  });

  it('不打字：寫進作答紀錄的「我打的內容」是空的', () => {
    expect(logic.typed({ ok: true })).toBe('');
  });

  it('結算列和其他練習一樣：上面是中文，下面是這個語言的那一句', () => {
    expect(logic.summarize(build(ITEMS[1] as Phrase))).toEqual({ prompt: '我不知道。', answer: 'Je sais pas.' });
  });

  it('範圍：沒給就是全部；可以照欄位篩', () => {
    expect(logic.pool(ITEMS)).toHaveLength(3);
    expect(logic.pool(ITEMS, { from: 'tx002' }).map((p) => p.id)).toEqual(['ph002']);
  });
});
