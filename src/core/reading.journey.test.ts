import { describe, expect, it } from 'vitest';
import { RETELL_AFTER_DAYS, addSeen, pickToday, textJourneys, type PathStage, type TextLike, type TextLog } from './reading';

// 每一篇在路上走到哪（計畫頁用）。2026-12-29 是週二。
const D1 = '2026-12-29';
const D2 = '2026-12-30';
const D8 = '2027-01-05';

const TEXTS: TextLike[] = [
  { id: 'a', order: 1 },
  { id: 'b', order: 2 },
  { id: 'c', order: 3 },
  { id: 'list', order: 4, listOnly: true },
];

function logsOf(entries: readonly [id: string, day: string, stage: PathStage | 'free'][]): Map<string, TextLog> {
  const logs = new Map<string, TextLog>();
  for (const [id, day, stage] of entries) logs.set(id, addSeen(logs.get(id) ?? { seen: [] }, { day, stage }));
  return logs;
}

const brief = (texts: readonly TextLike[], logs: Map<string, TextLog>, today: string, lead: readonly string[] = []) =>
  textJourneys(texts, logs, today, lead).map((j) => `${j.id}:${j.done.join('+') || '-'}→${j.next ?? 'done'}${j.wait !== undefined ? `(${j.wait})` : ''}`);

describe('每一篇在路上走到哪', () => {
  it('都還沒開：照今天的路會開的順序；只放清單的不列', () => {
    expect(brief(TEXTS, new Map(), D1)).toEqual(['a:-→first', 'b:-→first', 'c:-→first']);
  });

  it('做過第一次：下一次是只聽；做過只聽：下一次是重述，寫還要等幾天', () => {
    const logs = logsOf([
      ['a', D1, 'first'],
      ['a', D2, 'again'],
      ['b', D2, 'first'],
    ]);
    expect(brief(TEXTS, logs, D2)).toEqual([`a:first+again→retell(${RETELL_AFTER_DAYS})`, 'b:first→again', 'c:-→first']);
    // 過了六天：可以重述了，不會變成負的。
    expect(brief(TEXTS, logs, D8)[0]).toBe('a:first+again→retell(0)');
    expect(brief(TEXTS, logs, '2027-02-01')[0]).toBe('a:first+again→retell(0)');
  });

  it('三次都做過：沒有下一次；之後再重述一次也一樣', () => {
    const logs = logsOf([
      ['a', D1, 'first'],
      ['a', D2, 'again'],
      ['a', D8, 'retell'],
      ['a', '2027-02-01', 'retell'],
    ]);
    const [a] = textJourneys(TEXTS, logs, '2027-02-01');
    expect(a).toMatchObject({ id: 'a', done: ['first', 'again', 'retell'], next: undefined, openedOn: D1, today: true });
    expect(a?.wait).toBeUndefined();
  });

  it('開始過的排前面，照第一次做的那一天；同一天的照 order', () => {
    const logs = logsOf([
      ['c', D1, 'first'],
      ['b', D2, 'first'],
      ['a', D2, 'first'],
    ]);
    expect(textJourneys(TEXTS, logs, D2).map((j) => j.id)).toEqual(['c', 'a', 'b']);
  });

  it('這週的對話排在還沒開的最前面，即使標了只放清單；開過之後照它開的那一天排', () => {
    expect(textJourneys(TEXTS, new Map(), D1, ['list']).map((j) => j.id)).toEqual(['list', 'a', 'b', 'c']);
    const logs = logsOf([
      ['a', D1, 'first'],
      ['list', D2, 'first'],
    ]);
    // 名單換成別的之後，開始過的那一篇還在。
    expect(textJourneys(TEXTS, logs, D2).map((j) => j.id)).toEqual(['a', 'list', 'b', 'c']);
    // 名單裡寫了內容沒有的 id：當作沒寫。
    expect(textJourneys(TEXTS, new Map(), D1, ['gone']).map((j) => j.id)).toEqual(['a', 'b', 'c']);
  });

  it('自己從文章清單打開的：標出來，但不算在路上開始過', () => {
    const logs = logsOf([['b', D1, 'free']]);
    const rows = textJourneys(TEXTS, logs, D2);
    expect(rows.map((j) => j.id)).toEqual(['a', 'b', 'c']);
    expect(rows[1]).toMatchObject({ done: [], next: 'first', openedOn: undefined, free: true, today: false });
    expect(rows[0]?.free).toBe(false);
  });

  it('今天在路上做過的標出來', () => {
    const logs = logsOf([['a', D1, 'first']]);
    expect(textJourneys(TEXTS, logs, D1)[0]?.today).toBe(true);
    expect(textJourneys(TEXTS, logs, D2)[0]?.today).toBe(false);
  });

  it('還沒開的第一篇，就是今天的路接下來會開的那一篇', () => {
    const logs = logsOf([
      ['a', D1, 'first'],
      ['a', D2, 'again'],
    ]);
    const waiting = textJourneys(TEXTS, logs, D8).filter((j) => j.openedOn === undefined);
    expect(pickToday(TEXTS, logs, D8).main).toMatchObject({ id: waiting[0]?.id, stage: 'first' });
  });

  it('內容裡已經沒有的文章：紀錄留著，但不列', () => {
    const logs = logsOf([['gone', D1, 'first']]);
    expect(textJourneys(TEXTS, logs, D2).map((j) => j.id)).toEqual(['a', 'b', 'c']);
  });
});
