import { addDays } from './day';
import type { Axis, Day, ItemId, ItemState, LangId } from './types';

/** 自上次答對起，第 1 到第 7 階各隔幾天到期。最後一階到期後答對就畢業。 */
export const INTERVALS: readonly number[] = [3, 7, 14, 30, 60, 120, 240];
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
  /** 新題第一次答錯之後，同一輪最後再問的那一次。 */
  again?: boolean;
}

function intervalFor(reps: number): number {
  const i = Math.min(Math.max(reps, 1), MAX_REPS) - 1;
  return INTERVALS[i] as number;
}

/** 畢業的題不算到期。 */
export function isDue(state: ItemState | undefined, today: Day): boolean {
  return state !== undefined && state.retired === undefined && state.due <= today;
}

/**
 * 一次作答之後的新狀態。規則（docs/ARCHITECTURE.md 第 9 節）：
 * - 答錯：回第 0 階，狀態「弱」，明天到期；畢業的題也一樣，畢業取消。
 * - 答對，新題：第 1 階，3 天後到期，狀態「會」。
 * - 答對，新題的再問一次（again）：第 0 階，明天到期，狀態「會」。
 * - 答對，已到期：升一階，從今天起算，狀態「會」。已經在最後一階就畢業。
 * - 答對，還沒到期，狀態「會」：不升階，到期日從今天重新起算（第 0 階的不動）。
 * - 答對，還沒到期，狀態「弱」：不變。這是當天答錯後再答對。
 * - 答對，已經畢業：只記看過，不再排到期。
 */
export function applyAnswer(prev: ItemState | undefined, a: AnswerInput): ItemState {
  const identity = { lang: a.lang, itemId: a.itemId, axis: a.axis };

  if (a.ok && prev && prev.retired === undefined && prev.due > a.today && prev.status === 'weak') {
    return { ...prev, lastSeen: a.today, updatedAt: a.now };
  }

  const variants = a.variant
    ? { ...(prev?.variants ?? {}), [a.variant]: { at: a.today, ok: a.ok } }
    : prev?.variants;

  let reps: number;
  let due: Day;
  let retired: Day | undefined;
  let lastCorrect = prev?.lastCorrect;
  const status = a.ok ? 'known' : 'weak';

  if (!a.ok) {
    reps = 0;
    due = addDays(a.today, 1);
  } else {
    lastCorrect = a.today;
    if (!prev) {
      reps = a.again ? 0 : 1;
      due = addDays(a.today, a.again ? 1 : intervalFor(reps));
    } else if (prev.retired !== undefined) {
      reps = prev.reps;
      due = prev.due;
      retired = prev.retired;
    } else if (prev.due <= a.today) {
      if (prev.reps >= MAX_REPS) {
        reps = MAX_REPS;
        due = a.today;
        retired = a.today;
      } else {
        reps = prev.reps + 1;
        due = addDays(a.today, intervalFor(reps));
      }
    } else {
      // 還沒到期就又答對：不升階。第 0 階（新題再問一次答對的）維持明天到期。
      reps = prev.reps;
      due = reps === 0 ? prev.due : addDays(a.today, intervalFor(reps));
    }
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
  if (retired !== undefined) next.retired = retired;
  if (lastCorrect !== undefined) next.lastCorrect = lastCorrect;
  if (variants !== undefined) next.variants = variants;
  return next;
}

/** 「到期 N」：到期日 ≤ 今天、沒有畢業、而且有 drill 可出的題數。不算逾期幾天。 */
export function countDue(
  states: Iterable<ItemState>,
  today: Day,
  canDrill: (state: ItemState) => boolean = () => true,
): number {
  let n = 0;
  for (const s of states) if (isDue(s, today) && canDrill(s)) n++;
  return n;
}

/**
 * 「穩了」的門檻：通過了 3 天和 7 天那兩次間隔（第 3 階以上），也就是隔了一週再考還答對。
 * 計畫頁和語言首頁用它分「穩了」和「正在記」（docs/ARCHITECTURE.md 25.5）；排到期不看它。
 */
export const STABLE_REPS = 3;

export type Standing = 'stable' | 'learning';

/** 練過的一題現在算哪一種。畢業的算穩了；弱的不管原本到第幾階都還在記。 */
export function standingOf(state: ItemState): Standing {
  if (state.retired !== undefined) return 'stable';
  return state.status === 'known' && state.reps >= STABLE_REPS ? 'stable' : 'learning';
}

export interface DueForecast {
  /** 到期日 ≤ 今天。不分逾期幾天。 */
  today: number;
  tomorrow: number;
  /** 接下來一週：後天起的六天。 */
  week: number;
}

/** 之後幾天各有幾題到期。畢業的不算；canDrill 和 countDue 的一樣，只數有練習可出的。 */
export function dueForecast(
  states: Iterable<ItemState>,
  today: Day,
  canDrill: (state: ItemState) => boolean = () => true,
): DueForecast {
  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(today, 7);
  const out: DueForecast = { today: 0, tomorrow: 0, week: 0 };
  for (const s of states) {
    if (s.retired !== undefined || !canDrill(s)) continue;
    if (s.due <= today) out.today++;
    else if (s.due === tomorrow) out.tomorrow++;
    else if (s.due <= weekEnd) out.week++;
  }
  return out;
}
