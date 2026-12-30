import { describe, expect, it } from 'vitest';
import { addDays, diffDays } from './day';
import { INTERVALS, applyAnswer, countDue, isDue, type AnswerInput } from './srs';
import type { ItemState } from './types';

const T0 = '2026-12-30';

function answer(prev: ItemState | undefined, ok: boolean, today: string, variant?: string): ItemState {
  const input: AnswerInput = { lang: 'de', itemId: 'n001', axis: 'say', ok, today, now: `${today}T09:00:00.000Z` };
  if (variant) input.variant = variant;
  return applyAnswer(prev, input);
}

describe('applyAnswer', () => {
  it('間隔是 3／7／14／30 天', () => {
    expect(INTERVALS).toEqual([3, 7, 14, 30]);
  });

  it('新題答對：第 1 階，3 天後到期，狀態會', () => {
    const s = answer(undefined, true, T0);
    expect(s).toMatchObject({
      lang: 'de',
      itemId: 'n001',
      axis: 'say',
      status: 'known',
      reps: 1,
      due: '2027-01-02',
      lastCorrect: T0,
      lastSeen: T0,
      statusSince: T0,
      statusFrom: 'new',
    });
  });

  it('新題答錯：第 0 階，狀態弱，明天到期，沒有 lastCorrect', () => {
    const s = answer(undefined, false, T0);
    expect(s).toMatchObject({ status: 'weak', reps: 0, due: '2026-12-31', statusFrom: 'new' });
    expect(s.lastCorrect).toBeUndefined();
  });

  it('每次到期答對升一階，到期日從答對那天起算，上限第 4 階', () => {
    let s = answer(undefined, true, T0);
    const days: number[] = [];
    let today = T0;
    for (let i = 0; i < 5; i++) {
      today = s.due;
      const next = answer(s, true, today);
      days.push(diffDays(today, next.due));
      s = next;
    }
    expect(days).toEqual([7, 14, 30, 30, 30]);
    expect(s.reps).toBe(4);
  });

  it('逾期很久才答對，也只升一階，而且從今天起算', () => {
    const first = answer(undefined, true, T0);
    const late = addDays(first.due, 40);
    const s = answer(first, true, late);
    expect(s.reps).toBe(2);
    expect(s.due).toBe(addDays(late, 7));
  });

  it('答錯：回第 0 階，狀態弱，明天到期，記得上一個狀態', () => {
    let s = answer(undefined, true, T0);
    s = answer(s, true, s.due);
    const day = s.due;
    const wrong = answer(s, false, day);
    expect(wrong).toMatchObject({ status: 'weak', reps: 0, due: addDays(day, 1), statusFrom: 'known', statusSince: day });
    expect(wrong.lastCorrect).toBe(s.lastCorrect);
  });

  it('弱的題隔天答對：變會，這就是「弱→會」', () => {
    const wrong = answer(undefined, false, T0);
    const next = answer(wrong, true, wrong.due);
    expect(next).toMatchObject({ status: 'known', reps: 1, statusFrom: 'weak', statusSince: wrong.due });
    expect(next.due).toBe(addDays(wrong.due, 3));
  });

  it('當天答錯後再答對：狀態、階數、到期日都不變', () => {
    const known = answer(undefined, true, T0);
    const day = known.due;
    const wrong = answer(known, false, day);
    const again = answer(wrong, true, day);
    expect(again.status).toBe('weak');
    expect(again.reps).toBe(0);
    expect(again.due).toBe(wrong.due);
    expect(again.statusFrom).toBe('known');
  });

  it('還沒到期又答對（狀態會）：不升階，到期日從今天重新起算', () => {
    let s = answer(undefined, true, T0);
    s = answer(s, true, s.due); // 第 2 階，7 天後到期
    const early = addDays(s.lastSeen, 2);
    const again = answer(s, true, early);
    expect(again.reps).toBe(2);
    expect(again.due).toBe(addDays(early, 7));
    expect(again.status).toBe('known');
    expect(again.statusSince).toBe(s.statusSince);
  });

  it('一題一天最多升一階', () => {
    const s1 = answer(undefined, true, T0);
    const s2 = answer(s1, true, T0);
    const s3 = answer(s2, true, T0);
    expect(s3.reps).toBe(1);
  });

  it('連續答錯不會重設 statusSince', () => {
    const w1 = answer(undefined, false, T0);
    const w2 = answer(w1, false, w1.due);
    expect(w2.statusSince).toBe(T0);
    expect(w2.statusFrom).toBe('new');
  });

  it('記下每個出法（人稱）上次的結果', () => {
    const a = answer(undefined, true, T0, 'ich');
    const b = answer(a, false, a.due, 'du');
    expect(b.variants).toEqual({ ich: { at: T0, ok: true }, du: { at: a.due, ok: false } });
  });

  it('當天答錯後再答對，不會把那個人稱的錯蓋掉', () => {
    const wrong = answer(undefined, false, T0, 'du');
    const again = answer(wrong, true, T0, 'du');
    expect(again.variants).toEqual({ du: { at: T0, ok: false } });
  });

  it('匯入的「弱」當天就到期，答對就變會', () => {
    const imported: ItemState = {
      lang: 'de',
      itemId: 'n001',
      axis: 'say',
      status: 'weak',
      reps: 0,
      due: T0,
      lastSeen: '2026-11-27',
      statusSince: '2026-11-27',
      statusFrom: 'new',
      updatedAt: '2026-11-27T20:58:12.271Z',
    };
    expect(answer(imported, true, T0)).toMatchObject({ status: 'known', reps: 1, statusFrom: 'weak' });
  });
});

describe('isDue／countDue', () => {
  it('到期日 ≤ 今天才算到期；沒有紀錄不算', () => {
    const s = answer(undefined, true, T0);
    expect(isDue(undefined, T0)).toBe(false);
    expect(isDue(s, addDays(s.due, -1))).toBe(false);
    expect(isDue(s, s.due)).toBe(true);
    expect(isDue(s, addDays(s.due, 10))).toBe(true);
  });

  it('只數有 drill 可出的題', () => {
    const a = answer(undefined, false, T0);
    const b = { ...answer(undefined, false, T0), itemId: 'c002' };
    const c = { ...answer(undefined, true, T0), itemId: 'n002' };
    const tomorrow = addDays(T0, 1);
    expect(countDue([a, b, c], tomorrow)).toBe(2);
    expect(countDue([a, b, c], tomorrow, (s) => s.itemId.startsWith('n'))).toBe(1);
  });
});
