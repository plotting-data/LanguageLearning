import { describe, expect, it } from 'vitest';
import type { Sentence } from '../content/schema/shared';
import { SENTENCES } from '../test/de-fixtures';
import { countBySource, groupSentences, isSourceFilter } from './sentences.logic';

const shape = (groups: ReturnType<typeof groupSentences>) => groups.map((g) => [g.source, g.lesson ?? null, g.items.map((s) => s.id)]);

describe('groupSentences：句子庫的分組', () => {
  it('我寫的在前，課本依課分組', () => {
    expect(shape(groupSentences(SENTENCES, 'all'))).toEqual([
      ['own', null, ['s001', 's002']],
      ['textbook', 'L1', ['tb001', 'tb002']],
      ['textbook', 'L2', ['tb010']],
    ]);
  });

  it('篩來源：只看我寫的、只看課本', () => {
    expect(shape(groupSentences(SENTENCES, 'own'))).toEqual([['own', null, ['s001', 's002']]]);
    expect(groupSentences(SENTENCES, 'textbook').map((g) => g.lesson)).toEqual(['L1', 'L2']);
  });

  it('照 order 排，不管內容檔裡的順序；課照第一次出現的順序', () => {
    const shuffled = [...SENTENCES].reverse();
    expect(shape(groupSentences(shuffled, 'all'))).toEqual(shape(groupSentences(SENTENCES, 'all')));
  });

  it('搜尋：德文或中文裡有這串字就算，不分大小寫；空的組不列', () => {
    expect(shape(groupSentences(SENTENCES, 'all', 'TISCH'))).toEqual([['own', null, ['s001']]]);
    expect(shape(groupSentences(SENTENCES, 'all', '奧地利'))).toEqual([['textbook', 'L1', ['tb002']]]);
    expect(groupSentences(SENTENCES, 'all', '  ')).toHaveLength(3);
    expect(groupSentences(SENTENCES, 'all', 'xyz 沒有')).toEqual([]);
  });

  it('對話裡給的句子排在最後；課本的句子沒寫課就自己一組', () => {
    const extra: Sentence[] = [
      ...SENTENCES,
      { id: 's099', type: 'sentence', text: 'Alles klar.', zh: '沒問題。', source: 'claude', tags: [], order: 5, addedOn: '2026-01-01', rev: 1 },
      { id: 'tb099', type: 'sentence', text: 'Na ja.', zh: '嗯。', source: 'textbook', tags: [], order: 199, addedOn: '2026-01-01', rev: 1 },
    ];
    expect(shape(groupSentences(extra, 'all')).map((g) => [g[0], g[1]])).toEqual([
      ['own', null],
      ['textbook', 'L1'],
      ['textbook', 'L2'],
      ['textbook', null],
      ['claude', null],
    ]);
  });

  it('countBySource：篩選鈕上的數字', () => {
    expect(countBySource(SENTENCES)).toEqual({ all: 5, own: 2, textbook: 3 });
  });

  it('isSourceFilter：網址上看不懂的值不算', () => {
    expect(isSourceFilter('own')).toBe(true);
    expect(isSourceFilter('all')).toBe(true);
    expect(isSourceFilter('nope')).toBe(false);
    expect(isSourceFilter(undefined)).toBe(false);
  });
});
