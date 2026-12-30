import { addDays } from './day';
import type { Axis, Day, ItemId, ItemState, LangId } from './types';

/** 自上次答對起，第 1／2／3／4 階各隔幾天到期。 */
export const INTERVALS: readonly number[] = [3, 7, 14, 30];
export const MAX_REPS = INTERVALS.length;

export interface AnswerInput {
  lang: LangId;
  itemId: ItemId;
  axis: Axis;
  ok: boolean;
  today: Day;
  /** ISO 時間，寫進 updatedAt。 */
  now: string;
  /** 同一題的出法，例如動詞的人稱。 */
  variant?: string;
}

function intervalFor(reps: number): number {
  const i = Math.min(Math.max(reps, 1), MAX_REPS) - 1;
  return INTERVALS[i] as number;
}

export function isDue(state: ItemState | undefined, today: Day): boolean {
  return state !== undefined && state.due <= today;
}

/**
 * 一次作答之後的新狀態。規則（docs/ARCHITECTURE.md 第 9 節）：
 * - 答錯：回第 0 階，狀態「弱」，明天到期。
 * - 答對，新題：第 1 階，3 天後到期，狀態「會」。
 * - 答對，已到期：升一階，從今天起算，狀態「會」。
 * - 答對，還沒到期，狀態「會」：不升階，到期日從今天重新起算。
 * - 答對，還沒到期，狀態「弱」：不變。這是當天答錯後再答對。
 */
export function applyAnswer(prev: ItemState | undefined, a: AnswerInput): ItemState {
  const identity = { lang: a.lang, itemId: a.itemId, axis: a.axis };

  if (a.ok && prev && prev.due > a.today && prev.status === 'weak') {
    return { ...prev, lastSeen: a.today, updatedAt: a.now };
  }

  const variants = a.variant
    ? { ...(prev?.variants ?? {}), [a.variant]: { at: a.today, ok: a.ok } }
    : prev?.variants;

  let reps: number;
  let due: Day;
  let lastCorrect = prev?.lastCorrect;
  const status = a.ok ? 'known' : 'weak';

  if (!a.ok) {
    reps = 0;
    due = addDays(a.today, 1);
  } else {
    lastCorrect = a.today;
    if (!prev) reps = 1;
    else if (prev.due <= a.today) reps = Math.min(prev.reps + 1, MAX_REPS);
    else reps = Math.max(prev.reps, 1);
    due = addDays(a.today, intervalFor(reps));
  }

  const changed = !prev || prev.status !== status;
  const next: ItemState = {
    ...identity,
    status,
    reps,
    due,
    lastSeen: a.today,
    statusSince: changed ? a.today : prev.statusSince,
    statusFrom: !prev ? 'new' : changed ? prev.status : prev.statusFrom,
    updatedAt: a.now,
  };
  if (lastCorrect !== undefined) next.lastCorrect = lastCorrect;
  if (variants !== undefined) next.variants = variants;
  return next;
}

/** 「到期 N」：到期日 ≤ 今天、而且有 drill 可出的題數。不算逾期幾天。 */
export function countDue(
  states: Iterable<ItemState>,
  today: Day,
  canDrill: (state: ItemState) => boolean = () => true,
): number {
  let n = 0;
  for (const s of states) if (s.due <= today && canDrill(s)) n++;
  return n;
}
