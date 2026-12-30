import { describe, expect, it } from 'vitest';
import { readTextLog } from '../../core/reading';
import { MemoryStorage } from '../../storage/memory';
import { fixedClock } from '../../test/fixtures';
import { loadTextLogs, recordSaid, recordSeen } from './reading';

// 讀聽紀錄的讀寫。規則在 src/core/reading.ts；這裡看的是存進去的東西和「今天碰過」。

function setup() {
  return { storage: new MemoryStorage(), clock: fixedClock('2026-12-30T09:00:00') };
}

describe('讀聽紀錄的讀寫', () => {
  it('記一筆：存進 packState，同時記一筆今天碰過（站記的）', async () => {
    const { storage, clock } = setup();
    await recordSeen(storage, clock, 'de', 'tx016', { stage: 'first' });
    expect((await storage.getPackState('de', 'text', 'tx016'))?.value).toEqual({ seen: [{ day: '2026-12-30', stage: 'first' }] });
    expect(await storage.listTouches('de')).toMatchObject([{ day: '2026-12-30', how: 'open' }]);
    expect(await storage.lastActivity()).toEqual({ de: '2026-12-30' });
    expect((await loadTextLogs(storage, 'de')).get('tx016')?.seen).toHaveLength(1);
  });

  it('同一天同一種再記一次不會多一筆；使用者自己按的今天碰過不會被蓋掉', async () => {
    const { storage, clock } = setup();
    await storage.touch({ lang: 'de', day: '2026-12-30', how: 'tick', at: '2026-12-30T07:00:00.000Z' });
    await recordSeen(storage, clock, 'de', 'tx016', { stage: 'free', mode: 'read' });
    await recordSeen(storage, clock, 'de', 'tx016', { stage: 'free', mode: 'read' });
    expect(readTextLog((await storage.getPackState('de', 'text', 'tx016'))?.value).seen).toHaveLength(1);
    expect(await storage.listTouches('de')).toMatchObject([{ how: 'tick', at: '2026-12-30T07:00:00.000Z' }]);
  });

  it('可以指定記在哪一天：過了半夜才做完，還是記在開始的那一天', async () => {
    const { storage, clock } = setup();
    clock.set('2026-12-31T00:02:00');
    await recordSeen(storage, clock, 'de', 'tx016', { stage: 'again' }, '2026-12-30');
    expect(readTextLog((await storage.getPackState('de', 'text', 'tx016'))?.value).seen).toEqual([{ day: '2026-12-30', stage: 'again' }]);
    expect(await storage.listTouches('de')).toMatchObject([{ day: '2026-12-30', how: 'open' }]);
  });

  it('說了：標在那一天、那一種的那一筆上', async () => {
    const { storage, clock } = setup();
    await recordSeen(storage, clock, 'de', 'tx016', { stage: 'first' });
    clock.set('2026-12-31T00:01:00');
    await recordSaid(storage, clock, 'de', 'tx016', '2026-12-30', 'first');
    expect(readTextLog((await storage.getPackState('de', 'text', 'tx016'))?.value).seen).toEqual([{ day: '2026-12-30', stage: 'first', said: true }]);
    // 再按一次也沒關係。
    await recordSaid(storage, clock, 'de', 'tx016', '2026-12-30', 'first');
    expect(readTextLog((await storage.getPackState('de', 'text', 'tx016'))?.value).seen).toHaveLength(1);
  });

  it('說了但找不到那一筆：丟出錯誤讓畫面知道，不會默默不動', async () => {
    const { storage, clock } = setup();
    await expect(recordSaid(storage, clock, 'de', 'tx016', '2026-12-30', 'first')).rejects.toThrow(/找不到今天這一篇的紀錄/);
    await recordSeen(storage, clock, 'de', 'tx016', { stage: 'first' });
    await expect(recordSaid(storage, clock, 'de', 'tx016', '2026-12-31', 'first')).rejects.toThrow();
    await expect(recordSaid(storage, clock, 'de', 'tx016', '2026-12-30', 'again')).rejects.toThrow();
    expect(readTextLog((await storage.getPackState('de', 'text', 'tx016'))?.value).seen).toEqual([{ day: '2026-12-30', stage: 'first' }]);
  });

  it('不寫作答紀錄、回合紀錄、每題狀態', async () => {
    const { storage, clock } = setup();
    await recordSeen(storage, clock, 'de', 'tx016', { stage: 'first' });
    await recordSaid(storage, clock, 'de', 'tx016', '2026-12-30', 'first');
    expect(await storage.listAttempts({ lang: 'de' })).toEqual([]);
    expect(await storage.listRounds('de')).toEqual([]);
    expect(await storage.getItemStates('de')).toEqual([]);
  });
});
