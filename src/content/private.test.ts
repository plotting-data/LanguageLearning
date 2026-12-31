import { describe, expect, it } from 'vitest';
import { PRIVATE_ORDER_START, countPrivate, hasPrivatePrefix, mergeCore, mergeItems, privateItems } from './private';
import type { PrivatePack } from './schema/private';

// 不公開的那一包和公開的內容合在一起的規則。句子都是測試用自己編的。

const base = { order: PRIVATE_ORDER_START + 1, addedOn: '2026-12-31', rev: 1 };

const PACK: PrivatePack = {
  format: 'langapp.private',
  version: 1,
  lang: 'de',
  week: ['ptx001'],
  core: ['ps001'],
  items: {
    sentence: [{ ...base, id: 'ps001', type: 'sentence', text: 'Der Test ist grün.', zh: '測試是綠的。', source: 'textbook', tags: [] }],
    text: [
      {
        ...base,
        id: 'ptx001',
        type: 'text',
        title: '測試用的對話',
        kind: 'dialogue',
        level: 2,
        listOnly: true,
        lines: [
          { text: 'Ist der Test grün?', zh: '測試是綠的嗎？', speaker: 'A' },
          { text: 'Ja, alles grün.', zh: '是，全綠。', speaker: 'B' },
        ],
      },
    ],
  },
};

describe('不公開的那一包：合併', () => {
  it('取某個型態的項目；沒有這一包、沒有這個型態、不是可以不公開的型態，都是空的', () => {
    expect(privateItems(PACK, 'sentence').map((i) => i.id)).toEqual(['ps001']);
    expect(privateItems(PACK, 'text').map((i) => i.id)).toEqual(['ptx001']);
    expect(privateItems(PACK, 'word')).toEqual([]);
    expect(privateItems(PACK, 'noun')).toEqual([]);
    expect(privateItems(undefined, 'sentence')).toEqual([]);
  });

  it('公開的在前、不公開的接在後面；沒有不公開的就原樣回傳同一個陣列', () => {
    const pub = [{ id: 's001' }, { id: 's002' }];
    expect(mergeItems(pub, [{ id: 'ps001' }]).map((i) => i.id)).toEqual(['s001', 's002', 'ps001']);
    expect(mergeItems(pub, [])).toBe(pub);
  });

  it('同一個 id 兩邊都有：用公開的那一筆；不公開的自己重複也只留一筆', () => {
    const pub = [{ id: 's001', from: 'public' }];
    const merged = mergeItems(pub, [
      { id: 's001', from: 'private' },
      { id: 'ps001', from: 'private' },
      { id: 'ps001', from: 'again' },
    ]);
    expect(merged).toEqual([
      { id: 's001', from: 'public' },
      { id: 'ps001', from: 'private' },
    ]);
    expect(mergeItems(pub, [{ id: 's001', from: 'private' }])).toBe(pub);
  });

  it('核心集：不公開的排在前面，公開的一題都不少', () => {
    expect(mergeCore({ limit: 5, ids: ['s001', 'c001'] }, ['ps001', 'ps002'])).toEqual({ limit: 5, ids: ['ps001', 'ps002', 's001', 'c001'] });
  });

  it('核心集：放不下的不公開題不放；公開的已經列了的留在原位；重複的只算一次', () => {
    expect(mergeCore({ limit: 3, ids: ['s001', 'c001'] }, ['ps001', 'ps002'])).toEqual({ limit: 3, ids: ['ps001', 's001', 'c001'] });
    expect(mergeCore({ limit: 2, ids: ['s001', 'c001'] }, ['ps001'])).toEqual({ limit: 2, ids: ['s001', 'c001'] });
    expect(mergeCore({ limit: 5, ids: ['s001', 'c001'] }, ['c001', 'ps001', 'ps001'])).toEqual({ limit: 5, ids: ['ps001', 's001', 'c001'] });
  });

  it('核心集：沒有不公開的名單、或公開的沒有核心集，就不變', () => {
    const pub = { limit: 5, ids: ['s001'] };
    expect(mergeCore(pub, undefined)).toBe(pub);
    expect(mergeCore(pub, [])).toBe(pub);
    expect(mergeCore(undefined, ['ps001'])).toBeUndefined();
  });

  it('數得出幾句、幾篇、幾個字', () => {
    expect(countPrivate(PACK)).toEqual({ sentence: 1, text: 1, word: 0 });
  });

  it('認得不公開的 id 前綴', () => {
    expect(['ps001', 'ptx12', 'pwd003'].map(hasPrivatePrefix)).toEqual([true, true, true]);
    expect(['s001', 'tx016', 'wd001', 'tb001', 'p001', 'psx1'].map(hasPrivatePrefix)).toEqual([false, false, false, false, false, false]);
  });
});
