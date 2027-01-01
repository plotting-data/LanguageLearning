import { describe, expect, it } from 'vitest';
import { advanceRole, defaultRole, nextMine, speakersOf, startRole, voiceSlots, type RoleLine } from './roleplay.logic';

const line = (speaker?: string): RoleLine => (speaker === undefined ? {} : { speaker });
// 旁白、A、B、A、A、B、旁白
const LINES = [line(), line('A'), line('B'), line('A'), line('A'), line('B'), line()];

describe('「你來說」的流程', () => {
  it('speakersOf：有哪些說話者，照出現的順序；旁白不算', () => {
    expect(speakersOf(LINES)).toEqual(['A', 'B']);
    expect(speakersOf([line('C'), line('A'), line('C')])).toEqual(['C', 'A']);
    expect(speakersOf([line(), line()])).toEqual([]);
  });

  it('defaultRole：預設當第二個出現的人，讓對方先開口', () => {
    expect(defaultRole(LINES)).toBe('B');
    expect(defaultRole([line('A')])).toBe('A');
    expect(defaultRole([line()])).toBeUndefined();
  });

  it('nextMine：下一句我的台詞在哪；沒有了回行數', () => {
    expect(nextMine(LINES, 'B', 0)).toBe(2);
    expect(nextMine(LINES, 'B', 3)).toBe(5);
    expect(nextMine(LINES, 'B', 6)).toBe(LINES.length);
    expect(nextMine(LINES, 'A', 0)).toBe(1);
    expect(nextMine(LINES, 'Z', 0)).toBe(LINES.length);
  });

  it('當 B：先自動播旁白和 A 的第一句，停在我的第一句', () => {
    expect(startRole(LINES, 'B')).toEqual({ auto: { from: 0, to: 2 }, at: 2 });
  });

  it('當 B：我說完之後，自動播對方接下來的台詞，停在我的下一句', () => {
    expect(advanceRole(LINES, 'B', 2)).toEqual({ auto: { from: 3, to: 5 }, at: 5 });
  });

  it('當 B：最後一句說完，把剩下的旁白播完，然後結束', () => {
    expect(advanceRole(LINES, 'B', 5)).toEqual({ auto: { from: 6, to: 7 }, at: 7 });
  });

  it('當 A：我連著兩句的時候，中間沒有東西要播', () => {
    expect(startRole(LINES, 'A')).toEqual({ auto: { from: 0, to: 1 }, at: 1 });
    expect(advanceRole(LINES, 'A', 1)).toEqual({ auto: { from: 2, to: 3 }, at: 3 });
    expect(advanceRole(LINES, 'A', 3)).toEqual({ auto: { from: 4, to: 4 }, at: 4 });
    expect(advanceRole(LINES, 'A', 4)).toEqual({ auto: { from: 5, to: 7 }, at: 7 });
  });

  it('我是第一個開口的人：一開始沒有東西要播', () => {
    expect(startRole([line('A'), line('B')], 'A')).toEqual({ auto: { from: 0, to: 0 }, at: 0 });
  });

  it('每一行都會被走到剛好一次：不是自動播，就是我說', () => {
    for (const me of ['A', 'B']) {
      const seen: number[] = [];
      let step = startRole(LINES, me);
      for (;;) {
        for (let i = step.auto.from; i < step.auto.to; i++) seen.push(i);
        if (step.at >= LINES.length) break;
        seen.push(step.at);
        step = advanceRole(LINES, me, step.at);
      }
      expect(seen, me).toEqual(LINES.map((_, i) => i));
    }
  });
});

describe('對話裡每個說話者用第幾個聲音', () => {
  it('使用者當的那個人是第 0 個（主要的聲音），其他人照出現的順序', () => {
    expect([...voiceSlots(LINES, 'B')]).toEqual([['B', 0], ['A', 1]]);
    expect([...voiceSlots(LINES, 'A')]).toEqual([['A', 0], ['B', 1]]);
    expect([...voiceSlots([line('C'), line('A'), line('B')], 'B')]).toEqual([['B', 0], ['C', 1], ['A', 2]]);
  });

  it('沒有指定、或指定的人不在對話裡：全部照出現的順序', () => {
    expect([...voiceSlots(LINES)]).toEqual([['A', 0], ['B', 1]]);
    expect([...voiceSlots(LINES, 'Z')]).toEqual([['A', 0], ['B', 1]]);
  });

  it('旁白不在裡面；沒有說話者就是空的', () => {
    // LINES 有七行，其中兩行是旁白：表裡只有兩個說話者。
    expect([...voiceSlots(LINES, 'A').keys()]).toEqual(['A', 'B']);
    expect(voiceSlots([line(), line()]).size).toBe(0);
  });
});
