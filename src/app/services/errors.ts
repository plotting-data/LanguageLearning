import type { ErrorPattern } from '../../content/schema/shared';
import { tallyErrors, type PatternScope } from '../../core/errors';
import type { Attempt } from '../../core/types';
import type { StorageAdapter } from '../../storage/adapter';
import type { ErrorRow, PracticeMistake, UnmatchedRow } from '../../views/ErrorPatterns';
import type { LoadedPack } from './content';
import { hrefForLink, hrefForScope } from './links';

// 錯誤模式檢視要的資料：每個模式在對話批改錯幾次、在練習錯幾次。
// 模式的比對規則（match）圈到哪些題，用該 drill 的 pool() 算，和「去練」同一套。
// 這裡只讀作答紀錄，不寫。

export interface ErrorOverview {
  rows: ErrorRow[];
  unmatched: UnmatchedRow[];
}

/** 一個模式的比對規則圈到的題。規則指到這個語言包沒有的練習就當成沒有規則。 */
export function patternScope(pack: LoadedPack, pattern: ErrorPattern): PatternScope {
  const chat = pattern.examples.length;
  const match = pattern.match;
  const drill = match ? pack.def.drills.find((d) => d.id === match.drill) : undefined;
  if (!match || !drill) return { id: pattern.id, chat, itemIds: new Set() };
  const pool = drill.pool(pack.itemsOf(drill.itemType), match.where);
  const ids = pool.map((item) => item.id).filter((id) => !match.ids || match.ids.includes(id));
  return { id: pattern.id, chat, drill: drill.id, itemIds: new Set(ids) };
}

function mistake(attempt: Attempt): PracticeMistake {
  return { typed: attempt.typed, expected: attempt.expected, day: attempt.day };
}

export async function errorOverview(storage: StorageAdapter, pack: LoadedPack, patterns: readonly ErrorPattern[]): Promise<ErrorOverview> {
  const lang = pack.def.id;
  const scopes = patterns.map((pattern) => patternScope(pack, pattern));
  const tally = tallyErrors(scopes, await storage.listAttempts({ lang }));

  const rows = patterns.map((pattern, i): ErrorRow => {
    const scope = scopes[i] as PatternScope;
    const counted = tally.patterns[i];
    const hasRule = scope.drill !== undefined;
    return {
      pattern,
      chat: scope.chat,
      practice: hasRule ? (counted?.practice ?? 0) : undefined,
      recent: (counted?.recent ?? []).map(mistake),
      practiceHref: hasRule && pattern.match ? hrefForLink(lang, pattern.match) : undefined,
    };
  });

  const unmatched = tally.unmatched.map((rest): UnmatchedRow => {
    const drill = pack.def.drills.find((d) => d.id === rest.drill);
    return {
      label: drill?.label ?? rest.drill,
      count: rest.count,
      recent: rest.recent.map(mistake),
      href: drill ? hrefForScope(lang, { drill: drill.id }) : undefined,
    };
  });

  return { rows, unmatched };
}
