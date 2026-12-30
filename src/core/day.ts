import type { Day } from './types';

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };

/** 本地日期。一天的分界是本地半夜。 */
export function toDay(date: Date): Day {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isDay(value: unknown): value is Day {
  if (typeof value !== 'string') return false;
  const m = DAY_RE.exec(value);
  if (!m) return false;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return fromUtcMs(ms) === value;
}

function toUtcMs(day: Day): number {
  const m = DAY_RE.exec(day);
  if (!m) throw new Error(`不是日期：${day}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function fromUtcMs(ms: number): Day {
  return new Date(ms).toISOString().slice(0, 10);
}

/** 日期加減只在日曆上算，不經過時區，所以不受日光節約影響。 */
export function addDays(day: Day, n: number): Day {
  return fromUtcMs(toUtcMs(day) + n * MS_PER_DAY);
}

/** to 減 from，單位是天。 */
export function diffDays(from: Day, to: Day): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}

/** 0 是週日。 */
export function weekdayOf(day: Day): number {
  return new Date(toUtcMs(day)).getUTCDay();
}

/** day 所在那一週的七天，週一到週日。 */
export function weekDays(day: Day): Day[] {
  const sinceMonday = (weekdayOf(day) + 6) % 7;
  const monday = addDays(day, -sinceMonday);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}
