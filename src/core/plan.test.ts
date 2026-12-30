import { describe, expect, it } from 'vitest';
import { matchesWhere } from './drill';
import { currentSegmentIndex, readPlanProgress, segmentPassed, segmentScopes, type PlanLike } from './plan';

const plan: PlanLike = {
  segments: [
    {
      id: 'w1',
      tasks: [
        { id: 'w1.v1', kind: 'verbs', link: { drill: 'de.verb', where: { sets: 'core' } } },
        { id: 'w1.n1', kind: 'nouns', link: { drill: 'de.noun', where: { theme: ['furniture', 'objects'] } } },
        { id: 'w1.out1', kind: 'output' },
        { id: 'w1.check', kind: 'check', link: { drill: 'de.verb', where: { sets: 'core' } } },
      ],
    },
    {
      id: 'w2',
      tasks: [
        { id: 'w2.g1', kind: 'grammar', link: { view: 'grammar', ids: ['g02'] } as never },
        { id: 'w2.check', kind: 'check' },
      ],
    },
    { id: 'w3', tasks: [{ id: 'w3.out1', kind: 'output' }] },
  ],
};

describe('週計畫：目前在哪一段', () => {
  it('沒有勾選時在第 1 段', () => {
    expect(currentSegmentIndex(plan, {})).toBe(0);
  });

  it('驗收勾完才進下一段；其他項目勾不勾不影響', () => {
    expect(currentSegmentIndex(plan, { 'w1.v1': '2026-12-30', 'w1.n1': '2026-12-30' })).toBe(0);
    expect(currentSegmentIndex(plan, { 'w1.check': '2026-12-30' })).toBe(1);
  });

  it('沒有驗收項的段，全部勾完才算過', () => {
    const done = { 'w1.check': '2026-12-30', 'w2.check': '2026-12-31' };
    expect(currentSegmentIndex(plan, done)).toBe(2);
    expect(segmentPassed(plan.segments[2]!, done)).toBe(false);
    expect(segmentPassed(plan.segments[2]!, { ...done, 'w3.out1': '2027-01-02' })).toBe(true);
  });

  it('全部過了就停在最後一段', () => {
    const done = { 'w1.check': 'x', 'w2.check': 'x', 'w3.out1': 'x' };
    expect(currentSegmentIndex(plan, done)).toBe(2);
  });

  it('前面的段沒過，後面勾了也不會跳過去', () => {
    expect(currentSegmentIndex(plan, { 'w2.check': '2026-12-30' })).toBe(0);
  });

  it('沒有段回 -1', () => {
    expect(currentSegmentIndex({ segments: [] }, {})).toBe(-1);
  });
});

describe('segmentScopes', () => {
  it('只取去練的連結，重複的只留一個', () => {
    expect(segmentScopes(plan.segments[0]!)).toEqual([
      { drill: 'de.verb', where: { sets: 'core' } },
      { drill: 'de.noun', where: { theme: ['furniture', 'objects'] } },
    ]);
  });

  it('檢視連結不是練習範圍', () => {
    expect(segmentScopes(plan.segments[1]!)).toEqual([]);
  });
});

describe('readPlanProgress', () => {
  it('讀不懂的東西當成沒有勾選', () => {
    expect(readPlanProgress(undefined)).toEqual({ done: {} });
    expect(readPlanProgress({ done: { 'w1.v1': '2026-12-30', bad: 3 } })).toEqual({ done: { 'w1.v1': '2026-12-30' } });
  });
});

describe('matchesWhere', () => {
  const noun = { id: 'n001', theme: 'furniture', gender: 'm', sets: ['core', 'must'] };

  it('沒有條件就全部符合', () => {
    expect(matchesWhere(noun)).toBe(true);
    expect(matchesWhere(noun, {})).toBe(true);
  });

  it('單一值要相等；陣列是其中一個就好', () => {
    expect(matchesWhere(noun, { theme: 'furniture' })).toBe(true);
    expect(matchesWhere(noun, { theme: 'office' })).toBe(false);
    expect(matchesWhere(noun, { theme: ['office', 'furniture'] })).toBe(true);
  });

  it('多個條件要全部成立', () => {
    expect(matchesWhere(noun, { theme: 'furniture', gender: 'f' })).toBe(false);
    expect(matchesWhere(noun, { theme: 'furniture', gender: 'm' })).toBe(true);
  });

  it('項目的欄位是陣列時，有交集就算', () => {
    expect(matchesWhere(noun, { sets: 'core' })).toBe(true);
    expect(matchesWhere(noun, { sets: 'other' })).toBe(false);
    expect(matchesWhere({ id: 'v009' }, { sets: 'core' })).toBe(false);
  });

  it('布林條件看欄位有沒有值', () => {
    expect(matchesWhere({ must: true }, { must: true })).toBe(true);
    expect(matchesWhere({}, { must: true })).toBe(false);
    expect(matchesWhere({}, { must: false })).toBe(true);
  });
});
