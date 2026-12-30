import { describe, expect, it } from 'vitest';
import { addDays, diffDays, isDay, toDay, weekdayOf } from './day';

describe('day', () => {
  it('toDay 用本地日期', () => {
    expect(toDay(new Date(2026, 11, 30, 0, 5))).toBe('2026-12-30');
    expect(toDay(new Date(2026, 11, 30, 23, 55))).toBe('2026-12-30');
    expect(toDay(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01');
  });

  it('addDays 跨月、跨年、閏年', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2026-12-30', 0)).toBe('2026-12-30');
  });

  it('addDays 不受日光節約影響', () => {
    // 歐洲 2026-03-29 換夏令時間，那天只有 23 小時。
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2);
  });

  it('diffDays 是 to 減 from', () => {
    expect(diffDays('2026-12-28', '2026-12-30')).toBe(2);
    expect(diffDays('2026-12-30', '2026-12-28')).toBe(-2);
    expect(diffDays('2026-12-30', '2026-12-30')).toBe(0);
  });

  it('weekdayOf：0 是週日', () => {
    expect(weekdayOf('2026-12-27')).toBe(0);
    expect(weekdayOf('2026-12-30')).toBe(3);
  });

  it('isDay 擋掉不存在的日期和別的格式', () => {
    expect(isDay('2026-12-30')).toBe(true);
    expect(isDay('2026-02-30')).toBe(false);
    expect(isDay('2026-1-5')).toBe(false);
    expect(isDay('2026-12-30T10:00:00Z')).toBe(false);
    expect(isDay(20261230)).toBe(false);
  });
});
