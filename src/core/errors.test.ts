import { describe, expect, it } from 'vitest';
import { RECENT_LIMIT, countsAsWrong, tallyErrors, type PatternScope } from './errors';
import type { Attempt } from './types';

let seq = 0;
function attempt(over: Partial<Attempt> = {}): Attempt {
  seq++;
  return {
    id: `a${seq}`,
    lang: 'de',
    itemId: 'c001',
    drill: 'de.case',
    ok: false,
    typed: 'der',
    expected: 'den',
    at: `2026-12-30T09:00:${String(seq % 60).padStart(2, '0')}.000Z`,
    day: '2026-12-30',
    ...over,
  };
}

const PATTERNS: PatternScope[] = [
  { id: 'e01', chat: 2, drill: 'de.case', itemIds: new Set(['c001', 'c002']) },
  { id: 'e03', chat: 1, drill: 'de.case', itemIds: new Set(['c031']) },
  { id: 'e04', chat: 2, drill: 'de.noun', itemIds: new Set(['n001', 'n002']) },
  { id: 'e17', chat: 11, itemIds: new Set() }, // 拼字：沒有比對規則
];

function byId(result: ReturnType<typeof tallyErrors>) {
  return Object.fromEntries(result.patterns.map((p) => [p.id, [p.chat, p.practice]]));
}

describe('countsAsWrong：這筆作答算不算錯', () => {
  it('沒有覆寫：照判定', () => {
    expect(countsAsWrong({ ok: false })).toBe(true);
    expect(countsAsWrong({ ok: true })).toBe(false);
  });

  it('結算頁標成「會」的不算錯（打錯字）', () => {
    expect(countsAsWrong({ ok: false, overridden: 'known' })).toBe(false);
  });

  it('猜對但標成「弱」的算錯', () => {
    expect(countsAsWrong({ ok: true, overridden: 'weak' })).toBe(true);
  });

  it('新題第一次見面就答錯的那一筆不算：還沒學過，不是哪一種錯', () => {
    expect(countsAsWrong({ ok: false, fresh: true })).toBe(false);
    const result = tallyErrors(PATTERNS, [attempt({ itemId: 'c001', fresh: true }), attempt({ itemId: 'c001' })]);
    expect(byId(result).e01).toEqual([2, 1]);
    expect(result.practiceTotal).toBe(1);
  });
});

describe('tallyErrors：把練習錯題歸到模式', () => {
  it('對話批改的次數原樣帶著；練習的次數是範圍裡的錯題數', () => {
    const result = tallyErrors(PATTERNS, [attempt({ itemId: 'c001' }), attempt({ itemId: 'c002' }), attempt({ itemId: 'c031' }), attempt({ itemId: 'c001' })]);
    expect(byId(result)).toEqual({ e01: [2, 3], e03: [1, 1], e04: [2, 0], e17: [11, 0] });
    expect(result.practiceTotal).toBe(4);
    expect(result.unmatched).toEqual([]);
  });

  it('答對的不算', () => {
    const result = tallyErrors(PATTERNS, [attempt({ ok: true }), attempt({ ok: true, itemId: 'n001', drill: 'de.noun' })]);
    expect(byId(result).e01).toEqual([2, 0]);
    expect(result.practiceTotal).toBe(0);
  });

  it('結算頁標成「會」的作答不算錯；猜對標「弱」的算', () => {
    const result = tallyErrors(PATTERNS, [attempt({ overridden: 'known' }), attempt({ ok: true, overridden: 'weak' }), attempt()]);
    expect(byId(result).e01).toEqual([2, 2]);
    expect(result.practiceTotal).toBe(2);
  });

  it('要練習和題目都對得上：別的練習裡同一個 id 不算', () => {
    const result = tallyErrors(PATTERNS, [attempt({ itemId: 'c001', drill: 'de.other' })]);
    expect(byId(result).e01).toEqual([2, 0]);
    expect(result.unmatched.map((u) => [u.drill, u.count])).toEqual([['de.other', 1]]);
  });

  it('歸不到任何模式的錯題，依練習另外列，次數多的在前', () => {
    const result = tallyErrors(PATTERNS, [
      attempt({ itemId: 'c040' }),
      attempt({ itemId: 'v001', drill: 'de.verb' }),
      attempt({ itemId: 'v002', drill: 'de.verb' }),
      attempt({ itemId: 'o001', drill: 'de.order' }),
      attempt({ itemId: 'c001' }),
    ]);
    expect(result.unmatched.map((u) => [u.drill, u.count])).toEqual([
      ['de.verb', 2],
      ['de.case', 1],
      ['de.order', 1],
    ]);
    expect(byId(result).e01).toEqual([2, 1]);
    expect(result.practiceTotal).toBe(5);
  });

  it('一題可以同時落在不只一個模式裡，各算一次；它不算歸不到', () => {
    const overlapping: PatternScope[] = [
      { id: 'e06', chat: 2, drill: 'de.order', itemIds: new Set(['o023']) },
      { id: 'e07', chat: 1, drill: 'de.order', itemIds: new Set(['o023', 'o013']) },
    ];
    const result = tallyErrors(overlapping, [attempt({ itemId: 'o023', drill: 'de.order' })]);
    expect(byId(result)).toEqual({ e06: [2, 1], e07: [1, 1] });
    expect(result.unmatched).toEqual([]);
    expect(result.practiceTotal).toBe(1);
  });

  it('每個模式留最近幾筆錯題，新的在前', () => {
    const many = Array.from({ length: RECENT_LIMIT + 3 }, (_, i) => attempt({ id: `m${i}`, at: `2026-12-${String(10 + i).padStart(2, '0')}T09:00:00.000Z`, typed: `第 ${i} 次` }));
    const result = tallyErrors(PATTERNS, many);
    const e01 = result.patterns.find((p) => p.id === 'e01');
    expect(e01?.practice).toBe(RECENT_LIMIT + 3);
    expect(e01?.recent).toHaveLength(RECENT_LIMIT);
    expect(e01?.recent[0]?.typed).toBe(`第 ${RECENT_LIMIT + 2} 次`);
    expect(e01?.recent.map((a) => a.at)).toEqual([...(e01?.recent ?? [])].map((a) => a.at).sort().reverse());
  });

  it('沒有作答紀錄：只有對話批改的次數', () => {
    const result = tallyErrors(PATTERNS, []);
    expect(byId(result)).toEqual({ e01: [2, 0], e03: [1, 0], e04: [2, 0], e17: [11, 0] });
    expect(result).toMatchObject({ unmatched: [], practiceTotal: 0 });
  });

  it('不看作答花了多久：結果裡沒有任何時間長度', () => {
    const result = tallyErrors(PATTERNS, [attempt()]);
    expect(Object.keys(result).sort()).toEqual(['patterns', 'practiceTotal', 'unmatched']);
    expect(Object.keys(result.patterns[0] ?? {}).sort()).toEqual(['chat', 'id', 'practice', 'recent']);
  });
});
