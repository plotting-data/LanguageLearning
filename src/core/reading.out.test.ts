import { describe, expect, it } from 'vitest';
import { addSeen, markSaid, markThird, mergeTextLogs, pickToday, readTextLog, type TextLog } from './reading';

// 讀聽紀錄上「站外的那一步做了」的記號（out）：第三步是「去看一段」的語言用。
// 做法和「說了」（said）一樣，兩種記號互不相干。

const TEXTS = [
  { id: 'tx001', order: 1 },
  { id: 'tx002', order: 2 },
];

const log = (...seen: TextLog['seen']): TextLog => ({ seen });

describe('讀聽紀錄：站外的那一步', () => {
  it('存著的 out 讀得回來；看不懂的值丟掉', () => {
    expect(readTextLog({ seen: [{ day: '2027-01-01', stage: 'first', out: true }] })).toEqual(log({ day: '2027-01-01', stage: 'first', out: true }));
    expect(readTextLog({ seen: [{ day: '2027-01-01', stage: 'first', out: 'yes' }] })).toEqual(log({ day: '2027-01-01', stage: 'first' }));
  });

  it('markThird：標在那一天、那一種的那一筆上；那天沒有就不動', () => {
    const before = log({ day: '2027-01-01', stage: 'first' });
    expect(markThird(before, '2027-01-01', 'out', 'first')).toEqual(log({ day: '2027-01-01', stage: 'first', out: true }));
    expect(markThird(before, '2027-01-02', 'out', 'first')).toBe(before);
    expect(markThird(before, '2027-01-01', 'out', 'again')).toBe(before);
  });

  it('兩種記號互不相干：標了看了不會變成說了', () => {
    const watched = markThird(log({ day: '2027-01-01', stage: 'first' }), '2027-01-01', 'out');
    expect(watched.seen[0]).toEqual({ day: '2027-01-01', stage: 'first', out: true });
    expect(markSaid(watched, '2027-01-01').seen[0]).toEqual({ day: '2027-01-01', stage: 'first', out: true, said: true });
  });

  it('自己打開來讀的那種紀錄不標', () => {
    const free = log({ day: '2027-01-01', stage: 'free', mode: 'read' });
    expect(markThird(free, '2027-01-01', 'out')).toBe(free);
  });

  it('合併：只要有一邊看了就算看了；說了的照舊', () => {
    const a = log({ day: '2027-01-01', stage: 'first' }, { day: '2027-01-03', stage: 'again', said: true });
    const b = log({ day: '2027-01-01', stage: 'first', out: true }, { day: '2027-01-03', stage: 'again' });
    const merged = log({ day: '2027-01-01', stage: 'first', out: true }, { day: '2027-01-03', stage: 'again', said: true });
    expect(mergeTextLogs(a, b)).toEqual(merged);
    expect(mergeTextLogs(b, a)).toEqual(merged);
  });

  it('同一天再記一次聽讀：看了的記號不會不見', () => {
    const watched = log({ day: '2027-01-01', stage: 'first', out: true });
    expect(addSeen(watched, { day: '2027-01-01', stage: 'first' })).toEqual(watched);
  });
});

describe('今天這一篇：站外的那一步做了沒', () => {
  it('還沒看：沒有 out；看了：out 是 true', () => {
    const today = '2027-01-01';
    const notYet = pickToday(TEXTS, new Map([['tx001', log({ day: today, stage: 'first' })]]), today);
    expect(notYet.main).toEqual({ id: 'tx001', stage: 'first', done: true, said: false });
    const done = pickToday(TEXTS, new Map([['tx001', log({ day: today, stage: 'first', out: true })]]), today);
    expect(done.main).toEqual({ id: 'tx001', stage: 'first', done: true, said: false, out: true });
  });

  it('同一天不換篇：今天做了第三次、也去看了，之後才有新的可以開，今天還是那一篇', () => {
    const today = '2027-01-20';
    const logs = new Map([['tx001', log({ day: '2027-01-01', stage: 'first' }, { day: '2027-01-03', stage: 'again' }, { day: today, stage: 'retell', out: true })]]);
    // tx002 還沒開過：沒有今天那一筆的話，今天會開它。
    expect(pickToday(TEXTS, logs, today).main).toEqual({ id: 'tx001', stage: 'retell', done: true, said: false, out: true });
  });
});
