import type { PackMeta, Plan } from '../content/schema/shared';
import type { Clock } from '../core/day';
import { seededRng, type Rng } from '../core/rng';
import type { ItemBase } from '../core/types';
import { nounDrill } from '../packs/de/drills/noun.view';
import type { Noun } from '../packs/de/schema';
import type { LangPack } from '../packs/types';
import { buildLoadedPack, type ContentService, type LoadedPack } from '../app/services/content';

// 測試用的小語言包：十幾個名詞、兩段週計畫。都是假資料，不含任何真實的個人內容。

export const TEST_META: PackMeta = {
  schemaVersion: 1,
  lang: 'de',
  name: '德文',
  themes: [
    { id: 'furniture', label: '家具' },
    { id: 'food', label: '食物' },
    { id: 'jobs', label: '職業' },
  ],
  tags: {},
  labels: { gender: { m: 'der', f: 'die', n: 'das', pl: '複數' } },
};

function noun(n: number, de: string, gender: Noun['gender'], zh: string, theme: string, extra: Partial<Noun> = {}): Noun {
  return {
    id: `n${String(n).padStart(3, '0')}`,
    type: 'noun',
    de,
    gender,
    zh,
    theme,
    order: n,
    addedOn: '2026-01-01',
    rev: 1,
    ...extra,
  };
}

export const TEST_NOUNS: Noun[] = [
  noun(1, 'Tisch', 'm', '桌子', 'furniture', { plural: 'Tische' }),
  noun(2, 'Stuhl', 'm', '椅子', 'furniture', { plural: 'Stühle', note: '複數變音 ü' }),
  noun(3, 'Lampe', 'f', '燈', 'furniture', { plural: 'Lampen' }),
  noun(4, 'Bett', 'n', '床', 'furniture', { plural: 'Betten' }),
  noun(5, 'Regal', 'n', '架子', 'furniture', { plural: 'Regale' }),
  noun(6, 'Sofa', 'n', '沙發', 'furniture', { plural: 'Sofas' }),
  noun(7, 'Brot', 'n', '麵包', 'food', { plural: 'Brote' }),
  noun(8, 'Milch', 'f', '牛奶', 'food'),
  noun(9, 'Apfel', 'm', '蘋果', 'food', { plural: 'Äpfel' }),
  noun(10, 'Käse', 'm', '起司', 'food'),
  noun(11, 'Suppe', 'f', '湯', 'food', { plural: 'Suppen' }),
  noun(12, 'Ei', 'n', '蛋', 'food', { plural: 'Eier' }),
  noun(13, 'Lehrer', 'm', '老師', 'jobs', { plural: 'Lehrer', fem: 'Lehrerin' }),
  noun(14, 'Arzt', 'm', '醫生', 'jobs', { plural: 'Ärzte', fem: 'Ärztin' }),
];

/** 每個名詞的正確答案（冠詞加單字）。 */
export function rightAnswer(n: Pick<Noun, 'de' | 'gender'>): string {
  return `${{ m: 'der', f: 'die', n: 'das', pl: 'die' }[n.gender]} ${n.de}`;
}

export const TEST_PLAN: Plan = {
  daily: [],
  segments: [
    {
      id: 'w1',
      title: '第一段',
      tasks: [
        { id: 'w1.n1', kind: 'nouns', label: '名詞：家具', link: { drill: 'de.noun', where: { theme: 'furniture' } } },
        { id: 'w1.v1', kind: 'verbs', label: '動詞（還沒有這個練習）', link: { drill: 'de.verb', where: { sets: 'core' } } },
        { id: 'w1.check', kind: 'check', label: '驗收' },
      ],
    },
    {
      id: 'w2',
      title: '第二段',
      tasks: [
        { id: 'w2.n1', kind: 'nouns', label: '名詞：食物', link: { drill: 'de.noun', where: { theme: 'food' } } },
        { id: 'w2.check', kind: 'check', label: '驗收' },
      ],
    },
  ],
};

export const TEST_DEF: LangPack = {
  id: 'de',
  name: '德文',
  files: { noun: 'nouns' },
  planFile: 'plan',
  drills: [nounDrill],
  mainMode: 'type',
  speech: { locale: 'de-DE', prefer: ['Anna'], avoid: ['Markus'], sample: 'Guten Tag!' },
};

export function testPack(
  nouns: readonly Noun[] = TEST_NOUNS,
  plan: Plan | undefined = TEST_PLAN,
  meta: PackMeta = TEST_META,
): LoadedPack {
  return buildLoadedPack(TEST_DEF, meta, plan, new Map<string, readonly ItemBase[]>([['noun', nouns]]));
}

/** extra：沒有練習在用的型態（文法卡、錯誤模式、文章）的項目，鍵是型態。 */
export function testContent(pack: LoadedPack = testPack(), extra: Readonly<Record<string, readonly ItemBase[]>> = {}): ContentService {
  return { load: async () => pack, loadItems: async (_lang, type) => extra[type] ?? pack.itemsOf(type) };
}

/** 可以手動撥動的時鐘。 */
export function fixedClock(iso = '2026-12-30T09:00:00'): Clock & { set(next: string): void; advanceDays(n: number): void } {
  let now = new Date(iso);
  return {
    now: () => new Date(now),
    set(next) {
      now = new Date(next);
    },
    advanceDays(n) {
      now = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, now.getHours(), now.getMinutes());
    },
  };
}

export function counterIds(prefix = 'id'): () => string {
  let n = 0;
  return () => `${prefix}-${++n}`;
}

export function testRng(seed = 42): Rng {
  return seededRng(seed);
}
