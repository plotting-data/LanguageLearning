import type { Attempt, DrillId, ItemId } from './types';

// 錯誤模式的統計：把練習裡的錯題歸到模式。純函式。
//
// 一個模式有兩種次數：
// - 對話批改：內容裡記的例子數（examples.length）。
// - 練習：作答紀錄裡算錯的那些，題目落在這個模式的範圍（match）裡就算一次。
// 範圍裡有哪些題由呼叫端算好傳進來（用該 drill 的 pool()，和「去練」同一套）。

/** 一個模式，以及它的比對規則圈到的題。 */
export interface PatternScope {
  id: string;
  /** 對話批改錯了幾次。 */
  chat: number;
  /** 比對規則指的 drill。沒有規則就是 undefined。 */
  drill?: DrillId | undefined;
  /** 比對規則圈到的題。沒有規則就是空的。 */
  itemIds: ReadonlySet<ItemId>;
}

export interface PatternTally {
  id: string;
  chat: number;
  /** 練習裡錯了幾次。 */
  practice: number;
  /** 練習裡最近錯的幾筆，新的在前。 */
  recent: Attempt[];
}

export interface DrillTally {
  drill: DrillId;
  /** 歸不到任何模式的錯題幾次。 */
  count: number;
  recent: Attempt[];
}

export interface ErrorTally {
  patterns: PatternTally[];
  /** 歸不到模式的，依練習分。次數多的在前。 */
  unmatched: DrillTally[];
  /** 練習裡總共錯了幾次。 */
  practiceTotal: number;
}

/**
 * 這筆作答算不算錯。看的是覆寫之後的結果：
 * 結算頁標成「會」的不算錯（打錯字）；猜對但標成「弱」的算錯。
 * 新題第一次見面就答錯的那一筆（fresh）不算：還沒學過，不是哪一種錯。
 */
export function countsAsWrong(attempt: Pick<Attempt, 'ok' | 'overridden' | 'fresh'>): boolean {
  if (attempt.fresh) return false;
  if (attempt.overridden !== undefined) return attempt.overridden === 'weak';
  return !attempt.ok;
}

/** 每個模式、每個練習各留幾筆最近的錯題。 */
export const RECENT_LIMIT = 5;

export function tallyErrors(patterns: readonly PatternScope[], attempts: readonly Attempt[]): ErrorTally {
  const wrong = attempts.filter(countsAsWrong).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  const tallies = patterns.map((p): PatternTally => ({ id: p.id, chat: p.chat, practice: 0, recent: [] }));
  const unmatched = new Map<DrillId, DrillTally>();

  for (const attempt of wrong) {
    let matched = false;
    patterns.forEach((pattern, i) => {
      if (pattern.drill !== attempt.drill || !pattern.itemIds.has(attempt.itemId)) return;
      matched = true;
      const tally = tallies[i] as PatternTally;
      tally.practice++;
      if (tally.recent.length < RECENT_LIMIT) tally.recent.push(attempt);
    });
    if (matched) continue;
    let rest = unmatched.get(attempt.drill);
    if (!rest) {
      rest = { drill: attempt.drill, count: 0, recent: [] };
      unmatched.set(attempt.drill, rest);
    }
    rest.count++;
    if (rest.recent.length < RECENT_LIMIT) rest.recent.push(attempt);
  }

  return {
    patterns: tallies,
    unmatched: [...unmatched.values()].sort((a, b) => b.count - a.count || (a.drill < b.drill ? -1 : 1)),
    practiceTotal: wrong.length,
  };
}
