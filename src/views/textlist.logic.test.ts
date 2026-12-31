import { describe, expect, it } from 'vitest';
import type { TextItem } from '../content/schema/shared';
import { dayTitle, groupTexts } from './textlist.logic';

// 文章清單的分組。句子都是測試用自己編的。

const text = (id: string, order: number, over: Partial<TextItem> = {}): TextItem => ({
  id,
  type: 'text',
  title: `測試用的文章 ${id}`,
  kind: 'dialogue',
  level: 1,
  lines: [{ text: 'Ist der Test grün?', zh: '測試是綠的嗎？', speaker: 'A' }],
  order,
  addedOn: '2026-12-31',
  rev: 1,
  ...over,
});
const isClass = (id: string) => id.startsWith('ptx');
const ids = (list: readonly TextItem[]) => list.map((t) => t.id);

describe('文章清單的分組', () => {
  it('沒有課堂的對話：照難度分級，裡面照 order', () => {
    const texts = [text('tx003', 3, { level: 2 }), text('tx002', 2), text('tx001', 1)];
    for (const groups of [groupTexts(texts), groupTexts(texts, isClass)]) {
      expect(groups.classes).toEqual([]);
      expect(groups.levels.map((g) => [g.level, ids(g.texts)])).toEqual([[1, ['tx001', 'tx002']], [2, ['tx003']]]);
    }
    expect(groupTexts([], isClass)).toEqual({ classes: [], levels: [] });
  });

  it('課堂的對話自己一組，照放上去的那一天分，新的在前；不會又出現在分級裡', () => {
    const texts = [
      text('ptx001', 10001, { level: 1 }),
      text('ptx002', 10002, { level: 2 }),
      text('ptx004', 10004, { level: 2, addedOn: '2027-01-07' }),
      text('ptx003', 10003, { level: 2, addedOn: '2027-01-07' }),
      text('tx001', 1),
      text('tx012', 10012, { level: 2 }),
    ];
    const groups = groupTexts(texts, isClass);
    expect(groups.classes.map((c) => [c.day, ids(c.texts)])).toEqual([
      ['2027-01-07', ['ptx003', 'ptx004']],
      ['2026-12-31', ['ptx001', 'ptx002']],
    ]);
    expect(groups.levels.map((g) => [g.level, ids(g.texts)])).toEqual([[1, ['tx001']], [2, ['tx012']]]);
    // 一篇不多、一篇不少。
    const all = [...groups.classes.flatMap((c) => ids(c.texts)), ...groups.levels.flatMap((g) => ids(g.texts))];
    expect(all.sort()).toEqual(ids(texts).sort());
  });

  it('這週要練的那一篇排在它那一組的第一個，其他的順序不變', () => {
    const texts = [1, 2, 3, 4].map((n) => text(`ptx00${n}`, 10000 + n));
    expect(ids(groupTexts(texts, isClass, 'ptx003').classes[0]?.texts ?? [])).toEqual(['ptx003', 'ptx001', 'ptx002', 'ptx004']);
    // 指到公開的文章，或指到不存在的：什麼都不換位置。
    const mixed = [...texts, text('tx001', 1), text('tx002', 2)];
    for (const first of ['tx002', 'ptx999', undefined]) {
      const groups = groupTexts(mixed, isClass, first);
      expect(ids(groups.classes[0]?.texts ?? [])).toEqual(ids(texts));
      expect(ids(groups.levels[0]?.texts ?? [])).toEqual(['tx001', 'tx002']);
    }
  });

  it('不改動傳進來的陣列', () => {
    const texts = [text('ptx002', 10002), text('ptx001', 10001), text('tx001', 1)];
    groupTexts(texts, isClass, 'ptx002');
    expect(ids(texts)).toEqual(['ptx002', 'ptx001', 'tx001']);
  });

  it('日期的寫法', () => {
    expect(dayTitle('2026-12-31')).toBe('12 月 31 日');
    expect(dayTitle('2027-01-07')).toBe('1 月 7 日');
  });
});
