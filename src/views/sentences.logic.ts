import type { Sentence } from '../content/schema/shared';

// 句子庫的篩選與分組。純函式。

export const SOURCE_FILTERS = ['all', 'own', 'textbook'] as const;
export type SourceFilter = (typeof SOURCE_FILTERS)[number];

export function isSourceFilter(value: unknown): value is SourceFilter {
  return (SOURCE_FILTERS as readonly unknown[]).includes(value);
}

export interface SentenceGroup {
  /** 分組的鍵，畫面上當 key 用。 */
  key: string;
  source: Sentence['source'];
  /** 課本的句子依課分組；其他來源沒有。 */
  lesson?: string;
  items: Sentence[];
}

/** 搜尋：德文或中文裡有這串字就算，不分大小寫。 */
function matchesQuery(sentence: Sentence, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === '') return true;
  return sentence.text.toLowerCase().includes(q) || sentence.zh.toLowerCase().includes(q);
}

/**
 * 句子庫的分組：我寫的在前，接著課本依課（照內容裡出現的順序），最後是對話裡給的。
 * 空的組不列。
 */
export function groupSentences(sentences: readonly Sentence[], filter: SourceFilter, query = ''): SentenceGroup[] {
  const sorted = [...sentences].sort((a, b) => a.order - b.order);
  const groups = new Map<string, SentenceGroup>();
  for (const sentence of sorted) {
    if (filter !== 'all' && sentence.source !== filter) continue;
    if (!matchesQuery(sentence, query)) continue;
    const lesson = sentence.source === 'textbook' ? sentence.lesson : undefined;
    const key = `${sentence.source}|${lesson ?? ''}`;
    let group = groups.get(key);
    if (!group) {
      group = { key, source: sentence.source, items: [], ...(lesson !== undefined ? { lesson } : {}) };
      groups.set(key, group);
    }
    group.items.push(sentence);
  }
  const rank = { own: 0, textbook: 1, claude: 2 } as const;
  // 同一個來源裡維持出現的順序（Map 保留插入順序，sort 是穩定的）。
  return [...groups.values()].sort((a, b) => rank[a.source] - rank[b.source]);
}

/** 各來源有幾句，給篩選鈕上的數字。 */
export function countBySource(sentences: readonly Sentence[]): Record<SourceFilter, number> {
  return {
    all: sentences.length,
    own: sentences.filter((s) => s.source === 'own').length,
    textbook: sentences.filter((s) => s.source === 'textbook').length,
  };
}
