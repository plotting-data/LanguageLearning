import { describe, expect, it } from 'vitest';
import { UPCOMING_SHOWN, groupRows, rowNote, shares, textCounts, visitName, type PlanTextRow } from './planprogress.logic';

// 計畫頁每一列的字和分組。

const row = (id: string, over: Partial<PlanTextRow> = {}): PlanTextRow => ({ id, title: id, visits: 0, next: 'first', doneToday: false, free: false, ...over });

describe('一篇文章那一列的字', () => {
  it('還沒開、做到哪、下一次是什麼', () => {
    expect(rowNote(row('a'), true)).toBe('還沒開');
    expect(rowNote(row('a', { visits: 1, next: 'again' }), true)).toBe('下一次：只聽');
    expect(rowNote(row('a', { visits: 2, next: 'retell', wait: 4 }), true)).toBe('下一次：重述，再 4 天');
    expect(rowNote(row('a', { visits: 2, next: 'retell', wait: 0 }), true)).toBe('可以重述了');
    expect(rowNote(row('a', { visits: 3, next: undefined }), true)).toBe('三次都做完了');
  });

  it('不用開口的語言：第三次是重聽', () => {
    expect(visitName('retell', false)).toBe('重聽');
    expect(rowNote(row('a', { visits: 2, next: 'retell', wait: 2 }), false)).toBe('下一次：重聽，再 2 天');
    expect(rowNote(row('a', { visits: 2, next: 'retell', wait: 0 }), false)).toBe('可以重聽了');
    expect(rowNote(row('a', { visits: 2, next: 'retell', mark: 'before', todayStage: 'retell' }), false)).toBe('今天先重聽');
  });

  it('今天要做的：寫今天做哪一次；做完了寫今天做了，後面接下一次', () => {
    expect(rowNote(row('a', { mark: 'now', todayStage: 'first' }), true)).toBe('今天：聽讀');
    expect(rowNote(row('a', { visits: 1, next: 'again', mark: 'now', todayStage: 'again' }), true)).toBe('今天：只聽');
    expect(rowNote(row('a', { visits: 2, next: 'retell', wait: 0, mark: 'before', todayStage: 'retell' }), true)).toBe('今天先重述');
    expect(rowNote(row('a', { visits: 1, next: 'again', doneToday: true, mark: 'now', todayStage: 'first' }), true)).toBe('今天做了。下一次：只聽');
    expect(rowNote(row('a', { visits: 3, next: undefined, doneToday: true, mark: 'before', todayStage: 'retell' }), true)).toBe('今天做了。三次都做完了');
    // 三次都做過、今天又輪到它重述一次（沒有新的可以開）。
    expect(rowNote(row('a', { visits: 3, next: undefined, mark: 'now', todayStage: 'retell' }), true)).toBe('今天：重述');
  });

  it('自己先打開看過的：還沒開的才寫', () => {
    expect(rowNote(row('a', { free: true }), true)).toBe('還沒開・自己先看過');
    expect(rowNote(row('a', { free: true, visits: 1, next: 'again' }), true)).toBe('下一次：只聽');
  });
});

describe('分組', () => {
  it('走完的、進行中的、還沒開的前幾篇、其他還沒開的；組裡維持原本的順序', () => {
    const rows = [
      row('done1', { visits: 3, next: undefined }),
      row('mid1', { visits: 2, next: 'retell', wait: 3 }),
      row('done2', { visits: 3, next: undefined }),
      row('mid2', { visits: 1, next: 'again', mark: 'now', todayStage: 'again' }),
      ...['u1', 'u2', 'u3', 'u4', 'u5'].map((id) => row(id)),
    ];
    const groups = groupRows(rows);
    expect(groups.finished.map((r) => r.id)).toEqual(['done1', 'done2']);
    expect(groups.current.map((r) => r.id)).toEqual(['mid1', 'mid2']);
    expect(groups.upcoming.map((r) => r.id)).toEqual(['u1', 'u2', 'u3']);
    expect(groups.upcoming).toHaveLength(UPCOMING_SHOWN);
    expect(groups.later.map((r) => r.id)).toEqual(['u4', 'u5']);
  });

  it('今天要做、或今天做了的那一篇一定在進行中：還沒開的不會被收起來，走完的也不會', () => {
    const rows = [
      row('again-done', { visits: 3, next: undefined, mark: 'now', todayStage: 'retell' }),
      row('retold-today', { visits: 3, next: undefined, doneToday: true }),
      row('u1'),
      row('u2'),
      row('u3'),
      row('today-first', { mark: 'now', todayStage: 'first' }),
    ];
    const groups = groupRows(rows);
    expect(groups.current.map((r) => r.id)).toEqual(['again-done', 'retold-today', 'today-first']);
    expect(groups.finished).toEqual([]);
    expect(groups.later).toEqual([]);
  });

  it('幾篇走完、幾篇進行中、幾篇還沒開', () => {
    const rows = [row('a', { visits: 3, next: undefined }), row('b', { visits: 2, next: 'retell' }), row('c', { visits: 1, next: 'again' }), row('d'), row('e')];
    expect(textCounts(rows)).toEqual({ finished: 1, started: 2, unopened: 2, total: 5 });
    expect(textCounts([])).toEqual({ finished: 0, started: 0, unopened: 0, total: 0 });
  });
});

describe('比例條', () => {
  it('照比例；有東西的那一段至少 2%；沒有東西是 0', () => {
    expect(shares([25, 50], 100)).toEqual([25, 50]);
    expect(shares([1, 0], 400)).toEqual([2, 0]);
    expect(shares([0, 0], 0)).toEqual([0, 0]);
    expect(shares([3, 3], 6)).toEqual([50, 50]);
  });
});
