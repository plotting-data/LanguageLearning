import { describe, expect, it } from 'vitest';
import { addDays } from './day';
import { INTERVALS, STABLE_REPS, applyAnswer, countDue, dueForecast, standingOf, type AnswerInput } from './srs';
import type { ItemState } from './types';

// 計畫頁上的「穩了／正在記」和「哪一天到期幾題」。只是把狀態讀出來，排到期的規則不看這些。
const T0 = '2026-12-30';

function answer(prev: ItemState | undefined, ok: boolean, today: string, itemId = 'n001'): ItemState {
  const input: AnswerInput = { lang: 'de', itemId, axis: 'say', ok, today, now: `${today}T09:00:00.000Z` };
  return applyAnswer(prev, input);
}

/** 每次都在到期那天答對，答 times 次。 */
function rightOnDue(times: number, itemId = 'n001'): ItemState {
  let s = answer(undefined, true, T0, itemId);
  for (let i = 1; i < times; i++) s = answer(s, true, s.due, itemId);
  return s;
}

describe('穩了／正在記', () => {
  it('門檻是隔了一週再考還答對：通過 3 天和 7 天那兩次間隔', () => {
    expect(STABLE_REPS).toBe(3);
    expect(INTERVALS.slice(0, 2)).toEqual([3, 7]);
    expect(standingOf(rightOnDue(1))).toBe('learning');
    expect(standingOf(rightOnDue(2))).toBe('learning');
    expect(standingOf(rightOnDue(3))).toBe('stable');
    expect(standingOf(rightOnDue(5))).toBe('stable');
  });

  it('答錯就回到正在記，不管原本到第幾階', () => {
    const stable = rightOnDue(4);
    expect(standingOf(stable)).toBe('stable');
    expect(standingOf(answer(stable, false, stable.due))).toBe('learning');
  });

  it('畢業的算穩了', () => {
    let s = rightOnDue(INTERVALS.length);
    s = answer(s, true, s.due);
    expect(s.retired).toBeDefined();
    expect(standingOf(s)).toBe('stable');
  });

  it('還沒到期就又答對不會升階，所以也不會因此變成穩了', () => {
    const young = rightOnDue(2);
    expect(standingOf(answer(young, true, addDays(young.lastSeen, 1)))).toBe('learning');
  });
});

describe('哪一天到期幾題', () => {
  const due = (itemId: string, day: string, over: Partial<ItemState> = {}): ItemState => ({ ...rightOnDue(1, itemId), due: day, ...over });

  it('今天（含之前就到期的）、明天、接下來一週（後天起的六天）；更之後的不算', () => {
    const states = [
      due('a', addDays(T0, -5)),
      due('b', T0),
      due('c', addDays(T0, 1)),
      due('d', addDays(T0, 2)),
      due('e', addDays(T0, 7)),
      due('f', addDays(T0, 8)),
    ];
    expect(dueForecast(states, T0)).toEqual({ today: 2, tomorrow: 1, week: 2 });
  });

  it('今天那一格和「到期 N」是同一個數', () => {
    const states = [due('a', addDays(T0, -5)), due('b', T0), due('c', addDays(T0, 1)), due('z', T0, { retired: T0 })];
    expect(dueForecast(states, T0).today).toBe(countDue(states, T0));
  });

  it('畢業的不算；沒有練習可出的不算', () => {
    const states = [due('a', T0, { retired: T0 }), due('b', T0), due('gone', T0)];
    expect(dueForecast(states, T0, (s) => s.itemId !== 'gone')).toEqual({ today: 1, tomorrow: 0, week: 0 });
  });

  it('沒有任何狀態：都是 0', () => {
    expect(dueForecast([], T0)).toEqual({ today: 0, tomorrow: 0, week: 0 });
  });
});
