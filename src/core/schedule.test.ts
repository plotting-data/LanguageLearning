import { describe, expect, it } from 'vitest';
import { weekDays, weekdayOf } from './day';
import { FLEX_LANG, SLOT_CYCLE, WEEK_ORDER, cycleSlot, isScheduleUnset, nextSlot, scheduledLangs, slotOf, suggestFor, type Schedule } from './schedule';

// 2026-12-28 是週一，2026-12-30 是週三，2027-01-03 是週日。
const MON = '2026-12-28';
const WED = '2026-12-30';
const SUN = '2027-01-03';

const TABLE: Schedule = { '1': 'en', '2': 'de', '3': 'de', '4': 'ja', '5': 'es', '6': 'flex', '0': 'flex' };

describe('週表', () => {
  it('星期幾的算法：0 是週日', () => {
    expect(weekdayOf(MON)).toBe(1);
    expect(weekdayOf(WED)).toBe(3);
    expect(weekdayOf(SUN)).toBe(0);
  });

  it('今天是哪個語言：照表', () => {
    expect(suggestFor(TABLE, MON)).toEqual({ lang: 'en', flex: false });
    expect(suggestFor(TABLE, WED)).toEqual({ lang: 'de', flex: false });
  });

  it('彈性日：德文，只有第一步', () => {
    expect(FLEX_LANG).toBe('de');
    expect(suggestFor(TABLE, SUN)).toEqual({ lang: 'de', flex: true });
  });

  it('一開始是空的：每一天都是彈性日', () => {
    expect(isScheduleUnset({})).toBe(true);
    for (const day of weekDays(WED)) expect(suggestFor({}, day)).toEqual({ lang: 'de', flex: true });
  });

  it('只設了幾天：其他的日子是彈性日', () => {
    const partial: Schedule = { '2': 'de', '3': 'de' };
    expect(isScheduleUnset(partial)).toBe(false);
    expect(suggestFor(partial, WED)).toEqual({ lang: 'de', flex: false });
    expect(suggestFor(partial, MON)).toEqual({ lang: 'de', flex: true });
  });

  it('看不懂的值當成沒設定', () => {
    const odd = { '3': 'xx', '4': '' } as unknown as Schedule;
    expect(slotOf(odd, 3)).toBe('flex');
    expect(isScheduleUnset(odd)).toBe(true);
  });

  it('點一格換成下一個：德、法、英、日、西、彈性，再回到德（有語言包的在前）', () => {
    expect(SLOT_CYCLE).toEqual(['de', 'fr', 'en', 'ja', 'es', 'flex']);
    let slot = nextSlot('flex');
    const seen = [slot];
    for (let i = 0; i < 5; i++) {
      slot = nextSlot(slot);
      seen.push(slot);
    }
    expect(seen).toEqual(['de', 'fr', 'en', 'ja', 'es', 'flex']);
  });

  it('法文排得進週表：那一天就是法文', () => {
    expect(suggestFor({ '5': 'fr' }, '2027-01-01')).toEqual({ lang: 'fr', flex: false });
  });

  it('週表上排到的語言：首頁只列這幾個；有彈性日就加上德文', () => {
    // 七格都排了，沒有彈性日：就是排到的那幾個。
    const full: Schedule = { '1': 'en', '2': 'ja', '3': 'ja', '4': 'ja', '5': 'fr', '6': 'fr', '0': 'ja' };
    expect([...scheduledLangs(full)].sort()).toEqual(['en', 'fr', 'ja']);
    // 有彈性日：彈性日做的是德文複習，所以德文也算。
    expect([...scheduledLangs(TABLE)].sort()).toEqual(['de', 'en', 'es', 'ja']);
    expect([...scheduledLangs({ '5': 'fr' })].sort()).toEqual(['de', 'fr']);
    // 整張還沒設定：每天都是彈性日，只有德文。
    expect([...scheduledLangs({})]).toEqual(['de']);
  });

  it('cycleSlot：只改那一格，不動原本的表', () => {
    const next = cycleSlot({}, 3);
    expect(next).toEqual({ '3': 'de' });
    expect(cycleSlot(next, 3)).toEqual({ '3': 'fr' });
    const table = { ...TABLE };
    expect(cycleSlot(table, 6)).toMatchObject({ '6': 'de', '1': 'en' });
    expect(table).toEqual(TABLE);
  });

  it('一週的顯示順序是週一到週日', () => {
    expect(WEEK_ORDER).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(weekDays(WED)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
    expect(weekDays(MON)).toEqual(weekDays(SUN));
    expect(weekDays(WED).map(weekdayOf)).toEqual([...WEEK_ORDER]);
  });
});
