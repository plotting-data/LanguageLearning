import { buildLoadedPack, type ContentService, type LoadedPack } from '../app/services/content';
import type { Plan } from '../content/schema/shared';
import type { ItemBase } from '../core/types';
import { caseDrill } from '../packs/de/drills/case.view';
import { nounDrill } from '../packs/de/drills/noun.view';
import { orderDrill } from '../packs/de/drills/order.view';
import { numberDrill, timeDrill } from '../packs/de/drills/readout.view';
import { sentenceDrill } from '../packs/de/drills/sentence.view';
import { verbDrill } from '../packs/de/drills/verb.view';
import { deLexicon } from '../packs/de/lexicon.logic';
import type { LangPack } from '../packs/types';
import { CASES, DE_META, DE_PLAN, ERRORS, GRAMMAR, NOUNS, NUMBERS, ORDERS, SENTENCES, TEXTS, TIMES, VERBS, WORDS } from './de-fixtures';
import { testContent } from './fixtures';

// 測試用的德文語言包：七個練習都在，內容是 de-fixtures.ts 的假資料。
// 跨類型的回合、檢視的畫面用這一包；只測名詞的舊測試用 fixtures.ts 那一包。

export const DE_TEST_DEF: LangPack = {
  id: 'de',
  name: '德文',
  files: { noun: 'nouns', verb: 'verbs', case: 'cases', order: 'orders', time: 'times', number: 'numbers', sentence: 'sentences', grammar: 'grammar', error: 'errors', text: 'texts', word: 'words' },
  planFile: 'plan',
  drills: [nounDrill, verbDrill, caseDrill, orderDrill, timeDrill, numberDrill, sentenceDrill],
  mainMode: 'type',
  speech: { locale: 'de-DE', prefer: ['Anna'], avoid: ['Markus'], sample: 'Guten Tag!' },
  lexicon: deLexicon,
  lexiconTypes: ['noun', 'verb', 'word'],
};

/** 有練習在用的型態。 */
export const DE_DRILL_ITEMS: Readonly<Record<string, readonly ItemBase[]>> = {
  noun: NOUNS,
  verb: VERBS,
  case: CASES,
  order: ORDERS,
  time: TIMES,
  number: NUMBERS,
  sentence: SENTENCES,
};

/** 檢視才用到的型態。 */
export const DE_VIEW_ITEMS: Readonly<Record<string, readonly ItemBase[]>> = { grammar: GRAMMAR, error: ERRORS, text: TEXTS, word: WORDS };

/** plan 給 null 是沒有週計畫（今天的複習就只出到期的，不會另外加沒練過的）。 */
export function dePack(items: Readonly<Record<string, readonly ItemBase[]>> = DE_DRILL_ITEMS, plan: Plan | null = DE_PLAN): LoadedPack {
  return buildLoadedPack(DE_TEST_DEF, DE_META, plan ?? undefined, new Map(Object.entries(items)));
}

export function deContent(pack: LoadedPack = dePack(), extra: Readonly<Record<string, readonly ItemBase[]>> = DE_VIEW_ITEMS): ContentService {
  return testContent(pack, extra);
}
