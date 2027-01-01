import { describe, expect, it } from 'vitest';
import { markProblems, markedSpans, splitMarked, unmarked } from './mark';

describe('用星號標出來的那一塊', () => {
  it('拆成標的和沒標的幾段，星號不留', () => {
    expect(splitMarked('Sorry, *can I just jump in* here?')).toEqual([
      { text: 'Sorry, ', marked: false },
      { text: 'can I just jump in', marked: true },
      { text: ' here?', marked: false },
    ]);
  });

  it('可以標不只一塊（中間隔著別的字的說法）', () => {
    expect(markedSpans("I'll *run* it *past* my manager first.")).toEqual(['run', 'past']);
    expect(unmarked("I'll *run* it *past* my manager first.")).toBe("I'll run it past my manager first.");
  });

  it('整句都標、開頭就標、結尾才標', () => {
    expect(splitMarked('*Take your time.*')).toEqual([{ text: 'Take your time.', marked: true }]);
    expect(splitMarked('*Good point* — and why?')).toEqual([
      { text: 'Good point', marked: true },
      { text: ' — and why?', marked: false },
    ]);
    expect(splitMarked('Could you *say a bit more*')).toEqual([
      { text: 'Could you ', marked: false },
      { text: 'say a bit more', marked: true },
    ]);
  });

  it('沒有星號就是一段', () => {
    expect(splitMarked('Take your time.')).toEqual([{ text: 'Take your time.', marked: false }]);
    expect(unmarked('Take your time.')).toBe('Take your time.');
    expect(markedSpans('Take your time.')).toEqual([]);
  });

  it('星號落單時，最後那一個當成一般的字', () => {
    expect(splitMarked('a *b* c * d')).toEqual([
      { text: 'a ', marked: false },
      { text: 'b', marked: true },
      { text: ' c * d', marked: false },
    ]);
    expect(unmarked('3 * 4')).toBe('3 * 4');
  });

  it('空字串沒有任何一段', () => {
    expect(splitMarked('')).toEqual([]);
    expect(unmarked('')).toBe('');
  });
});

describe('標記寫得對不對', () => {
  it('寫對的沒有問題', () => {
    expect(markProblems('Sorry, *can I just jump in* here?')).toEqual([]);
    expect(markProblems("I'll *run* it *past* my manager first.")).toEqual([]);
  });

  it('沒標、星號不成對、中間沒字、星號沒有貼著字', () => {
    expect(markProblems('Take your time.')).toHaveLength(1);
    expect(markProblems('Take *your time.')[0]).toContain('成對');
    expect(markProblems('Take ** your time.')[0]).toContain('沒有字');
    expect(markProblems('Take * your time* now.')[0]).toContain('貼著字');
  });
});
