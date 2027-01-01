import { weekdayOf } from './day';
import { LANG_IDS, type Day, type LangId, type ScheduleSlot } from './types';

// 週表：星期幾 → 語言或彈性。只回答一件事：今天是哪個語言。
// 三種時間互不引用：這個模組不引用 srs 與 plan，也不看幾天沒碰。

/** 彈性日預設做的語言（只做第一步：複習）。 */
export const FLEX_LANG: LangId = 'de';

/** 點週表的一格，照這個順序換成下一個：有語言包的在前。 */
export const SLOT_CYCLE: readonly ScheduleSlot[] = ['de', 'fr', 'en', 'ja', 'es', 'flex'];

/** 一週的顯示順序：週一到週日（0 是週日）。 */
export const WEEK_ORDER: readonly number[] = [1, 2, 3, 4, 5, 6, 0];

export type Schedule = Readonly<Record<string, ScheduleSlot>>;

function isSlot(value: unknown): value is ScheduleSlot {
  return value === 'flex' || (LANG_IDS as readonly unknown[]).includes(value);
}

/** 星期幾（0 是週日）排的是什麼。沒設定的日子是彈性。 */
export function slotOf(schedule: Schedule, weekday: number): ScheduleSlot {
  const slot = schedule[String(weekday)];
  return isSlot(slot) ? slot : 'flex';
}

export interface Suggestion {
  /** 今天是哪個語言。彈性日是 FLEX_LANG。 */
  lang: LangId;
  /** 彈性日：只有第一步。 */
  flex: boolean;
}

/** 今天是哪個語言。 */
export function suggestFor(schedule: Schedule, day: Day): Suggestion {
  const slot = slotOf(schedule, weekdayOf(day));
  return slot === 'flex' ? { lang: FLEX_LANG, flex: true } : { lang: slot, flex: false };
}

/** 點一下之後換成哪一個。 */
export function nextSlot(slot: ScheduleSlot): ScheduleSlot {
  const i = SLOT_CYCLE.indexOf(slot);
  return SLOT_CYCLE[(i + 1) % SLOT_CYCLE.length] as ScheduleSlot;
}

/** 把星期幾那一格換成下一個，回傳新的週表。 */
export function cycleSlot(schedule: Schedule, weekday: number): Record<string, ScheduleSlot> {
  return { ...schedule, [String(weekday)]: nextSlot(slotOf(schedule, weekday)) };
}

/**
 * 週表上排到的語言：使用者現在主要在練的。首頁只列這幾個，其他的收起來。
 * 有彈性日（含還沒設定的日子）時，加上彈性日預設做的那個語言。
 */
export function scheduledLangs(schedule: Schedule): Set<LangId> {
  const out = new Set<LangId>();
  for (const weekday of WEEK_ORDER) {
    const slot = slotOf(schedule, weekday);
    out.add(slot === 'flex' ? FLEX_LANG : slot);
  }
  return out;
}

/** 整張都還沒設定過。 */
export function isScheduleUnset(schedule: Schedule): boolean {
  return WEEK_ORDER.every((weekday) => !isSlot(schedule[String(weekday)]));
}
